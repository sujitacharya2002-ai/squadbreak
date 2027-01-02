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
import type { SquadClientMessage, SquadMatch } from './squad.ts';
import type { MysteryFinalObjectiveStatus } from '../config/mysteryObjectives.ts';
import type { MysterymanObjectiveSnapshot } from '../config/mysterymanObjectives.ts';
import type { QuestObjectiveId, QuestObjectiveSnapshot } from '../config/questObjectives.ts';

export type RoomSport = 'soccer' | 'nba' | 'cricket' | 'nfl';

export type SeriesLength = 1 | 3 | 5;

export interface SeriesStanding {
  playerId: string;
  displayName: string;
  isBot: boolean;
  wins: number;
  totalPoints: number;
}

export interface RoomSeriesState {
  bestOf: SeriesLength;
  winsNeeded: number;
  gamesPlayed: number;
  status: 'IN_PROGRESS' | 'COMPLETE';
  championPlayerId: string | null;
  championName: string | null;
  standings: SeriesStanding[];
}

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
  seriesLength?: SeriesLength;
  auctionBudget?: number;
  auctionPriceOverrides?: Partial<AuctionRarityPriceMap>;
  auctionNominations?: number;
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
  /** Auction: finished with their squad */
  squadLocked?: boolean;
  /** Auction: place at the end, shared by equal managers */
  rank?: number;
  /** Mystery Mode: permanent incoming Snatch protection after unlocking Mysteryman objective */
  snatchProtected?: boolean;
  /** Mystery Mode: live victory qualification flag (both 3+ Hot Teammates and Mysteryman objective met) */
  mysteryQualified?: boolean;
  /** Mystery Mode: revealed ONLY after match concludes (never exposed during live play) */
  mysteryObjectiveName?: string;
  mysteryObjectiveCompleted?: boolean;
  mysteryObjectiveProgress?: string;
  mysteryQualifiedSince?: number | null;
  /** Quest Mode public progress & match stats */
  exactGoldCount?: number;
  protectedHotCount?: number;
  snatchAvailable?: boolean;
  questObjectiveMet?: boolean;
  questCompleted?: boolean;
  questProgressText?: string;
  questCompletedSince?: number | null;
  questSnatches?: number;
  questHotTrades?: number;
  questFlipcards?: number;
  questObjectiveRatio?: number;
  questChemistryRatio?: number;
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
export type AuctionLotPhase = 'BIDDING' | 'ASSIGN_SLOT' | 'HIJACK_ANNOUNCE' | 'HIJACK_REVEAL';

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
  hijackReveal?: AuctionHijackRevealState | null;
  openedAt: number;
  lastBidAt: number;
}

export interface AuctionHijackRevealState {
  stage: 'ANNOUNCING' | 'REVEALED';
  originalWinnerSeat: number | null;
  originalWinnerName: string | null;
  originalBid: number;
  hijackerSeat: number | null;
  hijackerName: string | null;
  hijackPrice: number | null;
  displacedPlayerName: string | null;
  startedAt: number;
  stageEndsAt: number;
}

export interface AuctionHijackSnapshotState {
  myUsed: boolean;
  myPendingForCurrentLot: boolean;
  myPendingPrice: number | null;
  currentLotPrice: number | null;
  canActivate: boolean;
  disabledReason: string | null;
  reservedCoins: number;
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
  myNominationsUsed?: number;
  myNominationsRemaining?: number;
  nominationsUsedBySeat?: Record<number, number>;
  seatCoins: Record<number, number>;
  purchasedThisTurn: boolean;
  purchaseHistory: AuctionPurchaseRecord[];
  ownedAthleteIdsCount: number;
  lockedSeats?: number[];
  transferRoulette?: AuctionTransferRouletteSnapshotState | null;
  hijack?: AuctionHijackSnapshotState | null;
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
  | 'POWER_FLIP_START'
  | 'POWER_FLIP_SIGN'
  | 'POWER_FLIP_SKIP'
  | 'POWER_FLIP_END'
  | 'SNATCH_SUCCESS'
  | 'SNATCH_FAILED'
  | 'AUCTION_BUY_MARKET'
  | 'AUCTION_BUY_DISCARD'
  | 'AUCTION_PICK_DECK'
  | 'AUCTION_NOMINATE_PLAYER'
  | 'AUCTION_DIRECT_PURCHASE'
  | 'AUCTION_TRANSFER_ROULETTE_ACTIVATE'
  | 'AUCTION_TRANSFER_ROULETTE_CONFIRM'
  | 'AUCTION_TRANSFER_ROULETTE_SKIP'
  | 'AUCTION_PLACE_BID'
  | 'AUCTION_PASS_BID'
  | 'AUCTION_BID_TIMEOUT'
  | 'AUCTION_WIN_LOT'
  | 'AUCTION_HIJACK_REVEALED'
  | 'AUCTION_LOT_UNSOLD'
  | 'AUCTION_LOCK_SQUAD'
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

export interface PowerFlipEventSnapshot {
  eventId: string;
  eventNumber: number;
  triggeredBySeat: number;
  triggeredByName: string;
  flippedPowerId: PowerCardId;
  startedAt: number;
  status: HotRushStatus;
  /** The teammate dealt to you; null when another manager triggered the event */
  myCard: PlayerCard | null;
}

export interface PowerFlipMatchSnapshotState {
  eventNumber: number;
  usedBySeats: number[];
  myUsed: boolean;
  canTrigger: boolean;
  eligiblePowerIds: PowerCardId[];
  flippedPowerIds: PowerCardId[];
  activeEvent: PowerFlipEventSnapshot | null;
}

export type SnatchButtonState = 'LOCKED' | 'PROGRESS' | 'READY' | 'USED';

export interface SnatchResultSnapshot {
  attemptId: string;
  initiatorSeatIndex: number;
  initiatorName: string;
  targetSeatIndex: number;
  targetName: string;
  success: boolean;
  blockedByShield?: boolean;
  timestamp: number;
  snatchedCard?: PlayerCard | null;
  givenCard?: PlayerCard | null;
}

/** A Snatch target card when the rival has multiple eligible Hot Teammates. Never reveals which card is shielded. */
export interface SnatchTargetCandidateSnapshot {
  slotKey: string;
  card: PlayerCard;
}

/** A Snatch waiting either for target pick (when rival has 2+ eligible Hot Teammates) or swap choice. */
export interface SnatchPendingSnapshot {
  attemptId: string;
  targetSeatIndex: number;
  targetName: string;
  phase?: 'PICK_TARGET' | 'CHOOSE_SWAP';
  targetCandidates?: SnatchTargetCandidateSnapshot[];
  snatchedCard: PlayerCard | null;
  /** My squad slots that may be given: same position, equal or higher tier. */
  slotKeys: string[];
  /** Time left to choose when this snapshot was sent, or null without a clock. */
  msLeft: number | null;
}

export interface MysteryShieldSnapshot {
  used: boolean;
  active: boolean;
  shieldedSlotKey: string | null;
  shieldedAthleteId: string | null;
  canActivate: boolean;
}

export interface SnatchMatchSnapshotState {
  requiredBonusPowers: number;
  activeBonusPowerCount: number;
  activeBonusPowerIds: PowerCardId[];
  myUsed: boolean;
  usedBySeats: number[];
  buttonState: SnatchButtonState;
  canActivate: boolean;
  /** Who is choosing in a Snatch now. Everybody else waits for them. */
  choosingSeatIndex?: number | null;
  myPending: SnatchPendingSnapshot | null;
  myLastResult: SnatchResultSnapshot | null;
  latestResult: SnatchResultSnapshot | null;
}

export type MysteryClueKind = 'POSITION' | 'CLUB' | 'NATION' | 'CONTINENT' | 'TIER';

/** Strictly ONE straightforward clue for a face-down Mystery card. Never includes exact name, athleteId, initials, or Hot Teammate hints. */
export interface MysteryCardClueSnapshot {
  slotIndex: number;
  clueKind: MysteryClueKind;
  clueLabel: string;
  clueValue: string;
}

export interface MysteryTurnOfferSnapshot {
  offerId: string;
  turnNumber: number;
  cards: MysteryCardClueSnapshot[];
}

/** READY: time to play until everybody is ready. CLUES: look only. PICKING: take cards. RESOLVING: add or discard them. */
export type MysteryDraftPhase = 'READY' | 'CLUES' | 'PICKING' | 'RESOLVING';

export interface MysteryDraftCardSlotSnapshot {
  slotIndex: number;
  clue: MysteryCardClueSnapshot;
  claimedBySeatIndex: number | null;
  claimedByName: string | null;
}

export interface MysteryDraftSeatProgress {
  seatIndex: number;
  pickedCount: number;
  maxPicks: number;
  handRemaining: number;
  /** Ready for the next draft. Bots and managers who left always are. */
  isReady: boolean;
}

export interface MysteryDraftSnapshot {
  draftId: string;
  roundNumber: number;
  phase: MysteryDraftPhase;
  maxPicks: number;
  /** Shared board of clued sealed cards during PICKING. */
  board: MysteryDraftCardSlotSnapshot[];
  /** Private revealed cards drafted by THIS manager (empty for rivals). */
  myHand: PlayerCard[];
  /** Total cards permanently discarded for the game so far. */
  retiredCount: number;
  /** Latest card permanently discarded (display only — never reclaimable). */
  latestRetiredCard: PlayerCard | null;
  /** Per-seat progress across all managers. */
  seatProgress: MysteryDraftSeatProgress[];
  /** Milliseconds until this phase ends by itself, or null without a clock. */
  msLeft: number | null;
  /** The clock stands still while somebody finishes an ability or picks the Hot Player. */
  isPaused: boolean;
}

export interface MysteryHotPlayerOfferSnapshot {
  offerId: string;
  chooserSeatIndex: number;
  chooserName: string;
  /** Populated ONLY for the chooser seat; always empty array for opponents. */
  cards: MysteryCardClueSnapshot[];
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
  league: LeagueName | 'NBA' | 'NFL';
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
  powerFlip?: PowerFlipMatchSnapshotState | null;
  snatch?: SnatchMatchSnapshotState | null;
  myShield?: MysteryShieldSnapshot | null;
  myHotTrade?: {
    used: boolean;
    canTrigger: boolean;
    eligibleLegendSlots: Array<{
      slotKey: string;
      athleteId: string;
      name: string;
      position: Position;
      hasMatchingTeammate: boolean;
    }>;
    lastResult?: {
      sacrificedName: string;
      receivedName: string;
      position: Position;
      timestamp: number;
    } | null;
  } | null;
  myEliteExchange?: {
    used: boolean;
    canTrigger: boolean;
    eliteCount: number;
    eligibleEliteSlots: Array<{
      slotKey: string;
      athleteId: string;
      name: string;
      position: Position;
      hasMatchingTeammate: boolean;
      isHotTeammate: boolean;
    }>;
    lastResult?: {
      sacrificedName: string;
      receivedName: string;
      position: Position;
      timestamp: number;
    } | null;
  } | null;
  myMysteryObjective?: MysteryFinalObjectiveStatus | null;
  myMysteryman?: MysterymanObjectiveSnapshot | null;
  mysteryNoQualifiedWinner?: boolean;
  quest?: QuestMatchSnapshotState | null;
  mysteryTurnOffer?: MysteryTurnOfferSnapshot | null;
  mysteryDraft?: MysteryDraftSnapshot | null;
  mysteryHotPlayerOffer?: MysteryHotPlayerOfferSnapshot | null;
  myIsHotPlayerChooser?: boolean;
  myCanOpenHotPlayerPick?: boolean;
  triviaState?: TriviaMatchSnapshotState | null;
  logs: string[];
}

export type QuestEventKind =
  | 'QUEST_REVEALED'
  | 'HOT_PLAYER_UNLOCKED'
  | 'HOT_PLAYER_REVEALED'
  | 'HOT_TEAMMATE_FOUND'
  | 'SNATCH'
  | 'PLAYER_SHIELDED'
  | 'LEGEND_SACRIFICED'
  | 'ELITE_EXCHANGED'
  | 'POWER_CARD_SACRIFICED'
  | 'QUEST_COMPLETED'
  | 'FINAL_RESPONSE_ROUND'
  | 'QUEST_INTERRUPTED'
  | 'QUEST_CHAMPION';

export interface QuestEventNotification {
  id: string;
  kind: QuestEventKind;
  title: string;
  message: string;
  timestamp: number;
}

export interface QuestMatchSnapshotState {
  objectiveId: QuestObjectiveId;
  myObjective: QuestObjectiveSnapshot;
  phase: 'PRE_REVEAL' | 'POST_REVEAL' | 'FINAL_RESPONSE';
  roundNumber: number;
  maxRounds: number;
  hotPlayerUnlocked: boolean;
  hotPlayerChooserSeat: number | null;
  hotPlayerChooserName: string | null;
  finalResponseTriggeredBySeat: number | null;
  finalResponseTriggeredByName: string | null;
  finalResponsePendingSeats: number[];
  incompleteQuest: boolean;
  latestEvent: QuestEventNotification | null;
  /** End-of-match counters per seat for Quest results screen */
  seatStats?: Record<
    number,
    {
      snatches: number;
      hotTrades: number;
      flipcards: number;
      protectedCount: number;
    }
  >;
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
  series?: RoomSeriesState | null;
  leaderboard: RoomLeaderboardEntry[];
  mySeatIndex: number;
  myPlayerId: string;
  isHost: boolean;
  config: MultiplayerRoomConfig;
  seats: RoomSeatInfo[];
  match: SoccerMatchSnapshot | NbaMatchSnapshot | SquadMatch | null;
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
  // Mystery Mode Snatch & Shield actions (strictly Mystery Mode only — once per player per match)
  | { type: 'MYSTERY_SNATCH_ATTEMPT'; targetSeatIndex: number }
  | { type: 'MYSTERY_SNATCH_PICK_TARGET'; attemptId: string; targetSlotKey: string }
  | { type: 'MYSTERY_SNATCH_CONFIRM'; attemptId: string; slotKey: string }
  | { type: 'MYSTERY_SHIELD_SET'; slotKey: string }
  // Mystery Mode 3-card clue deck & Mystery Draft actions & first-to-5 Hot Player picker actions
  | { type: 'MYSTERY_PICK_TURN_CARD'; offerId: string; slotIndex: number }
  | { type: 'MYSTERY_DRAFT_PICK_CARD'; draftId: string; slotIndex: number }
  | { type: 'MYSTERY_DRAFT_PLACE_CARD'; draftId: string; athleteId: string; slotKey: string }
  | { type: 'MYSTERY_DRAFT_DISCARD_CARD'; draftId: string; athleteId: string }
  | { type: 'MYSTERY_DRAFT_READY' }
  | { type: 'MYSTERY_OPEN_HOT_PLAYER_PICK' }
  | { type: 'MYSTERY_PICK_HOT_PLAYER'; offerId: string; slotIndex: number }
  // Mystery Mode Power Flip actions (strictly Mystery Mode only — once per player per match)
  | { type: 'MYSTERY_POWER_FLIP_TRIGGER'; powerId: PowerCardId }
  | { type: 'MYSTERY_POWER_FLIP_ASSIGN_SLOT'; eventId: string; slotKey: string }
  | { type: 'MYSTERY_POWER_FLIP_REJECT'; eventId: string }
  | { type: 'MYSTERY_HOT_TRADE'; legendSlotKey: string }
  | { type: 'MYSTERY_ELITE_EXCHANGE'; eliteSlotKey: string }
  // Auction Mode match actions
  | { type: 'AUCTION_PICK_DECK'; position: Position }
  | { type: 'AUCTION_NOMINATE_PLAYER'; athleteId: string; openingBid?: number }
  | { type: 'AUCTION_DIRECT_PURCHASE'; athleteId: string }
  | { type: 'AUCTION_PLACE_BID'; amount: number }
  | { type: 'AUCTION_PASS_BID' }
  | { type: 'AUCTION_HIJACK' }
  | { type: 'AUCTION_LOCK_SQUAD' }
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
  | {
      type: 'AUCTION_TRANSFER_ROULETTE_SKIP';
      sessionId: string;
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
  // NBA and NFL match actions
  | SquadClientMessage;

export type ServerWsMessage =
  | { type: 'ROOM_STATE'; room: MultiplayerRoomSnapshot }
  | { type: 'PONG'; serverNow: number }
  | { type: 'ERROR'; message: string }
  | { type: 'AUTH_ERROR'; message: string; roomNotFound?: boolean }
  | { type: 'KICKED'; reason: string };
