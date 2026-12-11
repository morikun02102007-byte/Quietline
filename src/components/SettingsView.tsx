import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  Flame,
  HelpCircle,
  Inbox,
  KeyRound,
  Lock,
  MessageSquare,
  Palette,
  Pencil,
  QrCode,
  Radio,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import type { RuntimeConfig } from '../context/AuthSessionContext';
import {
  PRIMARY_COLOR_PRESETS,
  THEME_PRESETS,
  playMessageChime,
  useSettings,
} from '../context/SettingsContext';
import type {
  MessageRequestItem,
  NotificationContentMode,
  SessionIdentity,
} from '../types/chat';
import { GeometricAvatar } from './GeometricAvatar';
import { QrCodeModal } from './QrCodeModal';

export type SettingsSubPage =
  | 'main'
  | 'privacy'
  | 'notifications'
  | 'conversations'
  | 'appearance'
  | 'requests'
  | 'recovery'
  | 'help';

interface SettingsViewProps {
  session: SessionIdentity;
  config: RuntimeConfig;
  cometConnected: boolean;
  messageRequests: MessageRequestItem[];
  onClose: () => void;
  onUpdateAlias: (newAlias: string) => Promise<void>;
  onNavigateLegal: (doc: 'privacy' | 'terms' | 'safety') => void;
  onAcceptRequest: (requestId: string) => void;
  onDeclineRequest: (requestId: string) => void;
  onClearAllRequests: () => void;
  onClearAllData: () => void;
  onGetDebugSnapshot: () => Record<string, unknown>;
}

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}

const ToggleSwitch: React.FC<ToggleSwitchProps> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    style={
      checked
        ? { backgroundImage: 'var(--ql-accent-gradient)', boxShadow: 'var(--ql-accent-glow)' }
        : undefined
    }
    className={`w-12 h-7 rounded-full border-none outline-none p-1 transition-all duration-200 flex items-center shrink-0 cursor-pointer ${
      checked ? 'justify-end' : 'justify-start bg-[var(--ql-surface)]'
    }`}
  >
    <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
  </button>
);

export const SettingsView: React.FC<SettingsViewProps> = ({
  session,
  config,
  cometConnected,
  messageRequests,
  onClose,
  onUpdateAlias,
  onNavigateLegal,
  onAcceptRequest,
  onDeclineRequest,
  onClearAllRequests,
  onClearAllData,
  onGetDebugSnapshot,
}) => {
  const {
    settings,
    activeTheme,
    updatePrivacy,
    updateNotifications,
    updateConversations,
    updateAppearance,
    unblockPeer,
    lockApp,
  } = useSettings();

  const [subPage, setSubPage] = useState<SettingsSubPage>('main');
  const [toast, setToast] = useState<string | null>(null);
  const [editingAlias, setEditingAlias] = useState(false);
  const [aliasDraft, setAliasDraft] = useState(session.alias);
  const [savingAlias, setSavingAlias] = useState(false);
  const [showInviteQr, setShowInviteQr] = useState(false);
  const [showRecoveryQr, setShowRecoveryQr] = useState(false);
  const [showConnectionDetails, setShowConnectionDetails] = useState(false);
  const [revealRecoveryKey, setRevealRecoveryKey] = useState(false);
  const [copiedRecovery, setCopiedRecovery] = useState(false);
  const [showPinSetup, setShowPinSetup] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [confirmClearData, setConfirmClearData] = useState(false);
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2200);
  };

  const privateInviteUrl = useMemo(() => {
    const query = new URLSearchParams({
      invite: session.sessionCode,
      kind: 'direct',
      name: session.alias,
    });
    if (typeof window !== 'undefined' && window.location?.origin) {
      return `${window.location.origin}/?${query.toString()}`;
    }
    return `/?${query.toString()}`;
  }, [session.sessionCode, session.alias]);

  const recoveryKey = useMemo(() => {
    const payload = `${session.sessionCode}:${session.alias}:${session.createdAt}`;
    try {
      const encoded = btoa(unescape(encodeURIComponent(payload))).replace(/=+$/, '');
      return `QL-KEY-${encoded}`;
    } catch {
      return `QL-KEY-${session.sessionCode}`;
    }
  }, [session.sessionCode, session.alias, session.createdAt]);

  const handleInviteFriend = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Chat with me on Quietline',
          text: `Join me in an ephemeral 1-on-1 chat as ${session.alias}`,
          url: privateInviteUrl,
        });
        showToast('Invite link shared');
        return;
      } catch {
        // Fallback to clipboard if user cancels native share or unsupported
      }
    }
    try {
      await navigator.clipboard?.writeText(privateInviteUrl);
    } catch {
      // Ignore clipboard failure
    }
    showToast('Private invite link copied');
  };

  const handleSaveAlias = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = aliasDraft.trim().slice(0, 24);
    if (!cleaned || savingAlias) return;
    setSavingAlias(true);
    await onUpdateAlias(cleaned);
    setSavingAlias(false);
    setEditingAlias(false);
    showToast(`Alias updated to ${cleaned}`);
  };

  const handleTogglePushNotifications = async (next: boolean) => {
    if (next) {
      if (typeof window === 'undefined' || !('Notification' in window)) {
        updateNotifications({ pushNotifications: false });
        showToast('Browser notifications not supported in this browser');
        return;
      }
      try {
        let perm = Notification.permission;
        if (perm !== 'granted') {
          perm = await Notification.requestPermission();
        }
        setNotifPermission(perm);
        if (perm === 'granted') {
          updateNotifications({ pushNotifications: true });
          showToast('Browser notifications enabled');
        } else if (perm === 'denied') {
          updateNotifications({ pushNotifications: false });
          showToast('Notification permission blocked in browser');
        } else {
          updateNotifications({ pushNotifications: false });
          showToast('Notification permission not granted');
        }
      } catch {
        updateNotifications({ pushNotifications: false });
      }
    } else {
      updateNotifications({ pushNotifications: false });
      showToast('Browser notifications disabled');
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      const current = Notification.permission;
      setNotifPermission(current);
      if (current !== 'granted' && settings.notifications.pushNotifications) {
        updateNotifications({ pushNotifications: false });
      }
    }
  }, [subPage, settings.notifications.pushNotifications, updateNotifications]);

  const handleToggleAppLock = (next: boolean) => {
    if (next) {
      if (settings.privacy.appLockPin) {
        updatePrivacy({ appLock: true });
        showToast('App Lock enabled');
      } else {
        setPinInput('');
        setPinError(null);
        setShowPinSetup(true);
      }
    } else {
      updatePrivacy({ appLock: false });
      showToast('App Lock disabled');
    }
  };

  const handleSavePin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinInput.replace(/\D/g, '').slice(0, 4);
    if (cleaned.length !== 4) {
      setPinError('Enter a 4-digit numeric PIN');
      return;
    }
    updatePrivacy({ appLock: true, appLockPin: cleaned });
    setShowPinSetup(false);
    setPinInput('');
    setPinError(null);
    showToast('4-digit App Lock PIN saved');
  };

  const handleExportDebugLogs = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      note: 'Sanitized Quietline diagnostics — contains zero message plaintext.',
      ...onGetDebugSnapshot(),
      settingsSummary: {
        theme: settings.appearance.theme,
        primaryColor: settings.appearance.primaryColor,
        privacy: {
          ...settings.privacy,
          appLockPin: settings.privacy.appLockPin ? '[SET]' : null,
        },
        notifications: settings.notifications,
        conversations: {
          autoTrimCommunities: settings.conversations.autoTrimCommunities,
          autoplayAudio: settings.conversations.autoplayAudio,
          blockedCount: settings.conversations.blockedPeers.length,
        },
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quietline-debug-logs-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Debug logs exported');
  };

  const relayStatusText = cometConnected
    ? 'Live CometChat + Agora Relay'
    : config.cometChatConfigured || config.agoraConfigured
    ? 'Relay Keys Configured'
    : 'Local Ephemeral Mode';

  const subPageTitles: Record<SettingsSubPage, string> = {
    main: 'Settings',
    privacy: 'Privacy',
    notifications: 'Notifications',
    conversations: 'Conversations',
    appearance: 'Appearance',
    requests: 'Message Requests',
    recovery: 'Session Key',
    help: 'Help & Transparency',
  };

  return (
    <div className="h-screen w-full bg-[var(--ql-bg)] text-[var(--ql-text)] flex flex-col overflow-hidden relative">
      {/* Sleek Sticky Header */}
      <header className="w-full px-4 sm:px-6 pt-4 pb-3 bg-[var(--ql-bg)] shrink-0 z-20">
        <div className="max-w-2xl mx-auto h-11 flex items-center justify-between gap-3 relative">
          {subPage === 'main' ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Settings"
              className="w-11 h-11 -ml-2 rounded-full border-none outline-none hover:bg-[var(--ql-card)] text-[var(--ql-text)] flex items-center justify-center transition-colors cursor-pointer shrink-0 z-10"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSubPage('main')}
              aria-label="Back to Settings"
              className="w-11 h-11 -ml-2 rounded-full border-none outline-none hover:bg-[var(--ql-card)] text-[var(--ql-text)] flex items-center justify-center transition-colors cursor-pointer shrink-0 z-10"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}

          <h1 className="absolute left-1/2 -translate-x-1/2 text-[16px] font-semibold tracking-tight text-[var(--ql-text)] whitespace-nowrap pointer-events-none">
            {subPageTitles[subPage]}
          </h1>

          {subPage === 'main' ? (
            <div className="flex items-center gap-1 -mr-1 shrink-0 z-10">
              <button
                type="button"
                onClick={() => {
                  setAliasDraft(session.alias);
                  setEditingAlias((v) => !v);
                }}
                aria-label="Edit alias"
                title="Edit alias"
                className="w-11 h-11 rounded-full border-none outline-none hover:bg-[var(--ql-card)] text-[var(--ql-text)] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowInviteQr(true)}
                aria-label="Show invite QR code"
                title="Private invite QR code"
                className="w-11 h-11 rounded-full border-none outline-none hover:bg-[var(--ql-card)] text-[var(--ql-text)] flex items-center justify-center transition-colors cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="w-11 shrink-0" />
          )}
        </div>
      </header>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 pt-2 pb-16">
        <div className="max-w-2xl mx-auto space-y-4">
          {/* ---------------- MAIN SETTINGS SCREEN ---------------- */}
          {subPage === 'main' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              {/* Compact Ephemeral Profile Strip */}
              <div className="rounded-2xl bg-[var(--ql-card)] p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <GeometricAvatar seed={session.avatarSeed} size={48} />
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-[var(--ql-text)] truncate">
                      {session.alias}
                    </p>
                    <p className="text-xs font-mono-tabular text-[var(--ql-muted)] truncate">
                      {session.sessionCode}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowInviteQr(true)}
                  className="min-h-[40px] px-3.5 rounded-full border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-xs font-medium text-[var(--ql-text)] inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <QrCode className="w-3.5 h-3.5 text-[var(--ql-accent)]" />
                  <span>My QR</span>
                </button>
              </div>

              {/* Inline Edit Alias Drawer */}
              {editingAlias && (
                <form
                  onSubmit={(e) => void handleSaveAlias(e)}
                  className="rounded-2xl bg-[var(--ql-card)] p-4 space-y-3"
                >
                  <label className="block text-xs font-medium text-[var(--ql-muted)]">
                    Temporary Display Alias
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={24}
                      value={aliasDraft}
                      onChange={(e) => setAliasDraft(e.target.value)}
                      placeholder="Enter anonymous alias"
                      autoFocus
                      className="flex-1 min-h-[44px] px-4 rounded-full border-none outline-none bg-[var(--ql-surface)] text-sm text-[var(--ql-text)] placeholder:text-[var(--ql-muted)]"
                    />
                    <button
                      type="submit"
                      disabled={!aliasDraft.trim() || savingAlias}
                      style={{ backgroundImage: 'var(--ql-accent-gradient)' }}
                      className="min-h-[44px] px-5 rounded-full border-none outline-none text-white text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {savingAlias ? 'Saving...' : 'Save'}
                    </button>
                  </div>
                </form>
              )}

              {/* Card 1: Invite a Friend */}
              <div className="rounded-2xl bg-[var(--ql-card)] p-1.5">
                <button
                  type="button"
                  onClick={() => void handleInviteFriend()}
                  className="w-full min-h-[52px] px-3.5 py-3 rounded-xl border-none outline-none hover:bg-[var(--ql-surface)] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3.5">
                    <UserPlus className="w-[18px] h-[18px] text-[var(--ql-accent)] shrink-0" />
                    <span className="text-[15px] font-medium text-[var(--ql-text)]">
                      Invite a Friend
                    </span>
                  </span>
                  <span className="text-xs text-[var(--ql-muted)]">Share private link</span>
                </button>
              </div>

              {/* Card 2: Session Path / Connection */}
              <div className="rounded-2xl bg-[var(--ql-card)] p-1.5 space-y-0.5">
                <button
                  type="button"
                  onClick={() => setShowConnectionDetails((v) => !v)}
                  className="w-full min-h-[52px] px-3.5 py-3 rounded-xl border-none outline-none hover:bg-[var(--ql-surface)] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3.5">
                    <Radio className="w-[18px] h-[18px] text-[var(--ql-accent)] shrink-0" />
                    <span className="text-[15px] font-medium text-[var(--ql-text)]">
                      Session Path
                    </span>
                  </span>
                  <span className="flex items-center gap-2 text-xs text-[var(--ql-muted)]">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        cometConnected
                          ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)]'
                          : 'bg-[var(--ql-accent)] shadow-[var(--ql-accent-glow)]'
                      }`}
                    />
                    <span>{cometConnected ? 'Connected' : 'Ready'}</span>
                  </span>
                </button>

                {showConnectionDetails && (
                  <div className="mx-2 mb-2 p-3.5 rounded-xl bg-[var(--ql-surface)] space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--ql-muted)]">Active Relay</span>
                      <span className="text-[var(--ql-text)] font-medium">{relayStatusText}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--ql-muted)]">Messaging Transport</span>
                      <span className="text-[var(--ql-text)]">
                        {cometConnected ? 'CometChat Live Socket' : 'CometChat Disconnected'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--ql-muted)]">Voice Transport</span>
                      <span className="text-[var(--ql-text)]">
                        {config.agoraConfigured ? 'Agora RTC Ready' : 'Not Configured'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Card 3: Core Preferences & Sub-pages */}
              <div className="rounded-2xl bg-[var(--ql-card)] p-1.5 space-y-0.5">
                {(
                  [
                    {
                      id: 'privacy' as const,
                      label: 'Privacy',
                      icon: Lock,
                      meta: settings.privacy.appLock ? 'PIN Lock On' : undefined,
                    },
                    {
                      id: 'notifications' as const,
                      label: 'Notifications',
                      icon: Bell,
                      meta: settings.notifications.soundEffects ? 'Sound On' : 'Muted',
                    },
                    {
                      id: 'conversations' as const,
                      label: 'Conversations',
                      icon: MessageSquare,
                      meta:
                        settings.conversations.blockedPeers.length > 0
                          ? `${settings.conversations.blockedPeers.length} blocked`
                          : undefined,
                    },
                    {
                      id: 'appearance' as const,
                      label: 'Appearance',
                      icon: Palette,
                      meta: activeTheme.label,
                    },
                    {
                      id: 'requests' as const,
                      label: 'Message Requests',
                      icon: Inbox,
                      badge: messageRequests.length,
                    },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSubPage(item.id)}
                      className="w-full min-h-[52px] px-3.5 py-3 rounded-xl border-none outline-none hover:bg-[var(--ql-surface)] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-3.5">
                        <Icon className="w-[18px] h-[18px] text-[var(--ql-text)] opacity-85 shrink-0" />
                        <span className="text-[15px] font-medium text-[var(--ql-text)]">
                          {item.label}
                        </span>
                      </span>
                      <span className="flex items-center gap-2">
                        {'badge' in item && item.badge > 0 ? (
                          <span
                            style={{ backgroundImage: 'var(--ql-accent-gradient)' }}
                            className="min-w-[20px] h-5 px-1.5 rounded-full text-white text-[11px] font-semibold tabular-nums flex items-center justify-center"
                          >
                            {item.badge}
                          </span>
                        ) : (
                          'meta' in item &&
                          item.meta && (
                            <span className="text-xs text-[var(--ql-muted)]">{item.meta}</span>
                          )
                        )}
                        <ChevronRight className="w-4 h-4 text-[var(--ql-muted)]" />
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Card 4: Recovery Key, Help, Clear Data */}
              <div className="rounded-2xl bg-[var(--ql-card)] p-1.5 space-y-0.5">
                <button
                  type="button"
                  onClick={() => setSubPage('recovery')}
                  className="w-full min-h-[52px] px-3.5 py-3 rounded-xl border-none outline-none hover:bg-[var(--ql-surface)] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3.5">
                    <KeyRound className="w-[18px] h-[18px] text-[var(--ql-text)] opacity-85 shrink-0" />
                    <span className="text-[15px] font-medium text-[var(--ql-text)]">
                      Session Key / Recovery
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="text-xs text-[var(--ql-muted)]">Optional</span>
                    <ChevronRight className="w-4 h-4 text-[var(--ql-muted)]" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSubPage('help')}
                  className="w-full min-h-[52px] px-3.5 py-3 rounded-xl border-none outline-none hover:bg-[var(--ql-surface)] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3.5">
                    <HelpCircle className="w-[18px] h-[18px] text-[var(--ql-text)] opacity-85 shrink-0" />
                    <span className="text-[15px] font-medium text-[var(--ql-text)]">
                      Help
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[var(--ql-muted)]" />
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmClearData((v) => !v)}
                  className="w-full min-h-[52px] px-3.5 py-3 rounded-xl border-none outline-none hover:bg-[var(--ql-danger-surface)] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3.5">
                    <Trash2 className="w-[18px] h-[18px] text-red-500 shrink-0" />
                    <span className="text-[15px] font-semibold text-red-500">
                      Clear Data
                    </span>
                  </span>
                </button>

                {confirmClearData && (
                  <div className="mx-2 mb-2 p-4 rounded-xl bg-[var(--ql-danger-surface)] space-y-3">
                    <p className="text-xs text-[var(--ql-text)] leading-relaxed">
                      Wipe all local chats, reset your Clerk/CometChat session, and return to onboarding immediately?
                    </p>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmClearData(false)}
                        className="min-h-[40px] px-4 rounded-full border-none outline-none bg-[var(--ql-surface)] text-xs font-medium text-[var(--ql-text)] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={onClearAllData}
                        className="min-h-[40px] px-4 rounded-full border-none outline-none bg-red-500 hover:bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Flame className="w-3.5 h-3.5" />
                        <span>Wipe Everything</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ---------------- SUB-PAGE: PRIVACY ---------------- */}
          {subPage === 'privacy' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[var(--ql-card)] p-2 space-y-1">
                <div className="px-3.5 py-3.5 rounded-xl flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-[15px] font-medium text-[var(--ql-text)]">
                      Voice and Video Calls
                    </p>
                    <p className="text-xs text-[var(--ql-muted)]">
                      Show anonymous call controls in 1-on-1 chat headers
                    </p>
                  </div>
                  <ToggleSwitch
                    label="Voice and Video Calls"
                    checked={settings.privacy.voiceCalls}
                    onChange={(v) => updatePrivacy({ voiceCalls: v })}
                  />
                </div>

                <div className="px-3.5 py-3.5 rounded-xl flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-[15px] font-medium text-[var(--ql-text)]">App Lock</p>
                    <p className="text-xs text-[var(--ql-muted)]">
                      Require a 4-digit PIN when reopening this tab
                    </p>
                  </div>
                  <ToggleSwitch
                    label="App Lock"
                    checked={settings.privacy.appLock}
                    onChange={handleToggleAppLock}
                  />
                </div>

                {settings.privacy.appLock && (
                  <div className="mx-2 mb-2 px-3.5 py-2.5 rounded-xl bg-[var(--ql-surface)] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPinInput('');
                        setPinError(null);
                        setShowPinSetup(true);
                      }}
                      className="text-xs font-medium text-[var(--ql-accent)] border-none outline-none cursor-pointer"
                    >
                      Change 4-digit PIN
                    </button>
                    <button
                      type="button"
                      onClick={lockApp}
                      className="min-h-[36px] px-3 rounded-full border-none outline-none bg-[var(--ql-card)] hover:bg-[var(--ql-surface-hover)] text-xs font-medium text-[var(--ql-text)] cursor-pointer"
                    >
                      Lock Now
                    </button>
                  </div>
                )}

                {showPinSetup && (
                  <form
                    onSubmit={handleSavePin}
                    className="mx-2 mb-2 p-4 rounded-xl bg-[var(--ql-surface)] space-y-3"
                  >
                    <p className="text-xs font-medium text-[var(--ql-text)]">
                      Set a 4-digit App Lock PIN
                    </p>
                    <div className="flex items-center gap-2">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={pinInput}
                        onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="••••"
                        autoFocus
                        className="flex-1 min-h-[44px] px-4 rounded-full border-none outline-none bg-[var(--ql-card)] text-center text-base font-mono-tabular tracking-[0.4em] text-[var(--ql-text)]"
                      />
                      <button
                        type="submit"
                        style={{ backgroundImage: 'var(--ql-accent-gradient)' }}
                        className="min-h-[44px] px-4 rounded-full border-none outline-none text-white text-xs font-semibold cursor-pointer"
                      >
                        Save PIN
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowPinSetup(false)}
                        className="min-h-[44px] px-3 rounded-full border-none outline-none bg-[var(--ql-card)] text-xs text-[var(--ql-muted)] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                    {pinError && <p className="text-xs text-[var(--ql-accent)]">{pinError}</p>}
                  </form>
                )}
              </div>

              <div className="rounded-2xl bg-[var(--ql-card)] p-2 space-y-1">
                <div className="px-3.5 py-3.5 rounded-xl flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-[15px] font-medium text-[var(--ql-text)]">
                      Community Message Requests
                    </p>
                    <p className="text-xs text-[var(--ql-muted)]">
                      Filter unsolicited DMs from open rooms into Message Requests
                    </p>
                  </div>
                  <ToggleSwitch
                    label="Community Message Requests"
                    checked={settings.privacy.communityMessageRequests}
                    onChange={(v) => updatePrivacy({ communityMessageRequests: v })}
                  />
                </div>

                <div className="px-3.5 py-3.5 rounded-xl flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-[15px] font-medium text-[var(--ql-text)]">
                      Read Receipts
                    </p>
                    <p className="text-xs text-[var(--ql-muted)]">
                      Let peers know when you have opened a message thread
                    </p>
                  </div>
                  <ToggleSwitch
                    label="Read Receipts"
                    checked={settings.privacy.readReceipts}
                    onChange={(v) => updatePrivacy({ readReceipts: v })}
                  />
                </div>

                <div className="px-3.5 py-3.5 rounded-xl flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-[15px] font-medium text-[var(--ql-text)]">
                      Typing Indicators
                    </p>
                    <p className="text-xs text-[var(--ql-muted)]">
                      Share and display real-time typing activity via CometChat
                    </p>
                  </div>
                  <ToggleSwitch
                    label="Typing Indicators"
                    checked={settings.privacy.typingIndicators}
                    onChange={(v) => updatePrivacy({ typingIndicators: v })}
                  />
                </div>

                <div className="px-3.5 py-3.5 rounded-xl flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-[15px] font-medium text-[var(--ql-text)]">
                      Link Previews
                    </p>
                    <p className="text-xs text-[var(--ql-muted)]">
                      Display safe domain cards for URLs shared in messages
                    </p>
                  </div>
                  <ToggleSwitch
                    label="Link Previews"
                    checked={settings.privacy.linkPreviews}
                    onChange={(v) => updatePrivacy({ linkPreviews: v })}
                  />
                </div>
              </div>
            </div>
          )}

          {/* ---------------- SUB-PAGE: NOTIFICATIONS ---------------- */}
          {subPage === 'notifications' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[var(--ql-card)] p-2 space-y-1">
                <div className="px-3.5 py-3.5 rounded-xl flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-[15px] font-medium text-[var(--ql-text)]">
                      Push Notifications
                    </p>
                    <p className="text-xs text-[var(--ql-muted)]">
                      Browser permission:{' '}
                      <span className="capitalize text-[var(--ql-text)]">{notifPermission}</span>
                    </p>
                  </div>
                  <ToggleSwitch
                    label="Push Notifications"
                    checked={settings.notifications.pushNotifications}
                    onChange={(v) => void handleTogglePushNotifications(v)}
                  />
                </div>

                <div className="px-3.5 py-3.5 rounded-xl flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-[15px] font-medium text-[var(--ql-text)]">
                      Sound Effects
                    </p>
                    <p className="text-xs text-[var(--ql-muted)]">
                      Play a subtle chime when a new message arrives
                    </p>
                  </div>
                  <ToggleSwitch
                    label="Sound Effects"
                    checked={settings.notifications.soundEffects}
                    onChange={(v) => {
                      updateNotifications({ soundEffects: v });
                      if (v) playMessageChime();
                    }}
                  />
                </div>

                <div className="px-3.5 py-3.5 rounded-xl flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-[15px] font-medium text-[var(--ql-text)]">
                      Sound when App is Open
                    </p>
                    <p className="text-xs text-[var(--ql-muted)]">
                      Play chimes even while Quietline is focused in foreground
                    </p>
                  </div>
                  <ToggleSwitch
                    label="Sound when App is Open"
                    checked={settings.notifications.soundWhenOpen}
                    onChange={(v) => updateNotifications({ soundWhenOpen: v })}
                  />
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--ql-card)] p-4 space-y-3">
                <p className="text-xs font-medium text-[var(--ql-muted)] px-1">
                  Notification Content
                </p>
                <div className="space-y-1.5">
                  {(
                    [
                      {
                        value: 'name_and_content' as NotificationContentMode,
                        label: 'Name and Content',
                        detail: 'Show peer alias and message preview',
                      },
                      {
                        value: 'name_only' as NotificationContentMode,
                        label: 'Name Only',
                        detail: 'Show peer alias with "New private message"',
                      },
                      {
                        value: 'none' as NotificationContentMode,
                        label: 'No Name or Content',
                        detail: 'Displays "New private message" without leaking text',
                      },
                    ] as const
                  ).map((opt) => {
                    const selected = settings.notifications.contentMode === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          updateNotifications({ contentMode: opt.value });
                          showToast(`Notification content: ${opt.label}`);
                        }}
                        style={selected ? { background: 'var(--ql-accent-soft)' } : undefined}
                        className={`w-full text-left px-3.5 py-3 rounded-xl border-none outline-none flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          selected ? '' : 'bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)]'
                        }`}
                      >
                        <div>
                          <p className="text-sm font-medium text-[var(--ql-text)]">{opt.label}</p>
                          <p className="text-xs text-[var(--ql-muted)]">{opt.detail}</p>
                        </div>
                        {selected && (
                          <Check className="w-4 h-4 text-[var(--ql-accent)] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ---------------- SUB-PAGE: CONVERSATIONS ---------------- */}
          {subPage === 'conversations' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[var(--ql-card)] p-2 space-y-1">
                <div className="px-3.5 py-3.5 rounded-xl flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-[15px] font-medium text-[var(--ql-text)]">
                      Auto-Trim Communities
                    </p>
                    <p className="text-xs text-[var(--ql-muted)]">
                      Cap community message buffers at 50 messages to keep browser memory light
                    </p>
                  </div>
                  <ToggleSwitch
                    label="Auto-Trim Communities"
                    checked={settings.conversations.autoTrimCommunities}
                    onChange={(v) => updateConversations({ autoTrimCommunities: v })}
                  />
                </div>

                <div className="px-3.5 py-3.5 rounded-xl flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-[15px] font-medium text-[var(--ql-text)]">
                      Autoplay Audio Messages
                    </p>
                    <p className="text-xs text-[var(--ql-muted)]">
                      Automatically play incoming voice audio streams when active
                    </p>
                  </div>
                  <ToggleSwitch
                    label="Autoplay Audio Messages"
                    checked={settings.conversations.autoplayAudio}
                    onChange={(v) => updateConversations({ autoplayAudio: v })}
                  />
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--ql-card)] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 px-1">
                  <p className="text-xs font-medium text-[var(--ql-muted)]">
                    Blocked Contacts ({settings.conversations.blockedPeers.length})
                  </p>
                </div>

                {settings.conversations.blockedPeers.length === 0 ? (
                  <div className="py-8 text-center space-y-1.5">
                    <UserX className="w-5 h-5 text-[var(--ql-muted)] mx-auto" />
                    <p className="text-sm font-medium text-[var(--ql-text)]">
                      No blocked aliases
                    </p>
                    <p className="text-xs text-[var(--ql-muted)]">
                      Peers you block inside conversations will appear here so you can unblock anytime.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {settings.conversations.blockedPeers.map((peer) => (
                      <div
                        key={peer.id}
                        className="px-3.5 py-3 rounded-xl bg-[var(--ql-surface)] flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <GeometricAvatar seed={peer.alias} size={34} />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[var(--ql-text)] truncate">
                              {peer.alias}
                            </p>
                            <p className="text-[11px] text-[var(--ql-muted)]">
                              Blocked {new Date(peer.blockedAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            unblockPeer(peer.id);
                            showToast(`Unblocked ${peer.alias}`);
                          }}
                          className="min-h-[38px] px-3.5 rounded-full border-none outline-none bg-[var(--ql-card)] hover:bg-[var(--ql-surface-hover)] text-xs font-semibold text-[var(--ql-accent)] cursor-pointer shrink-0"
                        >
                          Unblock
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ---------------- SUB-PAGE: APPEARANCE ---------------- */}
          {subPage === 'appearance' && (
            <div className="space-y-5">
              {/* Theme Cards */}
              <div className="rounded-2xl bg-[var(--ql-card)] p-4 space-y-3.5">
                <p className="text-xs font-medium text-[var(--ql-muted)] px-1">Theme</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {THEME_PRESETS.map((theme) => {
                    const selected = settings.appearance.theme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => updateAppearance({ theme: theme.id })}
                        style={
                          selected
                            ? {
                                boxShadow: '0 0 0 2px var(--ql-accent)',
                              }
                            : undefined
                        }
                        className="text-left p-3 rounded-2xl border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] transition-all space-y-2.5 cursor-pointer"
                      >
                        {/* Mini UI Preview Thumbnail */}
                        <div
                          className="h-20 rounded-xl p-2.5 flex flex-col justify-between"
                          style={{ backgroundColor: theme.bg }}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className="w-5 h-5 rounded-full"
                              style={{ backgroundColor: theme.card }}
                            />
                            <span
                              className="w-8 h-2 rounded-full"
                              style={{ backgroundColor: theme.surface }}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <div
                              className="w-3/4 h-2.5 rounded-full"
                              style={{ backgroundColor: theme.card }}
                            />
                            <div
                              className="w-1/2 h-2.5 rounded-full ml-auto"
                              style={{ backgroundImage: 'var(--ql-accent-gradient)' }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 px-0.5">
                          <div>
                            <p className="text-xs font-semibold text-[var(--ql-text)]">
                              {theme.label}
                            </p>
                            <p className="text-[11px] text-[var(--ql-muted)]">{theme.subtitle}</p>
                          </div>
                          {selected && (
                            <Check className="w-4 h-4 text-[var(--ql-accent)] shrink-0" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Primary Color Picker Circles */}
              <div className="rounded-2xl bg-[var(--ql-card)] p-4 space-y-3.5">
                <div className="flex items-center justify-between px-1">
                  <p className="text-xs font-medium text-[var(--ql-muted)]">Primary Color</p>
                  <span className="text-xs font-medium text-[var(--ql-text)]">
                    {
                      PRIMARY_COLOR_PRESETS.find(
                        (c) => c.id === settings.appearance.primaryColor
                      )?.label
                    }
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 px-1 py-1">
                  {PRIMARY_COLOR_PRESETS.map((preset) => {
                    const selected = settings.appearance.primaryColor === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => updateAppearance({ primaryColor: preset.id })}
                        aria-label={preset.label}
                        title={preset.label}
                        style={{
                          background: preset.swatchStyle,
                          boxShadow: selected
                            ? `0 0 0 3px var(--ql-card), 0 0 0 5px ${preset.accent}`
                            : undefined,
                        }}
                        className="w-11 h-11 rounded-full border-none outline-none flex items-center justify-center transition-transform hover:scale-105 cursor-pointer shrink-0"
                      >
                        {selected && <Check className="w-4 h-4 text-white" strokeWidth={2.8} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ---------------- SUB-PAGE: MESSAGE REQUESTS ---------------- */}
          {subPage === 'requests' && (
            <div className="space-y-4">
              {messageRequests.length > 0 && (
                <div className="flex items-center justify-between px-1">
                  <p className="text-xs text-[var(--ql-muted)]">
                    {messageRequests.length} pending 1-on-1 request
                    {messageRequests.length === 1 ? '' : 's'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllRequests();
                      showToast('All message requests cleared');
                    }}
                    className="min-h-[36px] px-3.5 rounded-full border-none outline-none bg-[var(--ql-danger-surface)] hover:bg-[var(--ql-danger-hover)] text-xs font-semibold text-red-400 cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
              )}

              {messageRequests.length === 0 ? (
                <div className="rounded-2xl bg-[var(--ql-card)] py-14 px-6 text-center space-y-2">
                  <Inbox className="w-6 h-6 text-[var(--ql-muted)] mx-auto" />
                  <p className="text-sm font-medium text-[var(--ql-text)]">
                    No pending message requests
                  </p>
                  <p className="text-xs text-[var(--ql-muted)] max-w-xs mx-auto leading-relaxed">
                    Incoming 1-on-1 requests from Communities or Invite links appear here before joining your main chat list.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {messageRequests.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-2xl bg-[var(--ql-card)] p-4 space-y-3.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <GeometricAvatar seed={req.avatarSeed} size={42} />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[var(--ql-text)] truncate">
                              {req.peerAlias}
                            </p>
                            <p className="text-[11px] text-[var(--ql-muted)] truncate">
                              {req.sourceLabel}
                            </p>
                          </div>
                        </div>
                        <span className="text-[11px] tabular-nums text-[var(--ql-muted)] shrink-0">
                          {new Date(req.receivedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <p className="text-xs text-[var(--ql-text)] opacity-90 px-3.5 py-2.5 rounded-xl bg-[var(--ql-surface)] leading-relaxed">
                        {req.previewText}
                      </p>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onDeclineRequest(req.id);
                            showToast(`Declined ${req.peerAlias}`);
                          }}
                          className="min-h-[40px] px-4 rounded-full border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-xs font-medium text-[var(--ql-muted)] hover:text-[var(--ql-text)] cursor-pointer"
                        >
                          Decline
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onAcceptRequest(req.id);
                            showToast(`Accepted ${req.peerAlias}`);
                          }}
                          style={{
                            backgroundImage: 'var(--ql-accent-gradient)',
                            boxShadow: 'var(--ql-accent-glow)',
                          }}
                          className="min-h-[40px] px-5 rounded-full border-none outline-none hover:brightness-110 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Accept</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ---------------- SUB-PAGE: SESSION KEY / RECOVERY ---------------- */}
          {subPage === 'recovery' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[var(--ql-card)] p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 text-[var(--ql-accent)]"
                    style={{ background: 'var(--ql-accent-soft)' }}
                  >
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-sm font-semibold text-[var(--ql-text)]">
                      Optional Ephemeral Session Backup
                    </h2>
                    <p className="text-xs text-[var(--ql-muted)] leading-relaxed">
                      Because Quietline runs in Zero-Account mode (no email, phone, or password), no recovery key is required. Only copy this key if you want to reference your current temporary session ID across reloads.
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[var(--ql-surface)]">
                  <p className="text-xs font-mono-tabular text-[var(--ql-text)] break-all select-all leading-relaxed">
                    {revealRecoveryKey
                      ? recoveryKey
                      : '••••-••••-••••-••••-••••-••••-••••-••••'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRevealRecoveryKey((v) => !v)}
                    className="min-h-[42px] px-4 rounded-full border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-xs font-medium text-[var(--ql-text)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {revealRecoveryKey ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Hide</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Reveal</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowRecoveryQr(true)}
                    className="min-h-[42px] px-4 rounded-full border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-xs font-medium text-[var(--ql-text)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5 text-[var(--ql-accent)]" />
                    <span>View QR</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(recoveryKey).catch(() => {});
                      setCopiedRecovery(true);
                      showToast('Session key copied');
                      setTimeout(() => setCopiedRecovery(false), 1800);
                    }}
                    style={{ backgroundImage: 'var(--ql-accent-gradient)' }}
                    className="min-h-[42px] px-5 rounded-full border-none outline-none text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ml-auto"
                  >
                    {copiedRecovery ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedRecovery ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ---------------- SUB-PAGE: HELP ---------------- */}
          {subPage === 'help' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[var(--ql-card)] p-1.5 space-y-0.5">
                {(
                  [
                    { doc: 'privacy' as const, label: 'Privacy Policy — Zero-Trace Architecture', icon: ShieldCheck },
                    { doc: 'terms' as const, label: 'Terms of Service (18+ & Rules)', icon: FileText },
                    { doc: 'safety' as const, label: 'Safety & Transparency Report', icon: Shield },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.doc}
                      type="button"
                      onClick={() => onNavigateLegal(item.doc)}
                      className="w-full min-h-[52px] px-3.5 py-3 rounded-xl border-none outline-none hover:bg-[var(--ql-surface)] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-3.5">
                        <Icon className="w-[18px] h-[18px] text-[var(--ql-accent)] shrink-0" />
                        <span className="text-sm font-medium text-[var(--ql-text)] text-left">
                          {item.label}
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[var(--ql-muted)] shrink-0" />
                    </button>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-[var(--ql-card)] p-4 space-y-3">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[var(--ql-text)]">
                    Local Diagnostics Export
                  </p>
                  <p className="text-xs text-[var(--ql-muted)] leading-relaxed">
                    Exports relay status, app preferences, and active timers as JSON. Message contents and aliases of peers are never included.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportDebugLogs}
                  className="w-full min-h-[44px] px-4 rounded-full border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-xs font-semibold text-[var(--ql-text)] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[var(--ql-accent)]" />
                  <span>Export Local Debug Logs (JSON)</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Floating Non-Blocking Toast Confirmation */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[var(--ql-elevated)] text-xs font-medium text-[var(--ql-text)] shadow-[var(--ql-shadow)] flex items-center gap-2 pointer-events-none">
          <Check className="w-3.5 h-3.5 text-[var(--ql-accent)]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Scannable QR Code Modals */}
      <QrCodeModal
        isOpen={showInviteQr}
        title="Private Invite QR"
        subtitle={`Scan to start a 1-on-1 chat with ${session.alias}`}
        value={privateInviteUrl}
        copyLabel="Copy Invite Link"
        onClose={() => setShowInviteQr(false)}
      />

      <QrCodeModal
        isOpen={showRecoveryQr}
        title="Session Backup QR"
        subtitle="Optional ephemeral session identifier"
        value={recoveryKey}
        copyLabel="Copy Key"
        onClose={() => setShowRecoveryQr(false)}
      />
    </div>
  );
};
