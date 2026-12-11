import { skipToken } from "@reduxjs/toolkit/query";
import { baseApi } from "@/rtk/base-api";
import { normalizeDisplayNameAvailability, normalizeProfile, normalizeProfilePictureState, normalizeThought } from "@/lib/normalizers";
import type { Profile, ProfilePictureState, Thought } from "@/types/domain";

export type DisplayNameAvailability = {
  available: boolean;
  displayName: string;
};

export type ProfileUpdateInput = {
  statusText?: string;
  statusDurationMinutes?: 60 | 240 | 1440;
  pinnedThoughtId?: string | null;
  username?: string;
  displayName?: string;
  bio?: string;
  dob?: string;
  region?: string;
  country?: string;
  state?: string;
  city?: string;
  gender?: string;
  characterConfig?: {
    gender?: "male" | "female";
    skinColor?: string;
    hairColor?: string;
    outfitColor?: string;
  };
  primaryLanguage?: string;
};

export type ProfilePictureInput = {
  type: "provider" | "toli";
  avatarKey?: string;
};

export type ProfileVisitor = {
  publicUserId: string;
  displayName: string;
  avatarUrl?: string | null;
  profilePicture?: { type: "provider" | "toli"; avatarUrl: string | null; toliAvatarKey: string | null };
  visitedAt: string;
};

export const profileApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    profileMessageLikes: builder.query<{ totalLikes: number | null }, string>({
      query: (id) => ({ url: id === "me" ? "/profiles/me/likes" : `/profiles/${encodeURIComponent(id)}/likes`, cache: "no-store" }),
      transformResponse: (response: { data: { totalLikes: number | null } }) => response.data,
      providesTags: ["Profile", "Settings"],
      keepUnusedDataFor: 0,
    }),
    pinnedThought: builder.query<Thought | null, string>({
      query: (id) => ({ url: "/thoughts/pinned/" + encodeURIComponent(id), cache: "no-store" }),
      transformResponse: (response: { data: { thought: unknown } }) =>
        response.data.thought ? normalizeThought(response.data.thought) : null,
      providesTags: (thought) => ["Profile", "Thoughts", ...(thought ? [{ type: "Thought" as const, id: thought.id }] : [])],
      keepUnusedDataFor: 0,
    }),
    profilePreview: builder.query<Profile, void>({
      query: () => "/profiles/me/preview",
      keepUnusedDataFor: 0,
      transformResponse: normalizeProfile,
    }),
    profileVisitors: builder.query<ProfileVisitor[], void>({
      query: () => "/profiles/me/visitors",
      keepUnusedDataFor: 0,
      transformResponse: (response: { data: { visitors: ProfileVisitor[] } }) =>
        response.data.visitors,
    }),
    myProfile: builder.query<Profile, void>({
      query: () => "/profiles/me",
      transformResponse: (response: unknown) => normalizeProfile(response),
      providesTags: ["Profile"],
    }),
    publicProfile: builder.query<Profile, string>({
      query: (publicUserId) => `/profiles/${publicUserId}`,
      keepUnusedDataFor: 0,
      transformResponse: (response: unknown) => normalizeProfile(response),
      providesTags: (_result, _error, publicUserId) => [
        { type: "Profile", id: publicUserId },
      ],
    }),
    updateMyProfile: builder.mutation<Profile, ProfileUpdateInput>({
      query: (input) => ({
        url: "/profiles/me",
        method: "PATCH",
        body: input,
      }),
      transformResponse: (response: unknown) => normalizeProfile(response),
      invalidatesTags: ["AuthSession", "Profile", "GiftWallet", "Characters", { type: "Channel", id: "MY_CITY" }, { type: "Channel", id: "MY_AGE_GROUP" }],
    }),
    displayNameAvailability: builder.query<DisplayNameAvailability, string>({
      query: (displayName) =>
        `/profiles/check-display-name?displayName=${encodeURIComponent(displayName)}`,
      transformResponse: (response: unknown) =>
        normalizeDisplayNameAvailability(response),
    }),
    myProfilePicture: builder.query<ProfilePictureState, void>({
      query: () => "/profiles/me/picture",
      transformResponse: (response: unknown) =>
        normalizeProfilePictureState(response),
      providesTags: ["Profile"],
    }),
    updateProfilePicture: builder.mutation<ProfilePictureState, ProfilePictureInput>({
      query: (input) => ({
        url: "/profiles/me/picture",
        method: "PUT",
        body: input,
      }),
      transformResponse: (response: unknown) =>
        normalizeProfilePictureState(response),
      invalidatesTags: ["AuthSession", "Profile"],
    }),
  }),
});

export const {
  useProfileMessageLikesQuery,
  usePinnedThoughtQuery,
  useProfilePreviewQuery,
  useProfileVisitorsQuery,
  useMyProfileQuery,
  useLazyMyProfileQuery,
  usePublicProfileQuery,
  useUpdateMyProfileMutation,
  useLazyDisplayNameAvailabilityQuery,
  useMyProfilePictureQuery,
  useUpdateProfilePictureMutation,
} = profileApi;

export function useMyProfile(enabled: boolean) {
  return useMyProfileQuery(enabled ? undefined : skipToken);
}

export function usePublicProfile(publicUserId: string, enabled: boolean) {
  return usePublicProfileQuery(enabled && publicUserId ? publicUserId : skipToken, {
    refetchOnMountOrArgChange: true,
  });
}

export function useUpdateMyProfile() {
  const [updateMyProfile, state] = useUpdateMyProfileMutation();

  return {
    ...state,
    isPending: state.isLoading,
    mutateAsync: (input: ProfileUpdateInput) => updateMyProfile(input).unwrap(),
  };
}
