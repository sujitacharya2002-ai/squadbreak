import React from 'react';
import { Check, Crosshair, Lock } from 'lucide-react';
import type { SnatchMatchSnapshotState } from '../types/multiplayer';

interface SnatchButtonProps {
  snatch: SnatchMatchSnapshotState;
  hotRushActive: boolean;
  onOpenOverlay: () => void;
}

/**
 * Compact Mystery Mode SNATCH button with 4 explicit states:
 * - Locked: Hot Player not revealed
 * - Progress: Fewer than 2 currently active bonus-based power cards (0/2, 1/2)
 * - Ready: Hot Player revealed and 2/2 eligible bonus power cards active
 * - Used: Single Snatch opportunity consumed
 */
export const SnatchButton: React.FC<SnatchButtonProps> = ({
  snatch,
  hotRushActive,
  onOpenOverlay,
}) => {
  const { buttonState, activeBonusPowerCount, requiredBonusPowers, canActivate } = snatch;
  const clampedProgress = Math.min(requiredBonusPowers, activeBonusPowerCount);
  const progressLabel = `${clampedProgress}/${requiredBonusPowers}`;
  const isClickable = canActivate && !hotRushActive;

  const stateClass =
    buttonState === 'READY'
      ? 'is-ready'
      : buttonState === 'PROGRESS'
      ? 'is-progress'
      : buttonState === 'USED'
      ? 'is-used'
      : 'is-locked';

  const statusText =
    buttonState === 'USED'
      ? 'Used'
      : buttonState === 'LOCKED'
      ? `Locked · ${progressLabel}`
      : buttonState === 'PROGRESS'
      ? progressLabel
      : `${progressLabel} · Ready`;

  const tooltip =
    buttonState === 'USED'
      ? 'Snatch already used this match (1 attempt per match)'
      : buttonState === 'LOCKED'
      ? `Snatch locked: reveal your Hot Player first (${progressLabel} bonus power cards active; Clubside & Countrymen excluded)`
      : buttonState === 'PROGRESS'
      ? `Snatch progress: ${progressLabel} active bonus power cards required (Clubside & Countrymen do not count)`
      : hotRushActive
      ? 'Finish the active Hot Rush before using Snatch'
      : 'Snatch ready (2/2 bonus power cards active): target an opponent to attempt a Hot Player teammate exchange (once per match)';

  return (
    <button
      type="button"
      className={`sb-snatch-btn ${stateClass}`}
      disabled={!isClickable}
      onClick={isClickable ? onOpenOverlay : undefined}
      title={tooltip}
      aria-label={tooltip}
    >
      <span className="sb-snatch-btn-left">
        {buttonState === 'LOCKED' ? (
          <Lock className="sb-snatch-btn-icon" aria-hidden="true" />
        ) : buttonState === 'USED' ? (
          <Check className="sb-snatch-btn-icon" aria-hidden="true" />
        ) : (
          <Crosshair className="sb-snatch-btn-icon" aria-hidden="true" />
        )}
        <span className="sb-snatch-btn-title">SNATCH</span>
      </span>
      <span className="sb-snatch-btn-status tabular-nums">{statusText}</span>
    </button>
  );
};
