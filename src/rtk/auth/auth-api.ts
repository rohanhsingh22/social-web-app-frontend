import { baseApi } from "@/rtk/base-api";
import {
  getAccessToken,
  refreshSessionOnce,
  setAccessToken,
  type RefreshOutcome,
} from "@/lib/auth-token";
import { normalizeAuthSession } from "@/lib/normalizers";
import type { AuthSession } from "@/types/domain";
import { withAccountCookieLock, type BrowserSlot } from "@/lib/browser-account";

export type AccountSession = {
  id: string;
  userAgent: string | null;
  signInProvider: string | null;
  createdAt: string;
  expiresAt: string;
  current: boolean;
};

export type AuthProviderInfo = {
  id: string;
  displayName: string;
};

export type LinkedSignIn = {
  id: string;
  provider: string;
  providerEmail: string | null;
  providerDisplayName: string | null;
  isAdditional: boolean;
};

export type AlternateAccount = {
  slot: BrowserSlot;
  userId: string;
  displayName: string;
  publicUserId: string;
};

function toSessionResult(outcome: RefreshOutcome) {
  if (outcome.status === "ok") {
    return { data: normalizeAuthSession(outcome.body) };
  }

  if (outcome.status === "unauthorized") {
    return { data: null };
  }

  return {
    error: { status: "FETCH_ERROR" as const, error: "Session refresh failed" },
  };
}

export const authApi = baseApi.injectEndpoints({
  overrideExisting: true,
  endpoints: (builder) => ({
    authProviders: builder.query<AuthProviderInfo[], void>({
      query: () => "/auth/providers",
      transformResponse: (response: {
        data: { providers: AuthProviderInfo[] };
      }) => response.data.providers,
    }),
    browserAccounts: builder.query<AlternateAccount | null, void>({
      query: () => ({ url: "/auth/browser-accounts", cache: "no-store" }),
      transformResponse: (response: { data: { alternate: AlternateAccount | null } }) => response.data.alternate,
      keepUnusedDataFor: 0,
    }),
    otherBrowserSession: builder.query<AlternateAccount | null, void>({
      query: () => ({ url: "/auth/other-browser-session", cache: "no-store" }),
      transformResponse: (response: { data: { alternate: AlternateAccount | null } }) => response.data.alternate,
      keepUnusedDataFor: 0,
    }),
    linkedSignIns: builder.query<LinkedSignIn[], void>({
      query: () => ({ url: "/auth/linked-sign-ins", cache: "no-store" }),
      transformResponse: (response: { data: { identities: LinkedSignIn[] } }) => response.data.identities,
    }),
    startAccountOAuth: builder.mutation<{ url: string }, { purpose: "add" | "confirm-link" | "unlink"; provider: string; identityId?: string; clientState?: string; targetProvider?: "google" | "facebook" }>({
      query: (body) => ({ url: "/auth/account-oauth", method: "POST", body }),
      transformResponse: (response: { data: { url: string } }) => response.data,
    }),
    authSession: builder.query<AuthSession | null, void>({
      async queryFn(_arg, _queryApi, _extraOptions, baseQuery) {
        if (getAccessToken()) {
          const result = await baseQuery("/auth/me");

          if (result.error) {
            const status = result.error.status;

            if (status === 401 || status === 403) {
              return { data: null };
            }

            return { error: result.error };
          }

          return { data: normalizeAuthSession(result.data) };
        }

        // No token in memory: join the single shared refresh instead of
        // firing a request that would race the 401-retry path.
        return toSessionResult(await refreshSessionOnce());
      },
      providesTags: ["AuthSession"],
    }),
    refreshSession: builder.mutation<AuthSession | null, void>({
      async queryFn() {
        // Forced rotation (no expiry short-circuit), still shared when
        // concurrent callers are already refreshing.
        return toSessionResult(await refreshSessionOnce());
      },
      invalidatesTags: ["AuthSession"],
    }),
    sessions: builder.query<AccountSession[], void>({
      query: () => ({ url: "/auth/sessions", cache: "no-store" }),
      transformResponse: (response: { data: { sessions: AccountSession[] } }) => response.data.sessions,
      providesTags: ["Sessions"],
      keepUnusedDataFor: 0,
    }),
    revokeSession: builder.mutation<void, string>({
      query: (id) => ({ url: "/auth/sessions/" + encodeURIComponent(id), method: "DELETE" }),
      invalidatesTags: ["Sessions"],
    }),
    deleteAccount: builder.mutation<void, { confirmation: "DELETE" }>({
      query: (body) => ({ url: "/users/me", method: "DELETE", body }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } catch {
          return;
        }
        setAccessToken(null);
        dispatch(baseApi.util.resetApiState());
      },
    }),
    logout: builder.mutation<void, void>({
      async queryFn(_arg, _api, _extra, baseQuery) {
        const result = await withAccountCookieLock(async () => baseQuery({ url: "/auth/logout", method: "POST" }));
        return result.error ? { error: result.error } : { data: undefined };
      },
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } finally {
          setAccessToken(null);
          dispatch(baseApi.util.resetApiState());
        }
      },
    }),
  }),
});

export const {
  useAuthProvidersQuery,
  useBrowserAccountsQuery,
  useOtherBrowserSessionQuery,
  useLinkedSignInsQuery,
  useStartAccountOAuthMutation,
  useAuthSessionQuery,
  useDeleteAccountMutation,
  useSessionsQuery,
  useRevokeSessionMutation,
  useLogoutMutation,
  useRefreshSessionMutation,
} = authApi;

export function useAuthSession() {
  return useAuthSessionQuery();
}

export function useLogout() {
  const [logout, state] = useLogoutMutation();

  return {
    ...state,
    isPending: state.isLoading,
    mutateAsync: () => logout().unwrap(),
  };
}
