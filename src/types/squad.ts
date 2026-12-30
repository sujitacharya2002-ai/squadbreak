import type { TriviaMatchSnapshotState } from './multiplayer.ts';
import type { MysteryFinalObjectiveStatus } from '../config/mysteryObjectives.ts';

export type SquadRarity = 'BRONZE' | 'SILVER' | 'GOLD' | 'ELITE' | 'LEGEND';
export type SquadMode = 'MYSTERY' | 'AUCTION' | 'TRIVIA';

/** What NBA and NFL matches need to know about a player, whatever the sport. */
export interface SquadPlayer {
  player_id: string;
  player_name: string;
  primary_position: string;
  eligible_positions: readonly string[];
  /** Null for retired Legends, like the conference */
  franchise_id: string | null;
  franchise_name: string | null;
  franchise_abbreviation: string;
  conference: 'EAST' | 'WEST' | 'AFC' | 'NFC' | null;
  nationality: string;
  rarity: SquadRarity;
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

/** One of the piles that Mystery Mode draws from. */
export interface SquadDeckDef {
  id: string;
  label: string;
  shortLabel: string;
  /** Where the players in it play first */
  positions: readonly string[];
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
  flipped?: boolean;
}

export interface SquadScore {
  basePoints: number;
  powerBonusPoints: number;
  /** For four or more Hot Player teammates */
  teammateBonusPoints: number;
  /** What ending the match gave or took */
  finishPoints: number;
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
  cardCount?: number;
  coins?: number;
  /** Out of the auction: no coins left, and no way to win */
  isOut: boolean;
  squadLocked?: boolean;
  rank?: number;
}

export interface SquadListing {
  player: SquadPlayer;
  minPrice: number;
}

export interface SquadLot {
  lotId: string;
  source: 'DECK' | 'DISCARD';
  phase: 'BIDDING' | 'ASSIGN_SLOT';
  player: SquadPlayer;
  basePrice: number;
  minIncrement: number;
  currentBid: number;
  highestBidderSeat: number | null;
  /** The manager who just let this player go, and so can't bid */
  excludedSeatIndex: number | null;
  eligibleSeatIndices: number[];
  passedSeatIndices: number[];
  activeBidderSeatIndex: number | null;
  /** Null while matches are played without a clock */
  bidTurnExpiresAt: number | null;
  bidTurnDurationSec?: number;
  bidExtended?: boolean;
  bidExtensionCount?: number;
  winnerSeatIndex: number | null;
}

export interface SquadAuction {
  myCoins: number;
  activeLot: SquadLot | null;
  nominatorSeatIndex: number;
  marketVersion: number;
  /** The full list was sent before, so marketListings is empty */
  marketUnchanged: boolean;
  marketListings: SquadListing[];
  /** Players of the full list who can't be picked any more */
  marketTakenIds: string[];
  discardMarket: SquadListing[];
  deckCount: number;
  rouletteUsed: boolean;
  rouletteCost: number;
  rouletteOptions: SquadPlayer[] | null;
  rouletteSessionId: string | null;
  directPurchaseUsed: boolean;
  directPurchasePrices: Record<SquadRarity, number | null>;
  lockedSeats?: number[];
  nominationsLimit?: number;
  nominationsUsedBySeat?: Record<number, number>;
  myNominationsRemaining?: number;
  nominationQueue?: Array<{
    playerId: string;
    playerName: string;
    position: string;
    nominatedBySeat: number;
    nominatedByName: string;
  }>;
}

export interface SquadSnatchResult {
  attemptId: string;
  initiatorSeatIndex: number;
  initiatorName: string;
  targetSeatIndex: number;
  targetName: string;
  success: boolean;
  blockedByShield?: boolean;
  timestamp: number;
  /** The cards that changed hands, for the two managers in the Snatch */
  snatchedPlayer?: SquadPlayer;
  givenPlayer?: SquadPlayer;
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
    phase?: 'PICK_TARGET' | 'CHOOSE_SWAP';
    targetCandidates?: Array<{ slotKey: string; player: SquadPlayer }>;
    snatchedPlayer: SquadPlayer | null;
    compatibleGiveSlotIds: string[];
    expiresAt: number | null;
  } | null;
  latestResult: SquadSnatchResult | null;
}

export interface SquadShield {
  used: boolean;
  active: boolean;
  shieldedSlotKey: string | null;
  shieldedPlayerId: string | null;
  canActivate: boolean;
}

export interface SquadMystery {
  deckCounts: Record<string, number>;
  drawnCard: SquadPlayer | null;
  pickedFromDiscardId: string | null;
  topDiscard: SquadPlayer | null;
  goldPlusCount: number;
  /** Everyone waits while this manager finishes a Hot Rush or a Snatch */
  busySeatIndex: number | null;
  hotRush: {
    used: boolean;
    /** Teammates are left in the decks, and nobody else is busy */
    canTrigger: boolean;
    /** The teammate this manager was dealt */
    card: SquadPlayer | null;
  };
  snatch: SquadSnatch;
  shield: SquadShield;
  powerFlip: {
    used: boolean;
    canTrigger: boolean;
    eligiblePowerIds: string[];
    flippedPowerIds: string[];
    powerId: string | null;
    card: SquadPlayer | null;
  };
  finalObjective: MysteryFinalObjectiveStatus;
}

/** An NBA or NFL match, as one manager sees it. */
export type SquadMatch = SquadMatchOf<'nba10'> | SquadMatchOf<'nfl11'>;

interface SquadMatchOf<Kind extends string> {
  kind: Kind;
  league: 'NBA' | 'NFL';
  mode: SquadMode;
  targetScore: number;
  requiredHotTeammates: number;
  serverNow: number;
  turnNumber: number;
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
  triviaState: TriviaMatchSnapshotState<SquadPlayer> | null;
  revealedSquads: Array<{
    seatIndex: number;
    displayName: string;
    slots: SquadSlots;
    score: SquadScore;
    isOut: boolean;
  }> | null;
  logs: string[];
}

/** What a manager can do in an NBA or NFL match. Trivia adds the TRIVIA_ messages that every sport uses. */
export type SquadClientMessage =
  | { type: 'SQUAD_SWAP_SLOTS'; fromSlot: string; toSlot: string }
  | { type: 'SQUAD_USE_POWER'; powerId: string }
  | { type: 'SQUAD_TRADE_LEGEND'; powerId: string; slotKey: string; legendId: string }
  | { type: 'SQUAD_CALL_FINISH' }
  | { type: 'SQUAD_DRAW'; deckId: string }
  | { type: 'SQUAD_TAKE_DISCARD' }
  | { type: 'SQUAD_PLACE_DRAWN'; slotKey: string }
  | { type: 'SQUAD_THROW_DRAWN' }
  | { type: 'SQUAD_HOT_RUSH' }
  | { type: 'SQUAD_HOT_RUSH_PLACE'; slotKey: string }
  | { type: 'SQUAD_HOT_RUSH_RETURN' }
  | { type: 'SQUAD_SNATCH'; targetSeatIndex: number }
  | { type: 'SQUAD_SNATCH_PICK_TARGET'; attemptId: string; targetSlotKey: string }
  | { type: 'SQUAD_SNATCH_SWAP'; attemptId: string; slotKey: string }
  | { type: 'SQUAD_SHIELD_SET'; slotKey: string }
  | { type: 'SQUAD_POWER_FLIP'; powerId: string }
  | { type: 'SQUAD_POWER_FLIP_PLACE'; slotKey: string }
  | { type: 'SQUAD_POWER_FLIP_RETURN' }
  | { type: 'SQUAD_PICK_RANDOM' }
  | { type: 'SQUAD_NOMINATE'; playerId: string; openingBid?: number }
  | { type: 'SQUAD_DIRECT_PURCHASE'; playerId: string }
  | { type: 'SQUAD_BID'; amount: number }
  | { type: 'SQUAD_PASS' }
  | { type: 'SQUAD_ASSIGN_LOT'; slotKey: string }
  | { type: 'SQUAD_ROULETTE' }
  | { type: 'SQUAD_ROULETTE_SIGN'; sessionId: string; playerId: string; slotKey: string }
  | { type: 'SQUAD_ROULETTE_SKIP'; sessionId: string };
