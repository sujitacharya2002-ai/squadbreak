import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const DRAW_MS = 480;
/** Six lines, the most a formation has, are all face up by then (see .sb-cards-reveal in index.css). */
const REVEAL_MS = 4900;

/** The face-down formation card: a tap turns it, then it shows the formation. */
export function useFormationDraw(onDraw: () => void, onRevealed: () => void) {
  const [state, setState] = useState<'HIDDEN' | 'DRAWING' | 'REVEALED'>('HIDDEN');
  const onRevealedRef = useRef(onRevealed);
  onRevealedRef.current = onRevealed;

  useEffect(() => {
    if (state !== 'DRAWING') return;
    const timer = window.setTimeout(() => {
      setState('REVEALED');
      onRevealedRef.current();
    }, DRAW_MS);
    return () => window.clearTimeout(timer);
  }, [state]);

  return {
    revealed: state === 'REVEALED',
    isDrawing: state === 'DRAWING',
    draw: () => {
      if (state !== 'HIDDEN') return;
      setState('DRAWING');
      onDraw();
    },
    reset: useCallback(() => setState('HIDDEN'), []),
  };
}

/** True after the pages before a match close, while the eleven is turned face up line by line. */
export function useSquadReveal(introOpen: boolean): boolean {
  const [revealing, setRevealing] = useState(false);
  const wasOpenRef = useRef(introOpen);

  // Before paint, so the cards are never seen face up first
  useLayoutEffect(() => {
    const justClosed = wasOpenRef.current && !introOpen;
    wasOpenRef.current = introOpen;
    if (justClosed) setRevealing(true);
  }, [introOpen]);

  useEffect(() => {
    if (!revealing) return;
    const timer = window.setTimeout(() => setRevealing(false), REVEAL_MS);
    return () => window.clearTimeout(timer);
  }, [revealing]);

  return revealing;
}
