import React from 'react';
import { Eye, Globe2, HelpCircle, Shield, Sparkles, User } from 'lucide-react';
import type {
  MysteryCardClueSnapshot,
  MysteryHotPlayerOfferSnapshot,
  MysteryTurnOfferSnapshot,
} from '../types/multiplayer';
import { CountryFlag } from './CountryFlag';
import { Button, Modal } from './ui';
import { useIsCricket } from './MatchSport';
import { getPositionLabel } from '../data/cricketMatch';
import type { Position } from '../data/gddData';

function renderClueVisual(clue: MysteryCardClueSnapshot, large = false) {
  const iconCls = large ? 'w-7 h-7' : 'w-4 h-4';
  if (clue.clueKind === 'NATION') {
    return (
      <div className="flex items-center justify-center">
        <CountryFlag nationality={clue.clueValue} size={large ? 'md' : 'sm'} />
      </div>
    );
  }
  if (clue.clueKind === 'CONTINENT') {
    return <Globe2 className={`${iconCls} text-cyan-300`} strokeWidth={2.1} />;
  }
  if (clue.clueKind === 'CLUB') {
    return <Shield className={`${iconCls} text-sky-300`} strokeWidth={2.1} />;
  }
  if (clue.clueKind === 'TIER') {
    return <Sparkles className={`${iconCls} text-amber-300`} strokeWidth={2.1} />;
  }
  return <User className={`${iconCls} text-emerald-300`} strokeWidth={2.1} />;
}

function getPositionBadgeTone(value: string): string {
  if (value === 'GK') return 'text-amber-300';
  if (value === 'DEF') return 'text-sky-300';
  if (value === 'MID') return 'text-emerald-300';
  if (value === 'ATK') return 'text-rose-300';
  return 'text-white';
}

function getTierBadgeTone(value: string): string {
  const upper = value.toUpperCase();
  if (upper === 'LEGEND') return 'text-rose-200';
  if (upper === 'ELITE') return 'text-violet-200';
  if (upper === 'GOLD') return 'text-amber-300';
  if (upper === 'SILVER') return 'text-slate-200';
  if (upper === 'BRONZE') return 'text-orange-300';
  return 'text-white';
}

/** Cricket players go by their role: BOWL, not ATK. */
function clueText(clue: MysteryCardClueSnapshot, cricket: boolean): string {
  return cricket && clue.clueKind === 'POSITION'
    ? getPositionLabel(clue.clueValue as Position, true)
    : clue.clueValue;
}

function getClueValueTone(clue: MysteryCardClueSnapshot): string {
  if (clue.clueKind === 'POSITION') return getPositionBadgeTone(clue.clueValue);
  if (clue.clueKind === 'TIER') return getTierBadgeTone(clue.clueValue);
  if (clue.clueKind === 'CONTINENT') return 'text-cyan-100';
  return 'text-amber-50';
}

/** Subtle geometric compass/keyhole crest watermark for sealed Mystery cards. */
const MysteryCrestWatermark: React.FC<{ large?: boolean }> = ({ large = false }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 80 80"
    className={`sb-mystery-crest ${large ? 'sb-mystery-crest--lg' : ''}`}
    fill="none"
  >
    <circle cx="40" cy="40" r="34" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" />
    <circle cx="40" cy="40" r="24" stroke="currentColor" strokeWidth="0.9" />
    <path d="M40 8 L45 35 L72 40 L45 45 L40 72 L35 45 L8 40 L35 35 Z" stroke="currentColor" strokeWidth="0.85" />
    <circle cx="40" cy="37" r="4.5" stroke="currentColor" strokeWidth="1.2" />
    <path d="M38 41 L36.5 50 L43.5 50 L42 41" stroke="currentColor" strokeWidth="1.1" />
  </svg>
);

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

/** Three sealed Mystery Player cards, each showing strictly ONE straightforward clue. */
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
  const cricket = useIsCricket();
  if (hotPlayerPickReady && onReopenHotPlayerPicker) {
    return (
      <div className="sb-mystery-ready w-full h-full flex flex-col items-center justify-center gap-2 rounded-xl px-3 py-3 text-center">
        <Sparkles className="w-5 h-5 text-amber-300" aria-hidden="true" />
        <span className="font-display font-black uppercase tracking-wide text-amber-200 text-[clamp(11px,calc(0.95*var(--vw)),14px)] leading-tight">
          Hot Player unlocked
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
      <div className="sb-mystery-empty w-full h-full flex flex-col items-center justify-center gap-2 rounded-xl px-3 py-2 text-center">
        {pickBanner}
        <div className="inline-flex items-center gap-1.5 text-amber-100/90 font-display font-bold text-[clamp(11px,calc(0.95*var(--vw)),14px)] uppercase tracking-wide">
          <HelpCircle className="w-4 h-4 text-amber-300/85 shrink-0" />
          <span>{isMySwap ? 'Place or throw card' : waitingText}</span>
        </div>
        <span className="font-mono text-[clamp(10px,calc(0.75*var(--vw)),12px)] text-indigo-200/75 tabular-nums">
          {totalRemaining} sealed in deck
        </span>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col gap-1.5 min-h-0">
      {pickBanner}
      <div
        className="w-full flex-1 min-h-0 grid grid-cols-3 gap-[clamp(5px,calc(0.5*var(--vw)),9px)] items-stretch"
        role="group"
        aria-label="Choose one of three sealed mystery cards"
      >
        {offer.cards.map((clue) => {
          const disabled = !canPick;
          const ariaLabel = `Sealed Mystery card ${clue.slotIndex + 1}, ${clue.clueLabel}: ${clueText(clue, cricket)}`;
          const valueTone = getClueValueTone(clue);

          return (
            <button
              key={`${offer.offerId}-${clue.slotIndex}`}
              type="button"
              disabled={disabled}
              aria-label={ariaLabel}
              onClick={() => canPick && onPickCard(offer.offerId, clue.slotIndex)}
              className={`sb-mystery-card group ${canPick ? 'is-pickable' : 'is-locked'}`}
            >
              <span className="sb-mystery-card__shimmer" aria-hidden="true" />
              <span className="sb-mystery-card__corner sb-mystery-card__corner--tl" aria-hidden="true" />
              <span className="sb-mystery-card__corner sb-mystery-card__corner--tr" aria-hidden="true" />
              <span className="sb-mystery-card__corner sb-mystery-card__corner--bl" aria-hidden="true" />
              <span className="sb-mystery-card__corner sb-mystery-card__corner--br" aria-hidden="true" />
              <MysteryCrestWatermark />

              <span className="sb-mystery-card__index">
                <i className="sb-mystery-card__dot" aria-hidden="true" />
                {String(clue.slotIndex + 1).padStart(2, '0')}
              </span>

              <div className="sb-mystery-card__core">
                <div className="sb-mystery-card__seal">{renderClueVisual(clue, false)}</div>
                <span className="sb-mystery-card__clue-label">{clue.clueLabel}</span>
                <span className={`sb-mystery-card__clue-value ${valueTone}`}>{clueText(clue, cricket)}</span>
              </div>

              <span className={`sb-mystery-card__cta ${canPick ? 'is-live' : ''}`}>
                {canPick ? 'UNSEAL' : isMySwap ? 'SWAP' : 'SEALED'}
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

/** Shown to the FIRST player to hit 5 exact Gold cards; lets them inspect their squad before picking. */
export const HotPlayerMysteryPickerModal: React.FC<HotPlayerMysteryPickerModalProps> = ({
  offer,
  onViewSquad,
  onPickHotPlayer,
}) => {
  const cricket = useIsCricket();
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
      panelClassName="max-w-3xl border border-amber-400/45 bg-[#0A0E24]"
      bodyClassName="p-4 sm:p-5 space-y-4"
    >
      <p className="text-sm text-indigo-100/90 leading-snug">
        You reached <strong className="text-amber-300">5 Gold or higher players</strong> first! Unseal{' '}
        <strong className="text-amber-300">1 of 3 mystery cards</strong> to reveal the Hot Player for every manager.
      </p>

      <div
        className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4"
        role="group"
        aria-label="Hot Player mystery deck options"
      >
        {offer.cards.map((clue) => {
          const valueTone = getClueValueTone(clue);

          return (
            <button
              key={`${offer.offerId}-hp-${clue.slotIndex}`}
              type="button"
              onClick={() => onPickHotPlayer(offer.offerId, clue.slotIndex)}
              aria-label={`Choose Hot Player mystery card ${clue.slotIndex + 1}, ${clue.clueLabel}: ${clueText(clue, cricket)}`}
              className="sb-mystery-card sb-mystery-card--modal is-pickable group"
            >
              <span className="sb-mystery-card__shimmer" aria-hidden="true" />
              <span className="sb-mystery-card__corner sb-mystery-card__corner--tl" aria-hidden="true" />
              <span className="sb-mystery-card__corner sb-mystery-card__corner--tr" aria-hidden="true" />
              <span className="sb-mystery-card__corner sb-mystery-card__corner--bl" aria-hidden="true" />
              <span className="sb-mystery-card__corner sb-mystery-card__corner--br" aria-hidden="true" />
              <MysteryCrestWatermark large />

              <span className="sb-mystery-card__index">
                <i className="sb-mystery-card__dot" aria-hidden="true" />
                DOSSIER {String(clue.slotIndex + 1).padStart(2, '0')}
              </span>

              <div className="sb-mystery-card__core py-4">
                <div className="sb-mystery-card__seal sb-mystery-card__seal--lg">
                  {renderClueVisual(clue, true)}
                </div>
                <span className="sb-mystery-card__clue-label">{clue.clueLabel}</span>
                <span className={`font-display text-xl font-black leading-tight ${valueTone}`}>
                  {clueText(clue, cricket)}
                </span>
              </div>

              <div className="w-full rounded-lg bg-gradient-to-b from-[#ffe066] to-[#eab308] text-[#1a1100] font-display font-black uppercase tracking-wider text-xs py-2.5 text-center group-hover:brightness-110 transition-all z-10">
                Unseal Hot Player
              </div>
            </button>
          );
        })}
      </div>
    </Modal>
  );
};
