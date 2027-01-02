import React, { useState } from 'react';
import { ArrowLeftRight, Check, Lock, Sparkles } from 'lucide-react';
import type { SoccerMatchSnapshot } from '../types/multiplayer';
import { Button, Modal } from './ui';

interface EliteExchangeButtonProps {
  eliteExchange: NonNullable<SoccerMatchSnapshot['myEliteExchange']>;
  hotPlayerRevealed: boolean;
  busy?: boolean;
  onOpenOverlay: () => void;
}

export const EliteExchangeButton: React.FC<EliteExchangeButtonProps> = ({
  eliteExchange,
  hotPlayerRevealed,
  busy = false,
  onOpenOverlay,
}) => {
  const locked = !hotPlayerRevealed;
  const used = eliteExchange.used;
  const disabled = used || busy || !eliteExchange.canTrigger;
  const view = used
    ? {
        className: 'is-off',
        icon: <Check aria-hidden="true" />,
        status: 'USED',
        title: 'Elite Exchange already used this match',
      }
    : locked
    ? {
        className: 'is-off is-locked',
        icon: <Lock aria-hidden="true" />,
        status: 'LOCKED',
        title: 'Elite Exchange: unlocks after revealing the Hot Player with 5+ Gold+ cards',
      }
    : busy
    ? {
        className: 'is-progress',
        icon: <Sparkles strokeWidth={2.4} aria-hidden="true" />,
        status: 'WAIT',
        title: 'Finish the active action before using Elite Exchange',
      }
    : eliteExchange.canTrigger
    ? {
        className: 'is-live',
        icon: <Sparkles strokeWidth={2.5} aria-hidden="true" />,
        status: 'READY',
        title: 'Elite Exchange: swap 1 of your 3+ Elite players for a random Bronze–Elite Hot Teammate (once per match)',
      }
    : eliteExchange.eliteCount < 3
    ? {
        className: 'is-progress',
        icon: <Sparkles aria-hidden="true" />,
        status: `${eliteExchange.eliteCount}/3 ELITE`,
        title: `Elite Exchange: need 3 Elite players in your active XI (${eliteExchange.eliteCount}/3)`,
      }
    : {
        className: 'is-off is-locked',
        icon: <Sparkles aria-hidden="true" />,
        status: 'NO MATCH',
        title: 'Elite Exchange: no position-compatible Hot Teammate available for your non-Hot Elite players',
      };

  return (
    <button
      type="button"
      className={`abl-bar abl-bar--eliteexch ${view.className}`}
      disabled={disabled}
      onClick={onOpenOverlay}
      title={view.title}
      aria-label={view.title}
    >
      {view.icon}
      <span>ELITE EXCHANGE</span>
      <small>{view.status}</small>
    </button>
  );
};

interface EliteExchangeModalProps {
  eliteExchange: NonNullable<SoccerMatchSnapshot['myEliteExchange']>;
  serverError: string | null;
  onExchangeElite: (eliteSlotKey: string) => void;
  onClose: () => void;
}

export const EliteExchangeModal: React.FC<EliteExchangeModalProps> = ({
  eliteExchange,
  serverError,
  onExchangeElite,
  onClose,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<string>(
    eliteExchange.eligibleEliteSlots.find((s) => s.hasMatchingTeammate && !s.isHotTeammate)?.slotKey ?? ''
  );

  return (
    <Modal
      ariaLabel="Elite Exchange — Swap 1 Elite for a Hot Teammate"
      size="md"
      zLayer="overlay"
      title="Elite Exchange"
      onClose={onClose}
      panelClassName="max-w-lg"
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
            onClick={() => selectedSlot && onExchangeElite(selectedSlot)}
          >
            Exchange Elite
          </Button>
        </div>
      }
    >
      <div className="space-y-1">
        <p className="font-display font-bold text-base text-fuchsia-200 leading-snug">
          Swap 1 Elite for a Hot Teammate
        </p>
        <p className="text-sm text-sky-100/90 leading-snug">
          Keep your remaining Elite players and receive 1 random position-compatible Hot Teammate
          (Bronze, Silver, Gold, or Elite). No power card required. Once per match.
        </p>
      </div>

      {eliteExchange.eligibleEliteSlots.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-black/25 p-4 text-center text-xs text-sky-200/80">
          You need at least 3 Elite players in your active XI.
        </div>
      ) : (
        <div className="space-y-2" role="radiogroup" aria-label="Elite players to exchange">
          {eliteExchange.eligibleEliteSlots.map((slot) => {
            const active = selectedSlot === slot.slotKey;
            const disabled = !slot.hasMatchingTeammate || slot.isHotTeammate;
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
                    ? 'cursor-pointer border-fuchsia-300 bg-fuchsia-500/20 text-white'
                    : 'cursor-pointer border-white/15 bg-white/5 text-sky-100 hover:border-fuchsia-300/60'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm truncate">{slot.name}</div>
                  <div className="font-mono text-[11px] text-fuchsia-200/85">
                    {slot.position} · Elite (7 pts)
                  </div>
                </div>
                <span className="font-mono text-[10px] font-bold uppercase shrink-0 text-sky-200/80">
                  {slot.isHotTeammate
                    ? 'Hot TM'
                    : !slot.hasMatchingTeammate
                    ? 'No Match'
                    : active
                    ? 'Selected'
                    : 'Select'}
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
