import type {
  Message,
  ReportReason,
  SafetyReportReceipt,
  TransparencyReport,
} from '../types/chat';

export const QUIETLINE_CSRF_HEADERS = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'Quietline',
} as const;

export async function checkSafetyRate(
  action: 'invite_create' | 'room_join'
): Promise<{ allowed: true; remaining: number } | { allowed: false; error: string }> {
  try {
    const res = await fetch('/api/safety/rate-check', {
      method: 'POST',
      headers: QUIETLINE_CSRF_HEADERS,
      body: JSON.stringify({ action }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      allowed?: boolean;
      remaining?: number;
      error?: string;
    };
    if (!res.ok) {
      return {
        allowed: false,
        error: data.error || 'Temporary rate limit reached. Please wait a moment.',
      };
    }
    return { allowed: true, remaining: data.remaining ?? 0 };
  } catch {
    return { allowed: true, remaining: 1 };
  }
}

export async function submitSafetyReport(params: {
  reason: ReportReason;
  includeEvidence: boolean;
  alsoBlocked: boolean;
  messages: Message[];
}): Promise<SafetyReportReceipt> {
  const payloadMessages = params.includeEvidence
    ? params.messages
        .filter((m) => m.sender !== 'system' && m.text.trim().length > 0)
        .slice(-10)
        .map((m) => ({
          sender: m.sender,
          text: m.text.slice(0, 500),
          createdAt: m.createdAt,
        }))
    : [];

  const res = await fetch('/api/safety/report', {
    method: 'POST',
    headers: QUIETLINE_CSRF_HEADERS,
    body: JSON.stringify({
      reason: params.reason,
      includeEvidence: params.includeEvidence,
      alsoBlocked: params.alsoBlocked,
      messages: payloadMessages,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<SafetyReportReceipt> & {
    error?: string;
  };
  if (!res.ok || !data.reportId) {
    throw new Error(data.error || 'Could not submit report right now.');
  }

  return data as SafetyReportReceipt;
}

export async function fetchTransparencyReport(): Promise<TransparencyReport | null> {
  try {
    const res = await fetch('/api/safety/transparency');
    if (!res.ok) return null;
    return (await res.json()) as TransparencyReport;
  } catch {
    return null;
  }
}
