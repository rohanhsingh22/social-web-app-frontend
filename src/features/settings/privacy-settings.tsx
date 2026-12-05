import { useState } from "react";
import { Link } from "react-router-dom";
import { HomeInviteAudience } from "@/components/home/home-invite-audience";
import { HirotoliId } from "@/components/common/hirotoli-id";
import { ProfileAvatar } from "@/components/common/user-profile-menu";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { SettingsPanel } from "@/features/settings/settings-panel";
import { ProfilePrivacyPreview } from "./profile-privacy-preview";
import {
  useBlocksQuery,
  useUnblockUserMutation,
  type BlockedEntry,
} from "@/rtk/safety/safety-api";
import { useHomePrivacyQuery, useUpdateHomePrivacyMutation } from "@/rtk/home/home-api";
import { useSettingsQuery, useUpdateSettingsMutation, type ProfileVisibility } from "@/rtk/settings/settings-api";

const VISIBILITY_FIELDS = [
  { key: "status", title: "Status", description: "Your temporary profile status." },
  { key: "mutualConnections", title: "Mutual connection names", description: "Share your name in mutual lists when the viewed profile also allows it." },
  {
    key: "avatar",
    title: "Profile photo",
    description: "Your login photo or Toli avatar.",
  },
  {
    key: "bio",
    title: "Bio",
    description: "The introduction on your profile.",
  },
  {
    key: "birthday",
    title: "Show my birthday",
    description: "Share the day and month of your birthday. The year stays private.",
  },
  { key: "age", title: "Age group", description: "Your age range." },
  {
    key: "gender",
    title: "Gender",
    description: "The gender listed on your profile.",
  },
  {
    key: "region",
    title: "Region",
    description: "The broad area where you live.",
  },
  { key: "country", title: "Country", description: "The country listed on your profile." },
  { key: "state", title: "State / province", description: "The state or province listed on your profile." },
  {
    key: "city",
    title: "City",
    description: "The city listed on your profile.",
  },
  {
    key: "primaryLanguage",
    title: "Primary language",
    description: "The language you use most often.",
  },
] as const satisfies ReadonlyArray<{
  key: keyof ProfileVisibility;
  title: string;
  description: string;
}>;

function BlockedUsersPanel() {
  const blocksQuery = useBlocksQuery();
  const [unblockUser, unblockState] = useUnblockUserMutation();
  const [pending, setPending] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  async function unblock(block: BlockedEntry) {
    const target = block.blockedUser.publicUserId;
    if (!target || pending) return;
    setPending(block.id);
    const result = await unblockUser(target);
    setFailed("error" in result);
    setPending(null);
  }

  return (
    <SettingsPanel
      title="Blocked users"
      description="Manage who you’ve blocked from messaging you or sending requests."
    >
      {blocksQuery.isLoading ? (
        <div className="p-4 sm:p-5" role="status">
          <span className="sr-only">Loading blocked users</span>
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
      ) : blocksQuery.isError ? (
        <div className="p-4 sm:p-5" role="alert">
          <p className="text-sm text-ink-muted">Couldn’t load blocked users.</p>
          <Button
            type="button"
            variant="outline"
            className="settings-action mt-2"
            onClick={() => void blocksQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : blocksQuery.data?.length ? (
        <ul className="divide-y divide-line px-4 sm:px-5">
          {blocksQuery.data.map((block) => {
            const profile = block.blockedUser.profile;
            const publicUserId = block.blockedUser.publicUserId ?? profile?.publicUserId;
            return (
              <li
                className="flex min-w-0 flex-wrap items-center gap-3 py-3"
                key={block.id}
              >
                <ProfileAvatar
                  user={profile ?? { displayName: "Unknown user" }}
                  publicUserId={publicUserId}
                  size={36}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {profile?.displayName ?? "Unknown user"}
                  </p>
                  <HirotoliId
                    className="block truncate text-xs text-ink-muted"
                    publicUserId={publicUserId}
                    username={profile?.username}
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="settings-action"
                  disabled={
                    unblockState.isLoading || !block.blockedUser.publicUserId
                  }
                  onClick={() => void unblock(block)}
                >
                  {pending === block.id ? "Unblocking…" : "Unblock"}
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-4 py-4 text-sm text-ink-muted sm:px-5">
          You haven’t blocked anyone.
        </p>
      )}
      {failed && (
        <p role="alert" className="px-4 pb-4 text-sm text-danger-ink sm:px-5">
          Couldn’t unblock this user. Try again.
        </p>
      )}
    </SettingsPanel>
  );
}

export function PrivacySettings({
  visibility,
  onChange,
  disabled,
}: {
  visibility: ProfileVisibility;
  onChange: (values: ProfileVisibility) => void;
  disabled: boolean;
}) {
  const home = useHomePrivacyQuery();
  const settings = useSettingsQuery();
  const [saveHome, homeSave] = useUpdateHomePrivacyMutation();
  const [saveSettings, settingsSave] = useUpdateSettingsMutation();

  function hideOptionalDetails() {
    onChange(
      Object.fromEntries(VISIBILITY_FIELDS.map(({ key }) => [key, false])),
    );
  }

  return (
    <div className="grid gap-5">
      <SettingsPanel
        title="Profile visibility"
        description="Choose which details signed-in members can see on your profile."
        action={
          <div className="flex flex-wrap gap-2">
            <ProfilePrivacyPreview />
            <Button
              type="button"
              variant="outline"
              className="settings-action"
              disabled={disabled}
              onClick={hideOptionalDetails}
            >
              Hide optional details
            </Button>
          </div>
        }
      >
        <div className="divide-y divide-line px-4 sm:px-5">
          {VISIBILITY_FIELDS.map(({ key, title, description }) => (
            <div
              className="flex items-center justify-between gap-4 py-2.5"
              key={key}
            >
              <div className="min-w-0">
                <label
                  id={`visibility-${key}`}
                  htmlFor={`visibility-switch-${key}`}
                  className="cursor-pointer text-sm font-semibold"
                >
                  {title}
                </label>
                <p
                  id={`visibility-description-${key}`}
                  className="text-xs leading-5 text-ink-muted"
                >
                  {description}
                </p>
              </div>
              <div className="flex min-h-11 items-center">
                <Switch
                  id={`visibility-switch-${key}`}
                  aria-labelledby={`visibility-${key}`}
                  aria-describedby={`visibility-description-${key}`}
                  checked={visibility[key] ?? !["birthday", "age", "gender", "country", "state", "city", "mutualConnections"].includes(key)}
                  disabled={disabled}
                  onCheckedChange={(value) => onChange({ [key]: value })}
                />
              </div>
            </div>
          ))}
        </div>
      </SettingsPanel>
      <SettingsPanel title="Home privacy" description="Choose who can see your Home status and send invitations.">
        {home.data ? (
          <>
            <label className="flex min-h-11 items-center justify-between gap-4 border-b border-line px-3 py-2 text-sm font-medium">
              Hide my online status in Home
              <Switch
                checked={home.data.hideHomeOnline}
                disabled={homeSave.isLoading}
                onCheckedChange={(hideHomeOnline) => void saveHome({ hideHomeOnline })}
              />
            </label>
            <HomeInviteAudience
              privacy={home.data}
              disabled={homeSave.isLoading}
              onChange={(next) => void saveHome(next)}
            />
          </>
        ) : home.isError ? (
          <Button variant="ghost" onClick={() => void home.refetch()}>Retry loading Home privacy</Button>
        ) : <p className="p-3 text-sm text-ink-muted" role="status">Loading Home privacy…</p>}
        {homeSave.isError && <p role="alert" className="px-3 pb-3 text-sm text-danger-ink">Couldn't save your Home privacy change. Try again.</p>}
      </SettingsPanel>
      <SettingsPanel
        title="Profile visits"
        description="Choose whether people see your name when you open their profile."
        action={<Button variant="outline" asChild><Link to="/profile?section=visitors">See who visited</Link></Button>}
      >
        {settings.data && (
          <label className="flex min-h-11 items-center justify-between gap-4 px-3 py-2 text-sm font-medium">
            Share my profile visits
            <Switch
              checked={settings.data.shareProfileVisits}
              disabled={settingsSave.isLoading}
              onCheckedChange={(shareProfileVisits) => void saveSettings({ shareProfileVisits })}
            />
          </label>
        )}
        <p className="px-3 pb-3 text-xs text-ink-muted">
          Turning this off removes your named visits from other people's lists.
        </p>
        {settingsSave.isError && <p role="alert" className="px-3 pb-3 text-sm text-danger-ink">Couldn't save your visit preference. Try again.</p>}
      </SettingsPanel>
      <BlockedUsersPanel />
      <SettingsPanel
        title="Your data & policies"
        description="Read how HiRotoli handles your information, and find your privacy options."
      >
        <div className="p-3">
          <Button variant="outline" asChild><Link to="/your-data">Open Your data & policies</Link></Button>
        </div>
      </SettingsPanel>
    </div>
  );
}
