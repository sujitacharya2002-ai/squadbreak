/**
 * SquadBreak Multiplayer — NBA 10-Slot Basketball Types
 * Kept strictly isolated from Soccer and Cricket types.
 */

export type Nba10Position = 'PG' | 'SG' | 'SF' | 'PF' | 'C';

export type Nba10SlotId =
  | 'PG'
  | 'SG'
  | 'G'
  | 'SF'
  | 'PF'
  | 'F'
  | 'C'
  | 'UTIL1'
  | 'UTIL2'
  | 'UTIL3';

export type Nba10Conference = 'EAST' | 'WEST';

export type Nba10Rarity = 'BRONZE' | 'SILVER' | 'GOLD' | 'ELITE' | 'LEGEND';

export type Nba10PowerCardId =
  | 'ALL_STARS'
  | 'CONFERENCE'
  | 'CLUBSIDE'
  | 'GOLDEN_HOOPS'
  | 'ELITEMAN'
  | 'BACKCOURT_KINGS'
  | 'FRONTCOURT_FORCE'
  | 'FRANCHISE_TOUR';

export type Nba10PowerCategory = 'BONUS' | 'TRADE';

export type Nba10PowerVisualState =
  | 'LOCKED'
  | 'IN_PROGRESS'
  | 'READY'
  | 'ACTIVATED';

export type Nba10MatchMode = 'MYSTERY' | 'AUCTION' | 'TRIVIA';

export type Nba10AvatarType = 'PG_HANDLER' | 'SG_SHOOTER' | 'SF_WING' | 'PF_FORWARD' | 'C_INTERIOR';

export interface Nba10SlotDef {
  id: Nba10SlotId;
  label: string;
  shortLabel: string;
  row: 1 | 2 | 3;
  eligiblePositions: readonly Nba10Position[];
}

export interface Nba10FranchiseDef {
  franchise_id: string;
  franchise_name: string;
  franchise_abbreviation: string;
  conference: Nba10Conference;
  city: string;
}

export interface Nba10Player {
  player_id: string;
  player_name: string;
  sport: 'basketball';
  league: 'NBA';
  primary_position: Nba10Position;
  eligible_positions: Nba10Position[];
  /** Null for retired Legends so they never carry fictional current franchises. */
  franchise_id: string | null;
  franchise_name: string | null;
  franchise_abbreviation: string;
  conference: Nba10Conference | null;
  nationality: string;
  age: number;
  rarity: Nba10Rarity;
  base_points: 1 | 3 | 5 | 7 | 10;
  is_active: boolean;
  is_legend: boolean;
  all_star_seasons: number[];
  avatar_type: Nba10AvatarType;
  overall: number;
}

export type Nba10LineupSlots = Record<Nba10SlotId, Nba10Player | null>;

export interface Nba10PowerCardDef {
  id: Nba10PowerCardId;
  name: string;
  category: Nba10PowerCategory;
  requirementText: string;
  rewardLabel: string;
  bonusPoints: number;
  targetCount: number;
  description: string;
  accentColor: string;
}

export interface Nba10PowerCardStatus {
  id: Nba10PowerCardId;
  state: Nba10PowerVisualState;
  current: number;
  target: number;
  progressLabel: string;
  /** Conference card displays separate East and West counters. */
  eastCount?: number;
  westCount?: number;
  qualifyingSlotIds: Nba10SlotId[];
  /** For Clubside: franchise IDs with 3+ active players. */
  qualifyingFranchiseIds?: string[];
  /** For Franchise Tour: unique active franchise count. */
  distinctFranchiseCount?: number;
  /** Whether the activation requirement is currently met (and not yet used). */
  canActivate: boolean;
}
