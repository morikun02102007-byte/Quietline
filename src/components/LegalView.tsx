import React, { useEffect } from 'react';
import { ArrowLeft, Cpu, Database, Flame, Lock, ShieldCheck, UserX, Users } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export type LegalDocType = 'privacy' | 'terms' | 'safety';

interface LegalViewProps {
  docType: LegalDocType;
  onBack: () => void;
}

export const LegalView: React.FC<LegalViewProps> = ({ docType, onBack }) => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [docType]);

  const titles: Record<LegalDocType, { title: string; subtitle: string; icon: React.ReactNode }> = {
    privacy: {
      title: 'Privacy Policy',
      subtitle: 'The Zero-Trace Promise · Updated December 2026',
      icon: <Lock className="w-5 h-5 text-[#EC4899]" />,
    },
    terms: {
      title: 'Terms of Service',
      subtitle: 'Zero-Friction Ephemeral Usage · Updated December 2026',
      icon: <ShieldCheck className="w-5 h-5 text-[#D946EF]" />,
    },
    safety: {
      title: 'Safety & Community',
      subtitle: '100% Human-Only · Zero AI · Updated December 2026',
      icon: <Users className="w-5 h-5 text-[#EC4899]" />,
    },
  };

  const current = titles[docType];

  return (
    <div className="h-screen w-full bg-[#000000] text-[#FFFFFF] flex flex-col overflow-hidden">
      {/* Top Header (Zero borders, zero divider) */}
      <header className="w-full px-4 sm:px-6 pt-4 pb-3 bg-[#000000] z-30 shrink-0">
        <div className="max-w-3xl mx-auto h-11 flex items-center justify-between gap-3 relative">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to messenger"
            className="w-10 h-10 -ml-1 rounded-full border-none outline-none hover:bg-[#121216] text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer shrink-0 z-10"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="absolute left-1/2 -translate-x-1/2 pointer-events-none">
            <BrandLogo size="sm" />
          </div>

          <div className="w-10 shrink-0" />
        </div>
      </header>

      {/* Content Stream */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 pt-4 pb-24">
        <div className="max-w-2xl mx-auto space-y-8">
          {/* Title Hero */}
          <div className="space-y-3 text-center py-6">
            <div className="w-12 h-12 rounded-2xl bg-[#0E0E12] flex items-center justify-center mx-auto shadow-[0_8px_30px_rgba(0,0,0,0.8)]">
              {current.icon}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#FFFFFF]">
              {current.title}
            </h1>
            <p className="text-xs font-medium bg-gradient-to-r from-[#D946EF] to-[#EC4899] bg-clip-text text-transparent">
              {current.subtitle}
            </p>
          </div>

          {docType === 'privacy' && (
            <div className="space-y-6 text-sm text-[#8E8E93] leading-relaxed">
              <div className="p-5 rounded-3xl bg-[#0E0E12] space-y-3">
                <div className="flex items-center gap-2.5 text-[#FFFFFF] font-semibold text-sm">
                  <Database className="w-4 h-4 text-[#EC4899]" />
                  <h2>Zero-Database &amp; Ephemeral Architecture</h2>
                </div>
                <p>
                  Quietline operates on a strictly zero-database message architecture. We do not maintain
                  any central SQL or cloud databases storing message history. All text, disappearing
                  timers, reactions, and ephemeral media attachments flow in real time through Agora
                  channels and reside solely in your browser's volatile memory. Once your disappearing
                  timer expires or you click <span className="text-[#FFFFFF]">Wipe All Data</span>,
                  messages vanish instantly with zero server traces.
                </p>
              </div>

              <div className="p-5 rounded-3xl bg-[#0E0E12] space-y-3">
                <div className="flex items-center gap-2.5 text-[#FFFFFF] font-semibold text-sm">
                  <UserX className="w-4 h-4 text-[#D946EF]" />
                  <h2>Zero Identity Collection</h2>
                </div>
                <p>
                  We believe private communication requires zero personal surveillance. Authentication via
                  Clerk is used exclusively to provision ephemeral, anonymous session identifiers. We never
                  require, collect, or store phone numbers, real names, email addresses, or government
                  IDs. Your profile avatar is generated deterministically from your temporary session code.
                </p>
              </div>

              <div className="p-5 rounded-3xl bg-[#0E0E12] space-y-3">
                <div className="flex items-center gap-2.5 text-[#FFFFFF] font-semibold text-sm">
                  <Cpu className="w-4 h-4 text-[#EC4899]" />
                  <h2>100% Human-Only (Zero AI)</h2>
                </div>
                <p>
                  Quietline contains zero AI bots, zero language model training scrapers, and zero automated
                  message analysis. No artificial intelligence reads, indexes, or scans your conversations.
                  Every chat participant is a verified human being.
                </p>
              </div>
            </div>
          )}

          {docType === 'terms' && (
            <div className="space-y-6 text-sm text-[#8E8E93] leading-relaxed">
              <div className="p-5 rounded-3xl bg-[#0E0E12] space-y-3">
                <div className="flex items-center gap-2.5 text-[#FFFFFF] font-semibold text-sm">
                  <ShieldCheck className="w-4 h-4 text-[#D946EF]" />
                  <h2>Ephemeral Usage &amp; Access</h2>
                </div>
                <p>
                  By entering Quietline, you acknowledge that all communications are ephemeral and unbacked
                  by permanent cloud logs. You are solely responsible for managing your disappearing
                  timers and safeguarding your session invite links.
                </p>
              </div>

              <div className="p-5 rounded-3xl bg-[#0E0E12] space-y-3">
                <div className="flex items-center gap-2.5 text-[#FFFFFF] font-semibold text-sm">
                  <Flame className="w-4 h-4 text-[#EC4899]" />
                  <h2>Instant Purge &amp; Control</h2>
                </div>
                <p>
                  Because we store no server history, we cannot recover deleted messages, expired media, or
                  wiped sessions. You maintain absolute control to leave channels or purge your local session
                  state at any moment with a single click.
                </p>
              </div>
            </div>
          )}

          {docType === 'safety' && (
            <div className="space-y-6 text-sm text-[#8E8E93] leading-relaxed">
              <div className="p-5 rounded-3xl bg-[#0E0E12] space-y-3">
                <div className="flex items-center gap-2.5 text-[#FFFFFF] font-semibold text-sm">
                  <Users className="w-4 h-4 text-[#EC4899]" />
                  <h2>Human-Only Standards</h2>
                </div>
                <p>
                  Quietline is built for respectful, private human-to-human connection. Users must be 18+ to
                  participate. Harassment, hate speech, spam, unauthorized commercial solicitation, and
                  illegal content are strictly prohibited.
                </p>
              </div>

              <div className="p-5 rounded-3xl bg-[#0E0E12] space-y-3">
                <div className="flex items-center gap-2.5 text-[#FFFFFF] font-semibold text-sm">
                  <Lock className="w-4 h-4 text-[#D946EF]" />
                  <h2>Self-Moderation &amp; Control</h2>
                </div>
                <p>
                  As conversations are end-to-end encrypted and unread by AI moderators, safety relies on
                  peer discretion. If you encounter unwanted contact in direct chats, groups, or mood
                  rooms, you can instantly leave, block, or wipe the conversation history without leaving a
                  trace.
                </p>
              </div>
            </div>
          )}

          <div className="pt-4 pb-12 text-center text-xs text-[#8E8E93]">
            Quietline · 100% Human · Zero AI · Zero Trace
          </div>
        </div>
      </div>
    </div>
  );
};
