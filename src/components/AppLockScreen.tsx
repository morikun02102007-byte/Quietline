import React, { useEffect, useState } from 'react';
import { Delete, Flame, Lock } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface AppLockScreenProps {
  onUnlock: (pin: string) => boolean;
  onWipeAndReset: () => void;
}

export const AppLockScreen: React.FC<AppLockScreenProps> = ({
  onUnlock,
  onWipeAndReset,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleDigit = (digit: string) => {
    if (pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    setError(null);
    if (next.length === 4) {
      window.setTimeout(() => {
        const ok = onUnlock(next);
        if (!ok) {
          setError('Incorrect PIN. Try again.');
          setPin('');
        }
      }, 90);
    }
  };

  const handleBackspace = () => {
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

  return (
    <div className="fixed inset-0 z-50 bg-[var(--ql-bg)] text-[var(--ql-text)] flex flex-col items-center justify-between px-6 py-10">
      <div className="pt-2">
        <BrandLogo size="md" />
      </div>

      <div className="w-full max-w-xs space-y-7 text-center">
        <div className="space-y-2.5">
          <div
            className="w-12 h-12 rounded-full mx-auto flex items-center justify-center text-[var(--ql-accent)]"
            style={{ background: 'var(--ql-accent-soft)' }}
          >
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-semibold tracking-tight">Session Locked</h1>
          <p className="text-xs text-[var(--ql-muted)]">
            Enter your 4-digit App Lock PIN to resume
          </p>
        </div>

        {/* 4-dot PIN indicator */}
        <div className="flex items-center justify-center gap-4">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <span
                key={idx}
                style={
                  filled
                    ? { backgroundImage: 'var(--ql-accent-gradient)', boxShadow: 'var(--ql-accent-glow)' }
                    : undefined
                }
                className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${
                  filled ? 'scale-110' : 'bg-[var(--ql-surface)]'
                }`}
              />
            );
          })}
        </div>

        {error && <p className="text-xs text-[var(--ql-accent)] font-medium">{error}</p>}

        {/* Tactile Numeric Keypad */}
        <div className="grid grid-cols-3 gap-3 pt-1">
          {keys.map((k, idx) => {
            if (k === '') {
              return <div key={`empty-${idx}`} />;
            }
            if (k === 'del') {
              return (
                <button
                  key="del"
                  type="button"
                  onClick={handleBackspace}
                  aria-label="Delete digit"
                  className="h-14 rounded-2xl border-none outline-none bg-[var(--ql-card)] hover:bg-[var(--ql-surface-hover)] text-[var(--ql-muted)] hover:text-[var(--ql-text)] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Delete className="w-5 h-5" />
                </button>
              );
            }
            return (
              <button
                key={k}
                type="button"
                onClick={() => handleDigit(k)}
                className="h-14 rounded-2xl border-none outline-none bg-[var(--ql-card)] hover:bg-[var(--ql-surface-hover)] active:scale-95 text-lg font-medium tabular-nums text-[var(--ql-text)] flex items-center justify-center transition-all cursor-pointer"
              >
                {k}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={onWipeAndReset}
        className="min-h-[44px] px-5 rounded-full border-none outline-none bg-[var(--ql-danger-surface)] hover:bg-[var(--ql-danger-hover)] text-xs font-semibold text-red-400 inline-flex items-center gap-2 transition-colors cursor-pointer"
      >
        <Flame className="w-3.5 h-3.5" />
        <span>Forgot PIN? Wipe &amp; Reset Session</span>
      </button>
    </div>
  );
};
