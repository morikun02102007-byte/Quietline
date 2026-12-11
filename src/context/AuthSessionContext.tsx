import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { ClerkProvider, useClerk, useSignIn, useUser } from '@clerk/clerk-react';
import { BrandLogo } from '../components/BrandLogo';
import type { SessionIdentity } from '../types/chat';

export interface RuntimeConfig {
  loaded: boolean;
  clerkConfigured: boolean;
  clerkPublishableKey: string | null;
  agoraConfigured: boolean;
  agoraAppId: string | null;
}

interface AuthSessionContextValue {
  config: RuntimeConfig;
  isReady: boolean;
  isEntering: boolean;
  authError: string | null;
  session: SessionIdentity | null;
  enterAsGuest: (alias: string, isAdultConfirmed: boolean) => Promise<SessionIdentity | null>;
  wipeAndSignOut: () => Promise<void>;
}

const AuthSessionContext = createContext<AuthSessionContextValue | null>(null);

export function useAuthSession(): AuthSessionContextValue {
  const ctx = useContext(AuthSessionContext);
  if (!ctx) {
    throw new Error('useAuthSession must be used within AuthSessionProvider');
  }
  return ctx;
}

function buildSessionIdentity(userId: string, alias: string): SessionIdentity {
  return {
    alias,
    sessionCode: userId,
    avatarSeed: `${alias}-${userId}`,
    createdAt: Date.now(),
  };
}

const ClerkAuthBridge: React.FC<{
  config: RuntimeConfig;
  children: React.ReactNode;
}> = ({ config, children }) => {
  const { isLoaded: userLoaded, isSignedIn, user } = useUser();
  const { isLoaded: signInLoaded, signIn, setActive } = useSignIn();
  const clerk = useClerk();

  const [localFallbackSession, setLocalFallbackSession] = useState<SessionIdentity | null>(null);
  const [isEntering, setIsEntering] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const derivedClerkSession: SessionIdentity | null =
    userLoaded && isSignedIn && user
      ? buildSessionIdentity(
          user.id,
          (typeof user.unsafeMetadata?.alias === 'string' && user.unsafeMetadata.alias) ||
            user.firstName ||
            'Anon'
        )
      : null;

  const session = derivedClerkSession ?? localFallbackSession;

  const enterAsGuest = useCallback(
    async (alias: string, isAdultConfirmed: boolean): Promise<SessionIdentity | null> => {
      setIsEntering(true);
      setAuthError(null);
      try {
        const res = await fetch('/api/auth/guest', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'Quietline',
          },
          body: JSON.stringify({ alias, isAdultConfirmed }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          mode?: 'clerk' | 'local';
          ticket?: string;
          userId?: string;
          alias?: string;
          error?: string;
        };
        if (!res.ok || !data.userId || !data.alias) {
          throw new Error(data.error || 'Could not initialize anonymous session');
        }

        if (data.mode === 'clerk' && data.ticket && signInLoaded && signIn && setActive) {
          const attempt = await signIn.create({
            strategy: 'ticket',
            ticket: data.ticket,
          });
          if (attempt.status === 'complete' && attempt.createdSessionId) {
            await setActive({ session: attempt.createdSessionId });
            const identity = buildSessionIdentity(data.userId, data.alias);
            setLocalFallbackSession(null);
            return identity;
          }
        }

        const fallbackIdentity = buildSessionIdentity(data.userId, data.alias);
        setLocalFallbackSession(fallbackIdentity);
        return fallbackIdentity;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to start session';
        setAuthError(msg);
        return null;
      } finally {
        setIsEntering(false);
      }
    },
    [signInLoaded, signIn, setActive]
  );

  const wipeAndSignOut = useCallback(async () => {
    try {
      await fetch('/api/auth/wipe', {
        method: 'POST',
        headers: { 'X-Requested-With': 'Quietline' },
      });
    } catch {
      // Ignore network failure during local wipe
    }
    setLocalFallbackSession(null);
    if (isSignedIn) {
      try {
        await clerk.signOut();
      } catch {
        // Ignore signOut failure
      }
    }
  }, [clerk, isSignedIn]);

  return (
    <AuthSessionContext.Provider
      value={{
        config,
        isReady: userLoaded,
        isEntering,
        authError,
        session,
        enterAsGuest,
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
  const [session, setSession] = useState<SessionIdentity | null>(null);
  const [isEntering, setIsEntering] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const enterAsGuest = useCallback(
    async (alias: string, isAdultConfirmed: boolean): Promise<SessionIdentity | null> => {
      setIsEntering(true);
      setAuthError(null);
      try {
        const res = await fetch('/api/auth/guest', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'Quietline',
          },
          body: JSON.stringify({ alias, isAdultConfirmed }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          userId?: string;
          alias?: string;
          error?: string;
        };
        if (!res.ok || !data.userId || !data.alias) {
          throw new Error(data.error || 'Could not initialize anonymous session');
        }
        const identity = buildSessionIdentity(data.userId, data.alias);
        setSession(identity);
        return identity;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to start session';
        setAuthError(msg);
        return null;
      } finally {
        setIsEntering(false);
      }
    },
    []
  );

  const wipeAndSignOut = useCallback(async () => {
    try {
      await fetch('/api/auth/wipe', {
        method: 'POST',
        headers: { 'X-Requested-With': 'Quietline' },
      });
    } catch {
      // Ignore network failure during local wipe
    }
    setSession(null);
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

  const validEnvClerkKey =
    envClerkKey && !envClerkKey.includes('your_clerk_') ? envClerkKey.trim() : null;
  const validEnvAgoraId =
    envAgoraAppId && !envAgoraAppId.includes('your_') ? envAgoraAppId.trim() : null;

  const [config, setConfig] = useState<RuntimeConfig>({
    loaded: false,
    clerkConfigured: Boolean(validEnvClerkKey),
    clerkPublishableKey: validEnvClerkKey,
    agoraConfigured: Boolean(validEnvAgoraId),
    agoraAppId: validEnvAgoraId,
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
        });
      })
      .catch(() => {
        if (active) {
          setConfig((prev) => ({ ...prev, loaded: true }));
        }
      });

    return () => {
      active = false;
    };
  }, [validEnvClerkKey, validEnvAgoraId]);

  if (!config.loaded) {
    return (
      <div className="min-h-screen w-full bg-[#000000] text-[#FFFFFF] flex items-center justify-center">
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
