import { useProgress } from "@react-three/drei";

// Loading overlay for the Home stage (spec #111): never a blank screen
// while GLBs stream in. Rendered as DOM over the Canvas.
export function HomeCharacterLoading() {
  const { active, progress } = useProgress();

  if (!active) {
    return null;
  }

  return (
    <div
      role="status"
      aria-label="Loading characters"
      className="pointer-events-none absolute inset-0 grid place-items-center"
    >
      <div className="rounded-lg border border-white/15 bg-[#171920]/90 px-4 py-2 text-sm font-medium text-[#f5eee6] backdrop-blur-sm">
        Loading characters… {Math.round(progress)}%
      </div>
    </div>
  );
}
