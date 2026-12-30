import type { FormationSpec, LeagueName, PlayerCard, Position } from '../data/gddData.ts';
import { buildSingleLeagueMatchPool } from '../data/gddData.ts';
import type { GameModeDefinition } from '../data/gameModesRegistry.ts';
import { fitsOverseasLimit, isCricketLeague } from '../data/cricketMatch.ts';
import { computeMysteryPenalty } from '../config/mysteryObjectives.ts';
import {
  MATCH_POWER_CARDS,
  POWER_CARD_BY_ID,
  TRADE_POWER_CARD_IDS,
  type PowerCardId,
} from '../data/powerCardsRegistry.ts';
import {
  getCardRarityKey,
  getPlayerContinent,
  getSinglePlayerCardBasePoints,
  isLegendCard,
  isPlayerUnder23,
  isSpecialPlayerTeammate,
  isVerifiedEuroWinner,
  isVerifiedUclWinner,
  isVerifiedWorldCupWinner,
  normalizeClubName,
  normalizeNationalityKey,
} from '../data/playerMetadata.ts';
import {
  evaluateModeObjectives,
  evaluateSquadMetrics,
  type ModeObjectivesEvaluation,
  type SquadMetrics,
} from './objectiveValidators.ts';
import {
  activateBonusPowerCard,
  createInitialMatchPowerState,
  evaluateAllPowerCards,
  executeLegendaryTradePower,
  getEffectiveModeLimits,
  getMatchingLegendsForReplacement,
  isCardInUnavailablePool,
  previewTradeImpact,
  shouldRestrictLegendsToSelectedLeagueForPower,
  type MatchPowerState,
  type MatchUnavailablePool,
  type PowerCardEvaluation,
} from './powerCardEngine.ts';
import { getActiveTestingConfig, getTemporaryMatchOverrides } from '../config/testingConfig.ts';
import { MODE_SCORING_RULES, TEAMMATE_SYNERGY_RULES } from '../config/rulesConfig.ts';

export type VictoryType = 'SQUAD_VICTORY' | 'KO_100' | 'FINAL_WHISTLE' | 'EMPTY_DECK';

export interface SinglePlayerSquadScore {
  metrics: SquadMetrics;
  objectiveEval: ModeObjectivesEvaluation;
  powerEvals: Record<PowerCardId, PowerCardEvaluation>;
  baseSquadPoints: number;
  teammateBonusPoints: number;
  directBonusPoints: number;
  callerBonusPoints: number;
  defeatPenaltyPoints: number;
  incompleteObjectivesPenaltyPoints: number;
  modePenaltyPoints: number;
  totalMatchPoints: number;
  koThreshold: number;
  ruleBreakActive: boolean;
  ruleBreakEligible: boolean;
  squadVictoryEligible: boolean;
  ko100Eligible: boolean;
  canCallFinalWhistle: boolean;
  recommendedVictory: VictoryType | null;
}

export function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleWithRng<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getMatchRng(): () => number {
  const cfg = getActiveTestingConfig();
  if (cfg.rngSeed !== null && Number.isFinite(cfg.rngSeed)) {
    return createSeededRng(cfg.rngSeed);
  }
  return Math.random;
}

/**
 * Computes Rule Break eligibility cleanly:
 * - Supported only if mode.ruleBreakSupported === true (Balanced Mode has ruleBreakSupported: false)
 * - Active when player holds >= 5 Special Player teammates (excluding Special Player self) OR forceRuleBreakOverride
 * - Bypasses only mode-rule penalty / allows Final Whistle when mode supports it;
 *   does NOT bypass 11-player legality or Balanced exact counts.
 */
export function isRuleBreakActiveForSquad(
  mode: GameModeDefinition,
  metrics: SquadMetrics
): boolean {
  if (!mode.ruleBreakSupported) return false;
  const overrides = getTemporaryMatchOverrides();
  if (overrides.forceRuleBreakOverride) return true;
  return metrics.specialTeammatesCount >= TEAMMATE_SYNERGY_RULES.ruleBreakThreshold;
}

export function signedModePenalty(modePenaltyPoints: number): number {
  return modePenaltyPoints > 0 ? -modePenaltyPoints : 0;
}

export function scoreSinglePlayerSquad(params: {
  pitchSlots: Record<string, PlayerCard | null>;
  formation: FormationSpec;
  mode: GameModeDefinition;
  league: LeagueName;
  specialCard?: PlayerCard | null;
  powerState: MatchPowerState;
  isCaller: boolean;
  finishType?: VictoryType | null;
  selectingPowerId?: PowerCardId | null;
  unavailablePool?: MatchUnavailablePool | null;
  skipPowerEvals?: boolean;
  hotPlayerUnlocked?: boolean;
  mysteryFinalObjectivePassed?: boolean;
}): SinglePlayerSquadScore {
  const {
    pitchSlots,
    formation,
    mode,
    league,
    specialCard,
    powerState,
    isCaller,
    finishType,
    selectingPowerId,
    unavailablePool,
    skipPowerEvals = false,
    hotPlayerUnlocked,
    mysteryFinalObjectivePassed,
  } = params;

  const isBalancedMode = mode.id === 'mode-balance';
  const isMysteryMode = mode.id === 'mode-mystery';
  const isAuctionMode = mode.id === 'mode-auction';
  const isTriviaMode = mode.id === 'mode-trivia';
  const mysteryRevealed = !isMysteryMode || hotPlayerUnlocked !== false;
  const effectiveSpecialCard = mysteryRevealed ? specialCard : null;
  const koThreshold = mode.koThreshold ?? 100;
  const cfg = getActiveTestingConfig();
  const metrics = evaluateSquadMetrics(pitchSlots, formation, effectiveSpecialCard);
  const powerEvals = skipPowerEvals
    ? ({} as Record<PowerCardId, PowerCardEvaluation>)
    : evaluateAllPowerCards(
        mode,
        league,
        metrics,
        powerState,
        selectingPowerId,
        unavailablePool,
        effectiveSpecialCard
      );

  const ruleBreakEligible = isRuleBreakActiveForSquad(mode, metrics);
  const baseSquadPoints = metrics.baseSquadPoints;
  const teammateBonusPoints =
    isBalancedMode || (isMysteryMode && mysteryRevealed) || isAuctionMode || isTriviaMode
      ? metrics.teammateBonusPoints
      : 0;
  const limits = getEffectiveModeLimits(mode);
  let automaticDirectBonus = 0;
  if (skipPowerEvals) {
    automaticDirectBonus = powerState.directBonusPointsTotal ?? 0;
  } else {
    for (const def of MATCH_POWER_CARDS) {
      if (def.category === 'BONUS') {
        const ev = powerEvals[def.id];
        if (ev && ev.conditionMet && ev.status !== 'UNAVAILABLE') {
          automaticDirectBonus += ev.nominalBonusPoints;
        }
      }
    }
  }
  const directBonusPoints = Math.min(limits.maxDirectBonus, automaticDirectBonus);
  if (!skipPowerEvals) {
    powerState.directBonusPointsTotal = directBonusPoints;
  }
  const rawMatchTotal = baseSquadPoints + teammateBonusPoints + directBonusPoints;

  const objectiveEval = evaluateModeObjectives(mode, metrics, rawMatchTotal, {
    ruleBreakActive: ruleBreakEligible,
    enforceWinningConditions: cfg.enforceWinningConditions,
    hotPlayerUnlocked: mysteryRevealed,
  });

  const hasMysteryObjectiveGate = isMysteryMode && mysteryFinalObjectivePassed !== undefined;
  const mysteryStep3Met =
    mysteryRevealed && metrics.specialTeammatesCount >= TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle;

  // Squad Victory requires Legal XI + all mode winning conditions passed (disabled in Auction Mode)
  const squadVictoryEligible = isAuctionMode
    ? false
    : hasMysteryObjectiveGate
    ? metrics.isLegalXI && mysteryStep3Met && Boolean(mysteryFinalObjectivePassed)
    : objectiveEval.allPassed;

  // Knockout requires >= koThreshold (85 in Balanced Mode, 100 in Mystery when no final objective gate, disabled in Auction)
  const ko100Eligible =
    !isAuctionMode &&
    !hasMysteryObjectiveGate &&
    metrics.isLegalXI &&
    rawMatchTotal >= koThreshold &&
    objectiveEval.koObjectivesPassed;

  // Final Whistle: Legal XI + (All mandatory objectives passed OR Rule Break) — disabled in Auction Mode
  const canCallFinalWhistle = isAuctionMode
    ? false
    : hasMysteryObjectiveGate
    ? squadVictoryEligible
    : metrics.isLegalXI && (objectiveEval.allPassed || ruleBreakEligible);

  const isShowdownEnded = Boolean(finishType);
  let callerBonusPoints = 0;
  let defeatPenaltyPoints = 0;
  let incompleteObjectivesPenaltyPoints = 0;
  let modePenaltyPoints = 0;
  let totalMatchPoints = rawMatchTotal;

  if (isAuctionMode) {
    const missingTmPenalty =
      metrics.specialTeammatesCount < TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle
        ? MODE_SCORING_RULES.AUCTION.missingTeammatesPenalty
        : 0;
    if (isShowdownEnded) {
      defeatPenaltyPoints = 0;
      incompleteObjectivesPenaltyPoints = missingTmPenalty;
      modePenaltyPoints = missingTmPenalty;
      totalMatchPoints = rawMatchTotal - missingTmPenalty;
    } else {
      totalMatchPoints = rawMatchTotal;
    }
  } else if (isMysteryMode) {
    if (isShowdownEnded) {
      if (
        isCaller &&
        (finishType === 'FINAL_WHISTLE' ||
          finishType === 'KO_100' ||
          finishType === 'SQUAD_VICTORY')
      ) {
        callerBonusPoints = MODE_SCORING_RULES.MYSTERY.callerBonus;
      }
      const penalty = computeMysteryPenalty({
        hotPlayerRevealed: mysteryRevealed,
        hotTeammateCount: metrics.specialTeammatesCount,
        requiredTeammates: TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle,
        unrevealedPenalty: MODE_SCORING_RULES.MYSTERY.unrevealedHotPlayerPenalty,
        missingTeammatesPenalty: MODE_SCORING_RULES.MYSTERY.missingTeammatesPenalty,
      });
      defeatPenaltyPoints = penalty.penaltyPoints;
      incompleteObjectivesPenaltyPoints = 0;
      modePenaltyPoints = penalty.penaltyPoints;
      totalMatchPoints = rawMatchTotal + callerBonusPoints - modePenaltyPoints;
    } else {
      totalMatchPoints = rawMatchTotal;
    }
  } else if (isBalancedMode || isTriviaMode) {
    const manualRules = isBalancedMode
      ? MODE_SCORING_RULES.BALANCED
      : MODE_SCORING_RULES.TRIVIA;
    if (isShowdownEnded) {
      if (
        isCaller &&
        (finishType === 'FINAL_WHISTLE' ||
          finishType === 'KO_100' ||
          finishType === 'SQUAD_VICTORY')
      ) {
        callerBonusPoints = manualRules.callerBonus;
      } else {
        defeatPenaltyPoints = finishType === 'EMPTY_DECK' ? 0 : manualRules.defeatPenalty;
        incompleteObjectivesPenaltyPoints =
          isBalancedMode && !objectiveEval.allPassed
            ? MODE_SCORING_RULES.BALANCED.incompleteObjectivesPenalty
            : manualRules.incompleteObjectivesPenalty;
        modePenaltyPoints = defeatPenaltyPoints + incompleteObjectivesPenaltyPoints;
      }
      totalMatchPoints = rawMatchTotal + callerBonusPoints - modePenaltyPoints;
    } else {
      totalMatchPoints = rawMatchTotal;
    }
  } else {
    callerBonusPoints =
      isCaller &&
      (finishType === 'SQUAD_VICTORY' ||
        finishType === 'KO_100' ||
        finishType === 'FINAL_WHISTLE')
        ? MODE_SCORING_RULES.CLASSIC_COMPETITIVE.callerBonus
        : 0;

    const modeWaived = objectiveEval.allPassed || ruleBreakEligible || ko100Eligible;
    modePenaltyPoints =
      isShowdownEnded && !modeWaived ? MODE_SCORING_RULES.CLASSIC_COMPETITIVE.missPenalty : 0;
    incompleteObjectivesPenaltyPoints = modePenaltyPoints;
    totalMatchPoints = Math.max(0, rawMatchTotal + callerBonusPoints - modePenaltyPoints);
  }

  let recommendedVictory: VictoryType | null = null;
  if (isBalancedMode || isMysteryMode || isAuctionMode) {
    if (ko100Eligible) {
      recommendedVictory = 'KO_100';
    } else if (squadVictoryEligible) {
      recommendedVictory = 'FINAL_WHISTLE';
    }
  } else {
    if (squadVictoryEligible) {
      recommendedVictory = 'SQUAD_VICTORY';
    } else if (ko100Eligible) {
      recommendedVictory = 'KO_100';
    }
  }

  return {
    metrics,
    objectiveEval,
    powerEvals,
    baseSquadPoints,
    teammateBonusPoints,
    directBonusPoints,
    callerBonusPoints,
    defeatPenaltyPoints,
    incompleteObjectivesPenaltyPoints,
    modePenaltyPoints,
    totalMatchPoints,
    koThreshold,
    ruleBreakActive: !objectiveEval.allPassed && ruleBreakEligible,
    ruleBreakEligible,
    squadVictoryEligible,
    ko100Eligible,
    canCallFinalWhistle,
    recommendedVictory,
  };
}

export interface VictoryResolutionInput {
  pitchSlots: Record<string, PlayerCard | null>;
  formation: FormationSpec;
  mode: GameModeDefinition;
  league: LeagueName;
  specialCard?: PlayerCard | null;
  powerState: MatchPowerState;
  requestedAction: 'AUTO_CHECK' | 'CALL_FINAL_WHISTLE' | 'EMPTY_DECK';
  unavailablePool?: MatchUnavailablePool | null;
  hotPlayerUnlocked?: boolean;
  mysteryFinalObjectivePassed?: boolean;
}

export interface VictoryResolutionResult {
  shouldEndMatch: boolean;
  victoryType: VictoryType | null;
  score: SinglePlayerSquadScore;
}

/**
 * Victory Resolution:
 * - Balanced Mode & Mystery Mode:
 *   1. Reaching KO threshold (85P / 100P) in a legal XI triggers automatic Knockout immediately.
 *   2. Completing all mandatory objectives unlocks Final Whistle, which MUST be manually activated.
 * - Other modes: preserve existing Squad Victory / 100 KO / Final Whistle order.
 */
export function resolveMatchVictory(input: VictoryResolutionInput): VictoryResolutionResult {
  const isManualWhistleMode =
    input.mode.id === 'mode-balance' ||
    input.mode.id === 'mode-mystery' ||
    input.mode.id === 'mode-auction';
  const preScore = scoreSinglePlayerSquad({
    pitchSlots: input.pitchSlots,
    formation: input.formation,
    mode: input.mode,
    league: input.league,
    specialCard: input.specialCard,
    powerState: input.powerState,
    isCaller: input.requestedAction !== 'EMPTY_DECK',
    finishType: null,
    unavailablePool: input.unavailablePool,
    skipPowerEvals: false,
    hotPlayerUnlocked: input.hotPlayerUnlocked,
    mysteryFinalObjectivePassed: input.mysteryFinalObjectivePassed,
  });

  if (input.mode.id === 'mode-trivia') {
    const rawSquadPts =
      preScore.baseSquadPoints + preScore.teammateBonusPoints + preScore.directBonusPoints;
    if (
      preScore.metrics.isLegalXI &&
      rawSquadPts >= 85 &&
      preScore.metrics.specialTeammatesCount >= 3
    ) {
      const finalScore = scoreSinglePlayerSquad({
        ...input,
        isCaller: true,
        finishType: 'FINAL_WHISTLE',
        skipPowerEvals: false,
      });
      return { shouldEndMatch: true, victoryType: 'FINAL_WHISTLE', score: finalScore };
    }
    return { shouldEndMatch: false, victoryType: null, score: preScore };
  }

  if (isManualWhistleMode) {
    // 1. Automatic Knockout (not active in Auction Mode)
    if (input.mode.id !== 'mode-auction' && preScore.metrics.isLegalXI && preScore.ko100Eligible) {
      const finalScore = scoreSinglePlayerSquad({
        ...input,
        isCaller: true,
        finishType: 'KO_100',
        skipPowerEvals: false,
      });
      return { shouldEndMatch: true, victoryType: 'KO_100', score: finalScore };
    }

    // 2. Manual Final Whistle ONLY (never auto-ends on objective completion)
    if (input.requestedAction === 'CALL_FINAL_WHISTLE' && preScore.canCallFinalWhistle) {
      const finalScore = scoreSinglePlayerSquad({
        ...input,
        isCaller: true,
        finishType: 'FINAL_WHISTLE',
        skipPowerEvals: false,
      });
      return { shouldEndMatch: true, victoryType: 'FINAL_WHISTLE', score: finalScore };
    }

    if (input.requestedAction === 'EMPTY_DECK') {
      const finalScore = scoreSinglePlayerSquad({
        ...input,
        isCaller: false,
        finishType: 'EMPTY_DECK',
        skipPowerEvals: false,
      });
      return { shouldEndMatch: true, victoryType: 'EMPTY_DECK', score: finalScore };
    }

    return { shouldEndMatch: false, victoryType: null, score: preScore };
  }

  if (preScore.metrics.isLegalXI && preScore.squadVictoryEligible) {
    const finalScore = scoreSinglePlayerSquad({
      ...input,
      isCaller: true,
      finishType: 'SQUAD_VICTORY',
      skipPowerEvals: false,
    });
    return { shouldEndMatch: true, victoryType: 'SQUAD_VICTORY', score: finalScore };
  }

  if (preScore.metrics.isLegalXI && preScore.ko100Eligible) {
    const finalScore = scoreSinglePlayerSquad({
      ...input,
      isCaller: true,
      finishType: 'KO_100',
      skipPowerEvals: false,
    });
    return { shouldEndMatch: true, victoryType: 'KO_100', score: finalScore };
  }

  if (input.requestedAction === 'CALL_FINAL_WHISTLE' && preScore.canCallFinalWhistle) {
    const finalScore = scoreSinglePlayerSquad({
      ...input,
      isCaller: true,
      finishType: 'FINAL_WHISTLE',
      skipPowerEvals: false,
    });
    return { shouldEndMatch: true, victoryType: 'FINAL_WHISTLE', score: finalScore };
  }

  if (input.requestedAction === 'EMPTY_DECK') {
    const finalScore = scoreSinglePlayerSquad({
      ...input,
      isCaller: false,
      finishType: 'EMPTY_DECK',
      skipPowerEvals: false,
    });
    return { shouldEndMatch: true, victoryType: 'EMPTY_DECK', score: finalScore };
  }

  return { shouldEndMatch: false, victoryType: null, score: preScore };
}

/**
 * Estimates strategic value of a card in a specific Game Mode so fair AI bots
 * pursue real objectives AND protect objective-critical cards (§18).
 */
export function scoreCardUtilityForMode(
  card: PlayerCard,
  mode: GameModeDefinition,
  specialCard: PlayerCard | null | undefined,
  currentMetrics: SquadMetrics
): number {
  let util = getSinglePlayerCardBasePoints(card, specialCard?.athleteId) * 2 + card.fifaRating * 0.05;
  const rarity = getCardRarityKey(card);

  for (const obj of mode.objectives) {
    switch (obj.kind) {
      case 'EXACT_GOLD':
        if (rarity === 'GOLD') {
          util += currentMetrics.goldCount < obj.target ? 26 : -42;
        }
        break;
      case 'EXACT_SILVER':
        if (rarity === 'SILVER') {
          util += currentMetrics.silverCount < obj.target ? 26 : -42;
        }
        break;
      case 'EXACT_ELITE':
        if (rarity === 'ELITE') {
          util += currentMetrics.eliteCount < obj.target ? 32 : -42;
        } else if (rarity === 'LEGEND' && mode.allowLegendJokers) {
          // Legendary players act as rarity jokers AND are worth 10 pts toward 85-Pt KO
          util += 26;
        } else if (rarity === 'BRONZE' && mode.allowLegendJokers) {
          util -= 24;
        }
        break;
      case 'DISTINCT_CLUBS': {
        const clubKey = normalizeClubName(card.club);
        if (clubKey && !currentMetrics.clubGroups.has(clubKey)) {
          util += 22;
        }
        break;
      }
      case 'SPECIAL_TEAMMATES':
        if (isSpecialPlayerTeammate(card, specialCard)) {
          if (currentMetrics.specialTeammatesCount < obj.target) {
            util += 34;
          } else if (mode.id === 'mode-balance' && currentMetrics.specialTeammatesCount === 3) {
            // 4th Special teammate unlocks +10 squad points bonus!
            util += 22;
          } else {
            util += 8;
          }
        }
        break;
      case 'SAME_NATIONALITY': {
        const topNat = normalizeNationalityKey(currentMetrics.maxSameNationalityLabel);
        if (normalizeNationalityKey(card.nationality) === topNat) util += 24;
        break;
      }
      case 'ELITE_OR_LEGEND':
        if (rarity === 'ELITE' || rarity === 'LEGEND') util += 28;
        break;
      case 'GOLD_OR_HIGHER':
        if (rarity === 'GOLD' || rarity === 'ELITE' || rarity === 'LEGEND') {
          util += currentMetrics.goldOrHigherCount < obj.target ? 34 : 10;
        }
        break;
      case 'UNDER_23':
        if (isPlayerUnder23(card)) util += 32;
        break;
      case 'ALL_EUROPEAN':
        if (getPlayerContinent(card.nationality) === 'EUROPE') util += 30;
        else util -= 25;
        break;
      case 'AMERICAS_COUNT':
        if (getPlayerContinent(card.nationality) === 'AMERICAS') util += 30;
        break;
      case 'AFRICA_COUNT':
        if (getPlayerContinent(card.nationality) === 'AFRICA') util += 30;
        break;
      case 'ASIA_COUNT':
        if (getPlayerContinent(card.nationality) === 'ASIA') util += 36;
        break;
      case 'WORLD_CUP_WINNERS':
        if (isVerifiedWorldCupWinner(card)) util += 38;
        break;
      case 'UCL_WINNERS':
        if (isVerifiedUclWinner(card)) util += 38;
        break;
      case 'MIN_TOTAL_POINTS':
        util += getSinglePlayerCardBasePoints(card, specialCard?.athleteId) * 1.5;
        break;
    }
  }

  return util;
}

export type BotTacticalProfile =
  | 'OBJECTIVE_FINISHER'
  | 'LEGEND_ARCHITECT'
  | 'KNOCKOUT_HUNTER';

export interface BotProfileWeights {
  overflowPenalty: number;
  bronzePenalty: number;
  missingRarityPenalty: number;
  legendValue: number;
  mandatoryTeammateValue: number;
  fourthTeammateBonusValue: number;
  clubTripleValue: number;
  clubPairValue: number;
  pointMultiplier: number;
  koAcceleration: number;
  discardClaimMargin: number;
}

const BOT_PROFILE_WEIGHTS: Record<BotTacticalProfile, BotProfileWeights> = {
  OBJECTIVE_FINISHER: {
    overflowPenalty: 180,
    bronzePenalty: 125,
    missingRarityPenalty: 140,
    legendValue: 135,
    mandatoryTeammateValue: 160,
    fourthTeammateBonusValue: 85,
    clubTripleValue: 115,
    clubPairValue: 36,
    pointMultiplier: 4.5,
    koAcceleration: 13,
    discardClaimMargin: 10,
  },
  LEGEND_ARCHITECT: {
    overflowPenalty: 165,
    bronzePenalty: 120,
    missingRarityPenalty: 125,
    legendValue: 170,
    mandatoryTeammateValue: 145,
    fourthTeammateBonusValue: 95,
    clubTripleValue: 155,
    clubPairValue: 60,
    pointMultiplier: 5.0,
    koAcceleration: 15,
    discardClaimMargin: 8,
  },
  KNOCKOUT_HUNTER: {
    overflowPenalty: 145,
    bronzePenalty: 120,
    missingRarityPenalty: 110,
    legendValue: 185,
    mandatoryTeammateValue: 140,
    fourthTeammateBonusValue: 125,
    clubTripleValue: 145,
    clubPairValue: 50,
    pointMultiplier: 6.2,
    koAcceleration: 20,
    discardClaimMargin: 8,
  },
};

export function getBotProfileForSeat(seatIndex: number): BotTacticalProfile {
  const profiles: BotTacticalProfile[] = [
    'OBJECTIVE_FINISHER',
    'LEGEND_ARCHITECT',
    'KNOCKOUT_HUNTER',
  ];
  const idx = Math.max(0, seatIndex - 1) % profiles.length;
  return profiles[idx];
}

/**
 * Full-squad state evaluator for trained fair bots.
 * Scores an entire 11-player candidate squad using exact mode rules, Legend joker allocation,
 * exact rarity overflow/deficit tracking, Special teammate thresholds, club pairs/triples
 * for Legend Trade, and 85-Point Knockout / Final Whistle proximity.
 */
export function evaluateBotSquadState(params: {
  pitchSlots: Record<string, PlayerCard | null>;
  formation: FormationSpec;
  mode: GameModeDefinition;
  league: LeagueName;
  specialCard?: PlayerCard | null;
  powerState: MatchPowerState;
  profile: BotTacticalProfile;
  hotPlayerUnlocked?: boolean;
}): number {
  const {
    pitchSlots,
    formation,
    mode,
    league,
    specialCard,
    powerState,
    profile,
    hotPlayerUnlocked,
  } = params;
  const w = BOT_PROFILE_WEIGHTS[profile];
  const isBalancedMode = mode.id === 'mode-balance';
  const isMysteryMode = mode.id === 'mode-mystery';
  const mysteryRevealed = !isMysteryMode || hotPlayerUnlocked !== false;

  const score = scoreSinglePlayerSquad({
    pitchSlots,
    formation,
    mode,
    league,
    specialCard,
    powerState,
    isCaller: false,
    finishType: null,
    hotPlayerUnlocked: mysteryRevealed,
  });

  const { metrics, objectiveEval } = score;

  if (!metrics.isLegalXI) {
    return -100000;
  }

  // Immediate Victory Detection
  if (score.ko100Eligible) {
    return 60000 + score.totalMatchPoints * 30;
  }
  if (score.canCallFinalWhistle || score.squadVictoryEligible) {
    return 30000 + score.totalMatchPoints * 30;
  }

  let value = score.totalMatchPoints * w.pointMultiplier;

  // Mild tie-breaker for card quality / rating
  const avgRating =
    metrics.cards.length > 0
      ? metrics.cards.reduce((sum, c) => sum + c.fifaRating, 0) / metrics.cards.length
      : 0;
  value += avgRating * 0.25;

  if (isBalancedMode) {
    // 1. Exact rarity targets: 5 Gold, 4 Silver, 2 Elite (Legends act as jokers, Bronze never satisfies)
    const goldOverflow = Math.max(0, metrics.goldCount - 5);
    const silverOverflow = Math.max(0, metrics.silverCount - 4);
    const eliteOverflow = Math.max(0, metrics.eliteCount - 2);
    const totalOverflow = goldOverflow + silverOverflow + eliteOverflow;

    const rawMissing =
      Math.max(0, 5 - metrics.goldCount) +
      Math.max(0, 4 - metrics.silverCount) +
      Math.max(0, 2 - metrics.eliteCount);
    const effectiveMissing = Math.max(0, rawMissing - metrics.legendCount);

    // If a Knockout Hunter already has huge points + multiple Legends, slightly relax rarity overflow
    // so it can sprint straight to an 85-Point Knockout (where objectives aren't mandatory).
    const chasingKO =
      profile === 'KNOCKOUT_HUNTER' &&
      score.totalMatchPoints >= 68 &&
      metrics.legendCount >= 2;
    const overflowScale = chasingKO ? 0.6 : 1.0;

    value -= totalOverflow * w.overflowPenalty * overflowScale;
    value -= metrics.bronzeCount * w.bronzePenalty;
    value -= effectiveMissing * w.missingRarityPenalty * (chasingKO ? 0.65 : 1.0);

    // 2. Legend Joker & Point Power
    value += metrics.legendCount * w.legendValue;

    const mandatoryTm = Math.min(
      TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle,
      metrics.specialTeammatesCount
    );
    value += mandatoryTm * w.mandatoryTeammateValue;
    if (metrics.specialTeammatesCount >= TEAMMATE_SYNERGY_RULES.tier2BonusThreshold) {
      value +=
        w.fourthTeammateBonusValue * 2 +
        (metrics.specialTeammatesCount - TEAMMATE_SYNERGY_RULES.tier2BonusThreshold) * 14;
    } else if (metrics.specialTeammatesCount >= TEAMMATE_SYNERGY_RULES.bonusThreshold) {
      value += w.fourthTeammateBonusValue;
    }

    // 4. Legend Trade Engine Awareness (unused clubs with 2 or 3+ eligible non-Legend players)
    const usedLegendClubs = new Set(powerState.usedTradeKeysByCard.LEGEND_TRADE ?? []);
    for (const [clubKey, grp] of metrics.clubGroups.entries()) {
      if (usedLegendClubs.has(clubKey)) continue;
      const eligibleCount = grp.entries.filter(
        (e) => !isLegendCard(e.card) && (!specialCard || e.card.athleteId !== specialCard.athleteId)
      ).length;
      if (eligibleCount >= 3) {
        value += w.clubTripleValue;
      } else if (eligibleCount === 2) {
        value += w.clubPairValue;
      }
    }

    // 5. 85-Point Knockout Acceleration once within striking distance
    if (score.totalMatchPoints >= 68) {
      value += (score.totalMatchPoints - 67) * w.koAcceleration;
    }
  } else if (isMysteryMode) {
    // Mystery Mode fair bot heuristic:
    // Before reveal: strictly focus on collecting 5+ Gold/Elite/Legend + Legends + Euro winners (zero Hot Player peeking)
    // After reveal: keep 5+ Gold+ AND collect 3+/4+ Hot Player teammates + Legend Trades
    const goldReveal = MODE_SCORING_RULES.MYSTERY.goldPlusToReveal;
    const goldPlusCapped = Math.min(goldReveal, metrics.goldOrHigherCount);
    value += goldPlusCapped * 210;
    if (metrics.goldOrHigherCount > goldReveal) {
      value += (metrics.goldOrHigherCount - goldReveal) * 45;
    }
    value -= metrics.bronzeCount * 95;
    value += metrics.legendCount * 90;

    if (mysteryRevealed) {
      const tmCapped = Math.min(
        TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle,
        metrics.specialTeammatesCount
      );
      value += tmCapped * w.mandatoryTeammateValue;
      if (metrics.specialTeammatesCount >= TEAMMATE_SYNERGY_RULES.tier2BonusThreshold) {
        value += w.fourthTeammateBonusValue * 2;
      } else if (metrics.specialTeammatesCount >= TEAMMATE_SYNERGY_RULES.bonusThreshold) {
        value += w.fourthTeammateBonusValue;
      }
      if (metrics.goldOrHigherCount < goldReveal) {
        value -= (goldReveal - metrics.goldOrHigherCount) * 190;
      }
    }

    // Encourage 3+ same-club/country/continent Legend Trades
    const usedLegendClubs = new Set(powerState.usedTradeKeysByCard.LEGEND_TRADE ?? []);
    for (const [clubKey, grp] of metrics.clubGroups.entries()) {
      if (usedLegendClubs.has(clubKey)) continue;
      if (grp.entries.length >= 3) value += w.clubTripleValue;
      else if (grp.entries.length === 2) value += w.clubPairValue;
    }

    if (score.totalMatchPoints >= score.koThreshold - 20) {
      value += (score.totalMatchPoints - (score.koThreshold - 21)) * 12;
    }
  } else {
    // Non-Balanced Modes: progress across all mode objectives
    for (const obj of objectiveEval.objectives) {
      if (obj.passed) {
        value += 260;
      } else if (obj.exceededInvalid) {
        value -= 190;
      } else if (obj.target > 0) {
        value += Math.min(1, obj.current / obj.target) * 165;
      }
    }
    if (mode.allowLegendJokers) {
      value -= metrics.bronzeCount * 90;
      value += metrics.legendCount * 110;
    }
    if (score.totalMatchPoints >= score.koThreshold - 20) {
      value += (score.totalMatchPoints - (score.koThreshold - 21)) * 12;
    }
  }

  return value;
}

/**
 * Anti-feed discard penalty: gently discourages handing high-value cards
 * (Special teammates, Legends, Elites) to the public open discard pile when
 * another slot produces a similar squad upgrade.
 */
function getDiscardFeedPenalty(
  displacedCard: PlayerCard | null,
  specialCard?: PlayerCard | null
): number {
  if (!displacedCard) return 0;
  let penalty = 0;
  const rarity = getCardRarityKey(displacedCard);
  if (isSpecialPlayerTeammate(displacedCard, specialCard)) penalty += 22;
  if (rarity === 'LEGEND') penalty += 35;
  else if (rarity === 'ELITE') penalty += 14;
  else if (rarity === 'GOLD') penalty += 5;
  return penalty;
}

export interface FairBotTurnInput {
  botName: string;
  botSeatIndex?: number;
  botProfile?: BotTacticalProfile;
  botFormation: FormationSpec;
  botPitchSlots: Record<string, PlayerCard | null>;
  botPowerState: MatchPowerState;
  decks: Record<Position, PlayerCard[]>;
  discardPile: PlayerCard[];
  mode: GameModeDefinition;
  league: LeagueName;
  specialCard?: PlayerCard | null;
  turnNumber: number;
  /**
   * Cards currently held by OTHER participants' active Playing XIs + Hot Player.
   * Must NOT include cards still sitting in draw decks (so drawn deck cards remain legal).
   */
  unavailablePool?: MatchUnavailablePool | null;
  hotPlayerUnlocked?: boolean;
}

export interface FairBotTurnOutput {
  botPitchSlots: Record<string, PlayerCard | null>;
  botPowerState: MatchPowerState;
  decks: Record<Position, PlayerCard[]>;
  discardPile: PlayerCard[];
  logs: string[];
  endedByEmptyDeck: boolean;
  victoryTriggered: VictoryType | null;
  revealedHotPlayerThisTurn?: boolean;
}

/**
 * Trained Fair Single Player Bot AI (§18):
 * Operates strictly within identical deck, discard, position, duplicate,
 * cumulative power card, cap, and trade rules as human players—never peeking
 * at face-down deck order—using full-squad counterfactual lookahead + 1-step
 * Legend Trade simulation.
 */
export function executeFairSinglePlayerBotTurn(input: FairBotTurnInput): FairBotTurnOutput {
  const {
    botName,
    botSeatIndex = 1,
    botFormation,
    mode,
    league,
    specialCard,
    turnNumber,
    unavailablePool,
    hotPlayerUnlocked,
  } = input;

  const isMysteryMode = mode.id === 'mode-mystery';
  const visibleSpecialForBot =
    isMysteryMode && hotPlayerUnlocked === false ? null : specialCard;

  const profile: BotTacticalProfile = input.botProfile ?? getBotProfileForSeat(botSeatIndex);
  const weights = BOT_PROFILE_WEIGHTS[profile];
  const isBalancedMode = mode.id === 'mode-balance';

  const decks: Record<Position, PlayerCard[]> = {
    GK: [...input.decks.GK],
    DEF: [...input.decks.DEF],
    MID: [...input.decks.MID],
    ATK: [...input.decks.ATK],
  };
  const discardPile = [...input.discardPile];
  let pitchSlots = { ...input.botPitchSlots };
  let powerState = input.botPowerState ?? createInitialMatchPowerState();
  const logs: string[] = [];

  // Helper: build full match-wide Legend Trade unavailable pool (other squads + decks + discard + Special Player)
  const buildTradeUnavailablePool = (
    currentDecks: Record<Position, PlayerCard[]>,
    currentDiscard: PlayerCard[]
  ): MatchUnavailablePool => {
    const ids = new Set<string>(unavailablePool?.athleteIds ?? []);
    const names = new Set<string>(unavailablePool?.normalizedNames ?? []);
    const addCard = (c: PlayerCard | null | undefined) => {
      if (!c) return;
      ids.add(c.athleteId);
      names.add(c.name.trim().toLowerCase());
    };
    addCard(specialCard);
    for (const d of currentDiscard) addCard(d);
    for (const pos of ['GK', 'DEF', 'MID', 'ATK'] as Position[]) {
      for (const c of currentDecks[pos]) {
        if (
          !isLegendCard(c) &&
          !(visibleSpecialForBot && isSpecialPlayerTeammate(c, visibleSpecialForBot))
        ) {
          addCard(c);
        }
      }
    }
    return { athleteIds: ids, normalizedNames: names };
  };

  // Strict no-duplicate check for drawing/claiming a playable footballer
  const isDuplicateOrSpecial = (
    candidate: PlayerCard,
    currentPitch: Record<string, PlayerCard | null>
  ): boolean => {
    if (
      specialCard &&
      (candidate.athleteId === specialCard.athleteId ||
        candidate.name.trim().toLowerCase() === specialCard.name.trim().toLowerCase())
    ) {
      return true;
    }
    for (const existing of Object.values(currentPitch)) {
      if (!existing) continue;
      if (
        existing.athleteId === candidate.athleteId ||
        existing.name.trim().toLowerCase() === candidate.name.trim().toLowerCase()
      ) {
        return true;
      }
    }
    return isCardInUnavailablePool(candidate, unavailablePool);
  };

  // Find the single highest-value Legend/Trade execution on a given squad snapshot
  const findBestTradeOption = (
    candidatePitch: Record<string, PlayerCard | null>,
    candidatePowerState: MatchPowerState,
    tradePool: MatchUnavailablePool
  ): {
    powerId: PowerCardId;
    groupKey: string;
    slotKey: string;
    legend: PlayerCard;
    postTradeValue: number;
    gain: number;
  } | null => {
    const baseValue = evaluateBotSquadState({
      pitchSlots: candidatePitch,
      formation: botFormation,
      mode,
      league,
      specialCard: visibleSpecialForBot,
      powerState: candidatePowerState,
      profile,
      hotPlayerUnlocked,
    });
    const metrics = evaluateSquadMetrics(candidatePitch, botFormation, visibleSpecialForBot);
    const evals = evaluateAllPowerCards(
      mode,
      league,
      metrics,
      candidatePowerState,
      null,
      tradePool,
      visibleSpecialForBot
    );

    let best: {
      powerId: PowerCardId;
      groupKey: string;
      slotKey: string;
      legend: PlayerCard;
      postTradeValue: number;
      gain: number;
    } | null = null;

    for (const tId of TRADE_POWER_CARD_IDS) {
      const ev = evals[tId];
      if (!ev || ev.status !== 'READY') continue;

      for (const grp of ev.tradeGroups.filter((g) => !g.alreadyUsedThisGroup)) {
        for (const entry of grp.entries) {
          if (specialCard && entry.card.athleteId === specialCard.athleteId) continue;
          if (isLegendCard(entry.card) && tId !== 'COUNTRYMEN') continue;

          const restrictForPower = shouldRestrictLegendsToSelectedLeagueForPower(
            mode,
            league,
            tId
          );
          const candidates = getMatchingLegendsForReplacement(
            tId,
            grp.groupKey,
            entry.card,
            league,
            metrics.cards,
            {
              restrictToSelectedLeague: restrictForPower,
              unavailablePool: tradePool,
              specialCard: visibleSpecialForBot,
            }
          );

          for (const leg of candidates) {
            const impact = previewTradeImpact(
              candidatePitch,
              botFormation,
              mode,
              visibleSpecialForBot,
              candidatePowerState,
              entry.slotKey,
              leg,
              hotPlayerUnlocked
            );
            if (!impact) continue;

            const simulatedPitch = { ...candidatePitch, [entry.slotKey]: leg };
            const prevKeys = candidatePowerState.usedTradeKeysByCard[tId] ?? [];
            const simulatedPowerState: MatchPowerState = {
              ...candidatePowerState,
              activationsUsed: candidatePowerState.activationsUsed + 1,
              usageCounts: {
                ...candidatePowerState.usageCounts,
                [tId]: (candidatePowerState.usageCounts[tId] ?? 0) + 1,
              },
              usedTradeKeysByCard: {
                ...candidatePowerState.usedTradeKeysByCard,
                [tId]: prevKeys.includes(grp.groupKey)
                  ? prevKeys
                  : [...prevKeys, grp.groupKey],
              },
            };

            const postValue =
              evaluateBotSquadState({
                pitchSlots: simulatedPitch,
                formation: botFormation,
                mode,
                league,
                specialCard: visibleSpecialForBot,
                powerState: simulatedPowerState,
                profile,
                hotPlayerUnlocked,
              }) -
              getDiscardFeedPenalty(entry.card, visibleSpecialForBot) * 0.35;

            // Never break an already-completed Final Whistle unless we still win (KO or stronger Whistle)
            if (
              impact.objectivesBroken.length > 0 &&
              !impact.willTrigger100KO &&
              !impact.willCompleteAllObjectives &&
              postValue < baseValue + 60
            ) {
              continue;
            }

            const gain = postValue - baseValue;
            if (gain > 0 && (!best || postValue > best.postTradeValue)) {
              best = {
                powerId: tId,
                groupKey: grp.groupKey,
                slotKey: entry.slotKey,
                legend: leg,
                postTradeValue: postValue,
                gain,
              };
            }
          }
        }
      }
    }

    return best;
  };

  // Counterfactual best-slot simulator (includes 1-step Legend Trade combo lookahead!)
  const findBestSwapForCard = (
    candidate: PlayerCard,
    currentPitch: Record<string, PlayerCard | null>,
    currentPowerState: MatchPowerState,
    tradePool: MatchUnavailablePool
  ): { slotKey: string; displaced: PlayerCard | null; netGain: number; resultingValue: number } | null => {
    const baseValue = evaluateBotSquadState({
      pitchSlots: currentPitch,
      formation: botFormation,
      mode,
      league,
      specialCard: visibleSpecialForBot,
      powerState: currentPowerState,
      profile,
      hotPlayerUnlocked,
    });

    const squad = Object.values(currentPitch);
    const compatibleKeys = Object.keys(currentPitch).filter(
      (k) => k.startsWith(`${candidate.position}-`) && fitsOverseasLimit(squad, currentPitch[k], candidate)
    );
    if (compatibleKeys.length === 0) return null;

    let bestChoice: {
      slotKey: string;
      displaced: PlayerCard | null;
      netGain: number;
      resultingValue: number;
    } | null = null;

    for (const slotKey of compatibleKeys) {
      const displaced = currentPitch[slotKey];
      const simulatedPitch = { ...currentPitch, [slotKey]: candidate };

      let simValue = evaluateBotSquadState({
        pitchSlots: simulatedPitch,
        formation: botFormation,
        mode,
        league,
        specialCard: visibleSpecialForBot,
        powerState: currentPowerState,
        profile,
        hotPlayerUnlocked,
      });

      // 1-Step Legend Trade Combo Lookahead:
      // If placing this card unlocks an immediate profitable Legend Trade this turn,
      // value the swap by its post-trade potential!
      const comboTrade = findBestTradeOption(simulatedPitch, currentPowerState, tradePool);
      if (comboTrade && comboTrade.postTradeValue > simValue) {
        simValue = comboTrade.postTradeValue;
      }

      // Gentle anti-feed penalty for discarding valuable cards to the open pile
      const adjustedValue = simValue - getDiscardFeedPenalty(displaced, visibleSpecialForBot);
      const netGain = adjustedValue - baseValue;

      if (!bestChoice || adjustedValue > bestChoice.resultingValue) {
        bestChoice = {
          slotKey,
          displaced,
          netGain,
          resultingValue: adjustedValue,
        };
      }
    }

    return bestChoice;
  };

  // Smart positional deck selection: pick the deck where replacing a current starter helps most
  const chooseBestDeckPosition = (): Position | null => {
    const posList: Position[] = ['GK', 'DEF', 'MID', 'ATK'];
    const availablePositions = posList.filter((p) => decks[p].length > 0);
    if (availablePositions.length === 0) return null;

    const metrics = evaluateSquadMetrics(pitchSlots, botFormation, visibleSpecialForBot);
    const usedLegendClubs = new Set(powerState.usedTradeKeysByCard.LEGEND_TRADE ?? []);

    const goldOverflow = isBalancedMode && metrics.goldCount > 5;
    const silverOverflow = isBalancedMode && metrics.silverCount > 4;
    const eliteOverflow = isBalancedMode && metrics.eliteCount > 2;

    const scorePositionNeed = (pos: Position): number => {
      const entries = Object.entries(pitchSlots).filter(([k]) => k.startsWith(`${pos}-`));
      if (entries.length === 0) return -999;

      let maxSlotUrgency = 0;
      let totalSlotUrgency = 0;

      for (const [, card] of entries) {
        if (!card) {
          maxSlotUrgency = Math.max(maxSlotUrgency, 300);
          totalSlotUrgency += 300;
          continue;
        }

        const rarity = getCardRarityKey(card);
        const isSpecTm = isSpecialPlayerTeammate(card, visibleSpecialForBot);
        const clubKey = normalizeClubName(card.club);
        const clubSize = clubKey ? metrics.clubGroups.get(clubKey)?.entries.length ?? 0 : 0;
        const inProtectedClubBuild =
          Boolean(clubKey) && !usedLegendClubs.has(clubKey) && clubSize >= 2;

        let urgency = 0;

        if (rarity === 'LEGEND') {
          urgency = 2; // Already optimal Legend slot
        } else if (rarity === 'BRONZE') {
          urgency = 135; // High priority to eliminate Bronze
        } else if (
          (goldOverflow && rarity === 'GOLD') ||
          (silverOverflow && rarity === 'SILVER') ||
          (eliteOverflow && rarity === 'ELITE')
        ) {
          urgency = isSpecTm ? 55 : 125; // Urgent to clear exceeded rarity objective
        } else if (isSpecTm) {
          urgency = metrics.specialTeammatesCount > 4 ? 32 : 12; // Protect Hot Player teammates
        } else if (inProtectedClubBuild) {
          urgency = 24; // Preserve club pair/triple for Legend Trade
        } else if (rarity === 'SILVER') {
          urgency = metrics.silverCount >= 4 ? 70 : 42;
        } else if (rarity === 'GOLD') {
          urgency = metrics.goldCount >= 5 ? 62 : 36;
        } else if (rarity === 'ELITE') {
          urgency = metrics.eliteCount >= 2 ? 48 : 22;
        }

        // Single-slot position (GK) gets slight urgency boost when holding a problem card
        if (entries.length === 1 && urgency >= 90) {
          urgency += 18;
        }

        maxSlotUrgency = Math.max(maxSlotUrgency, urgency);
        totalSlotUrgency += urgency;
      }

      // Combine peak urgency + average urgency across slots + tiny preference for healthier deck depth
      const avgUrgency = totalSlotUrgency / entries.length;
      const depthBonus = Math.min(decks[pos].length, 15) * 0.4;
      return maxSlotUrgency * 0.72 + avgUrgency * 0.28 + depthBonus;
    };

    availablePositions.sort((a, b) => scorePositionNeed(b) - scorePositionNeed(a));
    return availablePositions[0] ?? null;
  };

  // 1. Evaluate top of open discard pile using full-squad counterfactual + Trade combo lookahead
  let drawn: PlayerCard | undefined;
  let tookDiscard = false;
  let plannedSwapSlotKey: string | null = null;
  const topDiscard = discardPile[discardPile.length - 1];

  if (topDiscard && !isDuplicateOrSpecial(topDiscard, pitchSlots)) {
    const tradePoolForDiscard = buildTradeUnavailablePool(
      decks,
      discardPile.slice(0, -1)
    );
    const discardEval = findBestSwapForCard(
      topDiscard,
      pitchSlots,
      powerState,
      tradePoolForDiscard
    );
    if (discardEval && discardEval.netGain >= weights.discardClaimMargin) {
      drawn = discardPile.pop();
      tookDiscard = true;
      plannedSwapSlotKey = discardEval.slotKey;
    }
  }

  // 2. Otherwise draw from highest-need non-empty positional deck
  if (!drawn) {
    const pickPos = chooseBestDeckPosition();
    if (!pickPos) {
      return {
        botPitchSlots: pitchSlots,
        botPowerState: powerState,
        decks,
        discardPile,
        logs: [`${botName} drew into an empty deck — match ends.`],
        endedByEmptyDeck: true,
        victoryTriggered: 'EMPTY_DECK',
      };
    }
    drawn = decks[pickPos].pop();
  }

  // 3. Place drawn/claimed card into its optimal compatible slot, or discard it
  if (drawn) {
    if (isDuplicateOrSpecial(drawn, pitchSlots)) {
      discardPile.push(drawn);
      logs.push(`${botName} drew & threw ${drawn.name}.`);
    } else if (tookDiscard && plannedSwapSlotKey) {
      const displaced = pitchSlots[plannedSwapSlotKey];
      if (displaced) discardPile.push(displaced);
      pitchSlots[plannedSwapSlotKey] = drawn;
      logs.push(`${botName} claimed ${drawn.name} → ${plannedSwapSlotKey}.`);
    } else {
      const tradePoolAfterDraw = buildTradeUnavailablePool(decks, discardPile);
      const swapEval = findBestSwapForCard(
        drawn,
        pitchSlots,
        powerState,
        tradePoolAfterDraw
      );
      if (swapEval && swapEval.netGain > 0) {
        const displaced = pitchSlots[swapEval.slotKey];
        if (displaced) discardPile.push(displaced);
        pitchSlots[swapEval.slotKey] = drawn;
        logs.push(`${botName} drew ${drawn.name} → ${swapEval.slotKey}.`);
      } else {
        discardPile.push(drawn);
        logs.push(`${botName} drew & threw ${drawn.name}.`);
      }
    }
  }

  // Check if Mystery Mode bot just unlocked Objective 1 (5+ Gold+) via swap before power step!
  const metricsAfterSwap = evaluateSquadMetrics(pitchSlots, botFormation, visibleSpecialForBot);
  if (isMysteryMode && hotPlayerUnlocked === false && metricsAfterSwap.goldOrHigherCount >= 5) {
    return {
      botPitchSlots: pitchSlots,
      botPowerState: powerState,
      decks,
      discardPile,
      logs: [...logs, `${botName} unlocked & revealed the Hot Player (turn ended)!`],
      endedByEmptyDeck: false,
      victoryTriggered: null,
      revealedHotPlayerThisTurn: true,
    };
  }

  // 4. Evaluate and execute optimal Power Card (Bonus or Legend Trade)
  let tradeUnavailablePool = buildTradeUnavailablePool(decks, discardPile);
  const evalsAfterSwap = evaluateAllPowerCards(
    mode,
    league,
    metricsAfterSwap,
    powerState,
    null,
    tradeUnavailablePool,
    visibleSpecialForBot
  );

  // First check beneficial Bonus Power Cards (for modes that have them)
  const readyBonus = (
    [
      'WORLD_CHAMPIONS',
      'GOLDMAN',
      'EURO_GLORY',
      'AMERICAN_CAPTAIN',
      'SAVANNAH',
      'RISING_SUN',
      'VIKINGS',
      'CHEMISTRY',
      'TEN_PLUS',
      'ELITE_SQUAD',
    ] as PowerCardId[]
  )
    .map((id) => evalsAfterSwap[id])
    .filter((e) => e && e.status === 'READY' && e.effectiveBonusPoints > 0)
    .sort((a, b) => b.effectiveBonusPoints - a.effectiveBonusPoints)[0];

  if (readyBonus) {
    const res = activateBonusPowerCard(
      readyBonus.id,
      mode,
      league,
      pitchSlots,
      botFormation,
      visibleSpecialForBot,
      powerState,
      turnNumber
    );
    if (res.ok) {
      powerState = res.nextPowerState;
      logs.push(`${botName} activated ${readyBonus.id} (+${res.awardedBonus} PTS)!`);
    }
  } else {
    // Check optimal Trade power card (Legend Trade, etc.) — allow chaining up to 2 distinct clubs
    // if multiple unused clubs are ready and profitable!
    for (let tradeAttempt = 0; tradeAttempt < 2; tradeAttempt++) {
      tradeUnavailablePool = buildTradeUnavailablePool(decks, discardPile);
      const bestTrade = findBestTradeOption(pitchSlots, powerState, tradeUnavailablePool);
      if (!bestTrade) break;

      const tradeRes = executeLegendaryTradePower(
        bestTrade.powerId,
        bestTrade.groupKey,
        bestTrade.slotKey,
        bestTrade.legend,
        mode,
        league,
        pitchSlots,
        botFormation,
        visibleSpecialForBot,
        powerState,
        turnNumber,
        tradeUnavailablePool
      );
      if (!tradeRes.ok) break;

      const claimedNorm = bestTrade.legend.name.trim().toLowerCase();
      for (const pos of ['GK', 'DEF', 'MID', 'ATK'] as Position[]) {
        decks[pos] = decks[pos].filter(
          (c) =>
            c.athleteId !== bestTrade.legend.athleteId &&
            c.name.trim().toLowerCase() !== claimedNorm
        );
      }
      if (tradeRes.displacedCard) discardPile.push(tradeRes.displacedCard);
      pitchSlots = tradeRes.nextPitchSlots;
      powerState = tradeRes.nextPowerState;
      logs.push(
        `${botName} activated ${POWER_CARD_BY_ID[bestTrade.powerId].title}: traded ${tradeRes.displacedCard?.name ?? 'player'} → ${bestTrade.legend.name}!`
      );

      // In Mystery Mode, if a Legend Trade just unlocked Objective 1 (5+ Gold+), immediately reveal & end turn!
      const midMetrics = evaluateSquadMetrics(pitchSlots, botFormation, visibleSpecialForBot);
      if (isMysteryMode && hotPlayerUnlocked === false && midMetrics.goldOrHigherCount >= 5) {
        return {
          botPitchSlots: pitchSlots,
          botPowerState: powerState,
          decks,
          discardPile,
          logs: [...logs, `${botName} unlocked & revealed the Hot Player (turn ended)!`],
          endedByEmptyDeck: false,
          victoryTriggered: null,
          revealedHotPlayerThisTurn: true,
        };
      }

      // Stop chaining if we already hit an immediate knockout
      const midCheck = resolveMatchVictory({
        pitchSlots,
        formation: botFormation,
        mode,
        league,
        specialCard,
        powerState,
        requestedAction: 'AUTO_CHECK',
        unavailablePool: buildTradeUnavailablePool(decks, discardPile),
        hotPlayerUnlocked,
        mysteryFinalObjectivePassed: isMysteryMode ? false : undefined,
      });
      if (midCheck.shouldEndMatch) break;
    }
  }

  // 5. Check Victory Processing Order for Bot
  tradeUnavailablePool = buildTradeUnavailablePool(decks, discardPile);
  const victoryRes = resolveMatchVictory({
    pitchSlots,
    formation: botFormation,
    mode,
    league,
    specialCard,
    powerState,
    requestedAction: 'AUTO_CHECK',
    unavailablePool: tradeUnavailablePool,
    hotPlayerUnlocked,
    mysteryFinalObjectivePassed: isMysteryMode ? false : undefined,
  });

  if (victoryRes.shouldEndMatch && victoryRes.victoryType) {
    return {
      botPitchSlots: pitchSlots,
      botPowerState: powerState,
      decks,
      discardPile,
      logs: [
        ...logs,
        `${botName} achieved ${
          victoryRes.victoryType === 'KO_100' && isBalancedMode
            ? '85-Point Knockout'
            : victoryRes.victoryType
        } (${victoryRes.score.totalMatchPoints} PTS)!`,
      ],
      endedByEmptyDeck: false,
      victoryTriggered: victoryRes.victoryType,
    };
  }

  // Bot calls Final Whistle if mandatory objectives are complete (Mystery checks assigned final objective in server)
  const botCanCallWhistleNow = isBalancedMode
    ? victoryRes.score.canCallFinalWhistle
    : isMysteryMode
    ? false
    : turnNumber >= 6 &&
      victoryRes.score.canCallFinalWhistle &&
      victoryRes.score.totalMatchPoints >= 75;

  if (botCanCallWhistleNow) {
    return {
      botPitchSlots: pitchSlots,
      botPowerState: powerState,
      decks,
      discardPile,
      logs: [
        ...logs,
        `${botName} called Final Whistle (${victoryRes.score.totalMatchPoints} PTS)!`,
      ],
      endedByEmptyDeck: false,
      victoryTriggered: 'FINAL_WHISTLE',
    };
  }

  return {
    botPitchSlots: pitchSlots,
    botPowerState: powerState,
    decks,
    discardPile,
    logs,
    endedByEmptyDeck: false,
    victoryTriggered: null,
  };
}

/**
 * Remaps an existing XI to a new formation without discarding any players:
 * cards matching the target slot position are placed into natural slots first;
 * any remaining cards due to formation ratio changes fill the leftover slots
 * (flagged out-of-position until replaced with matching-position market/discard signings).
 */
export function remapPitchSlotsToFormation(
  currentPitch: Record<string, PlayerCard | null>,
  newFormation: FormationSpec
): Record<string, PlayerCard | null> {
  const targetKeys: Array<{ slotKey: string; pos: Position }> = [];
  for (const pos of ['GK', 'DEF', 'MID', 'ATK'] as Position[]) {
    for (let i = 0; i < newFormation.slots[pos]; i++) {
      targetKeys.push({ slotKey: `${pos}-${i}`, pos });
    }
  }

  const nextSlots: Record<string, PlayerCard | null> = {};
  for (const t of targetKeys) nextSlots[t.slotKey] = null;

  const currentCards = Object.values(currentPitch).filter((c): c is PlayerCard => Boolean(c));
  const leftovers: PlayerCard[] = [];

  for (const card of currentCards) {
    const matchTarget = targetKeys.find(
      (t) => t.pos === card.position && nextSlots[t.slotKey] === null
    );
    if (matchTarget) {
      nextSlots[matchTarget.slotKey] = card;
    } else {
      leftovers.push(card);
    }
  }

  for (const card of leftovers) {
    const openTarget = targetKeys.find((t) => nextSlots[t.slotKey] === null);
    if (openTarget) {
      nextSlots[openTarget.slotKey] = card;
    }
  }

  return nextSlots;
}

/**
 * Deals shuffled, randomized, non-duplicate 11-player starting squads for Auction Mode
 * across 2–5 managers. Uses non-Legend league players matching each seat's formation,
 * shuffled randomly regardless of card rank (Bronze, Silver, Gold, or Elite).
 */
export function createBalancedAuctionStartingXIs(params: {
  league: LeagueName;
  formations: FormationSpec[];
  excludedSpecialCard?: PlayerCard | null;
  rng?: () => number;
}): {
  pitchSlotsBySeat: Array<Record<string, PlayerCard | null>>;
  remainingPool: PlayerCard[];
} {
  const { league, formations, excludedSpecialCard, rng = Math.random } = params;
  const fullPool = buildSingleLeagueMatchPool(league, true);
  const specialId = excludedSpecialCard?.athleteId;
  const specialName = excludedSpecialCard?.name.trim().toLowerCase();

  const playable = fullPool.filter(
    (c) =>
      c.athleteId !== specialId &&
      (!specialName || c.name.trim().toLowerCase() !== specialName)
  );

  // Separate normal league players from Legends (Legends are Trade-Only via Power Cards)
  const normalStartersPool = shuffleWithRng(
    playable.filter((c) => !isLegendCard(c)),
    rng
  );

  const byPos: Record<Position, PlayerCard[]> = {
    GK: shuffleWithRng(
      normalStartersPool.filter((c) => c.position === 'GK'),
      rng
    ),
    DEF: shuffleWithRng(
      normalStartersPool.filter((c) => c.position === 'DEF'),
      rng
    ),
    MID: shuffleWithRng(
      normalStartersPool.filter((c) => c.position === 'MID'),
      rng
    ),
    ATK: shuffleWithRng(
      normalStartersPool.filter((c) => c.position === 'ATK'),
      rng
    ),
  };

  // Fallback helper only if a league has fewer cards in a position than required across all seats
  const fallbackStarters = shuffleWithRng(
    buildSingleLeagueMatchPool(isCricketLeague(league) ? league : 'World Cup', false).filter(
      (c) =>
        !isLegendCard(c) &&
        c.athleteId !== specialId &&
        (!specialName || c.name.trim().toLowerCase() !== specialName)
    ),
    rng
  );

  const usedIds = new Set<string>();
  const usedNames = new Set<string>();
  const markUsed = (c: PlayerCard) => {
    usedIds.add(c.athleteId);
    usedNames.add(c.name.trim().toLowerCase());
  };
  const isUnused = (c: PlayerCard) =>
    !usedIds.has(c.athleteId) && !usedNames.has(c.name.trim().toLowerCase());

  const drawRandomUnusedForPos = (pos: Position, squad: Array<PlayerCard | null>): PlayerCard | null => {
    const posPool = byPos[pos];
    for (let idx = 0; idx < posPool.length; idx++) {
      const candidate = posPool[idx];
      if (isUnused(candidate) && fitsOverseasLimit(squad, null, candidate)) {
        posPool.splice(idx, 1);
        return candidate;
      }
    }
    return (
      fallbackStarters.find((c) => c.position === pos && isUnused(c) && fitsOverseasLimit(squad, null, c)) ?? null
    );
  };

  const seatOrder = shuffleWithRng(
    formations.map((_, idx) => idx),
    rng
  );

  const pitchSlotsBySeat: Array<Record<string, PlayerCard | null>> = formations.map((f) => {
    const slots: Record<string, PlayerCard | null> = {};
    for (const pos of ['GK', 'DEF', 'MID', 'ATK'] as Position[]) {
      for (let i = 0; i < f.slots[pos]; i++) {
        slots[`${pos}-${i}`] = null;
      }
    }
    return slots;
  });

  for (const seatIdx of seatOrder) {
    const frm = formations[seatIdx];
    const slotList: Array<{ slotKey: string; pos: Position }> = [];
    for (const pos of ['GK', 'DEF', 'MID', 'ATK'] as Position[]) {
      for (let i = 0; i < frm.slots[pos]; i++) {
        slotList.push({ slotKey: `${pos}-${i}`, pos });
      }
    }
    for (const slot of shuffleWithRng(slotList, rng)) {
      const card = drawRandomUnusedForPos(slot.pos, Object.values(pitchSlotsBySeat[seatIdx]));
      if (card) {
        markUsed(card);
        pitchSlotsBySeat[seatIdx][slot.slotKey] = card;
      }
    }
  }

  // Remaining random auction pool = ONLY unowned non-Legend league cards (Legends are Trade-Only via Power Cards)
  const remainingPool = shuffleWithRng(normalStartersPool.filter(isUnused), rng);

  return { pitchSlotsBySeat, remainingPool };
}


