import { useState } from "react";
import { ArrowRight, Download } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { SectionPage, SectionScrollRegion } from "@/components/layout/section-page";
import { Button } from "@/components/ui/button";
import { useAuthSession } from "@/features/auth/api";
import { useLazyMyProfileQuery } from "@/rtk/profile/profile-api";
import { useLazyHomePrivacyQuery } from "@/rtk/home/home-api";
import { useLazyExportActivityQuery, useLazySettingsQuery, type ExportKind } from "@/rtk/settings/settings-api";
import { SettingsPanel } from "./settings-panel";
import { privacyPolicies } from "./privacy-policy-content";

export function YourDataPage() {
  const { pathname } = useLocation();
  const policy = privacyPolicies[pathname];

  return (
    <SectionPage
      title={policy?.title ?? "Your data & policies"}
      titleId="your-data-heading"
      action={policy && <Button variant="outline" asChild><Link to="/your-data">Your data & policies</Link></Button>}
    >
      <SectionScrollRegion labelledBy="your-data-heading">
        {policy ? (
          <article className="max-w-[72ch] space-y-6 pb-6">
            {(pathname === "/privacy" || pathname === "/terms") && (
              <p className="border-l-2 border-line pl-3 text-sm text-ink-muted">
                Preview copy pending publication.
              </p>
            )}
            {policy.sections.map(({ title, text, links }) => (
              <section key={title}>
                <h2 className="mb-1 text-lg font-semibold">{title}</h2>
                <p className="leading-7 text-ink-muted">{text}</p>
                {links && (
                  <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    {links.map(({ label, href }) => (
                      <li key={href}><a className="text-brand-ink underline" href={href}>{label}</a></li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </article>
        ) : (
          <div className="grid max-w-3xl gap-5 pb-6">
            <YourDataControls />
            <SettingsPanel title="Policies">
              <ul className="divide-y divide-line px-4">
                {Object.entries(privacyPolicies).map(([path, { title }]) => (
                  <li key={path}>
                    <Link className="flex min-h-12 items-center justify-between gap-3 text-sm font-semibold hover:underline" to={path}>
                      {title}
                      <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </SettingsPanel>
          </div>
        )}
      </SectionScrollRegion>
    </SectionPage>
  );
}

function YourDataControls() {
  const { data: session, isLoading } = useAuthSession();
  const signedIn = Boolean(session?.user);
  const [downloading, setDownloading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [getProfile] = useLazyMyProfileQuery();
  const [getSettings] = useLazySettingsQuery();
  const [getHomePrivacy] = useLazyHomePrivacyQuery();
  const [getActivity] = useLazyExportActivityQuery();

  async function collect(kind: ExportKind) {
    const items: unknown[] = [];
    let cursor: string | undefined;
    do {
      const page = await getActivity({ kind, cursor }).unwrap();
      items.push(...page.items);
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    return items;
  }

  async function download() {
    setDownloading(true);
    setFailed(false);
    try {
      const [currentProfile, currentSettings, homePrivacy, thoughts, comments, channelMessages, directMessages, homeMessages] = await Promise.all([
        getProfile().unwrap(),
        getSettings().unwrap(),
        getHomePrivacy().unwrap(),
        collect("thoughts"),
        collect("comments"),
        collect("channel-messages"),
        collect("direct-messages"),
        collect("home-messages"),
      ]);
      const exported = {
        exportedAt: new Date().toISOString(),
        profile: currentProfile,
        settings: { ...currentSettings, homePrivacy },
        thoughts, comments, channelMessages, directMessages, homeMessages,
      };
      const url = URL.createObjectURL(new Blob(
        [JSON.stringify(exported, null, 2)],
        { type: "application/json" },
      ));
      const link = document.createElement("a");
      link.href = url;
      link.download = "hirotoli-data.json";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setFailed(true);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <SettingsPanel title="Your information" description="Review your profile, update privacy choices, or download your profile, settings, and the Thoughts, comments, and messages you wrote.">
      <div className="grid gap-3 p-4">
        {signedIn ? (
          <>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" asChild><Link to="/profile">Open my profile</Link></Button>
              <Button variant="outline" asChild><Link to="/settings?section=privacy">Privacy settings</Link></Button>
              <Button variant="outline" asChild><Link to="/settings?section=account">Account settings</Link></Button>
            </div>
            <div>
              <Button onClick={() => void download()} disabled={downloading}>
                <Download aria-hidden />
                {downloading ? "Preparing download…" : "Download my data"}
              </Button>
            </div>
            {failed && <p role="alert" className="text-sm text-danger-ink">Couldn't prepare the download. Try again.</p>}
          </>
        ) : isLoading ? (
          <p role="status" className="text-sm text-ink-muted">Checking your session…</p>
        ) : (
          <p className="text-sm text-ink-muted"><Link className="font-semibold underline" to="/login">Sign in</Link> to manage your information.</p>
        )}
      </div>
    </SettingsPanel>
  );
}
