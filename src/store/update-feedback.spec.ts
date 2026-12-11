import { configureStore } from "@reduxjs/toolkit";
import { afterEach, describe, expect, it, vi } from "vitest";
import uiReducer from "./ui-slice";
import { updateFeedbackListener } from "./update-feedback";

function setup(pathname: string) {
  vi.stubGlobal("window", { location: { pathname } });
  return configureStore({
    reducer: { ui: uiReducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().prepend(updateFeedbackListener.middleware),
  });
}

function mutation(endpointName: string, requestStatus: "fulfilled" | "rejected") {
  return {
    type: `api/executeMutation/${requestStatus}`,
    meta: { arg: { type: "mutation", endpointName }, requestStatus, requestId: "request-1" },
  };
}

describe("settings and profile update feedback", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reports successful and failed settings mutations, including repeated saves", () => {
    const store = setup("/settings");
    store.dispatch(mutation("updateSettings", "fulfilled"));
    expect(store.getState().ui.updateFeedback).toMatchObject({ tone: "success", message: "Settings saved.", sequence: 1 });
    store.dispatch(mutation("updateSettings", "fulfilled"));
    expect(store.getState().ui.updateFeedback?.sequence).toBe(2);
    store.dispatch(mutation("updateHomePrivacy", "rejected"));
    expect(store.getState().ui.updateFeedback).toMatchObject({ tone: "error", message: "Could not update Home privacy. Try again." });
  });

  it("reports profile saves and ignores unrelated screens and intermediate Toli changes", () => {
    const store = setup("/profile");
    store.dispatch(mutation("selectToli", "fulfilled"));
    expect(store.getState().ui.updateFeedback).toBeNull();
    store.dispatch(mutation("updateMyProfile", "fulfilled"));
    expect(store.getState().ui.updateFeedback?.message).toBe("Profile updated.");
    vi.stubGlobal("window", { location: { pathname: "/onboarding" } });
    store.dispatch(mutation("updateSettings", "fulfilled"));
    expect(store.getState().ui.updateFeedback?.sequence).toBe(1);
  });
});
