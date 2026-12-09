import { ChevronLeft, ChevronRight, PanelRightOpen, Radio } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import "./broadcast-panel.css";

const broadcastStorageKey = "hirotoli-channel-broadcast-open";

export function BroadcastPanel() {
  const [open, setOpen] = useState(() => {
    try {
      return window.localStorage.getItem(broadcastStorageKey) === "true";
    } catch {
      return false;
    }
  });
  const panelId = useId();
  const headingId = useId();
  const toggleLabel = open ? "Hide Broadcast panel" : "Show Broadcast panel";
  const ToggleIcon = open ? ChevronRight : ChevronLeft;

  function togglePanel() {
    const nextOpen = !open;
    setOpen(nextOpen);
    try {
      window.localStorage.setItem(broadcastStorageKey, String(nextOpen));
    } catch {
      // The panel can still be toggled when storage is unavailable.
    }
  }

  return (
    <div data-open={open} className="channel-broadcast-area relative z-20 hidden min-h-0 min-w-0 lg:block">
      <aside
        id={panelId}
        aria-labelledby={headingId}
        inert={!open}
        aria-hidden={!open}
        className="channel-broadcast-panel overflow-clip"
      >
        <div className="flex h-[3.875rem] min-w-60 items-center gap-2.5 border-b border-line bg-surface px-3.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-ink">
            <Radio className="size-4" aria-hidden />
          </span>
          <h2 id={headingId} className="text-sm font-semibold text-ink">Broadcast</h2>
        </div>
      </aside>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={cn(
          "absolute bottom-3 h-8 min-h-8 w-[var(--broadcast-toggle-width)] min-w-0 rounded-full border border-line bg-surface-muted focus-visible:-outline-offset-2 pointer-coarse:min-h-11 pointer-coarse:min-w-11",
          open ? "end-[calc(var(--workspace-gap)+0.5rem)]" : "end-0 rounded-e-none border-e-0",
        )}
        aria-label={toggleLabel}
        title={toggleLabel}
        aria-controls={panelId}
        aria-expanded={open}
        onClick={togglePanel}
      >
        <ToggleIcon className="size-4" aria-hidden />
      </Button>
    </div>
  );
}

export function BroadcastDrawer() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0 lg:hidden"
          aria-label="Show Broadcast panel"
          title="Show Broadcast panel"
        >
          <PanelRightOpen className="size-[18px]" aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" aria-describedby={undefined} className="w-[min(18rem,88vw)] gap-0 p-0">
        <SheetHeader className="border-b border-line px-4 py-5 pr-16 text-left">
          <SheetTitle className="flex items-center gap-2.5 text-base">
            <Radio className="size-4 text-brand-ink" aria-hidden />
            Broadcast
          </SheetTitle>
        </SheetHeader>
      </SheetContent>
    </Sheet>
  );
}
