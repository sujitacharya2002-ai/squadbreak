import rawFc27Players from './fc27Players.json' with { type: 'json' };
import rawFc27Legends from './fc27Legends.json' with { type: 'json' };
import type { CardKit } from './showcaseCards.ts';
import { CRICKET_MATCH_CARDS, CRICKET_MATCH_LEGENDS, CRICKET_FORMATIONS } from './cricketMatch.ts';
import {
  EXTENDED_WORLD_LEGENDS,
  RETIRED_INTL_WC_WINNER_EA_IDS,
  WORLD_CUP_RETIRED_INTL_CHAMPIONS,
  isVerifiedWorldCupWinner,
  isWorldCup2026SquadPlayer,
} from './playerMetadata.ts';

export type Position = 'GK' | 'DEF' | 'MID' | 'ATK';
export type CardTier = 'GOLDEN' | 'SILVER' | 'BRONZE' | 'LEGEND';
export type LeagueName =
  | 'World Cup'
  | 'Premier League'
  | 'Serie A'
  | 'La Liga'
  | 'Bundesliga'
  | 'Ligue 1'
  | 'Champions League'
  // Cricket
  | 'International'
  | 'IPL';

export interface RawFc27Record {
  id: number;
  n: string;
  o: number;
  pos: string;
  c: string;
  l: string;
  nat: string;
  ft: string;
  sm: number;
  wf: number;
  stats: [number, number, number, number, number, number];
  ucl?: number;
  ps?: string[];
}

export interface RawFc27LegendRecord extends RawFc27Record {
  cat?: string;
}

export interface PlayerCard {
  variantId: string;
  athleteId: string;
  eaPlayerId?: number;
  name: string;
  nationality: string;
  league: LeagueName;
  domesticLeague: string;
  club: string;
  position: Position;
  fc27Position: string;
  fifaRating: number;
  tier: CardTier;
  points: 10 | 7 | 5 | 3 | 2 | 1;
  preferredFoot: 'Right' | 'Left';
  skillMoves: number;
  weakFoot: number;
  playstyles: string[];
  stats: [number, number, number, number, number, number];
  isChampionsLeague: boolean;
  isLeagueWinnerClub: boolean;
  era: string;
  statTag: string;
  /** NBA and NFL cards: the kit to draw in place of the soccer shirt */
  kit?: CardKit;
}

export interface FormationSpec {
  id: string;
  code: string;
  name: string;
  slots: Record<Position, number>;
  midSubRows?: number[];
  tacticalNote: string;
}

export interface RuleCardSpec {
  id: string;
  title: string;
  category: 'Balance' | 'Country' | 'Diversity' | 'Elite';
  shortTag: string;
  description: string;
  ineligibleLeagues?: LeagueName[];
  bonusPoints: number;
  penaltyPoints: number;
  predicateJson: string;
  evaluate: (squad: PlayerCard[], league?: LeagueName) => { passed: boolean; progress: string };
}

export type GameModeSpec = RuleCardSpec;

export const LEAGUE_HOME_NATION: Record<
  LeagueName,
  { label: string; matches: string[] } | null
> = {
  'World Cup': null,
  'Premier League': { label: 'England', matches: ['England'] },
  'Serie A': { label: 'Italy', matches: ['Italy'] },
  'La Liga': { label: 'Spain', matches: ['Spain'] },
  Bundesliga: { label: 'Germany', matches: ['Germany'] },
  'Ligue 1': { label: 'France', matches: ['France'] },
  'Champions League': null,
  International: null,
  IPL: null,
};

export const DOMESTIC_LEAGUE_HOME_NATIONS: Record<
  string,
  { label: string; shortCode: string; matches: string[] }
> = {
  'Premier League': { label: 'England', shortCode: 'PL', matches: ['England'] },
  'La Liga': { label: 'Spain', shortCode: 'LL', matches: ['Spain'] },
  'Serie A': { label: 'Italy', shortCode: 'SA', matches: ['Italy'] },
  Bundesliga: { label: 'Germany', shortCode: 'BL', matches: ['Germany'] },
  'Ligue 1': { label: 'France', shortCode: 'L1', matches: ['France'] },
  MLS: { label: 'USA', shortCode: 'MLS', matches: ['United States', 'USA'] },
  NWSL: { label: 'USA', shortCode: 'NWSL', matches: ['United States', 'USA'] },
  WSL: { label: 'England', shortCode: 'WSL', matches: ['England'] },
  Eredivisie: { label: 'Netherlands', shortCode: 'ERE', matches: ['Netherlands', 'Holland'] },
  'Liga Portugal': { label: 'Portugal', shortCode: 'POR', matches: ['Portugal'] },
  'Süper Lig': { label: 'Turkey', shortCode: 'TUR', matches: ['Turkey', 'Türkiye'] },
  'ROSHN Saudi League': { label: 'Saudi Arabia', shortCode: 'SPL', matches: ['Saudi Arabia'] },
  Brasileirão: { label: 'Brazil', shortCode: 'BRA', matches: ['Brazil'] },
  'Liga Profesional': { label: 'Argentina', shortCode: 'ARG', matches: ['Argentina'] },
  'Liga MX': { label: 'Mexico', shortCode: 'LMX', matches: ['Mexico'] },
  'Belgian Pro League': { label: 'Belgium', shortCode: 'BEL', matches: ['Belgium'] },
  'Super League Greece': { label: 'Greece', shortCode: 'GRE', matches: ['Greece'] },
  'Scottish Premiership': { label: 'Scotland', shortCode: 'SCO', matches: ['Scotland'] },
};

export function normalizeDomesticLeague(rawLeague?: string | null): string {
  const trimmed = (rawLeague ?? '').trim();
  if (!trimmed) return 'World Cup';
  if (trimmed === 'Serie A Enilive' || trimmed === 'Serie A') return 'Serie A';
  return trimmed;
}

export function getLeagueShortCode(rawLeague?: string | null): string {
  const norm = normalizeDomesticLeague(rawLeague);
  return DOMESTIC_LEAGUE_HOME_NATIONS[norm]?.shortCode ?? norm.slice(0, 3).toUpperCase();
}

export function getHomeDomesticNation(
  card: PlayerCard
): { nationLabel: string; leagueLabel: string } | null {
  if (card.tier === 'LEGEND') return null;
  const leagueLabel = normalizeDomesticLeague(card.domesticLeague);
  const home = DOMESTIC_LEAGUE_HOME_NATIONS[leagueLabel];
  if (!home) return null;
  if (home.matches.includes(card.nationality)) {
    return { nationLabel: home.label, leagueLabel };
  }
  return null;
}

export function isHomeNationPlayer(card: PlayerCard, league: LeagueName): boolean {
  if (card.tier === 'LEGEND') return true;
  const home = LEAGUE_HOME_NATION[league];
  if (home) {
    return (
      normalizeDomesticLeague(card.domesticLeague) === league &&
      home.matches.includes(card.nationality)
    );
  }
  return getHomeDomesticNation(card) !== null;
}

export function evaluateCountryModeSquad(
  squad: PlayerCard[],
  league?: LeagueName
): {
  passed: boolean;
  count: number;
  target: number;
  nationLabel: string;
  leagueLabel: string;
  legendCount: number;
  progress: string;
} {
  const target = 7;
  const legends = squad.filter((c) => c.tier === 'LEGEND').length;
  const resolvedLeague = league ?? 'Premier League';
  const fixedHome = LEAGUE_HOME_NATION[resolvedLeague];

  if (fixedHome) {
    const homePlayers = squad.filter(
      (c) =>
        c.tier !== 'LEGEND' &&
        normalizeDomesticLeague(c.domesticLeague) === resolvedLeague &&
        fixedHome.matches.includes(c.nationality)
    ).length;
    const count = homePlayers + legends;
    return {
      passed: count >= target,
      count,
      target,
      nationLabel: fixedHome.label,
      leagueLabel: resolvedLeague,
      legendCount: legends,
      progress:
        legends > 0
          ? `${count}/${target} ${fixedHome.label} (${legends}L 10P)`
          : `${count}/${target} ${fixedHome.label}`,
    };
  }

  // Multi-league pools (World Cup / Champions League): highest same-nationality home-domestic-league group
  const groupCounts = new Map<string, { nationLabel: string; leagueLabel: string; count: number }>();
  for (const card of squad) {
    const match = getHomeDomesticNation(card);
    if (!match) continue;
    const key = `${match.nationLabel}|${match.leagueLabel}`;
    const existing = groupCounts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      groupCounts.set(key, { ...match, count: 1 });
    }
  }

  let best: { nationLabel: string; leagueLabel: string; count: number } = {
    nationLabel: 'Home Nation',
    leagueLabel: 'Domestic',
    count: 0,
  };
  for (const entry of groupCounts.values()) {
    if (entry.count > best.count) best = entry;
  }

  const total = best.count + legends;
  return {
    passed: total >= target,
    count: total,
    target,
    nationLabel: best.nationLabel,
    leagueLabel: best.leagueLabel,
    legendCount: legends,
    progress:
      best.count > 0
        ? legends > 0
          ? `${total}/${target} ${best.nationLabel} (${getLeagueShortCode(best.leagueLabel)} · ${legends}L)`
          : `${total}/${target} ${best.nationLabel} (${getLeagueShortCode(best.leagueLabel)})`
        : legends > 0
        ? `${total}/${target} Domestic (${legends}L 10P)`
        : `0/${target} Home Domestic`,
  };
}

export function getDistinctFootballLeagues(squad: PlayerCard[]): {
  leagues: string[];
  legendCount: number;
  effectiveCount: number;
} {
  const leagueSet = new Set<string>();
  let legendCount = 0;
  for (const card of squad) {
    if (card.tier === 'LEGEND') {
      legendCount += 1;
      continue;
    }
    const norm = normalizeDomesticLeague(card.domesticLeague);
    if (norm && norm !== 'World Cup' && norm !== 'Champions League') {
      leagueSet.add(norm);
    }
  }
  const leagues = Array.from(leagueSet);
  const effectiveCount = Math.min(Math.max(squad.length, leagues.length), leagues.length + legendCount);
  return { leagues, legendCount, effectiveCount };
}

export type PowerCardKind =
  | 'TWENTY_PTS'
  | 'FIVE_LEGENDS'
  | 'LEGENDARY'
  | 'RULE_BREAK'
  | 'SAVANNAH_SUPREME'
  | 'RISING_SUN'
  | 'EURO_SUPREMACY'
  | 'GLOBAL_ELEVEN'
  | 'AMERICAN_ALLIANCE'
  | 'SUPER_7';

export type ContinentRegion = 'AFRICA' | 'ASIA' | 'EUROPE' | 'AMERICAS' | 'OCEANIA' | 'OTHER';

const AFRICAN_NATIONS = new Set([
  'algeria', 'angola', 'benin', 'botswana', 'burkina faso', 'burundi', 'cameroon',
  'cape verde', 'cape verde islands', 'car', 'central african republic', 'chad', 'comoros',
  'congo', 'congo dr', 'dr congo', "côte d'ivoire", "cote d'ivoire", 'ivory coast',
  'egypt', 'equatorial guinea', 'eritrea', 'eswatini', 'ethiopia', 'gabon', 'gambia',
  'ghana', 'guinea', 'guinea bissau', 'guinea-bissau', 'kenya', 'lesotho', 'liberia', 'libya',
  'madagascar', 'malawi', 'mali', 'mauritania', 'mauritius', 'morocco', 'mozambique',
  'namibia', 'niger', 'nigeria', 'rwanda', 'senegal', 'sierra leone', 'somalia',
  'south africa', 'south sudan', 'sudan', 'tanzania', 'togo', 'tunisia', 'uganda',
  'zambia', 'zimbabwe',
]);

const ASIAN_NATIONS = new Set([
  'afghanistan', 'australia', 'bahrain', 'bangladesh', 'cambodia', 'china', 'china pr',
  'chinese taipei', 'hong kong', 'india', 'indonesia', 'iran', 'ir iran', 'ir persia',
  'iraq', 'japan', 'jordan', 'korea dpr', 'korea republic', 'kuwait', 'kyrgyzstan',
  'laos', 'lebanon', 'malaysia', 'maldives', 'mongolia', 'myanmar', 'nepal', 'oman',
  'pakistan', 'palestine', 'palestinian authority', 'philippines', 'qatar', 'saudi arabia', 'singapore',
  'south korea', 'sri lanka', 'syria', 'taiwan', 'tajikistan', 'thailand',
  'turkmenistan', 'uae', 'united arab emirates', 'uzbekistan', 'vietnam', 'yemen',
]);

const EUROPEAN_NATIONS = new Set([
  'albania', 'andorra', 'armenia', 'austria', 'azerbaijan', 'belarus', 'belgium',
  'bosnia and herzegovina', 'bosnia herzegovina', 'bulgaria', 'croatia', 'cyprus', 'czech republic', 'czechia',
  'denmark', 'england', 'estonia', 'faroe islands', 'finland', 'france', 'fyr macedonia', 'georgia',
  'germany', 'gibraltar', 'greece', 'holland', 'hungary', 'iceland', 'ireland', 'israel',
  'italy', 'kazakhstan', 'kosovo', 'latvia', 'liechtenstein', 'lithuania', 'luxembourg', 'luxemburg',
  'malta', 'moldova', 'montenegro', 'netherlands', 'north macedonia', 'northern ireland',
  'norway', 'poland', 'portugal', 'republic of ireland', 'romania', 'russia', 'san marino',
  'scotland', 'serbia', 'slovakia', 'slovenia', 'spain', 'sweden', 'switzerland',
  'turkey', 'türkiye', 'ukraine', 'wales',
]);

const AMERICAS_NATIONS = new Set([
  'antigua and barbuda', 'argentina', 'aruba', 'bahamas', 'barbados', 'belize', 'bermuda',
  'bolivia', 'brazil', 'canada', 'chile', 'colombia', 'costa rica', 'cuba', 'curaçao',
  'curacao', 'dominica', 'dominican republic', 'ecuador', 'el salvador', 'french guiana',
  'grenada', 'guadeloupe', 'guatemala', 'guyana', 'haiti', 'honduras', 'jamaica',
  'martinique', 'mexico', 'montserrat', 'netherlands antilles', 'nicaragua', 'panama', 'paraguay', 'peru',
  'puerto rico', 'saint kitts and nevis', 'st kitts nevis', 'st. kitts and nevis', 'saint lucia', 'st lucia', 'st. lucia',
  'suriname', 'trinidad and tobago', 'trinidad & tobago', 'united states', 'usa', 'uruguay', 'venezuela',
]);

export function getNationContinent(nationality: string): ContinentRegion {
  const key = nationality.trim().toLowerCase();
  if (AFRICAN_NATIONS.has(key)) return 'AFRICA';
  if (ASIAN_NATIONS.has(key)) return 'ASIA';
  if (EUROPEAN_NATIONS.has(key)) return 'EUROPE';
  if (AMERICAS_NATIONS.has(key)) return 'AMERICAS';
  if (key === 'new zealand' || key === 'fiji' || key === 'tahiti' || key === 'new caledonia') return 'OCEANIA';
  return 'OTHER';
}

export type CardRankKey = 'LEGEND' | 'ELITE' | 'GOLD' | 'SILVER' | 'BRONZE';

export function getCardRankKey(card: PlayerCard): CardRankKey {
  if (card.tier === 'LEGEND') return 'LEGEND';
  if (card.points === 7) return 'ELITE';
  if (card.tier === 'GOLDEN') return 'GOLD';
  if (card.tier === 'SILVER') return 'SILVER';
  return 'BRONZE';
}

export function getMaxSameRankInfo(squad: PlayerCard[]): {
  rank: CardRankKey | null;
  count: number;
} {
  if (squad.length === 0) return { rank: null, count: 0 };
  const counts: Record<CardRankKey, number> = {
    LEGEND: 0,
    ELITE: 0,
    GOLD: 0,
    SILVER: 0,
    BRONZE: 0,
  };
  for (const c of squad) {
    counts[getCardRankKey(c)] += 1;
  }
  let bestRank: CardRankKey = 'GOLD';
  let bestCount = 0;
  (['LEGEND', 'ELITE', 'GOLD', 'SILVER', 'BRONZE'] as CardRankKey[]).forEach((r) => {
    if (counts[r] > bestCount) {
      bestCount = counts[r];
      bestRank = r;
    }
  });
  return { rank: bestRank, count: bestCount };
}

export interface PowerCardSpec {
  id: string;
  kind: PowerCardKind;
  slotCode: string;
  title: string;
  shortRequirement: string;
  bonusPoints?: number;
  requiredClubPlayers: number;
  requiresClubSacrifice: boolean;
  lifecycleHook: 'ON_PRE_DRAW' | 'ON_POST_DRAW' | 'ON_ENDGAME_TRIGGER';
  timingWindow: string;
  status: 'ACTIVE_DESIGN';
  architecturalNote: string;
}

export interface XpLeaderboardEntry {
  playerId: string;
  displayName: string;
  xp: number;
  wins: number;
  matches: number;
}

export const FC27_SOURCE_META = {
  datasetSlug: 'mikedpad/ea-sports-fc27-player-ratings',
  kernelSlug: 'hosseinbadrnezhad/ea-sports-fc27-player-ratings-etl-eda-visualize-mo',
  edition: 'fc27',
  snapshotDate: '2026-10-11',
  totalCsvRows: 10763,
  activeDatabasePlayers: (rawFc27Players as RawFc27Record[]).length,
};

// Clubs that have won their league / European Cup title (for the "4+ League Winners" rule)
export const LEAGUE_WINNER_CLUBS: Record<LeagueName, Set<string>> = {
  'Premier League': new Set([
    'Manchester City',
    'Liverpool',
    'Arsenal',
    'Chelsea',
    'Man Utd',
    'Aston Villa',
    'Everton',
    'Leeds United',
    "Nott'm Forest",
    'Ipswich',
    'Sunderland',
  ]),
  'La Liga': new Set([
    'Real Madrid',
    'FC Barcelona',
    'Atlético de Madrid',
    'Valencia CF',
    'Athletic Club',
    'Sevilla FC',
    'Real Sociedad',
    'RC Deportivo',
    'Real Betis',
  ]),
  'Ligue 1': new Set([
    'Paris SG',
    'AS Monaco',
    'LOSC Lille',
    'OL',
    'OM',
    'Olympique de Marseille',
    'RC Lens',
    'AJ Auxerre',
  ]),
  Bundesliga: new Set([
    'FC Bayern München',
    'Leverkusen',
    'Bayer 04 Leverkusen',
    'Borussia Dortmund',
    'VfB Stuttgart',
    'SV Werder Bremen',
    'Hamburger SV',
    '1. FC Köln',
    "M'gladbach",
    'Frankfurt',
  ]),
  'Serie A': new Set([
    'Juventus',
    'Lombardia FC',
    'Milano FC',
    'SSC Napoli',
    'AS Roma',
    'SS Lazio',
    'Latium',
    'Fiorentina',
    'Bologna',
    'Torino',
    'Torino FC',
    'Genoa',
    'Cagliari',
    'Cagliari Calcio',
    'Hellas Verona',
  ]),
  'Champions League': new Set([
    'Real Madrid',
    'Milano FC',
    'FC Bayern München',
    'Liverpool',
    'FC Barcelona',
    'Ajax',
    'Lombardia FC',
    'Man Utd',
    'Juventus',
    'Chelsea',
    'Paris SG',
    'Manchester City',
    'Borussia Dortmund',
    'SL Benfica',
    'FC Porto',
    'Celtic',
    'PSV',
    'Feyenoord',
    'OM',
    'Aston Villa',
  ]),
  'World Cup': new Set(),
  International: new Set(),
  IPL: new Set(),
};

export function isClubLeagueWinner(club: string, league: LeagueName): boolean {
  if (LEAGUE_WINNER_CLUBS[league]?.has(club)) return true;
  return Object.values(LEAGUE_WINNER_CLUBS).some((set) => set.has(club));
}

export function mapFc27PositionToDeck(posRaw: string): Position {
  const p = posRaw.toUpperCase();
  if (p === 'GK') return 'GK';
  if (p === 'CB' || p === 'LB' || p === 'RB' || p === 'LWB' || p === 'RWB') return 'DEF';
  if (p === 'ST' || p === 'CF' || p === 'LW' || p === 'RW') return 'ATK';
  return 'MID';
}

export function deriveRankFromFifaRating(fifaRating: number): {
  tier: 'GOLDEN' | 'SILVER' | 'BRONZE';
  points: 7 | 5 | 3 | 2;
} {
  if (fifaRating >= 87) return { tier: 'GOLDEN', points: 7 }; // 87–97: Elite
  if (fifaRating >= 80) return { tier: 'GOLDEN', points: 5 }; // 80–86: Gold
  if (fifaRating >= 70) return { tier: 'SILVER', points: 3 }; // 70–79: Silver
  return { tier: 'BRONZE', points: 2 }; // Below 70: Bronze
}

export function isEliteCard(card: PlayerCard): boolean {
  return card.points === 7 && card.tier !== 'LEGEND';
}

// Guarantee every domestic league has playable counts of Elite (7P), Golden (5P), and Silver (3P)
// so Balanced Mode (5G/4S/2E) and Eliteman Mode (5+ Elite/Legend) are fair across 2-to-5 players in every league.
const MIN_ELITES_PER_LEAGUE = 24;
const MIN_GOLDENS_PER_LEAGUE = 45;
const MIN_SILVERS_PER_LEAGUE = 60;
const DOMESTIC_RAW_LEAGUES = [
  'Premier League',
  'La Liga',
  'Ligue 1',
  'Bundesliga',
  'Serie A Enilive',
] as const;

interface StoredCustomDatabase {
  fileName: string;
  importedAt: string;
  mode: 'REPLACE' | 'MERGE';
  records: RawFc27Record[];
  extraLegends: Partial<Record<LeagueName, PlayerCard[]>>;
}

const CUSTOM_DB_STORAGE_KEY = 'squadbreak_custom_csv_db_v1';

function computeTierPromotions(rawList: RawFc27Record[]): {
  elites: Set<number>;
  goldens: Set<number>;
  silvers: Set<number>;
} {
  const elites = new Set<number>();
  const goldens = new Set<number>();
  const silvers = new Set<number>();

  rawList.forEach((r) => {
    if (r.o >= 87) elites.add(r.id);
  });

  DOMESTIC_RAW_LEAGUES.forEach((rawLeague) => {
    const leaguePlayers = rawList
      .filter((r) => r.l === rawLeague)
      .sort((a, b) => b.o - a.o || a.id - b.id);

    let eliteCount = leaguePlayers.filter((r) => elites.has(r.id)).length;
    for (const r of leaguePlayers) {
      if (eliteCount >= MIN_ELITES_PER_LEAGUE) break;
      if (!elites.has(r.id)) {
        elites.add(r.id);
        eliteCount++;
      }
    }

    let goldenCount = leaguePlayers.filter(
      (r) => !elites.has(r.id) && r.o >= 80 && r.o <= 86
    ).length;
    for (const r of leaguePlayers) {
      if (goldenCount >= MIN_GOLDENS_PER_LEAGUE) break;
      if (!elites.has(r.id) && r.o < 80 && !goldens.has(r.id)) {
        goldens.add(r.id);
        goldenCount++;
      }
    }

    let silverCount = leaguePlayers.filter(
      (r) => !elites.has(r.id) && !goldens.has(r.id) && r.o >= 70 && r.o < 80
    ).length;
    for (const r of leaguePlayers) {
      if (silverCount >= MIN_SILVERS_PER_LEAGUE) break;
      if (!elites.has(r.id) && !goldens.has(r.id) && r.o < 70 && !silvers.has(r.id)) {
        silvers.add(r.id);
        silverCount++;
      }
    }
  });

  return { elites, goldens, silvers };
}

function loadStoredCustomDatabase(): StoredCustomDatabase | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CUSTOM_DB_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredCustomDatabase;
    if (parsed && Array.isArray(parsed.records) && parsed.records.length > 0) {
      const validRecords = parsed.records.filter(
        (r): r is RawFc27Record =>
          Boolean(r) &&
          typeof r.id === 'string' &&
          typeof r.n === 'string' &&
          typeof r.pos === 'string' &&
          typeof r.l === 'string' &&
          typeof r.c === 'string' &&
          typeof r.nat === 'string' &&
          typeof r.o === 'number' &&
          Number.isFinite(r.o)
      );
      if (validRecords.length > 0) {
        return {
          ...parsed,
          records: validRecords,
        };
      }
    }
  } catch {
    // Ignore storage read failures
  }
  return null;
}

const DEFAULT_RAW_RECORDS: RawFc27Record[] = rawFc27Players as RawFc27Record[];
let activeCustomDb: StoredCustomDatabase | null = loadStoredCustomDatabase();
let activeRawRecords: RawFc27Record[] = activeCustomDb
  ? activeCustomDb.records
  : DEFAULT_RAW_RECORDS;
let activeTierPromotions = computeTierPromotions(activeRawRecords);

function recordToCard(r: RawFc27Record, modeLeague?: LeagueName): PlayerCard {
  const baseRank = deriveRankFromFifaRating(r.o);
  const isPromotedElite = activeTierPromotions.elites.has(r.id);
  const isPromotedGolden =
    modeLeague !== 'Champions League' && activeTierPromotions.goldens.has(r.id);
  const isPromotedSilver =
    modeLeague !== 'Champions League' && activeTierPromotions.silvers.has(r.id);

  const tier: 'GOLDEN' | 'SILVER' | 'BRONZE' = isPromotedElite || isPromotedGolden
    ? 'GOLDEN'
    : isPromotedSilver
    ? 'SILVER'
    : baseRank.tier;
  const points: 7 | 5 | 3 | 2 = isPromotedElite
    ? 7
    : isPromotedGolden
    ? 5
    : isPromotedSilver
    ? 3
    : baseRank.points;
  const deckPos = mapFc27PositionToDeck(r.pos);
  const resolvedLeague: LeagueName =
    modeLeague ??
    ((r.l === 'Premier League' ||
    r.l === 'La Liga' ||
    r.l === 'Ligue 1' ||
    r.l === 'Bundesliga'
      ? r.l
      : r.l === 'Serie A Enilive'
      ? 'Serie A'
      : r.ucl === 1
      ? 'Champions League'
      : 'World Cup') as LeagueName);

  const primaryTrait =
    r.ps && r.ps.length > 0
      ? r.ps[r.ps.length - 1]
      : `${r.sm}★ SM · ${r.wf}★ WF`;

  return {
    variantId: `fc27-${resolvedLeague.toLowerCase().replace(/\s+/g, '-')}-${r.id}`,
    athleteId: `ea-${r.id}`,
    eaPlayerId: r.id,
    name: r.n,
    nationality: r.nat,
    league: resolvedLeague,
    domesticLeague: r.l,
    club: r.c,
    position: deckPos,
    fc27Position: r.pos,
    fifaRating: r.o,
    tier,
    points,
    preferredFoot: r.ft === 'Left' ? 'Left' : 'Right',
    skillMoves: r.sm,
    weakFoot: r.wf,
    playstyles: r.ps ?? [],
    stats: r.stats,
    isChampionsLeague: r.ucl === 1,
    isLeagueWinnerClub: isClubLeagueWinner(r.c, resolvedLeague),
    era: 'EA FC 27',
    statTag: primaryTrait,
  };
}

export const FC27_DATABASE: PlayerCard[] = (rawFc27Players as RawFc27Record[]).map((r) =>
  recordToCard(r)
);

function makeLegend(
  variantId: string,
  athleteId: string,
  name: string,
  nationality: string,
  league: LeagueName,
  club: string,
  position: Position,
  fc27Position: string,
  fifaRating: number,
  playstyles: string[],
  stats: [number, number, number, number, number, number],
  eaPlayerId?: number
): PlayerCard {
  return {
    variantId,
    athleteId,
    eaPlayerId,
    name,
    nationality,
    league,
    domesticLeague: league,
    club,
    position,
    fc27Position,
    fifaRating,
    tier: 'LEGEND',
    points: 10,
    preferredFoot: 'Right',
    skillMoves: position === 'GK' ? 1 : 4,
    weakFoot: 4,
    playstyles,
    stats,
    isChampionsLeague: true,
    isLeagueWinnerClub: isClubLeagueWinner(club, league),
    era: 'League Legend',
    statTag: playstyles[0] ?? 'League Legend',
  };
}

function legendRecordToCard(r: RawFc27LegendRecord, targetLeague: LeagueName): PlayerCard {
  const deckPos = mapFc27PositionToDeck(r.pos);
  const categoryLabel = r.cat === 'Hero' ? 'FC27 Hero' : 'FC27 ICON';
  const domestic = normalizeDomesticLeague(r.l);
  const leagueSlug = targetLeague.toLowerCase().replace(/\s+/g, '-');
  return {
    variantId: `leg-${leagueSlug}-${r.id}`,
    athleteId: `leg-${r.id}`,
    eaPlayerId: r.id,
    name: r.n,
    nationality: r.nat,
    league: targetLeague,
    domesticLeague: domestic,
    club: r.c,
    position: deckPos,
    fc27Position: r.pos,
    fifaRating: r.o,
    tier: 'LEGEND',
    points: 10,
    preferredFoot: r.ft === 'Left' ? 'Left' : 'Right',
    skillMoves: r.sm,
    weakFoot: r.wf,
    playstyles: r.ps && r.ps.length > 0 ? r.ps : [categoryLabel],
    stats: r.stats,
    isChampionsLeague: r.ucl === 1,
    isLeagueWinnerClub: isClubLeagueWinner(r.c, targetLeague),
    era: 'League Legend',
    statTag: categoryLabel,
  };
}

// Supplementary retired GK Legends to ensure every single domestic league has >= 2 GK Legends for Legend trades & deck dealing
const SUPPLEMENTARY_GK_LEGENDS: Partial<Record<LeagueName, PlayerCard[]>> = {
  'La Liga': [
    makeLegend('leg-laliga-gk-valdes', 'ath-leg-valdes', 'Víctor Valdés', 'Spain', 'La Liga', 'FC Barcelona', 'GK', 'GK', 91, ['Footwork+'], [90, 89, 88, 92, 58, 88]),
    makeLegend('leg-laliga-gk-zubizarreta', 'ath-leg-zubizarreta', 'Andoni Zubizarreta', 'Spain', 'La Liga', 'FC Barcelona', 'GK', 'GK', 90, ['Cross Claimer+'], [90, 90, 82, 91, 52, 91]),
  ],
  'Ligue 1': [
    makeLegend('leg-lig1-gk-barthez', 'ath-leg-barthez', 'Fabien Barthez', 'France', 'Ligue 1', 'OM', 'GK', 'GK', 91, ['Footwork+'], [91, 89, 86, 93, 60, 89]),
    makeLegend('leg-lig1-gk-coupet', 'ath-leg-coupet', 'Grégory Coupet', 'France', 'Ligue 1', 'OL', 'GK', 'GK', 90, ['Deflector+'], [90, 90, 82, 92, 54, 88]),
    makeLegend('leg-lig1-gk-lama', 'ath-leg-lama', 'Bernard Lama', 'France', 'Ligue 1', 'Paris SG', 'GK', 'GK', 90, ['Far Reach+'], [91, 89, 81, 92, 55, 88]),
  ],
  Bundesliga: [
    makeLegend('leg-bund-gk-maier', 'ath-leg-maier', 'Sepp Maier', 'Germany', 'Bundesliga', 'FC Bayern München', 'GK', 'GK', 92, ['Far Reach+'], [92, 91, 82, 94, 54, 92]),
  ],
  'Serie A': [
    makeLegend('leg-sa-gk-zoff', 'ath-leg-sa-zoff', 'Dino Zoff', 'Italy', 'Serie A', 'Juventus', 'GK', 'GK', 93, ['Far Reach+'], [92, 93, 80, 94, 50, 95]),
    makeLegend('leg-sa-gk-juliocesar', 'ath-leg-sa-juliocesar', 'Júlio César', 'Brazil', 'Serie A', 'Lombardia FC', 'GK', 'GK', 91, ['Deflector+'], [92, 89, 83, 93, 53, 90]),
  ],
};

function buildLeagueLegendsFromJson(): Record<LeagueName, PlayerCard[]> {
  const rawLegends = rawFc27Legends as RawFc27LegendRecord[];
  const byDomestic = (league: LeagueName): PlayerCard[] => {
    const fromCsv = rawLegends
      .filter((r) => normalizeDomesticLeague(r.l) === league)
      .map((r) => legendRecordToCard(r, league));
    const extras = SUPPLEMENTARY_GK_LEGENDS[league] ?? [];
    const seen = new Set(fromCsv.map((c) => c.name.trim().toLowerCase()));
    const merged = [...fromCsv];
    for (const ex of extras) {
      if (!seen.has(ex.name.trim().toLowerCase())) {
        seen.add(ex.name.trim().toLowerCase());
        merged.push(ex);
      }
    }
    return merged;
  };

  const uclLegends = rawLegends
    .filter((r) => r.ucl === 1)
    .map((r) => legendRecordToCard(r, 'Champions League'));

  return {
    'Premier League': byDomestic('Premier League'),
    'La Liga': byDomestic('La Liga'),
    'Ligue 1': byDomestic('Ligue 1'),
    Bundesliga: byDomestic('Bundesliga'),
    'Serie A': byDomestic('Serie A'),
    'Champions League': uclLegends,
    'World Cup': [],
    ...CRICKET_MATCH_LEGENDS,
  };
}

// Updated FC27 Men's Legends (193 ICON & Hero cards from FC27_Legends CSV + supplementary retired league GKs)
export const LEAGUE_LEGENDS: Record<LeagueName, PlayerCard[]> = buildLeagueLegendsFromJson();

const COMBINED_WORLD_LEGENDS_CACHE: PlayerCard[] = (() => {
  const rawLegends = rawFc27Legends as RawFc27LegendRecord[];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const combined: PlayerCard[] = [];

  for (const r of rawLegends) {
    const card = legendRecordToCard(r, 'World Cup');
    const nameKey = card.name.trim().toLowerCase();
    if (seenIds.has(card.athleteId) || seenNames.has(nameKey)) continue;
    seenIds.add(card.athleteId);
    seenNames.add(nameKey);
    combined.push(card);
  }

  for (const extras of Object.values(SUPPLEMENTARY_GK_LEGENDS)) {
    if (!extras) continue;
    for (const card of extras) {
      const nameKey = card.name.trim().toLowerCase();
      if (seenIds.has(card.athleteId) || seenNames.has(nameKey)) continue;
      seenIds.add(card.athleteId);
      seenNames.add(nameKey);
      combined.push({ ...card, league: 'World Cup' });
    }
  }
  return combined;
})();

const WORLD_CUP_LEGENDS_CACHE: PlayerCard[] = (() => {
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const wcLegends: PlayerCard[] = [];

  const tryAdd = (card: PlayerCard) => {
    if (!isVerifiedWorldCupWinner(card)) return;
    const nameKey = card.name.trim().toLowerCase();
    if (seenIds.has(card.athleteId) || seenNames.has(nameKey)) return;
    seenIds.add(card.athleteId);
    seenNames.add(nameKey);
    wcLegends.push({ ...card, league: 'World Cup' });
  };

  for (const card of WORLD_CUP_RETIRED_INTL_CHAMPIONS) tryAdd(card);
  for (const card of COMBINED_WORLD_LEGENDS_CACHE) tryAdd(card);
  for (const card of EXTENDED_WORLD_LEGENDS) tryAdd(card);

  return wcLegends.sort((a, b) => b.fifaRating - a.fifaRating || a.name.localeCompare(b.name));
})();

/** Full pool of all retired Legends across all leagues (used for Champions League & full collection). */
export function getAllCombinedWorldLegends(): PlayerCard[] {
  return COMBINED_WORLD_LEGENDS_CACHE;
}

export function getLeagueLegends(league: LeagueName): PlayerCard[] {
  const base =
    league === 'World Cup' ? WORLD_CUP_LEGENDS_CACHE : LEAGUE_LEGENDS[league];
  const extras = activeCustomDb?.extraLegends?.[league] ?? [];
  if (extras.length === 0) return base;
  const seenNames = new Set(base.map((c) => c.name.toLowerCase()));
  const merged = [...base];
  for (const leg of extras) {
    if (!seenNames.has(leg.name.toLowerCase())) {
      seenNames.add(leg.name.toLowerCase());
      merged.push(leg);
    }
  }
  return merged;
}

let catalogEpoch = 0;
const leagueCatalogCache = new Map<string, PlayerCard[]>();
const leagueCatalogIndexCache = new Map<string, LeagueCatalogEntry[]>();

function catalogCacheKey(league: LeagueName, includeLegends: boolean): string {
  return `${catalogEpoch}|${league}|${includeLegends ? 1 : 0}`;
}

/** Drop mapped catalogs after a custom CSV replace/merge. Source JSON is bundled, not fetched. */
function invalidateLeagueCatalogCache(): void {
  catalogEpoch += 1;
  leagueCatalogCache.clear();
  leagueCatalogIndexCache.clear();
}

function catalogRarity(card: PlayerCard): 'LEGEND' | 'ELITE' | 'GOLD' | 'SILVER' | 'BRONZE' {
  if (card.tier === 'LEGEND' || card.points === 10) return 'LEGEND';
  if (card.points === 7) return 'ELITE';
  if (card.points === 5) return 'GOLD';
  if (card.points === 3) return 'SILVER';
  if (card.points === 1 || card.points === 2) return 'BRONZE';
  if (card.tier === 'GOLDEN') return 'GOLD';
  if (card.tier === 'SILVER') return 'SILVER';
  return 'BRONZE';
}

function catalogSearchBlob(card: PlayerCard, rarity: string): string {
  const pos = card.position === 'ATK' ? 'att atk' : card.position.toLowerCase();
  return `${card.name} ${card.club} ${card.nationality} ${pos} ${rarity}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export interface LeagueCatalogEntry {
  card: PlayerCard;
  rarity: 'LEGEND' | 'ELITE' | 'GOLD' | 'SILVER' | 'BRONZE';
  searchBlob: string;
  position: Position;
  club: string;
  nationality: string;
}

export function getLeagueCatalog(league: LeagueName, includeLegends = false): PlayerCard[] {
  const key = catalogCacheKey(league, includeLegends);
  const cached = leagueCatalogCache.get(key);
  if (cached) return cached;

  const rawList = activeRawRecords;
  const baseCards =
    league === 'International' || league === 'IPL'
      ? CRICKET_MATCH_CARDS[league]
      : league === 'World Cup'
      ? rawList
          .filter((r) => isWorldCup2026SquadPlayer(r.id) && !RETIRED_INTL_WC_WINNER_EA_IDS.has(r.id))
          .map((r) => recordToCard(r, 'World Cup'))
      : league === 'Champions League'
      ? rawList.filter((r) => r.ucl === 1).map((r) => recordToCard(r, 'Champions League'))
      : league === 'Serie A'
      ? rawList.filter((r) => r.l === 'Serie A Enilive').map((r) => recordToCard(r, 'Serie A'))
      : rawList.filter((r) => r.l === league).map((r) => recordToCard(r, league));

  const result = includeLegends ? [...getLeagueLegends(league), ...baseCards] : baseCards;
  leagueCatalogCache.set(key, result);
  return result;
}

/** Full FC27 active catalog (+ all retired Legends) for global collection & reward pools. */
export function getAllSoccerCatalog(includeLegends = true): PlayerCard[] {
  const baseCards = activeRawRecords.map((r) => recordToCard(r, 'World Cup'));
  return includeLegends ? [...COMBINED_WORLD_LEGENDS_CACHE, ...baseCards] : baseCards;
}

/** Precomputed rarity and search text for a league. Built once per catalog generation. */
export function getLeagueCatalogIndex(
  league: LeagueName,
  includeLegends = false
): LeagueCatalogEntry[] {
  const key = catalogCacheKey(league, includeLegends);
  const cached = leagueCatalogIndexCache.get(key);
  if (cached) return cached;
  const index = getLeagueCatalog(league, includeLegends).map((card) => {
    const rarity = catalogRarity(card);
    return {
      card,
      rarity,
      searchBlob: catalogSearchBlob(card, rarity),
      position: card.position,
      club: card.club,
      nationality: card.nationality,
    };
  });
  leagueCatalogIndexCache.set(key, index);
  return index;
}

/** Warm the in-memory catalog before kickoff / rematch so the pool is not rebuilt on open. */
export function warmLeagueCatalog(league: string): void {
  if (!(league in LEAGUE_LEGENDS)) return;
  const name = league as LeagueName;
  getLeagueCatalog(name, false);
  getLeagueCatalog(name, true);
  getLeagueCatalogIndex(name, false);
  getLeagueCatalogIndex(name, true);
}

export interface LeagueStatsSummary {
  name: LeagueName;
  region: string;
  clubsHighlight: string;
  description: string;
  totalPlayers: number;
  meanOvr: number;
  goldenCount: number;
  silverCount: number;
  bronzeCount: number;
  legendCount: number;
  playstylePlusCount: number;
}

function summarizeLeague(
  name: LeagueName,
  region: string,
  clubsHighlight: string,
  description?: string
): LeagueStatsSummary {
  const pool = getLeagueCatalog(name, false);
  const totalPlayers = pool.length;
  const legendCount = getLeagueLegends(name).length;
  const meanOvr =
    totalPlayers > 0
      ? Number((pool.reduce((sum, p) => sum + p.fifaRating, 0) / totalPlayers).toFixed(1))
      : 0;
  return {
    name,
    region,
    clubsHighlight,
    description:
      description ??
      `${totalPlayers} EA FC 27 players + ${legendCount} retired ${name} Classic XI Legends mixed inside the 4 decks.`,
    totalPlayers,
    meanOvr,
    goldenCount: pool.filter((p) => p.tier === 'GOLDEN').length,
    silverCount: pool.filter((p) => p.tier === 'SILVER').length,
    bronzeCount: pool.filter((p) => p.tier === 'BRONZE').length,
    legendCount,
    playstylePlusCount: pool.filter((p) => p.playstyles.some((ps) => ps.endsWith('+'))).length,
  };
}

const LEAGUE_SUMMARY_SEEDS: Array<{
  name: LeagueName;
  region: string;
  clubsHighlight: string;
  description?: string;
}> = [
  {
    name: 'World Cup',
    region: '48 Nations · Official 2026 Squads',
    clubsHighlight: 'Spain · Argentina · France · Brazil · Germany · England · Portugal',
    description: 'Players from the official 2026 FIFA World Cup squads + retired international World Cup champion Legends.',
  },
  {
    name: 'Premier League',
    region: 'England',
    clubsHighlight: 'Manchester City · Arsenal · Liverpool · Chelsea · Man Utd',
  },
  {
    name: 'Serie A',
    region: 'Italy',
    clubsHighlight: 'Lombardia FC · Milano FC · Juventus · SSC Napoli · AS Roma',
  },
  {
    name: 'La Liga',
    region: 'Spain',
    clubsHighlight: 'Real Madrid · FC Barcelona · Atlético de Madrid · Athletic Club',
  },
  {
    name: 'Bundesliga',
    region: 'Germany',
    clubsHighlight: 'FC Bayern München · Leverkusen · Borussia Dortmund · RB Leipzig',
  },
  {
    name: 'Ligue 1',
    region: 'France',
    clubsHighlight: 'Paris SG · AS Monaco · LOSC Lille · OL · Marseille',
  },
  {
    name: 'Champions League',
    region: 'Europe',
    clubsHighlight: 'Real Madrid · FC Bayern München · Lombardia FC · Paris SG · Man City',
  },
];

export function getGameModeLeagues(): LeagueStatsSummary[] {
  return LEAGUE_SUMMARY_SEEDS.map((s) =>
    summarizeLeague(s.name, s.region, s.clubsHighlight, s.description)
  );
}

export const GAME_MODE_LEAGUES: LeagueStatsSummary[] = getGameModeLeagues();

function syncExportedSummaries() {
  const next = getGameModeLeagues();
  GAME_MODE_LEAGUES.splice(0, GAME_MODE_LEAGUES.length, ...next);
}

export function getDatabaseMeta() {
  return {
    ...FC27_SOURCE_META,
    activeDatabasePlayers: activeRawRecords.length,
    isCustomCsv: Boolean(activeCustomDb),
    customFileName: activeCustomDb?.fileName ?? null,
    customImportedAt: activeCustomDb?.importedAt ?? null,
    customMode: activeCustomDb?.mode ?? null,
  };
}

export function applyCustomCsvDatabase(payload: {
  fileName: string;
  mode: 'REPLACE' | 'MERGE';
  matchedLeaguePlayers: RawFc27Record[];
  matchedClassicLegends: Partial<Record<LeagueName, PlayerCard[]>>;
}): { activePlayers: number; persisted: boolean } {
  let nextRecords: RawFc27Record[];
  if (payload.mode === 'REPLACE') {
    nextRecords = [...payload.matchedLeaguePlayers];
  } else {
    const byId = new Map<number, RawFc27Record>();
    activeRawRecords.forEach((r) => byId.set(r.id, r));
    payload.matchedLeaguePlayers.forEach((r) => {
      const prev = byId.get(r.id);
      byId.set(r.id, prev?.ucl && !r.ucl ? { ...r, ucl: 1 } : r);
    });
    nextRecords = Array.from(byId.values()).sort((a, b) => b.o - a.o || a.id - b.id);
  }

  const nextCustom: StoredCustomDatabase = {
    fileName: payload.fileName,
    importedAt: new Date().toISOString().slice(0, 10),
    mode: payload.mode,
    records: nextRecords,
    extraLegends: payload.matchedClassicLegends,
  };

  activeCustomDb = nextCustom;
  activeRawRecords = nextRecords;
  activeTierPromotions = computeTierPromotions(activeRawRecords);
  invalidateLeagueCatalogCache();
  syncExportedSummaries();

  let persisted = false;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CUSTOM_DB_STORAGE_KEY, JSON.stringify(nextCustom));
      persisted = true;
    } catch {
      persisted = false;
    }
  }
  return { activePlayers: activeRawRecords.length, persisted };
}

export function resetCustomCsvDatabase(): void {
  activeCustomDb = null;
  activeRawRecords = DEFAULT_RAW_RECORDS;
  activeTierPromotions = computeTierPromotions(activeRawRecords);
  invalidateLeagueCatalogCache();
  syncExportedSummaries();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(CUSTOM_DB_STORAGE_KEY);
    } catch {
      // Ignore storage clear errors
    }
  }
}

// 12 Tactical Formations (every formation sums strictly to 11 slots)
export const FORMATIONS: FormationSpec[] = [
  {
    id: 'frm-433',
    code: '4-3-3',
    name: 'Classic Attacking Trident',
    slots: { GK: 1, DEF: 4, MID: 3, ATK: 3 },
    tacticalNote: 'Balanced press with heavy ATK deck priority.',
  },
  {
    id: 'frm-442',
    code: '4-4-2',
    name: 'Traditional Twin-Striker',
    slots: { GK: 1, DEF: 4, MID: 4, ATK: 2 },
    tacticalNote: 'High DEF & MID deck stability.',
  },
  {
    id: 'frm-352',
    code: '3-5-2',
    name: 'Midfield Engine',
    slots: { GK: 1, DEF: 3, MID: 5, ATK: 2 },
    tacticalNote: 'Dominates MID draws; light DEF burden.',
  },
  {
    id: 'frm-4231',
    code: '4-2-3-1',
    name: 'Modern Double Pivot',
    slots: { GK: 1, DEF: 4, MID: 5, ATK: 1 },
    midSubRows: [3, 2],
    tacticalNote: 'Single spearhead ATK slot; rewards stacked MID cards.',
  },
  {
    id: 'frm-343',
    code: '3-4-3',
    name: 'Total Wing Overload',
    slots: { GK: 1, DEF: 3, MID: 4, ATK: 3 },
    tacticalNote: 'Aggressive ATK weighting with 3 center-backs.',
  },
  {
    id: 'frm-532',
    code: '5-3-2',
    name: 'Low-Block Counter',
    slots: { GK: 1, DEF: 5, MID: 3, ATK: 2 },
    tacticalNote: 'Maximizes DEF deck draws when attackers are contested.',
  },
  {
    id: 'frm-523',
    code: '5-2-3',
    name: 'Wing-Back Trident',
    slots: { GK: 1, DEF: 5, MID: 2, ATK: 3 },
    tacticalNote: 'Minimal MID burden; leans hard on DEF & ATK decks.',
  },
  {
    id: 'frm-541',
    code: '5-4-1',
    name: 'Fortress Counter',
    slots: { GK: 1, DEF: 5, MID: 4, ATK: 1 },
    tacticalNote: 'Ultra-defensive block requiring just 1 elite striker.',
  },
  {
    id: 'frm-4141',
    code: '4-1-4-1',
    name: 'Single-Pivot Press',
    slots: { GK: 1, DEF: 4, MID: 5, ATK: 1 },
    midSubRows: [4, 1],
    tacticalNote: 'Packs 5 midfielders behind a lone central finisher.',
  },
  {
    id: 'frm-4222',
    code: '4-2-2-2',
    name: 'Magic Box Twin-10',
    slots: { GK: 1, DEF: 4, MID: 4, ATK: 2 },
    midSubRows: [2, 2],
    tacticalNote: 'Double pivot + twin #10s feeding two strikers.',
  },
  {
    id: 'frm-334',
    code: '3-3-4',
    name: 'All-Out Attack',
    slots: { GK: 1, DEF: 3, MID: 3, ATK: 4 },
    tacticalNote: 'High-risk 4-forward formation built for ATK Golden & Legend hits.',
  },
  {
    id: 'frm-3412',
    code: '3-4-1-2',
    name: 'Back-Three Playmaker',
    slots: { GK: 1, DEF: 3, MID: 5, ATK: 2 },
    midSubRows: [1, 4],
    tacticalNote: 'Three center-backs unlocking a five-man midfield.',
  },
  {
    id: 'frm-451',
    code: '4-5-1',
    name: 'Flat Midfield Wall',
    slots: { GK: 1, DEF: 4, MID: 5, ATK: 1 },
    tacticalNote: 'Five-man midfield screen behind a lone striker.',
  },
  {
    id: 'frm-424',
    code: '4-2-4',
    name: 'Classic Wing Blitz',
    slots: { GK: 1, DEF: 4, MID: 2, ATK: 4 },
    tacticalNote: 'Four forwards attacking in waves with a compact midfield pair.',
  },
  {
    id: 'frm-41212',
    code: '4-1-2-1-2',
    name: 'Narrow Diamond',
    slots: { GK: 1, DEF: 4, MID: 4, ATK: 2 },
    midSubRows: [1, 2, 1],
    tacticalNote: 'Midfield diamond feeding twin center-forwards.',
  },
  {
    id: 'frm-4321',
    code: '4-3-2-1',
    name: 'Christmas Tree',
    slots: { GK: 1, DEF: 4, MID: 5, ATK: 1 },
    midSubRows: [2, 3],
    tacticalNote: 'Three central mids and two #10s behind a lone #9.',
  },
  {
    id: 'frm-3421',
    code: '3-4-2-1',
    name: 'Twin Inside-Forwards',
    slots: { GK: 1, DEF: 3, MID: 4, ATK: 3 },
    tacticalNote: 'Back-three structure unleashing three dynamic forwards.',
  },
  {
    id: 'frm-3511',
    code: '3-5-1-1',
    name: 'Shadow Striker',
    slots: { GK: 1, DEF: 3, MID: 5, ATK: 2 },
    tacticalNote: 'Midfield dominance with a roaming second striker.',
  },
  {
    id: 'frm-4312',
    code: '4-3-1-2',
    name: 'Trequartista Spine',
    slots: { GK: 1, DEF: 4, MID: 4, ATK: 2 },
    midSubRows: [1, 3],
    tacticalNote: 'Central playmaker linking three mids and two strikers.',
  },
  {
    id: 'frm-4411',
    code: '4-4-1-1',
    name: 'Second Striker Block',
    slots: { GK: 1, DEF: 4, MID: 5, ATK: 1 },
    midSubRows: [1, 4],
    tacticalNote: 'Compact two-bank press supporting a central target man.',
  },
];

/** A random formation, never the one just played. */
export function drawNextFormation(previousId: string, rng: () => number = Math.random): FormationSpec {
  const others = FORMATIONS.filter((f) => f.id !== previousId);
  return others[Math.floor(rng() * others.length)];
}

export function resolveFormation(idOrCode?: string | null): FormationSpec {
  if (!idOrCode) return FORMATIONS[0];
  const cricket = CRICKET_FORMATIONS.find((f) => f.id === idOrCode || f.code === idOrCode);
  if (cricket) return cricket;
  const normalized = idOrCode.trim().toLowerCase();
  return (
    FORMATIONS.find(
      (f) => f.id.toLowerCase() === normalized || f.code.toLowerCase() === normalized
    ) ?? FORMATIONS[0]
  );
}

export function getRuleDisplay(
  rule: RuleCardSpec,
  league: LeagueName
): { title: string; description: string } {
  if (rule.id === 'mode-country') {
    const home = LEAGUE_HOME_NATION[league];
    if (home) {
      return {
        title: `Country Mode (${home.label})`,
        description: `Build a legal XI with at least 7 ${home.label} players playing in ${league} (+ 3+ Hot Club teammates for Final Whistle). Mandatory (-50 PTS if missed) unless waived by Rule Break (5+ Club) or 100P KO.`,
      };
    }
    return {
      title: 'Country Mode (7+ Domestic Nation)',
      description:
        'Build a legal XI with at least 7 players of the same nationality playing in their home domestic league (+ 3+ Hot Club teammates). Mandatory (-50 PTS if missed) unless waived by Rule Break or 100P KO.',
    };
  }
  return { title: rule.title, description: rule.description };
}

export const getModeDisplay = getRuleDisplay;

// 4 Official Competitive Game Modes (Legends act as Jokers in ALL 4 Modes; failing mode rule deducts -50 PTS unless Rule Break or 100P KO)
export const GAME_MODES: GameModeSpec[] = [
  {
    id: 'mode-balance',
    title: 'Balanced Mode',
    category: 'Balance',
    shortTag: '5 Gold · 4 Silver · 2 Elite (Legends = 10P)',
    description:
      'Build a balanced XI with 5 Gold (5P), 4 Silver (3P), and 2 Elite (7P) + 3+ Hot Club teammates. Legends (10P) fill any missing rank. Mandatory (-50 PTS if missed) unless waived by Rule Break (5+ Club) or 100P KO.',
    bonusPoints: 0,
    penaltyPoints: 50,
    predicateJson:
      '{ "op": "BALANCE_WITH_LEGEND_FILL", "golden": 5, "silver": 4, "elite": 2, "legendPoints": 10, "missPenalty": 50 }',
    evaluate: (squad) => {
      const elites = squad.filter((c) => isEliteCard(c)).length;
      const goldens = squad.filter((c) => c.tier === 'GOLDEN' && c.points === 5).length;
      const silvers = squad.filter((c) => c.tier === 'SILVER').length;
      const legends = squad.filter((c) => c.tier === 'LEGEND').length;

      const deficit =
        Math.max(0, 5 - goldens) + Math.max(0, 4 - silvers) + Math.max(0, 2 - elites);
      const passed = squad.length === 11 && deficit <= legends;

      const legendSuffix = legends > 0 ? ` · ${legends}L (10P)` : '';
      return {
        passed,
        progress: `G:${goldens}/5 · S:${silvers}/4 · E:${elites}/2${legendSuffix}`,
      };
    },
  },
  {
    id: 'mode-country',
    title: 'Country Mode',
    category: 'Country',
    shortTag: '7+ Same Nation in Home Domestic League',
    description:
      'Field at least 7 players of the same nationality playing in their home domestic league (e.g. 7 English in Premier League) + 3+ Hot Club teammates. Mandatory (-50 PTS if missed) unless waived by Rule Break (5+ Club) or 100P KO.',
    bonusPoints: 0,
    penaltyPoints: 50,
    predicateJson:
      '{ "op": "HOME_DOMESTIC_NATION_GTE", "target": 7, "legendJoker": true, "missPenalty": 50 }',
    evaluate: (squad, league) => {
      const res = evaluateCountryModeSquad(squad, league);
      return {
        passed: res.passed,
        progress: res.progress,
      };
    },
  },
  {
    id: 'mode-eliteman',
    title: 'Eliteman Mode',
    category: 'Elite',
    shortTag: '5+ Elite or Legend Cards',
    description:
      'Field at least 5 Elite (7P) or Legend (10P) cards + 3+ Hot Club teammates (remaining 6 slots can be any rank). Mandatory (-50 PTS if missed) unless waived by Rule Break (5+ Club) or 100P KO.',
    bonusPoints: 0,
    penaltyPoints: 50,
    predicateJson:
      '{ "op": "COUNT_ELITE_OR_LEGEND_GTE", "target": 5, "legendJoker": true, "missPenalty": 50 }',
    evaluate: (squad) => {
      const elites = squad.filter((c) => isEliteCard(c)).length;
      const legends = squad.filter((c) => c.tier === 'LEGEND').length;
      const total = elites + legends;
      return {
        passed: total >= 5,
        progress:
          legends > 0 ? `${total}/5 (${elites}E + ${legends}L)` : `${total}/5 Elite/Legend`,
      };
    },
  },
  {
    id: 'mode-diverse',
    title: 'Diverse Mode',
    category: 'Diversity',
    shortTag: '7+ Different Football Leagues',
    description:
      'Field at least 7 players representing 7 different football leagues + 3+ Hot Club teammates. Playable in World Cup & Champions League; Legends = 10P. Mandatory (-50 PTS if missed) unless waived by Rule Break (5+ Club) or 100P KO.',
    ineligibleLeagues: ['Premier League', 'Serie A', 'La Liga', 'Bundesliga', 'Ligue 1'],
    bonusPoints: 0,
    penaltyPoints: 50,
    predicateJson:
      '{ "op": "DISTINCT_LEAGUES_GTE", "field": "domesticLeague", "target": 7, "legendJoker": true, "eligibleLeagues": ["World Cup", "Champions League"], "missPenalty": 50 }',
    evaluate: (squad) => {
      const { leagues, legendCount, effectiveCount } = getDistinctFootballLeagues(squad);
      return {
        passed: effectiveCount >= 7,
        progress:
          legendCount > 0
            ? `${effectiveCount}/7 leagues (${leagues.length} + ${legendCount}L)`
            : `${effectiveCount}/7 leagues`,
      };
    },
  },
];

export const RULE_CARDS: RuleCardSpec[] = GAME_MODES;

// 10 Soccer Power Cards — Auto-Activate & Auto-Deactivate Live as Your XI Changes (+ Interactive Legendary Trade)
export const POWER_CARD_PLACEHOLDERS: PowerCardSpec[] = [
  {
    id: 'pwr-01',
    kind: 'TWENTY_PTS',
    slotCode: 'PWR-01',
    title: '20 Points Card',
    shortRequirement: '4+ Hot Club · Auto +20P',
    bonusPoints: 20,
    requiredClubPlayers: 4,
    requiresClubSacrifice: false,
    lifecycleHook: 'ON_POST_DRAW',
    timingWindow: 'Auto-active while holding 4+ players from the Hot Player’s club',
    status: 'ACTIVE_DESIGN',
    architecturalNote:
      'Automatically activates for +20 Points while you hold 4+ players from the Hot Player’s club, and turns off if you drop below 4.',
  },
  {
    id: 'pwr-10',
    kind: 'FIVE_LEGENDS',
    slotCode: 'PWR-02',
    title: '5 Legends Card',
    shortRequirement: '5+ Legends · Auto +10P',
    bonusPoints: 10,
    requiredClubPlayers: 0,
    requiresClubSacrifice: false,
    lifecycleHook: 'ON_POST_DRAW',
    timingWindow: 'Auto-active while holding 5+ Legend players in your Playing XI',
    status: 'ACTIVE_DESIGN',
    architecturalNote:
      'Automatically activates for +10 Bonus Points while you field 5+ Legend cards in your Playing XI, and turns off if you drop below 5.',
  },
  {
    id: 'pwr-02',
    kind: 'LEGENDARY',
    slotCode: 'PWR-03',
    title: 'Clubside Card (10 PTS)',
    shortRequirement: '3+ Club Teammates · Trade',
    requiredClubPlayers: 3,
    requiresClubSacrifice: true,
    lifecycleHook: 'ON_PRE_DRAW',
    timingWindow: 'Hold 3+ club teammates (once per club) & trade 1 card for a Legend',
    status: 'ACTIVE_DESIGN',
    architecturalNote:
      'Hold 3+ players from any club and trade 1 card in exchange for a 10-pt Legend (usable once per club—build 3+ from another club to use again!).',
  },
  {
    id: 'pwr-03',
    kind: 'RULE_BREAK',
    slotCode: 'PWR-04',
    title: 'Rule Break Card',
    shortRequirement: '5+ Hot Club · Auto Waive',
    requiredClubPlayers: 5,
    requiresClubSacrifice: false,
    lifecycleHook: 'ON_ENDGAME_TRIGGER',
    timingWindow: 'Auto-active while holding 5+ players from the Hot Player’s club',
    status: 'ACTIVE_DESIGN',
    architecturalNote:
      'Automatically waives the Mode Rule (-50P penalty) while you hold 5+ players from the Hot Player’s club, letting you call Final Whistle.',
  },
  {
    id: 'pwr-04',
    kind: 'SAVANNAH_SUPREME',
    slotCode: 'PWR-05',
    title: 'Savannah Card',
    shortRequirement: '4+ African · +10P',
    bonusPoints: 10,
    requiredClubPlayers: 0,
    requiresClubSacrifice: false,
    lifecycleHook: 'ON_POST_DRAW',
    timingWindow: 'Active while holding 4+ African players in your Playing XI',
    status: 'ACTIVE_DESIGN',
    architecturalNote:
      'Grants +10 Points while fielding 4+ African players in your Playing XI, and turns off if you drop below 4.',
  },
  {
    id: 'pwr-05',
    kind: 'RISING_SUN',
    slotCode: 'PWR-06',
    title: 'Rising Sun Card',
    shortRequirement: '2+ Asian · +10P',
    bonusPoints: 10,
    requiredClubPlayers: 0,
    requiresClubSacrifice: false,
    lifecycleHook: 'ON_POST_DRAW',
    timingWindow: 'Active while holding 2+ Asian players in your Playing XI',
    status: 'ACTIVE_DESIGN',
    architecturalNote:
      'Grants +10 Points while fielding 2+ Asian (AFC) players in your Playing XI, and turns off if you drop below 2.',
  },
  {
    id: 'pwr-06',
    kind: 'EURO_SUPREMACY',
    slotCode: 'PWR-07',
    title: 'Euroforce Card',
    shortRequirement: '11 European · +10P',
    bonusPoints: 10,
    requiredClubPlayers: 0,
    requiresClubSacrifice: false,
    lifecycleHook: 'ON_POST_DRAW',
    timingWindow: 'Active with 11 European players in your Playing XI',
    status: 'ACTIVE_DESIGN',
    architecturalNote:
      'Grants +10 Points while all 11 starters represent Europe, and turns off if a non-European player enters.',
  },
  {
    id: 'pwr-07',
    kind: 'GLOBAL_ELEVEN',
    slotCode: 'PWR-08',
    title: 'Global Eleven Card',
    shortRequirement: '11 Nations · Auto +25P',
    bonusPoints: 25,
    requiredClubPlayers: 0,
    requiresClubSacrifice: false,
    lifecycleHook: 'ON_POST_DRAW',
    timingWindow: 'Auto-active with 11 players from 11 different nationalities',
    status: 'ACTIVE_DESIGN',
    architecturalNote:
      'Automatically activates for +25 Points while all 11 starters come from 11 distinct nations, and turns off if two share a nation.',
  },
  {
    id: 'pwr-08',
    kind: 'AMERICAN_ALLIANCE',
    slotCode: 'PWR-09',
    title: 'Panamerica Card',
    shortRequirement: '5+ American · +10P',
    bonusPoints: 10,
    requiredClubPlayers: 0,
    requiresClubSacrifice: false,
    lifecycleHook: 'ON_POST_DRAW',
    timingWindow: 'Active while holding 5+ North & South American players',
    status: 'ACTIVE_DESIGN',
    architecturalNote:
      'Grants +10 Points while fielding 5+ North and South American players, and turns off if you drop below 5.',
  },
  {
    id: 'pwr-09',
    kind: 'SUPER_7',
    slotCode: 'PWR-10',
    title: 'Super 7 Card',
    shortRequirement: '7+ Same Rank · Auto +25P',
    bonusPoints: 25,
    requiredClubPlayers: 0,
    requiresClubSacrifice: false,
    lifecycleHook: 'ON_ENDGAME_TRIGGER',
    timingWindow: 'Auto-active while holding 7+ players of the exact same rank',
    status: 'ACTIVE_DESIGN',
    architecturalNote:
      'Automatically activates for +25 Bonus Points while you hold 7+ players of the exact same rank (Legend, Elite, Gold, Silver, or Bronze).',
  },
];

/**
 * Loads ALL players from the chosen EA FC 27 league catalog PLUS the 8 League Legends (10-pt)
 * into the 4 Position Decks (GK, DEF, MID, ATK), guaranteeing every player in the league is in the deck to pick.
 */
export function buildSingleLeagueMatchPool(
  league: LeagueName,
  includeLegends = true
): PlayerCard[] {
  const fullCatalog = getLeagueCatalog(league, includeLegends);
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const uniquePool: PlayerCard[] = [];

  for (const card of fullCatalog) {
    const norm = card.name.trim().toLowerCase();
    if (!seenIds.has(card.athleteId) && !seenNames.has(norm)) {
      seenIds.add(card.athleteId);
      seenNames.add(norm);
      uniquePool.push(card);
    }
  }

  return uniquePool;
}

export const POSTGRES_SCHEMA_SQL = `-- SquadBreak: EA SPORTS FC 27 Full-League Decks, 3 Club-Gated Powers & 30-Pt Special Player (v5.1)
-- Source Dataset: mikedpad/ea-sports-fc27-player-ratings (19,789 players · Snapshot 2026-09-12)
-- ETL Pipeline: hosseinbadrnezhad/ea-sports-fc27-player-ratings-etl-eda-visualize-mo

CREATE TABLE game_modes (
  mode_id           TEXT PRIMARY KEY,               -- 'World Cup', 'Premier League', 'Serie A', 'La Liga', 'Bundesliga', 'Ligue 1', 'Champions League'
  sport_id          TEXT NOT NULL DEFAULT 'SOCCER',
  fc27_league_key   TEXT NOT NULL,
  is_active         BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE athletes (
  ea_player_id      INTEGER PRIMARY KEY,
  full_name         TEXT NOT NULL,
  nationality       TEXT NOT NULL,
  preferred_foot    TEXT CHECK (preferred_foot IN ('Right', 'Left')),
  skill_moves       SMALLINT NOT NULL CHECK (skill_moves BETWEEN 1 AND 5),
  weak_foot         SMALLINT NOT NULL CHECK (weak_foot BETWEEN 1 AND 5)
);

-- ALL players from the chosen league + Legends (10 pts) are mixed inside the 4 Position Decks
-- Holding the exact Special Player Card upgrades that athlete to 30 points!
CREATE TABLE card_variants (
  variant_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ea_player_id           INTEGER REFERENCES athletes(ea_player_id),
  mode_id                TEXT NOT NULL REFERENCES game_modes(mode_id),
  club_name              TEXT NOT NULL,
  is_league_winner_club  BOOLEAN NOT NULL DEFAULT FALSE,
  fc27_position          TEXT NOT NULL,
  position_deck          TEXT NOT NULL CHECK (position_deck IN ('GK', 'DEF', 'MID', 'ATK')),
  overall_rating         SMALLINT NOT NULL CHECK (overall_rating BETWEEN 40 AND 99),
  is_league_legend       BOOLEAN NOT NULL DEFAULT FALSE, -- TRUE => 10-pt Legend mixed into decks
  tier                   TEXT GENERATED ALWAYS AS (
                           CASE
                             WHEN is_league_legend THEN 'LEGEND'
                             WHEN overall_rating >= 85 THEN 'GOLDEN'
                             WHEN overall_rating >= 80 THEN 'SILVER'
                             ELSE 'BRONZE'
                           END
                         ) STORED,
  base_points            SMALLINT GENERATED ALWAYS AS (
                           CASE
                             WHEN is_league_legend THEN 10
                             WHEN overall_rating >= 90 THEN 7
                             WHEN overall_rating >= 85 THEN 5
                             WHEN overall_rating >= 80 THEN 3
                             WHEN overall_rating >= 70 THEN 2
                             ELSE 1
                           END
                         ) STORED
);

CREATE TABLE match_players (
  match_id               UUID NOT NULL,
  seat_index             SMALLINT NOT NULL CHECK (seat_index BETWEEN 0 AND 4),
  formation_id           TEXT NOT NULL,             -- Picked from 12-formation deck
  squad_slots            JSONB NOT NULL,            -- 11 players dealt directly to formation slots (no bench)
  drawn_card_id          UUID,                      -- 1 temporary card in hand mid-turn before swap or throw
  special_club_count     SMALLINT NOT NULL DEFAULT 0, -- >=4 unlocks +20 PTS; >=5 unlocks Rule Break (3+ ANY same club unlocks Legendary Card once per club)
  has_exact_special      BOOLEAN NOT NULL DEFAULT FALSE, -- Exact Special Player Card scores 30 points!
  rule_passed            BOOLEAN NOT NULL,
  rule_break_active      BOOLEAN NOT NULL DEFAULT FALSE,
  xp_eligible            BOOLEAN GENERATED ALWAYS AS (rule_passed OR rule_break_active) STORED,
  final_score            INTEGER NOT NULL,             -- Caller gets +20 PTS; non-callers deduct -25 PTS
  xp_delta               INTEGER NOT NULL              -- 1:1 Points = XP (100 PTS = 100 XP) when compliant
);`;

export const MATCH_STATE_JSON = `{
  "matchId": "fc27-9a21d0-8e14-4d0e-9c12",
  "datasetSource": "mikedpad/ea-sports-fc27-player-ratings",
  "gameModeLeague": "Premier League",
  "playerCount": 4,
  "fullLeagueDeckSize": 642,
  "initialDealPerPlayer": "11 cards matched to picked Formation (no bench)",
  "mixedLegendsInDecks": 30,
  "xpPolicy": "1_TO_1_POINTS_TO_XP_MANDATORY_RULES_OR_5CLUB_RULE_BREAK",
  "gameUpPolicy": {
    "callerBonusPoints": 20,
    "nonCallerDeductionPoints": -25,
    "requiresModeComplianceOrRuleBreak": true
  },
  "specialPlayerCard": {
    "eaPlayerId": 209331,
    "name": "Mohamed Salah",
    "club": "Liverpool",
    "exactPlayerValue": 30,
    "powerThresholds": {
      "twentyPointsCard": "4+ Liverpool players in squad",
      "legendsCard": "3+ players from any same club in XI (once per club; reusable with another club)",
      "ruleBreakCard": "5+ Liverpool players in squad"
    }
  },
  "gameModeObjectives": [
    {
      "id": "mode-balance",
      "title": "Balanced Mode",
      "requirement": "2 Elite, 5 Golden, 4 Silver (Legends = 10P in all modes)",
      "mandatoryForGameUpAndXp": true,
      "bonusPoints": 12,
      "penaltyPoints": 6
    }
  ],
  "decks": {
    "GK": { "remaining": 61, "containsLegends": true },
    "DEF": { "remaining": 184, "containsLegends": true },
    "MID": { "remaining": 212, "containsLegends": true },
    "ATK": { "remaining": 115, "containsLegends": true },
    "DISCARD": { "count": 4, "topCard": "Bukayo Saka (Arsenal · OVR 88 · 5 PTS)" }
  }
}`;
