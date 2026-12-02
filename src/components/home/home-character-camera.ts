// Camera framing derived from the member layout (spec #77): the camera
// frames all characters instead of scaling with count × spacing.

export type HomeCamera = {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  minDistance: number;
  maxDistance: number;
};

const FULL_CAMERAS: Record<number, HomeCamera> = {
  1: {
    position: [0, 1.34, 4.2],
    target: [0, 0.86, 0],
    fov: 36,
    minDistance: 3,
    maxDistance: 9,
  },
  2: {
    position: [0, 1.35, 4.4],
    target: [0, 0.86, 0],
    fov: 36,
    minDistance: 4,
    maxDistance: 11,
  },
  3: {
    position: [0, 1.38, 4.9],
    target: [0, 0.86, 0],
    fov: 36,
    minDistance: 5,
    maxDistance: 13,
  },
  4: {
    position: [0, 1.42, 5.5],
    target: [0, 0.84, 0],
    fov: 38,
    minDistance: 5,
    maxDistance: 13,
  },
};

const COMPACT_CAMERAS: Record<number, HomeCamera> = {
  1: {
    position: [0, 1.28, 4],
    target: [0, 0.83, 0],
    fov: 38,
    minDistance: 3,
    maxDistance: 8,
  },
  2: {
    position: [0, 1.32, 4.25],
    target: [0, 0.82, 0],
    fov: 38,
    minDistance: 3.5,
    maxDistance: 9,
  },
  3: {
    position: [0, 1.36, 4.7],
    target: [0, 0.78, 0],
    fov: 42,
    minDistance: 4,
    maxDistance: 11,
  },
  4: {
    position: [0, 1.42, 5.1],
    target: [0, 0.73, 0],
    fov: 44,
    minDistance: 4,
    maxDistance: 11,
  },
};

export function getHomeCamera(
  memberCount: number,
  options?: { compact?: boolean },
): HomeCamera {
  const cameras = options?.compact ? COMPACT_CAMERAS : FULL_CAMERAS;
  const clamped = Math.min(Math.max(Math.round(memberCount) || 1, 1), 4);
  const camera = cameras[clamped];

  return (
    camera ?? {
      position: [0, 1.5, 5] as [number, number, number],
      target: [0, 1.2, 0] as [number, number, number],
      fov: 40,
      minDistance: 3,
      maxDistance: 9,
    }
  );
}

export function fitHomeCameraDistance(
  camera: HomeCamera,
  positions: readonly [number, number, number][],
  scale: number,
  aspect: number,
): number {
  const horizontalSlope = Math.tan((camera.fov * Math.PI) / 360) * aspect;
  const avatarHalfWidth = 0.45 * scale;
  return Math.max(
    camera.position[2],
    ...positions.map(
      ([x, , z]) =>
        z + (Math.abs(x) + avatarHalfWidth) / (0.86 * horizontalSlope),
    ),
  );
}
