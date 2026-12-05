import { useEffect, useRef, useState } from "react";
import { skipToken } from "@reduxjs/toolkit/query";
import {
  useLazyMyThoughtsQuery,
  useLazyThoughtsByUserQuery,
  useMyThoughtsQuery,
  useThoughtsByUserQuery,
} from "@/features/thoughts/api";
import { ThoughtCard } from "@/features/thoughts/thought-card";
import {
  applyThoughtPatch,
  type ThoughtCardPatch,
} from "@/features/thoughts/thought-patch";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SettingsPanel } from "@/features/settings/settings-panel";
import { useUpdateMyProfileMutation } from "@/rtk/profile/profile-api";
import type { PageInfo, Thought } from "@/types/domain";

type UserThoughtsProps = {
  publicUserId?: string;
  pinnedThoughtId?: string;
  isOwn: boolean;
};

export function UserThoughts({ publicUserId, isOwn, pinnedThoughtId }: UserThoughtsProps) {
  const [setPinned, pin] = useUpdateMyProfileMutation();
  const [older, setOlder] = useState<Thought[]>([]);
  const [olderPage, setOlderPage] = useState<PageInfo>();
  const resetKey = isOwn ? "mine" : (publicUserId ?? "unknown");

  const mineQuery = useMyThoughtsQuery({ cursor: null }, { skip: !isOwn });
  const byUserQuery = useThoughtsByUserQuery(
    !isOwn && publicUserId ? { publicUserId, cursor: null } : skipToken,
  );
  const [loadMine, mineMore] = useLazyMyThoughtsQuery();
  const [loadByUser, byUserMore] = useLazyThoughtsByUserQuery();

  useEffect(() => {
    setOlder([]);
    setOlderPage(undefined);
  }, [resetKey]);

  // Guards lazy responses that land after the viewed user changed.
  const resetRef = useRef(resetKey);
  resetRef.current = resetKey;

  const active = isOwn ? mineQuery : byUserQuery;
  const loadingMore = mineMore.isFetching || byUserMore.isFetching;
  const initial = active.data?.thoughts ?? [];
  const known = new Set(initial.map((thought) => thought.id));
  const items = [
    ...initial,
    ...older.filter((thought) => !known.has(thought.id)),
  ];
  const pageInfo = olderPage ?? active.data?.pageInfo;

  function patchOlder(id: string, patch: ThoughtCardPatch) {
    if (patch.type === "delete") {
      setOlder((current) => current.filter((thought) => thought.id !== id));
      return;
    }
    setOlder((current) =>
      current.map((thought) =>
        thought.id === id ? applyThoughtPatch(thought, patch) : thought,
      ),
    );
  }

  async function loadMore() {
    const cursor = pageInfo?.nextCursor;

    if (!cursor || loadingMore) {
      return;
    }

    const requestKey = resetRef.current;
    const page = isOwn
      ? await loadMine({ cursor }).unwrap()
      : await loadByUser({
          publicUserId: publicUserId ?? "",
          cursor,
        }).unwrap();

    // Drop responses that arrived after the viewed user changed.
    if (resetRef.current !== requestKey) {
      return;
    }

    setOlderPage(page.pageInfo);
    setOlder((current) => {
      const ids = new Set([
        ...current.map((thought) => thought.id),
        ...initial.map((thought) => thought.id),
      ]);
      return [
        ...current,
        ...page.thoughts.filter((thought) => !ids.has(thought.id)),
      ];
    });
  }

  if (!isOwn && !publicUserId) {
    return null;
  }

  return (
    <SettingsPanel title={isOwn ? "Your posts" : "Posts"}>
      <div className="grid gap-3 p-4">
        {active.isLoading
          ? [1, 2].map((item) => (
              <div
                key={item}
                className="rounded-2xl border border-line bg-surface p-4"
              >
                <div className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
                <Skeleton className="mt-3 h-4 w-full" />
              </div>
            ))
          : null}

        {active.isError ? (
          <p className="rounded-xl border border-warning bg-warning-soft p-4 text-sm text-warning-ink">
            Thoughts are not reachable right now. Please try again.
          </p>
        ) : null}

        {!active.isLoading && !active.isError && items.length === 0 ? (
          <p className="text-sm text-ink-muted">
            {isOwn
              ? "You haven't shared any thoughts yet."
              : "No thoughts yet."}
          </p>
        ) : null}

        {pin.isError && <p role="alert" className="text-sm text-danger-ink">Could not update your pinned Thought.</p>}
        {items.map((thought) => (
          <div key={thought.id} className="grid gap-2">
            <ThoughtCard thought={thought} onPatch={patchOlder} />
            {isOwn && (
              <Button size="sm" type="button" variant="outline" className="justify-self-end" disabled={pin.isLoading}
                onClick={() => void setPinned({ pinnedThoughtId: thought.id === pinnedThoughtId ? null : thought.id })}>
                {thought.id === pinnedThoughtId ? "Unpin Thought" : "Pin to profile"}
              </Button>
            )}
          </div>
        ))}

        {pageInfo?.hasMore ? (
          <Button
            type="button"
            variant="outline"
            disabled={loadingMore}
            onClick={() => void loadMore()}
          >
            {loadingMore ? "Loading..." : "Load more"}
          </Button>
        ) : null}
      </div>
    </SettingsPanel>
  );
}
