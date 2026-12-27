import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Brain, Check, Clock, Lightbulb, RotateCcw, SkipForward, Trophy, X } from 'lucide-react';
import { CARD_TIER_RULES } from '../config/rulesConfig';
import {
  TRIVIA_DIFFICULTY_META,
  TRIVIA_REWARD_DISTRIBUTIONS,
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
import { PlayerTradingCard } from './PlayerTradingCard';

const DIFFICULTIES: readonly TriviaDifficulty[] = ['EASY', 'MEDIUM', 'HARD'];

export const triviaPositionLabel = (position: string) => (position === 'ATK' ? 'ATT' : position);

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

/** The three players a level can offer, as small coloured cards with their points. */
const RewardTiers: React.FC<{ difficulty: TriviaDifficulty }> = ({ difficulty }) => (
  <span className="trv-tiers" role="img" aria-label={TRIVIA_DIFFICULTY_META[difficulty].rewardSummary}>
    {TRIVIA_REWARD_DISTRIBUTIONS[difficulty].map((tier, index) => (
      <span key={index} className={`trv-tier trv-tier--${tier.toLowerCase()}`}>
        {CARD_TIER_RULES[tier].points}
      </span>
    ))}
  </span>
);

interface TriviaPanelProps {
  sm: SoccerMatchSnapshot;
  trivia: TriviaMatchSnapshotState;
  isEnded: boolean;
  isMyTurn: boolean;
  activeName: string;
  winnerName: string;
  rematchLabel: string;
  selectedReward: PlayerCard | null;
  onSelectReward: (card: PlayerCard) => void;
  onSameQuestion: () => void;
  onDifficulty: (difficulty: TriviaDifficulty) => void;
  onHint: () => void;
  onAnswer: (answer: string) => void;
  onSkipReward: () => void;
  onEndTurn: () => void;
  onRematch: () => void;
  onShowResults: () => void;
}

/**
 * The right column of the Trivia arena, in the area other modes use to pick or bid: the trivia box, and under it the
 * main button of the moment in the Final Whistle's place.
 */
export const TriviaPanel: React.FC<TriviaPanelProps> = (props) => {
  const { sm, trivia, isEnded, isMyTurn, activeName, rematchLabel } = props;
  const phase = trivia.turnPhase;
  const question = trivia.privateQuestion;
  const choosing = phase === 'QUESTION_SELECTION' || phase === 'DIFFICULTY_SELECTION';
  const [draft, setDraft] = useState('');
  const questionId = question?.questionId;
  useEffect(() => setDraft(''), [questionId]);

  let body: React.ReactNode;
  let action: React.ReactNode;
  if (isEnded) {
    body = (
      <>
        <div className="trv-hero">
          <Trophy aria-hidden="true" />
          <strong>{props.winnerName}</strong>
          <span>{sm.winnerSeat === sm.mySeatIndex ? 'win the match' : 'wins the match'}</span>
        </div>
        <TriviaTable sm={sm} trivia={trivia} />
      </>
    );
    action = (
      <>
        <button type="button" className="sb-auction-bid-btn trv-btn-red" onClick={props.onRematch}>
          <RotateCcw aria-hidden="true" />
          {rematchLabel}
        </button>
        <button type="button" className="sb-auction-bid-btn sb-auction-bid-go" onClick={props.onShowResults}>
          Results
        </button>
      </>
    );
  } else if (!isMyTurn) {
    const me = sm.seatSummaries.find((seat) => seat.seatIndex === sm.mySeatIndex);
    body = <TriviaWaiting sm={sm} trivia={trivia} activeName={activeName} />;
    action = (
      <div className="trv-goal">
        <strong>To win</strong>
        <span>
          {`${me?.liveScore ?? 0}/${TRIVIA_RULES.winningPointsTarget} pts · ${me?.teammatesCount ?? 0}/${TRIVIA_RULES.minHotTeammates} teammates`}
        </span>
      </div>
    );
  } else if (choosing) {
    const previous = trivia.previousQuestionMeta;
    const canRepeat = phase === 'QUESTION_SELECTION' && trivia.sameQuestionAvailable && previous !== null;
    body = (
      <>
        <h2 className="trv-title">Pick a question</h2>
        <div className="trv-rows">
          {DIFFICULTIES.map((difficulty) => {
            const open = trivia.difficultyAvailability[difficulty];
            return (
              <button
                key={difficulty}
                type="button"
                className={`trv-level trv-level--${difficulty.toLowerCase()}`}
                disabled={!open?.available}
                title={open?.available ? undefined : open?.reason}
                onClick={() => props.onDifficulty(difficulty)}
              >
                <strong>{TRIVIA_DIFFICULTY_META[difficulty].label}</strong>
                <RewardTiers difficulty={difficulty} />
              </button>
            );
          })}
        </div>
      </>
    );
    action = (
      <button
        type="button"
        className="sb-auction-bid-btn trv-btn-blue trv-same"
        disabled={!canRepeat}
        onClick={props.onSameQuestion}
      >
        <span>Same question</span>
        {canRepeat && (
          <small>
            {TRIVIA_DIFFICULTY_META[previous.difficulty].label}, {previous.previousSeatName}{' '}
            {previous.answeredCorrectly ? 'got it' : 'missed it'}
          </small>
        )}
      </button>
    );
  } else if (phase === 'QUESTION_ACTIVE' && question) {
    const answer = draft.trim();
    body = (
      <TriviaQuestion
        question={question}
        hintsLeft={trivia.myHintsRemaining}
        draft={draft}
        onDraft={setDraft}
        onHint={props.onHint}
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
    body = (
      <>
        <div className="trv-note is-right">
          <Check aria-hidden="true" />
          <span>
            <strong>Correct!</strong> {question?.correctAnswer}
          </span>
        </div>
        <h2 className="trv-title" aria-live="polite">
          {chosen ? `Tap a glowing ${triviaPositionLabel(chosen.position)}` : 'Pick your player'}
        </h2>
        <div className="trv-rows">
          {trivia.privateRewardOptions.map((card) => {
            const teammate = isSpecialPlayerTeammate(card, sm.specialCard);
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
                    {triviaPositionLabel(card.position)} · {CARD_TIER_RULES[getCardRarityKey(card)].points} pts
                  </span>
                  {teammate && <em>Hot teammate</em>}
                </span>
              </button>
            );
          })}
        </div>
      </>
    );
    action = (
      <button type="button" className="sb-auction-bid-btn trv-btn-blue" onClick={props.onSkipReward}>
        <SkipForward aria-hidden="true" />
        Keep my squad
      </button>
    );
  } else {
    const outcome = trivia.lastPublicOutcome;
    const signed =
      outcome?.kind === 'TRANSFER'
        ? Object.values(sm.myPitchSlots).find((card) => card?.name === outcome.incomingName)
        : null;
    body = (
      <>
        <h2 className="trv-title">{signed ? 'New signing' : 'Squad updated'}</h2>
        <div className="trv-signed">
          {signed && (
            <div>
              <PlayerTradingCard card={signed} isTeammate={isSpecialPlayerTeammate(signed, sm.specialCard)} disableInspect />
            </div>
          )}
        </div>
        <p className="trv-tip">Use a power card, or end your turn.</p>
      </>
    );
    action = (
      <button type="button" className="sb-auction-bid-btn sb-auction-bid-go" onClick={props.onEndTurn}>
        End turn
        <ArrowRight aria-hidden="true" />
      </button>
    );
  }

  return (
    <>
      <div className={`trv-panel ${isMyTurn ? 'is-mine' : ''}`}>
        <div className="trv-hdr">
          <Brain aria-hidden="true" />
          <span>Trivia</span>
          <TriviaClock trivia={trivia} serverNow={sm.serverNow} active={!isEnded} />
        </div>
        <TriviaClock trivia={trivia} serverNow={sm.serverNow} active={!isEnded} bar />
        <div className="trv-body">{body}</div>
      </div>
      <div className="trv-action">{action}</div>
    </>
  );
};

const QUESTION_FORM = 'trivia-question';

const TriviaQuestion: React.FC<{
  question: TriviaPrivateQuestionState;
  hintsLeft: number;
  draft: string;
  onDraft: (draft: string) => void;
  onHint: () => void;
  onSubmit: () => void;
}> = ({ question, hintsLeft, draft, onDraft, onHint, onSubmit }) => {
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
      <div className="trv-chips">
        <span className={`trv-chip trv-chip--${question.difficulty.toLowerCase()}`}>
          {TRIVIA_DIFFICULTY_META[question.difficulty].label}
        </span>
        <span className="trv-chip">{question.category}</span>
      </div>
      <p className="trv-prompt">{question.prompt}</p>
      {/* The hint opens where its button was */}
      <div className="trv-hint" aria-live="polite">
        {question.hintUsedThisTurn && question.hintText ? (
          <>
            <Lightbulb aria-hidden="true" />
            <span>{question.hintText}</span>
          </>
        ) : (
          <button type="button" className="trv-hint-btn" disabled={hintsLeft <= 0} onClick={onHint}>
            <Lightbulb aria-hidden="true" />
            {hintsLeft > 0 ? `Use a hint (${hintsLeft} left)` : 'No hints left'}
          </button>
        )}
      </div>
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
        placeholder={team ? 'Type the club' : 'Type the player'}
        aria-label={team ? 'Club name' : 'Player name'}
      />
    </form>
  );
};

/** What the last manager did, in a few words. */
function outcomeText(outcome: TriviaPublicOutcome): string {
  const who = outcome.actorName;
  const level = outcome.difficulty ? TRIVIA_DIFFICULTY_META[outcome.difficulty].label : null;
  const question = level ? `${level} question` : 'question';
  switch (outcome.kind) {
    case 'CORRECT':
      return `${who} got the ${question} right`;
    case 'INCORRECT':
      return `${who} missed the ${question}`;
    case 'TRANSFER':
      return outcome.outgoingName
        ? `${who} signed ${outcome.incomingName} for ${outcome.outgoingName}`
        : `${who} signed ${outcome.incomingName}`;
    case 'SKIP':
      return `${who} kept their squad`;
    case 'TIMEOUT':
      return `${who} ran out of time`;
    default:
      return outcome.message;
  }
}

const TriviaWaiting: React.FC<{ sm: SoccerMatchSnapshot; trivia: TriviaMatchSnapshotState; activeName: string }> = ({
  sm,
  trivia,
  activeName,
}) => {
  const wrong = trivia.myLastWrongFeedback;
  const outcome = trivia.lastPublicOutcome;
  const doing = {
    QUESTION_SELECTION: 'is choosing a question',
    DIFFICULTY_SELECTION: 'is choosing a question',
    QUESTION_ACTIVE: 'is answering',
    REWARD_SELECTION: 'is picking a player',
    POST_TRANSFER_ACTIONS: 'is using power cards',
  }[trivia.turnPhase];
  return (
    <>
      {wrong ? (
        <div className="trv-note is-wrong" title={wrong.explanation}>
          <X aria-hidden="true" />
          <span>
            <strong>Wrong!</strong> It was {wrong.correctAnswer}
          </span>
        </div>
      ) : (
        <div className="trv-note">
          <span>{outcome ? outcomeText(outcome) : 'Answer right to win a player'}</span>
        </div>
      )}
      <div className="trv-hero">
        <strong>{activeName}</strong>
        <span>{doing}</span>
        <div className="trv-chips">
          {trivia.activeDifficulty && (
            <>
              <span className={`trv-chip trv-chip--${trivia.activeDifficulty.toLowerCase()}`}>
                {TRIVIA_DIFFICULTY_META[trivia.activeDifficulty].label}
              </span>
              <span className="trv-chip">{trivia.activeCategory}</span>
            </>
          )}
        </div>
      </div>
      <TriviaTable sm={sm} trivia={trivia} />
    </>
  );
};

/** Everyone's points and hot teammates, best squad first. */
const TriviaTable: React.FC<{ sm: SoccerMatchSnapshot; trivia: TriviaMatchSnapshotState }> = ({ sm, trivia }) => {
  const rows = [...sm.seatSummaries].sort((a, b) => {
    if (a.seatIndex === sm.winnerSeat) return -1;
    if (b.seatIndex === sm.winnerSeat) return 1;
    return b.liveScore - a.liveScore || (b.teammatesCount ?? 0) - (a.teammatesCount ?? 0);
  });
  return (
    <table className="trv-table" data-seats={rows.length}>
      <thead>
        <tr>
          <th scope="col">Manager</th>
          <th scope="col">Right</th>
          <th scope="col">Hot</th>
          <th scope="col">Points</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const stats = trivia.seatStats[row.seatIndex];
          return (
            <tr key={row.seatIndex} className={row.seatIndex === sm.mySeatIndex ? 'is-me' : undefined}>
              <th scope="row">{row.seatIndex === sm.mySeatIndex ? 'You' : row.displayName}</th>
              <td>{`${stats?.correctAnswers ?? 0}/${stats?.questionsAttempted ?? 0}`}</td>
              <td>{`${row.teammatesCount ?? 0}/${TRIVIA_RULES.minHotTeammates}`}</td>
              <td>{row.liveScore}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};
