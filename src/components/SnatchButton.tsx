import React from 'react';
import { Check, Crosshair, Lock } from 'lucide-react';
import { useIsCricket } from './MatchSport';
import type { SnatchMatchSnapshotState } from '../types/multiplayer';

interface SnatchButtonProps {
  snatch: Pick<SnatchMatchSnapshotState, 'buttonState' | 'activeBonusPowerCount' | 'requiredBonusPowers' | 'canActivate'>;
  /** The power cards that don't count towards Snatch */
  tradeCards?: string;
  hotRushActive: boolean;
  onOpenOverlay: () => void;
}

/** Bar button beside Hot Rush: locked, collecting bonus power cards, ready, or used (once per match). */
export const SnatchButton: React.FC<SnatchButtonProps> = ({ snatch, tradeCards, hotRushActive, onOpenOverlay }) => {
  const cricket = useIsCricket();
  const { buttonState, activeBonusPowerCount, requiredBonusPowers } = snatch;
  const canOpen = snatch.canActivate && !hotRushActive;
  const progress = `${Math.min(requiredBonusPowers, activeBonusPowerCount)} of ${requiredBonusPowers}`;

  const view = {
    LOCKED: {
      className: 'is-off is-locked',
      icon: <Lock aria-hidden="true" />,
      status: 'HOT PLAYER',
      title: 'Snatch: reveal your Hot Player to unlock',
    },
    PROGRESS: {
      className: 'is-progress',
      icon: <Crosshair aria-hidden="true" />,
      status: Array.from({ length: requiredBonusPowers }, (_, i) => (
        <i key={i} className={i < activeBonusPowerCount ? 'is-on' : ''} />
      )),
      title: `Snatch: ${progress} active bonus power cards (${tradeCards ?? (cricket ? 'trade cards' : 'Clubside and Countrymen')} do not count)`,
    },
    READY: {
      className: 'is-live',
      icon: <Crosshair strokeWidth={2.8} aria-hidden="true" />,
      status: 'READY',
      title: hotRushActive
        ? 'Finish the active Hot Rush before using Snatch'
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
