import { Button } from "@/components/ui/button";
import {
  ChevronRight,
  MessageSquare,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Notification } from "@/types/domain";

const icons = {
  connection_request: UserPlus,
  connection_accepted: UserCheck,
  new_dm: MessageSquare,
  legal_notice: ShieldCheck,
};

type NotificationRowProps = {
  notification: Notification;
  unread: boolean;
  onClick: () => void;
  canNavigate?: boolean;
  className?: string;
};

export function NotificationRow({
  notification,
  unread,
  onClick,
  canNavigate = false,
  className,
}: NotificationRowProps) {
  const Icon = icons[notification.type];
  const date = new Date(notification.createdAt);
  const timestamp = Number.isNaN(date.getTime()) ? null : date;
  const rowClass = cn(
    "flex w-full min-w-0 items-start gap-3 px-4 py-3 text-left",
    unread && "bg-brand-soft/45",
    className,
  );
  const content = (
    <>
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-lg",
          unread
            ? "bg-brand-soft text-brand-ink"
            : "bg-surface-muted text-ink-muted",
        )}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <span
            className={cn(
              "min-w-0 wrap-break-word text-sm text-ink",
              unread ? "font-semibold" : "font-medium",
            )}
          >
            {notification.title}
            {unread && (
              <span
                className="ml-1.5 inline-block size-1.5 rounded-full bg-brand align-middle"
                aria-hidden
              />
            )}
            {unread && <span className="sr-only"> Unread</span>}
          </span>
          {timestamp && (
            <time
              dateTime={timestamp.toISOString()}
              className="whitespace-nowrap text-xs text-ink-muted"
            >
              {new Intl.DateTimeFormat(undefined, {
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              }).format(timestamp)}
            </time>
          )}
        </span>
        {notification.body && (
          <span className="mt-0.5 block wrap-break-word text-sm leading-5 text-ink-muted">
            {notification.body}
          </span>
        )}
      </span>
      {canNavigate && (
        <ChevronRight
          className="size-4 shrink-0 self-center text-ink-muted"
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
