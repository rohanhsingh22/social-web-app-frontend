import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ChatEmoteImage } from "@/components/chat/chat-emote";
import { ChatFeedback } from "@/components/chat/chat-feedback";
import { thumbsUpEmote } from "@/lib/chat-emotes";
import { baseApi } from "@/rtk/base-api";
import type { ChatReaction } from "@/types/domain";

type ReactionInput = {
  scope: "dm" | "home";
  chatId: string;
  messageId: string;
  reacted: boolean;
};

const { useSetPrivateChatReactionMutation } = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    setPrivateChatReaction: builder.mutation<ChatReaction, ReactionInput>({
      query: ({ scope, chatId, messageId, reacted }) => ({
        url: scope === "dm"
          ? `/dm/conversations/${encodeURIComponent(chatId)}/messages/${encodeURIComponent(messageId)}/reaction`
          : `/home/${encodeURIComponent(chatId)}/chat/${encodeURIComponent(messageId)}/reaction`,
        method: "PATCH",
        body: { reacted },
      }),
      transformResponse: (response: { data: { reaction: ChatReaction } }) => response.data.reaction,
      invalidatesTags: (_result, error, { scope, chatId }) => error ? [] : [
        { type: scope === "dm" ? "DmMessages" : "HomeChat", id: chatId },
      ],
    }),
  }),
});

const emptyReaction: ChatReaction = { count: 0, reacted: false };

export function ChatReactionButton({ scope, chatId, messageId, reaction = emptyReaction, disabled, ownMessage = false }: {
  scope: ReactionInput["scope"];
  chatId: string;
  messageId: string;
  reaction?: ChatReaction;
  disabled?: boolean;
  ownMessage?: boolean;
}) {
  const [setReaction, { isLoading }] = useSetPrivateChatReactionMutation();
  const [local, setLocal] = useState<{ previous: ChatReaction; current: ChatReaction }>();
  const [error, setError] = useState("");
  const lock = useRef(false);
  const displayed = local?.previous === reaction ? local.current : reaction;

  async function toggle() {
    if (lock.current || disabled || (ownMessage && !displayed.reacted)) return;
    lock.current = true;
    setError("");
    try {
      const current = await setReaction({ scope, chatId, messageId, reacted: !displayed.reacted }).unwrap();
      setLocal({ previous: reaction, current });
    } catch {
      setError("Could not update your reaction.");
    } finally {
      lock.current = false;
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="none"
        className="min-h-7 min-w-7 rounded-md px-1 text-xs text-current aria-pressed:bg-brand-soft aria-pressed:text-brand-ink"
        aria-pressed={displayed.reacted}
        aria-label={`Thumbs up, ${displayed.count} reactions`}
        title={displayed.reacted ? "Remove thumbs up" : "Add thumbs up"}
        disabled={disabled || isLoading || (ownMessage && !displayed.reacted)}
        onClick={() => void toggle()}
      >
        <ChatEmoteImage emote={thumbsUpEmote} decorative />
        {displayed.count > 0 && <span aria-hidden>{displayed.count}</span>}
      </Button>
      {error && <ChatFeedback key={error} message={error} />}
    </>
  );
}
