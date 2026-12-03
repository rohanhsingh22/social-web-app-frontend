import { useCallback, useEffect, useRef, useState } from "react";
import {
  useHomeVoiceTokenMutation,
  useRecordHomeEventMutation,
} from "@/features/home/api";
import { getHomeErrorCode } from "@/features/home/use-home-actions";
import { LivekitVoiceProvider } from "./livekit-home-voice-provider";
import {
  MAX_VOICE_REJOIN_ATTEMPTS,
  reconnectDelay,
  shouldAutoRejoin,
} from "./voice-reconnect";
import type {
  HomeVoiceConnectionState,
  VoiceProvider,
} from "./home-voice-provider";

// Voice session state (spec #96, #98). Owns connection/mute/speaker/speakers
// only — never HomeMembership, invitations, or join requests. Reconnects and
// token refreshes never touch membership (backend spec #56-58).
export function useHomeVoice(input: {
  homeId: string | null;
  autoConnect?: boolean;
  provider?: VoiceProvider;
}) {
  const { homeId, autoConnect = true, provider: injected } = input;
  const providerRef = useRef<VoiceProvider | null>(null);
  if (!providerRef.current) {
    providerRef.current = injected ?? new LivekitVoiceProvider();
  }

  const [getToken] = useHomeVoiceTokenMutation();
  const [recordEvent] = useRecordHomeEventMutation({
    selectFromResult: () => ({}),
  });
  const [connectionState, setConnectionState] =
    useState<HomeVoiceConnectionState>("disconnected");
  // Join muted: no surprise hot mic; one tap to speak.
  const [isMuted, setIsMuted] = useState(true);
  const [isSpeakerEnabled, setIsSpeakerEnabled] = useState(true);
  const [mutedParticipants, setMutedParticipants] = useState<
    ReadonlySet<string>
  >(new Set());
  const [speakingIds, setSpeakingIds] = useState<string[]>([]);
  const [microphones, setMicrophones] = useState<ReadonlyMap<string, boolean>>(
    () => new Map(),
  );
  const [error, setError] = useState<string | null>(null);
  // True while a rejoin backoff timer is armed. Kept separate from
  // connectionState on purpose: flipping connectionState inside the retry
  // effect would re-trigger its own cleanup and cancel the timer.
  const [rejoining, setRejoining] = useState(false);
  const stateRef = useRef(connectionState);
  const mutedRef = useRef(isMuted);
  const homeIdRef = useRef(homeId);
  // Set for user-initiated disconnects (leave, unmount, homeless) so only
  // UNEXPECTED drops auto-rejoin. Attempt budget resets on every connect.
  const intentionalRef = useRef(false);
  const attemptsRef = useRef(0);
  const retryTimerRef = useRef<number | null>(null);
  const generationRef = useRef(0);

  useEffect(() => {
    stateRef.current = connectionState;
  }, [connectionState]);

  useEffect(() => {
    mutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    homeIdRef.current = homeId;
  }, [homeId]);

  useEffect(() => {
    const provider = providerRef.current;
    if (!provider) {
      return;
    }

    return provider.subscribe({
      onConnectionState: (next) => {
        const previous = stateRef.current;
        stateRef.current = next;
        setConnectionState(next);
        if (next === "connected") {
          if (previous !== "connected") {
            const recovered =
              previous === "reconnecting" || attemptsRef.current > 0;
            void recordEvent(
              recovered ? "voice.reconnected" : "voice.connected",
            );
          }
          attemptsRef.current = 0;
          setRejoining(false);
          setError(null);
        }
        if (
          next === "disconnected" &&
          previous === "connected" &&
          !intentionalRef.current
        ) {
          void recordEvent("voice.disconnected");
        }
      },
      onSpeakersChanged: (identities) => setSpeakingIds(identities),
      onMicrophonesChanged: setMicrophones,
      onError: (code) => setError(code),
    });
  }, [recordEvent]);

  const connectInternal = useCallback(
    async (resetAttempts: boolean) => {
      const provider = providerRef.current;
      if (
        !provider ||
        !homeIdRef.current ||
        stateRef.current === "connected" ||
        stateRef.current === "connecting" ||
        stateRef.current === "reconnecting"
      ) {
        return;
      }

      intentionalRef.current = false;
      const generation = ++generationRef.current;
      if (resetAttempts) {
        attemptsRef.current = 0;
      }
      setRejoining(false);
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      setError(null);
      stateRef.current = "connecting";
      setConnectionState("connecting");

      let credentials: { token: string; serverUrl: string };
      try {
        const result = await getToken(undefined).unwrap();
        if (!result.token || !result.serverUrl) {
          throw new Error("VOICE_UNAVAILABLE");
        }
        credentials = { token: result.token, serverUrl: result.serverUrl };
      } catch (requestError) {
        if (generation !== generationRef.current) return;
        const code = getHomeErrorCode(requestError) ?? "VOICE_CONNECT_FAILED";
        // Missing server configuration never self-heals mid-session — don't
        // burn the rejoin budget on it. Manual Retry still works after the
        // server is provisioned and restarted.
        if (code === "VOICE_UNAVAILABLE" || code === "NOT_HOME_MEMBER") {
          intentionalRef.current = true;
        }
        stateRef.current = "disconnected";
        setConnectionState("disconnected");
        setError(code);
        return;
      }

      if (generation !== generationRef.current) return;
      try {
        await provider.connect(credentials);
      } catch (connectError) {
        if (generation !== generationRef.current) return;
        stateRef.current = "disconnected";
        setConnectionState("disconnected");
        setError(getHomeErrorCode(connectError) ?? "VOICE_CONNECT_FAILED");
        void recordEvent("voice.connect_failed");
        return;
      }

      if (generation !== generationRef.current || mutedRef.current) return;
      try {
        await provider.setMicrophoneEnabled(true);
      } catch {
        if (generation !== generationRef.current) return;
        mutedRef.current = true;
        setIsMuted(true);
        setError("MICROPHONE_BLOCKED");
      }
    },
    [getToken, recordEvent],
  );

  const connect = useCallback(() => {
    void connectInternal(true);
  }, [connectInternal]);

  const disconnect = useCallback(async () => {
    intentionalRef.current = true;
    generationRef.current += 1;
    setRejoining(false);
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    await providerRef.current?.disconnect().catch(() => undefined);
    setSpeakingIds([]);
  }, []);

  // Unexpected drops (WiFi loss beyond the SDK retry, expired tokens, tab
  // sleep kills) rejoin with a FRESH token on backoff. Membership is never
  // touched — when the Home is gone, homeId is null and this stays quiet.
  useEffect(() => {
    if (
      !shouldAutoRejoin({
        autoConnect,
        homeId: homeIdRef.current,
        connectionState,
        intentional: intentionalRef.current,
        attempts: attemptsRef.current,
      })
    ) {
      if (
        connectionState === "disconnected" &&
        attemptsRef.current >= MAX_VOICE_REJOIN_ATTEMPTS
      ) {
        setRejoining(false);
        setError((current) => current ?? "VOICE_RECONNECT_FAILED");
      }
      return;
    }

    attemptsRef.current += 1;
    setRejoining(true);
    retryTimerRef.current = window.setTimeout(() => {
      retryTimerRef.current = null;
      const generation = generationRef.current;
      void providerRef.current
        ?.disconnect()
        .catch(() => undefined)
        .then(() => {
          if (generation !== generationRef.current || intentionalRef.current)
            return;
          // Fresh token path: reset the in-flight guard and reconnect
          // WITHOUT resetting the attempt budget.
          stateRef.current = "disconnected";
          void connectInternal(false);
        });
    }, reconnectDelay(attemptsRef.current));

    return () => {
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      setRejoining(false);
    };
  }, [connectionState, autoConnect, connectInternal]);

  useEffect(() => {
    if (!autoConnect) {
      return;
    }

    if (homeId) {
      void connect();
    } else {
      void disconnect();
    }
  }, [homeId, autoConnect, connect, disconnect]);

  useEffect(() => {
    const provider = providerRef.current;
    return () => {
      intentionalRef.current = true;
      generationRef.current += 1;
      stateRef.current = "disconnected";
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      void provider?.disconnect().catch(() => undefined);
    };
  }, []);

  const toggleMute = useCallback(async () => {
    const provider = providerRef.current;
    if (!provider || stateRef.current !== "connected") {
      return;
    }

    const nextMuted = !mutedRef.current;
    try {
      await provider.setMicrophoneEnabled(!nextMuted);
      mutedRef.current = nextMuted;
      setIsMuted(nextMuted);
    } catch {
      setError("MICROPHONE_BLOCKED");
    }
  }, []);

  const toggleSpeaker = useCallback(() => {
    const provider = providerRef.current;
    if (!provider) {
      return;
    }

    const nextEnabled =
      error === "AUDIO_PLAYBACK_BLOCKED" || !provider.speakerEnabled;
    if (error === "AUDIO_PLAYBACK_BLOCKED") setError(null);
    provider.setSpeakerEnabled(nextEnabled);
    setIsSpeakerEnabled(nextEnabled);
  }, [error]);

  function toggleParticipantMute(userId: string) {
    const next = new Set(mutedParticipants);
    const muted = !next.has(userId);
    if (muted) next.add(userId);
    else next.delete(userId);
    providerRef.current?.setParticipantMuted(userId, muted);
    setMutedParticipants(next);
  }

  return {
    connectionState,
    rejoining,
    isMuted,
    isSpeakerEnabled,
    mutedParticipants,
    speakingIds,
    microphones,
    error,
    connect: () => void connect(),
    disconnect: () => void disconnect(),
    retry: () => void connect(),
    toggleMute: () => void toggleMute(),
    toggleSpeaker,
    toggleParticipantMute,
    clearError: () => setError(null),
  };
}
