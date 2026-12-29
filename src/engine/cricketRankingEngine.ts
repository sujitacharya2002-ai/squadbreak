import type { CricketLeagueId, CricketRole, CricketTier } from '../data/cricketConfig.ts';
import type {
  CricketCalibrationReport,
  CricketFormat,
  CricketFormatRating,
  CricketFormatSampleThresholds,
  CricketFormatStats,
  CricketLegendEvaluation,
  CricketLegendMetrics,
  CricketMetricWeights,
  CricketModeReadiness,
  CricketPlayerRankingRecord,
  CricketPlayerStatsInput,
  CricketRankingDataSource,
  CricketRankingsSnapshot,
  CricketRarityDistribution,
} from '../types/cricketRanking.ts';

export const CRICKET_RANKING_VERSION = '2.0.0';

export const CRICKET_FORMATS: readonly CricketFormat[] = ['TEST', 'ODI', 'T20I', 'IPL'] as const;
export const CRICKET_ROLE_LIST: readonly CricketRole[] = ['WK', 'BAT', 'ALL', 'BOWL'] as const;
export const ACTIVE_TIERS: readonly Exclude<CricketTier, 'LEGEND'>[] = ['BRONZE', 'SILVER', 'GOLD', 'ELITE'] as const;

export const CRICKET_RARITY_POINTS = {
  BRONZE: 1,
  SILVER: 3,
  GOLD: 5,
  ELITE: 7,
  LEGEND: 10,
} as const satisfies Record<CricketTier, 1 | 3 | 5 | 7 | 10>;

export const CRICKET_RARITY_BANDS = {
  BRONZE: { min: 0, max: 59, points: 1 as const },
  SILVER: { min: 60, max: 74, points: 3 as const },
  GOLD: { min: 75, max: 84, points: 5 as const },
  ELITE: { min: 85, max: 100, points: 7 as const },
} as const;

export const CRICKET_LEGEND_WEIGHTS: Readonly<Record<keyof CricketLegendMetrics, number>> = {
  careerPerformance: 0.35,
  peakPerformance: 0.25,
  longevity: 0.15,
  majorTournamentPerformance: 0.15,
  historicalAchievements: 0.10,
};

export const CRICKET_LEGEND_MIN_SCORE = 72;

/** Minimum matches, innings, and overs per format before a player earns full rating reliability. */
export const CRICKET_SAMPLE_THRESHOLDS: Record<CricketFormat, CricketFormatSampleThresholds> = {
  TEST: { minMatches: 15, minInnings: 25, minOvers: 200 },
  ODI: { minMatches: 25, minInnings: 20, minOvers: 150 },
  T20I: { minMatches: 20, minInnings: 15, minOvers: 60 },
  IPL: { minMatches: 20, minInnings: 15, minOvers: 60 },
};

/** Exact base role metric weights specified for SquadBreak Cricket. */
export const CRICKET_BASE_ROLE_WEIGHTS: Record<CricketRole, CricketMetricWeights> = {
  BAT: {
    battingAvg: 0.25,
    strikeRate: 0.25,
    runsPerInnings: 0.20,
    recentForm: 0.15,
    consistency: 0.10,
    experience: 0.05,
  },
  BOWL: {
    bowlingAvg: 0.25,
    economy: 0.25,
    bowlingStrikeRate: 0.20,
    wicketsPerMatch: 0.15,
    recentForm: 0.10,
    experience: 0.05,
  },
  ALL: {
    battingPerformance: 0.40,
    bowlingPerformance: 0.40,
    recentForm: 0.10,
    fielding: 0.05,
    experience: 0.05,
  },
  WK: {
    battingAvg: 0.20,
    strikeRate: 0.20,
    dismissalsPerInnings: 0.25,
    wkEfficiency: 0.15,
    recentForm: 0.15,
    experience: 0.05,
  },
};

/** Format-specific multipliers applied to base role weights, then re-normalized to sum to 1.00. */
const FORMAT_WEIGHT_MULTIPLIERS: Record<CricketFormat, Partial<Record<string, number>>> = {
  TEST: {
    battingAvg: 1.35,
    strikeRate: 0.40,
    runsPerInnings: 1.20,
    consistency: 1.30,
    recentForm: 0.80,
    experience: 1.25,
    bowlingAvg: 1.30,
    economy: 0.55,
    bowlingStrikeRate: 1.15,
    wicketsPerMatch: 1.30,
    battingPerformance: 1.00,
    bowlingPerformance: 1.05,
    fielding: 0.90,
    dismissalsPerInnings: 1.15,
    wkEfficiency: 1.20,
  },
  ODI: {
    battingAvg: 1.00,
    strikeRate: 1.00,
    runsPerInnings: 1.00,
    consistency: 1.00,
    recentForm: 1.00,
    experience: 1.00,
    bowlingAvg: 1.00,
    economy: 1.00,
    bowlingStrikeRate: 1.00,
    wicketsPerMatch: 1.00,
    battingPerformance: 1.00,
    bowlingPerformance: 1.00,
    fielding: 1.00,
    dismissalsPerInnings: 1.00,
    wkEfficiency: 1.00,
  },
  T20I: {
    battingAvg: 0.72,
    strikeRate: 1.40,
    runsPerInnings: 0.90,
    consistency: 0.78,
    recentForm: 1.22,
    experience: 0.85,
    bowlingAvg: 0.80,
    economy: 1.38,
    bowlingStrikeRate: 1.18,
    wicketsPerMatch: 0.95,
    battingPerformance: 1.02,
    bowlingPerformance: 1.00,
    fielding: 1.10,
    dismissalsPerInnings: 0.92,
    wkEfficiency: 0.95,
  },
  IPL: {
    battingAvg: 0.70,
    strikeRate: 1.45,
    runsPerInnings: 0.95,
    consistency: 0.75,
    recentForm: 1.28,
    experience: 0.82,
    bowlingAvg: 0.78,
    economy: 1.42,
    bowlingStrikeRate: 1.20,
    wicketsPerMatch: 0.98,
    battingPerformance: 1.04,
    bowlingPerformance: 0.98,
    fielding: 1.12,
    dismissalsPerInnings: 0.90,
    wkEfficiency: 0.95,
  },
};

function normalizeWeights(weights: CricketMetricWeights): CricketMetricWeights {
  const entries = Object.entries(weights);
  const sum = entries.reduce((acc, [, w]) => acc + w, 0) || 1;
  const out: CricketMetricWeights = {};
  let running = 0;
  entries.forEach(([key, w], idx) => {
    if (idx === entries.length - 1) {
      out[key] = round4(Math.max(0, 1 - running));
    } else {
      const normalized = round4(w / sum);
      out[key] = normalized;
      running += normalized;
    }
  });
  return out;
}

export function getFormatRoleWeights(format: CricketFormat, role: CricketRole): CricketMetricWeights {
  const base = CRICKET_BASE_ROLE_WEIGHTS[role];
  const mults = FORMAT_WEIGHT_MULTIPLIERS[format];
  const scaled: CricketMetricWeights = {};
  for (const [metric, w] of Object.entries(base)) {
    scaled[metric] = w * (mults[metric] ?? 1);
  }
  return normalizeWeights(scaled);
}

/**
 * Calibrated piecewise anchors mapping peer-group percentile rank (0–100) to the
 * 0–100 rating scale so Mystery & Auction modes always stay balanced across roles:
 *   0th -> 38   |  20th -> 59.5 (Bronze ~20%)
 *   58th -> 74.5 (Silver ~38%) | 88th -> 84.5 (Gold ~30%) | 100th -> 96 (Elite ~12%)
 * Values blend cohort rank with raw weighted percentile so genuine outliers stand out.
 */
const CALIBRATION_ANCHORS: ReadonlyArray<[number, number]> = [
  [0, 38],
  [20, 59.4],
  [58, 74.4],
  [88, 84.9],
  [100, 96],
];

const SMALL_SAMPLE_PRIOR = 44;

/** Weights for combining TEST, ODI, and T20I ratings into a single International card rating. */
const INTL_FORMAT_BLEND_WEIGHTS: Record<Exclude<CricketFormat, 'IPL'>, number> = {
  TEST: 0.34,
  ODI: 0.36,
  T20I: 0.30,
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function round4(v: number): number {
  return Math.round(v * 10000) / 10000;
}

export function classifyActiveRarity(rating: number): {
  rarity: Exclude<CricketTier, 'LEGEND'>;
  points: 1 | 3 | 5 | 7;
} {
  const r = Math.round(clamp(rating, 0, 100));
  if (r >= 85) return { rarity: 'ELITE', points: 7 };
  if (r >= 75) return { rarity: 'GOLD', points: 5 };
  if (r >= 60) return { rarity: 'SILVER', points: 3 };
  return { rarity: 'BRONZE', points: 1 };
}

/**
 * Mid-rank percentile (0–100) for `value` within `values`.
 * Handles ties symmetrically and supports lower-is-better metrics (bowling avg, economy, SR).
 */
export function computePercentileRank(
  value: number,
  values: readonly number[],
  lowerIsBetter = false
): number {
  const n = values.length;
  if (n <= 1) return 50;
  let less = 0;
  let equal = 0;
  for (const v of values) {
    if (lowerIsBetter) {
      if (v > value) less++;
      else if (v === value) equal++;
    } else {
      if (v < value) less++;
      else if (v === value) equal++;
    }
  }
  const rank = less + (equal - 1) / 2;
  return round2(clamp((rank / (n - 1)) * 100, 0, 100));
}

function interpolateCalibration(percentile: number): number {
  const p = clamp(percentile, 0, 100);
  for (let i = 1; i < CALIBRATION_ANCHORS.length; i++) {
    const [p0, r0] = CALIBRATION_ANCHORS[i - 1];
    const [p1, r1] = CALIBRATION_ANCHORS[i];
    if (p <= p1) {
      const t = (p - p0) / (p1 - p0 || 1);
      return r0 + (r1 - r0) * t;
    }
  }
  return CALIBRATION_ANCHORS[CALIBRATION_ANCHORS.length - 1][1];
}

function computeSampleReliability(stats: CricketFormatStats, role: CricketRole): {
  reliability: number;
  qualified: boolean;
} {
  const th = CRICKET_SAMPLE_THRESHOLDS[stats.format];
  const matchRatio = stats.matches / th.minMatches;
  const innRatio = stats.innings / th.minInnings;
  const overRatio = stats.oversBowled / th.minOvers;

  let rawRatio: number;
  let qualified: boolean;

  if (role === 'BAT' || role === 'WK') {
    rawRatio = 0.45 * Math.min(1.5, matchRatio) + 0.55 * Math.min(1.5, innRatio);
    qualified = stats.matches >= th.minMatches && stats.innings >= th.minInnings;
  } else if (role === 'BOWL') {
    rawRatio = 0.40 * Math.min(1.5, matchRatio) + 0.60 * Math.min(1.5, overRatio);
    qualified = stats.matches >= th.minMatches && stats.oversBowled >= th.minOvers;
  } else {
    // All-rounders must contribute across both disciplines.
    rawRatio =
      0.30 * Math.min(1.5, matchRatio) +
      0.35 * Math.min(1.5, innRatio) +
      0.35 * Math.min(1.5, overRatio);
    qualified =
      stats.matches >= th.minMatches &&
      stats.innings >= Math.floor(th.minInnings * 0.65) &&
      stats.oversBowled >= Math.floor(th.minOvers * 0.5);
  }

  // Smooth concave curve: hits 1.0 when meeting threshold, floors at 0.30 for debutants.
  const reliability = round4(clamp(rawRatio >= 1 ? 1 : 0.30 + 0.70 * Math.sqrt(Math.max(0, rawRatio)), 0.30, 1));
  return { reliability, qualified };
}

function extractExperienceMetric(stats: CricketFormatStats): number {
  const th = CRICKET_SAMPLE_THRESHOLDS[stats.format];
  const matchesScore = Math.log1p(Math.max(0, stats.matches)) / Math.log1p(th.minMatches * 6);
  const yearsScore = Math.min(1, Math.max(0, stats.yearsActive) / 14);
  return round2((0.72 * matchesScore + 0.28 * yearsScore) * 100);
}

/**
 * Evaluates a retired player's historical Legend score:
 *   Career (35%) + Peak (25%) + Longevity (15%) + Major Tournaments (15%) + Achievements (10%).
 */
export function evaluateCricketLegend(
  retired: boolean,
  metrics: CricketLegendMetrics | undefined
): CricketLegendEvaluation {
  const safe: CricketLegendMetrics = metrics
    ? {
        careerPerformance: round2(clamp(metrics.careerPerformance, 0, 100)),
        peakPerformance: round2(clamp(metrics.peakPerformance, 0, 100)),
        longevity: round2(clamp(metrics.longevity, 0, 100)),
        majorTournamentPerformance: round2(clamp(metrics.majorTournamentPerformance, 0, 100)),
        historicalAchievements: round2(clamp(metrics.historicalAchievements, 0, 100)),
      }
    : {
        careerPerformance: 0,
        peakPerformance: 0,
        longevity: 0,
        majorTournamentPerformance: 0,
        historicalAchievements: 0,
      };

  const score = round2(
    safe.careerPerformance * CRICKET_LEGEND_WEIGHTS.careerPerformance +
      safe.peakPerformance * CRICKET_LEGEND_WEIGHTS.peakPerformance +
      safe.longevity * CRICKET_LEGEND_WEIGHTS.longevity +
      safe.majorTournamentPerformance * CRICKET_LEGEND_WEIGHTS.majorTournamentPerformance +
      safe.historicalAchievements * CRICKET_LEGEND_WEIGHTS.historicalAchievements
  );

  return {
    eligible: retired && score >= CRICKET_LEGEND_MIN_SCORE,
    retired,
    overallLegendScore: score,
    components: safe,
    weights: CRICKET_LEGEND_WEIGHTS,
    threshold: CRICKET_LEGEND_MIN_SCORE,
  };
}

interface CohortEntry {
  player: CricketPlayerStatsInput;
  stats: CricketFormatStats;
  reliability: number;
  qualified: boolean;
  experienceRaw: number;
  battingComposite?: number;
  bowlingComposite?: number;
}

function buildFormatRoleCohortRatings(
  entries: CohortEntry[],
  format: CricketFormat,
  role: CricketRole
): Map<string, CricketFormatRating> {
  const out = new Map<string, CricketFormatRating>();
  if (entries.length === 0) return out;

  const weights = getFormatRoleWeights(format, role);

  // Use qualified players as the primary reference baseline where enough exist so tiny
  // samples never skew everyone else's percentile ranks.
  const qualified = entries.filter((e) => e.qualified);
  const ref = qualified.length >= 6 ? qualified : entries;

  const refBatAvg = ref.map((e) => e.stats.battingAvg);
  const refBatSr = ref.map((e) => e.stats.strikeRate);
  const refRpi = ref.map((e) => e.stats.runsPerInnings);
  const refConsistency = ref.map((e) => e.stats.consistencyScore);
  const refRecentForm = ref.map((e) => e.stats.recentFormScore);
  const refExperience = ref.map((e) => e.experienceRaw);
  const refBowlAvg = ref.map((e) => e.stats.bowlingAvg);
  const refEcon = ref.map((e) => e.stats.economy);
  const refBowlSr = ref.map((e) => e.stats.bowlingStrikeRate);
  const refWpm = ref.map((e) => e.stats.wicketsPerMatch);
  const refFielding = ref.map((e) => e.stats.fieldingScore);
  const refWkDiss = ref.map((e) => e.stats.dismissalsPerInnings);
  const refWkEff = ref.map((e) => e.stats.wkEfficiencyScore);

  const batComposites: number[] = [];
  const bowlComposites: number[] = [];
  if (role === 'ALL') {
    for (const e of entries) {
      const batScore =
        computePercentileRank(e.stats.battingAvg, refBatAvg) * 0.40 +
        computePercentileRank(e.stats.strikeRate, refBatSr) * 0.35 +
        computePercentileRank(e.stats.runsPerInnings, refRpi) * 0.25;
      const bowlScore =
        computePercentileRank(e.stats.bowlingAvg, refBowlAvg, true) * 0.35 +
        computePercentileRank(e.stats.economy, refEcon, true) * 0.35 +
        computePercentileRank(e.stats.wicketsPerMatch, refWpm) * 0.30;
      e.battingComposite = batScore;
      e.bowlingComposite = bowlScore;
      if (e.qualified || ref === entries) {
        batComposites.push(batScore);
        bowlComposites.push(bowlScore);
      }
    }
  }

  // First pass: weighted percentile + sample-size Bayesian shrinkage
  const provisional = entries.map((e) => {
    const pct: Record<string, number> = {};
    if (role === 'BAT') {
      pct.battingAvg = computePercentileRank(e.stats.battingAvg, refBatAvg);
      pct.strikeRate = computePercentileRank(e.stats.strikeRate, refBatSr);
      pct.runsPerInnings = computePercentileRank(e.stats.runsPerInnings, refRpi);
      pct.recentForm = computePercentileRank(e.stats.recentFormScore, refRecentForm);
      pct.consistency = computePercentileRank(e.stats.consistencyScore, refConsistency);
      pct.experience = computePercentileRank(e.experienceRaw, refExperience);
    } else if (role === 'BOWL') {
      pct.bowlingAvg = computePercentileRank(e.stats.bowlingAvg, refBowlAvg, true);
      pct.economy = computePercentileRank(e.stats.economy, refEcon, true);
      pct.bowlingStrikeRate = computePercentileRank(e.stats.bowlingStrikeRate, refBowlSr, true);
      pct.wicketsPerMatch = computePercentileRank(e.stats.wicketsPerMatch, refWpm);
      pct.recentForm = computePercentileRank(e.stats.recentFormScore, refRecentForm);
      pct.experience = computePercentileRank(e.experienceRaw, refExperience);
    } else if (role === 'ALL') {
      pct.battingPerformance = computePercentileRank(e.battingComposite ?? 50, batComposites);
      pct.bowlingPerformance = computePercentileRank(e.bowlingComposite ?? 50, bowlComposites);
      pct.recentForm = computePercentileRank(e.stats.recentFormScore, refRecentForm);
      pct.fielding = computePercentileRank(e.stats.fieldingScore, refFielding);
      pct.experience = computePercentileRank(e.experienceRaw, refExperience);
    } else {
      pct.battingAvg = computePercentileRank(e.stats.battingAvg, refBatAvg);
      pct.strikeRate = computePercentileRank(e.stats.strikeRate, refBatSr);
      pct.dismissalsPerInnings = computePercentileRank(e.stats.dismissalsPerInnings, refWkDiss);
      pct.wkEfficiency = computePercentileRank(e.stats.wkEfficiencyScore, refWkEff);
      pct.recentForm = computePercentileRank(e.stats.recentFormScore, refRecentForm);
      pct.experience = computePercentileRank(e.experienceRaw, refExperience);
    }

    let rawWeighted = 0;
    for (const [metric, w] of Object.entries(weights)) {
      rawWeighted += (pct[metric] ?? 50) * w;
    }
    rawWeighted = round2(clamp(rawWeighted, 0, 100));

    // Shrink small samples smoothly toward the below-median prior so debuts can't inflate to Elite
    const shrunkScore = round2(SMALL_SAMPLE_PRIOR * (1 - e.reliability) + rawWeighted * e.reliability);
    return { entry: e, pct, rawWeighted, shrunkScore };
  });

  // Second pass: calibrate within the (role, format) peer group to match target rarity bands
  // while preserving genuine distance from raw weighted percentile.
  const allShrunk = provisional.map((p) => p.shrunkScore);
  for (const item of provisional) {
    const cohortRankPct = computePercentileRank(item.shrunkScore, allShrunk);
    // Blend cohort rank (82%) with raw shrunk weighted score (18%) to keep true gaps honest
    const effectivePct = 0.82 * cohortRankPct + 0.18 * item.shrunkScore;
    const calibrated = Math.round(clamp(interpolateCalibration(effectivePct), 0, 100));
    const { rarity, points } = classifyActiveRarity(calibrated);
    out.set(item.entry.player.id, {
      format,
      overallRating: calibrated,
      rawWeightedPercentile: item.rawWeighted,
      sampleReliability: item.entry.reliability,
      qualified: item.entry.qualified,
      rarity,
      points,
      componentPercentiles: item.pct,
      weightsUsed: weights,
      cohortSize: entries.length,
    });
  }

  return out;
}

function emptyDistribution(): CricketRarityDistribution {
  return {
    counts: { BRONZE: 0, SILVER: 0, GOLD: 0, ELITE: 0, LEGEND: 0 },
    activePercentages: { BRONZE: 0, SILVER: 0, GOLD: 0, ELITE: 0 },
    byRole: {
      WK: { BRONZE: 0, SILVER: 0, GOLD: 0, ELITE: 0, LEGEND: 0 },
      BAT: { BRONZE: 0, SILVER: 0, GOLD: 0, ELITE: 0, LEGEND: 0 },
      ALL: { BRONZE: 0, SILVER: 0, GOLD: 0, ELITE: 0, LEGEND: 0 },
      BOWL: { BRONZE: 0, SILVER: 0, GOLD: 0, ELITE: 0, LEGEND: 0 },
    },
  };
}

function buildModeReadiness(
  league: CricketLeagueId,
  dist: CricketRarityDistribution
): CricketModeReadiness {
  const warnings: string[] = [];
  // Minimums needed so 2–5 player Mystery & Auction matches can contest every power card fairly.
  const minEliteByRole: Record<CricketRole, number> = { WK: 4, BAT: 7, ALL: 5, BOWL: 7 };
  let eliteRoleMinimumsMet = true;

  for (const role of CRICKET_ROLE_LIST) {
    const count = dist.byRole[role].ELITE;
    if (count < minEliteByRole[role]) {
      eliteRoleMinimumsMet = false;
      warnings.push(`${league} ${role} has ${count} Elite players (recommended >= ${minEliteByRole[role]}).`);
    }
  }

  const goldPoolSufficient = dist.counts.GOLD >= 45;
  if (!goldPoolSufficient) {
    warnings.push(`${league} has ${dist.counts.GOLD} Gold players (recommended >= 45 for Gold Duck).`);
  }
  const silverPoolSufficient = dist.counts.SILVER >= 70;
  if (!silverPoolSufficient) {
    warnings.push(`${league} has ${dist.counts.SILVER} Silver players (recommended >= 70).`);
  }
  const bronzePoolSufficient = dist.counts.BRONZE >= 35;
  if (!bronzePoolSufficient) {
    warnings.push(`${league} has ${dist.counts.BRONZE} Bronze players (recommended >= 35).`);
  }

  return {
    league,
    eliteRoleMinimumsMet,
    goldPoolSufficient,
    silverPoolSufficient,
    bronzePoolSufficient,
    warnings,
  };
}

/**
 * Computes full format-specific percentile ratings, Legend evaluations, rarity tiers,
 * and balance/calibration diagnostics across all supplied cricket players.
 */
export function computeCricketRankings(
  inputs: readonly CricketPlayerStatsInput[],
  dataSource: CricketRankingDataSource,
  nowIso = new Date().toISOString()
): CricketRankingsSnapshot {
  const activeInputs = inputs.filter((p) => !p.retired);

  // Build (format, role) cohorts for active players
  const formatRatingsByPlayer = new Map<string, Partial<Record<CricketFormat, CricketFormatRating>>>();
  const formatCohortCounts: Record<CricketFormat, Record<CricketRole, number>> = {
    TEST: { WK: 0, BAT: 0, ALL: 0, BOWL: 0 },
    ODI: { WK: 0, BAT: 0, ALL: 0, BOWL: 0 },
    T20I: { WK: 0, BAT: 0, ALL: 0, BOWL: 0 },
    IPL: { WK: 0, BAT: 0, ALL: 0, BOWL: 0 },
  };

  for (const format of CRICKET_FORMATS) {
    for (const role of CRICKET_ROLE_LIST) {
      const cohort: CohortEntry[] = [];
      for (const player of activeInputs) {
        if (player.role !== role) continue;
        // Keep IPL pool distinct from International Test/ODI/T20I cohorts
        if (format === 'IPL' && player.league !== 'IPL') continue;
        if (format !== 'IPL' && player.league !== 'INTERNATIONAL') continue;
        const stats = player.formatStats[format];
        if (!stats || stats.matches <= 0) continue;
        const { reliability, qualified } = computeSampleReliability(stats, role);
        cohort.push({
          player,
          stats,
          reliability,
          qualified,
          experienceRaw: extractExperienceMetric(stats),
        });
      }

      formatCohortCounts[format][role] = cohort.length;
      const ratings = buildFormatRoleCohortRatings(cohort, format, role);
      for (const [playerId, rating] of ratings.entries()) {
        const existing = formatRatingsByPlayer.get(playerId) ?? {};
        existing[format] = rating;
        formatRatingsByPlayer.set(playerId, existing);
      }
    }
  }

  // Finalize player records (keeping Legends strictly separate)
  const players: CricketPlayerRankingRecord[] = inputs.map((input) => {
    if (input.retired) {
      const legendEval = evaluateCricketLegend(true, input.legendMetrics);
      if (legendEval.eligible) {
        return {
          id: input.id,
          name: input.name,
          country: input.country,
          league: input.league,
          iplTeam: input.iplTeam,
          role: input.role,
          retired: true,
          dataSource: input.dataSource,
          overallRating: Math.round(clamp(legendEval.overallLegendScore, 0, 100)),
          rarity: 'LEGEND',
          points: 10,
          primaryFormat: 'LEGEND',
          formatRatings: {},
          legendEvaluation: legendEval,
          rawStats: input.formatStats,
          updatedAt: nowIso,
        };
      }
      // Retired player below Legend threshold falls back cleanly to calibrated non-Legend rating
      const fallbackRating = Math.round(clamp(legendEval.overallLegendScore, 0, 84));
      const { rarity, points } = classifyActiveRarity(fallbackRating);
      return {
        id: input.id,
        name: input.name,
        country: input.country,
        league: input.league,
        iplTeam: input.iplTeam,
        role: input.role,
        retired: true,
        dataSource: input.dataSource,
        overallRating: fallbackRating,
        rarity,
        points,
        primaryFormat: input.league === 'IPL' ? 'IPL' : 'ODI',
        formatRatings: {},
        legendEvaluation: legendEval,
        rawStats: input.formatStats,
        updatedAt: nowIso,
      };
    }

    const perFormat = formatRatingsByPlayer.get(input.id) ?? {};
    let overallRating = 50;
    let primaryFormat: CricketFormat = input.league === 'IPL' ? 'IPL' : 'ODI';

    if (input.league === 'IPL') {
      const iplRating = perFormat.IPL;
      overallRating = iplRating ? iplRating.overallRating : 50;
      primaryFormat = 'IPL';
    } else {
      // Composite across Test, ODI, and T20I weighted by format importance & sample reliability
      let weightedSum = 0;
      let weightTotal = 0;
      let bestWeight = -1;
      for (const fmt of ['TEST', 'ODI', 'T20I'] as const) {
        const r = perFormat[fmt];
        if (!r) continue;
        const w = INTL_FORMAT_BLEND_WEIGHTS[fmt] * r.sampleReliability;
        weightedSum += r.overallRating * w;
        weightTotal += w;
        if (w > bestWeight) {
          bestWeight = w;
          primaryFormat = fmt;
        }
      }
      overallRating = weightTotal > 0 ? Math.round(clamp(weightedSum / weightTotal, 0, 100)) : 50;
    }

    const { rarity, points } = classifyActiveRarity(overallRating);
    return {
      id: input.id,
      name: input.name,
      country: input.country,
      league: input.league,
      iplTeam: input.iplTeam,
      role: input.role,
      retired: false,
      dataSource: input.dataSource,
      overallRating,
      rarity,
      points,
      primaryFormat,
      formatRatings: perFormat,
      rawStats: input.formatStats,
      updatedAt: nowIso,
    };
  });

  // Final league-level role calibration pass on active International composites
  // (averaging TEST/ODI/T20I compresses extremes slightly, so re-calibrate inside each role cohort)
  for (const role of CRICKET_ROLE_LIST) {
    const intlActive = players.filter(
      (p) => !p.retired && p.league === 'INTERNATIONAL' && p.role === role
    );
    if (intlActive.length < 4) continue;
    const rawComposite = intlActive.map((p) => p.overallRating);
    for (const p of intlActive) {
      const rankPct = computePercentileRank(p.overallRating, rawComposite);
      const calibrated = Math.round(
        clamp(interpolateCalibration(0.84 * rankPct + 0.16 * p.overallRating), 0, 100)
      );
      const { rarity, points } = classifyActiveRarity(calibrated);
      p.overallRating = calibrated;
      p.rarity = rarity;
      p.points = points;
    }
  }

  // Build distributions & readiness report
  const distributions: Record<CricketLeagueId, CricketRarityDistribution> = {
    INTERNATIONAL: emptyDistribution(),
    IPL: emptyDistribution(),
  };

  for (const p of players) {
    const dist = distributions[p.league];
    dist.counts[p.rarity] += 1;
    dist.byRole[p.role][p.rarity] += 1;
  }

  for (const league of ['INTERNATIONAL', 'IPL'] as const) {
    const dist = distributions[league];
    const activeTotal =
      dist.counts.BRONZE + dist.counts.SILVER + dist.counts.GOLD + dist.counts.ELITE;
    for (const tier of ACTIVE_TIERS) {
      dist.activePercentages[tier] =
        activeTotal > 0 ? round2((dist.counts[tier] / activeTotal) * 100) : 0;
    }
  }

  const formatWeights: Record<CricketFormat, Record<CricketRole, CricketMetricWeights>> = {
    TEST: {
      WK: getFormatRoleWeights('TEST', 'WK'),
      BAT: getFormatRoleWeights('TEST', 'BAT'),
      ALL: getFormatRoleWeights('TEST', 'ALL'),
      BOWL: getFormatRoleWeights('TEST', 'BOWL'),
    },
    ODI: {
      WK: getFormatRoleWeights('ODI', 'WK'),
      BAT: getFormatRoleWeights('ODI', 'BAT'),
      ALL: getFormatRoleWeights('ODI', 'ALL'),
      BOWL: getFormatRoleWeights('ODI', 'BOWL'),
    },
    T20I: {
      WK: getFormatRoleWeights('T20I', 'WK'),
      BAT: getFormatRoleWeights('T20I', 'BAT'),
      ALL: getFormatRoleWeights('T20I', 'ALL'),
      BOWL: getFormatRoleWeights('T20I', 'BOWL'),
    },
    IPL: {
      WK: getFormatRoleWeights('IPL', 'WK'),
      BAT: getFormatRoleWeights('IPL', 'BAT'),
      ALL: getFormatRoleWeights('IPL', 'ALL'),
      BOWL: getFormatRoleWeights('IPL', 'BOWL'),
    },
  };

  const report: CricketCalibrationReport = {
    generatedAt: nowIso,
    version: CRICKET_RANKING_VERSION,
    dataSource,
    totalPlayers: players.length,
    activePlayers: players.filter((p) => p.rarity !== 'LEGEND').length,
    legendPlayers: players.filter((p) => p.rarity === 'LEGEND').length,
    thresholds: {
      BRONZE: CRICKET_RARITY_BANDS.BRONZE,
      SILVER: CRICKET_RARITY_BANDS.SILVER,
      GOLD: CRICKET_RARITY_BANDS.GOLD,
      ELITE: CRICKET_RARITY_BANDS.ELITE,
      LEGEND: { minScore: CRICKET_LEGEND_MIN_SCORE, points: 10, requiresRetired: true },
    },
    sampleThresholds: CRICKET_SAMPLE_THRESHOLDS,
    baseRoleWeights: CRICKET_BASE_ROLE_WEIGHTS,
    formatWeights,
    legendWeights: CRICKET_LEGEND_WEIGHTS,
    distributions,
    formatCohortCounts,
    modeReadiness: {
      INTERNATIONAL: buildModeReadiness('INTERNATIONAL', distributions.INTERNATIONAL),
      IPL: buildModeReadiness('IPL', distributions.IPL),
    },
  };

  return { report, players };
}
