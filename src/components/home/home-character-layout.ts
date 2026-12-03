import type { HomeMember } from "@/types/domain";

// Predefined Home character layouts (spec #75-76). The renderer never
// invents positions; future arrangements land here without touching 3D code.

export type CharacterPosition = [number, number, number];

export type HomeCharacterLayout = {
  positions: CharacterPosition[];
  scale: number;
};

export type HomeCharacterSlot = {
  member: HomeMember;
  position: CharacterPosition;
  scale: number;
  arriving: boolean;
  leaving: boolean;
};

const FULL_LAYOUTS: Record<number, HomeCharacterLayout> = {
  1: { positions: [[0, 0, 0]], scale: 1 },
  2: {
    positions: [
      [-0.86, 0, 0],
      [0.86, 0, 0],
    ],
    scale: 1,
  },
  3: {
    positions: [
      [0, 0, 0.14],
      [-1.48, 0, -0.12],
      [1.48, 0, -0.12],
    ],
    scale: 1,
  },
  4: {
    positions: [
      [-0.76, 0, 0.22],
      [0.76, 0, 0.22],
      [-2.19, 0, -0.18],
      [2.19, 0, -0.18],
    ],
    scale: 0.93,
  },
};

// Compact 2×2-friendly arrangements for narrow viewports (spec #78).
const COMPACT_LAYOUTS: Record<number, HomeCharacterLayout> = {
  1: { positions: [[0, 0, 0]], scale: 0.95 },
  2: {
    positions: [
      [-0.65, 0, 0],
      [0.65, 0, 0],
    ],
    scale: 0.92,
  },
  3: {
    positions: [
      [0, 0, 0.3],
      [-0.96, 0, -0.24],
      [0.96, 0, -0.24],
    ],
    scale: 0.87,
  },
  4: {
    positions: [
      [-0.42, 0, 0.4],
      [0.42, 0, 0.4],
      [-1.17, 0, -0.45],
      [1.17, 0, -0.45],
    ],
    scale: 0.82,
  },
};

export function getHomeCharacterLayout(
  memberCount: number,
  options?: { compact?: boolean },
): HomeCharacterLayout {
  const layouts = options?.compact ? COMPACT_LAYOUTS : FULL_LAYOUTS;
  const clamped = Math.min(Math.max(Math.round(memberCount) || 1, 1), 4);
  const layout = layouts[clamped];

  return (
    layout ?? { positions: [[0, 0, 0]] as CharacterPosition[], scale: 0.85 }
  );
}

export function updateHomeCharacterSlots(
  previous: HomeCharacterSlot[],
  members: HomeMember[],
  layout: HomeCharacterLayout,
  animate: boolean,
): HomeCharacterSlot[] {
  const previousById = new Map(previous.map((slot) => [slot.member.userId, slot]));
  const hasEstablishedStage = previous.some((slot) => !slot.leaving);
  const active = members.map((member, index) => {
    const existing = previousById.get(member.userId);
    previousById.delete(member.userId);

    return {
      member,
      position: layout.positions[index] ?? layout.positions[0],
      scale: layout.scale,
      arriving: existing?.arriving ?? (animate && hasEstablishedStage),
      leaving: false,
    };
  });

  if (!animate || members.length === 0) return active;

  // Keep the old slot until the departing character finishes its motion.
  return active.concat(
    Array.from(previousById.values(), (slot) => ({ ...slot, leaving: true })),
  );
}
