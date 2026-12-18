import React, { useId } from 'react';
import { Lock } from 'lucide-react';

/**
 * Crisp white or metallic sports whistle SVG for the Final Whistle button.
 */
export const WhistleIcon: React.FC<{
  className?: string;
  tone?: 'white' | 'dark' | 'gold';
}> = ({ className = 'w-8 h-8 shrink-0', tone = 'white' }) => {
  const uid = useId().replace(/:/g, '');
  const bodyId = `sb-whistle-body-${uid}`;
  const isDark = tone === 'dark';
  const isWhite = tone === 'white';
  return (
    <svg viewBox="0 0 64 48" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={bodyId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={isDark ? '#334155' : isWhite ? '#FFFFFF' : '#FFF7C2'} />
          <stop offset="55%" stopColor={isDark ? '#1E293B' : isWhite ? '#F1F5F9' : '#F4BF2A'} />
          <stop offset="100%" stopColor={isDark ? '#0F172A' : isWhite ? '#CBD5E1' : '#BA7A08'} />
        </linearGradient>
      </defs>
      <circle
        cx="14"
        cy="24"
        r="7"
        stroke={isDark ? '#0F172A' : '#FFFFFF'}
        strokeWidth="3.5"
        fill="none"
      />
      <path
        d="M 19 20 C 21 11 30 7 39 10 L 58 17 C 60 18 60 22 57 24 L 44 27 C 43 36 35 42 26 40 C 19 38 16 30 19 20 Z"
        fill={`url(#${bodyId})`}
        stroke={isDark ? '#020617' : isWhite ? '#991B1B' : '#784804'}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M 33 13 L 40 16 L 37 21 L 30 18 Z"
        fill={isDark ? '#F5C531' : isWhite ? '#DC2626' : '#5E3803'}
      />
      <circle
        cx="29"
        cy="28"
        r="4.8"
        fill={isDark ? '#64748B' : isWhite ? '#FFFFFF' : '#FFF8D6'}
        opacity="0.45"
      />
    </svg>
  );
};

/**
 * Clean 3-player silhouette graphic with subtle padlock overlay shown in the
 * locked Hot Teammates card until 5+ Gold+ cards reveal the Hot Player.
 */
export const LockedTeammatesGraphic: React.FC = () => (
  <div className="relative flex items-end justify-center gap-1 pt-1 pb-0.5 select-none" aria-hidden="true">
    <svg viewBox="0 0 180 68" className="w-[156px] h-[58px]" fill="none">
      {/* Left Player Silhouette */}
      <g opacity="0.45">
        <circle cx="42" cy="20" r="10" fill="#60A5FA" />
        <path d="M 18 64 C 18 44 28 34 42 34 C 56 34 66 44 66 64 Z" fill="#60A5FA" />
      </g>
      {/* Right Player Silhouette */}
      <g opacity="0.45">
        <circle cx="138" cy="20" r="10" fill="#60A5FA" />
        <path d="M 114 64 C 114 44 124 34 138 34 C 152 34 162 44 162 64 Z" fill="#60A5FA" />
      </g>
      {/* Center Highlighted Silhouette */}
      <g opacity="0.72">
        <circle cx="90" cy="17" r="12" fill="#93C5FD" />
        <path d="M 60 66 C 60 42 73 32 90 32 C 107 32 120 42 120 66 Z" fill="#93C5FD" />
      </g>
    </svg>
    <span className="absolute bottom-2 inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#061A4A]/90 border border-[#60A5FA]/50 text-sky-200 shadow-md">
      <Lock className="w-3.5 h-3.5" />
    </span>
  </div>
);
