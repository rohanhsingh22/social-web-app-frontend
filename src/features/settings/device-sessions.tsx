import { useState } from "react";
import { MonitorSmartphone } from "lucide-react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { SettingsPanel } from "@/features/settings/settings-panel";
import { useRevokeSessionMutation, useSessionsQuery } from "@/rtk/auth/auth-api";

function deviceLabel(agent: string | null) {
  if (!agent) return "Unknown device";
  const browser = /Edg\//i.test(agent) ? "Edge" : /Firefox/i.test(agent) ? "Firefox"
    : /Chrome|CriOS/i.test(agent) ? "Chrome" : /Safari/i.test(agent) ? "Safari" : "Browser";
  const device = /Android/i.test(agent) ? "Android" : /iPhone|iPad/i.test(agent) ? "iOS"
    : /Windows/i.test(agent) ? "Windows" : /Macintosh/i.test(agent) ? "macOS"
    : /Linux/i.test(agent) ? "Linux" : null;
  return device ? browser + " on " + device : browser;
}

export function DeviceSessions() {
  const query = useSessionsQuery(undefined, { refetchOnMountOrArgChange: true });
  const [revoke, update] = useRevokeSessionMutation();
  const [target, setTarget] = useState<string>();
  const [error, setError] = useState(false);
  const sessions = query.currentData ?? [];

  async function confirm() {
    if (!target || update.isLoading) return;
    setError(false);
    try {
      await revoke(target).unwrap();
      setTarget(undefined);
    } catch {
      setError(true);
      setTarget(undefined);
    }
  }

  return (
    <SettingsPanel title="Devices and sessions" description="Review signed-in sessions and sign out remotely.">
      <div className="grid gap-3 p-4 sm:p-5">
        {query.isLoading && <p role="status" className="text-sm text-ink-muted">Loading sessions...</p>}
        {query.isError && <Button variant="outline" onClick={() => void query.refetch()}>Retry loading sessions</Button>}
        {error && <p role="alert" className="text-sm text-danger-ink">Could not sign out that session.</p>}
        <ul className="divide-y divide-line">
          {sessions.map((session) => (
            <li key={session.id} className="flex items-center gap-3 py-2.5">
              <MonitorSmartphone className="size-5 shrink-0" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{deviceLabel(session.userAgent)}</p>
                <p className="text-xs text-ink-muted">{session.current ? "Current session" : "Session started " + new Date(session.createdAt).toLocaleString()}</p>
              </div>
              {!session.current && <Button size="sm" variant="outline" onClick={() => setTarget(session.id)}>Sign out</Button>}
            </li>
          ))}
        </ul>
        {sessions.some((session) => !session.current) && <Button size="sm" variant="outline" className="justify-self-start" onClick={() => setTarget("others")}>Sign out other sessions</Button>}
      </div>
      <ConfirmDialog open={Boolean(target)} onOpenChange={(open) => { if (!open && !update.isLoading) setTarget(undefined); }}
        title={target === "others" ? "Sign out all other sessions?" : "Sign out this session?"}
        description="Your current session will stay signed in." confirmLabel="Sign out"
        confirming={update.isLoading} onConfirm={() => void confirm()} />
    </SettingsPanel>
  );
}
