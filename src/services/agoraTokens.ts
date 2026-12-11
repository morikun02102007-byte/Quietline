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
  const safeUid = uid.replace(/[^a-zA-Z0-9_\-:]/g, '').slice(0, 60) || 'anon_fallback';

  try {
    const res = await fetch('/api/agora/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Quietline',
      },
      body: JSON.stringify({
        channelName: safeChannel,
        uid: safeUid,
        sessionId: safeUid,
        role,
      }),
    });

    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.status === 403 || res.status === 429) {
        throw new Error(errBody.error || `Agora token rate-limited (${res.status})`);
      }
      console.warn(
        `[Quietline Agora] /api/agora/token returned ${res.status}; running in local preview mode.`
      );
      return {
        configured: false,
        appId: null,
        uid: safeUid,
        channelName: safeChannel,
        rtmToken: null,
        rtcToken: null,
      };
    }

    return (await res.json()) as AgoraTokenResponse;
  } catch (err) {
    if (err instanceof Error && err.message.includes('rate-limited')) {
      throw err;
    }
    console.warn(
      '[Quietline Agora] Token endpoint unavailable; running in local preview mode.',
      err instanceof Error ? err.message : ''
    );
    return {
      configured: false,
      appId: null,
      uid: safeUid,
      channelName: safeChannel,
      rtmToken: null,
      rtcToken: null,
    };
  }
}

export function sanitizeChannelId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-:]/g, '-').replace(/-+/g, '-').slice(0, 58);
  return cleaned || `ql-${Date.now().toString(36)}`;
}
