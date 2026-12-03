import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { useDmRecipientPresence } from "@/features/direct-messages/api";
import { normalizeDmConversation } from "@/lib/normalizers";
import { ConversationList } from "./conversation-list";

vi.mock("@/features/direct-messages/api", () => ({
  useDmRecipientPresence: vi.fn(),
}));
vi.mock("@/components/common/person-row", () => ({
  PersonRow: ({ secondary, trailing }: { secondary: ReactNode; trailing: ReactNode }) =>
    createElement("div", null, secondary, trailing),
}));

describe("ConversationList presence", () => {
  it("shows an unread count in place of presence and omits message previews", () => {
    vi.mocked(useDmRecipientPresence).mockReturnValue({
      currentData: { online: true, offlineForSeconds: null },
      isError: false,
    } as ReturnType<typeof useDmRecipientPresence>);
    const conversation = normalizeDmConversation({
      id: "conversation",
      unreadCount: 3,
      latestMessage: { body: "Private message preview" },
    }, "viewer");

    const html = renderToStaticMarkup(createElement(ConversationList, {
      conversations: [conversation],
      userId: "viewer",
      isLoading: false,
    }));

    expect(html).toContain(">3<span");
    expect(html).toContain("unread messages");
    expect(html).not.toMatch(/Online|Private message preview/);
  });
  it.each([
    { listOnline: undefined, liveOnline: true, active: false, label: "Online" },
    { listOnline: false, liveOnline: true, active: false, label: "Online" },
    { listOnline: true, liveOnline: false, active: false, label: "Offline" },
    { listOnline: true, liveOnline: false, offlineForSeconds: 30, active: false, label: "Offline · just now" },
    { listOnline: true, liveOnline: false, offlineForSeconds: 120, active: false, label: "Offline · 2 minutes ago" },
    { listOnline: true, liveOnline: false, offlineForSeconds: 7200, active: false, label: "Offline · 2 hours ago" },
    { listOnline: true, liveOnline: false, offlineForSeconds: 86400, active: false, label: "Offline · 1 day ago" },
    { listOnline: true, liveOnline: false, offlineForSeconds: 1209600, active: false, label: "Offline · one week ago" },
    { listOnline: false, liveOnline: true, active: true, label: "Online" },
    { listOnline: true, liveOnline: undefined, active: false, label: null },
  ])(
    "renders $label with list=$listOnline, live=$liveOnline and active=$active",
    ({ listOnline, liveOnline, offlineForSeconds, active, label }) => {
      vi.mocked(useDmRecipientPresence).mockReturnValue({
        currentData: liveOnline === undefined
          ? undefined
          : { online: liveOnline, offlineForSeconds: offlineForSeconds ?? null },
        isError: false,
      } as ReturnType<typeof useDmRecipientPresence>);
      const conversation = normalizeDmConversation(
        { id: "conversation", recipientOnline: listOnline },
        "viewer",
      );

      const html = renderToStaticMarkup(
        createElement(ConversationList, {
          conversations: [conversation],
          userId: "viewer",
          activeId: active ? conversation.id : undefined,
          isLoading: false,
        }),
      );

      if (label) {
        expect(html).toContain(label);
        if (label === "Offline") expect(html).not.toContain("ago");
      } else {
        expect(html).not.toMatch(/Online|Offline/);
      }
      expect(useDmRecipientPresence).toHaveBeenLastCalledWith(
        "conversation",
        "viewer",
      );
    },
  );
});
