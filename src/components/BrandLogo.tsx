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
        className={`font-logo ${textSize} font-bold uppercase tracking-[-0.075em] leading-none text-[#FFFFFF] whitespace-nowrap`}
      >
        QUIETLINE
      </span>
      <span
        aria-hidden="true"
        className={`${dotSize} rounded-full bg-gradient-to-r from-purple-500 via-fuchsia-500 to-pink-500 shadow-[0_0_10px_rgba(236,72,153,0.9)] ${
          pulse ? 'animate-pulse' : ''
        }`}
      />
    </span>
  );
};
