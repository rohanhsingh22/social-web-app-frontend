export type UserSummary = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  publicUserId?: string;
  role?: "user" | "moderator" | "admin";
  status?: "active" | "muted" | "banned" | "deleted";
  profilePicture?: ProfilePicture;
  toli?: ToliRef | null;
  // Scalar membership id. Session payloads may carry `toliId` without the
  // nested `toli` object — gates must check `toli ?? toliId`.
  toliId?: string | null;
};

export type Channel = {
  id: string;
  name: string;
  slug: string;
  type: "language" | "age" | "region" | "general" | "toli" | "city";
  onlineCount: number;
  isDefault?: boolean;
  isActive?: boolean;
  toli: ToliRef | null;
};

export type Toli = {
  id: string;
  name: string;
  description: string;
  motto: string;
  memberCount: number;
  avatars: string[];
};

export type ThoughtAuthor = {
  userId: string;
  publicUserId?: string;
  username: string;
  displayName: string;
  profilePicture: ProfilePicture;
  toli: ToliRef | null;
};

export type ChannelMessage = {
  voiceAudio?: string;
  id: string;
  channelId: string;
  sender: UserSummary;
  body: string;
  createdAt: string;
  status: "active" | "deleted" | "hidden" | "flagged";
};

export type ChannelReactionEmoji = import("@/lib/chat-emotes").ChatEmoteId | "thumbs_up" | "heart" | "laugh" | "wow" | "sad" | "fire";

export type ChannelReaction = {
  emoji: ChannelReactionEmoji;
  count: number;
  reacted: boolean;
};

export type ChannelHomeStatus = {
  online: boolean | null;
  homeMemberCount: number | null;
  homeAction: "invite" | "join" | null;
};

export type PageInfo = {
  hasMore: boolean;
  nextCursor: string | null;
};

export type ChannelMessagePage = {
  messages: ChannelMessage[];
  pageInfo: PageInfo;
  visibilityKey?: string;
};

export type DmConversationMember = {
  userId: string;
  isSelf: boolean;
  profile: {
    userId: string;
    publicUserId?: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    profilePicture: ProfilePicture;
    toli: ToliRef | null;
    bio: string | null;
    ageGroup: string | null;
    region: string | null;
    primaryLanguage: string | null;
  };
};

export type DmConversation = {
  id: string;
  type: "direct";
  createdAt: string;
  updatedAt: string;
  recipientOnline: boolean | null;
  unreadCount: number;
  otherUser: {
    userId: string;
    profile: DmConversationMember["profile"];
  };
  latestMessage: DirectMessage | null;
};

export type DmRecipientPresence = {
  online: boolean;
  offlineForSeconds: number | null;
};

export type ChatReaction = { count: number; reacted: boolean };

export type DirectMessage = {
  reaction?: ChatReaction;
  giftKey?: string;
  voiceAudio?: string;
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  status: "active" | "deleted" | "hidden" | "flagged";
  createdAt: string;
  sender: {
    id: string;
    profile: {
      publicUserId?: string;
      username: string;
      displayName: string;
      avatarUrl: string | null;
      profilePicture: ProfilePicture;
      toli: ToliRef | null;
    } | null;
  };
};

export type DmMessagePage = {
  conversation: {
    id: string;
    type: "direct";
    createdAt: string;
    updatedAt: string;
    members: Array<{
      userId: string;
      isSelf: boolean;
      profile: DmConversationMember["profile"];
    }>;
  };
  messages: DirectMessage[];
  pageInfo: PageInfo;
};

export type ConnectionState =
  | "not_connected"
  | "request_sent"
  | "request_received"
  | "connected"
  | "blocked";

export type ConnectionProfile = {
  username: string;
  displayName: string;
  publicUserId?: string;
  avatarUrl?: string;
  profilePicture: ProfilePicture;
  toli: ToliRef | null;
  bio?: string;
  ageGroup?: string;
  region?: string;
  primaryLanguage?: string;
};

export type ConnectionUser = {
  id: string;
  publicUserId?: string;
  profile: ConnectionProfile | null;
};

export type ConnectionRequest = {
  id: string;
  status: "pending" | "accepted" | "blocked" | "cancelled";
  requesterId: string;
  receiverId: string;
  createdAt: string;
  updatedAt: string;
  otherUser: ConnectionUser;
};

export type Connection = {
  id: string;
  status: "pending" | "accepted" | "blocked" | "cancelled";
  requesterId: string;
  receiverId: string;
  createdAt: string;
  updatedAt: string;
  otherUser: ConnectionUser;
};

export type CharacterConfig = {
  gender: "male" | "female";
  skinColor?: string;
  hairColor?: string;
  outfitColor?: string;
};

export const DEFAULT_CHARACTER_CONFIG: CharacterConfig = {
  gender: "female",
  skinColor: "#f5d0a9",
  hairColor: "#2c1a0e",
  outfitColor: "#3b82f6",
};

export type ProfilePicture = {
  type: "provider" | "toli";
  avatarUrl?: string | null;
  toliAvatarKey?: string | null;
};

export type ToliRef = {
  id: string;
  name: string;
};

export type ProfilePictureState = ProfilePicture & {
  toli: ToliRef | null;
};

export type Profile = UserSummary & {
  statusText?: string;
  statusExpiresAt?: string;
  pinnedThoughtId?: string;
  mutual?: { count: number; members: Array<{ publicUserId: string; displayName: string }> };
  displayNameChangedAt?: string;
  bio?: string;
  dob?: string;
  birthday?: { day: number; month: number };
  ageGroup?: string;
  region?: string;
  country?: string;
  state?: string;
  city?: string;
  gender?: string;
  characterConfig?: CharacterConfig;
  profilePicture: ProfilePicture;
  toli: ToliRef | null;
  primaryLanguage?: string;
  isComplete: boolean;
  publicUserId?: string;
  createdAt?: string;
};

export type SearchUserProfile = {
  username: string;
  displayName: string;
  publicUserId?: string;
  avatarUrl?: string;
  profilePicture: ProfilePicture;
  toli: ToliRef | null;
  bio?: string;
  ageGroup?: string;
  region?: string;
  primaryLanguage?: string;
};

export type SearchUserConnection = {
  id: string;
  status: "pending" | "accepted" | "rejected" | "blocked" | "cancelled";
  direction: "sent" | "received" | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};
export type SearchUserResult = {
  id: string;
  publicUserId?: string;
  profile: SearchUserProfile;
  connection: SearchUserConnection | null;
};

export type SearchUsersResponse = {
  query: string;
  users: SearchUserResult[];
};

export type ThoughtCounts = {
  likes: number;
  comments: number;
  shares: number;
};

export type ThoughtViewerState = {
  liked: boolean;
  shared: boolean;
  hidden: boolean;
};

export type Thought = {
  id: string;
  body: string;
  audience?: ThoughtAudience;
  status: "active" | "deleted" | "hidden" | "flagged";
  createdAt: string;
  author: ThoughtAuthor;
  counts: ThoughtCounts;
  viewer: ThoughtViewerState;
};

export type ThoughtAudience = "public" | "connections";

export type ThoughtPage = {
  thoughts: Thought[];
  pageInfo: PageInfo;
  // For You only: ranked-but-unserved ids to carry into the next request so
  // pagination never skips. Absent on other feeds.
  deferred?: string[];
};

export type ThoughtComment = {
  id: string;
  body: string;
  status: "active" | "deleted" | "hidden" | "flagged";
  createdAt: string;
  author: ThoughtAuthor;
};

export type ThoughtCommentPage = {
  thoughtId: string;
  comments: ThoughtComment[];
  pageInfo: PageInfo;
};

export type NotificationType =
  | "connection_request"
  | "connection_accepted"
  | "new_dm"
  | "channel_mention"
  | "gift_received"
  | "legal_notice";

export type Notification = {
  id: string;
  type: NotificationType;
  title: string;
  body?: string | null;
  metadata: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
  expiresAt?: string | null;
};

export type NotificationsPage = {
  notifications: Notification[];
  pageInfo: PageInfo;
  unreadCount: number;
};

export type AuthSession = {
  user: UserSummary;
  profile?: Profile;
  signInProvider?: "google" | "facebook";
};

// Hirotoli Home (Phase 9). Server state only — live voice/session state
// stays in React context/hooks, dialogs in local component state (#95).
export type HomeMemberRole = "OWNER" | "PARTICIPANT";

export type HomePresence = "online" | "offline";

export type HomeConnectionState =
  | "AVAILABLE"
  | "OFFLINE"
  | "MY_HOME"
  | "OTHER_HOME";

export type HomeMemberCharacter = {
  definitionId: string;
  loadout?: Record<string, unknown>;
};

export type HomeMember = {
  userId: string;
  publicUserId: string | null;
  displayName: string;
  avatarUrl?: string | null;
  profilePicture?: ProfilePicture;
  role: HomeMemberRole;
  presence: HomePresence;
  // Server-authoritative identity signals for the character identity card
  // (spec §22): never infer these from membership on the client. Absent on
  // solo/legacy payloads — the card derives safe fallbacks.
  isOwner?: boolean;
  isSelf?: boolean;
  connectionStatus?: string;
  // Null when the member never set a character — the renderer shows a
  // placeholder. Home-only by design; never add this to generic social
  // surfaces (backend spec #36).
  characterConfig: CharacterConfig | null;
  // New validated shape (additive): frontend prefers this when present,
  // falls back to characterConfig for legacy members.
  character?: HomeMemberCharacter | null;
  joinedAt: string;
};

export type HomeState = {
  id: string;
  ownerId: string;
  memberCount: number;
  members: HomeMember[];
};

export type HomeConnection = {
  userId: string;
  publicUserId: string | null;
  displayName: string;
  statusText?: string;
  statusExpiresAt?: string;
  avatarUrl?: string;
  profilePicture?: ProfilePicture;
  characterConfig: CharacterConfig | null;
  character?: HomeMemberCharacter | null;
  presence: HomePresence;
  offlineForSeconds: number | null;
  homeState: HomeConnectionState;
  homeMemberCount: number | null;
  canReceiveHomeInvites?: boolean;
  // Authoritative relationship state for the identity card (spec §22).
  connectionStatus?: string;
};

export type HomePrivacy = {
  hideHomeOnline: boolean;
  allowHomeInvites: boolean;
  homeInvitesConnectionsOnly: boolean;
};

export type HomeInvitationStatus =
  | "PENDING"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED"
  | "CANCELLED";

export type HomeInvitation = {
  id: string;
  homeId: string;
  inviterId: string;
  inviterName?: string;
  inviteeId: string;
  status: HomeInvitationStatus;
  expiresAt: string;
  respondedAt?: string | null;
};

export type HomeJoinRequestStatus =
  | "PENDING"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED";

export type HomeJoinRequest = {
  id: string;
  homeId: string;
  requesterId: string;
  requesterName?: string;
  targetMemberId: string;
  status: HomeJoinRequestStatus;
  expiresAt: string;
  respondedAt?: string | null;
};

export type HomeVoiceToken = {
  token: string;
  serverUrl: string;
  expiresAt: string;
};

export type HomeRenderEvent =
  | "render.webgl_unavailable"
  | "render.scene_failed"
  | "render.model_failed";

export type HomeClientEvent =
  | HomeRenderEvent
  | "voice.connected"
  | "voice.disconnected"
  | "voice.reconnected"
  | "voice.connect_failed";

export type LeaveHomeResult = {
  homeId: string;
  userId?: string;
  removedUserIds?: string[];
};
