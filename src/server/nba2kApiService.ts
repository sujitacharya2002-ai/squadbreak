import fs from 'node:fs';
import path from 'node:path';
import { NBA10_FRANCHISE_BY_NAME } from '../data/nba10Config.ts';
import { getNba10DatabaseMeta, setNba10LiveActivePlayers } from '../data/nba10Database.ts';

const NBA_2K_API_BASE = 'https://api.nba2kapi.com/api/players';
const CACHE_FILE_PATH = path.resolve(process.cwd(), '.data', 'nba2k_live_players.json');
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const MANUAL_SYNC_COOLDOWN_MS = 30_000;
const FETCH_TIMEOUT_MS = 10_000;
const MAX_PAGES = 12;

export interface Nba2kRawPlayer {
  _id?: string;
  id?: string;
  name: string;
  overall: number;
  positions: string[];
  team: string;
  teamType?: string;
  gameVersion?: string;
  college?: string;
  height?: string;
  weight?: string;
  wingspan?: string;
  archetype?: string;
  slug?: string;
  playerImage?: string;
  teamImg?: string;
  lastUpdated?: string;
  attributes?: Record<string, unknown>;
  badges?: Record<string, unknown>;
}

interface Nba2kCacheFile {
  source: 'live-api';
  gameVersion: string | null;
  syncedAt: string;
  totalFetched: number;
  activeCount: number;
  players: Nba2kRawPlayer[];
}

let envLocalLoaded = false;
function readEnvKeyFromLocalFile(keyName: string): string {
  if (envLocalLoaded) return '';
  envLocalLoaded = true;
  try {
    const envPath = path.resolve(process.cwd(), '.env.local');
    if (!fs.existsSync(envPath)) return '';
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
      if (k === keyName && v) return v;
    }
  } catch {
    // Ignore unreadable .env.local
  }
  return '';
}

function getApiKey(): string {
  const fromEnv = (process.env.NBA_2K_API_KEY || '').trim();
  if (fromEnv) return fromEnv;
  readEnvKeyFromLocalFile('NBA_2K_API_KEY');
  return (process.env.NBA_2K_API_KEY || '').trim();
}

let cachedPlayers: Nba2kRawPlayer[] = [];
let cachedGameVersion: string | null = null;
let cachedSyncedAt: string | null = null;
let cachedSource: 'live-api' | 'cache' | 'preloaded' = 'preloaded';
let lastSyncAttemptMs = 0;
let inFlightSync: Promise<Nba2kSyncResult> | null = null;

export interface Nba2kSyncResult {
  ok: boolean;
  source: 'live-api' | 'cache' | 'preloaded';
  activeCount: number;
  teamCount: number;
  gameVersion: string | null;
  syncedAt: string | null;
  error?: string;
}

function sanitizeForNba10(raw: Nba2kRawPlayer) {
  // Intentionally omit playerImage and teamImg so NBA 10-slot cards stay strictly faceless.
  return {
    id: raw._id || raw.id || '',
    name: raw.name,
    overall: raw.overall,
    positions: Array.isArray(raw.positions) ? raw.positions : [],
    team: raw.team,
    nationalityHint: raw.college || '',
  };
}

function countValidTeams(players: readonly Nba2kRawPlayer[]): number {
  const teams = new Set<string>();
  for (const p of players) {
    if (p.team && NBA10_FRANCHISE_BY_NAME[p.team.trim().toLowerCase()]) {
      teams.add(p.team.trim().toLowerCase());
    }
  }
  return teams.size;
}

function applyPlayersToNba10(
  players: readonly Nba2kRawPlayer[],
  source: 'live-api' | 'cache',
  syncedAt: string,
  gameVersion: string | null
) {
  const validCurr = players.filter(
    (p) =>
      p &&
      typeof p.name === 'string' &&
      typeof p.team === 'string' &&
      typeof p.overall === 'number' &&
      (!p.teamType || p.teamType === 'curr') &&
      Boolean(NBA10_FRANCHISE_BY_NAME[p.team.trim().toLowerCase()])
  );
  if (validCurr.length >= 100 && countValidTeams(validCurr) >= 30) {
    setNba10LiveActivePlayers(validCurr.map(sanitizeForNba10), {
      source,
      syncedAt,
      gameVersion,
    });
  }
}

function loadCacheFromDisk() {
  try {
    if (!fs.existsSync(CACHE_FILE_PATH)) return;
    const raw = fs.readFileSync(CACHE_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Nba2kCacheFile;
    if (!parsed || !Array.isArray(parsed.players) || parsed.players.length === 0) return;
    cachedPlayers = parsed.players;
    cachedGameVersion = parsed.gameVersion ?? null;
    cachedSyncedAt = parsed.syncedAt ?? null;
    cachedSource = 'cache';
    applyPlayersToNba10(parsed.players, 'cache', parsed.syncedAt, cachedGameVersion);
  } catch {
    // Ignore corrupted cache file; will resync from API
  }
}

// Load persisted disk cache synchronously on module import so matches immediately benefit.
loadCacheFromDisk();

async function fetchJsonWithTimeout(url: string, apiKey: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: {
        'X-API-Key': apiKey,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Upstream NBA 2K API returned HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function performLiveSync(): Promise<Nba2kSyncResult> {
  const apiKey = getApiKey();
  if (!apiKey) {
    const meta = getNba10DatabaseMeta();
    return {
      ok: false,
      source: cachedSource,
      activeCount: meta.activeCount,
      teamCount: meta.teamCount,
      gameVersion: cachedGameVersion,
      syncedAt: cachedSyncedAt,
      error: 'NBA_2K_API_KEY is not configured on the server.',
    };
  }

  const collected: Nba2kRawPlayer[] = [];
  let cursor: string | null = null;
  let gameVersion: string | null = null;

  for (let page = 0; page < MAX_PAGES; page++) {
    const u = new URL(NBA_2K_API_BASE);
    u.searchParams.set('limit', '100');
    if (cursor) u.searchParams.set('cursor', cursor);

    const json = (await fetchJsonWithTimeout(u.toString(), apiKey)) as {
      success?: boolean;
      data?: Nba2kRawPlayer[];
      meta?: { pagination?: { hasMore?: boolean; nextCursor?: string } };
    };

    if (!json?.success || !Array.isArray(json.data) || json.data.length === 0) {
      break;
    }

    for (const item of json.data) {
      if (!item || typeof item.name !== 'string' || typeof item.team !== 'string') continue;
      if (item.teamType && item.teamType !== 'curr') continue;
      if (!gameVersion && typeof item.gameVersion === 'string') {
        gameVersion = item.gameVersion;
      }
      collected.push(item);
    }

    const pg = json.meta?.pagination;
    if (!pg?.hasMore || !pg?.nextCursor) break;
    cursor = String(pg.nextCursor);
  }

  const validCurr = collected.filter((p) =>
    Boolean(NBA10_FRANCHISE_BY_NAME[p.team.trim().toLowerCase()])
  );

  if (validCurr.length < 100 || countValidTeams(validCurr) < 30) {
    throw new Error(`Incomplete NBA roster returned (${validCurr.length} players, ${countValidTeams(validCurr)} teams).`);
  }

  const syncedAt = new Date().toISOString();
  cachedPlayers = validCurr;
  cachedGameVersion = gameVersion;
  cachedSyncedAt = syncedAt;
  cachedSource = 'live-api';

  applyPlayersToNba10(validCurr, 'live-api', syncedAt, gameVersion);

  try {
    const dir = path.dirname(CACHE_FILE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const payload: Nba2kCacheFile = {
      source: 'live-api',
      gameVersion,
      syncedAt,
      totalFetched: collected.length,
      activeCount: validCurr.length,
      players: validCurr,
    };
    fs.writeFileSync(CACHE_FILE_PATH, JSON.stringify(payload), 'utf8');
  } catch {
    // Non-fatal disk cache failure; in-memory pool is still updated
  }

  const meta = getNba10DatabaseMeta();
  return {
    ok: true,
    source: 'live-api',
    activeCount: meta.activeCount,
    teamCount: meta.teamCount,
    gameVersion,
    syncedAt,
  };
}

export async function syncNba2kPlayers(opts: { force?: boolean } = {}): Promise<Nba2kSyncResult> {
  const now = Date.now();
  const isCacheFresh =
    cachedSyncedAt !== null && now - Date.parse(cachedSyncedAt) < CACHE_TTL_MS && cachedPlayers.length > 0;

  if (!opts.force && isCacheFresh) {
    const meta = getNba10DatabaseMeta();
    return {
      ok: true,
      source: cachedSource,
      activeCount: meta.activeCount,
      teamCount: meta.teamCount,
      gameVersion: cachedGameVersion,
      syncedAt: cachedSyncedAt,
    };
  }

  if (inFlightSync) return inFlightSync;
  if (opts.force && now - lastSyncAttemptMs < MANUAL_SYNC_COOLDOWN_MS && cachedPlayers.length > 0) {
    const meta = getNba10DatabaseMeta();
    return {
      ok: true,
      source: cachedSource,
      activeCount: meta.activeCount,
      teamCount: meta.teamCount,
      gameVersion: cachedGameVersion,
      syncedAt: cachedSyncedAt,
    };
  }

  lastSyncAttemptMs = now;
  inFlightSync = performLiveSync()
    .catch((err) => {
      const meta = getNba10DatabaseMeta();
      return {
        ok: false,
        source: cachedSource,
        activeCount: meta.activeCount,
        teamCount: meta.teamCount,
        gameVersion: cachedGameVersion,
        syncedAt: cachedSyncedAt,
        error: err instanceof Error ? err.message : 'Unable to sync NBA 2K API.',
      };
    })
    .finally(() => {
      inFlightSync = null;
    });

  return inFlightSync;
}

export function getNba2kApiStatus() {
  const meta = getNba10DatabaseMeta();
  return {
    configured: Boolean(getApiKey()),
    source: meta.source,
    activeCount: meta.activeCount,
    legendCount: meta.legendCount,
    teamCount: meta.teamCount,
    gameVersion: cachedGameVersion,
    syncedAt: cachedSyncedAt,
  };
}

export function getNba2kPlayersFiltered(params: { minRating?: number; limit?: number }) {
  const minRating =
    typeof params.minRating === 'number' && Number.isFinite(params.minRating)
      ? Math.max(40, Math.min(99, Math.floor(params.minRating)))
      : 0;
  const limit =
    typeof params.limit === 'number' && Number.isFinite(params.limit)
      ? Math.max(1, Math.min(1000, Math.floor(params.limit)))
      : 700;

  const filtered = cachedPlayers
    .filter((p) => (p.overall ?? 0) >= minRating)
    .slice(0, limit);

  return {
    source: cachedSource,
    gameVersion: cachedGameVersion,
    syncedAt: cachedSyncedAt,
    count: filtered.length,
    data: filtered,
  };
}
