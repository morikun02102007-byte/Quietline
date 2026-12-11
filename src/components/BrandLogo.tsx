import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md';
  pulse?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'sm', pulse = false }) => {
  const textSize = size === 'md' ? 'text-[19px]' : 'text-[16px]';
  const dotSize = size === 'md' ? 'w-2 h-2' : 'w-1.5 h-1.5';

  return (
    <span className="inline-flex items-baseline gap-1 select-none">
      <span
        className={`font-logo ${textSize} font-bold uppercase tracking-[-0.075em] leading-none text-[var(--ql-text)] whitespace-nowrap`}
      >
        QUIETLINE
      </span>
      <span
        aria-hidden="true"
        style={{ backgroundImage: 'var(--ql-accent-gradient)', boxShadow: 'var(--ql-accent-glow)' }}
        className={`${dotSize} rounded-full ${pulse ? 'animate-pulse' : ''}`}
      />
    </span>
  );
};
