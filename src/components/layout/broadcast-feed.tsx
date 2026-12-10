import { Coins, Gift, Lightbulb, MessageCircle, Radio, UserRoundPlus, UsersRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { BroadcastEvent, BroadcastStream } from "@/features/notifications/use-broadcast-activity";

const timestamp = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const timestampDetails = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

const icons = {
  connection: UserRoundPlus, message: MessageCircle, gift: Gift,
  reward: Coins, thought: Lightbulb, room: UsersRound,
};

function BroadcastRow({ event, onNavigate }: {
  event: BroadcastEvent;
  onNavigate?: () => void;
}) {
  const Icon = icons[event.kind];
  const date = new Date(event.createdAt);
  const hasTimestamp = Number.isFinite(date.getTime());

  return (
    <li className="broadcast-activity-row" data-kind={event.kind}>
      <Link to={event.href} className="broadcast-activity-link" onClick={onNavigate}>
        <span className="broadcast-time-column">
          {hasTimestamp && <time dateTime={date.toISOString()} title={timestampDetails.format(date)}>{timestamp.format(date)}</time>}
        </span>
        <span className="broadcast-activity-copy">
          <span className="broadcast-activity-label">
            <Icon size={13} aria-hidden />
            <strong>{event.label}</strong>
          </span>
          <span className="broadcast-activity-detail">{event.detail}</span>
        </span>
      </Link>
    </li>
  );
}

export function BroadcastFeed({ stream, onNavigate }: { stream: BroadcastStream; onNavigate?: () => void }) {
  const grid = useRef<HTMLOListElement>(null);
  const [capacity, setCapacity] = useState(0);
  const visible = capacity > 0 ? stream.entries.slice(-capacity) : [];

  useEffect(() => {
    const node = grid.current;
    if (!node) return;
    const measure = () => {
      const style = window.getComputedStyle(node);
      const row = Number.parseFloat(style.gridAutoRows);
      setCapacity(row > 0 ? Math.floor(node.clientHeight / row) : 0);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="broadcast-feed">
      <div className="broadcast-feed-window">
        <ol ref={grid} className="broadcast-feed-grid" aria-label="Recent broadcasts" aria-live="polite" aria-relevant="additions">
          {visible.map((event) => <BroadcastRow key={event.id} event={event} onNavigate={onNavigate} />)}
        </ol>
        {!stream.entries.length && (
          <div className="broadcast-feed-empty">
            <Radio size={26} aria-hidden />
            <p className="text-sm font-semibold text-ink">{!stream.signedIn ? "Sign in to see activity" : stream.loading ? "Checking for activity" : stream.isError ? "Couldn’t load activity" : "All quiet for now"}</p>
            {!stream.signedIn && <Link to="/login" onClick={onNavigate} className="text-sm font-medium text-brand-ink underline underline-offset-4">Sign in</Link>}
            {stream.signedIn && stream.isError && <button type="button" onClick={() => void stream.refetch()} className="text-sm font-medium text-brand-ink underline underline-offset-4">Try again</button>}
          </div>
        )}
      </div>
    </div>
  );
}
