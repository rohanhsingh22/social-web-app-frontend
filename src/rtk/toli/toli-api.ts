import { skipToken } from "@reduxjs/toolkit/query";
import { baseApi } from "@/rtk/base-api";
import {
  normalizeChannel,
  normalizeChannelHomeStatus,
  normalizeChannelMessagePage,
  normalizeProfile,
  normalizeToli,
  normalizeTolis,
  normalizeUser,
} from "@/lib/normalizers";
import type {
  Channel,
  ChannelHomeStatus,
  ChannelMessagePage,
  Profile,
  Toli,
  UserSummary,
} from "@/types/domain";

export type SelectToliInput = {
  toliId: string | null;
};

type ToliMember = UserSummary & ChannelHomeStatus & { isSelf: boolean };

type ToliMemberPage = {
  members: ToliMember[];
  nextCursor: string | null;
  totalCount: number | null;
};

export type ToliMembersScope = { userId: string; channelId: string };

// The backend wraps payloads as `{ data: { channel } }`. Unwrap recursively
// (same as channels-api): a single-level unwrap leaves `{ channel }`, which
// normalizeChannel turns into `id: "unknown"` → null, hiding the room forever.
function unwrapToliChannelResponse(response: unknown): unknown {
  if (
    typeof response !== "object" ||
    response === null ||
    Array.isArray(response)
  ) {
    return response;
  }

  if ("channel" in response) {
    return response.channel;
  }

  if ("data" in response) {
    return unwrapToliChannelResponse(response.data);
  }

  return response;
}

export const toliApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    tolis: builder.query<Toli[], void>({
      query: () => "/tolis",
      transformResponse: (response: unknown) => normalizeTolis(response),
      providesTags: ["Tolis"],
    }),
    toli: builder.query<Toli | null, string>({
      query: (idOrName) => `/tolis/${idOrName}`,
      transformResponse: (response: unknown) => {
        const toli = normalizeToli(response);
        return toli.id === "unknown" ? null : toli;
      },
      providesTags: (_result, _error, idOrName) => [
        { type: "Tolis", id: idOrName },
      ],
    }),
    selectToli: builder.mutation<Profile, SelectToliInput>({
      query: (input) => ({
        url: "/profiles/me/toli",
        method: "PUT",
        body: input,
      }),
      transformResponse: (response: unknown) => normalizeProfile(response),
      invalidatesTags: [
        "AuthSession",
        "Profile",
        "ToliChannel",
        "ToliMessages",
      ],
    }),
    myToliChannel: builder.query<Channel | null, void>({
      query: () => "/channels/toli/mine",
      transformResponse: (response: unknown) => {
        const payload = unwrapToliChannelResponse(response);
        if (payload === null || payload === undefined) {
          return null;
        }
        const channel = normalizeChannel(payload);
        return channel.id === "unknown" ? null : channel;
      },
      providesTags: ["ToliChannel"],
    }),
    myToliChannelMessages: builder.query<
      ChannelMessagePage,
      ToliMembersScope & { cursor?: string | null }
    >({
      query: ({ channelId, cursor }) => {
        const params = new URLSearchParams({ limit: "50", channelId });
        if (cursor) {
          params.set("cursor", cursor);
        }
        return `/channels/toli/mine/messages?${params.toString()}`;
      },
      transformResponse: (response: unknown) =>
        normalizeChannelMessagePage(response),
      providesTags: ["ToliMessages"],
    }),
    myToliMembers: builder.infiniteQuery<
      ToliMemberPage,
      ToliMembersScope,
      string | null
    >({
      query: ({ queryArg, pageParam }) => ({
        url: "/channels/toli/mine/members",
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
      providesTags: ["ToliChannel"],
      keepUnusedDataFor: 0,
    }),
  }),
});

export const {
  useTolisQuery,
  useToliQuery,
  useSelectToliMutation,
  useMyToliChannelQuery,
  useLazyMyToliChannelMessagesQuery,
  useMyToliChannelMessagesQuery,
  useMyToliMembersInfiniteQuery,
} = toliApi;

export function useTolis() {
  return useTolisQuery();
}

export function useMyToliChannel(enabled: boolean) {
  return useMyToliChannelQuery(enabled ? undefined : skipToken);
}

export function useMyToliMembers(scope: ToliMembersScope | null) {
  return useMyToliMembersInfiniteQuery(scope ?? skipToken, {
    pollingInterval: 15_000,
    refetchOnMountOrArgChange: true,
  });
}

export function useMyToliChannelMessages(
  cursor: string | null | undefined,
  scope: ToliMembersScope | null,
) {
  return useMyToliChannelMessagesQuery(
    scope ? { ...scope, cursor: cursor ?? null } : skipToken,
    // Same stale-cache reason as useChannelMessages: refetch latest page on
    // mount so returning to the Toli room shows new messages.
    { refetchOnMountOrArgChange: true, pollingInterval: 10_000 },
  );
}
