import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { ClerkProvider, useClerk, useSignIn, useSignUp, useUser } from '@clerk/clerk-react';
import { BrandLogo } from '../components/BrandLogo';
import type { SessionIdentity } from '../types/chat';

export interface RuntimeConfig {
  loaded: boolean;
  clerkConfigured: boolean;
  clerkPublishableKey: string | null;
  agoraConfigured: boolean;
  agoraAppId: string | null;
  cometChatConfigured: boolean;
  cometChatAppId: string | null;
  cometChatRegion: string | null;
}

interface AuthSessionContextValue {
  config: RuntimeConfig;
  isReady: boolean;
  isEntering: boolean;
  authError: string | null;
  session: SessionIdentity | null;
  enterAsGuest: (alias: string, isAdultConfirmed: boolean) => Promise<SessionIdentity | null>;
  updateAlias: (newAlias: string) => Promise<void>;
  wipeAndSignOut: () => Promise<void>;
}

const STORAGE_UID_KEY = 'session_uid';
const STORAGE_ALIAS_KEY = 'session_alias';
const STORAGE_COMET_TOKEN_KEY = 'cometchat_auth_token';
const STORAGE_COMET_UID_KEY = 'cometchat_auth_uid';
const LEGACY_SESSION_STORAGE_KEY = 'quietline_local_session';

const AuthSessionContext = createContext<AuthSessionContextValue | null>(null);

export function useAuthSession(): AuthSessionContextValue {
  const ctx = useContext(AuthSessionContext);
  if (!ctx) {
    throw new Error('useAuthSession must be used within AuthSessionProvider');
  }
  return ctx;
}

function generateCryptoSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `anon_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `anon_${hex}`;
  }
  return `anon_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function generateSecureInternalPassword(): string {
  const uuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return `Ql#${uuid}!9aZ`;
}

function readStoredLocalSession(): SessionIdentity | null {
  if (typeof window === 'undefined') return null;
  try {
    const uid = window.localStorage.getItem(STORAGE_UID_KEY);
    const alias = window.localStorage.getItem(STORAGE_ALIAS_KEY);
    if (uid && alias) {
      return {
        alias,
        sessionCode: uid,
        avatarSeed: `${alias}-${uid}`,
        createdAt: Date.now(),
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeStoredLocalSession(identity: SessionIdentity | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!identity) {
      window.localStorage.removeItem(STORAGE_UID_KEY);
      window.localStorage.removeItem(STORAGE_ALIAS_KEY);
      window.localStorage.removeItem(STORAGE_COMET_TOKEN_KEY);
      window.localStorage.removeItem(STORAGE_COMET_UID_KEY);
      window.sessionStorage.removeItem(LEGACY_SESSION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(STORAGE_UID_KEY, identity.sessionCode);
      window.localStorage.setItem(STORAGE_ALIAS_KEY, identity.alias);
    }
  } catch {
    // Ignore storage write errors
  }
}

function buildSessionIdentity(userId: string, alias: string): SessionIdentity {
  return {
    alias,
    sessionCode: userId,
    avatarSeed: `${alias}-${userId}`,
    createdAt: Date.now(),
  };
}

function createLocalFallbackSession(alias: string, reason: string): SessionIdentity {
  const sessionId = generateCryptoSessionId();
  const identity = buildSessionIdentity(sessionId, alias);
  writeStoredLocalSession(identity);
  console.info(`[Quietline Auth] ${reason}. Using local ephemeral session (${sessionId}).`);
  return identity;
}

class SafetyEnforcementError extends Error {
  public readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestBackendGuestSession(
  alias: string,
  isAdultConfirmed: boolean
): Promise<{
  mode: 'clerk' | 'local';
  ticket?: string;
  userId: string;
  alias: string;
} | null> {
  try {
    const res = await fetch('/api/auth/guest', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Quietline',
      },
      body: JSON.stringify({ alias, isAdultConfirmed }),
    });

    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data = isJson
      ? ((await res.json().catch(() => ({}))) as {
          mode?: 'clerk' | 'local';
          ticket?: string;
          userId?: string;
          alias?: string;
          error?: string;
        })
      : {};

    // Respect explicit server safety gates (18+ missing, rate-limit, temporary ban)
    if (res.status === 400 || res.status === 403 || res.status === 429) {
      if (data.error) {
        throw new SafetyEnforcementError(data.error, res.status);
      }
    }

    if (!res.ok || !data.userId || !data.alias) {
      console.warn(
        `[Quietline Auth] /api/auth/guest returned ${res.status}; activating client ephemeral fallback.`
      );
      return null;
    }

    return {
      mode: data.mode === 'clerk' ? 'clerk' : 'local',
      ticket: data.ticket,
      userId: data.userId,
      alias: data.alias,
    };
  } catch (err) {
    if (err instanceof SafetyEnforcementError) {
      throw err;
    }
    console.warn(
      '[Quietline Auth] Guest API unreachable; activating client ephemeral fallback.',
      err instanceof Error ? err.message : ''
    );
    return null;
  }
}

const ClerkAuthBridge: React.FC<{
  config: RuntimeConfig;
  children: React.ReactNode;
}> = ({ config, children }) => {
  const { isLoaded: userLoaded, isSignedIn, user } = useUser();
  const { isLoaded: signInLoaded, signIn, setActive } = useSignIn();
  const { isLoaded: signUpLoaded, signUp, setActive: setSignUpActive } = useSignUp();
  const clerk = useClerk();

  const [localFallbackSession, setLocalFallbackSession] = useState<SessionIdentity | null>(() =>
    readStoredLocalSession()
  );
  const [clerkTimedOut, setClerkTimedOut] = useState(false);
  const [isEntering, setIsEntering] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Never block UI forever if Clerk JS fails to hydrate on a new Vercel/custom domain
  useEffect(() => {
    if (userLoaded) return;
    const timer = window.setTimeout(() => {
      console.warn(
        '[Quietline Auth] Clerk took too long to initialize on this domain; enabling resilient local fallback.'
      );
      setClerkTimedOut(true);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [userLoaded]);

  const [aliasOverride, setAliasOverride] = useState<string | null>(null);

  const derivedClerkSession: SessionIdentity | null =
    userLoaded && isSignedIn && user
      ? buildSessionIdentity(
          user.id,
          aliasOverride ||
            (typeof user.unsafeMetadata?.alias === 'string' && user.unsafeMetadata.alias) ||
            user.firstName ||
            'Anon'
        )
      : null;

  // Keep localStorage synced whenever Clerk restores an active session
  useEffect(() => {
    if (derivedClerkSession) {
      writeStoredLocalSession(derivedClerkSession);
    }
  }, [derivedClerkSession?.sessionCode, derivedClerkSession?.alias]);

  const session = derivedClerkSession ?? localFallbackSession;

  const enterAsGuest = useCallback(
    async (alias: string, isAdultConfirmed: boolean): Promise<SessionIdentity | null> => {
      if (!isAdultConfirmed) {
        setAuthError('Please confirm that you are 18 or older to start a session.');
        return null;
      }

      setIsEntering(true);
      setAuthError(null);

      try {
        const backendData = await requestBackendGuestSession(alias, isAdultConfirmed);

        // 1. Primary Clerk Ticket flow (from backend Clerk admin API)
        if (
          backendData?.mode === 'clerk' &&
          backendData.ticket &&
          signInLoaded &&
          signIn &&
          setActive
        ) {
          try {
            const attempt = await signIn.create({
              strategy: 'ticket',
              ticket: backendData.ticket,
            });
            if (attempt.status === 'complete' && attempt.createdSessionId) {
              await setActive({ session: attempt.createdSessionId });
              const identity = buildSessionIdentity(backendData.userId, backendData.alias);
              writeStoredLocalSession(identity);
              setLocalFallbackSession(identity);
              return identity;
            }
          } catch (clerkTicketErr) {
            console.warn(
              '[Quietline Auth] Clerk ticket sign-in skipped:',
              clerkTicketErr instanceof Error ? clerkTicketErr.message : clerkTicketErr
            );
          }
        }

        // 2. Secondary Clerk Sign-Up flow (auto-generated username + internal password;
        // works even when Clerk Beta Anonymous toggle is disabled)
        if (signUpLoaded && signUp && setSignUpActive) {
          try {
            const randomUsername = `anon_${Math.floor(10000 + Math.random() * 89999)}_${Date.now()
              .toString(36)
              .slice(-4)}`;
            const attempt = await signUp.create({
              username: randomUsername,
              password: generateSecureInternalPassword(),
              firstName: alias,
              unsafeMetadata: {
                ephemeral: true,
                alias,
                createdAt: Date.now(),
              },
            });
            if (attempt.status === 'complete' && attempt.createdSessionId) {
              await setSignUpActive({ session: attempt.createdSessionId });
              const clerkUid = attempt.createdUserId || backendData?.userId || generateCryptoSessionId();
              const identity = buildSessionIdentity(clerkUid, alias);
              writeStoredLocalSession(identity);
              setLocalFallbackSession(identity);
              return identity;
            }
          } catch (clerkSignUpErr) {
            console.warn(
              '[Quietline Auth] Clerk client guest sign-up skipped (falling back to local session):',
              clerkSignUpErr instanceof Error ? clerkSignUpErr.message : clerkSignUpErr
            );
          }
        }

        // 3. Resilient Zero-Friction Local Session Fallback (backend local uid or crypto UUID)
        if (backendData) {
          const identity = buildSessionIdentity(backendData.userId, backendData.alias);
          writeStoredLocalSession(identity);
          setLocalFallbackSession(identity);
          return identity;
        }

        const localIdentity = createLocalFallbackSession(
          alias,
          'Clerk session unavailable'
        );
        setLocalFallbackSession(localIdentity);
        return localIdentity;
      } catch (err) {
        if (err instanceof SafetyEnforcementError) {
          setAuthError(err.message);
          return null;
        }
        // Final safety net: never block entry for transient auth infrastructure errors
        const fallback = createLocalFallbackSession(
          alias,
          'Recovered from unexpected auth error'
        );
        setLocalFallbackSession(fallback);
        return fallback;
      } finally {
        setIsEntering(false);
      }
    },
    [signInLoaded, signIn, setActive, signUpLoaded, signUp, setSignUpActive]
  );

  const wipeAndSignOut = useCallback(async () => {
    const activeUid = session?.sessionCode;
    try {
      await fetch('/api/auth/wipe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'Quietline',
        },
        body: JSON.stringify({ uid: activeUid, sessionId: activeUid }),
      });
    } catch {
      // Ignore network failure during local wipe
    }
    writeStoredLocalSession(null);
    setLocalFallbackSession(null);
    setAliasOverride(null);
    if (isSignedIn) {
      try {
        await clerk.signOut();
      } catch {
        // Ignore signOut failure
      }
    }
  }, [clerk, isSignedIn, session?.sessionCode]);

  const updateAlias = useCallback(
    async (newAlias: string) => {
      const cleaned = newAlias.trim().slice(0, 24);
      if (!cleaned) return;
      setAliasOverride(cleaned);
      if (session) {
        const updated = { ...session, alias: cleaned, avatarSeed: `${cleaned}-${session.sessionCode}` };
        writeStoredLocalSession(updated);
        if (localFallbackSession) {
          setLocalFallbackSession(updated);
        }
      }
      if (isSignedIn && user) {
        try {
          await user.update({
            firstName: cleaned,
            unsafeMetadata: {
              ...(user.unsafeMetadata || {}),
              alias: cleaned,
            },
          });
        } catch {
          // Non-blocking
        }
      }
    },
    [isSignedIn, localFallbackSession, session, user]
  );

  return (
    <AuthSessionContext.Provider
      value={{
        config,
        isReady: userLoaded || clerkTimedOut || Boolean(localFallbackSession),
        isEntering,
        authError,
        session,
        enterAsGuest,
        updateAlias,
        wipeAndSignOut,
      }}
    >
      {children}
    </AuthSessionContext.Provider>
  );
};

const LocalAuthBridge: React.FC<{
  config: RuntimeConfig;
  children: React.ReactNode;
}> = ({ config, children }) => {
  const [session, setSession] = useState<SessionIdentity | null>(() =>
    readStoredLocalSession()
  );
  const [isEntering, setIsEntering] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const enterAsGuest = useCallback(
    async (alias: string, isAdultConfirmed: boolean): Promise<SessionIdentity | null> => {
      if (!isAdultConfirmed) {
        setAuthError('Please confirm that you are 18 or older to start a session.');
        return null;
      }

      setIsEntering(true);
      setAuthError(null);

      try {
        const backendData = await requestBackendGuestSession(alias, isAdultConfirmed);
        if (backendData) {
          const identity = buildSessionIdentity(backendData.userId, backendData.alias);
          writeStoredLocalSession(identity);
          setSession(identity);
          return identity;
        }

        const localIdentity = createLocalFallbackSession(
          alias,
          'Clerk keys not configured'
        );
        setSession(localIdentity);
        return localIdentity;
      } catch (err) {
        if (err instanceof SafetyEnforcementError) {
          setAuthError(err.message);
          return null;
        }
        const fallback = createLocalFallbackSession(
          alias,
          'Recovered from session init error'
        );
        setSession(fallback);
        return fallback;
      } finally {
        setIsEntering(false);
      }
    },
    []
  );

  const wipeAndSignOut = useCallback(async () => {
    const activeUid = session?.sessionCode;
    try {
      await fetch('/api/auth/wipe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'Quietline',
        },
        body: JSON.stringify({ uid: activeUid, sessionId: activeUid }),
      });
    } catch {
      // Ignore network failure during local wipe
    }
    writeStoredLocalSession(null);
    setSession(null);
  }, [session?.sessionCode]);

  const updateAlias = useCallback(async (newAlias: string) => {
    const cleaned = newAlias.trim().slice(0, 24);
    if (!cleaned) return;
    setSession((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, alias: cleaned };
      writeStoredLocalSession(updated);
      return updated;
    });
  }, []);

  return (
    <AuthSessionContext.Provider
      value={{
        config,
        isReady: true,
        isEntering,
        authError,
        session,
        enterAsGuest,
        updateAlias,
        wipeAndSignOut,
      }}
    >
      {children}
    </AuthSessionContext.Provider>
  );
};

export const AuthSessionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const envClerkKey =
    (import.meta.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY as string | undefined) ||
    (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined) ||
    '';
  const envAgoraAppId =
    (import.meta.env.NEXT_PUBLIC_AGORA_APP_ID as string | undefined) ||
    (import.meta.env.VITE_AGORA_APP_ID as string | undefined) ||
    '';
  const envCometAppId =
    (import.meta.env.NEXT_PUBLIC_COMETCHAT_APP_ID as string | undefined) ||
    (import.meta.env.VITE_COMETCHAT_APP_ID as string | undefined) ||
    '';
  const envCometRegion =
    (import.meta.env.NEXT_PUBLIC_COMETCHAT_REGION as string | undefined) ||
    (import.meta.env.VITE_COMETCHAT_REGION as string | undefined) ||
    '';

  const validEnvClerkKey =
    envClerkKey && !envClerkKey.includes('your_clerk_') ? envClerkKey.trim() : null;
  const validEnvAgoraId =
    envAgoraAppId && !envAgoraAppId.includes('your_') ? envAgoraAppId.trim() : null;
  const validEnvCometAppId =
    envCometAppId && !envCometAppId.includes('your_') ? envCometAppId.trim() : null;
  const validEnvCometRegion =
    envCometRegion && !envCometRegion.includes('your_') ? envCometRegion.trim().toLowerCase() : null;

  const [config, setConfig] = useState<RuntimeConfig>({
    loaded: false,
    clerkConfigured: Boolean(validEnvClerkKey),
    clerkPublishableKey: validEnvClerkKey,
    agoraConfigured: Boolean(validEnvAgoraId),
    agoraAppId: validEnvAgoraId,
    cometChatConfigured: Boolean(validEnvCometAppId && validEnvCometRegion),
    cometChatAppId: validEnvCometAppId,
    cometChatRegion: validEnvCometRegion,
  });

  useEffect(() => {
    let active = true;
    fetch('/api/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) {
          setConfig((prev) => ({ ...prev, loaded: true }));
          return;
        }
        setConfig({
          loaded: true,
          clerkConfigured: Boolean(data.clerkConfigured && data.clerkPublishableKey),
          clerkPublishableKey: data.clerkPublishableKey || validEnvClerkKey,
          agoraConfigured: Boolean(data.agoraConfigured),
          agoraAppId: data.agoraAppId || validEnvAgoraId,
          cometChatConfigured: Boolean(
            data.cometChatConfigured || (validEnvCometAppId && validEnvCometRegion)
          ),
          cometChatAppId: data.cometChatAppId || validEnvCometAppId,
          cometChatRegion: data.cometChatRegion || validEnvCometRegion,
        });
      })
      .catch(() => {
        console.info('[Quietline Auth] /api/config unavailable; using build-time environment & local session mode.');
        if (active) {
          setConfig((prev) => ({ ...prev, loaded: true }));
        }
      });

    return () => {
      active = false;
    };
  }, [validEnvClerkKey, validEnvAgoraId, validEnvCometAppId, validEnvCometRegion]);

  if (!config.loaded) {
    return (
      <div className="min-h-screen w-full bg-[var(--ql-bg)] text-[var(--ql-text)] flex items-center justify-center">
        <BrandLogo size="md" pulse />
      </div>
    );
  }

  if (config.clerkConfigured && config.clerkPublishableKey) {
    return (
      <ClerkProvider publishableKey={config.clerkPublishableKey}>
        <ClerkAuthBridge config={config}>{children}</ClerkAuthBridge>
      </ClerkProvider>
    );
  }

  return <LocalAuthBridge config={config}>{children}</LocalAuthBridge>;
};
