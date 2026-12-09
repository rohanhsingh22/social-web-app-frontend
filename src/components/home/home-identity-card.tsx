import { useState } from "react";
import { useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { homeApi } from "@/features/home/api";
import {
  useAcceptRequestMutation,
  useCancelRequestMutation,
  useCreateConnectionRequestMutation,
  useReceivedRequestsQuery,
  useRejectRequestMutation,
  useSentRequestsQuery,
} from "@/rtk/connections/connections-api";
import type { AppDispatch } from "@/store/store";
import type { HomeMember } from "@/types/domain";
import { getIdentityCardState } from "./home-identity";

const actionClass =
  "h-auto min-h-8 w-full justify-start rounded-none border-t border-[#f0c68f]/15 px-2.5 py-1.5 text-left text-xs! font-semibold! whitespace-normal enabled:cursor-pointer hover:bg-white/5 hover:text-white focus-visible:-outline-offset-2! focus-visible:outline-[#ffc37a]! pointer-coarse:min-h-11";
const primaryActionClass = `${actionClass} text-[#ffd09b]`;
const secondaryActionClass = `${actionClass} text-[#f5eee6]`;

export function HomeIdentityActions({
  member,
  expanded,
  onActionComplete,
}: {
  member: HomeMember;
  expanded: boolean;
  onActionComplete: () => void;
}) {
  const state = getIdentityCardState(member);
  const dispatch = useDispatch<AppDispatch>();
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [createRequest] = useCreateConnectionRequestMutation();
  const [acceptRequest] = useAcceptRequestMutation();
  const [rejectRequest] = useRejectRequestMutation();
  const [cancelRequest] = useCancelRequestMutation();
  const received = useReceivedRequestsQuery(undefined, {
    skip: !expanded || state.status !== "request_received",
  });
  const sent = useSentRequestsQuery(undefined, {
    skip: !expanded || state.status !== "request_sent",
  });
  const incomingId = received.data?.find(
    (r) => r.requesterId === member.userId,
  )?.id;
  const outgoingId = sent.data?.find(
    (r) => r.receiverId === member.userId,
  )?.id;
  const profileHref = state.isSelf
    ? "/profile"
    : member.publicUserId && `/profile/${member.publicUserId}`;

  async function run(action: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setFailed(null);
    try {
      await action();
      dispatch(homeApi.util.invalidateTags(["Home", "HomeConnections"]));
      onActionComplete();
    } catch {
      setFailed("That didn't work. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="px-2.5 py-1.5 text-[11px] leading-snug text-[#ded3cc]">
        <p>
          {state.isOwner ? "Home owner" : "Home member"}
          {member.presence === "offline" ? " · Offline" : ""}
        </p>
        {state.status === "connected" && <p>Connected</p>}
        {state.status === "request_sent" && <p>Request sent</p>}
        {failed && (
          <p role="alert" className="mt-1 text-[#ffb0a0]">
            {failed}
          </p>
        )}
      </div>
      {state.actions.includes("view-profile") && profileHref && (
        <Button asChild size="sm" variant="ghost" className={secondaryActionClass}>
          <Link to={profileHref}>Visit profile</Link>
        </Button>
      )}
      {!state.isSelf && member.publicUserId && state.actions.includes("view-profile") && (
        <Button asChild size="sm" variant="ghost" className={secondaryActionClass}>
          <Link to={`/home/${encodeURIComponent(member.publicUserId)}`}>Visit Home</Link>
        </Button>
      )}
      {state.actions.includes("add-connection") && (
        <Button
          size="sm"
          variant="ghost"
          className={primaryActionClass}
          disabled={busy}
          onClick={() =>
            void run(() =>
              createRequest({ receiverUserId: member.userId }).unwrap(),
            )
          }
        >
          Add connection
        </Button>
      )}
      {state.actions.includes("accept-request") && (
        <Button
          size="sm"
          variant="ghost"
          className={primaryActionClass}
          disabled={busy || !incomingId}
          onClick={() =>
            incomingId && void run(() => acceptRequest(incomingId).unwrap())
          }
        >
          Accept request
        </Button>
      )}
      {state.actions.includes("reject-request") && (
        <Button
          size="sm"
          variant="ghost"
          className={secondaryActionClass}
          disabled={busy || !incomingId}
          onClick={() =>
            incomingId && void run(() => rejectRequest(incomingId).unwrap())
          }
        >
          Reject
        </Button>
      )}
      {state.actions.includes("cancel-request") && (
        <Button
          size="sm"
          variant="ghost"
          className={secondaryActionClass}
          disabled={busy || !outgoingId}
          onClick={() =>
            outgoingId && void run(() => cancelRequest(outgoingId).unwrap())
          }
        >
          Cancel request
        </Button>
      )}
    </>
  );
}
