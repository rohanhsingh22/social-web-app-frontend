import { Link } from "react-router-dom";
import { useDispatch } from "react-redux";
import { showUpdateFeedback } from "@/store/ui-slice";
import { Aperture, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  defaultHomeDisplay,
  hangarLighting,
  saveHomeDisplayPreferences,
  useHomeDisplayPreferences,
  type HomeDisplayPreferences,
} from "@/components/home/home-display-preferences";
import { SettingsPanel } from "./settings-panel";

const lightingOptions = Object.entries(hangarLighting) as [
  HomeDisplayPreferences["lighting"],
  (typeof hangarLighting)[HomeDisplayPreferences["lighting"]],
][];

const cameraOptions = [
  { id: "standard", label: "Standard" },
  { id: "wide", label: "Wide" },
] as const;

const toggles = [
  { id: "motion", label: "Lobby motion", description: "Animate characters and scene effects." },
  { id: "shadows", label: "3D shadows", description: "Show shadows from characters and scenery." },
] as const;

export function HomeDisplaySettings({ userId }: { userId: string }) {
  const dispatch = useDispatch();
  const display = useHomeDisplayPreferences(userId);
  const isDefault = display.lighting === defaultHomeDisplay.lighting &&
    display.camera === defaultHomeDisplay.camera &&
    display.motion === defaultHomeDisplay.motion &&
    display.shadows === defaultHomeDisplay.shadows;

  function update(patch: Partial<HomeDisplayPreferences>) {
    save({ ...display, ...patch });
  }

  function save(preferences: HomeDisplayPreferences) {
    const persisted = saveHomeDisplayPreferences(userId, preferences);
    dispatch(showUpdateFeedback(persisted
      ? { tone: "success", message: "Home display updated on this browser." }
      : { tone: "error", message: "Home display changed for now, but could not be saved in this browser." }));
  }

  return (
    <SettingsPanel title="Home display" description="Changes apply to your view on this browser.">
      <div className="space-y-5 p-4 sm:p-5">
        <fieldset>
          <legend className="mb-2.5 text-sm font-semibold">Hangar lighting</legend>
          <div className="grid grid-cols-3 gap-2">
            {lightingOptions.map(([id, palette]) => (
              <label key={id} className="relative min-w-0 cursor-pointer">
                <input
                  type="radio"
                  name="hangar-lighting"
                  className="peer sr-only"
                  checked={display.lighting === id}
                  onChange={() => update({ lighting: id })}
                />
                <span className="block overflow-hidden rounded-lg border border-line bg-background peer-checked:border-brand-ink peer-checked:text-brand-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-ink">
                  <span
                    aria-hidden
                    className="relative block h-12 overflow-hidden sm:h-16"
                    style={{
                      background: `radial-gradient(circle at 67% 48%, ${palette.sun} 0 8%, transparent 10%), linear-gradient(${palette.sky}, ${palette.horizon})`,
                    }}
                  >
                    <span
                      className="absolute inset-x-0 bottom-0 h-3/5"
                      style={{
                        background: palette.ridges[2],
                        clipPath: "polygon(0 35%, 18% 4%, 38% 52%, 59% 28%, 79% 64%, 100% 24%, 100% 100%, 0 100%)",
                      }}
                    />
                  </span>
                  <span className="block px-1 py-2 text-center text-xs font-semibold sm:text-sm">{palette.label}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Camera framing</legend>
          <div className="inline-flex gap-1 rounded-lg border border-line bg-background p-1">
            {cameraOptions.map(({ id, label }) => (
              <label key={id} className="relative cursor-pointer">
                <input type="radio" name="home-camera" className="peer sr-only"
                  checked={display.camera === id} onChange={() => update({ camera: id })} />
                <span className="block rounded-md px-3 py-2 text-sm font-medium text-ink-muted peer-checked:bg-brand-soft peer-checked:text-brand-ink peer-focus-visible:outline-2 peer-focus-visible:outline-brand-ink">
                  {label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="divide-y divide-line border-y border-line">
          {toggles.map(({ id, label, description }) => (
            <div key={id} className="settings-row">
              <div>
                <label className="cursor-pointer text-sm font-semibold" htmlFor={`home-display-${id}`}>{label}</label>
                <p id={`home-display-${id}-description`} className="text-xs text-ink-muted">{description}</p>
              </div>
              <Switch
                className="shrink-0"
                id={`home-display-${id}`}
                aria-describedby={`home-display-${id}-description`}
                checked={display[id]}
                onCheckedChange={(checked) => update({ [id]: checked })}
              />
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button asChild variant="outline" className="settings-action">
            <Link to="/home"><Aperture className="size-4" aria-hidden /> View in Home</Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="settings-action"
            disabled={isDefault}
            onClick={() => save(defaultHomeDisplay)}
          >
            <RotateCcw className="size-4" aria-hidden /> Reset defaults
          </Button>
        </div>
      </div>
    </SettingsPanel>
  );
}
