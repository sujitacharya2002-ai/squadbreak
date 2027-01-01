import React from 'react';
import { Eye, HelpCircle, Shield, Sparkles, User } from 'lucide-react';
import type {
  MysteryCardClueSnapshot,
  MysteryHotPlayerOfferSnapshot,
  MysteryTurnOfferSnapshot,
} from '../types/multiplayer';
import { CountryFlag } from './CountryFlag';
import { Button, Modal } from './ui';

function renderClueVisual(clue: MysteryCardClueSnapshot, large = false) {
  const iconCls = large ? 'w-7 h-7' : 'w-4 h-4';
  if (clue.clueKind === 'NATION') {
    return (
      <div className="flex items-center justify-center">
        <CountryFlag nationality={clue.clueValue} size={large ? 'md' : 'sm'} />
      </div>
    );
  }
  if (clue.clueKind === 'CLUB') {
    return <Shield className={`${iconCls} text-sky-300`} />;
  }
  if (clue.clueKind === 'TIER') {
    return <Sparkles className={`${iconCls} text-amber-300`} />;
  }
  return <User className={`${iconCls} text-emerald-300`} />;
}

function getPositionBadgeTone(value: string): string {
  if (value === 'GK') return 'text-amber-300';
  if (value === 'DEF') return 'text-sky-300';
  if (value === 'MID') return 'text-emerald-300';
  if (value === 'ATK') return 'text-rose-300';
  return 'text-white';
}

interface MysteryDeckPickerProps {
  offer: MysteryTurnOfferSnapshot | null | undefined;
  canPick: boolean;
  waitingText: string;
  isMySwap: boolean;
  totalRemaining: number;
  hotPlayerPickReady?: boolean;
  onReopenHotPlayerPicker?: () => void;
  canOpenHotPlayerPick?: boolean;
  onOpenHotPlayerPick?: () => void;
  onPickCard: (offerId: string, slotIndex: number) => void;
}

/** Three face-down Mystery Player cards, each showing strictly ONE straightforward clue. */
export const MysteryDeckPicker: React.FC<MysteryDeckPickerProps> = ({
  offer,
  canPick,
  waitingText,
  isMySwap,
  totalRemaining,
  hotPlayerPickReady = false,
  onReopenHotPlayerPicker,
  canOpenHotPlayerPick = false,
  onOpenHotPlayerPick,
  onPickCard,
}) => {
  if (hotPlayerPickReady && onReopenHotPlayerPicker) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-2 rounded-lg border border-amber-400/60 bg-gradient-to-b from-[#2A1E0B] via-[#0B1E4A] to-[#061334] px-3 py-3 text-center">
        <span className="font-display font-black uppercase tracking-wide text-amber-300 text-[clamp(11px,calc(0.95*var(--vw)),14px)] leading-tight">
          You unlocked the Hot Player pick
        </span>
        <Button variant="gold" size="sm" onClick={onReopenHotPlayerPicker}>
          Pick Hot Player
        </Button>
      </div>
    );
  }

  const pickBanner =
    canOpenHotPlayerPick && onOpenHotPlayerPick ? (
      <button
        type="button"
        onClick={onOpenHotPlayerPick}
        className="w-full shrink-0 flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-gradient-to-b from-[#ffe066] via-[#facc15] to-[#eab308] text-[#1f1200] font-display font-black uppercase tracking-wide text-[clamp(10px,calc(0.82*var(--vw)),12px)] py-1.5 px-2.5 shadow-[0_0_16px_rgba(250,204,21,0.45)] hover:brightness-105 cursor-pointer transition-all"
      >
        <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>5 Gold+! Pick Hot Player</span>
      </button>
    ) : null;

  if (!offer || offer.cards.length === 0) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-2 rounded-lg border border-blue-500/35 bg-[#061334]/75 px-3 py-2 text-center">
        {pickBanner}
        <div className="inline-flex items-center gap-1.5 text-sky-200/90 font-display font-bold text-[clamp(11px,calc(0.95*var(--vw)),14px)] uppercase tracking-wide">
          <HelpCircle className="w-4 h-4 text-sky-400 shrink-0" />
          <span>{isMySwap ? 'Place or throw card' : waitingText}</span>
        </div>
        <span className="font-mono text-[clamp(10px,calc(0.75*var(--vw)),12px)] text-sky-300/70">
          {totalRemaining} left in deck
        </span>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col gap-1.5 min-h-0">
      {pickBanner}
      <div
        className="w-full flex-1 min-h-0 grid grid-cols-3 gap-[clamp(4px,calc(0.45*var(--vw)),8px)] items-stretch"
        role="group"
        aria-label="Choose one of three mystery cards"
      >
      {offer.cards.map((clue) => {
        const disabled = !canPick;
        const ariaLabel = `Mystery card ${clue.slotIndex + 1}, ${clue.clueLabel}: ${clue.clueValue}`;
        const valueTone =
          clue.clueKind === 'POSITION' ? getPositionBadgeTone(clue.clueValue) : 'text-white';

        return (
          <button
            key={`${offer.offerId}-${clue.slotIndex}`}
            type="button"
            disabled={disabled}
            aria-label={ariaLabel}
            onClick={() => canPick && onPickCard(offer.offerId, clue.slotIndex)}
            className={`group relative flex flex-col items-center justify-between rounded-xl border-[1.5px] border-sky-400/55 bg-gradient-to-b from-[#132B63] via-[#0B1E4C] to-[#061333] px-[clamp(5px,calc(0.45*var(--vw)),8px)] py-[clamp(6px,calc(0.7*var(--vh)),10px)] text-center transition-all duration-150 min-w-0 min-h-[44px] overflow-hidden ${
              canPick
                ? 'cursor-pointer shadow-[0_6px_18px_rgba(14,116,144,0.28)] hover:border-amber-300 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300'
                : 'opacity-55 cursor-not-allowed'
            }`}
          >
            <span className="font-mono text-[clamp(9px,calc(0.68*var(--vw)),11px)] font-bold uppercase tracking-wider text-sky-300/75 leading-none">
              #{clue.slotIndex + 1}
            </span>

            <div className="flex flex-col items-center justify-center gap-1.5 my-auto w-full min-w-0 px-0.5">
              {renderClueVisual(clue, false)}
              <span className="font-mono text-[clamp(8px,calc(0.62*var(--vw)),10px)] uppercase tracking-widest text-sky-300/75 leading-none">
                {clue.clueLabel}
              </span>
              <span
                className={`font-display font-black leading-tight text-[clamp(11px,calc(0.92*var(--vw)),14px)] max-w-full break-words line-clamp-2 ${valueTone}`}
              >
                {clue.clueValue}
              </span>
            </div>

            <span
              className={`font-mono text-[clamp(8px,calc(0.64*var(--vw)),10px)] font-black uppercase tracking-wider leading-none ${
                canPick ? 'text-amber-200 group-hover:text-white' : 'text-sky-300/55'
              }`}
            >
              {canPick ? 'PICK' : isMySwap ? 'SWAP' : 'WAIT'}
            </span>
          </button>
        );
      })}
      </div>
    </div>
  );
};

interface HotPlayerMysteryPickerModalProps {
  offer: MysteryHotPlayerOfferSnapshot;
  onViewSquad: () => void;
  onPickHotPlayer: (offerId: string, slotIndex: number) => void;
}

/** Shown to the FIRST player to hit 5+ Gold+; lets them peek at their squad anytime before choosing. */
export const HotPlayerMysteryPickerModal: React.FC<HotPlayerMysteryPickerModalProps> = ({
  offer,
  onViewSquad,
  onPickHotPlayer,
}) => {
  return (
    <Modal
      ariaLabel="Choose the Hot Player from the Mystery Deck"
      size="lg"
      zLayer="overlay"
      title="Pick the Hot Player"
      closeOnBackdrop={false}
      closeOnEscape={false}
      headerRight={
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Eye className="w-4 h-4" />}
          onClick={onViewSquad}
        >
          View Squad
        </Button>
      }
      panelClassName="max-w-3xl"
      bodyClassName="p-4 sm:p-5 space-y-4"
    >
      <p className="text-sm text-sky-100/90 leading-snug">
        You hit 5 Gold+ first! Pick <strong className="text-amber-300">1 of 3 mystery cards</strong> to set the Hot Player for this match.
      </p>

      <div
        className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4"
        role="group"
        aria-label="Hot Player mystery deck options"
      >
        {offer.cards.map((clue) => {
          const valueTone =
            clue.clueKind === 'POSITION' ? getPositionBadgeTone(clue.clueValue) : 'text-white';

          return (
            <button
              key={`${offer.offerId}-hp-${clue.slotIndex}`}
              type="button"
              onClick={() => onPickHotPlayer(offer.offerId, clue.slotIndex)}
              aria-label={`Choose Hot Player mystery card ${clue.slotIndex + 1}, ${clue.clueLabel}: ${clue.clueValue}`}
              className="group flex flex-col items-center justify-between gap-4 rounded-2xl border-2 border-sky-400/60 bg-gradient-to-b from-[#163270] via-[#0B1F50] to-[#061334] p-5 text-center transition-all duration-150 cursor-pointer hover:border-amber-300 hover:-translate-y-1 hover:brightness-110 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-sky-200/80">
                Mystery #{clue.slotIndex + 1}
              </span>

              <div className="flex flex-col items-center justify-center gap-2 py-3">
                <div className="w-14 h-14 rounded-full bg-white/10 border border-white/20 flex items-center justify-center mb-1">
                  {renderClueVisual(clue, true)}
                </div>
                <span className="font-mono text-xs uppercase tracking-widest text-sky-300/80">
                  {clue.clueLabel}
                </span>
                <span className={`font-display text-xl font-black leading-tight ${valueTone}`}>
                  {clue.clueValue}
                </span>
              </div>

              <div className="w-full rounded-lg bg-amber-400 text-[#0B1633] font-display font-black uppercase tracking-wide text-xs py-2.5 text-center group-hover:bg-amber-300 transition-colors">
                Choose Card
              </div>
            </button>
          );
        })}
      </div>
    </Modal>
  );
};
