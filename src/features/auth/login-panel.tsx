import { useEffect, useState } from "react";
import { ArrowUpRight, Hash, UserRound } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import logoDark from "@/assets/app-logo/hirotoli-dark.webp";
import logoLight from "@/assets/app-logo/hirotoli-light.webp";
import { ProviderLoginButton } from "@/components/auth/provider-login-button";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthProvidersQuery, useAuthSession, useOtherBrowserSessionQuery } from "@/rtk/auth/auth-api";
import { AccountOAuthResult } from "@/features/auth/account-oauth-result";
import { switchBrowserAccount } from "@/lib/browser-account";
import { LoginCarousel } from "./login-carousel";
import "./login-panel.css";

function SignInSkeleton({ label }: { label: string }) {
  return (
    <div className="grid gap-2.5" role="status">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-13 rounded-xl" />
      <Skeleton className="h-13 rounded-xl" />
    </div>
  );
}

function LoginOptions() {
  const { data: providers, isLoading, isError, isFetching, refetch } = useAuthProvidersQuery();
  const [redirectingProvider, setRedirectingProvider] = useState<string | null>(null);

  useEffect(() => {
    const clearRedirect = (event: PageTransitionEvent) => {
      if (event.persisted) setRedirectingProvider(null);
    };
    window.addEventListener("pageshow", clearRedirect);
    return () => window.removeEventListener("pageshow", clearRedirect);
  }, []);

  if (isLoading) {
    return <SignInSkeleton label="Loading sign-in options" />;
  }

  if (providers?.length) {
    return (
      <div className="grid gap-2.5">
        {providers.map((provider) => (
          <ProviderLoginButton
            key={provider.id}
            provider={provider}
            disabled={redirectingProvider !== null}
            pending={redirectingProvider === provider.id}
            onContinue={setRedirectingProvider}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-line bg-surface-muted p-4">
      <p className="text-sm leading-6 text-ink-muted" role="status">
        {isError ? "Couldn’t load sign-in options." : "Sign-in is currently unavailable."}
      </p>
      <Button
        variant="outline"
        className="mt-3 min-h-11"
        disabled={isFetching}
        onClick={() => void refetch()}
      >
        {isFetching ? "Checking…" : "Try again"}
      </Button>
    </div>
  );
}

export function LoginPanel() {
  const navigate = useNavigate();
  const authQuery = useAuthSession();
  const { data: alternate } = useOtherBrowserSessionQuery(undefined, {
    skip: authQuery.isLoading || Boolean(authQuery.data),
    refetchOnMountOrArgChange: true,
  });

  useEffect(() => {
    if (authQuery.data) {
      navigate("/", { replace: true });
    }
  }, [authQuery.data, navigate]);

  return (
    <div className="login-page">
      <div className="login-layout">
        <section aria-labelledby="login-title" className="login-form">
          <div className="mx-auto w-full max-w-[23rem]">
            <div className="mb-5 flex items-center gap-2.5 text-sm font-semibold tracking-tight">
              <span className="grid size-9 place-items-center rounded-[0.7rem] border border-line bg-surface-muted">
                <img src={logoLight} alt="" width={24} height={24} className="rounded-md dark:hidden" />
                <img src={logoDark} alt="" width={24} height={24} className="hidden rounded-md dark:block" />
              </span>
              HiRotoli
            </div>
            <h1 id="login-title" className="text-[clamp(2rem,4.5vw,3.25rem)] leading-[1.06] font-semibold tracking-[-0.055em]">
              Sign in<span className="sr-only"> to HiRotoli</span>
            </h1>
            <p className="mt-2.5 max-w-[34ch] text-sm leading-relaxed text-ink-muted sm:text-[15px]">
              Join a room, share a thought, or pick up a conversation.
            </p>
            <div className="mt-6 grid gap-2.5">
              <AccountOAuthResult />
              {alternate && (
                <Button size="none" variant="secondary" className="flex min-h-13 min-w-0 items-center gap-2.5 rounded-xl px-3 text-left text-sm font-semibold" onClick={() => switchBrowserAccount(alternate.slot, alternate.userId)}>
                  <UserRound className="size-4 shrink-0" aria-hidden />
                  <span className="truncate">Continue as {alternate.displayName}</span>
                </Button>
              )}
              {authQuery.isLoading || authQuery.data ? <SignInSkeleton label="Checking your session" /> : <LoginOptions />}
            </div>
            <div className="mt-5 border-t border-line pt-4">
              <Link to="/" className="login-guest">
                <Hash className="size-4 shrink-0" aria-hidden />
                <span className="flex-1">Browse public rooms</span>
                <ArrowUpRight className="size-4 shrink-0" aria-hidden />
              </Link>
              <nav aria-label="Legal" className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
                <Link to="/terms" className="py-1 underline-offset-4 hover:underline">Terms of Service</Link>
                <Link to="/privacy" className="py-1 underline-offset-4 hover:underline">Privacy Policy</Link>
              </nav>
            </div>
          </div>
        </section>

        <LoginCarousel />
      </div>
    </div>
  );
}
