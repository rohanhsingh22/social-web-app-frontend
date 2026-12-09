import { Link } from "react-router-dom";
import { HomeInviteAudience } from "@/components/home/home-invite-audience";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { SettingsPanel } from "@/features/settings/settings-panel";
import { useSetGiftPrivacyMutation } from "@/rtk/gifts/gifts-api";
import { useHomePrivacyQuery, useUpdateHomePrivacyMutation } from "@/rtk/home/home-api";
import { useSettingsQuery, useUpdateSettingsMutation, type HomeVisitAudience } from "@/rtk/settings/settings-api";

export function HomePrivacySettings({ publicUserId }: { publicUserId?: string }) {
  const home = useHomePrivacyQuery();
  const settings = useSettingsQuery();
  const [saveHome, homeSave] = useUpdateHomePrivacyMutation();
  const [saveVisit, visitSave] = useUpdateSettingsMutation();
  const [saveGiftPrivacy, giftSave] = useSetGiftPrivacyMutation();

  return (
    <>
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
        title="Home visits"
        description="Choose who can open your Home showcase. Your profile visibility choices also apply here."
        action={publicUserId && (
          <Button variant="outline" asChild>
            <Link to={`/home/${encodeURIComponent(publicUserId)}`}>Preview my Home</Link>
          </Button>
        )}
      >
        {settings.data ? (
          <div className="divide-y divide-line px-4 sm:px-5">
            <label className="grid gap-2 py-3 text-sm font-medium sm:grid-cols-[minmax(0,1fr)_12rem] sm:items-center">
              Who can visit your Home?
              <Select
                value={settings.data.homeVisitAudience}
                disabled={visitSave.isLoading}
                onChange={(event) => void saveVisit({ homeVisitAudience: event.target.value as HomeVisitAudience })}
              >
                <option value="off">No one</option>
                <option value="connections">Connections only</option>
                <option value="signed_in">Signed-in members</option>
              </Select>
            </label>
            <label className="flex min-h-11 items-center justify-between gap-4 py-2.5">
              <span>
                <span className="block text-sm font-semibold">Show gift totals</span>
                <span className="block text-xs leading-5 text-ink-muted">Show gift totals on your profile and Appreciation points in your Home showcase.</span>
              </span>
              <Switch
                checked={settings.data.showGiftTotals}
                disabled={giftSave.isLoading}
                onCheckedChange={(showGiftTotals) => void saveGiftPrivacy(showGiftTotals)}
              />
            </label>
          </div>
        ) : settings.isError ? (
          <Button variant="ghost" onClick={() => void settings.refetch()}>Retry loading Home visit settings</Button>
        ) : (
          <p className="p-3 text-sm text-ink-muted" role="status">Loading Home visit settings…</p>
        )}
        {visitSave.isError && <p role="alert" className="px-4 pb-3 text-sm text-danger-ink">Couldn’t save your Home visit audience. Try again.</p>}
        {giftSave.isError && <p role="alert" className="px-4 pb-3 text-sm text-danger-ink">Couldn’t save gift visibility. Try again.</p>}
        <div className="border-t border-line px-4 py-2 sm:px-5">
          <Button variant="outline" size="sm" asChild>
            <Link to="/settings?section=privacy">Profile and avatar visibility</Link>
          </Button>
        </div>
      </SettingsPanel>
    </>
  );
}
