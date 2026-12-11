import { useRef, useState, type ReactNode } from "react";
import { Flag } from "lucide-react";
import { ChatEmoteImage } from "@/components/chat/chat-emote";
import { ChatFeedback } from "@/components/chat/chat-feedback";
import { Button } from "@/components/ui/button";
import { thumbsUpEmote } from "@/lib/chat-emotes";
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
    if (!setReaction || !reactions || updating.current || (own && !reacted)) return;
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

  return (
    <>
      <div className="channel-message-content" data-own={own || undefined}>
        <div className="channel-message-text">
          {children}
          {count > 0 && (
            <span className="channel-message-count" data-reacted={reacted || undefined} title={label}>
              <span className="sr-only">{label}</span>
              <span aria-hidden>{count.toLocaleString()}</span>
            </span>
          )}
        </div>
        {((setReaction && (!own || reacted)) || onReport) && (
          <div className="channel-message-actions" role="group" aria-label="Message actions">
            {setReaction && (!own || reacted) && (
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
      {error && <ChatFeedback key={error} message={error} tone={error.startsWith("Too many") ? "warning" : "error"} />}
    </>
  );
}
