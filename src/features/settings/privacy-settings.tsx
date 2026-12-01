import { useState } from "react";
import { HirotoliId } from "@/components/common/hirotoli-id";
import { UserAvatar } from "@/components/common/user-avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { SettingsPanel } from "@/features/settings/settings-panel";
import {
  useBlocksQuery,
  useUnblockUserMutation,
  type BlockedEntry,
} from "@/rtk/safety/safety-api";
import type { ProfileVisibility } from "@/rtk/settings/settings-api";

const VISIBILITY_FIELDS = [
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
    key: "dob",
    title: "Date of birth",
    description: "The birth date you entered.",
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
  {
    key: "languages",
    title: "Other languages",
    description: "The other languages listed on your profile.",
  },
  {
    key: "interests",
    title: "Interests",
    description: "The topics you selected.",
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
            return (
              <li
                className="flex min-w-0 flex-wrap items-center gap-3 py-3"
                key={block.id}
              >
                <UserAvatar
                  user={{
                    displayName: profile?.displayName ?? "Unknown user",
                    avatarUrl: profile?.avatarUrl,
                    profilePicture: profile?.profilePicture,
                  }}
                  size={36}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {profile?.displayName ?? "Unknown user"}
                  </p>
                  <HirotoliId
                    className="block truncate text-xs text-ink-muted"
                    publicUserId={
                      block.blockedUser.publicUserId ?? profile?.publicUserId
                    }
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
  function setAll(value: boolean) {
    onChange(
      Object.fromEntries(VISIBILITY_FIELDS.map(({ key }) => [key, value])),
    );
  }

  return (
    <div className="grid gap-5">
      <SettingsPanel
        title="Profile visibility"
        description="Choose which details people can see when they open your profile."
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="settings-action"
              disabled={disabled}
              onClick={() => setAll(true)}
            >
              Show all
            </Button>
            <Button
              type="button"
              variant="outline"
              className="settings-action"
              disabled={disabled}
              onClick={() => setAll(false)}
            >
              Hide all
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
                  checked={visibility[key] ?? true}
                  disabled={disabled}
                  onCheckedChange={(value) => onChange({ [key]: value })}
                />
              </div>
            </div>
          ))}
        </div>
      </SettingsPanel>
      <BlockedUsersPanel />
    </div>
  );
}
