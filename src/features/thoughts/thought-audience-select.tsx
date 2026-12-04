import type { ThoughtAudience } from "@/types/domain";
import { Select } from "@/components/ui/select";

export function ThoughtAudienceSelect({
  value, onChange, disabled,
}: {
  value: ThoughtAudience;
  onChange: (value: ThoughtAudience) => void;
  disabled?: boolean;
}) {
  return (
    <label className="grid gap-1 text-sm font-medium">
      Who can see this thought?
      <Select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value === "connections" ? "connections" : "public")}
      >
        <option value="public">Public (any signed-in member)</option>
        <option value="connections">Connections only</option>
      </Select>
    </label>
  );
}
