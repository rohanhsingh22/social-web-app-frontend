import { useCallback, useMemo, useSyncExternalStore } from "react";

export const hangarLighting = {
  sunset: {
    label: "Sunset",
    sky: "#578f99",
    horizon: "#ffb873",
    sun: "#ffe8b8",
    lamps: "#ffc078",
    keyLight: "#ffe0b4",
    keyIntensity: 2,
    ridges: ["#928171", "#625e53", "#454b41"],
  },
  daylight: {
    label: "Daylight",
    sky: "#5297c9",
    horizon: "#d6e6ed",
    sun: "#fff4d6",
    lamps: "#e4f7ff",
    keyLight: "#f4faff",
    keyIntensity: 2.4,
    ridges: ["#91aab8", "#647d8d", "#3e5964"],
  },
  midnight: {
    label: "Midnight",
    sky: "#192442",
    horizon: "#435e8a",
    sun: "#e2edff",
    lamps: "#9ec4ff",
    keyLight: "#acc7ff",
    keyIntensity: 1.1,
    ridges: ["#455473", "#364661", "#26344c"],
  },
} as const;

export type HomeDisplayPreferences = {
  lighting: keyof typeof hangarLighting;
  camera: "standard" | "wide";
  motion: boolean;
  shadows: boolean;
};

export const defaultHomeDisplay: HomeDisplayPreferences = {
  lighting: "sunset",
  camera: "standard",
  motion: true,
  shadows: true,
};

const storagePrefix = "hirotoli-home-display:";
const preferencesChanged = "hirotoli-home-display-change";
const memory = new Map<string, string>();

function decodePreferences(raw: string | null): HomeDisplayPreferences {
  if (!raw) return defaultHomeDisplay;

  try {
    const saved: Partial<HomeDisplayPreferences> | null = JSON.parse(raw);
    return {
      lighting: saved?.lighting && Object.hasOwn(hangarLighting, saved.lighting)
        ? saved.lighting : defaultHomeDisplay.lighting,
      camera: saved?.camera === "wide" ? "wide" : defaultHomeDisplay.camera,
      motion: saved?.motion !== false,
      shadows: saved?.shadows !== false,
    };
  } catch {
    return defaultHomeDisplay;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(preferencesChanged, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(preferencesChanged, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useHomeDisplayPreferences(userId: string | undefined) {
  const key = userId ? storagePrefix + userId : null;
  const read = useCallback(() => {
    if (!key) return null;
    try {
      return memory.get(key) ?? window.localStorage.getItem(key);
    } catch {
      return memory.get(key) ?? null;
    }
  }, [key]);
  const raw = useSyncExternalStore(subscribe, read, () => null);
  return useMemo(() => decodePreferences(raw), [raw]);
}

export function saveHomeDisplayPreferences(userId: string, preferences: HomeDisplayPreferences) {
  const key = storagePrefix + userId;
  const raw = JSON.stringify(preferences);
  let persisted = true;
  try {
    window.localStorage.setItem(key, raw);
    memory.delete(key);
  } catch {
    persisted = false;
    memory.set(key, raw);
  }
  window.dispatchEvent(new Event(preferencesChanged));
  return persisted;
}
