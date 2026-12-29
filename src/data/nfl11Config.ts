import type {
  Nfl11AvatarType,
  Nfl11FranchiseDef,
  Nfl11Position,
  Nfl11PowerCardDef,
  Nfl11PowerCardId,
  Nfl11Rarity,
  Nfl11SlotDef,
  Nfl11SlotId,
} from '../types/nfl11.ts';
import type { SquadDeckDef } from '../types/squad.ts';

/**
 * Centralized NFL Starting 11 (6-4-1) Configuration.
 * Single source of truth for both server and client rules.
 */

export const NFL11_LEAGUE = 'NFL' as const;
export const NFL11_MIN_PLAYERS = 2;
export const NFL11_MAX_PLAYERS = 5;
export const NFL11_LINEUP_SIZE = 11;
export const NFL11_DESIGNATED_PRO_BOWL_SEASON = 2025;

export const NFL11_DEFENSIVE_POSITIONS: ReadonlySet<Nfl11Position> = new Set([
  'DL',
  'LB',
  'CB',
  'S',
]);

export const NFL11_RARITY_POINTS: Record<Nfl11Rarity, 1 | 3 | 5 | 7 | 10> = {
  BRONZE: 1,
  SILVER: 3,
  GOLD: 5,
  ELITE: 7,
  LEGEND: 10,
};

/**
 * Calibrated Madden 27 overall-to-rarity cutoffs for the Starting 11 active pool:
 * ELITE: 87-99 (~6.0%), GOLD: 78-86 (~15.9%), SILVER: 72-77 (~25.7%), BRONZE: <=71 (~52.4%).
 */
export const NFL11_RARITY_CUTOFFS = {
  ELITE: 87,
  GOLD: 78,
  SILVER: 72,
} as const;

export const NFL11_RARITY_LABELS: Record<Nfl11Rarity, string> = {
  BRONZE: 'Bronze',
  SILVER: 'Silver',
  GOLD: 'Gold',
  ELITE: 'Elite',
  LEGEND: 'Legend',
};

export const NFL11_POSITION_AVATAR: Record<Nfl11Position, Nfl11AvatarType> = {
  QB: 'QB_PASSER',
  RB: 'RB_RUNNER',
  WR: 'WR_RECEIVER',
  TE: 'TE_POWER',
  DL: 'DL_RUSHER',
  LB: 'LB_DEFENDER',
  CB: 'CB_CORNER',
  S: 'S_SAFETY',
  K: 'K_KICKER',
};

/**
 * Exact NFL 6-4-1 Starting 11 Formation (no OL, no punters, no team defense, no UTIL):
 * Offense: Row 1 QB | Row 2 RB1, RB2 | Row 3 WR1, TE, WR2
 * Defense: Row 4 DL, LB, CB, S
 * Special Teams: K (displayed separately beside Offense)
 */
export const NFL11_SLOTS: readonly Nfl11SlotDef[] = [
  { id: 'QB', label: 'Quarterback', shortLabel: 'QB', unit: 'OFFENSE', row: 1, eligiblePosition: 'QB' },
  { id: 'RB1', label: 'Running Back', shortLabel: 'RB', unit: 'OFFENSE', row: 2, eligiblePosition: 'RB' },
  { id: 'RB2', label: 'Running Back', shortLabel: 'RB', unit: 'OFFENSE', row: 2, eligiblePosition: 'RB' },
  { id: 'WR1', label: 'Wide Receiver', shortLabel: 'WR', unit: 'OFFENSE', row: 3, eligiblePosition: 'WR' },
  { id: 'TE', label: 'Tight End', shortLabel: 'TE', unit: 'OFFENSE', row: 3, eligiblePosition: 'TE' },
  { id: 'WR2', label: 'Wide Receiver', shortLabel: 'WR', unit: 'OFFENSE', row: 3, eligiblePosition: 'WR' },
  { id: 'DL', label: 'Defensive Line', shortLabel: 'DL', unit: 'DEFENSE', row: 4, eligiblePosition: 'DL' },
  { id: 'LB', label: 'Linebacker', shortLabel: 'LB', unit: 'DEFENSE', row: 4, eligiblePosition: 'LB' },
  { id: 'CB', label: 'Cornerback', shortLabel: 'CB', unit: 'DEFENSE', row: 4, eligiblePosition: 'CB' },
  { id: 'S', label: 'Safety', shortLabel: 'S', unit: 'DEFENSE', row: 4, eligiblePosition: 'S' },
  { id: 'K', label: 'Kicker', shortLabel: 'K', unit: 'SPECIAL', row: 1, eligiblePosition: 'K' },
] as const;

export const NFL11_SLOT_IDS: readonly Nfl11SlotId[] = NFL11_SLOTS.map((s) => s.id);

export const NFL11_SLOT_BY_ID: Record<Nfl11SlotId, Nfl11SlotDef> = NFL11_SLOTS.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<Nfl11SlotId, Nfl11SlotDef>
);

export const NFL11_OFFENSE_ROW_1: readonly Nfl11SlotId[] = ['QB'];
export const NFL11_OFFENSE_ROW_2: readonly Nfl11SlotId[] = ['RB1', 'RB2'];
export const NFL11_OFFENSE_ROW_3: readonly Nfl11SlotId[] = ['WR1', 'TE', 'WR2'];
export const NFL11_DEFENSE_ROW_4: readonly Nfl11SlotId[] = ['DL', 'LB', 'CB', 'S'];
export const NFL11_SPECIAL_SLOT: Nfl11SlotId = 'K';

/** The piles of Mystery Mode, by where a player plays first. */
export const NFL11_DECKS: readonly SquadDeckDef[] = [
  { id: 'BACKFIELD', label: 'Backfield', shortLabel: 'QB RB', positions: ['QB', 'RB'] },
  { id: 'RECEIVER', label: 'Receiver', shortLabel: 'WR TE', positions: ['WR', 'TE'] },
  { id: 'DEFENSE', label: 'Defense', shortLabel: 'DEF', positions: ['DL', 'LB', 'CB', 'S'] },
  { id: 'KICKER', label: 'Kicker', shortLabel: 'K', positions: ['K'] },
];

/**
 * All 32 NFL Franchises with exact AFC/NFC conference & division metadata.
 */
export const NFL11_FRANCHISES: readonly Nfl11FranchiseDef[] = [
  // AFC East
  { franchise_id: 'BUF', franchise_name: 'Buffalo Bills', franchise_abbreviation: 'BUF', conference: 'AFC', division: 'AFC East' },
  { franchise_id: 'MIA', franchise_name: 'Miami Dolphins', franchise_abbreviation: 'MIA', conference: 'AFC', division: 'AFC East' },
  { franchise_id: 'NE', franchise_name: 'New England Patriots', franchise_abbreviation: 'NE', conference: 'AFC', division: 'AFC East' },
  { franchise_id: 'NYJ', franchise_name: 'New York Jets', franchise_abbreviation: 'NYJ', conference: 'AFC', division: 'AFC East' },
  // AFC North
  { franchise_id: 'BAL', franchise_name: 'Baltimore Ravens', franchise_abbreviation: 'BAL', conference: 'AFC', division: 'AFC North' },
  { franchise_id: 'CIN', franchise_name: 'Cincinnati Bengals', franchise_abbreviation: 'CIN', conference: 'AFC', division: 'AFC North' },
  { franchise_id: 'CLE', franchise_name: 'Cleveland Browns', franchise_abbreviation: 'CLE', conference: 'AFC', division: 'AFC North' },
  { franchise_id: 'PIT', franchise_name: 'Pittsburgh Steelers', franchise_abbreviation: 'PIT', conference: 'AFC', division: 'AFC North' },
  // AFC South
  { franchise_id: 'HOU', franchise_name: 'Houston Texans', franchise_abbreviation: 'HOU', conference: 'AFC', division: 'AFC South' },
  { franchise_id: 'IND', franchise_name: 'Indianapolis Colts', franchise_abbreviation: 'IND', conference: 'AFC', division: 'AFC South' },
  { franchise_id: 'JAX', franchise_name: 'Jacksonville Jaguars', franchise_abbreviation: 'JAX', conference: 'AFC', division: 'AFC South' },
  { franchise_id: 'TEN', franchise_name: 'Tennessee Titans', franchise_abbreviation: 'TEN', conference: 'AFC', division: 'AFC South' },
  // AFC West
  { franchise_id: 'DEN', franchise_name: 'Denver Broncos', franchise_abbreviation: 'DEN', conference: 'AFC', division: 'AFC West' },
  { franchise_id: 'KC', franchise_name: 'Kansas City Chiefs', franchise_abbreviation: 'KC', conference: 'AFC', division: 'AFC West' },
  { franchise_id: 'LV', franchise_name: 'Las Vegas Raiders', franchise_abbreviation: 'LV', conference: 'AFC', division: 'AFC West' },
  { franchise_id: 'LAC', franchise_name: 'Los Angeles Chargers', franchise_abbreviation: 'LAC', conference: 'AFC', division: 'AFC West' },
  // NFC East
  { franchise_id: 'DAL', franchise_name: 'Dallas Cowboys', franchise_abbreviation: 'DAL', conference: 'NFC', division: 'NFC East' },
  { franchise_id: 'NYG', franchise_name: 'New York Giants', franchise_abbreviation: 'NYG', conference: 'NFC', division: 'NFC East' },
  { franchise_id: 'PHI', franchise_name: 'Philadelphia Eagles', franchise_abbreviation: 'PHI', conference: 'NFC', division: 'NFC East' },
  { franchise_id: 'WAS', franchise_name: 'Washington Commanders', franchise_abbreviation: 'WAS', conference: 'NFC', division: 'NFC East' },
  // NFC North
  { franchise_id: 'CHI', franchise_name: 'Chicago Bears', franchise_abbreviation: 'CHI', conference: 'NFC', division: 'NFC North' },
  { franchise_id: 'DET', franchise_name: 'Detroit Lions', franchise_abbreviation: 'DET', conference: 'NFC', division: 'NFC North' },
  { franchise_id: 'GB', franchise_name: 'Green Bay Packers', franchise_abbreviation: 'GB', conference: 'NFC', division: 'NFC North' },
  { franchise_id: 'MIN', franchise_name: 'Minnesota Vikings', franchise_abbreviation: 'MIN', conference: 'NFC', division: 'NFC North' },
  // NFC South
  { franchise_id: 'ATL', franchise_name: 'Atlanta Falcons', franchise_abbreviation: 'ATL', conference: 'NFC', division: 'NFC South' },
  { franchise_id: 'CAR', franchise_name: 'Carolina Panthers', franchise_abbreviation: 'CAR', conference: 'NFC', division: 'NFC South' },
  { franchise_id: 'NO', franchise_name: 'New Orleans Saints', franchise_abbreviation: 'NO', conference: 'NFC', division: 'NFC South' },
  { franchise_id: 'TB', franchise_name: 'Tampa Bay Buccaneers', franchise_abbreviation: 'TB', conference: 'NFC', division: 'NFC South' },
  // NFC West
  { franchise_id: 'ARI', franchise_name: 'Arizona Cardinals', franchise_abbreviation: 'ARI', conference: 'NFC', division: 'NFC West' },
  { franchise_id: 'LAR', franchise_name: 'Los Angeles Rams', franchise_abbreviation: 'LAR', conference: 'NFC', division: 'NFC West' },
  { franchise_id: 'SF', franchise_name: 'San Francisco 49ers', franchise_abbreviation: 'SF', conference: 'NFC', division: 'NFC West' },
  { franchise_id: 'SEA', franchise_name: 'Seattle Seahawks', franchise_abbreviation: 'SEA', conference: 'NFC', division: 'NFC West' },
] as const;

export const NFL11_FRANCHISE_BY_ID: Record<string, Nfl11FranchiseDef> = NFL11_FRANCHISES.reduce(
  (acc, f) => {
    acc[f.franchise_id] = f;
    return acc;
  },
  {} as Record<string, Nfl11FranchiseDef>
);

export const NFL11_TEAM_CODE_ALIASES: Record<string, string> = {
  LA: 'LAR',
  WSH: 'WAS',
  JAC: 'JAX',
  ARZ: 'ARI',
  BLT: 'BAL',
  CLV: 'CLE',
  HST: 'HOU',
  OAK: 'LV',
  SD: 'LAC',
  STL: 'LAR',
};

/**
 * Exactly 8 NFL-Specific Power Cards.
 * Max theoretical bonus from the 6 bonus cards = 10 + 10 + 5 + 10 + 10 + 20 = 65 pts.
 */
export const NFL11_POWER_CARDS: readonly Nfl11PowerCardDef[] = [
  {
    id: 'PRO_BOWL',
    name: 'Pro Bowl',
    category: 'BONUS',
    requirementText: `2+ active ${NFL11_DESIGNATED_PRO_BOWL_SEASON} Pro Bowlers`,
    rewardLabel: '+10 pts',
    bonusPoints: 10,
    targetCount: 2,
    description: `Field at least two active NFL players selected to the ${NFL11_DESIGNATED_PRO_BOWL_SEASON} Pro Bowl. Retired Legends do not count.`,
    accentColor: '#F59E0B',
  },
  {
    id: 'CONFERENCE',
    name: 'Conference',
    category: 'BONUS',
    requirementText: '7+ active from AFC or NFC',
    rewardLabel: '+10 pts',
    bonusPoints: 10,
    targetCount: 7,
    description: 'Field at least seven active NFL players from either the AFC or NFC.',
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
    description: 'Field three active NFL players from the same franchise to unlock one Legend Trade from the full Legends pool.',
    accentColor: '#FB923C',
  },
  {
    id: 'GOLDEN_GRIDIRON',
    name: 'Golden Gridiron',
    category: 'TRADE',
    requirementText: '5+ Gold-tier players',
    rewardLabel: 'Legend Trade',
    bonusPoints: 0,
    targetCount: 5,
    description: 'Field five Gold-tier players to unlock one Legend Trade from the full Legends pool.',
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
    id: 'TOUCHDOWN_DUO',
    name: 'Touchdown Duo',
    category: 'BONUS',
    requirementText: '1 Elite QB + 1 Elite WR',
    rewardLabel: '+10 pts',
    bonusPoints: 10,
    targetCount: 2,
    description: 'Field one Elite Quarterback and one Elite Wide Receiver (any franchise).',
    accentColor: '#F43F5E',
  },
  {
    id: 'IRON_DEFENSE',
    name: 'Iron Defense',
    category: 'BONUS',
    requirementText: '2+ Elite defenders (DL/LB/CB/S)',
    rewardLabel: '+10 pts',
    bonusPoints: 10,
    targetCount: 2,
    description: 'Field at least two Elite-tier defensive players occupying any of DL, LB, CB, or S.',
    accentColor: '#2EE8B5',
  },
  {
    id: 'FRANCHISE_TOUR',
    name: 'Franchise Tour',
    category: 'BONUS',
    requirementText: '11 active, 10+ franchises',
    rewardLabel: '+20 pts',
    bonusPoints: 20,
    targetCount: 10,
    description: 'Fill all 11 slots with active NFL players representing at least 10 different franchises (one repeat allowed).',
    accentColor: '#60A5FA',
  },
] as const;

export const NFL11_POWER_CARD_BY_ID: Record<Nfl11PowerCardId, Nfl11PowerCardDef> = NFL11_POWER_CARDS.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<Nfl11PowerCardId, Nfl11PowerCardDef>
);

export const NFL11_MAX_THEORETICAL_BONUS = NFL11_POWER_CARDS.reduce(
  (sum, c) => sum + c.bonusPoints,
  0
);

/**
 * Strictly maps verified raw NFL roster positions to the 9 supported Starting 11 roles.
 * Excludes offensive linemen, punters, long snappers, etc.
 */
export function mapRawNflPosition(
  rawPos: string | null | undefined,
  rawDepthPos?: string | null | undefined
): Nfl11Position | null {
  const candidates = [rawDepthPos, rawPos]
    .map((x) => (x ?? '').trim().toUpperCase())
    .filter(Boolean);

  for (const c of candidates) {
    if (c === 'QB') return 'QB';
    if (c === 'RB' || c === 'HB' || c === 'FB') return 'RB';
    if (c === 'WR') return 'WR';
    if (c === 'TE') return 'TE';
    if (
      c === 'DE' ||
      c === 'DT' ||
      c === 'NT' ||
      c === 'DL' ||
      c === 'EDGE' ||
      c === 'LEDG' ||
      c === 'REDG'
    ) {
      return 'DL';
    }
    if (
      c === 'LB' ||
      c === 'MLB' ||
      c === 'ILB' ||
      c === 'OLB' ||
      c === 'MIKE' ||
      c === 'WILL' ||
      c === 'SAM'
    ) {
      return 'LB';
    }
    if (c === 'CB') return 'CB';
    if (c === 'S' || c === 'FS' || c === 'SS') return 'S';
    if (c === 'K' || c === 'PK') return 'K';
  }
  return null;
}
