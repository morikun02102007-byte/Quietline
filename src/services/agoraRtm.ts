import AgoraRTM, { type RTMClient, type RTMEvents } from 'agora-rtm-sdk';
import type { Attachment, DisappearTimer, MoodTag } from '../types/chat';
import { fetchAgoraTokens, sanitizeChannelId } from './agoraTokens';

export type RtmWirePayload =
  | {
      type: 'chat';
      messageId: string;
      senderAlias: string;
      text: string;
      timer: DisappearTimer;
      attachment?: Attachment;
      sentAt: number;
    }
  | {
      type: 'typing';
      senderAlias: string;
      isTyping: boolean;
    }
  | {
      type: 'reaction';
      messageId: string;
      emoji: string;
      delta: 1 | -1;
    }
  | {
      type: 'timer';
      senderAlias: string;
      timer: DisappearTimer;
    }
  | {
      type: 'wipe';
      senderAlias: string;
    }
  | {
      type: 'mood_seek';
      senderId: string;
      senderAlias: string;
      mood: MoodTag;
    }
  | {
      type: 'mood_pair';
      targetUid: string;
      channelId: string;
      peerAlias: string;
      mood: MoodTag;
    };

export interface RtmPresenceSummary {
  channelName: string;
  onlineCount: number;
  memberAliases: string[];
  occupantIds: string[];
}

export interface RtmListeners {
  onMessage: (channelName: string, publisher: string, payload: RtmWirePayload) => void;
  onPresenceChange: (summary: RtmPresenceSummary) => void;
  onConnectionChange?: (connected: boolean) => void;
}

class AgoraRtmService {
  private client: RTMClient | null = null;
  private currentUid: string | null = null;
  private currentAlias: string = 'Anon';
  private isLoggedIn = false;
  private subscribedChannels = new Set<string>();
  private listeners: RtmListeners | null = null;
  private channelAliases = new Map<string, Map<string, string>>();
  private loginPromise: Promise<boolean> | null = null;

  public setListeners(listeners: RtmListeners | null): void {
    this.listeners = listeners;
  }

  public get connected(): boolean {
    return this.isLoggedIn && this.client !== null;
  }

  public async connect(uid: string, alias: string): Promise<boolean> {
    this.currentAlias = alias;
    if (this.isLoggedIn && this.currentUid === uid && this.client) {
      return true;
    }
    if (this.loginPromise) {
      return this.loginPromise;
    }

    this.loginPromise = (async () => {
      try {
        const tokenResp = await fetchAgoraTokens('ql-session-init', uid, 'publisher');
        if (!tokenResp.configured || !tokenResp.appId || !tokenResp.rtmToken) {
          return false;
        }

        if (this.client) {
          await this.disconnect();
        }

        const rtm = new AgoraRTM.RTM(tokenResp.appId, tokenResp.uid, {
          presenceTimeout: 30,
          logUpload: false,
          logLevel: 'error',
        });

        rtm.addEventListener('message', this.handleMessageEvent);
        rtm.addEventListener('presence', this.handlePresenceEvent);
        rtm.addEventListener('linkState', this.handleLinkStateEvent);
        rtm.addEventListener('tokenPrivilegeWillExpire', this.handleTokenWillExpire);

        await rtm.login({ token: tokenResp.rtmToken });

        this.client = rtm;
        this.currentUid = tokenResp.uid;
        this.isLoggedIn = true;
        this.listeners?.onConnectionChange?.(true);
        return true;
      } catch (err) {
        console.warn('[AgoraRTM] Falling back to local mode:', err instanceof Error ? err.message : err);
        this.client = null;
        this.isLoggedIn = false;
        this.listeners?.onConnectionChange?.(false);
        return false;
      } finally {
        this.loginPromise = null;
      }
    })();

    return this.loginPromise;
  }

  public async disconnect(): Promise<void> {
    const client = this.client;
    this.client = null;
    this.isLoggedIn = false;
    this.currentUid = null;
    this.subscribedChannels.clear();
    this.channelAliases.clear();
    this.listeners?.onConnectionChange?.(false);

    if (client) {
      try {
        client.removeEventListener('message', this.handleMessageEvent);
        client.removeEventListener('presence', this.handlePresenceEvent);
        client.removeEventListener('linkState', this.handleLinkStateEvent);
        client.removeEventListener('tokenPrivilegeWillExpire', this.handleTokenWillExpire);
        await client.logout();
      } catch {
        // Ignore teardown errors
      }
    }
  }

  public async subscribeChannel(channelName: string): Promise<RtmPresenceSummary | null> {
    const safeChannel = sanitizeChannelId(channelName);
    if (!this.client || !this.isLoggedIn) return null;

    if (!this.subscribedChannels.has(safeChannel)) {
      try {
        await this.client.subscribe(safeChannel, {
          withMessage: true,
          withPresence: true,
          withMetadata: false,
          withLock: false,
        });
        this.subscribedChannels.add(safeChannel);
        await this.client.presence
          .setState(safeChannel, 'MESSAGE', { alias: this.currentAlias })
          .catch(() => {});
      } catch (err) {
        console.warn('[AgoraRTM] Subscribe failed:', err);
        return null;
      }
    }

    return this.refreshPresence(safeChannel);
  }

  public async unsubscribeChannel(channelName: string): Promise<void> {
    const safeChannel = sanitizeChannelId(channelName);
    this.subscribedChannels.delete(safeChannel);
    this.channelAliases.delete(safeChannel);
    if (!this.client || !this.isLoggedIn) return;
    try {
      await this.client.unsubscribe(safeChannel);
    } catch {
      // Ignore unsubscribe errors
    }
  }

  public async refreshPresence(channelName: string): Promise<RtmPresenceSummary | null> {
    const safeChannel = sanitizeChannelId(channelName);
    if (!this.client || !this.isLoggedIn) return null;
    try {
      const res = await this.client.presence.whoNow(safeChannel, 'MESSAGE', {
        includedUserId: true,
        includedState: true,
      });
      const aliasMap = new Map<string, string>();
      const occupantIds: string[] = [];

      for (const occ of res.occupants) {
        occupantIds.push(occ.userId);
        const remoteAlias =
          occ.userId === this.currentUid
            ? 'You'
            : occ.states?.alias || `Peer-${occ.userId.slice(-4)}`;
        aliasMap.set(occ.userId, remoteAlias);
      }

      this.channelAliases.set(safeChannel, aliasMap);
      const summary: RtmPresenceSummary = {
        channelName: safeChannel,
        onlineCount: Math.max(1, res.totalOccupancy || occupantIds.length),
        memberAliases: Array.from(aliasMap.values()),
        occupantIds,
      };
      this.listeners?.onPresenceChange(summary);
      return summary;
    } catch {
      return null;
    }
  }

  public async publish(channelName: string, payload: RtmWirePayload): Promise<boolean> {
    const safeChannel = sanitizeChannelId(channelName);
    if (!this.client || !this.isLoggedIn) return false;

    try {
      // Zero cloud history: storeInHistory explicitly false
      let serialized = JSON.stringify(payload);
      if (serialized.length > 28000 && payload.type === 'chat' && payload.attachment) {
        serialized = JSON.stringify({
          ...payload,
          attachment: {
            ...payload.attachment,
            url: '#',
          },
        });
      }
      await this.client.publish(safeChannel, serialized, {
        channelType: 'MESSAGE',
        storeInHistory: false,
      });
      return true;
    } catch (err) {
      console.warn('[AgoraRTM] Publish error:', err);
      return false;
    }
  }

  private handleMessageEvent = (event: RTMEvents.MessageEvent): void => {
    if (event.publisher === this.currentUid) return;
    if (typeof event.message !== 'string') return;
    try {
      const parsed = JSON.parse(event.message) as RtmWirePayload;
      if (parsed && typeof parsed.type === 'string') {
        this.listeners?.onMessage(event.channelName, event.publisher, parsed);
      }
    } catch {
      // Ignore malformed payloads
    }
  };

  private handlePresenceEvent = (event: RTMEvents.PresenceEvent): void => {
    const safeChannel = event.channelName;
    if (!this.subscribedChannels.has(safeChannel)) return;

    const aliasMap = this.channelAliases.get(safeChannel) ?? new Map<string, string>();

    if (event.eventType === 'SNAPSHOT' && event.snapshot) {
      aliasMap.clear();
      for (const item of event.snapshot) {
        const label =
          item.userId === this.currentUid
            ? 'You'
            : item.states?.alias || `Peer-${item.userId.slice(-4)}`;
        aliasMap.set(item.userId, label);
      }
    } else if (event.eventType === 'REMOTE_JOIN') {
      const label =
        event.publisher === this.currentUid
          ? 'You'
          : event.stateChanged?.alias || `Peer-${event.publisher.slice(-4)}`;
      aliasMap.set(event.publisher, label);
    } else if (event.eventType === 'REMOTE_STATE_CHANGED') {
      if (event.publisher !== this.currentUid && event.stateChanged?.alias) {
        aliasMap.set(event.publisher, event.stateChanged.alias);
      }
    } else if (event.eventType === 'REMOTE_LEAVE' || event.eventType === 'REMOTE_TIMEOUT') {
      aliasMap.delete(event.publisher);
    }

    this.channelAliases.set(safeChannel, aliasMap);
    this.listeners?.onPresenceChange({
      channelName: safeChannel,
      onlineCount: Math.max(1, aliasMap.size),
      memberAliases: Array.from(aliasMap.values()),
      occupantIds: Array.from(aliasMap.keys()),
    });
  };

  private handleLinkStateEvent = (event: RTMEvents.LinkStateEvent): void => {
    const connected = event.currentState === 'CONNECTED';
    this.isLoggedIn = connected;
    this.listeners?.onConnectionChange?.(connected);
  };

  private handleTokenWillExpire = async (): Promise<void> => {
    if (!this.client || !this.currentUid) return;
    try {
      const refreshed = await fetchAgoraTokens('ql-renew', this.currentUid, 'publisher');
      if (refreshed.rtmToken) {
        await this.client.renewToken(refreshed.rtmToken);
      }
    } catch {
      // Ignore token refresh errors
    }
  };
}

export const agoraRtmService = new AgoraRtmService();
