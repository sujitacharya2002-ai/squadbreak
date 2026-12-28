import React from 'react';
import { Check, Shuffle } from 'lucide-react';
import type { AuctionTransferRouletteSnapshotState } from '../types/multiplayer';
import { GoldenCoinIcon } from './GoldenCoinIcon';

interface TransferRouletteButtonProps {
  transferRoulette: Omit<AuctionTransferRouletteSnapshotState, 'activeSession'> & {
    /** Three players are waiting for a pick */
    hasActiveSession: boolean;
  };
  activating?: boolean;
  onActivate: () => void;
  onResumeActive: () => void;
}

/** Auction Mode bar button: pay once per match to reveal three players and sign one. */
export const TransferRouletteButton: React.FC<TransferRouletteButtonProps> = ({
  transferRoulette,
  activating = false,
  onActivate,
  onResumeActive,
}) => {
  const { cost, myUsed, hasActiveSession: activeSession, insufficientCoins, poolTooSmall } = transferRoulette;
  const canActivate = transferRoulette.canActivate && !activating;
  const coin = <GoldenCoinIcon className="abl-coin" />;

  const view = activeSession
    ? { className: 'is-live', status: 'PICK 1 OF 3', title: 'Transfer Roulette: pick 1 of your 3 players' }
    : myUsed
    ? { className: 'is-off', status: 'USED', title: 'Transfer Roulette already used this match' }
    : insufficientCoins
    ? { className: 'is-off', status: <>{coin}NEED {cost}</>, title: `Transfer Roulette needs ${cost} free coins` }
    : {
        className: canActivate ? 'is-gold' : 'is-off',
        status: <>{coin}{cost}</>,
        title: poolTooSmall
          ? 'Transfer Roulette: fewer than 3 players are left'
          : canActivate
          ? `Transfer Roulette: pay ${cost} coins, reveal 3 players and sign 1 (once per match)`
          : 'Transfer Roulette is not available right now',
      };

  return (
    <button
      type="button"
      className={`abl-bar abl-bar--roulette ${view.className}`}
      disabled={!activeSession && !canActivate}
      onClick={activeSession ? onResumeActive : onActivate}
      title={view.title}
      aria-label={view.title}
    >
      {myUsed && !activeSession ? <Check aria-hidden="true" /> : <Shuffle strokeWidth={2.8} aria-hidden="true" />}
      <span>Transfer Roulette</span>
      <small>{view.status}</small>
    </button>
  );
};
