/**
 * SquadBreak Multiplayer — NBA 10-Slot Basketball Types
 * Kept strictly isolated from Soccer and Cricket types.
 */
import type { TriviaMatchSnapshotState } from './multiplayer.ts';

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

export interface Nba10ScoreBreakdown {
  basePoints: number;
  powerBonusPoints: number;
  extraBonusPoints: number;
  totalScore: number;
  filledCount: number;
  isValidLineup: boolean;
  hasDuplicates: boolean;
  hotTeammateCount: number;
  hotTeammateSlotIds: Nba10SlotId[];
  hotRequirementMet: boolean;
  canFinishMatch: boolean;
  activatedBonusPowerIds: Nba10PowerCardId[];
  activatedTradePowerIds: Nba10PowerCardId[];
}

export interface Nba10SeatSummary {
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
  legendsCount: number;
  coins?: number;
  canFinish: boolean;
}

export interface Nba10MysteryState {
  /** Which of MY 10 slots have had their identity revealed. */
  revealedSlotIds: Nba10SlotId[];
  drawnCard: Nba10Player | null;
  pickedFromDiscardId: string | null;
  topDiscard: Nba10Player | null;
  discardCount: number;
  deckCount: number;
  phase: 'DRAW' | 'SWAP_OR_DISCARD';
  shufflesRemaining: number;
}

export interface Nba10AuctionListing {
  player: Nba10Player;
  minPrice: number;
}

export interface Nba10AuctionDiscardListing {
  player: Nba10Player;
  minPrice: number;
  discardedBySeat: number;
  discardedAt: number;
}

export interface Nba10AuctionLot {
  lotId: string;
  lotNumber: number;
  source: 'DECK' | 'MARKET' | 'DISCARD';
  phase: 'BIDDING' | 'ASSIGN_SLOT';
  player: Nba10Player;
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

export interface Nba10AuctionState {
  startingCoins: number;
  rarityPrices: Record<Nba10Rarity, number>;
  myCoins: number;
  seatCoins: Record<number, number>;
  activeLot: Nba10AuctionLot | null;
  nominatorSeatIndex: number;
  marketVersion: number;
  /** The list is the same as the last one sent, so marketListings is empty */
  marketUnchanged: boolean;
  marketListings: Nba10AuctionListing[];
  discardMarket: Nba10AuctionDiscardListing[];
  deckCount: number;
  rouletteUsed: boolean;
  rouletteCost: number;
  rouletteOptions: Nba10Player[] | null;
  rouletteSessionId: string | null;
}

export interface Nba10MatchRevealedSquad {
  seatIndex: number;
  displayName: string;
  slots: Nba10LineupSlots;
  score: Nba10ScoreBreakdown;
  activatedPowerIds: Nba10PowerCardId[];
  hotPlayer: Nba10Player | null;
  acquiredLegends: Nba10Player[];
  finalRank: number;
}

export interface Nba10MatchSnapshot {
  kind: 'nba10';
  mode: Nba10MatchMode;
  league: 'NBA';
  designatedAllStarSeason: number;
  targetScore: number;
  requiredHotTeammates: number;
  matchStartedAt: number;
  /** Null in Trivia: only its questions are timed. */
  matchDurationSec: number | null;
  turnStartedAt: number;
  turnDurationSec: number;
  serverNow: number;
  turnNumber: number;
  activeSeatIndex: number;
  status: 'PLAYING' | 'ENDED';
  finishReason: string | null;
  winnerSeatIndex: number | null;
  mySeatIndex: number;
  mySlots: Nba10LineupSlots;
  myHotPlayer: Nba10Player | null;
  myHotPlayerRevealed: boolean;
  myActivatedPowerIds: Nba10PowerCardId[];
  myPowerStatuses: Nba10PowerCardStatus[];
  myScore: Nba10ScoreBreakdown;
  myPendingTradePowerId: 'CLUBSIDE' | 'GOLDEN_HOOPS' | null;
  availableLegends: Nba10Player[];
  acquiredLegends: Nba10Player[];
  seatSummaries: Nba10SeatSummary[];
  mysteryState: Nba10MysteryState | null;
  auctionState: Nba10AuctionState | null;
  triviaState: TriviaMatchSnapshotState<Nba10Player> | null;
  revealedSquads: Nba10MatchRevealedSquad[] | null;
  logs: string[];
}
