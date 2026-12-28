import React, { useMemo, useRef, useState } from 'react';
import { useFormationCardSize } from '../../hooks/useAdaptiveArena';
import type { SquadPlayer, SquadSlots } from '../../types/squad';
import { FormationRows } from '../ArenaPanels';
import { DeckCardBack } from '../DeckCardBack';
import { SquadCard, type SquadSport } from './squadSport';

/** Height of a 5:7 card with the name of its place above it, for a width of 5 */
const PLACE_HEIGHT = 7.95;

interface SquadLineupProps {
  sport: SquadSport;
  slots: SquadSlots;
  /** Mystery Mode: the places that are face up. Leave out when they all are. */
  revealedSlotIds?: readonly string[];
  hotTeammateSlotIds?: readonly string[];
  /** A card waiting for a place: drawn, won, from Transfer Roulette or a Legend trade */
  incomingPlayer?: SquadPlayer | null;
  interactive?: boolean;
  onSwapSlots?: (fromSlot: string, toSlot: string) => void;
  onPlaceIncoming?: (slotId: string) => void;
  onRevealSlot?: (slotId: string) => void;
  onInvalidAction?: (message: string) => void;
}

/** The squad on the court or field. Tap or drag one onto another to change places. Fills its parent. */
export const SquadLineup: React.FC<SquadLineupProps> = ({
  sport,
  slots,
  revealedSlotIds,
  hotTeammateSlotIds = [],
  incomingPlayer = null,
  interactive = true,
  onSwapSlots,
  onPlaceIncoming,
  onRevealSlot,
  onInvalidAction,
}) => {
  const { slotIds, slotById, rows, formation, canPlace, canSwap } = sport;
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
            ? canPlace(slots, incomingPlayer, slotId).ok
            : movingSlot !== null && slotId !== movingSlot && canSwap(slots, movingSlot, slotId).ok
        )
      ),
    [slots, incomingPlayer, movingSlot, slotIds, canPlace, canSwap]
  );
  const choosing = Boolean(incomingPlayer || movingSlot);

  const move = (from: string, to: string) => {
    setSelectedSlot(null);
    if (from === to) return;
    const check = canSwap(slots, from, to);
    if (check.ok === true) onSwapSlots?.(from, to);
    else onInvalidAction?.(check.reason);
  };

  const handleTap = (slotId: string, isHidden: boolean) => {
    if (incomingPlayer) {
      const check = canPlace(slots, incomingPlayer, slotId);
      if (check.ok === true) onPlaceIncoming?.(slotId);
      else onInvalidAction?.(check.reason);
    } else if (movingSlot) {
      move(movingSlot, slotId);
    } else if (isHidden) {
      onRevealSlot?.(slotId);
    } else if (slots[slotId]) {
      setSelectedSlot(slotId);
    }
  };

  const renderSlot = (slotId: string) => {
    const { label, shortLabel } = slotById[slotId];
    const player = slots[slotId];
    const isHidden = Boolean(revealedSlotIds && !revealedSlotIds.includes(slotId));
    const isOpen = openSlots.has(slotId);
    const isMoving = movingSlot === slotId;

    let face: React.ReactNode;
    if (!player) {
      face = (
        <div className="aspect-[5/7] rounded-xl border-2 border-dashed border-white/80 bg-[#041236]/70 grid place-items-center font-display text-xs font-bold text-white">
          {shortLabel}
        </div>
      );
    } else if (isHidden) {
      face = (
        <DeckCardBack
          variant={sport.deckVariant}
          code={shortLabel}
          subtitle={label}
          subCaption="FACE DOWN"
          footerText={isOpen ? 'SWAP' : 'REVEAL'}
          glow={isOpen}
          stackDepth={false}
        />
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
            'aria-label': `${label}: ${isHidden ? 'face down, tap to reveal' : player?.player_name ?? 'empty'}`,
            onClick: () => handleTap(slotId, isHidden),
            onKeyDown: (e: React.KeyboardEvent) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              handleTap(slotId, isHidden);
            },
            draggable: Boolean(player) && !isHidden && !incomingPlayer,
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

  if (formation) {
    const room = size.containerHeight - (cardWidth * PLACE_HEIGHT) / 5;
    return (
      <div ref={stageRef} className={formation.stageClassName}>
        {slotIds.map((slotId) => {
          const [x, y] = formation.spots[slotId];
          return (
            <div key={slotId} className="absolute" style={{ left: size.containerWidth * x - cardWidth / 2, top: room * y }}>
              {renderSlot(slotId)}
            </div>
          );
        })}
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
        renderSlot={(_, index) => renderSlot(slotIds[index])}
      />
    </div>
  );
};
