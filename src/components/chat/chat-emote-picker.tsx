import { useRef, useState, type ReactElement } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { BLOB_EMOTE_CREDITS_URL, chatEmoteGroups, type ChatEmote } from "@/lib/chat-emotes";
import { ChatEmoteImage } from "./chat-emote";

export function ChatEmotePicker({
  trigger,
  onPick,
  onCloseAutoFocus,
}: {
  trigger: ReactElement;
  onPick: (emote: ChatEmote) => void;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  const [open, setOpen] = useState(false);
  const picked = useRef(false);

  function changeOpen(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) picked.current = false;
  }

  return (
    <DropdownMenu open={open} onOpenChange={changeOpen}>
      <DropdownMenuTrigger
        asChild
        // Opening on pointer-down lets Radix select a tile on the same release.
        onPointerDown={(event) => event.preventDefault()}
        onClick={() => changeOpen(!open)}
      >
        {trigger}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        collisionPadding={8}
        onCloseAutoFocus={onCloseAutoFocus}
        className="max-h-[min(25rem,var(--radix-dropdown-menu-content-available-height))] w-[min(17.75rem,calc(100vw-1rem))] overflow-y-auto p-2"
      >
        {chatEmoteGroups.map(({ label, emotes }) => (
          <div key={label} role="group" aria-label={label}>
            <DropdownMenuLabel className="px-1.5 py-1 text-xs text-ink-muted">{label}</DropdownMenuLabel>
            <div className="grid grid-cols-6 gap-0.5">
              {emotes.map((emote) => (
                <DropdownMenuItem
                  key={emote.id}
                  className="aspect-square min-h-0 cursor-pointer justify-center rounded-md p-0 text-xl"
                  title={emote.label}
                  aria-label={emote.label}
                  onSelect={() => {
                    if (picked.current) return;
                    picked.current = true;
                    onPick(emote);
                  }}
                >
                  {"glyph" in emote
                    ? <span aria-hidden>{emote.glyph}</span>
                    : <ChatEmoteImage emote={emote} decorative />}
                </DropdownMenuItem>
              ))}
            </div>
          </div>
        ))}
        <DropdownMenuItem asChild className="mt-1 text-xs text-ink-muted">
          <a href={BLOB_EMOTE_CREDITS_URL} target="_blank" rel="noreferrer">Artwork credits</a>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
