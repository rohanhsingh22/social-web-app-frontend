import { Button } from "@/components/ui/button";
import { useId, useRef } from "react";
import { AudioLines, ChevronDown, CircleMinus, Crown, Mic, MicOff } from "lucide-react";
import { UserAvatar } from "@/components/common/user-avatar";
import type { HomeMember } from "@/types/domain";
import { cn } from "@/lib/utils";
import { HomeIdentityActions } from "./home-identity-card";
import { homePanelClass, homePanelHeaderClass } from "./home-panel-styles";

export function HomeCharacterLabel({
  member,
  speaking = false,
  microphoneEnabled,
  expanded,
  anchored = false,
  onToggle,
  onCollapse,
}: {
  member: HomeMember;
  speaking?: boolean;
  microphoneEnabled?: boolean;
  expanded: boolean;
  anchored?: boolean;
  onToggle: (userId: string) => void;
  onCollapse: (userId: string) => void;
}) {
  const detailsId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);
  const offline = member.presence === "offline";
  const isSpeaking = speaking && !offline && microphoneEnabled !== false;
  const voiceStatus = offline
    ? undefined
    : isSpeaking
      ? "speaking"
      : microphoneEnabled === true
        ? "microphone on"
        : microphoneEnabled === false
          ? "microphone muted"
          : undefined;
  const VoiceIcon = isSpeaking ? AudioLines : microphoneEnabled ? Mic : MicOff;
  const owner = member.isOwner ?? member.role === "OWNER";
  const label = [
    member.displayName,
    member.isSelf && "you",
    owner && "Home owner",
    offline && "offline",
    voiceStatus,
  ]
    .filter(Boolean)
    .join(", ");

  function collapse() {
    if (detailsRef.current?.contains(document.activeElement)) {
      triggerRef.current?.focus();
    }
    onCollapse(member.userId);
  }

  return (
    <div
      className={cn(
        homePanelClass,
        anchored && "w-32 sm:w-40",
        // Keep the expanded panel clear of the controls near the bottom of Home.
        anchored && expanded && "-translate-y-1/2",
        isSpeaking && "border-[#ffc37a]",
      )}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !expanded) return;
        event.stopPropagation();
        collapse();
      }}
    >
      <div className={cn(homePanelHeaderClass, "flex min-h-11 items-stretch", isSpeaking && "text-[#ffcf98]")}>
        <div className="flex min-w-0 flex-1 items-center gap-1.5 pl-2 text-[13px] font-semibold" title={label}>
          <span aria-hidden className="shrink-0">
            <UserAvatar user={member} size={28} fallback="icon" />
          </span>
          <span className="grid min-w-0 flex-1 gap-0.5 leading-tight">
            <span className="flex min-w-0 items-center gap-1">
              {owner && (
                <Crown className="size-3 shrink-0 text-[#ffd09b]" aria-hidden />
              )}
              <span className="truncate">{member.displayName}</span>
              {voiceStatus && (
                <span
                  title={voiceStatus}
                  className={cn(
                    "shrink-0",
                    isSpeaking ? "text-[#b5e2ba]" : "text-[#ffd09b]",
                    microphoneEnabled === false && "text-[#ffb0a0]",
                  )}
                >
                  <VoiceIcon className="size-3.5" aria-hidden />
                </span>
              )}
            </span>
            {offline && (
              <span className="flex items-center gap-1 text-[11px] font-medium tracking-normal text-[#ded3cc]">
                <CircleMinus className="size-3 shrink-0" aria-hidden />
                Offline
              </span>
            )}
          </span>
        </div>
        <Button
          variant="plain"
          size="none"
          ref={triggerRef}
          type="button"
          onClick={() => onToggle(member.userId)}
          aria-expanded={expanded}
          aria-controls={detailsId}
          aria-label={`Actions for ${member.displayName}`}
          className="grid min-w-8 shrink-0 place-items-center text-[#ffd09b] hover:bg-white/5 focus-visible:-outline-offset-2 focus-visible:outline-[#ffc37a] pointer-coarse:min-w-11"
        >
          <ChevronDown
            className={cn("size-3.5 motion-safe:transition-transform", expanded && "rotate-180")}
            aria-hidden
          />
        </Button>
      </div>
      <div
        id={detailsId}
        ref={detailsRef}
        hidden={!expanded}
        className={cn(
          "border-t border-[#f0c68f]/20",
          anchored && "max-h-24 overflow-y-auto overscroll-contain sm:max-h-36",
        )}
      >
        <HomeIdentityActions
          member={member}
          expanded={expanded}
          onActionComplete={collapse}
        />
      </div>
    </div>
  );
}
