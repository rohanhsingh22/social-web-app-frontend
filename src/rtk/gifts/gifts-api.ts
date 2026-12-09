import { baseApi } from "@/rtk/base-api";

export type GiftContext =
  | { source: "profile"; sourceId?: never }
  | { source: "channel" | "dm" | "home"; sourceId: string };
export type GiftTarget = GiftContext & { recipientPublicId: string };
type GiftTotals = { count: number; points: number };
type GiftOption = {
  key: string;
  label: string;
  icon: string;
  cost: number;
  points: number;
};
type GiftDashboard = {
  balance: number;
  catalog: GiftOption[];
  totals: GiftTotals;
  showGiftTotals: boolean;
  activity: {
    days: number;
    requiredDays: number;
    reward: number;
    periodEnd: string;
    claimed: boolean;
  };
};
type GiftProfile = { canSend: boolean; totals: GiftTotals | null };
type GiftResult = { giftId: string; balance: number; alreadySent: boolean };

function unwrap<T>(response: { data: T }) {
  return response.data;
}

const giftsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    giftDashboard: builder.query<GiftDashboard, void>({
      query: () => "/gifts/me",
      transformResponse: unwrap<GiftDashboard>,
      providesTags: ["GiftWallet"],
    }),
    giftProfile: builder.query<GiftProfile, string>({
      query: (publicId) => "/gifts/profiles/" + encodeURIComponent(publicId),
      transformResponse: unwrap<GiftProfile>,
      providesTags: ["GiftProfile"],
    }),
    claimGiftCoins: builder.mutation<{ balance: number }, void>({
      query: () => ({ url: "/gifts/weekly-claim", method: "POST" }),
      transformResponse: unwrap<{ balance: number }>,
      invalidatesTags: (_result, error) =>
        error ? [] : ["GiftWallet", "Characters"],
    }),
    setGiftPrivacy: builder.mutation<{ showGiftTotals: boolean }, boolean>({
      query: (showGiftTotals) => ({
        url: "/gifts/privacy",
        method: "PATCH",
        body: { showGiftTotals },
      }),
      transformResponse: unwrap<{ showGiftTotals: boolean }>,
      invalidatesTags: (_result, error) =>
        error ? [] : ["GiftWallet", "GiftProfile", "Settings"],
    }),
    sendGift: builder.mutation<
      GiftResult,
      GiftTarget & { requestId: string; giftKey: string }
    >({
      query: (body) => ({ url: "/gifts", method: "POST", body }),
      transformResponse: unwrap<GiftResult>,
      invalidatesTags: (_result, error, arg) =>
        error
          ? []
          : [
              "GiftWallet",
              "GiftProfile",
              "Characters",
              ...(arg.source === "dm"
                ? (["DmMessages", "DmConversations"] as const)
                : []),
            ],
    }),
  }),
});

export const {
  useGiftDashboardQuery,
  useGiftProfileQuery,
  useClaimGiftCoinsMutation,
  useSetGiftPrivacyMutation,
  useSendGiftMutation,
} = giftsApi;
