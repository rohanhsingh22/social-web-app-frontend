import clsx from "clsx";
import { Link } from "react-router-dom";
import { Users } from "lucide-react";
import { ChannelGlyph } from "@/features/channels/channel-glyph";
import { ToliBadge } from "@/components/toli/toli-badge";
import { channelColor } from "@/lib/channel-colors";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { Channel } from "@/types/domain";

export function ChannelList({
  activeSlug,
  channels,
  isLoading,
  onSelect,
  fullHeight = false,
  showHeader = true,
  toliChannel = null,
  compact = false,
  collapsed = false,
}: {
  activeSlug: string;
  channels: Channel[];
  isLoading: boolean;
  onSelect?: () => void;
  fullHeight?: boolean;
  showHeader?: boolean;
  toliChannel?: Channel | null;
  compact?: boolean;
  collapsed?: boolean;
}) {
  const roomLinkClass = collapsed
    ? "mx-auto grid size-9 place-items-center rounded-lg transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-ink pointer-coarse:size-11"
    : compact
      ? "flex min-h-8 items-center gap-2 rounded-lg px-2.5 py-1 text-[13px] transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-ink pointer-coarse:min-h-11"
      : "mb-1 flex items-center gap-3 rounded-lg px-3 py-3 text-sm transition-colors hover:bg-surface-hover";
  const roomIconClass = compact
    ? "grid size-6 shrink-0 place-items-center rounded-md"
    : "grid h-9 w-9 place-items-center rounded-lg";
  const activeRoomClass = compact ? "bg-brand-soft" : "bg-surface-hover";
  const roomGlyphClass = compact ? "size-3.5" : "size-4";

  function renderChannel(channel: Channel) {
    const color = channelColor(channel.type);
    const active = activeSlug === channel.slug;
    const isToli = channel.type === "toli";
    const link = (
      <Link
        key={channel.id}
        to={channel.isDefault && !isToli ? "/" : `/channels/${channel.slug}`}
        onClick={onSelect}
        aria-label={collapsed ? channel.name : undefined}
        aria-current={active ? "page" : undefined}
        className={clsx(roomLinkClass, active && activeRoomClass)}
      >
        <span className={cn(roomIconClass, color.bg, color.text)}>
          {isToli ? (
            <Users className={roomGlyphClass} aria-hidden />
          ) : (
            <ChannelGlyph channel={channel} className={roomGlyphClass} />
          )}
        </span>
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1">
              <span
                className={clsx(
                  "block truncate",
                  compact && !isToli ? "font-medium" : "font-semibold",
                  active && compact && !isToli ? "text-brand-ink" : "text-ink",
                )}
              >
                {channel.name}
              </span>
              {isToli && channel.toli && (
                <ToliBadge name={channel.toli.name} className="mt-0.5" />
              )}
            </span>
            {(!compact || channel.onlineCount > 0) && (
              <span className="text-xs tabular-nums text-ink-muted">
                {channel.onlineCount}
              </span>
            )}
          </>
        )}
      </Link>
    );

    return collapsed ? (
      <Tooltip key={channel.id}>
        <TooltipTrigger asChild>{link}</TooltipTrigger>
        <TooltipContent side="right" sideOffset={10}>
          {channel.name}
        </TooltipContent>
      </Tooltip>
    ) : (
      link
    );
  }

  return (
    <div
      className={clsx(
        "flex flex-col",
        !compact && (fullHeight ? "h-dvh" : "h-full"),
      )}
    >
      {showHeader ? (
        <div className="border-b border-line p-4">
          <h2 className="text-base font-bold text-ink">Channels</h2>
          <p className="mt-1 text-xs text-ink-subtle">Public live rooms</p>
        </div>
      ) : null}
      <div
        className={
          compact ? "grid gap-0.5" : "chat-scrollbar flex-1 overflow-y-auto p-2"
        }
      >
        {isLoading ? (
          <div className={clsx("space-y-2", !collapsed && "p-2")}>
            {[1, 2, 3, 4, 5].map((item) => (
              <Skeleton
                key={item}
                className={clsx(
                  "rounded-lg",
                  collapsed
                    ? "mx-auto size-6"
                    : compact
                      ? "h-8 w-full"
                      : "h-11 w-full",
                )}
              />
            ))}
          </div>
        ) : null}

        {toliChannel ? (
          <div className={collapsed ? undefined : "mb-2"}>
            {!collapsed && (
              <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wide text-ink-subtle">
                My Toli
              </p>
            )}
            {renderChannel(toliChannel)}
          </div>
        ) : null}

        {channels.map(renderChannel)}
      </div>
    </div>
  );
}
