import type { HomeWorldTheme } from "./home-world-types";

// The Home world is independent of the application's color mode.
export const DEFAULT_HIROTOLI_WORLD: HomeWorldTheme = {
  id: "hirotoli-hangar",
  name: "HiRotoli Hangar",
  version: 1,
  environment: {
    background: { url: "color:#233331", kind: "color" },
  },
  lighting: {
    ambient: { color: "#d7e2d7", intensity: 0.72 },
    directional: { color: "#ffe0b4", intensity: 2.0, position: [-4, 5, 5] },
    pointLights: [
      { color: "#ffbe78", intensity: 16, position: [-4, 2.2, -4.3] },
      { color: "#ffbe78", intensity: 16, position: [4, 2.2, -4.3] },
    ],
  },
  atmosphere: {
    fog: { color: "#ac9276", near: 17, far: 47 },
    effects: [{ kind: "contact-shadows", enabled: false }],
  },
  decorations: [],
  characterStage: { position: [0, 0, 0], rotation: [0, 0, 0], scale: 1 },
  camera: { position: [0, 1.34, 4.2], target: [0, 0.86, 0] },
};
