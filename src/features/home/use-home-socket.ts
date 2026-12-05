import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { baseApi } from "@/rtk/base-api";
import { refreshSessionOnce } from "@/lib/auth-token";
import { createHomeSocket } from "@/lib/realtime";
import type { AppDispatch } from "@/store/store";

export function useHomeSocket() {
  const dispatch = useDispatch<AppDispatch>();

  useEffect(() => {
    let disposed = false;
    let retriedAuth = false;
    const client = createHomeSocket();

    const syncHome = () => {
      dispatch(
        baseApi.util.invalidateTags(["Home", "HomeConnections", "HomeOffers"]),
      );
    };
    const syncOffers = () => {
      dispatch(baseApi.util.invalidateTags(["HomeOffers"]));
    };

    client.on("home:ready", () => {
      retriedAuth = false;
      syncHome();
    });
    client.on("home:state", syncHome);
    client.on("home:chat:changed", (event: { homeId?: string }) => {
      if (event?.homeId) dispatch(baseApi.util.invalidateTags([{ type: "HomeChat", id: event.homeId }]));
    });
    client.on("home:privacy:changed", () => {
      dispatch(baseApi.util.invalidateTags(["HomePrivacy", "DmPresence"]));
    });
    client.on("home:invitation:new", syncOffers);
    client.on("home:join-request:new", syncOffers);
    client.on("auth:error", async () => {
      client.disconnect();
      if (retriedAuth) return;
      retriedAuth = true;
      const { token } = await refreshSessionOnce();
      if (!disposed && token) client.connect();
    });
    const heartbeat = window.setInterval(() => {
      if (client.connected) client.emit("home:heartbeat");
    }, 30_000);
    client.connect();

    return () => {
      disposed = true;
      window.clearInterval(heartbeat);
      client.removeAllListeners();
      client.disconnect();
    };
  }, [dispatch]);
}
