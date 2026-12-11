import { Pin } from "lucide-react";
import { Link } from "react-router-dom";
import { skipToken } from "@reduxjs/toolkit/query";
import { SettingsPanel } from "@/features/settings/settings-panel";
import { ThoughtCard } from "@/features/thoughts/thought-card";
import { usePinnedThoughtQuery } from "@/rtk/profile/profile-api";
import type { Profile } from "@/types/domain";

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
