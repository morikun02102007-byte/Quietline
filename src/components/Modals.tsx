import React, { useState } from 'react';
import {
  Check,
  Copy,
  Flag,
  Flame,
  Globe,
  Hash,
  Heart,
  Link2,
  Lock,
  MessageSquarePlus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  MOOD_ROOMS,
  TIMER_OPTIONS,
  generateRandomAlias,
} from '../data/mockHumanData';
import type {
  Conversation,
  DisappearTimer,
  MoodTag,
  ReportReason,
  SafetyReportReceipt,
} from '../types/chat';

const CONSENT_REMINDER =
  'Do not share personal information. You can end and wipe this session at any time.';

/* -------------------------------------------------------------------------- */
/* 1. New Message Modal (1-on-1 Private Chat)                                 */
/* -------------------------------------------------------------------------- */
interface NewMessageModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateDirectChat: (peerAlias: string, timer: DisappearTimer) => void;
}

export const NewMessageModal: React.FC<NewMessageModalProps> = ({
  isOpen,
  onClose,
  onCreateDirectChat,
}) => {
  const [peerAlias, setPeerAlias] = useState('');
  const [timer, setTimer] = useState<DisappearTimer>('5m');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateDirectChat(peerAlias.trim() || generateRandomAlias(), timer);
    setPeerAlias('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-3xl border-none outline-none bg-[var(--ql-elevated)] p-6 space-y-5 text-[var(--ql-text)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div style={{ backgroundColor: 'var(--ql-accent-soft)', color: 'var(--ql-accent)' }}
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0">
              <MessageSquarePlus className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold">New Message</h2>
              <p className="text-xs text-[var(--ql-muted)]">Start a direct 1-on-1 text chat</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full border-none outline-none hover:bg-[var(--ql-surface)] text-[var(--ql-muted)] hover:text-[var(--ql-text)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <label className="text-xs text-[var(--ql-muted)]">Peer Alias or Session ID (optional)</label>
          <input
            type="text"
            value={peerAlias}
            onChange={(e) => setPeerAlias(e.target.value)}
            placeholder="e.g. Harbor-308 (blank = random peer)"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-full border-none outline-none bg-[var(--ql-surface)] text-sm text-[var(--ql-text)] placeholder:text-[var(--ql-muted)]"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs text-[var(--ql-muted)]">Disappearing Timer</label>
          <div className="grid grid-cols-5 gap-1.5 p-1 rounded-full bg-[var(--ql-surface)]">
            {TIMER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTimer(opt.value)}
                style={timer === opt.value ? { backgroundImage: 'var(--ql-accent-gradient)' } : undefined}
                className={`min-h-[34px] px-2 rounded-full border-none outline-none text-xs font-medium transition-all cursor-pointer ${
                  timer === opt.value
                    ? 'text-white'
                    : 'text-[var(--ql-muted)] hover:text-[var(--ql-text)]'
                }`}
              >
                {opt.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-[var(--ql-surface)] flex items-start gap-2.5 text-[11px] text-[var(--ql-muted)] leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-[var(--ql-accent-secondary)] shrink-0 mt-0.5" />
          <span>{CONSENT_REMINDER}</span>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-full border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-xs font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            style={{ backgroundImage: 'var(--ql-accent-gradient)', boxShadow: 'var(--ql-accent-glow)' }}
            className="min-h-[42px] px-5 rounded-full border-none outline-none hover:brightness-110 text-white text-xs font-semibold cursor-pointer"
          >
            Start Private Chat
          </button>
        </div>
      </form>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Create Group Modal (Encrypted Ephemeral Group)                          */
/* -------------------------------------------------------------------------- */
interface CreateGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateGroup: (groupName: string, memberAliases: string[], timer: DisappearTimer) => void;
}

const SAMPLE_GROUP_PEERS = ['Maren_04', 'Rowan-9', 'Kestrel', 'Soren.k', 'Toby_hex'];

export const CreateGroupModal: React.FC<CreateGroupModalProps> = ({
  isOpen,
  onClose,
  onCreateGroup,
}) => {
  const [groupName, setGroupName] = useState('');
  const [selectedPeers, setSelectedPeers] = useState<string[]>(['Maren_04', 'Rowan-9']);
  const [timer, setTimer] = useState<DisappearTimer>('1h');

  if (!isOpen) return null;

  const togglePeer = (alias: string) => {
    setSelectedPeers((prev) =>
      prev.includes(alias) ? prev.filter((p) => p !== alias) : [...prev, alias]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = groupName.trim() || 'Quiet Circle';
    onCreateGroup(title, selectedPeers.length > 0 ? selectedPeers : ['Maren_04'], timer);
    setGroupName('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-3xl border-none outline-none bg-[var(--ql-elevated)] p-6 space-y-5 text-[var(--ql-text)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div style={{ backgroundColor: 'var(--ql-accent-soft)', color: 'var(--ql-accent-secondary)' }}
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Create Group</h2>
              <p className="text-xs text-[var(--ql-muted)]">Ephemeral human group chat</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full border-none outline-none hover:bg-[var(--ql-surface)] text-[var(--ql-muted)] hover:text-[var(--ql-text)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <label className="text-xs text-[var(--ql-muted)]">Group Name</label>
          <input
            type="text"
            maxLength={32}
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder="e.g. Weekend Hiking Crew"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-full border-none outline-none bg-[var(--ql-surface)] text-sm text-[var(--ql-text)] placeholder:text-[var(--ql-muted)]"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs text-[var(--ql-muted)]">Invite Active Peers</label>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_GROUP_PEERS.map((alias) => {
              const active = selectedPeers.includes(alias);
              return (
                <button
                  key={alias}
                  type="button"
                  onClick={() => togglePeer(alias)}
                  style={active ? { backgroundImage: 'var(--ql-accent-gradient)' } : undefined}
                  className={`px-3.5 py-2 rounded-full border-none outline-none text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? 'text-white'
                      : 'bg-[var(--ql-surface)] text-[var(--ql-muted)] hover:text-[var(--ql-text)]'
                  }`}
                >
                  {alias}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs text-[var(--ql-muted)]">Disappearing Timer</label>
          <div className="grid grid-cols-5 gap-1.5 p-1 rounded-full bg-[var(--ql-surface)]">
            {TIMER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTimer(opt.value)}
                style={timer === opt.value ? { backgroundImage: 'var(--ql-accent-gradient)' } : undefined}
                className={`min-h-[34px] px-2 rounded-full border-none outline-none text-xs font-medium transition-all cursor-pointer ${
                  timer === opt.value
                    ? 'text-white'
                    : 'text-[var(--ql-muted)] hover:text-[var(--ql-text)]'
                }`}
              >
                {opt.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <p className="text-[11px] text-[var(--ql-muted)] px-1">{CONSENT_REMINDER}</p>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-full border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-xs font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            style={{ backgroundImage: 'var(--ql-accent-gradient)', boxShadow: 'var(--ql-accent-glow)' }}
            className="min-h-[42px] px-5 rounded-full border-none outline-none hover:brightness-110 text-white text-xs font-semibold cursor-pointer"
          >
            Create Group
          </button>
        </div>
      </form>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Create Community Modal (Open Topic-Based Room)                          */
/* -------------------------------------------------------------------------- */
interface CreateCommunityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateCommunity: (topicName: string, description: string) => void;
}

export const CreateCommunityModal: React.FC<CreateCommunityModalProps> = ({
  isOpen,
  onClose,
  onCreateCommunity,
}) => {
  const [topicName, setTopicName] = useState('');
  const [description, setDescription] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateCommunity(
      topicName.trim() || 'Analog Photography',
      description.trim() || 'Open human-only topic room · Zero algorithmic feed'
    );
    setTopicName('');
    setDescription('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-3xl border-none outline-none bg-[var(--ql-elevated)] p-6 space-y-5 text-[var(--ql-text)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div style={{ backgroundColor: 'var(--ql-accent-soft)', color: 'var(--ql-accent)' }}
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Create Community</h2>
              <p className="text-xs text-[var(--ql-muted)]">Open topic-based human community room</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full border-none outline-none hover:bg-[var(--ql-surface)] text-[var(--ql-muted)] hover:text-[var(--ql-text)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs text-[var(--ql-muted)]">Community Topic</label>
            <input
              type="text"
              maxLength={36}
              value={topicName}
              onChange={(e) => setTopicName(e.target.value)}
              placeholder="e.g. Analog Synths & Ambient"
              className="w-full min-h-[44px] px-4 py-2.5 rounded-full border-none outline-none bg-[var(--ql-surface)] text-sm text-[var(--ql-text)] placeholder:text-[var(--ql-muted)]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-[var(--ql-muted)]">Topic Prompt (optional)</label>
            <input
              type="text"
              maxLength={80}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Share notes or quiet listening picks"
              className="w-full min-h-[44px] px-4 py-2.5 rounded-full border-none outline-none bg-[var(--ql-surface)] text-sm text-[var(--ql-text)] placeholder:text-[var(--ql-muted)]"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-full border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-xs font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            style={{ backgroundImage: 'var(--ql-accent-gradient)', boxShadow: 'var(--ql-accent-glow)' }}
            className="min-h-[42px] px-5 rounded-full border-none outline-none hover:brightness-110 text-white text-xs font-semibold cursor-pointer"
          >
            Open Community
          </button>
        </div>
      </form>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Invite Friends Modal (One-Time Session-Style Invite Link)               */
/* -------------------------------------------------------------------------- */
interface InviteFriendsModalProps {
  isOpen: boolean;
  onClose: () => void;
  sessionCode?: string;
  alias?: string;
  onOpenInviteChannel: (channelId: string, timer: DisappearTimer) => Promise<void> | void;
}

function generateChannelToken(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const rand = Array.from({ length: 14 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `ql-inv-${rand}`;
}

function buildInviteUrl(channelId: string, alias?: string): string {
  const isDirectUid = !channelId.startsWith('ql-inv-');
  const query = new URLSearchParams({ invite: channelId });
  if (isDirectUid) {
    query.set('kind', 'direct');
    if (alias) query.set('name', alias);
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/?${query.toString()}`;
  }
  return `/?${query.toString()}`;
}

export const InviteFriendsModal: React.FC<InviteFriendsModalProps> = ({
  isOpen,
  onClose,
  sessionCode,
  alias,
  onOpenInviteChannel,
}) => {
  const [channelId, setChannelId] = useState(() => sessionCode || generateChannelToken());
  const [defaultTimer, setDefaultTimer] = useState<DisappearTimer>('5m');
  const [burnAfterOpen, setBurnAfterOpen] = useState(true);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const isDirectPersonalLink = Boolean(sessionCode && channelId === sessionCode);
  const inviteUrl = buildInviteUrl(channelId, isDirectPersonalLink ? alias : undefined);

  const handleCopy = () => {
    navigator.clipboard?.writeText(inviteUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-3xl border-none outline-none bg-[var(--ql-elevated)] p-6 space-y-5 text-[var(--ql-text)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div style={{ backgroundColor: 'var(--ql-accent-soft)', color: 'var(--ql-accent)' }}
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0">
              <Link2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Invite Friends</h2>
              <p className="text-xs text-[var(--ql-muted)]">
                {isDirectPersonalLink
                  ? 'Direct 1-on-1 private chat invite link'
                  : 'One-time private room invite link'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full border-none outline-none hover:bg-[var(--ql-surface)] text-[var(--ql-muted)] hover:text-[var(--ql-text)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={inviteUrl}
            className="w-full min-h-[42px] px-4 py-2 rounded-full border-none outline-none bg-[var(--ql-surface)] text-xs font-mono-tabular text-[var(--ql-text)]"
          />
          <button
            type="button"
            onClick={handleCopy}
            style={{ backgroundImage: 'var(--ql-accent-gradient)' }}
            className="min-h-[42px] px-4 py-2 rounded-full border-none outline-none hover:brightness-110 text-white text-xs font-medium flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        <div className="space-y-2">
          <label className="text-xs text-[var(--ql-muted)]">Default Disappearing Timer</label>
          <div className="grid grid-cols-5 gap-1.5 p-1 rounded-full bg-[var(--ql-surface)]">
            {TIMER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDefaultTimer(opt.value)}
                style={defaultTimer === opt.value ? { backgroundImage: 'var(--ql-accent-gradient)' } : undefined}
                className={`min-h-[34px] px-2 rounded-full border-none outline-none text-xs font-medium transition-all cursor-pointer ${
                  defaultTimer === opt.value
                    ? 'text-white'
                    : 'text-[var(--ql-muted)] hover:text-[var(--ql-text)]'
                }`}
              >
                {opt.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--ql-surface)] cursor-pointer">
          <div>
            <p className="text-xs font-medium">Burn link after 1 peer joins</p>
            <p className="text-[11px] text-[var(--ql-muted)]">Single-use ephemeral handoff</p>
          </div>
          <input
            type="checkbox"
            checked={burnAfterOpen}
            onChange={(e) => setBurnAfterOpen(e.target.checked)}
            style={{ accentColor: 'var(--ql-accent)' }}
            className="w-4 h-4 border-none outline-none cursor-pointer"
          />
        </label>

        <div className="p-3 rounded-2xl bg-[var(--ql-surface)] flex items-start gap-2.5 text-[11px] text-[var(--ql-muted)] leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-[var(--ql-accent-secondary)] shrink-0 mt-0.5" />
          <span>{CONSENT_REMINDER}</span>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setChannelId(generateChannelToken());
              setCopied(false);
            }}
            className="min-h-[42px] px-4 rounded-full border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-xs font-medium text-[var(--ql-muted)] hover:text-[var(--ql-text)] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Regenerate</span>
          </button>

          <button
            type="button"
            onClick={() => {
              handleCopy();
              if (!isDirectPersonalLink) {
                void onOpenInviteChannel(channelId, defaultTimer);
                setChannelId(generateChannelToken());
              }
              onClose();
            }}
            style={{ backgroundImage: 'var(--ql-accent-gradient)', boxShadow: 'var(--ql-accent-glow)' }}
            className="min-h-[42px] px-5 rounded-full border-none outline-none hover:brightness-110 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{isDirectPersonalLink ? 'Copy Invite Link' : 'Open & Copy Room'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. Mood Room Modal (#JustTalk, #Vent, #NightOwl, #QuietCompany)            */
/* -------------------------------------------------------------------------- */
interface MoodRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMatchHuman: (tag: MoodTag) => Promise<void> | void;
}

export const MoodRoomModal: React.FC<MoodRoomModalProps> = ({
  isOpen,
  onClose,
  onMatchHuman,
}) => {
  const [matchingTag, setMatchingTag] = useState<MoodTag | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleJoinRoom = async (tag: MoodTag) => {
    setMatchingTag(tag);
    setRoomError(null);
    try {
      await onMatchHuman(tag);
      onClose();
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'Unable to enter Mood Room right now.');
    } finally {
      setMatchingTag(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-3xl border-none outline-none bg-[var(--ql-elevated)] p-6 space-y-5 text-[var(--ql-text)] max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div style={{ backgroundColor: 'var(--ql-accent-soft)', color: 'var(--ql-accent)' }}
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0">
              <Hash className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Mood Rooms</h2>
              <p className="text-xs text-[var(--ql-muted)]">
                Live tag matchmaking with online humans · Zero AI
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full border-none outline-none hover:bg-[var(--ql-surface)] text-[var(--ql-muted)] hover:text-[var(--ql-text)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pre-Match Consent Banner */}
        <div className="p-3.5 rounded-2xl bg-[var(--ql-surface)] flex items-start gap-2.5 text-xs text-[var(--ql-muted)] leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-[var(--ql-accent)] shrink-0 mt-0.5" />
          <span>{CONSENT_REMINDER}</span>
        </div>

        {roomError && (
          <div className="p-3 rounded-2xl bg-[var(--ql-danger-surface)] text-xs text-[var(--ql-accent)]">
            {roomError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {MOOD_ROOMS.map((room) => {
            const isPairing = matchingTag === room.tag;
            return (
              <button
                key={room.tag}
                type="button"
                disabled={!!matchingTag}
                onClick={() => void handleJoinRoom(room.tag)}
                className="text-left p-4 rounded-2xl border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] transition-colors space-y-2 cursor-pointer disabled:opacity-60"
              >
                <div className="flex items-center justify-between gap-2">
                  <span style={{ color: 'var(--ql-accent)' }} className="text-sm font-semibold">
                    {room.tag}
                  </span>
                  <span className="text-[11px] tabular-nums text-[var(--ql-muted)]">
                    {room.onlineHumans} online
                  </span>
                </div>
                <p className="text-xs font-medium text-[var(--ql-text)]">{room.title}</p>
                <p className="text-xs text-[var(--ql-muted)] leading-relaxed">
                  {isPairing ? 'Matching with online human...' : room.description}
                </p>
              </button>
            );
          })}
        </div>

        <p className="text-[11px] text-[var(--ql-muted)] text-center">
          100% Human. Text-first MVP · Rate-limited against spam.
        </p>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. Two-Mode Safety Report Modal (Metadata Default vs Opt-In Evidence)      */
/* -------------------------------------------------------------------------- */
interface ReportModalProps {
  conversation: Conversation | null;
  onClose: () => void;
  onSubmitReport: (params: {
    conversation: Conversation;
    reason: ReportReason;
    includeEvidence: boolean;
    alsoBlock: boolean;
  }) => Promise<SafetyReportReceipt>;
}

const REPORT_REASONS: { value: ReportReason; label: string; detail: string }[] = [
  {
    value: 'sexual_harassment',
    label: 'Sexual Harassment',
    detail: 'Unwanted sexual remarks or coercion',
  },
  {
    value: 'threat',
    label: 'Threat or Violence',
    detail: 'Threats of harm, extortion, or doxxing',
  },
  {
    value: 'hate',
    label: 'Hate or Abuse',
    detail: 'Slurs, targeted harassment, or dehumanizing hate',
  },
  {
    value: 'scam',
    label: 'Scam or Phishing',
    detail: 'Fraudulent links, crypto/OTP scams, or impersonation',
  },
  {
    value: 'self_harm',
    label: 'Self-Harm Risk',
    detail: 'User expressing acute distress or self-harm intent',
  },
];

export const ReportModal: React.FC<ReportModalProps> = ({
  conversation,
  onClose,
  onSubmitReport,
}) => {
  const [reason, setReason] = useState<ReportReason>('sexual_harassment');
  const [includeEvidence, setIncludeEvidence] = useState(false);
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SafetyReportReceipt | null>(null);

  if (!conversation) return null;

  const recentCount = conversation.messages.filter((m) => m.sender !== 'system').slice(-10).length;

  const handleClose = () => {
    setReceipt(null);
    setErrorMsg(null);
    setIncludeEvidence(false);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await onSubmitReport({
        conversation,
        reason,
        includeEvidence,
        alsoBlock,
      });
      setReceipt(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send safety report.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-3xl border-none outline-none bg-[var(--ql-elevated)] p-6 space-y-5 text-[var(--ql-text)] max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div style={{ backgroundColor: 'var(--ql-accent-soft)', color: 'var(--ql-accent)' }} className="w-10 h-10 rounded-full flex items-center justify-center shrink-0">
              <Flag className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Report &amp; Safety Control</h2>
              <p className="text-xs text-[var(--ql-muted)]">
                {conversation.peerAlias} · Metadata-only by default
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full border-none outline-none hover:bg-[var(--ql-surface)] text-[var(--ql-muted)] hover:text-[var(--ql-text)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {receipt ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[var(--ql-surface)] space-y-2 text-xs">
              <div className="flex items-center gap-2 text-[var(--ql-text)] font-semibold">
                <ShieldCheck className="w-4 h-4 text-[var(--ql-accent)]" />
                <span>Safety Report Recorded ({receipt.reportId})</span>
              </div>
              <p className="text-[var(--ql-muted)] leading-relaxed">
                {receipt.capsuleCreated
                  ? `Encrypted evidence capsule (${receipt.capsuleMessageCount} messages) sealed with AES-256-GCM under a strict 7-day TTL. Never used for ads or AI training.`
                  : 'Metadata-only report logged (zero chat text included). Auto-purges in 24–72 hours.'}
              </p>
              <p className="text-[11px] text-[var(--ql-muted)]">
                Outcome: <span className="text-[var(--ql-text)] font-medium">{receipt.outcome}</span>
              </p>
            </div>

            <button
              type="button"
              onClick={handleClose}
              style={{ backgroundImage: 'var(--ql-accent-gradient)' }}
              className="w-full min-h-[42px] rounded-full border-none outline-none text-white text-xs font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs text-[var(--ql-muted)]">Select Reason</label>
              <div className="space-y-1.5">
                {REPORT_REASONS.map((item) => {
                  const selected = reason === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setReason(item.value)}
                      style={selected ? { backgroundColor: 'var(--ql-accent-soft)' } : undefined}
                      className={`w-full text-left px-3.5 py-2.5 rounded-2xl border-none outline-none transition-colors cursor-pointer ${
                        selected
                          ? 'text-[var(--ql-text)]'
                          : 'bg-[var(--ql-surface)] text-[var(--ql-text)] hover:bg-[var(--ql-surface-hover)]'
                      }`}
                    >
                      <p className="text-xs font-semibold">{item.label}</p>
                      <p className="text-[11px] text-[var(--ql-muted)]">{item.detail}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Opt-in AES-256-GCM Encrypted Evidence Capsule */}
            <label className="flex items-start justify-between gap-3 p-3.5 rounded-2xl bg-[var(--ql-surface)] cursor-pointer">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[var(--ql-text)] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[var(--ql-accent-secondary)]" />
                  <span>Include last {recentCount || 10} messages (Encrypted Capsule)</span>
                </p>
                <p className="text-[11px] text-[var(--ql-muted)] leading-relaxed">
                  Off by default (metadata only). When enabled, messages are encrypted via AES-256-GCM with a strict 7-day TTL for Trust &amp; Safety only.
                </p>
              </div>
              <input
                type="checkbox"
                checked={includeEvidence}
                onChange={(e) => setIncludeEvidence(e.target.checked)}
                style={{ accentColor: 'var(--ql-accent)' }}
                className="mt-1 w-4 h-4 border-none outline-none cursor-pointer shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--ql-surface)] cursor-pointer">
              <div>
                <p className="text-xs font-medium text-[var(--ql-text)]">
                  Block &amp; close session on both sides
                </p>
                <p className="text-[11px] text-[var(--ql-muted)]">
                  Immediately terminates this thread locally and notifies peer channel
                </p>
              </div>
              <input
                type="checkbox"
                checked={alsoBlock}
                onChange={(e) => setAlsoBlock(e.target.checked)}
                style={{ accentColor: 'var(--ql-accent)' }}
                className="w-4 h-4 border-none outline-none cursor-pointer shrink-0"
              />
            </label>

            {errorMsg && <p className="text-xs text-[var(--ql-accent)]">{errorMsg}</p>}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[40px] px-4 rounded-full border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                style={{ backgroundImage: 'var(--ql-accent-gradient)' }}
                className="min-h-[40px] px-5 rounded-full border-none outline-none hover:brightness-110 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {isSubmitting ? 'Submitting...' : alsoBlock ? 'Submit & Block' : 'Submit Report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. Safety Hash Modal                                                       */
/* -------------------------------------------------------------------------- */
interface SafetyHashModalProps {
  conversation: Conversation | null;
  onClose: () => void;
  onToggleVerified: (id: string) => void;
}

export const SafetyHashModal: React.FC<SafetyHashModalProps> = ({
  conversation,
  onClose,
  onToggleVerified,
}) => {
  if (!conversation) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-3xl border-none outline-none bg-[var(--ql-elevated)] p-6 space-y-5 text-[var(--ql-text)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div style={{ backgroundColor: 'var(--ql-accent-soft)', color: 'var(--ql-accent)' }}
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Safety Hash · {conversation.peerAlias}</h2>
              <p className="text-xs font-mono-tabular text-[var(--ql-muted)]">
                {conversation.safetyHash}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full border-none outline-none hover:bg-[var(--ql-surface)] text-[var(--ql-muted)] hover:text-[var(--ql-text)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2 p-4 rounded-2xl bg-[var(--ql-surface)] font-mono-tabular text-sm text-center tracking-wider">
          {conversation.safetyNumbers.map((block, idx) => (
            <span key={idx} className="py-1 text-[var(--ql-text)]">
              {block}
            </span>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-full border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-xs font-medium cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => onToggleVerified(conversation.id)}
            style={{ backgroundImage: 'var(--ql-accent-gradient)' }}
            className="min-h-[40px] px-5 rounded-full border-none outline-none hover:brightness-110 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{conversation.isVerified ? 'Verified Peer' : 'Mark Verified'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 8. Indie Project $3 Tip Modal                                              */
/* -------------------------------------------------------------------------- */
interface TipModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TipModal: React.FC<TipModalProps> = ({ isOpen, onClose }) => {
  const [tipped, setTipped] = useState(false);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-3xl border-none outline-none bg-[var(--ql-elevated)] p-6 space-y-4 text-[var(--ql-text)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div style={{ backgroundColor: 'var(--ql-accent-soft)', color: 'var(--ql-accent)' }}
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0">
              <Heart className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Support this Indie Project</h2>
              <p className="text-xs text-[var(--ql-muted)]">Early Access · 100% Free for everyone</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setTipped(false);
              onClose();
            }}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full border-none outline-none hover:bg-[var(--ql-surface)] text-[var(--ql-muted)] hover:text-[var(--ql-text)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[var(--ql-muted)] leading-relaxed">
          All features—direct chats, encrypted groups, communities, disappearing timers, and
          anonymous voice calls—are unlocked free with zero ads and zero AI tracking.
        </p>

        {tipped ? (
          <div className="p-4 rounded-2xl bg-[var(--ql-surface)] text-xs space-y-1">
            <p className="font-semibold text-[var(--ql-text)]">Thank you for supporting Quietline!</p>
            <p className="text-[var(--ql-muted)]">Local demo tip noted—zero payment records stored.</p>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-full border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-xs font-medium cursor-pointer"
            >
              Later
            </button>
            <button
              type="button"
              onClick={() => setTipped(true)}
              style={{ backgroundImage: 'var(--ql-accent-gradient)' }}
              className="min-h-[40px] px-5 rounded-full border-none outline-none hover:brightness-110 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Heart className="w-3.5 h-3.5" />
              <span>Send $3 Tip</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 9. Wipe All Data Confirmation Modal                                        */
/* -------------------------------------------------------------------------- */
interface WipeConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onWipeStay: () => void;
  onWipeAndExit: () => void;
}

export const WipeConfirmModal: React.FC<WipeConfirmModalProps> = ({
  isOpen,
  onClose,
  onWipeStay,
  onWipeAndExit,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-3xl border-none outline-none bg-[var(--ql-elevated)] p-6 space-y-4 text-[var(--ql-text)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              style={{ backgroundColor: 'var(--ql-accent-soft)', color: 'var(--ql-accent)' }}
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
            >
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Wipe All Data?</h2>
              <p className="text-xs text-[var(--ql-muted)]">Immediate conversation plane purge</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full border-none outline-none hover:bg-[var(--ql-surface)] text-[var(--ql-muted)] hover:text-[var(--ql-text)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[var(--ql-muted)] leading-relaxed">
          Permanently purges all direct chats, groups, communities, and voice state from your local session. Short-lived safety rate limits remain separate and auto-expire.
        </p>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-full border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-xs font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onWipeStay();
              onClose();
            }}
            style={{ backgroundColor: 'var(--ql-accent)' }}
            className="min-h-[40px] px-4 rounded-full border-none outline-none hover:brightness-110 text-white text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Wipe Chats</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onWipeAndExit();
              onClose();
            }}
            style={{ backgroundImage: 'var(--ql-accent-gradient)' }}
            className="min-h-[40px] px-5 rounded-full border-none outline-none hover:brightness-110 text-white text-xs font-semibold cursor-pointer"
          >
            Wipe &amp; Reset ID
          </button>
        </div>
      </div>
    </div>
  );
};
