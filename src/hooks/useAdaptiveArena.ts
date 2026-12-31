import { useEffect, useMemo, useState, type RefObject } from 'react';
import { getScreen, onScreenChange } from '../lib/screenScale';
import { isCricketFormation } from '../data/cricketMatch';
import type { FormationSpec, Position } from '../data/gddData';

export interface FormationVisualRow {
  key: string;
  pos: Position;
  label: string;
  indices: number[];
  /** The spots on the line, when they are not all in one position */
  slots?: { pos: Position; index: number }[];
  /** Marks the line's part of the pitch with its label in this colour */
  zoneColor?: string;
}

const cricketLine = (key: string, label: string, zoneColor: string, spots: [Position, number][]): FormationVisualRow => ({
  key,
  pos: spots[0][0],
  label,
  zoneColor,
  indices: spots.map((_, i) => i),
  slots: spots.map(([pos, index]) => ({ pos, index })),
});

/**
 * A cricket squad in batting order. The top order is three batsmen, or two and the second keeper when there is one.
 * The other batsmen, the keeper and the all-rounders are the middle order, and the bowlers are the lower order.
 */
function getCricketRows({ slots }: FormationSpec): FormationVisualRow[] {
  const spots = (pos: Position, from: number, to = slots[pos]) =>
    Array.from({ length: to - from }, (_, i): [Position, number] => [pos, from + i]);
  const topBatsmen = 4 - slots.GK;
  return [
    cricketLine('TOP', 'Top order', '#FFD23F', [...spots('DEF', 0, topBatsmen), ...spots('GK', 1)]),
    cricketLine('MIDDLE', 'Middle order', '#7DD3FC', [...spots('DEF', topBatsmen), ...spots('GK', 0, 1), ...spots('MID', 0)]),
    cricketLine('LOWER', 'Lower order', '#5EEAD4', spots('ATK', 0)),
  ];
}

/** In a match, cricket's cards are 10% bigger than the size worked out for the pitch. */
export const CRICKET_CARD_SCALE = 1.1;

/** Players per line, for working out the card size. Cricket's three lines use the size soccer gets with four. */
export const getRowCounts = (rows: FormationVisualRow[]): number[] =>
  rows[0]?.zoneColor ? [1, 4, 2, 4] : rows.map((row) => row.indices.length);

/** Mystery Mode always shows GK, DEF, MID and ATT as four lines, however the formation splits its midfield. */
export const usesFourLines = (modeId?: string | null): boolean => modeId === 'mode-mystery';

export function getFormationVisualRows(
  formation: FormationSpec,
  fourLines = false
): FormationVisualRow[] {
  if (isCricketFormation(formation)) return getCricketRows(formation);

  const rows: FormationVisualRow[] = [
    {
      key: 'ATK',
      pos: 'ATK',
      label: 'ATT',
      indices: Array.from({ length: formation.slots.ATK }, (_, i) => i),
    },
  ];

  const midCount = formation.slots.MID;
  const subRows =
    !fourLines &&
    formation.midSubRows &&
    formation.midSubRows.length > 0 &&
    formation.midSubRows.reduce((s, n) => s + n, 0) === midCount
      ? formation.midSubRows
      : [midCount];

  let midOffset = 0;
  subRows.forEach((count, rowIdx) => {
    const indices = Array.from({ length: count }, (_, j) => midOffset + j);
    midOffset += count;
    rows.push({
      key: subRows.length > 1 ? `MID-sub-${rowIdx}` : 'MID',
      pos: 'MID',
      label: 'MID',
      indices,
    });
  });

  rows.push(
    {
      key: 'DEF',
      pos: 'DEF',
      label: 'DEF',
      indices: Array.from({ length: formation.slots.DEF }, (_, i) => i),
    },
    {
      key: 'GK',
      pos: 'GK',
      label: 'GK',
      indices: Array.from({ length: formation.slots.GK }, (_, i) => i),
    }
  );

  return rows;
}

export type ArenaLayoutMode =
  | 'desktop'
  | 'compact'
  | 'mobile-landscape'
  | 'mobile-portrait';

export interface AdaptiveArenaState {
  mode: ArenaLayoutMode;
  width: number;
  height: number;
  aspectRatio: number;
  isPortrait: boolean;
  isLandscape: boolean;
  isMobilePortrait: boolean;
  isMobileLandscape: boolean;
  isCompact: boolean;
  isDesktop: boolean;
  isLargeScreen: boolean;
  isUltrawide: boolean;
  isCoarsePointer: boolean;
}

function readViewportMetrics() {
  if (typeof window === 'undefined') {
    return {
      width: 1440,
      height: 900,
      isCoarsePointer: false,
    };
  }

  const screen = getScreen();
  const width = Math.round(screen.width);
  const height = Math.round(screen.height);
  const isCoarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  return { width, height, isCoarsePointer };
}

export function classifyArenaLayout(width: number, height: number): ArenaLayoutMode {
  const isLandscape = width > height;

  // Dedicated Mobile Landscape (e.g. 667x375, 844x390, 932x430, very short landscape windows)
  if (isLandscape && height < 480) {
    return 'mobile-landscape';
  }

  // Dedicated Portrait Phone Arena (320px..719px wide, e.g. 320x568..430x932 & narrow split panes)
  if (width < 720) {
    return 'mobile-portrait';
  }

  // Compact 3-Column Split Arena (tablets 768x1024+, AI Studio preview panes, smaller laptops)
  if (width < 1180 || height < 660) {
    return 'compact';
  }

  // Full Desktop & Large Monitor 3-Column Split Arena (1280x720+, 1366x768, 1440x900, 1920..3840)
  return 'desktop';
}

function buildArenaState(): AdaptiveArenaState {
  const { width, height, isCoarsePointer } = readViewportMetrics();
  const mode = classifyArenaLayout(width, height);
  const aspectRatio = height > 0 ? width / height : 1.6;
  const isLandscape = width > height;

  return {
    mode,
    width,
    height,
    aspectRatio,
    isPortrait: !isLandscape,
    isLandscape,
    isMobilePortrait: mode === 'mobile-portrait',
    isMobileLandscape: mode === 'mobile-landscape',
    isCompact: mode === 'compact',
    isDesktop: mode === 'desktop',
    isLargeScreen: width >= 1920,
    isUltrawide: aspectRatio >= 2.05 && width >= 1920,
    isCoarsePointer,
  };
}

/**
 * Permanent viewport-aware layout classifier for all SquadBreak arenas & views.
 * Reacts to window resizes, mobile browser chrome height changes (visualViewport),
 * browser zoom levels, and device orientation changes.
 */
export function useAdaptiveArena(): AdaptiveArenaState {
  const [state, setState] = useState<AdaptiveArenaState>(() => buildArenaState());

  useEffect(() => {
    return onScreenChange(() => setState(buildArenaState()));
  }, []);

  return state;
}

export interface FormationSizingConfig {
  /** Number of cards in each visual row (e.g. [3, 3, 4, 1] for 4-3-3, [3, 2] for NBA) */
  rowCounts: number[];
  /** Card width / height ratio (default 5/7 = 0.7143) */
  cardAspectRatio?: number;
  /** Left horizontal inset reserved for floating overlays inside the pitch */
  reservedLeft?: number;
  /** Right horizontal inset reserved for floating overlays inside the pitch */
  reservedRight?: number;
  /** Top vertical inset reserved for floating micro-HUD or padding */
  reservedTop?: number;
  /** Bottom vertical inset reserved for goal line padding */
  reservedBottom?: number;
  /** Height of optional per-row position label (e.g. ATTACKERS / MIDFIELDERS) */
  rowHeaderHeight?: number;
  /** Minimum card width floor in px */
  minCardWidth?: number;
  /** Maximum card width cap in px (scales up dynamically on large monitors) */
  maxCardWidth?: number;
  /** Let neighbouring rows interlock when their cards sit in different columns (see FormationRows) */
  interlock?: boolean;
  /** Width taken by the zone names beside interlocking lines */
  sideTab?: number;
  /** Makes the cards this many times bigger, for lines that have room to spare */
  cardScale?: number;
}

/** How much of the pitch width a line of 1, 2, 3, 4 or 5 players spreads across */
export function getRowTrackFraction(count: number): number {
  return count <= 1 ? 1 : count === 2 ? 0.58 : count === 3 ? 0.8 : count === 4 ? 0.94 : 1;
}

/** Widest card for which no two cards touch when row centres are spread evenly over the stage. */
function largestInterlockingWidth(
  rowCounts: number[],
  width: number,
  height: number,
  colGap: number,
  aspect: number,
  cap: number
): number {
  const clearance = 5;
  for (let w = Math.floor(cap); w > 20; w -= 1) {
    const h = w / aspect;
    const pitch = (height - h) / Math.max(1, rowCounts.length - 1);
    const rows = rowCounts.map((n) => {
      const track = getRowTrackFraction(n) * width;
      const free = (track - n * w) / (n + 1);
      const step = w + Math.max(colGap, free);
      return { fits: n * w + (n - 1) * colGap <= track, xs: Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step) };
    });
    const clear = rows.every(
      (row, r) =>
        row.fits &&
        rows.slice(r + 1).every(
          (other, k) =>
            (k + 1) * pitch >= h + clearance ||
            row.xs.every((x) => other.xs.every((ox) => Math.abs(x - ox) >= w + clearance))
        )
    );
    if (clear) return w;
  }
  return 20;
}

export interface ComputedFormationSize {
  cardWidth: number;
  cardHeight: number;
  colGap: number;
  rowGap: number;
  showRowLabels: boolean;
  isTight: boolean;
  containerWidth: number;
  containerHeight: number;
}

/**
 * Formation-aware dynamic player card sizing hook powered by ResizeObserver.
 * Guarantees all cards in any formation (4-row, 5-row, 3-wide, 5-wide, NBA 2-row, or future sports)
 * fit cleanly inside the measured pitch/court container with crisp 5:7 proportions and zero clipping.
 */
export function useFormationCardSize(
  containerRef: RefObject<HTMLElement | null>,
  config: FormationSizingConfig
): ComputedFormationSize {
  const {
    rowCounts,
    cardAspectRatio = 5 / 7,
    reservedLeft = 0,
    reservedRight = 0,
    reservedTop = 0,
    reservedBottom = 0,
    rowHeaderHeight = 12,
    minCardWidth = 38,
    maxCardWidth = 140,
    interlock = false,
    sideTab = 0,
    cardScale = 1,
  } = config;

  const [box, setBox] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  // The result page takes the pitch away, and a rematch brings a new one to measure
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => setEl(containerRef.current));

  useEffect(() => {
    if (!el) return;

    const measure = () => {
      const w = Math.floor(el.clientWidth);
      const h = Math.floor(el.clientHeight);
      setBox((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };

    measure();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const w = Math.floor(entry.contentRect.width);
          const h = Math.floor(entry.contentRect.height);
          setBox((prev) =>
            prev.width === w && prev.height === h ? prev : { width: w, height: h }
          );
        }
      });
      ro.observe(el);
      return () => ro.disconnect();
    }

    window.addEventListener('resize', measure, { passive: true });
    return () => window.removeEventListener('resize', measure);
  }, [el]);

  const rowSignature = rowCounts.join(',');

  return useMemo(() => {
    const rows = Math.max(1, rowCounts.length);
    const maxInRow = Math.max(1, ...rowCounts);

    // Fallback before first measurement
    const cw = box.width > 0 ? box.width : 640;
    const ch = box.height > 0 ? box.height : 520;

    const availW = Math.max(160, cw - reservedLeft - reservedRight);
    const availH = Math.max(180, ch - reservedTop - reservedBottom);

    const isTight = availH < 340 || availW < 340;
    const showRowLabels = rowHeaderHeight > 0 && availH >= 320;
    const effectiveLabelH = showRowLabels ? rowHeaderHeight : 0;

    // Fluid gaps proportional to available stage space (reserves clean separation without shrinking cards)
    const colGap = availW >= 1200 ? 12 : availW >= 720 ? 9 : availW >= 420 ? 6 : 4;
    const rowGap = availH >= 900 ? 10 : availH >= 640 ? 7 : availH >= 480 ? 5 : availH >= 380 ? 4 : 3;

    const maxWByWidth = (availW - (maxInRow - 1) * colGap) / maxInRow;
    const maxHByHeight =
      (availH - rows * effectiveLabelH - (rows - 1) * rowGap) / rows;
    const maxWByHeight = maxHByHeight * cardAspectRatio;

    // Allow larger card ceilings automatically on full arena canvases & large/4K monitors
    const dynamicMaxCap =
      cw >= 2000
        ? Math.max(maxCardWidth, 240)
        : cw >= 1400
        ? Math.max(maxCardWidth, 204)
        : cw >= 1000
        ? Math.max(maxCardWidth, 174)
        : maxCardWidth;

    const rawWidth = interlock
      ? largestInterlockingWidth(rowCounts, cw - sideTab, ch - 12, colGap, cardAspectRatio, dynamicMaxCap)
      : Math.min(maxWByWidth, maxWByHeight, dynamicMaxCap);
    // Never force cards wider than the measured pitch: a min-width floor above
    // available space is what makes slots overlap on short landscape phones.
    const fittedWidth = Math.max(1, Math.round(Math.floor(rawWidth) * cardScale));
    const cardWidth =
      fittedWidth < minCardWidth ? fittedWidth : Math.max(minCardWidth, fittedWidth);
    const cardHeight = Math.round(cardWidth / cardAspectRatio);

    return {
      cardWidth,
      cardHeight,
      colGap,
      rowGap,
      showRowLabels,
      isTight,
      containerWidth: cw,
      containerHeight: ch,
    };
  }, [
    box.width,
    box.height,
    rowSignature,
    cardAspectRatio,
    reservedLeft,
    reservedRight,
    reservedTop,
    reservedBottom,
    rowHeaderHeight,
    minCardWidth,
    maxCardWidth,
    interlock,
    sideTab,
    cardScale,
  ]);
}
