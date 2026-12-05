import { skipToken } from "@reduxjs/toolkit/query";
import { baseApi } from "@/rtk/base-api";
import {
  normalizeChannel,
  normalizeChannelHomeStatus,
  normalizeChannelMessagePage,
  normalizeChannels,
} from "@/lib/normalizers";
import type { Channel, ChannelHomeStatus, ChannelMessagePage } from "@/types/domain";

export type ChannelMessagesQueryArgs = {
  slug: string;
  cursor?: string | null;
  viewerId?: string;
};

function unwrapChannelResponse(response: unknown): unknown {
  if (typeof response !== "object" || response === null || Array.isArray(response)) {
    return response;
  }

  if ("channel" in response) {
    return response.channel;
  }

  if ("data" in response) {
    return unwrapChannelResponse(response.data);
  }

  return response;
}

function normalizeOptionalChannel(response: unknown): Channel | null {
  const payload = unwrapChannelResponse(response);

  if (payload === null || payload === undefined) {
    return null;
  }

  const channel = normalizeChannel(payload);

  return channel.id === "unknown" && channel.slug === "unknown" ? null : channel;
}

export const channelsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    channels: builder.query<Channel[], void>({
      query: () => "/channels",
      transformResponse: (response: unknown) => normalizeChannels(response),
      providesTags: ["Channels"],
    }),
    myAgeChannel: builder.query<Channel | null, string>({
      query: () => ({ url: "/channels/age/mine", cache: "no-store" }),
      transformResponse: normalizeOptionalChannel,
      providesTags: [{ type: "Channel", id: "MY_AGE_GROUP" }],
      keepUnusedDataFor: 0,
    }),
    myCityChannel: builder.query<Channel | null, string>({
      query: () => ({ url: "/channels/city/mine", cache: "no-store" }),
      transformResponse: (response: unknown): Channel | null => {
        const channel = normalizeOptionalChannel(response);
        return channel ? { ...channel, type: "city" } : null;
      },
      providesTags: [{ type: "Channel", id: "MY_CITY" }],
      keepUnusedDataFor: 0,
    }),
    defaultChannel: builder.query<Channel | null, void>({
      query: () => "/channels/default",
      transformResponse: (response: unknown) => normalizeOptionalChannel(response),
      providesTags: ["Channel"],
    }),
    channel: builder.query<Channel | null, string>({
      query: (slug) => `/channels/${slug}`,
      transformResponse: (response: unknown) => normalizeOptionalChannel(response),
      providesTags: (_result, _error, slug) => [{ type: "Channel", id: slug }],
    }),
    channelMessages: builder.query<ChannelMessagePage, ChannelMessagesQueryArgs>({
      query: ({ slug, cursor }) => {
        const params = new URLSearchParams({ limit: "50" });
        if (cursor) {
          params.set("cursor", cursor);
        }
        return {
          url: `/channels/${slug}/messages?${params.toString()}`,
          cache: "no-store",
        };
      },
      transformResponse: (response: unknown) => normalizeChannelMessagePage(response),
      providesTags: (_result, _error, { slug }) => [
        { type: "ChannelMessages", id: slug },
      ],
    }),
    channelMessageSenderPresence: builder.query<ChannelHomeStatus, { messageId: string; viewerId: string }>({
      query: ({ messageId }) => ({
        url: `/channels/messages/${encodeURIComponent(messageId)}/sender-presence`,
        cache: "no-store",
      }),
      transformResponse: (response: { data?: unknown }) =>
        normalizeChannelHomeStatus(response?.data),
      keepUnusedDataFor: 0,
    }),
  }),
});

export const {
  useChannelMessageSenderPresenceQuery,
  useChannelMessagesQuery,
  useChannelQuery,
  useChannelsQuery,
  useDefaultChannelQuery,
  useLazyChannelMessagesQuery,
  useMyAgeChannelQuery,
  useMyCityChannelQuery,
} = channelsApi;

export function useMyAgeChannel(userId?: string) {
  return useMyAgeChannelQuery(userId ?? skipToken, { refetchOnMountOrArgChange: true });
}

export function useMyCityChannel(userId?: string) {
  return useMyCityChannelQuery(userId ?? skipToken, { refetchOnMountOrArgChange: true });
}

export function useChannels() {
  return useChannelsQuery();
}

export function useDefaultChannel() {
  return useDefaultChannelQuery();
}

export function useChannel(slug?: string) {
  return useChannelQuery(slug ?? skipToken);
}

export function useChannelMessages(
  slug?: string,
  cursor?: string | null,
  viewerId?: string,
) {
  return useChannelMessagesQuery(
    slug ? { slug, cursor: cursor ?? null, viewerId } : skipToken,
    // Always refetch the latest page on mount / channel switch. Without
    // this, RTK Query serves the cached first page (newest 50 at fetch time)
    // for `keepUnusedDataFor`, while live socket messages live only in
    // ephemeral component state that is discarded on switch — so returning
    // to a channel showed the old 50 without new messages.
    { refetchOnMountOrArgChange: true, pollingInterval: viewerId ? 10_000 : 0 },
  );
}
