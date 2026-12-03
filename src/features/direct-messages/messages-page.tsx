import { Link, useParams } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state";
import { AppShell } from "@/components/layout/app-shell";
import { SectionPage } from "@/components/layout/section-page";
import { Button } from "@/components/ui/button";
import { useAuthSession } from "@/features/auth/api";
import { useDmConversations } from "@/features/direct-messages/api";
import { ConversationList } from "@/features/direct-messages/conversation-list";
import { DmThread } from "@/features/direct-messages/dm-thread";
import { SettingsPanel } from "@/features/settings/settings-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import "@/features/channels/chat-shell.css";

export function MessagesPage() {
  const authQuery = useAuthSession();
  const isLoggedIn = Boolean(authQuery.data);
  const userId = authQuery.data?.user?.id ?? null;

  const { conversationId } = useParams<{ conversationId?: string }>();

  const conversationsQuery = useDmConversations(userId);
  const conversations = conversationsQuery.currentData ?? [];
  const selectedConversation = conversations.find(
    ({ id }) => id === conversationId,
  );
  const conversationUnavailable = Boolean(
    conversationId && conversationsQuery.currentData && !selectedConversation,
  );

  if (authQuery.isLoading || !isLoggedIn) {
    return (
      <SectionPage title="Messages">
        {authQuery.isLoading ? (
          <div role="status">
            <span className="sr-only">Checking your session</span>
            <Skeleton className="h-36 rounded-xl" />
          </div>
        ) : (
          <SettingsPanel
            title="Sign in to view messages"
            description="Read and send private messages with your connections."
          >
            <div className="p-4">
              <Button asChild className="settings-action">
                <Link to="/login">Sign in</Link>
              </Button>
            </div>
          </SettingsPanel>
        )}
      </SectionPage>
    );
  }

  return (
    <AppShell>
      <section className="chat-background flex h-[calc(100dvh-4rem)] overflow-hidden lg:h-dvh">
        {/* Conversation list */}
        <aside className={cn(
          "channel-chat-roster w-full shrink-0 overflow-y-auto lg:w-80 lg:border-r",
          conversationId && "hidden lg:block",
        )}>
          <div className="channel-chat-header border-b p-4">
            <h1 className="text-xl font-bold text-ink">Messages</h1>
          </div>

          {conversationsQuery.isLoading && !conversations.length ? (
            <div className="space-y-1 p-2">
              {[1, 2, 3, 4, 5].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-3 rounded-lg px-3 py-3"
                >
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-3/5" />
                    <Skeleton className="h-3 w-4/5" />
                  </div>
                  <Skeleton className="h-3 w-10" />
                </div>
              ))}
            </div>
          ) : (
            <ConversationList
              conversations={conversations}
              userId={userId}
              activeId={conversationId}
              isLoading={conversationsQuery.isLoading}
            />
          )}
        </aside>

        {/* Chat thread / empty state */}
        <main className={cn("min-w-0 flex-1 overflow-hidden", !conversationId && "hidden lg:block")}>
          {conversationId && !conversationUnavailable ? (
            <DmThread
              conversationId={conversationId}
              recipient={selectedConversation?.otherUser.profile}
              unreadCount={selectedConversation?.unreadCount}
            />
          ) : (
            <div className="flex h-full min-h-0 flex-col items-center justify-center gap-3 p-6">
              <EmptyState
                title={
                  conversationUnavailable
                    ? "Conversation unavailable"
                    : "Select a conversation"
                }
                message="Choose a conversation from the list to start chatting."
                className="channel-chat-empty w-full max-w-sm"
              />
              {conversationUnavailable && (
                <Button asChild variant="outline" className="lg:hidden">
                  <Link to="/messages">Back to messages</Link>
                </Button>
              )}
            </div>
          )}
        </main>
      </section>
    </AppShell>
  );
}
