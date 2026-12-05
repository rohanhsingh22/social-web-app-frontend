import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AudioLines, PanelsTopLeft, Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { broadcastPath } from "@/features/channels/broadcast-path";
import type { Channel } from "@/types/domain";

export function WorkspaceSwitcher({
  destinations, channels, toliChannel, cityChannel, ageChannel,
}: {
  destinations: { href: string; label: string }[];
  channels: Channel[];
  toliChannel?: Channel;
  cityChannel?: Channel;
  ageChannel?: Channel;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const rooms = [toliChannel, cityChannel, ageChannel].filter((channel): channel is Channel => Boolean(channel)).concat(channels);
  const entries = [
    ...destinations.map((entry) => ({ ...entry, group: "Workspace" })),
    ...rooms.map((channel) => ({
      href: broadcastPath(channel),
      label: channel.name,
      group: channel.type === "toli" ? "My Toli" : channel.type === "city" ? "My city" : channel.id === ageChannel?.id ? "Same Age Group" : "Live channel",
    })),
  ];
  const term = query.trim().toLocaleLowerCase();
  const results = entries.filter(({ label, group }) => `${label} ${group}`.toLocaleLowerCase().includes(term));

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) setQuery("");
  }

  useEffect(() => {
    function onShortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k") return;
      if (!open && document.querySelector('[role="dialog"][data-state="open"]')) return;
      event.preventDefault();
      changeOpen(!open);
    }
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <button type="button" className="desktop-launcher" aria-label="Quick switch" title="Quick switch" aria-keyshortcuts="Control+k Meta+k">
          <Search size={18} aria-hidden />
          <span>Quick switch</span>
          <kbd>Ctrl K</kbd>
        </button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[min(32rem,85dvh)] max-w-lg flex-col gap-3 overflow-hidden rounded-2xl p-4 sm:rounded-2xl">
        <DialogTitle>Quick switch</DialogTitle>
        <DialogDescription className="sr-only">Find a workspace or live channel.</DialogDescription>
        <form
          className="flex items-center gap-3 rounded-xl border border-line bg-background px-3 focus-within:border-brand-ink"
          onSubmit={(event) => {
            event.preventDefault();
            if (!results[0]) return;
            navigate(results[0].href);
            changeOpen(false);
          }}
        >
          <Search size={18} className="shrink-0 text-ink-muted" aria-hidden />
          <input
            aria-label="Find a workspace or room"
            placeholder="Find a workspace or room"
            enterKeyHint="go"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="min-h-11 w-full min-w-0 bg-transparent focus-visible:outline-none"
          />
          <button
            type="submit"
            disabled={results.length === 0}
            className="min-h-8 shrink-0 rounded-md bg-brand-soft px-2.5 text-sm font-semibold text-brand-ink transition-colors enabled:hover:bg-surface-hover disabled:opacity-45"
          >
            Open
          </button>
        </form>
        <ul className="sidebar-scrollbar min-h-0 space-y-0.5 overflow-y-auto p-1" aria-label="Destinations">
          {results.map(({ href, label, group }) => (
            <li key={`${group}:${href}`}>
              <Link to={href} onClick={() => changeOpen(false)} className="flex min-h-10 items-center gap-3 rounded-lg px-2 text-sm hover:bg-surface-hover focus-visible:bg-surface-hover">
                {group === "Workspace" ? <PanelsTopLeft size={16} aria-hidden /> : <AudioLines size={16} aria-hidden />}
                <span className="min-w-0 flex-1 truncate">{label}</span>
                <span className="text-xs text-ink-muted">{group}</span>
              </Link>
            </li>
          ))}
        </ul>
        {results.length === 0 && <p role="status" className="px-2 pb-2 text-sm text-ink-muted">No destinations found.</p>}
      </DialogContent>
    </Dialog>
  );
}
