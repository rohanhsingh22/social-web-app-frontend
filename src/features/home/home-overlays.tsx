import { useState } from "react";
import { HomeFullDialog } from "@/components/home/home-full-dialog";
import { HomeInvitationDialog } from "@/components/home/home-invitation-dialog";
import { HomeJoinRequestDialog } from "@/components/home/home-join-request-dialog";
import { useAuthSession } from "@/features/auth/api";
import { useHomeOffersQuery } from "@/features/home/api";
import { remainingSeconds } from "@/features/home/home-countdown";
import { useHomeSocket } from "@/features/home/use-home-socket";
import type { HomeInvitation, HomeJoinRequest } from "@/types/domain";

export function HomeOverlays() {
  const userId = useAuthSession().data?.user.id;
  return userId ? <HomeOffers key={userId} userId={userId} /> : null;
}

function HomeOffers({ userId }: { userId: string }) {
  useHomeSocket();
  const { currentData } = useHomeOffersQuery(undefined, {
    pollingInterval: 8_000,
    refetchOnMountOrArgChange: true,
  });
  const [dismissed, setDismissed] = useState<Record<string, string>>({});
  const [fullOpen, setFullOpen] = useState(false);

  function visible(offer: HomeInvitation | HomeJoinRequest) {
    return !dismissed[offer.id] && remainingSeconds(offer.expiresAt) > 0;
  }

  // Use the REST state, so reconnecting or missing a Socket.IO push does not
  // lose an offer. Only one prompt is actionable at a time.
  const invitation = currentData?.invitations.find(
    (offer) => offer.inviteeId === userId && visible(offer),
  );
  const joinRequest = currentData?.joinRequests.find(
    (offer) => offer.targetMemberId === userId && visible(offer),
  );
  const first =
    invitation &&
    (!joinRequest || invitation.expiresAt <= joinRequest.expiresAt)
      ? invitation
      : joinRequest;

  function dismiss(offer: HomeInvitation | HomeJoinRequest) {
    setDismissed((previous) => ({
      ...Object.fromEntries(
        Object.entries(previous).filter(
          ([, expiry]) => remainingSeconds(expiry) > 0,
        ),
      ),
      [offer.id]: offer.expiresAt,
    }));
  }

  return (
    <>
      {!fullOpen &&
        first &&
        ("inviteeId" in first ? (
          <HomeInvitationDialog
            key={first.id}
            invitation={first}
            onDone={() => dismiss(first)}
            onFull={() => setFullOpen(true)}
          />
        ) : (
          <HomeJoinRequestDialog
            key={first.id}
            joinRequest={first}
            onDone={() => dismiss(first)}
            onFull={() => setFullOpen(true)}
          />
        ))}
      <HomeFullDialog open={fullOpen} onOpenChange={setFullOpen} />
    </>
  );
}
