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
      className="grid min-h-11 w-full grid-cols-[1.25rem_minmax(0,1fr)_1.25rem] items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors hover:border-brand disabled:cursor-wait motion-reduce:transition-none"
    >
      {provider.id === "google" ? (
        <span className="text-center text-lg font-bold leading-none" aria-hidden="true">G</span>
      ) : (
        <Icon className="size-5" aria-hidden />
      )}
      <span>{pending ? `Opening ${provider.displayName}…` : `Continue with ${provider.displayName}`}</span>
      {pending ? (
        <LoaderCircle className="size-4 justify-self-end text-ink-muted motion-safe:animate-spin" aria-hidden />
      ) : (
        <ArrowRight className="size-4 justify-self-end text-ink-muted" aria-hidden />
      )}
    </Button>
  );
}
