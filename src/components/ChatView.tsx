import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Ban,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Flag,
  Flame,
  HeartHandshake,
  LogOut,
  MoreVertical,
  Phone,
  ShieldAlert,
  ShieldCheck,
  SmilePlus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { REACTION_EMOJIS, TIMER_OPTIONS } from '../data/constants';
import { analyzeMessageSafety } from '../services/crisisDetector';
import type {
  Conversation,
  DisappearTimer,
  Message,
  VoiceCallState,
} from '../types/chat';
import { GeometricAvatar } from './GeometricAvatar';
import { VoiceCallBar } from './VoiceCallBar';

interface ChatViewProps {
  conversation: Conversation;
  now: number;
  voiceCall: VoiceCallState;
  onBack: () => void;
  onSendMessage: (conversationId: string, text: string) => void;
  onTypingActivity?: (conversationId: string, isTyping: boolean) => void;
  onChangeTimer: (conversationId: string, timer: DisappearTimer) => void;
  onDeleteChat: (conversationId: string) => void;
  onBlockBothSides: (conversationId: string) => void;
  onOpenReportModal: (conversationId: string) => void;
  onOpenCrisisFlow: (mode: 'danger' | 'grounding') => void;
  onOpenSafetyModal: () => void;
  onStartVoiceCall: (conversation: Conversation) => void;
  onToggleMute: () => void;
  onToggleSpeaker: () => void;
  onEndCall: () => void;
  onToggleReaction: (conversationId: string, messageId: string, emoji: string) => void;
  onDeleteMessage: (conversationId: string, messageId: string) => void;
}

function formatClockTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatRemaining(expiresAt: number, now: number): string {
  const diffSec = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const m = Math.floor(diffSec / 60);
  const s = diffSec % 60;
  if (m < 60) return s > 0 ? `${m}m ${s}s` : `${m}m`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return `${h}h ${remM}m`;
}

function extractSafePreviewUrl(text: string): { url: string; hostname: string } | null {
  const match = text.match(/https?:\/\/[^\s<>"')]+/i);
  if (!match) return null;
  try {
    const parsed = new URL(match[0]);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return { url: parsed.toString(), hostname: parsed.hostname };
  } catch {
    return null;
  }
}

export const ChatView: React.FC<ChatViewProps> = ({
  conversation,
  now,
  voiceCall,
  onBack,
  onSendMessage,
  onTypingActivity,
  onChangeTimer,
  onDeleteChat,
  onBlockBothSides,
  onOpenReportModal,
  onOpenCrisisFlow,
  onOpenSafetyModal,
  onStartVoiceCall,
  onToggleMute,
  onToggleSpeaker,
  onEndCall,
  onToggleReaction,
  onDeleteMessage,
}) => {
  const { settings } = useSettings();
  const [draft, setDraft] = useState('');
  const [showPeerPopover, setShowPeerPopover] = useState(false);
  const [showGroupMenu, setShowGroupMenu] = useState(false);
  const [showMembersList, setShowMembersList] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [openReactionMessageId, setOpenReactionMessageId] = useState<string | null>(null);
  const [dismissedCrisisConv, setDismissedCrisisConv] = useState<Record<string, boolean>>({});
  const [dismissedScamConv, setDismissedScamConv] = useState<Record<string, boolean>>({});
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);

  const showTyping = settings.privacy.typingIndicators && conversation.isTyping;
  const lastMessage = conversation.messages[conversation.messages.length - 1];
  const lastMessageId = lastMessage?.id;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation.id, conversation.messages.length, lastMessageId, showTyping]);

  useEffect(() => {
    setShowPeerPopover(false);
    setShowGroupMenu(false);
    setShowMembersList(false);
    setCopiedInvite(false);
    setOpenReactionMessageId(null);
  }, [conversation.id]);

  // Client-side on-device safety scan (never sent to server or AI)
  const safetySignals = useMemo(() => {
    let crisisRisk = false;
    let scamHint: string | null = null;
    let piiHint: string | null = null;

    const recentMessages = conversation.messages.filter((m) => m.sender !== 'system').slice(-6);
    for (const msg of recentMessages) {
      const res = analyzeMessageSafety(msg.text);
      if (res.crisisRisk) crisisRisk = true;
      if (res.scamHint && !scamHint) scamHint = res.scamHint;
      if (res.piiHint && !piiHint) piiHint = res.piiHint;
    }

    if (draft.trim().length > 0) {
      const draftCheck = analyzeMessageSafety(draft);
      if (draftCheck.crisisRisk) crisisRisk = true;
      if (draftCheck.piiHint && !piiHint) piiHint = draftCheck.piiHint;
    }

    return { crisisRisk, scamHint, piiHint };
  }, [conversation.messages, draft]);

  const showCrisisPrompt = safetySignals.crisisRisk && !dismissedCrisisConv[conversation.id];
  const cautionHint = safetySignals.scamHint || safetySignals.piiHint;
  const showCautionBanner = Boolean(cautionHint) && !dismissedScamConv[conversation.id];

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!onTypingActivity || !settings.privacy.typingIndicators) return;
    if (value.trim().length > 0) {
      onTypingActivity(conversation.id, true);
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = window.setTimeout(() => {
        onTypingActivity(conversation.id, false);
      }, 1500);
    } else {
      onTypingActivity(conversation.id, false);
    }
  };

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendMessage(conversation.id, trimmed);
    if (settings.privacy.typingIndicators) {
      onTypingActivity?.(conversation.id, false);
    }
    setDraft('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleCopyGroupInvite = () => {
    const ch = conversation.channelId || conversation.id;
    const url = `${window.location.origin}/?invite=${encodeURIComponent(ch)}&kind=${conversation.kind}&name=${encodeURIComponent(conversation.peerAlias)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 1800);
  };

  const isDirect = conversation.kind === 'direct';
  const showVoiceCallButton = isDirect && settings.privacy.voiceCalls;
  const isThisCallActive = voiceCall.active && voiceCall.conversationId === conversation.id;
  const totalMembers = conversation.memberCount ?? conversation.members?.length ?? 1;
  const onlineMembers = conversation.onlineCount ?? Math.min(totalMembers, 1);

  return (
    <div className="h-screen w-full flex flex-col bg-[var(--ql-bg)] text-[var(--ql-text)] relative overflow-hidden">
      {/* Borderless Header (Always-visible End & Wipe + Report + Controls) */}
      <header className="w-full px-3 sm:px-6 pt-3.5 pb-2.5 bg-[var(--ql-bg)] z-30 shrink-0">
        <div className="max-w-3xl mx-auto h-10 flex items-center justify-between gap-2 relative">
          {/* Left: Back Arrow + Always-Visible End & Wipe Button */}
          <div className="flex items-center gap-1.5 shrink-0 z-10">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to main list"
              className="w-9 h-9 -ml-1 rounded-full border-none outline-none hover:bg-[var(--ql-card)] text-[var(--ql-text)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => onDeleteChat(conversation.id)}
              title="End & Wipe this session immediately"
              className="h-8 px-2.5 rounded-full border-none outline-none bg-[var(--ql-danger-surface)] hover:bg-[var(--ql-danger-hover)] text-[11px] font-semibold text-[var(--ql-accent)] inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
            >
              <Flame className="w-3 h-3" />
              <span>End &amp; Wipe</span>
            </button>
          </div>

          {/* Center: Peer or Room Title */}
          {isDirect ? (
            <div className="hidden sm:flex absolute left-1/2 -translate-x-1/2 flex-col items-center justify-center max-w-[44%] pointer-events-none">
              <div className="flex items-center gap-2 max-w-full">
                <h1 className="text-[15px] font-semibold tracking-tight text-[var(--ql-text)] truncate">
                  {conversation.peerAlias}
                </h1>
                {conversation.isOnline && (
                  <span
                    aria-label="Online"
                    style={{
                      backgroundColor: 'var(--ql-accent)',
                      boxShadow: 'var(--ql-accent-glow)',
                    }}
                    className="w-2 h-2 rounded-full shrink-0"
                  />
                )}
              </div>
              {showTyping && (
                <span className="text-[11px] text-[var(--ql-accent)] font-medium leading-none mt-0.5">
                  typing...
                </span>
              )}
            </div>
          ) : (
            <div className="hidden sm:flex absolute left-1/2 -translate-x-1/2 flex-col items-center justify-center max-w-[46%] pointer-events-none text-center">
              <h1 className="text-[15px] font-semibold tracking-tight text-[var(--ql-text)] truncate max-w-full">
                {conversation.peerAlias}
              </h1>
              <p className="text-[11px] text-[var(--ql-muted)] tabular-nums truncate max-w-full">
                {showTyping ? (
                  <span className="text-[var(--ql-accent)] font-medium">someone is typing...</span>
                ) : (
                  `${totalMembers} ${totalMembers === 1 ? 'member' : 'members'} • ${onlineMembers} online`
                )}
              </p>
            </div>
          )}

          {/* Mobile compact center title */}
          <div className="flex sm:hidden flex-col items-center min-w-0 flex-1 px-1 text-center pointer-events-none">
            <h1 className="text-xs font-semibold text-[var(--ql-text)] truncate max-w-full">
              {conversation.peerAlias}
            </h1>
            {!isDirect && (
              <span className="text-[10px] text-[var(--ql-muted)] tabular-nums truncate">
                {onlineMembers} online
              </span>
            )}
          </div>

          {/* Right: Safety Report + Voice/Menu */}
          {isDirect ? (
            <div className="flex items-center gap-1.5 shrink-0 z-10">
              <button
                type="button"
                onClick={() => onOpenReportModal(conversation.id)}
                title="Report abuse"
                aria-label="Report abuse"
                className="w-9 h-9 rounded-full border-none outline-none hover:bg-[var(--ql-card)] text-[var(--ql-muted)] hover:text-[var(--ql-accent)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <Flag className="w-4 h-4" />
              </button>

              {showVoiceCallButton && (
                <button
                  type="button"
                  onClick={() => (isThisCallActive ? onEndCall() : onStartVoiceCall(conversation))}
                  title={isThisCallActive ? 'End voice call' : 'Anonymous voice call'}
                  aria-label={isThisCallActive ? 'End voice call' : 'Anonymous voice call'}
                  style={
                    isThisCallActive
                      ? {
                          backgroundImage: 'var(--ql-accent-gradient)',
                          boxShadow: 'var(--ql-accent-glow)',
                        }
                      : undefined
                  }
                  className={`w-9 h-9 rounded-full border-none outline-none flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                    isThisCallActive
                      ? 'text-white'
                      : 'bg-transparent hover:bg-[var(--ql-card)] text-[var(--ql-text)] hover:text-[var(--ql-accent)]'
                  }`}
                >
                  <Phone className="w-4 h-4" />
                </button>
              )}

              {/* Contact Circular Avatar + Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowPeerPopover((v) => !v)}
                  aria-label="Open contact session details"
                  className="w-9 h-9 rounded-full border-none outline-none flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
                >
                  <GeometricAvatar seed={conversation.avatarSeed} size={32} />
                </button>

                {showPeerPopover && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setShowPeerPopover(false)}
                    />
                    <div className="absolute right-0 top-12 w-72 rounded-2xl border-none outline-none bg-[var(--ql-card)] p-4 shadow-[var(--ql-shadow)] z-40 space-y-4">
                      {/* Session Details */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <GeometricAvatar seed={conversation.avatarSeed} size={38} />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[var(--ql-text)] truncate">
                              {conversation.peerAlias}
                            </p>
                            <p className="text-[11px] text-[var(--ql-muted)] truncate">
                              {conversation.sourceLabel}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setShowPeerPopover(false);
                            onOpenSafetyModal();
                          }}
                          title="Verify Safety Hash"
                          className="px-2.5 py-1 rounded-full border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-[10px] font-mono-tabular text-[var(--ql-muted)] hover:text-[var(--ql-accent)] inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                        >
                          <ShieldCheck
                            className={`w-3 h-3 ${
                              conversation.isVerified ? 'text-[var(--ql-accent)]' : 'text-[var(--ql-muted)]'
                            }`}
                          />
                          <span>{conversation.safetyHash}</span>
                        </button>
                      </div>

                      {/* Disappearing Message Timer Selector */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-[11px] text-[var(--ql-muted)]">
                          <Clock className="w-3 h-3 text-[var(--ql-accent-secondary)]" />
                          <span>Disappearing Messages</span>
                        </div>
                        <div className="grid grid-cols-5 gap-1 p-1 rounded-full bg-[var(--ql-surface)]">
                          {TIMER_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => onChangeTimer(conversation.id, opt.value)}
                              style={
                                conversation.timer === opt.value
                                  ? { backgroundImage: 'var(--ql-accent-gradient)' }
                                  : undefined
                              }
                              className={`min-h-[30px] px-1.5 rounded-full border-none outline-none text-[11px] font-medium transition-all cursor-pointer ${
                                conversation.timer === opt.value
                                  ? 'text-white'
                                  : 'text-[var(--ql-muted)] hover:text-[var(--ql-text)]'
                              }`}
                            >
                              {opt.shortLabel}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowPeerPopover(false);
                            onBlockBothSides(conversation.id);
                          }}
                          className="w-full min-h-[38px] px-3 py-2 rounded-xl border-none outline-none bg-[var(--ql-danger-surface)] hover:bg-[var(--ql-danger-hover)] text-xs font-semibold text-[var(--ql-accent)] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>Block &amp; Close Both Sides</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setShowPeerPopover(false);
                            onOpenReportModal(conversation.id);
                          }}
                          className="w-full min-h-[36px] px-3 py-2 rounded-xl border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-xs font-medium text-[var(--ql-text)] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5 text-[var(--ql-accent-secondary)]" />
                          <span>Report Conversation</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-1 shrink-0 z-10">
              <button
                type="button"
                onClick={() => onOpenReportModal(conversation.id)}
                title="Report abuse"
                aria-label="Report abuse"
                className="w-9 h-9 rounded-full border-none outline-none hover:bg-[var(--ql-card)] text-[var(--ql-muted)] hover:text-[var(--ql-accent)] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Flag className="w-4 h-4" />
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowGroupMenu((v) => !v)}
                  aria-label="Open group or community options"
                  className="w-9 h-9 -mr-1 rounded-full border-none outline-none hover:bg-[var(--ql-card)] text-[var(--ql-text)] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <MoreVertical className="w-5 h-5" />
                </button>

                {showGroupMenu && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setShowGroupMenu(false)}
                    />
                    <div className="absolute right-0 top-12 w-72 rounded-2xl border-none outline-none bg-[var(--ql-card)] p-3.5 shadow-[var(--ql-shadow)] z-40 space-y-3">
                      <div className="space-y-2 px-1">
                        <div className="flex items-center gap-1.5 text-[11px] text-[var(--ql-muted)]">
                          <Clock className="w-3 h-3 text-[var(--ql-accent-secondary)]" />
                          <span>Disappearing Timer</span>
                        </div>
                        <div className="grid grid-cols-5 gap-1 p-1 rounded-full bg-[var(--ql-surface)]">
                          {TIMER_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => onChangeTimer(conversation.id, opt.value)}
                              style={
                                conversation.timer === opt.value
                                  ? { backgroundImage: 'var(--ql-accent-gradient)' }
                                  : undefined
                              }
                              className={`min-h-[30px] px-1.5 rounded-full border-none outline-none text-[11px] font-medium transition-all cursor-pointer ${
                                conversation.timer === opt.value
                                  ? 'text-white'
                                  : 'text-[var(--ql-muted)] hover:text-[var(--ql-text)]'
                              }`}
                            >
                              {opt.shortLabel}
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleCopyGroupInvite}
                        className="w-full px-3 py-2.5 rounded-xl border-none outline-none hover:bg-[var(--ql-surface-hover)] text-xs font-medium text-[var(--ql-text)] flex items-center justify-between gap-2 transition-colors cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          {copiedInvite ? (
                            <Check className="w-4 h-4 text-[var(--ql-accent)]" />
                          ) : (
                            <Copy className="w-4 h-4 text-[var(--ql-accent-secondary)]" />
                          )}
                          <span>{copiedInvite ? 'Invite Link Copied' : 'Copy Invite Link'}</span>
                        </span>
                      </button>

                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => setShowMembersList((v) => !v)}
                          className="w-full px-3 py-2.5 rounded-xl border-none outline-none hover:bg-[var(--ql-surface-hover)] text-xs font-medium text-[var(--ql-text)] flex items-center justify-between gap-2 transition-colors cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-2.5">
                            <Users className="w-4 h-4 text-[var(--ql-accent)]" />
                            <span>Member List</span>
                          </span>
                          <span className="text-[11px] tabular-nums text-[var(--ql-muted)]">
                            {totalMembers}
                          </span>
                        </button>

                        {showMembersList && (
                          <div className="px-2 py-1.5 rounded-xl bg-[var(--ql-surface)] space-y-1.5 max-h-36 overflow-y-auto">
                            {(conversation.members ?? ['You']).map((member) => (
                              <div
                                key={member}
                                className="flex items-center justify-between gap-2 px-1.5 py-1 text-xs"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <GeometricAvatar seed={member} size={22} />
                                  <span className="text-[var(--ql-text)] truncate">{member}</span>
                                </div>
                                <span
                                  style={{ backgroundColor: 'var(--ql-accent)' }}
                                  className="w-1.5 h-1.5 rounded-full shrink-0"
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setShowGroupMenu(false);
                          onDeleteChat(conversation.id);
                        }}
                        className="w-full min-h-[38px] px-3 py-2 rounded-xl border-none outline-none bg-[var(--ql-danger-surface)] hover:bg-[var(--ql-danger-hover)] text-xs font-semibold text-[var(--ql-accent)] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>
                          {conversation.kind === 'group' ? 'Leave & Wipe Group' : 'Leave & Wipe Community'}
                        </span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Top-Docked Floating Voice Call Pill */}
      <VoiceCallBar
        call={voiceCall}
        onToggleMute={onToggleMute}
        onToggleSpeaker={onToggleSpeaker}
        onEndCall={onEndCall}
      />

      {/* Distraction-Free Centered Message Stream */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 pt-4 pb-44">
        <div className="max-w-3xl mx-auto space-y-3">
          <p className="text-center text-[11px] text-[var(--ql-muted)] pb-3">
            100% Human · Text-first MVP · Do not share personal info
          </p>

          {conversation.messages.length === 0 ? (
            <div className="py-20 text-center text-xs text-[var(--ql-muted)]">
              All timed messages have vanished.
            </div>
          ) : (
            conversation.messages.map((msg: Message) => {
              if (msg.sender === 'system') {
                return (
                  <div key={msg.id} className="flex justify-center py-1.5">
                    <span className="text-[11px] text-[var(--ql-muted)] text-center px-3">
                      {msg.text}
                    </span>
                  </div>
                );
              }

              const isMe = msg.sender === 'me';
              const remaining = msg.expiresAt ? formatRemaining(msg.expiresAt, now) : null;
              const linkPreview = settings.privacy.linkPreviews
                ? extractSafePreviewUrl(msg.text)
                : null;

              return (
                <div
                  key={msg.id}
                  className={`group flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                >
                  {!isMe && msg.senderLabel && (
                    <span className="text-[11px] text-[var(--ql-muted)] ml-3 mb-1">
                      {msg.senderLabel}
                    </span>
                  )}

                  <div
                    className={`flex items-end gap-2 max-w-[85%] sm:max-w-[74%] ${
                      isMe ? 'flex-row-reverse' : 'flex-row'
                    }`}
                  >
                    {/* Floating Pill Bubble (Text-First MVP) */}
                    <div
                      style={isMe ? { backgroundImage: 'var(--ql-accent-gradient)' } : undefined}
                      className={`rounded-3xl px-4 py-2.5 space-y-1.5 ${
                        isMe
                          ? 'text-white rounded-br-md'
                          : 'bg-[var(--ql-card)] text-[var(--ql-text)] rounded-bl-md'
                      }`}
                    >
                      {msg.text && (
                        <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                          {msg.text}
                        </p>
                      )}

                      {linkPreview && (
                        <a
                          href={linkPreview.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`mt-1 px-3 py-2 rounded-2xl flex items-center justify-between gap-2 text-xs transition-opacity hover:opacity-90 ${
                            isMe
                              ? 'bg-black/20 text-white'
                              : 'bg-[var(--ql-surface)] text-[var(--ql-text)]'
                          }`}
                        >
                          <span className="truncate font-medium">{linkPreview.hostname}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-80" />
                        </a>
                      )}

                      <div
                        className={`flex items-center justify-end gap-2 text-[10px] tabular-nums ${
                          isMe ? 'text-white/80' : 'text-[var(--ql-muted)]'
                        }`}
                      >
                        {remaining && (
                          <span className="inline-flex items-center gap-0.5 font-mono-tabular">
                            <Clock className="w-2.5 h-2.5" />
                            <span>{remaining}</span>
                          </span>
                        )}
                        {!remaining && conversation.timer === 'on_close' && (
                          <span className="inline-flex items-center gap-0.5 font-mono-tabular">
                            <Flame className="w-2.5 h-2.5" />
                            <span>Close</span>
                          </span>
                        )}
                        <span>{formatClockTime(msg.createdAt)}</span>
                      </div>
                    </div>

                    {/* Hover/Tap Actions */}
                    <div className="relative flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenReactionMessageId((prev) => (prev === msg.id ? null : msg.id))
                        }
                        aria-label="React to message"
                        className="p-1.5 rounded-full border-none outline-none text-[var(--ql-muted)] hover:text-[var(--ql-text)] hover:bg-[var(--ql-card)] cursor-pointer"
                      >
                        <SmilePlus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMessage(conversation.id, msg.id)}
                        aria-label="Delete message"
                        className="p-1.5 rounded-full border-none outline-none text-[var(--ql-muted)] hover:text-[var(--ql-accent)] hover:bg-[var(--ql-card)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>

                      {openReactionMessageId === msg.id && (
                        <div
                          className={`absolute bottom-full mb-1.5 z-30 flex items-center gap-1 px-2 py-1 rounded-full border-none outline-none bg-[var(--ql-card)] shadow-[var(--ql-shadow)] ${
                            isMe ? 'right-0' : 'left-0'
                          }`}
                        >
                          {REACTION_EMOJIS.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => {
                                onToggleReaction(conversation.id, msg.id, emoji);
                                setOpenReactionMessageId(null);
                              }}
                              className="w-7 h-7 rounded-full border-none outline-none hover:bg-[var(--ql-surface-hover)] flex items-center justify-center text-sm cursor-pointer"
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Toggled Reaction Pills */}
                  {msg.reactions.length > 0 && (
                    <div className={`flex flex-wrap items-center gap-1 mt-1 ${isMe ? 'pr-2' : 'pl-2'}`}>
                      {msg.reactions.map((r) => (
                        <button
                          key={r.emoji}
                          type="button"
                          onClick={() => onToggleReaction(conversation.id, msg.id, r.emoji)}
                          style={
                            r.reactedByMe ? { background: 'var(--ql-accent-soft)' } : undefined
                          }
                          className={`px-2 py-0.5 rounded-full border-none outline-none text-[11px] flex items-center gap-1 transition-colors cursor-pointer ${
                            r.reactedByMe
                              ? 'text-[var(--ql-accent)]'
                              : 'bg-[var(--ql-card)] text-[var(--ql-muted)]'
                          }`}
                        >
                          <span>{r.emoji}</span>
                          <span className="tabular-nums font-medium">{r.count}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {/* Typing Indicator */}
          {showTyping && (
            <div className="flex items-start">
              <div className="px-4 py-3 rounded-3xl rounded-bl-md bg-[var(--ql-card)] flex items-center gap-1.5">
                <span
                  style={{ backgroundColor: 'var(--ql-accent)' }}
                  className="w-1.5 h-1.5 rounded-full animate-bounce"
                />
                <span
                  style={{ backgroundColor: 'var(--ql-accent-secondary)', animationDelay: '150ms' }}
                  className="w-1.5 h-1.5 rounded-full animate-bounce"
                />
                <span
                  style={{ backgroundColor: 'var(--ql-accent)', animationDelay: '300ms' }}
                  className="w-1.5 h-1.5 rounded-full animate-bounce"
                />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Floating Bottom Area: On-Device Crisis / Caution Cards + Text-First Input Bar */}
      <div className="fixed bottom-0 left-0 right-0 px-4 pb-5 pt-6 pointer-events-none z-20">
        <div className="max-w-3xl mx-auto pointer-events-auto space-y-2.5">
          {/* Strictly Client-Side Crisis Detection Prompt Card */}
          {showCrisisPrompt && (
            <div className="p-4 rounded-2xl bg-[var(--ql-elevated)] shadow-[var(--ql-shadow)] space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <HeartHandshake className="w-4 h-4 text-[var(--ql-accent)] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[var(--ql-text)] leading-relaxed">
                      What you just shared sounds very heavy. Are you in immediate danger right now?
                    </p>
                    <p className="text-[11px] text-[var(--ql-muted)]">
                      On-device check only · Nothing is sent to any server or AI log.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDismissedCrisisConv((prev) => ({ ...prev, [conversation.id]: true }))
                  }
                  aria-label="Dismiss crisis notice"
                  className="p-1 rounded-full border-none outline-none text-[var(--ql-muted)] hover:text-[var(--ql-text)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDismissedCrisisConv((prev) => ({ ...prev, [conversation.id]: true }));
                    onOpenCrisisFlow('grounding');
                  }}
                  className="min-h-[34px] px-4 rounded-full border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-xs font-medium text-[var(--ql-text)] cursor-pointer"
                >
                  I am safe
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCrisisFlow('danger')}
                  style={{ backgroundImage: 'var(--ql-accent-gradient)' }}
                  className="min-h-[34px] px-4 rounded-full border-none outline-none text-white text-xs font-semibold cursor-pointer"
                >
                  I may be in danger
                </button>
              </div>
            </div>
          )}

          {/* Non-blocking Client-Side Scam / PII Caution Nudge */}
          {showCautionBanner && cautionHint && (
            <div className="px-3.5 py-2.5 rounded-2xl bg-[var(--ql-card)] flex items-center justify-between gap-2 text-[11px] text-[var(--ql-muted)] shadow-[var(--ql-shadow)]">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldAlert className="w-3.5 h-3.5 text-[var(--ql-accent-secondary)] shrink-0" />
                <span className="truncate sm:whitespace-normal">{cautionHint}</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDismissedScamConv((prev) => ({ ...prev, [conversation.id]: true }))
                }
                aria-label="Dismiss caution"
                className="p-1 rounded-full border-none outline-none text-[var(--ql-muted)] hover:text-[var(--ql-text)] cursor-pointer shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* Text-First MVP Input Pill (Zero image/file/video uploads) */}
          <form
            onSubmit={handleSend}
            className="flex items-end gap-2 bg-[var(--ql-card)] rounded-[28px] pl-4 pr-2.5 py-2 relative shadow-[var(--ql-shadow)]"
          >
            <textarea
              rows={1}
              value={draft}
              onChange={(e) => handleDraftChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Message ${conversation.peerAlias} (text-only MVP)...`}
              className="flex-1 min-h-[36px] max-h-32 py-1.5 px-1 bg-transparent border-none outline-none text-sm text-[var(--ql-text)] placeholder:text-[var(--ql-muted)] resize-none"
            />

            <button
              type="submit"
              disabled={!draft.trim()}
              aria-label="Send message"
              style={{
                backgroundImage: 'var(--ql-accent-gradient)',
                boxShadow: 'var(--ql-accent-glow)',
              }}
              className="w-9 h-9 rounded-full border-none outline-none hover:brightness-110 disabled:opacity-30 disabled:pointer-events-none text-white flex items-center justify-center transition-all cursor-pointer shrink-0"
            >
              <ArrowUp className="w-4 h-4" strokeWidth={2.4} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
