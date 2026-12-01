import { Bell } from "lucide-react";
import clsx from "clsx";
import { useAuthSession } from "@/features/auth/api";
import { useUnreadCount } from "@/features/notifications/api";

export function NotificationBellIcon({
  compact = false,
}: {
  compact?: boolean;
}) {
  const authQuery = useAuthSession();
  const { unreadCount } = useUnreadCount(Boolean(authQuery.data));

  return (
    <span className="relative inline-flex">
      <Bell className={compact ? "size-4" : "size-5"} aria-hidden />
      {unreadCount > 0 ? (
        <span
          className={clsx(
            "absolute -right-1.5 -top-1.5 grid place-items-center rounded-full bg-danger px-0.5 font-bold leading-none text-white",
            compact ? "h-3.5 min-w-3.5 text-[10px]" : "h-4 min-w-4 text-[11px]",
          )}
        >
          {unreadCount > 9 ? "9+" : unreadCount}
        </span>
      ) : null}
    </span>
  );
}
