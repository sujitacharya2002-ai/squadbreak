import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  FORMATIONS,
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
import { getCardRarityKey, isLegendCard, isSpecialPlayerTeammate } from '../data/playerMetadata.ts';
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
import {
  AUCTION_BID_INCREMENT,
  AUCTION_BID_TURN_SECONDS,
  getPlayerDirectPurchasePrice,
  getPlayerMarketPrice,
  getPlayerMinDiscardPrice,
  mergeAuctionConfig,
  normalizeAuctionBudget,
  normalizeAuctionRarityPrices,
  type AuctionModeConfig,
  type AuctionRarityPriceMap,
} from '../config/auctionConfig.ts';
import {
  chooseAuctionBotBidDecision,
  chooseAuctionBotRegularTurnAction,
  chooseAuctionBotSlotForWonCard,
} from '../engine/auctionBotEngine.ts';
import {
  NBA_2K_SEED_PLAYERS,
  dealInitialNbaMatch,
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
  AuctionMarketListing,
  AuctionPurchaseRecord,
  ClientWsMessage,
  HotRushCardStatus,
  HotRushMatchSnapshotState,
  HotRushParticipantStatus,
  MultiplayerRoomConfig,
  MultiplayerRoomSnapshot,
  MultiplayerSeatSummary,
  NbaMatchSnapshot,
  RoomLeaderboardEntry,
  RoomSeatInfo,
  RoomSport,
  SoccerMatchPhase,
  SoccerMatchSnapshot,
  SoccerScoreBreakdown,
  SoccerTelemetryEvent,
  SoccerTelemetryEventType,
} from '../types/multiplayer.ts';

/** How long everyone sees who signed a teammate before the match carries on. */
const HOT_RUSH_RESULT_MS = 2_600;

const VALID_LEAGUES: LeagueName[] = [
  'Premier League',
  'La Liga',
  'Bundesliga',
  'Serie A',
  'Ligue 1',
  'Champions League',
  'World League',
];

const VALID_SOCCER_MODE_IDS = new Set<string>([
  'mode-mystery',
  'mode-auction',
  ...GAME_MODES_REGISTRY.map((m) => m.id),
]);
const VALID_NBA_MODES: NbaGameModeId[] = ['REGULAR', 'EAST', 'WEST', 'ALL_STAR'];
const POSITIONS: Position[] = ['GK', 'DEF', 'MID', 'ATK'];
const NBA_POSITIONS: NbaPosition[] = ['PG', 'SG', 'SF', 'PF', 'C'];
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_SOCCER_TURNS = 9999;
const SOCCER_TURN_DURATION_SEC = 60;
const MIN_NBA_BUZZER_TURN = 2;

function resolveSoccerModeId(raw?: string | null): GameModeId {
  return raw === 'mode-auction' ? 'mode-auction' : 'mode-mystery';
}

function getSoccerModeDef(ruleIds: string[]): GameModeDefinition {
  const modeId = resolveSoccerModeId(ruleIds[0]);
  return getMultiplayerSoccerModeDef(modeId);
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
  coins?: number;
  directPurchaseUsed?: boolean;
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
  eliminatedSeats: number[];
}

interface InternalHotRushCard {
  cardId: string;
  position: Position;
  card: PlayerCard;
  status: HotRushCardStatus;
  claimedBySeat: number | null;
  claimedByName: string | null;
}

interface InternalHotRushEvent {
  eventId: string;
  eventNumber: number;
  triggeredBySeat: number;
  triggeredByName: string;
  startedAt: number;
  cards: InternalHotRushCard[];
  participantState: Record<number, HotRushParticipantStatus>;
}

interface InternalHotRushState {
  eventNumber: number;
  usedBySeats: number[];
  activeEvent: InternalHotRushEvent | null;
}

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
  leaderboard: RoomLeaderboardEntry[];
  config: MultiplayerRoomConfig;
  seats: InternalSeat[];
  match: InternalSoccerMatch | InternalNbaMatch | null;
  createdAt: number;
  updatedAt: number;
  botTimer: ReturnType<typeof setTimeout> | null;
  turnTimer: ReturnType<typeof setTimeout> | null;
  hotRushBotTimers: Array<ReturnType<typeof setTimeout>>;
  hotRushCloseTimer: ReturnType<typeof setTimeout> | null;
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
          auctionBudget: normalizeAuctionBudget(item.config?.auctionBudget),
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
          leaderboard: Array.isArray(item.leaderboard) ? item.leaderboard : [],
          seats: Array.isArray(item.seats)
            ? item.seats.map((s) => ({
                ...s,
                connected: s.isBot ? true : false,
              }))
            : [],
          botTimer: null,
          turnTimer: null,
          hotRushBotTimers: [],
          hotRushCloseTimer: null,
        };
        if (room.match && room.match.kind === 'soccer') {
          const smMap = room.match.seatMatches || {};
          for (const key of Object.keys(smMap)) {
            const sm = smMap[Number(key)];
            if (sm) {
              if (typeof sm.hotPlayerRevealed !== 'boolean') {
                sm.hotPlayerRevealed = false;
                sm.hotPlayerRevealedTurn = null;
                sm.hotPlayerRevealedAt = null;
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
          if (!Array.isArray(room.match.telemetryEvents)) {
            room.match.telemetryEvents = [];
          }
          const loadedModeId = resolveSoccerModeId(room.match.ruleIds?.[0]);
          if (loadedModeId === 'mode-mystery' && room.status === 'PLAYING') {
            const prevHr = room.match.hotRush as Partial<InternalHotRushState> | undefined;
            room.match.hotRush = {
              eventNumber: typeof prevHr?.eventNumber === 'number' ? prevHr.eventNumber : 0,
              usedBySeats: Array.isArray(prevHr?.usedBySeats) ? prevHr.usedBySeats : [],
              activeEvent: prevHr?.activeEvent ?? null,
            };
          } else if (loadedModeId !== 'mode-mystery') {
            room.match.hotRush = undefined;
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
            hotRushBotTimers: _hrb,
            hotRushCloseTimer: _hrc,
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

  private hashAuctionMarket(auc: InternalAuctionMatchData, specialId: string): number {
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
    const version = this.hashAuctionMarket(auc, match.specialCard?.athleteId ?? '');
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
    if (Array.isArray(room.hotRushBotTimers) && room.hotRushBotTimers.length > 0) {
      for (const t of room.hotRushBotTimers) clearTimeout(t);
      room.hotRushBotTimers = [];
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
  }

  public createRoom(params: {
    displayName?: string;
    roomName?: string;
    sport?: RoomSport;
    league?: LeagueName;
    soccerMode?: string;
    nbaMode?: NbaGameModeId;
    auctionBudget?: number;
    auctionPriceOverrides?: Partial<AuctionRarityPriceMap>;
  }) {
    this.pruneOldRooms();
    const code = this.generateUniqueCode();
    const sport: RoomSport = params.sport === 'nba' ? 'nba' : 'soccer';
    const initialSoccerMode = resolveSoccerModeId(params.soccerMode);
    const initialModeDef = getMultiplayerSoccerModeDef(initialSoccerMode);
    const requestedLeague: LeagueName = VALID_LEAGUES.includes(params.league as LeagueName)
      ? (params.league as LeagueName)
      : initialModeDef.recommendedLeague;
    const league: LeagueName = coerceLeagueForSoccerMode(initialModeDef, requestedLeague);
    const nbaMode: NbaGameModeId = VALID_NBA_MODES.includes(params.nbaMode as NbaGameModeId)
      ? (params.nbaMode as NbaGameModeId)
      : 'REGULAR';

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
      leaderboard: [],
      config: {
        sport,
        league,
        soccerRuleIds: [initialSoccerMode],
        nbaMode,
        maxPlayers: sport === 'nba' ? 4 : 4,
        fillWithBots: true,
        auctionBudget: normalizeAuctionBudget(params.auctionBudget),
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
      hotRushBotTimers: [],
      hotRushCloseTimer: null,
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
    room.updatedAt = Date.now();
    if (room.status === 'PLAYING') {
      this.ensureHotRushTimers(room);
      this.scheduleBotIfNeeded(room);
      this.scheduleSoccerTurnTimerIfNeeded(room);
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

  public markDisconnected(code: string, seatIndex: number) {
    const room = this.rooms.get(code);
    if (!room) return;
    const seat = room.seats.find((s) => s.seatIndex === seatIndex && !s.isBot);
    if (!seat) return;
    seat.connected = false;
    room.updatedAt = Date.now();
    this.autoSkipDisconnectedSeatInHotRush(room, seat.seatIndex);
    this.onRoomChanged(code);
  }

  public markDisconnectedByPlayerId(code: string, playerId: string) {
    const room = this.rooms.get(code);
    if (!room) return;
    const seat = room.seats.find((s) => s.playerId === playerId && !s.isBot);
    if (!seat || !seat.connected) return;
    seat.connected = false;
    room.updatedAt = Date.now();
    this.autoSkipDisconnectedSeatInHotRush(room, seat.seatIndex);
    this.onRoomChanged(code);
  }

  public leaveRoomByPlayerId(code: string, playerId: string) {
    const room = this.rooms.get(code);
    if (!room) return;
    const seat = room.seats.find((s) => s.playerId === playerId && !s.isBot);
    if (!seat) return;

    if (room.status !== 'LOBBY') {
      seat.connected = false;
      room.updatedAt = Date.now();
      this.autoSkipDisconnectedSeatInHotRush(room, seat.seatIndex);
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
      if (patch.sport === 'soccer' || patch.sport === 'nba') {
        room.config.sport = patch.sport;
        const cap = patch.sport === 'nba' ? 4 : 5;
        if (room.config.maxPlayers > cap) room.config.maxPlayers = cap;
      }
      if (Array.isArray(patch.soccerRuleIds)) {
        const nextModeId = resolveSoccerModeId(patch.soccerRuleIds[0]);
        const nextModeDef = getMultiplayerSoccerModeDef(nextModeId);
        room.config.soccerRuleIds = [nextModeId];
        room.config.league = coerceLeagueForSoccerMode(nextModeDef, room.config.league);
      }
      if (typeof patch.auctionBudget === 'number') {
        room.config.auctionBudget = normalizeAuctionBudget(patch.auctionBudget);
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
        const maxAllowed = room.config.sport === 'nba' ? 4 : 5;
        const humanCount = room.seats.filter((s) => !s.isBot).length;
        room.config.maxPlayers = Math.max(Math.max(2, humanCount), Math.min(maxAllowed, Math.floor(patch.maxPlayers)));
      }
      if (typeof patch.fillWithBots === 'boolean') {
        room.config.fillWithBots = patch.fillWithBots;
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
        room.config.sport === 'soccer' &&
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
      this.startMatchInternal(room);
      this.ensureHotRushTimers(room);
      this.schedulePersistRooms(true);
      this.onRoomChanged(code);
      this.scheduleBotIfNeeded(room);
      this.scheduleSoccerTurnTimerIfNeeded(room);
      return null;
    }

    if (msg.type === 'REMATCH') {
      if (room.status !== 'ENDED') return 'Rematch is available once the current match finishes.';
      const humans = room.seats.filter((s) => !s.isBot);
      const canFillWithBots =
        room.config.sport === 'soccer' &&
        room.config.fillWithBots &&
        room.config.maxPlayers >= 2;
      if (!canFillWithBots && humans.length < 2) {
        return 'At least 2 real players are required for a rematch.';
      }
      if (seat.isHost) {
        this.startMatchInternal(room);
        this.ensureHotRushTimers(room);
        this.schedulePersistRooms(true);
        this.onRoomChanged(code);
        this.scheduleBotIfNeeded(room);
        this.scheduleSoccerTurnTimerIfNeeded(room);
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
      this.scheduleSoccerTurnTimerIfNeeded(room);
      return null;
    } else {
      const err = this.handleNbaAction(room, room.match, seatIndex, msg);
      if (err) return err;
      if (room.status === 'PLAYING') this.schedulePersistRooms();
      this.onRoomChanged(code);
      this.scheduleBotIfNeeded(room);
      return null;
    }
  }

  private startMatchInternal(room: InternalRoom) {
    this.clearRoomTimers(room);

    // Remove previous bots and rebuild seats cleanly
    const humans = room.seats.filter((s) => !s.isBot);
    const finalSeats: InternalSeat[] = humans.map((s, idx) => ({ ...s, seatIndex: idx }));

    if (room.config.fillWithBots) {
      const botPool = shuffle([...CARTOON_BOT_NAMES]);
      let bIdx = 0;
      while (finalSeats.length < room.config.maxPlayers) {
        const seatIndex = finalSeats.length;
        finalSeats.push({
          seatIndex,
          playerId: `bot-${seatIndex}`,
          playerToken: '',
          displayName: botPool[bIdx % botPool.length],
          isHost: false,
          isBot: true,
          ready: true,
          connected: true,
          formationId: FORMATIONS[seatIndex % FORMATIONS.length].id,
        });
        bIdx++;
      }
    }

    room.seats = finalSeats;
    room.rematchVotes = [];
    room.matchNumber = (room.matchNumber || 0) + 1;
    room.status = 'PLAYING';

    if (room.config.sport === 'soccer') {
      const modeDef = getSoccerModeDef(room.config.soccerRuleIds);
      const effectiveLeague = coerceLeagueForSoccerMode(modeDef, room.config.league);
      room.config.league = effectiveLeague;
      room.config.soccerRuleIds = [modeDef.id];

      if (modeDef.id === 'mode-auction') {
        const activeCatalog = getLeagueCatalog(effectiveLeague, false).filter((c) => !isLegendCard(c));
        const clubCounts = new Map<string, number>();
        activeCatalog.forEach((c) => clubCounts.set(c.club, (clubCounts.get(c.club) ?? 0) + 1));
        const eligibleSpecial = activeCatalog.filter((c) => (clubCounts.get(c.club) ?? 0) >= 4);
        const spPool = eligibleSpecial.length > 0 ? eligibleSpecial : activeCatalog;
        const specialCard = spPool[Math.floor(Math.random() * spPool.length)] ?? null;

        const auctionConfig = mergeAuctionConfig({
          startingCoins: room.config.auctionBudget,
          rarityPrices: room.config.auctionPriceOverrides,
        });

        const shuffledFormations = shuffle(FORMATIONS);
        const seatFormations = finalSeats.map(
          (s, idx) =>
            FORMATIONS.find((f) => f.id === s.formationId) ??
            shuffledFormations[idx % shuffledFormations.length] ??
            FORMATIONS[0]
        );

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
            eliminatedSeats: [],
          },
          logs: [
            `Auction Mode kicked off in ${effectiveLeague}! Hot Player: ${specialCard?.name ?? 'TBD'} (${specialCard?.club ?? ''}). Starting coins: ${auctionConfig.startingCoins}. ${finalSeats[0]?.displayName ?? 'Host'}'s turn — pick a position deck to browse the Player Market!`,
          ],
        };
        room.match = auctionMatch;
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

        const activeCatalog = getLeagueCatalog(effectiveLeague, false).filter((c) => !isLegendCard(c));
        const clubCounts = new Map<string, number>();
        activeCatalog.forEach((c) => clubCounts.set(c.club, (clubCounts.get(c.club) ?? 0) + 1));
        const eligibleSpecial = activeCatalog.filter((c) => (clubCounts.get(c.club) ?? 0) >= 4);
        const spPool =
          eligibleSpecial.length > 0
            ? eligibleSpecial
            : activeCatalog.length > 0
            ? activeCatalog
            : uniquePool;
        const specialCard = spPool[Math.floor(Math.random() * spPool.length)] ?? null;

        const specialNorm = specialCard?.name.trim().toLowerCase() ?? '';
        const playablePool = specialCard
          ? uniquePool.filter(
              (c) =>
                c.athleteId !== specialCard.athleteId &&
                c.name.trim().toLowerCase() !== specialNorm
            )
          : uniquePool;

        const decks: Record<Position, PlayerCard[]> = {
          GK: shuffle(playablePool.filter((c) => c.position === 'GK')),
          DEF: shuffle(playablePool.filter((c) => c.position === 'DEF')),
          MID: shuffle(playablePool.filter((c) => c.position === 'MID')),
          ATK: shuffle(playablePool.filter((c) => c.position === 'ATK')),
        };

        const shuffledFormations = shuffle(FORMATIONS);
        const seatMatches: Record<number, InternalSoccerSeatMatch> = {};
        const globalDealtIds = new Set<string>(specialCard ? [specialCard.athleteId] : []);
        const globalDealtNames = new Set<string>(specialNorm ? [specialNorm] : []);

        const isGoldPlusCard = (c: PlayerCard | null | undefined) => {
          if (!c) return false;
          const r = getCardRarityKey(c);
          return r === 'GOLD' || r === 'ELITE' || r === 'LEGEND';
        };

        finalSeats.forEach((s, seatOrderIdx) => {
          const frm = shuffledFormations[seatOrderIdx % shuffledFormations.length] ?? FORMATIONS[0];
          s.formationId = frm.id;
          const pitchSlots: Record<string, PlayerCard | null> = {};
          for (const pos of POSITIONS) {
            for (let i = 0; i < frm.slots[pos]; i++) {
              const q = decks[pos];
              const validIdx = q.findIndex(
                (c) =>
                  !globalDealtIds.has(c.athleteId) &&
                  !globalDealtNames.has(c.name.trim().toLowerCase())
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
            hotPlayerRevealed: startsRevealed,
            hotPlayerRevealedTurn: startsRevealed ? 1 : null,
            hotPlayerRevealedAt: startsRevealed ? Date.now() : null,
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
              hotPlayerId: specialCard?.athleteId ?? null,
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
          hotRush:
            modeDef.id === 'mode-mystery'
              ? {
                  eventNumber: 0,
                  usedBySeats: [],
                  activeEvent: null,
                }
              : undefined,
          logs: [
            `Mystery Mode kicked off in ${effectiveLeague} (${playablePool.length} unique players, ${finalSeats.length} seats)! Collect 5+ Gold/Elite/Legend players to unlock the hidden Hot Player.`,
          ],
        };
      }
    } else {
      const mode = room.config.nbaMode;
      const dealt = dealInitialNbaMatch(mode, NBA_2K_SEED_PLAYERS, finalSeats.length);

      const seatMatches: Record<number, InternalNbaSeatMatch> = {};
      finalSeats.forEach((s, orderIdx) => {
        seatMatches[s.seatIndex] = {
          slots: dealt.slotsBySeat[orderIdx] ?? optimizeFiveCardCourtPlacement([]),
          drawnCard: null,
          pickedFromDiscardId: null,
          powerBonusPts: 0,
          usedTeammatePower: false,
          usedChemistryPower: false,
          usedConferencePower: false,
          usedEliteMaxPower: false,
          usedAllStarPower: false,
          usedLegendTeams: [],
        };
      });

      room.match = {
        kind: 'nba',
        mode,
        turnNumber: 1,
        activeSeatIndex: 0,
        phase: 'DRAW',
        featuredPlayer: dealt.featuredPlayer,
        deck: dealt.remainingDeck,
        discardPile: dealt.seedDiscard ? [dealt.seedDiscard] : [],
        seatMatches,
        callerSeat: null,
        winnerSeat: null,
        logs: [
          `Multiplayer NBA match tipped off with ${finalSeats.length} seats! Featured Star: ${dealt.featuredPlayer?.name ?? 'TBD'} (${dealt.featuredPlayer?.team ?? ''}).`,
        ],
      };
    }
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

  private advanceSoccerTurn(room: InternalRoom, match: InternalSoccerMatch) {
    const nextIdx = (match.activeSeatIndex + 1) % room.seats.length;
    if (nextIdx === 0) {
      match.turnNumber += 1;
    }
    match.activeSeatIndex = nextIdx;
    match.phase = 'DRAW';
    match.turnStartedAt = Date.now();
    if (match.auctionData) {
      match.auctionData.purchasedThisTurn = false;
    }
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
    const metrics = evaluateSquadMetrics(sm.pitchSlots, frm, null);
    if (metrics.goldOrHigherCount < 5) return false;

    const shouldAdvanceTurn = options?.advanceTurn !== false;
    sm.hotPlayerRevealed = true;
    sm.hotPlayerRevealedTurn = match.turnNumber;
    sm.hotPlayerRevealedAt = Date.now();
    if (shouldAdvanceTurn) {
      sm.drawnCard = null;
      sm.pickedFromDiscardId = null;
    }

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
    if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') {
      this.clearHotRushTimers(room);
      return;
    }
    const modeDef = getSoccerModeDef(room.match.ruleIds);
    if (modeDef.id !== 'mode-mystery') {
      this.clearHotRushTimers(room);
      return;
    }
    const match = room.match;
    if (!match.hotRush) {
      match.hotRush = {
        eventNumber: 0,
        usedBySeats: [],
        activeEvent: null,
      };
    }

    const active = match.hotRush.activeEvent;
    if (active) {
      const hasPendingBots = room.seats.some(
        (s) => s.isBot && active.participantState[s.seatIndex] === 'PENDING'
      );
      if (hasPendingBots && room.hotRushBotTimers.length === 0) {
        this.scheduleHotRushBots(room, match, active.eventId);
      }
      if (this.areAllHotRushParticipantsDone(room, active)) {
        this.closeHotRushSoon(room, active.eventId);
      }
    }
  }

  private autoSkipDisconnectedSeatInHotRush(room: InternalRoom, seatIndex: number) {
    if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
    const active = room.match.hotRush?.activeEvent;
    if (!active) return;
    const st = active.participantState[seatIndex];
    if (st !== 'PENDING' && st !== 'CLAIMED') return;
    if (st === 'CLAIMED') {
      const claimed = active.cards.find(
        (c) => c.claimedBySeat === seatIndex && c.status === 'CLAIMED'
      );
      if (claimed) claimed.status = 'REJECTED';
    }
    active.participantState[seatIndex] = 'SKIPPED';
    if (this.areAllHotRushParticipantsDone(room, active)) {
      this.closeHotRushSoon(room, active.eventId);
    }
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
    if (getSoccerModeDef(match.ruleIds).id !== 'mode-mystery') {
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
    if (hr.activeEvent) {
      return 'A Hot Rush is already in progress.';
    }
    if (hr.usedBySeats.includes(triggeredBySeat)) {
      return 'You have already used your Hot Rush in this match.';
    }
    if (!match.specialCard) {
      return 'Hot Rush is unavailable for this match.';
    }

    const eligibleRefs = this.getAvailableHotRushTeammates(room, match);
    const desiredCount = Math.max(2, room.seats.length);
    const chosenRefs = shuffle(eligibleRefs).slice(0, desiredCount);

    if (chosenRefs.length === 0) {
      return 'No eligible Hot Player teammates remain in the shared deck.';
    }

    // Consume this participant's once-per-game Hot Rush
    hr.usedBySeats.push(triggeredBySeat);

    // Atomically remove reserved cards from the shared common deck so shuffling cannot conflict
    const reservedIds = new Set(chosenRefs.map((r) => r.card.athleteId));
    for (const pos of POSITIONS) {
      match.decks[pos] = match.decks[pos].filter((c) => !reservedIds.has(c.athleteId));
    }

    // Pause any pending normal-turn bot timer while Hot Rush is active
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = null;
    }

    const now = Date.now();
    const nextEventNum = hr.eventNumber + 1;
    const eventId = `hr-${room.matchNumber}-${nextEventNum}-${crypto.randomBytes(3).toString('hex')}`;
    const participantState: Record<number, HotRushParticipantStatus> = {};
    for (const s of room.seats) {
      participantState[s.seatIndex] = !s.isBot && !s.connected ? 'SKIPPED' : 'PENDING';
    }

    const cards: InternalHotRushCard[] = chosenRefs.map((ref, idx) => ({
      cardId: `${eventId}-c${idx}`,
      position: ref.card.position,
      card: ref.card,
      status: 'AVAILABLE',
      claimedBySeat: null,
      claimedByName: null,
    }));

    hr.eventNumber = nextEventNum;
    hr.activeEvent = {
      eventId,
      eventNumber: nextEventNum,
      triggeredBySeat,
      triggeredByName,
      startedAt: now,
      cards,
      participantState,
    };

    this.recordSoccerTelemetry(room, match, triggeredBySeat, 'HOT_RUSH_START', {
      eventId,
      eventNumber: nextEventNum,
      triggeredBySeat,
      cardCount: cards.length,
      positions: cards.map((c) => c.position),
    });
    match.logs.unshift(
      `🔥 ${triggeredByName} triggered HOT RUSH — ${cards.length} mystery teammate cards available!`
    );
    match.logs = match.logs.slice(0, 14);

    this.scheduleHotRushBots(room, match, eventId);
    return null;
  }

  private scheduleHotRushBots(room: InternalRoom, match: InternalSoccerMatch, eventId: string) {
    if (Array.isArray(room.hotRushBotTimers) && room.hotRushBotTimers.length > 0) {
      for (const t of room.hotRushBotTimers) clearTimeout(t);
      room.hotRushBotTimers = [];
    }
    const botSeats = room.seats.filter((s) => s.isBot);
    botSeats.forEach((botSeat, idx) => {
      const delay = 1400 + idx * 1000;
      const timer = setTimeout(() => {
        room.hotRushBotTimers = room.hotRushBotTimers.filter((t) => t !== timer);
        if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
        const active = room.match.hotRush?.activeEvent;
        if (!active || active.eventId !== eventId) return;
        if (active.participantState[botSeat.seatIndex] !== 'PENDING') return;

        const availCards = active.cards.filter((c) => c.status === 'AVAILABLE');
        if (availCards.length === 0) {
          this.handleHotRushAction(room, room.match, botSeat.seatIndex, botSeat.displayName, {
            type: 'HOT_RUSH_SKIP',
            eventId,
          });
          if (room.status === 'PLAYING') this.schedulePersistRooms();
          this.onRoomChanged(room.code);
          return;
        }

        const pick = availCards[Math.floor(Math.random() * availCards.length)];
        const claimErr = this.handleHotRushAction(room, room.match, botSeat.seatIndex, botSeat.displayName, {
          type: 'HOT_RUSH_CLAIM_CARD',
          eventId,
          cardId: pick.cardId,
        });
        if (claimErr) return;

        // Bot evaluates whether to slot the revealed teammate into its weakest matching-position slot
        const botSm = room.match.seatMatches[botSeat.seatIndex];
        const matchingSlots = Object.entries(botSm.pitchSlots).filter(
          ([slotKey]) => extractSlotPositionFromKey(slotKey) === pick.position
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

        if (bestSlotKey && (!displacedIsTeammate || (pick.card.points ?? 1) > (displaced?.points ?? 0))) {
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
      }, delay);
      room.hotRushBotTimers.push(timer);
    });
  }

  private areAllHotRushParticipantsDone(room: InternalRoom, event: InternalHotRushEvent): boolean {
    return room.seats.every((s) => {
      const st = event.participantState[s.seatIndex];
      return st === 'SIGNED' || st === 'SKIPPED';
    });
  }

  private returnUnsignedHotRushCardsToDecks(match: InternalSoccerMatch, event: InternalHotRushEvent) {
    const touchedPositions = new Set<Position>();
    for (const item of event.cards) {
      if (item.status === 'SIGNED') continue;
      const deck = match.decks[item.position];
      const alreadyInDeck = deck.some((c) => c.athleteId === item.card.athleteId);
      if (!alreadyInDeck) {
        deck.push(item.card);
        touchedPositions.add(item.position);
      }
    }
    for (const pos of touchedPositions) {
      match.decks[pos] = shuffle(match.decks[pos]);
    }
  }

  private closeHotRushSoon(room: InternalRoom, eventId: string) {
    if (room.hotRushCloseTimer) return;
    room.hotRushCloseTimer = setTimeout(() => {
      room.hotRushCloseTimer = null;
      if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
      if (room.match.hotRush?.activeEvent?.eventId !== eventId) return;
      this.finishHotRushEvent(room, room.match, 'ALL_DONE');
    }, HOT_RUSH_RESULT_MS);
  }

  private finishHotRushEvent(
    room: InternalRoom,
    match: InternalSoccerMatch,
    reason: 'ALL_DONE'
  ) {
    const hr = match.hotRush;
    if (!hr || !hr.activeEvent) return;
    const endedEvent = hr.activeEvent;

    this.clearHotRushTimers(room);
    this.returnUnsignedHotRushCardsToDecks(match, endedEvent);

    const signedCount = endedEvent.cards.filter((c) => c.status === 'SIGNED').length;
    const returnedCount = endedEvent.cards.length - signedCount;

    hr.activeEvent = null;
    match.turnStartedAt = Date.now();

    this.recordSoccerTelemetry(room, match, match.activeSeatIndex, 'HOT_RUSH_END', {
      eventId: endedEvent.eventId,
      eventNumber: endedEvent.eventNumber,
      reason,
      signedCount,
      returnedCount,
    });
    match.logs.unshift(
      `🔥 Hot Rush #${endedEvent.eventNumber} ended (${signedCount} signed${returnedCount > 0 ? `, ${returnedCount} returned to deck` : ''}).`
    );
    match.logs = match.logs.slice(0, 14);

    if (room.status === 'PLAYING') {
      this.schedulePersistRooms();
      this.onRoomChanged(room.code);
      this.scheduleBotIfNeeded(room);
      this.scheduleSoccerTurnTimerIfNeeded(room);
    }
  }

  private handleHotRushAction(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    actorName: string,
    msg: Extract<
      ClientWsMessage,
      | { type: 'HOT_RUSH_TRIGGER' }
      | { type: 'HOT_RUSH_CLAIM_CARD' }
      | { type: 'HOT_RUSH_ASSIGN_SLOT' }
      | { type: 'HOT_RUSH_REJECT_CARD' }
      | { type: 'HOT_RUSH_SKIP' }
    >
  ): string | null {
    const modeDef = getSoccerModeDef(match.ruleIds);
    if (modeDef.id !== 'mode-mystery') {
      return 'Hot Rush is only available in Mystery Mode.';
    }

    if (msg.type === 'HOT_RUSH_TRIGGER') {
      return this.startHotRushEvent(room, match, seatIndex, actorName);
    }

    const hr = match.hotRush;
    const active = hr?.activeEvent;
    if (!hr || !active || active.eventId !== msg.eventId) {
      return 'No active Hot Rush event.';
    }

    const sm = match.seatMatches[seatIndex];
    if (!sm) return 'Invalid player seat.';
    const myStatus = active.participantState[seatIndex] ?? 'PENDING';

    if (msg.type === 'HOT_RUSH_SKIP') {
      if (myStatus !== 'PENDING') return 'You have already acted in this Hot Rush.';
      active.participantState[seatIndex] = 'SKIPPED';
      this.recordSoccerTelemetry(room, match, seatIndex, 'HOT_RUSH_SKIP', {
        eventId: active.eventId,
        hadClaimedCard: false,
      });
      if (this.areAllHotRushParticipantsDone(room, active)) {
        this.closeHotRushSoon(room, active.eventId);
      }
      return null;
    }

    if (msg.type === 'HOT_RUSH_CLAIM_CARD') {
      if (myStatus !== 'PENDING') {
        return 'You can only select one card per Hot Rush event.';
      }
      const targetCard = active.cards.find((c) => c.cardId === msg.cardId);
      if (!targetCard) return 'Selected Hot Rush card does not exist.';
      if (targetCard.status !== 'AVAILABLE' || targetCard.claimedBySeat !== null) {
        return 'That mystery card was already claimed by another participant.';
      }
      if (!match.specialCard || !isSpecialPlayerTeammate(targetCard.card, match.specialCard)) {
        return 'Selected card is not an eligible Hot Player teammate.';
      }

      // Atomic claim
      targetCard.status = 'CLAIMED';
      targetCard.claimedBySeat = seatIndex;
      targetCard.claimedByName = actorName;
      active.participantState[seatIndex] = 'CLAIMED';

      this.recordSoccerTelemetry(room, match, seatIndex, 'HOT_RUSH_CLAIM', {
        eventId: active.eventId,
        cardId: targetCard.cardId,
        athleteId: targetCard.card.athleteId,
        position: targetCard.position,
      });
      return null;
    }

    if (msg.type === 'HOT_RUSH_REJECT_CARD') {
      if (myStatus !== 'CLAIMED') return 'No claimed Hot Rush card to return.';
      const claimed = active.cards.find(
        (c) => c.claimedBySeat === seatIndex && c.status === 'CLAIMED'
      );
      if (claimed) {
        claimed.status = 'REJECTED';
      }
      active.participantState[seatIndex] = 'SKIPPED';
      this.recordSoccerTelemetry(room, match, seatIndex, 'HOT_RUSH_SKIP', {
        eventId: active.eventId,
        hadClaimedCard: true,
        returnedAthleteId: claimed?.card.athleteId ?? null,
      });
      if (this.areAllHotRushParticipantsDone(room, active)) {
        this.closeHotRushSoon(room, active.eventId);
      }
      return null;
    }

    if (msg.type === 'HOT_RUSH_ASSIGN_SLOT') {
      if (myStatus !== 'CLAIMED') return 'Select a mystery card before placing it in your squad.';
      const claimed = active.cards.find(
        (c) => c.claimedBySeat === seatIndex && c.status === 'CLAIMED'
      );
      if (!claimed) return 'Claimed Hot Rush card could not be found.';
      if (!(msg.slotKey in sm.pitchSlots)) return 'Invalid squad slot.';
      const slotPos = extractSlotPositionFromKey(msg.slotKey);
      if (slotPos !== claimed.position) {
        return `${claimed.card.name} (${claimed.position}) can only replace a ${claimed.position} slot.`;
      }
      const dupOwn = Object.entries(sm.pitchSlots).some(
        ([k, c]) =>
          k !== msg.slotKey &&
          c &&
          (c.athleteId === claimed.card.athleteId ||
            c.name.trim().toLowerCase() === claimed.card.name.trim().toLowerCase())
      );
      if (dupOwn) return `${claimed.card.name} is already in your squad.`;

      const displaced = sm.pitchSlots[msg.slotKey];
      sm.pitchSlots[msg.slotKey] = claimed.card;
      if (displaced) {
        match.discardPile.push(displaced);
      }
      claimed.status = 'SIGNED';
      active.participantState[seatIndex] = 'SIGNED';

      this.recordSoccerTelemetry(room, match, seatIndex, 'HOT_RUSH_SIGN', {
        eventId: active.eventId,
        slotKey: msg.slotKey,
        incomingId: claimed.card.athleteId,
        displacedId: displaced?.athleteId ?? null,
      });
      match.logs.unshift(
        `🔥 ${actorName} signed Hot Rush teammate ${claimed.card.name} (${claimed.position})!`
      );
      match.logs = match.logs.slice(0, 14);

      const frm = resolveFormation(sm.formationId);
      // Reveal Hot Player if this signing pushed the player to 5+ Gold+, without advancing normal turn
      this.checkAndHandleHotPlayerReveal(room, match, seatIndex, actorName, frm, sm, {
        advanceTurn: false,
      });
      if (room.status !== 'PLAYING') {
        return null;
      }
      // Recalculate points & teammate count immediately for knockout victory
      if (this.checkAutoVictoryAfterSoccerAction(room, match, seatIndex, actorName)) {
        return null;
      }

      if (this.areAllHotRushParticipantsDone(room, active)) {
        this.closeHotRushSoon(room, active.eventId);
      }
      return null;
    }

    return 'Unsupported Hot Rush action.';
  }

  private scheduleSoccerTurnTimerIfNeeded(room: InternalRoom) {
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }
    if (room.status !== 'PLAYING' || !room.match || room.match.kind !== 'soccer') return;
    const auc = room.match.auctionData;
    const lot = auc?.activeLot;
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
      this.scheduleSoccerTurnTimerIfNeeded(room);
    }, delayMs);
  }

  private ensureSeatPowerState(sm: InternalSoccerSeatMatch): MatchPowerState {
    if (!sm.powerState) {
      sm.powerState = createInitialMatchPowerState();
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
          // Leave un-drawn Legends and revealed Hot Player teammates tradable via Clubside / Countrymen
          // (when claimed via trade, they are immediately removed from match.decks to prevent duplicates).
          if (
            !isLegendCard(c) &&
            !(includeSpecialCard && match.specialCard && isSpecialPlayerTeammate(c, match.specialCard))
          ) {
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
      if (match.hotRush?.activeEvent) {
        for (const hrCard of match.hotRush.activeEvent.cards) {
          cards.push(hrCard.card);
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
    const eliminated = auc.eliminatedSeats ?? [];
    return room.seats
      .map((s) => s.seatIndex)
      .filter((idx) => !eliminated.includes(idx));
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

  /**
   * Evaluates whether a manager has run out of money (cannot afford even the cheapest player)
   * without having met victory objectives. If so (and no ready power card grace applies),
   * eliminates them from the game so remaining managers continue playing — or crowns the
   * Last Manager Standing if only one active manager remains.
   * Returns true if the match ended.
   */
  private getMinAvailableAuctionPrice(
    match: InternalSoccerMatch,
    auc: InternalAuctionMatchData
  ): number {
    let minPrice = Infinity;
    for (const pos of POSITIONS) {
      for (const c of auc.auctionDecks[pos]) {
        if (isLegendCard(c) || this.isAuctionCardRetiredOrOwned(auc, match, c)) continue;
        const p = getPlayerMarketPrice(c, auc.config);
        if (p < minPrice) minPrice = p;
      }
    }
    for (const d of auc.discardMarket) {
      if (d.player.athleteId in auc.ownershipByAthleteId) continue;
      if (d.minPrice < minPrice) minPrice = d.minPrice;
    }
    return Number.isFinite(minPrice) ? minPrice : this.getAuctionMinCardPrice(auc.config);
  }

  private evaluateAuctionBankruptcyForSeat(
    room: InternalRoom,
    match: InternalSoccerMatch,
    seatIndex: number,
    forceWithoutReadyPowerGrace = false
  ): boolean {
    const auc = match.auctionData;
    if (!auc || room.status !== 'PLAYING') return false;
    if (!auc.eliminatedSeats) auc.eliminatedSeats = [];
    if (auc.eliminatedSeats.includes(seatIndex)) return false;

    // Never eliminate while this seat is still placing a won card onto their pitch
    if (
      auc.activeLot &&
      auc.activeLot.phase === 'ASSIGN_SLOT' &&
      auc.activeLot.winnerSeatIndex === seatIndex
    ) {
      return false;
    }

    const sm = match.seatMatches[seatIndex];
    if (!sm) return false;

    const coins = sm.coins ?? 0;
    const minCardPrice = this.getMinAvailableAuctionPrice(match, auc);
    if (coins >= minCardPrice) return false;

    const frm = resolveFormation(sm.formationId);
    const powerState = this.ensureSeatPowerState(sm);
    const unavailablePool = this.buildSoccerUnavailablePool(room, match, seatIndex, true);
    const scored = scoreSinglePlayerSquad({
      pitchSlots: sm.pitchSlots,
      formation: frm,
      mode: AUCTION_MODE_DEF,
      league: match.league,
      specialCard: match.specialCard,
      powerState,
      isCaller: false,
      finishType: null,
      unavailablePool,
      hotPlayerUnlocked: true,
    });

    // If the manager already met objectives (85+ pts & 3+ Hot Teammates in a legal XI), they survive!
    if (scored.canCallFinalWhistle) {
      return false;
    }

    // Only grant grace if a READY Power Card could realistically help them reach objectives
    // (either 3+ Hot Teammates with enough bonus/trade upside, or 2+ Hot Teammates with a READY Legend trade)
    if (!forceWithoutReadyPowerGrace) {
      const readyEvals = Object.values(scored.powerEvals).filter((ev) => ev?.status === 'READY');
      const readyBonusPoints = readyEvals.reduce((sum, ev) => sum + (ev?.effectiveBonusPoints ?? 0), 0);
      const hasReadyTradePower = readyEvals.some((ev) => (ev?.tradeGroups?.length ?? 0) > 0);
      const tmCount = scored.metrics.specialTeammatesCount;
      const canPowerPotentiallySave =
        (tmCount >= 3 &&
          (scored.totalMatchPoints + readyBonusPoints >= auc.config.winningPointsTarget ||
            hasReadyTradePower)) ||
        (tmCount >= 2 && hasReadyTradePower);
      if (canPowerPotentiallySave) {
        return false;
      }
    }

    // Eliminate this manager!
    auc.eliminatedSeats.push(seatIndex);
    const seatName = room.seats.find((s) => s.seatIndex === seatIndex)?.displayName ?? 'Manager';
    this.recordSoccerTelemetry(room, match, seatIndex, 'AUCTION_PLAYER_ELIMINATED', {
      coins,
      minCardPrice,
      squadPoints: scored.totalMatchPoints,
      teammatesCount: scored.metrics.specialTeammatesCount,
    });
    match.logs.unshift(
      `ELIMINATED! ${seatName} ran out of coins (${coins}C) without meeting objectives and is out of the match.`
    );
    match.logs = match.logs.slice(0, 14);

    // Strip eliminated seat from any active bidding lot
    const hadActiveBiddingLot = Boolean(auc.activeLot && auc.activeLot.phase === 'BIDDING');
    if (auc.activeLot && auc.activeLot.phase === 'BIDDING') {
      auc.activeLot.eligibleSeatIndices = auc.activeLot.eligibleSeatIndices.filter(
        (idx) => idx !== seatIndex
      );
      auc.activeLot.passedSeatIndices = auc.activeLot.passedSeatIndices.filter(
        (idx) => idx !== seatIndex
      );
      if (auc.activeLot.highestBidderSeat === seatIndex) {
        auc.activeLot.highestBidderSeat = null;
        auc.activeLot.highestBidderName = null;
        auc.activeLot.currentBid = 0;
      }
    }

    const remainingActive = this.getActiveAuctionSeatIndices(room, auc);
    if (remainingActive.length === 1) {
      const survivorSeat = remainingActive[0];
      const survivorName =
        room.seats.find((s) => s.seatIndex === survivorSeat)?.displayName ?? 'Manager';
      auc.activeLot = null;
      match.logs.unshift(`${survivorName} wins as the Last Manager Standing!`);
      match.logs = match.logs.slice(0, 14);
      this.finishSoccerMatch(
        room,
        match,
        'ENDED_GAME_UP',
        survivorSeat,
        'Last Manager Standing'
      );
      return true;
    }

    if (remainingActive.length === 0) {
      auc.activeLot = null;
      this.finishSoccerMatch(room, match, 'ENDED_EMPTY_DECK', null, 'All Managers Out of Coins');
      return true;
    }

    // Advance nominator off the eliminated seat if needed
    if (auc.nominatorSeatIndex === seatIndex) {
      auc.nominatorSeatIndex = this.findNextActiveAuctionNominator(room, auc, seatIndex);
      match.activeSeatIndex = auc.nominatorSeatIndex;
    }

    // Re-evaluate active bidding lot immediately so removing a bidder never leaves activeBidderSeatIndex === null
    if (hadActiveBiddingLot && auc.activeLot && auc.activeLot.phase === 'BIDDING') {
      this.resolveActiveAuctionLotIfReady(room, match, seatIndex);
    }

    return room.status !== 'PLAYING';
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

  private hasAnyAffordableAuctionDeckCard(
    room: InternalRoom,
    match: InternalSoccerMatch,
    auc: InternalAuctionMatchData
  ): boolean {
    const activeSeatIndices = this.getActiveAuctionSeatIndices(room, auc);
    const hasDeckOption = POSITIONS.some((pos) =>
      auc.auctionDecks[pos].some((candidate) => {
        if (isLegendCard(candidate)) return false;
        if (this.isAuctionCardRetiredOrOwned(auc, match, candidate)) return false;
        const price = getPlayerMarketPrice(candidate, auc.config);
        return activeSeatIndices.some((idx) => (match.seatMatches[idx]?.coins ?? 0) >= price);
      })
    );
    if (hasDeckOption) return true;
    return auc.discardMarket.some((d) =>
      activeSeatIndices.some((idx) => (match.seatMatches[idx]?.coins ?? 0) >= d.minPrice)
    );
  }

  private openNextAuctionLot(
    room: InternalRoom,
    match: InternalSoccerMatch,
    advanceNominatorOnDeckPhase = false
  ) {
    const auc = match.auctionData;
    if (!auc || room.status !== 'PLAYING') return;
    if (!auc.eliminatedSeats) auc.eliminatedSeats = [];
    if (!auc.pendingDiscardBidQueue) auc.pendingDiscardBidQueue = [];

    let shouldAdvanceNominator = advanceNominatorOnDeckPhase;
    const skippedLowCoinSeats = new Set<number>();
    let safetyIterations = 0;

    while (room.status === 'PLAYING' && safetyIterations++ < 64) {
      const activeSeatIndices = this.getActiveAuctionSeatIndices(room, auc);
      if (activeSeatIndices.length === 1) {
        const survivorSeat = activeSeatIndices[0];
        auc.activeLot = null;
        this.finishSoccerMatch(
          room,
          match,
          'ENDED_GAME_UP',
          survivorSeat,
          'Last Manager Standing'
        );
        return;
      }
      if (activeSeatIndices.length === 0) {
        auc.activeLot = null;
        this.finishSoccerMatch(room, match, 'ENDED_EMPTY_DECK', null, 'All Managers Out of Coins');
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
        const affordableEligible = eligibleSeatIndices.filter(
          (idx) => (match.seatMatches[idx]?.coins ?? 0) >= discardBasePrice
        );
        if (affordableEligible.length === 0) {
          this.addToSharedOpenDiscard(auc, nextDiscard);
          match.logs.unshift(
            `Open Discard: ${card.name} moved to Shared Open Discard (${discardBasePrice}C — no opponent could afford the minimum bid).`
          );
          match.logs = match.logs.slice(0, 14);
          continue;
        }

        const autoPassed = eligibleSeatIndices.filter(
          (idx) => (match.seatMatches[idx]?.coins ?? 0) < discardBasePrice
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

      // 2. No active Discard Bid — resume sequential regular turn rotation!
      if (!this.hasAnyAffordableAuctionDeckCard(room, match, auc)) {
        for (const sIdx of [...activeSeatIndices]) {
          if (this.evaluateAuctionBankruptcyForSeat(room, match, sIdx, true)) {
            return;
          }
        }
        auc.activeLot = null;
        this.finishSoccerMatch(room, match, 'ENDED_EMPTY_DECK', null, 'Auction Market Exhausted');
        return;
      }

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
        if (!auc.eliminatedSeats.includes(queuedSeat)) {
          auc.nominatorSeatIndex = queuedSeat;
        } else {
          auc.nominatorSeatIndex = this.findNextActiveAuctionNominator(room, auc, queuedSeat);
        }
      } else if (
        shouldAdvanceNominator ||
        auc.eliminatedSeats.includes(auc.nominatorSeatIndex)
      ) {
        shouldAdvanceNominator = false;
        auc.nominatorSeatIndex = this.findNextActiveAuctionNominator(
          room,
          auc,
          auc.nominatorSeatIndex
        );
      }

      // If the selected regular-turn manager cannot afford any remaining card, check bankruptcy
      const minCardPrice = this.getMinAvailableAuctionPrice(match, auc);
      const nomCoins = match.seatMatches[auc.nominatorSeatIndex]?.coins ?? 0;
      if (nomCoins < minCardPrice) {
        const ended = this.evaluateAuctionBankruptcyForSeat(
          room,
          match,
          auc.nominatorSeatIndex,
          true
        );
        if (ended) return;
        if (auc.eliminatedSeats.includes(auc.nominatorSeatIndex)) {
          continue;
        }
        // Manager survived (e.g. already meets 85+ pts & 3+ Hot Teammates) — let them act (call Final Whistle)
        // unless we already checked them and another manager can buy
        const nomSm = match.seatMatches[auc.nominatorSeatIndex];
        const nomScored = nomSm
          ? scoreSinglePlayerSquad({
              pitchSlots: nomSm.pitchSlots,
              formation: resolveFormation(nomSm.formationId),
              mode: AUCTION_MODE_DEF,
              league: match.league,
              specialCard: match.specialCard,
              powerState: this.ensureSeatPowerState(nomSm),
              isCaller: false,
              finishType: null,
              unavailablePool: this.buildSoccerUnavailablePool(
                room,
                match,
                auc.nominatorSeatIndex,
                true
              ),
              hotPlayerUnlocked: true,
            })
          : null;
        if (!nomScored?.canCallFinalWhistle && !skippedLowCoinSeats.has(auc.nominatorSeatIndex)) {
          skippedLowCoinSeats.add(auc.nominatorSeatIndex);
          const canSomeoneElseAct = this.getActiveAuctionSeatIndices(room, auc).some(
            (idx) =>
              idx !== auc.nominatorSeatIndex &&
              (match.seatMatches[idx]?.coins ?? 0) >= minCardPrice
          );
          if (canSomeoneElseAct) {
            auc.nominatorSeatIndex = this.findNextActiveAuctionNominator(
              room,
              auc,
              auc.nominatorSeatIndex
            );
            continue;
          }
        }
      }

      match.activeSeatIndex = auc.nominatorSeatIndex;
      if (advanceNominatorOnDeckPhase) {
        const nextMgr =
          room.seats.find((s) => s.seatIndex === auc.nominatorSeatIndex)?.displayName ?? 'Manager';
        match.logs.unshift(
          `${nextMgr}'s regular turn — pick a player from a Position Deck or Open Discard to start bidding, use Power Cards, or End Turn.`
        );
        match.logs = match.logs.slice(0, 14);
      }
      return;
    }

    // Safety fallback if loop ever exhausted iterations
    if (room.status === 'PLAYING') {
      auc.activeLot = null;
      this.finishSoccerMatch(room, match, 'ENDED_EMPTY_DECK', null, 'Auction Market Exhausted');
    }
  }

  private findNextClockwiseAuctionBidder(
    room: InternalRoom,
    lot: AuctionActiveLot,
    afterSeatIndex: number
  ): number | null {
    const eliminated =
      room.match?.kind === 'soccer' ? room.match.auctionData?.eliminatedSeats ?? [] : [];
    const ordered = room.seats.map((s) => s.seatIndex);
    if (ordered.length === 0) return null;
    const startPos = ordered.indexOf(afterSeatIndex);
    const baseOffset = startPos >= 0 ? startPos + 1 : 0;
    for (let step = 0; step < ordered.length; step++) {
      const candidate = ordered[(baseOffset + step) % ordered.length];
      if (eliminated.includes(candidate)) continue;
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
    const eliminated = auc.eliminatedSeats ?? [];
    lot.eligibleSeatIndices = lot.eligibleSeatIndices.filter((idx) => !eliminated.includes(idx));
    if (lot.highestBidderSeat !== null && eliminated.includes(lot.highestBidderSeat)) {
      lot.highestBidderSeat = null;
      lot.highestBidderName = null;
      lot.currentBid = 0;
    }

    const nextMinBid =
      lot.highestBidderSeat === null ? lot.basePrice : lot.currentBid + lot.minIncrement;

    // Auto-pass any eligible non-leading manager who cannot afford the next minimum bid
    for (const sIdx of lot.eligibleSeatIndices) {
      if (sIdx === lot.highestBidderSeat) continue;
      if (lot.passedSeatIndices.includes(sIdx)) continue;
      if ((match.seatMatches[sIdx]?.coins ?? 0) < nextMinBid) {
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
          mode: AUCTION_MODE_DEF,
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
      awardLotToWinner(lot.highestBidderSeat);
      return;
    }

    if (lot.highestBidderSeat === null && contenders.length === 0) {
      markLotUnsold();
      return;
    }

    // Advance turn-by-turn clockwise with a fresh 10-second clock for the next eligible bidder
    const pivot = lastActorSeatIndex ?? lot.activeBidderSeatIndex ?? auc.nominatorSeatIndex;
    const nextBidder = this.findNextClockwiseAuctionBidder(room, lot, pivot);
    if (nextBidder === null) {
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

    // Bankruptcy check: if this manager spent their last coins and did NOT meet objectives, eliminate them!
    if (this.evaluateAuctionBankruptcyForSeat(room, match, seatIndex, false)) {
      return null;
    }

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
    const modeDef = getSoccerModeDef(match.ruleIds);
    const frm = resolveFormation(sm.formationId);
    const powerState = this.ensureSeatPowerState(sm);
    const tradePool = this.buildSoccerUnavailablePool(room, match, seatIndex, true);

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
    });

    if (!victoryRes.shouldEndMatch || !victoryRes.victoryType) {
      // Mystery Mode: immediate Knockout Victory when achieving 85+ points (strictly without victory points) AND 3+ Hot Player teammates in a legal 11-player XI
      if (modeDef.id === 'mode-mystery') {
        const sc = victoryRes.score;
        const rawPointsWithoutVictory =
          sc.baseSquadPoints + sc.teammateBonusPoints + sc.directBonusPoints;
        if (
          sc.metrics.isLegalXI &&
          rawPointsWithoutVictory >= 85 &&
          sc.metrics.specialTeammatesCount >= 3
        ) {
          const reason = '85+ PTS & 3 Hot Player Teammates Knockout';
          this.recordSoccerTelemetry(room, match, seatIndex, 'AUTO_KO', {
            totalMatchPoints: rawPointsWithoutVictory,
            specialTeammatesCount: sc.metrics.specialTeammatesCount,
            koThreshold: 85,
          });
          match.logs.unshift(`${actorName} achieved ${reason} (+20 PTS)!`);
          match.logs = match.logs.slice(0, 14);
          this.finishSoccerMatch(room, match, 'ENDED_100_KNOCKOUT', seatIndex, reason);
          return true;
        }
      }
      return false;
    }

    const phase = mapVictoryTypeToSoccerPhase(victoryRes.victoryType);
    const koLabel =
      modeDef.id === 'mode-balance' ? '85-Point Knockout' : `${modeDef.koThreshold ?? 100}-Point Knockout`;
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
      modeDef.id === 'mode-mystery' ||
      modeDef.id === 'mode-auction'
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
    if (match.hotRush?.activeEvent) {
      this.returnUnsignedHotRushCardsToDecks(match, match.hotRush.activeEvent);
      match.hotRush.activeEvent = null;
    }
    match.phase = phase;
    match.callerSeat = callerSeat;
    match.finishReason = finishReason;
    room.status = 'ENDED';
    this.clearRoomTimers(room);

    const modeDef = getSoccerModeDef(match.ruleIds);
    const finishType = mapSoccerPhaseToVictoryType(phase);
    let bestSeat = callerSeat ?? 0;
    let bestScore = -Infinity;
    const seatScores: Array<{ seat: InternalSeat; score: number }> = [];

    const eliminatedSet = new Set<number>(
      modeDef.id === 'mode-auction' ? match.auctionData?.eliminatedSeats ?? [] : []
    );
    let bestNonEliminatedSeat: number | null = null;
    let bestNonEliminatedScore = -Infinity;

    for (const s of room.seats) {
      const sm = match.seatMatches[s.seatIndex];
      const frm = resolveFormation(sm.formationId);
      const powerState = this.ensureSeatPowerState(sm);
      const sc = scoreSinglePlayerSquad({
        pitchSlots: sm.pitchSlots,
        formation: frm,
        mode: modeDef,
        league: match.league,
        specialCard: match.specialCard,
        powerState,
        isCaller: callerSeat === s.seatIndex,
        finishType,
        hotPlayerUnlocked: sm.hotPlayerRevealed,
      });
      seatScores.push({ seat: s, score: sc.totalMatchPoints });
      if (sc.totalMatchPoints > bestScore) {
        bestScore = sc.totalMatchPoints;
        bestSeat = s.seatIndex;
      }
      if (!eliminatedSet.has(s.seatIndex) && sc.totalMatchPoints > bestNonEliminatedScore) {
        bestNonEliminatedScore = sc.totalMatchPoints;
        bestNonEliminatedSeat = s.seatIndex;
      }
    }

    // Auction Mode: caller (Final Whistle or Last Manager Standing) wins if not eliminated; otherwise highest surviving score.
    // Mystery Mode & Lv.2+ determine final winner by highest total score (including +20 caller / -20 rival adjustment).
    match.winnerSeat =
      modeDef.id === 'mode-auction'
        ? callerSeat !== null && !eliminatedSet.has(callerSeat)
          ? callerSeat
          : bestNonEliminatedSeat ?? bestSeat
        : modeDef.id === 'mode-balance' && callerSeat !== null && phase !== 'ENDED_EMPTY_DECK'
        ? callerSeat
        : bestSeat;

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
    const modeDef = getSoccerModeDef(match.ruleIds);
    const frm = resolveFormation(sm.formationId);
    const powerState = this.ensureSeatPowerState(sm);

    // Eliminated Auction Mode managers are out of the game and cannot take any match actions
    if (
      modeDef.id === 'mode-auction' &&
      match.auctionData?.eliminatedSeats?.includes(seatIndex)
    ) {
      return 'You have been eliminated after running out of coins without meeting objectives.';
    }

    // Mystery Mode Hot Rush simultaneous actions (strictly Mystery Mode only)
    if (
      msg.type === 'HOT_RUSH_TRIGGER' ||
      msg.type === 'HOT_RUSH_CLAIM_CARD' ||
      msg.type === 'HOT_RUSH_ASSIGN_SLOT' ||
      msg.type === 'HOT_RUSH_REJECT_CARD' ||
      msg.type === 'HOT_RUSH_SKIP'
    ) {
      return this.handleHotRushAction(room, match, seatIndex, actorName, msg);
    }

    // Prevent conflicts between an active Hot Rush reservation window and normal Mystery Mode actions
    if (modeDef.id === 'mode-mystery' && match.hotRush?.activeEvent) {
      return 'Finish the active Hot Rush event first.';
    }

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
      } else if (match.activeSeatIndex !== seatIndex) {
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
      this.recordSoccerTelemetry(room, match, seatIndex, 'ACTIVATE_BONUS_POWER', {
        powerId: msg.powerId,
        awardedBonus: res.awardedBonus,
      });
      match.logs.unshift(`${actorName} activated ${def?.title ?? msg.powerId} (+${res.awardedBonus} PTS)!`);
      match.logs = match.logs.slice(0, 14);
      if (!this.checkAutoVictoryAfterSoccerAction(room, match, seatIndex, actorName)) {
        if (modeDef.id === 'mode-auction') {
          this.evaluateAuctionBankruptcyForSeat(room, match, seatIndex, false);
        }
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
      } else if (match.activeSeatIndex !== seatIndex) {
        return 'Activate Trade Power Cards on your turn.';
      }
      const target = sm.pitchSlots[msg.slotKey];
      if (!target) return 'Invalid pitch slot selected for trade.';

      const effectiveSpecial =
        modeDef.id === 'mode-mystery' && !sm.hotPlayerRevealed ? null : match.specialCard;
      // Auction Mode power card trades are strictly Legends-only (no Hot Player teammates)
      const tradeSpecialCard = modeDef.id === 'mode-auction' ? null : effectiveSpecial;
      const tradeUnavailablePool = this.buildSoccerUnavailablePool(
        room,
        match,
        seatIndex,
        true,
        Boolean(tradeSpecialCard)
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
          specialCard: tradeSpecialCard,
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
        // Strip the claimed Legend or Hot Player teammate from auction decks so it cannot be nominated again
        for (const pos of POSITIONS) {
          auc.auctionDecks[pos] = auc.auctionDecks[pos].filter(
            (c) =>
              c.athleteId !== chosenLegend.athleteId &&
              c.name.trim().toLowerCase() !== chosenNormName
          );
        }
        auc.ownershipByAthleteId[chosenLegend.athleteId] = seatIndex;
      } else {
        // Strip the claimed Legend or Hot Player teammate from Mystery/Classic decks so no duplicate can be drawn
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
      if (!this.checkAutoVictoryAfterSoccerAction(room, match, seatIndex, actorName)) {
        if (modeDef.id === 'mode-auction') {
          this.evaluateAuctionBankruptcyForSeat(room, match, seatIndex, false);
        }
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
    // change formation, or call Final Whistle once eligible!
    if (modeDef.id === 'mode-auction') {
      const auc = match.auctionData;
      if (!auc) return 'Auction state unavailable.';

      if (msg.type === 'AUCTION_SET_FORMATION') {
        return 'Team formations are randomized and locked in Auction Mode.';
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
        const posLabel = foundPos === 'ATK' ? 'ATT' : foundPos;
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

        const posLabel = foundPos === 'ATK' ? 'ATT' : foundPos;
        const seatObj = room.seats.find((s) => s.seatIndex === seatIndex);
        if (seatObj?.isBot) {
          const bestSlot =
            Object.keys(sm.pitchSlots).find(
              (k) => extractSlotPositionFromKey(k) === chosenCard!.position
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
          const anyCanAfford = activeSeatIndices.some(
            (idx) => (match.seatMatches[idx]?.coins ?? 0) >= candidateBase
          );
          if (!anyCanAfford) {
            this.retireAuctionCard(auc, candidate);
            continue;
          }
          nextCard = candidate;
          break;
        }
        if (!nextCard) {
          if (!this.hasAnyAffordableAuctionDeckCard(room, match, auc)) {
            this.finishSoccerMatch(room, match, 'ENDED_EMPTY_DECK', null, 'Auction Decks Exhausted');
            return null;
          }
          return `No affordable cards left in the ${msg.position === 'ATK' ? 'ATT' : msg.position} deck. Pick another position deck.`;
        }

        // Lock next sequential regular turn before bidding & any chained discard bids resolve
        auc.pendingNextRegularTurnSeatIndex = this.findNextActiveAuctionNominator(
          room,
          auc,
          seatIndex
        );

        const basePrice = getPlayerMarketPrice(nextCard, auc.config);
        const autoPassed = activeSeatIndices.filter(
          (idx) => (match.seatMatches[idx]?.coins ?? 0) < basePrice
        );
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
        const posLabel = msg.position === 'ATK' ? 'ATT' : msg.position;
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

      if (msg.type === 'SOCCER_CALL_GAME_UP') {
        if (match.phase !== 'DRAW' && match.phase !== 'SWAP_OR_THROW') {
          return 'Match has already ended.';
        }
        const tradePool = this.buildSoccerUnavailablePool(room, match, seatIndex, true);
        const res = resolveMatchVictory({
          pitchSlots: sm.pitchSlots,
          formation: frm,
          mode: modeDef,
          league: match.league,
          specialCard: match.specialCard,
          powerState,
          requestedAction: 'CALL_FINAL_WHISTLE',
          unavailablePool: tradePool,
          hotPlayerUnlocked: true,
        });
        if (!res.shouldEndMatch || !res.victoryType) {
          return 'Reach 85+ Squad Points and 3+ Hot Player teammates in a legal XI before calling Final Whistle.';
        }
        this.recordSoccerTelemetry(room, match, seatIndex, 'CALL_FINAL_WHISTLE', {
          victoryType: res.victoryType,
          totalMatchPoints: res.score.totalMatchPoints,
        });
        match.logs.unshift(`${actorName} called Final Whistle (+20 PTS)!`);
        match.logs = match.logs.slice(0, 14);
        this.finishSoccerMatch(room, match, 'ENDED_GAME_UP', seatIndex, 'Final Whistle');
        return null;
      }

      return 'Unsupported Auction Mode action. Place a bid, pass, use Power Cards, or call Final Whistle.';
    }

    if (match.activeSeatIndex !== seatIndex) return 'Wait for your turn.';

    if (msg.type === 'SOCCER_DRAW') {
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
      if (match.phase !== 'DRAW' || match.discardPile.length === 0) return 'No thrown card available.';
      const top = match.discardPile[match.discardPile.length - 1];
      const otherSquadsPool = this.buildSoccerUnavailablePool(room, match, seatIndex, false);
      if (isCardInUnavailablePool(top, otherSquadsPool)) {
        return `${top.name} cannot be claimed because that footballer is unavailable in this match.`;
      }
      match.discardPile.pop();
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
      if (sm.pickedFromDiscardId === sm.drawnCard.variantId) {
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
      this.advanceSoccerTurn(room, match);
      return null;
    }

    if (msg.type === 'SOCCER_CALL_GAME_UP') {
      if (match.phase !== 'DRAW' && match.phase !== 'SWAP_OR_THROW') {
        return 'Match has already ended.';
      }
      const tradePool = this.buildSoccerUnavailablePool(room, match, seatIndex, true);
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
      });
      if (!res.shouldEndMatch || !res.victoryType) {
        return `Complete all mandatory ${modeDef.title} objectives simultaneously in a legal 11-player XI before calling Final Whistle.`;
      }
      const phase = mapVictoryTypeToSoccerPhase(res.victoryType);
      const bonusTxt =
        modeDef.id === 'mode-balance' || modeDef.id === 'mode-mystery'
          ? '+20 PTS'
          : '+15 PTS';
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
      const tradePool = this.buildSoccerUnavailablePool(room, match, seatIndex, true);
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
      });
      if (!sc.ko100Eligible) {
        return `Need ${sc.koThreshold}+ Squad Points and a legal 11-player XI (plus any mode KO requirements) for Knockout.`;
      }
      const koLabel =
        modeDef.id === 'mode-balance' ? '85-Point Knockout' : `${sc.koThreshold}-Point Knockout`;
      const bonusTxt =
        modeDef.id === 'mode-balance' || modeDef.id === 'mode-mystery'
          ? '+20 PTS'
          : '+15 PTS';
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

  private scheduleBotIfNeeded(room: InternalRoom) {
    if (room.status !== 'PLAYING' || !room.match) return;

    // Auction Mode: bot nominates a player from position table when no lot is open, or acts on its 10s bid turn
    if (room.match.kind === 'soccer' && room.match.auctionData) {
      const auc = room.match.auctionData;
      // Self-heal any stranded auction state before scheduling timers
      if (!auc.activeLot && auc.eliminatedSeats?.includes(auc.nominatorSeatIndex)) {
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
          auc.eliminatedSeats?.includes(auc.activeLot.activeBidderSeatIndex))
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
          this.scheduleSoccerTurnTimerIfNeeded(room);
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
            mode: AUCTION_MODE_DEF,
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
          this.scheduleSoccerTurnTimerIfNeeded(room);
        }, 280);
        return;
      }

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
        this.scheduleSoccerTurnTimerIfNeeded(room);
      }, 420);
      return;
    }

    if (room.match.kind === 'soccer' && room.match.hotRush?.activeEvent) {
      // Pause normal turn bot execution while Hot Rush event is active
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
      } else {
        this.executeNbaBotTurn(room, room.match, activeSeat.seatIndex);
      }
      if (room.status === 'PLAYING') this.schedulePersistRooms();
      this.onRoomChanged(room.code);
      this.scheduleBotIfNeeded(room);
      this.scheduleSoccerTurnTimerIfNeeded(room);
    }, 650);
  }

  private executeSoccerBotTurn(room: InternalRoom, match: InternalSoccerMatch, seatIndex: number) {
    const sm = match.seatMatches[seatIndex];
    const botName = room.seats.find((s) => s.seatIndex === seatIndex)?.displayName ?? 'Bot';
    const modeDef = getSoccerModeDef(match.ruleIds);
    const frm = resolveFormation(sm.formationId);
    const powerState = this.ensureSeatPowerState(sm);

    if (modeDef.id === 'mode-auction' && match.auctionData) {
      const auc = match.auctionData;
      if (auc.eliminatedSeats?.includes(seatIndex)) {
        if (!auc.activeLot && auc.nominatorSeatIndex === seatIndex) {
          this.openNextAuctionLot(room, match, true);
        } else if (auc.activeLot?.phase === 'BIDDING' && auc.activeLot.activeBidderSeatIndex === seatIndex) {
          this.resolveActiveAuctionLotIfReady(room, match, seatIndex);
        }
        return;
      }

      // A. Bot's Regular Turn (no active lot) — guaranteed forward progress
      if (!auc.activeLot && seatIndex === auc.nominatorSeatIndex) {
        let skipPowerCards = false;
        for (let step = 0; step < 4; step++) {
          if (
            room.status !== 'PLAYING' ||
            auc.activeLot ||
            auc.nominatorSeatIndex !== seatIndex ||
            auc.eliminatedSeats?.includes(seatIndex)
          ) {
            return;
          }
          const tradePool = this.buildSoccerUnavailablePool(room, match, seatIndex, true);
          const allAvailable = [
            ...auc.auctionDecks.GK,
            ...auc.auctionDecks.DEF,
            ...auc.auctionDecks.MID,
            ...auc.auctionDecks.ATK,
          ].filter((c) => !isLegendCard(c) && !this.isAuctionCardRetiredOrOwned(auc, match, c));
          const regDecision = chooseAuctionBotRegularTurnAction({
            botFormation: resolveFormation(sm.formationId),
            botPitchSlots: sm.pitchSlots,
            botPowerState: this.ensureSeatPowerState(sm),
            botCoins: sm.coins ?? 0,
            marketPlayers: allAvailable,
            discardMarket: auc.discardMarket,
            mode: modeDef,
            league: match.league,
            specialCard: match.specialCard,
            auctionConfig: auc.config,
            unavailablePool: tradePool,
            turnNumber: match.turnNumber,
            skipPowerCards: skipPowerCards || step >= 2,
          });

          if (regDecision.kind === 'CALL_FINAL_WHISTLE') {
            const err = this.handleSoccerAction(room, match, seatIndex, {
              type: 'SOCCER_CALL_GAME_UP',
            });
            if (!err) return;
            skipPowerCards = true;
            continue;
          }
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
          if (regDecision.kind === 'NOMINATE_PLAYER') {
            const err = this.handleSoccerAction(room, match, seatIndex, {
              type: 'AUCTION_NOMINATE_PLAYER',
              athleteId: regDecision.athleteId,
            });
            if (!err) return;
          }
          const passErr = this.handleSoccerAction(room, match, seatIndex, {
            type: 'AUCTION_PASS_TURN',
          });
          if (passErr && room.status === 'PLAYING' && !auc.activeLot) {
            this.openNextAuctionLot(room, match, true);
          }
          return;
        }
        // Guaranteed fallback if loop hit step cap
        if (room.status === 'PLAYING' && !auc.activeLot && auc.nominatorSeatIndex === seatIndex) {
          const passErr = this.handleSoccerAction(room, match, seatIndex, {
            type: 'AUCTION_PASS_TURN',
          });
          if (passErr && room.status === 'PLAYING' && !auc.activeLot) {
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
            auc.eliminatedSeats?.includes(seatIndex)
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

          if (decision.kind === 'CALL_FINAL_WHISTLE') {
            const err = this.handleSoccerAction(room, match, seatIndex, {
              type: 'SOCCER_CALL_GAME_UP',
            });
            if (!err) return;
            skipPowerCards = true;
            continue;
          }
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

    // Mystery Mode bot: optionally trigger its once-per-game Hot Rush mid-match when it still needs teammates
    if (
      modeDef.id === 'mode-mystery' &&
      match.hotRush &&
      !match.hotRush.activeEvent &&
      !match.hotRush.usedBySeats.includes(seatIndex) &&
      match.turnNumber >= 4 &&
      match.specialCard
    ) {
      const botTeammatesCount = Object.values(sm.pitchSlots).filter(
        (c) => c && isSpecialPlayerTeammate(c, match.specialCard)
      ).length;
      if (botTeammatesCount < 3 && Math.random() < 0.25) {
        const triggerErr = this.startHotRushEvent(room, match, seatIndex, botName);
        if (!triggerErr) {
          return;
        }
      }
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

    if (modeDef.id === 'mode-mystery' && this.checkAutoVictoryAfterSoccerAction(room, match, seatIndex, botName)) {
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

    let serializedMatch: SoccerMatchSnapshot | NbaMatchSnapshot | null = null;
    if (room.match && room.match.kind === 'soccer' && room.match.seatMatches[resolvedSeatIndex]) {
      const m = room.match;
      const modeDef = getSoccerModeDef(m.ruleIds);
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
              eliminated: Boolean(m.auctionData?.eliminatedSeats?.includes(s.seatIndex)),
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
            objectivesPassed: sc.objectiveEval.allPassed,
            objectivesCompletedCount: completedObj,
            objectivesTotalCount: sc.objectiveEval.objectives.length,
            goldOrHigherCount: sc.metrics.goldOrHigherCount,
            hotPlayerRevealed: Boolean(sm.hotPlayerRevealed),
            hotPlayerRevealedTurn: sm.hotPlayerRevealedTurn ?? null,
            teammatesCount:
              sm.hotPlayerRevealed || isEnded ? sc.metrics.specialTeammatesCount : 0,
            coins: modeDef.id === 'mode-auction' ? sm.coins ?? 0 : undefined,
            matchPoints: sc.totalMatchPoints,
            eliminated:
              modeDef.id === 'mode-auction'
                ? Boolean(m.auctionData?.eliminatedSeats?.includes(s.seatIndex))
                : false,
          };
        });

      const myTradePool = this.buildSoccerUnavailablePool(
        room,
        m,
        resolvedSeatIndex,
        true,
        canSeeHotPlayer
      );
      const myFrm = resolveFormation(mySm.formationId);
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
                    objectivesPassed: sc.objectiveEval.allPassed,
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
                eliminatedSeats: m.auctionData.eliminatedSeats ?? [],
              }
            : null,
        hotRush:
          modeDef.id === 'mode-mystery' && m.hotRush
            ? (() => {
                const hr = m.hotRush!;
                const myUsed = hr.usedBySeats.includes(resolvedSeatIndex);
                const canTrigger =
                  !isEnded &&
                  !hr.activeEvent &&
                  !myUsed &&
                  this.getAvailableHotRushTeammates(room, m).length > 0;
                return {
                  eventNumber: hr.eventNumber,
                  usedBySeats: [...hr.usedBySeats],
                  myUsed,
                  canTrigger,
                  activeEvent: hr.activeEvent
                    ? {
                        eventId: hr.activeEvent.eventId,
                        eventNumber: hr.activeEvent.eventNumber,
                        triggeredBySeat: hr.activeEvent.triggeredBySeat,
                        triggeredByName: hr.activeEvent.triggeredByName,
                        startedAt: hr.activeEvent.startedAt,
                        cards: hr.activeEvent.cards.map((c) => ({
                          cardId: c.cardId,
                          position: c.position,
                          status: c.status,
                          claimedBySeat: c.claimedBySeat,
                          claimedByName: c.claimedByName,
                          revealedCard: c.claimedBySeat === resolvedSeatIndex ? c.card : null,
                        })),
                        participantState: { ...hr.activeEvent.participantState },
                        myStatus:
                          hr.activeEvent.participantState[resolvedSeatIndex] ?? 'PENDING',
                        myClaimedCardId:
                          hr.activeEvent.cards.find(
                            (c) => c.claimedBySeat === resolvedSeatIndex
                          )?.cardId ?? null,
                      }
                    : null,
                } satisfies HotRushMatchSnapshotState;
              })()
            : null,
        logs: m.logs,
      };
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
