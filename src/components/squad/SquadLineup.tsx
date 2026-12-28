import React, { useMemo, useRef, useState } from 'react';
import { useFormationCardSize } from '../../hooks/useAdaptiveArena';
import { getRevealTimes } from '../../hooks/useMatchOpening';
import type { SquadPlayer, SquadSlots } from '../../types/squad';
import { FormationRows } from '../ArenaPanels';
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
  /** A card waiting for a place: drawn, won, from Transfer Roulette or a Legend trade */
  incomingPlayer?: SquadPlayer | null;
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
  incomingPlayer = null,
  interactive = true,
  revealing = false,
  onLineReveal,
  onSwapSlots,
  onPlaceIncoming,
  onInvalidAction,
}) => {
  const { rules, slotById, rows, formation } = sport;
  const { slotIds } = rules;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const size = useFormationCardSize(stageRef, {
    rowCounts: rows.map((row) => row.indices.length),
    cardAspectRatio: 5 / PLACE_HEIGHT,
    interlock: true,
    rowHeaderHeight: 0,
    minCardWidth: 26,
    maxCardWidth: 164,
  });
  const cardWidth = formation
    ? Math.min(
        size.containerWidth * formation.cardShare,
        ((size.containerHeight / formation.cardsHigh) * 5) / PLACE_HEIGHT
      )
    : size.cardWidth;

  const movingSlot = incomingPlayer ? null : selectedSlot;
  const openSlots = useMemo(
    () =>
      new Set(
        slotIds.filter((slotId) =>
          incomingPlayer
            ? rules.place(slots, incomingPlayer, slotId).ok
            : movingSlot !== null && slotId !== movingSlot && rules.swap(slots, movingSlot, slotId).ok
        )
      ),
    [slots, incomingPlayer, movingSlot, rules]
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
        <div className="aspect-[5/7] rounded-xl border-2 border-dashed border-white/80 bg-[#041236]/70 grid place-items-center font-display text-xs font-bold text-white">
          {shortLabel}
        </div>
      );
    } else {
      face = (
        <SquadCard
          sport={sport}
          player={player}
          pitchSize
          isTeammate={hotTeammateSlotIds.includes(slotId)}
          highlightSwap={isOpen}
        />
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
      <div style={{ width: cardWidth }}>
        <span className="squad-slot-tag" data-open={isOpen} style={{ fontSize: cardWidth * 0.14 }}>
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

  if (formation) {
    const room = size.containerHeight - (cardWidth * PLACE_HEIGHT) / 5;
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
                      left: size.containerWidth * x - cardWidth / 2,
                      top: room * y,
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
  }

  return (
    <div ref={stageRef} className="absolute inset-0 overflow-hidden">
      <FormationRows
        rows={rows}
        cardWidth={size.cardWidth}
        cardHeight={size.cardHeight}
        colGap={size.colGap}
        revealing={revealing}
        onLineReveal={onLineReveal}
        renderBack={(index) => renderBack(slotIds[index])}
        renderSlot={(_, index) => renderSlot(slotIds[index])}
      />
    </div>
  );
};
