export type DisappearTimer = 'off' | '30s' | '5m' | '1h' | 'on_close';

export type ConversationKind = 'direct' | 'group' | 'community';

export type MoodTag = '#JustTalk' | '#Vent' | '#NightOwl' | '#QuietCompany';

export type ReportReason =
  | 'sexual_harassment'
  | 'threat'
  | 'hate'
  | 'scam'
  | 'self_harm';

export type ReportMode = 'metadata' | 'capsule';

export interface SafetyReportReceipt {
  ok: boolean;
  reportId: string;
  mode: ReportMode;
  outcome: 'blocked' | 'rate-limited' | 'escalated' | 'logged';
  metadataExpiresAt: number;
  capsuleCreated: boolean;
  capsuleExpiresAt: number | null;
  capsuleMessageCount: number;
}

export interface RetentionPolicyRow {
  plane: string;
  dataType: string;
  retention: string;
  purpose: string;
}

export interface TransparencyReport {
  generatedAt: number;
  lastPurgeAt: number;
  activeSafetyTokens: number;
  activeTemporaryBans: number;
  rateLimitsTriggered: number;
  temporaryBansIssued: number;
  activeMetadataReports: number;
  totalMetadataReports: number;
  activeEncryptedCapsules: number;
  totalEncryptedCapsules: number;
  retentionPolicy: RetentionPolicyRow[];
}

export interface CrisisDetectionResult {
  crisisRisk: boolean;
  scamHint: string | null;
  piiHint: string | null;
}

export interface MessageReaction {
  emoji: string;
  count: number;
  reactedByMe: boolean;
}

export interface Message {
  id: string;
  sender: 'me' | 'peer' | 'system';
  senderLabel?: string;
  text: string;
  createdAt: number;
  expiresAt: number | null;
  reactions: MessageReaction[];
}

export interface Conversation {
  id: string;
  channelId?: string;
  isLiveChannel?: boolean;
  kind: ConversationKind;
  peerAlias: string;
  memberCount?: number;
  onlineCount?: number;
  members?: string[];
  avatarSeed: string;
  safetyHash: string;
  safetyNumbers: string[];
  isVerified: boolean;
  isOnline: boolean;
  isTyping: boolean;
  unreadCount: number;
  timer: DisappearTimer;
  sourceLabel: string;
  lastActivityAt: number;
  messages: Message[];
  replyScript: string[];
  replyCursor: number;
}

export interface VoiceCallState {
  active: boolean;
  conversationId: string | null;
  channelId?: string | null;
  peerAlias: string;
  startedAt: number;
  isMuted: boolean;
  isSpeaker: boolean;
  status?: 'connecting' | 'connected' | 'preview';
  remoteConnected?: boolean;
}

export interface SessionIdentity {
  alias: string;
  sessionCode: string;
  avatarSeed: string;
  createdAt: number;
}

export interface MoodRoomOption {
  tag: MoodTag;
  title: string;
  description: string;
  onlineHumans: number;
  samplePeers: {
    alias: string;
    openingLine: string;
    replies: string[];
  }[];
}

export type AppThemeId = 'pitch_black' | 'midnight_dark' | 'clean_light';

export type PrimaryColorId =
  | 'purple_pink'
  | 'neon_pink'
  | 'violet'
  | 'sky_blue'
  | 'mint_green'
  | 'amber'
  | 'coral';

export type NotificationContentMode = 'name_and_content' | 'name_only' | 'none';

export interface BlockedPeerEntry {
  id: string;
  alias: string;
  blockedAt: number;
}

export interface MessageRequestItem {
  id: string;
  channelId: string;
  peerAlias: string;
  avatarSeed: string;
  sourceLabel: string;
  previewText: string;
  receivedAt: number;
  isLiveChannel: boolean;
  timer: DisappearTimer;
}

export interface AppSettings {
  privacy: {
    voiceCalls: boolean;
    appLock: boolean;
    appLockPin: string | null;
    communityMessageRequests: boolean;
    readReceipts: boolean;
    typingIndicators: boolean;
    linkPreviews: boolean;
  };
  notifications: {
    pushNotifications: boolean;
    soundEffects: boolean;
    soundWhenOpen: boolean;
    contentMode: NotificationContentMode;
  };
  conversations: {
    autoTrimCommunities: boolean;
    autoplayAudio: boolean;
    blockedPeers: BlockedPeerEntry[];
  };
  appearance: {
    theme: AppThemeId;
    primaryColor: PrimaryColorId;
  };
}

