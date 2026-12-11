import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Clock,
  Cpu,
  Database,
  Flame,
  HeartHandshake,
  Layers,
  Lock,
  ShieldCheck,
  UserX,
  Users,
} from 'lucide-react';
import { fetchTransparencyReport } from '../services/safetyService';
import type { TransparencyReport } from '../types/chat';

export type LegalDocType = 'privacy' | 'terms' | 'safety';

interface LegalViewProps {
  docType: LegalDocType;
  onBack: () => void;
  onSwitchDoc?: (doc: LegalDocType) => void;
  onOpenCrisisSupport?: () => void;
}

export const LegalView: React.FC<LegalViewProps> = ({
  docType,
  onBack,
  onSwitchDoc,
  onOpenCrisisSupport,
}) => {
  const [transparency, setTransparency] = useState<TransparencyReport | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [docType]);

  useEffect(() => {
    let active = true;
    void fetchTransparencyReport().then((data) => {
      if (active && data) {
        setTransparency(data);
      }
    });
    return () => {
      active = false;
    };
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
      heroSubtitle: 'Anonymous to peers · Minimal to the system · Temporary by default',
      badge: 'Updated: December 2026',
    },
    terms: {
      headerTitle: 'Terms of Service',
      heroSubtitle: '18+ eligibility, text-first MVP rules, and temporary enforcement',
      badge: 'Updated: December 2026',
    },
    safety: {
      headerTitle: 'Safety & Transparency',
      heroSubtitle: 'Safety-aware by design · Three separated data planes',
      badge: 'Updated: December 2026',
    },
  };

  const current = meta[docType];

  const retentionRows = transparency?.retentionPolicy ?? [
    {
      plane: 'Conversation Plane',
      dataType: 'Chat plaintext, temporary alias & voice audio',
      retention: '0s after session closes',
      purpose: 'Real-time human messaging only',
    },
    {
      plane: 'Safety Plane',
      dataType: 'Rotating HMAC safety token & rate counters',
      retention: '1h to 72h max (auto-purge)',
      purpose: 'Spam & harassment rate-limiting without persistent ID',
    },
    {
      plane: 'Safety Plane',
      dataType: 'Metadata-only abuse report record',
      retention: '24h to 72h max',
      purpose: 'Abuse category tracking without message content',
    },
    {
      plane: 'Safety Plane (Opt-in)',
      dataType: 'AES-256-GCM encrypted evidence capsule (max 10 msgs)',
      retention: '7 days strict TTL',
      purpose: 'Trust & Safety review only when user opts in',
    },
    {
      plane: 'Crisis Plane',
      dataType: 'On-device risk check & external hotline links',
      retention: 'Client memory only (0s server)',
      purpose: 'Opt-in human safety support; never sent to server logs',
    },
  ];

  return (
    <div className="h-screen w-full bg-[var(--ql-bg)] text-[var(--ql-text)] flex flex-col overflow-hidden">
      {/* Top Header: Back Arrow + Centered Crisp Title + Subtle Accent Badge */}
      <header className="w-full px-4 sm:px-6 pt-4 pb-3 bg-[var(--ql-bg)] z-30 shrink-0">
        <div className="max-w-3xl mx-auto min-h-[48px] flex items-center justify-between gap-3 relative">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to messenger"
            className="w-10 h-10 -ml-1 rounded-full border-none outline-none hover:bg-[var(--ql-card)] text-[var(--ql-text)] flex items-center justify-center transition-colors cursor-pointer shrink-0 z-10"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center justify-center text-center pointer-events-none max-w-[68%]">
            <h1 className="text-[15px] sm:text-base font-semibold tracking-tight text-[var(--ql-text)] truncate">
              {current.headerTitle}
            </h1>
            <span
              style={{ backgroundImage: 'var(--ql-accent-gradient)' }}
              className="mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-clip-text text-transparent"
            >
              {current.badge}
            </span>
          </div>

          <div className="w-10 shrink-0" />
        </div>
      </header>

      {/* Generous Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 pt-4 pb-24">
        <div className="max-w-2xl mx-auto space-y-8">
          <div className="text-center space-y-4 pt-2">
            <p className="text-sm text-[var(--ql-muted)]">{current.heroSubtitle}</p>

            {onSwitchDoc && (
              <div className="inline-flex items-center gap-1.5 p-1 rounded-full bg-[var(--ql-elevated)]">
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
                      style={
                        active ? { backgroundImage: 'var(--ql-accent-gradient)' } : undefined
                      }
                      className={`px-3.5 py-1.5 rounded-full border-none outline-none text-xs font-medium transition-all cursor-pointer ${
                        active
                          ? 'text-white'
                          : 'text-[var(--ql-muted)] hover:text-[var(--ql-text)]'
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
            <div className="space-y-5 text-sm text-[var(--ql-muted)] leading-relaxed">
              <div className="p-6 rounded-3xl bg-[var(--ql-elevated)] space-y-3">
                <div className="flex items-center gap-2.5 text-[var(--ql-text)] font-semibold text-[15px]">
                  <Layers className="w-4 h-4 text-[var(--ql-accent)] shrink-0" />
                  <h2>Zero Trace Between Sessions (Honest Architecture)</h2>
                </div>
                <p>
                  Quietline promises{' '}
                  <span className="text-[var(--ql-text)] font-medium">
                    zero trace between sessions and zero long-term behavioral profiles
                  </span>
                  . Rather than claiming nothing ever exists anywhere, minimal short-lived safety
                  tokens exist briefly to stop spam, abuse, or ban evasion—strictly isolated from
                  your conversation content.
                </p>
              </div>

              <div className="p-6 rounded-3xl bg-[var(--ql-elevated)] space-y-3">
                <div className="flex items-center gap-2.5 text-[var(--ql-text)] font-semibold text-[15px]">
                  <Database className="w-4 h-4 text-[var(--ql-accent-secondary)] shrink-0" />
                  <h2>Three Separate Data Planes</h2>
                </div>
                <div className="space-y-2.5 text-xs">
                  <div className="p-3.5 rounded-2xl bg-[var(--ql-surface)]">
                    <p className="text-[var(--ql-text)] font-semibold">1. Conversation Plane</p>
                    <p className="mt-1">
                      Chat text, temporary alias, and live audio reside in browser memory and real-time relay channels only during your active session. Zero central message archive.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[var(--ql-surface)]">
                    <p className="text-[var(--ql-text)] font-semibold">2. Safety Plane</p>
                    <p className="mt-1">
                      Rotating HMAC safety cookie (no real name, email, phone, or persistent fingerprint), sliding-window rate limits, temporary cooldowns (1h–72h), metadata-only reports (24h–72h TTL), and opt-in AES-256-GCM evidence capsules (7-day strict TTL).
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[var(--ql-surface)]">
                    <p className="text-[var(--ql-text)] font-semibold">3. Crisis Plane</p>
                    <p className="mt-1">
                      Runs strictly on your device to offer opt-in hotline links or grounding. Never writes to server logs, never tracks GPS, and never notifies peers.
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-6 rounded-3xl bg-[var(--ql-elevated)] space-y-3">
                <div className="flex items-center gap-2.5 text-[var(--ql-text)] font-semibold text-[15px]">
                  <UserX className="w-4 h-4 text-[var(--ql-accent)] shrink-0" />
                  <h2>Zero Identity Collection &amp; Zero AI Training</h2>
                </div>
                <p>
                  We never ask for phone numbers, emails, real names, or government IDs. Clerk
                  issues ephemeral anonymous tokens for live channels, and no AI model ever reads,
                  profiles, or trains on your conversations.
                </p>
              </div>
            </div>
          )}

          {docType === 'terms' && (
            <div className="space-y-5 text-sm text-[var(--ql-muted)] leading-relaxed">
              <div className="p-6 rounded-3xl bg-[var(--ql-elevated)] space-y-3">
                <div className="flex items-center gap-2.5 text-[var(--ql-text)] font-semibold text-[15px]">
                  <ShieldCheck className="w-4 h-4 text-[var(--ql-accent-secondary)] shrink-0" />
                  <h2>18+ Eligibility &amp; Text-First MVP</h2>
                </div>
                <p>
                  You must be 18 or older to enter Quietline. To prevent doxxing, extortion, and
                  non-consensual media abuse at MVP stage, Quietline disables image, video, and
                  file uploads. Illegal content, harassment, threats, hate, scams, and self-harm
                  promotion are strictly prohibited.
                </p>
              </div>

              <div className="p-6 rounded-3xl bg-[var(--ql-elevated)] space-y-3">
                <div className="flex items-center gap-2.5 text-[var(--ql-text)] font-semibold text-[15px]">
                  <Clock className="w-4 h-4 text-[var(--ql-accent)] shrink-0" />
                  <h2>Temporary Enforcement &amp; Wipe Separation</h2>
                </div>
                <p>
                  Clicking <span className="text-[var(--ql-text)] font-medium">End &amp; Wipe</span> or{' '}
                  <span className="text-[var(--ql-text)] font-medium">Wipe All Data</span> immediately
                  erases your Conversation Plane state and ephemeral session. However, active
                  Safety Plane rate limits or temporary bans (1h spam, 24h harassment, 72h severe)
                  remain isolated until their short timer expires so abusive users cannot evade
                  cooldowns by resetting their alias.
                </p>
              </div>

              <div className="p-6 rounded-3xl bg-[var(--ql-elevated)] space-y-3">
                <div className="flex items-center gap-2.5 text-[var(--ql-text)] font-semibold text-[15px]">
                  <Flame className="w-4 h-4 text-[var(--ql-accent-secondary)] shrink-0" />
                  <h2>Non-Clinical Disclaimer</h2>
                </div>
                <p>
                  Quietline is an anonymous peer chat platform, not a healthcare provider, therapy
                  service, or 988 emergency responder.
                </p>
              </div>
            </div>
          )}

          {docType === 'safety' && (
            <div className="space-y-5 text-sm text-[var(--ql-muted)] leading-relaxed">
              <div className="p-6 rounded-3xl bg-[var(--ql-elevated)] space-y-3">
                <div className="flex items-center gap-2.5 text-[var(--ql-text)] font-semibold text-[15px]">
                  <Users className="w-4 h-4 text-[var(--ql-accent)] shrink-0" />
                  <h2>Instant Block, Report &amp; Always-On End &amp; Wipe</h2>
                </div>
                <p>
                  Every conversation header puts <span className="text-[var(--ql-text)] font-medium">End &amp; Wipe</span> and{' '}
                  <span className="text-[var(--ql-text)] font-medium">Report</span> directly in reach.
                  Blocking immediately terminates the session on both sides. Reports default to{' '}
                  <span className="text-[var(--ql-text)] font-medium">metadata-only</span> (zero plaintext
                  chat), with an explicit opt-in toggle to attach an AES-256-GCM encrypted capsule
                  of up to 10 recent messages (auto-deleted after 7 days).
                </p>
              </div>

              <div className="p-6 rounded-3xl bg-[var(--ql-elevated)] space-y-3">
                <div className="flex items-center gap-2.5 text-[var(--ql-text)] font-semibold text-[15px]">
                  <Cpu className="w-4 h-4 text-[var(--ql-accent-secondary)] shrink-0" />
                  <h2>On-Device Crisis &amp; Scam Protection</h2>
                </div>
                <p>
                  Quietline runs a lightweight, strictly on-device detector to spot self-harm distress
                  or scam/PII exposure without sending chat text to servers or AI models. Automated
                  checks never auto-ban or auto-dispatch police; you stay in full control.
                </p>
                {onOpenCrisisSupport && (
                  <button
                    type="button"
                    onClick={onOpenCrisisSupport}
                    style={{ backgroundImage: 'var(--ql-accent-gradient)' }}
                    className="mt-1 min-h-[38px] px-4 rounded-full border-none outline-none text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <HeartHandshake className="w-3.5 h-3.5" />
                    <span>Open Crisis Support Resources</span>
                  </button>
                )}
              </div>

              {/* Live Transparency Report Counters */}
              <div className="p-6 rounded-3xl bg-[var(--ql-elevated)] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 text-[var(--ql-text)] font-semibold text-[15px]">
                    <Activity className="w-4 h-4 text-[var(--ql-accent)] shrink-0" />
                    <h2>Live Transparency Snapshot</h2>
                  </div>
                  <span className="text-[11px] text-[var(--ql-muted)] tabular-nums">
                    Auto-purge every 60s
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-3.5 rounded-2xl bg-[var(--ql-surface)] space-y-1">
                    <p className="text-[11px] text-[var(--ql-muted)]">Rate Limits Triggered</p>
                    <p className="text-lg font-semibold text-[var(--ql-text)] tabular-nums">
                      {transparency?.rateLimitsTriggered ?? 0}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[var(--ql-surface)] space-y-1">
                    <p className="text-[11px] text-[var(--ql-muted)]">Temporary Cooldowns</p>
                    <p className="text-lg font-semibold text-[var(--ql-text)] tabular-nums">
                      {transparency?.activeTemporaryBans ?? 0}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[var(--ql-surface)] space-y-1">
                    <p className="text-[11px] text-[var(--ql-muted)]">Metadata Reports</p>
                    <p className="text-lg font-semibold text-[var(--ql-text)] tabular-nums">
                      {transparency?.totalMetadataReports ?? 0}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[var(--ql-surface)] space-y-1">
                    <p className="text-[11px] text-[var(--ql-muted)]">Encrypted Capsules (7d)</p>
                    <p className="text-lg font-semibold text-[var(--ql-text)] tabular-nums">
                      {transparency?.activeEncryptedCapsules ?? 0}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[var(--ql-surface)] space-y-1 col-span-2">
                    <p className="text-[11px] text-[var(--ql-muted)]">Active Rotating Safety Tokens</p>
                    <p className="text-lg font-semibold text-[var(--ql-text)] tabular-nums">
                      {transparency?.activeSafetyTokens ?? 0}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Borderless Data Retention Table */}
          <div className="p-6 rounded-3xl bg-[var(--ql-elevated)] space-y-4">
            <div className="flex items-center gap-2.5 text-[var(--ql-text)] font-semibold text-[15px]">
              <Lock className="w-4 h-4 text-[var(--ql-accent-secondary)] shrink-0" />
              <h2>Data Retention Schedule</h2>
            </div>

            <div className="space-y-2">
              {retentionRows.map((row, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl bg-[var(--ql-surface)] grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[var(--ql-text)]">{row.plane}</p>
                    <p className="text-[11px] text-[var(--ql-muted)] mt-0.5">{row.dataType}</p>
                  </div>
                  <div className="flex items-center sm:justify-center">
                    <span className="px-2.5 py-1 rounded-full bg-[var(--ql-card)] text-[11px] font-medium text-[var(--ql-accent)]">
                      {row.retention}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--ql-muted)] sm:text-right self-center">
                    {row.purpose}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--ql-elevated)] flex items-start gap-2.5 text-xs text-[var(--ql-muted)]">
            <AlertTriangle className="w-4 h-4 text-[var(--ql-accent)] shrink-0 mt-0.5" />
            <span>
              Encrypted evidence capsules (when opted in) are strictly restricted to Trust &amp; Safety abuse review and are never used for ads, analytics, or AI training.
            </span>
          </div>

          <p className="pt-2 pb-10 text-center text-xs text-[var(--ql-muted)]">
            Quietline · Anonymous to peers · Minimal to the system · Temporary by default
          </p>
        </div>
      </div>
    </div>
  );
};
