import { Link } from "react-router-dom";
import { SectionPage } from "@/components/layout/section-page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SettingsPanel } from "@/features/settings/settings-panel";

export function ThoughtsSignIn({ loading }: { loading: boolean }) {
  return (
    <SectionPage title="Thoughts" description="Read and share short posts.">
      {loading ? (
        <div role="status">
          <span className="sr-only">Checking your session</span>
          <Skeleton className="h-36 rounded-xl" />
        </div>
      ) : (
        <SettingsPanel
          title="Sign in to view Thoughts"
          description="Read posts, leave replies, and share your own thoughts."
        >
          <div className="flex flex-wrap gap-2 p-4">
            <Button asChild className="settings-action">
              <Link to="/login">Sign in</Link>
            </Button>
            <Button asChild variant="outline" className="settings-action">
              <Link to="/">Browse public rooms</Link>
            </Button>
          </div>
        </SettingsPanel>
      )}
    </SectionPage>
  );
}
