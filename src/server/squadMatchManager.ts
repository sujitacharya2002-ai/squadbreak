import crypto from 'node:crypto';
import {
  AUCTION_BID_EXTENSION_SECONDS,
  assignAuctionRanks,
  compareAuctionRankings,
} from '../config/auctionConfig.ts';
import { AUCTION_RULES, MODE_SCORING_RULES } from '../config/rulesConfig.ts';
import { pickPlayerToBid } from '../engine/auctionBotEngine.ts';
import {
  SQUAD_ABSENT_MANAGER_SEC,
  SQUAD_CLOCKS_ON,
  SQUAD_HOT_TEAM_MIN_PLAYERS,
  SQUAD_SNATCH_CHOICE_SEC,
  SQUAD_TARGET_SCORE,
  SQUAD_TEAMMATES_REQUIRED,
} from '../config/squadConfig.ts';
import { cloneNba10RosterSnapshot } from '../data/nba10Database.ts';
import { cloneNfl11RosterSnapshot } from '../data/nfl11Database.ts';
import { deckOf, isGoldPlus, isHotTeammate, scoreSquad, SQUAD_RULES, type SquadRules } from '../engine/squadEngine.ts';
import type { ClientWsMessage } from '../types/multiplayer.ts';
import {
  computeMysteryPenalty,
  evaluateMysteryFinalObjective,
  pickRandomMysteryFinalObjectiveId,
  type MysteryFinalObjectiveId,
  type MysteryFinalObjectiveStatus,
} from '../config/mysteryObjectives.ts';
import type {
  SquadClientMessage,
  SquadListing,
  SquadLot,
  SquadMatch,
  SquadMode,
  SquadPlayer,
  SquadRarity,
  SquadScore,
  SquadShield,
  SquadSlots,
  SquadSnatchResult,
} from '../types/squad.ts';
import { SNATCH_REQUIRED_BONUS_POWERS } from '../utils/mysterySnatch.ts';

/**
 * Server-only. Auction and Mystery for NBA and NFL squads, by the rules of the soccer modes: one Hot Player for
 * everyone, three teammates and 85 points to win. What differs between the sports is in SQUAD_RULES.
 */

export const ROULETTE_COST = 200;
const ROULETTE_OPTIONS = 3;
/** Rounds of everyone ending their turn, with no squad changing, before an auction ends. */
const IDLE_ROUNDS = 3;
const MAX_LOGS = 40;

/** What a bot thinks a change to its squad is worth. One point of the score is 5. */
const VALUE_PER_POINT = 5;
const VALUE_OF_NEEDED_TEAMMATE = 45;

/** How many players a bot compares when it picks one to auction. */
const BOT_LOOKS_AT = 10;

const HOT_RUSH_BOT_FROM_TURN = 4;
const HOT_RUSH_BOT_CHANCE = 0.25;
const SNATCH_BOT_CHANCE = 0.45;

export interface SquadSeatMeta {
  seatIndex: number;
  displayName: string;
  isBot: boolean;
  connected?: boolean;
  disconnectedAt?: number;
}

export interface SquadSeatState {
  slots: SquadSlots;
  activatedPowerIds: string[];
  hotPlayerRevealed: boolean;
  // Mystery
  drawnCard: SquadPlayer | null;
  pickedFromDiscardId: string | null;
  hotRushUsed: boolean;
  /** The teammate dealt by a Hot Rush, until it is placed or returned */
  hotRushCard: SquadPlayer | null;
  flippedPowerIds?: string[];
  powerFlipUsed?: boolean;
  powerFlipPowerId?: string | null;
  powerFlipCard?: SquadPlayer | null;
  snatchUsed: boolean;
  mysteryFinalObjectiveId?: MysteryFinalObjectiveId;
  mysteryFinalObjectiveRevealed?: boolean;
  startingPlayerIds?: string[];
  replacedStartingPlayerIds?: string[];
  shieldUsed?: boolean;
  shieldedPlayerId?: string | null;
  // Auction
  coins: number;
  isOut: boolean;
  rouletteUsed: boolean;
  roulette: { sessionId: string; options: SquadPlayer[] } | null;
  directPurchaseUsed: boolean;
  /** The manager has said their squad is final */
  squadLocked?: boolean;
}

interface PendingSnatch {
  attemptId: string;
  initiatorSeatIndex: number;
  targetSeatIndex: number;
  phase?: 'PICK_TARGET' | 'CHOOSE_SWAP';
  targetSlotId: string;
  targetSlotIds?: string[];
  snatchedPlayer: SquadPlayer | null;
  /** The players who can leave in exchange, smartest choice first */
  giveSlotIds: string[];
  expiresAt: number | null;
}

interface AuctionData {
  prices: Record<SquadRarity, number>;
  directPurchasePrices: Record<SquadRarity, number | null>;
  lotCounter: number;
  nominatorSeatIndex: number;
  pickExpiresAt?: number | null;
  /** Whose regular turn comes next, however many discarded players are sold before it */
  nextNominatorSeatIndex: number;
  activeLot: SquadLot | null;
  /** Players just let go: the other managers can bid on them before the next turn */
  discardQueue: { player: SquadPlayer; seatIndex: number }[];
  discardMarket: SquadPlayer[];
  /** Turns ended in a row without a lot or a new player */
  idleTurns: number;
  /** Players still to come for the bots, once every person has locked their squad */
  lastLots?: number;
}

export interface InternalSquadMatch {
  kind: SquadMatch['kind'];
  mode: SquadMode;
  startedAt: number;
  turnNumber: number;
  activeSeatIndex: number;
  status: 'PLAYING' | 'ENDED';
  finishReason: string | null;
  winnerSeatIndex: number | null;
  /** Who ended the match by reaching the goals: they gain points, and their rivals lose some */
  finisherSeatIndex: number | null;
  leaderboardRecorded: boolean;
  hotPlayer: SquadPlayer;
  activeCatalog: SquadPlayer[];
  legendsCatalog: SquadPlayer[];
  deck: SquadPlayer[];
  discardPile: SquadPlayer[];
  pendingSnatch: PendingSnatch | null;
  latestSnatchResult: SquadSnatchResult | null;
  /** Nobody can be snatched twice */
  snatchedPlayerIds: string[];
  auction: AuctionData | null;
  seatStates: Record<number, SquadSeatState>;
  logs: string[];
}

type Seats = readonly SquadSeatMeta[];

export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const pickOne = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];

export const rulesOf = (match: InternalSquadMatch): SquadRules => SQUAD_RULES[match.kind];

export const nameOf = (seats: Seats, seatIndex: number) =>
  seats.find((s) => s.seatIndex === seatIndex)?.displayName ?? `Manager ${seatIndex + 1}`;

export function log(match: InternalSquadMatch, message: string) {
  match.logs.unshift(message);
  match.logs.length = Math.min(match.logs.length, MAX_LOGS);
}

function recordSquadReplacement(seat: SquadSeatState, outgoing: SquadPlayer | null | undefined) {
  if (!outgoing) return;
  if (seat.shieldedPlayerId && seat.shieldedPlayerId === outgoing.player_id) {
    seat.shieldedPlayerId = null;
  }
  const startingSet = new Set(seat.startingPlayerIds ?? []);
  if (!startingSet.has(outgoing.player_id)) return;
  if (!seat.replacedStartingPlayerIds) seat.replacedStartingPlayerIds = [];
  if (!seat.replacedStartingPlayerIds.includes(outgoing.player_id)) {
    seat.replacedStartingPlayerIds.push(outgoing.player_id);
  }
}

function evaluateSquadMysteryObjective(
  match: InternalSquadMatch,
  seat: SquadSeatState
): MysteryFinalObjectiveStatus {
  if (!seat.mysteryFinalObjectiveId) {
    seat.mysteryFinalObjectiveId = pickRandomMysteryFinalObjectiveId();
  }
  const baseScore = scoreSquad(
    rulesOf(match),
    seat.slots,
    seat.activatedPowerIds,
    seat.hotPlayerRevealed ? match.hotPlayer : null,
    0,
    seat.flippedPowerIds ?? []
  );
  if (
    seat.hotPlayerRevealed &&
    baseScore.hotTeammateCount >= SQUAD_TEAMMATES_REQUIRED &&
    !seat.mysteryFinalObjectiveRevealed
  ) {
    seat.mysteryFinalObjectiveRevealed = true;
  }
  const goldCount = Object.values(seat.slots).filter((p) => p !== null && p.rarity === 'GOLD').length;
  const startingSet = new Set(seat.startingPlayerIds ?? []);
  const replacedExistingCount = (seat.replacedStartingPlayerIds ?? []).filter((id) =>
    startingSet.has(id)
  ).length;
  return evaluateMysteryFinalObjective({
    id: seat.mysteryFinalObjectiveId,
    revealed: Boolean(seat.mysteryFinalObjectiveRevealed),
    hasTeammates: baseScore.hotTeammateCount >= SQUAD_TEAMMATES_REQUIRED,
    goldCount,
    activeBonusPowerCount: activeBonusCount(match, seat),
    replacedExistingCount,
    squadPoints: baseScore.totalScore,
  });
}

function getMySquadShield(match: InternalSquadMatch, seat: SquadSeatState): SquadShield {
  let shieldedSlotKey: string | null = null;
  if (seat.shieldedPlayerId) {
    for (const [k, p] of Object.entries(seat.slots)) {
      if (p && p.player_id === seat.shieldedPlayerId) {
        shieldedSlotKey = k;
        break;
      }
    }
  }
  const active = Boolean(shieldedSlotKey && seat.shieldedPlayerId);
  const used = Boolean(seat.shieldUsed);
  const hasEligible =
    seat.hotPlayerRevealed &&
    Object.values(seat.slots).some((p) => p !== null && !p.is_legend && isHotTeammate(p, match.hotPlayer));
  return {
    used,
    active,
    shieldedSlotKey: active ? shieldedSlotKey : null,
    shieldedPlayerId: active ? seat.shieldedPlayerId ?? null : null,
    canActivate: match.status === 'PLAYING' && !used && seat.hotPlayerRevealed && hasEligible,
  };
}

export function getSquadScore(match: InternalSquadMatch, seatIndex: number): SquadScore {
  const seat = match.seatStates[seatIndex];
  const { callerBonus, defeatPenalty } = MODE_SCORING_RULES[match.mode];
  if (match.mode === 'MYSTERY') {
    const objStatus = evaluateSquadMysteryObjective(match, seat);
    const raw = scoreSquad(
      rulesOf(match),
      seat.slots,
      seat.activatedPowerIds,
      seat.hotPlayerRevealed ? match.hotPlayer : null,
      0,
      seat.flippedPowerIds ?? []
    );
    const isMatchEnded = match.status === 'ENDED';
    let finishPoints = 0;
    if (isMatchEnded) {
      if (match.finisherSeatIndex === seatIndex) {
        finishPoints = callerBonus;
      } else {
        const pen = computeMysteryPenalty({
          hotPlayerRevealed: seat.hotPlayerRevealed,
          hotTeammateCount: raw.hotTeammateCount,
          requiredTeammates: SQUAD_TEAMMATES_REQUIRED,
          unrevealedPenalty: MODE_SCORING_RULES.MYSTERY.unrevealedHotPlayerPenalty,
          missingTeammatesPenalty: MODE_SCORING_RULES.MYSTERY.missingTeammatesPenalty,
        });
        finishPoints = -pen.penaltyPoints;
      }
    }
    return {
      ...raw,
      finishPoints,
      totalScore: raw.totalScore + finishPoints,
      canFinishMatch:
        raw.isValidLineup &&
        seat.hotPlayerRevealed &&
        raw.hotTeammateCount >= SQUAD_TEAMMATES_REQUIRED &&
        objStatus.passed,
    };
  }
  if (match.mode === 'AUCTION') {
    const raw = scoreSquad(
      rulesOf(match),
      seat.slots,
      seat.activatedPowerIds,
      match.hotPlayer,
      0,
      seat.flippedPowerIds ?? []
    );
    const missingPenalty =
      match.status === 'ENDED' && raw.hotTeammateCount < AUCTION_RULES.minHotTeammates
        ? -AUCTION_RULES.missingTeammatesPenalty
        : 0;
    const totalScore = raw.basePoints + raw.powerBonusPoints + missingPenalty;
    return {
      ...raw,
      teammateBonusPoints: 0,
      finishPoints: missingPenalty,
      totalScore,
      canFinishMatch: false,
    };
  }
  const finishPoints =
    match.finisherSeatIndex === null ? 0 : match.finisherSeatIndex === seatIndex ? callerBonus : -defeatPenalty;
  return scoreSquad(
    rulesOf(match),
    seat.slots,
    seat.activatedPowerIds,
    seat.hotPlayerRevealed ? match.hotPlayer : null,
    finishPoints,
    seat.flippedPowerIds ?? []
  );
}

/** Legends are only ever traded for, so the free ones are those in nobody's squad. */
export function getAvailableLegends(match: InternalSquadMatch): SquadPlayer[] {
  const taken = new Set(
    Object.values(match.seatStates).flatMap((seat) => Object.values(seat.slots).map((player) => player?.player_id))
  );
  return match.legendsCatalog.filter((legend) => !taken.has(legend.player_id));
}

const goldPlusCount = (slots: SquadSlots) =>
  Object.values(slots).filter((player) => player !== null && isGoldPlus(player)).length;

export function createSquadMatch(params: {
  kind: SquadMatch['kind'];
  mode: SquadMode;
  seats: Seats;
  startingCoins?: number;
  prices?: Partial<Record<SquadRarity, number>>;
}): InternalSquadMatch {
  const { kind, mode, seats } = params;
  const rules = SQUAD_RULES[kind];
  const { activePlayers, legends }: { activePlayers: SquadPlayer[]; legends: SquadPlayer[] } =
    kind === 'nba10' ? cloneNba10RosterSnapshot() : cloneNfl11RosterSnapshot();

  const teamSizes = new Map<string, number>();
  for (const { franchise_id: id } of activePlayers) if (id) teamSizes.set(id, (teamSizes.get(id) ?? 0) + 1);
  const hotCandidates = activePlayers.filter(
    (p) => p.franchise_id && (teamSizes.get(p.franchise_id) ?? 0) >= SQUAD_HOT_TEAM_MIN_PLAYERS
  );
  if (hotCandidates.length === 0) {
    throw new Error(`The ${rules.name} players are still loading. Please try again in a moment.`);
  }
  const hotPlayer = pickOne(hotCandidates);

  // Nobody can own the Hot Player
  const taken = new Set([hotPlayer.player_id]);
  const seatStates: Record<number, SquadSeatState> = {};
  const startingCoins = params.startingCoins ?? AUCTION_RULES.startingCoins;
  for (const { seatIndex } of seats) {
    const dealt = rules.deal(activePlayers, taken);
    if (!dealt) throw new Error(`Not enough ${rules.name} players to deal every squad.`);
    for (const id of dealt.pickedIds) taken.add(id);
    const { slots } = dealt;
    const startingPlayerIds = Object.values(slots)
      .filter((p): p is SquadPlayer => p !== null)
      .map((p) => p.player_id);
    seatStates[seatIndex] = {
      slots,
      activatedPowerIds: [],
      hotPlayerRevealed:
        mode !== 'MYSTERY' || goldPlusCount(slots) >= MODE_SCORING_RULES.MYSTERY.goldPlusToReveal,
      drawnCard: null,
      pickedFromDiscardId: null,
      hotRushUsed: false,
      hotRushCard: null,
      flippedPowerIds: [],
      powerFlipUsed: false,
      powerFlipPowerId: null,
      powerFlipCard: null,
      snatchUsed: false,
      mysteryFinalObjectiveId: mode === 'MYSTERY' ? pickRandomMysteryFinalObjectiveId() : undefined,
      mysteryFinalObjectiveRevealed: false,
      startingPlayerIds,
      replacedStartingPlayerIds: [],
      shieldUsed: false,
      shieldedPlayerId: null,
      coins: startingCoins,
      isOut: false,
      rouletteUsed: mode === 'AUCTION',
      roulette: null,
      directPurchaseUsed: false,
    };
  }

  const deck = shuffle(activePlayers.filter((p) => !taken.has(p.player_id)));
  const firstSeat = seats[0]?.seatIndex ?? 0;
  const created: InternalSquadMatch = {
    kind,
    mode,
    startedAt: Date.now(),
    turnNumber: 1,
    activeSeatIndex: firstSeat,
    status: 'PLAYING',
    finishReason: null,
    winnerSeatIndex: null,
    finisherSeatIndex: null,
    leaderboardRecorded: false,
    hotPlayer,
    activeCatalog: activePlayers.filter((p) => p !== hotPlayer),
    legendsCatalog: legends,
    discardPile: mode === 'MYSTERY' ? deck.splice(0, 1) : [],
    deck,
    pendingSnatch: null,
    latestSnatchResult: null,
    snatchedPlayerIds: [],
    auction:
      mode === 'AUCTION'
        ? {
            prices: { ...AUCTION_RULES.rarityPrices, ...params.prices },
            directPurchasePrices: { ...AUCTION_RULES.directPurchasePrices },
            lotCounter: 0,
            nominatorSeatIndex: firstSeat,
            nextNominatorSeatIndex: firstSeat,
            activeLot: null,
            discardQueue: [],
            discardMarket: [],
            idleTurns: 0,
          }
        : null,
    seatStates,
    logs: [
      mode === 'MYSTERY'
        ? 'Step 1: Randomized squad dealt! Step 2: Reach 5 Gold+ to reveal the Hot Player.'
        : mode === 'AUCTION'
        ? `Live Auction started! ${startingCoins} coins, a random squad, 10s bids (+${AUCTION_BID_EXTENSION_SECONDS}s ext). Collect 3+ Hot teammates or −20P.`
        : `The match starts. Reach ${SQUAD_TARGET_SCORE} points with ${SQUAD_TEAMMATES_REQUIRED} Hot Player teammates.`,
    ],
  };
  if (mode === 'AUCTION') {
    openNextSquadLot(created, seats);
  }
  return created;
}

/** Ends the match. A finisher reached the goals; without one, the best squad still in the match wins. */
export function endSquadMatch(
  match: InternalSquadMatch,
  seats: Seats,
  finisherSeatIndex: number | null,
  reason: string
) {
  for (const seat of Object.values(match.seatStates)) {
    seat.hotRushCard = null;
    seat.powerFlipCard = null;
    seat.powerFlipPowerId = null;
    seat.roulette = null;
  }
  match.pendingSnatch = null;
  if (match.auction) match.auction.activeLot = null;
  match.status = 'ENDED';
  match.finishReason = reason;
  match.finisherSeatIndex = finisherSeatIndex;
  match.winnerSeatIndex =
    // Bonuses can still put someone else on top in Mystery, as in soccer
    (match.mode === 'MYSTERY' ? null : finisherSeatIndex) ?? rankSeats(match, seats, finisherSeatIndex)[0] ?? null;
  log(match, reason);
}

function rankSeats(match: InternalSquadMatch, seats: Seats, firstSeat: number | null): number[] {
  const rows = seats.map(({ seatIndex }) => ({
    seatIndex,
    isOut: match.seatStates[seatIndex].isOut,
    coins: match.seatStates[seatIndex].coins,
    score: getSquadScore(match, seatIndex),
  }));
  if (match.mode === 'AUCTION') {
    return rows
      .sort((a, b) =>
        compareAuctionRankings(
          {
            finalScore: a.score.totalScore,
            hotTeammates: a.score.hotTeammateCount,
            remainingCoins: a.coins,
          },
          {
            finalScore: b.score.totalScore,
            hotTeammates: b.score.hotTeammateCount,
            remainingCoins: b.coins,
          }
        )
      )
      .map(({ seatIndex }) => seatIndex);
  }
  return rows
    .sort(
      (a, b) =>
        Number(a.isOut) - Number(b.isOut) ||
        b.score.totalScore - a.score.totalScore ||
        Number(b.seatIndex === firstSeat) - Number(a.seatIndex === firstSeat) ||
        b.score.basePoints - a.score.basePoints
    )
    .map(({ seatIndex }) => seatIndex);
}

/** Mystery Mode now uses the 4-step Final Whistle plan (no automatic knockout bypass). */
function endIfKnockout(_match: InternalSquadMatch, _seats: Seats, _seatIndex: number): boolean {
  return false;
}

function nextSeat(match: InternalSquadMatch, seats: Seats, after: number): number {
  const order = seats.map((s) => s.seatIndex).sort((a, b) => a - b);
  const start = order.indexOf(after) + 1;
  for (let i = 0; i < order.length; i++) {
    const seatIndex = order[(start + i) % order.length];
    if (!match.seatStates[seatIndex].isOut) return seatIndex;
  }
  return after;
}

// ---------------- Mystery ----------------

function endMysteryTurn(match: InternalSquadMatch, seats: Seats) {
  match.turnNumber += 1;
  match.activeSeatIndex = nextSeat(match, seats, match.activeSeatIndex);
  if (match.deck.length === 0) endSquadMatch(match, seats, null, 'Every deck is empty. The best squad wins.');
}

/** Shows the Hot Player to a manager with enough strong cards. True when that just happened. */
function revealHotPlayer(match: InternalSquadMatch, seats: Seats, seatIndex: number): boolean {
  const seat = match.seatStates[seatIndex];
  if (seat.hotPlayerRevealed || goldPlusCount(seat.slots) < MODE_SCORING_RULES.MYSTERY.goldPlusToReveal) return false;
  seat.hotPlayerRevealed = true;
  log(match, `${nameOf(seats, seatIndex)} revealed the Hot Player.`);
  return true;
}

/** Who everyone waits for, in the middle of a Hot Rush, Power Flip, or a Snatch. */
function getBusySeat(match: InternalSquadMatch): number | null {
  if (match.pendingSnatch) return match.pendingSnatch.initiatorSeatIndex;
  const dealt = Object.entries(match.seatStates).find(
    ([, seat]) => seat.hotRushCard || seat.powerFlipCard
  );
  return dealt ? Number(dealt[0]) : null;
}

/** Hot Player teammates left in the decks. */
export const getHotRushPool = (match: InternalSquadMatch) =>
  match.deck.filter((player) => isHotTeammate(player, match.hotPlayer));

function startHotRush(match: InternalSquadMatch, seats: Seats, seatIndex: number): string | null {
  const seat = match.seatStates[seatIndex];
  if (!seat.hotPlayerRevealed) return 'Reveal the Hot Player first to unlock Hot Rush.';
  if (seat.hotRushUsed) return 'You have already used your Hot Rush in this match.';
  const pool = getHotRushPool(match);
  if (pool.length === 0) return 'No Hot Player teammates are left in the decks.';
  const card = pickOne(pool);
  match.deck = match.deck.filter((player) => player !== card);
  seat.hotRushUsed = true;
  seat.hotRushCard = card;
  log(match, `${nameOf(seats, seatIndex)} used Hot Rush and got a Hot Player teammate.`);
  return null;
}

function returnHotRushCard(match: InternalSquadMatch, seat: SquadSeatState) {
  if (seat.hotRushCard) match.deck = shuffle([...match.deck, seat.hotRushCard]);
  seat.hotRushCard = null;
}

const activeBonusCount = (match: InternalSquadMatch, seat: SquadSeatState) => {
  const rules = rulesOf(match);
  const statuses = rules.powers(seat.slots, seat.activatedPowerIds, seat.flippedPowerIds ?? []);
  return rules.powerCards.filter(
    ({ id, category }) => category === 'BONUS' && statuses.some((s) => s.id === id && s.state === 'ACTIVATED')
  ).length;
};

function getEligibleSquadPowerFlipIds(match: InternalSquadMatch, seat: SquadSeatState): string[] {
  const rules = rulesOf(match);
  const flipped = new Set(seat.flippedPowerIds ?? []);
  const statuses = rules.powers(seat.slots, seat.activatedPowerIds, seat.flippedPowerIds ?? []);
  return rules.powerCards
    .filter((def) => {
      if (flipped.has(def.id)) return false;
      const st = statuses.find((s) => s.id === def.id);
      if (!st || st.flipped) return false;
      return def.category === 'BONUS' ? st.state === 'ACTIVATED' : st.canActivate;
    })
    .map((def) => def.id);
}

function startPowerFlip(
  match: InternalSquadMatch,
  seats: Seats,
  seatIndex: number,
  powerId: string
): string | null {
  const seat = match.seatStates[seatIndex];
  if (!seat.hotPlayerRevealed) return 'Reveal the Hot Player first to unlock Power Flip.';
  if (seat.powerFlipUsed) return 'You have already used your Power Flip in this match.';
  const eligiblePowerIds = getEligibleSquadPowerFlipIds(match, seat);
  if (!eligiblePowerIds.includes(powerId)) {
    return 'Select one of your active bonus or ready trade power cards to flip.';
  }
  const rules = rulesOf(match);
  const pool = getHotRushPool(match).filter((player) => rules.findSlots(seat.slots, player).length > 0);
  if (pool.length === 0) return 'No Hot Player teammates are left in the decks.';
  const card = pickOne(pool);
  match.deck = match.deck.filter((player) => player !== card);
  seat.powerFlipUsed = true;
  if (!seat.flippedPowerIds) seat.flippedPowerIds = [];
  if (!seat.flippedPowerIds.includes(powerId)) seat.flippedPowerIds.push(powerId);
  seat.powerFlipPowerId = powerId;
  seat.powerFlipCard = card;
  const powerName = rules.powerCards.find((p) => p.id === powerId)?.name ?? powerId;
  evaluateSquadMysteryObjective(match, seat);
  log(match, `${nameOf(seats, seatIndex)} used Power Flip (${powerName}) and drew a Hot Player teammate.`);
  return null;
}

function returnPowerFlipCard(match: InternalSquadMatch, seat: SquadSeatState) {
  if (seat.powerFlipCard) match.deck = shuffle([...match.deck, seat.powerFlipCard]);
  seat.powerFlipCard = null;
  seat.powerFlipPowerId = null;
}

/** Which players a Snatch could take from a rival, and who can go in exchange: someone of the same rank or better. */
function findSnatches(match: InternalSquadMatch, seatIndex: number, targetSeatIndex: number) {
  const rules = rulesOf(match);
  const mine = match.seatStates[seatIndex].slots;
  const theirs = match.seatStates[targetSeatIndex].slots;
  return rules.slotIds.flatMap((targetSlotId) => {
    const wanted = theirs[targetSlotId];
    // A Legend counts as a teammate, but only for the manager who traded for them
    if (!wanted || wanted.is_legend || !isHotTeammate(wanted, match.hotPlayer)) return [];
    if (match.snatchedPlayerIds.includes(wanted.player_id)) return [];
    const giveSlotIds = rules.slotIds
      .filter((slotId) => {
        const given = mine[slotId];
        return (
          given !== null &&
          given.base_points >= wanted.base_points &&
          rules.place(mine, wanted, slotId).ok &&
          rules.place(theirs, given, targetSlotId).ok
        );
      })
      .sort((a, b) => {
        const [first, second] = [mine[a]!, mine[b]!];
        return (
          Number(isHotTeammate(first, match.hotPlayer)) - Number(isHotTeammate(second, match.hotPlayer)) ||
          first.base_points - second.base_points ||
          first.overall - second.overall
        );
      });
    return giveSlotIds.length > 0 ? [{ targetSlotId, wanted, giveSlotIds }] : [];
  });
}

function setSquadShield(match: InternalSquadMatch, seats: Seats, seatIndex: number, slotKey: string): string | null {
  const seat = match.seatStates[seatIndex];
  if (!seat.hotPlayerRevealed) return 'Reveal your Hot Player before activating your Shield.';
  if (seat.shieldUsed) return 'You have already used your Shield in this match.';
  const target = seat.slots[slotKey];
  if (!target || target.is_legend || !isHotTeammate(target, match.hotPlayer)) {
    return 'Select one of your non-Legend Hot Teammates to shield.';
  }
  seat.shieldUsed = true;
  seat.shieldedPlayerId = target.player_id;
  log(match, `${nameOf(seats, seatIndex)} placed a Shield on a Hot Teammate.`);
  return null;
}

function resolveSquadShieldBlock(
  match: InternalSquadMatch,
  seats: Seats,
  attemptId: string,
  initiatorSeatIndex: number,
  targetSeatIndex: number,
  wanted: SquadPlayer
): null {
  const rival = match.seatStates[targetSeatIndex];
  rival.shieldedPlayerId = null;
  match.pendingSnatch = null;
  const [initiatorName, targetName] = [nameOf(seats, initiatorSeatIndex), nameOf(seats, targetSeatIndex)];
  match.latestSnatchResult = {
    attemptId,
    initiatorSeatIndex,
    initiatorName,
    targetSeatIndex,
    targetName,
    success: false,
    blockedByShield: true,
    timestamp: Date.now(),
    snatchedPlayer: wanted,
  };
  log(match, `${targetName}'s Shield blocked ${initiatorName}'s Snatch!`);
  return null;
}

function startSnatch(match: InternalSquadMatch, seats: Seats, seatIndex: number, targetSeatIndex: number): string | null {
  const seat = match.seatStates[seatIndex];
  if (seat.snatchUsed) return 'You have already used your Snatch in this match.';
  if (!seat.hotPlayerRevealed) return 'Reveal the Hot Player before you try a Snatch.';
  if (SNATCH_REQUIRED_BONUS_POWERS > 0 && activeBonusCount(match, seat) < SNATCH_REQUIRED_BONUS_POWERS) {
    return `Use ${SNATCH_REQUIRED_BONUS_POWERS} bonus power cards to unlock Snatch.`;
  }
  if (targetSeatIndex === seatIndex || !match.seatStates[targetSeatIndex]) return 'Choose a rival to snatch from.';

  seat.snatchUsed = true;
  const attemptId = crypto.randomUUID();
  const options = findSnatches(match, seatIndex, targetSeatIndex);
  if (options.length === 0) {
    const [initiatorName, targetName] = [nameOf(seats, seatIndex), nameOf(seats, targetSeatIndex)];
    match.latestSnatchResult = {
      attemptId,
      initiatorSeatIndex: seatIndex,
      initiatorName,
      targetSeatIndex,
      targetName,
      success: false,
      timestamp: Date.now(),
    };
    log(match, `${initiatorName} tried to snatch from ${targetName} and got nobody.`);
    return null;
  }
  if (options.length >= 2) {
    match.pendingSnatch = {
      attemptId,
      initiatorSeatIndex: seatIndex,
      targetSeatIndex,
      phase: 'PICK_TARGET',
      targetSlotId: '',
      targetSlotIds: options.map((o) => o.targetSlotId),
      snatchedPlayer: null,
      giveSlotIds: [],
      expiresAt: SQUAD_CLOCKS_ON ? Date.now() + SQUAD_SNATCH_CHOICE_SEC * 1000 : null,
    };
    return null;
  }
  const { targetSlotId, wanted, giveSlotIds } = options[0];
  const rival = match.seatStates[targetSeatIndex];
  if (rival.shieldedPlayerId && rival.shieldedPlayerId === wanted.player_id) {
    return resolveSquadShieldBlock(match, seats, attemptId, seatIndex, targetSeatIndex, wanted);
  }
  match.pendingSnatch = {
    attemptId,
    initiatorSeatIndex: seatIndex,
    targetSeatIndex,
    phase: 'CHOOSE_SWAP',
    targetSlotId,
    snatchedPlayer: wanted,
    giveSlotIds,
    expiresAt: SQUAD_CLOCKS_ON ? Date.now() + SQUAD_SNATCH_CHOICE_SEC * 1000 : null,
  };
  return null;
}

function pickSnatchTarget(match: InternalSquadMatch, seats: Seats, targetSlotKey: string): string | null {
  const pending = match.pendingSnatch;
  if (!pending || pending.phase !== 'PICK_TARGET') return 'No Snatch target choice is pending.';
  if (!pending.targetSlotIds?.includes(targetSlotKey)) return 'Choose one of the eligible Hot Teammates.';
  const option = findSnatches(match, pending.initiatorSeatIndex, pending.targetSeatIndex).find(
    (o) => o.targetSlotId === targetSlotKey
  );
  if (!option) return 'Selected Hot Teammate is no longer eligible.';
  const rival = match.seatStates[pending.targetSeatIndex];
  if (rival.shieldedPlayerId && rival.shieldedPlayerId === option.wanted.player_id) {
    return resolveSquadShieldBlock(
      match,
      seats,
      pending.attemptId,
      pending.initiatorSeatIndex,
      pending.targetSeatIndex,
      option.wanted
    );
  }
  pending.phase = 'CHOOSE_SWAP';
  pending.targetSlotId = option.targetSlotId;
  pending.targetSlotIds = undefined;
  pending.snatchedPlayer = option.wanted;
  pending.giveSlotIds = option.giveSlotIds;
  pending.expiresAt = SQUAD_CLOCKS_ON ? Date.now() + SQUAD_SNATCH_CHOICE_SEC * 1000 : null;
  return null;
}

function finishSnatch(match: InternalSquadMatch, seats: Seats, giveSlotId: string): string | null {
  const pending = match.pendingSnatch;
  if (!pending || pending.phase === 'PICK_TARGET' || !pending.snatchedPlayer) {
    return 'Choose who leaves in the Snatch first.';
  }
  if (!pending.giveSlotIds.includes(giveSlotId)) return 'Choose one of the glowing cards to give away.';
  const { initiatorSeatIndex, targetSeatIndex, targetSlotId, snatchedPlayer } = pending;
  const rules = rulesOf(match);
  const me = match.seatStates[initiatorSeatIndex];
  const rival = match.seatStates[targetSeatIndex];
  const given = me.slots[giveSlotId]!;
  const mine = rules.place(me.slots, snatchedPlayer, giveSlotId);
  const theirs = rules.place(rival.slots, given, targetSlotId);
  if (!mine.ok || !theirs.ok) return 'That card cannot be given away.';
  recordSquadReplacement(me, given);
  recordSquadReplacement(rival, snatchedPlayer);
  me.slots = mine.nextSlots;
  rival.slots = theirs.nextSlots;
  match.pendingSnatch = null;
  match.snatchedPlayerIds.push(snatchedPlayer.player_id);
  const [initiatorName, targetName] = [nameOf(seats, initiatorSeatIndex), nameOf(seats, targetSeatIndex)];
  match.latestSnatchResult = {
    attemptId: pending.attemptId,
    initiatorSeatIndex,
    initiatorName,
    targetSeatIndex,
    targetName,
    success: true,
    timestamp: Date.now(),
    snatchedPlayer,
    givenPlayer: given,
  };
  log(match, `${initiatorName} snatched ${snatchedPlayer.player_name} from ${targetName}!`);
  revealHotPlayer(match, seats, targetSeatIndex);
  evaluateSquadMysteryObjective(match, me);
  evaluateSquadMysteryObjective(match, rival);
  return null;
}

type Msg<T extends SquadClientMessage['type']> = Extract<SquadClientMessage, { type: T }>;

function handleMystery(match: InternalSquadMatch, seats: Seats, seatIndex: number, msg: SquadClientMessage): string | null {
  const seat = match.seatStates[seatIndex];
  const actorName = nameOf(seats, seatIndex);
  switch (msg.type) {
    case 'SQUAD_HOT_RUSH':
      return startHotRush(match, seats, seatIndex);
    case 'SQUAD_POWER_FLIP':
      return startPowerFlip(match, seats, seatIndex, msg.powerId);
    case 'SQUAD_SNATCH':
      return startSnatch(match, seats, seatIndex, msg.targetSeatIndex);
    case 'SQUAD_SHIELD_SET':
      return setSquadShield(match, seats, seatIndex, msg.slotKey);
    case 'SQUAD_DRAW':
    case 'SQUAD_TAKE_DISCARD': {
      if (match.activeSeatIndex !== seatIndex) return 'Wait for your turn.';
      if (seat.drawnCard) return 'Place or throw your card first.';
      const isDraw = msg.type === 'SQUAD_DRAW';
      const rules = rulesOf(match);
      const card = isDraw
        ? match.deck.find((player) => deckOf(rules, player) === msg.deckId)
        : match.discardPile.pop();
      if (!card) return isDraw ? 'That deck is empty.' : 'The discard pile is empty.';
      if (isDraw) match.deck = match.deck.filter((player) => player !== card);
      seat.drawnCard = card;
      seat.pickedFromDiscardId = isDraw ? null : card.player_id;
      log(match, isDraw ? `${actorName} drew a card.` : `${actorName} took ${card.player_name} from the discard pile.`);
      return null;
    }
    case 'SQUAD_PLACE_DRAWN': {
      if (match.activeSeatIndex !== seatIndex || !seat.drawnCard) return 'Draw a card first.';
      const card = seat.drawnCard;
      const placed = rulesOf(match).place(seat.slots, card, msg.slotKey);
      if (!placed.ok) return placed.reason;
      recordSquadReplacement(seat, placed.displaced);
      seat.slots = placed.nextSlots;
      if (placed.displaced && !placed.displaced.is_legend) match.discardPile.push(placed.displaced);
      seat.drawnCard = null;
      seat.pickedFromDiscardId = null;
      log(match, `${actorName} signed ${card.player_name}.`);
      revealHotPlayer(match, seats, seatIndex);
      evaluateSquadMysteryObjective(match, seat);
      endMysteryTurn(match, seats);
      return null;
    }
    case 'SQUAD_THROW_DRAWN': {
      if (match.activeSeatIndex !== seatIndex || !seat.drawnCard) return 'Draw a card first.';
      if (seat.pickedFromDiscardId) return 'A card from the discard pile must go into your squad.';
      match.discardPile.push(seat.drawnCard);
      log(match, `${actorName} threw ${seat.drawnCard.player_name}.`);
      seat.drawnCard = null;
      endMysteryTurn(match, seats);
      return null;
    }
    default:
      return 'You cannot do that in Mystery.';
  }
}

/** The one thing everyone waits for in the middle of a Hot Rush, Power Flip, or a Snatch. */
function handleBusy(
  match: InternalSquadMatch,
  seats: Seats,
  seatIndex: number,
  busySeat: number,
  msg: SquadClientMessage
): string | null {
  if (busySeat !== seatIndex) return `Wait for ${nameOf(seats, busySeat)} to choose.`;
  const seat = match.seatStates[seatIndex];
  const pfCard = seat.powerFlipCard;
  if (pfCard) {
    if (msg.type === 'SQUAD_POWER_FLIP_RETURN') {
      returnPowerFlipCard(match, seat);
      return null;
    }
    if (msg.type !== 'SQUAD_POWER_FLIP_PLACE') return 'Place or return your Power Flip card first.';
    const placed = rulesOf(match).place(seat.slots, pfCard, msg.slotKey);
    if (!placed.ok) return placed.reason;
    recordSquadReplacement(seat, placed.displaced);
    seat.slots = placed.nextSlots;
    seat.powerFlipCard = null;
    seat.powerFlipPowerId = null;
    if (placed.displaced && !placed.displaced.is_legend) match.discardPile.push(placed.displaced);
    log(match, `${nameOf(seats, seatIndex)} signed ${pfCard.player_name} via Power Flip!`);
    evaluateSquadMysteryObjective(match, seat);
    return null;
  }
  const card = seat.hotRushCard;
  if (!card) {
    if (match.pendingSnatch?.phase === 'PICK_TARGET') {
      if (msg.type !== 'SQUAD_SNATCH_PICK_TARGET' || msg.attemptId !== match.pendingSnatch.attemptId) {
        return 'Choose which Hot Teammate to snatch first.';
      }
      return pickSnatchTarget(match, seats, msg.targetSlotKey);
    }
    if (msg.type !== 'SQUAD_SNATCH_SWAP' || msg.attemptId !== match.pendingSnatch?.attemptId) {
      return 'Choose who leaves in the Snatch first.';
    }
    return finishSnatch(match, seats, msg.slotKey);
  }
  if (msg.type === 'SQUAD_HOT_RUSH_RETURN') {
    returnHotRushCard(match, seat);
    return null;
  }
  if (msg.type !== 'SQUAD_HOT_RUSH_PLACE') return 'Place or return your Hot Rush card first.';
  const placed = rulesOf(match).place(seat.slots, card, msg.slotKey);
  if (!placed.ok) return placed.reason;
  recordSquadReplacement(seat, placed.displaced);
  seat.slots = placed.nextSlots;
  seat.hotRushCard = null;
  if (placed.displaced && !placed.displaced.is_legend) match.discardPile.push(placed.displaced);
  log(match, `${nameOf(seats, seatIndex)} signed ${card.player_name} in a Hot Rush.`);
  evaluateSquadMysteryObjective(match, seat);
  return null;
}

// ---------------- Auction ----------------

const priceOf = (auction: AuctionData, player: SquadPlayer) => auction.prices[player.rarity];

const directPurchasePriceOf = (auction: AuctionData, player: SquadPlayer) =>
  player.is_legend ? null : (auction.directPurchasePrices[player.rarity] ?? null);

const playersForSale = (match: InternalSquadMatch, auction: AuctionData) => [...match.deck, ...auction.discardMarket];

const cheapestPrice = (match: InternalSquadMatch, auction: AuctionData) =>
  Math.min(...playersForSale(match, auction).map((player) => priceOf(auction, player)));

const bidClock = () => (SQUAD_CLOCKS_ON ? Date.now() + AUCTION_RULES.bidTurnSeconds * 1000 : null);

/** Ends an auction that has at most one manager left. */
function endIfAlone(match: InternalSquadMatch, seats: Seats): boolean {
  const left = seats.filter((s) => !match.seatStates[s.seatIndex].isOut);
  if (left.length > 1) return false;
  if (left.length === 1) {
    endSquadMatch(match, seats, left[0].seatIndex, `${left[0].displayName} wins as the last manager standing!`);
  } else {
    endSquadMatch(match, seats, null, 'Every manager is out of coins. The best squad wins.');
  }
  return true;
}

/** Whether power cards that are ready now could still win the match for a manager without coins. */
function canPowersSave(match: InternalSquadMatch, seatIndex: number): boolean {
  const seat = match.seatStates[seatIndex];
  const rules = rulesOf(match);
  const score = getSquadScore(match, seatIndex);
  const ready = rules.powers(seat.slots, seat.activatedPowerIds).filter((status) => status.canActivate);
  const readyPowers = rules.powerCards.filter((power) => ready.some((status) => status.id === power.id));
  const trades = readyPowers.filter((power) => power.category === 'TRADE').length;
  const readyPoints = readyPowers.reduce((sum, power) => sum + power.bonusPoints, 0);
  return (
    (score.hotRequirementMet && (trades > 0 || score.totalScore + readyPoints >= SQUAD_TARGET_SCORE)) ||
    // Every Legend is a teammate too
    (trades > 0 && score.hotTeammateCount + trades >= SQUAD_TEAMMATES_REQUIRED)
  );
}

/** A squad is locked once its manager says so, has no coins for another player, or has left the match. */
function isSquadLocked(match: InternalSquadMatch, seats: Seats, seatIndex: number): boolean {
  const seat = match.seatStates[seatIndex];
  if (seat.squadLocked || seat.coins < AUCTION_RULES.minBidIncrement) return true;
  const { BRONZE, SILVER, GOLD, ELITE } = match.auction!.prices;
  return seat.coins < Math.min(BRONZE, SILVER, GOLD, ELITE) || hasLeft(seats, seatIndex);
}

function hasLeft(seats: Seats, seatIndex: number): boolean {
  const meta = seats.find((s) => s.seatIndex === seatIndex);
  if (!meta || meta.isBot || meta.connected !== false) return false;
  return Date.now() - (meta.disconnectedAt ?? Date.now()) >= SQUAD_ABSENT_MANAGER_SEC * 1000;
}

/** The places a player can take, the one whose player is worth least first. */
function getPlacesFor(match: InternalSquadMatch, seat: SquadSeatState, player: SquadPlayer): string[] {
  const rules = rulesOf(match);
  const worth = (slotId: string) => {
    const current = seat.slots[slotId];
    return current ? current.base_points + (isHotTeammate(current, match.hotPlayer) ? 8 : 0) : -1;
  };
  return rules.slotIds
    .filter((slotId) => rules.place(seat.slots, player, slotId).ok)
    .sort((a, b) => worth(a) - worth(b));
}

/** Puts a bought player in a squad. The player who makes room can be sold again later. */
function signPlayer(match: InternalSquadMatch, seat: SquadSeatState, player: SquadPlayer, slotId: string): string | null {
  const placed = rulesOf(match).place(seat.slots, player, slotId);
  if (!placed.ok) return placed.reason;
  seat.slots = placed.nextSlots;
  if (placed.displaced && !placed.displaced.is_legend) match.deck.push(placed.displaced);
  return null;
}

function canSeatBidLive(
  match: InternalSquadMatch,
  seats: Seats,
  seatIndex: number,
  player: SquadPlayer,
  minBid: number
): boolean {
  const seat = match.seatStates[seatIndex];
  if (!seat || isSquadLocked(match, seats, seatIndex) || seat.coins < minBid) return false;
  return getPlacesFor(match, seat, player).length > 0;
}

/** No coin elimination in live Auction Mode. */
function dropIfBroke(_match: InternalSquadMatch, _seats: Seats, _seatIndex: number, _isTurnStart: boolean) {
  return;
}

const nextBidOn = (lot: SquadLot) =>
  lot.highestBidderSeat === null ? lot.basePrice : lot.currentBid + lot.minIncrement;

/** Gives the next manager their turn to pick a player to bid on, or ends the auction. */
function openNextSquadLot(match: InternalSquadMatch, seats: Seats) {
  const auction = match.auction!;
  const openSeats = seats.filter((s) => !isSquadLocked(match, seats, s.seatIndex));
  const arePeopleDone = openSeats.every((s) => s.isBot);
  if (arePeopleDone) auction.lastLots = (auction.lastLots ?? AUCTION_RULES.lastLots + 1) - 1;
  if (openSeats.length === 0 || (arePeopleDone && auction.lastLots === 0)) {
    auction.activeLot = null;
    endSquadMatch(match, seats, null, 'All squads locked!');
    return;
  }

  // The next manager who can buy someone picks. The first one of the match keeps the first turn.
  const from = seats.findIndex((s) => s.seatIndex === auction.nominatorSeatIndex) + (auction.pickExpiresAt === undefined ? 0 : 1);
  const picker = seats
    .map((_, step) => seats[(from + step) % seats.length])
    .find((s) => openSeats.includes(s) && getPlayersToPick(match, seats, s.seatIndex).length > 0);
  auction.activeLot = null;
  if (!picker) {
    endSquadMatch(match, seats, null, 'Auction market exhausted.');
    return;
  }
  auction.nominatorSeatIndex = picker.seatIndex;
  auction.pickExpiresAt = Date.now() + AUCTION_RULES.pickSeconds * 1000;
  match.activeSeatIndex = picker.seatIndex;
}

/** The players a manager can put up for bidding: they can pay the lowest bid and have a place. */
const getPlayersToPick = (match: InternalSquadMatch, seats: Seats, seatIndex: number) =>
  match.deck.filter((p) => !p.is_legend && canSeatBidLive(match, seats, seatIndex, p, priceOf(match.auction!, p)));

/** The manager did not pick in time, so a random player comes up. */
function openRandomSquadLot(match: InternalSquadMatch, seats: Seats) {
  const openSeats = seats.filter((s) => !isSquadLocked(match, seats, s.seatIndex));
  const auction = match.auction!;
  const player = match.deck.find(
    (p) => !p.is_legend && openSeats.some((s) => canSeatBidLive(match, seats, s.seatIndex, p, priceOf(auction, p)))
  );
  if (player) openSquadLot(match, seats, player, null);
  else openNextSquadLot(match, seats);
}

/** Puts a player up for bidding. The manager who picked them makes the first bid. */
function openSquadLot(match: InternalSquadMatch, seats: Seats, player: SquadPlayer, pickedBySeat: number | null, openingBid = 0) {
  const auction = match.auction!;
  match.deck.splice(match.deck.indexOf(player), 1);
  const basePrice = priceOf(auction, player);
  const now = Date.now();
  const durationSec = AUCTION_RULES.bidTurnSeconds;
  auction.lotCounter += 1;
  auction.activeLot = {
    lotId: `lot-${auction.lotCounter}`,
    source: 'DECK',
    phase: 'BIDDING',
    player,
    basePrice,
    minIncrement: AUCTION_RULES.minBidIncrement,
    currentBid: openingBid,
    highestBidderSeat: pickedBySeat,
    excludedSeatIndex: null,
    eligibleSeatIndices: seats
      .filter((s) => canSeatBidLive(match, seats, s.seatIndex, player, basePrice))
      .map((s) => s.seatIndex),
    passedSeatIndices: [],
    activeBidderSeatIndex: null,
    bidTurnExpiresAt: now + durationSec * 1000,
    bidTurnDurationSec: durationSec,
    bidExtended: false,
    bidExtensionCount: 0,
    winnerSeatIndex: null,
  };
  auction.pickExpiresAt = null;
  log(
    match,
    pickedBySeat === null
      ? `${player.player_name} is up for bidding from ${basePrice}C.`
      : `${nameOf(seats, pickedBySeat)} picked ${player.player_name} and bid ${openingBid}C.`
  );
  if (pickedBySeat !== null) resolveSquadLotIfReady(match, seats);
}

function settleSquadLot(match: InternalSquadMatch, seats: Seats) {
  const auction = match.auction!;
  const lot = auction.activeLot;
  if (!lot || lot.phase !== 'BIDDING') return;

  if (lot.highestBidderSeat === null) {
    log(match, `UNSOLD: ${lot.player.player_name} received no bids — next player up!`);
    auction.activeLot = null;
    openNextSquadLot(match, seats);
    return;
  }

  const winnerSeatIndex = lot.highestBidderSeat;
  const winnerSeat = match.seatStates[winnerSeatIndex];
  const winnerMeta = seats.find((s) => s.seatIndex === winnerSeatIndex);
  const places = getPlacesFor(match, winnerSeat, lot.player);
  winnerSeat.coins = Math.max(0, winnerSeat.coins - lot.currentBid);
  lot.phase = 'ASSIGN_SLOT';
  lot.winnerSeatIndex = winnerSeatIndex;
  lot.activeBidderSeatIndex = null;
  lot.bidTurnExpiresAt = Date.now() + AUCTION_RULES.placeSeconds * 1000;
  match.activeSeatIndex = winnerSeatIndex;

  if (winnerMeta?.isBot || places.length === 1) {
    signPlayer(match, winnerSeat, lot.player, places[0]);
    log(match, `${nameOf(seats, winnerSeatIndex)} won ${lot.player.player_name} for ${lot.currentBid}C.`);
    auction.activeLot = null;
    match.turnNumber += 1;
    openNextSquadLot(match, seats);
    return;
  }
  log(match, `SOLD! ${nameOf(seats, winnerSeatIndex)} won ${lot.player.player_name} for ${lot.currentBid}C and picks who to replace.`);
}

function resolveSquadLotIfReady(match: InternalSquadMatch, seats: Seats) {
  const auction = match.auction!;
  const lot = auction.activeLot;
  if (!lot || lot.phase !== 'BIDDING') return;
  const nextMin = nextBidOn(lot);
  lot.eligibleSeatIndices = seats
    .map((s) => s.seatIndex)
    .filter((sIdx) => sIdx === lot.highestBidderSeat || canSeatBidLive(match, seats, sIdx, lot.player, nextMin));
  for (const sIdx of lot.eligibleSeatIndices) {
    if (sIdx === lot.highestBidderSeat) continue;
    if (!lot.passedSeatIndices.includes(sIdx) && !canSeatBidLive(match, seats, sIdx, lot.player, nextMin)) {
      lot.passedSeatIndices.push(sIdx);
    }
  }
  const contenders = lot.eligibleSeatIndices.filter(
    (sIdx) => sIdx !== lot.highestBidderSeat && !lot.passedSeatIndices.includes(sIdx)
  );
  if (contenders.length === 0) {
    settleSquadLot(match, seats);
  }
}

/** Moves the turn on when the manager who has to pick can't any more, or when everyone has locked. */
function passPickIfNeeded(match: InternalSquadMatch, seats: Seats) {
  const auction = match.auction!;
  if (match.status !== 'PLAYING' || auction.activeLot) return;
  const isEveryoneLocked = seats.every((s) => isSquadLocked(match, seats, s.seatIndex));
  if (isEveryoneLocked || getPlayersToPick(match, seats, auction.nominatorSeatIndex).length === 0) openNextSquadLot(match, seats);
}

function handleAuctionTurn(
  match: InternalSquadMatch,
  seats: Seats,
  seatIndex: number,
  msg: Msg<'SQUAD_PICK_RANDOM' | 'SQUAD_NOMINATE' | 'SQUAD_DIRECT_PURCHASE' | 'SQUAD_PASS'>
): string | null {
  const auction = match.auction!;
  const seat = match.seatStates[seatIndex];
  const actorName = nameOf(seats, seatIndex);

  if (msg.type === 'SQUAD_DIRECT_PURCHASE') {
    if (isSquadLocked(match, seats, seatIndex)) return 'Your squad is locked.';
    if (seat.directPurchaseUsed) return 'You have already used your 1 Direct Purchase for this match.';
    if (auction.activeLot && auction.activeLot.player.player_id === msg.playerId) {
      return 'That player is currently live on the auction block — place a bid instead.';
    }
    const idx = match.deck.findIndex((p) => p.player_id === msg.playerId);
    if (idx < 0) return 'That player is no longer for sale.';
    const player = match.deck[idx];
    if (player.is_legend) return 'Legends are not available for Direct Purchase.';
    const [weakestPlace] = getPlacesFor(match, seat, player);
    if (!weakestPlace) return 'You have no place for this player.';
    const directPrice = directPurchasePriceOf(auction, player);
    if (directPrice === null) return 'This card tier is not available for Direct Purchase.';
    if (seat.coins < directPrice) return `You need ${directPrice} coins for a Direct Purchase of ${player.player_name}.`;

    match.deck.splice(idx, 1);
    seat.coins -= directPrice;
    seat.directPurchaseUsed = true;
    signPlayer(match, seat, player, weakestPlace);
    log(match, `DIRECT BUY! ${actorName} signed ${player.player_name} for ${directPrice}C.`);
    resolveSquadLotIfReady(match, seats);
    passPickIfNeeded(match, seats);
    return null;
  }

  if (msg.type === 'SQUAD_NOMINATE') {
    if (auction.activeLot) return 'Finish the current bidding first.';
    if (auction.nominatorSeatIndex !== seatIndex) return `Wait for ${nameOf(seats, auction.nominatorSeatIndex)} to pick a player.`;
    const player = match.deck.find((p) => p.player_id === msg.playerId);
    if (!player || player.is_legend) return 'That player is no longer for sale.';
    if (isSquadLocked(match, seats, seatIndex)) return 'Your squad is locked.';
    if (getPlacesFor(match, seat, player).length === 0) return 'You have no place for this player.';
    const basePrice = priceOf(auction, player);
    const openingBid = msg.openingBid === undefined ? basePrice : Math.round(Number(msg.openingBid));
    if (!Number.isFinite(openingBid) || openingBid < basePrice) return `The lowest bid is ${basePrice} coins.`;
    if (openingBid > seat.coins) return `You only have ${seat.coins} coins.`;
    openSquadLot(match, seats, player, seatIndex, openingBid);
    return null;
  }

  return 'Pick a player to bid on.';
}

function handleRoulette(
  match: InternalSquadMatch,
  seats: Seats,
  seatIndex: number,
  msg: Msg<'SQUAD_ROULETTE' | 'SQUAD_ROULETTE_SIGN' | 'SQUAD_ROULETTE_SKIP'>
): string | null {
  const auction = match.auction!;
  const seat = match.seatStates[seatIndex];
  const lot = auction.activeLot;

  if (msg.type === 'SQUAD_ROULETTE') {
    if (seat.roulette) return 'Choose one of your Roulette players first.';
    if (seat.rouletteUsed) return 'You have already used your Transfer Roulette in this match.';
    if (lot?.winnerSeatIndex === seatIndex) return 'Place the player you won first.';
    const committed = lot?.highestBidderSeat === seatIndex ? lot.currentBid : 0;
    if (seat.coins - committed < ROULETTE_COST) return `You need ${ROULETTE_COST} free coins for Transfer Roulette.`;
    if (match.deck.length < ROULETTE_OPTIONS) return 'Not enough players are left for Transfer Roulette.';
    const options = shuffle(match.deck).slice(0, ROULETTE_OPTIONS);
    match.deck = match.deck.filter((player) => !options.includes(player));
    seat.coins -= ROULETTE_COST;
    seat.rouletteUsed = true;
    seat.roulette = { sessionId: crypto.randomUUID(), options };
    log(match, `${nameOf(seats, seatIndex)} played Transfer Roulette.`);
    return null;
  }

  if (msg.type === 'SQUAD_ROULETTE_SKIP') {
    if (!seat.roulette || seat.roulette.sessionId !== msg.sessionId) {
      return 'No active Transfer Roulette selection found.';
    }
    match.deck.push(...seat.roulette.options);
    match.deck = shuffle(match.deck);
    seat.roulette = null;
    log(match, `${nameOf(seats, seatIndex)} skipped Transfer Roulette.`);
    afterSquadChange(match, seats, seatIndex);
    return null;
  }

  const chosen = seat.roulette?.options.find((player) => player.player_id === msg.playerId);
  if (!seat.roulette || seat.roulette.sessionId !== msg.sessionId || !chosen) return 'Choose one of your Roulette players.';
  const placed = rulesOf(match).place(seat.slots, chosen, msg.slotKey);
  if (!placed.ok) return placed.reason;
  seat.slots = placed.nextSlots;
  match.deck.push(...seat.roulette.options.filter((player) => player !== chosen));
  if (placed.displaced && !placed.displaced.is_legend) match.deck.push(placed.displaced);
  match.deck = shuffle(match.deck);
  seat.roulette = null;
  auction.idleTurns = 0;
  log(match, `${nameOf(seats, seatIndex)} signed ${chosen.player_name} from Transfer Roulette.`);
  afterSquadChange(match, seats, seatIndex);
  return null;
}

/** Between lots, nothing to drop in redesigned live Auction Mode. */
function afterSquadChange(_match: InternalSquadMatch, _seats: Seats, _seatIndex: number) {
  return;
}

function handleAuction(match: InternalSquadMatch, seats: Seats, seatIndex: number, msg: SquadClientMessage): string | null {
  const auction = match.auction!;
  const seat = match.seatStates[seatIndex];
  const lot = auction.activeLot;
  switch (msg.type) {
    case 'SQUAD_PICK_RANDOM':
    case 'SQUAD_NOMINATE':
    case 'SQUAD_DIRECT_PURCHASE':
      return handleAuctionTurn(match, seats, seatIndex, msg);
    case 'SQUAD_PASS':
      if (!lot || lot.phase !== 'BIDDING') return 'No active auction lot right now.';
      if (lot.highestBidderSeat === seatIndex) return 'You lead the bidding and cannot pass.';
      if (!lot.passedSeatIndices.includes(seatIndex)) {
        lot.passedSeatIndices.push(seatIndex);
        log(match, `${nameOf(seats, seatIndex)} passed on ${lot.player.player_name}.`);
      }
      resolveSquadLotIfReady(match, seats);
      return null;
    case 'SQUAD_LOCK':
      if (seat.squadLocked) return 'Your squad is already locked.';
      if (lot?.phase === 'ASSIGN_SLOT' && lot.winnerSeatIndex === seatIndex) return 'Place your new player first.';
      if (lot?.phase === 'BIDDING' && lot.highestBidderSeat === seatIndex) return 'You lead the bidding. Lock after this player.';
      seat.squadLocked = true;
      log(match, `${nameOf(seats, seatIndex)} locked their squad.`);
      resolveSquadLotIfReady(match, seats);
      passPickIfNeeded(match, seats);
      return null;
    case 'SQUAD_BID': {
      if (!lot || lot.phase !== 'BIDDING') return 'No active auction lot is open for bidding.';
      if (isSquadLocked(match, seats, seatIndex)) return 'Your squad is locked.';
      if (getPlacesFor(match, seat, lot.player).length === 0) return 'You have no place for this player.';
      if (lot.highestBidderSeat === seatIndex) return 'You already hold the highest bid.';
      const amount = Math.round(Number(msg.amount));
      const minimum = nextBidOn(lot);
      if (!Number.isFinite(amount) || amount < minimum) return `The lowest bid is ${minimum} coins.`;
      if (amount > seat.coins) return `You only have ${seat.coins} coins.`;
      lot.passedSeatIndices = lot.passedSeatIndices.filter((i) => i !== seatIndex);
      const now = Date.now();
      lot.currentBid = amount;
      lot.highestBidderSeat = seatIndex;
      let extended = false;
      if (lot.bidTurnExpiresAt !== null && lot.bidTurnExpiresAt - now <= AUCTION_BID_EXTENSION_SECONDS * 1000) {
        lot.bidTurnExpiresAt = now + AUCTION_BID_EXTENSION_SECONDS * 1000;
        lot.bidTurnDurationSec = AUCTION_BID_EXTENSION_SECONDS;
        lot.bidExtended = true;
        lot.bidExtensionCount = (lot.bidExtensionCount ?? 0) + 1;
        extended = true;
      }
      log(
        match,
        `${nameOf(seats, seatIndex)} bid ${amount}C for ${lot.player.player_name}${extended ? ` (+${AUCTION_BID_EXTENSION_SECONDS}s ext!)` : '!'}`
      );
      resolveSquadLotIfReady(match, seats);
      return null;
    }
    case 'SQUAD_ASSIGN_LOT': {
      if (!lot || lot.phase !== 'ASSIGN_SLOT' || lot.winnerSeatIndex !== seatIndex) {
        return 'You have no player to place.';
      }
      const problem = signPlayer(match, seat, lot.player, msg.slotKey);
      if (problem) return problem;
      log(match, `${nameOf(seats, seatIndex)} signed ${lot.player.player_name}.`);
      auction.activeLot = null;
      match.turnNumber += 1;
      openNextSquadLot(match, seats);
      return null;
    }
    default:
      return 'You cannot do that in Auction.';
  }
}

// ---------------- Power cards ----------------

/** In live Auction Mode, competition-specific power cards can be used anytime (even after squad locks). */
function powerCardProblem(match: InternalSquadMatch, seatIndex: number, isTrade: boolean): string | null {
  if (match.mode === 'AUCTION') return null;
  if (match.activeSeatIndex !== seatIndex) return 'Use power cards on your turn.';
  return isTrade && match.seatStates[seatIndex].drawnCard ? 'Place or throw your card first.' : null;
}

function usePower(
  match: InternalSquadMatch,
  seats: Seats,
  seatIndex: number,
  msg: Msg<'SQUAD_USE_POWER' | 'SQUAD_TRADE_LEGEND'>
): string | null {
  const seat = match.seatStates[seatIndex];
  const rules = rulesOf(match);
  const isTrade = msg.type === 'SQUAD_TRADE_LEGEND';
  const power = rules.powerCards.find((p) => p.id === msg.powerId);
  if (!power || (power.category === 'TRADE') !== isTrade) return 'Unknown power card.';
  if ((seat.flippedPowerIds ?? []).includes(power.id)) {
    return `${power.name} was permanently converted via Power Flip.`;
  }
  if (!isTrade) {
    const status = rules
      .powers(seat.slots, seat.activatedPowerIds, seat.flippedPowerIds ?? [])
      .find((s) => s.id === power.id);
    return status?.state === 'ACTIVATED' ? null : 'Bonus power cards activate automatically when met.';
  }
  const problem = powerCardProblem(match, seatIndex, isTrade);
  if (problem) return problem;
  if (seat.activatedPowerIds.includes(power.id)) return null;
  const status = rules
    .powers(seat.slots, seat.activatedPowerIds, seat.flippedPowerIds ?? [])
    .find((s) => s.id === power.id);
  if (!status?.canActivate) return `${power.name} is not ready yet (${status?.progressLabel ?? 'locked'}).`;

  const actorName = nameOf(seats, seatIndex);
  if (msg.type === 'SQUAD_TRADE_LEGEND') {
    const legend = getAvailableLegends(match).find((l) => l.player_id === msg.legendId);
    if (!legend) return 'That Legend is no longer available.';
    const placed = rules.place(seat.slots, legend, msg.slotKey);
    if (!placed.ok) return placed.reason;
    if (match.mode === 'MYSTERY') recordSquadReplacement(seat, placed.displaced);
    seat.slots = placed.nextSlots;
    // In Auction a traded player leaves the match for good
    if (placed.displaced && !placed.displaced.is_legend) {
      if (match.mode === 'MYSTERY') match.discardPile.push(placed.displaced);
      if (match.mode === 'TRIVIA') match.deck.push(placed.displaced);
    }
    if (match.auction) match.auction.idleTurns = 0;
    log(match, `${actorName} used ${power.name} to sign ${legend.player_name}!`);
  } else {
    log(match, `${actorName} used ${power.name}: ${power.rewardLabel}.`);
  }
  seat.activatedPowerIds.push(power.id);

  if (match.mode === 'MYSTERY') {
    const isRevealed = revealHotPlayer(match, seats, seatIndex);
    evaluateSquadMysteryObjective(match, seat);
    if (isRevealed) endMysteryTurn(match, seats);
  }
  if (match.mode === 'AUCTION') afterSquadChange(match, seats, seatIndex);
  return null;
}

// ---------------- Every mode ----------------

const isSquadMessage = (msg: ClientWsMessage): msg is SquadClientMessage => msg.type.startsWith('SQUAD_');

export function handleSquadAction(
  match: InternalSquadMatch,
  seats: Seats,
  seatIndex: number,
  msg: ClientWsMessage
): string | null {
  if (match.status !== 'PLAYING') return 'The match is over.';
  const seat = match.seatStates[seatIndex];
  if (!seat || !isSquadMessage(msg)) return 'You cannot do that now.';
  if (seat.isOut) return 'You are out of this match.';

  const busySeat = getBusySeat(match);
  if (busySeat !== null) return handleBusy(match, seats, seatIndex, busySeat, msg);

  if (msg.type === 'SQUAD_SWAP_SLOTS') {
    const swapped = rulesOf(match).swap(seat.slots, msg.fromSlot, msg.toSlot);
    if (!swapped.ok) return swapped.reason;
    seat.slots = swapped.nextSlots;
    return null;
  }
  if (msg.type === 'SQUAD_USE_POWER' || msg.type === 'SQUAD_TRADE_LEGEND') return usePower(match, seats, seatIndex, msg);
  if (msg.type === 'SQUAD_CALL_FINISH') {
    if (match.mode === 'AUCTION') {
      return 'Final Whistle is disabled in Auction Mode — the match ends when all squads lock.';
    }
    const score = getSquadScore(match, seatIndex);
    if (!score.canFinishMatch) {
      if (match.mode === 'MYSTERY') {
        const obj = evaluateSquadMysteryObjective(match, seat);
        return obj.revealed
          ? `Complete your Final Objective (${obj.name}: ${obj.requirement}) before calling Final Whistle.`
          : 'Reveal your Hot Player and collect 3 Hot Teammates to unlock your Final Objective.';
      }
      return `You need ${SQUAD_TARGET_SCORE} points and ${SQUAD_TEAMMATES_REQUIRED} Hot Player teammates to finish.`;
    }
    endSquadMatch(match, seats, seatIndex, `${nameOf(seats, seatIndex)} won the match!`);
    return null;
  }
  if (match.mode === 'MYSTERY') return handleMystery(match, seats, seatIndex, msg);
  if (match.mode === 'AUCTION') return handleAuction(match, seats, seatIndex, msg);
  return 'You cannot do that in Trivia.';
}

/** The manager the match is waiting for. */
export function getWaitingSeat(match: InternalSquadMatch): number {
  return getBusySeat(match) ?? match.activeSeatIndex;
}

/** When the running clock ends, or null when there is none. */
export function getSquadExpiresAt(match: InternalSquadMatch): number | null {
  if (match.pendingSnatch) return match.pendingSnatch.expiresAt;
  return match.auction?.activeLot?.bidTurnExpiresAt ?? match.auction?.pickExpiresAt ?? null;
}

/** Plays the least a manager can do, when their clock ends or they have left the match. It never spends coins. */
export function skipSquadManager(match: InternalSquadMatch, seats: Seats) {
  if (match.status !== 'PLAYING') return;
  const seatIndex = getWaitingSeat(match);
  const seat = match.seatStates[seatIndex];
  if (match.pendingSnatch) {
    if (match.pendingSnatch.phase === 'PICK_TARGET') {
      const targetSlot = match.pendingSnatch.targetSlotIds?.[0];
      if (targetSlot) {
        pickSnatchTarget(match, seats, targetSlot);
        const afterPick = match.pendingSnatch as PendingSnatch | null;
        if (afterPick && afterPick.phase === 'CHOOSE_SWAP') {
          finishSnatch(match, seats, afterPick.giveSlotIds[0]);
        }
      } else {
        match.pendingSnatch = null;
      }
    } else {
      finishSnatch(match, seats, match.pendingSnatch.giveSlotIds[0]);
    }
  } else if (seat.powerFlipCard) {
    returnPowerFlipCard(match, seat);
  } else if (seat.hotRushCard) {
    returnHotRushCard(match, seat);
  } else if (match.mode === 'MYSTERY') {
    if (seat.drawnCard) match.discardPile.push(seat.drawnCard);
    seat.drawnCard = null;
    seat.pickedFromDiscardId = null;
    log(match, `${nameOf(seats, seatIndex)} missed their turn.`);
    endMysteryTurn(match, seats);
  } else if (match.auction?.activeLot?.phase === 'ASSIGN_SLOT') {
    const [slotKey] = getPlacesFor(match, seat, match.auction.activeLot.player);
    handleSquadAction(match, seats, seatIndex, { type: 'SQUAD_ASSIGN_LOT', slotKey });
  } else if (match.auction?.activeLot?.phase === 'BIDDING') {
    settleSquadLot(match, seats);
  } else if (match.auction) {
    openRandomSquadLot(match, seats);
  }
}

// ---------------- Bots ----------------

/** How good a squad is for a bot: its points, and the teammates it still needs. It doesn't plan for power cards. */
function squadValue(match: InternalSquadMatch, seatIndex: number, slots: SquadSlots): number {
  const { hotPlayerRevealed } = match.seatStates[seatIndex];
  const score = scoreSquad(rulesOf(match), slots, [], hotPlayerRevealed ? match.hotPlayer : null);
  return (
    score.totalScore * VALUE_PER_POINT +
    Math.min(score.hotTeammateCount, SQUAD_TEAMMATES_REQUIRED) * VALUE_OF_NEEDED_TEAMMATE
  );
}

/** Where a player helps a squad most, and by how much. It can be less than nothing. */
export function findBestPlace(
  match: InternalSquadMatch,
  seatIndex: number,
  player: SquadPlayer
): { slotId: string; gain: number } | null {
  const { slots } = match.seatStates[seatIndex];
  const now = squadValue(match, seatIndex, slots);
  let best: { slotId: string; gain: number } | null = null;
  for (const slotId of rulesOf(match).slotIds) {
    const placed = rulesOf(match).place(slots, player, slotId);
    if (!placed.ok) continue;
    const gain = squadValue(match, seatIndex, placed.nextSlots) - now;
    if (!best || gain > best.gain) best = { slotId, gain };
  }
  return best;
}

/** The player who helps a squad most, among some that could join it. */
export function findBestSigning(match: InternalSquadMatch, seatIndex: number, players: readonly SquadPlayer[]) {
  let best: { player: SquadPlayer; slotId: string; gain: number } | null = null;
  for (const player of players) {
    const place = findBestPlace(match, seatIndex, player);
    if (place && place.gain > (best?.gain ?? 0)) best = { player, ...place };
  }
  return best;
}

export function useReadyPowers(match: InternalSquadMatch, seatIndex: number, act: (msg: SquadClientMessage) => string | null) {
  const seat = match.seatStates[seatIndex];
  const rules = rulesOf(match);
  for (const power of rules.powerCards) {
    if (match.status !== 'PLAYING' || (match.mode !== 'AUCTION' && match.activeSeatIndex !== seatIndex)) return;
    if (power.category !== 'TRADE') continue;
    if (!rules.powers(seat.slots, seat.activatedPowerIds).some((s) => s.id === power.id && s.canActivate)) continue;
    const best = findBestSigning(match, seatIndex, getAvailableLegends(match));
    if (best) act({ type: 'SQUAD_TRADE_LEGEND', powerId: power.id, slotKey: best.slotId, legendId: best.player.player_id });
  }
}

export function executeSquadBotStep(match: InternalSquadMatch, seats: Seats, seatIndex: number) {
  const seat = match.seatStates[seatIndex];
  if (match.status !== 'PLAYING' || !seat) return;
  // Everyone bids at once in an auction, so a bot does not wait for a turn there
  if (match.mode !== 'AUCTION' && getWaitingSeat(match) !== seatIndex) return;
  const act = (msg: SquadClientMessage) => handleSquadAction(match, seats, seatIndex, msg);
  if (match.mode === 'MYSTERY') playBotMystery(match, seats, seatIndex, act);
  else playBotAuction(match, seats, seatIndex, act);
}

function playBotMystery(
  match: InternalSquadMatch,
  seats: Seats,
  seatIndex: number,
  act: (msg: SquadClientMessage) => string | null
) {
  const seat = match.seatStates[seatIndex];
  if (match.pendingSnatch) {
    if (match.pendingSnatch.phase === 'PICK_TARGET') {
      const ids = match.pendingSnatch.targetSlotIds ?? [];
      if (ids.length > 0) {
        act({ type: 'SQUAD_SNATCH_PICK_TARGET', attemptId: match.pendingSnatch.attemptId, targetSlotKey: pickOne(ids) });
      }
      return;
    }
    act({ type: 'SQUAD_SNATCH_SWAP', attemptId: match.pendingSnatch.attemptId, slotKey: match.pendingSnatch.giveSlotIds[0] });
    return;
  }
  if (seat.powerFlipCard) {
    const best = findBestPlace(match, seatIndex, seat.powerFlipCard);
    act(best && best.gain > 0 ? { type: 'SQUAD_POWER_FLIP_PLACE', slotKey: best.slotId } : { type: 'SQUAD_POWER_FLIP_RETURN' });
    return;
  }
  if (seat.hotRushCard) {
    const best = findBestPlace(match, seatIndex, seat.hotRushCard);
    act(best && best.gain > 0 ? { type: 'SQUAD_HOT_RUSH_PLACE', slotKey: best.slotId } : { type: 'SQUAD_HOT_RUSH_RETURN' });
    return;
  }

  if (getSquadScore(match, seatIndex).canFinishMatch) {
    act({ type: 'SQUAD_CALL_FINISH' });
    return;
  }

  if (!seat.drawnCard) {
    useReadyPowers(match, seatIndex, act);
    if (match.status !== 'PLAYING' || match.activeSeatIndex !== seatIndex) return;
    if (getSquadScore(match, seatIndex).canFinishMatch) {
      act({ type: 'SQUAD_CALL_FINISH' });
      return;
    }
    // Bot optionally shields one of its Hot Teammates once revealed
    if (seat.hotPlayerRevealed && !seat.shieldUsed && Math.random() < 0.5) {
      const hotSlots = Object.entries(seat.slots).filter(
        ([, p]) => p !== null && !p.is_legend && isHotTeammate(p, match.hotPlayer)
      );
      if (hotSlots.length > 0) {
        act({ type: 'SQUAD_SHIELD_SET', slotKey: pickOne(hotSlots)[0] });
      }
    }
    const needsTeammates = seat.hotPlayerRevealed && !getSquadScore(match, seatIndex).hotRequirementMet;
    if (
      needsTeammates &&
      !seat.powerFlipUsed &&
      match.turnNumber >= HOT_RUSH_BOT_FROM_TURN &&
      Math.random() < 0.3
    ) {
      const eligible = getEligibleSquadPowerFlipIds(match, seat);
      const rules = rulesOf(match);
      const curBonus = activeBonusCount(match, seat);
      const safeChoices = eligible.filter((id) => {
        const def = rules.powerCards.find((p) => p.id === id);
        if (!def) return false;
        if (def.category === 'BONUS' && seat.mysteryFinalObjectiveId === 'POWER_PLAY' && curBonus <= 2) {
          return false;
        }
        return true;
      });
      const pickFlip =
        safeChoices.find((id) => rules.powerCards.find((p) => p.id === id)?.category === 'TRADE') ??
        safeChoices[0];
      if (pickFlip && act({ type: 'SQUAD_POWER_FLIP', powerId: pickFlip }) === null) {
        return;
      }
    }
    if (
      needsTeammates &&
      !seat.hotRushUsed &&
      match.turnNumber >= HOT_RUSH_BOT_FROM_TURN &&
      Math.random() < HOT_RUSH_BOT_CHANCE &&
      act({ type: 'SQUAD_HOT_RUSH' }) === null
    ) {
      return;
    }
    if (needsTeammates && !seat.snatchUsed && Math.random() < SNATCH_BOT_CHANCE) {
      const rivals = seats
        .filter((s) => s.seatIndex !== seatIndex)
        .map((s) => ({ seatIndex: s.seatIndex, teammates: getSquadScore(match, s.seatIndex).hotTeammateCount }))
        .sort((a, b) => b.teammates - a.teammates);
      act({ type: 'SQUAD_SNATCH', targetSeatIndex: rivals[0].seatIndex });
      return;
    }
    const top = match.discardPile[match.discardPile.length - 1];
    const topPlace = top ? findBestPlace(match, seatIndex, top) : null;
    if (topPlace && topPlace.gain >= 2 * VALUE_PER_POINT) {
      act({ type: 'SQUAD_TAKE_DISCARD' });
    } else {
      const rules = rulesOf(match);
      act({ type: 'SQUAD_DRAW', deckId: deckOf(rules, pickOne(match.deck)) });
    }
  }
  if (!seat.drawnCard) return;
  const best = findBestPlace(match, seatIndex, seat.drawnCard);
  if (best && (best.gain > 0 || seat.pickedFromDiscardId)) act({ type: 'SQUAD_PLACE_DRAWN', slotKey: best.slotId });
  else act({ type: 'SQUAD_THROW_DRAWN' });
}

/** The most a bot pays for a player: more for those who help it more, and never all its coins for a small step. */
function botLimit(match: InternalSquadMatch, seatIndex: number, player: SquadPlayer): number {
  const auction = match.auction!;
  const gain = findBestPlace(match, seatIndex, player)?.gain ?? 0;
  if (gain <= 0) return 0;
  const helps = Math.min(1, gain / VALUE_OF_NEEDED_TEAMMATE);
  return Math.min(match.seatStates[seatIndex].coins, priceOf(auction, player) * (1 + helps) + helps * 100);
}

export function getSquadAuctionBotTurn(
  match: InternalSquadMatch,
  seats: Seats
): { seatIndex: number; delayMs: number } | null {
  if (match.mode !== 'AUCTION' || !match.auction) return null;
  const lot = match.auction.activeLot;
  if (!lot) {
    const picker = match.auction.nominatorSeatIndex;
    return seats.some((s) => s.isBot && s.seatIndex === picker) ? { seatIndex: picker, delayMs: AUCTION_RULES.botPickMs } : null;
  }
  if (lot.phase === 'ASSIGN_SLOT' && lot.winnerSeatIndex !== null) {
    const isBot = seats.some((s) => s.isBot && s.seatIndex === lot.winnerSeatIndex);
    return isBot ? { seatIndex: lot.winnerSeatIndex, delayMs: 300 } : null;
  }
  if (lot.phase !== 'BIDDING') return null;
  const minBid = nextBidOn(lot);
  const candidates = seats.filter(
    (s) =>
      s.isBot &&
      s.seatIndex !== lot.highestBidderSeat &&
      !lot.passedSeatIndices.includes(s.seatIndex) &&
      canSeatBidLive(match, seats, s.seatIndex, lot.player, minBid)
  );
  if (candidates.length === 0) return null;
  const pick = pickOne(candidates);
  const remainingMs = Math.max(0, (lot.bidTurnExpiresAt ?? Date.now()) - Date.now());
  const delayMs =
    remainingMs < 3500
      ? Math.max(250, Math.min(remainingMs - 200, 750))
      : 750 + Math.floor(Math.random() * 900);
  return { seatIndex: pick.seatIndex, delayMs };
}

function playBotAuction(match: InternalSquadMatch, seats: Seats, seatIndex: number, act: (msg: SquadClientMessage) => string | null) {
  const auction = match.auction!;
  const lot = auction.activeLot;
  const seat = match.seatStates[seatIndex];
  if (!lot) {
    if (auction.nominatorSeatIndex !== seatIndex) return;
    const needsTeammates = getSquadScore(match, seatIndex).hotTeammateCount < AUCTION_RULES.minHotTeammates;
    const best = pickPlayerToBid(getPlayersToPick(match, seats, seatIndex), (player) => {
      const current = seat.slots[getPlacesFor(match, seat, player)[0]];
      return {
        gain: player.base_points - (current?.base_points ?? 0),
        price: priceOf(auction, player),
        isNeeded: needsTeammates && isHotTeammate(player, match.hotPlayer) && !(current && isHotTeammate(current, match.hotPlayer)),
      };
    });
    act(best ? { type: 'SQUAD_NOMINATE', playerId: best.player_id } : { type: 'SQUAD_LOCK' });
    return;
  }

  if (lot.phase === 'ASSIGN_SLOT') {
    act({ type: 'SQUAD_ASSIGN_LOT', slotKey: getPlacesFor(match, seat, lot.player)[0] });
    return;
  }

  useReadyPowers(match, seatIndex, act);
  if (match.status !== 'PLAYING' || !auction.activeLot || auction.activeLot.phase !== 'BIDDING') return;
  if (isSquadLocked(match, seats, seatIndex) || auction.activeLot.highestBidderSeat === seatIndex) return;

  const minBid = nextBidOn(auction.activeLot);
  if (!canSeatBidLive(match, seats, seatIndex, auction.activeLot.player, minBid)) {
    act({ type: 'SQUAD_PASS' });
    return;
  }

  const maxSpend = seat.coins;
  /** How many points better a player is than the one who would make room */
  const gainOf = (player: SquadPlayer) => {
    const [slotId] = getPlacesFor(match, seat, player);
    return slotId ? player.base_points - (seat.slots[slotId]?.base_points ?? 0) : -Infinity;
  };
  const tmCount = getSquadScore(match, seatIndex).hotTeammateCount;
  const isHotTm = isHotTeammate(auction.activeLot.player, match.hotPlayer);
  const needsTm = tmCount < AUCTION_RULES.minHotTeammates;

  // Opportunistic 1 direct purchase for a Hot teammate we still need
  if (!seat.directPurchaseUsed && needsTm && Math.random() < 0.25) {
    const dpTarget = match.deck.find(
      (p) =>
        !p.is_legend &&
        p.player_id !== auction.activeLot!.player.player_id &&
        isHotTeammate(p, match.hotPlayer) &&
        gainOf(p) >= 0 &&
        (directPurchasePriceOf(auction, p) ?? Infinity) <= maxSpend
    );
    if (dpTarget) {
      act({ type: 'SQUAD_DIRECT_PURCHASE', playerId: dpTarget.player_id });
      if (match.status !== 'PLAYING' || !auction.activeLot || auction.activeLot.phase !== 'BIDDING') return;
    }
  }

  const gain = gainOf(auction.activeLot.player);
  if (gain <= 0 && !(isHotTm && needsTm)) {
    act({ type: 'SQUAD_PASS' });
    return;
  }
  const value =
    priceOf(auction, auction.activeLot.player) * 1.15 + Math.max(0, gain) * 22 + (isHotTm ? (needsTm ? 260 : 80) : 0);
  const ceiling = Math.min(maxSpend, Math.round(value));

  if (minBid <= ceiling && Math.random() < (isHotTm && needsTm ? 0.92 : 0.78)) {
    const bump =
      minBid + auction.activeLot.minIncrement <= ceiling && Math.random() < 0.2
        ? auction.activeLot.minIncrement
        : 0;
    act({ type: 'SQUAD_BID', amount: minBid + bump });
    return;
  }

  act({ type: 'SQUAD_PASS' });
}

// ---------------- What each manager sees ----------------

/** Changes when the full auction list has to be sent again. */
export const getSquadMarketVersion = (match: InternalSquadMatch): number => match.startedAt;

const byRating = (a: SquadPlayer, b: SquadPlayer) =>
  b.overall - a.overall || a.player_name.localeCompare(b.player_name);

export function buildSquadSnapshot(
  match: InternalSquadMatch,
  seats: Seats,
  viewerSeatIndex: number,
  includeMarket = true
): SquadMatch {
  const rules = rulesOf(match);
  const viewer = match.seatStates[viewerSeatIndex];
  const isEnded = match.status === 'ENDED';
  const { auction, pendingSnatch, latestSnatchResult } = match;
  const list = (player: SquadPlayer): SquadListing => ({ player, minPrice: priceOf(auction!, player) });
  const inDeck = new Set(match.deck.map((player) => player.player_id));
  const busySeatIndex = getBusySeat(match);
  const bonusCount = activeBonusCount(match, viewer);
  const canSnatch = viewer.hotPlayerRevealed && !viewer.snatchUsed && bonusCount >= SNATCH_REQUIRED_BONUS_POWERS;
  // Only the two managers of a Snatch see which cards changed hands
  const wasInSnatch =
    latestSnatchResult?.initiatorSeatIndex === viewerSeatIndex || latestSnatchResult?.targetSeatIndex === viewerSeatIndex;

  return {
    kind: match.kind,
    league: rules.name,
    mode: match.mode,
    targetScore: SQUAD_TARGET_SCORE,
    requiredHotTeammates: SQUAD_TEAMMATES_REQUIRED,
    serverNow: Date.now(),
    turnNumber: match.turnNumber,
    activeSeatIndex: match.activeSeatIndex,
    status: match.status,
    finishReason: match.finishReason,
    winnerSeatIndex: match.winnerSeatIndex,
    mySeatIndex: viewerSeatIndex,
    mySlots: viewer.slots,
    myHotPlayer: viewer.hotPlayerRevealed || isEnded ? match.hotPlayer : null,
    myHotPlayerRevealed: viewer.hotPlayerRevealed || isEnded,
    myPowerStatuses: rules.powers(viewer.slots, viewer.activatedPowerIds, viewer.flippedPowerIds ?? []),
    myScore: getSquadScore(match, viewerSeatIndex),
    availableLegends: getAvailableLegends(match),
    seatSummaries: (() => {
      const summaries = seats.map(({ seatIndex, displayName }) => {
        const score = getSquadScore(match, seatIndex);
        const { coins, isOut } = match.seatStates[seatIndex];
        return {
          seatIndex,
          displayName,
          totalScore: score.totalScore,
          hotTeammateCount: score.hotTeammateCount,
          cardCount: score.filledCount,
          coins: auction ? coins : undefined,
          isOut,
          squadLocked: auction ? isSquadLocked(match, seats, seatIndex) : undefined,
        };
      });
      if (match.mode === 'AUCTION' && isEnded) {
        const sorted = summaries
          .map((sum) => ({
            sum,
            finalScore: sum.totalScore,
            hotTeammates: sum.hotTeammateCount,
            remainingCoins: sum.coins ?? 0,
          }))
          .sort((a, b) => compareAuctionRankings(a, b));
        const ranks = assignAuctionRanks(sorted);
        sorted.forEach((entry, i) => {
          (entry.sum as { rank?: number }).rank = ranks[i];
        });
      }
      return summaries;
    })(),
    mysteryState:
      match.mode === 'MYSTERY'
        ? {
            deckCounts: Object.fromEntries(
              rules.decks.map(({ id }) => [id, match.deck.filter((player) => deckOf(rules, player) === id).length])
            ),
            drawnCard: viewer.drawnCard,
            pickedFromDiscardId: viewer.pickedFromDiscardId,
            topDiscard: match.discardPile[match.discardPile.length - 1] ?? null,
            goldPlusCount: goldPlusCount(viewer.slots),
            busySeatIndex,
            hotRush: {
              used: viewer.hotRushUsed,
              canTrigger:
                viewer.hotPlayerRevealed &&
                !viewer.hotRushUsed &&
                busySeatIndex === null &&
                getHotRushPool(match).length > 0,
              card: viewer.hotRushCard,
            },
            snatch: {
              requiredBonusPowers: SNATCH_REQUIRED_BONUS_POWERS,
              activeBonusPowerCount: bonusCount,
              canActivate: canSnatch && busySeatIndex === null,
              buttonState: viewer.snatchUsed ? 'USED' : viewer.hotPlayerRevealed ? 'READY' : 'LOCKED',
              pending:
                pendingSnatch?.initiatorSeatIndex === viewerSeatIndex
                  ? pendingSnatch.phase === 'PICK_TARGET'
                    ? {
                        attemptId: pendingSnatch.attemptId,
                        targetSeatIndex: pendingSnatch.targetSeatIndex,
                        targetName: nameOf(seats, pendingSnatch.targetSeatIndex),
                        phase: 'PICK_TARGET',
                        targetCandidates: (pendingSnatch.targetSlotIds ?? [])
                          .map((k) => {
                            const p = match.seatStates[pendingSnatch.targetSeatIndex]?.slots[k];
                            return p ? { slotKey: k, player: p } : null;
                          })
                          .filter((x): x is { slotKey: string; player: SquadPlayer } => x !== null),
                        snatchedPlayer: null,
                        compatibleGiveSlotIds: [],
                        expiresAt: pendingSnatch.expiresAt,
                      }
                    : {
                        attemptId: pendingSnatch.attemptId,
                        targetSeatIndex: pendingSnatch.targetSeatIndex,
                        targetName: nameOf(seats, pendingSnatch.targetSeatIndex),
                        phase: 'CHOOSE_SWAP',
                        snatchedPlayer: pendingSnatch.snatchedPlayer,
                        compatibleGiveSlotIds: pendingSnatch.giveSlotIds,
                        expiresAt: pendingSnatch.expiresAt,
                      }
                  : null,
              latestResult:
                latestSnatchResult && !wasInSnatch
                  ? { ...latestSnatchResult, snatchedPlayer: undefined, givenPlayer: undefined }
                  : latestSnatchResult,
            },
            shield: getMySquadShield(match, viewer),
            powerFlip: (() => {
              const eligiblePowerIds = getEligibleSquadPowerFlipIds(match, viewer);
              const used = Boolean(viewer.powerFlipUsed);
              const hasPool =
                getHotRushPool(match).filter((player) => rules.findSlots(viewer.slots, player).length > 0)
                  .length > 0;
              return {
                used,
                canTrigger:
                  match.status === 'PLAYING' &&
                  viewer.hotPlayerRevealed &&
                  !used &&
                  busySeatIndex === null &&
                  eligiblePowerIds.length > 0 &&
                  hasPool,
                eligiblePowerIds,
                flippedPowerIds: [...(viewer.flippedPowerIds ?? [])],
                powerId: viewer.powerFlipPowerId ?? null,
                card: viewer.powerFlipCard ?? null,
              };
            })(),
            finalObjective: (() => {
              const rawObj = evaluateSquadMysteryObjective(match, viewer);
              if (rawObj.revealed || isEnded) return rawObj;
              return {
                id: rawObj.id,
                name: 'Hidden Objective',
                requirement: 'Collect 3 Hot Teammates to reveal your Final Objective',
                difficulty: rawObj.difficulty,
                revealed: false,
                current: 0,
                target: 1,
                passed: false,
              };
            })(),
          }
        : null,
    auctionState: auction
      ? {
          myCoins: viewer.coins,
          activeLot: auction.activeLot,
          nominatorSeatIndex: auction.nominatorSeatIndex,
          pickExpiresAt: auction.activeLot ? null : auction.pickExpiresAt,
          marketVersion: getSquadMarketVersion(match),
          marketUnchanged: !includeMarket,
          // Best first, so the list never gives away who the next random player is
          marketListings: includeMarket ? [...match.activeCatalog].sort(byRating).map(list) : [],
          marketTakenIds: match.activeCatalog.map((player) => player.player_id).filter((id) => !inDeck.has(id)),
          discardMarket: auction.discardMarket.map(list),
          deckCount: match.deck.length,
          rouletteUsed: viewer.rouletteUsed,
          rouletteCost: ROULETTE_COST,
          rouletteOptions: viewer.roulette?.options ?? null,
          rouletteSessionId: viewer.roulette?.sessionId ?? null,
          directPurchaseUsed: viewer.directPurchaseUsed,
          directPurchasePrices: auction.directPurchasePrices,
          lockedSeats: seats
            .filter((s) => isSquadLocked(match, seats, s.seatIndex))
            .map((s) => s.seatIndex),
        }
      : null,
    triviaState: null,
    revealedSquads: isEnded
      ? seats.map(({ seatIndex, displayName }) => ({
          seatIndex,
          displayName,
          slots: match.seatStates[seatIndex].slots,
          score: getSquadScore(match, seatIndex),
          isOut: match.seatStates[seatIndex].isOut,
        }))
      : null,
    logs: match.logs,
  };
}
