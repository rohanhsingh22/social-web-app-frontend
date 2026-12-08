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
        <button type="button" className="desktop-launcher" aria-label="Quick switch" title="Quick switch (Ctrl+K or ⌘K)" aria-keyshortcuts="Control+k Meta+k">
          <Search size={15} aria-hidden />
          <span>Quick switch</span>
        </button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[min(28rem,85dvh)] max-w-[26rem] flex-col gap-2 overflow-hidden rounded-xl p-3 sm:rounded-xl [&>button]:top-2 [&>button]:right-2">
        <DialogTitle className="flex min-h-9 items-center pr-11 text-base">Quick switch</DialogTitle>
        <DialogDescription className="sr-only">Find a workspace or live channel.</DialogDescription>
        <form
          className="flex items-center gap-2 rounded-lg border border-line bg-background px-2 focus-within:border-brand-ink"
          onSubmit={(event) => {
            event.preventDefault();
            if (!results[0]) return;
            navigate(results[0].href);
            changeOpen(false);
          }}
        >
          <Search size={15} className="shrink-0 text-ink-muted" aria-hidden />
          <input
            aria-label="Find a workspace or room"
            placeholder="Find a workspace or room"
            enterKeyHint="go"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="min-h-9 w-full min-w-0 bg-transparent text-sm focus-visible:outline-none pointer-coarse:min-h-11 pointer-coarse:text-base"
          />
          <button
            type="submit"
            disabled={results.length === 0}
            className="min-h-7 shrink-0 rounded-md bg-brand-soft px-2 text-xs font-semibold text-brand-ink transition-colors enabled:hover:bg-surface-hover disabled:opacity-45 pointer-coarse:min-h-11"
          >
            Open
          </button>
        </form>
        {results.length > 0 && (
          <ul className="sidebar-scrollbar min-h-0 overflow-y-auto" aria-label="Destinations">
            {results.map(({ href, label, group }) => (
              <li key={`${group}:${href}`}>
                <Link to={href} onClick={() => changeOpen(false)} className="flex min-h-8 items-center gap-2 rounded-md px-2 text-sm hover:bg-surface-hover focus-visible:bg-surface-hover pointer-coarse:min-h-11">
                  {group === "Workspace" ? <PanelsTopLeft size={14} className="shrink-0" aria-hidden /> : <AudioLines size={14} className="shrink-0" aria-hidden />}
                  <span className="min-w-0 flex-1 truncate">{label}</span>
                  <span className="shrink-0 text-[11px] text-ink-muted">{group}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {results.length === 0 && <p role="status" className="px-2 py-1 text-sm text-ink-muted">No destinations found.</p>}
      </DialogContent>
    </Dialog>
  );
}
