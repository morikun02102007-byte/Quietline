import React, { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { SessionIdentity } from '../types/chat';
import { BrandLogo } from './BrandLogo';
import { GeometricAvatar } from './GeometricAvatar';

interface MinimalHeaderProps {
  session: SessionIdentity;
  searchQuery: string;
  pendingRequestsCount?: number;
  onSearchChange: (q: string) => void;
  onOpenSettings: () => void;
}

export const MinimalHeader: React.FC<MinimalHeaderProps> = ({
  session,
  searchQuery,
  pendingRequestsCount = 0,
  onSearchChange,
  onOpenSettings,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  const handleCloseSearch = () => {
    onSearchChange('');
    setSearchOpen(false);
  };

  return (
    <header className="w-full bg-[var(--ql-bg)] px-4 sm:px-6 pt-4 pb-3 sticky top-0 z-30">
      <div className="max-w-3xl mx-auto h-11 flex items-center justify-between gap-3 relative">
        {/* Left: Circular Anonymous Profile Avatar -> Opens Full-Screen Settings */}
        <div className="relative flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open Settings and profile"
            title="Settings"
            className="w-11 h-11 -ml-1 rounded-full border-none outline-none flex items-center justify-center hover:scale-105 transition-transform cursor-pointer relative"
          >
            <GeometricAvatar seed={session.avatarSeed} size={36} />
            {pendingRequestsCount > 0 && (
              <span
                aria-label={`${pendingRequestsCount} message requests`}
                style={{ backgroundImage: 'var(--ql-accent-gradient)' }}
                className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full ring-2 ring-[var(--ql-bg)]"
              />
            )}
          </button>
        </div>

        {/* Center: Clean Minimalist Wordmark with Subtle Accent Dot */}
        {!searchOpen && (
          <div className="absolute left-1/2 -translate-x-1/2 pointer-events-none">
            <BrandLogo size="sm" />
          </div>
        )}

        {/* Right: Minimalist Search Icon -> Expandable Pill Search Bar */}
        <div className={`flex items-center justify-end ${searchOpen ? 'flex-1 ml-2' : 'shrink-0'}`}>
          {searchOpen ? (
            <div className="w-full max-w-sm h-10 px-3.5 rounded-full bg-[var(--ql-card)] flex items-center gap-2 transition-all">
              <Search className="w-4 h-4 text-[var(--ql-muted)] shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search chats, groups, communities..."
                className="w-full bg-transparent border-none outline-none text-sm text-[var(--ql-text)] placeholder:text-[var(--ql-muted)]"
              />
              <button
                type="button"
                onClick={handleCloseSearch}
                aria-label="Close search"
                className="w-7 h-7 rounded-full border-none outline-none text-[var(--ql-muted)] hover:text-[var(--ql-text)] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search conversations"
              className="w-11 h-11 -mr-1 rounded-full border-none outline-none hover:bg-[var(--ql-elevated)] text-[var(--ql-text)] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
