import fs from 'node:fs';
import path from 'node:path';
import type { CricketLeagueId } from '../data/cricketConfig.ts';
import type { CricketFormat, CricketFormatStats } from '../types/cricketRanking.ts';

/**
 * Server-only reader for the locally synced Cricsheet + Hugging Face
 * ball-by-ball player stats database (`.data/cricket_players_db.json`).
 * Automatically reloads if the file mtime changes after a sync script run.
 */

export interface CricketDbPlayerRecord {
  cricsheetId: string | null;
  keyCricinfo: string | null;
  name: string;
  team: string;
  gender: 'male' | 'female' | string;
  teamType: 'international' | 'club' | string;
  league: CricketLeagueId;
  isAsian: boolean;
  matches: number;
  runs: number;
  ballsFaced: number;
  battingAvg: number;
  strikeRate: number;
  fours: number;
  sixes: number;
  wickets: number;
  legalBallsBowled: number;
  runsConceded: number;
  economy: number;
  formatStats?: Partial<Record<CricketFormat, CricketFormatStats>>;
}

interface CricketDbPayload {
  source: string;
  generatedAt: string;
  rowCount: number;
  players: CricketDbPlayerRecord[];
}

export interface CricketDbStats {
  available: boolean;
  source: string | null;
  generatedAt: string | null;
  totalRows: number;
  uniquePlayers: number;
  internationalRows: number;
  iplRows: number;
  nationsCount: number;
  iplTeamsCount: number;
  nations: string[];
  iplTeams: string[];
  matchedCricsheetIds: number;
}

const DB_JSON_PATH = path.resolve(process.cwd(), '.data', 'cricket_players_db.json');

let cachedMtimeMs = -1;
let cachedDb: CricketDbPayload | null = null;
let cachedStats: CricketDbStats | null = null;

function emptyStats(): CricketDbStats {
  return {
    available: false,
    source: null,
    generatedAt: null,
    totalRows: 0,
    uniquePlayers: 0,
    internationalRows: 0,
    iplRows: 0,
    nationsCount: 0,
    iplTeamsCount: 0,
    nations: [],
    iplTeams: [],
    matchedCricsheetIds: 0,
  };
}

function loadDb(): CricketDbPayload | null {
  try {
    const stat = fs.statSync(DB_JSON_PATH);
    if (cachedDb && cachedMtimeMs === stat.mtimeMs) {
      return cachedDb;
    }
    const raw = fs.readFileSync(DB_JSON_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<CricketDbPayload>;
    if (!parsed || !Array.isArray(parsed.players)) {
      return null;
    }
    const payload: CricketDbPayload = {
      source: typeof parsed.source === 'string' ? parsed.source : 'cricsheet-hf',
      generatedAt: typeof parsed.generatedAt === 'string' ? parsed.generatedAt : new Date(stat.mtimeMs).toISOString(),
      rowCount: parsed.players.length,
      players: parsed.players,
    };
    cachedDb = payload;
    cachedMtimeMs = stat.mtimeMs;
    cachedStats = computeStats(payload);
    return cachedDb;
  } catch {
    return null;
  }
}

function computeStats(db: CricketDbPayload): CricketDbStats {
  const uniqueIds = new Set<string>();
  const nations = new Set<string>();
  const iplTeams = new Set<string>();
  let internationalRows = 0;
  let iplRows = 0;
  let matchedCricsheetIds = 0;

  for (const p of db.players) {
    uniqueIds.add(p.cricsheetId || `name:${p.name.toLowerCase()}`);
    if (p.cricsheetId) matchedCricsheetIds += 1;
    if (p.league === 'IPL') {
      iplRows += 1;
      iplTeams.add(p.team);
    } else {
      internationalRows += 1;
      nations.add(p.team);
    }
  }

  const sortedNations = Array.from(nations).sort();
  const sortedIplTeams = Array.from(iplTeams).sort();

  return {
    available: true,
    source: db.source,
    generatedAt: db.generatedAt,
    totalRows: db.players.length,
    uniquePlayers: uniqueIds.size,
    internationalRows,
    iplRows,
    nationsCount: sortedNations.length,
    iplTeamsCount: sortedIplTeams.length,
    nations: sortedNations,
    iplTeams: sortedIplTeams,
    matchedCricsheetIds,
  };
}

export function getCricketLocalDbStats(): CricketDbStats {
  const db = loadDb();
  if (!db || !cachedStats) return emptyStats();
  return cachedStats;
}

export function searchCricketLocalDb(opts: {
  league: CricketLeagueId | 'ALL';
  query: string;
  offset: number;
  limit?: number;
  gender?: 'male' | 'female' | 'all';
}): { total: number; players: CricketDbPlayerRecord[]; generatedAt: string | null } {
  const db = loadDb();
  if (!db) {
    return { total: 0, players: [], generatedAt: null };
  }
  const needle = opts.query.trim().toLowerCase();
  const genderFilter = opts.gender && opts.gender !== 'all' ? opts.gender : null;
  const limit = Math.min(100, Math.max(1, opts.limit ?? 25));

  const matched = db.players.filter((p) => {
    if (opts.league !== 'ALL' && p.league !== opts.league) return false;
    if (genderFilter && p.gender !== genderFilter) return false;
    if (!needle) return true;
    return (
      p.name.toLowerCase().includes(needle) ||
      p.team.toLowerCase().includes(needle) ||
      (p.cricsheetId ? p.cricsheetId.toLowerCase() === needle : false) ||
      (p.keyCricinfo ? p.keyCricinfo === needle : false)
    );
  });

  return {
    total: matched.length,
    players: matched.slice(opts.offset, opts.offset + limit),
    generatedAt: db.generatedAt,
  };
}

export function getCricketLocalPlayerRecords(idRaw: string): CricketDbPlayerRecord[] {
  const db = loadDb();
  if (!db) return [];
  const clean = idRaw.trim().toLowerCase();
  if (!clean || clean.length > 40) return [];
  return db.players.filter(
    (p) =>
      (p.cricsheetId && p.cricsheetId.toLowerCase() === clean) ||
      (p.keyCricinfo && p.keyCricinfo.toLowerCase() === clean)
  );
}

export function getAllCricketLocalDbRecords(): {
  available: boolean;
  generatedAt: string | null;
  players: CricketDbPlayerRecord[];
} {
  const db = loadDb();
  if (!db) return { available: false, generatedAt: null, players: [] };
  return { available: true, generatedAt: db.generatedAt, players: db.players };
}
