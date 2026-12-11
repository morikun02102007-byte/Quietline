import React, { useMemo, useState } from 'react';
import {
  Globe,
  Hash,
  Link2,
  Lock,
  MessageSquarePlus,
  Plus,
  Users,
} from 'lucide-react';
import type { Conversation } from '../types/chat';
import { GeometricAvatar } from './GeometricAvatar';

interface UnifiedFeedProps {
  conversations: Conversation[];
  searchQuery: string;
  onSelectConversation: (id: string) => void;
  onOpenNewMessage: () => void;
  onOpenCreateGroup: () => void;
  onOpenCreateCommunity: () => void;
  onOpenInviteFriends: () => void;
  onOpenMoodRooms: () => void;
}

function formatShortTime(ts: number): string {
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'now';
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return '1d';
}

export const UnifiedFeed: React.FC<UnifiedFeedProps> = ({
  conversations,
  searchQuery,
  onSelectConversation,
  onOpenNewMessage,
  onOpenCreateGroup,
  onOpenCreateCommunity,
  onOpenInviteFriends,
  onOpenMoodRooms,
}) => {
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...conversations].sort((a, b) => b.lastActivityAt - a.lastActivityAt);
    if (!q) return sorted;
    return sorted.filter(
      (c) =>
        c.peerAlias.toLowerCase().includes(q) ||
        c.sourceLabel.toLowerCase().includes(q) ||
        c.kind.toLowerCase().includes(q) ||
        c.messages.some((m) => m.text.toLowerCase().includes(q))
    );
  }, [conversations, searchQuery]);

  const renderTypeIcon = (kind: Conversation['kind']) => {
    if (kind === 'group') return <Users className="w-3.5 h-3.5 text-[var(--ql-muted)] shrink-0" />;
    if (kind === 'community') return <Globe className="w-3.5 h-3.5 text-[var(--ql-accent)] shrink-0" />;
    return <Lock className="w-3 h-3 text-[var(--ql-muted)] shrink-0" />;
  };

  return (
    <div className="flex-1 w-full overflow-y-auto bg-[var(--ql-bg)] relative">
      {/* Spacious Centered Unified List */}
      <div className="max-w-2xl mx-auto px-3 sm:px-6 pt-3 pb-32 space-y-1">
        {filtered.length === 0 ? (
          <div className="py-24 px-6 text-center space-y-3">
            <p className="text-base font-medium text-[var(--ql-text)]">
              {conversations.length === 0 ? 'Zero trace. Clean slate.' : 'No matching conversations'}
            </p>
            <p className="text-sm text-[var(--ql-muted)] max-w-sm mx-auto leading-relaxed">
              {conversations.length === 0
                ? 'No active sessions yet. Tap + to start a private chat, create a group, or join a Mood Room.'
                : 'Try searching a different alias, group, or community name.'}
            </p>
          </div>
        ) : (
          filtered.map((conv) => {
            const visibleMessages = conv.messages.filter((m) => m.sender !== 'system');
            const lastMsg =
              visibleMessages[visibleMessages.length - 1] ??
              conv.messages[conv.messages.length - 1];

            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => onSelectConversation(conv.id)}
                className="w-full text-left px-4 py-3.5 rounded-2xl border-none outline-none bg-transparent hover:bg-[var(--ql-elevated)] active:bg-[var(--ql-surface)] flex items-center gap-3.5 transition-colors cursor-pointer"
              >
                {/* Avatar */}
                <GeometricAvatar seed={conv.avatarSeed} size={46} />

                {/* Middle: Name + Subtle Type Icon + Last Preview */}
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[15px] font-medium text-[var(--ql-text)] truncate">
                        {conv.peerAlias}
                      </span>
                      {renderTypeIcon(conv.kind)}
                    </div>
                    <span className="text-xs tabular-nums text-[var(--ql-muted)] shrink-0">
                      {formatShortTime(conv.lastActivityAt)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <p
                      className={`text-sm truncate ${
                        conv.isTyping ? 'text-[var(--ql-accent)] font-medium' : 'text-[var(--ql-muted)]'
                      }`}
                    >
                      {conv.isTyping
                        ? 'typing...'
                        : lastMsg
                        ? lastMsg.text
                        : 'No messages yet'}
                    </p>

                    {conv.unreadCount > 0 && (
                      <span
                        aria-label={`${conv.unreadCount} unread`}
                        style={{
                          backgroundImage: 'var(--ql-accent-gradient)',
                          boxShadow: 'var(--ql-accent-glow)',
                        }}
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                      />
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Floating Bottom Action Cluster (No solid bottom bar container) */}
      <div className="fixed bottom-6 right-5 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 z-30 flex items-center gap-3 pointer-events-none">
        {/* Popover Backdrop */}
        {plusMenuOpen && (
          <div
            className="fixed inset-0 z-20 pointer-events-auto"
            onClick={() => setPlusMenuOpen(false)}
          />
        )}

        {/* Primary Circular + Button with Floating Menu */}
        <div className="relative pointer-events-auto z-30">
          {plusMenuOpen && (
            <div className="absolute bottom-16 left-0 sm:left-1/2 sm:-translate-x-1/2 w-60 rounded-2xl border-none outline-none bg-[var(--ql-card)] p-2 shadow-[var(--ql-shadow)] space-y-1">
              <button
                type="button"
                onClick={() => {
                  setPlusMenuOpen(false);
                  onOpenNewMessage();
                }}
                className="w-full text-left px-3.5 py-2.5 rounded-xl border-none outline-none hover:bg-[var(--ql-surface-hover)] text-sm text-[var(--ql-text)] flex items-center gap-3 transition-colors cursor-pointer"
              >
                <MessageSquarePlus className="w-4 h-4 text-[var(--ql-accent)] shrink-0" />
                <span>New Message</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPlusMenuOpen(false);
                  onOpenCreateGroup();
                }}
                className="w-full text-left px-3.5 py-2.5 rounded-xl border-none outline-none hover:bg-[var(--ql-surface-hover)] text-sm text-[var(--ql-text)] flex items-center gap-3 transition-colors cursor-pointer"
              >
                <Users className="w-4 h-4 text-[var(--ql-accent-secondary)] shrink-0" />
                <span>Create Group</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPlusMenuOpen(false);
                  onOpenCreateCommunity();
                }}
                className="w-full text-left px-3.5 py-2.5 rounded-xl border-none outline-none hover:bg-[var(--ql-surface-hover)] text-sm text-[var(--ql-text)] flex items-center gap-3 transition-colors cursor-pointer"
              >
                <Globe className="w-4 h-4 text-[var(--ql-accent)] shrink-0" />
                <span>Create Community</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPlusMenuOpen(false);
                  onOpenInviteFriends();
                }}
                className="w-full text-left px-3.5 py-2.5 rounded-xl border-none outline-none hover:bg-[var(--ql-surface-hover)] text-sm text-[var(--ql-text)] flex items-center gap-3 transition-colors cursor-pointer"
              >
                <Link2 className="w-4 h-4 text-[var(--ql-accent-secondary)] shrink-0" />
                <span>Invite Friends</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setPlusMenuOpen((v) => !v)}
            aria-label="Create new chat, group, community, or invite"
            style={{
              backgroundImage: 'var(--ql-accent-gradient)',
              boxShadow: 'var(--ql-accent-glow)',
            }}
            className={`w-14 h-14 rounded-full border-none outline-none hover:brightness-110 active:scale-95 text-white flex items-center justify-center transition-all cursor-pointer ${
              plusMenuOpen ? 'rotate-45' : ''
            }`}
          >
            <Plus className="w-6 h-6" strokeWidth={2.2} />
          </button>
        </div>

        {/* Secondary Mood Rooms Pill Button */}
        <button
          type="button"
          onClick={() => {
            setPlusMenuOpen(false);
            onOpenMoodRooms();
          }}
          className="pointer-events-auto z-30 h-14 px-5 rounded-full border-none outline-none bg-[var(--ql-card)] hover:bg-[var(--ql-surface-hover)] active:scale-[0.98] flex items-center gap-2 transition-all cursor-pointer shadow-[var(--ql-shadow)] whitespace-nowrap"
        >
          <Hash className="w-4 h-4 text-[var(--ql-accent)] shrink-0" />
          <span
            style={{ backgroundImage: 'var(--ql-accent-gradient)' }}
            className="text-sm font-medium bg-clip-text text-transparent"
          >
            Mood Rooms
          </span>
        </button>
      </div>
    </div>
  );
};
