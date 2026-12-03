import { Canvas, useThree } from "@react-three/fiber";
import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import type { PerspectiveCamera } from "three";
import type { HomeMember, HomeRenderEvent } from "@/types/domain";
import { useAuthSession } from "@/features/auth/api";
import { useRecordHomeEventMutation } from "@/features/home/api";
import { HomeCharacter } from "./home-character";
import { HomeCharacterLabel } from "./home-character-label";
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
  { fallback: ReactNode; children: ReactNode; onFailure: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFailure();
  }

  render() {
    if (this.state.failed) {
      return this.props.fallback;
    }

    return this.props.children;
  }
}

function HomeStageFallback({
  members,
  speaking,
  microphones,
  expandedUserId,
  onToggle,
  onCollapse,
}: {
  members: HomeMember[];
  speaking: ReadonlySet<string>;
  microphones?: ReadonlyMap<string, boolean>;
  expandedUserId: string | null;
  onToggle: (userId: string) => void;
  onCollapse: (userId: string) => void;
}) {
  return (
    <div className="grid h-full place-items-center overflow-y-auto px-6 pb-24 pt-16">
      <ul
        className="grid w-full max-w-md grid-cols-2 items-start gap-3"
        aria-label="Home members"
      >
        {members.map((member) => (
          <li key={member.userId} className="min-w-0">
            <HomeCharacterLabel
              member={member}
              speaking={speaking.has(member.userId)}
              microphoneEnabled={microphones?.get(member.userId)}
              expanded={expandedUserId === member.userId}
              onToggle={onToggle}
              onCollapse={onCollapse}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

// Multi-character Home stage (Phase 11): one Canvas, up to four characters
// with stable member identity, responsive layout, and offline/speaking
// states. Voice activity is keyed by member ID.
export function HomeCharacterScene({
  members,
  speakingIds = [],
  microphones,
  worldTheme,
  accentColor,
}: {
  members: HomeMember[];
  speakingIds?: string[];
  microphones?: ReadonlyMap<string, boolean>;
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
  const isAuthenticated = Boolean(useAuthSession().data);
  const [recordEvent] = useRecordHomeEventMutation({
    selectFromResult: () => ({}),
  });
  const report = useCallback(
    (event: HomeRenderEvent) => {
      if (isAuthenticated) void recordEvent(event);
    },
    [isAuthenticated, recordEvent],
  );
  useEffect(() => {
    if (!webgl) report("render.webgl_unavailable");
  }, [report, webgl]);
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const toggleMember = useCallback((userId: string) => {
    setExpandedUserId((current) => (current === userId ? null : userId));
  }, []);
  const collapseMember = useCallback((userId: string) => {
    setExpandedUserId((current) => (current === userId ? null : current));
  }, []);
  const [labelTargets, setLabelTargets] = useState(
    () => new Map<string, HTMLDivElement>(),
  );
  const setLabelTarget = useCallback(
    (userId: string, target: HTMLDivElement | null) => {
      setLabelTargets((current) => {
        if ((current.get(userId) ?? null) === target) return current;
        const next = new Map(current);
        if (target) next.set(userId, target);
        else next.delete(userId);
        return next;
      });
    },
    [],
  );

  const fallback = (
    <HomeStageFallback
      members={uniqueMembers}
      speaking={speaking}
      microphones={microphones}
      expandedUserId={expandedUserId}
      onToggle={toggleMember}
      onCollapse={collapseMember}
    />
  );
  if (!webgl) return fallback;
  const theme = worldTheme ?? defaultHomeWorld();

  return (
    <HomeCharacterErrorBoundary
      fallback={fallback}
      onFailure={() => report("render.scene_failed")}
    >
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
                  expanded={expandedUserId === member.userId}
                  animate={!reducedMotion}
                  onToggle={toggleMember}
                  onLabelTarget={setLabelTarget}
                  onLoadFailure={() => report("render.model_failed")}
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
        {/* The scene supplies the anchors. The labels keep the app's router and store. */}
        {uniqueMembers.map((member, index) => {
          const target = labelTargets.get(member.userId);
          if (!target) return null;
          const x = layout.positions[index]?.[0] ?? 0;
          return createPortal(
            <HomeCharacterLabel
              member={member}
              speaking={speaking.has(member.userId)}
              microphoneEnabled={microphones?.get(member.userId)}
              expanded={expandedUserId === member.userId}
              align={x < 0 ? "left" : x > 0 ? "right" : "center"}
              onToggle={toggleMember}
              onCollapse={collapseMember}
            />,
            target,
            member.userId,
          );
        })}
      </div>
    </HomeCharacterErrorBoundary>
  );
}
