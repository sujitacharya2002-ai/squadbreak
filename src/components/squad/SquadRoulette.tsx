import React, { useEffect, useState } from 'react';
import { Gavel } from 'lucide-react';
import type { SquadPlayer } from '../../types/squad';
import { AbilityActions, AbilityStage, CornerPill, RouletteCardBack, cardRow, onBoards } from '../AbilityStage';
import { GoldenCoinIcon } from '../GoldenCoinIcon';
import { SquadCard, describeSquadPlayer, squadPositions, type SquadSport } from './squadSport';

const SPIN_MS = 1100;

interface SquadRouletteProps {
  sport: SquadSport;
  options: SquadPlayer[];
  myCoins: number;
  isTeammate: (player: SquadPlayer) => boolean;
  /** Back to the match with the three players kept */
  onMinimize: () => void;
  onPick: (player: SquadPlayer) => void;
  onSkip: () => void;
}

/** Transfer Roulette: three face-down players turn over, and you pick one for your squad. */
export const SquadRoulette: React.FC<SquadRouletteProps> = ({
  sport,
  options,
  myCoins,
  isTeammate,
  onMinimize,
  onPick,
  onSkip,
}) => {
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => setRevealed(true), reducedMotion ? 40 : SPIN_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <AbilityStage tone="gold" title="TRANSFER ROULETTE" image={sport.backdrop}>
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
            aria-label={revealed ? `Pick ${describeSquadPlayer(player)}` : `Mystery player ${i + 1}`}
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
              <SquadCard sport={sport} player={player} isTeammate={isTeammate(player)} />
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
              {isTeammate(player) ? 'HOT TEAMMATE' : squadPositions(player)} · {player.base_points}{' '}
              {player.base_points === 1 ? 'PT' : 'PTS'}
            </p>
          )}
        </React.Fragment>
      ))}
      {revealed && (
        <AbilityActions>
          <button
            type="button"
            className="abl-btn abl-btn--dark"
            title="Skip all 3 players and keep your squad. The 200 coins are not refunded."
            aria-label="Skip all 3 players and keep your squad. The 200 coins are not refunded."
            onClick={onSkip}
          >
            SKIP
          </button>
        </AbilityActions>
      )}
    </AbilityStage>
  );
};
