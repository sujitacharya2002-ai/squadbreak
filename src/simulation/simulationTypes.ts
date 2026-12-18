import type { LeagueName } from '../data/gddData';
import type { GameModeId } from '../data/gameModesRegistry';
import type { PowerCardId } from '../data/powerCardsRegistry';
import type { VictoryType } from '../engine/matchEngine';
import type { BotStrategyConfig } from '../ai/strategyConfig';

export type SimulationStatus = 'COMPLETED' | 'STALLED' | 'ERROR';

export type RuleViolationCode =
  | 'ILLEGAL_ACTION'
  | 'INVALID_SQUAD_SIZE'
  | 'ILLEGAL_POSITION'
  | 'DUPLICATE_PLAYER_IN_SQUAD'
  | 'DUPLICATE_PLAYER_ACROSS_MATCH'
  | 'SPECIAL_PLAYER_IN_PLAY'
  | 'SCORING_MISMATCH'
  | 'INVALID_VICTORY_CONDITION'
  | 'INVALID_TRADE'
  | 'INVALID_POWER_CARD'
  | 'POWER_CAP_EXCEEDED'
  | 'INFINITE_LOOP_GUARD'
  | 'UNEXPECTED_EXCEPTION';

export interface RuleViolation {
  turn: number;
  seatIndex: number | null;
  code: RuleViolationCode;
  message: string;
  severity: 'ERROR' | 'WARNING';
}

export interface SimulationActionLogEntry {
  turn: number;
  seatIndex: number;
  strategyId: string;
  phase: 'DRAW' | 'RESOLVE' | 'POST_DRAW' | 'SYSTEM';
  actionSummary: string;
  squadPointsAfter: number;
  objectivesPassedAfter: number;
}

export interface SeatMatchStats {
  seatIndex: number;
  strategyId: string;
  strategyName: string;
  formationCode: string;
  finalPoints: number;
  rawSquadPoints: number;
  teammateBonusPoints: number;
  directBonusPoints: number;
  callerBonusPoints: number;
  penaltyPoints: number;
  objectivesCompleted: number;
  objectivesTotal: number;
  allObjectivesPassed: boolean;
  exchangesCount: number;
  discardClaimsCount: number;
  legendTradesCount: number;
  powerCardsUsed: number;
  powerActivationsByCard: Partial<Record<PowerCardId, number>>;
  missedImmediateWins: number;
  illegalActionsAttempted: number;
}

export interface SimulationMatchConfig {
  modeId: GameModeId;
  /** Optional league override; falls back to mode's recommended playable league */
  league?: LeagueName;
  seed: number;
  playerCount?: number;
  /** One BotStrategyConfig per seat (cycles if shorter than playerCount) */
  strategies: BotStrategyConfig[];
  /** Maximum full rounds before marking match STALLED (default: 90) */
  maxTurns?: number;
  /** When true, attaches detailed action logs ONLY if match fails, stalls, or has violations */
  recordFullLogOnFailure?: boolean;
  /** Runs full invariant audits after every turn (default: true) */
  enableStrictAudit?: boolean;
}

export interface SimulationMatchResult {
  modeId: GameModeId;
  modeTitle: string;
  league: LeagueName;
  seed: number;
  status: SimulationStatus;
  strategies: string[];
  winnerSeat: number | null;
  winnerStrategyId: string | null;
  winningCondition: VictoryType | 'STALLED' | 'ERROR' | null;
  totalTurns: number;
  durationMs: number;
  seatStats: SeatMatchStats[];
  ruleViolations: RuleViolation[];
  errors: string[];
  /** Populated ONLY for failed, stalled, or rule-violating matches to keep memory lean */
  failureActionLog?: SimulationActionLogEntry[];
}

export interface StrategyPerformanceSummary {
  strategyId: string;
  seatsPlayed: number;
  wins: number;
  winRate: number;
  avgFinalPoints: number;
  avgRawSquadPoints: number;
  objectiveCompletionRate: number;
  avgExchanges: number;
  avgLegendTrades: number;
  avgPowerCardsUsed: number;
  totalMissedImmediateWins: number;
  totalIllegalActions: number;
  winsByCondition: Record<string, number>;
}

export interface ModeBenchmarkSummary {
  modeId: GameModeId;
  modeTitle: string;
  league: LeagueName;
  totalMatches: number;
  completedMatches: number;
  stalledMatches: number;
  errorMatches: number;
  emptyDeckMatches: number;
  avgTurns: number;
  maxTurnsObserved: number;
  totalDurationMs: number;
  matchesPerSecond: number;
  totalViolations: number;
  violationsByCode: Record<string, number>;
  strategyStats: Record<string, StrategyPerformanceSummary>;
}

export interface BatchSimulationConfig {
  modeIds: GameModeId[];
  matchesPerMode: number;
  baseSeed: number;
  playerCount: number;
  strategies: BotStrategyConfig[];
  /** Alternates seat assignment order across seeds to eliminate first-mover bias */
  alternateSeatOrder?: boolean;
  maxTurns?: number;
  enableStrictAudit?: boolean;
  concurrency?: number;
}

export interface BatchSimulationReport {
  startedAtIso: string;
  completedAtIso: string;
  totalMatches: number;
  completedMatches: number;
  stalledMatches: number;
  errorMatches: number;
  totalTurnsSimulated: number;
  totalDurationMs: number;
  matchesPerSecond: number;
  turnsPerSecond: number;
  totalViolations: number;
  modeSummaries: ModeBenchmarkSummary[];
  sampleFailedMatches: SimulationMatchResult[];
}
