import { AudioLines, Crown } from "lucide-react";
import type { HomeMember } from "@/types/domain";
import { cn } from "@/lib/utils";

export function HomeCharacterLabel({
  member,
  speaking = false,
  onSelect,
}: {
  member: HomeMember;
  speaking?: boolean;
  onSelect?: (member: HomeMember) => void;
}) {
  const offline = member.presence === "offline";
  const owner = member.isOwner ?? member.role === "OWNER";
  const label = [
    member.displayName,
    owner && "Home owner",
    offline && "offline",
    speaking && "speaking",
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <button
      type="button"
      onClick={() => onSelect?.(member)}
      aria-haspopup="dialog"
      aria-label={label}
      title={label}
      className={cn(
        "flex min-h-8 max-w-24 items-center gap-1.5 rounded-lg border border-white/15 bg-[#1a191b]/90 px-2.5 text-xs font-semibold text-[#f5eee6] shadow-sm backdrop-blur-sm hover:bg-[#302826] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffc37a] sm:max-w-36",
        speaking && "border-[#ffc37a] text-[#ffcf98]",
        offline && "text-[#c8bcb4]",
      )}
    >
      {owner && (
        <Crown className="size-3 shrink-0 text-[#ffc37a]" aria-hidden />
      )}
      <span className="truncate">{member.displayName}</span>
      {speaking && <AudioLines className="size-3.5 shrink-0" aria-hidden />}
      {offline && (
        <span
          className="size-1.5 shrink-0 rounded-full bg-current"
          aria-hidden
        />
      )}
    </button>
  );
}
