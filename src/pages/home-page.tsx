import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { Link } from "react-router-dom";
import { DoorOpen, PanelRightClose, PanelRightOpen, Shirt } from "lucide-react";
import { UserAvatar } from "@/components/common/user-avatar";
import { HomeTextChat, SoloHomeChatNotice } from "@/features/home/home-text-chat";
import { HomeConnectionsPanel } from "@/components/home/home-connections-panel";
import { HomeControls } from "@/components/home/home-controls";
import { resolveServerTheme } from "@/components/home/HomeThemeResolver";
import { DEFAULT_HIROTOLI_WORLD } from "@/components/home/home-default-theme";
import { getHomeTitle } from "@/components/home/home-identity";
import {
  hangarLighting,
  useHomeDisplayPreferences,
  type HomeDisplayPreferences,
} from "@/components/home/home-display-preferences";
import { HomeVoiceProvider } from "@/features/home/voice/home-voice-context";
import { useHomeVoiceContext } from "@/features/home/voice/use-home-voice-context";
import { Button } from "@/components/ui/button";
import { useAuthSession } from "@/features/auth/api";
import { useHome } from "@/features/home/use-home";
import { getHomeErrorCode } from "@/features/home/use-home-actions";
import { useHomeSidebarPreference } from "@/features/home/use-home-sidebar-preference";
import {
  useHomeWorldQuery,
  useMyCharacterQuery,
} from "@/rtk/character/character-api";
import type { HomeMember } from "@/types/domain";
import type { HomeWorldTheme } from "@/components/home/home-world-types";
import "./home-page.css";

const HomeStage = lazy(() =>
  import("@/components/home/home-character-scene").then((module) => ({
    default: module.HomeCharacterScene,
  })),
);

const noMembers: HomeMember[] = [];

function Stage({
  active,
  members,
  worldTheme,
  display,
  speakingIds,
  microphones,
}: {
  active: boolean;
  members: HomeMember[];
  worldTheme: HomeWorldTheme;
  display: HomeDisplayPreferences;
  speakingIds?: string[];
  microphones?: ReadonlyMap<string, boolean>;
}) {
  return (
    <Suspense
      fallback={
        <span role="status" className="sr-only">
          Loading Home scene
        </span>
      }
    >
      <HomeStage
        active={active}
        members={members}
        worldTheme={worldTheme}
        display={display}
        speakingIds={speakingIds}
        microphones={microphones}
      />
    </Suspense>
  );
}

type HomeVoiceActivity = {
  homeId: string;
  speakingIds: string[];
  microphones: ReadonlyMap<string, boolean>;
};

function SharedHomeControls({
  homeId,
  onActivity,
}: {
  homeId: string;
  onActivity: Dispatch<SetStateAction<HomeVoiceActivity | null>>;
}) {
  const voice = useHomeVoiceContext();
  const { speakingIds, microphones } = voice;
  useEffect(() => {
    onActivity({ homeId, speakingIds, microphones });
  }, [homeId, speakingIds, microphones, onActivity]);
  useEffect(
    () => () =>
      onActivity((current) => (current?.homeId === homeId ? null : current)),
    [homeId, onActivity],
  );

  return <HomeControls voice={voice} />;
}

export default function HomePage({ active }: { active: boolean }) {
  const authQuery = useAuthSession();
  const isLoggedIn = Boolean(authQuery.data);
  const profile = authQuery.data?.profile;
  const userId = authQuery.data?.user.id;
  const [sidebarExpanded, setSidebarExpanded] = useHomeSidebarPreference(userId ?? "", "sidebarExpanded");
  const sidebarLabel = sidebarExpanded ? "Collapse Home sidebar" : "Expand Home sidebar";
  const SidebarIcon = sidebarExpanded ? PanelRightClose : PanelRightOpen;
  const display = useHomeDisplayPreferences(userId);
  const homeQuery = useHome();
  const { refetch: refetchHome } = homeQuery;
  const wasActive = useRef(active);
  useEffect(() => {
    const returning = active && !wasActive.current;
    wasActive.current = active;
    if (returning && isLoggedIn) void refetchHome();
  }, [active, isLoggedIn, refetchHome]);
  // Keep the solo selection ready when leaving a shared Home.
  const characterQuery = useMyCharacterQuery(undefined, {
    skip: !isLoggedIn || homeQuery.isError,
  });
  const selectedCharacter = characterQuery.data?.character;
  const home =
    isLoggedIn &&
    !homeQuery.isError &&
    homeQuery.home?.members.some((member) => member.userId !== userId)
      ? homeQuery.home
      : null;
  const isHomeLoading =
    homeQuery.isLoading || (!home && characterQuery.isLoading);
  const [activity, setActivity] = useState<HomeVoiceActivity | null>(null);
  const voice = activity?.homeId === home?.id ? activity : null;
  const worldQuery = useHomeWorldQuery(undefined, { skip: !isLoggedIn });
  const worldTheme = resolveServerTheme(worldQuery.data ?? null);
  const sky = worldTheme.environment.sky;
  const palette = hangarLighting[display.lighting];
  const fallbackBackground =
    worldTheme.id === DEFAULT_HIROTOLI_WORLD.id && display.lighting !== "sunset"
      ? `linear-gradient(${palette.sky}, ${palette.horizon} 56%, ${palette.ridges[2]} 57%, #1b2e2c)`
      : undefined;
  const homeDisabled = getHomeErrorCode(homeQuery.error) === "HOME_DISABLED";
  const homeReady =
    isLoggedIn && !authQuery.isLoading && !isHomeLoading && !homeQuery.isError;
  const loading = authQuery.isLoading || (isLoggedIn && isHomeLoading);
  const title = getHomeTitle(home, authQuery.data ? {
    id: authQuery.data.user.id,
    displayName: profile?.displayName || authQuery.data.user.displayName,
  } : undefined);

  const members =
    home?.members ??
    (userId
      ? [
          {
            userId,
            publicUserId: profile?.publicUserId ?? null,
            displayName: profile?.displayName ?? "You",
            avatarUrl: profile?.avatarUrl,
            profilePicture: profile?.profilePicture,
            role: "OWNER" as const,
            presence: "online" as const,
            isSelf: true,
            isOwner: false,
            connectionStatus: "self" as const,
            characterConfig: profile?.characterConfig ?? null,
            character: selectedCharacter
              ? {
                  definitionId: selectedCharacter.definition.id,
                  loadout: selectedCharacter.loadout,
                }
              : null,
            joinedAt: new Date().toISOString(),
          },
        ]
      : noMembers);

  return (
    <section
      className="home-lobby"
      aria-labelledby="home-title"
      data-social={homeReady || undefined}
      data-shared={Boolean(home) || undefined}
      data-sidebar-expanded={sidebarExpanded}
    >
      <div className="home-lobby-stage" style={{ background: fallbackBackground }}>
        {sky?.kind === "image" && (
          <img
            src={sky.url}
            alt=""
            className="pointer-events-none absolute inset-x-0 top-0 h-[64%] w-full object-cover object-bottom"
          />
        )}
        <div className="absolute inset-0">
          <Stage
            active={active}
            members={homeReady ? members : noMembers}
            worldTheme={worldTheme}
            display={display}
            speakingIds={voice?.speakingIds}
            microphones={voice?.microphones}
          />
        </div>

        <header className="home-lobby-header">
          <div className="home-lobby-identity">
            <h1 id="home-title" className="line-clamp-2 [overflow-wrap:anywhere]">{title}</h1>
            {homeReady && (
              <div className="home-lobby-status">
                {home ? (
                  <>
                    <span className="home-lobby-member-avatars" aria-hidden="true">
                      {members.slice(0, 3).map((member) => (
                        <UserAvatar key={member.userId} user={member} size={20} fallback="initial" />
                      ))}
                    </span>
                    <span>{members.length} members</span>
                  </>
                ) : (
                  <><span className="home-lobby-dot" aria-hidden /> Solo lobby</>
                )}
              </div>
            )}
          </div>
          {homeReady && (
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <Button asChild variant="plain" size="none" className="home-lobby-customize">
                <Link to="/settings?section=character" aria-label="Customize character">
                  <Shirt size={14} aria-hidden />
                  <span className="hidden min-[28rem]:inline">Customize</span>
                </Link>
              </Button>
              <Button
                type="button"
                variant="plain"
                size="none"
                className="home-lobby-customize home-lobby-sidebar-toggle"
                aria-label={sidebarLabel}
                title={sidebarLabel}
                aria-controls="home-lobby-sidebar"
                aria-expanded={sidebarExpanded}
                onClick={() => setSidebarExpanded(!sidebarExpanded)}
              >
                <SidebarIcon size={14} aria-hidden />
              </Button>
            </div>
          )}
        </header>

        {active && home && (
          <div className="home-lobby-voice">
            <HomeVoiceProvider key={home.id} homeId={home.id}>
              <SharedHomeControls homeId={home.id} onActivity={setActivity} />
            </HomeVoiceProvider>
          </div>
        )}

        {loading ? (
          <p role="status" className="home-lobby-notice">Loading Home…</p>
        ) : (
          !homeReady && (
            <div className="home-lobby-notice">
              <h2>
                {homeDisabled
                  ? "Home is temporarily unavailable"
                  : isLoggedIn
                    ? "Couldn’t load Home"
                    : "Enter the lobby"}
              </h2>
              {!isLoggedIn && (
                <p>Sign in to customize your character and invite friends into your lobby.</p>
              )}
              {isLoggedIn ? (
                <Button
                  className="home-lobby-action"
                  onClick={() => void homeQuery.refetch()}
                >
                  Try again
                </Button>
              ) : (
                <Button asChild className="home-lobby-action">
                  <Link to="/login">
                    <DoorOpen size={17} aria-hidden />
                    Sign in
                  </Link>
                </Button>
              )}
            </div>
          )
        )}
      </div>
      {homeReady && userId && (
        <aside id="home-lobby-sidebar" aria-label="Home sidebar" className="home-lobby-sidebar" hidden={!sidebarExpanded}>
          <div className="home-lobby-social sidebar-scrollbar">
            <HomeConnectionsPanel key={userId} userId={userId} hasHome={Boolean(home)} />
          </div>
          {active && (home
            ? <HomeTextChat key={home.id + userId} homeId={home.id} userId={userId} sidebarExpanded={sidebarExpanded} />
            : <SoloHomeChatNotice />)}
        </aside>
      )}
    </section>
  );
}
