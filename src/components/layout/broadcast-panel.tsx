import { ChevronLeft, ChevronRight, PanelRightOpen, Radio } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { BroadcastStream } from "@/features/notifications/use-broadcast-activity";
import { BroadcastFeed } from "./broadcast-feed";
import "./broadcast-panel.css";

const broadcastStorageKey = "hirotoli-channel-broadcast-open";

export function BroadcastPanel({ stream }: { stream: BroadcastStream }) {
  const [open, setOpen] = useState(() => {
    try {
      return window.localStorage.getItem(broadcastStorageKey) !== "false";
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
        className="channel-broadcast-panel flex flex-col overflow-clip"
      >
        <div className="broadcast-panel-header">
          <h2 id={headingId} className="broadcast-panel-title"><Radio size={18} aria-hidden />Broadcast</h2>
          {stream.signedIn && <span className="broadcast-live-status">Live feed</span>}
        </div>
        {open && <BroadcastFeed stream={stream} />}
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

export function BroadcastDrawer({ stream }: { stream: BroadcastStream }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => { if (desktop.matches) setOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="relative shrink-0 lg:hidden"
          aria-label="Show Broadcast panel"
          title="Show Broadcast panel"
        >
          <PanelRightOpen className="size-[18px]" aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" aria-describedby={undefined} className="w-[min(19rem,88vw)] gap-0 p-0 lg:hidden">
        <SheetHeader className="broadcast-panel-header broadcast-drawer-header">
          <SheetTitle className="broadcast-panel-title"><Radio size={18} aria-hidden />Broadcast</SheetTitle>
          {stream.signedIn && <span className="broadcast-live-status">Live feed</span>}
        </SheetHeader>
        {open && <BroadcastFeed stream={stream} onNavigate={() => setOpen(false)} />}
      </SheetContent>
    </Sheet>
  );
}
