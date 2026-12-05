import { useState } from "react";
import { Pin, Share2 } from "lucide-react";
import { Link } from "react-router-dom";
import { skipToken } from "@reduxjs/toolkit/query";
import { Button } from "@/components/ui/button";
import { PROFILE_ACTION } from "@/features/profile/profile-presentation";
import { SettingsPanel } from "@/features/settings/settings-panel";
import { ThoughtCard } from "@/features/thoughts/thought-card";
import { usePinnedThoughtQuery } from "@/rtk/profile/profile-api";
import type { Profile } from "@/types/domain";

export function ShareProfileButton({ publicUserId }: { publicUserId: string }) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");
  async function share() {
    const url = new URL("/profile/" + encodeURIComponent(publicUserId), window.location.origin).href;
    setState("idle");
    try {
      if (navigator.share) await navigator.share({ title: "HiRotoli profile", url });
      else {
        await navigator.clipboard.writeText(url);
        setState("copied");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setState("error");
    }
  }
  return (
    <div>
      <Button type="button" size="sm" variant="outline" className={PROFILE_ACTION} onClick={() => void share()}>
        <Share2 aria-hidden /> {state === "copied" ? "Link copied" : "Share profile"}
      </Button>
      {state === "error" && <p role="alert" className="text-xs text-danger-ink">Could not share this link.</p>}
    </div>
  );
}

export function ProfileHighlights({ profile, publicUserId }: { profile: Profile; publicUserId?: string }) {
  const { currentData: pinned } = usePinnedThoughtQuery(publicUserId ?? skipToken, { refetchOnMountOrArgChange: true });
  const mutual = profile.mutual;
  return (
    <>
      {pinned && <SettingsPanel title="Pinned Thought" action={<Pin className="size-4 text-ink-muted" aria-hidden />}>
        <div className="p-3"><ThoughtCard thought={pinned} /></div>
      </SettingsPanel>}
      {Boolean(mutual?.count) && mutual && <SettingsPanel title="Mutual connections">
        <div className="space-y-2 p-4">
          <p className="text-sm">{mutual.count.toLocaleString()} {mutual.count === 1 ? "shared connection" : "shared connections"}</p>
          {mutual.members.length > 0 && <ul className="flex flex-wrap gap-2">
            {mutual.members.map((member) => <li key={member.publicUserId}>
              <Link to={"/profile/" + encodeURIComponent(member.publicUserId)} className="rounded-lg bg-surface-muted px-2 py-1 text-sm hover:underline">{member.displayName}</Link>
            </li>)}
          </ul>}
        </div>
      </SettingsPanel>}
    </>
  );
}
