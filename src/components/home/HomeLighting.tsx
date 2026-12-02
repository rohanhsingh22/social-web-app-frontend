import type { HomeWorldTheme } from "./home-world-types";

// Lighting driven entirely by theme (spec §13). The village sun is warm
// daylight; legacy themes keep their stage looks. UI light/dark mode never
// reaches here (spec §19).
export function HomeLighting({ theme }: { theme: HomeWorldTheme }) {
  const dir = theme.lighting.directional;
  const light = theme.id.includes("light");
  const village = theme.id === "hirotoli-village";
  const rooftop = theme.id === "hirotoli-rooftop";
  const hemiSky = rooftop
    ? "#b6c7e2"
    : village
      ? "#fff6e6"
      : light
        ? "#ffffff"
        : "#8ea2ff";
  const hemiGround = rooftop
    ? "#75665e"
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
        args={[hemiSky, hemiGround, rooftop ? 0.8 : village ? 0.55 : 0.5]}
      />
      <directionalLight
        position={dir?.position ?? [4, 8, 5]}
        intensity={dir?.intensity ?? 1.6}
        color={dir?.color ?? "#ffffff"}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={rooftop ? 0.025 : 0}
      />
      <directionalLight
        position={[-4, 5, -3]}
        intensity={rooftop ? 0.3 : 0.5}
      />
      {/* Cool back-rim so pillars/walls separate from the backdrop */}
      <directionalLight
        position={[0, 5, -6]}
        intensity={rooftop ? 0.55 : village ? 0.4 : light ? 0.5 : 0.9}
        color={
          rooftop
            ? "#b4c6e8"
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
