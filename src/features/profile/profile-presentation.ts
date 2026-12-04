import type { Profile } from "@/types/domain";

export const PROFILE_ACTION = "settings-action";

export function formatBirthday(profile: Profile, isOwn: boolean): string | null {
  const ownDate = isOwn ? /^(\d{4})-(\d{2})-(\d{2})/.exec(profile.dob ?? "") : null;
  const birthday = profile.birthday ?? (ownDate && { month: Number(ownDate[2]), day: Number(ownDate[3]) });
  if (!birthday) return null;
  const { day, month } = birthday;
  const suffixes: Record<number, string> = { 1: "st", 2: "nd", 3: "rd" };
  const ending = day >= 11 && day <= 13 ? "th" : suffixes[day % 10] ?? "th";
  const monthName = new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" })
    .format(new Date(Date.UTC(2000, month - 1, 1)));
  return `${day}${ending} ${monthName}`;
}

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
