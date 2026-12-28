import React from 'react';

const LINE = '#FFF9EE';
const PAINT = '#DD8447';
const PLANKS = 14;

/** One basket's end, 280 wide and 200 deep, drawn from the baseline down. */
const CourtEnd: React.FC = () => (
  <>
    <path d="M108 0H172L186 104H94Z" fill={PAINT} />
    <circle cx="140" cy="104" r="34" fill={PAINT} />
    <g fill="none" stroke={LINE} strokeWidth="2.6">
      <path d="M108 0L94 104H186L172 0" />
      <circle cx="140" cy="104" r="34" />
      <path d="M22 0V52A118 118 0 0 0 258 52V0" />
      <path d="M122 13H158" strokeWidth="3.4" />
      <circle cx="140" cy="20" r="6" />
    </g>
  </>
);

/** Wooden court with a basket at the top and the bottom. The floor stretches to fill its parent; the circles stay round. */
export const NbaCourt: React.FC = () => (
  <div className="nba-court" aria-hidden="true">
    <div className="nba-court-floor">
      <svg width="100%" height="100%" viewBox={`0 0 ${PLANKS} 1`} preserveAspectRatio="none">
        <rect width={PLANKS} height="1" fill="#FCB955" />
        {Array.from({ length: PLANKS / 2 }, (_, i) => (
          <rect key={i} x={i * 2} width="1" height="1" fill="#F3A548" />
        ))}
      </svg>
      <svg width="100%" height="100%" viewBox="0 0 280 440" preserveAspectRatio="xMidYMid meet">
        <circle cx="140" cy="220" r="40" fill={PAINT} stroke={LINE} strokeWidth="2.6" />
      </svg>
      <i className="nba-court-half" />
      <svg width="100%" height="100%" viewBox="0 0 280 440" preserveAspectRatio="xMidYMin meet">
        <CourtEnd />
      </svg>
      <svg width="100%" height="100%" viewBox="0 0 280 440" preserveAspectRatio="xMidYMax meet">
        <g transform="translate(0 440) scale(1 -1)">
          <CourtEnd />
        </g>
      </svg>
    </div>
  </div>
);
