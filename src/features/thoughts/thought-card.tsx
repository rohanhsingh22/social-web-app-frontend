import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  EyeOff,
  Flag,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Share2,
  Trash2,
} from "lucide-react";
import { HirotoliId } from "@/components/common/hirotoli-id";
import { ProfileAvatar } from "@/components/common/user-profile-menu";
import { ToliBadge } from "@/components/toli/toli-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { formatThoughtTime } from "@/lib/thought-time";
import { cn } from "@/lib/utils";
import { useAuthSession } from "@/features/auth/api";
import {
  useDeleteThoughtMutation,
  useHideThoughtMutation,
  useLikeThoughtMutation,
  useReportThoughtMutation,
  useShareThoughtMutation,
  useUnhideThoughtMutation,
  useUnlikeThoughtMutation,
  useUnshareThoughtMutation,
  useUpdateThoughtMutation,
} from "@/features/thoughts/api";
import type { Thought, ThoughtAudience } from "@/types/domain";
import { Select } from "@/components/ui/select";
import { ThoughtAudienceSelect } from "./thought-audience-select";
import type { ThoughtCardPatch } from "@/features/thoughts/thought-patch";

const REPORT_REASONS = [
  "spam",
  "harassment",
  "hate_or_abuse",
  "sexual_content",
  "fake_profile",
  "underage_safety",
  "other",
] as const;

export function ThoughtCard({
  thought,
  spotlight = false,
  discussion = false,
  onPatch,
}: {
  thought: Thought;
  spotlight?: boolean;
  discussion?: boolean;
  // Lets list owners (feed, profile lists) patch their locally cached copy
  // after a successful mutation. Base-query items self-heal via invalidation.
  onPatch?: (id: string, patch: ThoughtCardPatch) => void;
}) {
  const navigate = useNavigate();
  const authQuery = useAuthSession();
  const isOwn = Boolean(
    authQuery.data?.user?.id &&
    authQuery.data.user.id === thought.author.userId,
  );
  const [like, likeState] = useLikeThoughtMutation();
  const [unlike, unlikeState] = useUnlikeThoughtMutation();
  const [share, shareState] = useShareThoughtMutation();
  const [unshare, unshareState] = useUnshareThoughtMutation();
  const [hide, hideState] = useHideThoughtMutation();
  const [unhide, unhideState] = useUnhideThoughtMutation();
  const [report, reportState] = useReportThoughtMutation();
  const [updateThought, updateState] = useUpdateThoughtMutation();
  const [deleteThought, deleteState] = useDeleteThoughtMutation();
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [details, setDetails] = useState("");
  const [reported, setReported] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editBody, setEditBody] = useState(thought.body);
  const [editAudience, setEditAudience] = useState<ThoughtAudience>(thought.audience ?? "public");
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const busy =
    likeState.isLoading ||
    unlikeState.isLoading ||
    shareState.isLoading ||
    unshareState.isLoading ||
    hideState.isLoading ||
    unhideState.isLoading ||
    reportState.isLoading ||
    updateState.isLoading ||
    deleteState.isLoading;

  async function toggleLike() {
    if (busy) {
      return;
    }

    if (thought.viewer.liked) {
      const result = await unlike(thought.id);
      if (!("error" in result)) {
        onPatch?.(thought.id, { type: "unlike" });
      }
    } else {
      const result = await like(thought.id);
      if (!("error" in result)) {
        onPatch?.(thought.id, { type: "like" });
      }
    }
  }

  async function toggleShare() {
    if (busy) {
      return;
    }

    if (thought.viewer.shared) {
      const result = await unshare(thought.id);
      if (!("error" in result)) {
        onPatch?.(thought.id, { type: "unshare" });
      }
    } else {
      const result = await share(thought.id);
      if (!("error" in result)) {
        onPatch?.(thought.id, { type: "share" });
      }
    }
  }

  async function toggleHidden(hidden: boolean) {
    if (busy) {
      return;
    }

    const result = hidden ? await hide(thought.id) : await unhide(thought.id);
    if (!("error" in result)) {
      onPatch?.(thought.id, hidden ? { type: "hide" } : { type: "unhide" });
    }
  }

  async function submitReport() {
    if (isOwn) {
      return;
    }
    await report({
      id: thought.id,
      reason,
      details: details.trim() ? details.trim() : undefined,
    });
    setReported(true);
    setReporting(false);
  }

  async function saveEdit() {
    const body = editBody.trim();
    if (!body || busy) {
      return;
    }
    const result = await updateThought({ id: thought.id, body, audience: editAudience });
    if ("error" in result) return;
    setEditing(false);
    onPatch?.(thought.id, { type: "edit", body, audience: editAudience });
  }

  function openEditor() {
    setEditBody(thought.body);
    setEditAudience(thought.audience ?? "public");
    setEditing(true);
    setConfirmingDelete(false);
  }

  async function confirmDelete() {
    await deleteThought(thought.id).unwrap();
    setConfirmingDelete(false);
    onPatch?.(thought.id, { type: "delete" });
  }

  function openProfile() {
    if (thought.author.publicUserId) {
      void navigate(`/profile/${thought.author.publicUserId}`);
    }
  }

  if (thought.viewer.hidden) {
    return (
      <article className="rounded-xl border border-line bg-surface px-4 py-3.5">
        <p className="text-sm text-ink-muted">
          You hid this thought.{" "}
          <Button
            variant="plain"
            size="none"
            type="button"
            disabled={busy}
            onClick={() => void toggleHidden(false)}
            className="font-semibold text-brand hover:underline disabled:opacity-50"
          >
            Undo
          </Button>
        </p>
      </article>
    );
  }

  return (
    <article
      className={cn(
        "min-w-0 bg-surface px-4 py-3.5 sm:px-5",
        discussion && "sm:py-5",
        !spotlight && "rounded-xl border border-line",
      )}
    >
      <div className="flex items-center gap-3">
        <ProfileAvatar
          user={thought.author}
          size={40}
          fallback="initial"
          triggerClassName="size-10 max-md:size-11"
        />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2">
            <Button
              variant="plain"
              size="none"
              type="button"
              onClick={openProfile}
              className="max-w-full truncate rounded-sm text-[15px] font-semibold text-ink hover:underline focus-visible:outline-2 focus-visible:outline-brand-ink"
            >
              {thought.author.displayName}
            </Button>
            {thought.author.toli ? (
              <ToliBadge name={thought.author.toli.name} />
            ) : null}
          </p>
          <p className="flex flex-wrap gap-x-2 text-xs text-ink-muted">
            <HirotoliId
              publicUserId={thought.author.publicUserId}
              username={thought.author.username}
            />
            <time
              dateTime={thought.createdAt}
              title={new Date(thought.createdAt).toLocaleString()}
            >
              {formatThoughtTime(thought.createdAt)}
            </time>
            {thought.audience === "connections" && (
              <span className="text-xs text-ink-muted">Connections only</span>
            )}
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={busy}
              aria-label="Thought actions"
              className="size-9 min-h-9 min-w-9 shrink-0 rounded-lg text-ink-muted max-md:size-11 max-md:min-h-11 max-md:min-w-11"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {isOwn ? (
              <>
                <DropdownMenuItem
                  onSelect={openEditor}
                  className="cursor-pointer gap-2"
                >
                  <Pencil className="h-4 w-4" aria-hidden />
                  Edit thought
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    setConfirmingDelete(true);
                    setEditing(false);
                  }}
                  className="cursor-pointer gap-2 text-danger-ink focus:text-danger-ink"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                  Delete thought
                </DropdownMenuItem>
              </>
            ) : (
              <>
                <DropdownMenuItem
                  onSelect={() => void toggleHidden(true)}
                  className="cursor-pointer gap-2"
                >
                  <EyeOff className="h-4 w-4" aria-hidden />
                  Hide thought
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    setReporting(true);
                    setConfirmingDelete(false);
                  }}
                  className="cursor-pointer gap-2"
                >
                  <Flag className="h-4 w-4" aria-hidden />
                  Report thought
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {discussion ? (
        <p className="mt-4 whitespace-pre-wrap wrap-anywhere text-lg leading-relaxed text-ink">
          {thought.body}
        </p>
      ) : (
        <Link
          to={`/thoughts/${thought.id}`}
          className="mt-3 block rounded-sm whitespace-pre-wrap wrap-anywhere text-base leading-relaxed text-ink focus-visible:outline-2 focus-visible:outline-brand-ink"
        >
          {thought.body}
        </Link>
      )}

      {editing ? (
        <div className="mt-3 grid gap-2 rounded-xl bg-surface-muted p-3">
          <Textarea
            value={editBody}
            maxLength={1000}
            rows={3}
            aria-label="Edit thought"
            onChange={(event) => setEditBody(event.target.value)}
          />
          <ThoughtAudienceSelect value={editAudience} onChange={setEditAudience} disabled={busy} />
          {updateState.isError && (
            <p role="alert" className="text-sm text-danger-ink">Couldn't save your thought. Try again.</p>
          )}
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              disabled={busy || !editBody.trim()}
              onClick={() => void saveEdit()}
              className="settings-action"
            >
              {updateState.isLoading ? "Saving..." : "Save"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setEditing(false);
                setEditBody(thought.body);
              }}
              className="settings-action"
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {confirmingDelete ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-danger bg-danger-soft p-3">
          <p className="text-sm font-medium text-danger-ink">
            Delete this thought forever?
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => setConfirmingDelete(false)}
              className="settings-action"
            >
              Keep
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={busy}
              onClick={() => void confirmDelete()}
              className="settings-action"
            >
              {deleteState.isLoading ? "Deleting..." : "Delete"}
            </Button>
          </div>
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-1 border-t border-line pt-1.5">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => void toggleLike()}
          aria-label={thought.viewer.liked ? "Unlike thought" : "Like thought"}
          aria-pressed={thought.viewer.liked}
          className={cn(
            "min-h-9 min-w-11 gap-1.5 rounded-lg max-md:min-h-11 px-2.5 text-ink-muted hover:bg-danger-soft hover:text-danger-ink",
            thought.viewer.liked && "bg-danger-soft text-danger-ink",
          )}
        >
          <Heart
            className={cn(
              "h-[18px] w-[18px]",
              thought.viewer.liked && "fill-current",
            )}
            aria-hidden
          />
          <span className="text-[13px] font-semibold">
            {thought.counts.likes}
          </span>
        </Button>
        {discussion ? (
          <span className="inline-flex min-h-9 items-center gap-1.5 max-md:min-h-11 px-2.5 text-sm text-ink-muted">
            <MessageCircle className="size-[18px]" aria-hidden />
            {thought.counts.comments}
            <span className="sr-only"> replies</span>
          </span>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            asChild
            aria-label={`Open comments, ${thought.counts.comments} replies`}
            className="min-h-9 min-w-11 gap-1.5 rounded-lg max-md:min-h-11 px-2.5 text-ink-muted hover:bg-brand-soft hover:text-brand-ink"
          >
            <Link to={`/thoughts/${thought.id}`}>
              <MessageCircle className="h-[18px] w-[18px]" aria-hidden />
              <span className="text-[13px] font-semibold">
                {thought.counts.comments}
              </span>
            </Link>
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => void toggleShare()}
          aria-label={
            thought.viewer.shared ? "Unshare thought" : "Share thought"
          }
          aria-pressed={thought.viewer.shared}
          className={cn(
            "min-h-9 min-w-11 gap-1.5 rounded-lg max-md:min-h-11 px-2.5 text-ink-muted hover:bg-success-soft hover:text-success-ink",
            thought.viewer.shared && "bg-success-soft text-success-ink",
          )}
        >
          <Share2
            className={cn(
              "h-[18px] w-[18px]",
              thought.viewer.shared && "fill-current",
            )}
            aria-hidden
          />
          <span className="text-[13px] font-semibold">
            {thought.counts.shares}
          </span>
        </Button>
      </div>

      {reporting && !reported ? (
        <div className="mt-3 grid gap-2 rounded-xl bg-surface-muted p-3">
          <div className="flex items-center gap-2">
            <Select
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              containerClassName="flex-1"
              aria-label="Report reason"
            >
              {REPORT_REASONS.map((option) => (
                <option key={option} value={option}>
                  {option.replaceAll("_", " ")}
                </option>
              ))}
            </Select>
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => void submitReport()}
              className="settings-action"
            >
              Report
            </Button>
          </div>
          <Textarea
            value={details}
            maxLength={500}
            rows={2}
            placeholder="Details (optional)"
            onChange={(event) => setDetails(event.target.value)}
          />
        </div>
      ) : null}
      {reported ? (
        <p className="mt-2 text-xs text-ink-muted">
          Thanks — our moderators will review this thought.
        </p>
      ) : null}
    </article>
  );
}
