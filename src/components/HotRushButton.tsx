import React from 'react';
import type { HotRushMatchSnapshotState } from '../types/multiplayer';
import { HotRushFlame } from './HotRushFlame';

interface HotRushButtonProps {
  hotRush: HotRushMatchSnapshotState;
  onTrigger: () => void;
}

/** Button between the deck and the pick card: lets each Mystery Mode participant trigger Hot Rush once per game. */
export const HotRushButton: React.FC<HotRushButtonProps> = ({ hotRush, onTrigger }) => {
  const isLive = Boolean(hotRush.activeEvent);
  const canTrigger = !isLive && !hotRush.myUsed && hotRush.canTrigger;
  const isUsed = !isLive && hotRush.myUsed;

  const badge = isLive ? 'LIVE' : canTrigger ? '1×' : isUsed ? 'USED' : 'EMPTY';
  const stateClass = isLive ? 'is-live' : canTrigger ? 'is-ready' : 'is-used';
  const title = isLive
    ? 'Hot Rush is live now'
    : canTrigger
    ? 'Trigger Hot Rush (once per game)'
    : isUsed
    ? 'Hot Rush already used this game'
    : 'No Hot Player teammates remaining in the deck';

  return (
    <button
      type="button"
      className={`sb-rush-btn ${stateClass}`}
      disabled={!canTrigger}
      onClick={canTrigger ? onTrigger : undefined}
      title={title}
      aria-label={title}
    >
      <HotRushFlame />
      <span>Hot Rush</span>
      <strong>{badge}</strong>
    </button>
  );
};
