import type { FormEvent } from "react";
import { Bell, BellOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { SettingsPanel } from "@/features/settings/settings-panel";
import { useSettingsQuery, useSetRoomMutedMutation, useUpdateSettingsMutation } from "@/rtk/settings/settings-api";
import type { Channel } from "@/types/domain";

const notificationFields = [
  ["directMessages", "Direct messages"],
  ["connectionRequests", "Connection requests and acceptances"],
  ["homeInvites", "Home invitations"],
  ["channelMentions", "Channel mentions"],
] as const;

export function NotificationPreferencesPanel() {
  const query = useSettingsQuery();
  const [save, update] = useUpdateSettingsMutation();
  const prefs = query.currentData?.notifications;

  function saveQuietHours(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const quietStart = String(fields.get("quiet-start") ?? "");
    const quietEnd = String(fields.get("quiet-end") ?? "");
    if (quietStart && quietEnd) {
      void save({ notifications: { quietStart, quietEnd, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone } });
    }
  }

  return (
    <SettingsPanel title="Notifications" description="Choose which alerts you receive. Mentions use @ followed by a HiRotoli ID.">
      {prefs ? (
        <div className="grid gap-4 p-4 sm:p-5">
          <div className="divide-y divide-line">
            {notificationFields.map(([key, label]) => (
              <label key={key} className="flex items-center justify-between gap-4 py-2 text-sm">
                {label}
                <Switch checked={prefs[key] !== false} disabled={update.isLoading}
                  onCheckedChange={(enabled) => void save({ notifications: { [key]: enabled } })} />
              </label>
            ))}
          </div>
          <form key={(prefs.quietStart ?? "") + (prefs.quietEnd ?? "")} onSubmit={saveQuietHours} className="grid gap-3 border-t border-line pt-4">
            <div>
              <h3 className="font-semibold">Quiet hours</h3>
              <p className="text-sm text-ink-muted">Pause new alerts while messages and invitations continue to arrive.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Label className="grid gap-1">From<Input name="quiet-start" type="time" defaultValue={prefs.quietStart ?? ""} required /></Label>
              <Label className="grid gap-1">Until<Input name="quiet-end" type="time" defaultValue={prefs.quietEnd ?? ""} required /></Label>
            </div>
            {prefs.quietStart && prefs.quietEnd && <p className="text-xs text-ink-muted">Time zone: {prefs.timeZone}</p>}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" type="submit" disabled={update.isLoading}>Save quiet hours</Button>
              {prefs.quietStart && <Button size="sm" type="button" variant="outline" disabled={update.isLoading}
                onClick={() => void save({ notifications: { quietStart: null, quietEnd: null } })}>Clear quiet hours</Button>}
            </div>
          </form>
          {update.isError && <p role="alert" className="text-sm text-danger-ink">Could not save notification settings.</p>}
        </div>
      ) : <p role={query.isError ? "alert" : "status"} className="p-4 text-sm text-ink-muted">
        {query.isError ? "Could not load notification settings." : "Loading notification settings..."}</p>}
    </SettingsPanel>
  );
}

export function ContactPreferences() {
  const { currentData: settings, isError } = useSettingsQuery();
  const [save, update] = useUpdateSettingsMutation();
  return (
    <SettingsPanel title="Who can contact you">
      {settings ? (
        <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
          <Label className="grid gap-2">Connection requests
            <Select value={settings.connectionRequests} disabled={update.isLoading}
              onChange={(event) => void save({ connectionRequests: event.target.value === "nobody" ? "nobody" : "everyone" })}>
              <option value="everyone">Everyone signed in</option><option value="nobody">Nobody</option>
            </Select>
          </Label>
          <Label className="grid gap-2">Direct messages
            <Select value={settings.directMessages} disabled={update.isLoading}
              onChange={(event) => void save({ directMessages: event.target.value === "nobody" ? "nobody" : "connections" })}>
              <option value="connections">Connections</option><option value="nobody">Nobody</option>
            </Select>
          </Label>
          {update.isError && <p role="alert" className="text-sm text-danger-ink sm:col-span-2">Could not save contact settings.</p>}
        </div>
      ) : <p role={isError ? "alert" : "status"} className="p-4 text-sm text-ink-muted">
        {isError ? "Could not load contact settings." : "Loading contact settings..."}</p>}
    </SettingsPanel>
  );
}

export function ChannelMuteButton({ channel }: { channel: Channel }) {
  const settings = useSettingsQuery();
  const [setMuted, update] = useSetRoomMutedMutation();
  const muted = settings.currentData?.notifications.mutedChannelIds?.includes(channel.id) ?? false;
  const Icon = muted ? BellOff : Bell;
  const label = muted ? "Unmute room alerts" : "Mute room alerts";
  return (
    <>
      <Button type="button" variant="ghost" size="icon" aria-label={label} title={label}
        aria-pressed={muted} disabled={!settings.currentData || update.isLoading}
        onClick={() => void setMuted({ channelId: channel.id, muted: !muted })}>
        <Icon aria-hidden />
      </Button>
      {update.isError && <span role="alert" className="sr-only">Could not change room alerts.</span>}
    </>
  );
}
