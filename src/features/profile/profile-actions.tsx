import { useState } from "react";
import { BadgeCheck, Ban, Check, Ellipsis, Flag, Trash2, X } from "lucide-react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ReportDialog,
  type ReportTarget,
} from "@/components/safety/report-dialog";
import { useAuthSession } from "@/features/auth/api";
import {
  formatMonthYear,
  PROFILE_ACTION,
} from "@/features/profile/profile-presentation";
import {
  useAcceptRequestMutation,
  useCancelRequestMutation,
  useCreateConnectionRequestMutation,
  useRejectRequestMutation,
  useRemoveConnectionMutation,
} from "@/rtk/connections/connections-api";
import {
  useBlockUserMutation,
  useBlocksQuery,
  useUnblockUserMutation,
} from "@/rtk/safety/safety-api";
import { useSearchUsersQuery } from "@/rtk/users/users-api";
import type { SearchUserConnection } from "@/types/domain";

function formatFriendship(iso: string | null | undefined): string | null {
  if (!iso) {
    return null;
  }
  const elapsed = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(elapsed) || elapsed < 0) {
    return null;
  }
  const days = Math.floor(elapsed / 86400000);
  if (days <= 0) {
    return "Connected today";
  }
  return `Friends for ${days} day${days === 1 ? "" : "s"}`;
}

export function ProfileActions({
  publicUserId,
  username,
}: {
  publicUserId: string;
  username: string;
}) {
  const blocksQuery = useBlocksQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const normalizedPublicUserId = publicUserId.toUpperCase();
  const blocked = (blocksQuery.data ?? []).some(({ blockedUser }) => {
    const blockedId =
      blockedUser.publicUserId ?? blockedUser.profile?.publicUserId;
    return blockedId
      ? blockedId.toUpperCase() === normalizedPublicUserId
      : Boolean(username && blockedUser.profile?.username === username);
  });

  // Like the connections lists, this polls lightly + refetches on mount:
  // the peer's actions (cancel/accept) arrive with no socket push yet.
  const searchQuery = useSearchUsersQuery(publicUserId, {
    pollingInterval: 10_000,
    refetchOnMountOrArgChange: true,
  });
  const connection =
    searchQuery.currentData?.users.find((user) =>
      [user.publicUserId, user.profile.publicUserId].some(
        (id) => id?.toUpperCase() === normalizedPublicUserId,
      ),
    )?.connection ?? null;

  return (
    <div className="flex flex-wrap items-start gap-2">
      {blocked ? (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted px-3 py-1.5 text-xs font-semibold text-ink-muted">
          <Ban className="size-4" aria-hidden /> Blocked
        </span>
      ) : blocksQuery.data ? (
        <ConnectionWidget
          publicUserId={publicUserId}
          connection={connection}
          searchQuery={searchQuery}
        />
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={PROFILE_ACTION}
          disabled={!blocksQuery.isError}
          onClick={() => void blocksQuery.refetch()}
        >
          {blocksQuery.isError ? "Retry loading status" : "Loading..."}
        </Button>
      )}
      <ProfileActionsMenu
        publicUserId={publicUserId}
        blocked={blocked}
        blockActionsDisabled={!blocksQuery.data || blocksQuery.isError}
        connectionId={
          blocksQuery.data && !blocked && connection?.status === "accepted"
            ? connection.id
            : undefined
        }
      />
    </div>
  );
}

function ConnectionWidget({
  publicUserId,
  connection,
  searchQuery,
}: {
  publicUserId: string;
  connection: SearchUserConnection | null;
  searchQuery: ReturnType<typeof useSearchUsersQuery>;
}) {
  const [createRequest, createState] = useCreateConnectionRequestMutation();
  const [acceptRequest, acceptState] = useAcceptRequestMutation();
  const [rejectRequest, rejectState] = useRejectRequestMutation();
  const [cancelRequest, cancelState] = useCancelRequestMutation();
  const [error, setError] = useState<string | null>(null);

  const authQuery = useAuthSession();
  const sessionPublicId = authQuery.data?.user?.publicUserId;
  const isSelf =
    Boolean(sessionPublicId) &&
    publicUserId.toUpperCase() === sessionPublicId!.toUpperCase();

  const busy =
    createState.isLoading ||
    acceptState.isLoading ||
    rejectState.isLoading ||
    cancelState.isLoading ||
    searchQuery.isFetching;

  async function run(action: () => Promise<unknown>, fallbackError: string) {
    setError(null);
    try {
      await action();
      // accept/reject/cancel only invalidate ["Connections"], so refresh the
      // status lookup explicitly (create already invalidates UserSearch too;
      // a second refresh is harmless).
      await searchQuery.refetch();
    } catch (failure) {
      const response = failure as { data?: { message?: string } } | null;
      setError(response?.data?.message === "CONNECTION_REQUESTS_DISABLED"
        ? "This person has turned off connection requests." : fallbackError);
      await searchQuery.refetch();
    }
  }

  const loading = searchQuery.isLoading && !connection;

  // Never show connection actions for yourself (e.g. opening your own
  // /profile/:publicUserId link).
  if (isSelf) {
    return null;
  }

  if (loading) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled
        className={PROFILE_ACTION}
      >
        Loading...
      </Button>
    );
  }

  // No row, or a dead row (declined/cancelled/blocked) — a fresh request
  // reuses the row server-side.
  if (
    !connection ||
    connection.status === "rejected" ||
    connection.status === "cancelled" ||
    connection.status === "blocked"
  ) {
    return (
      <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
        <Button
          type="button"
          disabled={busy}
          size="sm"
          className={PROFILE_ACTION}
          onClick={() =>
            void run(
              () => createRequest({ receiverUserId: publicUserId }).unwrap(),
              "Could not send the request. Please try again.",
            )
          }
        >
          {createState.isLoading ? "Sending..." : "Connect"}
        </Button>
        {error ? (
          <p
            className="max-w-55 text-xs text-danger-ink sm:text-right"
            role="alert"
          >
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  if (connection.status === "accepted") {
    const duration = formatFriendship(
      connection.updatedAt ?? connection.createdAt,
    );
    const since = formatMonthYear(
      connection.updatedAt ?? connection.createdAt ?? undefined,
    );
    return (
      <div className="flex shrink-0 flex-col items-stretch gap-1.5 sm:items-end">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1.5 text-xs font-semibold text-success-ink">
          <BadgeCheck className="h-4 w-4" aria-hidden />
          Connected
        </span>
        {duration || since ? (
          <p className="text-[11px] text-ink-subtle">
            {duration}
            {duration && since ? " · " : ""}
            {since ? `since ${since}` : ""}
          </p>
        ) : null}
      </div>
    );
  }

  // Pending request.
  if (connection.direction === "received") {
    return (
      <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
        <div className="flex gap-2">
          <Button
            type="button"
            disabled={busy}
            size="sm"
            className={PROFILE_ACTION}
            onClick={() =>
              void run(
                () => acceptRequest(connection.id).unwrap(),
                "Could not accept the request. Please try again.",
              )
            }
          >
            {acceptState.isLoading ? "Accepting..." : "Accept"}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            size="sm"
            className={PROFILE_ACTION}
            onClick={() =>
              void run(
                () => rejectRequest(connection.id).unwrap(),
                "Could not decline the request. Please try again.",
              )
            }
          >
            Decline
          </Button>
        </div>
        <p className="text-[11px] text-ink-subtle">Wants to connect with you</p>
        {error ? (
          <p
            className="max-w-55 text-xs text-danger-ink sm:text-right"
            role="alert"
          >
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        <span role="status" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-success-soft bg-success-soft px-3 text-xs font-semibold text-success-ink">
          <Check className="h-4 w-4" aria-hidden />
          Request sent
        </span>
        <Button
          variant="outline"
          size="sm"
          type="button"
          disabled={busy}
          onClick={() =>
            void run(
              () => cancelRequest(connection.id).unwrap(),
              "Could not cancel the request. Please try again.",
            )
          }
          className={PROFILE_ACTION}
        >
          <X className="h-3 w-3" aria-hidden />
          {cancelState.isLoading ? "Cancelling..." : "Cancel request"}
        </Button>
      </div>
      {error ? (
        <p
          className="max-w-55 text-xs text-danger-ink sm:text-right"
          role="alert"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

function ProfileActionsMenu({
  publicUserId,
  blocked,
  blockActionsDisabled,
  connectionId,
}: {
  publicUserId: string;
  blocked: boolean;
  blockActionsDisabled: boolean;
  connectionId?: string;
}) {
  const [blockUser, blockState] = useBlockUserMutation();
  const [unblockUser, unblockState] = useUnblockUserMutation();
  const [removeConnection, removeState] = useRemoveConnectionMutation();
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [connectionToRemove, setConnectionToRemove] = useState<string | null>(
    null,
  );
  const [error, setError] = useState("");
  const busy =
    blockState.isLoading || unblockState.isLoading || removeState.isLoading;

  async function handleRemove(id: string) {
    const result = await removeConnection(id);
    if ("data" in result) setConnectionToRemove(null);
  }

  async function setBlocked(next: boolean) {
    setError("");
    try {
      if (next) {
        await blockUser({ blockedUserId: publicUserId }).unwrap();
      } else {
        await unblockUser(publicUserId).unwrap();
      }
    } catch {
      setError(
        next
          ? "Couldn’t block this user. Try again."
          : "Couldn’t unblock this user. Try again.",
      );
    } finally {
      setConfirmBlock(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="aspect-square rounded-lg px-0 shadow-none max-md:min-h-11 pointer-coarse:min-h-11"
            aria-label="Profile actions"
            disabled={busy}
          >
            <Ellipsis className="size-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {connectionId && (
            <DropdownMenuItem
              onSelect={() => {
                removeState.reset();
                setConnectionToRemove(connectionId);
              }}
            >
              <Trash2 className="size-4" aria-hidden /> Remove connection
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onSelect={() => setReportTarget({ targetUserId: publicUserId })}
          >
            <Flag className="size-4" aria-hidden /> Report user
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={blockActionsDisabled}
            onSelect={() =>
              blocked ? void setBlocked(false) : setConfirmBlock(true)
            }
          >
            <Ban className="size-4" aria-hidden />{" "}
            {blocked ? "Unblock user" : "Block user"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {error && (
        <p
          className="max-w-48 text-xs text-danger-ink sm:text-right"
          role="alert"
        >
          {error}
        </p>
      )}
      <ReportDialog
        target={reportTarget}
        title="Report this user"
        onClose={() => setReportTarget(null)}
      />
      {connectionToRemove && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open && !removeState.isLoading) setConnectionToRemove(null);
          }}
          title="Remove connection?"
          description={
            <>
              This will remove this connection and your direct message
              conversation.
              {removeState.isError && (
                <span role="alert" className="mt-2 block text-danger-ink">
                  Couldn’t remove this connection. Try again.
                </span>
              )}
            </>
          }
          confirmLabel="Remove"
          destructive
          confirming={removeState.isLoading}
          onConfirm={() => void handleRemove(connectionToRemove)}
        />
      )}
      {confirmBlock && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!busy) setConfirmBlock(open);
          }}
          title="Block this user?"
          description="You can unblock them in Privacy & safety settings."
          confirmLabel="Block user"
          destructive
          confirming={busy}
          onConfirm={() => void setBlocked(true)}
        />
      )}
    </div>
  );
}
