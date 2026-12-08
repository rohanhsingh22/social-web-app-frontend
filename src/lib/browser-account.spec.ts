import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const primaryUser = "123e4567-e89b-12d3-a456-426614174000";
const secondaryUser = "123e4567-e89b-12d3-a456-426614174001";

function browser(href: string, saved = new Map<string, string>()) {
  const location = { href, replace: vi.fn(), reload: vi.fn() };
  const history = { state: null, replaceState: vi.fn() };
  const addEventListener = vi.fn();
  vi.stubGlobal("window", {
    location, history, addEventListener,
    sessionStorage: {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
      removeItem: (key: string) => saved.delete(key),
    },
  });
  return { location, history, addEventListener, saved };
}

describe("browser account selection", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it("pins the account authenticated by OAuth and removes the URL parameters before rendering", async () => {
    const state = "a".repeat(32);
    const { history, saved } = browser(
      `https://app.example/auth/callback/success?accountResult=signed-in#slot=secondary&userId=${secondaryUser}&clientState=${state}`,
      new Map([["hirotoli:oauth-intent", state]]),
    );
    const accounts = await import("./browser-account");
    const headers = new Headers();
    accounts.pinBrowserAccount(primaryUser);
    accounts.applyBrowserAccountHeaders(headers);
    expect(headers.get("x-hirotoli-account-slot")).toBe("secondary");
    expect(headers.get("x-hirotoli-expected-user")).toBe(secondaryUser);
    expect(history.replaceState).toHaveBeenCalledWith(null, "", new URL("https://app.example/auth/callback/success"));
    expect(saved.has("hirotoli:oauth-intent")).toBe(false);
  });

  it("performs a full document load when switching and rejects an old page restored from history", async () => {
    const tab = browser("https://app.example/messages");
    const original = await import("./browser-account");
    original.pinBrowserAccount(primaryUser);
    original.switchBrowserAccount("secondary", secondaryUser);
    expect(tab.location.replace).toHaveBeenCalledWith("/auth/callback/success");

    const onPageShow = tab.addEventListener.mock.calls.find(([event]) => event === "pageshow")?.[1] as (event: { persisted: boolean }) => void;
    onPageShow({ persisted: true });
    expect(tab.location.reload).toHaveBeenCalledTimes(1);

    vi.resetModules();
    const otherPage = browser("https://app.example/", tab.saved);
    const switched = await import("./browser-account");
    const headers = new Headers();
    switched.applyBrowserAccountHeaders(headers);
    expect(headers.get("x-hirotoli-account-slot")).toBe("secondary");
    expect(headers.get("x-hirotoli-expected-user")).toBe(secondaryUser);
    expect(otherPage.location.reload).not.toHaveBeenCalled();
  });

  it("does not select an account from a callback without a matching intent in this tab", async () => {
    browser(`https://app.example/auth/callback/success?accountResult=signed-in#slot=secondary&userId=${secondaryUser}&clientState=${"a".repeat(32)}`);
    const accounts = await import("./browser-account");
    const headers = new Headers();
    accounts.applyBrowserAccountHeaders(headers);
    expect(headers.get("x-hirotoli-account-slot")).toBe("primary");
    expect(headers.has("x-hirotoli-expected-user")).toBe(false);
  });

  it("ignores account parameters on ordinary pages and scopes cookie locks to the active slot", async () => {
    browser(`https://app.example/messages?accountResult=signed-in&slot=secondary&userId=${secondaryUser}`);
    const request = vi.fn(async (_name: string, operation: () => Promise<string>) => operation());
    vi.stubGlobal("navigator", { locks: { request } });
    const accounts = await import("./browser-account");
    expect(accounts.getBrowserSlot()).toBe("primary");
    await expect(accounts.withAccountCookieLock(async () => "done")).resolves.toBe("done");
    expect(request).toHaveBeenCalledWith("hirotoli-session:primary", expect.any(Function));
  });
});
