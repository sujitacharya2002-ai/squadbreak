import React, { useEffect } from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import type { FormationSpec, Position } from '../data/gddData';
import { CRICKET_ROLES } from '../data/cricketConfig';
import { CRICKET_ROLE_BY_POSITION, isCricketFormation } from '../data/cricketMatch';
import { getFormationVisualRows } from '../hooks/useAdaptiveArena';
import { warmLeagueCatalog } from '../data/gddData';
import { preloadArenaAssets } from '../utils/arenaAssetPreload';
import { Stage } from './ui';

interface FormationRevealStageProps {
  league: string;
  modeLabel: string;
  formation: FormationSpec;
  /** Draw the midfield as one line (Mystery Mode) */
  fourLines?: boolean;
  revealed: boolean;
  isDrawing: boolean;
  revealKey?: number | string;
  ctaLabel?: string;
  onDraw: () => void;
  onKickoff: () => void;
  onBack?: () => void;
  asOverlay?: boolean;
}

const ART = '/assets/squadbreak';

const POSITIONS: ReadonlyArray<{ key: Position; label: string; color: string; text: string }> = [
  { key: 'GK', label: 'GK', color: '#FACC15', text: '#FACC15' },
  { key: 'DEF', label: 'DEF', color: '#38BDF8', text: '#38BDF8' },
  { key: 'MID', label: 'MID', color: '#B8743C', text: '#D8935A' },
  { key: 'ATK', label: 'ATT', color: '#FF7A93', text: '#FF7A93' },
];
const CRICKET_POSITIONS: typeof POSITIONS = POSITIONS.map(({ key }) => {
  const { code, accentColor } = CRICKET_ROLES[CRICKET_ROLE_BY_POSITION[key]];
  return { key, label: code, color: accentColor, text: accentColor };
});

/** Pitch size in card pixels, and the centre lines of the first and last row of shirts. */
const PITCH = { width: 386, height: 410, topRow: 62, bottomRow: 346 };
const MAX_SHIRT = 74;
/** Widest gap between neighbouring shirts, by how many share the row. */
const GAP: Record<number, number> = { 2: 116, 3: 116, 4: 94, 5: 75 };

function layoutShirts(formation: FormationSpec, fourLines: boolean) {
  const positions = isCricketFormation(formation) ? CRICKET_POSITIONS : POSITIONS;
  const rows = getFormationVisualRows(formation, fourLines);
  const rowGap = (PITCH.bottomRow - PITCH.topRow) / Math.max(1, rows.length - 1);
  return rows.flatMap((row, rowIndex) => {
    const count = row.indices.length;
    const gap = GAP[count] ?? (PITCH.width - 16) / count;
    const size = Math.min(MAX_SHIRT, rowGap * 0.96, count > 1 ? gap * 0.94 : MAX_SHIRT);
    return row.indices.map((slot, i) => ({
      key: `${row.key}-${slot}`,
      position: positions.find((p) => p.key === (row.slots?.[i].pos ?? row.pos))!,
      delayMs: 300 + rowIndex * 65 + i * 35,
      x: PITCH.width / 2 + (i - (count - 1) / 2) * gap - size / 2,
      y: PITCH.topRow + rowIndex * rowGap - size * 0.45,
      size,
    }));
  });
}

/** Lengths inside the card are card pixels, so the whole card scales with --c (see formation.css). */
const c = (px: number) => `calc(${px} * var(--c))`;

const FAN = ['far-left', 'far-right', 'near-left', 'near-right'];

const CardBack: React.FC<{ title: string; className: string; children?: React.ReactNode }> = ({ title, className, children }) => (
  <span aria-hidden="true" className={`frm-back ${className}`}>
    <span className="frm-back-face">
      <svg viewBox="0 0 430 613">
        <g fill="none" stroke="#fff" strokeOpacity=".2" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="78" cy="470" r="20" />
          <circle cx="215" cy="500" r="20" />
          <circle cx="352" cy="470" r="20" />
          <path d="M58 92l34 34m0-34l-34 34M338 92l34 34m0-34l-34 34" />
          <path strokeDasharray="12 12" d="M78 436C78 380 60 330 74 160M352 436C352 380 372 330 356 160" />
          <path d="M62 176l12-18 14 16M343 175l13-17 13 17" />
        </g>
      </svg>
      <span className="frm-back-line" />
      <img src="/assets/aistudio/image_4fc29623.png" alt="" />
      <span className="frm-back-title">{title}</span>
      {children}
    </span>
  </span>
);

const PitchLines = () => (
  <svg className="frm-pitch-lines" viewBox="0 0 386 410" aria-hidden="true">
    <g fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="2.5">
      <rect x="10" y="10" width="366" height="390" rx="2" />
      <path d="M10 205H376M103 10V66H283V10M103 400V344H283V400M153 10V32H233V10M153 400V378H233V400" />
      <circle cx="193" cy="205" r="44" />
    </g>
  </svg>
);

const CricketLines = () => (
  <svg className="frm-pitch-lines" viewBox="0 0 386 410" aria-hidden="true">
    <rect x="10" y="10" width="366" height="390" rx="150" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="2.5" />
    <rect x="160" y="96" width="66" height="218" rx="3" fill="#C9A874" fillOpacity=".8" />
    <path d="M152 118H234M152 292H234" stroke="#fff" strokeOpacity=".8" strokeWidth="2.5" />
  </svg>
);

export const FormationRevealStage: React.FC<FormationRevealStageProps> = ({
  league,
  modeLabel,
  formation,
  fourLines = false,
  revealed,
  isDrawing,
  revealKey,
  ctaLabel = 'START',
  onDraw,
  onKickoff,
  onBack,
  asOverlay = false,
}) => {
  const cricket = isCricketFormation(formation);
  // Batsmen, all-rounders and bowlers, the way soccer counts a formation without its keeper
  const planName = cricket ? 'squad plan' : 'formation';
  const code = cricket ? `${formation.slots.DEF}-${formation.slots.MID}-${formation.slots.ATK}` : formation.code;

  useEffect(() => {
    preloadArenaAssets();
    warmLeagueCatalog(league);
  }, [league]);

  return (
    <Stage
      key={revealKey}
      overlay={asOverlay}
      label={`${revealed ? 'Your' : 'Draw your'} ${planName}`}
      image={`${ART}/${cricket ? 'cricket' : 'stadium'}-night.jpg`}
      shadeClass="lob-shade"
      className={`frm ${revealed ? 'frm--front' : ''}`}
    >
      {onBack && (
        <button type="button" className="frm-exit" aria-label="Back" onClick={onBack}>
          <ArrowLeft />
        </button>
      )}

      <div className="frm-heading">
        <p>
          {modeLabel.replace(/ Mode$/, '')} · {league}
        </p>
        <h1>
          {revealed ? 'Your' : 'Draw your'}
          <br />
          {planName}
        </h1>
      </div>

      {revealed ? (
        <>
          <div className="frm-result">
            <div className={`frm-code ${code.length > 7 ? 'frm-code--long' : ''}`}>{code}</div>
            <div className="frm-pitch">
              {cricket ? <CricketLines /> : <PitchLines />}
              {layoutShirts(formation, fourLines).map((shirt) => (
                <svg
                  key={shirt.key}
                  viewBox="0 0 100 90"
                  role="img"
                  aria-label={shirt.position.label}
                  className="frm-shirt animate-pitch-dot"
                  style={{ left: c(shirt.x), top: c(shirt.y), width: c(shirt.size), animationDelay: `${shirt.delayMs}ms` }}
                >
                  <path
                    d="M32 5L12 13L2 36L18 44L22 38V86H78V38L82 44L98 36L88 13L68 5C62 15 38 15 32 5Z"
                    fill={shirt.position.color}
                    stroke="#fff"
                    strokeWidth="3.5"
                    strokeLinejoin="round"
                  />
                  <text x="50" y="57" textAnchor="middle" fontSize={shirt.position.label.length > 3 ? 18 : 27} fontWeight="800" fontFamily="Outfit, sans-serif" fill="#04102E">
                    {shirt.position.label}
                  </text>
                </svg>
              ))}
            </div>
            <div className="frm-name">{formation.name.replace(/^(Classic|Traditional|Modern) /, '')}</div>
          </div>
          <div className="frm-counts">
            {(cricket ? CRICKET_POSITIONS : POSITIONS).map(({ key, label, color, text }) => (
              <div key={key} style={{ borderTopColor: color }}>
                <b>{formation.slots[key]}</b>
                <span style={{ color: text }}>{label}</span>
              </div>
            ))}
          </div>
          <button type="button" autoFocus className="frm-start" onClick={onKickoff}>
            <Play fill="currentColor" />
            {ctaLabel}
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={onDraw}
          disabled={isDrawing}
          aria-label={`Tap to reveal your ${planName}`}
          className={`frm-deck ${isDrawing ? 'is-drawing' : ''}`}
        >
          {FAN.map((side) => (
            <CardBack key={side} title={planName} className={`frm-back--${side}`} />
          ))}
          <CardBack title={planName} className="frm-back--top">
            <span className="frm-tap">
              <span>TAP TO REVEAL</span>
            </span>
          </CardBack>
        </button>
      )}
    </Stage>
  );
};
