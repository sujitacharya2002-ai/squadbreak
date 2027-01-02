import React, { useEffect, useState } from 'react';
import { Eye, Sparkles } from 'lucide-react';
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

const SOCCER_POSITION_FULL: Record<string, string> = {
  GK: 'GOALKEEPER',
  DEF: 'DEFENDER',
  CB: 'CENTRE\nBACK',
  LB: 'LEFT\nBACK',
  RB: 'RIGHT\nBACK',
  LWB: 'LEFT\nWING BACK',
  RWB: 'RIGHT\nWING BACK',
  MID: 'MIDFIELDER',
  CDM: 'DEFENSIVE\nMIDFIELDER',
  CM: 'CENTRAL\nMIDFIELDER',
  CAM: 'ATTACKING\nMIDFIELDER',
  LM: 'LEFT\nMIDFIELDER',
  RM: 'RIGHT\nMIDFIELDER',
  ATK: 'ATTACKER',
  ST: 'STRIKER',
  CF: 'CENTRE\nFORWARD',
  LW: 'LEFT\nWINGER',
  RW: 'RIGHT\nWINGER',
};

const CRICKET_POSITION_FULL: Record<string, string> = {
  GK: 'WICKET\nKEEPER',
  DEF: 'BATTER',
  MID: 'ALL\nROUNDER',
  ATK: 'BOWLER',
};

/** Full uppercase position label for mystery clue cards (e.g. CB -> CENTRE BACK, CM -> CENTRAL MIDFIELDER). */
export function expandPositionClue(value: string, cricket: boolean): string {
  const upper = value.trim().toUpperCase();
  if (cricket) return CRICKET_POSITION_FULL[upper] ?? upper;
  return SOCCER_POSITION_FULL[upper] ?? upper;
}

/** Four crisp chamfered L-shaped corner brackets matching the WHO AM I? card design. */
export const ClueCornerBrackets: React.FC<{ className?: string }> = ({ className = 'sb-clue-brackets' }) => (
  <span className={className} aria-hidden="true">
    <svg viewBox="0 0 28 28" className="is-tl" fill="none">
      <path d="M2 26V10L10 2H26" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" />
    </svg>
    <svg viewBox="0 0 28 28" className="is-tr" fill="none">
      <path d="M2 2H18L26 10V26" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" />
    </svg>
    <svg viewBox="0 0 28 28" className="is-bl" fill="none">
      <path d="M2 2V18L10 26H26" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" />
    </svg>
    <svg viewBox="0 0 28 28" className="is-br" fill="none">
      <path d="M2 26H18L26 18V2" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" />
    </svg>
  </span>
);

/** Cricket players go by their role: BOWL, not ATK. */
export function clueText(clue: MysteryCardClueSnapshot, cricket: boolean, short = false): string {
  if (!cricket) return clue.clueValue;
  if (clue.clueKind === 'POSITION') return getPositionLabel(clue.clueValue as Position, true);
  if (clue.clueKind === 'CLUB' && short) return getIplTeamCode(clue.clueValue);
  return clue.clueValue;
}

/** Returns data attributes used to color the WHO AM I? card per clue kind & tier. */
export function getClueCardAttrs(clue: MysteryCardClueSnapshot): {
  'data-kind': MysteryCardClueSnapshot['clueKind'];
  'data-tier'?: string;
} {
  return {
    'data-kind': clue.clueKind,
    'data-tier': clue.clueKind === 'TIER' ? clue.clueValue.trim().toUpperCase() : undefined,
  };
}

/** Front of a sealed WHO AM I? card matching the chamfered navy/gold collectible card style. */
export const ClueFace: React.FC<{ clue: MysteryCardClueSnapshot; large?: boolean }> = ({ clue, large = false }) => {
  const cricket = useIsCricket();
  const rawText = clueText(clue, cricket, !large);
  const displayText =
    clue.clueKind === 'POSITION'
      ? expandPositionClue(clue.clueValue, cricket)
      : rawText.toUpperCase();
  const lines = displayText.split('\n');
  const longestWord = Math.max(...displayText.split(/\s+/).map((w) => w.length));
  const lengthFlag = longestWord >= 11 ? 'most' : longestWord >= 8 ? 'true' : undefined;

  return (
    <>
      <span className="sb-clue-stripes" aria-hidden="true" />
      <ClueCornerBrackets className="sb-clue-brackets" />
      <span className="sb-clue-kicker">WHO AM I?</span>
      <span className="sb-clue-center">
        {clue.clueKind === 'TIER' ? (
          <>
            <span className="sb-clue-q" aria-hidden="true">?</span>
            <strong data-long={lengthFlag}>{displayText}</strong>
          </>
        ) : clue.clueKind === 'NATION' ? (
          <>
            <span className="sb-clue-flag">
              <CountryFlag nationality={clue.clueValue} size={large ? 'md' : 'sm'} />
            </span>
            <strong data-long={lengthFlag}>{displayText}</strong>
          </>
        ) : clue.clueKind === 'POSITION' ? (
          <strong className="is-position" data-lines={lines.length} data-long={lengthFlag}>
            {lines.map((line, i) => (
              <span key={i}>{line}</span>
            ))}
          </strong>
        ) : (
          <strong className="is-club" data-long={lengthFlag}>{displayText}</strong>
        )}
      </span>
      <span className="sb-clue-brand" aria-hidden="true">squadBreak</span>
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
              {...getClueCardAttrs(clue)}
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
              {...getClueCardAttrs(clue)}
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
