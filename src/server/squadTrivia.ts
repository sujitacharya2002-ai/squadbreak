import {
  getTriviaBotSkill,
  TRIVIA_BOT_INTERCEPT_CHANCE,
  TRIVIA_REWARD_DISTRIBUTIONS,
  TRIVIA_RULES,
  type TriviaDifficulty,
} from '../config/triviaConfig.ts';
import { SQUAD_CLOCKS_ON } from '../config/squadConfig.ts';
import { isHotTeammate } from '../engine/squadEngine.ts';
import type { ClientWsMessage, TriviaMatchSnapshotState, TriviaPublicOutcome, TriviaSeatStats } from '../types/multiplayer.ts';
import type { SquadPlayer, SquadRarity } from '../types/squad.ts';
import { isNbaTriviaAnswerCorrect, pickNbaTriviaQuestion, type NbaTriviaQuestion } from './nbaTriviaQuestionBank.ts';
import { isNflTriviaAnswerCorrect, pickNflTriviaQuestion, type NflTriviaQuestion } from './nflTriviaQuestionBank.ts';
import {
  createSquadMatch,
  endSquadMatch,
  findBestSigning,
  getHotRushPool,
  getSquadScore,
  handleSquadAction,
  log,
  nameOf,
  rulesOf,
  shuffle,
  useReadyPowers,
  type InternalSquadMatch,
  type SquadSeatMeta,
} from './squadMatchManager.ts';
import { chooseTriviaBotDifficulty, computeTriviaBotResponseDelayMs, rollTriviaBotAnswerCorrect } from './triviaHelpers.ts';

/**
 * Server-only. Trivia for NBA and NFL squads: the same questions, lifelines and turns as in soccer and cricket,
 * with NBA or NFL players as the prize. Without clocks, a question waits for its answer and a missed one waits for
 * every rival to intercept or pass. Only the time to read an answer still runs.
 */

type SquadTriviaQuestion = NbaTriviaQuestion | NflTriviaQuestion;
const isQuestionCorrect = (answer: string, question: SquadTriviaQuestion) =>
  question.league === 'NFL'
    ? isNflTriviaAnswerCorrect(answer, question)
    : isNbaTriviaAnswerCorrect(answer, question);
const pickQuestionFor = (kind: InternalSquadMatch['kind'], difficulty: TriviaDifficulty, usedIds: Set<string>) =>
  kind === 'nfl11'
    ? pickNflTriviaQuestion(difficulty, usedIds)
    : pickNbaTriviaQuestion(difficulty, usedIds);

const DIFFICULTIES: readonly TriviaDifficulty[] = ['EASY', 'MEDIUM', 'HARD'];
/** Rounds without anyone signing a player before the match ends: the players left help nobody. */
const IDLE_ROUNDS = 10;
/** What a bot sends to miss on purpose. Never the text of an answer. */
const BOT_MISS = '__BOT_INCORRECT__';

interface ActiveQuestion {
  question: SquadTriviaQuestion;
  hintUsed: boolean;
  doubleChanceOn: boolean;
  onSecondTry: boolean;
  hotRushOn: boolean;
  submittedAnswer: string | null;
  isCorrect: boolean | null;
  interceptedFrom: string | null;
}

export interface InternalSquadTrivia {
  turnOrder: number[];
  turnOrderCursor: number;
  turnPhase: TriviaMatchSnapshotState['turnPhase'];
  /** Managers whose arena hasn't opened yet. */
  kickoffWaiting: number[];
  /** Rivals who can still intercept the missed question. */
  interceptWaiting: number[];
  phaseStartedAt: number;
  /** 0 while the clock is stopped. */
  expiresAt: number;
  durationSec: number;
  active: ActiveQuestion | null;
  rewards: SquadPlayer[] | null;
  shownAnswer: { text: string; until: number } | null;
  usedQuestionIds: string[];
  /** Turns in a row in which nobody signed a player */
  idleTurns: number;
  seatStats: Record<number, TriviaSeatStats>;
  lastOutcome: TriviaPublicOutcome | null;
}

export type SquadTriviaMatch = InternalSquadMatch & { trivia: InternalSquadTrivia };

export const isSquadTrivia = (match: InternalSquadMatch): match is SquadTriviaMatch => match.mode === 'TRIVIA';

type TriviaMsg = Extract<ClientWsMessage, { type: `TRIVIA_${string}` }>;
const isTriviaMsg = (msg: ClientWsMessage): msg is TriviaMsg => msg.type.startsWith('TRIVIA_');

export function createSquadTriviaMatch(
  seats: readonly SquadSeatMeta[],
  kind: 'nba10' | 'nfl11' = 'nba10'
): SquadTriviaMatch {
  const match = createSquadMatch({ kind, mode: 'TRIVIA', seats });
  const turnOrder = shuffle(seats.map((s) => s.seatIndex));
  match.activeSeatIndex = turnOrder[0];
  const seatStats: Record<number, TriviaSeatStats> = {};
  for (const { seatIndex } of seats) {
    seatStats[seatIndex] = {
      seatIndex,
      questionsAttempted: 0,
      correctAnswers: 0,
      incorrectAnswers: 0,
      easyCorrect: 0,
      mediumCorrect: 0,
      hardCorrect: 0,
      hintsUsed: 0,
      hintsRemaining: TRIVIA_RULES.hintsPerMatch,
      doubleChancesRemaining: TRIVIA_RULES.doubleChancesPerMatch,
      interceptionsRemaining: TRIVIA_RULES.interceptionsPerMatch,
      transfersCompleted: 0,
      powerCardsActivated: 0,
    };
  }
  const trivia: InternalSquadTrivia = {
    turnOrder,
    turnOrderCursor: 0,
    turnPhase: 'KICKOFF',
    kickoffWaiting: seats.filter((s) => !s.isBot).map((s) => s.seatIndex),
    interceptWaiting: [],
    phaseStartedAt: 0,
    expiresAt: 0,
    durationSec: 0,
    active: null,
    rewards: null,
    shownAnswer: null,
    usedQuestionIds: [],
    idleTurns: 0,
    seatStats,
    lastOutcome: null,
  };
  startTurnClock(trivia, TRIVIA_RULES.kickoffWaitMaxSec);
  return Object.assign(match, { trivia });
}

/** The clock of a manager who has to act: it only runs while NBA matches are played with clocks. */
function startTurnClock(trv: InternalSquadTrivia, seconds: number) {
  if (SQUAD_CLOCKS_ON) startClock(trv, seconds);
  else stopClock(trv);
}

function startClock(trv: InternalSquadTrivia, seconds: number) {
  trv.phaseStartedAt = Date.now();
  trv.durationSec = seconds;
  trv.expiresAt = trv.phaseStartedAt + seconds * 1000;
}

function stopClock(trv: InternalSquadTrivia) {
  trv.phaseStartedAt = Date.now();
  trv.expiresAt = 0;
}

function startFirstTurn(trv: InternalSquadTrivia) {
  trv.turnPhase = 'QUESTION_SELECTION';
  stopClock(trv);
}

/** Everyone has seen their squad: a countdown with clocks, or the first turn right away without them. */
function startKickoff(trv: InternalSquadTrivia) {
  if (SQUAD_CLOCKS_ON) startClock(trv, TRIVIA_RULES.kickoffCountdownSec);
  else startFirstTurn(trv);
}

/** When the running clock ends, or null while it is stopped. */
export function getSquadTriviaExpiresAt(match: SquadTriviaMatch): number | null {
  return match.trivia.expiresAt || null;
}

function announce(
  match: SquadTriviaMatch,
  outcome: Omit<TriviaPublicOutcome, 'id' | 'timestamp'>
) {
  const timestamp = Date.now();
  const prefix = match.kind === 'nfl11' ? 'nfl' : 'nba';
  match.trivia.lastOutcome = { ...outcome, id: `${prefix}-trv-${match.turnNumber}-${outcome.kind}-${timestamp}`, timestamp };
  log(match, outcome.message);
}

/** A level is open while the deck still holds the three players it promises. Anyone fits one of the utility places. */
function getAvailability(match: InternalSquadMatch): TriviaMatchSnapshotState['difficultyAvailability'] {
  const left: Partial<Record<SquadRarity, number>> = {};
  for (const { rarity } of match.deck) left[rarity] = (left[rarity] ?? 0) + 1;
  const check = (difficulty: TriviaDifficulty) => {
    const needed = TRIVIA_REWARD_DISTRIBUTIONS[difficulty];
    const available = needed.every((rarity) => (left[rarity] ?? 0) >= needed.filter((r) => r === rarity).length);
    return available ? { available } : { available, reason: 'No players of this rank are left' };
  };
  return { EASY: check('EASY'), MEDIUM: check('MEDIUM'), HARD: check('HARD') };
}

/** Takes the offered players out of the deck: three of the level's ranks, or one hot teammate in a Hot Rush. */
function drawRewards(match: InternalSquadMatch, seatIndex: number, active: ActiveQuestion): SquadPlayer[] | null {
  let options: SquadPlayer[] = active.hotRushOn ? shuffle(getHotRushPool(match)).slice(0, 1) : [];
  if (options.length === 0) {
    const ranks = shuffle(TRIVIA_REWARD_DISTRIBUTIONS[active.question.difficulty]);
    const deck = shuffle(match.deck);
    const wantsTeammate =
      !getSquadScore(match, seatIndex).hotRequirementMet &&
      Math.random() < TRIVIA_RULES.hotTeammateRewardProbability;
    const teammate = wantsTeammate
      ? deck.find((p) => isHotTeammate(p, match.hotPlayer) && (ranks as readonly string[]).includes(p.rarity))
      : undefined;
    if (teammate) options.push(teammate);
    for (const rank of TRIVIA_REWARD_DISTRIBUTIONS[active.question.difficulty]) {
      const needed = ranks.filter((r) => r === rank).length;
      if (options.filter((p) => p.rarity === rank).length >= needed) continue;
      const pick = deck.find((p) => p.rarity === rank && !options.includes(p));
      if (!pick) return null;
      options.push(pick);
    }
    options = shuffle(options);
  }
  match.deck = match.deck.filter((p) => !options.includes(p));
  return options;
}

function returnRewards(match: SquadTriviaMatch, except?: SquadPlayer) {
  match.deck.push(...(match.trivia.rewards ?? []).filter((p) => p !== except));
  match.trivia.rewards = null;
}

function advanceTurn(match: SquadTriviaMatch, seats: readonly SquadSeatMeta[]) {
  const trv = match.trivia;
  returnRewards(match);
  trv.active = null;
  trv.interceptWaiting = [];
  trv.turnOrderCursor = (trv.turnOrderCursor + 1) % trv.turnOrder.length;
  match.activeSeatIndex = trv.turnOrder[trv.turnOrderCursor];
  match.turnNumber += 1;
  trv.turnPhase = 'QUESTION_SELECTION';
  stopClock(trv);
  const levels = getAvailability(match);
  if (!DIFFICULTIES.some((d) => levels[d].available)) {
    endSquadMatch(match, seats, null, 'No players are left to win. The best squad wins.');
    return;
  }
  trv.idleTurns += 1;
  if (trv.idleTurns >= seats.length * IDLE_ROUNDS) {
    endSquadMatch(match, seats, null, 'Nobody is signing players. The best squad wins.');
  }
}

function startQuestion(trv: InternalSquadTrivia, question: SquadTriviaQuestion, interceptedFrom: string | null) {
  trv.active = {
    question,
    hintUsed: false,
    doubleChanceOn: false,
    onSecondTry: false,
    hotRushOn: false,
    submittedAnswer: null,
    isCorrect: null,
    interceptedFrom,
  };
  trv.turnPhase = 'QUESTION_ACTIVE';
  startTurnClock(trv, interceptedFrom === null ? TRIVIA_RULES.turnDurationSec : TRIVIA_RULES.interceptAnswerSec);
}

/** Nobody can answer the missed question any more: everyone sees its answer, then play moves on. */
function revealAnswer(trv: InternalSquadTrivia, active: ActiveQuestion) {
  trv.interceptWaiting = [];
  trv.turnPhase = 'ANSWER_REVEAL';
  startClock(trv, TRIVIA_RULES.answerRevealSec);
  trv.shownAnswer = { text: active.question.correctAnswer, until: trv.expiresAt };
}

function missQuestion(
  match: SquadTriviaMatch,
  seats: readonly SquadSeatMeta[],
  active: ActiveQuestion,
  submittedAnswer: string | null
) {
  const trv = match.trivia;
  const seatIndex = match.activeSeatIndex;
  const actorName = nameOf(seats, seatIndex);
  const { difficulty, category } = active.question;
  active.submittedAnswer = submittedAnswer;
  active.isCorrect = false;
  trv.seatStats[seatIndex].questionsAttempted += 1;
  trv.seatStats[seatIndex].incorrectAnswers += 1;
  announce(match, {
    seatIndex,
    actorName,
    kind: submittedAnswer === null ? 'TIMEOUT' : 'INCORRECT',
    difficulty,
    category,
    message:
      submittedAnswer === null
        ? `${actorName} ran out of time to answer!`
        : `${actorName} missed a ${difficulty} question (${category}).`,
  });

  // A question is only intercepted once, and only while it still has players to win
  const canBeWon = active.interceptedFrom === null && getAvailability(match)[difficulty].available;
  trv.interceptWaiting = canBeWon
    ? seats
        .map((s) => s.seatIndex)
        .filter((s) => s !== seatIndex && (trv.seatStats[s]?.interceptionsRemaining ?? 0) > 0)
    : [];
  if (trv.interceptWaiting.length === 0) {
    revealAnswer(trv, active);
    return;
  }
  trv.turnPhase = 'INTERCEPT_WINDOW';
  startTurnClock(trv, TRIVIA_RULES.interceptWindowSec);
}

function handleIntercept(
  match: SquadTriviaMatch,
  seats: readonly SquadSeatMeta[],
  seatIndex: number,
  take: boolean
): string | null {
  const trv = match.trivia;
  const missed = trv.active;
  if (trv.turnPhase !== 'INTERCEPT_WINDOW' || !missed || !trv.interceptWaiting.includes(seatIndex)) {
    return take ? 'Too late to intercept this question.' : null;
  }
  if (!take) {
    trv.interceptWaiting = trv.interceptWaiting.filter((s) => s !== seatIndex);
    if (trv.interceptWaiting.length === 0) revealAnswer(trv, missed);
    return null;
  }
  const actorName = nameOf(seats, seatIndex);
  const missedName = nameOf(seats, match.activeSeatIndex);
  const stats = trv.seatStats[seatIndex];
  stats.interceptionsRemaining = (stats.interceptionsRemaining ?? 0) - 1;
  trv.interceptWaiting = [];
  // The turn order stays where it is, so play carries on after the manager who missed
  match.activeSeatIndex = seatIndex;
  startQuestion(trv, missed.question, missedName);
  announce(match, {
    seatIndex,
    actorName,
    kind: 'INTERCEPT',
    difficulty: missed.question.difficulty,
    category: missed.question.category,
    message: `${actorName} intercepted ${missedName}'s question!`,
  });
  return null;
}

function submitAnswer(
  match: SquadTriviaMatch,
  seats: readonly SquadSeatMeta[],
  active: ActiveQuestion,
  answer: string,
  isBot: boolean
): string | null {
  const trv = match.trivia;
  const seatIndex = match.activeSeatIndex;
  const text = answer.trim().slice(0, 120);
  if (!text) return 'Type an answer before submitting.';
  const missedOnPurpose = isBot && text === BOT_MISS;
  if (missedOnPurpose || !isQuestionCorrect(text, active.question)) {
    if (active.doubleChanceOn && !active.onSecondTry) {
      active.onSecondTry = true;
      if (trv.expiresAt && trv.expiresAt - Date.now() < TRIVIA_RULES.secondTryMinSec * 1000) startClock(trv, TRIVIA_RULES.secondTryMinSec);
      return null;
    }
    missQuestion(match, seats, active, missedOnPurpose ? '(Missed)' : text);
    return null;
  }

  const { difficulty, category, correctAnswer } = active.question;
  const stats = trv.seatStats[seatIndex];
  active.submittedAnswer = text;
  active.isCorrect = true;
  stats.questionsAttempted += 1;
  stats.correctAnswers += 1;
  if (difficulty === 'EASY') stats.easyCorrect += 1;
  else if (difficulty === 'MEDIUM') stats.mediumCorrect += 1;
  else stats.hardCorrect += 1;
  if (active.interceptedFrom !== null) {
    trv.shownAnswer = { text: correctAnswer, until: Date.now() + TRIVIA_RULES.answerRevealSec * 1000 };
  }
  const actorName = nameOf(seats, seatIndex);
  announce(match, {
    seatIndex,
    actorName,
    kind: 'CORRECT',
    difficulty,
    category,
    message: `${actorName} answered a ${difficulty} question correctly!`,
  });
  trv.rewards = drawRewards(match, seatIndex, active);
  if (!trv.rewards) {
    advanceTurn(match, seats);
    return null;
  }
  trv.turnPhase = 'REWARD_SELECTION';
  stopClock(trv);
  return null;
}

/** The first manager with the points and the teammates wins on the spot. */
function endIfWon(match: SquadTriviaMatch, seats: readonly SquadSeatMeta[], seatIndex: number): boolean {
  const score = getSquadScore(match, seatIndex);
  if (!score.canFinishMatch) return false;
  endSquadMatch(match, seats, seatIndex, `${nameOf(seats, seatIndex)} won the match!`);
  return true;
}

function signReward(
  match: SquadTriviaMatch,
  seats: readonly SquadSeatMeta[],
  playerId: string,
  slotKey: string
): string | null {
  const trv = match.trivia;
  const seatIndex = match.activeSeatIndex;
  const seat = match.seatStates[seatIndex];
  const chosen = trv.rewards?.find((p) => p.player_id === playerId);
  if (!chosen) return 'Selected reward player is invalid.';
  const placed = rulesOf(match).place(seat.slots, chosen, slotKey);
  if (!placed.ok) return placed.reason;

  seat.slots = placed.nextSlots;
  returnRewards(match, chosen);
  const { displaced } = placed;
  if (displaced && !displaced.is_legend) match.deck.push(displaced);
  trv.idleTurns = 0;
  trv.seatStats[seatIndex].transfersCompleted += 1;
  const actorName = nameOf(seats, seatIndex);
  announce(match, {
    seatIndex,
    actorName,
    kind: 'TRANSFER',
    incomingName: chosen.player_name,
    outgoingName: displaced?.player_name ?? null,
    message: `${actorName} signed ${chosen.player_name}${displaced ? ` for ${displaced.player_name}` : ''}!`,
  });
  if (!endIfWon(match, seats, seatIndex)) advanceTurn(match, seats);
  return null;
}

/** Who the match is waiting for. */
export function getTriviaWaitingSeats(match: SquadTriviaMatch): number[] {
  const trv = match.trivia;
  if (trv.turnPhase === 'KICKOFF') return trv.kickoffWaiting;
  if (trv.turnPhase === 'INTERCEPT_WINDOW') return trv.interceptWaiting;
  return trv.turnPhase === 'ANSWER_REVEAL' ? [] : [match.activeSeatIndex];
}

/** Moves the match on without a manager who has left it. */
export function skipTriviaManager(match: SquadTriviaMatch, seats: readonly SquadSeatMeta[], seatIndex: number) {
  const trv = match.trivia;
  if (match.status !== 'PLAYING' || !getTriviaWaitingSeats(match).includes(seatIndex)) return;
  if (trv.turnPhase === 'KICKOFF') handleSquadTriviaAction(match, seats, seatIndex, { type: 'TRIVIA_READY' });
  else if (trv.turnPhase === 'INTERCEPT_WINDOW') handleIntercept(match, seats, seatIndex, false);
  else if (trv.turnPhase === 'QUESTION_ACTIVE' && trv.active) missQuestion(match, seats, trv.active, null);
  else advanceTurn(match, seats);
}

/** Moves the match on when the running clock ends. */
export function handleSquadTriviaTimeout(match: SquadTriviaMatch, seats: readonly SquadSeatMeta[]) {
  const trv = match.trivia;
  if (match.status !== 'PLAYING' || !trv.expiresAt) return;
  if (trv.turnPhase === 'KICKOFF') {
    if (trv.kickoffWaiting.length > 0) {
      trv.kickoffWaiting = [];
      startKickoff(trv);
    } else {
      startFirstTurn(trv);
    }
  } else if (trv.turnPhase === 'INTERCEPT_WINDOW' && trv.active) {
    revealAnswer(trv, trv.active);
  } else if (trv.turnPhase === 'QUESTION_ACTIVE' && trv.active) {
    missQuestion(match, seats, trv.active, null);
  } else {
    advanceTurn(match, seats);
  }
}

export function handleSquadTriviaAction(
  match: SquadTriviaMatch,
  seats: readonly SquadSeatMeta[],
  seatIndex: number,
  msg: ClientWsMessage
): string | null {
  const trv = match.trivia;
  if (match.status !== 'PLAYING') return 'Match has already ended.';
  const seat = match.seatStates[seatIndex];
  if (!seat) return 'Invalid seat.';
  const choosing = trv.turnPhase === 'QUESTION_SELECTION' || trv.turnPhase === 'DIFFICULTY_SELECTION';

  if (!isTriviaMsg(msg)) {
    // Players can change places at any time. Power cards wait for the start of the manager's own turn
    const isPower = msg.type === 'SQUAD_USE_POWER' || msg.type === 'SQUAD_TRADE_LEGEND';
    if (!isPower) return handleSquadAction(match, seats, seatIndex, msg);
    if (match.activeSeatIndex !== seatIndex || !choosing) return 'Use power cards on your turn, before you pick a question.';
    const used = seat.activatedPowerIds.length;
    const err = handleSquadAction(match, seats, seatIndex, msg);
    if (err) return err;
    trv.seatStats[seatIndex].powerCardsActivated += seat.activatedPowerIds.length - used;
    endIfWon(match, seats, seatIndex);
    return null;
  }

  if (msg.type === 'TRIVIA_READY') {
    if (trv.turnPhase !== 'KICKOFF' || !trv.kickoffWaiting.includes(seatIndex)) return null;
    trv.kickoffWaiting = trv.kickoffWaiting.filter((s) => s !== seatIndex);
    if (trv.kickoffWaiting.length === 0) startKickoff(trv);
    return null;
  }
  const isIntercept = msg.type === 'TRIVIA_INTERCEPT' || msg.type === 'TRIVIA_PASS_INTERCEPT';
  if (!isIntercept && match.activeSeatIndex !== seatIndex) return 'Wait for your turn.';
  if (trv.expiresAt && Date.now() >= trv.expiresAt) {
    // Not an error: the match moved on, so everyone must be told and the next clock started
    handleSquadTriviaTimeout(match, seats);
    return null;
  }
  if (isIntercept) return handleIntercept(match, seats, seatIndex, msg.type === 'TRIVIA_INTERCEPT');

  if (msg.type === 'TRIVIA_CHOOSE_NEW_QUESTION') {
    if (trv.turnPhase !== 'QUESTION_SELECTION') return 'You already chose a question path this turn.';
    trv.turnPhase = 'DIFFICULTY_SELECTION';
    return null;
  }
  if (msg.type === 'TRIVIA_SELECT_DIFFICULTY') {
    if (!choosing) return 'Difficulty can only be selected before a question starts.';
    if (!DIFFICULTIES.includes(msg.difficulty)) return 'Invalid trivia difficulty.';
    const level = getAvailability(match)[msg.difficulty];
    if (!level.available) return level.reason ?? 'This level is unavailable right now.';
    // A long match can use up a level: its questions then come round again, so that play never stops
    const question =
      pickQuestionFor(match.kind, msg.difficulty, new Set(trv.usedQuestionIds)) ??
      pickQuestionFor(match.kind, msg.difficulty, new Set(trv.usedQuestionIds.slice(-1)));
    if (!question) return 'No questions are left at this level.';
    trv.usedQuestionIds.push(question.id);
    startQuestion(trv, question, null);
    log(match, `${nameOf(seats, seatIndex)} selected a ${msg.difficulty} question (${question.category}).`);
    return null;
  }

  if (msg.type === 'TRIVIA_SELECT_REWARD_AND_REPLACE' || msg.type === 'TRIVIA_SKIP_REWARD') {
    if (trv.turnPhase !== 'REWARD_SELECTION') return 'No reward players available to select.';
    if (msg.type === 'TRIVIA_SELECT_REWARD_AND_REPLACE') return signReward(match, seats, msg.athleteId, msg.slotKey);
    const actorName = nameOf(seats, seatIndex);
    announce(match, { seatIndex, actorName, kind: 'SKIP', message: `${actorName} kept their squad.` });
    advanceTurn(match, seats);
    return null;
  }

  const active = trv.active;
  if (trv.turnPhase !== 'QUESTION_ACTIVE' || !active) return 'No active question to answer.';
  const stats = trv.seatStats[seatIndex];
  if (msg.type === 'TRIVIA_USE_HINT') {
    if (active.hintUsed) return 'You already used a hint on this question.';
    if (stats.hintsRemaining <= 0) return 'No hints remaining in this match.';
    stats.hintsRemaining -= 1;
    stats.hintsUsed += 1;
    active.hintUsed = true;
    return null;
  }
  if (msg.type === 'TRIVIA_USE_DOUBLE_CHANCE') {
    if (active.doubleChanceOn) return 'Double Chance is already on.';
    if (!stats.doubleChancesRemaining) return 'No Double Chance left in this match.';
    stats.doubleChancesRemaining -= 1;
    active.doubleChanceOn = true;
    return null;
  }
  if (msg.type === 'TRIVIA_SET_HOT_RUSH') {
    const on = msg.on === true;
    if (on && active.question.difficulty !== 'HARD') return 'Hot Rush is only for Hard questions.';
    if (on && getHotRushPool(match).length === 0) return 'No hot teammates left to win.';
    active.hotRushOn = on;
    return null;
  }
  if (msg.type === 'TRIVIA_SUBMIT_ANSWER') {
    const isBot = seats.some((s) => s.seatIndex === seatIndex && s.isBot);
    return submitAnswer(match, seats, active, typeof msg.answer === 'string' ? msg.answer : '', isBot);
  }
  return 'Unsupported Trivia action.';
}

const botSkill = (seats: readonly SquadSeatMeta[], seatIndex: number, kind: InternalSquadMatch['kind']) =>
  getTriviaBotSkill(nameOf(seats, seatIndex), kind === 'nfl11' ? 'NFL' : 'NBA');

/** Which bot acts next and after how long, or null while the match waits for a person or a clock. */
export function getSquadTriviaBotTurn(
  match: SquadTriviaMatch,
  seats: readonly SquadSeatMeta[]
): { seatIndex: number; delayMs: number } | null {
  const trv = match.trivia;
  if (trv.turnPhase === 'KICKOFF' || trv.turnPhase === 'ANSWER_REVEAL') return null;

  if (trv.turnPhase === 'INTERCEPT_WINDOW') {
    // Bots decide one at a time, after any person has had a fair look at it
    const waiting = seats.filter((s) => trv.interceptWaiting.includes(s.seatIndex));
    const bots = waiting.filter((s) => s.isBot);
    if (bots.length === 0) return null;
    const lookMs = waiting.length > bots.length ? 4500 : 1200;
    return {
      seatIndex: bots[Math.floor(Math.random() * bots.length)].seatIndex,
      delayMs: Math.max(500 + Math.random() * 400, lookMs - (Date.now() - trv.phaseStartedAt)),
    };
  }

  const seatIndex = match.activeSeatIndex;
  if (!seats.some((s) => s.seatIndex === seatIndex && s.isBot)) return null;
  if (trv.turnPhase !== 'QUESTION_ACTIVE' || !trv.active) return { seatIndex, delayMs: 800 + Math.random() * 600 };
  const leftMs = trv.expiresAt ? Math.max(400, trv.expiresAt - Date.now()) : TRIVIA_RULES.turnDurationSec * 1000;
  return {
    seatIndex,
    delayMs: trv.active.hintUsed
      ? Math.min(Math.max(800, leftMs - 2500), 1400 + Math.random() * 800)
      : computeTriviaBotResponseDelayMs(botSkill(seats, seatIndex, match.kind), trv.active.question.difficulty, leftMs),
  };
}

export function executeSquadTriviaBotStep(match: SquadTriviaMatch, seats: readonly SquadSeatMeta[], seatIndex: number) {
  const trv = match.trivia;
  const seat = match.seatStates[seatIndex];
  if (match.status !== 'PLAYING' || !seat) return;
  const act = (msg: ClientWsMessage) => handleSquadTriviaAction(match, seats, seatIndex, msg);
  const skill = botSkill(seats, seatIndex, match.kind);

  if (trv.turnPhase === 'INTERCEPT_WINDOW') {
    act({ type: Math.random() < TRIVIA_BOT_INTERCEPT_CHANCE[skill] ? 'TRIVIA_INTERCEPT' : 'TRIVIA_PASS_INTERCEPT' });
    return;
  }
  if (match.activeSeatIndex !== seatIndex) return;

  if (trv.turnPhase === 'QUESTION_SELECTION' || trv.turnPhase === 'DIFFICULTY_SELECTION') {
    useReadyPowers(match, seatIndex, act);
    if (endIfWon(match, seats, seatIndex)) return;
    const score = getSquadScore(match, seatIndex);
    const difficulty = chooseTriviaBotDifficulty({
      skill,
      availability: getAvailability(match),
      currentScore: score.totalScore,
      hotTeammatesCount: score.hotTeammateCount,
      teammatesNeeded: TRIVIA_RULES.minHotTeammates,
      bronzeCount: Object.values(seat.slots).filter((player) => player?.rarity === 'BRONZE').length,
    });
    if (difficulty) act({ type: 'TRIVIA_SELECT_DIFFICULTY', difficulty });
    return;
  }

  if (trv.turnPhase === 'REWARD_SELECTION') {
    const choice = findBestSigning(match, seatIndex, trv.rewards ?? []);
    act(
      choice
        ? { type: 'TRIVIA_SELECT_REWARD_AND_REPLACE', athleteId: choice.player.player_id, slotKey: choice.slotId }
        : { type: 'TRIVIA_SKIP_REWARD' }
    );
    return;
  }

  const active = trv.active;
  if (trv.turnPhase !== 'QUESTION_ACTIVE' || !active) return;
  const { difficulty } = active.question;
  const hintChance = difficulty === 'HARD' ? (skill === 'EXPERT' ? 0.5 : 0.35) : difficulty === 'MEDIUM' ? 0.22 : 0;
  if (
    !active.hintUsed &&
    trv.seatStats[seatIndex].hintsRemaining > 0 &&
    (!trv.expiresAt || trv.expiresAt - Date.now() > 4500) &&
    Math.random() < hintChance
  ) {
    act({ type: 'TRIVIA_USE_HINT' });
    return;
  }
  if (
    difficulty === 'HARD' &&
    !getSquadScore(match, seatIndex).hotRequirementMet &&
    Math.random() < TRIVIA_RULES.botHotRushChance
  ) {
    act({ type: 'TRIVIA_SET_HOT_RUSH', on: true });
  }
  if (!active.doubleChanceOn && difficulty !== 'EASY' && Math.random() < TRIVIA_RULES.botDoubleChanceChance) {
    act({ type: 'TRIVIA_USE_DOUBLE_CHANCE' });
  }
  const knows = rollTriviaBotAnswerCorrect({ skill, difficulty, usedHint: active.hintUsed });
  act({ type: 'TRIVIA_SUBMIT_ANSWER', answer: knows ? active.question.correctAnswer : BOT_MISS });
}

/** What one manager may see. A rival's hint, answer and rewards never leave the server. */
export function buildSquadTriviaState(
  match: SquadTriviaMatch,
  seats: readonly SquadSeatMeta[],
  viewerSeatIndex: number
): TriviaMatchSnapshotState<SquadPlayer> {
  const trv = match.trivia;
  const { active } = trv;
  const isPlaying = match.status === 'PLAYING';
  const isMyTurn = isPlaying && match.activeSeatIndex === viewerSeatIndex;
  const activeName = nameOf(seats, match.activeSeatIndex);
  const seat = match.seatStates[viewerSeatIndex];
  const stats = trv.seatStats[viewerSeatIndex];
  const isMine = isMyTurn && (trv.turnPhase === 'QUESTION_ACTIVE' || trv.turnPhase === 'REWARD_SELECTION');
  const isAnswered = active !== null && active.isCorrect !== null;
  return {
    turnPhase: trv.turnPhase,
    turnStartedAt: trv.phaseStartedAt,
    turnExpiresAt: trv.expiresAt,
    turnDurationSec: trv.durationSec,
    activeDifficulty: active?.question.difficulty ?? null,
    activeCategory: active?.question.category ?? null,
    activeStatusLabel: isPlaying ? `${activeName}'s turn` : 'Match Complete',
    kickoffCounting: trv.turnPhase === 'KICKOFF' && trv.kickoffWaiting.length === 0,
    kickoffWaitingFor: trv.kickoffWaiting.filter((s) => s !== viewerSeatIndex).map((s) => nameOf(seats, s)),
    canIntercept: isPlaying && trv.turnPhase === 'INTERCEPT_WINDOW' && trv.interceptWaiting.includes(viewerSeatIndex),
    difficultyAvailability: getAvailability(match),
    remainingPoolCount: match.deck.length,
    myHintsRemaining: stats?.hintsRemaining ?? 0,
    myHintsTotal: TRIVIA_RULES.hintsPerMatch,
    myDoubleChancesRemaining: stats?.doubleChancesRemaining ?? 0,
    myInterceptionsRemaining: stats?.interceptionsRemaining ?? 0,
    liveQuestion:
      isPlaying && active
        ? {
            category: active.question.category,
            difficulty: active.question.difficulty,
            prompt: active.question.prompt,
            interceptedFrom: active.interceptedFrom,
          }
        : null,
    privateQuestion:
      isMine && active
        ? {
            questionId: active.question.id,
            league: active.question.league,
            category: active.question.category,
            difficulty: active.question.difficulty,
            answerKind: active.question.answerKind,
            prompt: active.question.prompt,
            hintUsedThisTurn: active.hintUsed,
            doubleChanceOn: active.doubleChanceOn,
            onSecondTry: active.onSecondTry,
            hotRushOn: active.hotRushOn,
            hotRushAvailable: active.question.difficulty === 'HARD' && getHotRushPool(match).length > 0,
            hintText: active.hintUsed ? active.question.hint : null,
            submittedAnswer: active.submittedAnswer,
            isCorrect: active.isCorrect,
            correctAnswer: isAnswered ? active.question.correctAnswer : null,
            explanation: isAnswered ? active.question.explanation : null,
          }
        : null,
    privateRewardOptions: isMine ? trv.rewards : null,
    shownAnswer: trv.shownAnswer && Date.now() < trv.shownAnswer.until ? trv.shownAnswer : null,
    lastPublicOutcome: trv.lastOutcome,
    seatStats: trv.seatStats,
  };
}
