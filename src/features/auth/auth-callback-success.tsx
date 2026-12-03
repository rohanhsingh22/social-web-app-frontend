import { useEffect, useRef } from "react";
import { ArrowUpRight, Check, CircleAlert, LoaderCircle } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import logoDark from "@/assets/app-logo/HiRotili Logo Dark.png";
import logoLight from "@/assets/app-logo/HiRotoli Logo Light.png";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { useRefreshSessionMutation } from "@/features/auth/api";

export function AuthCallbackSuccess() {
  const navigate = useNavigate();
  const [refreshSession, { data: session, isError, isSuccess }] =
    useRefreshSessionMutation();
  const startedRef = useRef(false);

  useEffect(() => {
    // Keep one refresh when React replays effects in development.
    if (startedRef.current) return;
    startedRef.current = true;
    void refreshSession();
  }, [refreshSession]);

  const needsOnboarding = Boolean(
    session?.profile && !session.profile.isComplete,
  );

  useEffect(() => {
    if (session) {
      navigate(needsOnboarding ? "/onboarding" : "/", { replace: true });
    }
  }, [navigate, needsOnboarding, session]);

  const failed = isError || (isSuccess && !session);
  const title = failed
    ? "Couldn’t finish signing in"
    : session
      ? "You’re signed in"
      : "Finishing sign-in";
  const description = failed
    ? "We couldn’t restore your session. Try signing in again."
    : session
      ? needsOnboarding
        ? "Taking you to set up your profile."
        : "Taking you to your rooms."
      : "We’re getting your HiRotoli session ready.";

  return (
    <div className="flex min-h-dvh flex-col bg-background text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex min-h-16 max-w-[66rem] items-center justify-between gap-4 px-4 sm:px-7 lg:px-8">
          <Link
            to="/"
            aria-label="HiRotoli, browse public rooms"
            className="inline-flex min-h-11 items-center gap-2.5 rounded-xl pr-2"
          >
            <img
              src={logoLight}
              alt=""
              className="size-8 rounded-lg object-cover dark:hidden"
            />
            <img
              src={logoDark}
              alt=""
              className="hidden size-8 rounded-lg object-cover dark:block"
            />
            <span className="text-xl font-bold tracking-tight">HiRotoli</span>
          </Link>
          <div className="rounded-xl border border-line">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="grid flex-1 place-items-center px-4 py-10 sm:px-7">
        <section
          aria-labelledby="callback-title"
          className="w-full max-w-md rounded-xl border border-line bg-surface"
        >
          <div className="p-5 sm:p-6">
            {failed ? (
              <span className="grid size-11 place-items-center rounded-xl bg-danger-soft text-danger-ink">
                <CircleAlert className="size-5" aria-hidden />
              </span>
            ) : session ? (
              <span className="grid size-11 place-items-center rounded-xl bg-success-soft text-success-ink">
                <Check className="size-5" aria-hidden />
              </span>
            ) : (
              <span className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand-ink">
                <LoaderCircle
                  className="size-5 motion-safe:animate-spin"
                  aria-hidden
                />
              </span>
            )}

            <div className="mt-4" role="status">
              <h1
                id="callback-title"
                className="text-2xl font-semibold tracking-tight md:text-[28px]"
              >
                {title}
              </h1>
              <p className="mt-1.5 text-sm leading-6 text-ink-muted">
                {description}
              </p>
            </div>
          </div>

          {failed && (
            <div className="flex flex-wrap gap-2 border-t border-line p-4 sm:px-6">
              <Button asChild>
                <Link to="/login" replace>
                  Try signing in again
                </Link>
              </Button>
              <Button asChild variant="ghost">
                <Link to="/" replace>
                  Browse public rooms <ArrowUpRight className="size-4" aria-hidden />
                </Link>
              </Button>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
