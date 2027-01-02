import type { FormationSpec, LeagueName, PlayerCard } from '../data/gddData.ts';
import { getAllCombinedWorldLegends, getLeagueLegends } from '../data/gddData.ts';
import type { GameModeDefinition } from '../data/gameModesRegistry.ts';
import { isCricketPowerCardId } from '../data/cricketConfig.ts';
import { fitsOverseasLimit } from '../data/cricketMatch.ts';
import {
  MATCH_POWER_CARDS,
  POWER_CARDS_REGISTRY,
  POWER_CARD_BY_ID,
  type PowerCardId,
} from '../data/powerCardsRegistry.ts';
import {
  getAllAvailableLegendsWithExtended,
  getCardRarityKey,
  getPlayerContinent,
  getSinglePlayerCardBasePoints,
  isLegendCard,
  isPlayerUnder23,
  isVerifiedEuroWinner,
  isVerifiedWorldCupWinner,
} from '../data/playerMetadata.ts';
import {
  evaluateModeObjectives,
  evaluateSquadMetrics,
  type SquadMetrics,
} from './objectiveValidators.ts';
import { describeCricketNeed, getCricketPowerProgress } from './cricketPowerCards.ts';
import { getActiveTestingConfig, getTemporaryMatchOverrides } from '../config/testingConfig.ts';

export type PowerRuntimeStatus =
  | 'UNAVAILABLE' // Outside mode's cumulative allowed level list
  | 'ACTIVE' // Bonus power card condition met & automatically active
  | 'READY' // Conditions met & limits allow activation
  | 'SELECTING' // Trade or confirmation modal open
  | 'USED' // Reached max uses per match (e.g. 1/1)
  | 'RESTRICTED' // Mode activation limit reached OR condition not yet met
  | 'NO_ELIGIBLE_TRADE'; // Trade condition met, but 0 eligible DB Legends remain

export interface PowerTradeGroup {
  groupKey: string;
  label: string;
  entries: Array<{ slotKey: string; card: PlayerCard }>;
  alreadyUsedThisGroup: boolean;
}

export interface PowerCardEvaluation {
  id: PowerCardId;
  status: PowerRuntimeStatus;
  conditionMet: boolean;
  progressText: string;
  /** Shown on the card itself. Cricket power cards only. */
  progress?: { current: number; target: number };
  usesCount: number;
  maxUses: number;
  /** Raw nominal bonus from definition / overrides */
  nominalBonusPoints: number;
  /** Actual capped bonus points if activated right now */
  effectiveBonusPoints: number;
  /** Whether capped down due to mode direct bonus limit */
  wasTruncatedByCap: boolean;
  /** Already accrued direct bonus points from this card in this match */
  accruedBonusPoints: number;
  tradeGroups: PowerTradeGroup[];
  eligibleTradeCandidatesCount: number;
  disabledReason?: string;
}

export interface MatchPowerState {
  /** Number of activations used this match (bonus + trade combined) */
  activationsUsed: number;
  /** Total direct bonus points awarded from BONUS power cards this match */
  directBonusPointsTotal: number;
  /** Per-card activation count */
  usageCounts: Record<PowerCardId, number>;
  /** Per-card accrued direct bonus points locked in at activation moment */
  bonusPointsByCard: Record<PowerCardId, number>;
  /** Countries already used for Countrymen in this match (1x per country) */
  usedCountrymenCountries: string[];
  /** Groups already traded for same-group prevention */
  usedTradeKeysByCard: Partial<Record<PowerCardId, string[]>>;
  /** Power cards permanently sacrificed via Power Flip */
  flippedPowerIds?: PowerCardId[];
  /** Activation log entries */
  activationHistory: Array<{
    cardId: PowerCardId;
    title: string;
    category: 'BONUS' | 'TRADE';
    bonusAwarded: number;
    tradeSummary?: string;
    turnNumber: number;
  }>;
}

export function createInitialMatchPowerState(): MatchPowerState {
  const usageCounts = Object.fromEntries(
    MATCH_POWER_CARDS.map((p) => [p.id, 0])
  ) as Record<PowerCardId, number>;
  const bonusPointsByCard = Object.fromEntries(
    MATCH_POWER_CARDS.map((p) => [p.id, 0])
  ) as Record<PowerCardId, number>;
  return {
    activationsUsed: 0,
    directBonusPointsTotal: 0,
    usageCounts,
    bonusPointsByCard,
    usedCountrymenCountries: [],
    usedTradeKeysByCard: {},
    flippedPowerIds: [],
    activationHistory: [],
  };
}

export function getEffectiveModeLimits(mode: GameModeDefinition) {
  const testingCfg = getActiveTestingConfig();
  const overrides = getTemporaryMatchOverrides();
  const maxActivations = testingCfg.enforceActivationLimits
    ? overrides.overrideMaxActivations ?? mode.maxActivations
    : 99;
  const maxDirectBonus = testingCfg.enforcePointBonusCaps
    ? overrides.overrideMaxDirectBonus ?? mode.maxDirectBonus
    : 9999;

  return {
    maxActivations,
    maxDirectBonus,
    enforceConditions:
      testingCfg.enforcePowerCardActivationConditions && !overrides.bypassPowerConditions,
    allowAllPowersTemporarily: Boolean(overrides.unlockAllPowerCardsTemporarily),
  };
}

export interface MatchUnavailablePool {
  athleteIds: Set<string>;
  normalizedNames: Set<string>;
}

export function buildUnavailablePool(
  cards: Array<PlayerCard | null | undefined>
): MatchUnavailablePool {
  const athleteIds = new Set<string>();
  const normalizedNames = new Set<string>();
  for (const c of cards) {
    if (!c) continue;
    athleteIds.add(c.athleteId);
    normalizedNames.add(c.name.trim().toLowerCase());
  }
  return { athleteIds, normalizedNames };
}

export function isCardInUnavailablePool(
  card: PlayerCard | null | undefined,
  pool?: MatchUnavailablePool | null
): boolean {
  if (!card || !pool) return false;
  return (
    pool.athleteIds.has(card.athleteId) ||
    pool.normalizedNames.has(card.name.trim().toLowerCase())
  );
}

export function shouldRestrictLegendsToSelectedLeague(
  mode: GameModeDefinition | undefined,
  league: LeagueName
): boolean {
  if (mode?.id === 'mode-balance') return true;
  return league !== 'Champions League';
}

export function shouldRestrictLegendsToSelectedLeagueForPower(
  mode: GameModeDefinition | undefined,
  league: LeagueName,
  _powerId: PowerCardId
): boolean {
  // Whenever playing in a domestic league or World Cup (not Champions League),
  // Legend exchange power cards restrict available Legends strictly to that pool.
  return shouldRestrictLegendsToSelectedLeague(mode, league);
}

const sortedLegendPoolCache = new Map<string, { sourceLen: number; sorted: PlayerCard[] }>();

function getSortedBaseLegendPool(
  league: LeagueName,
  restrictToSelectedLeague: boolean
): PlayerCard[] {
  const key = restrictToSelectedLeague ? `L:${league}` : 'WORLD_EXT';
  const rawSource = restrictToSelectedLeague
    ? getLeagueLegends(league)
    : getAllCombinedWorldLegends();
  const cached = sortedLegendPoolCache.get(key);
  if (cached && cached.sourceLen === rawSource.length) {
    return cached.sorted;
  }
  const basePool = restrictToSelectedLeague
    ? rawSource
    : getAllAvailableLegendsWithExtended(rawSource);
  const sorted = [...basePool].sort(
    (a, b) => b.fifaRating - a.fifaRating || a.name.localeCompare(b.name)
  );
  sortedLegendPoolCache.set(key, { sourceLen: rawSource.length, sorted });
  return sorted;
}

export function getAllEligibleLegendsForPool(
  league: LeagueName,
  pitchCards: PlayerCard[],
  extraExcludedCards: PlayerCard[] = [],
  options?: {
    restrictToSelectedLeague?: boolean;
    unavailablePool?: MatchUnavailablePool | null;
    specialCard?: PlayerCard | null;
  }
): PlayerCard[] {
  const basePool = getSortedBaseLegendPool(league, Boolean(options?.restrictToSelectedLeague));

  const ownedIds = new Set<string>();
  const ownedNames = new Set<string>();

  for (const c of pitchCards) {
    ownedIds.add(c.athleteId);
    ownedNames.add(c.name.trim().toLowerCase());
  }
  for (const c of extraExcludedCards) {
    ownedIds.add(c.athleteId);
    ownedNames.add(c.name.trim().toLowerCase());
  }
  if (options?.specialCard) {
    ownedIds.add(options.specialCard.athleteId);
    ownedNames.add(options.specialCard.name.trim().toLowerCase());
  }
  if (options?.unavailablePool) {
    for (const id of options.unavailablePool.athleteIds) ownedIds.add(id);
    for (const nm of options.unavailablePool.normalizedNames) ownedNames.add(nm);
  }

  return basePool.filter(
    (leg) => !ownedIds.has(leg.athleteId) && !ownedNames.has(leg.name.trim().toLowerCase())
  );
}

export function findTradeGroupsForPower(
  powerId: PowerCardId,
  metrics: SquadMetrics,
  powerState: MatchPowerState
): PowerTradeGroup[] {
  const usedKeys = new Set(powerState.usedTradeKeysByCard[powerId] ?? []);
  const groups: PowerTradeGroup[] = [];

  if (powerId === 'LEGEND_TRADE') {
    for (const [clubKey, grp] of metrics.clubGroups.entries()) {
      if (grp.entries.length >= 3) {
        groups.push({
          groupKey: clubKey,
          label: grp.label,
          entries: grp.entries,
          alreadyUsedThisGroup: usedKeys.has(clubKey),
        });
      }
    }
    return groups;
  }

  if (powerId === 'COUNTRYMEN') {
    const usedCountries = new Set(powerState.usedCountrymenCountries);
    for (const [natKey, grp] of metrics.nationalityGroups.entries()) {
      if (grp.entries.length >= 3) {
        groups.push({
          groupKey: natKey,
          label: grp.label,
          entries: grp.entries,
          alreadyUsedThisGroup: usedCountries.has(natKey) || usedKeys.has(natKey),
        });
      }
    }
    return groups;
  }

  if (isCricketPowerCardId(powerId)) {
    return getCricketPowerProgress(powerId, metrics, [...usedKeys]).groups.map((group) => ({
      ...group,
      alreadyUsedThisGroup: usedKeys.has(group.groupKey),
    }));
  }

  return groups;
}

export function getMatchingLegendsForReplacement(
  powerId: PowerCardId,
  groupKey: string,
  replacedCard: PlayerCard,
  league: LeagueName,
  pitchCards: PlayerCard[],
  options?: {
    restrictToSelectedLeague?: boolean;
    unavailablePool?: MatchUnavailablePool | null;
    specialCard?: PlayerCard | null;
  }
): PlayerCard[] {
  const pool = getAllEligibleLegendsForPool(league, pitchCards, [], options);
  // Position compatibility keeps the 11-player formation legal
  const samePos = pool.filter((leg) => leg.position === replacedCard.position);

  switch (powerId) {
    case 'LEGEND_TRADE':
    case 'COUNTRYMEN':
      return samePos;
    case 'COUNTRYMAN':
    case 'FRANCHISE':
    case 'GOLD_DUCK':
      return samePos.filter((leg) => fitsOverseasLimit(pitchCards, replacedCard, leg));
    default:
      return [];
  }
}

export function evaluateAllPowerCards(
  mode: GameModeDefinition,
  league: LeagueName,
  metrics: SquadMetrics,
  powerState: MatchPowerState,
  selectingCardId?: PowerCardId | null,
  unavailablePool?: MatchUnavailablePool | null,
  specialCard?: PlayerCard | null
): Record<PowerCardId, PowerCardEvaluation> {
  const limits = getEffectiveModeLimits(mode);
  const overrides = getTemporaryMatchOverrides();
  const remainingActivations = Math.max(0, limits.maxActivations - powerState.activationsUsed);
  const remainingBonusCap = Math.max(0, limits.maxDirectBonus - powerState.directBonusPointsTotal);

  const allowedSet = new Set<PowerCardId>(
    limits.allowAllPowersTemporarily ? POWER_CARDS_REGISTRY.map((p) => p.id) : mode.allowedPowerCards
  );
  const flippedSet = new Set<PowerCardId>(powerState.flippedPowerIds ?? []);

  const results = {} as Record<PowerCardId, PowerCardEvaluation>;
  let autoBonusConsumed = 0;

  for (const def of MATCH_POWER_CARDS) {
    const usesCount = powerState.usageCounts[def.id] ?? 0;
    const accruedBonus = powerState.bonusPointsByCard[def.id] ?? 0;
    const isAllowedInMode = allowedSet.has(def.id);
    const isFlipped = flippedSet.has(def.id);
    const restrictForCard = shouldRestrictLegendsToSelectedLeagueForPower(mode, league, def.id);
    const cardLegendOptions = {
      restrictToSelectedLeague: restrictForCard,
      unavailablePool,
      specialCard,
    };

    let conditionMet = false;
    let progressText = '';
    let progress: PowerCardEvaluation['progress'];
    let nominalBonus = def.baseBonusPoints;
    let tradeGroups: PowerTradeGroup[] = [];
    let eligibleCandidatesCount = 0;

    if (def.id === 'CHEMISTRY' && overrides.overrideChemistryBonus != null) {
      nominalBonus = overrides.overrideChemistryBonus;
    }

    switch (def.id) {
      case 'LEGEND_TRADE': {
        tradeGroups = findTradeGroupsForPower('LEGEND_TRADE', metrics, powerState);
        const usedKeys = new Set(powerState.usedTradeKeysByCard.LEGEND_TRADE ?? []);
        let topUnusedClubCount = 0;
        for (const [clubKey, grp] of metrics.clubGroups.entries()) {
          if (!usedKeys.has(clubKey)) {
            topUnusedClubCount = Math.max(topUnusedClubCount, grp.entries.length);
          }
        }
        const unusedGroups = tradeGroups.filter((g) => !g.alreadyUsedThisGroup);
        conditionMet = !limits.enforceConditions || unusedGroups.length > 0;
        progressText =
          unusedGroups.length > 0
            ? `${unusedGroups.length} club${unusedGroups.length > 1 ? 's' : ''} ready`
            : usedKeys.size > 0 && tradeGroups.length > 0
            ? `Club used · ${Math.min(3, topUnusedClubCount)}/3 new`
            : `${Math.min(3, topUnusedClubCount)}/3 same club`;
        if (unusedGroups.length > 0) {
          for (const grp of unusedGroups) {
            for (const entry of grp.entries) {
              eligibleCandidatesCount += getMatchingLegendsForReplacement(
                'LEGEND_TRADE',
                grp.groupKey,
                entry.card,
                league,
                metrics.cards,
                cardLegendOptions
              ).length;
            }
          }
        }
        break;
      }
      case 'GOLDMAN': {
        conditionMet = !limits.enforceConditions || metrics.goldCount >= 5;
        progressText = `${metrics.goldCount}/5 Gold`;
        break;
      }
      case 'CHEMISTRY': {
        const topClubCount = Array.from(metrics.clubGroups.values()).reduce(
          (m, g) => Math.max(m, g.entries.length),
          0
        );
        conditionMet = !limits.enforceConditions || topClubCount >= 4;
        progressText = `${Math.min(4, topClubCount)}/4 same club`;
        break;
      }
      case 'COUNTRYMEN': {
        tradeGroups = findTradeGroupsForPower('COUNTRYMEN', metrics, powerState);
        const unusedGroups = tradeGroups.filter((g) => !g.alreadyUsedThisGroup);
        conditionMet = !limits.enforceConditions || unusedGroups.length > 0;
        progressText = `${metrics.maxSameNationalityCount}/3 same nation`;
        for (const grp of unusedGroups) {
          for (const entry of grp.entries) {
            eligibleCandidatesCount += getMatchingLegendsForReplacement(
              'COUNTRYMEN',
              grp.groupKey,
              entry.card,
              league,
              metrics.cards,
              cardLegendOptions
            ).length;
          }
        }
        break;
      }
      case 'GOLD_RUSH': {
        conditionMet = !limits.enforceConditions || metrics.goldOrHigherCount >= 8;
        progressText = `${metrics.goldOrHigherCount}/8 Gold+`;
        break;
      }
      case 'TEN_PLUS': {
        conditionMet = !limits.enforceConditions || metrics.under23Count >= 3;
        progressText = `${metrics.under23Count}/3 U23`;
        break;
      }
      case 'EURO_GLORY': {
        conditionMet = !limits.enforceConditions || metrics.europeCount >= 11;
        progressText = `${metrics.europeCount}/11 European`;
        break;
      }
      case 'AMERICAN_CAPTAIN': {
        conditionMet = !limits.enforceConditions || metrics.americasCount >= 5;
        progressText = `${metrics.americasCount}/5 Americas`;
        break;
      }
      case 'SAVANNAH': {
        conditionMet = !limits.enforceConditions || metrics.africaCount >= 4;
        progressText = `${metrics.africaCount}/4 Africa`;
        break;
      }
      case 'RISING_SUN': {
        conditionMet = !limits.enforceConditions || metrics.asiaCount >= 2;
        progressText = `${metrics.asiaCount}/2 Asia`;
        break;
      }
      case 'VIKINGS': {
        conditionMet = !limits.enforceConditions || metrics.nordicCount >= 3;
        progressText = `${metrics.nordicCount}/3 Nordic`;
        break;
      }
      case 'WORLD_CHAMPIONS': {
        const perWinner = overrides.overrideWorldChampionsPerWinner ?? def.perPlayerBonusPoints ?? 10;
        const cardCap = overrides.overrideWorldChampionsCap ?? def.maxCardBonusCap ?? 30;
        const count = metrics.worldCupWinnerCount;
        nominalBonus = Math.min(cardCap, count * perWinner);
        conditionMet = !limits.enforceConditions || count >= 1;
        progressText = `${count} WC (${nominalBonus > 0 ? `+${nominalBonus}` : 'min 1'})`;
        break;
      }
      default: {
        if (!isCricketPowerCardId(def.id) || !isAllowedInMode) break;
        progress = getCricketPowerProgress(def.id, metrics, powerState.usedTradeKeysByCard[def.id]);
        conditionMet = !limits.enforceConditions || progress.current >= progress.target;
        progressText = `${progress.current}/${describeCricketNeed(def.id, league)}`;
        if (def.category === 'BONUS') break;
        tradeGroups = findTradeGroupsForPower(def.id, metrics, powerState);
        if (usesCount >= def.maxUsesPerMatch) break;
        for (const grp of tradeGroups) {
          for (const entry of grp.entries) {
            eligibleCandidatesCount += getMatchingLegendsForReplacement(
              def.id,
              grp.groupKey,
              entry.card,
              league,
              metrics.cards,
              cardLegendOptions
            ).length;
          }
        }
        break;
      }
    }

    if (def.category === 'BONUS') {
      if (isAllowedInMode && isFlipped) {
        results[def.id] = {
          id: def.id,
          status: 'USED',
          conditionMet: false,
          progressText,
          progress,
          usesCount: 1,
          maxUses: def.maxUsesPerMatch,
          nominalBonusPoints: nominalBonus,
          effectiveBonusPoints: 0,
          wasTruncatedByCap: false,
          accruedBonusPoints: 0,
          tradeGroups,
          eligibleTradeCandidatesCount: 0,
          disabledReason: 'Converted via Power Flip',
        };
        continue;
      }
      const remainingAutoBonus = Math.max(0, limits.maxDirectBonus - autoBonusConsumed);
      const bonusEffective = conditionMet ? Math.min(nominalBonus, remainingAutoBonus) : 0;
      const bonusTruncated = conditionMet && nominalBonus > 0 && bonusEffective < nominalBonus;
      let bonusStatus: PowerRuntimeStatus = 'UNAVAILABLE';
      let bonusDisabledReason: string | undefined;

      if (!isAllowedInMode) {
        bonusStatus = 'UNAVAILABLE';
        bonusDisabledReason = `Available at Lv.${def.firstAvailableLevel}+`;
      } else if (conditionMet) {
        autoBonusConsumed += bonusEffective;
        bonusStatus = 'ACTIVE';
        bonusDisabledReason = undefined;
      } else {
        bonusStatus = 'RESTRICTED';
        bonusDisabledReason = `Requires: ${def.activationCondition}`;
      }

      results[def.id] = {
        id: def.id,
        status: bonusStatus,
        conditionMet,
        progressText,
        progress,
        usesCount: conditionMet ? 1 : 0,
        maxUses: def.maxUsesPerMatch,
        nominalBonusPoints: nominalBonus,
        effectiveBonusPoints: bonusEffective,
        wasTruncatedByCap: bonusTruncated,
        accruedBonusPoints: bonusEffective,
        tradeGroups,
        eligibleTradeCandidatesCount: 0,
        disabledReason: bonusDisabledReason,
      };
      continue;
    }

    const effectiveBonusPoints = 0;
    const wasTruncatedByCap = false;

    let status: PowerRuntimeStatus = 'UNAVAILABLE';
    let disabledReason: string | undefined;

    if (!isAllowedInMode) {
      status = 'UNAVAILABLE';
      disabledReason = `Available at Lv.${def.firstAvailableLevel}+`;
    } else if (isFlipped) {
      status = 'USED';
      conditionMet = false;
      eligibleCandidatesCount = 0;
      disabledReason = 'Converted via Power Flip';
    } else if (usesCount >= def.maxUsesPerMatch) {
      status = 'USED';
      disabledReason = 'Used in this match';
    } else if (remainingActivations <= 0) {
      status = 'RESTRICTED';
      disabledReason = `Max ${limits.maxActivations} power activations reached`;
    } else if (!conditionMet) {
      status = 'RESTRICTED';
      disabledReason =
        def.id === 'LEGEND_TRADE' && tradeGroups.length > 0
          ? 'Eligible club already used this match — build 3 players from a different club'
          : `Requires: ${def.activationCondition}`;
    } else if (eligibleCandidatesCount === 0) {
      status = 'NO_ELIGIBLE_TRADE';
      disabledReason = restrictForCard
        ? `No available ${league} Legends match this slot's position`
        : 'Condition met, but no eligible DB Legend matches slot position';
    } else if (selectingCardId === def.id) {
      status = 'SELECTING';
    } else {
      status = 'READY';
    }

    results[def.id] = {
      id: def.id,
      status,
      conditionMet,
      progressText,
      progress,
      usesCount: isFlipped ? def.maxUsesPerMatch : usesCount,
      maxUses: def.maxUsesPerMatch,
      nominalBonusPoints: nominalBonus,
      effectiveBonusPoints,
      wasTruncatedByCap,
      accruedBonusPoints: accruedBonus,
      tradeGroups,
      eligibleTradeCandidatesCount: eligibleCandidatesCount,
      disabledReason,
    };
  }

  return results;
}

export interface TradePreviewImpact {
  outgoingCard: PlayerCard;
  incomingLegend: PlayerCard;
  pointDelta: number;
  objectivesBeforePassed: number;
  objectivesAfterPassed: number;
  objectivesBroken: string[];
  objectivesNewlyCompleted: string[];
  willCompleteAllObjectives: boolean;
  willTrigger100KO: boolean;
}

export function previewTradeImpact(
  pitchSlots: Record<string, PlayerCard | null>,
  formation: FormationSpec,
  mode: GameModeDefinition,
  specialCard: PlayerCard | null | undefined,
  powerState: MatchPowerState,
  targetSlotKey: string,
  incomingLegend: PlayerCard,
  hotPlayerUnlocked?: boolean
): TradePreviewImpact | null {
  const outgoing = pitchSlots[targetSlotKey];
  if (!outgoing) return null;

  const isBalancedMode = mode.id === 'mode-balance';
  const isMysteryMode = mode.id === 'mode-mystery';
  const effectiveSpecial = isMysteryMode && hotPlayerUnlocked === false ? null : specialCard;
  const allowTmBonus = isBalancedMode || (isMysteryMode && hotPlayerUnlocked !== false);
  const koThreshold = mode.koThreshold ?? 100;

  const beforeMetrics = evaluateSquadMetrics(pitchSlots, formation, effectiveSpecial);
  const beforeTotal =
    beforeMetrics.baseSquadPoints +
    (allowTmBonus ? beforeMetrics.teammateBonusPoints : 0) +
    powerState.directBonusPointsTotal;
  const beforeEval = evaluateModeObjectives(mode, beforeMetrics, beforeTotal, {
    hotPlayerUnlocked,
  });

  const simulatedPitch = { ...pitchSlots, [targetSlotKey]: incomingLegend };
  const afterMetrics = evaluateSquadMetrics(simulatedPitch, formation, effectiveSpecial);
  const afterTotal =
    afterMetrics.baseSquadPoints +
    (allowTmBonus ? afterMetrics.teammateBonusPoints : 0) +
    powerState.directBonusPointsTotal;
  const afterEval = evaluateModeObjectives(mode, afterMetrics, afterTotal, {
    hotPlayerUnlocked,
  });

  const objectivesBroken: string[] = [];
  const objectivesNewlyCompleted: string[] = [];

  for (let i = 0; i < beforeEval.objectives.length; i++) {
    const b = beforeEval.objectives[i];
    const a = afterEval.objectives[i];
    if (b.passed && !a.passed) objectivesBroken.push(a.rule.label);
    if (!b.passed && a.passed) objectivesNewlyCompleted.push(a.rule.label);
  }

  return {
    outgoingCard: outgoing,
    incomingLegend,
    pointDelta: afterTotal - beforeTotal,
    objectivesBeforePassed: beforeEval.objectives.filter((o) => o.passed).length,
    objectivesAfterPassed: afterEval.objectives.filter((o) => o.passed).length,
    objectivesBroken,
    objectivesNewlyCompleted,
    willCompleteAllObjectives: afterEval.allPassed,
    willTrigger100KO:
      afterMetrics.isLegalXI && afterTotal >= koThreshold && afterEval.koObjectivesPassed,
  };
}

export function activateBonusPowerCard(
  powerId: PowerCardId,
  mode: GameModeDefinition,
  league: LeagueName,
  pitchSlots: Record<string, PlayerCard | null>,
  formation: FormationSpec,
  specialCard: PlayerCard | null | undefined,
  powerState: MatchPowerState,
  turnNumber: number
): { ok: boolean; error?: string; nextPowerState: MatchPowerState; awardedBonus: number } {
  const def = POWER_CARD_BY_ID[powerId];
  if (!def || def.category !== 'BONUS') {
    return { ok: false, error: 'Invalid bonus power card.', nextPowerState: powerState, awardedBonus: 0 };
  }

  const metrics = evaluateSquadMetrics(pitchSlots, formation, specialCard);
  const evals = evaluateAllPowerCards(mode, league, metrics, powerState);
  const cardEval = evals[powerId];

  if (!cardEval || cardEval.status !== 'READY') {
    return {
      ok: false,
      error: cardEval?.disabledReason ?? 'Power card cannot be activated right now.',
      nextPowerState: powerState,
      awardedBonus: 0,
    };
  }

  const awardedBonus = cardEval.effectiveBonusPoints;
  if (awardedBonus <= 0) {
    return {
      ok: false,
      error: 'Direct bonus cap reached for this match.',
      nextPowerState: powerState,
      awardedBonus: 0,
    };
  }

  const nextState: MatchPowerState = {
    ...powerState,
    activationsUsed: powerState.activationsUsed + 1,
    directBonusPointsTotal: powerState.directBonusPointsTotal + awardedBonus,
    usageCounts: {
      ...powerState.usageCounts,
      [powerId]: (powerState.usageCounts[powerId] ?? 0) + 1,
    },
    bonusPointsByCard: {
      ...powerState.bonusPointsByCard,
      [powerId]: (powerState.bonusPointsByCard[powerId] ?? 0) + awardedBonus,
    },
    activationHistory: [
      ...powerState.activationHistory,
      {
        cardId: powerId,
        title: def.title,
        category: 'BONUS',
        bonusAwarded: awardedBonus,
        turnNumber,
      },
    ],
  };

  return { ok: true, nextPowerState: nextState, awardedBonus };
}

export function executeLegendaryTradePower(
  powerId: PowerCardId,
  groupKey: string,
  targetSlotKey: string,
  incomingLegend: PlayerCard,
  mode: GameModeDefinition,
  league: LeagueName,
  pitchSlots: Record<string, PlayerCard | null>,
  formation: FormationSpec,
  specialCard: PlayerCard | null | undefined,
  powerState: MatchPowerState,
  turnNumber: number,
  unavailablePool?: MatchUnavailablePool | null
): {
  ok: boolean;
  error?: string;
  nextPitchSlots: Record<string, PlayerCard | null>;
  nextPowerState: MatchPowerState;
  displacedCard?: PlayerCard;
} {
  const def = POWER_CARD_BY_ID[powerId];
  if (!def || def.category !== 'TRADE') {
    return {
      ok: false,
      error: 'Invalid trade power card.',
      nextPitchSlots: pitchSlots,
      nextPowerState: powerState,
    };
  }

  const metrics = evaluateSquadMetrics(pitchSlots, formation, specialCard);
  const evals = evaluateAllPowerCards(
    mode,
    league,
    metrics,
    powerState,
    null,
    unavailablePool,
    specialCard
  );
  const cardEval = evals[powerId];
  if (!cardEval || cardEval.status !== 'READY') {
    return {
      ok: false,
      error: cardEval?.disabledReason ?? 'Trade power card cannot be activated.',
      nextPitchSlots: pitchSlots,
      nextPowerState: powerState,
    };
  }

  const targetGroup = cardEval.tradeGroups.find((g) => g.groupKey === groupKey);
  if (!targetGroup || targetGroup.alreadyUsedThisGroup) {
    return {
      ok: false,
      error: targetGroup?.alreadyUsedThisGroup
        ? `This ${def.title} club has already been used in this match.`
        : 'Selected club no longer meets the activation condition.',
      nextPitchSlots: pitchSlots,
      nextPowerState: powerState,
    };
  }

  const replacedCard = pitchSlots[targetSlotKey];
  if (!replacedCard) {
    return {
      ok: false,
      error: 'Selected slot has no player to trade.',
      nextPitchSlots: pitchSlots,
      nextPowerState: powerState,
    };
  }

  if (isCricketPowerCardId(powerId) && !targetGroup.entries.some((entry) => entry.slotKey === targetSlotKey)) {
    return {
      ok: false,
      error: `${def.title} needs one of the players that qualified.`,
      nextPitchSlots: pitchSlots,
      nextPowerState: powerState,
    };
  }

  // Revalidate replacement is strictly eligible, matches position, league, & match-wide uniqueness
  const restrictToSelectedLeague = shouldRestrictLegendsToSelectedLeagueForPower(
    mode,
    league,
    powerId
  );
  const eligible = getMatchingLegendsForReplacement(
    powerId,
    groupKey,
    replacedCard,
    league,
    metrics.cards,
    { restrictToSelectedLeague, unavailablePool, specialCard }
  );
  if (!eligible.some((l) => l.athleteId === incomingLegend.athleteId)) {
    return {
      ok: false,
      error: `${incomingLegend.name} is not an available ${restrictToSelectedLeague ? league : ''} trade target for ${replacedCard.name}.`,
      nextPitchSlots: pitchSlots,
      nextPowerState: powerState,
    };
  }

  const nextPitchSlots = {
    ...pitchSlots,
    [targetSlotKey]: incomingLegend,
  };

  const prevGroupKeys = powerState.usedTradeKeysByCard[powerId] ?? [];
  const nextUsedCountries =
    powerId === 'COUNTRYMEN' && !powerState.usedCountrymenCountries.includes(groupKey)
      ? [...powerState.usedCountrymenCountries, groupKey]
      : powerState.usedCountrymenCountries;

  const nextPowerState: MatchPowerState = {
    ...powerState,
    activationsUsed: powerState.activationsUsed + 1,
    usageCounts: {
      ...powerState.usageCounts,
      [powerId]: (powerState.usageCounts[powerId] ?? 0) + 1,
    },
    usedCountrymenCountries: nextUsedCountries,
    usedTradeKeysByCard: {
      ...powerState.usedTradeKeysByCard,
      [powerId]: prevGroupKeys.includes(groupKey) ? prevGroupKeys : [...prevGroupKeys, groupKey],
    },
    activationHistory: [
      ...powerState.activationHistory,
      {
        cardId: powerId,
        title: def.title,
        category: 'TRADE',
        bonusAwarded: 0,
        tradeSummary: `${replacedCard.name} → ${incomingLegend.name}`,
        turnNumber,
      },
    ],
  };

  return {
    ok: true,
    nextPitchSlots,
    nextPowerState,
    displacedCard: replacedCard,
  };
}
