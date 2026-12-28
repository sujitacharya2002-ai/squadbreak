import React, { useMemo, useRef } from 'react';
import { CRICKET_ROLES, type CricketCatalogPlayer } from '../data/cricketConfig';
import { CRICKET_ROLE_BY_POSITION, CRICKET_XI } from '../data/cricketMatch';
import { getFormationVisualRows, useFormationCardSize } from '../hooks/useAdaptiveArena';
import { FormationRows } from './ArenaPanels';
import { CricketRoleIcon } from './CricketRoleIcon';
import { CricketTradingCard } from './CricketTradingCard';

/** The oval ground seen from above: rope, inner circle and pitch. It stretches to fill its parent. */
export const CricketGround: React.FC = () => (
  <svg className="cric-oval" viewBox="0 0 340 340" preserveAspectRatio="none" aria-hidden="true">
    <g fill="none">
      <ellipse cx="170" cy="170" rx="168" ry="168" fill="#245638" stroke="#85b291" strokeWidth="2" />
      <ellipse cx="170" cy="170" rx="158" ry="157" stroke="#d3e5ce" strokeWidth="2" />
      <ellipse cx="170" cy="170" rx="99" ry="105" stroke="#a2c2a2" strokeWidth="1.5" strokeDasharray="6 8" />
      <rect x="150" y="116" width="40" height="109" rx="2" fill="#bca27a" />
      <path d="M143 129H197M143 212H197" stroke="#fff" strokeWidth="2" />
    </g>
  </svg>
);

interface CricketPitchProps {
  /** Eleven players from the wicketkeeper down. An empty spot shows the role it needs. */
  players: readonly (CricketCatalogPlayer | null)[];
}

/** The ground with an XI on it: 1 wicketkeeper, 4 batsmen, 2 all-rounders and 4 bowlers. */
export const CricketPitch: React.FC<CricketPitchProps> = ({ players }) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const rows = useMemo(() => {
    let first = 0;
    return getFormationVisualRows(CRICKET_XI).map((row) => {
      const start = first;
      first += row.indices.length;
      return { ...row, start };
    });
  }, []);
  const size = useFormationCardSize(stageRef, {
    rowCounts: rows.map((row) => row.indices.length),
    interlock: true,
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
          renderSlot={(row, index) => {
            const player = players[row.start + index];
            const roleId = CRICKET_ROLE_BY_POSITION[row.pos];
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
