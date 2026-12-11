import React, { useEffect, useRef, useState } from 'react';
import { Copy, Check, Flame, Heart, Search, X } from 'lucide-react';
import type { SessionIdentity } from '../types/chat';
import { BrandLogo } from './BrandLogo';
import { GeometricAvatar } from './GeometricAvatar';
import { PWAInstallButton } from './PWAInstallButton';

interface MinimalHeaderProps {
  session: SessionIdentity;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenWipeModal: () => void;
  onOpenTipModal: () => void;
  onNavigateLegal: (doc: 'privacy' | 'terms' | 'safety') => void;
}

export const MinimalHeader: React.FC<MinimalHeaderProps> = ({
  session,
  searchQuery,
  onSearchChange,
  onOpenWipeModal,
  onOpenTipModal,
  onNavigateLegal,
}) => {
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  const handleCopySessionId = () => {
    navigator.clipboard?.writeText(session.sessionCode).catch(() => {});
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1600);
  };

  const handleCloseSearch = () => {
    onSearchChange('');
    setSearchOpen(false);
  };

  return (
    <header className="w-full bg-[#000000] px-4 sm:px-6 pt-4 pb-3 sticky top-0 z-30">
      <div className="max-w-3xl mx-auto h-11 flex items-center justify-between gap-3 relative">
        {/* Left: Circular Anonymous Profile Avatar + Popover */}
        <div className="relative flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            aria-label="Open anonymous session profile"
            className="w-10 h-10 rounded-full border-none outline-none flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
          >
            <GeometricAvatar seed={session.avatarSeed} size={36} />
          </button>

          {profileOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setProfileOpen(false)}
              />
              <div className="absolute left-0 top-12 w-72 rounded-2xl border-none outline-none bg-[#0E0E12] p-4 shadow-2xl z-40 space-y-3.5 text-[#FFFFFF]">
                <div className="flex items-center gap-3">
                  <GeometricAvatar seed={session.avatarSeed} size={40} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{session.alias}</p>
                    <p className="text-[11px] text-[#8E8E93]">
                      100% Human · Zero AI
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#14141A] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#8E8E93]">Temporary Session ID</span>
                    <button
                      type="button"
                      onClick={handleCopySessionId}
                      className="border-none outline-none text-[11px] text-[#EC4899] hover:text-pink-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedId ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="text-xs font-mono-tabular text-[#FFFFFF] tracking-wide break-all">
                    {session.sessionCode}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <PWAInstallButton />

                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onOpenTipModal();
                    }}
                    className="w-full min-h-[38px] px-3 py-2 rounded-xl border-none outline-none bg-[#14141A] hover:bg-[#1B1B24] text-xs font-medium text-[#8E8E93] hover:text-[#FFFFFF] flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Heart className="w-3.5 h-3.5 text-[#EC4899]" />
                      <span>Support Indie Project ($3)</span>
                    </span>
                    <span className="text-[10px] text-[#8E8E93]">Free</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onOpenWipeModal();
                    }}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border-none outline-none bg-[#181016] hover:bg-[#23141F] text-xs font-semibold text-[#EC4899] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>Wipe All Data</span>
                  </button>
                </div>

                {/* Legal & Transparency Links */}
                <div className="pt-2 flex items-center justify-around text-[11px] text-[#8E8E93]">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigateLegal('privacy');
                    }}
                    className="border-none outline-none hover:text-[#FFFFFF] cursor-pointer"
                  >
                    Privacy
                  </button>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigateLegal('terms');
                    }}
                    className="border-none outline-none hover:text-[#FFFFFF] cursor-pointer"
                  >
                    Terms
                  </button>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigateLegal('safety');
                    }}
                    className="border-none outline-none hover:text-[#FFFFFF] cursor-pointer"
                  >
                    Safety
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Center: Clean Minimalist Wordmark with Subtle Purple-Pink Dot */}
        {!searchOpen && (
          <div className="absolute left-1/2 -translate-x-1/2 pointer-events-none">
            <BrandLogo size="sm" />
          </div>
        )}

        {/* Right: Minimalist Search Icon -> Expandable #121216 Pill Search Bar */}
        <div className={`flex items-center justify-end ${searchOpen ? 'flex-1 ml-2' : 'shrink-0'}`}>
          {searchOpen ? (
            <div className="w-full max-w-sm h-10 px-3.5 rounded-full bg-[#121216] flex items-center gap-2 transition-all">
              <Search className="w-4 h-4 text-[#8E8E93] shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search chats, groups, communities..."
                className="w-full bg-transparent border-none outline-none text-sm text-[#FFFFFF] placeholder:text-[#8E8E93]"
              />
              <button
                type="button"
                onClick={handleCloseSearch}
                aria-label="Close search"
                className="w-7 h-7 rounded-full border-none outline-none text-[#8E8E93] hover:text-[#FFFFFF] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search conversations"
              className="w-10 h-10 rounded-full border-none outline-none hover:bg-[#0E0E12] text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
