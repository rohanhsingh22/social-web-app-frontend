import { useEffect, useRef } from "react";
import type { Socket } from "socket.io-client";
import { useDispatch } from "react-redux";
import { baseApi } from "@/rtk/base-api";
import { ensureFreshAccessToken } from "@/lib/auth-token";
import { createNotificationsSocket } from "@/lib/realtime";
import type { AppDispatch } from "@/store/store";

// Global per-user push channel (mounted once in AppShell while logged in).
// The backend re-emits fanout events into `user:{id}` rooms; here they just
// invalidate caches — the queries themselves refetch. Polling on the lists
// stays as the fallback for dropped sockets.
export function useNotificationsSocket(
  userId: string | undefined,
  onBroadcast: (activity: unknown) => void,
  onNotification: (notification: unknown) => void,
) {
  const dispatch = useDispatch<AppDispatch>();
  const dispatchRef = useRef(dispatch);

  useEffect(() => {
    dispatchRef.current = dispatch;
  }, [dispatch]);

  useEffect(() => {
    if (!userId) {
      return;
    }

    let disposed = false;
    let socket: Socket | null = null;

    createNotificationsSocket().then((createdSocket) => {
      if (disposed) {
        createdSocket.disconnect();
        return;
      }

      socket = createdSocket;

      const refreshConnectionViews = () => {
        dispatchRef.current(
          baseApi.util.invalidateTags([
            "Blocks",
            "Connections",
            "UserSearch",
            "DmConversations",
            "ChannelMessages",
            "ToliMessages",
            "Profile",
          ]),
        );
      };
      socket.on("connection:changed", refreshConnectionViews);
      socket.io.on("reconnect", refreshConnectionViews);

      socket.on("notification:new", (payload?: { notification?: unknown }) => {
        if (!disposed && payload?.notification) onNotification(payload.notification);
        dispatchRef.current(baseApi.util.invalidateTags(["Notifications", "DmConversations", "GiftWallet", "GiftProfile"]));
      });
      socket.on("broadcast:activity", (activity: unknown) => {
        if (!disposed) onBroadcast(activity);
      });

      const refreshDmHistory = ({ conversationId }: { conversationId?: string }) => {
        if (conversationId) {
          dispatchRef.current(baseApi.util.invalidateTags(["DmConversations", { type: "DmMessages", id: conversationId }]));
        }
      };
      socket.on("dm:gifts:changed", refreshDmHistory);
      socket.on("dm:reactions:changed", refreshDmHistory);

      socket.io.on("reconnect_attempt", () => {
        void ensureFreshAccessToken().then((freshToken) => {
          if (freshToken && socket) {
            socket.auth = { token: freshToken };
            socket.io.opts.extraHeaders = {
              Authorization: `Bearer ${freshToken}`,
            };
          }
        });
      });

      socket.on("auth:error", async () => {
        socket?.disconnect();

        const freshToken = await ensureFreshAccessToken();
        if (freshToken && socket) {
          socket.auth = { token: freshToken };
          socket.io.opts.extraHeaders = {
            Authorization: `Bearer ${freshToken}`,
          };
          socket.connect();
        }
      });
    });

    return () => {
      disposed = true;
      if (socket) {
        socket.removeAllListeners();
        socket.disconnect();
        socket = null;
      }
    };
  }, [userId, onBroadcast, onNotification]);
}
