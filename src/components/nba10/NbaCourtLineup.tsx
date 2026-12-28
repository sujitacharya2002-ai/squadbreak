import React, { useMemo, useRef, useState } from 'react';
import { NBA10_SLOT_BY_ID, NBA10_SLOT_IDS } from '../../data/nba10Config';
import { tryReplaceOrInsertInSlot, trySwapNba10Slots } from '../../engine/nba10Engine';
import { useFormationCardSize, type FormationVisualRow } from '../../hooks/useAdaptiveArena';
import type { Nba10LineupSlots, Nba10Player, Nba10SlotId } from '../../types/nba10';
import { FormationRows } from '../ArenaPanels';
import { DeckCardBack } from '../DeckCardBack';
import { NbaCard } from './NbaCard';

/** Guards, forwards, then centre and utility. Each index is a place in NBA10_SLOT_IDS. */
const ROWS: FormationVisualRow[] = [
  { key: 'GUARDS', pos: 'ATK', label: 'Guards', indices: [0, 1, 2] },
  { key: 'FORWARDS', pos: 'ATK', label: 'Forwards', indices: [3, 4, 5] },
  { key: 'BIGS', pos: 'ATK', label: 'Center and utility', indices: [6, 7, 8, 9] },
];
const ROW_COUNTS = ROWS.map((row) => row.indices.length);

/** Height of a 5:7 card with the name of its place above it, for a width of 5 */
const PLACE_HEIGHT = 7.95;

interface NbaCourtLineupProps {
  slots: Nba10LineupSlots;
  /** Mystery Mode: the places that are face up. Leave out when they all are. */
  revealedSlotIds?: readonly Nba10SlotId[];
  hotTeammateSlotIds?: readonly Nba10SlotId[];
  /** A card waiting for a place: drawn, won, from Transfer Roulette or a Legend trade */
  incomingPlayer?: Nba10Player | null;
  interactive?: boolean;
  onSwapSlots?: (fromSlot: Nba10SlotId, toSlot: Nba10SlotId) => void;
  onPlaceIncoming?: (slotId: Nba10SlotId) => void;
  onRevealSlot?: (slotId: Nba10SlotId) => void;
  onInvalidAction?: (message: string) => void;
}

/** The ten players on the court. Tap or drag one onto another to change places. Fills its parent. */
export const NbaCourtLineup: React.FC<NbaCourtLineupProps> = ({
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
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<Nba10SlotId | null>(null);
  const size = useFormationCardSize(stageRef, {
    rowCounts: ROW_COUNTS,
    cardAspectRatio: 5 / PLACE_HEIGHT,
    interlock: true,
    rowHeaderHeight: 0,
    minCardWidth: 26,
    maxCardWidth: 164,
  });

  const movingSlot = incomingPlayer ? null : selectedSlot;
  const openSlots = useMemo(
    () =>
      new Set(
        NBA10_SLOT_IDS.filter((slotId) =>
          incomingPlayer
            ? tryReplaceOrInsertInSlot(slots, incomingPlayer, slotId).ok
            : movingSlot !== null && slotId !== movingSlot && trySwapNba10Slots(slots, movingSlot, slotId).ok
        )
      ),
    [slots, incomingPlayer, movingSlot]
  );
  const choosing = Boolean(incomingPlayer || movingSlot);

  const move = (from: Nba10SlotId, to: Nba10SlotId) => {
    setSelectedSlot(null);
    if (from === to) return;
    const check = trySwapNba10Slots(slots, from, to);
    if (check.ok) onSwapSlots?.(from, to);
    else onInvalidAction?.(check.reason);
  };

  const handleTap = (slotId: Nba10SlotId, isHidden: boolean) => {
    if (incomingPlayer) {
      const check = tryReplaceOrInsertInSlot(slots, incomingPlayer, slotId);
      if (check.ok) onPlaceIncoming?.(slotId);
      else onInvalidAction?.(check.reason);
    } else if (movingSlot) {
      move(movingSlot, slotId);
    } else if (isHidden) {
      onRevealSlot?.(slotId);
    } else if (slots[slotId]) {
      setSelectedSlot(slotId);
    }
  };

  const renderSlot = (slotId: Nba10SlotId) => {
    const { label, shortLabel } = NBA10_SLOT_BY_ID[slotId];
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
          variant="HOOPS"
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
        <NbaCard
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
      <div style={{ width: size.cardWidth }}>
        <span className="nba-slot-tag" data-open={isOpen} style={{ fontSize: size.cardWidth * 0.14 }}>
          {shortLabel}
        </span>
        <div
          data-nba-slot={slotId}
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

  return (
    <div ref={stageRef} className="absolute inset-0 overflow-hidden">
      <FormationRows
        rows={ROWS}
        cardWidth={size.cardWidth}
        cardHeight={size.cardHeight}
        colGap={size.colGap}
        renderSlot={(_, index) => renderSlot(NBA10_SLOT_IDS[index])}
      />
    </div>
  );
};
