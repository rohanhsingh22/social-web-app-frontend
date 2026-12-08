import type { ReactNode } from "react";
import { BLOB_EMOTE_ASSET_ROOT, chatEmotePattern, findChatEmote, type ChatEmote } from "@/lib/chat-emotes";

export const CHAT_EMOTE_IMAGE_CLASS = "inline-block size-[1.15em] max-w-none shrink-0 align-[-0.19em] object-contain";

export function ChatEmoteImage({ emote, decorative = false }: { emote: ChatEmote; decorative?: boolean }) {
  return (
    <img
      src={`${BLOB_EMOTE_ASSET_ROOT}${emote.id}.png`}
      alt={decorative ? "" : emote.label}
      className={CHAT_EMOTE_IMAGE_CLASS}
      draggable={false}
    />
  );
}

export function ChatMessageText({ body }: { body: string }) {
  const parts: ReactNode[] = [];
  let start = 0;
  for (const match of body.matchAll(chatEmotePattern)) {
    const emote = findChatEmote(match[1]);
    if (!emote) continue;
    parts.push(body.slice(start, match.index), <ChatEmoteImage key={match.index} emote={emote} />);
    start = match.index + match[0].length;
  }
  parts.push(body.slice(start));
  return parts;
}
