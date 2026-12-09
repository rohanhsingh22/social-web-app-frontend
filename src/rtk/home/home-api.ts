import { skipToken } from "@reduxjs/toolkit/query";
import { baseApi } from "@/rtk/base-api";
import {
  normalizeHomeConnections,
  normalizeCharacterConfig,
  normalizeHomeInvitation,
  normalizeHomeJoinRequest,
  normalizeHomeState,
  normalizeHomeVoiceToken,
  normalizeLeaveHomeResult,
} from "@/lib/normalizers";
import type {
  CharacterConfig,
  HomeClientEvent,
  HomeConnection,
  HomeInvitation,
  HomeJoinRequest,
  HomeMemberCharacter,
  HomePrivacy,
  HomeState,
  HomeVoiceToken,
  LeaveHomeResult,
  ProfilePicture,
  ToliRef,
} from "@/types/domain";

type HomeVisit = {
  publicUserId: string;
  displayName: string;
  bio: string | null;
  ageGroup: string | null;
  region: string | null;
  primaryLanguage: string | null;
  toli: ToliRef | null;
  profilePicture: ProfilePicture;
  characterVisible: boolean;
  character: HomeMemberCharacter | null;
  characterConfig: CharacterConfig | null;
  statusText: string | null;
  statusExpiresAt: string | null;
  appreciationPoints?: number | null;
  thoughts: { id: string; body: string; likeCount: number; pinned: boolean }[];
};

export type HomeChatMessage = {
  reaction?: import("@/types/domain").ChatReaction;
  voiceAudio?: string;
  id: string;
  body: string;
  createdAt: string;
  sender: { id: string; publicUserId: string; displayName: string; profilePicture?: ProfilePicture };
};

type HomeChatPage = { messages: HomeChatMessage[]; nextCursor: string | null; visibilityKey: string };

export type InviteToHomeInput = {
  inviteeId: string;
  channelId?: string;
  channelMessageId?: string;
};

export type RequestHomeJoinInput = {
  targetMemberId: string;
  channelId?: string;
  channelMessageId?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unwrap(value: unknown, key: string): unknown {
  if (isRecord(value) && key in value) {
    return value[key];
  }

  return value;
}

function normalizeHomePrivacy(response: unknown): HomePrivacy {
  const data = unwrap(response, "data");
  return {
    hideHomeOnline: isRecord(data) && data.hideHomeOnline === true,
    allowHomeInvites: !isRecord(data) || data.allowHomeInvites !== false,
    homeInvitesConnectionsOnly: isRecord(data) && data.homeInvitesConnectionsOnly === true,
  };
}

export const homeApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    homeVisit: builder.query<HomeVisit, string>({
      query: (publicUserId) => ({
        url: "/home/visits/" + encodeURIComponent(publicUserId),
        cache: "no-store",
      }),
      transformResponse: ({ data }: { data: Omit<HomeVisit, "characterConfig"> & { characterConfig: unknown } }) => ({
        ...data,
        characterConfig: data.characterConfig ? normalizeCharacterConfig(data.characterConfig) : null,
      }),
      keepUnusedDataFor: 0,
      providesTags: ["Blocks", "Connections", "Profile", "Settings", "Characters", "Thoughts", "Thought", "GiftProfile"],
    }),
    homeState: builder.query<HomeState | null, void>({
      query: () => "/home",
      transformResponse: (response: unknown) => normalizeHomeState(response),
      providesTags: ["Home"],
    }),
    homeChat: builder.infiniteQuery<HomeChatPage, { homeId: string; userId: string }, string | null>({
      infiniteQueryOptions: {
        initialPageParam: null,
        getNextPageParam: (page) => page.nextCursor ?? undefined,
      },
      query: ({ queryArg: { homeId }, pageParam }) => ({
        url: "/home/" + encodeURIComponent(homeId) + "/chat",
        params: pageParam ? { cursor: pageParam } : undefined,
        cache: "no-store",
      }),
      transformResponse: (response: { data: HomeChatPage }) => response.data,
      providesTags: (_data, _error, { homeId }) => [{ type: "HomeChat", id: homeId }, "Home", "Blocks"],
      keepUnusedDataFor: 0,
    }),
    sendHomeChatMessage: builder.mutation<HomeChatMessage, { homeId: string; body?: string; voiceAudio?: string; clientId: string }>({
      query: ({ homeId, ...body }) => ({
        url: "/home/" + encodeURIComponent(homeId) + "/chat", method: "POST", body,
      }),
      transformResponse: (response: { data: { message: HomeChatMessage } }) => response.data.message,
      invalidatesTags: (message, _error, { homeId }) => message ? [{ type: "HomeChat", id: homeId }] : [],
    }),
    homeConnections: builder.query<HomeConnection[], void>({
      query: () => ({ url: "/home/connections", cache: "no-store" }),
      transformResponse: (response: unknown) =>
        normalizeHomeConnections(response),
      providesTags: ["HomeConnections"],
    }),
    homePrivacy: builder.query<HomePrivacy, void>({
      query: () => "/home/privacy",
      transformResponse: normalizeHomePrivacy,
      providesTags: ["HomePrivacy"],
    }),
    updateHomePrivacy: builder.mutation<HomePrivacy, Partial<HomePrivacy>>({
      query: (body) => ({ url: "/home/privacy", method: "PATCH", body }),
      transformResponse: normalizeHomePrivacy,
      invalidatesTags: ["HomePrivacy", "HomeConnections", "HomeOffers"],
    }),
    homeOffers: builder.query<
      {
        invitations: HomeInvitation[];
        joinRequests: HomeJoinRequest[];
      },
      void
    >({
      query: () => "/home/offers",
      transformResponse: (response: unknown) => {
        const data = unwrap(response, "data");
        const invitations = unwrap(data, "invitations");
        const joinRequests = unwrap(data, "joinRequests");
        return {
          invitations: Array.isArray(invitations)
            ? invitations.map(normalizeHomeInvitation)
            : [],
          joinRequests: Array.isArray(joinRequests)
            ? joinRequests.map(normalizeHomeJoinRequest)
            : [],
        };
      },
      providesTags: ["HomeOffers"],
    }),
    inviteToHome: builder.mutation<HomeInvitation, InviteToHomeInput>({
      query: (input) => ({
        url: "/home/invitations",
        method: "POST",
        body: input,
      }),
      transformResponse: (response: unknown) =>
        normalizeHomeInvitation(response),
      invalidatesTags: ["Home", "HomeConnections"],
    }),
    acceptHomeInvitation: builder.mutation<HomeState | null, string>({
      query: (id) => ({
        url: `/home/invitations/${id}/accept`,
        method: "POST",
      }),
      // The accept response carries the raw Home; the normalizer falls back
      // to safe defaults and tag invalidation refetches the rich state.
      transformResponse: (response: unknown) =>
        normalizeHomeState(unwrap(response, "home")),
      invalidatesTags: ["Home", "HomeConnections", "HomeOffers"],
    }),
    rejectHomeInvitation: builder.mutation<HomeInvitation, string>({
      query: (id) => ({
        url: `/home/invitations/${id}/reject`,
        method: "POST",
      }),
      transformResponse: (response: unknown) =>
        normalizeHomeInvitation(response),
      invalidatesTags: ["Home", "HomeConnections", "HomeOffers"],
    }),
    requestHomeJoin: builder.mutation<HomeJoinRequest, RequestHomeJoinInput>({
      query: (input) => ({
        url: "/home/join-requests",
        method: "POST",
        body: input,
      }),
      transformResponse: (response: unknown) =>
        normalizeHomeJoinRequest(response),
      invalidatesTags: ["Home", "HomeConnections"],
    }),
    acceptHomeJoinRequest: builder.mutation<HomeState | null, string>({
      query: (id) => ({
        url: `/home/join-requests/${id}/accept`,
        method: "POST",
      }),
      transformResponse: (response: unknown) =>
        normalizeHomeState(unwrap(response, "home")),
      invalidatesTags: ["Home", "HomeConnections", "HomeOffers"],
    }),
    rejectHomeJoinRequest: builder.mutation<HomeJoinRequest, string>({
      query: (id) => ({
        url: `/home/join-requests/${id}/reject`,
        method: "POST",
      }),
      transformResponse: (response: unknown) =>
        normalizeHomeJoinRequest(response),
      invalidatesTags: ["Home", "HomeConnections", "HomeOffers"],
    }),
    leaveHome: builder.mutation<LeaveHomeResult, void>({
      query: () => ({
        url: "/home/leave",
        method: "POST",
      }),
      transformResponse: (response: unknown) =>
        normalizeLeaveHomeResult(response),
      invalidatesTags: ["Home", "HomeConnections"],
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        const result = await queryFulfilled.catch(() => undefined);
        const removedUserIds = result?.data.removedUserIds;
        if (!removedUserIds?.length) return;

        // A closed room already confirms these members are out. Apply that
        // now while the connections refetch restores their current actions.
        dispatch(
          homeApi.util.updateQueryData("homeConnections", undefined, (connections) => {
            for (const connection of connections) {
              if (removedUserIds.includes(connection.userId)) {
                connection.homeState = "AVAILABLE";
                connection.homeMemberCount = null;
              }
            }
          }),
        );
      },
    }),
    removeHomeMember: builder.mutation<LeaveHomeResult, string>({
      query: (userId) => ({
        url: `/home/members/${userId}`,
        method: "DELETE",
      }),
      transformResponse: (response: unknown) =>
        normalizeLeaveHomeResult(response),
      invalidatesTags: ["Home", "HomeConnections"],
    }),
    homeVoiceToken: builder.mutation<HomeVoiceToken, void>({
      query: () => ({
        url: "/home/voice/token",
        method: "POST",
      }),
      transformResponse: (response: unknown) =>
        normalizeHomeVoiceToken(response),
    }),
    recordHomeEvent: builder.mutation<void, HomeClientEvent>({
      query: (event) => ({
        url: "/home/events",
        method: "POST",
        body: { event },
      }),
    }),
  }),
});

export const {
  useHomeVisitQuery,
  useHomeChatInfiniteQuery,
  useSendHomeChatMessageMutation,
  useHomeStateQuery,
  useHomeConnectionsQuery,
  useHomePrivacyQuery,
  useLazyHomePrivacyQuery,
  useUpdateHomePrivacyMutation,
  useHomeOffersQuery,
  useInviteToHomeMutation,
  useAcceptHomeInvitationMutation,
  useRejectHomeInvitationMutation,
  useRequestHomeJoinMutation,
  useAcceptHomeJoinRequestMutation,
  useRejectHomeJoinRequestMutation,
  useLeaveHomeMutation,
  useRemoveHomeMemberMutation,
  useHomeVoiceTokenMutation,
  useRecordHomeEventMutation,
} = homeApi;

// Home pushes arrive over the /home socket, but polling stays as the
// fallback for dropped sockets (same pattern as connections lists).
const LIVE_QUERY_OPTIONS = {
  pollingInterval: 10_000,
  refetchOnMountOrArgChange: true,
} as const;

export function useHomeState(enabled: boolean) {
  return useHomeStateQuery(enabled ? undefined : skipToken, LIVE_QUERY_OPTIONS);
}

export function useHomeConnections(enabled: boolean) {
  return useHomeConnectionsQuery(
    enabled ? undefined : skipToken,
    LIVE_QUERY_OPTIONS,
  );
}
