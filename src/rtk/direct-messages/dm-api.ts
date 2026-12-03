import { skipToken } from "@reduxjs/toolkit/query";
import { baseApi } from "@/rtk/base-api";
import {
  normalizeDmConversations,
  normalizeDmMessagePage,
  normalizeDirectMessage,
} from "@/lib/normalizers";
import type {
  DmConversation,
  DmMessagePage,
  DmRecipientPresence,
  DirectMessage,
} from "@/types/domain";

export const dmApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    dmConversations: builder.query<DmConversation[], string>({
      query: () => ({ url: "/dm/conversations", cache: "no-store" }),
      transformResponse: (response: unknown, _meta, userId) =>
        normalizeDmConversations(response, userId),
      providesTags: ["DmConversations"],
    }),
    dmRecipientPresence: builder.query<
      DmRecipientPresence | null,
      { conversationId: string; userId: string }
    >({
      query: ({ conversationId }) => ({
        url: `/dm/conversations/${conversationId}/presence`,
        cache: "no-store",
      }),
      transformResponse: (response: {
        data?: { online?: unknown; offlineForSeconds?: unknown };
      }) => {
        const online = response?.data?.online;
        if (typeof online !== "boolean") return null;
        const seconds = response.data?.offlineForSeconds;
        return {
          online,
          offlineForSeconds:
            !online &&
            typeof seconds === "number" &&
            Number.isFinite(seconds) &&
            seconds >= 0
              ? seconds
              : null,
        };
      },
      providesTags: ["DmPresence"],
    }),
    dmMessages: builder.query<
      DmMessagePage,
      { conversationId: string; userId: string; cursor?: string | null }
    >({
      query: ({ conversationId, cursor }) => {
        const params = new URLSearchParams();
        if (cursor) {
          params.set("cursor", cursor);
        }
        const qs = params.toString();
        return `/dm/conversations/${conversationId}/messages${qs ? `?${qs}` : ""}`;
      },
      transformResponse: (response: unknown, _meta, arg) =>
        normalizeDmMessagePage(response, arg.userId),
      providesTags: (_result, _error, arg) => [
        { type: "DmMessages", id: arg.conversationId },
      ],
    }),
  }),
});

export const {
  useDmConversationsQuery,
  useDmRecipientPresenceQuery,
  useDmMessagesQuery,
  useLazyDmMessagesQuery,
} = dmApi;

export function useDmConversations(userId: string | null) {
  return useDmConversationsQuery(userId ? userId : skipToken, {
    pollingInterval: 10_000,
    refetchOnMountOrArgChange: true,
  });
}

export function useDmRecipientPresence(
  conversationId: string,
  userId: string | null,
) {
  return useDmRecipientPresenceQuery(
    conversationId && userId ? { conversationId, userId } : skipToken,
    { pollingInterval: 10_000, refetchOnMountOrArgChange: true },
  );
}

export function useDmMessages(
  conversationId: string,
  userId: string | null,
) {
  return useDmMessagesQuery(
    conversationId && userId
      ? { conversationId, userId }
      : skipToken,
    // Same stale-cache reason as useChannelMessages: refetch latest page on
    // mount / conversation switch so new DMs appear after navigating back.
    { refetchOnMountOrArgChange: true },
  );
}

export function normalizeDmMessageForSocket(value: unknown): DirectMessage {
  return normalizeDirectMessage(value);
}
