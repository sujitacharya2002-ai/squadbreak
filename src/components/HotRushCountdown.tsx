import React, { useEffect, useRef, useState } from 'react';
import { Flame } from 'lucide-react';
import type { HotRushMatchSnapshotState } from '../types/multiplayer';

interface HotRushCountdownProps {
  hotRush: HotRushMatchSnapshotState;
  serverNow: number;
}

function formatMmSs(totalMs: number): string {
  const totalSec = Math.max(0, Math.ceil(totalMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const HotRushCountdown: React.FC<HotRushCountdownProps> = ({ hotRush, serverNow }) => {
  const offsetRef = useRef<number>(serverNow - Date.now());
  const [nowMs, setNowMs] = useState<number>(() => Date.now() + offsetRef.current);

  useEffect(() => {
    offsetRef.current = serverNow - Date.now();
    setNowMs(Date.now() + offsetRef.current);
  }, [serverNow]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now() + offsetRef.current);
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  const active = hotRush.activeEvent;
  const isLive = Boolean(active);

  let remainingMs: number;
  let progressPct: number;

  if (active) {
    remainingMs = Math.max(0, active.expiresAt - nowMs);
    const total = Math.max(1000, active.durationMs);
    progressPct = Math.max(0, Math.min(100, (remainingMs / total) * 100));
  } else {
    remainingMs = Math.max(0, hotRush.nextTriggerAt - nowMs);
    const total = Math.max(1000, hotRush.intervalMs);
    const elapsed = Math.max(0, total - remainingMs);
    progressPct = Math.max(0, Math.min(100, (elapsed / total) * 100));
  }

  const isImminent = !isLive && remainingMs <= 15_000;

  return (
    <div
      className={`sb-hotrush-countdown ${isLive ? 'is-live' : isImminent ? 'is-imminent' : ''}`}
      role="timer"
      aria-live="off"
      aria-label={isLive ? `Hot Rush active, ${formatMmSs(remainingMs)} remaining` : `Next Hot Rush in ${formatMmSs(remainingMs)}`}
    >
      <div className="sb-hotrush-countdown-row">
        <Flame
          className={`w-3.5 h-3.5 shrink-0 ${
            isLive
              ? 'text-rose-400 animate-pulse'
              : isImminent
              ? 'text-rose-400'
              : 'text-[#e11d38]'
          }`}
          aria-hidden="true"
        />
        <span className="sb-hotrush-countdown-label">
          {isLive ? 'HOT RUSH' : 'NEXT HOT RUSH'}
        </span>
        <span className="sb-hotrush-countdown-time tabular-nums">
          {formatMmSs(remainingMs)}
        </span>
      </div>
      <div className="sb-hotrush-countdown-track" aria-hidden="true">
        <div
          className="sb-hotrush-countdown-fill"
          style={{ width: `${progressPct.toFixed(1)}%` }}
        />
      </div>
    </div>
  );
};
