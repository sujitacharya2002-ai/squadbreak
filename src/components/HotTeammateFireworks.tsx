import React, { useEffect, useRef } from 'react';
import type { PlayerCard } from '../data/gddData';
import { isSpecialPlayerTeammate } from '../data/playerMetadata';
import { createFireworks, type FireworkStyle } from '../utils/fireworks';
import { playFireworks } from '../utils/soundFx';

/** When each style's bursts go off, in seconds */
const POPS: Record<FireworkStyle, readonly number[]> = {
  AUCTION: [0, 0.6, 0.9, 1.25],
  MYSTERY: [0.5, 0.85, 1.1, 1.35],
  TRIVIA: [0, 0.42, 0.66, 0.9, 1.14, 1.38],
};

/**
 * Fireworks over the arena when a hot teammate joins this manager's eleven, however they came: a pick, a bid, a Hot
 * Rush, a Snatch or a Roulette. Goes inside the arena, next to the pitch.
 */
export const HotTeammateFireworks: React.FC<{
  style: FireworkStyle;
  /** Changes with every match, so a new squad isn't mistaken for new players */
  matchKey: string;
  pitchSlots: Record<string, PlayerCard | null>;
  /** Null while the hot player is a secret, so the fireworks never give them away */
  specialCard: PlayerCard | null;
  /** The match is on, and the squad has been revealed */
  active: boolean;
  soundEnabled: boolean;
}> = ({ style, matchKey, pitchSlots, specialCard, active, soundEnabled }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const showRef = useRef<ReturnType<typeof createFireworks> | null>(null);
  const squadRef = useRef<{ matchKey: string; ids: Set<string> } | null>(null);
  const waitingRef = useRef(new Set<string>());
  const timerRef = useRef(0);

  const fireRef = useRef<() => void>(() => {});
  fireRef.current = () => {
    const canvas = canvasRef.current;
    const slotKeys = Object.keys(pitchSlots).filter((key) => waitingRef.current.has(pitchSlots[key]?.athleteId ?? ''));
    waitingRef.current.clear();
    if (slotKeys.length === 0 || !canvas) return;
    playFireworks(soundEnabled, POPS[style]);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Shares of the canvas's box, because phones draw the whole arena zoomed out
    const box = canvas.getBoundingClientRect();
    const scale = canvas.clientWidth / Math.max(1, box.width);
    let unit = canvas.clientHeight * 0.2;
    const cards = slotKeys.map((slotKey) => {
      const slot = canvas.parentElement?.querySelector(`[data-slot="${slotKey}"]`)?.getBoundingClientRect();
      if (!slot) return { x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 };
      unit = slot.height * scale;
      return { x: (slot.left + slot.width / 2 - box.left) * scale, y: (slot.top + slot.height / 2 - box.top) * scale };
    });
    showRef.current ??= createFireworks(canvas);
    showRef.current.fire(style, cards, unit);
  };

  useEffect(
    () => () => {
      window.clearInterval(timerRef.current);
      timerRef.current = 0;
      showRef.current?.stop();
    },
    []
  );

  useEffect(() => {
    const before = squadRef.current;
    const filled = Object.values(pitchSlots).filter((card): card is PlayerCard => card !== null);
    squadRef.current = { matchKey, ids: new Set(filled.map((card) => card.athleteId)) };
    if (!active || !specialCard || !before || before.matchKey !== matchKey) {
      waitingRef.current.clear();
      return;
    }
    filled
      .filter((card) => !before.ids.has(card.athleteId) && isSpecialPlayerTeammate(card, specialCard))
      .forEach((card) => waitingRef.current.add(card.athleteId));
    if (waitingRef.current.size === 0 || timerRef.current) return;

    // A Hot Rush or a Snatch still covers the pitch when the player lands: wait until it is back in view
    const fireWhenVisible = () => {
      if (waitingRef.current.size > 0 && document.querySelector('[aria-modal="true"]')) return false;
      window.clearInterval(timerRef.current);
      timerRef.current = 0;
      fireRef.current();
      return true;
    };
    if (!fireWhenVisible()) timerRef.current = window.setInterval(fireWhenVisible, 150);
  }, [matchKey, pitchSlots, specialCard, active]);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-[90] h-full w-full" />;
};
