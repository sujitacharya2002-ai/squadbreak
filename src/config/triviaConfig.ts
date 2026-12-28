import type { LeagueName } from '../data/gddData.ts';
import type { CardRarityKey } from '../data/playerMetadata.ts';

export type TriviaDifficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type TriviaBotSkill = 'BEGINNER' | 'NORMAL' | 'EXPERT';

export type TriviaTurnPhase =
  /** Squads are being revealed, then everyone gets the same countdown to the first turn. */
  | 'KICKOFF'
  | 'QUESTION_SELECTION'
  | 'DIFFICULTY_SELECTION'
  | 'QUESTION_ACTIVE'
  /** A manager missed: rivals may intercept the question before play moves on. */
  | 'INTERCEPT_WINDOW'
  /** Nobody got it: everyone sees the right answer for a moment before the next turn. */
  | 'ANSWER_REVEAL'
  | 'REWARD_SELECTION';

export type TriviaAnswerKind = 'PLAYER' | 'TEAM';

export const TRIVIA_RULES = {
  minParticipants: 2,
  maxParticipants: 5,
  maxBots: 4,
  turnDurationSec: 30,
  kickoffCountdownSec: 10,
  /** The countdown starts without a manager who still hasn't revealed their squad by now. */
  kickoffWaitMaxSec: 60,
  hintsPerMatch: 3,
  /** Turned on before answering, a Double Chance allows one wrong answer on that question. */
  doubleChancesPerMatch: 1,
  /** The clock never drops below this for the second try. */
  secondTryMinSec: 10,
  /** Interceptions let a manager answer the question a rival just missed. */
  interceptionsPerMatch: 1,
  interceptWindowSec: 8,
  interceptAnswerSec: 15,
  /** How long the right answer to a missed question is shown. */
  answerRevealSec: 5,
  winningPointsTarget: 85,
  minHotTeammates: 3,
  winnerFinishBonus: 20,
  opponentFinishPenalty: 20,
  /** Probability of injecting an eligible Hot Player teammate into the 3 reward options when seat has < 3 teammates. */
  hotTeammateRewardProbability: 0.25,
  /** How often a bot that still needs hot teammates takes a Hot Rush on a Hard question. */
  botHotRushChance: 0.5,
  /** How often a bot turns on its Double Chance on a Medium or Hard question. */
  botDoubleChanceChance: 0.3,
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

/** How often a bot intercepts a question a rival missed. It has one per match, so it waits for one it likes. */
export const TRIVIA_BOT_INTERCEPT_CHANCE: Record<TriviaBotSkill, number> = {
  BEGINNER: 0.12,
  NORMAL: 0.2,
  EXPERT: 0.3,
};

export const TRIVIA_BOT_DELAY_RANGE_MS: Record<TriviaBotSkill, readonly [number, number]> = {
  BEGINNER: [6000, 12000],
  NORMAL: [4000, 9000],
  EXPERT: [2000, 7000],
};

/**
 * What each bot knows, by its name in utils/botNames.ts: Expert in its best leagues, Beginner in its weak ones and
 * Normal in the rest. Every league has 5 or 6 of each, so no league is the easy pick.
 */
const TRIVIA_BOT_LEAGUES: Record<string, { best: readonly LeagueName[]; weak: readonly LeagueName[] }> = {
  Popeye: { best: ['Premier League', 'Bundesliga'], weak: ['La Liga', 'Serie A'] },
  Scooby: { best: ['World Cup', 'La Liga', 'Ligue 1'], weak: ['Champions League', 'Premier League'] },
  Snoopy: { best: ['Serie A', 'Champions League'], weak: ['World Cup', 'Ligue 1', 'Bundesliga'] },
  Garfield: { best: ['Bundesliga', 'La Liga'], weak: ['Ligue 1', 'Champions League'] },
  Pikachu: { best: ['World Cup', 'Ligue 1', 'Serie A'], weak: ['Bundesliga', 'Premier League'] },
  Sonic: { best: ['Champions League', 'Premier League'], weak: ['La Liga', 'Serie A'] },
  Daffy: { best: ['Premier League', 'La Liga'], weak: ['World Cup', 'Serie A', 'Bundesliga'] },
  Bugs: { best: ['Serie A', 'Bundesliga'], weak: ['Champions League', 'Premier League'] },
  Shrek: { best: ['World Cup', 'Premier League', 'Bundesliga'], weak: ['Ligue 1', 'La Liga'] },
  Homer: { best: ['La Liga', 'Ligue 1'], weak: ['World Cup', 'Bundesliga', 'Champions League'] },
  Stitch: { best: ['Serie A', 'Champions League'], weak: ['Ligue 1', 'Premier League'] },
  Simba: { best: ['World Cup', 'Bundesliga', 'La Liga'], weak: ['Serie A', 'Ligue 1'] },
  Goku: { best: ['Ligue 1', 'Serie A'], weak: ['World Cup', 'La Liga', 'Premier League'] },
  Naruto: { best: ['Champions League', 'Premier League'], weak: ['La Liga', 'Serie A'] },
  Dexter: { best: ['World Cup', 'Ligue 1', 'La Liga'], weak: ['Champions League', 'Bundesliga'] },
  Goofy: { best: ['Serie A', 'Champions League'], weak: ['World Cup', 'Ligue 1', 'Bundesliga'] },
};

export function getTriviaBotSkill(botName: string, league: LeagueName | 'NBA' | 'NFL'): TriviaBotSkill {
  // The list only covers soccer, so every bot is Normal in the NBA and NFL
  if (league === 'NBA' || league === 'NFL') return 'NORMAL';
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
