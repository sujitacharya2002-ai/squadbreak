import { useCallback, useEffect, useRef, useState } from 'react';

const DRAW_MS = 480;
/** The last card of the widest formation has landed by then (see .sb-cards-spin in index.css). */
const SPIN_MS = 2100;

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

/** True for the moment after the pages before a match close, while the eleven turns once. */
export function useOpeningSpin(introOpen: boolean): boolean {
  const [spinning, setSpinning] = useState(false);
  const wasOpenRef = useRef(introOpen);

  useEffect(() => {
    const justClosed = wasOpenRef.current && !introOpen;
    wasOpenRef.current = introOpen;
    if (justClosed) setSpinning(true);
  }, [introOpen]);

  useEffect(() => {
    if (!spinning) return;
    const timer = window.setTimeout(() => setSpinning(false), SPIN_MS);
    return () => window.clearTimeout(timer);
  }, [spinning]);

  return spinning;
}
