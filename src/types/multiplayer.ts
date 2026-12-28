import type { LeagueName, PlayerCard, Position } from '../data/gddData.ts';
import type { GameModeId } from '../data/gameModesRegistry.ts';
import type { PowerCardId } from '../data/powerCardsRegistry.ts';
import type { MatchPowerState } from '../engine/powerCardEngine.ts';
import type { AuctionModeConfig, AuctionRarityPriceMap } from '../config/auctionConfig.ts';
import type {
  TriviaAnswerKind,
  TriviaDifficulty,
  TriviaTurnPhase,
} from '../config/triviaConfig.ts';
import type { CricketLeagueId } from '../data/cricketConfig.ts';
import type { SharedSportModeId } from '../data/sportsConfig.ts';
import type {
  NbaGameModeId,
  NbaPlayerCard,
  NbaPosition,
  NbaStartingFiveSlots,
} from './nba2k.ts';
import type {
  Nba10MatchSnapshot,
  Nba10PowerCardId,
  Nba10SlotId,
} from './nba10.ts';
import type {
  Nfl11MatchSnapshot,
  Nfl11PowerCardId,
  Nfl11SlotId,
} from './nfl11.ts';

export type RoomSport = 'soccer' | 'nba' | 'cricket' | 'nfl';

export interface MultiplayerRoomConfig {
  sport: RoomSport;
  league: LeagueName;
  soccerRuleIds: string[];
  nbaMode: NbaGameModeId;
  cricketLeague?: CricketLeagueId;
  cricketModeId?: SharedSportModeId;
  basketballModeId?: SharedSportModeId;
  nflModeId?: SharedSportModeId;
  maxPlayers: number;
  fillWithBots: boolean;
  auctionBudget?: number;
  auctionPriceOverrides?: Partial<AuctionRarityPriceMap>;
}

export interface RoomSeatInfo {
  seatIndex: number;
  playerId: string;
  displayName: string;
  isHost: boolean;
  isBot: boolean;
  ready: boolean;
  connected: boolean;
  formationId: string;
}

export interface MultiplayerSeatSummary {
  seatIndex: number;
  displayName: string;
  isBot: boolean;
  isHost: boolean;
  formationCode: string;
  cardCount: number;
  liveScore: number;
  powerBonusPts: number;
  teammateBonusPts?: number;
  ruleBreakActive: boolean;
  usedTeammatePower?: boolean;
  usedChemistryPower?: boolean;
  usedConferencePower?: boolean;
  usedEliteMaxPower?: boolean;
  usedAllStarPower?: boolean;
  usedLegendCount: number;
  powerCount?: number;
  xpEligible: boolean;
  objectivesPassed?: boolean;
  objectivesCompletedCount?: number;
  objectivesTotalCount?: number;
  goldOrHigherCount?: number;
  hotPlayerRevealed?: boolean;
  hotPlayerRevealedTurn?: number | null;
  teammatesCount?: number;
  coins?: number;
  matchPoints?: number;
  eliminated?: boolean;
}

export interface AuctionMarketListing {
  player: PlayerCard;
  price: number;
}

export interface AuctionDiscardListing {
  player: PlayerCard;
  minPrice: number;
  discardedBySeat: number;
  discardedAt: number;
}

export interface AuctionPurchaseRecord {
  id: string;
  seatIndex: number;
  buyerName: string;
  source: 'MARKET' | 'DISCARD';
  incoming: PlayerCard;
  outgoing: PlayerCard | null;
  price: number;
  timestamp: number;
}

export type AuctionLotSource = 'RANDOM_DECK' | 'OPEN_DISCARD';
export type AuctionLotPhase = 'BIDDING' | 'ASSIGN_SLOT';

export interface AuctionBidEntry {
  seatIndex: number;
  displayName: string;
  amount: number;
  timestamp: number;
}

export interface AuctionActiveLot {
  lotId: string;
  lotNumber: number;
  source: AuctionLotSource;
  phase: AuctionLotPhase;
  player: PlayerCard;
  nominatedBySeat?: number | null;
  nominatedPosition?: Position | null;
  basePrice: number;
  minIncrement: number;
  currentBid: number;
  highestBidderSeat: number | null;
  highestBidderName: string | null;
  excludedSeatIndex: number | null;
  excludedSeatName: string | null;
  eligibleSeatIndices: number[];
  passedSeatIndices: number[];
  activeBidderSeatIndex: number | null;
  bidTurnStartedAt: number;
  bidTurnExpiresAt: number;
  bidTurnDurationSec: number;
  bidHistory: AuctionBidEntry[];
  winnerSeatIndex: number | null;
  openedAt: number;
  lastBidAt: number;
}

export interface AuctionTransferRouletteSession {
  sessionId: string;
  startedAt: number;
  options: PlayerCard[];
}

export interface AuctionTransferRouletteSnapshotState {
  cost: number;
  myUsed: boolean;
  canActivate: boolean;
  insufficientCoins: boolean;
  poolTooSmall: boolean;
  activeSession: AuctionTransferRouletteSession | null;
}

export interface AuctionMatchSnapshotState {
  config: AuctionModeConfig;
  activeLot: AuctionActiveLot | null;
  deckCounts: Record<Position, number>;
  nominatorSeatIndex: number;
  remainingDeckCount: number;
  retiredCount: number;
  /** Full pool. Empty when `marketUnchanged` is set; clients reuse the cached list. */
  marketPlayers: AuctionMarketListing[];
  /** Stable hash of the current market. Unchanged bids omit `marketPlayers`. */
  marketVersion?: number;
  /** True when this snapshot intentionally omits the market pool. */
  marketUnchanged?: boolean;
  discardMarket: AuctionDiscardListing[];
  myCoins: number;
  myDirectPurchaseUsed?: boolean;
  seatCoins: Record<number, number>;
  purchasedThisTurn: boolean;
  purchaseHistory: AuctionPurchaseRecord[];
  ownedAthleteIdsCount: number;
  eliminatedSeats?: number[];
  transferRoulette?: AuctionTransferRouletteSnapshotState | null;
}

export type SoccerTelemetryEventType =
  | 'MATCH_START'
  | 'DRAW_DECK'
  | 'TAKE_DISCARD'
  | 'SWAP_SLOT'
  | 'THROW_CARD'
  | 'ACTIVATE_BONUS_POWER'
  | 'EXECUTE_TRADE_POWER'
  | 'HOT_PLAYER_REVEALED'
  | 'HOT_RUSH_START'
  | 'HOT_RUSH_SIGN'
  | 'HOT_RUSH_SKIP'
  | 'HOT_RUSH_END'
  | 'SNATCH_SUCCESS'
  | 'SNATCH_FAILED'
  | 'AUCTION_BUY_MARKET'
  | 'AUCTION_BUY_DISCARD'
  | 'AUCTION_PICK_DECK'
  | 'AUCTION_NOMINATE_PLAYER'
  | 'AUCTION_DIRECT_PURCHASE'
  | 'AUCTION_TRANSFER_ROULETTE_ACTIVATE'
  | 'AUCTION_TRANSFER_ROULETTE_CONFIRM'
  | 'AUCTION_PLACE_BID'
  | 'AUCTION_PASS_BID'
  | 'AUCTION_BID_TIMEOUT'
  | 'AUCTION_WIN_LOT'
  | 'AUCTION_LOT_UNSOLD'
  | 'AUCTION_PLAYER_ELIMINATED'
  | 'AUCTION_SET_FORMATION'
  | 'AUCTION_PASS_TURN'
  | 'TRIVIA_SELECT_DIFFICULTY'
  | 'TRIVIA_USE_HINT'
  | 'TRIVIA_USE_DOUBLE_CHANCE'
  | 'TRIVIA_INTERCEPT'
  | 'TRIVIA_HOT_RUSH'
  | 'TRIVIA_ANSWER_CORRECT'
  | 'TRIVIA_ANSWER_INCORRECT'
  | 'TRIVIA_TRANSFER_PLAYER'
  | 'TRIVIA_SKIP_REWARD'
  | 'TRIVIA_TURN_TIMEOUT'
  | 'TURN_TIMEOUT'
  | 'CALL_FINAL_WHISTLE'
  | 'AUTO_KO'
  | 'MATCH_END';

/** DEALT: waiting to be placed. SIGNED: in the squad. RETURNED: sent back to the deck. */
export type HotRushStatus = 'DEALT' | 'SIGNED' | 'RETURNED';

export interface HotRushEventSnapshot {
  eventId: string;
  eventNumber: number;
  triggeredBySeat: number;
  triggeredByName: string;
  startedAt: number;
  status: HotRushStatus;
  /** The teammate dealt to you; null when another manager triggered the event */
  myCard: PlayerCard | null;
}

export interface HotRushMatchSnapshotState {
  eventNumber: number;
  usedBySeats: number[];
  myUsed: boolean;
  canTrigger: boolean;
  activeEvent: HotRushEventSnapshot | null;
}

export type SnatchButtonState = 'LOCKED' | 'PROGRESS' | 'READY' | 'USED';

export interface SnatchResultSnapshot {
  attemptId: string;
  initiatorSeatIndex: number;
  initiatorName: string;
  targetSeatIndex: number;
  targetName: string;
  success: boolean;
  timestamp: number;
  snatchedCard?: PlayerCard | null;
  givenCard?: PlayerCard | null;
}

/** A Snatch that found a player and waits for its manager to choose who leaves. Only that manager sees it. */
export interface SnatchPendingSnapshot {
  attemptId: string;
  targetSeatIndex: number;
  targetName: string;
  snatchedCard: PlayerCard;
  /** My squad slots that may be given: same position, equal or higher tier. */
  slotKeys: string[];
  /** Time left to choose when this snapshot was sent. */
  msLeft: number;
}

export interface SnatchMatchSnapshotState {
  requiredBonusPowers: number;
  activeBonusPowerCount: number;
  activeBonusPowerIds: PowerCardId[];
  myUsed: boolean;
  usedBySeats: number[];
  buttonState: SnatchButtonState;
  canActivate: boolean;
  myPending: SnatchPendingSnapshot | null;
  myLastResult: SnatchResultSnapshot | null;
  latestResult: SnatchResultSnapshot | null;
}

/** The question in play, shown to every manager. Never holds the hint or the answer. */
export interface TriviaLiveQuestion {
  category: string;
  difficulty: TriviaDifficulty;
  prompt: string;
  /** The rival who missed it, once another manager intercepts. */
  interceptedFrom: string | null;
}

export interface TriviaPrivateQuestionState {
  questionId: string;
  league: LeagueName | 'NBA';
  category: string;
  difficulty: TriviaDifficulty;
  answerKind: TriviaAnswerKind;
  prompt: string;
  hintUsedThisTurn: boolean;
  doubleChanceOn: boolean;
  /** The first answer was wrong and the Double Chance gives another. */
  onSecondTry: boolean;
  /** Hard questions: a right answer brings one random hot teammate instead of a choice of 3 players. */
  hotRushOn: boolean;
  hotRushAvailable: boolean;
  /** Strictly null until the active participant activates a hint for this question. */
  hintText: string | null;
  submittedAnswer: string | null;
  isCorrect: boolean | null;
  /** Strictly null until AFTER the active participant submits an answer. */
  correctAnswer: string | null;
  /** Strictly null until AFTER the active participant submits an answer. */
  explanation: string | null;
}

export interface TriviaSeatStats {
  seatIndex: number;
  questionsAttempted: number;
  correctAnswers: number;
  incorrectAnswers: number;
  easyCorrect: number;
  mediumCorrect: number;
  hardCorrect: number;
  hintsUsed: number;
  hintsRemaining: number;
  /** Missing in rooms saved before trivia had these. */
  doubleChancesRemaining?: number;
  interceptionsRemaining?: number;
  transfersCompleted: number;
  powerCardsActivated: number;
}

export interface TriviaPublicOutcome {
  id: string;
  seatIndex: number;
  actorName: string;
  kind: 'CORRECT' | 'INCORRECT' | 'INTERCEPT' | 'TRANSFER' | 'SKIP' | 'TIMEOUT' | 'POWER';
  difficulty?: TriviaDifficulty | null;
  category?: string | null;
  incomingName?: string | null;
  outgoingName?: string | null;
  message: string;
  timestamp: number;
}

/** `Player` is the sport's own player type. */
export interface TriviaMatchSnapshotState<Player = PlayerCard> {
  turnPhase: TriviaTurnPhase;
  turnStartedAt: number;
  /** When the clock runs out. Stopped (0) while a manager chooses a question or a player. */
  turnExpiresAt: number;
  turnDurationSec: number;
  activeDifficulty: TriviaDifficulty | null;
  activeCategory: string | null;
  activeStatusLabel: string;
  /** KICKOFF: the clock is counting down to the first turn. */
  kickoffCounting: boolean;
  /** KICKOFF: the other managers still revealing their squad. */
  kickoffWaitingFor: string[];
  /** The missed question can be intercepted by this manager right now. */
  canIntercept: boolean;
  difficultyAvailability: Record<TriviaDifficulty, { available: boolean; reason?: string }>;
  remainingPoolCount: number;
  myHintsRemaining: number;
  myHintsTotal: number;
  myDoubleChancesRemaining: number;
  myInterceptionsRemaining: number;
  liveQuestion: TriviaLiveQuestion | null;
  /** Strictly populated ONLY for the active seat; always null for all other seats. */
  privateQuestion: TriviaPrivateQuestionState | null;
  /** Strictly populated ONLY for the active seat during REWARD_SELECTION; always null for other seats. */
  privateRewardOptions: Player[] | null;
  /** The right answer to a missed question, for every manager. Strictly null while it can still be won. */
  shownAnswer: { text: string; until: number } | null;
  lastPublicOutcome: TriviaPublicOutcome | null;
  seatStats: Record<number, TriviaSeatStats>;
}

export interface SoccerTelemetryEvent {
  timestamp: number;
  matchNumber: number;
  turnNumber: number;
  elapsedMs: number;
  seatIndex: number;
  actorName: string;
  isBot: boolean;
  eventType: SoccerTelemetryEventType;
  details?: Record<string, unknown>;
}

export interface SoccerScoreBreakdown {
  basePoints: number;
  teammateBonusPoints: number;
  completionBonus: number;
  ruleAdjustment: number;
  powerBonusPts: number;
  super7Bonus: number;
  finishBonus: number;
  defeatPenaltyPoints: number;
  incompleteObjectivesPenaltyPoints: number;
  nonCallerPenalty: number;
  netScore: number;
}

export type SoccerMatchPhase =
  | 'DRAW'
  | 'SWAP_OR_THROW'
  | 'ENDED_GAME_UP'
  | 'ENDED_POWER_FINISH'
  | 'ENDED_100_KNOCKOUT'
  | 'ENDED_FULL_TIME'
  | 'ENDED_EMPTY_DECK';

export interface SoccerMatchSnapshot {
  kind: 'soccer';
  league: LeagueName;
  modeId: GameModeId;
  ruleIds: string[];
  turnNumber: number;
  maxTurns: number;
  koThreshold: number;
  activeSeatIndex: number;
  phase: SoccerMatchPhase;
  finishReason: string | null;
  specialCard: PlayerCard | null;
  myHotPlayerRevealed: boolean;
  myHotPlayerRevealedTurn: number | null;
  myHotPlayerRevealedAt: number | null;
  matchStartedAt: number;
  turnStartedAt: number;
  turnDurationSec: number;
  serverNow: number;
  telemetryCount?: number;
  telemetryEvents?: SoccerTelemetryEvent[];
  deckCounts: Record<Position, number>;
  topDiscard: PlayerCard | null;
  discardCount: number;
  mySeatIndex: number;
  myFormationId: string;
  myPitchSlots: Record<string, PlayerCard | null>;
  myDrawnCard: PlayerCard | null;
  pickedFromDiscardId: string | null;
  myPowerState: MatchPowerState;
  myPowerBonusPts: number;
  myScoreBreakdown: SoccerScoreBreakdown;
  myCanCallFinalWhistle: boolean;
  myKoEligible: boolean;
  mySquadVictoryEligible: boolean;
  myUsedTwentyPtsPower: boolean;
  myUsedLegendClubs: string[];
  myRuleBreakActive: boolean;
  myUsedSavannahPower: boolean;
  myUsedRisingSunPower: boolean;
  myUsedEuroSupremacyPower: boolean;
  myUsedGlobalElevenPower: boolean;
  myUsedAmericanAlliancePower: boolean;
  /** Match-wide athleteIds & normalized names held in other squads, decks, discard, or Hot Player (strict no-duplicate Legend pool filter) */
  unavailableAthleteIds: string[];
  unavailableNames: string[];
  callerSeat: number | null;
  winnerSeat: number | null;
  seatSummaries: MultiplayerSeatSummary[];
  revealedSquads: Record<
    number,
    {
      formationId: string;
      pitchSlots: Record<string, PlayerCard | null>;
      powerState?: MatchPowerState;
      finalScore: number;
      scoreBreakdown?: SoccerScoreBreakdown;
      objectivesPassed?: boolean;
    }
  > | null;
  auctionState?: AuctionMatchSnapshotState | null;
  hotRush?: HotRushMatchSnapshotState | null;
  snatch?: SnatchMatchSnapshotState | null;
  triviaState?: TriviaMatchSnapshotState | null;
  logs: string[];
}

export interface NbaMatchSnapshot {
  kind: 'nba';
  mode: NbaGameModeId;
  turnNumber: number;
  activeSeatIndex: number;
  phase: 'DRAW' | 'SWAP_OR_THROW' | 'ENDED_BUZZER_BEATER' | 'ENDED_EMPTY_DECK';
  featuredPlayer: NbaPlayerCard | null;
  deckCount: number;
  topDiscard: NbaPlayerCard | null;
  discardCount: number;
  mySeatIndex: number;
  mySlots: NbaStartingFiveSlots;
  myDrawnCard: NbaPlayerCard | null;
  pickedFromDiscardId: string | null;
  myPowerBonusPts: number;
  myUsedTeammatePower: boolean;
  myUsedChemistryPower: boolean;
  myUsedConferencePower: boolean;
  myUsedEliteMaxPower: boolean;
  myUsedAllStarPower: boolean;
  myUsedLegendTeams: string[];
  callerSeat: number | null;
  winnerSeat: number | null;
  seatSummaries: MultiplayerSeatSummary[];
  revealedLineups: Record<
    number,
    {
      slots: NbaStartingFiveSlots;
      finalScore: number;
    }
  > | null;
  logs: string[];
}

export interface RoomLeaderboardEntry {
  playerId: string;
  displayName: string;
  isHost: boolean;
  isBot: boolean;
  matchesPlayed: number;
  wins: number;
  totalPoints: number;
  bestScore: number;
  lastScore: number;
  lastMatchNumber: number;
}

export interface MultiplayerRoomSnapshot {
  code: string;
  roomName: string;
  status: 'LOBBY' | 'PLAYING' | 'ENDED';
  matchNumber: number;
  rosterLocked: boolean;
  rematchVotes: number[];
  leaderboard: RoomLeaderboardEntry[];
  mySeatIndex: number;
  myPlayerId: string;
  isHost: boolean;
  config: MultiplayerRoomConfig;
  seats: RoomSeatInfo[];
  match: SoccerMatchSnapshot | NbaMatchSnapshot | Nba10MatchSnapshot | Nfl11MatchSnapshot | null;
  createdAt: number;
}

export interface CreateOrJoinRoomResponse {
  room: MultiplayerRoomSnapshot;
  playerToken: string;
  playerId: string;
}

export type ClientWsMessage =
  | { type: 'AUTH'; code: string; playerToken: string }
  | { type: 'PING' }
  | { type: 'LEAVE_ROOM' }
  | { type: 'UPDATE_CONFIG'; patch: Partial<MultiplayerRoomConfig> }
  | { type: 'SET_READY'; ready: boolean }
  | { type: 'SET_FORMATION'; formationId: string }
  | { type: 'SET_NAME'; displayName: string }
  | { type: 'SET_ROOM_NAME'; roomName: string }
  | { type: 'SET_ROSTER_LOCK'; locked: boolean }
  | { type: 'KICK_SEAT'; seatIndex: number }
  | { type: 'START_MATCH' }
  | { type: 'REMATCH' }
  | { type: 'RETURN_TO_LOBBY' }
  // Soccer match actions (synced with Single Player engine)
  | { type: 'SOCCER_DRAW'; position: Position }
  | { type: 'SOCCER_TAKE_DISCARD' }
  | { type: 'SOCCER_SWAP_SLOT'; slotKey: string }
  | { type: 'SOCCER_THROW_DRAWN' }
  | { type: 'SOCCER_ACTIVATE_BONUS_POWER'; powerId: PowerCardId }
  | {
      type: 'SOCCER_EXECUTE_TRADE_POWER';
      powerId: PowerCardId;
      groupKey: string;
      slotKey: string;
      legendId: string;
    }
  | {
      type: 'SOCCER_POWER';
      powerKind:
        | 'TWENTY_PTS'
        | 'RULE_BREAK'
        | 'SAVANNAH'
        | 'RISING_SUN'
        | 'EURO_SUPREMACY'
        | 'GLOBAL_ELEVEN'
        | 'AMERICAN_ALLIANCE';
    }
  | { type: 'SOCCER_LEGEND_TRADE'; legendId: string; slotKey: string }
  | { type: 'SOCCER_CALL_GAME_UP' }
  | { type: 'SOCCER_CALL_POWER_FINISH' }
  | { type: 'SOCCER_CALL_KNOCKOUT' }
  // Mystery Mode Hot Rush actions (strictly Mystery Mode only — once per player per match)
  | { type: 'HOT_RUSH_TRIGGER' }
  | { type: 'HOT_RUSH_ASSIGN_SLOT'; eventId: string; slotKey: string }
  | { type: 'HOT_RUSH_REJECT_CARD'; eventId: string }
  // Mystery Mode Snatch action (strictly Mystery Mode only — once per player per match)
  | { type: 'MYSTERY_SNATCH_ATTEMPT'; targetSeatIndex: number }
  | { type: 'MYSTERY_SNATCH_CONFIRM'; attemptId: string; slotKey: string }
  // Auction Mode match actions
  | { type: 'AUCTION_PICK_DECK'; position: Position }
  | { type: 'AUCTION_NOMINATE_PLAYER'; athleteId: string; openingBid?: number }
  | { type: 'AUCTION_DIRECT_PURCHASE'; athleteId: string }
  | { type: 'AUCTION_PLACE_BID'; amount: number }
  | { type: 'AUCTION_PASS_BID' }
  | { type: 'AUCTION_ASSIGN_WON_CARD'; slotKey: string }
  | { type: 'AUCTION_BUY_MARKET'; athleteId: string; slotKey: string }
  | { type: 'AUCTION_BUY_DISCARD'; athleteId: string; slotKey: string }
  | { type: 'AUCTION_SET_FORMATION'; formationId: string }
  | { type: 'AUCTION_PASS_TURN' }
  | { type: 'AUCTION_TRANSFER_ROULETTE_ACTIVATE' }
  | {
      type: 'AUCTION_TRANSFER_ROULETTE_CONFIRM';
      sessionId: string;
      athleteId: string;
      slotKey: string;
    }
  // Trivia Mode match actions (strictly server-validated turn-based flow)
  | { type: 'TRIVIA_CHOOSE_NEW_QUESTION' }
  | { type: 'TRIVIA_SELECT_DIFFICULTY'; difficulty: TriviaDifficulty }
  /** This manager's squad reveal has finished */
  | { type: 'TRIVIA_READY' }
  | { type: 'TRIVIA_USE_HINT' }
  | { type: 'TRIVIA_USE_DOUBLE_CHANCE' }
  | { type: 'TRIVIA_INTERCEPT' }
  | { type: 'TRIVIA_PASS_INTERCEPT' }
  | { type: 'TRIVIA_SET_HOT_RUSH'; on: boolean }
  | { type: 'TRIVIA_SUBMIT_ANSWER'; answer: string }
  | { type: 'TRIVIA_SELECT_REWARD_AND_REPLACE'; athleteId: string; slotKey: string }
  | { type: 'TRIVIA_SKIP_REWARD' }
  // NBA match actions
  | { type: 'NBA_DRAW' }
  | { type: 'NBA_TAKE_DISCARD' }
  | { type: 'NBA_SWAP_SLOT'; position: NbaPosition }
  | { type: 'NBA_REARRANGE'; fromPos: NbaPosition; toPos: NbaPosition }
  | { type: 'NBA_AUTO_ARRANGE' }
  | { type: 'NBA_THROW_DRAWN' }
  | {
      type: 'NBA_POWER';
      powerKind: 'TEAMMATE' | 'CHEMISTRY' | 'CONFERENCE' | 'ELITE_MAX' | 'ALL_STAR';
    }
  | { type: 'NBA_LEGEND_TRADE'; legendId: string; position: NbaPosition }
  | { type: 'NBA_CALL_BUZZER' }
  // NBA 10-Slot Match actions (Auction & Mystery)
  | { type: 'NBA10_SWAP_SLOTS'; fromSlot: Nba10SlotId; toSlot: Nba10SlotId }
  | { type: 'NBA10_ACTIVATE_BONUS_POWER'; powerId: Nba10PowerCardId }
  | {
      type: 'NBA10_EXECUTE_TRADE_POWER';
      powerId: 'CLUBSIDE' | 'GOLDEN_HOOPS';
      slotKey: Nba10SlotId;
      legendId: string;
    }
  | { type: 'NBA10_CALL_FINISH' }
  | { type: 'NBA10_MYSTERY_REVEAL_SLOT'; slotKey: Nba10SlotId }
  | { type: 'NBA10_MYSTERY_SHUFFLE' }
  | { type: 'NBA10_MYSTERY_DRAW' }
  | { type: 'NBA10_MYSTERY_TAKE_DISCARD' }
  | { type: 'NBA10_MYSTERY_PLACE_DRAWN'; slotKey: Nba10SlotId }
  | { type: 'NBA10_MYSTERY_DISCARD_DRAWN' }
  | { type: 'NBA10_AUCTION_PICK_DECK' }
  | { type: 'NBA10_AUCTION_NOMINATE'; playerId: string; openingBid?: number }
  | { type: 'NBA10_AUCTION_PLACE_BID'; amount: number }
  | { type: 'NBA10_AUCTION_PASS_BID' }
  | { type: 'NBA10_AUCTION_ASSIGN_LOT'; slotKey: Nba10SlotId }
  | { type: 'NBA10_AUCTION_ROULETTE_ACTIVATE' }
  | {
      type: 'NBA10_AUCTION_ROULETTE_CONFIRM';
      sessionId: string;
      playerId: string;
      slotKey: Nba10SlotId;
    }
  // NFL Starting 11 Match actions (Auction & Mystery)
  | { type: 'NFL11_SWAP_SLOTS'; fromSlot: Nfl11SlotId; toSlot: Nfl11SlotId }
  | { type: 'NFL11_ACTIVATE_BONUS_POWER'; powerId: Nfl11PowerCardId }
  | {
      type: 'NFL11_EXECUTE_TRADE_POWER';
      powerId: 'CLUBSIDE' | 'GOLDEN_GRIDIRON';
      slotKey: Nfl11SlotId;
      legendId: string;
    }
  | { type: 'NFL11_CALL_FINISH' }
  | { type: 'NFL11_MYSTERY_REVEAL_SLOT'; slotKey: Nfl11SlotId }
  | { type: 'NFL11_MYSTERY_SHUFFLE' }
  | { type: 'NFL11_MYSTERY_DRAW' }
  | { type: 'NFL11_MYSTERY_TAKE_DISCARD' }
  | { type: 'NFL11_MYSTERY_PLACE_DRAWN'; slotKey: Nfl11SlotId }
  | { type: 'NFL11_MYSTERY_DISCARD_DRAWN' }
  | { type: 'NFL11_MYSTERY_SNATCH_ATTEMPT'; targetSeatIndex: number }
  | { type: 'NFL11_MYSTERY_SNATCH_CONFIRM'; attemptId: string; slotKey: Nfl11SlotId }
  | { type: 'NFL11_AUCTION_PICK_DECK' }
  | { type: 'NFL11_AUCTION_NOMINATE'; playerId: string; openingBid?: number }
  | { type: 'NFL11_AUCTION_PLACE_BID'; amount: number }
  | { type: 'NFL11_AUCTION_PASS_BID' }
  | { type: 'NFL11_AUCTION_ASSIGN_LOT'; slotKey: Nfl11SlotId }
  | { type: 'NFL11_AUCTION_ROULETTE_ACTIVATE' }
  | {
      type: 'NFL11_AUCTION_ROULETTE_CONFIRM';
      sessionId: string;
      playerId: string;
      slotKey: Nfl11SlotId;
    };

export type ServerWsMessage =
  | { type: 'ROOM_STATE'; room: MultiplayerRoomSnapshot }
  | { type: 'PONG'; serverNow: number }
  | { type: 'ERROR'; message: string }
  | { type: 'AUTH_ERROR'; message: string; roomNotFound?: boolean }
  | { type: 'KICKED'; reason: string };
