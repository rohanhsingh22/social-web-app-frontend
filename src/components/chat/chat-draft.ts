import { Fragment, Schema, type Node } from "prosemirror-model";
import { BLOB_EMOTE_ASSET_ROOT, chatEmotePattern, findChatEmote } from "@/lib/chat-emotes";
import { CHAT_EMOTE_IMAGE_CLASS } from "./chat-emote";

export const chatDraftSchema = new Schema({
  nodes: {
    doc: { content: "paragraph" },
    paragraph: { content: "inline*", whitespace: "pre", parseDOM: [{ tag: "p" }], toDOM: () => ["p", 0] },
    text: { group: "inline" },
    emote: {
      inline: true,
      group: "inline",
      selectable: false,
      attrs: { id: {} },
      leafText: (node) => `:${node.attrs.id}:`,
      toDOM(node) {
        const emote = findChatEmote(node.attrs.id);
        return ["img", {
          "data-chat-emote": emote?.id,
          src: emote ? `${BLOB_EMOTE_ASSET_ROOT}${emote.id}.png` : undefined,
          alt: emote?.label,
          class: CHAT_EMOTE_IMAGE_CLASS,
          draggable: "false",
        }];
      },
      parseDOM: [{
        tag: "img[data-chat-emote]",
        getAttrs(element) {
          const id = element.getAttribute("data-chat-emote");
          return id && findChatEmote(id) ? { id } : false;
        },
      }],
    },
  },
});

export function chatDraftContent(value: string) {
  const nodes: Node[] = [];
  let start = 0;
  for (const match of value.matchAll(chatEmotePattern)) {
    const emote = findChatEmote(match[1]);
    if (!emote || match.index === undefined) continue;
    if (match.index > start) nodes.push(chatDraftSchema.text(value.slice(start, match.index)));
    nodes.push(chatDraftSchema.nodes.emote.create({ id: emote.id }));
    start = match.index + match[0].length;
  }
  if (start < value.length) nodes.push(chatDraftSchema.text(value.slice(start)));
  return Fragment.fromArray(nodes);
}

export function limitChatDraftContent(content: Fragment, available: number) {
  if (available <= 0) return Fragment.empty;
  if (content.size <= available) return content;

  // Keep the UTF-16 budget without cutting a Unicode character in half.
  const boundary = content.textBetween(available - 1, available + 1, "", "\uFFFC");
  const cut = /^[\uD800-\uDBFF][\uDC00-\uDFFF]$/.test(boundary) ? available - 1 : available;
  return content.cut(0, cut);
}
