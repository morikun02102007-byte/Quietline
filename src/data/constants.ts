import type { DisappearTimer, MoodRoomOption } from '../types/chat';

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

export function generateSafetyHash(): string {
  const hex = '0123456789ABCDEF';
  const part = (n: number) =>
    Array.from({ length: n }, () => hex[Math.floor(Math.random() * hex.length)]).join('');
  return `SH-${part(4)}·${part(4)}`;
}

export function generateSafetyBlocks(): string[] {
  return Array.from({ length: 12 }, () => String(Math.floor(10000 + Math.random() * 89999)));
}

export const MOOD_ROOMS: MoodRoomOption[] = [
  {
    tag: '#JustTalk',
    title: 'Everyday Conversation',
    description: 'Unscripted 1-on-1 chats with real people taking a break from feeds.',
  },
  {
    tag: '#Vent',
    title: 'Honest Listening',
    description: 'Get something off your chest with a real human listener. Temporary by default.',
  },
  {
    tag: '#NightOwl',
    title: 'Late-Night Quiet',
    description: 'For people awake past midnight looking for calm, low-key company.',
  },
  {
    tag: '#QuietCompany',
    title: 'Parallel Co-Working',
    description: 'Quiet company with another human studying, reading, or resting.',
  },
];
