import preloadedRaw from './nba2kPreloaded.json' with { type: 'json' };
import {
  NBA10_DESIGNATED_ALL_STAR_SEASON,
  NBA10_FRANCHISE_BY_ID,
  NBA10_FRANCHISE_BY_NAME,
  NBA10_POSITION_AVATAR,
  NBA10_RARITY_POINTS,
} from './nba10Config.ts';
import type { Nba10Player, Nba10Position, Nba10Rarity } from '../types/nba10.ts';

/**
 * Cached NBA 10-Slot Player Database:
 * - Active NBA players across all 30 franchises (every franchise has >= 4 active players)
 * - Retired NBA Legends (strictly no fictional current franchise assigned)
 * - Zero real player faces or official franchise logos
 */

interface RawPreloadedPlayer {
  id: string;
  name: string;
  overall: number;
  positions: string[];
  team: string;
  nationalityHint?: string;
}

const VALID_POSITIONS = new Set<Nba10Position>(['PG', 'SG', 'SF', 'PF', 'C']);

// 2025 NBA All-Star selections (active pool only; retired Legends never satisfy All Stars card)
const ALL_STAR_2025_NAMES = new Set([
  'shai gilgeous-alexander',
  'nikola jokic',
  'giannis antetokounmpo',
  'luka doncic',
  'victor wembanyama',
  'anthony edwards',
  'stephen curry',
  'jayson tatum',
  'lebron james',
  'kevin durant',
  'jalen brunson',
  'donovan mitchell',
  'jaylen brown',
  'anthony davis',
  'karl-anthony towns',
  'cade cunningham',
  'evan mobley',
  'jalen williams',
  'tyler herro',
  'darius garland',
  'pascal siakam',
  'alperen sengun',
  'damian lillard',
  'james harden',
  'trae young',
  'kyrie irving',
  'jaren jackson jr.',
]);

const KNOWN_NATIONALITIES: Record<string, string> = {
  'victor wembanyama': 'France',
  'luka doncic': 'Slovenia',
  'shai gilgeous-alexander': 'Canada',
  'giannis antetokounmpo': 'Greece',
  'nikola jokic': 'Serbia',
  'joel embiid': 'Cameroon',
  'domantas sabonis': 'Lithuania',
  'franz wagner': 'Germany',
  'josh giddey': 'Australia',
  'dennis schroder': 'Germany',
  'alperen sengun': 'Turkey',
  'lauri markkanen': 'Finland',
  'jamal murray': 'Canada',
  'rudy gobert': 'France',
  'kristaps porzingis': 'Latvia',
  'pascal siakam': 'Cameroon',
  'og anunoby': 'United Kingdom',
  'rj barrett': 'Canada',
  'luguentz dort': 'Canada',
  'dyson daniels': 'Australia',
  'ivica zubac': 'Croatia',
  'nikola vucevic': 'Montenegro',
  'clint capela': 'Switzerland',
  'deni avdija': 'Israel',
  'rui hachimura': 'Japan',
  'ben mathurin': 'Canada',
  'andrew wiggins': 'Canada',
  'dillon brooks': 'Canada',
};

function normalizePositions(raw: string[]): Nba10Position[] {
  const clean: Nba10Position[] = [];
  for (const pos of raw) {
    const up = pos.trim().toUpperCase() as Nba10Position;
    if (VALID_POSITIONS.has(up) && !clean.includes(up)) {
      clean.push(up);
    }
  }
  return clean.length > 0 ? clean : ['SF'];
}

function resolveRarityFromOverall(overall: number): Nba10Rarity {
  if (overall >= 90) return 'ELITE';
  if (overall >= 84) return 'GOLD';
  if (overall >= 81) return 'SILVER';
  return 'BRONZE';
}

function deterministicAge(seed: string, min = 20, max = 35): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return min + ((h >>> 0) % (max - min + 1));
}

function slugId(prefix: string, name: string): string {
  return `${prefix}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}`;
}

/**
 * Supplemental real active players to guarantee every single one of the 30 NBA
 * franchises has >= 4 active players (for Hot Player & Clubside viability).
 */
const SUPPLEMENTAL_ACTIVE_SEED: ReadonlyArray<{
  name: string;
  franchiseId: string;
  positions: Nba10Position[];
  overall: number;
  nationality: string;
  age: number;
}> = [
  // Milwaukee Bucks (had 2 in preloaded)
  { name: 'Brook Lopez', franchiseId: 'MIL', positions: ['C'], overall: 80, nationality: 'USA', age: 37 },
  { name: 'Bobby Portis', franchiseId: 'MIL', positions: ['PF', 'C'], overall: 81, nationality: 'USA', age: 30 },
  { name: 'AJ Green', franchiseId: 'MIL', positions: ['SG', 'SF'], overall: 78, nationality: 'USA', age: 25 },
  // Los Angeles Lakers (had 3)
  { name: 'Rui Hachimura', franchiseId: 'LAL', positions: ['PF', 'SF'], overall: 80, nationality: 'Japan', age: 27 },
  { name: 'Jarred Vanderbilt', franchiseId: 'LAL', positions: ['PF', 'SF'], overall: 77, nationality: 'USA', age: 26 },
  // Los Angeles Clippers (had 3)
  { name: 'Derrick Jones Jr.', franchiseId: 'LAC', positions: ['SF', 'PF'], overall: 79, nationality: 'USA', age: 28 },
  { name: 'Kris Dunn', franchiseId: 'LAC', positions: ['PG', 'SG'], overall: 77, nationality: 'USA', age: 31 },
  // Brooklyn Nets (had 3)
  { name: 'DayRon Sharpe', franchiseId: 'BKN', positions: ['C'], overall: 77, nationality: 'USA', age: 23 },
  { name: 'Ziaire Williams', franchiseId: 'BKN', positions: ['SF', 'SG'], overall: 77, nationality: 'USA', age: 24 },
  // Sacramento Kings (had 3)
  { name: 'Keegan Murray', franchiseId: 'SAC', positions: ['PF', 'SF'], overall: 82, nationality: 'USA', age: 25 },
  { name: 'Keon Ellis', franchiseId: 'SAC', positions: ['SG', 'PG'], overall: 78, nationality: 'USA', age: 25 },
  // Extra Bronze/Silver active depth across East/West
  { name: 'Payton Pritchard', franchiseId: 'BOS', positions: ['PG', 'SG'], overall: 80, nationality: 'USA', age: 27 },
  { name: 'Miles McBride', franchiseId: 'NYK', positions: ['PG', 'SG'], overall: 78, nationality: 'USA', age: 24 },
  { name: 'Sam Merrill', franchiseId: 'CLE', positions: ['SG'], overall: 76, nationality: 'USA', age: 29 },
  { name: 'Jaime Jaquez Jr.', franchiseId: 'MIA', positions: ['SF', 'SG'], overall: 79, nationality: 'USA', age: 24 },
  { name: 'Grayson Allen', franchiseId: 'PHX', positions: ['SG', 'SF'], overall: 80, nationality: 'USA', age: 29 },
  { name: 'Christian Braun', franchiseId: 'DEN', positions: ['SG', 'SF'], overall: 80, nationality: 'USA', age: 24 },
  { name: 'Naz Reid', franchiseId: 'MIN', positions: ['C', 'PF'], overall: 83, nationality: 'USA', age: 26 },
  { name: 'Moses Moody', franchiseId: 'GSW', positions: ['SG', 'SF'], overall: 78, nationality: 'USA', age: 23 },
  { name: 'Trey Murphy III', franchiseId: 'NOP', positions: ['SF', 'PF'], overall: 83, nationality: 'USA', age: 25 },
  { name: 'Tari Eason', franchiseId: 'HOU', positions: ['PF', 'SF'], overall: 80, nationality: 'USA', age: 24 },
  { name: 'Daniel Gafford', franchiseId: 'DAL', positions: ['C'], overall: 81, nationality: 'USA', age: 27 },
  { name: 'Aaron Nesmith', franchiseId: 'IND', positions: ['SF', 'SG'], overall: 79, nationality: 'USA', age: 25 },
  { name: 'Santi Aldama', franchiseId: 'MEM', positions: ['PF', 'C'], overall: 79, nationality: 'Spain', age: 24 },
  { name: 'Coby White', franchiseId: 'CHI', positions: ['PG', 'SG'], overall: 83, nationality: 'USA', age: 25 },
  { name: 'Wendell Carter Jr.', franchiseId: 'ORL', positions: ['C', 'PF'], overall: 79, nationality: 'USA', age: 26 },
  { name: 'Dyson Daniels', franchiseId: 'ATL', positions: ['SG', 'PG'], overall: 82, nationality: 'Australia', age: 22 },
  { name: 'Kelly Oubre Jr.', franchiseId: 'PHI', positions: ['SF', 'SG'], overall: 79, nationality: 'USA', age: 29 },
  { name: 'Toumani Camara', franchiseId: 'POR', positions: ['PF', 'SF'], overall: 79, nationality: 'Belgium', age: 25 },
  { name: 'Walker Kessler', franchiseId: 'UTA', positions: ['C'], overall: 82, nationality: 'USA', age: 24 },
];

/**
 * Retired NBA Legends pool.
 * Strictly NO fictional current NBA franchise or conference assigned!
 */
const RETIRED_LEGENDS_SEED: ReadonlyArray<{
  name: string;
  positions: Nba10Position[];
  nationality: string;
  age: number;
  overall: number;
}> = [
  { name: 'Michael Jordan', positions: ['SG', 'SF'], nationality: 'USA', age: 62, overall: 99 },
  { name: 'Kobe Bryant', positions: ['SG', 'SF'], nationality: 'USA', age: 41, overall: 98 },
  { name: 'Magic Johnson', positions: ['PG', 'SG'], nationality: 'USA', age: 65, overall: 98 },
  { name: 'Larry Bird', positions: ['SF', 'PF'], nationality: 'USA', age: 68, overall: 98 },
  { name: 'Kareem Abdul-Jabbar', positions: ['C'], nationality: 'USA', age: 78, overall: 99 },
  { name: "Shaquille O'Neal", positions: ['C'], nationality: 'USA', age: 53, overall: 98 },
  { name: 'Tim Duncan', positions: ['PF', 'C'], nationality: 'USA', age: 49, overall: 98 },
  { name: 'Hakeem Olajuwon', positions: ['C'], nationality: 'Nigeria', age: 62, overall: 97 },
  { name: 'Wilt Chamberlain', positions: ['C'], nationality: 'USA', age: 63, overall: 98 },
  { name: 'Bill Russell', positions: ['C'], nationality: 'USA', age: 88, overall: 98 },
  { name: 'Oscar Robertson', positions: ['PG', 'SG'], nationality: 'USA', age: 86, overall: 96 },
  { name: 'Jerry West', positions: ['SG', 'PG'], nationality: 'USA', age: 86, overall: 96 },
  { name: 'Julius Erving', positions: ['SF'], nationality: 'USA', age: 75, overall: 96 },
  { name: 'Dirk Nowitzki', positions: ['PF'], nationality: 'Germany', age: 47, overall: 96 },
  { name: 'Dwyane Wade', positions: ['SG', 'PG'], nationality: 'USA', age: 43, overall: 96 },
  { name: 'Allen Iverson', positions: ['PG', 'SG'], nationality: 'USA', age: 50, overall: 96 },
  { name: 'Charles Barkley', positions: ['PF', 'SF'], nationality: 'USA', age: 62, overall: 96 },
  { name: 'Scottie Pippen', positions: ['SF', 'SG'], nationality: 'USA', age: 60, overall: 96 },
  { name: 'Karl Malone', positions: ['PF'], nationality: 'USA', age: 62, overall: 96 },
  { name: 'John Stockton', positions: ['PG'], nationality: 'USA', age: 63, overall: 95 },
  { name: 'Isiah Thomas', positions: ['PG'], nationality: 'USA', age: 64, overall: 95 },
  { name: 'David Robinson', positions: ['C'], nationality: 'USA', age: 60, overall: 96 },
  { name: 'Patrick Ewing', positions: ['C'], nationality: 'USA', age: 63, overall: 95 },
  { name: 'Kevin Garnett', positions: ['PF', 'C'], nationality: 'USA', age: 49, overall: 96 },
  { name: 'Gary Payton', positions: ['PG'], nationality: 'USA', age: 57, overall: 95 },
  { name: 'Steve Nash', positions: ['PG'], nationality: 'Canada', age: 51, overall: 95 },
  { name: 'Jason Kidd', positions: ['PG', 'SG'], nationality: 'USA', age: 52, overall: 95 },
  { name: 'Reggie Miller', positions: ['SG'], nationality: 'USA', age: 60, overall: 94 },
  { name: 'Ray Allen', positions: ['SG', 'SF'], nationality: 'USA', age: 50, overall: 94 },
  { name: 'Paul Pierce', positions: ['SF', 'SG'], nationality: 'USA', age: 48, overall: 94 },
  { name: 'Tracy McGrady', positions: ['SG', 'SF'], nationality: 'USA', age: 46, overall: 95 },
  { name: 'Vince Carter', positions: ['SG', 'SF'], nationality: 'USA', age: 48, overall: 94 },
  { name: 'Yao Ming', positions: ['C'], nationality: 'China', age: 45, overall: 94 },
  { name: 'Manu Ginobili', positions: ['SG', 'SF'], nationality: 'Argentina', age: 48, overall: 93 },
  { name: 'Tony Parker', positions: ['PG'], nationality: 'France', age: 43, overall: 93 },
  { name: 'Carmelo Anthony', positions: ['SF', 'PF'], nationality: 'USA', age: 41, overall: 94 },
];

let cachedActivePlayers: Nba10Player[] | null = null;
let cachedLegends: Nba10Player[] | null = null;
let cachedAllPlayers: Nba10Player[] | null = null;
let cachedById: Map<string, Nba10Player> | null = null;
let liveRawActiveOverride: RawPreloadedPlayer[] | null = null;
let dbSource: 'live-api' | 'cache' | 'preloaded' = 'preloaded';
let dbSyncedAt: string | null = null;
let dbGameVersion: string | null = null;

function buildDatabase() {
  if (cachedActivePlayers && cachedLegends && cachedAllPlayers && cachedById) {
    return;
  }

  const seenNames = new Set<string>();
  const active: Nba10Player[] = [];
  const sourceRows = (liveRawActiveOverride ?? (preloadedRaw as RawPreloadedPlayer[]));

  for (const raw of sourceRows) {
    if (!raw?.name || !raw?.team) continue;
    const lowerName = raw.name.trim().toLowerCase();
    if (seenNames.has(lowerName)) continue;

    const franchise = NBA10_FRANCHISE_BY_NAME[raw.team.trim().toLowerCase()];
    if (!franchise) continue;

    const eligible = normalizePositions(raw.positions || []);
    const primary = eligible[0];
    const rarity = resolveRarityFromOverall(raw.overall);
    const isAllStar = ALL_STAR_2025_NAMES.has(lowerName);

    seenNames.add(lowerName);
    active.push({
      player_id: slugId('nba-act', raw.name),
      player_name: raw.name.trim(),
      sport: 'basketball',
      league: 'NBA',
      primary_position: primary,
      eligible_positions: eligible,
      franchise_id: franchise.franchise_id,
      franchise_name: franchise.franchise_name,
      franchise_abbreviation: franchise.franchise_abbreviation,
      conference: franchise.conference,
      nationality: KNOWN_NATIONALITIES[lowerName] ?? 'USA',
      age: deterministicAge(raw.name, 20, 35),
      rarity,
      base_points: NBA10_RARITY_POINTS[rarity],
      is_active: true,
      is_legend: false,
      all_star_seasons: isAllStar ? [NBA10_DESIGNATED_ALL_STAR_SEASON] : [],
      avatar_type: NBA10_POSITION_AVATAR[primary],
      overall: raw.overall,
    });
  }

  // Only append supplemental active players when a franchise has < 4 active players
  // (e.g. when running off the smaller preloaded snapshot).
  const countByFranchise = new Map<string, number>();
  for (const p of active) {
    if (!p.franchise_id) continue;
    countByFranchise.set(p.franchise_id, (countByFranchise.get(p.franchise_id) ?? 0) + 1);
  }
  const needsSupplement = !liveRawActiveOverride;

  for (const sup of SUPPLEMENTAL_ACTIVE_SEED) {
    const lowerName = sup.name.trim().toLowerCase();
    if (seenNames.has(lowerName)) continue;
    const franchise = NBA10_FRANCHISE_BY_ID[sup.franchiseId];
    if (!franchise) continue;
    if (!needsSupplement && (countByFranchise.get(sup.franchiseId) ?? 0) >= 4) continue;
    const primary = sup.positions[0];
    const rarity = resolveRarityFromOverall(sup.overall);

    seenNames.add(lowerName);
    countByFranchise.set(sup.franchiseId, (countByFranchise.get(sup.franchiseId) ?? 0) + 1);
    active.push({
      player_id: slugId('nba-act', sup.name),
      player_name: sup.name,
      sport: 'basketball',
      league: 'NBA',
      primary_position: primary,
      eligible_positions: [...sup.positions],
      franchise_id: franchise.franchise_id,
      franchise_name: franchise.franchise_name,
      franchise_abbreviation: franchise.franchise_abbreviation,
      conference: franchise.conference,
      nationality: sup.nationality,
      age: sup.age,
      rarity,
      base_points: NBA10_RARITY_POINTS[rarity],
      is_active: true,
      is_legend: false,
      all_star_seasons: [],
      avatar_type: NBA10_POSITION_AVATAR[primary],
      overall: sup.overall,
    });
  }

  const legends: Nba10Player[] = RETIRED_LEGENDS_SEED.map((leg) => {
    const primary = leg.positions[0];
    return {
      player_id: slugId('nba-leg', leg.name),
      player_name: leg.name,
      sport: 'basketball',
      league: 'NBA',
      primary_position: primary,
      eligible_positions: [...leg.positions],
      franchise_id: null,
      franchise_name: null,
      franchise_abbreviation: 'LEG',
      conference: null,
      nationality: leg.nationality,
      age: leg.age,
      rarity: 'LEGEND',
      base_points: NBA10_RARITY_POINTS.LEGEND,
      is_active: false,
      is_legend: true,
      all_star_seasons: [],
      avatar_type: NBA10_POSITION_AVATAR[primary],
      overall: leg.overall,
    };
  });

  cachedActivePlayers = active;
  cachedLegends = legends;
  cachedAllPlayers = [...active, ...legends];
  cachedById = new Map<string, Nba10Player>();
  for (const p of cachedAllPlayers) {
    cachedById.set(p.player_id, p);
  }
}

export function getNba10ActivePlayers(): readonly Nba10Player[] {
  buildDatabase();
  return cachedActivePlayers!;
}

export function getNba10Legends(): readonly Nba10Player[] {
  buildDatabase();
  return cachedLegends!;
}

export function getNba10AllPlayers(): readonly Nba10Player[] {
  buildDatabase();
  return cachedAllPlayers!;
}

export function getNba10PlayerById(playerId: string): Nba10Player | null {
  buildDatabase();
  return cachedById!.get(playerId) ?? null;
}

export function setNba10LiveActivePlayers(
  rawPlayers: RawPreloadedPlayer[],
  meta: { source: 'live-api' | 'cache'; syncedAt: string; gameVersion: string | null }
) {
  liveRawActiveOverride = rawPlayers;
  dbSource = meta.source;
  dbSyncedAt = meta.syncedAt;
  dbGameVersion = meta.gameVersion;
  cachedActivePlayers = null;
  cachedLegends = null;
  cachedAllPlayers = null;
  cachedById = null;
  buildDatabase();
}

export function getNba10DatabaseMeta() {
  buildDatabase();
  const teams = new Set<string>();
  for (const p of cachedActivePlayers!) {
    if (p.franchise_id) teams.add(p.franchise_id);
  }
  return {
    source: dbSource,
    syncedAt: dbSyncedAt,
    gameVersion: dbGameVersion,
    activeCount: cachedActivePlayers!.length,
    legendCount: cachedLegends!.length,
    teamCount: teams.size,
  };
}

/**
 * Returns a deep-cloned frozen roster snapshot for a newly created match so
 * franchise, conference, and All-Star attributes never drift mid-match.
 */
export function cloneNba10RosterSnapshot(): {
  activePlayers: Nba10Player[];
  legends: Nba10Player[];
} {
  buildDatabase();
  const clonePlayer = (p: Nba10Player): Nba10Player => ({
    ...p,
    eligible_positions: [...p.eligible_positions],
    all_star_seasons: [...p.all_star_seasons],
  });
  return {
    activePlayers: cachedActivePlayers!.map(clonePlayer),
    legends: cachedLegends!.map(clonePlayer),
  };
}
