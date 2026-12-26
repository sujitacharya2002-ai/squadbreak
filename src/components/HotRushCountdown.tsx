import React from 'react';
import { formatClock, useServerNow } from '../hooks/useServerNow';
import type { HotRushMatchSnapshotState } from '../types/multiplayer';
import { HotRushFlame } from './HotRushFlame';

interface HotRushCountdownProps {
  hotRush: HotRushMatchSnapshotState;
  serverNow: number;
}

/** Arena top bar chip: time until the next Hot Rush, or time left in the live one. */
export const HotRushCountdown: React.FC<HotRushCountdownProps> = ({ hotRush, serverNow }) => {
  const now = useServerNow(serverNow, 250);
  const active = hotRush.activeEvent;

  const remainingMs = Math.max(0, (active ? active.expiresAt : hotRush.nextTriggerAt) - now);
  const share = Math.min(1, remainingMs / Math.max(1000, active ? active.durationMs : hotRush.intervalMs));
  const progress = active ? share : 1 - share;
  const clock = formatClock(remainingMs);

  return (
    <div
      className={`sb-rush-chip ${active ? 'is-live' : ''}`}
      role="timer"
      aria-live="off"
      aria-label={active ? `Hot Rush active, ${clock} remaining` : `Next Hot Rush in ${clock}`}
    >
      <HotRushFlame />
      <span>{active ? 'Hot Rush' : 'Next Hot Rush'}</span>
      <strong>{clock}</strong>
      <i aria-hidden="true">
        <i style={{ width: `${(progress * 100).toFixed(1)}%` }} />
      </i>
    </div>
  );
};
