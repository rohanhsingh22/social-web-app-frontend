import { configureStore } from "@reduxjs/toolkit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { homeApi } from "./home-api";

afterEach(() => vi.unstubAllGlobals());

describe("Home connections after leaving", () => {
  it("clears the former roommate from the banner before the list refetch resolves", async () => {
    const store = configureStore({
      reducer: { [homeApi.reducerPath]: homeApi.reducer },
      middleware: (defaults) => defaults().concat(homeApi.middleware),
    });
    const owner = {
      userId: "owner",
      displayName: "Owner",
      presence: "online",
      homeState: "OTHER_HOME",
      homeMemberCount: 2,
      canReceiveHomeInvites: false,
    };
    const other = { ...owner, userId: "other" };
    const refresh = Promise.withResolvers<Response>();
    let connectionsReads = 0;
    const fetch = vi.fn(async (request: Request) => {
      if (request.method === "POST") {
        return Response.json({
          data: { homeId: "shared", removedUserIds: ["guest", "owner"] },
        });
      }
      connectionsReads++;
      if (connectionsReads > 1) return refresh.promise;
      return Response.json({ data: { connections: [owner, other] } });
    });
    vi.stubGlobal("fetch", fetch);

    const subscription = store.dispatch(homeApi.endpoints.homeConnections.initiate());
    try {
      await subscription.unwrap();
      await store.dispatch(homeApi.endpoints.leaveHome.initiate()).unwrap();

      const connections = () =>
        homeApi.endpoints.homeConnections.select()(store.getState()).data;
      expect(connections()).toMatchObject([
        { userId: "owner", homeState: "AVAILABLE", homeMemberCount: null },
        { userId: "other", homeState: "OTHER_HOME", homeMemberCount: 2 },
      ]);
      expect(fetch.mock.calls[0]?.[0].cache).toBe("no-store");

      refresh.resolve(Response.json({
        data: {
          connections: [
            { ...owner, homeState: "AVAILABLE", homeMemberCount: null, canReceiveHomeInvites: true },
            other,
          ],
        },
      }));
      await store.dispatch(homeApi.util.getRunningQueryThunk("homeConnections", undefined));
      expect(connections()?.[0].canReceiveHomeInvites).toBe(true);
    } finally {
      refresh.resolve(Response.json({ data: { connections: [] } }));
      subscription.unsubscribe();
      store.dispatch(homeApi.util.resetApiState());
    }
  });
});
