import type { CardRarityKey } from '../data/playerMetadata.ts';

export type TriviaDifficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type TriviaBotDifficulty = 'BEGINNER' | 'NORMAL' | 'EXPERT' | 'MIXED';
export type TriviaBotSkill = 'BEGINNER' | 'NORMAL' | 'EXPERT';

export type TriviaTurnPhase =
  | 'QUESTION_SELECTION'
  | 'DIFFICULTY_SELECTION'
  | 'QUESTION_ACTIVE'
  | 'REWARD_SELECTION'
  | 'POST_TRANSFER_ACTIONS';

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

export const VALID_TRIVIA_BOT_DIFFICULTIES: readonly TriviaBotDifficulty[] = [
  'BEGINNER',
  'NORMAL',
  'EXPERT',
  'MIXED',
];

export const TRIVIA_BOT_DIFFICULTY_OPTIONS: ReadonlyArray<{
  id: TriviaBotDifficulty;
  label: string;
}> = [
  { id: 'BEGINNER', label: 'Beginner' },
  { id: 'NORMAL', label: 'Normal' },
  { id: 'EXPERT', label: 'Expert' },
  { id: 'MIXED', label: 'Mixed' },
];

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

export function normalizeTriviaBotDifficulty(raw?: string | null): TriviaBotDifficulty {
  if (raw === 'BEGINNER' || raw === 'NORMAL' || raw === 'EXPERT' || raw === 'MIXED') {
    return raw;
  }
  return 'NORMAL';
}
