import React, { useId } from 'react';
import type { CricketPowerCardId } from '../data/cricketConfig';

const INK = '#1A0D02';

const Bat: React.FC<{ transform: string }> = ({ transform }) => (
  <g transform={transform} stroke={INK} strokeWidth="4" strokeLinejoin="round">
    <rect x="-7" y="-92" width="14" height="52" rx="6" fill="#26324A" />
    <path d="M -20 -40 Q 0 -54 20 -40 V 66 Q 20 82 0 82 Q -20 82 -20 66 Z" fill="#F0C27B" />
    <path d="M 0 -34 V 72" stroke="#A8691F" strokeWidth="5" />
  </g>
);

const Ball: React.FC<{ x: number; y: number; r: number }> = ({ x, y, r }) => (
  <g transform={`translate(${x} ${y}) scale(${r / 21})`}>
    <circle r="21" fill="#D3122E" stroke="#fff" strokeWidth="2.6" />
    <path d="M -7 -19 Q 3 0 -7 19 M 1 -20 Q 11 0 1 20" fill="none" stroke="#fff" strokeWidth="2.4" strokeDasharray="3.6 2.6" />
    <ellipse cx="-9" cy="-10" rx="4" ry="6" fill="#fff" opacity="0.4" transform="rotate(40 -9 -10)" />
  </g>
);

const Fan: React.FC<{ x: number; y: number; scale: number; fill: string }> = ({ x, y, scale, fill }) => (
  <g transform={`translate(${x} ${y}) scale(${scale})`} fill={fill} stroke={INK} strokeWidth="4" strokeLinejoin="round">
    <path d="M -38 62 V 34 Q -38 4 0 4 Q 38 4 38 34 V 62 Z" />
    <circle cy="-20" r="21" fill="#F6C99A" />
    <path d="M -23 -22 Q -22 -45 0 -45 Q 22 -45 23 -22 L 34 -19 Q 34 -13 23 -14 H -23 Z" />
  </g>
);

const number: React.CSSProperties = { fontFamily: 'var(--font-display)', fontWeight: 900 };

/** One bold picture per power card, drawn around the middle of the card's art window. */
const ART: Record<CricketPowerCardId, React.ReactNode> = {
  COUNTRYMAN: (
    <>
      <path d="M -62 -92 V 84" stroke="#E8EEF9" strokeWidth="8" strokeLinecap="round" />
      <path d="M -58 -88 Q -20 -108 18 -88 T 86 -88 V -12 Q 52 8 18 -12 T -58 -12 Z" fill="#fff" stroke={INK} strokeWidth="4" />
      <path d="M -58 -88 Q -20 -108 18 -88 T 86 -88 V -62 Q 52 -42 18 -62 T -58 -62 Z" fill="#38BDF8" />
      <path d="M -58 -37 Q -20 -57 18 -37 T 86 -37 V -12 Q 52 8 18 -12 T -58 -12 Z" fill="#2563EB" />
      <Fan x={-58} y={48} scale={0.85} fill="#38BDF8" />
      <Fan x={60} y={48} scale={0.85} fill="#38BDF8" />
      <Fan x={0} y={38} scale={1.08} fill="#2563EB" />
    </>
  ),
  FRANCHISE: (
    <>
      <path d="M 0 -96 L 74 -72 V 0 Q 74 58 0 96 Q -74 58 -74 0 V -72 Z" fill="#2563EB" stroke="#E0F2FE" strokeWidth="8" strokeLinejoin="round" />
      <path d="M 0 -80 L 60 -60 V 0 Q 60 46 0 78 Z" fill="#38BDF8" opacity="0.55" />
      <Bat transform="translate(-8 4) rotate(38) scale(0.78)" />
      <Bat transform="translate(8 4) rotate(-38) scale(0.78)" />
      <Ball x={0} y={-46} r={20} />
    </>
  ),
  GOLD_DUCK: (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
      <path
        d="M -88 14 Q -96 -20 -66 -12 Q -34 2 -10 -14 Q -22 -34 -14 -58 Q -2 -90 32 -88 Q 68 -84 66 -48 Q 66 -30 54 -18 Q 82 0 80 32 Q 76 78 10 80 Q -78 82 -88 14 Z"
        fill="#FFC928"
      />
      <path d="M 62 -62 Q 98 -62 98 -48 Q 92 -34 60 -38 Z" fill="#F97316" />
      <path d="M -40 22 Q -10 4 30 16 Q 26 56 -10 54 Q -34 50 -40 22 Z" fill="#E59A07" />
      <circle cx="36" cy="-60" r="7" fill={INK} />
      <path d="M -4 -66 Q 6 -82 28 -80" fill="none" stroke="#FFF6CF" strokeWidth="7" strokeLinecap="round" />
    </g>
  ),
  ELITEMAN: (
    <g stroke="#2A0A4F" strokeWidth="5" strokeLinejoin="round">
      <path d="M -52 -70 H 52 L 92 -22 L 0 88 L -92 -22 Z" fill="#A855F7" />
      <path d="M -52 -70 L -34 -22 H -92 Z M 52 -70 L 34 -22 H 92 Z" fill="#D8B4FE" />
      <path d="M -52 -70 H 52 L 34 -22 H -34 Z" fill="#F5E8FF" />
      <path d="M -34 -22 H 34 L 0 88 Z" fill="#C084FC" />
    </g>
  ),
  CENTURY: (
    <>
      <Bat transform="translate(2 -12) rotate(32) scale(1.2)" />
      <text y="62" textAnchor="middle" fill="#FFF3C4" stroke={INK} strokeWidth="16" paintOrder="stroke" strokeLinejoin="round" style={{ ...number, fontSize: 104, letterSpacing: '-0.04em' }}>
        100
      </text>
    </>
  ),
  HAT_TRICK: (
    <>
      <Ball x={0} y={-46} r={44} />
      <Ball x={-50} y={40} r={44} />
      <Ball x={50} y={40} r={44} />
    </>
  ),
  ALL_ROUND_ATTACK: (
    <>
      <path d="M -84 22 A 86 86 0 0 1 48 -72 M 84 -22 A 86 86 0 0 1 -48 72" fill="none" stroke="#D1FAE5" strokeWidth="11" strokeLinecap="round" />
      <path d="M 36 -98 L 74 -58 L 26 -44 Z M -36 98 L -74 58 L -26 44 Z" fill="#D1FAE5" />
      <Bat transform="translate(-16 2) rotate(34) scale(0.86)" />
      <Ball x={32} y={28} r={31} />
    </>
  ),
  WORLD_XI: (
    <>
      <circle r="86" fill="#0E7FB8" stroke="#ECFEFF" strokeWidth="8" />
      <g fill="none" stroke="#A5F3FC" strokeWidth="5" opacity="0.85">
        <path d="M -86 0 H 86 M 0 -86 V 86 M -72 -46 Q 0 -22 72 -46 M -72 46 Q 0 22 72 46" />
        <ellipse rx="42" ry="86" />
      </g>
      <text y="30" textAnchor="middle" fill="#fff" stroke="#052B40" strokeWidth="16" paintOrder="stroke" strokeLinejoin="round" style={{ ...number, fontSize: 88 }}>
        XI
      </text>
    </>
  ),
  STUMPING: (
    <g stroke={INK} strokeWidth="4" strokeLinejoin="round">
      <g fill="#F5D79A">
        <rect x="-8" y="-36" width="16" height="126" rx="5" />
        <rect x="-50" y="-36" width="16" height="126" rx="5" transform="rotate(-9 -42 90)" />
        <rect x="34" y="-36" width="16" height="126" rx="5" transform="rotate(9 42 90)" />
      </g>
      <g fill="#FF5A36">
        <rect x="-62" y="-80" width="48" height="13" rx="6" transform="rotate(-28 -38 -74)" />
        <rect x="16" y="-90" width="48" height="13" rx="6" transform="rotate(24 40 -84)" />
      </g>
      <path d="M 0 -58 V -88 M -24 -52 L -40 -58 M 24 -52 L 42 -58" stroke="#FFF7C2" strokeWidth="7" strokeLinecap="round" />
    </g>
  ),
};

interface CricketPowerArtProps {
  id: CricketPowerCardId;
  /** Background, centre to corner. */
  colors: [string, string, string];
  className?: string;
}

/** The picture on a cricket power card. */
export const CricketPowerArt: React.FC<CricketPowerArtProps> = ({ id, colors, className }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 230 266" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={className}>
      <radialGradient id={`cpa-${uid}`} cx="50%" cy="50%" r="72%">
        <stop offset="0" stopColor={colors[0]} />
        <stop offset="0.6" stopColor={colors[1]} />
        <stop offset="1" stopColor={colors[2]} />
      </radialGradient>
      <rect width="230" height="266" fill={`url(#cpa-${uid})`} />
      <g fill="#fff" opacity="0.12">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
          <path key={angle} d="M 115 136 L 92 -60 H 138 Z" transform={`rotate(${angle} 115 136)`} />
        ))}
      </g>
      {/* A match writes the progress across the top, so the picture sits a little low */}
      <g transform="translate(115 150)">{ART[id]}</g>
    </svg>
  );
};
