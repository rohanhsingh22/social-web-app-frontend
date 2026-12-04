import { Button } from "@/components/ui/button";
import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import { CharacterRenderer } from "@/components/character/CharacterRenderer";
import type { CharacterDefinitionDto } from "@/rtk/character/character-api";

// Look straight ahead at mid-body height. The default camera aims at the
// origin, which is where the model's feet are planted.
const previewCamera = {
  position: [0, 0.95, 4.2] as const,
  rotation: [0, 0, 0] as const,
  fov: 38,
};

// Character picker: exactly two free launch characters. Selection persists
// via PUT /characters/me — server validates ownership + compatibility.
export function CharacterPicker({
  characters,
  selectedId,
  loadout,
  pendingId,
  onSelect,
}: {
  characters: CharacterDefinitionDto[];
  selectedId: string | null;
  loadout?: Record<string, unknown>;
  pendingId?: string | null;
  onSelect: (characterId: string) => void;
}) {
  return (
    <div
      className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      role="group"
      aria-label="Choose your character"
    >
      {characters.map((c) => {
        const active = selectedId === c.id;
        const pending = pendingId === c.id;
        return (
          <Button
            variant="plain"
            size="none"
            key={c.id}
            type="button"
            aria-pressed={active}
            disabled={Boolean(pendingId)}
            onClick={() => onSelect(c.id)}
            className={`min-w-0 overflow-hidden rounded-xl border text-left transition-colors ${
              active ? "border-brand" : "border-line hover:border-line-strong"
            }`}
          >
            <div className="h-44 bg-surface-muted">
              <Canvas camera={previewCamera} dpr={[1, 1.5]} frameloop="demand">
                <ambientLight intensity={0.7} />
                <directionalLight position={[3, 5, 4]} intensity={1.4} />
                <Suspense fallback={null}>
                  <CharacterRenderer
                    character={{
                      definitionId: c.id,
                      loadout: active ? loadout : undefined,
                    }}
                    animate={false}
                    presentation="home"
                  />
                </Suspense>
              </Canvas>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 p-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">{c.name}</p>
                <p className="text-xs text-ink-muted">
                  {c.unlock.type === "free"
                    ? "Free"
                    : `${c.unlock.amount} event coins`}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  active
                    ? "bg-brand-soft text-brand-ink"
                    : "bg-surface-muted text-ink-muted"
                }`}
              >
                {pending ? "Saving…" : active ? "Selected" : "Select"}
              </span>
            </div>
          </Button>
        );
      })}
    </div>
  );
}
