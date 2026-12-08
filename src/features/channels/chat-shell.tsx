import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowDown,
  AudioLines,
  House,
  Lightbulb,
  LogIn,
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
import { useAuthSession } from "@/features/auth/api";
import { useInviteToHomeMutation, useRequestHomeJoinMutation } from "@/features/home/api";
import { homeErrorMessage } from "@/features/home/home-errors";
import { getHomeErrorCode } from "@/features/home/use-home-actions";
import {
  useChannel,
  useChannelMembers,
  useChannelMessages,
  useChannels,
  useMyAgeChannel,
  useMyCityChannel,
  useLazyChannelMessagesQuery,
} from "@/features/channels/api";
import {
  useMyToliChannel,
  useMyToliChannelMessages,
  useLazyMyToliChannelMessagesQuery,
} from "@/features/toli/api";
import { useChannelSocket } from "@/features/channels/use-channel-socket";
import { useDispatch } from "react-redux";
import type { AppDispatch } from "@/store/store";
import { baseApi } from "@/rtk/base-api";
import { ChannelMuteButton } from "@/features/settings/communication-settings";
import { ChannelGlyph } from "@/features/channels/channel-glyph";
import { channelColor } from "@/lib/channel-colors";
import { CHAT_MESSAGE_MAX_LENGTH, chatMessageLength } from "@/lib/chat-message";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ChatComposerInput } from "@/components/chat/chat-composer-input";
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
import { ChannelMembersList } from "./channel-members-list";
import { ChannelReactionList } from "./channel-reaction-batch";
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
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const reportTrigger = useRef<HTMLButtonElement>(null);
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
  const viewerId = authQuery.data?.user.id;
  const isCityRoute = initialSlug?.startsWith("city-") ?? false;
  const cityQuery = useMyCityChannel(isCityRoute ? viewerId : undefined);
  const isAgeRoute = initialSlug?.startsWith("age-group-") ?? false;
  const ageQuery = useMyAgeChannel(isAgeRoute ? viewerId : undefined);
  const membershipQuery = isAgeRoute ? ageQuery : cityQuery;
  const isMembershipRoute = isCityRoute || isAgeRoute;
  const channelQuery = useChannel(isMembershipRoute ? undefined : initialSlug);

  const channels = channelsQuery.data ?? [];
  const membershipChannel = membershipQuery.isError ? undefined : membershipQuery.currentData;
  const publicActiveChannel = isMembershipRoute
    ? membershipChannel?.slug === initialSlug ? membershipChannel : undefined
    : initialSlug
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
  const myToliId = myToli?.id ?? authQuery.data?.profile?.toliId;
  const toliMemberChannel =
    isToliRoute &&
    activeChannel?.slug === initialSlug &&
    activeChannel?.toli &&
    activeChannel.toli.id === myToliId
      ? activeChannel
      : null;
  const toliScope =
    viewerId && toliMemberChannel
      ? { userId: viewerId, channelId: toliMemberChannel.id }
      : null;
  const socketChannelId = isToliRoute
    ? toliScope?.channelId
    : activeChannel?.id;
  const rosterChannel = isMembershipRoute ? activeChannel : toliMemberChannel;
  const rosterKind = isToliRoute ? "toli" : "membership";
  const rosterScope = viewerId && rosterChannel
    ? { userId: viewerId, channelId: rosterChannel.id, kind: rosterKind } as const
    : null;
  const membersQuery = useChannelMembers(rosterScope);
  const totalMembers = membersQuery.isSuccess
    ? membersQuery.currentData?.pages.at(-1)?.totalCount
    : null;
  const membersTitle = isAgeRoute ? "Age group members" : `${activeChannel?.toli?.name ?? activeChannel?.name ?? "Channel"} members`;
  const membersHeading =
    totalMembers == null
      ? membersTitle
      : `${membersTitle} (${totalMembers.toLocaleString()})`;
  const roster = rosterScope && (
    <ChannelMembersList
      label={membersTitle}
      showCityPrivacy={isCityRoute}
      query={membersQuery}
      onHomeAction={(action, publicUserId) => void sendHomeOffer(action, publicUserId, rosterScope.channelId)}
      invitePending={invitePending}
      feedback={
        inviteFeedback?.fromRoster && inviteFeedback.channelId === rosterScope.channelId
          ? inviteFeedback
          : null
      }
    />
  );
  const myToliMessagesQuery = useMyToliChannelMessages(null, toliScope);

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

  const messageLength = chatMessageLength(message);
  const isValidMessage = message.trim().length > 0 && messageLength <= CHAT_MESSAGE_MAX_LENGTH;
  const hasApiError = isToliRoute
    ? myToliChannelQuery.isError || myToliMessagesQuery.isError
    : channelsQuery.isError ||
      membershipQuery.isError ||
      channelQuery.isError ||
      publicMessagesQuery.isError;
  const isChannelLoading =
    channelsQuery.isLoading ||
    (Boolean(initialSlug) && !isToliRoute && channelQuery.isLoading) ||
    (isToliRoute && myToliChannelQuery.isLoading) ||
    (isMembershipRoute && (authQuery.isLoading || membershipQuery.isLoading));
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
    setReaction,
  } = useChannelSocket(
    authQuery.isLoading ? undefined : socketChannelId,
    viewerId,
    {
      onReactionsChanged: (channelId) => {
        dispatch(baseApi.util.invalidateTags([{ type: "ChannelReactions", id: channelId }]));
      },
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
        if (toliScope?.channelId !== channelId) return;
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
        if (activeChannel) {
          dispatch(baseApi.util.invalidateTags([{ type: "ChannelReactions", id: activeChannel.id }]));
        }
        if (!toliScope) {
          if (!publicMessagesQuery.isUninitialized) {
            void publicMessagesQuery.refetch();
          }
          return;
        }
        const { channelId } = toliScope;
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

  function retryChannel() {
    for (const query of [channelsQuery, channelQuery, membershipQuery, myToliChannelQuery, messagesQuery]) {
      if (query.isError) void query.refetch();
    }
  }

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

  async function sendVoice(audio: string) {
    const result = await sendMessage("", audio);
    if (!result.ok) throw new Error("Voice message could not be sent.");
  }

  async function handleLoadOlder() {
    if (!activeChannel || !nextCursor || (isToliRoute && !toliScope)) {
      return;
    }

    const result = toliScope
      ? await loadToliOlder({ ...toliScope, cursor: nextCursor }).unwrap()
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
      <LockedPanel
        title="Members only"
        message="Sign in and join a Toli to enter its private room."
      />
    );
  }

  return (
    <>
      <div
        className={cn(
          "channel-chat-workspace chat-background grid h-full min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-clip",
          rosterScope && "xl:grid-cols-[17.5rem_minmax(0,1fr)]",
          !isToliRoute && !isMembershipRoute && "xl:grid-cols-[minmax(0,1fr)_16rem]",
        )}
      >
        {rosterScope && (
          <aside
            aria-labelledby="channel-members-heading"
            className="channel-chat-roster hidden min-h-0 flex-col overflow-clip border-r xl:flex"
          >
            <div className="channel-chat-header flex shrink-0 items-center gap-2.5 border-b px-4">
              <Users className="size-4 text-ink-subtle" aria-hidden />
              <h2 id="channel-members-heading" className="text-sm font-bold text-ink">{membersHeading}</h2>
            </div>
            <div
              role="region"
              aria-labelledby="channel-members-heading"
              tabIndex={0}
              className="channel-chat-scroll chat-scrollbar min-h-0 flex-1 p-2"
            >
              {roster}
            </div>
          </aside>
        )}
        <section className="grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] overflow-clip">
          <header
            className={cn(
              CHAT_GUTTER,
              "channel-chat-header relative z-10 border-b",
            )}
          >
            <div className={cn(CHAT_COLUMN, "flex h-full items-center gap-2 sm:gap-2.5")}>
              {activeChannel ? (
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-xl",
                    channelColor(activeChannel.type).bg,
                    channelColor(activeChannel.type).text,
                  )}
                >
                  <ChannelGlyph channel={activeChannel} className="size-[1.125rem]" />
                </span>
              ) : (
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-muted text-ink-muted">
                  <ChannelGlyph className="size-[1.125rem]" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-base leading-5 font-semibold tracking-tight text-ink">
                  {activeChannel?.name ?? "Live Channels"}
                </h1>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-muted">
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      onlineCount > 0 ? "bg-success" : "bg-ink-subtle",
                    )}
                    aria-hidden
                  />
                  {activeChannel ? `${onlineCount.toLocaleString()} online` : "Public rooms"}
                </p>
              </div>
              {viewerId && activeChannel && <ChannelMuteButton channel={activeChannel} />}
              {activeChannel?.toli ? (
                <ToliBadge
                  name={activeChannel.toli.name}
                  className="hidden sm:inline-flex"
                />
              ) : null}
              {rosterScope && (
                <Sheet key={rosterScope.channelId}>
                  <SheetTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="xl:hidden"
                      aria-label={membersTitle}
                      title={membersTitle}
                    >
                      <Users className="size-5" aria-hidden />
                    </Button>
                  </SheetTrigger>
                  <SheetContent
                    side="left"
                    aria-describedby={undefined}
                    className="h-dvh w-[min(19rem,88vw)] gap-0 p-0"
                  >
                    <SheetHeader className="shrink-0 border-b border-line px-4 py-5 pr-16 text-left">
                      <SheetTitle>{membersHeading}</SheetTitle>
                    </SheetHeader>
                    <div className="channel-chat-scroll chat-scrollbar min-h-0 flex-1 p-2">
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
            tabIndex={0}
            className={cn(
              CHAT_GUTTER,
              "channel-chat-scroll chat-scrollbar min-h-0 py-5",
            )}
          >
            <div className={cn(CHAT_COLUMN, "flex min-h-full flex-col")}>
              {hasApiError ? (
                <div className="my-auto" role="alert">
                  <EmptyState
                    icon={AlertCircle}
                    className="broadcast-empty-room border-solid"
                    title="Couldn’t load this channel"
                    message="Try again to reconnect to the room."
                    actionLabel="Try again"
                    onAction={retryChannel}
                  />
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

              {hasLoadedChannels && !isToliRoute && !initialSlug && channels.length === 0 ? (
                <EmptyState
                  icon={AudioLines}
                  className="broadcast-empty-room my-auto border-solid"
                  title="No public rooms yet"
                  message="New public rooms will appear in Live Channels."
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
                  className="broadcast-empty-room my-auto rounded-2xl border-solid"
                  title="No messages yet"
                  message="Be the first to start the conversation."
                />
              ) : null}

              {activeChannel && (
                <ChannelReactionList
                  channelId={activeChannel.id}
                  viewerId={viewerId}
                  messages={visibleMessages}
                  setReaction={isLoggedIn && !banned && !muted ? setReaction : undefined}
                  renderMessage={(item, index, reactions, updateReaction) => {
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
                          reactions={reactions}
                          setReaction={updateReaction}
                          own={own}
                          canGift={Boolean(viewerId)}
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
                              ? (trigger) => {
                                  reportTrigger.current = trigger;
                                  setReportTarget({
                                    targetChannelMessageId: item.id,
                                  });
                                }
                              : undefined
                          }
                        />
                      </Fragment>
                    );
                  }}
                />
              )}
            </div>
          </div>

          <footer
            className={cn(
              CHAT_GUTTER,
              "relative pt-1.5 pb-2.5 sm:pb-3",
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
                    errorCode={sendState.code}
                    connectionErrorCode={socketError?.code}
                    retryAfterMs={sendState.retryAfterMs}
                  />
                  <div className="channel-composer rounded-xl border">
                    <ChatComposerInput
                      variant="plain"
                      aria-label="Message"
                      aria-describedby="channel-message-length"
                      value={message}
                      onValueChange={setMessage}
                      disabled={banned || muted || status !== "connected"}
                      placeholder={
                        banned
                          ? "Your account is banned"
                          : muted
                            ? "Your account is muted"
                            : "Type a message…"
                      }
                      voice={{
                        scopeId: activeChannel?.id,
                        disabled: !isLoggedIn || banned || muted || status !== "connected" || sendState.status === "sending",
                        onSend: sendVoice,
                      }}
                      actions={(
                        <>
                          <span
                            id="channel-message-length"
                            className={cn(
                              "text-[11px] tabular-nums text-ink-muted",
                              messageLength < CHAT_MESSAGE_MAX_LENGTH - 30 && "sr-only",
                              messageLength >= CHAT_MESSAGE_MAX_LENGTH && "font-semibold text-brand-ink",
                            )}
                          >
                            {messageLength}/{CHAT_MESSAGE_MAX_LENGTH}
                          </span>
                          <Button
                            type="button"
                            className="text-xs"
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
                            Send
                            <SendHorizonal className="size-3.5" aria-hidden />
                          </Button>
                        </>
                      )}
                    />
                  </div>
                </>
              ) : (
                <div className="channel-composer flex items-center justify-between gap-3 rounded-xl border py-1.5 pr-1.5 pl-3">
                  <p className="text-sm font-medium text-ink">
                    Sign in to join the conversation
                  </p>
                  <Button
                    type="button"
                    onClick={() => navigate("/login")}
                    className="shrink-0 gap-2 rounded-lg"
                  >
                    <LogIn className="size-4" aria-hidden />
                    Sign in
                  </Button>
                </div>
              )}
            </div>
          </footer>
        </section>

        {!isToliRoute && !isMembershipRoute && (
          <aside
            aria-label="Channel overview"
            className="channel-chat-roster channel-chat-scroll chat-scrollbar hidden min-h-0 border-l xl:block"
          >
            <div className="channel-chat-header sticky top-0 z-10 flex items-center gap-2.5 border-b px-4">
              <AudioLines className="size-4 text-brand-ink" aria-hidden />
              <h2 className="text-sm font-bold text-ink">Channel overview</h2>
            </div>
            <div className="space-y-6 p-4">
              {activeChannel && (
                <section className="rounded-xl border border-line bg-surface p-3.5">
                  <h3 className="text-sm font-semibold text-ink">Public text room</h3>
                  <p className="mt-1.5 text-sm text-ink-muted">
                    {isLoggedIn
                      ? "Anyone can read this room. Signed-in members can join the conversation."
                      : "You’re browsing as a guest. Sign in to send messages."}
                  </p>
                </section>
              )}
              <section>
                <h3 className="px-1 pb-2 text-sm font-semibold text-ink">Around HiRotoli</h3>
                <Link to="/home" className="broadcast-discovery-link">
                  <House size={17} aria-hidden />
                  <span><strong>Home</strong><small>Meet friends in 3D</small></span>
                </Link>
                <Link to="/thoughts" className="broadcast-discovery-link">
                  <Lightbulb size={17} aria-hidden />
                  <span><strong>Thoughts</strong><small>Read and share short posts</small></span>
                </Link>
              </section>
            </div>
          </aside>
        )}
      </div>

      <ReportDialog
        returnFocusRef={reportTrigger}
        target={reportTarget}
        title="Report this message"
        onClose={() => setReportTarget(null)}
      />
    </>
  );
}

function ComposerStatus({
  status,
  banned,
  muted,
  sending,
  errorCode,
  connectionErrorCode,
  retryAfterMs,
}: {
  status: "idle" | "connecting" | "connected" | "reconnecting" | "disconnected";
  banned: boolean;
  muted: boolean;
  sending: boolean;
  errorCode?: string;
  connectionErrorCode?: string;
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

  if (connectionErrorCode) {
    return (
      <div className="mb-3 rounded-xl border border-warning bg-warning-soft p-3" role="status">
        <p className="text-sm font-semibold">Channel connection interrupted</p>
        <p className="mt-1 text-xs text-ink-muted">{errorMessage(connectionErrorCode)}</p>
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
