import crypto from 'node:crypto';
import {
  NFL11_AUCTION_CONFIG,
  NFL11_DEFAULT_AUCTION_PRICES,
  NFL11_DESIGNATED_PRO_BOWL_SEASON,
  NFL11_HOT_TEAMMATES_REQUIRED,
  NFL11_MYSTERY_CONFIG,
  NFL11_POWER_CARD_BY_ID,
  NFL11_SLOT_BY_ID,
  NFL11_SLOT_IDS,
  NFL11_SNATCH_REQUIRED_BONUS_POWERS,
} from '../data/nfl11Config.ts';
import { cloneNfl11RosterSnapshot } from '../data/nfl11Database.ts';
import {
  buildRandomValidNfl11Lineup,
  calculateNfl11Score,
  cloneNfl11Lineup,
  evaluateNfl11PowerCards,
  findReplaceableSlotIds,
  tryReplaceOrInsertInSlot,
  trySwapNfl11Slots,
} from '../engine/nfl11Engine.ts';
import type {
  Nfl11AuctionDiscardListing,
  Nfl11AuctionListing,
  Nfl11AuctionLot,
  Nfl11LineupSlots,
  Nfl11MatchMode,
  Nfl11MatchRevealedSquad,
  Nfl11MatchSnapshot,
  Nfl11Player,
  Nfl11PowerCardId,
  Nfl11Rarity,
  Nfl11SeatSummary,
  Nfl11SlotId,
  Nfl11SnatchPending,
  Nfl11SnatchResult,
} from '../types/nfl11.ts';
import type { ClientWsMessage } from '../types/multiplayer.ts';

export interface Nfl11SeatMeta {
  seatIndex: number;
  displayName: string;
  isBot: boolean;
  isHost: boolean;
  connected: boolean;
}

export interface InternalNfl11SeatState {
  seatIndex: number;
  slots: Nfl11LineupSlots;
  hotPlayer: Nfl11Player | null;
  hotPlayerRevealed: boolean;
  activatedPowerIds: Nfl11PowerCardId[];
  acquiredLegends: Nfl11Player[];
  // Mystery
  revealedSlotIds: Nfl11SlotId[];
  drawnCard: Nfl11Player | null;
  pickedFromDiscardId: string | null;
  shufflesRemaining: number;
  snatchUsed: boolean;
  // Auction
  coins: number;
  rouletteUsed: boolean;
  rouletteOptions: Nfl11Player[] | null;
  rouletteSessionId: string | null;
}

export interface InternalNfl11Match {
  kind: 'nfl11';
  mode: Nfl11MatchMode;
  designatedProBowlSeason: number;
  targetScore: number;
  requiredHotTeammates: number;
  matchStartedAt: number;
  matchDurationSec: number;
  turnStartedAt: number;
  turnDurationSec: number;
  turnNumber: number;
  activeSeatIndex: number;
  status: 'PLAYING' | 'ENDED';
  finishReason: string | null;
  winnerSeatIndex: number | null;
  leaderboardRecorded?: boolean;
  activeCatalog: Nfl11Player[];
  legendsCatalog: Nfl11Player[];
  ownedPlayerIds: string[];
  deck: Nfl11Player[];
  discardPile: Nfl11Player[];
  // Snatch (Mystery Mode)
  pendingSnatch: {
    initiatorSeatIndex: number;
    targetSeatIndex: number;
    targetSlotId: Nfl11SlotId;
    attemptId: string;
    snatchedPlayer: Nfl11Player;
    compatibleGiveSlotIds: Nfl11SlotId[];
    expiresAt: number;
  } | null;
  latestSnatchResult: Nfl11SnatchResult | null;
  // Auction Mode
  auctionStartingCoins: number;
  auctionRarityPrices: Record<Nfl11Rarity, number>;
  auctionLotCounter: number;
  auctionNominatorSeatIndex: number;
  auctionActiveLot: Nfl11AuctionLot | null;
  auctionDiscardMarket: Nfl11AuctionDiscardListing[];
  seatStates: Record<number, InternalNfl11SeatState>;
  logs: string[];
}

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

function pushLog(match: InternalNfl11Match, message: string) {
  match.logs.unshift(message);
  if (match.logs.length > 40) match.logs.length = 40;
}

function getOwnedSet(match: InternalNfl11Match): Set<string> {
  return new Set(match.ownedPlayerIds);
}

function addOwned(match: InternalNfl11Match, playerId: string) {
  if (!match.ownedPlayerIds.includes(playerId)) match.ownedPlayerIds.push(playerId);
}

function removeOwned(match: InternalNfl11Match, playerId: string) {
  match.ownedPlayerIds = match.ownedPlayerIds.filter((id) => id !== playerId);
}

/** Legends nobody has: one dropped into the auction belongs to the market until someone buys it. */
export function getAvailableLegends(match: InternalNfl11Match): Nfl11Player[] {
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
): Record<Nfl11Rarity, number> {
  const out: Record<Nfl11Rarity, number> = { ...NFL11_DEFAULT_AUCTION_PRICES };
  if (!overrides) return out;
  for (const [k, rarity] of [
    ['BRONZE', 'BRONZE'],
    ['SILVER', 'SILVER'],
    ['GOLD', 'GOLD'],
    ['ELITE', 'ELITE'],
  ] as const) {
    const val = overrides[k];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      out[rarity] = Math.round(val);
    }
  }
  return out;
}

function buildHiddenPlaceholderPlayer(slotId: Nfl11SlotId): Nfl11Player {
  const pos = NFL11_SLOT_BY_ID[slotId].eligiblePosition;
  return {
    player_id: `hidden-${slotId}`,
    player_name: 'Mystery Card',
    sport: 'american_football',
    league: 'NFL',
    primary_position: pos,
    eligible_positions: [pos],
    franchise_id: null,
    franchise_name: null,
    franchise_abbreviation: 'NFL',
    conference: null,
    division: null,
    age: 0,
    nationality: '',
    rarity: 'BRONZE',
    base_points: 1,
    is_active: true,
    is_legend: false,
    pro_bowl_seasons: [],
    avatar_type:
      pos === 'QB'
        ? 'QB_PASSER'
        : pos === 'RB'
        ? 'RB_RUNNER'
        : pos === 'WR'
        ? 'WR_RECEIVER'
        : pos === 'TE'
        ? 'TE_POWER'
        : pos === 'DL'
        ? 'DL_RUSHER'
        : pos === 'LB'
        ? 'LB_DEFENDER'
        : pos === 'CB'
        ? 'CB_CORNER'
        : pos === 'S'
        ? 'S_SAFETY'
        : 'K_KICKER',
    overall: 0,
  };
}

function nextSeatIndexInOrder(seats: readonly Nfl11SeatMeta[], current: number): number {
  if (seats.length === 0) return 0;
  const sorted = seats.map((s) => s.seatIndex).sort((a, b) => a - b);
  const idx = sorted.indexOf(current);
  return idx < 0 ? sorted[0] : sorted[(idx + 1) % sorted.length];
}

function getActiveBonusPowerCount(seat: InternalNfl11SeatState): number {
  return seat.activatedPowerIds.filter(
    (pid) => NFL11_POWER_CARD_BY_ID[pid]?.category === 'BONUS'
  ).length;
}

function maybeRevealHotPlayer(match: InternalNfl11Match, seat: InternalNfl11SeatState, actorName: string) {
  if (seat.hotPlayerRevealed || !seat.hotPlayer) return;
  const score = calculateNfl11Score(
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

export function createNfl11Match(params: {
  mode: Nfl11MatchMode;
  seats: readonly Nfl11SeatMeta[];
  auctionBudget?: number;
  auctionPriceOverrides?: Partial<Record<string, number>>;
}): InternalNfl11Match {
  const { activePlayers, legends } = cloneNfl11RosterSnapshot();
  if (activePlayers.length < params.seats.length * 11 + 20) {
    throw new Error('NFL live roster is still syncing — please retry in a moment.');
  }

  const mode = params.mode;
  const now = Date.now();
  const ownedSet = new Set<string>();
  const seatStates: Record<number, InternalNfl11SeatState> = {};

  // Ensure Hot Players come from franchises with deep active rosters
  const franchiseCounts = new Map<string, number>();
  for (const p of activePlayers) {
    if (!p.franchise_id) continue;
    franchiseCounts.set(p.franchise_id, (franchiseCounts.get(p.franchise_id) ?? 0) + 1);
  }
  const hotCandidates = shuffleArray(
    activePlayers.filter(
      (p) => p.is_active && p.franchise_id && (franchiseCounts.get(p.franchise_id) ?? 0) >= 6
    )
  );
  const usedHotFranchises = new Set<string>();
  const usedHotPlayerIds = new Set<string>();

  const startingCoins =
    typeof params.auctionBudget === 'number' && Number.isFinite(params.auctionBudget)
      ? Math.max(400, Math.min(3000, Math.round(params.auctionBudget)))
      : NFL11_AUCTION_CONFIG.defaultStartingCoins;
  const rarityPrices = resolveRarityPrices(params.auctionPriceOverrides);

  for (const meta of params.seats) {
    const built = buildRandomValidNfl11Lineup(activePlayers, ownedSet);
    if (!built) throw new Error('Unable to deal valid Starting 11 lineup.');
    for (const pid of built.pickedIds) ownedSet.add(pid);

    const hotPlayer =
      hotCandidates.find(
        (c) =>
          !ownedSet.has(c.player_id) &&
          !usedHotPlayerIds.has(c.player_id) &&
          c.franchise_id !== null &&
          !usedHotFranchises.has(c.franchise_id)
      ) ??
      hotCandidates.find((c) => !ownedSet.has(c.player_id) && !usedHotPlayerIds.has(c.player_id)) ??
      null;

    if (hotPlayer) {
      usedHotPlayerIds.add(hotPlayer.player_id);
      if (hotPlayer.franchise_id) usedHotFranchises.add(hotPlayer.franchise_id);
    }

    seatStates[meta.seatIndex] = {
      seatIndex: meta.seatIndex,
      slots: built.slots,
      hotPlayer,
      hotPlayerRevealed: mode === 'AUCTION',
      activatedPowerIds: [],
      acquiredLegends: [],
      revealedSlotIds: mode === 'AUCTION' ? [...NFL11_SLOT_IDS] : [],
      drawnCard: null,
      pickedFromDiscardId: null,
      shufflesRemaining: NFL11_MYSTERY_CONFIG.shufflesPerPlayer,
      snatchUsed: false,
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

  return {
    kind: 'nfl11',
    mode,
    designatedProBowlSeason: NFL11_DESIGNATED_PRO_BOWL_SEASON,
    targetScore:
      mode === 'AUCTION' ? NFL11_AUCTION_CONFIG.targetScore : NFL11_MYSTERY_CONFIG.targetScore,
    requiredHotTeammates: NFL11_HOT_TEAMMATES_REQUIRED,
    matchStartedAt: now,
    matchDurationSec:
      mode === 'AUCTION'
        ? NFL11_AUCTION_CONFIG.matchDurationSec
        : NFL11_MYSTERY_CONFIG.matchDurationSec,
    turnStartedAt: now,
    turnDurationSec:
      mode === 'AUCTION'
        ? NFL11_AUCTION_CONFIG.turnDurationSec
        : NFL11_MYSTERY_CONFIG.turnDurationSec,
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
    pendingSnatch: null,
    latestSnatchResult: null,
    auctionStartingCoins: startingCoins,
    auctionRarityPrices: rarityPrices,
    auctionLotCounter: 0,
    auctionNominatorSeatIndex: firstSeatIndex,
    auctionActiveLot: null,
    auctionDiscardMarket: [],
    seatStates,
    logs: [
      `NFL ${mode === 'AUCTION' ? 'Auction' : 'Mystery'} kicked off! Build a valid Starting 11 (6-4-1), reach ${
        mode === 'AUCTION' ? NFL11_AUCTION_CONFIG.targetScore : NFL11_MYSTERY_CONFIG.targetScore
      }+ pts & 2 Hot teammates.`,
    ],
  };
}

export function endNfl11Match(
  match: InternalNfl11Match,
  seats: readonly Nfl11SeatMeta[],
  winnerSeatIndex: number | null,
  reason: string
) {
  match.status = 'ENDED';
  match.finishReason = reason;
  match.pendingSnatch = null;
  if (winnerSeatIndex !== null) {
    match.winnerSeatIndex = winnerSeatIndex;
  } else {
    const ranked = seats
      .map((meta) => {
        const s = match.seatStates[meta.seatIndex];
        const sc = calculateNfl11Score(s.slots, s.activatedPowerIds, s.hotPlayer, match.targetScore);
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
  for (const meta of seats) {
    const s = match.seatStates[meta.seatIndex];
    if (!s) continue;
    s.hotPlayerRevealed = true;
    s.revealedSlotIds = [...NFL11_SLOT_IDS];
  }
  pushLog(match, reason);
}

function advanceMysteryTurn(match: InternalNfl11Match, seats: readonly Nfl11SeatMeta[]) {
  match.turnNumber += 1;
  match.activeSeatIndex = nextSeatIndexInOrder(seats, match.activeSeatIndex);
  match.turnStartedAt = Date.now();
}

function nextEligibleBidder(lot: Nfl11AuctionLot, fromSeat: number): number | null {
  const active = lot.eligibleSeatIndices.filter((s) => !lot.passedSeatIndices.includes(s));
  if (active.length === 0) return null;
  if (active.length === 1 && lot.highestBidderSeat === active[0]) return null;
  const sorted = active.slice().sort((a, b) => a - b);
  const after = sorted.find((s) => s > fromSeat);
  return after !== undefined ? after : sorted[0];
}

function resolveAuctionLotBidding(match: InternalNfl11Match, seats: readonly Nfl11SeatMeta[]) {
  const lot = match.auctionActiveLot;
  if (!lot || lot.phase !== 'BIDDING') return;

  if (lot.highestBidderSeat === null) {
    match.deck.push(lot.player);
    pushLog(match, `${lot.player.player_name} went unsold.`);
    match.auctionActiveLot = null;
    match.auctionNominatorSeatIndex = nextSeatIndexInOrder(seats, match.auctionNominatorSeatIndex);
    match.activeSeatIndex = match.auctionNominatorSeatIndex;
    match.turnNumber += 1;
    match.turnStartedAt = Date.now();
    return;
  }

  const winnerSeat = match.seatStates[lot.highestBidderSeat];
  const winnerMeta = seats.find((s) => s.seatIndex === lot.highestBidderSeat);
  if (!winnerSeat) {
    match.auctionActiveLot = null;
    return;
  }

  const replaceable = findReplaceableSlotIds(winnerSeat.slots, lot.player);
  if (winnerSeat.coins < lot.currentBid || replaceable.length === 0) {
    match.deck.push(lot.player);
    match.auctionActiveLot = null;
    match.auctionNominatorSeatIndex = nextSeatIndexInOrder(seats, match.auctionNominatorSeatIndex);
    match.activeSeatIndex = match.auctionNominatorSeatIndex;
    match.turnNumber += 1;
    match.turnStartedAt = Date.now();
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
    `${winnerMeta?.displayName ?? 'Manager'} won ${lot.player.player_name} for ${lot.currentBid}c! Assign to Starting 11.`
  );
}

function marketPrice(match: InternalNfl11Match, player: Nfl11Player): number {
  return Math.max(20, match.auctionRarityPrices[player.rarity] || 60);
}

/**
 * Every player of the match, best first, so the list never gives away who the next random player is.
 * With over a thousand of them it is sent once; after that only the ids that are no longer in the deck are.
 */
function listMarket(match: InternalNfl11Match): Nfl11AuctionListing[] {
  return [...match.activeCatalog]
    .sort((a, b) => b.overall - a.overall || a.player_name.localeCompare(b.player_name))
    .map((player) => ({ player, minPrice: marketPrice(match, player) }));
}

function listTakenIds(match: InternalNfl11Match): string[] {
  const inDeck = new Set(match.deck.map((p) => p.player_id));
  return match.activeCatalog.filter((p) => !inDeck.has(p.player_id)).map((p) => p.player_id);
}

/** Changes when the full auction list has to be sent again. */
export const getNfl11MarketVersion = (match: InternalNfl11Match): number => match.matchStartedAt;

function openAuctionLot(
  match: InternalNfl11Match,
  seats: readonly Nfl11SeatMeta[],
  player: Nfl11Player,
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
      return Boolean(st && st.coins >= basePrice && findReplaceableSlotIds(st.slots, player).length > 0);
    });

  const actorMeta = seats.find((s) => s.seatIndex === nominatedBySeat);
  const nominatorEligible = eligible.includes(nominatedBySeat);

  const lot: Nfl11AuctionLot = {
    lotId: `nfl-lot-${match.auctionLotCounter}-${crypto.randomBytes(2).toString('hex')}`,
    lotNumber: match.auctionLotCounter,
    source,
    phase: 'BIDDING',
    player,
    basePrice,
    minIncrement: NFL11_AUCTION_CONFIG.minBidIncrement,
    currentBid: basePrice,
    highestBidderSeat: nominatorEligible ? nominatedBySeat : null,
    highestBidderName: nominatorEligible ? actorMeta?.displayName ?? 'Manager' : null,
    eligibleSeatIndices: eligible,
    passedSeatIndices: [],
    activeBidderSeatIndex: null,
    bidTurnExpiresAt: now + NFL11_AUCTION_CONFIG.bidTurnDurationSec * 1000,
    bidTurnDurationSec: NFL11_AUCTION_CONFIG.bidTurnDurationSec,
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

/** Swaps the two cards of a Snatch. */
function finishSnatch(
  match: InternalNfl11Match,
  seats: readonly Nfl11SeatMeta[],
  pending: NonNullable<InternalNfl11Match['pendingSnatch']>,
  giveSlotId: Nfl11SlotId
): string | null {
  const seat = match.seatStates[pending.initiatorSeatIndex];
  const actorName = seats.find((s) => s.seatIndex === pending.initiatorSeatIndex)?.displayName ?? 'Manager';
  const targetSeat = match.seatStates[pending.targetSeatIndex];
  const targetMeta = seats.find((s) => s.seatIndex === pending.targetSeatIndex);
  const givePlayer = seat.slots[giveSlotId];
  const takePlayer = targetSeat.slots[pending.targetSlotId];
  if (!givePlayer || !takePlayer) {
    match.pendingSnatch = null;
    return 'Snatch aborted — slot changed.';
  }

  // Atomic swap between the two squads (no duplicates!)
  seat.slots[giveSlotId] = takePlayer;
  targetSeat.slots[pending.targetSlotId] = givePlayer;
  if (!seat.revealedSlotIds.includes(giveSlotId)) seat.revealedSlotIds.push(giveSlotId);

  match.latestSnatchResult = {
    attemptId: pending.attemptId,
    initiatorSeatIndex: pending.initiatorSeatIndex,
    initiatorName: actorName,
    targetSeatIndex: pending.targetSeatIndex,
    targetName: targetMeta?.displayName ?? 'Opponent',
    success: true,
    timestamp: Date.now(),
    message: `${actorName} Snatched ${takePlayer.player_name} (${takePlayer.franchise_abbreviation}) from ${targetMeta?.displayName ?? 'Opponent'}!`,
    snatchedPlayer: takePlayer,
    givenPlayer: givePlayer,
  };
  pushLog(match, match.latestSnatchResult.message);
  match.pendingSnatch = null;
  return null;
}

/** When the next wait of the match runs out: a Snatch choice, a bid or a turn. */
export function getNfl11TurnExpiresAt(match: InternalNfl11Match): number {
  if (match.pendingSnatch) return match.pendingSnatch.expiresAt;
  const lot = match.auctionActiveLot;
  if (lot?.phase === 'BIDDING') return lot.bidTurnExpiresAt;
  return match.turnStartedAt + match.turnDurationSec * 1000;
}

/** Moves the match on when a manager runs out of time. It never spends an idle manager's coins on a new bid. */
export function handleNfl11TurnTimeout(match: InternalNfl11Match, seats: readonly Nfl11SeatMeta[]) {
  if (match.status !== 'PLAYING') return;
  if (match.pendingSnatch) {
    finishLateSnatch(match, seats);
    // The turn that waited for the Snatch starts again
    match.turnStartedAt = Date.now();
    return;
  }
  const seatIndex = match.activeSeatIndex;
  const seat = match.seatStates[seatIndex];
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
    handleNfl11Action(match, seats, seatIndex, { type: 'NFL11_AUCTION_PASS_BID' });
    return;
  }
  if (lot) {
    const [weakestSlot] = findReplaceableSlotIds(seat.slots, lot.player).sort(
      (a, b) => (seat.slots[a]?.base_points ?? 0) - (seat.slots[b]?.base_points ?? 0)
    );
    if (weakestSlot) {
      handleNfl11Action(match, seats, seatIndex, { type: 'NFL11_AUCTION_ASSIGN_LOT', slotKey: weakestSlot });
      return;
    }
    // The lineup changed after the win and the player no longer fits, so the coins go back
    seat.coins += lot.currentBid;
    removeOwned(match, lot.player.player_id);
    match.deck.push(lot.player);
    match.auctionActiveLot = null;
  }
  pushLog(match, `${actorName} ran out of time.`);
  match.auctionNominatorSeatIndex = nextSeatIndexInOrder(seats, match.auctionNominatorSeatIndex);
  match.activeSeatIndex = match.auctionNominatorSeatIndex;
  match.turnNumber += 1;
  match.turnStartedAt = Date.now();
}

/** Time ran out: the weakest player who can leave does. */
function finishLateSnatch(match: InternalNfl11Match, seats: readonly Nfl11SeatMeta[]) {
  const pending = match.pendingSnatch!;
  const { slots } = match.seatStates[pending.initiatorSeatIndex];
  const [weakest] = [...pending.compatibleGiveSlotIds].sort(
    (a, b) => (slots[a]?.base_points ?? 0) - (slots[b]?.base_points ?? 0)
  );
  finishSnatch(match, seats, pending, weakest);
}

export function handleNfl11Action(
  match: InternalNfl11Match,
  seats: readonly Nfl11SeatMeta[],
  seatIndex: number,
  msg: ClientWsMessage
): string | null {
  if (match.status !== 'PLAYING') return 'Match has already ended.';
  const seat = match.seatStates[seatIndex];
  if (!seat) return 'Invalid seat.';
  const actorName = seats.find((s) => s.seatIndex === seatIndex)?.displayName ?? 'Manager';

  if (Date.now() >= match.matchStartedAt + match.matchDurationSec * 1000) {
    endNfl11Match(match, seats, null, 'Game clock expired! Final standings locked.');
    return null;
  }

  if (match.pendingSnatch && Date.now() >= match.pendingSnatch.expiresAt) finishLateSnatch(match, seats);

  if (msg.type === 'NFL11_SWAP_SLOTS') {
    const res = trySwapNfl11Slots(seat.slots, msg.fromSlot, msg.toSlot);
    if (!res.ok) return res.reason;
    seat.slots = res.nextSlots;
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

  if (msg.type === 'NFL11_ACTIVATE_BONUS_POWER') {
    const def = NFL11_POWER_CARD_BY_ID[msg.powerId];
    if (!def) return 'Unknown NFL power card.';
    if (def.category !== 'BONUS') return `${def.name} requires selecting a Legend replacement.`;
    if (seat.activatedPowerIds.includes(msg.powerId)) return null; // Idempotent
    const st = evaluateNfl11PowerCards(
      seat.slots,
      seat.activatedPowerIds,
      match.designatedProBowlSeason
    ).find((x) => x.id === msg.powerId);
    if (!st || !st.canActivate) {
      return `Requirements not yet met for ${def.name} (${st?.progressLabel ?? 'locked'}).`;
    }
    seat.activatedPowerIds.push(msg.powerId);
    pushLog(match, `${actorName} activated ${def.name} (+${def.bonusPoints} pts)!`);
    return null;
  }

  if (msg.type === 'NFL11_EXECUTE_TRADE_POWER') {
    if (msg.powerId !== 'CLUBSIDE' && msg.powerId !== 'GOLDEN_GRIDIRON') {
      return 'Invalid Legend Trade power card.';
    }
    if (seat.activatedPowerIds.includes(msg.powerId)) return null; // Idempotent
    const st = evaluateNfl11PowerCards(
      seat.slots,
      seat.activatedPowerIds,
      match.designatedProBowlSeason
    ).find((x) => x.id === msg.powerId);
    if (!st || !st.canActivate) {
      return `Requirements not yet met for ${NFL11_POWER_CARD_BY_ID[msg.powerId].name}.`;
    }
    const legend = getAvailableLegends(match).find((l) => l.player_id === msg.legendId);
    if (!legend) return 'Selected NFL Legend is no longer available.';

    const replaceRes = tryReplaceOrInsertInSlot(seat.slots, legend, msg.slotKey);
    if (!replaceRes.ok) return replaceRes.reason;

    if (replaceRes.displaced) {
      removeOwned(match, replaceRes.displaced.player_id);
      if (replaceRes.displaced.is_active) match.discardPile.push(replaceRes.displaced);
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
      `${actorName} used ${NFL11_POWER_CARD_BY_ID[msg.powerId].name} to sign Legend ${legend.player_name}!`
    );
    return null;
  }

  if (msg.type === 'NFL11_CALL_FINISH') {
    const score = calculateNfl11Score(
      seat.slots,
      seat.activatedPowerIds,
      seat.hotPlayer,
      match.targetScore
    );
    if (!score.isValidLineup) return 'Starting 11 must be complete and position-valid.';
    if (!score.hotRequirementMet) {
      return `Need ${match.requiredHotTeammates} Hot Player teammates (${score.hotTeammateCount}/${match.requiredHotTeammates}).`;
    }
    if (score.totalScore < match.targetScore) {
      return `Reach ${match.targetScore} pts to claim victory (currently ${score.totalScore} pts).`;
    }
    endNfl11Match(
      match,
      seats,
      seatIndex,
      `${actorName} won NFL ${match.mode === 'AUCTION' ? 'Auction' : 'Mystery'} with ${score.totalScore} pts!`
    );
    return null;
  }

  // ---------------- MYSTERY MODE ----------------
  if (match.mode === 'MYSTERY') {
    if (msg.type === 'NFL11_MYSTERY_SNATCH_ATTEMPT') {
      if (seat.snatchUsed) return 'Snatch already used this match.';
      if (!seat.hotPlayerRevealed || !seat.hotPlayer?.franchise_id) {
        return 'Reveal your Hot Player before attempting a Snatch.';
      }
      if (getActiveBonusPowerCount(seat) < NFL11_SNATCH_REQUIRED_BONUS_POWERS) {
        return `Activate at least ${NFL11_SNATCH_REQUIRED_BONUS_POWERS} bonus power cards to unlock Snatch (Clubside & Golden Gridiron do not count).`;
      }
      if (match.pendingSnatch) return 'Another Snatch is currently resolving.';
      if (msg.targetSeatIndex === seatIndex) return 'Select an opponent to Snatch from.';
      const targetSeat = match.seatStates[msg.targetSeatIndex];
      const targetMeta = seats.find((s) => s.seatIndex === msg.targetSeatIndex);
      if (!targetSeat || !targetMeta) return 'Invalid target manager.';

      seat.snatchUsed = true;
      const hotFranchise = seat.hotPlayer.franchise_id;
      const matchingSlotIds = NFL11_SLOT_IDS.filter((id) => {
        const p = targetSeat.slots[id];
        return (
          p &&
          p.is_active &&
          !p.is_legend &&
          p.franchise_id === hotFranchise &&
          findReplaceableSlotIds(seat.slots, p).length > 0
        );
      });

      const attemptId = `snatch-${crypto.randomBytes(3).toString('hex')}`;
      if (matchingSlotIds.length === 0) {
        match.latestSnatchResult = {
          attemptId,
          initiatorSeatIndex: seatIndex,
          initiatorName: actorName,
          targetSeatIndex: msg.targetSeatIndex,
          targetName: targetMeta.displayName,
          success: false,
          timestamp: Date.now(),
          message: `${actorName}'s Snatch on ${targetMeta.displayName} came up empty!`,
        };
        pushLog(match, match.latestSnatchResult.message);
        return null;
      }

      const pickSlot = matchingSlotIds[Math.floor(Math.random() * matchingSlotIds.length)];
      const targetPlayer = targetSeat.slots[pickSlot]!;
      const compatibleGiveSlotIds = findReplaceableSlotIds(seat.slots, targetPlayer).filter((id) => {
        const give = seat.slots[id];
        return give && !give.is_legend && give.eligible_positions.includes(NFL11_SLOT_BY_ID[pickSlot].eligiblePosition);
      });

      if (compatibleGiveSlotIds.length === 0) {
        match.latestSnatchResult = {
          attemptId,
          initiatorSeatIndex: seatIndex,
          initiatorName: actorName,
          targetSeatIndex: msg.targetSeatIndex,
          targetName: targetMeta.displayName,
          success: false,
          timestamp: Date.now(),
          message: `${actorName}'s Snatch on ${targetMeta.displayName} failed — no compatible trade slot!`,
        };
        pushLog(match, match.latestSnatchResult.message);
        return null;
      }

      match.pendingSnatch = {
        initiatorSeatIndex: seatIndex,
        targetSeatIndex: msg.targetSeatIndex,
        targetSlotId: pickSlot,
        attemptId,
        snatchedPlayer: targetPlayer,
        compatibleGiveSlotIds,
        expiresAt: Date.now() + NFL11_MYSTERY_CONFIG.snatchWindowSec * 1000,
      };
      return null;
    }

    if (msg.type === 'NFL11_MYSTERY_SNATCH_CONFIRM') {
      const pending = match.pendingSnatch;
      if (!pending || pending.attemptId !== msg.attemptId || pending.initiatorSeatIndex !== seatIndex) {
        return 'No active Snatch awaiting confirmation.';
      }
      if (!pending.compatibleGiveSlotIds.includes(msg.slotKey)) {
        return 'Pick one of your compatible highlighted slots to trade.';
      }
      return finishSnatch(match, seats, pending, msg.slotKey);
    }

    if (msg.type === 'NFL11_MYSTERY_REVEAL_SLOT') {
      if (!NFL11_SLOT_IDS.includes(msg.slotKey)) return 'Invalid lineup slot.';
      if (!seat.revealedSlotIds.includes(msg.slotKey)) {
        seat.revealedSlotIds.push(msg.slotKey);
        const card = seat.slots[msg.slotKey];
        pushLog(match, `${actorName} revealed ${msg.slotKey}${card ? ` (${card.rarity})` : ''}.`);
        maybeRevealHotPlayer(match, seat, actorName);
      }
      return null;
    }

    if (msg.type === 'NFL11_MYSTERY_SHUFFLE') {
      if (seat.shufflesRemaining <= 0) return 'No shuffles remaining.';
      if (match.activeSeatIndex !== seatIndex || seat.drawnCard) {
        return 'Shuffle is only available at the start of your turn.';
      }
      const unrevealed = NFL11_SLOT_IDS.filter((id) => !seat.revealedSlotIds.includes(id));
      const targets = unrevealed.length > 0 ? unrevealed : [...NFL11_SLOT_IDS];
      const nextSlots = cloneNfl11Lineup(seat.slots);
      let count = 0;
      for (const slotId of targets) {
        const cur = nextSlots[slotId];
        if (!cur) continue;
        const needPos = NFL11_SLOT_BY_ID[slotId].eligiblePosition;
        const idx = match.deck.findIndex((c) => c.eligible_positions.includes(needPos));
        if (idx >= 0) {
          const [inc] = match.deck.splice(idx, 1);
          removeOwned(match, cur.player_id);
          match.deck.push(cur);
          nextSlots[slotId] = inc;
          addOwned(match, inc.player_id);
          count += 1;
        }
      }
      if (count === 0) return 'No compatible replacements in deck.';
      seat.slots = nextSlots;
      match.deck = shuffleArray(match.deck);
      seat.shufflesRemaining -= 1;
      pushLog(match, `${actorName} shuffled ${count} Starting 11 cards.`);
      advanceMysteryTurn(match, seats);
      return null;
    }

    if (msg.type === 'NFL11_MYSTERY_DRAW') {
      if (match.activeSeatIndex !== seatIndex) return 'Wait for your turn.';
      if (seat.drawnCard) return 'Place or discard your drawn card first.';
      if (match.deck.length === 0) {
        endNfl11Match(match, seats, null, 'Draft deck empty! Final standings locked.');
        return null;
      }
      seat.drawnCard = match.deck.shift()!;
      seat.pickedFromDiscardId = null;
      pushLog(match, `${actorName} drew a card.`);
      return null;
    }

    if (msg.type === 'NFL11_MYSTERY_TAKE_DISCARD') {
      if (match.activeSeatIndex !== seatIndex) return 'Wait for your turn.';
      if (seat.drawnCard) return 'Place or discard your drawn card first.';
      if (match.discardPile.length === 0) return 'Discard pile is empty.';
      const card = match.discardPile.pop()!;
      seat.drawnCard = card;
      seat.pickedFromDiscardId = card.player_id;
      pushLog(match, `${actorName} picked ${card.player_name} from discard.`);
      return null;
    }

    if (msg.type === 'NFL11_MYSTERY_PLACE_DRAWN') {
      if (match.activeSeatIndex !== seatIndex) return 'Not your turn.';
      const incoming = seat.drawnCard;
      if (!incoming) return 'Draw a card first.';
      const res = tryReplaceOrInsertInSlot(seat.slots, incoming, msg.slotKey);
      if (!res.ok) return res.reason;

      if (res.displaced) {
        removeOwned(match, res.displaced.player_id);
        if (res.displaced.is_active) match.discardPile.push(res.displaced);
      }
      seat.slots = res.nextSlots;
      addOwned(match, incoming.player_id);
      if (!seat.revealedSlotIds.includes(msg.slotKey)) seat.revealedSlotIds.push(msg.slotKey);
      seat.drawnCard = null;
      seat.pickedFromDiscardId = null;
      pushLog(match, `${actorName} placed ${incoming.player_name} at ${msg.slotKey}.`);
      maybeRevealHotPlayer(match, seat, actorName);
      advanceMysteryTurn(match, seats);
      return null;
    }

    if (msg.type === 'NFL11_MYSTERY_DISCARD_DRAWN') {
      if (match.activeSeatIndex !== seatIndex) return 'Not your turn.';
      if (!seat.drawnCard) return 'No drawn card to discard.';
      if (seat.pickedFromDiscardId === seat.drawnCard.player_id) {
        return 'Cards picked from discard must be placed into a compatible slot.';
      }
      match.discardPile.push(seat.drawnCard);
      pushLog(match, `${actorName} discarded ${seat.drawnCard.player_name}.`);
      seat.drawnCard = null;
      seat.pickedFromDiscardId = null;
      advanceMysteryTurn(match, seats);
      return null;
    }

    return 'Unsupported action for NFL Mystery Mode.';
  }

  // ---------------- AUCTION MODE ----------------
  if (match.mode === 'AUCTION') {
    if (msg.type === 'NFL11_AUCTION_ROULETTE_ACTIVATE') {
      if (seat.rouletteUsed) return 'Transfer Roulette already used.';
      if (seat.rouletteSessionId) return 'Choose one of your Roulette options first.';
      if (seat.coins < NFL11_AUCTION_CONFIG.rouletteCost) {
        return `Need ${NFL11_AUCTION_CONFIG.rouletteCost} coins for Transfer Roulette.`;
      }
      if (match.deck.length < NFL11_AUCTION_CONFIG.rouletteOptionCount) {
        return 'Not enough players left in draft pool.';
      }
      seat.coins -= NFL11_AUCTION_CONFIG.rouletteCost;
      seat.rouletteOptions = shuffleArray(match.deck).slice(0, NFL11_AUCTION_CONFIG.rouletteOptionCount);
      seat.rouletteSessionId = `nfl-roul-${crypto.randomBytes(4).toString('hex')}`;
      pushLog(match, `${actorName} spun Transfer Roulette (-${NFL11_AUCTION_CONFIG.rouletteCost}c).`);
      return null;
    }

    if (msg.type === 'NFL11_AUCTION_ROULETTE_CONFIRM') {
      if (!seat.rouletteSessionId || seat.rouletteSessionId !== msg.sessionId) {
        return 'Roulette session expired.';
      }
      const chosen = seat.rouletteOptions?.find((o) => o.player_id === msg.playerId);
      if (!chosen) return 'Player not in your Roulette options.';
      const res = tryReplaceOrInsertInSlot(seat.slots, chosen, msg.slotKey);
      if (!res.ok) return res.reason;

      match.deck = match.deck.filter((c) => c.player_id !== chosen.player_id);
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

    if (msg.type === 'NFL11_AUCTION_PICK_DECK') {
      if (match.auctionActiveLot) return 'An auction lot is already active.';
      if (match.auctionNominatorSeatIndex !== seatIndex) return 'Wait for your nomination turn.';
      if (match.deck.length === 0) {
        endNfl11Match(match, seats, null, 'Auction pool exhausted! Final standings locked.');
        return null;
      }
      const player = match.deck.shift()!;
      openAuctionLot(match, seats, player, 'DECK', marketPrice(match, player), seatIndex);
      pushLog(match, `${actorName} put ${player.player_name} (${player.rarity}) on the block!`);
      return null;
    }

    if (msg.type === 'NFL11_AUCTION_NOMINATE') {
      if (match.auctionActiveLot) return 'An auction lot is already active.';
      if (match.auctionNominatorSeatIndex !== seatIndex) return 'Wait for your nomination turn.';

      const deckIdx = match.deck.findIndex((p) => p.player_id === msg.playerId);
      if (deckIdx >= 0) {
        const [player] = match.deck.splice(deckIdx, 1);
        const minOpen = marketPrice(match, player);
        const openBid =
          typeof msg.openingBid === 'number' && msg.openingBid >= minOpen
            ? Math.min(seat.coins, Math.round(msg.openingBid))
            : minOpen;
        openAuctionLot(match, seats, player, 'MARKET', Math.max(minOpen, openBid), seatIndex);
        pushLog(match, `${actorName} nominated ${player.player_name}!`);
        return null;
      }
      const dIdx = match.auctionDiscardMarket.findIndex((l) => l.player.player_id === msg.playerId);
      if (dIdx >= 0) {
        const listing = match.auctionDiscardMarket.splice(dIdx, 1)[0];
        const openBid =
          typeof msg.openingBid === 'number' && msg.openingBid >= listing.minPrice
            ? Math.min(seat.coins, Math.round(msg.openingBid))
            : listing.minPrice;
        openAuctionLot(match, seats, listing.player, 'DISCARD', Math.max(listing.minPrice, openBid), seatIndex);
        pushLog(match, `${actorName} nominated discarded player ${listing.player.player_name}!`);
        return null;
      }
      return 'Player is not available in market or discard listings.';
    }

    if (msg.type === 'NFL11_AUCTION_PLACE_BID') {
      const lot = match.auctionActiveLot;
      if (!lot || lot.phase !== 'BIDDING') return 'No active lot.';
      if (lot.activeBidderSeatIndex !== seatIndex) return 'Wait for your bidding turn.';
      const minAllowed = lot.highestBidderSeat === null ? lot.basePrice : lot.currentBid + lot.minIncrement;
      const amount = Math.round(msg.amount);
      if (!Number.isFinite(amount) || amount < minAllowed) return `Minimum bid is ${minAllowed}c.`;
      if (amount > seat.coins) return `Insufficient coins (${seat.coins} left).`;

      lot.currentBid = amount;
      lot.highestBidderSeat = seatIndex;
      lot.highestBidderName = actorName;
      lot.bidHistory.push({ seatIndex, displayName: actorName, amount, timestamp: Date.now() });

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

    if (msg.type === 'NFL11_AUCTION_PASS_BID') {
      const lot = match.auctionActiveLot;
      if (!lot || lot.phase !== 'BIDDING') return 'No active lot.';
      if (lot.activeBidderSeatIndex !== seatIndex) return 'Wait for your bidding turn.';
      if (!lot.passedSeatIndices.includes(seatIndex)) lot.passedSeatIndices.push(seatIndex);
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

    if (msg.type === 'NFL11_AUCTION_ASSIGN_LOT') {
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
      match.auctionActiveLot = null;
      match.auctionNominatorSeatIndex = nextSeatIndexInOrder(seats, match.auctionNominatorSeatIndex);
      match.activeSeatIndex = match.auctionNominatorSeatIndex;
      match.turnNumber += 1;
      match.turnStartedAt = Date.now();
      pushLog(match, `${actorName} assigned ${lot.player.player_name} to ${msg.slotKey}.`);
      return null;
    }
  }

  return 'Action not supported in this NFL mode.';
}

export function executeNfl11BotStep(
  match: InternalNfl11Match,
  seats: readonly Nfl11SeatMeta[],
  botSeatIndex: number
) {
  if (match.status !== 'PLAYING') return;
  const seat = match.seatStates[botSeatIndex];
  if (!seat) return;
  const botName = seats.find((s) => s.seatIndex === botSeatIndex)?.displayName ?? 'Bot';

  if (match.mode === 'MYSTERY' && seat.revealedSlotIds.length < NFL11_SLOT_IDS.length) {
    const hidden = NFL11_SLOT_IDS.find((id) => !seat.revealedSlotIds.includes(id));
    if (hidden) {
      seat.revealedSlotIds.push(hidden);
      maybeRevealHotPlayer(match, seat, botName);
    }
  }

  // Activate ready power cards
  const statuses = evaluateNfl11PowerCards(
    seat.slots,
    seat.activatedPowerIds,
    match.designatedProBowlSeason
  );
  for (const st of statuses) {
    if (!st.canActivate) continue;
    const def = NFL11_POWER_CARD_BY_ID[st.id];
    if (def.category === 'BONUS') {
      handleNfl11Action(match, seats, botSeatIndex, {
        type: 'NFL11_ACTIVATE_BONUS_POWER',
        powerId: st.id,
      });
    } else if (st.id === 'CLUBSIDE' || st.id === 'GOLDEN_GRIDIRON') {
      const leg = getAvailableLegends(match)[0];
      if (!leg) continue;
      const slots = findReplaceableSlotIds(seat.slots, leg);
      const bestSlot = slots.sort(
        (a, b) => (seat.slots[a]?.base_points ?? 0) - (seat.slots[b]?.base_points ?? 0)
      )[0];
      if (bestSlot) {
        handleNfl11Action(match, seats, botSeatIndex, {
          type: 'NFL11_EXECUTE_TRADE_POWER',
          powerId: st.id,
          slotKey: bestSlot,
          legendId: leg.player_id,
        });
      }
    }
  }

  const sc = calculateNfl11Score(seat.slots, seat.activatedPowerIds, seat.hotPlayer, match.targetScore);
  if (sc.canFinishMatch) {
    handleNfl11Action(match, seats, botSeatIndex, { type: 'NFL11_CALL_FINISH' });
    return;
  }

  if (match.mode === 'MYSTERY') {
    if (match.activeSeatIndex !== botSeatIndex) return;
    if (!seat.drawnCard) {
      const err = handleNfl11Action(match, seats, botSeatIndex, { type: 'NFL11_MYSTERY_DRAW' });
      if (err) return;
    }
    const card = seat.drawnCard;
    if (!card) return;
    const compatible = findReplaceableSlotIds(seat.slots, card);
    const isHot = seat.hotPlayer?.franchise_id && card.franchise_id === seat.hotPlayer.franchise_id;
    const bestSlot = compatible
      .filter((id) => {
        const cur = seat.slots[id];
        if (!cur) return true;
        if (cur.is_legend) return false;
        if (isHot && cur.franchise_id !== seat.hotPlayer?.franchise_id && cur.base_points <= card.base_points + 2) {
          return true;
        }
        return card.base_points > cur.base_points;
      })
      .sort((a, b) => (seat.slots[a]?.base_points ?? 0) - (seat.slots[b]?.base_points ?? 0))[0];

    if (bestSlot) {
      handleNfl11Action(match, seats, botSeatIndex, { type: 'NFL11_MYSTERY_PLACE_DRAWN', slotKey: bestSlot });
    } else if (seat.pickedFromDiscardId === card.player_id && compatible[0]) {
      handleNfl11Action(match, seats, botSeatIndex, { type: 'NFL11_MYSTERY_PLACE_DRAWN', slotKey: compatible[0] });
    } else {
      handleNfl11Action(match, seats, botSeatIndex, { type: 'NFL11_MYSTERY_DISCARD_DRAWN' });
    }
    return;
  }

  const lot = match.auctionActiveLot;
  if (!lot) {
    if (match.auctionNominatorSeatIndex !== botSeatIndex) return;
    // Prefer nominating an affordable Hot teammate while the lineup still needs one
    const hotFranchise = seat.hotPlayer?.franchise_id;
    const teammates = NFL11_SLOT_IDS.filter((id) => seat.slots[id]?.franchise_id === hotFranchise).length;
    const hotTeammate =
      hotFranchise && teammates < match.requiredHotTeammates
        ? match.deck.find((p) => p.franchise_id === hotFranchise && marketPrice(match, p) <= seat.coins)
        : undefined;
    if (hotTeammate) {
      handleNfl11Action(match, seats, botSeatIndex, {
        type: 'NFL11_AUCTION_NOMINATE',
        playerId: hotTeammate.player_id,
        openingBid: marketPrice(match, hotTeammate),
      });
    } else {
      handleNfl11Action(match, seats, botSeatIndex, { type: 'NFL11_AUCTION_PICK_DECK' });
    }
    return;
  }

  if (lot.phase === 'ASSIGN_SLOT' && lot.winnerSeatIndex === botSeatIndex) {
    const slot = findReplaceableSlotIds(seat.slots, lot.player).sort(
      (a, b) => (seat.slots[a]?.base_points ?? 0) - (seat.slots[b]?.base_points ?? 0)
    )[0];
    if (slot) {
      handleNfl11Action(match, seats, botSeatIndex, { type: 'NFL11_AUCTION_ASSIGN_LOT', slotKey: slot });
    }
    return;
  }

  if (lot.phase === 'BIDDING' && lot.activeBidderSeatIndex === botSeatIndex) {
    const nextBid = lot.highestBidderSeat === null ? lot.basePrice : lot.currentBid + lot.minIncrement;
    const isHot = seat.hotPlayer?.franchise_id && lot.player.franchise_id === seat.hotPlayer.franchise_id;
    const maxWilling =
      (lot.player.rarity === 'ELITE' ? 320 : lot.player.rarity === 'GOLD' ? 210 : 120) +
      (isHot ? 120 : 0);
    if (nextBid <= seat.coins && nextBid <= maxWilling && Math.random() < 0.72) {
      handleNfl11Action(match, seats, botSeatIndex, { type: 'NFL11_AUCTION_PLACE_BID', amount: nextBid });
    } else {
      handleNfl11Action(match, seats, botSeatIndex, { type: 'NFL11_AUCTION_PASS_BID' });
    }
  }
}

/** Only the two managers of a Snatch see which cards changed hands. */
function snatchResultFor(result: Nfl11SnatchResult | null, viewerSeat: number): Nfl11SnatchResult | null {
  if (!result || result.initiatorSeatIndex === viewerSeat || result.targetSeatIndex === viewerSeat) return result;
  return { ...result, snatchedPlayer: undefined, givenPlayer: undefined };
}

export function buildNfl11MatchSnapshot(
  match: InternalNfl11Match,
  seats: readonly Nfl11SeatMeta[],
  viewerSeatIndex: number,
  includeMarket = true
): Nfl11MatchSnapshot {
  const viewer = match.seatStates[viewerSeatIndex] ?? match.seatStates[seats[0]?.seatIndex ?? 0];
  const isEnded = match.status === 'ENDED';

  const mySlots: Nfl11LineupSlots = { ...viewer.slots };
  if (match.mode === 'MYSTERY' && !isEnded) {
    const rev = new Set(viewer.revealedSlotIds);
    for (const id of NFL11_SLOT_IDS) {
      if (!rev.has(id) && mySlots[id]) {
        mySlots[id] = buildHiddenPlaceholderPlayer(id);
      }
    }
  }

  const realPower = evaluateNfl11PowerCards(viewer.slots, viewer.activatedPowerIds, match.designatedProBowlSeason);
  const displayPower =
    match.mode === 'MYSTERY' && !isEnded
      ? evaluateNfl11PowerCards(mySlots, viewer.activatedPowerIds, match.designatedProBowlSeason).map((m, i) => ({
          ...m,
          canActivate: m.canActivate && realPower[i].canActivate,
        }))
      : realPower;

  const myScore = calculateNfl11Score(viewer.slots, viewer.activatedPowerIds, viewer.hotPlayer, match.targetScore);
  const activeBonusCount = getActiveBonusPowerCount(viewer);
  const snatchCanActivate =
    match.mode === 'MYSTERY' &&
    !viewer.snatchUsed &&
    viewer.hotPlayerRevealed &&
    activeBonusCount >= NFL11_SNATCH_REQUIRED_BONUS_POWERS &&
    !match.pendingSnatch;

  const snatchButtonState: 'LOCKED' | 'PROGRESS' | 'READY' | 'USED' = viewer.snatchUsed
    ? 'USED'
    : snatchCanActivate
    ? 'READY'
    : activeBonusCount > 0 || viewer.hotPlayerRevealed
    ? 'PROGRESS'
    : 'LOCKED';

  const pendingForViewer: Nfl11SnatchPending | null =
    match.pendingSnatch && match.pendingSnatch.initiatorSeatIndex === viewer.seatIndex
      ? {
          attemptId: match.pendingSnatch.attemptId,
          targetSeatIndex: match.pendingSnatch.targetSeatIndex,
          targetName:
            seats.find((s) => s.seatIndex === match.pendingSnatch!.targetSeatIndex)?.displayName ??
            'Opponent',
          snatchedPlayer: match.pendingSnatch.snatchedPlayer,
          compatibleGiveSlotIds: [...match.pendingSnatch.compatibleGiveSlotIds],
          expiresAt: match.pendingSnatch.expiresAt,
        }
      : null;

  const seatSummaries: Nfl11SeatSummary[] = seats.map((meta) => {
    const s = match.seatStates[meta.seatIndex];
    const sc = calculateNfl11Score(s.slots, s.activatedPowerIds, s.hotPlayer, match.targetScore);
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
      activatedBonusPowerCount: getActiveBonusPowerCount(s),
      legendsCount: s.acquiredLegends.length,
      coins: match.mode === 'AUCTION' ? s.coins : undefined,
      canFinish: sc.canFinishMatch,
    };
  });

  const revealedSquads: Nfl11MatchRevealedSquad[] | null = isEnded
    ? seats
        .map((meta) => {
          const s = match.seatStates[meta.seatIndex];
          const sc = calculateNfl11Score(s.slots, s.activatedPowerIds, s.hotPlayer, match.targetScore);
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
    kind: 'nfl11',
    mode: match.mode,
    league: 'NFL',
    designatedProBowlSeason: match.designatedProBowlSeason,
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
    myPowerStatuses: displayPower,
    myScore,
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
              match.discardPile.length > 0 ? match.discardPile[match.discardPile.length - 1] : null,
            discardCount: match.discardPile.length,
            deckCount: match.deck.length,
            phase: viewer.drawnCard ? 'SWAP_OR_DISCARD' : 'DRAW',
            shufflesRemaining: viewer.shufflesRemaining,
            snatch: {
              myUsed: viewer.snatchUsed,
              requiredBonusPowers: NFL11_SNATCH_REQUIRED_BONUS_POWERS,
              activeBonusPowerCount: activeBonusCount,
              canActivate: snatchCanActivate,
              buttonState: snatchButtonState,
              pending: pendingForViewer,
              latestResult: snatchResultFor(match.latestSnatchResult, viewer.seatIndex),
            },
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
            marketVersion: getNfl11MarketVersion(match),
            marketUnchanged: !includeMarket,
            marketListings: includeMarket ? listMarket(match) : [],
            marketTakenIds: listTakenIds(match),
            discardMarket: match.auctionDiscardMarket,
            deckCount: match.deck.length,
            rouletteUsed: viewer.rouletteUsed,
            rouletteCost: NFL11_AUCTION_CONFIG.rouletteCost,
            rouletteOptions: viewer.rouletteOptions,
            rouletteSessionId: viewer.rouletteSessionId,
          }
        : null,
    revealedSquads,
    logs: match.logs,
  };
}
