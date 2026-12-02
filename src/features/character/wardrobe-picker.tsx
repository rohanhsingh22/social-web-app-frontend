import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  useMyCharacterQuery,
  useSaveCharacterMutation,
} from "@/rtk/character/character-api";

// Wardrobe: supported equipment slots render from the loadout (spec §7).
// Launch slots with base options: headwear + eyewear. Full outfits stay
// exclusive with top/bottom (server-enforced).
const HEADWEAR_OPTIONS = [
  { id: "", label: "None" },
  { id: "headwear-base-cap-01", label: "Baseball cap" },
];

const EYEWEAR_OPTIONS = [
  { id: "", label: "None" },
  { id: "eyewear-base-glasses-01", label: "Slim-frame glasses" },
];

export function WardrobePicker() {
  const selection = useMyCharacterQuery();
  const [save, saveState] = useSaveCharacterMutation();
  const [headwear, setHeadwear] = useState<string | null>(null);
  const [eyewear, setEyewear] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const character = selection.data?.character;
  const activeHeadwear =
    headwear ?? (character?.loadout.headwearId as string | undefined) ?? "";
  const activeEyewear =
    eyewear ?? (character?.loadout.eyewearId as string | undefined) ?? "";

  if (selection.isLoading) {
    return <p className="text-sm text-ink-subtle">Loading wardrobe…</p>;
  }

  const saveWardrobe = async () => {
    if (!character || saveState.isLoading) {
      return;
    }
    const loadout: Record<string, unknown> = {
      ...(character.loadout as Record<string, unknown>),
      headwearId: activeHeadwear || undefined,
      eyewearId: activeEyewear || undefined,
    };
    if (!activeHeadwear) {
      delete loadout.headwearId;
    }
    if (!activeEyewear) {
      delete loadout.eyewearId;
    }
    const result = await save({
      characterId: character.definition.id,
      loadout,
    });
    if ("error" in result) return;
    setHeadwear(null);
    setEyewear(null);
    setSaved(true);
  };

  if (!character) {
    return (
      <p className="text-sm text-ink-muted">
        Choose a Home character before changing your wardrobe.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-ink">Headwear</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {HEADWEAR_OPTIONS.map((opt) => (
            <Button
              key={opt.id || "none"}
              variant={activeHeadwear === opt.id ? "default" : "outline"}
              size="sm"
              className="settings-action"
              aria-pressed={activeHeadwear === opt.id}
              disabled={saveState.isLoading}
              onClick={() => {
                setHeadwear(opt.id);
                setSaved(false);
              }}
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </div>
      <div>
        <p className="text-sm font-semibold text-ink">Eyewear</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {EYEWEAR_OPTIONS.map((opt) => (
            <Button
              key={opt.id || "none"}
              variant={activeEyewear === opt.id ? "default" : "outline"}
              size="sm"
              className="settings-action"
              aria-pressed={activeEyewear === opt.id}
              disabled={saveState.isLoading}
              onClick={() => {
                setEyewear(opt.id);
                setSaved(false);
              }}
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </div>
      <Button
        size="sm"
        className="settings-action"
        disabled={
          saveState.isLoading || (headwear === null && eyewear === null)
        }
        onClick={() => void saveWardrobe()}
      >
        {saveState.isLoading ? "Saving…" : "Save wardrobe"}
      </Button>
      {saveState.isError && (
        <p className="text-sm text-danger-ink" role="alert">
          Couldn’t save your wardrobe. Try again.
        </p>
      )}
      {saved && (
        <p role="status" className="text-sm text-success-ink">
          Wardrobe saved.
        </p>
      )}
    </div>
  );
}
