export interface AgoraTokenResponse {
  configured: boolean;
  appId: string | null;
  uid: string;
  channelName?: string;
  rtmToken: string | null;
  rtcToken: string | null;
  expiresIn?: number;
}

export async function fetchAgoraTokens(
  channelName: string,
  uid: string,
  role: 'publisher' | 'subscriber' = 'publisher'
): Promise<AgoraTokenResponse> {
  const safeChannel = channelName.replace(/[^a-zA-Z0-9_\-:]/g, '').slice(0, 60) || 'ql-lobby';
  const res = await fetch('/api/agora/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'Quietline',
    },
    body: JSON.stringify({
      channelName: safeChannel,
      uid,
      role,
    }),
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `Failed to fetch Agora token (${res.status})`);
  }

  return (await res.json()) as AgoraTokenResponse;
}

export function sanitizeChannelId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-:]/g, '-').replace(/-+/g, '-').slice(0, 58);
  return cleaned || `ql-${Date.now().toString(36)}`;
}
