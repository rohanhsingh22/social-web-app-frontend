import { Button } from "@/components/ui/button";
import { ArrowRight, Facebook, Globe, Linkedin, LoaderCircle } from "lucide-react";
import { config } from "@/lib/config";
import { getBrowserSlot, rememberOAuthIntent } from "@/lib/browser-account";
import type { AuthProviderInfo } from "@/rtk/auth/auth-api";

const providerIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  facebook: Facebook,
  google: Globe,
  linkedin: Linkedin,
};

export function ProviderLoginButton({
  provider,
  disabled,
  pending,
  onContinue,
}: {
  provider: AuthProviderInfo;
  disabled: boolean;
  pending: boolean;
  onContinue: (providerId: string) => void;
}) {
  const Icon = providerIcons[provider.id] ?? Globe;

  function startLogin() {
    onContinue(provider.id);
    const query = new URLSearchParams({ slot: getBrowserSlot() });
    const clientState = rememberOAuthIntent();
    if (clientState) query.set("clientState", clientState);
    window.location.assign(`${config.apiBaseUrl}/auth/${encodeURIComponent(provider.id)}?${query}`);
  }

  return (
    <Button
      variant="outline"
      size="none"
      type="button"
      onClick={startLogin}
      disabled={disabled}
      aria-busy={pending}
      className="group grid min-h-13 w-full grid-cols-[1.875rem_minmax(0,1fr)_1rem] items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm font-semibold transition-colors hover:border-brand disabled:cursor-wait motion-reduce:transition-none"
    >
      <span className="grid size-7.5 place-items-center rounded-lg bg-surface-muted text-ink" aria-hidden="true">
        {provider.id === "google" ? <span className="text-base leading-none font-bold">G</span> : <Icon className="size-4" />}
      </span>
      <span>{pending ? `Opening ${provider.displayName}…` : `Continue with ${provider.displayName}`}</span>
      {pending ? (
        <LoaderCircle className="size-4 justify-self-end text-ink-muted motion-safe:animate-spin" aria-hidden />
      ) : (
        <ArrowRight className="size-4 justify-self-end text-ink-muted group-hover:text-brand-ink" aria-hidden />
      )}
    </Button>
  );
}
