import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ChannelMessageBody } from "./channel-message-body";

describe("channel message reactions", () => {
  it("shows direct Thumbs Up and Report actions and a persistent reaction count", () => {
    const markup = renderToStaticMarkup(createElement(ChannelMessageBody, {
      messageId: "message-id",
      reactions: [
        { emoji: "heart", count: 5, reacted: false },
        { emoji: "blob_thumbs_up", count: 2, reacted: true },
      ],
      setReaction: vi.fn(),
      onReport: vi.fn(),
    }, "A channel message"));

    expect(markup.match(/<button\b/g)).toHaveLength(2);
    expect(markup).toContain('aria-label="Thumbs Up, 2 reactions"');
    expect(markup).toContain('aria-pressed="true"');
    expect(markup).toContain('aria-label="Report message"');
    expect(markup).toContain('>Thumbs Up, 2 reactions</span>');
    expect(markup).not.toContain("aria-haspopup");
    expect(markup).not.toContain("Heart");
  });

  it("shows just the number, with an accessible label, to readers without actions", () => {
    const markup = renderToStaticMarkup(createElement(ChannelMessageBody, {
      messageId: "message-id",
      reactions: [{ emoji: "blob_thumbs_up", count: 1, reacted: false }],
    }, "A channel message"));

    expect(markup).toContain("Thumbs Up, 1 reaction");
    expect(markup).toContain('<span aria-hidden="true">1</span>');
    expect(markup).not.toContain("<img");
    expect(markup).not.toContain("<button");
  });
});
