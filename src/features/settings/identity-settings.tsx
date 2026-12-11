import { useState } from "react";
import { useDispatch } from "react-redux";
import { showUpdateFeedback } from "@/store/ui-slice";
import { ToliBadge } from "@/components/toli/toli-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CharacterPicker } from "@/features/character/character-picker";
import { WardrobePicker } from "@/features/character/wardrobe-picker";
import { useMyProfile } from "@/features/profile/api";
import { SettingsPanel } from "@/features/settings/settings-panel";
import { HomeDisplaySettings } from "@/features/settings/home-display-settings";
import { HomePrivacySettings } from "@/features/settings/home-privacy-settings";
import { useSelectToliMutation, useTolisQuery } from "@/features/toli/api";
import {
  PROVIDER_AVATAR_VALUE,
  ToliAvatarPicker,
} from "@/features/toli/toli-avatar-picker";
import { ToliPicker } from "@/features/toli/toli-picker";
import { profileErrorMessage } from "@/lib/profile-errors";
import {
  useCharactersQuery,
  useMyCharacterQuery,
  useSaveCharacterMutation,
} from "@/rtk/character/character-api";
import { useUpdateProfilePictureMutation } from "@/rtk/profile/profile-api";

export function CharacterSettings({ userId, publicUserId }: { userId: string; publicUserId?: string }) {
  const catalogQuery = useCharactersQuery();
  const selectionQuery = useMyCharacterQuery();
  const [save, saveState] = useSaveCharacterMutation();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const selection = selectionQuery.data;
  const selectedId = selection?.character.definition.id ?? null;
  const loadout = selection?.character.loadout as
    | Record<string, unknown>
    | undefined;

  async function select(characterId: string) {
    if (characterId === selectedId || pendingId) return;
    setPendingId(characterId);
    await save({ characterId });
    setPendingId(null);
  }

  return (
    <div className="settings-columns">
      <div className="settings-stack">
        <SettingsPanel
          title="Home character"
          description="Choose the 3D character you use in Home."
        >
          <div className="min-w-0 space-y-3 p-4 sm:p-5">
            {catalogQuery.isLoading || selectionQuery.isLoading ? (
              <Skeleton className="h-28 w-full rounded-xl" />
            ) : catalogQuery.isError || !catalogQuery.data ? (
              <div role="alert">
                <p className="text-sm text-ink-muted">
                  Couldn’t load your characters.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="settings-action mt-2"
                  onClick={() => {
                    void catalogQuery.refetch();
                    void selectionQuery.refetch();
                  }}
                >
                  Try again
                </Button>
              </div>
            ) : (
              <CharacterPicker
                characters={catalogQuery.data}
                selectedId={selectedId}
                loadout={loadout}
                pendingId={pendingId}
                onSelect={(id) => void select(id)}
              />
            )}
            {saveState.isError && (
              <p role="alert" className="text-sm text-danger-ink">
                Couldn’t save your character. Try again.
              </p>
            )}
            {selection && (
              <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-xs text-ink-muted">
                <span>
                  Event coins{" "}
                  <strong className="font-semibold text-ink">
                    {selection.eventCoins}
                  </strong>
                </span>
                <span>
                  Owned characters{" "}
                  <strong className="font-semibold text-ink">
                    {selection.ownedCharacterIds.length}
                  </strong>
                </span>
              </div>
            )}
          </div>
        </SettingsPanel>
        <SettingsPanel
          title="Wardrobe"
          description="Equip items that appear on your character in Home."
        >
          <div className="min-w-0 p-4 sm:p-5">
            <WardrobePicker />
          </div>
        </SettingsPanel>
      </div>
      <div className="settings-stack">
        <HomeDisplaySettings userId={userId} />
        <HomePrivacySettings publicUserId={publicUserId} />
      </div>
    </div>
  );
}

export function ToliSettings({ active }: { active: boolean }) {
  const dispatch = useDispatch();
  const profileQuery = useMyProfile(active);
  const tolisQuery = useTolisQuery(undefined, { skip: !active });
  const [selectToli] = useSelectToliMutation();
  const [updatePicture] = useUpdateProfilePictureMutation();
  const [toliId, setToliId] = useState<string | null | undefined>();
  const [avatarKey, setAvatarKey] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const profile = profileQuery.data;
  const savedToliId = profile?.toli?.id ?? null;
  const effectiveToliId = toliId === undefined ? savedToliId : toliId;
  const savedAvatar =
    profile?.profilePicture?.type === "toli"
      ? (profile.profilePicture.toliAvatarKey ?? PROVIDER_AVATAR_VALUE)
      : PROVIDER_AVATAR_VALUE;
  const selectedAvatar =
    avatarKey ??
    (effectiveToliId === savedToliId ? savedAvatar : PROVIDER_AVATAR_VALUE);
  const targetedToli = tolisQuery.data?.find(
    (toli) => toli.id === effectiveToliId,
  );
  const changed =
    effectiveToliId !== savedToliId ||
    (avatarKey !== null && avatarKey !== savedAvatar);
  const saving = status === "saving";

  async function save() {
    if (!changed || saving) return;
    setStatus("saving");
    let membershipSaved = false;
    try {
      let currentProfile = profile;
      if (effectiveToliId !== savedToliId) {
        currentProfile = await selectToli({ toliId: effectiveToliId }).unwrap();
        membershipSaved = true;
      }
      if (effectiveToliId && avatarKey && avatarKey !== PROVIDER_AVATAR_VALUE) {
        await updatePicture({ type: "toli", avatarKey }).unwrap();
      } else if (
        avatarKey === PROVIDER_AVATAR_VALUE &&
        currentProfile?.profilePicture?.type === "toli"
      ) {
        await updatePicture({ type: "provider" }).unwrap();
      }
      setToliId(undefined);
      setAvatarKey(null);
      setStatus("saved");
      dispatch(showUpdateFeedback({ tone: "success", message: "Toli settings saved." }));
    } catch (failure) {
      setSaveError(profileErrorMessage(failure));
      setStatus("error");
      dispatch(showUpdateFeedback({ tone: "error", message: membershipSaved
        ? "Toli changed, but the profile photo could not be saved. Try again."
        : profileErrorMessage(failure) ?? "Could not save Toli settings. Try again." }));
    }
  }

  if (!active) return null;
  return (
    <div className={targetedToli && profile ? "settings-columns" : "settings-stack"}>
      <SettingsPanel
        title="Membership"
        description="Choose one Toli to join its private room."
        action={profile?.toli && <ToliBadge name={profile.toli.name} />}
      >
        <div className="p-4 sm:p-5">
          {profileQuery.isLoading || tolisQuery.isLoading ? (
            <Skeleton className="h-36 w-full rounded-xl" />
          ) : profileQuery.isError || tolisQuery.isError || !profile ? (
            <div role="alert">
              <p className="text-sm text-ink-muted">
                Couldn’t load your Toli settings.
              </p>
              <Button
                type="button"
                variant="outline"
                className="settings-action mt-2"
                onClick={() => {
                  void profileQuery.refetch();
                  void tolisQuery.refetch();
                }}
              >
                Try again
              </Button>
            </div>
          ) : (
            <ToliPicker
              tolis={tolisQuery.data ?? []}
              value={effectiveToliId}
              disabled={saving}
              onChange={(id) => {
                setToliId(id);
                setAvatarKey(null);
                setStatus("idle");
              }}
            />
          )}
        </div>
      </SettingsPanel>
      {targetedToli && profile && (
        <SettingsPanel title="Profile photo">
          <div className="p-4 sm:p-5">
            <ToliAvatarPicker
              avatars={targetedToli.avatars}
              toliName={targetedToli.name}
              value={selectedAvatar}
              providerAvatarUrl={profile.avatarUrl}
              disabled={saving}
              onChange={(key) => {
                setAvatarKey(key);
                setStatus("idle");
              }}
            />
          </div>
        </SettingsPanel>
      )}
      {(changed || status !== "idle") && (
        <div className="settings-wide settings-savebar flex flex-wrap items-center justify-between gap-3">
          {status === "error" ? (
            <p role="alert" className="text-sm text-danger-ink">
              {saveError ?? "Couldn’t save your Toli settings. Try again."}
            </p>
          ) : (
            <p role="status" className={status === "saved" ? "text-sm text-success-ink" : "text-sm text-ink-muted"}>
              {status === "saved" ? "Toli settings saved." : "Unsaved Toli changes"}
            </p>
          )}
          <Button
            type="button"
            className="settings-action"
            disabled={!changed || saving || !profile || tolisQuery.isError}
            onClick={() => void save()}
          >
            {saving ? "Saving…" : "Save Toli settings"}
          </Button>
        </div>
      )}
    </div>
  );
}
