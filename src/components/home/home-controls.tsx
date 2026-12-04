import { useState } from "react";
import { Mic, MicOff, PhoneOff, Users, Volume2, VolumeX } from "lucide-react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { useAuthSession } from "@/features/auth/api";
import { useHome } from "@/features/home/use-home";
import {
  getHomeErrorCode,
  useHomeActions,
} from "@/features/home/use-home-actions";
import { homeErrorMessage } from "@/features/home/home-errors";
import type { HomeVoiceContextValue } from "@/features/home/voice/use-home-voice-context";
import type { HomeMember } from "@/types/domain";
import { cn } from "@/lib/utils";

const controlClass =
  "rounded-full border border-white/15 bg-[#1a191b]/90 text-[#f5eee6] shadow-md backdrop-blur-sm hover:bg-[#383239] hover:text-white";
const warningClass = "bg-[#8e473c] hover:bg-[#a85549]";

// Minimal Home controls (spec #83): mute, speaker, leave — plus owner-only
// removal. No room ids, servers, or connection internals surface here.
export function HomeControls({ voice }: { voice: HomeVoiceContextValue }) {
  const { home } = useHome();
  const authQuery = useAuthSession();
  const userId = authQuery.data?.user.id;
  const actions = useHomeActions();
  const [actionError, setActionError] = useState<string | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<HomeMember | null>(null);
  const [removing, setRemoving] = useState(false);

  const myRole = home?.members.find((m) => m.userId === userId)?.role;
  const isOwner = myRole === "OWNER";
  const peers = home?.members.filter((m) => m.userId !== userId) ?? [];
  const voiceFailed =
    voice.connectionState === "disconnected" && voice.error !== null;

  async function handleLeave() {
    setLeaving(true);
    setActionError(null);
    try {
      await actions.leaveHome(undefined).unwrap();
      voice.disconnect();
      setLeaveOpen(false);
    } catch (error) {
      setActionError(getHomeErrorCode(error) ?? "UNKNOWN");
    } finally {
      setLeaving(false);
    }
  }

  async function handleRemove() {
    if (!removeTarget) {
      return;
    }

    setRemoving(true);
    setActionError(null);
    try {
      await actions.removeMember(removeTarget.userId).unwrap();
      setRemoveTarget(null);
    } catch (error) {
      setActionError(getHomeErrorCode(error) ?? "UNKNOWN");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div className="pointer-events-auto relative flex max-w-full flex-col items-center gap-1.5">
      {voice.error && (
        <p
          role="alert"
          className="rounded-md bg-[#1a191b]/95 px-2 py-1 text-center text-xs text-[#ffb0a0]"
        >
          {homeErrorMessage(voice.error)}{" "}
          {voiceFailed && (
            <Button
              variant="plain"
              size="none"
              type="button"
              className="font-semibold underline"
              onClick={() => voice.retry()}
            >
              Retry
            </Button>
          )}
        </p>
      )}
      {actionError !== null && (
        <p
          role="alert"
          className="rounded-md bg-[#1a191b]/95 px-2 py-1 text-center text-xs text-[#ffb0a0]"
        >
          {homeErrorMessage(actionError)}
        </p>
      )}
      <div className="flex items-center justify-center gap-2">
        <Button
          size="icon"
          variant="outline"
          className={cn(controlClass, voice.isMuted && warningClass)}
          aria-label={voice.isMuted ? "Unmute microphone" : "Mute microphone"}
          aria-pressed={!voice.isMuted}
          disabled={voice.connectionState !== "connected"}
          onClick={() => voice.toggleMute()}
        >
          {voice.isMuted ? (
            <MicOff className="h-4 w-4" aria-hidden />
          ) : (
            <Mic className="h-4 w-4" aria-hidden />
          )}
        </Button>
        <Button
          size="icon"
          variant="outline"
          className={controlClass}
          aria-label={voice.isSpeakerEnabled ? "Mute speaker" : "Enable speaker"}
          aria-pressed={voice.isSpeakerEnabled}
          onClick={() => voice.toggleSpeaker()}
        >
          {voice.isSpeakerEnabled ? (
            <Volume2 className="h-4 w-4" aria-hidden />
          ) : (
            <VolumeX className="h-4 w-4" aria-hidden />
          )}
        </Button>
        <Button
          size="icon"
          variant="outline"
          className={cn(controlClass, warningClass)}
          aria-label="Leave Home"
          onClick={() => setLeaveOpen(true)}
        >
          <PhoneOff className="h-4 w-4" aria-hidden />
        </Button>
        {peers.length > 0 && (
          <details>
            <summary
              aria-label={isOwner ? "Manage Home members" : "Home members"}
              className={cn(
                controlClass,
                "grid size-11 cursor-pointer list-none place-items-center [&::-webkit-details-marker]:hidden",
              )}
            >
              <Users className="size-4" aria-hidden />
            </summary>
            <ul
              className="absolute inset-x-0 bottom-full mb-2 max-h-48 overflow-y-auto rounded-xl border border-white/15 bg-[#1a191b]/95 px-2 shadow-xl divide-y divide-white/10"
              aria-label="Home members"
            >
              {peers.map((member) => (
                <li
                  key={member.userId}
                  className="flex items-center justify-between gap-2 py-1.5"
                >
                  <span className="truncate text-sm">{member.displayName}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-pressed={voice.mutedParticipants.has(member.userId)}
                    className="text-[#f5eee6] hover:bg-white/10 hover:text-white"
                    aria-label={`Mute ${member.displayName} for me`}
                    onClick={() => voice.toggleParticipantMute(member.userId)}
                  >
                    {voice.mutedParticipants.has(member.userId)
                      ? "Unmute"
                      : "Mute"}
                  </Button>
                  {isOwner && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-[#f5eee6] hover:bg-white/10 hover:text-white"
                      aria-label={`Remove ${member.displayName} from Home`}
                      onClick={() => setRemoveTarget(member)}
                    >
                      Remove
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      <p
        className="rounded-md bg-[#1a191b]/85 px-2 py-0.5 text-center text-xs text-[#e2d8cf]"
        aria-live="polite"
      >
        {voice.connectionState === "connected"
          ? "Voice connected"
          : voice.connectionState === "connecting" || voice.rejoining
            ? "Connecting voice…"
            : voice.connectionState === "reconnecting"
              ? "Reconnecting…"
              : "Voice disconnected"}
      </p>
      <ConfirmDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        title="Leave Home?"
        description={
          isOwner || peers.length === 1
            ? "Leaving will close this Home for everyone."
            : "You will leave this Home."
        }
        confirmLabel="Leave"
        destructive
        confirming={leaving}
        onConfirm={() => void handleLeave()}
      />
      <ConfirmDialog
        open={removeTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRemoveTarget(null);
          }
        }}
        title={`Remove ${removeTarget?.displayName ?? "member"}?`}
        description={
          peers.length === 1
            ? "Removing this member will close the Home for both of you."
            : "They will leave the Home immediately."
        }
        confirmLabel="Remove"
        destructive
        confirming={removing}
        onConfirm={() => void handleRemove()}
      />
    </div>
  );
}
