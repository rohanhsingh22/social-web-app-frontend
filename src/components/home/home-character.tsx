import { Html } from "@react-three/drei";
import { DEFAULT_CHARACTER_CONFIG, type HomeMember } from "@/types/domain";
import { CharacterRenderer } from "@/components/character/CharacterRenderer";
import { HomeCharacterLabel } from "./home-character-label";
import type { CharacterPosition } from "./home-character-layout";

// One Home occupant (spec #114): HomeMember + CharacterRenderer + identity
// label + presence dimming + speaking glow. Knows nothing about invitations,
// APIs, sockets, or the voice provider — voice state arrives as a boolean.
export function HomeCharacter({
  member,
  position,
  scale,
  speaking = false,
  animate = true,
  onSelect,
}: {
  member: HomeMember;
  position: CharacterPosition;
  scale: number;
  speaking?: boolean;
  animate?: boolean;
  onSelect?: (member: HomeMember) => void;
}) {
  const offline = member.presence === "offline";

  return (
    <group
      position={position}
      scale={[scale, scale, scale]}
      onClick={(event) => {
        event.stopPropagation();
        onSelect?.(member);
      }}
    >
      <CharacterRenderer
        character={member.character ?? null}
        config={member.characterConfig ?? DEFAULT_CHARACTER_CONFIG}
        opacity={offline ? 0.45 : 1}
        animate={animate && !offline}
        presentation="home"
      />
      <Html position={[0, 0, 0.46]} center zIndexRange={[10, 0]}>
        <HomeCharacterLabel
          member={member}
          speaking={speaking && !offline}
          onSelect={onSelect}
        />
      </Html>
    </group>
  );
}
