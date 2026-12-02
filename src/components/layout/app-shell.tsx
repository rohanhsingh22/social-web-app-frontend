import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Bell,
  Home,
  Lightbulb,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  UsersRound,
} from "lucide-react";
import logoDark from "@/assets/app-logo/HiRotili Logo Dark.png";
import logoLight from "@/assets/app-logo/HiRotoli Logo Light.png";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { UserMenu } from "@/components/layout/user-menu";
import { ChannelList } from "@/features/channels/channel-list";
import { useChannels } from "@/features/channels/api";
import { useAuthSession } from "@/features/auth/api";
import { useMyToliChannel } from "@/features/toli/api";
import { useNotificationsSocket } from "@/features/notifications/use-notifications-socket";
import { HomeOverlays } from "@/features/home/home-overlays";
import { NotificationBellIcon } from "@/features/notifications/notification-bell";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const SIDEBAR_STORAGE_KEY = "hirotoli-sidebar-collapsed";
const SIDEBAR_CONTROL =
  "grid size-9 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-brand-ink pointer-coarse:size-11";

function readSidebarPreference(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

const navItems = [
  { href: "/home", label: "Home", shortLabel: "Home", icon: Home },
  {
    href: "/messages",
    label: "Messages",
    shortLabel: "Chats",
    icon: MessageSquare,
  },
  {
    href: "/thoughts",
    label: "Thoughts",
    shortLabel: "Thoughts",
    icon: Lightbulb,
  },
  {
    href: "/connections",
    label: "Connections",
    shortLabel: "Connect",
    icon: UsersRound,
  },
  {
    href: "/notifications",
    label: "Notifications",
    shortLabel: "Alerts",
    icon: Bell,
    bell: true,
  },
  {
    href: "/settings",
    label: "Settings",
    shortLabel: "Settings",
    icon: Settings,
  },
];

function isCurrentDestination(pathname: string, href: string) {
  return (
    pathname === href || (href !== "/home" && pathname.startsWith(`${href}/`))
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(readSidebarPreference);
  const channelSectionRef = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const channelsQuery = useChannels();
  const channels = channelsQuery.data ?? [];
  const authQuery = useAuthSession();
  const profile = authQuery.data?.profile;
  // A member's Toli room lives outside the public list, so the sidebar must
  // fetch and pass it explicitly — otherwise desktop never shows "My Toli".
  // Gate on the nested ref or the scalar id (session shapes vary).
  const hasToli = Boolean(profile?.toli ?? profile?.toliId);
  const showToliChannel =
    pathname.replace(/\/$/, "") !== "/home" &&
    Boolean(authQuery.data) &&
    hasToli;
  const toliChannelQuery = useMyToliChannel(showToliChannel);
  const toliChannel = showToliChannel ? (toliChannelQuery.data ?? null) : null;
  // Global push listener for connection/notification changes.
  useNotificationsSocket(Boolean(authQuery.data));

  function toggleSidebar() {
    const next = !collapsed;
    setCollapsed(next);
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
    } catch {
      // The current view can still toggle when storage is unavailable.
    }
  }

  const activeSlug =
    pathname === "/"
      ? (channels.find((c) => c.isDefault)?.slug ?? "")
      : pathname.startsWith("/channels/")
        ? pathname.replace("/channels/", "")
        : "";
  const hasActiveChannel =
    channels.some((channel) => channel.slug === activeSlug) ||
    toliChannel?.slug === activeSlug;
  useEffect(() => {
    if (!collapsed || !hasActiveChannel) return;
    const current = channelSectionRef.current?.querySelector(
      '[aria-current="page"]',
    );
    if (current?.getClientRects().length)
      current.scrollIntoView({ block: "nearest" });
  }, [collapsed, activeSlug, hasActiveChannel]);

  const sidebarAction = collapsed ? "Expand sidebar" : "Collapse sidebar";

  return (
    <div className="min-h-dvh bg-background text-ink lg:flex lg:h-dvh lg:overflow-hidden">
      {/* z-30: app chrome always sits above 3D DOM overlays (drei <Html>
          labels render up to z-10 with no local stacking context). */}
      <TooltipProvider delayDuration={350}>
        <aside
          aria-label="HiRotoli sidebar"
          className={clsx(
            "group/sidebar relative z-30 hidden min-h-0 shrink-0 flex-col border-r border-line bg-surface motion-safe:transition-[width] motion-safe:duration-200 motion-safe:ease-out lg:flex",
            collapsed ? "w-14" : "w-56",
          )}
        >
          <div
            className={clsx(
              "flex h-14 shrink-0 items-center px-2",
              collapsed ? "justify-center" : "justify-between gap-2",
            )}
          >
            {!collapsed && (
              <Link
                to="/"
                className="flex min-h-9 min-w-0 items-center gap-2 rounded-lg px-1.5 focus-visible:outline-2 focus-visible:outline-brand-ink pointer-coarse:min-h-11"
              >
                <img
                  src={logoLight}
                  alt=""
                  className="size-7 shrink-0 rounded-md object-cover dark:hidden"
                />
                <img
                  src={logoDark}
                  alt=""
                  className="hidden size-7 shrink-0 rounded-md object-cover dark:block"
                />
                <span className="truncate text-[15px] font-bold tracking-tight">
                  HiRotoli
                </span>
              </Link>
            )}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={sidebarAction}
                  aria-expanded={!collapsed}
                  aria-controls="desktop-sidebar-navigation"
                  onClick={toggleSidebar}
                  className={clsx(
                    SIDEBAR_CONTROL,
                    collapsed
                      ? "group/expand group-hover/sidebar:bg-surface-muted focus-visible:bg-surface-muted"
                      : "bg-surface-muted",
                  )}
                >
                  {collapsed ? (
                    <>
                      <span
                        className="group-hover/sidebar:hidden group-focus-visible/expand:hidden"
                        aria-hidden
                      >
                        <img
                          src={logoLight}
                          alt=""
                          className="size-7 rounded-md object-cover dark:hidden"
                        />
                        <img
                          src={logoDark}
                          alt=""
                          className="hidden size-7 rounded-md object-cover dark:block"
                        />
                      </span>
                      <PanelLeftOpen
                        size={17}
                        className="hidden group-hover/sidebar:block group-focus-visible/expand:block"
                        aria-hidden
                      />
                    </>
                  ) : (
                    <PanelLeftClose size={17} aria-hidden />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent
                side={collapsed ? "right" : "bottom"}
                sideOffset={8}
              >
                {sidebarAction}
              </TooltipContent>
            </Tooltip>
          </div>

          <div
            id="desktop-sidebar-navigation"
            className="sidebar-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain"
          >
            <nav
              className={clsx(
                "grid gap-0.5 pb-2",
                collapsed ? "justify-items-center px-1" : "px-2",
              )}
              aria-label="Main navigation"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isCurrentDestination(pathname, item.href);
                return (
                  <Tooltip key={item.href}>
                    <TooltipTrigger asChild>
                      <Link
                        to={item.href}
                        aria-label={collapsed ? item.label : undefined}
                        aria-current={active ? "page" : undefined}
                        className={clsx(
                          "relative flex min-h-9 items-center gap-2.5 rounded-lg text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-ink pointer-coarse:min-h-11",
                          collapsed
                            ? "w-9 justify-center pointer-coarse:w-11"
                            : "px-2.5",
                          active
                            ? "bg-brand-soft text-brand-ink before:absolute before:inset-y-2.5 before:left-0 before:w-0.5 before:rounded-full before:bg-brand-ink"
                            : "text-ink-muted hover:bg-surface-hover hover:text-ink",
                        )}
                      >
                        {"bell" in item && item.bell ? (
                          <NotificationBellIcon compact />
                        ) : (
                          <Icon className="size-4 shrink-0" aria-hidden />
                        )}
                        {!collapsed && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </Link>
                    </TooltipTrigger>
                    {collapsed && (
                      <TooltipContent side="right" sideOffset={10}>
                        {item.label}
                      </TooltipContent>
                    )}
                  </Tooltip>
                );
              })}
            </nav>

            <section
              ref={channelSectionRef}
              className={clsx(
                "border-t border-line py-2",
                collapsed ? "mx-1" : "mx-2",
              )}
              aria-labelledby="sidebar-channels"
            >
              <h2
                id="sidebar-channels"
                className={
                  collapsed
                    ? "sr-only"
                    : "px-2.5 pb-1.5 text-xs font-semibold text-ink-muted"
                }
              >
                Channels
              </h2>
              <ChannelList
                activeSlug={activeSlug}
                channels={channels}
                isLoading={channelsQuery.isLoading}
                showHeader={false}
                toliChannel={toliChannel}
                compact
                collapsed={collapsed}
              />
            </section>
          </div>

          {authQuery.data?.user && (
            <div
              className={clsx(
                "shrink-0 border-t border-line py-1.5",
                collapsed ? "px-1" : "px-2",
              )}
            >
              <UserMenu showName={!collapsed} />
            </div>
          )}
        </aside>
      </TooltipProvider>

      <main className="min-h-dvh min-w-0 pb-16 lg:h-full lg:flex-1 lg:overflow-hidden lg:pb-0">
        {children}
      </main>

      <HomeOverlays />

      <nav
        className="fixed inset-x-0 bottom-0 z-20 grid h-16 grid-cols-7 border-t border-line bg-surface/90 pb-safe backdrop-blur lg:hidden"
        aria-label="Main navigation"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isCurrentDestination(pathname, item.href);

          return (
            <Link
              key={item.href}
              to={item.href}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-ink-subtle",
                active && "text-brand-ink",
              )}
            >
              <span
                className={clsx(
                  "grid h-8 w-12 place-items-center rounded-full transition-colors",
                  active && "bg-brand-soft",
                )}
              >
                {"bell" in item && item.bell ? (
                  <NotificationBellIcon />
                ) : (
                  <Icon className="h-5 w-5" aria-hidden />
                )}
              </span>
              <span className="max-w-full truncate px-0.5">
                {item.shortLabel}
              </span>
            </Link>
          );
        })}
        <div className="flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-ink-subtle">
          <span className="grid h-8 w-12 place-items-center rounded-full">
            <ThemeToggle />
          </span>
          <span>Theme</span>
        </div>
      </nav>
    </div>
  );
}
