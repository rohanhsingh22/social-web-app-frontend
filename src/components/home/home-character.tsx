import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useCallback, useDeferredValue, useEffect, useRef } from "react";
import {
  MathUtils,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
} from "three";
import { DEFAULT_CHARACTER_CONFIG, type HomeMember } from "@/types/domain";
import { CharacterRenderer } from "@/components/character/CharacterRenderer";
import type { CharacterPosition } from "./home-character-layout";

const ARRIVAL_SECONDS = 0.65;
const DEPARTURE_SECONDS = 0.36;

export function HomeCharacterPresence(props: Parameters<typeof HomeCharacter>[0]) {
  const { leaving, member, onExit } = props;
  const userId = member.userId;
  useEffect(() => {
    if (!leaving) return;
    // Fallback for a suspended model or a paused Canvas in a hidden tab.
    const timer = window.setTimeout(() => onExit(userId), 1200);
    return () => window.clearTimeout(timer);
  }, [leaving, onExit, userId]);

  return (
    <Suspense fallback={null}>
      <HomeCharacter {...props} />
    </Suspense>
  );
}

// One Home occupant (spec #114): HomeMember + CharacterRenderer + identity
// label and presence dimming. The model and its animation mount together.
function HomeCharacter({
  member,
  position,
  scale,
  expanded,
  animate,
  arriving,
  leaving,
  accent,
  onToggle,
  onLabelTarget,
  onLoadFailure,
  onExit,
}: {
  member: HomeMember;
  position: CharacterPosition;
  scale: number;
  expanded: boolean;
  animate: boolean;
  arriving: boolean;
  leaving: boolean;
  accent: string;
  onToggle: (userId: string) => void;
  onLabelTarget: (userId: string, target: HTMLDivElement | null) => void;
  onLoadFailure?: () => void;
  onExit: (userId: string) => void;
}) {
  const offline = member.presence === "offline";
  // Keep the current avatar visible if the room snapshot changes its asset.
  const character = useDeferredValue(member.character ?? null);
  const config = useDeferredValue(member.characterConfig ?? DEFAULT_CHARACTER_CONFIG);
  const slot = useRef<Group>(null);
  const model = useRef<Group>(null);
  const pulse = useRef<Mesh>(null);
  const pulseMaterial = useRef<MeshBasicMaterial>(null);
  const label = useRef<HTMLDivElement | null>(null);
  const progress = useRef(animate && arriving ? 0 : 1);
  const exitReported = useRef(false);
  const labelRef = useCallback(
    (target: HTMLDivElement | null) => {
      label.current = target;
      onLabelTarget(member.userId, target);
    },
    [member.userId, onLabelTarget],
  );

  useFrame((_, delta) => {
    if (!slot.current || !model.current || !pulse.current || !pulseMaterial.current) {
      return;
    }
    const elapsed = Math.min(delta, 0.05);
    const blend = animate ? 1 - Math.exp(-12 * elapsed) : 1;
    const [x, y, z] = position;
    slot.current.position.x = MathUtils.lerp(slot.current.position.x, x, blend);
    slot.current.position.y = MathUtils.lerp(slot.current.position.y, y, blend);
    slot.current.position.z = MathUtils.lerp(slot.current.position.z, z, blend);
    slot.current.scale.setScalar(
      MathUtils.lerp(slot.current.scale.x, scale, blend),
    );

    // Suspense waits for the GLB before this clock starts.
    progress.current = animate
      ? MathUtils.clamp(
          progress.current +
            (leaving ? -elapsed / DEPARTURE_SECONDS : elapsed / ARRIVAL_SECONDS),
          0,
          1,
        )
      : 1;
    const amount = progress.current;
    const size = MathUtils.smoothstep(amount, 0, 1);
    model.current.visible = amount > 0;
    model.current.scale.setScalar(0.16 + 0.84 * size);
    model.current.position.y = -0.14 * (1 - size);
    model.current.position.z = -0.32 * (1 - size);
    if (label.current) {
      label.current.style.opacity = String(MathUtils.smoothstep(amount, 0.35, 0.85));
    }

    const pulseProgress = leaving ? 1 - amount : amount;
    pulse.current.visible = pulseProgress > 0 && pulseProgress < 1;
    pulse.current.scale.setScalar(0.68 + 1.22 * pulseProgress);
    pulseMaterial.current.opacity =
      0.8 * Math.sin(Math.PI * pulseProgress) * (1 - pulseProgress);
    if (!leaving) exitReported.current = false;
    if (leaving && amount === 0 && !exitReported.current) {
      exitReported.current = true;
      onExit(member.userId);
    }
  });

  // R3F owns these transforms after mount. Keep the initial props stable
  // so React updates don't jump the group to its next position mid-motion.
  const initialSlot = useRef({ position, scale });
  return (
    <group
      ref={slot}
      position={initialSlot.current.position}
      scale={initialSlot.current.scale}
      onClick={(event) => {
        event.stopPropagation();
        if (!leaving) onToggle(member.userId);
      }}
    >
      <mesh
        ref={pulse}
        position={[0, 0.035, 0]}
        rotation-x={-Math.PI / 2}
        visible={false}
      >
        <ringGeometry args={[0.36, 0.4, 36]} />
        <meshBasicMaterial
          ref={pulseMaterial}
          color={accent}
          transparent
          depthWrite={false}
        />
      </mesh>
      <group ref={model}>
        <CharacterRenderer
          character={character}
          config={config}
          opacity={offline ? 0.45 : 1}
          animate={animate && !offline}
          presentation="home"
          onLoadFailure={onLoadFailure}
        />
        <Html
          ref={labelRef}
          position={[0, 0, 0.46]}
          center
          zIndexRange={[10, 0]}
          wrapperClass={expanded ? "z-20!" : "z-auto"}
        />
      </group>
    </group>
  );
}
