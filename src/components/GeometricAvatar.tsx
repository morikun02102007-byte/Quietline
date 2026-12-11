import React from 'react';

interface GeometricAvatarProps {
  seed: string;
  size?: number;
  className?: string;
}

const PALETTES = [
  ['#9333EA', '#EC4899', '#3B0764'],
  ['#C026D3', '#F43F5E', '#4A044E'],
  ['#7C3AED', '#D946EF', '#2E1065'],
  ['#A855F7', '#EC4899', '#1E1B4B'],
  ['#DB2777', '#9333EA', '#500724'],
  ['#6366F1', '#D946EF', '#1E1B4B'],
];

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export const GeometricAvatar: React.FC<GeometricAvatarProps> = ({
  seed,
  size = 40,
  className = '',
}) => {
  const hash = hashSeed(seed || 'quietline');
  const palette = PALETTES[hash % PALETTES.length];
  const [c1, c2, cBg] = palette;
  const variant = hash % 4;
  const cx1 = 14 + (hash % 14);
  const cy1 = 14 + ((hash >> 3) % 14);
  const rot = (hash % 8) * 45;
  const gradId = `ga-${hash}-${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={`rounded-full shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="20" fill={cBg} />
      {variant === 0 && (
        <>
          <circle cx={cx1} cy={cy1} r="14" fill={`url(#${gradId})`} opacity="0.9" />
          <polygon points="20,6 34,30 6,30" fill="#FFFFFF" fillOpacity="0.16" transform={`rotate(${rot} 20 20)`} />
          <circle cx="20" cy="20" r="5" fill="#FFFFFF" fillOpacity="0.88" />
        </>
      )}
      {variant === 1 && (
        <>
          <rect
            x="8"
            y="8"
            width="24"
            height="24"
            rx="6"
            fill={`url(#${gradId})`}
            transform={`rotate(${rot} 20 20)`}
          />
          <circle cx="20" cy="20" r="7" fill={cBg} />
          <circle cx="20" cy="20" r="3.5" fill="#FFFFFF" fillOpacity="0.9" />
        </>
      )}
      {variant === 2 && (
        <>
          <circle cx="13" cy="20" r="11" fill={c1} fillOpacity="0.85" />
          <circle cx="27" cy="20" r="11" fill={c2} fillOpacity="0.85" />
          <circle cx="20" cy="20" r="4" fill="#FFFFFF" fillOpacity="0.9" />
        </>
      )}
      {variant === 3 && (
        <>
          <polygon
            points="20,4 35,20 20,36 5,20"
            fill={`url(#${gradId})`}
            transform={`rotate(${rot / 2} 20 20)`}
          />
          <circle cx="20" cy="20" r="6" fill="#FFFFFF" fillOpacity="0.22" />
          <circle cx="20" cy="20" r="2.8" fill="#FFFFFF" fillOpacity="0.92" />
        </>
      )}
    </svg>
  );
};
