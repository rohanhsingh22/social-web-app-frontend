import { useEffect, useRef, type Ref } from "react";
import { PanelLeftClose, PanelLeftOpen, RefreshCw, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { broadcastPath } from "@/features/channels/broadcast-path";
import { ChannelGlyph } from "@/features/channels/channel-glyph";
import { channelColor } from "@/lib/channel-colors";
import { cn } from "@/lib/utils";
import type { Channel } from "@/types/domain";

function BroadcastLink({ channel, active }: { channel: Channel; active: boolean }) {
  const color = channelColor(channel.type);
  const Icon = channel.type === "toli" ? UsersRound : null;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          to={broadcastPath(channel)}
          aria-current={active ? "page" : undefined}
          aria-label={`${channel.name}, ${channel.onlineCount.toLocaleString()} online`}
          className="broadcast-link"
        >
          <span className={cn("broadcast-glyph", color.bg, color.text)}>
            {Icon ? <Icon size={17} aria-hidden /> : <ChannelGlyph channel={channel} className="size-[17px]" />}
          </span>
          <span className="broadcast-name">{channel.name}</span>
          {channel.onlineCount > 0 && <span className="broadcast-count">{channel.onlineCount.toLocaleString()}</span>}
        </Link>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={10}>{channel.name}</TooltipContent>
    </Tooltip>
  );
}

export function BroadcastSidebar({
  activeSlug, channels, toliChannel, cityChannel, ageChannel, isLoading, hasError, onRetry,
  expanded, toggleRef, onToggle,
}: {
  activeSlug?: string;
  channels: Channel[];
  toliChannel?: Channel;
  cityChannel?: Channel;
  ageChannel?: Channel;
  isLoading: boolean;
  hasError: boolean;
  onRetry: () => void;
  expanded: boolean;
  toggleRef: Ref<HTMLButtonElement>;
  onToggle: () => void;
}) {
  const listRef = useRef<HTMLElement>(null);
  const hasActiveRoom = channels.some(({ slug }) => slug === activeSlug) ||
    Boolean(toliChannel && toliChannel.slug === activeSlug) ||
    cityChannel?.slug === activeSlug && Boolean(cityChannel) ||
    ageChannel?.slug === activeSlug && Boolean(ageChannel);
  const toggleLabel = expanded ? "Collapse Live Channels" : "Expand Live Channels";
  const ToggleIcon = expanded ? PanelLeftClose : PanelLeftOpen;

  useEffect(() => {
    if (hasActiveRoom) {
      listRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest" });
    }
  }, [activeSlug, expanded, hasActiveRoom]);

  return (
    <aside className="broadcast-sidebar" aria-labelledby="broadcast-title">
      <div className="broadcast-masthead">
        <h2 id="broadcast-title">Live Channels</h2>
        <button
          ref={toggleRef}
          type="button"
          className="broadcast-toggle"
          aria-controls="broadcast-rooms"
          aria-expanded={expanded}
          aria-label={toggleLabel}
          title={toggleLabel}
          onClick={onToggle}
        >
          <ToggleIcon size={19} aria-hidden />
        </button>
      </div>
      <TooltipProvider delayDuration={500}>
        <nav id="broadcast-rooms" ref={listRef} aria-label="Live Channels" className="broadcast-rooms sidebar-scrollbar">
          {toliChannel && (
            <div className="broadcast-group">
              <h3>My Toli</h3>
              <BroadcastLink channel={toliChannel} active={activeSlug === toliChannel.slug} />
            </div>
          )}
          {cityChannel && (
            <div className="broadcast-group">
              <h3>My city</h3>
              <BroadcastLink channel={cityChannel} active={activeSlug === cityChannel.slug} />
            </div>
          )}
          {ageChannel && (
            <div className="broadcast-group">
              <h3>Same Age Group</h3>
              <BroadcastLink channel={ageChannel} active={activeSlug === ageChannel.slug} />
            </div>
          )}
          <div className="broadcast-group">
            <h3>Public rooms</h3>
            {channels.map((channel) => (
              <BroadcastLink key={channel.id} channel={channel} active={activeSlug === channel.slug} />
            ))}
            {isLoading && (
              <div role="status" className="broadcast-skeletons">
                <span className="sr-only">Loading public rooms</span>
                {[0, 1, 2].map((index) => <Skeleton key={index} />)}
              </div>
            )}
            {hasError && (
              <button type="button" onClick={onRetry} className="broadcast-link broadcast-retry" title="Retry loading rooms" aria-label="Retry loading rooms">
                <RefreshCw size={17} aria-hidden />
                <span className="broadcast-name">Retry loading rooms</span>
              </button>
            )}
            {!isLoading && !hasError && channels.length === 0 && (
              <p className="broadcast-empty" role="status">No public rooms yet.</p>
            )}
          </div>
        </nav>
      </TooltipProvider>
    </aside>
  );
}
