import { useState } from "react";
import { formatPresence } from "@/lib/format-presence";
import { ChevronDown, LogIn, Plus, Shield, Users } from "lucide-react";
import { PersonRow } from "@/components/common/person-row";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useHomePrivacyQuery, useUpdateHomePrivacyMutation } from "@/features/home/api";
import { homeErrorMessage } from "@/features/home/home-errors";
import { useHomeConnectionList } from "@/features/home/use-home";
import {
  getHomeErrorCode,
  useHomeActions,
} from "@/features/home/use-home-actions";
import type { HomeConnection, HomePrivacy } from "@/types/domain";

export function HomeConnectionsPanel({ hasHome }: { hasHome: boolean }) {
  const { connections, isLoading, isError, refetch } = useHomeConnectionList();
  const { inviteToHome, requestJoin } = useHomeActions();
  const [expanded, setExpanded] = useState(true);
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
    <aside
      aria-labelledby="home-connections-title"
      className="absolute left-4 top-4 z-10 w-44 max-w-[calc(100%_-_2rem)] overflow-hidden rounded-xl border border-[#f0c68f]/25 bg-[#201d20]/95 text-[#f5eee6] shadow-[0_10px_28px_#100b1670] backdrop-blur-md sm:left-7 sm:top-6 sm:w-[12.5rem]"
    >
      <h2
        id="home-connections-title"
        className="bg-linear-to-r from-[#62452e] via-[#423129] to-[#2c2529]"
      >
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="home-connections-list"
          className="flex min-h-11 w-full cursor-pointer items-center gap-2 px-3 text-left text-[13px]! font-semibold! tracking-wide hover:bg-white/5 focus-visible:-outline-offset-2"
          onClick={() => setExpanded((current) => !current)}
        >
          <Users className="size-4 shrink-0 text-[#ffd09b]" aria-hidden />
          Connections
          <ChevronDown
            className={`ml-auto size-3.5 text-[#ffd09b] motion-safe:transition-transform ${expanded ? "rotate-180" : ""}`}
            aria-hidden
          />
        </button>
      </h2>
      <div
        id="home-connections-list"
        hidden={!expanded}
        className="border-t border-[#f0c68f]/20"
      >
        {isLoading ? (
          <div className="grid gap-2 px-3 py-2.5" role="status">
            <span className="sr-only">Loading connections…</span>
            <Skeleton className="h-3.5 w-3/4 bg-white/15" />
            <Skeleton className="h-3.5 w-1/2 bg-white/15" />
          </div>
        ) : isError && connections.length === 0 ? (
          <div className="px-3 py-2.5 text-xs text-[#ded3cc]">
            <p>Couldn't load connections.</p>
            <Button
              variant="link"
              size="sm"
              className="mt-1 px-0 text-[#ffc37a]"
              onClick={() => void refetch()}
            >
              Try again
            </Button>
          </div>
        ) : connections.length === 0 ? (
          <p className="px-3 py-2.5 text-xs text-[#ded3cc]">
            No connections yet.
          </p>
        ) : (
          <ul
            aria-label="Home connections"
            tabIndex={0}
            className="max-h-33 divide-y divide-[#f0c68f]/10 overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#ffc37a] sm:max-h-55 [@media(max-height:620px)]:max-h-22 [scrollbar-color:#88715e_transparent] [scrollbar-width:thin]"
          >
            {connections.map((connection) => (
              <li
                key={connection.userId}
                className="h-11 px-2 hover:bg-white/5"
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
      </div>
      <HomePrivacyMenu />
      {feedback && (
        <p
          role={feedback.error ? "alert" : "status"}
          className={`border-t border-white/10 px-3 py-1.5 text-xs ${feedback.error ? "text-[#ffb0a0]" : "text-[#b5e2ba]"}`}
        >
          {feedback.text}
        </p>
      )}
    </aside>
  );
}

function HomePrivacyMenu() {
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
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex min-h-11 w-full items-center gap-2 border-t border-[#f0c68f]/15 px-3 text-left text-xs! font-semibold! text-[#ffd09b] hover:bg-white/5 focus-visible:-outline-offset-2"
        >
          <Shield className="size-3.5" aria-hidden /> Privacy
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64 max-w-[calc(100vw-2rem)]">
        <DropdownMenuLabel>Home privacy</DropdownMenuLabel>
        {isError && !data ? (
          <Button variant="ghost" size="sm" onClick={() => void refetch()}>
            Reload privacy options
          </Button>
        ) : (
          <>
            <DropdownMenuCheckboxItem
              checked={data?.hideHomeOnline ?? false}
              disabled={!data || isLoading}
              onSelect={(event) => event.preventDefault()}
              onCheckedChange={(hideHomeOnline) => void changePrivacy({ hideHomeOnline })}
            >
              Hide my online status
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem
              checked={data?.allowHomeInvites === false}
              disabled={!data || isLoading}
              onSelect={(event) => event.preventDefault()}
              onCheckedChange={(blocked) => void changePrivacy({ allowHomeInvites: !blocked })}
            >
              Block Home invitations
            </DropdownMenuCheckboxItem>
          </>
        )}
        {failed && (
          <p role="alert" className="px-2 py-1.5 text-xs text-danger-ink">
            Couldn’t save your change. Try again.
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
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
  const compactHomeStatus = online && inOtherHome;
  const actionLabel = inOtherHome
    ? `Ask to join ${connection.displayName}'s Home`
    : `Invite ${connection.displayName} to your Home`;
  const ActionIcon = inOtherHome ? LogIn : Plus;

  return (
    <PersonRow
      user={{ displayName: connection.displayName }}
      publicUserId={connection.publicUserId}
      avatarSize={24}
      avatarFallback="initial"
      className="h-full min-w-0 gap-1.5 text-xs leading-tight [--ink:#f5eee6]"
      secondaryClassName="mt-0.5 text-[10px] leading-tight text-[#ded3cc] sm:text-[11px]"
      secondary={
        <span title={status}>
          <span
            aria-hidden
            className={`mr-1 inline-block size-1.5 rounded-full align-middle ${online ? "bg-emerald-400" : "bg-[#aba5aa]"}`}
          />
          <span
            className={compactHomeStatus ? "sr-only sm:not-sr-only" : undefined}
          >
            {status}
          </span>
          {compactHomeStatus && (
            <span className="sm:hidden" aria-hidden>
              {homeStatus}
            </span>
          )}
        </span>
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
            className="size-8 min-h-8 min-w-8 rounded-md border border-[#ffc37a]/20 bg-[#ffc37a]/8 text-[#ffd09b] shadow-none hover:bg-[#ffc37a]/18 hover:text-[#ffe2bc] focus-visible:outline-[#ffc37a]"
          >
            <ActionIcon className="size-4" aria-hidden />
          </Button>
        ) : null
      }
    />
  );
}
