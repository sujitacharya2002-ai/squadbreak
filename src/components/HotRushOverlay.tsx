import React from 'react';
import { createPortal } from 'react-dom';
import type { PlayerCard, Position } from '../data/gddData';
import type {
  HotRushCardSnapshot,
  HotRushEventSnapshot,
  HotRushParticipantStatus,
  RoomSeatInfo,
} from '../types/multiplayer';
import { extractSlotPositionFromKey } from '../engine/objectiveValidators';
import { formatClock, useServerNow } from '../hooks/useServerNow';
import { useGameCanvasPortalTarget } from './GameViewport';
import { HotRushFlame } from './HotRushFlame';
import { PlayerTradingCard, splitCardDisplayName } from './PlayerTradingCard';

interface HotRushOverlayProps {
  event: HotRushEventSnapshot;
  serverNow: number;
  myPitchSlots: Record<string, PlayerCard | null>;
  mySeatIndex: number;
  seats: RoomSeatInfo[];
  onClaimCard: (eventId: string, cardId: string) => void;
  onAssignSlot: (eventId: string, slotKey: string) => void;
  onRejectCard: (eventId: string) => void;
  onSkip: (eventId: string) => void;
}

const POSITION_CODE: Record<Position, string> = { GK: 'GK', DEF: 'DEF', MID: 'MID', ATK: 'ATT' };
const POSITION_NAME: Record<Position, string> = {
  GK: 'keeper',
  DEF: 'defender',
  MID: 'midfielder',
  ATK: 'attacker',
};
const STATUS_LABEL: Record<HotRushParticipantStatus, string> = {
  PENDING: 'Picking',
  CLAIMED: 'Picking',
  SIGNED: 'Signed',
  SKIPPED: 'Skipped',
};

const cardCount = (n: number) => ({ '--rush-n': Math.max(1, n) }) as React.CSSProperties;

const MysteryCard: React.FC<{ item: HotRushCardSnapshot; disabled: boolean; onPick: () => void }> = ({
  item,
  disabled,
  onPick,
}) => {
  const taken = item.claimedBySeat !== null;
  const code = POSITION_CODE[item.position];
  return (
    <li>
      <button
        type="button"
        className={`sb-rush-mystery sb-rush-mystery--${item.position.toLowerCase()} ${taken ? 'is-taken' : ''}`}
        disabled={disabled || taken}
        aria-label={
          taken ? `${code} card taken by ${item.claimedByName ?? 'another manager'}` : `Pick mystery ${code} card`
        }
        onClick={onPick}
      >
        <span className="sb-rush-mystery-top">
          {code}
          <HotRushFlame />
        </span>
        <span className="sb-rush-mystery-mark">?</span>
        <span className="sb-rush-mystery-foot">{taken ? 'Taken' : 'Pick card'}</span>
      </button>
      {taken && <p className="truncate">{item.claimedByName}</p>}
    </li>
  );
};

/** Full-screen Hot Rush: pick a mystery teammate, swap it into the squad, then wait for the others. */
export const HotRushOverlay: React.FC<HotRushOverlayProps> = ({
  event,
  serverNow,
  myPitchSlots,
  mySeatIndex,
  seats,
  onClaimCard,
  onAssignSlot,
  onRejectCard,
  onSkip,
}) => {
  const now = useServerNow(serverNow, 100);
  const portalTarget = useGameCanvasPortalTarget();

  const remainingMs = Math.max(0, event.expiresAt - now);
  const timeUp = remainingMs === 0;
  const myCard = event.cards.find((c) => c.cardId === event.myClaimedCardId)?.revealedCard ?? null;

  let subtitle: string;
  let body: React.ReactNode;
  let action: React.ReactNode = null;

  if (event.myStatus === 'CLAIMED' && myCard) {
    const slots = Object.entries(myPitchSlots)
      .filter(([slotKey]) => extractSlotPositionFromKey(slotKey) === myCard.position)
      .sort(([a], [b]) => a.localeCompare(b));
    subtitle = 'You got a teammate';
    body = (
      <div className="sb-rush-swap">
        <div className="sb-rush-new-card sb-rush-new-card--blue">
          <PlayerTradingCard card={myCard} isTeammate disableInspect />
        </div>
        <svg
          viewBox="0 0 24 24"
          className="sb-rush-arrow"
          fill="none"
          stroke="#FACC15"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 12h15M13 6l6 6-6 6" />
        </svg>
        <section className="sb-ft-panel">
          <h2>Tap {myCard.position === 'GK' ? 'your' : myCard.position === 'ATK' ? 'an' : 'a'} {POSITION_NAME[myCard.position]} to swap</h2>
          <ul style={cardCount(slots.length)}>
            {slots.map(([slotKey, current]) => (
              <li key={slotKey}>
                {current ? (
                  <PlayerTradingCard
                    card={current}
                    pitchSize
                    disableInspect
                    disabled={timeUp}
                    onClick={() => onAssignSlot(event.eventId, slotKey)}
                  />
                ) : (
                  <button
                    type="button"
                    className="sb-rush-empty"
                    disabled={timeUp}
                    onClick={() => onAssignSlot(event.eventId, slotKey)}
                  >
                    Empty
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    );
    action = (
      <button
        type="button"
        className="sb-ft-btn sb-ft-btn--blue"
        disabled={timeUp}
        onClick={() => onRejectCard(event.eventId)}
      >
        Return card
      </button>
    );
  } else if (event.myStatus === 'SIGNED' || event.myStatus === 'SKIPPED') {
    const signedCard = event.myStatus === 'SIGNED' ? myCard : null;
    const me = seats.filter((s) => s.seatIndex === mySeatIndex);
    const ordered = [...me, ...seats.filter((s) => s.seatIndex !== mySeatIndex)];
    subtitle = signedCard
      ? `${splitCardDisplayName(signedCard.name).mainLine} joins your squad`
      : event.myStatus === 'SIGNED'
      ? 'New teammate signed'
      : 'You skipped this one';
    body = (
      <div className={`sb-rush-done ${signedCard ? '' : 'sb-rush-done--no-card'}`}>
        {[0, 1].map((side) => (
          <ul key={side}>
            {ordered
              .filter((_, index) => index % 2 === side)
              .map((seat) => {
                const status = event.participantState[seat.seatIndex] ?? 'PENDING';
                const isMe = seat.seatIndex === mySeatIndex;
                return (
                  <li key={seat.seatIndex} className={isMe ? 'is-me' : ''}>
                    <span className="truncate">{isMe ? 'You' : seat.displayName}</span>
                    <strong data-status={status}>{STATUS_LABEL[status]}</strong>
                  </li>
                );
              })}
          </ul>
        ))}
        {signedCard && (
          <div className="sb-rush-new-card sb-rush-new-card--gold">
            <PlayerTradingCard card={signedCard} isTeammate disableInspect />
          </div>
        )}
      </div>
    );
  } else {
    const canPick = event.myStatus === 'PENDING' && !timeUp;
    subtitle = 'Pick one mystery teammate';
    body = (
      <ul className="sb-rush-cards" style={cardCount(event.cards.length)}>
        {event.cards.map((item) => (
          <MysteryCard
            key={item.cardId}
            item={item}
            disabled={!canPick}
            onPick={() => onClaimCard(event.eventId, item.cardId)}
          />
        ))}
      </ul>
    );
    action = (
      <button
        type="button"
        className="sb-ft-btn sb-ft-btn--blue"
        disabled={!canPick}
        onClick={() => onSkip(event.eventId)}
      >
        Skip
      </button>
    );
  }

  const content = (
    <div
      className="sb-fulltime sb-fulltime--won sb-rush"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sb-rush-heading"
    >
      <img src="/assets/aistudio/image_c83a11fa.png" alt="" className="sb-ft-backdrop" />
      <div className="sb-ft-board sb-rush-board">
        <header>
          <h1 id="sb-rush-heading">Hot Rush</h1>
          <p aria-live="polite">{subtitle}</p>
          <div className="sb-rush-clock" role="timer">
            <HotRushFlame />
            <span>{formatClock(remainingMs)}</span>
          </div>
        </header>
        <div className="sb-rush-track" aria-hidden="true">
          <i style={{ width: `${Math.min(100, (remainingMs / Math.max(1000, event.durationMs)) * 100).toFixed(1)}%` }} />
        </div>
        <main key={event.myStatus}>{body}</main>
        <footer>{action}</footer>
      </div>
    </div>
  );
  return portalTarget ? createPortal(content, portalTarget) : content;
};
