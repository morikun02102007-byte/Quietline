import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import { clerkClient, clerkMiddleware, getAuth } from '@clerk/express';
import agoraToken from 'agora-token';

const { RtmTokenBuilder, RtcTokenBuilder, RtcRole } = agoraToken;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env.local first (Next-style convention), then .env
const envLocalPath = path.resolve(__dirname, '.env.local');
if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath });
}
dotenv.config({ path: path.resolve(__dirname, '.env') });

function cleanEnv(val: string | undefined): string {
  if (!val) return '';
  const trimmed = val.trim();
  if (
    !trimmed ||
    trimmed.startsWith('MY_') ||
    trimmed.includes('your_clerk_') ||
    trimmed.includes('your_agora_') ||
    trimmed.includes('your_32_char_')
  ) {
    return '';
  }
  return trimmed;
}

const CLERK_PUBLISHABLE_KEY =
  cleanEnv(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) ||
  cleanEnv(process.env.VITE_CLERK_PUBLISHABLE_KEY) ||
  cleanEnv(process.env.CLERK_PUBLISHABLE_KEY);

const CLERK_SECRET_KEY = cleanEnv(process.env.CLERK_SECRET_KEY);

// Ensure @clerk/express sees CLERK_PUBLISHABLE_KEY if only NEXT_PUBLIC_ was set
if (CLERK_PUBLISHABLE_KEY && !process.env.CLERK_PUBLISHABLE_KEY) {
  process.env.CLERK_PUBLISHABLE_KEY = CLERK_PUBLISHABLE_KEY;
}

const AGORA_APP_ID =
  cleanEnv(process.env.NEXT_PUBLIC_AGORA_APP_ID) ||
  cleanEnv(process.env.VITE_AGORA_APP_ID);

const AGORA_APP_CERTIFICATE = cleanEnv(process.env.AGORA_APP_CERTIFICATE);

const clerkConfigured = Boolean(CLERK_PUBLISHABLE_KEY && CLERK_SECRET_KEY);
const agoraConfigured = Boolean(AGORA_APP_ID && AGORA_APP_CERTIFICATE);

// Server-side ephemeral HMAC key for guest fallback cookies (regenerated per boot or derived)
const EPHEMERAL_COOKIE_SECRET =
  cleanEnv(process.env.CLERK_SECRET_KEY) ||
  cleanEnv(process.env.AGORA_APP_CERTIFICATE) ||
  crypto.randomBytes(32).toString('hex');

const GUEST_COOKIE_NAME = 'quietline_guest';
const AGORA_NAME_REGEX = /^[a-zA-Z0-9 !#$%&()+\-:;<=.>?@[\]^_{}|~,]{1,64}$/;

function sanitizeAlias(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, 24);
}

function sanitizeAgoraId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-:]/g, '').slice(0, 60);
  return cleaned;
}

function signGuestSession(uid: string): string {
  const exp = Date.now() + 24 * 60 * 60 * 1000;
  const payload = `${uid}.${exp}`;
  const sig = crypto
    .createHmac('sha256', EPHEMERAL_COOKIE_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyGuestCookie(req: Request): string | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;

  const parts = cookieHeader.split(';');
  let rawCookie = '';
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === GUEST_COOKIE_NAME) {
      rawCookie = decodeURIComponent(part.slice(idx + 1).trim());
      break;
    }
  }
  if (!rawCookie) return null;

  const segments = rawCookie.split('.');
  if (segments.length !== 3) return null;
  const [uid, expStr, sig] = segments;
  const exp = Number(expStr);
  if (!uid || !Number.isFinite(exp) || exp < Date.now()) return null;

  const expectedSig = crypto
    .createHmac('sha256', EPHEMERAL_COOKIE_SECRET)
    .update(`${uid}.${expStr}`)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  return uid;
}

function setGuestCookie(res: Response, req: Request, tokenValue: string): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';

  res.cookie(GUEST_COOKIE_NAME, tokenValue, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    maxAge: 24 * 60 * 60 * 1000,
    path: '/',
  });
}

function clearGuestCookie(res: Response, req: Request): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';

  res.clearCookie(GUEST_COOKIE_NAME, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/',
  });
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  if (clerkConfigured) {
    app.use(clerkMiddleware());
  }

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Public runtime configuration (never returns secrets)
  app.get('/api/config', (_req: Request, res: Response) => {
    res.json({
      clerkConfigured,
      clerkPublishableKey: CLERK_PUBLISHABLE_KEY || null,
      agoraConfigured,
      agoraAppId: AGORA_APP_ID || null,
    });
  });

  // Zero-friction ephemeral / anonymous Clerk guest session creation
  app.post('/api/auth/guest', async (req: Request, res: Response) => {
    const alias = sanitizeAlias(req.body?.alias) || `Anon-${crypto.randomInt(100, 999)}`;
    const randomSuffix = crypto.randomBytes(6).toString('hex');
    const localGuestId = `anon_${randomSuffix}`;

    if (clerkConfigured) {
      try {
        const username = `ql_${randomSuffix}_${crypto.randomInt(10, 99)}`;
        const createdUser = await clerkClient.users.createUser({
          username,
          firstName: alias,
          skipPasswordRequirement: true,
          skipLegalChecks: true,
          unsafeMetadata: {
            ephemeral: true,
            alias,
            createdAt: Date.now(),
          },
        });

        const signInToken = await clerkClient.signInTokens.createSignInToken({
          userId: createdUser.id,
          expiresInSeconds: 3600,
        });

        const cookieToken = signGuestSession(createdUser.id);
        setGuestCookie(res, req, cookieToken);

        res.json({
          mode: 'clerk',
          ticket: signInToken.token,
          userId: createdUser.id,
          alias,
        });
        return;
      } catch (err) {
        console.warn('[auth/guest] Clerk guest user creation fell back to local session:', err instanceof Error ? err.message : 'unknown');
      }
    }

    const cookieToken = signGuestSession(localGuestId);
    setGuestCookie(res, req, cookieToken);

    res.json({
      mode: 'local',
      userId: localGuestId,
      alias,
    });
  });

  // Wipe ephemeral Clerk guest user & clear session cookie
  app.post('/api/auth/wipe', async (req: Request, res: Response) => {
    clearGuestCookie(res, req);

    if (clerkConfigured) {
      try {
        const auth = getAuth(req);
        if (auth.userId) {
          const user = await clerkClient.users.getUser(auth.userId);
          if (user.unsafeMetadata?.ephemeral === true) {
            await clerkClient.users.deleteUser(auth.userId);
          }
        }
      } catch {
        // Ignore cleanup errors if user was already deleted
      }
    }

    res.json({ ok: true });
  });

  // Secure Agora RTM + RTC token generation endpoint
  app.post('/api/agora/token', async (req: Request, res: Response) => {
    // Authenticate caller via Clerk session or server-issued guest session cookie
    let verifiedUid: string | null = null;
    if (clerkConfigured) {
      try {
        const auth = getAuth(req);
        if (auth.userId) {
          verifiedUid = auth.userId;
        }
      } catch {
        // Check fallback guest cookie below
      }
    }
    if (!verifiedUid) {
      verifiedUid = verifyGuestCookie(req);
    }

    if (!verifiedUid) {
      res.status(401).json({ error: 'Authentication required for channel tokens.' });
      return;
    }

    const channelName = typeof req.body?.channelName === 'string' ? req.body.channelName.trim() : '';
    const requestedUid = sanitizeAgoraId(req.body?.uid);
    const role = req.body?.role === 'subscriber' ? 'subscriber' : 'publisher';

    if (!channelName || !AGORA_NAME_REGEX.test(channelName)) {
      res.status(400).json({ error: 'Invalid channelName format.' });
      return;
    }

    const uid = sanitizeAgoraId(verifiedUid) || requestedUid;
    if (!uid || !AGORA_NAME_REGEX.test(uid)) {
      res.status(400).json({ error: 'Invalid user identifier.' });
      return;
    }

    if (!agoraConfigured) {
      res.json({
        configured: false,
        appId: null,
        uid,
        rtmToken: null,
        rtcToken: null,
      });
      return;
    }

    const expireSeconds = 3600;
    const rtcRole = role === 'subscriber' ? RtcRole.SUBSCRIBER : RtcRole.PUBLISHER;

    const rtmToken = RtmTokenBuilder.buildToken(
      AGORA_APP_ID,
      AGORA_APP_CERTIFICATE,
      uid,
      expireSeconds
    );

    const rtcToken = RtcTokenBuilder.buildTokenWithUserAccount(
      AGORA_APP_ID,
      AGORA_APP_CERTIFICATE,
      channelName,
      uid,
      rtcRole,
      expireSeconds,
      expireSeconds
    );

    res.json({
      configured: true,
      appId: AGORA_APP_ID,
      uid,
      channelName,
      rtmToken,
      rtcToken,
      expiresIn: expireSeconds,
    });
  });

  // Vite middleware in dev, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response, next: NextFunction) => {
      if (_req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Quietline server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Quietline server:', err);
  process.exit(1);
});
