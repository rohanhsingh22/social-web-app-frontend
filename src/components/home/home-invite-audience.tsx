import type { HomePrivacy } from "@/types/domain";
import { Select } from "@/components/ui/select";

export function HomeInviteAudience({
  privacy, onChange, disabled,
}: {
  privacy: HomePrivacy;
  onChange: (privacy: Partial<HomePrivacy>) => void;
  disabled?: boolean;
}) {
  const value = !privacy.allowHomeInvites
    ? "nobody"
    : privacy.homeInvitesConnectionsOnly ? "connections" : "everyone";

  return (
    <label className="grid gap-1.5 p-3 text-sm font-medium">
      Who can send you Home invitations?
      <Select
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const audience = event.target.value;
          onChange({
            allowHomeInvites: audience !== "nobody",
            homeInvitesConnectionsOnly: audience === "connections",
          });
        }}
      >
        <option value="everyone">Everyone eligible</option>
        <option value="connections">Connections only</option>
        <option value="nobody">No one</option>
      </Select>
      <span className="text-xs font-normal">
        {privacy.hideHomeOnline
          ? "Invitations are paused while your Home status is hidden."
          : "Everyone eligible includes connections and people in a shared chat room."}
      </span>
    </label>
  );
}
