import { chatEmotePattern, findChatEmote } from "./chat-emotes";

export const CHAT_MESSAGE_MAX_LENGTH = 150;
export const CHAT_MESSAGE_MAX_RAW_LENGTH = CHAT_MESSAGE_MAX_LENGTH * 27;

export function chatMessageLength(body: string) {
  return body.replace(chatEmotePattern, (text, id: string) => findChatEmote(id) ? " " : text).length;
}
