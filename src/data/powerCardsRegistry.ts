import type { GameModeId } from './gameModesRegistry';
import { CRICKET_POWER_CARDS, type CricketPowerCardId } from './cricketConfig.ts';

export type PowerCardId =
  | 'LEGEND_TRADE'
  | 'GOLDMAN'
  | 'CHEMISTRY'
  | 'COUNTRYMEN'
  | 'ELITE_SQUAD'
  | 'TEN_PLUS'
  | 'EURO_GLORY'
  | 'AMERICAN_CAPTAIN'
  | 'SAVANNAH'
  | 'RISING_SUN'
  | 'VIKINGS'
  | 'WORLD_CHAMPIONS'
  | CricketPowerCardId;

export type PowerCardCategory = 'BONUS' | 'TRADE';

export interface PowerCardDefinition {
  id: PowerCardId;
  order: number;
  title: string;
  shortLabel: string;
  category: PowerCardCategory;
  firstAvailableLevel: number;
  unlockSourceModeId: GameModeId | 'STARTER';
  unlockDescription: string;
  activationCondition: string;
  effectDescription: string;
  /** Configurable flat bonus (0 for Trade cards, dynamic for World Champions) */
  baseBonusPoints: number;
  /** For per-player scaled bonus cards (WORLD_CHAMPIONS) */
  perPlayerBonusPoints?: number;
  maxCardBonusCap?: number;
  /** Activation allowance per match (Countrymen = 1 per country, subject to mode activation limit) */
  maxUsesPerMatch: number;
  oncePerCountry?: boolean;
  /** A bonus card the manager turns on themselves. Without this, the points come as soon as the condition is met. */
  manualActivation?: boolean;
  /** Display theme tokens */
  badgeCode: string;
  accentColor: string;
  gradientClass: string;
}

export const POWER_CARDS_REGISTRY: PowerCardDefinition[] = [
  {
    id: 'LEGEND_TRADE',
    order: 1,
    title: 'Clubside',
    shortLabel: 'Clubside',
    category: 'TRADE',
    firstAvailableLevel: 1,
    unlockSourceModeId: 'STARTER',
    unlockDescription: 'Available immediately at Level 1 (Balanced Mode)',
    activationCondition: '3+ club teammates',
    effectDescription:
      'Select 1 of the 3 same-club teammates and trade for an available Legend (10 PTS). Once per club per match; the other 2 stay.',
    baseBonusPoints: 0,
    maxUsesPerMatch: 99,
    badgeCode: 'TRADE',
    accentColor: '#FACC15',
    gradientClass: 'from-amber-500/20 to-yellow-600/10 border-amber-400/50',
  },
  {
    id: 'GOLDMAN',
    order: 2,
    title: 'Goldman',
    shortLabel: 'Goldman',
    category: 'BONUS',
    firstAvailableLevel: 2,
    unlockSourceModeId: 'mode-balance',
    unlockDescription: 'Unlocked by winning 7 Balanced Mode matches',
    activationCondition: '5+ Gold cards (5 PTS tier; Elites & Legends excluded)',
    effectDescription: 'Adds +20 Points to your match score. Usable once per match.',
    baseBonusPoints: 20,
    maxUsesPerMatch: 1,
    badgeCode: '+20 PTS',
    accentColor: '#F59E0B',
    gradientClass: 'from-yellow-500/20 to-amber-700/10 border-yellow-400/50',
  },
  {
    id: 'CHEMISTRY',
    order: 3,
    title: 'Chemistry',
    shortLabel: 'Chemistry',
    category: 'BONUS',
    firstAvailableLevel: 3,
    unlockSourceModeId: 'mode-diverse',
    unlockDescription: 'Unlocked by mastering Diverse Mode (5 wins + 3 Goldman uses)',
    activationCondition: '4+ players from the same football club',
    effectDescription: 'Adds +15 Points (configurable) for club cohesion. Usable once per match.',
    baseBonusPoints: 15,
    maxUsesPerMatch: 1,
    badgeCode: '+15 PTS',
    accentColor: '#10B981',
    gradientClass: 'from-emerald-500/20 to-teal-700/10 border-emerald-400/50',
  },
  {
    id: 'COUNTRYMEN',
    order: 4,
    title: 'Countrymen',
    shortLabel: 'Countrymen',
    category: 'TRADE',
    firstAvailableLevel: 4,
    unlockSourceModeId: 'mode-country',
    unlockDescription: 'Unlocked by mastering Country Mode (7 wins + 4 Chemistry uses)',
    activationCondition: '3+ teammates of same country (Legends count as input)',
    effectDescription:
      'Trade 1 player from that nationality for any eligible Legend (10 PTS) (1x per country per match).',
    baseBonusPoints: 0,
    maxUsesPerMatch: 3,
    oncePerCountry: true,
    badgeCode: 'TRADE',
    accentColor: '#38BDF8',
    gradientClass: 'from-sky-500/20 to-blue-700/10 border-sky-400/50',
  },
  {
    id: 'ELITE_SQUAD',
    order: 5,
    title: 'EliteSquad',
    shortLabel: 'EliteSquad',
    category: 'BONUS',
    firstAvailableLevel: 5,
    unlockSourceModeId: 'mode-eliteman',
    unlockDescription: 'Unlocked by mastering Eliteman Mode (7 wins + 5 Countrymen trades)',
    activationCondition: '2+ Elite cards (7 PTS tier; Legends excluded)',
    effectDescription:
      'Adds +5 Points to your match score when fielding 2+ Elite players (Legends excluded). Usable once per match.',
    baseBonusPoints: 5,
    maxUsesPerMatch: 1,
    badgeCode: '+5 PTS',
    accentColor: '#A855F7',
    gradientClass: 'from-purple-500/20 to-fuchsia-700/10 border-purple-400/50',
  },
  {
    id: 'TEN_PLUS',
    order: 6,
    title: '10+',
    shortLabel: '10+',
    category: 'BONUS',
    firstAvailableLevel: 6,
    unlockSourceModeId: 'mode-wonderkids',
    unlockDescription: 'Unlocked by mastering Wonderkids Mode (10 wins + 5 EliteSquad uses)',
    activationCondition: '3+ under-23 players (age < 23)',
    effectDescription: 'Adds +10 Points to your match score. Usable once per match.',
    baseBonusPoints: 10,
    maxUsesPerMatch: 1,
    badgeCode: '+10 PTS',
    accentColor: '#22D3EE',
    gradientClass: 'from-cyan-500/20 to-sky-700/10 border-cyan-400/50',
  },
  {
    id: 'EURO_GLORY',
    order: 7,
    title: 'Euroforce',
    shortLabel: 'Euroforce',
    category: 'BONUS',
    firstAvailableLevel: 7,
    unlockSourceModeId: 'mode-european-era',
    unlockDescription: 'Unlocked by mastering European Era (10 wins + 5 uses of 10+)',
    activationCondition: '11 European players in squad',
    effectDescription:
      'Adds +10 Points to your match score while fielding 11 European players (automatically deducts if broken below 11).',
    baseBonusPoints: 10,
    maxUsesPerMatch: 1,
    badgeCode: '+10 PTS',
    accentColor: '#3B82F6',
    gradientClass: 'from-blue-500/20 to-indigo-700/10 border-blue-400/50',
  },
  {
    id: 'AMERICAN_CAPTAIN',
    order: 8,
    title: 'Panamerica',
    shortLabel: 'Panamerica',
    category: 'BONUS',
    firstAvailableLevel: 8,
    unlockSourceModeId: 'mode-american-giants',
    unlockDescription: 'Unlocked by mastering American Giants (12 wins + 5 Euroforce uses)',
    activationCondition: '5+ American players',
    effectDescription:
      'Adds +10 Points to your match score while fielding 5+ North & South American players. Usable once per match.',
    baseBonusPoints: 10,
    maxUsesPerMatch: 1,
    badgeCode: '+10 PTS',
    accentColor: '#EF4444',
    gradientClass: 'from-red-500/20 to-blue-800/10 border-red-400/50',
  },
  {
    id: 'SAVANNAH',
    order: 9,
    title: 'Savannah',
    shortLabel: 'Savannah',
    category: 'BONUS',
    firstAvailableLevel: 9,
    unlockSourceModeId: 'mode-african-masters',
    unlockDescription: 'Unlocked by mastering African Masters (12 wins + 5 Panamerica uses)',
    activationCondition: '4+ African players',
    effectDescription:
      'Adds +10 Points to your match score while fielding 4+ African players. Usable once per match.',
    baseBonusPoints: 10,
    maxUsesPerMatch: 1,
    badgeCode: '+10 PTS',
    accentColor: '#F97316',
    gradientClass: 'from-orange-500/20 to-emerald-800/10 border-orange-400/50',
  },
  {
    id: 'RISING_SUN',
    order: 10,
    title: 'Rising Sun',
    shortLabel: 'Rising Sun',
    category: 'BONUS',
    firstAvailableLevel: 10,
    unlockSourceModeId: 'mode-asian-supremacy',
    unlockDescription: 'Unlocked by mastering Asian Supremacy (15 wins + 5 Savannah uses)',
    activationCondition: '2+ Asian (AFC) players',
    effectDescription:
      'Adds +10 Points to your match score while fielding 2+ Asian players. Usable once per match.',
    baseBonusPoints: 10,
    maxUsesPerMatch: 1,
    badgeCode: '+10 PTS',
    accentColor: '#F43F5E',
    gradientClass: 'from-rose-500/20 to-red-800/10 border-rose-400/50',
  },
  {
    id: 'VIKINGS',
    order: 11,
    title: 'Vikings',
    shortLabel: 'Vikings',
    category: 'BONUS',
    firstAvailableLevel: 1,
    unlockSourceModeId: 'STARTER',
    unlockDescription: 'Available in Mystery Mode & Auction Mode',
    activationCondition: '3+ Nordic players (DK, FI, IS, NO, SE, AX, FO, GL)',
    effectDescription:
      'Adds +10 Points to your match score while fielding 3+ Nordic players (Denmark, Finland, Iceland, Norway, Sweden, Åland, Faroe Islands, or Greenland). Usable once per match.',
    baseBonusPoints: 10,
    maxUsesPerMatch: 1,
    badgeCode: '+10 PTS',
    accentColor: '#22D3EE',
    gradientClass: 'from-cyan-500/25 to-sky-900/20 border-cyan-300/60',
  },
  {
    id: 'WORLD_CHAMPIONS',
    order: 12,
    title: 'World Champions',
    shortLabel: 'World Champs',
    category: 'BONUS',
    firstAvailableLevel: 11,
    unlockSourceModeId: 'mode-worldcup-glory',
    unlockDescription: 'Unlocked by mastering WorldCup Glory (15 wins + 5 Rising Sun uses)',
    activationCondition: '1+ verified FIFA World Cup winner',
    effectDescription:
      'Grants +10 Points per WC winner on pitch at activation, capped at +30 Points (no retroactive updates). Usable once per match.',
    baseBonusPoints: 0,
    perPlayerBonusPoints: 10,
    maxCardBonusCap: 30,
    maxUsesPerMatch: 1,
    badgeCode: '+10–30',
    accentColor: '#EAB308',
    gradientClass: 'from-yellow-400/25 to-emerald-900/20 border-yellow-300/60',
  },
];

/** Power cards that only cricket uses. The soccer pages list POWER_CARDS_REGISTRY, so they stay out of it. */
const CRICKET_ONLY_POWER_CARDS: PowerCardDefinition[] = Object.values(CRICKET_POWER_CARDS).map((card, index) => ({
  id: card.id,
  order: POWER_CARDS_REGISTRY.length + index + 1,
  title: card.title,
  shortLabel: card.title,
  category: card.category,
  firstAvailableLevel: 1,
  unlockSourceModeId: 'STARTER',
  unlockDescription: 'Available in cricket matches',
  activationCondition: `${card.need.count} ${card.need.text}`,
  effectDescription:
    card.category === 'TRADE'
      ? `Trade one of these players for a Legend${
          card.need.from === 'SAME_COUNTRY' ? ' from that country' : card.need.from === 'SAME_TEAM' ? ' from that team' : ''
        }.`
      : `+${card.bonusPoints} points while your squad has these players.`,
  baseBonusPoints: card.bonusPoints,
  maxUsesPerMatch: 1,
  manualActivation: card.category === 'BONUS',
  badgeCode: card.category === 'TRADE' ? 'TRADE' : `+${card.bonusPoints} PTS`,
  accentColor: card.accentColor,
  gradientClass: 'from-sky-500/20 to-blue-700/10 border-sky-400/50',
}));

/** Every power card a match can use, soccer and cricket. */
export const MATCH_POWER_CARDS: PowerCardDefinition[] = [...POWER_CARDS_REGISTRY, ...CRICKET_ONLY_POWER_CARDS];

/** Cards that swap a squad player for a Legend, soccer and cricket. */
export const TRADE_POWER_CARD_IDS: PowerCardId[] = MATCH_POWER_CARDS.filter((p) => p.category === 'TRADE').map((p) => p.id);

export const POWER_CARD_BY_ID: Record<PowerCardId, PowerCardDefinition> =
  Object.fromEntries(MATCH_POWER_CARDS.map((p) => [p.id, p])) as Record<
    PowerCardId,
    PowerCardDefinition
  >;

export const ALL_POWER_CARD_IDS: PowerCardId[] = POWER_CARDS_REGISTRY.map((p) => p.id);
