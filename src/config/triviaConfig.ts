import type { LeagueName } from '../data/gddData.ts';
import type { CardRarityKey } from '../data/playerMetadata.ts';

export type TriviaDifficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type TriviaBotSkill = 'BEGINNER' | 'NORMAL' | 'EXPERT';

export type TriviaTurnPhase =
  | 'QUESTION_SELECTION'
  | 'DIFFICULTY_SELECTION'
  | 'QUESTION_ACTIVE'
  | 'REWARD_SELECTION';

export type TriviaAnswerKind = 'PLAYER' | 'TEAM';

export const TRIVIA_RULES = {
  minParticipants: 2,
  maxParticipants: 5,
  maxBots: 4,
  turnDurationSec: 30,
  hintsPerMatch: 3,
  winningPointsTarget: 85,
  minHotTeammates: 3,
  winnerFinishBonus: 20,
  opponentFinishPenalty: 20,
  /** Probability of injecting an eligible Hot Player teammate into the 3 reward options when seat has < 3 teammates. */
  hotTeammateRewardProbability: 0.25,
  /** Probability boost when a bot consumes one of its hints on a question. */
  botHintAccuracyBoost: 0.14,
} as const;

export const TRIVIA_REWARD_DISTRIBUTIONS: Record<
  TriviaDifficulty,
  readonly [CardRarityKey, CardRarityKey, CardRarityKey]
> = {
  EASY: ['BRONZE', 'BRONZE', 'SILVER'],
  MEDIUM: ['SILVER', 'SILVER', 'GOLD'],
  HARD: ['GOLD', 'GOLD', 'ELITE'],
};

export const TRIVIA_BOT_ACCURACY: Record<TriviaBotSkill, Record<TriviaDifficulty, number>> = {
  BEGINNER: { EASY: 0.75, MEDIUM: 0.5, HARD: 0.25 },
  NORMAL: { EASY: 0.9, MEDIUM: 0.7, HARD: 0.45 },
  EXPERT: { EASY: 0.98, MEDIUM: 0.9, HARD: 0.75 },
};

export const TRIVIA_BOT_DELAY_RANGE_MS: Record<TriviaBotSkill, readonly [number, number]> = {
  BEGINNER: [6000, 12000],
  NORMAL: [4000, 9000],
  EXPERT: [2000, 7000],
};

export const TRIVIA_BOT_SKILL_LABELS: Record<TriviaBotSkill, string> = {
  BEGINNER: 'Beginner',
  NORMAL: 'Normal',
  EXPERT: 'Expert',
};

/**
 * What each bot knows, by its name in utils/botNames.ts: Expert in its best leagues, Beginner in its weak ones and
 * Normal in the rest. Every league has 5 or 6 of each, so no league is the easy pick.
 */
const TRIVIA_BOT_LEAGUES: Record<string, { best: readonly LeagueName[]; weak: readonly LeagueName[] }> = {
  Popeye: { best: ['Premier League', 'Bundesliga'], weak: ['La Liga', 'Serie A'] },
  Scooby: { best: ['World League', 'La Liga', 'Ligue 1'], weak: ['Champions League', 'Premier League'] },
  Snoopy: { best: ['Serie A', 'Champions League'], weak: ['World League', 'Ligue 1', 'Bundesliga'] },
  Garfield: { best: ['Bundesliga', 'La Liga'], weak: ['Ligue 1', 'Champions League'] },
  Pikachu: { best: ['World League', 'Ligue 1', 'Serie A'], weak: ['Bundesliga', 'Premier League'] },
  Sonic: { best: ['Champions League', 'Premier League'], weak: ['La Liga', 'Serie A'] },
  Daffy: { best: ['Premier League', 'La Liga'], weak: ['World League', 'Serie A', 'Bundesliga'] },
  Bugs: { best: ['Serie A', 'Bundesliga'], weak: ['Champions League', 'Premier League'] },
  Shrek: { best: ['World League', 'Premier League', 'Bundesliga'], weak: ['Ligue 1', 'La Liga'] },
  Homer: { best: ['La Liga', 'Ligue 1'], weak: ['World League', 'Bundesliga', 'Champions League'] },
  Stitch: { best: ['Serie A', 'Champions League'], weak: ['Ligue 1', 'Premier League'] },
  Simba: { best: ['World League', 'Bundesliga', 'La Liga'], weak: ['Serie A', 'Ligue 1'] },
  Goku: { best: ['Ligue 1', 'Serie A'], weak: ['World League', 'La Liga', 'Premier League'] },
  Naruto: { best: ['Champions League', 'Premier League'], weak: ['La Liga', 'Serie A'] },
  Dexter: { best: ['World League', 'Ligue 1', 'La Liga'], weak: ['Champions League', 'Bundesliga'] },
  Goofy: { best: ['Serie A', 'Champions League'], weak: ['World League', 'Ligue 1', 'Bundesliga'] },
};

export function getTriviaBotSkill(botName: string, league: LeagueName): TriviaBotSkill {
  const leagues = TRIVIA_BOT_LEAGUES[botName];
  if (leagues?.best.includes(league)) return 'EXPERT';
  if (leagues?.weak.includes(league)) return 'BEGINNER';
  return 'NORMAL';
}

export const TRIVIA_DIFFICULTY_META: Record<
  TriviaDifficulty,
  { label: string; rewardSummary: string; shortDesc: string }
> = {
  EASY: {
    label: 'Easy',
    rewardSummary: '2 Bronze + 1 Silver',
    shortDesc: 'Accessible modern-era questions for steady upgrades.',
  },
  MEDIUM: {
    label: 'Medium',
    rewardSummary: '2 Silver + 1 Gold',
    shortDesc: 'Balanced football trivia with Gold-tier upside.',
  },
  HARD: {
    label: 'Hard',
    rewardSummary: '2 Gold + 1 Elite',
    shortDesc: 'Tougher challenges with Elite match-winners.',
  },
};
