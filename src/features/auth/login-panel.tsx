import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import conversationLounge from "@/assets/auth/conversation-lounge.webp";
import logoDark from "@/assets/app-logo/HiRotili Logo Dark.png";
import logoLight from "@/assets/app-logo/HiRotoli Logo Light.png";
import { ProviderLoginButton } from "@/components/auth/provider-login-button";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthProvidersQuery, useAuthSession } from "@/rtk/auth/auth-api";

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
    return (
      <div className="grid gap-3" role="status">
        <span className="sr-only">Loading sign-in options</span>
        <Skeleton className="h-11 rounded-lg" />
        <Skeleton className="h-11 rounded-lg" />
      </div>
    );
  }

  if (providers?.length) {
    return (
      <div className="grid gap-3">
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

  useEffect(() => {
    if (authQuery.data) {
      navigate("/", { replace: true });
    }
  }, [authQuery.data, navigate]);

  return (
    <div className="min-h-dvh bg-background text-ink">
      <div className="mx-auto flex min-h-dvh max-w-[100rem] flex-col px-4 pb-4 sm:px-7 sm:pb-7 lg:px-9">
        <header className="flex min-h-16 items-center justify-between gap-4 sm:min-h-19">
          <Link
            to="/"
            aria-label="HiRotoli, browse public rooms"
            className="inline-flex min-h-11 items-center gap-2.5 rounded-xl pr-2"
          >
            <img src={logoLight} alt="" className="size-8 rounded-lg object-cover dark:hidden" />
            <img src={logoDark} alt="" className="hidden size-8 rounded-lg object-cover dark:block" />
            <span className="text-xl font-bold tracking-tight">HiRotoli</span>
          </Link>
          <div className="rounded-xl border border-line bg-surface">
            <ThemeToggle />
          </div>
        </header>

        <main className="grid flex-1 gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-0">
          <div className="relative isolate flex min-h-57 flex-col justify-end overflow-hidden rounded-[1.5rem] bg-[#213734] px-5 pb-5 pt-20 sm:min-h-72 sm:p-8 lg:min-h-[39rem] lg:rounded-[2rem] lg:p-[clamp(2rem,4vw,4.25rem)]">
            <img
              src={conversationLounge}
              alt=""
              className="absolute inset-0 -z-20 size-full object-cover object-[center_43%] lg:object-[center_47%]"
              fetchPriority="high"
            />
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,rgba(9,19,19,.91)_0%,rgba(9,19,19,.44)_40%,transparent_73%)]" />
            <p className="max-w-[15ch] text-balance text-[clamp(1.9rem,5.3vw,4.6rem)] font-semibold leading-[1.03] tracking-[-0.05em] text-[#fff5e8]">
              Find your people, one conversation at a time.
            </p>
          </div>

          <section aria-labelledby="login-title" className="flex items-center justify-center px-1 pb-5 sm:px-6 lg:px-12 lg:py-12">
            <div className="w-full max-w-[25rem]">
              <h1 id="login-title" className="text-[clamp(1.9rem,4.2vw,3.35rem)] font-semibold leading-[1.08] tracking-[-0.05em]">
                Sign in to HiRotoli
              </h1>
              <p className="mt-3 max-w-[34ch] text-[15px] leading-relaxed text-ink-muted sm:text-base">
                Join a public room, share a thought, or catch up with someone you know.
              </p>
              <div className="mt-6 sm:mt-8">
                {authQuery.isLoading || authQuery.data ? (
                  <div className="grid gap-3" role="status">
                    <span className="sr-only">Checking your session</span>
                    <Skeleton className="h-11 rounded-lg" />
                    <Skeleton className="h-11 rounded-lg" />
                  </div>
                ) : (
                  <LoginOptions />
                )}
              </div>
              <p className="mt-4 max-w-[40ch] text-xs leading-relaxed text-ink-muted">
                Read our <Link to="/terms" className="underline">Terms of Service</Link> and{" "}
                <Link to="/privacy" className="underline">Privacy Policy</Link>.
              </p>
              <div className="mt-6 border-t border-line pt-4 sm:mt-8 sm:pt-5">
                <Link
                  to="/"
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-brand-ink hover:underline"
                >
                  Browse public rooms
                  <ArrowUpRight aria-hidden="true" className="size-4" />
                </Link>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
