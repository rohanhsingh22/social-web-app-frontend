import { useState } from "react";
import { ProfileAvatar } from "@/components/common/user-profile-menu";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { formatBirthday } from "@/features/profile/profile-presentation";
import { useProfilePreviewQuery } from "@/rtk/profile/profile-api";

export function ProfilePrivacyPreview({ label = "Preview profile", buttonClassName = "settings-action" }: { label?: string; buttonClassName?: string } = {}) {
  const [open, setOpen] = useState(false);
  const preview = useProfilePreviewQuery(undefined, {
    skip: !open,
    refetchOnMountOrArgChange: true,
  });
  const profile = preview.currentData;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className={buttonClassName}>{label}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>What other members can see</DialogTitle>
        <DialogDescription>Preview uses your saved profile visibility settings.</DialogDescription>
        {preview.isFetching ? (
          <p role="status" className="text-sm text-ink-muted">Loading your profile preview…</p>
        ) : preview.isError ? (
          <div role="alert">
            <p className="text-sm">Couldn't load your profile preview.</p>
            <Button variant="ghost" onClick={() => void preview.refetch()}>Try again</Button>
          </div>
        ) : profile ? (
          <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-4">
            <div className="flex items-center gap-3">
              <ProfileAvatar user={profile} publicUserId={profile.publicUserId} size={44} />
              <div>
                <p className="font-semibold">{profile.displayName}</p>
                <p className="text-sm text-ink-muted">@{profile.username}</p>
              </div>
            </div>
            {profile.statusText && <p className="text-sm text-ink-muted">{profile.statusText}</p>}
            {profile.bio && <p className="whitespace-pre-wrap text-sm">{profile.bio}</p>}
            <dl className="space-y-1 text-sm">
              {[
                ["Birthday", formatBirthday(profile, false)],
                ["Age range", profile.ageGroup],
                ["Gender", profile.gender],
                ["Region", profile.region],
                ["Country", profile.country],
                ["State / province", profile.state],
                ["City", profile.city],
                ["Primary language", profile.primaryLanguage],
              ].filter(([, value]) => value).map(([label, value]) => (
                <div className="flex flex-wrap gap-x-2" key={label}>
                  <dt className="font-medium">{label}</dt>
                  <dd className="text-ink-muted">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
