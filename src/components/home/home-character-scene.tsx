import { Canvas, useThree } from "@react-three/fiber";
import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { PerspectiveCamera } from "three";
import type { HomeMember } from "@/types/domain";
import { HomeCharacter } from "./home-character";
import {
  fitHomeCameraDistance,
  getHomeCamera,
  type HomeCamera,
} from "./home-character-camera";
import {
  getHomeCharacterLayout,
  type HomeCharacterLayout,
} from "./home-character-layout";
import { HomeCharacterLoading } from "./home-character-loading";
import { isWebGLSupported } from "./home-webgl";
import { HomeWorld } from "./HomeWorld";
import { HomeAmbientAudio } from "./HomeAmbientAudio";
import { HomeIdentityCard } from "./home-identity-card";
import { HomePerfProbe } from "./HomePerfProbe";
import { defaultHomeWorld } from "./HomeThemeResolver";
import type { HomeWorldTheme } from "./home-world-types";
import {
  useAccentColor,
  usePrefersReducedMotion,
  useTabVisible,
} from "./use-home-stage-prefs";

// Keep a fixed frame and pull back as the group grows or the viewport narrows.
function CameraRig({
  camera,
  layout,
}: {
  camera: HomeCamera;
  layout: HomeCharacterLayout;
}) {
  const rawCamera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const { width, height } = useThree((s) => s.size);

  useEffect(() => {
    const perspective = rawCamera as PerspectiveCamera;
    const aspect = width > 0 && height > 0 ? width / height : 1;
    const distance = fitHomeCameraDistance(
      camera,
      layout.positions,
      layout.scale,
      aspect,
    );
    perspective.position.set(camera.position[0], camera.position[1], distance);
    perspective.fov = camera.fov;
    perspective.updateProjectionMatrix();
    perspective.lookAt(...camera.target);
    invalidate();
  }, [camera, rawCamera, layout, width, height, invalidate]);

  return null;
}

function useCompactStage(): boolean {
  const query = "(max-width: 768px)";
  const [compact, setCompact] = useState(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia !== "undefined" &&
      window.matchMedia(query).matches,
  );

  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = (event: MediaQueryListEvent) => setCompact(event.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  return compact;
}

// The 3D Home must never crash the app (spec #129): connections, messages,
// and navigation keep working behind this boundary.
class HomeCharacterErrorBoundary extends Component<
  { members: HomeMember[]; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return <HomeStageFallback members={this.props.members} />;
    }

    return this.props.children;
  }
}

// Static fallback when WebGL is unavailable or the scene throws: identity
// without 3D, same member order.
function HomeStageFallback({ members }: { members: HomeMember[] }) {
  return (
    <div className="grid h-full place-items-center p-6">
      <ul
        className="grid w-full max-w-md grid-cols-2 gap-3"
        aria-label="Home members"
      >
        {members.map((member) => (
          <li
            key={member.userId}
            className="flex items-center gap-3 rounded-xl border border-white/15 bg-[#171920]/90 p-3"
          >
            <span
              aria-hidden
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#3a3027] text-sm font-bold text-[#ffc37a]"
            >
              {member.displayName.trim().charAt(0).toUpperCase() || "?"}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-[#f5eee6]">
                {member.displayName}
              </span>
              <span className="block text-xs text-[#d0c8c2]">
                {member.role === "OWNER" ? "Owner" : "Member"}
                {member.presence === "offline" ? " · Offline" : ""}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Multi-character Home stage (Phase 11): one Canvas, up to four characters
// with stable member identity, responsive layout, and offline/speaking
// states. Voice state arrives as ids — never the voice SDK (spec #132).
export function HomeCharacterScene({
  members,
  speakingIds = [],
  worldTheme,
  accentColor,
}: {
  members: HomeMember[];
  speakingIds?: string[];
  worldTheme?: HomeWorldTheme;
  accentColor?: string;
}) {
  const compact = useCompactStage();
  // Duplicate identities collapse React keys and stack models at one slot.
  // The backend guarantees uniqueness; this keeps a corrupt payload from
  // silently breaking the stage.
  const uniqueMembers = useMemo(() => {
    const seen = new Set<string>();
    return members.filter((member) => {
      if (seen.has(member.userId)) {
        return false;
      }
      seen.add(member.userId);
      return true;
    });
  }, [members]);
  const layout = getHomeCharacterLayout(uniqueMembers.length, { compact });
  const camera = getHomeCamera(uniqueMembers.length, { compact });
  const speaking = new Set(speakingIds);
  const reducedMotion = usePrefersReducedMotion();
  const tabVisible = useTabVisible();
  const animate = !reducedMotion && uniqueMembers.length > 0;
  const liveAccent = useAccentColor();
  const accent = accentColor ?? liveAccent;
  // Deterministic fallback: context-creation failures (disabled GPU,
  // sandboxed software GL) don't reliably reach the boundary below.
  const [webgl] = useState(isWebGLSupported);
  // Identity card selection (spec §22): click/tap a character.
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const selectedMember =
    uniqueMembers.find((m) => m.userId === selectedUserId) ?? null;

  if (!webgl) {
    return <HomeStageFallback members={members} />;
  }

  const theme = worldTheme ?? defaultHomeWorld();

  return (
    <HomeCharacterErrorBoundary members={members}>
      {/* isolate: keeps 3D DOM overlays (labels, vignette) in a local
          stacking context so they can never cover page chrome. */}
      <div className="relative isolate h-full overflow-hidden">
        <Canvas
          shadows
          camera={{ position: camera.position, fov: camera.fov }}
          dpr={compact ? [1, 1.35] : [1, 1.75]}
          frameloop={tabVisible ? (animate ? "always" : "demand") : "never"}
        >
          <HomeWorld
            theme={theme}
            accentColor={accent}
            reducedMotion={reducedMotion}
            compact={compact}
          >
            <Suspense fallback={null}>
              {uniqueMembers.map((member, index) => (
                <HomeCharacter
                  key={member.userId}
                  member={member}
                  position={
                    layout.positions[index] ??
                    ([0, 0, 0] as [number, number, number])
                  }
                  scale={layout.scale}
                  speaking={speaking.has(member.userId)}
                  animate={!reducedMotion}
                  onSelect={(selected) => setSelectedUserId(selected.userId)}
                />
              ))}
            </Suspense>
          </HomeWorld>
          <CameraRig camera={camera} layout={layout} />
          {import.meta.env.DEV && animate && tabVisible && <HomePerfProbe />}
        </Canvas>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at center, transparent 47%, #100d1266 100%)",
          }}
        />
        <HomeCharacterLoading />
        <HomeAmbientAudio theme={theme} />
        {selectedMember && (
          <HomeIdentityCard
            member={selectedMember}
            open={selectedMember !== null}
            onOpenChange={(open) => {
              if (!open) {
                setSelectedUserId(null);
              }
            }}
          />
        )}
      </div>
    </HomeCharacterErrorBoundary>
  );
}
