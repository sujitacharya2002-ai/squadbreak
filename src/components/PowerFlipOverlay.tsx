import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { RefreshCw, X } from 'lucide-react';
import { CRICKET_ROLES } from '../data/cricketConfig';
import { CRICKET_ROLE_BY_POSITION, fitsOverseasLimit } from '../data/cricketMatch';
import type { PlayerCard, Position } from '../data/gddData';
import { extractSlotPositionFromKey } from '../engine/objectiveValidators';
import type { HotRushStatus } from '../types/multiplayer';
import {
  AbilityActions,
  AbilityStage,
  ConfirmButton,
  CornerPill,
  onBoards,
  type Board,
  type Box,
} from './AbilityStage';
import { useGameCanvasPortalTarget } from './GameViewport';
import { useIsCricket } from './MatchSport';
import { PlayerTradingCard, splitCardDisplayName } from './PlayerTradingCard';

export interface PowerFlipChoice {
  powerId: string;
  title: string;
  categoryLabel: string;
  cardNode: React.ReactNode;
}

export interface PowerFlipDealtEvent {
  eventId: string;
  status: HotRushStatus;
  flippedPowerTitle: string;
  myCard: PlayerCard | null;
}

interface PowerFlipOverlayProps {
  /** Eligible active/ready power cards that can be permanently sacrificed. */
  choices: PowerFlipChoice[];
  /** Present once the server has flipped the power card and dealt a Hot teammate. */
  event: PowerFlipDealtEvent | null;
  myPitchSlots: Record<string, PlayerCard | null>;
  /** Explicit slot keys for NBA/NFL; Soccer and Cricket derive matching positions from the card. */
  slotKeys?: readonly string[];
  image?: string;
  serverError: string | null;
  onTriggerFlip: (powerId: string) => void;
  onAssignSlot: (eventId: string, slotKey: string) => void;
  onRejectCard: (eventId: string) => void;
  onClosePicker: () => void;
}

const POSITION_NAME: Record<Position, string> = {
  GK: 'keeper',
  DEF: 'defender',
  MID: 'midfielder',
  ATK: 'attacker',
};

const cardLines = (n: number) => {
  const lines = n > 6 ? 2 : 1;
  return {
    '--rush-n': Math.max(1, Math.ceil(n / lines)),
    '--rush-lines': lines,
    flexWrap: lines > 1 ? 'wrap' : undefined,
  } as React.CSSProperties;
};

const powerPickBox = (count: number, index: number, laptop: boolean, board: Board): Box => {
  const ratio = 5 / 7;
  const gap = count > 5 ? (laptop ? 26 : 16) : laptop ? 44 : 28;
  const areaTop = laptop ? 158 : 74;
  const areaHeight = laptop ? 378 : 228;
  const width = Math.min(areaHeight * ratio, (board.width - 2 * board.margin - (count - 1) * gap) / Math.max(1, count));
  const height = width / ratio;
  const left = (board.width - count * width - (count - 1) * gap) / 2;
  return [left + index * (width + gap), areaTop + (areaHeight - height) / 2, width, height];
};

/** Two-stage Power Flip modal: pick a power card to sacrifice, then place or return the dealt Hot teammate. */
export const PowerFlipOverlay: React.FC<PowerFlipOverlayProps> = ({
  choices,
  event,
  myPitchSlots,
  slotKeys,
  image = '/assets/squadbreak/stadium-night.jpg',
  serverError,
  onTriggerFlip,
  onAssignSlot,
  onRejectCard,
  onClosePicker,
}) => {
  const cricket = useIsCricket();
  const portalTarget = useGameCanvasPortalTarget();
  const [selectedPowerId, setSelectedPowerId] = useState<string>(choices[0]?.powerId ?? '');
  const [submitting, setSubmitting] = useState(false);

  const activeChoice = choices.find((c) => c.powerId === selectedPowerId) ?? choices[0] ?? null;
  const showingEvent = Boolean(event?.myCard && event.status !== 'RETURNED');

  useEffect(() => {
    if (serverError || showingEvent) setSubmitting(false);
  }, [serverError, showingEvent]);

  useEffect(() => {
    if (showingEvent) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClosePicker();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showingEvent, onClosePicker]);

  if (showingEvent && event?.myCard) {
    const { myCard } = event;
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
      subtitle = `${event.flippedPowerTitle} flipped · ${splitCardDisplayName(myCard.name).mainLine} is your new teammate`;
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
        aria-labelledby="sb-flip-heading"
      >
        <img src={image} alt="" referrerPolicy="no-referrer" className="sb-ft-backdrop" />
        <div className="sb-ft-board sb-rush-board">
          <header>
            <h1 id="sb-flip-heading">Power Flip</h1>
            <p aria-live="polite">{subtitle}</p>
          </header>
          <main key={event.status}>{body}</main>
          <footer>{action}</footer>
        </div>
      </div>
    );
    return portalTarget ? createPortal(content, portalTarget) : content;
  }

  return (
    <AbilityStage image={image} tone="gold" title="POWER FLIP">
      <CornerPill side="right" label="Close" onClick={onClosePicker}>
        <X aria-hidden="true" />
      </CornerPill>

      <p
        className="sbp-b abl-label is-hot"
        style={onBoards((b, laptop) => [b.margin, laptop ? 110 : 48, b.width - 2 * b.margin, 32, laptop ? 22 : 13])}
      >
        Sacrifice one active or ready power card permanently for a Hot teammate
      </p>

      <div role="radiogroup" aria-label="Power cards to flip">
        {choices.map((choice, i) => {
          const isSelected = activeChoice?.powerId === choice.powerId;
          return (
            <button
              key={choice.powerId}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={`Flip ${choice.title} (${choice.categoryLabel})`}
              disabled={submitting}
              onClick={() => setSelectedPowerId(choice.powerId)}
              className={`sbp-b abl-card-pick ${isSelected ? 'is-selected' : ''}`}
              style={onBoards((b, laptop) => powerPickBox(choices.length, i, laptop, b))}
            >
              <div className="relative w-full h-full">
                {choice.cardNode}
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-2 -left-2 z-30 w-8 h-8 rounded-full bg-emerald-400 text-slate-950 border-2 border-white shadow-[0_0_16px_rgba(16,185,129,0.85)] flex items-center justify-center"
                  >
                    <RefreshCw className="w-4 h-4" strokeWidth={2.8} />
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {choices.length === 0 && (
        <p
          className="sbp-b abl-label"
          style={onBoards((b, laptop) => [b.margin, laptop ? 340 : 180, b.width - 2 * b.margin, 32, laptop ? 22 : 14])}
        >
          No active Bonus or ready Trade power cards available to flip.
        </p>
      )}

      {activeChoice && !serverError && (
        <p
          className="sbp-b abl-label"
          style={onBoards((b, laptop) => [b.margin, laptop ? 566 : 308, b.width - 2 * b.margin, 28, laptop ? 20 : 12])}
        >
          {activeChoice.title} ({activeChoice.categoryLabel}) will be permanently removed this match
        </p>
      )}

      {serverError && (
        <p
          role="alert"
          className="sbp-b abl-label is-lost"
          style={onBoards((b, laptop) => [b.margin, laptop ? 566 : 308, b.width - 2 * b.margin, 28, laptop ? 20 : 12])}
        >
          {serverError}
        </p>
      )}

      <AbilityActions>
        <ConfirmButton
          tone="gold"
          disabled={submitting || !activeChoice}
          onClick={() => {
            if (!activeChoice) return;
            setSubmitting(true);
            onTriggerFlip(activeChoice.powerId);
          }}
        >
          <RefreshCw className="w-5 h-5" strokeWidth={2.6} aria-hidden="true" />
          <span>FLIP {activeChoice ? activeChoice.title.toUpperCase() : 'CARD'}</span>
        </ConfirmButton>
      </AbilityActions>
    </AbilityStage>
  );
};
