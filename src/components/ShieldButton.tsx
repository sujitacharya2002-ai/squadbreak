import React from 'react';
import { Check, Lock, Shield } from 'lucide-react';

export interface ShieldButtonState {
  used: boolean;
  active: boolean;
  canActivate: boolean;
}

interface ShieldButtonProps {
  shield: ShieldButtonState;
  hotPlayerRevealed: boolean;
  hotRushActive: boolean;
  onOpenOverlay: () => void;
}

/** Bar button beside Hot Rush and Snatch: protect one of your Hot Teammates once per match. */
export const ShieldButton: React.FC<ShieldButtonProps> = ({
  shield,
  hotPlayerRevealed,
  hotRushActive,
  onOpenOverlay,
}) => {
  const canOpen = shield.canActivate && !hotRushActive;

  const view = !hotPlayerRevealed
    ? {
        className: 'is-off is-locked',
        icon: <Lock aria-hidden="true" />,
        status: 'LOCKED',
        title: 'Shield: unlocks after collecting 5 Gold+ players',
      }
    : shield.active
    ? {
        className: 'is-shield-active',
        icon: <Shield strokeWidth={2.6} aria-hidden="true" />,
        status: 'ACTIVE',
        title: 'Shield is protecting one of your Hot Teammates from Snatch',
      }
    : shield.used
    ? {
        className: 'is-off',
        icon: <Check aria-hidden="true" />,
        status: 'LOST',
        title: 'Shield lost — your shielded player left your squad',
      }
    : shield.canActivate
    ? {
        className: 'is-live',
        icon: <Shield strokeWidth={2.6} aria-hidden="true" />,
        status: 'READY',
        title: hotRushActive
          ? 'Finish the active action before activating Shield'
          : 'Shield one of your Hot Teammates against an opponent Snatch (once per match)',
      }
    : {
        className: 'is-off is-locked',
        icon: <Shield aria-hidden="true" />,
        status: 'NO TM',
        title: 'Sign a non-Legend Hot Teammate to place your Shield',
      };

  return (
    <button
      type="button"
      className={`abl-bar abl-bar--shield ${view.className}`}
      disabled={!canOpen}
      onClick={onOpenOverlay}
      title={view.title}
      aria-label={view.title}
    >
      {view.icon}
      <span>SHIELD</span>
      <small>{view.status}</small>
    </button>
  );
};
