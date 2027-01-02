import React, { useEffect, useState } from 'react';
import { Eye, Globe2, Shield, Sparkles, User } from 'lucide-react';
import type {
  MysteryCardClueSnapshot,
  MysteryHotPlayerOfferSnapshot,
  MysteryTurnOfferSnapshot,
} from '../types/multiplayer';
import { CountryFlag } from './CountryFlag';
import { Button, Modal } from './ui';
import { useIsCricket } from './MatchSport';
import { getIplTeamCode } from '../data/cricketConfig';
import { getPositionLabel } from '../data/cricketMatch';
import type { Position } from '../data/gddData';

function renderClueVisual(clue: MysteryCardClueSnapshot, large = false) {
  const iconCls = large ? 'w-10 h-10' : 'w-full h-full';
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
    return <Shield className={`${iconCls} text-sky-200`} strokeWidth={2.1} />;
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
export function clueText(clue: MysteryCardClueSnapshot, cricket: boolean, short = false): string {
  if (!cricket) return clue.clueValue;
  if (clue.clueKind === 'POSITION') return getPositionLabel(clue.clueValue as Position, true);
  if (clue.clueKind === 'CLUB' && short) return getIplTeamCode(clue.clueValue);
  return clue.clueValue;
}

function getClueValueTone(clue: MysteryCardClueSnapshot): string {
  if (clue.clueKind === 'POSITION') return getPositionBadgeTone(clue.clueValue);
  if (clue.clueKind === 'TIER') return getTierBadgeTone(clue.clueValue);
  if (clue.clueKind === 'CONTINENT') return 'text-cyan-100';
  return 'text-amber-50';
}

/** Front of a sealed card: the picture, what kind of clue it is, and the clue itself. */
export const ClueFace: React.FC<{ clue: MysteryCardClueSnapshot; large?: boolean }> = ({ clue, large = false }) => {
  const cricket = useIsCricket();
  const text = clueText(clue, cricket, !large);
  return (
    <>
      <span className="sb-mystery-card__icon">{renderClueVisual(clue, large)}</span>
      <small>{clue.clueLabel}</small>
      <strong className={getClueValueTone(clue)} data-long={/\S{11}/.test(text) ? 'most' : /\S{9}/.test(text)}>
        {text}
      </strong>
    </>
  );
};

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
  // One tap picks one card, also when it is a double tap
  const [sentOfferId, setSentOfferId] = useState<string | null>(null);
  useEffect(() => {
    if (!sentOfferId) return;
    const timer = window.setTimeout(() => setSentOfferId(null), 2000);
    return () => window.clearTimeout(timer);
  }, [sentOfferId]);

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
        <span>Pick the Hot Player</span>
      </button>
    ) : null;

  if (!offer || offer.cards.length === 0) {
    return (
      <div className="w-full h-full flex flex-col gap-1.5 min-h-0">
        {pickBanner}
        <div className="sb-mystery-row" aria-hidden="true">
          {[0, 1, 2].map((slot) => (
            <div key={slot} className="sb-mystery-card is-locked">
              <strong>?</strong>
            </div>
          ))}
        </div>
        <p className="sb-mystery-caption">
          {isMySwap ? 'Place or throw your card' : waitingText}
          <span> · {totalRemaining} left</span>
        </p>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col gap-1.5 min-h-0">
      {pickBanner}
      <div
        className="sb-mystery-row"
        role="group"
        aria-label="Choose one of three sealed mystery cards"
      >
        {offer.cards.map((clue) => {
          const disabled = !canPick || sentOfferId === offer.offerId;
          const ariaLabel = `Sealed Mystery card ${clue.slotIndex + 1}, ${clue.clueLabel}: ${clueText(clue, cricket)}`;

          return (
            <button
              key={`${offer.offerId}-${clue.slotIndex}`}
              type="button"
              disabled={disabled}
              aria-label={ariaLabel}
              onClick={() => canPick && onPickCard(offer.offerId, clue.slotIndex)}
              className={`sb-mystery-card ${canPick ? 'is-pickable' : 'is-locked'}`}
            >
              <ClueFace clue={clue} />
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
      size="md"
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
      panelClassName="sb-hot-pick"
      bodyClassName="p-4 sm:p-5"
    >
      <p className="sb-hot-pick-text">
        You got 5 Gold or higher players first. Pick 1 card, and that player is the Hot Player for everyone.
      </p>

      <div
        className="sb-hot-pick-cards"
        role="group"
        aria-label="Hot Player mystery deck options"
      >
        {offer.cards.map((clue) => {

          return (
            <button
              key={`${offer.offerId}-hp-${clue.slotIndex}`}
              type="button"
              onClick={() => onPickHotPlayer(offer.offerId, clue.slotIndex)}
              aria-label={`Choose Hot Player mystery card ${clue.slotIndex + 1}, ${clue.clueLabel}: ${clueText(clue, cricket)}`}
              className="sb-mystery-card sb-mystery-card--modal is-pickable"
            >
              <ClueFace clue={clue} large />
              <span className="sb-mystery-card__pick">Pick</span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
};
