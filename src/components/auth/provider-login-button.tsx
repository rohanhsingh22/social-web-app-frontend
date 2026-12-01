import { ArrowRight, Facebook, Globe, Linkedin, LoaderCircle } from "lucide-react";
import { config } from "@/lib/config";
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
    window.location.assign(`${config.apiBaseUrl}/auth/${provider.id}`);
  }

  return (
    <button
      type="button"
      onClick={startLogin}
      disabled={disabled}
      aria-busy={pending}
      className="grid min-h-13 w-full grid-cols-[1.25rem_minmax(0,1fr)_1.25rem] items-center gap-3 rounded-2xl border border-line-strong bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition-colors duration-150 hover:border-brand hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink disabled:cursor-wait disabled:hover:border-line-strong disabled:hover:bg-surface"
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
    </button>
  );
}
