export type DisappearTimer = 'off' | '30s' | '5m' | '1h' | 'on_close';

export type ConversationKind = 'direct' | 'group' | 'community';

export type MoodTag = '#JustTalk' | '#Vent' | '#NightOwl' | '#QuietCompany';

export interface Attachment {
  id: string;
  kind: 'image' | 'file';
  name: string;
  sizeLabel: string;
  url: string;
  isWiped?: boolean;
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
  attachment?: Attachment;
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
