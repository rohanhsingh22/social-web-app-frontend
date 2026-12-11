import { useCallback, useEffect, useId, useRef, useState } from "react";
import { SendHorizonal, AlertCircle, Flag, LogIn } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ProfileAvatar } from "@/components/common/user-profile-menu";
import { ToliBadge } from "@/components/toli/toli-badge";
import {
  ReportDialog,
  type ReportTarget,
} from "@/components/safety/report-dialog";
import { useAuthSession } from "@/features/auth/api";
import {
  useDmMessages,
  useDmRecipientPresence,
  useLazyDmMessagesQuery,
} from "@/features/direct-messages/api";
import { useMarkNotificationsReadMutation } from "@/features/notifications/api";
import { useDmSocket } from "@/features/direct-messages/use-dm-socket";
import { appendDmLiveMessage } from "@/features/direct-messages/dm-live-messages";
import { formatPresence } from "@/lib/format-presence";
import { type DmErrorPayload } from "@/lib/realtime";
import { CHAT_MESSAGE_MAX_LENGTH, chatMessageLength } from "@/lib/chat-message";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { GiftButton } from "@/features/gifts/gift-ui";
import { Gift } from "lucide-react";
import { ChatComposerInput } from "@/components/chat/chat-composer-input";
import { ChatFeedback } from "@/components/chat/chat-feedback";
import { VoicePlayer } from "@/components/chat/voice-composer";
import { ChatMessageText } from "@/components/chat/chat-emote";
import type { DirectMessage, DmConversationMember } from "@/types/domain";

export function DmThread({
  conversationId,
  recipient,
  unreadCount = 0,
}: {
  conversationId: string;
  recipient?: DmConversationMember["profile"];
  unreadCount?: number;
}) {
  const navigate = useNavigate();
  const messageLengthId = useId();
  const authQuery = useAuthSession();
  const userId = authQuery.data?.user?.id ?? null;
  const isLoggedIn = Boolean(authQuery.data);

  const messagesQuery = useDmMessages(conversationId, userId);
  const presenceQuery = useDmRecipientPresence(conversationId, userId);
  const presence = presenceQuery.isError ? null : presenceQuery.currentData;
  const presenceLabel = presence
    ? formatPresence(presence.online, presence.offlineForSeconds)
    : null;
  const [loadOlder, loadOlderResult] = useLazyDmMessagesQuery();
  const [markConversationRead] = useMarkNotificationsReadMutation();
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  // Clear the thread on open and when a delayed DM notification arrives.
  const markedConversationRef = useRef<string | null>(null);
  useEffect(() => {
    if (
      isLoggedIn &&
      conversationId &&
      (markedConversationRef.current !== conversationId || unreadCount > 0)
    ) {
      markedConversationRef.current = conversationId;
      void markConversationRead({ conversationId });
    }
  }, [conversationId, isLoggedIn, markConversationRead, unreadCount]);
  const messagePage = messagesQuery.currentData;
  const loadingMessages =
    messagesQuery.isLoading || (messagesQuery.isFetching && !messagePage);
  const initialMessages = messagePage?.messages ?? [];
  const initialPageInfo = messagePage?.pageInfo ?? {
    hasMore: false,
    nextCursor: null,
  };

  const [message, setMessage] = useState("");
  const [messageState, setMessageState] = useState<{
    conversationId?: string;
    older: DirectMessage[];
    live: DirectMessage[];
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
  const voiceSendingRef = useRef(false);

  const { status, error: socketError, banned, muted, sendMessage } = useDmSocket(
    conversationId,
    {
      onMessage: useCallback((incoming: DirectMessage) => {
        setMessageState((current) => {
          const live = appendDmLiveMessage(current.conversationId, current.live, incoming);
          return live === current.live ? current : { ...current, live };
        });
      }, []),
      onError: useCallback((error: DmErrorPayload) => {
        if (voiceSendingRef.current) return;
        setSendState({
          status: "error",
          code: error.code,
          retryAfterMs: error.retryAfterMs,
        });
      }, []),
    },
  );

  const otherProfile =
    messagePage?.conversation.members.find((member) => !member.isSelf)?.profile ??
    recipient;
  const otherUserName =
    otherProfile?.displayName || otherProfile?.username || "Conversation";

  const sendErrorCode = sendState.code ?? socketError?.code;

  if (messageState.conversationId !== conversationId) {
    setMessageState({
      conversationId,
      older: [],
      live: [],
      cursor: initialPageInfo.nextCursor,
      hasPaged: false,
    });
  } else if (
    !messageState.hasPaged &&
    messageState.cursor !== initialPageInfo.nextCursor
  ) {
    setMessageState((current) => ({
      ...current,
      cursor: initialPageInfo.nextCursor,
    }));
  }

  const historyIds = new Set([...messageState.older, ...initialMessages].map(({ id }) => id));
  const initialIds = new Set(initialMessages.map(({ id }) => id));
  const visibleMessages = [
    ...messageState.older.filter(({ id }) => !initialIds.has(id)),
    ...initialMessages,
    ...messageState.live.filter(({ id }) => !historyIds.has(id)),
  ];
  const nextCursor = messageState.cursor;

  const liveCount = messageState.live.length;

  useEffect(() => {
    if (isLoggedIn && conversationId && liveCount > 0) {
      void markConversationRead({ conversationId });
    }
  }, [liveCount, conversationId, isLoggedIn, markConversationRead]);

  const messageLength = chatMessageLength(message);
  const isValidMessage = message.trim().length > 0 && messageLength <= CHAT_MESSAGE_MAX_LENGTH;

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

    const onScroll = () => {
      const distanceFromBottom =
        container.scrollHeight - container.scrollTop - container.clientHeight;
      isPinnedToBottomRef.current = distanceFromBottom < 40;
    };

    container.addEventListener("scroll", onScroll, { passive: true });
    return () => container.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    hasAutoScrolledRef.current = false;
    isPinnedToBottomRef.current = true;
  }, [conversationId]);

  useEffect(() => {
    if (!conversationId || loadingMessages) {
      return;
    }

    if (!hasAutoScrolledRef.current) {
      hasAutoScrolledRef.current = true;
      scrollToBottom();
    }
  }, [conversationId, loadingMessages]);

  useEffect(() => {
    if (messageState.live.length > 0 && isPinnedToBottomRef.current) {
      scrollToBottom("smooth");
    }
  }, [messageState.live]);

  useEffect(() => {
    if (sendState.retryAfterMs && sendState.retryAfterMs > 0) {
      const timer = window.setTimeout(() => {
        setSendState({ status: "idle" });
      }, Math.max(4000, sendState.retryAfterMs));
      return () => window.clearTimeout(timer);
    }
  }, [sendState.retryAfterMs]);

  async function handleSend() {
    if (!isLoggedIn || !isValidMessage || banned || muted || status !== "connected" || sendState.status === "sending") {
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
    voiceSendingRef.current = true;
    try {
      const result = await sendMessage("", audio);
      if (!result.ok) throw new Error(errorMessage(result.code));
    } finally {
      voiceSendingRef.current = false;
    }
  }

  async function handleLoadOlder() {
    if (!nextCursor) {
      return;
    }

    const result = await loadOlder({
      conversationId,
      cursor: nextCursor,
      userId: userId ?? "",
    }).unwrap();

    if (result.messages.length > 0) {
      setMessageState((current) => {
        if (current.conversationId !== conversationId) return current;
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
      setMessageState((current) => current.conversationId !== conversationId ? current : ({
        ...current,
        cursor: result.pageInfo.nextCursor,
        hasPaged: true,
      }));
    }
  }

  if (messagesQuery.isError) {
    const code = (messagesQuery.error as { data?: { code?: string } })?.data
      ?.code;

    let title = "Conversation unavailable";
    let description = "This conversation could not be loaded.";

    if (code === "CONNECTION_REQUIRED") {
      title = "Connection required";
      description =
        "You can only message accepted connections. This conversation is no longer available because the connection was removed.";
    }

    if (code === "BLOCKED") {
      title = "Blocked";
      description = "You can no longer message this user.";
    }

    if (code === "CONVERSATION_ACCESS_DENIED") {
      title = "Access denied";
      description = "You are not a member of this conversation.";
    }

    return (
      <div className="flex h-full min-h-0 flex-col">
        <header className="flex items-center gap-3 border-b border-line px-4 py-3">
          <Button
            variant="ghost"
            size="icon"
            type="button"
            onClick={() => navigate("/messages")}
            aria-label="Back to conversations"
          >
            ←
          </Button>
          <span className="font-semibold text-ink">{title}</span>
        </header>
        <div className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-md text-center">
            <AlertCircle className="mx-auto mb-3 h-8 w-8 text-warning" />
            <h3 className="text-lg font-semibold text-ink">{title}</h3>
            <p className="mt-1 text-sm text-ink-muted">{description}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => navigate("/messages")}
            >
              Back to conversations
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Header */}
      <header className="channel-chat-header flex items-center gap-3 border-b px-4 py-3">
        <Button
          variant="ghost"
          size="icon"
          type="button"
          onClick={() => navigate("/messages")}
          className="lg:hidden"
          aria-label="Back to conversations"
        >
          ←
        </Button>
        <ProfileAvatar
          user={
            otherProfile ?? {
              displayName: otherUserName,
              avatarUrl: null,
            }
          }
          size={40}
        />
        <div className="min-w-0 flex-1">
          <h2 className="flex flex-wrap items-center gap-2 truncate text-base font-bold text-ink">
            {otherUserName}
            {otherProfile?.toli ? (
              <ToliBadge name={otherProfile.toli.name} />
            ) : null}
          </h2>
          {presenceLabel && (
            <p className="text-xs text-ink-subtle">
              {presenceLabel}
            </p>
          )}
        </div>
        {isLoggedIn && !banned && !muted && otherProfile?.publicUserId && (
          <GiftButton target={{ source: "dm", sourceId: conversationId, recipientPublicId: otherProfile.publicUserId }}
            name={otherUserName} compact />
        )}
      </header>

      {/* Messages */}
      <div
        ref={scrollContainerRef}
        className="chat-scrollbar flex-1 overflow-y-auto px-4 py-4"
      >
        {nextCursor ? (
          <div className="flex justify-center">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleLoadOlder}
              disabled={loadingMessages || loadOlderResult.isFetching}
            >
              {loadOlderResult.isFetching ? "Loading..." : "Load older messages"}
            </Button>
          </div>
        ) : null}

        {loadingMessages ? (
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

        {!loadingMessages && visibleMessages.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm text-ink-muted">No messages yet.</p>
            <p className="mt-1 text-xs text-ink-subtle">
              Be the first to say hello.
            </p>
          </div>
        ) : null}

        {visibleMessages.map((item) => (
          <DmMessageRow
            key={item.id}
            message={item}
            isOwn={item.senderId === userId}
            onReport={() =>
              setReportTarget({ targetDirectMessageId: item.id })
            }
          />
        ))}
      </div>

      {/* Composer */}
      <footer className="shrink-0 px-3 pt-1.5 pb-3">
        {!isLoggedIn ? (
          <div className="mb-3 rounded-xl border border-brand-soft bg-brand-soft p-4">
            <p className="text-sm font-bold text-ink">Login to chat</p>
            <p className="mt-1 text-xs leading-5 text-ink-muted">
              Private chat requires a logged-in account.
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
          <>
            {banned ? <ChatFeedback key="banned" message="Your account is banned. You cannot send messages." persistent />
              : muted ? <ChatFeedback key="muted" message="You are muted and cannot send messages right now." tone="warning" persistent />
              : sendState.status === "sending" ? <ChatFeedback key="sending" message="Sending message…" tone="sending" />
              : sendErrorCode ? <ChatFeedback key={sendErrorCode} message={errorMessage(sendErrorCode)} tone={sendErrorCode === "RATE_LIMITED" ? "warning" : "error"} />
              : status === "disconnected" || status === "reconnecting" ? <ChatFeedback key="reconnecting" message="Live chat is reconnecting. Messages may be delayed." tone="warning" persistent />
              : null}
            <form className="channel-composer rounded-xl border" onSubmit={(event) => { event.preventDefault(); void handleSend(); }}>
              <ChatComposerInput
                variant="plain"
                sendOnEnter
                aria-label="Message"
                aria-describedby={messageLengthId}
                value={message}
                onValueChange={setMessage}
                disabled={
                  !isLoggedIn ||
                  banned ||
                  muted ||
                  status !== "connected" ||
                  sendState.status === "sending"
                }
                placeholder={
                  banned
                    ? "Your account is banned"
                    : muted
                      ? "Your account is muted"
                      : status !== "connected"
                        ? "Connecting..."
                        : "Type a message…"
                }
                voice={{
                  scopeId: conversationId,
                  disabled: !isLoggedIn || banned || muted || status !== "connected" || sendState.status === "sending",
                  onSend: sendVoice,
                }}
                actions={(
                  <>
                    <span
                      id={messageLengthId}
                      className={cn(
                        "text-[11px] tabular-nums text-ink-muted",
                        messageLength < CHAT_MESSAGE_MAX_LENGTH - 30 && "sr-only",
                        messageLength >= CHAT_MESSAGE_MAX_LENGTH && "font-semibold text-brand-ink",
                      )}
                    >
                      {messageLength}/{CHAT_MESSAGE_MAX_LENGTH}
                    </span>
                    <Button
                      type="submit"
                      className="text-xs"
                      disabled={
                        !isLoggedIn ||
                        banned ||
                        muted ||
                        status !== "connected" ||
                        sendState.status === "sending" ||
                        !isValidMessage
                      }
                      aria-label="Send message"
                    >
                      Send
                      <SendHorizonal className="size-3.5" aria-hidden />
                    </Button>
                  </>
                )}
              />
            </form>
          </>
        )}
      </footer>

      <ReportDialog
        target={reportTarget}
        title="Report this message"
        onClose={() => setReportTarget(null)}
      />
    </div>
  );
}

function DmMessageRow({
  message,
  isOwn,
  onReport,
}: {
  message: DirectMessage;
  isOwn: boolean;
  onReport: () => void;
}) {
  const senderProfile = isOwn
    ? null
    : message.sender?.profile;

  return (
    <article
      className={[
        "group mb-4 flex gap-3",
        isOwn ? "justify-end" : "justify-start",
      ].join(" ")}
    >
      {!isOwn && senderProfile ? (
        <ProfileAvatar user={senderProfile} size={32} />
      ) : !isOwn ? (
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface-muted">
          ?
        </div>
      ) : null}

      <div
        className={[
          "max-w-[70%] rounded-2xl px-4 py-2 text-sm",
          isOwn
            ? "bg-brand text-primary-foreground"
            : "bg-surface-muted text-ink",
        ].join(" ")}
      >
        {!isOwn && senderProfile ? (
          <p className="mb-1 text-xs font-semibold text-ink-muted">
            {senderProfile.displayName || senderProfile.username}
          </p>
        ) : null}
        {message.giftKey ? (
          <div className="my-1 flex items-center gap-2 rounded-lg border border-current/25 px-2 py-1.5">
            <Gift className="size-4 shrink-0" aria-hidden />
            <span>{message.body}</span>
          </div>
        ) : (
          <p className="break-words whitespace-pre-wrap">{message.voiceAudio ? <VoicePlayer audio={message.voiceAudio} /> : <ChatMessageText body={message.body} />}</p>
        )}
        <time className="block text-xs opacity-60">
          {new Intl.DateTimeFormat("en", {
            hour: "numeric",
            minute: "2-digit",
          }).format(new Date(message.createdAt))}
        </time>
      </div>

      {!isOwn ? (
        <Button
          variant="plain"
          size="none"
          type="button"
          onClick={onReport}
          title="Report this message"
          aria-label="Report this message"
          className="h-fit shrink-0 self-center rounded-full p-1.5 text-ink-subtle opacity-0 transition-opacity hover:bg-surface-hover hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"
        >
          <Flag className="h-3.5 w-3.5" aria-hidden />
        </Button>
      ) : null}
    </article>
  );
}

function errorMessage(code: string): string {
  switch (code) {
    case "OFFLINE":
      return "You are offline. Reconnect to send messages.";
    case "AUTH_REQUIRED":
    case "INVALID_ACCESS_TOKEN":
      return "Your session expired. Please log in again.";
    case "CONVERSATION_REQUIRED":
    case "CONVERSATION_NOT_FOUND":
      return "No conversation selected.";
    case "DIRECT_CONVERSATION_REQUIRED":
      return "This conversation is unavailable.";
    case "CONVERSATION_ACCESS_DENIED":
      return "You are not a member of this conversation.";
    case "CONNECTION_REQUIRED":
      return "You can only message accepted connections.";
    case "DIRECT_MESSAGES_DISABLED":
      return "This person has turned off direct messages.";
    case "BLOCKED":
      return "You have blocked this user or they have blocked you.";
    case "USER_BANNED":
      return "Your account is banned.";
    case "USER_MUTED":
      return "Your account is muted.";
    case "MESSAGE_REQUIRED":
      return "Message cannot be empty.";
    case "MESSAGE_TOO_LONG":
      return `Message must be ${CHAT_MESSAGE_MAX_LENGTH} characters or fewer.`;
    case "INVALID_VOICE_MESSAGE":
    case "VOICE_MESSAGE_WITH_TEXT":
      return "This voice message could not be sent. Please record it again.";
    case "RATE_LIMITED":
      return "You are sending messages too quickly.";
    case "SPAM_DETECTED":
      return "This message looks like spam. Edit it and try again.";
    case "NO_ACK":
      return "The server did not confirm your message.";
    default:
      return "Something went wrong. Please try again.";
  }
}
