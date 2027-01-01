import React, { useState } from 'react';
import { ArrowLeftRight, Repeat2 } from 'lucide-react';
import type { SoccerMatchSnapshot } from '../types/multiplayer';
import { Button, Modal } from './ui';

interface HotTradeButtonProps {
  hotTrade: NonNullable<SoccerMatchSnapshot['myHotTrade']>;
  hotPlayerRevealed: boolean;
  busy?: boolean;
  onOpenOverlay: () => void;
}

export const HotTradeButton: React.FC<HotTradeButtonProps> = ({
  hotTrade,
  hotPlayerRevealed,
  busy = false,
  onOpenOverlay,
}) => {
  const locked = !hotPlayerRevealed;
  const used = hotTrade.used;
  const disabled = used || busy || !hotTrade.canTrigger;
  const subLabel = used ? 'USED' : locked ? 'LOCKED' : hotTrade.canTrigger ? 'READY' : 'NO LEGEND';
  const title = used
    ? 'HotTrade already used this match'
    : locked
    ? 'HotTrade: unlocks after revealing the Hot Player'
    : hotTrade.canTrigger
    ? 'HotTrade: sacrifice 1 Legend for a guaranteed Hot Teammate'
    : 'HotTrade: need a Legend player with a matching Hot Teammate available';

  return (
    <button
      type="button"
      disabled={disabled}
      title={title}
      onClick={onOpenOverlay}
      className={`sb-rush-btn w-full h-full flex flex-col items-center justify-center rounded-lg border px-1.5 py-1 transition-all duration-150 ${
        used
          ? 'opacity-45 cursor-not-allowed border-slate-500/40 bg-slate-900/60 text-slate-300'
          : !disabled
          ? 'cursor-pointer border-amber-400/75 bg-gradient-to-b from-[#3A280A] to-[#1A1305] text-amber-100 hover:border-amber-300 hover:brightness-110'
          : 'opacity-60 cursor-not-allowed border-blue-400/35 bg-[#081940]/75 text-sky-200/80'
      }`}
    >
      <span className="inline-flex items-center gap-1 font-display font-black uppercase tracking-wide text-[clamp(9px,calc(0.75*var(--vw)),12px)] leading-none whitespace-nowrap">
        <Repeat2 className="w-3 h-3 shrink-0 text-amber-300" aria-hidden="true" />
        <span>HotTrade</span>
      </span>
      <small className="font-mono text-[clamp(8px,calc(0.58*var(--vw)),9.5px)] font-bold uppercase tracking-wider text-amber-200/80 leading-none mt-0.5">
        {subLabel}
      </small>
    </button>
  );
};

interface HotTradeModalProps {
  hotTrade: NonNullable<SoccerMatchSnapshot['myHotTrade']>;
  serverError: string | null;
  onTradeLegend: (legendSlotKey: string) => void;
  onClose: () => void;
}

export const HotTradeModal: React.FC<HotTradeModalProps> = ({
  hotTrade,
  serverError,
  onTradeLegend,
  onClose,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<string>(
    hotTrade.eligibleLegendSlots.find((s) => s.hasMatchingTeammate)?.slotKey ?? ''
  );

  return (
    <Modal
      ariaLabel="HotTrade — Sacrifice a Legend for a Hot Teammate"
      size="md"
      zLayer="overlay"
      title="HotTrade"
      onClose={onClose}
      panelClassName="max-w-lg border border-amber-400/45 bg-[#081533]"
      bodyClassName="p-4 sm:p-5 space-y-4"
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="gold"
            size="sm"
            disabled={!selectedSlot}
            leftIcon={<ArrowLeftRight className="w-3.5 h-3.5" />}
            onClick={() => selectedSlot && onTradeLegend(selectedSlot)}
          >
            Trade Legend
          </Button>
        </div>
      }
    >
      <p className="text-sm text-sky-100/90 leading-snug">
        Sacrifice one Legend player from your active XI for a guaranteed same-position Hot Teammate. Available once per match.
      </p>

      {hotTrade.eligibleLegendSlots.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-black/25 p-4 text-center text-xs text-sky-200/80">
          You have no Legend players in your active XI.
        </div>
      ) : (
        <div className="space-y-2" role="radiogroup" aria-label="Legend players to sacrifice">
          {hotTrade.eligibleLegendSlots.map((slot) => {
            const active = selectedSlot === slot.slotKey;
            const disabled = !slot.hasMatchingTeammate;
            return (
              <button
                key={slot.slotKey}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={disabled}
                onClick={() => setSelectedSlot(slot.slotKey)}
                className={`w-full flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                  disabled
                    ? 'opacity-45 cursor-not-allowed border-white/10 bg-black/20 text-sky-200/70'
                    : active
                    ? 'cursor-pointer border-amber-300 bg-amber-400/15 text-white'
                    : 'cursor-pointer border-white/15 bg-white/5 text-sky-100 hover:border-amber-300/60'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm truncate">{slot.name}</div>
                  <div className="font-mono text-[11px] text-amber-200/80">
                    {slot.position} · Legend (10 pts)
                  </div>
                </div>
                <span className="font-mono text-[10px] font-bold uppercase shrink-0 text-sky-200/80">
                  {disabled ? 'No Match' : active ? 'Selected' : 'Select'}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {serverError && (
        <p role="alert" className="text-xs text-rose-300 font-medium">
          {serverError}
        </p>
      )}
    </Modal>
  );
};
