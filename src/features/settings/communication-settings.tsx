import type { FormEvent } from "react";
import { AtSign, Bell, BellOff, House, MessageSquare, UserRoundPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { SettingsPanel } from "@/features/settings/settings-panel";
import { useSettingsQuery, useSetRoomMutedMutation, useUpdateSettingsMutation } from "@/rtk/settings/settings-api";
import type { Channel } from "@/types/domain";

const notificationFields = [
  ["directMessages", "Direct messages", MessageSquare],
  ["connectionRequests", "Connections", UserRoundPlus, "New requests and accepted connections."],
  ["homeInvites", "Home invitations", House],
  ["channelMentions", "Channel mentions", AtSign, "Mentions use @ followed by a HiRotoli ID."],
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

  if (!prefs) {
    return (
      <SettingsPanel title="Alerts">
        <p role={query.isError ? "alert" : "status"} className="p-4 text-sm text-ink-muted">
          {query.isError ? "Could not load notification settings." : "Loading notification settings…"}
        </p>
      </SettingsPanel>
    );
  }

  return (
    <div className="settings-columns">
      <SettingsPanel title="Alerts" description="Choose which activity sends you a notification.">
        <div className="divide-y divide-line px-4 sm:px-5">
          {notificationFields.map(([key, label, Icon, description]) => (
            <label key={key} className="settings-row">
              <span className="flex min-w-0 items-center gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-muted text-brand-ink">
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{label}</span>
                  {description && <span className="block text-xs leading-5 text-ink-muted">{description}</span>}
                </span>
              </span>
              <Switch className="shrink-0" checked={prefs[key] !== false} disabled={update.isLoading}
                onCheckedChange={(enabled) => void save({ notifications: { [key]: enabled } })} />
            </label>
          ))}
        </div>
      </SettingsPanel>
      <SettingsPanel title="Quiet hours" description="Pause alerts while messages and invitations continue to arrive.">
        <form key={(prefs.quietStart ?? "") + (prefs.quietEnd ?? "")} onSubmit={saveQuietHours} className="@container/quiet-hours grid gap-4 p-4 sm:p-5">
          <div className="grid gap-3 @min-[15rem]/quiet-hours:grid-cols-2">
            <Label className="grid min-w-0 gap-1.5">From<Input name="quiet-start" type="time" defaultValue={prefs.quietStart ?? ""} required /></Label>
            <Label className="grid min-w-0 gap-1.5">Until<Input name="quiet-end" type="time" defaultValue={prefs.quietEnd ?? ""} required /></Label>
          </div>
          {prefs.quietStart && prefs.quietEnd && <p className="text-xs text-ink-muted">Time zone {prefs.timeZone}</p>}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" type="submit" disabled={update.isLoading}>Save quiet hours</Button>
            {prefs.quietStart && <Button size="sm" type="button" variant="outline" disabled={update.isLoading}
              onClick={() => void save({ notifications: { quietStart: null, quietEnd: null } })}>Clear quiet hours</Button>}
          </div>
        </form>
      </SettingsPanel>
      {update.isError && <p role="alert" className="settings-wide text-sm text-danger-ink">Could not save notification settings.</p>}
    </div>
  );
}

export function ContactPreferences() {
  const { currentData: settings, isError } = useSettingsQuery();
  const [save, update] = useUpdateSettingsMutation();
  return (
    <SettingsPanel title="Who can contact you">
      {settings ? (
        <div className="grid gap-4 p-4 sm:p-5">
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
          {update.isError && <p role="alert" className="text-sm text-danger-ink">Could not save contact settings.</p>}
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
