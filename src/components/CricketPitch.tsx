import React from 'react';
import {
  CRICKET_BATTING_ORDER,
  CRICKET_LINEUP_SLOTS,
  CRICKET_ROLES,
  type CricketCatalogPlayer,
  type CricketRole,
} from '../data/cricketConfig';
import { CricketTradingCard } from './CricketTradingCard';

const BAT = (
  <g transform="rotate(35)">
    <rect x="-3.2" y="-31" width="6.4" height="22" rx="3" fill="#1F2937" stroke="#fff" strokeWidth="1.6" />
    <path d="M -8 -10 H 8 V 25 Q 8 31 0 31 Q -8 31 -8 25 Z" fill="#E9BE7C" stroke="#4A2B08" strokeWidth="2" />
    <path d="M 0 -4 V 27" stroke="#B27A35" strokeWidth="2" />
  </g>
);

const BALL = (
  <g>
    <circle r="21" fill="#C8102E" stroke="#fff" strokeWidth="2.4" />
    <path d="M -7 -19 Q 3 0 -7 19 M 1 -20 Q 11 0 1 20" fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="3.4 2.6" />
  </g>
);

const GLOVE = (
  <g>
    <path
      d="M -17 28 V 4 L -20 -14 Q -20 -20 -15 -19 L -11 -6 L -10 -25 Q -7 -31 -3 -25 L -2 -7 L 1 -27 Q 5 -32 8 -26 L 7 -6 L 12 -20 Q 17 -23 18 -17 L 15 6 L 14 28 Z"
      fill="#38BDF8"
      stroke="#fff"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path d="M -17 17 H 14" stroke="#fff" strokeWidth="5" />
  </g>
);

const ROLE_ART: Record<CricketRole, React.ReactNode> = {
  BAT,
  WK: GLOVE,
  ALL: (
    <>
      <g transform="translate(-6 0)">{BAT}</g>
      <g transform="translate(17 13) scale(0.62)">{BALL}</g>
    </>
  ),
  BOWL: BALL,
};

export const CricketRoleIcon: React.FC<{ role: CricketRole }> = ({ role }) => (
  <svg viewBox="-34 -34 68 68" aria-hidden="true">
    {ROLE_ART[role]}
  </svg>
);

interface CricketPitchProps {
  /** One entry for each of CRICKET_LINEUP_SLOTS, in batting order. An empty spot shows the role it needs. */
  players: readonly (CricketCatalogPlayer | null)[];
}

/** The cricket ground seen from above, with the XI laid out by batting order. */
export const CricketPitch: React.FC<CricketPitchProps> = ({ players }) => (
  <div className="cric-ground">
    <div aria-hidden="true" className="cric-grass" />
    <div aria-hidden="true" className="cric-boundary" />
    <svg aria-hidden="true" className="cric-strip" viewBox="0 0 90 292" preserveAspectRatio="none">
      <rect width="90" height="292" fill="#E2B48F" />
      <path
        d="M -19 3 H 106 M -19 34 H 106 M 16 -45 V 34 M 71 -45 V 34 M -19 256 H 106 M -19 287 H 106 M 16 256 V 335 M 71 256 V 335"
        fill="none"
        stroke="#fff"
        strokeWidth="1.6"
        vectorEffect="non-scaling-stroke"
      />
    </svg>

    {CRICKET_BATTING_ORDER.map((order) => (
      <section key={order.id} className="cric-order" aria-label={order.label}>
        <h2>
          {order.label} <b>{order.roles.length}</b>
        </h2>
        <ol className="cric-row" data-count={order.roles.length}>
          {CRICKET_LINEUP_SLOTS.filter((slot) => slot.order === order.id).map((slot) => {
            const player = players[slot.number - 1];
            const role = CRICKET_ROLES[slot.role];
            return (
              <li key={slot.number} style={{ '--role': role.accentColor } as React.CSSProperties}>
                <div className="cric-card">
                  {player ? (
                    <>
                      <CricketTradingCard player={player} />
                      <span className="sr-only">
                        {player.name}, {role.label}
                      </span>
                    </>
                  ) : (
                    <div className="cric-empty">
                      <CricketRoleIcon role={slot.role} />
                      <span>{role.label}</span>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    ))}
  </div>
);
