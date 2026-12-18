import type { GameModeId } from '../data/gameModesRegistry';

export type BotEngineKind = 'BASELINE' | 'UNIVERSAL_STRATEGIC';

export interface UniversalStrategyWeights {
  /** Reward per completed mode objective */
  objectiveCompletionWeight: number;
  /** Reward for fractional progress (0..1) on an incomplete mode objective */
  objectiveProgressWeight: number;
  /** Penalty per player exceeding an exact rarity target (e.g. 6th Gold in Balanced) */
  exactOverflowPenalty: number;
  /** Penalty per Bronze card in modes where Bronze cannot satisfy objectives */
  bronzePenalty: number;
  /** Strategic value of a Legend card (10 PTS + joker + power) */
  legendValue: number;
  /** Value per Special Player teammate up to the mode's mandatory threshold */
  mandatoryTeammateWeight: number;
  /** Bonus value for reaching the 4+ Special teammate bonus threshold (+10 PTS in Balanced) */
  teammateBonusWeight: number;
  /** Extra value for pushing toward 5+ teammates when Rule Break is supported */
  ruleBreakPushWeight: number;
  /** Long-term setup value for holding 2 players from an unused Legend Trade club */
  clubPairSynergy: number;
  /** Ready value for holding 3+ players from an unused Legend Trade club */
  clubTripleSynergy: number;
  /** Setup value for building nationality clusters (Country Mode / Countrymen) */
  nationalityClusterSynergy: number;
  /** Setup value for building continent clusters (American/African/Asian modes & powers) */
  continentClusterSynergy: number;
  /** Setup value for holding U23 / WC / UCL / Euro winners when relevant */
  heritageSynergy: number;
  /** Value per point of total match score */
  pointValueWeight: number;
  /** How close to KO threshold (koThreshold - offset) before accelerating KO pursuit */
  koPushThresholdOffset: number;
  /** Extra score multiplier per point once within KO push range */
  koPushSlope: number;
  /** Bonus weight for holding ready Bonus Power Cards or timing World Champions */
  bonusPowerTimingWeight: number;
  /** Multiplier for 1-step Trade/Legend combo lookahead during draw/swap */
  tradeComboLookaheadWeight: number;
  /** How strongly visible opponent threats increase urgency to close out / claim */
  opponentThreatUrgency: number;
  /** Penalty for discarding valuable cards (Special teammates, Legends, Elites) to open pile */
  antiFeedDiscardPenalty: number;
  /** Minimum net state gain required to claim the public open discard card */
  discardClaimMinGain: number;
  /** Minimum points before calling optional Final Whistle in non-Balanced modes (unless threatened) */
  nonBalancedWhistleMinPoints: number;
  /** Small tie-breaker weight on average player FIFA rating */
  ratingTieBreaker: number;
}

export interface BotStrategyConfig {
  id: string;
  version: string;
  name: string;
  description: string;
  engine: BotEngineKind;
  weights: UniversalStrategyWeights;
  modeOverrides?: Partial<Record<GameModeId, Partial<UniversalStrategyWeights>>>;
}

export const DEFAULT_UNIVERSAL_WEIGHTS: UniversalStrategyWeights = {
  objectiveCompletionWeight: 320,
  objectiveProgressWeight: 210,
  exactOverflowPenalty: 185,
  bronzePenalty: 125,
  legendValue: 155,
  mandatoryTeammateWeight: 165,
  teammateBonusWeight: 95,
  ruleBreakPushWeight: 65,
  clubPairSynergy: 44,
  clubTripleSynergy: 130,
  nationalityClusterSynergy: 48,
  continentClusterSynergy: 52,
  heritageSynergy: 60,
  pointValueWeight: 5.5,
  koPushThresholdOffset: 18,
  koPushSlope: 16,
  bonusPowerTimingWeight: 1.0,
  tradeComboLookaheadWeight: 1.0,
  opponentThreatUrgency: 1.0,
  antiFeedDiscardPenalty: 1.0,
  discardClaimMinGain: 9,
  nonBalancedWhistleMinPoints: 72,
  ratingTieBreaker: 0.25,
};

export const BASELINE_STRATEGY_CONFIG: BotStrategyConfig = {
  id: 'baseline-v1',
  version: '1.0.0',
  name: 'Baseline Bot (Legacy Heuristic)',
  description:
    'Original single-card heuristic bot preserved as an equal-conditions comparison baseline.',
  engine: 'BASELINE',
  weights: { ...DEFAULT_UNIVERSAL_WEIGHTS },
};

export const UNIVERSAL_STRATEGIC_V1_CONFIG: BotStrategyConfig = {
  id: 'universal-strategic-v1',
  version: '1.0.0',
  name: 'Universal Strategic Bot v1',
  description:
    'Full-squad counterfactual lookahead bot with universal rule adapter, trade combo planning, power card timing, opponent threat awareness, and mode-specific weight overrides.',
  engine: 'UNIVERSAL_STRATEGIC',
  weights: { ...DEFAULT_UNIVERSAL_WEIGHTS },
  modeOverrides: {
    'mode-balance': {
      objectiveCompletionWeight: 340,
      exactOverflowPenalty: 190,
      bronzePenalty: 130,
      legendValue: 165,
      mandatoryTeammateWeight: 170,
      teammateBonusWeight: 105,
      clubPairSynergy: 50,
      clubTripleSynergy: 145,
      pointValueWeight: 5.0,
      koPushThresholdOffset: 17,
      koPushSlope: 18,
      discardClaimMinGain: 8,
    },
    'mode-diverse': {
      objectiveCompletionWeight: 360,
      objectiveProgressWeight: 240,
      mandatoryTeammateWeight: 175,
      clubPairSynergy: 18, // Avoid clustering too many identical clubs while chasing 7+ distinct clubs
      clubTripleSynergy: 85,
      pointValueWeight: 5.2,
    },
    'mode-country': {
      objectiveCompletionWeight: 380,
      objectiveProgressWeight: 260,
      nationalityClusterSynergy: 105,
      mandatoryTeammateWeight: 120,
      legendValue: 185,
      pointValueWeight: 7.2,
      koPushThresholdOffset: 24,
      koPushSlope: 22,
    },
    'mode-eliteman': {
      objectiveCompletionWeight: 390,
      objectiveProgressWeight: 270,
      legendValue: 220,
      mandatoryTeammateWeight: 85, // 6+ Elite/Legend + 100 KO does not require 3 sparse World League teammates
      clubPairSynergy: 58,
      clubTripleSynergy: 170,
      pointValueWeight: 8.5,
      koPushThresholdOffset: 26,
      koPushSlope: 26,
    },
    'mode-wonderkids': {
      objectiveCompletionWeight: 420,
      objectiveProgressWeight: 310,
      heritageSynergy: 130,
      pointValueWeight: 6.8,
      clubTripleSynergy: 135,
    },
    'mode-european-era': {
      objectiveCompletionWeight: 390,
      objectiveProgressWeight: 270,
      continentClusterSynergy: 125,
      mandatoryTeammateWeight: 110,
      legendValue: 185,
      pointValueWeight: 7.6,
      koPushThresholdOffset: 22,
      koPushSlope: 22,
    },
    'mode-american-giants': {
      objectiveCompletionWeight: 390,
      objectiveProgressWeight: 275,
      continentClusterSynergy: 105,
      pointValueWeight: 7.4,
      legendValue: 185,
    },
    'mode-african-masters': {
      objectiveCompletionWeight: 390,
      objectiveProgressWeight: 275,
      continentClusterSynergy: 105,
      pointValueWeight: 7.4,
      legendValue: 185,
    },
    'mode-asian-supremacy': {
      objectiveCompletionWeight: 410,
      objectiveProgressWeight: 290,
      continentClusterSynergy: 120,
      pointValueWeight: 7.4,
      legendValue: 185,
    },
    'mode-worldcup-glory': {
      objectiveCompletionWeight: 410,
      objectiveProgressWeight: 285,
      heritageSynergy: 120,
      pointValueWeight: 7.8,
      legendValue: 195,
    },
    'mode-ucl-aura': {
      objectiveCompletionWeight: 415,
      objectiveProgressWeight: 285,
      heritageSynergy: 115,
      mandatoryTeammateWeight: 170,
      pointValueWeight: 8.2,
      legendValue: 200,
    },
  },
};

export const UNIVERSAL_KO_HUNTER_CONFIG: BotStrategyConfig = {
  id: 'universal-ko-hunter-v1',
  version: '1.0.0',
  name: 'Universal KO Hunter v1',
  description:
    'Aggressive point-maximizing strategic profile prioritizing Legends, high-value bonus power timing, and Knockout finishes.',
  engine: 'UNIVERSAL_STRATEGIC',
  weights: {
    ...DEFAULT_UNIVERSAL_WEIGHTS,
    legendValue: 210,
    pointValueWeight: 7.8,
    koPushThresholdOffset: 24,
    koPushSlope: 24,
    clubTripleSynergy: 165,
    clubPairSynergy: 56,
    teammateBonusWeight: 130,
  },
  modeOverrides: UNIVERSAL_STRATEGIC_V1_CONFIG.modeOverrides,
};

export const REGISTERED_STRATEGIES: Record<string, BotStrategyConfig> = {
  [BASELINE_STRATEGY_CONFIG.id]: BASELINE_STRATEGY_CONFIG,
  [UNIVERSAL_STRATEGIC_V1_CONFIG.id]: UNIVERSAL_STRATEGIC_V1_CONFIG,
  [UNIVERSAL_KO_HUNTER_CONFIG.id]: UNIVERSAL_KO_HUNTER_CONFIG,
};

/**
 * Resolves effective strategic weights for a specific game mode by merging
 * shared base weights with optional mode-specific overrides.
 */
export function resolveStrategyWeightsForMode(
  strategy: BotStrategyConfig,
  modeId: GameModeId
): UniversalStrategyWeights {
  const override = strategy.modeOverrides?.[modeId];
  if (!override) return strategy.weights;
  return {
    ...strategy.weights,
    ...override,
  };
}

/**
 * Helper for future evolutionary training: creates a mutated child strategy config
 * with bounded weight perturbations using a deterministic RNG.
 */
export function mutateStrategyConfig(
  parent: BotStrategyConfig,
  rng: () => number,
  mutationRate = 0.25,
  mutationScale = 0.15,
  nextId?: string
): BotStrategyConfig {
  const nextWeights: UniversalStrategyWeights = { ...parent.weights };
  const keys = Object.keys(nextWeights) as Array<keyof UniversalStrategyWeights>;

  for (const key of keys) {
    if (rng() < mutationRate) {
      const factor = 1 + (rng() * 2 - 1) * mutationScale;
      nextWeights[key] = Math.max(0, Number((nextWeights[key] * factor).toFixed(3)));
    }
  }

  return {
    ...parent,
    id: nextId ?? `${parent.id}-mut-${Math.floor(rng() * 1e6)}`,
    weights: nextWeights,
    modeOverrides: parent.modeOverrides
      ? Object.fromEntries(
          Object.entries(parent.modeOverrides).map(([k, v]) => [k, { ...v }])
        )
      : undefined,
  };
}
