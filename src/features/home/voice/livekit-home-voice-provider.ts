import {
  ConnectionState,
  Room,
  RoomEvent,
  Track,
  type Participant,
  type TrackPublication,
} from "livekit-client";
import type {
  HomeVoiceConnectionState,
  HomeVoiceEvents,
  VoiceProvider,
} from "./home-voice-provider";

type AudioElement = {
  muted: boolean;
  volume: number;
  remove: () => void;
};

function toConnectionState(state: ConnectionState): HomeVoiceConnectionState {
  switch (state) {
    case ConnectionState.Connected:
      return "connected";
    case ConnectionState.Connecting:
      return "connecting";
    case ConnectionState.Reconnecting:
    case ConnectionState.SignalReconnecting:
      return "reconnecting";
    case ConnectionState.Disconnected:
    default:
      return "disconnected";
  }
}

/**
 * LiveKit-backed VoiceProvider. Owns the Room, remote-audio playback, and
 * event translation. Self mute hits the local mic track (spec #60); the
 * speaker toggle only gates local playback — both stay client-side with no
 * database or membership side effects (spec #61).
 */
export class LivekitVoiceProvider implements VoiceProvider {
  private readonly createRoom: () => Room;
  private room: Room | null = null;
  private audioContainer: HTMLElement | null = null;
  private readonly attachedAudio = new Map<
    Track,
    {
      identity: string;
      elements: AudioElement[];
    }
  >();
  private readonly mutedParticipants = new Set<string>();
  private microphoneEnabledValue = false;
  private speakerEnabledValue = true;
  private readonly listeners = new Set<HomeVoiceEvents>();

  constructor(createRoom?: () => Room) {
    this.createRoom =
      createRoom ??
      (() =>
        new Room({
          adaptiveStream: true,
          dynacast: true,
          audioCaptureDefaults: {
            autoGainControl: true,
            echoCancellation: true,
            noiseSuppression: true,
          },
        }));
  }

  get connectionState(): HomeVoiceConnectionState {
    if (!this.room) {
      return "disconnected";
    }

    return toConnectionState(this.room.state);
  }

  get microphoneEnabled(): boolean {
    return this.microphoneEnabledValue;
  }

  get speakerEnabled(): boolean {
    return this.speakerEnabledValue;
  }

  subscribe(events: HomeVoiceEvents): () => void {
    this.listeners.add(events);
    return () => {
      this.listeners.delete(events);
    };
  }

  async connect(input: { serverUrl: string; token: string }): Promise<void> {
    if (this.room) {
      await this.disconnect();
    }

    const room = this.createRoom();
    this.room = room;
    this.emitState("connecting");
    this.ensureAudioContainer();

    const syncMicrophones = () => this.syncMicrophones(room);
    const onMicrophoneTrackChanged = (publication: TrackPublication) => {
      if (publication.source === Track.Source.Microphone) syncMicrophones();
    };
    room
      .on(RoomEvent.ConnectionStateChanged, (state: ConnectionState) => {
        this.emitState(toConnectionState(state));
        if (state === ConnectionState.Connected) syncMicrophones();
      })
      .on(RoomEvent.Reconnecting, () => {
        this.emitState("reconnecting");
      })
      .on(RoomEvent.Reconnected, () => {
        this.emitState("connected");
        syncMicrophones();
      })
      .on(RoomEvent.Disconnected, () => {
        this.emitState("disconnected");
      })
      .on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
        if (room.state === ConnectionState.Connected) {
          this.emitSpeakers(speakers.map((speaker) => speaker.identity));
        }
      })
      .on(RoomEvent.ParticipantConnected, syncMicrophones)
      .on(RoomEvent.ParticipantDisconnected, syncMicrophones)
      .on(RoomEvent.TrackPublished, onMicrophoneTrackChanged)
      .on(RoomEvent.TrackUnpublished, onMicrophoneTrackChanged)
      .on(RoomEvent.LocalTrackPublished, onMicrophoneTrackChanged)
      .on(RoomEvent.LocalTrackUnpublished, onMicrophoneTrackChanged)
      .on(RoomEvent.TrackMuted, onMicrophoneTrackChanged)
      .on(RoomEvent.TrackUnmuted, onMicrophoneTrackChanged)
      .on(
        RoomEvent.TrackSubscribed,
        (
          track: Track,
          _publication: TrackPublication,
          participant: Participant,
        ) => {
          this.attachRemoteAudio(track, participant);
        },
      )
      .on(RoomEvent.TrackUnsubscribed, (track: Track) => {
        this.detachAudio(track);
      });

    try {
      await room.connect(input.serverUrl, input.token, {
        autoSubscribe: true,
      });
    } catch {
      if (this.room !== room) return;
      await this.disconnect().catch(() => undefined);
      if (!this.room) this.emitError("VOICE_CONNECT_FAILED");
      throw new Error("VOICE_CONNECT_FAILED");
    }

    if (this.room !== room) return;
    this.emitState(toConnectionState(room.state));
    syncMicrophones();
    await this.startPlayback(room);
  }

  async disconnect(): Promise<void> {
    const room = this.room;
    this.room = null;
    this.attachedAudio.clear();
    this.audioContainer?.remove();
    this.audioContainer = null;

    this.emitState("disconnected");
    if (room) {
      room.removeAllListeners();
      await room.disconnect();
    }
  }

  async setMicrophoneEnabled(enabled: boolean): Promise<void> {
    const room = this.room;
    if (!room) {
      this.microphoneEnabledValue = enabled;
      return;
    }

    try {
      await room.localParticipant.setMicrophoneEnabled(enabled);
      this.microphoneEnabledValue = enabled;
      this.syncMicrophones(room);
    } catch {
      this.emitError("MICROPHONE_BLOCKED");
      throw new Error("MICROPHONE_BLOCKED");
    }
  }

  setSpeakerEnabled(enabled: boolean): void {
    this.speakerEnabledValue = enabled;
    const room = this.room;
    if (enabled && room) {
      void this.startPlayback(room);
    } else {
      this.updateAllPlayback();
    }
  }

  private updateAllPlayback(): void {
    for (const { identity, elements } of this.attachedAudio.values()) {
      this.updatePlayback(identity, elements);
    }
  }

  private async startPlayback(room: Room): Promise<void> {
    try {
      // LiveKit unmutes attached elements synchronously before calling play.
      const playing = room.startAudio();
      this.updateAllPlayback();
      await playing;
    } catch {
      if (this.room === room) this.emitError("AUDIO_PLAYBACK_BLOCKED");
    }
  }

  setParticipantMuted(identity: string, muted: boolean): void {
    if (muted) this.mutedParticipants.add(identity);
    else this.mutedParticipants.delete(identity);
    for (const audio of this.attachedAudio.values()) {
      if (audio.identity === identity)
        this.updatePlayback(identity, audio.elements);
    }
  }

  private updatePlayback(identity: string, elements: AudioElement[]): void {
    const muted =
      !this.speakerEnabledValue || this.mutedParticipants.has(identity);
    for (const element of elements) {
      element.muted = muted;
      element.volume = muted ? 0 : 1;
    }
  }

  private ensureAudioContainer(): void {
    if (this.audioContainer || typeof document === "undefined") {
      return;
    }

    const container = document.createElement("div");
    container.setAttribute("aria-hidden", "true");
    container.style.display = "none";
    document.body.appendChild(container);
    this.audioContainer = container;
  }

  private attachRemoteAudio(track: Track, participant: Participant): void {
    if (
      track.kind !== Track.Kind.Audio ||
      participant.isLocal ||
      this.attachedAudio.has(track)
    ) {
      return;
    }

    const attached = track.attach();
    const elements = (Array.isArray(attached) ? attached : [attached]).map(
      (element) => {
        const audio = element as unknown as AudioElement;
        this.audioContainer?.appendChild(element);
        return audio;
      },
    );
    this.updatePlayback(participant.identity, elements);
    this.attachedAudio.set(track, { identity: participant.identity, elements });
  }

  private detachAudio(track: Track): void {
    const audio = this.attachedAudio.get(track);
    this.attachedAudio.delete(track);

    for (const element of audio?.elements ?? []) {
      element.remove();
    }
  }

  private emitState(state: HomeVoiceConnectionState): void {
    for (const listener of this.listeners) {
      listener.onConnectionState?.(state);
    }
    if (state !== "connected") {
      this.emitSpeakers([]);
      this.emitMicrophones(new Map());
    }
  }

  private syncMicrophones(room: Room): void {
    if (this.room !== room || room.state !== ConnectionState.Connected) return;

    const microphones = new Map<string, boolean>();
    for (const participant of [
      room.localParticipant,
      ...room.remoteParticipants.values(),
    ]) {
      if (participant.identity) {
        microphones.set(participant.identity, participant.isMicrophoneEnabled);
      }
    }
    this.emitMicrophones(microphones);
  }

  private emitMicrophones(microphones: ReadonlyMap<string, boolean>): void {
    for (const listener of this.listeners) {
      listener.onMicrophonesChanged?.(microphones);
    }
  }

  private emitSpeakers(identities: string[]): void {
    for (const listener of this.listeners) {
      listener.onSpeakersChanged?.(identities);
    }
  }

  private emitError(code: string): void {
    for (const listener of this.listeners) {
      listener.onError?.(code);
    }
  }
}
