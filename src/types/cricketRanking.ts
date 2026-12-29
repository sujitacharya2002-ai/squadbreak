import type { CricketLeagueId, CricketRole, CricketTier } from '../data/cricketConfig.ts';

export type CricketFormat = 'TEST' | 'ODI' | 'T20I' | 'IPL';

export type CricketRankingDataSource = 'cricsheet-format-db' | 'baseline-profile' | 'custom-curated';

export interface CricketFormatSampleThresholds {
  minMatches: number;
  minInnings: number;
  minOvers: number;
}

export interface CricketFormatStats {
  format: CricketFormat;
  matches: number;
  innings: number;
  runs: number;
  ballsFaced: number;
  notOuts: number;
  battingAvg: number;
  strikeRate: number;
  runsPerInnings: number;
  /** Consistency index (0–100, derived from low innings-score variance & milestone frequency). */
  consistencyScore: number;
  fifties: number;
  hundreds: number;
  oversBowled: number;
  legalBallsBowled: number;
  wickets: number;
  runsConceded: number;
  bowlingAvg: number;
  economy: number;
  bowlingStrikeRate: number;
  wicketsPerMatch: number;
  fourWickets: number;
  fiveWickets: number;
  catches: number;
  stumpings: number;
  runOuts: number;
  dismissalsPerInnings: number;
  /** Fielding effectiveness score (0–100). */
  fieldingScore: number;
  /** Wicketkeeping efficiency score (0–100, clean takes / stumpings / bye prevention). */
  wkEfficiencyScore: number;
  /** Recent form composite score (0–100, last-window batting/bowling/keeping form). */
  recentFormScore: number;
  /** Career span in active years within this format. */
  yearsActive: number;
}

export interface CricketLegendMetrics {
  /** Sustained career output & averages across formats/eras (0–100). */
  careerPerformance: number;
  /** Peak multi-year rating/dominance & match-winning ceiling (0–100). */
  peakPerformance: number;
  /** Career length, matches & durability (0–100). */
  longevity: number;
  /** World Cup, ICC finals, Ashes & IPL playoff impact (0–100). */
  majorTournamentPerformance: number;
  /** Records, trophies, ICC/MVP honors & Hall of Fame stature (0–100). */
  historicalAchievements: number;
}

export interface CricketLegendEvaluation {
  eligible: boolean;
  retired: boolean;
  overallLegendScore: number;
  components: CricketLegendMetrics;
  weights: Readonly<Record<keyof CricketLegendMetrics, number>>;
  threshold: number;
}

export type CricketMetricWeights = Record<string, number>;

export interface CricketFormatRating {
  format: CricketFormat;
  /** Final calibrated overall rating (0–100). */
  overallRating: number;
  /** Raw weighted percentile before sample shrinkage & distribution calibration. */
  rawWeightedPercentile: number;
  /** Sample-size reliability factor (0–1). Prevents inflated ratings from small samples. */
  sampleReliability: number;
  qualified: boolean;
  rarity: Exclude<CricketTier, 'LEGEND'>;
  points: 1 | 3 | 5 | 7;
  /** Peer-group percentile (0–100) for each normalized metric in this role & format. */
  componentPercentiles: Record<string, number>;
  /** Exact normalized metric weights applied for this role & format. */
  weightsUsed: CricketMetricWeights;
  /** Number of players in the same role & format cohort used for percentile normalization. */
  cohortSize: number;
}

export interface CricketPlayerStatsInput {
  id: string;
  name: string;
  country: string;
  league: CricketLeagueId;
  iplTeam?: string;
  role: CricketRole;
  retired: boolean;
  dataSource: CricketRankingDataSource;
  formatStats: Partial<Record<CricketFormat, CricketFormatStats>>;
  legendMetrics?: CricketLegendMetrics;
}

export interface CricketPlayerRankingRecord {
  id: string;
  name: string;
  country: string;
  league: CricketLeagueId;
  /** Every competition this unified player record belongs to (e.g. ['INTERNATIONAL', 'IPL']). */
  leagues?: CricketLeagueId[];
  iplTeam?: string;
  role: CricketRole;
  retired: boolean;
  dataSource: CricketRankingDataSource;
  /** Final calibrated overall rating (0–100). Stored strictly in backend. */
  overallRating: number;
  rarity: CricketTier;
  points: 1 | 3 | 5 | 7 | 10;
  /** Primary format contributing to this league card rating. */
  primaryFormat: CricketFormat | 'LEGEND';
  formatRatings: Partial<Record<CricketFormat, CricketFormatRating>>;
  legendEvaluation?: CricketLegendEvaluation;
  rawStats: Partial<Record<CricketFormat, CricketFormatStats>>;
  updatedAt: string;
}

export interface CricketRarityDistribution {
  counts: Record<CricketTier, number>;
  activePercentages: Record<Exclude<CricketTier, 'LEGEND'>, number>;
  byRole: Record<CricketRole, Record<CricketTier, number>>;
}

export interface CricketModeReadiness {
  league: CricketLeagueId;
  /** Enough Elite players per role to support power cards across up to 5 managers. */
  eliteRoleMinimumsMet: boolean;
  goldPoolSufficient: boolean;
  silverPoolSufficient: boolean;
  bronzePoolSufficient: boolean;
  warnings: string[];
}

export interface CricketCalibrationReport {
  generatedAt: string;
  version: string;
  dataSource: CricketRankingDataSource;
  totalPlayers: number;
  activePlayers: number;
  legendPlayers: number;
  thresholds: {
    BRONZE: { min: 0; max: 59; points: 1 };
    SILVER: { min: 60; max: 74; points: 3 };
    GOLD: { min: 75; max: 84; points: 5 };
    ELITE: { min: 85; max: 100; points: 7 };
    LEGEND: { minScore: number; points: 10; requiresRetired: true };
  };
  sampleThresholds: Record<CricketFormat, CricketFormatSampleThresholds>;
  baseRoleWeights: Record<CricketRole, CricketMetricWeights>;
  formatWeights: Record<CricketFormat, Record<CricketRole, CricketMetricWeights>>;
  legendWeights: Readonly<Record<keyof CricketLegendMetrics, number>>;
  distributions: Record<CricketLeagueId, CricketRarityDistribution>;
  formatCohortCounts: Record<CricketFormat, Record<CricketRole, number>>;
  modeReadiness: Record<CricketLeagueId, CricketModeReadiness>;
}

export interface CricketRankingsSnapshot {
  report: CricketCalibrationReport;
  players: CricketPlayerRankingRecord[];
}
