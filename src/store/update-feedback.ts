import { createListenerMiddleware, isFulfilled, isRejected } from "@reduxjs/toolkit";
import { showUpdateFeedback } from "./ui-slice";

// Only mutations initiated from settings/profile are included. Toli and photo
// selection are a multi-step operation and report their outcome at the caller.
const labels: Record<string, { success: string; error: string }> = {
  updateSettings: { success: "Settings saved.", error: "Could not save your settings. Try again." },
  updateHomePrivacy: { success: "Home privacy updated.", error: "Could not update Home privacy. Try again." },
  setGiftPrivacy: { success: "Gift visibility updated.", error: "Could not update gift visibility. Try again." },
  saveCharacter: { success: "Character settings saved.", error: "Could not save character settings. Try again." },
  unlockCharacter: { success: "Character unlocked.", error: "Could not unlock this character. Try again." },
  updateMyProfile: { success: "Profile updated.", error: "Could not save your profile. Check your details and try again." },
  unblockUser: { success: "User unblocked.", error: "Could not unblock this user. Try again." },
  blockUser: { success: "User blocked.", error: "Could not block this user. Try again." },
  createConnectionRequest: { success: "Connection request sent.", error: "Could not send the connection request." },
  acceptRequest: { success: "Connection request accepted.", error: "Could not accept the connection request." },
  rejectRequest: { success: "Connection request declined.", error: "Could not decline the connection request." },
  cancelRequest: { success: "Connection request cancelled.", error: "Could not cancel the connection request." },
  removeConnection: { success: "Connection removed.", error: "Could not remove the connection." },
  revokeSession: { success: "Device signed out.", error: "Could not sign out that device. Try again." },
};

export const updateFeedbackListener = createListenerMiddleware();
updateFeedbackListener.startListening({
  matcher: (action): action is { type: string; meta: { arg: { endpointName?: string; type?: string }; aborted?: boolean }; error?: unknown } => {
    if (!(isFulfilled(action) || isRejected(action))) return false;
    const meta = action.meta as { arg?: { endpointName?: string; type?: string }; aborted?: boolean };
    return meta.arg?.type === "mutation" && !meta.aborted && Boolean(meta.arg.endpointName && labels[meta.arg.endpointName]);
  },
  effect: (action, api) => {
    if (typeof window === "undefined" || !/^\/(settings|profile)(?:\/|$)/.test(window.location.pathname)) return;
    const label = labels[action.meta.arg.endpointName!];
    const failed = isRejected(action);
    api.dispatch(showUpdateFeedback({ message: failed ? label.error : label.success, tone: failed ? "error" : "success" }));
  },
});
