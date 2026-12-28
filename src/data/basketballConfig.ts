import type { NbaPosition } from '../types/nba2k.ts';
import type { SharedSportModeId } from './sportsConfig.ts';

export interface BasketballSlotBlueprint {
  position: NbaPosition;
  title: string;
  role: string;
  accentColor: string;
}

export interface BasketballDesignNote {
  id: 'game-rules' | 'power-cards';
  title: string;
  statusLabel: string;
  summary: string;
  plannedItems: readonly string[];
}

export const BASKETBALL_MODE_IDS: readonly SharedSportModeId[] = [
  'mode-auction',
  'mode-mystery',
  'mode-trivia',
] as const;

export const BASKETBALL_STARTING_FIVE_BLUEPRINT: readonly BasketballSlotBlueprint[] = [
  { position: 'PG', title: 'Point Guard', role: 'Floor General', accentColor: '#38BDF8' },
  { position: 'SG', title: 'Shooting Guard', role: 'Perimeter Scorer', accentColor: '#F43F5E' },
  { position: 'SF', title: 'Small Forward', role: 'Two-Way Wing', accentColor: '#F59E0B' },
  { position: 'PF', title: 'Power Forward', role: 'Stretch Four', accentColor: '#2EE8B5' },
  { position: 'C', title: 'Center', role: 'Paint Anchor', accentColor: '#C084FC' },
] as const;

/**
 * Basketball shares the core 3 multiplayer modes (Auction, Mystery, Trivia).
 * Detailed game rules and power cards are intentionally left open to design next.
 */
export const BASKETBALL_DESIGN_NOTES: readonly BasketballDesignNote[] = [
  {
    id: 'game-rules',
    title: 'Game Rules',
    statusLabel: 'Designing next',
    summary:
      'Scoring rules, finish conditions, turn timers, and league filters will be finalized together next.',
    plannedItems: [
      'Starting Five scoring & tier thresholds',
      'Auction budget & bidding increments',
      'Trivia question bank & hint structure',
    ],
  },
  {
    id: 'power-cards',
    title: 'Power Cards',
    statusLabel: 'Designing next',
    summary:
      'Basketball-specific bonus and legend-trade power cards are queued for the next design pass.',
    plannedItems: [
      'Teammate / franchise trade rules',
      'Era & conference bonus cards',
      'All-Star / elite lineup triggers',
    ],
  },
] as const;
