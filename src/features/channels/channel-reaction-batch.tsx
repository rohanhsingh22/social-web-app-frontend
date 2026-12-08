import type { ReactNode } from "react";
import { useChannelReactionsQuery } from "@/rtk/channels/channels-api";
import type { ChannelMessage, ChannelReaction } from "@/types/domain";
import type { SetChannelReaction } from "./use-channel-socket";

const BATCH_SIZE = 50;

type ReactionListProps = {
  channelId: string;
  viewerId?: string;
  messages: ChannelMessage[];
  setReaction?: SetChannelReaction;
  renderMessage: (
    message: ChannelMessage,
    index: number,
    reactions: ChannelReaction[] | undefined,
    setReaction?: SetChannelReaction,
  ) => ReactNode;
};

export function ChannelReactionList({ messages, renderMessage, ...scope }: ReactionListProps) {
  return Array.from({ length: Math.ceil(messages.length / BATCH_SIZE) }, (_, index) => {
    const start = index * BATCH_SIZE;
    const batch = messages.slice(start, start + BATCH_SIZE);
    return (
      <ChannelReactionBatch
        key={`${scope.viewerId ?? "guest"}:${batch[0].id}`}
        {...scope}
        messages={batch}
        renderMessage={(message, offset, reactions, update) =>
          renderMessage(message, start + offset, reactions, update)}
      />
    );
  });
}

function ChannelReactionBatch({
  channelId,
  viewerId,
  messages,
  setReaction,
  renderMessage,
}: ReactionListProps) {
  const query = useChannelReactionsQuery({ channelId, viewerId, messageIds: messages.map(({ id }) => id) });
  const summaries = query.isError ? undefined : query.data;
  const updateReaction: SetChannelReaction = async (...args) => {
    if (!setReaction) return { ok: false, code: "REACTION_FAILED" };
    const result = await setReaction(...args);
    await query.refetch();
    return result;
  };

  return messages.map((message, index) => renderMessage(
    message,
    index,
    summaries ? summaries[message.id] ?? [] : undefined,
    setReaction ? updateReaction : undefined,
  ));
}
