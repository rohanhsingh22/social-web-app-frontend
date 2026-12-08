import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck, ChevronDown } from "lucide-react";
import { NotificationRow } from "@/components/common/notification-row";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useLazyNotificationsQuery,
  useMarkNotificationReadMutation,
  useMarkNotificationsReadMutation,
  useNotifications,
} from "@/features/notifications/api";
import type { Notification, PageInfo } from "@/types/domain";

function destinationFor(notification: Notification): string | null {
  if (notification.type === "new_dm") {
    const conversationId = notification.metadata?.conversationId;
    return typeof conversationId === "string" && conversationId
      ? `/connections/${encodeURIComponent(conversationId)}`
      : "/messages";
  }
  if (notification.type === "gift_received") {
    const conversationId = notification.metadata?.conversationId;
    return typeof conversationId === "string" && conversationId
      ? `/connections/${encodeURIComponent(conversationId)}`
      : "/profile?section=gifts";
  }
  if (notification.type === "channel_mention") {
    const slug = notification.metadata?.channelSlug;
    return typeof slug === "string" && slug ? "/channels/" + encodeURIComponent(slug) : null;
  }
  if (notification.type === "connection_request") return "/connections";
  if (notification.type === "connection_accepted")
    return "/connections?section=connections";
  return null;
}

export function NotificationInbox({ onNavigate }: { onNavigate: () => void }) {
  const navigate = useNavigate();
  const list = useNotifications(true);
  const [loadMore, loadState] = useLazyNotificationsQuery();
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, markAllState] = useMarkNotificationsReadMutation();
  const [older, setOlder] = useState<Notification[]>([]);
  const [nextPage, setNextPage] = useState<PageInfo>();
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());
  const [readError, setReadError] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const marking = useRef(new Set<string>());
  const scrollRef = useRef<HTMLDivElement>(null);

  const initial = list.data?.notifications ?? [];
  const known = new Set(initial.map(({ id }) => id));
  const items = [...initial, ...older.filter(({ id }) => !known.has(id))];
  const pageInfo = nextPage ?? list.data?.pageInfo;
  const unreadCount = list.data?.unreadCount ?? 0;
  const visibleItems = unreadOnly ? items.filter(isUnread) : items;
  const today = new Date().toDateString();
  const todayGroup = { label: "Today", today: true, items: [] as Notification[] };
  const earlierGroup = { label: "Earlier", today: false, items: [] as Notification[] };
  for (const item of visibleItems) {
    const group = new Date(item.createdAt).toDateString() === today ? todayGroup : earlierGroup;
    group.items.push(item);
  }

  function isUnread(notification: Notification) {
    return !notification.readAt && !readIds.has(notification.id);
  }

  function showUnread(onlyUnread: boolean) {
    setUnreadOnly(onlyUnread);
    scrollRef.current?.scrollTo({ top: 0 });
  }

  async function loadOlder() {
    const cursor = pageInfo?.nextCursor;
    if (!cursor || loadState.isFetching || markAllState.isLoading) return;
    const result = await loadMore({ cursor });
    if (!result.data) return;
    const page = result.data;
    setOlder((current) => {
      const ids = new Set(current.map(({ id }) => id));
      return [...current, ...page.notifications.filter(({ id }) => !ids.has(id))];
    });
    setNextPage(page.pageInfo);
  }

  async function openNotification(notification: Notification) {
    const { id } = notification;
    const destination = destinationFor(notification);
    if (marking.current.has(id)) return;

    if (destination) {
      if (isUnread(notification)) void markRead(id);
      onNavigate();
      navigate(destination);
      return;
    }

    if (!isUnread(notification)) return;
    marking.current.add(id);
    setReadError("");
    try {
      await markRead(id).unwrap();
      setReadIds((current) => new Set(current).add(id));
    } catch {
      setReadError("Couldn't mark this notification as read. Try again.");
    } finally {
      marking.current.delete(id);
    }
  }

  async function markInboxRead() {
    const result = await markAllRead({});
    if ("data" in result) {
      setReadError("");
      setReadIds((current) => new Set([...current, ...items.map(({ id }) => id)]));
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line bg-surface-muted/45 px-3.5 pb-2.5">
        <div role="group" aria-label="Filter notifications" className="flex items-center gap-0.5 rounded-lg border border-line bg-background p-0.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={!unreadOnly}
            className="aria-pressed:bg-brand-soft aria-pressed:text-brand-ink"
            onClick={() => showUnread(false)}
          >
            All
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={unreadOnly}
            className="aria-pressed:bg-brand-soft aria-pressed:text-brand-ink"
            onClick={() => showUnread(true)}
          >
            Unread
            {unreadCount > 0 && (
              <span aria-hidden className="rounded-md bg-brand-soft px-1.5 py-0.5 text-[11px] leading-none tabular-nums text-brand-ink">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </Button>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Mark all read"
          title="Mark all read"
          disabled={unreadCount === 0 || markAllState.isLoading || loadState.isFetching}
          onClick={() => void markInboxRead()}
        >
          <CheckCheck className="size-[18px]" aria-hidden />
        </Button>
        <span role="status" className="sr-only">
          {markAllState.isLoading ? "Marking notifications as read" :
            list.data && (unreadCount ? `${unreadCount} unread` : "All read")}
        </span>
      </div>
      <div
        role="region"
        aria-label="Notification list"
        ref={scrollRef}
        tabIndex={0}
        className="sidebar-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-ink"
      >
        {(markAllState.isError || readError) && (
          <p className="border-b border-line px-4 py-3 text-sm text-danger-ink" role="alert">
            {readError || "Couldn't mark all notifications as read. Try again."}
          </p>
        )}
        {list.isLoading && (
          <div role="status" className="space-y-1 p-2">
            <span className="sr-only">Loading notifications</span>
            {[1, 2, 3].map((item) => (
              <div key={item} className="flex gap-2.5 rounded-lg px-2.5 py-3">
                <Skeleton className="size-8 shrink-0 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-3 w-3/4" />
                </div>
              </div>
            ))}
          </div>
        )}
        {list.isError && (
          <div className="flex flex-wrap items-center gap-3 p-4 text-sm text-ink-muted" role="alert">
            <p>Couldn't load notifications.</p>
            <Button variant="outline" size="sm" onClick={() => void list.refetch()}>Try again</Button>
          </div>
        )}
        {!list.isLoading && !list.isError && visibleItems.length === 0 && (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <span className="grid size-11 place-items-center rounded-xl border border-line bg-surface-muted text-brand-ink">
              {unreadOnly ? <CheckCheck className="size-5" aria-hidden /> : <Bell className="size-5" aria-hidden />}
            </span>
            <p className="text-sm font-semibold">
              {unreadOnly
                ? unreadCount > 0 && pageInfo?.hasMore
                  ? "Load more to find older unread notifications"
                  : "No unread notifications"
                : "You're all caught up."}
            </p>
          </div>
        )}
        {[todayGroup, earlierGroup].map((group) => group.items.length > 0 && (
          <section key={group.label} aria-label={group.label} className="px-2 pb-2">
            <h3 className="sticky top-0 z-10 bg-popover px-2 py-2 text-xs font-semibold text-ink-muted">
              {group.label}
            </h3>
            <ul className="space-y-1">
              {group.items.map((notification) => (
                <li key={notification.id}>
                  <NotificationRow
                    notification={notification}
                    unread={isUnread(notification)}
                    today={group.today}
                    onClick={() => void openNotification(notification)}
                    canNavigate={Boolean(destinationFor(notification))}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
        {pageInfo?.hasMore && pageInfo.nextCursor && (
          <div className="flex flex-wrap items-center justify-center gap-2 border-t border-line p-2">
            {loadState.isError && (
              <p className="text-sm text-danger-ink" role="alert">
                Couldn't load older notifications.
              </p>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={loadState.isFetching || markAllState.isLoading}
              onClick={() => void loadOlder()}
            >
              {loadState.isFetching ? "Loading…" : loadState.isError ? "Try again" : "Load more"}
              <ChevronDown className="size-4" aria-hidden />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
