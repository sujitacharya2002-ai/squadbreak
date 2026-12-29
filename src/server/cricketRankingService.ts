import fs from 'node:fs';
import path from 'node:path';
import { CRICKET_CATALOG_PLAYERS, type CricketLeagueId, type CricketRole, type CricketTier } from '../data/cricketConfig.ts';
import { getCanonicalCricketPlayerId, getCricketCustomRating } from '../data/cricketCustomRatings.ts';
import { applyComputedCricketRankings } from '../data/cricketMatch.ts';
import { computeCricketRankings } from '../engine/cricketRankingEngine.ts';
import type {
  CricketCalibrationReport,
  CricketFormat,
  CricketModeReadiness,
  CricketPlayerRankingRecord,
  CricketPlayerStatsInput,
  CricketRankingDataSource,
  CricketRankingsSnapshot,
  CricketRarityDistribution,
} from '../types/cricketRanking.ts';
import { getAllCricketLocalDbRecords } from './cricketPlayerDb.ts';
import { buildBaselineCricketStatsInputs } from './cricketStatsBaseline.ts';

/**
 * Backend-only SquadBreak Cricket Ranking Service.
 * - Computes role- & format-specific percentile ratings (TEST, ODI, T20I, IPL)
 * - Uses synced Cricsheet format stats (`.data/cricket_players_db.json`) when available,
 *   falling back transparently to calibrated catalog baselines.
 * - Persists detailed backend ratings & raw stats to `.data/cricket_rankings.json`.
 * - Keeps active match cards updated with rarity & points ONLY (no stats/ratings shown on cards).
 * - Periodically recalculates active rankings while maintaining consistent Legend classifications.
 */

const RANKINGS_JSON_PATH = path.resolve(process.cwd(), '.data', 'cricket_rankings.json');
const DEFAULT_REFRESH_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours

let cachedSnapshot: CricketRankingsSnapshot | null = null;
let cachedById = new Map<string, CricketPlayerRankingRecord>();
let cachedDbGeneratedAt: string | null = null;
let refreshTimer: NodeJS.Timeout | null = null;

function mergeCricsheetFormatStats(
  baselineInputs: CricketPlayerStatsInput[]
): { inputs: CricketPlayerStatsInput[]; dataSource: CricketRankingDataSource; dbGeneratedAt: string | null; matchedCount: number } {
  const db = getAllCricketLocalDbRecords();
  if (!db.available || db.players.length === 0) {
    return { inputs: baselineInputs, dataSource: 'baseline-profile', dbGeneratedAt: null, matchedCount: 0 };
  }

  // Index DB records that actually contain formatStats by (name, league, team) and (name, league)
  const exactMap = new Map<string, CricketPlayerStatsInput['formatStats']>();
  const leagueMap = new Map<string, CricketPlayerStatsInput['formatStats']>();
  let anyFormatRows = 0;

  for (const row of db.players) {
    if (!row.formatStats || Object.keys(row.formatStats).length === 0) continue;
    anyFormatRows += 1;
    const normName = row.name.trim().toLowerCase();
    const normTeam = row.team.trim().toLowerCase();
    exactMap.set(`${row.league}|${normName}|${normTeam}`, row.formatStats);
    if (!leagueMap.has(`${row.league}|${normName}`)) {
      leagueMap.set(`${row.league}|${normName}`, row.formatStats);
    }
  }

  if (anyFormatRows === 0) {
    return { inputs: baselineInputs, dataSource: 'baseline-profile', dbGeneratedAt: db.generatedAt, matchedCount: 0 };
  }

  let matchedCount = 0;
  const merged = baselineInputs.map((input) => {
    if (input.retired) return input;
    const normName = input.name.trim().toLowerCase();
    const normTeam = (input.iplTeam ?? input.country).trim().toLowerCase();
    const liveFmt =
      exactMap.get(`${input.league}|${normName}|${normTeam}`) ??
      leagueMap.get(`${input.league}|${normName}`);

    if (!liveFmt || Object.keys(liveFmt).length === 0) {
      return input;
    }
    matchedCount += 1;
    return {
      ...input,
      dataSource: 'cricsheet-format-db' as const,
      formatStats: {
        ...input.formatStats,
        ...liveFmt,
      },
    };
  });

  const dataSource: CricketRankingDataSource = matchedCount >= 30 ? 'cricsheet-format-db' : 'baseline-profile';
  return { inputs: merged, dataSource, dbGeneratedAt: db.generatedAt, matchedCount };
}

function persistSnapshot(snapshot: CricketRankingsSnapshot): void {
  try {
    const dir = path.dirname(RANKINGS_JSON_PATH);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(RANKINGS_JSON_PATH, JSON.stringify(snapshot, null, 2), 'utf8');
  } catch {
    // Non-fatal in read-only or ephemeral environments
  }
}

function indexSnapshot(snapshot: CricketRankingsSnapshot): void {
  cachedSnapshot = snapshot;
  cachedById = new Map(snapshot.players.map((p) => [p.id.toLowerCase(), p]));
  // Apply computed rarities & points to server-side match cards (Legends remain frozen)
  applyComputedCricketRankings(
    snapshot.players.map((p) => ({
      id: p.id,
      overallRating: p.overallRating,
      rarity: p.rarity,
      points: p.points,
    }))
  );
}

function buildDistributionForRecords(records: readonly CricketPlayerRankingRecord[]): CricketRarityDistribution {
  const counts: Record<CricketTier, number> = { BRONZE: 0, SILVER: 0, GOLD: 0, ELITE: 0, LEGEND: 0 };
  const byRole: Record<CricketRole, Record<CricketTier, number>> = {
    WK: { BRONZE: 0, SILVER: 0, GOLD: 0, ELITE: 0, LEGEND: 0 },
    BAT: { BRONZE: 0, SILVER: 0, GOLD: 0, ELITE: 0, LEGEND: 0 },
    ALL: { BRONZE: 0, SILVER: 0, GOLD: 0, ELITE: 0, LEGEND: 0 },
    BOWL: { BRONZE: 0, SILVER: 0, GOLD: 0, ELITE: 0, LEGEND: 0 },
  };
  for (const r of records) {
    counts[r.rarity] += 1;
    byRole[r.role][r.rarity] += 1;
  }
  const activeTotal = counts.BRONZE + counts.SILVER + counts.GOLD + counts.ELITE || 1;
  const pct = (n: number) => Math.round((n / activeTotal) * 10000) / 100;
  return {
    counts,
    activePercentages: {
      BRONZE: pct(counts.BRONZE),
      SILVER: pct(counts.SILVER),
      GOLD: pct(counts.GOLD),
      ELITE: pct(counts.ELITE),
    },
    byRole,
  };
}

function buildReadinessForDistribution(
  league: CricketLeagueId,
  dist: CricketRarityDistribution
): CricketModeReadiness {
  const warnings: string[] = [];
  const eliteRoleMinimumsMet =
    dist.byRole.WK.ELITE >= 1 &&
    dist.byRole.BAT.ELITE >= 2 &&
    dist.byRole.ALL.ELITE >= 2 &&
    dist.byRole.BOWL.ELITE >= 2;
  if (!eliteRoleMinimumsMet) {
    warnings.push(`${league} Elite role counts are low for role-based power cards.`);
  }
  const goldPoolSufficient = dist.counts.GOLD >= 25;
  const silverPoolSufficient = dist.counts.SILVER >= 25;
  const bronzePoolSufficient = dist.counts.BRONZE >= 15;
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
 * Deduplicates International & IPL records into ONE canonical ranking entry per
 * unique player and applies the curated ratings/tier overrides verbatim.
 */
function applyUnifiedCuratedRankings(baseSnapshot: CricketRankingsSnapshot): CricketRankingsSnapshot {
  const byCanonicalId = new Map<string, CricketPlayerRankingRecord>();

  for (const rec of baseSnapshot.players) {
    const canonicalId = getCanonicalCricketPlayerId(rec.name);
    const custom = getCricketCustomRating(rec.name);
    const existing = byCanonicalId.get(canonicalId);

    if (!existing) {
      byCanonicalId.set(canonicalId, {
        ...rec,
        id: canonicalId,
        league: rec.league,
        leagues: [rec.league],
        dataSource: custom ? 'custom-curated' : rec.dataSource,
        overallRating: custom ? custom.rating : rec.overallRating,
        rarity: custom ? custom.tier : rec.rarity,
        points: custom ? custom.points : rec.points,
      });
    } else {
      const nextLeagues = new Set<CricketLeagueId>([...(existing.leagues ?? [existing.league]), rec.league]);
      byCanonicalId.set(canonicalId, {
        ...existing,
        // Prefer INTERNATIONAL as primary display league if player plays both, while keeping iplTeam
        league: nextLeagues.has('INTERNATIONAL') ? 'INTERNATIONAL' : existing.league,
        leagues: Array.from(nextLeagues),
        iplTeam: existing.iplTeam ?? rec.iplTeam,
        formatRatings: { ...existing.formatRatings, ...rec.formatRatings },
        rawStats: { ...existing.rawStats, ...rec.rawStats },
        legendEvaluation: existing.legendEvaluation ?? rec.legendEvaluation,
      });
    }
  }

  const unifiedPlayers = Array.from(byCanonicalId.values()).sort(
    (a, b) => b.overallRating - a.overallRating || a.name.localeCompare(b.name)
  );
  const intlRecords = unifiedPlayers.filter((p) => p.leagues?.includes('INTERNATIONAL'));
  const iplRecords = unifiedPlayers.filter((p) => p.leagues?.includes('IPL'));
  const intlDist = buildDistributionForRecords(intlRecords);
  const iplDist = buildDistributionForRecords(iplRecords);
  const legendPlayers = unifiedPlayers.filter((p) => p.rarity === 'LEGEND').length;

  return {
    report: {
      ...baseSnapshot.report,
      dataSource: 'custom-curated',
      totalPlayers: unifiedPlayers.length,
      activePlayers: unifiedPlayers.length - legendPlayers,
      legendPlayers,
      distributions: {
        INTERNATIONAL: intlDist,
        IPL: iplDist,
      },
      modeReadiness: {
        INTERNATIONAL: buildReadinessForDistribution('INTERNATIONAL', intlDist),
        IPL: buildReadinessForDistribution('IPL', iplDist),
      },
    },
    players: unifiedPlayers,
  };
}

/**
 * Recalculates all SquadBreak Cricket player rankings, persists `.data/cricket_rankings.json`,
 * and updates server-side match card rarities & points with one unified record per player.
 */
export function recalculateCricketRankings(opts: { persist?: boolean } = {}): {
  snapshot: CricketRankingsSnapshot;
  matchedCricsheetPlayers: number;
} {
  const baselineInputs = buildBaselineCricketStatsInputs();
  const { inputs, dataSource, dbGeneratedAt, matchedCount } = mergeCricsheetFormatStats(baselineInputs);
  const rawSnapshot = computeCricketRankings(inputs, dataSource, new Date().toISOString());
  const snapshot = applyUnifiedCuratedRankings(rawSnapshot);
  cachedDbGeneratedAt = dbGeneratedAt;
  indexSnapshot(snapshot);
  if (opts.persist !== false) {
    persistSnapshot(snapshot);
  }
  return { snapshot, matchedCricsheetPlayers: matchedCount };
}

function ensureSnapshot(): CricketRankingsSnapshot {
  const db = getAllCricketLocalDbRecords();
  if (cachedSnapshot && (!db.available || db.generatedAt === cachedDbGeneratedAt)) {
    return cachedSnapshot;
  }
  return recalculateCricketRankings({ persist: true }).snapshot;
}

/**
 * Initializes cricket rankings on server boot and schedules periodic refreshes.
 */
export function startCricketRankingScheduler(): CricketCalibrationReport {
  const { snapshot } = recalculateCricketRankings({ persist: true });
  const envMs = Number(process.env.CRICKET_RANKING_REFRESH_MS);
  const intervalMs =
    Number.isFinite(envMs) && envMs >= 60_000 ? envMs : DEFAULT_REFRESH_INTERVAL_MS;

  if (!refreshTimer) {
    refreshTimer = setInterval(() => {
      try {
        recalculateCricketRankings({ persist: true });
      } catch {
        // Keep previous valid snapshot intact on transient failure
      }
    }, intervalMs);
    // Do not prevent Node process shutdown
    refreshTimer.unref?.();
  }
  return snapshot.report;
}

export function getCricketRankingsSummary(): CricketCalibrationReport & {
  catalogCount: number;
  rankingFileExists: boolean;
  nextRefreshPolicyMs: number;
} {
  const snapshot = ensureSnapshot();
  const envMs = Number(process.env.CRICKET_RANKING_REFRESH_MS);
  return {
    ...snapshot.report,
    catalogCount: CRICKET_CATALOG_PLAYERS.length,
    rankingFileExists: fs.existsSync(RANKINGS_JSON_PATH),
    nextRefreshPolicyMs:
      Number.isFinite(envMs) && envMs >= 60_000 ? envMs : DEFAULT_REFRESH_INTERVAL_MS,
  };
}

export function listCricketRankings(filters: {
  league?: CricketLeagueId | 'ALL';
  role?: CricketRole | 'ALL';
  format?: CricketFormat | 'ALL';
  rarity?: CricketTier | 'ALL';
  search?: string;
  offset?: number;
  limit?: number;
}): {
  generatedAt: string;
  dataSource: CricketRankingDataSource;
  total: number;
  offset: number;
  limit: number;
  players: CricketPlayerRankingRecord[];
} {
  const snapshot = ensureSnapshot();
  const needle = (filters.search ?? '').trim().toLowerCase();
  const offset = Math.max(0, Math.min(10_000, Math.floor(filters.offset ?? 0)));
  const limit = Math.max(1, Math.min(100, Math.floor(filters.limit ?? 25)));

  const filtered = snapshot.players
    .filter((p) => {
      if (filters.league && filters.league !== 'ALL') {
        const belongs = p.leagues ? p.leagues.includes(filters.league) : p.league === filters.league;
        if (!belongs) return false;
      }
      if (filters.role && filters.role !== 'ALL' && p.role !== filters.role) return false;
      if (filters.rarity && filters.rarity !== 'ALL' && p.rarity !== filters.rarity) return false;
      if (filters.format && filters.format !== 'ALL') {
        if (p.rarity === 'LEGEND' || !p.formatRatings[filters.format]) return false;
      }
      if (needle) {
        return (
          p.name.toLowerCase().includes(needle) ||
          p.country.toLowerCase().includes(needle) ||
          (p.iplTeam ? p.iplTeam.toLowerCase().includes(needle) : false)
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (filters.format && filters.format !== 'ALL') {
        return (
          (b.formatRatings[filters.format]?.overallRating ?? 0) -
            (a.formatRatings[filters.format]?.overallRating ?? 0) ||
          a.name.localeCompare(b.name)
        );
      }
      return b.overallRating - a.overallRating || a.name.localeCompare(b.name);
    });

  return {
    generatedAt: snapshot.report.generatedAt,
    dataSource: snapshot.report.dataSource,
    total: filtered.length,
    offset,
    limit,
    players: filtered.slice(offset, offset + limit),
  };
}

export function getCricketPlayerRanking(idOrName: string): CricketPlayerRankingRecord | null {
  const snapshot = ensureSnapshot();
  const clean = idOrName.trim().toLowerCase();
  if (!clean) return null;
  const normalizedLegacy = clean.replace(/^cric-(?:intl|ipl)-/, 'cric-');
  const exact = cachedById.get(clean) ?? cachedById.get(normalizedLegacy);
  if (exact) return exact;
  return snapshot.players.find((p) => p.name.trim().toLowerCase() === clean) ?? null;
}
