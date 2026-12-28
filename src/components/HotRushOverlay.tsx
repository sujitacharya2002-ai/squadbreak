import React from 'react';
import { createPortal } from 'react-dom';
import { CRICKET_ROLES } from '../data/cricketConfig';
import { CRICKET_ROLE_BY_POSITION, fitsOverseasLimit } from '../data/cricketMatch';
import type { PlayerCard, Position } from '../data/gddData';
import type { HotRushEventSnapshot } from '../types/multiplayer';
import { extractSlotPositionFromKey } from '../engine/objectiveValidators';
import { useGameCanvasPortalTarget } from './GameViewport';
import { useIsCricket } from './MatchSport';
import { PlayerTradingCard, splitCardDisplayName } from './PlayerTradingCard';

interface HotRushOverlayProps {
  event: Pick<HotRushEventSnapshot, 'eventId' | 'status' | 'myCard'>;
  myPitchSlots: Record<string, PlayerCard | null>;
  /** The places the card fits in the NBA and NFL. Soccer and cricket read them from the card. */
  slotKeys?: readonly string[];
  /** The arena behind the cards, instead of the soccer stadium */
  image?: string;
  onAssignSlot: (eventId: string, slotKey: string) => void;
  onRejectCard: (eventId: string) => void;
}

const POSITION_NAME: Record<Position, string> = {
  GK: 'keeper',
  DEF: 'defender',
  MID: 'midfielder',
  ATK: 'attacker',
};
/** How many cards stand on a line. An NBA squad can have ten, so more than six go on two lines. */
const cardLines = (n: number) => {
  const lines = n > 6 ? 2 : 1;
  return {
    '--rush-n': Math.max(1, Math.ceil(n / lines)),
    '--rush-lines': lines,
    flexWrap: lines > 1 ? 'wrap' : undefined,
  } as React.CSSProperties;
};

/** Full-screen Hot Rush: you are dealt a random Hot Player teammate, then swap it into the squad. */
export const HotRushOverlay: React.FC<HotRushOverlayProps> = ({
  event,
  myPitchSlots,
  slotKeys,
  image = '/assets/squadbreak/stadium-night.jpg',
  onAssignSlot,
  onRejectCard,
}) => {
  const cricket = useIsCricket();
  const portalTarget = useGameCanvasPortalTarget();
  const { myCard } = event;
  if (!myCard || event.status === 'RETURNED') return null;

  let subtitle: string;
  let body: React.ReactNode;
  let action: React.ReactNode = null;

  if (event.status === 'DEALT') {
    const slots = Object.entries(myPitchSlots)
      .filter(([slotKey, current]) =>
        slotKeys
          ? slotKeys.includes(slotKey)
          : extractSlotPositionFromKey(slotKey) === myCard.position &&
            fitsOverseasLimit(Object.values(myPitchSlots), current, myCard)
      )
      .sort(([a], [b]) => a.localeCompare(b));
    subtitle = `${splitCardDisplayName(myCard.name).mainLine} is your new teammate`;
    const positionName = cricket
      ? CRICKET_ROLES[CRICKET_ROLE_BY_POSITION[myCard.position]].label.toLowerCase()
      : POSITION_NAME[myCard.position];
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
          <h2>
            {slotKeys
              ? 'Tap a player to swap'
              : `Tap ${myCard.position === 'GK' ? 'your' : /^[aeiou]/.test(positionName) ? 'an' : 'a'} ${positionName} to swap`}
          </h2>
          <ul style={cardLines(slots.length)}>
            {slots.map(([slotKey, current]) => (
              <li key={slotKey}>
                {current ? (
                  <PlayerTradingCard
                    card={current}
                    pitchSize
                    disableInspect
                    onClick={() => onAssignSlot(event.eventId, slotKey)}
                  />
                ) : (
                  <button
                    type="button"
                    className="sb-rush-empty"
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
        onClick={() => onRejectCard(event.eventId)}
      >
        Return card
      </button>
    );
  } else {
    subtitle = `${splitCardDisplayName(myCard.name).mainLine} joins your squad`;
    body = (
      <div className="sb-rush-new-card sb-rush-new-card--gold mx-auto">
        <PlayerTradingCard card={myCard} isTeammate disableInspect />
      </div>
    );
  }

  const content = (
    <div
      className="sb-fulltime sb-fulltime--won sb-rush"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sb-rush-heading"
    >
      <img src={image} alt="" referrerPolicy="no-referrer" className="sb-ft-backdrop" />
      <div className="sb-ft-board sb-rush-board">
        <header>
          <h1 id="sb-rush-heading">Hot Rush</h1>
          <p aria-live="polite">{subtitle}</p>
        </header>
        <main key={event.status}>{body}</main>
        <footer>{action}</footer>
      </div>
    </div>
  );
  return portalTarget ? createPortal(content, portalTarget) : content;
};
