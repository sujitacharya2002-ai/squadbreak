import { CRICKET_LEAGUE_NAMES, getCricketLeagueId } from '../data/cricketMatch.ts';
import type { CricketLeagueId } from '../data/cricketConfig.ts';
import type { LeagueName } from '../data/gddData.ts';
import type { TriviaDifficulty } from '../config/triviaConfig.ts';
import {
  getCricketTriviaPool,
  isCricketTriviaAnswerCorrect,
  normalizeCricketTriviaText,
} from './cricketTriviaQuestionBank.ts';
import * as football from './triviaQuestionBank.ts';
import type { ServerTriviaQuestion } from './triviaQuestionBank.ts';
import {
  getWorldCupTriviaPool,
  isWorldCupTriviaAnswerCorrect,
  pickWorldCupTriviaQuestion,
} from './worldCupTriviaQuestionBank.ts';
export {
  getNbaTriviaBankStats,
  getNbaTriviaPool,
  getNbaTriviaQuestionById,
  isNbaTriviaAnswerCorrect,
  pickNbaTriviaQuestion,
  type NbaTriviaBankStats,
  type NbaTriviaQuestion,
} from './nbaTriviaQuestionBank.ts';
export {
  getNflTriviaBankStats,
  getNflTriviaPool,
  getNflTriviaQuestionById,
  isNflTriviaAnswerCorrect,
  pickNflTriviaQuestion,
  warmNflTriviaBank,
  type NflTriviaBankStats,
  type NflTriviaQuestion,
} from './nflTriviaQuestionBank.ts';

/**
 * Server-only. Trivia questions for every league: cricket leagues ask from the cricket bank, World Cup from worldCupTriviaQuestionBank, NBA and NFL helpers live in their own banks, the rest from football's.
 */
export type { ServerTriviaQuestion };

const DIFFICULTIES: readonly TriviaDifficulty[] = ['EASY', 'MEDIUM', 'HARD'];

/** "Between A and B, who..." names both answers, so these are only a part of what is asked. */
const TWO_NAMES = /^Between (.+?) and (.+?), /;
const OPEN_QUESTION_CHANCE = 0.75;
/** Questions asked lately in any room are left out, up to this many or half of what there is to pick from. */
const MAX_RECENT = 400;

interface CricketBank {
  pools: Record<TriviaDifficulty, ServerTriviaQuestion[]>;
  /** The same questions, without the ones that name two players. */
  open: Record<TriviaDifficulty, ServerTriviaQuestion[]>;
  byId: Map<string, ServerTriviaQuestion>;
  /** Every accepted spelling of every answer, to tell a typo from another player or team. */
  answersBySpelling: Map<string, Set<string>>;
  recent: string[];
}

const cricketBanks = new Map<CricketLeagueId, CricketBank>();

function getCricketBank(id: CricketLeagueId): CricketBank {
  const cached = cricketBanks.get(id);
  if (cached) return cached;
  const league: LeagueName = CRICKET_LEAGUE_NAMES[id];
  const bank: CricketBank = {
    pools: { EASY: [], MEDIUM: [], HARD: [] },
    open: { EASY: [], MEDIUM: [], HARD: [] },
    byId: new Map(),
    answersBySpelling: new Map(),
    recent: [],
  };
  for (const difficulty of DIFFICULTIES) {
    for (const raw of getCricketTriviaPool(id, difficulty)) {
      const question: ServerTriviaQuestion = { ...raw, league };
      bank.pools[difficulty].push(question);
      if (!TWO_NAMES.test(question.prompt)) bank.open[difficulty].push(question);
      bank.byId.set(question.id, question);
      for (const spelling of [question.correctAnswer, ...question.acceptedAliases]) {
        const key = normalizeCricketTriviaText(spelling);
        const answers = bank.answersBySpelling.get(key) ?? new Set<string>();
        answers.add(question.correctAnswer);
        bank.answersBySpelling.set(key, answers);
      }
    }
  }
  cricketBanks.set(id, bank);
  return bank;
}

export function getTriviaQuestionPool(league: LeagueName, difficulty: TriviaDifficulty): ServerTriviaQuestion[] {
  if (league === 'World Cup') return getWorldCupTriviaPool(difficulty);
  const cricket = getCricketLeagueId(league);
  return cricket ? getCricketBank(cricket).pools[difficulty] : football.getTriviaQuestionPool(league, difficulty);
}

function pickCricketQuestion(
  bank: CricketBank,
  difficulty: TriviaDifficulty,
  matchUsedIds: Set<string>,
  seatUsedIds: Set<string>
): ServerTriviaQuestion | null {
  const usedAnswers = new Set([...matchUsedIds].map((id) => bank.byId.get(id)?.correctAnswer));
  const lastCategory = bank.byId.get([...matchUsedIds].pop() ?? '')?.category;

  const pickFrom = (source: ServerTriviaQuestion[]): ServerTriviaQuestion | null => {
    const recentLimit = Math.min(MAX_RECENT, Math.floor(source.length / 2));
    const recent = new Set(bank.recent.slice(-recentLimit));
    let left = source.filter((q) => !matchUsedIds.has(q.id) && !seatUsedIds.has(q.id));
    // Each rule is dropped when it would leave nothing to ask
    for (const keep of [
      (q: ServerTriviaQuestion) => !recent.has(q.id),
      (q: ServerTriviaQuestion) => !usedAnswers.has(q.correctAnswer),
      (q: ServerTriviaQuestion) => q.category !== lastCategory,
    ]) {
      const next = left.filter(keep);
      if (next.length > 0) left = next;
    }
    return left[Math.floor(Math.random() * left.length)] ?? null;
  };

  const question =
    (Math.random() < OPEN_QUESTION_CHANCE ? pickFrom(bank.open[difficulty]) : null) ?? pickFrom(bank.pools[difficulty]);
  if (question) {
    bank.recent.push(question.id);
    if (bank.recent.length > MAX_RECENT) bank.recent.shift();
  }
  return question;
}

export function pickTriviaQuestion(
  league: LeagueName,
  difficulty: TriviaDifficulty,
  matchUsedIds: Set<string>,
  seatUsedIds: Set<string>
): ServerTriviaQuestion | null {
  if (league === 'World Cup') return pickWorldCupTriviaQuestion(difficulty, matchUsedIds, seatUsedIds);
  const cricket = getCricketLeagueId(league);
  return cricket
    ? pickCricketQuestion(getCricketBank(cricket), difficulty, matchUsedIds, seatUsedIds)
    : football.pickTriviaQuestion(league, difficulty, matchUsedIds, seatUsedIds);
}

/** Checks a typed answer. Spelling mistakes are fine, as long as they don't spell another player or team. */
export function isTriviaAnswerCorrect(submittedRaw: string, question: ServerTriviaQuestion): boolean {
  if (question.league === 'World Cup') return isWorldCupTriviaAnswerCorrect(submittedRaw, question);
  const cricket = getCricketLeagueId(question.league);
  if (!cricket) return football.isTriviaAnswerCorrect(submittedRaw, question);

  if (isCricketTriviaAnswerCorrect(submittedRaw, { ...question, league: cricket })) return true;
  const named = getCricketBank(cricket).answersBySpelling.get(normalizeCricketTriviaText(submittedRaw));
  if (named && !named.has(question.correctAnswer)) return false;
  if (!football.isTriviaAnswerCorrect(submittedRaw, question)) return false;

  const pair = TWO_NAMES.exec(question.prompt);
  const other = pair?.slice(1).find((name) => name !== question.correctAnswer);
  return !other || !football.isTriviaAnswerCorrect(submittedRaw, { ...question, correctAnswer: other, acceptedAliases: [] });
}
