import React, { useState } from 'react';
import {
  ExternalLink,
  HeartHandshake,
  PhoneCall,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

export type CrisisModalMode = 'danger' | 'grounding';

interface CountryResource {
  code: string;
  label: string;
  emergencyNumber: string;
  hotlineName: string;
  hotlineNumber: string;
  hotlineNote: string;
  chatUrl: string;
  chatLabel: string;
}

const COUNTRY_RESOURCES: CountryResource[] = [
  {
    code: 'US',
    label: 'United States',
    emergencyNumber: '911',
    hotlineName: '988 Suicide & Crisis Lifeline',
    hotlineNumber: '988',
    hotlineNote: 'Free, confidential 24/7 call or text',
    chatUrl: 'https://988lifeline.org/chat/',
    chatLabel: '988 Online Chat',
  },
  {
    code: 'VN',
    label: 'Vietnam',
    emergencyNumber: '115',
    hotlineName: 'National Emergency / Mental Support',
    hotlineNumber: '1900 1267',
    hotlineNote: 'Medical emergency 115 · Care support 1900 1267 (111 for youth)',
    chatUrl: 'https://findahelpline.com/countries/vn',
    chatLabel: 'Vietnam Helplines',
  },
  {
    code: 'UK',
    label: 'United Kingdom',
    emergencyNumber: '999',
    hotlineName: 'NHS 111 / Samaritans',
    hotlineNumber: '116 123',
    hotlineNote: 'Call 116 123 (Samaritans) or NHS 111 (mental health option)',
    chatUrl: 'https://www.samaritans.org/how-we-can-help/contact-samaritan/',
    chatLabel: 'Samaritans Support',
  },
  {
    code: 'CA',
    label: 'Canada',
    emergencyNumber: '911',
    hotlineName: '988 Suicide Crisis Helpline',
    hotlineNumber: '988',
    hotlineNote: 'Free 24/7 bilingual call or text',
    chatUrl: 'https://988.ca/',
    chatLabel: '988 Canada Info',
  },
  {
    code: 'AU',
    label: 'Australia',
    emergencyNumber: '000',
    hotlineName: 'Lifeline Australia',
    hotlineNumber: '13 11 14',
    hotlineNote: '24/7 crisis support and suicide prevention',
    chatUrl: 'https://www.lifeline.org.au/crisis-chat/',
    chatLabel: 'Lifeline Crisis Chat',
  },
  {
    code: 'INTL',
    label: 'International / Other',
    emergencyNumber: '112',
    hotlineName: 'Find A Helpline Global Directory',
    hotlineNumber: '112',
    hotlineNote: 'Verified local crisis centers across 130+ countries',
    chatUrl: 'https://findahelpline.com/',
    chatLabel: 'findahelpline.com',
  },
];

interface CrisisFlowModalProps {
  isOpen: boolean;
  mode: CrisisModalMode;
  onClose: () => void;
  onSwitchMode: (mode: CrisisModalMode) => void;
}

export const CrisisFlowModal: React.FC<CrisisFlowModalProps> = ({
  isOpen,
  mode,
  onClose,
  onSwitchMode,
}) => {
  const [countryCode, setCountryCode] = useState<string>('US');

  if (!isOpen) return null;

  const resource =
    COUNTRY_RESOURCES.find((c) => c.code === countryCode) ?? COUNTRY_RESOURCES[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-3xl border-none outline-none bg-[#0E0E12] p-6 space-y-5 text-[#FFFFFF] max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-r from-purple-600/25 via-fuchsia-600/25 to-pink-500/25 text-[#EC4899] flex items-center justify-center shrink-0">
              {mode === 'grounding' ? (
                <Sparkles className="w-4 h-4" />
              ) : (
                <HeartHandshake className="w-4 h-4" />
              )}
            </div>
            <div>
              <h2 className="text-base font-semibold">
                {mode === 'grounding'
                  ? 'Take a Slow Breath — Private Grounding'
                  : 'Immediate Human Support & Crisis Resources'}
              </h2>
              <p className="text-xs text-[#8E8E93]">
                Opt-in Crisis Plane · Nothing here is logged or sent to servers
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close crisis modal"
            className="w-9 h-9 rounded-full border-none outline-none hover:bg-[#14141A] text-[#8E8E93] hover:text-[#FFFFFF] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {mode === 'grounding' ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[#14141A] space-y-2.5 text-xs text-[#8E8E93] leading-relaxed">
              <p className="text-sm font-medium text-[#FFFFFF]">
                Glad you are safe right now. Try a 60-second reset:
              </p>
              <p>1. Inhale slowly through your nose for 4 seconds.</p>
              <p>2. Hold gently for 4 seconds.</p>
              <p>3. Exhale slowly for 6 seconds. Notice five quiet things around you.</p>
              <p className="pt-1 text-[#FFFFFF]">
                If tonight still feels heavy, consider texting or calling someone you trust in real life.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onSwitchMode('danger')}
                className="min-h-[40px] px-4 rounded-full border-none outline-none bg-[#14141A] hover:bg-[#1C1C24] text-xs font-medium text-[#EC4899] cursor-pointer"
              >
                Show Crisis Hotlines
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-5 rounded-full border-none outline-none bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white text-xs font-semibold cursor-pointer"
              >
                Return to Quietline
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Optional Country Selector */}
            <div className="space-y-2">
              <label className="text-xs text-[#8E8E93]">
                Optional Country / Region (stored locally only)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {COUNTRY_RESOURCES.map((item) => {
                  const active = item.code === countryCode;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => setCountryCode(item.code)}
                      className={`min-h-[36px] px-3 rounded-full border-none outline-none text-xs font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white'
                          : 'bg-[#14141A] text-[#8E8E93] hover:text-[#FFFFFF]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Direct Call & Chat Links */}
            <div className="p-4 rounded-2xl bg-[#14141A] space-y-3">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#FFFFFF]">{resource.hotlineName}</p>
                <p className="text-xs text-[#8E8E93]">{resource.hotlineNote}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={`tel:${resource.hotlineNumber.replace(/\s+/g, '')}`}
                  className="min-h-[40px] px-4 rounded-full bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>Call {resource.hotlineNumber}</span>
                </a>

                <a
                  href={`tel:${resource.emergencyNumber}`}
                  className="min-h-[40px] px-4 rounded-full bg-[#1B1218] hover:bg-[#271622] text-[#EC4899] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Emergency {resource.emergencyNumber}</span>
                </a>

                <a
                  href={resource.chatUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-4 rounded-full bg-[#1C1C24] hover:bg-[#252530] text-[#FFFFFF] text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <span>{resource.chatLabel}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {/* Trusted Person Prompt */}
            <div className="p-3.5 rounded-2xl bg-[#14141A] flex items-start gap-2.5 text-xs text-[#8E8E93] leading-relaxed">
              <Users className="w-4 h-4 text-[#D946EF] shrink-0 mt-0.5" />
              <span>
                You do not have to carry this alone. Consider reaching out to a trusted friend, family member, or someone physically nearby.
              </span>
            </div>

            {/* Mandatory Honest Limitation Disclosure */}
            <div className="p-3.5 rounded-2xl bg-[#0A0A0D] text-[11px] text-[#8E8E93] leading-relaxed">
              Quietline is not a medical, therapy, or 988 service. Quietline never collects your GPS location and cannot dispatch emergency rescue automatically—please use the direct call or chat links above if you need urgent help.
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
