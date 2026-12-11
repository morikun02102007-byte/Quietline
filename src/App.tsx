import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrandLogo } from './components/BrandLogo';
import { ChatView } from './components/ChatView';
import { CrisisFlowModal, type CrisisModalMode } from './components/CrisisFlowModal';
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
import { UnifiedFeed } from './components/UnifiedFeed';
import { WelcomeScreen } from './components/WelcomeScreen';
import { LegalView, type LegalDocType } from './components/LegalView';
import { useAuthSession } from './context/AuthSessionContext';
import {
  MOOD_ROOMS,
  createInitialConversations,
  generateSafetyBlocks,
  generateSafetyHash,
  getTimerDurationMs,
} from './data/mockHumanData';
import { agoraRtcService } from './services/agoraRtc';
import { agoraRtmService, type RtmPresenceSummary, type RtmWirePayload } from './services/agoraRtm';
import { sanitizeChannelId } from './services/agoraTokens';
import { checkSafetyRate, submitSafetyReport } from './services/safetyService';
import type {
  Conversation,
  ConversationKind,
  DisappearTimer,
  Message,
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

export default function App() {
  const {
    config,
    isReady,
    isEntering,
    authError,
    session,
    enterAsGuest,
    wipeAndSignOut,
  } = useAuthSession();

  const [pendingInvite, setPendingInvite] = useState<ParsedInvite | null>(() =>
    parseInviteFromUrl()
  );
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    createInitialConversations()
  );
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [rtmConnected, setRtmConnected] = useState(false);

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

  // Modals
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
  const sessionRef = useRef(session);
  const moodQueueRef = useRef<{ tag: MoodTag; lobbyChannel: string } | null>(null);

  useEffect(() => {
    activeConvIdRef.current = activeConversationId;
  }, [activeConversationId]);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  // 1s live timer for disappearing messages
  useEffect(() => {
    const id = window.setInterval(() => {
      const ts = Date.now();
      setNow(ts);
      setConversations((prev) => {
        let changed = false;
        const next = prev.map((conv) => {
          const filtered = conv.messages.filter(
            (m) => m.expiresAt === null || m.expiresAt > ts
          );
          if (filtered.length !== conv.messages.length) {
            changed = true;
            return { ...conv, messages: filtered };
          }
          return conv;
        });
        return changed ? next : prev;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      pendingTimeoutsRef.current.forEach((t) => window.clearTimeout(t));
      void agoraRtcService.leaveVoiceCall();
      void agoraRtmService.disconnect();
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
      const safeChannel = sanitizeChannelId(opts.channelId);
      let resolvedConv: Conversation | null = null;

      setConversations((prev) => {
        const existing = prev.find(
          (c) => (c.channelId || c.id) === safeChannel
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

      if (agoraRtmService.connected) {
        const summary = await agoraRtmService.subscribeChannel(safeChannel);
        if (summary) {
          setConversations((prev) =>
            prev.map((c) => {
              if ((c.channelId || c.id) !== safeChannel) return c;
              if (c.kind === 'direct') {
                return { ...c, isOnline: summary.onlineCount > 1 || c.isOnline };
              }
              return {
                ...c,
                onlineCount: summary.onlineCount,
                memberCount: Math.max(c.memberCount ?? 1, summary.onlineCount),
                members: summary.memberAliases,
              };
            })
          );
        }
      }

      setActiveConversationId(safeChannel);
      return resolvedConv!;
    },
    []
  );

  // Wire Agora RTM global listeners & connect when session starts
  useEffect(() => {
    if (!session) {
      setRtmConnected(false);
      void agoraRtmService.disconnect();
      return;
    }

    agoraRtmService.setListeners({
      onConnectionChange: (connected) => {
        setRtmConnected(connected);
      },
      onPresenceChange: (summary: RtmPresenceSummary) => {
        setConversations((prev) =>
          prev.map((c) => {
            const ch = sanitizeChannelId(c.channelId || c.id);
            if (ch !== summary.channelName) return c;
            if (c.kind === 'direct') {
              const remoteAliases = summary.memberAliases.filter((a) => a !== 'You');
              return {
                ...c,
                isOnline: summary.onlineCount > 1,
                peerAlias:
                  remoteAliases[0] &&
                  (c.peerAlias.startsWith('Private ') || c.peerAlias.startsWith('Waiting in '))
                    ? remoteAliases[0]
                    : c.peerAlias,
              };
            }
            return {
              ...c,
              onlineCount: summary.onlineCount,
              memberCount: Math.max(c.memberCount ?? 1, summary.onlineCount),
              members:
                summary.memberAliases.length > 0 ? summary.memberAliases : c.members,
            };
          })
        );
      },
      onMessage: (channelName: string, publisher: string, payload: RtmWirePayload) => {
        // Handle Mood Room matchmaking handoff
        if (payload.type === 'mood_seek' && moodQueueRef.current?.lobbyChannel === channelName) {
          const mySession = sessionRef.current;
          if (!mySession || publisher === mySession.sessionCode) return;
          // Deterministic tie-breaker so only one peer creates the pair channel
          if (mySession.sessionCode < publisher) {
            const pairChannel = sanitizeChannelId(
              `ql-pair-${slugMoodTag(payload.mood)}-${Date.now().toString(36)}`
            );
            const lobby = moodQueueRef.current.lobbyChannel;
            moodQueueRef.current = null;
            void agoraRtmService.publish(lobby, {
              type: 'mood_pair',
              targetUid: publisher,
              channelId: pairChannel,
              peerAlias: mySession.alias,
              mood: payload.mood,
            });
            void agoraRtmService.unsubscribeChannel(lobby);
            void openOrJoinChannelConversation({
              channelId: pairChannel,
              kind: 'direct',
              peerAlias: payload.senderAlias || `Peer-${publisher.slice(-4)}`,
              timer: '5m',
              sourceLabel: payload.mood,
              systemNotice: `Matched live with ${payload.senderAlias} in ${payload.mood} · 100% Human`,
              isLiveChannel: true,
            });
          }
          return;
        }

        if (payload.type === 'mood_pair') {
          const mySession = sessionRef.current;
          if (!mySession || payload.targetUid !== mySession.sessionCode) return;
          const lobby = moodQueueRef.current?.lobbyChannel;
          moodQueueRef.current = null;
          if (lobby) {
            void agoraRtmService.unsubscribeChannel(lobby);
          }
          void openOrJoinChannelConversation({
            channelId: payload.channelId,
            kind: 'direct',
            peerAlias: payload.peerAlias,
            timer: '5m',
            sourceLabel: payload.mood,
            systemNotice: `Matched live with ${payload.peerAlias} in ${payload.mood} · 100% Human`,
            isLiveChannel: true,
          });
          return;
        }

        // Standard conversation channel events
        const receivedAt = Date.now();
        setConversations((prev) =>
          prev.map((c) => {
            const ch = sanitizeChannelId(c.channelId || c.id);
            if (ch !== channelName) return c;

            if (payload.type === 'typing') {
              return { ...c, isTyping: payload.isTyping };
            }

            if (payload.type === 'timer') {
              const durationMs = getTimerDurationMs(payload.timer);
              const notice: Message = {
                id: `sys-${receivedAt}`,
                sender: 'system',
                text: `${payload.senderAlias} set disappearing messages to ${payload.timer}`,
                createdAt: receivedAt,
                expiresAt: null,
                reactions: [],
              };
              return {
                ...c,
                timer: payload.timer,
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

            if (payload.type === 'wipe') {
              return {
                ...c,
                messages: [
                  {
                    id: `sys-wipe-${receivedAt}`,
                    sender: 'system',
                    text: `${payload.senderAlias} wiped the conversation history`,
                    createdAt: receivedAt,
                    expiresAt: null,
                    reactions: [],
                  },
                ],
              };
            }

            if (payload.type === 'block') {
              if (activeConvIdRef.current === c.id) {
                setActiveConversationId(null);
              }
              void agoraRtmService.unsubscribeChannel(ch);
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

            if (payload.type === 'reaction') {
              return {
                ...c,
                messages: c.messages.map((m) => {
                  if (m.id !== payload.messageId) return m;
                  const existing = m.reactions.find((r) => r.emoji === payload.emoji);
                  if (!existing && payload.delta > 0) {
                    return {
                      ...m,
                      reactions: [
                        ...m.reactions,
                        { emoji: payload.emoji, count: 1, reactedByMe: false },
                      ],
                    };
                  }
                  if (!existing) return m;
                  const nextCount = existing.count + payload.delta;
                  return {
                    ...m,
                    reactions:
                      nextCount <= 0
                        ? m.reactions.filter((r) => r.emoji !== payload.emoji)
                        : m.reactions.map((r) =>
                            r.emoji === payload.emoji ? { ...r, count: nextCount } : r
                          ),
                  };
                }),
              };
            }

            if (payload.type === 'chat') {
              if (c.messages.some((m) => m.id === payload.messageId)) {
                return c;
              }
              const activeTimer = payload.timer || c.timer;
              const durationMs = getTimerDurationMs(activeTimer);
              const incomingMsg: Message = {
                id: payload.messageId,
                sender: 'peer',
                senderLabel: c.kind === 'direct' ? undefined : payload.senderAlias,
                text: payload.text,
                createdAt: payload.sentAt || receivedAt,
                expiresAt: durationMs ? receivedAt + durationMs : null,
                reactions: [],
              };
              const isOpen = activeConvIdRef.current === c.id;
              return {
                ...c,
                isTyping: false,
                isOnline: true,
                peerAlias:
                  c.kind === 'direct' &&
                  (c.peerAlias.startsWith('Private ') || c.peerAlias.startsWith('Waiting in '))
                    ? payload.senderAlias
                    : c.peerAlias,
                unreadCount: isOpen ? 0 : c.unreadCount + 1,
                lastActivityAt: receivedAt,
                messages: [...c.messages, incomingMsg],
              };
            }

            return c;
          })
        );
      },
    });

    let cancelled = false;
    agoraRtmService.connect(session.sessionCode, session.alias).then(async (ok) => {
      if (cancelled || !ok) return;
      setRtmConnected(true);
      // Subscribe active feed channels
      const currentChannels = conversations.map((c) => sanitizeChannelId(c.channelId || c.id));
      for (const ch of currentChannels) {
        await agoraRtmService.subscribeChannel(ch);
      }
    });

    return () => {
      cancelled = true;
    };
    // Only reconnect when session identity changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.sessionCode]);

  // Auto-join /?invite=channelId once authenticated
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
        ? `Private ${invite.channelId.slice(-4)}`
        : `Channel ${invite.channelId.slice(-4)}`);

    void openOrJoinChannelConversation({
      channelId: invite.channelId,
      kind: invite.kind,
      peerAlias: defaultName,
      timer: '5m',
      sourceLabel: 'Invite Link',
      systemNotice: `Joined private Agora channel (${invite.channelId}) · 100% Human`,
      isLiveChannel: true,
    });
  }, [session, pendingInvite, openOrJoinChannelConversation]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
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
    if (target && agoraRtmService.connected) {
      void agoraRtmService.subscribeChannel(target.channelId || target.id);
    }
  };

  const scheduleDemoPeerReply = (conversationId: string) => {
    const typingStart = window.setTimeout(() => {
      setConversations((prev) =>
        prev.map((c) => (c.id === conversationId ? { ...c, isTyping: true } : c))
      );
    }, 650);

    const replyDeliver = window.setTimeout(() => {
      const deliverAt = Date.now();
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
          return {
            ...c,
            isTyping: false,
            lastActivityAt: deliverAt,
            replyCursor: c.replyCursor + 1,
            messages: [...c.messages, replyMsg],
          };
        })
      );
    }, 2000);

    pendingTimeoutsRef.current.push(typingStart, replyDeliver);
  };

  const handleSendMessage = (conversationId: string, text: string) => {
    const sentAt = Date.now();
    const messageId = `msg-${sentAt}-${Math.random().toString(36).slice(2, 6)}`;
    const targetConv = conversations.find((c) => c.id === conversationId);

    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== conversationId) return c;
        const durationMs = getTimerDurationMs(c.timer);
        const newMsg: Message = {
          id: messageId,
          sender: 'me',
          text,
          createdAt: sentAt,
          expiresAt: durationMs ? sentAt + durationMs : null,
          reactions: [],
        };
        return {
          ...c,
          lastActivityAt: sentAt,
          messages: [...c.messages, newMsg],
        };
      })
    );

    if (targetConv && session && agoraRtmService.connected) {
      const ch = sanitizeChannelId(targetConv.channelId || targetConv.id);
      void agoraRtmService.publish(ch, {
        type: 'chat',
        messageId,
        senderAlias: session.alias,
        text,
        timer: targetConv.timer,
        sentAt,
      });
    } else if (targetConv && !targetConv.isLiveChannel && targetConv.replyScript.length > 0) {
      scheduleDemoPeerReply(conversationId);
    }
  };

  const handleTypingActivity = (conversationId: string, isTyping: boolean) => {
    if (!session || !agoraRtmService.connected) return;
    const targetConv = conversations.find((c) => c.id === conversationId);
    if (!targetConv) return;
    const ch = sanitizeChannelId(targetConv.channelId || targetConv.id);
    void agoraRtmService.publish(ch, {
      type: 'typing',
      senderAlias: session.alias,
      isTyping,
    });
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

    if (targetConv && session && agoraRtmService.connected) {
      void agoraRtmService.publish(sanitizeChannelId(targetConv.channelId || targetConv.id), {
        type: 'timer',
        senderAlias: session.alias,
        timer,
      });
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
    if (target) {
      const ch = sanitizeChannelId(target.channelId || target.id);
      if (session && agoraRtmService.connected) {
        void agoraRtmService.publish(ch, {
          type: 'wipe',
          senderAlias: session.alias,
        });
        void agoraRtmService.unsubscribeChannel(ch);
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
      const ch = sanitizeChannelId(target.channelId || target.id);
      if (session && agoraRtmService.connected) {
        await agoraRtmService.publish(ch, {
          type: 'block',
          senderAlias: session.alias,
        });
        await agoraRtmService.unsubscribeChannel(ch);
      }
    }
    setConversations((prev) => prev.filter((c) => c.id !== conversationId));
    if (activeConversationId === conversationId) {
      setActiveConversationId(null);
    }
  };

  const handleCreateDirectChat = (peerAlias: string, timer: DisappearTimer) => {
    const createdAt = Date.now();
    const channelId = sanitizeChannelId(`ql-dm-${createdAt.toString(36)}`);
    const isLive = rtmConnected || config.agoraConfigured;

    void openOrJoinChannelConversation({
      channelId,
      kind: 'direct',
      peerAlias,
      timer,
      sourceLabel: '1-on-1 Direct',
      systemNotice: `Direct encrypted channel with ${peerAlias} · 100% Human`,
      isLiveChannel: isLive,
    });
  };

  const handleCreateGroup = (
    groupName: string,
    memberAliases: string[],
    timer: DisappearTimer
  ) => {
    const createdAt = Date.now();
    const channelId = sanitizeChannelId(
      `ql-grp-${groupName.toLowerCase().replace(/[^a-z0-9]/g, '')}-${createdAt.toString(36)}`
    );
    const totalHumans = memberAliases.length + 1;
    const firstSpeaker = memberAliases[0] ?? 'Maren_04';
    const isLive = rtmConnected || config.agoraConfigured;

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
            ? `Live Agora group channel ready — share invite link from ••• menu to add peers`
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
    if (agoraRtmService.connected) {
      void agoraRtmService.subscribeChannel(channelId);
    }
  };

  const handleCreateCommunity = (topicName: string, description: string) => {
    const createdAt = Date.now();
    const slug = topicName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'topic';
    const channelId = sanitizeChannelId(`ql-comm-${slug}-${createdAt.toString(36)}`);
    const isLive = rtmConnected || config.agoraConfigured;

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
    if (agoraRtmService.connected) {
      void agoraRtmService.subscribeChannel(channelId);
    }
  };

  const handleOpenInviteChannel = async (channelId: string, timer: DisappearTimer) => {
    const rate = await checkSafetyRate('invite_create');
    if (!rate.allowed) {
      return;
    }
    const safeChannel = sanitizeChannelId(channelId);
    void openOrJoinChannelConversation({
      channelId: safeChannel,
      kind: 'direct',
      peerAlias: `Private ${safeChannel.slice(-4)}`,
      timer,
      sourceLabel: 'Invite Link',
      systemNotice: `One-time invite channel ready (${safeChannel}) — waiting for your friend to open the link`,
      isLiveChannel: rtmConnected || config.agoraConfigured,
    });
  };

  const handleMatchMoodHuman = async (tag: MoodTag): Promise<void> => {
    const rate = await checkSafetyRate('room_join');
    if (!rate.allowed) {
      throw new Error(rate.error);
    }
    const slug = slugMoodTag(tag);
    const lobbyChannel = sanitizeChannelId(`ql-mood-${slug}`);

    if (session && agoraRtmService.connected) {
      moodQueueRef.current = { tag, lobbyChannel };
      const presence = await agoraRtmService.subscribeChannel(lobbyChannel);
      const otherPeerId = presence?.occupantIds.find((id) => id !== session.sessionCode);

      if (otherPeerId && session.sessionCode < otherPeerId) {
        const pairChannel = sanitizeChannelId(`ql-pair-${slug}-${Date.now().toString(36)}`);
        const peerIndex = presence?.occupantIds.indexOf(otherPeerId) ?? -1;
        const peerAlias =
          (peerIndex >= 0 ? presence?.memberAliases[peerIndex] : undefined) ||
          `Peer-${otherPeerId.slice(-4)}`;
        moodQueueRef.current = null;
        await agoraRtmService.publish(lobbyChannel, {
          type: 'mood_pair',
          targetUid: otherPeerId,
          channelId: pairChannel,
          peerAlias: session.alias,
          mood: tag,
        });
        await agoraRtmService.unsubscribeChannel(lobbyChannel);
        await openOrJoinChannelConversation({
          channelId: pairChannel,
          kind: 'direct',
          peerAlias,
          timer: '5m',
          sourceLabel: tag,
          systemNotice: `Matched live with ${peerAlias} in ${tag} · 100% Human`,
          isLiveChannel: true,
        });
        return;
      }

      // Broadcast readiness in mood lobby and wait briefly for peer pair
      await agoraRtmService.publish(lobbyChannel, {
        type: 'mood_seek',
        senderId: session.sessionCode,
        senderAlias: session.alias,
        mood: tag,
      });

      await new Promise((resolve) => window.setTimeout(resolve, 1400));

      // If already paired during wait, exit cleanly
      if (!moodQueueRef.current) return;

      // Keep listening in lobby while opening a waiting room tab
      await openOrJoinChannelConversation({
        channelId: lobbyChannel,
        kind: 'direct',
        peerAlias: `${tag} Room`,
        timer: '5m',
        sourceLabel: tag,
        systemNotice: `Joined live ${tag} Agora channel — messages sent here reach anyone online in ${tag}`,
        isLiveChannel: true,
      });
      return;
    }

    // Preview fallback when Agora keys are not yet configured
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
          text: `Preview match with ${candidate.alias} in ${tag} · Configure Agora keys for live P2P matching`,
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
    const channelId = sanitizeChannelId(conv.channelId || conv.id);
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

    if (targetConv && agoraRtmService.connected) {
      void agoraRtmService.publish(sanitizeChannelId(targetConv.channelId || targetConv.id), {
        type: 'reaction',
        messageId,
        emoji,
        delta,
      });
    }
  };

  const handleDeleteMessage = (conversationId: string, messageId: string) => {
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
    setConversations([]);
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
    await agoraRtmService.disconnect();
    await wipeAndSignOut();
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const path = window.location.pathname;
      if (path === '/privacy') setLegalDoc('privacy');
      else if (path === '/terms') setLegalDoc('terms');
      else if (path === '/safety') setLegalDoc('safety');
      else setLegalDoc(null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleNavigateLegal = (doc: LegalDocType) => {
    setLegalDoc(doc);
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', `/${doc}`);
    }
  };

  const handleCloseLegal = () => {
    setLegalDoc(null);
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/');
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
      <div className="min-h-screen w-full bg-[#000000] text-[#FFFFFF] flex items-center justify-center">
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
    <div className="h-screen w-full overflow-hidden flex flex-col bg-[#000000] text-[#FFFFFF]">
      {activeConversation ? (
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
            onSearchChange={setSearchQuery}
            onOpenWipeModal={() => setShowWipeModal(true)}
            onOpenTipModal={() => setShowTipModal(true)}
            onNavigateLegal={handleNavigateLegal}
          />
          <UnifiedFeed
            conversations={conversations}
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
