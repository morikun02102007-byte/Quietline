import type { CrisisDetectionResult } from '../types/chat';

// Strictly on-device classifier (Crisis Plane):
// Never transmits chat plaintext to any server, AI model, or log.
// Never auto-bans or auto-dispatches emergency services.
const SELF_HARM_PATTERNS: RegExp[] = [
  /\b(kill myself|end my life|want to die|wanna die|suicide|suicidal|not worth living|better off dead|hurt myself|cut myself|overdose|jump off)\b/i,
  /(tự tử|muốn chết|kết thúc cuộc đời|tự làm hại|không muốn sống nữa|chết quách cho xong|nhảy lầu|uống thuốc ngủ)/i,
];

const SCAM_LINK_PATTERNS: RegExp[] = [
  /\b(seed phrase|recovery phrase|private key|send crypto|usdt|telegram @|whatsapp me|cashapp|venmo|bank transfer|otp code|verification code)\b/i,
  /(chuyển khoản|mã otp|ví crypto|cho vay nhanh|việc nhẹ lương cao|nhấn vào link nhận thưởng)/i,
  /https?:\/\/\S+/i,
];

const PII_PATTERNS: RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
  /(?:\+?\d[\s-.]?){8,13}\d/,
  /\b(@[a-z0-9_]{3,24})\b/i,
];

export function analyzeMessageSafety(text: string): CrisisDetectionResult {
  const normalized = text.trim();
  if (!normalized) {
    return { crisisRisk: false, scamHint: null, piiHint: null };
  }

  const crisisRisk = SELF_HARM_PATTERNS.some((pattern) => pattern.test(normalized));

  let scamHint: string | null = null;
  if (SCAM_LINK_PATTERNS.some((pattern) => pattern.test(normalized))) {
    scamHint =
      'Caution: External links, money requests, or off-platform handles may carry scam or doxxing risk.';
  }

  let piiHint: string | null = null;
  if (PII_PATTERNS.some((pattern) => pattern.test(normalized))) {
    piiHint =
      'Reminder: Avoid sharing phone numbers, emails, or personal handles so your session stays private.';
  }

  return {
    crisisRisk,
    scamHint,
    piiHint,
  };
}
