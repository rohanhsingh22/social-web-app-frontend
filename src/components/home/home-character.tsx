import { Html } from "@react-three/drei";
import { useCallback } from "react";
import { DEFAULT_CHARACTER_CONFIG, type HomeMember } from "@/types/domain";
import { CharacterRenderer } from "@/components/character/CharacterRenderer";
import type { CharacterPosition } from "./home-character-layout";

// One Home occupant (spec #114): HomeMember + CharacterRenderer + identity
// label + presence dimming + speaking glow. Knows nothing about invitations,
// APIs, sockets, or the voice provider — voice state arrives as a boolean.
export function HomeCharacter({
  member,
  position,
  scale,
  expanded,
  animate = true,
  onToggle,
  onLabelTarget,
  onLoadFailure,
}: {
  member: HomeMember;
  position: CharacterPosition;
  scale: number;
  expanded: boolean;
  animate?: boolean;
  onToggle: (userId: string) => void;
  onLabelTarget: (userId: string, target: HTMLDivElement | null) => void;
  onLoadFailure?: () => void;
}) {
  const offline = member.presence === "offline";
  const labelRef = useCallback(
    (target: HTMLDivElement | null) => onLabelTarget(member.userId, target),
    [member.userId, onLabelTarget],
  );

  return (
    <group
      position={position}
      scale={[scale, scale, scale]}
      onClick={(event) => {
        event.stopPropagation();
        onToggle(member.userId);
      }}
    >
      <CharacterRenderer
        character={member.character ?? null}
        config={member.characterConfig ?? DEFAULT_CHARACTER_CONFIG}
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
  );
}
