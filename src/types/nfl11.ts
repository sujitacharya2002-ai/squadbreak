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
}

export interface Nfl11ScoreBreakdown {
  basePoints: number;
  powerBonusPoints: number;
  extraBonusPoints: number;
  totalScore: number;
  filledCount: number;
  isValidLineup: boolean;
  hasDuplicates: boolean;
  hotTeammateCount: number;
  hotTeammateSlotIds: Nfl11SlotId[];
  hotRequirementMet: boolean;
  canFinishMatch: boolean;
  activatedBonusPowerIds: Nfl11PowerCardId[];
  activatedTradePowerIds: Nfl11PowerCardId[];
}

export interface Nfl11SeatSummary {
  seatIndex: number;
  displayName: string;
  isBot: boolean;
  isHost: boolean;
  connected: boolean;
  filledCount: number;
  basePoints: number;
  powerBonusPoints: number;
  totalScore: number;
  hotTeammateCount: number;
  hotPlayerRevealed: boolean;
  activatedPowerCount: number;
  activatedBonusPowerCount: number;
  legendsCount: number;
  coins?: number;
  canFinish: boolean;
}

export interface Nfl11SnatchPending {
  attemptId: string;
  targetSeatIndex: number;
  targetName: string;
  snatchedPlayer: Nfl11Player;
  compatibleGiveSlotIds: Nfl11SlotId[];
  expiresAt: number;
}

export interface Nfl11SnatchResult {
  attemptId: string;
  initiatorSeatIndex: number;
  initiatorName: string;
  targetSeatIndex: number;
  targetName: string;
  success: boolean;
  timestamp: number;
  message: string;
  /** The cards that changed hands, for the two managers in the Snatch */
  snatchedPlayer?: Nfl11Player;
  givenPlayer?: Nfl11Player;
}

export interface Nfl11SnatchState {
  myUsed: boolean;
  requiredBonusPowers: number;
  activeBonusPowerCount: number;
  canActivate: boolean;
  buttonState: 'LOCKED' | 'PROGRESS' | 'READY' | 'USED';
  pending: Nfl11SnatchPending | null;
  latestResult: Nfl11SnatchResult | null;
}

export interface Nfl11MysteryState {
  revealedSlotIds: Nfl11SlotId[];
  drawnCard: Nfl11Player | null;
  pickedFromDiscardId: string | null;
  topDiscard: Nfl11Player | null;
  discardCount: number;
  deckCount: number;
  phase: 'DRAW' | 'SWAP_OR_DISCARD';
  shufflesRemaining: number;
  snatch: Nfl11SnatchState;
}

export interface Nfl11AuctionListing {
  player: Nfl11Player;
  minPrice: number;
}

export interface Nfl11AuctionDiscardListing {
  player: Nfl11Player;
  minPrice: number;
  discardedBySeat: number;
  discardedAt: number;
}

export interface Nfl11AuctionLot {
  lotId: string;
  lotNumber: number;
  source: 'DECK' | 'MARKET' | 'DISCARD';
  phase: 'BIDDING' | 'ASSIGN_SLOT';
  player: Nfl11Player;
  basePrice: number;
  minIncrement: number;
  currentBid: number;
  highestBidderSeat: number | null;
  highestBidderName: string | null;
  eligibleSeatIndices: number[];
  passedSeatIndices: number[];
  activeBidderSeatIndex: number | null;
  bidTurnExpiresAt: number;
  bidTurnDurationSec: number;
  winnerSeatIndex: number | null;
  nominatedBySeat: number | null;
  bidHistory: Array<{
    seatIndex: number;
    displayName: string;
    amount: number;
    timestamp: number;
  }>;
}

export interface Nfl11AuctionState {
  startingCoins: number;
  rarityPrices: Record<Nfl11Rarity, number>;
  myCoins: number;
  seatCoins: Record<number, number>;
  activeLot: Nfl11AuctionLot | null;
  nominatorSeatIndex: number;
  marketVersion: number;
  /** The full list was sent before, so marketListings is empty */
  marketUnchanged: boolean;
  marketListings: Nfl11AuctionListing[];
  /** Players of the full list who can't be picked any more */
  marketTakenIds: string[];
  discardMarket: Nfl11AuctionDiscardListing[];
  deckCount: number;
  rouletteUsed: boolean;
  rouletteCost: number;
  rouletteOptions: Nfl11Player[] | null;
  rouletteSessionId: string | null;
}

export interface Nfl11MatchRevealedSquad {
  seatIndex: number;
  displayName: string;
  slots: Nfl11LineupSlots;
  score: Nfl11ScoreBreakdown;
  activatedPowerIds: Nfl11PowerCardId[];
  hotPlayer: Nfl11Player | null;
  acquiredLegends: Nfl11Player[];
  finalRank: number;
}

export interface Nfl11MatchSnapshot {
  kind: 'nfl11';
  mode: Nfl11MatchMode;
  league: 'NFL';
  designatedProBowlSeason: number;
  targetScore: number;
  requiredHotTeammates: number;
  matchStartedAt: number;
  matchDurationSec: number;
  turnStartedAt: number;
  turnDurationSec: number;
  serverNow: number;
  turnNumber: number;
  activeSeatIndex: number;
  status: 'PLAYING' | 'ENDED';
  finishReason: string | null;
  winnerSeatIndex: number | null;
  mySeatIndex: number;
  mySlots: Nfl11LineupSlots;
  myHotPlayer: Nfl11Player | null;
  myHotPlayerRevealed: boolean;
  myActivatedPowerIds: Nfl11PowerCardId[];
  myPowerStatuses: Nfl11PowerCardStatus[];
  myScore: Nfl11ScoreBreakdown;
  availableLegends: Nfl11Player[];
  acquiredLegends: Nfl11Player[];
  seatSummaries: Nfl11SeatSummary[];
  mysteryState: Nfl11MysteryState | null;
  auctionState: Nfl11AuctionState | null;
  revealedSquads: Nfl11MatchRevealedSquad[] | null;
  logs: string[];
}
