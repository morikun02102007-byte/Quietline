import React, { useEffect, useState } from 'react';
import { Mic, MicOff, PhoneOff, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import type { VoiceCallState } from '../types/chat';

interface VoiceCallBarProps {
  call: VoiceCallState;
  onToggleMute: () => void;
  onToggleSpeaker: () => void;
  onEndCall: () => void;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const VoiceCallBar: React.FC<VoiceCallBarProps> = ({
  call,
  onToggleMute,
  onToggleSpeaker,
  onEndCall,
}) => {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!call.active) {
      setElapsed(0);
      return;
    }
    setElapsed(Math.max(0, Math.floor((Date.now() - call.startedAt) / 1000)));
    const id = window.setInterval(() => {
      setElapsed(Math.max(0, Math.floor((Date.now() - call.startedAt) / 1000)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [call.active, call.startedAt]);

  if (!call.active) return null;

  const statusLabel =
    call.status === 'connecting'
      ? 'Connecting anonymous voice...'
      : call.status === 'unavailable'
      ? call.isMuted
        ? 'Mic muted · Voice relay unconfigured'
        : 'Voice relay unavailable (check Agora config)'
      : call.isMuted
      ? 'Mic muted · Agora RTC Audio'
      : call.remoteConnected
      ? 'Live Agora Voice · Peer connected'
      : 'Live Agora Voice · Waiting for peer';

  return (
    <div className="w-full px-4 pt-2 shrink-0 z-20">
      <div className="max-w-3xl mx-auto px-4 py-2.5 rounded-full bg-[var(--ql-card)] text-[var(--ql-text)] flex items-center justify-between gap-3 shadow-[var(--ql-shadow)]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-1 h-4 shrink-0" aria-hidden="true">
            {[0.55, 0.95, 0.65, 1, 0.5].map((h, i) => (
              <span
                key={i}
                style={{
                  backgroundImage: 'var(--ql-accent-gradient)',
                  ...(call.isMuted
                    ? {}
                    : {
                        height: `${Math.round(h * 14)}px`,
                        animationDelay: `${i * 110}ms`,
                      }),
                }}
                className={`w-0.5 rounded-full transition-all duration-200 ${
                  call.isMuted ? 'h-1 opacity-35' : 'animate-pulse'
                }`}
              />
            ))}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold truncate">{call.peerAlias}</span>
              <span className="text-xs font-mono-tabular text-[var(--ql-accent)] shrink-0">
                {formatDuration(elapsed)}
              </span>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-[var(--ql-muted)]">
              <ShieldCheck className="w-3 h-3 text-[var(--ql-accent-secondary)] shrink-0" />
              <span className="truncate">{statusLabel}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={call.isMuted ? 'Unmute microphone' : 'Mute microphone'}
            style={call.isMuted ? { backgroundImage: 'var(--ql-accent-gradient)' } : undefined}
            className={`w-9 h-9 rounded-full border-none outline-none flex items-center justify-center transition-all cursor-pointer ${
              call.isMuted
                ? 'text-white'
                : 'bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-[var(--ql-text)]'
            }`}
          >
            {call.isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleSpeaker}
            aria-label={call.isSpeaker ? 'Turn speaker boost off' : 'Turn speaker boost on'}
            style={call.isSpeaker ? { backgroundImage: 'var(--ql-accent-gradient)' } : undefined}
            className={`w-9 h-9 rounded-full border-none outline-none flex items-center justify-center transition-all cursor-pointer ${
              call.isSpeaker
                ? 'text-white'
                : 'bg-[var(--ql-surface)] hover:bg-[var(--ql-surface-hover)] text-[var(--ql-text)]'
            }`}
          >
            {call.isSpeaker ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onEndCall}
            aria-label="End voice call"
            style={{
              backgroundImage: 'var(--ql-accent-gradient)',
              boxShadow: 'var(--ql-accent-glow)',
            }}
            className="h-9 px-3.5 rounded-full border-none outline-none hover:brightness-110 text-white flex items-center justify-center gap-1.5 text-xs font-semibold transition-all cursor-pointer"
          >
            <PhoneOff className="w-3.5 h-3.5" />
            <span>End</span>
          </button>
        </div>
      </div>
    </div>
  );
};
