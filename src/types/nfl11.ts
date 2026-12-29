/**
 * SquadBreak Multiplayer — NFL Starting 11 American Football Types
 * Kept strictly isolated from Soccer, Cricket, and NBA types.
 */

export type Nfl11Position = 'QB' | 'RB' | 'WR' | 'TE' | 'DL' | 'LB' | 'CB' | 'S' | 'K';

export type Nfl11SlotId =
  | 'QB'
  | 'RB1'
  | 'RB2'
  | 'WR1'
  | 'WR2'
  | 'TE'
  | 'DL'
  | 'LB'
  | 'CB'
  | 'S'
  | 'K';

export type Nfl11Conference = 'AFC' | 'NFC';

export type Nfl11Division =
  | 'AFC East'
  | 'AFC North'
  | 'AFC South'
  | 'AFC West'
  | 'NFC East'
  | 'NFC North'
  | 'NFC South'
  | 'NFC West';

export type Nfl11Rarity = 'BRONZE' | 'SILVER' | 'GOLD' | 'ELITE' | 'LEGEND';

export type Nfl11PowerCardId =
  | 'PRO_BOWL'
  | 'CONFERENCE'
  | 'CLUBSIDE'
  | 'GOLDEN_GRIDIRON'
  | 'ELITEMAN'
  | 'TOUCHDOWN_DUO'
  | 'IRON_DEFENSE'
  | 'FRANCHISE_TOUR';

export type Nfl11PowerCategory = 'BONUS' | 'TRADE';

export type Nfl11PowerVisualState =
  | 'LOCKED'
  | 'IN_PROGRESS'
  | 'READY'
  | 'ACTIVATED';

export type Nfl11MatchMode = 'MYSTERY' | 'AUCTION';

export type Nfl11AvatarType =
  | 'QB_PASSER'
  | 'RB_RUNNER'
  | 'WR_RECEIVER'
  | 'TE_POWER'
  | 'DL_RUSHER'
  | 'LB_DEFENDER'
  | 'CB_CORNER'
  | 'S_SAFETY'
  | 'K_KICKER';

export type Nfl11UnitGroup = 'OFFENSE' | 'DEFENSE' | 'SPECIAL';

export interface Nfl11SlotDef {
  id: Nfl11SlotId;
  label: string;
  shortLabel: string;
  unit: Nfl11UnitGroup;
  row: 1 | 2 | 3 | 4;
  eligiblePosition: Nfl11Position;
}

export interface Nfl11FranchiseDef {
  franchise_id: string;
  franchise_name: string;
  franchise_abbreviation: string;
  conference: Nfl11Conference;
  division: Nfl11Division;
}

export interface Nfl11Player {
  player_id: string;
  player_name: string;
  sport: 'american_football';
  league: 'NFL';
  primary_position: Nfl11Position;
  eligible_positions: Nfl11Position[];
  /** Null for retired Legends so they never carry fictional current franchises. */
  franchise_id: string | null;
  franchise_name: string | null;
  franchise_abbreviation: string;
  conference: Nfl11Conference | null;
  division: Nfl11Division | null;
  age: number;
  nationality: string;
  rarity: Nfl11Rarity;
  base_points: 1 | 3 | 5 | 7 | 10;
  is_active: boolean;
  is_legend: boolean;
  pro_bowl_seasons: number[];
  avatar_type: Nfl11AvatarType;
  overall: number;
  jersey_number?: number | null;
}

export type Nfl11LineupSlots = Record<Nfl11SlotId, Nfl11Player | null>;

export interface Nfl11PowerCardDef {
  id: Nfl11PowerCardId;
  name: string;
  category: Nfl11PowerCategory;
  requirementText: string;
  rewardLabel: string;
  bonusPoints: number;
  targetCount: number;
  description: string;
  accentColor: string;
}

export interface Nfl11PowerCardStatus {
  id: Nfl11PowerCardId;
  state: Nfl11PowerVisualState;
  current: number;
  target: number;
  progressLabel: string;
  afcCount?: number;
  nfcCount?: number;
  qbReady?: boolean;
  wrReady?: boolean;
  qualifyingSlotIds: Nfl11SlotId[];
  qualifyingFranchiseIds?: string[];
  distinctFranchiseCount?: number;
  canActivate: boolean;
  /** Permanently sacrificed via Power Flip */
  flipped?: boolean;
}
