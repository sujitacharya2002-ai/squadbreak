import type { TriviaMatchSnapshotState } from './multiplayer';

/** What the shared match arena needs to know about a player, whatever the sport. */
export interface SquadPlayer {
  player_id: string;
  player_name: string;
  eligible_positions: readonly string[];
  franchise_name: string | null;
  franchise_abbreviation: string;
  nationality: string;
  rarity: 'BRONZE' | 'SILVER' | 'GOLD' | 'ELITE' | 'LEGEND';
  base_points: 1 | 3 | 5 | 7 | 10;
  overall: number;
  is_active: boolean;
  is_legend: boolean;
  jersey_number?: number | null;
}

export type SquadSlots = Record<string, SquadPlayer | null>;

export interface SquadSlotDef {
  id: string;
  label: string;
  shortLabel: string;
}

export interface SquadPowerDef {
  id: string;
  name: string;
  category: 'BONUS' | 'TRADE';
  requirementText: string;
  rewardLabel: string;
  bonusPoints: number;
  description: string;
}

export interface SquadPowerStatus {
  id: string;
  state: 'LOCKED' | 'IN_PROGRESS' | 'READY' | 'ACTIVATED';
  current: number;
  target: number;
  progressLabel: string;
  canActivate: boolean;
}

export interface SquadScore {
  basePoints: number;
  powerBonusPoints: number;
  totalScore: number;
  filledCount: number;
  isValidLineup: boolean;
  hotTeammateCount: number;
  hotTeammateSlotIds: string[];
  hotRequirementMet: boolean;
  canFinishMatch: boolean;
}

export interface SquadSeat {
  seatIndex: number;
  displayName: string;
  totalScore: number;
  hotTeammateCount: number;
  coins?: number;
}

export interface SquadListing {
  player: SquadPlayer;
  minPrice: number;
}

export interface SquadLot {
  lotId: string;
  phase: 'BIDDING' | 'ASSIGN_SLOT';
  player: SquadPlayer;
  basePrice: number;
  minIncrement: number;
  currentBid: number;
  highestBidderSeat: number | null;
  eligibleSeatIndices: number[];
  passedSeatIndices: number[];
  activeBidderSeatIndex: number | null;
  bidTurnExpiresAt: number;
  bidTurnDurationSec: number;
  winnerSeatIndex: number | null;
}

export interface SquadAuction {
  myCoins: number;
  activeLot: SquadLot | null;
  nominatorSeatIndex: number;
  marketListings: SquadListing[];
  discardMarket: SquadListing[];
  deckCount: number;
  rouletteUsed: boolean;
  rouletteCost: number;
  rouletteOptions: SquadPlayer[] | null;
  rouletteSessionId: string | null;
}

export interface SquadSnatch {
  requiredBonusPowers: number;
  activeBonusPowerCount: number;
  canActivate: boolean;
  buttonState: 'LOCKED' | 'PROGRESS' | 'READY' | 'USED';
  pending: {
    attemptId: string;
    targetSeatIndex: number;
    targetName: string;
    snatchedPlayer: SquadPlayer;
    compatibleGiveSlotIds: string[];
    expiresAt: number;
  } | null;
  latestResult: {
    attemptId: string;
    initiatorSeatIndex: number;
    initiatorName: string;
    targetSeatIndex: number;
    targetName: string;
    success: boolean;
    timestamp: number;
    message: string;
    snatchedPlayer?: SquadPlayer;
    givenPlayer?: SquadPlayer;
  } | null;
}

export interface SquadMystery {
  revealedSlotIds: string[];
  drawnCard: SquadPlayer | null;
  pickedFromDiscardId: string | null;
  topDiscard: SquadPlayer | null;
  deckCount: number;
  shufflesRemaining: number;
  /** Only in sports that have Snatch */
  snatch?: SquadSnatch;
}

/** The part of an NBA or NFL match that the shared arena draws. */
export interface SquadMatch {
  mode: 'MYSTERY' | 'AUCTION' | 'TRIVIA';
  targetScore: number;
  requiredHotTeammates: number;
  matchStartedAt: number;
  /** Null for a match without a clock */
  matchDurationSec: number | null;
  turnStartedAt: number;
  turnDurationSec: number;
  serverNow: number;
  activeSeatIndex: number;
  status: 'PLAYING' | 'ENDED';
  finishReason: string | null;
  winnerSeatIndex: number | null;
  mySeatIndex: number;
  mySlots: SquadSlots;
  myHotPlayer: SquadPlayer | null;
  myHotPlayerRevealed: boolean;
  myPowerStatuses: SquadPowerStatus[];
  myScore: SquadScore;
  availableLegends: SquadPlayer[];
  seatSummaries: SquadSeat[];
  mysteryState: SquadMystery | null;
  auctionState: SquadAuction | null;
  /** Only in sports that have Trivia */
  triviaState?: TriviaMatchSnapshotState<SquadPlayer> | null;
  revealedSquads: Array<{
    seatIndex: number;
    displayName: string;
    slots: SquadSlots;
    score: SquadScore;
  }> | null;
}
