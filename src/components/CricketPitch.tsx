import React, { useRef } from 'react';
import { CRICKET_ROLES, type CricketCatalogPlayer } from '../data/cricketConfig';
import { CRICKET_ROLE_BY_POSITION } from '../data/cricketMatch';
import type { Position } from '../data/gddData';
import { getFormationVisualRows, getRowCounts, useFormationCardSize } from '../hooks/useAdaptiveArena';
import type { FormationSpec } from '../data/gddData';
import { FormationRows } from './ArenaPanels';
import { CricketRoleIcon } from './CricketRoleIcon';
import { CricketTradingCard } from './CricketTradingCard';

/** Three stumps with their bails, seen from the bowler's end. */
const Wicket: React.FC<{ y: number }> = ({ y }) => (
  <g fill="#FBE7B2" stroke="#4A2B08" strokeWidth="1">
    {[-11, 0, 11].map((x) => (
      <rect key={x} x={397.5 + x} y={y} width="5" height="22" rx="1.5" />
    ))}
    <rect x="384" y={y - 3} width="32" height="4" rx="2" />
  </g>
);

/** A rectangular ground with mown grass, the boundary and the cricket pitch down the middle. It stretches to fill its parent. */
export const CricketGround: React.FC = () => (
  <svg className="cric-field" viewBox="0 0 800 620" preserveAspectRatio="none" aria-hidden="true">
    <rect width="800" height="620" fill="#1F6B3D" />
    <g fill="#267A47">
      {[0, 2, 4, 6].map((stripe) => (
        <rect key={stripe} x={stripe * 114.3} width="114.3" height="620" />
      ))}
    </g>
    <g fill="none" stroke="#EAFBF1">
      <rect x="44" y="14" width="742" height="592" rx="10" strokeWidth="2.4" opacity="0.75" />
      <rect x="180" y="96" width="470" height="428" rx="120" strokeWidth="2" strokeDasharray="9 9" opacity="0.5" />
    </g>
    <rect x="350" y="62" width="130" height="496" rx="4" fill="#C9A874" />
    <path d="M372 62V558M394 62V558M438 62V558M458 62V558" stroke="#B08E58" strokeWidth="5" opacity="0.35" />
    <path d="M336 104H494M350 128H480M336 516H494M350 492H480" stroke="#FFFFFF" strokeWidth="2.6" />
    <path d="M362 82V128M468 82V128M362 492V538M468 492V538" stroke="#FFFFFF" strokeWidth="2.6" />
    <g transform="translate(15 0)">
      <Wicket y={78} />
      <Wicket y={520} />
    </g>
  </svg>
);

interface CricketPitchProps {
  formation: FormationSpec;
  /** Eleven players from the wicketkeeper down. An empty spot shows the role it needs. */
  players: readonly (CricketCatalogPlayer | null)[];
}

/** The ground with an XI on it, in the shape of its formation. */
export const CricketPitch: React.FC<CricketPitchProps> = ({ formation, players }) => {
  const { GK, DEF, MID } = formation.slots;
  /** Where each position starts in the list of players */
  const firstPlayer: Record<Position, number> = { GK: 0, DEF: GK, MID: GK + DEF, ATK: GK + DEF + MID };
  const rows = getFormationVisualRows(formation);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const size = useFormationCardSize(stageRef, {
    rowCounts: getRowCounts(rows),
    interlock: true,
    sideTab: 26,
    rowHeaderHeight: 0,
    minCardWidth: 26,
    maxCardWidth: 164,
  });

  return (
    <div className="cric-ground">
      <CricketGround />
      <div ref={stageRef} className="absolute inset-0">
        <FormationRows
          rows={rows}
          cardWidth={size.cardWidth}
          cardHeight={size.cardHeight}
          colGap={size.colGap}
          renderSlot={({ pos }, index) => {
            const player = players[firstPlayer[pos] + index];
            const roleId = CRICKET_ROLE_BY_POSITION[pos];
            const role = CRICKET_ROLES[roleId];
            return (
              <div style={{ width: size.cardWidth, '--role': role.accentColor } as React.CSSProperties}>
                {player ? (
                  <CricketTradingCard player={player} />
                ) : (
                  <div className="cric-empty">
                    <CricketRoleIcon role={roleId} />
                    <span>{role.label}</span>
                  </div>
                )}
              </div>
            );
          }}
        />
      </div>
    </div>
  );
};
