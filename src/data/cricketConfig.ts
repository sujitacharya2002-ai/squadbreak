import { getCricketCustomRating } from './cricketCustomRatings.ts';
import { CRICKET_IPL_PLAYERS, CRICKET_LEGENDS, CRICKET_NATIONAL_PLAYERS } from './cricketPlayers.ts';
import type { SharedSportModeId } from './sportsConfig.ts';

/**
 * Cricket supports strictly two leagues: International and IPL.
 */
export type CricketLeagueId = 'INTERNATIONAL' | 'IPL';

export type CricketRole = 'WK' | 'BAT' | 'ALL' | 'BOWL';

export type CricketTier = 'BRONZE' | 'SILVER' | 'GOLD' | 'ELITE' | 'LEGEND';

export type CricketPowerCardId =
  | 'COUNTRYMAN'
  | 'FRANCHISE'
  | 'GOLD_DUCK'
  | 'ELITEMAN'
  | 'CENTURY'
  | 'HAT_TRICK'
  | 'ALL_ROUND_ATTACK'
  | 'WORLD_XI'
  | 'STUMPING';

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
  /** The players it asks for. Rank and role must match exactly, so a Legend is never Elite or Gold. */
  need: {
    count: number;
    tier?: CricketTier;
    role?: CricketRole;
    /** The players share a country or a franchise, or each come from another country. */
    from?: 'SAME_COUNTRY' | 'SAME_TEAM' | 'DIFFERENT_COUNTRIES';
    /** Reads after the count: "3 players from the same country". */
    text: string;
  };
  /** A trade card that works again for each new country or team. Without it: once per match. */
  worksOncePer?: 'country' | 'team';
  bonusPoints: number;
  accentColor: string;
}

export interface CricketRoleDef {
  /** Short code on the player card. */
  code: string;
  label: string;
  plural: string;
  accentColor: string;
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
  WK: { code: 'WK', label: 'Wicketkeeper', plural: 'Wicketkeepers', accentColor: '#7DD3FC' },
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
  return `${player.country} | ${getIplTeamCode(player.iplTeam)}`;
}

/**
 * Every cricket power card. Bonus points come and go with the players. A trade card is used by hand,
 * once per match, except Countryman and Clubside, which work once for each country or team.
 */
export const CRICKET_POWER_CARDS: Readonly<Record<CricketPowerCardId, CricketPowerCardDef>> = {
  COUNTRYMAN: {
    id: 'COUNTRYMAN',
    title: 'Countryman',
    category: 'TRADE',
    need: { count: 3, from: 'SAME_COUNTRY', text: 'players from the same country' },
    worksOncePer: 'country',
    bonusPoints: 0,
    accentColor: '#60A5FA',
  },
  FRANCHISE: {
    id: 'FRANCHISE',
    title: 'Clubside',
    category: 'TRADE',
    need: { count: 3, from: 'SAME_TEAM', text: 'players from the same team' },
    worksOncePer: 'team',
    bonusPoints: 0,
    accentColor: '#60A5FA',
  },
  GOLD_DUCK: {
    id: 'GOLD_DUCK',
    title: 'Gold Duck',
    category: 'TRADE',
    need: { count: 5, tier: 'GOLD', text: 'Gold players' },
    bonusPoints: 0,
    accentColor: '#FACC15',
  },
  ELITEMAN: {
    id: 'ELITEMAN',
    title: 'Eliteman',
    category: 'BONUS',
    need: { count: 3, tier: 'ELITE', text: 'Elite players' },
    bonusPoints: 5,
    accentColor: '#C084FC',
  },
  CENTURY: {
    id: 'CENTURY',
    title: 'Century',
    category: 'BONUS',
    need: { count: 2, tier: 'ELITE', role: 'BAT', text: 'Elite batsmen' },
    bonusPoints: 5,
    accentColor: '#FB923C',
  },
  HAT_TRICK: {
    id: 'HAT_TRICK',
    title: 'Hat-Trick',
    category: 'BONUS',
    need: { count: 2, tier: 'ELITE', role: 'BOWL', text: 'Elite bowlers' },
    bonusPoints: 5,
    accentColor: '#FB7185',
  },
  ALL_ROUND_ATTACK: {
    id: 'ALL_ROUND_ATTACK',
    title: 'All-Round Attack',
    category: 'BONUS',
    need: { count: 2, tier: 'ELITE', role: 'ALL', text: 'Elite all-rounders' },
    bonusPoints: 5,
    accentColor: '#34D399',
  },
  WORLD_XI: {
    id: 'WORLD_XI',
    title: 'World XI',
    category: 'BONUS',
    need: { count: 8, from: 'DIFFERENT_COUNTRIES', text: 'players from different countries' },
    bonusPoints: 10,
    accentColor: '#22D3EE',
  },
  STUMPING: {
    id: 'STUMPING',
    title: 'Stumping',
    category: 'BONUS',
    need: { count: 1, tier: 'ELITE', role: 'WK', text: 'Elite wicketkeeper' },
    bonusPoints: 5,
    accentColor: '#A3E635',
  },
};

/** The power cards of each competition, in the order they are shown. */
export const CRICKET_LEAGUE_POWER_CARDS: Readonly<Record<CricketLeagueId, readonly CricketPowerCardId[]>> = {
  INTERNATIONAL: [
    'COUNTRYMAN',
    'GOLD_DUCK',
    'ELITEMAN',
    'CENTURY',
    'HAT_TRICK',
    'ALL_ROUND_ATTACK',
    'WORLD_XI',
    'STUMPING',
  ],
  IPL: ['COUNTRYMAN', 'FRANCHISE', 'GOLD_DUCK', 'ELITEMAN', 'CENTURY', 'HAT_TRICK', 'ALL_ROUND_ATTACK', 'STUMPING'],
};

export const isCricketPowerCardId = (id: string): id is CricketPowerCardId => id in CRICKET_POWER_CARDS;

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
  'hong kong, china',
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

/** ICC Full Members (12 nations). Afghanistan is a Full Member; Nepal and others are Associate nations. */
const ICC_FULL_MEMBER_CRICKET_COUNTRIES = new Set([
  'india',
  'australia',
  'england',
  'new zealand',
  'south africa',
  'pakistan',
  'sri lanka',
  'west indies',
  'bangladesh',
  'afghanistan',
  'zimbabwe',
  'ireland',
]);

export function isAssociateCricketCountry(country: string | null | undefined): boolean {
  if (!country) return false;
  return !ICC_FULL_MEMBER_CRICKET_COUNTRIES.has(country.trim().toLowerCase());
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
    (p): CricketCatalogPlayer => {
      const custom = getCricketCustomRating(p.name);
      const tier: Exclude<CricketTier, 'LEGEND'> =
        custom && custom.tier !== 'LEGEND' ? custom.tier : p.tier;
      return {
        id: playerId(league, p.name),
        name: p.name,
        country: p.country,
        isAsian: isAsianCricketCountry(p.country),
        league,
        iplTeam: p.iplTeam,
        role: p.role,
        tier,
        tierPoints: TIER_POINTS[tier],
        source: 'catalog',
      };
    }
  );
  return [...legends, ...active];
}

/** Every cricket player in the game. Also used when CRICKET_API_KEY is absent or upstream rate-limits. */
export const CRICKET_CATALOG_PLAYERS: readonly CricketCatalogPlayer[] = [
  ...buildCatalog('INTERNATIONAL'),
  ...buildCatalog('IPL'),
];

/** One player of each rank, lowest first, for the pages that explain what a card is worth. */
export function getCricketRankSamples(league: CricketLeagueId): CricketCatalogPlayer[] {
  return (['BRONZE', 'SILVER', 'GOLD', 'ELITE', 'LEGEND'] as const).flatMap(
    (tier) => CRICKET_CATALOG_PLAYERS.find((player) => player.league === league && player.tier === tier) ?? []
  );
}

/** An example XI: the best current players of each role, from the wicketkeeper down to the bowlers. */
export function buildCricketCatalogXI(league: CricketLeagueId, counts: Record<CricketRole, number>): CricketCatalogPlayer[] {
  const active = CRICKET_CATALOG_PLAYERS.filter((p) => p.league === league && p.tier !== 'LEGEND').sort(
    (a, b) => b.tierPoints - a.tierPoints
  );
  return (['WK', 'BAT', 'ALL', 'BOWL'] as const).flatMap((role) => active.filter((p) => p.role === role).slice(0, counts[role]));
}

/** CSK for Chennai Super Kings. */
export const getIplTeamCode = (team: string): string => IPL_TEAM_CODES[team] ?? team;
