import { sectionScroller } from "@/components/layout/workspace-scroll";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { Html } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import {
  Aperture,
  CalendarDays,
  Check,
  CircleUserRound,
  Copy,
  Gift,
  House,
  LockKeyhole,
  Languages,
  MapPin,
  MessageSquare,
  Pencil,
  Settings2,
  ThumbsUp,
  UserRound,
  UsersRound,
} from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { CharacterAvatar } from "@/components/character/avatar";
import { UserAvatar } from "@/components/common/user-avatar";
import { ProfileAvatar } from "@/components/common/user-profile-menu";
import { ToliBadge } from "@/components/toli/toli-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { ProfileGifts } from "@/features/gifts/gift-ui";
import { useAuthSession } from "@/features/auth/api";
import { useMyProfile, usePublicProfile } from "@/features/profile/api";
import { ProfileActions } from "@/features/profile/profile-actions";
import { ProfileHighlights } from "@/features/profile/profile-highlights";
import { ProfileEditDialog } from "@/features/profile/profile-edit-dialog";
import { ProfileVisitors } from "@/features/profile/profile-visitors";
import { useProfileMessageLikesQuery } from "@/rtk/profile/profile-api";
import { skipToken } from "@reduxjs/toolkit/query";
import {
  formatBirthday,
  formatMonthYear,
  PROFILE_ACTION,
} from "@/features/profile/profile-presentation";
import { SettingsPanel } from "@/features/settings/settings-panel";
import { UserThoughts } from "@/features/thoughts/user-thoughts";
import { cn } from "@/lib/utils";
import { DEFAULT_CHARACTER_CONFIG, type Profile } from "@/types/domain";

const sections = [
  { id: "about", label: "About", icon: CircleUserRound },
  { id: "thoughts", label: "Thoughts", icon: MessageSquare },
  { id: "gifts", label: "Gifts", icon: Gift },
  { id: "avatar", label: "Character", icon: Aperture },
  { id: "visitors", label: "Profile visits", icon: UsersRound },
] as const;

function ProfileId({ id }: { id: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(id);
      setStatus("copied");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-xs text-ink-muted">
      <span>HiRotoli ID</span>
      <span className="break-all font-mono text-ink">{id}</span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label="Copy HiRotoli ID"
        className="aspect-square h-7 min-h-7 px-0 pointer-coarse:min-h-11"
        onClick={() => void copy()}
      >
        {status === "copied" ? (
          <Check className="size-3.5 text-success-ink" aria-hidden />
        ) : (
          <Copy className="size-3.5" aria-hidden />
        )}
      </Button>
      <span className={cn(status !== "error" && "sr-only")} role="status">
        {status === "copied"
          ? "HiRotoli ID copied."
          : status === "error"
            ? "Couldn’t copy the ID."
            : ""}
      </span>
    </div>
  );
}

function ProfileIdentity({
  profile,
  isOwn,
  publicUserId,
}: {
  profile: Profile;
  isOwn: boolean;
  publicUserId?: string;
}) {
  const id = profile.publicUserId ?? publicUserId;
  const likes = useProfileMessageLikesQuery(isOwn ? "me" : id ?? skipToken, { refetchOnMountOrArgChange: true, pollingInterval: 30000 });
  const [photoOpen, setPhotoOpen] = useState(false);
  const [expiredAt, setExpiredAt] = useState<string>();
  const statusExpiresAt = profile.statusExpiresAt;
  useEffect(() => {
    if (!statusExpiresAt) return;
    const remaining = Date.parse(statusExpiresAt) - Date.now();
    const timeout = window.setTimeout(() => setExpiredAt(statusExpiresAt), Math.max(0, remaining));
    return () => window.clearTimeout(timeout);
  }, [statusExpiresAt]);
  const avatarTrigger = useRef<HTMLButtonElement>(null);
  const hasPhoto = Boolean(
    profile.avatarUrl ||
    profile.profilePicture?.avatarUrl ||
    (profile.profilePicture?.type === "toli" &&
      profile.profilePicture.toliAvatarKey),
  );

  return (
    <section
      aria-label="Profile identity"
      className="profile-identity-panel flex flex-col gap-4 rounded-xl border border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
    >
      <div className="flex min-w-0 items-center gap-3.5">
        <ProfileAvatar
          user={profile}
          publicUserId={id}
          size={64}
          fallback="initial"
          triggerRef={avatarTrigger}
          showVisitProfile={false}
        >
          {hasPhoto && (
            <DropdownMenuItem onSelect={() => setPhotoOpen(true)}>
              <Aperture className="size-3.5" aria-hidden /> View photo
            </DropdownMenuItem>
          )}
        </ProfileAvatar>
        {hasPhoto && (
          <Dialog open={photoOpen} onOpenChange={setPhotoOpen}>
            <DialogContent
              className="w-[calc(100%-2rem)] max-w-sm text-center"
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                avatarTrigger.current?.focus();
              }}
            >
              <DialogTitle>Profile photo</DialogTitle>
              <DialogDescription>{profile.displayName}</DialogDescription>
              <UserAvatar
                user={profile}
                size={224}
                fallback="initial"
                className="mx-auto max-w-full"
              />
            </DialogContent>
          </Dialog>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h2 className="break-words text-xl font-semibold leading-tight tracking-tight text-ink sm:text-[22px]">
              {profile.displayName}
            </h2>
            {profile.toli && <ToliBadge name={profile.toli.name} />}
            {profile.role && profile.role !== "user" && (
              <span className="rounded-md bg-surface-muted px-1.5 py-0.5 text-xs font-medium capitalize text-ink-muted">
                {profile.role}
              </span>
            )}
          </div>
          {id && <ProfileId id={id} />}
          {typeof likes.currentData?.totalLikes === "number" && (
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink-muted">
              <ThumbsUp className="size-3.5 text-brand-ink" aria-hidden />
              <span>{likes.currentData.totalLikes.toLocaleString()} total {likes.currentData.totalLikes === 1 ? "like" : "likes"}</span>
            </div>
          )}
          {profile.statusText && (!statusExpiresAt || expiredAt !== statusExpiresAt) && <p className="mt-1 wrap-anywhere text-sm text-ink-muted">{profile.statusText}</p>}
        </div>
      </div>
      {isOwn ? (
        <div className="flex shrink-0 flex-wrap gap-2">
          {profile.isComplete ? (
            <ProfileEditDialog profile={profile}>
              <Button type="button" size="sm" className={PROFILE_ACTION}>
                <Pencil className="size-3.5" aria-hidden /> Edit profile
              </Button>
            </ProfileEditDialog>
          ) : (
            <Button asChild size="sm" className={PROFILE_ACTION}>
              <Link to="/onboarding">Complete profile</Link>
            </Button>
          )}
          <Button
            asChild
            size="sm"
            variant="outline"
            className={PROFILE_ACTION}
          >
            <Link to="/settings">
              <Settings2 className="size-3.5" aria-hidden /> Settings
            </Link>
          </Button>
        </div>
      ) : (
        id && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <ProfileActions key={id} publicUserId={id} username={profile.username} />
            <Button asChild size="sm" variant="outline" className={PROFILE_ACTION}>
              <Link to={`/home/${encodeURIComponent(id)}`}>
                <House className="size-3.5" aria-hidden /> Visit Home
              </Link>
            </Button>
          </div>
        )
      )}
    </section>
  );
}

function DetailRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1 px-4 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-baseline sm:gap-3">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="min-w-0 wrap-break-word text-sm font-medium text-ink">
        {children}
      </dd>
    </div>
  );
}

function ProfileAbout({
  profile,
  isOwn,
}: {
  profile: Profile;
  isOwn: boolean;
}) {
  const location = [profile.city, profile.state, profile.country, profile.region].filter(Boolean).join(", ");
  const joined = formatMonthYear(profile.createdAt);
  const birthday = formatBirthday(profile, isOwn);
  const details = [
    { label: "Location", value: location, icon: MapPin },
    { label: "Birthday", value: birthday, icon: CalendarDays },
    { label: "Age group", value: profile.ageGroup, icon: UserRound },
    { label: "Gender", value: profile.gender, icon: UserRound },
    { label: "Primary language", value: profile.primaryLanguage, icon: Languages },
    { label: "Joined", value: joined, icon: CalendarDays },
  ].filter(({ value }) => Boolean(value));

  return (
    <div className="grid gap-4">
      <SettingsPanel title="Bio">
        <p
          className={cn(
            "wrap-break-word whitespace-pre-wrap px-4 py-3.5 text-sm leading-relaxed",
            !profile.bio && "text-ink-muted",
          )}
        >
          {profile.bio ||
            (isOwn ? "Add a bio from Edit profile." : "No bio shared.")}
        </p>
      </SettingsPanel>
      {(details.length > 0 || isOwn) && (
        <SettingsPanel title="Profile details">
          {details.length ? (
            <dl className="divide-y divide-line">
              {details.map(({ label, value, icon: Icon }) => (
                <DetailRow key={label} label={label}>
                  <span
                    className={cn(
                      "inline-flex items-baseline gap-2",
                      label === "Gender" && "capitalize",
                    )}
                  >
                    <Icon
                      className="size-3.5 shrink-0 self-center text-ink-muted"
                      aria-hidden
                    />
                    {value}
                  </span>
                </DetailRow>
              ))}
            </dl>
          ) : (
            <p className="px-4 py-3.5 text-sm text-ink-muted">
              No details added yet.
            </p>
          )}
        </SettingsPanel>
      )}
    </div>
  );
}

function ProfileContent({
  profile,
  isOwn,
  publicUserId,
}: {
  profile: Profile;
  isOwn: boolean;
  publicUserId?: string;
}) {
  const [params] = useSearchParams();
  const scrollRef = useRef<HTMLDivElement>(null);
  const availableSections = sections.filter(
    ({ id }) => (id !== "visitors" || isOwn) && (id !== "avatar" || isOwn || profile.characterConfig),
  );
  const selected =
    availableSections.find(({ id }) => id === params.get("section")) ??
    sections[0];

  useEffect(() => {
    sectionScroller(scrollRef.current)?.scrollTo({ top: 0 });
  }, [selected.id]);

  return (
    <div className="grid gap-5 lg:min-h-0 lg:flex-1 lg:grid-rows-[auto_minmax(0,1fr)]">
      <ProfileIdentity
        profile={profile}
        isOwn={isOwn}
        publicUserId={publicUserId}
      />
      <div className="grid min-w-0 gap-4 md:grid-cols-[10rem_minmax(0,1fr)] md:gap-6 lg:min-h-0 lg:grid-rows-[minmax(0,1fr)] lg:gap-8">
        <nav
          aria-label="Profile sections"
          className="flex flex-wrap gap-1 self-start rounded-xl border border-line bg-surface p-1 md:sticky md:top-4 md:grid md:border-0 md:bg-transparent md:p-0 lg:static"
        >
          {availableSections.map(({ id, label, icon: Icon }) => {
            const nextParams = new URLSearchParams(params);
            if (id === "about") nextParams.delete("section");
            else nextParams.set("section", id);
            return (
              <Link
                key={id}
                to={{ search: nextParams.toString() }}
                aria-current={selected.id === id ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-10 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors md:justify-start md:gap-2.5 md:px-3 md:text-sm pointer-coarse:min-h-11",
                  selected.id === id
                    ? "bg-brand-soft text-brand-ink"
                    : "text-ink-muted hover:bg-surface-hover hover:text-ink",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>
        <section className="min-w-0 lg:flex lg:min-h-0 lg:flex-col">
          <h2
            id="profile-section-heading"
            className="mb-3 shrink-0 text-xl font-semibold tracking-tight"
          >
            {selected.label}
          </h2>
          <div
            ref={scrollRef}
            role="region"
            aria-labelledby="profile-section-heading"
            tabIndex={0}
            className="sidebar-scrollbar min-w-0 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink lg:-mr-2 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain lg:scroll-py-4 lg:pb-4 lg:pr-2 lg:[scrollbar-gutter:stable]"
          >
            {selected.id === "about" && (
              <div className="grid gap-4">
                <ProfileHighlights profile={profile} publicUserId={profile.publicUserId ?? publicUserId} />
                <ProfileAbout profile={profile} isOwn={isOwn} />
              </div>
            )}
            {selected.id === "gifts" && (
              <ProfileGifts
                isOwn={isOwn}
                publicId={profile.publicUserId ?? publicUserId}
                name={profile.displayName}
              />
            )}
            {selected.id === "thoughts" && (
              <UserThoughts
                pinnedThoughtId={profile.pinnedThoughtId}
                publicUserId={profile.publicUserId ?? publicUserId}
                isOwn={isOwn}
              />
            )}
            {selected.id === "visitors" && isOwn && <ProfileVisitors />}
            {selected.id === "avatar" && (
              <SettingsPanel
                title="3D preview"
                action={
                  isOwn && (
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className={PROFILE_ACTION}
                    >
                      <Link to="/settings?section=character">
                        Character settings
                      </Link>
                    </Button>
                  )
                }
              >
                <div className="h-72 bg-[radial-gradient(ellipse_at_center,var(--surface-hover),var(--surface-muted)_70%)] sm:h-88">
                  <Canvas
                    aria-label="3D character preview"
                    camera={{ position: [0, 0.1, 4], fov: 35 }}
                    frameloop="demand"
                    fallback={
                      <p className="grid h-full place-items-center px-4 text-center text-sm text-ink-muted">
                        3D preview is unavailable on this device.
                      </p>
                    }
                  >
                    <ambientLight intensity={0.7} />
                    <directionalLight position={[4, 8, 5]} intensity={1.4} />
                    <Suspense
                      fallback={
                        <Html center zIndexRange={[1, 0]}>
                          <p
                            role="status"
                            className="whitespace-nowrap text-sm text-ink-muted"
                          >
                            Loading 3D preview…
                          </p>
                        </Html>
                      }
                    >
                      <CharacterAvatar
                        config={
                          profile.characterConfig ?? DEFAULT_CHARACTER_CONFIG
                        }
                        scale={0.8}
                        position={[0, -0.68, 0]}
                      />
                    </Suspense>
                  </Canvas>
                </div>
              </SettingsPanel>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export function ProfilePage() {
  const { publicUserId } = useParams<{ publicUserId?: string }>();
  const authQuery = useAuthSession();
  const session = authQuery.data;
  const isOwn =
    !publicUserId ||
    publicUserId.toUpperCase() === session?.user.publicUserId?.toUpperCase();
  const ownProfile = useMyProfile(Boolean(session) && isOwn);
  const publicProfile = usePublicProfile(
    publicUserId ?? "",
    Boolean(session) && !isOwn,
  );
  const query = isOwn ? ownProfile : publicProfile;
  const profile = isOwn
    ? (ownProfile.currentData ?? session?.profile)
    : publicProfile.currentData;
  const status =
    query.error && "status" in query.error ? query.error.status : undefined;
  const unavailable =
    !isOwn && (status === 403 || status === 404 || status === 410);

  return (
    <div className="lg:h-full lg:overflow-hidden">
      <div className="mx-auto max-w-[66rem] px-4 pb-7 pt-5 sm:px-7 md:pt-8 lg:flex lg:h-full lg:min-h-0 lg:flex-col lg:px-8 lg:pb-3">
        <header className="workspace-heading mb-5 shrink-0 md:mb-6">
          <h1>Profile</h1>
        </header>
        {authQuery.isLoading ||
        (session &&
          !profile &&
          (query.isFetching || query.isUninitialized)) ? (
          <div className="grid gap-5" role="status">
            <span className="sr-only">Loading profile</span>
            <Skeleton className="h-28 rounded-xl" />
            <div className="grid gap-6 md:grid-cols-[10rem_minmax(0,1fr)]">
              <Skeleton className="h-10 rounded-xl md:h-32" />
              <Skeleton className="h-56 rounded-xl" />
            </div>
          </div>
        ) : !session ? (
          <SettingsPanel title="Sign in to view profiles">
            <div className="p-4">
              <Button asChild size="sm" className={PROFILE_ACTION}>
                <Link to="/login">Sign in</Link>
              </Button>
            </div>
          </SettingsPanel>
        ) : unavailable ? (
          <SettingsPanel
            title={status === 403 ? "Private profile" : "Profile unavailable"}
          >
            <p className="flex items-center gap-2 px-4 py-3.5 text-sm text-ink-muted">
              <LockKeyhole className="size-4 shrink-0" aria-hidden /> This
              profile isn’t available to view.
            </p>
          </SettingsPanel>
        ) : profile ? (
          <ProfileContent
            key={isOwn ? "self" : publicUserId}
            profile={profile}
            isOwn={isOwn}
            publicUserId={publicUserId}
          />
        ) : (
          <SettingsPanel title="Couldn’t load this profile">
            <div className="p-4">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className={PROFILE_ACTION}
                onClick={() => void query.refetch()}
              >
                Try again
              </Button>
            </div>
          </SettingsPanel>
        )}
      </div>
    </div>
  );
}
