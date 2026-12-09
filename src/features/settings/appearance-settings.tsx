import { useSyncExternalStore } from "react";
import { Check, Hash, Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SettingsPanel } from "@/features/settings/settings-panel";
import { accentOptions, DEFAULT_THEME, type ThemeState } from "@/lib/theme";
import { cn } from "@/lib/utils";

const themeChoices = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

const systemThemeQuery = "(prefers-color-scheme: dark)";

function subscribeToSystemTheme(onChange: () => void) {
  const media = window.matchMedia(systemThemeQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function prefersDark() {
  return window.matchMedia(systemThemeQuery).matches;
}

function AppearancePreview({ theme }: { theme: ThemeState }) {
  const systemDark = useSyncExternalStore(
    subscribeToSystemTheme,
    prefersDark,
    () => false,
  );
  const dark = theme.mode === "dark" || (theme.mode === "system" && systemDark);
  const accent =
    accentOptions.find((option) => option.value === theme.accent)?.swatch ??
    "#ff2e63";

  return (
    <div className="flex min-w-0 flex-col bg-surface-muted/55 p-4 sm:p-6">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
        <span
          className="size-2.5 rounded-full"
          style={{ backgroundColor: accent }}
          aria-hidden
        />
        Live preview
      </div>
      <div
        data-appearance-preview={dark ? "dark" : "light"}
        data-preview-accent={theme.accent}
        aria-hidden
        className={cn(
          "grid min-h-48 flex-1 grid-cols-[2.75rem_minmax(0,1fr)] overflow-hidden rounded-xl border shadow-sm sm:grid-cols-[6.5rem_minmax(0,1fr)] @min-[42rem]/appearance:min-h-80",
          dark
            ? "border-[#2c3347] bg-[#0e1018] text-[#f3f4fb]"
            : "border-[#dfe4ee] bg-[#f6f7fb] text-[#1a1c2e]",
        )}
      >
        <div
          className={cn(
            "grid content-start gap-3 border-r px-2.5 py-3",
            dark
              ? "border-[#2c3347] bg-[#161927]"
              : "border-[#dfe4ee] bg-white",
          )}
        >
          <span className="hidden pl-1 text-sm font-semibold sm:block">
            HiRotoli
          </span>
          <span
            className="hidden size-4 rounded-[5px] max-sm:block"
            style={{ backgroundColor: accent }}
          />
          <div
            className="flex items-center gap-1.5 rounded-md px-1 py-1.5 text-xs font-semibold"
            style={{
              backgroundColor: `color-mix(in srgb, ${accent} 18%, transparent)`,
            }}
          >
            <Hash className="size-3 shrink-0" />
            <span className="hidden sm:inline">General</span>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-3 p-3 sm:p-4 @min-[42rem]/appearance:p-5">
          <div className="flex min-w-0 items-center gap-2">
            <Hash className="size-4 shrink-0 opacity-60" />
            <span className="text-sm font-semibold">General</span>
          </div>
          <div className="flex items-start gap-2">
            <span
              className="mt-0.5 size-6 shrink-0 rounded-full"
              style={{ backgroundColor: accent }}
            />
            <p
              className={cn(
                "rounded-lg px-2.5 py-1.5 text-xs leading-5",
                dark ? "bg-[#161927]" : "bg-white",
              )}
            >
              Hey, glad you’re here.
            </p>
          </div>
          <div
            className={cn(
              "mt-auto flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs",
              dark
                ? "border-[#2c3347] text-[#a7b0c7]"
                : "border-[#dfe4ee] text-[#60677b]",
            )}
          >
            Message General
            <span
              className="size-3 shrink-0 rounded-full"
              style={{ backgroundColor: accent }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function AppearanceSettings({
  theme,
  onChange,
  disabled,
}: {
  theme: ThemeState;
  onChange: (theme: ThemeState) => void;
  disabled: boolean;
}) {
  return (
    <SettingsPanel
      title="Theme and accent"
      description="Preview your choices here, then save to apply them across HiRotoli."
      size="lg"
    >
      <div className="@container/appearance">
        <div className="grid @min-[42rem]/appearance:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <AppearancePreview theme={theme} />
          <fieldset
            disabled={disabled}
            className="min-w-0 border-t border-line p-4 sm:p-6 @min-[42rem]/appearance:border-l @min-[42rem]/appearance:border-t-0"
          >
            <div role="group" aria-label="Color mode">
              <p className="mb-2.5 text-[15px] font-semibold">Color mode</p>
              <div className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-surface-muted p-1">
                {themeChoices.map(({ value, label, icon: Icon }) => (
                  <Button
                    variant="plain"
                    size="none"
                    key={value}
                    type="button"
                    aria-pressed={theme.mode === value}
                    onClick={() => onChange({ ...theme, mode: value })}
                    className={cn(
                      "flex min-h-10 items-center justify-center gap-1 rounded-lg px-1 text-sm! font-semibold! transition-colors sm:gap-1.5 max-md:min-h-11 pointer-coarse:min-h-11",
                      theme.mode === value
                        ? "bg-surface text-brand-ink ring-1 ring-line"
                        : "text-ink-muted hover:bg-surface-hover hover:text-ink",
                    )}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden />
                    {label}
                  </Button>
                ))}
              </div>
            </div>
            <div role="group" aria-label="Accent color" className="mt-5">
              <p className="mb-2.5 text-[15px] font-semibold">Accent color</p>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(3.5rem,1fr))] gap-1.5">
                {accentOptions.map(({ value, label, swatch }) => (
                  <Button
                    variant="plain"
                    size="none"
                    key={value}
                    type="button"
                    aria-pressed={theme.accent === value}
                    onClick={() => onChange({ ...theme, accent: value })}
                    className={cn(
                      "flex min-h-15 min-w-0 flex-col items-center justify-center gap-1.5 rounded-lg border px-0.5 py-1.5 text-xs! font-medium!",
                      theme.accent === value
                        ? "border-line-strong bg-brand-soft text-ink"
                        : "border-transparent text-ink-muted hover:bg-surface-muted",
                    )}
                  >
                    <span
                      className="grid size-6 place-items-center rounded-full"
                      style={{ backgroundColor: swatch }}
                      aria-hidden
                    >
                      {theme.accent === value && (
                        <span className="grid size-4 place-items-center rounded-full bg-white text-[#131624]">
                          <Check className="size-3" />
                        </span>
                      )}
                    </span>
                    {label}
                  </Button>
                ))}
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              className="settings-action mt-3 text-ink-muted"
              onClick={() => onChange(DEFAULT_THEME)}
            >
              Restore appearance defaults
            </Button>
          </fieldset>
        </div>
      </div>
    </SettingsPanel>
  );
}
