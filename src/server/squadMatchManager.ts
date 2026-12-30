import crypto from 'node:crypto';
import { AUCTION_RULES, MODE_SCORING_RULES } from '../config/rulesConfig.ts';
import {
  assignAuctionRanks,
  compareAuctionRankings,
  normalizeAuctionNominations,
} from '../config/auctionConfig.ts';
import {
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
 * everyone and three teammates. What differs between the sports is in SQUAD_RULES.
 */

export const ROULETTE_COST = 200;
const ROULETTE_OPTIONS = 3;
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
  isLocked: boolean;
  rouletteUsed: boolean;
  roulette: { sessionId: string; options: SquadPlayer[] } | null;
  directPurchaseUsed: boolean;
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
  /** Whose regular turn comes next, however many discarded players are sold before it */
  nextNominatorSeatIndex: number;
  activeLot: SquadLot | null;
  /** Players just let go: the other managers can bid on them before the next turn */
  discardQueue: { player: SquadPlayer; seatIndex: number }[];
  discardMarket: SquadPlayer[];
  nominationsLimit: number;
  nominationsUsedBySeat: Record<number, number>;
  /** Turns ended in a row without a lot or a new player */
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
    const totalScore = raw.totalScore + missingPenalty;
    return {
      ...raw,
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
  nominationsPerParticipant?: number;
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
    const startingPlayerIds = Object.values(dealt.slots)
      .filter((p): p is SquadPlayer => p !== null)
      .map((p) => p.player_id);
    seatStates[seatIndex] = {
      slots: dealt.slots,
      activatedPowerIds: [],
      hotPlayerRevealed:
        mode !== 'MYSTERY' || goldPlusCount(dealt.slots) >= MODE_SCORING_RULES.MYSTERY.goldPlusToReveal,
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
      isLocked: false,
      rouletteUsed: false,
      roulette: null,
      directPurchaseUsed: false,
    };
  }

  const deck = shuffle(activePlayers.filter((p) => !taken.has(p.player_id)));
  const firstSeat = seats[0]?.seatIndex ?? 0;
  return {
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
            nominationsLimit: normalizeAuctionNominations(params.nominationsPerParticipant),
            nominationsUsedBySeat: {},
          }
        : null,
    seatStates,
    logs: [
      mode === 'MYSTERY'
        ? 'Step 1: Randomized squad dealt! Step 2: Reach 5 Gold+ to reveal the Hot Player.'
        : `The match starts. Reach ${SQUAD_TARGET_SCORE} points with ${SQUAD_TEAMMATES_REQUIRED} Hot Player teammates.`,
    ],
  };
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
    if (!match.seatStates[seatIndex].isLocked) return seatIndex;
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

/** Whether a manager without coins can still trade for a Legend. */
function canStillTrade(match: InternalSquadMatch, seatIndex: number): boolean {
  const seat = match.seatStates[seatIndex];
  const rules = rulesOf(match);
  const ready = rules.powers(seat.slots, seat.activatedPowerIds).filter((status) => status.canActivate);
  return rules.powerCards.some((power) => power.category === 'TRADE' && ready.some((status) => status.id === power.id));
}

/** Locks the squad of a manager who can't buy anyone, once they have no trade left to use. */
function lockIfBroke(match: InternalSquadMatch, seats: Seats, seatIndex: number) {
  const seat = match.seatStates[seatIndex];
  if (seat.isLocked || seat.roulette || seat.coins >= cheapestPrice(match, match.auction!)) return;
  if (canStillTrade(match, seatIndex)) return;
  seat.isLocked = true;
  log(match, `${nameOf(seats, seatIndex)} has no coins for another player. Their squad is locked.`);
}

/** A locked squad is final. Its manager gets no more turns, and the match ends once every squad is locked. */
function lockSquad(match: InternalSquadMatch, seats: Seats, seatIndex: number): string | null {
  const auction = match.auction!;
  const lot = auction.activeLot;
  const seat = match.seatStates[seatIndex];
  if (seat.roulette) return 'Choose one of your Roulette players first.';
  if (lot?.winnerSeatIndex === seatIndex) return 'Place your new player first.';
  if (lot?.highestBidderSeat === seatIndex) return 'You lead the bidding. Lock after this player.';
  seat.isLocked = true;
  log(match, `${nameOf(seats, seatIndex)} locked their squad.`);
  if (lot) {
    lot.eligibleSeatIndices = lot.eligibleSeatIndices.filter((s) => s !== seatIndex);
    if (lot.activeBidderSeatIndex === seatIndex) continueBidding(match, seats, seatIndex);
  } else {
    continueAuction(match, seats);
  }
  return null;
}

function openLot(
  match: InternalSquadMatch,
  seats: Seats,
  lot: Pick<SquadLot, 'player' | 'source' | 'excludedSeatIndex'> & { opener?: { seatIndex: number; amount: number } }
) {
  const auction = match.auction!;
  auction.lotCounter += 1;
  auction.activeLot = {
    lotId: `lot-${auction.lotCounter}`,
    source: lot.source,
    phase: 'BIDDING',
    player: lot.player,
    basePrice: priceOf(auction, lot.player),
    minIncrement: AUCTION_RULES.minBidIncrement,
    currentBid: lot.opener?.amount ?? 0,
    highestBidderSeat: lot.opener?.seatIndex ?? null,
    excludedSeatIndex: lot.excludedSeatIndex,
    eligibleSeatIndices: seats
      .map((s) => s.seatIndex)
      .filter((s) => s !== lot.excludedSeatIndex && !match.seatStates[s].isLocked),
    passedSeatIndices: [],
    activeBidderSeatIndex: null,
    bidTurnExpiresAt: null,
    winnerSeatIndex: null,
  };
}

const nextBidOn = (lot: SquadLot) =>
  lot.highestBidderSeat === null ? lot.basePrice : lot.currentBid + lot.minIncrement;

/** Moves the bidding to the next manager after a seat, or closes the lot. */
function continueBidding(match: InternalSquadMatch, seats: Seats, afterSeat: number) {
  const auction = match.auction!;
  const lot = auction.activeLot!;
  const nextBid = nextBidOn(lot);
  for (const seatIndex of lot.eligibleSeatIndices) {
    const canBid = match.seatStates[seatIndex].coins >= nextBid;
    if (!canBid && seatIndex !== lot.highestBidderSeat && !lot.passedSeatIndices.includes(seatIndex)) {
      lot.passedSeatIndices.push(seatIndex);
    }
  }
  const bidders = lot.eligibleSeatIndices
    .filter((s) => s !== lot.highestBidderSeat && !lot.passedSeatIndices.includes(s))
    .sort((a, b) => a - b);

  if (bidders.length > 0) {
    lot.activeBidderSeatIndex = bidders.find((s) => s > afterSeat) ?? bidders[0];
    lot.bidTurnExpiresAt = bidClock();
    match.activeSeatIndex = lot.activeBidderSeatIndex;
    return;
  }
  lot.activeBidderSeatIndex = null;
  lot.bidTurnExpiresAt = null;
  if (lot.highestBidderSeat === null) {
    if (lot.source === 'DISCARD') auction.discardMarket.unshift(lot.player);
    log(match, `Nobody bought ${lot.player.player_name}.`);
    continueAuction(match, seats);
    return;
  }
  lot.phase = 'ASSIGN_SLOT';
  lot.winnerSeatIndex = lot.highestBidderSeat;
  match.activeSeatIndex = lot.highestBidderSeat;
  match.seatStates[lot.highestBidderSeat].coins -= lot.currentBid;
  log(match, `${nameOf(seats, lot.highestBidderSeat)} won ${lot.player.player_name} for ${lot.currentBid} coins.`);
}

/** After a lot or a turn: first the players just let go are sold, then the next manager's turn starts. */
function continueAuction(match: InternalSquadMatch, seats: Seats) {
  const auction = match.auction!;
  auction.activeLot = null;
  while (auction.discardQueue.length > 0) {
    const { player, seatIndex } = auction.discardQueue.shift()!;
    const canSell = seats.some(
      (s) =>
        s.seatIndex !== seatIndex &&
        !match.seatStates[s.seatIndex].isLocked &&
        match.seatStates[s.seatIndex].coins >= priceOf(auction, player)
    );
    if (canSell) {
      openLot(match, seats, { player, source: 'DISCARD', excludedSeatIndex: seatIndex });
      continueBidding(match, seats, seatIndex);
      return;
    }
    auction.discardMarket.unshift(player);
  }

  let turnSeat = auction.nextNominatorSeatIndex;
  for (;;) {
    lockIfBroke(match, seats, turnSeat);
    if (!match.seatStates[turnSeat].isLocked) break;
    if (seats.every((s) => match.seatStates[s.seatIndex].isLocked)) {
      endSquadMatch(match, seats, null, 'All squads locked');
      return;
    }
    turnSeat = nextSeat(match, seats, turnSeat);
  }
  auction.nominatorSeatIndex = turnSeat;
  auction.nextNominatorSeatIndex = turnSeat;
  match.activeSeatIndex = turnSeat;
  match.turnNumber += 1;
}

function handleAuctionTurn(
  match: InternalSquadMatch,
  seats: Seats,
  seatIndex: number,
  msg: Msg<'SQUAD_PICK_RANDOM' | 'SQUAD_NOMINATE' | 'SQUAD_DIRECT_PURCHASE' | 'SQUAD_PASS'>
): string | null {
  const auction = match.auction!;
  if (auction.activeLot) return 'Finish the current auction first.';
  if (auction.nominatorSeatIndex !== seatIndex) return 'Wait for your turn.';
  const actorName = nameOf(seats, seatIndex);
  const nextNominator = nextSeat(match, seats, seatIndex);

  if (msg.type === 'SQUAD_PASS') {
    log(match, `${actorName} ended their turn.`);
    auction.nextNominatorSeatIndex = nextNominator;
    continueAuction(match, seats);
    return null;
  }

  if (msg.type === 'SQUAD_PICK_RANDOM') {
    const nominationsUsed = auction.nominationsUsedBySeat[seatIndex] ?? 0;
    if (nominationsUsed >= auction.nominationsLimit) {
      return `You have used all ${auction.nominationsLimit} nominations for this match.`;
    }
    const richest = Math.max(
      ...Object.values(match.seatStates).map((seat) => (seat.isLocked ? 0 : seat.coins))
    );
    // Players nobody can afford leave the match
    let player = match.deck.shift();
    while (player && priceOf(auction, player) > richest) player = match.deck.shift();
    if (!player) return 'No players are left in the deck. Pick one from the discards.';
    auction.nominationsUsedBySeat[seatIndex] = nominationsUsed + 1;
    log(match, `${actorName} put ${player.player_name} up for auction.`);
    auction.nextNominatorSeatIndex = nextNominator;
    openLot(match, seats, { player, source: 'DECK', excludedSeatIndex: null });
    // The manager who drew the player bids first
    continueBidding(match, seats, seatIndex - 1);
    return null;
  }

  if (msg.type === 'SQUAD_DIRECT_PURCHASE') {
    const seat = match.seatStates[seatIndex];
    if (seat.directPurchaseUsed) return 'You have already used your 1 Direct Purchase for this match.';
    const player = playersForSale(match, auction).find((p) => p.player_id === msg.playerId);
    if (!player) return 'That player is no longer for sale.';
    if (player.is_legend) return 'Legends are not available for Direct Purchase.';
    const directPrice = directPurchasePriceOf(auction, player);
    if (directPrice === null) return 'This card tier is not available for Direct Purchase.';
    if (seat.coins < directPrice) return `You need ${directPrice} coins for a Direct Purchase of ${player.player_name}.`;
    const source = match.deck.includes(player) ? 'DECK' : 'DISCARD';
    match.deck = match.deck.filter((p) => p !== player);
    auction.discardMarket = auction.discardMarket.filter((p) => p !== player);
    seat.coins -= directPrice;
    seat.directPurchaseUsed = true;
    auction.nextNominatorSeatIndex = nextNominator;
    openLot(match, seats, { player, source, excludedSeatIndex: null, opener: { seatIndex, amount: directPrice } });
    const lot = auction.activeLot!;
    lot.basePrice = directPrice;
    lot.phase = 'ASSIGN_SLOT';
    lot.winnerSeatIndex = seatIndex;
    lot.eligibleSeatIndices = [seatIndex];
    lot.activeBidderSeatIndex = null;
    lot.bidTurnExpiresAt = null;
    match.activeSeatIndex = seatIndex;
    log(match, `${actorName} bought ${player.player_name} directly for ${directPrice} coins.`);
    return null;
  }

  const nominationsUsed = auction.nominationsUsedBySeat[seatIndex] ?? 0;
  if (nominationsUsed >= auction.nominationsLimit) {
    return `You have used all ${auction.nominationsLimit} nominations for this match.`;
  }
  const player = playersForSale(match, auction).find((p) => p.player_id === msg.playerId);
  if (!player) return 'That player is no longer for sale.';
  const minimum = priceOf(auction, player);
  const amount = msg.openingBid === undefined ? minimum : Math.round(Number(msg.openingBid));
  if (!Number.isFinite(amount) || amount < minimum) return `The lowest bid is ${minimum} coins.`;
  if (amount > match.seatStates[seatIndex].coins) return 'You do not have enough coins for that bid.';
  const source = match.deck.includes(player) ? 'DECK' : 'DISCARD';
  match.deck = match.deck.filter((p) => p !== player);
  auction.discardMarket = auction.discardMarket.filter((p) => p !== player);
  auction.nominationsUsedBySeat[seatIndex] = nominationsUsed + 1;
  log(match, `${actorName} opened the bidding for ${player.player_name} at ${amount} coins.`);
  auction.nextNominatorSeatIndex = nextNominator;
  openLot(match, seats, { player, source, excludedSeatIndex: null, opener: { seatIndex, amount } });
  continueBidding(match, seats, seatIndex);
  return null;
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
    // They may no longer have the coins for the bidding they are in
    if (lot?.activeBidderSeatIndex === seatIndex && seat.coins < nextBidOn(lot)) continueBidding(match, seats, seatIndex);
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
  log(match, `${nameOf(seats, seatIndex)} signed ${chosen.player_name} from Transfer Roulette.`);
  afterSquadChange(match, seats, seatIndex);
  return null;
}

/** Between lots, a manager without coins may now be done, and it may have been their turn. */
function afterSquadChange(match: InternalSquadMatch, seats: Seats, seatIndex: number) {
  if (match.auction!.activeLot) return;
  lockIfBroke(match, seats, seatIndex);
  if (match.seatStates[seatIndex].isLocked) continueAuction(match, seats);
}

function handleAuction(match: InternalSquadMatch, seats: Seats, seatIndex: number, msg: SquadClientMessage): string | null {
  const auction = match.auction!;
  const seat = match.seatStates[seatIndex];
  const lot = auction.activeLot;
  switch (msg.type) {
    case 'SQUAD_ROULETTE':
    case 'SQUAD_ROULETTE_SIGN':
    case 'SQUAD_ROULETTE_SKIP':
      return handleRoulette(match, seats, seatIndex, msg);
    case 'SQUAD_PICK_RANDOM':
    case 'SQUAD_NOMINATE':
    case 'SQUAD_DIRECT_PURCHASE':
      return handleAuctionTurn(match, seats, seatIndex, msg);
    case 'SQUAD_LOCK':
      return lockSquad(match, seats, seatIndex);
    case 'SQUAD_PASS':
      if (!lot) return handleAuctionTurn(match, seats, seatIndex, msg);
      if (lot.activeBidderSeatIndex !== seatIndex) return 'Wait for your turn to bid.';
      lot.passedSeatIndices.push(seatIndex);
      continueBidding(match, seats, seatIndex);
      return null;
    case 'SQUAD_BID': {
      if (!lot || lot.activeBidderSeatIndex !== seatIndex) return 'Wait for your turn to bid.';
      const amount = Math.round(Number(msg.amount));
      const minimum = nextBidOn(lot);
      if (!Number.isFinite(amount) || amount < minimum) return `The lowest bid is ${minimum} coins.`;
      if (amount > seat.coins) return `You only have ${seat.coins} coins.`;
      lot.currentBid = amount;
      lot.highestBidderSeat = seatIndex;
      continueBidding(match, seats, seatIndex);
      return null;
    }
    case 'SQUAD_ASSIGN_LOT': {
      if (!lot || lot.winnerSeatIndex !== seatIndex) return 'You have no player to place.';
      const placed = rulesOf(match).place(seat.slots, lot.player, msg.slotKey);
      if (!placed.ok) return placed.reason;
      seat.slots = placed.nextSlots;
      auction.activeLot = null;
      if (placed.displaced && !placed.displaced.is_legend) {
        auction.discardQueue.push({ player: placed.displaced, seatIndex });
      }
      log(match, `${nameOf(seats, seatIndex)} signed ${lot.player.player_name}.`);
      lockIfBroke(match, seats, seatIndex);
      continueAuction(match, seats);
      return null;
    }
    default:
      return 'You cannot do that in Auction.';
  }
}

// ---------------- Power cards ----------------

/** Whether a manager may use a power card now. Trivia checks its own turns. */
function powerCardProblem(match: InternalSquadMatch, seatIndex: number, isTrade: boolean): string | null {
  if (match.activeSeatIndex !== seatIndex) return 'Use power cards on your turn.';
  if (match.auction && (match.auction.activeLot || match.auction.nominatorSeatIndex !== seatIndex)) {
    return 'Use power cards on your turn, before you pick a player.';
  }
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
  if (seat.isLocked) return 'Your squad is locked.';

  const busySeat = getBusySeat(match);
  if (busySeat !== null) return handleBusy(match, seats, seatIndex, busySeat, msg);

  if (msg.type === 'SQUAD_SWAP_SLOTS') {
    const swapped = rulesOf(match).swap(seat.slots, msg.fromSlot, msg.toSlot);
    if (!swapped.ok) return swapped.reason;
    seat.slots = swapped.nextSlots;
    return null;
  }
  if (msg.type === 'SQUAD_USE_POWER' || msg.type === 'SQUAD_TRADE_LEGEND') return usePower(match, seats, seatIndex, msg);
  if (msg.type === 'SQUAD_CALL_FINISH' && match.mode !== 'AUCTION') {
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
  return match.auction?.activeLot?.bidTurnExpiresAt ?? null;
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
    const best = findBestPlace(match, seatIndex, match.auction.activeLot.player);
    if (best) handleSquadAction(match, seats, seatIndex, { type: 'SQUAD_ASSIGN_LOT', slotKey: best.slotId });
  } else if (match.auction) {
    // A running clock only costs someone who is there their bid
    const isAway = !match.auction.activeLot || match.auction.activeLot.bidTurnExpiresAt === null;
    if (!isAway || lockSquad(match, seats, seatIndex)) handleSquadAction(match, seats, seatIndex, { type: 'SQUAD_PASS' });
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
    if (match.status !== 'PLAYING' || match.activeSeatIndex !== seatIndex) return;
    if (power.category !== 'TRADE') continue;
    if (!rules.powers(seat.slots, seat.activatedPowerIds).some((s) => s.id === power.id && s.canActivate)) continue;
    const best = findBestSigning(match, seatIndex, getAvailableLegends(match));
    if (best) act({ type: 'SQUAD_TRADE_LEGEND', powerId: power.id, slotKey: best.slotId, legendId: best.player.player_id });
  }
}

export function executeSquadBotStep(match: InternalSquadMatch, seats: Seats, seatIndex: number) {
  const seat = match.seatStates[seatIndex];
  if (match.status !== 'PLAYING' || !seat || getWaitingSeat(match) !== seatIndex) return;
  const act = (msg: SquadClientMessage) => handleSquadAction(match, seats, seatIndex, msg);
  if (match.mode === 'MYSTERY') playBotMystery(match, seats, seatIndex, act);
  else playBotAuction(match, seatIndex, act);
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

function playBotAuction(match: InternalSquadMatch, seatIndex: number, act: (msg: SquadClientMessage) => string | null) {
  const auction = match.auction!;
  const lot = auction.activeLot;
  if (lot?.phase === 'ASSIGN_SLOT') {
    const best = findBestPlace(match, seatIndex, lot.player);
    if (best) act({ type: 'SQUAD_ASSIGN_LOT', slotKey: best.slotId });
    return;
  }
  if (lot) {
    const bid = nextBidOn(lot);
    act(bid <= botLimit(match, seatIndex, lot.player) ? { type: 'SQUAD_BID', amount: bid } : { type: 'SQUAD_PASS' });
    return;
  }

  useReadyPowers(match, seatIndex, act);
  if (match.status !== 'PLAYING' || auction.nominatorSeatIndex !== seatIndex) return;
  const nominationsUsed = auction.nominationsUsedBySeat[seatIndex] ?? 0;
  if (nominationsUsed >= auction.nominationsLimit) {
    const otherCanNominate = Object.keys(match.seatStates)
      .map(Number)
      .some(
        (otherSeat) =>
          otherSeat !== seatIndex &&
          !match.seatStates[otherSeat].isLocked &&
          (auction.nominationsUsedBySeat[otherSeat] ?? 0) < auction.nominationsLimit
      );
    act({ type: otherCanNominate ? 'SQUAD_PASS' : 'SQUAD_LOCK' });
    return;
  }
  const score = getSquadScore(match, seatIndex);
  // It looks at the Hot Player's teammates while it needs them, and at some of the others, like a person would
  const { coins } = match.seatStates[seatIndex];
  const affordable = playersForSale(match, auction).filter((player) => priceOf(auction, player) <= coins);
  const teammates = affordable.filter((player) => isHotTeammate(player, match.hotPlayer));
  const best =
    (score.hotRequirementMet ? null : findBestSigning(match, seatIndex, teammates)) ??
    findBestSigning(match, seatIndex, shuffle(affordable).slice(0, BOT_LOOKS_AT));
  act(best ? { type: 'SQUAD_NOMINATE', playerId: best.player.player_id } : { type: 'SQUAD_LOCK' });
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
      const summaries: SquadMatch['seatSummaries'] = seats.map(({ seatIndex, displayName }) => {
        const score = getSquadScore(match, seatIndex);
        const { coins, isLocked } = match.seatStates[seatIndex];
        return {
          seatIndex,
          displayName,
          totalScore: score.totalScore,
          hotTeammateCount: score.hotTeammateCount,
          coins: auction ? coins : undefined,
          isLocked,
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
          entry.sum.rank = ranks[i];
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
          nominationsLimit: auction.nominationsLimit,
          nominationsUsedBySeat: { ...auction.nominationsUsedBySeat },
          myNominationsRemaining: Math.max(
            0,
            auction.nominationsLimit - (auction.nominationsUsedBySeat[viewerSeatIndex] ?? 0)
          ),
        }
      : null,
    triviaState: null,
    revealedSquads: isEnded
      ? seats.map(({ seatIndex, displayName }) => ({
          seatIndex,
          displayName,
          slots: match.seatStates[seatIndex].slots,
          score: getSquadScore(match, seatIndex),
          isLocked: match.seatStates[seatIndex].isLocked,
        }))
      : null,
    logs: match.logs,
  };
}
