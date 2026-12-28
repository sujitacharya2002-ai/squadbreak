import {
  CRICKET_CATALOG_PLAYERS,
  isAsianCricketCountry,
  type CricketApiPlayerSummary,
  type CricketLeagueId,
  type CricketSeriesSummary,
} from '../data/cricketConfig.ts';
import {
  getCricketLocalDbStats,
  searchCricketLocalDb,
} from './cricketPlayerDb.ts';

const CRICAPI_BASE_URL = 'https://api.cricapi.com/v1';
const FETCH_TIMEOUT_MS = 6_000;
const LIST_CACHE_TTL_MS = 5 * 60 * 1000;
const SEARCH_CACHE_TTL_MS = 2 * 60 * 1000;
const MAX_CACHE_ENTRIES = 120;

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

const playerCache = new Map<string, CacheEntry<CricketPlayersResult>>();
const seriesCache = new Map<string, CacheEntry<CricketSeriesResult>>();

export interface CricketApiStatus {
  configured: boolean;
  leagues: readonly CricketLeagueId[];
  mode: 'live' | 'database' | 'catalog';
  databaseRows: number;
  databaseUpdatedAt: string | null;
}

export interface CricketPlayersResult {
  source: 'live' | 'database' | 'catalog';
  league: CricketLeagueId | 'ALL';
  query: string;
  offset: number;
  total?: number;
  players: CricketApiPlayerSummary[];
  fallbackReason?: string;
}

export interface CricketSeriesResult {
  source: 'live' | 'catalog';
  league: CricketLeagueId | 'ALL';
  series: CricketSeriesSummary[];
  fallbackReason?: string;
}

const CATALOG_SERIES: readonly CricketSeriesSummary[] = [
  {
    id: 'cat-ipl-2026',
    name: 'Indian Premier League (IPL)',
    league: 'IPL',
    squads: 10,
    t20: 74,
    matches: 74,
  },
  {
    id: 'cat-intl-icc',
    name: 'ICC International Bilateral & Major Tournaments',
    league: 'INTERNATIONAL',
    odi: 0,
    t20: 0,
    test: 0,
  },
];

function getApiKey(): string {
  return (process.env.CRICKET_API_KEY || '').trim();
}

function setBoundedCache<T>(cache: Map<string, CacheEntry<T>>, key: string, value: T, ttlMs: number) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function sanitizeSearch(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 60);
}

function sanitizeOffset(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(10_000, Math.floor(num));
}

export function normalizeCricketLeague(raw: unknown): CricketLeagueId | 'ALL' {
  const upper = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (upper === 'INTERNATIONAL') return 'INTERNATIONAL';
  if (upper === 'IPL') return 'IPL';
  return 'ALL';
}

function filterCatalogPlayers(league: CricketLeagueId | 'ALL', query: string): CricketApiPlayerSummary[] {
  const needle = query.toLowerCase();
  return CRICKET_CATALOG_PLAYERS.filter((p) => {
    if (league !== 'ALL' && p.league !== league) return false;
    if (!needle) return true;
    return (
      p.name.toLowerCase().includes(needle) ||
      p.country.toLowerCase().includes(needle) ||
      (p.iplTeam ? p.iplTeam.toLowerCase().includes(needle) : false)
    );
  }).map((p) => ({
    id: p.id,
    name: p.name,
    country: p.country,
    isAsian: p.isAsian,
    source: 'catalog' as const,
    leagueHint: p.league,
    iplTeam: p.iplTeam,
    role: p.role,
    tier: p.tier,
  }));
}

function isIplSeriesName(name: string): boolean {
  const lower = name.toLowerCase();
  return lower.includes('indian premier league') || /\bipl\b/.test(lower);
}

function isInternationalSeriesName(name: string, row: Record<string, unknown>): boolean {
  const lower = name.toLowerCase();
  if (isIplSeriesName(lower)) return false;
  if (
    lower.includes('women') ||
    lower.includes('u19') ||
    lower.includes('tour of') ||
    lower.includes('icc') ||
    lower.includes('world cup') ||
    lower.includes('champions trophy') ||
    lower.includes('asia cup') ||
    lower.includes('tri-series') ||
    lower.includes('ashes')
  ) {
    return true;
  }
  const odi = Number(row.odi) || 0;
  const test = Number(row.test) || 0;
  return odi > 0 || test > 0;
}

async function fetchCricApiEndpoint(
  endpointPath: '/players' | '/series',
  params: Record<string, string>
): Promise<{ ok: true; data: unknown[] } | { ok: false; reason: string }> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return { ok: false, reason: 'CRICKET_API_KEY is not configured on the server.' };
  }

  const url = new URL(`${CRICAPI_BASE_URL}${endpointPath}`);
  url.searchParams.set('apikey', apiKey);
  for (const [k, v] of Object.entries(params)) {
    if (v) url.searchParams.set(k, v);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, reason: `Cricket API responded with status ${res.status}.` };
    }
    const payload = (await res.json()) as { status?: string; reason?: string; data?: unknown };
    // Never return raw payload because api.cricapi.com echoes `apikey` in its JSON body.
    if (payload.status && payload.status !== 'success') {
      return { ok: false, reason: typeof payload.reason === 'string' ? payload.reason : 'Cricket API limit or error.' };
    }
    if (!Array.isArray(payload.data)) {
      return { ok: false, reason: 'Cricket API returned an unexpected payload shape.' };
    }
    return { ok: true, data: payload.data };
  } catch (err) {
    const message = err instanceof Error && err.name === 'AbortError' ? 'Cricket API request timed out.' : 'Cricket API is currently unreachable.';
    return { ok: false, reason: message };
  } finally {
    clearTimeout(timeout);
  }
}

export function getCricketApiStatus(): CricketApiStatus {
  const configured = Boolean(getApiKey());
  const dbStats = getCricketLocalDbStats();
  return {
    configured,
    leagues: ['INTERNATIONAL', 'IPL'],
    mode: configured ? 'live' : dbStats.available ? 'database' : 'catalog',
    databaseRows: dbStats.totalRows,
    databaseUpdatedAt: dbStats.generatedAt,
  };
}

function getLocalFallbackPlayers(
  league: CricketLeagueId | 'ALL',
  query: string,
  offset: number,
  fallbackReason?: string
): CricketPlayersResult {
  const dbStats = getCricketLocalDbStats();
  if (dbStats.available) {
    const dbResult = searchCricketLocalDb({ league, query, offset, limit: 25 });
    const players: CricketApiPlayerSummary[] = dbResult.players.map((p) => ({
      id: p.cricsheetId ? `${p.cricsheetId}-${p.team.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : `${p.name}-${p.team}`,
      name: p.name,
      country: p.league === 'INTERNATIONAL' ? p.team : 'IPL',
      isAsian: p.isAsian,
      source: 'catalog',
      leagueHint: p.league,
      iplTeam: p.league === 'IPL' ? p.team : undefined,
    }));
    return {
      source: 'database',
      league,
      query,
      offset,
      total: dbResult.total,
      players,
      ...(fallbackReason ? { fallbackReason } : {}),
    };
  }
  return {
    source: 'catalog',
    league,
    query,
    offset,
    players: filterCatalogPlayers(league, query),
    ...(fallbackReason ? { fallbackReason } : {}),
  };
}

export async function getCricketPlayers(rawParams: {
  search?: unknown;
  offset?: unknown;
  league?: unknown;
}): Promise<CricketPlayersResult> {
  const query = sanitizeSearch(rawParams.search);
  const offset = sanitizeOffset(rawParams.offset);
  const league = normalizeCricketLeague(rawParams.league);

  const cacheKey = `${league}|${offset}|${query.toLowerCase()}`;
  const cached = playerCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  // When no live CricAPI key is configured, serve directly from the synced Cricsheet/HF database
  if (!getApiKey()) {
    return getLocalFallbackPlayers(league, query, offset);
  }

  const upstreamParams: Record<string, string> = { offset: String(offset) };
  if (query) upstreamParams.search = query;

  const upstream = await fetchCricApiEndpoint('/players', upstreamParams);
  if (!upstream.ok) {
    return getLocalFallbackPlayers(league, query, offset, upstream.reason);
  }

  const normalized: CricketApiPlayerSummary[] = [];
  for (const item of upstream.data) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const id = typeof row.id === 'string' ? row.id.trim() : '';
    const name = typeof row.name === 'string' ? row.name.trim() : '';
    const country = typeof row.country === 'string' ? row.country.trim() : '';
    if (!id || !name) continue;
    normalized.push({
      id,
      name,
      country: country || 'International',
      isAsian: isAsianCricketCountry(country),
      source: 'live',
      leagueHint: league === 'IPL' ? 'IPL' : 'INTERNATIONAL',
    });
    if (normalized.length >= 25) break;
  }

  const result: CricketPlayersResult = {
    source: 'live',
    league,
    query,
    offset,
    players: normalized,
  };
  setBoundedCache(playerCache, cacheKey, result, query ? SEARCH_CACHE_TTL_MS : LIST_CACHE_TTL_MS);
  return result;
}

export async function getCricketSeries(rawParams: {
  league?: unknown;
}): Promise<CricketSeriesResult> {
  const league = normalizeCricketLeague(rawParams.league);
  const cacheKey = `series|${league}`;
  const cached = seriesCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  if (!getApiKey()) {
    return {
      source: 'catalog',
      league,
      series: CATALOG_SERIES.filter((s) => league === 'ALL' || s.league === league),
    };
  }

  const upstream = await fetchCricApiEndpoint('/series', {
    offset: '0',
    ...(league === 'IPL' ? { search: 'IPL' } : {}),
  });
  if (!upstream.ok) {
    return {
      source: 'catalog',
      league,
      series: CATALOG_SERIES.filter((s) => league === 'ALL' || s.league === league),
      fallbackReason: upstream.reason,
    };
  }

  const series: CricketSeriesSummary[] = [];
  for (const item of upstream.data) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const id = typeof row.id === 'string' ? row.id.trim() : '';
    const name = typeof row.name === 'string' ? row.name.trim() : '';
    if (!id || !name) continue;

    // Enforce strictly two Cricket leagues: IPL and International.
    const classified: CricketLeagueId | null = isIplSeriesName(name)
      ? 'IPL'
      : isInternationalSeriesName(name, row)
      ? 'INTERNATIONAL'
      : null;

    if (!classified) continue;
    if (league !== 'ALL' && classified !== league) continue;

    series.push({
      id,
      name,
      league: classified,
      startDate: typeof row.startDate === 'string' ? row.startDate : undefined,
      endDate: typeof row.endDate === 'string' ? row.endDate : undefined,
      matches: typeof row.matches === 'number' ? row.matches : undefined,
      squads: typeof row.squads === 'number' ? row.squads : undefined,
      odi: typeof row.odi === 'number' ? row.odi : undefined,
      t20: typeof row.t20 === 'number' ? row.t20 : undefined,
      test: typeof row.test === 'number' ? row.test : undefined,
    });
    if (series.length >= 20) break;
  }

  const result: CricketSeriesResult = {
    source: 'live',
    league,
    series: series.length > 0 ? series : CATALOG_SERIES.filter((s) => league === 'ALL' || s.league === league),
  };
  setBoundedCache(seriesCache, cacheKey, result, LIST_CACHE_TTL_MS);
  return result;
}
