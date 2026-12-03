import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import type { AvatarFallbackStyle, AvatarUser } from "@/components/common/user-avatar";
import { ProfileAvatar } from "@/components/common/user-profile-menu";
import { ToliBadge } from "@/components/toli/toli-badge";

type PersonRowProps = {
  user: AvatarUser;
  avatarSize?: number;
  avatarFallback?: AvatarFallbackStyle;
  publicUserId?: string | null;
  rowLink?: {
    to: string;
    onClick?: () => void;
    current?: boolean;
  };
  toliName?: string | null;
  secondary?: ReactNode;
  secondaryClassName?: string;
  trailing?: ReactNode;
  className?: string;
};

/** Shared identity row: avatar + displayName + optional Toli badge + secondary text + trailing actions.
 * Canonical component per §5 (Appendix G). Used by connections, conversation list,
 * profile cards and member lists to eliminate duplicated identity markup.
 */
export function PersonRow({
  user,
  avatarSize = 40,
  avatarFallback = "showcase",
  publicUserId,
  rowLink,
  toliName,
  secondary,
  secondaryClassName,
  trailing,
  className,
}: PersonRowProps) {
  const displayName = user.displayName || user.username || "Unknown user";
  const identity = (
    <>
      <p className="flex flex-wrap items-center gap-2 truncate font-semibold text-ink">
        {displayName}
        {toliName ? <ToliBadge name={toliName} /> : null}
      </p>
      {secondary ? (
        <p className={cn("truncate text-sm text-ink-muted", secondaryClassName)}>
          {secondary}
        </p>
      ) : null}
    </>
  );

  return (
    <div className={cn("flex items-center gap-3", rowLink && "relative isolate", className)}>
      <ProfileAvatar
        user={user}
        publicUserId={publicUserId}
        toliName={toliName}
        size={avatarSize}
        fallback={avatarFallback}
        triggerClassName={rowLink ? "relative z-[1]" : undefined}
      />
      {rowLink ? (
        <Link
          to={rowLink.to}
          onClick={rowLink.onClick}
          aria-current={rowLink.current ? "page" : undefined}
          className="min-w-0 flex-1 rounded-lg after:absolute after:inset-0 after:rounded-[inherit] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-brand"
        >
          {identity}
        </Link>
      ) : (
        <div className="min-w-0 flex-1">{identity}</div>
      )}

      {trailing ? (
        <div className={cn("flex shrink-0 items-center gap-2", rowLink && "relative z-[1]")}>
          {trailing}
        </div>
      ) : null}
    </div>
  );
}
