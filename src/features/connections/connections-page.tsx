import { sectionScroller } from "@/components/layout/workspace-scroll";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Ellipsis,
  Inbox,
  Search,
  Trash2,
  UserRound,
  UsersRound,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { HirotoliId } from "@/components/common/hirotoli-id";
import { PersonRow } from "@/components/common/person-row";
import {
  SectionPage,
  SectionScrollRegion,
} from "@/components/layout/section-page";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthSession } from "@/features/auth/api";
import { SettingsPanel } from "@/features/settings/settings-panel";
import { cn } from "@/lib/utils";
import {
  useAcceptRequestMutation,
  useCancelRequestMutation,
  useConnections,
  useCreateConnectionRequestMutation,
  useReceivedRequests,
  useRejectRequestMutation,
  useRemoveConnectionMutation,
  useSentRequests,
} from "@/rtk/connections/connections-api";
import { useLazySearchUsersQuery } from "@/rtk/users/users-api";
import type {
  Connection,
  ConnectionRequest,
  ConnectionUser,
} from "@/types/domain";

const sections = [
  { id: "requests", title: "Requests", icon: Inbox },
  { id: "search", title: "Find someone", icon: Search },
  { id: "connections", title: "Connected", icon: UsersRound },
] as const;

export function ConnectionsPage() {
  const auth = useAuthSession();
  return (
    <SectionPage
      title="Connections"
      description="Manage requests and find people you want to stay in touch with."
    >
      {auth.isLoading ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : auth.data ? (
        <ConnectionsContent />
      ) : (
        <SettingsPanel title="Sign in to manage connections">
          <div className="p-4">
            <Button asChild className="settings-action">
              <Link to="/login">Sign in</Link>
            </Button>
          </div>
        </SettingsPanel>
      )}
    </SectionPage>
  );
}

function ConnectionsContent() {
  const [params] = useSearchParams();
  const scrollRef = useRef<HTMLDivElement>(null);
  const section =
    sections.find(({ id }) => id === params.get("section")) ?? sections[0];

  useEffect(() => {
    sectionScroller(scrollRef.current)?.scrollTo({ top: 0 });
  }, [section.id]);

  return (
    <div className="grid min-w-0 gap-4 md:grid-cols-[11.5rem_minmax(0,1fr)] md:gap-6 lg:min-h-0 lg:flex-1 lg:gap-8">
      <nav
        aria-label="Connection sections"
        className="flex gap-1 self-start rounded-xl border border-line bg-surface p-1 md:grid md:border-0 md:bg-transparent md:p-0"
      >
        {sections.map(({ id, title, icon: Icon }) => {
          const next = new URLSearchParams(params);
          if (id === "requests") next.delete("section");
          else next.set("section", id);
          return (
            <Link
              key={id}
              to={{ search: next.toString() }}
              aria-current={section.id === id ? "page" : undefined}
              className={cn(
                "flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-center text-xs font-semibold transition-colors md:justify-start md:gap-2.5 md:px-3 md:text-sm",
                section.id === id
                  ? "bg-brand-soft text-brand-ink"
                  : "text-ink-muted hover:bg-surface-hover hover:text-ink",
              )}
            >
              <Icon
                className="hidden size-4 shrink-0 min-[360px]:block"
                aria-hidden
              />
              {title}
            </Link>
          );
        })}
      </nav>
      <section className="min-w-0 lg:flex lg:min-h-0 lg:flex-col">
        <h2
          id="connections-section-title"
          className="mb-3 shrink-0 text-xl font-semibold tracking-tight"
        >
          {section.title}
        </h2>
        <SectionScrollRegion
          ref={scrollRef}
          labelledBy="connections-section-title"
        >
          {section.id === "requests" && <RequestsTab />}
          {section.id === "search" && <FindSomeone />}
          {section.id === "connections" && <ConnectionsTab />}
        </SectionScrollRegion>
      </section>
    </div>
  );
}

function LoadingRows() {
  return (
    <div role="status" className="divide-y divide-line">
      <span className="sr-only">Loading people</span>
      {[1, 2].map((item) => (
        <div key={item} className="flex items-center gap-3 px-4 py-3">
          <Skeleton className="size-10 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ListFeedback({
  children,
  onRetry,
}: {
  children: ReactNode;
  onRetry?: () => void;
}) {
  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-4 text-sm text-ink-muted"
      role={onRetry ? "alert" : undefined}
    >
      <p>{children}</p>
      {onRetry && (
        <Button variant="outline" className="settings-action" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

function RequestsTab() {
  const receivedQuery = useReceivedRequests();
  const sentQuery = useSentRequests();
  const received = receivedQuery.data ?? [];
  const sent = sentQuery.data ?? [];

  return (
    <div className="grid gap-4">
      <SettingsPanel title="Received">
        {receivedQuery.isLoading ? (
          <LoadingRows />
        ) : receivedQuery.isError ? (
          <ListFeedback onRetry={() => void receivedQuery.refetch()}>
            Couldn’t load received requests.
          </ListFeedback>
        ) : received.length ? (
          <ul className="divide-y divide-line">
            {received.map((request) => (
              <ReceivedRequestRow key={request.id} request={request} />
            ))}
          </ul>
        ) : (
          <ListFeedback>No incoming requests.</ListFeedback>
        )}
      </SettingsPanel>
      <SettingsPanel title="Sent">
        {sentQuery.isLoading ? (
          <LoadingRows />
        ) : sentQuery.isError ? (
          <ListFeedback onRetry={() => void sentQuery.refetch()}>
            Couldn’t load sent requests.
          </ListFeedback>
        ) : sent.length ? (
          <ul className="divide-y divide-line">
            {sent.map((request) => (
              <SentRequestRow key={request.id} request={request} />
            ))}
          </ul>
        ) : (
          <ListFeedback>No outgoing requests.</ListFeedback>
        )}
      </SettingsPanel>
    </div>
  );
}

function ConnectionsTab() {
  const query = useConnections();
  const connections = query.data ?? [];
  return (
    <SettingsPanel title="Your connections">
      {query.isLoading ? (
        <LoadingRows />
      ) : query.isError ? (
        <ListFeedback onRetry={() => void query.refetch()}>
          Couldn’t load your connections.
        </ListFeedback>
      ) : connections.length ? (
        <ul className="divide-y divide-line">
          {connections.map((connection) => (
            <ConnectionRow key={connection.id} connection={connection} />
          ))}
        </ul>
      ) : (
        <ListFeedback>
          No connections yet.{" "}
          <Link
            to="?section=search"
            className="font-medium text-brand-ink hover:underline"
          >
            Find someone
          </Link>
        </ListFeedback>
      )}
    </SettingsPanel>
  );
}

function connectionProfilePath(publicUserId: string) {
  return `/profile/${encodeURIComponent(publicUserId)}`;
}

function ConnectionPerson({
  user,
  children,
  error,
}: {
  user: ConnectionUser;
  children: ReactNode;
  error?: string;
}) {
  const profile = user.profile;
  const publicUserId = user.publicUserId ?? profile?.publicUserId;
  return (
    <li className="px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <PersonRow
          user={profile ?? { displayName: "Unknown user" }}
          avatarSize={40}
          avatarFallback="initial"
          publicUserId={publicUserId}
          className="min-w-0 flex-1 basis-36 text-sm"
          toliName={profile?.toli?.name}
          secondaryClassName="text-xs"
          secondary={
            <HirotoliId
              publicUserId={publicUserId}
              username={profile?.username}
            />
          }
        />
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      </div>
      {error && (
        <p className="mt-2 text-xs text-danger-ink" role="alert">
          {error}
        </p>
      )}
    </li>
  );
}

function ConnectionRow({ connection }: { connection: Connection }) {
  const [remove, state] = useRemoveConnectionMutation();
  const [confirming, setConfirming] = useState(false);
  const { otherUser } = connection;
  const publicUserId = otherUser.publicUserId ?? otherUser.profile?.publicUserId;
  const name = otherUser.profile?.displayName ?? "Unknown user";

  async function handleRemove() {
    const result = await remove(connection.id);
    if ("data" in result) setConfirming(false);
  }

  return (
    <ConnectionPerson
      user={otherUser}
      error={
        !confirming && state.isError
          ? "Couldn’t remove this connection. Try again."
          : undefined
      }
    >
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="aspect-square rounded-lg px-0 shadow-none max-md:min-h-11"
            aria-label={`Actions for ${name}`}
          >
            <Ellipsis className="size-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {publicUserId && (
            <DropdownMenuItem asChild>
              <Link to={connectionProfilePath(publicUserId)}>
                <UserRound className="size-4" aria-hidden /> View profile
              </Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onSelect={() => {
              state.reset();
              setConfirming(true);
            }}
          >
            <Trash2 className="size-4" aria-hidden /> Remove connection
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {confirming && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!state.isLoading) setConfirming(open);
          }}
          title="Remove connection?"
          description={
            <>
              This will remove <strong>{name}</strong> and your direct message
              conversation.{" "}
              {state.isError && (
                <span role="alert" className="mt-2 block text-danger-ink">
                  Couldn’t remove this connection. Try again.
                </span>
              )}
            </>
          }
          confirmLabel="Remove"
          destructive
          confirming={state.isLoading}
          onConfirm={() => void handleRemove()}
        />
      )}
    </ConnectionPerson>
  );
}

function ReceivedRequestRow({ request }: { request: ConnectionRequest }) {
  const [accept, acceptState] = useAcceptRequestMutation();
  const [decline, declineState] = useRejectRequestMutation();
  const busy = acceptState.isLoading || declineState.isLoading;
  return (
    <ConnectionPerson
      user={request.otherUser}
      error={
        acceptState.isError || declineState.isError
          ? "Couldn’t update this request. Try again."
          : undefined
      }
    >
      <Button
        className="settings-action"
        disabled={busy}
        onClick={() => {
          declineState.reset();
          void accept(request.id);
        }}
      >
        {acceptState.isLoading ? "Accepting…" : "Accept"}
      </Button>
      <Button
        variant="outline"
        className="settings-action"
        disabled={busy}
        onClick={() => {
          acceptState.reset();
          void decline(request.id);
        }}
      >
        {declineState.isLoading ? "Declining…" : "Decline"}
      </Button>
    </ConnectionPerson>
  );
}

function SentRequestRow({ request }: { request: ConnectionRequest }) {
  const [cancel, state] = useCancelRequestMutation();
  return (
    <ConnectionPerson
      user={request.otherUser}
      error={
        state.isError ? "Couldn’t cancel this request. Try again." : undefined
      }
    >
      <span className="text-xs font-medium text-ink-muted">Pending</span>
      <Button
        variant="outline"
        className="settings-action"
        disabled={state.isLoading}
        onClick={() => void cancel(request.id)}
      >
        {state.isLoading ? "Cancelling…" : "Cancel"}
      </Button>
    </ConnectionPerson>
  );
}

function FindSomeone() {
  const [rawQuery, setRawQuery] = useState("");
  const [pointerFocus, setPointerFocus] = useState(false);
  const [search, result, { lastArg }] = useLazySearchUsersQuery();
  const [connect, connectState] = useCreateConnectionRequestMutation();
  const user = result.currentData?.users[0];
  const status = user?.connection?.status;
  const received =
    status === "pending" && user?.connection?.direction === "received";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = rawQuery.trim();
    if (!id) return;
    connectState.reset();
    void search(id);
  }

  return (
    <SettingsPanel
      title="Search by HiRotoli ID"
      description="Enter the exact ID of the person you want to find."
    >
      <form
        onSubmit={handleSubmit}
        className="flex flex-wrap items-center gap-2 p-4"
      >
        <Input
          value={rawQuery}
          onChange={(event) => setRawQuery(event.target.value)}
          placeholder="HT-7K4M9Q2X"
          aria-label="HiRotoli ID"
          autoComplete="off"
          onPointerDown={() => setPointerFocus(true)}
          onBlur={() => setPointerFocus(false)}
          data-pointer-focus={pointerFocus}
          className="min-w-0 flex-1 basis-36 focus-visible:border-line-strong enabled:hover:border-line-strong data-[pointer-focus=true]:focus:outline-none"
        />
        <Button
          type="submit"
          className="settings-action"
          disabled={
            !rawQuery.trim() || result.isFetching || connectState.isLoading
          }
        >
          <Search className="size-4" aria-hidden />{" "}
          {result.isFetching ? "Searching…" : "Find"}
        </Button>
      </form>
      {!result.isUninitialized && (
        <div className="border-t border-line">
          {result.isFetching && !user ? (
            <LoadingRows />
          ) : result.isError ? (
            <ListFeedback onRetry={() => void search(lastArg)}>
              Couldn’t run the search.
            </ListFeedback>
          ) : user ? (
            <ul>
              <ConnectionPerson
                user={user}
                error={
                  connectState.isError
                    ? "status" in connectState.error && connectState.error.status === 429
                      ? "You can send up to 20 friend requests in 24 hours."
                      : "Couldn’t send the request. Try again."
                    : undefined
                }
              >
                {status === "accepted" ? (
                  <span className="text-xs font-medium text-success-ink">
                    Connected
                  </span>
                ) : received ? (
                  <Button asChild variant="outline" className="settings-action">
                    <Link to="/connections">Respond</Link>
                  </Button>
                ) : status === "pending" || connectState.isSuccess ? (
                  <span className="text-xs font-medium text-ink-muted">
                    Requested
                  </span>
                ) : (
                  <Button
                    className="settings-action"
                    disabled={connectState.isLoading || result.isFetching}
                    onClick={() =>
                      void connect({
                        receiverUserId: user.publicUserId ?? user.id,
                      })
                    }
                  >
                    {connectState.isLoading ? "Sending…" : "Connect"}
                  </Button>
                )}
              </ConnectionPerson>
            </ul>
          ) : (
            <ListFeedback>No user found with that ID.</ListFeedback>
          )}
        </div>
      )}
    </SettingsPanel>
  );
}
