import { Button } from "@/components/ui/button";
import {
  ChevronRight,
  Gift,
  MessageSquare,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Notification } from "@/types/domain";

const notificationAppearance = {
  connection_request: { Icon: UserPlus, color: "bg-brand-soft text-brand-ink" },
  connection_accepted: { Icon: UserCheck, color: "bg-success-soft text-success-ink" },
  new_dm: { Icon: MessageSquare, color: "bg-identity-blue-soft text-identity-blue-ink" },
  channel_mention: { Icon: MessageSquare, color: "bg-identity-blue-soft text-identity-blue-ink" },
  gift_received: { Icon: Gift, color: "bg-brand-soft text-brand-ink" },
  legal_notice: { Icon: ShieldCheck, color: "bg-warning-soft text-warning-ink" },
};

const dayFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const fullDateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

type NotificationRowProps = {
  notification: Notification;
  unread: boolean;
  today: boolean;
  onClick: () => void;
  canNavigate?: boolean;
  className?: string;
};

export function NotificationRow({
  notification,
  unread,
  today,
  onClick,
  canNavigate = false,
  className,
}: NotificationRowProps) {
  const { Icon, color } = notificationAppearance[notification.type];
  const date = new Date(notification.createdAt);
  const timestamp = Number.isNaN(date.getTime()) ? null : date;
  const rowClass = cn(
    "flex w-full min-w-0 items-start gap-2.5 rounded-lg border-l-2 border-l-transparent px-2.5 py-2.5 text-left",
    unread && "border-l-brand bg-brand-soft/50",
    className,
  );
  const content = (
    <>
      <span
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-lg",
          unread ? color : "bg-surface-muted text-ink-muted",
        )}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-x-2">
          <span
            className={cn(
              "min-w-0 wrap-break-word text-sm text-ink",
              unread ? "font-semibold" : "font-medium",
            )}
          >
            {notification.title}
            {unread && <span className="sr-only"> Unread</span>}
          </span>
          {timestamp && (
            <time
              dateTime={timestamp.toISOString()}
              title={fullDateFormat.format(timestamp)}
              aria-label={fullDateFormat.format(timestamp)}
              className="shrink-0 whitespace-nowrap text-xs tabular-nums text-ink-muted"
            >
              {(today ? timeFormat : dayFormat).format(timestamp)}
            </time>
          )}
        </span>
        {notification.body && (
          <span className="mt-0.5 block wrap-break-word text-[13px] leading-[1.35] text-ink-muted">
            {notification.body}
          </span>
        )}
      </span>
      {canNavigate && (
        <ChevronRight
          className="size-3.5 shrink-0 self-center text-ink-muted"
          aria-hidden
        />
      )}
    </>
  );

  return canNavigate || unread ? (
    <Button
      variant="plain"
      size="none"
      type="button"
      onClick={onClick}
      className={cn(
        rowClass,
        "transition-colors hover:bg-surface-hover focus-visible:-outline-offset-2!",
      )}
    >
      {content}
      {!canNavigate && <span className="sr-only">. Mark as read</span>}
    </Button>
  ) : (
    <div className={rowClass}>{content}</div>
  );
}
