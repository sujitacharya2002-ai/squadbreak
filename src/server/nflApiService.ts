import fs from 'node:fs';
import path from 'node:path';
import { setNfl11LiveActivePlayers } from '../data/nfl11Database.ts';

/**
 * Server-side NFL API integration (Big Balls Sports Data).
 * - Credentials read strictly from server-side process.env.NFL_API_KEY (.env.local fallback).
 * - Never exposes API keys or arbitrary outbound URLs to the browser client.
 * - Caches all 32 NFL teams and rosters on disk (.data/nfl_live_db.json) for 6 hours.
 */

const NFL_API_BASE = 'https://api.bigballsdata.com/v1';
const DEFAULT_ROSTER_SEASON = 2026;
const DEFAULT_STATS_SEASON = 2025;
const CACHE_FILE_PATH = path.resolve(process.cwd(), '.data', 'nfl_live_db.json');
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const STATS_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const MANUAL_SYNC_COOLDOWN_MS = 30_000;
const FETCH_TIMEOUT_MS = 10_000;
const TEAM_BATCH_SIZE = 8;
/** The team list and the rosters don't always spell a team the same way. */
const ROSTER_CODE_FALLBACKS: Record<string, string> = { LAR: 'LA', WAS: 'WSH', WSH: 'WAS' };

const PLAYER_ID_RE = /^[A-Za-z0-9_-]{3,40}$/;
const TEAM_CODE_RE = /^[A-Z]{2,4}$/;

export interface NflTeamRecord {
  id: string;
  name: string;
  short_name: string;
  sport: 'american_football';
  league: 'NFL';
  conference: string | null;
  roster_count: number;
  active_count: number;
}

export interface NflRosterPlayer {
  season: number;
  team: string;
  player_id: string;
  player_name: string;
  position: string;
  depth_chart_position: string | null;
  jersey_number: number | null;
  status: string;
  years_exp: number | null;
}

interface NflCacheFile {
  source: 'live-api';
  season: number;
  syncedAt: string;
  teams: NflTeamRecord[];
  players: NflRosterPlayer[];
}

export interface NflSyncResult {
  ok: boolean;
  source: 'live-api' | 'cache' | 'uninitialized';
  season: number;
  teamCount: number;
  playerCount: number;
  activeCount: number;
  syncedAt: string | null;
  error?: string;
}

let envLocalLoaded = false;
function loadEnvLocalIfPresent() {
  if (envLocalLoaded) return;
  envLocalLoaded = true;
  try {
    const envPath = path.resolve(process.cwd(), '.env.local');
    if (!fs.existsSync(envPath)) return;
    const text = fs.readFileSync(envPath, 'utf8');
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq < 0) continue;
      const k = line.slice(0, eq).trim();
      const v = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
      if (k && v && !process.env[k]) {
        process.env[k] = v;
      }
    }
  } catch {
    // Ignore unreadable .env.local
  }
}

function getApiKey(): string {
  const direct = (process.env.NFL_API_KEY || '').trim();
  if (direct) return direct;
  loadEnvLocalIfPresent();
  return (process.env.NFL_API_KEY || '').trim();
}

let cachedTeams: NflTeamRecord[] = [];
let cachedPlayers: NflRosterPlayer[] = [];
let cachedSeason = DEFAULT_ROSTER_SEASON;
let cachedSyncedAt: string | null = null;
let cachedSource: 'live-api' | 'cache' | 'uninitialized' = 'uninitialized';
let lastSyncAttemptMs = 0;
let inFlightSync: Promise<NflSyncResult> | null = null;

const statsCache = new Map<string, { expiresAt: number; data: unknown[] }>();
const gamesCache = new Map<number, { expiresAt: number; data: unknown[] }>();

function loadCacheFromDisk() {
  try {
    if (!fs.existsSync(CACHE_FILE_PATH)) return;
    const raw = fs.readFileSync(CACHE_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as NflCacheFile;
    if (!parsed || !Array.isArray(parsed.teams) || !Array.isArray(parsed.players)) return;
    cachedTeams = parsed.teams;
    cachedPlayers = parsed.players;
    cachedSeason = typeof parsed.season === 'number' ? parsed.season : DEFAULT_ROSTER_SEASON;
    cachedSyncedAt = typeof parsed.syncedAt === 'string' ? parsed.syncedAt : null;
    cachedSource = parsed.players.length > 0 ? 'cache' : 'uninitialized';
    if (parsed.players.length > 0) {
      setNfl11LiveActivePlayers(parsed.players, {
        source: 'cache',
        season: cachedSeason,
        syncedAt: cachedSyncedAt ?? new Date().toISOString(),
        preferMadden27: true,
      });
    }
  } catch {
    // Ignore corrupted cache file
  }
}

loadCacheFromDisk();

async function fetchNflJson(pathname: string, apiKey: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${NFL_API_BASE}${pathname}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Upstream NFL API returned HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function clampSeason(raw: unknown, fallback: number): number {
  const n = Number(raw);
  if (Number.isFinite(n) && n >= 1999 && n <= 2030) return Math.floor(n);
  return fallback;
}

async function performLiveSync(season = DEFAULT_ROSTER_SEASON): Promise<NflSyncResult> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return {
      ok: false,
      source: cachedSource,
      season: cachedSeason,
      teamCount: cachedTeams.length,
      playerCount: cachedPlayers.length,
      activeCount: cachedPlayers.filter((p) => p.status === 'ACT').length,
      syncedAt: cachedSyncedAt,
      error: 'NFL_API_KEY is not configured on the server.',
    };
  }

  const teamsRes = (await fetchNflJson(
    '/teams?sport=american_football&league=nfl',
    apiKey
  )) as { data?: Array<Record<string, unknown>> };

  const rawTeams = Array.isArray(teamsRes?.data) ? teamsRes.data : [];
  if (rawTeams.length === 0) {
    throw new Error('NFL API returned an empty teams list.');
  }

  const cleanTeams: NflTeamRecord[] = [];
  for (const t of rawTeams) {
    const shortName = typeof t.short_name === 'string' ? t.short_name.trim().toUpperCase() : '';
    const name = typeof t.name === 'string' ? t.name.trim() : '';
    if (!shortName || !name || !TEAM_CODE_RE.test(shortName)) continue;
    cleanTeams.push({
      id: typeof t.id === 'string' ? t.id : shortName,
      name,
      short_name: shortName,
      sport: 'american_football',
      league: 'NFL',
      conference: typeof t.conference === 'string' ? t.conference : null,
      roster_count: 0,
      active_count: 0,
    });
  }

  const allPlayers: NflRosterPlayer[] = [];
  const seenKeys = new Set<string>();

  for (let i = 0; i < cleanTeams.length; i += TEAM_BATCH_SIZE) {
    const batch = cleanTeams.slice(i, i + TEAM_BATCH_SIZE);
    const results = await Promise.all(
      batch.map(async (team) => {
        const res = (await fetchNflJson(
          `/nfl/rosters?team=${encodeURIComponent(team.short_name)}&season=${season}&limit=200`,
          apiKey
        )) as { data?: Array<Record<string, unknown>> };
        let rows = Array.isArray(res?.data) ? res.data : [];
        if (rows.length === 0) {
          const fallbackCode = ROSTER_CODE_FALLBACKS[team.short_name];
          if (fallbackCode) {
            const altRes = (await fetchNflJson(
              `/nfl/rosters?team=${encodeURIComponent(fallbackCode)}&season=${season}&limit=200`,
              apiKey
            )) as { data?: Array<Record<string, unknown>> };
            rows = Array.isArray(altRes?.data) ? altRes.data : [];
          }
        }
        return { team, rows };
      })
    );

    for (const { team, rows } of results) {
      let rosterCount = 0;
      let activeCount = 0;
      for (const r of rows) {
        const playerId = typeof r.player_id === 'string' ? r.player_id.trim() : '';
        const playerName = typeof r.player_name === 'string' ? r.player_name.trim() : '';
        if (!playerId || !playerName) continue;
        const dedupeKey = `${team.short_name}:${playerId}`;
        if (seenKeys.has(dedupeKey)) continue;
        seenKeys.add(dedupeKey);

        const status = typeof r.status === 'string' ? r.status.trim().toUpperCase() : 'UNK';
        rosterCount += 1;
        if (status === 'ACT') activeCount += 1;

        allPlayers.push({
          season: typeof r.season === 'number' ? r.season : season,
          team: team.short_name,
          player_id: playerId,
          player_name: playerName,
          position: typeof r.position === 'string' ? r.position.trim().toUpperCase() : 'UNK',
          depth_chart_position:
            typeof r.depth_chart_position === 'string'
              ? r.depth_chart_position.trim().toUpperCase()
              : null,
          jersey_number: typeof r.jersey_number === 'number' ? r.jersey_number : null,
          status,
          years_exp: typeof r.years_exp === 'number' ? r.years_exp : null,
        });
      }
      team.roster_count = rosterCount;
      team.active_count = activeCount;
    }
  }

  if (allPlayers.length < 500) {
    throw new Error(`Incomplete NFL roster sync (${allPlayers.length} players).`);
  }

  const syncedAt = new Date().toISOString();
  cachedTeams = cleanTeams.sort((a, b) => a.name.localeCompare(b.name));
  cachedPlayers = allPlayers;
  cachedSeason = season;
  cachedSyncedAt = syncedAt;
  cachedSource = 'live-api';
  setNfl11LiveActivePlayers(allPlayers, {
    source: 'live-api',
    season,
    syncedAt,
    preferMadden27: true,
  });

  try {
    const dir = path.dirname(CACHE_FILE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const payload: NflCacheFile = {
      source: 'live-api',
      season,
      syncedAt,
      teams: cachedTeams,
      players: cachedPlayers,
    };
    fs.writeFileSync(CACHE_FILE_PATH, JSON.stringify(payload), 'utf8');
  } catch {
    // Non-fatal disk cache write failure
  }

  return {
    ok: true,
    source: 'live-api',
    season,
    teamCount: cachedTeams.length,
    playerCount: cachedPlayers.length,
    activeCount: cachedPlayers.filter((p) => p.status === 'ACT').length,
    syncedAt,
  };
}

export async function syncNflDatasets(
  opts: { force?: boolean; season?: number } = {}
): Promise<NflSyncResult> {
  const season = clampSeason(opts.season, DEFAULT_ROSTER_SEASON);
  const now = Date.now();
  const isFresh =
    cachedSyncedAt !== null &&
    cachedSeason === season &&
    now - Date.parse(cachedSyncedAt) < CACHE_TTL_MS &&
    cachedPlayers.length > 0;

  if (!opts.force && isFresh) {
    return {
      ok: true,
      source: cachedSource,
      season: cachedSeason,
      teamCount: cachedTeams.length,
      playerCount: cachedPlayers.length,
      activeCount: cachedPlayers.filter((p) => p.status === 'ACT').length,
      syncedAt: cachedSyncedAt,
    };
  }

  if (inFlightSync) return inFlightSync;
  if (opts.force && now - lastSyncAttemptMs < MANUAL_SYNC_COOLDOWN_MS && cachedPlayers.length > 0) {
    return {
      ok: true,
      source: cachedSource,
      season: cachedSeason,
      teamCount: cachedTeams.length,
      playerCount: cachedPlayers.length,
      activeCount: cachedPlayers.filter((p) => p.status === 'ACT').length,
      syncedAt: cachedSyncedAt,
    };
  }

  lastSyncAttemptMs = now;
  inFlightSync = performLiveSync(season)
    .catch((err) => ({
      ok: false,
      source: cachedSource,
      season: cachedSeason,
      teamCount: cachedTeams.length,
      playerCount: cachedPlayers.length,
      activeCount: cachedPlayers.filter((p) => p.status === 'ACT').length,
      syncedAt: cachedSyncedAt,
      error: err instanceof Error ? err.message : 'Unable to sync NFL dataset.',
    }))
    .finally(() => {
      inFlightSync = null;
    });

  return inFlightSync;
}

export function getNflApiStatus() {
  return {
    configured: Boolean(getApiKey()),
    provider: 'Big Balls Sports Data',
    source: cachedSource,
    season: cachedSeason,
    teamCount: cachedTeams.length,
    playerCount: cachedPlayers.length,
    activeCount: cachedPlayers.filter((p) => p.status === 'ACT').length,
    syncedAt: cachedSyncedAt,
  };
}

export function getNflTeams(): NflTeamRecord[] {
  return cachedTeams;
}

export function searchNflPlayers(params: {
  team?: unknown;
  position?: unknown;
  status?: unknown;
  search?: unknown;
  offset?: unknown;
  limit?: unknown;
}) {
  const team = typeof params.team === 'string' ? params.team.trim().toUpperCase().slice(0, 4) : '';
  const position =
    typeof params.position === 'string' ? params.position.trim().toUpperCase().slice(0, 6) : '';
  const status =
    typeof params.status === 'string' ? params.status.trim().toUpperCase().slice(0, 6) : '';
  const search = typeof params.search === 'string' ? params.search.trim().toLowerCase().slice(0, 60) : '';
  const rawOffset = Number(params.offset);
  const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.min(50_000, Math.floor(rawOffset)) : 0;
  const rawLimit = Number(params.limit);
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(200, Math.floor(rawLimit)) : 50;

  const filtered = cachedPlayers.filter((p) => {
    if (team && p.team !== team) return false;
    if (position && p.position !== position && p.depth_chart_position !== position) return false;
    if (status && status !== 'ALL' && p.status !== status) return false;
    if (search && !p.player_name.toLowerCase().includes(search)) return false;
    return true;
  });

  return {
    source: cachedSource,
    season: cachedSeason,
    syncedAt: cachedSyncedAt,
    total: filtered.length,
    offset,
    limit,
    data: filtered.slice(offset, offset + limit),
  };
}

export async function getNflPlayerStats(playerId: string, rawSeason?: unknown) {
  const cleanId = playerId.trim();
  if (!PLAYER_ID_RE.test(cleanId)) {
    throw new Error('INVALID_PLAYER_ID');
  }
  const season = clampSeason(rawSeason, DEFAULT_STATS_SEASON);
  const cacheKey = `${cleanId}:${season}`;
  const hit = statsCache.get(cacheKey);
  if (hit && hit.expiresAt > Date.now()) {
    return { player_id: cleanId, season, source: 'cache' as const, data: hit.data };
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('NOT_CONFIGURED');
  }

  const json = (await fetchNflJson(
    `/nfl/players/${encodeURIComponent(cleanId)}/stats?season=${season}`,
    apiKey
  )) as { data?: unknown[] };
  const data = Array.isArray(json?.data) ? json.data : [];

  if (statsCache.size > 200) {
    const oldestKey = statsCache.keys().next().value;
    if (oldestKey) statsCache.delete(oldestKey);
  }
  statsCache.set(cacheKey, { expiresAt: Date.now() + STATS_CACHE_TTL_MS, data });

  return { player_id: cleanId, season, source: 'live-api' as const, data };
}

export async function getNflGames(rawSeason?: unknown) {
  const season = clampSeason(rawSeason, DEFAULT_ROSTER_SEASON);
  const hit = gamesCache.get(season);
  if (hit && hit.expiresAt > Date.now()) {
    return { season, source: 'cache' as const, count: hit.data.length, data: hit.data };
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('NOT_CONFIGURED');
  }

  const json = (await fetchNflJson(`/nfl/games?season=${season}`, apiKey)) as {
    data?: unknown[];
  };
  const data = Array.isArray(json?.data) ? json.data : [];
  gamesCache.set(season, { expiresAt: Date.now() + STATS_CACHE_TTL_MS, data });

  return { season, source: 'live-api' as const, count: data.length, data };
}
