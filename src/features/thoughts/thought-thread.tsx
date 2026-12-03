import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, MessageCircle } from "lucide-react";
import {
  SectionPage,
  SectionScrollRegion,
} from "@/components/layout/section-page";
import { useAuthSession } from "@/features/auth/api";
import {
  useCreateThoughtCommentMutation,
  useLazyThoughtCommentsQuery,
  useThought,
  useThoughtCommentsQuery,
} from "@/features/thoughts/api";
import { ThoughtCard } from "@/features/thoughts/thought-card";
import { ThoughtsSignIn } from "@/features/thoughts/thoughts-sign-in";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ProfileAvatar } from "@/components/common/user-profile-menu";
import { ToliBadge } from "@/components/toli/toli-badge";
import { formatThoughtTime } from "@/lib/thought-time";
import { skipToken } from "@reduxjs/toolkit/query";
import type { ThoughtComment } from "@/types/domain";

const MAX_LENGTH = 500;

export function ThoughtThread() {
  const { id } = useParams<{ id: string }>();
  const authQuery = useAuthSession();
  const isLoggedIn = Boolean(authQuery.data);
  const thoughtQuery = useThought(id, isLoggedIn);
  const commentsQuery = useThoughtCommentsQuery(
    id && isLoggedIn ? { id, cursor: null } : skipToken,
  );
  const [createComment, createState] = useCreateThoughtCommentMutation();
  const [loadMore, loadMoreState] = useLazyThoughtCommentsQuery();
  const [body, setBody] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const [extra, setExtra] = useState<{
    comments: ThoughtComment[];
    cursor: string | null;
  } | null>(null);

  useEffect(() => {
    setExtra(null);
    scrollRef.current?.scrollTo({ top: 0 });
    if (!window.matchMedia("(min-width: 64rem)").matches) {
      window.scrollTo({ top: 0 });
    }
  }, [id]);

  if (!isLoggedIn) {
    return <ThoughtsSignIn loading={authQuery.isLoading} />;
  }

  const thought = thoughtQuery.currentData;
  const thoughtLoading =
    thoughtQuery.isLoading || (thoughtQuery.isFetching && !thought);
  const thoughtError = thoughtQuery.error;
  const canRetryThought =
    thoughtError &&
    (!("status" in thoughtError) ||
      ![401, 403, 404, 410].some((status) => status === thoughtError.status));
  const trimmed = body.trim();
  const valid = trimmed.length > 0 && trimmed.length <= MAX_LENGTH;
  const initialComments = commentsQuery.currentData?.comments ?? [];
  const nextCursor = extra
    ? extra.cursor
    : (commentsQuery.currentData?.pageInfo.nextCursor ?? null);
  const visibleComments = [...(extra?.comments ?? []), ...initialComments];

  async function handleLoadMore() {
    if (!id || !nextCursor || loadMoreState.isFetching) {
      return;
    }
    const result = await loadMore({ id, cursor: nextCursor });
    if (!result.data || result.error) return;
    const page = result.data;
    setExtra((current) => {
      const known = new Set([
        ...(current?.comments ?? []).map((item) => item.id),
        ...initialComments.map((item) => item.id),
      ]);
      const fresh = page.comments.filter((item) => !known.has(item.id));
      return {
        comments: [...fresh, ...(current?.comments ?? [])],
        cursor: page.pageInfo.nextCursor,
      };
    });
  }

  async function submitComment() {
    if (!id || !valid || createState.isLoading) {
      return;
    }

    const result = await createComment({ id, body: trimmed });
    if ("data" in result) setBody("");
  }

  return (
    <SectionPage
      title="Discussion"
      titleId="thought-discussion-title"
      action={
        <Button asChild variant="outline" className="settings-action">
          <Link to="/thoughts">
            <ArrowLeft className="size-4" aria-hidden /> Back to Thoughts
          </Link>
        </Button>
      }
    >
      <div className="mx-auto w-full max-w-3xl lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
        <SectionScrollRegion
          ref={scrollRef}
          labelledBy="thought-discussion-title"
        >
          <div className="grid gap-3">
            {thoughtLoading ? (
              <Skeleton className="h-40 w-full rounded-xl" />
            ) : null}
            {thoughtQuery.isError || (!thoughtLoading && !thought) ? (
              <div
                className="rounded-xl border border-line bg-surface p-5"
                role="alert"
              >
                <p className="text-sm text-ink-muted">
                  {canRetryThought
                    ? "Couldn’t load this thought."
                    : "This thought is unavailable."}
                </p>
                {canRetryThought ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="settings-action mt-3"
                    onClick={() => void thoughtQuery.refetch()}
                  >
                    Try again
                  </Button>
                ) : null}
              </div>
            ) : null}
            {thought ? (
              <ThoughtCard key={thought.id} thought={thought} discussion />
            ) : null}
          </div>

          {thought ? (
            <section aria-labelledby="thought-replies" className="mt-6">
              <h2
                id="thought-replies"
                className="mb-3 text-lg font-semibold tracking-tight"
              >
                Replies
              </h2>
              <form
                className="rounded-xl border border-line bg-surface p-4 sm:p-5"
                onSubmit={(event) => {
                  event.preventDefault();
                  void submitComment();
                }}
              >
                <label
                  htmlFor="thought-reply"
                  className="mb-2 block text-sm font-semibold text-ink"
                >
                  Add a reply
                </label>
                <Textarea
                  id="thought-reply"
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  maxLength={MAX_LENGTH}
                  rows={3}
                  disabled={createState.isLoading}
                  placeholder="Write a reply…"
                  className="resize-y rounded-xl bg-surface-muted p-3 text-base"
                />
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-xs tabular-nums text-ink-muted">
                    {body.length} / {MAX_LENGTH}
                  </span>
                  <Button
                    type="submit"
                    className="settings-action"
                    disabled={!valid || createState.isLoading}
                  >
                    {createState.isLoading ? "Posting…" : "Post reply"}
                  </Button>
                </div>
                {createState.isError ? (
                  <p className="mt-2 text-sm text-danger-ink" role="alert">
                    Couldn’t post your reply. Try again.
                  </p>
                ) : null}
              </form>

              <div className="mt-4 overflow-hidden rounded-xl border border-line bg-surface">
                {commentsQuery.isLoading ? (
                  <div className="grid gap-3 p-4" role="status">
                    <span className="sr-only">Loading replies</span>
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-4 w-2/3" />
                  </div>
                ) : null}
                {commentsQuery.isError ? (
                  <div className="p-4" role="alert">
                    <p className="text-sm text-ink-muted">
                      Couldn’t load replies.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      className="settings-action mt-2"
                      onClick={() => void commentsQuery.refetch()}
                    >
                      Try again
                    </Button>
                  </div>
                ) : null}
                {visibleComments.map((comment) => (
                  <article
                    key={comment.id}
                    className="flex gap-3 border-b border-line p-4 last:border-b-0 sm:p-5"
                  >
                    <ProfileAvatar
                      user={comment.author}
                      size={36}
                      fallback="initial"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="wrap-anywhere font-semibold text-ink">
                          {comment.author.displayName}
                        </span>
                        {comment.author.toli ? (
                          <ToliBadge name={comment.author.toli.name} />
                        ) : null}{" "}
                        <time
                          dateTime={comment.createdAt}
                          title={new Date(comment.createdAt).toLocaleString()}
                          className="text-xs text-ink-muted"
                        >
                          {formatThoughtTime(comment.createdAt)}
                        </time>
                      </p>
                      <p className="mt-1 whitespace-pre-wrap wrap-anywhere text-[15px] leading-relaxed text-ink">
                        {comment.body}
                      </p>
                    </div>
                  </article>
                ))}
                {commentsQuery.currentData && visibleComments.length === 0 ? (
                  <div className="flex items-center gap-3 p-4 text-sm text-ink-muted sm:p-5">
                    <MessageCircle
                      className="size-5 shrink-0 text-brand-ink"
                      aria-hidden
                    />
                    Be the first to reply.
                  </div>
                ) : null}
                {nextCursor ? (
                  <div className="flex flex-wrap items-center justify-center gap-2 px-4 py-2">
                    {loadMoreState.isError ? (
                      <p className="text-sm text-ink-muted" role="alert">
                        Couldn’t load older replies.
                      </p>
                    ) : null}
                    <Button
                      type="button"
                      variant="ghost"
                      className="settings-action"
                      disabled={loadMoreState.isFetching}
                      onClick={() => void handleLoadMore()}
                    >
                      {loadMoreState.isFetching
                        ? "Loading…"
                        : "Load older replies"}
                    </Button>
                  </div>
                ) : null}
              </div>
            </section>
          ) : null}
        </SectionScrollRegion>
      </div>
    </SectionPage>
  );
}
