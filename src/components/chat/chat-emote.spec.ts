import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { history, undo } from "prosemirror-history";
import { EditorState, TextSelection } from "prosemirror-state";
import { describe, expect, it } from "vitest";
import { chatEmoteGroups, chatEmotes } from "@/lib/chat-emotes";
import { chatMessageLength } from "@/lib/chat-message";
import { ChatMessageText } from "./chat-emote";
import { chatDraftContent, chatDraftSchema, limitChatDraftContent } from "./chat-draft";

describe("chat emotes", () => {
  it("offers distinct emotes", () => {
    expect(new Set(chatEmotes.map(({ id }) => id)).size).toBe(chatEmotes.length);
  });

  it("includes the Blob Thumbs Up in Everyday", () => {
    const everyday = chatEmoteGroups.find(({ label }) => label === "Everyday");
    expect(everyday?.emotes).toContainEqual({ id: "blob_thumbs_up", label: "Thumbs Up" });
  });

  it("offers a Unicode Skull in Humor", () => {
    const humor = chatEmoteGroups.find(({ label }) => label === "Humor");
    expect(humor?.emotes).toContainEqual({ id: "skull", label: "Skull", glyph: "💀" });
    const doc = chatDraftSchema.node("doc", null, [chatDraftSchema.node("paragraph", null, chatDraftContent("💀"))]);
    expect(doc.textContent).toBe("💀");
    expect(renderToStaticMarkup(createElement(ChatMessageText, { body: doc.textContent }))).toBe("💀");
  });

  it("renders known emotes inline and leaves other text and Unicode intact", () => {
    const suffix = " :blob_unknown: 🙂";
    const body = "Hi :blob_peek:" + suffix;
    const markup = renderToStaticMarkup(createElement(ChatMessageText, { body }));
    expect(chatMessageLength(body)).toBe("Hi x".length + suffix.length);
    expect(markup).toContain('alt="Peeking"');
    expect(markup).toContain('size-[1.15em]');
    expect(markup).toContain(suffix);
  });

  it("keeps shortcode storage while editing emotes as single inline items", () => {
    const initial = "Hi there\n:blob_unknown:";
    const doc = chatDraftSchema.node("doc", null, [chatDraftSchema.node("paragraph", null, chatDraftContent(initial))]);
    let state = EditorState.create({ doc, selection: TextSelection.create(doc, 4, 9), plugins: [history()] });
    state = state.apply(state.tr.replaceSelectionWith(chatDraftSchema.nodes.emote.create({ id: "blob_peek" })));

    expect(state.doc.textContent).toBe("Hi :blob_peek:\n:blob_unknown:");
    expect(state.doc.nodeAt(4)?.nodeSize).toBe(1);
    expect(state.selection.from).toBe(5);
    expect(undo(state, (transaction) => { state = state.apply(transaction); })).toBe(true);
    expect(state.doc.textContent).toBe(initial);
  });

  it("fits pasted text without splitting an emote or a Unicode character", () => {
    const content = chatDraftContent("Hi :blob_peek:🙂");
    expect(limitChatDraftContent(content, 150)).toBe(content);
    const fitted = limitChatDraftContent(content, 5);
    expect(fitted.textBetween(0, fitted.size)).toBe("Hi :blob_peek:");
  });
});
