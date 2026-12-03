import { Link } from "react-router-dom";
import { PersonRow } from "@/components/common/person-row";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { useMyToliMembers } from "./api";

export function ToliMembersList({
  query,
}: {
  query: ReturnType<typeof useMyToliMembers>;
}) {
  const members = Array.from(
    new Map(
      query.currentData?.pages.flatMap((page) =>
        page.members.map((member) => [member.id, member] as const),
      ),
    ).values(),
  );
  const status =
    query.error && "status" in query.error ? query.error.status : null;
  const accessDenied = status === 401 || status === 403 || status === 404;

  if (query.isLoading) {
    return (
      <div role="status" className="grid gap-3 p-3">
        <span className="sr-only">Loading Toli members…</span>
        {[0, 1, 2].map((index) => (
          <div key={index} className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-full" />
            <Skeleton className="h-3.5 w-24" />
          </div>
        ))}
      </div>
    );
  }

  if (accessDenied || (query.isError && members.length === 0)) {
    return (
      <div className="px-3 py-4 text-sm text-ink-muted">
        <p role="alert">
          {accessDenied
            ? "This member list is no longer available."
            : "Couldn't load members."}
        </p>
        {!accessDenied && (
          <Button
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() => void query.refetch()}
          >
            Try again
          </Button>
        )}
      </div>
    );
  }

  if (members.length === 0) {
    return (
      <p className="px-3 py-4 text-sm text-ink-muted">No members to show.</p>
    );
  }

  return (
    <>
      <ul aria-label="Toli members" className="space-y-0.5">
        {members.map((member) => (
          <li key={member.id}>
            <Link
              to={`/profile/${encodeURIComponent(member.publicUserId ?? member.id)}`}
              className="block rounded-lg px-2.5 py-2 text-sm hover:bg-surface-hover focus-visible:bg-surface-hover"
            >
              <PersonRow
                user={member}
                avatarSize={36}
                avatarFallback="initial"
              />
            </Link>
          </li>
        ))}
      </ul>
      {(query.hasNextPage || query.isError) && (
        <div className="px-2.5 py-3">
          {query.isError && (
            <p role="alert" className="mb-2 text-xs text-ink-muted">
              Couldn't update the member list.
            </p>
          )}
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            disabled={query.isFetching}
            onClick={() =>
              void (query.hasNextPage ? query.fetchNextPage() : query.refetch())
            }
          >
            {query.isFetching
              ? "Loading…"
              : query.isError
                ? "Try again"
                : "Load more"}
          </Button>
        </div>
      )}
    </>
  );
}
