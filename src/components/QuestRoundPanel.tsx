import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Sparkles, Timer, Trash2 } from 'lucide-react';
import { canEnterSquad } from '../data/cricketMatch';
import type { PlayerCard } from '../data/gddData';
import { getSinglePlayerCardBasePoints, isSpecialPlayerTeammate } from '../data/playerMetadata';
import type { MysteryDraftSnapshot, RoomSeatInfo } from '../types/multiplayer';
import { ArenaPanel } from './ArenaPanels';
import { usePositionLabel } from './MatchSport';
import { useSecondsLeft } from './MysteryDraft';
import { PlayerTradingCard } from './PlayerTradingCard';

const STEPS = ['Draft', 'Swap', 'Play'];

/** The place on the pitch under the pointer, when the new player may go there. */
function getSwapSlotAt(x: number, y: number): HTMLElement | null {
  return document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-can-swap]') ?? null;
}

/** The new player being placed. Drag the card onto a glowing player, or tap that player. */
const DraggableCard: React.FC<{
  card: PlayerCard;
  points: number;
  isTeammate: boolean;
  disabled: boolean;
  onPlace: (slotKey: string) => void;
}> = ({ card, points, isTeammate, disabled, onPlace }) => {
  const [drag, setDrag] = useState<{ x: number; y: number; width: number } | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const over = useRef<HTMLElement | null>(null);
  const setOver = (slot: HTMLElement | null) => {
    if (over.current === slot) return;
    over.current?.removeAttribute('data-drop-target');
    slot?.setAttribute('data-drop-target', '');
    over.current = slot;
  };
  const stop = () => {
    setOver(null);
    start.current = null;
    setDrag(null);
  };
  useEffect(() => () => over.current?.removeAttribute('data-drop-target'), []);

  const face = (
    <PlayerTradingCard card={card} pointsOverride={points} isTeammate={isTeammate} disableInspect />
  );
  return (
    <>
      <div
        className={`qr-card ${drag ? 'is-dragging' : ''} ${disabled ? 'is-disabled' : ''}`}
        onPointerDown={(e) => {
          if (disabled || e.button !== 0) return;
          start.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!start.current) return;
          if (!drag && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) < 8) return;
          setDrag({ x: e.clientX, y: e.clientY, width: e.currentTarget.getBoundingClientRect().width });
          setOver(getSwapSlotAt(e.clientX, e.clientY));
        }}
        onPointerUp={(e) => {
          const slotKey = drag && !disabled ? getSwapSlotAt(e.clientX, e.clientY)?.dataset.slot : undefined;
          stop();
          if (slotKey) onPlace(slotKey);
        }}
        onPointerCancel={stop}
      >
        {face}
      </div>
      {drag &&
        createPortal(
          <div className="qr-ghost" style={{ left: drag.x, top: drag.y, width: drag.width }}>
            {face}
          </div>,
          document.body
        )}
    </>
  );
};

interface QuestRoundPanelProps {
  draft: MysteryDraftSnapshot | null;
  seats: RoomSeatInfo[];
  mySeatIndex: number;
  myPitchSlots: Record<string, PlayerCard | null>;
  specialCard: PlayerCard | null;
  selectedCard: PlayerCard | null;
  /** Points won by the best swap with the selected card. Null without a place for it. */
  bestGain: number | null;
  busy: boolean;
  /** Who everybody waits for while they pick the Hot Player. */
  hotPlayerChooser: string | null;
  canPickHotPlayer: boolean;
  onPickHotPlayer: () => void;
  onOpenDraft: () => void;
  onReady: () => void;
  onSelect: (athleteId: string) => void;
  onPlace: (slotKey: string) => void;
  onDiscard: (athleteId: string) => void;
}

/** What to do now in a Quest round: get ready and draft, swap in the new players, then play your cards. */
export const QuestRoundPanel: React.FC<QuestRoundPanelProps> = ({
  draft,
  seats,
  mySeatIndex,
  myPitchSlots,
  specialCard,
  selectedCard,
  bestGain,
  busy,
  hotPlayerChooser,
  canPickHotPlayer,
  onPickHotPlayer,
  onOpenDraft,
  onReady,
  onSelect,
  onPlace,
  onDiscard,
}) => {
  const positionLabel = usePositionLabel();
  const seconds = useSecondsLeft(draft);
  const hand = draft?.phase === 'RESOLVING' ? draft.myHand : [];
  const isReadyPhase = draft?.phase === 'READY';
  const isDraftOpen = draft?.phase === 'CLUES' || draft?.phase === 'PICKING';
  const me = draft?.seatProgress.find((s) => s.seatIndex === mySeatIndex);
  const roundNumber = Math.max(1, (draft?.roundNumber ?? 0) + (isReadyPhase && me?.isReady ? 1 : 0));
  const step =
    hand.length > 0 ? 1 : !draft || isDraftOpen || draft.roundNumber === 0 || (isReadyPhase && me?.isReady) ? 0 : 2;
  const points = (card: PlayerCard) => getSinglePlayerCardBasePoints(card, specialCard?.athleteId);

  const managers = draft && (
    <ul className="qr-managers">
      {draft.seatProgress
        .filter((s) => s.seatIndex !== mySeatIndex)
        .map((s) => {
          const isDone = isReadyPhase
            ? s.isReady
            : draft.phase === 'RESOLVING'
            ? s.handRemaining === 0
            : s.pickedCount >= s.maxPicks;
          return (
            <li key={s.seatIndex} className={isDone ? 'is-done' : ''}>
              <span>{seats.find((seat) => seat.seatIndex === s.seatIndex)?.displayName}</span>
              <small>
                {isDone ? (isReadyPhase ? 'Ready' : 'Done') : isReadyPhase ? 'Playing' : isDraftOpen ? 'Picking' : 'Swapping'}
              </small>
              {isDone && <Check aria-hidden="true" />}
            </li>
          );
        })}
    </ul>
  );

  let body: React.ReactNode;
  if (canPickHotPlayer) {
    body = (
      <>
        <p className="qr-lead">
          <Sparkles aria-hidden="true" /> You found 5 Gold players
        </p>
        <button type="button" className="drf-main-btn is-live" onClick={onPickHotPlayer}>
          Pick the Hot Player
        </button>
      </>
    );
  } else if (hotPlayerChooser) {
    body = <p className="qr-lead">{hotPlayerChooser} is picking the Hot Player</p>;
  } else if (!draft) {
    body = <p className="qr-lead">Getting the draft ready</p>;
  } else if (hand.length > 0) {
    const isLocked = busy || draft.isPaused;
    body = (
      <div className="qr-swap">
        {selectedCard && (
          <div className="qr-focus">
            <DraggableCard
              key={selectedCard.athleteId}
              card={selectedCard}
              points={points(selectedCard)}
              isTeammate={isSpecialPlayerTeammate(selectedCard, specialCard)}
              disabled={isLocked || bestGain === null}
              onPlace={onPlace}
            />
            <div className="qr-focus-side">
              {isSpecialPlayerTeammate(selectedCard, specialCard) && <em>Hot Teammate</em>}
              {bestGain !== null ? (
                <>
                  <p>Tap a glowing {positionLabel(selectedCard.position)}, or drag the card there</p>
                  <b className={bestGain > 0 ? 'is-up' : bestGain < 0 ? 'is-down' : ''}>
                    Best swap {bestGain > 0 ? `+${bestGain}` : bestGain}
                  </b>
                </>
              ) : (
                <p>No place: you have 4 overseas players</p>
              )}
              <button
                type="button"
                className="qr-discard"
                disabled={isLocked}
                aria-label={`Discard ${selectedCard.name}`}
                onClick={() => onDiscard(selectedCard.athleteId)}
              >
                <Trash2 aria-hidden="true" /> Discard
              </button>
            </div>
          </div>
        )}
        {hand.length > 1 && (
          <div className="qr-hand" role="group" aria-label="Your new players">
            {hand.map((card) => (
              <button
                key={card.athleteId}
                type="button"
                aria-pressed={selectedCard?.athleteId === card.athleteId}
                className={canEnterSquad(myPitchSlots, card) ? '' : 'is-full'}
                onClick={() => onSelect(card.athleteId)}
              >
                <b>{positionLabel(card.position)}</b>
                <span>{card.name.trim().split(/\s+/).pop()}</span>
                <small>{points(card)}P</small>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  } else if (isReadyPhase) {
    body = (
      <>
        <p className="qr-lead">
          {me?.isReady
            ? 'Waiting for the others'
            : seconds !== null
            ? 'Rivals are ready. Hurry up!'
            : draft.roundNumber === 0
            ? 'Look at your squad first'
            : 'Use your abilities and power cards'}
        </p>
        {managers}
        <button
          type="button"
          className={`drf-main-btn ${me?.isReady ? '' : 'is-live'}`}
          disabled={busy || me?.isReady}
          onClick={onReady}
        >
          {me?.isReady ? (
            <>
              <Check aria-hidden="true" /> Ready
            </>
          ) : (
            `Ready for draft ${draft.roundNumber + 1}`
          )}
        </button>
      </>
    );
  } else if (isDraftOpen) {
    body = (
      <>
        <p className="qr-lead">The draft is open</p>
        {managers}
        <button type="button" className="drf-main-btn is-live" onClick={onOpenDraft}>
          Back to draft
        </button>
      </>
    );
  } else {
    body = (
      <>
        <p className="qr-lead">Use your abilities while the others swap</p>
        {managers}
      </>
    );
  }

  return (
    <ArenaPanel
      title={`Round ${roundNumber}`}
      meta={
        seconds !== null ? (
          <span className={`qr-clock ${seconds <= 5 && !draft?.isPaused ? 'is-ending' : ''}`}>
            <Timer aria-hidden="true" /> {draft?.isPaused ? 'Paused' : `${seconds}s`}
          </span>
        ) : undefined
      }
      className="h-full"
      bodyClassName="qr"
    >
      <ol className="qr-steps" aria-label={`Step ${step + 1} of 3: ${STEPS[step]}`}>
        {STEPS.map((name, i) => (
          <li key={name} className={i === step ? 'is-now' : i < step ? 'is-done' : ''}>
            {i < step ? <Check aria-hidden="true" /> : <i>{i + 1}</i>}
            {name}
          </li>
        ))}
      </ol>
      <div className="qr-body">{body}</div>
    </ArenaPanel>
  );
};
