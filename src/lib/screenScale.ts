/**
 * One look on every screen.
 *
 * The game is drawn on one of three boards and the whole page is zoomed to fit the real screen, so text, cards,
 * buttons and boxes keep the same proportions everywhere:
 *   wide      1280x720  laptops, monitors, TVs and tablets
 *   phone      844x390  phones held sideways, and any window where the wide board would make text too small
 *   portrait   390      phones held upright (home and lobby; the match asks you to rotate)
 *
 * On <html> this sets data-screen, --z (the zoom), --vw/--vh (1% of the board) and --sw/--sh (1% of the full screen,
 * in board pixels). Style with those instead of vw/dvh and @media width queries, which see the unzoomed screen.
 */
export type ScreenKind = 'wide' | 'phone' | 'portrait';

export interface ScreenMetrics {
  kind: ScreenKind;
  zoom: number;
  /** Full screen size in board pixels: at least the board's own size. */
  width: number;
  height: number;
}

const BOARDS = { wide: [1280, 720], phone: [844, 390] } as const;
/** Below this the wide board's small text gets hard to read. */
const MIN_WIDE_ZOOM = 0.78;
const PHONE_MAX_HEIGHT = 520;

let current: ScreenMetrics = { kind: 'wide', zoom: 1, width: 1280, height: 720 };
const listeners = new Set<() => void>();

function readSafeAreas(): { x: number; y: number } {
  const style = getComputedStyle(document.documentElement);
  const px = (name: string) => parseFloat(style.getPropertyValue(name)) || 0;
  return {
    x: px('scroll-padding-left') + px('scroll-padding-right'),
    y: px('scroll-padding-top') + px('scroll-padding-bottom'),
  };
}

export function computeScreen(
  realWidth: number,
  realHeight: number,
  safe: { x: number; y: number } = { x: 0, y: 0 }
): ScreenMetrics {
  const w = Math.max(1, realWidth - safe.x);
  const h = Math.max(1, realHeight - safe.y);
  const fit = ([bw, bh]: readonly [number, number]) => Math.min(w / bw, h / bh);

  let kind: ScreenKind = 'wide';
  let zoom = fit(BOARDS.wide);
  if (realHeight > realWidth) {
    kind = 'portrait';
    zoom = Math.min(w / 390, 1.6);
  } else if (realHeight <= PHONE_MAX_HEIGHT || zoom < MIN_WIDE_ZOOM) {
    kind = 'phone';
    zoom = fit(BOARDS.phone);
  }
  return { kind, zoom, width: realWidth / zoom, height: realHeight / zoom };
}

function apply() {
  const next = computeScreen(window.innerWidth, window.innerHeight, readSafeAreas());
  if (
    next.kind === current.kind &&
    next.zoom === current.zoom &&
    next.width === current.width &&
    next.height === current.height &&
    document.documentElement.dataset.screen
  ) {
    return;
  }
  current = next;
  const root = document.documentElement;
  const [boardW, boardH] = next.kind === 'portrait' ? [390, next.height] : BOARDS[next.kind];
  root.dataset.screen = next.kind;
  root.style.setProperty('--z', String(next.zoom));
  root.style.setProperty('--vw', `${boardW / 100}px`);
  root.style.setProperty('--vh', `${boardH / 100}px`);
  root.style.setProperty('--sw', `${next.width / 100}px`);
  root.style.setProperty('--sh', `${next.height / 100}px`);
  listeners.forEach((listener) => listener());
}

/** Call once before the first render. */
export function startScreenScale() {
  apply();
  let frame = 0;
  const schedule = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(apply);
  };
  // Phones settle on their final size a moment after rotating or entering full screen
  const settle = () => {
    schedule();
    window.setTimeout(schedule, 160);
    window.setTimeout(schedule, 400);
  };
  window.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('orientationchange', settle, { passive: true });
  document.addEventListener('fullscreenchange', settle);
  document.addEventListener('webkitfullscreenchange', settle);
}

export const getScreen = (): ScreenMetrics => current;

export function onScreenChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
