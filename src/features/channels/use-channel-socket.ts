import { useEffect, useMemo, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import { ensureFreshAccessToken } from "@/lib/auth-token";
import { normalizeChannelMessage } from "@/lib/normalizers";
import {
  createChannelSocket,
  type ChannelErrorPayload,
  type ChannelMessagePayload,
  type ChannelPresencePayload,
  type ChannelSocketStatus,
  type SendAck,
} from "@/lib/realtime";
import type { ChannelMessage, ChannelReactionEmoji } from "@/types/domain";

type SendResult =
  | { ok: true; message: ChannelMessage }
  | { ok: false; code: string; retryAfterMs?: number };

export type SetChannelReaction = (
  messageId: string,
  emoji: ChannelReactionEmoji,
  reacted: boolean,
) => Promise<{ ok: true } | { ok: false; code: string }>;

type ChannelSocketApi = {
  status: ChannelSocketStatus;
  online: number | null;
  error: ChannelErrorPayload | null;
  banned: boolean;
  muted: boolean;
  sendMessage: (body: string, voiceAudio?: string) => Promise<SendResult>;
  setReaction: SetChannelReaction;
};

export function useChannelSocket(
  channelId: string | undefined,
  viewerId: string | undefined,
  handlers: {
    onMessage?: (message: ChannelMessage) => void;
    onReactionsChanged?: (channelId: string) => void;
    onPresence?: (payload: ChannelPresencePayload) => void;
    onError?: (error: ChannelErrorPayload) => void;
    onReconnect?: () => void;
    onToliMembership?: (payload: { channelId: string; userId: string; member: boolean }) => void;
  },
): ChannelSocketApi {
  const socketRef = useRef<Socket | null>(null);
  const channelIdRef = useRef(channelId);
  const handlersRef = useRef(handlers);
  const joinedChannelRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    channelIdRef.current = channelId;
  }, [channelId]);

  useEffect(() => {
    handlersRef.current = handlers;
  });

  const [status, setStatus] = useState<ChannelSocketStatus>("idle");
  const [banned, setBanned] = useState(false);
  const [muted, setMuted] = useState(false);
  const [channelMeta, setChannelMeta] = useState<{
    channelId?: string;
    online: number | null;
    error: ChannelErrorPayload | null;
  }>({ online: null, error: null });

  if (channelMeta.channelId !== channelId) {
    setChannelMeta({ channelId, online: null, error: null });
  }

  useEffect(() => {
    let disposed = false;
    let socket: Socket | null = null;

    createChannelSocket().then((createdSocket) => {
      if (disposed) {
        createdSocket.disconnect();
        return;
      }

      socket = createdSocket;
      socketRef.current = socket;

      socket.on("connect", () => {
        setStatus("connected");
        setChannelMeta((current) => ({ ...current, error: null }));
      });

      socket.on("disconnect", () => {
        setStatus("disconnected");
        setChannelMeta((current) => ({ ...current, online: null }));
      });

      socket.io.on("reconnect_attempt", () => {
        setStatus("reconnecting");
        // Refresh the access token ahead of the next handshake so
        // reconnects never ride on a stale token. The existing
        // auth:error handler remains the backstop for expired tokens.
        void ensureFreshAccessToken().then((freshToken) => {
          if (freshToken && socket && socketRef.current === socket) {
            socket.auth = { token: freshToken };
            socket.io.opts.extraHeaders = {
              Authorization: `Bearer ${freshToken}`,
            };
          }
        });
      });

      socket.io.on("reconnect", () => {
        setStatus("connected");
        joinedChannelRef.current = undefined;
        const current = channelIdRef.current;
        if (current) {
          socket!.emit("channel:join", { channelId: current });
          joinedChannelRef.current = current;
        }
        handlersRef.current.onReconnect?.();
      });

      socket.on("connect_error", () => {
        setStatus("disconnected");
      });

      socket.on(
        "channel:message:new",
        (payload: ChannelMessagePayload) => {
          handlersRef.current.onMessage?.(normalizeChannelMessage(payload));
        },
      );
      socket.on("channel:toli-membership", (payload) => {
        if (payload?.channelId === channelIdRef.current &&
            typeof payload?.userId === "string" && typeof payload.member === "boolean") {
          handlersRef.current.onToliMembership?.(payload);
        }
      });
      socket.on("channel:reactions:changed", (payload: { channelId?: string }) => {
        if (payload?.channelId && payload.channelId === channelIdRef.current) {
          handlersRef.current.onReactionsChanged?.(payload.channelId);
        }
      });

      socket.on(
        "channel:presence:update",
        (payload: ChannelPresencePayload) => {
          const online =
            payload && typeof payload.online === "number" ? payload.online : null;
          setChannelMeta((current) => ({ ...current, online }));
          handlersRef.current.onPresence?.(payload);
        },
      );

      socket.on("channel:error", (payload: ChannelErrorPayload) => {
        if (payload.code !== "RATE_LIMITED") {
          setChannelMeta((current) => ({ ...current, error: payload }));
        }
        handlersRef.current.onError?.(payload);
      });

      // Server-side eviction (e.g. Toli change): drop the dead room,
      // leave back so the server clears its tracking, and surface the
      // fresh membership error instead of ghosting.
      socket.on(
        "channel:kicked",
        (payload: { channelId?: string; code?: string }) => {
          if (payload?.channelId) {
            if (joinedChannelRef.current === payload.channelId) {
              joinedChannelRef.current = undefined;
            }
            socket!.emit("channel:leave", { channelId: payload.channelId });
          }
          const error = {
            code: payload?.code ?? "TOLI_FORBIDDEN",
            message: "You no longer have access to this room.",
          } as ChannelErrorPayload;
          setChannelMeta((current) => ({ ...current, error }));
          handlersRef.current.onError?.(error);
        },
      );

      socket.on("auth:error", async (payload: { code: string; message?: string }) => {
        setChannelMeta((current) => ({
          ...current,
          error: payload as ChannelErrorPayload,
        }));
        socket!.disconnect();

        const freshToken = await ensureFreshAccessToken();
        if (freshToken && socket) {
          socket.auth = { token: freshToken };
          socket.io.opts.extraHeaders = { Authorization: `Bearer ${freshToken}` };
          socket.connect();
        }
      });

      socket.on("user:banned", () => {
        setBanned(true);
      });

      socket.on("user:muted", () => {
        setMuted(true);
      });
    });

    return () => {
      disposed = true;
      if (socket) {
        const current = joinedChannelRef.current;
        if (current) {
          socket.emit("channel:leave", { channelId: current });
          joinedChannelRef.current = undefined;
        }
        socket.disconnect();
        socket.removeAllListeners();
        socketRef.current = null;
      }
    };
  }, [viewerId]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || status !== "connected") {
      return;
    }

    const previous = joinedChannelRef.current;
    if (previous && previous !== channelId) {
      socket.emit("channel:leave", { channelId: previous });
      joinedChannelRef.current = undefined;
    }
    if (!channelId) {
      return;
    }

    socket.emit("channel:join", { channelId });
    joinedChannelRef.current = channelId;
  }, [channelId, status]);

  return useMemo(
    () => ({
      status,
      online: channelMeta.online,
      error: channelMeta.error,
      banned,
      muted,
      sendMessage: (body: string, voiceAudio?: string) =>
        sendChannelMessage(socketRef.current, channelIdRef.current, body, voiceAudio),
      setReaction: async (messageId, emoji, reacted) => {
        const socket = socketRef.current;
        const currentChannel = channelIdRef.current;
        if (!socket?.connected || !currentChannel) return { ok: false, code: "OFFLINE" };
        try {
          return await socket.timeout(8_000).emitWithAck("channel:reaction:set", {
            channelId: currentChannel, messageId, emoji, reacted,
          });
        } catch {
          return { ok: false, code: "REACTION_FAILED" };
        }
      },
    }),
    [status, channelMeta.online, channelMeta.error, banned, muted],
  );
}

function sendChannelMessage(
  socket: Socket | null,
  channelId: string | undefined,
  body: string,
  voiceAudio?: string,
): Promise<SendResult> {
  return new Promise((resolve) => {
    if (!socket || !socket.connected) {
      resolve({ ok: false, code: "OFFLINE" });
      return;
    }

    if (!channelId) {
      resolve({ ok: false, code: "CHANNEL_REQUIRED" });
      return;
    }

    if (voiceAudio) {
      void socket.timeout(10000).emitWithAck("channel:message:send", { channelId, voiceAudio })
        .then(handleAck, () => resolve({ ok: false, code: "NO_ACK" }));
      return;
    }
    socket.emit(
      "channel:message:send",
      { channelId, body },
      handleAck,
    );

    function handleAck(ack: SendAck | undefined) {
      if (!ack) {
        resolve({ ok: false, code: "NO_ACK" });
        return;
      }

      if (ack.ok) {
        resolve({ ok: true, message: normalizeChannelMessage(ack.message) });
        return;
      }

      resolve({ ok: false, code: ack.code, retryAfterMs: ack.retryAfterMs });
    }
  });
}
