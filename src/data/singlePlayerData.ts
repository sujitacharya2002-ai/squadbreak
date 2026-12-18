import type { LeagueName, PlayerCard, Position, PowerCardKind } from './gddData';

export type SpecialEditionCategory =
  | "Ballon d'Or"
  | 'World Cup Winner'
  | 'Champions League Winner'
  | 'Golden Boot'
  | 'Club Legend'
  | 'International Legend'
  | 'Record Breaker'
  | 'Historic Captain'
  | 'Iconic Season';

export interface SpecialEditionCardDef {
  id: string;
  category: SpecialEditionCategory;
  editionLabel: string;
  subtitle: string;
  card: PlayerCard;
}

export type LevelChallengeMetric =
  | 'DISTINCT_MODE_WINS'
  | 'LEAGUE_WIN'
  | 'LEAGUE_AND_MODE_WIN'
  | 'OTHER_MODE_WIN'
  | 'LEGAL_SQUAD_WIN'
  | 'LEGEND_UPGRADE_IN_MATCH'
  | 'MODE_WIN'
  | 'BEAT_HIGHER_BASE_OPPONENT'
  | 'WIN_AFTER_OPPONENT_WHISTLE'
  | 'WIN_STREAK'
  | 'HIGH_SCORE_MATCH'
  | 'EXCHANGES_COMPLETED'
  | 'MULTI_POWER_WIN'
  | 'SPECIAL_PLAYER_WIN'
  | 'DISTINCT_LEAGUE_WINS'
  | 'COLLECTION_CHALLENGES_COMPLETED';

export interface LevelChallengeDef {
  id: string;
  title: string;
  description: string;
  metric: LevelChallengeMetric;
  target: number;
  leagueFilter?: LeagueName;
  modeFilter?: string;
}

export interface LevelRewardSpec {
  powerCardUnlock?: PowerCardKind;
  specialEditionId?: string;
  titleUnlock?: string;
  avatarUnlock?: string;
  bonusXp?: number;
}

export interface LevelSpec {
  level: number;
  name: string;
  subtitle: string;
  requiredXp: number;
  recommendedLeague: LeagueName;
  recommendedModeId: string;
  challenges: LevelChallengeDef[];
  reward: LevelRewardSpec;
}

export interface AvatarPreset {
  id: string;
  label: string;
  initials: string;
  accentClass: string;
  unlockHint: string;
}

export interface ExchangeRequirement {
  label: string;
  count: number;
  club?: string;
  nationality?: string;
  minPoints?: number;
  league?: string;
}

export interface ExchangeRecipe {
  id: string;
  title: string;
  description: string;
  rewardSpecialId: string;
  bonusXp: number;
  repeatable: boolean;
  requirements: ExchangeRequirement[];
}

export interface CollectionChallengeDef {
  id: string;
  kind: 'CLUB' | 'COUNTRY';
  targetKey: string;
  title: string;
  subtitle: string;
  targetCount: number;
  bonusXp: number;
  rewardSpecialId?: string;
  rewardTitle?: string;
}

export interface WeeklyChallengeTemplate {
  id: string;
  tier: 'LEGENDS_2' | 'LEGENDS_3' | 'POWER_CARD';
  title: string;
  description: string;
  metric:
    | 'MATCHES_PLAYED'
    | 'MATCH_WINS'
    | 'LEGAL_SQUADS'
    | 'LEGEND_TRADES'
    | 'POWER_ACTIVATIONS'
    | 'SCORE_75_PLUS'
    | 'MODE_BALANCED_PLAY'
    | 'MODE_COUNTRY_WIN'
    | 'MODE_ELITEMAN_WIN'
    | 'LEAGUE_UCL_OR_WORLD_WIN';
  target: number;
  xpReward: number;
  rewardLegendCount?: number;
  unlockPowerCard?: boolean;
  rewardLabel: string;
}

export interface DailyRewardSpec {
  day: number;
  xpReward: number;
  cardTier?: 'BRONZE' | 'SILVER' | 'GOLDEN';
  label: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  category: 'CAREER' | 'STRATEGY' | 'COLLECTION';
  metric:
    | 'TOTAL_WINS'
    | 'DISTINCT_MODE_WINS'
    | 'DISTINCT_LEAGUE_WINS'
    | 'BEST_WIN_STREAK'
    | 'UNIQUE_CARDS_COLLECTED'
    | 'DUPLICATES_COLLECTED'
    | 'EXCHANGES_COMPLETED'
    | 'UNDERDOG_WINS'
    | 'POST_WHISTLE_WINS'
    | 'LEGEND_TRADES'
    | 'CLUB_OR_COUNTRY_COMPLETED'
    | 'CAREER_XP';
  target: number;
  xpReward: number;
  badgeLabel: string;
}

export const MAX_EQUIPPED_POWERS = 5;

export const AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: 'av-rookie',
    label: 'Academy Crest',
    initials: 'SB',
    accentClass: 'from-blue-600 to-[#C8102E] border-blue-400/60 text-white',
    unlockHint: 'Unlocked by default',
  },
  {
    id: 'av-tactician',
    label: 'Touchline Tactician',
    initials: 'TT',
    accentClass: 'from-sky-500 to-indigo-900 border-sky-300/60 text-sky-100',
    unlockHint: 'Reach Level 2',
  },
  {
    id: 'av-closer',
    label: 'Ice-Cold Closer',
    initials: 'IC',
    accentClass: 'from-amber-400 to-orange-800 border-amber-300/70 text-slate-950',
    unlockHint: 'Reach Level 6',
  },
  {
    id: 'av-architect',
    label: 'Golden Architect',
    initials: 'GA',
    accentClass: 'from-yellow-300 to-amber-700 border-yellow-200/80 text-slate-950',
    unlockHint: 'Reach Level 8',
  },
  {
    id: 'av-icon',
    label: 'SquadBreak Icon',
    initials: 'XI',
    accentClass: 'from-purple-500 via-fuchsia-500 to-amber-400 border-amber-200 text-white',
    unlockHint: 'Complete Level 10 Mastery',
  },
];

function makeSpecialCard(
  id: string,
  name: string,
  nationality: string,
  league: LeagueName,
  club: string,
  position: Position,
  fc27Position: string,
  fifaRating: number,
  era: string,
  playstyles: string[],
  stats: [number, number, number, number, number, number]
): PlayerCard {
  return {
    variantId: `sp-ed-${id}`,
    athleteId: `sp-ath-${id}`,
    name,
    nationality,
    league,
    domesticLeague: league,
    club,
    position,
    fc27Position,
    fifaRating,
    tier: 'LEGEND',
    points: 10,
    preferredFoot: 'Right',
    skillMoves: position === 'GK' ? 1 : 4,
    weakFoot: 4,
    playstyles,
    stats,
    isChampionsLeague: true,
    isLeagueWinnerClub: true,
    era,
    statTag: playstyles[0] ?? era,
  };
}

export const SPECIAL_EDITION_CARDS: SpecialEditionCardDef[] = [
  {
    id: 'se-rodri-bdor',
    category: "Ballon d'Or",
    editionLabel: "Ballon d'Or Winner",
    subtitle: 'Midfield Maestro Edition',
    card: makeSpecialCard(
      'rodri-bdor',
      'Rodri',
      'Spain',
      'Premier League',
      'Manchester City',
      'MID',
      'CDM',
      95,
      "Ballon d'Or",
      ['Long Ball Pass+', 'Intercept+'],
      [76, 85, 94, 88, 92, 91]
    ),
  },
  {
    id: 'se-dembele-bdor',
    category: "Ballon d'Or",
    editionLabel: "Ballon d'Or Winner",
    subtitle: 'Parisian Showtime Edition',
    card: makeSpecialCard(
      'dembele-bdor',
      'Ousmane Dembélé',
      'France',
      'Ligue 1',
      'Paris SG',
      'ATK',
      'RW',
      94,
      "Ballon d'Or",
      ['Rapid+', 'Trickster+'],
      [96, 88, 89, 96, 42, 74]
    ),
  },
  {
    id: 'se-messi-wc',
    category: 'World Cup Winner',
    editionLabel: 'World Cup Winner',
    subtitle: 'Lusail Champion Captain',
    card: makeSpecialCard(
      'messi-wc',
      'Lionel Messi',
      'Argentina',
      'World League',
      'Inter Miami CF',
      'ATK',
      'RW',
      97,
      'World Cup',
      ['Finesse Shot+', 'Incisive Pass+'],
      [88, 95, 96, 98, 39, 71]
    ),
  },
  {
    id: 'se-mbappe-wc',
    category: 'World Cup Winner',
    editionLabel: 'World Cup Winner',
    subtitle: 'Golden Finalist Edition',
    card: makeSpecialCard(
      'mbappe-wc',
      'Kylian Mbappé',
      'France',
      'La Liga',
      'Real Madrid',
      'ATK',
      'ST',
      95,
      'World Cup',
      ['Quick Step+', 'Finesse Shot+'],
      [98, 94, 85, 95, 40, 81]
    ),
  },
  {
    id: 'se-vinicius-ucl',
    category: 'Champions League Winner',
    editionLabel: 'Champions League Winner',
    subtitle: 'Wembley Final Edition',
    card: makeSpecialCard(
      'vini-ucl',
      'Vinícius Jr.',
      'Brazil',
      'La Liga',
      'Real Madrid',
      'ATK',
      'LW',
      94,
      'UCL Winner',
      ['Rapid+', 'Trickster+'],
      [97, 89, 86, 96, 36, 74]
    ),
  },
  {
    id: 'se-bellingham-ucl',
    category: 'Champions League Winner',
    editionLabel: 'Champions League Winner',
    subtitle: 'European Royalty Edition',
    card: makeSpecialCard(
      'bellingham-ucl',
      'Jude Bellingham',
      'England',
      'La Liga',
      'Real Madrid',
      'MID',
      'CAM',
      94,
      'UCL Winner',
      ['Relentless+', 'Incisive Pass+'],
      [85, 90, 90, 93, 81, 88]
    ),
  },
  {
    id: 'se-kane-boot',
    category: 'Golden Boot',
    editionLabel: 'Golden Boot Winner',
    subtitle: 'European Top Scorer',
    card: makeSpecialCard(
      'kane-boot',
      'Harry Kane',
      'England',
      'Bundesliga',
      'FC Bayern München',
      'ATK',
      'ST',
      94,
      'Golden Boot',
      ['Finesse Shot+', 'Power Shot+'],
      [77, 96, 89, 87, 51, 87]
    ),
  },
  {
    id: 'se-haaland-boot',
    category: 'Golden Boot',
    editionLabel: 'Golden Boot Winner',
    subtitle: 'Treble Striker Edition',
    card: makeSpecialCard(
      'haaland-boot',
      'Erling Haaland',
      'Norway',
      'Premier League',
      'Manchester City',
      'ATK',
      'ST',
      94,
      'Golden Boot',
      ['Power Shot+', 'Acrobatic+'],
      [92, 96, 74, 85, 48, 94]
    ),
  },
  {
    id: 'se-gerrard-club',
    category: 'Club Legend',
    editionLabel: 'Club Legend',
    subtitle: 'Anfield Eternal Captain',
    card: makeSpecialCard(
      'gerrard-club',
      'Steven Gerrard',
      'England',
      'Premier League',
      'Liverpool',
      'MID',
      'CM',
      95,
      'Club Legend',
      ['Power Shot+'],
      [83, 91, 94, 87, 81, 88]
    ),
  },
  {
    id: 'se-maldini-club',
    category: 'Club Legend',
    editionLabel: 'Club Legend',
    subtitle: 'San Siro Il Capitano',
    card: makeSpecialCard(
      'maldini-club',
      'Paolo Maldini',
      'Italy',
      'Serie A',
      'Milano FC',
      'DEF',
      'CB',
      96,
      'Club Legend',
      ['Slide Tackle+'],
      [87, 61, 82, 79, 98, 89]
    ),
  },
  {
    id: 'se-zidane-intl',
    category: 'International Legend',
    editionLabel: 'International Legend',
    subtitle: 'Les Bleus Maestro',
    card: makeSpecialCard(
      'zidane-intl',
      'Zinedine Zidane',
      'France',
      'Champions League',
      'Real Madrid',
      'MID',
      'CAM',
      96,
      'Intl Legend',
      ['First Touch+'],
      [84, 91, 95, 97, 72, 85]
    ),
  },
  {
    id: 'se-ronaldo-intl',
    category: 'International Legend',
    editionLabel: 'International Legend',
    subtitle: 'Seleção Phenomenon',
    card: makeSpecialCard(
      'r9-intl',
      'Ronaldo Nazário',
      'Brazil',
      'Serie A',
      'Lombardia FC',
      'ATK',
      'ST',
      97,
      'Intl Legend',
      ['Quick Step+'],
      [96, 96, 83, 97, 41, 82]
    ),
  },
  {
    id: 'se-salah-record',
    category: 'Record Breaker',
    editionLabel: 'Record Breaker',
    subtitle: '38-Game Scoring Milestone',
    card: makeSpecialCard(
      'salah-record',
      'Mohamed Salah',
      'Egypt',
      'Premier League',
      'Liverpool',
      'ATK',
      'RW',
      94,
      'Record Breaker',
      ['Finesse Shot+'],
      [92, 92, 87, 93, 47, 81]
    ),
  },
  {
    id: 'se-vandijk-captain',
    category: 'Historic Captain',
    editionLabel: 'Historic Captain',
    subtitle: 'Defensive Command Edition',
    card: makeSpecialCard(
      'vandijk-captain',
      'Virgil van Dijk',
      'Holland',
      'Premier League',
      'Liverpool',
      'DEF',
      'CB',
      93,
      'Captain',
      ['Aerial Fortress+', 'Anticipate+'],
      [82, 64, 78, 76, 94, 93]
    ),
  },
  {
    id: 'se-yamal-season',
    category: 'Iconic Season',
    editionLabel: 'Iconic Season',
    subtitle: 'Breakout Wonderkid Campaign',
    card: makeSpecialCard(
      'yamal-season',
      'Lamine Yamal',
      'Spain',
      'La Liga',
      'FC Barcelona',
      'ATK',
      'RW',
      92,
      'Iconic Season',
      ['Technical+', 'Whipped Pass+'],
      [91, 83, 89, 95, 38, 66]
    ),
  },
];

export const SPECIAL_EDITION_BY_ID: Record<string, SpecialEditionCardDef> = Object.fromEntries(
  SPECIAL_EDITION_CARDS.map((s) => [s.id, s])
);

export const POWER_CARD_UNLOCK_LEVEL: Record<PowerCardKind, { level: number; label: string }> = {
  TWENTY_PTS: { level: 1, label: 'Complete Level 1 (Reach Lv.2)' },
  LEGENDARY: { level: 2, label: 'Complete Level 2 (Reach Lv.3)' },
  SAVANNAH_SUPREME: { level: 3, label: 'Complete Level 3 (Reach Lv.4)' },
  RULE_BREAK: { level: 4, label: 'Complete Level 4 (Reach Lv.5)' },
  RISING_SUN: { level: 5, label: 'Complete Level 5 (Reach Lv.6)' },
  AMERICAN_ALLIANCE: { level: 6, label: 'Complete Level 6 (Reach Lv.7)' },
  FIVE_LEGENDS: { level: 7, label: 'Complete Level 7 (Reach Lv.8)' },
  EURO_SUPREMACY: { level: 8, label: 'Complete Level 8 (Reach Lv.9)' },
  GLOBAL_ELEVEN: { level: 9, label: 'Complete Level 9 (Reach Lv.10)' },
  SUPER_7: { level: 10, label: 'Complete Level 10 Mastery' },
};

export const SINGLE_PLAYER_LEVELS: LevelSpec[] = [
  {
    level: 1,
    name: 'Academy Kickoff',
    subtitle: 'Prove yourself by winning matches in two different game modes.',
    requiredXp: 150,
    recommendedLeague: 'Premier League',
    recommendedModeId: 'mode-balance',
    challenges: [
      {
        id: 'lv1-part-1',
        title: 'Dual Mode Debut – Part 1',
        description: 'Win 1 match in Premier League (Balanced Mode).',
        metric: 'LEAGUE_AND_MODE_WIN',
        target: 1,
        leagueFilter: 'Premier League',
        modeFilter: 'mode-balance',
      },
      {
        id: 'lv1-part-2',
        title: 'Dual Mode Debut – Part 2',
        description: 'Win 1 match in a different game mode (any league).',
        metric: 'OTHER_MODE_WIN',
        target: 1,
        modeFilter: 'mode-balance',
      },
    ],
    reward: {
      powerCardUnlock: 'TWENTY_PTS',
      titleUnlock: 'Tactical Initiate',
      avatarUnlock: 'av-tactician',
      bonusXp: 50,
    },
  },
  {
    level: 2,
    name: 'Domestic Contender',
    subtitle: 'Master Premier League play and complete a fully compliant 11-card squad.',
    requiredXp: 380,
    recommendedLeague: 'Premier League',
    recommendedModeId: 'mode-country',
    challenges: [
      {
        id: 'lv2-epl-win',
        title: 'Premier League Victor',
        description: 'Win 1 match in the Premier League.',
        metric: 'LEAGUE_WIN',
        target: 1,
        leagueFilter: 'Premier League',
      },
      {
        id: 'lv2-legal-xi',
        title: 'Clean XI Blueprint',
        description: 'Win a match with a fully compliant 11-card legal squad.',
        metric: 'LEGAL_SQUAD_WIN',
        target: 1,
      },
    ],
    reward: {
      powerCardUnlock: 'LEGENDARY',
      specialEditionId: 'se-gerrard-club',
      bonusXp: 75,
    },
  },
  {
    level: 3,
    name: 'Club Alchemist',
    subtitle: 'Unlock club chemistry with a Legendary upgrade and conquer Country Mode.',
    requiredXp: 700,
    recommendedLeague: 'La Liga',
    recommendedModeId: 'mode-country',
    challenges: [
      {
        id: 'lv3-legend-trade',
        title: 'Sign a Club Icon',
        description: 'Perform 1 Legendary Card Trade (3+ same club) during a match.',
        metric: 'LEGEND_UPGRADE_IN_MATCH',
        target: 1,
      },
      {
        id: 'lv3-country-win',
        title: 'Home Soil Dominance',
        description: 'Win 1 match in Country Mode.',
        metric: 'MODE_WIN',
        target: 1,
        modeFilter: 'mode-country',
      },
    ],
    reward: {
      powerCardUnlock: 'SAVANNAH_SUPREME',
      titleUnlock: 'Club Architect',
      bonusXp: 100,
    },
  },
  {
    level: 4,
    name: 'Giant Slayer',
    subtitle: 'Outsmart higher-value squads and win inside Eliteman Mode.',
    requiredXp: 1120,
    recommendedLeague: 'Serie A',
    recommendedModeId: 'mode-eliteman',
    challenges: [
      {
        id: 'lv4-underdog',
        title: 'Outsmart Stronger Ranks',
        description: 'Defeat an opponent whose base Squad Points exceed yours.',
        metric: 'BEAT_HIGHER_BASE_OPPONENT',
        target: 1,
      },
      {
        id: 'lv4-eliteman-win',
        title: 'Galáctico Draft',
        description: 'Win 1 match in Eliteman Mode.',
        metric: 'MODE_WIN',
        target: 1,
        modeFilter: 'mode-eliteman',
      },
    ],
    reward: {
      powerCardUnlock: 'RULE_BREAK',
      specialEditionId: 'se-maldini-club',
      bonusXp: 120,
    },
  },
  {
    level: 5,
    name: 'Pressure Proof',
    subtitle: 'Hold your nerve after an opponent calls Final Whistle and build a streak.',
    requiredXp: 1640,
    recommendedLeague: 'Bundesliga',
    recommendedModeId: 'mode-balance',
    challenges: [
      {
        id: 'lv5-post-whistle',
        title: 'Counter the Whistle',
        description: 'Win a match after an opponent calls Final Whistle or 100P KO.',
        metric: 'WIN_AFTER_OPPONENT_WHISTLE',
        target: 1,
      },
      {
        id: 'lv5-streak-2',
        title: 'Back-to-Back Form',
        description: 'Achieve a 2-match winning streak in Single Player.',
        metric: 'WIN_STREAK',
        target: 2,
      },
    ],
    reward: {
      powerCardUnlock: 'RISING_SUN',
      avatarUnlock: 'av-closer',
      titleUnlock: 'Ice-Cold Closer',
      bonusXp: 140,
    },
  },
  {
    level: 6,
    name: 'Global Tactician',
    subtitle: 'Dominate Diverse Mode and deliver a 95+ point tactical performance.',
    requiredXp: 2280,
    recommendedLeague: 'World League',
    recommendedModeId: 'mode-diverse',
    challenges: [
      {
        id: 'lv6-diverse-win',
        title: 'Passport Master',
        description: 'Win 1 match in Diverse Mode.',
        metric: 'MODE_WIN',
        target: 1,
        modeFilter: 'mode-diverse',
      },
      {
        id: 'lv6-score-95',
        title: '95+ Tactical Clinic',
        description: 'Finish a match with at least 95 Final Points.',
        metric: 'HIGH_SCORE_MATCH',
        target: 95,
      },
    ],
    reward: {
      powerCardUnlock: 'AMERICAN_ALLIANCE',
      specialEditionId: 'se-kane-boot',
      bonusXp: 160,
    },
  },
  {
    level: 7,
    name: 'Continental Assault',
    subtitle: 'Claim trophies across Champions League, La Liga, and Serie A.',
    requiredXp: 3040,
    recommendedLeague: 'Champions League',
    recommendedModeId: 'mode-eliteman',
    challenges: [
      {
        id: 'lv7-ucl-win',
        title: 'European Nights',
        description: 'Win 1 match in Champions League.',
        metric: 'LEAGUE_WIN',
        target: 1,
        leagueFilter: 'Champions League',
      },
      {
        id: 'lv7-laliga-win',
        title: 'Spanish Mastery',
        description: 'Win 1 match in La Liga.',
        metric: 'LEAGUE_WIN',
        target: 1,
        leagueFilter: 'La Liga',
      },
      {
        id: 'lv7-seriea-win',
        title: 'Catenaccio Crown',
        description: 'Win 1 match in Serie A.',
        metric: 'LEAGUE_WIN',
        target: 1,
        leagueFilter: 'Serie A',
      },
    ],
    reward: {
      powerCardUnlock: 'FIVE_LEGENDS',
      titleUnlock: 'Continental Commander',
      bonusXp: 190,
    },
  },
  {
    level: 8,
    name: 'Power Synergy',
    subtitle: 'Combine Special Card Exchanges with multi-power match victories.',
    requiredXp: 3920,
    recommendedLeague: 'Ligue 1',
    recommendedModeId: 'mode-country',
    challenges: [
      {
        id: 'lv8-exchange',
        title: 'Special Market Deal',
        description: 'Complete 1 Special Edition Card Exchange in the Exchange Center.',
        metric: 'EXCHANGES_COMPLETED',
        target: 1,
      },
      {
        id: 'lv8-multi-power',
        title: 'Combo Overdrive',
        description: 'Win a match with 2+ Power Cards activated.',
        metric: 'MULTI_POWER_WIN',
        target: 1,
      },
    ],
    reward: {
      powerCardUnlock: 'EURO_SUPREMACY',
      specialEditionId: 'se-mbappe-wc',
      avatarUnlock: 'av-architect',
      bonusXp: 220,
    },
  },
  {
    level: 9,
    name: 'Dynasty Builder',
    subtitle: 'Chain three straight victories and win with the 30-pt Hot Player.',
    requiredXp: 4950,
    recommendedLeague: 'Champions League',
    recommendedModeId: 'mode-diverse',
    challenges: [
      {
        id: 'lv9-streak-3',
        title: 'Unstoppable Run',
        description: 'Achieve a 3-match winning streak.',
        metric: 'WIN_STREAK',
        target: 3,
      },
      {
        id: 'lv9-special-win',
        title: 'Marquee 30-Pt Victory',
        description: 'Win a match while fielding the 30-pt Hot Player on your pitch.',
        metric: 'SPECIAL_PLAYER_WIN',
        target: 1,
      },
    ],
    reward: {
      powerCardUnlock: 'GLOBAL_ELEVEN',
      specialEditionId: 'se-rodri-bdor',
      titleUnlock: 'Living Legend',
      bonusXp: 260,
    },
  },
  {
    level: 10,
    name: 'SquadBreak Icon Trial',
    subtitle: 'Conquer every football league, top 105+ points, and master collections.',
    requiredXp: 6400,
    recommendedLeague: 'World League',
    recommendedModeId: 'mode-balance',
    challenges: [
      {
        id: 'lv10-all-leagues',
        title: 'World Tour',
        description: 'Win matches across all 7 football leagues.',
        metric: 'DISTINCT_LEAGUE_WINS',
        target: 7,
      },
      {
        id: 'lv10-score-105',
        title: 'Century Masterpiece',
        description: 'Score 105+ Final Points in a Single Player match.',
        metric: 'HIGH_SCORE_MATCH',
        target: 105,
      },
      {
        id: 'lv10-collections',
        title: 'Curator of Football',
        description: 'Complete 2 Club or Country Collection Challenges.',
        metric: 'COLLECTION_CHALLENGES_COMPLETED',
        target: 2,
      },
    ],
    reward: {
      powerCardUnlock: 'SUPER_7',
      specialEditionId: 'se-messi-wc',
      avatarUnlock: 'av-icon',
      titleUnlock: 'SquadBreak Icon',
      bonusXp: 400,
    },
  },
];

export const EXCHANGE_RECIPES: ExchangeRecipe[] = [
  {
    id: 'ex-vini-ucl',
    title: 'Champions League Winner: Vinícius Jr.',
    description: 'Trade collected Real Madrid & Spanish league stars to mint UCL Winner Vinícius Jr.',
    rewardSpecialId: 'se-vinicius-ucl',
    bonusXp: 110,
    repeatable: false,
    requirements: [
      { label: 'Real Madrid players', count: 2, club: 'Real Madrid' },
      { label: 'La Liga or Champions League players', count: 2, league: 'La Liga' },
    ],
  },
  {
    id: 'ex-bellingham-ucl',
    title: 'Champions League Winner: Jude Bellingham',
    description: 'Exchange English internationals & Real Madrid cards for UCL Winner Bellingham.',
    rewardSpecialId: 'se-bellingham-ucl',
    bonusXp: 110,
    repeatable: false,
    requirements: [
      { label: 'England players', count: 2, nationality: 'England' },
      { label: 'Real Madrid player', count: 1, club: 'Real Madrid' },
    ],
  },
  {
    id: 'ex-dembele-bdor',
    title: "Ballon d'Or Winner: Ousmane Dembélé",
    description: 'Combine Ligue 1 flair and French talent to claim Ballon d’Or Ousmane Dembélé.',
    rewardSpecialId: 'se-dembele-bdor',
    bonusXp: 130,
    repeatable: false,
    requirements: [
      { label: 'Paris SG players', count: 2, club: 'Paris SG' },
      { label: 'France players', count: 2, nationality: 'France' },
    ],
  },
  {
    id: 'ex-haaland-boot',
    title: 'Golden Boot: Erling Haaland',
    description: 'Exchange Premier League & Elite 7P cards for Golden Boot Winner Erling Haaland.',
    rewardSpecialId: 'se-haaland-boot',
    bonusXp: 120,
    repeatable: false,
    requirements: [
      { label: 'Manchester City players', count: 2, club: 'Manchester City' },
      { label: 'Elite (7P) or Legend cards', count: 2, minPoints: 7 },
    ],
  },
  {
    id: 'ex-zidane-intl',
    title: 'International Legend: Zinedine Zidane',
    description: 'Combine France & Elite/Legend stars to unlock World Champion Icon Zinedine Zidane.',
    rewardSpecialId: 'se-zidane-intl',
    bonusXp: 160,
    repeatable: false,
    requirements: [
      { label: 'France players', count: 3, nationality: 'France' },
      { label: 'Elite (7P) or Legend cards', count: 2, minPoints: 7 },
    ],
  },
  {
    id: 'ex-ronaldo-intl',
    title: 'International Legend: Ronaldo Nazário',
    description: 'Trade Brazilian stars & Serie A cards to unlock R9 International Legend.',
    rewardSpecialId: 'se-ronaldo-intl',
    bonusXp: 160,
    repeatable: false,
    requirements: [
      { label: 'Brazil players', count: 3, nationality: 'Brazil' },
      { label: 'Golden (5P+) players', count: 2, minPoints: 5 },
    ],
  },
  {
    id: 'ex-salah-record',
    title: 'Record Breaker: Mohamed Salah',
    description: 'Exchange Liverpool & Premier League cards for Record Breaker Mohamed Salah.',
    rewardSpecialId: 'se-salah-record',
    bonusXp: 125,
    repeatable: true,
    requirements: [
      { label: 'Liverpool players', count: 2, club: 'Liverpool' },
      { label: 'Any Collected Players', count: 2 },
    ],
  },
  {
    id: 'ex-yamal-season',
    title: 'Iconic Season: Lamine Yamal',
    description: 'Trade FC Barcelona & Spanish stars for Iconic Season Lamine Yamal.',
    rewardSpecialId: 'se-yamal-season',
    bonusXp: 115,
    repeatable: true,
    requirements: [
      { label: 'FC Barcelona players', count: 2, club: 'FC Barcelona' },
      { label: 'Spain players', count: 2, nationality: 'Spain' },
    ],
  },
];

export const CLUB_COUNTRY_CHALLENGES: CollectionChallengeDef[] = [
  {
    id: 'col-club-realmadrid',
    kind: 'CLUB',
    targetKey: 'Real Madrid',
    title: 'Real Madrid Heritage',
    subtitle: 'Collect 3 unique Real Madrid cards',
    targetCount: 3,
    bonusXp: 120,
    rewardSpecialId: 'se-zidane-intl',
  },
  {
    id: 'col-club-barcelona',
    kind: 'CLUB',
    targetKey: 'FC Barcelona',
    title: 'Blaugrana Academy',
    subtitle: 'Collect 3 unique FC Barcelona cards',
    targetCount: 3,
    bonusXp: 120,
    rewardSpecialId: 'se-yamal-season',
  },
  {
    id: 'col-club-mancity',
    kind: 'CLUB',
    targetKey: 'Manchester City',
    title: 'Sky Blue Dynasty',
    subtitle: 'Collect 3 unique Manchester City cards',
    targetCount: 3,
    bonusXp: 120,
    rewardSpecialId: 'se-haaland-boot',
  },
  {
    id: 'col-club-liverpool',
    kind: 'CLUB',
    targetKey: 'Liverpool',
    title: 'Anfield Kop',
    subtitle: 'Collect 3 unique Liverpool cards',
    targetCount: 3,
    bonusXp: 120,
    rewardSpecialId: 'se-vandijk-captain',
  },
  {
    id: 'col-club-bayern',
    kind: 'CLUB',
    targetKey: 'FC Bayern München',
    title: 'Bavarian Giants',
    subtitle: 'Collect 3 unique FC Bayern München cards',
    targetCount: 3,
    bonusXp: 120,
    rewardTitle: 'Rekordmeister',
  },
  {
    id: 'col-club-psg',
    kind: 'CLUB',
    targetKey: 'Paris SG',
    title: 'Les Parisiens',
    subtitle: 'Collect 3 unique Paris SG cards',
    targetCount: 3,
    bonusXp: 120,
    rewardSpecialId: 'se-dembele-bdor',
  },
  {
    id: 'col-nat-argentina',
    kind: 'COUNTRY',
    targetKey: 'Argentina',
    title: 'La Albiceleste',
    subtitle: 'Collect 3 unique Argentina players',
    targetCount: 3,
    bonusXp: 110,
    rewardTitle: 'Albiceleste Scout',
  },
  {
    id: 'col-nat-brazil',
    kind: 'COUNTRY',
    targetKey: 'Brazil',
    title: 'Seleção Brasileira',
    subtitle: 'Collect 3 unique Brazil players',
    targetCount: 3,
    bonusXp: 110,
    rewardSpecialId: 'se-ronaldo-intl',
  },
  {
    id: 'col-nat-france',
    kind: 'COUNTRY',
    targetKey: 'France',
    title: 'Les Bleus',
    subtitle: 'Collect 4 unique France players',
    targetCount: 4,
    bonusXp: 110,
    rewardTitle: 'Tricolore Master',
  },
  {
    id: 'col-nat-spain',
    kind: 'COUNTRY',
    targetKey: 'Spain',
    title: 'La Roja',
    subtitle: 'Collect 4 unique Spain players',
    targetCount: 4,
    bonusXp: 110,
    rewardTitle: 'Tiki-Taka Curator',
  },
  {
    id: 'col-nat-england',
    kind: 'COUNTRY',
    targetKey: 'England',
    title: 'Three Lions',
    subtitle: 'Collect 4 unique England players',
    targetCount: 4,
    bonusXp: 110,
    rewardTitle: 'Wembley Tactician',
  },
  {
    id: 'col-nat-germany',
    kind: 'COUNTRY',
    targetKey: 'Germany',
    title: 'Die Mannschaft',
    subtitle: 'Collect 4 unique Germany players',
    targetCount: 4,
    bonusXp: 110,
    rewardTitle: 'Mannschaft Chief',
  },
];

export const DAILY_REWARD_SCHEDULE: DailyRewardSpec[] = [
  { day: 1, xpReward: 15, label: '+15 XP' },
  { day: 2, xpReward: 20, label: '+20 XP' },
  { day: 3, xpReward: 20, cardTier: 'BRONZE', label: '+20 XP · 1 Bronze Card' },
  { day: 4, xpReward: 25, label: '+25 XP' },
  { day: 5, xpReward: 25, cardTier: 'SILVER', label: '+25 XP · 1 Silver Card' },
  { day: 6, xpReward: 30, label: '+30 XP' },
  { day: 7, xpReward: 40, cardTier: 'GOLDEN', label: '+40 XP · 1 Gold Card' },
];

export const WEEKLY_CHALLENGE_POOL: WeeklyChallengeTemplate[] = [
  // Slot 1: Unlocks 2 Legendary Players
  {
    id: 'weekly-wins-4',
    tier: 'LEGENDS_2',
    title: 'Weekly Title Race',
    description: 'Win 4 Single Player matches this week.',
    metric: 'MATCH_WINS',
    target: 4,
    xpReward: 120,
    rewardLegendCount: 2,
    rewardLabel: '2 Legendary Players',
  },
  {
    id: 'weekly-legal-5',
    tier: 'LEGENDS_2',
    title: 'Tactical Consistency',
    description: 'Complete 5 legal 11-card squads this week.',
    metric: 'LEGAL_SQUADS',
    target: 5,
    xpReward: 120,
    rewardLegendCount: 2,
    rewardLabel: '2 Legendary Players',
  },
  // Slot 2: Unlocks 3 Legendary Players (Total = 5 Legendary Players per week)
  {
    id: 'weekly-ucl-world',
    tier: 'LEGENDS_3',
    title: 'Global & UCL Campaign',
    description: 'Win 2 matches in Champions League or World League.',
    metric: 'LEAGUE_UCL_OR_WORLD_WIN',
    target: 2,
    xpReward: 140,
    rewardLegendCount: 3,
    rewardLabel: '3 Legendary Players',
  },
  {
    id: 'weekly-country-win',
    tier: 'LEGENDS_3',
    title: 'Domestic Scout',
    description: 'Win 2 matches in Country Mode this week.',
    metric: 'MODE_COUNTRY_WIN',
    target: 2,
    xpReward: 140,
    rewardLegendCount: 3,
    rewardLabel: '3 Legendary Players',
  },
  // Slot 3: Unlocks 1 Power Card
  {
    id: 'weekly-powers-4',
    tier: 'POWER_CARD',
    title: 'Power Broker',
    description: 'Trigger Power Card activations 4 times across matches.',
    metric: 'POWER_ACTIVATIONS',
    target: 4,
    xpReward: 150,
    unlockPowerCard: true,
    rewardLabel: 'Unlock 1 Power Card',
  },
  {
    id: 'weekly-eliteman-win',
    tier: 'POWER_CARD',
    title: 'Elite Assembly',
    description: 'Win 2 matches in Eliteman Mode this week.',
    metric: 'MODE_ELITEMAN_WIN',
    target: 2,
    xpReward: 150,
    unlockPowerCard: true,
    rewardLabel: 'Unlock 1 Power Card',
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'ach-first-win',
    title: 'First Victory',
    description: 'Win your first Single Player match.',
    category: 'CAREER',
    metric: 'TOTAL_WINS',
    target: 1,
    xpReward: 60,
    badgeLabel: 'Debut Winner',
  },
  {
    id: 'ach-all-modes',
    title: 'Tactical Polymath',
    description: 'Win at least once in all 4 Game Modes.',
    category: 'STRATEGY',
    metric: 'DISTINCT_MODE_WINS',
    target: 4,
    xpReward: 180,
    badgeLabel: '4-Mode Master',
  },
  {
    id: 'ach-all-leagues',
    title: 'World League Passport',
    description: 'Win a match in every one of the 7 leagues.',
    category: 'CAREER',
    metric: 'DISTINCT_LEAGUE_WINS',
    target: 7,
    xpReward: 260,
    badgeLabel: '7-League Champion',
  },
  {
    id: 'ach-streak-3',
    title: 'Hat-Trick Streak',
    description: 'Achieve a 3-match winning streak.',
    category: 'CAREER',
    metric: 'BEST_WIN_STREAK',
    target: 3,
    xpReward: 150,
    badgeLabel: '3x Streak',
  },
  {
    id: 'ach-streak-5',
    title: 'Invincibles Run',
    description: 'Achieve a 5-match winning streak.',
    category: 'CAREER',
    metric: 'BEST_WIN_STREAK',
    target: 5,
    xpReward: 280,
    badgeLabel: '5x Invincible',
  },
  {
    id: 'ach-collector-10',
    title: 'Squad Scout',
    description: 'Collect 10 unique player cards in your permanent collection.',
    category: 'COLLECTION',
    metric: 'UNIQUE_CARDS_COLLECTED',
    target: 10,
    xpReward: 140,
    badgeLabel: '10 Cards',
  },
  {
    id: 'ach-collector-25',
    title: 'Vault Curator',
    description: 'Collect 25 unique player cards in your permanent collection.',
    category: 'COLLECTION',
    metric: 'UNIQUE_CARDS_COLLECTED',
    target: 25,
    xpReward: 260,
    badgeLabel: '25 Cards',
  },
  {
    id: 'ach-duplicates',
    title: 'Duplicate Trader',
    description: 'Pull 3 duplicate player copies from match victories.',
    category: 'COLLECTION',
    metric: 'DUPLICATES_COLLECTED',
    target: 3,
    xpReward: 120,
    badgeLabel: 'Duplicate Collector',
  },
  {
    id: 'ach-exchanges-2',
    title: 'Special Edition Broker',
    description: 'Complete 2 Card Exchanges in the Exchange Center.',
    category: 'COLLECTION',
    metric: 'EXCHANGES_COMPLETED',
    target: 2,
    xpReward: 180,
    badgeLabel: 'Exchange Pro',
  },
  {
    id: 'ach-underdog',
    title: 'Underdog Victory',
    description: 'Defeat an opponent who holds higher base Squad Points.',
    category: 'STRATEGY',
    metric: 'UNDERDOG_WINS',
    target: 1,
    xpReward: 120,
    badgeLabel: 'Giant Slayer',
  },
  {
    id: 'ach-post-whistle',
    title: 'Late Turnaround',
    description: 'Win a match after an opponent calls Final Whistle or 100P KO.',
    category: 'STRATEGY',
    metric: 'POST_WHISTLE_WINS',
    target: 1,
    xpReward: 140,
    badgeLabel: 'Clutch Counter',
  },
  {
    id: 'ach-club-country',
    title: 'Club & Nation Laureate',
    description: 'Complete 3 Club or Country Collection Challenges.',
    category: 'COLLECTION',
    metric: 'CLUB_OR_COUNTRY_COMPLETED',
    target: 3,
    xpReward: 240,
    badgeLabel: 'Collector Laureate',
  },
];
