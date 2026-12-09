import { useState } from "react";

const defaults = {
  sidebarExpanded: true,
  connectionsExpanded: true,
  privacyExpanded: false,
  desktopChatOpen: false,
  mobileChatOpen: false,
  chatMaximized: false,
};

type Preference = keyof typeof defaults;

export function useHomeSidebarPreference(userId: string, preference: Preference) {
  const key = `hirotoli-home-sidebar:${userId}:${preference}`;
  const [value, setValue] = useState(() => {
    try {
      const saved = window.localStorage.getItem(key);
      if (saved === "true" || saved === "false") return saved === "true";
    } catch {
      // The sidebar still works when browser storage is unavailable.
    }
    return defaults[preference];
  });

  function update(next: boolean) {
    setValue(next);
    try {
      window.localStorage.setItem(key, String(next));
    } catch {
      // Keep the current view in memory if the preference cannot be saved.
    }
  }

  return [value, update] as const;
}
