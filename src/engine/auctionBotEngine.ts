import type { FormationSpec, LeagueName, PlayerCard, Position } from '../data/gddData.ts';
import { fitsOverseasLimit, hasPlaceForPlayer } from '../data/cricketMatch.ts';
import type { GameModeDefinition } from '../data/gameModesRegistry.ts';
import { TRADE_POWER_CARD_IDS, type PowerCardId } from '../data/powerCardsRegistry.ts';
import {
  getCardRarityKey,
  isLegendCard,
  isSpecialPlayerTeammate,
} from '../data/playerMetadata.ts';
import {
  getPlayerMarketPrice,
  type AuctionModeConfig,
} from '../config/auctionConfig.ts';
import type { AuctionActiveLot, AuctionDiscardListing } from '../types/multiplayer.ts';
import {
  activateBonusPowerCard,
  getMatchingLegendsForReplacement,
  previewTradeImpact,
  shouldRestrictLegendsToSelectedLeagueForPower,
  type MatchPowerState,
  type MatchUnavailablePool,
} from './powerCardEngine.ts';
import { extractSlotPositionFromKey } from './objectiveValidators.ts';
import { scoreSinglePlayerSquad } from './matchEngine.ts';

export type AuctionBotDecision =
  | { kind: 'CALL_FINAL_WHISTLE' }
  | { kind: 'ACTIVATE_BONUS_POWER'; powerId: PowerCardId }
  | {
      kind: 'EXECUTE_TRADE_POWER';
      powerId: PowerCardId;
      groupKey: string;
      slotKey: string;
      legend: PlayerCard;
    }
  | { kind: 'PLACE_BID'; amount: number }
  | { kind: 'PASS_BID' };

export type AuctionBotRegularTurnDecision =
  | { kind: 'CALL_FINAL_WHISTLE' }
  | { kind: 'ACTIVATE_BONUS_POWER'; powerId: PowerCardId }
  | {
      kind: 'EXECUTE_TRADE_POWER';
      powerId: PowerCardId;
      groupKey: string;
      slotKey: string;
      legend: PlayerCard;
    }
  | { kind: 'NOMINATE_PLAYER'; athleteId: string; source: 'MARKET' | 'DISCARD' }
  | { kind: 'END_TURN' };

/**
 * Evaluates a bot manager's regular turn in Auction Mode:
 * checks Final Whistle, free Power Cards, Shared Open Discard bargains,
 * and Player Market targets to nominate for live bidding — or ends turn if none.
 */
export function chooseAuctionBotRegularTurnAction(params: {
  botFormation: FormationSpec;
  botPitchSlots: Record<string, PlayerCard | null>;
  botPowerState: MatchPowerState;
  botCoins: number;
  marketPlayers: PlayerCard[];
  discardMarket: AuctionDiscardListing[];
  mode: GameModeDefinition;
  league: LeagueName;
  specialCard: PlayerCard | null | undefined;
  auctionConfig: AuctionModeConfig;
  unavailablePool: MatchUnavailablePool;
  turnNumber: number;
  skipPowerCards?: boolean;
}): AuctionBotRegularTurnDecision {
  const {
    botFormation,
    botPitchSlots,
    botPowerState,
    botCoins,
    marketPlayers,
    discardMarket,
    mode,
    league,
    specialCard,
    auctionConfig,
    unavailablePool,
    turnNumber,
    skipPowerCards = false,
  } = params;

  const curScore = scoreSinglePlayerSquad({
    pitchSlots: botPitchSlots,
    formation: botFormation,
    mode,
    league,
    specialCard,
    powerState: botPowerState,
    isCaller: false,
    finishType: null,
    unavailablePool,
    hotPlayerUnlocked: true,
  });

  if (!skipPowerCards && curScore.canCallFinalWhistle) {
    return { kind: 'CALL_FINAL_WHISTLE' };
  }

  const baseEvalValue = evaluateAuctionCandidateSquad({
    pitchSlots: botPitchSlots,
    formation: botFormation,
    mode,
    league,
    specialCard,
    powerState: botPowerState,
  });

  if (!skipPowerCards) {
    // Check ready Trade Power Cards first
    let bestTrade: { decision: AuctionBotRegularTurnDecision; value: number } | null = null;
    for (const tId of TRADE_POWER_CARD_IDS) {
      const ev = curScore.powerEvals[tId];
      if (!ev || ev.status !== 'READY') continue;
      for (const grp of ev.tradeGroups.filter((g) => !g.alreadyUsedThisGroup)) {
        for (const entry of grp.entries) {
          if (specialCard && entry.card.athleteId === specialCard.athleteId) continue;
          if (isLegendCard(entry.card) && tId !== 'COUNTRYMEN') continue;
          const restrictForPower = shouldRestrictLegendsToSelectedLeagueForPower(mode, league, tId);
          const candidates = getMatchingLegendsForReplacement(
            tId,
            grp.groupKey,
            entry.card,
            league,
            curScore.metrics.cards,
            { restrictToSelectedLeague: restrictForPower, unavailablePool, specialCard: null }
          );
          for (const leg of candidates) {
            const impact = previewTradeImpact(
              botPitchSlots,
              botFormation,
              mode,
              specialCard,
              botPowerState,
              entry.slotKey,
              leg,
              true
            );
            if (!impact || impact.objectivesBroken.length > 0) continue;
            const simPitch = { ...botPitchSlots, [entry.slotKey]: leg };
            const simVal = evaluateAuctionCandidateSquad({
              pitchSlots: simPitch,
              formation: botFormation,
              mode,
              league,
              specialCard,
              powerState: botPowerState,
            });
            if (simVal > baseEvalValue && (!bestTrade || simVal > bestTrade.value)) {
              bestTrade = {
                decision: {
                  kind: 'EXECUTE_TRADE_POWER',
                  powerId: tId,
                  groupKey: grp.groupKey,
                  slotKey: entry.slotKey,
                  legend: leg,
                },
                value: simVal,
              };
            }
          }
        }
      }
    }
    if (bestTrade) return bestTrade.decision;
  }

  // Evaluate affordable candidates from BOTH Shared Open Discard & Player Market
  type BuyOption = {
    source: 'MARKET' | 'DISCARD';
    player: PlayerCard;
    price: number;
  };
  const prioritized: BuyOption[] = [];
  const seen = new Set<string>();
  const addOpt = (opt: BuyOption) => {
    if (opt.price > botCoins || isLegendCard(opt.player)) return;
    if (seen.has(opt.player.athleteId)) return;
    seen.add(opt.player.athleteId);
    prioritized.push(opt);
  };

  for (const d of discardMarket) {
    addOpt({ source: 'DISCARD', player: d.player, price: d.minPrice });
  }
  for (const c of marketPlayers) {
    if (isSpecialPlayerTeammate(c, specialCard)) {
      addOpt({ source: 'MARKET', player: c, price: getPlayerMarketPrice(c, auctionConfig) });
    }
  }
  const byPos: Record<Position, PlayerCard[]> = { GK: [], DEF: [], MID: [], ATK: [] };
  for (const c of marketPlayers) {
    if (!isLegendCard(c) && getPlayerMarketPrice(c, auctionConfig) <= botCoins) {
      byPos[c.position].push(c);
    }
  }
  for (const pos of ['GK', 'DEF', 'MID', 'ATK'] as Position[]) {
    byPos[pos]
      .sort((a, b) => b.fifaRating - a.fifaRating)
      .slice(0, 8)
      .forEach((c) =>
        addOpt({ source: 'MARKET', player: c, price: getPlayerMarketPrice(c, auctionConfig) })
      );
  }

  let bestBuy: { decision: AuctionBotRegularTurnDecision; netGain: number } | null = null;
  for (const opt of prioritized) {
    const slotKey = chooseAuctionBotSlotForWonCard({
      player: opt.player,
      botFormation,
      botPitchSlots,
      botPowerState,
      mode,
      league,
      specialCard,
    });
    if (!slotKey) continue;
    const existing = botPitchSlots[slotKey];
    if (existing && isLegendCard(existing)) continue;
    if (
      existing &&
      isSpecialPlayerTeammate(existing, specialCard) &&
      !isSpecialPlayerTeammate(opt.player, specialCard) &&
      curScore.metrics.specialTeammatesCount <= 4
    ) {
      continue;
    }
    const simPitch = { ...botPitchSlots, [slotKey]: opt.player };
    const simVal = evaluateAuctionCandidateSquad({
      pitchSlots: simPitch,
      formation: botFormation,
      mode,
      league,
      specialCard,
      powerState: botPowerState,
    });
    const rawGain = simVal - baseEvalValue;
    if (rawGain <= 12) continue;
    const netGain = rawGain - opt.price * 0.42;
    if (!bestBuy || netGain > bestBuy.netGain) {
      bestBuy = {
        decision: {
          kind: 'NOMINATE_PLAYER',
          athleteId: opt.player.athleteId,
          source: opt.source,
        },
        netGain,
      };
    }
  }

  if (bestBuy) return bestBuy.decision;
  return { kind: 'END_TURN' };
}

/**
 * Picks the highest-need non-empty positional deck (GK, DEF, MID, ATK)
 * for an Auction Mode bot to nominate onto the live Auction Block.
 */
export function chooseAuctionBotDeckPosition(params: {
  botPitchSlots: Record<string, PlayerCard | null>;
  deckCounts: Record<Position, number>;
  specialCard: PlayerCard | null | undefined;
}): Position | null {
  const { botPitchSlots, deckCounts, specialCard } = params;
  const available = (['GK', 'DEF', 'MID', 'ATK'] as Position[]).filter(
    (p) => (deckCounts[p] ?? 0) > 0
  );
  if (available.length === 0) return null;

  const scorePos = (pos: Position): number => {
    const entries = Object.entries(botPitchSlots).filter(
      ([k]) => extractSlotPositionFromKey(k) === pos
    );
    if (entries.length === 0) return -100;
    let urgency = 0;
    for (const [, card] of entries) {
      if (!card) {
        urgency += 200;
        continue;
      }
      const rarity = getCardRarityKey(card);
      const isTm = isSpecialPlayerTeammate(card, specialCard);
      if (rarity === 'LEGEND') urgency += 2;
      else if (rarity === 'BRONZE') urgency += isTm ? 30 : 120;
      else if (rarity === 'SILVER') urgency += isTm ? 15 : 70;
      else if (rarity === 'GOLD') urgency += isTm ? 10 : 32;
      else if (rarity === 'ELITE') urgency += 8;
    }
    return urgency / entries.length + Math.min(deckCounts[pos] ?? 0, 15) * 0.5;
  };

  available.sort((a, b) => scorePos(b) - scorePos(a));
  return available[0] ?? null;
}

/**
 * Picks the best specific non-Legend player from the available position pools
 * for a bot nominator to put up for bidding (starting at minimum price).
 */
export function chooseAuctionBotNomination(params: {
  botFormation: FormationSpec;
  botPitchSlots: Record<string, PlayerCard | null>;
  botPowerState: MatchPowerState;
  botCoins: number;
  availablePlayers: PlayerCard[];
  mode: GameModeDefinition;
  league: LeagueName;
  specialCard: PlayerCard | null | undefined;
  auctionConfig: AuctionModeConfig;
}): PlayerCard | null {
  const {
    botFormation,
    botPitchSlots,
    botPowerState,
    botCoins,
    availablePlayers,
    mode,
    league,
    specialCard,
    auctionConfig,
  } = params;

  const affordable = availablePlayers.filter(
    (c) =>
      !isLegendCard(c) &&
      getPlayerMarketPrice(c, auctionConfig) <= botCoins &&
      hasPlaceForPlayer(botPitchSlots, c)
  );
  if (affordable.length === 0) return null;

  const baseEval = evaluateAuctionCandidateSquad({
    pitchSlots: botPitchSlots,
    formation: botFormation,
    mode,
    league,
    specialCard,
    powerState: botPowerState,
  });

  // Evaluate top candidates per position (Hot Teammates + highest rating + cheap upgrades)
  const prioritized: PlayerCard[] = [];
  const seen = new Set<string>();
  const addCandidate = (c: PlayerCard) => {
    if (seen.has(c.athleteId)) return;
    seen.add(c.athleteId);
    prioritized.push(c);
  };

  for (const c of affordable) {
    if (isSpecialPlayerTeammate(c, specialCard)) addCandidate(c);
  }
  const byPos: Record<Position, PlayerCard[]> = { GK: [], DEF: [], MID: [], ATK: [] };
  for (const c of affordable) {
    byPos[c.position].push(c);
  }
  for (const pos of ['GK', 'DEF', 'MID', 'ATK'] as Position[]) {
    const sorted = byPos[pos].sort((a, b) => b.fifaRating - a.fifaRating);
    sorted.slice(0, 8).forEach(addCandidate);
  }

  let bestCard: PlayerCard | null = null;
  let bestScore = -Infinity;

  for (const candidate of prioritized) {
    const slotKey = chooseAuctionBotSlotForWonCard({
      player: candidate,
      botFormation,
      botPitchSlots,
      botPowerState,
      mode,
      league,
      specialCard,
    });
    if (!slotKey) continue;
    const simPitch = { ...botPitchSlots, [slotKey]: candidate };
    const simVal = evaluateAuctionCandidateSquad({
      pitchSlots: simPitch,
      formation: botFormation,
      mode,
      league,
      specialCard,
      powerState: botPowerState,
    });
    const price = getPlayerMarketPrice(candidate, auctionConfig);
    const netGain = simVal - baseEval - price * 0.45;
    if (netGain > bestScore) {
      bestScore = netGain;
      bestCard = candidate;
    }
  }

  return bestCard ?? prioritized[0] ?? affordable[0];
}

function evaluateAuctionCandidateSquad(params: {
  pitchSlots: Record<string, PlayerCard | null>;
  formation: FormationSpec;
  mode: GameModeDefinition;
  league: LeagueName;
  specialCard: PlayerCard | null | undefined;
  powerState: MatchPowerState;
}): number {
  const { pitchSlots, formation, mode, league, specialCard, powerState } = params;

  const score = scoreSinglePlayerSquad({
    pitchSlots,
    formation,
    mode,
    league,
    specialCard,
    powerState,
    isCaller: false,
    finishType: null,
    skipPowerEvals: false,
    hotPlayerUnlocked: true,
  });

  if (!score.metrics.isLegalXI) return -100000;
  if (score.canCallFinalWhistle) return 100000 + score.totalMatchPoints * 20;

  let value = score.totalMatchPoints * 18;

  // Mandatory 3+ Hot Player teammates + 4th teammate (+10P bonus)
  const tmCount = score.metrics.specialTeammatesCount;
  value += Math.min(3, tmCount) * 280;
  if (tmCount >= 4) value += 140;

  // Club pairs/triples for free Legend Trades
  const usedLegendClubs = new Set(powerState.usedTradeKeysByCard.LEGEND_TRADE ?? []);
  for (const [clubKey, grp] of score.metrics.clubGroups.entries()) {
    if (usedLegendClubs.has(clubKey)) continue;
    const nonLegendCount = grp.entries.filter((e) => !isLegendCard(e.card)).length;
    if (nonLegendCount >= 3) value += 165;
    else if (nonLegendCount === 2) value += 55;
  }

  // Countrymen & Asian/African/Americas synergies
  const usedCountries = new Set(powerState.usedCountrymenCountries ?? []);
  for (const [natKey, grp] of score.metrics.nationalityGroups.entries()) {
    if (!usedCountries.has(natKey) && grp.entries.length >= 2) {
      value += grp.entries.length >= 3 ? 130 : 35;
    }
  }
  if (
    score.metrics.asiaCount >= 2 &&
    !(powerState.usageCounts.RISING_SUN > 0)
  ) {
    value += 120;
  }
  if (
    score.metrics.eliteCount >= 2 &&
    !(powerState.usageCounts.ELITE_SQUAD > 0)
  ) {
    value += 65;
  }

  return value;
}

/**
 * Picks the highest-value compatible-position slot for a won auction player.
 */
export function chooseAuctionBotSlotForWonCard(params: {
  player: PlayerCard;
  botFormation: FormationSpec;
  botPitchSlots: Record<string, PlayerCard | null>;
  botPowerState: MatchPowerState;
  mode: GameModeDefinition;
  league: LeagueName;
  specialCard: PlayerCard | null | undefined;
}): string | null {
  const {
    player,
    botFormation,
    botPitchSlots,
    botPowerState,
    mode,
    league,
    specialCard,
  } = params;

  const squad = Object.values(botPitchSlots);
  const compatibleKeys = Object.keys(botPitchSlots).filter(
    (slotKey) =>
      extractSlotPositionFromKey(slotKey) === player.position &&
      fitsOverseasLimit(squad, botPitchSlots[slotKey], player)
  );
  if (compatibleKeys.length === 0) return null;

  let bestSlot: string | null = null;
  let bestVal = -Infinity;

  for (const slotKey of compatibleKeys) {
    const existing = botPitchSlots[slotKey];
    const simPitch = { ...botPitchSlots, [slotKey]: player };
    let val = evaluateAuctionCandidateSquad({
      pitchSlots: simPitch,
      formation: botFormation,
      mode,
      league,
      specialCard,
      powerState: botPowerState,
    });
    // Strong reluctance to overwrite an existing Legend with a non-Legend
    if (existing && isLegendCard(existing) && !isLegendCard(player)) {
      val -= 600;
    }
    if (val > bestVal) {
      bestVal = val;
      bestSlot = slotKey;
    }
  }

  return bestSlot ?? compatibleKeys[0];
}

/**
 * Evaluates a live Auction Mode lot (Random Deck or Open Discard) and returns
 * the bot's optimal action: Final Whistle, Free Power Card (Trade/Bonus), Bid, or Pass.
 */
export function chooseAuctionBotBidDecision(params: {
  botName: string;
  botSeatIndex: number;
  botFormation: FormationSpec;
  botPitchSlots: Record<string, PlayerCard | null>;
  botPowerState: MatchPowerState;
  botCoins: number;
  activeLot: AuctionActiveLot | null;
  mode: GameModeDefinition;
  league: LeagueName;
  specialCard: PlayerCard | null | undefined;
  auctionConfig: AuctionModeConfig;
  unavailablePool: MatchUnavailablePool;
  turnNumber: number;
  skipPowerCards?: boolean;
}): AuctionBotDecision {
  const {
    botSeatIndex,
    botFormation,
    botPitchSlots,
    botPowerState,
    botCoins,
    activeLot,
    mode,
    league,
    specialCard,
    unavailablePool,
    skipPowerCards = false,
  } = params;

  const curScore = scoreSinglePlayerSquad({
    pitchSlots: botPitchSlots,
    formation: botFormation,
    mode,
    league,
    specialCard,
    powerState: botPowerState,
    isCaller: false,
    finishType: null,
    unavailablePool,
    hotPlayerUnlocked: true,
  });

  // 1. If already legal & >=85 pts & >=3 Hot Teammates -> Final Whistle!
  if (!skipPowerCards && curScore.canCallFinalWhistle) {
    return { kind: 'CALL_FINAL_WHISTLE' };
  }

  const baseEvalValue = evaluateAuctionCandidateSquad({
    pitchSlots: botPitchSlots,
    formation: botFormation,
    mode,
    league,
    specialCard,
    powerState: botPowerState,
  });

  // 2. Power Cards are only allowed on a manager's regular turn when choosing a player to bid
  // (never during an active bidding round), so skip directly to bidding evaluation.

  // 3. Evaluate the live activeLot for turn-by-turn bidding
  if (!activeLot || activeLot.phase !== 'BIDDING') {
    return { kind: 'PASS_BID' };
  }
  if (
    activeLot.activeBidderSeatIndex !== null &&
    activeLot.activeBidderSeatIndex !== botSeatIndex
  ) {
    return { kind: 'PASS_BID' };
  }
  if (activeLot.excludedSeatIndex === botSeatIndex) {
    return { kind: 'PASS_BID' };
  }
  if (activeLot.passedSeatIndices.includes(botSeatIndex)) {
    return { kind: 'PASS_BID' };
  }
  if (activeLot.highestBidderSeat === botSeatIndex) {
    return { kind: 'PASS_BID' };
  }

  const minRequiredBid =
    activeLot.highestBidderSeat === null
      ? activeLot.basePrice
      : activeLot.currentBid + activeLot.minIncrement;

  if (botCoins < minRequiredBid) {
    return { kind: 'PASS_BID' };
  }

  const player = activeLot.player;
  const bestSlotKey = chooseAuctionBotSlotForWonCard({
    player,
    botFormation,
    botPitchSlots,
    botPowerState,
    mode,
    league,
    specialCard,
  });
  if (!bestSlotKey) {
    return { kind: 'PASS_BID' };
  }

  const existing = botPitchSlots[bestSlotKey];
  if (existing && isLegendCard(existing)) {
    return { kind: 'PASS_BID' };
  }
  // Protect mandatory Hot Player teammates unless incoming player is also a Hot Teammate
  if (
    existing &&
    isSpecialPlayerTeammate(existing, specialCard) &&
    !isSpecialPlayerTeammate(player, specialCard) &&
    curScore.metrics.specialTeammatesCount <= 4
  ) {
    return { kind: 'PASS_BID' };
  }

  const simPitch = { ...botPitchSlots, [bestSlotKey]: player };
  const simVal = evaluateAuctionCandidateSquad({
    pitchSlots: simPitch,
    formation: botFormation,
    mode,
    league,
    specialCard,
    powerState: botPowerState,
  });
  const rawGain = simVal - baseEvalValue;
  if (rawGain <= 18) {
    return { kind: 'PASS_BID' };
  }

  const isHotTm = isSpecialPlayerTeammate(player, specialCard);
  const tmCount = curScore.metrics.specialTeammatesCount;

  // Personality variance across bots (-25, 0, +25) so auctions resolve naturally
  const personalityOffset = ((botSeatIndex % 3) - 1) * 25;

  let maxWillingBid = activeLot.basePrice;
  if (isHotTm && tmCount < 3) {
    maxWillingBid = Math.max(activeLot.basePrice + 175, activeLot.basePrice * 2.5);
  } else if (isHotTm && tmCount === 3) {
    maxWillingBid = Math.max(activeLot.basePrice + 125, activeLot.basePrice * 2);
  } else if (rawGain >= 150) {
    maxWillingBid = activeLot.basePrice + Math.min(200, Math.round(rawGain * 0.55));
  } else if (rawGain >= 60) {
    maxWillingBid = activeLot.basePrice + Math.min(125, Math.round(rawGain * 0.45));
  } else {
    maxWillingBid = activeLot.basePrice + 25;
  }

  // Round to nearest increment and clamp to available coins
  maxWillingBid =
    Math.floor((maxWillingBid + personalityOffset) / activeLot.minIncrement) *
    activeLot.minIncrement;
  maxWillingBid = Math.min(botCoins, Math.max(activeLot.basePrice, maxWillingBid));

  // Don't overpay for a non-teammate Bronze when budget is getting low
  if (!isHotTm && activeLot.basePrice <= 25 && rawGain < 100 && minRequiredBid > 50) {
    return { kind: 'PASS_BID' };
  }

  if (minRequiredBid <= maxWillingBid && minRequiredBid <= botCoins) {
    return { kind: 'PLACE_BID', amount: minRequiredBid };
  }

  return { kind: 'PASS_BID' };
}

/**
 * The player a bot puts up for bidding: a Hot teammate it still needs, or one of the best upgrades for the price. Null
 * when nobody would improve its squad.
 */
export function pickPlayerToBid<T>(
  players: readonly T[],
  judge: (player: T) => { gain: number; price: number; isNeeded: boolean }
): T | null {
  const ranked = players
    .map((player) => ({ player, ...judge(player) }))
    .filter(({ gain, isNeeded }) => gain > 0 || isNeeded)
    .map((entry) => ({ ...entry, value: entry.gain * 22 + (entry.isNeeded ? 260 : 0) - entry.price }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);
  return ranked.length > 0 ? ranked[Math.floor(Math.random() * ranked.length)].player : null;
}
