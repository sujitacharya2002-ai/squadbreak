import React from 'react';
import { Check, Crosshair, Lock } from 'lucide-react';
import type { SnatchMatchSnapshotState } from '../types/multiplayer';

interface SnatchButtonProps {
  snatch: Pick<SnatchMatchSnapshotState, 'buttonState' | 'activeBonusPowerCount' | 'requiredBonusPowers' | 'canActivate'>;
  /** The power cards that don't count towards Snatch */
  tradeCards?: string;
  hotRushActive: boolean;
  onOpenOverlay: () => void;
}

/** Bar button beside Hot Rush: locked, collecting bonus power cards, ready, or used (once per match). */
export const SnatchButton: React.FC<SnatchButtonProps> = ({ snatch, hotRushActive, onOpenOverlay }) => {
  const { buttonState } = snatch;
  const canOpen = snatch.canActivate && !hotRushActive;

  const view = {
    LOCKED: {
      className: 'is-off is-locked',
      icon: <Lock aria-hidden="true" />,
      status: 'LOCKED',
      title: 'Snatch: unlocks after collecting 5 Gold+ players',
    },
    PROGRESS: {
      className: 'is-live',
      icon: <Crosshair strokeWidth={2.8} aria-hidden="true" />,
      status: 'READY',
      title: hotRushActive
        ? 'Finish the active action before using Snatch'
        : 'Use Snatch: take a Hot Player teammate from another manager (once per match)',
    },
    READY: {
      className: 'is-live',
      icon: <Crosshair strokeWidth={2.8} aria-hidden="true" />,
      status: 'READY',
      title: hotRushActive
        ? 'Finish the active action before using Snatch'
        : 'Use Snatch: take a Hot Player teammate from another manager (once per match)',
    },
    USED: {
      className: 'is-off',
      icon: <Check aria-hidden="true" />,
      status: 'USED',
      title: 'Snatch already used this match',
    },
  }[buttonState];

  return (
    <button
      type="button"
      className={`abl-bar abl-bar--snatch ${view.className}`}
      disabled={!canOpen}
      onClick={onOpenOverlay}
      title={view.title}
      aria-label={view.title}
    >
      {view.icon}
      <span>SNATCH</span>
      <small>{view.status}</small>
    </button>
  );
};
