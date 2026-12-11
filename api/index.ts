import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import { clerkClient, clerkMiddleware, getAuth } from '@clerk/express';
import agoraToken from 'agora-token';

const { RtmTokenBuilder, RtcTokenBuilder, RtcRole } = agoraToken;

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

if (CLERK_PUBLISHABLE_KEY && !process.env.CLERK_PUBLISHABLE_KEY) {
  process.env.CLERK_PUBLISHABLE_KEY = CLERK_PUBLISHABLE_KEY;
}

const AGORA_APP_ID =
  cleanEnv(process.env.NEXT_PUBLIC_AGORA_APP_ID) ||
  cleanEnv(process.env.VITE_AGORA_APP_ID);

const AGORA_APP_CERTIFICATE = cleanEnv(process.env.AGORA_APP_CERTIFICATE);

const COMETCHAT_APP_ID =
  cleanEnv(process.env.NEXT_PUBLIC_COMETCHAT_APP_ID) ||
  cleanEnv(process.env.VITE_COMETCHAT_APP_ID);

const COMETCHAT_REGION =
  (
    cleanEnv(process.env.NEXT_PUBLIC_COMETCHAT_REGION) ||
    cleanEnv(process.env.VITE_COMETCHAT_REGION)
  ).toLowerCase();

const COMETCHAT_REST_API_KEY = cleanEnv(process.env.COMETCHAT_REST_API_KEY);

const clerkConfigured = Boolean(CLERK_PUBLISHABLE_KEY && CLERK_SECRET_KEY);
const agoraConfigured = Boolean(AGORA_APP_ID && AGORA_APP_CERTIFICATE);
const cometChatConfigured = Boolean(
  COMETCHAT_APP_ID && COMETCHAT_REGION && COMETCHAT_REST_API_KEY
);

const EPHEMERAL_COOKIE_SECRET =
  cleanEnv(process.env.CLERK_SECRET_KEY) ||
  cleanEnv(process.env.AGORA_APP_CERTIFICATE) ||
  crypto.randomBytes(32).toString('hex');

const SAFETY_HMAC_SECRET =
  cleanEnv(process.env.SAFETY_TOKEN_SECRET) ||
  crypto
    .createHmac('sha256', EPHEMERAL_COOKIE_SECRET)
    .update('quietline-safety-plane-v1')
    .digest('hex');

const EVIDENCE_AES_KEY = crypto
  .createHash('sha256')
  .update(
    cleanEnv(process.env.EVIDENCE_CAPSULE_SECRET) ||
      `${SAFETY_HMAC_SECRET}:evidence-capsule-aes-256`
  )
  .digest();

const GUEST_COOKIE_NAME = 'quietline_guest';
const SAFETY_COOKIE_NAME = 'quietline_safety';
const AGORA_NAME_REGEX = /^[a-zA-Z0-9 !#$%&()+\-:;<=.>?@[\]^_{}|~,]{1,64}$/;

type ReportReason = 'sexual_harassment' | 'threat' | 'hate' | 'scam' | 'self_harm';
type RateAction = 'session_create' | 'token_op' | 'invite_create' | 'room_join' | 'report_submit';

interface SafetyRecord {
  safetyHash: string;
  createdAt: number;
  expiresAt: number;
  abuseScore: number;
  banUntil: number | null;
  banReason: string | null;
  windows: Record<RateAction, number[]>;
}

interface SafetyReportRecord {
  reportId: string;
  reason: ReportReason;
  mode: 'metadata' | 'capsule';
  safetyTokenPrefix: string;
  timeWindow: string;
  outcome: 'blocked' | 'rate-limited' | 'escalated' | 'logged';
  createdAt: number;
  expiresAt: number;
}

interface EncryptedEvidenceCapsule {
  capsuleId: string;
  reportId: string;
  ciphertext: string;
  iv: string;
  authTag: string;
  messageCount: number;
  createdAt: number;
  expiresAt: number;
}

const safetyRecords = new Map<string, SafetyRecord>();
const reportRecords = new Map<string, SafetyReportRecord>();
const evidenceCapsules = new Map<string, EncryptedEvidenceCapsule>();

const transparencyCounters = {
  rateLimitsTriggered: 0,
  temporaryBansIssued: 0,
  totalMetadataReports: 0,
  totalEncryptedCapsules: 0,
  lastPurgeAt: Date.now(),
};

const RATE_LIMITS: Record<RateAction, { max: number; windowMs: number; label: string }> = {
  session_create: { max: 12, windowMs: 10 * 60 * 1000, label: 'new guest sessions' },
  token_op: { max: 45, windowMs: 10 * 60 * 1000, label: 'channel token requests' },
  invite_create: { max: 12, windowMs: 10 * 60 * 1000, label: 'private invite links' },
  room_join: { max: 15, windowMs: 10 * 60 * 1000, label: 'room or mood joins' },
  report_submit: { max: 10, windowMs: 10 * 60 * 1000, label: 'safety reports' },
};

function sanitizeAlias(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, 24);
}

function sanitizeAgoraId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[^a-zA-Z0-9_\-:]/g, '').slice(0, 60);
}

function parseCookies(req: Request): Map<string, string> {
  const result = new Map<string, string>();
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return result;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result.set(key, decodeURIComponent(val));
      } catch {
        result.set(key, val);
      }
    }
  }
  return result;
}

function isRequestHttps(req: Request): boolean {
  return (
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.VERCEL)
  );
}

function appendCookieHeader(
  res: Response,
  req: Request,
  name: string,
  value: string,
  maxAgeSeconds: number
): void {
  const isHttps = isRequestHttps(req);
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  const existing = res.getHeader('Set-Cookie');
  const nextCookie = parts.join('; ');
  if (!existing) {
    res.setHeader('Set-Cookie', [nextCookie]);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, nextCookie]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), nextCookie]);
  }
}

function clearCookieHeader(res: Response, req: Request, name: string): void {
  appendCookieHeader(res, req, name, '', 0);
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
  const rawCookie = parseCookies(req).get(GUEST_COOKIE_NAME);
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

function signSafetyCookie(safetyHash: string, exp: number): string {
  const nonce = crypto.randomBytes(8).toString('hex');
  const payload = `${safetyHash}.${exp}.${nonce}`;
  const sig = crypto
    .createHmac('sha256', SAFETY_HMAC_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function getOrIssueSafetyRecord(req: Request, res: Response): SafetyRecord {
  const now = Date.now();
  const raw = parseCookies(req).get(SAFETY_COOKIE_NAME);

  if (raw) {
    const parts = raw.split('.');
    if (parts.length === 4) {
      const [safetyHash, expStr, nonce, sig] = parts;
      const exp = Number(expStr);
      if (safetyHash && nonce && Number.isFinite(exp) && exp > now) {
        const expectedSig = crypto
          .createHmac('sha256', SAFETY_HMAC_SECRET)
          .update(`${safetyHash}.${expStr}.${nonce}`)
          .digest('base64url');
        const sigBuf = Buffer.from(sig);
        const expectedBuf = Buffer.from(expectedSig);
        if (
          sigBuf.length === expectedBuf.length &&
          crypto.timingSafeEqual(sigBuf, expectedBuf)
        ) {
          let record = safetyRecords.get(safetyHash);
          if (!record) {
            record = {
              safetyHash,
              createdAt: now,
              expiresAt: exp,
              abuseScore: 0,
              banUntil: null,
              banReason: null,
              windows: {
                session_create: [],
                token_op: [],
                invite_create: [],
                room_join: [],
                report_submit: [],
              },
            };
            safetyRecords.set(safetyHash, record);
          }
          const remainingSec = Math.max(60, Math.floor((record.expiresAt - now) / 1000));
          appendCookieHeader(
            res,
            req,
            SAFETY_COOKIE_NAME,
            signSafetyCookie(safetyHash, record.expiresAt),
            remainingSec
          );
          return record;
        }
      }
    }
  }

  const safetyHash = crypto
    .createHmac('sha256', SAFETY_HMAC_SECRET)
    .update(crypto.randomBytes(24))
    .digest('hex')
    .slice(0, 32);
  const expiresAt = now + 72 * 60 * 60 * 1000;
  const record: SafetyRecord = {
    safetyHash,
    createdAt: now,
    expiresAt,
    abuseScore: 0,
    banUntil: null,
    banReason: null,
    windows: {
      session_create: [],
      token_op: [],
      invite_create: [],
      room_join: [],
      report_submit: [],
    },
  };
  safetyRecords.set(safetyHash, record);
  appendCookieHeader(
    res,
    req,
    SAFETY_COOKIE_NAME,
    signSafetyCookie(safetyHash, expiresAt),
    72 * 60 * 60
  );
  return record;
}

function checkRateAndBan(
  record: SafetyRecord,
  action: RateAction
):
  | { allowed: true; remaining: number }
  | {
      allowed: false;
      status: 403 | 429;
      code: 'TEMP_BAN' | 'RATE_LIMITED';
      error: string;
      retryAfterSec: number;
      banUntil?: number;
    } {
  const now = Date.now();
  if (record.banUntil && record.banUntil > now) {
    const retryAfterSec = Math.max(1, Math.ceil((record.banUntil - now) / 1000));
    return {
      allowed: false,
      status: 403,
      code: 'TEMP_BAN',
      error: `This safety window is temporarily restricted (${record.banReason || 'policy cooldown'}). Please wait before starting a new session.`,
      retryAfterSec,
      banUntil: record.banUntil,
    };
  }

  const rule = RATE_LIMITS[action];
  const recent = record.windows[action].filter((ts) => now - ts < rule.windowMs);
  if (recent.length >= rule.max) {
    record.windows[action] = recent;
    record.abuseScore += 1;
    transparencyCounters.rateLimitsTriggered += 1;

    if (record.abuseScore >= 5) {
      record.banUntil = now + 60 * 60 * 1000;
      record.banReason = '1h spam rate cooldown';
      record.expiresAt = Math.max(record.expiresAt, record.banUntil);
      transparencyCounters.temporaryBansIssued += 1;
    }

    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(10, Math.ceil((rule.windowMs - (now - oldest)) / 1000));
    return {
      allowed: false,
      status: 429,
      code: 'RATE_LIMITED',
      error: `Rate limit reached for ${rule.label}. Please wait ${retryAfterSec}s to keep Quietline spam-free.`,
      retryAfterSec,
    };
  }

  recent.push(now);
  record.windows[action] = recent;
  return {
    allowed: true,
    remaining: Math.max(0, rule.max - recent.length),
  };
}

function verifyCsrfOrigin(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'Quietline') {
    return true;
  }
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '')
    .toString()
    .split(',')[0]
    .trim();
  const origin = req.headers.origin;
  if (origin && host) {
    try {
      if (new URL(origin).host === host) return true;
    } catch {
      return false;
    }
  }
  const referer = req.headers.referer;
  if (referer && host) {
    try {
      if (new URL(referer).host === host) return true;
    } catch {
      return false;
    }
  }
  return false;
}

function encryptEvidenceCapsule(
  messages: Array<{ sender: string; text: string; createdAt: number }>
): { ciphertext: string; iv: string; authTag: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', EVIDENCE_AES_KEY, iv);
  const serialized = JSON.stringify({ capturedAt: Date.now(), messages });
  const encrypted = Buffer.concat([cipher.update(serialized, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
  };
}

function getFifteenMinBucket(ts: number): string {
  const bucketMs = 15 * 60 * 1000;
  return new Date(Math.floor(ts / bucketMs) * bucketMs).toISOString();
}

function purgeExpiredSafetyState(): void {
  const now = Date.now();
  for (const [key, rec] of safetyRecords.entries()) {
    if (rec.expiresAt <= now && (!rec.banUntil || rec.banUntil <= now)) {
      safetyRecords.delete(key);
    }
  }
  for (const [id, rep] of reportRecords.entries()) {
    if (rep.expiresAt <= now) {
      reportRecords.delete(id);
    }
  }
  for (const [id, cap] of evidenceCapsules.entries()) {
    if (cap.expiresAt <= now) {
      evidenceCapsules.delete(id);
    }
  }
  transparencyCounters.lastPurgeAt = now;
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

if (clerkConfigured) {
  app.use(clerkMiddleware());
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.get('/api/config', (_req: Request, res: Response) => {
  res.json({
    clerkConfigured,
    clerkPublishableKey: CLERK_PUBLISHABLE_KEY || null,
    agoraConfigured,
    agoraAppId: AGORA_APP_ID || null,
    cometChatConfigured,
    cometChatAppId: COMETCHAT_APP_ID || null,
    cometChatRegion: COMETCHAT_REGION || null,
  });
});

app.get('/api/safety/transparency', (_req: Request, res: Response) => {
  purgeExpiredSafetyState();
  const now = Date.now();
  let activeTemporaryBans = 0;
  for (const rec of safetyRecords.values()) {
    if (rec.banUntil && rec.banUntil > now) {
      activeTemporaryBans += 1;
    }
  }

  res.json({
    generatedAt: now,
    lastPurgeAt: transparencyCounters.lastPurgeAt,
    activeSafetyTokens: safetyRecords.size,
    activeTemporaryBans,
    rateLimitsTriggered: transparencyCounters.rateLimitsTriggered,
    temporaryBansIssued: transparencyCounters.temporaryBansIssued,
    activeMetadataReports: reportRecords.size,
    totalMetadataReports: transparencyCounters.totalMetadataReports,
    activeEncryptedCapsules: evidenceCapsules.size,
    totalEncryptedCapsules: transparencyCounters.totalEncryptedCapsules,
    retentionPolicy: [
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
    ],
  });
});

app.post('/api/safety/rate-check', (req: Request, res: Response) => {
  purgeExpiredSafetyState();
  if (!verifyCsrfOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  const actionRaw = req.body?.action;
  if (actionRaw !== 'invite_create' && actionRaw !== 'room_join') {
    res.status(400).json({ error: 'Unsupported safety rate action.' });
    return;
  }

  const safetyRec = getOrIssueSafetyRecord(req, res);
  const gate = checkRateAndBan(safetyRec, actionRaw);
  if (!gate.allowed) {
    res.status(gate.status).json({
      error: gate.error,
      code: gate.code,
      retryAfterSec: gate.retryAfterSec,
      banUntil: gate.banUntil ?? null,
    });
    return;
  }

  res.json({ allowed: true, remaining: gate.remaining });
});

app.post('/api/safety/report', (req: Request, res: Response) => {
  purgeExpiredSafetyState();
  if (!verifyCsrfOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  const safetyRec = getOrIssueSafetyRecord(req, res);
  const gate = checkRateAndBan(safetyRec, 'report_submit');
  if (!gate.allowed) {
    res.status(gate.status).json({
      error: gate.error,
      code: gate.code,
      retryAfterSec: gate.retryAfterSec,
    });
    return;
  }

  const validReasons: ReportReason[] = [
    'sexual_harassment',
    'threat',
    'hate',
    'scam',
    'self_harm',
  ];
  const reason = req.body?.reason as ReportReason;
  if (!validReasons.includes(reason)) {
    res.status(400).json({ error: 'Please select a valid safety report category.' });
    return;
  }

  const includeEvidence = req.body?.includeEvidence === true;
  const alsoBlocked = req.body?.alsoBlocked === true;
  const now = Date.now();
  const reportId = `rep_${crypto.randomBytes(6).toString('hex')}`;

  const metadataTtlHours =
    reason === 'threat' || reason === 'sexual_harassment'
      ? 72
      : reason === 'hate' || reason === 'scam'
        ? 48
        : 24;
  const expiresAt = now + metadataTtlHours * 60 * 60 * 1000;

  let capsuleCreated = false;
  let capsuleExpiresAt: number | null = null;
  let capsuleMessageCount = 0;

  if (includeEvidence && Array.isArray(req.body?.messages)) {
    const rawMessages: unknown[] = req.body.messages;
    const sanitizedMsgs = rawMessages
      .slice(-10)
      .filter(
        (m: unknown): m is { sender?: unknown; text?: unknown; createdAt?: unknown } =>
          Boolean(m && typeof m === 'object')
      )
      .map((m: { sender?: unknown; text?: unknown; createdAt?: unknown }) => ({
        sender: m.sender === 'me' ? 'reporter' : 'reported_peer',
        text: typeof m.text === 'string' ? m.text.slice(0, 500) : '',
        createdAt:
          typeof m.createdAt === 'number' && Number.isFinite(m.createdAt) ? m.createdAt : now,
      }))
      .filter((m: { sender: string; text: string; createdAt: number }) => m.text.length > 0);

    if (sanitizedMsgs.length > 0) {
      const encrypted = encryptEvidenceCapsule(sanitizedMsgs);
      capsuleExpiresAt = now + 7 * 24 * 60 * 60 * 1000;
      const capsuleId = `cap_${crypto.randomBytes(6).toString('hex')}`;
      evidenceCapsules.set(capsuleId, {
        capsuleId,
        reportId,
        ciphertext: encrypted.ciphertext,
        iv: encrypted.iv,
        authTag: encrypted.authTag,
        messageCount: sanitizedMsgs.length,
        createdAt: now,
        expiresAt: capsuleExpiresAt,
      });
      capsuleCreated = true;
      capsuleMessageCount = sanitizedMsgs.length;
      transparencyCounters.totalEncryptedCapsules += 1;
    }
  }

  const mode: 'metadata' | 'capsule' = capsuleCreated ? 'capsule' : 'metadata';
  const outcome: SafetyReportRecord['outcome'] = alsoBlocked
    ? 'blocked'
    : reason === 'threat' || reason === 'sexual_harassment'
      ? 'escalated'
      : 'logged';

  reportRecords.set(reportId, {
    reportId,
    reason,
    mode,
    safetyTokenPrefix: safetyRec.safetyHash.slice(0, 8),
    timeWindow: getFifteenMinBucket(now),
    outcome,
    createdAt: now,
    expiresAt,
  });
  transparencyCounters.totalMetadataReports += 1;

  res.json({
    ok: true,
    reportId,
    mode,
    outcome,
    metadataExpiresAt: expiresAt,
    capsuleCreated,
    capsuleExpiresAt,
    capsuleMessageCount,
  });
});

app.post('/api/auth/guest', async (req: Request, res: Response) => {
  purgeExpiredSafetyState();
  if (!verifyCsrfOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  if (req.body?.isAdultConfirmed !== true) {
    res.status(400).json({ error: 'You must confirm that you are 18+ to enter Quietline.' });
    return;
  }

  const safetyRec = getOrIssueSafetyRecord(req, res);
  const gate = checkRateAndBan(safetyRec, 'session_create');
  if (!gate.allowed) {
    res.status(gate.status).json({
      error: gate.error,
      code: gate.code,
      retryAfterSec: gate.retryAfterSec,
      banUntil: gate.banUntil ?? null,
    });
    return;
  }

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
      appendCookieHeader(res, req, GUEST_COOKIE_NAME, cookieToken, 24 * 60 * 60);

      res.json({
        mode: 'clerk',
        ticket: signInToken.token,
        userId: createdUser.id,
        alias,
      });
      return;
    } catch (err) {
      console.warn(
        '[auth/guest] Clerk guest user creation fell back to local session:',
        err instanceof Error ? err.message : 'unknown'
      );
    }
  }

  const cookieToken = signGuestSession(localGuestId);
  appendCookieHeader(res, req, GUEST_COOKIE_NAME, cookieToken, 24 * 60 * 60);

  res.json({
    mode: 'local',
    userId: localGuestId,
    alias,
  });
});

app.post('/api/auth/wipe', async (req: Request, res: Response) => {
  if (!verifyCsrfOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  const cookieUid = verifyGuestCookie(req);
  clearCookieHeader(res, req, GUEST_COOKIE_NAME);

  let activeUid = cookieUid;
  if (clerkConfigured) {
    try {
      const auth = getAuth(req);
      if (auth.userId) {
        activeUid = auth.userId;
        const user = await clerkClient.users.getUser(auth.userId);
        if (user.unsafeMetadata?.ephemeral === true) {
          await clerkClient.users.deleteUser(auth.userId);
        }
      }
    } catch {
      // Ignore cleanup errors
    }
  }

  const requestedUid = sanitizeAgoraId(req.body?.uid || req.body?.sessionId).replace(/[^a-zA-Z0-9_\-]/g, '');
  const cometUid = (activeUid || requestedUid).replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 60);
  if (cometChatConfigured && cometUid) {
    try {
      await fetch(
        `https://${COMETCHAT_APP_ID}.api-${COMETCHAT_REGION}.cometchat.io/v3/users/${encodeURIComponent(cometUid)}`,
        {
          method: 'DELETE',
          headers: {
            apiKey: COMETCHAT_REST_API_KEY,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({ permanent: true }),
        }
      );
    } catch {
      // Ignore CometChat user deletion cleanup errors
    }
  }

  res.json({ ok: true });
});

app.post('/api/cometchat/auth', async (req: Request, res: Response) => {
  purgeExpiredSafetyState();
  if (!verifyCsrfOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  const safetyRec = getOrIssueSafetyRecord(req, res);
  const gate = checkRateAndBan(safetyRec, 'token_op');
  if (!gate.allowed) {
    res.status(gate.status).json({
      error: gate.error,
      code: gate.code,
      retryAfterSec: gate.retryAfterSec,
    });
    return;
  }

  let verifiedUid: string | null = null;
  if (clerkConfigured) {
    try {
      const auth = getAuth(req);
      if (auth.userId) {
        verifiedUid = auth.userId;
      }
    } catch {
      // Fallback to guest cookie or body sessionId
    }
  }
  if (!verifiedUid) {
    verifiedUid = verifyGuestCookie(req);
  }

  const rawUid = verifiedUid || req.body?.sessionId || req.body?.uid;
  const uid =
    typeof rawUid === 'string'
      ? rawUid.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 60)
      : '';
  const alias = sanitizeAlias(req.body?.alias) || `Anon-${uid.slice(-4) || '000'}`;

  if (!uid) {
    res.status(400).json({ error: 'Valid uid or sessionId is required.' });
    return;
  }

  if (!cometChatConfigured) {
    res.json({
      configured: false,
      appId: null,
      region: null,
      uid,
      authToken: null,
    });
    return;
  }

  const baseUrl = `https://${COMETCHAT_APP_ID}.api-${COMETCHAT_REGION}.cometchat.io/v3`;
  const headers = {
    apiKey: COMETCHAT_REST_API_KEY,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  try {
    const createRes = await fetch(`${baseUrl}/users`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        uid,
        name: alias,
        metadata: { ephemeral: true, createdAt: Date.now() },
      }),
    });

    if (!createRes.ok) {
      await fetch(`${baseUrl}/users/${encodeURIComponent(uid)}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ name: alias }),
      }).catch(() => {});
    }

    const tokenRes = await fetch(`${baseUrl}/users/${encodeURIComponent(uid)}/auth_tokens`, {
      method: 'POST',
      headers,
      body: JSON.stringify({}),
    });

    if (!tokenRes.ok) {
      res.json({
        configured: false,
        appId: null,
        region: null,
        uid,
        authToken: null,
      });
      return;
    }

    const tokenJson = (await tokenRes.json()) as { data?: { authToken?: string } };
    const authToken = tokenJson.data?.authToken || null;

    res.json({
      configured: Boolean(authToken),
      appId: COMETCHAT_APP_ID,
      region: COMETCHAT_REGION,
      uid,
      authToken,
    });
  } catch {
    res.json({
      configured: false,
      appId: null,
      region: null,
      uid,
      authToken: null,
    });
  }
});

app.post('/api/agora/token', async (req: Request, res: Response) => {
  purgeExpiredSafetyState();
  if (!verifyCsrfOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  const safetyRec = getOrIssueSafetyRecord(req, res);
  const gate = checkRateAndBan(safetyRec, 'token_op');
  if (!gate.allowed) {
    res.status(gate.status).json({
      error: gate.error,
      code: gate.code,
      retryAfterSec: gate.retryAfterSec,
    });
    return;
  }

  let verifiedUid: string | null = null;
  if (clerkConfigured) {
    try {
      const auth = getAuth(req);
      if (auth.userId) {
        verifiedUid = auth.userId;
      }
    } catch {
      // Fallback to signed guest cookie or body sessionId below
    }
  }
  if (!verifiedUid) {
    verifiedUid = verifyGuestCookie(req);
  }

  const channelName = typeof req.body?.channelName === 'string' ? req.body.channelName.trim() : '';
  const requestedSessionId = sanitizeAgoraId(req.body?.sessionId);
  const requestedUid = sanitizeAgoraId(req.body?.uid);

  if (!channelName || !AGORA_NAME_REGEX.test(channelName)) {
    res.status(400).json({ error: 'Invalid channelName format.' });
    return;
  }

  const uid = sanitizeAgoraId(verifiedUid) || requestedSessionId || requestedUid;
  if (!uid || !AGORA_NAME_REGEX.test(uid)) {
    res.status(400).json({ error: 'Valid sessionId or uid is required.' });
    return;
  }

  const role = req.body?.role === 'subscriber' ? 'subscriber' : 'publisher';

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

export default app;
