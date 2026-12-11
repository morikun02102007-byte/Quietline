import React, { useState } from 'react';
import {
  Check,
  Copy,
  Flame,
  Globe,
  Hash,
  Heart,
  Link2,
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
import type { Conversation, DisappearTimer, MoodTag } from '../types/chat';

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
        className="w-full max-w-md rounded-3xl border-none outline-none bg-[#0E0E12] p-6 space-y-5 text-[#FFFFFF]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-r from-purple-600/25 via-fuchsia-600/25 to-pink-500/25 text-[#EC4899] flex items-center justify-center shrink-0">
              <MessageSquarePlus className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold">New Message</h2>
              <p className="text-xs text-[#8E8E93]">Start a direct 1-on-1 encrypted chat</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full border-none outline-none hover:bg-[#14141A] text-[#8E8E93] hover:text-[#FFFFFF] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <label className="text-xs text-[#8E8E93]">Peer Alias or Session ID (optional)</label>
          <input
            type="text"
            value={peerAlias}
            onChange={(e) => setPeerAlias(e.target.value)}
            placeholder="e.g. Harbor-308 (blank = random peer)"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-full border-none outline-none bg-[#14141A] text-sm text-[#FFFFFF] placeholder:text-[#8E8E93]"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs text-[#8E8E93]">Disappearing Timer</label>
          <div className="grid grid-cols-5 gap-1.5 p-1 rounded-full bg-[#14141A]">
            {TIMER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTimer(opt.value)}
                className={`min-h-[34px] px-2 rounded-full border-none outline-none text-xs font-medium transition-all cursor-pointer ${
                  timer === opt.value
                    ? 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white'
                    : 'text-[#8E8E93] hover:text-[#FFFFFF]'
                }`}
              >
                {opt.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-full border-none outline-none bg-[#14141A] hover:bg-[#1C1C24] text-xs font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="min-h-[42px] px-5 rounded-full border-none outline-none bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 hover:brightness-110 text-white text-xs font-semibold cursor-pointer shadow-[0_0_20px_rgba(236,72,153,0.28)]"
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
        className="w-full max-w-md rounded-3xl border-none outline-none bg-[#0E0E12] p-6 space-y-5 text-[#FFFFFF]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-r from-purple-600/25 via-fuchsia-600/25 to-pink-500/25 text-[#D946EF] flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Create Group</h2>
              <p className="text-xs text-[#8E8E93]">Encrypted ephemeral group chat</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full border-none outline-none hover:bg-[#14141A] text-[#8E8E93] hover:text-[#FFFFFF] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <label className="text-xs text-[#8E8E93]">Group Name</label>
          <input
            type="text"
            maxLength={32}
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder="e.g. Weekend Hiking Crew"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-full border-none outline-none bg-[#14141A] text-sm text-[#FFFFFF] placeholder:text-[#8E8E93]"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs text-[#8E8E93]">Invite Active Peers</label>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_GROUP_PEERS.map((alias) => {
              const active = selectedPeers.includes(alias);
              return (
                <button
                  key={alias}
                  type="button"
                  onClick={() => togglePeer(alias)}
                  className={`px-3.5 py-2 rounded-full border-none outline-none text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white'
                      : 'bg-[#14141A] text-[#8E8E93] hover:text-[#FFFFFF]'
                  }`}
                >
                  {alias}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs text-[#8E8E93]">Disappearing Timer</label>
          <div className="grid grid-cols-5 gap-1.5 p-1 rounded-full bg-[#14141A]">
            {TIMER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTimer(opt.value)}
                className={`min-h-[34px] px-2 rounded-full border-none outline-none text-xs font-medium transition-all cursor-pointer ${
                  timer === opt.value
                    ? 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white'
                    : 'text-[#8E8E93] hover:text-[#FFFFFF]'
                }`}
              >
                {opt.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-full border-none outline-none bg-[#14141A] hover:bg-[#1C1C24] text-xs font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="min-h-[42px] px-5 rounded-full border-none outline-none bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 hover:brightness-110 text-white text-xs font-semibold cursor-pointer shadow-[0_0_20px_rgba(236,72,153,0.28)]"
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
        className="w-full max-w-md rounded-3xl border-none outline-none bg-[#0E0E12] p-6 space-y-5 text-[#FFFFFF]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-r from-purple-600/25 via-fuchsia-600/25 to-pink-500/25 text-[#EC4899] flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Create Community</h2>
              <p className="text-xs text-[#8E8E93]">Open topic-based human community room</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full border-none outline-none hover:bg-[#14141A] text-[#8E8E93] hover:text-[#FFFFFF] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs text-[#8E8E93]">Community Topic</label>
            <input
              type="text"
              maxLength={36}
              value={topicName}
              onChange={(e) => setTopicName(e.target.value)}
              placeholder="e.g. Analog Synths & Ambient"
              className="w-full min-h-[44px] px-4 py-2.5 rounded-full border-none outline-none bg-[#14141A] text-sm text-[#FFFFFF] placeholder:text-[#8E8E93]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-[#8E8E93]">Topic Prompt (optional)</label>
            <input
              type="text"
              maxLength={80}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Share patches, tape loops, or quiet listening picks"
              className="w-full min-h-[44px] px-4 py-2.5 rounded-full border-none outline-none bg-[#14141A] text-sm text-[#FFFFFF] placeholder:text-[#8E8E93]"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-full border-none outline-none bg-[#14141A] hover:bg-[#1C1C24] text-xs font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="min-h-[42px] px-5 rounded-full border-none outline-none bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 hover:brightness-110 text-white text-xs font-semibold cursor-pointer shadow-[0_0_20px_rgba(236,72,153,0.28)]"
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
  onOpenInviteChannel: (channelId: string, timer: DisappearTimer) => void;
}

function generateChannelToken(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const rand = Array.from({ length: 14 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `ql-inv-${rand}`;
}

function buildInviteUrl(channelId: string): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/?invite=${encodeURIComponent(channelId)}`;
  }
  return `/?invite=${encodeURIComponent(channelId)}`;
}

export const InviteFriendsModal: React.FC<InviteFriendsModalProps> = ({
  isOpen,
  onClose,
  onOpenInviteChannel,
}) => {
  const [channelId, setChannelId] = useState(() => generateChannelToken());
  const [defaultTimer, setDefaultTimer] = useState<DisappearTimer>('5m');
  const [burnAfterOpen, setBurnAfterOpen] = useState(true);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const inviteUrl = buildInviteUrl(channelId);

  const handleCopy = () => {
    navigator.clipboard?.writeText(inviteUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-3xl border-none outline-none bg-[#0E0E12] p-6 space-y-5 text-[#FFFFFF]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-r from-purple-600/25 via-fuchsia-600/25 to-pink-500/25 text-[#EC4899] flex items-center justify-center shrink-0">
              <Link2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Invite Friends</h2>
              <p className="text-xs text-[#8E8E93]">One-time private Agora channel link</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full border-none outline-none hover:bg-[#14141A] text-[#8E8E93] hover:text-[#FFFFFF] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={inviteUrl}
            className="w-full min-h-[42px] px-4 py-2 rounded-full border-none outline-none bg-[#14141A] text-xs font-mono-tabular text-[#FFFFFF]"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[42px] px-4 py-2 rounded-full border-none outline-none bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 hover:brightness-110 text-white text-xs font-medium flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        <div className="space-y-2">
          <label className="text-xs text-[#8E8E93]">Default Disappearing Timer</label>
          <div className="grid grid-cols-5 gap-1.5 p-1 rounded-full bg-[#14141A]">
            {TIMER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDefaultTimer(opt.value)}
                className={`min-h-[34px] px-2 rounded-full border-none outline-none text-xs font-medium transition-all cursor-pointer ${
                  defaultTimer === opt.value
                    ? 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white'
                    : 'text-[#8E8E93] hover:text-[#FFFFFF]'
                }`}
              >
                {opt.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#14141A] cursor-pointer">
          <div>
            <p className="text-xs font-medium">Burn link after 1 peer joins</p>
            <p className="text-[11px] text-[#8E8E93]">Single-use ephemeral handoff</p>
          </div>
          <input
            type="checkbox"
            checked={burnAfterOpen}
            onChange={(e) => setBurnAfterOpen(e.target.checked)}
            className="w-4 h-4 accent-[#EC4899] border-none outline-none cursor-pointer"
          />
        </label>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setChannelId(generateChannelToken());
              setCopied(false);
            }}
            className="min-h-[42px] px-4 rounded-full border-none outline-none bg-[#14141A] hover:bg-[#1C1C24] text-xs font-medium text-[#8E8E93] hover:text-[#FFFFFF] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Regenerate</span>
          </button>

          <button
            type="button"
            onClick={() => {
              handleCopy();
              onOpenInviteChannel(channelId, defaultTimer);
              setChannelId(generateChannelToken());
              onClose();
            }}
            className="min-h-[42px] px-5 rounded-full border-none outline-none bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 hover:brightness-110 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_0_20px_rgba(236,72,153,0.28)]"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Open &amp; Copy Room</span>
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

  if (!isOpen) return null;

  const handleJoinRoom = async (tag: MoodTag) => {
    setMatchingTag(tag);
    try {
      await onMatchHuman(tag);
      onClose();
    } finally {
      setMatchingTag(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-3xl border-none outline-none bg-[#0E0E12] p-6 space-y-5 text-[#FFFFFF] max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-r from-purple-600/25 via-fuchsia-600/25 to-pink-500/25 text-[#EC4899] flex items-center justify-center shrink-0">
              <Hash className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Mood Rooms</h2>
              <p className="text-xs text-[#8E8E93]">
                Live Agora tag matchmaking with online humans · Zero AI
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full border-none outline-none hover:bg-[#14141A] text-[#8E8E93] hover:text-[#FFFFFF] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {MOOD_ROOMS.map((room) => {
            const isPairing = matchingTag === room.tag;
            return (
              <button
                key={room.tag}
                type="button"
                disabled={!!matchingTag}
                onClick={() => void handleJoinRoom(room.tag)}
                className="text-left p-4 rounded-2xl border-none outline-none bg-[#14141A] hover:bg-[#1B1B24] transition-colors space-y-2 cursor-pointer disabled:opacity-60"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold bg-gradient-to-r from-[#D946EF] to-[#EC4899] bg-clip-text text-transparent">
                    {room.tag}
                  </span>
                  <span className="text-[11px] tabular-nums text-[#8E8E93]">
                    {room.onlineHumans} online
                  </span>
                </div>
                <p className="text-xs font-medium text-[#FFFFFF]">{room.title}</p>
                <p className="text-xs text-[#8E8E93] leading-relaxed">
                  {isPairing ? 'Pairing via Agora RTM...' : room.description}
                </p>
              </button>
            );
          })}
        </div>

        <p className="text-[11px] text-[#8E8E93] text-center">
          100% Human. Zero AI bots or automated matching profiles.
        </p>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. Safety Hash Modal                                                       */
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
      <div className="w-full max-w-md rounded-3xl border-none outline-none bg-[#0E0E12] p-6 space-y-5 text-[#FFFFFF]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-r from-purple-600/25 via-fuchsia-600/25 to-pink-500/25 text-[#EC4899] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Safety Hash · {conversation.peerAlias}</h2>
              <p className="text-xs font-mono-tabular text-[#8E8E93]">
                {conversation.safetyHash}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full border-none outline-none hover:bg-[#14141A] text-[#8E8E93] hover:text-[#FFFFFF] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2 p-4 rounded-2xl bg-[#14141A] font-mono-tabular text-sm text-center tracking-wider">
          {conversation.safetyNumbers.map((block, idx) => (
            <span key={idx} className="py-1 text-[#FFFFFF]">
              {block}
            </span>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-full border-none outline-none bg-[#14141A] hover:bg-[#1C1C24] text-xs font-medium cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => onToggleVerified(conversation.id)}
            className="min-h-[40px] px-5 rounded-full border-none outline-none bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 hover:brightness-110 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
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
/* 7. Indie Project $3 Tip Modal                                              */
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
      <div className="w-full max-w-md rounded-3xl border-none outline-none bg-[#0E0E12] p-6 space-y-4 text-[#FFFFFF]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-r from-purple-600/25 via-fuchsia-600/25 to-pink-500/25 text-[#EC4899] flex items-center justify-center shrink-0">
              <Heart className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Support this Indie Project</h2>
              <p className="text-xs text-[#8E8E93]">Early Access · 100% Free for everyone</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setTipped(false);
              onClose();
            }}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full border-none outline-none hover:bg-[#14141A] text-[#8E8E93] hover:text-[#FFFFFF] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#8E8E93] leading-relaxed">
          All features—direct chats, encrypted groups, communities, disappearing timers, and
          anonymous voice calls—are unlocked free with zero ads and zero AI tracking.
        </p>

        {tipped ? (
          <div className="p-4 rounded-2xl bg-[#14141A] text-xs space-y-1">
            <p className="font-semibold text-[#FFFFFF]">Thank you for supporting Quietline!</p>
            <p className="text-[#8E8E93]">Local demo tip noted—zero payment records stored.</p>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-full border-none outline-none bg-[#14141A] hover:bg-[#1C1C24] text-xs font-medium cursor-pointer"
            >
              Later
            </button>
            <button
              type="button"
              onClick={() => setTipped(true)}
              className="min-h-[40px] px-5 rounded-full border-none outline-none bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 hover:brightness-110 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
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
/* 8. Wipe All Data Confirmation Modal                                        */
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
      <div className="w-full max-w-md rounded-3xl border-none outline-none bg-[#0E0E12] p-6 space-y-4 text-[#FFFFFF]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-pink-500/20 text-[#EC4899] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Wipe All Data?</h2>
              <p className="text-xs text-[#8E8E93]">Immediate local zero-trace purge</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full border-none outline-none hover:bg-[#14141A] text-[#8E8E93] hover:text-[#FFFFFF] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#8E8E93] leading-relaxed">
          Permanently purges all direct chats, groups, communities, media, and voice logs from this
          session.
        </p>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-full border-none outline-none bg-[#14141A] hover:bg-[#1C1C24] text-xs font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onWipeStay();
              onClose();
            }}
            className="min-h-[40px] px-4 rounded-full border-none outline-none bg-[#EC4899] hover:bg-[#DB2777] text-white text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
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
            className="min-h-[40px] px-5 rounded-full border-none outline-none bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 hover:brightness-110 text-white text-xs font-semibold cursor-pointer"
          >
            Wipe &amp; Reset ID
          </button>
        </div>
      </div>
    </div>
  );
};
