import { Button } from "@/components/ui/button";
import { VoicePlayer } from "@/components/chat/voice-composer";
import { ChatMessageText } from "@/components/chat/chat-emote";
import { Plus, ShieldCheck } from "lucide-react";
import { skipToken } from "@reduxjs/toolkit/query";
import { UserAvatar } from "@/components/common/user-avatar";
import { UserProfileMenu } from "@/components/common/user-profile-menu";
import { ToliBadge } from "@/components/toli/toli-badge";
import { DropdownMenuItem, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import { useAuthSession } from "@/features/auth/api";
import { cn } from "@/lib/utils";
import { useChannelMessageSenderPresenceQuery } from "@/rtk/channels/channels-api";
import type { ChannelHomeStatus, ChannelMessage, ChannelReaction } from "@/types/domain";
import { ChannelMessageBody } from "./channel-message-body";
import type { SetChannelReaction } from "./use-channel-socket";

type HomeAction = NonNullable<ChannelHomeStatus["homeAction"]>;

const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});

function MessageHomeActions({
  messageId,
  pending,
  onHomeAction,
}: {
  messageId: string;
  pending?: boolean;
  onHomeAction: (action: HomeAction) => void;
}) {
  const viewerId = useAuthSession().data?.user.id;
  const { currentData, isError } = useChannelMessageSenderPresenceQuery(
    viewerId ? { messageId, viewerId } : skipToken,
    { pollingInterval: 5_000 },
  );
  if (!currentData || isError) return null;
  const { homeAction, homeMemberCount } = currentData;

  return (
    <>
      {homeMemberCount !== null && (
        <DropdownMenuLabel className="text-xs font-normal text-ink-muted">
          {homeMemberCount} in Home
        </DropdownMenuLabel>
      )}
      {homeAction && (
        <DropdownMenuItem
          className="mt-1 min-h-8 cursor-pointer py-1.5 text-xs pointer-coarse:min-h-11"
          disabled={pending}
          onSelect={() => onHomeAction(homeAction)}
        >
          <Plus className="size-3.5 text-ink-muted" aria-hidden />
          {homeAction === "join" ? "Ask to join Home" : "Invite to Home"}
        </DropdownMenuItem>
      )}
    </>
  );
}

export function ChannelMessageRow({
  message,
  own,
  canGift,
  continuation,
  animateEntrance,
  onHomeAction,
  invitePending,
  onReport,
  reactions,
  setReaction,
}: {
  message: ChannelMessage;
  own: boolean;
  canGift?: boolean;
  continuation: boolean;
  animateEntrance: boolean;
  onHomeAction?: (action: HomeAction) => void;
  invitePending?: boolean;
  onReport?: (trigger: HTMLButtonElement) => void;
  reactions?: ChannelReaction[];
  setReaction?: SetChannelReaction;
}) {
  const { sender } = message;
  const date = new Date(message.createdAt);
  const time = Number.isNaN(date.getTime()) ? "" : timeFormat.format(date);

  return (
    <article
      className={cn(
        "flex items-start gap-2.5 sm:gap-3",
        own && "flex-row-reverse",
        continuation ? "mt-1" : "mt-4",
      )}
    >
      {continuation ? (
        <span className="w-9 shrink-0" aria-hidden />
      ) : (
        <UserProfileMenu
          user={sender}
          publicUserId={sender.publicUserId}
          toliName={sender.toli?.name}
          side={own ? "left" : "right"}
          giftMessageId={canGift && !own ? message.id : undefined}
          beforeProfile={
            onHomeAction && (
              <MessageHomeActions
                messageId={message.id}
                pending={invitePending}
                onHomeAction={onHomeAction}
              />
            )
          }
          trigger={
            <Button
              variant="plain"
              size="none"
              type="button"
              className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              aria-label={`Profile actions for ${sender.displayName}`}
            >
              <UserAvatar user={sender} size={36} />
            </Button>
          }
        />
      )}
      <div
        className={cn(
          "flex min-w-0 max-w-[calc(100%_-_3rem)] flex-col items-start sm:max-w-[79%]",
          own && "items-end",
        )}
      >
        {!continuation && (
          <header
            className={cn(
              "mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-xs",
              own && "justify-end",
            )}
          >
            <span className="break-all font-semibold text-ink">
              {own ? "You" : sender.displayName}
            </span>
            {sender.toli && <ToliBadge name={sender.toli.name} />}
            {sender.role && sender.role !== "user" && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-ink">
                <ShieldCheck className="size-3.5" aria-hidden />
                {sender.role}
              </span>
            )}
            {time && (
              <time
                className="tabular-nums text-ink-muted"
                dateTime={message.createdAt}
              >
                {time}
              </time>
            )}
          </header>
        )}
        <ChannelMessageBody
          messageId={message.id}
          reactions={reactions}
          setReaction={setReaction}
          onReport={onReport}
          own={own}
        >
          <p
            className={cn(
              "channel-message-bubble max-w-full rounded-2xl border px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]",
              !continuation && (own ? "rounded-tr-md" : "rounded-tl-md"),
              own && "channel-message-own",
              animateEntrance && "channel-message-enter",
            )}
            title={continuation ? time : undefined}
          >
            {continuation && time && (
              <time className="sr-only" dateTime={message.createdAt}>
                {time}{" "}
              </time>
            )}
            {message.voiceAudio ? <VoicePlayer audio={message.voiceAudio} /> : <ChatMessageText body={message.body} />}
          </p>
        </ChannelMessageBody>
      </div>
    </article>
  );
}
