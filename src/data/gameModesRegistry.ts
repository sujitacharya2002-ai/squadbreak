import { POWER_CARDS_REGISTRY, type PowerCardId } from './powerCardsRegistry.ts';
import type { LeagueName } from './gddData.ts';
import { CRICKET_LEAGUE_POWER_CARDS, CRICKET_POWER_CARDS, type CricketLeagueId } from './cricketConfig.ts';
import { getCricketLeagueId } from './cricketMatch.ts';
import {
  AUCTION_RULES,
  MODE_SCORING_RULES,
  TEAMMATE_SYNERGY_RULES,
} from '../config/rulesConfig.ts';

export type GameModeId =
  | 'mode-balance'
  | 'mode-diverse'
  | 'mode-country'
  | 'mode-eliteman'
  | 'mode-wonderkids'
  | 'mode-european-era'
  | 'mode-american-giants'
  | 'mode-african-masters'
  | 'mode-asian-supremacy'
  | 'mode-worldcup-glory'
  | 'mode-ucl-aura'
  | 'mode-mystery'
  | 'mode-auction'
  | 'mode-trivia';

export type GameModeCategory =
  | 'Foundation'
  | 'Squad Building'
  | 'Continental Domination'
  | 'Football Heritage';

export type ObjectiveKind =
  | 'EXACT_GOLD'
  | 'EXACT_SILVER'
  | 'EXACT_ELITE'
  | 'GOLD_OR_HIGHER'
  | 'DISTINCT_CLUBS'
  | 'SPECIAL_TEAMMATES'
  | 'SAME_NATIONALITY'
  | 'ELITE_OR_LEGEND'
  | 'UNDER_23'
  | 'ALL_EUROPEAN'
  | 'AMERICAS_COUNT'
  | 'AFRICA_COUNT'
  | 'ASIA_COUNT'
  | 'WORLD_CUP_WINNERS'
  | 'UCL_WINNERS'
  | 'MIN_TOTAL_POINTS';

export interface ModeObjectiveRule {
  id: string;
  kind: ObjectiveKind;
  label: string;
  target: number;
  exact?: boolean;
  /** Minimum points threshold strictly on pitch/total points (§15) */
  strictGreaterThan?: number;
  /** Whether a non-exempt rule is NOT bypassed by Rule Break */
  cannotBypassByRuleBreak?: boolean;
  requiredFor100KO?: boolean;
}

export interface MasteryRequirement {
  requiredWins: number;
  powerCardId: PowerCardId;
  requiredPowerCount: number;
  description: string;
  unlocksModeId: GameModeId | null;
  unlocksPowerCardId: PowerCardId | null;
  finalAchievementTitle?: string;
}

export interface GameModeDefinition {
  id: GameModeId;
  level: number;
  title: string;
  category: GameModeCategory;
  difficultyRating: string;
  difficultyNumeric: number;
  shortSummary: string;
  winningConditionSummary: string;
  ko100Summary: string;
  objectives: ModeObjectiveRule[];
  koRequirements: ModeObjectiveRule[];
  /** Cumulative Power Cards allowed in this mode (strictly levels 1..level) */
  allowedPowerCards: PowerCardId[];
  maxActivations: number;
  maxDirectBonus: number;
  xpReward: number;
  ruleBreakSupported: boolean;
  recommendedLeague: LeagueName;
  lockedLeagues?: LeagueName[];
  koThreshold?: number;
  allowLegendJokers?: boolean;
  mastery: MasteryRequirement;
  accentHex: string;
}

export const GAME_MODE_CATEGORIES: GameModeCategory[] = [
  'Foundation',
  'Squad Building',
  'Continental Domination',
  'Football Heritage',
];

export const GAME_MODES_REGISTRY: GameModeDefinition[] = [
  {
    id: 'mode-balance',
    level: 1,
    title: 'Balanced Mode',
    category: 'Foundation',
    difficultyRating: '3/10',
    difficultyNumeric: 3,
    shortSummary: '5 Gold · 4 Silver · 2 Elite (Legends = Jokers) + 3+ Hot Teammates',
    winningConditionSummary:
      '5 Gold (5P), 4 Silver (3P), 2 Elite (7P) — Legends act as rarity jokers — plus 3+ Hot Player teammates in a legal XI. Win via manual Final Whistle or automatic 85-Point Knockout.',
    ko100Summary: `${MODE_SCORING_RULES.BALANCED.koThreshold}+ Squad Points (automatic instant win, objectives not required)`,
    objectives: [
      { id: 'bal-gold', kind: 'EXACT_GOLD', label: 'Gold Players (5P)', target: 5, exact: true },
      { id: 'bal-silver', kind: 'EXACT_SILVER', label: 'Silver Players (3P)', target: 4, exact: true },
      { id: 'bal-elite', kind: 'EXACT_ELITE', label: 'Elite Players (7P)', target: 2, exact: true },
      { id: 'bal-sp-tm', kind: 'SPECIAL_TEAMMATES', label: 'Hot Teammates', target: TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle },
    ],
    koRequirements: [],
    allowedPowerCards: ['LEGEND_TRADE'],
    maxActivations: 99,
    maxDirectBonus: 0,
    xpReward: 100,
    ruleBreakSupported: false,
    recommendedLeague: 'Premier League',
    lockedLeagues: ['Champions League', 'World Cup'],
    koThreshold: MODE_SCORING_RULES.BALANCED.koThreshold,
    allowLegendJokers: true,
    mastery: {
      requiredWins: 7,
      powerCardId: 'LEGEND_TRADE',
      requiredPowerCount: 0,
      description: 'Win 7 Balanced Mode matches (0/7 → 7/7) to unlock Diverse Mode',
      unlocksModeId: 'mode-diverse',
      unlocksPowerCardId: 'GOLDMAN',
    },
    accentHex: '#10B981',
  },
  {
    id: 'mode-diverse',
    level: 2,
    title: 'Diverse Mode',
    category: 'Foundation',
    difficultyRating: '4/10',
    difficultyNumeric: 4,
    shortSummary: '7+ Distinct Football Clubs + 3+ Hot Teammates',
    winningConditionSummary:
      'Field at least 7 distinct football clubs and at least 3 Hot Player teammates in a legal XI.',
    ko100Summary: '100+ total match points + Legal 11-player XI',
    objectives: [
      { id: 'div-clubs', kind: 'DISTINCT_CLUBS', label: '7+ Different Clubs', target: 7 },
      { id: 'div-tm', kind: 'SPECIAL_TEAMMATES', label: '3+ Hot Teammates', target: 3 },
    ],
    koRequirements: [],
    allowedPowerCards: ['LEGEND_TRADE', 'GOLDMAN'],
    maxActivations: 2,
    maxDirectBonus: 20,
    xpReward: 150,
    ruleBreakSupported: true,
    recommendedLeague: 'World Cup',
    mastery: {
      requiredWins: 5,
      powerCardId: 'GOLDMAN',
      requiredPowerCount: 3,
      description: 'Win 5 matches and activate Goldman 3 times',
      unlocksModeId: 'mode-country',
      unlocksPowerCardId: 'CHEMISTRY',
    },
    accentHex: '#06B6D4',
  },
  {
    id: 'mode-country',
    level: 3,
    title: 'Country Mode',
    category: 'Foundation',
    difficultyRating: '5/10',
    difficultyNumeric: 5,
    shortSummary: '8+ Same Nationality + 3+ Hot Teammates',
    winningConditionSummary:
      'Field at least 8 players sharing any same nationality and 3+ Hot Player teammates in a legal XI.',
    ko100Summary: '100+ total match points + Legal 11-player XI',
    objectives: [
      { id: 'cty-nat', kind: 'SAME_NATIONALITY', label: '8+ Same Nationality', target: 8 },
      { id: 'cty-tm', kind: 'SPECIAL_TEAMMATES', label: '3+ Hot Teammates', target: 3 },
    ],
    koRequirements: [],
    allowedPowerCards: ['LEGEND_TRADE', 'GOLDMAN', 'CHEMISTRY'],
    maxActivations: 2,
    maxDirectBonus: 20,
    xpReward: 200,
    ruleBreakSupported: true,
    recommendedLeague: 'World Cup',
    mastery: {
      requiredWins: 7,
      powerCardId: 'CHEMISTRY',
      requiredPowerCount: 4,
      description: 'Win 7 matches and activate Chemistry 4 times',
      unlocksModeId: 'mode-eliteman',
      unlocksPowerCardId: 'COUNTRYMEN',
    },
    accentHex: '#3B82F6',
  },
  {
    id: 'mode-eliteman',
    level: 4,
    title: 'Eliteman Mode',
    category: 'Squad Building',
    difficultyRating: '6/10',
    difficultyNumeric: 6,
    shortSummary: '6+ Elite or Legend Cards + 3+ Hot Teammates',
    winningConditionSummary:
      'Field at least 6 Elite (7P) or Legendary (10P) players and 3+ Hot Player teammates in a legal XI.',
    ko100Summary: '100+ total match points + 6+ Elite/Legendary + Legal XI',
    objectives: [
      { id: 'eli-count', kind: 'ELITE_OR_LEGEND', label: '6+ Elite or Legend Cards', target: 6, requiredFor100KO: true },
      { id: 'eli-tm', kind: 'SPECIAL_TEAMMATES', label: '3+ Hot Teammates', target: 3 },
    ],
    koRequirements: [
      { id: 'eli-ko-count', kind: 'ELITE_OR_LEGEND', label: '6+ Elite or Legend Cards', target: 6, requiredFor100KO: true },
    ],
    allowedPowerCards: ['LEGEND_TRADE', 'GOLDMAN', 'CHEMISTRY', 'COUNTRYMEN'],
    maxActivations: 3,
    maxDirectBonus: 30,
    xpReward: 250,
    ruleBreakSupported: true,
    recommendedLeague: 'World Cup',
    mastery: {
      requiredWins: 7,
      powerCardId: 'COUNTRYMEN',
      requiredPowerCount: 5,
      description: 'Win 7 matches and complete 5 Countrymen trades',
      unlocksModeId: 'mode-wonderkids',
      unlocksPowerCardId: 'ELITE_SQUAD',
    },
    accentHex: '#A855F7',
  },
  {
    id: 'mode-wonderkids',
    level: 5,
    title: 'Wonderkids Mode',
    category: 'Squad Building',
    difficultyRating: '6.5/10',
    difficultyNumeric: 6.5,
    shortSummary: '5+ Under-23 Players + 65+ Total Points',
    winningConditionSummary:
      'Field at least 5 verified under-23 players (age < 23) and score at least 65 total points.',
    ko100Summary: '100+ total match points + 5+ U23 players + Legal XI',
    objectives: [
      { id: 'wk-u23', kind: 'UNDER_23', label: '5+ Under-23 Players (<23)', target: 5, requiredFor100KO: true },
      { id: 'wk-pts', kind: 'MIN_TOTAL_POINTS', label: '65+ Total Points', target: 65 },
    ],
    koRequirements: [
      { id: 'wk-ko-u23', kind: 'UNDER_23', label: '5+ Under-23 Players (<23)', target: 5, requiredFor100KO: true },
    ],
    allowedPowerCards: ['LEGEND_TRADE', 'GOLDMAN', 'CHEMISTRY', 'COUNTRYMEN', 'ELITE_SQUAD'],
    maxActivations: 3,
    maxDirectBonus: 30,
    xpReward: 300,
    ruleBreakSupported: true,
    recommendedLeague: 'World Cup',
    mastery: {
      requiredWins: 10,
      powerCardId: 'ELITE_SQUAD',
      requiredPowerCount: 5,
      description: 'Win 10 matches and activate EliteSquad 5 times',
      unlocksModeId: 'mode-european-era',
      unlocksPowerCardId: 'TEN_PLUS',
    },
    accentHex: '#22D3EE',
  },
  {
    id: 'mode-european-era',
    level: 6,
    title: 'European Era',
    category: 'Squad Building',
    difficultyRating: '7/10',
    difficultyNumeric: 7,
    shortSummary: 'All 11 European + 3+ Elite/Legend + 3+ Hot Teammates + 70+ Pts',
    winningConditionSummary:
      'Field all 11 European players, 3+ Hot Player teammates, 3+ Elite/Legendary players, and score 70+ total points.',
    ko100Summary: '100+ total match points + All 11 European + Legal XI',
    objectives: [
      { id: 'eu-all', kind: 'ALL_EUROPEAN', label: 'All 11 European Players', target: 11, requiredFor100KO: true },
      { id: 'eu-tm', kind: 'SPECIAL_TEAMMATES', label: '3+ Hot Teammates', target: 3 },
      { id: 'eu-eli', kind: 'ELITE_OR_LEGEND', label: '3+ Elite/Legendary', target: 3 },
      { id: 'eu-pts', kind: 'MIN_TOTAL_POINTS', label: '70+ Total Points', target: 70 },
    ],
    koRequirements: [
      { id: 'eu-ko-all', kind: 'ALL_EUROPEAN', label: 'All 11 European Players', target: 11, requiredFor100KO: true },
    ],
    allowedPowerCards: ['LEGEND_TRADE', 'GOLDMAN', 'CHEMISTRY', 'COUNTRYMEN', 'ELITE_SQUAD', 'TEN_PLUS'],
    maxActivations: 3,
    maxDirectBonus: 30,
    xpReward: 350,
    ruleBreakSupported: true,
    recommendedLeague: 'World Cup',
    mastery: {
      requiredWins: 10,
      powerCardId: 'TEN_PLUS',
      requiredPowerCount: 5,
      description: 'Win 10 matches and activate 10+ five times',
      unlocksModeId: 'mode-american-giants',
      unlocksPowerCardId: 'EURO_GLORY',
    },
    accentHex: '#2563EB',
  },
  {
    id: 'mode-american-giants',
    level: 7,
    title: 'American Giants',
    category: 'Continental Domination',
    difficultyRating: '7.5/10',
    difficultyNumeric: 7.5,
    shortSummary: '5+ Americas Players + 4+ Elite/Legend + >80 Pts (81+)',
    winningConditionSummary:
      'Field 5+ North/South/Central/Caribbean American players, 4+ Elite/Legendary players, and exceed 80 total points (81+).',
    ko100Summary: '100+ total match points + 5+ American players + Legal XI',
    objectives: [
      { id: 'am-cnt', kind: 'AMERICAS_COUNT', label: '5+ Americas Players', target: 5, requiredFor100KO: true },
      { id: 'am-eli', kind: 'ELITE_OR_LEGEND', label: '4+ Elite/Legendary', target: 4 },
      { id: 'am-pts', kind: 'MIN_TOTAL_POINTS', label: '> 80 Total Points (81+)', target: 81, strictGreaterThan: 80 },
    ],
    koRequirements: [
      { id: 'am-ko-cnt', kind: 'AMERICAS_COUNT', label: '5+ Americas Players', target: 5, requiredFor100KO: true },
    ],
    allowedPowerCards: [
      'LEGEND_TRADE',
      'GOLDMAN',
      'CHEMISTRY',
      'COUNTRYMEN',
      'ELITE_SQUAD',
      'TEN_PLUS',
      'EURO_GLORY',
    ],
    maxActivations: 4,
    maxDirectBonus: 40,
    xpReward: 400,
    ruleBreakSupported: true,
    recommendedLeague: 'World Cup',
    mastery: {
      requiredWins: 12,
      powerCardId: 'EURO_GLORY',
      requiredPowerCount: 5,
      description: 'Win 12 matches and activate Euroforce 5 times',
      unlocksModeId: 'mode-african-masters',
      unlocksPowerCardId: 'AMERICAN_CAPTAIN',
    },
    accentHex: '#EF4444',
  },
  {
    id: 'mode-african-masters',
    level: 8,
    title: 'African Masters',
    category: 'Continental Domination',
    difficultyRating: '8/10',
    difficultyNumeric: 8,
    shortSummary: '5+ African Players + 4+ Elite/Legend + >80 Pts (81+)',
    winningConditionSummary:
      'Field 5+ African players, 4+ Elite/Legendary players, and exceed 80 total points (81+).',
    ko100Summary: '100+ total match points + 5+ African players + Legal XI',
    objectives: [
      { id: 'af-cnt', kind: 'AFRICA_COUNT', label: '5+ African Players', target: 5, requiredFor100KO: true },
      { id: 'af-eli', kind: 'ELITE_OR_LEGEND', label: '4+ Elite/Legendary', target: 4 },
      { id: 'af-pts', kind: 'MIN_TOTAL_POINTS', label: '> 80 Total Points (81+)', target: 81, strictGreaterThan: 80 },
    ],
    koRequirements: [
      { id: 'af-ko-cnt', kind: 'AFRICA_COUNT', label: '5+ African Players', target: 5, requiredFor100KO: true },
    ],
    allowedPowerCards: [
      'LEGEND_TRADE',
      'GOLDMAN',
      'CHEMISTRY',
      'COUNTRYMEN',
      'ELITE_SQUAD',
      'TEN_PLUS',
      'EURO_GLORY',
      'AMERICAN_CAPTAIN',
    ],
    maxActivations: 4,
    maxDirectBonus: 40,
    xpReward: 450,
    ruleBreakSupported: true,
    recommendedLeague: 'World Cup',
    mastery: {
      requiredWins: 12,
      powerCardId: 'AMERICAN_CAPTAIN',
      requiredPowerCount: 5,
      description: 'Win 12 matches and activate Panamerica 5 times',
      unlocksModeId: 'mode-asian-supremacy',
      unlocksPowerCardId: 'SAVANNAH',
    },
    accentHex: '#F97316',
  },
  {
    id: 'mode-asian-supremacy',
    level: 9,
    title: 'Asian Supremacy',
    category: 'Continental Domination',
    difficultyRating: '8.5/10',
    difficultyNumeric: 8.5,
    shortSummary: '3+ Asian (AFC) Players + 4+ Elite/Legend + >80 Pts (81+)',
    winningConditionSummary:
      'Field 3+ Asian players, 4+ Elite/Legendary players, and exceed 80 total points (81+).',
    ko100Summary: '100+ total match points + 3+ Asian players + Legal XI',
    objectives: [
      { id: 'as-cnt', kind: 'ASIA_COUNT', label: '3+ Asian Players', target: 3, requiredFor100KO: true },
      { id: 'as-eli', kind: 'ELITE_OR_LEGEND', label: '4+ Elite/Legendary', target: 4 },
      { id: 'as-pts', kind: 'MIN_TOTAL_POINTS', label: '> 80 Total Points (81+)', target: 81, strictGreaterThan: 80 },
    ],
    koRequirements: [
      { id: 'as-ko-cnt', kind: 'ASIA_COUNT', label: '3+ Asian Players', target: 3, requiredFor100KO: true },
    ],
    allowedPowerCards: [
      'LEGEND_TRADE',
      'GOLDMAN',
      'CHEMISTRY',
      'COUNTRYMEN',
      'ELITE_SQUAD',
      'TEN_PLUS',
      'EURO_GLORY',
      'AMERICAN_CAPTAIN',
      'SAVANNAH',
    ],
    maxActivations: 4,
    maxDirectBonus: 40,
    xpReward: 500,
    ruleBreakSupported: true,
    recommendedLeague: 'World Cup',
    mastery: {
      requiredWins: 15,
      powerCardId: 'SAVANNAH',
      requiredPowerCount: 5,
      description: 'Win 15 matches and activate Savannah 5 times',
      unlocksModeId: 'mode-worldcup-glory',
      unlocksPowerCardId: 'RISING_SUN',
    },
    accentHex: '#F43F5E',
  },
  {
    id: 'mode-worldcup-glory',
    level: 10,
    title: 'WorldCup Glory',
    category: 'Football Heritage',
    difficultyRating: '9/10',
    difficultyNumeric: 9,
    shortSummary: '5+ FIFA World Cup Winners + 4+ Elite/Legend + 85+ Pts',
    winningConditionSummary:
      'Field 5+ verified FIFA World Cup winners, 4+ Elite/Legendary players, and score 85+ total points.',
    ko100Summary: '100+ total match points + 5+ World Cup winners + Legal XI',
    objectives: [
      { id: 'wc-win', kind: 'WORLD_CUP_WINNERS', label: '5+ FIFA World Cup Winners', target: 5, requiredFor100KO: true },
      { id: 'wc-eli', kind: 'ELITE_OR_LEGEND', label: '4+ Elite/Legendary', target: 4 },
      { id: 'wc-pts', kind: 'MIN_TOTAL_POINTS', label: '85+ Total Points', target: 85 },
    ],
    koRequirements: [
      { id: 'wc-ko-win', kind: 'WORLD_CUP_WINNERS', label: '5+ FIFA World Cup Winners', target: 5, requiredFor100KO: true },
    ],
    allowedPowerCards: [
      'LEGEND_TRADE',
      'GOLDMAN',
      'CHEMISTRY',
      'COUNTRYMEN',
      'ELITE_SQUAD',
      'TEN_PLUS',
      'EURO_GLORY',
      'AMERICAN_CAPTAIN',
      'SAVANNAH',
      'RISING_SUN',
    ],
    maxActivations: 5,
    maxDirectBonus: 50,
    xpReward: 600,
    ruleBreakSupported: true,
    recommendedLeague: 'World Cup',
    mastery: {
      requiredWins: 15,
      powerCardId: 'RISING_SUN',
      requiredPowerCount: 5,
      description: 'Win 15 matches and activate Rising Sun 5 times',
      unlocksModeId: 'mode-ucl-aura',
      unlocksPowerCardId: 'WORLD_CHAMPIONS',
    },
    accentHex: '#EAB308',
  },
  {
    id: 'mode-ucl-aura',
    level: 11,
    title: 'Champions League Aura',
    category: 'Football Heritage',
    difficultyRating: '9.5/10',
    difficultyNumeric: 9.5,
    shortSummary: '5+ UCL Winners + 4+ Elite/Legend + 3+ Teammates + 90+ Pts',
    winningConditionSummary:
      'Field 5+ verified UEFA Champions League winners, 4+ Elite/Legendary players, 3+ Hot Player teammates, and score 90+ total points.',
    ko100Summary: '100+ total match points + 5+ UCL winners + Legal XI',
    objectives: [
      { id: 'ucl-win', kind: 'UCL_WINNERS', label: '5+ UEFA Champions League Winners', target: 5, requiredFor100KO: true },
      { id: 'ucl-eli', kind: 'ELITE_OR_LEGEND', label: '4+ Elite/Legendary', target: 4 },
      { id: 'ucl-tm', kind: 'SPECIAL_TEAMMATES', label: '3+ Hot Teammates', target: 3 },
      { id: 'ucl-pts', kind: 'MIN_TOTAL_POINTS', label: '90+ Total Points', target: 90 },
    ],
    koRequirements: [
      { id: 'ucl-ko-win', kind: 'UCL_WINNERS', label: '5+ UEFA Champions League Winners', target: 5, requiredFor100KO: true },
    ],
    allowedPowerCards: [
      'LEGEND_TRADE',
      'GOLDMAN',
      'CHEMISTRY',
      'COUNTRYMEN',
      'ELITE_SQUAD',
      'TEN_PLUS',
      'EURO_GLORY',
      'AMERICAN_CAPTAIN',
      'SAVANNAH',
      'RISING_SUN',
      'WORLD_CHAMPIONS',
    ],
    maxActivations: 5,
    maxDirectBonus: 50,
    xpReward: 750,
    ruleBreakSupported: true,
    recommendedLeague: 'World Cup',
    mastery: {
      requiredWins: 20,
      powerCardId: 'WORLD_CHAMPIONS',
      requiredPowerCount: 10,
      description: 'Win 20 matches and activate World Champions 10 times',
      unlocksModeId: null,
      unlocksPowerCardId: null,
      finalAchievementTitle: 'Champions League Aura Master',
    },
    accentHex: '#6366F1',
  },
];

export const GAME_MODE_BY_ID: Record<GameModeId, GameModeDefinition> = {
  ...(Object.fromEntries(GAME_MODES_REGISTRY.map((m) => [m.id, m])) as Record<
    GameModeId,
    GameModeDefinition
  >),
  get 'mode-mystery'() {
    return MYSTERY_MODE_DEF;
  },
  get 'mode-auction'() {
    return AUCTION_MODE_DEF;
  },
  get 'mode-trivia'() {
    return TRIVIA_MODE_DEF;
  },
};

export const TOTAL_MASTERY_WINS_REQUIRED = GAME_MODES_REGISTRY.reduce(
  (sum, m) => sum + m.mastery.requiredWins,
  0
); // Strictly 118 total wins

export const MYSTERY_POWER_CARDS: PowerCardId[] = [
  'LEGEND_TRADE',
  'COUNTRYMEN',
  'ELITE_SQUAD',
  'RISING_SUN',
  'SAVANNAH',
  'VIKINGS',
  'EURO_GLORY',
  'AMERICAN_CAPTAIN',
];

export const MYSTERY_MODE_DEF: GameModeDefinition = {
  id: 'mode-mystery',
  level: 1,
  title: 'Mystery Mode',
  category: 'Foundation',
  difficultyRating: '8.5/10',
  difficultyNumeric: 8.5,
  shortSummary: `${MODE_SCORING_RULES.MYSTERY.goldPlusToReveal}+ Gold+ (Reveal Hot Player) · ${MODE_SCORING_RULES.MYSTERY.winningPointsTarget}+ PTS · ${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ Hot Teammates · ${MODE_SCORING_RULES.MYSTERY.koThreshold} KO`,
  winningConditionSummary:
    `Collect ${MODE_SCORING_RULES.MYSTERY.goldPlusToReveal}+ Gold (5P), Elite (7P), or Legendary (10P) footballers to reveal the hidden Hot Player (turn immediately ends), then reach ${MODE_SCORING_RULES.MYSTERY.winningPointsTarget}+ Squad PTS (excluding victory bonus) and ${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ Hot Player teammates in a legal XI, or hit ${MODE_SCORING_RULES.MYSTERY.koThreshold}+ Squad PTS for an instant KO.`,
  ko100Summary: `${MODE_SCORING_RULES.MYSTERY.koThreshold}+ squad points (excluding victory bonus) in a legal XI (+${MODE_SCORING_RULES.MYSTERY.callerBonus} PTS KO bonus, -${MODE_SCORING_RULES.MYSTERY.defeatPenalty} PTS to rivals)`,
  objectives: [
    {
      id: 'mys-gold-plus',
      kind: 'GOLD_OR_HIGHER',
      label: `${MODE_SCORING_RULES.MYSTERY.goldPlusToReveal}+ Gold or Higher (Unlock Hot Player)`,
      target: MODE_SCORING_RULES.MYSTERY.goldPlusToReveal,
      cannotBypassByRuleBreak: true,
    },
    {
      id: 'mys-pts-85',
      kind: 'MIN_TOTAL_POINTS',
      label: `${MODE_SCORING_RULES.MYSTERY.winningPointsTarget}+ Squad Points`,
      target: MODE_SCORING_RULES.MYSTERY.winningPointsTarget,
      cannotBypassByRuleBreak: true,
    },
    {
      id: 'mys-tm',
      kind: 'SPECIAL_TEAMMATES',
      label: `${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ Hot Player Teammates`,
      target: TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle,
      cannotBypassByRuleBreak: true,
    },
  ],
  koRequirements: [],
  allowedPowerCards: MYSTERY_POWER_CARDS,
  maxActivations: 99,
  maxDirectBonus: 50,
  xpReward: 250,
  ruleBreakSupported: false,
  recommendedLeague: 'Premier League',
  koThreshold: MODE_SCORING_RULES.MYSTERY.koThreshold,
  allowLegendJokers: false,
  mastery: {
    requiredWins: 0,
    powerCardId: 'LEGEND_TRADE',
    requiredPowerCount: 0,
    description: 'Unlocked for all Multiplayer rooms during Mystery Mode play.',
    unlocksModeId: null,
    unlocksPowerCardId: null,
  },
  accentHex: '#8B5CF6',
};

export const AUCTION_MODE_DEF: GameModeDefinition = {
  id: 'mode-auction',
  level: 1,
  title: 'Auction Mode',
  category: 'Foundation',
  difficultyRating: '9.0/10',
  difficultyNumeric: 9.0,
  shortSummary: `${AUCTION_RULES.startingCoins.toLocaleString()} Coins · Random Squad · ${AUCTION_RULES.bidTurnSeconds}s Live Bids (+${AUCTION_RULES.bidExtensionSeconds}s Ext) · ${AUCTION_RULES.minHotTeammates}+ Hot Teammates (-${AUCTION_RULES.missingTeammatesPenalty}P if <${AUCTION_RULES.minHotTeammates})`,
  winningConditionSummary:
    `Start with ${AUCTION_RULES.startingCoins.toLocaleString()} coins (or custom budget), a random squad, and one Hot Player. Take turns to pick a player, then everyone bids live (${AUCTION_RULES.bidTurnSeconds}s, +${AUCTION_RULES.bidExtensionSeconds}s extension on last-second bids), use 1 Direct Purchase and competition power cards, and lock your squad when you are done. Collect ${AUCTION_RULES.minHotTeammates}+ Hot Teammates or take a -${AUCTION_RULES.missingTeammatesPenalty}P penalty. Highest final score wins (tiebreakers: Hot Teammates, then remaining coins, then shared rank).`,
  ko100Summary: `Highest final score when all squads lock (Card points + active power bonuses − ${AUCTION_RULES.missingTeammatesPenalty}P if <${AUCTION_RULES.minHotTeammates} Hot Teammates)`,
  objectives: [
    {
      id: 'auc-hot-tm',
      kind: 'SPECIAL_TEAMMATES',
      label: `${AUCTION_RULES.minHotTeammates}+ Hot Player Teammates (−${AUCTION_RULES.missingTeammatesPenalty}P if fewer)`,
      target: AUCTION_RULES.minHotTeammates,
      cannotBypassByRuleBreak: true,
    },
  ],
  koRequirements: [],
  allowedPowerCards: MYSTERY_POWER_CARDS,
  maxActivations: 99,
  maxDirectBonus: 50,
  xpReward: 300,
  ruleBreakSupported: false,
  recommendedLeague: 'Premier League',
  koThreshold: 9999,
  allowLegendJokers: false,
  mastery: {
    requiredWins: 0,
    powerCardId: 'LEGEND_TRADE',
    requiredPowerCount: 0,
    description: 'Unlocked for all Multiplayer rooms in Auction Mode.',
    unlocksModeId: null,
    unlocksPowerCardId: null,
  },
  accentHex: '#2563EB',
};

export const TRIVIA_MODE_DEF: GameModeDefinition = {
  id: 'mode-trivia',
  level: 1,
  title: 'Trivia Mode',
  category: 'Foundation',
  difficultyRating: '8.5/10',
  difficultyNumeric: 8.5,
  shortSummary: `Answer to Build · 30s Answers · 3 Hints · Double Chance · Interception · ${MODE_SCORING_RULES.TRIVIA.winningPointsTarget}+ PTS & ${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ Hot Teammates`,
  winningConditionSummary:
    `Answer football trivia within 30 seconds to unlock 3 player cards by difficulty (Easy: 2 Bronze + 1 Silver, Medium: 2 Silver + 1 Gold, Hard: 2 Gold + 1 Elite), recruit 1 player to upgrade your XI, activate Power Cards, and immediately win at ${MODE_SCORING_RULES.TRIVIA.winningPointsTarget}+ PTS with ${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ Hot Player teammates.`,
  ko100Summary: `Instant Victory at ${MODE_SCORING_RULES.TRIVIA.winningPointsTarget}+ Squad Points & ${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ Hot Teammates in a legal XI (+${MODE_SCORING_RULES.TRIVIA.callerBonus} PTS Winner Bonus, -${MODE_SCORING_RULES.TRIVIA.defeatPenalty} PTS to rivals)`,
  objectives: [
    {
      id: 'trv-pts-85',
      kind: 'MIN_TOTAL_POINTS',
      label: `${MODE_SCORING_RULES.TRIVIA.winningPointsTarget}+ Squad Points`,
      target: MODE_SCORING_RULES.TRIVIA.winningPointsTarget,
      cannotBypassByRuleBreak: true,
    },
    {
      id: 'trv-hot-tm',
      kind: 'SPECIAL_TEAMMATES',
      label: `${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ Hot Player Teammates`,
      target: TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle,
      cannotBypassByRuleBreak: true,
    },
  ],
  koRequirements: [],
  allowedPowerCards: MYSTERY_POWER_CARDS,
  maxActivations: 99,
  maxDirectBonus: 50,
  xpReward: 300,
  ruleBreakSupported: false,
  recommendedLeague: 'Premier League',
  koThreshold: 9999,
  allowLegendJokers: false,
  mastery: {
    requiredWins: 0,
    powerCardId: 'LEGEND_TRADE',
    requiredPowerCount: 0,
    description: 'Unlocked for all Multiplayer rooms in Trivia Mode.',
    unlocksModeId: null,
    unlocksPowerCardId: null,
  },
  accentHex: '#10B981',
};

export const MULTIPLAYER_GAME_MODES: GameModeDefinition[] = [
  MYSTERY_MODE_DEF,
  AUCTION_MODE_DEF,
  TRIVIA_MODE_DEF,
];

/** A mode with one competition's own power cards. The bonus limit is what its cards add up to. */
function withCricketPowerCards(mode: GameModeDefinition, league: CricketLeagueId): GameModeDefinition {
  const ids = CRICKET_LEAGUE_POWER_CARDS[league];
  return {
    ...mode,
    winningConditionSummary: mode.winningConditionSummary
      .replace('footballers', 'cricketers')
      .replace('football trivia', 'cricket trivia')
      .replace('across clubs', 'across teams'),
    allowedPowerCards: [...ids],
    maxDirectBonus: ids.reduce((sum, id) => sum + CRICKET_POWER_CARDS[id].bonusPoints, 0),
  };
}

const cricketModes = (league: CricketLeagueId): Partial<Record<GameModeId, GameModeDefinition>> => ({
  'mode-mystery': withCricketPowerCards(MYSTERY_MODE_DEF, league),
  'mode-auction': withCricketPowerCards(AUCTION_MODE_DEF, league),
  'mode-trivia': withCricketPowerCards(TRIVIA_MODE_DEF, league),
});

const CRICKET_MODE_DEFS: Record<CricketLeagueId, Partial<Record<GameModeId, GameModeDefinition>>> = {
  INTERNATIONAL: cricketModes('INTERNATIONAL'),
  IPL: cricketModes('IPL'),
};

/**
 * Multiplayer-only mode resolver:
 * Supports Mystery Mode, Auction Mode, and Trivia Mode.
 * A cricket league gets the same rules with cricket's own power cards.
 * Single Player continues to use GAME_MODES_REGISTRY / GAME_MODE_BY_ID untouched.
 */
export function getMultiplayerSoccerModeDef(
  modeId?: string | null,
  league?: string | null
): GameModeDefinition {
  const cricketLeague = getCricketLeagueId(league);
  const cricketDef = cricketLeague && CRICKET_MODE_DEFS[cricketLeague][(modeId ?? 'mode-mystery') as GameModeId];
  if (cricketDef) return cricketDef;
  if (modeId === 'mode-auction') {
    return AUCTION_MODE_DEF;
  }
  if (modeId === 'mode-trivia') {
    return TRIVIA_MODE_DEF;
  }
  return MYSTERY_MODE_DEF;
}
