import type {
  Nba10AvatarType,
  Nba10FranchiseDef,
  Nba10MatchMode,
  Nba10Position,
  Nba10PowerCardDef,
  Nba10PowerCardId,
  Nba10Rarity,
  Nba10SlotDef,
  Nba10SlotId,
} from '../types/nba10.ts';

/**
 * Centralized NBA 10-Slot Basketball Configuration.
 * Single source of truth for both server and client rules.
 */

export const NBA10_LEAGUE = 'NBA' as const;
export const NBA10_MIN_PLAYERS = 2;
export const NBA10_MAX_PLAYERS = 5;
export const NBA10_LINEUP_SIZE = 10;
export const NBA10_HOT_TEAMMATES_REQUIRED = 2;
export const NBA10_DESIGNATED_ALL_STAR_SEASON = 2025;

export const NBA10_MYSTERY_CONFIG = {
  targetScore: 85,
  requiredHotTeammates: 2,
  matchDurationSec: 15 * 60,
  turnDurationSec: 35,
  shufflesPerPlayer: 2,
} as const;

export const NBA10_AUCTION_CONFIG = {
  targetScore: 100,
  requiredHotTeammates: 2,
  matchDurationSec: 20 * 60,
  turnDurationSec: 35,
  bidTurnDurationSec: 18,
  minBidIncrement: 10,
  defaultStartingCoins: 1000,
  rouletteCost: 200,
  rouletteOptionCount: 3,
} as const;

/** Only the questions are timed, with the clocks in TRIVIA_RULES. */
export const NBA10_TRIVIA_CONFIG = {
  targetScore: 85,
  requiredHotTeammates: 2,
  matchDurationSec: null,
  turnDurationSec: 0,
} as const;

export const NBA10_MODE_NAMES: Record<Nba10MatchMode, string> = {
  MYSTERY: 'Mystery',
  AUCTION: 'Auction',
  TRIVIA: 'Trivia',
};

export const NBA10_RARITY_POINTS: Record<Nba10Rarity, 1 | 3 | 5 | 7 | 10> = {
  BRONZE: 1,
  SILVER: 3,
  GOLD: 5,
  ELITE: 7,
  LEGEND: 10,
};

export const NBA10_RARITY_LABELS: Record<Nba10Rarity, string> = {
  BRONZE: 'Bronze',
  SILVER: 'Silver',
  GOLD: 'Gold',
  ELITE: 'Elite',
  LEGEND: 'Legend',
};

export const NBA10_DEFAULT_AUCTION_PRICES: Record<Nba10Rarity, number> = {
  BRONZE: 40,
  SILVER: 80,
  GOLD: 140,
  ELITE: 220,
  LEGEND: 0,
};

export const NBA10_POSITION_AVATAR: Record<Nba10Position, Nba10AvatarType> = {
  PG: 'PG_HANDLER',
  SG: 'SG_SHOOTER',
  SF: 'SF_WING',
  PF: 'PF_FORWARD',
  C: 'C_INTERIOR',
};

/**
 * Exact mandatory 10-slot lineup structure:
 * Row 1 (Guards): PG | SG | G
 * Row 2 (Forwards): SF | PF | F
 * Row 3 (Center & Utility): C | UTIL | UTIL | UTIL
 */
export const NBA10_SLOTS: readonly Nba10SlotDef[] = [
  { id: 'PG', label: 'Point Guard', shortLabel: 'PG', row: 1, eligiblePositions: ['PG'] },
  { id: 'SG', label: 'Shooting Guard', shortLabel: 'SG', row: 1, eligiblePositions: ['SG'] },
  { id: 'G', label: 'Guard', shortLabel: 'G', row: 1, eligiblePositions: ['PG', 'SG'] },
  { id: 'SF', label: 'Small Forward', shortLabel: 'SF', row: 2, eligiblePositions: ['SF'] },
  { id: 'PF', label: 'Power Forward', shortLabel: 'PF', row: 2, eligiblePositions: ['PF'] },
  { id: 'F', label: 'Forward', shortLabel: 'F', row: 2, eligiblePositions: ['SF', 'PF'] },
  { id: 'C', label: 'Center', shortLabel: 'C', row: 3, eligiblePositions: ['C'] },
  { id: 'UTIL1', label: 'Utility', shortLabel: 'UTIL', row: 3, eligiblePositions: ['PG', 'SG', 'SF', 'PF', 'C'] },
  { id: 'UTIL2', label: 'Utility', shortLabel: 'UTIL', row: 3, eligiblePositions: ['PG', 'SG', 'SF', 'PF', 'C'] },
  { id: 'UTIL3', label: 'Utility', shortLabel: 'UTIL', row: 3, eligiblePositions: ['PG', 'SG', 'SF', 'PF', 'C'] },
] as const;

export const NBA10_SLOT_IDS: readonly Nba10SlotId[] = NBA10_SLOTS.map((s) => s.id);

export const NBA10_SLOT_BY_ID: Record<Nba10SlotId, Nba10SlotDef> = NBA10_SLOTS.reduce(
  (acc, slot) => {
    acc[slot.id] = slot;
    return acc;
  },
  {} as Record<Nba10SlotId, Nba10SlotDef>
);

export const NBA10_ROW_1_SLOTS: readonly Nba10SlotId[] = ['PG', 'SG', 'G'];
export const NBA10_ROW_2_SLOTS: readonly Nba10SlotId[] = ['SF', 'PF', 'F'];
export const NBA10_ROW_3_SLOTS: readonly Nba10SlotId[] = ['C', 'UTIL1', 'UTIL2', 'UTIL3'];

/**
 * All 30 NBA Franchises with consistent franchise_id, abbreviation, and conference.
 */
export const NBA10_FRANCHISES: readonly Nba10FranchiseDef[] = [
  // Eastern Conference (15)
  { franchise_id: 'ATL', franchise_name: 'Atlanta Hawks', franchise_abbreviation: 'ATL', conference: 'EAST', city: 'Atlanta' },
  { franchise_id: 'BOS', franchise_name: 'Boston Celtics', franchise_abbreviation: 'BOS', conference: 'EAST', city: 'Boston' },
  { franchise_id: 'BKN', franchise_name: 'Brooklyn Nets', franchise_abbreviation: 'BKN', conference: 'EAST', city: 'Brooklyn' },
  { franchise_id: 'CHA', franchise_name: 'Charlotte Hornets', franchise_abbreviation: 'CHA', conference: 'EAST', city: 'Charlotte' },
  { franchise_id: 'CHI', franchise_name: 'Chicago Bulls', franchise_abbreviation: 'CHI', conference: 'EAST', city: 'Chicago' },
  { franchise_id: 'CLE', franchise_name: 'Cleveland Cavaliers', franchise_abbreviation: 'CLE', conference: 'EAST', city: 'Cleveland' },
  { franchise_id: 'DET', franchise_name: 'Detroit Pistons', franchise_abbreviation: 'DET', conference: 'EAST', city: 'Detroit' },
  { franchise_id: 'IND', franchise_name: 'Indiana Pacers', franchise_abbreviation: 'IND', conference: 'EAST', city: 'Indiana' },
  { franchise_id: 'MIA', franchise_name: 'Miami Heat', franchise_abbreviation: 'MIA', conference: 'EAST', city: 'Miami' },
  { franchise_id: 'MIL', franchise_name: 'Milwaukee Bucks', franchise_abbreviation: 'MIL', conference: 'EAST', city: 'Milwaukee' },
  { franchise_id: 'NYK', franchise_name: 'New York Knicks', franchise_abbreviation: 'NYK', conference: 'EAST', city: 'New York' },
  { franchise_id: 'ORL', franchise_name: 'Orlando Magic', franchise_abbreviation: 'ORL', conference: 'EAST', city: 'Orlando' },
  { franchise_id: 'PHI', franchise_name: 'Philadelphia 76ers', franchise_abbreviation: 'PHI', conference: 'EAST', city: 'Philadelphia' },
  { franchise_id: 'TOR', franchise_name: 'Toronto Raptors', franchise_abbreviation: 'TOR', conference: 'EAST', city: 'Toronto' },
  { franchise_id: 'WAS', franchise_name: 'Washington Wizards', franchise_abbreviation: 'WAS', conference: 'EAST', city: 'Washington' },
  // Western Conference (15)
  { franchise_id: 'DAL', franchise_name: 'Dallas Mavericks', franchise_abbreviation: 'DAL', conference: 'WEST', city: 'Dallas' },
  { franchise_id: 'DEN', franchise_name: 'Denver Nuggets', franchise_abbreviation: 'DEN', conference: 'WEST', city: 'Denver' },
  { franchise_id: 'GSW', franchise_name: 'Golden State Warriors', franchise_abbreviation: 'GSW', conference: 'WEST', city: 'San Francisco' },
  { franchise_id: 'HOU', franchise_name: 'Houston Rockets', franchise_abbreviation: 'HOU', conference: 'WEST', city: 'Houston' },
  { franchise_id: 'LAC', franchise_name: 'Los Angeles Clippers', franchise_abbreviation: 'LAC', conference: 'WEST', city: 'Los Angeles' },
  { franchise_id: 'LAL', franchise_name: 'Los Angeles Lakers', franchise_abbreviation: 'LAL', conference: 'WEST', city: 'Los Angeles' },
  { franchise_id: 'MEM', franchise_name: 'Memphis Grizzlies', franchise_abbreviation: 'MEM', conference: 'WEST', city: 'Memphis' },
  { franchise_id: 'MIN', franchise_name: 'Minnesota Timberwolves', franchise_abbreviation: 'MIN', conference: 'WEST', city: 'Minneapolis' },
  { franchise_id: 'NOP', franchise_name: 'New Orleans Pelicans', franchise_abbreviation: 'NOP', conference: 'WEST', city: 'New Orleans' },
  { franchise_id: 'OKC', franchise_name: 'Oklahoma City Thunder', franchise_abbreviation: 'OKC', conference: 'WEST', city: 'Oklahoma City' },
  { franchise_id: 'PHX', franchise_name: 'Phoenix Suns', franchise_abbreviation: 'PHX', conference: 'WEST', city: 'Phoenix' },
  { franchise_id: 'POR', franchise_name: 'Portland Trail Blazers', franchise_abbreviation: 'POR', conference: 'WEST', city: 'Portland' },
  { franchise_id: 'SAC', franchise_name: 'Sacramento Kings', franchise_abbreviation: 'SAC', conference: 'WEST', city: 'Sacramento' },
  { franchise_id: 'SAS', franchise_name: 'San Antonio Spurs', franchise_abbreviation: 'SAS', conference: 'WEST', city: 'San Antonio' },
  { franchise_id: 'UTA', franchise_name: 'Utah Jazz', franchise_abbreviation: 'UTA', conference: 'WEST', city: 'Salt Lake City' },
] as const;

export const NBA10_FRANCHISE_BY_ID: Record<string, Nba10FranchiseDef> = NBA10_FRANCHISES.reduce(
  (acc, f) => {
    acc[f.franchise_id] = f;
    return acc;
  },
  {} as Record<string, Nba10FranchiseDef>
);

export const NBA10_FRANCHISE_BY_NAME: Record<string, Nba10FranchiseDef> = NBA10_FRANCHISES.reduce(
  (acc, f) => {
    acc[f.franchise_name.toLowerCase()] = f;
    return acc;
  },
  {} as Record<string, Nba10FranchiseDef>
);

/**
 * Exactly 8 NBA-specific power cards.
 * Maximum theoretical bonus from the 6 bonus cards = 10 + 10 + 5 + 10 + 10 + 20 = 65 pts.
 */
export const NBA10_POWER_CARDS: readonly Nba10PowerCardDef[] = [
  {
    id: 'ALL_STARS',
    name: 'All Stars',
    category: 'BONUS',
    requirementText: `2+ active ${NBA10_DESIGNATED_ALL_STAR_SEASON} All-Stars`,
    rewardLabel: '+10 pts',
    bonusPoints: 10,
    targetCount: 2,
    description: `Field at least two active NBA players selected to the ${NBA10_DESIGNATED_ALL_STAR_SEASON} All-Star roster. Retired Legends do not count.`,
    accentColor: '#F59E0B',
  },
  {
    id: 'CONFERENCE',
    name: 'Conference',
    category: 'BONUS',
    requirementText: '7+ active from East or West',
    rewardLabel: '+10 pts',
    bonusPoints: 10,
    targetCount: 7,
    description: 'Field at least seven active NBA players from either the Eastern or Western Conference.',
    accentColor: '#38BDF8',
  },
  {
    id: 'CLUBSIDE',
    name: 'Clubside',
    category: 'TRADE',
    requirementText: '3+ active from same franchise',
    rewardLabel: 'Legend Trade',
    bonusPoints: 0,
    targetCount: 3,
    description: 'Field three active NBA players from the same franchise to unlock one Legend Trade from the full Legends pool.',
    accentColor: '#FB923C',
  },
  {
    id: 'GOLDEN_HOOPS',
    name: 'Golden Hoops',
    category: 'TRADE',
    requirementText: '5+ Gold-tier players',
    rewardLabel: 'Legend Trade',
    bonusPoints: 0,
    targetCount: 5,
    description: 'Field five Gold-tier players in your lineup to unlock one Legend Trade from the full Legends pool.',
    accentColor: '#FACC15',
  },
  {
    id: 'ELITEMAN',
    name: 'Eliteman',
    category: 'BONUS',
    requirementText: '3+ Elite-tier players',
    rewardLabel: '+5 pts',
    bonusPoints: 5,
    targetCount: 3,
    description: 'Field at least three Elite-tier players. Retired Legends do not count as Elite.',
    accentColor: '#C084FC',
  },
  {
    id: 'BACKCOURT_KINGS',
    name: 'Backcourt Kings',
    category: 'BONUS',
    requirementText: '2+ Elite PG/SG eligible',
    rewardLabel: '+10 pts',
    bonusPoints: 10,
    targetCount: 2,
    description: 'Field at least two Elite-tier players eligible at PG or SG (including G or UTIL slots).',
    accentColor: '#F43F5E',
  },
  {
    id: 'FRONTCOURT_FORCE',
    name: 'Frontcourt Force',
    category: 'BONUS',
    requirementText: '2+ Elite SF/PF/C eligible',
    rewardLabel: '+10 pts',
    bonusPoints: 10,
    targetCount: 2,
    description: 'Field at least two Elite-tier players eligible at SF, PF, or C (including F, C, or UTIL slots).',
    accentColor: '#2EE8B5',
  },
  {
    id: 'FRANCHISE_TOUR',
    name: 'Franchise Tour',
    category: 'BONUS',
    requirementText: '10 active, 10 franchises',
    rewardLabel: '+20 pts',
    bonusPoints: 20,
    targetCount: 10,
    description: 'Fill all 10 lineup slots with active players representing 10 different NBA franchises.',
    accentColor: '#60A5FA',
  },
] as const;

export const NBA10_POWER_CARD_BY_ID: Record<Nba10PowerCardId, Nba10PowerCardDef> = NBA10_POWER_CARDS.reduce(
  (acc, card) => {
    acc[card.id] = card;
    return acc;
  },
  {} as Record<Nba10PowerCardId, Nba10PowerCardDef>
);

export const NBA10_MAX_THEORETICAL_BONUS = NBA10_POWER_CARDS.reduce(
  (sum, c) => sum + c.bonusPoints,
  0
);
