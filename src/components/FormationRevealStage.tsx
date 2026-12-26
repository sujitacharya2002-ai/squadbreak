import React, { useEffect } from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import type { FormationSpec, Position } from '../data/gddData';
import { getFormationVisualRows } from '../hooks/useAdaptiveArena';
import { DeckCardBack } from './DeckCardBack';
import { warmLeagueCatalog } from '../data/gddData';
import { preloadArenaAssets } from '../utils/arenaAssetPreload';
import { Stage, place } from './ui';

interface FormationRevealStageProps {
  league: string;
  modeLabel: string;
  formation: FormationSpec;
  /** Draw the midfield as one line (Mystery Mode) */
  fourLines?: boolean;
  revealed: boolean;
  isDrawing: boolean;
  deckCount: number;
  revealKey?: number | string;
  ctaLabel?: string;
  onDraw: () => void;
  onKickoff: () => void;
  onBack?: () => void;
  asOverlay?: boolean;
}

const ART = '/assets/squadbreak';

const POSITIONS: ReadonlyArray<{ key: Position; label: string; color: string }> = [
  { key: 'GK', label: 'GK', color: '#FACC15' },
  { key: 'DEF', label: 'DEF', color: '#38BDF8' },
  { key: 'MID', label: 'MID', color: '#B8743C' },
  { key: 'ATK', label: 'ATT', color: '#FF7A93' },
];
const COLOR_BY_POSITION = Object.fromEntries(POSITIONS.map((p) => [p.key, p.color])) as Record<Position, string>;

/** The pitch photo is 964x720; shirts follow its perspective, so rows get wider and larger toward the goal.
 *  Every formation fills the same band (first shirt's collar to the keeper's hem), which the left panel lines up with. */
const PITCH = { width: 964, height: 720, centerX: 482, bandTop: 203, bandBottom: 621 };
/** Shirt outline above and below its row line, as a share of the shirt size. */
const COLLAR = 0.415;
const HEM = 0.425;

function layoutShirts(formation: FormationSpec, fourLines: boolean) {
  const rows = getFormationVisualRows(formation, fourLines);
  const maxSize = ((PITCH.bandBottom - PITCH.bandTop) / rows.length) * 1.02;
  const topRowY = PITCH.bandTop + Math.min(76, maxSize) * COLLAR;
  const goalRowY = PITCH.bandBottom - Math.min(100, maxSize) * HEM;
  return rows.flatMap((row, rowIndex) => {
    const depth = rowIndex / Math.max(1, rows.length - 1);
    const y = topRowY + (goalRowY - topRowY) * (0.9 * depth + 0.1 * depth * depth);
    const count = row.indices.length;
    const halfWidth = 150 + (y - topRowY) * 0.69;
    const spacing = count > 1 ? Math.min(200, (halfWidth * 2) / (count - 1)) : 0;
    const size = Math.min(76 + 24 * depth, maxSize, spacing ? spacing * 0.94 : Infinity);
    return row.indices.map((slot, i) => ({
      key: `${row.key}-${slot}`,
      label: row.label,
      color: COLOR_BY_POSITION[row.pos],
      delayMs: 140 + rowIndex * 65 + i * 35,
      left: ((PITCH.centerX + (i - (count - 1) / 2) * spacing - size / 2) / PITCH.width) * 100,
      top: ((y - size * 0.45) / PITCH.height) * 100,
      width: (size / PITCH.width) * 100,
    }));
  });
}

const DECK_FAN = [
  { x: -21, y: 5, turn: -13 },
  { x: 21, y: 5, turn: 13 },
  { x: -11, y: 2, turn: -6.5 },
  { x: 11, y: 2, turn: 6.5 },
];

export const FormationRevealStage: React.FC<FormationRevealStageProps> = ({
  league,
  modeLabel,
  formation,
  fourLines = false,
  revealed,
  isDrawing,
  deckCount,
  revealKey,
  ctaLabel = 'START',
  onDraw,
  onKickoff,
  onBack,
  asOverlay = false,
}) => {
  useEffect(() => {
    preloadArenaAssets();
    warmLeagueCatalog(league);
  }, [league]);

  const kicker = `${modeLabel}, ${league}`;
  const backButton = onBack && (
    <button
      type="button"
      className="sbp-b sbp-btn"
      style={place([64, 32, 110, 44, 16], [24, 8, 92, 44, 14])}
      onClick={onBack}
    >
      <ArrowLeft />
      Back
    </button>
  );

  if (!revealed) {
    return (
      <Stage
        overlay={asOverlay}
        label="Draw your formation"
        image={`${ART}/stadium-night.jpg`}
        shadeClass="sbp-draw-shade"
      >
        {backButton}
        <p className="sbp-b sbp-kicker" style={place([64, 229, 520, undefined, 24], [24, 108, 340, undefined, 16])}>
          {kicker}
        </p>
        <h1 className="sbp-b sbp-title" style={place([64, 260, 560, undefined, 96], [24, 130, 380, undefined, 60])}>
          Draw your
          <br />
          formation
        </h1>
        <button
          type="button"
          onClick={onDraw}
          disabled={isDrawing}
          aria-label="Draw your formation card from the deck"
          className="sbp-b sbp-deck"
          style={place([750, 149, 300, 422], [528, 77, 168, 236])}
        >
          {DECK_FAN.map((card, i) => (
            <span
              key={card.turn}
              aria-hidden="true"
              style={{ transform: `translate(${card.x}%, ${card.y}%) rotate(${isDrawing ? card.turn * 1.8 : card.turn}deg)` }}
              className={isDrawing && i > 1 ? (card.turn < 0 ? 'animate-deck-riffle-left' : 'animate-deck-riffle-right') : ''}
            >
              <DeckCardBack variant="HIDDEN" subtitle="FORMATIONS" footerText="" />
            </span>
          ))}
          <span className={isDrawing ? 'scale-105' : ''}>
            <DeckCardBack
              variant="HIDDEN"
              count={deckCount}
              subtitle="FORMATIONS"
              footerText={isDrawing ? 'DRAWING...' : 'TAP TO REVEAL'}
              glow
            />
          </span>
        </button>
      </Stage>
    );
  }

  return (
    <Stage key={revealKey} overlay={asOverlay} label="Your formation">
      <div className="sbp-b sbp-pitch" style={place([386, 0, 964, 720], [242, -60, 602, 450])}>
        <img src={`${ART}/pitch-night.jpg`} alt="" />
        {layoutShirts(formation, fourLines).map((shirt) => (
          <span
            key={shirt.key}
            className="sbp-shirt animate-pitch-dot"
            style={{
              left: `${shirt.left}%`,
              top: `${shirt.top}%`,
              width: `${shirt.width}%`,
              animationDelay: `${shirt.delayMs}ms`,
            }}
          >
            <svg viewBox="0 0 100 90" role="img" aria-label={shirt.label}>
              <path
                d="M32 5L12 13L2 36L18 44L22 38V86H78V38L82 44L98 36L88 13L68 5C62 15 38 15 32 5Z"
                fill={shirt.color}
                stroke="#fff"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <text x="50" y="55" textAnchor="middle" fontSize="26" fontWeight="800" fontFamily="Outfit, sans-serif" fill="#04102E">
                {shirt.label}
              </text>
            </svg>
          </span>
        ))}
      </div>

      {backButton}
      <p className="sbp-b sbp-kicker" style={place([64, 200, 460, undefined, 17], [24, 64, 300, undefined, 13])}>
        {kicker}
      </p>
      <h1
        className="sbp-b sbp-title !leading-none whitespace-nowrap"
        style={
          formation.code.length > 5
            ? place([64, 238, 460, undefined, 104], [24, 90, 300, undefined, 62])
            : place([64, 230, 460, undefined, 128], [24, 82, 300, undefined, 76])
        }
      >
        {formation.code}
      </h1>
      <p
        className="sbp-b sbp-label text-[#C3D3F5]"
        style={place([64, 366, 420, undefined, 20], [24, 160, 290, undefined, 18])}
      >
        {formation.name}
      </p>
      <div className="sbp-b sbp-row" style={place([64, 430, 400, 88, 14], [24, 198, 268, 60, 12])}>
        {POSITIONS.map(({ key, label, color }) => (
          <div key={key} className="sbp-box sbp-count">
            <b style={{ color }}>{formation.slots[key]}</b>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <button
        type="button"
        autoFocus
        className="sbp-b sbp-gold"
        style={place([64, 549, 400, 72, 25], [24, 272, 268, 56, 19])}
        onClick={onKickoff}
      >
        <Play fill="currentColor" />
        {ctaLabel}
      </button>
    </Stage>
  );
};
