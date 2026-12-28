import { CRICKET_IPL_PLAYERS, CRICKET_LEGENDS, CRICKET_NATIONAL_PLAYERS } from './cricketPlayers.ts';
import type { SharedSportModeId } from './sportsConfig.ts';

/**
 * Cricket supports strictly two leagues: International and IPL.
 */
export type CricketLeagueId = 'INTERNATIONAL' | 'IPL';

export type CricketRole = 'WK' | 'BAT' | 'ALL' | 'BOWL';

export type CricketTier = 'BRONZE' | 'SILVER' | 'GOLD' | 'ELITE' | 'LEGEND';

export type CricketPowerCardId = 'ELITE_SQUAD' | 'ASIA' | 'COUNTRYMEN';

export interface CricketLeagueDef {
  id: CricketLeagueId;
  name: string;
  shortLabel: string;
  tagline: string;
  squadFormat: string;
  playerPoolNote: string;
  apiSearchHint: string;
  accentColor: string;
}

export interface CricketPowerCardDef {
  id: CricketPowerCardId;
  title: string;
  category: 'BONUS' | 'TRADE';
  badgeCode: string;
  activationCondition: string;
  effectDescription: string;
  bonusPoints: number;
  requiredCount: number;
  maxUsesPerMatch: number;
  accentColor: string;
  surfaceClass: string;
}

export interface CricketRoleDef {
  /** Short code on the player card. */
  code: string;
  label: string;
  plural: string;
  accentColor: string;
}

export interface CricketLineupRow {
  role: CricketRole;
  count: number;
}

interface CricketCatalogPlayerBase {
  id: string;
  name: string;
  country: string;
  isAsian: boolean;
  league: CricketLeagueId;
  iplTeam?: string;
  role: CricketRole;
  source: 'catalog' | 'live';
}

/** Same ranks and points as soccer. Only a player retired from Tests, ODIs, T20Is and the IPL can be a Legend. */
export type CricketCatalogPlayer = CricketCatalogPlayerBase &
  (
    | { tier: 'LEGEND'; tierPoints: 10; retired: true }
    | { tier: Exclude<CricketTier, 'LEGEND'>; tierPoints: 1 | 3 | 5 | 7; retired?: false }
  );

export interface CricketApiPlayerSummary {
  id: string;
  name: string;
  country: string;
  isAsian: boolean;
  source: 'live' | 'catalog';
  leagueHint?: CricketLeagueId;
  iplTeam?: string;
  role?: CricketRole;
  tier?: CricketTier;
}

export interface CricketSeriesSummary {
  id: string;
  name: string;
  league: CricketLeagueId;
  startDate?: string;
  endDate?: string;
  matches?: number;
  squads?: number;
  odi?: number;
  t20?: number;
  test?: number;
}

export const CRICKET_LEAGUES: readonly CricketLeagueDef[] = [
  {
    id: 'INTERNATIONAL',
    name: 'International',
    shortLabel: 'International',
    tagline: 'Test, ODI & T20I national squads',
    squadFormat: '11-Player XI',
    playerPoolNote: 'ICC member nations across formats',
    apiSearchHint: 'International',
    accentColor: '#38BDF8',
  },
  {
    id: 'IPL',
    name: 'IPL',
    shortLabel: 'IPL',
    tagline: 'Indian Premier League franchises',
    squadFormat: '11-Player XI',
    playerPoolNote: '10 IPL franchises & marquee players',
    apiSearchHint: 'IPL',
    accentColor: '#F59E0B',
  },
] as const;

export const CRICKET_MODE_IDS: readonly SharedSportModeId[] = [
  'mode-auction',
  'mode-mystery',
  'mode-trivia',
] as const;

export const CRICKET_ROLES: Readonly<Record<CricketRole, CricketRoleDef>> = {
  WK: { code: 'WK', label: 'Wicketkeeper', plural: 'Wicketkeeper', accentColor: '#7DD3FC' },
  BAT: { code: 'BAT', label: 'Batsman', plural: 'Batsmen', accentColor: '#FFD23F' },
  ALL: { code: 'AR', label: 'All-rounder', plural: 'All-rounders', accentColor: '#C6A0FF' },
  BOWL: { code: 'BOWL', label: 'Bowler', plural: 'Bowlers', accentColor: '#5EEAD4' },
};

const IPL_TEAM_CODES: Readonly<Record<string, string>> = {
  'Chennai Super Kings': 'CSK',
  'Delhi Capitals': 'DC',
  'Gujarat Titans': 'GT',
  'Kolkata Knight Riders': 'KKR',
  'Lucknow Super Giants': 'LSG',
  'Mumbai Indians': 'MI',
  'Punjab Kings': 'PBKS',
  'Rajasthan Royals': 'RR',
  'Royal Challengers Bengaluru': 'RCB',
  'Sunrisers Hyderabad': 'SRH',
};

/** The line under the name on a card: the country, then the club's short code in the IPL. */
export function getCricketTeamLabel(player: Pick<CricketCatalogPlayer, 'league' | 'country' | 'iplTeam'>): string {
  if (player.league !== 'IPL' || !player.iplTeam) return player.country;
  return `${player.country} | ${IPL_TEAM_CODES[player.iplTeam] ?? player.iplTeam}`;
}

/** The XI on the pitch, top row first. Every cricket squad has this shape. */
export const CRICKET_LINEUP: readonly CricketLineupRow[] = [
  { role: 'WK', count: 1 },
  { role: 'BAT', count: 4 },
  { role: 'ALL', count: 2 },
  { role: 'BOWL', count: 4 },
];

/**
 * The three Cricket power cards defined for launch design.
 */
export const CRICKET_POWER_CARDS: readonly CricketPowerCardDef[] = [
  {
    id: 'ELITE_SQUAD',
    title: 'EliteSquad',
    category: 'BONUS',
    badgeCode: 'BONUS',
    activationCondition: '2+ Elite players in XI (Legends excluded)',
    effectDescription:
      'Rewards a high-ceiling starting XI when you hold at least 2 Elite-tier cricketers without relying on Legend cards.',
    bonusPoints: 5,
    requiredCount: 2,
    maxUsesPerMatch: 1,
    accentColor: '#C084FC',
    surfaceClass: 'from-purple-950/90 via-[#161036] to-[#080d22] border-purple-400/50',
  },
  {
    id: 'ASIA',
    title: 'Asia',
    category: 'BONUS',
    badgeCode: '+10 PTS',
    activationCondition: '6 players from Asia in your XI',
    effectDescription:
      'Field 6 Asian cricketers (India, Pakistan, Sri Lanka, Bangladesh, Afghanistan, Nepal, UAE & more) to earn +10 match points.',
    bonusPoints: 10,
    requiredCount: 6,
    maxUsesPerMatch: 1,
    accentColor: '#2EE8B5',
    surfaceClass: 'from-emerald-950/90 via-[#07262d] to-[#050f24] border-emerald-400/50',
  },
  {
    id: 'COUNTRYMEN',
    title: 'Countrymen',
    category: 'TRADE',
    badgeCode: 'TRADE',
    activationCondition: 'Same-country teammates in your XI',
    effectDescription:
      'Use compatriots from the same nation to trade 1 qualifying player for an available Cricket Legend card.',
    bonusPoints: 0,
    requiredCount: 3,
    maxUsesPerMatch: 3,
    accentColor: '#FFD23F',
    surfaceClass: 'from-amber-950/90 via-[#291b09] to-[#090d20] border-amber-400/55',
  },
] as const;

const ASIAN_CRICKET_COUNTRIES = new Set([
  'india',
  'pakistan',
  'sri lanka',
  'bangladesh',
  'afghanistan',
  'nepal',
  'united arab emirates',
  'uae',
  'oman',
  'hong kong',
  'singapore',
  'malaysia',
  'thailand',
  'kuwait',
  'bahrain',
  'qatar',
  'saudi arabia',
  'japan',
  'china',
  'uzbekistan',
  'bhutan',
  'maldives',
]);

export function isAsianCricketCountry(country: string | null | undefined): boolean {
  if (!country) return false;
  return ASIAN_CRICKET_COUNTRIES.has(country.trim().toLowerCase());
}

const TIER_POINTS = { BRONZE: 1, SILVER: 3, GOLD: 5, ELITE: 7 } as const;

const playerId = (league: CricketLeagueId, name: string) =>
  `cric-${league === 'IPL' ? 'ipl' : 'intl'}-${name.toLowerCase().replace(/[^a-z]+/g, '-')}`;

function buildCatalog(league: CricketLeagueId): CricketCatalogPlayer[] {
  const legends = CRICKET_LEGENDS.filter((p) => (league === 'IPL' ? p.iplTeam : p.international !== false)).map(
    (p): CricketCatalogPlayer => ({
      id: playerId(league, p.name),
      name: p.name,
      country: p.country,
      isAsian: isAsianCricketCountry(p.country),
      league,
      iplTeam: league === 'IPL' ? p.iplTeam : undefined,
      role: p.role,
      tier: 'LEGEND',
      tierPoints: 10,
      retired: true,
      source: 'catalog',
    })
  );
  const active = (league === 'IPL' ? CRICKET_IPL_PLAYERS : CRICKET_NATIONAL_PLAYERS).map(
    (p): CricketCatalogPlayer => ({
      id: playerId(league, p.name),
      name: p.name,
      country: p.country,
      isAsian: isAsianCricketCountry(p.country),
      league,
      iplTeam: p.iplTeam,
      role: p.role,
      tier: p.tier,
      tierPoints: TIER_POINTS[p.tier],
      source: 'catalog',
    })
  );
  return [...legends, ...active];
}

/** Every cricket player in the game. Also used when CRICKET_API_KEY is absent or upstream rate-limits. */
export const CRICKET_CATALOG_PLAYERS: readonly CricketCatalogPlayer[] = [
  ...buildCatalog('INTERNATIONAL'),
  ...buildCatalog('IPL'),
];

/** An example XI: the best current players of each role, one entry for each spot of CRICKET_LINEUP. */
/** One player of each rank, lowest first, for the pages that explain what a card is worth. */
export function getCricketRankSamples(league: CricketLeagueId): CricketCatalogPlayer[] {
  return (['BRONZE', 'SILVER', 'GOLD', 'ELITE', 'LEGEND'] as const).flatMap(
    (tier) => CRICKET_CATALOG_PLAYERS.find((player) => player.league === league && player.tier === tier) ?? []
  );
}

export function buildCricketCatalogXI(league: CricketLeagueId): CricketCatalogPlayer[] {
  const active = CRICKET_CATALOG_PLAYERS.filter((p) => p.league === league && p.tier !== 'LEGEND').sort(
    (a, b) => b.tierPoints - a.tierPoints
  );
  return CRICKET_LINEUP.flatMap(({ role, count }) => active.filter((p) => p.role === role).slice(0, count));
}
