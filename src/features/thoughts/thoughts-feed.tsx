import { useEffect, useMemo, useRef, useState } from "react";
import {
  Flame,
  Loader2,
  MessageCircle,
  PenLine,
  RefreshCw,
  Sparkles,
  UserRound,
  UsersRound,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import {
  SectionPage,
  SectionScrollRegion,
} from "@/components/layout/section-page";
import { useAuthSession } from "@/features/auth/api";
import {
  useForYouThoughtsQuery,
  useFreshThoughtsQuery,
  useLazyForYouThoughtsQuery,
  useLazyFreshThoughtsQuery,
  useLazyConnectionsThoughtsQuery,
  useConnectionsThoughtsQuery,
  useCreateThoughtMutation,
  useLazyMyThoughtsQuery,
  useMyThoughtsQuery,
} from "@/features/thoughts/api";
import { ThoughtCard } from "@/features/thoughts/thought-card";
import { ThoughtComposer } from "@/features/thoughts/thought-composer";
import {
  applyThoughtPatch,
  type ThoughtCardPatch,
} from "@/features/thoughts/thought-patch";
import { ThoughtsFeedDetails } from "@/features/thoughts/thoughts-feed-details";
import { ThoughtsSignIn } from "@/features/thoughts/thoughts-sign-in";
import { engagementScore, topHashtags } from "@/features/thoughts/thought-tags";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { Thought } from "@/types/domain";
import { Select } from "@/components/ui/select";
import { SettingsPanel } from "@/features/settings/settings-panel";

type SortMode = "latest" | "top";

const TABS = [
  { id: "for-you", label: "For you", icon: Sparkles },
  { id: "fresh", label: "Fresh", icon: Flame },
  { id: "connections", label: "Connections", icon: UsersRound },
  { id: "mine", label: "Me", icon: UserRound },
] as const;

export function ThoughtsFeed() {
  const authQuery = useAuthSession();
  const isLoggedIn = Boolean(authQuery.data);
  const [params] = useSearchParams();
  const feed = TABS.find(({ id }) => id === params.get("section")) ?? TABS[0];
  const tab = feed.id;
  const [older, setOlder] = useState<Thought[]>([]);
  const [composerOpen, setComposerOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [createThought, postState] = useCreateThoughtMutation();
  const [fetching, setFetching] = useState(false);
  const [pageFailed, setPageFailed] = useState(false);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [sort, setSort] = useState<SortMode>("latest");
  // Pagination state beyond the first page. RTK lazy pages land in their
  // own cache entries, so the cursor/hasMore/deferred must be tracked
  // locally — otherwise auto-scroll would re-request the same cursor
  // forever (and For You would skip ranked-but-unserved thoughts).
  const [nextPage, setNextPage] = useState<{
    cursor: string | null;
    hasMore: boolean;
    deferred: string[];
  } | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const composerTriggerRef = useRef<HTMLButtonElement | null>(null);
  const touchStartY = useRef<number | null>(null);
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const PULL_THRESHOLD = 80;
  const PULL_MAX = 128;

  const fresh = useFreshThoughtsQuery(
    { cursor: null },
    { skip: tab !== "fresh" || !isLoggedIn },
  );
  const forYou = useForYouThoughtsQuery(
    { cursor: null },
    { skip: tab !== "for-you" || !isLoggedIn },
  );
  const mine = useMyThoughtsQuery(
    { cursor: null },
    { skip: tab !== "mine" || !isLoggedIn },
  );
  const connections = useConnectionsThoughtsQuery(
    { cursor: null },
    { skip: tab !== "connections" || !isLoggedIn },
  );
  const [loadFresh] = useLazyFreshThoughtsQuery();
  const [loadForYou] = useLazyForYouThoughtsQuery();
  const [loadMine] = useLazyMyThoughtsQuery();
  const [loadConnections] = useLazyConnectionsThoughtsQuery();

  const active =
    tab === "fresh"
      ? fresh
      : tab === "mine"
        ? mine
        : tab === "connections"
          ? connections
          : forYou;

  // Reset only on tab switches: background refetches (likes, posts, …)
  // must not drop already-loaded pages or scroll position. Overlap with
  // fresh base data is removed by id below.
  useEffect(() => {
    setOlder([]);
    setNextPage(null);
    setFetching(false);
    setPageFailed(false);
    scrollRef.current?.scrollTo({ top: 0 });
    if (!window.matchMedia("(min-width: 64rem)").matches) {
      window.scrollTo({ top: 0 });
    }
  }, [tab]);

  // Guards lazy responses that land after a tab switch so page N of one
  // tab can never be appended to another tab's list.
  const tabRef = useRef(tab);
  tabRef.current = tab;

  const initial = useMemo(() => active.data?.thoughts ?? [], [active.data]);
  const items = useMemo(() => {
    const known = new Set(initial.map((thought) => thought.id));
    return [...initial, ...older.filter((thought) => !known.has(thought.id))];
  }, [initial, older]);
  const firstPageInfo = active.data?.pageInfo;
  const hasMore = nextPage
    ? nextPage.hasMore
    : (firstPageInfo?.hasMore ?? false);
  const cursor = nextPage
    ? nextPage.cursor
    : (firstPageInfo?.nextCursor ?? null);
  const deferredToSend = nextPage
    ? nextPage.deferred
    : (active.data?.deferred ?? []);

  // Client-side discovery over everything loaded: hashtag filter and
  // Top/Latest sort. Server pagination is untouched.
  const isFiltering = activeTag !== null;
  const tags = useMemo(() => topHashtags(items, 8), [items]);

  const visible = useMemo(() => {
    const filtered = activeTag
      ? items.filter((thought) =>
          thought.body.toLowerCase().includes(`#${activeTag}`),
        )
      : items;
    if (sort === "top") {
      return [...filtered].sort(
        (a, b) => engagementScore(b) - engagementScore(a),
      );
    }
    return filtered;
  }, [items, activeTag, sort]);

  const spotlight =
    !isFiltering && sort === "latest" && visible.length >= 2
      ? visible.reduce((best, thought) =>
          engagementScore(thought) > engagementScore(best) ? thought : best,
        )
      : null;
  const list = spotlight
    ? visible.filter((thought) => thought.id !== spotlight.id)
    : visible;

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
    if (!cursor || !hasMore || fetching || isFiltering) {
      return;
    }

    const requestTab = tabRef.current;
    setFetching(true);
    setPageFailed(false);
    try {
      const page =
        requestTab === "fresh"
          ? await loadFresh({ cursor }).unwrap()
          : requestTab === "mine"
            ? await loadMine({ cursor }).unwrap()
            : requestTab === "connections"
              ? await loadConnections({ cursor }).unwrap()
              : await loadForYou({ cursor, deferred: deferredToSend }).unwrap();

      // Drop responses that arrived after a tab switch.
      if (tabRef.current !== requestTab) {
        return;
      }
      setNextPage({
        cursor: page.pageInfo.nextCursor,
        hasMore: page.pageInfo.hasMore,
        deferred: page.deferred ?? [],
      });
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
    } catch {
      if (tabRef.current === requestTab) setPageFailed(true);
    } finally {
      if (tabRef.current === requestTab) {
        setFetching(false);
      }
    }
  }

  // Infinite auto-scroll: the sentinel sits at the end of the list and
  // pulls the next page before it enters view. Always calls through a ref
  // so the observer never captures a stale closure.
  const loadMoreRef = useRef(loadMore);
  loadMoreRef.current = loadMore;

  useEffect(() => {
    if (
      !hasMore ||
      active.isLoading ||
      active.isError ||
      isFiltering ||
      pageFailed
    ) {
      return;
    }
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      return;
    }
    const desktopFeed = window.matchMedia("(min-width: 64rem)");
    let observer: IntersectionObserver | undefined;

    const observe = () => {
      observer?.disconnect();
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) void loadMoreRef.current();
        },
        {
          root: desktopFeed.matches ? scrollRef.current : null,
          rootMargin: "0px 0px 480px",
        },
      );
      observer.observe(el);
    };

    observe();
    desktopFeed.addEventListener("change", observe);
    return () => {
      desktopFeed.removeEventListener("change", observe);
      observer?.disconnect();
    };
  }, [
    hasMore,
    active.isLoading,
    active.isError,
    isFiltering,
    pageFailed,
    tab,
    items.length,
    cursor,
  ]);

  async function postThought(body: string, audience: "public" | "connections") {
    if (postState.isLoading) return;
    const result = await createThought({ body, audience });
    if ("error" in result) return;
    setDraft("");
    setComposerOpen(false);
  }

  function openComposer(event: React.MouseEvent<HTMLButtonElement>) {
    composerTriggerRef.current = event.currentTarget;
    setComposerOpen(true);
  }

  if (!isLoggedIn) {
    return <ThoughtsSignIn loading={authQuery.isLoading} />;
  }

  // Current scroll offset: body scroll on mobile, feed container on desktop.
  function scrollerTop() {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      return window.scrollY;
    }
    return scrollRef.current?.scrollTop ?? 0;
  }

  async function refreshFeed() {
    if (refreshing || active.isLoading) {
      return;
    }
    setRefreshing(true);
    setPageFailed(false);
    setOlder([]);
    setNextPage(null);
    scrollRef.current?.scrollTo({ top: 0 });
    try {
      await active.refetch();
    } finally {
      setRefreshing(false);
      setPull(0);
    }
  }

  function handleTouchStart(event: React.TouchEvent) {
    if (event.touches.length === 1) {
      touchStartY.current = event.touches[0]?.clientY ?? null;
    }
  }

  function handleTouchMove(event: React.TouchEvent) {
    const startY = touchStartY.current;
    const currentY = event.touches[0]?.clientY;
    if (startY === null || currentY === undefined || refreshing) {
      return;
    }
    const dy = currentY - startY;
    // Only stretch while pinned to the very top; otherwise let the list scroll.
    if (dy > 0 && scrollerTop() <= 0) {
      setPull(Math.min(dy * 0.5, PULL_MAX));
    } else {
      setPull(0);
    }
  }

  function handleTouchEnd() {
    touchStartY.current = null;
    if (pull >= PULL_THRESHOLD && !refreshing) {
      void refreshFeed();
    } else {
      setPull(0);
    }
  }

  function clearFilters() {
    setActiveTag(null);
  }

  const emptyTitle = isFiltering
    ? "No thoughts match this topic"
    : tab === "mine"
      ? "Share your first thought"
      : tab === "connections"
        ? "No thoughts from connections yet"
        : "No thoughts yet";
  const emptyMessage = isFiltering
    ? "Choose another topic or clear the filter."
    : tab === "connections"
      ? "Posts from your connections will appear here."
      : "Post a thought to start a conversation.";

  return (
    <SectionPage
      title="Thoughts"
      action={
        <Button
          type="button"
          className="settings-action"
          onClick={openComposer}
        >
          <PenLine className="size-4" aria-hidden />
          {draft ? "Continue draft" : "Write a thought"}
        </Button>
      }
    >
      <div className="grid min-w-0 gap-4 md:grid-cols-[11.5rem_minmax(0,1fr)] md:gap-6 lg:min-h-0 lg:flex-1 lg:grid-rows-[minmax(0,1fr)] lg:gap-8">
        <nav
          aria-label="Thought feeds"
          className="sticky top-0 z-10 flex min-w-0 gap-0.5 self-start rounded-xl border border-line bg-surface p-1 md:top-4 md:grid md:gap-1 md:border-0 md:bg-transparent md:p-0 lg:static"
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const next = new URLSearchParams(params);
            if (id === "for-you") next.delete("section");
            else next.set("section", id);
            return (
              <Link
                key={id}
                to={{ search: next.toString() }}
                aria-current={tab === id ? "page" : undefined}
                className={cn(
                  "flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg px-1.5 py-2 text-xs font-semibold transition-colors md:justify-start md:px-3 md:text-sm",
                  tab === id
                    ? "bg-brand-soft text-brand-ink"
                    : "text-ink-muted hover:bg-surface-hover hover:text-ink",
                )}
              >
                <Icon className="hidden size-4 shrink-0 md:block" aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>

        <section className="min-w-0 lg:flex lg:min-h-0 lg:flex-col">
          <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2">
            <h2
              id="thought-feed-title"
              className="text-xl font-semibold tracking-tight"
            >
              {feed.label}
            </h2>
            <Button
              type="button"
              variant="outline"
              className="settings-action"
              onClick={() => void refreshFeed()}
              disabled={refreshing || active.isLoading}
              aria-label="Refresh feed"
            >
              <RefreshCw
                className={cn(
                  "size-4",
                  refreshing && "motion-safe:animate-spin",
                )}
                aria-hidden
              />
              Refresh
            </Button>
          </div>
          <div className="mb-3 grid shrink-0 grid-cols-2 items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-surface px-3 py-2 sm:flex sm:flex-wrap sm:px-4">
            <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-ink-muted sm:flex-row sm:items-center sm:gap-2">
              Sort
              <Select
                value={sort}
                onChange={(event) =>
                  setSort(event.target.value === "top" ? "top" : "latest")
                }
                className="h-9 min-h-9 rounded-lg shadow-none max-md:min-h-11 max-sm:pr-7"
              >
                <option value="latest">
                  {tab === "for-you" ? "Recommended" : "Latest"}
                </option>
                <option value="top">Top loaded</option>
              </Select>
            </label>
            {(tags.length > 0 || activeTag) && (
              <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-ink-muted sm:flex-row sm:items-center sm:gap-2">
                Topic
                <Select
                  value={activeTag ?? ""}
                  onChange={(event) => setActiveTag(event.target.value || null)}
                  className="h-9 min-h-9 max-w-[11rem] rounded-lg shadow-none max-md:min-h-11 max-sm:pr-7"
                >
                  <option value="">All topics</option>
                  {activeTag && !tags.some(([tag]) => tag === activeTag) && (
                    <option value={activeTag}>#{activeTag}</option>
                  )}
                  {tags.map(([tag, count]) => (
                    <option key={tag} value={tag}>
                      #{tag} ({count})
                    </option>
                  ))}
                </Select>
              </label>
            )}
            {isFiltering && (
              <span className="col-span-2 text-xs text-ink-muted" role="status">
                {visible.length} loaded{" "}
                {visible.length === 1 ? "match" : "matches"}
              </span>
            )}
          </div>

          <SectionScrollRegion
            ref={scrollRef}
            labelledBy="thought-feed-title"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={() => {
              touchStartY.current = null;
              setPull(0);
            }}
          >
            {pull > 0 || refreshing ? (
              <div
                className="mb-3 flex items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 py-2 text-sm text-ink-muted"
                role="status"
              >
                <RefreshCw
                  className={cn(
                    "size-4",
                    refreshing && "motion-safe:animate-spin",
                  )}
                  aria-hidden
                />
                {refreshing
                  ? "Refreshing feed…"
                  : pull >= PULL_THRESHOLD
                    ? "Release to refresh"
                    : "Pull to refresh"}
              </div>
            ) : null}
            <div className="grid gap-3 sm:gap-4">
              {items.length > 0 && <ThoughtsFeedDetails thoughts={items} />}
              {active.isLoading ? (
                <div className="grid gap-3" role="status">
                  <span className="sr-only">Loading thoughts</span>
                  {[1, 2, 3].map((item) => (
                    <div
                      key={item}
                      className="rounded-xl border border-line bg-surface p-4"
                    >
                      <div className="flex items-center gap-3">
                        <Skeleton className="size-10 rounded-full" />
                        <div className="space-y-2">
                          <Skeleton className="h-3 w-32" />
                          <Skeleton className="h-3 w-24" />
                        </div>
                      </div>
                      <Skeleton className="mt-3 h-3 w-4/5" />
                      <Skeleton className="mt-2 h-3 w-2/3" />
                    </div>
                  ))}
                </div>
              ) : null}
              {active.isError && (
                <div
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4"
                  role="alert"
                >
                  <p className="text-sm text-ink-muted">
                    Couldn’t load thoughts.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    className="settings-action"
                    onClick={() => void active.refetch()}
                  >
                    Try again
                  </Button>
                </div>
              )}
              {!active.isLoading && !active.isError && visible.length === 0 && (
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-muted text-ink-muted">
                    <MessageCircle className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{emptyTitle}</p>
                    <p className="mt-0.5 text-sm text-ink-muted">
                      {emptyMessage}
                    </p>
                  </div>
                  {isFiltering && (
                    <Button
                      type="button"
                      variant="outline"
                      className="settings-action"
                      onClick={clearFilters}
                    >
                      Clear filter
                    </Button>
                  )}
                </div>
              )}

              {spotlight && (
                <SettingsPanel title="Top thought">
                  <ThoughtCard
                    thought={spotlight}
                    spotlight
                    onPatch={patchOlder}
                  />
                </SettingsPanel>
              )}
              {list.map((thought) => (
                <ThoughtCard
                  key={`${tab}-${thought.id}`}
                  thought={thought}
                  onPatch={patchOlder}
                />
              ))}

              {hasMore &&
                !isFiltering &&
                !active.isLoading &&
                !active.isError && (
                  <div
                    ref={sentinelRef}
                    className="flex flex-wrap items-center justify-center gap-2 py-2"
                  >
                    {pageFailed && (
                      <p className="text-sm text-ink-muted" role="alert">
                        Couldn’t load more thoughts.
                      </p>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      className="settings-action"
                      disabled={fetching}
                      onClick={() => void loadMore()}
                    >
                      {fetching && (
                        <Loader2
                          className="size-4 motion-safe:animate-spin"
                          aria-hidden
                        />
                      )}
                      {fetching
                        ? "Loading…"
                        : pageFailed
                          ? "Try again"
                          : "Load more"}
                    </Button>
                  </div>
                )}
              {!hasMore &&
                !active.isLoading &&
                !isFiltering &&
                visible.length > 0 && (
                  <p className="py-1 text-center text-xs text-ink-muted">
                    You’re all caught up.
                  </p>
                )}
            </div>
          </SectionScrollRegion>
        </section>
      </div>

      <Dialog open={composerOpen} onOpenChange={setComposerOpen}>
        <DialogContent
          className="max-w-lg gap-3 rounded-xl p-5 sm:rounded-xl sm:p-6"
          onCloseAutoFocus={(event) => {
            if (composerTriggerRef.current?.isConnected) {
              event.preventDefault();
              composerTriggerRef.current.focus();
            }
          }}
        >
          <DialogTitle className="pr-12">Write a thought</DialogTitle>
          <DialogDescription>Share up to 1,000 characters.</DialogDescription>
          <ThoughtComposer
            body={draft}
            onBodyChange={setDraft}
            onSubmit={postThought}
            posting={postState.isLoading}
            failed={postState.isError}
          />
        </DialogContent>
      </Dialog>
    </SectionPage>
  );
}
