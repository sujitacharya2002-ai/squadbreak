export type NbaPosition = 'PG' | 'SG' | 'SF' | 'PF' | 'C';

export const NBA_POSITIONS: readonly NbaPosition[] = ['PG', 'SG', 'SF', 'PF', 'C'] as const;

export const NBA_POSITION_LABELS: Record<
  NbaPosition,
  { name: string; shortName: string; role: string; keyColor: string }
> = {
  PG: { name: 'Point Guard', shortName: 'Point Guard', role: 'Floor General', keyColor: 'text-sky-300' },
  SG: { name: 'Shooting Guard', shortName: 'Shooting Guard', role: 'Perimeter Scorer', keyColor: 'text-rose-300' },
  SF: { name: 'Small Forward', shortName: 'Small Forward', role: 'Two-Way Wing', keyColor: 'text-amber-300' },
  PF: { name: 'Power Forward', shortName: 'Power Forward', role: 'Stretch Four', keyColor: 'text-emerald-300' },
  C: { name: 'Center', shortName: 'Center', role: 'Paint Anchor', keyColor: 'text-purple-300' },
};

export type NbaTier = 'BRONZE' | 'SILVER' | 'GOLD' | 'ELITE' | 'LEGEND';

export type NbaGameModeId = 'REGULAR' | 'EAST' | 'WEST' | 'ALL_STAR';

export interface NbaGameModeConfig {
  id: NbaGameModeId;
  name: string;
  tagline: string;
  description: string;
  deckRule: string;
  bonusRule: string;
  accentClass: string;
  borderClass: string;
}

export const NBA_GAME_MODES: readonly NbaGameModeConfig[] = [
  {
    id: 'REGULAR',
    name: 'Regular Mode',
    tagline: 'Full 30-Team League · Classic Rules',
    description:
      'All NBA teams from East and West compete in one shared deck. Build a legal PG–SG–SF–PF–C five and stack Featured Player teammates for 2X points.',
    deckRule: 'All East & West NBA players',
    bonusRule: 'Featured Player & teammates score 2X card points',
    accentClass: 'from-blue-600 via-slate-900 to-red-600',
    borderClass: 'border-blue-400/50',
  },
  {
    id: 'EAST',
    name: 'East Conference',
    tagline: 'Eastern Conference Exclusive',
    description:
      'Draft strictly from the 15 Eastern Conference franchises—Celtics, Knicks, Bucks, 76ers, Cavs, Heat, Magic, Pacers & more.',
    deckRule: 'Eastern Conference players only',
    bonusRule: 'Featured East Star teammates score 2X points',
    accentClass: 'from-blue-700 via-blue-900 to-slate-950',
    borderClass: 'border-sky-400/55',
  },
  {
    id: 'WEST',
    name: 'West Conference',
    tagline: 'Western Conference Exclusive',
    description:
      'Draft strictly from the 15 Western Conference franchises—Lakers, Warriors, Nuggets, Thunder, Spurs, Mavericks, Timberwolves & more.',
    deckRule: 'Western Conference players only',
    bonusRule: 'Featured West Star teammates score 2X points',
    accentClass: 'from-red-700 via-rose-900 to-slate-950',
    borderClass: 'border-rose-400/55',
  },
  {
    id: 'ALL_STAR',
    name: 'All-Star Mode',
    tagline: 'Full League · Unlock 3+ All-Stars to Finish',
    description:
      'Regular deck with All-Star showcase cards: every All-Star earns +3 bonus points, and unlocking the All-Stars Power Card (3+ All-Stars) is required to finish the game.',
    deckRule: 'All NBA players · Bespoke All-Star cards',
    bonusRule: 'Unlock All-Stars (3+ All-Stars) to finish · +3P each',
    accentClass: 'from-amber-500 via-red-700 to-blue-700',
    borderClass: 'border-amber-400/60',
  },
] as const;

export type NbaPowerCardKind =
  | 'TEAMMATE'
  | 'CHEMISTRY'
  | 'CONFERENCE'
  | 'ELITE_MAX'
  | 'LEGENDARY'
  | 'ALL_STAR';

export interface NbaTierSpec {
  tier: NbaTier;
  label: string;
  points: 1 | 3 | 5 | 7 | 10;
  textColor: string;
}

export const NBA_TIER_SPECS: Record<NbaTier, NbaTierSpec> = {
  BRONZE: { tier: 'BRONZE', label: 'Bronze', points: 1, textColor: 'text-[#F3C7A3]' },
  SILVER: { tier: 'SILVER', label: 'Silver', points: 3, textColor: 'text-slate-200' },
  GOLD: { tier: 'GOLD', label: 'Gold', points: 5, textColor: 'text-amber-300' },
  ELITE: { tier: 'ELITE', label: 'Elite', points: 7, textColor: 'text-purple-300' },
  LEGEND: { tier: 'LEGEND', label: 'Legend', points: 10, textColor: 'text-[#F8E7BE]' },
};

export interface NbaBadgesSummary {
  bronze: number;
  silver: number;
  gold: number;
  hallOfFame: number;
  total: number;
}

export interface NbaAttributesSummary {
  threePointShot: number;
  midRangeShot: number;
  drivingDunk: number;
  perimeterDefense: number;
  interiorDefense: number;
  block: number;
  steal: number;
  passAccuracy: number;
  speed: number;
}

export interface NbaPlayerCard {
  id: string;
  name: string;
  overall: number;
  positions: NbaPosition[];
  primaryPosition: NbaPosition;
  team: string;
  conference: 'East' | 'West';
  nationality: string;
  jerseyNumber: number;
  isAllStar: boolean;
  isClassicLegend?: boolean;
  archetype: string;
  height: string;
  weight: string;
  playerImage: string;
  teamImg: string;
  tier: NbaTier;
  tierPoints: 1 | 3 | 5 | 7 | 10;
  badges: NbaBadgesSummary;
  attributes: NbaAttributesSummary;
}

export type NbaStartingFiveSlots = Record<NbaPosition, NbaPlayerCard | null>;

export interface NbaPowerUnlocks {
  hasTeammateUnlock: boolean;
  featuredTeamCount: number;
  sameTeamQualifyingTeams: Array<{ team: string; count: number }>;
  unusedLegendTeams: string[];
  hasChemistryUnlock: boolean;
  chemistryTeam: string | null;
  hasConferenceUnlock: boolean;
  dominantConference: 'East' | 'West' | null;
  dominantConferenceCount: number;
  eliteCount: number;
  hasEliteMaxUnlock: boolean;
  allStarCount: number;
  hasAllStarUnlock: boolean;
}

export interface NbaLineupScore {
  baseCardPoints: number;
  featuredMultiplierBonus: number;
  featuredTeammateCount: number;
  hasFeaturedPlayer: boolean;
  allStarCount: number;
  allStarModeBonus: number;
  conferenceSynergyBonus: number;
  powerCardBonus: number;
  buzzerBeaterCallerBonus: number;
  nonCallerPenalty: number;
  totalScore: number;
  filledCount: number;
  validSlotMap: Record<NbaPosition, boolean>;
  legalPositionCount: number;
  isLegalLineup: boolean;
  hasDuplicates: boolean;
  canFinishGame: boolean;
  eliteMaxUsed: boolean;
  hasRequiredPowerUnlock: boolean;
  requiredPowerCount: number;
  glowingPowerCount: number;
  unlocks: NbaPowerUnlocks;
}

export type NbaGamePhase =
  | 'DRAW'
  | 'SWAP_OR_DISCARD'
  | 'BOT_TURNS'
  | 'ENDED_BUZZER_BEATER'
  | 'ENDED_EMPTY_DECK';

export interface NbaBotManager {
  seatIndex: number;
  id: string;
  name: string;
  teamFocus: string;
  slots: NbaStartingFiveSlots;
  usedTeammatePower: boolean;
  usedChemistryPower: boolean;
  usedConferencePower: boolean;
  usedEliteMaxPower: boolean;
  usedAllStarPower: boolean;
  usedLegendTeams: string[];
  powerBonusPts: number;
}
