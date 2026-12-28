import React from 'react';

/** Stripes of five yards from one goal line to the other */
const STRIPES = 20;
/** Yard numbers down each side */
const NUMBERS = [10, 20, 30, 40, 50, 40, 30, 20, 10];

const GoalPost = () => (
  <svg className="nfl-field-post" viewBox="0 0 72 18" preserveAspectRatio="none">
    <path d="M36 18V12M3 1V12H69V1" fill="none" stroke="currentColor" strokeWidth="3" vectorEffect="non-scaling-stroke" />
  </svg>
);

/** One yard marks: along both sidelines, and in two columns between them */
const YardMarks = ({ place }: { place: 'left' | 'right' | 'hash-left' | 'hash-right' }) => (
  <svg className={`nfl-field-marks is-${place}`} viewBox="0 0 1 100" preserveAspectRatio="none">
    {Array.from({ length: 100 }, (_, yard) => (
      <rect key={yard} y={yard - 0.15} width="1" height="0.3" fill="currentColor" />
    ))}
  </svg>
);

/** Football field seen from above, with a goalpost behind each end zone. Fills its parent. */
export const NflField: React.FC = () => (
  <div className="nfl-field" aria-hidden="true">
    <div className="nfl-field-end">
      <GoalPost />
      <span>Touchdown</span>
    </div>
    <div className="nfl-field-grass">
      <svg className="nfl-field-stripes" viewBox={`0 0 1 ${STRIPES}`} preserveAspectRatio="none">
        {Array.from({ length: STRIPES / 2 }, (_, i) => (
          <rect key={i} y={i * 2} width="1" height="1" fill="currentColor" />
        ))}
      </svg>
      {NUMBERS.map((yards, i) => (
        <React.Fragment key={i}>
          <i className="nfl-field-yard" style={{ top: `${(i + 1) * 10}%` }} />
          {(['left', 'right'] as const).map((side) => (
            <b key={side} className={`nfl-field-number is-${side}`} style={{ top: `${(i + 1) * 10}%` }}>
              {yards}
            </b>
          ))}
        </React.Fragment>
      ))}
      <YardMarks place="left" />
      <YardMarks place="right" />
      <YardMarks place="hash-left" />
      <YardMarks place="hash-right" />
    </div>
    <div className="nfl-field-end nfl-field-end--bottom">
      <GoalPost />
      <span>Touchdown</span>
    </div>
  </div>
);
