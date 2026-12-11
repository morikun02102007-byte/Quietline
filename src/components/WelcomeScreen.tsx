import React, { useState } from 'react';
import { ArrowRight, Check, Dices, ShieldCheck } from 'lucide-react';
import { generateRandomAlias } from '../data/mockHumanData';
import { BrandLogo } from './BrandLogo';

interface WelcomeScreenProps {
  onEnter: (alias: string, isAdultConfirmed: boolean) => void | Promise<void>;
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
  const [isAdultConfirmed, setIsAdultConfirmed] = useState(false);
  const [gateHint, setGateHint] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isEntering) return;
    if (!isAdultConfirmed) {
      setGateHint('Please confirm that you are 18 or older to start a session.');
      return;
    }
    setGateHint(null);
    const chosen = alias.trim() || generateRandomAlias();
    void onEnter(chosen, true);
  };

  const activeError = gateHint || error;

  return (
    <div className="min-h-screen w-full bg-[#000000] text-[#FFFFFF] flex flex-col justify-between px-6 py-8">
      {/* Top wordmark */}
      <header className="w-full max-w-xl mx-auto flex items-center justify-center pt-2">
        <BrandLogo size="md" />
      </header>

      {/* Center Minimal Entry */}
      <main className="w-full max-w-md mx-auto my-auto py-10 space-y-7 text-center">
        <div className="space-y-4">
          <p className="text-xs font-medium bg-gradient-to-r from-[#D946EF] to-[#EC4899] bg-clip-text text-transparent">
            100% Human · Zero AI scanning · 18+ Only
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold leading-tight tracking-tight text-balance">
            Anonymous to peers. Temporary by default.
          </h1>
          <p className="text-sm text-[#8E8E93] leading-relaxed">
            {pendingInviteChannel
              ? 'You were invited to a private 1-on-1 channel. Pick a temporary alias or enter anonymously to join.'
              : 'Zero trace between sessions and no behavioral profiles. Minimal short-lived safety tokens protect against spam and harassment.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-left">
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

          {/* 18+ Eligibility & Consent Card (Borderless #0E0E12) */}
          <button
            type="button"
            role="checkbox"
            aria-checked={isAdultConfirmed}
            onClick={() => {
              setIsAdultConfirmed((prev) => !prev);
              setGateHint(null);
            }}
            className="w-full p-3.5 rounded-2xl border-none outline-none bg-[#0E0E12] hover:bg-[#14141A] flex items-start gap-3 text-left transition-colors cursor-pointer"
          >
            <span
              className={`mt-0.5 w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-all ${
                isAdultConfirmed
                  ? 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white'
                  : 'bg-[#1C1C24] text-transparent'
              }`}
            >
              <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
            </span>
            <span className="space-y-1">
              <span className="block text-xs font-medium text-[#FFFFFF]">
                I confirm I am 18 years or older
              </span>
              <span className="block text-[11px] text-[#8E8E93] leading-relaxed">
                Do not share personal information. You can block, report, or end &amp; wipe any session at any time. Text-first MVP (no file or image uploads).
              </span>
            </span>
          </button>

          {activeError && (
            <p className="text-xs text-[#EC4899] px-2 text-center">{activeError}</p>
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

          <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#8E8E93] pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#D946EF]" />
            <span>Safety-aware by design · Zero cross-session profiling</span>
          </p>
        </form>
      </main>

      <footer className="w-full max-w-xl mx-auto text-center space-y-2 pb-2">
        <p className="text-xs text-[#8E8E93]">
          Early Access · 18+ Only · Zero AI · Text-First MVP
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
