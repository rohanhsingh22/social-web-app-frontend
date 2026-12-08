import { skipToken } from "@reduxjs/toolkit/query";
import { baseApi } from "@/rtk/base-api";
import {
  normalizeChannel,
  normalizeChannelHomeStatus,
  normalizeChannelMessagePage,
  normalizeChannels,
  normalizeUser,
} from "@/lib/normalizers";
import type { Channel, ChannelHomeStatus, ChannelMessagePage, ChannelReaction, UserSummary } from "@/types/domain";

type ChannelMember = UserSummary & ChannelHomeStatus & { isSelf: boolean };

type ChannelMemberPage = {
  members: ChannelMember[];
  nextCursor: string | null;
  totalCount: number | null;
};

type ChannelMembersScope = { userId: string; channelId: string; kind: "toli" | "membership" };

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
    channelReactions: builder.query<
      Record<string, ChannelReaction[]>,
      { channelId: string; messageIds: string[]; viewerId?: string }
    >({
      query: ({ channelId, messageIds }) => ({
        url: `/channels/${encodeURIComponent(channelId)}/reactions/summary`,
        method: "POST",
        body: { messageIds },
        cache: "no-store",
      }),
      transformResponse: (response: { data: Record<string, ChannelReaction[]> }) => response.data,
      providesTags: (_result, _error, { channelId }) => [{ type: "ChannelReactions", id: channelId }],
      keepUnusedDataFor: 0,
    }),
    channelMembers: builder.infiniteQuery<
      ChannelMemberPage,
      ChannelMembersScope,
      string | null
    >({
      query: ({ queryArg, pageParam }) => ({
        url: queryArg.kind === "toli"
          ? "/channels/toli/mine/members"
          : `/channels/membership/${encodeURIComponent(queryArg.channelId)}/members`,
        params: {
          channelId: queryArg.channelId,
          cursor: pageParam ?? undefined,
        },
      }),
      transformResponse: (
        response: {
          data?: {
            channelId?: unknown;
            members?: unknown;
            nextCursor?: unknown;
            totalCount?: unknown;
          };
        },
        _meta,
        { queryArg },
      ) => {
        const page = response?.data;
        if (page?.channelId !== queryArg.channelId) {
          return { members: [], nextCursor: null, totalCount: null };
        }
        return {
          members: Array.isArray(page.members)
            ? page.members.map((member: unknown) => {
                const record = member && typeof member === "object" ? member : {};
                return {
                  ...normalizeUser(member),
                  ...normalizeChannelHomeStatus(member),
                  isSelf: "isSelf" in record && record.isSelf === true,
                };
              })
            : [],
          nextCursor:
            typeof page.nextCursor === "string" ? page.nextCursor : null,
          totalCount:
            typeof page.totalCount === "number" &&
            Number.isSafeInteger(page.totalCount) &&
            page.totalCount >= 0
              ? page.totalCount
              : null,
        };
      },
      infiniteQueryOptions: {
        initialPageParam: null,
        getNextPageParam: (page) => page.nextCursor ?? undefined,
      },
      providesTags: (_result, _error, { kind }) =>
        kind === "toli" ? ["ToliChannel", "ChannelMembers"] : ["ChannelMembers"],
      keepUnusedDataFor: 0,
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
  useChannelMembersInfiniteQuery,
  useChannelReactionsQuery,
  useChannelQuery,
  useChannelsQuery,
  useDefaultChannelQuery,
  useLazyChannelMessagesQuery,
  useMyAgeChannelQuery,
  useMyCityChannelQuery,
} = channelsApi;

export function useChannelMembers(scope: ChannelMembersScope | null) {
  return useChannelMembersInfiniteQuery(scope ?? skipToken, {
    pollingInterval: 15_000,
    refetchOnMountOrArgChange: true,
  });
}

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
