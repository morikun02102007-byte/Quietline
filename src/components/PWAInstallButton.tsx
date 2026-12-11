import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="w-full min-h-[38px] px-3 py-2 rounded-xl border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-xs font-medium text-[var(--ql-text)] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5 text-[var(--ql-accent)]" />
        <span>Install App (PWA)</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="w-full min-h-[38px] px-3 py-2 rounded-xl border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-xs font-medium text-[var(--ql-text)] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 text-[var(--ql-accent)]" />
          <span>Install on iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-3xl border-none outline-none bg-[var(--ql-elevated)] p-6 space-y-4 text-[var(--ql-text)]">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold">Install Quietline on iOS</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="w-8 h-8 flex items-center justify-center rounded-full border-none outline-none text-[var(--ql-muted)] hover:text-[var(--ql-text)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-sm text-[var(--ql-muted)] space-y-2 list-decimal list-inside">
                <li>Tap the Share button in Safari&apos;s toolbar.</li>
                <li>Scroll down and tap Add to Home Screen.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                style={{ backgroundImage: 'var(--ql-accent-gradient)' }}
                className="w-full min-h-[42px] rounded-full border-none outline-none text-white text-sm font-medium cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
