import { useCallback, useEffect, useState } from "react";
import { useGiftDashboardQuery } from "@/rtk/gifts/gifts-api";
import { normalizeNotification } from "@/lib/normalizers";
import type { Notification } from "@/types/domain";
import { useNotificationsQuery } from "./api";
import { notificationDestination } from "./notification-destination";
import { useNotificationsSocket } from "./use-notifications-socket";

const notices = {
  connection_request: { kind: "connection", label: "Connection request" },
  connection_accepted: { kind: "connection", label: "Connection accepted" },
  new_dm: { kind: "message", label: "New message" },
  channel_mention: { kind: "message", label: "Channel mention" },
  gift_received: { kind: "gift", label: "Gift received" },
} as const;

const liveEvents = {
  thought_posted: { label: "New thought", detail: "posted a thought", path: "/thoughts/" },
  thought_liked: { label: "Thought liked", detail: "liked your thought", path: "/thoughts/" },
  toli_join: { label: "My Toli", detail: "joined your Toli room", path: "/channels/" },
  age_join: { label: "Age group", detail: "joined your age group room", path: "/channels/" },
  city_join: { label: "My city", detail: "joined your city room", path: "/channels/" },
} as const;

export type BroadcastEvent = {
  id: string;
  kind: "connection" | "message" | "gift" | "reward" | "thought" | "room";
  label: string;
  detail: string;
  href: string;
  createdAt: string;
};

const BROADCAST_HISTORY_LIMIT = 100;
type Stream = { userId?: string; entries: BroadcastEvent[]; seen: Set<string> };

function emptyStream(userId?: string): Stream {
  return { userId, entries: [], seen: new Set() };
}

function asBroadcastNotice(notice: Notification): BroadcastEvent | null {
  if (notice.readAt || notice.id === "unknown" ||
      (notice.expiresAt && Date.parse(notice.expiresAt) <= Date.now()) ||
      !Object.hasOwn(notices, notice.type)) return null;
  const href = notificationDestination(notice);
  if (!href) return null;
  const appearance = notices[notice.type as keyof typeof notices];
  return {
    id: `notice:${notice.id}`, kind: appearance.kind, label: notice.title || appearance.label, href,
    detail: notice.type === "new_dm" ? "Open your conversation" : notice.body || appearance.label,
    createdAt: notice.createdAt,
  };
}

export function useBroadcastActivity(userId?: string) {
  const [stream, setStream] = useState(() => emptyStream(userId));
  if (stream.userId !== userId) setStream(emptyStream(userId));

  const { currentData: inbox, isError, refetch } = useNotificationsQuery({ viewerId: userId }, {
    skip: !userId, pollingInterval: 30_000, skipPollingIfUnfocused: true,
  });
  const { currentData: wallet } = useGiftDashboardQuery(undefined, {
    skip: !userId, pollingInterval: 60_000, skipPollingIfUnfocused: true,
  });

  const enqueue = useCallback((events: BroadcastEvent[]) => {
    if (!userId || !events.length) return;
    setStream((current) => {
      if (current.userId !== userId || events.every(({ id }) => current.seen.has(id))) return current;
      const seen = new Set(current.seen);
      const entries = [...current.entries];
      for (const event of events) {
        if (seen.has(event.id)) continue;
        seen.add(event.id);
        entries.push(event);
      }
      return { userId, entries: entries.slice(-BROADCAST_HISTORY_LIMIT), seen };
    });
  }, [userId]);

  const receive = useCallback((activity: unknown) => {
    if (!activity || typeof activity !== "object") return;
    const { id, kind, actor, target, membership } = activity as Record<string, unknown>;
    if (typeof id !== "string" || typeof kind !== "string" || !Object.hasOwn(liveEvents, kind) ||
        typeof actor !== "string" || typeof target !== "string" || !target) return;
    const { label, detail, path } = liveEvents[kind as keyof typeof liveEvents];
    enqueue([{
      id, kind: path === "/thoughts/" ? "thought" : "room", label,
      detail: `${actor} ${membership === true && path === "/channels/" ? detail.replace(/ room$/, "") : detail}`,
      href: path + encodeURIComponent(target),
      createdAt: new Date().toISOString(),
    }]);
  }, [enqueue]);
  const receiveNotification = useCallback((value: unknown) => {
    const event = asBroadcastNotice(normalizeNotification(value));
    if (event) enqueue([event]);
  }, [enqueue]);
  useNotificationsSocket(userId, receive, receiveNotification);

  useEffect(() => {
    if (!inbox) return;
    enqueue([...inbox.notifications].reverse().map(asBroadcastNotice).filter((event) => event !== null));
  }, [inbox, enqueue]);

  const reward = wallet?.activity;
  const available = Boolean(reward && !reward.claimed && reward.days >= reward.requiredDays);
  useEffect(() => {
    if (reward && available) {
      enqueue([{
        id: `reward:${reward.periodEnd}`, kind: "reward", label: "Coins ready to claim",
        detail: `${reward.reward} Event Coins`, href: "/profile?section=gifts",
        createdAt: new Date().toISOString(),
      }]);
    }
  }, [available, reward, enqueue]);

  const entries = stream.userId === userId
    ? stream.entries.filter((event) => event.kind !== "reward" || available)
    : [];
  return { entries, signedIn: Boolean(userId), loading: Boolean(userId && !inbox && !isError), isError, refetch };
}

export type BroadcastStream = ReturnType<typeof useBroadcastActivity>;
