import React, { useId } from 'react';
import { ArrowRight, Check, Lock } from 'lucide-react';
import type { PlayerCard } from '../data/gddData';
import { PlayerTradingCard } from './PlayerTradingCard';
import { Stage, place } from './ui';

/** Pieces shared by the full-screen Transfer Roulette and Snatch pages. Positions are board pixels (see ui/Stage.tsx). */
const ART = '/assets/squadbreak';
const CARD_RATIO = 5 / 7;

/** Laptop and phone boards: card area top and height, side margin, then the button row. */
const BOARDS = {
  laptop: { width: 1280, margin: 40, top: 146, height: 430, label: 26, buttonTop: 636, buttonHeight: 64, buttonText: 26 },
  phone: { width: 844, margin: 16, top: 76, height: 242, label: 15, buttonTop: 340, buttonHeight: 40, buttonText: 16 },
};
export type Board = (typeof BOARDS)['laptop'];

export type Box = [x: number, y: number, w: number, h: number, font?: number];

/** Places a block from the same formula on both boards. */
export const onBoards = (box: (board: Board, laptop: boolean) => Box): React.CSSProperties =>
  place(box(BOARDS.laptop, true), box(BOARDS.phone, false));

/** `count` cards in one centred row. */
export const cardRow = (count: number, index: number, laptop: boolean, board: Board, ratio = CARD_RATIO): Box => {
  const gap = laptop ? 52 : 34;
  const width = Math.min(board.height * ratio, (board.width - 2 * board.margin - (count - 1) * gap) / count);
  const height = width / ratio;
  const left = (board.width - count * width - (count - 1) * gap) / 2;
  return [left + index * (width + gap), board.top + (board.height - height) / 2, width, height];
};

interface AbilityStageProps {
  tone: 'gold' | 'red' | 'blue' | 'grey';
  title: string;
  image?: string;
  children: React.ReactNode;
}

export const AbilityStage: React.FC<AbilityStageProps> = ({
  tone,
  title,
  image = `${ART}/stadium-night.jpg`,
  children,
}) => (
  <Stage overlay label={title} image={image} shadeClass="abl-shade" className={`abl abl--${tone}`}>
    {children}
    <h1 className="abl-title" aria-live="polite">
      {title}
    </h1>
  </Stage>
);

/** Pill in a top corner. */
export const CornerPill: React.FC<{ side: 'left' | 'right'; label?: string; onClick?: () => void; children: React.ReactNode }> = ({
  side,
  label,
  onClick,
  children,
}) =>
  onClick ? (
    <button type="button" className={`abl-pill abl-pill--${side}`} aria-label={label} title={label} onClick={onClick}>
      {children}
    </button>
  ) : (
    <div className={`abl-pill abl-pill--${side}`} aria-label={label}>
      {children}
    </div>
  );

/** One or two buttons centred under the cards. */
export const AbilityActions: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div
    className="sbp-b abl-actions"
    style={onBoards((b) => [b.margin, b.buttonTop, b.width - 2 * b.margin, b.buttonHeight, b.buttonText])}
  >
    {children}
  </div>
);

/** Face-down gold and blue Transfer Roulette card. Fills its box. */
export const RouletteCardBack: React.FC<{ footer: string }> = ({ footer }) => (
  <span className="abl-back" aria-hidden="true">
    <span className="abl-back-face">
      <span className="abl-back-line" />
      <img src="/assets/aistudio/image_4fc29623.png" alt="" />
      <b>TRANSFER</b>
      <em>{footer}</em>
    </span>
  </span>
);

export const Claws: React.FC = () => {
  const id = useId();
  return (
    <svg className="abl-claws" viewBox="0 0 286 406" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE08A" />
          <stop offset="1" stopColor="#FF3B57" stopOpacity=".2" />
        </linearGradient>
      </defs>
      <g fill={`url(#${id})`}>
        <path d="M112 -10C92 90 60 190 6 330C46 214 74 110 84 -10Z" />
        <path d="M196 -10C172 120 128 262 52 430C108 280 146 130 164 -10Z" />
        <path d="M280 -10C262 110 216 262 128 430C188 284 232 130 250 -10Z" />
      </g>
    </svg>
  );
};

export const Crosshairs: React.FC<{ className?: string; strokeWidth?: number; style?: React.CSSProperties }> = ({
  className = '',
  strokeWidth = 1.6,
  style,
}) => (
  <svg
    className={`abl-cross ${className}`}
    style={style}
    viewBox="0 0 100 100"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    aria-hidden="true"
  >
    <circle cx="50" cy="50" r="40" />
    <circle cx="50" cy="50" r="27" strokeDasharray="6 5" />
    <path d="M50 2v20M50 78v20M2 50h20M78 50h20" />
  </svg>
);

/** Face-down red Snatch card. Fills its box. */
export const SnatchCardBack: React.FC<{ footer?: string }> = ({ footer }) => (
  <span className="abl-back abl-back--snatch" aria-hidden="true">
    <span className="abl-back-face">
      <Claws />
      <Crosshairs className="abl-back-ring" />
      <span className="abl-back-line" />
      <img src="/assets/aistudio/image_4fc29623.png" alt="" />
      <b>SNATCH</b>
      {footer && <em>{footer}</em>}
    </span>
  </span>
);

export interface LeavingChoice {
  slotKey: string;
  card: PlayerCard;
  label: string;
  isTeammate: boolean;
  locked?: boolean;
}

interface WhoLeavesProps {
  incoming: PlayerCard;
  incomingIsTeammate: boolean;
  incomingLabel: string;
  choices: LeavingChoice[];
  selectedSlotKey: string;
  disabled: boolean;
  onSelect: (slotKey: string) => void;
}

/** "Who leaves?": the new card on the left, my players in the same position on the right. */
export const WhoLeaves: React.FC<WhoLeavesProps> = ({
  incoming,
  incomingIsTeammate,
  incomingLabel,
  choices,
  selectedSlotKey,
  disabled,
  onSelect,
}) => {
  const count = Math.max(1, choices.length);
  // An NBA player can go in most places, so a long list goes on two lines
  const lines = count > 6 ? 2 : 1;
  const perLine = Math.ceil(count / lines);
  const layout = (b: Board, laptop: boolean) => {
    const top = laptop ? b.top : 66;
    const height = laptop ? b.height : 258;
    const cardH = height * 0.86;
    const cardW = cardH * CARD_RATIO;
    const cardY = top + (height - cardH) / 2 - (laptop ? 8 : 6);
    const arrow = laptop ? 60 : 34;
    const arrowX = b.margin + cardW + (laptop ? 24 : 14);
    const panelX = arrowX + arrow + (laptop ? 20 : 12);
    const panelW = b.width - b.margin - panelX;
    const label = laptop ? 24 : 14;
    const gap = perLine < 4 ? (laptop ? 26 : 16) : laptop ? 18 : 11;
    const choiceW = Math.min(
      (panelW - 2 * label - (perLine - 1) * gap) / perLine,
      (lines === 1 ? height * 0.72 : height / 2 - label * 2.2) * CARD_RATIO
    );
    const choiceH = choiceW / CARD_RATIO;
    return { top, height, cardH, cardW, cardY, arrow, arrowX, panelX, panelW, label, gap, choiceW, choiceH };
  };

  return (
    <>
      <div
        className="sbp-b abl-new-card"
        style={onBoards((b, laptop) => {
          const l = layout(b, laptop);
          return [b.margin + 6, l.cardY, l.cardW, l.cardH];
        })}
      >
        <PlayerTradingCard card={incoming} isTeammate={incomingIsTeammate} disableInspect />
      </div>
      <p
        className={`sbp-b abl-label ${incomingIsTeammate ? 'is-hot' : ''}`}
        style={onBoards((b, laptop) => {
          const l = layout(b, laptop);
          return [b.margin - 10, l.cardY + l.cardH + (laptop ? 12 : 6), l.cardW + 32, b.label * 1.2, b.label];
        })}
      >
        {incomingLabel}
      </p>
      <ArrowRight
        className="sbp-b abl-arrow"
        aria-hidden="true"
        style={onBoards((b, laptop) => {
          const l = layout(b, laptop);
          return [l.arrowX, l.cardY + (l.cardH - l.arrow) / 2, l.arrow, l.arrow];
        })}
      />
      <div
        className="sbp-b abl-panel"
        style={onBoards((b, laptop) => {
          const l = layout(b, laptop);
          return [l.panelX, l.top, l.panelW, l.height];
        })}
      />
      <div role="radiogroup" aria-label="Who leaves?">
        {choices.map((choice, i) => {
          const selected = choice.slotKey === selectedSlotKey;
          return (
            <button
              key={choice.slotKey}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${choice.card.name}, ${choice.label}`}
              disabled={disabled || choice.locked}
              className={`sbp-b abl-choice ${choice.locked ? 'is-locked' : ''}`}
              onClick={() => onSelect(choice.slotKey)}
              style={onBoards((b, laptop) => {
                const l = layout(b, laptop);
                const line = Math.floor(i / perLine);
                const onLine = Math.min(perLine, count - line * perLine);
                const left = l.panelX + (l.panelW - onLine * l.choiceW - (onLine - 1) * l.gap) / 2;
                const lineH = l.height / lines;
                const top = l.top + line * lineH + (lineH - l.choiceH - l.label * 1.7) / 2;
                return [left + (i % perLine) * (l.choiceW + l.gap), top, l.choiceW, l.choiceH, l.label];
              })}
            >
              <span className="abl-choice-card">
                <PlayerTradingCard card={choice.card} isTeammate={choice.isTeammate} pitchSize disableInspect />
              </span>
              {choice.locked && (
                <span className="abl-lock">
                  <Lock aria-hidden="true" />
                </span>
              )}
              <span className="abl-choice-label">{choice.label}</span>
            </button>
          );
        })}
      </div>
    </>
  );
};

export const ConfirmButton: React.FC<{ tone: 'gold' | 'red'; disabled: boolean; onClick: () => void; children: React.ReactNode }> = ({
  tone,
  disabled,
  onClick,
  children,
}) => (
  <button type="button" className={`abl-btn abl-btn--${tone} abl-btn--wide`} disabled={disabled} onClick={onClick}>
    <Check strokeWidth={3} aria-hidden="true" />
    <span>{children}</span>
  </button>
);
