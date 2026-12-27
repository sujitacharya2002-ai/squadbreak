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
 * It also sets --sb-safe-* (the margins that keep the board clear of a notch) and --cq-fix-* (see readContainerUnitFix).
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
let currentSafe = '';
const listeners = new Set<() => void>();

export interface SafeAreas {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/**
 * An iPhone held sideways reports the same wide margin on both sides, though only one side has the camera cutout.
 * Keep the cutout side clear and give the rest of the screen to the game.
 * `angle` is window.orientation: 90 puts the cutout on the left, -90 (or 270) on the right.
 */
export function trimSafeAreas(raw: SafeAreas, landscape: boolean, angle?: number): SafeAreas {
  if (!landscape || raw.left <= 0 || raw.right <= 0) return raw;
  const cutout = (inset: number) => inset * 0.85;
  // Still enough to clear the rounded corners
  const plain = (inset: number) => Math.min(inset, 20);
  return {
    top: raw.top,
    bottom: raw.bottom * 0.5,
    left: angle === -90 || angle === 270 ? plain(raw.left) : cutout(raw.left),
    right: angle === 90 ? plain(raw.right) : cutout(raw.right),
  };
}

function readSafeAreas(): SafeAreas {
  const style = getComputedStyle(document.documentElement);
  const px = (side: string) => parseFloat(style.getPropertyValue(`scroll-padding-${side}`)) || 0;
  return trimSafeAreas(
    { top: px('top'), right: px('right'), bottom: px('bottom'), left: px('left') },
    window.innerWidth > window.innerHeight,
    window.orientation
  );
}

/**
 * Some iPhone versions of Safari shrink cqw/cqh lengths by the page zoom, which made cards and bid buttons too small.
 * Returns what to multiply those lengths by inside an element with this extra `zoom`: 1 where the browser is right.
 */
function readContainerUnitFix(extraZoom: number): number {
  const box = document.createElement('div');
  box.style.cssText = `position:absolute;visibility:hidden;width:1000px;height:10px;zoom:${extraZoom};container-type:size`;
  const byUnit = document.createElement('div');
  byUnit.style.width = '100cqw';
  const byPercent = document.createElement('div');
  byPercent.style.width = '100%';
  box.append(byUnit, byPercent);
  document.body.append(box);
  const fix = byPercent.offsetWidth / byUnit.offsetWidth;
  box.remove();
  return Number.isFinite(fix) && Math.abs(fix - 1) > 0.01 ? fix : 1;
}

export function computeScreen(
  realWidth: number,
  realHeight: number,
  safe: SafeAreas = { top: 0, right: 0, bottom: 0, left: 0 }
): ScreenMetrics {
  const w = Math.max(1, realWidth - safe.left - safe.right);
  const h = Math.max(1, realHeight - safe.top - safe.bottom);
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
  const safe = readSafeAreas();
  const safeKey = [safe.top, safe.right, safe.bottom, safe.left].join();
  const next = computeScreen(window.innerWidth, window.innerHeight, safe);
  if (
    next.kind === current.kind &&
    next.zoom === current.zoom &&
    next.width === current.width &&
    next.height === current.height &&
    safeKey === currentSafe &&
    document.documentElement.dataset.screen
  ) {
    return;
  }
  current = next;
  currentSafe = safeKey;
  const root = document.documentElement;
  const [boardW, boardH] = next.kind === 'portrait' ? [390, next.height] : BOARDS[next.kind];
  root.dataset.screen = next.kind;
  root.style.setProperty('--z', String(next.zoom));
  root.style.setProperty('--vw', `${boardW / 100}px`);
  root.style.setProperty('--vh', `${boardH / 100}px`);
  root.style.setProperty('--sw', `${next.width / 100}px`);
  root.style.setProperty('--sh', `${next.height / 100}px`);
  for (const side of ['top', 'right', 'bottom', 'left'] as const) {
    root.style.setProperty(`--sb-safe-${side}`, `${safe[side] / next.zoom}px`);
  }
  // One for each extra zoom that index.css uses around sized containers
  root.style.setProperty('--cq-fix', String(readContainerUnitFix(1)));
  root.style.setProperty('--cq-fix-small', String(readContainerUnitFix(0.72)));
  root.style.setProperty('--cq-fix-large', String(readContainerUnitFix(1.25)));
  listeners.forEach((listener) => listener());
}

/** Safari on iPhone zooms in when a field with small text is tapped, and stays zoomed. This stops only that. */
function stopFieldZoom() {
  if (!/iPhone|iPad|iPod/.test(navigator.userAgent)) return;
  const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (viewport) viewport.content += ', maximum-scale=1';
}

/** Call once before the first render. */
export function startScreenScale() {
  stopFieldZoom();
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
