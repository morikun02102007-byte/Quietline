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
      : call.status === 'preview'
      ? call.isMuted
        ? 'Mic muted · Preview Voice'
        : 'Preview Voice (Set Agora keys for live P2P)'
      : call.isMuted
      ? 'Mic muted · Agora RTC Audio'
      : call.remoteConnected
      ? 'Live Agora Voice · Peer connected'
      : 'Live Agora Voice · Waiting for peer';

  return (
    <div className="w-full px-4 pt-2 shrink-0 z-20">
      <div className="max-w-3xl mx-auto px-4 py-2.5 rounded-full bg-[#121216] text-[#FFFFFF] flex items-center justify-between gap-3 shadow-[0_12px_36px_rgba(0,0,0,0.85)]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-1 h-4 shrink-0" aria-hidden="true">
            {[0.55, 0.95, 0.65, 1, 0.5].map((h, i) => (
              <span
                key={i}
                className={`w-0.5 rounded-full bg-gradient-to-t from-purple-600 via-fuchsia-500 to-pink-500 transition-all duration-200 ${
                  call.isMuted ? 'h-1 opacity-35' : 'animate-pulse'
                }`}
                style={
                  call.isMuted
                    ? undefined
                    : {
                        height: `${Math.round(h * 14)}px`,
                        animationDelay: `${i * 110}ms`,
                      }
                }
              />
            ))}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold truncate">{call.peerAlias}</span>
              <span className="text-xs font-mono-tabular text-[#EC4899] shrink-0">
                {formatDuration(elapsed)}
              </span>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-[#8E8E93]">
              <ShieldCheck className="w-3 h-3 text-[#D946EF] shrink-0" />
              <span className="truncate">{statusLabel}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={call.isMuted ? 'Unmute microphone' : 'Mute microphone'}
            className={`w-9 h-9 rounded-full border-none outline-none flex items-center justify-center transition-all cursor-pointer ${
              call.isMuted
                ? 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white'
                : 'bg-[#1A1A22] hover:bg-[#23232E] text-[#FFFFFF]'
            }`}
          >
            {call.isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleSpeaker}
            aria-label={call.isSpeaker ? 'Turn speaker boost off' : 'Turn speaker boost on'}
            className={`w-9 h-9 rounded-full border-none outline-none flex items-center justify-center transition-all cursor-pointer ${
              call.isSpeaker
                ? 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white'
                : 'bg-[#1A1A22] hover:bg-[#23232E] text-[#FFFFFF]'
            }`}
          >
            {call.isSpeaker ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onEndCall}
            aria-label="End voice call"
            className="h-9 px-3.5 rounded-full border-none outline-none bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 hover:brightness-110 text-white flex items-center justify-center gap-1.5 text-xs font-semibold transition-all cursor-pointer shadow-[0_0_18px_rgba(236,72,153,0.35)]"
          >
            <PhoneOff className="w-3.5 h-3.5" />
            <span>End</span>
          </button>
        </div>
      </div>
    </div>
  );
};
