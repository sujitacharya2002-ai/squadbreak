import { AUCTION_POWER_CARD_ART } from '../components/PowerTradingCard';

const PITCH_AND_SHELL = [
  '/assets/squadbreak/stadium-night.jpg',
  '/src/assets/images/dark_night_stadium_pitch_1797199464105.jpg',
];

const warmed = new Set<string>();

/** Decode key arena artwork during the formation screen so kickoff does not pop images in. */
export function preloadArenaAssets(): void {
  if (typeof window === 'undefined') return;
  const urls = [...PITCH_AND_SHELL, ...Object.values(AUCTION_POWER_CARD_ART)];
  for (const src of urls) {
    if (!src || warmed.has(src)) continue;
    warmed.add(src);
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
  }
}
