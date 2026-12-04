import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowDown,
  Info,
  LogIn,
  Menu,
  MessageCircle,
  SendHorizonal,
  Users,
} from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ToliBadge } from "@/components/toli/toli-badge";
import { LockedPanel } from "@/components/common/locked-panel";
import { EmptyState } from "@/components/common/empty-state";
import {
  ReportDialog,
  type ReportTarget,
} from "@/components/safety/report-dialog";
import { AppShell } from "@/components/layout/app-shell";
import { useAuthSession } from "@/features/auth/api";
import { useInviteToHomeMutation, useRequestHomeJoinMutation } from "@/features/home/api";
import { homeErrorMessage } from "@/features/home/home-errors";
import { getHomeErrorCode } from "@/features/home/use-home-actions";
import {
  useChannel,
  useChannelMessages,
  useChannels,
  useLazyChannelMessagesQuery,
} from "@/features/channels/api";
import {
  useMyToliChannel,
  useMyToliChannelMessages,
  useMyToliMembers,
  useLazyMyToliChannelMessagesQuery,
} from "@/features/toli/api";
import { ToliMembersList } from "@/features/toli/toli-members-list";
import { useChannelSocket } from "@/features/channels/use-channel-socket";
import { useDispatch } from "react-redux";
import type { AppDispatch } from "@/store/store";
import { baseApi } from "@/rtk/base-api";
import { ChannelList } from "@/features/channels/channel-list";
import { ChannelGlyph } from "@/features/channels/channel-glyph";
import { channelColor } from "@/lib/channel-colors";
import { CHAT_MESSAGE_MAX_LENGTH } from "@/lib/chat-message";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import type { ChannelHomeStatus, ChannelMessage } from "@/types/domain";

import { ChannelMessageRow } from "./channel-message-row";
import "./chat-shell.css";

const CHAT_COLUMN = "mx-auto w-full max-w-[52rem]";
const CHAT_GUTTER = "px-3 sm:px-6";
const GROUP_WINDOW_MS = 5 * 60 * 1000;
const dayFormat = new Intl.DateTimeFormat(undefined, {
  month: "long",
  day: "numeric",
  year: "numeric",
});

export function ChatShell({ initialSlug }: { initialSlug?: string }) {
  const [message, setMessage] = useState("");
  const [isChannelListOpen, setIsChannelListOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [inviteToHome, { isLoading: inviting }] = useInviteToHomeMutation();
  const [requestHomeJoin, { isLoading: requestingJoin }] = useRequestHomeJoinMutation();
  const invitePending = inviting || requestingJoin;
  const [inviteFeedback, setInviteFeedback] = useState<{
    channelId: string;
    fromRoster: boolean;
    error: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!inviteFeedback) return;
    const timer = window.setTimeout(() => setInviteFeedback(null), inviteFeedback.error ? 8_000 : 5_000);
    return () => window.clearTimeout(timer);
  }, [inviteFeedback]);

  async function sendHomeOffer(
    action: NonNullable<ChannelHomeStatus["homeAction"]>,
    targetId: string,
    channelId: string,
    channelMessageId?: string,
  ) {
    if (invitePending) return;
    setInviteFeedback(null);
    const context = { channelId, fromRoster: !channelMessageId };
    try {
      if (action === "join") {
        await requestHomeJoin({ targetMemberId: targetId, channelId, channelMessageId }).unwrap();
      } else {
        await inviteToHome({ inviteeId: targetId, channelId, channelMessageId }).unwrap();
      }
      setInviteFeedback({
        ...context,
        message: action === "join" ? "Join request sent." : "Home invite sent.",
        error: false,
      });
    } catch (error) {
      setInviteFeedback({
        ...context,
        message: homeErrorMessage(getHomeErrorCode(error)),
        error: true,
      });
    }
  }
  const [messageState, setMessageState] = useState<{
    channelId?: string;
    viewerId?: string;
    visibilityKey?: string;
    older: ChannelMessage[];
    live: ChannelMessage[];
    unreadMessageIds: string[];
    cursor: string | null;
    hasPaged: boolean;
    formerToliSenders: Set<string>;
  }>({
    older: [],
    live: [],
    unreadMessageIds: [],
    cursor: null,
    hasPaged: false,
    formerToliSenders: new Set(),
  });
  const [sendState, setSendState] = useState<{
    status: "idle" | "sending" | "error";
    code?: string;
    retryAfterMs?: number;
  }>({ status: "idle" });

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const isPinnedToBottomRef = useRef(true);
  const hasAutoScrolledRef = useRef(false);

  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const authQuery = useAuthSession();
  const channelsQuery = useChannels();
  const channelQuery = useChannel(initialSlug);

  const channels = channelsQuery.data ?? [];
  const publicActiveChannel = initialSlug
    ? (channelQuery.data ??
      channels.find((channel) => channel.slug === initialSlug))
    : (channels.find((channel) => channel.isDefault) ?? channels[0]);

  // Toli rooms are private membership rooms resolved through their own
  // endpoints; they never appear in the public channel queries above.
  const isLoggedIn = Boolean(authQuery.data);
  const myToli = authQuery.data?.profile?.toli;
  // Gate on the nested ref or the scalar id: session shapes vary (/auth/me
  // historically carried only `toliId`), and the channel query itself is the
  // source of truth for membership display.
  const hasToli = Boolean(myToli ?? authQuery.data?.profile?.toliId);
  const isToliRoute = initialSlug?.startsWith("toli-") ?? false;
  const myToliChannelQuery = useMyToliChannel(isLoggedIn && hasToli);

  const ownToliChannel = myToliChannelQuery.data;
  const activeChannel = isToliRoute
    ? ownToliChannel?.slug === initialSlug
      ? (ownToliChannel ?? undefined)
      : undefined
    : publicActiveChannel;
  const toliSlugMismatch =
    isToliRoute &&
    Boolean(myToliChannelQuery.data) &&
    myToliChannelQuery.data?.slug !== initialSlug;
  const viewerId = authQuery.data?.user.id;
  const myToliId = myToli?.id ?? authQuery.data?.profile?.toliId;
  const memberChannel =
    isToliRoute &&
    activeChannel?.slug === initialSlug &&
    activeChannel?.toli &&
    activeChannel.toli.id === myToliId
      ? activeChannel
      : null;
  const membersScope =
    viewerId && memberChannel
      ? { userId: viewerId, channelId: memberChannel.id }
      : null;
  const socketChannelId = isToliRoute
    ? membersScope?.channelId
    : activeChannel?.id;
  const membersQuery = useMyToliMembers(membersScope);
  const totalMembers = membersQuery.isSuccess
    ? membersQuery.currentData?.pages.at(-1)?.totalCount
    : null;
  const membersTitle = `${memberChannel?.toli?.name ?? "Toli"} members`;
  const membersHeading =
    totalMembers == null
      ? membersTitle
      : `${membersTitle} (${totalMembers.toLocaleString()})`;
  const roster = membersScope && (
    <ToliMembersList
      query={membersQuery}
      onHomeAction={(action, publicUserId) => void sendHomeOffer(action, publicUserId, membersScope.channelId)}
      invitePending={invitePending}
      feedback={
        inviteFeedback?.fromRoster && inviteFeedback.channelId === membersScope.channelId
          ? inviteFeedback
          : null
      }
    />
  );
  const myToliMessagesQuery = useMyToliChannelMessages(null, membersScope);

  const publicMessagesQuery = useChannelMessages(
    isToliRoute || authQuery.isLoading ? undefined : publicActiveChannel?.slug,
    null,
    viewerId,
  );
  const messagesQuery = isToliRoute ? myToliMessagesQuery : publicMessagesQuery;
  const visibilityKey = messagesQuery.currentData?.visibilityKey;
  const initialMessages = messagesQuery.currentData?.messages ?? [];
  const initialPageInfo = messagesQuery.currentData?.pageInfo ?? {
    hasMore: false,
    nextCursor: null,
  };

  const scopeChanged =
    messageState.channelId !== activeChannel?.id ||
    messageState.viewerId !== viewerId;
  if (scopeChanged || messageState.visibilityKey !== visibilityKey) {
    setMessageState({
      channelId: activeChannel?.id,
      viewerId,
      visibilityKey,
      older: [],
      live: [],
      unreadMessageIds: [],
      cursor: initialPageInfo.nextCursor,
      hasPaged: false,
      formerToliSenders: scopeChanged
        ? new Set()
        : messageState.formerToliSenders,
    });
  } else if (
    !messageState.hasPaged &&
    messageState.cursor !== initialPageInfo.nextCursor
  ) {
    setMessageState({
      ...messageState,
      cursor: initialPageInfo.nextCursor,
    });
  }

  const loadedMessages = [
    ...messageState.older,
    ...initialMessages,
    ...messageState.live,
  ];
  const visibleMessages = messagesQuery.isError
    ? []
    : Array.from(
        new Map(loadedMessages.map((item) => [item.id, item])).values(),
      ).filter((item) => !messageState.formerToliSenders.has(item.sender.id));
  const liveMessageIds = new Set(messageState.live.map((item) => item.id));
  const unreadIds = new Set(messageState.unreadMessageIds);
  const unreadCount = unreadIds.size > 0
    ? visibleMessages.filter((item) => unreadIds.has(item.id)).length
    : 0;
  const unreadLabel = unreadCount === 1
    ? "1 new message"
    : `${unreadCount > 10 ? "10+" : unreadCount} new messages`;
  const nextCursor = messageState.cursor;

  const [loadOlder, loadOlderResult] = useLazyChannelMessagesQuery();
  const [loadToliOlder, loadToliOlderResult] =
    useLazyMyToliChannelMessagesQuery();
  const loadingOlder =
    loadOlderResult.isFetching || loadToliOlderResult.isFetching;

  const isValidMessage =
    message.trim().length > 0 && message.length <= CHAT_MESSAGE_MAX_LENGTH;
  const hasApiError = isToliRoute
    ? myToliChannelQuery.isError || myToliMessagesQuery.isError
    : channelsQuery.isError ||
      channelQuery.isError ||
      publicMessagesQuery.isError;
  const isChannelLoading =
    channelsQuery.isLoading ||
    (Boolean(initialSlug) && !isToliRoute && channelQuery.isLoading) ||
    (isToliRoute && myToliChannelQuery.isLoading);
  const hasLoadedChannels = channelsQuery.isSuccess && !isChannelLoading;
  const channelNotFound = isToliRoute
    ? (!myToliChannelQuery.isLoading &&
        !myToliChannelQuery.isError &&
        !myToliChannelQuery.data) ||
      toliSlugMismatch
    : Boolean(initialSlug) &&
      !isChannelLoading &&
      !channelQuery.isError &&
      !publicActiveChannel;

  function scrollToBottom() {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }
    container.scrollTop = container.scrollHeight;
    isPinnedToBottomRef.current = true;
  }

  function jumpToNewMessages() {
    scrollContainerRef.current?.focus({ preventScroll: true });
    scrollToBottom();
    setMessageState((current) => ({ ...current, unreadMessageIds: [] }));
  }

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }

    let width = container.clientWidth;
    const onScroll = () => {
      // Let the resize observer handle scroll events caused by reflow.
      if (container.clientWidth !== width) return;
      const distanceFromBottom =
        container.scrollHeight - container.scrollTop - container.clientHeight;
      isPinnedToBottomRef.current = distanceFromBottom < 40;
      if (isPinnedToBottomRef.current) {
        setMessageState((current) =>
          current.unreadMessageIds.length > 0
            ? { ...current, unreadMessageIds: [] }
            : current,
        );
      }
    };
    const resizeObserver = new ResizeObserver(() => {
      const nextWidth = container.clientWidth;
      if (nextWidth === width) return;
      width = nextWidth;
      if (isPinnedToBottomRef.current) {
        container.scrollTop = container.scrollHeight;
      }
    });

    container.addEventListener("scroll", onScroll, { passive: true });
    resizeObserver.observe(container);
    return () => {
      container.removeEventListener("scroll", onScroll);
      resizeObserver.disconnect();
    };
  }, [activeChannel?.id, viewerId]);

  useEffect(() => {
    hasAutoScrolledRef.current = false;
    isPinnedToBottomRef.current = true;
  }, [activeChannel?.id, viewerId]);

  useEffect(() => {
    if (!activeChannel?.id || messagesQuery.isLoading) {
      return;
    }

    if (!hasAutoScrolledRef.current) {
      hasAutoScrolledRef.current = true;
      scrollToBottom();
    }
  }, [activeChannel?.id, messagesQuery.isLoading, viewerId]);

  useLayoutEffect(() => {
    if (messageState.live.length > 0 && isPinnedToBottomRef.current) {
      scrollToBottom();
    }
  }, [messageState.live]);

  const {
    status,
    online,
    error: socketError,
    banned,
    muted,
    sendMessage,
  } = useChannelSocket(
    authQuery.isLoading ? undefined : socketChannelId,
    viewerId,
    {
      onMessage: (incoming) => {
        if (initialMessages.some((item) => item.id === incoming.id)) return;
        const unread = !isPinnedToBottomRef.current && incoming.sender.id !== viewerId;
        setMessageState((current) =>
          current.channelId !== incoming.channelId ||
          current.viewerId !== viewerId ||
          current.older.some((item) => item.id === incoming.id) ||
          current.live.some((item) => item.id === incoming.id)
            ? current
            : {
                ...current,
                live: [...current.live, incoming],
                unreadMessageIds: unread
                  ? [...current.unreadMessageIds, incoming.id]
                  : current.unreadMessageIds,
              },
        );
      },
      onToliMembership: ({ channelId, userId, member }) => {
        if (membersScope?.channelId !== channelId) return;
        setMessageState((current) => {
          if (current.channelId !== channelId) return current;
          const formerToliSenders = new Set(current.formerToliSenders);
          if (member) formerToliSenders.delete(userId);
          else formerToliSenders.add(userId);
          return { ...current, formerToliSenders };
        });
        dispatch(baseApi.util.invalidateTags(["ToliChannel", "ToliMessages"]));
      },
      onReconnect: () => {
        if (!membersScope) {
          if (!publicMessagesQuery.isUninitialized) {
            void publicMessagesQuery.refetch();
          }
          return;
        }
        const { channelId } = membersScope;
        const previousDepartures = messageState.formerToliSenders;
        setMessageState((current) =>
          current.channelId === channelId
            ? { ...current, older: [], live: [], hasPaged: false }
            : current,
        );
        void myToliMessagesQuery
          .refetch()
          .unwrap()
          .then(
            () => {
              setMessageState((current) =>
                current.channelId === channelId &&
                current.formerToliSenders === previousDepartures
                  ? { ...current, formerToliSenders: new Set() }
                  : current,
              );
            },
            () => {},
          );
        dispatch(baseApi.util.invalidateTags(["ToliChannel"]));
      },
    },
  );

  const onlineCount =
    online !== null ? online : (activeChannel?.onlineCount ?? 0);

  const sendErrorCode = socketError?.code ?? sendState.code;

  useEffect(() => {
    if (sendState.retryAfterMs && sendState.retryAfterMs > 0) {
      const timer = window.setTimeout(() => {
        setSendState({ status: "idle" });
      }, sendState.retryAfterMs);
      return () => window.clearTimeout(timer);
    }
  }, [sendState.retryAfterMs]);

  async function handleSend() {
    if (!isLoggedIn || !isValidMessage) {
      return;
    }

    const body = message.trim();
    setMessage("");
    setSendState({ status: "sending" });

    const result = await sendMessage(body);

    if (result.ok) {
      setSendState({ status: "idle" });
      return;
    }

    setSendState({
      status: "error",
      code: result.code,
      retryAfterMs: result.retryAfterMs,
    });
    setMessage(body);
  }

  async function handleLoadOlder() {
    if (!activeChannel || !nextCursor || (isToliRoute && !membersScope)) {
      return;
    }

    const result = membersScope
      ? await loadToliOlder({ ...membersScope, cursor: nextCursor }).unwrap()
      : await loadOlder({
          slug: activeChannel.slug,
          cursor: nextCursor,
          viewerId,
        }).unwrap();

    if (result.visibilityKey !== visibilityKey) {
      return;
    }

    setMessageState((current) => {
      if (
        current.channelId !== activeChannel.id ||
        current.viewerId !== viewerId ||
        current.visibilityKey !== result.visibilityKey
      ) {
        return current;
      }

      const known = new Set([
        ...current.older.map((item) => item.id),
        ...initialMessages.map((item) => item.id),
      ]);
      const fresh = result.messages.filter((item) => !known.has(item.id));
      return {
        ...current,
        older: [...fresh, ...current.older],
        cursor: result.pageInfo.nextCursor,
        hasPaged: true,
      };
    });
  }

  if (isToliRoute && !authQuery.isLoading && !isLoggedIn) {
    return (
      <AppShell>
        <LockedPanel
          title="Members only"
          message="Login and join a Toli to enter its private room."
        />
      </AppShell>
    );
  }

  return (
    <AppShell fixedViewport>
      <div
        className={cn(
          "chat-background grid h-full min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-hidden",
          membersScope && "xl:grid-cols-[17.5rem_minmax(0,1fr)]",
          !isToliRoute && "xl:grid-cols-[minmax(0,1fr)_17.5rem]",
        )}
      >
        {membersScope && (
          <aside
            aria-label={membersTitle}
            className="channel-chat-roster chat-scrollbar hidden min-h-0 overflow-y-auto border-r xl:block"
          >
            <div className="channel-chat-header sticky top-0 z-10 flex h-[4.5rem] items-center gap-2.5 border-b px-4">
              <Users className="size-4 text-ink-subtle" aria-hidden />
              <h2 className="text-sm font-bold text-ink">{membersHeading}</h2>
            </div>
            <div className="p-2">{roster}</div>
          </aside>
        )}
        <section className="grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden">
          <header
            className={cn(
              CHAT_GUTTER,
              "channel-chat-header relative z-10 h-16 border-b sm:h-[4.5rem]",
            )}
          >
            <div className={cn(CHAT_COLUMN, "flex h-full items-center gap-3")}>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setIsChannelListOpen(true)}
                className="lg:hidden"
                aria-label="Open channel list"
              >
                <Menu className="h-5 w-5" aria-hidden />
              </Button>
              {activeChannel ? (
                <span
                  className={cn(
                    "grid h-10 w-10 shrink-0 place-items-center rounded-2xl",
                    channelColor(activeChannel.type).bg,
                    channelColor(activeChannel.type).text,
                  )}
                >
                  <ChannelGlyph channel={activeChannel} className="size-5" />
                </span>
              ) : (
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface-muted text-ink-muted">
                  <ChannelGlyph className="size-5" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-base font-semibold tracking-tight text-ink sm:text-lg">
                  {activeChannel?.name ?? "Channels"}
                </h1>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-muted">
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      onlineCount > 0 ? "bg-success" : "bg-ink-subtle",
                    )}
                    aria-hidden
                  />
                  {onlineCount.toLocaleString()} online
                </p>
              </div>
              {activeChannel?.toli ? (
                <ToliBadge
                  name={activeChannel.toli.name}
                  className="hidden sm:inline-flex"
                />
              ) : null}
              {membersScope && (
                <Sheet key={membersScope.channelId}>
                  <SheetTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="xl:hidden"
                      aria-label="Toli members"
                      title="Toli members"
                    >
                      <Users className="size-5" aria-hidden />
                    </Button>
                  </SheetTrigger>
                  <SheetContent
                    side="left"
                    aria-describedby={undefined}
                    className="w-[min(19rem,88vw)] gap-0 p-0"
                  >
                    <SheetHeader className="shrink-0 border-b border-line px-4 py-5 pr-16 text-left">
                      <SheetTitle>{membersHeading}</SheetTitle>
                    </SheetHeader>
                    <div className="chat-scrollbar min-h-0 flex-1 overflow-y-auto p-2">
                      {roster}
                    </div>
                  </SheetContent>
                </Sheet>
              )}
            </div>
            {inviteFeedback && !inviteFeedback.fromRoster &&
              inviteFeedback.channelId === activeChannel?.id && (
                <p
                  role={inviteFeedback.error ? "alert" : "status"}
                  className={cn(
                    "absolute right-3 top-full mt-2 max-w-[calc(100%-1.5rem)] rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-sm",
                    inviteFeedback.error ? "text-danger-ink" : "text-ink",
                  )}
                >
                  {inviteFeedback.message}
                </p>
              )}
          </header>

          <div
            ref={scrollContainerRef}
            role="region"
            aria-label="Channel messages"
            tabIndex={-1}
            className={cn(
              CHAT_GUTTER,
              "chat-scrollbar min-h-0 overflow-y-auto overscroll-contain py-5",
            )}
          >
            <div className={cn(CHAT_COLUMN, "flex min-h-full flex-col")}>
              {hasApiError ? (
                <div className="flex items-start gap-3 rounded-xl border border-warning bg-warning-soft p-3 text-sm text-warning-ink">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden
                  />
                  <p>
                    Channel data is not reachable right now. Please check the
                    API server and try again.
                  </p>
                </div>
              ) : null}

              {activeChannel && nextCursor ? (
                <div className="mb-3 flex justify-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-full"
                    onClick={handleLoadOlder}
                    disabled={loadingOlder}
                  >
                    {loadingOlder ? "Loading..." : "Load older messages"}
                  </Button>
                </div>
              ) : null}

              {isChannelLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((item) => (
                    <div key={item} className="flex gap-3">
                      <Skeleton className="h-10 w-10 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-4 w-full" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              {hasLoadedChannels && channels.length === 0 ? (
                <EmptyState
                  title="No channels yet"
                  message="Public live rooms will appear here once they are configured."
                />
              ) : null}

              {channelNotFound ? (
                <EmptyState
                  title={
                    toliSlugMismatch ? "Wrong Toli room" : "Channel unavailable"
                  }
                  message={
                    toliSlugMismatch
                      ? "This room belongs to another Toli. Open your own Toli room instead."
                      : "This channel could not be found or is no longer active."
                  }
                />
              ) : null}

              {activeChannel && messagesQuery.isLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3, 4].map((item) => (
                    <div key={item} className="flex gap-3">
                      <Skeleton className="h-10 w-10 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-4 w-2/3" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              {activeChannel &&
              !messagesQuery.isLoading &&
              !messagesQuery.isError &&
              visibleMessages.length === 0 ? (
                <EmptyState
                  icon={MessageCircle}
                  className="channel-chat-empty my-auto"
                  title="No messages yet"
                  message="Be the first to start the conversation."
                />
              ) : null}

              {visibleMessages.map((item, index) => {
                const previous = visibleMessages[index - 1];
                const date = new Date(item.createdAt);
                const previousDate = previous
                  ? new Date(previous.createdAt)
                  : null;
                const showDay =
                  Number.isFinite(date.getTime()) &&
                  date.toDateString() !== previousDate?.toDateString();
                const continuation = Boolean(
                  previous &&
                  previousDate &&
                  !showDay &&
                  previous.sender.id === item.sender.id &&
                  Math.abs(date.getTime() - previousDate.getTime()) <=
                    GROUP_WINDOW_MS,
                );
                const own = viewerId === item.sender.id;
                const inviteeId = item.sender.publicUserId;

                return (
                  <Fragment key={item.id}>
                    {showDay && (
                      <div className="channel-chat-date mt-5 flex items-center gap-3 first:mt-0">
                        <time
                          className="rounded-full border px-3 py-1 text-xs font-medium text-ink-muted"
                          dateTime={item.createdAt}
                        >
                          {dayFormat.format(date)}
                        </time>
                      </div>
                    )}
                    <ChannelMessageRow
                      message={item}
                      own={own}
                      continuation={continuation}
                      animateEntrance={liveMessageIds.has(item.id)}
                      invitePending={invitePending}
                      onHomeAction={
                        isLoggedIn && !own && inviteeId
                          ? (action) => void sendHomeOffer(action, inviteeId, item.channelId, item.id)
                          : undefined
                      }
                      onReport={
                        isLoggedIn && !own
                          ? () =>
                              setReportTarget({
                                targetChannelMessageId: item.id,
                              })
                          : undefined
                      }
                    />
                  </Fragment>
                );
              })}
            </div>
          </div>

          <footer
            className={cn(
              CHAT_GUTTER,
              "channel-chat-footer relative border-t py-2.5 sm:py-3",
            )}
          >
            <span role="status" className="sr-only">{unreadCount > 0 ? unreadLabel : ""}</span>
            {unreadCount > 0 && (
              <div className="pointer-events-none absolute inset-x-0 bottom-full mb-2 flex justify-center">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={jumpToNewMessages}
                  className="pointer-events-auto h-8 min-h-8 gap-1.5 rounded-full px-2.5 text-brand-ink focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none motion-reduce:active:scale-100 pointer-coarse:min-h-11"
                >
                  {unreadLabel}
                  <ArrowDown className="size-3.5" aria-hidden />
                </Button>
              </div>
            )}
            <div className={CHAT_COLUMN}>
              {isLoggedIn ? (
                <>
                  <ComposerStatus
                    status={status}
                    banned={banned}
                    muted={muted}
                    sending={sendState.status === "sending"}
                    errorCode={sendErrorCode}
                    retryAfterMs={sendState.retryAfterMs}
                  />
                  <div className="channel-composer flex items-end gap-1.5 rounded-[1.25rem] border p-1.5 sm:gap-3">
                    <Textarea
                      variant="plain"
                      aria-label="Message"
                      aria-describedby="channel-message-length"
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      maxLength={CHAT_MESSAGE_MAX_LENGTH}
                      disabled={banned || muted || status !== "connected"}
                      rows={1}
                      placeholder={
                        banned
                          ? "Your account is banned"
                          : muted
                            ? "Your account is muted"
                            : "Type a message…"
                      }
                      className="min-h-9 max-h-28 flex-1 resize-none overflow-y-auto rounded-lg outline-none [field-sizing:content]"
                    />
                    <span
                      id="channel-message-length"
                      className={cn(
                        "self-end pb-3 text-[11px] leading-4 tabular-nums",
                        message.length === CHAT_MESSAGE_MAX_LENGTH
                          ? "font-semibold text-brand-ink"
                          : "text-ink-subtle",
                      )}
                    >
                      {message.length}/{CHAT_MESSAGE_MAX_LENGTH}
                    </span>
                    <Button
                      type="button"
                      size="icon"
                      className="size-10 shrink-0 rounded-[0.875rem]"
                      disabled={
                        banned ||
                        muted ||
                        status !== "connected" ||
                        sendState.status === "sending" ||
                        !isValidMessage
                      }
                      onClick={handleSend}
                      aria-label="Send message"
                    >
                      <SendHorizonal className="size-[1.125rem]" aria-hidden />
                    </Button>
                  </div>
                </>
              ) : (
                <div className="channel-composer flex items-center justify-between gap-3 rounded-[1.25rem] border py-1.5 pr-1.5 pl-3.5">
                  <p className="text-sm font-medium text-ink">
                    Log in to join the conversation
                  </p>
                  <Button
                    type="button"
                    onClick={() => navigate("/login")}
                    className="shrink-0 gap-2 rounded-[0.875rem]"
                  >
                    <LogIn className="size-4" aria-hidden />
                    Log in
                  </Button>
                </div>
              )}
            </div>
          </footer>
        </section>

        {!isToliRoute ? (
          <aside
            aria-label="Channel information"
            className="channel-chat-roster chat-scrollbar hidden min-h-0 overflow-y-auto border-l xl:block"
          >
            <div className="channel-chat-header sticky top-0 z-10 flex h-[4.5rem] items-center gap-2.5 border-b px-4">
              <Info className="size-4 text-ink-subtle" aria-hidden />
              <h2 className="text-sm font-bold text-ink">
                Channel information
              </h2>
            </div>
            <div className="space-y-4 p-4">
              <section>
                <h3 className="text-sm font-semibold text-ink">
                  {isLoggedIn ? "Session active" : "Guest access"}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                  {isLoggedIn
                    ? "You can read public channel history and manage your profile."
                    : "You can read public channels as a guest. Log in to send messages and use private chat."}
                </p>
                {!isLoggedIn && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => navigate("/login")}
                    className="mt-3 gap-2"
                  >
                    <LogIn className="size-4" aria-hidden />
                    Log in
                  </Button>
                )}
              </section>
              {isLoggedIn && myToliChannelQuery.data && (
                <section className="border-t border-line pt-4">
                  <h3 className="text-sm font-semibold text-ink">My Toli</h3>
                  <Button
                    variant="plain"
                    size="none"
                    type="button"
                    onClick={() =>
                      navigate(`/channels/${myToliChannelQuery.data?.slug}`)
                    }
                    className="mt-1 flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-surface"
                  >
                    <span className="truncate text-sm text-ink">
                      {myToliChannelQuery.data.name}
                    </span>
                    <ToliBadge
                      name={
                        myToli?.name ??
                        myToliChannelQuery.data.toli?.name ??
                        "Toli"
                      }
                    />
                  </Button>
                </section>
              )}
            </div>
          </aside>
        ) : null}
      </div>

      <Sheet open={isChannelListOpen} onOpenChange={setIsChannelListOpen}>
        <SheetContent side="left" className="w-[min(22rem,88vw)] p-0">
          <SheetHeader className="border-b border-line p-4">
            <SheetTitle>Channels</SheetTitle>
          </SheetHeader>
          <ChannelList
            activeSlug={activeChannel?.slug ?? ""}
            channels={channels}
            isLoading={channelsQuery.isLoading}
            toliChannel={isLoggedIn ? (myToliChannelQuery.data ?? null) : null}
            onSelect={() => setIsChannelListOpen(false)}
            fullHeight
          />
        </SheetContent>
      </Sheet>

      <ReportDialog
        target={reportTarget}
        title="Report this message"
        onClose={() => setReportTarget(null)}
      />
    </AppShell>
  );
}

function ComposerStatus({
  status,
  banned,
  muted,
  sending,
  errorCode,
  retryAfterMs,
}: {
  status: "idle" | "connecting" | "connected" | "reconnecting" | "disconnected";
  banned: boolean;
  muted: boolean;
  sending: boolean;
  errorCode?: string;
  retryAfterMs?: number;
}) {
  if (banned) {
    return (
      <div className="mb-3 rounded-xl border border-danger bg-danger-soft p-4">
        <p className="text-sm font-bold text-ink">Your account is banned</p>
        <p className="mt-1 text-xs leading-5 text-ink-muted">
          You can read public channels but cannot send messages.
        </p>
      </div>
    );
  }

  if (muted) {
    return (
      <div className="mb-3 rounded-xl border border-warning bg-warning-soft p-4">
        <p className="text-sm font-bold text-ink">You are muted</p>
        <p className="mt-1 text-xs leading-5 text-ink-muted">
          You can read public channels but cannot send messages right now.
        </p>
      </div>
    );
  }

  if (errorCode === "RATE_LIMITED" || errorCode === "rate_limited") {
    return (
      <div className="mb-3 rounded-xl border border-warning bg-warning-soft p-4">
        <p className="text-sm font-bold text-ink">Slow down</p>
        <p className="mt-1 text-xs leading-5 text-ink-muted">
          You are sending messages too quickly.
          {retryAfterMs
            ? ` Try again in ${Math.ceil(retryAfterMs / 1000)}s.`
            : ""}
        </p>
      </div>
    );
  }

  if (sending) {
    return (
      <div className="mb-3 rounded-xl border border-line bg-surface-muted p-4">
        <p className="text-sm font-bold text-ink">Sending...</p>
      </div>
    );
  }

  if (errorCode) {
    return (
      <div className="mb-3 rounded-xl border border-danger bg-danger-soft p-4">
        <p className="text-sm font-bold text-ink">Message not sent</p>
        <p className="mt-1 text-xs leading-5 text-ink-muted">
          {errorMessage(errorCode)}
        </p>
      </div>
    );
  }

  if (status === "disconnected" || status === "reconnecting") {
    return (
      <div className="mb-3 rounded-xl border border-warning bg-warning-soft p-4">
        <p className="text-sm font-bold text-ink">Reconnecting...</p>
        <p className="mt-1 text-xs leading-5 text-ink-muted">
          Live chat is reconnecting. Messages may be delayed.
        </p>
      </div>
    );
  }

  return null;
}

function errorMessage(code: string): string {
  switch (code) {
    case "OFFLINE":
      return "You are offline. Reconnect to send messages.";
    case "AUTH_REQUIRED":
      return "Your session expired. Please log in again.";
    case "CHANNEL_REQUIRED":
    case "CHANNEL_NOT_FOUND":
      return "This channel is unavailable.";
    case "USER_BANNED":
      return "Your account is banned.";
    case "USER_MUTED":
      return "Your account is muted.";
    case "MESSAGE_REQUIRED":
      return "Message cannot be empty.";
    case "MESSAGE_TOO_LONG":
      return `Message must be ${CHAT_MESSAGE_MAX_LENGTH} characters or fewer.`;
    case "RATE_LIMITED":
      return "You are sending messages too quickly.";
    case "TOLI_FORBIDDEN":
      return "This room belongs to another Toli.";
    case "NO_ACK":
      return "The server did not confirm your message.";
    default:
      return "Something went wrong. Please try again.";
  }
}
