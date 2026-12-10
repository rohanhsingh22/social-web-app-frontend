import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, NavLink, Outlet, useLocation, useMatch } from "react-router-dom";
import { House, Lightbulb, LoaderCircle, LogIn, MessagesSquare, PanelLeftClose, PanelLeftOpen, Settings, UsersRound } from "lucide-react";
import logoDark from "@/assets/app-logo/hirotoli-dark.webp";
import logoLight from "@/assets/app-logo/hirotoli-light.webp";
import { BroadcastDrawer, BroadcastPanel } from "@/components/layout/broadcast-panel";
import { UserMenu } from "@/components/layout/user-menu";
import { WorkspaceSwitcher } from "@/components/layout/workspace-switcher";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { useAuthSession } from "@/features/auth/api";
import { BroadcastSidebar } from "@/features/channels/broadcast-sidebar";
import { useChannels, useMyAgeChannel, useMyCityChannel } from "@/features/channels/api";
import { useDmConversations } from "@/features/direct-messages/api";
import { NotificationBell } from "@/features/notifications/notification-bell";
import { useBroadcastActivity } from "@/features/notifications/use-broadcast-activity";
import { useMyToliChannel } from "@/features/toli/api";
import { useReceivedRequests } from "@/rtk/connections/connections-api";
import "./app-shell.css";

const HomePage = lazy(() => import("@/pages/home-page"));
const workspaceLoading = (
  <div role="status" className="flex h-full items-center justify-center gap-2 px-3 text-sm text-ink-muted">
    <LoaderCircle size={18} className="shrink-0 motion-safe:animate-spin" aria-hidden />
    Loading workspace…
  </div>
);

const workspaces = [
  { href: "/home", label: "Home", Icon: House },
  { href: "/messages", label: "Messages", Icon: MessagesSquare },
  { href: "/thoughts", label: "Thoughts", Icon: Lightbulb },
  { href: "/connections", label: "Connections", Icon: UsersRound },
];

const sidebarStorageKey = "hirotoli-sidebar-collapsed";
const wideSidebarQuery = "(min-width: 50rem)";

function subscribeToSidebarWidth(onChange: () => void) {
  const media = window.matchMedia(wideSidebarQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function hasWideSidebar() {
  return window.matchMedia(wideSidebarQuery).matches;
}

function readSidebarPreference() {
  try {
    return window.localStorage.getItem(sidebarStorageKey) !== "true";
  } catch {
    return true;
  }
}

export function AppShell() {
  const { key, pathname } = useLocation();
  const homeActive = Boolean(useMatch("/home"));
  const contentRef = useRef<HTMLElement>(null);
  const sidebarToggleRef = useRef<HTMLButtonElement>(null);
  const wideSidebar = useSyncExternalStore(subscribeToSidebarWidth, hasWideSidebar, () => false);
  const [desktopExpanded, setDesktopExpanded] = useState(readSidebarPreference);
  const [mobileSidebar, setMobileSidebar] = useState({ key, expanded: false });
  if (mobileSidebar.key !== key) {
    setMobileSidebar({ key, expanded: false });
  }
  const sidebarExpanded = wideSidebar ? desktopExpanded : mobileSidebar.key === key && mobileSidebar.expanded;
  const mobileSidebarOpen = !wideSidebar && sidebarExpanded;
  const channelsQuery = useChannels();
  const channels = channelsQuery.data ?? [];
  const authQuery = useAuthSession();
  const session = authQuery.data;
  const { currentData: conversations } = useDmConversations(session?.user.id ?? null);
  const { currentData: receivedRequests } = useReceivedRequests(Boolean(session));
  const unreadSenders = new Set(
    conversations?.filter(({ unreadCount }) => unreadCount > 0).map(({ otherUser }) => otherUser.userId),
  ).size;
  const pendingRequests = receivedRequests?.length ?? 0;
  const cityQuery = useMyCityChannel(session?.user.id);
  const ageQuery = useMyAgeChannel(session?.user.id);
  const ageChannel = ageQuery.isError ? undefined : ageQuery.currentData ?? undefined;
  const cityChannel = cityQuery.isError ? undefined : cityQuery.currentData ?? undefined;
  const homeSessionKey = session ? `user:${session.user.id}` : "guest";
  const [visitedHomeFor, setVisitedHomeFor] = useState<string | null>(null);
  const keepHome = homeActive || visitedHomeFor === homeSessionKey;
  const nextHomeVisit = keepHome && !authQuery.isLoading ? homeSessionKey : null;
  if (visitedHomeFor !== nextHomeVisit) {
    setVisitedHomeFor(nextHomeVisit);
  }
  const hasToli = Boolean(session?.profile?.toli ?? session?.profile?.toliId);
  const { data: myToli } = useMyToliChannel(hasToli);
  const toliChannel = hasToli ? (myToli ?? undefined) : undefined;
  const defaultChannel = channels.find((channel) => channel.isDefault) ?? channels[0];
  const activeSlug =
    pathname === "/"
      ? defaultChannel?.slug
      : pathname.startsWith("/channels/")
        ? pathname.slice("/channels/".length)
        : undefined;

  const broadcast = useBroadcastActivity(session?.user.id);

  useEffect(() => {
    contentRef.current?.scrollTo(0, 0);
  }, [pathname]);

  function toggleSidebar() {
    if (!wideSidebar) {
      setMobileSidebar({ key, expanded: !sidebarExpanded });
      return;
    }

    const next = !desktopExpanded;
    setDesktopExpanded(next);
    try {
      window.localStorage.setItem(sidebarStorageKey, String(!next));
    } catch {
      // The sidebar can still be toggled when storage is unavailable.
    }
  }

  function closeMobileSidebar() {
    if (!mobileSidebarOpen) return;
    setMobileSidebar({ key, expanded: false });
    sidebarToggleRef.current?.focus({ preventScroll: true });
  }

  const destinations = [
    { href: "/", label: "Live Channels" },
    ...workspaces,
    { href: "/settings", label: "Settings" },
    session ? { href: "/profile", label: "My profile" } : { href: "/login", label: "Sign in" },
  ];
  const sidebarToggleLabel = sidebarExpanded ? "Collapse Live Channels" : "Expand Live Channels";
  const logo = (
    <>
      <img src={logoLight} alt="" className="desktop-logo dark:hidden" />
      <img src={logoDark} alt="" className="desktop-logo hidden dark:block" />
    </>
  );

  return (
    <div
      className="desktop-shell"
      data-sidebar-expanded={sidebarExpanded}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.defaultPrevented) closeMobileSidebar();
      }}
    >
      <a href="#workspace-content" className="desktop-skip">Skip to content</a>
      <div className="desktop-brand-bar">
        {sidebarExpanded && wideSidebar && (
          <Link to="/" className="desktop-brand" aria-label="HiRotoli Live Channels">
            {logo}
            <span>HiRotoli</span>
          </Link>
        )}
        <button
          ref={sidebarToggleRef}
          type="button"
          className="broadcast-toggle"
          aria-controls="broadcast-rooms"
          aria-expanded={sidebarExpanded}
          aria-label={sidebarToggleLabel}
          title={sidebarToggleLabel}
          onClick={toggleSidebar}
        >
          {sidebarExpanded ? <PanelLeftClose size={16} aria-hidden /> : (
            <>
              <span className="broadcast-toggle-logo">{logo}</span>
              <PanelLeftOpen className="broadcast-toggle-expand" size={16} aria-hidden />
            </>
          )}
        </button>
      </div>

      <header className="desktop-toolbar">
        <WorkspaceSwitcher destinations={destinations} channels={channels} toliChannel={toliChannel} cityChannel={cityChannel} ageChannel={ageChannel} />
        <nav className="desktop-dock" aria-label="Main navigation">
          {workspaces.map(({ href, label, Icon }) => {
            const count = href === "/messages" ? unreadSenders : href === "/connections" ? pendingRequests : 0;
            const countLabel = href === "/messages"
              ? `${count} ${count === 1 ? "person" : "people"} with unread messages`
              : `${count} pending ${count === 1 ? "request" : "requests"} received`;
            const tabLabel = count > 0 ? `${label}, ${countLabel}` : label;

            return (
              <NavLink key={href} to={href} aria-label={tabLabel} title={tabLabel} className="desktop-tab">
                <span className="relative inline-flex" aria-hidden>
                  <Icon size={18} />
                  {count > 0 && <small className="desktop-tab-count">{count > 99 ? "99+" : count}</small>}
                </span>
                <span className="desktop-tab-label">{label}</span>
              </NavLink>
            );
          })}
        </nav>
        <nav className="desktop-tools" aria-label="Account and appearance">
          <BroadcastDrawer stream={broadcast} />
          <NotificationBell />
          <NavLink to="/settings" title="Settings" aria-label="Settings" className="desktop-tool">
            <Settings size={18} aria-hidden />
          </NavLink>
          <ThemeToggle />
          {session ? <UserMenu /> : (
            <NavLink to="/login" title="Sign in" aria-label="Sign in" className="desktop-tool">
              <LogIn size={18} aria-hidden />
            </NavLink>
          )}
        </nav>
      </header>

      <BroadcastSidebar
        activeSlug={activeSlug}
        channels={channels}
        toliChannel={toliChannel}
        cityChannel={cityChannel}
        ageChannel={ageChannel}
        isLoading={channelsQuery.isLoading}
        hasError={channelsQuery.isError}
        onRetry={() => void channelsQuery.refetch()}
        expanded={sidebarExpanded}
      />
      {mobileSidebarOpen && (
        <button
          type="button"
          aria-label="Close Live Channels"
          tabIndex={-1}
          className="broadcast-backdrop"
          onClick={closeMobileSidebar}
        />
      )}

      <div className="desktop-workspace" inert={mobileSidebarOpen}>
        <main id="workspace-content" tabIndex={-1} ref={contentRef} className="desktop-content sidebar-scrollbar">
          {keepHome && (
            <div
              className="desktop-home-workspace"
              data-inactive={!homeActive || undefined}
              inert={!homeActive}
            >
              <Suspense fallback={workspaceLoading}>
                {authQuery.isLoading ? workspaceLoading : (
                  <HomePage key={homeSessionKey} active={homeActive} />
                )}
              </Suspense>
            </div>
          )}
          <Suspense fallback={workspaceLoading}>
            <Outlet />
          </Suspense>
        </main>
        <BroadcastPanel stream={broadcast} />
      </div>
    </div>
  );
}
