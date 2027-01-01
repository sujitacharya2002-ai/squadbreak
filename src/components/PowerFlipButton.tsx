import React from 'react';
import { Check, Lock, RefreshCw } from 'lucide-react';

interface PowerFlipButtonProps {
  used: boolean;
  canTrigger: boolean;
  hasEligiblePower: boolean;
  hotPlayerRevealed: boolean;
  busy: boolean;
  onOpenOverlay: () => void;
}

/** Bar button in the Mystery Mode 2x2 action grid: convert an active/ready power card into a Hot teammate (1x per match). */
export const PowerFlipButton: React.FC<PowerFlipButtonProps> = ({
  used,
  canTrigger,
  hasEligiblePower,
  hotPlayerRevealed,
  busy,
  onOpenOverlay,
}) => {
  const canOpen = hotPlayerRevealed && !used && canTrigger && hasEligiblePower && !busy;

  const view = !hotPlayerRevealed
    ? {
        className: 'is-off is-locked',
        icon: <Lock aria-hidden="true" />,
        status: 'LOCKED',
        title: 'Power Flip: unlocks after collecting 5 Gold+ players',
      }
    : used
    ? {
        className: 'is-off',
        icon: <Check aria-hidden="true" />,
        status: 'USED',
        title: 'Power Flip already used this match',
      }
    : busy
    ? {
        className: 'is-progress',
        icon: <RefreshCw strokeWidth={2.6} aria-hidden="true" />,
        status: 'WAIT',
        title: 'Wait for the current ability event to finish before using Power Flip',
      }
    : !hasEligiblePower
    ? {
        className: 'is-off is-locked',
        icon: <RefreshCw aria-hidden="true" />,
        status: 'NO POWER',
        title: 'Activate a Bonus power card or ready a Trade power card to use Power Flip',
      }
    : canTrigger
    ? {
        className: 'is-live',
        icon: <RefreshCw strokeWidth={2.6} aria-hidden="true" />,
        status: 'READY',
        title: 'Power Flip: convert a power card into a random Hot Player teammate (once per match)',
      }
    : {
        className: 'is-off is-locked',
        icon: <RefreshCw aria-hidden="true" />,
        status: 'NO DECK',
        title: 'No compatible Hot Player teammates remaining in the deck',
      };

  return (
    <button
      type="button"
      className={`abl-bar abl-bar--flip ${view.className}`}
      disabled={!canOpen}
      onClick={onOpenOverlay}
      title={view.title}
      aria-label={view.title}
    >
      {view.icon}
      <span>POWER FLIP</span>
      <small>{view.status}</small>
    </button>
  );
};
