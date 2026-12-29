import React, { useMemo, useRef, useState } from 'react';
import { Shield } from 'lucide-react';
import { useFormationCardSize } from '../../hooks/useAdaptiveArena';
import { getRevealTimes } from '../../hooks/useMatchOpening';
import type { SquadPlayer, SquadSlots } from '../../types/squad';
import { DeckCardBack } from '../DeckCardBack';
import { SquadCard, type SquadSport } from './squadSport';

/** Height of a 5:7 card with the name of its place above it, for a width of 5 */
const PLACE_HEIGHT = 7.95;

/** The light behind each line of a set formation as it turns over, from the top */
const LINE_GLOW = ['#38bdf8', '#facc15', '#e0924f', '#fb4766'];

interface SquadLineupProps {
  sport: SquadSport;
  slots: SquadSlots;
  hotTeammateSlotIds?: readonly string[];
  shieldedSlotKey?: string | null;
  /** A card waiting for a place: drawn, won, from Transfer Roulette or a Legend trade */
  incomingPlayer?: SquadPlayer | null;
  /** Restrict incoming player placement to empty slots (Auction Mode). */
  emptySlotsOnly?: boolean;
  interactive?: boolean;
  /** The start of a match: the cards are dealt face down, then turned over line by line */
  revealing?: boolean;
  onLineReveal?: () => void;
  onSwapSlots?: (fromSlot: string, toSlot: string) => void;
  onPlaceIncoming?: (slotId: string) => void;
  onInvalidAction?: (message: string) => void;
}

/** The squad on the court or field. Tap or drag one onto another to change places. Fills its parent. */
export const SquadLineup: React.FC<SquadLineupProps> = ({
  sport,
  slots,
  hotTeammateSlotIds = [],
  shieldedSlotKey = null,
  incomingPlayer = null,
  emptySlotsOnly = false,
  interactive = true,
  revealing = false,
  onLineReveal,
  onSwapSlots,
  onPlaceIncoming,
  onInvalidAction,
}) => {
  const { rules, slotById, formation } = sport;
  const { slotIds } = rules;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const { containerWidth, containerHeight } = useFormationCardSize(stageRef, { rowCounts: [] });
  const cardWidth = Math.min(
    containerWidth * formation.cardShare,
    ((containerHeight / formation.cardsHigh) * 5) / PLACE_HEIGHT
  );
  const widthOf = (slotId: string) => (formation.subs?.slotIds.includes(slotId) ? cardWidth * formation.subs.scale : cardWidth);

  const movingSlot = incomingPlayer ? null : selectedSlot;
  const openSlots = useMemo(
    () =>
      new Set(
        slotIds.filter((slotId) =>
          incomingPlayer
            ? (!emptySlotsOnly || !slots[slotId]) && rules.place(slots, incomingPlayer, slotId).ok
            : movingSlot !== null && slotId !== movingSlot && rules.swap(slots, movingSlot, slotId).ok
        )
      ),
    [slots, incomingPlayer, emptySlotsOnly, movingSlot, rules]
  );
  const choosing = Boolean(incomingPlayer || movingSlot);

  const move = (from: string, to: string) => {
    setSelectedSlot(null);
    if (from === to) return;
    const check = rules.swap(slots, from, to);
    if (check.ok === true) onSwapSlots?.(from, to);
    else onInvalidAction?.(check.reason);
  };

  const handleTap = (slotId: string) => {
    if (incomingPlayer) {
      if (emptySlotsOnly && slots[slotId]) {
        onInvalidAction?.('Pick an empty matching slot.');
        return;
      }
      const check = rules.place(slots, incomingPlayer, slotId);
      if (check.ok === true) onPlaceIncoming?.(slotId);
      else onInvalidAction?.(check.reason);
    } else if (movingSlot) {
      move(movingSlot, slotId);
    } else if (slots[slotId]) {
      setSelectedSlot(slotId);
    }
  };

  const renderSlot = (slotId: string) => {
    const { label, shortLabel } = slotById[slotId];
    const player = slots[slotId];
    const isOpen = openSlots.has(slotId);
    const isMoving = movingSlot === slotId;

    let face: React.ReactNode;
    if (!player) {
      face = (
        <div
          className={`aspect-[5/7] rounded-xl border-2 border-dashed grid place-items-center font-display text-xs font-bold ${
            isOpen ? 'border-[#FDE047] bg-[#FDE047]/30 text-[#FEF08A]' : 'border-white/70 bg-[#041236]/70 text-white'
          }`}
        >
          {shortLabel}
        </div>
      );
    } else {
      face = (
        <div className="relative">
          {shieldedSlotKey === slotId && (
            <span
              aria-label="Shielded against Snatch"
              title="Protected by your Shield"
              className="pointer-events-none absolute -top-1.5 -right-1.5 z-40 w-6 h-6 rounded-full bg-cyan-400 text-slate-950 border-2 border-white shadow-[0_0_12px_rgba(34,211,238,0.85)] flex items-center justify-center"
            >
              <Shield className="w-3.5 h-3.5" strokeWidth={2.6} />
            </span>
          )}
          <SquadCard
            sport={sport}
            player={player}
            pitchSize
            isTeammate={hotTeammateSlotIds.includes(slotId)}
            highlightSwap={isOpen}
          />
        </div>
      );
    }

    const state = isOpen
      ? 'z-30 scale-[1.05] rounded-xl'
      : isMoving
      ? 'z-30 scale-[1.07] rounded-xl ring-4 ring-white'
      : choosing
      ? 'brightness-[0.45] saturate-[0.6]'
      : interactive
      ? 'hover:z-30 hover:scale-[1.05]'
      : '';

    return (
      <div style={{ width: widthOf(slotId) }}>
        <span className="squad-slot-tag" data-open={isOpen} style={{ fontSize: widthOf(slotId) * 0.14 }}>
          {shortLabel}
        </span>
        <div
          data-squad-slot={slotId}
          data-open={isOpen}
          className={`relative transition-transform duration-150 ${interactive ? 'cursor-pointer' : ''} ${state}`}
          {...(interactive && {
            role: 'button',
            tabIndex: 0,
            'aria-label': `${label}: ${player?.player_name ?? 'empty'}`,
            onClick: () => handleTap(slotId),
            onKeyDown: (e: React.KeyboardEvent) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              handleTap(slotId);
            },
            draggable: Boolean(player) && !incomingPlayer,
            onDragStart: (e: React.DragEvent) => {
              e.dataTransfer.setData('text/plain', slotId);
              e.dataTransfer.effectAllowed = 'move';
              setSelectedSlot(slotId);
            },
            onDragEnd: () => setSelectedSlot(null),
            onDragOver: (e: React.DragEvent) => e.preventDefault(),
            onDrop: (e: React.DragEvent) => {
              e.preventDefault();
              if (movingSlot) move(movingSlot, slotId);
            },
          })}
        >
          {face}
        </div>
      </div>
    );
  };

  /** The card back over a dealt card. It lines up with the card, below the name of its place. */
  const renderBack = (slotId: string) => (
    <div className="squad-reveal-back">
      <DeckCardBack variant={sport.deckVariant} code={slotById[slotId].shortLabel} stackDepth={false} />
    </div>
  );

  const { spots } = formation;
  const depths = [...new Set(slotIds.map((slotId) => spots[slotId][1]))].sort((a, b) => a - b);
  const lines = depths.map((depth) =>
    slotIds.filter((slotId) => spots[slotId][1] === depth).sort((a, b) => spots[a][0] - spots[b][0])
  );
  return (
    <div ref={stageRef} className={`${formation.stageClassName} ${revealing ? 'sb-cards-reveal' : ''}`}>
      <div>
        {lines.flatMap((line, lineIndex) =>
          line.map((slotId, i) => {
            const [x, y] = spots[slotId];
            const { dealAt, turnAt } = getRevealTimes(lineIndex, lines.length, i);
            return (
              <div
                key={slotId}
                className="absolute"
                onAnimationStart={({ animationName, target, currentTarget }) => {
                  if (i === 0 && animationName === 'sb-card-reveal' && target === currentTarget) onLineReveal?.();
                }}
                style={
                  {
                    left: containerWidth * x - widthOf(slotId) / 2,
                    top: (containerHeight - (widthOf(slotId) * PLACE_HEIGHT) / 5) * y,
                    '--deal-at': `${dealAt}ms`,
                    '--turn-at': `${turnAt}ms`,
                    '--glow': LINE_GLOW[lineIndex % LINE_GLOW.length],
                    // The top line has no room above it
                    '--lift': lineIndex === 0 ? '12%' : '-9%',
                  } as React.CSSProperties
                }
              >
                {renderSlot(slotId)}
                {revealing && (
                  <div aria-hidden="true" className="sb-reveal-back">
                    {renderBack(slotId)}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
