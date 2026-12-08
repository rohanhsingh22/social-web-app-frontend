export type BrowserSlot = "primary" | "secondary";

const STORAGE_KEY = "hirotoli:browser-account";
const OAUTH_INTENT_KEY = "hirotoli:oauth-intent";
const UUID = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
type BrowserAccount = { slot: BrowserSlot; userId?: string };

function readSelection(): BrowserAccount | null {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) ?? "null") as BrowserAccount | null;
    return saved?.slot === "secondary" || saved?.slot === "primary" ? saved : null;
  } catch {
    return null;
  }
}

function saveSelection(account: BrowserAccount) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(account));
  } catch {
    // Keep the current in-memory selection if storage is disabled.
  }
}

function initialSelection(): BrowserAccount {
  if (typeof window === "undefined") return { slot: "primary" };
  const url = new URL(window.location.href);
  if (url.pathname === "/auth/callback/success" && url.searchParams.get("accountResult") === "signed-in") {
    const result = new URLSearchParams(url.hash.slice(1));
    const slot = result.get("slot");
    const userId = result.get("userId");
    url.search = "";
    url.hash = "";
    window.history.replaceState(window.history.state, "", url);
    if ((slot === "primary" || slot === "secondary") && userId && UUID.test(userId) && consumeOAuthIntent(result.get("clientState"))) {
      const account: BrowserAccount = { slot, userId };
      saveSelection(account);
      return account;
    }
  }
  return readSelection() ?? { slot: "primary" };
}

function consumeOAuthIntent(state: string | null) {
  if (!state) return false;
  try {
    if (window.sessionStorage.getItem(OAUTH_INTENT_KEY) !== state) return false;
    window.sessionStorage.removeItem(OAUTH_INTENT_KEY);
    return true;
  } catch {
    return false;
  }
}

const selection = initialSelection();

export function getBrowserSlot() {
  return selection.slot;
}

export function pinBrowserAccount(userId: string) {
  if (selection.userId || !UUID.test(userId)) return;
  selection.userId = userId;
  saveSelection(selection);
}

export function applyBrowserAccountHeaders(headers: Headers) {
  headers.set("X-HiRotoli-Account-Slot", selection.slot);
  if (selection.userId) headers.set("X-HiRotoli-Expected-User", selection.userId);
}

export function switchBrowserAccount(slot: BrowserSlot, userId: string) {
  saveSelection({ slot, userId });
  window.location.replace("/auth/callback/success");
}

export function rememberOAuthIntent() {
  try {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    const state = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    window.sessionStorage.setItem(OAUTH_INTENT_KEY, state);
    return state;
  } catch {
    return undefined;
  }
}

export async function withAccountCookieLock<T>(operation: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  return locks ? locks.request(`hirotoli-session:${selection.slot}`, operation) : operation();
}

if (typeof window !== "undefined") {
  window.addEventListener("pageshow", (event) => {
    const saved = readSelection();
    if (event.persisted && saved && (saved.slot !== selection.slot || saved.userId !== selection.userId)) {
      window.location.reload();
    }
  });
}
