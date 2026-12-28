import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Shield, Swords, Target } from 'lucide-react';
import {
  NFL11_OFFENSE_ROW_1,
  NFL11_OFFENSE_ROW_2,
  NFL11_OFFENSE_ROW_3,
  NFL11_DEFENSE_ROW_4,
  NFL11_SLOT_BY_ID,
} from '../../data/nfl11Config';
import { isPlayerEligibleForSlot, trySwapNfl11Slots } from '../../engine/nfl11Engine';
import type { Nfl11LineupSlots, Nfl11Player, Nfl11SlotId } from '../../types/nfl11';
import { NflPlayerCard } from './NflPlayerCard';

const NFL11_OFFENSE_ROWS: readonly (readonly Nfl11SlotId[])[] = [
  NFL11_OFFENSE_ROW_1,
  NFL11_OFFENSE_ROW_2,
  NFL11_OFFENSE_ROW_3,
];

/** The space the four rows need at full card size. A smaller field shrinks to fit. */
const FIELD_NATURAL_WIDTH = 480;
const FIELD_NATURAL_HEIGHT = 610;

interface NflFieldLineupProps {
  slots: Nfl11LineupSlots;
  revealedSlotIds?: Nfl11SlotId[];
  isMystery?: boolean;
  hotTeammateSlotIds?: Nfl11SlotId[];
  selectedSlot?: Nfl11SlotId | null;
  incomingPlayer?: Nfl11Player | null;
  highlightedSlotIds?: Nfl11SlotId[];
  interactive?: boolean;
  onSelectSlot?: (slotId: Nfl11SlotId) => void;
  onRevealSlot?: (slotId: Nfl11SlotId) => void;
  onSwapSlots?: (fromSlot: Nfl11SlotId, toSlot: Nfl11SlotId) => void;
  onPlaceIncoming?: (slotId: Nfl11SlotId) => void;
  onValidationError?: (message: string) => void;
  compact?: boolean;
}

export const NflFieldLineup: React.FC<NflFieldLineupProps> = ({
  slots,
  revealedSlotIds,
  isMystery = false,
  hotTeammateSlotIds = [],
  selectedSlot = null,
  incomingPlayer = null,
  highlightedSlotIds,
  interactive = true,
  onSelectSlot,
  onRevealSlot,
  onSwapSlots,
  onPlaceIncoming,
  onValidationError,
  compact = false,
}) => {
  const [dragFromSlot, setDragFromSlot] = useState<Nfl11SlotId | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<Nfl11SlotId | null>(null);

  const fieldRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    const fit = () => {
      const { clientWidth, clientHeight } = field;
      if (!clientWidth || !clientHeight) return;
      setScale(
        Math.min(1, clientWidth / FIELD_NATURAL_WIDTH, clientHeight / FIELD_NATURAL_HEIGHT)
      );
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(field);
    return () => observer.disconnect();
  }, []);

  const revealedSet = useMemo(() => new Set(revealedSlotIds ?? []), [revealedSlotIds]);
  const hotSet = useMemo(() => new Set(hotTeammateSlotIds), [hotTeammateSlotIds]);
  const highlightSet = useMemo(
    () => (highlightedSlotIds ? new Set(highlightedSlotIds) : null),
    [highlightedSlotIds]
  );

  const activeSourcePlayer = useMemo(() => {
    if (incomingPlayer) return incomingPlayer;
    if (dragFromSlot) return slots[dragFromSlot];
    if (selectedSlot) return slots[selectedSlot];
    return null;
  }, [incomingPlayer, dragFromSlot, selectedSlot, slots]);

  const isSlotEligible = (slotId: Nfl11SlotId): boolean => {
    if (highlightSet) return highlightSet.has(slotId);
    if (!activeSourcePlayer) return true;
    return isPlayerEligibleForSlot(activeSourcePlayer, slotId);
  };

  const handleSlotClick = (slotId: Nfl11SlotId) => {
    if (!interactive) return;
    const isHidden = isMystery && Boolean(slots[slotId]) && !revealedSet.has(slotId);
    if (isHidden && !incomingPlayer && !selectedSlot) {
      onRevealSlot?.(slotId);
      return;
    }
    if (incomingPlayer && onPlaceIncoming) {
      if (!isSlotEligible(slotId)) {
        const def = NFL11_SLOT_BY_ID[slotId];
        onValidationError?.(
          `${incomingPlayer.player_name} (${incomingPlayer.eligible_positions.join('/')}) cannot occupy ${def.label}.`
        );
        return;
      }
      onPlaceIncoming(slotId);
      return;
    }
    if (selectedSlot && selectedSlot !== slotId && onSwapSlots) {
      const check = trySwapNfl11Slots(slots, selectedSlot, slotId);
      if (!check.ok) {
        onValidationError?.(check.reason);
        return;
      }
      onSwapSlots(selectedSlot, slotId);
      return;
    }
    onSelectSlot?.(slotId);
  };

  const handleDrop = (slotId: Nfl11SlotId, e: React.DragEvent) => {
    e.preventDefault();
    setDragOverSlot(null);
    if (!interactive || !dragFromSlot || dragFromSlot === slotId) {
      setDragFromSlot(null);
      return;
    }
    const check = trySwapNfl11Slots(slots, dragFromSlot, slotId);
    if (!check.ok) {
      onValidationError?.(check.reason);
      setDragFromSlot(null);
      return;
    }
    onSwapSlots?.(dragFromSlot, slotId);
    setDragFromSlot(null);
  };

  const cardSizeClass = compact
    ? 'w-[76px] h-[98px] sm:w-[82px] sm:h-[104px]'
    : 'w-[86px] h-[112px] md:w-[92px] md:h-[118px] lg:w-[98px] lg:h-[124px]';

  const renderSlot = (slotId: Nfl11SlotId) => {
    const def = NFL11_SLOT_BY_ID[slotId];
    const player = slots[slotId];
    const isHidden = isMystery && Boolean(player) && !revealedSet.has(slotId);
    const eligible = isSlotEligible(slotId);
    const isSelected = selectedSlot === slotId;
    const isDragTarget = dragOverSlot === slotId && eligible;
    const hasFilter = Boolean(activeSourcePlayer || highlightSet);

    return (
      <div
        key={slotId}
        onDragOver={(e) => {
          if (!interactive || !dragFromSlot) return;
          e.preventDefault();
          setDragOverSlot(slotId);
        }}
        onDragLeave={() => {
          if (dragOverSlot === slotId) setDragOverSlot(null);
        }}
        onDrop={(e) => handleDrop(slotId, e)}
        className={`relative ${cardSizeClass} shrink-0 rounded-xl transition-all duration-150 ${
          isDragTarget
            ? 'ring-2 ring-cyan-300 scale-[1.05]'
            : hasFilter && eligible && slotId !== selectedSlot
              ? 'ring-2 ring-amber-300/80 shadow-md shadow-amber-400/20'
              : ''
        }`}
      >
        {player ? (
          <NflPlayerCard
            player={player}
            hidden={isHidden}
            isHotTeammate={!isHidden && hotSet.has(slotId)}
            selected={isSelected}
            dimmed={hasFilter && !eligible && slotId !== selectedSlot}
            compact={compact}
            slotLabel={def.shortLabel}
            onClick={() => handleSlotClick(slotId)}
            draggable={interactive && !isHidden && !incomingPlayer}
            onDragStart={() => setDragFromSlot(slotId)}
          />
        ) : (
          <button
            type="button"
            onClick={() => handleSlotClick(slotId)}
            className={`w-full h-full rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
              hasFilter && eligible
                ? 'border-amber-300 bg-amber-400/15 text-amber-100'
                : hasFilter && !eligible
                  ? 'border-white/15 bg-black/30 text-white/30 opacity-45'
                  : 'border-white/35 bg-black/25 text-white/80 hover:border-white/60 hover:bg-black/35'
            }`}
          >
            <span className="text-[11px] font-black tracking-wider">{def.shortLabel}</span>
            <span className="text-[8px] font-semibold uppercase tracking-wider opacity-70">
              Empty
            </span>
          </button>
        )}
      </div>
    );
  };

  return (
    <div
      ref={fieldRef}
      className="relative w-full h-full min-h-0 rounded-2xl border border-emerald-400/35 overflow-hidden shadow-2xl bg-[#103821]"
    >
      <div
        className="absolute left-0 top-0 origin-top-left flex flex-col justify-between p-2.5 md:p-3"
        style={{
          width: `${100 / scale}%`,
          height: `${100 / scale}%`,
          transform: `scale(${scale})`,
        }}
      >
      {/* Realistic mowed American football turf stripes */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'repeating-linear-gradient(180deg, rgba(255,255,255,0.035) 0px, rgba(255,255,255,0.035) 38px, rgba(0,0,0,0.08) 38px, rgba(0,0,0,0.08) 76px)',
        }}
      />
      {/* Crisp white sideline borders & yard lines */}
      <div className="pointer-events-none absolute inset-2 border-2 border-white/25 rounded-lg" />
      <div className="pointer-events-none absolute inset-x-2 top-[22%] h-px bg-white/20" />
      <div className="pointer-events-none absolute inset-x-2 top-[44%] h-px bg-white/20" />
      <div className="pointer-events-none absolute inset-x-2 top-[72%] h-[2px] bg-white/45" />
      {/* Yard hash marks */}
      <div className="pointer-events-none absolute left-[28%] inset-y-4 w-[2px] opacity-25 flex flex-col justify-between">
        {Array.from({ length: 14 }).map((_, i) => (
          <span key={i} className="block w-2 h-[1.5px] bg-white" />
        ))}
      </div>
      <div className="pointer-events-none absolute right-[28%] inset-y-4 w-[2px] opacity-25 flex flex-col justify-between">
        {Array.from({ length: 14 }).map((_, i) => (
          <span key={i} className="block w-2 h-[1.5px] bg-white" />
        ))}
      </div>
      {/* Yard numbers watermark */}
      <div className="pointer-events-none absolute left-4 top-[42%] text-[18px] font-black text-white/15 tracking-widest select-none">
        50
      </div>
      <div className="pointer-events-none absolute right-4 top-[42%] text-[18px] font-black text-white/15 tracking-widest select-none">
        50
      </div>
      <div className="pointer-events-none absolute left-4 top-[19%] text-[13px] font-black text-white/15 tracking-widest select-none">
        20
      </div>
      <div className="pointer-events-none absolute right-4 top-[19%] text-[13px] font-black text-white/15 tracking-widest select-none">
        20
      </div>
      <div className="pointer-events-none absolute left-4 bottom-[18%] text-[13px] font-black text-white/15 tracking-widest select-none">
        30
      </div>
      <div className="pointer-events-none absolute right-4 bottom-[18%] text-[13px] font-black text-white/15 tracking-widest select-none">
        30
      </div>

      {/* Subtle midfield crest */}
      <div className="pointer-events-none absolute left-1/2 top-[72%] -translate-x-1/2 -translate-y-1/2 px-3 py-0.5 rounded-full bg-emerald-950/80 border border-white/25 text-[8.5px] font-black tracking-[0.22em] text-white/65 uppercase">
        Line of Scrimmage
      </div>

      {/* Offense + Special Teams Kicker on the side */}
      <div className="relative z-10 flex items-center justify-center gap-3 md:gap-6 flex-1 min-h-0">
        <div className="flex flex-col items-center justify-center gap-1.5 md:gap-2">
          <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/35 border border-white/15 text-[8.5px] font-black tracking-[0.18em] text-amber-200/90 uppercase">
            <Swords className="w-2.5 h-2.5" /> Offense (6)
          </div>
          {NFL11_OFFENSE_ROWS.map((row, rowIdx) => (
            <div key={rowIdx} className="flex items-center justify-center gap-2 md:gap-3">
              {row.map((slotId) => renderSlot(slotId))}
            </div>
          ))}
        </div>

        {/* Special Teams: Kicker beside Offense */}
        <div className="flex flex-col items-center justify-center gap-1.5 pl-2 md:pl-4 border-l border-dashed border-white/25 self-center">
          <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/35 border border-cyan-300/30 text-[8px] font-black tracking-[0.16em] text-cyan-200 uppercase whitespace-nowrap">
            <Target className="w-2.5 h-2.5" /> Special
          </div>
          {renderSlot('K')}
          <span className="text-[7.5px] font-bold tracking-wider uppercase text-white/55">
            Placekicker
          </span>
        </div>
      </div>

      {/* Defense Row (DL, LB, CB, S) */}
      <div className="relative z-10 flex flex-col items-center justify-center gap-1.5 pt-2">
        <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/35 border border-white/15 text-[8.5px] font-black tracking-[0.18em] text-sky-200/90 uppercase">
          <Shield className="w-2.5 h-2.5" /> Defense (4)
        </div>
        <div className="flex items-center justify-center gap-2 md:gap-3.5">
          {NFL11_DEFENSE_ROW_4.map((slotId) => renderSlot(slotId))}
        </div>
      </div>
      </div>
    </div>
  );
};
