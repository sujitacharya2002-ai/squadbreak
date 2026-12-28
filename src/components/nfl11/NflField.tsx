import React from 'react';

const LINE = '#F4FFF6';
const BANDS = 10;
/** Yard numbers down each side, from one end zone to the other */
const NUMBERS = [20, 40, 40, 20];

/** Football field with an end zone at the top and the bottom. The grass stretches to fill its parent. */
export const NflField: React.FC = () => (
  <div className="nfl-field" aria-hidden="true">
    <div className="nfl-field-end nfl-field-end--top" />
    <div className="nfl-field-grass">
      <svg width="100%" height="100%" viewBox={`0 0 1 ${BANDS}`} preserveAspectRatio="none">
        <rect width="1" height={BANDS} fill="#2F9149" />
        {Array.from({ length: BANDS / 2 }, (_, i) => (
          <rect key={i} y={i * 2} width="1" height="1" fill="#29803F" />
        ))}
      </svg>
      {Array.from({ length: BANDS - 1 }, (_, i) => (
        <i key={i} className="nfl-field-yard" style={{ top: `${((i + 1) * 100) / BANDS}%` }} />
      ))}
      {[35.5, 64.5].map((x) => (
        <svg key={x} className="nfl-field-hash" style={{ left: `${x}%` }} viewBox="0 0 1 50" preserveAspectRatio="none">
          {Array.from({ length: 50 }, (_, i) => (
            <rect key={i} y={i} width="1" height="0.16" fill={LINE} />
          ))}
        </svg>
      ))}
      {NUMBERS.map((yards, i) => (
        <React.Fragment key={i}>
          {(['left', 'right'] as const).map((side) => (
            <b key={side} className={`nfl-field-number is-${side}`} style={{ top: `${20 + i * 20}%` }}>
              {String(yards).split('').join(' ')}
            </b>
          ))}
        </React.Fragment>
      ))}
    </div>
    <div className="nfl-field-end nfl-field-end--bottom" />
  </div>
);
