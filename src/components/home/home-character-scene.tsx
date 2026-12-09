import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { MathUtils, Vector3, type PerspectiveCamera } from "three";
import type { HomeMember, HomeRenderEvent } from "@/types/domain";
import { useAuthSession } from "@/features/auth/api";
import { useRecordHomeEventMutation } from "@/features/home/api";
import { HomeCharacterPresence } from "./home-character";
import { HomeCharacterLabel } from "./home-character-label";
import {
  fitHomeCameraDistance,
  getHomeCamera,
  type HomeCamera,
} from "./home-character-camera";
import {
  getHomeCharacterLayout,
  updateHomeCharacterSlots,
  type HomeCharacterSlot,
} from "./home-character-layout";
import { HomeCharacterLoading } from "./home-character-loading";
import { isWebGLSupported } from "./home-webgl";
import { HomeWorld } from "./HomeWorld";
import { HomeAmbientAudio } from "./HomeAmbientAudio";
import { HomePerfProbe } from "./HomePerfProbe";
import { defaultHomeWorld } from "./HomeThemeResolver";
import type { HomeWorldTheme } from "./home-world-types";
import type { HomeDisplayPreferences } from "./home-display-preferences";
import {
  useAccentColor,
  usePrefersReducedMotion,
  useTabVisible,
} from "./use-home-stage-prefs";

// Keep a fixed frame and pull back as the group grows or the viewport narrows.
function CameraRig({
  camera,
  slots,
  animate,
  rendering,
}: {
  camera: HomeCamera;
  slots: HomeCharacterSlot[];
  animate: boolean;
  rendering: boolean;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const { width, height } = useThree((s) => s.size);
  const ready = useRef(false);
  const target = useRef(new Vector3(...camera.target));
  const distance = useMemo(
    () =>
      fitHomeCameraDistance(
        camera,
        slots.map((slot) => slot.position),
        Math.max(0, ...slots.map((slot) => slot.scale)),
        width > 0 && height > 0 ? width / height : 1,
      ),
    [camera, slots, width, height],
  );

  useEffect(() => {
    if (rendering) invalidate();
  }, [animate, camera, distance, invalidate, rendering]);

  useFrame((state, delta) => {
    const perspective = state.camera as PerspectiveCamera;
    const blend =
      animate && ready.current ? 1 - Math.exp(-10 * Math.min(delta, 0.05)) : 1;
    const [x, y] = camera.position;
    perspective.position.set(
      MathUtils.lerp(perspective.position.x, x, blend),
      MathUtils.lerp(perspective.position.y, y, blend),
      MathUtils.lerp(perspective.position.z, distance, blend),
    );
    if (Math.abs(perspective.fov - camera.fov) > 0.001) {
      perspective.fov = MathUtils.lerp(perspective.fov, camera.fov, blend);
      perspective.updateProjectionMatrix();
    }
    const [targetX, targetY, targetZ] = camera.target;
    target.current.set(
      MathUtils.lerp(target.current.x, targetX, blend),
      MathUtils.lerp(target.current.y, targetY, blend),
      MathUtils.lerp(target.current.z, targetZ, blend),
    );
    perspective.lookAt(target.current);
    ready.current = true;
  }, -1);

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
  active,
  members,
  speakingIds = [],
  microphones,
  worldTheme,
  accentColor,
  display,
  showcaseFallback,
}: {
  active: boolean;
  members: HomeMember[];
  speakingIds?: string[];
  microphones?: ReadonlyMap<string, boolean>;
  worldTheme?: HomeWorldTheme;
  accentColor?: string;
  display: HomeDisplayPreferences;
  showcaseFallback?: ReactNode;
}) {
  const showcase = showcaseFallback !== undefined;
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
  const wide = display.camera === "wide";
  const camera = useMemo(
    () => getHomeCamera(uniqueMembers.length, { compact, wide }),
    [uniqueMembers.length, compact, wide],
  );
  const speaking = new Set(speakingIds);
  const prefersReducedMotion = usePrefersReducedMotion();
  const reducedMotion = prefersReducedMotion || !display.motion;
  const tabVisible = useTabVisible();
  const rendering = active && tabVisible;
  const animate = !reducedMotion && uniqueMembers.length > 0;
  const animateRoster = rendering && animate;
  const rosterInput = useMemo(
    () => ({ members: uniqueMembers, compact, animateRoster }),
    [uniqueMembers, compact, animateRoster],
  );
  const [roster, setRoster] = useState(() => ({
    input: rosterInput,
    slots: updateHomeCharacterSlots([], uniqueMembers, layout, animateRoster),
  }));
  let slots = roster.slots;
  if (roster.input !== rosterInput) {
    slots = updateHomeCharacterSlots(slots, uniqueMembers, layout, animateRoster);
    setRoster({ input: rosterInput, slots });
  }
  const removeExitedCharacter = useCallback((userId: string) => {
    setRoster((current) => ({
      ...current,
      slots: current.slots.filter(
        (slot) => !slot.leaving || slot.member.userId !== userId,
      ),
    }));
  }, []);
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
      if (isAuthenticated && !showcase) void recordEvent(event);
    },
    [isAuthenticated, recordEvent, showcase],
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

  const fallback = showcase ? showcaseFallback : (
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
          shadows={display.shadows}
          dpr={compact ? [1, 1.35] : [1, 1.75]}
          frameloop={rendering ? (animate ? "always" : "demand") : "never"}
        >
          <HomeWorld
            theme={theme}
            accentColor={accent}
            reducedMotion={reducedMotion}
            compact={compact}
            display={display}
          >
            {slots.map(({ member, position, scale, arriving, leaving }) => (
              <HomeCharacterPresence
                key={member.userId}
                member={member}
                position={position}
                scale={scale}
                arriving={arriving}
                leaving={leaving}
                expanded={expandedUserId === member.userId}
                accent={accent}
                animate={animate}
                onToggle={showcase ? undefined : toggleMember}
                onLabelTarget={setLabelTarget}
                onLoadFailure={() => report("render.model_failed")}
                onExit={removeExitedCharacter}
              />
            ))}
          </HomeWorld>
          <CameraRig camera={camera} slots={slots} animate={animate} rendering={rendering} />
          {import.meta.env.DEV && animate && rendering && <HomePerfProbe />}
        </Canvas>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at center, transparent 47%, #100d1266 100%)",
          }}
        />
        {uniqueMembers.length > 0 && labelTargets.size === 0 && (
          <HomeCharacterLoading />
        )}
        {active && !showcase && <HomeAmbientAudio theme={theme} />}
        {/* The scene supplies the anchors. The labels keep the app's router and store. */}
        {!showcase && uniqueMembers.map((member) => {
          const target = labelTargets.get(member.userId);
          if (!target) return null;
          return createPortal(
            <HomeCharacterLabel
              member={member}
              speaking={speaking.has(member.userId)}
              microphoneEnabled={microphones?.get(member.userId)}
              expanded={expandedUserId === member.userId}
              anchored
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
