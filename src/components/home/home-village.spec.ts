import { describe, expect, it } from "vitest";
import {
  STAGE_CLEAR_RADIUS,
  getVillageProps,
  stageClearanceViolations,
} from "./home-village-layout";

describe("Hirotoli Village v1 (Phase 5)", () => {
  it("lays out deterministically with a clear character stage", () => {
    const first = getVillageProps();
    const second = getVillageProps();
    expect(second).toEqual(first);
    expect(stageClearanceViolations(first)).toEqual([]);
    expect(STAGE_CLEAR_RADIUS).toBeGreaterThanOrEqual(2.5);
  });

  it("composes houses, plaza, fountain, bridge, greenery and meeting props", () => {
    const kinds = getVillageProps().map((p) => p.kind);
    for (const required of [
      "house",
      "plaza",
      "fountain",
      "bridge",
      "stream",
      "path",
      "tree",
      "bush",
      "flowers",
      "rock",
      "bench",
      "lantern",
    ] as const) {
      expect(kinds).toContain(required);
    }
    expect(kinds.filter((k) => k === "house")).toHaveLength(3);
  });
});
