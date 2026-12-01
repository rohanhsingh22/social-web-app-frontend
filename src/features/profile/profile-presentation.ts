export const PROFILE_ACTION = "settings-action";

export function formatMonthYear(value: string | undefined): string | null {
  if (!value) {
    return null;
  }
  const time = new Date(value).getTime();
  if (!Number.isFinite(time)) {
    return null;
  }
  return new Date(time).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
  });
}
