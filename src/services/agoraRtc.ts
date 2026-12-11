import type {
  IAgoraRTCClient,
  IMicrophoneAudioTrack,
  IRemoteAudioTrack,
} from 'agora-rtc-sdk-ng';
import { fetchAgoraTokens, sanitizeChannelId } from './agoraTokens';

export interface RtcCallbacks {
  onRemoteUserJoined?: (uid: string) => void;
  onRemoteUserLeft?: (uid: string) => void;
  onError?: (reason: string) => void;
}

class AgoraRtcService {
  private client: IAgoraRTCClient | null = null;
  private localAudioTrack: IMicrophoneAudioTrack | null = null;
  private remoteAudioTracks = new Map<string, IRemoteAudioTrack>();
  private activeChannel: string | null = null;
  private speakerVolume = 65;

  public async joinVoiceCall(
    channelName: string,
    uid: string,
    callbacks?: RtcCallbacks
  ): Promise<'connected' | 'unavailable'> {
    if (typeof window === 'undefined') {
      return 'unavailable';
    }

    await this.leaveVoiceCall();

    const safeChannel = sanitizeChannelId(channelName);
    try {
      const tokenResp = await fetchAgoraTokens(safeChannel, uid, 'publisher');
      if (!tokenResp.configured || !tokenResp.appId || !tokenResp.rtcToken) {
        return 'unavailable';
      }

      const { default: AgoraRTC } = await import('agora-rtc-sdk-ng');
      AgoraRTC.setLogLevel(3); // Error-only logs

      const client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
      this.client = client;
      this.activeChannel = safeChannel;

      client.on('user-published', async (user, mediaType) => {
        if (mediaType !== 'audio') return;
        try {
          await client.subscribe(user, mediaType);
          const audioTrack = user.audioTrack;
          if (audioTrack) {
            audioTrack.setVolume(this.speakerVolume);
            audioTrack.play();
            this.remoteAudioTracks.set(String(user.uid), audioTrack);
            callbacks?.onRemoteUserJoined?.(String(user.uid));
          }
        } catch {
          // Ignore individual remote subscription errors
        }
      });

      client.on('user-unpublished', (user, mediaType) => {
        if (mediaType === 'audio') {
          this.remoteAudioTracks.delete(String(user.uid));
          callbacks?.onRemoteUserLeft?.(String(user.uid));
        }
      });

      client.on('user-left', (user) => {
        this.remoteAudioTracks.delete(String(user.uid));
        callbacks?.onRemoteUserLeft?.(String(user.uid));
      });

      await client.join(tokenResp.appId, safeChannel, tokenResp.rtcToken, tokenResp.uid);

      const micTrack = await AgoraRTC.createMicrophoneAudioTrack();
      this.localAudioTrack = micTrack;
      await client.publish([micTrack]);

      return 'connected';
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Voice call unavailable';
      callbacks?.onError?.(msg);
      await this.leaveVoiceCall();
      return 'unavailable';
    }
  }

  public async setMuted(muted: boolean): Promise<void> {
    if (typeof window === 'undefined' || !this.localAudioTrack) return;
    try {
      await this.localAudioTrack.setEnabled(!muted);
    } catch {
      // Ignore mute errors
    }
  }

  public setSpeaker(enabled: boolean): void {
    if (typeof window === 'undefined') return;
    this.speakerVolume = enabled ? 100 : 60;
    this.remoteAudioTracks.forEach((track) => {
      try {
        track.setVolume(this.speakerVolume);
      } catch {
        // Ignore volume errors
      }
    });
  }

  public async leaveVoiceCall(): Promise<void> {
    const track = this.localAudioTrack;
    const client = this.client;
    this.localAudioTrack = null;
    this.client = null;
    this.activeChannel = null;
    this.remoteAudioTracks.clear();

    if (track) {
      try {
        track.stop();
        track.close();
      } catch {
        // Ignore track cleanup errors
      }
    }

    if (client) {
      try {
        client.removeAllListeners();
        await client.leave();
      } catch {
        // Ignore leave errors
      }
    }
  }

  public get channel(): string | null {
    return this.activeChannel;
  }
}

export const agoraRtcService = new AgoraRtcService();
