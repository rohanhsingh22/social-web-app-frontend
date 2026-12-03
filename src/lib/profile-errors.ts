export function profileErrorMessage(error: unknown): string | null {
  if (!error || typeof error !== "object" || !("data" in error)) return null;
  const data = error.data;
  if (!data || typeof data !== "object" || !("message" in data)) return null;
  if (data.message === "DISPLAY_NAME_TAKEN") return "This display name is taken.";

  const message =
    data.message === "DISPLAY_NAME_COOLDOWN"
      ? "You can change your display name once every two weeks."
      : data.message === "TOLI_CHANGE_COOLDOWN"
        ? "You can change your Toli once every two weeks."
        : null;
  if (!message || !("retryAt" in data) || typeof data.retryAt !== "string") {
    return message;
  }

  const retryAt = new Date(data.retryAt);
  if (!Number.isFinite(retryAt.getTime())) return message;
  const date = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(retryAt);
  return `${message} You can change it again on ${date}.`;
}
