import type { Conversation, DisappearTimer, MoodRoomOption } from '../types/chat';

export const SAMPLE_ATTACHMENTS = [
  {
    id: 'sample-night-walk',
    kind: 'image' as const,
    name: 'midnight-rain-walk.jpg',
    sizeLabel: '420 KB',
    url: '/src/assets/images/ephemeral_night_walk_1796967558377.jpg',
  },
  {
    id: 'sample-desk-coffee',
    kind: 'image' as const,
    name: 'morning-desk.jpg',
    sizeLabel: '385 KB',
    url: '/src/assets/images/ephemeral_desk_coffee_1796967559363.jpg',
  },
];

export const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '🙏'];

export const TIMER_OPTIONS: { value: DisappearTimer; label: string; shortLabel: string }[] = [
  { value: 'off', label: 'Off', shortLabel: 'Off' },
  { value: '30s', label: '30 seconds', shortLabel: '30s' },
  { value: '5m', label: '5 minutes', shortLabel: '5m' },
  { value: '1h', label: '1 hour', shortLabel: '1h' },
  { value: 'on_close', label: 'On close', shortLabel: 'Close' },
];

export function getTimerDurationMs(timer: DisappearTimer): number | null {
  switch (timer) {
    case '30s':
      return 30 * 1000;
    case '5m':
      return 5 * 60 * 1000;
    case '1h':
      return 60 * 60 * 1000;
    case 'off':
    case 'on_close':
    default:
      return null;
  }
}

const ADJECTIVES = ['Cedar', 'Harbor', 'Lumen', 'Moss', 'Alder', 'Rowan', 'Cinder', 'Pebble', 'Kestrel', 'Drift'];

export function generateRandomAlias(): string {
  const word = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const num = Math.floor(100 + Math.random() * 899);
  return `${word}-${num}`;
}

export function generateSessionCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `05${out.toLowerCase()}${Math.floor(1000 + Math.random() * 8999)}`;
}

export function generateSafetyHash(): string {
  const hex = '0123456789ABCDEF';
  const part = (n: number) =>
    Array.from({ length: n }, () => hex[Math.floor(Math.random() * hex.length)]).join('');
  return `SH-${part(4)}·${part(4)}`;
}

export function generateSafetyBlocks(): string[] {
  return Array.from({ length: 12 }, () => String(Math.floor(10000 + Math.random() * 89999)));
}

export function generatePrivateInviteUrl(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const token = Array.from({ length: 22 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  const key = Array.from({ length: 16 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `https://quietline.chat/join/${token}#k=${key}`;
}

export function createInitialConversations(now = Date.now()): Conversation[] {
  return [
    {
      id: 'conv-maren',
      kind: 'direct',
      peerAlias: 'Maren_04',
      avatarSeed: 'maren-04-night',
      safetyHash: 'SH-7F3A·92C1',
      safetyNumbers: [
        '48291', '10483', '77294', '39102',
        '88412', '50918', '21394', '66720',
        '19482', '93014', '44109', '58273',
      ],
      isVerified: true,
      isOnline: true,
      isTyping: false,
      unreadCount: 1,
      timer: '5m',
      sourceLabel: '#NightOwl',
      lastActivityAt: now - 45 * 1000,
      messages: [
        {
          id: 'm1',
          sender: 'system',
          text: 'Direct peer session · Disappearing timer set to 5 minutes',
          createdAt: now - 8 * 60 * 1000,
          expiresAt: null,
          reactions: [],
        },
        {
          id: 'm2',
          sender: 'peer',
          text: 'Still awake? Just got back from walking two blocks to grab ramen before the rain picked up.',
          createdAt: now - 5 * 60 * 1000,
          expiresAt: now + 4 * 60 * 1000,
          reactions: [{ emoji: '🙏', count: 1, reactedByMe: false }],
        },
        {
          id: 'm3',
          sender: 'peer',
          text: 'Street looked weirdly peaceful tonight.',
          createdAt: now - 3 * 60 * 1000,
          expiresAt: now + 4.2 * 60 * 1000,
          attachment: {
            id: 'att-night-walk',
            kind: 'image',
            name: 'midnight-rain-walk.jpg',
            sizeLabel: '420 KB',
            url: '/src/assets/images/ephemeral_night_walk_1796967558377.jpg',
          },
          reactions: [{ emoji: '❤️', count: 1, reactedByMe: true }],
        },
        {
          id: 'm4',
          sender: 'me',
          text: 'That reflection on the asphalt is great. Quiet nights beat crowded weekends every time.',
          createdAt: now - 90 * 1000,
          expiresAt: now + 4.4 * 60 * 1000,
          reactions: [],
        },
        {
          id: 'm5',
          sender: 'peer',
          text: '100%. Honestly nice just talking to an actual person here without feeds or bots anywhere.',
          createdAt: now - 45 * 1000,
          expiresAt: now + 4.6 * 60 * 1000,
          reactions: [],
        },
      ],
      replyScript: [
        'Yeah, I switched the timer to 5m so nothing hangs around. How is your evening going so far?',
        'Makes sense. Feel free to ring the voice button up top if you ever want to talk instead of typing.',
        'Haha fair enough! I am probably turning in after this tea cools down.',
        'Good chatting with you—glad this space feels calm.',
      ],
      replyCursor: 0,
    },
    {
      id: 'conv-group-ramen',
      kind: 'group',
      peerAlias: 'Late Night Builders',
      memberCount: 4,
      onlineCount: 3,
      members: ['Rowan-9', 'Kestrel', 'Toby_hex', 'You'],
      avatarSeed: 'group-late-builders',
      safetyHash: 'SH-8B20·44D9',
      safetyNumbers: [
        '61204', '39481', '82710', '19384',
        '55019', '74820', '28194', '90312',
        '44910', '18273', '65019', '31920',
      ],
      isVerified: true,
      isOnline: true,
      isTyping: false,
      unreadCount: 2,
      timer: '1h',
      sourceLabel: 'Encrypted Group · 4 humans',
      lastActivityAt: now - 2 * 60 * 1000,
      messages: [
        {
          id: 'g1',
          sender: 'system',
          text: 'Encrypted group · 4 human peers · 1 hour disappearing timer',
          createdAt: now - 12 * 60 * 1000,
          expiresAt: null,
          reactions: [],
        },
        {
          id: 'g2',
          sender: 'peer',
          senderLabel: 'Rowan-9',
          text: 'Anyone else finally shutting down the terminal for the night?',
          createdAt: now - 5 * 60 * 1000,
          expiresAt: now + 52 * 60 * 1000,
          reactions: [],
        },
        {
          id: 'g3',
          sender: 'peer',
          senderLabel: 'Kestrel',
          text: 'Just cleared my desk. Coffee first thing tomorrow, zero notifications tonight.',
          createdAt: now - 2 * 60 * 1000,
          expiresAt: now + 55 * 60 * 1000,
          attachment: {
            id: 'att-desk-coffee',
            kind: 'image',
            name: 'morning-desk.jpg',
            sizeLabel: '385 KB',
            url: '/src/assets/images/ephemeral_desk_coffee_1796967559363.jpg',
          },
          reactions: [{ emoji: '👍', count: 2, reactedByMe: false }],
        },
      ],
      replyScript: [
        'Rowan-9: Agreed, keeping things simple and ephemeral makes work feel way lighter.',
        'Kestrel: Same here—catch everyone tomorrow morning!',
        'Toby_hex: Logging off in 10, have a good night folks.',
      ],
      replyCursor: 0,
    },
    {
      id: 'conv-soren',
      kind: 'direct',
      peerAlias: 'Soren.k',
      avatarSeed: 'soren-k-link',
      safetyHash: 'SH-4A19·E08B',
      safetyNumbers: [
        '31094', '88217', '64012', '12984',
        '75310', '49021', '90832', '27419',
        '55104', '83920', '16472', '40911',
      ],
      isVerified: false,
      isOnline: true,
      isTyping: false,
      unreadCount: 0,
      timer: '30s',
      sourceLabel: 'Private Link',
      lastActivityAt: now - 4 * 60 * 1000,
      messages: [
        {
          id: 's1',
          sender: 'system',
          text: 'Joined via one-time Invite Link · 30s disappearing timer',
          createdAt: now - 6 * 60 * 1000,
          expiresAt: null,
          reactions: [],
        },
        {
          id: 's2',
          sender: 'peer',
          text: 'Got your invite link! Setting 30s auto-wipe so we can watch messages vanish live.',
          createdAt: now - 25 * 1000,
          expiresAt: now + 26 * 1000,
          reactions: [{ emoji: '👍', count: 1, reactedByMe: false }],
        },
        {
          id: 's3',
          sender: 'me',
          text: 'Clean, watching the countdown tick down right now.',
          createdAt: now - 12 * 1000,
          expiresAt: now + 28 * 1000,
          reactions: [],
        },
      ],
      replyScript: [
        'That wiped right on schedule. Zero trace left behind once the clock hits zero.',
        'Received loud and clear! Feel free to test an ephemeral image or voice call too.',
      ],
      replyCursor: 0,
    },
    {
      id: 'conv-comm-privacy',
      kind: 'community',
      peerAlias: 'Quiet Web & Local-First',
      memberCount: 28,
      onlineCount: 11,
      members: ['Alder-77', 'Nora.m', 'Linden-23', 'Juniper_8', 'Vesper-12', 'You'],
      avatarSeed: 'community-quiet-web',
      safetyHash: 'SH-9C02·51D4',
      safetyNumbers: [
        '77410', '29384', '11029', '58392',
        '64019', '92014', '38471', '81920',
        '47291', '10394', '65821', '29401',
      ],
      isVerified: true,
      isOnline: true,
      isTyping: false,
      unreadCount: 0,
      timer: 'on_close',
      sourceLabel: 'Community · 28 humans',
      lastActivityAt: now - 14 * 60 * 1000,
      messages: [
        {
          id: 'c1',
          sender: 'system',
          text: 'Open topic community · 28 humans · Messages wipe on close',
          createdAt: now - 22 * 60 * 1000,
          expiresAt: null,
          reactions: [],
        },
        {
          id: 'c2',
          sender: 'peer',
          senderLabel: 'Alder-77',
          text: 'Favorite calm software trend this year: apps removing infinite feeds and noisy dashboards.',
          createdAt: now - 14 * 60 * 1000,
          expiresAt: null,
          reactions: [{ emoji: '❤️', count: 4, reactedByMe: false }],
        },
      ],
      replyScript: [
        'Nora.m: Yes! Less UI chrome makes conversations feel human again.',
        'Linden-23: 100%. No algorithms deciding what you see.',
      ],
      replyCursor: 0,
    },
  ];
}

export const MOOD_ROOMS: MoodRoomOption[] = [
  {
    tag: '#JustTalk',
    title: 'Everyday Conversation',
    description: 'Unscripted 1-on-1 chats with real people taking a break from feeds.',
    onlineHumans: 19,
    samplePeers: [
      {
        alias: 'Linden-23',
        openingLine: 'Hey there—just hopped into #JustTalk while waiting for dinner to finish simmering. How is your day?',
        replies: [
          'Nice! Always good to slow down for a few minutes and talk like normal humans.',
          'What kind of music or books have you been into lately?',
        ],
      },
      {
        alias: 'Nora.m',
        openingLine: 'Hi! Rainy afternoon here so I figured I would chat with someone new for a bit.',
        replies: [
          'There is something relaxing about ephemeral chats with zero profiles attached.',
          'Do you prefer voice calls or quick text threads?',
        ],
      },
    ],
  },
  {
    tag: '#Vent',
    title: 'Honest Listening',
    description: 'Get something off your chest with a real human listener. Zero logs.',
    onlineHumans: 8,
    samplePeers: [
      {
        alias: 'Alder-77',
        openingLine: 'Hey, I am listening. No advice unless you want it—feel free to vent about whatever is on your mind.',
        replies: [
          'That makes complete sense why that felt exhausting. Anyone in your shoes would feel worn down.',
          'Take your time—everything here vanishes as soon as we close the thread.',
        ],
      },
    ],
  },
  {
    tag: '#NightOwl',
    title: 'Late-Night Quiet',
    description: 'For people awake past midnight looking for calm, low-key company.',
    onlineHumans: 24,
    samplePeers: [
      {
        alias: 'Vesper-12',
        openingLine: 'Midnight check-in. Whole neighborhood is asleep—just tea, headphones, and a quiet screen.',
        replies: [
          'Late hours always make conversations a little more honest somehow.',
          'True. No rush on replies either—nice and calm.',
        ],
      },
    ],
  },
  {
    tag: '#QuietCompany',
    title: 'Parallel Co-Working',
    description: 'Quiet company with another human studying, reading, or resting.',
    onlineHumans: 11,
    samplePeers: [
      {
        alias: 'Juniper_8',
        openingLine: 'Doing a quiet 45-minute reading block. What are you up to right now?',
        replies: [
          'Solid plan. Let us check back in once we wrap this session.',
          'Nice and steady—good having quiet company.',
        ],
      },
    ],
  },
];
