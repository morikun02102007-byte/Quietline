import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Check,
  Clock,
  Copy,
  EyeOff,
  FileText,
  Flame,
  Image as ImageIcon,
  LogOut,
  MoreVertical,
  Paperclip,
  Phone,
  ShieldCheck,
  SmilePlus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  REACTION_EMOJIS,
  SAMPLE_ATTACHMENTS,
  TIMER_OPTIONS,
} from '../data/mockHumanData';
import type {
  Attachment,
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
  onSendMessage: (conversationId: string, text: string, attachment?: Attachment) => void;
  onTypingActivity?: (conversationId: string, isTyping: boolean) => void;
  onChangeTimer: (conversationId: string, timer: DisappearTimer) => void;
  onDeleteChat: (conversationId: string) => void;
  onOpenSafetyModal: () => void;
  onStartVoiceCall: (conversation: Conversation) => void;
  onToggleMute: () => void;
  onToggleSpeaker: () => void;
  onEndCall: () => void;
  onToggleReaction: (conversationId: string, messageId: string, emoji: string) => void;
  onDeleteMessage: (conversationId: string, messageId: string) => void;
  onWipeAttachment: (conversationId: string, messageId: string) => void;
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

export const ChatView: React.FC<ChatViewProps> = ({
  conversation,
  now,
  voiceCall,
  onBack,
  onSendMessage,
  onTypingActivity,
  onChangeTimer,
  onDeleteChat,
  onOpenSafetyModal,
  onStartVoiceCall,
  onToggleMute,
  onToggleSpeaker,
  onEndCall,
  onToggleReaction,
  onDeleteMessage,
  onWipeAttachment,
}) => {
  const [draft, setDraft] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<Attachment | undefined>(undefined);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showPeerPopover, setShowPeerPopover] = useState(false);
  const [showGroupMenu, setShowGroupMenu] = useState(false);
  const [showMembersList, setShowMembersList] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [openReactionMessageId, setOpenReactionMessageId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation.id, conversation.messages.length, conversation.isTyping]);

  useEffect(() => {
    setShowAttachMenu(false);
    setShowPeerPopover(false);
    setShowGroupMenu(false);
    setShowMembersList(false);
    setCopiedInvite(false);
    setOpenReactionMessageId(null);
  }, [conversation.id]);

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!onTypingActivity) return;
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
    if (!trimmed && !pendingAttachment) return;
    onSendMessage(conversation.id, trimmed, pendingAttachment);
    onTypingActivity?.(conversation.id, false);
    setDraft('');
    setPendingAttachment(undefined);
    setShowAttachMenu(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleLocalFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isImage = file.type.startsWith('image/');
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    const sizeLabel = sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`;
    setPendingAttachment({
      id: `att-${Date.now()}`,
      kind: isImage ? 'image' : 'file',
      name: file.name,
      sizeLabel,
      url: URL.createObjectURL(file),
    });
    setShowAttachMenu(false);
    e.target.value = '';
  };

  const handleCopyGroupInvite = () => {
    const ch = conversation.channelId || conversation.id;
    const url = `${window.location.origin}/?invite=${encodeURIComponent(ch)}&kind=${conversation.kind}&name=${encodeURIComponent(conversation.peerAlias)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 1800);
  };

  const isDirect = conversation.kind === 'direct';
  const isThisCallActive = voiceCall.active && voiceCall.conversationId === conversation.id;
  const totalMembers = conversation.memberCount ?? conversation.members?.length ?? 1;
  const onlineMembers = conversation.onlineCount ?? Math.min(totalMembers, 1);

  return (
    <div className="h-screen w-full flex flex-col bg-[#000000] text-[#FFFFFF] relative overflow-hidden">
      {/* Pure Pitch-Black Borderless Header (Zero borders, zero shadow, zero dividers) */}
      <header className="w-full px-3 sm:px-6 pt-3.5 pb-2.5 bg-[#000000] z-30 shrink-0">
        <div className="max-w-3xl mx-auto h-10 flex items-center justify-between gap-2 relative">
          {/* Left: Clean Minimalist Back Arrow */}
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to main list"
            className="w-10 h-10 -ml-1 rounded-full border-none outline-none hover:bg-[#121216] text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer shrink-0 z-10"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          {/* Center: Distinct Centered Title Layout */}
          {isDirect ? (
            <div className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center justify-center max-w-[54%] pointer-events-none">
              <div className="flex items-center gap-2 max-w-full">
                <h1 className="text-[15px] font-semibold tracking-tight text-[#FFFFFF] truncate">
                  {conversation.peerAlias}
                </h1>
                {conversation.isOnline && (
                  <span
                    aria-label="Online"
                    className="w-2 h-2 rounded-full bg-[#EC4899] shadow-[0_0_8px_rgba(236,72,153,0.9)] shrink-0"
                  />
                )}
              </div>
              {conversation.isTyping && (
                <span className="text-[11px] text-[#EC4899] font-medium leading-none mt-0.5">
                  typing...
                </span>
              )}
            </div>
          ) : (
            <div className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center justify-center max-w-[60%] pointer-events-none text-center">
              <h1 className="text-[15px] font-semibold tracking-tight text-[#FFFFFF] truncate max-w-full">
                {conversation.peerAlias}
              </h1>
              <p className="text-[11px] text-[#8E8E93] tabular-nums truncate max-w-full">
                {conversation.isTyping ? (
                  <span className="text-[#EC4899] font-medium">someone is typing...</span>
                ) : (
                  `${totalMembers} ${totalMembers === 1 ? 'member' : 'members'} • ${onlineMembers} online`
                )}
              </p>
            </div>
          )}

          {/* Right: Distinct Controls */}
          {isDirect ? (
            <div className="flex items-center gap-2 shrink-0 z-10">
              {/* Anonymous Voice Call Phone Icon */}
              <button
                type="button"
                onClick={() => (isThisCallActive ? onEndCall() : onStartVoiceCall(conversation))}
                title={isThisCallActive ? 'End voice call' : 'Anonymous voice call'}
                aria-label={isThisCallActive ? 'End voice call' : 'Anonymous voice call'}
                className={`w-9 h-9 rounded-full border-none outline-none flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                  isThisCallActive
                    ? 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white shadow-[0_0_18px_rgba(236,72,153,0.6)]'
                    : 'bg-transparent hover:bg-[#121216] text-[#FFFFFF] hover:text-[#EC4899] hover:shadow-[0_0_16px_rgba(236,72,153,0.4)]'
                }`}
              >
                <Phone className="w-4 h-4" />
              </button>

              {/* Contact Circular Avatar + #121216 Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowPeerPopover((v) => !v)}
                  aria-label="Open contact session details"
                  className="w-9 h-9 rounded-full border-none outline-none flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
                >
                  <GeometricAvatar seed={conversation.avatarSeed} size={34} />
                </button>

                {showPeerPopover && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setShowPeerPopover(false)}
                    />
                    <div className="absolute right-0 top-12 w-72 rounded-2xl border-none outline-none bg-[#121216] p-4 shadow-[0_20px_50px_rgba(0,0,0,0.9)] z-40 space-y-4">
                      {/* Session Details */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <GeometricAvatar seed={conversation.avatarSeed} size={38} />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#FFFFFF] truncate">
                              {conversation.peerAlias}
                            </p>
                            <p className="text-[11px] text-[#8E8E93] truncate">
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
                          className="px-2.5 py-1 rounded-full border-none outline-none bg-[#1A1A22] hover:bg-[#22222C] text-[10px] font-mono-tabular text-[#8E8E93] hover:text-[#EC4899] inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                        >
                          <ShieldCheck
                            className={`w-3 h-3 ${
                              conversation.isVerified ? 'text-[#EC4899]' : 'text-[#8E8E93]'
                            }`}
                          />
                          <span>{conversation.safetyHash}</span>
                        </button>
                      </div>

                      {/* Disappearing Message Timer Selector */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-[11px] text-[#8E8E93]">
                          <Clock className="w-3 h-3 text-[#D946EF]" />
                          <span>Disappearing Messages</span>
                        </div>
                        <div className="grid grid-cols-5 gap-1 p-1 rounded-full bg-[#0A0A0D]">
                          {TIMER_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => onChangeTimer(conversation.id, opt.value)}
                              className={`min-h-[30px] px-1.5 rounded-full border-none outline-none text-[11px] font-medium transition-all cursor-pointer ${
                                conversation.timer === opt.value
                                  ? 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white'
                                  : 'text-[#8E8E93] hover:text-[#FFFFFF]'
                              }`}
                            >
                              {opt.shortLabel}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Wipe / End Chat */}
                      <button
                        type="button"
                        onClick={() => {
                          setShowPeerPopover(false);
                          onDeleteChat(conversation.id);
                        }}
                        className="w-full min-h-[38px] px-3 py-2 rounded-xl border-none outline-none bg-[#1B1218] hover:bg-[#271622] text-xs font-semibold text-[#EC4899] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <Flame className="w-3.5 h-3.5" />
                        <span>Wipe / End Chat</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : (
            /* Group & Community Right: Single Three-Dots Menu Icon */
            <div className="relative shrink-0 z-10">
              <button
                type="button"
                onClick={() => setShowGroupMenu((v) => !v)}
                aria-label="Open group or community options"
                className="w-10 h-10 -mr-1 rounded-full border-none outline-none hover:bg-[#121216] text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer"
              >
                <MoreVertical className="w-5 h-5" />
              </button>

              {showGroupMenu && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setShowGroupMenu(false)}
                  />
                  <div className="absolute right-0 top-12 w-72 rounded-2xl border-none outline-none bg-[#121216] p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.9)] z-40 space-y-3">
                    {/* Disappearing Timer Settings */}
                    <div className="space-y-2 px-1">
                      <div className="flex items-center gap-1.5 text-[11px] text-[#8E8E93]">
                        <Clock className="w-3 h-3 text-[#D946EF]" />
                        <span>Disappearing Timer</span>
                      </div>
                      <div className="grid grid-cols-5 gap-1 p-1 rounded-full bg-[#0A0A0D]">
                        {TIMER_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => onChangeTimer(conversation.id, opt.value)}
                            className={`min-h-[30px] px-1.5 rounded-full border-none outline-none text-[11px] font-medium transition-all cursor-pointer ${
                              conversation.timer === opt.value
                                ? 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white'
                                : 'text-[#8E8E93] hover:text-[#FFFFFF]'
                            }`}
                          >
                            {opt.shortLabel}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Invite Link Copy */}
                    <button
                      type="button"
                      onClick={handleCopyGroupInvite}
                      className="w-full px-3 py-2.5 rounded-xl border-none outline-none hover:bg-[#1A1A22] text-xs font-medium text-[#FFFFFF] flex items-center justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        {copiedInvite ? (
                          <Check className="w-4 h-4 text-[#EC4899]" />
                        ) : (
                          <Copy className="w-4 h-4 text-[#D946EF]" />
                        )}
                        <span>{copiedInvite ? 'Invite Link Copied' : 'Copy Invite Link'}</span>
                      </span>
                    </button>

                    {/* Member List Toggle */}
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() => setShowMembersList((v) => !v)}
                        className="w-full px-3 py-2.5 rounded-xl border-none outline-none hover:bg-[#1A1A22] text-xs font-medium text-[#FFFFFF] flex items-center justify-between gap-2 transition-colors cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Users className="w-4 h-4 text-[#EC4899]" />
                          <span>Member List</span>
                        </span>
                        <span className="text-[11px] tabular-nums text-[#8E8E93]">
                          {totalMembers}
                        </span>
                      </button>

                      {showMembersList && (
                        <div className="px-2 py-1.5 rounded-xl bg-[#0A0A0D] space-y-1.5 max-h-36 overflow-y-auto">
                          {(conversation.members ?? ['You']).map((member) => (
                            <div
                              key={member}
                              className="flex items-center justify-between gap-2 px-1.5 py-1 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <GeometricAvatar seed={member} size={22} />
                                <span className="text-[#FFFFFF] truncate">{member}</span>
                              </div>
                              <span className="w-1.5 h-1.5 rounded-full bg-[#EC4899] shrink-0" />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Leave Group / Community */}
                    <button
                      type="button"
                      onClick={() => {
                        setShowGroupMenu(false);
                        onDeleteChat(conversation.id);
                      }}
                      className="w-full min-h-[38px] px-3 py-2 rounded-xl border-none outline-none bg-[#1B1218] hover:bg-[#271622] text-xs font-semibold text-[#EC4899] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>
                        {conversation.kind === 'group' ? 'Leave Group' : 'Leave Community'}
                      </span>
                    </button>
                  </div>
                </>
              )}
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
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 pt-4 pb-32">
        <div className="max-w-3xl mx-auto space-y-3">
          <p className="text-center text-[11px] text-[#8E8E93] pb-3">
            100% Human. Zero AI scanning your messages.
          </p>

          {conversation.messages.length === 0 ? (
            <div className="py-20 text-center text-xs text-[#8E8E93]">
              All timed messages have vanished.
            </div>
          ) : (
            conversation.messages.map((msg: Message) => {
              if (msg.sender === 'system') {
                return (
                  <div key={msg.id} className="flex justify-center py-1.5">
                    <span className="text-[11px] text-[#8E8E93] text-center px-3">
                      {msg.text}
                    </span>
                  </div>
                );
              }

              const isMe = msg.sender === 'me';
              const remaining = msg.expiresAt ? formatRemaining(msg.expiresAt, now) : null;
              const imgFailed = msg.attachment ? failedImages[msg.attachment.id] : false;

              return (
                <div
                  key={msg.id}
                  className={`group flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                >
                  {!isMe && msg.senderLabel && (
                    <span className="text-[11px] text-[#8E8E93] ml-3 mb-1">
                      {msg.senderLabel}
                    </span>
                  )}

                  <div
                    className={`flex items-end gap-2 max-w-[85%] sm:max-w-[74%] ${
                      isMe ? 'flex-row-reverse' : 'flex-row'
                    }`}
                  >
                    {/* Floating Pill Bubble */}
                    <div
                      className={`rounded-3xl px-4 py-2.5 space-y-2 ${
                        isMe
                          ? 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white rounded-br-md'
                          : 'bg-[#121216] text-[#FFFFFF] rounded-bl-md'
                      }`}
                    >
                      {/* Ephemeral Attachment */}
                      {msg.attachment && (
                        <div className="space-y-1.5">
                          {msg.attachment.isWiped ? (
                            <div className="px-3 py-2 rounded-2xl bg-black/25 flex items-center gap-2 text-xs text-[#8E8E93]">
                              <EyeOff className="w-3.5 h-3.5 shrink-0" />
                              <span>Ephemeral media wiped</span>
                            </div>
                          ) : msg.attachment.kind === 'image' ? (
                            <div className="relative rounded-2xl overflow-hidden bg-[#0E0E12]">
                              {!imgFailed ? (
                                <img
                                  src={msg.attachment.url}
                                  alt={msg.attachment.name}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setFailedImages((prev) => ({
                                      ...prev,
                                      [msg.attachment!.id]: true,
                                    }))
                                  }
                                  className="w-full max-w-[280px] max-h-[220px] object-cover block"
                                />
                              ) : (
                                <div className="w-[240px] h-[140px] flex flex-col items-center justify-center gap-1.5 bg-[#0E0E12] text-[#8E8E93] p-3 text-center">
                                  <ImageIcon className="w-5 h-5" />
                                  <span className="text-xs truncate max-w-full">
                                    {msg.attachment.name}
                                  </span>
                                </div>
                              )}
                              <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-black/75 text-white text-[10px]">
                                <span className="truncate">{msg.attachment.name}</span>
                                <button
                                  type="button"
                                  onClick={() => onWipeAttachment(conversation.id, msg.id)}
                                  className="border-none outline-none underline text-[#EC4899] shrink-0 cursor-pointer"
                                >
                                  Wipe
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="px-3 py-2 rounded-2xl bg-black/25 flex items-center justify-between gap-3 text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                <FileText className="w-4 h-4 shrink-0 text-[#EC4899]" />
                                <div className="min-w-0">
                                  <p className="font-medium truncate">{msg.attachment.name}</p>
                                  <p className="text-[10px] opacity-75">
                                    {msg.attachment.sizeLabel} · Ephemeral
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => onWipeAttachment(conversation.id, msg.id)}
                                className="border-none outline-none text-[10px] underline shrink-0 cursor-pointer"
                              >
                                Wipe
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Message Text */}
                      {msg.text && (
                        <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                          {msg.text}
                        </p>
                      )}

                      {/* Timestamp + Live Disappearing Countdown */}
                      <div
                        className={`flex items-center justify-end gap-2 text-[10px] tabular-nums ${
                          isMe ? 'text-white/80' : 'text-[#8E8E93]'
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
                        className="p-1.5 rounded-full border-none outline-none text-[#8E8E93] hover:text-[#FFFFFF] hover:bg-[#121216] cursor-pointer"
                      >
                        <SmilePlus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMessage(conversation.id, msg.id)}
                        aria-label="Delete message"
                        className="p-1.5 rounded-full border-none outline-none text-[#8E8E93] hover:text-[#EC4899] hover:bg-[#121216] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>

                      {openReactionMessageId === msg.id && (
                        <div
                          className={`absolute bottom-full mb-1.5 z-30 flex items-center gap-1 px-2 py-1 rounded-full border-none outline-none bg-[#121216] shadow-2xl ${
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
                              className="w-7 h-7 rounded-full border-none outline-none hover:bg-[#1A1A22] flex items-center justify-center text-sm cursor-pointer"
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
                          className={`px-2 py-0.5 rounded-full border-none outline-none text-[11px] flex items-center gap-1 transition-colors cursor-pointer ${
                            r.reactedByMe
                              ? 'bg-gradient-to-r from-purple-600/30 via-fuchsia-600/30 to-pink-500/30 text-[#EC4899]'
                              : 'bg-[#121216] text-[#8E8E93]'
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
          {conversation.isTyping && (
            <div className="flex items-start">
              <div className="px-4 py-3 rounded-3xl rounded-bl-md bg-[#121216] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#EC4899] animate-bounce" />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[#D946EF] animate-bounce"
                  style={{ animationDelay: '150ms' }}
                />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[#EC4899] animate-bounce"
                  style={{ animationDelay: '300ms' }}
                />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Floating ChatGPT-Style Rounded Pill Input Bar */}
      <div className="fixed bottom-0 left-0 right-0 px-4 pb-5 pt-6 bg-gradient-to-t from-[#000000] via-[#000000]/90 to-transparent pointer-events-none z-20">
        <div className="max-w-3xl mx-auto pointer-events-auto space-y-2">
          {pendingAttachment && (
            <div className="p-2.5 rounded-2xl bg-[#121216] flex items-center justify-between gap-3 max-w-sm">
              <div className="flex items-center gap-2.5 min-w-0">
                {pendingAttachment.kind === 'image' ? (
                  <img
                    src={pendingAttachment.url}
                    alt={pendingAttachment.name}
                    className="w-10 h-10 rounded-xl object-cover shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-purple-600/20 to-pink-500/20 text-[#EC4899] flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-medium truncate">{pendingAttachment.name}</p>
                  <p className="text-[11px] text-[#8E8E93]">{pendingAttachment.sizeLabel}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingAttachment(undefined)}
                aria-label="Remove attachment"
                className="p-1.5 rounded-full border-none outline-none text-[#8E8E93] hover:text-[#FFFFFF] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <form
            onSubmit={handleSend}
            className="flex items-end gap-2 bg-[#121216] rounded-[28px] px-3 py-2 relative shadow-[0_12px_40px_rgba(0,0,0,0.75)]"
          >
            {/* Attachment Popover Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowAttachMenu((v) => !v)}
                aria-label="Attach ephemeral image or file"
                className="w-9 h-9 rounded-full border-none outline-none hover:bg-[#1C1C24] text-[#8E8E93] hover:text-[#EC4899] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <input
                ref={fileInputRef}
                type="file"
                onChange={handleLocalFileChange}
                className="hidden"
              />

              {showAttachMenu && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setShowAttachMenu(false)}
                  />
                  <div className="absolute bottom-full left-0 mb-3 w-64 rounded-2xl border-none outline-none bg-[#121216] shadow-[0_16px_48px_rgba(0,0,0,0.85)] p-2 z-40 space-y-1">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full text-left px-3 py-2 rounded-xl border-none outline-none hover:bg-[#1A1A22] text-xs font-medium flex items-center gap-2 cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4 text-[#EC4899]" />
                      <span>Upload Image or File...</span>
                    </button>

                    <p className="px-3 pt-1.5 pb-0.5 text-[10px] text-[#8E8E93]">
                      Sample Ephemeral Media
                    </p>
                    {SAMPLE_ATTACHMENTS.map((sample) => (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => {
                          setPendingAttachment({ ...sample, id: `att-${Date.now()}` });
                          setShowAttachMenu(false);
                        }}
                        className="w-full text-left px-3 py-1.5 rounded-xl border-none outline-none hover:bg-[#1A1A22] text-xs flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate">{sample.name}</span>
                        <span className="text-[10px] text-[#8E8E93] shrink-0">
                          {sample.sizeLabel}
                        </span>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setPendingAttachment({
                          id: `att-${Date.now()}`,
                          kind: 'file',
                          name: 'ephemeral-session-notes.txt',
                          sizeLabel: '4 KB',
                          url: '#',
                        });
                        setShowAttachMenu(false);
                      }}
                      className="w-full text-left px-3 py-1.5 rounded-xl border-none outline-none hover:bg-[#1A1A22] text-xs flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="truncate">ephemeral-session-notes.txt</span>
                      <span className="text-[10px] text-[#8E8E93] shrink-0">4 KB</span>
                    </button>
                  </div>
                </>
              )}
            </div>

            <textarea
              rows={1}
              value={draft}
              onChange={(e) => handleDraftChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Message ${conversation.peerAlias}...`}
              className="flex-1 min-h-[36px] max-h-32 py-1.5 px-1 bg-transparent border-none outline-none text-sm text-[#FFFFFF] placeholder:text-[#8E8E93] resize-none"
            />

            <button
              type="submit"
              disabled={!draft.trim() && !pendingAttachment}
              aria-label="Send message"
              className="w-9 h-9 rounded-full border-none outline-none bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 hover:brightness-110 disabled:opacity-30 disabled:pointer-events-none text-white flex items-center justify-center transition-all cursor-pointer shrink-0 shadow-[0_0_16px_rgba(236,72,153,0.3)]"
            >
              <ArrowUp className="w-4 h-4" strokeWidth={2.4} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
