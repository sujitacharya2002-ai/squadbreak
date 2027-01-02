import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeftRight, Check, Eye, Hourglass, Shield, Sparkles, Timer, Trash2, Undo2 } from 'lucide-react';
import { DRAFT_PICKS_PER_PLAYER, DRAFT_TIMES } from '../config/draftConfig';
import { canEnterSquad, fitsOverseasLimit } from '../data/cricketMatch';
import type { PlayerCard } from '../data/gddData';
import { getSinglePlayerCardBasePoints, isSpecialPlayerTeammate } from '../data/playerMetadata';
import type { MysteryDraftSnapshot, MysteryShieldSnapshot, RoomSeatInfo } from '../types/multiplayer';
import '../draft.css';
import { useGameCanvasPortalTarget } from './GameViewport';
import { useIsCricket, usePositionLabel } from './MatchSport';
import { ClueFace, clueText } from './MysteryDeckPicker';
import { PlayerTradingCard } from './PlayerTradingCard';
import { Button, Modal } from './ui';

/** Seconds until the phase ends, counted here between two messages from the server. */
function useSecondsLeft({ msLeft, isPaused }: MysteryDraftSnapshot): number | null {
  const [seconds, setSeconds] = useState<number | null>(null);
  useEffect(() => {
    if (msLeft === null) {
      setSeconds(null);
      return;
    }
    const endsAt = Date.now() + msLeft;
    const update = () => setSeconds(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    update();
    if (isPaused) return;
    const timer = window.setInterval(update, 200);
    return () => window.clearInterval(timer);
  }, [msLeft, isPaused]);
  return seconds;
}

/** The biggest card size at which `count` cards fit inside the element, without scrolling. */
function useCardFit(count: number, extraHeight: number, gap: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ columns: count, width: 0 });
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box || count === 0) return;
    const measure = () => {
      let best = { columns: count, width: 0 };
      for (let columns = 1; columns <= count; columns++) {
        const rows = Math.ceil(count / columns);
        const byWidth = (box.clientWidth - gap * (columns - 1)) / columns;
        const byHeight = (((box.clientHeight - gap * (rows - 1)) / rows - extraHeight) * 5) / 7;
        const width = Math.floor(Math.min(byWidth, byHeight, 230));
        if (width > best.width) best = { columns, width };
      }
      setFit((old) => (old.columns === best.columns && old.width === best.width ? old : best));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, [count, extraHeight, gap]);
  return { ref, fit };
}

/** One page of cards, all visible at once. */
const CardBoard: React.FC<{
  count: number;
  extraHeight?: number;
  label: string;
  children: React.ReactNode;
}> = ({ count, extraHeight = 0, label, children }) => {
  const isPhone = document.documentElement.dataset.screen !== 'wide';
  const gap = isPhone ? 7 : 14;
  const { ref, fit } = useCardFit(count, extraHeight, gap);
  return (
    <div ref={ref} className="drf-board">
      <div
        role="group"
        aria-label={label}
        className="drf-cards"
        style={
          {
            '--card': `${fit.width}px`,
            gap,
            gridTemplateColumns: `repeat(${fit.columns}, ${fit.width}px)`,
            visibility: fit.width > 0 ? undefined : 'hidden',
          } as React.CSSProperties
        }
      >
        {children}
      </div>
    </div>
  );
};

/** Who we wait for, in words. */
function waitingText(draft: MysteryDraftSnapshot, seats: RoomSeatInfo[]): string {
  const names = draft.seatProgress
    .filter((s) =>
      draft.phase === 'READY'
        ? !s.isReady
        : draft.phase === 'PICKING'
        ? s.pickedCount < s.maxPicks
        : s.handRemaining > 0
    )
    .map((s) => seats.find((seat) => seat.seatIndex === s.seatIndex)?.displayName ?? 'a rival');
  if (names.length === 0) return 'Starting now';
  return names.length > 2 ? `Waiting for ${names.length} managers` : `Waiting for ${names.join(' and ')}`;
}

interface MysteryDraftPanelProps {
  draft: MysteryDraftSnapshot;
  seats: RoomSeatInfo[];
  mySeatIndex: number;
  busy: boolean;
  canOpenHotPlayerPick: boolean;
  onOpenHotPlayerPick: () => void;
  hotPlayerPickReady: boolean;
  onReopenHotPlayerPicker: () => void;
  onOpenDraft: () => void;
  onReady: () => void;
}

/** The draft in the side panel: get ready for the next one, or go back to the draft page. */
export const MysteryDraftPanel: React.FC<MysteryDraftPanelProps> = ({
  draft,
  seats,
  mySeatIndex,
  busy,
  canOpenHotPlayerPick,
  onOpenHotPlayerPick,
  hotPlayerPickReady,
  onReopenHotPlayerPicker,
  onOpenDraft,
  onReady,
}) => {
  const seconds = useSecondsLeft(draft);
  const me = draft.seatProgress.find((s) => s.seatIndex === mySeatIndex);

  if (hotPlayerPickReady || canOpenHotPlayerPick) {
    return (
      <div className="drf-panel">
        <Sparkles className="drf-panel-icon" aria-hidden="true" />
        <p>You found 5 Gold players</p>
        <button
          type="button"
          className="drf-main-btn is-live"
          onClick={hotPlayerPickReady ? onReopenHotPlayerPicker : onOpenHotPlayerPick}
        >
          Pick the Hot Player
        </button>
      </div>
    );
  }

  const clock = seconds === null ? '' : ` · ${seconds}s`;
  if (draft.phase === 'RESOLVING') {
    const myTurn = draft.myHand.length > 0;
    return (
      <div className="drf-panel">
        <strong>Draft {draft.roundNumber}{clock}</strong>
        <p>
          {myTurn
            ? `Click a drafted card below to swap on your pitch (${draft.myHand.length} left).`
            : `${waitingText(draft, seats)} · Use your abilities now`}
        </p>
      </div>
    );
  }
  if (draft.phase !== 'READY') {
    const myTurn = (me?.pickedCount ?? 0) < draft.maxPicks;
    return (
      <div className="drf-panel">
        <strong>Draft {draft.roundNumber}</strong>
        <p>{myTurn ? 'The draft is open' : `${waitingText(draft, seats)}${clock}`}</p>
        <button type="button" className={`drf-main-btn ${myTurn ? 'is-live' : ''}`} onClick={onOpenDraft}>
          Back to draft{clock}
        </button>
      </div>
    );
  }

  return (
    <div className="drf-panel">
      <strong>Draft {draft.roundNumber + 1}</strong>
      <p>
        {me?.isReady
          ? `${waitingText(draft, seats)}${clock}`
          : seconds !== null
          ? `Rivals are ready. Starts in ${seconds}s`
          : 'Use your abilities and power cards first'}
      </p>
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
          'Ready to draft'
        )}
      </button>
    </div>
  );
};

/** Asked once, before the first draft. Later rounds use the button in the side panel. */
export const DraftReadyPrompt: React.FC<{ onReady: () => void; onViewSquad: () => void }> = ({
  onReady,
  onViewSquad,
}) => (
  <Modal
    ariaLabel="Ready to draft?"
    size="sm"
    zLayer="overlay"
    title="Ready to draft?"
    closeOnBackdrop={false}
    onClose={onViewSquad}
    panelClassName="drf-ask"
    footer={
      <div className="flex justify-end gap-3">
        <Button variant="secondary" size="md" leftIcon={<Eye />} onClick={onViewSquad}>
          See squad
        </Button>
        <Button variant="gold" size="md" onClick={onReady}>
          Ready
        </Button>
      </div>
    }
  >
    <ol className="drf-steps">
      <li>
        <b>{DRAFT_TIMES.clues}s</b> Look at the clues
      </li>
      <li>
        <b>{DRAFT_TIMES.pick}s</b> Pick {DRAFT_PICKS_PER_PLAYER} players before your rivals do
      </li>
      <li>
        <b>{DRAFT_TIMES.resolve}s</b> Add them to your squad or discard them
      </li>
    </ol>
  </Modal>
);

interface MysteryDraftPageProps {
  draft: MysteryDraftSnapshot;
  seats: RoomSeatInfo[];
  mySeatIndex: number;
  myPitchSlots: Record<string, PlayerCard | null>;
  myShield: MysteryShieldSnapshot | null;
  specialCard: PlayerCard | null;
  /** What to look for, in a few words. */
  goal: string;
  image: string;
  serverError: string | null;
  onViewSquad: () => void;
  onPickCard: (draftId: string, slotIndex: number) => void;
  onPlaceCard: (draftId: string, athleteId: string, slotKey: string) => void;
  onDiscardCard: (draftId: string, athleteId: string) => void;
}

/** The draft page: look at the clues, pick 3 players, then add each one to the squad or discard them. */
export const MysteryDraftPage: React.FC<MysteryDraftPageProps> = ({
  draft,
  seats,
  mySeatIndex,
  myPitchSlots,
  myShield,
  specialCard,
  goal,
  image,
  serverError,
  onViewSquad,
  onPickCard,
  onPlaceCard,
  onDiscardCard,
}) => {
  const cricket = useIsCricket();
  const positionLabel = usePositionLabel();
  const portalTarget = useGameCanvasPortalTarget();
  const seconds = useSecondsLeft(draft);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sentSlot, setSentSlot] = useState<number | null>(null);

  // The answer to a tap is here
  useEffect(() => setSentSlot(null), [draft.board, serverError]);

  const me = draft.seatProgress.find((s) => s.seatIndex === mySeatIndex);
  const picksLeft = draft.maxPicks - (me?.pickedCount ?? 0);
  const isResolving = draft.phase === 'RESOLVING';
  const canPick = draft.phase === 'PICKING' && picksLeft > 0;
  const selected = isResolving ? draft.myHand.find((c) => c.athleteId === selectedId) ?? null : null;
  const points = (card: PlayerCard) => getSinglePlayerCardBasePoints(card, specialCard?.athleteId);

  const places = selected
    ? Object.entries(myPitchSlots)
        .filter(
          ([slotKey, current]) =>
            slotKey.startsWith(`${selected.position}-`) &&
            fitsOverseasLimit(Object.values(myPitchSlots), current, selected)
        )
        .sort(([, a], [, b]) => (a ? points(a) : -1) - (b ? points(b) : -1))
    : [];

  const title =
    draft.phase === 'CLUES'
      ? 'Look at the clues'
      : draft.phase === 'PICKING'
      ? picksLeft > 0
        ? `Pick ${picksLeft} ${picksLeft === 1 ? 'player' : 'players'}`
        : 'All picked'
      : selected
      ? 'Who leaves?'
      : 'Add or discard';
  const hint = draft.isPaused
    ? 'The clock waits for an ability'
    : draft.phase === 'PICKING' && picksLeft === 0
    ? waitingText(draft, seats)
    : selected
    ? 'The player who leaves is out for the game'
    : isResolving
    ? 'Discarded players are out for the game'
    : goal;

  const myPicks = draft.board.filter((s) => s.claimedBySeatIndex === mySeatIndex);

  const content = (
    <div className="drf" role="dialog" aria-modal="true" aria-labelledby="drf-title">
      <img src={image} alt="" className="drf-backdrop" />
      <header className="drf-head">
        <div className="drf-round">
          <small>Draft</small>
          <b>{draft.roundNumber}</b>
        </div>
        <div className="drf-title">
          <h1 id="drf-title">{title}</h1>
          <p className={serverError ? 'is-error' : ''} role={serverError ? 'alert' : undefined}>
            {serverError ?? hint}
          </p>
        </div>
        {seconds !== null && (
          <div
            className={`drf-clock ${seconds <= 5 && !draft.isPaused ? 'is-ending' : ''}`}
            role="timer"
            aria-label={`${seconds} seconds left`}
          >
            {draft.isPaused ? <Hourglass aria-hidden="true" /> : <Timer aria-hidden="true" />}
            <b>{seconds}</b>
          </div>
        )}
      </header>

      {!isResolving ? (
        <CardBoard count={draft.board.length} label="Mystery cards">
          {draft.board.map((slot) => {
            const isMine = slot.claimedBySeatIndex === mySeatIndex;
            const isTaken = slot.claimedBySeatIndex !== null;
            const isOpen = canPick && !isTaken && sentSlot === null;
            return (
              <button
                key={`${draft.draftId}-${slot.slotIndex}`}
                type="button"
                disabled={!isOpen}
                onClick={() => {
                  setSentSlot(slot.slotIndex);
                  onPickCard(draft.draftId, slot.slotIndex);
                }}
                aria-label={`${slot.clue.clueLabel}: ${clueText(slot.clue, cricket)}${
                  isMine ? ', yours' : isTaken ? `, taken by ${slot.claimedByName}` : ''
                }`}
                className={`sb-mystery-card drf-card ${canPick && !isTaken ? 'is-pickable' : ''} ${
                  isMine ? 'is-mine' : isTaken ? 'is-taken' : ''
                }`}
              >
                <ClueFace clue={slot.clue} />
                {isTaken && <span className="drf-tag">{isMine ? 'Yours' : slot.claimedByName}</span>}
              </button>
            );
          })}
        </CardBoard>
      ) : selected ? (
        <CardBoard key="places" count={places.length + 1} extraHeight={34} label={`Who leaves for ${selected.name}?`}>
          <div className="drf-cell is-new">
            <PlayerTradingCard
              card={selected}
              isTeammate={isSpecialPlayerTeammate(selected, specialCard)}
              pointsOverride={points(selected)}
              disableInspect
            />
            <span className="drf-note">New player</span>
          </div>
          {places.map(([slotKey, current]) => {
            const gain = points(selected) - (current ? points(current) : 0);
            const losesShield = Boolean(myShield?.active && myShield.shieldedSlotKey === slotKey);
            return (
              <button
                key={slotKey}
                type="button"
                className="drf-cell drf-place"
                aria-label={`Replace ${current?.name ?? 'the empty place'}, ${gain} points`}
                onClick={() => {
                  onPlaceCard(draft.draftId, selected.athleteId, slotKey);
                  setSelectedId(null);
                }}
              >
                {current ? (
                  <PlayerTradingCard
                    card={current}
                    isTeammate={isSpecialPlayerTeammate(current, specialCard)}
                    pointsOverride={points(current)}
                    disableInspect
                  />
                ) : (
                  <span className="drf-empty">{positionLabel(selected.position)}</span>
                )}
                <span className={`drf-note ${gain > 0 ? 'is-up' : gain < 0 ? 'is-down' : ''}`}>
                  {losesShield && <Shield aria-label="You lose your Shield" />}
                  {gain > 0 ? `+${gain}` : gain} pts
                </span>
              </button>
            );
          })}
        </CardBoard>
      ) : (
        <CardBoard key="hand" count={draft.myHand.length} extraHeight={52} label="Your new players">
          {draft.myHand.map((card) => {
            const fits = canEnterSquad(myPitchSlots, card);
            return (
              <div key={card.athleteId} className="drf-cell">
                <PlayerTradingCard
                  card={card}
                  isTeammate={isSpecialPlayerTeammate(card, specialCard)}
                  pointsOverride={points(card)}
                />
                <div className="drf-actions">
                  <button
                    type="button"
                    className="drf-add"
                    disabled={!fits || draft.isPaused}
                    onClick={() => setSelectedId(card.athleteId)}
                  >
                    <ArrowLeftRight aria-hidden="true" />
                    {fits ? 'Add' : 'No place'}
                  </button>
                  <button
                    type="button"
                    className="drf-discard"
                    disabled={draft.isPaused}
                    aria-label={`Discard ${card.name}`}
                    onClick={() => onDiscardCard(draft.draftId, card.athleteId)}
                  >
                    <Trash2 aria-hidden="true" />
                    <span>Discard</span>
                  </button>
                </div>
              </div>
            );
          })}
        </CardBoard>
      )}

      <footer className="drf-foot">
        {isResolving ? (
          selected ? (
            <button type="button" className="drf-foot-btn" onClick={() => setSelectedId(null)}>
              <Undo2 aria-hidden="true" /> Back
            </button>
          ) : (
            <span />
          )
        ) : (
          <ol className="drf-picks" aria-label={`${myPicks.length} of ${draft.maxPicks} picked`}>
            {Array.from({ length: draft.maxPicks }, (_, i) => (
              <li key={i} className={myPicks[i] ? 'is-full' : ''}>
                {myPicks[i] ? clueText(myPicks[i].clue, cricket, true) : i + 1}
              </li>
            ))}
          </ol>
        )}
        <ul className="drf-rivals">
          {draft.seatProgress
            .filter((s) => s.seatIndex !== mySeatIndex)
            .map((s) => {
              const isDone = isResolving ? s.handRemaining === 0 : s.pickedCount >= s.maxPicks;
              return (
                <li key={s.seatIndex} className={isDone ? 'is-done' : ''}>
                  <span>{seats.find((seat) => seat.seatIndex === s.seatIndex)?.displayName}</span>
                  {isDone ? (
                    <Check aria-label="done" />
                  ) : (
                    <b>{isResolving ? s.handRemaining : `${s.pickedCount}/${s.maxPicks}`}</b>
                  )}
                </li>
              );
            })}
        </ul>
        <button type="button" className="drf-foot-btn" onClick={onViewSquad}>
          <Eye aria-hidden="true" /> See squad
        </button>
      </footer>
    </div>
  );
  return portalTarget ? createPortal(content, portalTarget) : content;
};
