import type { DirectMessage } from "@/types/domain";

// Recipient-wide socket events and send acknowledgements can arrive after a
// user has switched threads. Never add them to another conversation.
export function appendDmLiveMessage(
  conversationId: string | undefined,
  messages: DirectMessage[],
  incoming: DirectMessage,
): DirectMessage[] {
  if (!conversationId || incoming.conversationId !== conversationId || messages.some(({ id }) => id === incoming.id)) {
    return messages;
  }
  return [...messages, incoming];
}
