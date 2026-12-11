import { useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { ChevronUp, Maximize2, MessageCircle, Minimize2, Minus, Send } from "lucide-react";
import { UserAvatar } from "@/components/common/user-avatar";
import { Button } from "@/components/ui/button";
import { GiftButton } from "@/features/gifts/gift-ui";
import { ChatComposerInput } from "@/components/chat/chat-composer-input";
import { ChatFeedback } from "@/components/chat/chat-feedback";
import { VoicePlayer } from "@/components/chat/voice-composer";
import { ChatReactionButton } from "@/components/chat/chat-reaction-button";
import { ChatMessageText } from "@/components/chat/chat-emote";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { getHomeErrorCode } from "@/features/home/use-home-actions";
import { useHomeSidebarPreference } from "@/features/home/use-home-sidebar-preference";
import { CHAT_MESSAGE_MAX_LENGTH, chatMessageLength } from "@/lib/chat-message";
import { cn } from "@/lib/utils";
import { useHomeChatInfiniteQuery, useSendHomeChatMessageMutation } from "@/rtk/home/home-api";

const desktopChatQuery = "(min-width: 72rem)";
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

function subscribeToDesktop(listener: () => void) {
  const media = window.matchMedia(desktopChatQuery);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

function desktopChatMatches() {
  return window.matchMedia(desktopChatQuery).matches;
}

function sendErrorMessage(error: unknown) {
  switch (getHomeErrorCode(error)) {
    case "NOT_HOME_MEMBER": return "You no longer have access to this Home chat.";
    case "USER_MUTED": return "Your account is muted and cannot send messages.";
    case "RATE_LIMITED": return "You’re sending messages too quickly. Try again in a moment.";
    case "BANNED_WORD":
    case "SPAM_DETECTED": return "This message could not be posted. Edit it and try again.";
    default: return "Could not send this message. Your draft was kept.";
  }
}

type ChatProps = { homeId: string; userId: string };

export function SoloHomeChatNotice() {
  return (
    <section className="home-sidebar-card shrink-0 px-3 py-2" aria-labelledby="solo-home-chat-title">
      <h2 id="solo-home-chat-title" className="flex items-center gap-2.5 text-sm font-semibold">
        <HomeChatIcon />
        Home chat
      </h2>
      <p className="mt-2 text-sm text-ink-muted">Invite a connection or join a shared Home to start chatting.</p>
    </section>
  );
}

export function HomeTextChat({ sidebarExpanded, ...props }: ChatProps & { sidebarExpanded: boolean }) {
  const desktop = useSyncExternalStore(subscribeToDesktop, desktopChatMatches, () => false);
  const [open, setOpen] = useHomeSidebarPreference(props.userId, "mobileChatOpen");
  const [desktopOpen, setDesktopOpen] = useHomeSidebarPreference(props.userId, "desktopChatOpen");
  const [maximized, setMaximized] = useHomeSidebarPreference(props.userId, "chatMaximized");
  const minimized = !desktopOpen;
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [sendingText, setSendingText] = useState(false);
  const [send, { isLoading: sending }] = useSendHomeChatMessageMutation();
  const inFlight = useRef(false);
  const retry = useRef<{ body: string; id: string } | null>(null);

  async function sendDraft() {
    const body = draft.trim();
    if (inFlight.current || !body || chatMessageLength(draft) > CHAT_MESSAGE_MAX_LENGTH) return;
    inFlight.current = true;
    setSendingText(true);
    setError("");
    try {
      if (retry.current?.body !== body) retry.current = { body, id: crypto.randomUUID() };
      await send({ homeId: props.homeId, clientId: retry.current.id, body }).unwrap();
      retry.current = null;
      setDraft("");
    } catch (failure) {
      setError(sendErrorMessage(failure));
    } finally {
      inFlight.current = false;
      setSendingText(false);
    }
  }

  const voiceRetry = useRef<{ audio: string; id: string } | null>(null);

  async function sendVoice(audio: string) {
    if (inFlight.current) throw new Error("A message is already being sent.");
    inFlight.current = true;
    setError("");
    try {
      if (voiceRetry.current?.audio !== audio) voiceRetry.current = { audio, id: crypto.randomUUID() };
      await send({ homeId: props.homeId, clientId: voiceRetry.current.id, voiceAudio: audio }).unwrap();
      voiceRetry.current = null;
    } catch (failure) {
      throw new Error(sendErrorMessage(failure));
    } finally {
      inFlight.current = false;
    }
  }

  const threadProps = { ...props, draft, setDraft, sending, sendingText, sendError: error, sendDraft, sendVoice };
  const fullSize = maximized && !minimized;
  const SizeIcon = fullSize ? Minimize2 : Maximize2;
  const sizeLabel = fullSize ? "Restore chat size" : "Maximize Home chat";
  const drawerTitle = useRef<HTMLHeadingElement>(null);
  if (desktop) {
    return (
      <section
        aria-label="Home chat"
        data-size={minimized ? "closed" : fullSize ? "maximized" : "regular"}
        className="home-sidebar-card home-chat-panel flex min-h-0 shrink-0 flex-col"
      >
        <header className={cn(
          "flex shrink-0 items-center rounded-t-[inherit]",
          minimized ? "rounded-b-[inherit]" : "border-b border-line pr-2",
        )}>
          <h2 className="min-w-0 flex-1 rounded-[inherit]">
            <Button
              type="button"
              size="none"
              variant="plain"
              className="home-sidebar-disclosure flex min-h-14 w-full items-center gap-2.5 px-3 py-2 text-left text-sm font-semibold focus-visible:-outline-offset-2"
              aria-expanded={!minimized}
              aria-controls="home-chat-desktop-thread"
              onClick={() => setDesktopOpen(!desktopOpen)}
            >
              <HomeChatIcon />
              <span className="flex-1">Home chat</span>
              {minimized ? <ChevronUp className="size-4 text-ink-muted" aria-hidden /> : <Minus className="size-4 text-ink-muted" aria-hidden />}
            </Button>
          </h2>
          {!minimized && (
            <Button type="button" size="icon" variant="ghost"
              title={sizeLabel} aria-label={sizeLabel} onClick={() => setMaximized(!maximized)}>
              <SizeIcon className="size-4" aria-hidden />
            </Button>
          )}
        </header>
        <div id="home-chat-desktop-thread" hidden={minimized} className={cn(!minimized && "flex min-h-0 flex-1 flex-col")}>
          {!minimized && <HomeChatThread {...threadProps} />}
        </div>
      </section>
    );
  }

  return (
    <div className="home-sidebar-card">
      <Sheet open={sidebarExpanded && open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button type="button" variant="plain" size="none" className="home-sidebar-disclosure flex min-h-14 w-full items-center gap-2.5 px-3 py-2 text-left text-sm font-semibold focus-visible:-outline-offset-2">
            <HomeChatIcon />
            <span className="flex-1">Home chat</span>
            <ChevronUp className="size-4 text-ink-muted" aria-hidden />
          </Button>
        </SheetTrigger>
        <SheetContent side="bottom" className={cn("home-chat-sheet gap-0 overflow-hidden rounded-t-2xl p-0", maximized ? "h-[92dvh]" : "h-[min(76dvh,36rem)]")} onOpenAutoFocus={(event) => { event.preventDefault(); drawerTitle.current?.focus(); }}>
          <SheetHeader className="shrink-0 border-b border-line px-4 py-3 pr-16 text-left">
            <div className="flex items-center gap-2">
              <HomeChatIcon />
              <SheetTitle ref={drawerTitle} tabIndex={-1} className="flex-1">Home chat</SheetTitle>
              <SheetClose asChild>
                <Button type="button" size="icon" variant="ghost" aria-label="Minimize Home chat" title="Minimize Home chat">
                  <Minus className="size-4" aria-hidden />
                </Button>
              </SheetClose>
              <Button type="button" size="icon" variant="ghost"
                aria-label={maximized ? "Restore chat size" : "Maximize Home chat"}
                title={maximized ? "Restore chat size" : "Maximize Home chat"}
                onClick={() => setMaximized(!maximized)}>
                {maximized ? <Minimize2 className="size-4" aria-hidden /> : <Maximize2 className="size-4" aria-hidden />}
              </Button>
            </div>
            <SheetDescription className="sr-only">Text chat for the people in your Home.</SheetDescription>
          </SheetHeader>
          {open && <HomeChatThread {...threadProps} />}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function HomeChatIcon() {
  return <span className="home-sidebar-icon" aria-hidden><MessageCircle className="size-4" /></span>;
}

type ChatThreadProps = ChatProps & {
  draft: string;
  setDraft: (draft: string) => void;
  sending: boolean;
  sendingText: boolean;
  sendError: string;
  sendDraft: () => Promise<void>;
  sendVoice: (audio: string) => Promise<void>;
};

function HomeChatThread({ homeId, userId, draft, setDraft, sending, sendingText, sendError, sendDraft, sendVoice }: ChatThreadProps) {
  const query = useHomeChatInfiniteQuery({ homeId, userId }, { pollingInterval: 15_000, refetchOnMountOrArgChange: true });
  const [olderFailed, setOlderFailed] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const scrollAnchor = useRef<{ height: number; top: number } | null>(null);
  const pages = query.currentData?.pages ?? [];
  const latestVisibility = pages[0]?.visibilityKey;
  const messages = [...new Map(pages.filter((page) => page.visibilityKey === latestVisibility)
    .flatMap((page) => page.messages.map((message) => [message.id, message] as const))).values()]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  const firstId = messages[0]?.id;
  const lastId = messages.at(-1)?.id;
  const denied = getHomeErrorCode(query.error) === "NOT_HOME_MEMBER" || Boolean(query.error && "status" in query.error && query.error.status === 403);

  useLayoutEffect(() => {
    const scroller = log.current;
    if (!scroller) return;
    const anchor = scrollAnchor.current;
    if (anchor) {
      scroller.scrollTop = anchor.top + scroller.scrollHeight - anchor.height;
      scrollAnchor.current = null;
    } else if (atBottom.current) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  }, [firstId, lastId, messages.length]);

  async function loadOlder() {
    setOlderFailed(false);
    const scroller = log.current;
    if (scroller) scrollAnchor.current = { height: scroller.scrollHeight, top: scroller.scrollTop };
    try {
      await query.fetchNextPage().unwrap();
    } catch {
      scrollAnchor.current = null;
      setOlderFailed(true);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (denied || sending) return;
    atBottom.current = true;
    await sendDraft();
  }

  if (denied) return <p role="alert" className="p-4 text-sm text-ink-muted">You no longer have access to this Home chat.</p>;

  return (
    <div className="flex min-h-0 flex-1 flex-col rounded-b-[inherit] text-ink">
      <div ref={log} role="log" aria-label="Home chat messages" className="sidebar-scrollbar min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-3 py-3"
        onScroll={(event) => {
          const scroller = event.currentTarget;
          atBottom.current = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 48;
        }}>
        {query.hasNextPage && <Button type="button" size="sm" variant="ghost" disabled={query.isFetching}
          onClick={() => void loadOlder()}>
          {query.isFetchingNextPage ? "Loading..." : olderFailed ? "Retry older messages" : "Load older messages"}
        </Button>}
        {query.isLoading && <p role="status" className="text-sm text-ink-muted">Loading chat...</p>}
        {query.isError && !olderFailed && (
          <Button type="button" size="sm" variant="outline" onClick={() => void query.refetch()}>Retry loading chat</Button>
        )}
        {!query.isLoading && !query.isError && messages.length === 0 && <p className="py-3 text-center text-sm text-ink-muted">No messages yet.</p>}
        {messages.map((message) => (
          <div key={message.id} className={cn("rounded-xl border px-3 py-2", message.sender.id === userId ? "border-brand-ink/20 bg-brand-soft" : "border-transparent bg-surface-muted")}>
            <div className="flex min-w-0 items-center gap-2">
              <span aria-hidden="true" className="shrink-0">
                <UserAvatar user={message.sender} size={24} fallback="initial" />
              </span>
              <span className="min-w-0 flex-1 truncate text-xs font-semibold">{message.sender.id === userId ? "You" : message.sender.displayName}</span>
              {message.sender.id !== userId && message.sender.publicUserId && (
                <GiftButton target={{ source: "home", sourceId: message.id, recipientPublicId: message.sender.publicUserId }}
                  name={message.sender.displayName} compact />
              )}
              <time className="shrink-0 text-[11px] text-ink-muted" dateTime={message.createdAt}>{timeFormat.format(new Date(message.createdAt))}</time>
            </div>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm">{message.voiceAudio ? <VoicePlayer audio={message.voiceAudio} /> : <ChatMessageText body={message.body} />}</p>
            <ChatReactionButton scope="home" chatId={homeId} messageId={message.id} reaction={message.reaction} disabled={denied} ownMessage={message.sender.id === userId} />
          </div>
        ))}
      </div>
      <form onSubmit={(event) => void submit(event)} className="shrink-0 border-t border-line px-3 pt-2.5 [padding-bottom:max(0.75rem,env(safe-area-inset-bottom))]">
        {sendError ? <ChatFeedback key={sendError} message={sendError} />
          : sendingText ? <ChatFeedback key="sending" message="Sending message…" tone="sending" /> : null}
        {chatMessageLength(draft) > CHAT_MESSAGE_MAX_LENGTH && (
          <p role="status" className="mb-2 text-xs text-danger-ink">Messages can be up to {CHAT_MESSAGE_MAX_LENGTH} characters.</p>
        )}
        <div className="rounded-xl border border-line-strong bg-surface-muted focus-within:border-[var(--ring)]">
          <ChatComposerInput
            aria-label="Message your Home"
            placeholder="Message your Home"
            variant="plain"
            sendOnEnter
            value={draft}
            onValueChange={setDraft}
            disabled={sending}
            voice={{
              scopeId: homeId,
              disabled: denied || sending,
              onSend: async (audio) => {
                atBottom.current = true;
                await sendVoice(audio);
              },
            }}
            actions={
              <Button type="submit" size="icon" className="size-11 rounded-xl" disabled={!draft.trim() || sending || chatMessageLength(draft) > CHAT_MESSAGE_MAX_LENGTH} aria-label="Send message">
                <Send className="size-4" aria-hidden />
              </Button>
            }
          />
        </div>
      </form>
    </div>
  );
}
