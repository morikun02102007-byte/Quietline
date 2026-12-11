import type {
  BaseMessage,
  CometChat as CometChatType,
  Conversation as CCConversation,
  CustomMessage,
  Group as CCGroup,
  GroupType,
  TextMessage,
  TypingIndicator,
  User as CCUser,
} from '@cometchat/chat-sdk-javascript';
import {
  generateSafetyBlocks,
  generateSafetyHash,
  getTimerDurationMs,
} from '../data/mockHumanData';
import type { Conversation, ConversationKind, DisappearTimer, Message, MoodTag } from '../types/chat';

export interface CometChatAuthResponse {
  configured: boolean;
  appId: string | null;
  region: string | null;
  uid: string;
  authToken: string | null;
}

export interface CometChatIncomingSignal {
  type: 'timer' | 'wipe' | 'block' | 'mood_seek' | 'mood_pair';
  targetId: string;
  isGroup: boolean;
  senderId: string;
  senderAlias: string;
  data: Record<string, unknown>;
}

export interface CometChatServiceListeners {
  onTextMessage: (params: {
    targetId: string;
    isGroup: boolean;
    senderId: string;
    senderAlias: string;
    messageId: string;
    text: string;
    timer?: DisappearTimer;
    sentAt: number;
  }) => void;
  onCustomSignal: (signal: CometChatIncomingSignal) => void;
  onTypingChange: (targetId: string, isGroup: boolean, isTyping: boolean) => void;
  onMessageDeleted: (messageId: string) => void;
  onGroupCountChange: (guid: string, memberCount: number, onlineCount?: number) => void;
  onUserPresenceChange: (uid: string, online: boolean) => void;
  onConnectionChange?: (connected: boolean) => void;
}

const LISTENER_ID = 'quietline-cometchat-listener';

export function sanitizeCometId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').replace(/-+/g, '-').slice(0, 60);
  return cleaned || `ql-${Date.now().toString(36)}`;
}

class CometChatService {
  private sdk: typeof CometChatType | null = null;
  private isLoggedIn = false;
  private currentUid: string | null = null;
  private currentAlias: string = 'Anon';
  private connectPromise: Promise<boolean> | null = null;
  private listeners: CometChatServiceListeners | null = null;

  public setListeners(listeners: CometChatServiceListeners | null): void {
    this.listeners = listeners;
  }

  public get connected(): boolean {
    return this.isLoggedIn && this.sdk !== null;
  }

  public async updateAlias(newAlias: string): Promise<void> {
    this.currentAlias = newAlias;
    if (!this.currentUid) return;
    try {
      await fetch('/api/cometchat/auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'Quietline',
        },
        body: JSON.stringify({
          uid: this.currentUid,
          sessionId: this.currentUid,
          alias: newAlias,
        }),
      });
    } catch {
      // Non-blocking
    }
  }

  public async markAsRead(targetId: string, isGroup: boolean): Promise<void> {
    if (!this.sdk || !this.isLoggedIn) return;
    try {
      const CometChat = this.sdk;
      const receiverType = isGroup ? CometChat.RECEIVER_TYPE.GROUP : CometChat.RECEIVER_TYPE.USER;
      const safeId = sanitizeCometId(targetId);
      const list = await new CometChat.MessagesRequestBuilder()
        .setLimit(1)
        [isGroup ? 'setGUID' : 'setUID'](safeId)
        .build()
        .fetchPrevious();
      const latest = list[list.length - 1];
      if (latest) {
        CometChat.markAsRead(latest.getId(), safeId, receiverType, latest.getSender()?.getUid?.());
      }
    } catch {
      // Ignore markAsRead errors
    }
  }

  public async connect(uid: string, alias: string): Promise<boolean> {
    if (typeof window === 'undefined') {
      return false;
    }

    const safeUid = sanitizeCometId(uid);
    this.currentAlias = alias;

    if (this.isLoggedIn && this.currentUid === safeUid && this.sdk) {
      return true;
    }
    if (this.connectPromise) {
      return this.connectPromise;
    }

    this.connectPromise = (async () => {
      try {
        const res = await fetch('/api/cometchat/auth', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'Quietline',
          },
          body: JSON.stringify({
            uid: safeUid,
            sessionId: safeUid,
            alias,
          }),
        });

        if (!res.ok) {
          console.info(`[CometChat] /api/cometchat/auth returned ${res.status}; running local preview mode.`);
          return false;
        }

        const authData = (await res.json()) as CometChatAuthResponse;
        if (!authData.configured || !authData.appId || !authData.region || !authData.authToken) {
          console.info('[CometChat] Keys not configured; messaging running in local preview mode.');
          return false;
        }

        const mod = await import('@cometchat/chat-sdk-javascript');
        const CometChat = mod.CometChat;

        const appSettings = new CometChat.AppSettingsBuilder()
          .subscribePresenceForAllUsers()
          .setRegion(authData.region)
          .autoEstablishSocketConnection(true)
          .build();

        await CometChat.init(authData.appId, appSettings);

        const existingUser = await CometChat.getLoggedinUser().catch(() => null);
        if (existingUser && existingUser.getUid() !== authData.uid) {
          await CometChat.logout().catch(() => {});
        }

        if (!existingUser || existingUser.getUid() !== authData.uid) {
          // CometChat SDK v4 uses CometChat.login(authToken)
          const ccAny = CometChat as unknown as {
            loginWithAuthToken?: (token: string) => Promise<CCUser>;
            login: (token: string) => Promise<CCUser>;
          };
          if (typeof ccAny.loginWithAuthToken === 'function') {
            await ccAny.loginWithAuthToken(authData.authToken);
          } else {
            await CometChat.login(authData.authToken);
          }
        }

        this.sdk = CometChat;
        this.currentUid = authData.uid;
        this.isLoggedIn = true;
        this.registerListeners(CometChat);
        this.listeners?.onConnectionChange?.(true);
        return true;
      } catch (err) {
        console.warn(
          '[CometChat] Initialization fell back to local preview mode:',
          err instanceof Error ? err.message : err
        );
        this.isLoggedIn = false;
        this.listeners?.onConnectionChange?.(false);
        return false;
      } finally {
        this.connectPromise = null;
      }
    })();

    return this.connectPromise;
  }

  private registerListeners(CometChat: typeof CometChatType): void {
    CometChat.removeMessageListener(LISTENER_ID);
    CometChat.removeGroupListener(LISTENER_ID);
    CometChat.removeUserListener(LISTENER_ID);

    CometChat.addMessageListener(
      LISTENER_ID,
      new CometChat.MessageListener({
        onTextMessageReceived: (message: TextMessage) => {
          const sender = message.getSender();
          const senderId = sender?.getUid?.() || '';
          if (!senderId || senderId === this.currentUid) return;

          const isGroup = message.getReceiverType() === CometChat.RECEIVER_TYPE.GROUP;
          const targetId = isGroup ? message.getReceiverId() : senderId;
          const meta = (message.getMetadata() || {}) as { timer?: DisappearTimer };

          this.listeners?.onTextMessage({
            targetId,
            isGroup,
            senderId,
            senderAlias: sender?.getName?.() || `Peer-${senderId.slice(-4)}`,
            messageId: String(message.getId()),
            text: message.getText() || '',
            timer: meta.timer,
            sentAt: (message.getSentAt() || Math.floor(Date.now() / 1000)) * 1000,
          });
        },
        onCustomMessageReceived: (message: CustomMessage) => {
          const sender = message.getSender();
          const senderId = sender?.getUid?.() || '';
          if (!senderId || senderId === this.currentUid) return;

          const isGroup = message.getReceiverType() === CometChat.RECEIVER_TYPE.GROUP;
          const targetId = isGroup ? message.getReceiverId() : senderId;
          const rawSubType = message.getType?.() || '';
          const customData = ((message.getCustomData?.() as Record<string, unknown>) || {});

          if (
            rawSubType === 'timer' ||
            rawSubType === 'wipe' ||
            rawSubType === 'block' ||
            rawSubType === 'mood_seek' ||
            rawSubType === 'mood_pair'
          ) {
            this.listeners?.onCustomSignal({
              type: rawSubType,
              targetId,
              isGroup,
              senderId,
              senderAlias: sender?.getName?.() || `Peer-${senderId.slice(-4)}`,
              data: customData,
            });
          }
        },
        onTypingStarted: (typingIndicator: TypingIndicator) => {
          const senderId = typingIndicator.getSender()?.getUid?.() || '';
          if (!senderId || senderId === this.currentUid) return;
          const isGroup = typingIndicator.getReceiverType() === CometChat.RECEIVER_TYPE.GROUP;
          const targetId = isGroup ? typingIndicator.getReceiverId() : senderId;
          this.listeners?.onTypingChange(targetId, isGroup, true);
        },
        onTypingEnded: (typingIndicator: TypingIndicator) => {
          const senderId = typingIndicator.getSender()?.getUid?.() || '';
          if (!senderId || senderId === this.currentUid) return;
          const isGroup = typingIndicator.getReceiverType() === CometChat.RECEIVER_TYPE.GROUP;
          const targetId = isGroup ? typingIndicator.getReceiverId() : senderId;
          this.listeners?.onTypingChange(targetId, isGroup, false);
        },
        onMessageDeleted: (message: BaseMessage) => {
          this.listeners?.onMessageDeleted(String(message.getId()));
        },
      })
    );

    CometChat.addGroupListener(
      LISTENER_ID,
      new CometChat.GroupListener({
        onGroupMemberJoined: (_action: unknown, _joinedUser: CCUser, joinedGroup: CCGroup) => {
          const guid = joinedGroup.getGuid();
          this.listeners?.onGroupCountChange(guid, joinedGroup.getMembersCount());
        },
        onGroupMemberLeft: (_action: unknown, _leftUser: CCUser, leftGroup: CCGroup) => {
          const guid = leftGroup.getGuid();
          this.listeners?.onGroupCountChange(guid, leftGroup.getMembersCount());
        },
      })
    );

    CometChat.addUserListener(
      LISTENER_ID,
      new CometChat.UserListener({
        onUserOnline: (onlineUser: CCUser) => {
          this.listeners?.onUserPresenceChange(onlineUser.getUid(), true);
        },
        onUserOffline: (offlineUser: CCUser) => {
          this.listeners?.onUserPresenceChange(offlineUser.getUid(), false);
        },
      })
    );
  }

  public async fetchConversations(): Promise<Conversation[]> {
    if (!this.sdk || !this.isLoggedIn) return [];
    try {
      const CometChat = this.sdk;
      const req = new CometChat.ConversationsRequestBuilder().setLimit(30).build();
      const ccList: CCConversation[] = await req.fetchNext();

      const mapped: Conversation[] = [];
      for (const ccConv of ccList) {
        const type = ccConv.getConversationType();
        const isGroup = type === CometChat.RECEIVER_TYPE.GROUP;
        const target = ccConv.getConversationWith();
        const lastMsg = ccConv.getLastMessage();

        if (isGroup) {
          const grp = target as CCGroup;
          const guid = grp.getGuid();
          if (guid.startsWith('ql-mood-')) continue;
          const kind: ConversationKind = guid.startsWith('ql-comm-') ? 'community' : 'group';
          const lastText =
            typeof lastMsg?.getText === 'function' ? String(lastMsg.getText()) : 'Live channel ready';
          const sentSec =
            typeof lastMsg?.getSentAt === 'function' ? Number(lastMsg.getSentAt()) : 0;

          mapped.push({
            id: guid,
            channelId: guid,
            isLiveChannel: true,
            kind,
            peerAlias: grp.getName() || guid,
            memberCount: Math.max(1, grp.getMembersCount() || 1),
            onlineCount: 1,
            members: ['You'],
            avatarSeed: `${grp.getName() || guid}-${guid}`,
            safetyHash: generateSafetyHash(),
            safetyNumbers: generateSafetyBlocks(),
            isVerified: true,
            isOnline: true,
            isTyping: false,
            unreadCount: ccConv.getUnreadMessageCount() || 0,
            timer: kind === 'community' ? 'on_close' : '1h',
            sourceLabel: kind === 'community' ? 'Community · Topic Room' : 'Encrypted Group',
            lastActivityAt: sentSec ? sentSec * 1000 : Date.now(),
            messages: lastText
              ? [
                  {
                    id: String(lastMsg?.getId?.() || `cc-${Date.now()}`),
                    sender: 'peer',
                    text: lastText,
                    createdAt: sentSec ? sentSec * 1000 : Date.now(),
                    expiresAt: null,
                    reactions: [],
                  },
                ]
              : [],
            replyScript: [],
            replyCursor: 0,
          });
        } else {
          const usr = target as CCUser;
          const peerUid = usr.getUid();
          const lastText =
            typeof lastMsg?.getText === 'function' ? String(lastMsg.getText()) : '';
          const sentSec =
            typeof lastMsg?.getSentAt === 'function' ? Number(lastMsg.getSentAt()) : 0;
          const lastSenderUid =
            typeof lastMsg?.getSender === 'function' ? lastMsg.getSender()?.getUid?.() : '';

          mapped.push({
            id: peerUid,
            channelId: peerUid,
            isLiveChannel: true,
            kind: 'direct',
            peerAlias: usr.getName() || `Peer-${peerUid.slice(-4)}`,
            avatarSeed: `${usr.getName() || peerUid}-${peerUid}`,
            safetyHash: generateSafetyHash(),
            safetyNumbers: generateSafetyBlocks(),
            isVerified: false,
            isOnline: usr.getStatus() === 'online',
            isTyping: false,
            unreadCount: ccConv.getUnreadMessageCount() || 0,
            timer: '5m',
            sourceLabel: '1-on-1 Direct',
            lastActivityAt: sentSec ? sentSec * 1000 : Date.now(),
            messages: lastText
              ? [
                  {
                    id: String(lastMsg?.getId?.() || `cc-${Date.now()}`),
                    sender: lastSenderUid === this.currentUid ? 'me' : 'peer',
                    text: lastText,
                    createdAt: sentSec ? sentSec * 1000 : Date.now(),
                    expiresAt: null,
                    reactions: [],
                  },
                ]
              : [],
            replyScript: [],
            replyCursor: 0,
          });
        }
      }

      return mapped;
    } catch {
      return [];
    }
  }

  public async fetchMessages(
    targetId: string,
    isGroup: boolean,
    timer: DisappearTimer
  ): Promise<Message[]> {
    if (!this.sdk || !this.isLoggedIn) return [];
    try {
      const CometChat = this.sdk;
      const safeId = sanitizeCometId(targetId);
      const builder = new CometChat.MessagesRequestBuilder().setLimit(30);
      if (isGroup) {
        builder.setGUID(safeId);
      } else {
        builder.setUID(safeId);
      }
      const list = await builder.build().fetchPrevious();
      const durationMs = getTimerDurationMs(timer);
      const result: Message[] = [];

      for (const item of list) {
        if (item.getCategory?.() !== 'message' || typeof (item as TextMessage).getText !== 'function') {
          continue;
        }
        const txtMsg = item as TextMessage;
        const sender = txtMsg.getSender();
        const senderUid = sender?.getUid?.() || '';
        const createdAt = (txtMsg.getSentAt() || Math.floor(Date.now() / 1000)) * 1000;
        const isMe = senderUid === this.currentUid;
        result.push({
          id: String(txtMsg.getId()),
          sender: isMe ? 'me' : 'peer',
          senderLabel: isGroup && !isMe ? sender?.getName?.() : undefined,
          text: txtMsg.getText() || '',
          createdAt,
          expiresAt: durationMs ? createdAt + durationMs : null,
          reactions: [],
        });
      }
      return result;
    } catch {
      return [];
    }
  }

  public async sendTextMessage(
    targetId: string,
    isGroup: boolean,
    text: string,
    timer: DisappearTimer
  ): Promise<string | null> {
    if (!this.sdk || !this.isLoggedIn) return null;
    try {
      const CometChat = this.sdk;
      const receiverType = isGroup ? CometChat.RECEIVER_TYPE.GROUP : CometChat.RECEIVER_TYPE.USER;
      const msg = new CometChat.TextMessage(sanitizeCometId(targetId), text, receiverType);
      msg.setMetadata({ timer, senderAlias: this.currentAlias });
      const sent = await CometChat.sendMessage(msg);
      return String(sent.getId());
    } catch (err) {
      console.warn('[CometChat] Send message error:', err);
      return null;
    }
  }

  public async sendCustomSignal(
    targetId: string,
    isGroup: boolean,
    signalType: CometChatIncomingSignal['type'],
    data: Record<string, unknown>
  ): Promise<boolean> {
    if (!this.sdk || !this.isLoggedIn) return false;
    try {
      const CometChat = this.sdk;
      const receiverType = isGroup ? CometChat.RECEIVER_TYPE.GROUP : CometChat.RECEIVER_TYPE.USER;
      const msg = new CometChat.CustomMessage(
        sanitizeCometId(targetId),
        receiverType,
        signalType,
        data
      );
      await CometChat.sendCustomMessage(msg);
      return true;
    } catch {
      return false;
    }
  }

  public sendTyping(targetId: string, isGroup: boolean, isTyping: boolean): void {
    if (!this.sdk || !this.isLoggedIn) return;
    try {
      const CometChat = this.sdk;
      const receiverType = isGroup ? CometChat.RECEIVER_TYPE.GROUP : CometChat.RECEIVER_TYPE.USER;
      const indicator = new CometChat.TypingIndicator(sanitizeCometId(targetId), receiverType);
      if (isTyping) {
        CometChat.startTyping(indicator);
      } else {
        CometChat.endTyping(indicator);
      }
    } catch {
      // Ignore typing errors
    }
  }

  public async deleteMessage(messageId: string): Promise<void> {
    if (!this.sdk || !this.isLoggedIn) return;
    // Only server-issued numeric/CometChat IDs can be deleted on CometChat
    if (messageId.startsWith('msg-') || messageId.startsWith('sys-')) return;
    try {
      await this.sdk.deleteMessage(messageId);
    } catch {
      // Ignore delete errors if already purged
    }
  }

  public async toggleReaction(messageId: string, emoji: string, add: boolean): Promise<void> {
    if (!this.sdk || !this.isLoggedIn) return;
    if (messageId.startsWith('msg-') || messageId.startsWith('sys-')) return;
    try {
      if (add) {
        await this.sdk.addReaction(messageId, emoji);
      } else {
        await this.sdk.removeReaction(messageId, emoji);
      }
    } catch {
      // Ignore reaction errors
    }
  }

  public async createOrJoinGroup(
    guid: string,
    name: string,
    isPublic = true
  ): Promise<{ memberCount: number; onlineCount: number } | null> {
    if (!this.sdk || !this.isLoggedIn) return null;
    const CometChat = this.sdk;
    const safeGuid = sanitizeCometId(guid);
    const groupType = (
      isPublic ? CometChat.GROUP_TYPE.PUBLIC : CometChat.GROUP_TYPE.PRIVATE
    ) as GroupType;

    try {
      let group: CCGroup | null = null;
      try {
        group = await CometChat.getGroup(safeGuid);
        if (!group.getHasJoined()) {
          group = await CometChat.joinGroup(safeGuid, groupType);
        }
      } catch {
        try {
          const newGroup = new CometChat.Group(safeGuid, name, groupType);
          group = await CometChat.createGroup(newGroup);
        } catch {
          group = await CometChat.joinGroup(safeGuid, groupType);
        }
      }

      const memberCount = Math.max(1, group?.getMembersCount?.() || 1);
      const onlineMap = (await CometChat.getOnlineGroupMemberCount([safeGuid]).catch(() => ({}))) as Record<
        string,
        number
      >;
      const onlineCount = Math.max(1, onlineMap[safeGuid] || 1);
      return { memberCount, onlineCount };
    } catch (err) {
      console.warn('[CometChat] createOrJoinGroup error:', err);
      return null;
    }
  }

  public async fetchGroupCounts(guid: string): Promise<{ memberCount: number; onlineCount: number } | null> {
    if (!this.sdk || !this.isLoggedIn) return null;
    try {
      const CometChat = this.sdk;
      const safeGuid = sanitizeCometId(guid);
      const grp = await CometChat.getGroup(safeGuid);
      const onlineMap = (await CometChat.getOnlineGroupMemberCount([safeGuid]).catch(() => ({}))) as Record<
        string,
        number
      >;
      return {
        memberCount: Math.max(1, grp.getMembersCount() || 1),
        onlineCount: Math.max(1, onlineMap[safeGuid] || 1),
      };
    } catch {
      return null;
    }
  }

  public async findOnlineMoodPeer(
    moodTag: MoodTag
  ): Promise<{ uid: string; alias: string; lobbyGuid: string } | null> {
    if (!this.sdk || !this.isLoggedIn) return null;
    try {
      const CometChat = this.sdk;
      const slug = moodTag.replace('#', '').toLowerCase();
      const lobbyGuid = sanitizeCometId(`ql-mood-${slug}`);
      await this.createOrJoinGroup(lobbyGuid, `${moodTag} Matchmaking`, true);

      const req = new CometChat.GroupMembersRequestBuilder(lobbyGuid).setLimit(20).build();
      const members = await req.fetchNext();
      const peer = members.find(
        (m) => m.getUid() !== this.currentUid && m.getStatus() === 'online'
      );

      if (peer) {
        return {
          uid: peer.getUid(),
          alias: peer.getName() || `Peer-${peer.getUid().slice(-4)}`,
          lobbyGuid,
        };
      }
      return { uid: '', alias: '', lobbyGuid };
    } catch {
      return null;
    }
  }

  public async leaveGroup(guid: string): Promise<void> {
    if (!this.sdk || !this.isLoggedIn) return;
    try {
      await this.sdk.leaveGroup(sanitizeCometId(guid));
    } catch {
      // Ignore leave errors
    }
  }

  public async disconnect(): Promise<void> {
    const CometChat = this.sdk;
    this.sdk = null;
    this.isLoggedIn = false;
    this.currentUid = null;
    this.listeners?.onConnectionChange?.(false);

    if (CometChat) {
      try {
        CometChat.removeMessageListener(LISTENER_ID);
        CometChat.removeGroupListener(LISTENER_ID);
        CometChat.removeUserListener(LISTENER_ID);
        await CometChat.logout();
      } catch {
        // Ignore teardown errors
      }
    }
  }
}

export const cometChatService = new CometChatService();
