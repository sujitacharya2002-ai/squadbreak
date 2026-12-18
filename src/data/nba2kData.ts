import {
  NBA_POSITIONS,
  type NbaGameModeId,
  type NbaLineupScore,
  type NbaPlayerCard,
  type NbaPosition,
  type NbaPowerUnlocks,
  type NbaStartingFiveSlots,
  type NbaTier,
} from '../types/nba2k.ts';
import preloadedData from './nba2kPreloaded.json' with { type: 'json' };

export const NBA_2K_API_KEY = '2k_4f2s86nzlkdgqljywb4fforf4mu9y8wq';
export const NBA_2K_API_BASE = 'https://api.nba2kapi.com/api/players';

const EAST_TEAMS = new Set([
  'Boston Celtics',
  'Brooklyn Nets',
  'New York Knicks',
  'Philadelphia 76ers',
  'Toronto Raptors',
  'Chicago Bulls',
  'Cleveland Cavaliers',
  'Detroit Pistons',
  'Indiana Pacers',
  'Milwaukee Bucks',
  'Atlanta Hawks',
  'Charlotte Hornets',
  'Miami Heat',
  'Orlando Magic',
  'Washington Wizards',
]);

// Curated All-Star player names (2025/2026 All-Star roster & perennial All-Stars)
const ALL_STAR_NAMES = new Set([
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
  'devin booker',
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
  'joel embiid',
  'bam adebayo',
  'tyrese haliburton',
  'tyrese maxey',
  'paolo banchero',
  'scottie barnes',
  'franz wagner',
  'kawhi leonard',
  'jimmy butler',
  'domantas sabonis',
  'ja morant',
  'zion williamson',
  'chet holmgren',
  'lauri markkanen',
  'lamelo ball',
  'de\'aaron fox',
]);

// Real jersey numbers and nationalities for iconic NBA athletes
const PLAYER_IDENTITY_MAP: Record<string, { num: number; nationality: string }> = {
  'victor wembanyama': { num: 1, nationality: 'France' },
  'luka doncic': { num: 77, nationality: 'Slovenia' },
  'stephen curry': { num: 30, nationality: 'USA' },
  'shai gilgeous-alexander': { num: 2, nationality: 'Canada' },
  'giannis antetokounmpo': { num: 34, nationality: 'Greece' },
  'nikola jokic': { num: 15, nationality: 'Serbia' },
  'anthony edwards': { num: 5, nationality: 'USA' },
  'jalen brunson': { num: 11, nationality: 'USA' },
  'jayson tatum': { num: 0, nationality: 'USA' },
  'lebron james': { num: 23, nationality: 'USA' },
  'kevin durant': { num: 35, nationality: 'USA' },
  'devin booker': { num: 1, nationality: 'USA' },
  'donovan mitchell': { num: 45, nationality: 'USA' },
  'joel embiid': { num: 21, nationality: 'Cameroon' },
  'bam adebayo': { num: 13, nationality: 'USA' },
  'tyrese haliburton': { num: 0, nationality: 'USA' },
  'trae young': { num: 11, nationality: 'USA' },
  'ja morant': { num: 12, nationality: 'USA' },
  'chet holmgren': { num: 7, nationality: 'USA' },
  'domantas sabonis': { num: 11, nationality: 'Lithuania' },
  'franz wagner': { num: 22, nationality: 'Germany' },
  'josh giddey': { num: 3, nationality: 'Australia' },
  'dennis schroder': { num: 17, nationality: 'Germany' },
  'santi aldama': { num: 7, nationality: 'Spain' },
  'karl-anthony towns': { num: 32, nationality: 'USA' },
  'cade cunningham': { num: 2, nationality: 'USA' },
  'paolo banchero': { num: 5, nationality: 'USA' },
  'alperen sengun': { num: 28, nationality: 'Turkey' },
  'lauri markkanen': { num: 23, nationality: 'Finland' },
  'jamal murray': { num: 27, nationality: 'Canada' },
  'kyrie irving': { num: 11, nationality: 'USA' },
  'damian lillard': { num: 0, nationality: 'USA' },
  'anthony davis': { num: 3, nationality: 'USA' },
  'rudy gobert': { num: 27, nationality: 'France' },
  'kristaps porzingis': { num: 8, nationality: 'Latvia' },
  'scottie barnes': { num: 4, nationality: 'USA' },
  'darius garland': { num: 10, nationality: 'USA' },
  'jaylen brown': { num: 7, nationality: 'USA' },
  'jimmy butler': { num: 22, nationality: 'USA' },
  'kawhi leonard': { num: 2, nationality: 'USA' },
  'paul george': { num: 8, nationality: 'USA' },
  'zion williamson': { num: 1, nationality: 'USA' },
  'tyrese maxey': { num: 0, nationality: 'USA' },
  'pascal siakam': { num: 43, nationality: 'Cameroon' },
  'og anunoby': { num: 8, nationality: 'England' },
  'rj barrett': { num: 9, nationality: 'Canada' },
  'luguentz dort': { num: 5, nationality: 'Canada' },
  'dyson daniels': { num: 5, nationality: 'Australia' },
  'ben simmons': { num: 10, nationality: 'Australia' },
  'ivica zubac': { num: 40, nationality: 'Croatia' },
  'bojan bogdanovic': { num: 44, nationality: 'Croatia' },
  'nikola vucevic': { num: 9, nationality: 'Montenegro' },
  'clint capela': { num: 15, nationality: 'Switzerland' },
  'deni avdija': { num: 8, nationality: 'Israel' },
  'rui hachimura': { num: 28, nationality: 'Japan' },
  'james harden': { num: 1, nationality: 'USA' },
  'de\'aaron fox': { num: 5, nationality: 'USA' },
  'evan mobley': { num: 4, nationality: 'USA' },
  'jalen williams': { num: 8, nationality: 'USA' },
  'tyler herro': { num: 14, nationality: 'USA' },
  'lamelo ball': { num: 1, nationality: 'USA' },
  'jaren jackson jr.': { num: 13, nationality: 'USA' },
};

export function getTeamConference(teamName: string): 'East' | 'West' {
  for (const east of EAST_TEAMS) {
    if (
      teamName.toLowerCase().includes(east.toLowerCase()) ||
      east.toLowerCase().includes(teamName.toLowerCase())
    ) {
      return 'East';
    }
  }
  return 'West';
}

export function resolvePlayerIdentity(name: string): { num: number; nationality: string } {
  const norm = name.trim().toLowerCase();
  if (PLAYER_IDENTITY_MAP[norm]) return PLAYER_IDENTITY_MAP[norm];
  let hash = 0;
  for (let i = 0; i < norm.length; i++) {
    hash = (hash * 31 + norm.charCodeAt(i)) % 97;
  }
  return { num: (Math.abs(hash) % 44) + 1, nationality: 'USA' };
}

// 4 Active Card Rarity Tiers + Retired-Only Legend Tier:
// Bronze (1P), Silver (3P), Gold (5P), Elite (7P) — Legend (10P) is strictly retired NBA icons only!
export function computeNbaTier(overall: number): {
  tier: NbaTier;
  tierPoints: 1 | 3 | 5 | 7 | 10;
} {
  if (overall >= 88) return { tier: 'ELITE', tierPoints: 7 };
  if (overall >= 84) return { tier: 'GOLD', tierPoints: 5 };
  if (overall >= 81) return { tier: 'SILVER', tierPoints: 3 };
  return { tier: 'BRONZE', tierPoints: 1 };
}

export function normalizeRawNbaPlayer(raw: any): NbaPlayerCard {
  const overall = Number(raw.overall) || 78;
  const { tier, tierPoints } = computeNbaTier(overall);
  const rawPositions: string[] =
    Array.isArray(raw.positions) && raw.positions.length > 0 ? raw.positions : ['SG'];
  const validPositions: NbaPosition[] = rawPositions.filter((p): p is NbaPosition =>
    NBA_POSITIONS.includes(p as NbaPosition)
  );
  const finalPositions: NbaPosition[] = validPositions.length > 0 ? validPositions : ['SG'];
  const primaryPosition: NbaPosition = finalPositions[0];

  const team = raw.team || 'NBA All-Stars';
  const conference = getTeamConference(team);
  const name = raw.name || 'NBA Player';
  const identity = resolvePlayerIdentity(name);
  const isAllStar = ALL_STAR_NAMES.has(name.trim().toLowerCase()) || overall >= 89;

  return {
    id: String(raw.id || raw._id || `nba-${name.toLowerCase().replace(/\s+/g, '-')}`),
    name,
    overall,
    positions: finalPositions,
    primaryPosition,
    team,
    conference,
    nationality: identity.nationality,
    jerseyNumber: identity.num,
    isAllStar,
    archetype: raw.archetype || 'All-Around Playmaker',
    height: raw.height || "6'6\"",
    weight: raw.weight || '215 lbs',
    playerImage: raw.playerImage || '',
    teamImg: raw.teamImg || '',
    tier,
    tierPoints,
    badges: {
      bronze: Number(raw.badges?.bronze) || 0,
      silver: Number(raw.badges?.silver) || 0,
      gold: Number(raw.badges?.gold) || 0,
      hallOfFame: Number(raw.badges?.hallOfFame) || 0,
      total: Number(raw.badges?.total) || 0,
    },
    attributes: {
      threePointShot: Number(raw.attributes?.threePointShot) || 75,
      midRangeShot: Number(raw.attributes?.midRangeShot) || 75,
      drivingDunk: Number(raw.attributes?.drivingDunk) || 70,
      perimeterDefense: Number(raw.attributes?.perimeterDefense) || 70,
      interiorDefense: Number(raw.attributes?.interiorDefense) || 70,
      block: Number(raw.attributes?.block) || 60,
      steal: Number(raw.attributes?.steal) || 60,
      passAccuracy: Number(raw.attributes?.passAccuracy) || 70,
      speed: Number(raw.attributes?.speed) || 75,
    },
  };
}

export const NBA_2K_SEED_PLAYERS: NbaPlayerCard[] = (preloadedData as any[]).map(normalizeRawNbaPlayer);

// Classic All-Time NBA Legends available through the Legendary Power Card (10 PTS)
export const NBA_CLASSIC_LEGENDS: NbaPlayerCard[] = [
  {
    id: 'legend-magic-johnson',
    name: 'Magic Johnson',
    overall: 99,
    positions: ['PG', 'SG'],
    primaryPosition: 'PG',
    team: 'Los Angeles Lakers',
    conference: 'West',
    nationality: 'USA',
    jerseyNumber: 32,
    isAllStar: true,
    isClassicLegend: true,
    archetype: 'Showtime Floor General',
    height: "6'9\"",
    weight: '215 lbs',
    playerImage: '',
    teamImg: '',
    tier: 'LEGEND',
    tierPoints: 10,
    badges: { bronze: 0, silver: 0, gold: 12, hallOfFame: 18, total: 30 },
    attributes: {
      threePointShot: 82,
      midRangeShot: 90,
      drivingDunk: 84,
      perimeterDefense: 86,
      interiorDefense: 82,
      block: 70,
      steal: 90,
      passAccuracy: 99,
      speed: 88,
    },
  },
  {
    id: 'legend-allen-iverson',
    name: 'Allen Iverson',
    overall: 97,
    positions: ['PG', 'SG'],
    primaryPosition: 'PG',
    team: 'Philadelphia 76ers',
    conference: 'East',
    nationality: 'USA',
    jerseyNumber: 3,
    isAllStar: true,
    isClassicLegend: true,
    archetype: 'Ankle-Breaker Scorer',
    height: "6'0\"",
    weight: '165 lbs',
    playerImage: '',
    teamImg: '',
    tier: 'LEGEND',
    tierPoints: 10,
    badges: { bronze: 0, silver: 0, gold: 10, hallOfFame: 16, total: 26 },
    attributes: {
      threePointShot: 86,
      midRangeShot: 95,
      drivingDunk: 82,
      perimeterDefense: 85,
      interiorDefense: 60,
      block: 50,
      steal: 95,
      passAccuracy: 88,
      speed: 99,
    },
  },
  {
    id: 'legend-michael-jordan',
    name: 'Michael Jordan',
    overall: 99,
    positions: ['SG', 'SF'],
    primaryPosition: 'SG',
    team: 'Chicago Bulls',
    conference: 'East',
    nationality: 'USA',
    jerseyNumber: 23,
    isAllStar: true,
    isClassicLegend: true,
    archetype: 'GOAT Two-Way Finisher',
    height: "6'6\"",
    weight: '216 lbs',
    playerImage: '',
    teamImg: '',
    tier: 'LEGEND',
    tierPoints: 10,
    badges: { bronze: 0, silver: 0, gold: 10, hallOfFame: 24, total: 34 },
    attributes: {
      threePointShot: 84,
      midRangeShot: 99,
      drivingDunk: 99,
      perimeterDefense: 99,
      interiorDefense: 86,
      block: 82,
      steal: 98,
      passAccuracy: 88,
      speed: 98,
    },
  },
  {
    id: 'legend-kobe-bryant',
    name: 'Kobe Bryant',
    overall: 99,
    positions: ['SG', 'SF'],
    primaryPosition: 'SG',
    team: 'Los Angeles Lakers',
    conference: 'West',
    nationality: 'USA',
    jerseyNumber: 24,
    isAllStar: true,
    isClassicLegend: true,
    archetype: 'Mamba Clutch Scorer',
    height: "6'6\"",
    weight: '212 lbs',
    playerImage: '',
    teamImg: '',
    tier: 'LEGEND',
    tierPoints: 10,
    badges: { bronze: 0, silver: 0, gold: 12, hallOfFame: 22, total: 34 },
    attributes: {
      threePointShot: 88,
      midRangeShot: 99,
      drivingDunk: 96,
      perimeterDefense: 96,
      interiorDefense: 82,
      block: 76,
      steal: 92,
      passAccuracy: 85,
      speed: 95,
    },
  },
  {
    id: 'legend-larry-bird',
    name: 'Larry Bird',
    overall: 98,
    positions: ['SF', 'PF'],
    primaryPosition: 'SF',
    team: 'Boston Celtics',
    conference: 'East',
    nationality: 'USA',
    jerseyNumber: 33,
    isAllStar: true,
    isClassicLegend: true,
    archetype: 'Clutch Point Forward',
    height: "6'9\"",
    weight: '220 lbs',
    playerImage: '',
    teamImg: '',
    tier: 'LEGEND',
    tierPoints: 10,
    badges: { bronze: 0, silver: 0, gold: 12, hallOfFame: 20, total: 32 },
    attributes: {
      threePointShot: 97,
      midRangeShot: 98,
      drivingDunk: 78,
      perimeterDefense: 88,
      interiorDefense: 86,
      block: 78,
      steal: 88,
      passAccuracy: 94,
      speed: 82,
    },
  },
  {
    id: 'legend-julius-erving',
    name: 'Julius Erving',
    overall: 97,
    positions: ['SF', 'SG'],
    primaryPosition: 'SF',
    team: 'Philadelphia 76ers',
    conference: 'East',
    nationality: 'USA',
    jerseyNumber: 6,
    isAllStar: true,
    isClassicLegend: true,
    archetype: 'High-Flying Slasher',
    height: "6'7\"",
    weight: '210 lbs',
    playerImage: '',
    teamImg: '',
    tier: 'LEGEND',
    tierPoints: 10,
    badges: { bronze: 0, silver: 0, gold: 10, hallOfFame: 18, total: 28 },
    attributes: {
      threePointShot: 78,
      midRangeShot: 90,
      drivingDunk: 99,
      perimeterDefense: 90,
      interiorDefense: 84,
      block: 88,
      steal: 90,
      passAccuracy: 84,
      speed: 94,
    },
  },
  {
    id: 'legend-tim-duncan',
    name: 'Tim Duncan',
    overall: 98,
    positions: ['PF', 'C'],
    primaryPosition: 'PF',
    team: 'San Antonio Spurs',
    conference: 'West',
    nationality: 'USA',
    jerseyNumber: 21,
    isAllStar: true,
    isClassicLegend: true,
    archetype: 'Fundamental Paint Anchor',
    height: "6'11\"",
    weight: '250 lbs',
    playerImage: '',
    teamImg: '',
    tier: 'LEGEND',
    tierPoints: 10,
    badges: { bronze: 0, silver: 0, gold: 12, hallOfFame: 20, total: 32 },
    attributes: {
      threePointShot: 68,
      midRangeShot: 93,
      drivingDunk: 88,
      perimeterDefense: 82,
      interiorDefense: 99,
      block: 96,
      steal: 76,
      passAccuracy: 84,
      speed: 78,
    },
  },
  {
    id: 'legend-dirk-nowitzki',
    name: 'Dirk Nowitzki',
    overall: 97,
    positions: ['PF', 'C'],
    primaryPosition: 'PF',
    team: 'Dallas Mavericks',
    conference: 'West',
    nationality: 'Germany',
    jerseyNumber: 41,
    isAllStar: true,
    isClassicLegend: true,
    archetype: 'Fadeaway Stretch Big',
    height: "7'0\"",
    weight: '245 lbs',
    playerImage: '',
    teamImg: '',
    tier: 'LEGEND',
    tierPoints: 10,
    badges: { bronze: 0, silver: 0, gold: 11, hallOfFame: 18, total: 29 },
    attributes: {
      threePointShot: 95,
      midRangeShot: 99,
      drivingDunk: 80,
      perimeterDefense: 76,
      interiorDefense: 84,
      block: 80,
      steal: 72,
      passAccuracy: 80,
      speed: 76,
    },
  },
  {
    id: 'legend-shaquille-oneal',
    name: "Shaquille O'Neal",
    overall: 98,
    positions: ['C'],
    primaryPosition: 'C',
    team: 'Los Angeles Lakers',
    conference: 'West',
    nationality: 'USA',
    jerseyNumber: 34,
    isAllStar: true,
    isClassicLegend: true,
    archetype: 'Unstoppable Diesel Center',
    height: "7'1\"",
    weight: '325 lbs',
    playerImage: '',
    teamImg: '',
    tier: 'LEGEND',
    tierPoints: 10,
    badges: { bronze: 0, silver: 0, gold: 10, hallOfFame: 20, total: 30 },
    attributes: {
      threePointShot: 40,
      midRangeShot: 68,
      drivingDunk: 99,
      perimeterDefense: 72,
      interiorDefense: 98,
      block: 96,
      steal: 70,
      passAccuracy: 78,
      speed: 78,
    },
  },
  {
    id: 'legend-hakeem-olajuwon',
    name: 'Hakeem Olajuwon',
    overall: 98,
    positions: ['C', 'PF'],
    primaryPosition: 'C',
    team: 'Houston Rockets',
    conference: 'West',
    nationality: 'Nigeria',
    jerseyNumber: 34,
    isAllStar: true,
    isClassicLegend: true,
    archetype: 'Dream Shake Rim Protector',
    height: "7'0\"",
    weight: '255 lbs',
    playerImage: '',
    teamImg: '',
    tier: 'LEGEND',
    tierPoints: 10,
    badges: { bronze: 0, silver: 0, gold: 10, hallOfFame: 20, total: 30 },
    attributes: {
      threePointShot: 65,
      midRangeShot: 91,
      drivingDunk: 92,
      perimeterDefense: 86,
      interiorDefense: 99,
      block: 99,
      steal: 88,
      passAccuracy: 80,
      speed: 84,
    },
  },
  {
    id: 'legend-isiah-thomas',
    name: 'Isiah Thomas',
    overall: 97,
    positions: ['PG'],
    primaryPosition: 'PG',
    team: 'Detroit Pistons',
    conference: 'East',
    nationality: 'USA',
    jerseyNumber: 11,
    isAllStar: true,
    isClassicLegend: true,
    archetype: 'Bad Boys Floor General',
    height: "6'1\"",
    weight: '180 lbs',
    playerImage: '',
    teamImg: '',
    tier: 'LEGEND',
    tierPoints: 10,
    badges: { bronze: 0, silver: 0, gold: 11, hallOfFame: 17, total: 28 },
    attributes: {
      threePointShot: 82,
      midRangeShot: 91,
      drivingDunk: 78,
      perimeterDefense: 89,
      interiorDefense: 65,
      block: 52,
      steal: 92,
      passAccuracy: 97,
      speed: 96,
    },
  },
  {
    id: 'legend-dwyane-wade',
    name: 'Dwyane Wade',
    overall: 97,
    positions: ['SG', 'PG'],
    primaryPosition: 'SG',
    team: 'Miami Heat',
    conference: 'East',
    nationality: 'USA',
    jerseyNumber: 3,
    isAllStar: true,
    isClassicLegend: true,
    archetype: 'Flash Two-Way Slasher',
    height: "6'4\"",
    weight: '220 lbs',
    playerImage: '',
    teamImg: '',
    tier: 'LEGEND',
    tierPoints: 10,
    badges: { bronze: 0, silver: 0, gold: 10, hallOfFame: 18, total: 28 },
    attributes: {
      threePointShot: 78,
      midRangeShot: 92,
      drivingDunk: 97,
      perimeterDefense: 93,
      interiorDefense: 82,
      block: 86,
      steal: 91,
      passAccuracy: 87,
      speed: 97,
    },
  },
  {
    id: 'legend-kevin-garnett',
    name: 'Kevin Garnett',
    overall: 98,
    positions: ['PF', 'C'],
    primaryPosition: 'PF',
    team: 'Boston Celtics',
    conference: 'East',
    nationality: 'USA',
    jerseyNumber: 5,
    isAllStar: true,
    isClassicLegend: true,
    archetype: 'Big Ticket Defensive Anchor',
    height: "6'11\"",
    weight: '240 lbs',
    playerImage: '',
    teamImg: '',
    tier: 'LEGEND',
    tierPoints: 10,
    badges: { bronze: 0, silver: 0, gold: 11, hallOfFame: 19, total: 30 },
    attributes: {
      threePointShot: 74,
      midRangeShot: 93,
      drivingDunk: 92,
      perimeterDefense: 90,
      interiorDefense: 99,
      block: 95,
      steal: 86,
      passAccuracy: 85,
      speed: 86,
    },
  },
  {
    id: 'legend-patrick-ewing',
    name: 'Patrick Ewing',
    overall: 97,
    positions: ['C'],
    primaryPosition: 'C',
    team: 'New York Knicks',
    conference: 'East',
    nationality: 'USA',
    jerseyNumber: 33,
    isAllStar: true,
    isClassicLegend: true,
    archetype: 'Garden Rim Enforcer',
    height: "7'0\"",
    weight: '240 lbs',
    playerImage: '',
    teamImg: '',
    tier: 'LEGEND',
    tierPoints: 10,
    badges: { bronze: 0, silver: 0, gold: 10, hallOfFame: 17, total: 27 },
    attributes: {
      threePointShot: 55,
      midRangeShot: 91,
      drivingDunk: 90,
      perimeterDefense: 75,
      interiorDefense: 97,
      block: 97,
      steal: 76,
      passAccuracy: 74,
      speed: 78,
    },
  },
  {
    id: 'legend-john-stockton',
    name: 'John Stockton',
    overall: 97,
    positions: ['PG'],
    primaryPosition: 'PG',
    team: 'Utah Jazz',
    conference: 'West',
    nationality: 'USA',
    jerseyNumber: 12,
    isAllStar: true,
    isClassicLegend: true,
    archetype: 'All-Time Assist Maestro',
    height: "6'1\"",
    weight: '170 lbs',
    playerImage: '',
    teamImg: '',
    tier: 'LEGEND',
    tierPoints: 10,
    badges: { bronze: 0, silver: 0, gold: 11, hallOfFame: 18, total: 29 },
    attributes: {
      threePointShot: 90,
      midRangeShot: 90,
      drivingDunk: 55,
      perimeterDefense: 92,
      interiorDefense: 62,
      block: 50,
      steal: 99,
      passAccuracy: 99,
      speed: 90,
    },
  },
  {
    id: 'legend-clyde-drexler',
    name: 'Clyde Drexler',
    overall: 96,
    positions: ['SG', 'SF'],
    primaryPosition: 'SF',
    team: 'Portland Trail Blazers',
    conference: 'West',
    nationality: 'USA',
    jerseyNumber: 22,
    isAllStar: true,
    isClassicLegend: true,
    archetype: 'Clyde the Glide Finisher',
    height: "6'7\"",
    weight: '210 lbs',
    playerImage: '',
    teamImg: '',
    tier: 'LEGEND',
    tierPoints: 10,
    badges: { bronze: 0, silver: 0, gold: 10, hallOfFame: 16, total: 26 },
    attributes: {
      threePointShot: 82,
      midRangeShot: 88,
      drivingDunk: 98,
      perimeterDefense: 88,
      interiorDefense: 78,
      block: 76,
      steal: 92,
      passAccuracy: 86,
      speed: 95,
    },
  },
];

export function getModePlayerPool(
  mode: NbaGameModeId,
  sourcePool: NbaPlayerCard[] = NBA_2K_SEED_PLAYERS
): NbaPlayerCard[] {
  if (mode === 'EAST') {
    return sourcePool.filter((p) => p.conference === 'East');
  }
  if (mode === 'WEST') {
    return sourcePool.filter((p) => p.conference === 'West');
  }
  return sourcePool;
}

// Legends are strictly RETIRED NBA Hall-of-Fame players only
export function getModeLegendsPool(mode: NbaGameModeId): NbaPlayerCard[] {
  if (mode === 'EAST') {
    return NBA_CLASSIC_LEGENDS.filter((p) => p.conference === 'East');
  }
  if (mode === 'WEST') {
    return NBA_CLASSIC_LEGENDS.filter((p) => p.conference === 'West');
  }
  return NBA_CLASSIC_LEGENDS;
}

export function createEmptyStartingFive(): NbaStartingFiveSlots {
  return {
    PG: null,
    SG: null,
    SF: null,
    PF: null,
    C: null,
  };
}

export function shuffleNbaCards<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildSingleNbaDeck(
  mode: NbaGameModeId = 'REGULAR',
  pool: NbaPlayerCard[] = NBA_2K_SEED_PLAYERS
): NbaPlayerCard[] {
  const filtered = getModePlayerPool(mode, pool);
  return shuffleNbaCards(filtered);
}

// Smartly arrange 5 cards into the 5 court positions (PG, SG, SF, PF, C)
// Maximizing the number of legally matched positions via exact small-set search (5! = 120 perms)
export function optimizeFiveCardCourtPlacement(cards: NbaPlayerCard[]): NbaStartingFiveSlots {
  const list = cards.slice(0, 5);
  if (list.length === 0) return createEmptyStartingFive();

  let bestScore = -1;
  let bestAssign: (NbaPlayerCard | null)[] = [null, null, null, null, null];

  const used = new Array<boolean>(list.length).fill(false);
  const current: (NbaPlayerCard | null)[] = [null, null, null, null, null];

  const backtrack = (posIdx: number, matchedCount: number, primaryCount: number) => {
    if (posIdx === 5) {
      const score = matchedCount * 100 + primaryCount * 10;
      if (score > bestScore) {
        bestScore = score;
        bestAssign = [...current];
      }
      return;
    }

    const pos = NBA_POSITIONS[posIdx];
    let assignedAny = false;
    for (let i = 0; i < list.length; i++) {
      if (used[i]) continue;
      used[i] = true;
      current[posIdx] = list[i];
      const isMatch = list[i].positions.includes(pos) ? 1 : 0;
      const isPrimary = list[i].primaryPosition === pos ? 1 : 0;
      backtrack(posIdx + 1, matchedCount + isMatch, primaryCount + isPrimary);
      used[i] = false;
      current[posIdx] = null;
      assignedAny = true;
    }

    if (!assignedAny) {
      backtrack(posIdx + 1, matchedCount, primaryCount);
    }
  };

  backtrack(0, 0, 0);

  return {
    PG: bestAssign[0],
    SG: bestAssign[1],
    SF: bestAssign[2],
    PF: bestAssign[3],
    C: bestAssign[4],
  };
}

export function dealInitialNbaMatch(
  mode: NbaGameModeId = 'REGULAR',
  sourcePool: NbaPlayerCard[] = NBA_2K_SEED_PLAYERS,
  numPlayers: number = 4
): {
  slotsBySeat: Record<number, NbaStartingFiveSlots>;
  remainingDeck: NbaPlayerCard[];
  seedDiscard: NbaPlayerCard;
  featuredPlayer: NbaPlayerCard;
} {
  const modePool = getModePlayerPool(mode, sourcePool);
  const shuffled = shuffleNbaCards(modePool);

  // Pick 1 Featured Player from a team with at least 3 players in the deck so 2X teammates are genuinely chaseable
  const teamCounts = new Map<string, number>();
  modePool.forEach((p) => teamCounts.set(p.team, (teamCounts.get(p.team) ?? 0) + 1));
  const featuredCandidates = modePool.filter(
    (p) => (teamCounts.get(p.team) ?? 0) >= 4 && p.tierPoints >= 5
  );
  const featuredPlayer =
    featuredCandidates.length > 0
      ? featuredCandidates[Math.floor(Math.random() * featuredCandidates.length)]
      : shuffled[0];

  const nextDeck = [...shuffled];
  const rawHands: Record<number, NbaPlayerCard[]> = {};
  for (let s = 0; s < numPlayers; s++) rawHands[s] = [];

  // Deal 5 cards round-robin from the single shared deck
  for (let r = 0; r < 5; r++) {
    for (let s = 0; s < numPlayers; s++) {
      if (nextDeck.length > 0) {
        rawHands[s].push(nextDeck.pop()!);
      }
    }
  }

  const slotsBySeat: Record<number, NbaStartingFiveSlots> = {};
  for (let s = 0; s < numPlayers; s++) {
    slotsBySeat[s] = optimizeFiveCardCourtPlacement(rawHands[s]);
  }

  const seedDiscard = nextDeck.pop() ?? modePool[0];
  return { slotsBySeat, remainingDeck: nextDeck, seedDiscard, featuredPlayer };
}

export function evaluatePowerUnlocks(
  slots: NbaStartingFiveSlots,
  mode: NbaGameModeId,
  featuredPlayer: NbaPlayerCard | null,
  usedLegendTeams: string[] = []
): NbaPowerUnlocks {
  const cards = NBA_POSITIONS.map((p) => slots[p]).filter((c): c is NbaPlayerCard => c !== null);

  // 1. Teammate Card: 1+ player from the Featured/Special Player's team (+10 PTS extra)
  const featuredTeamCount = featuredPlayer
    ? cards.filter((c) => c.team === featuredPlayer.team).length
    : 0;
  const hasTeammateUnlock = featuredTeamCount >= 1;

  // 2. Team Chemistry (+20 PTS) & Legendary Card (10P Retired Legend): 3+ players from same NBA team
  const teamCounts = new Map<string, number>();
  cards.forEach((c) => {
    teamCounts.set(c.team, (teamCounts.get(c.team) ?? 0) + 1);
  });

  const sameTeamQualifyingTeams = Array.from(teamCounts.entries())
    .filter(([, count]) => count >= 3)
    .map(([team, count]) => ({ team, count }))
    .sort((a, b) => b.count - a.count);

  const usedSet = new Set(usedLegendTeams);
  const unusedLegendTeams = sameTeamQualifyingTeams
    .map((t) => t.team)
    .filter((team) => !usedSet.has(team));

  const hasChemistryUnlock = sameTeamQualifyingTeams.length > 0;
  const chemistryTeam = sameTeamQualifyingTeams[0]?.team ?? null;

  // 3. Conference Card (Regular Mode only): 4/5 players from same conference (+12 PTS synergy + +10 PTS extra card)
  const eastCount = cards.filter((c) => c.conference === 'East').length;
  const westCount = cards.filter((c) => c.conference === 'West').length;
  const dominantConferenceCount = Math.max(eastCount, westCount);
  const dominantConference: 'East' | 'West' | null =
    eastCount >= westCount && eastCount > 0
      ? 'East'
      : westCount > eastCount
      ? 'West'
      : null;
  const hasConferenceUnlock = mode === 'REGULAR' && dominantConferenceCount >= 4;

  // 4. EliteMax Card: 3+ Elite/Legend players (+10 PTS + waives legal 5-position requirement)
  const eliteCount = cards.filter((c) => c.tier === 'ELITE' || c.tier === 'LEGEND').length;
  const hasEliteMaxUnlock = eliteCount >= 3;

  // 5. All-Stars Card (All-Star Mode): 3+ All-Star players unlocks All-Stars to finish the game
  const allStarCount = cards.filter((c) => c.isAllStar).length;
  const hasAllStarUnlock = mode === 'ALL_STAR' && allStarCount >= 3;

  return {
    hasTeammateUnlock,
    featuredTeamCount,
    sameTeamQualifyingTeams,
    unusedLegendTeams,
    hasChemistryUnlock,
    chemistryTeam,
    hasConferenceUnlock,
    dominantConference,
    dominantConferenceCount,
    eliteCount,
    hasEliteMaxUnlock,
    allStarCount,
    hasAllStarUnlock,
  };
}

export function getEffectiveNbaCardPoints(
  card: NbaPlayerCard,
  featuredPlayer: NbaPlayerCard | null
): { effectivePoints: number; isFeatured: boolean; isFeaturedTeammate: boolean; multiplier: 1 | 2 } {
  const isFeatured =
    Boolean(featuredPlayer) &&
    (card.id === featuredPlayer!.id ||
      card.name.trim().toLowerCase() === featuredPlayer!.name.trim().toLowerCase());
  const isFeaturedTeammate =
    Boolean(featuredPlayer) && card.team === featuredPlayer!.team && !isFeatured;

  // Featured Player AND all teammates from Featured Player's team receive 2X card points!
  const multiplier: 1 | 2 = isFeatured || isFeaturedTeammate ? 2 : 1;
  return {
    effectivePoints: card.tierPoints * multiplier,
    isFeatured,
    isFeaturedTeammate,
    multiplier,
  };
}

export function scoreNbaLineup(
  slots: NbaStartingFiveSlots,
  options: {
    mode: NbaGameModeId;
    featuredPlayer: NbaPlayerCard | null;
    powerBonusPts?: number;
    usedTeammatePower?: boolean;
    usedChemistryPower?: boolean;
    usedConferencePower?: boolean;
    usedEliteMaxPower?: boolean;
    usedAllStarPower?: boolean;
    usedLegendTeams?: string[];
    isCaller?: boolean;
    endedByBuzzerBeater?: boolean;
  }
): NbaLineupScore {
  const {
    mode,
    featuredPlayer,
    powerBonusPts = 0,
    usedTeammatePower = false,
    usedChemistryPower = false,
    usedConferencePower = false,
    usedEliteMaxPower = false,
    usedAllStarPower = false,
    usedLegendTeams = [],
    isCaller = false,
    endedByBuzzerBeater = false,
  } = options;

  const cards = NBA_POSITIONS.map((p) => slots[p]).filter((c): c is NbaPlayerCard => c !== null);
  const filledCount = cards.length;

  // Check duplicate athletes
  const seen = new Set<string>();
  let hasDuplicates = false;
  for (const c of cards) {
    const key = c.name.trim().toLowerCase();
    if (seen.has(key)) {
      hasDuplicates = true;
      break;
    }
    seen.add(key);
  }

  // Check each court slot legality
  const validSlotMap: Record<NbaPosition, boolean> = {
    PG: Boolean(slots.PG && slots.PG.positions.includes('PG')),
    SG: Boolean(slots.SG && slots.SG.positions.includes('SG')),
    SF: Boolean(slots.SF && slots.SF.positions.includes('SF')),
    PF: Boolean(slots.PF && slots.PF.positions.includes('PF')),
    C: Boolean(slots.C && slots.C.positions.includes('C')),
  };
  const legalPositionCount = NBA_POSITIONS.filter((p) => validSlotMap[p]).length;
  const isLegalLineup = filledCount === 5 && legalPositionCount === 5 && !hasDuplicates;

  // Base points & Featured Player 2X teammates bonus
  let baseCardPoints = 0;
  let featuredMultiplierBonus = 0;
  let featuredTeammateCount = 0;
  let hasFeaturedPlayer = false;

  cards.forEach((c) => {
    baseCardPoints += c.tierPoints;
    const eff = getEffectiveNbaCardPoints(c, featuredPlayer);
    if (eff.isFeatured) {
      hasFeaturedPlayer = true;
      featuredMultiplierBonus += c.tierPoints;
    } else if (eff.isFeaturedTeammate) {
      featuredTeammateCount += 1;
      featuredMultiplierBonus += c.tierPoints;
    }
  });

  // All-Star Mode bonus: +3 per All-Star
  const allStarCount = cards.filter((c) => c.isAllStar).length;
  const allStarModeBonus = mode === 'ALL_STAR' ? allStarCount * 3 : 0;

  const unlocks = evaluatePowerUnlocks(slots, mode, featuredPlayer, usedLegendTeams);
  const eliteMaxUsed = usedEliteMaxPower && unlocks.hasEliteMaxUnlock;

  // Regular Mode: 4/5 same conference grants +12 PTS synergy (+10 extra when Conference Card is activated)
  const conferenceSynergyBonus =
    mode === 'REGULAR' && unlocks.hasConferenceUnlock ? 12 : 0;

  // Count unlocked/glowing Power Cards available in the current mode
  const teammateGlowing = unlocks.hasTeammateUnlock || usedTeammatePower;
  const chemistryGlowing = unlocks.hasChemistryUnlock || usedChemistryPower;
  const conferenceGlowing =
    mode === 'REGULAR' && (unlocks.hasConferenceUnlock || usedConferencePower);
  const eliteMaxGlowing = unlocks.hasEliteMaxUnlock || eliteMaxUsed;
  const legendaryGlowing = unlocks.unusedLegendTeams.length > 0 || usedLegendTeams.length > 0;
  const allStarGlowing = mode === 'ALL_STAR' && (unlocks.hasAllStarUnlock || usedAllStarPower);

  const glowingPowerCount =
    (teammateGlowing ? 1 : 0) +
    (chemistryGlowing ? 1 : 0) +
    (conferenceGlowing ? 1 : 0) +
    (eliteMaxGlowing ? 1 : 0) +
    (legendaryGlowing ? 1 : 0) +
    (allStarGlowing ? 1 : 0);

  // Mode-specific finish gate:
  // - Regular, East, West: Must unlock at least 2 glowing Power Cards
  // - All-Star Mode: Must unlock All-Stars (3+ All-Star players in Starting 5)
  const requiredPowerCount = mode === 'ALL_STAR' ? 1 : 2;
  const hasRequiredPowerUnlock =
    mode === 'ALL_STAR' ? allStarGlowing : glowingPowerCount >= 2;

  const canFinishGame =
    filledCount === 5 &&
    !hasDuplicates &&
    (isLegalLineup || eliteMaxUsed) &&
    hasRequiredPowerUnlock;

  const buzzerBeaterCallerBonus =
    endedByBuzzerBeater && isCaller && canFinishGame ? 15 : 0;
  const nonCallerPenalty = endedByBuzzerBeater && !isCaller ? 10 : 0;

  const totalScore = Math.max(
    0,
    baseCardPoints +
      featuredMultiplierBonus +
      allStarModeBonus +
      conferenceSynergyBonus +
      powerBonusPts +
      buzzerBeaterCallerBonus -
      nonCallerPenalty
  );

  return {
    baseCardPoints,
    featuredMultiplierBonus,
    featuredTeammateCount,
    hasFeaturedPlayer,
    allStarCount,
    allStarModeBonus,
    conferenceSynergyBonus,
    powerCardBonus: powerBonusPts,
    buzzerBeaterCallerBonus,
    nonCallerPenalty,
    totalScore,
    filledCount,
    validSlotMap,
    legalPositionCount,
    isLegalLineup,
    hasDuplicates,
    canFinishGame,
    eliteMaxUsed,
    hasRequiredPowerUnlock,
    requiredPowerCount,
    glowingPowerCount,
    unlocks,
  };
}

export async function fetchLiveNba2kPlayers(minRating: number = 78): Promise<NbaPlayerCard[]> {
  try {
    const url = `${NBA_2K_API_BASE}?minRating=${minRating}&limit=150`;
    const res = await fetch(url, {
      headers: {
        'X-API-Key': NBA_2K_API_KEY,
      },
    });
    if (!res.ok) {
      throw new Error(`NBA 2K API status: ${res.status}`);
    }
    const json = await res.json();
    if (json.data && Array.isArray(json.data) && json.data.length > 0) {
      return json.data.map(normalizeRawNbaPlayer);
    }
    return NBA_2K_SEED_PLAYERS;
  } catch (err) {
    console.warn('Live NBA 2K API fetch fell back to preloaded database:', err);
    return NBA_2K_SEED_PLAYERS;
  }
}
