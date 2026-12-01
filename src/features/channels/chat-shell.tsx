import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Info,
  Menu,
  SendHorizonal,
  ShieldCheck,
  Wifi,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { LogIn } from "lucide-react";
import { HirotoliId } from "@/components/common/hirotoli-id";
import { UserAvatar } from "@/components/common/user-avatar";
import { ToliBadge } from "@/components/toli/toli-badge";
import { LockedPanel } from "@/components/common/locked-panel";
import { EmptyState } from "@/components/common/empty-state";
import {
  ReportDialog,
  type ReportTarget,
} from "@/components/safety/report-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AppShell } from "@/components/layout/app-shell";
import { useAuthSession } from "@/features/auth/api";
import {
  useChannel,
  useChannelMessages,
  useChannels,
  useLazyChannelMessagesQuery,
} from "@/features/channels/api";
import {
  useMyToliChannel,
  useMyToliChannelMessages,
  useLazyMyToliChannelMessagesQuery,
} from "@/features/toli/api";
import { useChannelSocket } from "@/features/channels/use-channel-socket";
import { ChannelList } from "@/features/channels/channel-list";
import { ChannelGlyph } from "@/features/channels/channel-glyph";
import { channelColor } from "@/lib/channel-colors";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import type { ChannelMessage } from "@/types/domain";

const CHAT_COLUMN = "mx-auto w-full max-w-3xl";
const CHAT_GUTTER = "chat-scrollbar px-4 lg:[scrollbar-gutter:stable]";

export function ChatShell({ initialSlug }: { initialSlug?: string }) {
  const [message, setMessage] = useState("");
  const [isChannelListOpen, setIsChannelListOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [messageState, setMessageState] = useState<{
    channelId?: string;
    older: ChannelMessage[];
    live: ChannelMessage[];
    cursor: string | null;
    hasPaged: boolean;
  }>({ older: [], live: [], cursor: null, hasPaged: false });
  const [sendState, setSendState] = useState<{
    status: "idle" | "sending" | "error";
    code?: string;
    retryAfterMs?: number;
  }>({ status: "idle" });

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const isPinnedToBottomRef = useRef(true);
  const hasAutoScrolledRef = useRef(false);

  const navigate = useNavigate();
  const authQuery = useAuthSession();
  const channelsQuery = useChannels();
  const channelQuery = useChannel(initialSlug);

  const channels = channelsQuery.data ?? [];
  const publicActiveChannel =
    initialSlug
      ? channelQuery.data ?? channels.find((channel) => channel.slug === initialSlug)
      : channels.find((channel) => channel.isDefault) ?? channels[0];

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
  const myToliMessagesQuery = useMyToliChannelMessages(
    null,
    isToliRoute &&
      myToliChannelQuery.isSuccess &&
      Boolean(myToliChannelQuery.data),
  );

  const activeChannel = isToliRoute
    ? (myToliChannelQuery.data ?? undefined)
    : publicActiveChannel;
  const toliSlugMismatch =
    isToliRoute &&
    Boolean(myToliChannelQuery.data) &&
    myToliChannelQuery.data?.slug !== initialSlug;

  const publicMessagesQuery = useChannelMessages(
    isToliRoute ? undefined : publicActiveChannel?.slug,
  );
  const messagesQuery = isToliRoute ? myToliMessagesQuery : publicMessagesQuery;
  const initialMessages = messagesQuery.data?.messages ?? [];
  const initialPageInfo = messagesQuery.data?.pageInfo ?? { hasMore: false, nextCursor: null };

  if (messageState.channelId !== activeChannel?.id) {
    setMessageState({
      channelId: activeChannel?.id,
      older: [],
      live: [],
      cursor: initialPageInfo.nextCursor,
      hasPaged: false,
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

  const visibleMessages = [
    ...messageState.older,
    ...initialMessages,
    ...messageState.live,
  ];
  const nextCursor = messageState.cursor;

  const [loadOlder, loadOlderResult] = useLazyChannelMessagesQuery();
  const [loadToliOlder, loadToliOlderResult] =
    useLazyMyToliChannelMessagesQuery();
  const loadingOlder =
    loadOlderResult.isFetching || loadToliOlderResult.isFetching;

  const isValidMessage = message.trim().length > 0 && message.trim().length <= 500;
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

  function scrollToBottom(behavior: ScrollBehavior = "auto") {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }
    container.scrollTo({
      top: container.scrollHeight,
      behavior,
    });
    isPinnedToBottomRef.current = true;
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
  }, []);

  useEffect(() => {
    hasAutoScrolledRef.current = false;
    isPinnedToBottomRef.current = true;
  }, [activeChannel?.id]);

  useEffect(() => {
    if (!activeChannel?.id || messagesQuery.isLoading) {
      return;
    }

    if (!hasAutoScrolledRef.current) {
      hasAutoScrolledRef.current = true;
      scrollToBottom();
    }
  }, [activeChannel?.id, messagesQuery.isLoading]);

  useEffect(() => {
    if (messageState.live.length > 0 && isPinnedToBottomRef.current) {
      scrollToBottom("smooth");
    }
  }, [messageState.live]);

  const { status, online, error: socketError, banned, muted, sendMessage } =
    useChannelSocket(toliSlugMismatch ? undefined : activeChannel?.id, {
      onMessage: useCallback((incoming: ChannelMessage) => {
        setMessageState((current) =>
          current.live.some((item) => item.id === incoming.id)
            ? current
            : { ...current, live: [...current.live, incoming] },
        );
      }, []),
    });

  const onlineCount =
    online !== null ? online : activeChannel?.onlineCount ?? 0;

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
    if (!activeChannel || !nextCursor) {
      return;
    }

    const result = isToliRoute
      ? await loadToliOlder({ cursor: nextCursor }).unwrap()
      : await loadOlder({
          slug: activeChannel.slug,
          cursor: nextCursor,
        }).unwrap();

    if (result.messages.length > 0) {
      setMessageState((current) => {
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
    } else {
      setMessageState((current) => ({
        ...current,
        cursor: result.pageInfo.nextCursor,
        hasPaged: true,
      }));
    }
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
    <AppShell>
      <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)] bg-background lg:h-dvh lg:overflow-hidden xl:grid-cols-[minmax(0,1fr)_300px]">
        <section className="grid min-h-dvh min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] bg-surface lg:min-h-0 lg:overflow-hidden">
          <header
            className={cn(
              CHAT_GUTTER,
              "sticky top-0 z-10 h-16 border-b border-line bg-surface/90 backdrop-blur lg:overflow-hidden",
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
                    "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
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
                <h1 className="truncate text-base font-bold text-ink">
                  {activeChannel?.name ?? "Channels"}
                </h1>
                <p className="text-xs text-ink-subtle">
                  {onlineCount.toLocaleString()} online
                </p>
              </div>
              {activeChannel?.toli ? (
                <ToliBadge name={activeChannel.toli.name} className="hidden sm:inline-flex" />
              ) : null}
              <Badge variant="success" className="hidden gap-1 sm:inline-flex">
                <Wifi className="h-3.5 w-3.5" aria-hidden />
                Live
              </Badge>
            </div>
          </header>

          <div
            ref={scrollContainerRef}
            className={cn(CHAT_GUTTER, "min-h-0 overflow-y-auto py-4")}
          >
            <div className={cn(CHAT_COLUMN, "flex flex-col gap-4")}>
              {hasApiError ? (
                <div className="flex items-start gap-3 rounded-xl border border-warning bg-warning-soft p-3 text-sm text-warning-ink">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <p>
                    Channel data is not reachable right now. Please check the API
                    server and try again.
                  </p>
                </div>
              ) : null}

              {activeChannel && nextCursor ? (
                <div className="flex justify-center">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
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
                  title={toliSlugMismatch ? "Wrong Toli room" : "Channel unavailable"}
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
              visibleMessages.length === 0 ? (
                <EmptyState
                  title="No messages yet"
                  message="Be the first to start the conversation."
                />
              ) : null}

              {visibleMessages.map((item) => (
                <article key={item.id} className="flex items-start gap-3">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="shrink-0 cursor-pointer rounded-full p-0 shadow-none outline-none focus-visible:ring-0"
                        aria-label={`View ${item.sender.publicUserId ?? item.sender.username}'s profile`}
                      >
                        <UserAvatar user={item.sender} size={40} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      side="right"
                      sideOffset={8}
                      align="start"
                      className="w-56 p-3"
                    >
                      <div className="flex items-center gap-3">
                        <UserAvatar user={item.sender} size={48} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink">
                            {item.sender.displayName}
                          </p>
                          <p className="truncate text-xs text-ink-subtle">
                            <HirotoliId
                              publicUserId={item.sender.publicUserId}
                              username={item.sender.username}
                            />
                          </p>
                          {item.sender.toli ? (
                            <ToliBadge
                              name={item.sender.toli.name}
                              className="mt-1"
                            />
                          ) : null}
                        </div>
                      </div>
                      {item.sender.role && item.sender.role !== "user" ? (
                        <div className="mt-2 flex items-center gap-1.5">
                          <ShieldCheck className="h-3 w-3 text-brand" />
                          <span className="text-xs font-medium text-ink-subtle">
                            {item.sender.role}
                          </span>
                        </div>
                      ) : null}
                      <DropdownMenuSeparator />
                      <Button
                        type="button"
                        size="sm"
                        className="w-full justify-center bg-brand text-on-brand hover:bg-brand-hover"
                        onClick={(e) => {
                          e.preventDefault();
                          if (item.sender.publicUserId) {
                            void navigate(`/profile/${item.sender.publicUserId}`);
                          }
                        }}
                      >
                        Visit profile
                      </Button>
                      {isLoggedIn &&
                      authQuery.data?.user?.id !== item.sender.id ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="mt-1 w-full justify-center text-ink-subtle"
                          onClick={() => {
                            setReportTarget({
                              targetChannelMessageId: item.id,
                            });
                          }}
                        >
                          Report message
                        </Button>
                      ) : null}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink">
                        {item.sender.displayName}
                      </span>
                      {item.sender.toli ? (
                        <ToliBadge name={item.sender.toli.name} />
                      ) : null}
                      {item.sender.role && item.sender.role !== "user" ? (
                        <span className="inline-flex items-center gap-1 rounded bg-brand-soft px-1.5 py-0.5 text-[11px] font-semibold text-brand-ink">
                          <ShieldCheck className="h-3 w-3" aria-hidden />
                          {item.sender.role}
                        </span>
                      ) : null}
                      <time className="text-xs text-ink-subtle">
                        {new Intl.DateTimeFormat("en", {
                          hour: "numeric",
                          minute: "2-digit",
                        }).format(new Date(item.createdAt))}
                      </time>
                    </div>
                    <p className="mt-1 break-words text-sm leading-6 text-ink-muted">
                      {item.body}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <footer
            className={cn(
              CHAT_GUTTER,
              "border-t border-line bg-surface py-3 lg:overflow-hidden",
            )}
          >
            <div className={CHAT_COLUMN}>
              {!isLoggedIn ? (
                <div className="mb-3 rounded-xl border border-brand-soft bg-brand-soft p-4">
                  <p className="text-sm font-bold text-ink">
                    Login to chat
                  </p>
                  <p className="mt-1 text-xs leading-5 text-ink-muted">
                    Guests can read public channels. Sending messages, profiles,
                    connections, and private chat unlock after login.
                  </p>
                  <div className="mt-3">
                    <Button
                      type="button"
                      onClick={() => navigate("/login")}
                      className="w-full gap-2"
                    >
                      <LogIn className="h-4 w-4" />
                      Login
                    </Button>
                  </div>
                </div>
              ) : (
                <ComposerStatus
                  status={status}
                  banned={banned}
                  muted={muted}
                  sending={sendState.status === "sending"}
                  errorCode={sendErrorCode}
                  retryAfterMs={sendState.retryAfterMs}
                />
              )}
              <div className="flex items-end gap-2">
                <textarea
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  maxLength={500}
                  disabled={!isLoggedIn || banned || muted || status !== "connected"}
                  rows={1}
                  placeholder={
                    !isLoggedIn
                      ? "Login to chat"
                      : banned
                        ? "Your account is banned"
                        : muted
                          ? "Your account is muted"
                          : "Type a message"
                  }
                  className="min-h-11 min-w-0 flex-1 resize-none rounded-xl border border-line bg-surface-muted px-3 py-3 text-sm text-ink placeholder:text-ink-subtle"
                />
                <Button
                  type="button"
                  size="icon"
                  disabled={
                    !isLoggedIn ||
                    banned ||
                    muted ||
                    status !== "connected" ||
                    sendState.status === "sending" ||
                    !isValidMessage
                  }
                  onClick={handleSend}
                  aria-label="Send message"
                >
                  <SendHorizonal className="h-5 w-5" aria-hidden />
                </Button>
              </div>
            </div>
          </footer>
        </section>

        <aside className="hidden overflow-y-auto border-l border-line bg-surface-muted p-4 xl:block">
          <div className="rounded-xl border border-line bg-surface p-4">
            <Info className="mb-3 h-5 w-5 text-ink-subtle" aria-hidden />
            <h2 className="text-sm font-bold text-ink">
              {isLoggedIn ? "Session active" : "Guest access"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-ink-muted">
              {isLoggedIn
                ? "You can read public channel history and manage your profile."
                : "Public read-only channel access is open. Login is required for profile and private features."}
            </p>
            {!isLoggedIn ? (
              <div className="mt-4">
                <Button
                  type="button"
                  onClick={() => navigate("/login")}
                  className="w-full gap-2"
                >
                  <LogIn className="h-4 w-4" />
                  Login
                </Button>
              </div>
            ) : null}
            {isLoggedIn && hasToli && myToliChannelQuery.data ? (
              <div className="mt-4 rounded-xl border border-line bg-surface-muted p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-ink-subtle">
                  My Toli
                </p>
                <button
                  type="button"
                  onClick={() =>
                    navigate(`/channels/${myToliChannelQuery.data?.slug}`)
                  }
                  className="mt-2 flex w-full items-center justify-between gap-2 text-left"
                >
                  <span className="truncate text-sm font-semibold text-ink">
                    {myToliChannelQuery.data.name}
                  </span>
                  <ToliBadge
                    name={
                      myToli?.name ??
                      myToliChannelQuery.data.toli?.name ??
                      "Toli"
                    }
                  />
                </button>
              </div>
            ) : null}
          </div>
        </aside>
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
          {retryAfterMs ? ` Try again in ${Math.ceil(retryAfterMs / 1000)}s.` : ""}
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
      return "Message must be 500 characters or fewer.";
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
