import { useId, useRef } from "react";
import { AudioLines, ChevronDown, Crown, Mic, MicOff } from "lucide-react";
import type { HomeMember } from "@/types/domain";
import { cn } from "@/lib/utils";
import { HomeIdentityActions } from "./home-identity-card";

export function HomeCharacterLabel({
  member,
  speaking = false,
  microphoneEnabled,
  expanded,
  align,
  onToggle,
  onCollapse,
}: {
  member: HomeMember;
  speaking?: boolean;
  microphoneEnabled?: boolean;
  expanded: boolean;
  align?: "left" | "center" | "right";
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
      className={cn("relative text-[#f5eee6]", align && "w-max max-w-24 sm:max-w-36")}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !expanded) return;
        event.stopPropagation();
        collapse();
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => onToggle(member.userId)}
        aria-expanded={expanded}
        aria-controls={detailsId}
        aria-label={label}
        title={label}
        className={cn(
          "flex min-h-11 w-full cursor-pointer items-center gap-1.5 rounded-xl border border-[#f0c68f]/25 bg-linear-to-r from-[#62452e] via-[#423129] to-[#2c2529] px-2 text-left text-xs! font-semibold! shadow-[0_10px_28px_#100b1670] hover:brightness-110 focus-visible:-outline-offset-2! focus-visible:outline-[#ffc37a]!",
          expanded && (align ? "rounded-t-none" : "rounded-b-none"),
          isSpeaking && "border-[#ffc37a] text-[#ffcf98]",
          offline && "text-[#c8bcb4]",
        )}
      >
        <span className="min-w-0 flex-1 py-1.5 leading-tight wrap-anywhere">
          {owner && (
            <Crown className="mr-1 inline size-3 align-[-2px] text-[#ffd09b]" aria-hidden />
          )}
          {member.displayName}
          {voiceStatus && (
            <span
              title={voiceStatus}
              className={cn(
                "ml-1 inline-block align-[-2px]",
                isSpeaking ? "text-[#b5e2ba]" : "text-[#ffd09b]",
                microphoneEnabled === false && "text-[#ffb0a0]",
              )}
            >
              <VoiceIcon className="size-3.5" aria-hidden />
            </span>
          )}
        </span>
        {offline && (
          <span
            className="size-1.5 shrink-0 rounded-full bg-current"
            aria-hidden
          />
        )}
        <ChevronDown
          className={cn(
            "ml-auto size-3.5 shrink-0 text-[#ffd09b] motion-safe:transition-transform",
            expanded && "rotate-180",
          )}
          aria-hidden
        />
      </button>
      <div
        id={detailsId}
        ref={detailsRef}
        hidden={!expanded}
        className={cn(
          "border border-[#f0c68f]/25 bg-[#201d20]/95 shadow-[0_10px_28px_#100b1670] backdrop-blur-md",
          align
            ? "absolute bottom-full max-h-48 w-36 overflow-y-auto overscroll-contain rounded-xl sm:w-40"
            : "rounded-b-xl border-t-0",
          align === "left" && "left-0 rounded-bl-none",
          align === "center" && "left-1/2 -translate-x-1/2",
          align === "right" && "right-0 rounded-br-none",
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
