import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isDevUiEnabled } from '../config/testingConfig';
import {
  FORMATIONS,
  FormationSpec,
  LeagueName,
  PlayerCard,
  Position,
  getLeagueCatalog,
  drawNextFormation,
  resolveFormation,
} from '../data/gddData';
import { AUCTION_MODE_DEF } from '../data/gameModesRegistry';
import { POWER_CARD_BY_ID } from '../data/powerCardsRegistry';
import {
  getCardRarityKey,
  getHotTeammateGroupKey,
  getHotTeammateGroupLabel,
  isLegendCard,
} from '../data/playerMetadata';
import {
  AUCTION_BID_INCREMENT,
  AUCTION_BID_TURN_SECONDS,
  AUCTION_DEFAULT_CONFIG,
  getPlayerDirectPurchasePrice,
  getPlayerMarketPrice,
  getPlayerMinDiscardPrice,
  normalizeAuctionNominations,
  type AuctionModeConfig,
} from '../config/auctionConfig';
import {
  createBalancedAuctionStartingXIs,
  getMatchRng,
  resolveMatchVictory,
  scoreSinglePlayerSquad,
  shuffleWithRng,
  signedModePenalty,
} from '../engine/matchEngine';
import { extractSlotPositionFromKey } from '../engine/objectiveValidators';
import {
  activateBonusPowerCard,
  buildUnavailablePool,
  createInitialMatchPowerState,
  executeLegendaryTradePower,
  getAllEligibleLegendsForPool,
  getMatchingLegendsForReplacement,
  shouldRestrictLegendsToSelectedLeague,
  shouldRestrictLegendsToSelectedLeagueForPower,
  type MatchPowerState,
  type MatchUnavailablePool,
} from '../engine/powerCardEngine';
import {
  chooseAuctionBotBidDecision,
  chooseAuctionBotRegularTurnAction,
  chooseAuctionBotSlotForWonCard,
} from '../engine/auctionBotEngine';
import type {
  AuctionActiveLot,
  AuctionDiscardListing,
  AuctionMarketListing,
  AuctionPurchaseRecord,
  ClientWsMessage,
  MultiplayerRoomSnapshot,
  MultiplayerSeatSummary,
  RoomSeatInfo,
  SoccerMatchPhase,
  SoccerMatchSnapshot,
} from '../types/multiplayer';
import type { GameSettings } from '../utils/gameSettings';
import { AuctionModeArena } from './AuctionModeArena';
import { stabilizeMarketListings } from '../utils/auctionMarketIndex';
import { CARTOON_BOT_NAMES } from '../utils/botNames';
import {
  clearSoloAuctionResume,
  loadSoloAuctionResume,
  saveSoloAuctionResume,
} from '../utils/soloAuctionStore';

export interface SinglePlayerAuctionSessionProps {
  league: LeagueName;
  playerCount: number;
  initialFormation: FormationSpec;
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onOpenSettings: () => void;
  onOpenProfile: () => void;
  onLeaveToSetup: () => void;
  onReturnHome: () => void;
  browserFs: boolean;
  externalPaused?: boolean;
  /** Restore the localStorage match when this session is a refresh of the same setup. */
  resumeSaved?: boolean;
}

const POSITIONS: Position[] = ['GK', 'DEF', 'MID', 'ATK'];

const SP_AUCTION_BOT_NAMES = [...CARTOON_BOT_NAMES];

interface LocalSeatMatchState {
  formationId: string;
  pitchSlots: Record<string, PlayerCard | null>;
  powerState: MatchPowerState;
  coins: number;
  directPurchaseUsed?: boolean;
}

interface LocalAuctionMatchState {
  status: 'PLAYING' | 'ENDED';
  matchNumber: number;
  league: LeagueName;
  config: AuctionModeConfig;
  specialCard: PlayerCard | null;
  turnNumber: number;
  phase: SoccerMatchPhase;
  finishReason: string | null;
  callerSeat: number | null;
  winnerSeat: number | null;
  seats: RoomSeatInfo[];
  seatMatches: Record<number, LocalSeatMatchState>;
  auctionDecks: Record<Position, PlayerCard[]>;
  nominatorSeatIndex: number;
  pendingNextRegularTurnSeatIndex: number | null;
  activeLot: AuctionActiveLot | null;
  lotCounter: number;
  discardMarket: AuctionDiscardListing[];
  pendingDiscardBidQueue: AuctionDiscardListing[];
  retiredAthleteIds: string[];
  retiredNames: string[];
  ownershipByAthleteId: Record<string, number>;
  purchasedThisTurn: boolean;
  purchaseHistory: AuctionPurchaseRecord[];
  lockedSeats: number[];
  nominationsUsedBySeat?: Record<number, number>;
  logs: string[];
}

function buildLocalUnavailablePool(
  state: LocalAuctionMatchState,
  includeSelfSeat: number | null
): MatchUnavailablePool {
  const cards: PlayerCard[] = [];
  if (state.specialCard) cards.push(state.specialCard);
  for (const seat of state.seats) {
    if (includeSelfSeat !== null && seat.seatIndex !== includeSelfSeat) {
      // Include all other seats always
    }
    const sm = state.seatMatches[seat.seatIndex];
    if (!sm) continue;
    Object.values(sm.pitchSlots).forEach((c) => {
      if (c) cards.push(c);
    });
  }
  if (state.activeLot) cards.push(state.activeLot.player);
  for (const d of state.discardMarket) {
    cards.push(d.player);
  }
  const pool = buildUnavailablePool(cards);
  for (const id of state.retiredAthleteIds) {
    pool.athleteIds.add(id);
  }
  for (const name of state.retiredNames) {
    pool.normalizedNames.add(name);
  }
  return pool;
}

function isCardRetiredOrOwned(state: LocalAuctionMatchState, card: PlayerCard): boolean {
  if (card.athleteId in state.ownershipByAthleteId) return true;
  const norm = card.name.trim().toLowerCase();
  if (
    state.specialCard &&
    (card.athleteId === state.specialCard.athleteId ||
      norm === state.specialCard.name.trim().toLowerCase())
  ) {
    return true;
  }
  return (
    state.retiredAthleteIds.includes(card.athleteId) || state.retiredNames.includes(norm)
  );
}

function retireCard(state: LocalAuctionMatchState, card: PlayerCard): void {
  if (!state.retiredAthleteIds.includes(card.athleteId)) {
    state.retiredAthleteIds = [...state.retiredAthleteIds, card.athleteId];
  }
  const norm = card.name.trim().toLowerCase();
  if (!state.retiredNames.includes(norm)) {
    state.retiredNames = [...state.retiredNames, norm];
  }
}

function getLocalAuctionMinCardPrice(config: AuctionModeConfig): number {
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

function getActiveLocalSeatIndices(state: LocalAuctionMatchState): number[] {
  return state.seats
    .map((s) => s.seatIndex)
    .filter((idx) => !state.lockedSeats.includes(idx));
}

function findNextActiveLocalNominator(
  state: LocalAuctionMatchState,
  afterSeatIndex: number
): number {
  const activeSeats = getActiveLocalSeatIndices(state);
  if (activeSeats.length === 0) return afterSeatIndex;
  const ordered = state.seats.map((s) => s.seatIndex);
  const startPos = ordered.indexOf(afterSeatIndex);
  const baseOffset = startPos >= 0 ? startPos + 1 : 0;
  for (let step = 0; step < ordered.length; step++) {
    const candidate = ordered[(baseOffset + step) % ordered.length];
    if (activeSeats.includes(candidate)) return candidate;
  }
  return activeSeats[0];
}

function addToLocalSharedOpenDiscard(
  next: LocalAuctionMatchState,
  listing: AuctionDiscardListing
): void {
  for (const pos of POSITIONS) {
    next.auctionDecks[pos] = next.auctionDecks[pos].filter(
      (c) => c.athleteId !== listing.player.athleteId
    );
  }
  const existingIdx = next.discardMarket.findIndex(
    (d) => d.player.athleteId === listing.player.athleteId
  );
  if (existingIdx >= 0) {
    next.discardMarket = next.discardMarket.map((d, i) => (i === existingIdx ? listing : d));
  } else {
    next.discardMarket = [listing, ...next.discardMarket];
  }
}

function hasAnyAffordableDeckCard(state: LocalAuctionMatchState): boolean {
  const activeSeatIndices = getActiveLocalSeatIndices(state);
  const hasDeck = POSITIONS.some((pos) =>
    state.auctionDecks[pos].some((candidate) => {
      if (isLegendCard(candidate)) return false;
      if (isCardRetiredOrOwned(state, candidate)) return false;
      const price = getPlayerMarketPrice(candidate, state.config);
      return activeSeatIndices.some((idx) => (state.seatMatches[idx]?.coins ?? 0) >= price);
    })
  );
  if (hasDeck) return true;
  return state.discardMarket.some((d) =>
    activeSeatIndices.some((idx) => (state.seatMatches[idx]?.coins ?? 0) >= d.minPrice)
  );
}

function createInitialLocalAuctionState(
  league: LeagueName,
  playerCount: number,
  initialFormation: FormationSpec,
  matchNumber: number
): LocalAuctionMatchState {
  const rng = getMatchRng();
  const clampedCount = Math.max(2, Math.min(5, Math.round(playerCount)));
  const botNames = shuffleWithRng(SP_AUCTION_BOT_NAMES, rng);

  const otherFormations = shuffleWithRng(
    FORMATIONS.filter((f) => f.id !== initialFormation.id),
    rng
  );
  const seatFormations: FormationSpec[] = [
    initialFormation,
    ...Array.from(
      { length: Math.max(0, clampedCount - 1) },
      (_, idx) => otherFormations[idx % otherFormations.length]
    ),
  ];

  const seats: RoomSeatInfo[] = Array.from({ length: clampedCount }, (_, idx) => ({
    seatIndex: idx,
    playerId: idx === 0 ? 'local-human' : `local-bot-${idx}`,
    displayName: idx === 0 ? 'You' : botNames[(idx - 1) % botNames.length],
    isHost: idx === 0,
    isBot: idx > 0,
    connected: true,
    ready: true,
    formationId: seatFormations[idx].id,
  }));

  const leagueCatalog = getLeagueCatalog(league, false).filter((c) => !isLegendCard(c));
  const groupFreq = new Map<string, number>();
  leagueCatalog.forEach((c) => {
    const gKey = getHotTeammateGroupKey(c);
    groupFreq.set(gKey, (groupFreq.get(gKey) ?? 0) + 1);
  });
  const minGroupSize = league === 'World Cup' ? 8 : 4;
  const eligibleSpecial = leagueCatalog.filter((c) => (groupFreq.get(getHotTeammateGroupKey(c)) ?? 0) >= minGroupSize);
  const specialPool = eligibleSpecial.length > 0 ? eligibleSpecial : leagueCatalog;
  const specialCard =
    specialPool.length > 0
      ? specialPool[Math.floor(rng() * specialPool.length)]
      : leagueCatalog[0] ?? null;

  const { pitchSlotsBySeat, remainingPool } = createBalancedAuctionStartingXIs({
    league,
    formations: seatFormations,
    excludedSpecialCard: specialCard,
    rng,
  });

  const config: AuctionModeConfig = {
    ...AUCTION_DEFAULT_CONFIG,
    rarityPrices: { ...AUCTION_DEFAULT_CONFIG.rarityPrices },
  };

  const ownershipByAthleteId: Record<string, number> = {};
  const seatMatches: Record<number, LocalSeatMatchState> = {};
  seats.forEach((s, orderIdx) => {
    const slots = pitchSlotsBySeat[orderIdx] ?? {};
    Object.values(slots).forEach((c) => {
      if (c) ownershipByAthleteId[c.athleteId] = s.seatIndex;
    });
    seatMatches[s.seatIndex] = {
      formationId: seatFormations[orderIdx].id,
      pitchSlots: slots,
      powerState: createInitialMatchPowerState(),
      coins: config.startingCoins,
      directPurchaseUsed: false,
    };
  });

  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const auctionDecks: Record<Position, PlayerCard[]> = { GK: [], DEF: [], MID: [], ATK: [] };
  for (const card of shuffleWithRng(remainingPool, rng)) {
    if (isLegendCard(card)) continue;
    const norm = card.name.trim().toLowerCase();
    if (seenIds.has(card.athleteId) || seenNames.has(norm)) continue;
    seenIds.add(card.athleteId);
    seenNames.add(norm);
    auctionDecks[card.position].push(card);
  }

  return {
    status: 'PLAYING',
    matchNumber,
    league,
    config,
    specialCard,
    turnNumber: 1,
    phase: 'DRAW',
    finishReason: null,
    callerSeat: null,
    winnerSeat: null,
    seats,
    seatMatches,
    auctionDecks,
    nominatorSeatIndex: 0,
    pendingNextRegularTurnSeatIndex: null,
    activeLot: null,
    lotCounter: 0,
    discardMarket: [],
    pendingDiscardBidQueue: [],
    retiredAthleteIds: [],
    retiredNames: [],
    ownershipByAthleteId,
    purchasedThisTurn: false,
    purchaseHistory: [],
    lockedSeats: [],
    nominationsUsedBySeat: {},
    logs: [
      `Auction Mode${isDevUiEnabled() ? ' (Single Player Test)' : ''} started in ${league}! Hot Player: ${specialCard?.name ?? 'TBD'} (${getHotTeammateGroupLabel(specialCard)}). Starting coins: ${config.startingCoins}. Click a lit position deck (GK/DEF/MID/ATT) to browse & buy from the Player Market!`,
    ],
  };
}

function finishLocalMatch(
  next: LocalAuctionMatchState,
  endPhase: SoccerMatchPhase,
  callerSeat: number | null,
  reason: string
): void {
  next.status = 'ENDED';
  next.phase = endPhase;
  next.callerSeat = callerSeat;
  next.finishReason = reason;
  next.activeLot = null;

  const finishType = endPhase === 'ENDED_EMPTY_DECK' ? ('EMPTY_DECK' as const) : ('FINAL_WHISTLE' as const);
  const pool = buildLocalUnavailablePool(next, null);
  const eliminatedSet = new Set<number>(next.lockedSeats);
  let bestSeat = callerSeat ?? 0;
  let bestScore = -Infinity;
  let bestNonEliminatedSeat: number | null = null;
  let bestNonEliminatedScore = -Infinity;

  for (const seat of next.seats) {
    const sm = next.seatMatches[seat.seatIndex];
    const scored = scoreSinglePlayerSquad({
      mode: AUCTION_MODE_DEF,
      league: next.league,
      pitchSlots: sm.pitchSlots,
      formation: resolveFormation(sm.formationId),
      specialCard: next.specialCard,
      powerState: sm.powerState,
      isCaller: callerSeat === seat.seatIndex,
      finishType,
      unavailablePool: pool,
      hotPlayerUnlocked: true,
    });
    if (scored.totalMatchPoints > bestScore) {
      bestScore = scored.totalMatchPoints;
      bestSeat = seat.seatIndex;
    }
    if (!eliminatedSet.has(seat.seatIndex) && scored.totalMatchPoints > bestNonEliminatedScore) {
      bestNonEliminatedScore = scored.totalMatchPoints;
      bestNonEliminatedSeat = seat.seatIndex;
    }
  }
  next.winnerSeat =
    callerSeat !== null && !eliminatedSet.has(callerSeat)
      ? callerSeat
      : bestNonEliminatedSeat ?? bestSeat;
}

function findNextClockwiseLocalBidder(
  state: LocalAuctionMatchState,
  lot: AuctionActiveLot,
  afterSeatIndex: number
): number | null {
  const totalSeats = state.seats.length;
  if (totalSeats === 0) return null;
  const startPos = state.seats.findIndex((s) => s.seatIndex === afterSeatIndex);
  for (let offset = 1; offset <= totalSeats; offset++) {
    const idx = ((startPos >= 0 ? startPos : -1) + offset) % totalSeats;
    const candidateSeat = state.seats[idx].seatIndex;
    if (state.lockedSeats.includes(candidateSeat)) continue;
    if (!lot.eligibleSeatIndices.includes(candidateSeat)) continue;
    if (lot.passedSeatIndices.includes(candidateSeat)) continue;
    if (candidateSeat === lot.highestBidderSeat) continue;
    return candidateSeat;
  }
  return null;
}

function getLocalMinAvailablePrice(state: LocalAuctionMatchState): number {
  let minPrice = Infinity;
  for (const pos of POSITIONS) {
    for (const c of state.auctionDecks[pos]) {
      if (isLegendCard(c) || isCardRetiredOrOwned(state, c)) continue;
      const p = getPlayerMarketPrice(c, state.config);
      if (p < minPrice) minPrice = p;
    }
  }
  for (const d of state.discardMarket) {
    if (d.player.athleteId in state.ownershipByAthleteId) continue;
    if (d.minPrice < minPrice) minPrice = d.minPrice;
  }
  return Number.isFinite(minPrice) ? minPrice : getLocalAuctionMinCardPrice(state.config);
}

function evaluateLocalBankruptcyForSeat(
  next: LocalAuctionMatchState,
  seatIndex: number,
  forceWithoutReadyPowerGrace = false
): boolean {
  if (next.status !== 'PLAYING') return false;
  if (next.lockedSeats.includes(seatIndex)) return false;

  if (
    next.activeLot &&
    next.activeLot.phase === 'ASSIGN_SLOT' &&
    next.activeLot.winnerSeatIndex === seatIndex
  ) {
    return false;
  }

  const sm = next.seatMatches[seatIndex];
  if (!sm) return false;
  const minCardPrice = getLocalMinAvailablePrice(next);
  if (sm.coins >= minCardPrice) return false;

  const pool = buildLocalUnavailablePool(next, seatIndex);
  const scored = scoreSinglePlayerSquad({
    mode: AUCTION_MODE_DEF,
    league: next.league,
    pitchSlots: sm.pitchSlots,
    formation: resolveFormation(sm.formationId),
    specialCard: next.specialCard,
    powerState: sm.powerState,
    isCaller: false,
    finishType: null,
    unavailablePool: pool,
    hotPlayerUnlocked: true,
  });

  if (scored.canCallFinalWhistle) return false;

  if (!forceWithoutReadyPowerGrace) {
    const readyEvals = Object.values(scored.powerEvals).filter((ev) => ev?.status === 'READY');
    const readyBonusPoints = readyEvals.reduce((sum, ev) => sum + (ev?.effectiveBonusPoints ?? 0), 0);
    const hasReadyTradePower = readyEvals.some((ev) => (ev?.tradeGroups?.length ?? 0) > 0);
    const tmCount = scored.metrics.specialTeammatesCount;
    const canPowerPotentiallySave =
      (tmCount >= 3 &&
        (readyBonusPoints > 0 || hasReadyTradePower)) ||
      (tmCount >= 2 && hasReadyTradePower);
    if (canPowerPotentiallySave) {
      return false;
    }
  }

  // Eliminate this manager
  next.lockedSeats = [...next.lockedSeats, seatIndex];
  const seatName = next.seats.find((s) => s.seatIndex === seatIndex)?.displayName ?? 'Manager';
  next.logs = [
    `ELIMINATED! ${seatName} ran out of coins (${sm.coins}C) without meeting objectives and is out of the match.`,
    ...next.logs,
  ].slice(0, 14);

  const hadActiveBiddingLot = Boolean(next.activeLot && next.activeLot.phase === 'BIDDING');
  if (next.activeLot && next.activeLot.phase === 'BIDDING') {
    const filteredEligible = next.activeLot.eligibleSeatIndices.filter((idx) => idx !== seatIndex);
    const filteredPassed = next.activeLot.passedSeatIndices.filter((idx) => idx !== seatIndex);
    const wasHighest = next.activeLot.highestBidderSeat === seatIndex;
    next.activeLot = {
      ...next.activeLot,
      eligibleSeatIndices: filteredEligible,
      passedSeatIndices: filteredPassed,
      highestBidderSeat: wasHighest ? null : next.activeLot.highestBidderSeat,
      highestBidderName: wasHighest ? null : next.activeLot.highestBidderName,
      currentBid: wasHighest ? 0 : next.activeLot.currentBid,
    };
  }

  const remainingActive = getActiveLocalSeatIndices(next);
  if (remainingActive.length === 1) {
    const survivorSeat = remainingActive[0];
    const survivorName =
      next.seats.find((s) => s.seatIndex === survivorSeat)?.displayName ?? 'Manager';
    next.activeLot = null;
    next.logs = [`${survivorName} wins as the Last Manager Standing!`, ...next.logs].slice(0, 14);
    finishLocalMatch(next, 'ENDED_GAME_UP', survivorSeat, 'Last Manager Standing');
    return true;
  }
  if (remainingActive.length === 0) {
    next.activeLot = null;
    finishLocalMatch(next, 'ENDED_EMPTY_DECK', null, 'All Managers Out of Coins');
    return true;
  }

  if (next.nominatorSeatIndex === seatIndex) {
    next.nominatorSeatIndex = findNextActiveLocalNominator(next, seatIndex);
  }

  if (hadActiveBiddingLot && next.activeLot && next.activeLot.phase === 'BIDDING') {
    resolveLocalActiveLotIfReady(next, seatIndex);
  }

  return next.status !== 'PLAYING';
}

function openNextLocalLot(
  next: LocalAuctionMatchState,
  advanceNominatorOnDeckPhase = false
): void {
  if (next.status !== 'PLAYING') return;

  let shouldAdvanceNominator = advanceNominatorOnDeckPhase;
  const skippedLowCoinSeats = new Set<number>();
  let safetyIterations = 0;

  while (next.status === 'PLAYING' && safetyIterations++ < 64) {
    const activeSeatIndices = getActiveLocalSeatIndices(next);
    if (activeSeatIndices.length === 1) {
      finishLocalMatch(next, 'ENDED_GAME_UP', activeSeatIndices[0], 'Last Manager Standing');
      return;
    }
    if (activeSeatIndices.length === 0) {
      finishLocalMatch(next, 'ENDED_EMPTY_DECK', null, 'All Managers Out of Coins');
      return;
    }

    if (next.pendingDiscardBidQueue.length > 0) {
      const [nextDiscard, ...restPending] = next.pendingDiscardBidQueue;
      next.pendingDiscardBidQueue = restPending;
      const card = nextDiscard.player;
      if (isLegendCard(card) || card.athleteId in next.ownershipByAthleteId) {
        continue;
      }
      const discardBasePrice = getPlayerMinDiscardPrice(card, next.config);
      nextDiscard.minPrice = discardBasePrice;
      const excludedSeatIndex = nextDiscard.discardedBySeat;
      const excludedSeatName =
        next.seats.find((s) => s.seatIndex === excludedSeatIndex)?.displayName ?? 'Manager';
      const eligibleSeatIndices = activeSeatIndices.filter((idx) => idx !== excludedSeatIndex);
      const affordableEligible = eligibleSeatIndices.filter(
        (idx) => (next.seatMatches[idx]?.coins ?? 0) >= discardBasePrice
      );
      if (affordableEligible.length === 0) {
        addToLocalSharedOpenDiscard(next, nextDiscard);
        next.logs = [
          `Open Discard: ${card.name} moved to Shared Open Discard (${discardBasePrice}C — no opponent could afford the minimum bid).`,
          ...next.logs,
        ].slice(0, 14);
        continue;
      }
      const autoPassed = eligibleSeatIndices.filter(
        (idx) => (next.seatMatches[idx]?.coins ?? 0) < discardBasePrice
      );
      next.lotCounter += 1;
      const now = Date.now();
      const draftLot: AuctionActiveLot = {
        lotId: `sp-lot-${next.lotCounter}-${card.athleteId}`,
        lotNumber: next.lotCounter,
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
        bidTurnExpiresAt: now + AUCTION_BID_TURN_SECONDS * 1000,
        bidTurnDurationSec: AUCTION_BID_TURN_SECONDS,
        bidHistory: [],
        winnerSeatIndex: null,
        openedAt: now,
        lastBidAt: now,
      };
      const firstBidder = findNextClockwiseLocalBidder(next, draftLot, excludedSeatIndex);
      if (firstBidder === null) {
        addToLocalSharedOpenDiscard(next, nextDiscard);
        continue;
      }
      draftLot.activeBidderSeatIndex = firstBidder;
      next.activeLot = draftLot;
      const firstName =
        next.seats.find((s) => s.seatIndex === firstBidder)?.displayName ?? 'Opponent';
      next.logs = [
        `PLAYER AVAILABLE FOR BID: ${card.name} (${card.position} · ${card.club}) — Min ${discardBasePrice}C! ${firstName}'s turn to Bid or Pass (${excludedSeatName} excluded).`,
        ...next.logs,
      ].slice(0, 14);
      return;
    }

    if (!hasAnyAffordableDeckCard(next)) {
      for (const sIdx of [...activeSeatIndices]) {
        if (evaluateLocalBankruptcyForSeat(next, sIdx, true)) return;
      }
      finishLocalMatch(next, 'ENDED_EMPTY_DECK', null, 'Auction Market Exhausted');
      return;
    }

    next.activeLot = null;
    next.purchasedThisTurn = false;

    if (
      next.pendingNextRegularTurnSeatIndex !== null &&
      next.pendingNextRegularTurnSeatIndex !== undefined
    ) {
      const queuedSeat = next.pendingNextRegularTurnSeatIndex;
      next.pendingNextRegularTurnSeatIndex = null;
      shouldAdvanceNominator = false;
      next.nominatorSeatIndex = next.lockedSeats.includes(queuedSeat)
        ? findNextActiveLocalNominator(next, queuedSeat)
        : queuedSeat;
    } else if (
      shouldAdvanceNominator ||
      next.lockedSeats.includes(next.nominatorSeatIndex)
    ) {
      shouldAdvanceNominator = false;
      next.nominatorSeatIndex = findNextActiveLocalNominator(next, next.nominatorSeatIndex);
    }

    const minCardPrice = getLocalMinAvailablePrice(next);
    const nomCoins = next.seatMatches[next.nominatorSeatIndex]?.coins ?? 0;
    if (nomCoins < minCardPrice) {
      if (evaluateLocalBankruptcyForSeat(next, next.nominatorSeatIndex, true)) return;
      if (next.lockedSeats.includes(next.nominatorSeatIndex)) {
        continue;
      }
      const nomSm = next.seatMatches[next.nominatorSeatIndex];
      const nomScored = nomSm
        ? scoreSinglePlayerSquad({
            mode: AUCTION_MODE_DEF,
            league: next.league,
            pitchSlots: nomSm.pitchSlots,
            formation: resolveFormation(nomSm.formationId),
            specialCard: next.specialCard,
            powerState: nomSm.powerState,
            isCaller: false,
            finishType: null,
            unavailablePool: buildLocalUnavailablePool(next, next.nominatorSeatIndex),
            hotPlayerUnlocked: true,
          })
        : null;
      if (!nomScored?.canCallFinalWhistle && !skippedLowCoinSeats.has(next.nominatorSeatIndex)) {
        skippedLowCoinSeats.add(next.nominatorSeatIndex);
        const canOtherAct = getActiveLocalSeatIndices(next).some(
          (idx) =>
            idx !== next.nominatorSeatIndex && (next.seatMatches[idx]?.coins ?? 0) >= minCardPrice
        );
        if (canOtherAct) {
          next.nominatorSeatIndex = findNextActiveLocalNominator(next, next.nominatorSeatIndex);
          continue;
        }
      }
    }

    if (advanceNominatorOnDeckPhase) {
      const nextMgr =
        next.seats.find((s) => s.seatIndex === next.nominatorSeatIndex)?.displayName ?? 'Manager';
      next.logs = [
        `${nextMgr}'s regular turn — pick a player from a Position Deck or Open Discard to start bidding, use Power Cards, or End Turn.`,
        ...next.logs,
      ].slice(0, 14);
    }
    return;
  }

  if (next.status === 'PLAYING') {
    next.activeLot = null;
    finishLocalMatch(next, 'ENDED_EMPTY_DECK', null, 'Auction Market Exhausted');
  }
}

function completeLocalWonSlotAssignment(
  next: LocalAuctionMatchState,
  seatIndex: number,
  slotKey: string
): string | null {
  const lot = next.activeLot;
  if (!lot || lot.phase !== 'ASSIGN_SLOT') {
    return 'No won auction player awaiting slot assignment.';
  }
  if (lot.winnerSeatIndex !== seatIndex) {
    return 'Only the auction winner can assign this player.';
  }
  const sm = next.seatMatches[seatIndex];
  if (!sm || !(slotKey in sm.pitchSlots)) {
    return 'Selected squad slot does not exist in your current formation.';
  }
  const slotPos = extractSlotPositionFromKey(slotKey);
  if (slotPos !== lot.player.position) {
    return `${lot.player.name} (${lot.player.position}) cannot replace a ${slotPos ?? '?'} slot.`;
  }

  const actorName = next.seats.find((s) => s.seatIndex === seatIndex)?.displayName ?? 'Manager';
  const incoming = lot.player;
  const displaced = sm.pitchSlots[slotKey];

  next.seatMatches = {
    ...next.seatMatches,
    [seatIndex]: {
      ...sm,
      pitchSlots: {
        ...sm.pitchSlots,
        [slotKey]: incoming,
      },
    },
  };
  const nextOwnership = { ...next.ownershipByAthleteId, [incoming.athleteId]: seatIndex };
  if (displaced) {
    delete nextOwnership[displaced.athleteId];
    for (const pos of POSITIONS) {
      next.auctionDecks[pos] = next.auctionDecks[pos].filter(
        (c) => c.athleteId !== displaced.athleteId
      );
    }
    if (!isLegendCard(displaced)) {
      next.pendingDiscardBidQueue = [
        ...next.pendingDiscardBidQueue,
        {
          player: displaced,
          minPrice: getPlayerMinDiscardPrice(displaced, next.config),
          discardedBySeat: seatIndex,
          discardedAt: Date.now(),
        },
      ];
    }
  }
  next.ownershipByAthleteId = nextOwnership;

  next.purchaseHistory = [
    {
      id: `sp-auc-${Date.now()}-${seatIndex}`,
      seatIndex,
      buyerName: actorName,
      source: lot.source === 'OPEN_DISCARD' ? ('DISCARD' as const) : ('MARKET' as const),
      incoming,
      outgoing: displaced ?? null,
      price: lot.currentBid,
      timestamp: Date.now(),
    },
    ...next.purchaseHistory,
  ].slice(0, 30);

  next.logs = [
    `${actorName} slotted ${incoming.name} (${lot.currentBid}C)${displaced ? ` → ${displaced.name} offered for Discard Bid!` : ''}`,
    ...next.logs,
  ].slice(0, 14);

  next.activeLot = null;
  next.turnNumber += 1;
  if (evaluateLocalBankruptcyForSeat(next, seatIndex, false)) {
    return null;
  }
  openNextLocalLot(next, true);
  return null;
}

function resolveLocalActiveLotIfReady(
  next: LocalAuctionMatchState,
  lastActorSeatIndex?: number
): void {
  const lot = next.activeLot;
  if (!lot || lot.phase !== 'BIDDING' || next.status !== 'PLAYING') return;

  const filteredEligible = lot.eligibleSeatIndices.filter(
    (idx) => !next.lockedSeats.includes(idx)
  );
  const highestEliminated =
    lot.highestBidderSeat !== null && next.lockedSeats.includes(lot.highestBidderSeat);
  const effectiveHighestSeat = highestEliminated ? null : lot.highestBidderSeat;
  const effectiveHighestName = highestEliminated ? null : lot.highestBidderName;
  const effectiveCurrentBid = highestEliminated ? 0 : lot.currentBid;

  const nextMinBid =
    effectiveHighestSeat === null ? lot.basePrice : effectiveCurrentBid + lot.minIncrement;
  const updatedPassed = lot.passedSeatIndices.filter((idx) => filteredEligible.includes(idx));

  for (const sIdx of filteredEligible) {
    if (sIdx === effectiveHighestSeat) continue;
    if (updatedPassed.includes(sIdx)) continue;
    if ((next.seatMatches[sIdx]?.coins ?? 0) < nextMinBid) {
      updatedPassed.push(sIdx);
    }
  }

  const updatedLot: AuctionActiveLot = {
    ...lot,
    eligibleSeatIndices: filteredEligible,
    passedSeatIndices: updatedPassed,
    highestBidderSeat: effectiveHighestSeat,
    highestBidderName: effectiveHighestName,
    currentBid: effectiveCurrentBid,
  };
  next.activeLot = updatedLot;

  const awardLocalLotToWinner = (winnerIdx: number) => {
    const winnerSm = next.seatMatches[winnerIdx];
    const winnerSeat = next.seats.find((s) => s.seatIndex === winnerIdx);
    const winnerName = winnerSeat?.displayName ?? 'Manager';
    const price = updatedLot.currentBid;

    next.seatMatches = {
      ...next.seatMatches,
      [winnerIdx]: {
        ...winnerSm,
        coins: Math.max(0, winnerSm.coins - price),
      },
    };
    next.activeLot = {
      ...updatedLot,
      activeBidderSeatIndex: null,
      winnerSeatIndex: winnerIdx,
      phase: 'ASSIGN_SLOT',
    };

    if (winnerSeat?.isBot) {
      let bestSlot = chooseAuctionBotSlotForWonCard({
        player: updatedLot.player,
        botFormation: resolveFormation(winnerSm.formationId),
        botPitchSlots: winnerSm.pitchSlots,
        botPowerState: winnerSm.powerState,
        mode: AUCTION_MODE_DEF,
        league: next.league,
        specialCard: next.specialCard,
      });
      if (!bestSlot) {
        bestSlot =
          Object.keys(winnerSm.pitchSlots).find(
            (k) => extractSlotPositionFromKey(k) === updatedLot.player.position
          ) ?? null;
      }
      const assignErr = bestSlot
        ? completeLocalWonSlotAssignment(next, winnerIdx, bestSlot)
        : 'No compatible slot found.';
      if (assignErr) {
        next.activeLot = null;
        openNextLocalLot(next, true);
      }
    } else {
      next.logs = [
        `SOLD! ${winnerName} won ${updatedLot.player.name} for ${price}C — click a glowing ${updatedLot.player.position} slot on your pitch!`,
        ...next.logs,
      ].slice(0, 14);
    }
  };

  const markLocalLotUnsold = () => {
    if (updatedLot.source === 'OPEN_DISCARD') {
      const discardBasePrice = getPlayerMinDiscardPrice(updatedLot.player, next.config);
      addToLocalSharedOpenDiscard(next, {
        player: updatedLot.player,
        minPrice: discardBasePrice,
        discardedBySeat: updatedLot.excludedSeatIndex ?? 0,
        discardedAt: Date.now(),
      });
      next.logs = [
        `NO BIDS: ${updatedLot.player.name} moved to Shared Open Discard (${discardBasePrice}C). Regular turn rotation resumes.`,
        ...next.logs,
      ].slice(0, 14);
    } else {
      retireCard(next, updatedLot.player);
      next.logs = [
        `UNSOLD: ${updatedLot.player.name} passed by all managers.`,
        ...next.logs,
      ].slice(0, 14);
    }
    next.activeLot = null;
    openNextLocalLot(next, true);
  };

  const contenders = updatedLot.eligibleSeatIndices.filter((idx) => !updatedPassed.includes(idx));

  if (
    updatedLot.highestBidderSeat !== null &&
    contenders.length <= 1 &&
    (contenders.length === 0 || contenders[0] === updatedLot.highestBidderSeat)
  ) {
    awardLocalLotToWinner(updatedLot.highestBidderSeat);
    return;
  }

  if (updatedLot.highestBidderSeat === null && contenders.length === 0) {
    markLocalLotUnsold();
    return;
  }

  // Advance clockwise to the next eligible manager with a fresh 10-second clock
  const pivotSeat =
    lastActorSeatIndex ??
    updatedLot.activeBidderSeatIndex ??
    updatedLot.highestBidderSeat ??
    updatedLot.excludedSeatIndex ??
    -1;
  const nextBidder = findNextClockwiseLocalBidder(next, updatedLot, pivotSeat);
  if (nextBidder === null) {
    if (updatedLot.highestBidderSeat !== null) {
      awardLocalLotToWinner(updatedLot.highestBidderSeat);
    } else {
      markLocalLotUnsold();
    }
    return;
  }

  const now = Date.now();
  next.activeLot = {
    ...updatedLot,
    activeBidderSeatIndex: nextBidder,
    bidTurnStartedAt: now,
    bidTurnExpiresAt: now + AUCTION_BID_TURN_SECONDS * 1000,
    bidTurnDurationSec: AUCTION_BID_TURN_SECONDS,
  };
}

function applyLocalAuctionAction(
  prev: LocalAuctionMatchState,
  seatIndex: number,
  msg: ClientWsMessage
): { next: LocalAuctionMatchState; error: string | null } {
  const next: LocalAuctionMatchState = {
    ...prev,
    seatMatches: { ...prev.seatMatches },
    auctionDecks: {
      GK: [...prev.auctionDecks.GK],
      DEF: [...prev.auctionDecks.DEF],
      MID: [...prev.auctionDecks.MID],
      ATK: [...prev.auctionDecks.ATK],
    },
    discardMarket: [...prev.discardMarket],
    pendingDiscardBidQueue: [...prev.pendingDiscardBidQueue],
    retiredAthleteIds: [...prev.retiredAthleteIds],
    retiredNames: [...prev.retiredNames],
    ownershipByAthleteId: { ...prev.ownershipByAthleteId },
    purchaseHistory: [...prev.purchaseHistory],
    lockedSeats: [...prev.lockedSeats],
    nominationsUsedBySeat: { ...(prev.nominationsUsedBySeat ?? {}) },
    logs: [...prev.logs],
    activeLot: prev.activeLot ? { ...prev.activeLot } : null,
  };

  if (next.status !== 'PLAYING') {
    return { next: prev, error: 'Match has already ended.' };
  }
  if (next.lockedSeats.includes(seatIndex)) {
    return {
      next: prev,
      error: 'You have been eliminated after running out of coins without meeting objectives.',
    };
  }

  const sm = next.seatMatches[seatIndex];
  if (!sm) return { next: prev, error: 'Invalid player seat.' };
  const actorName = next.seats.find((s) => s.seatIndex === seatIndex)?.displayName ?? 'Manager';
  const frm = resolveFormation(sm.formationId);

  if (msg.type === 'AUCTION_SET_FORMATION') {
    return {
      next: prev,
      error: 'Team formations are randomized and locked in Auction Mode.',
    };
  }

  if (msg.type === 'AUCTION_NOMINATE_PLAYER') {
    if (next.activeLot) {
      return { next: prev, error: 'Finish the current auction lot before nominating a new player.' };
    }
    if (seatIndex !== next.nominatorSeatIndex) {
      const nomName =
        next.seats.find((s) => s.seatIndex === next.nominatorSeatIndex)?.displayName ?? 'Manager';
      return { next: prev, error: `Wait for ${nomName} to pick a player to start the bid.` };
    }
    const nominationsLimit = normalizeAuctionNominations(next.config.nominationsPerParticipant);
    const usedBySeat = next.nominationsUsedBySeat ?? (next.nominationsUsedBySeat = {});
    const nominationsUsed = usedBySeat[seatIndex] ?? 0;
    if (nominationsUsed >= nominationsLimit) {
      return {
        next: prev,
        error: `You have used all ${nominationsLimit} nominations for this match.`,
      };
    }

    let foundCard: PlayerCard | null = null;
    let foundPos: Position | null = null;
    let foundIdx = -1;
    let fromDiscardIdx = -1;
    let basePrice = 0;

    for (const pos of POSITIONS) {
      const idx = next.auctionDecks[pos].findIndex((c) => c.athleteId === msg.athleteId);
      if (idx >= 0) {
        foundCard = next.auctionDecks[pos][idx];
        foundPos = pos;
        foundIdx = idx;
        basePrice = getPlayerMarketPrice(foundCard, next.config);
        break;
      }
    }

    if (!foundCard) {
      const dIdx = next.discardMarket.findIndex((d) => d.player.athleteId === msg.athleteId);
      if (dIdx >= 0) {
        fromDiscardIdx = dIdx;
        foundCard = next.discardMarket[dIdx].player;
        foundPos = foundCard.position;
        basePrice = getPlayerMinDiscardPrice(foundCard, next.config);
      }
    }

    if (!foundCard || !foundPos) {
      return { next: prev, error: 'Selected player is no longer available in the auction pool.' };
    }
    if (isLegendCard(foundCard)) {
      return { next: prev, error: 'Legends are available via Power Card trade only.' };
    }
    if (fromDiscardIdx >= 0) {
      if (foundCard.athleteId in next.ownershipByAthleteId) {
        next.discardMarket.splice(fromDiscardIdx, 1);
        return { next: prev, error: 'Selected player is already owned by another manager.' };
      }
    } else if (isCardRetiredOrOwned(next, foundCard)) {
      return { next: prev, error: 'Selected player is already owned or retired.' };
    }

    if (sm.coins < basePrice) {
      return {
        next: prev,
        error: `You need at least ${basePrice} coins to open bidding on ${foundCard.name}.`,
      };
    }

    // The opener starts at the minimum unless they choose to open higher
    const openingBid = msg.openingBid === undefined ? basePrice : Math.round(Number(msg.openingBid));
    if (!Number.isFinite(openingBid) || openingBid < basePrice) {
      return { next: prev, error: `Minimum bid is ${basePrice} coins.` };
    }
    if (openingBid > sm.coins) {
      return { next: prev, error: 'You do not have enough coins for that opening bid.' };
    }

    // Remove chosen player from its source pool so it never repeats
    if (fromDiscardIdx >= 0) {
      next.discardMarket.splice(fromDiscardIdx, 1);
    } else if (foundIdx >= 0) {
      next.auctionDecks[foundPos].splice(foundIdx, 1);
    }
    usedBySeat[seatIndex] = nominationsUsed + 1;

    // Lock next sequential regular turn before bidding & any chained discard bids resolve
    next.pendingNextRegularTurnSeatIndex = findNextActiveLocalNominator(next, seatIndex);

    const activeSeatIndices = getActiveLocalSeatIndices(next);
    next.lotCounter += 1;
    const now = Date.now();
    next.activeLot = {
      lotId: `sp-lot-${next.lotCounter}-${foundCard.athleteId}`,
      lotNumber: next.lotCounter,
      source: fromDiscardIdx >= 0 ? 'OPEN_DISCARD' : 'RANDOM_DECK',
      phase: 'BIDDING',
      player: foundCard,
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
      bidHistory: [{ seatIndex, displayName: actorName, amount: openingBid, timestamp: now }],
      winnerSeatIndex: null,
      openedAt: now,
      lastBidAt: now,
    };
    const posLabel = foundPos === 'ATK' ? 'ATT' : foundPos;
    next.logs = [
      `${actorName} brought up ${foundCard.name} (${posLabel} · ${foundCard.club}) — Bid opened at ${openingBid}C!`,
      ...next.logs,
    ].slice(0, 14);
    resolveLocalActiveLotIfReady(next, seatIndex);
    return { next, error: null };
  }

  if (msg.type === 'AUCTION_DIRECT_PURCHASE') {
    if (next.activeLot) {
      return { next: prev, error: 'Finish the current auction lot before making a direct purchase.' };
    }
    if (seatIndex !== next.nominatorSeatIndex) {
      const nomName =
        next.seats.find((s) => s.seatIndex === next.nominatorSeatIndex)?.displayName ?? 'Manager';
      return { next: prev, error: `Wait for ${nomName} to finish their turn.` };
    }
    if (sm.directPurchaseUsed) {
      return { next: prev, error: 'You have already used your 1 Direct Purchase for this match.' };
    }

    let foundCard: PlayerCard | null = null;
    let foundPos: Position | null = null;
    let foundIdx = -1;
    let fromDiscardIdx = -1;

    for (const pos of POSITIONS) {
      const idx = next.auctionDecks[pos].findIndex((c) => c.athleteId === msg.athleteId);
      if (idx >= 0) {
        foundCard = next.auctionDecks[pos][idx];
        foundPos = pos;
        foundIdx = idx;
        break;
      }
    }

    if (!foundCard) {
      const dIdx = next.discardMarket.findIndex((d) => d.player.athleteId === msg.athleteId);
      if (dIdx >= 0) {
        fromDiscardIdx = dIdx;
        foundCard = next.discardMarket[dIdx].player;
        foundPos = foundCard.position;
      }
    }

    if (!foundCard || !foundPos) {
      return { next: prev, error: 'Selected player is no longer available in the auction pool.' };
    }
    if (isLegendCard(foundCard)) {
      return { next: prev, error: 'Legends are not available for Direct Purchase.' };
    }

    const directPrice = getPlayerDirectPurchasePrice(foundCard);
    if (directPrice === null) {
      return { next: prev, error: 'This card tier is not available for Direct Purchase.' };
    }

    if (fromDiscardIdx >= 0) {
      if (foundCard.athleteId in next.ownershipByAthleteId) {
        next.discardMarket.splice(fromDiscardIdx, 1);
        return { next: prev, error: 'Selected player is already owned by another manager.' };
      }
    } else if (isCardRetiredOrOwned(next, foundCard)) {
      return { next: prev, error: 'Selected player is already owned or retired.' };
    }

    if (sm.coins < directPrice) {
      return {
        next: prev,
        error: `You need ${directPrice} coins for a Direct Purchase of ${foundCard.name}.`,
      };
    }

    if (fromDiscardIdx >= 0) {
      next.discardMarket.splice(fromDiscardIdx, 1);
    } else if (foundIdx >= 0) {
      next.auctionDecks[foundPos].splice(foundIdx, 1);
    }

    next.seatMatches[seatIndex] = {
      ...sm,
      coins: Math.max(0, sm.coins - directPrice),
      directPurchaseUsed: true,
    };

    next.pendingNextRegularTurnSeatIndex = findNextActiveLocalNominator(next, seatIndex);
    next.lotCounter += 1;
    const now = Date.now();
    next.activeLot = {
      lotId: `sp-direct-${next.lotCounter}-${foundCard.athleteId}`,
      lotNumber: next.lotCounter,
      source: fromDiscardIdx >= 0 ? 'OPEN_DISCARD' : 'RANDOM_DECK',
      phase: 'ASSIGN_SLOT',
      player: foundCard,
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
      bidHistory: [{ seatIndex, displayName: actorName, amount: directPrice, timestamp: now }],
      winnerSeatIndex: seatIndex,
      openedAt: now,
      lastBidAt: now,
    };
    const posLabel = foundPos === 'ATK' ? 'ATT' : foundPos;
    next.logs = [
      `DIRECT BUY! ${actorName} bought ${foundCard.name} (${posLabel}) for ${directPrice}C (no bidding) — select a ${posLabel} slot on your pitch!`,
      ...next.logs,
    ].slice(0, 14);
    return { next, error: null };
  }

  if (msg.type === 'AUCTION_PICK_DECK') {
    if (next.activeLot) {
      return { next: prev, error: 'Finish the current auction lot before picking a new deck.' };
    }
    if (seatIndex !== next.nominatorSeatIndex) {
      const nomName =
        next.seats.find((s) => s.seatIndex === next.nominatorSeatIndex)?.displayName ?? 'Manager';
      return { next: prev, error: `Wait for ${nomName} to pick a position deck.` };
    }
    if (!POSITIONS.includes(msg.position)) {
      return { next: prev, error: 'Invalid position deck.' };
    }
    const nominationsLimit = normalizeAuctionNominations(next.config.nominationsPerParticipant);
    const usedBySeat = next.nominationsUsedBySeat ?? (next.nominationsUsedBySeat = {});
    const nominationsUsed = usedBySeat[seatIndex] ?? 0;
    if (nominationsUsed >= nominationsLimit) {
      return {
        next: prev,
        error: `You have used all ${nominationsLimit} nominations for this match.`,
      };
    }

    const deck = next.auctionDecks[msg.position];
    const activeSeatIndices = getActiveLocalSeatIndices(next);
    let nextCard: PlayerCard | undefined;
    while (deck.length > 0) {
      const candidate = deck.shift()!;
      if (isLegendCard(candidate)) continue;
      if (isCardRetiredOrOwned(next, candidate)) continue;
      const base = getPlayerMarketPrice(candidate, next.config);
      const anyCanAfford = activeSeatIndices.some(
        (idx) => (next.seatMatches[idx]?.coins ?? 0) >= base
      );
      if (!anyCanAfford) {
        retireCard(next, candidate);
        continue;
      }
      nextCard = candidate;
      break;
    }

    if (!nextCard) {
      if (!hasAnyAffordableDeckCard(next)) {
        finishLocalMatch(next, 'ENDED_EMPTY_DECK', null, 'Auction Decks Exhausted');
        return { next, error: null };
      }
      return {
        next: prev,
        error: `No affordable cards left in the ${msg.position === 'ATK' ? 'ATT' : msg.position} deck. Pick another position deck.`,
      };
    }
    usedBySeat[seatIndex] = nominationsUsed + 1;

    const basePrice = getPlayerMarketPrice(nextCard, next.config);
    const autoPassed = activeSeatIndices.filter(
      (idx) => (next.seatMatches[idx]?.coins ?? 0) < basePrice
    );
    next.lotCounter += 1;
    const now = Date.now();
    const draftLot: AuctionActiveLot = {
      lotId: `sp-lot-${next.lotCounter}-${nextCard.athleteId}`,
      lotNumber: next.lotCounter,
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
      activeBidderSeatIndex: null,
      bidTurnStartedAt: now,
      bidTurnExpiresAt: now + AUCTION_BID_TURN_SECONDS * 1000,
      bidTurnDurationSec: AUCTION_BID_TURN_SECONDS,
      bidHistory: [],
      winnerSeatIndex: null,
      openedAt: now,
      lastBidAt: now,
    };
    draftLot.activeBidderSeatIndex = autoPassed.includes(seatIndex)
      ? findNextClockwiseLocalBidder(next, draftLot, seatIndex)
      : seatIndex;
    next.activeLot = draftLot;
    const posLabel = msg.position === 'ATK' ? 'ATT' : msg.position;
    next.logs = [
      `${actorName} picked ${posLabel} Deck → LOT #${next.lotCounter}: ${nextCard.name} (${getCardRarityKey(nextCard)} · ${nextCard.club}) — Start Bid ${basePrice}C!`,
      ...next.logs,
    ].slice(0, 14);
    return { next, error: null };
  }

  if (msg.type === 'AUCTION_PLACE_BID') {
    const lot = next.activeLot;
    if (!lot || lot.phase !== 'BIDDING') {
      return { next: prev, error: 'No active auction lot is open for bidding right now.' };
    }
    if (lot.excludedSeatIndex === seatIndex) {
      return {
        next: prev,
        error: 'You threw this player into Open Discard — only opponents can bid on it.',
      };
    }
    if (!lot.eligibleSeatIndices.includes(seatIndex)) {
      return { next: prev, error: 'You are not eligible to bid on this lot.' };
    }
    if (lot.activeBidderSeatIndex !== null && lot.activeBidderSeatIndex !== seatIndex) {
      const activeName =
        next.seats.find((s) => s.seatIndex === lot.activeBidderSeatIndex)?.displayName ?? 'Opponent';
      return { next: prev, error: `Wait for ${activeName}'s 10-second turn to bid or pass.` };
    }
    if (lot.passedSeatIndices.includes(seatIndex)) {
      return { next: prev, error: 'You already passed on this player.' };
    }
    if (lot.highestBidderSeat === seatIndex) {
      return { next: prev, error: 'You already hold the highest bid on this player.' };
    }
    const amount = Math.round(Number(msg.amount));
    const minRequired =
      lot.highestBidderSeat === null ? lot.basePrice : lot.currentBid + lot.minIncrement;
    if (!Number.isFinite(amount) || amount < minRequired) {
      return { next: prev, error: `Minimum bid is ${minRequired} coins.` };
    }
    if (amount > sm.coins) {
      return { next: prev, error: `Insufficient coins (${sm.coins} available).` };
    }

    const now = Date.now();
    next.activeLot = {
      ...lot,
      currentBid: amount,
      highestBidderSeat: seatIndex,
      highestBidderName: actorName,
      lastBidAt: now,
      bidHistory: [
        { seatIndex, displayName: actorName, amount, timestamp: now },
        ...lot.bidHistory,
      ].slice(0, 16),
    };
    next.logs = [`${actorName} raised bid to ${amount}C for ${lot.player.name}!`, ...next.logs].slice(
      0,
      14
    );
    resolveLocalActiveLotIfReady(next, seatIndex);
    return { next, error: null };
  }

  if (msg.type === 'AUCTION_PASS_BID') {
    const lot = next.activeLot;
    if (!lot || lot.phase !== 'BIDDING') {
      return { next: prev, error: 'No active auction lot to pass on.' };
    }
    if (lot.excludedSeatIndex === seatIndex) {
      return { next: prev, error: 'You threw this card — waiting for opponents.' };
    }
    if (lot.activeBidderSeatIndex !== null && lot.activeBidderSeatIndex !== seatIndex) {
      const activeName =
        next.seats.find((s) => s.seatIndex === lot.activeBidderSeatIndex)?.displayName ?? 'Opponent';
      return { next: prev, error: `Wait for ${activeName}'s turn.` };
    }
    if (lot.highestBidderSeat === seatIndex) {
      return { next: prev, error: 'You are currently winning the bid and cannot pass.' };
    }
    if (!lot.passedSeatIndices.includes(seatIndex)) {
      next.activeLot = {
        ...lot,
        passedSeatIndices: [...lot.passedSeatIndices, seatIndex],
      };
      next.logs = [`${actorName} passed on ${lot.player.name}.`, ...next.logs].slice(0, 14);
    }
    resolveLocalActiveLotIfReady(next, seatIndex);
    return { next, error: null };
  }

  if (msg.type === 'AUCTION_BUY_MARKET' || msg.type === 'AUCTION_BUY_DISCARD') {
    return {
      next: prev,
      error: 'Direct purchases are disabled in Auction Mode — bring up a player to start live bidding.',
    };
  }

  if (msg.type === 'AUCTION_PASS_TURN') {
    if (next.activeLot) {
      return { next: prev, error: 'Finish the active discard bidding round before ending your turn.' };
    }
    if (seatIndex !== next.nominatorSeatIndex) {
      const turnName =
        next.seats.find((s) => s.seatIndex === next.nominatorSeatIndex)?.displayName ?? 'Manager';
      return { next: prev, error: `Wait for ${turnName}'s regular turn.` };
    }
    next.logs = [`${actorName} ended their turn without purchasing a player.`, ...next.logs].slice(0, 14);
    next.pendingNextRegularTurnSeatIndex = findNextActiveLocalNominator(next, seatIndex);
    next.turnNumber += 1;
    openNextLocalLot(next, true);
    return { next, error: null };
  }

  if (msg.type === 'AUCTION_ASSIGN_WON_CARD') {
    const err = completeLocalWonSlotAssignment(next, seatIndex, msg.slotKey);
    return err ? { next: prev, error: err } : { next, error: null };
  }

  if (msg.type === 'SOCCER_ACTIVATE_BONUS_POWER') {
    if (next.activeLot || next.nominatorSeatIndex !== seatIndex) {
      return {
        next: prev,
        error: 'Power Cards can only be used on your turn when choosing a player to bid.',
      };
    }
    const res = activateBonusPowerCard(
      msg.powerId,
      AUCTION_MODE_DEF,
      next.league,
      sm.pitchSlots,
      frm,
      next.specialCard,
      sm.powerState,
      next.turnNumber
    );
    if (!res.ok) return { next: prev, error: res.error ?? 'Power Card cannot be activated.' };
    next.seatMatches[seatIndex] = { ...sm, powerState: res.nextPowerState };
    const def = POWER_CARD_BY_ID[msg.powerId];
    next.logs = [
      `${actorName} activated ${def?.title ?? msg.powerId} (+${res.awardedBonus} PTS)!`,
      ...next.logs,
    ].slice(0, 14);
    evaluateLocalBankruptcyForSeat(next, seatIndex, false);
    return { next, error: null };
  }

  if (msg.type === 'SOCCER_EXECUTE_TRADE_POWER') {
    if (next.activeLot || next.nominatorSeatIndex !== seatIndex) {
      return {
        next: prev,
        error: 'Power Cards can only be used on your turn when choosing a player to bid.',
      };
    }
    const target = sm.pitchSlots[msg.slotKey];
    if (!target) return { next: prev, error: 'Invalid pitch slot selected for trade.' };
    const tradePool = buildLocalUnavailablePool(next, seatIndex);
    const restrictToSelectedLeague = shouldRestrictLegendsToSelectedLeagueForPower(
      AUCTION_MODE_DEF,
      next.league,
      msg.powerId
    );
    const ownCards = Object.values(sm.pitchSlots).filter((c): c is PlayerCard => c !== null);
    const eligibleLegends = getMatchingLegendsForReplacement(
      msg.powerId,
      msg.groupKey,
      target,
      next.league,
      ownCards,
      { restrictToSelectedLeague, unavailablePool: tradePool, specialCard: null }
    );
    const chosenLegend = eligibleLegends.find(
      (l) => l.variantId === msg.legendId || l.athleteId === msg.legendId
    );
    if (!chosenLegend) {
      return {
        next: prev,
        error: 'Selected player is no longer available or does not match position/league rules.',
      };
    }

    const tradeRes = executeLegendaryTradePower(
      msg.powerId,
      msg.groupKey,
      msg.slotKey,
      chosenLegend,
      AUCTION_MODE_DEF,
      next.league,
      sm.pitchSlots,
      frm,
      next.specialCard,
      sm.powerState,
      next.turnNumber,
      tradePool
    );
    if (!tradeRes.ok) {
      return { next: prev, error: tradeRes.error ?? 'Trade Power Card could not be executed.' };
    }

    next.seatMatches[seatIndex] = {
      ...sm,
      pitchSlots: tradeRes.nextPitchSlots,
      powerState: tradeRes.nextPowerState,
    };
    const chosenNormName = chosenLegend.name.trim().toLowerCase();
    if (tradeRes.displacedCard) {
      delete next.ownershipByAthleteId[tradeRes.displacedCard.athleteId];
      for (const pos of POSITIONS) {
        next.auctionDecks[pos] = next.auctionDecks[pos].filter(
          (c) => c.athleteId !== tradeRes.displacedCard!.athleteId
        );
      }
      // Cards exchanged via Trade Power Cards are permanently discarded from the game (never sent to discard bidding)
      retireCard(next, tradeRes.displacedCard);
    }
    // Strip the claimed Legend or Hot Player teammate from auction decks so it cannot be nominated again
    for (const pos of POSITIONS) {
      next.auctionDecks[pos] = next.auctionDecks[pos].filter(
        (c) =>
          c.athleteId !== chosenLegend.athleteId &&
          c.name.trim().toLowerCase() !== chosenNormName
      );
    }
    next.ownershipByAthleteId[chosenLegend.athleteId] = seatIndex;

    const def = POWER_CARD_BY_ID[msg.powerId];
    next.logs = [
      `${actorName} activated ${def?.title ?? msg.powerId}: traded ${tradeRes.displacedCard?.name ?? 'player'} → ${chosenLegend.name}!`,
      ...next.logs,
    ].slice(0, 14);

    const updatedPool = buildLocalUnavailablePool(next, seatIndex);
    const updatedOwnCards = Object.values(tradeRes.nextPitchSlots).filter(
      (c): c is PlayerCard => c !== null
    );
    const remainingLegends = getAllEligibleLegendsForPool(
      next.league,
      updatedOwnCards,
      next.specialCard ? [next.specialCard] : [],
      {
        restrictToSelectedLeague: shouldRestrictLegendsToSelectedLeague(
          AUCTION_MODE_DEF,
          next.league
        ),
        unavailablePool: updatedPool,
        specialCard: null,
      }
    );
    if (remainingLegends.length === 0) {
      const scopeLabel = shouldRestrictLegendsToSelectedLeague(AUCTION_MODE_DEF, next.league)
        ? next.league
        : 'Match';
      next.logs = [
        `All ${scopeLabel} Legend cards for exchange are now finished!`,
        ...next.logs,
      ].slice(0, 14);
    }

    if (evaluateLocalBankruptcyForSeat(next, seatIndex, false)) {
      return { next, error: null };
    }
    return { next, error: null };
  }

  if (msg.type === 'AUCTION_LOCK_SQUAD') {
    // Alone against bots, the match is over once the person is done
    next.logs = [`${actorName} locked their squad.`, ...next.logs].slice(0, 14);
    finishLocalMatch(next, 'ENDED_EMPTY_DECK', null, 'All squads locked');
    return { next, error: null };
  }

  return { next: prev, error: null };
}

export const SinglePlayerAuctionSession: React.FC<SinglePlayerAuctionSessionProps> = ({
  league,
  playerCount,
  initialFormation,
  settings,
  onUpdateSettings,
  onOpenSettings,
  onOpenProfile,
  onLeaveToSetup,
  onReturnHome,
  browserFs,
  externalPaused = false,
  resumeSaved = false,
}) => {
  const persistEnabledRef = useRef(true);
  const [matchState, setMatchState] = useState<LocalAuctionMatchState>(() => {
    if (resumeSaved) {
      const saved = loadSoloAuctionResume<LocalAuctionMatchState>();
      if (
        saved &&
        saved.league === league &&
        saved.playerCount === playerCount &&
        saved.formationId === initialFormation.id &&
        saved.matchState.seatMatches &&
        saved.matchState.auctionDecks
      ) {
        return saved.matchState;
      }
    }
    return createInitialLocalAuctionState(league, playerCount, initialFormation, 1);
  });
  const [actionError, setActionError] = useState<string | null>(null);
  const [uiPaused, setUiPaused] = useState<boolean>(false);
  const effectivePaused = uiPaused || externalPaused;
  const pausedAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (!persistEnabledRef.current) return;
    const timer = window.setTimeout(() => {
      if (!persistEnabledRef.current) return;
      saveSoloAuctionResume({
        league,
        playerCount,
        formationId: initialFormation.id,
        matchState,
      });
    }, 200);
    return () => window.clearTimeout(timer);
  }, [
    league,
    playerCount,
    initialFormation.id,
    matchState.turnNumber,
    matchState.status,
    matchState.phase,
    matchState.activeLot?.lotId,
    matchState.activeLot?.currentBid,
    matchState.lockedSeats.length,
    matchState.winnerSeat,
  ]);

  const leaveSoloMatch = useCallback(() => {
    persistEnabledRef.current = false;
    clearSoloAuctionResume();
    onLeaveToSetup();
  }, [onLeaveToSetup]);

  const exitSoloMatch = useCallback(() => {
    persistEnabledRef.current = false;
    clearSoloAuctionResume();
    onReturnHome();
  }, [onReturnHome]);

  useEffect(() => {
    if (effectivePaused) {
      if (pausedAtRef.current === null) {
        pausedAtRef.current = Date.now();
      }
      return;
    }
    if (pausedAtRef.current !== null) {
      const pausedMs = Math.max(0, Date.now() - pausedAtRef.current);
      pausedAtRef.current = null;
      if (pausedMs > 0) {
        setMatchState((prev) => {
          if (
            prev.status !== 'PLAYING' ||
            !prev.activeLot ||
            prev.activeLot.phase !== 'BIDDING'
          ) {
            return prev;
          }
          return {
            ...prev,
            activeLot: {
              ...prev.activeLot,
              bidTurnExpiresAt: prev.activeLot.bidTurnExpiresAt + pausedMs,
            },
          };
        });
      }
    }
  }, [effectivePaused]);

  const handleSendWs = useCallback(
    (msg: ClientWsMessage) => {
      if (msg.type === 'REMATCH') {
        setActionError(null);
        setMatchState((prev) =>
          createInitialLocalAuctionState(
            league,
            playerCount,
            drawNextFormation(prev.seats[0].formationId, getMatchRng()),
            prev.matchNumber + 1
          )
        );
        return;
      }
      if (msg.type === 'RETURN_TO_LOBBY') {
        leaveSoloMatch();
        return;
      }
      setMatchState((prev) => {
        const res = applyLocalAuctionAction(prev, 0, msg);
        if (res.error) {
          setActionError(res.error);
          return prev;
        }
        setActionError(null);
        return res.next;
      });
    },
    [league, playerCount, initialFormation, leaveSoloMatch]
  );

  // 10-second per-bidder auto-pass timer (matches multiplayer server rule, pauses cleanly when UI popups open)
  useEffect(() => {
    if (matchState.status !== 'PLAYING' || effectivePaused) return;
    const lot = matchState.activeLot;
    if (!lot || lot.phase !== 'BIDDING' || lot.activeBidderSeatIndex === null) return;

    const delayMs = Math.max(50, lot.bidTurnExpiresAt - Date.now());
    const expectedLotId = lot.lotId;
    const expectedSeat = lot.activeBidderSeatIndex;

    const timer = window.setTimeout(() => {
      setMatchState((prev) => {
        if (prev.status !== 'PLAYING') return prev;
        const active = prev.activeLot;
        if (
          !active ||
          active.phase !== 'BIDDING' ||
          active.lotId !== expectedLotId ||
          active.activeBidderSeatIndex !== expectedSeat
        ) {
          return prev;
        }
        const timedOutName =
          prev.seats.find((s) => s.seatIndex === expectedSeat)?.displayName ?? 'Manager';
        const res = applyLocalAuctionAction(prev, expectedSeat, { type: 'AUCTION_PASS_BID' });
        if (res.error) return prev;
        return {
          ...res.next,
          logs: [
            `${timedOutName} timed out (10s) — auto-passed on ${active.player.name}.`,
            ...res.next.logs.slice(1),
          ].slice(0, 14),
        };
      });
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    effectivePaused,
    matchState.status,
    matchState.activeLot?.lotId,
    matchState.activeLot?.phase,
    matchState.activeLot?.activeBidderSeatIndex,
    matchState.activeLot?.bidTurnExpiresAt,
  ]);

  // Autonomous Bot Engine: Position-table nomination, turn-by-turn bidding, Power Cards, and slotting
  useEffect(() => {
    if (matchState.status !== 'PLAYING' || effectivePaused) return;

    const lot = matchState.activeLot;

    // 0. Self-heal any stranded turn or bidding state immediately
    if (!lot && matchState.lockedSeats.includes(matchState.nominatorSeatIndex)) {
      const timer = window.setTimeout(() => {
        setMatchState((prev) => {
          if (
            prev.status !== 'PLAYING' ||
            prev.activeLot ||
            !prev.lockedSeats.includes(prev.nominatorSeatIndex)
          ) {
            return prev;
          }
          const next: LocalAuctionMatchState = {
            ...prev,
            seatMatches: { ...prev.seatMatches },
            auctionDecks: {
              GK: [...prev.auctionDecks.GK],
              DEF: [...prev.auctionDecks.DEF],
              MID: [...prev.auctionDecks.MID],
              ATK: [...prev.auctionDecks.ATK],
            },
            discardMarket: [...prev.discardMarket],
            pendingDiscardBidQueue: [...prev.pendingDiscardBidQueue],
            retiredAthleteIds: [...prev.retiredAthleteIds],
            retiredNames: [...prev.retiredNames],
            ownershipByAthleteId: { ...prev.ownershipByAthleteId },
            purchaseHistory: [...prev.purchaseHistory],
            lockedSeats: [...prev.lockedSeats],
            logs: [...prev.logs],
          };
          openNextLocalLot(next, true);
          return next;
        });
      }, 150);
      return () => window.clearTimeout(timer);
    }

    if (
      lot &&
      lot.phase === 'BIDDING' &&
      (lot.activeBidderSeatIndex === null ||
        matchState.lockedSeats.includes(lot.activeBidderSeatIndex))
    ) {
      const timer = window.setTimeout(() => {
        setMatchState((prev) => {
          if (prev.status !== 'PLAYING' || !prev.activeLot || prev.activeLot.phase !== 'BIDDING') {
            return prev;
          }
          const next: LocalAuctionMatchState = {
            ...prev,
            seatMatches: { ...prev.seatMatches },
            auctionDecks: {
              GK: [...prev.auctionDecks.GK],
              DEF: [...prev.auctionDecks.DEF],
              MID: [...prev.auctionDecks.MID],
              ATK: [...prev.auctionDecks.ATK],
            },
            discardMarket: [...prev.discardMarket],
            pendingDiscardBidQueue: [...prev.pendingDiscardBidQueue],
            retiredAthleteIds: [...prev.retiredAthleteIds],
            retiredNames: [...prev.retiredNames],
            ownershipByAthleteId: { ...prev.ownershipByAthleteId },
            purchaseHistory: [...prev.purchaseHistory],
            lockedSeats: [...prev.lockedSeats],
            logs: [...prev.logs],
            activeLot: { ...prev.activeLot },
          };
          resolveLocalActiveLotIfReady(next);
          return next;
        });
      }, 150);
      return () => window.clearTimeout(timer);
    }

    // 1. Bot regular turn: nominate a player from Position Deck or Open Discard (or Power Cards / End Turn)
    if (!lot) {
      const nomSeat = matchState.seats.find(
        (s) => s.seatIndex === matchState.nominatorSeatIndex
      );
      if (!nomSeat?.isBot || matchState.lockedSeats.includes(nomSeat.seatIndex)) return;

      const timer = window.setTimeout(() => {
        setMatchState((prev) => {
          if (prev.status !== 'PLAYING' || prev.activeLot) return prev;
          const seatIdx = prev.nominatorSeatIndex;
          let curr = prev;
          let skipPowerCards = false;
          for (let step = 0; step < 4; step++) {
            if (
              curr.status !== 'PLAYING' ||
              curr.activeLot ||
              curr.nominatorSeatIndex !== seatIdx ||
              curr.lockedSeats.includes(seatIdx)
            ) {
              return curr;
            }
            const bSm = curr.seatMatches[seatIdx];
            if (!bSm) break;
            const nominationsLimit = normalizeAuctionNominations(curr.config.nominationsPerParticipant);
            const canNominateMore = (curr.nominationsUsedBySeat?.[seatIdx] ?? 0) < nominationsLimit;
            const pool = buildLocalUnavailablePool(curr, seatIdx);
            const marketPlayers: PlayerCard[] = [];
            if (canNominateMore) {
              for (const pos of POSITIONS) {
                for (const c of curr.auctionDecks[pos]) {
                  if (isLegendCard(c) || isCardRetiredOrOwned(curr, c)) continue;
                  marketPlayers.push(c);
                }
              }
            }
            const regDecision = chooseAuctionBotRegularTurnAction({
              botFormation: resolveFormation(bSm.formationId),
              botPitchSlots: bSm.pitchSlots,
              botPowerState: bSm.powerState,
              botCoins: bSm.coins,
              marketPlayers,
              discardMarket: canNominateMore ? curr.discardMarket : [],
              mode: AUCTION_MODE_DEF,
              league: curr.league,
              specialCard: curr.specialCard,
              auctionConfig: curr.config,
              unavailablePool: pool,
              turnNumber: curr.turnNumber,
              skipPowerCards: skipPowerCards || step >= 2,
            });
            if (regDecision.kind === 'CALL_FINAL_WHISTLE') {
              const res = applyLocalAuctionAction(curr, seatIdx, { type: 'SOCCER_CALL_GAME_UP' });
              if (!res.error) return res.next;
              skipPowerCards = true;
              continue;
            }
            if (regDecision.kind === 'ACTIVATE_BONUS_POWER') {
              const res = applyLocalAuctionAction(curr, seatIdx, {
                type: 'SOCCER_ACTIVATE_BONUS_POWER',
                powerId: regDecision.powerId,
              });
              if (res.error) {
                skipPowerCards = true;
              } else {
                curr = res.next;
              }
              continue;
            }
            if (regDecision.kind === 'EXECUTE_TRADE_POWER') {
              const res = applyLocalAuctionAction(curr, seatIdx, {
                type: 'SOCCER_EXECUTE_TRADE_POWER',
                powerId: regDecision.powerId,
                groupKey: regDecision.groupKey,
                slotKey: regDecision.slotKey,
                legendId: regDecision.legend.athleteId,
              });
              if (res.error) {
                skipPowerCards = true;
              } else {
                curr = res.next;
                if (curr.activeLot) return curr;
              }
              continue;
            }
            if (regDecision.kind === 'NOMINATE_PLAYER' && canNominateMore) {
              const res = applyLocalAuctionAction(curr, seatIdx, {
                type: 'AUCTION_NOMINATE_PLAYER',
                athleteId: regDecision.athleteId,
              });
              if (!res.error) return res.next;
            }
            const passRes = applyLocalAuctionAction(curr, seatIdx, { type: 'AUCTION_PASS_TURN' });
            if (!passRes.error) return passRes.next;
            break;
          }
          // Guaranteed forward-progress fallback
          if (curr.status === 'PLAYING' && !curr.activeLot && curr.nominatorSeatIndex === seatIdx) {
            const passRes = applyLocalAuctionAction(curr, seatIdx, { type: 'AUCTION_PASS_TURN' });
            if (!passRes.error) return passRes.next;
            const forcedNext: LocalAuctionMatchState = {
              ...curr,
              seatMatches: { ...curr.seatMatches },
              auctionDecks: {
                GK: [...curr.auctionDecks.GK],
                DEF: [...curr.auctionDecks.DEF],
                MID: [...curr.auctionDecks.MID],
                ATK: [...curr.auctionDecks.ATK],
              },
              discardMarket: [...curr.discardMarket],
              pendingDiscardBidQueue: [...curr.pendingDiscardBidQueue],
              retiredAthleteIds: [...curr.retiredAthleteIds],
              retiredNames: [...curr.retiredNames],
              ownershipByAthleteId: { ...curr.ownershipByAthleteId },
              purchaseHistory: [...curr.purchaseHistory],
              lockedSeats: [...curr.lockedSeats],
              logs: [...curr.logs],
            };
            openNextLocalLot(forcedNext, true);
            return forcedNext;
          }
          return curr;
        });
      }, 380);
      return () => window.clearTimeout(timer);
    }

    // 2. Safety net if a bot won and needs to assign slot
    if (lot.phase === 'ASSIGN_SLOT' && lot.winnerSeatIndex !== null) {
      const winSeat = matchState.seats.find((s) => s.seatIndex === lot.winnerSeatIndex);
      if (!winSeat?.isBot) return;
      const timer = window.setTimeout(() => {
        setMatchState((prev) => {
          const active = prev.activeLot;
          if (!active || active.phase !== 'ASSIGN_SLOT' || active.winnerSeatIndex === null) {
            return prev;
          }
          const bSm = prev.seatMatches[active.winnerSeatIndex];
          let bestSlot = chooseAuctionBotSlotForWonCard({
            player: active.player,
            botFormation: resolveFormation(bSm.formationId),
            botPitchSlots: bSm.pitchSlots,
            botPowerState: bSm.powerState,
            mode: AUCTION_MODE_DEF,
            league: prev.league,
            specialCard: prev.specialCard,
          });
          if (!bestSlot) {
            bestSlot =
              Object.keys(bSm.pitchSlots).find(
                (k) => extractSlotPositionFromKey(k) === active.player.position
              ) ?? null;
          }
          if (bestSlot) {
            const res = applyLocalAuctionAction(prev, active.winnerSeatIndex, {
              type: 'AUCTION_ASSIGN_WON_CARD',
              slotKey: bestSlot,
            });
            if (!res.error) return res.next;
          }
          const forcedNext: LocalAuctionMatchState = {
            ...prev,
            seatMatches: { ...prev.seatMatches },
            auctionDecks: {
              GK: [...prev.auctionDecks.GK],
              DEF: [...prev.auctionDecks.DEF],
              MID: [...prev.auctionDecks.MID],
              ATK: [...prev.auctionDecks.ATK],
            },
            discardMarket: [...prev.discardMarket],
            pendingDiscardBidQueue: [...prev.pendingDiscardBidQueue],
            retiredAthleteIds: [...prev.retiredAthleteIds],
            retiredNames: [...prev.retiredNames],
            ownershipByAthleteId: { ...prev.ownershipByAthleteId },
            purchaseHistory: [...prev.purchaseHistory],
            lockedSeats: [...prev.lockedSeats],
            logs: [...prev.logs],
            activeLot: null,
          };
          openNextLocalLot(forcedNext, true);
          return forcedNext;
        });
      }, 260);
      return () => window.clearTimeout(timer);
    }

    // 3. Turn-by-turn bidding: ONLY act if activeBidderSeatIndex is a Bot
    if (lot.phase !== 'BIDDING' || lot.activeBidderSeatIndex === null) return;
    const activeBot = matchState.seats.find(
      (s) => s.seatIndex === lot.activeBidderSeatIndex && s.isBot
    );
    if (!activeBot) return;

    const timer = window.setTimeout(() => {
      setMatchState((prev) => {
        if (
          prev.status !== 'PLAYING' ||
          !prev.activeLot ||
          prev.activeLot.phase !== 'BIDDING' ||
          prev.activeLot.activeBidderSeatIndex !== activeBot.seatIndex
        ) {
          return prev;
        }
        const seatIdx = activeBot.seatIndex;
        let curr = prev;
        let skipPowerCards = false;
        for (let step = 0; step < 4; step++) {
          if (
            curr.status !== 'PLAYING' ||
            !curr.activeLot ||
            curr.activeLot.phase !== 'BIDDING' ||
            curr.activeLot.activeBidderSeatIndex !== seatIdx ||
            curr.lockedSeats.includes(seatIdx)
          ) {
            return curr;
          }
          const bSm = curr.seatMatches[seatIdx];
          const pool = buildLocalUnavailablePool(curr, seatIdx);
          const decision = chooseAuctionBotBidDecision({
            botName: activeBot.displayName,
            botSeatIndex: seatIdx,
            botFormation: resolveFormation(bSm.formationId),
            botPitchSlots: bSm.pitchSlots,
            botPowerState: bSm.powerState,
            botCoins: bSm.coins,
            activeLot: curr.activeLot,
            mode: AUCTION_MODE_DEF,
            league: curr.league,
            specialCard: curr.specialCard,
            auctionConfig: curr.config,
            unavailablePool: pool,
            turnNumber: curr.turnNumber,
            skipPowerCards: skipPowerCards || step >= 2,
          });

          if (decision.kind === 'CALL_FINAL_WHISTLE') {
            const res = applyLocalAuctionAction(curr, seatIdx, { type: 'SOCCER_CALL_GAME_UP' });
            if (!res.error) return res.next;
            skipPowerCards = true;
            continue;
          }
          if (decision.kind === 'ACTIVATE_BONUS_POWER') {
            const res = applyLocalAuctionAction(curr, seatIdx, {
              type: 'SOCCER_ACTIVATE_BONUS_POWER',
              powerId: decision.powerId,
            });
            if (res.error) {
              skipPowerCards = true;
            } else {
              curr = res.next;
            }
            continue;
          }
          if (decision.kind === 'EXECUTE_TRADE_POWER') {
            const res = applyLocalAuctionAction(curr, seatIdx, {
              type: 'SOCCER_EXECUTE_TRADE_POWER',
              powerId: decision.powerId,
              groupKey: decision.groupKey,
              slotKey: decision.slotKey,
              legendId: decision.legend.athleteId,
            });
            if (res.error) {
              skipPowerCards = true;
            } else {
              curr = res.next;
            }
            continue;
          }
          if (decision.kind === 'PLACE_BID') {
            const res = applyLocalAuctionAction(curr, seatIdx, {
              type: 'AUCTION_PLACE_BID',
              amount: decision.amount,
            });
            if (!res.error) return res.next;
          }
          const passRes = applyLocalAuctionAction(curr, seatIdx, { type: 'AUCTION_PASS_BID' });
          if (!passRes.error) return passRes.next;
          break;
        }
        // Guaranteed forward-progress fallback so bidding can never stall on a bot
        if (
          curr.status === 'PLAYING' &&
          curr.activeLot?.phase === 'BIDDING' &&
          curr.activeLot.activeBidderSeatIndex === seatIdx
        ) {
          const passRes = applyLocalAuctionAction(curr, seatIdx, { type: 'AUCTION_PASS_BID' });
          if (!passRes.error) return passRes.next;
          const forcedNext: LocalAuctionMatchState = {
            ...curr,
            seatMatches: { ...curr.seatMatches },
            auctionDecks: {
              GK: [...curr.auctionDecks.GK],
              DEF: [...curr.auctionDecks.DEF],
              MID: [...curr.auctionDecks.MID],
              ATK: [...curr.auctionDecks.ATK],
            },
            discardMarket: [...curr.discardMarket],
            pendingDiscardBidQueue: [...curr.pendingDiscardBidQueue],
            retiredAthleteIds: [...curr.retiredAthleteIds],
            retiredNames: [...curr.retiredNames],
            ownershipByAthleteId: { ...curr.ownershipByAthleteId },
            purchaseHistory: [...curr.purchaseHistory],
            lockedSeats: [...curr.lockedSeats],
            logs: [...curr.logs],
            activeLot: { ...curr.activeLot },
          };
          resolveLocalActiveLotIfReady(forcedNext, seatIdx);
          return forcedNext;
        }
        return curr;
      });
    }, 400);

    return () => window.clearTimeout(timer);
  }, [matchState, effectivePaused]);

  const { roomSnapshot, soccerSnapshot } = useMemo(() => {
    const isEnded = matchState.status === 'ENDED';
    const finishType = isEnded
      ? matchState.phase === 'ENDED_EMPTY_DECK'
        ? ('EMPTY_DECK' as const)
        : ('FINAL_WHISTLE' as const)
      : null;
    const pool = buildLocalUnavailablePool(matchState, 0);

    const scoredBySeat = new Map<number, ReturnType<typeof scoreSinglePlayerSquad>>();
    for (const s of matchState.seats) {
      const sm = matchState.seatMatches[s.seatIndex];
      scoredBySeat.set(
        s.seatIndex,
        scoreSinglePlayerSquad({
          mode: AUCTION_MODE_DEF,
          league: matchState.league,
          pitchSlots: sm.pitchSlots,
          formation: resolveFormation(sm.formationId),
          specialCard: matchState.specialCard,
          powerState: sm.powerState,
          isCaller: isEnded && matchState.callerSeat === s.seatIndex,
          finishType,
          unavailablePool: pool,
          hotPlayerUnlocked: true,
        })
      );
    }

    const seatSummaries: MultiplayerSeatSummary[] = matchState.seats.map((s) => {
      const sm = matchState.seatMatches[s.seatIndex];
      const frm = resolveFormation(sm.formationId);
      const scored = scoredBySeat.get(s.seatIndex)!;
      const cards = Object.values(sm.pitchSlots).filter((c): c is PlayerCard => c !== null);
      const passedCount = scored.objectiveEval.objectives.filter((o) => o.passed).length;
      return {
        seatIndex: s.seatIndex,
        displayName: s.displayName,
        isBot: s.isBot,
        isHost: s.isHost,
        formationCode: frm.code,
        cardCount: cards.length,
        liveScore: scored.totalMatchPoints,
        powerBonusPts: scored.directBonusPoints,
        teammateBonusPts: scored.teammateBonusPoints,
        ruleBreakActive: false,
        usedLegendCount: cards.filter((c) => isLegendCard(c)).length,
        powerCount: sm.powerState.activationHistory.length,
        teammatesCount: scored.metrics.specialTeammatesCount,
        hotPlayerRevealed: true,
        goldOrHigherCount: scored.metrics.goldOrHigherCount,
        objectivesPassed: scored.objectiveEval.allPassed,
        objectivesCompletedCount: passedCount,
        objectivesTotalCount: scored.objectiveEval.objectives.length,
        xpEligible: false,
        coins: sm.coins,
        squadLocked: matchState.lockedSeats.includes(s.seatIndex),
      };
    });

    const mySm = matchState.seatMatches[0];
    const myScored = scoredBySeat.get(0)!;

    const revealedSquads: SoccerMatchSnapshot['revealedSquads'] = isEnded
      ? Object.fromEntries(
          matchState.seats.map((s) => {
            const sm = matchState.seatMatches[s.seatIndex];
            const sc = scoredBySeat.get(s.seatIndex)!;
            return [
              s.seatIndex,
              {
                formationId: sm.formationId,
                pitchSlots: sm.pitchSlots,
                powerState: sm.powerState,
                finalScore: sc.totalMatchPoints,
                objectivesPassed: sc.objectiveEval.allPassed,
                scoreBreakdown: {
                  basePoints: sc.baseSquadPoints,
                  teammateBonusPoints: sc.teammateBonusPoints,
                  completionBonus: 0,
                  ruleAdjustment: signedModePenalty(sc.modePenaltyPoints),
                  powerBonusPts: sc.directBonusPoints,
                  super7Bonus: 0,
                  finishBonus: sc.callerBonusPoints,
                  defeatPenaltyPoints: sc.defeatPenaltyPoints,
                  incompleteObjectivesPenaltyPoints: sc.incompleteObjectivesPenaltyPoints,
                  nonCallerPenalty: 0,
                  netScore: sc.totalMatchPoints,
                },
              },
            ];
          })
        )
      : null;

    const builtMarket: AuctionMarketListing[] = [];
    for (const pos of POSITIONS) {
      for (const card of matchState.auctionDecks[pos]) {
        if (isLegendCard(card) || isCardRetiredOrOwned(matchState, card)) continue;
        builtMarket.push({
          player: card,
          price: getPlayerMarketPrice(card, matchState.config),
        });
      }
    }
    const marketPlayers = stabilizeMarketListings(builtMarket);

    const nowMs = Date.now();
    const smSnapshot: SoccerMatchSnapshot = {
      kind: 'soccer',
      league: matchState.league,
      modeId: AUCTION_MODE_DEF.id,
      ruleIds: [AUCTION_MODE_DEF.id],
      turnNumber: matchState.turnNumber,
      maxTurns: 99,
      koThreshold: 0,
      activeSeatIndex: matchState.nominatorSeatIndex,
      mySeatIndex: 0,
      phase: matchState.phase,
      finishReason: matchState.finishReason,
      specialCard: matchState.specialCard,
      myHotPlayerRevealed: true,
      myHotPlayerRevealedTurn: 1,
      myHotPlayerRevealedAt: nowMs,
      matchStartedAt: nowMs,
      turnStartedAt: nowMs,
      turnDurationSec: AUCTION_BID_TURN_SECONDS,
      serverNow: nowMs,
      myCanCallFinalWhistle: myScored.canCallFinalWhistle,
      myKoEligible: false,
      mySquadVictoryEligible: myScored.canCallFinalWhistle,
      myPowerBonusPts: myScored.directBonusPoints,
      myScoreBreakdown: {
        basePoints: myScored.baseSquadPoints,
        teammateBonusPoints: myScored.teammateBonusPoints,
        completionBonus: 0,
        ruleAdjustment: signedModePenalty(myScored.modePenaltyPoints),
        powerBonusPts: myScored.directBonusPoints,
        super7Bonus: 0,
        finishBonus: myScored.callerBonusPoints,
        defeatPenaltyPoints: myScored.defeatPenaltyPoints,
        incompleteObjectivesPenaltyPoints: myScored.incompleteObjectivesPenaltyPoints,
        nonCallerPenalty: 0,
        netScore: myScored.totalMatchPoints,
      },
      myUsedTwentyPtsPower: false,
      myRuleBreakActive: false,
      myUsedSavannahPower: (mySm.powerState.usageCounts.SAVANNAH ?? 0) > 0,
      deckCounts: {
        GK: matchState.auctionDecks.GK.length,
        DEF: matchState.auctionDecks.DEF.length,
        MID: matchState.auctionDecks.MID.length,
        ATK: matchState.auctionDecks.ATK.length,
      },
      topDiscard: matchState.discardMarket[0]?.player ?? null,
      discardCount: matchState.discardMarket.length,
      myFormationId: mySm.formationId,
      myPitchSlots: mySm.pitchSlots,
      myDrawnCard: null,
      pickedFromDiscardId: null,
      myPowerState: mySm.powerState,
      myUsedLegendClubs: mySm.powerState.usedTradeKeysByCard.LEGEND_TRADE ?? [],
      myUsedRisingSunPower: (mySm.powerState.usageCounts.RISING_SUN ?? 0) > 0,
      myUsedEuroSupremacyPower: (mySm.powerState.usageCounts.EURO_GLORY ?? 0) > 0,
      myUsedGlobalElevenPower: (mySm.powerState.usageCounts.WORLD_CHAMPIONS ?? 0) > 0,
      myUsedAmericanAlliancePower: (mySm.powerState.usageCounts.AMERICAN_CAPTAIN ?? 0) > 0,
      unavailableAthleteIds: Array.from(pool.athleteIds),
      unavailableNames: Array.from(pool.normalizedNames),
      callerSeat: matchState.callerSeat,
      winnerSeat: matchState.winnerSeat,
      seatSummaries,
      revealedSquads,
      auctionState: {
        config: matchState.config,
        activeLot: matchState.activeLot,
        deckCounts: {
          GK: matchState.auctionDecks.GK.length,
          DEF: matchState.auctionDecks.DEF.length,
          MID: matchState.auctionDecks.MID.length,
          ATK: matchState.auctionDecks.ATK.length,
        },
        nominatorSeatIndex: matchState.nominatorSeatIndex,
        remainingDeckCount:
          matchState.auctionDecks.GK.length +
          matchState.auctionDecks.DEF.length +
          matchState.auctionDecks.MID.length +
          matchState.auctionDecks.ATK.length,
        retiredCount: matchState.retiredAthleteIds.length,
        marketPlayers,
        discardMarket: matchState.discardMarket,
        myCoins: mySm.coins,
        myDirectPurchaseUsed: Boolean(mySm.directPurchaseUsed),
        ...(() => {
          const limit = normalizeAuctionNominations(matchState.config.nominationsPerParticipant);
          const usedBySeat = matchState.nominationsUsedBySeat ?? {};
          const used = usedBySeat[0] ?? 0;
          return {
            myNominationsUsed: used,
            myNominationsRemaining: Math.max(0, limit - used),
            nominationsUsedBySeat: { ...usedBySeat },
          };
        })(),
        seatCoins: Object.fromEntries(
          matchState.seats.map((s) => [s.seatIndex, matchState.seatMatches[s.seatIndex]?.coins ?? 0])
        ),
        purchasedThisTurn: matchState.purchasedThisTurn,
        purchaseHistory: matchState.purchaseHistory,
        ownedAthleteIdsCount: Object.keys(matchState.ownershipByAthleteId).length,
        lockedSeats: matchState.lockedSeats,
      },
      logs: matchState.logs,
    };

    const showDevUi = isDevUiEnabled();
    const roomSnap: MultiplayerRoomSnapshot = {
      code: showDevUi ? 'SOLO-TEST' : 'SOLO',
      roomName: showDevUi ? 'Single Player Auction Test' : 'Single Player Auction',
      status: matchState.status,
      matchNumber: matchState.matchNumber,
      rosterLocked: true,
      createdAt: nowMs,
      myPlayerId: 'local-human',
      mySeatIndex: 0,
      isHost: true,
      config: {
        sport: 'soccer',
        maxPlayers: matchState.seats.length,
        league: matchState.league,
        soccerRuleIds: [AUCTION_MODE_DEF.id],
        nbaMode: 'REGULAR',
        fillWithBots: true,
        auctionBudget: matchState.config.startingCoins,
        auctionPriceOverrides: matchState.config.rarityPrices,
      },
      seats: matchState.seats,
      rematchVotes: [],
      leaderboard: [],
      match: smSnapshot,
    };

    return { roomSnapshot: roomSnap, soccerSnapshot: smSnapshot };
  }, [matchState]);

  return (
    <AuctionModeArena
      room={roomSnapshot}
      sm={soccerSnapshot}
      wsConnected
      serverError={actionError}
      onDismissError={() => setActionError(null)}
      sendWs={handleSendWs}
      onLeaveRoom={leaveSoloMatch}
      settings={settings}
      onUpdateSettings={onUpdateSettings}
      onOpenSettings={onOpenSettings}
      onOpenProfile={onOpenProfile}
      onReturnHome={exitSoloMatch}
      browserFs={browserFs}
      timerPaused={effectivePaused}
      onUiPauseChange={setUiPaused}
      careerXpToast={null}
      mpSpecialCardEarned={null}
    />
  );
};
