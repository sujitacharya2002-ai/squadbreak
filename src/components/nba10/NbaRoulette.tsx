import React, { useEffect, useState } from 'react';
import { Gavel } from 'lucide-react';
import type { Nba10Player } from '../../types/nba10';
import { AbilityStage, CornerPill, RouletteCardBack, cardRow, onBoards } from '../AbilityStage';
import { GoldenCoinIcon } from '../GoldenCoinIcon';
import { NbaCard, describeNbaPlayer, nbaPositions } from './NbaCard';

const SPIN_MS = 1100;

interface NbaRouletteProps {
  options: Nba10Player[];
  backdrop: string;
  myCoins: number;
  isTeammate: (player: Nba10Player) => boolean;
  /** Back to the match with the three players kept */
  onMinimize: () => void;
  onPick: (player: Nba10Player) => void;
}

/** Transfer Roulette: three face-down players turn over, and you pick one for the court. */
export const NbaRoulette: React.FC<NbaRouletteProps> = ({ options, backdrop, myCoins, isTeammate, onMinimize, onPick }) => {
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => setRevealed(true), reducedMotion ? 40 : SPIN_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <AbilityStage tone="gold" title="TRANSFER ROULETTE" image={backdrop}>
      <div
        aria-hidden="true"
        className={`sbp-b abl-wheel ${revealed ? 'is-faded' : ''}`}
        style={onBoards((b) => {
          const r = b.height * 0.86;
          return [b.width / 2 - r, b.top + b.height / 2 - r, 2 * r, 2 * r];
        })}
      >
        <i />
      </div>
      <CornerPill side="left" label={`${myCoins} coins`}>
        <GoldenCoinIcon className="abl-coin" />
        {myCoins}
      </CornerPill>
      <CornerPill side="right" label="Back to the match. Your three players stay reserved." onClick={onMinimize}>
        <Gavel aria-hidden="true" />
        MATCH
      </CornerPill>
      {options.map((player, i) => (
        <React.Fragment key={player.player_id}>
          <button
            type="button"
            className={`sbp-b abl-flip ${revealed ? 'is-open' : ''}`}
            disabled={!revealed}
            aria-label={revealed ? `Pick ${describeNbaPlayer(player)}` : `Mystery player ${i + 1}`}
            onClick={() => onPick(player)}
            style={
              {
                ...onBoards((b, laptop) => cardRow(options.length, i, laptop, b)),
                '--tilt': `${(i - 1) * 4}deg`,
                '--delay': `${i * 140}ms`,
              } as React.CSSProperties
            }
          >
            <span className="abl-flip-side">
              <RouletteCardBack footer={`PLAYER ${i + 1}`} />
            </span>
            <span className="abl-flip-side abl-flip-side--front">
              <NbaCard player={player} isTeammate={isTeammate(player)} />
            </span>
          </button>
          {revealed && (
            <p
              className={`sbp-b abl-label abl-label--late ${isTeammate(player) ? 'is-hot' : ''}`}
              style={onBoards((b, laptop) => {
                const [x, y, w, h] = cardRow(options.length, i, laptop, b);
                return [x - 20, y + h + b.label * 0.7, w + 40, b.label * 1.2, b.label];
              })}
            >
              {isTeammate(player) ? 'HOT TEAMMATE' : nbaPositions(player)} · {player.base_points}{' '}
              {player.base_points === 1 ? 'PT' : 'PTS'}
            </p>
          )}
        </React.Fragment>
      ))}
    </AbilityStage>
  );
};
