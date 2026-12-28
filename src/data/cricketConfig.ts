import type { SharedSportModeId } from './sportsConfig.ts';

/**
 * Cricket supports strictly two leagues: International and IPL.
 */
export type CricketLeagueId = 'INTERNATIONAL' | 'IPL';

export type CricketRole = 'WK' | 'BAT' | 'ALL' | 'BOWL';

export type CricketTier = 'BRONZE' | 'SILVER' | 'GOLD' | 'ELITE' | 'LEGEND';

export type CricketPowerCardId =
  | 'COUNTRYMAN'
  | 'CLUBSIDE'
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
  badgeCode: string;
  rewardLabel: string;
  eligibleLeagues: readonly CricketLeagueId[];
  activationCondition: string;
  effectDescription: string;
  bonusPoints: number;
  requiredCount: number;
  requiredRole?: CricketRole;
  requiredTier?: CricketTier;
  distinctCountries?: boolean;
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
 * Final 8 Power Cards eligible strictly for Cricket — International.
 */
export const CRICKET_INTERNATIONAL_POWER_CARDS: readonly CricketPowerCardDef[] = [
  {
    id: 'COUNTRYMAN',
    title: 'Countryman',
    category: 'TRADE',
    badgeCode: 'TRADE',
    rewardLabel: 'Legend Trade',
    eligibleLeagues: ['INTERNATIONAL'],
    activationCondition: '3 players from the same country',
    effectDescription:
      'Field 3 players from the same country to trade 1 qualifying player for an available Legend.',
    bonusPoints: 0,
    requiredCount: 3,
    maxUsesPerMatch: 3,
    accentColor: '#FFD23F',
    surfaceClass: 'from-amber-950/90 via-[#291b09] to-[#090d20] border-amber-400/55',
  },
  {
    id: 'GOLD_DUCK',
    title: 'Gold Duck',
    category: 'TRADE',
    badgeCode: 'TRADE',
    rewardLabel: 'Legend Trade',
    eligibleLeagues: ['INTERNATIONAL'],
    activationCondition: '5 Gold players',
    effectDescription:
      'Field 5 Gold-tier players in your XI to unlock a Legend Trade.',
    bonusPoints: 0,
    requiredCount: 5,
    requiredTier: 'GOLD',
    maxUsesPerMatch: 1,
    accentColor: '#F59E0B',
    surfaceClass: 'from-yellow-950/90 via-[#2a1f08] to-[#090d20] border-yellow-400/50',
  },
  {
    id: 'ELITEMAN',
    title: 'Eliteman',
    category: 'BONUS',
    badgeCode: '+5 PTS',
    rewardLabel: '+5 points',
    eligibleLeagues: ['INTERNATIONAL'],
    activationCondition: '3 Elite players',
    effectDescription:
      'Field 3 Elite-tier players in your XI to earn +5 points.',
    bonusPoints: 5,
    requiredCount: 3,
    requiredTier: 'ELITE',
    maxUsesPerMatch: 1,
    accentColor: '#C084FC',
    surfaceClass: 'from-purple-950/90 via-[#161036] to-[#080d22] border-purple-400/50',
  },
  {
    id: 'CENTURY',
    title: 'Century',
    category: 'BONUS',
    badgeCode: '+10 PTS',
    rewardLabel: '+10 points',
    eligibleLeagues: ['INTERNATIONAL'],
    activationCondition: '2 Elite batsmen',
    effectDescription:
      'Field 2 Elite-tier batsmen in your XI to earn +10 points.',
    bonusPoints: 10,
    requiredCount: 2,
    requiredRole: 'BAT',
    requiredTier: 'ELITE',
    maxUsesPerMatch: 1,
    accentColor: '#38BDF8',
    surfaceClass: 'from-sky-950/90 via-[#0a223b] to-[#050f24] border-sky-400/50',
  },
  {
    id: 'HAT_TRICK',
    title: 'Hat-Trick',
    category: 'BONUS',
    badgeCode: '+10 PTS',
    rewardLabel: '+10 points',
    eligibleLeagues: ['INTERNATIONAL'],
    activationCondition: '2 Elite bowlers',
    effectDescription:
      'Field 2 Elite-tier bowlers in your XI to earn +10 points.',
    bonusPoints: 10,
    requiredCount: 2,
    requiredRole: 'BOWL',
    requiredTier: 'ELITE',
    maxUsesPerMatch: 1,
    accentColor: '#FB7185',
    surfaceClass: 'from-rose-950/90 via-[#2a0f1f] to-[#090d20] border-rose-400/50',
  },
  {
    id: 'ALL_ROUND_ATTACK',
    title: 'All-Round Attack',
    category: 'BONUS',
    badgeCode: '+10 PTS',
    rewardLabel: '+10 points',
    eligibleLeagues: ['INTERNATIONAL'],
    activationCondition: '2 Elite all-rounders',
    effectDescription:
      'Field 2 Elite-tier all-rounders in your XI to earn +10 points.',
    bonusPoints: 10,
    requiredCount: 2,
    requiredRole: 'ALL',
    requiredTier: 'ELITE',
    maxUsesPerMatch: 1,
    accentColor: '#2EE8B5',
    surfaceClass: 'from-emerald-950/90 via-[#07262d] to-[#050f24] border-emerald-400/50',
  },
  {
    id: 'WORLD_XI',
    title: 'World XI',
    category: 'BONUS',
    badgeCode: '+20 PTS',
    rewardLabel: '+20 points',
    eligibleLeagues: ['INTERNATIONAL'],
    activationCondition: '7 different countries',
    effectDescription:
      'Represent 7 different countries in your XI to earn +20 points.',
    bonusPoints: 20,
    requiredCount: 7,
    distinctCountries: true,
    maxUsesPerMatch: 1,
    accentColor: '#60A5FA',
    surfaceClass: 'from-blue-950/90 via-[#0a1d45] to-[#050f24] border-blue-400/55',
  },
  {
    id: 'STUMPING',
    title: 'Stumping',
    category: 'BONUS',
    badgeCode: '+5 PTS',
    rewardLabel: '+5 points',
    eligibleLeagues: ['INTERNATIONAL'],
    activationCondition: '1 Elite wicketkeeper',
    effectDescription:
      'Field 1 Elite-tier wicketkeeper in your XI to earn +5 points.',
    bonusPoints: 5,
    requiredCount: 1,
    requiredRole: 'WK',
    requiredTier: 'ELITE',
    maxUsesPerMatch: 1,
    accentColor: '#34D399',
    surfaceClass: 'from-teal-950/90 via-[#072529] to-[#050f24] border-teal-400/50',
  },
] as const;

/**
 * Final 7 Power Cards eligible strictly for Cricket — IPL.
 */
export const CRICKET_IPL_POWER_CARDS: readonly CricketPowerCardDef[] = [
  {
    id: 'CLUBSIDE',
    title: 'Clubside',
    category: 'TRADE',
    badgeCode: 'TRADE',
    rewardLabel: 'IPL Legend Trade',
    eligibleLeagues: ['IPL'],
    activationCondition: '3 players from the same IPL franchise',
    effectDescription:
      'Field 3 players from the same IPL franchise to trade 1 qualifying player for an available IPL Legend.',
    bonusPoints: 0,
    requiredCount: 3,
    maxUsesPerMatch: 3,
    accentColor: '#FFD23F',
    surfaceClass: 'from-amber-950/90 via-[#291b09] to-[#090d20] border-amber-400/55',
  },
  {
    id: 'GOLD_DUCK',
    title: 'Gold Duck',
    category: 'TRADE',
    badgeCode: 'TRADE',
    rewardLabel: 'IPL Legend Trade',
    eligibleLeagues: ['IPL'],
    activationCondition: '5 Gold players',
    effectDescription:
      'Field 5 Gold-tier players in your XI to unlock an IPL Legend Trade.',
    bonusPoints: 0,
    requiredCount: 5,
    requiredTier: 'GOLD',
    maxUsesPerMatch: 1,
    accentColor: '#F59E0B',
    surfaceClass: 'from-yellow-950/90 via-[#2a1f08] to-[#090d20] border-yellow-400/50',
  },
  {
    id: 'ELITEMAN',
    title: 'Eliteman',
    category: 'BONUS',
    badgeCode: '+5 PTS',
    rewardLabel: '+5 points',
    eligibleLeagues: ['IPL'],
    activationCondition: '3 Elite players',
    effectDescription:
      'Field 3 Elite-tier players in your XI to earn +5 points.',
    bonusPoints: 5,
    requiredCount: 3,
    requiredTier: 'ELITE',
    maxUsesPerMatch: 1,
    accentColor: '#C084FC',
    surfaceClass: 'from-purple-950/90 via-[#161036] to-[#080d22] border-purple-400/50',
  },
  {
    id: 'CENTURY',
    title: 'Century',
    category: 'BONUS',
    badgeCode: '+10 PTS',
    rewardLabel: '+10 points',
    eligibleLeagues: ['IPL'],
    activationCondition: '2 Elite batsmen',
    effectDescription:
      'Field 2 Elite-tier batsmen in your XI to earn +10 points.',
    bonusPoints: 10,
    requiredCount: 2,
    requiredRole: 'BAT',
    requiredTier: 'ELITE',
    maxUsesPerMatch: 1,
    accentColor: '#38BDF8',
    surfaceClass: 'from-sky-950/90 via-[#0a223b] to-[#050f24] border-sky-400/50',
  },
  {
    id: 'HAT_TRICK',
    title: 'Hat-Trick',
    category: 'BONUS',
    badgeCode: '+10 PTS',
    rewardLabel: '+10 points',
    eligibleLeagues: ['IPL'],
    activationCondition: '2 Elite bowlers',
    effectDescription:
      'Field 2 Elite-tier bowlers in your XI to earn +10 points.',
    bonusPoints: 10,
    requiredCount: 2,
    requiredRole: 'BOWL',
    requiredTier: 'ELITE',
    maxUsesPerMatch: 1,
    accentColor: '#FB7185',
    surfaceClass: 'from-rose-950/90 via-[#2a0f1f] to-[#090d20] border-rose-400/50',
  },
  {
    id: 'ALL_ROUND_ATTACK',
    title: 'All-Round Attack',
    category: 'BONUS',
    badgeCode: '+10 PTS',
    rewardLabel: '+10 points',
    eligibleLeagues: ['IPL'],
    activationCondition: '2 Elite all-rounders',
    effectDescription:
      'Field 2 Elite-tier all-rounders in your XI to earn +10 points.',
    bonusPoints: 10,
    requiredCount: 2,
    requiredRole: 'ALL',
    requiredTier: 'ELITE',
    maxUsesPerMatch: 1,
    accentColor: '#2EE8B5',
    surfaceClass: 'from-emerald-950/90 via-[#07262d] to-[#050f24] border-emerald-400/50',
  },
  {
    id: 'STUMPING',
    title: 'Stumping',
    category: 'BONUS',
    badgeCode: '+5 PTS',
    rewardLabel: '+5 points',
    eligibleLeagues: ['IPL'],
    activationCondition: '1 Elite wicketkeeper',
    effectDescription:
      'Field 1 Elite-tier wicketkeeper in your XI to earn +5 points.',
    bonusPoints: 5,
    requiredCount: 1,
    requiredRole: 'WK',
    requiredTier: 'ELITE',
    maxUsesPerMatch: 1,
    accentColor: '#34D399',
    surfaceClass: 'from-teal-950/90 via-[#072529] to-[#050f24] border-teal-400/50',
  },
] as const;

export const CRICKET_POWER_CARDS: readonly CricketPowerCardDef[] = [
  ...CRICKET_INTERNATIONAL_POWER_CARDS,
  ...CRICKET_IPL_POWER_CARDS,
] as const;

export function getCricketPowerCardsForLeague(league: CricketLeagueId): readonly CricketPowerCardDef[] {
  return league === 'INTERNATIONAL' ? CRICKET_INTERNATIONAL_POWER_CARDS : CRICKET_IPL_POWER_CARDS;
}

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
  { id: 'cric-intl-17', name: 'Nicholas Pooran', country: 'West Indies', isAsian: false, league: 'INTERNATIONAL', role: 'WK', tier: 'ELITE', tierPoints: 7, source: 'catalog' },
  { id: 'cric-intl-18', name: 'Paul Stirling', country: 'Ireland', isAsian: false, league: 'INTERNATIONAL', role: 'BAT', tier: 'GOLD', tierPoints: 5, source: 'catalog' },
  { id: 'cric-intl-19', name: 'Sikandar Raza', country: 'Zimbabwe', isAsian: false, league: 'INTERNATIONAL', role: 'ALL', tier: 'GOLD', tierPoints: 5, source: 'catalog' },
  { id: 'cric-intl-20', name: 'Bas de Leede', country: 'Netherlands', isAsian: false, league: 'INTERNATIONAL', role: 'ALL', tier: 'GOLD', tierPoints: 5, source: 'catalog' },
  { id: 'cric-intl-21', name: 'Richie Berrington', country: 'Scotland', isAsian: false, league: 'INTERNATIONAL', role: 'BAT', tier: 'SILVER', tierPoints: 3, source: 'catalog' },
  { id: 'cric-intl-22', name: 'Gerhard Erasmus', country: 'Namibia', isAsian: false, league: 'INTERNATIONAL', role: 'ALL', tier: 'SILVER', tierPoints: 3, source: 'catalog' },
  { id: 'cric-intl-23', name: 'Monank Patel', country: 'United States of America', isAsian: false, league: 'INTERNATIONAL', role: 'WK', tier: 'SILVER', tierPoints: 3, source: 'catalog' },
  { id: 'cric-intl-24', name: 'Sandeep Lamichhane', country: 'Nepal', isAsian: true, league: 'INTERNATIONAL', role: 'BOWL', tier: 'GOLD', tierPoints: 5, source: 'catalog' },
  { id: 'cric-intl-25', name: 'Zeeshan Maqsood', country: 'Oman', isAsian: true, league: 'INTERNATIONAL', role: 'ALL', tier: 'SILVER', tierPoints: 3, source: 'catalog' },
  { id: 'cric-intl-26', name: 'Muhammad Waseem', country: 'United Arab Emirates', isAsian: true, league: 'INTERNATIONAL', role: 'BAT', tier: 'SILVER', tierPoints: 3, source: 'catalog' },
  { id: 'cric-intl-27', name: 'Saad Bin Zafar', country: 'Canada', isAsian: false, league: 'INTERNATIONAL', role: 'ALL', tier: 'SILVER', tierPoints: 3, source: 'catalog' },
  { id: 'cric-intl-28', name: 'Brian Masaba', country: 'Uganda', isAsian: false, league: 'INTERNATIONAL', role: 'ALL', tier: 'BRONZE', tierPoints: 1, source: 'catalog' },
  { id: 'cric-intl-29', name: 'Assad Vala', country: 'Papua New Guinea', isAsian: false, league: 'INTERNATIONAL', role: 'ALL', tier: 'BRONZE', tierPoints: 1, source: 'catalog' },
  { id: 'cric-intl-30', name: 'Nizakat Khan', country: 'Hong Kong, China', isAsian: true, league: 'INTERNATIONAL', role: 'BAT', tier: 'BRONZE', tierPoints: 1, source: 'catalog' },
  { id: 'cric-intl-31', name: 'Collins Obuya', country: 'Kenya', isAsian: false, league: 'INTERNATIONAL', role: 'ALL', tier: 'BRONZE', tierPoints: 1, source: 'catalog' },
  { id: 'cric-intl-32', name: 'Delray Rawlins', country: 'Bermuda', isAsian: false, league: 'INTERNATIONAL', role: 'ALL', tier: 'BRONZE', tierPoints: 1, source: 'catalog' },
  { id: 'cric-intl-33', name: 'Virandeep Singh', country: 'Malaysia', isAsian: true, league: 'INTERNATIONAL', role: 'ALL', tier: 'BRONZE', tierPoints: 1, source: 'catalog' },
  { id: 'cric-intl-34', name: 'Surendran Chandramohan', country: 'Singapore', isAsian: true, league: 'INTERNATIONAL', role: 'BAT', tier: 'BRONZE', tierPoints: 1, source: 'catalog' },
  { id: 'cric-intl-35', name: 'Charles Perchard', country: 'Jersey', isAsian: false, league: 'INTERNATIONAL', role: 'BOWL', tier: 'BRONZE', tierPoints: 1, source: 'catalog' },
  { id: 'cric-intl-36', name: 'Wayne Madsen', country: 'Italy', isAsian: false, league: 'INTERNATIONAL', role: 'BAT', tier: 'BRONZE', tierPoints: 1, source: 'catalog' },
  { id: 'cric-intl-37', name: 'Ravija Sandaruwan', country: 'Kuwait', isAsian: true, league: 'INTERNATIONAL', role: 'BAT', tier: 'BRONZE', tierPoints: 1, source: 'catalog' },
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
