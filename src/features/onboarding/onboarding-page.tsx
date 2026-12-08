import { Link, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { LockedPanel } from "@/components/common/locked-panel";
import { useAuthSession } from "@/features/auth/api";
import {
  useLazyDisplayNameAvailabilityQuery,
  useMyProfile,
  useUpdateMyProfile,
  useUpdateProfilePictureMutation,
} from "@/features/profile/api";
import { useTolisQuery, useSelectToliMutation } from "@/features/toli/api";
import { ToliPicker } from "@/features/toli/toli-picker";
import {
  ToliAvatarPicker,
  PROVIDER_AVATAR_VALUE,
} from "@/features/toli/toli-avatar-picker";
import { skipToken } from "@reduxjs/toolkit/query";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { ProfileLocationFields } from "@/features/profile/profile-location-fields";
import { PROFILE_ACTION } from "@/features/profile/profile-presentation";
import { profileErrorMessage } from "@/lib/profile-errors";

const LANGUAGES = ["English", "Hindi", "Tamil", "Telugu", "Bengali", "Marathi"];
const fieldClass = "grid min-w-0 content-start gap-1.5 text-sm font-medium";

export function OnboardingPage() {
  const navigate = useNavigate();
  const authQuery = useAuthSession();
  const profileQuery = useMyProfile(Boolean(authQuery.data));
  const updateProfile = useUpdateMyProfile();
  const profile = profileQuery.data;
  const initializedRef = useRef(false);
  const submittedRef = useRef(false);
  const mountedRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [form, setForm] = useState({
    displayName: profile?.displayName ?? "",
    dob: profile?.dob?.slice(0, 10) ?? "",
    region: profile?.region ?? "",
    country: profile?.country ?? "",
    state: profile?.state ?? "",
    city: profile?.city ?? "",
    primaryLanguage: profile?.primaryLanguage ?? "",
  });
  const [toliId, setToliId] = useState<string | null>(
    profile?.toli?.id ?? null,
  );
  const [avatarKey, setAvatarKey] = useState<string | null>(
    profile?.profilePicture?.toliAvatarKey ?? null,
  );
  const [checkDisplayName, availabilityQuery] =
    useLazyDisplayNameAvailabilityQuery();
  const tolisQuery = useTolisQuery(
    authQuery.data ? undefined : skipToken,
  );
  const [selectToli] = useSelectToliMutation();
  const [updatePicture] = useUpdateProfilePictureMutation();

  const displayNameTrimmed = form.displayName.trim();
  const displayNameUnchanged =
    displayNameTrimmed === (profile?.displayName ?? "");
  const isCurrentAvailability =
    availabilityQuery.originalArgs === displayNameTrimmed;
  const availabilityForCurrentInput = isCurrentAvailability
    ? availabilityQuery.currentData
    : undefined;
  const displayNameCheckFailed =
    !displayNameUnchanged && isCurrentAvailability && availabilityQuery.isError;
  const displayNameChecking =
    !displayNameUnchanged &&
    displayNameTrimmed.length > 0 &&
    !displayNameCheckFailed &&
    (!availabilityForCurrentInput || availabilityQuery.isFetching);
  const displayNameTaken =
    !displayNameUnchanged &&
    !displayNameCheckFailed &&
    availabilityForCurrentInput !== undefined &&
    !availabilityForCurrentInput.available;

  const canSubmit = Boolean(displayNameTrimmed) && !displayNameTaken && !displayNameChecking;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (profile && !initializedRef.current) {
      initializedRef.current = true;
      setForm({
        displayName: profile.displayName ?? "",
        dob: profile.dob?.slice(0, 10) ?? "",
        region: profile.region ?? "",
        country: profile.country ?? "",
        state: profile.state ?? "",
        city: profile.city ?? "",
        primaryLanguage: profile.primaryLanguage ?? "",
      });
      setToliId(profile.toli?.id ?? null);
      setAvatarKey(profile.profilePicture?.toliAvatarKey ?? null);
    }
  }, [profile]);

  useEffect(() => {
    if (displayNameUnchanged || displayNameTrimmed.length === 0) {
      return;
    }

    const timer = setTimeout(() => {
      void checkDisplayName(displayNameTrimmed);
    }, 500);

    return () => clearTimeout(timer);
  }, [displayNameTrimmed, displayNameUnchanged, checkDisplayName]);

  useEffect(() => {
    if (profile?.isComplete && !submittedRef.current) {
      navigate("/profile", { replace: true });
    }
  }, [profile?.isComplete, navigate]);

  function closeSetup() {
    if (!saving) navigate("/profile", { replace: true });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!authQuery.data || !canSubmit || saving) return;

    submittedRef.current = true;
    setSaving(true);
    setSaveError(null);
    try {
      const savedProfile = await updateProfile.mutateAsync({
        displayName: displayNameTrimmed,
        dob: form.dob || undefined,
        region: form.region.trim() || undefined,
        country: form.country || undefined,
        state: form.state || undefined,
        city: form.city || undefined,
        primaryLanguage: form.primaryLanguage || undefined,
      });

      if (toliId !== (savedProfile.toli?.id ?? null)) {
        await selectToli({ toliId }).unwrap();
      }

      // A Toli avatar requires the new membership to be saved first.
      if (toliId && avatarKey && avatarKey !== PROVIDER_AVATAR_VALUE) {
        await updatePicture({ type: "toli", avatarKey }).unwrap();
      } else if (
        avatarKey === PROVIDER_AVATAR_VALUE &&
        savedProfile.profilePicture?.type === "toli"
      ) {
        await updatePicture({ type: "provider" }).unwrap();
      }

      if (mountedRef.current) navigate("/profile", { replace: true });
    } catch (error) {
      setSaveError(
        profileErrorMessage(error) ?? "Couldn’t save your profile. Try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  const targetedToli = tolisQuery.data?.find((toli) => toli.id === toliId);

  if (authQuery.isLoading || profileQuery.isLoading) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-6">
        <div className="rounded-lg border border-line bg-surface p-5 text-sm text-ink-muted">
          Checking session...
        </div>
      </section>
    );
  }

  if (!authQuery.data) {
    return (
      <LockedPanel
        title="Login required"
        message="Login to complete your profile setup."
      />
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && closeSetup()}>
      <DialogContent
        className="flex max-h-[min(88dvh,44rem)] flex-col gap-0 overflow-hidden rounded-xl p-0 sm:max-w-xl sm:rounded-xl"
        closeDisabled={saving}
      >
        <DialogHeader className="shrink-0 border-b border-line px-5 py-4 pr-16 text-left">
          <DialogTitle>Complete your profile</DialogTitle>
          <DialogDescription>Save your display name to finish setup and get 50 Event Coins. Everything else is optional.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="sidebar-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
            <fieldset
              disabled={saving}
              className="min-w-0 border-b border-line pb-4"
            >
              <legend className="mb-3 text-sm font-semibold">
                Identity
              </legend>
              <div className="min-w-0">
                <div className="min-w-0">
                  <Label className={fieldClass} htmlFor="displayName">
                    Display name
                    <Input
                      id="displayName"
                      autoComplete="nickname"
                      required
                      maxLength={80}
                      aria-describedby="onboarding-name-status"
                      aria-invalid={displayNameTaken}
                      value={form.displayName}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          displayName: event.target.value,
                        }))
                      }
                    />
                  </Label>
                  <div
                    id="onboarding-name-status"
                    role="status"
                    className="text-xs"
                  >
                    {displayNameChecking && (
                      <p className="mt-1.5 text-ink-muted">Checking availability…</p>
                    )}
                    {displayNameCheckFailed && (
                      <p className="mt-1.5 text-ink-muted">
                        Couldn’t check availability. You can still save.
                      </p>
                    )}
                    {displayNameTaken && (
                      <p className="mt-1.5 text-danger-ink">This display name is taken.</p>
                    )}
                    {!displayNameChecking &&
                      !displayNameCheckFailed &&
                      !displayNameUnchanged &&
                      availabilityForCurrentInput?.available && (
                        <p className="mt-1.5 text-success-ink">Display name is available.</p>
                      )}
                  </div>
                </div>
              </div>
            </fieldset>

            <fieldset disabled={saving} className="min-w-0 border-b border-line pb-4">
              <legend className="mb-3 text-sm font-semibold">About you</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <Label className={fieldClass} htmlFor="dob">
                  Date of birth
                  <Input
                    id="dob"
                    type="date"
                    autoComplete="bday"
                    value={form.dob}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, dob: event.target.value }))
                    }
                  />
                </Label>
                <Label className={fieldClass} htmlFor="language">
                  Primary language
                  <Select
                    id="language"
                    value={form.primaryLanguage}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        primaryLanguage: event.target.value,
                      }))
                    }
                  >
                    <option value="">Select a language</option>
                    {form.primaryLanguage &&
                      !LANGUAGES.includes(form.primaryLanguage) && (
                        <option>{form.primaryLanguage}</option>
                      )}
                    {LANGUAGES.map((language) => (
                      <option key={language}>{language}</option>
                    ))}
                  </Select>
                </Label>
                <ProfileLocationFields
                  value={form}
                  onChange={(location) => setForm((current) => ({ ...current, ...location }))}
                />
              </div>
            </fieldset>

            <fieldset disabled={saving} className="min-w-0 space-y-3">
              <legend className="mb-3 text-sm font-semibold">
                Choose your Toli (optional)
              </legend>
              {tolisQuery.isLoading ? (
                <p role="status" className="text-xs text-ink-muted">Loading Tolies…</p>
              ) : tolisQuery.data?.length ? (
                <ToliPicker
                  tolis={tolisQuery.data}
                  value={toliId}
                  onChange={(id) => {
                    setToliId(id);
                    setAvatarKey(null);
                  }}
                />
              ) : (
                <p className="text-sm text-ink-muted">
                  {tolisQuery.isError
                    ? "Couldn’t load Tolies. You can still save your profile."
                    : "No Tolies are available right now."}
                </p>
              )}
              {targetedToli && (
                <ToliAvatarPicker
                  avatars={targetedToli.avatars}
                  toliName={targetedToli.name}
                  value={
                    avatarKey ??
                    (profile?.profilePicture?.type === "provider"
                      ? PROVIDER_AVATAR_VALUE
                      : null)
                  }
                  providerAvatarUrl={profile?.avatarUrl ?? null}
                  onChange={setAvatarKey}
                />
              )}
            </fieldset>
          </div>

          <div className="shrink-0 border-t border-line bg-surface px-5 pt-3 [padding-bottom:max(0.75rem,env(safe-area-inset-bottom))]">
            <p className="mb-2 text-xs text-ink-muted">
              <Link className="underline" to="/privacy">Privacy Policy</Link>
              {" · "}
              <Link className="underline" to="/community-guidelines">Community Guidelines</Link>
            </p>
            {saveError && (
              <p role="alert" className="mb-2 text-sm text-danger-ink">{saveError}</p>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className={PROFILE_ACTION}
                disabled={saving}
                onClick={closeSetup}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                className={PROFILE_ACTION}
                disabled={!canSubmit || saving}
              >
                {saving ? "Saving…" : "Save profile"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
