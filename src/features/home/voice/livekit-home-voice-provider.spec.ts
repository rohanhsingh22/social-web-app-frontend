import { describe, expect, it, vi } from "vitest";
import { ConnectionState, RoomEvent, Track } from "livekit-client";
import { LivekitVoiceProvider } from "./livekit-home-voice-provider";

function fakeAudioElement() {
  return { muted: false, volume: 1, remove: vi.fn() };
}

function fakeAudioTrack(sid = "sid-1") {
  const element = fakeAudioElement();
  return {
    element,
    track: {
      kind: Track.Kind.Audio,
      sid,
      attach: vi.fn(() => element),
    },
  };
}

// Minimal Room double: only the surface the provider touches.
class FakeRoom {
  state = ConnectionState.Disconnected;
  private readonly handlers = new Map<
    string,
    Array<(...args: unknown[]) => void>
  >();
  readonly localParticipant = {
    identity: "me",
    isMicrophoneEnabled: false,
    setMicrophoneEnabled: vi.fn(async (enabled: boolean) => {
      this.localParticipant.isMicrophoneEnabled = enabled;
    }),
  };
  readonly remoteParticipants = new Map<
    string,
    { identity: string; isMicrophoneEnabled: boolean }
  >();
  readonly connect = vi.fn(async () => {
    this.state = ConnectionState.Connected;
  });
  readonly disconnect = vi.fn(async () => {
    this.state = ConnectionState.Disconnected;
  });
  readonly startAudio = vi.fn(async () => true);
  readonly removeAllListeners = vi.fn();

  on(event: string, callback: (...args: unknown[]) => void) {
    const list = this.handlers.get(event) ?? [];
    list.push(callback);
    this.handlers.set(event, list);
    return this;
  }

  emit(event: string, ...args: unknown[]) {
    for (const callback of this.handlers.get(event) ?? []) {
      callback(...args);
    }
  }
}

function remoteParticipant(identity: string, isLocal = false) {
  return { identity, isLocal };
}

describe("LivekitVoiceProvider", () => {
  it("connects with auto-subscribe and reports state", async () => {
    const room = new FakeRoom();
    const provider = new LivekitVoiceProvider(() => room as never);
    const states: string[] = [];
    provider.subscribe({ onConnectionState: (state) => states.push(state) });

    await provider.connect({
      serverUrl: "wss://livekit.example",
      token: "jwt",
    });

    expect(room.connect).toHaveBeenCalledWith("wss://livekit.example", "jwt", {
      autoSubscribe: true,
    });
    expect(states).toContain("connecting");
    expect(states).toContain("connected");
    expect(provider.connectionState).toBe("connected");
  });

  it("reports connect failures without hanging", async () => {
    const room = new FakeRoom();
    room.connect.mockRejectedValueOnce(new Error("denied"));
    const provider = new LivekitVoiceProvider(() => room as never);
    const errors: string[] = [];
    provider.subscribe({ onError: (code) => errors.push(code) });

    await expect(
      provider.connect({ serverUrl: "wss://x", token: "jwt" }),
    ).rejects.toThrow("VOICE_CONNECT_FAILED");
    expect(errors).toContain("VOICE_CONNECT_FAILED");
  });

  it("toggles the local microphone", async () => {
    const room = new FakeRoom();
    const provider = new LivekitVoiceProvider(() => room as never);
    await provider.connect({ serverUrl: "wss://x", token: "jwt" });

    await provider.setMicrophoneEnabled(false);

    expect(room.localParticipant.setMicrophoneEnabled).toHaveBeenCalledWith(
      false,
    );
  });

  it("maps microphone denial to an error code", async () => {
    const room = new FakeRoom();
    room.localParticipant.setMicrophoneEnabled.mockRejectedValueOnce(
      new Error("denied"),
    );
    const provider = new LivekitVoiceProvider(() => room as never);
    const errors: string[] = [];
    provider.subscribe({ onError: (code) => errors.push(code) });
    await provider.connect({ serverUrl: "wss://x", token: "jwt" });

    await expect(provider.setMicrophoneEnabled(true)).rejects.toThrow(
      "MICROPHONE_BLOCKED",
    );
    expect(errors).toContain("MICROPHONE_BLOCKED");
  });

  it("plays remote audio and gates it with the speaker toggle", async () => {
    const room = new FakeRoom();
    const provider = new LivekitVoiceProvider(() => room as never);
    await provider.connect({ serverUrl: "wss://x", token: "jwt" });

    const { track, element } = fakeAudioTrack();
    room.emit(
      RoomEvent.TrackSubscribed,
      track as never,
      {} as never,
      remoteParticipant("user-2") as never,
    );

    expect(track.attach).toHaveBeenCalled();
    expect(element.muted).toBe(false);

    provider.setSpeakerEnabled(false);
    expect(element.muted).toBe(true);

    provider.setSpeakerEnabled(true);
    expect(element.muted).toBe(false);
  });

  it("never plays the local microphone back", async () => {
    const room = new FakeRoom();
    const provider = new LivekitVoiceProvider(() => room as never);
    await provider.connect({ serverUrl: "wss://x", token: "jwt" });

    const { track } = fakeAudioTrack();
    room.emit(
      RoomEvent.TrackSubscribed,
      track as never,
      {} as never,
      remoteParticipant("me", true) as never,
    );

    expect(track.attach).not.toHaveBeenCalled();
  });

  it("mutes one participant locally across speaker toggles and track replacement", async () => {
    const room = new FakeRoom();
    const provider = new LivekitVoiceProvider(() => room as never);
    await provider.connect({ serverUrl: "wss://x", token: "jwt" });
    const first = fakeAudioTrack("first");
    const second = fakeAudioTrack("second");
    const replacement = fakeAudioTrack("replacement");
    room.emit(
      RoomEvent.TrackSubscribed,
      first.track,
      {},
      remoteParticipant("user-1"),
    );
    room.emit(
      RoomEvent.TrackSubscribed,
      second.track,
      {},
      remoteParticipant("user-2"),
    );
    provider.setParticipantMuted("user-1", true);
    expect(first.element.muted).toBe(true);
    expect(second.element.muted).toBe(false);

    room.startAudio.mockImplementationOnce(async () => {
      first.element.muted = false;
      second.element.muted = false;
      return true;
    });
    provider.setSpeakerEnabled(false);
    expect(second.element.muted).toBe(true);
    provider.setSpeakerEnabled(true);
    expect(first.element.muted).toBe(true);
    expect(second.element.muted).toBe(false);

    room.emit(RoomEvent.TrackUnsubscribed, first.track);
    expect(first.element.remove).toHaveBeenCalledOnce();
    room.emit(
      RoomEvent.TrackSubscribed,
      replacement.track,
      {},
      remoteParticipant("user-1"),
    );
    expect(replacement.element.muted).toBe(true);
    provider.setParticipantMuted("user-1", false);
    expect(replacement.element.muted).toBe(false);
  });

  it("does not start audio for a connect that completes after disconnect", async () => {
    const room = new FakeRoom();
    let complete: () => void = () => {};
    room.connect.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          complete = resolve;
        }),
    );
    const provider = new LivekitVoiceProvider(() => room as never);
    const connect = provider.connect({ serverUrl: "wss://x", token: "jwt" });
    await provider.disconnect();
    complete();
    await connect;
    expect(room.startAudio).not.toHaveBeenCalled();
    expect(provider.connectionState).toBe("disconnected");
  });

  it("translates active speakers to identities", async () => {
    const room = new FakeRoom();
    const provider = new LivekitVoiceProvider(() => room as never);
    const seen: string[][] = [];
    provider.subscribe({
      onSpeakersChanged: (identities) => seen.push(identities),
    });
    await provider.connect({ serverUrl: "wss://x", token: "jwt" });

    room.emit(RoomEvent.ActiveSpeakersChanged, [
      remoteParticipant("user-2"),
      remoteParticipant("user-3"),
    ] as never);

    expect(seen).toContainEqual(["user-2", "user-3"]);
  });

  it("reports current microphones across joins, track changes, and reconnects", async () => {
    const room = new FakeRoom();
    const existing = { identity: "user-2", isMicrophoneEnabled: true };
    const newcomer = { identity: "user-3", isMicrophoneEnabled: false };
    const publication = { source: Track.Source.Microphone };
    room.remoteParticipants.set(existing.identity, existing);
    const provider = new LivekitVoiceProvider(() => room as never);
    const onMicrophonesChanged = vi.fn();
    provider.subscribe({ onMicrophonesChanged });

    await provider.connect({ serverUrl: "wss://x", token: "jwt" });
    expect(onMicrophonesChanged).toHaveBeenLastCalledWith(
      new Map([["me", false], ["user-2", true]]),
    );

    room.remoteParticipants.set(newcomer.identity, newcomer);
    room.emit(RoomEvent.ParticipantConnected, newcomer);
    expect(onMicrophonesChanged).toHaveBeenLastCalledWith(
      new Map([["me", false], ["user-2", true], ["user-3", false]]),
    );

    existing.isMicrophoneEnabled = false;
    room.emit(RoomEvent.TrackMuted, publication, existing);
    expect(onMicrophonesChanged).toHaveBeenLastCalledWith(
      new Map([["me", false], ["user-2", false], ["user-3", false]]),
    );
    newcomer.isMicrophoneEnabled = true;
    room.emit(RoomEvent.TrackPublished, publication, newcomer);
    await provider.setMicrophoneEnabled(true);
    expect(onMicrophonesChanged).toHaveBeenLastCalledWith(
      new Map([["me", true], ["user-2", false], ["user-3", true]]),
    );

    room.remoteParticipants.delete(existing.identity);
    room.emit(RoomEvent.ParticipantDisconnected, existing);
    expect(onMicrophonesChanged).toHaveBeenLastCalledWith(
      new Map([["me", true], ["user-3", true]]),
    );

    room.state = ConnectionState.Reconnecting;
    room.emit(RoomEvent.Reconnecting);
    expect(onMicrophonesChanged).toHaveBeenLastCalledWith(new Map());
    room.state = ConnectionState.Connected;
    room.emit(RoomEvent.Reconnected);
    expect(onMicrophonesChanged).toHaveBeenLastCalledWith(
      new Map([["me", true], ["user-3", true]]),
    );
    await provider.disconnect();
    expect(onMicrophonesChanged).toHaveBeenLastCalledWith(new Map());
  });

  it("translates reconnecting connection states", async () => {
    const room = new FakeRoom();
    const provider = new LivekitVoiceProvider(() => room as never);
    const states: string[] = [];
    provider.subscribe({ onConnectionState: (state) => states.push(state) });
    await provider.connect({ serverUrl: "wss://x", token: "jwt" });

    room.emit(RoomEvent.ConnectionStateChanged, ConnectionState.Reconnecting);

    expect(states).toContain("reconnecting");
  });

  it("disconnects cleanly", async () => {
    const room = new FakeRoom();
    const provider = new LivekitVoiceProvider(() => room as never);
    await provider.connect({ serverUrl: "wss://x", token: "jwt" });

    await provider.disconnect();

    expect(room.disconnect).toHaveBeenCalled();
    expect(provider.connectionState).toBe("disconnected");
  });
});
