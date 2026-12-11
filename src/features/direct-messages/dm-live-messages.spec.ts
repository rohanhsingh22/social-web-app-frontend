import { describe, expect, it } from "vitest";
import type { DirectMessage } from "@/types/domain";
import { appendDmLiveMessage } from "./dm-live-messages";

const message = (id: string, conversationId: string) => ({ id, conversationId }) as DirectMessage;

describe("direct message live updates", () => {
  it("adds a sent acknowledgement to the active conversation", () => {
    const sent = message("sent", "conversation-2");
    expect(appendDmLiveMessage("conversation-2", [], sent)).toEqual([sent]);
  });

  it("ignores recipient-wide messages and late acknowledgements from other conversations", () => {
    const messages = [message("existing", "conversation-2")];
    expect(appendDmLiveMessage("conversation-2", messages, message("incoming", "conversation-1"))).toBe(messages);
    expect(appendDmLiveMessage(undefined, messages, message("late", "conversation-2"))).toBe(messages);
  });

  it("deduplicates the room broadcast and the acknowledgement in either order", () => {
    const sent = message("same-id", "conversation-2");
    const messages = appendDmLiveMessage("conversation-2", [], sent);
    expect(appendDmLiveMessage("conversation-2", messages, { ...sent })).toBe(messages);
  });
});
