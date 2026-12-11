import { baseApi } from "@/rtk/base-api";

export type ThemePreference = "light" | "dark" | "system";
export type HomeVisitAudience = "off" | "connections" | "signed_in";

export type ProfileVisibility = {
  avatar?: boolean;
  bio?: boolean;
  birthday?: boolean;
  age?: boolean;
  gender?: boolean;
  region?: boolean;
  country?: boolean;
  state?: boolean;
  city?: boolean;
  primaryLanguage?: boolean;
  status?: boolean;
  mutualConnections?: boolean;
  messageLikes?: boolean;
};

const privateByDefault = new Set<keyof ProfileVisibility>([
  "birthday",
  "age",
  "gender",
  "country",
  "state",
  "city",
  "mutualConnections",
  "messageLikes",
]);

export function isProfileFieldVisible(visibility: ProfileVisibility | undefined, field: keyof ProfileVisibility) {
  return visibility?.[field] ?? !privateByDefault.has(field);
}

export type NotificationPreferences = {
  directMessages?: boolean;
  connectionRequests?: boolean;
  homeInvites?: boolean;
  channelMentions?: boolean;
  quietStart?: string | null;
  quietEnd?: string | null;
  timeZone?: string;
  mutedChannelIds?: string[];
};

export type ExportKind = "thoughts" | "comments" | "channel-messages" | "direct-messages" | "home-messages";

export type UserSettings = {
  theme: ThemePreference;
  accentColor: string;
  profileVisibility: ProfileVisibility;
  shareProfileVisits: boolean;
  homeVisitAudience: HomeVisitAudience;
  showGiftTotals: boolean;
  notifications: NotificationPreferences;
  connectionRequests: "everyone" | "nobody";
  directMessages: "connections" | "nobody";
};

export type SettingsUpdateInput = {
  theme?: ThemePreference;
  accentColor?: string;
  profileVisibility?: Partial<ProfileVisibility>;
  shareProfileVisits?: boolean;
  homeVisitAudience?: HomeVisitAudience;
  notifications?: Omit<NotificationPreferences, "mutedChannelIds">;
  connectionRequests?: UserSettings["connectionRequests"];
  directMessages?: UserSettings["directMessages"];
};

function normalizeSettings(response: unknown): UserSettings {
  const data = (response as { data?: Record<string, unknown> })?.data ?? {};
  const settings = (data.settings ?? data) as Record<string, unknown>;

  return {
    theme: (settings.theme as ThemePreference) ?? "system",
    accentColor: (settings.accentColor as string) ?? "blue",
    profileVisibility: (settings.profileVisibility as ProfileVisibility) ?? {},
    shareProfileVisits: settings.shareProfileVisits === true,
    homeVisitAudience: settings.homeVisitAudience === "connections" || settings.homeVisitAudience === "signed_in"
      ? settings.homeVisitAudience
      : "off",
    showGiftTotals: settings.showGiftTotals === true,
    notifications: (settings.notifications as NotificationPreferences) ?? {},
    connectionRequests: settings.connectionRequests === "nobody" ? "nobody" : "everyone",
    directMessages: settings.directMessages === "nobody" ? "nobody" : "connections",
  };
}

export const settingsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    settings: builder.query<UserSettings, void>({
      query: () => "/settings",
      transformResponse: normalizeSettings,
      providesTags: ["Settings"],
    }),
    exportActivity: builder.query<{ items: unknown[]; nextCursor: string | null }, { kind: ExportKind; cursor?: string }>({
      query: ({ kind, cursor }) => ({ url: "/settings/export/" + kind, params: cursor ? { cursor } : undefined, cache: "no-store" }),
      transformResponse: (response: { data: { items: unknown[]; nextCursor: string | null } }) => response.data,
      keepUnusedDataFor: 0,
    }),
    setRoomMuted: builder.mutation<void, { channelId: string; muted: boolean }>({
      query: ({ channelId, muted }) => ({ url: "/settings/muted-rooms/" + channelId, method: muted ? "PUT" : "DELETE" }),
      invalidatesTags: ["Settings"],
    }),
    updateSettings: builder.mutation<UserSettings, SettingsUpdateInput>({
      query: (input) => ({
        url: "/settings",
        method: "PATCH",
        body: input,
      }),
      transformResponse: normalizeSettings,
      invalidatesTags: ["Settings"],
    }),
  }),
});

export const { useSettingsQuery, useLazySettingsQuery, useUpdateSettingsMutation, useSetRoomMutedMutation, useLazyExportActivityQuery } = settingsApi;
