import React from 'react';
import { Flame, HelpCircle, Shield, Sparkles, Users } from 'lucide-react';
import type { MysteryCardClueSnapshot, MysteryHotPlayerOfferSnapshot, MysteryTurnOfferSnapshot } from '../types/multiplayer';
import { CountryFlag } from './CountryFlag';
import { Modal } from './ui';

const POSITION_STYLES: Record<
  MysteryCardClueSnapshot['position'],
  { bg: string; text: string; border: string }
> = {
  GK: {
    bg: 'bg-amber-500/20',
    text: 'text-amber-300',
    border: 'border-amber-400/50',
  },
  DEF: {
    bg: 'bg-sky-500/20',
    text: 'text-sky-300',
    border: 'border-sky-400/50',
  },
  MID: {
    bg: 'bg-emerald-500/20',
    text: 'text-emerald-300',
    border: 'border-emerald-400/50',
  },
  ATK: {
    bg: 'bg-rose-500/20',
    text: 'text-rose-300',
    border: 'border-rose-400/50',
  },
};

function getRarityAccent(clue: MysteryCardClueSnapshot): {
  cardBorder: string;
  cardBg: string;
  labelClass: string;
  glowClass: string;
} {
  if (clue.matchesHotGroup) {
    return {
      cardBorder: 'border-amber-400',
      cardBg: 'bg-gradient-to-b from-[#3B180B] via-[#1B1740] to-[#081533]',
      labelClass: 'text-amber-300',
      glowClass: 'shadow-[0_0_20px_rgba(251,191,36,0.45)]',
    };
  }
  if (clue.rarityLabel === 'Elite' || clue.rarityLabel === 'Legend') {
    return {
      cardBorder: 'border-violet-400/80',
      cardBg: 'bg-gradient-to-b from-[#2A1754] via-[#121F4B] to-[#071330]',
      labelClass: 'text-violet-200',
      glowClass: 'shadow-[0_0_16px_rgba(167,139,250,0.3)]',
    };
  }
  if (clue.rarityLabel === 'Gold') {
    return {
      cardBorder: 'border-amber-400/75',
      cardBg: 'bg-gradient-to-b from-[#33270E] via-[#11224D] to-[#071330]',
      labelClass: 'text-amber-300',
      glowClass: 'shadow-[0_0_14px_rgba(245,158,11,0.28)]',
    };
  }
  if (clue.rarityLabel === 'Silver') {
    return {
      cardBorder: 'border-slate-300/60',
      cardBg: 'bg-gradient-to-b from-[#1E2B44] via-[#102046] to-[#071330]',
      labelClass: 'text-slate-200',
      glowClass: '',
    };
  }
  return {
    cardBorder: 'border-orange-300/45',
    cardBg: 'bg-gradient-to-b from-[#2B1D14] via-[#102046] to-[#071330]',
    labelClass: 'text-orange-200',
    glowClass: '',
  };
}

function isMaskedNation(nat: string): boolean {
  return nat.includes('••') || nat.toLowerCase().includes('hidden');
}

interface MysteryDeckPickerProps {
  offer: MysteryTurnOfferSnapshot | null | undefined;
  canPick: boolean;
  waitingText: string;
  isMySwap: boolean;
  totalRemaining: number;
  onPickCard: (offerId: string, slotIndex: number) => void;
}

/** Three face-down Mystery Player cards with clues for the active player's turn. */
export const MysteryDeckPicker: React.FC<MysteryDeckPickerProps> = ({
  offer,
  canPick,
  waitingText,
  isMySwap,
  totalRemaining,
  onPickCard,
}) => {
  if (!offer || offer.cards.length === 0) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 rounded-lg border border-blue-500/35 bg-[#061334]/75 px-3 py-2 text-center">
        <div className="inline-flex items-center gap-1.5 text-sky-200/90 font-display font-bold text-[clamp(11px,calc(0.95*var(--vw)),14px)] uppercase tracking-wide">
          <HelpCircle className="w-4 h-4 text-sky-400 shrink-0" />
          <span>{isMySwap ? 'Place or throw card' : waitingText}</span>
        </div>
        <span className="font-mono text-[clamp(10px,calc(0.75*var(--vw)),12px)] text-sky-300/70">
          {totalRemaining} players left in Mystery Deck
        </span>
      </div>
    );
  }

  return (
    <div
      className="w-full h-full grid grid-cols-3 gap-[clamp(4px,calc(0.45*var(--vw)),8px)] items-stretch min-h-0"
      role="group"
      aria-label="Choose one of three mystery cards"
    >
      {offer.cards.map((clue) => {
        const posStyle = POSITION_STYLES[clue.position];
        const accent = getRarityAccent(clue);
        const disabled = !canPick;
        const clueLabel = [
          `Mystery card ${clue.slotIndex + 1}`,
          clue.position,
          clue.rarityLabel,
          `rating ${clue.ratingBand}`,
          clue.nationality,
          clue.clubHint,
          clue.matchesHotGroup ? 'Hot teammate match' : '',
        ]
          .filter(Boolean)
          .join(', ');

        return (
          <button
            key={`${offer.offerId}-${clue.slotIndex}`}
            type="button"
            disabled={disabled}
            aria-label={clueLabel}
            onClick={() => canPick && onPickCard(offer.offerId, clue.slotIndex)}
            className={`group relative flex flex-col justify-between rounded-xl border-[1.5px] px-[clamp(4px,calc(0.4*var(--vw)),7px)] py-[clamp(4px,calc(0.55*var(--vh)),8px)] text-left transition-all duration-150 min-w-0 min-h-[44px] overflow-hidden ${accent.cardBg} ${accent.cardBorder} ${
              canPick
                ? `${accent.glowClass} cursor-pointer hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300`
                : 'opacity-55 cursor-not-allowed'
            }`}
          >
            {/* Top row: Position + key shortcut */}
            <div className="flex items-center justify-between gap-1 w-full min-w-0">
              <span
                className={`inline-flex items-center justify-center rounded px-1.5 py-0.5 font-mono text-[clamp(9px,calc(0.72*var(--vw)),11px)] font-black leading-none border ${posStyle.bg} ${posStyle.text} ${posStyle.border}`}
              >
                {clue.position}
              </span>
              <span className="font-mono text-[clamp(9px,calc(0.66*var(--vw)),10px)] font-bold text-sky-200/75 leading-none">
                #{clue.slotIndex + 1}
              </span>
            </div>

            {/* Center: Mystery mark, tier & rating band */}
            <div className="flex flex-col items-center justify-center gap-0.5 my-auto py-1 text-center min-w-0">
              {clue.matchesHotGroup ? (
                <div className="inline-flex items-center gap-0.5 text-amber-300 font-mono text-[clamp(8px,calc(0.64*var(--vw)),10px)] font-black uppercase tracking-wider leading-none">
                  <Flame className="w-3 h-3 shrink-0" />
                  <span className="truncate">HOT MATCH</span>
                </div>
              ) : clue.isGoldPlus ? (
                <Sparkles className="w-3.5 h-3.5 text-amber-300/90 shrink-0" />
              ) : (
                <HelpCircle className="w-3.5 h-3.5 text-sky-300/70 shrink-0" />
              )}
              <div
                className={`font-display font-black uppercase leading-none tracking-tight text-[clamp(10px,calc(0.84*var(--vw)),13px)] truncate max-w-full ${accent.labelClass}`}
              >
                {clue.rarityLabel}
              </div>
              <div className="font-mono font-extrabold text-white text-[clamp(10px,calc(0.82*var(--vw)),12px)] tabular-nums leading-none">
                {clue.ratingBand}
              </div>
            </div>

            {/* Bottom clues: nation + club hint */}
            <div className="flex flex-col gap-0.5 border-t border-white/15 pt-1 w-full min-w-0">
              <div className="flex items-center gap-1 min-w-0">
                {!isMaskedNation(clue.nationality) && (
                  <CountryFlag nationality={clue.nationality} size="xs" />
                )}
                <span className="font-mono text-[clamp(8px,calc(0.66*var(--vw)),10px)] font-semibold text-sky-100 truncate">
                  {clue.nationality}
                </span>
              </div>
              <div className="flex items-center gap-1 min-w-0">
                <Shield className="w-2.5 h-2.5 text-sky-300/70 shrink-0" />
                <span className="font-mono text-[clamp(8px,calc(0.62*var(--vw)),10px)] text-sky-200/80 truncate">
                  {clue.clubHint}
                </span>
              </div>
              <div
                className={`mt-0.5 text-center font-mono text-[clamp(8px,calc(0.62*var(--vw)),10px)] font-black uppercase tracking-wider leading-none ${
                  canPick
                    ? 'text-amber-200 group-hover:text-white'
                    : 'text-sky-300/60'
                }`}
              >
                {canPick ? 'PICK' : isMySwap ? 'SWAP' : 'WAIT'}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
};

interface HotPlayerMysteryPickerModalProps {
  offer: MysteryHotPlayerOfferSnapshot;
  onPickHotPlayer: (offerId: string, slotIndex: number) => void;
}

/** Shown to the FIRST player to hit 5+ Gold+ so they can pick the match's Hot Player from 3 clued mystery cards. */
export const HotPlayerMysteryPickerModal: React.FC<HotPlayerMysteryPickerModalProps> = ({
  offer,
  onPickHotPlayer,
}) => {
  return (
    <Modal
      ariaLabel="Choose the Hot Player from the Mystery Deck"
      size="lg"
      zLayer="overlay"
      title="First to 5 Gold+ — Pick the Hot Player"
      closeOnBackdrop={false}
      closeOnEscape={false}
      panelClassName="max-w-3xl"
      bodyClassName="p-4 sm:p-5 space-y-4"
    >
      <p className="text-sm text-sky-100/90 leading-snug">
        You unlocked the Hot Player first! Pick <strong className="text-amber-300">1 of 3 mystery cards</strong> using the clues below. Your choice stays hidden from rivals until they collect 5 Gold+ players.
      </p>

      <div
        className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4"
        role="group"
        aria-label="Hot Player mystery deck options"
      >
        {offer.cards.map((clue) => {
          const posStyle = POSITION_STYLES[clue.position];
          const accent = getRarityAccent(clue);
          const mates = clue.teammatesInPool ?? 0;

          return (
            <button
              key={`${offer.offerId}-hp-${clue.slotIndex}`}
              type="button"
              onClick={() => onPickHotPlayer(offer.offerId, clue.slotIndex)}
              aria-label={`Choose mystery Hot Player ${clue.slotIndex + 1}: ${clue.position}, ${clue.rarityLabel}, ${clue.nationality}, ${clue.clubHint}, ${mates} teammates available in deck`}
              className={`group flex flex-col justify-between gap-3 rounded-2xl border-2 p-4 text-left transition-all duration-150 cursor-pointer hover:-translate-y-1 hover:brightness-110 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${accent.cardBg} ${accent.cardBorder} ${accent.glowClass}`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <span
                  className={`inline-flex items-center justify-center rounded-md px-2 py-0.5 font-mono text-xs font-black border ${posStyle.bg} ${posStyle.text} ${posStyle.border}`}
                >
                  {clue.position}
                </span>
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-amber-200/90">
                  Mystery #{clue.slotIndex + 1}
                </span>
              </div>

              <div className="flex flex-col items-center text-center py-2 gap-1">
                <div className="w-12 h-12 rounded-full bg-amber-500/15 border border-amber-400/50 flex items-center justify-center text-amber-300 mb-1">
                  <Flame className="w-6 h-6" />
                </div>
                <span className={`font-display text-lg font-black uppercase tracking-wide leading-none ${accent.labelClass}`}>
                  {clue.rarityLabel}
                </span>
                <span className="font-mono text-sm font-extrabold text-white tabular-nums">
                  OVR {clue.ratingBand}
                </span>
              </div>

              <div className="space-y-2 border-t border-white/15 pt-3 text-xs font-mono">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sky-300/75 uppercase">Nation</span>
                  <span className="inline-flex items-center gap-1.5 text-white font-semibold truncate">
                    {!isMaskedNation(clue.nationality) && (
                      <CountryFlag nationality={clue.nationality} size="xs" />
                    )}
                    <span className="truncate">{clue.nationality}</span>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sky-300/75 uppercase">Club clue</span>
                  <span className="text-sky-100 font-semibold truncate">{clue.clubHint}</span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 text-amber-300 font-extrabold">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    Mates in deck
                  </span>
                  <span className="tabular-nums">{mates}</span>
                </div>
              </div>

              <div className="mt-1 rounded-lg bg-amber-400 text-[#0B1633] font-display font-black uppercase tracking-wide text-xs py-2 text-center group-hover:bg-amber-300 transition-colors">
                Choose Hot Player
              </div>
            </button>
          );
        })}
      </div>
    </Modal>
  );
};
