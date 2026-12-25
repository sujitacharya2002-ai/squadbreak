import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { Position } from '../data/gddData';
import { DeckCardBack } from './DeckCardBack';

interface MysteryPositionPickerModalProps {
  open: boolean;
  deckCounts: Record<Position, number>;
  onSelectPosition: (pos: Position) => void;
  onClose: () => void;
}

interface PositionMeta {
  pos: Position;
  title: string;
  shortCode: string;
  keyHint: string;
  fanAngle: string;
  auraClass: string;
  ringHoverClass: string;
  labelAccentClass: string;
}

const POSITION_ITEMS: PositionMeta[] = [
  {
    pos: 'GK',
    title: 'Goalkeeper',
    shortCode: 'GK',
    keyHint: '1',
    fanAngle: '-7deg',
    auraClass: 'from-amber-400/45 via-yellow-300/25 to-transparent',
    ringHoverClass: 'group-hover:border-amber-300/80 group-focus-visible:border-amber-300',
    labelAccentClass: 'text-amber-300',
  },
  {
    pos: 'DEF',
    title: 'Defender',
    shortCode: 'DEF',
    keyHint: '2',
    fanAngle: '-2.5deg',
    auraClass: 'from-sky-400/45 via-blue-500/25 to-transparent',
    ringHoverClass: 'group-hover:border-sky-300/80 group-focus-visible:border-sky-300',
    labelAccentClass: 'text-sky-300',
  },
  {
    pos: 'MID',
    title: 'Midfielder',
    shortCode: 'MID',
    keyHint: '3',
    fanAngle: '2.5deg',
    auraClass: 'from-emerald-400/45 via-green-500/25 to-transparent',
    ringHoverClass: 'group-hover:border-emerald-300/80 group-focus-visible:border-emerald-300',
    labelAccentClass: 'text-emerald-300',
  },
  {
    pos: 'ATK',
    title: 'Attacker',
    shortCode: 'ATT',
    keyHint: '4',
    fanAngle: '7deg',
    auraClass: 'from-rose-500/45 via-red-500/25 to-transparent',
    ringHoverClass: 'group-hover:border-rose-300/80 group-focus-visible:border-rose-300',
    labelAccentClass: 'text-rose-300',
  },
];

export const MysteryPositionPickerModal: React.FC<MysteryPositionPickerModalProps> = ({
  open,
  deckCounts,
  onSelectPosition,
  onClose,
}) => {
  const [pickedPos, setPickedPos] = useState<Position | null>(null);
  const pickTimerRef = useRef<number | null>(null);

  const triggerPick = useCallback(
    (pos: Position) => {
      if (pickedPos || (deckCounts[pos] ?? 0) <= 0) return;
      setPickedPos(pos);
      pickTimerRef.current = window.setTimeout(() => {
        pickTimerRef.current = null;
        onSelectPosition(pos);
      }, 175);
    },
    [pickedPos, deckCounts, onSelectPosition]
  );

  useEffect(() => {
    if (!open) {
      setPickedPos(null);
      if (pickTimerRef.current !== null) {
        window.clearTimeout(pickTimerRef.current);
        pickTimerRef.current = null;
      }
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (pickedPos) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      const match = POSITION_ITEMS.find((item) => item.keyHint === e.key);
      if (match && (deckCounts[match.pos] ?? 0) > 0) {
        e.preventDefault();
        triggerPick(match.pos);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, pickedPos, deckCounts, onClose, triggerPick]);

  useEffect(() => {
    return () => {
      if (pickTimerRef.current !== null) {
        window.clearTimeout(pickTimerRef.current);
      }
    };
  }, []);

  if (!open) return null;

  const totalRemaining = POSITION_ITEMS.reduce(
    (sum, item) => sum + Math.max(0, deckCounts[item.pos] ?? 0),
    0
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mystery-picker-title"
      className="sb-mystery-picker-backdrop fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5 bg-[#02081B]/82 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget && !pickedPos) {
          onClose();
        }
      }}
    >
      <div className="sb-mystery-picker-box relative w-full max-w-[820px] max-h-[calc(92*var(--vh))] rounded-2xl border border-[#3B82F6]/55 bg-gradient-to-b from-[#0A2056] via-[#06143A] to-[#040D28] shadow-[0_28px_80px_rgba(2,8,28,0.88),0_0_40px_rgba(37,99,235,0.22)] overflow-hidden flex flex-col">
        {/* Top stadium rim light */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-sky-300/80 to-transparent"
        />

        {/* Ambient stadium radial glow behind cards */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_55%_at_50%_45%,rgba(37,99,235,0.22),transparent_72%)]"
        />

        {/* Header */}
        <div className="relative z-10 shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 sm:py-4 border-b border-white/10">
          <div className="min-w-0 flex items-baseline gap-2.5 flex-wrap">
            <h2
              id="mystery-picker-title"
              className="font-display text-[clamp(17px,calc(1.7*var(--vw)),24px)] font-black tracking-tight text-white leading-none"
            >
              Pick a Position Deck
            </h2>
            <span className="font-mono text-[clamp(11px,calc(0.9*var(--vw)),13px)] font-semibold text-sky-200/80 tabular-nums whitespace-nowrap">
              {totalRemaining} cards remaining
            </span>
          </div>

          <button
            type="button"
            disabled={Boolean(pickedPos)}
            onClick={onClose}
            aria-label="Close position deck picker"
            className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-xl border border-[#3B82F6]/45 bg-[#0A225A]/90 text-sky-100 hover:bg-[#143480] hover:text-white transition-colors cursor-pointer disabled:opacity-45 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4 Position Deck Cards Stage */}
        <div className="sb-mystery-picker-stage relative z-10 flex-1 min-h-0 px-4 sm:px-7 py-4 sm:py-6 flex flex-col justify-center overflow-hidden">
          <div className="sb-mystery-picker-grid grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-5 items-center justify-items-center">
            {POSITION_ITEMS.map((item, idx) => {
              const remaining = Math.max(0, deckCounts[item.pos] ?? 0);
              const isEmpty = remaining === 0;
              const isPicked = pickedPos === item.pos;
              const isOtherFaded = pickedPos !== null && !isPicked;

              return (
                <button
                  key={item.pos}
                  type="button"
                  disabled={isEmpty || Boolean(pickedPos)}
                  onClick={() => triggerPick(item.pos)}
                  style={
                    {
                      '--card-index': idx,
                      '--fan-angle': item.fanAngle,
                    } as React.CSSProperties
                  }
                  className={`sb-mystery-picker-card group relative w-full max-w-[168px] flex flex-col items-center gap-2 sm:gap-2.5 p-2 sm:p-2.5 rounded-2xl border border-transparent bg-white/[0.02] transition-colors focus-visible:outline-none ${
                    isEmpty
                      ? 'opacity-45 cursor-not-allowed'
                      : 'cursor-pointer hover:bg-white/[0.05]'
                  } ${item.ringHoverClass} ${
                    isPicked
                      ? 'sb-mystery-picker-card--picked'
                      : isOtherFaded
                      ? 'sb-mystery-picker-card--faded'
                      : ''
                  }`}
                >
                  {/* Position-tinted spotlight glow on hover */}
                  {!isEmpty && (
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute -inset-2 rounded-2xl bg-gradient-to-t ${item.auraClass} opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 blur-md`}
                    />
                  )}

                  {/* Card Artwork + Metallic Sheen Sweep */}
                  <div className="sb-mystery-picker-card-wrap relative z-10 w-full overflow-hidden rounded-xl">
                    <DeckCardBack
                      variant={item.pos}
                      count={remaining}
                      footerText={isEmpty ? 'EMPTY' : 'DRAW'}
                      stackDepth
                      interactive={!isEmpty && !pickedPos}
                      glow={!isEmpty && isPicked}
                      dimmed={isEmpty}
                    />
                    {!isEmpty && (
                      <div
                        aria-hidden="true"
                        className="sb-mystery-picker-sheen pointer-events-none absolute inset-0"
                      />
                    )}
                  </div>

                  {/* Clean unboxed position title & card count */}
                  <div className="relative z-10 w-full flex flex-col items-center text-center leading-tight">
                    <span className="font-display text-[clamp(13px,calc(1.05*var(--vw)),16px)] font-extrabold text-white tracking-wide whitespace-nowrap">
                      {item.title}
                    </span>
                    <span
                      className={`font-mono text-[clamp(11px,calc(0.85*var(--vw)),12px)] font-semibold tabular-nums whitespace-nowrap mt-0.5 ${
                        isEmpty ? 'text-rose-300/80' : item.labelAccentClass
                      }`}
                    >
                      {isEmpty ? 'Empty deck' : `${remaining} left`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quiet footer guidance */}
        <div className="sb-mystery-picker-footer relative z-10 shrink-0 px-4 sm:px-6 py-2.5 border-t border-white/10 bg-[#030B22]/70 flex items-center justify-between gap-3 text-[12px] text-sky-200/75">
          <span className="truncate">Choose one deck to draw a mystery footballer for your turn.</span>
          <span className="hidden sm:inline font-mono text-[11px] text-sky-300/70 whitespace-nowrap shrink-0">
            Keys 1–4 · Esc to close
          </span>
        </div>
      </div>
    </div>
  );
};
