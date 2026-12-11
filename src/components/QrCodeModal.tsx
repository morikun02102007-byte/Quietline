import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, QrCode, X } from 'lucide-react';

interface QrCodeModalProps {
  isOpen: boolean;
  title: string;
  subtitle: string;
  value: string;
  copyLabel?: string;
  onClose: () => void;
}

export const QrCodeModal: React.FC<QrCodeModalProps> = ({
  isOpen,
  title,
  subtitle,
  value,
  copyLabel = 'Copy Link',
  onClose,
}) => {
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen || !value) return;
    let active = true;
    QRCode.toString(value, {
      type: 'svg',
      margin: 2,
      width: 220,
      color: {
        dark: '#0A0A0F',
        light: '#FFFFFF',
      },
    })
      .then((svg) => {
        if (active) setSvgMarkup(svg);
      })
      .catch(() => {
        if (active) setSvgMarkup('');
      });

    return () => {
      active = false;
    };
  }, [isOpen, value]);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-3xl border-none outline-none bg-[var(--ql-elevated)] p-6 space-y-5 text-[var(--ql-text)] shadow-[var(--ql-shadow)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 text-[var(--ql-accent)]"
              style={{ background: 'var(--ql-accent-soft)' }}
            >
              <QrCode className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold">{title}</h2>
              <p className="text-xs text-[var(--ql-muted)]">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR modal"
            className="w-10 h-10 rounded-full border-none outline-none hover:bg-[var(--ql-surface)] text-[var(--ql-muted)] hover:text-[var(--ql-text)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-center">
          <div className="p-4 rounded-3xl bg-white shadow-inner">
            {svgMarkup ? (
              <div
                className="w-[200px] h-[200px] [&>svg]:w-full [&>svg]:h-full"
                dangerouslySetInnerHTML={{ __html: svgMarkup }}
              />
            ) : (
              <div className="w-[200px] h-[200px] flex items-center justify-center text-xs text-slate-500">
                Generating QR...
              </div>
            )}
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-[var(--ql-surface)] text-center">
          <p className="text-[11px] font-mono-tabular text-[var(--ql-muted)] break-all line-clamp-2">
            {value}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] px-4 rounded-full border-none outline-none bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-xs font-medium text-[var(--ql-text)] cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleCopy}
            style={{ backgroundImage: 'var(--ql-accent-gradient)', boxShadow: 'var(--ql-accent-glow)' }}
            className="flex-1 min-h-[44px] px-4 rounded-full border-none outline-none hover:brightness-110 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : copyLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
