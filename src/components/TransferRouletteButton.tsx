import React from 'react';
import { Shuffle } from 'lucide-react';
import type { AuctionTransferRouletteSnapshotState } from '../types/multiplayer';
import { GoldenCoinIcon } from './GoldenCoinIcon';

interface TransferRouletteButtonProps {
  transferRoulette: AuctionTransferRouletteSnapshotState;
  activating?: boolean;
  onActivate: () => void;
  onResumeActive: () => void;
}

/**
 * Compact Auction Mode action bar button for Transfer Roulette (once per match, 200 coins).
 */
export const TransferRouletteButton: React.FC<TransferRouletteButtonProps> = ({
  transferRoulette,
  activating = false,
  onActivate,
  onResumeActive,
}) => {
  const hasActiveSession = Boolean(transferRoulette.activeSession);
  const isUsed = transferRoulette.myUsed && !hasActiveSession;
  const canActivate = transferRoulette.canActivate && !activating;
  const isClickable = hasActiveSession || canActivate;

  const statusText = hasActiveSession
    ? 'Pick 1 of 3'
    : isUsed
    ? 'Used'
    : transferRoulette.insufficientCoins
    ? 'Need 200C'
    : transferRoulette.poolTooSmall
    ? 'Pool Empty'
    : 'Available';

  const tooltip = hasActiveSession
    ? 'Resume Transfer Roulette and select 1 of your 3 revealed players'
    : isUsed
    ? 'Transfer Roulette already used this match (1 chance per match)'
    : canActivate
    ? `Transfer Roulette · ${transferRoulette.cost} coins · Reveal 3 random players and sign 1 (once per match)`
    : transferRoulette.insufficientCoins
    ? `Requires ${transferRoulette.cost} free coins to activate Transfer Roulette`
    : transferRoulette.poolTooSmall
    ? 'Fewer than 3 players remain in the available league pool'
    : 'Transfer Roulette is currently unavailable';

  const stateClass = hasActiveSession
    ? 'is-active'
    : canActivate
    ? 'is-ready'
    : isUsed
    ? 'is-used'
    : 'is-disabled';

  const handleClick = () => {
    if (hasActiveSession) {
      onResumeActive();
    } else if (canActivate) {
      onActivate();
    }
  };

  return (
    <button
      type="button"
      className={`sb-roulette-btn ${stateClass}`}
      disabled={!isClickable}
      onClick={handleClick}
      title={tooltip}
      aria-label={tooltip}
    >
      <span className="sb-roulette-btn-left">
        <Shuffle className="sb-roulette-btn-icon" aria-hidden="true" />
        <span className="sb-roulette-btn-title">Transfer Roulette</span>
      </span>

      <span className="sb-roulette-btn-meta">
        <span className="sb-roulette-btn-cost tabular-nums">
          <GoldenCoinIcon className="sb-roulette-btn-coin" />
          <span>{transferRoulette.cost}</span>
        </span>
        <span className="sb-roulette-btn-sep" aria-hidden="true">
          ·
        </span>
        <span className="sb-roulette-btn-chance">1/match</span>
        <span className="sb-roulette-btn-sep" aria-hidden="true">
          ·
        </span>
        <span className="sb-roulette-btn-status">{statusText}</span>
      </span>
    </button>
  );
};
