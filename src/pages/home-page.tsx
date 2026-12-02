import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { AppShell } from "@/components/layout/app-shell";
import { HomeConnectionsPanel } from "@/components/home/home-connections-panel";
import { HomeControls } from "@/components/home/home-controls";
import { resolveServerTheme } from "@/components/home/HomeThemeResolver";
import { HomeVoiceProvider } from "@/features/home/voice/home-voice-context";
import { useHomeVoiceContext } from "@/features/home/voice/use-home-voice-context";
import { Button } from "@/components/ui/button";
import { useAuthSession } from "@/features/auth/api";
import { useHome } from "@/features/home/use-home";
import { getHomeErrorCode } from "@/features/home/use-home-actions";
import {
  useHomeWorldQuery,
  useMyCharacterQuery,
} from "@/rtk/character/character-api";
import type { HomeMember } from "@/types/domain";
import type { HomeWorldTheme } from "@/components/home/home-world-types";

const HomeStage = lazy(() =>
  import("@/components/home/home-character-scene").then((module) => ({
    default: module.HomeCharacterScene,
  })),
);

const actionClass =
  "rounded-lg bg-[#efa84d] px-3 text-[#24170b] shadow-none hover:bg-[#ffd08c] sm:px-4";
const noMembers: HomeMember[] = [];

function Stage({
  members,
  worldTheme,
  speakingIds,
  microphones,
}: {
  members: HomeMember[];
  worldTheme: HomeWorldTheme;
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
        members={members}
        worldTheme={worldTheme}
        speakingIds={speakingIds}
        microphones={microphones}
      />
    </Suspense>
  );
}

function SharedHome({
  members,
  worldTheme,
}: {
  members: HomeMember[];
  worldTheme: HomeWorldTheme;
}) {
  const { speakingIds, microphones } = useHomeVoiceContext();

  return (
    <>
      <Stage
        members={members}
        speakingIds={speakingIds}
        microphones={microphones}
        worldTheme={worldTheme}
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center px-3 sm:bottom-6">
        <HomeControls />
      </div>
    </>
  );
}

export default function HomePage() {
  const authQuery = useAuthSession();
  const isLoggedIn = Boolean(authQuery.data);
  const profile = authQuery.data?.profile;
  const userId = authQuery.data?.user.id;
  const homeQuery = useHome();
  // Shared Home supplies each member's character. Solo Home uses the same
  // saved selection as Settings, with profile config as a legacy fallback.
  const characterQuery = useMyCharacterQuery(undefined, {
    skip:
      !isLoggedIn ||
      homeQuery.isLoading ||
      homeQuery.isError ||
      Boolean(homeQuery.home),
  });
  const selectedCharacter = characterQuery.data?.character;
  const isHomeLoading = homeQuery.isLoading || characterQuery.isLoading;
  const worldQuery = useHomeWorldQuery(undefined, { skip: !isLoggedIn });
  const worldTheme = resolveServerTheme(worldQuery.data ?? null);
  const sky = worldTheme.environment.sky;
  const homeDisabled = getHomeErrorCode(homeQuery.error) === "HOME_DISABLED";

  const members =
    homeQuery.home?.members ??
    (userId
      ? [
          {
            userId,
            publicUserId: profile?.publicUserId ?? null,
            displayName: profile?.displayName ?? "You",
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
    <AppShell>
      <section
        aria-labelledby="home-title"
        className="relative isolate h-[calc(100dvh-4rem)] min-h-[420px] overflow-hidden bg-[#1b293d] text-[#f5eee6] lg:h-full"
      >
        <h1 id="home-title" className="sr-only">
          Home
        </h1>
        {sky?.kind === "image" && (
          <img
            src={sky.url}
            alt=""
            className="pointer-events-none absolute inset-x-0 top-0 h-[64%] w-full object-cover object-bottom"
            fetchPriority="high"
          />
        )}
        <div className="absolute inset-0">
          {isLoggedIn && homeQuery.home && !homeQuery.isError ? (
            <HomeVoiceProvider
              key={homeQuery.home.id}
              homeId={homeQuery.home.id}
            >
              <SharedHome members={members} worldTheme={worldTheme} />
            </HomeVoiceProvider>
          ) : (
            <Stage
              members={
                isLoggedIn && !isHomeLoading && !homeQuery.isError
                  ? members
                  : noMembers
              }
              worldTheme={worldTheme}
            />
          )}
        </div>
        {isLoggedIn && !isHomeLoading && !homeQuery.isError && (
          <HomeConnectionsPanel
            key={userId}
            hasHome={Boolean(homeQuery.home)}
          />
        )}

        {authQuery.isLoading || (isLoggedIn && isHomeLoading) ? (
          <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
            <p
              role="status"
              className="rounded-lg bg-[#171920]/85 px-4 py-2 text-sm"
            >
              Loading Home…
            </p>
          </div>
        ) : (
          (!isLoggedIn || homeQuery.isError) && (
            <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center p-4">
              <div className="pointer-events-auto w-full max-w-xs rounded-xl border border-white/15 bg-[#171920]/90 p-5 shadow-2xl backdrop-blur-md">
                <h2 className="text-base font-semibold">
                  {homeDisabled
                    ? "Home is temporarily unavailable"
                    : isLoggedIn
                      ? "Couldn't load your Home"
                      : "Sign in to enter Home"}
                </h2>
                {!isLoggedIn && (
                  <p className="mt-1 text-sm text-[#d0c8c2]">
                    Bring your character and invite friends to join you.
                  </p>
                )}
                {isLoggedIn ? (
                  <Button
                    className={"mt-4 " + actionClass}
                    onClick={() => void homeQuery.refetch()}
                  >
                    Try again
                  </Button>
                ) : (
                  <Button asChild className={"mt-4 " + actionClass}>
                    <Link to="/login">Sign in</Link>
                  </Button>
                )}
              </div>
            </div>
          )
        )}
      </section>
    </AppShell>
  );
}
