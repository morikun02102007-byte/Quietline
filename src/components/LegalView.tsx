import React, { useEffect } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  Cpu,
  Database,
  Flame,
  Lock,
  ShieldCheck,
  UserX,
  Users,
} from 'lucide-react';

export type LegalDocType = 'privacy' | 'terms' | 'safety';

interface LegalViewProps {
  docType: LegalDocType;
  onBack: () => void;
  onSwitchDoc?: (doc: LegalDocType) => void;
}

export const LegalView: React.FC<LegalViewProps> = ({
  docType,
  onBack,
  onSwitchDoc,
}) => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [docType]);

  const meta: Record<
    LegalDocType,
    {
      headerTitle: string;
      heroSubtitle: string;
      badge: string;
    }
  > = {
    privacy: {
      headerTitle: 'Privacy Policy',
      heroSubtitle: 'The Zero-Trace Promise',
      badge: 'Updated: December 2026',
    },
    terms: {
      headerTitle: 'Terms of Service',
      heroSubtitle: 'Simple, human-readable rules for zero-trace sessions',
      badge: 'Updated: December 2026',
    },
    safety: {
      headerTitle: 'Safety Guidelines',
      heroSubtitle: 'Human-Only Community & Self-Moderation',
      badge: 'Updated: December 2026',
    },
  };

  const current = meta[docType];

  return (
    <div className="h-screen w-full bg-[#000000] text-[#FFFFFF] flex flex-col overflow-hidden">
      {/* Top Pitch-Black Header: Back Arrow + Centered Crisp Title + Subtle Purple-Pink Badge */}
      <header className="w-full px-4 sm:px-6 pt-4 pb-3 bg-[#000000] z-30 shrink-0">
        <div className="max-w-3xl mx-auto min-h-[48px] flex items-center justify-between gap-3 relative">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to messenger"
            className="w-10 h-10 -ml-1 rounded-full border-none outline-none hover:bg-[#121216] text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer shrink-0 z-10"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center justify-center text-center pointer-events-none max-w-[68%]">
            <h1 className="text-[15px] sm:text-base font-semibold tracking-tight text-[#FFFFFF] truncate">
              {current.headerTitle}
            </h1>
            <span className="mt-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-purple-600/20 via-fuchsia-600/20 to-pink-500/20 text-[10px] font-medium bg-clip-text text-transparent bg-[linear-gradient(to_right,#D946EF,#EC4899)]">
              {current.badge}
            </span>
          </div>

          <div className="w-10 shrink-0" />
        </div>
      </header>

      {/* Generous Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 pt-4 pb-24">
        <div className="max-w-2xl mx-auto space-y-8">
          {/* Intro Subtitle + Doc Switcher Pills */}
          <div className="text-center space-y-4 pt-2">
            <p className="text-sm text-[#8E8E93]">{current.heroSubtitle}</p>

            {onSwitchDoc && (
              <div className="inline-flex items-center gap-1.5 p-1 rounded-full bg-[#0E0E12]">
                {(
                  [
                    { id: 'privacy', label: 'Privacy' },
                    { id: 'terms', label: 'Terms' },
                    { id: 'safety', label: 'Safety' },
                  ] as const
                ).map((item) => {
                  const active = docType === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSwitchDoc(item.id)}
                      className={`px-3.5 py-1.5 rounded-full border-none outline-none text-xs font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white'
                          : 'text-[#8E8E93] hover:text-[#FFFFFF]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {docType === 'privacy' && (
            <div className="space-y-5 text-sm text-[#8E8E93] leading-relaxed">
              <div className="p-6 rounded-3xl bg-[#0E0E12] space-y-3">
                <div className="flex items-center gap-2.5 text-[#FFFFFF] font-semibold text-[15px]">
                  <Database className="w-4 h-4 text-[#EC4899] shrink-0" />
                  <h2>Zero-Database &amp; Ephemeral Architecture</h2>
                </div>
                <p>
                  Quietline has no central message database—we do not run Supabase, SQL, or cloud
                  tables to archive your conversations. Messages and anonymous voice streams are
                  routed in real time via Agora channels and live temporarily in your local browser
                  memory only until your disappearing timer expires or you click{' '}
                  <span className="text-[#FFFFFF] font-medium">Wipe All Data</span>.
                </p>
              </div>

              <div className="p-6 rounded-3xl bg-[#0E0E12] space-y-3">
                <div className="flex items-center gap-2.5 text-[#FFFFFF] font-semibold text-[15px]">
                  <UserX className="w-4 h-4 text-[#D946EF] shrink-0" />
                  <h2>Zero Identity Collection</h2>
                </div>
                <p>
                  Authentication uses Clerk solely to generate ephemeral, anonymous session tokens
                  so your browser can join live channels. We never ask for, collect, or store phone
                  numbers, email addresses, real names, or government IDs. Your temporary alias and
                  geometric avatar exist only for the life of your current session.
                </p>
              </div>

              <div className="p-6 rounded-3xl bg-[#0E0E12] space-y-3">
                <div className="flex items-center gap-2.5 text-[#FFFFFF] font-semibold text-[15px]">
                  <Cpu className="w-4 h-4 text-[#EC4899] shrink-0" />
                  <h2>100% Human-Only (Zero AI)</h2>
                </div>
                <p>
                  Quietline runs zero AI bots, zero automated matching profiles, and zero machine
                  learning pipelines. No AI models ever scan, read, summarize, or train on your
                  messages or voice calls.
                </p>
              </div>

              <div className="p-6 rounded-3xl bg-[#0E0E12] space-y-3">
                <div className="flex items-center gap-2.5 text-[#FFFFFF] font-semibold text-[15px]">
                  <Flame className="w-4 h-4 text-[#D946EF] shrink-0" />
                  <h2>Instant One-Click Wipe</h2>
                </div>
                <p>
                  Clicking <span className="text-[#FFFFFF] font-medium">Wipe All Data</span>{' '}
                  clears all local chats, media previews, and channel subscriptions from browser
                  memory and closes your ephemeral Clerk session immediately.
                </p>
              </div>
            </div>
          )}

          {docType === 'terms' && (
            <div className="space-y-5 text-sm text-[#8E8E93] leading-relaxed">
              <div className="p-6 rounded-3xl bg-[#0E0E12] space-y-3">
                <div className="flex items-center gap-2.5 text-[#FFFFFF] font-semibold text-[15px]">
                  <ShieldCheck className="w-4 h-4 text-[#D946EF] shrink-0" />
                  <h2>18+ Eligibility &amp; Acceptable Use</h2>
                </div>
                <p>
                  You must be at least 18 years old to use Quietline. By opening a session, you
                  agree not to use the platform for illegal content, harassment, threats, doxxing,
                  spam, or self-harm promotion.
                </p>
              </div>

              <div className="p-6 rounded-3xl bg-[#0E0E12] space-y-3">
                <div className="flex items-center gap-2.5 text-[#FFFFFF] font-semibold text-[15px]">
                  <Clock className="w-4 h-4 text-[#EC4899] shrink-0" />
                  <h2>Ephemeral Delivery &amp; No Backups</h2>
                </div>
                <p>
                  Because Quietline has no central message database (no Supabase or SQL storage) and
                  routes live traffic through Agora with zero server history, deleted, timed-out,
                  or wiped messages cannot be recovered. Keep your private invite links secure and
                  share them only with humans you trust.
                </p>
              </div>

              <div className="p-6 rounded-3xl bg-[#0E0E12] space-y-3">
                <div className="flex items-center gap-2.5 text-[#FFFFFF] font-semibold text-[15px]">
                  <Flame className="w-4 h-4 text-[#D946EF] shrink-0" />
                  <h2>Your Session Controls</h2>
                </div>
                <p>
                  You are free to leave any group, community, or 1-on-1 channel at any time.
                  Because no AI scans conversations, you can instantly block, leave, or wipe any
                  session with a single click.
                </p>
              </div>
            </div>
          )}

          {docType === 'safety' && (
            <div className="space-y-5 text-sm text-[#8E8E93] leading-relaxed">
              <div className="p-6 rounded-3xl bg-[#0E0E12] space-y-3">
                <div className="flex items-center gap-2.5 text-[#FFFFFF] font-semibold text-[15px]">
                  <Users className="w-4 h-4 text-[#EC4899] shrink-0" />
                  <h2>100% Human-Only Community Standards</h2>
                </div>
                <p>
                  Quietline connects real humans across 1-on-1 chats, Mood Rooms, groups, and
                  communities without algorithms or AI bots. All participants must be 18+. Illegal
                  content, harassment, non-consensual sharing, hate, and self-harm promotion are
                  strictly prohibited.
                </p>
              </div>

              <div className="p-6 rounded-3xl bg-[#0E0E12] space-y-3">
                <div className="flex items-center gap-2.5 text-[#FFFFFF] font-semibold text-[15px]">
                  <AlertTriangle className="w-4 h-4 text-[#D946EF] shrink-0" />
                  <h2>Unmoderated by AI — Built for Instant User Control</h2>
                </div>
                <p>
                  Because we guarantee zero AI scanning and zero server message logs, conversations
                  are not passively monitored by automated bots. Stay safe by never sharing real
                  names, addresses, or financial details, and verify safety hashes in 1-on-1 chats.
                </p>
              </div>

              <div className="p-6 rounded-3xl bg-[#0E0E12] space-y-3">
                <div className="flex items-center gap-2.5 text-[#FFFFFF] font-semibold text-[15px]">
                  <Lock className="w-4 h-4 text-[#EC4899] shrink-0" />
                  <h2>Block, Leave, or Wipe in One Click</h2>
                </div>
                <p>
                  If anyone crosses a boundary in a direct chat, Mood Room, or group, open the
                  conversation menu to end and wipe that chat immediately, or click{' '}
                  <span className="text-[#FFFFFF] font-medium">Wipe All Data</span> in your profile
                  menu to reset your Clerk guest identity and exit cleanly.
                </p>
              </div>
            </div>
          )}

          <p className="pt-2 pb-10 text-center text-xs text-[#8E8E93]">
            Quietline · 100% Human · Zero AI · Zero Trace
          </p>
        </div>
      </div>
    </div>
  );
};
