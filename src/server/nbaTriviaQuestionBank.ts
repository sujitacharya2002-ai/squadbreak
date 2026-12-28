import fs from 'node:fs';
import path from 'node:path';
import type { TriviaAnswerKind, TriviaDifficulty } from '../config/triviaConfig.ts';
import preloadedRaw from '../data/nba2kPreloaded.json' with { type: 'json' };
import {
  NBA_6MOY_HISTORY,
  NBA_DPOY_HISTORY,
  NBA_FINALS_HISTORY,
  NBA_FRANCHISE_BY_NAME,
  NBA_LEGEND_FACTS,
  NBA_MIP_HISTORY,
  NBA_MVP_HISTORY,
  NBA_NO1_PICKS,
  NBA_PLAYER_NICKNAME_ALIASES,
  NBA_ROY_HISTORY,
  NBA_STAT_LEADERS,
  NBA_TRIVIA_FRANCHISES,
  type NbaTriviaFranchise,
} from './nbaTriviaData.ts';

/**
 * Server-only NBA Trivia Question Bank.
 * Never imported by frontend code so answers, hints, and pools stay strictly private on the server.
 *
 * Target: EXACTLY 85,000 unique, factually grounded free-text NBA trivia questions
 * balanced across EASY, MEDIUM, and HARD.
 */

export const NBA_TRIVIA_TARGET_TOTAL = 85_000;
const PER_DIFFICULTY_CAPS: Record<TriviaDifficulty, number> = {
  EASY: 28_334,
  MEDIUM: 28_333,
  HARD: 28_333,
};

export interface NbaTriviaQuestion {
  id: string;
  league: 'NBA';
  category: string;
  difficulty: TriviaDifficulty;
  answerKind: TriviaAnswerKind;
  prompt: string;
  correctAnswer: string;
  acceptedAliases: string[];
  hint: string;
  explanation: string;
  curated?: boolean;
}

export interface NbaTriviaBankStats {
  total: number;
  target: number;
  source: 'live-2k-cache' | 'preloaded-fallback';
  activePlayersLoaded: number;
  byDifficulty: Record<TriviaDifficulty, number>;
  byAnswerKind: Record<TriviaAnswerKind, number>;
  curatedCount: number;
  categories: Record<string, number>;
}

interface RawLivePlayer {
  _id?: string;
  id?: string;
  name?: string;
  team?: string;
  positions?: string[];
  overall?: number;
  archetype?: string;
  college?: string;
  height?: string;
  weight?: string;
  wingspan?: string;
  attributes?: Record<string, number>;
  ratingHistory?: Array<{ gameVersion?: string; overall?: number; delta?: number }>;
  badges?: Array<{ name?: string; level?: string }>;
}

interface ActivePlayerRecord {
  id: string;
  name: string;
  team: string;
  franchise: NbaTriviaFranchise;
  positions: string[];
  overall: number;
  archetype: string;
  college: string;
  height: string;
  weight: string;
  wingspan: string;
  attributes: Record<string, number>;
  ratingHistory: Array<{ gameVersion: string; overall: number; delta: number }>;
}

interface AttributeMeta {
  key: string;
  label: string;
  shortLabel: string;
  category: string;
}

const ATTRIBUTE_DEFS: readonly AttributeMeta[] = [
  { key: 'overall', label: 'overall rating', shortLabel: 'Overall', category: 'Head-to-Head Ratings' },
  { key: 'threePointShot', label: 'three-point shooting', shortLabel: '3PT Shot', category: 'Shooting Matchups' },
  { key: 'midRangeShot', label: 'mid-range shooting', shortLabel: 'Mid-Range', category: 'Shooting Matchups' },
  { key: 'freeThrow', label: 'free-throw shooting', shortLabel: 'Free Throw', category: 'Shooting Matchups' },
  { key: 'closeShot', label: 'close shot', shortLabel: 'Close Shot', category: 'Scoring Matchups' },
  { key: 'drivingLayup', label: 'driving layup', shortLabel: 'Driving Layup', category: 'Scoring Matchups' },
  { key: 'drivingDunk', label: 'driving dunk', shortLabel: 'Driving Dunk', category: 'Athletic Matchups' },
  { key: 'standingDunk', label: 'standing dunk', shortLabel: 'Standing Dunk', category: 'Athletic Matchups' },
  { key: 'postHook', label: 'post hook', shortLabel: 'Post Hook', category: 'Post & Paint Matchups' },
  { key: 'postFade', label: 'post fade', shortLabel: 'Post Fade', category: 'Post & Paint Matchups' },
  { key: 'postControl', label: 'post control', shortLabel: 'Post Control', category: 'Post & Paint Matchups' },
  { key: 'ballHandle', label: 'ball handling', shortLabel: 'Ball Handle', category: 'Playmaking Matchups' },
  { key: 'passAccuracy', label: 'pass accuracy', shortLabel: 'Pass Accuracy', category: 'Playmaking Matchups' },
  { key: 'passIQ', label: 'pass IQ', shortLabel: 'Pass IQ', category: 'Playmaking Matchups' },
  { key: 'passVision', label: 'pass vision', shortLabel: 'Pass Vision', category: 'Playmaking Matchups' },
  { key: 'perimeterDefense', label: 'perimeter defense', shortLabel: 'Perimeter Defense', category: 'Defensive Matchups' },
  { key: 'interiorDefense', label: 'interior defense', shortLabel: 'Interior Defense', category: 'Defensive Matchups' },
  { key: 'block', label: 'shot-blocking', shortLabel: 'Block', category: 'Defensive Matchups' },
  { key: 'steal', label: 'steal rating', shortLabel: 'Steal', category: 'Defensive Matchups' },
  { key: 'helpDefenseIQ', label: 'help defense IQ', shortLabel: 'Help Defense IQ', category: 'Defensive Matchups' },
  { key: 'defensiveConsistency', label: 'defensive consistency', shortLabel: 'Def. Consistency', category: 'Defensive Matchups' },
  { key: 'offensiveRebound', label: 'offensive rebounding', shortLabel: 'Off. Rebound', category: 'Rebounding Matchups' },
  { key: 'defensiveRebound', label: 'defensive rebounding', shortLabel: 'Def. Rebound', category: 'Rebounding Matchups' },
  { key: 'speed', label: 'speed', shortLabel: 'Speed', category: 'Athletic Matchups' },
  { key: 'speedWithBall', label: 'speed with ball', shortLabel: 'Speed w/ Ball', category: 'Athletic Matchups' },
  { key: 'agility', label: 'agility', shortLabel: 'Agility', category: 'Athletic Matchups' },
  { key: 'vertical', label: 'vertical leap', shortLabel: 'Vertical', category: 'Athletic Matchups' },
  { key: 'strength', label: 'strength', shortLabel: 'Strength', category: 'Athletic Matchups' },
  { key: 'stamina', label: 'stamina', shortLabel: 'Stamina', category: 'Athletic Matchups' },
  { key: 'hustle', label: 'hustle rating', shortLabel: 'Hustle', category: 'Head-to-Head Ratings' },
];

const TWO_NAMES = /^Between (.+?) and (.+?), /;
const OPEN_QUESTION_CHANCE = 0.72;
const MAX_RECENT = 500;

export function normalizeNbaTriviaText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’.]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function uniqueNormalized(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const clean = normalizeNbaTriviaText(raw);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const al = a.length;
  const bl = b.length;
  if (al === 0) return bl;
  if (bl === 0) return al;
  const prev = new Array<number>(bl + 1);
  const curr = new Array<number>(bl + 1);
  for (let j = 0; j <= bl; j++) prev[j] = j;
  for (let i = 1; i <= al; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= bl; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= bl; j++) prev[j] = curr[j];
  }
  return prev[bl];
}

function buildFranchiseAliases(teamName: string): string[] {
  const f = NBA_FRANCHISE_BY_NAME[teamName.toLowerCase()];
  if (!f) return uniqueNormalized([teamName]);
  return uniqueNormalized([f.name, f.nickname, f.abbr, f.city, ...f.aliases]);
}

function buildSurnameCounts(names: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const name of names) {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      const surname = normalizeNbaTriviaText(parts[parts.length - 1]);
      if (surname && !['jr', 'sr', 'ii', 'iii', 'iv'].includes(surname)) {
        counts.set(surname, (counts.get(surname) ?? 0) + 1);
      }
    }
  }
  return counts;
}

function buildPlayerAliases(
  name: string,
  surnameCounts: Map<string, number>,
  blocked: Set<string>
): string[] {
  const key = name.toLowerCase();
  const extras = NBA_PLAYER_NICKNAME_ALIASES[key] ?? [];
  const candidates: string[] = [name, ...extras];
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    let last = parts[parts.length - 1];
    if (['jr', 'jr.', 'sr', 'sr.', 'ii', 'iii', 'iv'].includes(last.toLowerCase()) && parts.length >= 3) {
      last = parts[parts.length - 2];
    }
    const normLast = normalizeNbaTriviaText(last);
    if (normLast.length >= 4 && (surnameCounts.get(normLast) ?? 0) === 1) {
      candidates.push(normLast);
    }
  }
  return uniqueNormalized(candidates).filter((a) => !blocked.has(a));
}

function loadActivePlayers(): {
  source: 'live-2k-cache' | 'preloaded-fallback';
  players: ActivePlayerRecord[];
} {
  const cachePath = path.resolve(process.cwd(), '.data', 'nba2k_live_players.json');
  let rawList: RawLivePlayer[] = [];
  let source: 'live-2k-cache' | 'preloaded-fallback' = 'preloaded-fallback';

  try {
    if (fs.existsSync(cachePath)) {
      const parsed = JSON.parse(fs.readFileSync(cachePath, 'utf8')) as {
        players?: RawLivePlayer[];
      };
      if (Array.isArray(parsed?.players) && parsed.players.length >= 200) {
        rawList = parsed.players;
        source = 'live-2k-cache';
      }
    }
  } catch {
    // Fall back to preloaded JSON
  }

  if (rawList.length === 0) {
    const arr = Array.isArray(preloadedRaw)
      ? preloadedRaw
      : (preloadedRaw as { players?: RawLivePlayer[] })?.players ?? [];
    rawList = arr as RawLivePlayer[];
  }

  const seenNames = new Set<string>();
  const players: ActivePlayerRecord[] = [];
  for (const r of rawList) {
    const name = typeof r.name === 'string' ? r.name.trim() : '';
    const teamRaw = typeof r.team === 'string' ? r.team.trim() : '';
    const franchise = NBA_FRANCHISE_BY_NAME[teamRaw.toLowerCase()];
    if (!name || !franchise) continue;
    const normName = normalizeNbaTriviaText(name);
    if (!normName || seenNames.has(normName)) continue;
    seenNames.add(normName);

    const attrs: Record<string, number> = {};
    if (r.attributes && typeof r.attributes === 'object') {
      for (const [k, v] of Object.entries(r.attributes)) {
        if (typeof v === 'number' && Number.isFinite(v)) attrs[k] = Math.round(v);
      }
    }
    const overall = typeof r.overall === 'number' && Number.isFinite(r.overall) ? Math.round(r.overall) : 70;
    attrs.overall = overall;

    const ratingHistory = Array.isArray(r.ratingHistory)
      ? r.ratingHistory
          .filter((h) => typeof h?.gameVersion === 'string' && typeof h?.overall === 'number')
          .map((h) => ({
            gameVersion: h.gameVersion as string,
            overall: Math.round(h.overall as number),
            delta: typeof h.delta === 'number' ? Math.round(h.delta) : 0,
          }))
      : [];

    players.push({
      id: typeof r._id === 'string' ? r._id : typeof r.id === 'string' ? r.id : normName,
      name,
      team: franchise.name,
      franchise,
      positions: Array.isArray(r.positions) && r.positions.length > 0 ? r.positions : ['SF'],
      overall,
      archetype: typeof r.archetype === 'string' ? r.archetype.trim() : '',
      college: typeof r.college === 'string' ? r.college.trim() : '',
      height: typeof r.height === 'string' ? r.height.trim() : '',
      weight: typeof r.weight === 'string' ? r.weight.trim() : '',
      wingspan: typeof r.wingspan === 'string' ? r.wingspan.trim() : '',
      attributes: attrs,
      ratingHistory,
    });
  }

  players.sort((a, b) => b.overall - a.overall || a.name.localeCompare(b.name));
  return { source, players };
}

interface NbaTriviaBankState {
  source: 'live-2k-cache' | 'preloaded-fallback';
  activePlayersLoaded: number;
  all: NbaTriviaQuestion[];
  pools: Record<TriviaDifficulty, NbaTriviaQuestion[]>;
  openPools: Record<TriviaDifficulty, NbaTriviaQuestion[]>;
  byId: Map<string, NbaTriviaQuestion>;
  answersBySpelling: Map<string, Set<string>>;
  recent: string[];
}

let cachedBank: NbaTriviaBankState | null = null;

function ensureInitialized(): NbaTriviaBankState {
  if (cachedBank) return cachedBank;

  const { source, players } = loadActivePlayers();

  // Gather all known names for safe surname uniqueness checks
  const allNamesSet = new Set<string>(players.map((p) => p.name));
  for (const l of NBA_LEGEND_FACTS) allNamesSet.add(l.name);
  for (const f of NBA_FINALS_HISTORY) allNamesSet.add(f.finalsMvp);
  for (const m of NBA_MVP_HISTORY) allNamesSet.add(m.player);
  for (const d of NBA_DPOY_HISTORY) allNamesSet.add(d.player);
  for (const r of NBA_ROY_HISTORY) allNamesSet.add(r.player);
  for (const s of NBA_6MOY_HISTORY) allNamesSet.add(s.player);
  for (const mip of NBA_MIP_HISTORY) allNamesSet.add(mip.player);
  for (const pk of NBA_NO1_PICKS) allNamesSet.add(pk.player);
  for (const st of NBA_STAT_LEADERS) allNamesSet.add(st.player);

  const surnameCounts = buildSurnameCounts([...allNamesSet]);
  const playerAliasCache = new Map<string, string[]>();
  const getSafePlayerAliases = (name: string): string[] => {
    let cached = playerAliasCache.get(name);
    if (!cached) {
      cached = buildPlayerAliases(name, surnameCounts, new Set());
      playerAliasCache.set(name, cached);
    }
    return cached;
  };
  const getPairSafeAliases = (winner: string, loser: string): string[] => {
    const blocked = new Set<string>(
      uniqueNormalized([loser, ...(NBA_PLAYER_NICKNAME_ALIASES[loser.toLowerCase()] ?? [])])
    );
    const lParts = loser.trim().split(/\s+/);
    if (lParts.length >= 2) {
      let lLast = lParts[lParts.length - 1];
      if (['jr', 'jr.', 'sr', 'sr.', 'ii', 'iii', 'iv'].includes(lLast.toLowerCase()) && lParts.length >= 3) {
        lLast = lParts[lParts.length - 2];
      }
      blocked.add(normalizeNbaTriviaText(lLast));
    }
    return getSafePlayerAliases(winner).filter((a) => !blocked.has(a));
  };

  const pools: Record<TriviaDifficulty, NbaTriviaQuestion[]> = {
    EASY: [],
    MEDIUM: [],
    HARD: [],
  };
  const seenPrompts = new Set<string>();
  let seq = 0;

  const tryAdd = (q: Omit<NbaTriviaQuestion, 'id' | 'league'>, allowOverflow = false): boolean => {
    if (!allowOverflow && pools[q.difficulty].length >= PER_DIFFICULTY_CAPS[q.difficulty]) {
      return false;
    }
    const normPrompt = normalizeNbaTriviaText(q.prompt);
    if (!normPrompt || seenPrompts.has(normPrompt)) return false;
    seenPrompts.add(normPrompt);
    seq += 1;
    const prefix = q.difficulty === 'EASY' ? 'E' : q.difficulty === 'MEDIUM' ? 'M' : 'H';
    pools[q.difficulty].push({
      ...q,
      id: `nba-${prefix}-${seq.toString().padStart(5, '0')}`,
      league: 'NBA',
    });
    return true;
  };

  // =========================================================================
  // 1. CURATED HISTORICAL NBA CORE (Finals, MVPs, Awards, Draft, Legends, Franchises)
  // =========================================================================

  // 1A. NBA Legends & All-Time Records
  for (const leg of NBA_LEGEND_FACTS) {
    const aliases = getSafePlayerAliases(leg.name);
    for (const clue of leg.clues) {
      tryAdd(
        {
          category: 'NBA Legends & Records',
          difficulty: leg.difficulty,
          answerKind: 'PLAYER',
          prompt: clue.prompt,
          correctAnswer: leg.name,
          acceptedAliases: aliases,
          hint: clue.hint,
          explanation: clue.explanation,
          curated: true,
        },
        true
      );
    }
  }

  // 1B. NBA Finals (1980–2025)
  for (const f of NBA_FINALS_HISTORY) {
    const diff: TriviaDifficulty = f.year >= 2015 ? 'EASY' : f.year >= 2000 ? 'MEDIUM' : 'HARD';
    const champAliases = buildFranchiseAliases(f.champion);
    const runnerAliases = buildFranchiseAliases(f.runnerUp);
    const mvpAliases = getSafePlayerAliases(f.finalsMvp);

    tryAdd(
      {
        category: 'NBA Finals & Champions',
        difficulty: diff,
        answerKind: 'TEAM',
        prompt: `Which franchise won the ${f.year} NBA Championship?`,
        correctAnswer: f.champion,
        acceptedAliases: champAliases,
        hint: `They defeated the ${f.runnerUp} in ${f.seriesScore}.`,
        explanation: `The ${f.champion} captured the ${f.year} NBA title (${f.seriesScore}) with ${f.finalsMvp} as Finals MVP.`,
        curated: true,
      },
      true
    );

    tryAdd(
      {
        category: 'NBA Finals & Champions',
        difficulty: f.year >= 2010 ? 'MEDIUM' : 'HARD',
        answerKind: 'PLAYER',
        prompt: `Who won NBA Finals MVP in ${f.year}?`,
        correctAnswer: f.finalsMvp,
        acceptedAliases: mvpAliases,
        hint: `Star of the champion ${f.champion}.`,
        explanation: `${f.finalsMvp} earned ${f.year} Finals MVP leading the ${f.champion} past the ${f.runnerUp}.`,
        curated: true,
      },
      true
    );

    tryAdd(
      {
        category: 'NBA Finals & Champions',
        difficulty: f.year >= 2016 ? 'MEDIUM' : 'HARD',
        answerKind: 'TEAM',
        prompt: `Which franchise lost to the ${f.champion} in the ${f.year} NBA Finals?`,
        correctAnswer: f.runnerUp,
        acceptedAliases: runnerAliases,
        hint: `The series ended ${f.seriesScore}.`,
        explanation: `The ${f.runnerUp} reached the ${f.year} NBA Finals before falling ${f.seriesScore} to the ${f.champion}.`,
        curated: true,
      },
      true
    );
  }

  // 1C. Regular Season MVP (1980–2025)
  for (const m of NBA_MVP_HISTORY) {
    const diff: TriviaDifficulty = m.year >= 2015 ? 'EASY' : m.year >= 2000 ? 'MEDIUM' : 'HARD';
    tryAdd(
      {
        category: 'NBA Awards & Honors',
        difficulty: diff,
        answerKind: 'PLAYER',
        prompt: `Who won the ${m.year} NBA Regular Season MVP award?`,
        correctAnswer: m.player,
        acceptedAliases: getSafePlayerAliases(m.player),
        hint: `Played for the ${m.team} that season.`,
        explanation: `${m.player} of the ${m.team} captured the ${m.year} NBA MVP award.`,
        curated: true,
      },
      true
    );
    tryAdd(
      {
        category: 'NBA Awards & Honors',
        difficulty: m.year >= 2015 ? 'MEDIUM' : 'HARD',
        answerKind: 'TEAM',
        prompt: `Which franchise did ${m.year} NBA MVP ${m.player} represent that season?`,
        correctAnswer: m.team,
        acceptedAliases: buildFranchiseAliases(m.team),
        hint: `${NBA_FRANCHISE_BY_NAME[m.team.toLowerCase()]?.conference ?? 'NBA'} Conference franchise.`,
        explanation: `${m.player} won the ${m.year} MVP while starring for the ${m.team}.`,
        curated: true,
      },
      true
    );
  }

  // 1D. DPOY, ROY, 6MOY, MIP, #1 Draft Picks
  const yearlyAwardSpecs: Array<{
    list: readonly { year: number; player: string; team: string }[];
    label: string;
    category: string;
    easyCutoff: number;
    medCutoff: number;
  }> = [
    { list: NBA_DPOY_HISTORY, label: 'NBA Defensive Player of the Year', category: 'NBA Awards & Honors', easyCutoff: 2020, medCutoff: 2008 },
    { list: NBA_ROY_HISTORY, label: 'NBA Rookie of the Year', category: 'NBA Awards & Honors', easyCutoff: 2019, medCutoff: 2006 },
    { list: NBA_6MOY_HISTORY, label: 'NBA Sixth Man of the Year', category: 'NBA Awards & Honors', easyCutoff: 2022, medCutoff: 2014 },
    { list: NBA_MIP_HISTORY, label: 'NBA Most Improved Player', category: 'NBA Awards & Honors', easyCutoff: 2022, medCutoff: 2016 },
    { list: NBA_NO1_PICKS, label: '#1 overall NBA Draft pick', category: 'Draft & College Pipeline', easyCutoff: 2019, medCutoff: 2007 },
  ];

  for (const spec of yearlyAwardSpecs) {
    for (const a of spec.list) {
      const diff: TriviaDifficulty = a.year >= spec.easyCutoff ? 'EASY' : a.year >= spec.medCutoff ? 'MEDIUM' : 'HARD';
      tryAdd(
        {
          category: spec.category,
          difficulty: diff,
          answerKind: 'PLAYER',
          prompt: `Who was the ${a.year} ${spec.label}?`,
          correctAnswer: a.player,
          acceptedAliases: getSafePlayerAliases(a.player),
          hint: `Associated with the ${a.team}.`,
          explanation: `${a.player} (${a.team}) earned the ${a.year} ${spec.label} honor.`,
          curated: true,
        },
        true
      );
      tryAdd(
        {
          category: spec.category,
          difficulty: diff === 'EASY' ? 'MEDIUM' : 'HARD',
          answerKind: 'TEAM',
          prompt: `Which franchise employed ${a.year} ${spec.label} ${a.player}?`,
          correctAnswer: a.team,
          acceptedAliases: buildFranchiseAliases(a.team),
          hint: `Plays in the ${NBA_FRANCHISE_BY_NAME[a.team.toLowerCase()]?.division ?? ''} Division.`,
          explanation: `${a.player} was with the ${a.team} as the ${a.year} ${spec.label}.`,
          curated: true,
        },
        true
      );
    }
  }

  // 1E. Statistical Leaders (2006–2025)
  for (const sl of NBA_STAT_LEADERS) {
    const diff: TriviaDifficulty = sl.year >= 2022 && sl.stat === 'scoring' ? 'EASY' : sl.year >= 2018 ? 'MEDIUM' : 'HARD';
    tryAdd(
      {
        category: 'Statistical Leaders',
        difficulty: diff,
        answerKind: 'PLAYER',
        prompt: `Who led the NBA in ${sl.stat} during the ${sl.year} season (${sl.value})?`,
        correctAnswer: sl.player,
        acceptedAliases: getSafePlayerAliases(sl.player),
        hint: `Played for the ${sl.team}.`,
        explanation: `${sl.player} of the ${sl.team} paced the league in ${sl.stat} at ${sl.value} in ${sl.year}.`,
        curated: true,
      },
      true
    );
  }

  // 1F. All 30 Franchise Identity & Arenas
  for (const f of NBA_TRIVIA_FRANCHISES) {
    const aliases = buildFranchiseAliases(f.name);
    tryAdd(
      {
        category: 'Franchise Identity & Arenas',
        difficulty: 'EASY',
        answerKind: 'TEAM',
        prompt: `Which NBA franchise plays its home games at ${f.arena}?`,
        correctAnswer: f.name,
        acceptedAliases: aliases,
        hint: `${f.conference} Conference · ${f.division} Division.`,
        explanation: `The ${f.name} host home games at ${f.arena} in ${f.city}.`,
        curated: true,
      },
      true
    );
    tryAdd(
      {
        category: 'Franchise Identity & Arenas',
        difficulty: 'MEDIUM',
        answerKind: 'TEAM',
        prompt: `Which ${f.division} Division franchise was founded in ${f.founded} and plays in ${f.arena}?`,
        correctAnswer: f.name,
        acceptedAliases: aliases,
        hint: `Located in ${f.city}.`,
        explanation: `The ${f.name} (${f.abbr}) were founded in ${f.founded} and play at ${f.arena}.`,
        curated: true,
      },
      true
    );
  }

  // Unique championship counts
  const champCounts = new Map<number, NbaTriviaFranchise[]>();
  for (const f of NBA_TRIVIA_FRANCHISES) {
    if (f.championships === 0) continue;
    const arr = champCounts.get(f.championships) ?? [];
    arr.push(f);
    champCounts.set(f.championships, arr);
  }
  for (const [count, list] of champCounts.entries()) {
    if (list.length !== 1) continue;
    const f = list[0];
    tryAdd(
      {
        category: 'Franchise Identity & Arenas',
        difficulty: count >= 5 ? 'EASY' : 'MEDIUM',
        answerKind: 'TEAM',
        prompt: `Which NBA franchise is the only team with exactly ${count} championships in league history?`,
        correctAnswer: f.name,
        acceptedAliases: buildFranchiseAliases(f.name),
        hint: `${f.conference} Conference · Home arena: ${f.arena}.`,
        explanation: `The ${f.name} hold ${count} NBA championships.`,
        curated: true,
      },
      true
    );
  }

  // =========================================================================
  // 2. ACTIVE ROSTERS, PROFILES, TEAM LEADERS & PROGRESSION (Live 2K27 Data)
  // =========================================================================

  const byTeam = new Map<string, ActivePlayerRecord[]>();
  const byConf = new Map<string, ActivePlayerRecord[]>();
  for (const p of players) {
    const tArr = byTeam.get(p.team) ?? [];
    tArr.push(p);
    byTeam.set(p.team, tArr);

    const cArr = byConf.get(p.franchise.conference) ?? [];
    cArr.push(p);
    byConf.set(p.franchise.conference, cArr);

    // 2A. Active player -> franchise
    const teamDiff: TriviaDifficulty = p.overall >= 88 ? 'EASY' : p.overall >= 81 ? 'MEDIUM' : 'HARD';
    tryAdd({
      category: 'Current Rosters & Teams',
      difficulty: teamDiff,
      answerKind: 'TEAM',
      prompt: `Which NBA franchise does ${p.name} currently play for in 2K27?`,
      correctAnswer: p.team,
      acceptedAliases: buildFranchiseAliases(p.team),
      hint: `${p.franchise.conference} Conference · ${p.positions.join('/')}.`,
      explanation: `${p.name} (${p.overall} OVR) suits up for the ${p.team}.`,
    });

    // 2B. Unique team + position + height/archetype clues
    const roster = byTeam.get(p.team) ?? [];
    if (p.college && p.college.toLowerCase() !== 'none') {
      const sameCollegeOnTeam = players.filter(
        (o) => o.team === p.team && o.college.toLowerCase() === p.college.toLowerCase()
      );
      if (sameCollegeOnTeam.length === 1) {
        tryAdd({
          category: 'Draft & College Pipeline',
          difficulty: p.overall >= 87 ? 'MEDIUM' : 'HARD',
          answerKind: 'PLAYER',
          prompt: `Which ${p.team} ${p.positions.join('/')} is the lone player on the roster from ${p.college}?`,
          correctAnswer: p.name,
          acceptedAliases: getSafePlayerAliases(p.name),
          hint: `Listed at ${p.height || 'guard/forward size'} with a ${p.overall} OVR.`,
          explanation: `${p.name} played at ${p.college} before joining the ${p.team}.`,
        });
      }
    }

    if (p.archetype) {
      const sameArchOnTeam = players.filter(
        (o) => o.team === p.team && o.archetype.toLowerCase() === p.archetype.toLowerCase()
      );
      if (sameArchOnTeam.length === 1) {
        tryAdd({
          category: 'Player Profiles & Measurables',
          difficulty: p.overall >= 89 ? 'MEDIUM' : 'HARD',
          answerKind: 'PLAYER',
          prompt: `Which ${p.team} player carries the "${p.archetype}" archetype in NBA 2K27?`,
          correctAnswer: p.name,
          acceptedAliases: getSafePlayerAliases(p.name),
          hint: `Primary position: ${p.positions[0]} · Height: ${p.height}.`,
          explanation: `${p.name} (${p.overall} OVR) owns the "${p.archetype}" build on the ${p.team}.`,
        });
      }
    }

    if (p.height && p.wingspan) {
      const sameMeas = players.filter(
        (o) => o.team === p.team && o.height === p.height && o.wingspan === p.wingspan
      );
      if (sameMeas.length === 1) {
        tryAdd({
          category: 'Player Profiles & Measurables',
          difficulty: p.overall >= 90 ? 'MEDIUM' : 'HARD',
          answerKind: 'PLAYER',
          prompt: `Which ${p.team} ${p.positions[0]} stands ${p.height} tall with a ${p.wingspan} wingspan?`,
          correctAnswer: p.name,
          acceptedAliases: getSafePlayerAliases(p.name),
          hint: p.college ? `College/origin: ${p.college}.` : `Rated ${p.overall} OVR.`,
          explanation: `${p.name} measures ${p.height} with a ${p.wingspan} wingspan.`,
        });
      }
    }

    // 2C. Rating progression from prior 2K editions
    const prev25 = p.ratingHistory.find((h) => h.gameVersion === '2K25');
    if (prev25 && p.overall - prev25.overall >= 5) {
      const jump = p.overall - prev25.overall;
      const sameJump = players.filter((o) => {
        const op = o.ratingHistory.find((h) => h.gameVersion === '2K25');
        return o.team === p.team && op && o.overall - op.overall === jump;
      });
      if (sameJump.length === 1) {
        tryAdd({
          category: 'Career Rating Progression',
          difficulty: p.overall >= 88 ? 'MEDIUM' : 'HARD',
          answerKind: 'PLAYER',
          prompt: `Which ${p.team} player jumped +${jump} overall from NBA 2K25 (${prev25.overall}) to 2K27 (${p.overall})?`,
          correctAnswer: p.name,
          acceptedAliases: getSafePlayerAliases(p.name),
          hint: `Plays ${p.positions.join('/')}${p.college ? ` · From ${p.college}` : ''}.`,
          explanation: `${p.name} climbed from ${prev25.overall} in 2K25 to ${p.overall} in 2K27 (+${jump}).`,
        });
      }
    }
    void roster;
  }

  // 2D. Team Attribute Leaders (strictly unique #1 with margin >= 2)
  for (const [teamName, roster] of byTeam.entries()) {
    if (roster.length < 4) continue;
    for (const attr of ATTRIBUTE_DEFS) {
      const sorted = roster
        .filter((p) => typeof p.attributes[attr.key] === 'number')
        .sort((a, b) => (b.attributes[attr.key] ?? 0) - (a.attributes[attr.key] ?? 0));
      if (sorted.length < 2) continue;
      const top = sorted[0];
      const second = sorted[1];
      const gap = (top.attributes[attr.key] ?? 0) - (second.attributes[attr.key] ?? 0);
      if (gap < 2) continue;
      const diff: TriviaDifficulty = attr.key === 'overall' ? 'EASY' : gap >= 6 ? 'EASY' : gap >= 3 ? 'MEDIUM' : 'HARD';
      tryAdd({
        category: 'Team Rating Leaders',
        difficulty: diff,
        answerKind: 'PLAYER',
        prompt: `Who leads the ${teamName} in ${attr.label} in NBA 2K27 (${top.attributes[attr.key]})?`,
        correctAnswer: top.name,
        acceptedAliases: getSafePlayerAliases(top.name),
        hint: `${top.positions.join('/')} · ${top.overall} OVR.`,
        explanation: `${top.name} holds the top ${attr.label} on the ${teamName} at ${top.attributes[attr.key]}, ahead of ${second.name} (${second.attributes[attr.key]}).`,
      });
    }
  }

  // 2E. Conference Position Attribute Leaders (strictly unique #1 with margin >= 2)
  for (const conf of ['Eastern', 'Western'] as const) {
    const confPlayers = byConf.get(conf) ?? [];
    for (const pos of ['PG', 'SG', 'SF', 'PF', 'C']) {
      const posPlayers = confPlayers.filter((p) => p.positions.includes(pos));
      for (const attr of ATTRIBUTE_DEFS) {
        const sorted = posPlayers
          .filter((p) => typeof p.attributes[attr.key] === 'number')
          .sort((a, b) => (b.attributes[attr.key] ?? 0) - (a.attributes[attr.key] ?? 0));
        if (sorted.length < 2) continue;
        const top = sorted[0];
        const second = sorted[1];
        const gap = (top.attributes[attr.key] ?? 0) - (second.attributes[attr.key] ?? 0);
        if (gap < 2) continue;
        tryAdd({
          category: 'Conference Skill Leaders',
          difficulty: gap >= 5 ? 'MEDIUM' : 'HARD',
          answerKind: 'PLAYER',
          prompt: `Which ${conf} Conference ${pos} leads the conference in ${attr.label} (${top.attributes[attr.key]}) in 2K27?`,
          correctAnswer: top.name,
          acceptedAliases: getSafePlayerAliases(top.name),
          hint: `Plays for the ${top.team}.`,
          explanation: `${top.name} (${top.team}) tops all ${conf} ${pos} players in ${attr.label} at ${top.attributes[attr.key]}.`,
        });
      }
    }
  }

  // 2F. Single-player global top-10 attribute clues
  for (const attr of ATTRIBUTE_DEFS) {
    if (attr.key === 'overall') continue;
    const sorted = players
      .filter((p) => typeof p.attributes[attr.key] === 'number')
      .sort((a, b) => (b.attributes[attr.key] ?? 0) - (a.attributes[attr.key] ?? 0));
    for (let i = 0; i < Math.min(8, sorted.length); i++) {
      const p = sorted[i];
      const val = p.attributes[attr.key];
      const rank = i + 1;
      const sameOnTeam = sorted.filter((o) => o.team === p.team && o.attributes[attr.key] === val);
      if (sameOnTeam.length === 1) {
        tryAdd({
          category: 'NBA Skill Specialists',
          difficulty: rank <= 3 ? 'MEDIUM' : 'HARD',
          answerKind: 'PLAYER',
          prompt: `Which ${p.team} star grades at a league-elite ${val} in ${attr.label} in NBA 2K27?`,
          correctAnswer: p.name,
          acceptedAliases: getSafePlayerAliases(p.name),
          hint: `${p.positions.join('/')} · ${p.height} · ${p.overall} OVR.`,
          explanation: `${p.name} ranks near the very top of the NBA in ${attr.label} with a ${val} rating.`,
        });
      }
    }
  }

  // =========================================================================
  // 3. VERIFIED HEAD-TO-HEAD ATTRIBUTE COMPARISONS (fills cleanly to 85,000)
  //    Strictly gap >= 4, loser blocked from aliases, deterministic shuffle
  // =========================================================================

  const rand = mulberry32(0x4e424127); // 'NBA7'
  // Use top 180 most recognizable players first so questions feel sharp & fun
  const featured = players.slice(0, Math.min(200, players.length));

  const PROMPT_TEMPLATES: readonly ((a: string, b: string, attrLabel: string) => string)[] = [
    (a, b, attrLabel) => `Between ${a} and ${b}, who has the higher ${attrLabel.replace(/ rating$/, '')} rating in NBA 2K27?`,
    (a, b, attrLabel) => `Between ${a} and ${b}, which player grades stronger in ${attrLabel}?`,
    (a, b, attrLabel) => `Between ${a} and ${b}, who holds the edge in ${attrLabel} according to 2K27 ratings?`,
    (a, b, attrLabel) => `Between ${a} and ${b}, which NBA player boasts the better ${attrLabel} score?`,
  ];

  const needEasy = () => pools.EASY.length < PER_DIFFICULTY_CAPS.EASY;
  const needMed = () => pools.MEDIUM.length < PER_DIFFICULTY_CAPS.MEDIUM;
  const needHard = () => pools.HARD.length < PER_DIFFICULTY_CAPS.HARD;

  // Sweep player pairs across randomized attribute order until ALL three pools hit exact cap
  const totalPairs = featured.length * (featured.length - 1);
  // Pre-build deterministic index list of (i, j) pairs where i < j
  const pairIndices: Array<[number, number]> = [];
  for (let i = 0; i < featured.length; i++) {
    for (let j = i + 1; j < featured.length; j++) {
      pairIndices.push([i, j]);
    }
  }
  // Shuffle pairs deterministically for great player variety across the entire bank
  for (let k = pairIndices.length - 1; k > 0; k--) {
    const r = Math.floor(rand() * (k + 1));
    const tmp = pairIndices[k];
    pairIndices[k] = pairIndices[r];
    pairIndices[r] = tmp;
  }

  let attrCursor = 0;
  const passCount = Math.min(ATTRIBUTE_DEFS.length, 28);
  for (let pass = 0; pass < passCount && (needEasy() || needMed() || needHard()); pass++) {
    for (let pi = 0; pi < pairIndices.length && (needEasy() || needMed() || needHard()); pi++) {
      const [i, j] = pairIndices[pi];
      const p1 = featured[i];
      const p2 = featured[j];
      const attr = ATTRIBUTE_DEFS[(pass * 7 + pi + attrCursor) % ATTRIBUTE_DEFS.length];
      attrCursor += 1;

      const v1 = p1.attributes[attr.key];
      const v2 = p2.attributes[attr.key];
      if (typeof v1 !== 'number' || typeof v2 !== 'number') continue;
      const gap = Math.abs(v1 - v2);
      if (gap < 4) continue;

      const winner = v1 > v2 ? p1 : p2;
      const loser = v1 > v2 ? p2 : p1;
      const wVal = Math.max(v1, v2);
      const lVal = Math.min(v1, v2);

      let diff: TriviaDifficulty;
      if (gap >= 18) diff = 'EASY';
      else if (gap >= 10) diff = 'MEDIUM';
      else diff = 'HARD';

      // Once a bucket reaches its exact cap, skip rather than distort difficulty labels
      if (diff === 'EASY' && !needEasy()) continue;
      if (diff === 'MEDIUM' && !needMed()) continue;
      if (diff === 'HARD' && !needHard()) continue;

      // Randomly orient A vs B order for fairness
      const first = (pi + pass) % 2 === 0 ? p1 : p2;
      const second = first === p1 ? p2 : p1;
      const template = PROMPT_TEMPLATES[(pi + pass) % PROMPT_TEMPLATES.length];
      const prompt = template(first.name, second.name, attr.label);

      tryAdd({
        category: attr.category,
        difficulty: diff,
        answerKind: 'PLAYER',
        prompt,
        correctAnswer: winner.name,
        acceptedAliases: getPairSafeAliases(winner.name, loser.name),
        hint: `Plays for the ${winner.team} (${winner.positions.join('/')}).`,
        explanation: `${winner.name} (${wVal}) edges ${loser.name} (${lVal}) by ${gap} points in ${attr.label}.`,
      });
    }
  }

  // Safety sweep using full player pool if any bucket is still shy of its cap
  if (needEasy() || needMed() || needHard()) {
    const ext = players.slice(0, Math.min(340, players.length));
    for (let i = 0; i < ext.length && (needEasy() || needMed() || needHard()); i++) {
      for (let j = i + 1; j < ext.length && (needEasy() || needMed() || needHard()); j++) {
        const p1 = ext[i];
        const p2 = ext[j];
        const attr = ATTRIBUTE_DEFS[(i * 11 + j * 3) % ATTRIBUTE_DEFS.length];
        const v1 = p1.attributes[attr.key];
        const v2 = p2.attributes[attr.key];
        if (typeof v1 !== 'number' || typeof v2 !== 'number') continue;
        const gap = Math.abs(v1 - v2);
        if (gap < 4) continue;

        let diff: TriviaDifficulty;
        if (gap >= 18) diff = 'EASY';
        else if (gap >= 10) diff = 'MEDIUM';
        else diff = 'HARD';

        if (pools[diff].length >= PER_DIFFICULTY_CAPS[diff]) continue;
        const winner = v1 > v2 ? p1 : p2;
        const loser = v1 > v2 ? p2 : p1;
        const wVal = Math.max(v1, v2);
        const lVal = Math.min(v1, v2);
        const prompt = `Between ${p1.name} and ${p2.name}, who ranks higher in ${attr.label} in NBA 2K27?`;

        tryAdd({
          category: attr.category,
          difficulty: diff,
          answerKind: 'PLAYER',
          prompt,
          correctAnswer: winner.name,
          acceptedAliases: getPairSafeAliases(winner.name, loser.name),
          hint: `${winner.team} · ${winner.positions.join('/')}.`,
          explanation: `${winner.name} (${wVal}) beats ${loser.name} (${lVal}) in ${attr.label}.`,
        });
      }
    }
  }

  void totalPairs;

  // Build lookup indexes
  const all: NbaTriviaQuestion[] = [...pools.EASY, ...pools.MEDIUM, ...pools.HARD];
  const openPools: Record<TriviaDifficulty, NbaTriviaQuestion[]> = {
    EASY: pools.EASY.filter((q) => !TWO_NAMES.test(q.prompt)),
    MEDIUM: pools.MEDIUM.filter((q) => !TWO_NAMES.test(q.prompt)),
    HARD: pools.HARD.filter((q) => !TWO_NAMES.test(q.prompt)),
  };
  const byId = new Map<string, NbaTriviaQuestion>();
  const answersBySpelling = new Map<string, Set<string>>();

  for (const q of all) {
    byId.set(q.id, q);
    for (const sp of [q.correctAnswer, ...q.acceptedAliases]) {
      const k = normalizeNbaTriviaText(sp);
      if (!k) continue;
      let set = answersBySpelling.get(k);
      if (!set) {
        set = new Set<string>();
        answersBySpelling.set(k, set);
      }
      set.add(q.correctAnswer);
    }
  }

  cachedBank = {
    source,
    activePlayersLoaded: players.length,
    all,
    pools,
    openPools,
    byId,
    answersBySpelling,
    recent: [],
  };
  return cachedBank;
}

export function warmNbaTriviaBank(): NbaTriviaBankStats {
  return getNbaTriviaBankStats();
}

export function getNbaTriviaPool(difficulty?: TriviaDifficulty): readonly NbaTriviaQuestion[] {
  const bank = ensureInitialized();
  return difficulty ? bank.pools[difficulty] : bank.all;
}

export function getNbaTriviaQuestionById(id: string): NbaTriviaQuestion | null {
  return ensureInitialized().byId.get(id) ?? null;
}

export function isNbaTriviaAnswerCorrect(
  submittedRaw: string,
  question: NbaTriviaQuestion
): boolean {
  const norm = normalizeNbaTriviaText(submittedRaw);
  if (!norm || norm.length < 2) return false;

  const bank = ensureInitialized();
  const exactTargets = new Set<string>(
    uniqueNormalized([question.correctAnswer, ...question.acceptedAliases])
  );
  if (exactTargets.has(norm)) return true;

  // "Between Jamal Murray and Julius Randle": "Murray" is clear here, even though other players share the name
  const pair = TWO_NAMES.exec(question.prompt);
  if (pair) {
    const [first, second] = pair.slice(1).map((name) => normalizeNbaTriviaText(name).split(' '));
    const [right, wrong] = normalizeNbaTriviaText(question.correctAnswer) === first.join(' ') ? [first, second] : [second, first];
    if (norm.length >= 3 && right.includes(norm) && !wrong.includes(norm)) return true;
  }

  // Strictly reject exact spellings belonging to a different player/team
  const knownOwners = bank.answersBySpelling.get(norm);
  if (knownOwners && !knownOwners.has(question.correctAnswer)) return false;

  // Reject losing player on head-to-head questions
  if (pair) {
    const other = pair.slice(1).find((n) => n !== question.correctAnswer);
    if (other) {
      const normOther = normalizeNbaTriviaText(other);
      if (norm === normOther || (normOther.length >= 6 && levenshtein(norm, normOther) <= 1)) {
        return false;
      }
    }
  }

  // Mild typo tolerance for longer answers
  const canonical = normalizeNbaTriviaText(question.correctAnswer);
  if (canonical.length >= 5) {
    const maxDist = canonical.length >= 12 ? 2 : 1;
    if (levenshtein(norm, canonical) <= maxDist) return true;
  }
  for (const alias of exactTargets) {
    if (alias.length >= 6 && levenshtein(norm, alias) <= 1) return true;
  }
  return false;
}

export function pickNbaTriviaQuestion(
  difficulty: TriviaDifficulty,
  matchUsedIds: Set<string> = new Set(),
  seatUsedIds: Set<string> = new Set()
): NbaTriviaQuestion | null {
  const bank = ensureInitialized();
  const usedAnswers = new Set<string>();
  let lastCategory: string | undefined;
  for (const id of matchUsedIds) {
    const prev = bank.byId.get(id);
    if (prev) {
      usedAnswers.add(prev.correctAnswer);
      lastCategory = prev.category;
    }
  }

  const pickFrom = (list: readonly NbaTriviaQuestion[]): NbaTriviaQuestion | null => {
    if (list.length === 0) return null;
    const recentLimit = Math.min(MAX_RECENT, Math.floor(list.length / 2));
    const recentSet = new Set(bank.recent.slice(-recentLimit));
    const tries = Math.min(80, list.length);
    for (let t = 0; t < tries; t++) {
      const candidate = list[Math.floor(Math.random() * list.length)];
      if (!candidate) continue;
      if (matchUsedIds.has(candidate.id) || seatUsedIds.has(candidate.id)) continue;
      if (recentSet.has(candidate.id)) continue;
      if (usedAnswers.has(candidate.correctAnswer)) continue;
      if (lastCategory && candidate.category === lastCategory) continue;
      return candidate;
    }
    const fallback = list.find((q) => !matchUsedIds.has(q.id) && !seatUsedIds.has(q.id));
    return fallback ?? list[Math.floor(Math.random() * list.length)] ?? null;
  };

  const preferOpen = Math.random() < OPEN_QUESTION_CHANCE && bank.openPools[difficulty].length > 0;
  const chosen =
    (preferOpen ? pickFrom(bank.openPools[difficulty]) : null) ??
    pickFrom(bank.pools[difficulty]);

  if (chosen) {
    bank.recent.push(chosen.id);
    if (bank.recent.length > MAX_RECENT) bank.recent.shift();
  }
  return chosen;
}

export function getNbaTriviaBankStats(): NbaTriviaBankStats {
  const bank = ensureInitialized();
  const categories: Record<string, number> = {};
  const byAnswerKind: Record<TriviaAnswerKind, number> = { PLAYER: 0, TEAM: 0 };
  let curatedCount = 0;

  for (const q of bank.all) {
    categories[q.category] = (categories[q.category] ?? 0) + 1;
    byAnswerKind[q.answerKind] += 1;
    if (q.curated) curatedCount += 1;
  }

  return {
    total: bank.all.length,
    target: NBA_TRIVIA_TARGET_TOTAL,
    source: bank.source,
    activePlayersLoaded: bank.activePlayersLoaded,
    byDifficulty: {
      EASY: bank.pools.EASY.length,
      MEDIUM: bank.pools.MEDIUM.length,
      HARD: bank.pools.HARD.length,
    },
    byAnswerKind,
    curatedCount,
    categories,
  };
}
