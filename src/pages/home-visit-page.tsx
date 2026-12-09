import { lazy, Suspense, useEffect, useState } from "react";
import { ChevronRight, Heart, House, Languages, LockKeyhole, MapPin, Pin, UserRound } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { UserAvatar } from "@/components/common/user-avatar";
import { defaultHomeDisplay } from "@/components/home/home-display-preferences";
import { ToliBadge } from "@/components/toli/toli-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthSession } from "@/features/auth/api";
import { useHomeVisitQuery } from "@/rtk/home/home-api";
import type { HomeMember } from "@/types/domain";
import "./home-visit-page.css";

const HomeCharacterScene = lazy(() =>
  import("@/components/home/home-character-scene").then(({ HomeCharacterScene }) => ({
    default: HomeCharacterScene,
  })),
);

export default function HomeVisitPage() {
  const { publicUserId = "" } = useParams();
  const session = useAuthSession();
  const query = useHomeVisitQuery(publicUserId.toUpperCase(), {
    skip: !session.data || !publicUserId,
    refetchOnMountOrArgChange: true,
  });
  const visit = session.data && !query.isError ? query.currentData : undefined;
  const expiry = visit?.statusExpiresAt;
  const [expiredAt, setExpiredAt] = useState<string>();
  useEffect(() => {
    if (!expiry) return;
    const timer = window.setTimeout(() => setExpiredAt(expiry), Math.max(0, Date.parse(expiry) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [expiry]);

  const loading = session.isLoading || (!visit && query.isFetching);
  const status = query.error && "status" in query.error ? query.error.status : undefined;
  const unavailable = status === 403 || status === 404;
  const isOwn = visit?.publicUserId === session.data?.user.publicUserId;

  return (
    <>
      {loading ? (
        <div role="status" aria-label="Loading Home" className="home-visit-lobby">
          <Skeleton className="home-visit-scene size-full" />
        </div>
      ) : visit ? (
        <section className="home-visit-lobby" aria-labelledby="home-visit-title">
          <header className="home-visit-header">
            <div className="home-visit-nameplate home-visit-plaque">
              <UserAvatar user={visit} size={36} fallback="initial" />
              <div className="min-w-0">
                <h1 id="home-visit-title" className="wrap-anywhere text-sm leading-snug font-semibold sm:text-base">
                  {isOwn ? "Your Home preview" : `${visit.displayName}’s Home`}
                </h1>
                {visit.statusText && expiry !== expiredAt && (
                  <p className="home-visit-muted mt-0.5 wrap-anywhere text-xs">{visit.statusText}</p>
                )}
                {visit.bio && (
                  <p className="mt-1 line-clamp-2 wrap-anywhere text-xs leading-relaxed">{visit.bio}</p>
                )}
                {(visit.toli || visit.region || visit.primaryLanguage || visit.ageGroup) && (
                  <ul aria-label="Profile details" className="home-visit-muted mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                    {visit.toli && <li><ToliBadge name={visit.toli.name} /></li>}
                    {visit.region && (
                      <li className="flex min-w-0 items-center gap-1">
                        <MapPin className="size-3 shrink-0" aria-hidden />
                        <span className="sr-only">Region</span>
                        <span className="wrap-anywhere">{visit.region}</span>
                      </li>
                    )}
                    {visit.primaryLanguage && (
                      <li className="flex min-w-0 items-center gap-1">
                        <Languages className="size-3 shrink-0" aria-hidden />
                        <span className="sr-only">Primary language</span>
                        <span className="wrap-anywhere">{visit.primaryLanguage}</span>
                      </li>
                    )}
                    {visit.ageGroup && (
                      <li className="flex min-w-0 items-center gap-1">
                        <UserRound className="size-3 shrink-0" aria-hidden />
                        <span className="sr-only">Age group</span>
                        <span className="wrap-anywhere">{visit.ageGroup}</span>
                      </li>
                    )}
                  </ul>
                )}
              </div>
            </div>
            <Link
              to={isOwn ? "/settings?section=character" : `/profile/${encodeURIComponent(visit.publicUserId)}`}
              className="home-visit-action home-visit-plaque"
            >
              {isOwn ? <LockKeyhole className="size-4" aria-hidden /> : <UserRound className="size-4" aria-hidden />}
              <span>{isOwn ? "Home privacy" : "Visit profile"}</span>
            </Link>
          </header>
          <section aria-label="Home character" className="home-visit-scene">
            {visit.characterVisible ? (
              <Suspense fallback={<div role="status" className="home-visit-scene-message">Loading character…</div>}>
                <HomeCharacterScene
                  key={visit.publicUserId}
                  active
                  display={defaultHomeDisplay}
                  members={[{
                    userId: visit.publicUserId,
                    publicUserId: visit.publicUserId,
                    displayName: visit.displayName,
                    profilePicture: visit.profilePicture,
                    role: "OWNER",
                    presence: "online",
                    characterConfig: visit.characterConfig,
                    character: visit.character,
                    joinedAt: "",
                  } satisfies HomeMember]}
                  showcaseFallback={
                    <div className="home-visit-scene-message">
                      <UserAvatar user={visit} size={80} fallback="initial" />
                      <p>3D preview unavailable on this device.</p>
                    </div>
                  }
                />
              </Suspense>
            ) : (
              <div className="home-visit-scene-message">
                <LockKeyhole className="size-5" aria-hidden />
                <p>Character hidden by privacy settings.</p>
              </div>
            )}
          </section>
          {typeof visit.appreciationPoints === "number" && (
            <section className="home-visit-appreciation home-visit-plaque">
              <Heart className="home-visit-accent size-5 shrink-0" aria-hidden />
              <div>
                <h2 className="home-visit-muted text-xs font-medium">Appreciation points</h2>
                <p className="text-lg leading-tight font-semibold tabular-nums">
                  {visit.appreciationPoints.toLocaleString()}
                </p>
              </div>
            </section>
          )}
          <section className="home-visit-thoughts">
            <h2 className="home-visit-thoughts-title">Top Thoughts</h2>
            {visit.thoughts.length ? (
              <ul className="grid gap-1.5">
                {visit.thoughts.map((thought) => (
                  <li key={thought.id}>
                    <Link to={`/thoughts/${thought.id}`} className="home-visit-thought home-visit-plaque">
                      <div className="min-w-0">
                        <p className="line-clamp-2 wrap-anywhere whitespace-pre-line text-sm">{thought.body}</p>
                        <p className="home-visit-muted mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                          {thought.pinned && <span className="inline-flex items-center gap-1"><Pin className="home-visit-accent size-3" aria-hidden /> Pinned</span>}
                          <span className="inline-flex items-center gap-1"><Heart className="size-3" aria-hidden /> {thought.likeCount} {thought.likeCount === 1 ? "like" : "likes"}</span>
                        </p>
                      </div>
                      <ChevronRight className="home-visit-muted size-4 shrink-0" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="home-visit-plaque home-visit-muted px-3 py-2 text-xs">No public highlights yet.</p>
            )}
          </section>
        </section>
      ) : (
        <section className="grid justify-items-start gap-3 p-6 sm:p-8">
          <House className="size-6 text-ink-muted" aria-hidden />
          <h1 className="text-xl font-semibold text-ink">
            {!session.data ? "Sign in to visit Homes" : unavailable ? "This Home is unavailable" : "Couldn’t load this Home"}
          </h1>
          {!session.data ? (
            <Button asChild size="sm"><Link to="/login">Sign in</Link></Button>
          ) : unavailable ? (
            <Button asChild size="sm" variant="outline"><Link to="/home">Go to my Home</Link></Button>
          ) : (
            <Button size="sm" variant="outline" onClick={() => void query.refetch()}>Try again</Button>
          )}
        </section>
      )}
    </>
  );
}
