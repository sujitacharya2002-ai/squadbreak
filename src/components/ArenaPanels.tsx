import React from 'react';
import { CRICKET_ROLES } from '../data/cricketConfig';
import { CRICKET_LEAGUE_NAMES, CRICKET_ROLE_BY_POSITION, isOverseasPlayer, MAX_OVERSEAS_PLAYERS } from '../data/cricketMatch';
import type { PlayerCard, Position } from '../data/gddData';
import { getRowTrackFraction, type FormationVisualRow } from '../hooks/useAdaptiveArena';
import { getRevealTimes } from '../hooks/useMatchOpening';
import { DeckCardBack } from './DeckCardBack';
import { useIsCricket } from './MatchSport';

const TEXT = 'text-[clamp(12px,calc(1.02*var(--vw)),17px)]';

/** Blue or red titled box, the building block of both match arenas. */
export const ArenaPanel: React.FC<{
  title: React.ReactNode;
  meta?: React.ReactNode;
  tone?: 'blue' | 'red';
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}> = ({ title, meta, tone = 'blue', className = '', bodyClassName = '', children }) => (
  <div
    className={`min-w-0 min-h-0 rounded-xl border border-[#2563EB]/40 bg-[#071948] overflow-hidden flex flex-col ${className}`}
  >
    <div
      className={`sb-auction-panel-hdr shrink-0 px-[clamp(7px,calc(0.7*var(--vw)),12px)] py-[clamp(3px,calc(0.45*var(--vh)),6px)] flex items-center justify-between gap-1.5 bg-gradient-to-r ${
        tone === 'red' ? 'from-[#C8102E] to-[#E11D38]' : 'from-[#1D4ED8] to-[#2563EB]'
      }`}
    >
      <span
        className={`sb-auction-panel-hdr-title font-display ${TEXT} font-extrabold uppercase tracking-wider text-white truncate`}
      >
        {title}
      </span>
      {meta && (
        <span
          className={`sb-auction-panel-hdr-meta font-mono ${TEXT} font-extrabold uppercase text-[#FEF08A] tabular-nums shrink-0 inline-flex items-center gap-1`}
        >
          {meta}
        </span>
      )}
    </div>
    <div className={`flex-1 min-h-0 min-w-0 ${bodyClassName}`}>{children}</div>
  </div>
);

/** Label, value and progress bar for one objective. */
export const ArenaMeter: React.FC<{
  label: string;
  value: React.ReactNode;
  progress: number;
  done?: boolean;
}> = ({ label, value, progress, done = false }) => (
  <div className="space-y-1">
    <div className={`flex items-center justify-between gap-1 ${TEXT} leading-tight`}>
      <span className="font-semibold text-white truncate" title={label}>
        {label}
      </span>
      <span
        className={`font-mono font-extrabold shrink-0 tabular-nums inline-flex items-center gap-1 ${
          done ? 'text-[#FDE047]' : 'text-[#93C5FD]'
        }`}
      >
        {value}
      </span>
    </div>
    <div className="h-[clamp(5px,calc(0.65*var(--vh)),7px)] rounded-full bg-[#020A22] border border-[#2563EB]/45 overflow-hidden">
      <div
        className={`h-full rounded-full transition-all duration-300 bg-gradient-to-r ${
          done ? 'from-amber-400 to-yellow-300' : 'from-[#3B82F6] to-[#1D4ED8]'
        }`}
        style={{ width: `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%` }}
      />
    </div>
  </div>
);

/** Round icon button in the arena's top bar. */
export const ArenaIconButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <button
    type="button"
    {...rest}
    className={`sb-arena-icon inline-flex items-center justify-center rounded-full border border-[#3B82F6]/80 bg-[#0A2563] text-white hover:bg-[#12337E] transition-colors cursor-pointer shrink-0 shadow-sm ${className}`}
  >
    {children}
  </button>
);

const REVEAL_GLOW: Record<Position, string> = { GK: '#facc15', DEF: '#38bdf8', MID: '#e0924f', ATK: '#fb4766' };

type FormationSlot = { pos: Position; index: number };

/** The corner of the pitch: a soccer squad's formation, or how many overseas players an IPL squad has. */
export const SquadTag: React.FC<{
  league: string;
  formationCode: string;
  squad: Record<string, PlayerCard | null>;
  /** The yellow prompt covers the top of the pitch */
  belowBanner?: boolean;
}> = ({ league, formationCode, squad, belowBanner = false }) => {
  const cricket = useIsCricket();
  const className = `sb-auction-formation-tag ${belowBanner ? 'sb-auction-formation-tag--below-banner' : ''}`;
  if (!cricket) {
    return (
      <div aria-label={`Formation ${formationCode}`} className={className}>
        {formationCode}
      </div>
    );
  }
  if (league !== CRICKET_LEAGUE_NAMES.IPL) return null;
  const count = Object.values(squad).filter(isOverseasPlayer).length;
  return (
    <div className={`${className} cric-overseas-tag`} data-full={count >= MAX_OVERSEAS_PLAYERS}>
      <span>Overseas</span> {count}/{MAX_OVERSEAS_PLAYERS}
    </div>
  );
};

/** Lines of a formation, with row centres spread evenly so staggered lines can interlock. */
export const FormationRows: React.FC<{
  rows: FormationVisualRow[];
  cardWidth: number;
  cardHeight: number;
  colGap: number;
  /** Deal the cards face down, then turn the lines over one by one, attack first */
  revealing?: boolean;
  /** A line starts to turn over */
  onLineReveal?: () => void;
  /** The back of a dealt card, instead of its soccer position deck */
  renderBack?: (index: number) => React.ReactNode;
  renderSlot: (slot: FormationSlot, index: number) => React.ReactNode;
}> = ({ rows, cardWidth, cardHeight, colGap, revealing = false, onLineReveal, renderBack, renderSlot }) => {
  const cricket = useIsCricket();
  const lines = rows.map((row, line) => {
    const slots = row.slots ?? row.indices.map((index) => ({ pos: row.pos, index }));
    return (
      <div
        key={row.key}
        onAnimationStart={(event) => {
          if (event.animationName === 'sb-card-reveal' && event.target === event.currentTarget.firstElementChild) {
            onLineReveal?.();
          }
        }}
        className="h-0 w-full flex items-center justify-evenly"
        style={{
          maxWidth: slots.length <= 1 ? cardWidth : `${getRowTrackFraction(slots.length) * 100}%`,
          columnGap: colGap,
        }}
      >
        {slots.map((slot, i) => {
          const { dealAt, turnAt } = getRevealTimes(line, rows.length, i);
          return (
            <div
              key={`${slot.pos}-${slot.index}`}
              data-slot={`${slot.pos}-${slot.index}`}
              className="relative shrink-0"
              style={
                revealing
                  ? ({
                      '--deal-at': `${dealAt}ms`,
                      '--turn-at': `${turnAt}ms`,
                      '--glow': cricket
                        ? CRICKET_ROLES[CRICKET_ROLE_BY_POSITION[slot.pos]].accentColor
                        : REVEAL_GLOW[slot.pos],
                      // The top line has no room above it
                      '--lift': line === 0 ? '12%' : '-9%',
                    } as React.CSSProperties)
                  : undefined
              }
            >
              {renderSlot(slot, slot.index)}
              {revealing && (
                <div aria-hidden="true" className="sb-reveal-back">
                  {renderBack ? renderBack(slot.index) : <DeckCardBack variant={slot.pos} stackDepth={false} />}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  });

  // Cricket splits the pitch into equal zones with a line of players in the middle of each
  if (rows[0]?.zoneColor) {
    return (
      <div className={`cric-zones ${revealing ? 'sb-cards-reveal' : ''}`}>
        {rows.map((row, line) => (
          <div key={row.key} className="cric-zone" style={{ '--zone': row.zoneColor } as React.CSSProperties}>
            <span>{row.label}</span>
            {lines[line]}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      className={`absolute inset-x-0 flex flex-col justify-between items-center ${revealing ? 'sb-cards-reveal' : ''}`}
      style={{ top: cardHeight / 2 + 6, bottom: cardHeight / 2 + 6 }}
    >
      {lines}
    </div>
  );
};
