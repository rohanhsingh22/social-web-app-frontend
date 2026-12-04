import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Bell, Inbox, X } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthSession } from "@/features/auth/api";
import { useUnreadCount } from "@/features/notifications/api";
import { NotificationInbox } from "@/features/notifications/notification-inbox";

export function NotificationBell() {
  const { key, state } = useLocation();
  const auth = useAuthSession();
  const { unreadCount } = useUnreadCount(Boolean(auth.data));
  const [panel, setPanel] = useState(() => ({ key, open: state?.openNotifications === true }));
  if (panel.key !== key) {
    setPanel({ key, open: state?.openNotifications === true });
  }

  function setOpen(open: boolean) {
    setPanel({ key, open });
  }

  return (
    <Dialog.Root open={panel.key === key && panel.open} onOpenChange={setOpen} modal={false}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="desktop-tool notification-trigger cursor-pointer"
          aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
          title="Notifications"
        >
          <span className="relative inline-flex">
            <Bell className="size-4" aria-hidden />
            {unreadCount > 0 && (
              <span aria-hidden className="absolute -right-1.5 -top-1.5 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-brand-ink px-0.5 text-[10px] leading-none font-bold text-surface ring-2 ring-surface">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </span>
        </button>
      </Dialog.Trigger>
      <Dialog.Content
        className="notification-dropdown flex flex-col overflow-hidden rounded-2xl border border-line-strong bg-popover text-popover-foreground shadow-[0_16px_48px_var(--overlay)] motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0 motion-safe:data-[state=open]:slide-in-from-top-1"
        aria-describedby={undefined}
      >
        <header className="flex shrink-0 items-center gap-2.5 bg-surface-muted/45 px-3.5 py-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-brand/15 bg-brand-soft text-brand-ink">
            <Inbox className="size-4" aria-hidden />
          </span>
          <Dialog.Title className="font-[family-name:var(--font-display)] text-lg font-semibold tracking-tight">
            Notifications
          </Dialog.Title>
          <Dialog.Close asChild>
            <Button type="button" variant="ghost" size="icon" className="ml-auto" aria-label="Close notifications">
              <X className="size-4" aria-hidden />
            </Button>
          </Dialog.Close>
        </header>
        {auth.isLoading ? (
          <div className="space-y-3 p-4" role="status">
            <span className="sr-only">Checking your session</span>
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : auth.data ? (
          <NotificationInbox key={auth.data.user.id} onNavigate={() => setOpen(false)} />
        ) : (
          <div className="space-y-3 p-4">
            <p className="text-sm text-ink-muted">Sign in to view notifications.</p>
            <Dialog.Close asChild>
              <Button asChild size="sm"><Link to="/login">Sign in</Link></Button>
            </Dialog.Close>
          </div>
        )}
      </Dialog.Content>
    </Dialog.Root>
  );
}
