import {
  NFL11_DESIGNATED_PRO_BOWL_SEASON,
  NFL11_FRANCHISE_BY_ID,
  NFL11_POSITION_AVATAR,
  NFL11_RARITY_POINTS,
  NFL11_TEAM_CODE_ALIASES,
  mapRawNflPosition,
} from './nfl11Config.ts';
import type { Nfl11Player, Nfl11Position, Nfl11Rarity } from '../types/nfl11.ts';

/**
 * Isolated NFL Starting 11 Player Database.
 * - Populated dynamically on the server from Big Balls Sports Data (.data/nfl_live_db.json)
 * - Keeps all 36 retired NFL Legends strictly separate with null franchise/conference/division
 * - Zero real player faces or official NFL logos
 */

export interface RawNflRosterInput {
  player_id: string;
  player_name: string;
  team: string;
  position: string;
  depth_chart_position?: string | null;
  jersey_number?: number | null;
  status?: string;
  years_exp?: number | null;
}

// Verified elite NFL superstars & 2025 Pro Bowl selections (active names, normalized lowercase)
const ELITE_PLAYER_NAMES = new Set([
  'patrick mahomes', 'josh allen', 'lamar jackson', 'joe burrow', 'jared goff', 'jayden daniels',
  'jalen hurts', 'dak prescott', 'justin herbert',
  'saquon barkley', 'derrick henry', 'jahmyr gibbs', 'bijan robinson', 'christian mccaffrey', 'josh jacobs',
  "ja'marr chase", 'justin jefferson', 'ceedee lamb', 'amon-ra st. brown', 'a.j. brown', 'tyreek hill', 'puka nacua', 'malik nabers',
  'george kittle', 'brock bowers', 'travis kelce', 'trey mcbride', 'sam laporta',
  'myles garrett', 't.j. watt', 'micah parsons', 'dexter lawrence', 'chris jones', 'nick bosa', 'maxx crosby', 'aidan hutchinson', 'trey hendrickson', 'jalen carter',
  'fred warner', 'roquan smith', 'zack baun', 'bobby wagner', 'patrick queen',
  'patrick surtain ii', 'pat surtain ii', 'sauce gardner', 'derek stingley jr.', 'jaylon johnson', 'trent mcduffie', 'devon witherspoon', 'christian gonzalez',
  'kyle hamilton', 'xavier mckinney', 'derwin james', 'jessie bates iii', 'antoine winfield jr.', 'budda baker', 'kerby joseph',
  'brandon aubrey', 'chris boswell', 'jake bates', 'cameron dicker', 'harrison butker',
]);

const PRO_BOWL_2025_NAMES = new Set([
  'patrick mahomes', 'josh allen', 'lamar jackson', 'joe burrow', 'jared goff', 'jayden daniels', 'sam darnold',
  'saquon barkley', 'derrick henry', 'jahmyr gibbs', 'josh jacobs', 'jonathan taylor', 'joe mixon',
  "ja'marr chase", 'justin jefferson', 'ceedee lamb', 'amon-ra st. brown', 'terry mclaurin', 'nico collins', 'jerry jeudy', 'brian thomas jr.',
  'brock bowers', 'travis kelce', 'george kittle', 'trey mcbride',
  'myles garrett', 'trey hendrickson', 'maxx crosby', 'chris jones', 'dexter lawrence', 'nick bosa', 'jared verse', 'rashan gary',
  'roquan smith', 'zack baun', 'fred warner', 'nik bonitto', 't.j. watt', 'andrew van ginkel', 'frankie luvu',
  'patrick surtain ii', 'pat surtain ii', 'derek stingley jr.', 'marlon humphrey', 'denzel ward', 'jaylon johnson', 'devon witherspoon', 'byron murphy jr.',
  'kyle hamilton', 'derwin james', 'minkah fitzpatrick', 'xavier mckinney', 'budda baker', 'brian branch',
  'chris boswell', 'brandon aubrey',
]);

const GOLD_VETERAN_EXP_THRESHOLD = 4;

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function resolveRarity(
  lowerName: string,
  yearsExp: number | null | undefined,
  seed: string
): { rarity: Nfl11Rarity; overall: number } {
  if (ELITE_PLAYER_NAMES.has(lowerName)) {
    return { rarity: 'ELITE', overall: 90 + (deterministicHash(seed) % 9) };
  }
  if (PRO_BOWL_2025_NAMES.has(lowerName)) {
    return { rarity: 'GOLD', overall: 86 + (deterministicHash(seed) % 4) };
  }
  const exp = typeof yearsExp === 'number' && Number.isFinite(yearsExp) ? yearsExp : 2;
  const h = deterministicHash(seed) % 100;
  if (exp >= GOLD_VETERAN_EXP_THRESHOLD && h < 36) {
    return { rarity: 'GOLD', overall: 84 + (h % 5) };
  }
  if (exp >= 2 && h < 66) {
    return { rarity: 'SILVER', overall: 78 + (h % 6) };
  }
  return { rarity: 'BRONZE', overall: 68 + (h % 10) };
}

/**
 * Retired NFL Legends Pool (all 9 Starting 11 positions represented).
 * Strictly NO fictional current franchise, conference, or division!
 */
const RETIRED_NFL_LEGENDS_SEED: ReadonlyArray<{
  name: string;
  position: Nfl11Position;
  nationality: string;
  age: number;
  overall: number;
}> = [
  // QBs
  { name: 'Tom Brady', position: 'QB', nationality: 'USA', age: 48, overall: 99 },
  { name: 'Jerry Rice', position: 'WR', nationality: 'USA', age: 63, overall: 99 },
  { name: 'Joe Montana', position: 'QB', nationality: 'USA', age: 69, overall: 98 },
  { name: 'Peyton Manning', position: 'QB', nationality: 'USA', age: 49, overall: 98 },
  { name: 'Dan Marino', position: 'QB', nationality: 'USA', age: 64, overall: 97 },
  { name: 'Drew Brees', position: 'QB', nationality: 'USA', age: 46, overall: 96 },
  // RBs
  { name: 'Barry Sanders', position: 'RB', nationality: 'USA', age: 57, overall: 99 },
  { name: 'Walter Payton', position: 'RB', nationality: 'USA', age: 45, overall: 98 },
  { name: 'Jim Brown', position: 'RB', nationality: 'USA', age: 87, overall: 98 },
  { name: 'Emmitt Smith', position: 'RB', nationality: 'USA', age: 56, overall: 97 },
  { name: 'LaDainian Tomlinson', position: 'RB', nationality: 'USA', age: 46, overall: 97 },
  { name: 'Adrian Peterson', position: 'RB', nationality: 'USA', age: 40, overall: 96 },
  // WRs
  { name: 'Randy Moss', position: 'WR', nationality: 'USA', age: 48, overall: 98 },
  { name: 'Calvin Johnson', position: 'WR', nationality: 'USA', age: 40, overall: 97 },
  { name: 'Terrell Owens', position: 'WR', nationality: 'USA', age: 52, overall: 96 },
  { name: 'Larry Fitzgerald', position: 'WR', nationality: 'USA', age: 42, overall: 96 },
  { name: 'Steve Largent', position: 'WR', nationality: 'USA', age: 71, overall: 94 },
  // TEs
  { name: 'Tony Gonzalez', position: 'TE', nationality: 'USA', age: 49, overall: 98 },
  { name: 'Rob Gronkowski', position: 'TE', nationality: 'USA', age: 36, overall: 97 },
  { name: 'Antonio Gates', position: 'TE', nationality: 'USA', age: 45, overall: 96 },
  { name: 'Shannon Sharpe', position: 'TE', nationality: 'USA', age: 57, overall: 95 },
  // DL
  { name: 'Reggie White', position: 'DL', nationality: 'USA', age: 43, overall: 99 },
  { name: 'Aaron Donald', position: 'DL', nationality: 'USA', age: 34, overall: 98 },
  { name: 'Bruce Smith', position: 'DL', nationality: 'USA', age: 62, overall: 97 },
  { name: 'J.J. Watt', position: 'DL', nationality: 'USA', age: 36, overall: 96 },
  // LB
  { name: 'Lawrence Taylor', position: 'LB', nationality: 'USA', age: 66, overall: 99 },
  { name: 'Ray Lewis', position: 'LB', nationality: 'USA', age: 50, overall: 98 },
  { name: 'Luke Kuechly', position: 'LB', nationality: 'USA', age: 34, overall: 96 },
  { name: 'Brian Urlacher', position: 'LB', nationality: 'USA', age: 47, overall: 96 },
  // CB
  { name: 'Deion Sanders', position: 'CB', nationality: 'USA', age: 58, overall: 99 },
  { name: 'Darrelle Revis', position: 'CB', nationality: 'USA', age: 40, overall: 97 },
  { name: 'Charles Woodson', position: 'CB', nationality: 'USA', age: 49, overall: 97 },
  // S
  { name: 'Ed Reed', position: 'S', nationality: 'USA', age: 47, overall: 98 },
  { name: 'Ronnie Lott', position: 'S', nationality: 'USA', age: 66, overall: 98 },
  { name: 'Troy Polamalu', position: 'S', nationality: 'USA', age: 44, overall: 97 },
  // K
  { name: 'Adam Vinatieri', position: 'K', nationality: 'USA', age: 52, overall: 96 },
];

function slugId(prefix: string, name: string): string {
  return `${prefix}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}`;
}

let cachedActivePlayers: Nfl11Player[] = [];
let cachedLegends: Nfl11Player[] | null = null;
let cachedSource: 'live-api' | 'cache' | 'uninitialized' = 'uninitialized';
let cachedSyncedAt: string | null = null;
let cachedSeason = 2026;

function buildLegends(): Nfl11Player[] {
  if (cachedLegends) return cachedLegends;
  cachedLegends = RETIRED_NFL_LEGENDS_SEED.map((leg) => ({
    player_id: slugId('nfl-leg', leg.name),
    player_name: leg.name,
    sport: 'american_football',
    league: 'NFL',
    primary_position: leg.position,
    eligible_positions: [leg.position],
    franchise_id: null,
    franchise_name: null,
    franchise_abbreviation: 'LEG',
    conference: null,
    division: null,
    age: leg.age,
    nationality: leg.nationality,
    rarity: 'LEGEND',
    base_points: NFL11_RARITY_POINTS.LEGEND,
    is_active: false,
    is_legend: true,
    pro_bowl_seasons: [],
    avatar_type: NFL11_POSITION_AVATAR[leg.position],
    overall: leg.overall,
  }));
  return cachedLegends;
}

/**
 * Ingests live verified NFL roster rows (strictly active players mapped to the
 * 9 Starting 11 roles and 32 official NFL franchises).
 */
export function setNfl11LiveActivePlayers(
  rawRows: readonly RawNflRosterInput[],
  meta: { source: 'live-api' | 'cache'; season: number; syncedAt: string }
) {
  const seenIds = new Set<string>();
  const built: Nfl11Player[] = [];

  for (const row of rawRows) {
    if (!row?.player_id || !row?.player_name || !row?.team) continue;
    // Prefer active roster players (ACT) for the competitive Starting 11 pool.
    const status = (row.status ?? 'ACT').trim().toUpperCase();
    if (status !== 'ACT') continue;

    const rawTeam = row.team.trim().toUpperCase();
    const franchiseCode = NFL11_TEAM_CODE_ALIASES[rawTeam] ?? rawTeam;
    const franchise = NFL11_FRANCHISE_BY_ID[franchiseCode];
    if (!franchise) continue;

    const primaryPos = mapRawNflPosition(row.position, row.depth_chart_position);
    if (!primaryPos) continue; // Skip OL, punters, long snappers, etc.

    const id = `nfl-${row.player_id}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const lowerName = row.player_name.trim().toLowerCase();
    const { rarity, overall } = resolveRarity(lowerName, row.years_exp, row.player_id);
    const isProBowler = PRO_BOWL_2025_NAMES.has(lowerName);
    const exp = typeof row.years_exp === 'number' && Number.isFinite(row.years_exp) ? row.years_exp : 2;
    const approxAge = Math.max(21, Math.min(42, 22 + exp));

    // Support verified dual-position eligibility (e.g., defensive DB listed as both CB and S)
    const eligible: Nfl11Position[] = [primaryPos];
    const rawP = (row.position ?? '').trim().toUpperCase();
    const rawD = (row.depth_chart_position ?? '').trim().toUpperCase();
    if (rawP === 'DB' && (rawD === 'FS' || rawD === 'SS' || rawD === 'S') && !eligible.includes('CB')) {
      eligible.push('CB');
    } else if (rawP === 'DB' && rawD === 'CB' && !eligible.includes('S')) {
      eligible.push('S');
    }

    built.push({
      player_id: id,
      player_name: row.player_name.trim(),
      sport: 'american_football',
      league: 'NFL',
      primary_position: primaryPos,
      eligible_positions: eligible,
      franchise_id: franchise.franchise_id,
      franchise_name: franchise.franchise_name,
      franchise_abbreviation: franchise.franchise_abbreviation,
      conference: franchise.conference,
      division: franchise.division,
      age: approxAge,
      nationality: 'USA',
      rarity,
      base_points: NFL11_RARITY_POINTS[rarity],
      is_active: true,
      is_legend: false,
      pro_bowl_seasons: isProBowler ? [NFL11_DESIGNATED_PRO_BOWL_SEASON] : [],
      avatar_type: NFL11_POSITION_AVATAR[primaryPos],
      overall,
      jersey_number: typeof row.jersey_number === 'number' ? row.jersey_number : null,
    });
  }

  // Sort high-overall stars first so deck/market prioritization is crisp
  built.sort((a, b) => b.overall - a.overall || a.player_name.localeCompare(b.player_name));
  cachedActivePlayers = built;
  cachedSource = meta.source;
  cachedSeason = meta.season;
  cachedSyncedAt = meta.syncedAt;
}

export function getNfl11ActivePlayers(): readonly Nfl11Player[] {
  return cachedActivePlayers;
}

export function getNfl11Legends(): readonly Nfl11Player[] {
  return buildLegends();
}

export function getNfl11DatabaseMeta() {
  const teams = new Set<string>();
  const posCounts: Record<string, number> = {};
  for (const p of cachedActivePlayers) {
    if (p.franchise_id) teams.add(p.franchise_id);
    posCounts[p.primary_position] = (posCounts[p.primary_position] ?? 0) + 1;
  }
  return {
    source: cachedSource,
    season: cachedSeason,
    syncedAt: cachedSyncedAt,
    activeCount: cachedActivePlayers.length,
    legendCount: buildLegends().length,
    teamCount: teams.size,
    posCounts,
  };
}

/**
 * Returns a deep-cloned frozen roster snapshot for a newly created match so
 * franchise, conference, division, and Pro Bowl attributes never drift mid-match.
 */
export function cloneNfl11RosterSnapshot(): {
  activePlayers: Nfl11Player[];
  legends: Nfl11Player[];
} {
  const clonePlayer = (p: Nfl11Player): Nfl11Player => ({
    ...p,
    eligible_positions: [...p.eligible_positions],
    pro_bowl_seasons: [...p.pro_bowl_seasons],
  });
  return {
    activePlayers: cachedActivePlayers.map(clonePlayer),
    legends: buildLegends().map(clonePlayer),
  };
}
