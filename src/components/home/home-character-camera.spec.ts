import { describe, expect, it } from "vitest";
import { PerspectiveCamera, Vector3 } from "three";
import { fitHomeCameraDistance, getHomeCamera } from "./home-character-camera";
import { getHomeCharacterLayout } from "./home-character-layout";

describe("getHomeCamera", () => {
  it("frames every member count", () => {
    for (const count of [1, 2, 3, 4]) {
      const camera = getHomeCamera(count);

      expect(camera.position[2]).toBeGreaterThan(0);
      expect(camera.minDistance).toBeLessThanOrEqual(camera.maxDistance);
    }
  });

  it("pulls back as the cast grows", () => {
    const solo = getHomeCamera(1);
    const full = getHomeCamera(4);

    expect(full.position[2]).toBeGreaterThanOrEqual(solo.position[2]);
  });

  it("uses tighter framing on compact stages", () => {
    const full = getHomeCamera(4);
    const compact = getHomeCamera(4, { compact: true });

    expect(compact.position[2]).toBeLessThanOrEqual(full.position[2]);
  });

  it.each([0.45, 0.65, 1.32, 1.8].flatMap((aspect) => [
    { aspect, wide: false },
    { aspect, wide: true },
  ]))(
    "keeps each avatar and its nameplate in frame at aspect $aspect (wide: $wide)",
    ({ aspect, wide }) => {
      for (const count of [1, 2, 3, 4]) {
        const options = { compact: aspect < 1, wide };
        const config = getHomeCamera(count, options);
        if (wide) expect(config.fov).toBeGreaterThan(getHomeCamera(count, { ...options, wide: false }).fov);
        const layout = getHomeCharacterLayout(count, options);
        const camera = new PerspectiveCamera(config.fov, aspect, 0.1, 100);
        camera.position.set(
          config.position[0],
          config.position[1],
          fitHomeCameraDistance(config, layout.positions, layout.scale, aspect),
        );
        camera.lookAt(...config.target);
        camera.updateMatrixWorld();

        for (const [x, y, z] of layout.positions) {
          const width = 0.45 * layout.scale;
          for (const offset of [-width, width]) {
            const head = new Vector3(
              x + offset,
              y + 1.9 * layout.scale,
              z,
            ).project(camera);
            const label = new Vector3(
              x + offset,
              y,
              z + 0.46 * layout.scale,
            ).project(camera);
            expect(Math.abs(head.x)).toBeLessThan(0.96);
            expect(head.y).toBeLessThan(0.94);
            expect(Math.abs(label.x)).toBeLessThan(0.96);
            expect(label.y).toBeGreaterThan(-0.94);
          }
        }
      }
    },
  );
});
