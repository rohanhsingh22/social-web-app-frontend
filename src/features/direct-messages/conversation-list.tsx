import { cn } from "@/lib/utils";
import { PersonRow } from "@/components/common/person-row";
import { EmptyState } from "@/components/common/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useDmRecipientPresence } from "@/features/direct-messages/api";
import { formatPresence } from "@/lib/format-presence";
import type { DmConversation } from "@/types/domain";

export function ConversationList({
  conversations,
  userId,
  activeId,
  isLoading,
  onSelect,
}: {
  conversations: DmConversation[];
  userId: string | null;
  activeId?: string;
  isLoading: boolean;
  onSelect?: () => void;
}) {
  return (
    <div className="flex flex-col overflow-y-auto">
      {isLoading ? (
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
      ) : null}

      {!isLoading && conversations.length === 0 ? (
        <div className="p-4">
          <EmptyState
            title="No conversations yet"
            message="Accept a connection request to start chatting."
          />
        </div>
      ) : null}

      {!isLoading &&
        conversations.map((conversation) => (
          <ConversationRow
            key={conversation.id}
            conversation={conversation}
            userId={userId}
            active={activeId === conversation.id}
            onSelect={onSelect}
          />
        ))}
    </div>
  );
}

function ConversationRow({
  conversation,
  userId,
  active,
  onSelect,
}: {
  conversation: DmConversation;
  userId: string | null;
  active: boolean;
  onSelect?: () => void;
}) {
  const profile = conversation.otherUser.profile;
  const latest = conversation.latestMessage;
  const presenceQuery = useDmRecipientPresence(conversation.id, userId);
  const presence = presenceQuery.isError ? null : presenceQuery.currentData;
  const presenceLabel = presence
    ? formatPresence(presence.online, presence.offlineForSeconds)
    : null;

  return (
    <PersonRow
      user={profile}
      publicUserId={profile.publicUserId}
      rowLink={{
        to: `/messages/${conversation.id}`,
        onClick: onSelect,
        current: active,
      }}
      avatarSize={40}
      toliName={profile.toli?.name ?? null}
      secondary={
        <>
          {presenceLabel && (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  "mr-1 inline-block size-1.5 rounded-full align-middle",
                  presence?.online ? "bg-emerald-500" : "bg-ink-subtle",
                )}
              />
              {presenceLabel}
              <span aria-hidden="true"> · </span>
            </>
          )}
          {latest ? latest.body : "No messages yet"}
        </>
      }
      secondaryClassName="text-xs"
      trailing={
        latest ? (
          <time className="text-xs text-ink-subtle">
            {new Intl.DateTimeFormat("en", {
              hour: "numeric",
              minute: "2-digit",
            }).format(new Date(latest.createdAt))}
          </time>
        ) : undefined
      }
      className={cn(
        "rounded-xl px-3 py-3 text-sm transition-colors duration-150 hover:bg-surface-hover",
        active && "bg-brand-soft hover:bg-brand-soft",
      )}
    />
  );
}
