export const BLOB_EMOTE_ASSET_ROOT = `${import.meta.env.BASE_URL}third-party/blob-emoji/`;
export const BLOB_EMOTE_CREDITS_URL = `${BLOB_EMOTE_ASSET_ROOT}NOTICE.txt`;
export const BLOB_EMOTE_LICENSE_URL = `${BLOB_EMOTE_ASSET_ROOT}LICENSE.txt`;
export const thumbsUpEmote = { id: "blob_thumbs_up", label: "Thumbs Up" } as const;

export const chatEmoteGroups = [
  { label: "Humor", emotes: [
    { id: "blob_laugh", label: "Crack-up" },
    { id: "blob_dead", label: "I’m dead" },
    { id: "skull", label: "Skull", glyph: "💀" },
    { id: "blob_tease", label: "Teasing" },
    { id: "blob_awkward", label: "Awkward" },
    { id: "blob_mischief", label: "Mischief" },
    { id: "blob_popcorn", label: "Popcorn" },
  ] },
  { label: "Support", emotes: [
    { id: "blob_aww", label: "Aww" },
    { id: "blob_hug", label: "Hug" },
    { id: "blob_comfort", label: "Comfort" },
    { id: "blob_cheer", label: "You got this" },
    { id: "blob_thanks", label: "Thanks" },
    { id: "blob_proud", label: "Proud of you" },
  ] },
  { label: "Curiosity", emotes: [
    { id: "blob_peek", label: "Peeking" },
    { id: "blob_wait", label: "Wait, what?" },
    { id: "blob_think", label: "Thinking" },
    { id: "blob_shock", label: "Shocked" },
    { id: "blob_squint", label: "Suspicious" },
    { id: "blob_mind_blown", label: "Mind blown" },
  ] },
  { label: "Disagreement", emotes: [
    { id: "blob_side_eye", label: "Side-eye" },
    { id: "blob_facepalm", label: "Facepalm" },
    { id: "blob_no", label: "No" },
    { id: "blob_annoyed", label: "Annoyed" },
    { id: "blob_angry", label: "Angry" },
    { id: "blob_panic", label: "Panic" },
  ] },
  { label: "Everyday", emotes: [
    { id: "blob_hey", label: "Hey" },
    thumbsUpEmote,
    { id: "blob_got_it", label: "Got it" },
    { id: "blob_respect", label: "Respect" },
    { id: "blob_brb", label: "Be right back" },
  ] },
  { label: "Celebration", emotes: [
    { id: "blob_lets_go", label: "Let’s go" },
    { id: "blob_victory", label: "Victory" },
    { id: "blob_well_played", label: "Well played" },
    { id: "blob_relief", label: "Phew" },
  ] },
] as const;

export type ChatEmote = (typeof chatEmoteGroups)[number]["emotes"][number];
type BlobChatEmote = Exclude<ChatEmote, { glyph: string }>;
export type ChatEmoteId = BlobChatEmote["id"];
export const chatEmotes = chatEmoteGroups.flatMap<ChatEmote>(({ emotes }) => emotes);
const emotesById = new Map<string, BlobChatEmote>(
  chatEmotes.filter((emote): emote is BlobChatEmote => !("glyph" in emote)).map((emote) => [emote.id, emote]),
);

export const chatEmotePattern = /:(blob_[a-z_]{1,20}):/g;

export function findChatEmote(id: string) {
  return emotesById.get(id);
}
