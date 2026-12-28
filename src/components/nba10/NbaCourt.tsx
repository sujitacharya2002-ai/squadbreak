import React from 'react';

const LINE = '#FFF9EE';
const PAINT = '#DD8447';
const PLANKS = 14;
/** Middle of each seat across the bench, where the subs' cards are */
const SEATS = [14, 32.5, 51, 69.5, 88];

/** Half a wooden court with its basket at the top, and the bench below. The floor stretches to fill its parent; the circles stay round. */
export const NbaCourt: React.FC = () => (
  <div className="nba-court" aria-hidden="true">
    <div className="nba-court-floor">
      <svg width="100%" height="100%" viewBox={`0 0 ${PLANKS} 1`} preserveAspectRatio="none">
        <rect width={PLANKS} height="1" fill="#FCB955" />
        {Array.from({ length: PLANKS / 2 }, (_, i) => (
          <rect key={i} x={i * 2} width="1" height="1" fill="#F3A548" />
        ))}
      </svg>
      <svg width="100%" height="100%" viewBox="0 0 280 200" preserveAspectRatio="xMidYMin meet">
        <path d="M108 0H172V88H108Z" fill={PAINT} />
        <circle cx="140" cy="88" r="32" fill={PAINT} />
        <g fill="none" stroke={LINE} strokeWidth="2.4">
          <path d="M108 0V88H172V0" />
          <circle cx="140" cy="88" r="32" />
          <path d="M6 0V44A142 142 0 0 0 274 44V0" />
          <path d="M122 12H158" strokeWidth="3.4" />
          <circle cx="140" cy="19" r="6" />
        </g>
      </svg>
      <svg width="100%" height="100%" viewBox="0 0 280 200" preserveAspectRatio="xMidYMax meet">
        <circle cx="140" cy="200" r="32" fill={PAINT} stroke={LINE} strokeWidth="2.4" />
      </svg>
      <span className="nba-court-label is-starters">Starting 5</span>
    </div>
    <div className="nba-court-bench">
      {SEATS.map((left) => (
        <i key={left} className="nba-court-seat" style={{ left: `${left}%` }} />
      ))}
      <span className="nba-court-label is-subs">Subs</span>
    </div>
  </div>
);
