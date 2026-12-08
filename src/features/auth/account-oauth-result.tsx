import { useSearchParams } from "react-router-dom";

const messages: Record<string, string> = {
  linked: "Sign-in method added to your HiRotoli account.",
  unlinked: "Sign-in method removed. Sessions started with it were signed out.",
  cancelled: "The sign-in request was canceled.",
  failed: "We couldn’t finish the sign-in request. Try again.",
  ACCOUNT_SLOT_OCCUPIED: "Two HiRotoli accounts are already signed in. Switch to one and log out before adding another.",
  SAME_HIROTOLI_ACCOUNT: "That sign-in already opens your current HiRotoli account. Choose a different account.",
  CONFIRM_EXISTING_SIGN_IN: "Choose a sign-in method that already opens this HiRotoli account.",
  GOOGLE_ALREADY_LINKED: "That Google account is already linked here.",
  GOOGLE_IN_USE: "That Google account already signs in to another HiRotoli account. Add it as a separate account to switch between them.",
  SIGN_IN_ALREADY_LINKED: "That sign-in method is already linked here.",
  SIGN_IN_IN_USE: "That sign-in method already opens another HiRotoli account. Add it as a separate account to switch between them.",
  VERIFIED_GOOGLE_EMAIL_REQUIRED: "Choose a Google account with a verified email address.",
  SIGN_IN_CANNOT_BE_REMOVED: "This sign-in method can’t be removed.",
  USE_ANOTHER_SIGN_IN: "Confirm with a different sign-in method before removing this one.",
  SESSION_EXPIRED: "Your session expired. Sign in and try again.",
  ACCOUNT_NOT_ALLOWED: "This account is unavailable.",
};

export function AccountOAuthResult() {
  const [search] = useSearchParams();
  const result = search.get("accountResult");
  const message = result && Object.hasOwn(messages, result) ? messages[result] : null;
  if (!message) return null;
  const success = result === "linked" || result === "unlinked";
  return (
    <p role={success ? "status" : "alert"} className={success
      ? "rounded-lg bg-success-soft px-3 py-2 text-sm text-success-ink"
      : "rounded-lg bg-surface-muted px-3 py-2 text-sm text-ink"}>
      {message}
    </p>
  );
}
