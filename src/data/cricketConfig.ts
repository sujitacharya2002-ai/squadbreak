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

export interface CricketLineupSlotSpec {
  role: CricketRole;
  label: string;
  count: number;
  accentColor: string;
}

export interface CricketCatalogPlayer {
  id: string;
  name: string;
  country: string;
  isAsian: boolean;
  league: CricketLeagueId;
  iplTeam?: string;
  role: CricketRole;
  tier: CricketTier;
  tierPoints: 1 | 3 | 5 | 7 | 10;
  source: 'catalog' | 'live';
}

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

export const CRICKET_LINEUP_BLUEPRINT: readonly CricketLineupSlotSpec[] = [
  { role: 'WK', label: 'Wicketkeeper', count: 1, accentColor: '#38BDF8' },
  { role: 'BAT', label: 'Batters', count: 4, accentColor: '#FFD23F' },
  { role: 'ALL', label: 'All-Rounders', count: 2, accentColor: '#2EE8B5' },
  { role: 'BOWL', label: 'Bowlers', count: 4, accentColor: '#C9A2FF' },
] as const;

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

/**
 * Curated fallback roster covering International & IPL stars.
 * Used when CRICKET_API_KEY is absent or upstream rate-limits.
 */
export const CRICKET_CATALOG_PLAYERS: readonly CricketCatalogPlayer[] = [
  { id: 'cric-intl-1', name: 'Virat Kohli', country: 'India', isAsian: true, league: 'INTERNATIONAL', role: 'BAT', tier: 'LEGEND', tierPoints: 10, source: 'catalog' },
  { id: 'cric-intl-2', name: 'Jasprit Bumrah', country: 'India', isAsian: true, league: 'INTERNATIONAL', role: 'BOWL', tier: 'ELITE', tierPoints: 7, source: 'catalog' },
  { id: 'cric-intl-3', name: 'Rohit Sharma', country: 'India', isAsian: true, league: 'INTERNATIONAL', role: 'BAT', tier: 'ELITE', tierPoints: 7, source: 'catalog' },
  { id: 'cric-intl-4', name: 'Pat Cummins', country: 'Australia', isAsian: false, league: 'INTERNATIONAL', role: 'BOWL', tier: 'ELITE', tierPoints: 7, source: 'catalog' },
  { id: 'cric-intl-5', name: 'Joe Root', country: 'England', isAsian: false, league: 'INTERNATIONAL', role: 'BAT', tier: 'ELITE', tierPoints: 7, source: 'catalog' },
  { id: 'cric-intl-6', name: 'Kane Williamson', country: 'New Zealand', isAsian: false, league: 'INTERNATIONAL', role: 'BAT', tier: 'GOLD', tierPoints: 5, source: 'catalog' },
  { id: 'cric-intl-7', name: 'Babar Azam', country: 'Pakistan', isAsian: true, league: 'INTERNATIONAL', role: 'BAT', tier: 'GOLD', tierPoints: 5, source: 'catalog' },
  { id: 'cric-intl-8', name: 'Shaheen Afridi', country: 'Pakistan', isAsian: true, league: 'INTERNATIONAL', role: 'BOWL', tier: 'GOLD', tierPoints: 5, source: 'catalog' },
  { id: 'cric-intl-9', name: 'Rashid Khan', country: 'Afghanistan', isAsian: true, league: 'INTERNATIONAL', role: 'ALL', tier: 'ELITE', tierPoints: 7, source: 'catalog' },
  { id: 'cric-intl-10', name: 'Ben Stokes', country: 'England', isAsian: false, league: 'INTERNATIONAL', role: 'ALL', tier: 'ELITE', tierPoints: 7, source: 'catalog' },
  { id: 'cric-intl-11', name: 'Kagiso Rabada', country: 'South Africa', isAsian: false, league: 'INTERNATIONAL', role: 'BOWL', tier: 'GOLD', tierPoints: 5, source: 'catalog' },
  { id: 'cric-intl-12', name: 'Mohammad Rizwan', country: 'Pakistan', isAsian: true, league: 'INTERNATIONAL', role: 'WK', tier: 'GOLD', tierPoints: 5, source: 'catalog' },
  { id: 'cric-intl-13', name: 'Wanindu Hasaranga', country: 'Sri Lanka', isAsian: true, league: 'INTERNATIONAL', role: 'ALL', tier: 'GOLD', tierPoints: 5, source: 'catalog' },
  { id: 'cric-intl-14', name: 'Shakib Al Hasan', country: 'Bangladesh', isAsian: true, league: 'INTERNATIONAL', role: 'ALL', tier: 'GOLD', tierPoints: 5, source: 'catalog' },
  { id: 'cric-intl-15', name: 'Jos Buttler', country: 'England', isAsian: false, league: 'INTERNATIONAL', role: 'WK', tier: 'ELITE', tierPoints: 7, source: 'catalog' },
  { id: 'cric-intl-16', name: 'Travis Head', country: 'Australia', isAsian: false, league: 'INTERNATIONAL', role: 'BAT', tier: 'ELITE', tierPoints: 7, source: 'catalog' },
  { id: 'cric-ipl-1', name: 'MS Dhoni', country: 'India', isAsian: true, league: 'IPL', iplTeam: 'Chennai Super Kings', role: 'WK', tier: 'LEGEND', tierPoints: 10, source: 'catalog' },
  { id: 'cric-ipl-2', name: 'Hardik Pandya', country: 'India', isAsian: true, league: 'IPL', iplTeam: 'Mumbai Indians', role: 'ALL', tier: 'ELITE', tierPoints: 7, source: 'catalog' },
  { id: 'cric-ipl-3', name: 'Suryakumar Yadav', country: 'India', isAsian: true, league: 'IPL', iplTeam: 'Mumbai Indians', role: 'BAT', tier: 'ELITE', tierPoints: 7, source: 'catalog' },
  { id: 'cric-ipl-4', name: 'Ravindra Jadeja', country: 'India', isAsian: true, league: 'IPL', iplTeam: 'Chennai Super Kings', role: 'ALL', tier: 'GOLD', tierPoints: 5, source: 'catalog' },
  { id: 'cric-ipl-5', name: 'Rishabh Pant', country: 'India', isAsian: true, league: 'IPL', iplTeam: 'Lucknow Super Giants', role: 'WK', tier: 'ELITE', tierPoints: 7, source: 'catalog' },
  { id: 'cric-ipl-6', name: 'Shubman Gill', country: 'India', isAsian: true, league: 'IPL', iplTeam: 'Gujarat Titans', role: 'BAT', tier: 'GOLD', tierPoints: 5, source: 'catalog' },
  { id: 'cric-ipl-7', name: 'Sanju Samson', country: 'India', isAsian: true, league: 'IPL', iplTeam: 'Rajasthan Royals', role: 'WK', tier: 'GOLD', tierPoints: 5, source: 'catalog' },
  { id: 'cric-ipl-8', name: 'Sunil Narine', country: 'West Indies', isAsian: false, league: 'IPL', iplTeam: 'Kolkata Knight Riders', role: 'ALL', tier: 'ELITE', tierPoints: 7, source: 'catalog' },
  { id: 'cric-ipl-9', name: 'Andre Russell', country: 'West Indies', isAsian: false, league: 'IPL', iplTeam: 'Kolkata Knight Riders', role: 'ALL', tier: 'GOLD', tierPoints: 5, source: 'catalog' },
  { id: 'cric-ipl-10', name: 'Heinrich Klaasen', country: 'South Africa', isAsian: false, league: 'IPL', iplTeam: 'Sunrisers Hyderabad', role: 'WK', tier: 'ELITE', tierPoints: 7, source: 'catalog' },
  { id: 'cric-ipl-11', name: 'Mitchell Starc', country: 'Australia', isAsian: false, league: 'IPL', iplTeam: 'Delhi Capitals', role: 'BOWL', tier: 'GOLD', tierPoints: 5, source: 'catalog' },
  { id: 'cric-ipl-12', name: 'Yashasvi Jaiswal', country: 'India', isAsian: true, league: 'IPL', iplTeam: 'Rajasthan Royals', role: 'BAT', tier: 'GOLD', tierPoints: 5, source: 'catalog' },
  { id: 'cric-ipl-13', name: 'Mohammed Siraj', country: 'India', isAsian: true, league: 'IPL', iplTeam: 'Gujarat Titans', role: 'BOWL', tier: 'GOLD', tierPoints: 5, source: 'catalog' },
  { id: 'cric-ipl-14', name: 'Arshdeep Singh', country: 'India', isAsian: true, league: 'IPL', iplTeam: 'Punjab Kings', role: 'BOWL', tier: 'GOLD', tierPoints: 5, source: 'catalog' },
  { id: 'cric-ipl-15', name: 'Matheesha Pathirana', country: 'Sri Lanka', isAsian: true, league: 'IPL', iplTeam: 'Chennai Super Kings', role: 'BOWL', tier: 'SILVER', tierPoints: 3, source: 'catalog' },
  { id: 'cric-ipl-16', name: 'AB de Villiers', country: 'South Africa', isAsian: false, league: 'IPL', iplTeam: 'Royal Challengers Bengaluru', role: 'BAT', tier: 'LEGEND', tierPoints: 10, source: 'catalog' },
] as const;
