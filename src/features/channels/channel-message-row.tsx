import { Ellipsis, Flag, ShieldCheck, UserRound } from "lucide-react";
import { HirotoliId } from "@/components/common/hirotoli-id";
import { UserAvatar } from "@/components/common/user-avatar";
import { ToliBadge } from "@/components/toli/toli-badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { ChannelMessage } from "@/types/domain";

const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});

export function ChannelMessageRow({
  message,
  own,
  continuation,
  animateEntrance,
  onProfile,
  onReport,
}: {
  message: ChannelMessage;
  own: boolean;
  continuation: boolean;
  animateEntrance: boolean;
  onProfile: (publicUserId: string) => void;
  onReport?: () => void;
}) {
  const { sender } = message;
  const { publicUserId } = sender;
  const date = new Date(message.createdAt);
  const time = Number.isNaN(date.getTime()) ? "" : timeFormat.format(date);

  return (
    <article
      className={cn(
        "group flex items-start gap-2.5 sm:gap-3",
        own && "flex-row-reverse",
        continuation ? "mt-1" : "mt-4",
      )}
    >
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className={cn(
              "grid size-9 shrink-0 cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
              continuation &&
                "self-center text-ink-muted transition-opacity hover:bg-surface/80 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 pointer-coarse:opacity-100",
            )}
            aria-label={`Message actions for ${sender.displayName}`}
          >
            {continuation ? (
              <Ellipsis className="size-4" aria-hidden />
            ) : (
              <UserAvatar user={sender} size={36} />
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side={own ? "left" : "right"}
          sideOffset={6}
          align="start"
          className="w-48 p-1 shadow-lg"
        >
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-xl bg-surface-muted p-2">
            <UserAvatar user={sender} size={32} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p
                  className="min-w-0 truncate text-sm leading-[18px] font-semibold text-ink"
                  title={sender.displayName}
                >
                  {sender.displayName}
                </p>
                {sender.toli && (
                  <ToliBadge
                    name={sender.toli.name}
                    className="shrink-0 px-1.5 py-0"
                  />
                )}
              </div>
              <p className="truncate text-[11px] leading-[14px] text-ink-muted">
                <HirotoliId
                  publicUserId={sender.publicUserId}
                  username={sender.username}
                />
              </p>
            </div>
          </div>
          {publicUserId && (
            <DropdownMenuItem
              className="mt-1 min-h-8 cursor-pointer py-1.5 text-xs pointer-coarse:min-h-11"
              onSelect={() => onProfile(publicUserId)}
            >
              <UserRound className="size-3.5 text-ink-muted" aria-hidden />
              Visit profile
            </DropdownMenuItem>
          )}
          {onReport && (
            <DropdownMenuItem
              className="min-h-8 cursor-pointer py-1.5 text-xs text-danger-ink focus:bg-danger-soft focus:text-danger-ink pointer-coarse:min-h-11"
              onSelect={onReport}
            >
              <Flag className="size-3.5" aria-hidden />
              Report message
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <div
        className={cn(
          "flex min-w-0 max-w-[calc(100%_-_3rem)] flex-col items-start sm:max-w-[79%]",
          own && "items-end",
        )}
      >
        {!continuation && (
          <header
            className={cn(
              "mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-xs",
              own && "justify-end",
            )}
          >
            <span className="break-all font-semibold text-ink">
              {own ? "You" : sender.displayName}
            </span>
            {sender.toli && <ToliBadge name={sender.toli.name} />}
            {sender.role && sender.role !== "user" && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-ink">
                <ShieldCheck className="size-3.5" aria-hidden />
                {sender.role}
              </span>
            )}
            {time && (
              <time
                className="tabular-nums text-ink-muted"
                dateTime={message.createdAt}
              >
                {time}
              </time>
            )}
          </header>
        )}
        <p
          className={cn(
            "channel-message-bubble max-w-full rounded-2xl border px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]",
            !continuation && (own ? "rounded-tr-md" : "rounded-tl-md"),
            own && "channel-message-own",
            animateEntrance && "channel-message-enter",
          )}
          title={continuation ? time : undefined}
        >
          {continuation && time && (
            <time className="sr-only" dateTime={message.createdAt}>
              {time}{" "}
            </time>
          )}
          {message.body}
        </p>
      </div>
    </article>
  );
}
