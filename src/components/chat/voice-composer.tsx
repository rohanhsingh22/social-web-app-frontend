import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChatFeedback } from "@/components/chat/chat-feedback";
import { Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import recorderUrl from "./voice-recorder.worklet.js?url&no-inline";

const VOICE_SAMPLE_RATE = 8_000;

function encodeWav(samples: Uint8Array) {
  const length = samples.length - samples.length % 2;
  const bytes = new Uint8Array(44 + length);
  const header = new DataView(bytes.buffer);
  bytes.set(new TextEncoder().encode("RIFF"), 0);
  bytes.set(new TextEncoder().encode("WAVEfmt "), 8);
  bytes.set(new TextEncoder().encode("data"), 36);
  header.setUint32(4, bytes.length - 8, true);
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true);
  header.setUint16(22, 1, true);
  header.setUint32(24, VOICE_SAMPLE_RATE, true);
  header.setUint32(28, VOICE_SAMPLE_RATE, true);
  header.setUint16(32, 1, true);
  header.setUint16(34, 8, true);
  header.setUint32(40, length, true);
  bytes.set(samples.subarray(0, length), 44);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function VoicePlayer({ audio }: { audio: string }) {
  return <audio aria-label="Voice message" className="block w-64 max-w-full" controls preload="none" src={`data:audio/wav;base64,${audio}`} />;
}

type Recording = {
  context?: AudioContext;
  stream?: MediaStream;
  node?: AudioWorkletNode;
  timer?: number;
};

function release(recording: Recording) {
  window.clearTimeout(recording.timer);
  recording.node?.port.close();
  recording.stream?.getTracks().forEach((track) => track.stop());
  if (recording.context && recording.context.state !== "closed") void recording.context.close().catch(() => undefined);
}

export type VoiceComposerOptions = {
  disabled: boolean;
  onSend: (audio: string) => Promise<void>;
};

export function VoiceComposer({
  disabled,
  onSend,
  children,
}: VoiceComposerOptions & { children: (trigger: ReactNode, preview: ReactNode) => ReactNode }) {
  const current = useRef<Recording | null>(null);
  const [status, setStatus] = useState<"idle" | "starting" | "recording" | "sending">("idle");
  const [audio, setAudio] = useState<string>();
  const [error, setError] = useState("");

  useEffect(() => () => {
    if (current.current) release(current.current);
    current.current = null;
  }, []);

  async function start() {
    if (current.current || disabled) return;
    const recording: Recording = {};
    current.current = recording;
    setError("");
    setStatus("starting");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Microphone unavailable");
      const context = recording.context = new AudioContext();
      const resumed = context.resume().then(() => true, () => false);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (current.current !== recording) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      recording.stream = stream;
      const [playing] = await Promise.all([resumed, context.audioWorklet.addModule(recorderUrl)]);
      if (!playing) throw new Error("Audio context could not start");
      if (current.current !== recording) return;
      const node = recording.node = new AudioWorkletNode(context, "voice-recorder", { numberOfOutputs: 0 });
      const finish = () => node.port.postMessage("finish");
      node.port.onmessage = ({ data }: MessageEvent<Uint8Array>) => {
        release(recording);
        current.current = null;
        setStatus("idle");
        if (data.length < VOICE_SAMPLE_RATE) {
          setError("Record at least 1 second to send a voice note.");
          return;
        }
        setAudio(encodeWav(data));
      };
      context.createMediaStreamSource(stream).connect(node);
      recording.timer = window.setTimeout(finish, 10000);
      setStatus("recording");
    } catch {
      if (current.current !== recording) return;
      release(recording);
      current.current = null;
      setStatus("idle");
      setError("Could not access your microphone.");
    }
  }

  async function send() {
    if (!audio || disabled || status !== "idle") return;
    setStatus("sending");
    setError("");
    try {
      await onSend(audio);
      setAudio(undefined);
    } catch (failure) {
      setError(failure instanceof Error && failure.message
        ? failure.message
        : "Could not send the voice message. Try again.");
    } finally {
      setStatus("idle");
    }
  }

  const recording = status === "recording";
  const label = recording ? "Stop recording" : "Record a voice note (1 to 10 seconds)";
  const trigger = (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      className={recording
        ? "shrink-0 bg-danger-soft text-danger-ink hover:bg-danger-soft hover:text-danger-ink"
        : "shrink-0"}
      aria-label={label}
      title={recording ? "Recording voice note. Click to stop." : label}
      onClick={recording ? () => current.current?.node?.port.postMessage("finish") : start}
      disabled={!recording && (disabled || status !== "idle" || Boolean(audio))}
    >
      {recording ? (
        <span className="flex h-4 items-center gap-0.5" aria-hidden>
          <span className="h-1.5 w-0.5 rounded-full bg-current motion-safe:animate-bounce motion-safe:[animation-duration:600ms]" />
          <span className="h-3 w-0.5 rounded-full bg-current motion-safe:animate-bounce motion-safe:[animation-delay:120ms] motion-safe:[animation-duration:600ms]" />
          <span className="h-2 w-0.5 rounded-full bg-current motion-safe:animate-bounce motion-safe:[animation-delay:240ms] motion-safe:[animation-duration:600ms]" />
          <span className="h-1 w-0.5 rounded-full bg-current motion-safe:animate-bounce motion-safe:[animation-delay:360ms] motion-safe:[animation-duration:600ms]" />
        </span>
      ) : (
        <Mic className="size-4" aria-hidden />
      )}
    </Button>
  );

  const preview = (audio || error || status === "sending") && (
    <div className="flex flex-wrap items-center gap-2 px-4 pb-2">
      {audio && (
        <>
          <VoicePlayer audio={audio} />
          <Button type="button" size="sm" onClick={send} disabled={disabled || status === "sending"}>Send voice note</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => { setAudio(undefined); setError(""); }} disabled={status === "sending"}>Discard</Button>
        </>
      )}
      {error ? <ChatFeedback key={error} message={error} />
        : status === "sending" ? <ChatFeedback key="sending" message="Sending voice message…" tone="sending" /> : null}
    </div>
  );

  return children(trigger, preview);
}
