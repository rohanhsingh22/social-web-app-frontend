import { useEffect, useState } from "react";
import { HomeInviteAudience } from "./home-invite-audience";
import { formatPresence } from "@/lib/format-presence";
import { ArrowUpRight, ChevronDown, LogIn, Plus, Shield, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";
import { PersonRow } from "@/components/common/person-row";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { useHomePrivacyQuery, useUpdateHomePrivacyMutation } from "@/features/home/api";
import { homeErrorMessage } from "@/features/home/home-errors";
import { useHomeConnectionList } from "@/features/home/use-home";
import { useHomeSidebarPreference } from "@/features/home/use-home-sidebar-preference";
import {
  getHomeErrorCode,
  useHomeActions,
} from "@/features/home/use-home-actions";
import type { HomeConnection, HomePrivacy } from "@/types/domain";
const disclosureSummaryClass = "block text-xs font-normal text-ink-muted";

export function HomeConnectionsPanel({ userId, hasHome }: { userId: string; hasHome: boolean }) {
  const { data, connections, isLoading, isError, refetch } = useHomeConnectionList();
  const onlineConnections = connections.filter((connection) => connection.presence === "online");
  const orderedConnections = [...onlineConnections, ...connections.filter((connection) => connection.presence !== "online")];
  const { inviteToHome, requestJoin } = useHomeActions();
  const [expanded, setExpanded] = useHomeSidebarPreference(userId, "connectionsExpanded");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    text: string;
    error: boolean;
  } | null>(null);

  async function actOnConnection(connection: HomeConnection) {
    if (busyId !== null) return;

    const joining = connection.homeState === "OTHER_HOME";
    setBusyId(connection.userId);
    setFeedback(null);
    try {
      if (joining) {
        await requestJoin({ targetMemberId: connection.userId }).unwrap();
      } else {
        await inviteToHome({ inviteeId: connection.userId }).unwrap();
      }
      setFeedback({
        text: joining ? "Join request sent." : "Invite sent.",
        error: false,
      });
    } catch (error) {
      setFeedback({
        text: homeErrorMessage(getHomeErrorCode(error)),
        error: true,
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-labelledby="home-connections-title" className="home-sidebar-card">
      <h2 id="home-connections-title" className="rounded-t-[inherit]">
        <Button
          variant="plain"
          size="none"
          type="button"
          aria-expanded={expanded}
          aria-controls="home-connections-list"
          className="home-sidebar-disclosure flex min-h-14 w-full items-center gap-2.5 px-3 py-2 text-left text-sm font-semibold focus-visible:-outline-offset-2"
          onClick={() => setExpanded(!expanded)}
        >
          <span className="home-sidebar-icon" aria-hidden><UsersRound className="size-4" /></span>
          <span className="min-w-0 flex-1">
            <span className="block">Connections</span>
            {data && (
              <span className={disclosureSummaryClass}>
                {connections.length} total <span aria-hidden>·</span> {onlineConnections.length} online
              </span>
            )}
          </span>
          <ChevronDown
            className={`ml-auto size-4 text-ink-muted motion-safe:transition-transform ${expanded ? "rotate-180" : ""}`}
            aria-hidden
          />
        </Button>
      </h2>
      <div
        id="home-connections-list"
        hidden={!expanded}
        className="border-t border-line"
      >
        {isLoading ? (
          <div className="grid gap-2 p-3" role="status">
            <span className="sr-only">Loading connections…</span>
            <Skeleton className="h-3.5 w-3/4 bg-white/15" />
            <Skeleton className="h-3.5 w-1/2 bg-white/15" />
          </div>
        ) : isError && connections.length === 0 ? (
          <div className="px-3 py-2.5 text-xs text-ink-muted">
            <p>Couldn't load connections.</p>
            <Button
              variant="link"
              size="sm"
              className="mt-1 px-0 text-brand-ink"
              onClick={() => void refetch()}
            >
              Try again
            </Button>
          </div>
        ) : connections.length === 0 ? (
          <p className="px-3 py-4 text-sm text-ink-muted">No connections yet.</p>
        ) : (
          <ul
            aria-label="Home connections"
            tabIndex={0}
            className="max-h-[min(23rem,42dvh)] space-y-0.5 overflow-y-auto overscroll-contain p-1.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-ink [scrollbar-width:thin]"
          >
            {orderedConnections.map((connection) => (
              <li
                key={connection.userId}
                className="min-h-12 rounded-lg px-2 py-0.5 hover:bg-surface-hover focus-within:bg-surface-hover"
              >
                <ConnectionRow
                  connection={connection}
                  hasHome={hasHome}
                  busy={busyId === connection.userId}
                  actionPending={busyId !== null}
                  onAction={() => void actOnConnection(connection)}
                />
              </li>
            ))}
          </ul>
        )}
        {!isLoading && (data || !isError) && (
          <Link to="/connections" className="flex min-h-10 items-center justify-between gap-2 border-t border-line px-3 text-xs font-medium text-brand-ink hover:bg-surface-hover focus-visible:-outline-offset-2 focus-visible:outline-brand-ink">
            View connections <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        )}
      </div>
      <HomePrivacySection userId={userId} />
      {feedback && (
        <p
          role={feedback.error ? "alert" : "status"}
          className={`border-t border-white/10 px-3 py-1.5 text-xs ${feedback.error ? "text-[#ffb0a0]" : "text-[#b5e2ba]"}`}
        >
          {feedback.text}
        </p>
      )}
    </section>
  );
}

function HomePrivacySection({ userId }: { userId: string }) {
  const [expanded, setExpanded] = useHomeSidebarPreference(userId, "privacyExpanded");
  const { data, isError, refetch } = useHomePrivacyQuery();
  const [update, { isLoading }] = useUpdateHomePrivacyMutation();
  const [failed, setFailed] = useState(false);

  async function changePrivacy(next: Partial<HomePrivacy>) {
    setFailed(false);
    try {
      await update(next).unwrap();
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="rounded-b-[inherit] border-t border-line">
      <h3 className="rounded-b-[inherit]">
        <Button
          variant="plain"
          size="none"
          type="button"
          aria-expanded={expanded}
          aria-controls="home-privacy-options"
          className="home-sidebar-disclosure flex min-h-12 w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-semibold focus-visible:-outline-offset-2"
          onClick={() => setExpanded(!expanded)}
        >
          <span className="home-sidebar-icon" aria-hidden><Shield className="size-4" /></span>
          <span className="min-w-0 flex-1">
            <span className="block">Home privacy</span>
            {data && (
              <span className={disclosureSummaryClass}>
                {data.hideHomeOnline ? "Status hidden" : "Status visible"}
                {" · "}
                <span className="whitespace-nowrap">
                  {!data.allowHomeInvites ? "Invites off" : data.homeInvitesConnectionsOnly ? "Connections only" : "Invites on"}
                </span>
              </span>
            )}
          </span>
          <ChevronDown
            className={`ml-auto size-4 text-ink-muted motion-safe:transition-transform ${expanded ? "rotate-180" : ""}`}
            aria-hidden
          />
        </Button>
      </h3>
      <div id="home-privacy-options" hidden={!expanded} className="border-t border-line">
        {data ? (
          <fieldset
            aria-label="Home privacy options"
            disabled={isLoading}
            className="min-w-0 divide-y divide-line"
          >
            <PrivacyOption
              label="Hide online status"
              checked={data.hideHomeOnline}
              onChange={(hideHomeOnline) => void changePrivacy({ hideHomeOnline })}
            />
            <HomeInviteAudience privacy={data} onChange={(value) => void changePrivacy(value)} />
          </fieldset>
        ) : isError ? (
          <div className="px-3 py-2 text-xs text-ink-muted" role="alert">
            <p>Couldn't load privacy settings.</p>
            <Button variant="link" size="sm" className="px-0 text-brand-ink" onClick={() => void refetch()}>
              Try again
            </Button>
          </div>
        ) : expanded && (
          <p role="status" className="px-3 py-2 text-xs text-ink-muted">Loading privacy settings…</p>
        )}
        {failed && (
          <p role="alert" className="border-t border-line px-3 py-1.5 text-xs text-[#ffb0a0]">
            Couldn't save your change. Try again.
          </p>
        )}
      </div>
    </div>
  );
}

function PrivacyOption({ label, checked, onChange }: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center justify-between gap-2 px-3 text-xs text-ink hover:bg-white/5 has-disabled:cursor-wait pointer-coarse:min-h-11">
      {label}
      <Checkbox
        checked={checked}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
    </label>
  );
}

function ConnectionRow({
  connection,
  hasHome,
  busy,
  actionPending,
  onAction,
}: {
  connection: HomeConnection;
  hasHome: boolean;
  busy: boolean;
  actionPending: boolean;
  onAction: () => void;
}) {
  const online = connection.presence === "online";
  const inMyHome = connection.homeState === "MY_HOME";
  const inOtherHome = connection.homeState === "OTHER_HOME";
  const canAct = online && !inMyHome && (
    inOtherHome ? !hasHome : connection.canReceiveHomeInvites !== false
  );
  const presence = formatPresence(online, connection.offlineForSeconds);
  const homeStatus = inMyHome
    ? "In your Home"
    : inOtherHome
      ? connection.homeMemberCount
        ? `${connection.homeMemberCount} in Home`
        : "In a Home"
      : null;
  const status = homeStatus ? `${presence} · ${homeStatus}` : presence;
  const { statusText, statusExpiresAt } = connection;
  const [expiredAt, setExpiredAt] = useState<string>();
  useEffect(() => {
    if (!statusExpiresAt) return;
    const remaining = Date.parse(statusExpiresAt) - Date.now();
    const timeout = window.setTimeout(() => setExpiredAt(statusExpiresAt), Math.max(0, remaining));
    return () => window.clearTimeout(timeout);
  }, [statusExpiresAt]);
  const showProfileStatus = statusText && statusExpiresAt && statusExpiresAt !== expiredAt;
  const compactHomeStatus = online && inOtherHome;
  const actionLabel = inOtherHome
    ? `Ask to join ${connection.displayName}'s Home`
    : `Invite ${connection.displayName} to your Home`;
  const ActionIcon = inOtherHome ? LogIn : Plus;

  return (
    <PersonRow
      user={connection}
      publicUserId={connection.publicUserId}
      avatarSize={30}
      avatarFallback="icon"
      className="min-h-11 min-w-0 gap-2.5 text-sm leading-tight"
      secondaryClassName="mt-0.5 text-xs leading-tight"
      secondary={
        <>
          <span className="block truncate" title={status}>
            <span
              aria-hidden
              className={`mr-1 inline-block size-1.5 rounded-full align-middle ${online ? "bg-emerald-400" : "bg-[#aba5aa]"}`}
            />
            <span className={compactHomeStatus ? "sr-only sm:not-sr-only" : undefined}>
              {status}
            </span>
            {compactHomeStatus && (
              <span className="sm:hidden" aria-hidden>{homeStatus}</span>
            )}
          </span>
          {showProfileStatus && (
            <span className="mt-0.5 block truncate text-ink" title={statusText}>{statusText}</span>
          )}
        </>
      }
      trailing={
        canAct ? (
          <Button
            size="icon"
            variant="outline"
            aria-label={actionLabel}
            title={actionLabel}
            aria-busy={busy}
            disabled={actionPending}
            onClick={onAction}
            className={`rounded-md border border-[#ffc37a]/20 bg-[#ffc37a]/8 text-[#ffd09b] shadow-none hover:bg-[#ffc37a]/18 hover:text-[#ffe2bc] focus-visible:outline-[#ffc37a] ${
              inOtherHome
                ? "size-8 min-h-8 min-w-8"
                : "size-7 min-h-7 min-w-7 enabled:cursor-pointer pointer-coarse:size-8 pointer-coarse:min-h-8 pointer-coarse:min-w-8"
            }`}
          >
            <ActionIcon className={inOtherHome ? "size-4" : "size-3.5"} aria-hidden />
          </Button>
        ) : null
      }
    />
  );
}
