import { Link } from "react-router-dom";
import { UserAvatar } from "@/components/common/user-avatar";
import { Button } from "@/components/ui/button";
import { SettingsPanel } from "@/features/settings/settings-panel";
import { useProfileVisitorsQuery } from "@/rtk/profile/profile-api";

export function ProfileVisitors() {
  const visits = useProfileVisitorsQuery(undefined, { refetchOnMountOrArgChange: true });
  return (
    <SettingsPanel
      title="Recent visitors"
      description="People who chose to share their visit in the last 30 days. Only you can see this list."
      action={<Button variant="outline" asChild><Link to="/settings?section=privacy">Visit settings</Link></Button>}
    >
      {visits.isLoading ? (
        <p role="status" className="p-4 text-sm text-ink-muted">Loading visitors…</p>
      ) : visits.isError ? (
        <div role="alert" className="p-4">
          <p>Couldn't load visitors.</p>
          <Button variant="ghost" onClick={() => void visits.refetch()}>Try again</Button>
        </div>
      ) : visits.data?.length ? (
        <ul className="divide-y divide-line px-4">
          {visits.data.map((visitor) => (
            <li key={visitor.publicUserId} className="flex min-h-12 flex-wrap items-center justify-between gap-2 py-2">
              <Link className="flex min-w-0 items-center gap-3 rounded-lg font-semibold hover:underline" to={`/profile/${encodeURIComponent(visitor.publicUserId)}`}>
                <UserAvatar user={visitor} size={36} fallback="initial" />
                <span className="truncate">{visitor.displayName}</span>
              </Link>
              <time className="text-sm text-ink-muted" dateTime={visitor.visitedAt}>
                {new Date(visitor.visitedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
              </time>
            </li>
          ))}
        </ul>
      ) : (
        <p className="p-4 text-sm text-ink-muted">No shared visits in the last 30 days.</p>
      )}
    </SettingsPanel>
  );
}
