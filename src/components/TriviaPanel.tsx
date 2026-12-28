import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Brain, Check, Clock, Flame, Lightbulb, SkipForward, X, Zap } from 'lucide-react';
import { CARD_TIER_RULES } from '../config/rulesConfig';
import {
  TRIVIA_DIFFICULTY_META,
  TRIVIA_RULES,
  type TriviaDifficulty,
} from '../config/triviaConfig';
import type { PlayerCard } from '../data/gddData';
import { getCardRarityKey, isSpecialPlayerTeammate } from '../data/playerMetadata';
import type {
  SoccerMatchSnapshot,
  TriviaMatchSnapshotState,
  TriviaPrivateQuestionState,
  TriviaPublicOutcome,
} from '../types/multiplayer';
import { usePositionLabel, useTeamWord } from './MatchSport';
import { PlayerTradingCard } from './PlayerTradingCard';

const DIFFICULTIES: readonly TriviaDifficulty[] = ['EASY', 'MEDIUM', 'HARD'];

/** Milliseconds left on the server's clock, refreshed only inside the clock so the pitch doesn't redraw. */
function useTimeLeft(expiresAt: number, serverNow: number | undefined, active: boolean) {
  const offset = useRef(0);
  const [, tick] = useState(0);
  useEffect(() => {
    if (serverNow) offset.current = serverNow - Date.now();
  }, [serverNow]);
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => tick((n) => n + 1), 200);
    return () => window.clearInterval(id);
  }, [active]);
  return Math.max(0, expiresAt - (Date.now() + offset.current));
}

const TriviaClock: React.FC<{ trivia: TriviaMatchSnapshotState; serverNow?: number; active: boolean; bar?: boolean }> = ({
  trivia,
  serverNow,
  active,
  bar = false,
}) => {
  const left = useTimeLeft(trivia.turnExpiresAt, serverNow, active);
  const seconds = Math.ceil(left / 1000);
  const urgent = active && seconds <= 5;
  if (bar) {
    const share = active ? Math.min(1, left / Math.max(1, trivia.turnDurationSec * 1000)) : 0;
    return (
      <div className="trv-timer">
        <i className={urgent ? 'is-urgent' : ''} style={{ transform: `scaleX(${share})` }} />
      </div>
    );
  }
  if (!active) return null;
  return (
    <span className={`trv-clock ${urgent ? 'is-urgent' : ''}`} role="timer">
      <Clock aria-hidden="true" />
      {`0:${String(seconds).padStart(2, '0')}`}
    </span>
  );
};

/** The big countdown to the first turn, in a ring that empties. */
const TriviaCountdown: React.FC<{ trivia: TriviaMatchSnapshotState; serverNow?: number }> = ({ trivia, serverNow }) => {
  const left = useTimeLeft(trivia.turnExpiresAt, serverNow, true);
  const seconds = Math.ceil(left / 1000);
  return (
    <div className="trv-count" role="timer">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="45" />
        <circle
          cx="50"
          cy="50"
          r="45"
          pathLength={1}
          style={{ strokeDashoffset: 1 - Math.min(1, left / Math.max(1, trivia.turnDurationSec * 1000)) }}
        />
      </svg>
      <strong key={seconds}>{seconds}</strong>
    </div>
  );
};

/** Lets the CSS size a line to its length, so long names and titles stay on one line. */
const textLength = (text: string) => ({ '--len': Math.max(text.length, 3) }) as React.CSSProperties;

const TriviaTitle: React.FC<{ children: string }> = ({ children }) => (
  <h2 className="trv-title" style={textLength(children)} aria-live="polite">
    {children}
  </h2>
);

/** A question, set smaller only when it wouldn't fit the room left by a hint or the answer box. */
const TriviaPrompt: React.FC<{ text: string }> = ({ text }) => {
  const box = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      for (let scale = 1; scale >= 0.6; scale -= 0.05) {
        el.style.setProperty('--fit', scale.toFixed(2));
        if (el.scrollHeight <= el.clientHeight + 1) break;
      }
    };
    fit();
    const watcher = new ResizeObserver(fit);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, [text]);
  return (
    <p ref={box} className="trv-prompt">
      {text}
    </p>
  );
};

interface TriviaPanelProps {
  sm: SoccerMatchSnapshot;
  trivia: TriviaMatchSnapshotState;
  isMyTurn: boolean;
  /** This manager's own squad is still being shown */
  revealing: boolean;
  activeName: string;
  selectedReward: PlayerCard | null;
  onSelectReward: (card: PlayerCard) => void;
  onIntercept: () => void;
  onPassIntercept: () => void;
  onDoubleChance: () => void;
  onDifficulty: (difficulty: TriviaDifficulty) => void;
  onHint: () => void;
  onHotRush: (on: boolean) => void;
  onAnswer: (answer: string) => void;
  onSkipReward: () => void;
}

/**
 * The right column of the Trivia arena, in the area other modes use to pick or bid: the trivia box, and under it the
 * main button of the moment in the Final Whistle's place.
 */
export const TriviaPanel: React.FC<TriviaPanelProps> = (props) => {
  const { sm, trivia, isMyTurn, activeName } = props;
  const positionLabel = usePositionLabel();
  const phase = trivia.turnPhase;
  const question = trivia.privateQuestion;
  const kickingOff = phase === 'KICKOFF';
  const answering = phase === 'QUESTION_ACTIVE';
  const intercepting = phase === 'INTERCEPT_WINDOW';
  const showingAnswer = phase === 'ANSWER_REVEAL';
  const choosing = phase === 'QUESTION_SELECTION' || phase === 'DIFFICULTY_SELECTION';
  const [draft, setDraft] = useState('');
  const questionId = question?.questionId;
  const onSecondTry = question?.onSecondTry;
  useEffect(() => setDraft(''), [questionId, onSecondTry]);

  const me = sm.seatSummaries.find((seat) => seat.seatIndex === sm.mySeatIndex);
  const goal = (
    <div className="trv-goal">
      <strong>To win</strong>
      <span>
        {`${me?.liveScore ?? 0}/${TRIVIA_RULES.winningPointsTarget} pts · ${me?.teammatesCount ?? 0}/${TRIVIA_RULES.minHotTeammates} teammates`}
      </span>
    </div>
  );
  const lifelines = (
    <TriviaLifelines
      trivia={trivia}
      onHint={props.onHint}
      onDoubleChance={props.onDoubleChance}
      onIntercept={props.onIntercept}
      onHotRush={props.onHotRush}
    />
  );

  let body: React.ReactNode;
  let action: React.ReactNode;
  if (kickingOff) {
    const others = trivia.kickoffWaitingFor;
    body = (
      <>
        <TriviaTitle>Get ready</TriviaTitle>
        {trivia.kickoffCounting ? (
          <TriviaCountdown trivia={trivia} serverNow={sm.serverNow} />
        ) : (
          <div className="trv-count">
            <span>{props.revealing || others.length === 0 ? 'Revealing your squad' : `Waiting for ${others.join(', ')}`}</span>
          </div>
        )}
        <div className="trv-first">
          <strong>{isMyTurn ? 'You' : activeName}</strong> {isMyTurn ? 'go first' : 'goes first'}
        </div>
        {lifelines}
      </>
    );
    action = goal;
  } else if (!isMyTurn || intercepting || showingAnswer) {
    const rival = sm.seatSummaries.find((seat) => seat.seatIndex === sm.activeSeatIndex);
    body = (
      <>
        <TriviaWaiting trivia={trivia} mySeat={sm.mySeatIndex} serverNow={sm.serverNow} score={rival?.liveScore ?? 0} activeName={activeName} />
        {lifelines}
      </>
    );
    action = trivia.canIntercept ? (
      <>
        <button type="button" className="sb-auction-bid-btn trv-btn-steal" onClick={props.onIntercept}>
          <Zap aria-hidden="true" />
          Intercept
        </button>
        <button type="button" className="sb-auction-bid-btn trv-btn-blue" onClick={props.onPassIntercept}>
          Skip
        </button>
      </>
    ) : (
      goal
    );
  } else if (choosing) {
    body = (
      <>
        <TriviaTitle>Pick a question</TriviaTitle>
        <div className="trv-rows">
          {DIFFICULTIES.map((difficulty) => {
            const open = trivia.difficultyAvailability[difficulty];
            return (
              <button
                key={difficulty}
                type="button"
                className={`trv-level trv-level--${difficulty.toLowerCase()}`}
                disabled={!open?.available}
                title={open?.available ? TRIVIA_DIFFICULTY_META[difficulty].rewardSummary : open?.reason}
                onClick={() => props.onDifficulty(difficulty)}
              >
                {TRIVIA_DIFFICULTY_META[difficulty].label}
              </button>
            );
          })}
        </div>
        {lifelines}
      </>
    );
    action = goal;
  } else if (answering && question) {
    const answer = draft.trim();
    body = (
      <TriviaQuestion
        question={question}
        draft={draft}
        onDraft={setDraft}
        lifelines={lifelines}
        interceptedFrom={trivia.liveQuestion?.interceptedFrom ?? null}
        onSubmit={() => {
          if (answer) props.onAnswer(answer);
        }}
      />
    );
    action = (
      <button type="submit" form={QUESTION_FORM} className="sb-auction-bid-btn sb-auction-bid-go" disabled={!answer}>
        Answer
      </button>
    );
  } else if (phase === 'REWARD_SELECTION' && trivia.privateRewardOptions) {
    const chosen = props.selectedReward;
    const options = trivia.privateRewardOptions;
    const hotRush = options.length === 1 ? options[0] : null;
    body = (
      <>
        <div className="trv-note is-right">
          <Check aria-hidden="true" />
          <span>
            <strong>Correct!</strong> {question?.correctAnswer}
          </span>
        </div>
        <TriviaTitle>
          {chosen ? `Tap a glowing ${positionLabel(chosen.position)}` : 'Pick your player'}
        </TriviaTitle>
        {hotRush ? (
          <div className="trv-hot-card">
            <div>
              <PlayerTradingCard card={hotRush} isTeammate disableInspect />
            </div>
          </div>
        ) : (
          <div className="trv-rows">
            {options.map((card) => {
              const teammate = isSpecialPlayerTeammate(card, sm.specialCard);
              const points = CARD_TIER_RULES[getCardRarityKey(card)].points;
              return (
                <button
                  key={card.athleteId}
                  type="button"
                  className="trv-reward"
                  aria-pressed={chosen?.athleteId === card.athleteId}
                  onClick={() => props.onSelectReward(card)}
                >
                  <span className="trv-reward-card">
                    <PlayerTradingCard card={card} isTeammate={teammate} disableInspect />
                  </span>
                  <span className="trv-reward-text">
                    <strong>{card.name}</strong>
                    <span>
                      {positionLabel(card.position)} · {points} {points === 1 ? 'pt' : 'pts'}
                    </span>
                    {teammate && <em>Hot teammate</em>}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </>
    );
    action = (
      <button type="button" className="sb-auction-bid-btn trv-btn-blue" onClick={props.onSkipReward}>
        <SkipForward aria-hidden="true" />
        Keep my squad
      </button>
    );
  }

  return (
    <>
      <div className={`trv-panel ${isMyTurn && !kickingOff ? 'is-mine' : ''}`}>
        <div className="trv-hdr">
          <Brain aria-hidden="true" />
          <span>Trivia</span>
          <TriviaClock trivia={trivia} serverNow={sm.serverNow} active={answering || intercepting} />
        </div>
        <TriviaClock trivia={trivia} serverNow={sm.serverNow} active={answering || intercepting || showingAnswer} bar />
        <div className="trv-body">{body}</div>
      </div>
      <div className="trv-action">{action}</div>
    </>
  );
};

/** The four helps of a match. They keep one place in the box, and light up when they can be used. */
const TriviaLifelines: React.FC<{
  trivia: TriviaMatchSnapshotState;
  onHint: () => void;
  onDoubleChance: () => void;
  onIntercept: () => void;
  onHotRush: (on: boolean) => void;
}> = ({ trivia, onHint, onDoubleChance, onIntercept, onHotRush }) => {
  const question = trivia.turnPhase === 'QUESTION_ACTIVE' ? trivia.privateQuestion : null;
  const hints = trivia.myHintsRemaining;
  const doubles = trivia.myDoubleChancesRemaining;
  const intercepts = trivia.myInterceptionsRemaining;
  const items = [
    {
      key: 'hint',
      label: 'Hint',
      icon: <Lightbulb aria-hidden="true" />,
      left: hints,
      on: question?.hintUsedThisTurn ?? false,
      open: question !== null && !question.hintUsedThisTurn && hints > 0,
      title: 'Show a clue for this question',
      use: onHint,
    },
    {
      key: 'double',
      label: 'Double',
      icon: <i aria-hidden="true">x2</i>,
      left: doubles,
      on: question?.doubleChanceOn ?? false,
      open: question !== null && !question.doubleChanceOn && doubles > 0,
      title: 'Double Chance: get a second try if your answer is wrong',
      use: onDoubleChance,
    },
    {
      key: 'steal',
      label: 'Intercept',
      icon: <Zap aria-hidden="true" />,
      left: intercepts,
      on: false,
      open: trivia.canIntercept,
      title: 'Answer a question a rival just missed',
      use: onIntercept,
    },
    {
      key: 'hot',
      label: 'Hot Rush',
      icon: <Flame aria-hidden="true" />,
      left: null,
      on: question?.hotRushOn ?? false,
      open: question?.hotRushAvailable ?? false,
      title: 'Hard questions: answer right to get a random hot teammate',
      use: () => onHotRush(!question?.hotRushOn),
    },
  ];
  return (
    <div className="trv-lifelines">
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          className={`trv-life trv-life--${item.key} ${item.on ? 'is-on' : ''} ${item.left === 0 && !item.on ? 'is-spent' : ''}`}
          aria-label={item.left === null ? item.label : `${item.label}, ${item.left} left`}
          aria-pressed={item.key === 'hot' ? item.on : undefined}
          disabled={!item.open}
          title={item.title}
          onClick={item.use}
        >
          {item.icon}
          <span>{item.label}</span>
          {(item.left !== null || item.on) && (
            <b>{item.on && !item.left ? <Check aria-hidden="true" /> : item.left}</b>
          )}
        </button>
      ))}
    </div>
  );
};

const QUESTION_FORM = 'trivia-question';

const TriviaQuestion: React.FC<{
  question: TriviaPrivateQuestionState;
  draft: string;
  onDraft: (draft: string) => void;
  lifelines: React.ReactNode;
  interceptedFrom: string | null;
  onSubmit: () => void;
}> = ({ question, draft, onDraft, lifelines, interceptedFrom, onSubmit }) => {
  const teamWord = useTeamWord();
  const team = question.answerKind === 'TEAM';
  return (
    <form
      id={QUESTION_FORM}
      className="trv-question"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {/* One line on top: a warning takes the place of the level and topic */}
      {question.onSecondTry ? (
        <div className="trv-note is-wrong" role="alert">
          <X aria-hidden="true" />
          <span>
            <strong>Wrong!</strong> One more try
          </span>
        </div>
      ) : interceptedFrom ? (
        <div className="trv-note is-steal">
          <Zap aria-hidden="true" />
          <span>{interceptedFrom} missed it. Your answer?</span>
        </div>
      ) : (
        <div className="trv-chips">
          <span className={`trv-chip trv-chip--${question.difficulty.toLowerCase()}`}>
            {TRIVIA_DIFFICULTY_META[question.difficulty].label}
          </span>
          <span className="trv-chip">{question.category}</span>
        </div>
      )}
      <TriviaPrompt text={question.prompt} />
      {question.hintUsedThisTurn && question.hintText && (
        <div className="trv-hint" aria-live="polite">
          <Lightbulb aria-hidden="true" />
          <span>{question.hintText}</span>
        </div>
      )}
      <input
        className="trv-input"
        type="text"
        // On a phone the keyboard would cover the question before it is read
        autoFocus={window.matchMedia('(pointer: fine)').matches}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="send"
        maxLength={120}
        value={draft}
        onChange={(event) => onDraft(event.target.value)}
        placeholder={team ? `Type the ${teamWord}` : 'Type the player'}
        aria-label={team ? `${teamWord[0].toUpperCase()}${teamWord.slice(1)} name` : 'Player name'}
      />
      {lifelines}
    </form>
  );
};

/** What the last manager did, in a few words. */
function outcomeText(outcome: TriviaPublicOutcome, mySeat: number): string {
  const mine = outcome.seatIndex === mySeat;
  const who = mine ? 'You' : outcome.actorName;
  const level = outcome.difficulty ? TRIVIA_DIFFICULTY_META[outcome.difficulty].label : null;
  const question = level ? `${level} question` : 'question';
  switch (outcome.kind) {
    case 'CORRECT':
      return `${who} got the ${question} right`;
    case 'INCORRECT':
      return `${who} missed the ${question}`;
    case 'INTERCEPT':
      return `${who} intercepted the question`;
    case 'TRANSFER':
      return outcome.outgoingName
        ? `${who} signed ${outcome.incomingName} for ${outcome.outgoingName}`
        : `${who} signed ${outcome.incomingName}`;
    case 'SKIP':
      return `${who} kept ${mine ? 'your' : 'their'} squad`;
    case 'TIMEOUT':
      return `${who} ran out of time`;
    default:
      return outcome.message;
  }
}

/** The turn of a rival, or the moment a missed question can be intercepted. */
const TriviaWaiting: React.FC<{
  trivia: TriviaMatchSnapshotState;
  mySeat: number;
  serverNow?: number;
  /** The active manager's points */
  score: number;
  activeName: string;
}> = ({
  trivia,
  mySeat,
  serverNow,
  score,
  activeName,
}) => {
  // The answer of an intercepted question leaves by itself, while the winner picks a player
  const answerLeft = useTimeLeft(trivia.shownAnswer?.until ?? 0, serverNow, trivia.shownAnswer !== null);
  const answer = trivia.shownAnswer && answerLeft > 0 ? trivia.shownAnswer.text : null;
  const outcome = trivia.lastPublicOutcome;
  const live = trivia.liveQuestion;
  const level = trivia.activeDifficulty;
  const showingAnswer = trivia.turnPhase === 'ANSWER_REVEAL';
  const missed = trivia.turnPhase === 'INTERCEPT_WINDOW' || showingAnswer;
  const missedNote = trivia.canIntercept ? 'Know it? Take the question' : 'Rivals can intercept';
  const doing = {
    KICKOFF: '',
    QUESTION_SELECTION: 'is choosing a question',
    DIFFICULTY_SELECTION: 'is choosing a question',
    QUESTION_ACTIVE: 'is answering',
    INTERCEPT_WINDOW: 'missed',
    ANSWER_REVEAL: 'missed',
    REWARD_SELECTION: 'is picking a player',
  }[trivia.turnPhase];
  return (
    <>
      {!showingAnswer && (
        <div className={`trv-note ${answer ? 'is-right' : ''}`}>
          <span>
            {answer
              ? `The answer was ${answer}`
              : missed
                ? missedNote
                : outcome
                  ? outcomeText(outcome, mySeat)
                  : 'Answer right to win a player'}
          </span>
        </div>
      )}
      {live ? (
        <>
          <div className="trv-live-who">
            <strong>{missed && mySeat === outcome?.seatIndex ? 'You' : activeName}</strong> {doing}
          </div>
          <div className="trv-chips">
            <span className={`trv-chip trv-chip--${live.difficulty.toLowerCase()}`}>
              {TRIVIA_DIFFICULTY_META[live.difficulty].label}
            </span>
            <span className="trv-chip">{live.category}</span>
          </div>
          <TriviaPrompt text={live.prompt} />
          {showingAnswer && trivia.shownAnswer && (
            <div className="trv-answer" role="status" style={textLength(trivia.shownAnswer.text)}>
              <small>Correct answer</small>
              <strong>{trivia.shownAnswer.text}</strong>
            </div>
          )}
        </>
      ) : (
        <div className={`trv-hero ${level ? `trv-hero--${level.toLowerCase()}` : ''}`}>
          <small>{score} pts</small>
          <strong style={textLength(activeName)}>{activeName}</strong>
          <span>{doing}</span>
          <div className="trv-chips">
            {level && (
              <span className={`trv-chip trv-chip--${level.toLowerCase()}`}>{TRIVIA_DIFFICULTY_META[level].label}</span>
            )}
          </div>
        </div>
      )}
    </>
  );
};
