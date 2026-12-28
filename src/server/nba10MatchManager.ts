import crypto from 'node:crypto';
import {
  NBA10_AUCTION_CONFIG,
  NBA10_DEFAULT_AUCTION_PRICES,
  NBA10_DESIGNATED_ALL_STAR_SEASON,
  NBA10_HOT_TEAMMATES_REQUIRED,
  NBA10_MODE_NAMES,
  NBA10_MYSTERY_CONFIG,
  NBA10_POWER_CARD_BY_ID,
  NBA10_SLOT_IDS,
  NBA10_TRIVIA_CONFIG,
} from '../data/nba10Config.ts';
import { normalizeAuctionBudget } from '../config/auctionConfig.ts';
import { cloneNba10RosterSnapshot } from '../data/nba10Database.ts';
import {
  buildRandomValidNba10Lineup,
  calculateNba10Score,
  cloneNba10Lineup,
  evaluateNba10PowerCards,
  findReplaceableSlotIds,
  tryReplaceOrInsertInSlot,
  trySwapNba10Slots,
} from '../engine/nba10Engine.ts';
import type {
  Nba10AuctionDiscardListing,
  Nba10AuctionListing,
  Nba10AuctionLot,
  Nba10LineupSlots,
  Nba10MatchMode,
  Nba10MatchRevealedSquad,
  Nba10MatchSnapshot,
  Nba10Player,
  Nba10PowerCardId,
  Nba10Rarity,
  Nba10SeatSummary,
  Nba10SlotId,
} from '../types/nba10.ts';
import type { ClientWsMessage } from '../types/multiplayer.ts';

export interface Nba10SeatMeta {
  seatIndex: number;
  displayName: string;
  isBot: boolean;
  isHost: boolean;
  connected: boolean;
}

export interface InternalNba10SeatState {
  seatIndex: number;
  slots: Nba10LineupSlots;
  hotPlayer: Nba10Player | null;
  hotPlayerRevealed: boolean;
  activatedPowerIds: Nba10PowerCardId[];
  acquiredLegends: Nba10Player[];
  // Mystery
  revealedSlotIds: Nba10SlotId[];
  drawnCard: Nba10Player | null;
  pickedFromDiscardId: string | null;
  shufflesRemaining: number;
  // Auction
  coins: number;
  rouletteUsed: boolean;
  rouletteOptions: Nba10Player[] | null;
  rouletteSessionId: string | null;
}

export interface InternalNba10Match {
  kind: 'nba10';
  mode: Nba10MatchMode;
  designatedAllStarSeason: number;
  targetScore: number;
  requiredHotTeammates: number;
  matchStartedAt: number;
  /** Null in Trivia: only its questions are timed. */
  matchDurationSec: number | null;
  turnStartedAt: number;
  turnDurationSec: number;
  turnNumber: number;
  activeSeatIndex: number;
  status: 'PLAYING' | 'ENDED';
  finishReason: string | null;
  winnerSeatIndex: number | null;
  leaderboardRecorded?: boolean;
  // Frozen snapshot of all NBA players for this match
  activeCatalog: Nba10Player[];
  legendsCatalog: Nba10Player[];
  /** Strictly prevents duplicate players across all competing squads. */
  ownedPlayerIds: string[];
  deck: Nba10Player[];
  discardPile: Nba10Player[];
  // Auction-specific
  auctionStartingCoins: number;
  auctionRarityPrices: Record<Nba10Rarity, number>;
  auctionLotCounter: number;
  auctionNominatorSeatIndex: number;
  /** Turns in a row that ended without a sale. */
  auctionTurnsWithoutSale: number;
  auctionActiveLot: Nba10AuctionLot | null;
  auctionDiscardMarket: Nba10AuctionDiscardListing[];
  seatStates: Record<number, InternalNba10SeatState>;
  logs: string[];
}

const MODE_CONFIGS = {
  MYSTERY: NBA10_MYSTERY_CONFIG,
  AUCTION: NBA10_AUCTION_CONFIG,
  TRIVIA: NBA10_TRIVIA_CONFIG,
} as const;

/** When the match clock runs out, or null in Trivia, which has none. */
export const getNba10MatchEndsAt = (match: InternalNba10Match): number | null =>
  match.matchDurationSec === null ? null : match.matchStartedAt + match.matchDurationSec * 1000;

function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function pushLog(match: InternalNba10Match, message: string) {
  match.logs.unshift(message);
  if (match.logs.length > 40) match.logs.length = 40;
}

function getSeatState(
  match: InternalNba10Match,
  seatIndex: number
): InternalNba10SeatState | null {
  return match.seatStates[seatIndex] ?? null;
}

function getOwnedSet(match: InternalNba10Match): Set<string> {
  return new Set(match.ownedPlayerIds);
}

function addOwned(match: InternalNba10Match, playerId: string) {
  if (!match.ownedPlayerIds.includes(playerId)) {
    match.ownedPlayerIds.push(playerId);
  }
}

function removeOwned(match: InternalNba10Match, playerId: string) {
  match.ownedPlayerIds = match.ownedPlayerIds.filter((id) => id !== playerId);
}

/** Legends nobody has: one dropped into the auction belongs to the market until someone buys it. */
export function getAvailableLegends(match: InternalNba10Match): Nba10Player[] {
  const taken = getOwnedSet(match);
  for (const player of match.deck) taken.add(player.player_id);
  for (const { player } of match.auctionDiscardMarket) taken.add(player.player_id);
  if (match.auctionActiveLot) taken.add(match.auctionActiveLot.player.player_id);
  for (const seat of Object.values(match.seatStates)) {
    for (const player of seat.rouletteOptions ?? []) taken.add(player.player_id);
  }
  return match.legendsCatalog.filter((l) => !taken.has(l.player_id));
}

function resolveRarityPrices(
  overrides?: Partial<Record<string, number>>
): Record<Nba10Rarity, number> {
  const out: Record<Nba10Rarity, number> = { ...NBA10_DEFAULT_AUCTION_PRICES };
  if (!overrides) return out;
  const map: Array<[string, Nba10Rarity]> = [
    ['BRONZE', 'BRONZE'],
    ['SILVER', 'SILVER'],
    ['GOLD', 'GOLD'],
    ['ELITE', 'ELITE'],
    ['bronze', 'BRONZE'],
    ['silver', 'SILVER'],
    ['gold', 'GOLD'],
    ['elite', 'ELITE'],
  ];
  for (const [k, rarity] of map) {
    const val = overrides[k];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      out[rarity] = Math.round(val);
    }
  }
  return out;
}

function buildHiddenPlaceholderPlayer(slotId: Nba10SlotId): Nba10Player {
  const primary =
    slotId === 'PG' || slotId === 'G'
      ? 'PG'
      : slotId === 'SG'
      ? 'SG'
      : slotId === 'SF' || slotId === 'F'
      ? 'SF'
      : slotId === 'PF'
      ? 'PF'
      : slotId === 'C'
      ? 'C'
      : 'SF';
  return {
    player_id: `hidden-${slotId}`,
    player_name: 'Mystery Card',
    sport: 'basketball',
    league: 'NBA',
    primary_position: primary,
    eligible_positions: [primary],
    franchise_id: null,
    franchise_name: null,
    franchise_abbreviation: 'NBA',
    conference: null,
    nationality: '',
    age: 0,
    rarity: 'BRONZE',
    base_points: 1,
    is_active: true,
    is_legend: false,
    all_star_seasons: [],
    avatar_type:
      primary === 'PG'
        ? 'PG_HANDLER'
        : primary === 'SG'
        ? 'SG_SHOOTER'
        : primary === 'SF'
        ? 'SF_WING'
        : primary === 'PF'
        ? 'PF_FORWARD'
        : 'C_INTERIOR',
    overall: 0,
  };
}

function nextSeatIndexInOrder(seats: readonly Nba10SeatMeta[], current: number): number {
  if (seats.length === 0) return 0;
  const sorted = seats.map((s) => s.seatIndex).sort((a, b) => a - b);
  const idx = sorted.indexOf(current);
  if (idx < 0) return sorted[0];
  return sorted[(idx + 1) % sorted.length];
}

function maybeRevealHotPlayer(match: InternalNba10Match, seat: InternalNba10SeatState, actorName: string) {
  if (seat.hotPlayerRevealed || !seat.hotPlayer) return;
  const score = calculateNba10Score(
    seat.slots,
    seat.activatedPowerIds,
    seat.hotPlayer,
    match.targetScore
  );
  if (
    match.mode === 'AUCTION' ||
    seat.revealedSlotIds.length >= 3 ||
    score.hotTeammateCount >= 1
  ) {
    seat.hotPlayerRevealed = true;
    pushLog(
      match,
      `${actorName}'s Hot Player revealed: ${seat.hotPlayer.player_name} (${seat.hotPlayer.franchise_abbreviation}).`
    );
  }
}

export function createNba10Match(params: {
  mode: Nba10MatchMode;
  seats: readonly Nba10SeatMeta[];
  auctionBudget?: number;
  auctionPriceOverrides?: Partial<Record<string, number>>;
}): InternalNba10Match {
  const { activePlayers, legends } = cloneNba10RosterSnapshot();
  const mode = params.mode;
  const now = Date.now();
  const ownedSet = new Set<string>();
  const seatStates: Record<number, InternalNba10SeatState> = {};

  // Count active players per franchise so Hot Players always come from teams with >= 4 players.
  const franchiseCounts = new Map<string, number>();
  for (const p of activePlayers) {
    if (!p.franchise_id) continue;
    franchiseCounts.set(p.franchise_id, (franchiseCounts.get(p.franchise_id) ?? 0) + 1);
  }

  const hotCandidates = shuffleArray(
    activePlayers.filter(
      (p) => p.is_active && p.franchise_id && (franchiseCounts.get(p.franchise_id) ?? 0) >= 4
    )
  );
  const usedHotFranchises = new Set<string>();
  const usedHotPlayerIds = new Set<string>();

  const startingCoins =
    typeof params.auctionBudget === 'number' && Number.isFinite(params.auctionBudget)
      ? normalizeAuctionBudget(params.auctionBudget)
      : NBA10_AUCTION_CONFIG.defaultStartingCoins;

  const rarityPrices = resolveRarityPrices(params.auctionPriceOverrides);

  // Deal starting 10-player valid lineups with zero duplicates across squads.
  for (const meta of params.seats) {
    const built = buildRandomValidNba10Lineup(activePlayers, ownedSet);
    if (!built) {
      throw new Error('Unable to deal valid 10-player NBA lineup from active pool.');
    }
    for (const pid of built.pickedIds) ownedSet.add(pid);

    // Choose unique Hot Player for this seat (never a player already in this squad or another's Hot slot).
    let hotPlayer =
      hotCandidates.find(
        (c) =>
          !ownedSet.has(c.player_id) &&
          !usedHotPlayerIds.has(c.player_id) &&
          c.franchise_id !== null &&
          !usedHotFranchises.has(c.franchise_id)
      ) ??
      hotCandidates.find(
        (c) => !ownedSet.has(c.player_id) && !usedHotPlayerIds.has(c.player_id)
      ) ??
      hotCandidates[0] ??
      null;

    if (hotPlayer) {
      usedHotPlayerIds.add(hotPlayer.player_id);
      if (hotPlayer.franchise_id) usedHotFranchises.add(hotPlayer.franchise_id);
    }

    seatStates[meta.seatIndex] = {
      seatIndex: meta.seatIndex,
      slots: built.slots,
      hotPlayer,
      hotPlayerRevealed: mode !== 'MYSTERY',
      activatedPowerIds: [],
      acquiredLegends: [],
      revealedSlotIds: mode === 'MYSTERY' ? [] : [...NBA10_SLOT_IDS],
      drawnCard: null,
      pickedFromDiscardId: null,
      shufflesRemaining: NBA10_MYSTERY_CONFIG.shufflesPerPlayer,
      coins: startingCoins,
      rouletteUsed: false,
      rouletteOptions: null,
      rouletteSessionId: null,
    };
  }

  // Everyone else is in the deck. In Auction, managers can also pick from it by name.
  const deck = shuffleArray(
    activePlayers.filter((p) => p.is_active && !ownedSet.has(p.player_id))
  );

  const firstSeatIndex = params.seats[0]?.seatIndex ?? 0;
  const config = MODE_CONFIGS[mode];

  const match: InternalNba10Match = {
    kind: 'nba10',
    mode,
    designatedAllStarSeason: NBA10_DESIGNATED_ALL_STAR_SEASON,
    targetScore: config.targetScore,
    requiredHotTeammates: NBA10_HOT_TEAMMATES_REQUIRED,
    matchStartedAt: now,
    matchDurationSec: config.matchDurationSec,
    turnStartedAt: now,
    turnDurationSec: config.turnDurationSec,
    turnNumber: 1,
    activeSeatIndex: firstSeatIndex,
    status: 'PLAYING',
    finishReason: null,
    winnerSeatIndex: null,
    activeCatalog: activePlayers,
    legendsCatalog: legends,
    ownedPlayerIds: Array.from(ownedSet),
    deck,
    discardPile: [],
    auctionStartingCoins: startingCoins,
    auctionRarityPrices: rarityPrices,
    auctionLotCounter: 0,
    auctionNominatorSeatIndex: firstSeatIndex,
    auctionTurnsWithoutSale: 0,
    auctionActiveLot: null,
    auctionDiscardMarket: [],
    seatStates,
    logs: [
      `NBA ${NBA10_MODE_NAMES[mode]} match started! Build a valid 10-slot lineup, hit ${config.targetScore}+ pts & 2 Hot teammates.`,
    ],
  };

  return match;
}

export function endNba10Match(
  match: InternalNba10Match,
  seats: readonly Nba10SeatMeta[],
  winnerSeatIndex: number | null,
  reason: string
) {
  match.status = 'ENDED';
  match.finishReason = reason;
  if (winnerSeatIndex !== null) {
    match.winnerSeatIndex = winnerSeatIndex;
  } else {
    // Rank by valid lineup + Hot met -> total score -> base points
    const ranked = seats
      .map((meta) => {
        const s = match.seatStates[meta.seatIndex];
        const sc = calculateNba10Score(
          s.slots,
          s.activatedPowerIds,
          s.hotPlayer,
          match.targetScore
        );
        return { seatIndex: meta.seatIndex, sc };
      })
      .sort(
        (a, b) =>
          Number(b.sc.canFinishMatch) - Number(a.sc.canFinishMatch) ||
          b.sc.totalScore - a.sc.totalScore ||
          Number(b.sc.isValidLineup) - Number(a.sc.isValidLineup) ||
          b.sc.basePoints - a.sc.basePoints
      );
    match.winnerSeatIndex = ranked[0]?.seatIndex ?? null;
  }
  // Reveal all slots and Hot Players on finish
  for (const meta of seats) {
    const s = match.seatStates[meta.seatIndex];
    if (!s) continue;
    s.hotPlayerRevealed = true;
    s.revealedSlotIds = [...NBA10_SLOT_IDS];
  }
  pushLog(match, reason);
}

function advanceMysteryTurn(match: InternalNba10Match, seats: readonly Nba10SeatMeta[]) {
  match.turnNumber += 1;
  match.activeSeatIndex = nextSeatIndexInOrder(seats, match.activeSeatIndex);
  match.turnStartedAt = Date.now();
}

/** Rounds without a sale before the warning, and before the match ends. The same as in the soccer auction. */
const QUIET_ROUNDS_BEFORE_WARNING = 2;
const QUIET_ROUNDS_BEFORE_END = 3;

function advanceAuctionNominator(match: InternalNba10Match, seats: readonly Nba10SeatMeta[]) {
  match.auctionTurnsWithoutSale = match.auctionActiveLot?.phase === 'ASSIGN_SLOT' ? 0 : match.auctionTurnsWithoutSale + 1;
  match.auctionActiveLot = null;
  match.auctionNominatorSeatIndex = nextSeatIndexInOrder(seats, match.auctionNominatorSeatIndex);
  match.activeSeatIndex = match.auctionNominatorSeatIndex;
  match.turnNumber += 1;
  match.turnStartedAt = Date.now();
  if (match.auctionTurnsWithoutSale >= seats.length * QUIET_ROUNDS_BEFORE_END) {
    endNba10Match(match, seats, null, 'Nobody is buying any more. Final standings locked.');
  } else if (match.auctionTurnsWithoutSale === seats.length * QUIET_ROUNDS_BEFORE_WARNING) {
    pushLog(match, 'Nobody is buying. The match ends if the next round has no sale.');
  }
}

function nextEligibleBidder(
  lot: Nba10AuctionLot,
  fromSeat: number
): number | null {
  const active = lot.eligibleSeatIndices.filter(
    (s) => !lot.passedSeatIndices.includes(s)
  );
  if (active.length === 0) return null;
  if (active.length === 1 && lot.highestBidderSeat === active[0]) return null;
  const sorted = active.slice().sort((a, b) => a - b);
  const after = sorted.find((s) => s > fromSeat);
  return after !== undefined ? after : sorted[0];
}

function resolveAuctionLotBidding(
  match: InternalNba10Match,
  seats: readonly Nba10SeatMeta[]
) {
  const lot = match.auctionActiveLot;
  if (!lot || lot.phase !== 'BIDDING') return;

  if (lot.highestBidderSeat === null) {
    // Unsold — return to deck
    match.deck.push(lot.player);
    pushLog(match, `${lot.player.player_name} went unsold and returned to the draft pool.`);
    advanceAuctionNominator(match, seats);
    return;
  }

  const winnerSeat = match.seatStates[lot.highestBidderSeat];
  const winnerMeta = seats.find((s) => s.seatIndex === lot.highestBidderSeat);
  if (!winnerSeat) {
    match.auctionActiveLot = null;
    return;
  }

  // Verify the winner still has enough coins & a legal slot fit.
  const replaceable = findReplaceableSlotIds(winnerSeat.slots, lot.player);
  if (winnerSeat.coins < lot.currentBid || replaceable.length === 0) {
    match.deck.push(lot.player);
    pushLog(
      match,
      `${winnerMeta?.displayName ?? 'Manager'} could not fit ${lot.player.player_name}; lot returned.`
    );
    advanceAuctionNominator(match, seats);
    return;
  }

  winnerSeat.coins -= lot.currentBid;
  addOwned(match, lot.player.player_id);
  lot.phase = 'ASSIGN_SLOT';
  lot.winnerSeatIndex = winnerSeat.seatIndex;
  lot.activeBidderSeatIndex = winnerSeat.seatIndex;
  match.activeSeatIndex = winnerSeat.seatIndex;
  match.turnStartedAt = Date.now();
  pushLog(
    match,
    `${winnerMeta?.displayName ?? 'Manager'} won ${lot.player.player_name} for ${lot.currentBid} coins! Assign a compatible slot.`
  );
}

function marketPrice(match: InternalNba10Match, player: Nba10Player): number {
  return Math.max(20, match.auctionRarityPrices[player.rarity] || 60);
}

/** Everyone still in the deck, best first, so the list never gives away who the next random player is. */
function listMarket(match: InternalNba10Match): Nba10AuctionListing[] {
  return [...match.deck]
    .sort((a, b) => b.overall - a.overall || a.player_name.localeCompare(b.player_name))
    .map((player) => ({ player, minPrice: marketPrice(match, player) }));
}

/** Changes when the auction list does. The list is large, so it is only sent again after a change. */
export function getNba10MarketVersion(match: InternalNba10Match): number {
  let hash = 2166136261;
  for (const { player_id: id } of match.deck) {
    for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
    hash = Math.imul(hash ^ 124, 16777619);
  }
  return hash >>> 0;
}

function openAuctionLot(
  match: InternalNba10Match,
  seats: readonly Nba10SeatMeta[],
  player: Nba10Player,
  source: 'DECK' | 'MARKET' | 'DISCARD',
  basePrice: number,
  nominatedBySeat: number
) {
  const now = Date.now();
  match.auctionLotCounter += 1;
  const eligible = seats
    .map((s) => s.seatIndex)
    .filter((idx) => {
      const st = match.seatStates[idx];
      if (!st) return false;
      if (st.coins < basePrice) return false;
      return findReplaceableSlotIds(st.slots, player).length > 0;
    });

  const actorMeta = seats.find((s) => s.seatIndex === nominatedBySeat);
  const nominatorEligible = eligible.includes(nominatedBySeat);

  const lot: Nba10AuctionLot = {
    lotId: `nba-lot-${match.auctionLotCounter}-${crypto.randomBytes(2).toString('hex')}`,
    lotNumber: match.auctionLotCounter,
    source,
    phase: 'BIDDING',
    player,
    basePrice,
    minIncrement: NBA10_AUCTION_CONFIG.minBidIncrement,
    currentBid: basePrice,
    highestBidderSeat: nominatorEligible ? nominatedBySeat : null,
    highestBidderName: nominatorEligible ? actorMeta?.displayName ?? 'Manager' : null,
    eligibleSeatIndices: eligible,
    passedSeatIndices: [],
    activeBidderSeatIndex: null,
    bidTurnExpiresAt: now + NBA10_AUCTION_CONFIG.bidTurnDurationSec * 1000,
    bidTurnDurationSec: NBA10_AUCTION_CONFIG.bidTurnDurationSec,
    winnerSeatIndex: null,
    nominatedBySeat,
    bidHistory: nominatorEligible
      ? [
          {
            seatIndex: nominatedBySeat,
            displayName: actorMeta?.displayName ?? 'Manager',
            amount: basePrice,
            timestamp: now,
          },
        ]
      : [],
  };

  match.auctionActiveLot = lot;
  const nextBidder = nextEligibleBidder(lot, nominatedBySeat);
  if (nextBidder === null) {
    resolveAuctionLotBidding(match, seats);
  } else {
    lot.activeBidderSeatIndex = nextBidder;
    match.activeSeatIndex = nextBidder;
    match.turnStartedAt = now;
  }
}

export function handleNba10Action(
  match: InternalNba10Match,
  seats: readonly Nba10SeatMeta[],
  seatIndex: number,
  msg: ClientWsMessage
): string | null {
  if (match.status !== 'PLAYING') return 'Match has already ended.';
  const seat = getSeatState(match, seatIndex);
  if (!seat) return 'Invalid seat.';
  const actorName = seats.find((s) => s.seatIndex === seatIndex)?.displayName ?? 'Manager';

  // Common: check match timer expiration first
  const matchEndsAt = getNba10MatchEndsAt(match);
  if (matchEndsAt !== null && Date.now() >= matchEndsAt) {
    endNba10Match(match, seats, null, 'Time expired! Final standings locked.');
    return null;
  }

  // Common: swap two compatible slots anytime during match
  if (msg.type === 'NBA10_SWAP_SLOTS') {
    const res = trySwapNba10Slots(seat.slots, msg.fromSlot, msg.toSlot);
    if (!res.ok) return res.reason;
    seat.slots = res.nextSlots;
    // Keep reveal flags aligned with swapped cards in Mystery mode
    if (match.mode === 'MYSTERY') {
      const fromRev = seat.revealedSlotIds.includes(msg.fromSlot);
      const toRev = seat.revealedSlotIds.includes(msg.toSlot);
      const nextRev = new Set(seat.revealedSlotIds);
      nextRev.delete(msg.fromSlot);
      nextRev.delete(msg.toSlot);
      if (fromRev) nextRev.add(msg.toSlot);
      if (toRev) nextRev.add(msg.fromSlot);
      seat.revealedSlotIds = Array.from(nextRev);
    }
    return null;
  }

  // Common: manual bonus power card activation (server-validated & idempotent)
  if (msg.type === 'NBA10_ACTIVATE_BONUS_POWER') {
    const def = NBA10_POWER_CARD_BY_ID[msg.powerId];
    if (!def) return 'Unknown NBA power card.';
    if (def.category !== 'BONUS') {
      return `${def.name} requires selecting a Legend replacement.`;
    }
    if (seat.activatedPowerIds.includes(msg.powerId)) {
      return null; // Idempotent against double-clicks / reconnects
    }
    const statuses = evaluateNba10PowerCards(
      seat.slots,
      seat.activatedPowerIds,
      match.designatedAllStarSeason
    );
    const st = statuses.find((x) => x.id === msg.powerId);
    if (!st || !st.canActivate) {
      return `Requirements not yet met for ${def.name} (${st?.progressLabel ?? 'locked'}).`;
    }
    seat.activatedPowerIds.push(msg.powerId);
    pushLog(match, `${actorName} activated ${def.name} (+${def.bonusPoints} pts)!`);
    return null;
  }

  // Common: manual Legend Trade power card (CLUBSIDE / GOLDEN_HOOPS)
  if (msg.type === 'NBA10_EXECUTE_TRADE_POWER') {
    if (msg.powerId !== 'CLUBSIDE' && msg.powerId !== 'GOLDEN_HOOPS') {
      return 'Invalid Legend Trade power card.';
    }
    if (seat.activatedPowerIds.includes(msg.powerId)) {
      return null; // Idempotent
    }
    const statuses = evaluateNba10PowerCards(
      seat.slots,
      seat.activatedPowerIds,
      match.designatedAllStarSeason
    );
    const st = statuses.find((x) => x.id === msg.powerId);
    if (!st || !st.canActivate) {
      return `Requirements not yet met for ${NBA10_POWER_CARD_BY_ID[msg.powerId].name}.`;
    }
    const available = getAvailableLegends(match);
    const legend = available.find((l) => l.player_id === msg.legendId);
    if (!legend) return 'Selected Legend is no longer available.';

    const replaceRes = tryReplaceOrInsertInSlot(seat.slots, legend, msg.slotKey);
    if (!replaceRes.ok) return replaceRes.reason;

    if (replaceRes.displaced) {
      removeOwned(match, replaceRes.displaced.player_id);
      if (replaceRes.displaced.is_active) {
        match.discardPile.push(replaceRes.displaced);
      }
    }
    seat.slots = replaceRes.nextSlots;
    addOwned(match, legend.player_id);
    seat.acquiredLegends.push(legend);
    seat.activatedPowerIds.push(msg.powerId);
    if (match.mode === 'MYSTERY' && !seat.revealedSlotIds.includes(msg.slotKey)) {
      seat.revealedSlotIds.push(msg.slotKey);
    }
    pushLog(
      match,
      `${actorName} used ${NBA10_POWER_CARD_BY_ID[msg.powerId].name} to sign Legend ${legend.player_name}!`
    );
    return null;
  }

  // Common: call match victory when all requirements are satisfied
  if (msg.type === 'NBA10_CALL_FINISH') {
    const score = calculateNba10Score(
      seat.slots,
      seat.activatedPowerIds,
      seat.hotPlayer,
      match.targetScore
    );
    if (!score.isValidLineup) {
      return 'Your 10-slot lineup must be complete and position-valid to finish.';
    }
    if (!score.hotRequirementMet) {
      return `You need at least ${match.requiredHotTeammates} Hot Player teammates (${score.hotTeammateCount}/${match.requiredHotTeammates}).`;
    }
    if (score.totalScore < match.targetScore) {
      return `Reach at least ${match.targetScore} pts to claim victory (currently ${score.totalScore} pts).`;
    }
    endNba10Match(
      match,
      seats,
      seatIndex,
      `${actorName} won NBA ${NBA10_MODE_NAMES[match.mode]} with ${score.totalScore} pts!`
    );
    return null;
  }

  // ---------------- MYSTERY MODE ----------------
  if (match.mode === 'MYSTERY') {
    if (msg.type === 'NBA10_MYSTERY_REVEAL_SLOT') {
      if (!NBA10_SLOT_IDS.includes(msg.slotKey)) return 'Invalid lineup slot.';
      if (!seat.revealedSlotIds.includes(msg.slotKey)) {
        seat.revealedSlotIds.push(msg.slotKey);
        const card = seat.slots[msg.slotKey];
        pushLog(
          match,
          `${actorName} revealed ${msg.slotKey}${card ? ` (${card.rarity})` : ''}.`
        );
        maybeRevealHotPlayer(match, seat, actorName);
      }
      return null;
    }

    if (msg.type === 'NBA10_MYSTERY_SHUFFLE') {
      if (seat.shufflesRemaining <= 0) return 'No shuffles remaining.';
      if (match.activeSeatIndex !== seatIndex || seat.drawnCard) {
        return 'Shuffle is only available at the start of your turn.';
      }
      // Re-deal unrevealed slots from deck while preserving revealed slots and validity.
      const unrevealedIds = NBA10_SLOT_IDS.filter((id) => !seat.revealedSlotIds.includes(id));
      const targets = unrevealedIds.length > 0 ? unrevealedIds : [...NBA10_SLOT_IDS];
      const nextSlots = cloneNba10Lineup(seat.slots);
      let swappedCount = 0;

      for (const slotId of targets) {
        const current = nextSlots[slotId];
        if (!current) continue;
        const candidateIdx = match.deck.findIndex((c) => {
          const check = tryReplaceOrInsertInSlot(nextSlots, c, slotId);
          return check.ok && !check.rearranged;
        });
        if (candidateIdx >= 0) {
          const [incoming] = match.deck.splice(candidateIdx, 1);
          removeOwned(match, current.player_id);
          match.deck.push(current);
          nextSlots[slotId] = incoming;
          addOwned(match, incoming.player_id);
          swappedCount += 1;
        }
      }

      if (swappedCount === 0) return 'No compatible replacements in deck.';
      seat.slots = nextSlots;
      match.deck = shuffleArray(match.deck);
      seat.shufflesRemaining -= 1;
      pushLog(match, `${actorName} shuffled ${swappedCount} lineup cards.`);
      advanceMysteryTurn(match, seats);
      return null;
    }

    if (msg.type === 'NBA10_MYSTERY_DRAW') {
      if (match.activeSeatIndex !== seatIndex) return 'Wait for your turn to draw.';
      if (seat.drawnCard) return 'Place or discard your drawn card first.';
      if (match.deck.length === 0) {
        endNba10Match(match, seats, null, 'Draft deck is empty! Final standings locked.');
        return null;
      }
      const card = match.deck.shift()!;
      seat.drawnCard = card;
      seat.pickedFromDiscardId = null;
      pushLog(match, `${actorName} drew a card from the deck.`);
      return null;
    }

    if (msg.type === 'NBA10_MYSTERY_TAKE_DISCARD') {
      if (match.activeSeatIndex !== seatIndex) return 'Wait for your turn.';
      if (seat.drawnCard) return 'Place or discard your drawn card first.';
      if (match.discardPile.length === 0) return 'Discard pile is empty.';
      const card = match.discardPile.pop()!;
      seat.drawnCard = card;
      seat.pickedFromDiscardId = card.player_id;
      pushLog(match, `${actorName} picked ${card.player_name} from discard.`);
      return null;
    }

    if (msg.type === 'NBA10_MYSTERY_PLACE_DRAWN') {
      if (match.activeSeatIndex !== seatIndex) return 'Not your turn.';
      const incoming = seat.drawnCard;
      if (!incoming) return 'Draw a card first.';
      const res = tryReplaceOrInsertInSlot(seat.slots, incoming, msg.slotKey);
      if (!res.ok) return res.reason;

      if (res.displaced) {
        removeOwned(match, res.displaced.player_id);
        if (res.displaced.is_active) {
          match.discardPile.push(res.displaced);
        }
      }
      seat.slots = res.nextSlots;
      addOwned(match, incoming.player_id);
      if (!seat.revealedSlotIds.includes(msg.slotKey)) {
        seat.revealedSlotIds.push(msg.slotKey);
      }
      seat.drawnCard = null;
      seat.pickedFromDiscardId = null;
      pushLog(
        match,
        `${actorName} placed ${incoming.player_name} at ${msg.slotKey}${
          res.rearranged ? ' (auto-adjusted)' : ''
        }.`
      );
      maybeRevealHotPlayer(match, seat, actorName);
      advanceMysteryTurn(match, seats);
      return null;
    }

    if (msg.type === 'NBA10_MYSTERY_DISCARD_DRAWN') {
      if (match.activeSeatIndex !== seatIndex) return 'Not your turn.';
      if (!seat.drawnCard) return 'No drawn card to discard.';
      if (seat.pickedFromDiscardId === seat.drawnCard.player_id) {
        return 'Cards picked from discard must be placed into a compatible slot.';
      }
      const dropped = seat.drawnCard;
      match.discardPile.push(dropped);
      seat.drawnCard = null;
      seat.pickedFromDiscardId = null;
      pushLog(match, `${actorName} discarded ${dropped.player_name}.`);
      advanceMysteryTurn(match, seats);
      return null;
    }

    return 'Unsupported action for NBA Mystery Mode.';
  }

  // ---------------- AUCTION MODE ----------------
  if (match.mode === 'AUCTION') {
    if (msg.type === 'NBA10_AUCTION_ROULETTE_ACTIVATE') {
      if (seat.rouletteUsed) return 'Transfer Roulette already used.';
      if (seat.rouletteSessionId) return 'Pick one of your roulette options first.';
      if (seat.coins < NBA10_AUCTION_CONFIG.rouletteCost) {
        return `Need ${NBA10_AUCTION_CONFIG.rouletteCost} coins for Transfer Roulette.`;
      }
      if (match.deck.length < NBA10_AUCTION_CONFIG.rouletteOptionCount) {
        return 'Not enough cards left in draft deck for Roulette.';
      }
      seat.coins -= NBA10_AUCTION_CONFIG.rouletteCost;
      // The offered cards leave the deck, so nobody else can win one before this manager picks
      const options = shuffleArray(match.deck).slice(0, NBA10_AUCTION_CONFIG.rouletteOptionCount);
      match.deck = match.deck.filter((c) => !options.includes(c));
      seat.rouletteOptions = options;
      seat.rouletteSessionId = `roul-${crypto.randomBytes(4).toString('hex')}`;
      pushLog(match, `${actorName} spun Transfer Roulette (-${NBA10_AUCTION_CONFIG.rouletteCost} coins).`);
      return null;
    }

    if (msg.type === 'NBA10_AUCTION_ROULETTE_CONFIRM') {
      if (!seat.rouletteSessionId || seat.rouletteSessionId !== msg.sessionId) {
        return 'Roulette session expired.';
      }
      const chosen = seat.rouletteOptions?.find((o) => o.player_id === msg.playerId);
      if (!chosen) return 'Player not in your Roulette options.';
      const res = tryReplaceOrInsertInSlot(seat.slots, chosen, msg.slotKey);
      if (!res.ok) return res.reason;

      match.deck.push(...seat.rouletteOptions!.filter((c) => c !== chosen));
      if (res.displaced) {
        removeOwned(match, res.displaced.player_id);
        match.auctionDiscardMarket.unshift({
          player: res.displaced,
          minPrice: Math.max(20, match.auctionRarityPrices[res.displaced.rarity] || 50),
          discardedBySeat: seatIndex,
          discardedAt: Date.now(),
        });
      }
      seat.slots = res.nextSlots;
      addOwned(match, chosen.player_id);
      seat.rouletteUsed = true;
      seat.rouletteOptions = null;
      seat.rouletteSessionId = null;
      pushLog(match, `${actorName} signed ${chosen.player_name} from Transfer Roulette!`);
      return null;
    }

    if (msg.type === 'NBA10_AUCTION_PICK_DECK') {
      if (match.auctionActiveLot) return 'An auction lot is already active.';
      if (match.auctionNominatorSeatIndex !== seatIndex) {
        return 'Wait for your nomination turn.';
      }
      if (match.deck.length === 0) {
        endNba10Match(match, seats, null, 'Auction pool exhausted! Final standings locked.');
        return null;
      }
      const player = match.deck.shift()!;
      openAuctionLot(match, seats, player, 'DECK', marketPrice(match, player), seatIndex);
      pushLog(match, `${actorName} drew ${player.player_name} (${player.rarity}) to the auction block!`);
      return null;
    }

    if (msg.type === 'NBA10_AUCTION_NOMINATE') {
      if (match.auctionActiveLot) return 'An auction lot is already active.';
      if (match.auctionNominatorSeatIndex !== seatIndex) {
        return 'Wait for your nomination turn.';
      }
      const deckIdx = match.deck.findIndex((p) => p.player_id === msg.playerId);
      if (deckIdx >= 0) {
        const [player] = match.deck.splice(deckIdx, 1);
        const minOpen = marketPrice(match, player);
        const openBid =
          typeof msg.openingBid === 'number' && msg.openingBid >= minOpen
            ? Math.min(seat.coins, Math.round(msg.openingBid))
            : minOpen;
        openAuctionLot(match, seats, player, 'MARKET', Math.max(minOpen, openBid), seatIndex);
        pushLog(match, `${actorName} nominated ${player.player_name} from the market!`);
        return null;
      }
      const discIdx = match.auctionDiscardMarket.findIndex(
        (l) => l.player.player_id === msg.playerId
      );
      if (discIdx >= 0) {
        const listing = match.auctionDiscardMarket.splice(discIdx, 1)[0];
        const minOpen = listing.minPrice;
        const openBid =
          typeof msg.openingBid === 'number' && msg.openingBid >= minOpen
            ? Math.min(seat.coins, Math.round(msg.openingBid))
            : minOpen;
        openAuctionLot(match, seats, listing.player, 'DISCARD', Math.max(minOpen, openBid), seatIndex);
        pushLog(match, `${actorName} nominated discarded player ${listing.player.player_name}!`);
        return null;
      }
      return 'Player is not available in market or discard listings.';
    }

    if (msg.type === 'NBA10_AUCTION_PLACE_BID') {
      const lot = match.auctionActiveLot;
      if (!lot || lot.phase !== 'BIDDING') return 'No active bidding lot.';
      if (lot.activeBidderSeatIndex !== seatIndex) return 'Wait for your bidding turn.';
      const minAllowed =
        lot.highestBidderSeat === null ? lot.basePrice : lot.currentBid + lot.minIncrement;
      const amount = Math.round(msg.amount);
      if (!Number.isFinite(amount) || amount < minAllowed) {
        return `Minimum bid is ${minAllowed} coins.`;
      }
      if (amount > seat.coins) return `Insufficient coins (${seat.coins} left).`;

      lot.currentBid = amount;
      lot.highestBidderSeat = seatIndex;
      lot.highestBidderName = actorName;
      lot.bidHistory.push({
        seatIndex,
        displayName: actorName,
        amount,
        timestamp: Date.now(),
      });
      const next = nextEligibleBidder(lot, seatIndex);
      if (next === null) {
        resolveAuctionLotBidding(match, seats);
      } else {
        lot.activeBidderSeatIndex = next;
        lot.bidTurnExpiresAt = Date.now() + lot.bidTurnDurationSec * 1000;
        match.activeSeatIndex = next;
      }
      return null;
    }

    if (msg.type === 'NBA10_AUCTION_PASS_BID') {
      const lot = match.auctionActiveLot;
      if (!lot || lot.phase !== 'BIDDING') return 'No active bidding lot.';
      if (lot.activeBidderSeatIndex !== seatIndex) return 'Wait for your bidding turn.';
      if (!lot.passedSeatIndices.includes(seatIndex)) {
        lot.passedSeatIndices.push(seatIndex);
      }
      const next = nextEligibleBidder(lot, seatIndex);
      if (next === null) {
        resolveAuctionLotBidding(match, seats);
      } else {
        lot.activeBidderSeatIndex = next;
        lot.bidTurnExpiresAt = Date.now() + lot.bidTurnDurationSec * 1000;
        match.activeSeatIndex = next;
      }
      return null;
    }

    if (msg.type === 'NBA10_AUCTION_ASSIGN_LOT') {
      const lot = match.auctionActiveLot;
      if (!lot || lot.phase !== 'ASSIGN_SLOT' || lot.winnerSeatIndex !== seatIndex) {
        return 'No won player awaiting assignment.';
      }
      const res = tryReplaceOrInsertInSlot(seat.slots, lot.player, msg.slotKey);
      if (!res.ok) return res.reason;

      if (res.displaced) {
        removeOwned(match, res.displaced.player_id);
        match.auctionDiscardMarket.unshift({
          player: res.displaced,
          minPrice: Math.max(20, Math.round((match.auctionRarityPrices[res.displaced.rarity] || 50) * 0.8)),
          discardedBySeat: seatIndex,
          discardedAt: Date.now(),
        });
      }
      seat.slots = res.nextSlots;
      addOwned(match, lot.player.player_id);
      advanceAuctionNominator(match, seats);
      pushLog(
        match,
        `${actorName} placed ${lot.player.player_name} at ${msg.slotKey}${
          res.rearranged ? ' (auto-adjusted)' : ''
        }.`
      );
      return null;
    }
  }

  return 'Action not supported in this NBA mode.';
}

/** When the current turn runs out: the bid clock during bidding, the turn clock the rest of the time. */
export function getNba10TurnExpiresAt(match: InternalNba10Match): number {
  const lot = match.auctionActiveLot;
  if (lot?.phase === 'BIDDING') return lot.bidTurnExpiresAt;
  return match.turnStartedAt + match.turnDurationSec * 1000;
}

/** Moves the match on when a manager runs out of time. It never spends an idle manager's coins on a new bid. */
export function handleNba10TurnTimeout(match: InternalNba10Match, seats: readonly Nba10SeatMeta[]) {
  if (match.status !== 'PLAYING') return;
  const seatIndex = match.activeSeatIndex;
  const seat = getSeatState(match, seatIndex);
  if (!seat) return;
  const actorName = seats.find((s) => s.seatIndex === seatIndex)?.displayName ?? 'Manager';

  if (match.mode === 'MYSTERY') {
    if (seat.drawnCard) match.discardPile.push(seat.drawnCard);
    seat.drawnCard = null;
    seat.pickedFromDiscardId = null;
    pushLog(match, `${actorName} ran out of time.`);
    advanceMysteryTurn(match, seats);
    return;
  }

  const lot = match.auctionActiveLot;
  if (lot?.phase === 'BIDDING') {
    handleNba10Action(match, seats, seatIndex, { type: 'NBA10_AUCTION_PASS_BID' });
    return;
  }
  if (lot) {
    const [weakestSlot] = findReplaceableSlotIds(seat.slots, lot.player).sort(
      (a, b) => (seat.slots[a]?.base_points ?? 0) - (seat.slots[b]?.base_points ?? 0)
    );
    if (weakestSlot) {
      handleNba10Action(match, seats, seatIndex, { type: 'NBA10_AUCTION_ASSIGN_LOT', slotKey: weakestSlot });
      return;
    }
    // The lineup changed after the win and the player no longer fits, so the coins go back
    seat.coins += lot.currentBid;
    removeOwned(match, lot.player.player_id);
    match.deck.push(lot.player);
  }
  pushLog(match, `${actorName} ran out of time.`);
  advanceAuctionNominator(match, seats);
}

/** A bot uses every power card that is ready. */
export function useReadyNba10Powers(match: InternalNba10Match, seats: readonly Nba10SeatMeta[], botSeatIndex: number) {
  const seat = getSeatState(match, botSeatIndex);
  if (!seat) return;
  const statuses = evaluateNba10PowerCards(
    seat.slots,
    seat.activatedPowerIds,
    match.designatedAllStarSeason
  );
  for (const st of statuses) {
    if (!st.canActivate) continue;
    const def = NBA10_POWER_CARD_BY_ID[st.id];
    if (def.category === 'BONUS') {
      handleNba10Action(match, seats, botSeatIndex, {
        type: 'NBA10_ACTIVATE_BONUS_POWER',
        powerId: st.id,
      });
    } else if (st.id === 'CLUBSIDE' || st.id === 'GOLDEN_HOOPS') {
      const legs = getAvailableLegends(match);
      if (legs.length > 0) {
        const leg = legs[0];
        const slots = findReplaceableSlotIds(seat.slots, leg);
        // Replace lowest base-point card
        const bestSlot = slots.sort(
          (a, b) => (seat.slots[a]?.base_points ?? 0) - (seat.slots[b]?.base_points ?? 0)
        )[0];
        if (bestSlot) {
          handleNba10Action(match, seats, botSeatIndex, {
            type: 'NBA10_EXECUTE_TRADE_POWER',
            powerId: st.id,
            slotKey: bestSlot,
            legendId: leg.player_id,
          });
        }
      }
    }
  }
}

/**
 * Simple smart AI bot execution for NBA Mystery & Auction modes.
 */
export function executeNba10BotStep(
  match: InternalNba10Match,
  seats: readonly Nba10SeatMeta[],
  botSeatIndex: number
) {
  if (match.status !== 'PLAYING') return;
  const seat = getSeatState(match, botSeatIndex);
  if (!seat) return;
  const botName = seats.find((s) => s.seatIndex === botSeatIndex)?.displayName ?? 'Bot';

  // Reveal all slots gradually for bots in Mystery Mode
  if (match.mode === 'MYSTERY' && seat.revealedSlotIds.length < NBA10_SLOT_IDS.length) {
    const nextHidden = NBA10_SLOT_IDS.find((id) => !seat.revealedSlotIds.includes(id));
    if (nextHidden) {
      seat.revealedSlotIds.push(nextHidden);
      maybeRevealHotPlayer(match, seat, botName);
    }
  }

  useReadyNba10Powers(match, seats, botSeatIndex);

  // Finish if eligible
  const score = calculateNba10Score(
    seat.slots,
    seat.activatedPowerIds,
    seat.hotPlayer,
    match.targetScore
  );
  if (score.canFinishMatch) {
    handleNba10Action(match, seats, botSeatIndex, { type: 'NBA10_CALL_FINISH' });
    return;
  }

  if (match.mode === 'MYSTERY') {
    if (match.activeSeatIndex !== botSeatIndex) return;
    if (!seat.drawnCard) {
      const err = handleNba10Action(match, seats, botSeatIndex, { type: 'NBA10_MYSTERY_DRAW' });
      if (err) return;
    }
    const card = seat.drawnCard;
    if (!card) return;
    const compatible = findReplaceableSlotIds(seat.slots, card);
    const isHotMatch =
      seat.hotPlayer?.franchise_id && card.franchise_id === seat.hotPlayer.franchise_id;
    const bestSlot = compatible
      .filter((id) => {
        const cur = seat.slots[id];
        if (!cur) return true;
        if (cur.is_legend) return false;
        if (isHotMatch && cur.franchise_id !== seat.hotPlayer?.franchise_id && cur.base_points <= card.base_points + 2) {
          return true;
        }
        return card.base_points > cur.base_points;
      })
      .sort((a, b) => (seat.slots[a]?.base_points ?? 0) - (seat.slots[b]?.base_points ?? 0))[0];

    if (bestSlot) {
      handleNba10Action(match, seats, botSeatIndex, {
        type: 'NBA10_MYSTERY_PLACE_DRAWN',
        slotKey: bestSlot,
      });
    } else if (seat.pickedFromDiscardId === card.player_id && compatible[0]) {
      handleNba10Action(match, seats, botSeatIndex, {
        type: 'NBA10_MYSTERY_PLACE_DRAWN',
        slotKey: compatible[0],
      });
    } else {
      handleNba10Action(match, seats, botSeatIndex, { type: 'NBA10_MYSTERY_DISCARD_DRAWN' });
    }
    return;
  }

  // Auction Mode bot logic
  const lot = match.auctionActiveLot;
  if (!lot) {
    if (match.auctionNominatorSeatIndex !== botSeatIndex) return;
    // Prefer nominating an affordable Hot teammate while the lineup still needs one
    const hotFranchise = seat.hotPlayer?.franchise_id;
    const teammates = NBA10_SLOT_IDS.filter((id) => seat.slots[id]?.franchise_id === hotFranchise).length;
    const hotTeammate =
      hotFranchise && teammates < match.requiredHotTeammates
        ? match.deck.find((p) => p.franchise_id === hotFranchise && marketPrice(match, p) <= seat.coins)
        : undefined;
    if (hotTeammate) {
      handleNba10Action(match, seats, botSeatIndex, {
        type: 'NBA10_AUCTION_NOMINATE',
        playerId: hotTeammate.player_id,
        openingBid: marketPrice(match, hotTeammate),
      });
    } else {
      handleNba10Action(match, seats, botSeatIndex, { type: 'NBA10_AUCTION_PICK_DECK' });
    }
    return;
  }

  if (lot.phase === 'ASSIGN_SLOT' && lot.winnerSeatIndex === botSeatIndex) {
    const compatible = findReplaceableSlotIds(seat.slots, lot.player);
    const bestSlot = compatible.sort(
      (a, b) => (seat.slots[a]?.base_points ?? 0) - (seat.slots[b]?.base_points ?? 0)
    )[0];
    if (bestSlot) {
      handleNba10Action(match, seats, botSeatIndex, {
        type: 'NBA10_AUCTION_ASSIGN_LOT',
        slotKey: bestSlot,
      });
    }
    return;
  }

  if (lot.phase === 'BIDDING' && lot.activeBidderSeatIndex === botSeatIndex) {
    const nextBid = lot.highestBidderSeat === null ? lot.basePrice : lot.currentBid + lot.minIncrement;
    const isHotMatch =
      seat.hotPlayer?.franchise_id && lot.player.franchise_id === seat.hotPlayer.franchise_id;
    const maxWilling =
      (lot.player.rarity === 'ELITE' ? 320 : lot.player.rarity === 'GOLD' ? 210 : 120) +
      (isHotMatch ? 120 : 0);

    if (nextBid <= seat.coins && nextBid <= maxWilling && Math.random() < 0.72) {
      handleNba10Action(match, seats, botSeatIndex, {
        type: 'NBA10_AUCTION_PLACE_BID',
        amount: nextBid,
      });
    } else {
      handleNba10Action(match, seats, botSeatIndex, { type: 'NBA10_AUCTION_PASS_BID' });
    }
  }
}

export function buildNba10MatchSnapshot(
  match: InternalNba10Match,
  seats: readonly Nba10SeatMeta[],
  viewerSeatIndex: number,
  includeMarket = true
): Nba10MatchSnapshot {
  const viewer = match.seatStates[viewerSeatIndex] ?? match.seatStates[seats[0]?.seatIndex ?? 0];
  const isEnded = match.status === 'ENDED';

  // Hide unrevealed card identities in Mystery Mode for viewer
  const mySlots: Nba10LineupSlots = { ...viewer.slots };
  if (match.mode === 'MYSTERY' && !isEnded) {
    const revSet = new Set(viewer.revealedSlotIds);
    for (const slotId of NBA10_SLOT_IDS) {
      if (!revSet.has(slotId) && mySlots[slotId]) {
        mySlots[slotId] = buildHiddenPlaceholderPlayer(slotId);
      }
    }
  }

  // Evaluate power cards strictly on real slots server-side
  const realPowerStatuses = evaluateNba10PowerCards(
    viewer.slots,
    viewer.activatedPowerIds,
    match.designatedAllStarSeason
  );
  // In Mystery Mode before all cards revealed, mask exact counts only for unrevealed cards
  const displayPowerStatuses =
    match.mode === 'MYSTERY' && !isEnded
      ? evaluateNba10PowerCards(mySlots, viewer.activatedPowerIds, match.designatedAllStarSeason).map(
          (masked, i) => ({
            ...masked,
            // Only allow activating once the player's qualifying revealed cards genuinely meet the threshold
            canActivate: masked.canActivate && realPowerStatuses[i].canActivate,
          })
        )
      : realPowerStatuses;

  const myScore = calculateNba10Score(
    viewer.slots,
    viewer.activatedPowerIds,
    viewer.hotPlayer,
    match.targetScore
  );

  const seatSummaries: Nba10SeatSummary[] = seats.map((meta) => {
    const s = match.seatStates[meta.seatIndex];
    const sc = calculateNba10Score(s.slots, s.activatedPowerIds, s.hotPlayer, match.targetScore);
    return {
      seatIndex: meta.seatIndex,
      displayName: meta.displayName,
      isBot: meta.isBot,
      isHost: meta.isHost,
      connected: meta.connected,
      filledCount: sc.filledCount,
      basePoints: sc.basePoints,
      powerBonusPoints: sc.powerBonusPoints,
      totalScore: sc.totalScore,
      hotTeammateCount: sc.hotTeammateCount,
      hotPlayerRevealed: s.hotPlayerRevealed,
      activatedPowerCount: s.activatedPowerIds.length,
      legendsCount: s.acquiredLegends.length,
      coins: match.mode === 'AUCTION' ? s.coins : undefined,
      canFinish: sc.canFinishMatch,
    };
  });

  const revealedSquads: Nba10MatchRevealedSquad[] | null = isEnded
    ? seats
        .map((meta) => {
          const s = match.seatStates[meta.seatIndex];
          const sc = calculateNba10Score(
            s.slots,
            s.activatedPowerIds,
            s.hotPlayer,
            match.targetScore
          );
          return {
            seatIndex: meta.seatIndex,
            displayName: meta.displayName,
            slots: s.slots,
            score: sc,
            activatedPowerIds: [...s.activatedPowerIds],
            hotPlayer: s.hotPlayer,
            acquiredLegends: [...s.acquiredLegends],
            finalRank: 1,
          };
        })
        .sort(
          (a, b) =>
            (a.seatIndex === match.winnerSeatIndex ? -1 : b.seatIndex === match.winnerSeatIndex ? 1 : 0) ||
            b.score.totalScore - a.score.totalScore ||
            b.score.basePoints - a.score.basePoints
        )
        .map((entry, idx) => ({ ...entry, finalRank: idx + 1 }))
    : null;

  const seatCoins: Record<number, number> = {};
  if (match.mode === 'AUCTION') {
    for (const meta of seats) {
      seatCoins[meta.seatIndex] = match.seatStates[meta.seatIndex]?.coins ?? 0;
    }
  }

  return {
    kind: 'nba10',
    mode: match.mode,
    league: 'NBA',
    designatedAllStarSeason: match.designatedAllStarSeason,
    targetScore: match.targetScore,
    requiredHotTeammates: match.requiredHotTeammates,
    matchStartedAt: match.matchStartedAt,
    matchDurationSec: match.matchDurationSec,
    turnStartedAt: match.turnStartedAt,
    turnDurationSec: match.turnDurationSec,
    serverNow: Date.now(),
    turnNumber: match.turnNumber,
    activeSeatIndex: match.activeSeatIndex,
    status: match.status,
    finishReason: match.finishReason,
    winnerSeatIndex: match.winnerSeatIndex,
    mySeatIndex: viewer.seatIndex,
    mySlots,
    myHotPlayer: viewer.hotPlayerRevealed || isEnded ? viewer.hotPlayer : null,
    myHotPlayerRevealed: viewer.hotPlayerRevealed || isEnded,
    myActivatedPowerIds: [...viewer.activatedPowerIds],
    myPowerStatuses: displayPowerStatuses,
    myScore,
    myPendingTradePowerId: null,
    availableLegends: getAvailableLegends(match),
    acquiredLegends: [...viewer.acquiredLegends],
    seatSummaries,
    mysteryState:
      match.mode === 'MYSTERY'
        ? {
            revealedSlotIds: [...viewer.revealedSlotIds],
            drawnCard: viewer.drawnCard,
            pickedFromDiscardId: viewer.pickedFromDiscardId,
            topDiscard:
              match.discardPile.length > 0
                ? match.discardPile[match.discardPile.length - 1]
                : null,
            discardCount: match.discardPile.length,
            deckCount: match.deck.length,
            phase: viewer.drawnCard ? 'SWAP_OR_DISCARD' : 'DRAW',
            shufflesRemaining: viewer.shufflesRemaining,
          }
        : null,
    auctionState:
      match.mode === 'AUCTION'
        ? {
            startingCoins: match.auctionStartingCoins,
            rarityPrices: { ...match.auctionRarityPrices },
            myCoins: viewer.coins,
            seatCoins,
            activeLot: match.auctionActiveLot
              ? {
                  ...match.auctionActiveLot,
                  eligibleSeatIndices: [...match.auctionActiveLot.eligibleSeatIndices],
                  passedSeatIndices: [...match.auctionActiveLot.passedSeatIndices],
                  bidHistory: [...match.auctionActiveLot.bidHistory],
                }
              : null,
            nominatorSeatIndex: match.auctionNominatorSeatIndex,
            marketVersion: getNba10MarketVersion(match),
            marketUnchanged: !includeMarket,
            marketListings: includeMarket ? listMarket(match) : [],
            discardMarket: match.auctionDiscardMarket,
            deckCount: match.deck.length,
            rouletteUsed: viewer.rouletteUsed,
            rouletteCost: NBA10_AUCTION_CONFIG.rouletteCost,
            rouletteOptions: viewer.rouletteOptions,
            rouletteSessionId: viewer.rouletteSessionId,
          }
        : null,
    triviaState: null,
    revealedSquads,
    logs: match.logs,
  };
}
