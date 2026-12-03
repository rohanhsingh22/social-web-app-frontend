const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const relativeTime = new Intl.RelativeTimeFormat("en");

export function formatPresence(online: boolean, seconds: number | null): string {
  if (online) return "Online";
  if (seconds === null) return "Offline";
  if (seconds >= WEEK) return "Offline · one week ago";
  if (seconds < MINUTE) return "Offline · just now";
  if (seconds < HOUR) {
    return `Offline · ${relativeTime.format(-Math.floor(seconds / MINUTE), "minute")}`;
  }
  if (seconds < DAY) {
    return `Offline · ${relativeTime.format(-Math.floor(seconds / HOUR), "hour")}`;
  }
  return `Offline · ${relativeTime.format(-Math.floor(seconds / DAY), "day")}`;
}
