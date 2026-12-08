import { Button } from "@/components/ui/button";
import { useState } from "react";
import { ArrowLeftRight, ChevronDown, LogOut, Moon, Settings, Sun, UserRound, UserRoundPlus } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAuthSession, useLogout } from "@/features/auth/api";
import { useThemeMode } from "@/components/theme/theme-toggle";
import { HirotoliId } from "@/components/common/hirotoli-id";
import { UserAvatar } from "@/components/common/user-avatar";
import { ToliBadge } from "@/components/toli/toli-badge";
import { switchBrowserAccount } from "@/lib/browser-account";
import { useBrowserAccountsQuery } from "@/rtk/auth/auth-api";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const actionClassName = "min-h-9 cursor-pointer gap-3 px-2.5 py-1.5 motion-reduce:transition-none pointer-coarse:min-h-11";
const actionIconClassName = "size-4 shrink-0 text-ink-muted";

export function UserMenu({ showName = false }: { showName?: boolean }) {
  const authQuery = useAuthSession();
  const { mutateAsync: logout } = useLogout();
  const { mode, setMode } = useThemeMode();
  const user = authQuery.data?.user;
  const [open, setOpen] = useState(false);
  const { currentData: alternate, isSuccess } = useBrowserAccountsQuery(undefined, {
    skip: !user || !open,
    refetchOnMountOrArgChange: true,
  });

  if (!user) return null;

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // logout mutation handles token clearing regardless
    }
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="plain"
          size="none"
          type="button"
          className={cn(
            "inline-flex shrink-0 items-center transition-colors hover:bg-surface-hover data-[state=open]:bg-brand-soft motion-reduce:transition-none",
            showName
              ? "min-h-9 min-w-0 gap-2 rounded-lg px-2 py-1 text-left pointer-coarse:min-h-11"
              : "size-9 justify-center rounded-full pointer-coarse:size-11",
          )}
          aria-label="User menu"
        >
          <UserAvatar user={user} size={28} fallback="initial" />
          {showName ? (
            <>
              <span className="truncate text-sm font-semibold text-ink">{user.displayName}</span>
              <ChevronDown className="size-3.5 text-ink-muted" aria-hidden />
            </>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        collisionPadding={12}
        className="w-44 max-w-[var(--radix-dropdown-menu-content-available-width)] max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto p-1.5 shadow-lg motion-reduce:animate-none"
      >
        <div className="mb-1.5 flex flex-col items-center rounded-xl bg-brand-soft px-2 py-2.5 text-center">
          <UserAvatar user={user} size={32} fallback="initial" />
          <p className="mt-1 max-w-full truncate text-sm font-semibold text-ink" title={user.displayName}>
            {user.displayName}
          </p>
          <HirotoliId
            publicUserId={user.publicUserId}
            username={user.username}
            className="max-w-full truncate text-[11px] text-ink-muted"
          />
          {user.toli?.name && (
            <ToliBadge name={user.toli.name} className="mt-1 inline-block max-w-full truncate px-1.5 py-0" />
          )}
        </div>

        <DropdownMenuItem asChild className={actionClassName}>
          <Link to="/profile">
            <UserRound className={actionIconClassName} aria-hidden />
            View profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={actionClassName}>
          <Link to="/settings">
            <Settings className={actionIconClassName} aria-hidden />
            Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          className={actionClassName}
          onSelect={(event) => {
            event.preventDefault();
            setMode(mode === "dark" ? "light" : "dark");
          }}
        >
          {mode === "dark" ? <Sun className={actionIconClassName} aria-hidden /> : <Moon className={actionIconClassName} aria-hidden />}
          {mode === "dark" ? "Light mode" : "Dark mode"}
        </DropdownMenuItem>
        <DropdownMenuSeparator className="mx-1.5 my-1" />
        {alternate && (
          <DropdownMenuItem className={actionClassName} onSelect={() => switchBrowserAccount(alternate.slot, alternate.userId)}>
            <ArrowLeftRight className={actionIconClassName} aria-hidden />
            <span className="min-w-0">
              <span className="block">Switch account</span>
              <span className="block truncate text-xs text-ink-muted" title={alternate.displayName}>{alternate.displayName}</span>
            </span>
          </DropdownMenuItem>
        )}
        {isSuccess && !alternate && (
          <DropdownMenuItem asChild className={actionClassName}>
            <Link to="/settings?section=account">
              <UserRoundPlus className={actionIconClassName} aria-hidden />
              Add account
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          className={cn(actionClassName, "text-danger-ink focus:bg-danger-soft focus:text-danger-ink")}
          onSelect={handleLogout}
        >
          <LogOut className="size-4 shrink-0" aria-hidden />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
