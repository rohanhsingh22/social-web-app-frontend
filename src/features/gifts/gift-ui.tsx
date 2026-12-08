import { useRef, useState } from "react";
import {
  CalendarDays,
  Check,
  Coins,
  Gift,
  Heart,
  ShieldCheck,
  ThumbsUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  type GiftTarget,
  useClaimGiftCoinsMutation,
  useGiftDashboardQuery,
  useGiftProfileQuery,
  useSendGiftMutation,
  useSetGiftPrivacyMutation,
} from "@/rtk/gifts/gifts-api";

function giftError(error: unknown) {
  const data = (error as { data?: { code?: string } })?.data;
  switch (data?.code) {
    case "GIFT_ACCESS_DENIED":
    case "GIFT_RECIPIENT_NOT_FOUND":
      return "Gifting is unavailable for this person here.";
    case "GIFT_ACCOUNT_RESTRICTED":
      return "Your account cannot send gifts or claim coins right now.";
    case "INSUFFICIENT_EVENT_COINS":
      return "You need more Event Coins for this gift.";
    case "GIFT_DAILY_LIMIT":
      return "You’ve reached a daily gift limit. Try again tomorrow.";
    case "WEEKLY_ACTIVITY_INCOMPLETE":
      return "Chat on two different days this week to earn your coins.";
    default:
      return "Something went wrong. Try again.";
  }
}

export function GiftDialog({
  target,
  name,
  open,
  onOpenChange,
}: {
  target: GiftTarget;
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <GiftDialogContent target={target} name={name} />}
    </Dialog>
  );
}

function GiftDialogContent({
  target,
  name,
}: {
  target: GiftTarget;
  name: string;
}) {
  const dashboard = useGiftDashboardQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const [send, sendState] = useSendGiftMutation();
  const [choice, setChoice] = useState<string>();
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const attempt = useRef<{ key: string; id: string } | null>(null);
  const inFlight = useRef(false);
  const option = dashboard.data?.catalog.find(({ key }) => key === choice);

  async function submit() {
    if (!option || sent || inFlight.current) return;
    inFlight.current = true;
    setError("");
    if (attempt.current?.key !== option.key)
      attempt.current = { key: option.key, id: crypto.randomUUID() };
    try {
      await send({
        ...target,
        giftKey: option.key,
        requestId: attempt.current.id,
      }).unwrap();
      setSent(true);
    } catch (failure) {
      setError(giftError(failure));
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <DialogContent
      closeDisabled={sendState.isLoading}
      onEscapeKeyDown={(event) => {
        if (inFlight.current) event.preventDefault();
      }}
      onInteractOutside={(event) => {
        if (inFlight.current) event.preventDefault();
      }}
    >
      <DialogTitle>Send a gift to {name}</DialogTitle>
      <DialogDescription>
        Use Event Coins to send appreciation.
      </DialogDescription>
      {sent ? (
        <p role="status" className="text-success-ink">
          Gift sent.
        </p>
      ) : (
        <>
          {dashboard.data && (
            <>
              <p className="text-sm font-medium">
                {dashboard.data.balance} Event Coins available
              </p>
              <div
                className="grid grid-cols-3 gap-2"
                role="group"
                aria-label="Choose a gift"
              >
                {dashboard.data.catalog.map((gift) => (
                  <Button
                    key={gift.key}
                    type="button"
                    variant={choice === gift.key ? "default" : "outline"}
                    aria-pressed={choice === gift.key}
                    disabled={sendState.isLoading}
                    className="h-auto min-w-0 flex-col whitespace-normal px-2 py-3"
                    onClick={() => {
                      setChoice(gift.key);
                      setError("");
                    }}
                  >
                    <span aria-hidden className="text-xl">
                      {gift.icon}
                    </span>
                    <span>{gift.label}</span>
                    <span className="text-xs">{gift.cost} coins</span>
                  </Button>
                ))}
              </div>
              {option && option.cost > dashboard.data.balance && (
                <p className="text-sm text-ink-muted">
                  Earn more Event Coins from the weekly activity in the Gifts
                  tab on your profile.
                </p>
              )}
              <Button
                type="button"
                onClick={() => void submit()}
                disabled={
                  !option ||
                  option.cost > dashboard.data.balance ||
                  sendState.isLoading
                }
              >
                {sendState.isLoading ? "Sending gift…" : "Send gift"}
              </Button>
            </>
          )}
          {dashboard.isLoading && <p role="status">Loading gifts…</p>}
          {dashboard.isError && (
            <Button variant="outline" onClick={() => void dashboard.refetch()}>
              Retry loading gifts
            </Button>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger-ink">
              {error}
            </p>
          )}
        </>
      )}
    </DialogContent>
  );
}

export function GiftButton({
  target,
  name,
  compact = false,
}: {
  target: GiftTarget;
  name: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        size={compact ? "icon" : "sm"}
        variant={compact ? "ghost" : "outline"}
        className={compact ? "size-7 shrink-0" : undefined}
        aria-label={`Send a gift to ${name}`}
        title={compact ? "Send a gift" : undefined}
        onClick={() => setOpen(true)}
      >
        <Gift className="size-4" aria-hidden />
        {!compact && "Send a gift"}
      </Button>
      <GiftDialog
        target={target}
        name={name}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}

export function ProfileGifts({
  isOwn,
  publicId,
  name,
}: {
  isOwn: boolean;
  publicId?: string;
  name: string;
}) {
  const dashboard = useGiftDashboardQuery(undefined, {
    skip: !isOwn,
    refetchOnMountOrArgChange: true,
  });
  const profile = useGiftProfileQuery(publicId ?? "", {
    skip: isOwn || !publicId,
    refetchOnMountOrArgChange: true,
  });
  const [claim, claimState] = useClaimGiftCoinsMutation();
  const [privacy, privacyState] = useSetGiftPrivacyMutation();
  const [error, setError] = useState("");
  const data = dashboard.currentData;
  const totals = isOwn ? data?.totals : profile.currentData?.totals;
  const canSend = !isOwn && publicId && profile.currentData?.canSend;

  const giftQuery = isOwn ? dashboard : profile;

  async function save(operation: () => Promise<unknown>) {
    setError("");
    try {
      await operation();
    } catch (failure) {
      setError(giftError(failure));
    }
  }

  if (giftQuery.isLoading) {
    return (
      <div className="grid gap-3" role="status">
        <span className="sr-only">Loading gifts</span>
        <Skeleton className="h-40 rounded-2xl" />
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (giftQuery.isError && !giftQuery.currentData) {
    return (
      <div className="grid justify-items-start gap-3 rounded-2xl border border-line bg-surface p-5">
        <p className="text-sm text-ink-muted">Couldn’t load gifts.</p>
        <Button
          type="button"
          variant="outline"
          onClick={() => void giftQuery.refetch()}
        >
          Retry loading gifts
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-4" aria-label="Profile gifts">
      {isOwn && data && (
        <section className="relative isolate overflow-hidden rounded-2xl border border-line bg-brand-soft p-5 sm:p-6">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-11 -top-18 -z-10 size-56 rounded-full border-[24px] border-brand/10 sm:size-64"
          />
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-brand-ink">
                Event Coins
              </h3>
              <p className="mt-1 text-4xl leading-none font-bold tracking-tight tabular-nums text-ink sm:text-5xl">
                {data.balance.toLocaleString()}
              </p>
              <p className="mt-2 text-sm text-ink-muted">
                Available to spend on gifts
              </p>
            </div>
            <div className="grid size-13 shrink-0 place-items-center rounded-2xl bg-surface text-brand-ink shadow-sm sm:size-16">
              <Coins className="size-6 sm:size-8" aria-hidden />
            </div>
          </div>
        </section>
      )}

      {totals ? (
        <dl className="grid grid-cols-2 gap-3">
          <div className="grid content-start gap-2 rounded-2xl border border-line bg-surface p-4">
            <dt className="flex items-center gap-2 text-xs font-medium text-ink-muted sm:text-sm">
              <Gift className="size-4 shrink-0 text-brand-ink" aria-hidden />
              Gifts received
            </dt>
            <dd className="text-2xl font-bold tracking-tight tabular-nums text-ink">
              {totals.count.toLocaleString()}
            </dd>
          </div>
          <div className="grid content-start gap-2 rounded-2xl border border-line bg-surface p-4">
            <dt className="flex items-center gap-2 text-xs font-medium text-ink-muted sm:text-sm">
              <Heart className="size-4 shrink-0 text-brand-ink" aria-hidden />
              Appreciation points
            </dt>
            <dd className="text-2xl font-bold tracking-tight tabular-nums text-ink">
              {totals.points.toLocaleString()}
            </dd>
          </div>
        </dl>
      ) : !isOwn && !canSend ? (
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-5">
          <Gift className="size-5 shrink-0 text-ink-muted" aria-hidden />
          <p className="text-sm text-ink-muted">
            No gift totals are shared on this profile.
          </p>
        </div>
      ) : null}

      {canSend && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink">
              <Gift className="size-5" aria-hidden />
            </div>
            <div className="min-w-0">
              <h3 className="break-words text-sm font-semibold text-ink">
                Send a gift to {name}
              </h3>
              <p className="text-sm text-ink-muted">
                Choose a gift using Event Coins.
              </p>
            </div>
          </div>
          <GiftButton
            target={{ source: "profile", recipientPublicId: publicId }}
            name={name}
          />
        </section>
      )}

      {isOwn && data && (
        <>
          <section className="grid gap-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
            <header className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink">
                  <CalendarDays className="size-5" aria-hidden />
                </div>
                <div>
                  <h3 className="font-semibold text-ink">Weekly chat reward</h3>
                  <p className="mt-0.5 text-sm text-ink-muted">
                    Chat in a channel or Home on {data.activity.requiredDays}{" "}
                    different days.
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-warning-soft px-2.5 py-1 text-xs font-semibold text-warning-ink">
                <Coins className="size-3.5" aria-hidden /> +
                {data.activity.reward} coins
              </span>
            </header>
            <div className="grid gap-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-ink">
                  {data.activity.days} of {data.activity.requiredDays} days
                  complete
                </span>
                <span className="text-ink-muted">Resets Monday, 00:00 UTC</span>
              </div>
              <progress
                aria-label="Weekly chat activity"
                value={data.activity.days}
                max={data.activity.requiredDays}
                className="h-2 w-full appearance-none overflow-hidden rounded-full bg-surface-muted [&::-webkit-progress-bar]:bg-surface-muted [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-brand [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-brand"
              />
            </div>
            {data.activity.claimed ? (
              <p className="flex items-center gap-1.5 text-sm font-medium text-success-ink">
                <Check className="size-4" aria-hidden /> Claimed this week
              </p>
            ) : (
              <Button
                type="button"
                size="sm"
                className="justify-self-start"
                disabled={
                  claimState.isLoading ||
                  data.activity.days < data.activity.requiredDays
                }
                onClick={() => void save(() => claim().unwrap())}
              >
                {claimState.isLoading ? "Claiming…" : "Claim weekly coins"}
              </Button>
            )}
          </section>
          <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="flex items-start gap-3 p-4">
              <ThumbsUp
                className="mt-0.5 size-4 shrink-0 text-brand-ink"
                aria-hidden
              />
              <div>
                <h3 className="text-sm font-semibold text-ink">
                  Reaction rewards
                </h3>
                <p className="mt-0.5 text-sm text-ink-muted">
                  Earn 1 coin for each person’s first thumbs-up on your message.
                </p>
              </div>
            </div>
            <label className="flex items-center gap-3 p-4">
              <ShieldCheck
                className="size-4 shrink-0 text-brand-ink"
                aria-hidden
              />
              <span className="min-w-0 flex-1 text-sm font-medium text-ink">
                Show gift totals on my profile
              </span>
              <Switch
                checked={data.showGiftTotals}
                disabled={privacyState.isLoading}
                onCheckedChange={(checked) =>
                  void save(() => privacy(checked).unwrap())
                }
              />
            </label>
          </div>
        </>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger-ink"
        >
          {error}
        </p>
      )}
    </div>
  );
}
