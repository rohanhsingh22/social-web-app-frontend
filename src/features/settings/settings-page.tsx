import { sectionScroller } from "@/components/layout/workspace-scroll";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronRight,
  CircleUserRound,
  Copy,
  LogOut,
  Palette,
  ShieldCheck,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { useDispatch } from "react-redux";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { ProfileAvatar } from "@/components/common/user-profile-menu";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthSession, useLogout } from "@/features/auth/api";
import { DeleteAccountPanel } from "@/features/settings/delete-account-panel";
import { NotificationPreferencesPanel } from "@/features/settings/communication-settings";
import { DeviceSessions } from "@/features/settings/device-sessions";
import { AccountSignIns } from "@/features/settings/account-sign-ins";
import { AccountOAuthResult } from "@/features/auth/account-oauth-result";
import { AppearanceSettings } from "@/features/settings/appearance-settings";
import {
  CharacterSettings,
  ToliSettings,
} from "@/features/settings/identity-settings";
import { PrivacySettings } from "@/features/settings/privacy-settings";
import { SettingsPanel } from "@/features/settings/settings-panel";
import {
  accentOptions,
  resolveThemeAccent,
  type ThemeState,
} from "@/lib/theme";
import { cn } from "@/lib/utils";
import {
  isProfileFieldVisible,
  settingsApi,
  useSettingsQuery,
  useUpdateSettingsMutation,
  type ProfileVisibility,
  type SettingsUpdateInput,
} from "@/rtk/settings/settings-api";
import type { AppDispatch } from "@/store/store";
import "./settings-page.css";

const sections = [
  {
    id: "appearance",
    label: "Appearance",
    description: "Theme and accent color",
    icon: Palette,
  },
  {
    id: "character",
    label: "Character & Home",
    description: "Wardrobe, lobby display, and Home privacy",
    icon: Sparkles,
  },
  {
    id: "toli",
    label: "My Toli",
    description: "Membership and Toli avatar",
    icon: UsersRound,
  },
  {
    id: "notifications", label: "Notifications", description: "Alerts and quiet hours", icon: Bell,
  },
  {
    id: "privacy",
    label: "Privacy & safety",
    description: "Profile visibility and blocked users",
    icon: ShieldCheck,
  },
  {
    id: "account",
    label: "Account",
    description: "Profile, linked sign-ins, and account switching",
    icon: CircleUserRound,
  },
] as const;

type SettingsSection = (typeof sections)[number];

function AccountSettings() {
  const session = useAuthSession().data;
  const user = session?.user;
  const providerLabel =
    session?.signInProvider === "google"
      ? "Google"
      : session?.signInProvider === "facebook"
        ? "Facebook"
        : "Unavailable for this session";
  const logout = useLogout();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">(
    "idle",
  );
  const signOutButton = useRef<HTMLButtonElement>(null);

  async function copyId() {
    if (!user?.publicUserId) return;
    try {
      await navigator.clipboard.writeText(user.publicUserId);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  }

  async function signOut() {
    try {
      await logout.mutateAsync();
    } catch {
      // The logout mutation clears the local session even if its request fails.
    }
    navigate("/", { replace: true });
  }

  return (
    <div className="settings-columns">
      <div className="settings-stack">
        <SettingsPanel title="Your account">
          <div className="settings-account-identity flex flex-wrap items-center gap-3 px-4 py-4 sm:px-5">
            {user && <ProfileAvatar user={user} size={52} fallback="initial" />}
            <div className="min-w-0 flex-1">
              <p className="wrap-anywhere text-lg font-semibold tracking-tight">{user?.displayName}</p>
              {user?.publicUserId && (
                <p className="wrap-anywhere text-xs text-ink-muted">
                  HiRotoli ID{" "}
                  <span className="font-medium text-ink">
                    {user.publicUserId}
                  </span>
                </p>
              )}
            </div>
            {user?.publicUserId && (
              <Button
                type="button"
                variant="outline"
                className="settings-action"
                onClick={() => void copyId()}
              >
                {copyState === "copied" ? (
                  <Check className="size-4" aria-hidden />
                ) : (
                  <Copy className="size-4" aria-hidden />
                )}
                {copyState === "copied" ? "Copied" : "Copy ID"}
              </Button>
            )}
            {copyState === "error" && (
              <p role="alert" className="w-full text-xs text-danger-ink">
                Couldn’t copy the ID. You can select it above.
              </p>
            )}
            {copyState === "copied" && (
              <span role="status" className="sr-only">
                HiRotoli ID copied
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
            <div>
              <p className="text-sm font-semibold">Public profile</p>
              <p className="text-xs leading-5 text-ink-muted">
                Update your name, profile photo, and bio.
              </p>
            </div>
            <Button asChild variant="outline" className="settings-action">
              <Link to="/profile">
                Edit profile <ChevronRight className="size-4" aria-hidden />
              </Link>
            </Button>
          </div>
        </SettingsPanel>
        <AccountSignIns />
      </div>
      <div className="settings-stack">
        <DeviceSessions />
        <SettingsPanel
          title="Current browser"
          description="Sign out of this HiRotoli account on this browser."
        >
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line px-4 py-4 sm:px-5">
            <p className="text-sm font-semibold">Sign-in method</p>
            <p className="text-sm text-ink-muted">{providerLabel}</p>
          </div>
          <div className="p-4 sm:px-5">
            <Button
              ref={signOutButton}
              type="button"
              variant="outline"
              className="settings-action text-danger-ink hover:bg-danger-soft hover:text-danger-ink"
              onClick={() => setConfirming(true)}
            >
              <LogOut className="size-4" aria-hidden /> Sign out
            </Button>
          </div>
        </SettingsPanel>
        <div className="settings-danger-panel"><DeleteAccountPanel /></div>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={(open) => {
          if (logout.isPending) return;
          setConfirming(open);
          if (!open)
            requestAnimationFrame(() => signOutButton.current?.focus());
        }}
        title="Sign out of HiRotoli?"
        description="You can sign in again whenever you’re ready."
        confirmLabel="Sign out"
        confirming={logout.isPending}
        destructive
        onConfirm={() => void signOut()}
      />
    </div>
  );
}

export function SettingsPage() {
  const authQuery = useAuthSession();
  const loggedIn = Boolean(authQuery.data);
  const settingsQuery = useSettingsQuery(undefined, { skip: !loggedIn });
  const [updateSettings, updateState] = useUpdateSettingsMutation();
  const dispatch = useDispatch<AppDispatch>();
  const [search] = useSearchParams();
  const requestedSection = sections.find(
    ({ id }) => id === search.get("section"),
  );
  const section = requestedSection ?? sections[0];
  const SectionIcon = section.icon;
  const [appearanceDraft, setAppearanceDraft] = useState<Partial<ThemeState>>(
    {},
  );
  const [visibilityDraft, setVisibilityDraft] = useState<ProfileVisibility>({});
  const [feedback, setFeedback] = useState<"idle" | "saved" | "error">("idle");
  const scrollRef = useRef<HTMLDivElement>(null);
  const sectionHeadingRef = useRef<HTMLHeadingElement>(null);
  const settings = settingsQuery.data;
  const savedTheme: ThemeState = {
    mode: settings?.theme ?? "system",
    accent: resolveThemeAccent(settings?.accentColor),
  };
  const theme = { ...savedTheme, ...appearanceDraft };
  const visibility = { ...settings?.profileVisibility, ...visibilityDraft };

  const changedVisibility = Object.fromEntries(
    Object.entries(visibilityDraft).filter(
      ([key, value]) =>
        value !==
        isProfileFieldVisible(settings?.profileVisibility, key as keyof ProfileVisibility),
    ),
  ) as ProfileVisibility;
  const visibilityChanged = Object.keys(changedVisibility).length > 0;
  const appearanceChanged =
    theme.mode !== savedTheme.mode || theme.accent !== savedTheme.accent;
  const dirty = appearanceChanged || visibilityChanged;
  const saving = updateState.isLoading;

  useEffect(() => {
    sectionScroller(scrollRef.current)?.scrollTo({ top: 0 });
    if (requestedSection && !window.matchMedia("(min-width: 48rem)").matches) {
      sectionHeadingRef.current?.focus({ preventScroll: true });
    }
  }, [requestedSection]);

  useEffect(() => {
    if (feedback !== "saved") return;
    const timer = window.setTimeout(() => setFeedback("idle"), 3000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  function changeAppearance(next: ThemeState) {
    setAppearanceDraft({
      ...(next.mode !== savedTheme.mode ? { mode: next.mode } : {}),
      ...(next.accent !== savedTheme.accent ? { accent: next.accent } : {}),
    });
    setFeedback("idle");
  }

  function changeVisibility(values: ProfileVisibility) {
    setVisibilityDraft((current) => ({ ...current, ...values }));
    setFeedback("idle");
  }

  function discard() {
    setAppearanceDraft({});
    setVisibilityDraft({});
    setFeedback("idle");
  }

  async function save() {
    if (!settings || !dirty || saving) return;
    setFeedback("idle");
    const payload: SettingsUpdateInput = {};
    if (theme.mode !== savedTheme.mode) payload.theme = theme.mode;
    if (theme.accent !== savedTheme.accent) {
      payload.accentColor = accentOptions.find(
        ({ value }) => value === theme.accent,
      )?.swatch;
    }
    if (visibilityChanged) payload.profileVisibility = changedVisibility;
    const result = await updateSettings(payload);
    if ("error" in result) {
      setFeedback("error");
      return;
    }
    dispatch(
      settingsApi.util.updateQueryData(
        "settings",
        undefined,
        () => result.data,
      ),
    );
    discard();
    setFeedback("saved");
  }

  function renderCategory(item: SettingsSection) {
    const Icon = item.icon;
    const selected = item.id === section.id;
    return (
      <Link
        key={item.id}
        to={`?section=${item.id}`}
        aria-current={selected ? "page" : undefined}
        className={cn(
          "group flex min-h-14 min-w-0 items-center gap-3 rounded-xl px-3 py-2.5 transition-colors md:min-h-11 md:gap-2",
          selected ? "md:bg-brand-soft md:text-brand-ink" : "md:text-ink-muted",
          "hover:bg-surface-hover",
        )}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-muted text-ink-muted md:size-6 md:bg-transparent md:text-current">
          <Icon className="size-[18px] md:size-4" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{item.label}</span>
          <span className="block text-xs leading-5 text-ink-muted md:hidden">
            {item.description}
          </span>
        </span>
        <ChevronRight
          className="size-4 shrink-0 text-ink-muted md:hidden"
          aria-hidden
        />
      </Link>
    );
  }

  return (
    <div className="lg:h-full lg:overflow-hidden">
      <div className="settings-page mx-auto px-4 pb-7 pt-4 sm:px-6 md:pt-5 lg:flex lg:h-full lg:min-h-0 lg:flex-col lg:pb-0">
        <header
          className={cn(
            "workspace-heading mb-4 shrink-0 md:mb-5",
            requestedSection && loggedIn && settings && "max-md:sr-only",
          )}
        >
          <h1>Settings</h1>
        </header>
        {authQuery.isLoading ||
        (loggedIn && settingsQuery.isLoading && !settings) ? (
          <div
            className="grid gap-4 md:grid-cols-[11.5rem_minmax(0,1fr)]"
            role="status"
          >
            <span className="sr-only">Loading settings</span>
            <Skeleton className="hidden h-52 rounded-2xl md:block" />
            <Skeleton className="h-64 rounded-2xl" />
          </div>
        ) : !loggedIn ? (
          <SettingsPanel
            title="Sign in to manage settings"
            description="Your preferences and privacy controls are saved to your account."
          >
            <div className="grid justify-items-start gap-3 p-4 sm:px-5">
              <AccountOAuthResult />
              <Button asChild className="settings-action">
                <Link to="/login">Sign in</Link>
              </Button>
            </div>
          </SettingsPanel>
        ) : !settings ? (
          <SettingsPanel
            title="Couldn’t load settings"
            description="Try again to load your saved preferences."
          >
            <div className="p-4 sm:px-5">
              <Button
                type="button"
                variant="outline"
                className="settings-action"
                onClick={() => void settingsQuery.refetch()}
              >
                Try again
              </Button>
            </div>
          </SettingsPanel>
        ) : (
          <div className="grid min-w-0 gap-x-5 gap-y-4 md:grid-cols-[11.5rem_minmax(0,1fr)] md:gap-x-6 lg:min-h-0 lg:flex-1 lg:grid-rows-[minmax(0,1fr)_auto] lg:gap-y-0 lg:pb-3">
            <nav
              aria-label="Settings categories"
              className={cn(
                "self-start rounded-2xl border border-line bg-surface p-1.5 md:sticky md:top-4 md:rounded-none md:border-0 md:bg-transparent md:p-0 lg:static lg:row-span-2 lg:max-h-full lg:overflow-y-auto",
                requestedSection && "max-md:hidden",
              )}
            >
              <div className="grid gap-0.5">
                {sections.map(renderCategory)}
              </div>
            </nav>

            <div
              className={cn(
                "min-w-0 lg:flex lg:min-h-0 lg:flex-col",
                !requestedSection && "max-md:hidden",
              )}
            >
              <div className="sticky top-0 z-10 -mx-4 mb-2 border-b border-line bg-background px-4 sm:-mx-6 sm:px-6 md:hidden">
                <Link
                  to="/settings"
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium text-ink-muted hover:text-ink"
                >
                  <ArrowLeft className="size-4" aria-hidden /> All settings
                </Link>
              </div>
              <header className="settings-section-heading mb-4 shrink-0">
                <span className="settings-section-icon" aria-hidden><SectionIcon className="size-5" /></span>
                <div className="min-w-0">
                  <h2
                    id="settings-section-title"
                    ref={sectionHeadingRef}
                    tabIndex={-1}
                    className="text-xl font-semibold tracking-tight md:text-2xl"
                  >
                    {section.label}
                  </h2>
                  <p className="mt-0.5 text-sm text-ink-muted">{section.description}</p>
                </div>
              </header>
              <div
                ref={scrollRef}
                role="region"
                aria-labelledby="settings-section-title"
                tabIndex={0}
                className="settings-content sidebar-scrollbar min-w-0 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink lg:-mr-2 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain lg:scroll-py-4 lg:pb-3 lg:pr-2 lg:[scrollbar-gutter:stable]"
              >
                {section.id === "appearance" && (
                  <AppearanceSettings
                    theme={theme}
                    onChange={changeAppearance}
                    disabled={saving}
                  />
                )}
                {section.id === "character" && authQuery.data && (
                  <CharacterSettings
                    userId={authQuery.data.user.id}
                    publicUserId={authQuery.data.user.publicUserId ?? undefined}
                  />
                )}
                <ToliSettings active={section.id === "toli"} />
                {section.id === "privacy" && (
                  <PrivacySettings
                    visibility={visibility}
                    onChange={changeVisibility}
                    disabled={saving}
                  />
                )}
                {section.id === "notifications" && <NotificationPreferencesPanel />}
                {section.id === "account" && <AccountSettings />}
              </div>
            </div>

            {(dirty || feedback !== "idle") && (
              <div className="sticky bottom-2 z-10 md:col-start-2 lg:static lg:mt-2">
                <div className="settings-savebar flex flex-wrap items-center justify-between gap-2">
                  <p
                    role={feedback === "error" ? "alert" : "status"}
                    className={cn(
                      "text-sm font-medium",
                      feedback === "error"
                        ? "text-danger-ink"
                        : "text-ink-muted",
                    )}
                  >
                    {feedback === "error"
                      ? "Couldn’t save changes. Try again."
                      : feedback === "saved" && !dirty
                        ? "Changes saved."
                        : "Unsaved changes"}
                  </p>
                  {dirty && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        className="settings-action"
                        onClick={discard}
                        disabled={saving}
                      >
                        Discard
                      </Button>
                      <Button
                        type="button"
                        className="settings-action"
                        onClick={() => void save()}
                        disabled={saving}
                      >
                        {saving ? "Saving…" : "Save changes"}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
