import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppLockScreen } from './components/AppLockScreen';
import { BrandLogo } from './components/BrandLogo';
import { ChatView } from './components/ChatView';
import { CrisisFlowModal, type CrisisModalMode } from './components/CrisisFlowModal';
import { LegalView, type LegalDocType } from './components/LegalView';
import { MinimalHeader } from './components/MinimalHeader';
import {
  CreateCommunityModal,
  CreateGroupModal,
  InviteFriendsModal,
  MoodRoomModal,
  NewMessageModal,
  ReportModal,
  SafetyHashModal,
  TipModal,
  WipeConfirmModal,
} from './components/Modals';
import { SettingsView } from './components/SettingsView';
import { UnifiedFeed } from './components/UnifiedFeed';
import { WelcomeScreen } from './components/WelcomeScreen';
import { useAuthSession } from './context/AuthSessionContext';
import {
  playMessageChime,
  triggerLocalNotification,
  useSettings,
} from './context/SettingsContext';
import {
  MOOD_ROOMS,
  createInitialConversations,
  generateSafetyBlocks,
  generateSafetyHash,
  getTimerDurationMs,
} from './data/mockHumanData';
import { agoraRtcService } from './services/agoraRtc';
import { sanitizeChannelId } from './services/agoraTokens';
import {
  cometChatService,
  sanitizeCometId,
  type CometChatIncomingSignal,
} from './services/cometChat';
import { checkSafetyRate, submitSafetyReport } from './services/safetyService';
import type {
  Conversation,
  ConversationKind,
  DisappearTimer,
  Message,
  MessageRequestItem,
  MoodTag,
  ReportReason,
  SafetyReportReceipt,
  VoiceCallState,
} from './types/chat';

interface ParsedInvite {
  channelId: string;
  kind: ConversationKind;
  name?: string;
}

function parseInviteFromUrl(): ParsedInvite | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const rawInvite = params.get('invite');
  if (!rawInvite) return null;
  const channelId = sanitizeChannelId(rawInvite);
  const rawKind = params.get('kind');
  const kind: ConversationKind =
    rawKind === 'group' || rawKind === 'community' ? rawKind : 'direct';
  const name = params.get('name')?.trim() || undefined;
  return { channelId, kind, name };
}

function slugMoodTag(tag: MoodTag): string {
  return tag.replace('#', '').toLowerCase();
}

function isCometGroupTarget(kind: ConversationKind, targetId: string): boolean {
  if (kind !== 'direct') return true;
  return (
    targetId.startsWith('ql-inv-') ||
    targetId.startsWith('ql-pair-') ||
    targetId.startsWith('ql-mood-') ||
    targetId.startsWith('ql-grp-') ||
    targetId.startsWith('ql-comm-')
  );
}

function createInitialMessageRequests(): MessageRequestItem[] {
  const now = Date.now();
  return [
    {
      id: 'req-comm-lumen',
      channelId: 'ql-req-lumen-19',
      peerAlias: 'Lumen-19',
      avatarSeed: 'Lumen-19-request',
      sourceLabel: 'Community · Night Owls & Insomnia',
      previewText: 'Saw your note in the room—want to switch to a quiet 1-on-1 thread?',
      receivedAt: now - 4 * 60 * 1000,
      isLiveChannel: false,
      timer: '5m',
    },
    {
      id: 'req-inv-cedar',
      channelId: 'ql-req-cedar-wav',
      peerAlias: 'Cedar.wav',
      avatarSeed: 'Cedar-wav-request',
      sourceLabel: 'Invite Link',
      previewText: 'Opened your Quietline invite link. Ready to chat whenever you are.',
      receivedAt: now - 17 * 60 * 1000,
      isLiveChannel: false,
      timer: '1h',
    },
  ];
}

function trimCommunityMessages(
  kind: ConversationKind,
  messages: Message[],
  enabled: boolean
): Message[] {
  if (!enabled || (kind !== 'group' && kind !== 'community')) return messages;
  if (messages.length <= 50) return messages;
  return messages.slice(-50);
}

export default function App() {
  const {
    config,
    isReady,
    isEntering,
    authError,
    session,
    enterAsGuest,
    updateAlias,
    wipeAndSignOut,
  } = useAuthSession();

  const { settings, isAppLocked, unlockApp, blockPeer, resetAllSettings } = useSettings();

  const [pendingInvite, setPendingInvite] = useState<ParsedInvite | null>(() =>
    parseInviteFromUrl()
  );
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    createInitialConversations()
  );
  const [messageRequests, setMessageRequests] = useState<MessageRequestItem[]>(() =>
    createInitialMessageRequests()
  );
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [cometConnected, setCometConnected] = useState(false);

  const [voiceCall, setVoiceCall] = useState<VoiceCallState>({
    active: false,
    conversationId: null,
    channelId: null,
    peerAlias: '',
    startedAt: 0,
    isMuted: false,
    isSpeaker: false,
    status: 'preview',
    remoteConnected: false,
  });

  // Modals & Full-Screen Views
  const [showNewMessageModal, setShowNewMessageModal] = useState(false);
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [showCreateCommunityModal, setShowCreateCommunityModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showMoodRoomModal, setShowMoodRoomModal] = useState(false);
  const [safetyModalConvId, setSafetyModalConvId] = useState<string | null>(null);
  const [reportModalConvId, setReportModalConvId] = useState<string | null>(null);
  const [crisisModal, setCrisisModal] = useState<{ open: boolean; mode: CrisisModalMode }>({
    open: false,
    mode: 'danger',
  });
  const [showTipModal, setShowTipModal] = useState(false);
  const [showWipeModal, setShowWipeModal] = useState(false);
  const [showSettings, setShowSettings] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.location.pathname === '/settings';
  });
  const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(() => {
    if (typeof window === 'undefined') return null;
    const path = window.location.pathname;
    if (path === '/privacy') return 'privacy';
    if (path === '/terms') return 'terms';
    if (path === '/safety') return 'safety';
    return null;
  });

  const pendingTimeoutsRef = useRef<number[]>([]);
  const activeConvIdRef = useRef<string | null>(null);
  const conversationsRef = useRef<Conversation[]>(conversations);
  const sessionRef = useRef(session);
  const settingsRef = useRef(settings);
  const moodQueueRef = useRef<{ tag: MoodTag; lobbyChannel: string } | null>(null);

  useEffect(() => {
    activeConvIdRef.current = activeConversationId;
  }, [activeConversationId]);

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // Enforce Auto-Trim Communities whenever toggled ON
  useEffect(() => {
    if (!settings.conversations.autoTrimCommunities) return;
    setConversations((prev) =>
      prev.map((c) => {
        const trimmed = trimCommunityMessages(c.kind, c.messages, true);
        return trimmed.length !== c.messages.length ? { ...c, messages: trimmed } : c;
      })
    );
  }, [settings.conversations.autoTrimCommunities]);

  // End active call if user disables Voice Calls in Privacy Settings
  useEffect(() => {
    if (!settings.privacy.voiceCalls && voiceCall.active) {
      void agoraRtcService.leaveVoiceCall();
      setVoiceCall({
        active: false,
        conversationId: null,
        channelId: null,
        peerAlias: '',
        startedAt: 0,
        isMuted: false,
        isSpeaker: false,
        status: 'preview',
        remoteConnected: false,
      });
    }
  }, [settings.privacy.voiceCalls, voiceCall.active]);

  // 1s live timer for disappearing messages (+ CometChat.deleteMessage purge on expiration)
  useEffect(() => {
    const id = window.setInterval(() => {
      const ts = Date.now();
      setNow(ts);

      const expiredIds: string[] = [];
      for (const conv of conversationsRef.current) {
        for (const m of conv.messages) {
          if (m.sender !== 'system' && m.expiresAt !== null && m.expiresAt <= ts) {
            expiredIds.push(m.id);
          }
        }
      }

      if (expiredIds.length > 0) {
        if (cometChatService.connected) {
          for (const msgId of expiredIds) {
            void cometChatService.deleteMessage(msgId);
          }
        }
        setConversations((prev) =>
          prev.map((conv) => {
            const filtered = conv.messages.filter(
              (m) => m.expiresAt === null || m.expiresAt > ts
            );
            return filtered.length !== conv.messages.length
              ? { ...conv, messages: filtered }
              : conv;
          })
        );
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      pendingTimeoutsRef.current.forEach((t) => window.clearTimeout(t));
      void agoraRtcService.leaveVoiceCall();
      void cometChatService.disconnect();
    };
  }, []);

  const openOrJoinChannelConversation = useCallback(
    async (opts: {
      channelId: string;
      kind: ConversationKind;
      peerAlias: string;
      timer: DisappearTimer;
      sourceLabel: string;
      systemNotice: string;
      isLiveChannel: boolean;
    }): Promise<Conversation> => {
      const safeChannel = sanitizeCometId(opts.channelId);
      const isGroup = isCometGroupTarget(opts.kind, safeChannel);
      let resolvedConv: Conversation | null = null;

      setConversations((prev) => {
        const existing = prev.find(
          (c) => sanitizeCometId(c.channelId || c.id) === safeChannel
        );
        if (existing) {
          resolvedConv = existing;
          return prev;
        }
        const ts = Date.now();
        const created: Conversation = {
          id: safeChannel,
          channelId: safeChannel,
          isLiveChannel: opts.isLiveChannel,
          kind: opts.kind,
          peerAlias: opts.peerAlias,
          memberCount: opts.kind === 'direct' ? undefined : 1,
          onlineCount: opts.kind === 'direct' ? undefined : 1,
          members: opts.kind === 'direct' ? undefined : ['You'],
          avatarSeed: `${opts.peerAlias}-${safeChannel}`,
          safetyHash: generateSafetyHash(),
          safetyNumbers: generateSafetyBlocks(),
          isVerified: false,
          isOnline: true,
          isTyping: false,
          unreadCount: 0,
          timer: opts.timer,
          sourceLabel: opts.sourceLabel,
          lastActivityAt: ts,
          messages: [
            {
              id: `sys-${ts}`,
              sender: 'system',
              text: opts.systemNotice,
              createdAt: ts,
              expiresAt: null,
              reactions: [],
            },
          ],
          replyScript: [],
          replyCursor: 0,
        };
        resolvedConv = created;
        return [created, ...prev];
      });

      if (cometChatService.connected) {
        if (isGroup) {
          const counts = await cometChatService.createOrJoinGroup(
            safeChannel,
            opts.peerAlias,
            true
          );
          if (counts) {
            setConversations((prev) =>
              prev.map((c) =>
                sanitizeCometId(c.channelId || c.id) === safeChannel
                  ? {
                      ...c,
                      memberCount: counts.memberCount,
                      onlineCount: counts.onlineCount,
                    }
                  : c
              )
            );
          }
        }
        const history = await cometChatService.fetchMessages(safeChannel, isGroup, opts.timer);
        if (history.length > 0) {
          setConversations((prev) =>
            prev.map((c) => {
              if (sanitizeCometId(c.channelId || c.id) !== safeChannel) return c;
              const existingIds = new Set(c.messages.map((m) => m.id));
              const merged = trimCommunityMessages(
                c.kind,
                [...c.messages, ...history.filter((h) => !existingIds.has(h.id))].sort(
                  (a, b) => a.createdAt - b.createdAt
                ),
                settingsRef.current.conversations.autoTrimCommunities
              );
              return { ...c, messages: merged };
            })
          );
        }
      }

      setActiveConversationId(safeChannel);
      return resolvedConv!;
    },
    []
  );

  // Wire CometChat global listeners & log in ephemerally when session starts
  useEffect(() => {
    if (!session) {
      setCometConnected(false);
      void cometChatService.disconnect();
      return;
    }

    cometChatService.setListeners({
      onConnectionChange: (connected) => {
        setCometConnected(connected);
      },
      onUserPresenceChange: (uid, online) => {
        const safeUid = sanitizeCometId(uid);
        setConversations((prev) =>
          prev.map((c) => {
            if (c.kind !== 'direct') return c;
            const target = sanitizeCometId(c.channelId || c.id);
            return target === safeUid ? { ...c, isOnline: online } : c;
          })
        );
      },
      onGroupCountChange: (guid, memberCount, onlineCount) => {
        const safeGuid = sanitizeCometId(guid);
        setConversations((prev) =>
          prev.map((c) => {
            if (sanitizeCometId(c.channelId || c.id) !== safeGuid) return c;
            return {
              ...c,
              memberCount: Math.max(1, memberCount),
              onlineCount: onlineCount ?? c.onlineCount ?? 1,
            };
          })
        );
      },
      onTypingChange: (targetId, _isGroup, isTyping) => {
        const safeTarget = sanitizeCometId(targetId);
        const allowTyping = settingsRef.current.privacy.typingIndicators;
        setConversations((prev) =>
          prev.map((c) =>
            sanitizeCometId(c.channelId || c.id) === safeTarget
              ? { ...c, isTyping: allowTyping ? isTyping : false }
              : c
          )
        );
      },
      onMessageDeleted: (messageId) => {
        setConversations((prev) =>
          prev.map((c) => {
            const filtered = c.messages.filter((m) => m.id !== messageId);
            return filtered.length !== c.messages.length ? { ...c, messages: filtered } : c;
          })
        );
      },
      onTextMessage: ({
        targetId,
        isGroup,
        senderId,
        senderAlias,
        messageId,
        text,
        timer,
        sentAt,
      }) => {
        const safeTarget = sanitizeCometId(targetId);
        const safeSender = sanitizeCometId(senderId);
        const currentSettings = settingsRef.current;

        // Drop incoming messages from blocked peers
        const isBlocked = currentSettings.conversations.blockedPeers.some(
          (p) => sanitizeCometId(p.id) === safeTarget || sanitizeCometId(p.id) === safeSender
        );
        if (isBlocked) return;

        const receivedAt = sentAt || Date.now();
        const isExisting = conversationsRef.current.some(
          (c) => sanitizeCometId(c.channelId || c.id) === safeTarget
        );

        // Route unsolicited 1-on-1 DMs to Message Requests when enabled
        if (!isGroup && !isExisting && currentSettings.privacy.communityMessageRequests) {
          setMessageRequests((prev) => {
            const nextReq: MessageRequestItem = {
              id: `req-${safeTarget}`,
              channelId: safeTarget,
              peerAlias: senderAlias,
              avatarSeed: `${senderAlias}-${safeTarget}`,
              sourceLabel: 'Direct Message Request',
              previewText: text,
              receivedAt,
              isLiveChannel: true,
              timer: timer || '5m',
            };
            const filtered = prev.filter((r) => r.channelId !== safeTarget);
            return [nextReq, ...filtered];
          });

          if (currentSettings.notifications.soundEffects && (document.hidden || currentSettings.notifications.soundWhenOpen)) {
            playMessageChime();
          }
          if (currentSettings.notifications.pushNotifications) {
            triggerLocalNotification(senderAlias, text, currentSettings.notifications.contentMode);
          }
          return;
        }

        const isThreadVisible =
          activeConvIdRef.current === safeTarget && typeof document !== 'undefined' && !document.hidden;

        if (
          currentSettings.notifications.soundEffects &&
          (!isThreadVisible || currentSettings.notifications.soundWhenOpen)
        ) {
          playMessageChime();
        }
        if (currentSettings.notifications.pushNotifications && !isThreadVisible) {
          triggerLocalNotification(senderAlias, text, currentSettings.notifications.contentMode);
        }
        if (activeConvIdRef.current === safeTarget && currentSettings.privacy.readReceipts && cometChatService.connected) {
          void cometChatService.markAsRead(safeTarget, isGroup);
        }

        setConversations((prev) => {
          const existingIdx = prev.findIndex(
            (c) => sanitizeCometId(c.channelId || c.id) === safeTarget
          );

          if (existingIdx === -1) {
            const activeTimer: DisappearTimer = timer || '5m';
            const durationMs = getTimerDurationMs(activeTimer);
            const isOpen = activeConvIdRef.current === safeTarget;
            const createdConv: Conversation = {
              id: safeTarget,
              channelId: safeTarget,
              isLiveChannel: true,
              kind: isGroup ? (safeTarget.startsWith('ql-comm-') ? 'community' : 'group') : 'direct',
              peerAlias: senderAlias,
              memberCount: isGroup ? 2 : undefined,
              onlineCount: isGroup ? 2 : undefined,
              members: isGroup ? ['You', senderAlias] : undefined,
              avatarSeed: `${senderAlias}-${safeTarget}`,
              safetyHash: generateSafetyHash(),
              safetyNumbers: generateSafetyBlocks(),
              isVerified: false,
              isOnline: true,
              isTyping: false,
              unreadCount: isOpen ? 0 : 1,
              timer: activeTimer,
              sourceLabel: isGroup ? 'Live Room' : '1-on-1 Direct',
              lastActivityAt: receivedAt,
              messages: [
                {
                  id: messageId,
                  sender: 'peer',
                  senderLabel: isGroup ? senderAlias : undefined,
                  text,
                  createdAt: receivedAt,
                  expiresAt: durationMs ? Date.now() + durationMs : null,
                  reactions: [],
                },
              ],
              replyScript: [],
              replyCursor: 0,
            };
            return [createdConv, ...prev];
          }

          return prev.map((c) => {
            if (sanitizeCometId(c.channelId || c.id) !== safeTarget) return c;
            if (c.messages.some((m) => m.id === messageId)) return c;

            const activeTimer = timer || c.timer;
            const durationMs = getTimerDurationMs(activeTimer);
            const incomingMsg: Message = {
              id: messageId,
              sender: 'peer',
              senderLabel: c.kind === 'direct' ? undefined : senderAlias,
              text,
              createdAt: receivedAt,
              expiresAt: durationMs ? Date.now() + durationMs : null,
              reactions: [],
            };
            const isOpen = activeConvIdRef.current === c.id;
            const updatedMessages = trimCommunityMessages(
              c.kind,
              [...c.messages, incomingMsg],
              currentSettings.conversations.autoTrimCommunities
            );

            return {
              ...c,
              isLiveChannel: true,
              isTyping: false,
              isOnline: true,
              peerAlias:
                c.kind === 'direct' &&
                (c.peerAlias.startsWith('Private ') || c.peerAlias.startsWith('Waiting in '))
                  ? senderAlias
                  : c.peerAlias,
              unreadCount: isOpen ? 0 : c.unreadCount + 1,
              lastActivityAt: receivedAt,
              messages: updatedMessages,
            };
          });
        });
      },
      onCustomSignal: (signal: CometChatIncomingSignal) => {
        const mySession = sessionRef.current;
        const safeTarget = sanitizeCometId(signal.targetId);

        if (signal.type === 'mood_seek' && moodQueueRef.current?.lobbyChannel === safeTarget) {
          if (!mySession || signal.senderId === sanitizeCometId(mySession.sessionCode)) return;
          const myUid = sanitizeCometId(mySession.sessionCode);
          if (myUid < signal.senderId) {
            const mood = (signal.data.mood as MoodTag) || moodQueueRef.current.tag;
            const pairChannel = sanitizeCometId(
              `ql-pair-${slugMoodTag(mood)}-${Date.now().toString(36)}`
            );
            const lobby = moodQueueRef.current.lobbyChannel;
            moodQueueRef.current = null;
            void cometChatService.sendCustomSignal(lobby, true, 'mood_pair', {
              targetUid: signal.senderId,
              channelId: pairChannel,
              peerAlias: mySession.alias,
              mood,
            });
            void cometChatService.leaveGroup(lobby);
            void openOrJoinChannelConversation({
              channelId: pairChannel,
              kind: 'direct',
              peerAlias: signal.senderAlias || `Peer-${signal.senderId.slice(-4)}`,
              timer: '5m',
              sourceLabel: mood,
              systemNotice: `Matched live with ${signal.senderAlias} in ${mood} · 100% Human`,
              isLiveChannel: true,
            });
          }
          return;
        }

        if (signal.type === 'mood_pair') {
          if (!mySession) return;
          const myUid = sanitizeCometId(mySession.sessionCode);
          if (signal.data.targetUid !== myUid) return;
          const lobby = moodQueueRef.current?.lobbyChannel;
          moodQueueRef.current = null;
          if (lobby) {
            void cometChatService.leaveGroup(lobby);
          }
          const pairChannel = String(signal.data.channelId || '');
          const mood = (signal.data.mood as MoodTag) || '#JustTalk';
          const peerAlias = String(signal.data.peerAlias || signal.senderAlias || 'Peer');
          if (pairChannel) {
            void openOrJoinChannelConversation({
              channelId: pairChannel,
              kind: 'direct',
              peerAlias,
              timer: '5m',
              sourceLabel: mood,
              systemNotice: `Matched live with ${peerAlias} in ${mood} · 100% Human`,
              isLiveChannel: true,
            });
          }
          return;
        }

        const receivedAt = Date.now();
        setConversations((prev) =>
          prev.map((c) => {
            if (sanitizeCometId(c.channelId || c.id) !== safeTarget) return c;

            if (signal.type === 'timer') {
              const nextTimer = (signal.data.timer as DisappearTimer) || c.timer;
              const durationMs = getTimerDurationMs(nextTimer);
              const notice: Message = {
                id: `sys-${receivedAt}`,
                sender: 'system',
                text: `${signal.senderAlias} set disappearing messages to ${nextTimer}`,
                createdAt: receivedAt,
                expiresAt: null,
                reactions: [],
              };
              return {
                ...c,
                timer: nextTimer,
                messages: [
                  ...c.messages.map((m) =>
                    m.sender === 'system'
                      ? m
                      : { ...m, expiresAt: durationMs ? receivedAt + durationMs : null }
                  ),
                  notice,
                ],
              };
            }

            if (signal.type === 'wipe') {
              return {
                ...c,
                messages: [
                  {
                    id: `sys-wipe-${receivedAt}`,
                    sender: 'system',
                    text: `${signal.senderAlias} wiped the conversation history`,
                    createdAt: receivedAt,
                    expiresAt: null,
                    reactions: [],
                  },
                ],
              };
            }

            if (signal.type === 'block') {
              if (activeConvIdRef.current === c.id) {
                setActiveConversationId(null);
              }
              if (isCometGroupTarget(c.kind, safeTarget)) {
                void cometChatService.leaveGroup(safeTarget);
              }
              return {
                ...c,
                isOnline: false,
                messages: [
                  {
                    id: `sys-block-${receivedAt}`,
                    sender: 'system',
                    text: 'This session was ended and closed.',
                    createdAt: receivedAt,
                    expiresAt: null,
                    reactions: [],
                  },
                ],
              };
            }

            return c;
          })
        );
      },
    });

    let cancelled = false;
    cometChatService.connect(session.sessionCode, session.alias).then(async (ok) => {
      if (cancelled || !ok) return;
      setCometConnected(true);
      const liveList = await cometChatService.fetchConversations();
      if (cancelled || liveList.length === 0) return;

      setConversations((prev) => {
        const existingIds = new Set(prev.map((c) => sanitizeCometId(c.channelId || c.id)));
        const fresh = liveList.filter(
          (item) => !existingIds.has(sanitizeCometId(item.channelId || item.id))
        );
        return fresh.length > 0 ? [...fresh, ...prev] : prev;
      });
    });

    return () => {
      cancelled = true;
    };
    // Only reconnect when session identity changes
  }, [session?.sessionCode, session?.alias, openOrJoinChannelConversation]);

  // Auto-join /?invite=uid|channelId once authenticated
  useEffect(() => {
    if (!session || !pendingInvite) return;
    const invite = pendingInvite;
    setPendingInvite(null);

    if (typeof window !== 'undefined' && window.location.search.includes('invite=')) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    const defaultName =
      invite.name ||
      (invite.kind === 'direct'
        ? `Peer ${invite.channelId.slice(-4)}`
        : `Channel ${invite.channelId.slice(-4)}`);

    const isDirectUserThread =
      invite.kind === 'direct' && !invite.channelId.startsWith('ql-inv-');

    void openOrJoinChannelConversation({
      channelId: invite.channelId,
      kind: invite.kind,
      peerAlias: defaultName,
      timer: '5m',
      sourceLabel: isDirectUserThread ? '1-on-1 Invite' : 'Invite Link',
      systemNotice: isDirectUserThread
        ? `Connected 1-on-1 direct chat with ${defaultName} · 100% Human`
        : `Joined private room (${invite.channelId}) · 100% Human`,
      isLiveChannel: true,
    });
  }, [session, pendingInvite, openOrJoinChannelConversation]);

  const visibleConversations = useMemo(() => {
    const blockedSet = new Set(
      settings.conversations.blockedPeers.map((p) => sanitizeCometId(p.id))
    );
    return conversations.filter(
      (c) => !blockedSet.has(sanitizeCometId(c.channelId || c.id))
    );
  }, [conversations, settings.conversations.blockedPeers]);

  const activeConversation = useMemo(
    () => visibleConversations.find((c) => c.id === activeConversationId) ?? null,
    [visibleConversations, activeConversationId]
  );

  const safetyModalConversation = useMemo(
    () => conversations.find((c) => c.id === safetyModalConvId) ?? null,
    [conversations, safetyModalConvId]
  );

  const reportModalConversation = useMemo(
    () => conversations.find((c) => c.id === reportModalConvId) ?? null,
    [conversations, reportModalConvId]
  );

  const handleEnterSession = async (alias: string, isAdultConfirmed: boolean) => {
    const created = await enterAsGuest(alias, isAdultConfirmed);
    if (created) {
      setConversations(createInitialConversations());
      setMessageRequests(createInitialMessageRequests());
      setActiveConversationId(null);
      setSearchQuery('');
    }
  };

  const handleSelectConversation = (id: string) => {
    setActiveConversationId(id);
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c))
    );
    const target = conversations.find((c) => c.id === id);
    if (target && cometChatService.connected) {
      const targetId = sanitizeCometId(target.channelId || target.id);
      const isGrp = isCometGroupTarget(target.kind, targetId);
      if (settings.privacy.readReceipts && target.isLiveChannel) {
        void cometChatService.markAsRead(targetId, isGrp);
      }
      if (isGrp) {
        void cometChatService.fetchGroupCounts(targetId).then((counts) => {
          if (!counts) return;
          setConversations((prev) =>
            prev.map((c) =>
              c.id === id
                ? { ...c, memberCount: counts.memberCount, onlineCount: counts.onlineCount }
                : c
            )
          );
        });
      }
      if (target.isLiveChannel) {
        void cometChatService.fetchMessages(targetId, isGrp, target.timer).then((history) => {
          if (history.length === 0) return;
          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== id) return c;
              const existingIds = new Set(c.messages.map((m) => m.id));
              const merged = trimCommunityMessages(
                c.kind,
                [...c.messages, ...history.filter((h) => !existingIds.has(h.id))].sort(
                  (a, b) => a.createdAt - b.createdAt
                ),
                settingsRef.current.conversations.autoTrimCommunities
              );
              return { ...c, messages: merged };
            })
          );
        });
      }
    }
  };

  const scheduleDemoPeerReply = (conversationId: string) => {
    const typingStart = window.setTimeout(() => {
      if (!settingsRef.current.privacy.typingIndicators) return;
      setConversations((prev) =>
        prev.map((c) => (c.id === conversationId ? { ...c, isTyping: true } : c))
      );
    }, 650);

    const replyDeliver = window.setTimeout(() => {
      const deliverAt = Date.now();
      let deliveredSender = '';
      let deliveredText = '';
      let deliveredConvKind: ConversationKind = 'direct';

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== conversationId || c.replyScript.length === 0) {
            return c.id === conversationId ? { ...c, isTyping: false } : c;
          }
          const idx = c.replyCursor % c.replyScript.length;
          const rawReply =
            c.replyScript[idx] ?? 'Got it—glad we can talk directly without any noise.';
          let senderLabel: string | undefined;
          let text = rawReply;
          if (c.kind !== 'direct' && rawReply.includes(': ')) {
            const splitIdx = rawReply.indexOf(': ');
            senderLabel = rawReply.slice(0, splitIdx);
            text = rawReply.slice(splitIdx + 2);
          }
          deliveredSender = senderLabel || c.peerAlias;
          deliveredText = text;
          deliveredConvKind = c.kind;
          const durationMs = getTimerDurationMs(c.timer);
          const replyMsg: Message = {
            id: `msg-${deliverAt}-${Math.random().toString(36).slice(2, 6)}`,
            sender: 'peer',
            senderLabel,
            text,
            createdAt: deliverAt,
            expiresAt: durationMs ? deliverAt + durationMs : null,
            reactions: [],
          };
          const updatedMsgs = trimCommunityMessages(
            c.kind,
            [...c.messages, replyMsg],
            settingsRef.current.conversations.autoTrimCommunities
          );
          const isOpen = activeConvIdRef.current === c.id;
          return {
            ...c,
            isTyping: false,
            unreadCount: isOpen ? 0 : c.unreadCount + 1,
            lastActivityAt: deliverAt,
            replyCursor: c.replyCursor + 1,
            messages: updatedMsgs,
          };
        })
      );

      if (deliveredText) {
        const s = settingsRef.current;
        const visibleThread =
          activeConvIdRef.current === conversationId && !document.hidden;
        if (s.notifications.soundEffects && (!visibleThread || s.notifications.soundWhenOpen)) {
          playMessageChime();
        }
        if (s.notifications.pushNotifications && (!visibleThread || deliveredConvKind === 'direct')) {
          if (!visibleThread) {
            triggerLocalNotification(deliveredSender, deliveredText, s.notifications.contentMode);
          }
        }
      }
    }, 2000);

    pendingTimeoutsRef.current.push(typingStart, replyDeliver);
  };

  const handleSendMessage = (conversationId: string, text: string) => {
    const sentAt = Date.now();
    const tempId = `msg-${sentAt}-${Math.random().toString(36).slice(2, 6)}`;
    const targetConv = conversations.find((c) => c.id === conversationId);

    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== conversationId) return c;
        const durationMs = getTimerDurationMs(c.timer);
        const newMsg: Message = {
          id: tempId,
          sender: 'me',
          text,
          createdAt: sentAt,
          expiresAt: durationMs ? sentAt + durationMs : null,
          reactions: [],
        };
        return {
          ...c,
          lastActivityAt: sentAt,
          messages: trimCommunityMessages(
            c.kind,
            [...c.messages, newMsg],
            settingsRef.current.conversations.autoTrimCommunities
          ),
        };
      })
    );

    if (targetConv && session && cometChatService.connected && targetConv.isLiveChannel) {
      const targetId = sanitizeCometId(targetConv.channelId || targetConv.id);
      const isGrp = isCometGroupTarget(targetConv.kind, targetId);
      void cometChatService
        .sendTextMessage(targetId, isGrp, text, targetConv.timer)
        .then((realId) => {
          if (!realId) return;
          setConversations((prev) =>
            prev.map((c) =>
              c.id === conversationId
                ? {
                    ...c,
                    messages: c.messages.map((m) => (m.id === tempId ? { ...m, id: realId } : m)),
                  }
                : c
            )
          );
        });
    } else if (targetConv && !targetConv.isLiveChannel && targetConv.replyScript.length > 0) {
      scheduleDemoPeerReply(conversationId);
    }
  };

  const handleTypingActivity = (conversationId: string, isTyping: boolean) => {
    if (!settingsRef.current.privacy.typingIndicators) return;
    if (!session || !cometChatService.connected) return;
    const targetConv = conversations.find((c) => c.id === conversationId);
    if (!targetConv || !targetConv.isLiveChannel) return;
    const targetId = sanitizeCometId(targetConv.channelId || targetConv.id);
    const isGrp = isCometGroupTarget(targetConv.kind, targetId);
    cometChatService.sendTyping(targetId, isGrp, isTyping);
  };

  const handleChangeTimer = (conversationId: string, timer: DisappearTimer) => {
    const updatedAt = Date.now();
    const durationMs = getTimerDurationMs(timer);
    const labelMap: Record<DisappearTimer, string> = {
      off: 'Off',
      '30s': '30 seconds',
      '5m': '5 minutes',
      '1h': '1 hour',
      on_close: 'On close',
    };

    const targetConv = conversations.find((c) => c.id === conversationId);

    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== conversationId) return c;
        const notice: Message = {
          id: `sys-${updatedAt}`,
          sender: 'system',
          text: `Disappearing messages set to ${labelMap[timer]}`,
          createdAt: updatedAt,
          expiresAt: null,
          reactions: [],
        };
        const updatedMsgs = c.messages.map((m) => {
          if (m.sender === 'system') return m;
          return {
            ...m,
            expiresAt: durationMs ? updatedAt + durationMs : null,
          };
        });
        return {
          ...c,
          timer,
          messages: [...updatedMsgs, notice],
        };
      })
    );

    if (targetConv && session && cometChatService.connected && targetConv.isLiveChannel) {
      const targetId = sanitizeCometId(targetConv.channelId || targetConv.id);
      const isGrp = isCometGroupTarget(targetConv.kind, targetId);
      void cometChatService.sendCustomSignal(targetId, isGrp, 'timer', { timer });
    }
  };

  const handleDeleteChat = (conversationId: string) => {
    const target = conversations.find((c) => c.id === conversationId);
    if (voiceCall.active && voiceCall.conversationId === conversationId) {
      void agoraRtcService.leaveVoiceCall();
      setVoiceCall({
        active: false,
        conversationId: null,
        channelId: null,
        peerAlias: '',
        startedAt: 0,
        isMuted: false,
        isSpeaker: false,
        status: 'preview',
        remoteConnected: false,
      });
    }
    if (target && session && cometChatService.connected && target.isLiveChannel) {
      const targetId = sanitizeCometId(target.channelId || target.id);
      const isGrp = isCometGroupTarget(target.kind, targetId);
      void cometChatService.sendCustomSignal(targetId, isGrp, 'wipe', {});
      if (isGrp) {
        void cometChatService.leaveGroup(targetId);
      }
    }
    setConversations((prev) => prev.filter((c) => c.id !== conversationId));
    if (activeConversationId === conversationId) {
      setActiveConversationId(null);
    }
  };

  const handleBlockBothSides = async (conversationId: string) => {
    const target = conversations.find((c) => c.id === conversationId);
    if (voiceCall.active && voiceCall.conversationId === conversationId) {
      void agoraRtcService.leaveVoiceCall();
      setVoiceCall({
        active: false,
        conversationId: null,
        channelId: null,
        peerAlias: '',
        startedAt: 0,
        isMuted: false,
        isSpeaker: false,
        status: 'preview',
        remoteConnected: false,
      });
    }
    if (target) {
      const blockId = sanitizeCometId(target.channelId || target.id);
      blockPeer(blockId, target.peerAlias);
    }
    if (target && session && cometChatService.connected && target.isLiveChannel) {
      const targetId = sanitizeCometId(target.channelId || target.id);
      const isGrp = isCometGroupTarget(target.kind, targetId);
      await cometChatService.sendCustomSignal(targetId, isGrp, 'block', {});
      if (isGrp) {
        await cometChatService.leaveGroup(targetId);
      }
    }
    setConversations((prev) => prev.filter((c) => c.id !== conversationId));
    if (activeConversationId === conversationId) {
      setActiveConversationId(null);
    }
  };

  const handleCreateDirectChat = (peerAlias: string, timer: DisappearTimer) => {
    const cleanInput = sanitizeCometId(peerAlias);
    const isLive = cometConnected || config.cometChatConfigured;

    void openOrJoinChannelConversation({
      channelId: cleanInput,
      kind: 'direct',
      peerAlias,
      timer,
      sourceLabel: '1-on-1 Direct',
      systemNotice: `Direct 1-on-1 chat with ${peerAlias} · 100% Human`,
      isLiveChannel: isLive,
    });
  };

  const handleCreateGroup = (
    groupName: string,
    memberAliases: string[],
    timer: DisappearTimer
  ) => {
    const createdAt = Date.now();
    const channelId = sanitizeCometId(
      `ql-grp-${groupName.toLowerCase().replace(/[^a-z0-9]/g, '')}-${createdAt.toString(36)}`
    );
    const totalHumans = memberAliases.length + 1;
    const firstSpeaker = memberAliases[0] ?? 'Maren_04';
    const isLive = cometConnected || config.cometChatConfigured;

    const newGroup: Conversation = {
      id: channelId,
      channelId,
      isLiveChannel: isLive,
      kind: 'group',
      peerAlias: groupName,
      memberCount: isLive ? 1 : totalHumans,
      onlineCount: 1,
      members: isLive ? ['You'] : [...memberAliases, 'You'],
      avatarSeed: `${groupName}-${createdAt}`,
      safetyHash: generateSafetyHash(),
      safetyNumbers: generateSafetyBlocks(),
      isVerified: true,
      isOnline: true,
      isTyping: false,
      unreadCount: 0,
      timer,
      sourceLabel: 'Encrypted Group',
      lastActivityAt: createdAt,
      messages: [
        {
          id: `sys-${createdAt}`,
          sender: 'system',
          text: isLive
            ? `Live group created — share invite link from ••• menu to add peers`
            : `Encrypted group created with ${memberAliases.join(', ')}`,
          createdAt,
          expiresAt: null,
          reactions: [],
        },
      ],
      replyScript: isLive
        ? []
        : [
            `${firstSpeaker}: Sounds good to everyone here!`,
            `${memberAliases[1] ?? firstSpeaker}: Ready whenever you are.`,
          ],
      replyCursor: 0,
    };

    setConversations((prev) => [newGroup, ...prev]);
    setActiveConversationId(newGroup.id);
    if (cometChatService.connected) {
      void cometChatService.createOrJoinGroup(channelId, groupName, true).then((counts) => {
        if (!counts) return;
        setConversations((prev) =>
          prev.map((c) =>
            c.id === channelId
              ? { ...c, memberCount: counts.memberCount, onlineCount: counts.onlineCount }
              : c
          )
        );
      });
    }
  };

  const handleCreateCommunity = (topicName: string, description: string) => {
    const createdAt = Date.now();
    const slug = topicName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'topic';
    const channelId = sanitizeCometId(`ql-comm-${slug}-${createdAt.toString(36)}`);
    const isLive = cometConnected || config.cometChatConfigured;

    const newCommunity: Conversation = {
      id: channelId,
      channelId,
      isLiveChannel: isLive,
      kind: 'community',
      peerAlias: topicName,
      memberCount: 1,
      onlineCount: 1,
      members: ['You'],
      avatarSeed: `${topicName}-${createdAt}`,
      safetyHash: generateSafetyHash(),
      safetyNumbers: generateSafetyBlocks(),
      isVerified: true,
      isOnline: true,
      isTyping: false,
      unreadCount: 0,
      timer: 'on_close',
      sourceLabel: 'Community · Topic Room',
      lastActivityAt: createdAt,
      messages: [
        {
          id: `sys-${createdAt}`,
          sender: 'system',
          text: `${topicName} · ${description}`,
          createdAt,
          expiresAt: null,
          reactions: [],
        },
      ],
      replyScript: isLive
        ? []
        : [
            'Alder-77: Just wandered into this community—great topic!',
            'Nora.m: Zero algorithmic noise here, love it.',
          ],
      replyCursor: 0,
    };

    setConversations((prev) => [newCommunity, ...prev]);
    setActiveConversationId(newCommunity.id);
    if (cometChatService.connected) {
      void cometChatService.createOrJoinGroup(channelId, topicName, true).then((counts) => {
        if (!counts) return;
        setConversations((prev) =>
          prev.map((c) =>
            c.id === channelId
              ? { ...c, memberCount: counts.memberCount, onlineCount: counts.onlineCount }
              : c
          )
        );
      });
    }
  };

  const handleOpenInviteChannel = async (channelId: string, timer: DisappearTimer) => {
    const rate = await checkSafetyRate('invite_create');
    if (!rate.allowed) {
      return;
    }
    const safeChannel = sanitizeCometId(channelId);
    void openOrJoinChannelConversation({
      channelId: safeChannel,
      kind: 'direct',
      peerAlias: `Private ${safeChannel.slice(-4)}`,
      timer,
      sourceLabel: 'Invite Link',
      systemNotice: `One-time invite room ready (${safeChannel}) — waiting for your friend to open the link`,
      isLiveChannel: cometConnected || config.cometChatConfigured,
    });
  };

  const handleMatchMoodHuman = async (tag: MoodTag): Promise<void> => {
    const rate = await checkSafetyRate('room_join');
    if (!rate.allowed) {
      throw new Error(rate.error);
    }
    const slug = slugMoodTag(tag);

    if (session && cometChatService.connected) {
      const lobbyInfo = await cometChatService.findOnlineMoodPeer(tag);
      const lobbyGuid = lobbyInfo?.lobbyGuid || sanitizeCometId(`ql-mood-${slug}`);
      moodQueueRef.current = { tag, lobbyChannel: lobbyGuid };

      const myUid = sanitizeCometId(session.sessionCode);
      if (lobbyInfo && lobbyInfo.uid && myUid < lobbyInfo.uid) {
        const pairChannel = sanitizeCometId(`ql-pair-${slug}-${Date.now().toString(36)}`);
        moodQueueRef.current = null;
        await cometChatService.sendCustomSignal(lobbyGuid, true, 'mood_pair', {
          targetUid: lobbyInfo.uid,
          channelId: pairChannel,
          peerAlias: session.alias,
          mood: tag,
        });
        await cometChatService.leaveGroup(lobbyGuid);
        await openOrJoinChannelConversation({
          channelId: pairChannel,
          kind: 'direct',
          peerAlias: lobbyInfo.alias,
          timer: '5m',
          sourceLabel: tag,
          systemNotice: `Matched live with ${lobbyInfo.alias} in ${tag} · 100% Human`,
          isLiveChannel: true,
        });
        return;
      }

      await cometChatService.sendCustomSignal(lobbyGuid, true, 'mood_seek', {
        senderId: myUid,
        senderAlias: session.alias,
        mood: tag,
      });

      await new Promise((resolve) => window.setTimeout(resolve, 1400));

      if (!moodQueueRef.current) return;

      await openOrJoinChannelConversation({
        channelId: lobbyGuid,
        kind: 'group',
        peerAlias: `${tag} Room`,
        timer: '5m',
        sourceLabel: tag,
        systemNotice: `Joined live ${tag} room — messages sent here reach anyone online in ${tag}`,
        isLiveChannel: true,
      });
      return;
    }

    // Preview fallback when CometChat keys are not yet configured
    await new Promise((resolve) => window.setTimeout(resolve, 450));
    const matchedAt = Date.now();
    const room = MOOD_ROOMS.find((r) => r.tag === tag) ?? MOOD_ROOMS[0];
    const candidate =
      room.samplePeers[Math.floor(Math.random() * room.samplePeers.length)];
    const defaultTimer: DisappearTimer = '5m';
    const durationMs = getTimerDurationMs(defaultTimer)!;

    const newConv: Conversation = {
      id: `conv-mood-${matchedAt}`,
      isLiveChannel: false,
      kind: 'direct',
      peerAlias: candidate.alias,
      avatarSeed: `${candidate.alias}-${matchedAt}`,
      safetyHash: generateSafetyHash(),
      safetyNumbers: generateSafetyBlocks(),
      isVerified: false,
      isOnline: true,
      isTyping: false,
      unreadCount: 0,
      timer: defaultTimer,
      sourceLabel: tag,
      lastActivityAt: matchedAt,
      messages: [
        {
          id: `sys-${matchedAt}`,
          sender: 'system',
          text: `Preview match with ${candidate.alias} in ${tag} · Configure CometChat keys for live P2P matching`,
          createdAt: matchedAt,
          expiresAt: null,
          reactions: [],
        },
        {
          id: `msg-${matchedAt}`,
          sender: 'peer',
          text: candidate.openingLine,
          createdAt: matchedAt,
          expiresAt: matchedAt + durationMs,
          reactions: [],
        },
      ],
      replyScript: candidate.replies,
      replyCursor: 0,
    };

    setConversations((prev) => [newConv, ...prev]);
    setActiveConversationId(newConv.id);
  };

  const handleToggleVerified = (id: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, isVerified: !c.isVerified } : c))
    );
  };

  const handleStartVoiceCall = async (conv: Conversation) => {
    if (!session) return;
    const rawTarget = sanitizeCometId(conv.channelId || conv.id);
    const channelId = isCometGroupTarget(conv.kind, rawTarget)
      ? sanitizeChannelId(rawTarget)
      : sanitizeChannelId(
          `ql-rtc-${[sanitizeCometId(session.sessionCode), rawTarget]
            .sort()
            .map((s) => s.slice(0, 24))
            .join('-')}`
        );
    setVoiceCall({
      active: true,
      conversationId: conv.id,
      channelId,
      peerAlias: conv.peerAlias,
      startedAt: Date.now(),
      isMuted: false,
      isSpeaker: false,
      status: 'connecting',
      remoteConnected: false,
    });

    const result = await agoraRtcService.joinVoiceCall(channelId, session.sessionCode, {
      onRemoteUserJoined: () => {
        setVoiceCall((prev) =>
          prev.active && prev.conversationId === conv.id
            ? { ...prev, remoteConnected: true }
            : prev
        );
      },
      onRemoteUserLeft: () => {
        setVoiceCall((prev) =>
          prev.active && prev.conversationId === conv.id
            ? { ...prev, remoteConnected: false }
            : prev
        );
      },
    });

    setVoiceCall((prev) =>
      prev.active && prev.conversationId === conv.id
        ? { ...prev, status: result }
        : prev
    );
  };

  const handleToggleMute = () => {
    setVoiceCall((prev) => {
      const nextMuted = !prev.isMuted;
      void agoraRtcService.setMuted(nextMuted);
      return { ...prev, isMuted: nextMuted };
    });
  };

  const handleToggleSpeaker = () => {
    setVoiceCall((prev) => {
      const nextSpeaker = !prev.isSpeaker;
      agoraRtcService.setSpeaker(nextSpeaker);
      return { ...prev, isSpeaker: nextSpeaker };
    });
  };

  const handleEndCall = () => {
    void agoraRtcService.leaveVoiceCall();
    setVoiceCall({
      active: false,
      conversationId: null,
      channelId: null,
      peerAlias: '',
      startedAt: 0,
      isMuted: false,
      isSpeaker: false,
      status: 'preview',
      remoteConnected: false,
    });
  };

  const handleToggleReaction = (
    conversationId: string,
    messageId: string,
    emoji: string
  ) => {
    let delta: 1 | -1 = 1;
    const targetConv = conversations.find((c) => c.id === conversationId);

    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== conversationId) return c;
        return {
          ...c,
          messages: c.messages.map((m) => {
            if (m.id !== messageId) return m;
            const existing = m.reactions.find((r) => r.emoji === emoji);
            if (!existing) {
              delta = 1;
              return {
                ...m,
                reactions: [...m.reactions, { emoji, count: 1, reactedByMe: true }],
              };
            }
            if (existing.reactedByMe) {
              delta = -1;
              const nextCount = existing.count - 1;
              return {
                ...m,
                reactions:
                  nextCount <= 0
                    ? m.reactions.filter((r) => r.emoji !== emoji)
                    : m.reactions.map((r) =>
                        r.emoji === emoji ? { ...r, count: nextCount, reactedByMe: false } : r
                      ),
              };
            }
            delta = 1;
            return {
              ...m,
              reactions: m.reactions.map((r) =>
                r.emoji === emoji ? { ...r, count: r.count + 1, reactedByMe: true } : r
              ),
            };
          }),
        };
      })
    );

    if (targetConv && cometChatService.connected && targetConv.isLiveChannel) {
      void cometChatService.toggleReaction(messageId, emoji, delta > 0);
    }
  };

  const handleDeleteMessage = (conversationId: string, messageId: string) => {
    const targetConv = conversations.find((c) => c.id === conversationId);
    if (targetConv?.isLiveChannel && cometChatService.connected) {
      void cometChatService.deleteMessage(messageId);
    }
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId
          ? { ...c, messages: c.messages.filter((m) => m.id !== messageId) }
          : c
      )
    );
  };

  const handleSubmitSafetyReport = async (params: {
    conversation: Conversation;
    reason: ReportReason;
    includeEvidence: boolean;
    alsoBlock: boolean;
  }): Promise<SafetyReportReceipt> => {
    const receipt = await submitSafetyReport({
      reason: params.reason,
      includeEvidence: params.includeEvidence,
      alsoBlocked: params.alsoBlock,
      messages: params.conversation.messages,
    });
    if (params.alsoBlock) {
      await handleBlockBothSides(params.conversation.id);
    }
    return receipt;
  };

  const handleWipeStay = () => {
    void agoraRtcService.leaveVoiceCall();
    if (cometChatService.connected) {
      for (const conv of conversationsRef.current) {
        if (!conv.isLiveChannel) continue;
        const targetId = sanitizeCometId(conv.channelId || conv.id);
        if (isCometGroupTarget(conv.kind, targetId)) {
          void cometChatService.leaveGroup(targetId);
        }
      }
    }
    setConversations([]);
    setMessageRequests([]);
    setActiveConversationId(null);
    setVoiceCall({
      active: false,
      conversationId: null,
      channelId: null,
      peerAlias: '',
      startedAt: 0,
      isMuted: false,
      isSpeaker: false,
      status: 'preview',
      remoteConnected: false,
    });
  };

  const handleWipeAndExit = async () => {
    handleWipeStay();
    await cometChatService.disconnect();
    await wipeAndSignOut();
  };

  const handleClearAllFromSettings = () => {
    resetAllSettings();
    setShowSettings(false);
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    void handleWipeAndExit();
  };

  const handleUpdateAliasFromSettings = async (newAlias: string) => {
    await updateAlias(newAlias);
    if (cometChatService.connected) {
      await cometChatService.updateAlias(newAlias);
    }
  };

  const handleAcceptRequest = (requestId: string) => {
    const req = messageRequests.find((r) => r.id === requestId);
    if (!req) return;
    setMessageRequests((prev) => prev.filter((r) => r.id !== requestId));
    setShowSettings(false);
    if (typeof window !== 'undefined' && window.location.pathname === '/settings') {
      window.history.pushState({}, '', '/');
    }

    const safeChannel = sanitizeCometId(req.channelId);
    const createdAt = req.receivedAt || Date.now();
    const durationMs = getTimerDurationMs(req.timer);

    setConversations((prev) => {
      if (prev.some((c) => sanitizeCometId(c.channelId || c.id) === safeChannel)) {
        return prev;
      }
      const acceptedConv: Conversation = {
        id: safeChannel,
        channelId: safeChannel,
        isLiveChannel: req.isLiveChannel,
        kind: 'direct',
        peerAlias: req.peerAlias,
        avatarSeed: req.avatarSeed,
        safetyHash: generateSafetyHash(),
        safetyNumbers: generateSafetyBlocks(),
        isVerified: false,
        isOnline: true,
        isTyping: false,
        unreadCount: 0,
        timer: req.timer,
        sourceLabel: req.sourceLabel,
        lastActivityAt: Date.now(),
        messages: [
          {
            id: `sys-req-${createdAt}`,
            sender: 'system',
            text: `Accepted request from ${req.peerAlias} · 100% Human`,
            createdAt: createdAt - 1000,
            expiresAt: null,
            reactions: [],
          },
          {
            id: `msg-req-${createdAt}`,
            sender: 'peer',
            text: req.previewText,
            createdAt,
            expiresAt: durationMs ? Date.now() + durationMs : null,
            reactions: [],
          },
        ],
        replyScript: [
          'Glad you accepted! Good to connect directly without any algorithmic noise.',
          'Whenever you want to wrap up, the disappearing timer handles everything.',
        ],
        replyCursor: 0,
      };
      return [acceptedConv, ...prev];
    });
    setActiveConversationId(safeChannel);
  };

  const handleDeclineRequest = (requestId: string) => {
    setMessageRequests((prev) => prev.filter((r) => r.id !== requestId));
  };

  const handleClearAllRequests = () => {
    setMessageRequests([]);
  };

  const handleGetDebugSnapshot = () => ({
    app: 'Quietline',
    exportedAt: new Date().toISOString(),
    sessionPrefix: session ? `${session.sessionCode.slice(0, 8)}...` : null,
    aliasLength: session?.alias.length ?? 0,
    relayStatus: {
      clerkConfigured: config.clerkConfigured,
      agoraConfigured: config.agoraConfigured,
      cometChatConfigured: config.cometChatConfigured,
      cometConnected,
    },
    counts: {
      activeConversations: visibleConversations.length,
      pendingRequests: messageRequests.length,
      blockedPeers: settings.conversations.blockedPeers.length,
    },
    preferences: {
      theme: settings.appearance.theme,
      primaryColor: settings.appearance.primaryColor,
      voiceCalls: settings.privacy.voiceCalls,
      appLockEnabled: settings.privacy.appLock,
      communityMessageRequests: settings.privacy.communityMessageRequests,
      readReceipts: settings.privacy.readReceipts,
      typingIndicators: settings.privacy.typingIndicators,
      linkPreviews: settings.privacy.linkPreviews,
      autoTrimCommunities: settings.conversations.autoTrimCommunities,
    },
    note: 'Sanitized diagnostics only. Zero plaintext messages or private keys included.',
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const path = window.location.pathname;
      if (path === '/privacy') setLegalDoc('privacy');
      else if (path === '/terms') setLegalDoc('terms');
      else if (path === '/safety') setLegalDoc('safety');
      else {
        setLegalDoc(null);
        setShowSettings(path === '/settings');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleOpenSettings = () => {
    setShowSettings(true);
    setLegalDoc(null);
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/settings');
    }
  };

  const handleCloseSettings = () => {
    setShowSettings(false);
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/');
    }
  };

  const handleNavigateLegal = (doc: LegalDocType) => {
    setLegalDoc(doc);
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', `/${doc}`);
    }
  };

  const handleCloseLegal = () => {
    setLegalDoc(null);
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', showSettings ? '/settings' : '/');
    }
  };

  if (legalDoc) {
    return (
      <>
        <LegalView
          docType={legalDoc}
          onBack={handleCloseLegal}
          onSwitchDoc={handleNavigateLegal}
          onOpenCrisisSupport={() => setCrisisModal({ open: true, mode: 'danger' })}
        />
        <CrisisFlowModal
          isOpen={crisisModal.open}
          mode={crisisModal.mode}
          onClose={() => setCrisisModal((prev) => ({ ...prev, open: false }))}
          onSwitchMode={(mode) => setCrisisModal({ open: true, mode })}
        />
      </>
    );
  }

  if (!isReady) {
    return (
      <div className="min-h-screen w-full bg-[var(--ql-bg)] text-[var(--ql-text)] flex items-center justify-center">
        <BrandLogo size="md" pulse />
      </div>
    );
  }

  if (!session) {
    return (
      <WelcomeScreen
        onEnter={handleEnterSession}
        isEntering={isEntering}
        error={authError}
        pendingInviteChannel={pendingInvite?.channelId ?? null}
        onNavigateLegal={handleNavigateLegal}
      />
    );
  }

  return (
    <div className="h-screen w-full overflow-hidden flex flex-col bg-[var(--ql-bg)] text-[var(--ql-text)]">
      {showSettings ? (
        <SettingsView
          session={session}
          config={config}
          cometConnected={cometConnected}
          messageRequests={messageRequests}
          onClose={handleCloseSettings}
          onUpdateAlias={handleUpdateAliasFromSettings}
          onOpenTipModal={() => setShowTipModal(true)}
          onNavigateLegal={handleNavigateLegal}
          onAcceptRequest={handleAcceptRequest}
          onDeclineRequest={handleDeclineRequest}
          onClearAllRequests={handleClearAllRequests}
          onClearAllData={handleClearAllFromSettings}
          onGetDebugSnapshot={handleGetDebugSnapshot}
        />
      ) : activeConversation ? (
        <ChatView
          conversation={activeConversation}
          now={now}
          voiceCall={voiceCall}
          onBack={() => setActiveConversationId(null)}
          onSendMessage={handleSendMessage}
          onTypingActivity={handleTypingActivity}
          onChangeTimer={handleChangeTimer}
          onDeleteChat={handleDeleteChat}
          onBlockBothSides={(id) => void handleBlockBothSides(id)}
          onOpenReportModal={(id) => setReportModalConvId(id)}
          onOpenCrisisFlow={(mode) => setCrisisModal({ open: true, mode })}
          onOpenSafetyModal={() => setSafetyModalConvId(activeConversation.id)}
          onStartVoiceCall={handleStartVoiceCall}
          onToggleMute={handleToggleMute}
          onToggleSpeaker={handleToggleSpeaker}
          onEndCall={handleEndCall}
          onToggleReaction={handleToggleReaction}
          onDeleteMessage={handleDeleteMessage}
        />
      ) : (
        <>
          <MinimalHeader
            session={session}
            searchQuery={searchQuery}
            pendingRequestsCount={messageRequests.length}
            onSearchChange={setSearchQuery}
            onOpenSettings={handleOpenSettings}
          />
          <UnifiedFeed
            conversations={visibleConversations}
            searchQuery={searchQuery}
            onSelectConversation={handleSelectConversation}
            onOpenNewMessage={() => setShowNewMessageModal(true)}
            onOpenCreateGroup={() => setShowCreateGroupModal(true)}
            onOpenCreateCommunity={() => setShowCreateCommunityModal(true)}
            onOpenInviteFriends={() => setShowInviteModal(true)}
            onOpenMoodRooms={() => setShowMoodRoomModal(true)}
          />
        </>
      )}

      {/* App Lock Screen (4-digit PIN) */}
      {isAppLocked && (
        <AppLockScreen
          onUnlock={unlockApp}
          onWipeAndReset={handleClearAllFromSettings}
        />
      )}

      {/* Floating Borderless Modals */}
      <NewMessageModal
        isOpen={showNewMessageModal}
        onClose={() => setShowNewMessageModal(false)}
        onCreateDirectChat={handleCreateDirectChat}
      />

      <CreateGroupModal
        isOpen={showCreateGroupModal}
        onClose={() => setShowCreateGroupModal(false)}
        onCreateGroup={handleCreateGroup}
      />

      <CreateCommunityModal
        isOpen={showCreateCommunityModal}
        onClose={() => setShowCreateCommunityModal(false)}
        onCreateCommunity={handleCreateCommunity}
      />

      <InviteFriendsModal
        isOpen={showInviteModal}
        onClose={() => setShowInviteModal(false)}
        sessionCode={session.sessionCode}
        alias={session.alias}
        onOpenInviteChannel={handleOpenInviteChannel}
      />

      <MoodRoomModal
        isOpen={showMoodRoomModal}
        onClose={() => setShowMoodRoomModal(false)}
        onMatchHuman={handleMatchMoodHuman}
      />

      <ReportModal
        conversation={reportModalConversation}
        onClose={() => setReportModalConvId(null)}
        onSubmitReport={handleSubmitSafetyReport}
      />

      <CrisisFlowModal
        isOpen={crisisModal.open}
        mode={crisisModal.mode}
        onClose={() => setCrisisModal((prev) => ({ ...prev, open: false }))}
        onSwitchMode={(mode) => setCrisisModal({ open: true, mode })}
      />

      <SafetyHashModal
        conversation={safetyModalConversation}
        onClose={() => setSafetyModalConvId(null)}
        onToggleVerified={handleToggleVerified}
      />

      <TipModal isOpen={showTipModal} onClose={() => setShowTipModal(false)} />

      <WipeConfirmModal
        isOpen={showWipeModal}
        onClose={() => setShowWipeModal(false)}
        onWipeStay={handleWipeStay}
        onWipeAndExit={() => void handleWipeAndExit()}
      />
    </div>
  );
}
