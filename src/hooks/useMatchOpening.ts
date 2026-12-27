import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const DRAW_MS = 480;
/** The squad reveal at kickoff. The animations themselves are under .sb-cards-reveal in index.css. */
const DEAL_STEP_MS = 55;
const FIRST_TURN_MS = 1250;
/** From the first line turning to the last, however many lines the formation has */
const LINES_MS = 3300;
const CARD_STEP_MS = 140;
const TURN_MS = 1300;
const REVEAL_MS = FIRST_TURN_MS + LINES_MS + 4 * CARD_STEP_MS + TURN_MS + 300;

/** When a card is dealt onto the pitch, and when it turns face up. */
export function getRevealTimes(line: number, lineCount: number, card: number) {
  return {
    dealAt: (line * 3 + card) * DEAL_STEP_MS,
    turnAt: FIRST_TURN_MS + (line * LINES_MS) / Math.max(1, lineCount - 1) + card * CARD_STEP_MS,
  };
}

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
