import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  AppSettings,
  AppThemeId,
  BlockedPeerEntry,
  PrimaryColorId,
} from '../types/chat';

const SETTINGS_STORAGE_KEY = 'quietline_settings_v1';

export interface ThemePreset {
  id: AppThemeId;
  label: string;
  subtitle: string;
  isDark: boolean;
  bg: string;
  elevated: string;
  card: string;
  surface: string;
  surfaceHover: string;
  text: string;
  muted: string;
  dangerSurface: string;
  dangerHover: string;
  shadow: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'pitch_black',
    label: 'Pitch Black',
    subtitle: 'OLED default',
    isDark: true,
    bg: '#000000',
    elevated: '#0E0E12',
    card: '#121216',
    surface: '#14141A',
    surfaceHover: '#1B1B24',
    text: '#FFFFFF',
    muted: '#8E8E93',
    dangerSurface: '#1B1218',
    dangerHover: '#271622',
    shadow: '0 20px 50px rgba(0, 0, 0, 0.88)',
  },
  {
    id: 'midnight_dark',
    label: 'Midnight Dark',
    subtitle: 'Deep indigo slate',
    isDark: true,
    bg: '#0B0F1A',
    elevated: '#111827',
    card: '#161F33',
    surface: '#1E293B',
    surfaceHover: '#27354D',
    text: '#F8FAFC',
    muted: '#94A3B8',
    dangerSurface: '#281523',
    dangerHover: '#381B30',
    shadow: '0 20px 50px rgba(2, 6, 23, 0.85)',
  },
  {
    id: 'clean_light',
    label: 'Clean Light',
    subtitle: 'Crisp daylight',
    isDark: false,
    bg: '#F4F5F9',
    elevated: '#FFFFFF',
    card: '#FFFFFF',
    surface: '#EAECEF',
    surfaceHover: '#DFE3EA',
    text: '#0F172A',
    muted: '#64748B',
    dangerSurface: '#FEE2E2',
    dangerHover: '#FECACA',
    shadow: '0 16px 40px rgba(15, 23, 42, 0.12)',
  },
];

export interface PrimaryColorPreset {
  id: PrimaryColorId;
  label: string;
  accent: string;
  secondary: string;
  gradient: string;
  soft: string;
  glow: string;
  swatchStyle: string;
}

export const PRIMARY_COLOR_PRESETS: PrimaryColorPreset[] = [
  {
    id: 'purple_pink',
    label: 'Purple-Pink',
    accent: '#EC4899',
    secondary: '#D946EF',
    gradient: 'linear-gradient(90deg, #9333EA 0%, #C026D3 50%, #EC4899 100%)',
    soft: 'rgba(236, 72, 153, 0.16)',
    glow: '0 0 24px rgba(236, 72, 153, 0.34)',
    swatchStyle: 'linear-gradient(135deg, #9333EA 0%, #C026D3 50%, #EC4899 100%)',
  },
  {
    id: 'neon_pink',
    label: 'Neon Pink',
    accent: '#FF2E93',
    secondary: '#FB7185',
    gradient: 'linear-gradient(90deg, #E11D48 0%, #FF2E93 100%)',
    soft: 'rgba(255, 46, 147, 0.16)',
    glow: '0 0 24px rgba(255, 46, 147, 0.36)',
    swatchStyle: '#FF2E93',
  },
  {
    id: 'violet',
    label: 'Violet',
    accent: '#8B5CF6',
    secondary: '#A855F7',
    gradient: 'linear-gradient(90deg, #6D28D9 0%, #8B5CF6 55%, #A855F7 100%)',
    soft: 'rgba(139, 92, 246, 0.18)',
    glow: '0 0 24px rgba(139, 92, 246, 0.36)',
    swatchStyle: '#8B5CF6',
  },
  {
    id: 'sky_blue',
    label: 'Sky Blue',
    accent: '#0EA5E9',
    secondary: '#38BDF8',
    gradient: 'linear-gradient(90deg, #0284C7 0%, #0EA5E9 55%, #38BDF8 100%)',
    soft: 'rgba(14, 165, 233, 0.16)',
    glow: '0 0 24px rgba(14, 165, 233, 0.34)',
    swatchStyle: '#0EA5E9',
  },
  {
    id: 'mint_green',
    label: 'Mint Green',
    accent: '#10B981',
    secondary: '#34D399',
    gradient: 'linear-gradient(90deg, #059669 0%, #10B981 55%, #34D399 100%)',
    soft: 'rgba(16, 185, 129, 0.16)',
    glow: '0 0 24px rgba(16, 185, 129, 0.32)',
    swatchStyle: '#10B981',
  },
  {
    id: 'amber',
    label: 'Amber',
    accent: '#F59E0B',
    secondary: '#FBBF24',
    gradient: 'linear-gradient(90deg, #D97706 0%, #F59E0B 60%, #FBBF24 100%)',
    soft: 'rgba(245, 158, 11, 0.18)',
    glow: '0 0 24px rgba(245, 158, 11, 0.32)',
    swatchStyle: '#F59E0B',
  },
  {
    id: 'coral',
    label: 'Coral',
    accent: '#F97316',
    secondary: '#FB7185',
    gradient: 'linear-gradient(90deg, #EA580C 0%, #F97316 50%, #FB7185 100%)',
    soft: 'rgba(249, 115, 22, 0.17)',
    glow: '0 0 24px rgba(249, 115, 22, 0.34)',
    swatchStyle: '#F97316',
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  privacy: {
    voiceCalls: true,
    appLock: false,
    appLockPin: null,
    communityMessageRequests: true,
    readReceipts: true,
    typingIndicators: true,
    linkPreviews: true,
  },
  notifications: {
    pushNotifications: false,
    soundEffects: true,
    soundWhenOpen: true,
    contentMode: 'name_and_content',
  },
  conversations: {
    autoTrimCommunities: true,
    autoplayAudio: false,
    blockedPeers: [],
  },
  appearance: {
    theme: 'pitch_black',
    primaryColor: 'purple_pink',
  },
};

function loadStoredSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      privacy: { ...DEFAULT_SETTINGS.privacy, ...(parsed.privacy ?? {}) },
      notifications: { ...DEFAULT_SETTINGS.notifications, ...(parsed.notifications ?? {}) },
      conversations: {
        ...DEFAULT_SETTINGS.conversations,
        ...(parsed.conversations ?? {}),
        blockedPeers: Array.isArray(parsed.conversations?.blockedPeers)
          ? parsed.conversations.blockedPeers
          : [],
      },
      appearance: { ...DEFAULT_SETTINGS.appearance, ...(parsed.appearance ?? {}) },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function playMessageChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(587.33, now); // D5
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.09); // A5
    osc2.frequency.setValueAtTime(880, now + 0.05);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now + 0.04);
    osc1.stop(now + 0.29);
    osc2.stop(now + 0.29);

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 350);
  } catch {
    // Ignore audio context autoplay restrictions
  }
}

export function triggerLocalNotification(
  senderAlias: string,
  text: string,
  mode: AppSettings['notifications']['contentMode'],
  targetId?: string,
  onClick?: () => void
): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  let title = 'Quietline';
  let body = 'New private message';

  if (mode === 'name_and_content') {
    title = senderAlias || 'Quietline';
    body = text && text.length > 110 ? `${text.slice(0, 107)}...` : text || 'New private message';
  } else if (mode === 'name_only') {
    title = senderAlias || 'Quietline';
    body = 'New private message';
  } else {
    // 'none': No Name or Content -> generic alert without leaking text or sender
    title = 'Quietline';
    body = 'New private message';
  }

  const notificationOptions: NotificationOptions = {
    body,
    tag: targetId ? `quietline-${targetId}` : `quietline-${senderAlias}`,
    icon: '/icon.svg',
    badge: '/icon.svg',
    silent: true,
  };

  try {
    const notif = new Notification(title, notificationOptions);

    notif.onclick = () => {
      try {
        window.parent?.focus();
        window.focus();
      } catch {
        // Ignore focus errors
      }
      if (onClick) {
        onClick();
      }
      try {
        notif.close();
      } catch {
        // Ignore close errors
      }
    };
  } catch {
    // Graceful fallback for mobile environments requiring ServiceWorkerRegistration
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.ready
        .then((reg) => reg.showNotification(title, notificationOptions))
        .catch(() => {});
    }
  }
}

interface SettingsContextValue {
  settings: AppSettings;
  activeTheme: ThemePreset;
  activeColor: PrimaryColorPreset;
  isAppLocked: boolean;
  updatePrivacy: (patch: Partial<AppSettings['privacy']>) => void;
  updateNotifications: (patch: Partial<AppSettings['notifications']>) => void;
  updateConversations: (patch: Partial<AppSettings['conversations']>) => void;
  updateAppearance: (patch: Partial<AppSettings['appearance']>) => void;
  blockPeer: (id: string, alias: string) => void;
  unblockPeer: (id: string) => void;
  unlockApp: (pin: string) => boolean;
  lockApp: () => void;
  resetAllSettings: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used within SettingsProvider');
  }
  return ctx;
}

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<AppSettings>(() => loadStoredSettings());
  const [isAppLocked, setIsAppLocked] = useState<boolean>(() => {
    const initial = loadStoredSettings();
    return Boolean(initial.privacy.appLock && initial.privacy.appLockPin);
  });

  const activeTheme =
    THEME_PRESETS.find((t) => t.id === settings.appearance.theme) ?? THEME_PRESETS[0];
  const activeColor =
    PRIMARY_COLOR_PRESETS.find((c) => c.id === settings.appearance.primaryColor) ??
    PRIMARY_COLOR_PRESETS[0];

  // Persist to localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage write errors
    }
  }, [settings]);

  // Apply CSS custom properties & .dark class immediately across entire app
  useEffect(() => {
    const root = document.documentElement;
    if (activeTheme.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    root.style.setProperty('--ql-bg', activeTheme.bg);
    root.style.setProperty('--ql-elevated', activeTheme.elevated);
    root.style.setProperty('--ql-card', activeTheme.card);
    root.style.setProperty('--ql-surface', activeTheme.surface);
    root.style.setProperty('--ql-surface-hover', activeTheme.surfaceHover);
    root.style.setProperty('--ql-text', activeTheme.text);
    root.style.setProperty('--ql-muted', activeTheme.muted);
    root.style.setProperty('--ql-danger-surface', activeTheme.dangerSurface);
    root.style.setProperty('--ql-danger-hover', activeTheme.dangerHover);
    root.style.setProperty('--ql-shadow', activeTheme.shadow);

    root.style.setProperty('--ql-accent', activeColor.accent);
    root.style.setProperty('--ql-accent-secondary', activeColor.secondary);
    root.style.setProperty('--ql-accent-gradient', activeColor.gradient);
    root.style.setProperty('--ql-accent-soft', activeColor.soft);
    root.style.setProperty('--ql-accent-glow', activeColor.glow);
  }, [activeTheme, activeColor]);

  // Auto-lock when returning to hidden tab if App Lock is enabled
  useEffect(() => {
    if (!settings.privacy.appLock || !settings.privacy.appLockPin) {
      setIsAppLocked(false);
      return;
    }

    let hiddenAt: number | null = null;
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
      } else if (document.visibilityState === 'visible' && hiddenAt !== null) {
        if (Date.now() - hiddenAt > 1500) {
          setIsAppLocked(true);
        }
        hiddenAt = null;
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [settings.privacy.appLock, settings.privacy.appLockPin]);

  const updatePrivacy = useCallback((patch: Partial<AppSettings['privacy']>) => {
    setSettings((prev) => ({ ...prev, privacy: { ...prev.privacy, ...patch } }));
  }, []);

  const updateNotifications = useCallback((patch: Partial<AppSettings['notifications']>) => {
    setSettings((prev) => ({
      ...prev,
      notifications: { ...prev.notifications, ...patch },
    }));
  }, []);

  const updateConversations = useCallback((patch: Partial<AppSettings['conversations']>) => {
    setSettings((prev) => ({
      ...prev,
      conversations: { ...prev.conversations, ...patch },
    }));
  }, []);

  const updateAppearance = useCallback((patch: Partial<AppSettings['appearance']>) => {
    setSettings((prev) => ({ ...prev, appearance: { ...prev.appearance, ...patch } }));
  }, []);

  const blockPeer = useCallback((id: string, alias: string) => {
    setSettings((prev) => {
      if (prev.conversations.blockedPeers.some((p) => p.id === id)) return prev;
      const entry: BlockedPeerEntry = { id, alias, blockedAt: Date.now() };
      return {
        ...prev,
        conversations: {
          ...prev.conversations,
          blockedPeers: [entry, ...prev.conversations.blockedPeers],
        },
      };
    });
  }, []);

  const unblockPeer = useCallback((id: string) => {
    setSettings((prev) => ({
      ...prev,
      conversations: {
        ...prev.conversations,
        blockedPeers: prev.conversations.blockedPeers.filter((p) => p.id !== id),
      },
    }));
  }, []);

  const unlockApp = useCallback(
    (pin: string): boolean => {
      if (!settings.privacy.appLockPin || pin === settings.privacy.appLockPin) {
        setIsAppLocked(false);
        return true;
      }
      return false;
    },
    [settings.privacy.appLockPin]
  );

  const lockApp = useCallback(() => {
    if (settings.privacy.appLock && settings.privacy.appLockPin) {
      setIsAppLocked(true);
    }
  }, [settings.privacy.appLock, settings.privacy.appLockPin]);

  const resetAllSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    setIsAppLocked(false);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
  }, []);

  return (
    <SettingsContext.Provider
      value={{
        settings,
        activeTheme,
        activeColor,
        isAppLocked,
        updatePrivacy,
        updateNotifications,
        updateConversations,
        updateAppearance,
        blockPeer,
        unblockPeer,
        unlockApp,
        lockApp,
        resetAllSettings,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};
