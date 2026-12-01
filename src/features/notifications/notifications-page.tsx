import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import {
  SectionPage,
  SectionScrollRegion,
} from "@/components/layout/section-page";
import { NotificationRow } from "@/components/common/notification-row";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthSession } from "@/features/auth/api";
import {
  useLazyNotificationsQuery,
  useMarkNotificationReadMutation,
  useMarkNotificationsReadMutation,
  useNotificationsQuery,
} from "@/features/notifications/api";
import { SettingsPanel } from "@/features/settings/settings-panel";
import type { Notification, PageInfo } from "@/types/domain";

function destinationFor(notification: Notification): string | null {
  if (notification.type === "new_dm") {
    const conversationId = notification.metadata?.conversationId;
    return typeof conversationId === "string" && conversationId
      ? `/connections/${encodeURIComponent(conversationId)}`
      : "/messages";
  }
  if (notification.type === "connection_request") return "/connections";
  if (notification.type === "connection_accepted")
    return "/connections?section=connections";
  return null;
}

export function NotificationsPage() {
  const auth = useAuthSession();
  return (
    <SectionPage
      title="Notifications"
      description="Connection requests, messages, and account notices."
    >
      {auth.isLoading ? (
        <Skeleton className="mx-auto h-40 w-full max-w-3xl rounded-xl" />
      ) : auth.data ? (
        <NotificationInbox key={auth.data.user.id} />
      ) : (
        <SettingsPanel title="Sign in to view notifications">
          <div className="p-4">
            <Button asChild className="settings-action">
              <Link to="/login">Sign in</Link>
            </Button>
          </div>
        </SettingsPanel>
      )}
    </SectionPage>
  );
}

function NotificationInbox() {
  const navigate = useNavigate();
  const list = useNotificationsQuery({ cursor: null });
  const [loadMore, loadState] = useLazyNotificationsQuery();
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, markAllState] = useMarkNotificationsReadMutation();
  const [older, setOlder] = useState<Notification[]>([]);
  const [nextPage, setNextPage] = useState<PageInfo>();
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());
  const [readError, setReadError] = useState("");
  const marking = useRef(new Set<string>());

  const initial = list.data?.notifications ?? [];
  const known = new Set(initial.map(({ id }) => id));
  const items = [...initial, ...older.filter(({ id }) => !known.has(id))];
  const pageInfo = nextPage ?? list.data?.pageInfo;
  const unreadCount = list.data?.unreadCount ?? 0;

  async function loadOlder() {
    const cursor = pageInfo?.nextCursor;
    if (!cursor || loadState.isFetching || markAllState.isLoading) return;
    const result = await loadMore({ cursor });
    if (!result.data) return;
    const page = result.data;
    setOlder((current) => {
      const ids = new Set(current.map(({ id }) => id));
      return [
        ...current,
        ...page.notifications.filter(({ id }) => !ids.has(id)),
      ];
    });
    setNextPage(page.pageInfo);
  }

  async function openNotification(notification: Notification) {
    const { id } = notification;
    const destination = destinationFor(notification);
    if (marking.current.has(id)) return;

    if (!notification.readAt && !readIds.has(id)) {
      marking.current.add(id);
      setReadError("");
      try {
        await markRead(id).unwrap();
        setReadIds((current) => new Set(current).add(id));
      } catch {
        if (!destination)
          setReadError("Couldn’t mark this notification as read. Try again.");
      } finally {
        marking.current.delete(id);
      }
    }
    if (destination) navigate(destination);
  }

  async function markInboxRead() {
    const result = await markAllRead({});
    if ("data" in result) {
      setReadError("");
      setReadIds(
        (current) => new Set([...current, ...items.map(({ id }) => id)]),
      );
    }
  }

  return (
    <section className="mx-auto w-full max-w-3xl lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
      <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-2.5">
          <h2
            id="notification-inbox"
            className="text-xl font-semibold tracking-tight"
          >
            Inbox
          </h2>
          {list.data && (
            <span role="status" className="text-xs font-medium text-ink-muted">
              {unreadCount ? `${unreadCount} unread` : "All read"}
            </span>
          )}
        </div>
        {(unreadCount > 0 || markAllState.isLoading) && (
          <Button
            type="button"
            variant="outline"
            className="settings-action"
            disabled={markAllState.isLoading || loadState.isFetching}
            onClick={() => void markInboxRead()}
          >
            <CheckCheck className="size-4" aria-hidden />{" "}
            {markAllState.isLoading ? "Marking…" : "Mark all read"}
          </Button>
        )}
      </div>
      <SectionScrollRegion labelledBy="notification-inbox">
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          {(markAllState.isError || readError) && (
            <p
              className="border-b border-line px-4 py-3 text-sm text-danger-ink"
              role="alert"
            >
              {readError ||
                "Couldn’t mark all notifications as read. Try again."}
            </p>
          )}
          {list.isLoading ? (
            <div role="status" className="divide-y divide-line">
              <span className="sr-only">Loading notifications</span>
              {[1, 2, 3].map((item) => (
                <div key={item} className="flex items-center gap-3 px-4 py-3">
                  <Skeleton className="size-10 rounded-lg" />
                  <div className="w-full space-y-2">
                    <Skeleton className="h-3 w-1/2" />
                    <Skeleton className="h-3 w-3/4" />
                  </div>
                </div>
              ))}
            </div>
          ) : null}
          {list.isError && (
            <div
              className="flex flex-wrap items-center gap-3 p-4 text-sm text-ink-muted"
              role="alert"
            >
              <p>Couldn’t load notifications.</p>
              <Button
                variant="outline"
                className="settings-action"
                onClick={() => void list.refetch()}
              >
                Try again
              </Button>
            </div>
          )}
          {!list.isLoading && !list.isError && items.length === 0 && (
            <div className="flex items-center gap-3 px-4 py-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-muted text-ink-muted">
                <Bell className="size-5" aria-hidden />
              </span>
              <p className="text-sm font-medium">You’re all caught up.</p>
            </div>
          )}
          {items.length > 0 && (
            <ul className="divide-y divide-line">
              {items.map((notification) => (
                <li key={notification.id}>
                  <NotificationRow
                    notification={notification}
                    unread={
                      !notification.readAt && !readIds.has(notification.id)
                    }
                    onClick={() => void openNotification(notification)}
                    canNavigate={Boolean(destinationFor(notification))}
                  />
                </li>
              ))}
            </ul>
          )}
          {pageInfo?.hasMore && pageInfo.nextCursor && (
            <div className="flex flex-wrap items-center justify-center gap-2 border-t border-line p-3">
              {loadState.isError && (
                <p className="text-sm text-danger-ink" role="alert">
                  Couldn’t load older notifications.
                </p>
              )}
              <Button
                type="button"
                variant="outline"
                className="settings-action"
                disabled={loadState.isFetching || markAllState.isLoading}
                onClick={() => void loadOlder()}
              >
                {loadState.isFetching
                  ? "Loading…"
                  : loadState.isError
                    ? "Try again"
                    : "Load more"}
              </Button>
            </div>
          )}
        </div>
      </SectionScrollRegion>
    </section>
  );
}
