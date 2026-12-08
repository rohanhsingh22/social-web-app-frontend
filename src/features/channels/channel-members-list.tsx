import { Plus } from "lucide-react";
import { PersonRow } from "@/components/common/person-row";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ChannelHomeStatus } from "@/types/domain";
import type { useChannelMembers } from "./api";

export function ChannelMembersList({
  label,
  showCityPrivacy,
  query,
  onHomeAction,
  invitePending,
  feedback,
}: {
  label: string;
  showCityPrivacy: boolean;
  query: ReturnType<typeof useChannelMembers>;
  onHomeAction: (action: NonNullable<ChannelHomeStatus["homeAction"]>, publicUserId: string) => void;
  invitePending: boolean;
  feedback: { message: string; error: boolean } | null;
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
        <span className="sr-only">Loading members…</span>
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
      {feedback && (
        <p role={feedback.error ? "alert" : "status"} className="px-2.5 py-2 text-xs text-ink-muted">
          {feedback.message}
        </p>
      )}
      {showCityPrivacy && <p className="px-2.5 py-2 text-xs text-ink-muted">Other members appear here if they share their city on their profile.</p>}
      <ul aria-label={label} className="space-y-0.5">
        {members.map((member) => {
          const action = member.isSelf || query.isError ? null : member.homeAction;
          const actionLabel = action === "join" ? "Ask to join Home" : "Invite to Home";
          return (
            <li key={member.id}>
              <PersonRow
                user={member}
                publicUserId={member.publicUserId}
                rowLink={{
                  to: `/profile/${encodeURIComponent(member.publicUserId ?? member.id)}`,
                }}
                avatarSize={36}
                avatarFallback="initial"
                secondary={
                  member.online !== null && (
                    <>
                      <span
                        aria-hidden
                        className={`mr-1.5 inline-block size-1.5 rounded-full align-middle ${member.online ? "bg-success" : "bg-ink-subtle"}`}
                      />
                      {member.online ? "Online" : "Offline"}
                      {member.homeMemberCount !== null && ` · ${member.homeMemberCount} in Home`}
                    </>
                  )
                }
                secondaryClassName="text-xs"
                trailing={
                  action && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-8 pointer-coarse:size-11"
                      disabled={invitePending}
                      aria-label={action === "join"
                        ? `Ask to join ${member.displayName}'s Home`
                        : `Invite ${member.displayName} to Home`}
                      title={actionLabel}
                      onClick={() => onHomeAction(action, member.id)}
                    >
                      <Plus className="size-4" aria-hidden />
                    </Button>
                  )
                }
                className="rounded-lg px-2.5 py-2 text-sm hover:bg-surface-hover"
              />
            </li>
          );
        })}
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
