import type { HomeWorldTheme } from "./home-world-types";
import { DEFAULT_HIROTOLI_WORLD } from "./home-default-theme";
import { hangarLighting, type HomeDisplayPreferences } from "./home-display-preferences";

// Lighting driven entirely by theme (spec §13). The village sun is warm
// daylight; legacy themes keep their stage looks. UI light/dark mode never
// reaches here (spec §19).
export function HomeLighting({
  theme,
  shadows,
  hangarLighting: lighting,
}: {
  theme: HomeWorldTheme;
  shadows: boolean;
  hangarLighting: HomeDisplayPreferences["lighting"];
}) {
  const dir = theme.lighting.directional;
  const light = theme.id.includes("light");
  const village = theme.id === "hirotoli-village";
  const hangar = theme.id === DEFAULT_HIROTOLI_WORLD.id;
  const preset = hangarLighting[lighting];
  const defaultDirection = DEFAULT_HIROTOLI_WORLD.lighting.directional;
  const keyColor = hangar && dir?.color === defaultDirection?.color
    ? preset.keyLight : dir?.color;
  const keyIntensity = hangar && dir?.intensity === defaultDirection?.intensity
    ? preset.keyIntensity : dir?.intensity;
  const hemiSky = hangar
    ? "#c0dad2"
    : village
      ? "#fff6e6"
      : light
        ? "#ffffff"
        : "#8ea2ff";
  const hemiGround = hangar
    ? "#80664e"
    : village
      ? "#7a9a6a"
      : light
        ? "#b9c4da"
        : "#1a1c2e";
  return (
    <>
      <ambientLight
        intensity={theme.lighting.ambient.intensity ?? 0.65}
        color={theme.lighting.ambient.color ?? "#ffffff"}
      />
      {/* Soft sky/ground fill so structures read in both modes */}
      <hemisphereLight
        args={[hemiSky, hemiGround, hangar ? 0.8 : village ? 0.55 : 0.5]}
      />
      <directionalLight
        position={dir?.position ?? [4, 8, 5]}
        intensity={keyIntensity ?? 1.6}
        color={keyColor ?? "#ffffff"}
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={hangar ? 0.025 : 0}
      />
      <directionalLight
        position={[-4, 5, -3]}
        intensity={hangar ? 0.3 : 0.5}
      />
      {/* Cool back-rim so pillars/walls separate from the backdrop */}
      <directionalLight
        position={[0, 5, -6]}
        intensity={hangar ? 0.55 : village ? 0.4 : light ? 0.5 : 0.9}
        color={
          hangar
            ? preset.lamps
            : village
              ? "#bfe3f0"
              : light
                ? "#93c5fd"
                : "#7dd3fc"
        }
      />
      {theme.lighting.pointLights?.map((light, i) => (
        <pointLight
          key={i}
          position={light.position ?? [0, 2, 0]}
          intensity={light.intensity ?? 1}
          color={light.color ?? "#ffffff"}
        />
      ))}
    </>
  );
}
