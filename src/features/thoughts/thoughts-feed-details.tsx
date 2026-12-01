import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { HirotoliId } from "@/components/common/hirotoli-id";
import { PersonRow } from "@/components/common/person-row";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SettingsPanel } from "@/features/settings/settings-panel";
import { useMyThoughtsQuery } from "@/features/thoughts/api";
import type { Thought } from "@/types/domain";

export function ThoughtsFeedDetails({ thoughts }: { thoughts: Thought[] }) {
  const authors = useMemo(() => {
    const byId = new Map<
      string,
      { author: Thought["author"]; count: number; likes: number }
    >();
    for (const { author, counts } of thoughts) {
      const entry = byId.get(author.userId) ?? { author, count: 0, likes: 0 };
      entry.count += 1;
      entry.likes += counts.likes;
      byId.set(author.userId, entry);
    }
    return [...byId.values()]
      .sort((a, b) => b.count - a.count || b.likes - a.likes)
      .slice(0, 5);
  }, [thoughts]);

  return (
    <details className="group rounded-xl border border-line bg-surface">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-4 text-sm font-semibold transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-ink [&::-webkit-details-marker]:hidden">
        Feed details
        <ChevronDown
          className="size-4 shrink-0 text-ink-muted transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="grid items-start gap-3 border-t border-line bg-surface-muted/35 p-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <SettingsPanel title="People in this feed">
          <ul className="divide-y divide-line">
            {authors.map(({ author, count }) => {
              const identity = (
                <PersonRow
                  user={author}
                  avatarSize={36}
                  avatarFallback="initial"
                  toliName={author.toli?.name}
                  className="min-w-0 flex-1 text-sm"
                  secondaryClassName="text-xs"
                  secondary={
                    <HirotoliId
                      publicUserId={author.publicUserId}
                      username={author.username}
                    />
                  }
                />
              );
              return (
                <li
                  key={author.userId}
                  className="flex min-w-0 items-center gap-2 px-3 py-2.5"
                >
                  {author.publicUserId ? (
                    <Link
                      to={`/profile/${encodeURIComponent(author.publicUserId)}`}
                      className="min-w-0 flex-1 rounded-md hover:underline"
                    >
                      {identity}
                    </Link>
                  ) : (
                    identity
                  )}
                  <span className="shrink-0 text-xs text-ink-muted">
                    {count} {count === 1 ? "post" : "posts"}
                  </span>
                </li>
              );
            })}
          </ul>
        </SettingsPanel>
        <RecentActivity />
      </div>
    </details>
  );
}

function RecentActivity() {
  const mine = useMyThoughtsQuery({ cursor: null });
  const thoughts = mine.data?.thoughts ?? [];
  const rows = [
    { label: "Thoughts shared", value: thoughts.length },
    {
      label: "Likes received",
      value: thoughts.reduce((sum, item) => sum + item.counts.likes, 0),
    },
    {
      label: "Shares received",
      value: thoughts.reduce((sum, item) => sum + item.counts.shares, 0),
    },
  ];

  return (
    <SettingsPanel title="Your recent activity">
      {mine.isLoading ? (
        <div className="space-y-2 p-4" role="status">
          <span className="sr-only">Loading recent activity</span>
          <Skeleton className="h-3 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ) : mine.isError ? (
        <div className="space-y-2 p-4 text-sm text-ink-muted" role="alert">
          <p>Couldn’t load recent activity.</p>
          <Button
            type="button"
            variant="outline"
            className="settings-action"
            onClick={() => void mine.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : (
        <dl className="divide-y divide-line">
          {rows.map(({ label, value }) => (
            <div
              key={label}
              className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm"
            >
              <dt className="text-ink-muted">{label}</dt>
              <dd className="font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </SettingsPanel>
  );
}
