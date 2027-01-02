import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  FORMATIONS,
  type FormationSpec,
  buildSingleLeagueMatchPool,
  getLeagueCatalog,
  resolveFormation,
  type LeagueName,
  type PlayerCard,
  type Position,
} from '../data/gddData.ts';
import {
  GAME_MODES_REGISTRY,
  GAME_MODE_BY_ID,
  MYSTERY_MODE_DEF,
  AUCTION_MODE_DEF,
  getMultiplayerSoccerModeDef,
  type GameModeDefinition,
  type GameModeId,
} from '../data/gameModesRegistry.ts';
import {
  POWER_CARD_BY_ID,
  type PowerCardId,
} from '../data/powerCardsRegistry.ts';
import {
  getCardRarityKey,
  getHotTeammateGroupKey,
  getHotTeammateGroupLabel,
  isLegendCard,
  isSpecialPlayerTeammate,
  isWorldCupLeague,
  getSinglePlayerCardBasePoints,
} from '../data/playerMetadata.ts';
import { CARTOON_BOT_NAMES } from '../utils/botNames.ts';
import {
  evaluateSquadMetrics,
  extractSlotPositionFromKey,
} from '../engine/objectiveValidators.ts';
import {
  createBalancedAuctionStartingXIs,
  executeFairSinglePlayerBotTurn,
  resolveMatchVictory,
  scoreSinglePlayerSquad,
  type SinglePlayerSquadScore,
  type VictoryType,
} from '../engine/matchEngine.ts';
import {
  activateBonusPowerCard,
  buildUnavailablePool,
  createInitialMatchPowerState,
  evaluateAllPowerCards,
  executeLegendaryTradePower,
  getAllEligibleLegendsForPool,
  getMatchingLegendsForReplacement,
  isCardInUnavailablePool,
  shouldRestrictLegendsToSelectedLeague,
  shouldRestrictLegendsToSelectedLeagueForPower,
  type MatchPowerState,
  type MatchUnavailablePool,
} from '../engine/powerCardEngine.ts';
import { DRAFT_PICKS_PER_PLAYER, DRAFT_TIMES } from '../config/draftConfig.ts';
import {
  AUCTION_BID_INCREMENT,
  AUCTION_BID_TURN_SECONDS,
  AUCTION_HIJACK_ANNOUNCE_MS,
  AUCTION_HIJACK_REVEAL_MS,
  AUCTION_TRANSFER_ROULETTE_COST,
  AUCTION_TRANSFER_ROULETTE_OPTIONS,
  assignAuctionRanks,
  compareAuctionRankings,
  getPlayerDirectPurchasePrice,
  getPlayerHijackPrice,
  getPlayerMarketPrice,
  getPlayerMinDiscardPrice,
  mergeAuctionConfig,
  normalizeAuctionBudget,
  normalizeAuctionNominations,
  normalizeAuctionRarityPrices,
  type AuctionModeConfig,
  type AuctionRarityPriceMap,
} from '../config/auctionConfig.ts';
import {
  applyRouletteReplacement,
  getLegalRouletteReplacements,
} from '../utils/transferRouletteFormation.ts';
import {
  chooseAuctionBotBidDecision,
  chooseAuctionBotRegularTurnAction,
  chooseAuctionBotSlotForWonCard,
} from '../engine/auctionBotEngine.ts';
import {
  NBA_2K_SEED_PLAYERS,
  getEffectiveNbaCardPoints,
  getModeLegendsPool,
  optimizeFiveCardCourtPlacement,
  scoreNbaLineup,
} from '../data/nba2kData.ts';
import type {
  NbaGameModeId,
  NbaPlayerCard,
  NbaPosition,
  NbaStartingFiveSlots,
} from '../types/nba2k.ts';
import type {
  AuctionActiveLot,
  AuctionDiscardListing,
  AuctionHijackSnapshotState,
  AuctionMarketListing,
  AuctionPurchaseRecord,
  AuctionTransferRouletteSession,
  AuctionTransferRouletteSnapshotState,
  ClientWsMessage,
  HotRushStatus,
  MultiplayerRoomConfig,
  MultiplayerRoomSnapshot,
  MultiplayerSeatSummary,
  MysteryCardClueSnapshot,
  MysteryClueKind,
  MysteryDraftCardSlotSnapshot,
  MysteryDraftPhase,
  MysteryDraftSeatProgress,
  MysteryDraftSnapshot,
  MysteryHotPlayerOfferSnapshot,
  MysteryShieldSnapshot,
  MysteryTurnOfferSnapshot,
  NbaMatchSnapshot,
  PowerFlipMatchSnapshotState,
  RoomLeaderboardEntry,
  RoomSeatInfo,
  RoomSeriesState,
  RoomSport,
  SeriesLength,
  SnatchButtonState,
  SnatchMatchSnapshotState,
  SnatchResultSnapshot,
  SoccerMatchPhase,
  SoccerMatchSnapshot,
  SoccerScoreBreakdown,
  SoccerTelemetryEvent,
  SoccerTelemetryEventType,
  TriviaMatchSnapshotState,
  TriviaPublicOutcome,
  TriviaSeatStats,
} from '../types/multiplayer.ts';
import {
  evaluateMysteryFinalObjective,
  pickRandomMysteryFinalObjectiveId,
  type MysteryFinalObjectiveId,
  type MysteryFinalObjectiveStatus,
} from '../config/mysteryObjectives.ts';
import {
  captureSquadAthleteSnapshot,
  compareMysterymanRankings,
  evaluateMysterymanObjective,
  MYSTERYMAN_OBJECTIVE_BY_ID,
  selectFeasibleMysterymanObjective,
  type MysterymanObjectiveId,
  type MysterymanObjectiveSnapshot,
} from '../config/mysterymanObjectives.ts';
import {
  compareQuestRankings,
  countExactGoldCards,
  evaluateQuestObjective,
  getCardContinent,
  QUEST_EXACT_GOLD_TO_REVEAL,
  QUEST_FINAL_WHISTLE_BONUS,
  QUEST_MAX_ROUNDS,
  QUEST_OBJECTIVE_BY_ID,
  selectFeasibleQuestObjective,
  type QuestObjectiveId,
  type QuestObjectiveSnapshot,
} from '../config/questObjectives.ts';
import type {
  QuestEventKind,
  QuestEventNotification,
  QuestMatchSnapshotState,
} from '../types/multiplayer.ts';
import type { CricketLeagueId } from '../data/cricketConfig.ts';
import {
  CRICKET_LEAGUE_NAMES,
  CRICKET_FORMATIONS,
  fitsOverseasLimit,
  getPositionLabel,
  canEnterSquad,
  hasPlaceForPlayer,
  isCricketLeague,
  isOverseasPlayer,
  OVERSEAS_LIMIT_MESSAGE,
} from '../data/cricketMatch.ts';
import type { SharedSportModeId } from '../data/sportsConfig.ts';
import { getSeriesWinsNeeded, normalizeSeriesLength } from '../utils/series.ts';

const VALID_CRICKET_LEAGUES: readonly CricketLeagueId[] = ['INTERNATIONAL', 'IPL'];
const VALID_SHARED_MODES: readonly SharedSportModeId[] = ['mode-auction', 'mode-mystery', 'mode-trivia'];
const VALID_NFL_MODES: readonly SharedSportModeId[] = ['mode-auction', 'mode-mystery', 'mode-trivia'];
const VALID_SERIES_LENGTHS: readonly SeriesLength[] = [1, 3, 5];
import {
  SNATCH_REQUIRED_BONUS_POWERS,
  findEligibleSnatchCandidates,
  getActiveSnatchBonusPowerIds,
} from '../utils/mysterySnatch.ts';
import {
  TRIVIA_BOT_INTERCEPT_CHANCE,
  TRIVIA_RULES,
  getTriviaBotSkill,
  type TriviaBotSkill,
  type TriviaDifficulty,
  type TriviaTurnPhase,
} from '../config/triviaConfig.ts';
import {
  isTriviaAnswerCorrect,
  pickTriviaQuestion,
  type ServerTriviaQuestion,
} from './triviaQuestions.ts';
import { DRAFT_PICKS_PER_PLAYER, DRAFT_TIMES } from '../config/draftConfig.ts';
import { SQUAD_ABSENT_MANAGER_SEC } from '../config/squadConfig.ts';
import type { SquadMatch } from '../types/squad.ts';
import {
  buildSquadSnapshot,
  createSquadMatch,
  executeSquadBotStep,
  getSquadExpiresAt,
  getSquadMarketVersion,
  getSquadScore,
  getWaitingSeat,
  handleSquadAction,
  skipSquadManager,
  type InternalSquadMatch,
} from './squadMatchManager.ts';
import {
  buildSquadTriviaState,
  createSquadTriviaMatch,
  executeSquadTriviaBotStep,
  getSquadTriviaBotTurn,
  getSquadTriviaExpiresAt,
  getTriviaWaitingSeats,
  handleSquadTriviaAction,
  handleSquadTriviaTimeout,
  isSquadTrivia,
  skipTriviaManager,
} from './squadTrivia.ts';
import { NBA10_MAX_PLAYERS } from '../data/nba10Config.ts';
import {
  chooseTriviaBotDifficulty,
  chooseTriviaBotRewardReplacement,
  computeTriviaBotResponseDelayMs,
  getTriviaHotRushPool,
  computeTriviaDifficultyAvailability,
  drawTriviaHotRushPlayer,
  drawTriviaRewardPlayers,
  extractTriviaSlotPosition,
  rollTriviaBotAnswerCorrect,
} from './triviaHelpers.ts';

/** How long you see your new teammate before the match carries on. */
const HOT_RUSH_RESULT_MS = 1_800;
/** How long a rival manager takes to place its Hot Rush teammate. */
const HOT_RUSH_BOT_MS = 1_800;
/** How long a rival thinks in NBA and NFL matches. */
const SQUAD_BOT_MS = 1_000;
/** A short pause before the turn of a manager who has been gone for a while is skipped. */
const SKIP_ABSENT_MANAGER_MS = 1_500;
const SNATCH_BUSY_MESSAGE = 'A Snatch swap is being decided. Try again in a moment.';
/** How long a manager has to choose who leaves after a Snatch before the game chooses. */
const SNATCH_CHOICE_MS = 30_000;

const VALID_LEAGUES: LeagueName[] = [
  'Premier League',
  'La Liga',
  'Bundesliga',
  'Serie A',
  'Ligue 1',
  'Champions League',
  'World Cup',
];

const VALID_SOCCER_MODE_IDS = new Set<string>([
  'mode-mystery',
  'mode-auction',
  'mode-trivia',
  ...GAME_MODES_REGISTRY.map((m) => m.id),
]);
const VALID_NBA_MODES: NbaGameModeId[] = ['REGULAR', 'EAST', 'WEST', 'ALL_STAR'];
const POSITIONS: Position[] = ['GK', 'DEF', 'MID', 'ATK'];
const NBA_POSITIONS: NbaPosition[] = ['PG', 'SG', 'SF', 'PF', 'C'];
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_SOCCER_TURNS = 9999;
const SOCCER_TURN_DURATION_SEC = 60;
/** An auction ends when every manager passes this many turns in a row */
const MIN_NBA_BUZZER_TURN = 2;

function resolveSoccerModeId(raw?: string | null): GameModeId {
  if (raw === 'mode-auction') return 'mode-auction';
  if (raw === 'mode-trivia') return 'mode-trivia';
  return 'mode-mystery';
}

function getSoccerModeDef(ruleIds: string[], league?: LeagueName): GameModeDefinition {
  const modeId = resolveSoccerModeId(ruleIds[0]);
  return getMultiplayerSoccerModeDef(modeId, league);
}

function isLeagueLockedForSoccerMode(mode: GameModeDefinition, league: LeagueName): boolean {
  return Boolean(mode.lockedLeagues?.includes(league));
}

function coerceLeagueForSoccerMode(mode: GameModeDefinition, league: LeagueName): LeagueName {
  if (!VALID_LEAGUES.includes(league)) {
    return mode.recommendedLeague;
  }
  if (isLeagueLockedForSoccerMode(mode, league)) {
    return mode.recommendedLeague;
  }
  return league;
}

function mapSoccerPhaseToVictoryType(phase: SoccerMatchPhase): VictoryType | null {
  switch (phase) {
    case 'ENDED_100_KNOCKOUT':
      return 'KO_100';
    case 'ENDED_POWER_FINISH':
      return 'SQUAD_VICTORY';
    case 'ENDED_GAME_UP':
      return 'FINAL_WHISTLE';
    case 'ENDED_EMPTY_DECK':
      return 'EMPTY_DECK';
    default:
      return null;
  }
}

function mapVictoryTypeToSoccerPhase(
  vt: VictoryType
): Exclude<SoccerMatchPhase, 'DRAW' | 'SWAP_OR_THROW'> {
  switch (vt) {
    case 'KO_100':
      return 'ENDED_100_KNOCKOUT';
    case 'SQUAD_VICTORY':
      return 'ENDED_POWER_FINISH';
    case 'FINAL_WHISTLE':
      return 'ENDED_GAME_UP';
    case 'EMPTY_DECK':
      return 'ENDED_EMPTY_DECK';
  }
}

function toSoccerScoreBreakdown(sc: SinglePlayerSquadScore): SoccerScoreBreakdown {
  return {
    basePoints: sc.baseSquadPoints,
    teammateBonusPoints: sc.teammateBonusPoints,
    completionBonus: 0,
    ruleAdjustment: -sc.modePenaltyPoints,
    powerBonusPts: sc.directBonusPoints,
    super7Bonus: 0,
    finishBonus: sc.callerBonusPoints,
    defeatPenaltyPoints: sc.defeatPenaltyPoints,
    incompleteObjectivesPenaltyPoints: sc.incompleteObjectivesPenaltyPoints,
    nonCallerPenalty: sc.defeatPenaltyPoints,
    netScore: sc.totalMatchPoints,
  };
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Draws a random formation for every seat, each one different while there are enough of them.
 * In a rematch nobody gets the formation they just played.
 */
function drawSeatFormations(
  seats: readonly InternalSeat[],
  formations: readonly FormationSpec[],
  isRematch: boolean
): FormationSpec[] {
  let deck = shuffle([...formations]);
  return seats.map((seat) => {
    if (deck.length === 0) deck = shuffle([...formations]);
    const fresh = isRematch ? deck.findIndex((f) => f.id !== seat.formationId) : 0;
    return deck.splice(Math.max(0, fresh), 1)[0];
  });
}

function evaluateNbaSeatScore(
  slots: NbaStartingFiveSlots,
  mode: NbaGameModeId,
  featuredPlayer: NbaPlayerCard | null,
  seatState: {
    powerBonusPts: number;
    usedTeammatePower: boolean;
    usedChemistryPower: boolean;
    usedConferencePower: boolean;
    usedEliteMaxPower: boolean;
    usedAllStarPower: boolean;
    usedLegendTeams: string[];
  },
  isCaller: boolean,
  endedByBuzzer: boolean
) {
  const sc = scoreNbaLineup(slots, {
    mode,
    featuredPlayer,
    powerBonusPts: seatState.powerBonusPts,
    usedTeammatePower: seatState.usedTeammatePower,
    usedChemistryPower: seatState.usedChemistryPower,
    usedConferencePower: seatState.usedConferencePower,
    usedEliteMaxPower: seatState.usedEliteMaxPower,
    usedAllStarPower: seatState.usedAllStarPower,
    usedLegendTeams: seatState.usedLegendTeams,
    isCaller,
    endedByBuzzerBeater: endedByBuzzer,
  });

  return {
    ...sc,
    hasTeammateUnlock: sc.unlocks.hasTeammateUnlock,
    hasChemistryUnlock: sc.unlocks.hasChemistryUnlock,
    hasConferenceUnlock: sc.unlocks.hasConferenceUnlock,
    hasEliteMaxUnlock: sc.unlocks.hasEliteMaxUnlock,
    hasAllStarUnlock: sc.unlocks.hasAllStarUnlock,
    unusedLegendTeams: sc.unlocks.unusedLegendTeams,
  };
}

interface InternalSeat {
  seatIndex: number;
  playerId: string;
  playerToken: string;
  displayName: string;
  isHost: boolean;
  isBot: boolean;
  ready: boolean;
  connected: boolean;
  /** When a person left the match, while they are away */
  disconnectedAt?: number;
  formationId: string;
}

interface InternalSoccerSeatMatch {
  formationId: string;
  pitchSlots: Record<string, PlayerCard | null>;
  drawnCard: PlayerCard | null;
  pickedFromDiscardId: string | null;
  powerState: MatchPowerState;
  powerBonusPts: number;
  usedTwentyPtsPower: boolean;
  usedLegendClubs: string[];
  ruleBreakActive: boolean;
  usedSavannahPower: boolean;
  usedRisingSunPower: boolean;
  usedEuroSupremacyPower: boolean;
  usedGlobalElevenPower: boolean;
  usedAmericanAlliancePower: boolean;
  hotPlayerRevealed: boolean;
  hotPlayerRevealedTurn: number | null;
  hotPlayerRevealedAt: number | null;
  mysteryFinalObjectiveId?: MysteryFinalObjectiveId;
  mysteryFinalObjectiveRevealed?: boolean;
  mysterymanObjectiveId?: MysterymanObjectiveId;
  mysterymanUnlockSnapshot?: Record<string, string>;
  mysterymanEverQualified?: boolean;
  mysterymanQualifiedSince?: number | null;
  startingAthleteIds?: string[];
  replacedStartingAthleteIds?: string[];
  shieldUsed?: boolean;
  shieldedAthleteId?: string | null;
  questCompletedSince?: number | null;
  questSnatches?: number;
  questHotTrades?: number;
  questFlipcards?: number;
  coins?: number;
  directPurchaseUsed?: boolean;
  transferRouletteUsed?: boolean;
  transferRouletteSession?: AuctionTransferRouletteSession | null;
  hijackUsed?: boolean;
}

interface InternalPendingHijack {
  seatIndex: number;
  price: number;
  activatedAt: number;
  order: number;
}

interface InternalAuctionMatchData {
  config: AuctionModeConfig;
  auctionDecks: Record<Position, PlayerCard[]>;
  nominatorSeatIndex: number;
  pendingNextRegularTurnSeatIndex: number | null;
  retiredAthleteIds: string[];
  retiredNames: string[];
  activeLot: AuctionActiveLot | null;
  lotCounter: number;
  marketPlayers: AuctionMarketListing[];
  /** Shared Open Discard market (discards that all eligible managers passed on, buyable directly on regular turns) */
  discardMarket: AuctionDiscardListing[];
  /** Newly discarded players queued for immediate real-time Discard Bidding among opponents */
  pendingDiscardBidQueue: AuctionDiscardListing[];
  ownershipByAthleteId: Record<string, number>;
  purchasedThisTurn: boolean;
  purchaseHistory: AuctionPurchaseRecord[];
  lockedSeats: number[];
  nominationsUsedBySeat?: Record<number, number>;
  /** Server-only confidential hijack queue keyed by lotId — never serialized into public snapshots. */
  secretHijacks?: Record<string, InternalPendingHijack[]>;
  /** Monotonic activation order counter for strict first-activation priority. */
  hijackSeq?: number;
}

interface InternalHotRushEvent {
  eventId: string;
  eventNumber: number;
  triggeredBySeat: number;
  triggeredByName: string;
  startedAt: number;
  /** The random Hot Player teammate dealt to the manager who triggered the event */
  card: PlayerCard;
  status: HotRushStatus;
}

interface InternalHotRushState {
  eventNumber: number;
  usedBySeats: number[];
  activeEvent: InternalHotRushEvent | null;
}

interface InternalPowerFlipEvent {
  eventId: string;
  eventNumber: number;
  triggeredBySeat: number;
  triggeredByName: string;
  flippedPowerId: PowerCardId;
  startedAt: number;
  /** The random Hot Player teammate dealt to the manager who triggered Power Flip */
  card: PlayerCard;
  status: HotRushStatus;
}

interface InternalPowerFlipState {
  eventNumber: number;
  usedBySeats: number[];
  activeEvent: InternalPowerFlipEvent | null;
}

interface InternalSnatchPending {
  attemptId: string;
  seatIndex: number;
  targetSeatIndex: number;
  phase?: 'PICK_TARGET' | 'CHOOSE_SWAP';
  targetSlotKey: string;
  targetSlotKeys?: string[];
  /** The initiating manager's slots that may be given, smartest choice first. */
  slotKeys: string[];
  deadlineAt: number;
}

interface InternalSnatchState {
  usedBySeats: number[];
  /** A Snatch that found a player and waits for its manager to choose who leaves. */
  pending: InternalSnatchPending | null;
  snatchedAthleteIds: string[];
  lastResultBySeat: Record<number, SnatchResultSnapshot>;
  latestResult: SnatchResultSnapshot | null;
}

interface InternalTriviaActiveQuestion {
  question: ServerTriviaQuestion;
  hintUsedThisTurn: boolean;
  /** Missing in rooms saved before trivia had a Hot Rush */
  hotRushOn?: boolean;
  doubleChanceOn?: boolean;
  onSecondTry?: boolean;
  /** Set when a manager intercepts the question from the rival who missed it */
  interceptedFrom?: { seatIndex: number; name: string };
  submittedAnswer: string | null;
  isCorrect: boolean | null;
}

interface InternalTriviaMatchData {
  turnOrder: number[];
  turnOrderCursor: number;
  turnPhase: TriviaTurnPhase;
  turnStartedAt: number;
  turnExpiresAt: number;
  turnDurationSec: number;
  availablePool: PlayerCard[];
  matchUsedQuestionIds: string[];
  seatUsedQuestionIds: Record<number, string[]>;
  activeQuestion: InternalTriviaActiveQuestion | null;
  /** KICKOFF: people whose squad reveal hasn't finished. Empty once the countdown runs. */
  kickoffWaiting?: number[];
  /** INTERCEPT_WINDOW: seats that can still intercept and haven't passed */
  interceptWaiting?: number[];
  reservedRewardOptions: PlayerCard[] | null;
  seatStats: Record<number, TriviaSeatStats>;
  /** Missing in rooms saved before missed answers were shown to everyone */
  shownAnswer?: { text: string; until: number } | null;
  lastPublicOutcome: TriviaPublicOutcome | null;
  botSkillBySeat: Record<number, TriviaBotSkill>;
}

interface InternalMysteryTurnOffer {
  offerId: string;
  seatIndex: number;
  turnNumber: number;
  /** Server-only full PlayerCards; NEVER serialized directly to clients. */
  cards: PlayerCard[];
  /** Fixed single clue kind assigned to each offered card for the duration of the turn. */
  clueKinds?: MysteryClueKind[];
}

interface InternalMysteryHotPlayerOffer {
  offerId: string;
  seatIndex: number;
  advanceTurnAfterPick: boolean;
  /** Server-only candidate PlayerCards; NEVER serialized directly to clients. */
  cards: PlayerCard[];
  /** Fixed single clue kind assigned to each candidate card. */
  clueKinds?: MysteryClueKind[];
  /** Server-computed unowned teammate counts per candidate index (bot/internal only, never sent to clients). */
  teammatesInPool: number[];
}

interface InternalMysteryDraftSlot {
  slotIndex: number;
  /** Server-only candidate PlayerCard; NEVER sent to clients while on the board. */
  card: PlayerCard;
  clueKind: MysteryClueKind;
  claimedBySeatIndex: number | null;
}

interface InternalMysteryDraft {
  draftId: string;
  roundNumber: number;
  phase: MysteryDraftPhase;
  maxPicks: number;
  board: InternalMysteryDraftSlot[];
  /** Private revealed cards drafted by each manager waiting to be placed or permanently discarded. */
  handsBySeat: Record<number, PlayerCard[]>;
  pickedCountBySeat: Record<number, number>;
  /** Connected human seats that pressed Ready during READY phase. */
  readySeats: number[];
  /** Epoch ms when the active phase ends automatically, or null when waiting without a clock. */
  phaseEndsAt: number | null;
  /** Remaining ms saved while paused for an ability, Hot Player pick, or zero connected humans. */
  pausedMsLeft: number | null;
}

const DRAFT_BOT_PICK_MIN_MS = 850;
const DRAFT_BOT_PICK_SPREAD_MS = 900;
const DRAFT_BOT_RESOLVE_MS = 600;

interface InternalSoccerMatch {
  kind: 'soccer';
  league: LeagueName;
  ruleIds: string[];
  turnNumber: number;
  maxTurns: number;
  activeSeatIndex: number;
  phase: SoccerMatchPhase;
  finishReason: string | null;
  specialCard: PlayerCard | null;
  decks: Record<Position, PlayerCard[]>;
  discardPile: PlayerCard[];
  seatMatches: Record<number, InternalSoccerSeatMatch>;
  callerSeat: number | null;
  winnerSeat: number | null;
  leaderboardRecorded?: boolean;
  matchStartedAt: number;
  turnStartedAt: number;
  turnDurationSec: number;
  telemetryEvents: SoccerTelemetryEvent[];
  auctionData?: InternalAuctionMatchData;
  hotRush?: InternalHotRushState;
  powerFlip?: InternalPowerFlipState;
  snatch?: InternalSnatchState;
  mysteryTurnOffer?: InternalMysteryTurnOffer | null;
  mysteryDraft?: InternalMysteryDraft | null;
  retiredDraftAthleteIds?: string[];
  retiredDraftAthleteNames?: string[];
  retiredDraftLastCard?: PlayerCard | null;
  /** Consecutive revealed-Hot-Player common pools dealt without an eligible Hot teammate (0..2). */
  poolsSinceHotTeammate?: number;
  mysteryHotPlayerOffer?: InternalMysteryHotPlayerOffer | null;
  mysteryHotPlayerChosenBySeat?: number | null;
  mysteryNoQualifiedWinner?: boolean;
  questObjectiveId?: QuestObjectiveId;
  questRoundNumber?: number;
  questMaxRounds?: number;
  questFinalResponseTriggeredBySeat?: number | null;
  questFinalResponsePendingSeats?: number[];
  questIncompleteResult?: boolean;
  questLatestEvent?: QuestEventNotification | null;
  hotTradeUsedBySeats?: number[];
  hotTradeLastResultBySeat?: Record<
    number,
    { sacrificedName: string; receivedName: string; position: Position; timestamp: number }
  >;
  triviaData?: InternalTriviaMatchData;
  logs: string[];
}

interface InternalNbaSeatMatch {
  slots: NbaStartingFiveSlots;
  drawnCard: NbaPlayerCard | null;
  pickedFromDiscardId: string | null;
  powerBonusPts: number;
  usedTeammatePower: boolean;
  usedChemistryPower: boolean;
  usedConferencePower: boolean;
  usedEliteMaxPower: boolean;
  usedAllStarPower: boolean;
  usedLegendTeams: string[];
}

interface InternalNbaMatch {
  kind: 'nba';
  mode: NbaGameModeId;
  turnNumber: number;
  activeSeatIndex: number;
  phase: 'DRAW' | 'SWAP_OR_THROW' | 'ENDED_BUZZER_BEATER' | 'ENDED_EMPTY_DECK';
  featuredPlayer: NbaPlayerCard | null;
  deck: NbaPlayerCard[];
  discardPile: NbaPlayerCard[];
  seatMatches: Record<number, InternalNbaSeatMatch>;
  callerSeat: number | null;
  winnerSeat: number | null;
  leaderboardRecorded?: boolean;
  logs: string[];
}

interface InternalRoom {
  code: string;
  roomName: string;
  status: 'LOBBY' | 'PLAYING' | 'ENDED';
  matchNumber: number;
  rosterLocked: boolean;
  rematchVotes: number[];
  series?: RoomSeriesState | null;
  leaderboard: RoomLeaderboardEntry[];
  config: MultiplayerRoomConfig;
  seats: InternalSeat[];
  match: InternalSoccerMatch | InternalNbaMatch | InternalSquadMatch | null;
  createdAt: number;
  updatedAt: number;
  botTimer: ReturnType<typeof setTimeout> | null;
  turnTimer: ReturnType<typeof setTimeout> | null;
  hotRushBotTimer: ReturnType<typeof setTimeout> | null;
  hotRushCloseTimer: ReturnType<typeof setTimeout> | null;
  powerFlipBotTimer: ReturnType<typeof setTimeout> | null;
  powerFlipCloseTimer: ReturnType<typeof setTimeout> | null;
  snatchTimer: ReturnType<typeof setTimeout> | null;
  draftBotTimer?: ReturnType<typeof setTimeout> | null;
  draftRoundTimer?: ReturnType<typeof setTimeout> | null;
}

const ROOMS_STORE_PATH = path.resolve(process.cwd(), '.data', 'multiplayer-rooms.json');
const TELEMETRY_LOG_PATH = path.resolve(process.cwd(), '.data', 'mystery-telemetry.jsonl');

export class MultiplayerRoomManager {
  private rooms = new Map<string, InternalRoom>();
  private onRoomChanged: (code: string) => void;
  private onKickSeat: (code: string, playerId: string, reason: string) => void;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private persistDirty = false;
  private persistInFlight = false;
  private auctionMarketCache = new WeakMap<
    InternalAuctionMatchData,
    { version: number; listings: AuctionMarketListing[] }
  >();

  constructor(
    onRoomChanged: (code: string) => void,
    onKickSeat: (code: string, playerId: string, reason: string) => void
  ) {
    this.onRoomChanged = onRoomChanged;
    this.onKickSeat = onKickSeat;
    this.loadRoomsFromDisk();
  }

  private sanitizeName(raw: unknown, fallback = 'Manager'): string {
    if (typeof raw !== 'string') return fallback;
    const clean = raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 24);
    return clean || fallback;
  }

  private sanitizeRoomName(raw: unknown, fallback = 'SquadBreak Room'): string {
    if (typeof raw !== 'string') return fallback;
    const clean = raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 32);
    return clean || fallback;
  }

  private loadRoomsFromDisk() {
    try {
      if (!fs.existsSync(ROOMS_STORE_PATH)) return;
      const raw = fs.readFileSync(ROOMS_STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Array<Omit<InternalRoom, 'botTimer' | 'turnTimer'>>;
      if (!Array.isArray(parsed)) return;
      const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
      for (const item of parsed) {
        if (!item?.code || item.updatedAt < cutoff) continue;
        const resolvedRuleId = resolveSoccerModeId(item.config?.soccerRuleIds?.[0]);
        const normalizedConfig: MultiplayerRoomConfig = {
          ...item.config,
          soccerRuleIds:
            item.config?.sport === 'soccer'
              ? [resolvedRuleId]
              : item.config?.soccerRuleIds ?? ['mode-mystery'],
          cricketLeague: VALID_CRICKET_LEAGUES.includes(item.config?.cricketLeague as CricketLeagueId)
            ? (item.config?.cricketLeague as CricketLeagueId)
            : 'INTERNATIONAL',
          cricketModeId: VALID_SHARED_MODES.includes(item.config?.cricketModeId as SharedSportModeId)
            ? (item.config?.cricketModeId as SharedSportModeId)
            : 'mode-mystery',
          basketballModeId: VALID_SHARED_MODES.includes(item.config?.basketballModeId as SharedSportModeId)
            ? (item.config?.basketballModeId as SharedSportModeId)
            : 'mode-mystery',
          nflModeId: VALID_NFL_MODES.includes(item.config?.nflModeId as SharedSportModeId)
            ? (item.config?.nflModeId as SharedSportModeId)
            : 'mode-mystery',
          fillWithBots: item.config?.fillWithBots !== false,
          seriesLength: normalizeSeriesLength(item.config?.seriesLength),
          auctionBudget: normalizeAuctionBudget(item.config?.auctionBudget),
          auctionNominations: normalizeAuctionNominations(item.config?.auctionNominations),
          auctionPriceOverrides: item.config?.auctionPriceOverrides
            ? normalizeAuctionRarityPrices(item.config.auctionPriceOverrides)
            : undefined,
        };
        const room: InternalRoom = {
          ...item,
          config: normalizedConfig,
          roomName: this.sanitizeRoomName(item.roomName, `Room ${item.code}`),
          matchNumber: typeof item.matchNumber === 'number' ? item.matchNumber : 0,
          rosterLocked: Boolean(item.rosterLocked),
          rematchVotes: Array.isArray(item.rematchVotes) ? item.rematchVotes : [],
          series:
            item.series && VALID_SERIES_LENGTHS.includes(item.series.bestOf) && item.series.bestOf > 1
              ? item.series
              : null,
          leaderboard: Array.isArray(item.leaderboard) ? item.leaderboard : [],
          seats: Array.isArray(item.seats)
            ? item.seats.map((s) => ({
                ...s,
                connected: s.isBot ? true : false,
              }))
            : [],
          botTimer: null,
          turnTimer: null,
          hotRushBotTimer: null,
          hotRushCloseTimer: null,
          powerFlipBotTimer: null,
          powerFlipCloseTimer: null,
          snatchTimer: null,
        };
        const squadMatch = room.match?.kind === 'nba10' || room.match?.kind === 'nfl11' ? room.match : null;
        if (squadMatch && !squadMatch.hotPlayer) {
          // Saved before NBA and NFL matches got the rules of the soccer modes
          room.match = null;
          room.status = 'LOBBY';
        }
        if (room.match && room.match.kind === 'soccer') {
          // Older saves have no locked squads
          if (room.match.auctionData) room.match.auctionData.lockedSeats ??= [];
          const smMap = room.match.seatMatches || {};
          for (const key of Object.keys(smMap)) {
            const sm = smMap[Number(key)];
            if (sm) {
              if (typeof sm.hotPlayerRevealed !== 'boolean') {
                sm.hotPlayerRevealed = false;
                sm.hotPlayerRevealedTurn = null;
                sm.hotPlayerRevealedAt = null;
              }
              if (typeof sm.transferRouletteUsed !== 'boolean') {
                sm.transferRouletteUsed = false;
              }
              if (typeof sm.hijackUsed !== 'boolean') {
                sm.hijackUsed = false;
              }
              if (
                !sm.transferRouletteSession ||
                !Array.isArray(sm.transferRouletteSession.options) ||
                sm.transferRouletteSession.options.length === 0
              ) {
                sm.transferRouletteSession = null;
              }
            }
          }
          if (typeof room.match.matchStartedAt !== 'number') {
            room.match.matchStartedAt = room.updatedAt || Date.now();
          }
          if (typeof room.match.turnStartedAt !== 'number') {
            room.match.turnStartedAt = Date.now();
          }
          if (typeof room.match.turnDurationSec !== 'number') {
            room.match.turnDurationSec = SOCCER_TURN_DURATION_SEC;
          }
          // Rooms saved while trivia turns still had a step after the transfer
          const savedTrivia = room.match.triviaData;
          if (savedTrivia && (savedTrivia.turnPhase as string) === 'POST_TRANSFER_ACTIONS') {
            savedTrivia.turnPhase = 'QUESTION_SELECTION';
          }
          if (!Array.isArray(room.match.telemetryEvents)) {
            room.match.telemetryEvents = [];
          }
          const loadedModeId = resolveSoccerModeId(room.match.ruleIds?.[0]);
          if (loadedModeId === 'mode-mystery' && room.status === 'PLAYING') {
            // Hot Rush has been removed from soccer Mystery Mode.
            room.match.hotRush = undefined;
            const prevPf = room.match.powerFlip as Partial<InternalPowerFlipState> | undefined;
            room.match.powerFlip = {
              eventNumber: typeof prevPf?.eventNumber === 'number' ? prevPf.eventNumber : 0,
              usedBySeats: Array.isArray(prevPf?.usedBySeats) ? prevPf.usedBySeats : [],
              activeEvent: prevPf?.activeEvent?.card ? prevPf.activeEvent : null,
            };
            const prevSnatch = room.match.snatch as Partial<InternalSnatchState> | undefined;
            room.match.snatch = {
              usedBySeats: Array.isArray(prevSnatch?.usedBySeats) ? prevSnatch.usedBySeats : [],
              pending: prevSnatch?.pending?.attemptId ? prevSnatch.pending : null,
              snatchedAthleteIds: Array.isArray(prevSnatch?.snatchedAthleteIds)
                ? prevSnatch.snatchedAthleteIds
                : [],
              lastResultBySeat:
                prevSnatch?.lastResultBySeat && typeof prevSnatch.lastResultBySeat === 'object'
                  ? prevSnatch.lastResultBySeat
                  : {},
              latestResult: prevSnatch?.latestResult ?? null,
            };
            // Ensure any persisted Shield is cleared if its player is no longer in the XI
            for (const sm of Object.values(room.match.seatMatches)) {
              if (
                sm?.shieldedAthleteId &&
                !Object.values(sm.pitchSlots).some((c) => c?.athleteId === sm.shieldedAthleteId)
              ) {
                sm.shieldedAthleteId = null;
              }
            }
            if (!Array.isArray(room.match.retiredDraftAthleteIds)) {
              room.match.retiredDraftAthleteIds = [];
            }
            if (!Array.isArray(room.match.retiredDraftAthleteNames)) {
              room.match.retiredDraftAthleteNames = [];
            }
            if (typeof room.match.poolsSinceHotTeammate !== 'number') {
              room.match.poolsSinceHotTeammate = 0;
            }
            room.match.mysteryTurnOffer = null;
            if (room.match.mysteryDraft) {
              if (!Array.isArray(room.match.mysteryDraft.readySeats)) {
                room.match.mysteryDraft.readySeats = [];
              }
              if (
                room.match.mysteryDraft.phase !== 'READY' &&
                room.match.mysteryDraft.phase !== 'CLUES' &&
                room.match.mysteryDraft.phase !== 'PICKING' &&
                room.match.mysteryDraft.phase !== 'RESOLVING'
              ) {
                room.match.mysteryDraft.phase = 'READY';
                room.match.mysteryDraft.phaseEndsAt = null;
                room.match.mysteryDraft.pausedMsLeft = null;
              }
            } else if (!room.match.mysteryHotPlayerOffer) {
              this.initMysteryDraftReady(room, room.match, 0);
            }
          } else if (loadedModeId !== 'mode-mystery') {
            room.match.hotRush = undefined;
            room.match.powerFlip = undefined;
            room.match.snatch = undefined;
            room.match.mysteryTurnOffer = null;
            room.match.mysteryDraft = null;
            room.match.mysteryHotPlayerOffer = null;
          }
        }
        if ((room.status === 'PLAYING' || room.status === 'ENDED') && !room.match) {
          room.status = 'LOBBY';
        }
        this.rooms.set(room.code, room);
      }
    } catch {
      // Ignore corrupt or missing persistence file
    }
  }

  private schedulePersistRooms(_immediate = false) {
    this.persistDirty = true;
    if (this.saveTimer !== null || this.persistInFlight) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.flushPersistRooms();
    }, 40);
  }

  private async flushPersistRooms() {
    if (this.persistInFlight) return;
    this.persistInFlight = true;
    try {
      while (this.persistDirty) {
        this.persistDirty = false;
        const serializable = Array.from(this.rooms.values()).map(
          ({
            botTimer: _bt,
            turnTimer: _tt,
            hotRushBotTimer: _hrb,
            hotRushCloseTimer: _hrc,
            powerFlipBotTimer: _pfb,
            powerFlipCloseTimer: _pfc,
            snatchTimer: _st,
            ...rest
          }) => rest
        );
        const json = JSON.stringify(serializable);
        await fs.promises.mkdir(path.dirname(ROOMS_STORE_PATH), { recursive: true });
        const tmpPath = `${ROOMS_STORE_PATH}.tmp`;
        await fs.promises.writeFile(tmpPath, json, 'utf8');
        await fs.promises.rename(tmpPath, ROOMS_STORE_PATH);
      }
    } catch {
      // Ignore disk write errors in read-only environments
    } finally {
      this.persistInFlight = false;
      if (this.persistDirty && this.saveTimer === null) {
        this.schedulePersistRooms();
      }
    }
  }

  private hashAuctionMarket(
    match: InternalSoccerMatch,
    auc: InternalAuctionMatchData,
    specialId: string
  ): number {
    let hash = 2166136261;
    const feed = (token: string) => {
      for (let i = 0; i < token.length; i++) {
        hash ^= token.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
      hash ^= 124;
      hash = Math.imul(hash, 16777619);
    };
    for (const pos of ['GK', 'DEF', 'MID', 'ATK'] as const) {
      for (const card of auc.auctionDecks[pos]) feed(card.athleteId);
      feed(pos);
    }
    for (const id of auc.retiredAthleteIds) feed(id);
    const owned = Object.keys(auc.ownershipByAthleteId).sort();
    for (const id of owned) feed(`${id}:${auc.ownershipByAthleteId[id]}`);
    for (const sm of Object.values(match.seatMatches)) {
      if (sm?.transferRouletteSession?.options) {
        for (const opt of sm.transferRouletteSession.options) {
          feed(`tr:${opt.athleteId}`);
        }
      }
    }
    feed(specialId);
    feed(String(auc.config.rarityPrices.BRONZE));
    feed(String(auc.config.rarityPrices.SILVER));
    feed(String(auc.config.rarityPrices.GOLD));
    feed(String(auc.config.rarityPrices.ELITE));
    feed(String(auc.config.rarityPrices.LEGEND));
    return hash >>> 0;
  }

  private getAuctionMarketListings(
    match: InternalSoccerMatch
  ): { version: number; listings: AuctionMarketListing[] } {
    const auc = match.auctionData!;
    const version = this.hashAuctionMarket(match, auc, match.specialCard?.athleteId ?? '');
    const cached = this.auctionMarketCache.get(auc);
    if (cached && cached.version === version) return cached;
    const listings = [
      ...auc.auctionDecks.GK,
      ...auc.auctionDecks.DEF,
      ...auc.auctionDecks.MID,
      ...auc.auctionDecks.ATK,
    ]
      .filter((card) => !isLegendCard(card) && !this.isAuctionCardRetiredOrOwned(auc, match, card))
      .map((player) => ({
        player,
        price: getPlayerMarketPrice(player, auc.config),
      }));
    const next = { version, listings };
    this.auctionMarketCache.set(auc, next);
    return next;
  }

  public getAuctionMarketVersion(code: string): number | null {
    const room = this.rooms.get(code);
    if (room?.match?.kind === 'nba10' || room?.match?.kind === 'nfl11') {
      return room.match.mode === 'AUCTION' ? getSquadMarketVersion(room.match) : null;
    }
    if (!room?.match || room.match.kind !== 'soccer' || !room.match.auctionData) return null;
    return this.getAuctionMarketListings(room.match).version;
  }

  public normalizeCode(raw: unknown): string | null {
    if (typeof raw !== 'string') return null;
    const upper = raw.trim().toUpperCase();
    return /^[A-Z2-9]{6}$/.test(upper) ? upper : null;
  }

  private generateUniqueCode(): string {
    for (let attempt = 0; attempt < 50; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return `SB${crypto.randomInt(1000, 9999)}`;
  }

  private clearHotRushTimers(room: InternalRoom) {
    if (room.hotRushCloseTimer) {
      clearTimeout(room.hotRushCloseTimer);
      room.hotRushCloseTimer = null;
    }
    if (room.hotRushBotTimer) {
      clearTimeout(room.hotRushBotTimer);
      room.hotRushBotTimer = null;
    }
  }

  private clearPowerFlipTimers(room: InternalRoom) {
    if (room.powerFlipCloseTimer) {
      clearTimeout(room.powerFlipCloseTimer);
      room.powerFlipCloseTimer = null;
    }
    if (room.powerFlipBotTimer) {
      clearTimeout(room.powerFlipBotTimer);
      room.powerFlipBotTimer = null;
    }
  }

  private clearRoomTimers(room: InternalRoom) {
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = null;
    }
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }
    this.clearHotRushTimers(room);
    this.clearPowerFlipTimers(room);
    this.clearSnatchTimer(room);
    this.clearDraftTimers(room);
  }

  private pruneOldRooms() {
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    for (const [code, room] of this.rooms.entries()) {
      if (room.updatedAt < cutoff) {
        this.clearRoomTimers(room);
        this.rooms.delete(code);
      }
    }
  }

  private recordRoomLeaderboard(
    room: InternalRoom,
    entries: Array<{ seat: InternalSeat; score: number; won: boolean }>
  ) {
    for (const { seat, score, won } of entries) {
      const keyId = seat.isBot
        ? `bot:${seat.displayName.trim().toLowerCase()}`
        : seat.playerId;
      let existing = room.leaderboard.find((e) => e.playerId === keyId);
      if (!existing) {
        existing = {
          playerId: keyId,
          displayName: seat.displayName,
          isHost: seat.isHost,
          isBot: seat.isBot,
          matchesPlayed: 0,
          wins: 0,
          totalPoints: 0,
          bestScore: score,
          lastScore: score,
          lastMatchNumber: room.matchNumber,
        };
        room.leaderboard.push(existing);
      } else {
        existing.displayName = seat.displayName;
        existing.isHost = seat.isHost;
      }
      existing.matchesPlayed += 1;
      if (won) existing.wins += 1;
      existing.totalPoints += score;
      existing.bestScore =
        existing.matchesPlayed === 1 ? score : Math.max(existing.bestScore, score);
      existing.lastScore = score;
      existing.lastMatchNumber = room.matchNumber;
    }

    room.leaderboard.sort(
      (a, b) =>
        b.wins - a.wins ||
        b.totalPoints - a.totalPoints ||
        b.bestScore - a.bestScore ||
        a.displayName.localeCompare(b.displayName)
    );

    if (room.series && room.series.status === 'IN_PROGRESS') {
      room.series.gamesPlayed += 1;
      for (const { seat, score, won } of entries) {
        const keyId = seat.isBot
          ? `bot:${seat.displayName.trim().toLowerCase()}`
          : seat.playerId;
        let standing = room.series.standings.find((e) => e.playerId === keyId);
        if (!standing) {
          standing = {
            playerId: keyId,
            displayName: seat.displayName,
            isBot: seat.isBot,
            wins: 0,
            totalPoints: 0,
          };
          room.series.standings.push(standing);
        } else {
          standing.displayName = seat.displayName;
        }
        if (won) standing.wins += 1;
        standing.totalPoints += score;
      }
      room.series.standings.sort(
        (a, b) =>
          b.wins - a.wins ||
          b.totalPoints - a.totalPoints ||
          a.displayName.localeCompare(b.displayName)
      );
      const leader = room.series.standings[0];
      if (leader && leader.wins >= room.series.winsNeeded) {
        room.series.status = 'COMPLETE';
        room.series.championPlayerId = leader.playerId;
        room.series.championName = leader.displayName;
      }
    }
  }

  public createRoom(params: {
    displayName?: string;
    roomName?: string;
    sport?: RoomSport;
    league?: LeagueName;
    soccerMode?: string;
    nbaMode?: NbaGameModeId;
    cricketLeague?: CricketLeagueId;
    cricketModeId?: SharedSportModeId;
    basketballModeId?: SharedSportModeId;
    nflModeId?: SharedSportModeId;
    seriesLength?: SeriesLength;
    auctionBudget?: number;
    auctionPriceOverrides?: Partial<AuctionRarityPriceMap>;
    auctionNominations?: number;
  }) {
    this.pruneOldRooms();
    const code = this.generateUniqueCode();
    const sport: RoomSport =
      params.sport === 'nba'
        ? 'nba'
        : params.sport === 'cricket'
          ? 'cricket'
          : params.sport === 'nfl'
            ? 'nfl'
            : 'soccer';
    const initialSoccerMode = resolveSoccerModeId(params.soccerMode);
    const initialModeDef = getMultiplayerSoccerModeDef(initialSoccerMode);
    const requestedLeague: LeagueName = VALID_LEAGUES.includes(params.league as LeagueName)
      ? (params.league as LeagueName)
      : initialModeDef.recommendedLeague;
    const league: LeagueName = coerceLeagueForSoccerMode(initialModeDef, requestedLeague);
    const nbaMode: NbaGameModeId = VALID_NBA_MODES.includes(params.nbaMode as NbaGameModeId)
      ? (params.nbaMode as NbaGameModeId)
      : 'REGULAR';
    const cricketLeague: CricketLeagueId = VALID_CRICKET_LEAGUES.includes(params.cricketLeague as CricketLeagueId)
      ? (params.cricketLeague as CricketLeagueId)
      : 'INTERNATIONAL';
    const cricketModeId: SharedSportModeId = VALID_SHARED_MODES.includes(params.cricketModeId as SharedSportModeId)
      ? (params.cricketModeId as SharedSportModeId)
      : 'mode-mystery';
    const basketballModeId: SharedSportModeId = VALID_SHARED_MODES.includes(params.basketballModeId as SharedSportModeId)
      ? (params.basketballModeId as SharedSportModeId)
      : 'mode-mystery';
    const nflModeId: SharedSportModeId = VALID_NFL_MODES.includes(params.nflModeId as SharedSportModeId)
      ? (params.nflModeId as SharedSportModeId)
      : 'mode-mystery';

    const playerId = `p-${crypto.randomBytes(6).toString('hex')}`;
    const playerToken = crypto.randomBytes(16).toString('hex');
    const hostDisplayName = this.sanitizeName(params.displayName, 'Host');
    const defaultRoomName = `${hostDisplayName}'s Room`;

    const hostSeat: InternalSeat = {
      seatIndex: 0,
      playerId,
      playerToken,
      displayName: hostDisplayName,
      isHost: true,
      isBot: false,
      ready: true,
      connected: false,
      formationId: 'frm-433',
    };

    const room: InternalRoom = {
      code,
      roomName: this.sanitizeRoomName(params.roomName, defaultRoomName),
      status: 'LOBBY',
      matchNumber: 0,
      rosterLocked: false,
      rematchVotes: [],
      series: null,
      leaderboard: [],
      config: {
        sport,
        league,
        soccerRuleIds: [initialSoccerMode],
        nbaMode,
        cricketLeague,
        cricketModeId,
        basketballModeId,
        nflModeId,
        maxPlayers: 4,
        fillWithBots: true,
        seriesLength: normalizeSeriesLength(params.seriesLength),
        auctionBudget: normalizeAuctionBudget(params.auctionBudget),
        auctionNominations: normalizeAuctionNominations(params.auctionNominations),
        auctionPriceOverrides: params.auctionPriceOverrides
          ? normalizeAuctionRarityPrices(params.auctionPriceOverrides)
          : undefined,
      },
      seats: [hostSeat],
      match: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      botTimer: null,
      turnTimer: null,
      hotRushBotTimer: null,
      hotRushCloseTimer: null,
      powerFlipBotTimer: null,
      powerFlipCloseTimer: null,
      snatchTimer: null,
    };

    this.rooms.set(code, room);
    this.schedulePersistRooms(true);
    return {
      room: this.serializeForSeat(room, 0),
      playerToken,
      playerId,
    };
  }

  public getRoomPreview(codeRaw: string) {
    const code = this.normalizeCode(codeRaw);
    if (!code) return null;
    const room = this.rooms.get(code);
    if (!room) return null;
    return {
      code: room.code,
      roomName: room.roomName,
      status: room.status,
      matchNumber: room.matchNumber,
      rosterLocked: room.rosterLocked,
      config: room.config,
      playerCount: room.seats.filter((s) => !s.isBot).length,
      maxPlayers: room.config.maxPlayers,
      hostName: room.seats.find((s) => s.isHost)?.displayName ?? 'Host',
      seats: room.seats.map((s) => ({
        displayName: s.displayName,
        isHost: s.isHost,
        ready: s.ready,
      })),
    };
  }

  public joinRoom(codeRaw: string, params: { displayName?: string; playerToken?: string }) {
    const code = this.normalizeCode(codeRaw);
    if (!code) return { error: 'Invalid room code format. Use a 6-character code.', status: 400 };
    const room = this.rooms.get(code);
    if (!room) return { error: `Room ${code} was not found or has expired.`, status: 404 };

    // Reconnect existing specific player if matching token provided
    if (params.playerToken) {
      const existing = room.seats.find((s) => !s.isBot && s.playerToken === params.playerToken);
      if (existing) {
        if (params.displayName) {
          existing.displayName = this.sanitizeName(params.displayName, existing.displayName);
          const lbEntry = room.leaderboard.find((e) => e.playerId === existing.playerId);
          if (lbEntry) lbEntry.displayName = existing.displayName;
        }
        room.updatedAt = Date.now();
        this.schedulePersistRooms();
        this.onRoomChanged(code);
        return {
          room: this.serializeForSeat(room, existing.seatIndex),
          playerToken: existing.playerToken,
          playerId: existing.playerId,
        };
      }
    }

    // If this room is locked to its specific players, allow offline registered players to reclaim by exact name
    if (room.rosterLocked) {
      const candidateName = this.sanitizeName(params.displayName, '').toLowerCase();
      const reclaimSeat = candidateName
        ? room.seats.find(
            (s) =>
              !s.isBot &&
              !s.connected &&
              s.displayName.trim().toLowerCase() === candidateName
          )
        : undefined;
      if (reclaimSeat) {
        room.updatedAt = Date.now();
        this.schedulePersistRooms();
        this.onRoomChanged(code);
        return {
          room: this.serializeForSeat(room, reclaimSeat.seatIndex),
          playerToken: reclaimSeat.playerToken,
          playerId: reclaimSeat.playerId,
        };
      }
      return {
        error: `${room.roomName} (${code}) is locked to its specific registered players.`,
        status: 403,
      };
    }

    if (room.status !== 'LOBBY') {
      return { error: `Room ${code} has already started its match.`, status: 409 };
    }

    const humanSeats = room.seats.filter((s) => !s.isBot);
    if (humanSeats.length >= room.config.maxPlayers) {
      return { error: `Room ${code} is full (${humanSeats.length}/${room.config.maxPlayers} players).`, status: 409 };
    }

    const nextIndex = humanSeats.length;
    const playerId = `p-${crypto.randomBytes(6).toString('hex')}`;
    const playerToken = crypto.randomBytes(16).toString('hex');
    const guestSeat: InternalSeat = {
      seatIndex: nextIndex,
      playerId,
      playerToken,
      displayName: this.sanitizeName(params.displayName, `Player ${nextIndex + 1}`),
      isHost: false,
      isBot: false,
      ready: false,
      connected: false,
      formationId: FORMATIONS[nextIndex % FORMATIONS.length].id,
    };

    room.seats.push(guestSeat);
    room.updatedAt = Date.now();
    this.schedulePersistRooms(true);
    this.onRoomChanged(code);

    return {
      room: this.serializeForSeat(room, guestSeat.seatIndex),
      playerToken,
      playerId,
    };
  }

  public hasRoom(codeRaw: string): boolean {
    const code = this.normalizeCode(codeRaw);
    if (!code) return false;
    return this.rooms.has(code);
  }

  public authenticateSocket(codeRaw: string, playerToken: string) {
    const code = this.normalizeCode(codeRaw);
    if (!code) return null;
    const room = this.rooms.get(code);
    if (!room) return null;
    const seat = room.seats.find((s) => !s.isBot && s.playerToken === playerToken);
    if (!seat) return null;
    seat.connected = true;
    delete seat.disconnectedAt;
    room.updatedAt = Date.now();
    if (room.status === 'PLAYING') {
      this.ensureHotRushTimers(room);
      this.ensurePowerFlipTimers(room);
      this.scheduleSnatchTimeout(room);
      this.scheduleBotIfNeeded(room);
      this.scheduleTurnTimerIfNeeded(room);
    }
    return { room, seatIndex: seat.seatIndex, playerId: seat.playerId };
  }

  public getRoomTelemetry(codeRaw: string) {
    const code = this.normalizeCode(codeRaw);
    if (!code) return null;
    const room = this.rooms.get(code);
    if (!room || !room.match || room.match.kind !== 'soccer') return null;
    return {
      code: room.code,
      matchNumber: room.matchNumber,
      league: room.match.league,
      modeId: room.match.ruleIds[0] ?? 'mode-mystery',
      status: room.status,
      matchStartedAt: room.match.matchStartedAt,
      eventCount: room.match.telemetryEvents.length,
      events: room.match.telemetryEvents,
    };
  }

  /** A person has left a match, and may come back. */
  private leaveSeat(room: InternalRoom, seat: InternalSeat) {
    seat.connected = false;
    seat.disconnectedAt = Date.now();
    room.updatedAt = Date.now();
    this.autoSkipDisconnectedSeatInHotRush(room, seat.seatIndex);
    this.autoSkipDisconnectedSeatInPowerFlip(room, seat.seatIndex);
    const { match } = room;
    const isAuction = match?.kind === 'soccer' && Boolean(match.auctionData);
    if (room.status === 'PLAYING' && (match?.kind === 'nba10' || match?.kind === 'nfl11' || isAuction || this.isQuestMatch(match))) {
      if (this.isQuestMatch(match) && match?.kind === 'soccer') {
        const draft = match.mysteryDraft;
        if (draft?.phase === 'READY' && !match.mysteryHotPlayerOffer) {
          this.maybeStartDraftFromReady(room, match);
        }
        this.scheduleDraftTimers(room);
      }
      this.scheduleTurnTimerIfNeeded(room);
    }
    this.scheduleDraftTimers(room);
  }

  public markDisconnected(code: string, seatIndex: number) {
    const room = this.rooms.get(code);
    if (!room) return;
    const seat = room.seats.find((s) => s.seatIndex === seatIndex && !s.isBot);
    if (!seat) return;
    this.leaveSeat(room, seat);
    this.onRoomChanged(code);
  }

  public markDisconnectedByPlayerId(code: string, playerId: string) {
    const room = this.rooms.get(code);
    if (!room) return;
    const seat = room.seats.find((s) => s.playerId === playerId && !s.isBot);
    if (!seat || !seat.connected) return;
    this.leaveSeat(room, seat);
    this.onRoomChanged(code);
  }

  public leaveRoomByPlayerId(code: string, playerId: string) {
    const room = this.rooms.get(code);
    if (!room) return;
    const seat = room.seats.find((s) => s.playerId === playerId && !s.isBot);
    if (!seat) return;

    if (room.status !== 'LOBBY') {
      this.leaveSeat(room, seat);
      this.onRoomChanged(code);
      return;
    }

    const wasHost = seat.isHost;
    room.seats = room.seats.filter((s) => s.playerId !== playerId);
    const remainingHumans = room.seats.filter((s) => !s.isBot);
    if (remainingHumans.length === 0) {
      this.clearRoomTimers(room);
      this.rooms.delete(code);
      this.schedulePersistRooms(true);
      return;
    }

    if (wasHost && !remainingHumans.some((s) => s.isHost)) {
      const nextHost = remainingHumans.find((s) => s.connected) ?? remainingHumans[0];
      if (nextHost) {
        nextHost.isHost = true;
        nextHost.ready = true;
      }
    }

    room.seats.forEach((s, idx) => {
      s.seatIndex = idx;
    });
    room.updatedAt = Date.now();
    this.schedulePersistRooms(true);
    this.onRoomChanged(code);
  }

  public getSnapshotForSeat(
    code: string,
    seatIndex: number,
    options?: { includeMarket?: boolean }
  ): MultiplayerRoomSnapshot | null {
    const room = this.rooms.get(code);
    if (!room) return null;
    return this.serializeForSeat(room, seatIndex, options);
  }

  public getSnapshotForPlayer(
    code: string,
    playerId: string,
    options?: { includeMarket?: boolean }
  ): MultiplayerRoomSnapshot | null {
    const room = this.rooms.get(code);
    if (!room) return null;
    const seat = room.seats.find((s) => s.playerId === playerId && !s.isBot);
    if (!seat) return null;
    return this.serializeForSeat(room, seat.seatIndex, options);
  }

  public getRoomHumanSeatIndices(code: string): number[] {
    const room = this.rooms.get(code);
    if (!room) return [];
    return room.seats.filter((s) => !s.isBot).map((s) => s.seatIndex);
  }

  public handleWsMessageForPlayer(
    code: string,
    playerId: string,
    msg: ClientWsMessage
  ): string | null {
    const room = this.rooms.get(code);
    if (!room) return 'Room not found.';
    const seat = room.seats.find((s) => s.playerId === playerId && !s.isBot);
    if (!seat) return 'Seat not authorized.';
    return this.handleWsMessage(code, seat.seatIndex, msg);
  }

  public handleWsMessage(code: string, seatIndex: number, msg: ClientWsMessage): string | null {
    const room = this.rooms.get(code);
    if (!room) return 'Room not found.';
    const seat = room.seats.find((s) => s.seatIndex === seatIndex && !s.isBot);
    if (!seat) return 'Seat not authorized.';
    room.updatedAt = Date.now();

    if (msg.type === 'SET_NAME') {
      seat.displayName = this.sanitizeName(msg.displayName, seat.displayName);
      const lbEntry = room.leaderboard.find((e) => e.playerId === seat.playerId);
      if (lbEntry) lbEntry.displayName = seat.displayName;
      this.schedulePersistRooms();
      this.onRoomChanged(code);
      return null;
    }

    if (msg.type === 'SET_ROOM_NAME') {
      if (!seat.isHost) return 'Only the room host can rename the room.';
      room.roomName = this.sanitizeRoomName(msg.roomName, room.roomName);
      this.schedulePersistRooms(true);
      this.onRoomChanged(code);
      return null;
    }

    if (msg.type === 'SET_ROSTER_LOCK') {
      if (!seat.isHost) return 'Only the room host can lock or unlock the room roster.';
      room.rosterLocked = Boolean(msg.locked);
      this.schedulePersistRooms(true);
      this.onRoomChanged(code);
      return null;
    }

    if (msg.type === 'SET_FORMATION') {
      if (room.status !== 'LOBBY') return 'Formations are locked once the match begins.';
      const matched = FORMATIONS.find(
        (f) => f.id === msg.formationId || f.code === msg.formationId
      );
      if (!matched) return 'Invalid formation.';
      seat.formationId = matched.id;
      this.onRoomChanged(code);
      return null;
    }

    if (msg.type === 'SET_READY') {
      if (room.status !== 'LOBBY') return 'Match already started.';
      seat.ready = Boolean(msg.ready);
      this.schedulePersistRooms();
      this.onRoomChanged(code);
      return null;
    }

    if (msg.type === 'UPDATE_CONFIG') {
      if (!seat.isHost) return 'Only the room host can change match settings.';
      if (room.status !== 'LOBBY') return 'Cannot edit settings during an active match.';
      const patch = msg.patch || {};
      if (
        patch.sport === 'soccer' ||
        patch.sport === 'nba' ||
        patch.sport === 'cricket' ||
        patch.sport === 'nfl'
      ) {
        room.config.sport = patch.sport;
        const cap = patch.sport === 'nba' ? NBA10_MAX_PLAYERS : 5;
        if (room.config.maxPlayers > cap) room.config.maxPlayers = cap;
      }
      if (Array.isArray(patch.soccerRuleIds)) {
        const nextModeId = resolveSoccerModeId(patch.soccerRuleIds[0]);
        const nextModeDef = getMultiplayerSoccerModeDef(nextModeId);
        room.config.soccerRuleIds = [nextModeId];
        room.config.league = coerceLeagueForSoccerMode(nextModeDef, room.config.league);
      }
      if (patch.cricketLeague && VALID_CRICKET_LEAGUES.includes(patch.cricketLeague)) {
        room.config.cricketLeague = patch.cricketLeague;
      }
      if (patch.cricketModeId && VALID_SHARED_MODES.includes(patch.cricketModeId)) {
        room.config.cricketModeId = patch.cricketModeId;
      }
      if (patch.basketballModeId && VALID_SHARED_MODES.includes(patch.basketballModeId)) {
        room.config.basketballModeId = patch.basketballModeId;
      }
      if (patch.nflModeId && VALID_NFL_MODES.includes(patch.nflModeId)) {
        room.config.nflModeId = patch.nflModeId;
      }
      if (typeof patch.auctionBudget === 'number') {
        room.config.auctionBudget = normalizeAuctionBudget(patch.auctionBudget);
      }
      if (typeof patch.auctionNominations === 'number') {
        room.config.auctionNominations = normalizeAuctionNominations(patch.auctionNominations);
      }
      if (patch.auctionPriceOverrides && typeof patch.auctionPriceOverrides === 'object') {
        room.config.auctionPriceOverrides = normalizeAuctionRarityPrices(
          patch.auctionPriceOverrides
        );
      }
      if (patch.league && VALID_LEAGUES.includes(patch.league)) {
        const currentModeDef = getSoccerModeDef(room.config.soccerRuleIds);
        if (isLeagueLockedForSoccerMode(currentModeDef, patch.league)) {
          return `${patch.league} is locked in ${currentModeDef.title}.`;
        }
        room.config.league = patch.league;
      }
      if (patch.nbaMode && VALID_NBA_MODES.includes(patch.nbaMode)) {
        room.config.nbaMode = patch.nbaMode;
      }
      if (typeof patch.maxPlayers === 'number' && Number.isFinite(patch.maxPlayers)) {
        const maxAllowed = room.config.sport === 'nba' ? NBA10_MAX_PLAYERS : 5;
        const humanCount = room.seats.filter((s) => !s.isBot).length;
        room.config.maxPlayers = Math.max(Math.max(2, humanCount), Math.min(maxAllowed, Math.floor(patch.maxPlayers)));
      }
      if (typeof patch.fillWithBots === 'boolean') {
        room.config.fillWithBots = patch.fillWithBots;
      }
      if (patch.seriesLength !== undefined && VALID_SERIES_LENGTHS.includes(patch.seriesLength)) {
        room.config.seriesLength = patch.seriesLength;
        room.series = null;
      }
      this.schedulePersistRooms();
      this.onRoomChanged(code);
      return null;
    }

    if (msg.type === 'KICK_SEAT') {
      if (!seat.isHost) return 'Only the host can remove players.';
      if (room.status !== 'LOBBY') return 'Cannot remove players during a match.';
      const target = room.seats.find((s) => s.seatIndex === msg.seatIndex && !s.isBot && !s.isHost);
      if (!target) return 'Player seat cannot be removed.';
      room.seats = room.seats.filter((s) => s.playerId !== target.playerId);
      room.seats.forEach((s, idx) => {
        s.seatIndex = idx;
      });
      this.schedulePersistRooms(true);
      this.onKickSeat(code, target.playerId, 'You were removed from the room by the host.');
      this.onRoomChanged(code);
      return null;
    }

    if (msg.type === 'START_MATCH') {
      if (!seat.isHost) return 'Only the host can start the match.';
      if (room.status === 'PLAYING') return 'Match is already running.';
      const humans = room.seats.filter((s) => !s.isBot);
      const canFillWithBots =
        room.config.fillWithBots &&
        room.config.maxPlayers >= 2;
      if (!canFillWithBots && humans.length < 2) {
        return 'At least 2 real players are required to start a multiplayer match.';
      }
      if (humans.length < 1) {
        return 'At least 1 human manager is required to start the match.';
      }
      const unreadyGuests = humans.filter((s) => !s.isHost && !s.ready);
      if (unreadyGuests.length > 0) {
        return `Waiting for ${unreadyGuests.map((g) => g.displayName).join(', ')} to ready up.`;
      }
      try {
        this.startMatchInternal(room);
      } catch (err) {
        room.status = 'LOBBY';
        room.match = null;
        return err instanceof Error ? err.message : 'Unable to start match right now.';
      }
      this.ensureHotRushTimers(room);
      this.ensurePowerFlipTimers(room);
      this.schedulePersistRooms(true);
      this.onRoomChanged(code);
      this.scheduleBotIfNeeded(room);
      this.scheduleTurnTimerIfNeeded(room);
      return null;
    }

    if (msg.type === 'REMATCH') {
      if (room.status !== 'ENDED') return 'Rematch is available once the current match finishes.';
      const humans = room.seats.filter((s) => !s.isBot);
      const canFillWithBots =
        room.config.fillWithBots &&
        room.config.maxPlayers >= 2;
      if (!canFillWithBots && humans.length < 2) {
        return 'At least 2 real players are required for a rematch.';
      }
      if (seat.isHost) {
        this.startMatchInternal(room);
        this.ensureHotRushTimers(room);
        this.ensurePowerFlipTimers(room);
        this.schedulePersistRooms(true);
        this.onRoomChanged(code);
        this.scheduleBotIfNeeded(room);
        this.scheduleTurnTimerIfNeeded(room);
        return null;
      }
      const idx = room.rematchVotes.indexOf(seat.seatIndex);
      if (idx >= 0) {
        room.rematchVotes.splice(idx, 1);
      } else {
        room.rematchVotes.push(seat.seatIndex);
      }
      this.schedulePersistRooms();
      this.onRoomChanged(code);
      return null;
    }

    if (msg.type === 'RETURN_TO_LOBBY') {
      if (!seat.isHost) return 'Only the host can return the room to lobby.';
      this.clearRoomTimers(room);
      room.seats = room.seats.filter((s) => !s.isBot);
      room.seats.forEach((s, idx) => {
        s.seatIndex = idx;
        if (!s.isHost) s.ready = false;
      });
      room.rematchVotes = [];
      room.series = null;
      room.status = 'LOBBY';
      room.match = null;
      this.schedulePersistRooms(true);
      this.onRoomChanged(code);
      return null;
    }

    // Active Match Actions
    if (room.status !== 'PLAYING' || !room.match) {
      return 'No active match is currently running.';
    }

    if (room.match.kind === 'soccer') {
      const err = this.handleSoccerAction(room, room.match, seatIndex, msg);
      if (err) return err;
      if (room.status === 'PLAYING') this.schedulePersistRooms();
      this.onRoomChanged(code);
      this.scheduleBotIfNeeded(room);
      this.scheduleTurnTimerIfNeeded(room);
      return null;
    } else if (room.match.kind === 'nba') {
      const err = this.handleNbaAction(room, room.match, seatIndex, msg);
      if (err) return err;
      if (room.status === 'PLAYING') this.schedulePersistRooms();
      this.onRoomChanged(code);
      this.scheduleBotIfNeeded(room);
      return null;
    } else {
      const err = isSquadTrivia(room.match)
        ? handleSquadTriviaAction(room.match, room.seats, seatIndex, msg)
        : handleSquadAction(room.match, room.seats, seatIndex, msg);
      if (err) return err;
      this.afterSquadStep(room, room.match);
      return null;
    }
  }

  private startMatchInternal(room: InternalRoom) {
    this.clearRoomTimers(room);

    const bestOf = normalizeSeriesLength(room.config.seriesLength);
    const continuingSeries = Boolean(
      bestOf > 1 && room.series && room.series.status === 'IN_PROGRESS' && room.series.bestOf === bestOf
    );

    // Keep human seats, and preserve existing bots during an active series so bot wins accumulate cleanly.
    const humans = room.seats.filter((s) => !s.isBot);
    const previousBots = continuingSeries ? room.seats.filter((s) => s.isBot) : [];
    const finalSeats: InternalSeat[] = humans.map((s, idx) => ({ ...s, seatIndex: idx }));

    if (room.config.fillWithBots) {
      const botPool = shuffle([...CARTOON_BOT_NAMES]);
      let bIdx = 0;
      let prevIdx = 0;
      while (finalSeats.length < room.config.maxPlayers) {
        const seatIndex = finalSeats.length;
        const reused = previousBots[prevIdx++];
        finalSeats.push(
          reused
            ? { ...reused, seatIndex, connected: true, ready: true }
            : {
                seatIndex,
                playerId: `bot-${seatIndex}`,
                playerToken: '',
                displayName: botPool[bIdx % botPool.length],
                isHost: false,
                isBot: true,
                ready: true,
                connected: true,
                formationId: FORMATIONS[seatIndex % FORMATIONS.length].id,
              }
        );
        bIdx++;
      }
    }

    room.seats = finalSeats;
    room.rematchVotes = [];
    room.matchNumber = (room.matchNumber || 0) + 1;
    room.status = 'PLAYING';

    if (bestOf === 1) {
      room.series = null;
    } else if (!continuingSeries) {
      room.series = {
        bestOf,
        winsNeeded: getSeriesWinsNeeded(bestOf),
        gamesPlayed: 0,
        status: 'IN_PROGRESS',
        championPlayerId: null,
        championName: null,
        standings: finalSeats.map((s) => ({
          playerId: s.isBot ? `bot:${s.displayName.trim().toLowerCase()}` : s.playerId,
          displayName: s.displayName,
          isBot: s.isBot,
          wins: 0,
          totalPoints: 0,
        })),
      };
    }

    if (room.config.sport === 'nfl') {
      room.match =
        room.config.nflModeId === 'mode-trivia'
          ? createSquadTriviaMatch(finalSeats, 'nfl11')
          : createSquadMatch({
              kind: 'nfl11',
              mode: room.config.nflModeId === 'mode-auction' ? 'AUCTION' : 'MYSTERY',
              seats: finalSeats,
              startingCoins: room.config.auctionBudget,
              prices: room.config.auctionPriceOverrides,
              nominationsPerParticipant: room.config.auctionNominations,
            });
      return;
    }

    if (room.config.sport !== 'nba') {
      const isCricket = room.config.sport === 'cricket';
      const cricketLeague = CRICKET_LEAGUE_NAMES[room.config.cricketLeague ?? 'INTERNATIONAL'];
      const modeDef = isCricket
        ? getMultiplayerSoccerModeDef(room.config.cricketModeId, cricketLeague)
        : getSoccerModeDef(room.config.soccerRuleIds);
      const effectiveLeague = isCricket ? cricketLeague : coerceLeagueForSoccerMode(modeDef, room.config.league);
      if (!isCricket) {
        room.config.league = effectiveLeague;
        room.config.soccerRuleIds = [modeDef.id];
      }
      const matchFormations = isCricket ? CRICKET_FORMATIONS : FORMATIONS;

      if (modeDef.id === 'mode-auction') {
        const activeCatalog = getLeagueCatalog(effectiveLeague, false).filter((c) => !isLegendCard(c));
        const groupCounts = new Map<string, number>();
        activeCatalog.forEach((c) => {
          const gKey = getHotTeammateGroupKey(c);
          groupCounts.set(gKey, (groupCounts.get(gKey) ?? 0) + 1);
        });
        const minGroupSize = effectiveLeague === 'World Cup' ? 8 : 4;
        const eligibleSpecial = activeCatalog.filter((c) => (groupCounts.get(getHotTeammateGroupKey(c)) ?? 0) >= minGroupSize);
        const spPool = eligibleSpecial.length > 0 ? eligibleSpecial : activeCatalog;
        const specialCard = spPool[Math.floor(Math.random() * spPool.length)] ?? null;

        const auctionConfig = mergeAuctionConfig({
          startingCoins: room.config.auctionBudget,
          rarityPrices: room.config.auctionPriceOverrides,
          nominationsPerParticipant: room.config.auctionNominations,
        });

        const seatFormations = drawSeatFormations(finalSeats, matchFormations, room.matchNumber > 1);

        const { pitchSlotsBySeat, remainingPool } = createBalancedAuctionStartingXIs({
          league: effectiveLeague,
          formations: seatFormations,
          excludedSpecialCard: specialCard,
        });

        const ownershipByAthleteId: Record<string, number> = {};
        if (specialCard) {
          ownershipByAthleteId[specialCard.athleteId] = -1;
        }

        const seatMatches: Record<number, InternalSoccerSeatMatch> = {};
        finalSeats.forEach((s, orderIdx) => {
          const frm = seatFormations[orderIdx];
          s.formationId = frm.id;
          const slots = pitchSlotsBySeat[orderIdx] ?? {};
          for (const card of Object.values(slots)) {
            if (card) {
              ownershipByAthleteId[card.athleteId] = s.seatIndex;
            }
          }
          seatMatches[s.seatIndex] = {
            formationId: frm.id,
            pitchSlots: slots,
            drawnCard: null,
            pickedFromDiscardId: null,
            powerState: createInitialMatchPowerState(),
            powerBonusPts: 0,
            usedTwentyPtsPower: false,
            usedLegendClubs: [],
            ruleBreakActive: false,
            usedSavannahPower: false,
            usedRisingSunPower: false,
            usedEuroSupremacyPower: false,
            usedGlobalElevenPower: false,
            usedAmericanAlliancePower: false,
            hotPlayerRevealed: true,
            hotPlayerRevealedTurn: 1,
            hotPlayerRevealedAt: Date.now(),
            coins: auctionConfig.startingCoins,
            directPurchaseUsed: false,
            transferRouletteUsed: false,
            transferRouletteSession: null,
            hijackUsed: false,
          };
        });

        // Build 4 shuffled positional auction decks — STRICTLY non-Legend, deduplicated, zero repeats
        const seenDeckIds = new Set<string>();
        const seenDeckNames = new Set<string>();
        const auctionDecks: Record<Position, PlayerCard[]> = { GK: [], DEF: [], MID: [], ATK: [] };
        let totalAuctionDeckSize = 0;
        for (const c of shuffle(remainingPool)) {
          if (isLegendCard(c)) continue;
          const norm = c.name.trim().toLowerCase();
          if (seenDeckIds.has(c.athleteId) || seenDeckNames.has(norm)) continue;
          seenDeckIds.add(c.athleteId);
          seenDeckNames.add(norm);
          auctionDecks[c.position].push(c);
          totalAuctionDeckSize += 1;
        }

        const emptyDecks: Record<Position, PlayerCard[]> = { GK: [], DEF: [], MID: [], ATK: [] };
        const now = Date.now();
        const initialEvents: SoccerTelemetryEvent[] = [
          {
            timestamp: now,
            matchNumber: room.matchNumber,
            turnNumber: 1,
            elapsedMs: 0,
            seatIndex: 0,
            actorName: finalSeats[0]?.displayName ?? 'Host',
            isBot: Boolean(finalSeats[0]?.isBot),
            eventType: 'MATCH_START',
            details: {
              modeId: 'mode-auction',
              league: effectiveLeague,
              seatCount: finalSeats.length,
              startingCoins: auctionConfig.startingCoins,
              auctionDeckSize: totalAuctionDeckSize,
              hotPlayerId: specialCard?.athleteId ?? null,
            },
          },
        ];

        const auctionMatch: InternalSoccerMatch = {
          kind: 'soccer',
          league: effectiveLeague,
          ruleIds: [AUCTION_MODE_DEF.id],
          turnNumber: 1,
          maxTurns: MAX_SOCCER_TURNS,
          activeSeatIndex: 0,
          phase: 'DRAW',
          finishReason: null,
          specialCard,
          decks: emptyDecks,
          discardPile: [],
          seatMatches,
          callerSeat: null,
          winnerSeat: null,
          matchStartedAt: now,
          turnStartedAt: now,
          turnDurationSec: SOCCER_TURN_DURATION_SEC,
          telemetryEvents: initialEvents,
          auctionData: {
            config: auctionConfig,
            auctionDecks,
            nominatorSeatIndex: 0,
            pendingNextRegularTurnSeatIndex: null,
            retiredAthleteIds: [],
            retiredNames: [],
            activeLot: null,
            lotCounter: 0,
            marketPlayers: [],
            discardMarket: [],
            pendingDiscardBidQueue: [],
            ownershipByAthleteId,
            purchasedThisTurn: false,
            purchaseHistory: [],
            lockedSeats: [],
            nominationsUsedBySeat: {},
          },
          logs: [
            `Auction Mode kicked off in ${effectiveLeague}! Hot Player: ${specialCard?.name ?? 'TBD'} (${getHotTeammateGroupLabel(specialCard)}). Starting coins: ${auctionConfig.startingCoins}. ${finalSeats[0]?.displayName ?? 'Host'}'s turn — pick a position deck to browse the Player Market!`,
          ],
        };
        room.match = auctionMatch;
      } else if (modeDef.id === 'mode-trivia') {
        const activeCatalog = getLeagueCatalog(effectiveLeague, false).filter((c) => !isLegendCard(c));
        const groupCounts = new Map<string, number>();
        activeCatalog.forEach((c) => {
          const gKey = getHotTeammateGroupKey(c);
          groupCounts.set(gKey, (groupCounts.get(gKey) ?? 0) + 1);
        });
        const minGroupSize = effectiveLeague === 'World Cup' ? 8 : 4;
        const eligibleSpecial = activeCatalog.filter((c) => (groupCounts.get(getHotTeammateGroupKey(c)) ?? 0) >= minGroupSize);
        const spPool = eligibleSpecial.length > 0 ? eligibleSpecial : activeCatalog;
        const specialCard = spPool[Math.floor(Math.random() * spPool.length)] ?? null;

        const seatFormations = drawSeatFormations(finalSeats, matchFormations, room.matchNumber > 1);

        const { pitchSlotsBySeat, remainingPool } = createBalancedAuctionStartingXIs({
          league: effectiveLeague,
          formations: seatFormations,
          excludedSpecialCard: specialCard,
        });

        const now = Date.now();
        const seatMatches: Record<number, InternalSoccerSeatMatch> = {};
        const seatStats: Record<number, TriviaSeatStats> = {};
        const seatUsedQuestionIds: Record<number, string[]> = {};
        const botSkillBySeat: Record<number, TriviaBotSkill> = {};

        finalSeats.forEach((s, orderIdx) => {
          const frm = seatFormations[orderIdx];
          s.formationId = frm.id;
          const slots = pitchSlotsBySeat[orderIdx] ?? {};
          seatMatches[s.seatIndex] = {
            formationId: frm.id,
            pitchSlots: slots,
            drawnCard: null,
            pickedFromDiscardId: null,
            powerState: createInitialMatchPowerState(),
            powerBonusPts: 0,
            usedTwentyPtsPower: false,
            usedLegendClubs: [],
            ruleBreakActive: false,
            usedSavannahPower: false,
            usedRisingSunPower: false,
            usedEuroSupremacyPower: false,
            usedGlobalElevenPower: false,
            usedAmericanAlliancePower: false,
            hotPlayerRevealed: true,
            hotPlayerRevealedTurn: 1,
            hotPlayerRevealedAt: now,
          };
          seatStats[s.seatIndex] = {
            seatIndex: s.seatIndex,
            questionsAttempted: 0,
            correctAnswers: 0,
            incorrectAnswers: 0,
            easyCorrect: 0,
            mediumCorrect: 0,
            hardCorrect: 0,
            hintsUsed: 0,
            hintsRemaining: TRIVIA_RULES.hintsPerMatch,
            doubleChancesRemaining: TRIVIA_RULES.doubleChancesPerMatch,
            interceptionsRemaining: TRIVIA_RULES.interceptionsPerMatch,
            transfersCompleted: 0,
            powerCardsActivated: 0,
          };
          seatUsedQuestionIds[s.seatIndex] = [];
          if (s.isBot) botSkillBySeat[s.seatIndex] = getTriviaBotSkill(s.displayName, effectiveLeague);
        });

        // Deduplicated non-Legend remaining league pool for trivia player rewards
        const seenIds = new Set<string>();
        const seenNames = new Set<string>();
        const availablePool: PlayerCard[] = [];
        for (const c of shuffle(remainingPool)) {
          if (isLegendCard(c)) continue;
          const norm = c.name.trim().toLowerCase();
          if (seenIds.has(c.athleteId) || seenNames.has(norm)) continue;
          seenIds.add(c.athleteId);
          seenNames.add(norm);
          availablePool.push(c);
        }

        // Fairly randomize initial turn order across all participants
        const turnOrder = shuffle(finalSeats.map((s) => s.seatIndex));
        const firstSeatIndex = turnOrder[0] ?? 0;
        const firstName =
          finalSeats.find((s) => s.seatIndex === firstSeatIndex)?.displayName ?? 'Manager';

        const emptyDecks: Record<Position, PlayerCard[]> = { GK: [], DEF: [], MID: [], ATK: [] };
        const triviaMatch: InternalSoccerMatch = {
          kind: 'soccer',
          league: effectiveLeague,
          ruleIds: [modeDef.id],
          turnNumber: 1,
          maxTurns: MAX_SOCCER_TURNS,
          activeSeatIndex: firstSeatIndex,
          phase: 'DRAW',
          finishReason: null,
          specialCard,
          decks: emptyDecks,
          discardPile: [],
          seatMatches,
          callerSeat: null,
          winnerSeat: null,
          matchStartedAt: now,
          turnStartedAt: now,
          turnDurationSec: TRIVIA_RULES.turnDurationSec,
          telemetryEvents: [
            {
              timestamp: now,
              matchNumber: room.matchNumber,
              turnNumber: 1,
              elapsedMs: 0,
              seatIndex: firstSeatIndex,
              actorName: firstName,
              isBot: Boolean(finalSeats.find((s) => s.seatIndex === firstSeatIndex)?.isBot),
              eventType: 'MATCH_START',
              details: {
                modeId: 'mode-trivia',
                league: effectiveLeague,
                seatCount: finalSeats.length,
                poolSize: availablePool.length,
                hotPlayerId: specialCard?.athleteId ?? null,
                botSkills: Object.values(botSkillBySeat).join(','),
              },
            },
          ],
          triviaData: {
            turnOrder,
            turnOrderCursor: 0,
            turnPhase: 'KICKOFF',
            kickoffWaiting: finalSeats.filter((s) => !s.isBot).map((s) => s.seatIndex),
            turnStartedAt: now,
            turnExpiresAt: now + TRIVIA_RULES.kickoffWaitMaxSec * 1000,
            turnDurationSec: TRIVIA_RULES.kickoffWaitMaxSec,
            availablePool,
            matchUsedQuestionIds: [],
            seatUsedQuestionIds,
            activeQuestion: null,
            reservedRewardOptions: null,
            seatStats,
            lastPublicOutcome: null,
            botSkillBySeat,
          },
          logs: [
            `Trivia Mode kicked off in ${effectiveLeague}! Hot Player: ${specialCard?.name ?? 'TBD'} (${getHotTeammateGroupLabel(specialCard)}). Target: 85+ PTS & 3 Hot Teammates. ${firstName} goes first!`,
          ],
        };
        room.match = triviaMatch;
      } else {
        // Mystery Mode (unchanged existing setup)
        const includeLegendsInDecks = false;
        const rawPool = buildSingleLeagueMatchPool(effectiveLeague, includeLegendsInDecks);
        const seenPoolIds = new Set<string>();
        const seenPoolNames = new Set<string>();
        const uniquePool: PlayerCard[] = [];
        for (const c of shuffle(rawPool)) {
          const normName = c.name.trim().toLowerCase();
          if (seenPoolIds.has(c.athleteId) || seenPoolNames.has(normName)) continue;
          seenPoolIds.add(c.athleteId);
          seenPoolNames.add(normName);
          uniquePool.push(c);
        }

        // Mystery Mode: Hot Player stays UNCHOSEN at match start.
        // The first manager to collect 5+ Gold+ cards gets to pick the match's Hot Player
        // from a 3-card Mystery Hot Player Deck with clues!
        const specialCard: PlayerCard | null = null;
        const playablePool = uniquePool;

        const decks: Record<Position, PlayerCard[]> = {
          GK: shuffle(playablePool.filter((c) => c.position === 'GK')),
          DEF: shuffle(playablePool.filter((c) => c.position === 'DEF')),
          MID: shuffle(playablePool.filter((c) => c.position === 'MID')),
          ATK: shuffle(playablePool.filter((c) => c.position === 'ATK')),
        };

        const seatFormations = drawSeatFormations(finalSeats, matchFormations, room.matchNumber > 1);
        const seatMatches: Record<number, InternalSoccerSeatMatch> = {};
        const globalDealtIds = new Set<string>();
        const globalDealtNames = new Set<string>();

        const isGoldPlusCard = (c: PlayerCard | null | undefined) => {
          if (!c) return false;
          const r = getCardRarityKey(c);
          return r === 'GOLD' || r === 'ELITE' || r === 'LEGEND';
        };

        finalSeats.forEach((s, seatOrderIdx) => {
          const frm = seatFormations[seatOrderIdx];
          s.formationId = frm.id;
          const pitchSlots: Record<string, PlayerCard | null> = {};
          for (const pos of POSITIONS) {
            for (let i = 0; i < frm.slots[pos]; i++) {
              const q = decks[pos];
              const validIdx = q.findIndex(
                (c) =>
                  !globalDealtIds.has(c.athleteId) &&
                  !globalDealtNames.has(c.name.trim().toLowerCase()) &&
                  fitsOverseasLimit(Object.values(pitchSlots), null, c)
              );
              const chosen = validIdx >= 0 ? q.splice(validIdx, 1)[0] : q.pop() ?? null;
              if (chosen) {
                globalDealtIds.add(chosen.athleteId);
                globalDealtNames.add(chosen.name.trim().toLowerCase());
              }
              pitchSlots[`${pos}-${i}`] = chosen;
            }
          }

          const startingGoldPlus = Object.values(pitchSlots).filter((c) => isGoldPlusCard(c)).length;
          const startsRevealed = startingGoldPlus >= 5;
          const startingAthleteIds = Object.values(pitchSlots)
            .filter((c): c is PlayerCard => Boolean(c))
            .map((c) => c.athleteId);

          seatMatches[s.seatIndex] = {
            formationId: frm.id,
            pitchSlots,
            drawnCard: null,
            pickedFromDiscardId: null,
            powerState: createInitialMatchPowerState(),
            powerBonusPts: 0,
            usedTwentyPtsPower: false,
            usedLegendClubs: [],
            ruleBreakActive: false,
            usedSavannahPower: false,
            usedRisingSunPower: false,
            usedEuroSupremacyPower: false,
            usedGlobalElevenPower: false,
            usedAmericanAlliancePower: false,
            hotPlayerRevealed: false,
            hotPlayerRevealedTurn: null,
            hotPlayerRevealedAt: null,
            mysteryFinalObjectiveId: undefined,
            mysteryFinalObjectiveRevealed: false,
            mysterymanObjectiveId: undefined,
            mysterymanUnlockSnapshot: undefined,
            mysterymanEverQualified: false,
            mysterymanQualifiedSince: null,
            startingAthleteIds,
            replacedStartingAthleteIds: [],
            shieldUsed: false,
            shieldedAthleteId: null,
            questCompletedSince: null,
            questSnatches: 0,
            questHotTrades: 0,
            questFlipcards: 0,
          };
        });

        const seedDiscard =
          decks.MID.pop() ??
          decks.DEF.pop() ??
          decks.ATK.pop() ??
          decks.GK.pop() ??
          null;

        const now = Date.now();
        const initialEvents: SoccerTelemetryEvent[] = [
          {
            timestamp: now,
            matchNumber: room.matchNumber,
            turnNumber: 1,
            elapsedMs: 0,
            seatIndex: 0,
            actorName: finalSeats[0]?.displayName ?? 'Host',
            isBot: Boolean(finalSeats[0]?.isBot),
            eventType: 'MATCH_START',
            details: {
              modeId: modeDef.id,
              league: effectiveLeague,
              seatCount: finalSeats.length,
              playablePoolSize: playablePool.length,
              hotPlayerId: null,
              startingGoldPlusBySeat: Object.fromEntries(
                finalSeats.map((s) => [
                  s.seatIndex,
                  Object.values(seatMatches[s.seatIndex].pitchSlots).filter((c) => isGoldPlusCard(c)).length,
                ])
              ),
            },
          },
        ];

        room.match = {
          kind: 'soccer',
          league: effectiveLeague,
          ruleIds: [modeDef.id],
          turnNumber: 1,
          maxTurns: MAX_SOCCER_TURNS,
          activeSeatIndex: 0,
          phase: 'DRAW',
          finishReason: null,
          specialCard,
          decks,
          discardPile: seedDiscard ? [seedDiscard] : [],
          seatMatches,
          callerSeat: null,
          winnerSeat: null,
          matchStartedAt: now,
          turnStartedAt: now,
          turnDurationSec: SOCCER_TURN_DURATION_SEC,
          telemetryEvents: initialEvents,
          hotRush: undefined,
          powerFlip:
            modeDef.id === 'mode-mystery'
              ? {
                  eventNumber: 0,
                  usedBySeats: [],
                  activeEvent: null,
                }
              : undefined,
          snatch:
            modeDef.id === 'mode-mystery'
              ? {
                  usedBySeats: [],
                  pending: null,
                  snatchedAthleteIds: [],
                  lastResultBySeat: {},
                  latestResult: null,
                }
              : undefined,
          mysteryTurnOffer: null,
          mysteryHotPlayerOffer: null,
          mysteryHotPlayerChosenBySeat: null,
          questObjectiveId:
            modeDef.id === 'mode-mystery'
              ? selectFeasibleQuestObjective({
                  catalog: playablePool,
                  seatCount: finalSeats.length,
                })
              : undefined,
          questRoundNumber: 1,
          questMaxRounds: QUEST_MAX_ROUNDS,
          questFinalResponseTriggeredBySeat: null,
          questFinalResponsePendingSeats: [],
          questIncompleteResult: false,
          questLatestEvent: null,
          logs: [
            modeDef.id === 'mode-mystery'
              ? `Quest Mode kicked off in ${effectiveLeague} (${finalSeats.length} managers)! Same mission. Different squads. One winner.`
              : `Match kicked off in ${effectiveLeague} (${playablePool.length} unique players, ${finalSeats.length} seats)!`,
          ],
        };
        if (room.match.kind === 'soccer' && modeDef.id === 'mode-mystery') {
          const qDef = room.match.questObjectiveId
            ? QUEST_OBJECTIVE_BY_ID[room.match.questObjectiveId]
            : null;
          if (qDef) {
            this.emitQuestEvent(
              room.match,
              'QUEST_REVEALED',
              `QUEST: ${qDef.name}`,
              `${qDef.tagline} ${qDef.shortRequirement}`
            );
          }
          // If any starting XI already has 5 Gold or higher cards, follow turn order to let them pick the Hot Player!
          const firstStarter = finalSeats.find(
            (s) => countExactGoldCards(room.match!.kind === 'soccer' ? room.match!.seatMatches[s.seatIndex].pitchSlots : {}) >= QUEST_EXACT_GOLD_TO_REVEAL
          );
          if (firstStarter) {
            this.initMysteryDraftReady(room, room.match, 0);
            this.offerMysteryHotPlayerPick(room, room.match, firstStarter.seatIndex, firstStarter.displayName, false);
          } else {
            this.initMysteryDraftReady(room, room.match, 0);
          }
        }
      }
    } else if (room.config.basketballModeId === 'mode-trivia') {
      room.match = createSquadTriviaMatch(finalSeats);
    } else {
      room.match = createSquadMatch({
        kind: 'nba10',
        mode: room.config.basketballModeId === 'mode-auction' ? 'AUCTION' : 'MYSTERY',
        seats: finalSeats,
        startingCoins: room.config.auctionBudget,
        prices: room.config.auctionPriceOverrides,
        nominationsPerParticipant: room.config.auctionNominations,
      });
    }
  }

  private afterSquadStep(room: InternalRoom, match: InternalSquadMatch) {
    if (match.status === 'ENDED') this.finishSquadRoom(room, match);
    else this.schedulePersistRooms();
    this.onRoomChanged(room.code);
    this.scheduleBotIfNeeded(room);
    this.scheduleTurnTimerIfNeeded(room);
  }

  private finishSquadRoom(room: InternalRoom, match: InternalSquadMatch) {
    room.status = 'ENDED';
    this.clearRoomTimers(room);
    if (!match.leaderboardRecorded) {
      match.leaderboardRecorded = true;
      this.recordRoomLeaderboard(
        room,
        room.seats.map((seat) => ({
          seat,
          score: getSquadScore(match, seat.seatIndex).totalScore,
          won: seat.seatIndex === match.winnerSeatIndex,
        }))
      );
    }
    this.schedulePersistRooms(true);
  }

  /** Waits for the end of the running clock, if there is one, and for a manager who has left while others still play. */
  private scheduleSquadTimer(room: InternalRoom, match: InternalSquadMatch) {
    const clockEndsAt = (isSquadTrivia(match) ? getSquadTriviaExpiresAt(match) : getSquadExpiresAt(match)) ?? Infinity;
    const waitingFor = isSquadTrivia(match) ? getTriviaWaitingSeats(match) : [getWaitingSeat(match)];
    const people = room.seats.filter((seat) => !seat.isBot);
    const absent = people.some((seat) => seat.connected)
      ? people.find((seat) => !seat.connected && waitingFor.includes(seat.seatIndex))
      : undefined;
    let skipAt = Infinity;
    if (absent) {
      absent.disconnectedAt ??= Date.now();
      skipAt = Math.max(absent.disconnectedAt + SQUAD_ABSENT_MANAGER_SEC * 1000, Date.now() + SKIP_ABSENT_MANAGER_MS);
    }
    const wakeAt = Math.min(clockEndsAt, skipAt);
    if (wakeAt === Infinity) return;
    room.turnTimer = setTimeout(() => {
      room.turnTimer = null;
      if (room.status !== 'PLAYING' || room.match !== match) return;
      if (clockEndsAt <= skipAt) {
        if (isSquadTrivia(match)) handleSquadTriviaTimeout(match, room.seats);
        else skipSquadManager(match, room.seats);
      } else if (absent && !absent.connected) {
        if (isSquadTrivia(match)) skipTriviaManager(match, room.seats, absent.seatIndex);
        else skipSquadManager(match, room.seats);
      }
      this.afterSquadStep(room, match);
    }, Math.max(50, wakeAt - Date.now()));
  }

  private recordSoccerTelemetry(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    eventType: SoccerTelemetryEventType,
    details?: Record<string, unknown>
  ) {
    const seat = room.seats.find((s) => s.seatIndex === seatIndex);
    const now = Date.now();
    if (!Array.isArray(match.telemetryEvents)) match.telemetryEvents = [];
    match.telemetryEvents.push({
      timestamp: now,
      matchNumber: room.matchNumber,
      turnNumber: match.turnNumber,
      elapsedMs: Math.max(0, now - (match.matchStartedAt || now)),
      seatIndex,
      actorName: seat?.displayName ?? 'Player',
      isBot: Boolean(seat?.isBot),
      eventType,
      details,
    });
    if (match.telemetryEvents.length > 1500) {
      match.telemetryEvents = match.telemetryEvents.slice(-1500);
    }
  }

  private persistMatchTelemetrySummary(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatScores: Array<{ seat: InternalSeat; score: number }>
  ) {
    try {
      fs.mkdirSync(path.dirname(TELEMETRY_LOG_PATH), { recursive: true });
      const payload = {
        recordedAt: Date.now(),
        roomCode: room.code,
        matchNumber: room.matchNumber,
        league: match.league,
        modeId: match.ruleIds[0] ?? 'mode-mystery',
        phase: match.phase,
        finishReason: match.finishReason,
        durationMs: Math.max(0, Date.now() - (match.matchStartedAt || Date.now())),
        totalTurns: match.turnNumber,
        winnerSeat: match.winnerSeat,
        callerSeat: match.callerSeat,
        standings: seatScores.map((e) => ({
          seatIndex: e.seat.seatIndex,
          displayName: e.seat.displayName,
          isBot: e.seat.isBot,
          score: e.score,
          hotPlayerRevealed: Boolean(match.seatMatches[e.seat.seatIndex]?.hotPlayerRevealed),
          hotPlayerRevealedTurn: match.seatMatches[e.seat.seatIndex]?.hotPlayerRevealedTurn ?? null,
        })),
        events: match.telemetryEvents,
      };
      fs.appendFile(TELEMETRY_LOG_PATH, `${JSON.stringify(payload)}\n`, 'utf8', () => {});
    } catch {
      // Ignore write errors in restricted environments
    }
  }

  private emitQuestEvent(
    match: InternalSoccerMatch,
    kind: QuestEventKind,
    title: string,
    message: string
  ) {
    match.questLatestEvent = {
      id: `q-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      kind,
      title,
      message,
      timestamp: Date.now(),
    };
  }

  private evaluateSeatQuestObjective(
    match: InternalSoccerMatch,
    modeDef: GameModeDefinition,
    sm: InternalSoccerSeatMatch,
    frm: ReturnType<typeof resolveFormation>,
    powerState: MatchPowerState
  ): QuestObjectiveSnapshot | null {
    if (modeDef.id !== 'mode-mystery') return null;
    if (!match.questObjectiveId) {
      match.questObjectiveId = 'HIGH_RATE';
    }
    const effectiveSpecial = sm.hotPlayerRevealed ? match.specialCard : null;
    const scoreRes = scoreSinglePlayerSquad({
      pitchSlots: sm.pitchSlots,
      formation: frm,
      mode: modeDef,
      league: match.league,
      specialCard: effectiveSpecial,
      powerState,
      isCaller: false,
      finishType: null,
      skipPowerEvals: false,
      hotPlayerUnlocked: sm.hotPlayerRevealed,
    });
    const snap = evaluateQuestObjective({
      objectiveId: match.questObjectiveId,
      pitchSlots: sm.pitchSlots,
      hotTeammatesCount: scoreRes.metrics.specialTeammatesCount,
      squadPoints: scoreRes.baseSquadPoints + scoreRes.directBonusPoints,
    });
    if (snap.completed) {
      if (!sm.questCompletedSince) sm.questCompletedSince = Date.now();
    } else {
      sm.questCompletedSince = null;
    }
    return snap;
  }

  private checkQuestFinalResponseTrigger(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string
  ) {
    if (room.status !== 'PLAYING') return;
    const modeDef = getSoccerModeDef(match.ruleIds, match.league);
    if (modeDef.id !== 'mode-mystery') return;
    if (!match.specialCard) return;

    const sm = match.seatMatches[seatIndex];
    if (!sm) return;
    const frm = resolveFormation(sm.formationId);
    const wasCompleted = Boolean(sm.questCompletedSince);
    const snap = this.evaluateSeatQuestObjective(match, modeDef, sm, frm, this.ensureSeatPowerState(sm));
    if (!snap) return;

    if (snap.completed && !wasCompleted) {
      match.logs.unshift(
        `QUEST READY! ${actorName} met all ${snap.name} requirements — press Final Whistle (+${QUEST_FINAL_WHISTLE_BONUS} PTS)!`
      );
      match.logs = match.logs.slice(0, 14);
      this.emitQuestEvent(
        match,
        'QUEST_COMPLETED',
        'QUEST COMPLETE',
        `${actorName} met all ${snap.name} requirements! Press Final Whistle for +${QUEST_FINAL_WHISTLE_BONUS} PTS.`
      );
    }
  }

  private advanceSoccerTurn(room: InternalRoom, match: InternalSoccerMatch) {
    const modeDef = getSoccerModeDef(match.ruleIds, match.league);
    const finishedSeat = match.activeSeatIndex;

    // Quest Mode: handle Final Response Round completion cleanly
    if (
      modeDef.id === 'mode-mystery' &&
      Array.isArray(match.questFinalResponsePendingSeats) &&
      match.questFinalResponsePendingSeats.length > 0
    ) {
      match.questFinalResponsePendingSeats = match.questFinalResponsePendingSeats.filter(
        (idx) => idx !== finishedSeat
      );
      if (match.questFinalResponsePendingSeats.length === 0) {
        // Revalidate every manager's CURRENT squad!
        let anyCompleted = false;
        for (const s of room.seats) {
          const sm = match.seatMatches[s.seatIndex];
          if (!sm) continue;
          const qSnap = this.evaluateSeatQuestObjective(
            match,
            modeDef,
            sm,
            resolveFormation(sm.formationId),
            this.ensureSeatPowerState(sm)
          );
          if (qSnap?.completed) anyCompleted = true;
        }
        if (anyCompleted) {
          match.questIncompleteResult = false;
          this.finishSoccerMatch(
            room,
            match,
            'ENDED_GAME_UP',
            null,
            `Quest Complete — ${match.questObjectiveId ? QUEST_OBJECTIVE_BY_ID[match.questObjectiveId].name : 'Quest'}`
          );
          return;
        } else {
          // Late-game Snatch broke eligibility — resume regular play!
          match.questFinalResponseTriggeredBySeat = null;
          match.logs.unshift('QUEST INTERRUPTED — No manager remains Quest-complete. Play resumes!');
          match.logs = match.logs.slice(0, 14);
          this.emitQuestEvent(
            match,
            'QUEST_INTERRUPTED',
            'QUEST INTERRUPTED',
            'No manager meets both the objective and Hot Teammates. Regular play resumes.'
          );
        }
      }
    }

    const nextIdx = (match.activeSeatIndex + 1) % room.seats.length;
    if (nextIdx === 0) {
      match.turnNumber += 1;
      if (modeDef.id === 'mode-mystery') {
        match.questRoundNumber = (match.questRoundNumber ?? 1) + 1;
      }
    }
    match.activeSeatIndex = nextIdx;
    match.phase = 'DRAW';
    match.turnStartedAt = Date.now();
    if (match.auctionData) {
      match.auctionData.purchasedThisTurn = false;
    }
    if (resolveSoccerModeId(match.ruleIds[0]) === 'mode-mystery' && !match.mysteryHotPlayerOffer) {
      this.dealMysteryTurnOffer(room, match);
    }
  }

  private getAvailableMysteryClueKinds(
    card: PlayerCard,
    includeNation = true
  ): MysteryClueKind[] {
    const kinds: MysteryClueKind[] = ['POSITION', 'TIER', 'CONTINENT'];
    if ((card.club || '').trim()) kinds.push('CLUB');
    if (includeNation && (card.nationality || '').trim()) kinds.push('NATION');
    return kinds;
  }

  private getRandomizedMysteryClueKinds(
    cards: PlayerCard[],
    includeNation = true
  ): MysteryClueKind[] {
    // Three different clues, so there is always something to compare
    const used = new Set<MysteryClueKind>();
    return cards.map((card) => {
      const all = this.getAvailableMysteryClueKinds(card, includeNation);
      const fresh = all.filter((kind) => !used.has(kind));
      const options = fresh.length > 0 ? fresh : all;
      const kind = options[crypto.randomInt(options.length)] ?? 'POSITION';
      used.add(kind);
      return kind;
    });
  }

  private buildMysteryClue(
    card: PlayerCard,
    slotIndex: number,
    clueKind?: MysteryClueKind
  ): MysteryCardClueSnapshot {
    const kind: MysteryClueKind = clueKind ?? 'POSITION';
    const rarity = getCardRarityKey(card);
    const rarityLabel =
      rarity === 'LEGEND'
        ? 'Legend'
        : rarity === 'ELITE'
        ? 'Elite'
        : rarity === 'GOLD'
        ? 'Gold'
        : rarity === 'SILVER'
        ? 'Silver'
        : 'Bronze';

    if (kind === 'CLUB') {
      const club = (card.club || '').trim();
      if (club) {
        return { slotIndex, clueKind: 'CLUB', clueLabel: 'Club', clueValue: club };
      }
    }
    if (kind === 'NATION') {
      const nation = (card.nationality || '').trim();
      if (nation) {
        return { slotIndex, clueKind: 'NATION', clueLabel: 'Nation', clueValue: nation };
      }
    }
    if (kind === 'CONTINENT') {
      return {
        slotIndex,
        clueKind: 'CONTINENT',
        clueLabel: 'Continent',
        clueValue: getCardContinent(card),
      };
    }
    if (kind === 'TIER') {
      return { slotIndex, clueKind: 'TIER', clueLabel: 'Tier', clueValue: rarityLabel };
    }
    return { slotIndex, clueKind: 'POSITION', clueLabel: 'Position', clueValue: card.position };
  }

  private dealMysteryTurnOffer(_room: InternalRoom, match: InternalSoccerMatch) {
    // Replaced by Mystery Draft in Quest Mode
    match.mysteryTurnOffer = null;
  }

  private clearDraftTimers(room: InternalRoom) {
    if (room.draftBotTimer) {
      clearTimeout(room.draftBotTimer);
      room.draftBotTimer = null;
    }
    if (room.draftRoundTimer) {
      clearTimeout(room.draftRoundTimer);
      room.draftRoundTimer = null;
    }
  }

  private retireDraftCard(match: InternalSoccerMatch, card: PlayerCard | null | undefined) {
    if (!card) return;
    if (!match.retiredDraftAthleteIds) match.retiredDraftAthleteIds = [];
    if (!match.retiredDraftAthleteNames) match.retiredDraftAthleteNames = [];
    if (!match.retiredDraftAthleteIds.includes(card.athleteId)) {
      match.retiredDraftAthleteIds.push(card.athleteId);
    }
    const norm = card.name.trim().toLowerCase();
    if (!match.retiredDraftAthleteNames.includes(norm)) {
      match.retiredDraftAthleteNames.push(norm);
    }
    match.retiredDraftLastCard = card;
  }

  private getDraftRetiredSets(match: InternalSoccerMatch): { ids: Set<string>; names: Set<string> } {
    return {
      ids: new Set(match.retiredDraftAthleteIds ?? []),
      names: new Set(match.retiredDraftAthleteNames ?? []),
    };
  }

  private isDraftPaused(room: InternalRoom, match: InternalSoccerMatch): boolean {
    if (match.mysteryHotPlayerOffer || match.powerFlip?.activeEvent || match.snatch?.pending) {
      return true;
    }
    const hasConnectedHuman = room.seats.some((s) => !s.isBot && s.connected);
    return !hasConnectedHuman;
  }

  private isDraftSeatReady(seat: InternalSeat, draft: InternalMysteryDraft): boolean {
    if (seat.isBot || !seat.connected) return true;
    return draft.readySeats.includes(seat.seatIndex);
  }

  private pauseDraftClock(draft: InternalMysteryDraft) {
    if (draft.phaseEndsAt !== null) {
      draft.pausedMsLeft = Math.max(0, draft.phaseEndsAt - Date.now());
      draft.phaseEndsAt = null;
    }
  }

  private resumeDraftClock(draft: InternalMysteryDraft) {
    if (draft.phaseEndsAt === null && draft.pausedMsLeft !== null) {
      draft.phaseEndsAt = Date.now() + draft.pausedMsLeft;
      draft.pausedMsLeft = null;
    }
  }

  private initMysteryDraftReady(
    room: InternalRoom,
    match: InternalSoccerMatch,
    roundNumber: number
  ) {
    this.clearDraftTimers(room);
    const handsBySeat: Record<number, PlayerCard[]> = {};
    const pickedCountBySeat: Record<number, number> = {};
    for (const s of room.seats) {
      handsBySeat[s.seatIndex] = [];
      pickedCountBySeat[s.seatIndex] = 0;
    }
    match.mysteryTurnOffer = null;
    match.phase = 'DRAW';
    match.mysteryDraft = {
      draftId: roundNumber === 0 ? crypto.randomUUID() : (match.mysteryDraft?.draftId ?? crypto.randomUUID()),
      roundNumber,
      phase: 'READY',
      maxPicks: DRAFT_PICKS_PER_PLAYER,
      board: [],
      handsBySeat,
      pickedCountBySeat,
      readySeats: [],
      phaseEndsAt: null,
      pausedMsLeft: null,
    };
  }

  private maybeStartDraftFromReady(room: InternalRoom, match: InternalSoccerMatch): boolean {
    const draft = match.mysteryDraft;
    if (!draft || draft.phase !== 'READY') return false;
    if (match.mysteryHotPlayerOffer || match.powerFlip?.activeEvent || match.snatch?.pending) {
      return false;
    }
    const connectedHumans = room.seats.filter((s) => !s.isBot && s.connected);
    if (connectedHumans.length === 0) return false;
    const allReady = room.seats.every((s) => this.isDraftSeatReady(s, draft));
    if (allReady) {
      return this.startMysteryDraftRound(room, match);
    }
    return false;
  }

  private startMysteryDraftRound(room: InternalRoom, match: InternalSoccerMatch): boolean {
    if (resolveSoccerModeId(match.ruleIds[0]) !== 'mode-mystery') return false;
    this.clearDraftTimers(room);

    const retired = this.getDraftRetiredSets(match);
    const blockedIds = new Set<string>(retired.ids);
    const blockedNames = new Set<string>(retired.names);
    if (match.specialCard) {
      blockedIds.add(match.specialCard.athleteId);
      blockedNames.add(match.specialCard.name.trim().toLowerCase());
    }
    for (const s of room.seats) {
      const sMatch = match.seatMatches[s.seatIndex];
      if (!sMatch) continue;
      for (const c of Object.values(sMatch.pitchSlots)) {
        if (c) {
          blockedIds.add(c.athleteId);
          blockedNames.add(c.name.trim().toLowerCase());
        }
      }
      if (sMatch.drawnCard) {
        blockedIds.add(sMatch.drawnCard.athleteId);
        blockedNames.add(sMatch.drawnCard.name.trim().toLowerCase());
      }
    }

    // All eligible players in the database (across all decks) may enter the common mystery pool.
    const available: PlayerCard[] = [];
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();
    for (const pos of POSITIONS) {
      for (const c of match.decks[pos]) {
        const norm = c.name.trim().toLowerCase();
        if (
          blockedIds.has(c.athleteId) ||
          blockedNames.has(norm) ||
          seenIds.has(c.athleteId) ||
          seenNames.has(norm)
        ) {
          continue;
        }
        seenIds.add(c.athleteId);
        seenNames.add(norm);
        available.push(c);
      }
    }

    if (available.length === 0) {
      match.mysteryDraft = null;
      match.logs.unshift('No Mystery Draft cards remain — Match Ended!');
      this.finishSoccerMatch(room, match, 'ENDED_EMPTY_DECK', null, 'Mystery Draft Pool Emptied');
      return false;
    }

    // Shuffle uniformly and generate ONE common pool of exactly 3 × participants cards.
    for (let i = available.length - 1; i > 0; i--) {
      const j = crypto.randomInt(i + 1);
      [available[i], available[j]] = [available[j], available[i]];
    }
    const poolSize = room.seats.length * DRAFT_PICKS_PER_PLAYER;
    const chosen = available.slice(0, Math.min(poolSize, available.length));

    // Guarantee at least 1 eligible Hot teammate appears within any 3 consecutive common pools
    // once the Hot Player is revealed, with NO maximum cap on Hot teammates in any pool.
    if (match.specialCard) {
      const isHotMate = (c: PlayerCard) =>
        !isLegendCard(c) && isSpecialPlayerTeammate(c, match.specialCard);
      let hasHotMate = chosen.some(isHotMate);
      if (!hasHotMate && (match.poolsSinceHotTeammate ?? 0) >= 2) {
        const eligibleHotMates = available.slice(chosen.length).filter(isHotMate);
        if (eligibleHotMates.length > 0 && chosen.length > 0) {
          const guaranteedCard = eligibleHotMates[crypto.randomInt(eligibleHotMates.length)];
          const replaceIdx = crypto.randomInt(chosen.length);
          chosen[replaceIdx] = guaranteedCard;
          hasHotMate = true;
        }
      }
      match.poolsSinceHotTeammate = hasHotMate ? 0 : (match.poolsSinceHotTeammate ?? 0) + 1;
    }

    // Remove dealt board cards from decks so they cannot be duplicated during the draft.
    const chosenIds = new Set(chosen.map((c) => c.athleteId));
    for (const pos of POSITIONS) {
      match.decks[pos] = match.decks[pos].filter((c) => !chosenIds.has(c.athleteId));
    }

    // Assign balanced single clues across the board (identities stay strictly hidden until claimed).
    const board: InternalMysteryDraftSlot[] = chosen.map((card, idx) => {
      const kinds = this.getAvailableMysteryClueKinds(card, true);
      const preferredOrder: MysteryClueKind[] = ['CLUB', 'TIER', 'POSITION', 'NATION', 'CONTINENT'];
      const rotated = preferredOrder[idx % preferredOrder.length];
      const clueKind = kinds.includes(rotated)
        ? rotated
        : kinds[crypto.randomInt(kinds.length)] ?? 'POSITION';
      return {
        slotIndex: idx,
        card,
        clueKind,
        claimedBySeatIndex: null,
      };
    });

    const handsBySeat: Record<number, PlayerCard[]> = {};
    const pickedCountBySeat: Record<number, number> = {};
    for (const s of room.seats) {
      handsBySeat[s.seatIndex] = [];
      pickedCountBySeat[s.seatIndex] = 0;
    }

    const nextRound = (match.mysteryDraft?.roundNumber ?? 0) + 1;
    match.mysteryTurnOffer = null;
    match.phase = 'DRAW';
    match.turnNumber = nextRound;
    match.questRoundNumber = nextRound;
    match.mysteryDraft = {
      draftId: crypto.randomUUID(),
      roundNumber: nextRound,
      phase: 'CLUES',
      maxPicks: DRAFT_PICKS_PER_PLAYER,
      board,
      handsBySeat,
      pickedCountBySeat,
      readySeats: [],
      phaseEndsAt: Date.now() + DRAFT_TIMES.clues * 1000,
      pausedMsLeft: null,
    };
    match.logs.unshift(
      `Mystery Draft #${nextRound}: ${chosen.length} clued cards! Look at the clues — pick up to ${DRAFT_PICKS_PER_PLAYER}.`
    );
    match.logs = match.logs.slice(0, 14);
    return true;
  }

  private enterDraftPicking(room: InternalRoom, match: InternalSoccerMatch) {
    const draft = match.mysteryDraft;
    if (!draft || draft.phase !== 'CLUES') return;
    draft.phase = 'PICKING';
    draft.phaseEndsAt = Date.now() + DRAFT_TIMES.pick * 1000;
    draft.pausedMsLeft = null;
    match.logs.unshift(
      `Draft #${draft.roundNumber} is LIVE! Race to claim up to ${draft.maxPicks} cards.`
    );
    match.logs = match.logs.slice(0, 14);
    this.scheduleDraftTimers(room);
  }

  private enterDraftResolving(room: InternalRoom, match: InternalSoccerMatch) {
    const draft = match.mysteryDraft;
    if (!draft || draft.phase !== 'PICKING') return;
    // Return unclaimed cards back to decks so future common pools can draw them.
    const unclaimed = draft.board.filter((s) => s.claimedBySeatIndex === null);
    for (const slot of unclaimed) {
      const deck = match.decks[slot.card.position];
      if (!deck.some((c) => c.athleteId === slot.card.athleteId)) {
        deck.push(slot.card);
      }
    }
    draft.phase = 'RESOLVING';
    draft.phaseEndsAt = Date.now() + DRAFT_TIMES.resolve * 1000;
    draft.pausedMsLeft = null;
    match.logs.unshift(
      `Draft #${draft.roundNumber} locked! Add your claimed cards to your XI or discard them.`
    );
    match.logs = match.logs.slice(0, 14);
    this.maybeCompleteDraftResolving(room, match);
    if (match.mysteryDraft?.phase === 'RESOLVING') {
      this.scheduleDraftTimers(room);
    }
  }

  private maybeCompleteDraftPicking(room: InternalRoom, match: InternalSoccerMatch) {
    const draft = match.mysteryDraft;
    if (!draft || draft.phase !== 'PICKING') return;
    const unclaimed = draft.board.filter((s) => s.claimedBySeatIndex === null);
    const allDone = room.seats.every(
      (s) => (draft.pickedCountBySeat[s.seatIndex] ?? 0) >= draft.maxPicks
    );
    if (!allDone && unclaimed.length > 0) return;
    this.enterDraftResolving(room, match);
  }

  private maybeCompleteDraftResolving(room: InternalRoom, match: InternalSoccerMatch) {
    const draft = match.mysteryDraft;
    if (!draft || draft.phase !== 'RESOLVING') return;
    const anyLeft = room.seats.some((s) => (draft.handsBySeat[s.seatIndex]?.length ?? 0) > 0);
    if (anyLeft) return;

    draft.phase = 'READY';
    draft.readySeats = [];
    draft.phaseEndsAt = null;
    draft.pausedMsLeft = null;
    match.logs.unshift(
      `Draft #${draft.roundNumber} complete! Manage your squad, use abilities, then press Ready.`
    );
    match.logs = match.logs.slice(0, 14);
  }

  private handleMysteryDraftPickCard(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string,
    draftId: string,
    slotIndex: number
  ): string | null {
    if (room.status !== 'PLAYING') return 'Match is not active.';
    if (resolveSoccerModeId(match.ruleIds[0]) !== 'mode-mystery') {
      return 'Mystery Draft is only available in Quest Mode.';
    }
    if (match.mysteryHotPlayerOffer) return 'Finish picking the Hot Player first.';
    if (match.powerFlip?.activeEvent) return 'Finish the active Power Flip event first.';
    if (match.snatch?.pending) return SNATCH_BUSY_MESSAGE;
    const draft = match.mysteryDraft;
    if (!draft || draft.draftId !== draftId || draft.phase !== 'PICKING') {
      return 'No Mystery Draft pick phase is active.';
    }
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= draft.board.length) {
      return 'Invalid Mystery Draft card.';
    }
    const picked = draft.pickedCountBySeat[seatIndex] ?? 0;
    if (picked >= draft.maxPicks) {
      return `You already picked all ${draft.maxPicks} cards for this draft.`;
    }
    const slot = draft.board[slotIndex];
    if (slot.claimedBySeatIndex !== null) {
      return 'Another manager grabbed that card first!';
    }
    slot.claimedBySeatIndex = seatIndex;
    if (!draft.handsBySeat[seatIndex]) draft.handsBySeat[seatIndex] = [];
    draft.handsBySeat[seatIndex].push(slot.card);
    draft.pickedCountBySeat[seatIndex] = picked + 1;

    match.logs.unshift(
      `${actorName} grabbed Draft Card #${slotIndex + 1} (${picked + 1}/${draft.maxPicks}).`
    );
    match.logs = match.logs.slice(0, 14);
    this.maybeCompleteDraftPicking(room, match);
    return null;
  }

  private handleMysteryDraftPlaceCard(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string,
    draftId: string,
    athleteId: string,
    slotKey: string
  ): string | null {
    if (room.status !== 'PLAYING') return 'Match is not active.';
    const modeDef = getSoccerModeDef(match.ruleIds, match.league);
    if (modeDef.id !== 'mode-mystery') return 'Mystery Draft is only available in Quest Mode.';
    if (match.mysteryHotPlayerOffer) return 'Finish picking the Hot Player first.';
    if (match.powerFlip?.activeEvent) return 'Finish the active Power Flip event first.';
    if (match.snatch?.pending) return SNATCH_BUSY_MESSAGE;
    const draft = match.mysteryDraft;
    if (!draft || draft.draftId !== draftId || draft.phase !== 'RESOLVING') {
      return 'Draft cards can only be placed during the Resolve phase.';
    }
    const sm = match.seatMatches[seatIndex];
    if (!sm) return 'Invalid player seat.';
    const hand = draft.handsBySeat[seatIndex] ?? [];
    const handIdx = hand.findIndex((c) => c.athleteId === athleteId);
    if (handIdx < 0) return 'That drafted card is no longer in your hand.';
    const incoming = hand[handIdx];
    if (!(slotKey in sm.pitchSlots)) return 'Invalid squad slot.';
    const [slotPos] = slotKey.split('-');
    if (slotPos !== incoming.position) {
      return `${incoming.name} (${incoming.position}) cannot go into ${slotPos}.`;
    }
    if (
      match.specialCard &&
      (incoming.athleteId === match.specialCard.athleteId ||
        incoming.name.trim().toLowerCase() === match.specialCard.name.trim().toLowerCase())
    ) {
      return `${incoming.name} is the designated Hot Player and cannot be fielded.`;
    }
    const dupOwn = Object.entries(sm.pitchSlots).some(
      ([k, c]) =>
        k !== slotKey &&
        c &&
        (c.athleteId === incoming.athleteId ||
          c.name.trim().toLowerCase() === incoming.name.trim().toLowerCase())
    );
    if (dupOwn) return `${incoming.name} is already in your XI (no duplicate players).`;
    const otherSquadsPool = this.buildSoccerUnavailablePool(room, match, seatIndex, false);
    if (isCardInUnavailablePool(incoming, otherSquadsPool)) {
      return `${incoming.name} is already held in another participant's squad.`;
    }
    const displaced = sm.pitchSlots[slotKey];
    if (!fitsOverseasLimit(Object.values(sm.pitchSlots), displaced, incoming)) {
      return OVERSEAS_LIMIT_MESSAGE;
    }

    hand.splice(handIdx, 1);
    const swapClearedShield = this.recordMysteryReplacement(sm, displaced);
    if (swapClearedShield && displaced) {
      match.logs.unshift(`🛡️ ${actorName} swapped out ${displaced.name} — their Shield is gone.`);
    }
    sm.pitchSlots[slotKey] = incoming;
    // Discarded/replaced cards in Mystery Draft are permanently discarded for the game
    this.retireDraftCard(match, displaced);
    match.logs.unshift(
      `${actorName} added ${incoming.name} from Draft${displaced ? ` (${displaced.name} discarded for the game)` : ''}.`
    );
    match.logs = match.logs.slice(0, 14);

    const frm = resolveFormation(sm.formationId);
    const powerState = this.ensureSeatPowerState(sm);
    this.evaluateSeatQuestObjective(match, modeDef, sm, frm, powerState);
    if (
      !sm.hotPlayerRevealed &&
      this.checkAndHandleHotPlayerReveal(room, match, seatIndex, actorName, frm, sm, {
        advanceTurn: false,
      })
    ) {
      this.maybeCompleteDraftResolving(room, match);
      return null;
    }
    this.maybeCompleteDraftResolving(room, match);
    return null;
  }

  private handleMysteryDraftDiscardCard(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string,
    draftId: string,
    athleteId: string
  ): string | null {
    if (room.status !== 'PLAYING') return 'Match is not active.';
    if (resolveSoccerModeId(match.ruleIds[0]) !== 'mode-mystery') {
      return 'Mystery Draft is only available in Quest Mode.';
    }
    if (match.mysteryHotPlayerOffer) return 'Finish picking the Hot Player first.';
    if (match.powerFlip?.activeEvent) return 'Finish the active Power Flip event first.';
    if (match.snatch?.pending) return SNATCH_BUSY_MESSAGE;
    const draft = match.mysteryDraft;
    if (!draft || draft.draftId !== draftId || draft.phase !== 'RESOLVING') {
      return 'Draft cards can only be discarded during the Resolve phase.';
    }
    const hand = draft.handsBySeat[seatIndex] ?? [];
    const handIdx = hand.findIndex((c) => c.athleteId === athleteId);
    if (handIdx < 0) return 'That drafted card is no longer in your hand.';
    const [discarded] = hand.splice(handIdx, 1);
    // Discarded cards are permanently removed for the rest of the match
    this.retireDraftCard(match, discarded);
    match.logs.unshift(`${actorName} discarded ${discarded.name} for the game.`);
    match.logs = match.logs.slice(0, 14);
    this.maybeCompleteDraftResolving(room, match);
    return null;
  }

  private handleMysteryDraftReady(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string
  ): string | null {
    if (room.status !== 'PLAYING') return 'Match is not active.';
    if (resolveSoccerModeId(match.ruleIds[0]) !== 'mode-mystery') {
      return 'Mystery Draft is only available in Quest Mode.';
    }
    if (match.mysteryHotPlayerOffer) return 'Finish picking the Hot Player first.';
    if (match.powerFlip?.activeEvent) return 'Finish the active Power Flip event first.';
    if (match.snatch?.pending) return SNATCH_BUSY_MESSAGE;
    const draft = match.mysteryDraft;
    if (!draft || draft.phase !== 'READY') {
      return 'Finish the current Mystery Draft round first.';
    }
    if (!draft.readySeats.includes(seatIndex)) {
      draft.readySeats.push(seatIndex);
      match.logs.unshift(`${actorName} is ready for the next Mystery Draft.`);
      match.logs = match.logs.slice(0, 14);
    }
    if (this.maybeStartDraftFromReady(room, match)) {
      return null;
    }
    if (draft.phaseEndsAt === null && draft.pausedMsLeft === null) {
      draft.phaseEndsAt = Date.now() + DRAFT_TIMES.othersReady * 1000;
    }
    this.scheduleDraftTimers(room);
    return null;
  }

  private scoreMysteryDraftClue(
    match: InternalSoccerMatch,
    sm: InternalSoccerSeatMatch,
    clue: MysteryCardClueSnapshot
  ): number {
    let sc = Math.random() * 4;
    if (clue.clueKind === 'POSITION') {
      const posSlots = Object.entries(sm.pitchSlots).filter(([k]) =>
        k.startsWith(`${clue.clueValue}-`)
      );
      const weakestInPos = posSlots.reduce((min, [, existing]) => {
        if (!existing) return -100;
        return Math.min(min, existing.points ?? 0);
      }, 100);
      sc += Math.max(0, 12 - weakestInPos);
    } else if (clue.clueKind === 'TIER') {
      const qId = match.questObjectiveId;
      if (!sm.hotPlayerRevealed && (clue.clueValue === 'Gold' || clue.clueValue === 'Elite' || clue.clueValue === 'Legend')) {
        sc += 35;
      } else if (qId === 'GOLD_MINE' && clue.clueValue === 'Gold') {
        sc += 28;
      } else if (qId === 'BALANCED' && (clue.clueValue === 'Silver' || clue.clueValue === 'Gold' || clue.clueValue === 'Elite')) {
        sc += 18;
      } else if (clue.clueValue === 'Elite') {
        sc += 12;
      } else if (clue.clueValue === 'Gold') {
        sc += 8;
      } else if (clue.clueValue === 'Silver') {
        sc += 2;
      }
    } else if (sm.hotPlayerRevealed && match.specialCard) {
      if (clue.clueKind === 'CLUB' && !isWorldCupLeague(match.league)) {
        if (clue.clueValue.toLowerCase() === (match.specialCard.club || '').trim().toLowerCase()) {
          sc += 42;
        }
      } else if (clue.clueKind === 'NATION' && isWorldCupLeague(match.league)) {
        if (clue.clueValue.toLowerCase() === (match.specialCard.nationality || '').trim().toLowerCase()) {
          sc += 42;
        }
      } else if (clue.clueKind === 'CONTINENT') {
        if (clue.clueValue.toLowerCase() === getCardContinent(match.specialCard).toLowerCase()) {
          sc += 14;
        }
      }
    }
    return sc;
  }

  private findBestDraftSwapSlot(
    match: InternalSoccerMatch,
    sm: InternalSoccerSeatMatch,
    card: PlayerCard
  ): { slotKey: string | null; gain: number } {
    const samePosEntries = Object.entries(sm.pitchSlots).filter(([k]) =>
      k.startsWith(`${card.position}-`)
    );
    const cardIsMate =
      Boolean(sm.hotPlayerRevealed && match.specialCard) &&
      isSpecialPlayerTeammate(card, match.specialCard);
    const cardRarity = getCardRarityKey(card);
    const cardIsGoldPlus = cardRarity === 'GOLD' || cardRarity === 'ELITE' || cardRarity === 'LEGEND';
    let bestSlot: string | null = null;
    let bestGain = -Infinity;
    for (const [slotKey, existing] of samePosEntries) {
      if (!fitsOverseasLimit(Object.values(sm.pitchSlots), existing, card)) continue;
      const dupOwn = Object.entries(sm.pitchSlots).some(
        ([k, c]) =>
          k !== slotKey &&
          c &&
          (c.athleteId === card.athleteId ||
            c.name.trim().toLowerCase() === card.name.trim().toLowerCase())
      );
      if (dupOwn) continue;
      if (!existing) return { slotKey, gain: 999 };
      const existingIsMate =
        Boolean(sm.hotPlayerRevealed && match.specialCard) &&
        isSpecialPlayerTeammate(existing, match.specialCard);
      const existingRarity = getCardRarityKey(existing);
      const existingIsGoldPlus = existingRarity === 'GOLD' || existingRarity === 'ELITE' || existingRarity === 'LEGEND';
      const qId = match.questObjectiveId;
      let gain = (card.points ?? 0) - (existing.points ?? 0);
      if (cardIsMate && !existingIsMate) gain += 55;
      if (!cardIsMate && existingIsMate) gain -= 65;
      if (!sm.hotPlayerRevealed) {
        if (cardIsGoldPlus && !existingIsGoldPlus) gain += 42;
        if (!cardIsGoldPlus && existingIsGoldPlus) gain -= 45;
      } else if (qId === 'GOLD_MINE') {
        const cardQualifies = cardRarity === 'GOLD' || cardRarity === 'LEGEND';
        const existQualifies = existingRarity === 'GOLD' || existingRarity === 'LEGEND';
        if (cardQualifies && !existQualifies) gain += 36;
        if (!cardQualifies && existQualifies) gain -= 38;
      } else if (qId === 'DREAM_TEAM') {
        if (cardRarity === 'LEGEND' && existingRarity !== 'LEGEND') gain += 45;
        if (cardRarity !== 'LEGEND' && existingRarity === 'LEGEND') gain -= 50;
      } else if (qId === 'HIGH_RATE') {
        gain = ((card.points ?? 0) - (existing.points ?? 0)) * 3 + gain;
      }
      if (gain > bestGain) {
        bestGain = gain;
        bestSlot = slotKey;
      }
    }
    return { slotKey: bestSlot, gain: bestGain };
  }

  private scheduleDraftTimers(room: InternalRoom) {
    this.clearDraftTimers(room);
    if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
    const match = room.match;
    if (!this.isQuestMatch(match)) return;
    const draft = match.mysteryDraft;
    if (!draft) return;

    if (this.isDraftPaused(room, match)) {
      this.pauseDraftClock(draft);
      return;
    }
    this.resumeDraftClock(draft);

    if (draft.phase === 'READY') {
      if (draft.phaseEndsAt === null) return;
      const waitMs = Math.max(0, draft.phaseEndsAt - Date.now());
      room.draftRoundTimer = setTimeout(() => {
        room.draftRoundTimer = null;
        if (room.status !== 'PLAYING' || room.match !== match) return;
        const cur = match.mysteryDraft;
        if (!cur || cur.phase !== 'READY') return;
        if (this.isDraftPaused(room, match)) {
          this.pauseDraftClock(cur);
          return;
        }
        this.startMysteryDraftRound(room, match);
        if (room.status === 'PLAYING') this.schedulePersistRooms();
        this.onRoomChanged(room.code);
      }, waitMs);
      return;
    }
    if (draft.pausedMsLeft !== null) {
      // A moment to find your place again
      draft.phaseEndsAt = Date.now() + Math.max(3_000, draft.pausedMsLeft);
      draft.pausedMsLeft = null;
    }

    if (draft.phase === 'CLUES') {
      const waitMs = Math.max(0, (draft.phaseEndsAt ?? Date.now()) - Date.now());
      room.draftRoundTimer = setTimeout(() => {
        room.draftRoundTimer = null;
        if (room.status !== 'PLAYING' || room.match !== match) return;
        const cur = match.mysteryDraft;
        if (!cur || cur.phase !== 'CLUES') return;
        if (this.isDraftPaused(room, match)) {
          this.pauseDraftClock(cur);
          return;
        }
        this.enterDraftPicking(room, match);
        if (room.status === 'PLAYING') this.schedulePersistRooms();
        this.onRoomChanged(room.code);
      }, waitMs);
      return;
    }

    if (draft.phase === 'PICKING' && draft.phaseEndsAt !== null) {
      const waitMs = Math.max(0, draft.phaseEndsAt - Date.now());
      room.draftRoundTimer = setTimeout(() => {
        room.draftRoundTimer = null;
        if (room.status !== 'PLAYING' || room.match !== match) return;
        const cur = match.mysteryDraft;
        if (!cur || cur.phase !== 'PICKING') return;
        if (this.isDraftPaused(room, match)) {
          this.pauseDraftClock(cur);
          return;
        }
        this.enterDraftResolving(room, match);
        if (room.status === 'PLAYING') this.schedulePersistRooms();
        this.onRoomChanged(room.code);
      }, waitMs);
    }

    if (draft.phase === 'RESOLVING' && draft.phaseEndsAt !== null) {
      const waitMs = Math.max(0, draft.phaseEndsAt - Date.now());
      room.draftRoundTimer = setTimeout(() => {
        room.draftRoundTimer = null;
        if (room.status !== 'PLAYING' || room.match !== match) return;
        const cur = match.mysteryDraft;
        if (!cur || cur.phase !== 'RESOLVING') return;
        if (this.isDraftPaused(room, match)) {
          this.pauseDraftClock(cur);
          return;
        }
        // Any cards left unresolved when the clock expires are permanently discarded.
        for (const s of room.seats) {
          const left = cur.handsBySeat[s.seatIndex] ?? [];
          while (left.length > 0) {
            const card = left.shift()!;
            this.retireDraftCard(match, card);
          }
        }
        this.maybeCompleteDraftResolving(room, match);
        if (room.status === 'PLAYING') this.schedulePersistRooms();
        this.onRoomChanged(room.code);
      }, waitMs);
    }

    if (draft.phase === 'PICKING') {
      const unclaimed = draft.board.filter((s) => s.claimedBySeatIndex === null);
      const waitingBots = room.seats.filter(
        (s) => s.isBot && (draft.pickedCountBySeat[s.seatIndex] ?? 0) < draft.maxPicks
      );
      if (waitingBots.length === 0 || unclaimed.length === 0) return;
      const delay = DRAFT_BOT_PICK_MIN_MS + crypto.randomInt(DRAFT_BOT_PICK_SPREAD_MS);
      room.draftBotTimer = setTimeout(() => {
        room.draftBotTimer = null;
        if (room.status !== 'PLAYING' || room.match !== match) return;
        const curDraft = match.mysteryDraft;
        if (!curDraft || curDraft.phase !== 'PICKING') return;
        if (match.mysteryHotPlayerOffer || match.powerFlip?.activeEvent || match.snatch?.pending) return;
        const curUnclaimed = curDraft.board.filter((s) => s.claimedBySeatIndex === null);
        const curBots = room.seats.filter(
          (s) => s.isBot && (curDraft.pickedCountBySeat[s.seatIndex] ?? 0) < curDraft.maxPicks
        );
        if (curBots.length > 0 && curUnclaimed.length > 0) {
          const bot = curBots[crypto.randomInt(curBots.length)];
          const botSm = match.seatMatches[bot.seatIndex];
          let bestSlot = curUnclaimed[0];
          let bestScore = -Infinity;
          for (const slot of curUnclaimed) {
            const clue = this.buildMysteryClue(slot.card, slot.slotIndex, slot.clueKind);
            const score = this.scoreMysteryDraftClue(match, botSm, clue);
            if (score > bestScore) {
              bestScore = score;
              bestSlot = slot;
            }
          }
          this.handleMysteryDraftPickCard(
            room,
            match,
            bot.seatIndex,
            bot.displayName,
            curDraft.draftId,
            bestSlot.slotIndex
          );
          if (room.status === 'PLAYING') this.schedulePersistRooms();
          this.onRoomChanged(room.code);
          this.scheduleDraftTimers(room);
        }
      }, delay);
      return;
    }

    if (draft.phase === 'RESOLVING') {
      const botsWithCards = room.seats.filter(
        (s) => s.isBot && (draft.handsBySeat[s.seatIndex]?.length ?? 0) > 0
      );
      if (botsWithCards.length === 0) return;
      room.draftBotTimer = setTimeout(() => {
        room.draftBotTimer = null;
        if (room.status !== 'PLAYING' || room.match !== match) return;
        const curDraft = match.mysteryDraft;
        if (!curDraft || curDraft.phase !== 'RESOLVING') return;
        if (match.mysteryHotPlayerOffer || match.powerFlip?.activeEvent || match.snatch?.pending) return;
        const bot = room.seats.find(
          (s) => s.isBot && (curDraft.handsBySeat[s.seatIndex]?.length ?? 0) > 0
        );
        if (!bot) return;
        const botSm = match.seatMatches[bot.seatIndex];
        const modeDef = getSoccerModeDef(match.ruleIds, match.league);
        const frm = resolveFormation(botSm.formationId);
        const pState = this.ensureSeatPowerState(botSm);
        // Optional Quest tactical actions for bots
        if (botSm.hotPlayerRevealed && match.specialCard && !botSm.shieldUsed && Math.random() < 0.35) {
          const ownHotSlots = Object.entries(botSm.pitchSlots).filter(
            ([, c]) => c && !isLegendCard(c) && isSpecialPlayerTeammate(c, match.specialCard)
          );
          if (ownHotSlots.length > 0) {
            const [pickSlot] = ownHotSlots[crypto.randomInt(ownHotSlots.length)];
            this.handleMysteryShieldSet(room, match, bot.seatIndex, bot.displayName, pickSlot);
          }
        }
        const questSnap = this.evaluateSeatQuestObjective(match, modeDef, botSm, frm, pState);
        if (questSnap?.completed) {
          const whistleErr = this.handleSoccerAction(room, match, bot.seatIndex, { type: 'SOCCER_CALL_GAME_UP' });
          if (!whistleErr) {
            this.onRoomChanged(room.code);
            return;
          }
        }
        const card = curDraft.handsBySeat[bot.seatIndex][0];
        const { slotKey, gain } = this.findBestDraftSwapSlot(match, botSm, card);
        if (slotKey && gain > 0) {
          const err = this.handleMysteryDraftPlaceCard(
            room,
            match,
            bot.seatIndex,
            bot.displayName,
            curDraft.draftId,
            card.athleteId,
            slotKey
          );
          if (err && room.status === 'PLAYING') {
            this.handleMysteryDraftDiscardCard(
              room,
              match,
              bot.seatIndex,
              bot.displayName,
              curDraft.draftId,
              card.athleteId
            );
          }
        } else {
          this.handleMysteryDraftDiscardCard(
            room,
            match,
            bot.seatIndex,
            bot.displayName,
            curDraft.draftId,
            card.athleteId
          );
        }
        if (room.status === 'PLAYING') this.schedulePersistRooms();
        this.onRoomChanged(room.code);
        this.scheduleBotIfNeeded(room);
        this.scheduleDraftTimers(room);
      }, DRAFT_BOT_RESOLVE_MS);
    }
  }

  private buildMysteryDraftSnapshot(
    room: InternalRoom,
    match: InternalSoccerMatch,
    resolvedSeatIndex: number
  ): MysteryDraftSnapshot | null {
    const draft = match.mysteryDraft;
    if (!draft) return null;
    const seatName = (idx: number) =>
      room.seats.find((s) => s.seatIndex === idx)?.displayName ?? 'Manager';
    const board: MysteryDraftCardSlotSnapshot[] = draft.board.map((slot) => ({
      slotIndex: slot.slotIndex,
      clue: this.buildMysteryClue(slot.card, slot.slotIndex, slot.clueKind),
      claimedBySeatIndex: slot.claimedBySeatIndex,
      claimedByName: slot.claimedBySeatIndex !== null ? seatName(slot.claimedBySeatIndex) : null,
    }));
    const paused = this.isDraftPaused(room, match);
    const seatProgress: MysteryDraftSeatProgress[] = room.seats.map((s) => ({
      seatIndex: s.seatIndex,
      pickedCount: draft.pickedCountBySeat[s.seatIndex] ?? 0,
      maxPicks: draft.maxPicks,
      handRemaining: draft.handsBySeat[s.seatIndex]?.length ?? 0,
      isReady: this.isDraftSeatReady(s, draft),
    }));
    const msLeft = paused
      ? draft.pausedMsLeft
      : draft.phaseEndsAt !== null
      ? Math.max(0, draft.phaseEndsAt - Date.now())
      : null;
    return {
      draftId: draft.draftId,
      roundNumber: draft.roundNumber,
      phase: draft.phase,
      maxPicks: draft.maxPicks,
      board,
      myHand: [...(draft.handsBySeat[resolvedSeatIndex] ?? [])],
      retiredCount: match.retiredDraftAthleteIds?.length ?? 0,
      latestRetiredCard: match.retiredDraftLastCard ?? null,
      seatProgress,
      msLeft,
      isPaused: paused,
    };
  }

  private offerMysteryHotPlayerPick(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string,
    advanceTurnAfterPick: boolean
  ): boolean {
    if (match.specialCard || match.mysteryHotPlayerOffer) return false;
    const blockedIds = new Set<string>();
    const blockedNames = new Set<string>();
    for (const s of room.seats) {
      const sMatch = match.seatMatches[s.seatIndex];
      if (!sMatch) continue;
      for (const c of Object.values(sMatch.pitchSlots)) {
        if (c) {
          blockedIds.add(c.athleteId);
          blockedNames.add(c.name.trim().toLowerCase());
        }
      }
      if (sMatch.drawnCard) {
        blockedIds.add(sMatch.drawnCard.athleteId);
        blockedNames.add(sMatch.drawnCard.name.trim().toLowerCase());
      }
    }
    for (const c of match.discardPile) {
      blockedIds.add(c.athleteId);
      blockedNames.add(c.name.trim().toLowerCase());
    }
    for (const c of this.getDraftTakenCards(match)) {
      blockedIds.add(c.athleteId);
      blockedNames.add(c.name.trim().toLowerCase());
    }
    for (const id of match.retiredDraftAthleteIds ?? []) blockedIds.add(id);

    const activeCatalog = getLeagueCatalog(match.league, false).filter((c) => !isLegendCard(c));
    const remainingDeckCards: PlayerCard[] = [];
    for (const pos of POSITIONS) {
      for (const c of match.decks[pos]) {
        if (!blockedIds.has(c.athleteId) && !blockedNames.has(c.name.trim().toLowerCase())) {
          remainingDeckCards.push(c);
        }
      }
    }
    const poolMateCounts = new Map<string, number>();
    for (const c of remainingDeckCards) {
      const gKey = getHotTeammateGroupKey(c);
      poolMateCounts.set(gKey, (poolMateCounts.get(gKey) ?? 0) + 1);
    }

    const minMates = match.league === 'World Cup' ? 5 : 3;
    const unblockedCatalog = activeCatalog.filter(
      (c) => !blockedIds.has(c.athleteId) && !blockedNames.has(c.name.trim().toLowerCase())
    );
    const strongPool = unblockedCatalog.filter(
      (c) => (poolMateCounts.get(getHotTeammateGroupKey(c)) ?? 0) >= minMates
    );
    const basePool =
      strongPool.length >= 3
        ? strongPool
        : unblockedCatalog.length >= 3
        ? unblockedCatalog
        : remainingDeckCards;

    // Pick 3 candidates from DISTINCT teammate groups when possible so the choice matters strategically!
    const shuffled = [...basePool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = crypto.randomInt(i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const candidates: PlayerCard[] = [];
    const usedGroupKeys = new Set<string>();
    const usedIds = new Set<string>();
    for (const c of shuffled) {
      if (candidates.length >= 3) break;
      const gKey = getHotTeammateGroupKey(c);
      if (usedGroupKeys.has(gKey) || usedIds.has(c.athleteId)) continue;
      candidates.push(c);
      usedGroupKeys.add(gKey);
      usedIds.add(c.athleteId);
    }
    for (const c of shuffled) {
      if (candidates.length >= 3) break;
      if (usedIds.has(c.athleteId)) continue;
      candidates.push(c);
      usedIds.add(c.athleteId);
    }
    if (candidates.length === 0) return false;

    const teammatesInPool = candidates.map((cand) => {
      const gKey = getHotTeammateGroupKey(cand);
      const count = poolMateCounts.get(gKey) ?? 0;
      const isInDeck = remainingDeckCards.some((d) => d.athleteId === cand.athleteId);
      return Math.max(0, count - (isInDeck ? 1 : 0));
    });

    match.mysteryTurnOffer = null;
    match.mysteryHotPlayerOffer = {
      offerId: crypto.randomUUID(),
      seatIndex,
      advanceTurnAfterPick,
      cards: candidates,
      // Hot Player clues strictly from Club, Continent, Position, or Tier (§8)
      clueKinds: this.getRandomizedMysteryClueKinds(candidates, false),
      teammatesInPool,
    };
    match.logs.unshift(
      `${actorName} reached 5/5 Gold+ first — selecting the common Hot Player!`
    );
    match.logs = match.logs.slice(0, 14);
    this.emitQuestEvent(
      match,
      'HOT_PLAYER_UNLOCKED',
      'HOT PLAYER UNLOCKED',
      `${actorName} collected 5 Gold or higher players and is choosing the common Hot Player.`
    );
    return true;
  }

  private handleMysteryPickHotPlayer(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string,
    offerId: string,
    slotIndex: number
  ): string | null {
    const modeDef = getSoccerModeDef(match.ruleIds, match.league);
    if (modeDef.id !== 'mode-mystery') {
      return 'Hot Player Mystery Pick is only available in Mystery Mode.';
    }
    const offer = match.mysteryHotPlayerOffer;
    if (!offer || offer.offerId !== offerId) {
      return 'No active Hot Player Mystery Deck to pick from.';
    }
    if (offer.seatIndex !== seatIndex) {
      return 'Only the first manager to reach 5 Gold+ can pick the Hot Player.';
    }
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= offer.cards.length) {
      return 'Invalid Hot Player mystery card selection.';
    }
    const sm = match.seatMatches[seatIndex];
    if (!sm) return 'Invalid player seat.';

    const picked = offer.cards[slotIndex];
    const pickedNorm = picked.name.trim().toLowerCase();
    match.specialCard = picked;
    match.mysteryHotPlayerChosenBySeat = seatIndex;
    match.mysteryHotPlayerOffer = null;

    // Remove the chosen Hot Player from remaining decks / discard so it can never be fielded.
    for (const pos of POSITIONS) {
      match.decks[pos] = match.decks[pos].filter(
        (c) => c.athleteId !== picked.athleteId && c.name.trim().toLowerCase() !== pickedNorm
      );
    }
    match.discardPile = match.discardPile.filter(
      (c) => c.athleteId !== picked.athleteId && c.name.trim().toLowerCase() !== pickedNorm
    );

    // In Quest Mode, reveal the chosen Hot Player to EVERY manager immediately!
    const revealAt = Date.now();
    for (const s of room.seats) {
      const seatSm = match.seatMatches[s.seatIndex];
      if (!seatSm) continue;
      seatSm.hotPlayerRevealed = true;
      seatSm.hotPlayerRevealedTurn = match.turnNumber;
      seatSm.hotPlayerRevealedAt = revealAt;
      this.evaluateSeatQuestObjective(
        match,
        modeDef,
        seatSm,
        resolveFormation(seatSm.formationId),
        this.ensureSeatPowerState(seatSm)
      );
    }
    if (offer.advanceTurnAfterPick) {
      sm.drawnCard = null;
      sm.pickedFromDiscardId = null;
    }

    const frm = resolveFormation(sm.formationId);
    const exactGold = countExactGoldCards(sm.pitchSlots);

    this.recordSoccerTelemetry(room, match, seatIndex, 'HOT_PLAYER_REVEALED', {
      goldOrHigherCount: exactGold,
      hotPlayerId: picked.athleteId,
      pickedByFirst: true,
    });
    match.logs.unshift(
      `${actorName} revealed the common Hot Player: ${picked.name}! Snatch, Shield, HotTrade & Flipcard are now active.`
    );
    match.logs = match.logs.slice(0, 14);
    this.emitQuestEvent(
      match,
      'HOT_PLAYER_REVEALED',
      'HOT PLAYER REVEALED',
      `${actorName} revealed ${picked.name}! Abilities unlocked for all managers.`
    );

    // Check if any manager is already Quest-complete after revealing existing Hot Teammates
    for (const s of room.seats) {
      this.checkQuestFinalResponseTrigger(room, match, s.seatIndex, s.displayName);
      if (match.questFinalResponsePendingSeats && match.questFinalResponsePendingSeats.length > 0) {
        break;
      }
    }

    // Reset consecutive-pool Hot teammate tracker whenever a new Hot Player is revealed.
    match.poolsSinceHotTeammate = 0;

    if (match.mysteryDraft) {
      this.scheduleDraftTimers(room);
    } else if (offer.advanceTurnAfterPick) {
      this.advanceSoccerTurn(room, match);
    } else {
      this.initMysteryDraftReady(room, match, 0);
    }
    return null;
  }

  private handleMysteryPickTurnCard(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string,
    offerId: string,
    slotIndex: number
  ): string | null {
    const modeDef = getSoccerModeDef(match.ruleIds, match.league);
    if (modeDef.id !== 'mode-mystery') {
      return 'Mystery Deck cards are only available in Mystery Mode.';
    }
    if (match.mysteryHotPlayerOffer) {
      return 'Finish picking the Hot Player first.';
    }
    if (match.powerFlip?.activeEvent) return 'Finish the active Power Flip event first.';
    if (match.snatch?.pending) return SNATCH_BUSY_MESSAGE;
    if (match.activeSeatIndex !== seatIndex) return 'Wait for your turn.';
    if (match.phase !== 'DRAW') return 'Finish swapping or throwing your drawn card first.';
    const offer = match.mysteryTurnOffer;
    if (!offer || offer.offerId !== offerId || offer.seatIndex !== seatIndex) {
      // An old set of cards: send the current set again, dealing one if it is missing
      if (offer?.seatIndex !== seatIndex) this.dealMysteryTurnOffer(room, match);
      return null;
    }
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= offer.cards.length) {
      return 'Invalid Mystery card selection.';
    }
    const sm = match.seatMatches[seatIndex];
    if (!sm) return 'Invalid player seat.';

    const picked = offer.cards[slotIndex];
    const deck = match.decks[picked.position];
    const idx = deck.findIndex((c) => c.athleteId === picked.athleteId);
    if (idx >= 0) {
      deck.splice(idx, 1);
    }
    match.mysteryTurnOffer = null;
    sm.drawnCard = picked;
    sm.pickedFromDiscardId = null;
    match.phase = 'SWAP_OR_THROW';

    this.recordSoccerTelemetry(room, match, seatIndex, 'DRAW_DECK', {
      source: 'MYSTERY_DECK',
      position: picked.position,
      cardId: picked.athleteId,
      rarity: getCardRarityKey(picked),
    });
    match.logs.unshift(`${actorName} picked Mystery Card #${slotIndex + 1} (${picked.position}).`);
    match.logs = match.logs.slice(0, 14);
    return null;
  }

  private ensureMysteryObjectiveId(sm: InternalSoccerSeatMatch): MysteryFinalObjectiveId {
    if (!sm.mysteryFinalObjectiveId) {
      sm.mysteryFinalObjectiveId = pickRandomMysteryFinalObjectiveId();
    }
    return sm.mysteryFinalObjectiveId;
  }

  private recordMysteryReplacement(
    sm: InternalSoccerSeatMatch,
    outgoingCard: PlayerCard | null | undefined
  ): boolean {
    if (!outgoingCard) return false;
    let clearedShield = false;
    if (sm.shieldedAthleteId && sm.shieldedAthleteId === outgoingCard.athleteId) {
      sm.shieldedAthleteId = null;
      clearedShield = true;
    }
    const startingSet = new Set(sm.startingAthleteIds ?? []);
    if (!startingSet.has(outgoingCard.athleteId)) return clearedShield;
    if (!sm.replacedStartingAthleteIds) {
      sm.replacedStartingAthleteIds = [];
    }
    if (!sm.replacedStartingAthleteIds.includes(outgoingCard.athleteId)) {
      sm.replacedStartingAthleteIds.push(outgoingCard.athleteId);
    }
    return clearedShield;
  }

  private buildMysterymanFeasibilityPool(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number
  ): { availablePool: PlayerCard[]; availableLegendCount: number } {
    const blockedIds = new Set<string>(match.specialCard ? [match.specialCard.athleteId] : []);
    const blockedNames = new Set<string>(
      match.specialCard ? [match.specialCard.name.trim().toLowerCase()] : []
    );
    for (const s of room.seats) {
      const sMatch = match.seatMatches[s.seatIndex];
      if (!sMatch) continue;
      for (const c of Object.values(sMatch.pitchSlots)) {
        if (c) {
          blockedIds.add(c.athleteId);
          blockedNames.add(c.name.trim().toLowerCase());
        }
      }
      if (sMatch.drawnCard) {
        blockedIds.add(sMatch.drawnCard.athleteId);
        blockedNames.add(sMatch.drawnCard.name.trim().toLowerCase());
      }
    }
    const availablePool: PlayerCard[] = [];
    const seenIds = new Set<string>();
    const addIfFree = (c: PlayerCard) => {
      if (
        seenIds.has(c.athleteId) ||
        blockedIds.has(c.athleteId) ||
        blockedNames.has(c.name.trim().toLowerCase())
      ) {
        return;
      }
      seenIds.add(c.athleteId);
      availablePool.push(c);
    };
    for (const pos of POSITIONS) {
      for (const c of match.decks[pos]) addIfFree(c);
    }
    for (const c of match.discardPile) addIfFree(c);

    // Count reachable unblocked Legends from Legend Trade pool (approximate conservative check).
    const sm = match.seatMatches[seatIndex];
    const usedLegClubs = new Set(sm?.powerState?.usedTradeKeysByCard?.LEGEND_TRADE ?? []);
    const availableLegendCount = Math.max(0, 2 - usedLegClubs.size);
    return { availablePool, availableLegendCount };
  }

  private evaluateSeatMysterymanObjective(
    room: InternalRoom | null,
    match: InternalSoccerMatch,
    modeDef: GameModeDefinition,
    sm: InternalSoccerSeatMatch,
    frm: FormationSpec,
    powerState: MatchPowerState
  ): MysterymanObjectiveSnapshot | null {
    if (modeDef.id !== 'mode-mystery') return null;
    const effectiveSpecial = sm.hotPlayerRevealed ? match.specialCard : null;
    const metrics = evaluateSquadMetrics(sm.pitchSlots, frm, effectiveSpecial);

    const activeBonusIds = getActiveSnatchBonusPowerIds(
      modeDef,
      match.league,
      sm.pitchSlots,
      frm,
      effectiveSpecial,
      powerState
    );
    const baseScore = scoreSinglePlayerSquad({
      pitchSlots: sm.pitchSlots,
      formation: frm,
      mode: modeDef,
      league: match.league,
      specialCard: effectiveSpecial,
      powerState,
      isCaller: false,
      finishType: null,
      skipPowerEvals: false,
      hotPlayerUnlocked: sm.hotPlayerRevealed,
      mysteryFinalObjectivePassed: false,
    });
    const squadPoints =
      baseScore.baseSquadPoints + baseScore.teammateBonusPoints + baseScore.directBonusPoints;

    // Unlock Mysteryman's private demand the moment a manager reaches 3 Hot Teammates!
    if (
      sm.hotPlayerRevealed &&
      metrics.specialTeammatesCount >= 3 &&
      !sm.mysteryFinalObjectiveRevealed
    ) {
      sm.mysteryFinalObjectiveRevealed = true;
      sm.mysterymanUnlockSnapshot = captureSquadAthleteSnapshot(sm.pitchSlots);

      if (!sm.mysterymanObjectiveId) {
        const seatObj = room?.seats.find((s) => match.seatMatches[s.seatIndex] === sm);
        const poolInfo = room
          ? this.buildMysterymanFeasibilityPool(room, match, seatObj?.seatIndex ?? 0)
          : { availablePool: Object.values(match.decks).flat(), availableLegendCount: 2 };
        const flippedSet = new Set(powerState.flippedPowerIds ?? []);
        const allowedPowerIds: PowerCardId[] =
          modeDef.allowedPowerCards ?? (Object.keys(POWER_CARD_BY_ID) as PowerCardId[]);
        const totalBonusCards = allowedPowerIds.filter((id) => {
          const def = POWER_CARD_BY_ID[id];
          return def?.category === 'BONUS' && !flippedSet.has(id);
        }).length;
        const maxPotentialBonusPoints = Math.min(20, totalBonusCards * 5) + 10;

        sm.mysterymanObjectiveId = selectFeasibleMysterymanObjective({
          pitchSlots: sm.pitchSlots,
          formation: frm,
          specialCard: effectiveSpecial,
          availablePool: poolInfo.availablePool,
          availableLegendCount: poolInfo.availableLegendCount,
          achievableBonusPowerCount: Math.max(activeBonusIds.length, totalBonusCards),
          maxPotentialBonusPoints,
          currentSquadPoints: squadPoints,
          currentActiveBonusCount: activeBonusIds.length,
        });
      }

      const seatObj = room?.seats.find((s) => match.seatMatches[s.seatIndex] === sm);
      const actorName = seatObj?.displayName ?? 'Manager';
      match.logs.unshift(
        `Mysteryman revealed a private demand for ${actorName}. Permanent Snatch protection is now active.`
      );
      match.logs = match.logs.slice(0, 14);
    }

    const revealed = Boolean(sm.mysteryFinalObjectiveRevealed);
    const snapshot = evaluateMysterymanObjective({
      objectiveId: sm.mysterymanObjectiveId ?? null,
      revealed,
      pitchSlots: sm.pitchSlots,
      formation: frm,
      hotTeammatesCount: metrics.specialTeammatesCount,
      squadPoints,
      activeBonusPowerCount: activeBonusIds.length,
      unlockSnapshot: sm.mysterymanUnlockSnapshot ?? null,
      everQualified: Boolean(sm.mysterymanEverQualified),
      qualifiedSince: sm.mysterymanQualifiedSince ?? null,
    });

    if (snapshot.revealed) {
      if (snapshot.qualified) {
        sm.mysterymanEverQualified = true;
        if (!sm.mysterymanQualifiedSince) {
          sm.mysterymanQualifiedSince = Date.now();
          snapshot.qualifiedSince = sm.mysterymanQualifiedSince;
        }
      } else {
        sm.mysterymanQualifiedSince = null;
        snapshot.qualifiedSince = null;
      }
    }

    return snapshot;
  }

  private evaluateSeatMysteryObjective(
    match: InternalSoccerMatch,
    modeDef: GameModeDefinition,
    sm: InternalSoccerSeatMatch,
    frm: FormationSpec,
    powerState: MatchPowerState,
    room: InternalRoom | null = null
  ): MysteryFinalObjectiveStatus | null {
    if (modeDef.id !== 'mode-mystery') return null;
    const man = this.evaluateSeatMysterymanObjective(room, match, modeDef, sm, frm, powerState);
    if (!man) return null;
    return {
      id: (sm.mysteryFinalObjectiveId ?? 'HIGHRATE') as MysteryFinalObjectiveId,
      name: man.name ?? 'Hidden Objective',
      requirement: man.requirement ?? 'Collect 3 Hot Teammates to reveal my demands.',
      difficulty: 'Medium',
      revealed: man.revealed,
      current: man.current,
      target: man.target,
      passed: man.qualified,
    };
  }

  private getMyShieldSnapshot(
    match: InternalSoccerMatch,
    modeDef: GameModeDefinition,
    sm: InternalSoccerSeatMatch,
    isEnded: boolean
  ): MysteryShieldSnapshot | null {
    if (modeDef.id !== 'mode-mystery') return null;
    let shieldedSlotKey: string | null = null;
    if (sm.shieldedAthleteId) {
      for (const [k, c] of Object.entries(sm.pitchSlots)) {
        if (c && c.athleteId === sm.shieldedAthleteId) {
          shieldedSlotKey = k;
          break;
        }
      }
    }
    const hasEligibleTeammate =
      Boolean(sm.hotPlayerRevealed && match.specialCard) &&
      Object.values(sm.pitchSlots).some(
        (c) => c && !isLegendCard(c) && isSpecialPlayerTeammate(c, match.specialCard)
      );
    const used = Boolean(sm.shieldUsed);
    const active = Boolean(shieldedSlotKey && sm.shieldedAthleteId);
    return {
      used,
      active,
      shieldedSlotKey: active ? shieldedSlotKey : null,
      shieldedAthleteId: active ? sm.shieldedAthleteId ?? null : null,
      canActivate:
        !isEnded &&
        !used &&
        Boolean(sm.hotPlayerRevealed) &&
        hasEligibleTeammate &&
        !match.powerFlip?.activeEvent &&
        !match.snatch?.pending &&
        !match.mysteryHotPlayerOffer,
    };
  }

  private getHotTradeMatchingCandidates(
    room: InternalRoom,
    match: InternalSoccerMatch,
    position: Position
  ): PlayerCard[] {
    if (!match.specialCard) return [];
    const blockedIds = new Set<string>([match.specialCard.athleteId]);
    const blockedNames = new Set<string>([match.specialCard.name.trim().toLowerCase()]);
    for (const s of room.seats) {
      const sMatch = match.seatMatches[s.seatIndex];
      if (!sMatch) continue;
      for (const c of Object.values(sMatch.pitchSlots)) {
        if (c) {
          blockedIds.add(c.athleteId);
          blockedNames.add(c.name.trim().toLowerCase());
        }
      }
      if (sMatch.drawnCard) {
        blockedIds.add(sMatch.drawnCard.athleteId);
        blockedNames.add(sMatch.drawnCard.name.trim().toLowerCase());
      }
    }
    for (const c of this.getDraftTakenCards(match)) {
      blockedIds.add(c.athleteId);
      blockedNames.add(c.name.trim().toLowerCase());
    }
    for (const id of match.retiredDraftAthleteIds ?? []) blockedIds.add(id);
    const fromDeck = match.decks[position].filter(
      (c) =>
        !isLegendCard(c) &&
        isSpecialPlayerTeammate(c, match.specialCard) &&
        !blockedIds.has(c.athleteId) &&
        !blockedNames.has(c.name.trim().toLowerCase())
    );
    if (fromDeck.length > 0) return fromDeck;
    // Fallback to unblocked non-Legend Hot Teammates in the active league catalog so HotTrade stays guaranteed.
    return getLeagueCatalog(match.league, false).filter(
      (c) =>
        c.position === position &&
        !isLegendCard(c) &&
        isSpecialPlayerTeammate(c, match.specialCard) &&
        !blockedIds.has(c.athleteId) &&
        !blockedNames.has(c.name.trim().toLowerCase())
    );
  }

  private getMyHotTradeSnapshot(
    room: InternalRoom,
    match: InternalSoccerMatch,
    modeDef: GameModeDefinition,
    seatIndex: number,
    sm: InternalSoccerSeatMatch,
    isEnded: boolean
  ): SoccerMatchSnapshot['myHotTrade'] {
    if (modeDef.id !== 'mode-mystery') return null;
    const used = Boolean((match.hotTradeUsedBySeats ?? []).includes(seatIndex));
    const busy =
      Boolean(match.powerFlip?.activeEvent) ||
      Boolean(match.snatch?.pending) ||
      Boolean(match.mysteryHotPlayerOffer);
    const eligibleLegendSlots = Object.entries(sm.pitchSlots)
      .filter((entry): entry is [string, PlayerCard] => Boolean(entry[1] && isLegendCard(entry[1])))
      .map(([slotKey, card]) => ({
        slotKey,
        athleteId: card.athleteId,
        name: card.name,
        position: card.position,
        hasMatchingTeammate:
          Boolean(sm.hotPlayerRevealed && match.specialCard) &&
          this.getHotTradeMatchingCandidates(room, match, card.position).length > 0,
      }));
    const canTrigger =
      !isEnded &&
      !used &&
      !busy &&
      Boolean(sm.hotPlayerRevealed && match.specialCard) &&
      eligibleLegendSlots.some((s) => s.hasMatchingTeammate);
    return {
      used,
      canTrigger,
      eligibleLegendSlots,
      lastResult: match.hotTradeLastResultBySeat?.[seatIndex] ?? null,
    };
  }

  private handleMysteryHotTrade(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string,
    legendSlotKey: string
  ): string | null {
    if (room.status !== 'PLAYING') return 'Match is not active.';
    const modeDef = getSoccerModeDef(match.ruleIds, match.league);
    if (modeDef.id !== 'mode-mystery') return 'HotTrade is only available in Mystery Mode.';
    if (match.mysteryHotPlayerOffer) return 'Finish picking the Hot Player before using HotTrade.';
    if (match.powerFlip?.activeEvent) return 'Finish the active Power Flip before using HotTrade.';
    if (match.snatch?.pending) return SNATCH_BUSY_MESSAGE;

    const sm = match.seatMatches[seatIndex];
    if (!sm) return 'Invalid manager seat.';
    if (!sm.hotPlayerRevealed || !match.specialCard) {
      return 'Reveal the Hot Player before using HotTrade.';
    }
    if (!match.hotTradeUsedBySeats) match.hotTradeUsedBySeats = [];
    if (match.hotTradeUsedBySeats.includes(seatIndex)) {
      return 'You have already used HotTrade in this match.';
    }
    const legendCard = sm.pitchSlots[legendSlotKey];
    if (!legendCard || !isLegendCard(legendCard)) {
      return 'Select a Legend player in your active XI to sacrifice.';
    }
    if (isSpecialPlayerTeammate(legendCard, match.specialCard)) {
      return 'The sacrificed Legend cannot already be a Hot Teammate.';
    }
    const candidates = this.getHotTradeMatchingCandidates(room, match, legendCard.position);
    if (candidates.length === 0) {
      return `No eligible ${legendCard.position} Hot Teammate is available for HotTrade.`;
    }
    const received = candidates[crypto.randomInt(candidates.length)];
    // Remove from deck if drawn from match.decks
    match.decks[legendCard.position] = match.decks[legendCard.position].filter(
      (c) => c.athleteId !== received.athleteId
    );
    // Permanently sacrifice the Legend player (never returned to open discard)
    const hotTradeClearedShield = this.recordMysteryReplacement(sm, legendCard);
    sm.pitchSlots[legendSlotKey] = received;
    sm.questHotTrades = (sm.questHotTrades ?? 0) + 1;
    match.hotTradeUsedBySeats.push(seatIndex);
    if (!match.hotTradeLastResultBySeat) match.hotTradeLastResultBySeat = {};
    match.hotTradeLastResultBySeat[seatIndex] = {
      sacrificedName: legendCard.name,
      receivedName: received.name,
      position: legendCard.position,
      timestamp: Date.now(),
    };
    if (hotTradeClearedShield) {
      match.logs.unshift(`🛡️ ${actorName} gave away ${legendCard.name} — their Shield is gone.`);
    }
    match.logs.unshift(
      `${actorName} sacrificed Legend ${legendCard.name} via HotTrade for Hot Teammate ${received.name}!`
    );
    match.logs = match.logs.slice(0, 14);
    this.emitQuestEvent(
      match,
      'LEGEND_SACRIFICED',
      'LEGEND SACRIFICED',
      `${actorName} exchanged ${legendCard.name} for Hot Teammate ${received.name}.`
    );
    const frm = resolveFormation(sm.formationId);
    this.evaluateSeatQuestObjective(match, modeDef, sm, frm, this.ensureSeatPowerState(sm));
    this.checkQuestFinalResponseTrigger(room, match, seatIndex, actorName);
    return null;
  }

  private checkAndHandleHotPlayerReveal(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string,
    frm: ReturnType<typeof resolveFormation>,
    sm: InternalSoccerSeatMatch,
    options?: { advanceTurn?: boolean }
  ): boolean {
    if (resolveSoccerModeId(match.ruleIds[0]) === 'mode-auction') return false;
    if (sm.hotPlayerRevealed) return false;
    const modeDef = getSoccerModeDef(match.ruleIds, match.league);
    const exactGold = countExactGoldCards(sm.pitchSlots);
    const metrics = evaluateSquadMetrics(sm.pitchSlots, frm, null);
    if (modeDef.id === 'mode-mystery') {
      if (exactGold < QUEST_EXACT_GOLD_TO_REVEAL) return false;
    } else if (metrics.goldOrHigherCount < 5) {
      return false;
    }

    const shouldAdvanceTurn = options?.advanceTurn !== false;

    // Quest Mode: FIRST player to reach 5 Gold or higher picks the common Hot Player from 3 clued Mystery cards!
    if (modeDef.id === 'mode-mystery' && !match.specialCard) {
      if (match.mysteryHotPlayerOffer) {
        return false;
      }
      if (shouldAdvanceTurn) {
        sm.drawnCard = null;
        sm.pickedFromDiscardId = null;
      }
      return this.offerMysteryHotPlayerPick(room, match, seatIndex, actorName, shouldAdvanceTurn);
    }

    sm.hotPlayerRevealed = true;
    sm.hotPlayerRevealedTurn = match.turnNumber;
    sm.hotPlayerRevealedAt = Date.now();
    if (shouldAdvanceTurn) {
      sm.drawnCard = null;
      sm.pickedFromDiscardId = null;
    }

    this.evaluateSeatMysteryObjective(match, modeDef, sm, frm, this.ensureSeatPowerState(sm), room);

    this.recordSoccerTelemetry(room, match, seatIndex, 'HOT_PLAYER_REVEALED', {
      goldOrHigherCount: metrics.goldOrHigherCount,
      hotPlayerId: match.specialCard?.athleteId ?? null,
    });
    match.logs.unshift(
      shouldAdvanceTurn
        ? `${actorName} reached ${metrics.goldOrHigherCount}/5 Gold+ & revealed their Hot Player! Turn passed.`
        : `${actorName} reached ${metrics.goldOrHigherCount}/5 Gold+ & revealed their Hot Player!`
    );
    match.logs = match.logs.slice(0, 14);
    if (this.checkAutoVictoryAfterSoccerAction(room, match, seatIndex, actorName)) {
      return true;
    }
    if (shouldAdvanceTurn) {
      this.advanceSoccerTurn(room, match);
    }
    return true;
  }

  // ============================================================================
  // HOT RUSH ENGINE — STRICTLY MYSTERY MODE ONLY (ONCE PER PLAYER PER MATCH)
  // ============================================================================

  private ensureHotRushTimers(room: InternalRoom) {
    // Hot Rush has been removed from soccer Mystery Mode.
    this.clearHotRushTimers(room);
    if (room.match?.kind === 'soccer' && room.match.hotRush) {
      room.match.hotRush = undefined;
    }
  }

  private autoSkipDisconnectedSeatInHotRush(room: InternalRoom, seatIndex: number) {
    if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
    const active = room.match.hotRush?.activeEvent;
    if (!active || active.triggeredBySeat !== seatIndex || active.status !== 'DEALT') return;
    active.status = 'RETURNED';
    this.closeHotRushSoon(room, active);
  }

  private getAvailableHotRushTeammates(
    room: InternalRoom,
    match: InternalSoccerMatch
  ): Array<{ pos: Position; card: PlayerCard }> {
    if (!match.specialCard) return [];

    // Collect every athlete already fielded, drawn, or the Hot Player itself to guarantee zero duplicates
    const blockedIds = new Set<string>([match.specialCard.athleteId]);
    const blockedNames = new Set<string>([match.specialCard.name.trim().toLowerCase()]);
    for (const s of room.seats) {
      const seatSm = match.seatMatches[s.seatIndex];
      if (!seatSm) continue;
      for (const c of Object.values(seatSm.pitchSlots)) {
        if (c) {
          blockedIds.add(c.athleteId);
          blockedNames.add(c.name.trim().toLowerCase());
        }
      }
      if (seatSm.drawnCard) {
        blockedIds.add(seatSm.drawnCard.athleteId);
        blockedNames.add(seatSm.drawnCard.name.trim().toLowerCase());
      }
    }

    // Pull available Hot Player teammates directly from the existing shared common player deck (no separate deck!)
    const eligibleRefs: Array<{ pos: Position; card: PlayerCard }> = [];
    const seenCandidateIds = new Set<string>();
    const seenCandidateNames = new Set<string>();
    for (const pos of POSITIONS) {
      for (const c of match.decks[pos]) {
        const normName = c.name.trim().toLowerCase();
        if (
          blockedIds.has(c.athleteId) ||
          blockedNames.has(normName) ||
          seenCandidateIds.has(c.athleteId) ||
          seenCandidateNames.has(normName)
        ) {
          continue;
        }
        if (isSpecialPlayerTeammate(c, match.specialCard)) {
          seenCandidateIds.add(c.athleteId);
          seenCandidateNames.add(normName);
          eligibleRefs.push({ pos, card: c });
        }
      }
    }
    return eligibleRefs;
  }

  private startHotRushEvent(
    room: InternalRoom,
    match: InternalSoccerMatch,
    triggeredBySeat: number,
    triggeredByName: string
  ): string | null {
    if (room.status !== 'PLAYING') return 'Match is not active.';
    if (getSoccerModeDef(match.ruleIds, match.league).id !== 'mode-mystery') {
      return 'Hot Rush is only available in Mystery Mode.';
    }
    if (!match.hotRush) {
      match.hotRush = {
        eventNumber: 0,
        usedBySeats: [],
        activeEvent: null,
      };
    }
    const hr = match.hotRush;
    const sm = match.seatMatches[triggeredBySeat];
    if (!sm || !sm.hotPlayerRevealed) {
      return 'Reveal the Hot Player first to unlock Hot Rush.';
    }
    if (hr.activeEvent) {
      return 'A Hot Rush is already in progress.';
    }
    if (match.powerFlip?.activeEvent) {
      return 'Finish the active Power Flip event first.';
    }
    if (match.snatch?.pending) return SNATCH_BUSY_MESSAGE;
    if (hr.usedBySeats.includes(triggeredBySeat)) {
      return 'You have already used your Hot Rush in this match.';
    }
    if (!match.specialCard) {
      return 'Hot Rush is unavailable for this match.';
    }

    const eligibleRefs = this.getAvailableHotRushTeammates(room, match).filter(({ card }) =>
      hasPlaceForPlayer(sm.pitchSlots, card)
    );
    if (eligibleRefs.length === 0) {
      return 'No eligible Hot Player teammates remain in the shared deck.';
    }
    const { pos, card } = eligibleRefs[Math.floor(Math.random() * eligibleRefs.length)];

    // Consume this participant's once-per-game Hot Rush
    hr.usedBySeats.push(triggeredBySeat);

    // Take the dealt teammate out of the shared deck
    match.decks[pos] = match.decks[pos].filter((c) => c.athleteId !== card.athleteId);

    // Pause any pending normal-turn bot timer while Hot Rush is active
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = null;
    }

    const now = Date.now();
    const nextEventNum = hr.eventNumber + 1;
    const eventId = `hr-${room.matchNumber}-${nextEventNum}-${crypto.randomBytes(3).toString('hex')}`;

    hr.eventNumber = nextEventNum;
    hr.activeEvent = {
      eventId,
      eventNumber: nextEventNum,
      triggeredBySeat,
      triggeredByName,
      startedAt: now,
      card,
      status: 'DEALT',
    };

    this.recordSoccerTelemetry(room, match, triggeredBySeat, 'HOT_RUSH_START', {
      eventId,
      eventNumber: nextEventNum,
      triggeredBySeat,
      athleteId: card.athleteId,
      position: card.position,
    });
    match.logs.unshift(`🔥 ${triggeredByName} used Hot Rush and got a Hot Player teammate.`);
    match.logs = match.logs.slice(0, 14);

    if (room.seats.find((s) => s.seatIndex === triggeredBySeat)?.isBot) {
      this.scheduleHotRushBot(room, eventId);
    }
    return null;
  }

  /** A rival manager puts its dealt teammate in the squad after a short pause. */
  private scheduleHotRushBot(room: InternalRoom, eventId: string) {
    if (room.hotRushBotTimer) clearTimeout(room.hotRushBotTimer);
    room.hotRushBotTimer = setTimeout(() => {
      room.hotRushBotTimer = null;
      if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
      const active = room.match.hotRush?.activeEvent;
      if (!active || active.eventId !== eventId || active.status !== 'DEALT') return;
      const botSeat = room.seats.find((s) => s.seatIndex === active.triggeredBySeat);
      if (!botSeat) return;

      // Bot evaluates whether to slot the revealed teammate into its weakest matching-position slot
      const botSm = room.match.seatMatches[botSeat.seatIndex];
      const matchingSlots = Object.entries(botSm.pitchSlots).filter(
        ([slotKey, current]) =>
          extractSlotPositionFromKey(slotKey) === active.card.position &&
          fitsOverseasLimit(Object.values(botSm.pitchSlots), current, active.card)
      );
      let bestSlotKey: string | null = null;
      let lowestScore = Infinity;
      for (const [slotKey, existing] of matchingSlots) {
        if (!existing) {
          bestSlotKey = slotKey;
          lowestScore = -1;
          break;
        }
        const isExistingTeammate =
          room.match.specialCard ? isSpecialPlayerTeammate(existing, room.match.specialCard) : false;
        const weight = (existing.points ?? 1) + (isExistingTeammate ? 25 : 0);
        if (weight < lowestScore) {
          lowestScore = weight;
          bestSlotKey = slotKey;
        }
      }

      const displaced = bestSlotKey ? botSm.pitchSlots[bestSlotKey] : null;
      const displacedIsTeammate =
        displaced && room.match.specialCard
          ? isSpecialPlayerTeammate(displaced, room.match.specialCard)
          : false;

      if (bestSlotKey && (!displacedIsTeammate || (active.card.points ?? 1) > (displaced?.points ?? 0))) {
        this.handleHotRushAction(room, room.match, botSeat.seatIndex, botSeat.displayName, {
          type: 'HOT_RUSH_ASSIGN_SLOT',
          eventId,
          slotKey: bestSlotKey,
        });
      } else {
        this.handleHotRushAction(room, room.match, botSeat.seatIndex, botSeat.displayName, {
          type: 'HOT_RUSH_REJECT_CARD',
          eventId,
        });
      }

      if (room.status === 'PLAYING') this.schedulePersistRooms();
      this.onRoomChanged(room.code);
    }, HOT_RUSH_BOT_MS);
  }

  private returnUnsignedHotRushCardToDeck(match: InternalSoccerMatch, event: InternalHotRushEvent) {
    if (event.status === 'SIGNED') return;
    const deck = match.decks[event.card.position];
    if (deck.some((c) => c.athleteId === event.card.athleteId)) return;
    match.decks[event.card.position] = shuffle([...deck, event.card]);
  }

  /** Ends the event. A manager who just signed a teammate sees the result for a moment first. */
  private closeHotRushSoon(room: InternalRoom, event: InternalHotRushEvent) {
    if (room.hotRushCloseTimer) return;
    const isBot = room.seats.find((s) => s.seatIndex === event.triggeredBySeat)?.isBot;
    room.hotRushCloseTimer = setTimeout(
      () => {
        room.hotRushCloseTimer = null;
        if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
        if (room.match.hotRush?.activeEvent?.eventId !== event.eventId) return;
        this.finishHotRushEvent(room, room.match);
      },
      event.status === 'SIGNED' && !isBot ? HOT_RUSH_RESULT_MS : 0
    );
  }

  private finishHotRushEvent(
    room: InternalRoom,
    match: InternalSoccerMatch
  ) {
    const hr = match.hotRush;
    if (!hr || !hr.activeEvent) return;
    const endedEvent = hr.activeEvent;

    this.clearHotRushTimers(room);
    this.returnUnsignedHotRushCardToDeck(match, endedEvent);

    hr.activeEvent = null;
    match.turnStartedAt = Date.now();

    this.recordSoccerTelemetry(room, match, match.activeSeatIndex, 'HOT_RUSH_END', {
      eventId: endedEvent.eventId,
      eventNumber: endedEvent.eventNumber,
      signed: endedEvent.status === 'SIGNED',
    });
    if (room.status === 'PLAYING') {
      this.schedulePersistRooms();
      this.onRoomChanged(room.code);
      this.scheduleBotIfNeeded(room);
      this.scheduleTurnTimerIfNeeded(room);
    }
  }

  private handleHotRushAction(
    _room: InternalRoom,
    _match: InternalSoccerMatch,
    _seatIndex: number,
    _actorName: string,
    _msg: Extract<
      ClientWsMessage,
      | { type: 'HOT_RUSH_TRIGGER' }
      | { type: 'HOT_RUSH_ASSIGN_SLOT' }
      | { type: 'HOT_RUSH_REJECT_CARD' }
    >
  ): string | null {
    return 'Hot Rush has been removed from Mystery Mode.';
  }

  // ============================================================================
  // POWER FLIP ENGINE — STRICTLY MYSTERY MODE ONLY (ONCE PER PLAYER PER MATCH)
  // ============================================================================

  private ensurePowerFlipTimers(room: InternalRoom) {
    if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') {
      this.clearPowerFlipTimers(room);
      return;
    }
    const modeDef = getSoccerModeDef(room.match.ruleIds, room.match.league);
    if (modeDef.id !== 'mode-mystery') {
      this.clearPowerFlipTimers(room);
      return;
    }
    const match = room.match;
    if (!match.powerFlip) {
      match.powerFlip = {
        eventNumber: 0,
        usedBySeats: [],
        activeEvent: null,
      };
    }

    const active = match.powerFlip.activeEvent;
    if (!active) return;
    if (active.status !== 'DEALT') {
      this.closePowerFlipSoon(room, active);
    } else if (
      !room.powerFlipBotTimer &&
      room.seats.find((s) => s.seatIndex === active.triggeredBySeat)?.isBot
    ) {
      this.schedulePowerFlipBot(room, active.eventId);
    }
  }

  private autoSkipDisconnectedSeatInPowerFlip(room: InternalRoom, seatIndex: number) {
    if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
    const active = room.match.powerFlip?.activeEvent;
    if (!active || active.triggeredBySeat !== seatIndex || active.status !== 'DEALT') return;
    active.status = 'RETURNED';
    this.closePowerFlipSoon(room, active);
  }

  private getEligiblePowerFlipIds(
    room: InternalRoom,
    match: InternalSoccerMatch,
    modeDef: GameModeDefinition,
    seatIndex: number,
    sm: InternalSoccerSeatMatch,
    frm: FormationSpec,
    powerState: MatchPowerState,
    unavailablePool?: MatchUnavailablePool | null
  ): PowerCardId[] {
    if (modeDef.id !== 'mode-mystery' || !sm.hotPlayerRevealed) return [];
    const pool = unavailablePool ?? this.buildSoccerUnavailablePool(room, match, seatIndex, true);
    const metrics = evaluateSquadMetrics(sm.pitchSlots, frm, match.specialCard);
    const evals = evaluateAllPowerCards(
      modeDef,
      match.league,
      metrics,
      powerState,
      null,
      pool,
      match.specialCard
    );
    const flipped = new Set<PowerCardId>(powerState.flippedPowerIds ?? []);
    const out: PowerCardId[] = [];
    for (const id of modeDef.allowedPowerCards) {
      if (flipped.has(id)) continue;
      const ev = evals[id];
      if (ev && (ev.status === 'ACTIVE' || ev.status === 'READY')) {
        out.push(id);
      }
    }
    return out;
  }

  private startPowerFlipEvent(
    room: InternalRoom,
    match: InternalSoccerMatch,
    triggeredBySeat: number,
    triggeredByName: string,
    powerId: PowerCardId
  ): string | null {
    if (room.status !== 'PLAYING') return 'Match is not active.';
    const modeDef = getSoccerModeDef(match.ruleIds, match.league);
    if (modeDef.id !== 'mode-mystery') {
      return 'Power Flip is only available in Mystery Mode.';
    }
    if (!match.powerFlip) {
      match.powerFlip = {
        eventNumber: 0,
        usedBySeats: [],
        activeEvent: null,
      };
    }
    const pf = match.powerFlip;
    const sm = match.seatMatches[triggeredBySeat];
    if (!sm || !sm.hotPlayerRevealed) {
      return 'Reveal the Hot Player first to unlock Power Flip.';
    }
    if (match.mysteryHotPlayerOffer) {
      return 'Finish picking the Hot Player first.';
    }
    if (pf.activeEvent) {
      return 'A Power Flip is already in progress.';
    }
    if (match.snatch?.pending) return SNATCH_BUSY_MESSAGE;
    if (pf.usedBySeats.includes(triggeredBySeat)) {
      return 'You have already used your Power Flip in this match.';
    }
    if (!match.specialCard) {
      return 'Power Flip is unavailable for this match.';
    }

    const frm = resolveFormation(sm.formationId);
    const powerState = this.ensureSeatPowerState(sm);
    const eligiblePowerIds = this.getEligiblePowerFlipIds(
      room,
      match,
      modeDef,
      triggeredBySeat,
      sm,
      frm,
      powerState
    );
    if (!eligiblePowerIds.includes(powerId)) {
      return 'Select an active bonus or ready trade power card to convert.';
    }

    const eligibleRefs = this.getAvailableHotRushTeammates(room, match).filter(({ card }) =>
      hasPlaceForPlayer(sm.pitchSlots, card)
    );
    if (eligibleRefs.length === 0) {
      return 'No eligible Hot Player teammates remain in the shared deck.';
    }
    const { pos, card } = eligibleRefs[Math.floor(Math.random() * eligibleRefs.length)];

    // Permanently sacrifice the chosen power card & consume Power Flip
    pf.usedBySeats.push(triggeredBySeat);
    if (!powerState.flippedPowerIds) powerState.flippedPowerIds = [];
    if (!powerState.flippedPowerIds.includes(powerId)) {
      powerState.flippedPowerIds.push(powerId);
    }
    const rescore = scoreSinglePlayerSquad({
      pitchSlots: sm.pitchSlots,
      formation: frm,
      mode: modeDef,
      league: match.league,
      specialCard: match.specialCard,
      powerState,
      isCaller: false,
      hotPlayerUnlocked: sm.hotPlayerRevealed,
    });
    sm.powerBonusPts = rescore.directBonusPoints;
    this.evaluateSeatMysteryObjective(match, modeDef, sm, frm, powerState);

    // Take the dealt teammate out of the shared deck
    match.decks[pos] = match.decks[pos].filter((c) => c.athleteId !== card.athleteId);

    // Pause any pending normal-turn bot timer while Power Flip is active
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = null;
    }

    const now = Date.now();
    const nextEventNum = pf.eventNumber + 1;
    const eventId = `pf-${room.matchNumber}-${nextEventNum}-${crypto.randomBytes(3).toString('hex')}`;

    pf.eventNumber = nextEventNum;
    pf.activeEvent = {
      eventId,
      eventNumber: nextEventNum,
      triggeredBySeat,
      triggeredByName,
      flippedPowerId: powerId,
      startedAt: now,
      card,
      status: 'DEALT',
    };

    const powerTitle = POWER_CARD_BY_ID[powerId]?.title ?? powerId;
    this.recordSoccerTelemetry(room, match, triggeredBySeat, 'POWER_FLIP_START', {
      eventId,
      eventNumber: nextEventNum,
      triggeredBySeat,
      flippedPowerId: powerId,
      athleteId: card.athleteId,
      position: card.position,
    });
    match.logs.unshift(
      `🔄 ${triggeredByName} used Power Flip (${powerTitle}) and drew a Hot Player teammate!`
    );
    match.logs = match.logs.slice(0, 14);

    if (room.seats.find((s) => s.seatIndex === triggeredBySeat)?.isBot) {
      this.schedulePowerFlipBot(room, eventId);
    }
    return null;
  }

  private schedulePowerFlipBot(room: InternalRoom, eventId: string) {
    if (room.powerFlipBotTimer) clearTimeout(room.powerFlipBotTimer);
    room.powerFlipBotTimer = setTimeout(() => {
      room.powerFlipBotTimer = null;
      if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
      const active = room.match.powerFlip?.activeEvent;
      if (!active || active.eventId !== eventId || active.status !== 'DEALT') return;
      const botSeat = room.seats.find((s) => s.seatIndex === active.triggeredBySeat);
      if (!botSeat) return;

      const botSm = room.match.seatMatches[botSeat.seatIndex];
      const matchingSlots = Object.entries(botSm.pitchSlots).filter(
        ([slotKey, current]) =>
          extractSlotPositionFromKey(slotKey) === active.card.position &&
          fitsOverseasLimit(Object.values(botSm.pitchSlots), current, active.card)
      );
      let bestSlotKey: string | null = null;
      let lowestScore = Infinity;
      for (const [slotKey, existing] of matchingSlots) {
        if (!existing) {
          bestSlotKey = slotKey;
          lowestScore = -1;
          break;
        }
        const isExistingTeammate =
          room.match.specialCard ? isSpecialPlayerTeammate(existing, room.match.specialCard) : false;
        const weight = (existing.points ?? 1) + (isExistingTeammate ? 25 : 0);
        if (weight < lowestScore) {
          lowestScore = weight;
          bestSlotKey = slotKey;
        }
      }

      const displaced = bestSlotKey ? botSm.pitchSlots[bestSlotKey] : null;
      const displacedIsTeammate =
        displaced && room.match.specialCard
          ? isSpecialPlayerTeammate(displaced, room.match.specialCard)
          : false;

      if (bestSlotKey && (!displacedIsTeammate || (active.card.points ?? 1) > (displaced?.points ?? 0))) {
        this.handlePowerFlipAction(room, room.match, botSeat.seatIndex, botSeat.displayName, {
          type: 'MYSTERY_POWER_FLIP_ASSIGN_SLOT',
          eventId,
          slotKey: bestSlotKey,
        });
      } else {
        this.handlePowerFlipAction(room, room.match, botSeat.seatIndex, botSeat.displayName, {
          type: 'MYSTERY_POWER_FLIP_REJECT',
          eventId,
        });
      }

      if (room.status === 'PLAYING') this.schedulePersistRooms();
      this.onRoomChanged(room.code);
    }, HOT_RUSH_BOT_MS);
  }

  private returnUnsignedPowerFlipCardToDeck(
    match: InternalSoccerMatch,
    event: InternalPowerFlipEvent
  ) {
    if (event.status === 'SIGNED') return;
    const deck = match.decks[event.card.position];
    if (deck.some((c) => c.athleteId === event.card.athleteId)) return;
    match.decks[event.card.position] = shuffle([...deck, event.card]);
  }

  private closePowerFlipSoon(room: InternalRoom, event: InternalPowerFlipEvent) {
    if (room.powerFlipCloseTimer) return;
    const isBot = room.seats.find((s) => s.seatIndex === event.triggeredBySeat)?.isBot;
    room.powerFlipCloseTimer = setTimeout(
      () => {
        room.powerFlipCloseTimer = null;
        if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
        if (room.match.powerFlip?.activeEvent?.eventId !== event.eventId) return;
        this.finishPowerFlipEvent(room, room.match);
      },
      event.status === 'SIGNED' && !isBot ? HOT_RUSH_RESULT_MS : 0
    );
  }

  private finishPowerFlipEvent(room: InternalRoom, match: InternalSoccerMatch) {
    const pf = match.powerFlip;
    if (!pf || !pf.activeEvent) return;
    const endedEvent = pf.activeEvent;

    this.clearPowerFlipTimers(room);
    this.returnUnsignedPowerFlipCardToDeck(match, endedEvent);

    pf.activeEvent = null;
    match.turnStartedAt = Date.now();

    this.recordSoccerTelemetry(room, match, match.activeSeatIndex, 'POWER_FLIP_END', {
      eventId: endedEvent.eventId,
      eventNumber: endedEvent.eventNumber,
      flippedPowerId: endedEvent.flippedPowerId,
      signed: endedEvent.status === 'SIGNED',
    });
    if (room.status === 'PLAYING') {
      this.schedulePersistRooms();
      this.onRoomChanged(room.code);
      this.scheduleBotIfNeeded(room);
      this.scheduleTurnTimerIfNeeded(room);
    }
  }

  private handlePowerFlipAction(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string,
    msg: Extract<
      ClientWsMessage,
      | { type: 'MYSTERY_POWER_FLIP_TRIGGER' }
      | { type: 'MYSTERY_POWER_FLIP_ASSIGN_SLOT' }
      | { type: 'MYSTERY_POWER_FLIP_REJECT' }
    >
  ): string | null {
    const modeDef = getSoccerModeDef(match.ruleIds, match.league);
    if (modeDef.id !== 'mode-mystery') {
      return 'Power Flip is only available in Mystery Mode.';
    }

    if (msg.type === 'MYSTERY_POWER_FLIP_TRIGGER') {
      return this.startPowerFlipEvent(room, match, seatIndex, actorName, msg.powerId);
    }

    const pf = match.powerFlip;
    const active = pf?.activeEvent;
    if (!pf || !active || active.eventId !== msg.eventId) {
      return 'No active Power Flip event.';
    }

    const sm = match.seatMatches[seatIndex];
    if (!sm) return 'Invalid player seat.';
    if (active.triggeredBySeat !== seatIndex || active.status !== 'DEALT') {
      return 'You have no Power Flip card to place.';
    }

    if (msg.type === 'MYSTERY_POWER_FLIP_REJECT') {
      active.status = 'RETURNED';
      this.recordSoccerTelemetry(room, match, seatIndex, 'POWER_FLIP_SKIP', {
        eventId: active.eventId,
        flippedPowerId: active.flippedPowerId,
        returnedAthleteId: active.card.athleteId,
      });
      this.closePowerFlipSoon(room, active);
      return null;
    }

    if (msg.type === 'MYSTERY_POWER_FLIP_ASSIGN_SLOT') {
      const { card } = active;
      if (!(msg.slotKey in sm.pitchSlots)) return 'Invalid squad slot.';
      const slotPos = extractSlotPositionFromKey(msg.slotKey);
      if (slotPos !== card.position) {
        return `${card.name} (${card.position}) can only replace a ${card.position} slot.`;
      }
      const dupOwn = Object.entries(sm.pitchSlots).some(
        ([k, c]) =>
          k !== msg.slotKey &&
          c &&
          (c.athleteId === card.athleteId ||
            c.name.trim().toLowerCase() === card.name.trim().toLowerCase())
      );
      if (dupOwn) return `${card.name} is already in your squad.`;

      const displaced = sm.pitchSlots[msg.slotKey];
      if (!fitsOverseasLimit(Object.values(sm.pitchSlots), displaced, card)) {
        return OVERSEAS_LIMIT_MESSAGE;
      }
      const flipClearedShield = this.recordMysteryReplacement(sm, displaced);
      sm.pitchSlots[msg.slotKey] = card;
      if (displaced) {
        match.discardPile.push(displaced);
      }
      active.status = 'SIGNED';

      this.recordSoccerTelemetry(room, match, seatIndex, 'POWER_FLIP_SIGN', {
        eventId: active.eventId,
        flippedPowerId: active.flippedPowerId,
        slotKey: msg.slotKey,
        incomingId: card.athleteId,
        displacedId: displaced?.athleteId ?? null,
      });
      sm.questFlipcards = (sm.questFlipcards ?? 0) + 1;
      if (flipClearedShield && displaced) {
        match.logs.unshift(`🛡️ ${actorName} gave away ${displaced.name} — their Shield is gone.`);
      }
      match.logs.unshift(
        `🔄 ${actorName} sacrificed a power card via Flipcard for Hot Teammate ${card.name} (${card.position})!`
      );
      match.logs = match.logs.slice(0, 14);
      this.emitQuestEvent(
        match,
        'POWER_CARD_SACRIFICED',
        'POWER CARD SACRIFICED',
        `${actorName} flipped a power card for Hot Teammate ${card.name}.`
      );

      const frm = resolveFormation(sm.formationId);
      const pfModeDef = getSoccerModeDef(match.ruleIds, match.league);
      this.checkAndHandleHotPlayerReveal(room, match, seatIndex, actorName, frm, sm, {
        advanceTurn: false,
      });
      this.evaluateSeatQuestObjective(match, pfModeDef, sm, frm, this.ensureSeatPowerState(sm));
      if (room.status !== 'PLAYING') {
        return null;
      }
      this.checkQuestFinalResponseTrigger(room, match, seatIndex, actorName);
      if (this.checkAutoVictoryAfterSoccerAction(room, match, seatIndex, actorName)) {
        return null;
      }

      this.closePowerFlipSoon(room, active);
      return null;
    }

    return 'Unsupported Power Flip action.';
  }

  private ensureMysterySnatchState(match: InternalSoccerMatch): InternalSnatchState {
    if (!match.snatch) {
      match.snatch = {
        usedBySeats: [],
        pending: null,
        snatchedAthleteIds: [],
        lastResultBySeat: {},
        latestResult: null,
      };
    }
    return match.snatch;
  }

  private handleMysteryShieldSet(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string,
    slotKey: string
  ): string | null {
    if (room.status !== 'PLAYING') return 'Match is not active.';
    const modeDef = getSoccerModeDef(match.ruleIds, match.league);
    if (modeDef.id !== 'mode-mystery') {
      return 'Shield is only available in Mystery Mode.';
    }
    if (match.mysteryHotPlayerOffer) {
      return 'Finish picking the Hot Player before setting your Shield.';
    }
    if (match.powerFlip?.activeEvent) {
      return 'Finish the active Power Flip event before setting your Shield.';
    }
    if (match.snatch?.pending) return SNATCH_BUSY_MESSAGE;
    const sm = match.seatMatches[seatIndex];
    if (!sm) return 'Invalid manager seat.';
    if (!sm.hotPlayerRevealed || !match.specialCard) {
      return 'Reveal your Hot Player before activating your Shield.';
    }
    if (sm.shieldUsed) {
      return 'You have already used your Shield in this match.';
    }
    const card = sm.pitchSlots[slotKey];
    if (!card || isLegendCard(card) || !isSpecialPlayerTeammate(card, match.specialCard)) {
      return 'Select one of your non-Legend Hot Teammates to shield.';
    }
    sm.shieldUsed = true;
    sm.shieldedAthleteId = card.athleteId;
    match.logs.unshift(`🛡️ ${actorName} shielded ${card.name} (lost if traded or swapped away).`);
    match.logs = match.logs.slice(0, 14);
    this.emitQuestEvent(
      match,
      'PLAYER_SHIELDED',
      'PLAYER SHIELDED',
      `${actorName} shielded a Hot Teammate against Snatch.`
    );
    return null;
  }

  private resolveShieldBlock(
    room: InternalRoom,
    match: InternalSoccerMatch,
    snatch: InternalSnatchState,
    attemptId: string,
    seatIndex: number,
    actorName: string,
    targetSeatIndex: number,
    targetSeatName: string,
    targetSm: InternalSoccerSeatMatch,
    targetCard: PlayerCard
  ): null {
    snatch.pending = null;
    this.clearSnatchTimer(room);
    // Quest Mode: Shield lasts for the entire match — NEVER clear targetSm.shieldedAthleteId here!

    const blockedResult: SnatchResultSnapshot = {
      attemptId,
      initiatorSeatIndex: seatIndex,
      initiatorName: actorName,
      targetSeatIndex,
      targetName: targetSeatName,
      success: false,
      blockedByShield: true,
      timestamp: Date.now(),
      snatchedCard: targetCard,
      givenCard: null,
    };
    snatch.lastResultBySeat[seatIndex] = blockedResult;
    snatch.latestResult = blockedResult;

    this.recordSoccerTelemetry(room, match, seatIndex, 'SNATCH_FAILED', {
      attemptId,
      targetSeatIndex,
      blockedByShield: true,
    });
    match.logs.unshift(
      `🛡️ ${targetSeatName}'s Shield blocked ${actorName}'s Snatch!`
    );
    match.logs = match.logs.slice(0, 14);
    return null;
  }

  private handleMysterySnatchAttempt(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string,
    targetSeatIndex: number
  ): string | null {
    if (room.status !== 'PLAYING') return 'Match is not active.';
    const modeDef = getSoccerModeDef(match.ruleIds, match.league);
    if (modeDef.id !== 'mode-mystery') {
      return 'Snatch is only available in Mystery Mode.';
    }
    if (match.mysteryHotPlayerOffer) {
      return 'Finish picking the Hot Player before using Snatch.';
    }
    if (match.powerFlip?.activeEvent) {
      return 'Finish the active Power Flip event before using Snatch.';
    }
    if (match.snatch?.pending) return SNATCH_BUSY_MESSAGE;

    const initiatorSm = match.seatMatches[seatIndex];
    if (!initiatorSm) return 'Invalid manager seat.';
    if (!initiatorSm.hotPlayerRevealed || !match.specialCard) {
      return 'Reveal your Hot Player before attempting Snatch.';
    }

    const snatch = this.ensureMysterySnatchState(match);
    if (snatch.usedBySeats.includes(seatIndex)) {
      return 'You have already used your Snatch attempt in this match.';
    }

    if (
      typeof targetSeatIndex !== 'number' ||
      !Number.isInteger(targetSeatIndex) ||
      targetSeatIndex === seatIndex
    ) {
      return 'Select a valid opponent to target with Snatch.';
    }

    const targetSeat = room.seats.find((s) => s.seatIndex === targetSeatIndex);
    const targetSm = match.seatMatches[targetSeatIndex];
    if (!targetSeat || !targetSm) {
      return 'Selected opponent is not in this match.';
    }

    const initiatorFrm = resolveFormation(initiatorSm.formationId);
    const initiatorPowerState = this.ensureSeatPowerState(initiatorSm);
    const activeBonusIds = getActiveSnatchBonusPowerIds(
      modeDef,
      match.league,
      initiatorSm.pitchSlots,
      initiatorFrm,
      match.specialCard,
      initiatorPowerState
    );

    const attemptId = `snatch-${room.matchNumber}-${seatIndex}-${crypto.randomBytes(3).toString('hex')}`;
    const now = Date.now();
    // Quest Mode: strictly one Snatch per match ("u miss u miss") — consume immediately once a valid opponent is targeted
    snatch.usedBySeats.push(seatIndex);

    // Exclude both previously snatched cards AND Shielded players so Snatch only takes unprotected Hot Teammates
    const snatchedOnlyIds = new Set(snatch.snatchedAthleteIds);
    const protectedIds = new Set(snatch.snatchedAthleteIds);
    if (targetSm.shieldedAthleteId) {
      protectedIds.add(targetSm.shieldedAthleteId);
    }

    const eligibleCandidates = findEligibleSnatchCandidates({
      initiatorPitchSlots: initiatorSm.pitchSlots,
      targetPitchSlots: targetSm.pitchSlots,
      specialCard: match.specialCard,
      snatchedAthleteIds: protectedIds,
    });

    if (eligibleCandidates.length === 0) {
      // If the only compatible Hot Teammate on the target is Shielded, resolve as blocked (Shield stays on that player; Snatch is consumed)
      const shieldedCandidate = targetSm.shieldedAthleteId
        ? findEligibleSnatchCandidates({
            initiatorPitchSlots: initiatorSm.pitchSlots,
            targetPitchSlots: targetSm.pitchSlots,
            specialCard: match.specialCard,
            snatchedAthleteIds: snatchedOnlyIds,
          }).find((c) => c.targetCard.athleteId === targetSm.shieldedAthleteId) ?? null
        : null;
      if (shieldedCandidate) {
        return this.resolveShieldBlock(
          room,
          match,
          snatch,
          attemptId,
          seatIndex,
          actorName,
          targetSeatIndex,
          targetSeat.displayName,
          targetSm,
          shieldedCandidate.targetCard
        );
      }

      // Miss: Snatch is already consumed — no retries
      const missResult: SnatchResultSnapshot = {
        attemptId,
        initiatorSeatIndex: seatIndex,
        initiatorName: actorName,
        targetSeatIndex,
        targetName: targetSeat.displayName,
        success: false,
        blockedByShield: false,
        timestamp: now,
        snatchedCard: null,
        givenCard: null,
      };
      snatch.lastResultBySeat[seatIndex] = missResult;
      snatch.latestResult = missResult;

      this.recordSoccerTelemetry(room, match, seatIndex, 'SNATCH_FAILED', {
        attemptId,
        targetSeatIndex,
        blockedByShield: false,
      });
      match.logs.unshift(`✖️ ${actorName}'s Snatch on ${targetSeat.displayName} missed!`);
      match.logs = match.logs.slice(0, 14);
      this.emitQuestEvent(
        match,
        'SNATCH',
        'SNATCH MISSED',
        `${actorName}'s Snatch on ${targetSeat.displayName} missed — no retries.`
      );
      return null;
    }

    // Multiple eligible Hot Teammates: let the snatcher choose which player to target (shield remains hidden!)
    if (eligibleCandidates.length >= 2) {
      snatch.pending = {
        attemptId,
        seatIndex,
        targetSeatIndex,
        phase: 'PICK_TARGET',
        targetSlotKey: '',
        targetSlotKeys: eligibleCandidates.map((c) => c.targetSlotKey),
        slotKeys: [],
        deadlineAt: now + SNATCH_CHOICE_MS,
      };
      if (room.seats.find((s) => s.seatIndex === seatIndex)?.isBot) {
        const picked = eligibleCandidates[crypto.randomInt(eligibleCandidates.length)];
        return this.handleMysterySnatchPickTarget(
          room,
          match,
          seatIndex,
          actorName,
          attemptId,
          picked.targetSlotKey
        );
      }
      this.scheduleSnatchTimeout(room);
      return null;
    }

    // Single eligible Hot Teammate: check shield immediately
    const chosen = eligibleCandidates[0];
    if (targetSm.shieldedAthleteId && targetSm.shieldedAthleteId === chosen.targetCard.athleteId) {
      return this.resolveShieldBlock(
        room,
        match,
        snatch,
        attemptId,
        seatIndex,
        actorName,
        targetSeatIndex,
        targetSeat.displayName,
        targetSm,
        chosen.targetCard
      );
    }

    snatch.pending = {
      attemptId,
      seatIndex,
      targetSeatIndex,
      phase: 'CHOOSE_SWAP',
      targetSlotKey: chosen.targetSlotKey,
      slotKeys: chosen.swaps.map((swap) => swap.initiatorSlotKey),
      deadlineAt: now + SNATCH_CHOICE_MS,
    };

    // Bots give their smartest card at once; a person chooses who leaves
    if (room.seats.find((s) => s.seatIndex === seatIndex)?.isBot) {
      return this.handleMysterySnatchConfirm(
        room,
        match,
        seatIndex,
        actorName,
        attemptId,
        snatch.pending.slotKeys[0]
      );
    }
    this.scheduleSnatchTimeout(room);
    return null;
  }

  private handleMysterySnatchPickTarget(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string,
    attemptId: string,
    targetSlotKey: string
  ): string | null {
    const snatch = this.ensureMysterySnatchState(match);
    const pending = snatch.pending;
    if (
      !pending ||
      pending.seatIndex !== seatIndex ||
      pending.attemptId !== attemptId ||
      pending.phase !== 'PICK_TARGET'
    ) {
      return 'No Snatch target choice is pending.';
    }
    if (!pending.targetSlotKeys?.includes(targetSlotKey)) {
      return 'Choose one of the eligible Hot Teammates.';
    }
    const initiatorSm = match.seatMatches[seatIndex];
    const targetSm = match.seatMatches[pending.targetSeatIndex];
    const targetSeat = room.seats.find((s) => s.seatIndex === pending.targetSeatIndex);
    if (!initiatorSm || !targetSm || !targetSeat) return 'Selected opponent is not in this match.';

    const candidate = findEligibleSnatchCandidates({
      initiatorPitchSlots: initiatorSm.pitchSlots,
      targetPitchSlots: targetSm.pitchSlots,
      specialCard: match.specialCard,
      snatchedAthleteIds: new Set(snatch.snatchedAthleteIds),
    }).find((c) => c.targetSlotKey === targetSlotKey);
    if (!candidate) {
      return 'Selected Hot Teammate is no longer eligible.';
    }

    if (targetSm.shieldedAthleteId && targetSm.shieldedAthleteId === candidate.targetCard.athleteId) {
      return this.resolveShieldBlock(
        room,
        match,
        snatch,
        attemptId,
        seatIndex,
        actorName,
        pending.targetSeatIndex,
        targetSeat.displayName,
        targetSm,
        candidate.targetCard
      );
    }

    pending.phase = 'CHOOSE_SWAP';
    pending.targetSlotKey = targetSlotKey;
    pending.targetSlotKeys = undefined;
    pending.slotKeys = candidate.swaps.map((s) => s.initiatorSlotKey);
    pending.deadlineAt = Date.now() + SNATCH_CHOICE_MS;

    if (room.seats.find((s) => s.seatIndex === seatIndex)?.isBot) {
      return this.handleMysterySnatchConfirm(
        room,
        match,
        seatIndex,
        actorName,
        attemptId,
        pending.slotKeys[0]
      );
    }
    this.scheduleSnatchTimeout(room);
    return null;
  }

  private clearSnatchTimer(room: InternalRoom) {
    if (!room.snatchTimer) return;
    clearTimeout(room.snatchTimer);
    room.snatchTimer = null;
  }

  /** Makes the smartest swap for a manager who runs out of time, so the match never waits forever. */
  private scheduleSnatchTimeout(room: InternalRoom) {
    this.clearSnatchTimer(room);
    if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
    const match = room.match;
    const pending = match.snatch?.pending;
    if (!pending) return;

    room.snatchTimer = setTimeout(
      () => {
        room.snatchTimer = null;
        if (room.status !== 'PLAYING' || room.match !== match) return;
        const cur = match.snatch?.pending;
        if (!cur || cur.attemptId !== pending.attemptId) return;
        const seat = room.seats.find((s) => s.seatIndex === cur.seatIndex);
        const actorName = seat?.displayName ?? 'Manager';
        let err: string | null = null;
        if (cur.phase === 'PICK_TARGET') {
          const fallbackTarget = cur.targetSlotKeys?.[0];
          if (fallbackTarget) {
            err = this.handleMysterySnatchPickTarget(
              room,
              match,
              cur.seatIndex,
              actorName,
              cur.attemptId,
              fallbackTarget
            );
            // If not blocked and still pending swap choice, finish swap immediately on timeout
            const afterPick = match.snatch?.pending;
            if (!err && afterPick && afterPick.attemptId === cur.attemptId && afterPick.phase === 'CHOOSE_SWAP') {
              err = this.handleMysterySnatchConfirm(
                room,
                match,
                afterPick.seatIndex,
                actorName,
                afterPick.attemptId,
                afterPick.slotKeys[0]
              );
            }
          } else if (match.snatch) {
            match.snatch.pending = null;
          }
        } else {
          err = this.handleMysterySnatchConfirm(
            room,
            match,
            cur.seatIndex,
            actorName,
            cur.attemptId,
            cur.slotKeys[0]
          );
        }
        if (err && match.snatch) match.snatch.pending = null;
        if (room.status === 'PLAYING') this.schedulePersistRooms();
        this.onRoomChanged(room.code);
        this.scheduleBotIfNeeded(room);
        this.scheduleTurnTimerIfNeeded(room);
      },
      Math.max(0, pending.deadlineAt - Date.now())
    );
  }

  /** Second half of a Snatch: the manager gives the chosen same-position player and takes the snatched one. */
  private handleMysterySnatchConfirm(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string,
    attemptId: string,
    slotKey: string
  ): string | null {
    const modeDef = getSoccerModeDef(match.ruleIds, match.league);
    const snatch = this.ensureMysterySnatchState(match);
    const pending = snatch.pending;
    if (
      !pending ||
      pending.seatIndex !== seatIndex ||
      pending.attemptId !== attemptId ||
      pending.phase === 'PICK_TARGET'
    ) {
      return 'No Snatch is waiting for your choice.';
    }
    const { targetSeatIndex } = pending;
    const initiatorSm = match.seatMatches[seatIndex];
    const targetSm = match.seatMatches[targetSeatIndex];
    const targetSeat = room.seats.find((s) => s.seatIndex === targetSeatIndex);
    if (!initiatorSm || !targetSm || !targetSeat) return 'Selected opponent is not in this match.';

    // No squad can change while a Snatch is pending, so this finds the same exchanges again
    const candidate = findEligibleSnatchCandidates({
      initiatorPitchSlots: initiatorSm.pitchSlots,
      targetPitchSlots: targetSm.pitchSlots,
      specialCard: match.specialCard,
      snatchedAthleteIds: new Set(snatch.snatchedAthleteIds),
    }).find((c) => c.targetSlotKey === pending.targetSlotKey);
    const swap = candidate?.swaps.find((s) => s.initiatorSlotKey === slotKey);
    if (!candidate || !swap) {
      return 'Choose a player in the same position with an equal or higher tier.';
    }
    const { targetCard } = candidate;
    const { givenCard } = swap;
    snatch.pending = null;
    this.clearSnatchTimer(room);

    // Track replacements for Fresh Blood objective and clear shield if outgoing card held it
    const initiatorClearedShield = this.recordMysteryReplacement(initiatorSm, givenCard);
    const targetClearedShield = this.recordMysteryReplacement(targetSm, targetCard);
    if (initiatorClearedShield) {
      match.logs.unshift(`🛡️ ${actorName} gave away ${givenCard.name} — their Shield is gone.`);
    }
    if (targetClearedShield) {
      match.logs.unshift(`🛡️ ${targetSeat.displayName} lost ${targetCard.name} — their Shield is gone.`);
    }

    // Exchange both players at once. Formations stay as they are and power cards are not consumed.
    initiatorSm.pitchSlots = swap.nextInitiatorPitchSlots;
    targetSm.pitchSlots = swap.nextTargetPitchSlots;
    const initiatorFrm = resolveFormation(initiatorSm.formationId);
    const targetFrm = resolveFormation(targetSm.formationId);
    const initiatorPowerState = this.ensureSeatPowerState(initiatorSm);

    // Prevent this player from ever being snatched again in this match
    if (!snatch.snatchedAthleteIds.includes(targetCard.athleteId)) {
      snatch.snatchedAthleteIds.push(targetCard.athleteId);
    }

    // Recalculate squad points, chemistry, power card conditions, and Mystery final objectives for BOTH squads
    const initObj = this.evaluateSeatMysteryObjective(match, modeDef, initiatorSm, initiatorFrm, initiatorPowerState);
    const updatedInitiatorScore = scoreSinglePlayerSquad({
      pitchSlots: initiatorSm.pitchSlots,
      formation: initiatorFrm,
      mode: modeDef,
      league: match.league,
      specialCard: match.specialCard,
      powerState: initiatorPowerState,
      isCaller: false,
      hotPlayerUnlocked: initiatorSm.hotPlayerRevealed,
      mysteryFinalObjectivePassed: initObj?.passed,
    });
    initiatorSm.powerBonusPts = updatedInitiatorScore.directBonusPoints;

    const targetPowerState = this.ensureSeatPowerState(targetSm);
    const targetObj = this.evaluateSeatMysteryObjective(match, modeDef, targetSm, targetFrm, targetPowerState);
    const updatedTargetScore = scoreSinglePlayerSquad({
      pitchSlots: targetSm.pitchSlots,
      formation: targetFrm,
      mode: modeDef,
      league: match.league,
      specialCard: match.specialCard,
      powerState: targetPowerState,
      isCaller: false,
      hotPlayerUnlocked: targetSm.hotPlayerRevealed,
      mysteryFinalObjectivePassed: targetObj?.passed,
    });
    targetSm.powerBonusPts = updatedTargetScore.directBonusPoints;

    const successResult: SnatchResultSnapshot = {
      attemptId,
      initiatorSeatIndex: seatIndex,
      initiatorName: actorName,
      targetSeatIndex,
      targetName: targetSeat.displayName,
      success: true,
      timestamp: Date.now(),
      snatchedCard: targetCard,
      givenCard,
    };
    snatch.lastResultBySeat[seatIndex] = successResult;
    snatch.latestResult = successResult;

    this.recordSoccerTelemetry(room, match, seatIndex, 'SNATCH_SUCCESS', {
      attemptId,
      targetSeatIndex,
      snatchedAthleteId: targetCard.athleteId,
      givenAthleteId: givenCard.athleteId,
      initiatorFormation: initiatorFrm.code,
      targetFormation: targetFrm.code,
    });
    initiatorSm.questSnatches = (initiatorSm.questSnatches ?? 0) + 1;
    const prevTargetTm = targetCard
      ? Object.values(targetSm.pitchSlots).filter(
          (c) => c && isSpecialPlayerTeammate(c, match.specialCard)
        ).length + 1
      : 0;
    const curTargetTm = Object.values(targetSm.pitchSlots).filter(
      (c) => c && isSpecialPlayerTeammate(c, match.specialCard)
    ).length;

    match.logs.unshift(
      `🎯 SNATCH! ${actorName} stole ${targetCard.name} from ${targetSeat.displayName}!`
    );
    match.logs = match.logs.slice(0, 14);
    this.emitQuestEvent(
      match,
      'SNATCH',
      'SNATCH!',
      `${actorName} stole ${targetSeat.displayName}'s Hot Teammate (${prevTargetTm} → ${curTargetTm} TM).`
    );
    this.evaluateSeatQuestObjective(match, modeDef, targetSm, targetFrm, targetPowerState);
    this.checkQuestFinalResponseTrigger(room, match, seatIndex, actorName);

    // If the target opponent received a Gold+ card that reaches 5+ Gold+, reveal their Hot Player without advancing turns
    if (!targetSm.hotPlayerRevealed) {
      this.checkAndHandleHotPlayerReveal(
        room,
        match,
        targetSeatIndex,
        targetSeat.displayName,
        targetFrm,
        targetSm,
        { advanceTurn: false }
      );
    }

    if (room.status === 'PLAYING') {
      if (!this.checkAutoVictoryAfterSoccerAction(room, match, seatIndex, actorName)) {
        this.checkAutoVictoryAfterSoccerAction(
          room,
          match,
          targetSeatIndex,
          targetSeat.displayName
        );
      }
    }
    return null;
  }

  private scheduleTurnTimerIfNeeded(room: InternalRoom) {
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }
    if (room.status !== 'PLAYING' || !room.match) return;
    if (room.match.kind === 'nba10' || room.match.kind === 'nfl11') {
      this.scheduleSquadTimer(room, room.match);
      return;
    }
    if (room.match.kind !== 'soccer') return;

    // Trivia Mode: a strict server clock that runs before the first turn and while a question can be answered
    const trv = room.match.triviaData;
    if (trv) {
      if (!this.isTriviaClockRunning(trv)) return;
      const expectedPhase = trv.turnPhase;
      const expectedTurn = room.match.turnNumber;
      const expectedSeat = room.match.activeSeatIndex;
      const delayMs = Math.max(50, trv.turnExpiresAt - Date.now());
      room.turnTimer = setTimeout(() => {
        room.turnTimer = null;
        if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
        const curTrv = room.match.triviaData;
        if (
          !curTrv ||
          curTrv.turnPhase !== expectedPhase ||
          room.match.turnNumber !== expectedTurn ||
          room.match.activeSeatIndex !== expectedSeat
        ) {
          return;
        }
        this.handleTriviaTurnTimeout(room, room.match);
        if (room.status === 'PLAYING') this.schedulePersistRooms();
        this.onRoomChanged(room.code);
        this.scheduleBotIfNeeded(room);
        this.scheduleTurnTimerIfNeeded(room);
      }, delayMs);
      return;
    }

    if (this.isQuestMatch(room.match)) {
      this.scheduleAbsentQuestManager(room, room.match);
      return;
    }

    const auc = room.match.auctionData;
    const lot = auc?.activeLot;
    if (auc && lot && (lot.phase === 'HIJACK_ANNOUNCE' || lot.phase === 'HIJACK_REVEAL') && lot.hijackReveal) {
      const expectedLotId = lot.lotId;
      const expectedStage = lot.hijackReveal.stage;
      const delayMs = Math.max(50, lot.hijackReveal.stageEndsAt - Date.now());
      room.turnTimer = setTimeout(() => {
        room.turnTimer = null;
        if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
        const curAuc = room.match.auctionData;
        const curLot = curAuc?.activeLot;
        if (!curAuc || !curLot || curLot.lotId !== expectedLotId || !curLot.hijackReveal) return;
        if (curLot.hijackReveal.stage !== expectedStage) return;
        if (expectedStage === 'ANNOUNCING') {
          this.revealHijackAndApplyTransfer(room, room.match, curAuc, curLot);
        } else {
          this.finishHijackReveal(room, room.match, curAuc, curLot);
        }
        if (room.status === 'PLAYING') this.schedulePersistRooms();
        this.onRoomChanged(room.code);
        this.scheduleBotIfNeeded(room);
        this.scheduleTurnTimerIfNeeded(room);
      }, delayMs);
      return;
    }
    if (auc && this.scheduleAbsentAuctionManager(room, room.match, auc)) return;
    if (!auc || !lot || lot.phase !== 'BIDDING' || lot.activeBidderSeatIndex === null) {
      // Standard & Mystery Mode turn timers remain disabled.
      return;
    }

    const expectedLotId = lot.lotId;
    const expectedBidder = lot.activeBidderSeatIndex;
    const delayMs = Math.max(50, lot.bidTurnExpiresAt - Date.now());

    room.turnTimer = setTimeout(() => {
      room.turnTimer = null;
      if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
      const curAuc = room.match.auctionData;
      const curLot = curAuc?.activeLot;
      if (
        !curAuc ||
        !curLot ||
        curLot.phase !== 'BIDDING' ||
        curLot.lotId !== expectedLotId ||
        curLot.activeBidderSeatIndex !== expectedBidder
      ) {
        return;
      }
      const timedOutName =
        room.seats.find((s) => s.seatIndex === expectedBidder)?.displayName ?? 'Manager';
      if (!curLot.passedSeatIndices.includes(expectedBidder)) {
        curLot.passedSeatIndices.push(expectedBidder);
      }
      this.recordSoccerTelemetry(room, room.match, expectedBidder, 'AUCTION_BID_TIMEOUT', {
        lotId: curLot.lotId,
        athleteId: curLot.player.athleteId,
      });
      room.match.logs.unshift(
        `⏱ ${timedOutName}'s ${curLot.bidTurnDurationSec}s clock expired — auto-passed on ${curLot.player.name}.`
      );
      room.match.logs = room.match.logs.slice(0, 14);
      this.resolveActiveAuctionLotIfReady(room, room.match, expectedBidder);
      if (room.status === 'PLAYING') this.schedulePersistRooms();
      this.onRoomChanged(room.code);
      this.scheduleBotIfNeeded(room);
      this.scheduleTurnTimerIfNeeded(room);
    }, delayMs);
  }

  private isQuestMatch(match: InternalRoom['match']): boolean {
    return match?.kind === 'soccer' && resolveSoccerModeId(match.ruleIds[0]) === 'mode-mystery';
  }

  /** Ensures a Quest match always has an active Mystery Draft round (unless picking the Hot Player). */
  private repairQuestTurn(room: InternalRoom, match: InternalSoccerMatch): boolean {
    if (match.mysteryHotPlayerOffer) return false;
    if (match.mysteryDraft) return false;
    this.initMysteryDraftReady(room, match, 0);
    return true;
  }

  /** When Quest waits for someone who left while others still play, auto-complete their draft or Hot Player pick. */
  private scheduleAbsentQuestManager(room: InternalRoom, match: InternalSoccerMatch) {
    // A Power Flip or a Snatch ends by itself
    if (match.powerFlip?.activeEvent || match.snatch?.pending) return;
    const people = room.seats.filter((s) => !s.isBot);
    if (!people.some((s) => s.connected)) return;

    const draft = match.mysteryDraft;
    let seatIndex: number | null = match.mysteryHotPlayerOffer?.seatIndex ?? null;
    if (seatIndex === null && draft) {
      const absentInDraft = people.find((s) => {
        if (s.connected) return false;
        if (draft.phase === 'PICKING') {
          return (draft.pickedCountBySeat[s.seatIndex] ?? 0) < draft.maxPicks;
        }
        if (draft.phase === 'RESOLVING') {
          return (draft.handsBySeat[s.seatIndex]?.length ?? 0) > 0;
        }
        return false;
      });
      seatIndex = absentInDraft?.seatIndex ?? null;
    }
    if (seatIndex === null) return;
    const absent = people.find((s) => s.seatIndex === seatIndex && !s.connected);
    if (!absent) return;
    absent.disconnectedAt ??= Date.now();
    const skipAt = Math.max(
      absent.disconnectedAt + SQUAD_ABSENT_MANAGER_SEC * 1000,
      Date.now() + SKIP_ABSENT_MANAGER_MS
    );
    room.turnTimer = setTimeout(() => {
      room.turnTimer = null;
      if (room.status !== 'PLAYING' || room.match !== match || absent.connected) return;
      const offer = match.mysteryHotPlayerOffer;
      if (offer?.seatIndex === absent.seatIndex) {
        this.handleMysteryPickHotPlayer(
          room,
          match,
          absent.seatIndex,
          absent.displayName,
          offer.offerId,
          crypto.randomInt(offer.cards.length)
        );
      } else if (match.mysteryDraft?.phase === 'PICKING') {
        const cur = match.mysteryDraft;
        while ((cur.pickedCountBySeat[absent.seatIndex] ?? 0) < cur.maxPicks) {
          const open = cur.board.find((s) => s.claimedBySeatIndex === null);
          if (!open) break;
          this.handleMysteryDraftPickCard(
            room,
            match,
            absent.seatIndex,
            absent.displayName,
            cur.draftId,
            open.slotIndex
          );
        }
      } else if (match.mysteryDraft?.phase === 'RESOLVING') {
        const cur = match.mysteryDraft;
        const sm = match.seatMatches[absent.seatIndex];
        while ((cur.handsBySeat[absent.seatIndex]?.length ?? 0) > 0) {
          const card = cur.handsBySeat[absent.seatIndex][0];
          const { slotKey, gain } = this.findBestDraftSwapSlot(match, sm, card);
          if (slotKey && gain > 0) {
            const err = this.handleMysteryDraftPlaceCard(
              room,
              match,
              absent.seatIndex,
              absent.displayName,
              cur.draftId,
              card.athleteId,
              slotKey
            );
            if (err) {
              this.handleMysteryDraftDiscardCard(
                room,
                match,
                absent.seatIndex,
                absent.displayName,
                cur.draftId,
                card.athleteId
              );
            }
          } else {
            this.handleMysteryDraftDiscardCard(
              room,
              match,
              absent.seatIndex,
              absent.displayName,
              cur.draftId,
              card.athleteId
            );
          }
          if (match.mysteryHotPlayerOffer) break;
        }
      }
      if ((room as InternalRoom).status === 'PLAYING') this.schedulePersistRooms();
      this.onRoomChanged(room.code);
      this.scheduleBotIfNeeded(room);
      this.scheduleTurnTimerIfNeeded(room);
    }, Math.max(50, skipAt - Date.now()));
  }

  /** When the auction waits for someone who left while others still play, their squad locks after a while. */
  private scheduleAbsentAuctionManager(
    room: InternalRoom,
    match: InternalSoccerMatch,
    auc: InternalAuctionMatchData
  ): boolean {
    const lot = auc.activeLot;
    // The bid clock already passes for someone who is away; hijack reveal runs on its own timer
    if (
      lot?.phase === 'BIDDING' ||
      lot?.phase === 'HIJACK_ANNOUNCE' ||
      lot?.phase === 'HIJACK_REVEAL'
    ) {
      return false;
    }
    const seatIndex = lot ? lot.winnerSeatIndex : auc.nominatorSeatIndex;
    const people = room.seats.filter((s) => !s.isBot);
    const absent = people.find((s) => s.seatIndex === seatIndex && !s.connected);
    if (!absent || !people.some((s) => s.connected)) return false;
    absent.disconnectedAt ??= Date.now();
    const lockAt = absent.disconnectedAt + SQUAD_ABSENT_MANAGER_SEC * 1000;
    room.turnTimer = setTimeout(() => {
      room.turnTimer = null;
      if (room.status !== 'PLAYING' || room.match !== match || absent.connected) return;
      const won = auc.activeLot;
      if (won?.phase === 'ASSIGN_SLOT' && won.winnerSeatIndex === absent.seatIndex) {
        const slots = match.seatMatches[absent.seatIndex].pitchSlots;
        const points = (key: string) => (slots[key] ? getSinglePlayerCardBasePoints(slots[key]) : -1);
        const place = Object.keys(slots)
          .filter(
            (key) =>
              extractSlotPositionFromKey(key) === won.player.position &&
              fitsOverseasLimit(Object.values(slots), slots[key], won.player)
          )
          .sort((a, b) => points(a) - points(b))[0];
        if (place) this.completeWonAuctionSlotAssignment(room, match, absent.seatIndex, place);
      } else if (!auc.lockedSeats.includes(absent.seatIndex)) {
        this.lockAuctionSquad(room, match, absent.seatIndex, 'left, so their squad is locked.');
      }
      if ((room as InternalRoom).status === 'PLAYING') this.schedulePersistRooms();
      this.onRoomChanged(room.code);
      this.scheduleBotIfNeeded(room);
      this.scheduleTurnTimerIfNeeded(room);
    }, Math.max(50, lockAt - Date.now()));
    return true;
  }

  private ensureSeatPowerState(sm: InternalSoccerSeatMatch): MatchPowerState {
    if (!sm.powerState) {
      sm.powerState = createInitialMatchPowerState();
    }
    if (!Array.isArray(sm.powerState.flippedPowerIds)) {
      sm.powerState.flippedPowerIds = [];
    }
    return sm.powerState;
  }

  private buildSoccerUnavailablePool(
    room: InternalRoom,
    match: InternalSoccerMatch,
    excludeSeatIndex: number,
    includeDecksAndDiscard: boolean,
    includeSpecialCard = true
  ): MatchUnavailablePool {
    const cards: Array<PlayerCard | null | undefined> = includeSpecialCard ? [match.specialCard] : [];
    for (const s of room.seats) {
      if (s.seatIndex === excludeSeatIndex) continue;
      const otherSm = match.seatMatches[s.seatIndex];
      if (!otherSm) continue;
      cards.push(...Object.values(otherSm.pitchSlots));
      if (otherSm.drawnCard) cards.push(otherSm.drawnCard);
    }
    if (includeDecksAndDiscard) {
      for (const pos of POSITIONS) {
        for (const c of match.decks[pos]) {
          // Leave un-drawn Legends tradable via Clubside / Countrymen
          // (when claimed via trade, they are immediately removed from match.decks to prevent duplicates).
          if (!isLegendCard(c)) {
            cards.push(c);
          }
        }
      }
      cards.push(...match.discardPile);
      if (match.auctionData) {
        if (match.auctionData.activeLot) {
          cards.push(match.auctionData.activeLot.player);
        }
        for (const d of match.auctionData.discardMarket) {
          cards.push(d.player);
        }
      }
      if (match.powerFlip?.activeEvent) {
        cards.push(match.powerFlip.activeEvent.card);
      }
      if (match.triviaData?.reservedRewardOptions) {
        cards.push(...match.triviaData.reservedRewardOptions);
      }
      for (const seatSm of Object.values(match.seatMatches)) {
        if (seatSm?.transferRouletteSession?.options) {
          cards.push(...seatSm.transferRouletteSession.options);
        }
      }
    }
    const pool = buildUnavailablePool(cards);
    if (match.auctionData) {
      for (const id of match.auctionData.retiredAthleteIds) {
        pool.athleteIds.add(id);
      }
      for (const name of match.auctionData.retiredNames) {
        pool.normalizedNames.add(name);
      }
    }
    return pool;
  }

  private isAuctionCardReservedInRoulette(match: InternalSoccerMatch, card: PlayerCard): boolean {
    const norm = card.name.trim().toLowerCase();
    for (const seatSm of Object.values(match.seatMatches)) {
      const opts = seatSm?.transferRouletteSession?.options;
      if (!opts) continue;
      for (const opt of opts) {
        if (opt.athleteId === card.athleteId || opt.name.trim().toLowerCase() === norm) {
          return true;
        }
      }
    }
    return false;
  }

  private getSeatReservedHijackCoins(
    auc: InternalAuctionMatchData,
    seatIndex: number
  ): number {
    const lot = auc.activeLot;
    if (!lot || !auc.secretHijacks) return 0;
    if (lot.phase !== 'BIDDING' && lot.phase !== 'HIJACK_ANNOUNCE') return 0;
    const entry = (auc.secretHijacks[lot.lotId] ?? []).find((h) => h.seatIndex === seatIndex);
    return entry ? entry.price : 0;
  }

  private isCardOwnedInAuction(
    room: InternalRoom,
    match: InternalSoccerMatch,
    auc: InternalAuctionMatchData,
    athleteId: string
  ): boolean {
    if (athleteId in auc.ownershipByAthleteId) return true;
    for (const s of room.seats) {
      const seatSm = match.seatMatches[s.seatIndex];
      if (!seatSm) continue;
      if (Object.values(seatSm.pitchSlots).some((c) => c?.athleteId === athleteId)) {
        return true;
      }
    }
    return false;
  }

  private getSeatHijackDisabledReason(
    room: InternalRoom,
    match: InternalSoccerMatch,
    auc: InternalAuctionMatchData,
    seatIndex: number
  ): { price: number | null; reason: string | null; pendingEntry: InternalPendingHijack | null } {
    const sm = match.seatMatches[seatIndex];
    const lot = auc.activeLot;
    if (!sm) return { price: null, reason: 'Invalid player seat.', pendingEntry: null };
    const pendingEntry =
      lot && auc.secretHijacks
        ? (auc.secretHijacks[lot.lotId] ?? []).find((h) => h.seatIndex === seatIndex) ?? null
        : null;
    if (sm.hijackUsed) {
      return { price: null, reason: 'You already used your Hijack this match.', pendingEntry };
    }
    if (room.status !== 'PLAYING' || !lot || lot.phase !== 'BIDDING') {
      return { price: null, reason: 'Hijack is only available during live bidding.', pendingEntry };
    }
    if (pendingEntry) {
      return {
        price: pendingEntry.price,
        reason: 'Hijack armed confidentially for this player.',
        pendingEntry,
      };
    }
    if (auc.lockedSeats.includes(seatIndex)) {
      return { price: null, reason: 'Your squad is already locked.', pendingEntry: null };
    }
    if (lot.excludedSeatIndex === seatIndex) {
      return {
        price: null,
        reason: 'You cannot Hijack a player you threw into Open Discard.',
        pendingEntry: null,
      };
    }
    if (!lot.eligibleSeatIndices.includes(seatIndex)) {
      return { price: null, reason: 'You are not eligible for this lot.', pendingEntry: null };
    }
    if (lot.passedSeatIndices.includes(seatIndex)) {
      return { price: null, reason: 'You already passed on this player.', pendingEntry: null };
    }
    if (lot.highestBidderSeat === seatIndex) {
      return { price: null, reason: 'You already hold the highest bid.', pendingEntry: null };
    }
    const price = getPlayerHijackPrice(lot.player, auc.config);
    if (price === null) {
      return { price: null, reason: 'Legends are not eligible for Hijack.', pendingEntry: null };
    }
    if (this.isCardOwnedInAuction(room, match, auc, lot.player.athleteId)) {
      return { price, reason: 'This player is already owned by a manager.', pendingEntry: null };
    }
    if (!hasPlaceForPlayer(sm.pitchSlots, lot.player)) {
      return { price, reason: OVERSEAS_LIMIT_MESSAGE, pendingEntry: null };
    }
    const myCoins = sm.coins ?? 0;
    if (myCoins < price) {
      return {
        price,
        reason: `Insufficient coins (${myCoins}C available, ${price}C required for Hijack).`,
        pendingEntry: null,
      };
    }
    return { price, reason: null, pendingEntry: null };
  }

  private getValidPendingHijacks(
    room: InternalRoom,
    match: InternalSoccerMatch,
    auc: InternalAuctionMatchData,
    lot: AuctionActiveLot
  ): InternalPendingHijack[] {
    const list = auc.secretHijacks?.[lot.lotId];
    if (!list || list.length === 0) return [];
    if (getPlayerHijackPrice(lot.player, auc.config) === null) return [];
    if (this.isCardOwnedInAuction(room, match, auc, lot.player.athleteId)) return [];
    return [...list]
      .sort((a, b) => a.order - b.order)
      .filter((entry) => {
        const hSm = match.seatMatches[entry.seatIndex];
        if (!hSm || hSm.hijackUsed) return false;
        if (auc.lockedSeats.includes(entry.seatIndex)) return false;
        if ((hSm.coins ?? 0) < entry.price) return false;
        return hasPlaceForPlayer(hSm.pitchSlots, lot.player);
      });
  }

  private startHijackAnnouncement(
    room: InternalRoom,
    match: InternalSoccerMatch,
    auc: InternalAuctionMatchData,
    lot: AuctionActiveLot
  ) {
    const now = Date.now();
    lot.phase = 'HIJACK_ANNOUNCE';
    lot.activeBidderSeatIndex = null;
    lot.hijackReveal = {
      stage: 'ANNOUNCING',
      originalWinnerSeat: lot.highestBidderSeat,
      originalWinnerName: lot.highestBidderName,
      originalBid: lot.currentBid,
      hijackerSeat: null,
      hijackerName: null,
      hijackPrice: null,
      displacedPlayerName: null,
      startedAt: now,
      stageEndsAt: now + AUCTION_HIJACK_ANNOUNCE_MS,
    };
    if (lot.highestBidderSeat !== null) {
      match.logs.unshift(
        `SOLD! ${lot.highestBidderName ?? 'Manager'} won ${lot.player.name} for ${lot.currentBid}C!`
      );
    } else {
      match.logs.unshift(`NO BIDS: ${lot.player.name} passed by all managers.`);
    }
    match.logs = match.logs.slice(0, 14);
  }

  private chooseBestHijackSlot(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    player: PlayerCard
  ): string | null {
    const sm = match.seatMatches[seatIndex];
    if (!sm) return null;
    const candidate = chooseAuctionBotSlotForWonCard({
      player,
      botFormation: resolveFormation(sm.formationId),
      botPitchSlots: sm.pitchSlots,
      botPowerState: this.ensureSeatPowerState(sm),
      mode: getSoccerModeDef(match.ruleIds, match.league),
      league: match.league,
      specialCard: match.specialCard,
    });
    if (
      candidate &&
      candidate in sm.pitchSlots &&
      extractSlotPositionFromKey(candidate) === player.position &&
      fitsOverseasLimit(Object.values(sm.pitchSlots), sm.pitchSlots[candidate], player)
    ) {
      return candidate;
    }
    return (
      Object.keys(sm.pitchSlots).find(
        (k) =>
          extractSlotPositionFromKey(k) === player.position &&
          fitsOverseasLimit(Object.values(sm.pitchSlots), sm.pitchSlots[k], player)
      ) ?? null
    );
  }

  private revealHijackAndApplyTransfer(
    room: InternalRoom,
    match: InternalSoccerMatch,
    auc: InternalAuctionMatchData,
    lot: AuctionActiveLot
  ) {
    const valid = this.getValidPendingHijacks(room, match, auc, lot);
    const chosen = valid.find(
      (entry) => this.chooseBestHijackSlot(room, match, entry.seatIndex, lot.player) !== null
    );

    if (!chosen) {
      // Defensive fallback if no pending hijacker can legally complete the transfer
      if (auc.secretHijacks) delete auc.secretHijacks[lot.lotId];
      lot.hijackReveal = null;
      if (lot.highestBidderSeat !== null) {
        const winSm = match.seatMatches[lot.highestBidderSeat];
        const winSeat = room.seats.find((s) => s.seatIndex === lot.highestBidderSeat);
        if (winSm) {
          winSm.coins = Math.max(0, (winSm.coins ?? 0) - lot.currentBid);
          lot.winnerSeatIndex = lot.highestBidderSeat;
          lot.phase = 'ASSIGN_SLOT';
          if (winSeat?.isBot) {
            const botSlot = this.chooseBestHijackSlot(
              room,
              match,
              lot.highestBidderSeat,
              lot.player
            );
            const err = botSlot
              ? this.completeWonAuctionSlotAssignment(
                  room,
                  match,
                  lot.highestBidderSeat,
                  botSlot
                )
              : 'No slot';
            if (err) {
              auc.activeLot = null;
              this.openNextAuctionLot(room, match, true);
            }
          }
          return;
        }
      }
      if (lot.source === 'OPEN_DISCARD') {
        this.addToSharedOpenDiscard(auc, {
          player: lot.player,
          minPrice: getPlayerMinDiscardPrice(lot.player, auc.config),
          discardedBySeat: lot.excludedSeatIndex ?? 0,
          discardedAt: Date.now(),
        });
      } else {
        this.retireAuctionCard(auc, lot.player);
      }
      auc.activeLot = null;
      this.openNextAuctionLot(room, match, true);
      return;
    }

    const hijackerSeat = chosen.seatIndex;
    const hijackerSm = match.seatMatches[hijackerSeat];
    const hijackerName =
      room.seats.find((s) => s.seatIndex === hijackerSeat)?.displayName ?? 'Manager';
    const slotKey = this.chooseBestHijackSlot(room, match, hijackerSeat, lot.player)!;
    const incoming = lot.player;
    const displaced = hijackerSm.pitchSlots[slotKey];

    // Atomic transfer: deduct fixed Hijack price from hijacker only; original highest bidder keeps all coins!
    hijackerSm.coins = Math.max(0, (hijackerSm.coins ?? 0) - chosen.price);
    hijackerSm.hijackUsed = true;
    hijackerSm.pitchSlots[slotKey] = incoming;
    auc.ownershipByAthleteId[incoming.athleteId] = hijackerSeat;

    if (displaced) {
      delete auc.ownershipByAthleteId[displaced.athleteId];
      for (const pos of POSITIONS) {
        auc.auctionDecks[pos] = auc.auctionDecks[pos].filter(
          (c) => c.athleteId !== displaced.athleteId
        );
      }
      if (!isLegendCard(displaced)) {
        if (!auc.pendingDiscardBidQueue) auc.pendingDiscardBidQueue = [];
        auc.pendingDiscardBidQueue.push({
          player: displaced,
          minPrice: getPlayerMinDiscardPrice(displaced, auc.config),
          discardedBySeat: hijackerSeat,
          discardedAt: Date.now(),
        });
      }
    }

    auc.purchaseHistory.unshift({
      id: `hijack-${Date.now()}-${hijackerSeat}`,
      seatIndex: hijackerSeat,
      buyerName: hijackerName,
      source: lot.source === 'OPEN_DISCARD' ? 'DISCARD' : 'MARKET',
      incoming,
      outgoing: displaced ?? null,
      price: chosen.price,
      timestamp: Date.now(),
    });
    auc.purchaseHistory = auc.purchaseHistory.slice(0, 30);

    // Clear all pending hijacks for this lot — runner-up hijackers automatically retain their Hijack & coins!
    if (auc.secretHijacks) delete auc.secretHijacks[lot.lotId];

    const originalWinnerSeat = lot.hijackReveal?.originalWinnerSeat ?? lot.highestBidderSeat;
    const originalWinnerName = lot.hijackReveal?.originalWinnerName ?? lot.highestBidderName;
    const originalBid = lot.hijackReveal?.originalBid ?? lot.currentBid;
    const now = Date.now();

    lot.winnerSeatIndex = hijackerSeat;
    lot.currentBid = chosen.price;
    lot.phase = 'HIJACK_REVEAL';
    lot.hijackReveal = {
      stage: 'REVEALED',
      originalWinnerSeat,
      originalWinnerName,
      originalBid,
      hijackerSeat,
      hijackerName,
      hijackPrice: chosen.price,
      displacedPlayerName: displaced?.name ?? null,
      startedAt: now,
      stageEndsAt: now + AUCTION_HIJACK_REVEAL_MS,
    };

    this.recordSoccerTelemetry(room, match, hijackerSeat, 'AUCTION_HIJACK_REVEALED', {
      lotId: lot.lotId,
      source: lot.source,
      athleteId: incoming.athleteId,
      hijackPrice: chosen.price,
      originalWinnerSeat,
      originalBid,
      remainingCoins: hijackerSm.coins,
    });

    match.logs.unshift(
      `TRANSFER HIJACKED! ${hijackerName} hijacked ${incoming.name} for ${chosen.price}C!`
    );
    match.logs = match.logs.slice(0, 14);
  }

  private finishHijackReveal(
    room: InternalRoom,
    match: InternalSoccerMatch,
    auc: InternalAuctionMatchData,
    lot: AuctionActiveLot
  ) {
    const hijackerSeat = lot.hijackReveal?.hijackerSeat ?? lot.winnerSeatIndex;
    if (auc.secretHijacks) delete auc.secretHijacks[lot.lotId];
    auc.activeLot = null;
    match.turnNumber += 1;
    if (hijackerSeat !== null && hijackerSeat !== undefined) {
      this.lockAuctionSquadIfBroke(room, match, hijackerSeat, false);
    }
    this.openNextAuctionLot(room, match, true);
  }

  private getSeatAvailableCoinsForRoulette(
    auc: InternalAuctionMatchData,
    sm: InternalSoccerSeatMatch,
    seatIndex: number
  ): number {
    const reservedForLeadingBid =
      auc.activeLot &&
      auc.activeLot.phase === 'BIDDING' &&
      auc.activeLot.highestBidderSeat === seatIndex
        ? auc.activeLot.currentBid
        : 0;
    const reservedForHijack = this.getSeatReservedHijackCoins(auc, seatIndex);
    return Math.max(0, (sm.coins ?? 0) - reservedForLeadingBid - reservedForHijack);
  }

  private getAvailableTransferRoulettePool(
    room: InternalRoom,
    match: InternalSoccerMatch,
    auc: InternalAuctionMatchData
  ): PlayerCard[] {
    const blockedIds = new Set<string>(Object.keys(auc.ownershipByAthleteId));
    const blockedNames = new Set<string>(auc.retiredNames);
    for (const id of auc.retiredAthleteIds) blockedIds.add(id);

    if (match.specialCard) {
      blockedIds.add(match.specialCard.athleteId);
      blockedNames.add(match.specialCard.name.trim().toLowerCase());
    }
    if (auc.activeLot) {
      blockedIds.add(auc.activeLot.player.athleteId);
      blockedNames.add(auc.activeLot.player.name.trim().toLowerCase());
    }
    for (const queued of auc.pendingDiscardBidQueue ?? []) {
      blockedIds.add(queued.player.athleteId);
      blockedNames.add(queued.player.name.trim().toLowerCase());
    }
    for (const seat of room.seats) {
      const seatSm = match.seatMatches[seat.seatIndex];
      if (!seatSm) continue;
      for (const c of Object.values(seatSm.pitchSlots)) {
        if (!c) continue;
        blockedIds.add(c.athleteId);
        blockedNames.add(c.name.trim().toLowerCase());
      }
      if (seatSm.transferRouletteSession?.options) {
        for (const opt of seatSm.transferRouletteSession.options) {
          blockedIds.add(opt.athleteId);
          blockedNames.add(opt.name.trim().toLowerCase());
        }
      }
    }

    const eligible: PlayerCard[] = [];
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();

    const consider = (card: PlayerCard) => {
      if (isLegendCard(card)) return;
      const norm = card.name.trim().toLowerCase();
      if (
        blockedIds.has(card.athleteId) ||
        blockedNames.has(norm) ||
        seenIds.has(card.athleteId) ||
        seenNames.has(norm)
      ) {
        return;
      }
      seenIds.add(card.athleteId);
      seenNames.add(norm);
      eligible.push(card);
    };

    for (const pos of POSITIONS) {
      for (const card of auc.auctionDecks[pos]) {
        consider(card);
      }
    }
    for (const listing of auc.discardMarket) {
      consider(listing.player);
    }

    return eligible;
  }

  private returnCardToAuctionAvailablePool(auc: InternalAuctionMatchData, card: PlayerCard) {
    if (isLegendCard(card)) return;
    const norm = card.name.trim().toLowerCase();
    // Ensure not already in discardMarket or auctionDecks
    auc.discardMarket = auc.discardMarket.filter(
      (d) => d.player.athleteId !== card.athleteId && d.player.name.trim().toLowerCase() !== norm
    );
    const deck = auc.auctionDecks[card.position];
    if (
      deck.some(
        (existing) =>
          existing.athleteId === card.athleteId || existing.name.trim().toLowerCase() === norm
      )
    ) {
      return;
    }
    auc.auctionDecks[card.position] = shuffle([...deck, card]);
  }

  private handleAuctionTransferRouletteActivate(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string
  ): string | null {
    const auc = match.auctionData;
    if (!auc) return 'Auction state unavailable.';
    if (auc.lockedSeats.includes(seatIndex)) {
      return 'Your squad is locked.';
    }
    const sm = match.seatMatches[seatIndex];
    if (!sm) return 'Invalid player seat.';
    if (sm.transferRouletteSession) {
      return 'Transfer Roulette is already active for your squad.';
    }
    if (sm.transferRouletteUsed) {
      return 'You have already used your 1 Transfer Roulette for this match.';
    }
    if (
      auc.activeLot &&
      auc.activeLot.phase === 'ASSIGN_SLOT' &&
      auc.activeLot.winnerSeatIndex === seatIndex
    ) {
      return 'Place your won auction player before activating Transfer Roulette.';
    }

    const availableCoins = this.getSeatAvailableCoinsForRoulette(auc, sm, seatIndex);
    if (availableCoins < AUCTION_TRANSFER_ROULETTE_COST) {
      return availableCoins < (sm.coins ?? 0)
        ? `Your coins are committed to your active leading bid — need ${AUCTION_TRANSFER_ROULETTE_COST} free coins for Transfer Roulette.`
        : `You need ${AUCTION_TRANSFER_ROULETTE_COST} coins to activate Transfer Roulette.`;
    }

    const pool = this.getAvailableTransferRoulettePool(room, match, auc).filter((c) =>
      hasPlaceForPlayer(sm.pitchSlots, c)
    );
    if (pool.length < AUCTION_TRANSFER_ROULETTE_OPTIONS) {
      return 'Not enough available players remain in the league pool for Transfer Roulette.';
    }

    // Uniform unbiased partial Fisher-Yates sample using crypto.randomInt (exact equal probability)
    const mutablePool = [...pool];
    for (let i = 0; i < AUCTION_TRANSFER_ROULETTE_OPTIONS; i++) {
      const swapIdx = crypto.randomInt(i, mutablePool.length);
      const tmp = mutablePool[i];
      mutablePool[i] = mutablePool[swapIdx];
      mutablePool[swapIdx] = tmp;
    }
    const pickedOptions = mutablePool.slice(0, AUCTION_TRANSFER_ROULETTE_OPTIONS);
    // The squad can still change before the pick, so one option must fit whatever happens
    const homePlayer = mutablePool.slice(AUCTION_TRANSFER_ROULETTE_OPTIONS).find((c) => !isOverseasPlayer(c));
    if (homePlayer && pickedOptions.every(isOverseasPlayer)) {
      pickedOptions[crypto.randomInt(pickedOptions.length)] = homePlayer;
    }

    // Deduct 200 coins immediately and mark once-per-match allowance consumed
    sm.coins = Math.max(0, (sm.coins ?? 0) - AUCTION_TRANSFER_ROULETTE_COST);
    sm.transferRouletteUsed = true;

    // Reserve all three selected cards immediately by removing them from active pools
    const pickedIds = new Set(pickedOptions.map((c) => c.athleteId));
    const pickedNames = new Set(pickedOptions.map((c) => c.name.trim().toLowerCase()));
    for (const pos of POSITIONS) {
      auc.auctionDecks[pos] = auc.auctionDecks[pos].filter(
        (c) => !pickedIds.has(c.athleteId) && !pickedNames.has(c.name.trim().toLowerCase())
      );
    }
    auc.discardMarket = auc.discardMarket.filter(
      (d) => !pickedIds.has(d.player.athleteId) && !pickedNames.has(d.player.name.trim().toLowerCase())
    );

    const sessionId = `tr-${room.matchNumber}-${seatIndex}-${crypto.randomBytes(4).toString('hex')}`;
    sm.transferRouletteSession = {
      sessionId,
      startedAt: Date.now(),
      options: pickedOptions,
    };

    this.recordSoccerTelemetry(room, match, seatIndex, 'AUCTION_TRANSFER_ROULETTE_ACTIVATE', {
      sessionId,
      cost: AUCTION_TRANSFER_ROULETTE_COST,
      optionIds: pickedOptions.map((c) => c.athleteId),
      poolSize: pool.length,
    });
    match.logs.unshift(
      `${actorName} activated Transfer Roulette (${AUCTION_TRANSFER_ROULETTE_COST}C) — picking 1 of 3 mystery signings!`
    );
    match.logs = match.logs.slice(0, 14);
    return null;
  }

  private handleAuctionTransferRouletteConfirm(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string,
    msg: Extract<ClientWsMessage, { type: 'AUCTION_TRANSFER_ROULETTE_CONFIRM' }>
  ): string | null {
    const auc = match.auctionData;
    if (!auc) return 'Auction state unavailable.';
    const sm = match.seatMatches[seatIndex];
    if (!sm) return 'Invalid player seat.';
    const session = sm.transferRouletteSession;
    if (!session || session.sessionId !== msg.sessionId) {
      return 'No active Transfer Roulette selection found.';
    }

    const chosenCard = session.options.find((c) => c.athleteId === msg.athleteId);
    if (!chosenCard) {
      return 'Selected player is not one of your Transfer Roulette options.';
    }
    if (
      chosenCard.athleteId in auc.ownershipByAthleteId &&
      auc.ownershipByAthleteId[chosenCard.athleteId] !== seatIndex
    ) {
      return 'That player is already owned by another manager.';
    }

    const applied = applyRouletteReplacement(
      sm.pitchSlots,
      msg.slotKey,
      chosenCard
    );
    if (!applied.ok || !applied.nextPitchSlots || !applied.displacedCard) {
      return applied.error ?? 'Could not complete Transfer Roulette signing.';
    }

    const lot = auc.activeLot;
    if (
      lot &&
      (lot.highestBidderSeat === seatIndex || lot.winnerSeatIndex === seatIndex) &&
      !hasPlaceForPlayer(applied.nextPitchSlots, lot.player)
    ) {
      return `${OVERSEAS_LIMIT_MESSAGE} You need that place for ${lot.player.name}.`;
    }

    const displaced = applied.displacedCard;
    sm.pitchSlots = applied.nextPitchSlots;

    // Transfer ownership of signed player; return displaced player to available pool with 0 coins awarded
    auc.ownershipByAthleteId[chosenCard.athleteId] = seatIndex;
    delete auc.ownershipByAthleteId[displaced.athleteId];
    this.returnCardToAuctionAvailablePool(auc, displaced);

    // Return the two unselected options to the available pool
    for (const opt of session.options) {
      if (opt.athleteId === chosenCard.athleteId) continue;
      this.returnCardToAuctionAvailablePool(auc, opt);
    }

    // Clear active session
    sm.transferRouletteSession = null;

    this.recordSoccerTelemetry(room, match, seatIndex, 'AUCTION_TRANSFER_ROULETTE_CONFIRM', {
      sessionId: session.sessionId,
      signedAthleteId: chosenCard.athleteId,
      displacedAthleteId: displaced.athleteId,
    });
    match.logs.unshift(
      `Transfer Roulette: ${actorName} signed ${chosenCard.name} (${getPositionLabel(chosenCard.position, isCricketLeague(match.league))}) replacing ${displaced.name}.`
    );
    match.logs = match.logs.slice(0, 14);

    this.lockAuctionSquadIfBroke(room, match, seatIndex);
    return null;
  }

  private handleAuctionTransferRouletteSkip(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string,
    msg: Extract<ClientWsMessage, { type: 'AUCTION_TRANSFER_ROULETTE_SKIP' }>
  ): string | null {
    const auc = match.auctionData;
    if (!auc) return 'Auction state unavailable.';
    const sm = match.seatMatches[seatIndex];
    if (!sm) return 'Invalid player seat.';
    const session = sm.transferRouletteSession;
    if (!session || session.sessionId !== msg.sessionId) {
      return 'No active Transfer Roulette selection found.';
    }

    // Return all 3 offered players to the available pool; coins stay deducted and Roulette stays used.
    for (const opt of session.options) {
      this.returnCardToAuctionAvailablePool(auc, opt);
    }

    sm.transferRouletteSession = null;

    this.recordSoccerTelemetry(room, match, seatIndex, 'AUCTION_TRANSFER_ROULETTE_SKIP', {
      sessionId: session.sessionId,
      optionIds: session.options.map((c) => c.athleteId),
    });
    match.logs.unshift(`Transfer Roulette: ${actorName} skipped all 3 options.`);
    match.logs = match.logs.slice(0, 14);

    this.lockAuctionSquadIfBroke(room, match, seatIndex);
    return null;
  }

  private resolveBotTransferRouletteSession(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    botName: string
  ): boolean {
    const sm = match.seatMatches[seatIndex];
    const session = sm?.transferRouletteSession;
    if (!sm || !session || session.options.length === 0) return false;

    const powerState = this.ensureSeatPowerState(sm);
    const unavailablePool = this.buildSoccerUnavailablePool(room, match, seatIndex, true);

    let bestChoice: {
      athleteId: string;
      slotKey: string;
      value: number;
    } | null = null;

    for (const option of session.options) {
      const replacements = getLegalRouletteReplacements(sm.pitchSlots, option);
      for (const rep of replacements) {
        const applied = applyRouletteReplacement(sm.pitchSlots, rep.slotKey, option);
        if (!applied.ok || !applied.nextPitchSlots) continue;

        const scored = scoreSinglePlayerSquad({
          pitchSlots: applied.nextPitchSlots,
          formation: resolveFormation(sm.formationId),
          mode: getSoccerModeDef(match.ruleIds, match.league),
          league: match.league,
          specialCard: match.specialCard,
          powerState,
          isCaller: false,
          finishType: null,
          unavailablePool,
          hotPlayerUnlocked: true,
        });

        const value =
          (scored.canCallFinalWhistle ? 500 : 0) +
          scored.totalMatchPoints * 4 +
          Math.min(3, scored.metrics.specialTeammatesCount) * 32 +
          (scored.metrics.specialTeammatesCount >= 4 ? 12 : 0);

        if (!bestChoice || value > bestChoice.value) {
          bestChoice = {
            athleteId: option.athleteId,
            slotKey: rep.slotKey,
            value,
          };
        }
      }
    }

    if (!bestChoice) {
      const skipErr = this.handleAuctionTransferRouletteSkip(room, match, seatIndex, botName, {
        type: 'AUCTION_TRANSFER_ROULETTE_SKIP',
        sessionId: session.sessionId,
      });
      return !skipErr;
    }
    const err = this.handleAuctionTransferRouletteConfirm(room, match, seatIndex, botName, {
      type: 'AUCTION_TRANSFER_ROULETTE_CONFIRM',
      sessionId: session.sessionId,
      athleteId: bestChoice.athleteId,
      slotKey: bestChoice.slotKey,
    });
    return !err;
  }

  private tryBotTransferRoulette(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    botName: string
  ): boolean {
    const auc = match.auctionData;
    const sm = match.seatMatches[seatIndex];
    if (!auc || !sm || room.status !== 'PLAYING') return false;
    if (auc.lockedSeats.includes(seatIndex)) return false;

    // Resolve any pending restored bot session first
    if (sm.transferRouletteSession) {
      return this.resolveBotTransferRouletteSession(room, match, seatIndex, botName);
    }

    if (sm.transferRouletteUsed || match.turnNumber < 3) return false;
    const availCoins = this.getSeatAvailableCoinsForRoulette(auc, sm, seatIndex);
    const coinFloor = match.turnNumber >= 6 ? AUCTION_TRANSFER_ROULETTE_COST : 250;
    if (availCoins < coinFloor) return false;

    // Skip if bot already meets Final Whistle objectives
    const curScored = scoreSinglePlayerSquad({
      pitchSlots: sm.pitchSlots,
      formation: resolveFormation(sm.formationId),
      mode: getSoccerModeDef(match.ruleIds, match.league),
      league: match.league,
      specialCard: match.specialCard,
      powerState: this.ensureSeatPowerState(sm),
      isCaller: false,
      finishType: null,
      unavailablePool: this.buildSoccerUnavailablePool(room, match, seatIndex, true),
      hotPlayerUnlocked: true,
    });
    if (curScored.canCallFinalWhistle) return false;

    const pool = this.getAvailableTransferRoulettePool(room, match, auc);
    if (pool.length < AUCTION_TRANSFER_ROULETTE_OPTIONS) return false;
    if (Math.random() >= 0.3) return false;

    const actErr = this.handleAuctionTransferRouletteActivate(room, match, seatIndex, botName);
    if (actErr) return false;
    return this.resolveBotTransferRouletteSession(room, match, seatIndex, botName);
  }

  private isAuctionCardRetiredOrOwned(
    auc: InternalAuctionMatchData,
    match: InternalSoccerMatch,
    card: PlayerCard
  ): boolean {
    if (card.athleteId in auc.ownershipByAthleteId) return true;
    const norm = card.name.trim().toLowerCase();
    if (
      match.specialCard &&
      (card.athleteId === match.specialCard.athleteId ||
        norm === match.specialCard.name.trim().toLowerCase())
    ) {
      return true;
    }
    if (auc.retiredAthleteIds.includes(card.athleteId) || auc.retiredNames.includes(norm)) {
      return true;
    }
    if (this.isAuctionCardReservedInRoulette(match, card)) {
      return true;
    }
    return false;
  }

  private retireAuctionCard(auc: InternalAuctionMatchData, card: PlayerCard) {
    if (!auc.retiredAthleteIds.includes(card.athleteId)) {
      auc.retiredAthleteIds.push(card.athleteId);
    }
    const norm = card.name.trim().toLowerCase();
    if (!auc.retiredNames.includes(norm)) {
      auc.retiredNames.push(norm);
    }
  }

  private getAuctionMinCardPrice(config: AuctionModeConfig): number {
    return Math.max(
      1,
      Math.min(
        config.rarityPrices.BRONZE,
        config.rarityPrices.SILVER,
        config.rarityPrices.GOLD,
        config.rarityPrices.ELITE
      )
    );
  }

  private getActiveAuctionSeatIndices(
    room: InternalRoom,
    auc: InternalAuctionMatchData
  ): number[] {
    const locked = auc.lockedSeats;
    return room.seats
      .map((s) => s.seatIndex)
      .filter((idx) => !locked.includes(idx));
  }

  private findNextActiveAuctionNominator(
    room: InternalRoom,
    auc: InternalAuctionMatchData,
    afterSeatIndex: number
  ): number {
    const activeSeats = this.getActiveAuctionSeatIndices(room, auc);
    if (activeSeats.length === 0) return afterSeatIndex;
    const ordered = room.seats.map((s) => s.seatIndex);
    const startPos = ordered.indexOf(afterSeatIndex);
    const baseOffset = startPos >= 0 ? startPos + 1 : 0;
    for (let step = 0; step < ordered.length; step++) {
      const candidate = ordered[(baseOffset + step) % ordered.length];
      if (activeSeats.includes(candidate)) return candidate;
    }
    return activeSeats[0];
  }

  /** Whether a manager can pay for, and has a place for, at least one player who is for sale. */
  private canSeatBuyAnyone(match: InternalSoccerMatch, auc: InternalAuctionMatchData, seatIndex: number): boolean {
    return (
      auc.discardMarket.some(
        (d) => !(d.player.athleteId in auc.ownershipByAthleteId) && this.canSeatBid(match, seatIndex, d.player, d.minPrice)
      ) ||
      POSITIONS.some((pos) =>
        auc.auctionDecks[pos].some(
          (c) =>
            !isLegendCard(c) &&
            this.canSeatBid(match, seatIndex, c, getPlayerMarketPrice(c, auc.config)) &&
            !this.isAuctionCardRetiredOrOwned(auc, match, c)
        )
      )
    );
  }

  private hasReadyPowerCard(room: InternalRoom, match: InternalSoccerMatch, seatIndex: number): boolean {
    const sm = match.seatMatches[seatIndex];
    const { powerEvals } = scoreSinglePlayerSquad({
      pitchSlots: sm.pitchSlots,
      formation: resolveFormation(sm.formationId),
      mode: getSoccerModeDef(match.ruleIds, match.league),
      league: match.league,
      specialCard: match.specialCard,
      powerState: this.ensureSeatPowerState(sm),
      isCaller: false,
      finishType: null,
      unavailablePool: this.buildSoccerUnavailablePool(room, match, seatIndex, true),
      hotPlayerUnlocked: true,
    });
    return Object.values(powerEvals).some((ev) => ev?.status === 'READY');
  }

  /** Locks the squad of a manager who can't buy anyone, once they have no power card left to use. */
  private lockAuctionSquadIfBroke(room: InternalRoom, match: InternalSoccerMatch, seatIndex: number, goOn = true) {
    const auc = match.auctionData;
    if (!auc || room.status !== 'PLAYING' || auc.lockedSeats.includes(seatIndex)) return;
    if (auc.activeLot?.phase === 'ASSIGN_SLOT' && auc.activeLot.winnerSeatIndex === seatIndex) return;
    if (match.seatMatches[seatIndex].transferRouletteSession) return;
    if (this.canSeatBuyAnyone(match, auc, seatIndex) || this.hasReadyPowerCard(room, match, seatIndex)) return;
    this.lockAuctionSquad(room, match, seatIndex, 'has no coins for another player. Their squad is locked.', goOn);
  }

  /** A locked squad is final. Its manager gets no more turns, and the match ends once every squad is locked. */
  private lockAuctionSquad(room: InternalRoom, match: InternalSoccerMatch, seatIndex: number, how: string, goOn = true) {
    const auc = match.auctionData!;
    auc.lockedSeats.push(seatIndex);
    const name = room.seats.find((s) => s.seatIndex === seatIndex)?.displayName ?? 'Manager';
    match.logs.unshift(`${name} ${how}`);
    match.logs = match.logs.slice(0, 14);
    this.recordSoccerTelemetry(room, match, seatIndex, 'AUCTION_LOCK_SQUAD', {
      coins: match.seatMatches[seatIndex].coins ?? 0,
    });
    if (!goOn) return;
    if (auc.activeLot?.phase === 'BIDDING') this.resolveActiveAuctionLotIfReady(room, match, seatIndex);
    else if (!auc.activeLot) this.openNextAuctionLot(room, match, auc.nominatorSeatIndex === seatIndex);
  }

  private addToSharedOpenDiscard(auc: InternalAuctionMatchData, listing: AuctionDiscardListing) {
    // Ensure zero duplicates in Shared Open Discard and remove from raw position deck if present
    for (const pos of POSITIONS) {
      auc.auctionDecks[pos] = auc.auctionDecks[pos].filter(
        (c) => c.athleteId !== listing.player.athleteId
      );
    }
    const existingIdx = auc.discardMarket.findIndex(
      (d) => d.player.athleteId === listing.player.athleteId
    );
    if (existingIdx >= 0) {
      auc.discardMarket[existingIdx] = listing;
    } else {
      auc.discardMarket.unshift(listing);
    }
  }

  /** Whether a manager has the coins for a bid, and a place in the squad for the player. */
  private canSeatBid(match: InternalSoccerMatch, seatIndex: number, card: PlayerCard, price: number): boolean {
    const sm = match.seatMatches[seatIndex];
    return Boolean(sm) && (sm.coins ?? 0) >= price && hasPlaceForPlayer(sm.pitchSlots, card);
  }

  private openNextAuctionLot(
    room: InternalRoom,
    match: InternalSoccerMatch,
    advanceNominatorOnDeckPhase = false
  ) {
    const auc = match.auctionData;
    if (!auc || room.status !== 'PLAYING') return;
    if (!auc.pendingDiscardBidQueue) auc.pendingDiscardBidQueue = [];

    let shouldAdvanceNominator = advanceNominatorOnDeckPhase;

    while (room.status === 'PLAYING') {
      const activeSeatIndices = this.getActiveAuctionSeatIndices(room, auc);
      if (activeSeatIndices.length === 0) {
        auc.activeLot = null;
        this.finishSoccerMatch(room, match, 'ENDED_EMPTY_DECK', null, 'All squads locked');
        return;
      }

      // 1. Prioritize immediate Discard Bidding queue whenever a manager discards a card
      if (auc.pendingDiscardBidQueue.length > 0) {
        const nextDiscard = auc.pendingDiscardBidQueue.shift()!;
        const card = nextDiscard.player;
        // Legends are strictly trade-only, never bid on
        if (isLegendCard(card) || card.athleteId in auc.ownershipByAthleteId) {
          continue;
        }
        const discardBasePrice = getPlayerMinDiscardPrice(card, auc.config);
        nextDiscard.minPrice = discardBasePrice;
        const excludedSeatIndex = nextDiscard.discardedBySeat;
        const excludedSeatName =
          room.seats.find((s) => s.seatIndex === excludedSeatIndex)?.displayName ?? 'Manager';
        const eligibleSeatIndices = activeSeatIndices.filter((idx) => idx !== excludedSeatIndex);
        const affordableEligible = eligibleSeatIndices.filter((idx) =>
          this.canSeatBid(match, idx, card, discardBasePrice)
        );
        if (affordableEligible.length === 0) {
          this.addToSharedOpenDiscard(auc, nextDiscard);
          match.logs.unshift(
            `Open Discard: ${card.name} moved to Shared Open Discard (${discardBasePrice}C — no opponent could make the minimum bid).`
          );
          match.logs = match.logs.slice(0, 14);
          continue;
        }

        const autoPassed = eligibleSeatIndices.filter(
          (idx) => !this.canSeatBid(match, idx, card, discardBasePrice)
        );
        auc.lotCounter += 1;
        const now = Date.now();
        const bidTurnMs = AUCTION_BID_TURN_SECONDS * 1000;
        const draftLot: AuctionActiveLot = {
          lotId: `lot-${auc.lotCounter}-${card.athleteId}`,
          lotNumber: auc.lotCounter,
          source: 'OPEN_DISCARD',
          phase: 'BIDDING',
          player: card,
          basePrice: discardBasePrice,
          minIncrement: AUCTION_BID_INCREMENT,
          currentBid: 0,
          highestBidderSeat: null,
          highestBidderName: null,
          excludedSeatIndex,
          excludedSeatName,
          nominatedBySeat: null,
          nominatedPosition: card.position,
          eligibleSeatIndices,
          passedSeatIndices: autoPassed,
          activeBidderSeatIndex: null,
          bidTurnStartedAt: now,
          bidTurnExpiresAt: now + bidTurnMs,
          bidTurnDurationSec: AUCTION_BID_TURN_SECONDS,
          bidHistory: [],
          winnerSeatIndex: null,
          openedAt: now,
          lastBidAt: now,
        };
        const firstBidder = this.findNextClockwiseAuctionBidder(
          room,
          draftLot,
          excludedSeatIndex
        );
        if (firstBidder === null) {
          this.addToSharedOpenDiscard(auc, nextDiscard);
          continue;
        }
        draftLot.activeBidderSeatIndex = firstBidder;
        auc.activeLot = draftLot;
        const firstName =
          room.seats.find((s) => s.seatIndex === firstBidder)?.displayName ?? 'Manager';
        match.logs.unshift(
          `PLAYER AVAILABLE FOR BID: ${card.name} (${card.position} · ${card.club}) — Min ${discardBasePrice}C! Opponents of ${excludedSeatName} may Bid or Pass (${firstName}'s turn).`
        );
        match.logs = match.logs.slice(0, 14);
        return;
      }

      // 2. No active Discard Bid, so the next manager's turn starts
      auc.activeLot = null;
      auc.purchasedThisTurn = false;

      // Restore the exact next sequential regular-turn manager (discard bidding NEVER consumes a manager's upcoming regular turn!)
      if (
        auc.pendingNextRegularTurnSeatIndex !== null &&
        auc.pendingNextRegularTurnSeatIndex !== undefined
      ) {
        const queuedSeat = auc.pendingNextRegularTurnSeatIndex;
        auc.pendingNextRegularTurnSeatIndex = null;
        shouldAdvanceNominator = false;
        if (!auc.lockedSeats.includes(queuedSeat)) {
          auc.nominatorSeatIndex = queuedSeat;
        } else {
          auc.nominatorSeatIndex = this.findNextActiveAuctionNominator(room, auc, queuedSeat);
        }
      } else if (
        shouldAdvanceNominator ||
        auc.lockedSeats.includes(auc.nominatorSeatIndex)
      ) {
        shouldAdvanceNominator = false;
        auc.nominatorSeatIndex = this.findNextActiveAuctionNominator(
          room,
          auc,
          auc.nominatorSeatIndex
        );
      }

      this.lockAuctionSquadIfBroke(room, match, auc.nominatorSeatIndex, false);
      if (auc.lockedSeats.includes(auc.nominatorSeatIndex)) continue;

      match.activeSeatIndex = auc.nominatorSeatIndex;
      if (advanceNominatorOnDeckPhase) {
        const nextMgr =
          room.seats.find((s) => s.seatIndex === auc.nominatorSeatIndex)?.displayName ?? 'Manager';
        match.logs.unshift(
          `${nextMgr}'s regular turn — pick a player from a Position Deck or Open Discard to start bidding, use Power Cards, or lock your squad.`
        );
        match.logs = match.logs.slice(0, 14);
      }
      return;
    }
  }

  private findNextClockwiseAuctionBidder(
    room: InternalRoom,
    lot: AuctionActiveLot,
    afterSeatIndex: number
  ): number | null {
    const locked =
      room.match?.kind === 'soccer' ? room.match.auctionData?.lockedSeats ?? [] : [];
    const ordered = room.seats.map((s) => s.seatIndex);
    if (ordered.length === 0) return null;
    const startPos = ordered.indexOf(afterSeatIndex);
    const baseOffset = startPos >= 0 ? startPos + 1 : 0;
    for (let step = 0; step < ordered.length; step++) {
      const candidate = ordered[(baseOffset + step) % ordered.length];
      if (locked.includes(candidate)) continue;
      if (!lot.eligibleSeatIndices.includes(candidate)) continue;
      if (lot.passedSeatIndices.includes(candidate)) continue;
      if (candidate === lot.highestBidderSeat) continue;
      return candidate;
    }
    return null;
  }

  private resolveActiveAuctionLotIfReady(
    room: InternalRoom,
    match: InternalSoccerMatch,
    lastActorSeatIndex?: number
  ) {
    const auc = match.auctionData;
    if (!auc || !auc.activeLot || auc.activeLot.phase !== 'BIDDING' || room.status !== 'PLAYING') {
      return;
    }
    const lot = auc.activeLot;
    const locked = auc.lockedSeats;
    lot.eligibleSeatIndices = lot.eligibleSeatIndices.filter((idx) => !locked.includes(idx));
    if (lot.highestBidderSeat !== null && locked.includes(lot.highestBidderSeat)) {
      lot.highestBidderSeat = null;
      lot.highestBidderName = null;
      lot.currentBid = 0;
    }

    const nextMinBid =
      lot.highestBidderSeat === null ? lot.basePrice : lot.currentBid + lot.minIncrement;

    // Auto-pass any eligible non-leading manager who cannot make the next minimum bid
    for (const sIdx of lot.eligibleSeatIndices) {
      if (sIdx === lot.highestBidderSeat) continue;
      if (lot.passedSeatIndices.includes(sIdx)) continue;
      if (!this.canSeatBid(match, sIdx, lot.player, nextMinBid)) {
        lot.passedSeatIndices.push(sIdx);
      }
    }

    const awardLotToWinner = (winnerIdx: number) => {
      const winnerSm = match.seatMatches[winnerIdx];
      const winnerSeat = room.seats.find((s) => s.seatIndex === winnerIdx);
      const winnerName = winnerSeat?.displayName ?? 'Manager';
      const price = lot.currentBid;

      winnerSm.coins = Math.max(0, (winnerSm.coins ?? 0) - price);
      lot.winnerSeatIndex = winnerIdx;
      lot.activeBidderSeatIndex = null;
      lot.phase = 'ASSIGN_SLOT';

      this.recordSoccerTelemetry(room, match, winnerIdx, 'AUCTION_WIN_LOT', {
        lotId: lot.lotId,
        source: lot.source,
        athleteId: lot.player.athleteId,
        price,
        remainingCoins: winnerSm.coins,
      });

      if (winnerSeat?.isBot) {
        const botFrm = resolveFormation(winnerSm.formationId);
        let bestSlot = chooseAuctionBotSlotForWonCard({
          player: lot.player,
          botFormation: botFrm,
          botPitchSlots: winnerSm.pitchSlots,
          botPowerState: this.ensureSeatPowerState(winnerSm),
          mode: getSoccerModeDef(match.ruleIds, match.league),
          league: match.league,
          specialCard: match.specialCard,
        });
        if (!bestSlot) {
          bestSlot =
            Object.keys(winnerSm.pitchSlots).find(
              (k) => extractSlotPositionFromKey(k) === lot.player.position
            ) ?? null;
        }
        const assignErr = bestSlot
          ? this.completeWonAuctionSlotAssignment(room, match, winnerIdx, bestSlot)
          : 'No compatible slot found.';
        if (assignErr) {
          auc.activeLot = null;
          this.openNextAuctionLot(room, match, true);
        }
      } else {
        match.logs.unshift(
          `SOLD! ${winnerName} won ${lot.player.name} for ${price}C — select a ${lot.player.position} slot on your pitch!`
        );
        match.logs = match.logs.slice(0, 14);
      }
    };

    const markLotUnsold = () => {
      this.recordSoccerTelemetry(room, match, 0, 'AUCTION_LOT_UNSOLD', {
        lotId: lot.lotId,
        source: lot.source,
        athleteId: lot.player.athleteId,
      });
      if (lot.source === 'OPEN_DISCARD') {
        const discardBasePrice = getPlayerMinDiscardPrice(lot.player, auc.config);
        // Nobody bid -> move discarded player into the Shared Open Discard market at base rarity price!
        this.addToSharedOpenDiscard(auc, {
          player: lot.player,
          minPrice: discardBasePrice,
          discardedBySeat: lot.excludedSeatIndex ?? 0,
          discardedAt: Date.now(),
        });
        match.logs.unshift(
          `NO BIDS: ${lot.player.name} moved to Shared Open Discard (${discardBasePrice}C). Regular turn rotation resumes.`
        );
      } else {
        this.retireAuctionCard(auc, lot.player);
        match.logs.unshift(`UNSOLD: ${lot.player.name} passed by all managers.`);
      }
      match.logs = match.logs.slice(0, 14);
      auc.activeLot = null;
      this.openNextAuctionLot(room, match, true);
    };

    const contenders = lot.eligibleSeatIndices.filter(
      (idx) => !lot.passedSeatIndices.includes(idx)
    );

    if (
      lot.highestBidderSeat !== null &&
      contenders.length <= 1 &&
      (contenders.length === 0 || contenders[0] === lot.highestBidderSeat)
    ) {
      if (this.getValidPendingHijacks(room, match, auc, lot).length > 0) {
        this.startHijackAnnouncement(room, match, auc, lot);
        return;
      }
      if (auc.secretHijacks) delete auc.secretHijacks[lot.lotId];
      awardLotToWinner(lot.highestBidderSeat);
      return;
    }

    if (lot.highestBidderSeat === null && contenders.length === 0) {
      if (this.getValidPendingHijacks(room, match, auc, lot).length > 0) {
        this.startHijackAnnouncement(room, match, auc, lot);
        return;
      }
      if (auc.secretHijacks) delete auc.secretHijacks[lot.lotId];
      markLotUnsold();
      return;
    }

    // Advance turn-by-turn clockwise with a fresh 10-second clock for the next eligible bidder
    const pivot = lastActorSeatIndex ?? lot.activeBidderSeatIndex ?? auc.nominatorSeatIndex;
    const nextBidder = this.findNextClockwiseAuctionBidder(room, lot, pivot);
    if (nextBidder === null) {
      if (this.getValidPendingHijacks(room, match, auc, lot).length > 0) {
        this.startHijackAnnouncement(room, match, auc, lot);
        return;
      }
      if (auc.secretHijacks) delete auc.secretHijacks[lot.lotId];
      // Never leave a BIDDING lot stranded with activeBidderSeatIndex === null
      if (lot.highestBidderSeat !== null) {
        awardLotToWinner(lot.highestBidderSeat);
      } else {
        markLotUnsold();
      }
      return;
    }

    const now = Date.now();
    lot.activeBidderSeatIndex = nextBidder;
    lot.bidTurnStartedAt = now;
    lot.bidTurnExpiresAt = now + AUCTION_BID_TURN_SECONDS * 1000;
    lot.bidTurnDurationSec = AUCTION_BID_TURN_SECONDS;
  }

  private completeWonAuctionSlotAssignment(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    slotKey: string
  ): string | null {
    const auc = match.auctionData;
    if (!auc || !auc.activeLot || auc.activeLot.phase !== 'ASSIGN_SLOT') {
      return 'No won auction player awaiting slot assignment.';
    }
    const lot = auc.activeLot;
    if (lot.winnerSeatIndex !== seatIndex) {
      return 'Only the auction winner can assign this player.';
    }
    const sm = match.seatMatches[seatIndex];
    if (!sm) return 'Invalid player seat.';
    if (!(slotKey in sm.pitchSlots)) {
      return 'Selected squad slot does not exist in your current formation.';
    }
    const slotPos = extractSlotPositionFromKey(slotKey);
    if (slotPos !== lot.player.position) {
      return `${lot.player.name} (${lot.player.position}) cannot replace a ${slotPos ?? '?'} slot.`;
    }

    const actorName = room.seats.find((s) => s.seatIndex === seatIndex)?.displayName ?? 'Manager';
    const incoming = lot.player;
    const displaced = sm.pitchSlots[slotKey];
    if (!fitsOverseasLimit(Object.values(sm.pitchSlots), displaced, incoming)) return OVERSEAS_LIMIT_MESSAGE;

    sm.pitchSlots[slotKey] = incoming;
    auc.ownershipByAthleteId[incoming.athleteId] = seatIndex;

    if (displaced) {
      delete auc.ownershipByAthleteId[displaced.athleteId];
      // Remove from raw position decks if somehow present
      for (const pos of POSITIONS) {
        auc.auctionDecks[pos] = auc.auctionDecks[pos].filter(
          (c) => c.athleteId !== displaced.athleteId
        );
      }
      // Newly displaced non-Legend card triggers an immediate Discard Bidding opportunity for all other managers!
      if (!isLegendCard(displaced)) {
        if (!auc.pendingDiscardBidQueue) auc.pendingDiscardBidQueue = [];
        auc.pendingDiscardBidQueue.push({
          player: displaced,
          minPrice: getPlayerMinDiscardPrice(displaced, auc.config),
          discardedBySeat: seatIndex,
          discardedAt: Date.now(),
        });
      }
    }

    auc.purchaseHistory.unshift({
      id: `auc-${Date.now()}-${seatIndex}`,
      seatIndex,
      buyerName: actorName,
      source: lot.source === 'OPEN_DISCARD' ? 'DISCARD' : 'MARKET',
      incoming,
      outgoing: displaced ?? null,
      price: lot.currentBid,
      timestamp: Date.now(),
    });
    auc.purchaseHistory = auc.purchaseHistory.slice(0, 30);

    match.logs.unshift(
      `${actorName} slotted ${incoming.name} (${lot.currentBid}C)${displaced ? ` → ${displaced.name} offered for Discard Bid!` : ''}`
    );
    match.logs = match.logs.slice(0, 14);

    auc.activeLot = null;
    match.turnNumber += 1;

    this.lockAuctionSquadIfBroke(room, match, seatIndex, false);

    // Preserve pendingNextRegularTurnSeatIndex so discard bidding NEVER consumes a manager's upcoming regular turn!
    this.openNextAuctionLot(room, match, true);
    return null;
  }

  private checkAutoVictoryAfterSoccerAction(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string
  ): boolean {
    const sm = match.seatMatches[seatIndex];
    const modeDef = getSoccerModeDef(match.ruleIds, match.league);
    const frm = resolveFormation(sm.formationId);
    const powerState = this.ensureSeatPowerState(sm);
    if (modeDef.id === 'mode-mystery') {
      // Keep Quest objective strictly live after every action & notify when ready for Final Whistle (+10 PTS).
      this.checkQuestFinalResponseTrigger(room, match, seatIndex, actorName);
      return false;
    }
    const tradePool = this.buildSoccerUnavailablePool(room, match, seatIndex, true);

    const seatMysteryObj = this.evaluateSeatMysteryObjective(match, modeDef, sm, frm, powerState, room);
    const victoryRes = resolveMatchVictory({
      pitchSlots: sm.pitchSlots,
      formation: frm,
      mode: modeDef,
      league: match.league,
      specialCard: match.specialCard,
      powerState,
      requestedAction: 'AUTO_CHECK',
      unavailablePool: tradePool,
      hotPlayerUnlocked: sm.hotPlayerRevealed,
      mysteryFinalObjectivePassed: seatMysteryObj?.passed,
    });

    if (!victoryRes.shouldEndMatch || !victoryRes.victoryType) {
      // Mystery Mode now uses the 4-step Final Whistle plan (no premature 85+ auto-KO)
      return false;
    }

    const phase = mapVictoryTypeToSoccerPhase(victoryRes.victoryType);
    const koLabel =
      modeDef.id === 'mode-trivia'
        ? '85+ PTS & 3 Hot Teammates Victory'
        : modeDef.id === 'mode-balance'
        ? '85-Point Knockout'
        : `${modeDef.koThreshold ?? 100}-Point Knockout`;
    const reason =
      victoryRes.victoryType === 'KO_100'
        ? koLabel
        : victoryRes.victoryType === 'SQUAD_VICTORY'
        ? `${modeDef.title} Victory`
        : victoryRes.victoryType === 'FINAL_WHISTLE'
        ? 'Final Whistle'
        : 'Empty Deck';
    const winnerBonusLabel =
      modeDef.id === 'mode-balance' ||
      modeDef.id === 'mode-auction' ||
      modeDef.id === 'mode-trivia'
        ? '+20 PTS'
        : '+15 PTS';
    if (victoryRes.victoryType === 'KO_100') {
      this.recordSoccerTelemetry(room, match, seatIndex, 'AUTO_KO', {
        totalMatchPoints: victoryRes.score.totalMatchPoints,
        koThreshold: victoryRes.score.koThreshold,
      });
    }
    match.logs.unshift(`${actorName} achieved ${reason} (${winnerBonusLabel})!`);
    match.logs = match.logs.slice(0, 14);
    this.finishSoccerMatch(room, match, phase, seatIndex, reason);
    return true;
  }

  private finishSoccerMatch(
    room: InternalRoom,
    match: InternalSoccerMatch,
    phase: Exclude<SoccerMatchPhase, 'DRAW' | 'SWAP_OR_THROW'>,
    callerSeat: number | null,
    finishReason: string
  ) {
    match.mysteryTurnOffer = null;
    match.mysteryDraft = null;
    match.mysteryHotPlayerOffer = null;
    if (match.powerFlip?.activeEvent) {
      this.returnUnsignedPowerFlipCardToDeck(match, match.powerFlip.activeEvent);
      match.powerFlip.activeEvent = null;
    }
    if (match.snatch) match.snatch.pending = null;
    this.clearSnatchTimer(room);
    this.clearDraftTimers(room);
    match.phase = phase;
    match.callerSeat = callerSeat;
    match.finishReason = finishReason;
    room.status = 'ENDED';
    this.clearRoomTimers(room);

    const modeDef = getSoccerModeDef(match.ruleIds, match.league);
    const finishType = mapSoccerPhaseToVictoryType(phase);
    let bestSeat = callerSeat ?? 0;
    let bestScore = -Infinity;
    const seatScores: Array<{
      seat: InternalSeat;
      score: number;
      hotTeammates: number;
      remainingCoins: number;
      mysteryQualified: boolean;
      mysteryQualifiedSince: number | null;
    }> = [];

    for (const s of room.seats) {
      const sm = match.seatMatches[s.seatIndex];
      const frm = resolveFormation(sm.formationId);
      const powerState = this.ensureSeatPowerState(sm);
      const questSnap =
        modeDef.id === 'mode-mystery'
          ? this.evaluateSeatQuestObjective(match, modeDef, sm, frm, powerState)
          : null;
      const manSnap =
        modeDef.id === 'mode-mystery'
          ? null
          : this.evaluateSeatMysterymanObjective(room, match, modeDef, sm, frm, powerState);
      const sc = scoreSinglePlayerSquad({
        pitchSlots: sm.pitchSlots,
        formation: frm,
        mode: modeDef,
        league: match.league,
        specialCard: match.specialCard,
        powerState,
        isCaller: modeDef.id === 'mode-auction' ? false : callerSeat === s.seatIndex,
        finishType,
        hotPlayerUnlocked: sm.hotPlayerRevealed,
        mysteryFinalObjectivePassed:
          modeDef.id === 'mode-mystery' ? Boolean(questSnap?.completed) : manSnap?.qualified,
      });
      seatScores.push({
        seat: s,
        score: sc.totalMatchPoints,
        hotTeammates: sc.metrics.specialTeammatesCount,
        remainingCoins: sm.coins ?? 0,
        mysteryQualified:
          modeDef.id === 'mode-mystery' ? Boolean(questSnap?.completed) : Boolean(manSnap?.qualified),
        mysteryQualifiedSince:
          modeDef.id === 'mode-mystery'
            ? sm.questCompletedSince ?? null
            : manSnap?.qualifiedSince ?? null,
      });
      if (sc.totalMatchPoints > bestScore) {
        bestScore = sc.totalMatchPoints;
        bestSeat = s.seatIndex;
      }
    }

    // Quest Mode ranking & tiebreaker priority (§20):
    // 1. Quest Complete, 2. Highest squad score, 3. Highest Hot Teammates, 4. Earliest uninterrupted completion.
    // If incomplete at round limit: objective progress -> chemistry progress -> squad score.
    if (modeDef.id === 'mode-mystery') {
      const ranked = seatScores
        .map((e) => {
          const sm = match.seatMatches[e.seat.seatIndex];
          const qSnap = this.evaluateSeatQuestObjective(
            match,
            modeDef,
            sm,
            resolveFormation(sm.formationId),
            this.ensureSeatPowerState(sm)
          );
          return {
            ...e,
            completed: Boolean(qSnap?.completed),
            completedSince: sm.questCompletedSince ?? null,
            objectiveRatio: qSnap?.objectiveRatio ?? 0,
            chemistryRatio: qSnap?.chemistryRatio ?? 0,
          };
        })
        .sort((a, b) =>
          compareQuestRankings(
            {
              completed: a.completed,
              squadPoints: a.score,
              hotTeammates: a.hotTeammates,
              completedSince: a.completedSince,
              objectiveRatio: a.objectiveRatio,
              chemistryRatio: a.chemistryRatio,
            },
            {
              completed: b.completed,
              squadPoints: b.score,
              hotTeammates: b.hotTeammates,
              completedSince: b.completedSince,
              objectiveRatio: b.objectiveRatio,
              chemistryRatio: b.chemistryRatio,
            }
          )
        );
      const anyCompleted = ranked.some((r) => r.completed);
      match.mysteryNoQualifiedWinner = !anyCompleted;
      match.questIncompleteResult = !anyCompleted;
      if (!anyCompleted) {
        match.winnerSeat = null;
        match.finishReason = 'Incomplete Quest — No cards left';
        this.emitQuestEvent(
          match,
          'QUEST_CHAMPION',
          'QUEST INCOMPLETE',
          'No Mystery Draft cards remain and nobody finished the Quest.'
        );
      } else {
        bestSeat = ranked[0].seat.seatIndex;
        match.winnerSeat = bestSeat;
        match.finishReason = `${ranked[0].seat.displayName} won the Quest!`;
        this.emitQuestEvent(
          match,
          'QUEST_CHAMPION',
          'QUEST CHAMPION',
          `${ranked[0].seat.displayName} wins the Quest!`
        );
      }
    } else if (modeDef.id === 'mode-auction') {
      const ranked = [...seatScores].sort((a, b) =>
        compareAuctionRankings(
          { finalScore: a.score, hotTeammates: a.hotTeammates, remainingCoins: a.remainingCoins },
          { finalScore: b.score, hotTeammates: b.hotTeammates, remainingCoins: b.remainingCoins }
        )
      );
      match.winnerSeat = ranked[0]?.seat.seatIndex ?? bestSeat;
    } else {
      match.winnerSeat =
        (modeDef.id === 'mode-balance' || modeDef.id === 'mode-trivia') &&
        callerSeat !== null &&
        phase !== 'ENDED_EMPTY_DECK'
          ? callerSeat
          : bestSeat;
    }

    this.recordSoccerTelemetry(room, match, match.winnerSeat ?? 0, 'MATCH_END', {
      phase,
      finishReason,
      callerSeat,
      winnerSeat: match.winnerSeat,
      scores: seatScores.map((e) => ({
        seatIndex: e.seat.seatIndex,
        name: e.seat.displayName,
        score: e.score,
      })),
    });
    this.persistMatchTelemetrySummary(room, match, seatScores);

    if (!match.leaderboardRecorded) {
      match.leaderboardRecorded = true;
      this.recordRoomLeaderboard(
        room,
        seatScores.map((entry) => ({
          seat: entry.seat,
          score: entry.score,
          won: entry.seat.seatIndex === match.winnerSeat,
        }))
      );
    }
    this.schedulePersistRooms(true);
  }

  private handleSoccerAction(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    msg: ClientWsMessage
  ): string | null {
    const sm = match.seatMatches[seatIndex];
    const actorName = room.seats.find((s) => s.seatIndex === seatIndex)?.displayName ?? 'Player';
    if (!sm) return 'Invalid player seat.';
    const modeDef = getSoccerModeDef(match.ruleIds, match.league);
    const frm = resolveFormation(sm.formationId);
    const powerState = this.ensureSeatPowerState(sm);

    // A locked squad can't change any more
    if (
      modeDef.id === 'mode-auction' &&
      match.auctionData?.lockedSeats?.includes(seatIndex)
    ) {
      return 'Your squad is locked.';
    }

    // Mystery Mode 3-card clue deck & first-to-5 Hot Player Mystery Deck pick
    if (msg.type === 'MYSTERY_OPEN_HOT_PLAYER_PICK') {
      if (modeDef.id !== 'mode-mystery') {
        return 'Hot Player Mystery Pick is only available in Mystery Mode.';
      }
      if (match.specialCard) {
        return 'The Hot Player has already been chosen for this match.';
      }
      if (match.mysteryHotPlayerOffer) {
        return null;
      }
      if (sm.hotPlayerRevealed) {
        return 'Your Hot Player is already revealed.';
      }
      const exactGold = countExactGoldCards(sm.pitchSlots);
      if (exactGold < QUEST_EXACT_GOLD_TO_REVEAL) {
        return `Collect at least ${QUEST_EXACT_GOLD_TO_REVEAL} Gold or higher players first (${exactGold}/${QUEST_EXACT_GOLD_TO_REVEAL}).`;
      }
      const opened = this.offerMysteryHotPlayerPick(room, match, seatIndex, actorName, false);
      return opened ? null : 'No eligible Hot Player Mystery Deck candidates remain.';
    }
    if (msg.type === 'MYSTERY_PICK_HOT_PLAYER') {
      return this.handleMysteryPickHotPlayer(
        room,
        match,
        seatIndex,
        actorName,
        msg.offerId,
        msg.slotIndex
      );
    }
    if (msg.type === 'MYSTERY_PICK_TURN_CARD') {
      return 'Mystery Deck has been replaced by Mystery Draft.';
    }
    if (msg.type === 'MYSTERY_DRAFT_PICK_CARD') {
      return this.handleMysteryDraftPickCard(
        room,
        match,
        seatIndex,
        actorName,
        msg.draftId,
        msg.slotIndex
      );
    }
    if (msg.type === 'MYSTERY_DRAFT_PLACE_CARD') {
      return this.handleMysteryDraftPlaceCard(
        room,
        match,
        seatIndex,
        actorName,
        msg.draftId,
        msg.athleteId,
        msg.slotKey
      );
    }
    if (msg.type === 'MYSTERY_DRAFT_DISCARD_CARD') {
      return this.handleMysteryDraftDiscardCard(
        room,
        match,
        seatIndex,
        actorName,
        msg.draftId,
        msg.athleteId
      );
    }
    if (msg.type === 'MYSTERY_DRAFT_READY') {
      return this.handleMysteryDraftReady(room, match, seatIndex, actorName);
    }

    // Mystery Mode Hot Rush removed (return clean error)
    if (
      msg.type === 'HOT_RUSH_TRIGGER' ||
      msg.type === 'HOT_RUSH_ASSIGN_SLOT' ||
      msg.type === 'HOT_RUSH_REJECT_CARD'
    ) {
      return 'Hot Rush has been removed from Mystery Mode.';
    }

    // Mystery Mode Power Flip actions (strictly Mystery Mode only)
    if (
      msg.type === 'MYSTERY_POWER_FLIP_TRIGGER' ||
      msg.type === 'MYSTERY_POWER_FLIP_ASSIGN_SLOT' ||
      msg.type === 'MYSTERY_POWER_FLIP_REJECT'
    ) {
      return this.handlePowerFlipAction(room, match, seatIndex, actorName, msg);
    }

    // Mystery Mode Snatch & Shield actions (strictly Mystery Mode only)
    if (msg.type === 'MYSTERY_SNATCH_ATTEMPT') {
      return this.handleMysterySnatchAttempt(
        room,
        match,
        seatIndex,
        actorName,
        msg.targetSeatIndex
      );
    }
    if (msg.type === 'MYSTERY_SNATCH_PICK_TARGET') {
      return this.handleMysterySnatchPickTarget(
        room,
        match,
        seatIndex,
        actorName,
        msg.attemptId,
        msg.targetSlotKey
      );
    }
    if (msg.type === 'MYSTERY_SNATCH_CONFIRM') {
      return this.handleMysterySnatchConfirm(
        room,
        match,
        seatIndex,
        actorName,
        msg.attemptId,
        msg.slotKey
      );
    }
    if (msg.type === 'MYSTERY_HOT_TRADE') {
      return this.handleMysteryHotTrade(room, match, seatIndex, actorName, msg.legendSlotKey);
    }

    if (msg.type === 'MYSTERY_SHIELD_SET') {
      return this.handleMysteryShieldSet(room, match, seatIndex, actorName, msg.slotKey);
    }

    // Trivia Mode dedicated actions (strictly Trivia Mode only)
    if (
      msg.type === 'TRIVIA_CHOOSE_NEW_QUESTION' ||
      msg.type === 'TRIVIA_SELECT_DIFFICULTY' ||
      msg.type === 'TRIVIA_READY' ||
      msg.type === 'TRIVIA_USE_HINT' ||
      msg.type === 'TRIVIA_USE_DOUBLE_CHANCE' ||
      msg.type === 'TRIVIA_INTERCEPT' ||
      msg.type === 'TRIVIA_PASS_INTERCEPT' ||
      msg.type === 'TRIVIA_SET_HOT_RUSH' ||
      msg.type === 'TRIVIA_SUBMIT_ANSWER' ||
      msg.type === 'TRIVIA_SELECT_REWARD_AND_REPLACE' ||
      msg.type === 'TRIVIA_SKIP_REWARD'
    ) {
      return this.handleTriviaAction(room, match, seatIndex, actorName, msg);
    }

    // Prevent conflicts while first-to-5 Hot Player pick or Power Flip / Snatch is active
    if (modeDef.id === 'mode-mystery' && match.mysteryHotPlayerOffer) {
      return 'Finish picking the Hot Player from the Mystery Deck first.';
    }
    if (modeDef.id === 'mode-mystery' && match.powerFlip?.activeEvent) {
      return 'Finish the active Power Flip event first.';
    }
    if (match.snatch?.pending) return SNATCH_BUSY_MESSAGE;

    if (msg.type === 'SOCCER_POWER') {
      return 'Activate Power Cards manually using the Power Card panel.';
    }

    // Canonical Bonus Power Card Activation (Goldman, Chemistry, 10+, EuroGlory, World Champions)
    if (msg.type === 'SOCCER_ACTIVATE_BONUS_POWER') {
      if (modeDef.id === 'mode-auction') {
        const auc = match.auctionData;
        if (!auc || auc.activeLot || auc.nominatorSeatIndex !== seatIndex) {
          return 'Power Cards can only be used on your turn when choosing a player to bid.';
        }
      } else if (modeDef.id === 'mode-trivia') {
        const trv = match.triviaData;
        if (
          !trv ||
          match.activeSeatIndex !== seatIndex ||
          (trv.turnPhase !== 'QUESTION_SELECTION' && trv.turnPhase !== 'DIFFICULTY_SELECTION')
        ) {
          return 'Activate Power Cards on your turn before you pick a question.';
        }
      } else if (modeDef.id !== 'mode-mystery' && match.activeSeatIndex !== seatIndex) {
        return 'Activate Power Cards on your turn.';
      }
      const res = activateBonusPowerCard(
        msg.powerId,
        modeDef,
        match.league,
        sm.pitchSlots,
        frm,
        match.specialCard,
        powerState,
        match.turnNumber
      );
      if (!res.ok) return res.error ?? 'Power Card cannot be activated right now.';
      sm.powerState = res.nextPowerState;
      sm.powerBonusPts = res.nextPowerState.directBonusPointsTotal;
      const def = POWER_CARD_BY_ID[msg.powerId];
      if (modeDef.id === 'mode-trivia' && match.triviaData?.seatStats[seatIndex]) {
        match.triviaData.seatStats[seatIndex].powerCardsActivated += 1;
        match.triviaData.lastPublicOutcome = {
          id: `trv-out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          seatIndex,
          actorName,
          kind: 'POWER',
          message: `${actorName} activated ${def?.title ?? msg.powerId} (+${res.awardedBonus} PTS)!`,
          timestamp: Date.now(),
        };
      }
      this.recordSoccerTelemetry(room, match, seatIndex, 'ACTIVATE_BONUS_POWER', {
        powerId: msg.powerId,
        awardedBonus: res.awardedBonus,
      });
      match.logs.unshift(`${actorName} activated ${def?.title ?? msg.powerId} (+${res.awardedBonus} PTS)!`);
      match.logs = match.logs.slice(0, 14);
      if (modeDef.id === 'mode-auction') {
        this.lockAuctionSquadIfBroke(room, match, seatIndex);
      } else {
        this.checkAutoVictoryAfterSoccerAction(room, match, seatIndex, actorName);
      }
      return null;
    }

    // Canonical Trade Power Card Activation (Legend Trade, Countrymen, EliteSquad, AmericanCaptain, Savannah, Rising Sun)
    if (msg.type === 'SOCCER_EXECUTE_TRADE_POWER') {
      if (modeDef.id === 'mode-auction') {
        const auc = match.auctionData;
        if (!auc || auc.activeLot || auc.nominatorSeatIndex !== seatIndex) {
          return 'Power Cards can only be used on your turn when choosing a player to bid.';
        }
      } else if (modeDef.id === 'mode-trivia') {
        const trv = match.triviaData;
        if (
          !trv ||
          match.activeSeatIndex !== seatIndex ||
          (trv.turnPhase !== 'QUESTION_SELECTION' && trv.turnPhase !== 'DIFFICULTY_SELECTION')
        ) {
          return 'Activate Trade Power Cards on your turn before you pick a question.';
        }
      } else if (modeDef.id !== 'mode-mystery' && match.activeSeatIndex !== seatIndex) {
        return 'Activate Trade Power Cards on your turn.';
      }
      const target = sm.pitchSlots[msg.slotKey];
      if (!target) return 'Invalid pitch slot selected for trade.';

      const effectiveSpecial =
        modeDef.id === 'mode-mystery' && !sm.hotPlayerRevealed ? null : match.specialCard;
      const tradeUnavailablePool = this.buildSoccerUnavailablePool(
        room,
        match,
        seatIndex,
        true,
        true
      );
      const restrictToSelectedLeague = shouldRestrictLegendsToSelectedLeagueForPower(
        modeDef,
        match.league,
        msg.powerId
      );
      const ownCards = Object.values(sm.pitchSlots).filter((c): c is PlayerCard => c !== null);
      const eligibleLegends = getMatchingLegendsForReplacement(
        msg.powerId,
        msg.groupKey,
        target,
        match.league,
        ownCards,
        {
          restrictToSelectedLeague,
          unavailablePool: tradeUnavailablePool,
          specialCard: effectiveSpecial,
        }
      );
      const chosenLegend = eligibleLegends.find(
        (l) => l.variantId === msg.legendId || l.athleteId === msg.legendId
      );
      if (!chosenLegend) {
        return 'Selected player is no longer available or does not match position/league rules.';
      }

      const tradeRes = executeLegendaryTradePower(
        msg.powerId,
        msg.groupKey,
        msg.slotKey,
        chosenLegend,
        modeDef,
        match.league,
        sm.pitchSlots,
        frm,
        effectiveSpecial,
        powerState,
        match.turnNumber,
        tradeUnavailablePool
      );
      if (!tradeRes.ok) return tradeRes.error ?? 'Trade Power Card could not be executed.';

      if (modeDef.id === 'mode-mystery') {
        const tradeClearedShield = this.recordMysteryReplacement(sm, tradeRes.displacedCard);
        if (tradeClearedShield && tradeRes.displacedCard) {
          match.logs.unshift(
            `🛡️ ${actorName} traded away ${tradeRes.displacedCard.name} — their Shield is gone.`
          );
          match.logs = match.logs.slice(0, 14);
        }
      }
      sm.pitchSlots = tradeRes.nextPitchSlots;
      sm.powerState = tradeRes.nextPowerState;
      sm.usedLegendClubs = tradeRes.nextPowerState.usedTradeKeysByCard.LEGEND_TRADE ?? [];

      const chosenNormName = chosenLegend.name.trim().toLowerCase();
      if (modeDef.id === 'mode-auction' && match.auctionData) {
        const auc = match.auctionData;
        if (tradeRes.displacedCard) {
          delete auc.ownershipByAthleteId[tradeRes.displacedCard.athleteId];
          for (const pos of POSITIONS) {
            auc.auctionDecks[pos] = auc.auctionDecks[pos].filter(
              (c) => c.athleteId !== tradeRes.displacedCard!.athleteId
            );
          }
          // Cards exchanged via Trade Power Cards are discarded permanently from the game (never sent to discard bidding)
          this.retireAuctionCard(auc, tradeRes.displacedCard);
        }
        // Strip the claimed Legend from auction decks so it cannot be nominated again
        for (const pos of POSITIONS) {
          auc.auctionDecks[pos] = auc.auctionDecks[pos].filter(
            (c) =>
              c.athleteId !== chosenLegend.athleteId &&
              c.name.trim().toLowerCase() !== chosenNormName
          );
        }
        auc.ownershipByAthleteId[chosenLegend.athleteId] = seatIndex;
      } else if (modeDef.id === 'mode-trivia' && match.triviaData) {
        const trv = match.triviaData;
        trv.availablePool = trv.availablePool.filter(
          (c) =>
            c.athleteId !== chosenLegend.athleteId &&
            c.name.trim().toLowerCase() !== chosenNormName
        );
        if (tradeRes.displacedCard && !isLegendCard(tradeRes.displacedCard)) {
          if (!trv.availablePool.some((c) => c.athleteId === tradeRes.displacedCard!.athleteId)) {
            trv.availablePool.push(tradeRes.displacedCard);
          }
        }
        if (trv.seatStats[seatIndex]) {
          trv.seatStats[seatIndex].powerCardsActivated += 1;
        }
        const pDef = POWER_CARD_BY_ID[msg.powerId];
        trv.lastPublicOutcome = {
          id: `trv-out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          seatIndex,
          actorName,
          kind: 'POWER',
          incomingName: chosenLegend.name,
          outgoingName: tradeRes.displacedCard?.name ?? null,
          message: `${actorName} traded ${tradeRes.displacedCard?.name ?? 'player'} → ${chosenLegend.name} via ${pDef?.title ?? msg.powerId}!`,
          timestamp: Date.now(),
        };
      } else {
        // Strip the claimed Legend from Mystery/Classic decks so no duplicate can be drawn
        for (const pos of POSITIONS) {
          match.decks[pos] = match.decks[pos].filter(
            (c) =>
              c.athleteId !== chosenLegend.athleteId &&
              c.name.trim().toLowerCase() !== chosenNormName
          );
        }
        if (tradeRes.displacedCard) {
          match.discardPile.push(tradeRes.displacedCard);
        }
      }

      this.recordSoccerTelemetry(room, match, seatIndex, 'EXECUTE_TRADE_POWER', {
        powerId: msg.powerId,
        groupKey: msg.groupKey,
        slotKey: msg.slotKey,
        displacedId: tradeRes.displacedCard?.athleteId ?? null,
        incomingLegendId: chosenLegend.athleteId,
      });

      const def = POWER_CARD_BY_ID[msg.powerId];
      match.logs.unshift(
        `${actorName} activated ${def?.title ?? msg.powerId}: traded ${tradeRes.displacedCard?.name ?? 'player'} → ${chosenLegend.name}!`
      );
      if (modeDef.id === 'mode-auction') {
        const updatedPool = this.buildSoccerUnavailablePool(room, match, seatIndex, true);
        const updatedOwnCards = Object.values(sm.pitchSlots).filter(
          (c): c is PlayerCard => c !== null
        );
        const remainingLegends = getAllEligibleLegendsForPool(
          match.league,
          updatedOwnCards,
          match.specialCard ? [match.specialCard] : [],
          {
            restrictToSelectedLeague: shouldRestrictLegendsToSelectedLeague(
              modeDef,
              match.league
            ),
            unavailablePool: updatedPool,
            specialCard: null,
          }
        );
        if (remainingLegends.length === 0) {
          const scopeLabel = shouldRestrictLegendsToSelectedLeague(modeDef, match.league)
            ? match.league
            : 'Match';
          match.logs.unshift(`All ${scopeLabel} Legend cards for exchange are now finished!`);
        }
      }
      match.logs = match.logs.slice(0, 14);
      if (this.checkAndHandleHotPlayerReveal(room, match, seatIndex, actorName, frm, sm)) {
        return null;
      }
      if (modeDef.id === 'mode-auction') {
        this.lockAuctionSquadIfBroke(room, match, seatIndex);
      } else {
        this.checkAutoVictoryAfterSoccerAction(room, match, seatIndex, actorName);
      }
      return null;
    }

    // Legacy SOCCER_LEGEND_TRADE fallback routed cleanly through canonical LEGEND_TRADE engine
    if (msg.type === 'SOCCER_LEGEND_TRADE') {
      if (modeDef.id !== 'mode-auction' && match.activeSeatIndex !== seatIndex) {
        return 'Sign Legends on your turn.';
      }
      const target = sm.pitchSlots[msg.slotKey];
      if (!target) return 'Invalid pitch slot.';
      const groupKey = target.club.trim().toLowerCase();
      return this.handleSoccerAction(room, match, seatIndex, {
        type: 'SOCCER_EXECUTE_TRADE_POWER',
        powerId: 'LEGEND_TRADE',
        groupKey,
        slotKey: msg.slotKey,
        legendId: msg.legendId,
      });
    }

    // Auction Mode is simultaneous live bidding: any eligible manager can bid, pass, slot a won player,
    // or lock their squad.
    if (modeDef.id === 'mode-auction') {
      const auc = match.auctionData;
      if (!auc) return 'Auction state unavailable.';

      if (msg.type === 'AUCTION_SET_FORMATION') {
        return 'Team formations are randomized and locked in Auction Mode.';
      }

      if (msg.type === 'AUCTION_TRANSFER_ROULETTE_ACTIVATE') {
        return this.handleAuctionTransferRouletteActivate(room, match, seatIndex, actorName);
      }

      if (msg.type === 'AUCTION_TRANSFER_ROULETTE_CONFIRM') {
        return this.handleAuctionTransferRouletteConfirm(room, match, seatIndex, actorName, msg);
      }

      if (msg.type === 'AUCTION_TRANSFER_ROULETTE_SKIP') {
        return this.handleAuctionTransferRouletteSkip(room, match, seatIndex, actorName, msg);
      }

      if (msg.type === 'AUCTION_NOMINATE_PLAYER') {
        if (auc.activeLot) {
          return 'Finish the current auction lot before nominating a new player.';
        }
        if (seatIndex !== auc.nominatorSeatIndex) {
          const nomName =
            room.seats.find((s) => s.seatIndex === auc.nominatorSeatIndex)?.displayName ?? 'Manager';
          return `Wait for ${nomName} to pick a player for auction.`;
        }
        const nominationsLimit = normalizeAuctionNominations(auc.config.nominationsPerParticipant);
        if (!auc.nominationsUsedBySeat) auc.nominationsUsedBySeat = {};
        const nominationsUsed = auc.nominationsUsedBySeat[seatIndex] ?? 0;
        if (nominationsUsed >= nominationsLimit) {
          return `You have used all ${nominationsLimit} nominations for this match.`;
        }

        let foundPos: Position | null = null;
        let foundIdx = -1;
        let chosenCard: PlayerCard | null = null;
        let fromDiscardIdx = -1;
        let basePrice = 0;

        for (const pos of POSITIONS) {
          const idx = auc.auctionDecks[pos].findIndex((c) => c.athleteId === msg.athleteId);
          if (idx >= 0) {
            foundPos = pos;
            foundIdx = idx;
            chosenCard = auc.auctionDecks[pos][idx];
            basePrice = getPlayerMarketPrice(chosenCard, auc.config);
            break;
          }
        }

        if (!chosenCard) {
          const dIdx = auc.discardMarket.findIndex((d) => d.player.athleteId === msg.athleteId);
          if (dIdx >= 0) {
            fromDiscardIdx = dIdx;
            chosenCard = auc.discardMarket[dIdx].player;
            foundPos = chosenCard.position;
            basePrice = getPlayerMinDiscardPrice(chosenCard, auc.config);
          }
        }

        if (!chosenCard || !foundPos) {
          return 'That player is no longer available in the auction pool.';
        }
        if (isLegendCard(chosenCard)) {
          return 'Legends are strictly trade-only via Power Cards and cannot be auctioned.';
        }
        if (!hasPlaceForPlayer(sm.pitchSlots, chosenCard)) return OVERSEAS_LIMIT_MESSAGE;
        if (fromDiscardIdx >= 0) {
          if (chosenCard.athleteId in auc.ownershipByAthleteId) {
            auc.discardMarket.splice(fromDiscardIdx, 1);
            return 'That player is already owned by another manager.';
          }
        } else if (this.isAuctionCardRetiredOrOwned(auc, match, chosenCard)) {
          auc.auctionDecks[foundPos].splice(foundIdx, 1);
          return 'That player is already owned or retired.';
        }

        const myCoins = sm.coins ?? 0;
        if (myCoins < basePrice) {
          return `You need at least ${basePrice} coins to start the bid for ${chosenCard.name}.`;
        }

        // The opener starts at the minimum unless they choose to open higher
        const openingBid = msg.openingBid === undefined ? basePrice : Math.round(Number(msg.openingBid));
        if (!Number.isFinite(openingBid) || openingBid < basePrice) {
          return `Minimum bid is ${basePrice} coins.`;
        }
        if (openingBid > myCoins) {
          return 'You do not have enough coins for that opening bid.';
        }

        // Remove chosen player from its source pool so it never repeats
        if (fromDiscardIdx >= 0) {
          auc.discardMarket.splice(fromDiscardIdx, 1);
        } else if (foundIdx >= 0) {
          auc.auctionDecks[foundPos].splice(foundIdx, 1);
        }
        auc.nominationsUsedBySeat[seatIndex] = nominationsUsed + 1;

        // Lock next sequential regular turn before bidding & any chained discard bids resolve
        auc.pendingNextRegularTurnSeatIndex = this.findNextActiveAuctionNominator(
          room,
          auc,
          seatIndex
        );

        const activeSeatIndices = this.getActiveAuctionSeatIndices(room, auc);
        auc.lotCounter += 1;
        const now = Date.now();
        auc.activeLot = {
          lotId: `lot-${auc.lotCounter}-${chosenCard.athleteId}`,
          lotNumber: auc.lotCounter,
          source: fromDiscardIdx >= 0 ? 'OPEN_DISCARD' : 'RANDOM_DECK',
          phase: 'BIDDING',
          player: chosenCard,
          basePrice,
          minIncrement: AUCTION_BID_INCREMENT,
          currentBid: openingBid,
          highestBidderSeat: seatIndex,
          highestBidderName: actorName,
          excludedSeatIndex: null,
          excludedSeatName: null,
          nominatedBySeat: seatIndex,
          nominatedPosition: foundPos,
          eligibleSeatIndices: activeSeatIndices,
          passedSeatIndices: [],
          activeBidderSeatIndex: null,
          bidTurnStartedAt: now,
          bidTurnExpiresAt: now + AUCTION_BID_TURN_SECONDS * 1000,
          bidTurnDurationSec: AUCTION_BID_TURN_SECONDS,
          bidHistory: [
            {
              seatIndex,
              displayName: actorName,
              amount: openingBid,
              timestamp: now,
            },
          ],
          winnerSeatIndex: null,
          openedAt: now,
          lastBidAt: now,
        };

        this.recordSoccerTelemetry(room, match, seatIndex, 'AUCTION_NOMINATE_PLAYER', {
          position: foundPos,
          fromDiscard: fromDiscardIdx >= 0,
          lotId: auc.activeLot.lotId,
          athleteId: chosenCard.athleteId,
          basePrice,
        });
        const posLabel = getPositionLabel(foundPos, isCricketLeague(match.league));
        match.logs.unshift(
          `${actorName} brought up ${chosenCard.name} (${posLabel} · ${chosenCard.club}) — Opening Bid ${openingBid}C! Rivals have ${AUCTION_BID_TURN_SECONDS}s each to raise or pass.`
        );
        match.logs = match.logs.slice(0, 14);

        this.resolveActiveAuctionLotIfReady(room, match, seatIndex);
        return null;
      }

      if (msg.type === 'AUCTION_DIRECT_PURCHASE') {
        if (auc.activeLot) {
          return 'Finish the current auction lot before making a direct purchase.';
        }
        if (seatIndex !== auc.nominatorSeatIndex) {
          const nomName =
            room.seats.find((s) => s.seatIndex === auc.nominatorSeatIndex)?.displayName ?? 'Manager';
          return `Wait for ${nomName} to finish their turn before making a direct purchase.`;
        }
        if (sm.directPurchaseUsed) {
          return 'You have already used your 1 Direct Purchase for this match.';
        }

        let foundPos: Position | null = null;
        let foundIdx = -1;
        let chosenCard: PlayerCard | null = null;
        let fromDiscardIdx = -1;

        for (const pos of POSITIONS) {
          const idx = auc.auctionDecks[pos].findIndex((c) => c.athleteId === msg.athleteId);
          if (idx >= 0) {
            foundPos = pos;
            foundIdx = idx;
            chosenCard = auc.auctionDecks[pos][idx];
            break;
          }
        }

        if (!chosenCard) {
          const dIdx = auc.discardMarket.findIndex((d) => d.player.athleteId === msg.athleteId);
          if (dIdx >= 0) {
            fromDiscardIdx = dIdx;
            chosenCard = auc.discardMarket[dIdx].player;
            foundPos = chosenCard.position;
          }
        }

        if (!chosenCard || !foundPos) {
          return 'That player is no longer available in the auction pool.';
        }
        if (isLegendCard(chosenCard)) {
          return 'Legends are not available for Direct Purchase.';
        }
        if (!hasPlaceForPlayer(sm.pitchSlots, chosenCard)) return OVERSEAS_LIMIT_MESSAGE;

        const directPrice = getPlayerDirectPurchasePrice(chosenCard);
        if (directPrice === null) {
          return 'This card tier is not available for Direct Purchase.';
        }

        if (fromDiscardIdx >= 0) {
          if (chosenCard.athleteId in auc.ownershipByAthleteId) {
            auc.discardMarket.splice(fromDiscardIdx, 1);
            return 'That player is already owned by another manager.';
          }
        } else if (this.isAuctionCardRetiredOrOwned(auc, match, chosenCard)) {
          auc.auctionDecks[foundPos].splice(foundIdx, 1);
          return 'That player is already owned or retired.';
        }

        const myCoins = sm.coins ?? 0;
        if (myCoins < directPrice) {
          return `You need ${directPrice} coins for a Direct Purchase of ${chosenCard.name}.`;
        }

        // Remove chosen player from its source pool so it never repeats
        if (fromDiscardIdx >= 0) {
          auc.discardMarket.splice(fromDiscardIdx, 1);
        } else if (foundIdx >= 0) {
          auc.auctionDecks[foundPos].splice(foundIdx, 1);
        }

        sm.coins = Math.max(0, myCoins - directPrice);
        sm.directPurchaseUsed = true;

        // Lock next sequential regular turn before slot assignment & any chained discard bids resolve
        auc.pendingNextRegularTurnSeatIndex = this.findNextActiveAuctionNominator(
          room,
          auc,
          seatIndex
        );

        auc.lotCounter += 1;
        const now = Date.now();
        auc.activeLot = {
          lotId: `direct-${auc.lotCounter}-${chosenCard.athleteId}`,
          lotNumber: auc.lotCounter,
          source: fromDiscardIdx >= 0 ? 'OPEN_DISCARD' : 'RANDOM_DECK',
          phase: 'ASSIGN_SLOT',
          player: chosenCard,
          basePrice: directPrice,
          minIncrement: AUCTION_BID_INCREMENT,
          currentBid: directPrice,
          highestBidderSeat: seatIndex,
          highestBidderName: actorName,
          excludedSeatIndex: null,
          excludedSeatName: null,
          nominatedBySeat: seatIndex,
          nominatedPosition: foundPos,
          eligibleSeatIndices: [seatIndex],
          passedSeatIndices: [],
          activeBidderSeatIndex: null,
          bidTurnStartedAt: now,
          bidTurnExpiresAt: now,
          bidTurnDurationSec: AUCTION_BID_TURN_SECONDS,
          bidHistory: [
            {
              seatIndex,
              displayName: actorName,
              amount: directPrice,
              timestamp: now,
            },
          ],
          winnerSeatIndex: seatIndex,
          openedAt: now,
          lastBidAt: now,
        };

        this.recordSoccerTelemetry(room, match, seatIndex, 'AUCTION_DIRECT_PURCHASE', {
          position: foundPos,
          fromDiscard: fromDiscardIdx >= 0,
          lotId: auc.activeLot.lotId,
          athleteId: chosenCard.athleteId,
          directPrice,
        });

        const posLabel = getPositionLabel(foundPos, isCricketLeague(match.league));
        const seatObj = room.seats.find((s) => s.seatIndex === seatIndex);
        if (seatObj?.isBot) {
          const bestSlot =
            Object.keys(sm.pitchSlots).find(
              (k) =>
                extractSlotPositionFromKey(k) === chosenCard!.position &&
                fitsOverseasLimit(Object.values(sm.pitchSlots), sm.pitchSlots[k], chosenCard!)
            ) ?? null;
          if (bestSlot) {
            this.completeWonAuctionSlotAssignment(room, match, seatIndex, bestSlot);
          }
        } else {
          match.logs.unshift(
            `DIRECT BUY! ${actorName} bought ${chosenCard.name} (${posLabel}) for ${directPrice}C (no bidding) — select a ${posLabel} slot on your pitch!`
          );
          match.logs = match.logs.slice(0, 14);
        }
        return null;
      }

      if (msg.type === 'AUCTION_PICK_DECK') {
        if (auc.activeLot) {
          return 'Finish the current auction lot before picking a new position deck.';
        }
        if (seatIndex !== auc.nominatorSeatIndex) {
          const nomName =
            room.seats.find((s) => s.seatIndex === auc.nominatorSeatIndex)?.displayName ?? 'Manager';
          return `Wait for ${nomName} to pick a position deck.`;
        }
        const nominationsLimit = normalizeAuctionNominations(auc.config.nominationsPerParticipant);
        if (!auc.nominationsUsedBySeat) auc.nominationsUsedBySeat = {};
        const nominationsUsed = auc.nominationsUsedBySeat[seatIndex] ?? 0;
        if (nominationsUsed >= nominationsLimit) {
          return `You have used all ${nominationsLimit} nominations for this match.`;
        }
        if (!POSITIONS.includes(msg.position)) {
          return 'Invalid position deck.';
        }
        const deck = auc.auctionDecks[msg.position];
        const activeSeatIndices = this.getActiveAuctionSeatIndices(room, auc);
        let nextCard: PlayerCard | undefined;
        while (deck.length > 0) {
          const candidate = deck.shift()!;
          if (isLegendCard(candidate)) continue;
          if (this.isAuctionCardRetiredOrOwned(auc, match, candidate)) continue;
          const candidateBase = getPlayerMarketPrice(candidate, auc.config);
          const anyCanAfford = activeSeatIndices.some((idx) =>
            this.canSeatBid(match, idx, candidate, candidateBase)
          );
          if (!anyCanAfford) {
            this.retireAuctionCard(auc, candidate);
            continue;
          }
          nextCard = candidate;
          break;
        }
        if (!nextCard) {
          return `No affordable cards left in the ${getPositionLabel(msg.position, isCricketLeague(match.league))} deck. Pick another position deck.`;
        }

        // Lock next sequential regular turn before bidding & any chained discard bids resolve
        auc.nominationsUsedBySeat[seatIndex] = nominationsUsed + 1;
        auc.pendingNextRegularTurnSeatIndex = this.findNextActiveAuctionNominator(
          room,
          auc,
          seatIndex
        );

        const basePrice = getPlayerMarketPrice(nextCard, auc.config);
        const lotCard = nextCard;
        const autoPassed = activeSeatIndices.filter((idx) => !this.canSeatBid(match, idx, lotCard, basePrice));
        auc.lotCounter += 1;
        const now = Date.now();
        const firstBidder = autoPassed.includes(seatIndex)
          ? activeSeatIndices.find((idx) => !autoPassed.includes(idx)) ?? null
          : seatIndex;
        auc.activeLot = {
          lotId: `lot-${auc.lotCounter}-${nextCard.athleteId}`,
          lotNumber: auc.lotCounter,
          source: 'RANDOM_DECK',
          phase: 'BIDDING',
          player: nextCard,
          basePrice,
          minIncrement: AUCTION_BID_INCREMENT,
          currentBid: 0,
          highestBidderSeat: null,
          highestBidderName: null,
          excludedSeatIndex: null,
          excludedSeatName: null,
          nominatedBySeat: seatIndex,
          nominatedPosition: msg.position,
          eligibleSeatIndices: activeSeatIndices,
          passedSeatIndices: autoPassed,
          activeBidderSeatIndex: firstBidder,
          bidTurnStartedAt: now,
          bidTurnExpiresAt: now + AUCTION_BID_TURN_SECONDS * 1000,
          bidTurnDurationSec: AUCTION_BID_TURN_SECONDS,
          bidHistory: [],
          winnerSeatIndex: null,
          openedAt: now,
          lastBidAt: now,
        };
        this.recordSoccerTelemetry(room, match, seatIndex, 'AUCTION_PICK_DECK', {
          position: msg.position,
          lotId: auc.activeLot.lotId,
          athleteId: nextCard.athleteId,
          basePrice,
        });
        const posLabel = getPositionLabel(msg.position, isCricketLeague(match.league));
        match.logs.unshift(
          `${actorName} picked ${posLabel} Deck → LOT #${auc.lotCounter}: ${nextCard.name} (${getCardRarityKey(nextCard)} · ${nextCard.club}) — Start Bid ${basePrice}C!`
        );
        match.logs = match.logs.slice(0, 14);
        return null;
      }

      if (msg.type === 'AUCTION_PLACE_BID') {
        const lot = auc.activeLot;
        if (!lot || lot.phase !== 'BIDDING') {
          return 'No active auction lot is open for bidding right now.';
        }
        if (lot.excludedSeatIndex === seatIndex) {
          return 'You threw this player into Open Discard — only opponents can bid on it.';
        }
        if (!lot.eligibleSeatIndices.includes(seatIndex)) {
          return 'You are not eligible to bid on this lot.';
        }
        if (lot.passedSeatIndices.includes(seatIndex)) {
          return 'You already passed on this player.';
        }
        if (lot.highestBidderSeat === seatIndex) {
          return 'You already hold the highest bid on this player.';
        }
        if (lot.activeBidderSeatIndex !== null && lot.activeBidderSeatIndex !== seatIndex) {
          const activeName =
            room.seats.find((s) => s.seatIndex === lot.activeBidderSeatIndex)?.displayName ??
            'Manager';
          return `Wait for ${activeName}'s 10s bid turn.`;
        }

        const amount = Math.round(Number(msg.amount));
        if (!Number.isFinite(amount) || amount <= 0) {
          return 'Enter a valid coin bid amount.';
        }
        const minRequired =
          lot.highestBidderSeat === null ? lot.basePrice : lot.currentBid + lot.minIncrement;
        if (amount < minRequired) {
          return `Minimum bid is ${minRequired} coins.`;
        }
        const myCoins = sm.coins ?? 0;
        if (amount > myCoins) {
          return `Insufficient coins (${myCoins} available, ${amount} required).`;
        }

        lot.currentBid = amount;
        lot.highestBidderSeat = seatIndex;
        lot.highestBidderName = actorName;
        lot.lastBidAt = Date.now();
        lot.bidHistory.unshift({
          seatIndex,
          displayName: actorName,
          amount,
          timestamp: lot.lastBidAt,
        });
        lot.bidHistory = lot.bidHistory.slice(0, 16);

        this.recordSoccerTelemetry(room, match, seatIndex, 'AUCTION_PLACE_BID', {
          lotId: lot.lotId,
          source: lot.source,
          athleteId: lot.player.athleteId,
          amount,
        });
        match.logs.unshift(`${actorName} raised bid to ${amount}C for ${lot.player.name}!`);
        match.logs = match.logs.slice(0, 14);

        this.resolveActiveAuctionLotIfReady(room, match, seatIndex);
        return null;
      }

      if (msg.type === 'AUCTION_PASS_BID') {
        const lot = auc.activeLot;
        if (!lot || lot.phase !== 'BIDDING') {
          return 'No active auction lot to pass on.';
        }
        if (lot.excludedSeatIndex === seatIndex) {
          return 'You threw this card — waiting for opponents to finish bidding.';
        }
        if (lot.highestBidderSeat === seatIndex) {
          return 'You are currently winning the bid and cannot pass.';
        }
        if (lot.activeBidderSeatIndex !== null && lot.activeBidderSeatIndex !== seatIndex) {
          const activeName =
            room.seats.find((s) => s.seatIndex === lot.activeBidderSeatIndex)?.displayName ??
            'Manager';
          return `Wait for ${activeName}'s 10s bid turn.`;
        }
        if (!lot.passedSeatIndices.includes(seatIndex)) {
          lot.passedSeatIndices.push(seatIndex);
          this.recordSoccerTelemetry(room, match, seatIndex, 'AUCTION_PASS_BID', {
            lotId: lot.lotId,
            athleteId: lot.player.athleteId,
          });
          match.logs.unshift(`${actorName} passed on ${lot.player.name}.`);
          match.logs = match.logs.slice(0, 14);
        }
        this.resolveActiveAuctionLotIfReady(room, match, seatIndex);
        return null;
      }

      if (msg.type === 'AUCTION_HIJACK') {
        const lot = auc.activeLot;
        if (!lot || lot.phase !== 'BIDDING') {
          return 'No active auction lot is open for Hijack.';
        }
        const check = this.getSeatHijackDisabledReason(room, match, auc, seatIndex);
        if (check.reason || check.price === null) {
          return check.reason ?? 'Hijack is not available for this player.';
        }
        if (!auc.secretHijacks) auc.secretHijacks = {};
        if (!auc.secretHijacks[lot.lotId]) auc.secretHijacks[lot.lotId] = [];
        auc.hijackSeq = (auc.hijackSeq ?? 0) + 1;
        auc.secretHijacks[lot.lotId].push({
          seatIndex,
          price: check.price,
          activatedAt: Date.now(),
          order: auc.hijackSeq,
        });

        // Appear identically as Passed to every opponent — zero leaks in logs, telemetry count, or activeLot!
        if (!lot.passedSeatIndices.includes(seatIndex)) {
          lot.passedSeatIndices.push(seatIndex);
        }
        this.recordSoccerTelemetry(room, match, seatIndex, 'AUCTION_PASS_BID', {
          lotId: lot.lotId,
          athleteId: lot.player.athleteId,
        });
        match.logs.unshift(`${actorName} passed on ${lot.player.name}.`);
        match.logs = match.logs.slice(0, 14);

        const contenders = lot.eligibleSeatIndices.filter(
          (idx) => !lot.passedSeatIndices.includes(idx)
        );
        const shouldSettle =
          lot.activeBidderSeatIndex === seatIndex ||
          contenders.length === 0 ||
          (lot.highestBidderSeat !== null &&
            contenders.length === 1 &&
            contenders[0] === lot.highestBidderSeat);

        if (shouldSettle) {
          this.resolveActiveAuctionLotIfReady(room, match, seatIndex);
        }
        return null;
      }

      if (msg.type === 'AUCTION_BUY_MARKET' || msg.type === 'AUCTION_BUY_DISCARD') {
        return 'Direct purchases are disabled in Auction Mode — bring up a player to start live bidding.';
      }

      if (msg.type === 'AUCTION_PASS_TURN') {
        if (auc.activeLot) {
          return 'Finish the active discard bidding round before ending your turn.';
        }
        if (seatIndex !== auc.nominatorSeatIndex) {
          const turnName =
            room.seats.find((s) => s.seatIndex === auc.nominatorSeatIndex)?.displayName ?? 'Manager';
          return `Wait for ${turnName}'s regular turn.`;
        }
        this.recordSoccerTelemetry(room, match, seatIndex, 'AUCTION_PASS_TURN', {
          coins: sm.coins ?? 0,
        });
        match.logs.unshift(`${actorName} ended their turn without making a purchase.`);
        match.logs = match.logs.slice(0, 14);
        auc.pendingNextRegularTurnSeatIndex = this.findNextActiveAuctionNominator(
          room,
          auc,
          seatIndex
        );
        match.turnNumber += 1;
        this.openNextAuctionLot(room, match, true);
        return null;
      }

      if (msg.type === 'AUCTION_ASSIGN_WON_CARD') {
        return this.completeWonAuctionSlotAssignment(room, match, seatIndex, msg.slotKey);
      }

      if (msg.type === 'AUCTION_LOCK_SQUAD') {
        const lot = auc.activeLot;
        if (sm.transferRouletteSession) return 'Choose one of your Roulette players first.';
        if (this.getSeatReservedHijackCoins(auc, seatIndex) > 0) {
          return 'Wait for the current bidding round to finish before locking your squad.';
        }
        if (lot?.phase === 'ASSIGN_SLOT' && lot.winnerSeatIndex === seatIndex) return 'Place your new player first.';
        if (lot?.phase === 'BIDDING' && lot.highestBidderSeat === seatIndex) {
          return 'You lead the bidding. Lock after this player.';
        }
        this.lockAuctionSquad(room, match, seatIndex, 'locked their squad.');
        return null;
      }

      return 'Unsupported Auction Mode action. Place a bid, pass, use Power Cards, or lock your squad.';
    }

    if (modeDef.id === 'mode-mystery' && (msg.type === 'SOCCER_DRAW' || msg.type === 'SOCCER_TAKE_DISCARD')) {
      return `Use Mystery Draft to grab your ${DRAFT_PICKS_PER_PLAYER} clued cards.`;
    }
    if (
      match.activeSeatIndex !== seatIndex &&
      !(modeDef.id === 'mode-mystery' && msg.type === 'SOCCER_CALL_GAME_UP')
    ) {
      return 'Wait for your turn.';
    }

    if (msg.type === 'SOCCER_DRAW') {
      if (modeDef.id === 'mode-mystery') {
        return `Use Mystery Draft to grab your ${DRAFT_PICKS_PER_PLAYER} clued cards.`;
      }
      if (match.phase !== 'DRAW') return 'Finish swapping or throwing your drawn card first.';
      const deck = match.decks[msg.position];
      if (!deck) return 'Invalid deck.';
      if (deck.length === 0) {
        match.logs.unshift(`${actorName} drew from empty ${msg.position} deck — Match Ended!`);
        this.finishSoccerMatch(room, match, 'ENDED_EMPTY_DECK', null, `${msg.position} Deck Emptied`);
        return null;
      }
      sm.drawnCard = deck.pop()!;
      sm.pickedFromDiscardId = null;
      match.phase = 'SWAP_OR_THROW';
      this.recordSoccerTelemetry(room, match, seatIndex, 'DRAW_DECK', {
        position: msg.position,
        cardId: sm.drawnCard.athleteId,
        rarity: getCardRarityKey(sm.drawnCard),
      });
      match.logs.unshift(`${actorName} drew a ${msg.position} card.`);
      match.logs = match.logs.slice(0, 14);
      return null;
    }

    if (msg.type === 'SOCCER_TAKE_DISCARD') {
      if (modeDef.id === 'mode-mystery') {
        return 'Discarded cards are permanently out for the game in Mystery Draft.';
      }
      if (match.phase !== 'DRAW' || match.discardPile.length === 0) return 'No thrown card available.';
      const top = match.discardPile[match.discardPile.length - 1];
      const otherSquadsPool = this.buildSoccerUnavailablePool(room, match, seatIndex, false);
      if (isCardInUnavailablePool(top, otherSquadsPool)) {
        return `${top.name} cannot be claimed because that player is unavailable in this match.`;
      }
      // A claimed card has to go into the squad
      if (!hasPlaceForPlayer(sm.pitchSlots, top)) return OVERSEAS_LIMIT_MESSAGE;
      if (!canEnterSquad(sm.pitchSlots, top)) return `${top.name} has no free place in your squad.`;
      match.discardPile.pop();
      match.mysteryTurnOffer = null;
      sm.drawnCard = top;
      sm.pickedFromDiscardId = top.variantId;
      match.phase = 'SWAP_OR_THROW';
      this.recordSoccerTelemetry(room, match, seatIndex, 'TAKE_DISCARD', {
        cardId: top.athleteId,
        rarity: getCardRarityKey(top),
      });
      match.logs.unshift(`${actorName} picked thrown ${top.name} (${top.club}).`);
      match.logs = match.logs.slice(0, 14);
      return null;
    }

    if (msg.type === 'SOCCER_SWAP_SLOT') {
      if (match.phase !== 'SWAP_OR_THROW' || !sm.drawnCard) return 'Draw a card first.';
      if (!(msg.slotKey in sm.pitchSlots)) return 'Invalid squad slot.';
      const [slotPos] = msg.slotKey.split('-');
      if (slotPos !== sm.drawnCard.position) {
        return `${sm.drawnCard.name} (${sm.drawnCard.position}) cannot go into ${slotPos}.`;
      }
      if (
        match.specialCard &&
        (sm.drawnCard.athleteId === match.specialCard.athleteId ||
          sm.drawnCard.name.trim().toLowerCase() === match.specialCard.name.trim().toLowerCase())
      ) {
        return `${sm.drawnCard.name} is the designated Hot Player and cannot be fielded.`;
      }
      const dupOwn = Object.entries(sm.pitchSlots).some(
        ([k, c]) =>
          k !== msg.slotKey &&
          c &&
          (c.athleteId === sm.drawnCard!.athleteId ||
            c.name.trim().toLowerCase() === sm.drawnCard!.name.trim().toLowerCase())
      );
      if (dupOwn) return `${sm.drawnCard.name} is already in your XI (no duplicate players).`;
      const otherSquadsPool = this.buildSoccerUnavailablePool(room, match, seatIndex, false);
      if (isCardInUnavailablePool(sm.drawnCard, otherSquadsPool)) {
        return `${sm.drawnCard.name} is already held in another participant's squad.`;
      }

      const incoming = sm.drawnCard;
      const displaced = sm.pitchSlots[msg.slotKey];
      if (!fitsOverseasLimit(Object.values(sm.pitchSlots), displaced, incoming)) return OVERSEAS_LIMIT_MESSAGE;
      if (modeDef.id === 'mode-mystery') {
        const swapClearedShield = this.recordMysteryReplacement(sm, displaced);
        if (swapClearedShield && displaced) {
          match.logs.unshift(`🛡️ ${actorName} swapped out ${displaced.name} — their Shield is gone.`);
        }
      }
      sm.pitchSlots[msg.slotKey] = incoming;
      if (displaced) match.discardPile.push(displaced);
      this.recordSoccerTelemetry(room, match, seatIndex, 'SWAP_SLOT', {
        slotKey: msg.slotKey,
        incomingId: incoming.athleteId,
        incomingRarity: getCardRarityKey(incoming),
        displacedId: displaced?.athleteId ?? null,
        displacedRarity: displaced ? getCardRarityKey(displaced) : null,
      });
      match.logs.unshift(`${actorName} swapped ${incoming.name} and threw ${displaced?.name ?? 'card'}.`);
      match.logs = match.logs.slice(0, 14);
      sm.drawnCard = null;
      sm.pickedFromDiscardId = null;

      // Mystery Mode: unlocking 5+ Gold+ immediately reveals Hot Player & transfers turn!
      if (this.checkAndHandleHotPlayerReveal(room, match, seatIndex, actorName, frm, sm)) {
        return null;
      }

      // Immediate post-swap automatic victory check (100P KO in Mystery Mode)
      if (this.checkAutoVictoryAfterSoccerAction(room, match, seatIndex, actorName)) {
        return null;
      }

      this.advanceSoccerTurn(room, match);
      return null;
    }

    if (msg.type === 'SOCCER_THROW_DRAWN') {
      if (match.phase !== 'SWAP_OR_THROW' || !sm.drawnCard) return 'No drawn card to throw.';
      if (sm.pickedFromDiscardId === sm.drawnCard.variantId && canEnterSquad(sm.pitchSlots, sm.drawnCard)) {
        return 'Cannot throw back the exact card you just claimed from Discard.';
      }
      this.recordSoccerTelemetry(room, match, seatIndex, 'THROW_CARD', {
        cardId: sm.drawnCard.athleteId,
        rarity: getCardRarityKey(sm.drawnCard),
      });
      match.discardPile.push(sm.drawnCard);
      match.logs.unshift(`${actorName} threw ${sm.drawnCard.name} (${sm.drawnCard.club}).`);
      match.logs = match.logs.slice(0, 14);
      sm.drawnCard = null;
      sm.pickedFromDiscardId = null;
      if (this.checkAndHandleHotPlayerReveal(room, match, seatIndex, actorName, frm, sm)) {
        return null;
      }
      this.advanceSoccerTurn(room, match);
      return null;
    }

    if (msg.type === 'SOCCER_CALL_GAME_UP') {
      if (match.phase !== 'DRAW' && match.phase !== 'SWAP_OR_THROW') {
        return 'Match has already ended.';
      }
      if (modeDef.id === 'mode-mystery') {
        const qSnap = this.evaluateSeatQuestObjective(match, modeDef, sm, frm, powerState);
        if (!qSnap?.completed) {
          return `Meet all ${qSnap?.name ?? 'Quest'} requirements and required Hot Teammates before calling Final Whistle.`;
        }
        const label = 'Final Whistle';
        this.recordSoccerTelemetry(room, match, seatIndex, 'CALL_FINAL_WHISTLE', {
          victoryType: 'FINAL_WHISTLE',
          questObjectiveId: match.questObjectiveId ?? null,
          bonusPoints: QUEST_FINAL_WHISTLE_BONUS,
        });
        match.logs.unshift(`${actorName} called Final Whistle (+${QUEST_FINAL_WHISTLE_BONUS} PTS)!`);
        match.logs = match.logs.slice(0, 14);
        this.finishSoccerMatch(room, match, 'ENDED_GAME_UP', seatIndex, label);
        return null;
      }
      const tradePool = this.buildSoccerUnavailablePool(room, match, seatIndex, true);
      const myMysteryObj = this.evaluateSeatMysteryObjective(match, modeDef, sm, frm, powerState, room);
      const res = resolveMatchVictory({
        pitchSlots: sm.pitchSlots,
        formation: frm,
        mode: modeDef,
        league: match.league,
        specialCard: match.specialCard,
        powerState,
        requestedAction: 'CALL_FINAL_WHISTLE',
        unavailablePool: tradePool,
        hotPlayerUnlocked: sm.hotPlayerRevealed,
        mysteryFinalObjectivePassed: myMysteryObj?.passed,
      });
      if (!res.shouldEndMatch || !res.victoryType) {
        return `Complete all mandatory ${modeDef.title} objectives simultaneously in a legal 11-player XI before calling Final Whistle.`;
      }
      const phase = mapVictoryTypeToSoccerPhase(res.victoryType);
      const bonusTxt = modeDef.id === 'mode-balance' ? '+20 PTS' : '+15 PTS';
      const label =
        res.victoryType === 'KO_100'
          ? modeDef.id === 'mode-balance'
            ? '85-Point Knockout'
            : `${modeDef.koThreshold ?? 100}-Point Knockout`
          : 'Final Whistle';
      this.recordSoccerTelemetry(room, match, seatIndex, 'CALL_FINAL_WHISTLE', {
        victoryType: res.victoryType,
        totalMatchPoints: res.score.totalMatchPoints,
      });
      match.logs.unshift(`${actorName} called ${label} (${bonusTxt})!`);
      match.logs = match.logs.slice(0, 14);
      this.finishSoccerMatch(room, match, phase, seatIndex, label);
      return null;
    }

    if (msg.type === 'SOCCER_CALL_POWER_FINISH') {
      return 'Complete mode objectives to call Final Whistle or reach the Knockout point threshold.';
    }

    if (msg.type === 'SOCCER_CALL_KNOCKOUT') {
      if (modeDef.id === 'mode-mystery') {
        return 'Knockout endings are disabled in Mystery Mode. Keep building your highest-scoring qualified squad until Full Time.';
      }
      const tradePool = this.buildSoccerUnavailablePool(room, match, seatIndex, true);
      const myMysteryObj = this.evaluateSeatMysteryObjective(match, modeDef, sm, frm, powerState, room);
      const sc = scoreSinglePlayerSquad({
        pitchSlots: sm.pitchSlots,
        formation: frm,
        mode: modeDef,
        league: match.league,
        specialCard: match.specialCard,
        powerState,
        isCaller: true,
        finishType: null,
        unavailablePool: tradePool,
        hotPlayerUnlocked: sm.hotPlayerRevealed,
        mysteryFinalObjectivePassed: myMysteryObj?.passed,
      });
      if (!sc.ko100Eligible) {
        return `Need ${sc.koThreshold}+ Squad Points and a legal 11-player XI (plus any mode KO requirements) for Knockout.`;
      }
      const koLabel =
        modeDef.id === 'mode-balance' ? '85-Point Knockout' : `${sc.koThreshold}-Point Knockout`;
      const bonusTxt = modeDef.id === 'mode-balance' ? '+20 PTS' : '+15 PTS';
      this.recordSoccerTelemetry(room, match, seatIndex, 'AUTO_KO', {
        totalMatchPoints: sc.totalMatchPoints,
        koThreshold: sc.koThreshold,
      });
      match.logs.unshift(`${actorName} scored ${koLabel} (${bonusTxt})!`);
      match.logs = match.logs.slice(0, 14);
      this.finishSoccerMatch(room, match, 'ENDED_100_KNOCKOUT', seatIndex, koLabel);
      return null;
    }

    return 'Unsupported Soccer action.';
  }

  private advanceNbaTurn(room: InternalRoom, match: InternalNbaMatch) {
    const nextIdx = (match.activeSeatIndex + 1) % room.seats.length;
    if (nextIdx === 0) match.turnNumber += 1;
    match.activeSeatIndex = nextIdx;
    match.phase = 'DRAW';
  }

  private finishNbaMatch(
    room: InternalRoom,
    match: InternalNbaMatch,
    phase: 'ENDED_BUZZER_BEATER' | 'ENDED_EMPTY_DECK',
    callerSeat: number | null
  ) {
    match.phase = phase;
    match.callerSeat = callerSeat;
    room.status = 'ENDED';
    this.clearRoomTimers(room);

    let bestSeat = 0;
    let bestScore = -1;
    const seatScores: Array<{ seat: InternalSeat; score: number }> = [];
    for (const s of room.seats) {
      const sm = match.seatMatches[s.seatIndex];
      const sc = evaluateNbaSeatScore(
        sm.slots,
        match.mode,
        match.featuredPlayer,
        sm,
        callerSeat === s.seatIndex,
        phase === 'ENDED_BUZZER_BEATER'
      );
      seatScores.push({ seat: s, score: sc.totalScore });
      if (sc.totalScore > bestScore) {
        bestScore = sc.totalScore;
        bestSeat = s.seatIndex;
      }
    }
    match.winnerSeat = bestSeat;
    if (!match.leaderboardRecorded) {
      match.leaderboardRecorded = true;
      this.recordRoomLeaderboard(
        room,
        seatScores.map((entry) => ({
          seat: entry.seat,
          score: entry.score,
          won: entry.seat.seatIndex === bestSeat,
        }))
      );
    }
    this.schedulePersistRooms(true);
  }

  private handleNbaAction(
    room: InternalRoom,
    match: InternalNbaMatch,
    seatIndex: number,
    msg: ClientWsMessage
  ): string | null {
    const sm = match.seatMatches[seatIndex];
    const actorName = room.seats.find((s) => s.seatIndex === seatIndex)?.displayName ?? 'Coach';
    if (!sm) return 'Invalid seat.';

    if (msg.type === 'NBA_REARRANGE') {
      if (match.activeSeatIndex !== seatIndex || match.phase !== 'DRAW') {
        return 'Rearrange your Starting 5 during your Draw step.';
      }
      if (!NBA_POSITIONS.includes(msg.fromPos) || !NBA_POSITIONS.includes(msg.toPos)) {
        return 'Invalid court position.';
      }
      if (msg.fromPos === msg.toPos) return null;
      const tmp = sm.slots[msg.fromPos];
      sm.slots[msg.fromPos] = sm.slots[msg.toPos];
      sm.slots[msg.toPos] = tmp;
      match.logs.unshift(`${actorName} swapped ${msg.fromPos} and ${msg.toPos} on court.`);
      match.logs = match.logs.slice(0, 14);
      return null;
    }

    if (msg.type === 'NBA_AUTO_ARRANGE') {
      if (match.activeSeatIndex !== seatIndex) return 'Auto-Fit your lineup on your turn.';
      const cards = NBA_POSITIONS.map((p) => sm.slots[p]).filter((c): c is NbaPlayerCard => c !== null);
      sm.slots = optimizeFiveCardCourtPlacement(cards);
      match.logs.unshift(`${actorName} auto-fitted their Starting 5.`);
      match.logs = match.logs.slice(0, 14);
      return null;
    }

    if (msg.type === 'NBA_POWER') {
      if (match.activeSeatIndex !== seatIndex) return 'Activate NBA powers on your turn.';
      const evalRes = evaluateNbaSeatScore(sm.slots, match.mode, match.featuredPlayer, sm, false, false);
      if (msg.powerKind === 'TEAMMATE') {
        if (sm.usedTeammatePower || !evalRes.hasTeammateUnlock) return 'Need 1+ Featured Team player.';
        sm.usedTeammatePower = true;
        sm.powerBonusPts += 10;
        match.logs.unshift(`${actorName} activated Teammate Power (+10 PTS)!`);
      } else if (msg.powerKind === 'CHEMISTRY') {
        if (sm.usedChemistryPower || !evalRes.hasChemistryUnlock) return 'Need 3+ players from same NBA team.';
        sm.usedChemistryPower = true;
        sm.powerBonusPts += 20;
        match.logs.unshift(`${actorName} activated Team Chemistry (+20 PTS)!`);
      } else if (msg.powerKind === 'CONFERENCE') {
        if (match.mode !== 'REGULAR' || sm.usedConferencePower || !evalRes.hasConferenceUnlock) {
          return 'Need 4+ same-conference players in Regular Mode.';
        }
        sm.usedConferencePower = true;
        sm.powerBonusPts += 10;
        match.logs.unshift(`${actorName} activated Conference Dominance (+10 extra)!`);
      } else if (msg.powerKind === 'ELITE_MAX') {
        if (sm.usedEliteMaxPower || !evalRes.hasEliteMaxUnlock) return 'Need 3+ Elite/Legend players.';
        sm.usedEliteMaxPower = true;
        sm.powerBonusPts += 10;
        match.logs.unshift(`${actorName} activated EliteMax (+10 PTS · Positions Waived)!`);
      } else if (msg.powerKind === 'ALL_STAR') {
        if (match.mode !== 'ALL_STAR' || sm.usedAllStarPower || !evalRes.hasAllStarUnlock) {
          return 'Need 3+ All-Star players in All-Star Mode.';
        }
        sm.usedAllStarPower = true;
        sm.powerBonusPts += 10;
        match.logs.unshift(`${actorName} activated All-Star Surge (+10 PTS)!`);
      }
      match.logs = match.logs.slice(0, 14);
      return null;
    }

    if (msg.type === 'NBA_LEGEND_TRADE') {
      if (match.activeSeatIndex !== seatIndex) return 'Sign NBA Legends on your turn.';
      if (!NBA_POSITIONS.includes(msg.position)) return 'Invalid court position.';
      const evalRes = evaluateNbaSeatScore(sm.slots, match.mode, match.featuredPlayer, sm, false, false);
      if (evalRes.unusedLegendTeams.length === 0) return 'Need 3+ players from a new NBA team first.';
      const legPool = getModeLegendsPool(match.mode);
      const legend = legPool.find((l) => l.id === msg.legendId);
      const replaced = sm.slots[msg.position];
      if (!legend || !replaced) return 'Invalid Legend or slot.';
      const dup = NBA_POSITIONS.some(
        (p) => p !== msg.position && sm.slots[p]?.name.trim().toLowerCase() === legend.name.trim().toLowerCase()
      );
      if (dup) return `${legend.name} is already in your Starting 5.`;
      const triggerTeam = evalRes.unusedLegendTeams.includes(replaced.team)
        ? replaced.team
        : evalRes.unusedLegendTeams[0];
      sm.usedLegendTeams.push(triggerTeam);
      match.discardPile.push(replaced);
      const rawNextFive = NBA_POSITIONS.map((p) => (p === msg.position ? legend : sm.slots[p]!)).filter(Boolean);
      sm.slots = optimizeFiveCardCourtPlacement(rawNextFive);
      match.logs.unshift(`${actorName} redeemed 3x ${triggerTeam} for Legend ${legend.name}!`);
      match.logs = match.logs.slice(0, 14);
      return null;
    }

    if (match.activeSeatIndex !== seatIndex) return 'Wait for your turn.';

    if (msg.type === 'NBA_DRAW') {
      if (match.phase !== 'DRAW') return 'Finish swapping or throwing your drawn card first.';
      if (match.deck.length === 0) {
        match.logs.unshift(`${actorName} drew from an empty NBA Deck — Final Buzzer!`);
        this.finishNbaMatch(room, match, 'ENDED_EMPTY_DECK', null);
        return null;
      }
      sm.drawnCard = match.deck.pop()!;
      sm.pickedFromDiscardId = null;
      match.phase = 'SWAP_OR_THROW';
      match.logs.unshift(`${actorName} drew from the NBA Deck.`);
      match.logs = match.logs.slice(0, 14);
      return null;
    }

    if (msg.type === 'NBA_TAKE_DISCARD') {
      if (match.phase !== 'DRAW' || match.discardPile.length === 0) return 'No thrown card available.';
      const top = match.discardPile.pop()!;
      sm.drawnCard = top;
      sm.pickedFromDiscardId = top.id;
      match.phase = 'SWAP_OR_THROW';
      match.logs.unshift(`${actorName} picked thrown ${top.name} (${top.team}).`);
      match.logs = match.logs.slice(0, 14);
      return null;
    }

    if (msg.type === 'NBA_SWAP_SLOT') {
      if (match.phase !== 'SWAP_OR_THROW' || !sm.drawnCard) return 'Draw a card first.';
      if (!NBA_POSITIONS.includes(msg.position)) return 'Invalid court position.';
      const dup = NBA_POSITIONS.some(
        (p) => p !== msg.position && sm.slots[p]?.name.trim().toLowerCase() === sm.drawnCard!.name.trim().toLowerCase()
      );
      if (dup) return `${sm.drawnCard.name} is already in your Starting 5.`;
      const displaced = sm.slots[msg.position];
      const rawNextFive = NBA_POSITIONS.map((p) => (p === msg.position ? sm.drawnCard! : sm.slots[p]!)).filter(Boolean);
      sm.slots = optimizeFiveCardCourtPlacement(rawNextFive);
      if (displaced) match.discardPile.push(displaced);
      match.logs.unshift(`${actorName} subbed ${sm.drawnCard.name} into Starting 5.`);
      match.logs = match.logs.slice(0, 14);
      sm.drawnCard = null;
      sm.pickedFromDiscardId = null;
      this.advanceNbaTurn(room, match);
      return null;
    }

    if (msg.type === 'NBA_THROW_DRAWN') {
      if (match.phase !== 'SWAP_OR_THROW' || !sm.drawnCard) return 'No drawn card to throw.';
      if (sm.pickedFromDiscardId === sm.drawnCard.id) {
        return 'Cannot throw back the exact card claimed from Discard.';
      }
      match.discardPile.push(sm.drawnCard);
      match.logs.unshift(`${actorName} threw ${sm.drawnCard.name} to Discard.`);
      match.logs = match.logs.slice(0, 14);
      sm.drawnCard = null;
      sm.pickedFromDiscardId = null;
      this.advanceNbaTurn(room, match);
      return null;
    }

    if (msg.type === 'NBA_CALL_BUZZER') {
      if (match.phase !== 'DRAW' || match.turnNumber < MIN_NBA_BUZZER_TURN) {
        return `Final Buzzer unlocks on Turn ${MIN_NBA_BUZZER_TURN}+ during your Draw step.`;
      }
      const evalRes = evaluateNbaSeatScore(sm.slots, match.mode, match.featuredPlayer, sm, true, true);
      if (!evalRes.canFinishGame) {
        return 'Meet lineup legality (or EliteMax) and required glowing Power Cards first.';
      }
      match.logs.unshift(`${actorName} hit the Final Buzzer (+15 PTS)!`);
      this.finishNbaMatch(room, match, 'ENDED_BUZZER_BEATER', seatIndex);
      return null;
    }

    return 'Unsupported NBA action.';
  }

  // =========================================================================
  // TRIVIA MODE — SERVER-AUTHORITATIVE GAME ENGINE & BOT STATE MACHINE
  // =========================================================================

  private releaseTriviaReservedRewards(
    trv: InternalTriviaMatchData,
    excludeAthleteId?: string
  ): void {
    if (!trv.reservedRewardOptions || trv.reservedRewardOptions.length === 0) {
      trv.reservedRewardOptions = null;
      return;
    }
    const existingIds = new Set(trv.availablePool.map((c) => c.athleteId));
    for (const card of trv.reservedRewardOptions) {
      if (excludeAthleteId && card.athleteId === excludeAthleteId) continue;
      if (!existingIds.has(card.athleteId)) {
        trv.availablePool.push(card);
        existingIds.add(card.athleteId);
      }
    }
    trv.reservedRewardOptions = null;
  }

  private advanceTriviaTurn(room: InternalRoom, match: InternalSoccerMatch): void {
    const trv = match.triviaData;
    if (!trv || room.status !== 'PLAYING') return;

    this.releaseTriviaReservedRewards(trv);
    trv.activeQuestion = null;
    trv.interceptWaiting = [];

    const orderLen = Math.max(1, trv.turnOrder.length);
    trv.turnOrderCursor = (trv.turnOrderCursor + 1) % orderLen;
    match.activeSeatIndex = trv.turnOrder[trv.turnOrderCursor] ?? 0;
    match.turnNumber += 1;

    const now = Date.now();
    trv.turnPhase = 'QUESTION_SELECTION';
    trv.turnStartedAt = now;
    trv.turnExpiresAt = 0;
    match.turnStartedAt = now;

    // Safeguard: verify at least one playable difficulty exists for the next seat
    const nextSm = match.seatMatches[match.activeSeatIndex];
    if (nextSm) {
      const nextFrm = resolveFormation(nextSm.formationId);
      const nextUsed = new Set(trv.seatUsedQuestionIds[match.activeSeatIndex] ?? []);
      const avail = computeTriviaDifficultyAvailability({
        league: match.league,
        availablePool: trv.availablePool,
        formation: nextFrm,
        pitchSlots: nextSm.pitchSlots,
        seatUsedQuestionIds: nextUsed,
      });
      const anyDiff = avail.EASY.available || avail.MEDIUM.available || avail.HARD.available;
      if (!anyDiff) {
        let bestSeat = match.activeSeatIndex;
        let bestPts = -Infinity;
        for (const s of room.seats) {
          const sm = match.seatMatches[s.seatIndex];
          if (!sm) continue;
          const sc = scoreSinglePlayerSquad({
            pitchSlots: sm.pitchSlots,
            formation: resolveFormation(sm.formationId),
            mode: getSoccerModeDef(match.ruleIds, match.league),
            league: match.league,
            specialCard: match.specialCard,
            powerState: this.ensureSeatPowerState(sm),
            isCaller: false,
            hotPlayerUnlocked: true,
          });
          if (sc.totalMatchPoints > bestPts) {
            bestPts = sc.totalMatchPoints;
            bestSeat = s.seatIndex;
          }
        }
        match.logs.unshift('Trivia player pool exhausted — final standings locked!');
        match.logs = match.logs.slice(0, 14);
        this.finishSoccerMatch(
          room,
          match,
          'ENDED_EMPTY_DECK',
          bestSeat,
          'Trivia Pool Exhausted'
        );
      }
    }
  }

  /** Puts a question in front of the active seat and starts its answer clock. */
  private startTriviaQuestion(
    trv: InternalTriviaMatchData,
    question: ServerTriviaQuestion,
    interceptedFrom?: { seatIndex: number; name: string }
  ): void {
    trv.activeQuestion = {
      question,
      hintUsedThisTurn: false,
      submittedAnswer: null,
      isCorrect: null,
      interceptedFrom,
    };
    trv.turnPhase = 'QUESTION_ACTIVE';
    this.startTriviaClock(trv, interceptedFrom ? TRIVIA_RULES.interceptAnswerSec : TRIVIA_RULES.turnDurationSec);
  }

  private startTriviaClock(trv: InternalTriviaMatchData, seconds: number): void {
    trv.turnDurationSec = seconds;
    trv.turnExpiresAt = Date.now() + seconds * 1000;
  }

  private isTriviaClockRunning(trv: InternalTriviaMatchData): boolean {
    return (
      trv.turnPhase === 'KICKOFF' ||
      trv.turnPhase === 'QUESTION_ACTIVE' ||
      trv.turnPhase === 'INTERCEPT_WINDOW' ||
      trv.turnPhase === 'ANSWER_REVEAL'
    );
  }

  private isTriviaTimeUp(trv: InternalTriviaMatchData): boolean {
    return this.isTriviaClockRunning(trv) && Date.now() >= trv.turnExpiresAt;
  }

  /** Every squad is revealed, or the wait for one ran out: the same countdown starts for everyone. */
  private startTriviaCountdown(trv: InternalTriviaMatchData): void {
    trv.kickoffWaiting = [];
    this.startTriviaClock(trv, TRIVIA_RULES.kickoffCountdownSec);
  }

  /** Rivals who could intercept a question this seat missed. */
  private getTriviaInterceptors(
    room: InternalRoom,
    match: InternalSoccerMatch,
    missedSeat: number,
    difficulty: TriviaDifficulty
  ): number[] {
    const trv = match.triviaData!;
    return room.seats
      .map((s) => s.seatIndex)
      .filter((seatIndex) => {
        const sm = match.seatMatches[seatIndex];
        const stats = trv.seatStats[seatIndex];
        if (seatIndex === missedSeat || !sm || !stats) return false;
        if ((stats.interceptionsRemaining ?? TRIVIA_RULES.interceptionsPerMatch) <= 0) return false;
        // Nobody spends an interception on a question that has no player left to win
        return computeTriviaDifficultyAvailability({
          league: match.league,
          availablePool: trv.availablePool,
          formation: resolveFormation(sm.formationId),
          pitchSlots: sm.pitchSlots,
          seatUsedQuestionIds: new Set<string>(),
        })[difficulty].available;
      });
  }

  /** A missed question: rivals get a moment to intercept it, unless it was already intercepted. */
  private resolveTriviaMiss(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string,
    submittedAnswer: string | null
  ): void {
    const trv = match.triviaData;
    const active = trv?.activeQuestion;
    if (!trv || !active) return;
    const q = active.question;
    const timedOut = submittedAnswer === null;
    const stats = trv.seatStats[seatIndex];

    active.submittedAnswer = submittedAnswer ?? '(Timed Out)';
    active.isCorrect = false;
    if (stats) {
      stats.questionsAttempted += 1;
      stats.incorrectAnswers += 1;
    }
    const msgText = timedOut
      ? `${actorName} ran out of time to answer!`
      : `${actorName} missed a ${q.difficulty} question (${q.category}).`;
    trv.lastPublicOutcome = {
      id: `trv-out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      seatIndex,
      actorName,
      kind: timedOut ? 'TIMEOUT' : 'INCORRECT',
      difficulty: q.difficulty,
      category: q.category,
      message: msgText,
      timestamp: Date.now(),
    };
    match.logs.unshift(`${timedOut ? '⏱' : '✖'} ${msgText}`);
    match.logs = match.logs.slice(0, 14);

    const interceptors = active.interceptedFrom
      ? []
      : this.getTriviaInterceptors(room, match, seatIndex, q.difficulty);
    if (interceptors.length === 0) {
      this.closeTriviaQuestion(room, match);
      return;
    }
    trv.turnPhase = 'INTERCEPT_WINDOW';
    trv.interceptWaiting = interceptors;
    this.startTriviaClock(trv, TRIVIA_RULES.interceptWindowSec);
  }

  /** Nobody can answer the missed question any more: show its answer to everyone, then play moves on. */
  private closeTriviaQuestion(room: InternalRoom, match: InternalSoccerMatch): void {
    const trv = match.triviaData;
    if (!trv) return;
    if (!trv.activeQuestion) {
      this.advanceTriviaTurn(room, match);
      return;
    }
    trv.interceptWaiting = [];
    trv.turnPhase = 'ANSWER_REVEAL';
    this.startTriviaClock(trv, TRIVIA_RULES.answerRevealSec);
    trv.shownAnswer = { text: trv.activeQuestion.question.correctAnswer, until: trv.turnExpiresAt };
  }

  private handleTriviaIntercept(
    room: InternalRoom,
    match: InternalSoccerMatch,
    trv: InternalTriviaMatchData,
    seatIndex: number,
    actorName: string,
    take: boolean
  ): string | null {
    const waiting = trv.interceptWaiting ?? [];
    const missed = trv.activeQuestion;
    if (trv.turnPhase !== 'INTERCEPT_WINDOW' || !missed || !waiting.includes(seatIndex)) {
      return take ? 'Too late to intercept this question.' : null;
    }
    if (!take) {
      trv.interceptWaiting = waiting.filter((s) => s !== seatIndex);
      if (trv.interceptWaiting.length === 0) this.closeTriviaQuestion(room, match);
      return null;
    }

    const stats = trv.seatStats[seatIndex];
    stats.interceptionsRemaining =
      (stats.interceptionsRemaining ?? TRIVIA_RULES.interceptionsPerMatch) - 1;
    const missedSeat = match.activeSeatIndex;
    const missedName =
      room.seats.find((s) => s.seatIndex === missedSeat)?.displayName ?? `Manager ${missedSeat + 1}`;
    const q = missed.question;
    (trv.seatUsedQuestionIds[seatIndex] ??= []).push(q.id);
    trv.interceptWaiting = [];
    // The turn order stays where it is, so play carries on after the manager who missed
    match.activeSeatIndex = seatIndex;
    this.startTriviaQuestion(trv, q, { seatIndex: missedSeat, name: missedName });

    trv.lastPublicOutcome = {
      id: `trv-out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      seatIndex,
      actorName,
      kind: 'INTERCEPT',
      difficulty: q.difficulty,
      category: q.category,
      message: `${actorName} intercepted ${missedName}'s question!`,
      timestamp: Date.now(),
    };
    match.logs.unshift(`${actorName} intercepted ${missedName}'s ${q.difficulty} question!`);
    match.logs = match.logs.slice(0, 14);
    this.recordSoccerTelemetry(room, match, seatIndex, 'TRIVIA_INTERCEPT', {
      questionId: q.id,
      difficulty: q.difficulty,
      fromSeat: missedSeat,
    });
    return null;
  }

  private handleTriviaTurnTimeout(room: InternalRoom, match: InternalSoccerMatch): void {
    const trv = match.triviaData;
    if (!trv || room.status !== 'PLAYING') return;

    if (trv.turnPhase === 'KICKOFF') {
      if (trv.kickoffWaiting?.length) {
        this.startTriviaCountdown(trv);
        return;
      }
      trv.turnPhase = 'QUESTION_SELECTION';
      trv.turnStartedAt = Date.now();
      trv.turnExpiresAt = 0;
      return;
    }
    if (trv.turnPhase === 'INTERCEPT_WINDOW') {
      this.closeTriviaQuestion(room, match);
      return;
    }
    if (trv.turnPhase === 'ANSWER_REVEAL') {
      this.advanceTriviaTurn(room, match);
      return;
    }

    const seatIndex = match.activeSeatIndex;
    const seat = room.seats.find((s) => s.seatIndex === seatIndex);
    const actorName = seat?.displayName ?? `Manager ${seatIndex + 1}`;
    this.recordSoccerTelemetry(room, match, seatIndex, 'TRIVIA_TURN_TIMEOUT', {
      turnPhase: trv.turnPhase,
    });
    if (trv.activeQuestion) this.resolveTriviaMiss(room, match, seatIndex, actorName, null);
    else this.advanceTriviaTurn(room, match);
  }

  private handleTriviaAction(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string,
    msg: Extract<
      ClientWsMessage,
      | { type: 'TRIVIA_CHOOSE_NEW_QUESTION' }
      | { type: 'TRIVIA_SELECT_DIFFICULTY' }
      | { type: 'TRIVIA_READY' }
      | { type: 'TRIVIA_USE_HINT' }
      | { type: 'TRIVIA_USE_DOUBLE_CHANCE' }
      | { type: 'TRIVIA_INTERCEPT' }
      | { type: 'TRIVIA_PASS_INTERCEPT' }
      | { type: 'TRIVIA_SET_HOT_RUSH' }
      | { type: 'TRIVIA_SUBMIT_ANSWER' }
      | { type: 'TRIVIA_SELECT_REWARD_AND_REPLACE' }
      | { type: 'TRIVIA_SKIP_REWARD' }
    >
  ): string | null {
    const modeDef = getSoccerModeDef(match.ruleIds, match.league);
    const trv = match.triviaData;
    if (modeDef.id !== 'mode-trivia' || !trv) {
      return 'Trivia actions are only available in Trivia Mode.';
    }
    if (room.status !== 'PLAYING') {
      return 'Match is not active.';
    }
    if (msg.type === 'TRIVIA_READY') {
      if (trv.turnPhase !== 'KICKOFF' || !trv.kickoffWaiting?.includes(seatIndex)) return null;
      trv.kickoffWaiting = trv.kickoffWaiting.filter((s) => s !== seatIndex);
      if (trv.kickoffWaiting.length === 0) this.startTriviaCountdown(trv);
      return null;
    }
    const interceptMsg = msg.type === 'TRIVIA_INTERCEPT' || msg.type === 'TRIVIA_PASS_INTERCEPT';
    if (!interceptMsg && match.activeSeatIndex !== seatIndex) {
      return 'Wait for your turn.';
    }
    if (this.isTriviaTimeUp(trv)) {
      // Not an error: the match moved on, so everyone must be told and the next clock started
      this.handleTriviaTurnTimeout(room, match);
      return null;
    }
    if (interceptMsg) {
      return this.handleTriviaIntercept(room, match, trv, seatIndex, actorName, msg.type === 'TRIVIA_INTERCEPT');
    }

    const sm = match.seatMatches[seatIndex];
    if (!sm) return 'Invalid player seat.';
    const frm = resolveFormation(sm.formationId);
    const stats = trv.seatStats[seatIndex];

    if (msg.type === 'TRIVIA_CHOOSE_NEW_QUESTION') {
      if (trv.turnPhase !== 'QUESTION_SELECTION') {
        return 'You already chose a question path this turn.';
      }
      trv.turnPhase = 'DIFFICULTY_SELECTION';
      return null;
    }

    if (msg.type === 'TRIVIA_SELECT_DIFFICULTY') {
      if (trv.turnPhase !== 'QUESTION_SELECTION' && trv.turnPhase !== 'DIFFICULTY_SELECTION') {
        return 'Difficulty can only be selected before a question starts.';
      }
      const diff = msg.difficulty;
      if (diff !== 'EASY' && diff !== 'MEDIUM' && diff !== 'HARD') {
        return 'Invalid trivia difficulty.';
      }
      const seatUsed = new Set(trv.seatUsedQuestionIds[seatIndex] ?? []);
      const availability = computeTriviaDifficultyAvailability({
        league: match.league,
        availablePool: trv.availablePool,
        formation: frm,
        pitchSlots: sm.pitchSlots,
        seatUsedQuestionIds: seatUsed,
      });
      if (!availability[diff]?.available) {
        return availability[diff]?.reason ?? `${diff} difficulty is unavailable right now.`;
      }
      const q = pickTriviaQuestion(
        match.league,
        diff,
        new Set(trv.matchUsedQuestionIds),
        seatUsed
      );
      if (!q) {
        return `No unused ${diff} questions remain in ${match.league}.`;
      }

      if (!trv.seatUsedQuestionIds[seatIndex]) trv.seatUsedQuestionIds[seatIndex] = [];
      trv.seatUsedQuestionIds[seatIndex].push(q.id);
      if (!trv.matchUsedQuestionIds.includes(q.id)) {
        trv.matchUsedQuestionIds.push(q.id);
      }

      this.startTriviaQuestion(trv, q);

      this.recordSoccerTelemetry(room, match, seatIndex, 'TRIVIA_SELECT_DIFFICULTY', {
        questionId: q.id,
        difficulty: diff,
        category: q.category,
      });
      match.logs.unshift(`${actorName} selected a ${diff} question (${q.category}).`);
      match.logs = match.logs.slice(0, 14);
      return null;
    }

    if (msg.type === 'TRIVIA_USE_HINT') {
      if (trv.turnPhase !== 'QUESTION_ACTIVE' || !trv.activeQuestion) {
        return 'Hints can only be used while answering an active question.';
      }
      if (trv.activeQuestion.isCorrect !== null) {
        return 'Question already answered.';
      }
      if (trv.activeQuestion.hintUsedThisTurn) {
        return 'You already used a hint on this question.';
      }
      if (!stats || stats.hintsRemaining <= 0) {
        return 'No hints remaining in this match.';
      }
      stats.hintsRemaining -= 1;
      stats.hintsUsed += 1;
      trv.activeQuestion.hintUsedThisTurn = true;
      // Hints NEVER pause or extend the 30s answer clock and NEVER reduce reward quality.
      this.recordSoccerTelemetry(room, match, seatIndex, 'TRIVIA_USE_HINT', {
        questionId: trv.activeQuestion.question.id,
        difficulty: trv.activeQuestion.question.difficulty,
        hintsRemaining: stats.hintsRemaining,
      });
      return null;
    }

    if (msg.type === 'TRIVIA_USE_DOUBLE_CHANCE') {
      if (trv.turnPhase !== 'QUESTION_ACTIVE' || !trv.activeQuestion) {
        return 'Double Chance can only be used while answering a question.';
      }
      if (trv.activeQuestion.doubleChanceOn) return 'Double Chance is already on.';
      const left = stats?.doubleChancesRemaining ?? TRIVIA_RULES.doubleChancesPerMatch;
      if (!stats || left <= 0) return 'No Double Chance left in this match.';
      stats.doubleChancesRemaining = left - 1;
      trv.activeQuestion.doubleChanceOn = true;
      this.recordSoccerTelemetry(room, match, seatIndex, 'TRIVIA_USE_DOUBLE_CHANCE', {
        questionId: trv.activeQuestion.question.id,
        difficulty: trv.activeQuestion.question.difficulty,
      });
      return null;
    }

    if (msg.type === 'TRIVIA_SET_HOT_RUSH') {
      if (trv.turnPhase !== 'QUESTION_ACTIVE' || !trv.activeQuestion) {
        return 'Hot Rush can only be used while answering a question.';
      }
      if (msg.on === true) {
        if (trv.activeQuestion.question.difficulty !== 'HARD') {
          return 'Hot Rush is only for Hard questions.';
        }
        if (getTriviaHotRushPool(trv.availablePool, frm, match.specialCard, sm.pitchSlots).length === 0) {
          return 'No hot teammates left to win.';
        }
      }
      trv.activeQuestion.hotRushOn = msg.on === true;
      return null;
    }

    if (msg.type === 'TRIVIA_SUBMIT_ANSWER') {
      if (trv.turnPhase !== 'QUESTION_ACTIVE' || !trv.activeQuestion) {
        return 'No active question to answer.';
      }
      if (trv.activeQuestion.isCorrect !== null) {
        return 'Answer already submitted.';
      }
      const rawAnswer = typeof msg.answer === 'string' ? msg.answer.trim().slice(0, 120) : '';
      if (!rawAnswer) {
        return 'Type an answer before submitting.';
      }

      const q = trv.activeQuestion.question;
      const isCorrect =
        rawAnswer === '__BOT_INCORRECT__' ? false : isTriviaAnswerCorrect(rawAnswer, q);

      const submitted = rawAnswer === '__BOT_INCORRECT__' ? '(Missed)' : rawAnswer;

      this.recordSoccerTelemetry(
        room,
        match,
        seatIndex,
        isCorrect ? 'TRIVIA_ANSWER_CORRECT' : 'TRIVIA_ANSWER_INCORRECT',
        {
          questionId: q.id,
          difficulty: q.difficulty,
          category: q.category,
          isCorrect,
          hintUsed: trv.activeQuestion.hintUsedThisTurn,
        }
      );

      if (!isCorrect) {
        if (trv.activeQuestion.doubleChanceOn && !trv.activeQuestion.onSecondTry) {
          trv.activeQuestion.onSecondTry = true;
          if (trv.turnExpiresAt - Date.now() < TRIVIA_RULES.secondTryMinSec * 1000) {
            this.startTriviaClock(trv, TRIVIA_RULES.secondTryMinSec);
          }
          return null;
        }
        this.resolveTriviaMiss(room, match, seatIndex, actorName, submitted);
        return null;
      }

      trv.activeQuestion.submittedAnswer = submitted;
      trv.activeQuestion.isCorrect = true;
      if (trv.activeQuestion.interceptedFrom) {
        trv.shownAnswer = { text: q.correctAnswer, until: Date.now() + TRIVIA_RULES.answerRevealSec * 1000 };
      }
      if (stats) {
        stats.questionsAttempted += 1;
        stats.correctAnswers += 1;
        if (q.difficulty === 'EASY') stats.easyCorrect += 1;
        else if (q.difficulty === 'MEDIUM') stats.mediumCorrect += 1;
        else stats.hardCorrect += 1;
      }

      // Correct answer! Draw & reserve 3 exact-rarity reward players (the answer clock stops here)
      const currentMetrics = evaluateSquadMetrics(sm.pitchSlots, frm, match.specialCard);
      const hotRush = trv.activeQuestion.hotRushOn
        ? drawTriviaHotRushPlayer({
            availablePool: trv.availablePool,
            formation: frm,
            pitchSlots: sm.pitchSlots,
            specialCard: match.specialCard,
          })
        : null;
      if (hotRush) {
        this.recordSoccerTelemetry(room, match, seatIndex, 'TRIVIA_HOT_RUSH', {
          questionId: q.id,
          athleteId: hotRush.options[0].athleteId,
        });
      }
      const drawn =
        hotRush ??
        drawTriviaRewardPlayers({
          availablePool: trv.availablePool,
          difficulty: q.difficulty,
          formation: frm,
          pitchSlots: sm.pitchSlots,
          specialCard: match.specialCard,
          currentHotTeammatesCount: currentMetrics.specialTeammatesCount,
        });

      trv.lastPublicOutcome = {
        id: `trv-out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        seatIndex,
        actorName,
        kind: 'CORRECT',
        difficulty: q.difficulty,
        category: q.category,
        message: `${actorName} answered a ${q.difficulty} question correctly!`,
        timestamp: Date.now(),
      };
      match.logs.unshift(`✔ ${actorName} answered a ${q.difficulty} question correctly!`);
      match.logs = match.logs.slice(0, 14);

      if (drawn) {
        trv.reservedRewardOptions = drawn.options;
        trv.availablePool = drawn.remainingPool;
        trv.turnPhase = 'REWARD_SELECTION';
      } else {
        // Nobody left to offer, so there is nothing more to do this turn
        this.advanceTriviaTurn(room, match);
      }
      return null;
    }

    if (msg.type === 'TRIVIA_SELECT_REWARD_AND_REPLACE') {
      if (trv.turnPhase !== 'REWARD_SELECTION' || !trv.reservedRewardOptions) {
        return 'No reward players available to select.';
      }
      const chosen = trv.reservedRewardOptions.find((c) => c.athleteId === msg.athleteId);
      if (!chosen) {
        return 'Selected reward player is invalid.';
      }
      if (!(msg.slotKey in sm.pitchSlots)) {
        return 'Invalid pitch slot selected.';
      }
      const slotPos = extractTriviaSlotPosition(msg.slotKey);
      const chosenLabel = getPositionLabel(chosen.position, isCricketLeague(match.league));
      if (slotPos !== chosen.position) {
        return `${chosen.name} can only replace a player in the same position (${chosenLabel}).`;
      }
      const duplicateInSquad = Object.entries(sm.pitchSlots).some(
        ([k, existing]) =>
          k !== msg.slotKey &&
          existing &&
          (existing.athleteId === chosen.athleteId ||
            existing.name.trim().toLowerCase() === chosen.name.trim().toLowerCase())
      );
      if (duplicateInSquad) {
        return `${chosen.name} is already in your squad.`;
      }

      const displaced = sm.pitchSlots[msg.slotKey];
      if (!fitsOverseasLimit(Object.values(sm.pitchSlots), displaced, chosen)) return OVERSEAS_LIMIT_MESSAGE;
      sm.pitchSlots[msg.slotKey] = chosen;

      // Return the 2 unselected rewards and the displaced non-Legend player back to the available pool
      this.releaseTriviaReservedRewards(trv, chosen.athleteId);
      if (displaced && !isLegendCard(displaced)) {
        if (!trv.availablePool.some((c) => c.athleteId === displaced.athleteId)) {
          trv.availablePool.push(displaced);
        }
      }

      if (stats) {
        stats.transfersCompleted += 1;
      }

      trv.lastPublicOutcome = {
        id: `trv-out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        seatIndex,
        actorName,
        kind: 'TRANSFER',
        incomingName: chosen.name,
        outgoingName: displaced?.name ?? null,
        message: `${actorName} signed ${chosen.name} (${chosenLabel}) replacing ${displaced?.name ?? msg.slotKey}!`,
        timestamp: Date.now(),
      };
      match.logs.unshift(
        `⚡ ${actorName} signed ${chosen.name} (${chosenLabel}) for ${displaced?.name ?? msg.slotKey}!`
      );
      match.logs = match.logs.slice(0, 14);

      this.recordSoccerTelemetry(room, match, seatIndex, 'TRIVIA_TRANSFER_PLAYER', {
        incomingId: chosen.athleteId,
        outgoingId: displaced?.athleteId ?? null,
        slotKey: msg.slotKey,
      });

      // Immediate victory check: >= 85 PTS AND >= 3 Hot Teammates in a legal 11-player XI
      if (this.checkAutoVictoryAfterSoccerAction(room, match, seatIndex, actorName)) {
        return null;
      }

      // The turn ends with the squad decision; Power Cards are used before picking a question
      this.advanceTriviaTurn(room, match);
      return null;
    }

    if (msg.type === 'TRIVIA_SKIP_REWARD') {
      if (trv.turnPhase !== 'REWARD_SELECTION') {
        return 'No reward selection to skip.';
      }
      this.releaseTriviaReservedRewards(trv);
      trv.lastPublicOutcome = {
        id: `trv-out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        seatIndex,
        actorName,
        kind: 'SKIP',
        message: `${actorName} kept their current XI and skipped the transfer reward.`,
        timestamp: Date.now(),
      };
      match.logs.unshift(`${actorName} skipped the transfer reward.`);
      match.logs = match.logs.slice(0, 14);

      this.recordSoccerTelemetry(room, match, seatIndex, 'TRIVIA_SKIP_REWARD', {});
      // The turn ends with the squad decision; Power Cards are used before picking a question
      this.advanceTriviaTurn(room, match);
      return null;
    }

    return 'Unsupported Trivia action.';
  }

  private tryExecuteTriviaBotPowerCard(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    _actorName: string
  ): boolean {
    const sm = match.seatMatches[seatIndex];
    if (!sm) return false;
    const frm = resolveFormation(sm.formationId);
    const powerState = this.ensureSeatPowerState(sm);
    const tradePool = this.buildSoccerUnavailablePool(room, match, seatIndex, true, true);
    const metrics = evaluateSquadMetrics(sm.pitchSlots, frm, match.specialCard);
    const evalsMap = evaluateAllPowerCards(
      getSoccerModeDef(match.ruleIds, match.league),
      match.league,
      metrics,
      powerState,
      null,
      tradePool,
      match.specialCard
    );
    const evalsList = Object.values(evalsMap);

    // 1. Activate any ready Bonus Power Card immediately
    const readyBonus = evalsList.find(
      (e) => POWER_CARD_BY_ID[e.id]?.category === 'BONUS' && e.status === 'READY'
    );
    if (readyBonus) {
      const err = this.handleSoccerAction(room, match, seatIndex, {
        type: 'SOCCER_ACTIVATE_BONUS_POWER',
        powerId: readyBonus.id,
      });
      if (!err) return true;
    }

    // 2. Evaluate any ready Trade Power Card for a high-value Legend upgrade
    const ownCards = Object.values(sm.pitchSlots).filter((c): c is PlayerCard => c !== null);
    for (const ev of evalsList) {
      const def = POWER_CARD_BY_ID[ev.id];
      const availableGroups = ev.tradeGroups.filter((g) => !g.alreadyUsedThisGroup);
      if (def?.category !== 'TRADE' || ev.status !== 'READY' || availableGroups.length === 0) {
        continue;
      }
      const restrictToSelectedLeague = shouldRestrictLegendsToSelectedLeagueForPower(
        getSoccerModeDef(match.ruleIds, match.league),
        match.league,
        ev.id
      );
      let bestTrade: {
        groupKey: string;
        slotKey: string;
        legendId: string;
        gain: number;
      } | null = null;

      for (const grp of availableGroups) {
        const groupKey = grp.groupKey;
        for (const [slotKey, existing] of Object.entries(sm.pitchSlots)) {
          if (!existing || isLegendCard(existing)) continue;
          const existingIsTm = isSpecialPlayerTeammate(existing, match.specialCard);
          if (existingIsTm && metrics.specialTeammatesCount <= TRIVIA_RULES.minHotTeammates) {
            continue;
          }
          const matching = getMatchingLegendsForReplacement(
            ev.id,
            groupKey,
            existing,
            match.league,
            ownCards,
            {
              restrictToSelectedLeague,
              unavailablePool: tradePool,
              specialCard: match.specialCard,
            }
          );
          for (const leg of matching) {
            const gain = leg.points - existing.points;
            if (gain > 0 && (!bestTrade || gain > bestTrade.gain)) {
              bestTrade = {
                groupKey,
                slotKey,
                legendId: leg.variantId || leg.athleteId,
                gain,
              };
            }
          }
        }
      }

      if (bestTrade) {
        const err = this.handleSoccerAction(room, match, seatIndex, {
          type: 'SOCCER_EXECUTE_TRADE_POWER',
          powerId: ev.id,
          groupKey: bestTrade.groupKey,
          slotKey: bestTrade.slotKey,
          legendId: bestTrade.legendId,
        });
        if (!err) return true;
      }
    }

    return false;
  }

  private executeTriviaBotStep(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number
  ): void {
    const trv = match.triviaData;
    if (!trv || room.status !== 'PLAYING' || match.activeSeatIndex !== seatIndex) return;

    const seat = room.seats.find((s) => s.seatIndex === seatIndex);
    const actorName = seat?.displayName ?? `Bot ${seatIndex + 1}`;
    const sm = match.seatMatches[seatIndex];
    if (!sm) return;

    if (this.isTriviaTimeUp(trv)) {
      this.handleTriviaTurnTimeout(room, match);
      return;
    }

    const frm = resolveFormation(sm.formationId);
    const skill: TriviaBotSkill = trv.botSkillBySeat[seatIndex] ?? 'NORMAL';
    const stats = trv.seatStats[seatIndex];

    if (trv.turnPhase === 'QUESTION_SELECTION') {
      // Optionally fire a ready power card before answering
      if (this.tryExecuteTriviaBotPowerCard(room, match, seatIndex, actorName)) {
        return;
      }

      const sc = scoreSinglePlayerSquad({
        pitchSlots: sm.pitchSlots,
        formation: frm,
        mode: getSoccerModeDef(match.ruleIds, match.league),
        league: match.league,
        specialCard: match.specialCard,
        powerState: this.ensureSeatPowerState(sm),
        isCaller: false,
        hotPlayerUnlocked: true,
      });
      const bronzeCount = Object.values(sm.pitchSlots).filter(
        (c) => c && getCardRarityKey(c) === 'BRONZE'
      ).length;
      const avail = computeTriviaDifficultyAvailability({
        league: match.league,
        availablePool: trv.availablePool,
        formation: frm,
        pitchSlots: sm.pitchSlots,
        seatUsedQuestionIds: new Set(trv.seatUsedQuestionIds[seatIndex] ?? []),
      });
      const chosenDiff = chooseTriviaBotDifficulty({
        skill,
        availability: avail,
        currentScore: sc.totalMatchPoints,
        hotTeammatesCount: sc.metrics.specialTeammatesCount,
        bronzeCount,
      });
      if (chosenDiff) {
        this.handleTriviaAction(room, match, seatIndex, actorName, {
          type: 'TRIVIA_SELECT_DIFFICULTY',
          difficulty: chosenDiff,
        });
      } else {
        this.advanceTriviaTurn(room, match);
      }
      return;
    }

    if (trv.turnPhase === 'DIFFICULTY_SELECTION') {
      const sc = scoreSinglePlayerSquad({
        pitchSlots: sm.pitchSlots,
        formation: frm,
        mode: getSoccerModeDef(match.ruleIds, match.league),
        league: match.league,
        specialCard: match.specialCard,
        powerState: this.ensureSeatPowerState(sm),
        isCaller: false,
        hotPlayerUnlocked: true,
      });
      const bronzeCount = Object.values(sm.pitchSlots).filter(
        (c) => c && getCardRarityKey(c) === 'BRONZE'
      ).length;
      const avail = computeTriviaDifficultyAvailability({
        league: match.league,
        availablePool: trv.availablePool,
        formation: frm,
        pitchSlots: sm.pitchSlots,
        seatUsedQuestionIds: new Set(trv.seatUsedQuestionIds[seatIndex] ?? []),
      });
      const chosenDiff = chooseTriviaBotDifficulty({
        skill,
        availability: avail,
        currentScore: sc.totalMatchPoints,
        hotTeammatesCount: sc.metrics.specialTeammatesCount,
        bronzeCount,
      });
      if (chosenDiff) {
        this.handleTriviaAction(room, match, seatIndex, actorName, {
          type: 'TRIVIA_SELECT_DIFFICULTY',
          difficulty: chosenDiff,
        });
      } else {
        this.advanceTriviaTurn(room, match);
      }
      return;
    }

    if (trv.turnPhase === 'QUESTION_ACTIVE' && trv.activeQuestion) {
      const aq = trv.activeQuestion;
      const remainingMs = trv.turnExpiresAt - Date.now();
      // Strategic hint usage: up to 3 per match, favored on HARD/MEDIUM questions when enough clock remains
      if (
        !aq.hintUsedThisTurn &&
        stats &&
        stats.hintsRemaining > 0 &&
        remainingMs > 4500 &&
        ((aq.question.difficulty === 'HARD' && Math.random() < (skill === 'EXPERT' ? 0.5 : 0.35)) ||
          (aq.question.difficulty === 'MEDIUM' && Math.random() < 0.22))
      ) {
        this.handleTriviaAction(room, match, seatIndex, actorName, {
          type: 'TRIVIA_USE_HINT',
        });
        return;
      }

      const hotCount = evaluateSquadMetrics(sm.pitchSlots, frm, match.specialCard).specialTeammatesCount;
      if (
        aq.question.difficulty === 'HARD' &&
        hotCount < TRIVIA_RULES.minHotTeammates &&
        Math.random() < TRIVIA_RULES.botHotRushChance
      ) {
        this.handleTriviaAction(room, match, seatIndex, actorName, { type: 'TRIVIA_SET_HOT_RUSH', on: true });
      }
      if (
        !aq.doubleChanceOn &&
        aq.question.difficulty !== 'EASY' &&
        (stats?.doubleChancesRemaining ?? TRIVIA_RULES.doubleChancesPerMatch) > 0 &&
        Math.random() < TRIVIA_RULES.botDoubleChanceChance
      ) {
        this.handleTriviaAction(room, match, seatIndex, actorName, { type: 'TRIVIA_USE_DOUBLE_CHANCE' });
      }

      const isCorrect = rollTriviaBotAnswerCorrect({
        skill,
        difficulty: aq.question.difficulty,
        usedHint: aq.hintUsedThisTurn,
      });
      this.handleTriviaAction(room, match, seatIndex, actorName, {
        type: 'TRIVIA_SUBMIT_ANSWER',
        answer: isCorrect ? aq.question.correctAnswer : '__BOT_INCORRECT__',
      });
      return;
    }

    if (trv.turnPhase === 'REWARD_SELECTION' && trv.reservedRewardOptions) {
      const metrics = evaluateSquadMetrics(sm.pitchSlots, frm, match.specialCard);
      const choice = chooseTriviaBotRewardReplacement({
        options: trv.reservedRewardOptions,
        pitchSlots: sm.pitchSlots,
        specialCard: match.specialCard,
        hotTeammatesCount: metrics.specialTeammatesCount,
      });
      if (choice) {
        const err = this.handleTriviaAction(room, match, seatIndex, actorName, {
          type: 'TRIVIA_SELECT_REWARD_AND_REPLACE',
          athleteId: choice.card.athleteId,
          slotKey: choice.slotKey,
        });
        if (!err) return;
      }
      this.handleTriviaAction(room, match, seatIndex, actorName, {
        type: 'TRIVIA_SKIP_REWARD',
      });
      return;
    }
  }

  /** Bots decide on an interception one at a time, after any person has had a fair look at it. */
  private scheduleTriviaBotIntercept(room: InternalRoom, trv: InternalTriviaMatchData): void {
    const waiting = room.seats.filter((s) => (trv.interceptWaiting ?? []).includes(s.seatIndex));
    const bots = waiting.filter((s) => s.isBot);
    if (bots.length === 0) return;
    const bot = bots[Math.floor(Math.random() * bots.length)];
    const elapsedMs = trv.turnDurationSec * 1000 - (trv.turnExpiresAt - Date.now());
    const personWaiting = waiting.length > bots.length;
    const question = trv.activeQuestion;
    const delayMs = Math.max(500 + Math.random() * 400, (personWaiting ? 4500 : 1200) - elapsedMs);

    if (room.botTimer) clearTimeout(room.botTimer);
    room.botTimer = setTimeout(() => {
      room.botTimer = null;
      const match = room.match;
      if (room.status !== 'PLAYING' || !match || match.kind !== 'soccer' || !match.triviaData) return;
      if (match.triviaData.turnPhase !== 'INTERCEPT_WINDOW' || match.triviaData.activeQuestion !== question) return;
      const skill = match.triviaData.botSkillBySeat[bot.seatIndex] ?? 'NORMAL';
      this.handleTriviaAction(room, match, bot.seatIndex, bot.displayName, {
        type: Math.random() < TRIVIA_BOT_INTERCEPT_CHANCE[skill] ? 'TRIVIA_INTERCEPT' : 'TRIVIA_PASS_INTERCEPT',
      });
      if (room.status === 'PLAYING') this.schedulePersistRooms();
      this.onRoomChanged(room.code);
      this.scheduleBotIfNeeded(room);
      this.scheduleTurnTimerIfNeeded(room);
    }, delayMs);
  }

  private scheduleBotIfNeeded(room: InternalRoom) {
    if (room.status !== 'PLAYING' || !room.match) return;

    if (room.match.kind === 'nba10' || room.match.kind === 'nfl11') {
      const match = room.match;
      if (room.botTimer) clearTimeout(room.botTimer);
      room.botTimer = null;
      const waitingSeat = getWaitingSeat(match);
      const next = isSquadTrivia(match)
        ? getSquadTriviaBotTurn(match, room.seats)
        : room.seats.some((s) => s.isBot && s.seatIndex === waitingSeat)
          ? { seatIndex: waitingSeat, delayMs: SQUAD_BOT_MS }
          : null;
      if (!next) return;
      room.botTimer = setTimeout(() => {
        room.botTimer = null;
        if (room.status !== 'PLAYING' || room.match !== match) return;
        if (isSquadTrivia(match)) executeSquadTriviaBotStep(match, room.seats, next.seatIndex);
        else executeSquadBotStep(match, room.seats, next.seatIndex);
        this.afterSquadStep(room, match);
      }, next.delayMs);
      return;
    }

    // Trivia Mode: step-by-step bot engine with realistic difficulty-scaled answer delays
    if (room.match.kind === 'soccer' && room.match.triviaData) {
      const trv = room.match.triviaData;
      if (trv.turnPhase === 'KICKOFF' || trv.turnPhase === 'ANSWER_REVEAL') return;
      if (trv.turnPhase === 'INTERCEPT_WINDOW') {
        this.scheduleTriviaBotIntercept(room, trv);
        return;
      }
      const activeSeat = room.seats.find((s) => s.seatIndex === room.match!.activeSeatIndex);
      if (!activeSeat || !activeSeat.isBot) return;

      const remainingMs =
        trv.turnPhase === 'QUESTION_ACTIVE'
          ? Math.max(400, trv.turnExpiresAt - Date.now())
          : trv.turnDurationSec * 1000;
      const skill: TriviaBotSkill = trv.botSkillBySeat[activeSeat.seatIndex] ?? 'NORMAL';
      let delayMs = 900;
      if (trv.turnPhase === 'QUESTION_ACTIVE' && trv.activeQuestion) {
        if (trv.activeQuestion.hintUsedThisTurn) {
          delayMs = Math.min(Math.max(800, remainingMs - 2500), 1400 + Math.round(Math.random() * 800));
        } else {
          delayMs = computeTriviaBotResponseDelayMs(
            skill,
            trv.activeQuestion.question.difficulty,
            remainingMs
          );
        }
      } else if (trv.turnPhase === 'REWARD_SELECTION') {
        delayMs = Math.min(Math.max(500, remainingMs - 2000), 1000 + Math.round(Math.random() * 600));
      } else {
        delayMs = Math.min(Math.max(450, remainingMs - 2000), 750 + Math.round(Math.random() * 500));
      }

      if (room.botTimer) clearTimeout(room.botTimer);
      room.botTimer = setTimeout(() => {
        room.botTimer = null;
        if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
        this.executeTriviaBotStep(room, room.match, activeSeat.seatIndex);
        if (room.status === 'PLAYING') this.schedulePersistRooms();
        this.onRoomChanged(room.code);
        this.scheduleBotIfNeeded(room);
        this.scheduleTurnTimerIfNeeded(room);
      }, delayMs);
      return;
    }

    // Auction Mode: bot nominates a player from position table when no lot is open, or acts on its 10s bid turn
    if (room.match.kind === 'soccer' && room.match.auctionData) {
      const auc = room.match.auctionData;
      // Self-heal any stranded auction state before scheduling timers
      if (!auc.activeLot && auc.lockedSeats.includes(auc.nominatorSeatIndex)) {
        this.openNextAuctionLot(room, room.match, true);
        if (room.status !== 'PLAYING') {
          this.onRoomChanged(room.code);
          return;
        }
      }
      if (
        auc.activeLot &&
        auc.activeLot.phase === 'BIDDING' &&
        (auc.activeLot.activeBidderSeatIndex === null ||
          auc.lockedSeats.includes(auc.activeLot.activeBidderSeatIndex))
      ) {
        this.resolveActiveAuctionLotIfReady(room, room.match);
        if (room.status !== 'PLAYING') {
          this.onRoomChanged(room.code);
          return;
        }
      }

      const lot = auc.activeLot;
      if (!lot) {
        const nominatorSeat = room.seats.find((s) => s.seatIndex === auc.nominatorSeatIndex);
        if (!nominatorSeat?.isBot) return;
        if (room.botTimer) clearTimeout(room.botTimer);
        room.botTimer = setTimeout(() => {
          room.botTimer = null;
          if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
          this.executeSoccerBotTurn(room, room.match, nominatorSeat.seatIndex);
          if (room.status === 'PLAYING') this.schedulePersistRooms();
          this.onRoomChanged(room.code);
          this.scheduleBotIfNeeded(room);
          this.scheduleTurnTimerIfNeeded(room);
        }, 400);
        return;
      }

      // Safety net if a bot is in ASSIGN_SLOT
      if (lot.phase === 'ASSIGN_SLOT' && lot.winnerSeatIndex !== null) {
        const winSeat = room.seats.find((s) => s.seatIndex === lot.winnerSeatIndex);
        if (!winSeat?.isBot) return;
        if (room.botTimer) clearTimeout(room.botTimer);
        room.botTimer = setTimeout(() => {
          room.botTimer = null;
          if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
          const activeLot = room.match.auctionData?.activeLot;
          if (!activeLot || activeLot.phase !== 'ASSIGN_SLOT' || activeLot.winnerSeatIndex === null) return;
          const bSm = room.match.seatMatches[activeLot.winnerSeatIndex];
          let bestSlot = chooseAuctionBotSlotForWonCard({
            player: activeLot.player,
            botFormation: resolveFormation(bSm.formationId),
            botPitchSlots: bSm.pitchSlots,
            botPowerState: this.ensureSeatPowerState(bSm),
            mode: getSoccerModeDef(room.match.ruleIds, room.match.league),
            league: room.match.league,
            specialCard: room.match.specialCard,
          });
          if (!bestSlot) {
            bestSlot =
              Object.keys(bSm.pitchSlots).find(
                (k) => extractSlotPositionFromKey(k) === activeLot.player.position
              ) ?? null;
          }
          const assignErr = bestSlot
            ? this.completeWonAuctionSlotAssignment(
                room,
                room.match,
                activeLot.winnerSeatIndex,
                bestSlot
              )
            : 'No compatible slot found.';
          if (assignErr && room.match.auctionData) {
            room.match.auctionData.activeLot = null;
            this.openNextAuctionLot(room, room.match, true);
          }
          if (room.status === 'PLAYING') this.schedulePersistRooms();
          this.onRoomChanged(room.code);
          this.scheduleBotIfNeeded(room);
          this.scheduleTurnTimerIfNeeded(room);
        }, 280);
        return;
      }

      if (lot.phase === 'HIJACK_ANNOUNCE' || lot.phase === 'HIJACK_REVEAL') return;
      if (lot.phase !== 'BIDDING' || lot.activeBidderSeatIndex === null) return;

      // Turn-by-turn bidding: only act if the current activeBidderSeatIndex is a Bot
      const activeBotSeat = room.seats.find(
        (s) => s.isBot && s.seatIndex === lot.activeBidderSeatIndex
      );
      if (!activeBotSeat) return;

      if (room.botTimer) clearTimeout(room.botTimer);
      room.botTimer = setTimeout(() => {
        room.botTimer = null;
        if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
        this.executeSoccerBotTurn(room, room.match, activeBotSeat.seatIndex);
        if (room.status === 'PLAYING') this.schedulePersistRooms();
        this.onRoomChanged(room.code);
        this.scheduleBotIfNeeded(room);
        this.scheduleTurnTimerIfNeeded(room);
      }, 420);
      return;
    }

    // Starts, pauses or goes on with the draft clock
    if (this.isQuestMatch(room.match)) this.scheduleDraftTimers(room);

    if (room.match.kind === 'soccer' && room.match.mysteryHotPlayerOffer) {
      const pendingOffer = room.match.mysteryHotPlayerOffer;
      const chooserSeat = room.seats.find(
        (s) => s.seatIndex === pendingOffer.seatIndex
      );
      if (!chooserSeat || !chooserSeat.isBot) return;
      if (room.botTimer) clearTimeout(room.botTimer);
      room.botTimer = setTimeout(() => {
        room.botTimer = null;
        if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
        const offer = room.match.mysteryHotPlayerOffer;
        if (!offer) return;
        let bestIdx = 0;
        let bestCount = -1;
        offer.teammatesInPool.forEach((cnt, idx) => {
          if (cnt > bestCount) {
            bestCount = cnt;
            bestIdx = idx;
          }
        });
        this.handleMysteryPickHotPlayer(
          room,
          room.match,
          chooserSeat.seatIndex,
          chooserSeat.displayName,
          offer.offerId,
          bestIdx
        );
        if (room.status === 'PLAYING') this.schedulePersistRooms();
        this.onRoomChanged(room.code);
        this.scheduleBotIfNeeded(room);
        this.scheduleTurnTimerIfNeeded(room);
      }, 950);
      return;
    }
    if (room.match.kind === 'soccer' && room.match.powerFlip?.activeEvent) {
      // Pause normal turn bot execution while Power Flip event is active
      return;
    }
    if (room.match.kind === 'soccer' && room.match.snatch?.pending) {
      // The other managers wait while someone chooses who leaves in a Snatch
      return;
    }

    if (room.match.kind === 'soccer' && this.isQuestMatch(room.match)) {
      if (this.repairQuestTurn(room, room.match)) {
        this.onRoomChanged(room.code);
        if ((room as InternalRoom).status !== 'PLAYING') return;
      }
      this.scheduleDraftTimers(room);
      return;
    }

    const activeSeat = room.seats.find((s) => s.seatIndex === room.match!.activeSeatIndex);
    if (!activeSeat || !activeSeat.isBot) return;

    if (room.botTimer) clearTimeout(room.botTimer);
    room.botTimer = setTimeout(() => {
      room.botTimer = null;
      if (room.status !== 'PLAYING' || !room.match) return;
      if (room.match.kind === 'soccer') {
        this.executeSoccerBotTurn(room, room.match, activeSeat.seatIndex);
      } else if (room.match.kind === 'nba') {
        this.executeNbaBotTurn(room, room.match, activeSeat.seatIndex);
      }
      if (room.status === 'PLAYING') this.schedulePersistRooms();
      this.onRoomChanged(room.code);
      this.scheduleBotIfNeeded(room);
      this.scheduleTurnTimerIfNeeded(room);
    }, 650);
  }

  private executeSoccerBotTurn(room: InternalRoom, match: InternalSoccerMatch, seatIndex: number) {
    const sm = match.seatMatches[seatIndex];
    const botName = room.seats.find((s) => s.seatIndex === seatIndex)?.displayName ?? 'Bot';
    const modeDef = getSoccerModeDef(match.ruleIds, match.league);
    const frm = resolveFormation(sm.formationId);
    const powerState = this.ensureSeatPowerState(sm);

    // Someone is still choosing in a Power Flip or a Snatch: the bot plays after that
    if (modeDef.id === 'mode-mystery' && (match.powerFlip?.activeEvent || match.snatch?.pending)) return;

    if (modeDef.id === 'mode-auction' && match.auctionData) {
      const auc = match.auctionData;
      if (auc.lockedSeats.includes(seatIndex)) {
        if (!auc.activeLot && auc.nominatorSeatIndex === seatIndex) {
          this.openNextAuctionLot(room, match, true);
        } else if (auc.activeLot?.phase === 'BIDDING' && auc.activeLot.activeBidderSeatIndex === seatIndex) {
          this.resolveActiveAuctionLotIfReady(room, match, seatIndex);
        }
        return;
      }

      // A. Bot's Regular Turn (no active lot) — guaranteed forward progress
      if (!auc.activeLot && seatIndex === auc.nominatorSeatIndex) {
        this.tryBotTransferRoulette(room, match, seatIndex, botName);
        if (room.status !== 'PLAYING' || auc.lockedSeats.includes(seatIndex)) {
          return;
        }
        let skipPowerCards = false;
        const nominationsLimit = normalizeAuctionNominations(auc.config.nominationsPerParticipant);
        for (let step = 0; step < 4; step++) {
          if (
            room.status !== 'PLAYING' ||
            auc.activeLot ||
            auc.nominatorSeatIndex !== seatIndex ||
            auc.lockedSeats.includes(seatIndex)
          ) {
            return;
          }
          const myNominationsUsed = auc.nominationsUsedBySeat?.[seatIndex] ?? 0;
          const canNominateMore = myNominationsUsed < nominationsLimit;
          const tradePool = this.buildSoccerUnavailablePool(room, match, seatIndex, true);
          const allAvailable = canNominateMore
            ? [
                ...auc.auctionDecks.GK,
                ...auc.auctionDecks.DEF,
                ...auc.auctionDecks.MID,
                ...auc.auctionDecks.ATK,
              ].filter((c) => !isLegendCard(c) && !this.isAuctionCardRetiredOrOwned(auc, match, c))
            : [];
          const regDecision = chooseAuctionBotRegularTurnAction({
            botFormation: resolveFormation(sm.formationId),
            botPitchSlots: sm.pitchSlots,
            botPowerState: this.ensureSeatPowerState(sm),
            botCoins: sm.coins ?? 0,
            marketPlayers: allAvailable,
            discardMarket: canNominateMore ? auc.discardMarket : [],
            mode: modeDef,
            league: match.league,
            specialCard: match.specialCard,
            auctionConfig: auc.config,
            unavailablePool: tradePool,
            turnNumber: match.turnNumber,
            skipPowerCards: skipPowerCards || step >= 2,
          });

          if (regDecision.kind === 'ACTIVATE_BONUS_POWER') {
            const err = this.handleSoccerAction(room, match, seatIndex, {
              type: 'SOCCER_ACTIVATE_BONUS_POWER',
              powerId: regDecision.powerId,
            });
            if (err) skipPowerCards = true;
            continue;
          }
          if (regDecision.kind === 'EXECUTE_TRADE_POWER') {
            const err = this.handleSoccerAction(room, match, seatIndex, {
              type: 'SOCCER_EXECUTE_TRADE_POWER',
              powerId: regDecision.powerId,
              groupKey: regDecision.groupKey,
              slotKey: regDecision.slotKey,
              legendId: regDecision.legend.athleteId,
            });
            if (err) skipPowerCards = true;
            continue;
          }
          if (regDecision.kind === 'NOMINATE_PLAYER' && canNominateMore) {
            const err = this.handleSoccerAction(room, match, seatIndex, {
              type: 'AUCTION_NOMINATE_PLAYER',
              athleteId: regDecision.athleteId,
            });
            if (!err) return;
          }
          const otherActiveCanNominate =
            !canNominateMore &&
            this.getActiveAuctionSeatIndices(room, auc).some(
              (idx) => idx !== seatIndex && (auc.nominationsUsedBySeat?.[idx] ?? 0) < nominationsLimit
            );
          const fallbackErr = this.handleSoccerAction(room, match, seatIndex, {
            type: otherActiveCanNominate ? 'AUCTION_PASS_TURN' : 'AUCTION_LOCK_SQUAD',
          });
          if (fallbackErr && room.status === 'PLAYING' && !auc.activeLot) {
            this.openNextAuctionLot(room, match, true);
          }
          return;
        }
        // Guaranteed fallback if loop hit step cap
        if (room.status === 'PLAYING' && !auc.activeLot && auc.nominatorSeatIndex === seatIndex) {
          const otherActiveCanNominate =
            (auc.nominationsUsedBySeat?.[seatIndex] ?? 0) >= nominationsLimit &&
            this.getActiveAuctionSeatIndices(room, auc).some(
              (idx) => idx !== seatIndex && (auc.nominationsUsedBySeat?.[idx] ?? 0) < nominationsLimit
            );
          const fallbackErr = this.handleSoccerAction(room, match, seatIndex, {
            type: otherActiveCanNominate ? 'AUCTION_PASS_TURN' : 'AUCTION_LOCK_SQUAD',
          });
          if (fallbackErr && room.status === 'PLAYING' && !auc.activeLot) {
            this.openNextAuctionLot(room, match, true);
          }
        }
        return;
      }

      // B. Bot's Active Bidding Turn — guaranteed forward progress
      if (
        auc.activeLot &&
        auc.activeLot.phase === 'BIDDING' &&
        auc.activeLot.activeBidderSeatIndex === seatIndex
      ) {
        let skipPowerCards = false;
        for (let step = 0; step < 4; step++) {
          if (
            room.status !== 'PLAYING' ||
            !auc.activeLot ||
            auc.activeLot.phase !== 'BIDDING' ||
            auc.activeLot.activeBidderSeatIndex !== seatIndex ||
            auc.lockedSeats.includes(seatIndex)
          ) {
            return;
          }
          const tradePool = this.buildSoccerUnavailablePool(room, match, seatIndex, true);
          const decision = chooseAuctionBotBidDecision({
            botName,
            botSeatIndex: seatIndex,
            botFormation: resolveFormation(sm.formationId),
            botPitchSlots: sm.pitchSlots,
            botPowerState: this.ensureSeatPowerState(sm),
            botCoins: sm.coins ?? 0,
            activeLot: auc.activeLot,
            mode: modeDef,
            league: match.league,
            specialCard: match.specialCard,
            auctionConfig: auc.config,
            unavailablePool: tradePool,
            turnNumber: match.turnNumber,
            skipPowerCards: skipPowerCards || step >= 2,
          });

          if (decision.kind === 'ACTIVATE_BONUS_POWER') {
            const err = this.handleSoccerAction(room, match, seatIndex, {
              type: 'SOCCER_ACTIVATE_BONUS_POWER',
              powerId: decision.powerId,
            });
            if (err) skipPowerCards = true;
            continue;
          }
          if (decision.kind === 'EXECUTE_TRADE_POWER') {
            const err = this.handleSoccerAction(room, match, seatIndex, {
              type: 'SOCCER_EXECUTE_TRADE_POWER',
              powerId: decision.powerId,
              groupKey: decision.groupKey,
              slotKey: decision.slotKey,
              legendId: decision.legend.athleteId,
            });
            if (err) skipPowerCards = true;
            continue;
          }
          if (decision.kind === 'PLACE_BID') {
            const err = this.handleSoccerAction(room, match, seatIndex, {
              type: 'AUCTION_PLACE_BID',
              amount: decision.amount,
            });
            if (!err) return;
          }
          const passErr = this.handleSoccerAction(room, match, seatIndex, {
            type: 'AUCTION_PASS_BID',
          });
          if (passErr && room.status === 'PLAYING' && auc.activeLot?.phase === 'BIDDING') {
            this.resolveActiveAuctionLotIfReady(room, match, seatIndex);
          }
          return;
        }
        // Guaranteed fallback if loop hit step cap
        if (
          room.status === 'PLAYING' &&
          auc.activeLot?.phase === 'BIDDING' &&
          auc.activeLot.activeBidderSeatIndex === seatIndex
        ) {
          const passErr = this.handleSoccerAction(room, match, seatIndex, {
            type: 'AUCTION_PASS_BID',
          });
          if (passErr && room.status === 'PLAYING' && auc.activeLot?.phase === 'BIDDING') {
            this.resolveActiveAuctionLotIfReady(room, match, seatIndex);
          }
        }
        return;
      }
      return;
    }

    // Mystery Mode bot: optionally place its Shield on one of its Hot Teammates once revealed
    if (
      modeDef.id === 'mode-mystery' &&
      sm.hotPlayerRevealed &&
      match.specialCard &&
      !sm.shieldUsed &&
      !match.mysteryHotPlayerOffer &&
      !match.powerFlip?.activeEvent &&
      !match.snatch?.pending
    ) {
      const ownHotSlots = Object.entries(sm.pitchSlots).filter(
        ([, c]) => c && !isLegendCard(c) && isSpecialPlayerTeammate(c, match.specialCard)
      );
      if (ownHotSlots.length > 0 && Math.random() < 0.5) {
        const [pickSlot] = ownHotSlots[crypto.randomInt(ownHotSlots.length)];
        this.handleMysteryShieldSet(room, match, seatIndex, botName, pickSlot);
      }
    }

    // Mystery Mode bot: optionally attempt Snatch once Hot Player is revealed (fair targeting without peeking at opponents' squads)
    if (
      modeDef.id === 'mode-mystery' &&
      sm.hotPlayerRevealed &&
      match.specialCard &&
      !match.mysteryHotPlayerOffer &&
      !match.powerFlip?.activeEvent &&
      !match.snatch?.pending &&
      !(match.snatch?.usedBySeats ?? []).includes(seatIndex)
    ) {
      const botTeammatesCount = Object.values(sm.pitchSlots).filter(
        (c) => c && isSpecialPlayerTeammate(c, match.specialCard)
      ).length;
      if (botTeammatesCount < 3) {
        const opponentSeats = room.seats.filter(
          (s) =>
            s.seatIndex !== seatIndex &&
            Boolean(match.seatMatches[s.seatIndex]) &&
            !match.seatMatches[s.seatIndex].mysteryFinalObjectiveRevealed
        );
        if (opponentSeats.length > 0 && Math.random() < 0.45) {
          const pickedTarget = opponentSeats[crypto.randomInt(opponentSeats.length)];
          this.handleMysterySnatchAttempt(
            room,
            match,
            seatIndex,
            botName,
            pickedTarget.seatIndex
          );
          if (room.status !== 'PLAYING') {
            return;
          }
        }
      }
    }

    // Mystery Mode bot: optionally trigger Power Flip after revealing the Hot Player when it still needs teammates
    if (
      modeDef.id === 'mode-mystery' &&
      sm.hotPlayerRevealed &&
      match.powerFlip &&
      !match.powerFlip.activeEvent &&
      !match.mysteryHotPlayerOffer &&
      !match.snatch?.pending &&
      !match.powerFlip.usedBySeats.includes(seatIndex) &&
      match.turnNumber >= 4 &&
      match.specialCard
    ) {
      const botTeammatesCount = Object.values(sm.pitchSlots).filter(
        (c) => c && isSpecialPlayerTeammate(c, match.specialCard)
      ).length;
      if (botTeammatesCount < 3 && Math.random() < 0.3) {
        const eligibleIds = this.getEligiblePowerFlipIds(
          room,
          match,
          modeDef,
          seatIndex,
          sm,
          frm,
          powerState
        );
        const activeBonusCnt = getActiveSnatchBonusPowerIds(
          modeDef,
          match.league,
          sm.pitchSlots,
          frm,
          match.specialCard,
          powerState
        ).length;
        const safeChoices = eligibleIds.filter((id) => {
          const def = POWER_CARD_BY_ID[id];
          if (!def) return false;
          if (def.category === 'BONUS' && match.questObjectiveId === 'HIGH_RATE') {
            return false;
          }
          return true;
        });
        const pickId =
          safeChoices.find((id) => POWER_CARD_BY_ID[id]?.category === 'TRADE') ?? safeChoices[0];
        if (pickId) {
          const pfErr = this.startPowerFlipEvent(room, match, seatIndex, botName, pickId);
          if (!pfErr) {
            return;
          }
        }
      }
    }

    // Mystery Mode bot: pick from the 3 clued Mystery Cards using ONLY the clue snapshot (zero peeking!).
    if (modeDef.id === 'mode-mystery') {
      if (match.mysteryHotPlayerOffer) return;
      const preBotQuest = this.evaluateSeatQuestObjective(match, modeDef, sm, frm, powerState);
      if (preBotQuest?.completed) {
        this.handleSoccerAction(room, match, seatIndex, { type: 'SOCCER_CALL_GAME_UP' });
        return;
      }
      if (match.phase === 'DRAW' && !match.mysteryTurnOffer) {
        this.dealMysteryTurnOffer(room, match);
        if (room.status !== 'PLAYING') return;
      }
      if (match.phase === 'DRAW' && match.mysteryTurnOffer?.seatIndex === seatIndex) {
        const offer = match.mysteryTurnOffer;
        let bestIdx = 0;
        let bestClueScore = -Infinity;
        offer.cards.forEach((c, idx) => {
          const clue = this.buildMysteryClue(c, idx, offer.clueKinds?.[idx]);
          let sc = 1;
          if (clue.clueKind === 'POSITION') {
            const posSlots = Object.entries(sm.pitchSlots).filter(([k]) =>
              k.startsWith(`${clue.clueValue}-`)
            );
            const weakestInPos = posSlots.reduce((min, [, existing]) => {
              if (!existing) return -100;
              return Math.min(min, existing.points ?? 0);
            }, 100);
            sc += Math.max(0, 12 - weakestInPos);
          } else if (clue.clueKind === 'TIER') {
            const qId = match.questObjectiveId;
            if (!sm.hotPlayerRevealed && (clue.clueValue === 'Gold' || clue.clueValue === 'Elite' || clue.clueValue === 'Legend')) {
              sc += 35;
            } else if (qId === 'GOLD_MINE' && clue.clueValue === 'Gold') {
              sc += 28;
            } else if (qId === 'BALANCED' && (clue.clueValue === 'Silver' || clue.clueValue === 'Gold' || clue.clueValue === 'Elite')) {
              sc += 18;
            } else if (clue.clueValue === 'Elite') {
              sc += 12;
            } else if (clue.clueValue === 'Gold') {
              sc += 8;
            } else if (clue.clueValue === 'Silver') {
              sc += 2;
            }
          } else if (sm.hotPlayerRevealed && match.specialCard) {
            if (clue.clueKind === 'CLUB' && !isWorldCupLeague(match.league)) {
              if (clue.clueValue.toLowerCase() === (match.specialCard.club || '').trim().toLowerCase()) {
                sc += 42;
              }
            } else if (clue.clueKind === 'NATION' && isWorldCupLeague(match.league)) {
              if (
                clue.clueValue.toLowerCase() ===
                (match.specialCard.nationality || '').trim().toLowerCase()
              ) {
                sc += 42;
              }
            } else if (clue.clueKind === 'CONTINENT') {
              if (
                clue.clueValue.toLowerCase() === getCardContinent(match.specialCard).toLowerCase()
              ) {
                sc += 14;
              }
            }
          }
          if (sc > bestClueScore) {
            bestClueScore = sc;
            bestIdx = idx;
          }
        });
        this.handleMysteryPickTurnCard(room, match, seatIndex, botName, offer.offerId, bestIdx);
      }
      if (match.phase === 'SWAP_OR_THROW' && sm.drawnCard) {
        const card = sm.drawnCard;
        const samePosEntries = Object.entries(sm.pitchSlots).filter(([k]) =>
          k.startsWith(`${card.position}-`)
        );
        const cardIsMate =
          Boolean(sm.hotPlayerRevealed && match.specialCard) &&
          isSpecialPlayerTeammate(card, match.specialCard);
        const cardRarity = getCardRarityKey(card);
        const cardIsGoldPlus = cardRarity === 'GOLD' || cardRarity === 'ELITE' || cardRarity === 'LEGEND';

        let bestSlot: string | null = null;
        let bestGain = -Infinity;
        for (const [slotKey, existing] of samePosEntries) {
          if (!fitsOverseasLimit(Object.values(sm.pitchSlots), existing, card)) continue;
          const dupOwn = Object.entries(sm.pitchSlots).some(
            ([k, c]) =>
              k !== slotKey &&
              c &&
              (c.athleteId === card.athleteId ||
                c.name.trim().toLowerCase() === card.name.trim().toLowerCase())
          );
          if (dupOwn) continue;
          if (!existing) {
            bestSlot = slotKey;
            bestGain = 999;
            break;
          }
          const existingIsMate =
            Boolean(sm.hotPlayerRevealed && match.specialCard) &&
            isSpecialPlayerTeammate(existing, match.specialCard);
          const existingRarity = getCardRarityKey(existing);
          const existingIsGoldPlus = existingRarity === 'GOLD' || existingRarity === 'ELITE' || existingRarity === 'LEGEND';
          const qId = match.questObjectiveId;
          let gain = (card.points ?? 0) - (existing.points ?? 0);
          if (cardIsMate && !existingIsMate) gain += 55;
          if (!cardIsMate && existingIsMate) gain -= 65;
          if (!sm.hotPlayerRevealed) {
            if (cardIsGoldPlus && !existingIsGoldPlus) gain += 42;
            if (!cardIsGoldPlus && existingIsGoldPlus) gain -= 45;
          } else if (qId === 'GOLD_MINE') {
            const cardQualifies = cardRarity === 'GOLD' || cardRarity === 'LEGEND';
            const existQualifies = existingRarity === 'GOLD' || existingRarity === 'LEGEND';
            if (cardQualifies && !existQualifies) gain += 36;
            if (!cardQualifies && existQualifies) gain -= 38;
          } else if (qId === 'DREAM_TEAM') {
            if (cardRarity === 'LEGEND' && existingRarity !== 'LEGEND') gain += 45;
            if (cardRarity !== 'LEGEND' && existingRarity === 'LEGEND') gain -= 50;
          } else if (qId === 'HIGH_RATE') {
            gain = ((card.points ?? 0) - (existing.points ?? 0)) * 3 + gain;
          }
          if (gain > bestGain) {
            bestGain = gain;
            bestSlot = slotKey;
          }
        }
        if (bestSlot && bestGain > 0) {
          const swapErr = this.handleSoccerAction(room, match, seatIndex, {
            type: 'SOCCER_SWAP_SLOT',
            slotKey: bestSlot,
          });
          if (swapErr && room.status === 'PLAYING' && match.phase === 'SWAP_OR_THROW') {
            this.handleSoccerAction(room, match, seatIndex, {
              type: 'SOCCER_THROW_DRAWN',
            });
          }
        } else {
          this.handleSoccerAction(room, match, seatIndex, {
            type: 'SOCCER_THROW_DRAWN',
          });
        }
      }
      if (room.status === 'PLAYING' && match.activeSeatIndex === seatIndex && !match.mysteryHotPlayerOffer) {
        const postBotQuest = this.evaluateSeatQuestObjective(match, modeDef, sm, frm, powerState);
        if (postBotQuest?.completed) {
          this.handleSoccerAction(room, match, seatIndex, { type: 'SOCCER_CALL_GAME_UP' });
          return;
        }
        this.checkQuestFinalResponseTrigger(room, match, seatIndex, botName);
      }
      return;
    }

    // Mystery Mode bot execution (unchanged)
    const otherSquadsPool = this.buildSoccerUnavailablePool(room, match, seatIndex, false);

    const botRes = executeFairSinglePlayerBotTurn({
      botName,
      botSeatIndex: seatIndex,
      botFormation: frm,
      botPitchSlots: sm.pitchSlots,
      botPowerState: powerState,
      decks: match.decks,
      discardPile: match.discardPile,
      mode: modeDef,
      league: match.league,
      specialCard: match.specialCard,
      turnNumber: match.turnNumber,
      unavailablePool: otherSquadsPool,
      hotPlayerUnlocked: sm.hotPlayerRevealed,
    });

    sm.pitchSlots = botRes.botPitchSlots;
    sm.powerState = botRes.botPowerState;
    sm.powerBonusPts = botRes.botPowerState.directBonusPointsTotal;
    sm.usedLegendClubs = botRes.botPowerState.usedTradeKeysByCard.LEGEND_TRADE ?? [];
    match.decks = botRes.decks;
    match.discardPile = botRes.discardPile;

    if (botRes.revealedHotPlayerThisTurn && !sm.hotPlayerRevealed) {
      sm.hotPlayerRevealed = true;
      sm.hotPlayerRevealedTurn = match.turnNumber;
      sm.hotPlayerRevealedAt = Date.now();
      this.recordSoccerTelemetry(room, match, seatIndex, 'HOT_PLAYER_REVEALED', {
        hotPlayerId: match.specialCard?.athleteId ?? null,
        byBot: true,
      });
    } else {
      this.recordSoccerTelemetry(room, match, seatIndex, 'SWAP_SLOT', {
        byBot: true,
        summaryLogs: botRes.logs,
      });
    }

    for (const line of botRes.logs) {
      match.logs.unshift(line);
    }
    match.logs = match.logs.slice(0, 14);

    if (botRes.endedByEmptyDeck) {
      this.finishSoccerMatch(room, match, 'ENDED_EMPTY_DECK', null, 'Position Decks Emptied');
      return;
    }

    if (botRes.victoryTriggered) {
      const phase = mapVictoryTypeToSoccerPhase(botRes.victoryTriggered);
      const reason =
        botRes.victoryTriggered === 'KO_100'
          ? modeDef.id === 'mode-balance'
            ? '85-Point Knockout'
            : `${modeDef.koThreshold ?? 100}-Point Knockout`
          : botRes.victoryTriggered === 'SQUAD_VICTORY'
          ? `${modeDef.title} Victory`
          : botRes.victoryTriggered === 'FINAL_WHISTLE'
          ? 'Final Whistle'
          : 'Position Decks Emptied';
      this.finishSoccerMatch(room, match, phase, seatIndex, reason);
      return;
    }

    this.advanceSoccerTurn(room, match);
  }

  private executeNbaBotTurn(room: InternalRoom, match: InternalNbaMatch, seatIndex: number) {
    const sm = match.seatMatches[seatIndex];
    const botName = room.seats.find((s) => s.seatIndex === seatIndex)?.displayName ?? 'Bot GM';

    const evaluateCandidateFive = (five: NbaPlayerCard[]): number => {
      const arranged = optimizeFiveCardCourtPlacement(five);
      const sc = scoreNbaLineup(arranged, {
        mode: match.mode,
        featuredPlayer: match.featuredPlayer,
        powerBonusPts: sm.powerBonusPts,
        usedTeammatePower: sm.usedTeammatePower,
        usedChemistryPower: sm.usedChemistryPower,
        usedConferencePower: sm.usedConferencePower,
        usedEliteMaxPower: sm.usedEliteMaxPower,
        usedAllStarPower: sm.usedAllStarPower,
        usedLegendTeams: sm.usedLegendTeams,
      });
      if (sc.hasDuplicates) return -999;
      return (
        sc.totalScore * 3 +
        sc.legalPositionCount * 16 +
        sc.glowingPowerCount * 15 +
        (sc.hasRequiredPowerUnlock ? 28 : 0) +
        sc.unlocks.eliteCount * 4
      );
    };

    const botCards = NBA_POSITIONS.map((p) => sm.slots[p]).filter((c): c is NbaPlayerCard => c !== null);
    const currentEval = evaluateCandidateFive(botCards);

    let drawn: NbaPlayerCard | undefined;
    let tookDiscard = false;
    const topDisc =
      match.discardPile.length > 0 ? match.discardPile[match.discardPile.length - 1] : null;

    if (
      topDisc &&
      !botCards.some((c) => c.name.trim().toLowerCase() === topDisc.name.trim().toLowerCase())
    ) {
      let bestWithDiscard = -999;
      for (let i = 0; i < botCards.length; i++) {
        const trial = [...botCards];
        trial[i] = topDisc;
        bestWithDiscard = Math.max(bestWithDiscard, evaluateCandidateFive(trial));
      }
      if (bestWithDiscard > currentEval + 8) {
        drawn = match.discardPile.pop();
        tookDiscard = true;
      }
    }

    if (!drawn) {
      if (match.deck.length === 0) {
        this.finishNbaMatch(room, match, 'ENDED_EMPTY_DECK', null);
        return;
      }
      drawn = match.deck.pop()!;
    }

    let bestIdx = -1;
    let bestScore = tookDiscard ? -999 : currentEval;
    const isDup = botCards.some(
      (c) => c.name.trim().toLowerCase() === drawn!.name.trim().toLowerCase()
    );

    if (!isDup) {
      for (let i = 0; i < botCards.length; i++) {
        const trial = [...botCards];
        trial[i] = drawn;
        const val = evaluateCandidateFive(trial);
        if (val > bestScore) {
          bestScore = val;
          bestIdx = i;
        }
      }
    }

    if (bestIdx !== -1) {
      const replaced = botCards[bestIdx];
      const nextFive = [...botCards];
      nextFive[bestIdx] = drawn;
      sm.slots = optimizeFiveCardCourtPlacement(nextFive);
      match.discardPile.push(replaced);
      match.logs.unshift(`${botName} subbed ${drawn.name} into their Starting 5.`);
    } else {
      match.discardPile.push(drawn);
      match.logs.unshift(`${botName} drew and threw ${drawn.name}.`);
    }

    // Evaluate bot NBA power cards
    const postScore = scoreNbaLineup(sm.slots, {
      mode: match.mode,
      featuredPlayer: match.featuredPlayer,
      powerBonusPts: sm.powerBonusPts,
      usedTeammatePower: sm.usedTeammatePower,
      usedChemistryPower: sm.usedChemistryPower,
      usedConferencePower: sm.usedConferencePower,
      usedEliteMaxPower: sm.usedEliteMaxPower,
      usedAllStarPower: sm.usedAllStarPower,
      usedLegendTeams: sm.usedLegendTeams,
    });

    if (postScore.unlocks.hasTeammateUnlock && !sm.usedTeammatePower) {
      sm.usedTeammatePower = true;
      sm.powerBonusPts += 10;
    }
    if (postScore.unlocks.hasChemistryUnlock && !sm.usedChemistryPower) {
      sm.usedChemistryPower = true;
      sm.powerBonusPts += 20;
    }
    if (match.mode === 'REGULAR' && postScore.unlocks.hasConferenceUnlock && !sm.usedConferencePower) {
      sm.usedConferencePower = true;
      sm.powerBonusPts += 10;
    }
    if (postScore.unlocks.hasEliteMaxUnlock && !sm.usedEliteMaxPower) {
      sm.usedEliteMaxPower = true;
      sm.powerBonusPts += 10;
    }
    if (match.mode === 'ALL_STAR' && postScore.unlocks.hasAllStarUnlock && !sm.usedAllStarPower) {
      sm.usedAllStarPower = true;
      sm.powerBonusPts += 10;
    }
    if (postScore.unlocks.unusedLegendTeams.length > 0) {
      const teamToRedeem = postScore.unlocks.unusedLegendTeams[0];
      const currentFive = NBA_POSITIONS.map((p) => sm.slots[p]).filter(
        (c): c is NbaPlayerCard => c !== null
      );
      const ownedNames = new Set(currentFive.map((c) => c.name.trim().toLowerCase()));
      const availableLegend = getModeLegendsPool(match.mode).find(
        (l) => !ownedNames.has(l.name.trim().toLowerCase())
      );
      if (availableLegend) {
        let weakestIdx = -1;
        let lowestPts = 10;
        currentFive.forEach((c, idx) => {
          const eff = getEffectiveNbaCardPoints(c, match.featuredPlayer).effectivePoints;
          if (c.tier !== 'LEGEND' && eff < lowestPts) {
            lowestPts = eff;
            weakestIdx = idx;
          }
        });
        if (weakestIdx !== -1) {
          sm.usedLegendTeams.push(teamToRedeem);
          match.discardPile.push(currentFive[weakestIdx]);
          currentFive[weakestIdx] = availableLegend;
          sm.slots = optimizeFiveCardCourtPlacement(currentFive);
          match.logs.unshift(
            `${botName} redeemed 3+ ${teamToRedeem} for Legend ${availableLegend.name}!`
          );
        }
      }
    }

    const finalCheck = scoreNbaLineup(sm.slots, {
      mode: match.mode,
      featuredPlayer: match.featuredPlayer,
      powerBonusPts: sm.powerBonusPts,
      usedTeammatePower: sm.usedTeammatePower,
      usedChemistryPower: sm.usedChemistryPower,
      usedConferencePower: sm.usedConferencePower,
      usedEliteMaxPower: sm.usedEliteMaxPower,
      usedAllStarPower: sm.usedAllStarPower,
      usedLegendTeams: sm.usedLegendTeams,
      isCaller: true,
      endedByBuzzerBeater: true,
    });

    if (
      finalCheck.canFinishGame &&
      ((match.turnNumber >= 6 && finalCheck.totalScore >= 52) || match.turnNumber >= 10)
    ) {
      match.logs.unshift(`${botName} called Final Buzzer (+15 PTS)!`);
      match.logs = match.logs.slice(0, 14);
      this.finishNbaMatch(room, match, 'ENDED_BUZZER_BEATER', seatIndex);
      return;
    }

    match.logs = match.logs.slice(0, 14);
    this.advanceNbaTurn(room, match);
  }

  private serializeForSeat(
    room: InternalRoom,
    mySeatIndex: number,
    options?: { includeMarket?: boolean }
  ): MultiplayerRoomSnapshot {
    const mySeat = room.seats.find((s) => s.seatIndex === mySeatIndex) ?? room.seats[0];
    const resolvedSeatIndex = mySeat?.seatIndex ?? mySeatIndex;
    const seats: RoomSeatInfo[] = room.seats.map((s) => ({
      seatIndex: s.seatIndex,
      playerId: s.playerId,
      displayName: s.displayName,
      isHost: s.isHost,
      isBot: s.isBot,
      ready: s.ready,
      connected: s.connected,
      formationId: s.formationId,
    }));

    let serializedMatch: SoccerMatchSnapshot | NbaMatchSnapshot | SquadMatch | null = null;
    if (room.match && room.match.kind === 'soccer' && room.match.seatMatches[resolvedSeatIndex]) {
      const m = room.match;
      const modeDef = getSoccerModeDef(m.ruleIds, m.league);
      const mySm = m.seatMatches[resolvedSeatIndex];
      const myPowerState = this.ensureSeatPowerState(mySm);
      const isEnded = room.status === 'ENDED';
      const finishType = isEnded ? mapSoccerPhaseToVictoryType(m.phase) : null;
      const isMystery = modeDef.id === 'mode-mystery';
      const canSeeHotPlayer = !isMystery || Boolean(mySm.hotPlayerRevealed) || isEnded;

      const seatScoreMap = new Map<number, SinglePlayerSquadScore>();
      const seatSummaries: MultiplayerSeatSummary[] = room.seats
        .filter((s) => Boolean(m.seatMatches[s.seatIndex]))
        .map((s) => {
          const sm = m.seatMatches[s.seatIndex];
          const pState = this.ensureSeatPowerState(sm);
          const frm = resolveFormation(sm.formationId);
          const questSnap =
            modeDef.id === 'mode-mystery'
              ? this.evaluateSeatQuestObjective(m, modeDef, sm, frm, pState)
              : null;
          const manSnap =
            modeDef.id === 'mode-mystery'
              ? null
              : this.evaluateSeatMysterymanObjective(m ? room : null, m, modeDef, sm, frm, pState);
          const sc = scoreSinglePlayerSquad({
            pitchSlots: sm.pitchSlots,
            formation: frm,
            mode: modeDef,
            league: m.league,
            specialCard: m.specialCard,
            powerState: pState,
            isCaller: m.callerSeat === s.seatIndex,
            finishType,
            skipPowerEvals: false,
            hotPlayerUnlocked: sm.hotPlayerRevealed,
            mysteryFinalObjectivePassed:
              modeDef.id === 'mode-mystery' ? Boolean(questSnap?.completed) : manSnap?.qualified,
          });
          seatScoreMap.set(s.seatIndex, sc);
          const usedLegendCount = (pState.usedTradeKeysByCard.LEGEND_TRADE ?? []).length;
          const completedObj = sc.objectiveEval.objectives.filter((o) => o.passed).length;
          // Auction rivals stay secret until the match ends, so their numbers never leave the server.
          if (modeDef.id === 'mode-auction' && !isEnded && s.seatIndex !== resolvedSeatIndex) {
            return {
              seatIndex: s.seatIndex,
              displayName: s.displayName,
              isBot: s.isBot,
              isHost: s.isHost,
              formationCode: '',
              cardCount: 0,
              liveScore: 0,
              powerBonusPts: 0,
              ruleBreakActive: false,
              usedLegendCount: 0,
              xpEligible: false,
              squadLocked: Boolean(m.auctionData?.lockedSeats.includes(s.seatIndex)),
            };
          }
          return {
            seatIndex: s.seatIndex,
            displayName: s.displayName,
            isBot: s.isBot,
            isHost: s.isHost,
            formationCode: frm.code,
            cardCount: sc.metrics.playerCount,
            liveScore: sc.totalMatchPoints,
            powerBonusPts: sc.directBonusPoints,
            teammateBonusPts: sc.teammateBonusPoints,
            ruleBreakActive: sc.ruleBreakActive,
            usedLegendCount,
            powerCount: pState.activationsUsed,
            xpEligible: sc.objectiveEval.allPassed || sc.ko100Eligible || sc.ruleBreakEligible,
            objectivesPassed:
              modeDef.id === 'mode-mystery' ? Boolean(manSnap?.qualified) : sc.objectiveEval.allPassed,
            objectivesCompletedCount: completedObj,
            objectivesTotalCount: sc.objectiveEval.objectives.length,
            goldOrHigherCount: sc.metrics.goldOrHigherCount,
            hotPlayerRevealed: Boolean(sm.hotPlayerRevealed),
            hotPlayerRevealedTurn: sm.hotPlayerRevealedTurn ?? null,
            teammatesCount:
              sm.hotPlayerRevealed || isEnded
                ? sc.metrics.specialTeammatesCount
                : 0,
            coins: modeDef.id === 'mode-auction' ? sm.coins ?? 0 : undefined,
            matchPoints: sc.totalMatchPoints,
            squadLocked: Boolean(m.auctionData?.lockedSeats.includes(s.seatIndex)),
            snatchProtected: false,
            mysteryQualified: modeDef.id === 'mode-mystery' ? Boolean(this.evaluateSeatQuestObjective(m, modeDef, sm, frm, pState)?.completed) : undefined,
            mysteryObjectiveName:
              modeDef.id === 'mode-mystery' && m.questObjectiveId
                ? QUEST_OBJECTIVE_BY_ID[m.questObjectiveId]?.name
                : undefined,
            mysteryObjectiveCompleted:
              modeDef.id === 'mode-mystery'
                ? Boolean(this.evaluateSeatQuestObjective(m, modeDef, sm, frm, pState)?.primaryMet)
                : undefined,
            mysteryObjectiveProgress:
              modeDef.id === 'mode-mystery'
                ? this.evaluateSeatQuestObjective(m, modeDef, sm, frm, pState)?.primaryProgressText
                : undefined,
            mysteryQualifiedSince:
              modeDef.id === 'mode-mystery' ? sm.questCompletedSince ?? null : undefined,
            exactGoldCount:
              modeDef.id === 'mode-mystery' ? countExactGoldCards(sm.pitchSlots) : undefined,
            protectedHotCount:
              modeDef.id === 'mode-mystery' && m.specialCard
                ? Object.values(sm.pitchSlots).filter(
                    (c) =>
                      c &&
                      isSpecialPlayerTeammate(c, m.specialCard) &&
                      (sm.shieldedAthleteId === c.athleteId ||
                        Boolean(m.snatch?.snatchedAthleteIds?.includes(c.athleteId)))
                  ).length
                : 0,
            snatchAvailable:
              modeDef.id === 'mode-mystery'
                ? Boolean(sm.hotPlayerRevealed) && !m.snatch?.usedBySeats?.includes(s.seatIndex)
                : undefined,
            questObjectiveMet:
              modeDef.id === 'mode-mystery'
                ? Boolean(this.evaluateSeatQuestObjective(m, modeDef, sm, frm, pState)?.primaryMet)
                : undefined,
            questCompleted:
              modeDef.id === 'mode-mystery'
                ? Boolean(this.evaluateSeatQuestObjective(m, modeDef, sm, frm, pState)?.completed)
                : undefined,
            questProgressText:
              modeDef.id === 'mode-mystery'
                ? this.evaluateSeatQuestObjective(m, modeDef, sm, frm, pState)?.primaryProgressText
                : undefined,
            questCompletedSince:
              modeDef.id === 'mode-mystery' ? sm.questCompletedSince ?? null : undefined,
            questSnatches: modeDef.id === 'mode-mystery' ? sm.questSnatches ?? 0 : undefined,
            questHotTrades: modeDef.id === 'mode-mystery' ? sm.questHotTrades ?? 0 : undefined,
            questFlipcards: modeDef.id === 'mode-mystery' ? sm.questFlipcards ?? 0 : undefined,
            questObjectiveRatio:
              modeDef.id === 'mode-mystery'
                ? this.evaluateSeatQuestObjective(m, modeDef, sm, frm, pState)?.objectiveRatio ?? 0
                : undefined,
            questChemistryRatio:
              modeDef.id === 'mode-mystery'
                ? this.evaluateSeatQuestObjective(m, modeDef, sm, frm, pState)?.chemistryRatio ?? 0
                : undefined,
          };
        });

      // Compute shared competition ranks for ended Auction Mode matches
      if (modeDef.id === 'mode-auction' && isEnded) {
        const sortedForRank = seatSummaries
          .map((sum) => ({
            sum,
            finalScore: sum.liveScore,
            hotTeammates: sum.teammatesCount ?? 0,
            remainingCoins: sum.coins ?? 0,
          }))
          .sort((a, b) => compareAuctionRankings(a, b));
        const ranks = assignAuctionRanks(sortedForRank);
        sortedForRank.forEach((entry, i) => {
          entry.sum.rank = ranks[i];
        });
      }
      if (modeDef.id === 'mode-mystery' && isEnded) {
        const sortedForRank = seatSummaries
          .map((sum) => ({
            sum,
            completed: Boolean(sum.questCompleted),
            squadPoints: sum.liveScore,
            hotTeammates: sum.teammatesCount ?? 0,
            completedSince: sum.questCompletedSince ?? null,
            objectiveRatio: sum.questObjectiveRatio ?? 0,
            chemistryRatio: sum.questChemistryRatio ?? 0,
          }))
          .sort((a, b) => compareQuestRankings(a, b));
        sortedForRank.forEach((entry, i) => {
          entry.sum.rank = i + 1;
        });
      }

      const myTradePool = this.buildSoccerUnavailablePool(
        room,
        m,
        resolvedSeatIndex,
        true,
        canSeeHotPlayer
      );
      const myFrm = resolveFormation(mySm.formationId);
      const myMysteryman = this.evaluateSeatMysterymanObjective(
        room,
        m,
        modeDef,
        mySm,
        myFrm,
        myPowerState
      );
      const myMysteryObj: MysteryFinalObjectiveStatus | null = myMysteryman
        ? {
            id: (mySm.mysteryFinalObjectiveId ?? 'HIGHRATE') as MysteryFinalObjectiveId,
            name: myMysteryman.revealed || isEnded ? myMysteryman.name ?? 'Hidden Objective' : 'Hidden Objective',
            requirement:
              myMysteryman.revealed || isEnded
                ? myMysteryman.requirement ?? 'Collect 3 Hot Teammates to reveal my demands.'
                : 'Collect 3 Hot Teammates to reveal my demands.',
            difficulty: 'Medium',
            revealed: myMysteryman.revealed || isEnded,
            current: myMysteryman.current,
            target: myMysteryman.target,
            passed: myMysteryman.qualified,
          }
        : null;
      const myShield = this.getMyShieldSnapshot(m, modeDef, mySm, isEnded);
      const myHotTrade = this.getMyHotTradeSnapshot(room, m, modeDef, resolvedSeatIndex, mySm, isEnded);
      const myScoreRes = scoreSinglePlayerSquad({
        pitchSlots: mySm.pitchSlots,
        formation: myFrm,
        mode: modeDef,
        league: m.league,
        specialCard: canSeeHotPlayer ? m.specialCard : null,
        powerState: myPowerState,
        isCaller: m.callerSeat === resolvedSeatIndex,
        finishType,
        unavailablePool: myTradePool,
        hotPlayerUnlocked: mySm.hotPlayerRevealed,
        mysteryFinalObjectivePassed: myMysteryman?.qualified,
      });

      const revealedSquads: SoccerMatchSnapshot['revealedSquads'] = isEnded
        ? Object.fromEntries(
            room.seats
              .filter((s) => Boolean(m.seatMatches[s.seatIndex]) && seatScoreMap.has(s.seatIndex))
              .map((s) => {
                const sm = m.seatMatches[s.seatIndex];
                const sc = seatScoreMap.get(s.seatIndex)!;
                return [
                  s.seatIndex,
                  {
                    formationId: sm.formationId,
                    pitchSlots: sm.pitchSlots,
                    powerState: this.ensureSeatPowerState(sm),
                    finalScore: sc.totalMatchPoints,
                    scoreBreakdown: toSoccerScoreBreakdown(sc),
                    objectivesPassed:
                      modeDef.id === 'mode-mystery'
                        ? Boolean(seatSummaries.find((x) => x.seatIndex === s.seatIndex)?.mysteryQualified)
                        : sc.objectiveEval.allPassed,
                  },
                ];
              })
          )
        : null;

      serializedMatch = {
        kind: 'soccer',
        league: m.league,
        modeId: modeDef.id,
        ruleIds: [modeDef.id],
        turnNumber: m.turnNumber,
        maxTurns: m.maxTurns,
        koThreshold: myScoreRes.koThreshold,
        activeSeatIndex: m.activeSeatIndex,
        phase: m.phase,
        finishReason: m.finishReason,
        specialCard: canSeeHotPlayer ? m.specialCard : null,
        myHotPlayerRevealed: Boolean(mySm.hotPlayerRevealed),
        myHotPlayerRevealedTurn: mySm.hotPlayerRevealedTurn ?? null,
        myHotPlayerRevealedAt: mySm.hotPlayerRevealedAt ?? null,
        myShield,
        myHotTrade,
        myMysteryObjective: myMysteryObj,
        myMysteryman: null,
        quest: isMystery
          ? (() => {
              const myQ = this.evaluateSeatQuestObjective(m, modeDef, mySm, myFrm, myPowerState);
              if (!myQ) return null;
              const pendingSeats = m.questFinalResponsePendingSeats ?? [];
              const trigSeat = m.questFinalResponseTriggeredBySeat ?? null;
              const chooserSeat = m.mysteryHotPlayerChosenBySeat ?? null;
              return {
                objectiveId: m.questObjectiveId ?? 'HIGH_RATE',
                myObjective: myQ,
                phase:
                  pendingSeats.length > 0
                    ? 'FINAL_RESPONSE'
                    : m.specialCard
                    ? 'POST_REVEAL'
                    : 'PRE_REVEAL',
                roundNumber: m.questRoundNumber ?? 1,
                maxRounds: m.questMaxRounds ?? QUEST_MAX_ROUNDS,
                hotPlayerUnlocked: Boolean(m.specialCard),
                hotPlayerChooserSeat: chooserSeat,
                hotPlayerChooserName:
                  chooserSeat !== null
                    ? room.seats.find((s) => s.seatIndex === chooserSeat)?.displayName ?? null
                    : null,
                finalResponseTriggeredBySeat: trigSeat,
                finalResponseTriggeredByName:
                  trigSeat !== null
                    ? room.seats.find((s) => s.seatIndex === trigSeat)?.displayName ?? null
                    : null,
                finalResponsePendingSeats: [...pendingSeats],
                incompleteQuest: Boolean(m.questIncompleteResult),
                latestEvent: m.questLatestEvent ?? null,
                seatStats: isEnded
                  ? Object.fromEntries(
                      room.seats.map((s) => {
                        const sm = m.seatMatches[s.seatIndex];
                        const prot = m.specialCard
                          ? Object.values(sm.pitchSlots).filter(
                              (c) =>
                                c &&
                                isSpecialPlayerTeammate(c, m.specialCard) &&
                                (sm.shieldedAthleteId === c.athleteId ||
                                  Boolean(m.snatch?.snatchedAthleteIds?.includes(c.athleteId)))
                            ).length
                          : 0;
                        return [
                          s.seatIndex,
                          {
                            snatches: sm.questSnatches ?? 0,
                            hotTrades: sm.questHotTrades ?? 0,
                            flipcards: sm.questFlipcards ?? 0,
                            protectedCount: prot,
                          },
                        ];
                      })
                    )
                  : undefined,
              } satisfies QuestMatchSnapshotState;
            })()
          : null,
        mysteryNoQualifiedWinner:
          modeDef.id === 'mode-mystery' && isEnded ? Boolean(m.mysteryNoQualifiedWinner) : undefined,
        mysteryTurnOffer: null,
        mysteryDraft:
          isMystery && !isEnded
            ? this.buildMysteryDraftSnapshot(room, m, resolvedSeatIndex)
            : null,
        mysteryHotPlayerOffer:
          isMystery && !isEnded && m.mysteryHotPlayerOffer
            ? ({
                offerId: m.mysteryHotPlayerOffer.offerId,
                chooserSeatIndex: m.mysteryHotPlayerOffer.seatIndex,
                chooserName:
                  room.seats.find((s) => s.seatIndex === m.mysteryHotPlayerOffer!.seatIndex)
                    ?.displayName ?? 'Manager',
                // Opponents NEVER see candidate clues before selection.
                cards:
                  m.mysteryHotPlayerOffer.seatIndex === resolvedSeatIndex
                    ? m.mysteryHotPlayerOffer.cards.map((c, idx) =>
                        this.buildMysteryClue(c, idx, m.mysteryHotPlayerOffer!.clueKinds?.[idx])
                      )
                    : [],
              } satisfies MysteryHotPlayerOfferSnapshot)
            : null,
        myIsHotPlayerChooser: Boolean(
          isMystery && m.mysteryHotPlayerOffer?.seatIndex === resolvedSeatIndex
        ),
        myCanOpenHotPlayerPick: Boolean(
          isMystery &&
            !isEnded &&
            !m.specialCard &&
            !m.mysteryHotPlayerOffer &&
            !mySm.hotPlayerRevealed &&
            countExactGoldCards(mySm.pitchSlots) >= QUEST_EXACT_GOLD_TO_REVEAL
        ),
        matchStartedAt: m.matchStartedAt || Date.now(),
        turnStartedAt: m.turnStartedAt || Date.now(),
        turnDurationSec: m.turnDurationSec || SOCCER_TURN_DURATION_SEC,
        serverNow: Date.now(),
        telemetryCount: m.telemetryEvents?.length ?? 0,
        telemetryEvents: isEnded ? m.telemetryEvents : undefined,
        deckCounts: {
          GK: m.decks.GK.length,
          DEF: m.decks.DEF.length,
          MID: m.decks.MID.length,
          ATK: m.decks.ATK.length,
        },
        topDiscard: m.discardPile.length > 0 ? m.discardPile[m.discardPile.length - 1] : null,
        discardCount: m.discardPile.length,
        mySeatIndex: resolvedSeatIndex,
        myFormationId: mySm.formationId,
        myPitchSlots: mySm.pitchSlots,
        myDrawnCard: mySm.drawnCard,
        pickedFromDiscardId: mySm.pickedFromDiscardId,
        myPowerState,
        myPowerBonusPts: myScoreRes.directBonusPoints,
        myScoreBreakdown: toSoccerScoreBreakdown(myScoreRes),
        myCanCallFinalWhistle: myScoreRes.canCallFinalWhistle,
        myKoEligible: myScoreRes.ko100Eligible,
        mySquadVictoryEligible: myScoreRes.squadVictoryEligible,
        myUsedTwentyPtsPower: myScoreRes.teammateBonusPoints > 0,
        myUsedLegendClubs: myPowerState.usedTradeKeysByCard.LEGEND_TRADE ?? [],
        myRuleBreakActive: myScoreRes.ruleBreakActive,
        myUsedSavannahPower: (myPowerState.usageCounts.SAVANNAH ?? 0) > 0,
        myUsedRisingSunPower: (myPowerState.usageCounts.RISING_SUN ?? 0) > 0,
        myUsedEuroSupremacyPower: (myPowerState.usageCounts.EURO_GLORY ?? 0) > 0,
        myUsedGlobalElevenPower: (myPowerState.usageCounts.WORLD_CHAMPIONS ?? 0) > 0,
        myUsedAmericanAlliancePower: (myPowerState.usageCounts.AMERICAN_CAPTAIN ?? 0) > 0,
        unavailableAthleteIds: Array.from(myTradePool.athleteIds),
        unavailableNames: Array.from(myTradePool.normalizedNames),
        callerSeat: m.callerSeat,
        winnerSeat: m.winnerSeat,
        seatSummaries,
        revealedSquads,
        auctionState:
          modeDef.id === 'mode-auction' && m.auctionData
            ? {
                config: m.auctionData.config,
                activeLot: m.auctionData.activeLot,
                deckCounts: {
                  GK: m.auctionData.auctionDecks.GK.length,
                  DEF: m.auctionData.auctionDecks.DEF.length,
                  MID: m.auctionData.auctionDecks.MID.length,
                  ATK: m.auctionData.auctionDecks.ATK.length,
                },
                nominatorSeatIndex: m.auctionData.nominatorSeatIndex,
                remainingDeckCount:
                  m.auctionData.auctionDecks.GK.length +
                  m.auctionData.auctionDecks.DEF.length +
                  m.auctionData.auctionDecks.MID.length +
                  m.auctionData.auctionDecks.ATK.length,
                retiredCount: m.auctionData.retiredAthleteIds.length,
                ...(() => {
                  const market = this.getAuctionMarketListings(m);
                  const includeMarket = options?.includeMarket !== false;
                  return {
                    marketVersion: market.version,
                    marketUnchanged: !includeMarket,
                    marketPlayers: includeMarket ? market.listings : [],
                  };
                })(),
                discardMarket: m.auctionData.discardMarket,
                myCoins: mySm.coins ?? 0,
                myDirectPurchaseUsed: Boolean(mySm.directPurchaseUsed),
                ...(() => {
                  const limit = normalizeAuctionNominations(m.auctionData!.config.nominationsPerParticipant);
                  const usedBySeat = m.auctionData!.nominationsUsedBySeat ?? {};
                  const used = usedBySeat[resolvedSeatIndex] ?? 0;
                  return {
                    myNominationsUsed: used,
                    myNominationsRemaining: Math.max(0, limit - used),
                    nominationsUsedBySeat: { ...usedBySeat },
                  };
                })(),
                seatCoins: Object.fromEntries(
                  room.seats
                    .filter((s) => isEnded || s.seatIndex === resolvedSeatIndex)
                    .map((s) => [s.seatIndex, m.seatMatches[s.seatIndex]?.coins ?? 0])
                ),
                purchasedThisTurn: m.auctionData.purchasedThisTurn,
                purchaseHistory: isEnded
                  ? m.auctionData.purchaseHistory
                  : m.auctionData.purchaseHistory.filter((p) => p.seatIndex === resolvedSeatIndex),
                ownedAthleteIdsCount: Object.keys(m.auctionData.ownershipByAthleteId).length,
                lockedSeats: m.auctionData.lockedSeats,
                transferRoulette: (() => {
                  const myUsed = Boolean(mySm.transferRouletteUsed);
                  const activeSession = mySm.transferRouletteSession ?? null;
                  const isElim = Boolean(
                    m.auctionData!.lockedSeats?.includes(resolvedSeatIndex)
                  );
                  const isSlottingWon =
                    m.auctionData!.activeLot?.phase === 'ASSIGN_SLOT' &&
                    m.auctionData!.activeLot.winnerSeatIndex === resolvedSeatIndex;
                  const availCoins = this.getSeatAvailableCoinsForRoulette(
                    m.auctionData!,
                    mySm,
                    resolvedSeatIndex
                  );
                  const insufficientCoins = availCoins < AUCTION_TRANSFER_ROULETTE_COST;
                  const poolTooSmall =
                    !myUsed &&
                    !activeSession &&
                    this.getAvailableTransferRoulettePool(room, m, m.auctionData!).length <
                      AUCTION_TRANSFER_ROULETTE_OPTIONS;
                  const canActivate =
                    !isEnded &&
                    !isElim &&
                    !myUsed &&
                    !activeSession &&
                    !isSlottingWon &&
                    !insufficientCoins &&
                    !poolTooSmall;
                  return {
                    cost: AUCTION_TRANSFER_ROULETTE_COST,
                    myUsed,
                    canActivate,
                    insufficientCoins,
                    poolTooSmall,
                    activeSession,
                  } satisfies AuctionTransferRouletteSnapshotState;
                })(),
                hijack: (() => {
                  const myUsed = Boolean(mySm.hijackUsed);
                  const check = this.getSeatHijackDisabledReason(
                    room,
                    m,
                    m.auctionData!,
                    resolvedSeatIndex
                  );
                  const lot = m.auctionData!.activeLot;
                  const currentLotPrice =
                    lot &&
                    lot.phase === 'BIDDING' &&
                    !this.isCardOwnedInAuction(room, m, m.auctionData!, lot.player.athleteId)
                      ? getPlayerHijackPrice(lot.player, m.auctionData!.config)
                      : null;
                  const myPendingForCurrentLot = Boolean(check.pendingEntry);
                  const reservedCoins = this.getSeatReservedHijackCoins(
                    m.auctionData!,
                    resolvedSeatIndex
                  );
                  return {
                    myUsed,
                    myPendingForCurrentLot,
                    myPendingPrice: check.pendingEntry?.price ?? null,
                    currentLotPrice,
                    canActivate: !isEnded && !myUsed && !myPendingForCurrentLot && !check.reason && check.price !== null,
                    disabledReason: check.reason,
                    reservedCoins,
                  } satisfies AuctionHijackSnapshotState;
                })(),
              }
            : null,
        hotRush: null,
        powerFlip:
          modeDef.id === 'mode-mystery'
            ? (() => {
                const pf = m.powerFlip ?? { eventNumber: 0, usedBySeats: [], activeEvent: null };
                const myUsed = pf.usedBySeats.includes(resolvedSeatIndex);
                const eligiblePowerIds = this.getEligiblePowerFlipIds(
                  room,
                  m,
                  modeDef,
                  resolvedSeatIndex,
                  mySm,
                  myFrm,
                  myPowerState,
                  myTradePool
                );
                const hasPool =
                  this.getAvailableHotRushTeammates(room, m).filter(({ card }) =>
                    hasPlaceForPlayer(mySm.pitchSlots, card)
                  ).length > 0;
                const canTrigger =
                  !isEnded &&
                  Boolean(mySm.hotPlayerRevealed) &&
                  !pf.activeEvent &&
                  !m.mysteryHotPlayerOffer &&
                  !m.snatch?.pending &&
                  !myUsed &&
                  eligiblePowerIds.length > 0 &&
                  hasPool;
                return {
                  eventNumber: pf.eventNumber,
                  usedBySeats: [...pf.usedBySeats],
                  myUsed,
                  canTrigger,
                  eligiblePowerIds,
                  flippedPowerIds: [...(myPowerState.flippedPowerIds ?? [])],
                  activeEvent: pf.activeEvent
                    ? {
                        eventId: pf.activeEvent.eventId,
                        eventNumber: pf.activeEvent.eventNumber,
                        triggeredBySeat: pf.activeEvent.triggeredBySeat,
                        triggeredByName: pf.activeEvent.triggeredByName,
                        flippedPowerId: pf.activeEvent.flippedPowerId,
                        startedAt: pf.activeEvent.startedAt,
                        status: pf.activeEvent.status,
                        myCard:
                          pf.activeEvent.triggeredBySeat === resolvedSeatIndex
                            ? pf.activeEvent.card
                            : null,
                      }
                    : null,
                } satisfies PowerFlipMatchSnapshotState;
              })()
            : null,
        snatch:
          modeDef.id === 'mode-mystery'
            ? (() => {
                const sn = this.ensureMysterySnatchState(m);
                const myUsed = sn.usedBySeats.includes(resolvedSeatIndex);
                const activeBonusPowerIds = getActiveSnatchBonusPowerIds(
                  modeDef,
                  m.league,
                  mySm.pitchSlots,
                  myFrm,
                  m.specialCard,
                  myPowerState
                );
                const activeBonusPowerCount = activeBonusPowerIds.length;
                const hasOpponent = room.seats.some(
                  (s) => s.seatIndex !== resolvedSeatIndex && Boolean(m.seatMatches[s.seatIndex])
                );
                const buttonState: SnatchButtonState = myUsed
                  ? 'USED'
                  : !mySm.hotPlayerRevealed
                  ? 'LOCKED'
                  : activeBonusPowerCount < SNATCH_REQUIRED_BONUS_POWERS
                  ? 'PROGRESS'
                  : 'READY';
                const canActivate =
                  !isEnded &&
                  buttonState === 'READY' &&
                  !m.mysteryHotPlayerOffer &&
                  !m.powerFlip?.activeEvent &&
                  !sn.pending &&
                  hasOpponent;

                const redactResultForSeat = (
                  res: SnatchResultSnapshot | null | undefined
                ): SnatchResultSnapshot | null => {
                  if (!res) return null;
                  const involved =
                    isEnded ||
                    res.initiatorSeatIndex === resolvedSeatIndex ||
                    res.targetSeatIndex === resolvedSeatIndex;
                  if (involved) return res;
                  return {
                    ...res,
                    snatchedCard: null,
                    givenCard: null,
                  };
                };

                const pending =
                  sn.pending?.seatIndex === resolvedSeatIndex ? sn.pending : null;
                const targetSmPending = pending ? m.seatMatches[pending.targetSeatIndex] : null;
                const pendingCard =
                  pending && pending.phase !== 'PICK_TARGET' && pending.targetSlotKey
                    ? targetSmPending?.pitchSlots[pending.targetSlotKey] ?? null
                    : null;
                const pendingCandidates =
                  pending && pending.phase === 'PICK_TARGET' && targetSmPending
                    ? (pending.targetSlotKeys ?? [])
                        .map((k) => {
                          const c = targetSmPending.pitchSlots[k];
                          return c ? { slotKey: k, card: c } : null;
                        })
                        .filter((x): x is { slotKey: string; card: PlayerCard } => Boolean(x))
                    : undefined;

                return {
                  requiredBonusPowers: SNATCH_REQUIRED_BONUS_POWERS,
                  activeBonusPowerCount,
                  activeBonusPowerIds,
                  myUsed,
                  usedBySeats: [...sn.usedBySeats],
                  buttonState,
                  canActivate,
                  choosingSeatIndex: sn.pending?.seatIndex ?? null,
                  myPending: pending
                    ? pending.phase === 'PICK_TARGET'
                      ? {
                          attemptId: pending.attemptId,
                          targetSeatIndex: pending.targetSeatIndex,
                          targetName:
                            room.seats.find((s) => s.seatIndex === pending.targetSeatIndex)
                              ?.displayName ?? 'Manager',
                          phase: 'PICK_TARGET',
                          targetCandidates: pendingCandidates,
                          snatchedCard: null,
                          slotKeys: [],
                          msLeft: Math.max(0, pending.deadlineAt - Date.now()),
                        }
                      : pendingCard
                      ? {
                          attemptId: pending.attemptId,
                          targetSeatIndex: pending.targetSeatIndex,
                          targetName:
                            room.seats.find((s) => s.seatIndex === pending.targetSeatIndex)
                              ?.displayName ?? 'Manager',
                          phase: 'CHOOSE_SWAP',
                          snatchedCard: pendingCard,
                          slotKeys: pending.slotKeys,
                          msLeft: Math.max(0, pending.deadlineAt - Date.now()),
                        }
                      : null
                    : null,
                  myLastResult: redactResultForSeat(sn.lastResultBySeat[resolvedSeatIndex] ?? null),
                  latestResult: redactResultForSeat(sn.latestResult),
                } satisfies SnatchMatchSnapshotState;
              })()
            : null,
        triviaState:
          modeDef.id === 'mode-trivia' && m.triviaData
            ? (() => {
                const trv = m.triviaData!;
                const isMyActiveTurn = !isEnded && m.activeSeatIndex === resolvedSeatIndex;
                const activeSeatInfo = room.seats.find((s) => s.seatIndex === m.activeSeatIndex);
                const activeName = activeSeatInfo?.displayName ?? 'Manager';
                const activeDiff = trv.activeQuestion?.question.difficulty ?? null;
                const activeCat = trv.activeQuestion?.question.category ?? null;

                let activeStatusLabel = `${activeName} is choosing a question...`;
                if (isEnded) {
                  activeStatusLabel = 'Match Complete';
                } else if (trv.turnPhase === 'KICKOFF') {
                  activeStatusLabel = `${activeName} goes first...`;
                } else if (trv.turnPhase === 'DIFFICULTY_SELECTION') {
                  activeStatusLabel = `${activeName} is picking a difficulty...`;
                } else if (trv.turnPhase === 'QUESTION_ACTIVE') {
                  activeStatusLabel = `${activeName} is answering a ${activeDiff ?? ''} ${activeCat ?? 'Football'} question...`;
                } else if (trv.turnPhase === 'ANSWER_REVEAL') {
                  activeStatusLabel = `The answer was ${trv.activeQuestion?.question.correctAnswer ?? ''}`;
                } else if (trv.turnPhase === 'INTERCEPT_WINDOW') {
                  activeStatusLabel = `${activeName} missed! Rivals can intercept...`;
                } else if (trv.turnPhase === 'REWARD_SELECTION') {
                  activeStatusLabel = `${activeName} answered right & is choosing a player...`;
                }

                const myUsedSet = new Set(trv.seatUsedQuestionIds[resolvedSeatIndex] ?? []);
                const diffAvail = computeTriviaDifficultyAvailability({
                  league: m.league,
                  availablePool: trv.availablePool,
                  formation: myFrm,
                  pitchSlots: mySm.pitchSlots,
                  seatUsedQuestionIds: myUsedSet,
                });

                const myStats = trv.seatStats[resolvedSeatIndex];
                // Every manager sees the question in play, but NEVER a rival's hint, answer or reward options
                const liveQuestion =
                  !isEnded && trv.activeQuestion
                    ? {
                        category: trv.activeQuestion.question.category,
                        difficulty: trv.activeQuestion.question.difficulty,
                        prompt: trv.activeQuestion.question.prompt,
                        interceptedFrom: trv.activeQuestion.interceptedFrom?.name ?? null,
                      }
                    : null;
                const privateQuestion =
                  isMyActiveTurn && trv.activeQuestion && trv.turnPhase !== 'INTERCEPT_WINDOW' && trv.turnPhase !== 'ANSWER_REVEAL'
                    ? {
                        questionId: trv.activeQuestion.question.id,
                        league: trv.activeQuestion.question.league,
                        category: trv.activeQuestion.question.category,
                        difficulty: trv.activeQuestion.question.difficulty,
                        answerKind: trv.activeQuestion.question.answerKind,
                        prompt: trv.activeQuestion.question.prompt,
                        hintUsedThisTurn: trv.activeQuestion.hintUsedThisTurn,
                        doubleChanceOn: trv.activeQuestion.doubleChanceOn === true,
                        onSecondTry: trv.activeQuestion.onSecondTry === true,
                        hotRushOn: trv.activeQuestion.hotRushOn === true,
                        hotRushAvailable:
                          trv.activeQuestion.question.difficulty === 'HARD' &&
                          getTriviaHotRushPool(trv.availablePool, myFrm, m.specialCard, mySm.pitchSlots).length > 0,
                        hintText: trv.activeQuestion.hintUsedThisTurn
                          ? trv.activeQuestion.question.hint
                          : null,
                        submittedAnswer: trv.activeQuestion.submittedAnswer,
                        isCorrect: trv.activeQuestion.isCorrect,
                        correctAnswer:
                          trv.activeQuestion.isCorrect !== null
                            ? trv.activeQuestion.question.correctAnswer
                            : null,
                        explanation:
                          trv.activeQuestion.isCorrect !== null
                            ? trv.activeQuestion.question.explanation
                            : null,
                      }
                    : null;

                const privateRewardOptions =
                  isMyActiveTurn &&
                  trv.turnPhase === 'REWARD_SELECTION' &&
                  trv.reservedRewardOptions
                    ? trv.reservedRewardOptions
                    : null;

                return {
                  turnPhase: trv.turnPhase,
                  turnStartedAt: trv.turnStartedAt,
                  turnExpiresAt: trv.turnExpiresAt,
                  turnDurationSec: trv.turnDurationSec,
                  activeDifficulty: activeDiff,
                  activeCategory: activeCat,
                  activeStatusLabel,
                  kickoffCounting: trv.turnPhase === 'KICKOFF' && !trv.kickoffWaiting?.length,
                  kickoffWaitingFor: room.seats
                    .filter((s) => s.seatIndex !== resolvedSeatIndex && trv.kickoffWaiting?.includes(s.seatIndex))
                    .map((s) => s.displayName),
                  canIntercept:
                    !isEnded &&
                    trv.turnPhase === 'INTERCEPT_WINDOW' &&
                    (trv.interceptWaiting ?? []).includes(resolvedSeatIndex),
                  difficultyAvailability: diffAvail,
                  remainingPoolCount: trv.availablePool.length,
                  myHintsRemaining: myStats?.hintsRemaining ?? 0,
                  myHintsTotal: TRIVIA_RULES.hintsPerMatch,
                  myDoubleChancesRemaining:
                    myStats?.doubleChancesRemaining ?? TRIVIA_RULES.doubleChancesPerMatch,
                  myInterceptionsRemaining:
                    myStats?.interceptionsRemaining ?? TRIVIA_RULES.interceptionsPerMatch,
                  liveQuestion,
                  privateQuestion,
                  privateRewardOptions,
                  shownAnswer:
                    trv.shownAnswer && Date.now() < trv.shownAnswer.until ? trv.shownAnswer : null,
                  lastPublicOutcome: trv.lastPublicOutcome,
                  seatStats: trv.seatStats,
                } satisfies TriviaMatchSnapshotState;
              })()
            : null,
        logs: m.logs,
      };
    } else if (room.match?.kind === 'nba10' || room.match?.kind === 'nfl11') {
      serializedMatch = buildSquadSnapshot(room.match, room.seats, resolvedSeatIndex, options?.includeMarket !== false);
      if (isSquadTrivia(room.match)) {
        serializedMatch.triviaState = buildSquadTriviaState(room.match, room.seats, resolvedSeatIndex);
      }
    } else if (room.match && room.match.kind === 'nba' && room.match.seatMatches[resolvedSeatIndex]) {
      const m = room.match;
      const mySm = m.seatMatches[resolvedSeatIndex];
      const isEnded = room.status === 'ENDED';
      const seatSummaries: MultiplayerSeatSummary[] = room.seats
        .filter((s) => Boolean(m.seatMatches[s.seatIndex]))
        .map((s) => {
          const sm = m.seatMatches[s.seatIndex];
          const cards = NBA_POSITIONS.map((p) => sm.slots[p]).filter((c): c is NbaPlayerCard => c !== null);
          const sc = evaluateNbaSeatScore(
            sm.slots,
            m.mode,
            m.featuredPlayer,
            sm,
            m.callerSeat === s.seatIndex,
            m.phase === 'ENDED_BUZZER_BEATER'
          );
          return {
            seatIndex: s.seatIndex,
            displayName: s.displayName,
            isBot: s.isBot,
            isHost: s.isHost,
            formationCode: '5-MAN',
            cardCount: cards.length,
            liveScore: sc.totalScore,
            powerBonusPts: sm.powerBonusPts,
            ruleBreakActive: sm.usedEliteMaxPower,
            usedTeammatePower: sm.usedTeammatePower,
            usedChemistryPower: sm.usedChemistryPower,
            usedConferencePower: sm.usedConferencePower,
            usedEliteMaxPower: sm.usedEliteMaxPower,
            usedAllStarPower: sm.usedAllStarPower,
            usedLegendCount: sm.usedLegendTeams.length,
            xpEligible: sc.canFinishGame,
          };
        });

      const revealedLineups: NbaMatchSnapshot['revealedLineups'] = isEnded
        ? Object.fromEntries(
            room.seats
              .filter((s) => Boolean(m.seatMatches[s.seatIndex]))
              .map((s) => {
                const sm = m.seatMatches[s.seatIndex];
                const sum = seatSummaries.find((x) => x.seatIndex === s.seatIndex);
                return [
                  s.seatIndex,
                  {
                    slots: sm.slots,
                    finalScore: sum?.liveScore ?? 0,
                  },
                ];
              })
          )
        : null;

      serializedMatch = {
        kind: 'nba',
        mode: m.mode,
        turnNumber: m.turnNumber,
        activeSeatIndex: m.activeSeatIndex,
        phase: m.phase,
        featuredPlayer: m.featuredPlayer,
        deckCount: m.deck.length,
        topDiscard: m.discardPile.length > 0 ? m.discardPile[m.discardPile.length - 1] : null,
        discardCount: m.discardPile.length,
        mySeatIndex: resolvedSeatIndex,
        mySlots: mySm.slots,
        myDrawnCard: mySm.drawnCard,
        pickedFromDiscardId: mySm.pickedFromDiscardId,
        myPowerBonusPts: mySm.powerBonusPts,
        myUsedTeammatePower: mySm.usedTeammatePower,
        myUsedChemistryPower: mySm.usedChemistryPower,
        myUsedConferencePower: mySm.usedConferencePower,
        myUsedEliteMaxPower: mySm.usedEliteMaxPower,
        myUsedAllStarPower: mySm.usedAllStarPower,
        myUsedLegendTeams: mySm.usedLegendTeams,
        callerSeat: m.callerSeat,
        winnerSeat: m.winnerSeat,
        seatSummaries,
        revealedLineups,
        logs: m.logs,
      };
    }

    return {
      code: room.code,
      roomName: room.roomName,
      status: room.status,
      matchNumber: room.matchNumber,
      rosterLocked: room.rosterLocked,
      rematchVotes: room.rematchVotes,
      series: room.series ?? null,
      leaderboard: room.leaderboard,
      mySeatIndex: resolvedSeatIndex,
      myPlayerId: mySeat?.playerId ?? '',
      isHost: Boolean(mySeat?.isHost),
      config: room.config,
      seats,
      match: serializedMatch,
      createdAt: room.createdAt,
    };
  }
}
