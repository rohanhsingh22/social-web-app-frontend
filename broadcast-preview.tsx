import { useState } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { BroadcastDrawer, BroadcastPanel } from "./src/components/layout/broadcast-panel";
import type { BroadcastEvent } from "./src/features/notifications/use-broadcast-activity";
import "./src/index.css";

const examples = [
  { kind: "connection", label: "Connection request", detail: "Akira wants to connect" },
  { kind: "message", label: "New message", detail: "Open your conversation" },
  { kind: "gift", label: "Gift received", detail: "Diya sent you a star" },
  { kind: "thought", label: "New thought", detail: "Sana posted a thought" },
  { kind: "room", label: "My city", detail: "Riya joined your city room" },
  { kind: "reward", label: "Coins ready to claim", detail: "50 Event Coins" },
] as const;

function Preview() {
  const [entries, setEntries] = useState<BroadcastEvent[]>([]);
  const stream = { entries, signedIn: true, loading: false, isError: false, refetch: () => { throw new Error("Preview only"); } };
  function add() {
    setEntries((current) => {
      const index = current.length;
      return [...current, {
        ...examples[index % examples.length], id: String(index), href: "/activity",
        detail: `Update ${index + 1}: ${examples[index % examples.length].detail}`,
        createdAt: new Date(Date.UTC(2026, 11, 10, 12, index)).toISOString(),
      }];
    });
  }
  return <main className="mx-auto max-w-4xl p-6" style={{ "--workspace-gap": "0.5rem", "--workspace-radius": "0.75rem" } as React.CSSProperties}>
    <button type="button" onClick={add}>Add update</button>
    <BroadcastDrawer stream={stream} />
    <div className="desktop-workspace" style={{ display: "grid", height: "26rem" }}><div className="desktop-content" /><BroadcastPanel stream={stream} /></div>
  </main>;
}

createRoot(document.getElementById("root")!).render(<MemoryRouter><Preview /></MemoryRouter>);
