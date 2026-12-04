import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ThoughtAudienceSelect } from "./thought-audience-select";
import type { ThoughtAudience } from "@/types/domain";

const MAX_LENGTH = 1000;

export function ThoughtComposer({
  body,
  onBodyChange,
  onSubmit,
  posting,
  failed,
}: {
  body: string;
  onBodyChange: (body: string) => void;
  onSubmit: (body: string, audience: ThoughtAudience) => Promise<void>;
  posting: boolean;
  failed: boolean;
}) {
  const [audience, setAudience] = useState<ThoughtAudience>("public");
  const trimmed = body.trim();
  const valid = trimmed.length > 0 && trimmed.length <= MAX_LENGTH;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || posting) {
      return;
    }

    await onSubmit(trimmed, audience);
  }

  return (
    <form onSubmit={(event) => void submit(event)}>
      <Textarea
        value={body}
        onChange={(event) => onBodyChange(event.target.value)}
        maxLength={MAX_LENGTH}
        rows={5}
        disabled={posting}
        placeholder="What’s on your mind?"
        aria-label="Thought text"
        className="resize-y rounded-xl bg-surface-muted p-3 text-base shadow-none"
      />
      <div className="mt-3">
        <ThoughtAudienceSelect value={audience} onChange={setAudience} disabled={posting} />
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-xs tabular-nums text-ink-muted">
          {body.length} / {MAX_LENGTH}
        </span>
        <Button
          type="submit"
          disabled={!valid || posting}
          className="settings-action"
        >
          {posting ? "Posting…" : "Post"}
        </Button>
      </div>
      {failed ? (
        <p className="mt-2 text-sm text-danger-ink" role="alert">
          Couldn’t post your thought. Try again.
        </p>
      ) : null}
    </form>
  );
}
