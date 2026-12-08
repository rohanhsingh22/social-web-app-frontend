import { useRef, useState, type ReactNode } from "react";
import { Flag } from "lucide-react";
import { ChatEmoteImage } from "@/components/chat/chat-emote";
import { Button } from "@/components/ui/button";
import { thumbsUpEmote } from "@/lib/chat-emotes";
import { cn } from "@/lib/utils";
import type { ChannelReaction } from "@/types/domain";
import type { SetChannelReaction } from "./use-channel-socket";

export function ChannelMessageBody({ messageId, reactions, setReaction, onReport, own, children }: {
  messageId: string;
  reactions?: ChannelReaction[];
  setReaction?: SetChannelReaction;
  onReport?: (trigger: HTMLButtonElement) => void;
  own?: boolean;
  children?: ReactNode;
}) {
  const updating = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const reaction = reactions?.find(({ emoji }) => emoji === thumbsUpEmote.id);
  const count = reaction?.count ?? 0;
  const reacted = reaction?.reacted ?? false;

  async function toggleReaction() {
    if (!setReaction || !reactions || updating.current) return;
    updating.current = true;
    setPending(true);
    setError("");
    try {
      const result = await setReaction(messageId, thumbsUpEmote.id, !reacted);
      if (!result.ok) {
        setError(result.code === "RATE_LIMITED"
          ? "Too many reactions. Try again shortly."
          : "Couldn’t update your reaction. Try again.");
      }
    } catch {
      setError("Couldn’t update your reaction. Try again.");
    } finally {
      updating.current = false;
      setPending(false);
    }
  }

  const label = `Thumbs Up, ${count} ${count === 1 ? "reaction" : "reactions"}`;
  const countClass = cn(
    "mt-1 inline-flex w-fit items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-xs tabular-nums text-ink-muted",
    reacted && "border-brand bg-brand-soft text-brand-ink",
  );

  return (
    <>
      <div className="channel-message-content" data-own={own || undefined}>
        <div className="channel-message-text">
          {children}
          {count > 0 && (
            <span className={countClass}>
              <span className="sr-only">{label}</span>
              <ChatEmoteImage emote={thumbsUpEmote} decorative />
              <span aria-hidden>{count.toLocaleString()}</span>
            </span>
          )}
        </div>
        {(setReaction || onReport) && (
          <div className="channel-message-actions" role="group" aria-label="Message actions">
            {setReaction && (
              <Button
                type="button"
                variant="ghost"
                size="none"
                className="channel-message-action aria-pressed:bg-brand-soft"
                aria-label={label}
                aria-pressed={reacted}
                aria-disabled={!reactions || pending}
                title={reacted ? "Remove Thumbs Up" : "Add Thumbs Up"}
                onClick={() => void toggleReaction()}
              >
                <ChatEmoteImage emote={thumbsUpEmote} decorative />
              </Button>
            )}
            {onReport && (
              <Button
                type="button"
                variant="ghost"
                size="none"
                className="channel-message-action hover:text-danger-ink"
                aria-label="Report message"
                title="Report message"
                onClick={(event) => onReport(event.currentTarget)}
              >
                <Flag className="size-4" aria-hidden />
              </Button>
            )}
          </div>
        )}
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-danger-ink">{error}</p>}
    </>
  );
}
