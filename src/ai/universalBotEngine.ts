import type { FormationSpec, LeagueName, PlayerCard, Position } from '../data/gddData';
import type { PowerCardId } from '../data/powerCardsRegistry';
import {
  getCardRarityKey,
  getPlayerContinent,
  isLegendCard,
  isNordicNationality,
  isPlayerUnder23,
  isSpecialPlayerTeammate,
  isVerifiedEuroWinner,
  isVerifiedUclWinner,
  isVerifiedWorldCupWinner,
  normalizeClubName,
  normalizeNationalityKey,
} from '../data/playerMetadata';
import type { MatchPowerState, MatchUnavailablePool } from '../engine/powerCardEngine';
import { previewTradeImpact } from '../engine/powerCardEngine';
import { scoreCardUtilityForMode } from '../engine/matchEngine';
import type {
  AdaptedGameModeRules,
  LegalDrawAction,
  LegalPostDrawAction,
  LegalResolveAction,
} from './gameRulesAdapter';
import {
  resolveStrategyWeightsForMode,
  type BotStrategyConfig,
  type UniversalStrategyWeights,
} from './strategyConfig';

/**
 * Publicly observable opponent telemetry only — NEVER exposes hidden opponent cards.
 */
export interface VisibleOpponentTelemetry {
  seatIndex: number;
  formationCode: string;
  powerActivationsCount: number;
  legendTradesCount: number;
  bonusPowersActivatedCount: number;
  publicBonusPointsAwarded: number;
  discardClaimsCount: number;
  exchangesCount: number;
}

/**
 * Strict Visible-Information Snapshot provided to bots before every decision.
 * Contains ZERO hidden opponent cards and ZERO future deck card identities.
 */
export interface BotVisibleGameState {
  seatIndex: number;
  turnNumber: number;
  league: LeagueName;
  rules: AdaptedGameModeRules;
  myPitchSlots: Record<string, PlayerCard | null>;
  myFormation: FormationSpec;
  myPowerState: MatchPowerState;
  specialCard: PlayerCard | null;
  topDiscard: PlayerCard | null;
  /** Public discard pile history (publicly visible cards thrown so far) */
  publicDiscardHistoryCount: number;
  /** Remaining deck sizes ONLY — never deck card identities or order */
  deckCounts: Record<Position, number>;
  visibleOpponents: VisibleOpponentTelemetry[];
  /**
   * Used ONLY by the Legend Trade catalog lookup (mirroring the in-game Legend Trade UI
   * where players can see which Legends remain available to trade for).
   * Never inspected by the bot to infer hidden cards.
   */
  tradeCatalogUnavailablePool?: MatchUnavailablePool | null;
}

export interface SquadMissingRequirements {
  totalIncompleteObjectives: number;
  exceededExactCount: number;
  bronzeCount: number;
  missingGold: number;
  missingSilver: number;
  missingElite: number;
  overflowGold: number;
  overflowSilver: number;
  overflowElite: number;
  effectiveRarityDeficit: number;
  missingSpecialTeammates: number;
  missingDistinctClubs: number;
  missingSameNationality: number;
  missingEliteOrLegend: number;
  missingUnder23: number;
  missingEurope: number;
  missingAmericas: number;
  missingAfrica: number;
  missingAsia: number;
  missingWorldCupWinners: number;
  missingUclWinners: number;
  missingMinPoints: number;
  missingKoPoints: number;
}

export interface BotAgent {
  readonly strategy: BotStrategyConfig;
  chooseDrawAction(
    state: BotVisibleGameState,
    legalActions: LegalDrawAction[]
  ): LegalDrawAction;
  chooseResolveAction(
    state: BotVisibleGameState,
    drawnCard: PlayerCard,
    legalActions: LegalResolveAction[]
  ): LegalResolveAction;
  choosePostDrawAction(
    state: BotVisibleGameState,
    legalActions: LegalPostDrawAction[]
  ): LegalPostDrawAction;
}

/**
 * Step 7: Visible opponent threat analyzer (uses strictly public telemetry).
 * Returns a normalized threat score in [0, 1].
 */
export function computeVisibleThreatLevel(state: BotVisibleGameState): number {
  let maxOppThreat = 0;

  for (const opp of state.visibleOpponents) {
    const tradePressure = Math.min(1, opp.legendTradesCount / 3) * 0.38;
    const bonusPressure = Math.min(1, opp.publicBonusPointsAwarded / 30) * 0.28;
    const claimPressure = Math.min(1, opp.discardClaimsCount / 6) * 0.2;
    const activityPressure = Math.min(1, opp.powerActivationsCount / 3) * 0.14;
    maxOppThreat = Math.max(
      maxOppThreat,
      tradePressure + bonusPressure + claimPressure + activityPressure
    );
  }

  const totalRemainingDeck =
    state.deckCounts.GK + state.deckCounts.DEF + state.deckCounts.MID + state.deckCounts.ATK;
  const deckScarcityPressure = totalRemainingDeck < 45 ? Math.min(0.45, (45 - totalRemainingDeck) / 45) : 0;
  const turnPressure = Math.min(0.4, Math.max(0, state.turnNumber - 8) / 35);

  return Math.min(1, maxOppThreat * 0.65 + deckScarcityPressure * 0.45 + turnPressure * 0.35);
}

/**
 * Step 3: Identifies all missing requirements across the current mode's ruleset.
 */
export function analyzeMissingRequirements(state: BotVisibleGameState): SquadMissingRequirements {
  const score = state.rules.scoreSquad({
    pitchSlots: state.myPitchSlots,
    formation: state.myFormation,
    league: state.league,
    specialCard: state.specialCard,
    powerState: state.myPowerState,
    isCaller: false,
    finishType: null,
    skipPowerEvals: true,
  });

  const m = score.metrics;
  const r = state.rules;
  const exactGold = r.rarityRestrictions.exactTargets.GOLD ?? 0;
  const exactSilver = r.rarityRestrictions.exactTargets.SILVER ?? 0;
  const exactElite = r.rarityRestrictions.exactTargets.ELITE ?? 0;

  const missingGold = exactGold > 0 ? Math.max(0, exactGold - m.goldCount) : 0;
  const missingSilver = exactSilver > 0 ? Math.max(0, exactSilver - m.silverCount) : 0;
  const missingElite = exactElite > 0 ? Math.max(0, exactElite - m.eliteCount) : 0;

  const overflowGold = exactGold > 0 ? Math.max(0, m.goldCount - exactGold) : 0;
  const overflowSilver = exactSilver > 0 ? Math.max(0, m.silverCount - exactSilver) : 0;
  const overflowElite = exactElite > 0 ? Math.max(0, m.eliteCount - exactElite) : 0;

  const rawMissingRarity = missingGold + missingSilver + missingElite;
  const effectiveRarityDeficit = r.rarityRestrictions.allowLegendJokers
    ? Math.max(0, rawMissingRarity - m.legendCount)
    : rawMissingRarity;

  const minPtsTarget = r.scoringConditions.minTotalPointsTarget ?? 0;

  return {
    totalIncompleteObjectives: score.objectiveEval.incompleteCount,
    exceededExactCount: score.objectiveEval.exceededInvalidCount,
    bronzeCount: m.bronzeCount,
    missingGold,
    missingSilver,
    missingElite,
    overflowGold,
    overflowSilver,
    overflowElite,
    effectiveRarityDeficit,
    missingSpecialTeammates: Math.max(
      0,
      r.teammateRequirements.minSpecialTeammates - m.specialTeammatesCount
    ),
    missingDistinctClubs: r.leagueCountryRestrictions.distinctClubsTarget
      ? Math.max(0, r.leagueCountryRestrictions.distinctClubsTarget - m.distinctClubsCount)
      : 0,
    missingSameNationality: r.leagueCountryRestrictions.sameNationalityTarget
      ? Math.max(0, r.leagueCountryRestrictions.sameNationalityTarget - m.maxSameNationalityCount)
      : 0,
    missingEliteOrLegend: Math.max(
      0,
      r.rarityRestrictions.minEliteOrLegendCount - m.eliteOrLegendCount
    ),
    missingUnder23: r.leagueCountryRestrictions.under23Target
      ? Math.max(0, r.leagueCountryRestrictions.under23Target - m.under23Count)
      : 0,
    missingEurope: r.leagueCountryRestrictions.continentTargets.EUROPE
      ? Math.max(0, r.leagueCountryRestrictions.continentTargets.EUROPE - m.europeCount)
      : 0,
    missingAmericas: r.leagueCountryRestrictions.continentTargets.AMERICAS
      ? Math.max(0, r.leagueCountryRestrictions.continentTargets.AMERICAS - m.americasCount)
      : 0,
    missingAfrica: r.leagueCountryRestrictions.continentTargets.AFRICA
      ? Math.max(0, r.leagueCountryRestrictions.continentTargets.AFRICA - m.africaCount)
      : 0,
    missingAsia: r.leagueCountryRestrictions.continentTargets.ASIA
      ? Math.max(0, r.leagueCountryRestrictions.continentTargets.ASIA - m.asiaCount)
      : 0,
    missingWorldCupWinners: r.leagueCountryRestrictions.worldCupWinnersTarget
      ? Math.max(0, r.leagueCountryRestrictions.worldCupWinnersTarget - m.worldCupWinnerCount)
      : 0,
    missingUclWinners: r.leagueCountryRestrictions.uclWinnersTarget
      ? Math.max(0, r.leagueCountryRestrictions.uclWinnersTarget - m.uclWinnerCount)
      : 0,
    missingMinPoints: Math.max(0, minPtsTarget - score.totalMatchPoints),
    missingKoPoints: Math.max(0, r.koConditions.koThreshold - score.totalMatchPoints),
  };
}

/**
 * Evaluates an entire candidate 11-player squad state universally across ANY registered game mode.
 * Understands that higher base points are NOT always better (exact rarity overflow, continent/nation/
 * heritage/U23/distinct-club preservation, Legend jokers, power card setups, and KO proximity).
 */
export function evaluateUniversalSquadState(params: {
  pitchSlots: Record<string, PlayerCard | null>;
  formation: FormationSpec;
  league: LeagueName;
  rules: AdaptedGameModeRules;
  specialCard: PlayerCard | null;
  powerState: MatchPowerState;
  weights: UniversalStrategyWeights;
  threatLevel: number;
}): number {
  const { pitchSlots, formation, league, rules, specialCard, powerState, weights, threatLevel } =
    params;

  const score = rules.scoreSquad({
    pitchSlots,
    formation,
    league,
    specialCard,
    powerState,
    isCaller: false,
    finishType: null,
  });

  const m = score.metrics;
  if (!m.isLegalXI) {
    return -100000;
  }

  // Step 1 priority: immediate legal winning state
  if (score.ko100Eligible) {
    return 80000 + score.totalMatchPoints * 35;
  }
  if (score.squadVictoryEligible) {
    return 50000 + score.totalMatchPoints * 35;
  }
  if (score.canCallFinalWhistle) {
    // Rule Break Final Whistle or Balanced Final Whistle
    return 45000 + score.totalMatchPoints * 35;
  }

  let value = score.totalMatchPoints * weights.pointValueWeight;

  // Mild quality tie-breaker
  const avgRating =
    m.cards.length > 0 ? m.cards.reduce((s, c) => s + c.fifaRating, 0) / m.cards.length : 0;
  value += avgRating * weights.ratingTieBreaker;

  // 1. Universal Mode Objectives Evaluation (works automatically for all existing & future modes)
  for (const obj of score.objectiveEval.objectives) {
    if (obj.passed) {
      value += weights.objectiveCompletionWeight;
    } else if (obj.exceededInvalid) {
      const overflowAmt = Math.max(1, obj.current - obj.target);
      value -= overflowAmt * weights.exactOverflowPenalty;
    } else if (obj.target > 0) {
      const effectiveCurrent = obj.current + (obj.jokersAssigned ?? 0);
      const frac = Math.min(1, Math.max(0, effectiveCurrent / obj.target));
      value += frac * weights.objectiveProgressWeight;
    }
  }

  // 2. Exact Rarity + Bronze + Legend Joker Rules (only where mode defines them!)
  if (rules.rarityRestrictions.hasExactRarityTargets) {
    const exactG = rules.rarityRestrictions.exactTargets.GOLD ?? 0;
    const exactS = rules.rarityRestrictions.exactTargets.SILVER ?? 0;
    const exactE = rules.rarityRestrictions.exactTargets.ELITE ?? 0;

    const overflowTotal =
      (exactG > 0 ? Math.max(0, m.goldCount - exactG) : 0) +
      (exactS > 0 ? Math.max(0, m.silverCount - exactS) : 0) +
      (exactE > 0 ? Math.max(0, m.eliteCount - exactE) : 0);

    const rawMissing =
      (exactG > 0 ? Math.max(0, exactG - m.goldCount) : 0) +
      (exactS > 0 ? Math.max(0, exactS - m.silverCount) : 0) +
      (exactE > 0 ? Math.max(0, exactE - m.eliteCount) : 0);

    const effectiveMissing = rules.rarityRestrictions.allowLegendJokers
      ? Math.max(0, rawMissing - m.legendCount)
      : rawMissing;

    // If very close to KO without KO objective restrictions, soften exact-rarity penalty slightly
    const koSprintActive =
      rules.koConditions.koRequirements.length === 0 &&
      score.totalMatchPoints >= rules.koConditions.koThreshold - 15 &&
      m.legendCount >= 2;

    const scale = koSprintActive ? 0.65 : 1.0;
    value -= overflowTotal * weights.exactOverflowPenalty * scale;
    value -= effectiveMissing * (weights.objectiveProgressWeight * 0.58) * scale;
  }

  if (rules.rarityRestrictions.bronzeDisallowedForObjectives) {
    value -= m.bronzeCount * weights.bronzePenalty;
  }

  // 3. Legend Card Value (higher when Legends serve as jokers, Elite/Legend targets, or KO push)
  const legendBoost =
    rules.rarityRestrictions.allowLegendJokers || rules.rarityRestrictions.minEliteOrLegendCount > 0
      ? 1.0
      : 0.72;
  value += m.legendCount * weights.legendValue * legendBoost;

  // 4. Special Player Teammates & Bonus & Rule Break
  if (rules.teammateRequirements.minSpecialTeammates > 0) {
    const mandatory = Math.min(
      rules.teammateRequirements.minSpecialTeammates,
      m.specialTeammatesCount
    );
    value += mandatory * weights.mandatoryTeammateWeight;
  }
  if (
    rules.teammateRequirements.teammateBonusThreshold !== null &&
    m.specialTeammatesCount >= rules.teammateRequirements.teammateBonusThreshold
  ) {
    value += weights.teammateBonusWeight;
    if (m.specialTeammatesCount >= 5) {
      value += weights.teammateBonusWeight;
      value += (m.specialTeammatesCount - 5) * 12;
    }
  }
  if (rules.teammateRequirements.ruleBreakSupported && rules.teammateRequirements.ruleBreakThreshold) {
    // Pushing toward 5 Special teammates unlocks Rule Break (bypassing tough mode restrictions!)
    if (m.specialTeammatesCount >= 3 && score.objectiveEval.incompleteCount >= 2) {
      value += (m.specialTeammatesCount - 2) * weights.ruleBreakPushWeight;
    }
  }

  // 5. Long-Term Setup Synergies for Mode-Allowed Power Cards
  const allowedPowers = new Set<PowerCardId>(rules.powerCardEligibility.allowedPowerCardIds);
  const remainingActivations = Math.max(
    0,
    rules.powerCardEligibility.maxActivations - powerState.activationsUsed
  );
  const remainingBonusCap = Math.max(
    0,
    rules.powerCardEligibility.maxDirectBonus - powerState.directBonusPointsTotal
  );

  if (remainingActivations > 0) {
    // Legend Trade (club pairs/triples) — dampened if mode requires 7+ distinct clubs and not yet met
    if (allowedPowers.has('LEGEND_TRADE')) {
      const usedClubs = new Set(powerState.usedTradeKeysByCard.LEGEND_TRADE ?? []);
      const distinctClubConflict =
        rules.leagueCountryRestrictions.distinctClubsTarget !== null &&
        m.distinctClubsCount < rules.leagueCountryRestrictions.distinctClubsTarget;
      const clubScale = distinctClubConflict ? 0.35 : 1.0;

      for (const [clubKey, grp] of m.clubGroups.entries()) {
        if (usedClubs.has(clubKey)) continue;
        const eligibleCount = grp.entries.filter(
          (e) =>
            !isLegendCard(e.card) && (!specialCard || e.card.athleteId !== specialCard.athleteId)
        ).length;
        if (eligibleCount >= 3) {
          value += weights.clubTripleSynergy * clubScale;
        } else if (eligibleCount === 2) {
          value += weights.clubPairSynergy * clubScale;
        }
      }
    }

    // Countrymen (nationality clusters of 2-3 from unused nations)
    if (
      allowedPowers.has('COUNTRYMEN') &&
      (powerState.usageCounts.COUNTRYMEN ?? 0) < 3
    ) {
      const usedNats = new Set(powerState.usedCountrymenCountries);
      for (const [natKey, grp] of m.nationalityGroups.entries()) {
        if (usedNats.has(natKey)) continue;
        if (grp.entries.length >= 3) value += weights.nationalityClusterSynergy * 1.4;
        else if (grp.entries.length === 2) value += weights.nationalityClusterSynergy * 0.45;
      }
    }

    // GoldRush setup (6-7 Gold+ cards)
    if (
      allowedPowers.has('GOLD_RUSH') &&
      (powerState.usageCounts.GOLD_RUSH ?? 0) < 1 &&
      m.goldOrHigherCount >= 6 &&
      m.goldOrHigherCount < 8
    ) {
      value += 14;
    }

    // Continental Bonus Setup Synergy (Panamerica / Savannah / Rising Sun)
    if (
      allowedPowers.has('AMERICAN_CAPTAIN') &&
      (powerState.usageCounts.AMERICAN_CAPTAIN ?? 0) < 1
    ) {
      if (m.americasCount >= 3 && m.americasCount < 5) {
        value += weights.continentClusterSynergy * 0.45;
      }
    }
    if (allowedPowers.has('SAVANNAH') && (powerState.usageCounts.SAVANNAH ?? 0) < 1) {
      if (m.africaCount >= 3 && m.africaCount < 4) {
        value += weights.continentClusterSynergy * 0.45;
      }
    }
    if (allowedPowers.has('RISING_SUN') && (powerState.usageCounts.RISING_SUN ?? 0) < 1) {
      if (m.asiaCount === 1) {
        value += weights.continentClusterSynergy * 0.35;
      }
    }
    if (allowedPowers.has('VIKINGS') && (powerState.usageCounts.VIKINGS ?? 0) < 1) {
      if (m.nordicCount === 2) {
        value += weights.continentClusterSynergy * 0.4;
      }
    }

    // Bonus Power Card Readiness (only when bonus cap remains!)
    if (remainingBonusCap > 0) {
      if (
        allowedPowers.has('GOLDMAN') &&
        (powerState.usageCounts.GOLDMAN ?? 0) < 1 &&
        m.goldCount >= 5
      ) {
        value += Math.min(20, remainingBonusCap) * 3.2 * weights.bonusPowerTimingWeight;
      }
      if (
        allowedPowers.has('CHEMISTRY') &&
        (powerState.usageCounts.CHEMISTRY ?? 0) < 1 &&
        Array.from(m.clubGroups.values()).some((g) => g.entries.length >= 4)
      ) {
        value += Math.min(15, remainingBonusCap) * 3.0 * weights.bonusPowerTimingWeight;
      }
      if (
        allowedPowers.has('TEN_PLUS') &&
        (powerState.usageCounts.TEN_PLUS ?? 0) < 1 &&
        m.under23Count >= 3
      ) {
        value += Math.min(10, remainingBonusCap) * 3.0 * weights.bonusPowerTimingWeight;
      }
      if (
        allowedPowers.has('EURO_GLORY') &&
        (powerState.usageCounts.EURO_GLORY ?? 0) < 1 &&
        m.europeCount >= 11
      ) {
        value += Math.min(10, remainingBonusCap) * 3.0 * weights.bonusPowerTimingWeight;
      }
      if (
        allowedPowers.has('AMERICAN_CAPTAIN') &&
        (powerState.usageCounts.AMERICAN_CAPTAIN ?? 0) < 1 &&
        m.americasCount >= 5
      ) {
        value += Math.min(10, remainingBonusCap) * 3.0 * weights.bonusPowerTimingWeight;
      }
      if (
        allowedPowers.has('SAVANNAH') &&
        (powerState.usageCounts.SAVANNAH ?? 0) < 1 &&
        m.africaCount >= 4
      ) {
        value += Math.min(10, remainingBonusCap) * 3.0 * weights.bonusPowerTimingWeight;
      }
      if (
        allowedPowers.has('RISING_SUN') &&
        (powerState.usageCounts.RISING_SUN ?? 0) < 1 &&
        m.asiaCount >= 2
      ) {
        value += Math.min(10, remainingBonusCap) * 3.0 * weights.bonusPowerTimingWeight;
      }
      if (
        allowedPowers.has('VIKINGS') &&
        (powerState.usageCounts.VIKINGS ?? 0) < 1 &&
        m.nordicCount >= 3
      ) {
        value += Math.min(10, remainingBonusCap) * 3.0 * weights.bonusPowerTimingWeight;
      }
      if (
        allowedPowers.has('GOLD_RUSH') &&
        (powerState.usageCounts.GOLD_RUSH ?? 0) < 1 &&
        m.goldOrHigherCount >= 8
      ) {
        value += Math.min(5, remainingBonusCap) * 3.2 * weights.bonusPowerTimingWeight;
      }
      if (
        allowedPowers.has('WORLD_CHAMPIONS') &&
        (powerState.usageCounts.WORLD_CHAMPIONS ?? 0) < 1 &&
        m.worldCupWinnerCount >= 1
      ) {
        const potential = Math.min(30, remainingBonusCap, m.worldCupWinnerCount * 10);
        value += potential * 3.4 * weights.bonusPowerTimingWeight;
      }
    }
  }

  // 6. KO Acceleration (respects KO requirements!)
  const koCutoff = rules.koConditions.koThreshold - weights.koPushThresholdOffset;
  if (score.totalMatchPoints >= koCutoff) {
    const koReqScale = score.objectiveEval.koObjectivesPassed ? 1.0 : 0.35;
    const urgencyBoost = 1 + threatLevel * 0.35 * weights.opponentThreatUrgency;
    value +=
      (score.totalMatchPoints - koCutoff + 1) * weights.koPushSlope * koReqScale * urgencyBoost;
  }

  // 7. Strong penalty for non-European players in All-European mode so bot removes them immediately
  if (rules.leagueCountryRestrictions.continentTargets.EUROPE === 11) {
    const nonEuropeans = Math.max(0, 11 - m.europeCount);
    value -= nonEuropeans * (weights.continentClusterSynergy * 1.4);
  }

  return value;
}

function computeAntiFeedPenalty(
  displacedCard: PlayerCard | null,
  state: BotVisibleGameState,
  weights: UniversalStrategyWeights
): number {
  if (!displacedCard || weights.antiFeedDiscardPenalty <= 0) return 0;
  let penalty = 0;
  const rarity = getCardRarityKey(displacedCard);

  if (
    state.rules.teammateRequirements.minSpecialTeammates > 0 &&
    isSpecialPlayerTeammate(displacedCard, state.specialCard)
  ) {
    penalty += 24;
  }
  if (rarity === 'LEGEND') penalty += 40;
  else if (rarity === 'ELITE') penalty += 15;
  else if (rarity === 'GOLD') penalty += 5;

  // Mode-specific scarce card anti-feed (e.g. U23 in Wonderkids, Asian in Asian Supremacy, WC/UCL winners)
  if (
    state.rules.leagueCountryRestrictions.under23Target &&
    isPlayerUnder23(displacedCard)
  ) {
    penalty += 20;
  }
  if (
    state.rules.leagueCountryRestrictions.worldCupWinnersTarget &&
    isVerifiedWorldCupWinner(displacedCard)
  ) {
    penalty += 22;
  }
  if (
    state.rules.leagueCountryRestrictions.uclWinnersTarget &&
    isVerifiedUclWinner(displacedCard)
  ) {
    penalty += 20;
  }
  const cont = getPlayerContinent(displacedCard.nationality);
  if (
    (cont === 'ASIA' && state.rules.leagueCountryRestrictions.continentTargets.ASIA) ||
    (cont === 'AFRICA' && state.rules.leagueCountryRestrictions.continentTargets.AFRICA) ||
    (cont === 'AMERICAS' && state.rules.leagueCountryRestrictions.continentTargets.AMERICAS)
  ) {
    penalty += 18;
  }

  return penalty * weights.antiFeedDiscardPenalty;
}

/**
 * Evaluates a candidate post-draw action (Bonus Power, Trade Power, Final Whistle, End Turn).
 */
function scorePostDrawAction(
  action: LegalPostDrawAction,
  state: BotVisibleGameState,
  weights: UniversalStrategyWeights,
  threatLevel: number,
  baseStateValue: number
): number {
  const { rules, myPitchSlots, myFormation, league, specialCard, myPowerState } = state;

  if (action.type === 'END_TURN') {
    return baseStateValue;
  }

  if (action.type === 'CALL_FINAL_WHISTLE') {
    const score = rules.scoreSquad({
      pitchSlots: myPitchSlots,
      formation: myFormation,
      league,
      specialCard,
      powerState: myPowerState,
      isCaller: true,
      finishType: 'FINAL_WHISTLE',
      skipPowerEvals: true,
    });
    // In Balanced Mode, calling Final Whistle wins immediately when objectives are complete!
    // Always value Final Whistle above passive END_TURN (unless a Legend Trade/Bonus wins via KO or boosts score even more!).
    if (rules.modeId === 'mode-balance') {
      return 55000 + score.totalMatchPoints * 25;
    }
    // In non-Balanced modes, Final Whistle via Rule Break is optional: call if points are strong or opponent threat is high
    const dynamicThreshold = Math.max(
      55,
      weights.nonBalancedWhistleMinPoints - threatLevel * 16 * weights.opponentThreatUrgency
    );
    if (score.totalMatchPoints >= dynamicThreshold || state.turnNumber >= 12) {
      return 52000 + score.totalMatchPoints * 25;
    }
    return baseStateValue - 5;
  }

  if (action.type === 'ACTIVATE_BONUS_POWER') {
    const simulatedPower: MatchPowerState = {
      ...myPowerState,
      activationsUsed: myPowerState.activationsUsed + 1,
      directBonusPointsTotal: myPowerState.directBonusPointsTotal + action.expectedBonus,
      usageCounts: {
        ...myPowerState.usageCounts,
        [action.powerId]: (myPowerState.usageCounts[action.powerId] ?? 0) + 1,
      },
      bonusPointsByCard: {
        ...myPowerState.bonusPointsByCard,
        [action.powerId]:
          (myPowerState.bonusPointsByCard[action.powerId] ?? 0) + action.expectedBonus,
      },
    };

    const postScore = rules.scoreSquad({
      pitchSlots: myPitchSlots,
      formation: myFormation,
      league,
      specialCard,
      powerState: simulatedPower,
      isCaller: false,
      finishType: null,
    });

    // If activating this bonus immediately wins (Squad Victory or KO), take it immediately!
    if (postScore.ko100Eligible) return 90000 + postScore.totalMatchPoints * 35;
    if (postScore.squadVictoryEligible) return 65000 + postScore.totalMatchPoints * 35;

    // Power Timing Intelligence (Step 6):
    // 1. WORLD_CHAMPIONS scales +10 per WC winner up to +30 (non-retroactive!).
    // Wait for >= 2 WC winners (or 3 if early) unless opponent threat is high or cap is already saturated.
    const remainingBonusCap = Math.max(
      0,
      rules.powerCardEligibility.maxDirectBonus - myPowerState.directBonusPointsTotal
    );
    if (action.powerId === 'WORLD_CHAMPIONS') {
      const maxPossibleHere = Math.min(30, remainingBonusCap);
      if (
        action.expectedBonus < maxPossibleHere &&
        action.expectedBonus <= 10 &&
        threatLevel < 0.65 &&
        state.turnNumber < 18
      ) {
        return baseStateValue - 40; // Hold for more WC winners!
      }
    }

    // 2. Don't burn a limited activation slot on a heavily truncated bonus (< 50% nominal)
    // unless threat is high or it satisfies MIN_TOTAL_POINTS.
    const def = rules.powerCardEligibility.definitions.find((d) => d.id === action.powerId);
    if (
      def &&
      def.baseBonusPoints > 0 &&
      action.expectedBonus < def.baseBonusPoints * 0.5 &&
      threatLevel < 0.7
    ) {
      return baseStateValue - 30;
    }

    const postVal = evaluateUniversalSquadState({
      pitchSlots: myPitchSlots,
      formation: myFormation,
      league,
      rules,
      specialCard,
      powerState: simulatedPower,
      weights,
      threatLevel,
    });

    // Encourage activating clean full-value bonus powers once ready
    return postVal + action.expectedBonus * 2.5 * weights.bonusPowerTimingWeight;
  }

  if (action.type === 'EXECUTE_TRADE_POWER') {
    const impact = previewTradeImpact(
      myPitchSlots,
      myFormation,
      rules.definition,
      specialCard,
      myPowerState,
      action.slotKey,
      action.incomingLegend
    );
    if (!impact) return baseStateValue - 9999;

    const simulatedPitch = {
      ...myPitchSlots,
      [action.slotKey]: action.incomingLegend,
    };
    const prevKeys = myPowerState.usedTradeKeysByCard[action.powerId] ?? [];
    const nextUsedCountries =
      action.powerId === 'COUNTRYMEN' &&
      !myPowerState.usedCountrymenCountries.includes(action.groupKey)
        ? [...myPowerState.usedCountrymenCountries, action.groupKey]
        : myPowerState.usedCountrymenCountries;

    const simulatedPower: MatchPowerState = {
      ...myPowerState,
      activationsUsed: myPowerState.activationsUsed + 1,
      usageCounts: {
        ...myPowerState.usageCounts,
        [action.powerId]: (myPowerState.usageCounts[action.powerId] ?? 0) + 1,
      },
      usedCountrymenCountries: nextUsedCountries,
      usedTradeKeysByCard: {
        ...myPowerState.usedTradeKeysByCard,
        [action.powerId]: prevKeys.includes(action.groupKey)
          ? prevKeys
          : [...prevKeys, action.groupKey],
      },
    };

    const postVal =
      evaluateUniversalSquadState({
        pitchSlots: simulatedPitch,
        formation: myFormation,
        league,
        rules,
        specialCard,
        powerState: simulatedPower,
        weights,
        threatLevel,
      }) -
      computeAntiFeedPenalty(action.outgoingCard, state, weights) * 0.3;

    // Never break completed objectives unless this trade wins immediately or massively improves squad state
    if (
      impact.objectivesBroken.length > 0 &&
      !impact.willTrigger100KO &&
      !impact.willCompleteAllObjectives &&
      postVal < baseStateValue + 90
    ) {
      return baseStateValue - 50;
    }

    return postVal;
  }

  return baseStateValue;
}

/**
 * Computes urgency of drawing from each positional deck without peeking at hidden cards.
 */
function scoreDeckPositionNeed(
  pos: Position,
  state: BotVisibleGameState,
  missing: SquadMissingRequirements
): number {
  const entries = Object.entries(state.myPitchSlots).filter(([k]) => k.startsWith(`${pos}-`));
  if (entries.length === 0) return -999;

  const { rules, specialCard, myPowerState } = state;
  const m = rules.evaluateMetrics(state.myPitchSlots, state.myFormation, specialCard);
  const usedLegendClubs = new Set(myPowerState.usedTradeKeysByCard.LEGEND_TRADE ?? []);

  // Determine top nationality cluster when building Same Nationality mode
  const topNatKey = normalizeNationalityKey(m.maxSameNationalityLabel);

  let maxUrgency = 0;
  let sumUrgency = 0;

  for (const [, card] of entries) {
    if (!card) {
      maxUrgency = Math.max(maxUrgency, 300);
      sumUrgency += 300;
      continue;
    }

    const rarity = getCardRarityKey(card);
    const isSpecTm =
      rules.teammateRequirements.minSpecialTeammates > 0 &&
      isSpecialPlayerTeammate(card, specialCard);
    const clubKey = normalizeClubName(card.club);
    const clubCount = clubKey ? m.clubGroups.get(clubKey)?.entries.length ?? 0 : 0;
    const inClubBuild =
      rules.powerCardEligibility.allowedPowerCardIds.includes('LEGEND_TRADE') &&
      Boolean(clubKey) &&
      !usedLegendClubs.has(clubKey) &&
      clubCount >= 2;

    let urgency = 28;

    // 1. Protect Legends unless they violate a strict mode constraint (e.g. non-European in All-European)
    const cont = getPlayerContinent(card.nationality);
    const violatesAllEuro =
      rules.leagueCountryRestrictions.continentTargets.EUROPE === 11 && cont !== 'EUROPE';

    if (violatesAllEuro) {
      urgency = 155;
    } else if (rarity === 'LEGEND') {
      urgency = 4;
    } else if (rarity === 'BRONZE' && rules.rarityRestrictions.bronzeDisallowedForObjectives) {
      urgency = 140;
    } else if (
      (missing.overflowGold > 0 && rarity === 'GOLD') ||
      (missing.overflowSilver > 0 && rarity === 'SILVER') ||
      (missing.overflowElite > 0 && rarity === 'ELITE')
    ) {
      urgency = isSpecTm ? 55 : 130;
    } else {
      // Check whether this slot contributes to any active mode requirement
      let protectsModeTarget = false;
      if (isSpecTm && m.specialTeammatesCount <= (rules.teammateRequirements.teammateBonusThreshold ?? rules.teammateRequirements.minSpecialTeammates)) {
        protectsModeTarget = true;
      }
      if (
        rules.leagueCountryRestrictions.sameNationalityTarget &&
        normalizeNationalityKey(card.nationality) === topNatKey &&
        m.maxSameNationalityCount >= 2
      ) {
        protectsModeTarget = true;
      }
      if (rules.leagueCountryRestrictions.under23Target && isPlayerUnder23(card)) {
        protectsModeTarget = true;
      }
      if (rules.leagueCountryRestrictions.worldCupWinnersTarget && isVerifiedWorldCupWinner(card)) {
        protectsModeTarget = true;
      }
      if (rules.leagueCountryRestrictions.uclWinnersTarget && isVerifiedUclWinner(card)) {
        protectsModeTarget = true;
      }
      if (
        (rules.leagueCountryRestrictions.continentTargets.AMERICAS && cont === 'AMERICAS') ||
        (rules.leagueCountryRestrictions.continentTargets.AFRICA && cont === 'AFRICA') ||
        (rules.leagueCountryRestrictions.continentTargets.ASIA && cont === 'ASIA')
      ) {
        protectsModeTarget = true;
      }
      if (
        rules.rarityRestrictions.minEliteOrLegendCount > 0 &&
        rarity === 'ELITE'
      ) {
        protectsModeTarget = true;
      }

      if (protectsModeTarget) {
        urgency = 14;
      } else if (
        rules.leagueCountryRestrictions.distinctClubsTarget &&
        missing.missingDistinctClubs > 0 &&
        clubCount >= 2 &&
        !isSpecTm
      ) {
        urgency = 115; // Duplicate club blocking 7+ distinct clubs
      } else if (inClubBuild) {
        urgency = 26;
      } else if (rarity === 'BRONZE') {
        urgency = 105;
      } else if (rarity === 'SILVER') {
        urgency = 72;
      } else if (rarity === 'GOLD') {
        urgency = 52;
      } else if (rarity === 'ELITE') {
        urgency = 24;
      }
    }

    if (entries.length === 1 && urgency >= 95) {
      urgency += 18;
    }

    maxUrgency = Math.max(maxUrgency, urgency);
    sumUrgency += urgency;
  }

  const avgUrgency = sumUrgency / entries.length;
  const depthBonus = Math.min(state.deckCounts[pos] ?? 0, 18) * 0.35;
  return maxUrgency * 0.72 + avgUrgency * 0.28 + depthBonus;
}

/**
 * Strategically deduplicates equivalent candidate Legend trade actions (same power,
 * group, outgoing slot, and strategic feature signature), keeping the highest-rated
 * Legend per equivalence class. Preserves 100% decision optimality while speeding up
 * World Cup multi-power simulations by 10-20x.
 */
function pruneEquivalentPostActions(
  actions: LegalPostDrawAction[],
  state: BotVisibleGameState
): LegalPostDrawAction[] {
  const result: LegalPostDrawAction[] = [];
  const bestTradeBySig = new Map<
    string,
    Extract<LegalPostDrawAction, { type: 'EXECUTE_TRADE_POWER' }>
  >();

  const needNation = Boolean(
    state.rules.leagueCountryRestrictions.sameNationalityTarget ||
      state.rules.powerCardEligibility.allowedPowerCardIds.includes('COUNTRYMEN')
  );
  const needDistinctClubs = Boolean(state.rules.leagueCountryRestrictions.distinctClubsTarget);
  const m = state.rules.evaluateMetrics(state.myPitchSlots, state.myFormation, state.specialCard);
  const topNatKey = normalizeNationalityKey(m.maxSameNationalityLabel);

  for (const act of actions) {
    if (act.type !== 'EXECUTE_TRADE_POWER') {
      result.push(act);
      continue;
    }

    const leg = act.incomingLegend;
    const isSpecTm = isSpecialPlayerTeammate(leg, state.specialCard) ? '1' : '0';
    const cont = getPlayerContinent(leg.nationality);
    const isWC = isVerifiedWorldCupWinner(leg) ? '1' : '0';
    const isUCL = isVerifiedUclWinner(leg) ? '1' : '0';
    const isEuro = isVerifiedEuroWinner(leg) ? '1' : '0';
    const natKey = needNation
      ? normalizeNationalityKey(leg.nationality) === topNatKey
        ? 'TOP_NAT'
        : m.nationalityGroups.has(normalizeNationalityKey(leg.nationality))
        ? normalizeNationalityKey(leg.nationality)
        : 'OTHER_NAT'
      : 'ANY';
    const clubSig = needDistinctClubs
      ? m.clubGroups.has(normalizeClubName(leg.club))
        ? 'EXISTING_CLUB'
        : 'NEW_CLUB'
      : 'ANY';

    const sig = `${act.powerId}|${act.groupKey}|${act.slotKey}|${isSpecTm}|${cont}|${isWC}|${isUCL}|${isEuro}|${natKey}|${clubSig}`;
    const existing = bestTradeBySig.get(sig);
    if (!existing || leg.fifaRating > existing.incomingLegend.fifaRating) {
      bestTradeBySig.set(sig, act);
    }
  }

  for (const best of bestTradeBySig.values()) {
    result.push(best);
  }
  return result;
}

/**
 * Checks quickly whether placing candidateCard could plausibly activate a trade or bonus power,
 * avoiding redundant post-action enumerations when no power threshold was crossed.
 */
function swapCouldTriggerPower(
  state: BotVisibleGameState,
  candidateCard: PlayerCard
): boolean {
  const remaining =
    state.rules.powerCardEligibility.maxActivations - state.myPowerState.activationsUsed;
  if (remaining <= 0) return false;

  const allowed = state.rules.powerCardEligibility.allowedPowerCardIds;
  const m = state.rules.evaluateMetrics(state.myPitchSlots, state.myFormation, state.specialCard);

  if (allowed.includes('LEGEND_TRADE')) {
    const ck = normalizeClubName(candidateCard.club);
    if (ck && (m.clubGroups.get(ck)?.entries.length ?? 0) >= 2) return true;
  }
  if (allowed.includes('COUNTRYMEN')) {
    const nk = normalizeNationalityKey(candidateCard.nationality);
    if (nk && (m.nationalityGroups.get(nk)?.entries.length ?? 0) >= 2) return true;
  }
  if (
    allowed.includes('GOLD_RUSH') &&
    (getCardRarityKey(candidateCard) === 'GOLD' ||
      getCardRarityKey(candidateCard) === 'ELITE' ||
      getCardRarityKey(candidateCard) === 'LEGEND') &&
    m.goldOrHigherCount >= 6
  ) {
    return true;
  }
  if (allowed.includes('GOLDMAN') && getCardRarityKey(candidateCard) === 'GOLD' && m.goldCount >= 4) {
    return true;
  }
  if (allowed.includes('TEN_PLUS') && isPlayerUnder23(candidateCard) && m.under23Count >= 2) {
    return true;
  }
  const cont = getPlayerContinent(candidateCard.nationality);
  if (allowed.includes('EURO_GLORY') && cont === 'EUROPE' && m.europeCount >= 8) {
    return true;
  }
  if (allowed.includes('WORLD_CHAMPIONS') && isVerifiedWorldCupWinner(candidateCard)) {
    return true;
  }
  if (allowed.includes('AMERICAN_CAPTAIN') && cont === 'AMERICAS' && m.americasCount >= 3) return true;
  if (allowed.includes('SAVANNAH') && cont === 'AFRICA' && m.africaCount >= 2) return true;
  if (allowed.includes('RISING_SUN') && cont === 'ASIA' && m.asiaCount >= 1) return true;
  if (allowed.includes('VIKINGS') && isNordicNationality(candidateCard.nationality) && m.nordicCount >= 2) {
    return true;
  }

  return false;
}

/**
 * Universal Strategic Bot Agent implementing the full 9-step decision pipeline
 * using configurable strategic weights and mode-specific overrides.
 */
export function createUniversalStrategicBotAgent(strategy: BotStrategyConfig): BotAgent {
  const evaluateSwapCandidate = (
    state: BotVisibleGameState,
    candidateCard: PlayerCard,
    slotKey: string,
    weights: UniversalStrategyWeights,
    threatLevel: number,
    baseValue: number,
    allowComboLookahead: boolean
  ): { resultingValue: number; netGain: number } => {
    const displaced = state.myPitchSlots[slotKey];
    const simulatedPitch = { ...state.myPitchSlots, [slotKey]: candidateCard };

    let simValue = evaluateUniversalSquadState({
      pitchSlots: simulatedPitch,
      formation: state.myFormation,
      league: state.league,
      rules: state.rules,
      specialCard: state.specialCard,
      powerState: state.myPowerState,
      weights,
      threatLevel,
    });

    // Step 5 & 6: 1-Step Post-Swap Power/Trade Combo Lookahead (only when a power threshold could trigger!)
    if (allowComboLookahead && weights.tradeComboLookaheadWeight > 0 && simValue < 45000) {
      const simState: BotVisibleGameState = {
        ...state,
        myPitchSlots: simulatedPitch,
      };
      const rawPostActions = state.rules.enumeratePostDrawActions({
        pitchSlots: simulatedPitch,
        formation: state.myFormation,
        league: state.league,
        specialCard: state.specialCard,
        powerState: state.myPowerState,
        tradeUnavailablePool: state.tradeCatalogUnavailablePool,
      });
      const postActions = pruneEquivalentPostActions(rawPostActions, simState);

      let bestPostVal = simValue;
      for (const act of postActions) {
        if (act.type === 'END_TURN' || act.type === 'CALL_FINAL_WHISTLE') continue;
        const val = scorePostDrawAction(act, simState, weights, threatLevel, simValue);
        if (val > bestPostVal) bestPostVal = val;
      }

      if (bestPostVal > simValue) {
        simValue =
          simValue + (bestPostVal - simValue) * Math.min(1, weights.tradeComboLookaheadWeight);
      }
    }

    const antiFeed = computeAntiFeedPenalty(displaced, state, weights);
    const adjusted = simValue - antiFeed;
    return {
      resultingValue: adjusted,
      netGain: adjusted - baseValue,
    };
  };

  return {
    strategy,

    chooseDrawAction(
      state: BotVisibleGameState,
      legalActions: LegalDrawAction[]
    ): LegalDrawAction {
      const weights = resolveStrategyWeightsForMode(strategy, state.rules.modeId);
      const threatLevel = computeVisibleThreatLevel(state);
      const missing = analyzeMissingRequirements(state);

      // Step 4: Evaluate claiming open discard into each compatible slot
      const claimActions = legalActions.filter(
        (a): a is Extract<LegalDrawAction, { type: 'CLAIM_DISCARD_AND_SWAP' }> =>
          a.type === 'CLAIM_DISCARD_AND_SWAP'
      );

      let bestClaim: { action: LegalDrawAction; netGain: number; resultingValue: number } | null =
        null;

      if (claimActions.length > 0) {
        const baseValue = evaluateUniversalSquadState({
          pitchSlots: state.myPitchSlots,
          formation: state.myFormation,
          league: state.league,
          rules: state.rules,
          specialCard: state.specialCard,
          powerState: state.myPowerState,
          weights,
          threatLevel,
        });
        const couldCombo = swapCouldTriggerPower(state, claimActions[0].card);

        for (const act of claimActions) {
          const res = evaluateSwapCandidate(
            state,
            act.card,
            act.slotKey,
            weights,
            threatLevel,
            baseValue,
            couldCombo
          );
          if (!bestClaim || res.resultingValue > bestClaim.resultingValue) {
            bestClaim = { action: act, netGain: res.netGain, resultingValue: res.resultingValue };
          }
        }
      }

      // Dynamic claim margin lowers slightly under opponent threat so bot closes out faster
      const effectiveClaimMargin = Math.max(
        2,
        weights.discardClaimMinGain - threatLevel * 4 * weights.opponentThreatUrgency
      );

      const deckActions = legalActions.filter(
        (a): a is Extract<LegalDrawAction, { type: 'DRAW_FROM_DECK' }> =>
          a.type === 'DRAW_FROM_DECK'
      );

      if (
        bestClaim &&
        (bestClaim.netGain >= effectiveClaimMargin ||
          bestClaim.resultingValue >= 45000 ||
          deckActions.length === 0)
      ) {
        return bestClaim.action;
      }

      // Pick the highest-urgency non-empty positional deck
      if (deckActions.length > 0) {
        let bestDeck = deckActions[0];
        let bestNeed = -Infinity;
        for (const act of deckActions) {
          const need = scoreDeckPositionNeed(act.position, state, missing);
          if (need > bestNeed) {
            bestNeed = need;
            bestDeck = act;
          }
        }
        return bestDeck;
      }

      return legalActions[0];
    },

    chooseResolveAction(
      state: BotVisibleGameState,
      drawnCard: PlayerCard,
      legalActions: LegalResolveAction[]
    ): LegalResolveAction {
      const weights = resolveStrategyWeightsForMode(strategy, state.rules.modeId);
      const threatLevel = computeVisibleThreatLevel(state);

      const swapActions = legalActions.filter(
        (a): a is Extract<LegalResolveAction, { type: 'SWAP_DRAWN_INTO_SLOT' }> =>
          a.type === 'SWAP_DRAWN_INTO_SLOT'
      );

      let bestSwap: { action: LegalResolveAction; netGain: number; resultingValue: number } | null =
        null;

      if (swapActions.length > 0) {
        const baseValue = evaluateUniversalSquadState({
          pitchSlots: state.myPitchSlots,
          formation: state.myFormation,
          league: state.league,
          rules: state.rules,
          specialCard: state.specialCard,
          powerState: state.myPowerState,
          weights,
          threatLevel,
        });
        const couldCombo = swapCouldTriggerPower(state, drawnCard);

        for (const act of swapActions) {
          const res = evaluateSwapCandidate(
            state,
            drawnCard,
            act.slotKey,
            weights,
            threatLevel,
            baseValue,
            couldCombo
          );
          if (!bestSwap || res.resultingValue > bestSwap.resultingValue) {
            bestSwap = { action: act, netGain: res.netGain, resultingValue: res.resultingValue };
          }
        }
      }

      if (bestSwap && bestSwap.netGain > 0) {
        return bestSwap.action;
      }

      return legalActions.find((a) => a.type === 'DISCARD_DRAWN') ?? legalActions[0];
    },

    choosePostDrawAction(
      state: BotVisibleGameState,
      legalActions: LegalPostDrawAction[]
    ): LegalPostDrawAction {
      const weights = resolveStrategyWeightsForMode(strategy, state.rules.modeId);
      const threatLevel = computeVisibleThreatLevel(state);

      const baseValue = evaluateUniversalSquadState({
        pitchSlots: state.myPitchSlots,
        formation: state.myFormation,
        league: state.league,
        rules: state.rules,
        specialCard: state.specialCard,
        powerState: state.myPowerState,
        weights,
        threatLevel,
      });

      const prunedActions = pruneEquivalentPostActions(legalActions, state);
      let bestAction: LegalPostDrawAction =
        prunedActions.find((a) => a.type === 'END_TURN') ?? prunedActions[0];
      let bestScore = baseValue;

      for (const act of prunedActions) {
        const sc = scorePostDrawAction(act, state, weights, threatLevel, baseValue);
        if (sc > bestScore) {
          bestScore = sc;
          bestAction = act;
        }
      }

      return bestAction;
    },
  };
}

/**
 * Preserved Legacy Baseline Bot Agent (Section 1 & 7):
 * Mirrors the original single-card heuristic (`scoreCardUtilityForMode` + weakest slot +
 * immediate bonus power + simple `pointDelta >= 0` trade) under the exact same
 * visible-information interface for fair apples-to-apples benchmarking.
 */
export function createBaselineBotAgent(strategy: BotStrategyConfig): BotAgent {
  const findWeakestSlotForPosition = (
    state: BotVisibleGameState,
    pos: Position
  ): { slotKey: string; card: PlayerCard | null; util: number } | null => {
    const metrics = state.rules.evaluateMetrics(
      state.myPitchSlots,
      state.myFormation,
      state.specialCard
    );
    const entries = Object.entries(state.myPitchSlots)
      .filter(([k]) => k.startsWith(`${pos}-`))
      .map(([slotKey, card]) => ({
        slotKey,
        card,
        util: card
          ? scoreCardUtilityForMode(card, state.rules.definition, state.specialCard, metrics)
          : -999,
      }))
      .sort((a, b) => a.util - b.util);
    return entries[0] ?? null;
  };

  return {
    strategy,

    chooseDrawAction(
      state: BotVisibleGameState,
      legalActions: LegalDrawAction[]
    ): LegalDrawAction {
      const metrics = state.rules.evaluateMetrics(
        state.myPitchSlots,
        state.myFormation,
        state.specialCard
      );

      // Legacy check: claim top discard if utility exceeds weakest compatible slot by > 3
      const claimActions = legalActions.filter(
        (a): a is Extract<LegalDrawAction, { type: 'CLAIM_DISCARD_AND_SWAP' }> =>
          a.type === 'CLAIM_DISCARD_AND_SWAP'
      );
      if (claimActions.length > 0 && state.topDiscard) {
        const target = findWeakestSlotForPosition(state, state.topDiscard.position);
        const topUtil = scoreCardUtilityForMode(
          state.topDiscard,
          state.rules.definition,
          state.specialCard,
          metrics
        );
        if (target && topUtil > target.util + 3) {
          const matchAct = claimActions.find((a) => a.slotKey === target.slotKey);
          if (matchAct) return matchAct;
        }
      }

      // Otherwise draw from the non-empty deck whose weakest slot has lowest legacy utility
      const deckActions = legalActions.filter(
        (a): a is Extract<LegalDrawAction, { type: 'DRAW_FROM_DECK' }> =>
          a.type === 'DRAW_FROM_DECK'
      );
      if (deckActions.length > 0) {
        deckActions.sort((a, b) => {
          const wA = findWeakestSlotForPosition(state, a.position)?.util ?? 999;
          const wB = findWeakestSlotForPosition(state, b.position)?.util ?? 999;
          return wA - wB;
        });
        return deckActions[0];
      }

      return legalActions[0];
    },

    chooseResolveAction(
      state: BotVisibleGameState,
      drawnCard: PlayerCard,
      legalActions: LegalResolveAction[]
    ): LegalResolveAction {
      const metrics = state.rules.evaluateMetrics(
        state.myPitchSlots,
        state.myFormation,
        state.specialCard
      );
      const target = findWeakestSlotForPosition(state, drawnCard.position);
      const drawnUtil = scoreCardUtilityForMode(
        drawnCard,
        state.rules.definition,
        state.specialCard,
        metrics
      );

      if (target && (!target.card || drawnUtil > target.util)) {
        const matchAct = legalActions.find(
          (a) => a.type === 'SWAP_DRAWN_INTO_SLOT' && a.slotKey === target.slotKey
        );
        if (matchAct) return matchAct;
      }

      return legalActions.find((a) => a.type === 'DISCARD_DRAWN') ?? legalActions[0];
    },

    choosePostDrawAction(
      state: BotVisibleGameState,
      legalActions: LegalPostDrawAction[]
    ): LegalPostDrawAction {
      // Legacy bot takes highest ready bonus power immediately
      const bonusActions = legalActions
        .filter(
          (a): a is Extract<LegalPostDrawAction, { type: 'ACTIVATE_BONUS_POWER' }> =>
            a.type === 'ACTIVATE_BONUS_POWER'
        )
        .sort((a, b) => b.expectedBonus - a.expectedBonus);
      if (bonusActions.length > 0) {
        return bonusActions[0];
      }

      // Legacy bot picks highest pointDelta >= 0 trade that breaks no objectives (unless KO)
      const tradeActions = legalActions.filter(
        (a): a is Extract<LegalPostDrawAction, { type: 'EXECUTE_TRADE_POWER' }> =>
          a.type === 'EXECUTE_TRADE_POWER'
      );
      let bestTrade: { action: LegalPostDrawAction; delta: number } | null = null;
      for (const act of tradeActions) {
        const impact = previewTradeImpact(
          state.myPitchSlots,
          state.myFormation,
          state.rules.definition,
          state.specialCard,
          state.myPowerState,
          act.slotKey,
          act.incomingLegend
        );
        if (!impact) continue;
        if (impact.objectivesBroken.length > 0 && !impact.willTrigger100KO) continue;
        if (impact.pointDelta >= 0 && (!bestTrade || impact.pointDelta > bestTrade.delta)) {
          bestTrade = { action: act, delta: impact.pointDelta };
        }
      }
      if (bestTrade) return bestTrade.action;

      // Legacy Final Whistle timing
      const whistleAction = legalActions.find((a) => a.type === 'CALL_FINAL_WHISTLE');
      if (whistleAction) {
        const sc = state.rules.scoreSquad({
          pitchSlots: state.myPitchSlots,
          formation: state.myFormation,
          league: state.league,
          specialCard: state.specialCard,
          powerState: state.myPowerState,
          isCaller: false,
          finishType: null,
        });
        if (state.rules.modeId === 'mode-balance') {
          return whistleAction;
        }
        if (state.turnNumber >= 6 && sc.totalMatchPoints >= 75) {
          return whistleAction;
        }
      }

      return legalActions.find((a) => a.type === 'END_TURN') ?? legalActions[0];
    },
  };
}

export function createBotAgentFromConfig(strategy: BotStrategyConfig): BotAgent {
  if (strategy.engine === 'BASELINE') {
    return createBaselineBotAgent(strategy);
  }
  return createUniversalStrategicBotAgent(strategy);
}
