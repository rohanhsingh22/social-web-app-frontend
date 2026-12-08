import { useState } from "react";
import { Button } from "@/components/ui/button";
import { AccountOAuthResult } from "@/features/auth/account-oauth-result";
import { SettingsPanel } from "@/features/settings/settings-panel";
import { rememberOAuthIntent, switchBrowserAccount } from "@/lib/browser-account";
import { useAuthProvidersQuery, useBrowserAccountsQuery, useLinkedSignInsQuery, useStartAccountOAuthMutation } from "@/rtk/auth/auth-api";

const linkTargets = [{ id: "google", displayName: "Google" }, { id: "facebook", displayName: "Facebook" }] as const;
type LinkTarget = (typeof linkTargets)[number]["id"];

export function AccountSignIns() {
  const providers = useAuthProvidersQuery();
  const signIns = useLinkedSignInsQuery();
  const browserAccounts = useBrowserAccountsQuery(undefined, { refetchOnMountOrArgChange: true });
  const [start, startState] = useStartAccountOAuthMutation();
  const [redirecting, setRedirecting] = useState(false);
  const [error, setError] = useState("");
  const [linkTarget, setLinkTarget] = useState<LinkTarget | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const busy = startState.isLoading || redirecting;
  const available = providers.data ?? [];
  const ownsProvider = (id: string, exclude?: string) => signIns.data?.some((entry) => entry.provider === id && entry.id !== exclude);
  const targets = linkTargets.filter((target) => available.some(({ id }) => target.id === id));
  const selectedTarget = targets.find(({ id }) => id === linkTarget);
  const verificationProviders = available.filter(({ id }) => ownsProvider(id));

  async function continueWith(purpose: "add" | "confirm-link" | "unlink", provider: string, identityId?: string) {
    setError("");
    try {
      const clientState = purpose === "add" ? rememberOAuthIntent() : undefined;
      if (purpose === "add" && !clientState) throw new Error("Browser session storage is unavailable");
      const { url } = await start({ purpose, provider, identityId, clientState, targetProvider: purpose === "confirm-link" ? linkTarget ?? undefined : undefined }).unwrap();
      setRedirecting(true);
      window.location.assign(url);
    } catch (failure) {
      setRedirecting(false);
      const code = (failure as { data?: { code?: string } } | null)?.data?.code;
      setError(code === "SIGN_IN_PROVIDER_NOT_CONFIGURED" && selectedTarget
        ? `${selectedTarget.displayName} sign-in hasn’t been configured for this HiRotoli server.`
        : "Couldn’t start the request. Try again.");
    }
  }

  return (
    <>
      <AccountOAuthResult />
      {error && <p role="alert" className="text-sm text-danger-ink">{error}</p>}
      <SettingsPanel title="Linked sign-ins" description="Each linked method opens this HiRotoli account.">
        {signIns.isLoading && <p role="status" className="px-4 py-3 text-sm text-ink-muted">Loading sign-in methods…</p>}
        {signIns.isError && (
          <Button variant="ghost" className="m-2" onClick={() => void signIns.refetch()}>Retry loading sign-in methods</Button>
        )}
        {signIns.data?.map((entry) => {
          const confirming = removing === entry.id;
          const confirmProviders = available.filter(({ id }) => ownsProvider(id, entry.id));
          const detail = entry.providerEmail ?? entry.providerDisplayName;
          return (
            <div key={entry.id} className="grid gap-2 border-b border-line px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{entry.provider === "google" ? "Google" : entry.provider === "facebook" ? "Facebook" : entry.provider}</p>
                  {detail && <p className="wrap-anywhere text-xs text-ink-muted">{detail}</p>}
                </div>
                {entry.isAdditional && !confirming && confirmProviders.length > 0 && (
                  <Button variant="ghost" size="sm" disabled={busy} onClick={() => setRemoving(entry.id)}>Remove</Button>
                )}
              </div>
              {confirming && (
                <div className="grid gap-2">
                  <p className="text-sm text-ink-muted">Verify a different linked sign-in to remove this one.</p>
                  <div className="flex flex-wrap gap-2">
                    {confirmProviders.map(({ id, displayName }) => (
                      <Button key={id} variant="outline" size="sm" disabled={busy} onClick={() => void continueWith("unlink", id, entry.id)}>
                        Verify with {displayName}
                      </Button>
                    ))}
                    <Button variant="ghost" size="sm" disabled={busy} onClick={() => setRemoving(null)}>Cancel</Button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {targets.length > 0 && verificationProviders.length > 0 && (
          <div className="grid gap-2 px-4 py-3 sm:px-5">
            <p className="text-sm font-semibold">Link another sign-in</p>
            <div className="flex flex-wrap gap-2">
              {targets.map(({ id, displayName }) => (
                <Button key={id} variant={linkTarget === id ? "secondary" : "outline"} size="sm" disabled={busy} aria-pressed={linkTarget === id} onClick={() => { setLinkTarget(id); setError(""); }}>
                  Link {displayName}
                </Button>
              ))}
            </div>
            {selectedTarget && (
              <div className="grid gap-2">
                <p className="text-xs leading-5 text-ink-muted">First verify a sign-in you already use, then confirm the {selectedTarget.displayName} account you want to link.</p>
                <div className="flex flex-wrap gap-2">
                  {verificationProviders.map(({ id, displayName }) => (
                    <Button key={id} variant="outline" size="sm" disabled={busy} onClick={() => void continueWith("confirm-link", id)}>
                      Verify with {displayName}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </SettingsPanel>
      <SettingsPanel title="Switch accounts" description="Stay signed in to two separate HiRotoli accounts on this browser.">
        <div className="grid gap-2 px-4 py-3 sm:px-5">
          {browserAccounts.isLoading && <p role="status" className="text-sm text-ink-muted">Checking signed-in accounts…</p>}
          {browserAccounts.isError && <Button variant="ghost" onClick={() => void browserAccounts.refetch()}>Retry checking accounts</Button>}
          {browserAccounts.data ? (
            <Button variant="outline" className="w-fit max-w-full" disabled={busy} onClick={() => {
              const account = browserAccounts.data;
              if (account) switchBrowserAccount(account.slot, account.userId);
            }}>
              <span className="truncate">Switch to {browserAccounts.data.displayName}</span>
            </Button>
          ) : browserAccounts.isSuccess && (
            <>
              <p className="text-sm text-ink-muted">Sign in to another HiRotoli account or create one with a different sign-in.</p>
              <div className="flex flex-wrap gap-2">
                {available.map(({ id, displayName }) => (
                  <Button key={id} variant="outline" size="sm" disabled={busy} onClick={() => void continueWith("add", id)}>
                    Add with {displayName}
                  </Button>
                ))}
              </div>
            </>
          )}
        </div>
      </SettingsPanel>
    </>
  );
}
