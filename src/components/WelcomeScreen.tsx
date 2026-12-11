import React, { useState } from 'react';
import { ArrowRight, Dices } from 'lucide-react';
import { generateRandomAlias } from '../data/mockHumanData';
import { BrandLogo } from './BrandLogo';

interface WelcomeScreenProps {
  onEnter: (alias: string) => void | Promise<void>;
  isEntering?: boolean;
  error?: string | null;
  pendingInviteChannel?: string | null;
  onNavigateLegal: (doc: 'privacy' | 'terms' | 'safety') => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  onEnter,
  isEntering = false,
  error = null,
  pendingInviteChannel = null,
  onNavigateLegal,
}) => {
  const [alias, setAlias] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isEntering) return;
    const chosen = alias.trim() || generateRandomAlias();
    void onEnter(chosen);
  };

  return (
    <div className="min-h-screen w-full bg-[#000000] text-[#FFFFFF] flex flex-col justify-between px-6 py-8">
      {/* Top wordmark */}
      <header className="w-full max-w-xl mx-auto flex items-center justify-center pt-2">
        <BrandLogo size="md" />
      </header>

      {/* Center Minimal Entry */}
      <main className="w-full max-w-md mx-auto my-auto py-12 space-y-8 text-center">
        <div className="space-y-4">
          <p className="text-xs font-medium bg-gradient-to-r from-[#D946EF] to-[#EC4899] bg-clip-text text-transparent">
            100% Human · Zero AI scanning your messages
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold leading-tight tracking-tight text-balance">
            Private Messaging. Zero Identity. Zero AI. Zero Trace.
          </h1>
          <p className="text-sm text-[#8E8E93] leading-relaxed">
            {pendingInviteChannel
              ? 'You were invited to a private 1-on-1 channel. Pick a temporary alias or enter anonymously to join.'
              : 'No phone number, no email, no permanent account, and zero server history.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex items-center gap-2 rounded-full bg-[#121216] px-4 py-1.5">
            <input
              id="ephemeral-alias"
              type="text"
              maxLength={24}
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="Optional temporary alias (e.g. Cedar-419)"
              autoComplete="off"
              className="w-full min-h-[42px] bg-transparent border-none outline-none text-sm text-[#FFFFFF] placeholder:text-[#8E8E93]"
            />
            <button
              type="button"
              onClick={() => setAlias(generateRandomAlias())}
              title="Random alias"
              aria-label="Random alias"
              className="w-9 h-9 rounded-full border-none outline-none hover:bg-[#1A1A22] text-[#8E8E93] hover:text-[#EC4899] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Dices className="w-4 h-4" />
            </button>
          </div>

          {error && (
            <p className="text-xs text-[#EC4899] px-2">{error}</p>
          )}

          <button
            type="submit"
            disabled={isEntering}
            className="w-full min-h-[48px] px-6 rounded-full border-none outline-none bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 hover:brightness-110 active:scale-[0.99] disabled:opacity-60 text-white text-sm font-medium flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_0_28px_rgba(236,72,153,0.32)]"
          >
            <span>
              {isEntering
                ? 'Creating Ephemeral Session...'
                : pendingInviteChannel
                ? alias.trim()
                  ? `Join Private Chat as ${alias.trim()}`
                  : 'Join Private Chat Anonymously'
                : alias.trim()
                ? `Enter as ${alias.trim()}`
                : 'Enter Anonymously'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </main>

      <footer className="w-full max-w-xl mx-auto text-center space-y-2 pb-2">
        <p className="text-xs text-[#8E8E93]">
          Early Access · 100% Free · All features unlocked
        </p>
        <div className="flex items-center justify-center gap-3 text-[11px] text-[#8E8E93]">
          <button
            type="button"
            onClick={() => onNavigateLegal('privacy')}
            className="border-none outline-none hover:text-[#FFFFFF] transition-colors cursor-pointer"
          >
            Privacy
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigateLegal('terms')}
            className="border-none outline-none hover:text-[#FFFFFF] transition-colors cursor-pointer"
          >
            Terms
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigateLegal('safety')}
            className="border-none outline-none hover:text-[#FFFFFF] transition-colors cursor-pointer"
          >
            Safety
          </button>
        </div>
      </footer>
    </div>
  );
};
