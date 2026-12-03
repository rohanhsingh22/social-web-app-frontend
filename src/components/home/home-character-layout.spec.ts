import { describe, expect, it } from "vitest";
import type { HomeMember } from "@/types/domain";
import { getHomeCharacterLayout, updateHomeCharacterSlots } from "./home-character-layout";

describe("getHomeCharacterLayout", () => {
  it("places a solo character center stage", () => {
    const layout = getHomeCharacterLayout(1);

    expect(layout.positions).toEqual([[0, 0, 0]]);
  });

  it("lines up two and three members horizontally", () => {
    expect(getHomeCharacterLayout(2).positions).toHaveLength(2);
    expect(getHomeCharacterLayout(3).positions).toHaveLength(3);

    const [middle, left, right] = getHomeCharacterLayout(3).positions;
    expect(left?.[0]).toBeLessThan(middle?.[0] ?? 0);
    expect(right?.[0]).toBeGreaterThan(middle?.[0] ?? 0);
  });

  it("arranges four members in two rows", () => {
    const layout = getHomeCharacterLayout(4);

    expect(layout.positions).toHaveLength(4);
    const front = layout.positions.filter(([, , z]) => z > 0);
    const back = layout.positions.filter(([, , z]) => z <= 0);
    expect(front).toHaveLength(2);
    expect(back).toHaveLength(2);
  });

  it("clamps out-of-range counts without inventing layouts", () => {
    expect(getHomeCharacterLayout(0).positions).toHaveLength(1);
    expect(getHomeCharacterLayout(99).positions).toHaveLength(4);
  });

  it("keeps compact arrangements tighter than full ones", () => {
    const full = getHomeCharacterLayout(3);
    const compact = getHomeCharacterLayout(3, { compact: true });

    const spread = (positions: number[][]) => {
      const xs = positions.map(([x]) => x ?? 0);
      return Math.max(...xs) - Math.min(...xs);
    };

    expect(spread(compact.positions)).toBeLessThan(spread(full.positions));
  });
});

describe("updateHomeCharacterSlots", () => {
  const host: HomeMember = {
    userId: "host",
    publicUserId: null,
    displayName: "Host",
    role: "OWNER",
    presence: "online",
    isSelf: true,
    isOwner: true,
    connectionStatus: "self",
    characterConfig: null,
    joinedAt: "2026-12-03T00:00:00Z",
  };
  const guest: HomeMember = {
    ...host,
    userId: "guest",
    displayName: "Guest",
    role: "PARTICIPANT",
    isSelf: false,
    isOwner: false,
    connectionStatus: "connected",
  };
  const solo = getHomeCharacterLayout(1);
  const shared = getHomeCharacterLayout(2);

  it("animates only the guest when the solo Home becomes shared", () => {
    const soloSlots = updateHomeCharacterSlots([], [host], solo, true);
    const joined = updateHomeCharacterSlots(soloSlots, [host, guest], shared, true);

    expect(joined).toMatchObject([
      { member: host, arriving: false, leaving: false },
      { member: guest, arriving: true, leaving: false },
    ]);
    expect(updateHomeCharacterSlots(joined, [{ ...host }, { ...guest }], shared, true))
      .toEqual(joined);
  });

  it("keeps the guest in their last slot during departure and reuses it on rejoin", () => {
    const joined = updateHomeCharacterSlots([], [host, guest], shared, true);
    const departed = updateHomeCharacterSlots(joined, [host], solo, true);

    expect(departed).toMatchObject([
      { member: host, position: solo.positions[0], leaving: false },
      { member: guest, position: shared.positions[1], leaving: true },
    ]);
    expect(updateHomeCharacterSlots(departed, [host, guest], shared, true)).toEqual(joined);
    expect(updateHomeCharacterSlots(joined, [host], solo, false)).toHaveLength(1);
  });
});
