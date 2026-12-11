import { Button } from "@/components/ui/button";
import { useState, type ReactElement, type ReactNode, type Ref } from "react";
import { Gift, House, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { HirotoliId } from "@/components/common/hirotoli-id";
import {
  UserAvatar,
  type AvatarFallbackStyle,
  type AvatarUser,
} from "@/components/common/user-avatar";
import { ToliBadge } from "@/components/toli/toli-badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { GiftDialog } from "@/features/gifts/gift-ui";

export function UserProfileMenu({
  user,
  publicUserId,
  toliName,
  trigger,
  side = "right",
  align = "start",
  sideOffset = 6,
  profilePath = publicUserId
    ? `/profile/${encodeURIComponent(publicUserId)}`
    : undefined,
  beforeProfile,
  giftMessageId,
  avatarFallback,
  children,
  showVisitProfile = true,
}: {
  user: AvatarUser;
  publicUserId?: string;
  toliName?: string | null;
  trigger: ReactElement;
  side?: "left" | "right";
  align?: "start" | "end";
  sideOffset?: number;
  profilePath?: string;
  beforeProfile?: ReactNode;
  giftMessageId?: string;
  avatarFallback?: AvatarFallbackStyle;
  children?: ReactNode;
  showVisitProfile?: boolean;
}) {
  const [giftOpen, setGiftOpen] = useState(false);
  const canGift = Boolean(giftMessageId && publicUserId);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
        <DropdownMenuContent
          side={side}
          sideOffset={sideOffset}
          onCloseAutoFocus={(event) => {
            if (giftOpen) event.preventDefault();
          }}
          align={align}
          className="w-48 p-1 shadow-lg"
        >
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-xl bg-surface-muted p-2">
            <UserAvatar user={user} size={32} fallback={avatarFallback} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p
                  className="min-w-0 truncate text-sm leading-[18px] font-semibold text-ink"
                  title={user.displayName}
                >
                  {user.displayName}
                </p>
                {toliName && (
                  <ToliBadge name={toliName} className="shrink-0 px-1.5 py-0" />
                )}
              </div>
              <p className="truncate text-[11px] leading-[14px] text-ink-muted">
                <HirotoliId
                  publicUserId={publicUserId}
                  username={user.username}
                />
              </p>
            </div>
          </div>
          {beforeProfile}
          {canGift && (
            <DropdownMenuItem
              className="cursor-pointer text-xs"
              onSelect={() => setGiftOpen(true)}
            >
              <Gift className="size-3.5 text-ink-muted" aria-hidden />
              Send a gift
            </DropdownMenuItem>
          )}
          {profilePath && showVisitProfile && (
            <DropdownMenuItem
              asChild
              className="mt-1 min-h-8 cursor-pointer py-1.5 text-xs pointer-coarse:min-h-11"
            >
              <Link to={profilePath}>
                <UserRound className="size-3.5 text-ink-muted" aria-hidden />
                Visit profile
              </Link>
            </DropdownMenuItem>
          )}
          {publicUserId && profilePath && profilePath !== "/profile" && (
            <DropdownMenuItem
              asChild
              className="min-h-8 cursor-pointer py-1.5 text-xs pointer-coarse:min-h-11"
            >
              <Link to={`/home/${encodeURIComponent(publicUserId)}`}>
                <House className="size-3.5 text-ink-muted" aria-hidden />
                Visit Home
              </Link>
            </DropdownMenuItem>
          )}
          {children}
        </DropdownMenuContent>
      </DropdownMenu>
      {canGift && giftMessageId && publicUserId && (
        <GiftDialog
          target={{
            recipientPublicId: publicUserId,
            source: "channel",
            sourceId: giftMessageId,
          }}
          name={user.displayName || "this user"}
          open={giftOpen}
          onOpenChange={setGiftOpen}
        />
      )}
    </>
  );
}

export function ProfileAvatar({
  user,
  publicUserId = user.publicUserId,
  toliName = user.toli?.name,
  size,
  fallback,
  triggerClassName,
  triggerRef,
  children,
  showVisitProfile = true,
}: {
  user: AvatarUser & {
    publicUserId?: string | null;
    toli?: { name: string } | null;
  };
  publicUserId?: string | null;
  toliName?: string | null;
  size?: number;
  fallback?: AvatarFallbackStyle;
  triggerClassName?: string;
  triggerRef?: Ref<HTMLButtonElement>;
  children?: ReactNode;
  showVisitProfile?: boolean;
}) {
  const avatar = <UserAvatar user={user} size={size} fallback={fallback} />;
  if (!publicUserId && !children) {
    return avatar;
  }

  return (
    <UserProfileMenu
      user={user}
      showVisitProfile={showVisitProfile}
      publicUserId={publicUserId ?? undefined}
      toliName={toliName}
      avatarFallback={fallback === "icon" ? fallback : undefined}
      trigger={
        <Button
          variant="plain"
          size="none"
          ref={triggerRef}
          type="button"
          aria-label={`Profile actions for ${user.displayName || user.username || "Unknown user"}`}
          className={cn(
            "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
            triggerClassName,
          )}
        >
          {avatar}
        </Button>
      }
    >
      {children}
    </UserProfileMenu>
  );
}
