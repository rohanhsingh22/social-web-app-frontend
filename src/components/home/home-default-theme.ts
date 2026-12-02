import type { HomeWorldTheme } from "./home-world-types";

// The Home world is independent of the application's color mode.
export const DEFAULT_HIROTOLI_WORLD: HomeWorldTheme = {
  id: "hirotoli-rooftop",
  name: "HiRotoli Rooftop",
  version: 1,
  environment: {
    background: { url: "color:#1b293d", kind: "color" },
    sky: { url: "/hirotoli/home/rooftop-skyline.webp", kind: "image" },
  },
  lighting: {
    ambient: { color: "#d4ddec", intensity: 0.5 },
    directional: { color: "#ffdbb6", intensity: 2.2, position: [-3, 5, 5] },
    pointLights: [
      { color: "#ffbb71", intensity: 15, position: [-3.5, 0.85, -3.9] },
      { color: "#ffbb71", intensity: 15, position: [3.5, 0.85, -3.9] },
    ],
  },
  atmosphere: {
    fog: { color: "#273548", near: 16, far: 42 },
    effects: [{ kind: "contact-shadows", enabled: false }],
  },
  decorations: [],
  characterStage: { position: [0, 0, 0], rotation: [0, 0, 0], scale: 1 },
  camera: { position: [0, 1.34, 4.2], target: [0, 0.86, 0] },
};
