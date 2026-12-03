import { useAuthSession } from "@/features/auth/api";
import { useHomeConnections, useHomeState } from "@/features/home/api";
import { useConnectionsQuery } from "@/rtk/connections/connections-api";

// Home state bound to the session (Phase 9). Queries stay skipped while
// logged out so guests never hit authenticated endpoints.
export function useHome() {
  const authQuery = useAuthSession();
  const isLoggedIn = Boolean(authQuery.data);
  const homeQuery = useHomeState(isLoggedIn);

  return {
    isLoggedIn,
    authLoading: authQuery.isLoading,
    home: homeQuery.data ?? null,
    ...homeQuery,
  };
}

export function useHomeConnectionList() {
  const authQuery = useAuthSession();
  const isLoggedIn = Boolean(authQuery.data);
  const connectionsQuery = useHomeConnections(isLoggedIn);
  const connections = connectionsQuery.data ?? [];
  // Older Home responses omit avatar metadata. Only supplement those rows.
  const profilesQuery = useConnectionsQuery(undefined, {
    skip: !isLoggedIn || !connections.some((connection) => !connection.profilePicture),
    pollingInterval: 10_000,
    refetchOnMountOrArgChange: true,
  });
  const profiles = new Map(
    profilesQuery.currentData?.map(({ otherUser }) => [otherUser.id, otherUser.profile]),
  );

  return {
    isLoggedIn,
    connections: connections.map((connection) => {
      if (connection.profilePicture) return connection;
      const profile = profiles.get(connection.userId);
      return profile
        ? { ...connection, avatarUrl: profile.avatarUrl, profilePicture: profile.profilePicture }
        : connection;
    }),
    ...connectionsQuery,
  };
}
