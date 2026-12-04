import type { Channel } from "@/types/domain";

export function broadcastPath(channel: Channel) {
  return channel.isDefault && channel.type !== "toli"
    ? "/"
    : `/channels/${channel.slug}`;
}
