import React, { useMemo, useState } from 'react';
import {
  NBA10_ROW_1_SLOTS,
  NBA10_ROW_2_SLOTS,
  NBA10_ROW_3_SLOTS,
  NBA10_SLOT_BY_ID,
} from '../../data/nba10Config';
import {
  isPlayerEligibleForSlot,
  tryReplaceOrInsertInSlot,
  trySwapNba10Slots,
} from '../../engine/nba10Engine';
import type { Nba10LineupSlots, Nba10Player, Nba10SlotId } from '../../types/nba10';
import { NbaPlayerCard } from './NbaPlayerCard';

interface NbaCourtLineupProps {
  slots: Nba10LineupSlots;
  revealedSlotIds?: readonly Nba10SlotId[];
  hotTeammateSlotIds?: readonly Nba10SlotId[];
  /** When an incoming card (drawn, auction won, Legend trade, roulette) is awaiting placement. */
  incomingPlayer?: Nba10Player | null;
  selectedSlot?: Nba10SlotId | null;
  onSelectSlot?: (slotId: Nba10SlotId) => void;
  onSwapSlots?: (fromSlot: Nba10SlotId, toSlot: Nba10SlotId) => void;
  onPlaceIncoming?: (slotId: Nba10SlotId) => void;
  onRevealSlot?: (slotId: Nba10SlotId) => void;
  onInvalidAction?: (message: string) => void;
  interactive?: boolean;
  className?: string;
}

/**
 * Clean hardwood basketball court displaying all 10 mandatory slots simultaneously
 * across 3 horizontal rows without internal scrolling:
 * Row 1 (Guards): PG | SG | G
 * Row 2 (Forwards): SF | PF | F
 * Row 3 (Center & Utility): C | UTIL1 | UTIL2 | UTIL3
 */
export const NbaCourtLineup: React.FC<NbaCourtLineupProps> = ({
  slots,
  revealedSlotIds,
  hotTeammateSlotIds = [],
  incomingPlayer = null,
  selectedSlot = null,
  onSelectSlot,
  onSwapSlots,
  onPlaceIncoming,
  onRevealSlot,
  onInvalidAction,
  interactive = true,
  className = '',
}) => {
  const [draggingFrom, setDraggingFrom] = useState<Nba10SlotId | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<Nba10SlotId | null>(null);

  const revealedSet = useMemo(
    () => (revealedSlotIds ? new Set(revealedSlotIds) : null),
    [revealedSlotIds]
  );
  const hotSet = useMemo(() => new Set(hotTeammateSlotIds), [hotTeammateSlotIds]);

  const activeSourcePlayer: Nba10Player | null = useMemo(() => {
    if (incomingPlayer) return incomingPlayer;
    if (draggingFrom) return slots[draggingFrom];
    if (selectedSlot) return slots[selectedSlot];
    return null;
  }, [incomingPlayer, draggingFrom, selectedSlot, slots]);

  const slotCompatibility = useMemo(() => {
    const map: Partial<Record<Nba10SlotId, boolean>> = {};
    if (!activeSourcePlayer) return map;

    const allRows = [...NBA10_ROW_1_SLOTS, ...NBA10_ROW_2_SLOTS, ...NBA10_ROW_3_SLOTS];
    for (const slotId of allRows) {
      if (incomingPlayer) {
        map[slotId] = tryReplaceOrInsertInSlot(slots, incomingPlayer, slotId).ok;
      } else if (draggingFrom) {
        map[slotId] =
          slotId === draggingFrom || trySwapNba10Slots(slots, draggingFrom, slotId).ok;
      } else if (selectedSlot) {
        map[slotId] =
          slotId === selectedSlot || trySwapNba10Slots(slots, selectedSlot, slotId).ok;
      }
    }
    return map;
  }, [activeSourcePlayer, incomingPlayer, draggingFrom, selectedSlot, slots]);

  const handleSlotClick = (slotId: Nba10SlotId) => {
    if (!interactive) return;

    const isHidden = revealedSet !== null && !revealedSet.has(slotId);

    // If placing an incoming card (drawn / auction won / Legend trade)
    if (incomingPlayer && onPlaceIncoming) {
      const check = tryReplaceOrInsertInSlot(slots, incomingPlayer, slotId);
      if (!check.ok) {
        onInvalidAction?.(check.reason);
        return;
      }
      onPlaceIncoming(slotId);
      return;
    }

    // If clicking a hidden Mystery slot with no incoming card -> reveal it
    if (isHidden && onRevealSlot) {
      onRevealSlot(slotId);
      return;
    }

    // If another slot is selected -> attempt swap
    if (selectedSlot && selectedSlot !== slotId && onSwapSlots) {
      const check = trySwapNba10Slots(slots, selectedSlot, slotId);
      if (!check.ok) {
        onInvalidAction?.(check.reason);
        return;
      }
      onSwapSlots(selectedSlot, slotId);
      return;
    }

    onSelectSlot?.(slotId);
  };

  const handleDrop = (e: React.DragEvent, targetSlot: Nba10SlotId) => {
    e.preventDefault();
    setDragOverSlot(null);
    if (!interactive) return;

    const from = (e.dataTransfer.getData('text/nba10-slot') || draggingFrom) as Nba10SlotId | '';
    setDraggingFrom(null);

    if (!from) return;
    if (from === targetSlot) return;

    if (onSwapSlots) {
      const check = trySwapNba10Slots(slots, from, targetSlot);
      if (!check.ok) {
        onInvalidAction?.(check.reason);
        return;
      }
      onSwapSlots(from, targetSlot);
    }
  };

  const renderSlot = (slotId: Nba10SlotId) => {
    const def = NBA10_SLOT_BY_ID[slotId];
    const player = slots[slotId];
    const isHidden = revealedSet !== null && !revealedSet.has(slotId);
    const isHot = !isHidden && hotSet.has(slotId);
    const isSelected = selectedSlot === slotId && !incomingPlayer;
    const hasHighlightContext = Boolean(activeSourcePlayer);
    const isEligible = hasHighlightContext ? Boolean(slotCompatibility[slotId]) : false;
    const isDimmed = hasHighlightContext && !isEligible;
    const isDragTarget = dragOverSlot === slotId;

    const directHint =
      incomingPlayer && !isPlayerEligibleForSlot(incomingPlayer, slotId) && isEligible;

    return (
      <div
        key={slotId}
        onDragOver={(e) => {
          if (!interactive) return;
          e.preventDefault();
          setDragOverSlot(slotId);
        }}
        onDragLeave={() => {
          if (dragOverSlot === slotId) setDragOverSlot(null);
        }}
        onDrop={(e) => handleDrop(e, slotId)}
        className={[
          'relative flex flex-col items-center justify-center rounded-xl transition-all duration-150',
          'w-[calc(var(--vw)*10.2)] h-[calc(var(--vh)*14.5)] shrink-0',
          'phone:w-[calc(var(--vw)*9.6)] phone:h-[calc(var(--vh)*19)]',
          hasHighlightContext && isEligible
            ? 'ring-2 ring-emerald-400/90 shadow-[0_0_16px_rgba(52,211,153,0.4)]'
            : '',
          isDragTarget && isEligible ? 'scale-[1.04]' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {/* Slot Header Label */}
        <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 px-1.5 py-[1px] rounded bg-[#1B120C] border border-amber-500/40 text-[9px] font-black tracking-wider text-amber-200 uppercase whitespace-nowrap shadow">
          {def.shortLabel}
          {directHint ? ' · AUTO' : ''}
        </div>

        {player ? (
          <NbaPlayerCard
            player={player}
            hidden={isHidden}
            isHotTeammate={isHot}
            selected={isSelected}
            dimmed={isDimmed}
            slotLabel={def.shortLabel}
            draggable={interactive && !isHidden && !incomingPlayer}
            onDragStart={(e) => {
              setDraggingFrom(slotId);
              e.dataTransfer.setData('text/nba10-slot', slotId);
              e.dataTransfer.effectAllowed = 'move';
            }}
            onClick={() => handleSlotClick(slotId)}
          />
        ) : (
          <button
            type="button"
            onClick={() => handleSlotClick(slotId)}
            className={[
              'w-full h-full rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-1 transition-all',
              hasHighlightContext && isEligible
                ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                : 'border-amber-200/45 bg-black/25 text-amber-100/70',
              isDimmed ? 'opacity-35' : 'hover:bg-black/35 cursor-pointer',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <span className="text-xs font-black tracking-wider">{def.shortLabel}</span>
            <span className="text-[9px] font-semibold uppercase opacity-75">
              {def.eligiblePositions.length === 5 ? 'Any' : def.eligiblePositions.join(' / ')}
            </span>
          </button>
        )}
      </div>
    );
  };

  return (
    <div
      className={`relative w-full h-full rounded-2xl border-2 border-[#C28D54]/60 overflow-hidden shadow-2xl flex flex-col justify-evenly px-3 py-3 phone:px-1.5 phone:pt-3 phone:pb-1 ${className}`}
      style={{
        background:
          'repeating-linear-gradient(90deg, rgba(160,104,52,0.16) 0px, rgba(160,104,52,0.16) 28px, rgba(120,74,34,0.18) 28px, rgba(120,74,34,0.18) 56px), linear-gradient(180deg, #9B6837 0%, #86572B 50%, #744922 100%)',
      }}
    >
      {/* Subtle Hardwood Court Markings (SVG, zero clutter) */}
      <svg
        viewBox="0 0 800 500"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-35"
        aria-hidden="true"
      >
        {/* Outer boundary */}
        <rect x="18" y="16" width="764" height="468" rx="10" stroke="#FFF4E0" strokeWidth="3" fill="none" />
        {/* Half-court line */}
        <line x1="18" y1="250" x2="782" y2="250" stroke="#FFF4E0" strokeWidth="2.5" />
        {/* Center jump circle */}
        <circle cx="400" cy="250" r="58" stroke="#FFF4E0" strokeWidth="2.5" fill="rgba(255,244,224,0.06)" />
        {/* Top free-throw lane / key */}
        <rect x="300" y="16" width="200" height="118" stroke="#FFF4E0" strokeWidth="2" fill="rgba(30,20,12,0.12)" />
        <circle cx="400" cy="134" r="46" stroke="#FFF4E0" strokeWidth="2" fill="none" />
        {/* Bottom free-throw lane / key */}
        <rect x="300" y="366" width="200" height="118" stroke="#FFF4E0" strokeWidth="2" fill="rgba(30,20,12,0.12)" />
        <circle cx="400" cy="366" r="46" stroke="#FFF4E0" strokeWidth="2" fill="none" />
        {/* Three-point arcs */}
        <path d="M135 16 Q400 225 665 16" stroke="#FFF4E0" strokeWidth="2" fill="none" />
        <path d="M135 484 Q400 275 665 484" stroke="#FFF4E0" strokeWidth="2" fill="none" />
      </svg>

      {/* Row 1 — Guards */}
      <div className="relative z-10 flex flex-col items-center gap-1">
        <div className="phone:hidden text-[9px] font-black tracking-[0.2em] uppercase text-amber-100/80 bg-[#1B120C]/55 px-2.5 py-[2px] rounded-full border border-amber-200/20">
          Guards
        </div>
        <div className="flex items-center justify-center gap-3 md:gap-5 phone:gap-3 w-full">
          {NBA10_ROW_1_SLOTS.map(renderSlot)}
        </div>
      </div>

      {/* Row 2 — Forwards */}
      <div className="relative z-10 flex flex-col items-center gap-1">
        <div className="phone:hidden text-[9px] font-black tracking-[0.2em] uppercase text-amber-100/80 bg-[#1B120C]/55 px-2.5 py-[2px] rounded-full border border-amber-200/20">
          Forwards
        </div>
        <div className="flex items-center justify-center gap-3 md:gap-5 phone:gap-3 w-full">
          {NBA10_ROW_2_SLOTS.map(renderSlot)}
        </div>
      </div>

      {/* Row 3 — Center & Utility */}
      <div className="relative z-10 flex flex-col items-center gap-1">
        <div className="phone:hidden text-[9px] font-black tracking-[0.2em] uppercase text-amber-100/80 bg-[#1B120C]/55 px-2.5 py-[2px] rounded-full border border-amber-200/20">
          Center &amp; Utility
        </div>
        <div className="flex items-center justify-center gap-2.5 md:gap-4 phone:gap-1.5 w-full">
          {NBA10_ROW_3_SLOTS.map(renderSlot)}
        </div>
      </div>
    </div>
  );
};
