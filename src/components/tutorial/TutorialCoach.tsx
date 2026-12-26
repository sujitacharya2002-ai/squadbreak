import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Pointer, X } from 'lucide-react';

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface TutorialCoachProps {
  step: number;
  total: number;
  title: string;
  text: string;
  /** CSS selector of what to light up. Several matches are lit as one box. */
  target?: string;
  /** CSS selector of what else stays bright */
  also?: string;
  /** next: read, then press Next. tap: use the lit button. wait: the rivals are playing. */
  mode: 'next' | 'tap' | 'wait';
  /** Next was pressed, or the lit button never showed up and the player chose to go on. */
  onNext: () => void;
  onExit: () => void;
}

const MARGIN = 10;
const RING = 6;
const GAP = 14;
/** Give slow animations time before offering a way past a button that is missing. */
const MISSING_AFTER_MS = 5000;
/** Titles, cards, buttons and lists on the full-screen pages */
const PAGE_CONTENT =
  ':is(.sbp--overlay, .sb-rush) :is(h1, h2, li, dl, .frm-deck, .frm-heading, .frm-counts, .frm-pitch, .frm-name, .sbp-step, .sbp-worth, .abl-manager, .abl-flip, .abl-choice, .abl-btn, .sb-rush-new-card)';
const BLOCKED_EVENTS = ['click', 'dblclick', 'contextmenu', 'pointerdown', 'mousedown', 'touchstart', 'keydown'] as const;

function findTargets(selector?: string): Element[] {
  if (!selector) return [];
  return Array.from(document.querySelectorAll(selector)).filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  });
}

const overlap = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/** The dark layer with a hole for every bright box. Drawn hole by hole, so overlapping holes stay open. */
function dimPath(w: number, h: number, holes: Rect[]) {
  const xs = [0, w];
  for (const r of holes) xs.push(Math.max(0, Math.min(w, r.left)), Math.max(0, Math.min(w, r.right)));
  xs.sort((a, b) => a - b);
  let path = '';
  for (let i = 1; i < xs.length; i++) {
    const [x1, x2] = [xs[i - 1], xs[i]];
    if (x2 - x1 < 0.01) continue;
    const mid = (x1 + x2) / 2;
    const open = holes.filter((r) => r.left < mid && r.right > mid).sort((a, b) => a.top - b.top);
    let y = 0;
    for (const r of open) {
      if (r.top > y) path += `M${x1} ${y}H${x2}V${r.top}H${x1}Z`;
      y = Math.max(y, r.bottom);
    }
    if (y < h) path += `M${x1} ${y}H${x2}V${h}H${x1}Z`;
  }
  return `path('${path || 'M0 0Z'}')`;
}

/** Puts the bubble beside the target or beside a bright box around it, where it covers least, then closest. */
function placeBubble(target: Rect | null, bright: Rect[], w: number, h: number, screenW: number, screenH: number) {
  const clampX = (x: number) => Math.max(MARGIN, Math.min(x, screenW - w - MARGIN));
  const clampY = (y: number) => Math.max(MARGIN, Math.min(y, screenH - h - MARGIN));
  if (!target) return { x: clampX((screenW - w) / 2), y: clampY(screenH - h - 4 * MARGIN) };
  const midX = (target.left + target.right - w) / 2;
  const midY = (target.top + target.bottom - h) / 2;
  const off = RING + GAP;
  const around = [target, ...bright.filter((r) => overlap(r, target) > 0)];
  const spots = around.flatMap((r) => {
    const xs = [midX, target.left, target.right - w];
    const ys = [midY, target.top, target.bottom - h];
    return [
      ...ys.map((y) => [r.right + off, y]),
      ...ys.map((y) => [r.left - off - w, y]),
      ...xs.map((x) => [x, r.top - off - h]),
      ...xs.map((x) => [x, r.bottom + off]),
    ];
  });
  let best = { x: 0, y: 0 };
  let bestCost = Infinity;
  for (const [px, py] of spots) {
    const x = clampX(px);
    const y = clampY(py);
    const bubble = { left: x, top: y, right: x + w, bottom: y + h };
    const covered = bright.reduce((sum, r) => sum + overlap(r, bubble), 60 * overlap(target, bubble));
    const cost = covered + 8 * Math.hypot(x - midX, y - midY);
    if (cost < bestCost - 1) {
      best = { x, y };
      bestCost = cost;
    }
  }
  return best;
}

/** A list or window that scrolls may hide part of the target. */
function bringIntoView(el: Element) {
  for (let box = el.parentElement; box; box = box.parentElement) {
    if (!/auto|scroll/.test(getComputedStyle(box).overflowY) || box.scrollHeight <= box.clientHeight + 1) continue;
    const r = el.getBoundingClientRect();
    const view = box.getBoundingClientRect();
    if (r.top < view.top || r.bottom > view.bottom) el.scrollIntoView({ block: 'center', inline: 'nearest' });
    return;
  }
}

/** Dims the match, lights up one thing, says what to do, and lets only that thing be used. */
export const TutorialCoach: React.FC<TutorialCoachProps> = ({
  step,
  total,
  title,
  text,
  target,
  also,
  mode,
  onNext,
  onExit,
}) => {
  const layerRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const [missing, setMissing] = useState(false);

  // The arena moves and animates on its own, so follow the target on every frame
  useLayoutEffect(() => {
    let frame = 0;
    let scrollTries = 40; // the page may still be opening
    let lostSince = performance.now();
    setMissing(false);
    const follow = () => {
      frame = requestAnimationFrame(follow);
      const layer = layerRef.current;
      const dim = dimRef.current;
      const ring = ringRef.current;
      const bubble = bubbleRef.current;
      if (!layer || !dim || !ring || !bubble || !layer.offsetWidth) return;
      const base = layer.getBoundingClientRect();
      const scale = base.width / layer.offsetWidth; // the whole page is zoomed to fit the screen
      const screenW = layer.offsetWidth;
      const screenH = layer.offsetHeight;
      const found = findTargets(target);
      const toBoard = (el: Element): Rect => {
        const r = el.getBoundingClientRect();
        return {
          left: (r.left - base.left) / scale,
          top: (r.top - base.top) / scale,
          right: (r.right - base.left) / scale,
          bottom: (r.bottom - base.top) / scale,
        };
      };
      const boxes = found.map(toBoard);
      const rect: Rect | null = boxes.length
        ? {
            left: Math.min(...boxes.map((r) => r.left)),
            top: Math.min(...boxes.map((r) => r.top)),
            right: Math.max(...boxes.map((r) => r.right)),
            bottom: Math.max(...boxes.map((r) => r.bottom)),
          }
        : null;
      const bright = findTargets(also).map(toBoard);
      // A bright full-screen page has no room beside it, so keep clear of what is on it instead
      const isPage = (r: Rect) => (r.right - r.left) * (r.bottom - r.top) > 0.9 * screenW * screenH;
      const keepClear = bright.some(isPage) ? findTargets(PAGE_CONTENT).map(toBoard) : bright;
      const now = performance.now();
      if (rect) lostSince = now;
      else if (target && now - lostSince > MISSING_AFTER_MS) setMissing(true);

      if (rect && scrollTries > 0) {
        scrollTries -= 1;
        bringIntoView(found[0]);
      }

      const lit = rect && {
        left: Math.max(3, rect.left - RING),
        top: Math.max(3, rect.top - RING),
        right: Math.min(screenW - 3, rect.right + RING),
        bottom: Math.min(screenH - 3, rect.bottom + RING),
      };
      if (lit) {
        ring.style.transform = `translate(${lit.left}px, ${lit.top}px)`;
        ring.style.width = `${lit.right - lit.left}px`;
        ring.style.height = `${lit.bottom - lit.top}px`;
      }
      ring.dataset.on = lit ? 'true' : 'false';
      dim.style.clipPath = dimPath(screenW, screenH, lit ? [lit, ...bright] : bright);
      const { x, y } = placeBubble(rect, keepClear, bubble.offsetWidth, bubble.offsetHeight, screenW, screenH);
      bubble.style.transform = `translate(${x}px, ${y}px)`;
      bubble.style.visibility = rect || !target || now - lostSince > 350 ? 'visible' : 'hidden';
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [step, target, also]);

  // Only the lit button and this bubble react
  useEffect(() => {
    const guard = (event: Event) => {
      const at = event.target instanceof Node ? event.target : null;
      const layer = layerRef.current;
      // Held upright, the arena asks to rotate the phone and this layer is hidden
      if (!layer || !layer.offsetWidth) return;
      if (at && layer.contains(at)) return;
      if (event instanceof KeyboardEvent && event.key === 'Tab') return;
      if (mode === 'tap' && at && findTargets(target).some((el) => el.contains(at))) return;
      event.stopImmediatePropagation();
      if (event.type !== 'touchstart' && event.cancelable) event.preventDefault();
      if (event.type === 'click') {
        ringRef.current?.animate?.([{ scale: '1' }, { scale: '1.05' }, { scale: '1' }], { duration: 260 });
      }
    };
    BLOCKED_EVENTS.forEach((type) => window.addEventListener(type, guard, { capture: true, passive: false }));
    return () => BLOCKED_EVENTS.forEach((type) => window.removeEventListener(type, guard, { capture: true }));
  }, [mode, target]);

  const showNext = mode === 'next' || missing;
  useEffect(() => {
    if (showNext) nextRef.current?.focus({ preventScroll: true });
  }, [showNext, step]);

  return createPortal(
    <div ref={layerRef} className="tut-coach">
      <div ref={dimRef} className="tut-dim" />
      <div ref={ringRef} className={`tut-ring ${mode === 'tap' ? 'tut-ring--tap' : ''}`} aria-hidden="true" />
      <div ref={bubbleRef} className="tut-bubble" role="region" aria-label="Tutorial">
        <div className="tut-bubble-top">
          <span>
            {step} / {total}
          </span>
          <button type="button" className="tut-exit" onClick={onExit} aria-label="Exit tutorial">
            <X />
          </button>
        </div>
        <div aria-live="polite">
          <h2>{title}</h2>
          <p>{text}</p>
        </div>
        {showNext ? (
          <button ref={nextRef} type="button" className="sbp-gold tut-next" onClick={onNext}>
            Next <ArrowRight />
          </button>
        ) : mode === 'tap' ? (
          <span className="tut-hint">
            <Pointer /> Tap the glowing spot
          </span>
        ) : (
          <span className="tut-wait" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        )}
      </div>
    </div>,
    document.body
  );
};
