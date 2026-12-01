import { Hash } from "lucide-react";
import type { Channel } from "@/types/domain";

export function ChannelGlyph({
  channel,
  className,
}: {
  channel?: Pick<Channel, "name" | "type">;
  className: string;
}) {
  const initials = channel?.type === "language"
    ? Array.from(channel.name.trim()).slice(0, 2).join("").toUpperCase()
    : "";

  return initials ? (
    <span className="text-[11px] font-bold leading-none" aria-hidden>
      {initials}
    </span>
  ) : (
    <Hash className={className} aria-hidden />
  );
}
