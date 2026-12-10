import type { Notification } from "@/types/domain";

export function notificationDestination(notification: Notification): string | null {
  const { conversationId, channelSlug } = notification.metadata ?? {};
  const conversation = typeof conversationId === "string" && conversationId
    ? `/connections/${encodeURIComponent(conversationId)}`
    : null;
  switch (notification.type) {
    case "new_dm": return conversation ?? "/messages";
    case "gift_received": return conversation ?? "/profile?section=gifts";
    case "channel_mention": return typeof channelSlug === "string" && channelSlug
      ? `/channels/${encodeURIComponent(channelSlug)}` : null;
    case "connection_request": return "/connections";
    case "connection_accepted": return "/connections?section=connections";
    default: return null;
  }
}
