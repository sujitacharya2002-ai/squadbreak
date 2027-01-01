import React, { useState } from 'react';
import { ArrowLeftRight, Check, Lock, Repeat2 } from 'lucide-react';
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
  const view = used
    ? {
        className: 'is-off',
        icon: <Check aria-hidden="true" />,
        status: 'USED',
        title: 'HotTrade already used this match',
      }
    : locked
    ? {
        className: 'is-off is-locked',
        icon: <Lock aria-hidden="true" />,
        status: 'LOCKED',
        title: 'HotTrade: unlocks after collecting 5 Gold or higher players',
      }
    : busy
    ? {
        className: 'is-progress',
        icon: <Repeat2 strokeWidth={2.6} aria-hidden="true" />,
        status: 'WAIT',
        title: 'Finish the active action before using HotTrade',
      }
    : hotTrade.canTrigger
    ? {
        className: 'is-live',
        icon: <Repeat2 strokeWidth={2.8} aria-hidden="true" />,
        status: 'READY',
        title: 'HotTrade: sacrifice 1 Legend for a guaranteed Hot Teammate (once per match)',
      }
    : {
        className: 'is-off is-locked',
        icon: <Repeat2 aria-hidden="true" />,
        status: 'NO LEGEND',
        title: 'HotTrade: need a Legend player with a matching Hot Teammate available',
      };

  return (
    <button
      type="button"
      className={`abl-bar abl-bar--hottrade ${view.className}`}
      disabled={disabled}
      onClick={onOpenOverlay}
      title={view.title}
      aria-label={view.title}
    >
      {view.icon}
      <span>HOT TRADE</span>
      <small>{view.status}</small>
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
      <div className="space-y-1">
        <p className="font-display font-bold text-base text-amber-300 leading-snug">
          Sacrifice greatness for chemistry?
        </p>
        <p className="text-sm text-sky-100/90 leading-snug">
          Your Legend will be exchanged for a mystery Hot Teammate of any card tier.
        </p>
      </div>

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
