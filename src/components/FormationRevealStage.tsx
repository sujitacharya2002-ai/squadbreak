import React, { useEffect } from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import type { FormationSpec, Position } from '../data/gddData';
import { getFormationVisualRows } from '../hooks/useAdaptiveArena';
import { DeckCardBack } from './DeckCardBack';
import { warmLeagueCatalog } from '../data/gddData';
import { preloadArenaAssets } from '../utils/arenaAssetPreload';

interface FormationRevealStageProps {
  league: string;
  modeLabel: string;
  formation: FormationSpec;
  revealed: boolean;
  isDrawing: boolean;
  deckCount: number;
  revealKey?: number | string;
  ctaLabel?: string;
  onDraw: () => void;
  onKickoff: () => void;
  onBack?: () => void;
  asOverlay?: boolean;
}

const POSITION_SUMMARY: ReadonlyArray<{ key: 'GK' | 'DEF' | 'MID' | 'ATK'; label: string }> = [
  { key: 'GK', label: 'GK' },
  { key: 'DEF', label: 'DEF' },
  { key: 'MID', label: 'MID' },
  { key: 'ATK', label: 'ATT' },
];

const TOKEN_CLASS_BY_POS: Record<Position, string> = {
  ATK: 'bg-[#FF5A79] text-[#050C21] ring-2 ring-[#FFD2DC]/95 shadow-[0_8px_22px_rgba(255,90,121,0.42)]',
  MID: 'bg-[#2EE8B5] text-[#050C21] ring-2 ring-[#C5FDEC]/95 shadow-[0_8px_22px_rgba(46,232,181,0.38)]',
  DEF: 'bg-[#38BDF8] text-[#050C21] ring-2 ring-[#D1F0FE]/95 shadow-[0_8px_22px_rgba(56,189,248,0.40)]',
  GK: 'bg-[#FACC15] text-[#050C21] ring-2 ring-[#FEF08A]/95 shadow-[0_8px_22px_rgba(250,204,21,0.44)]',
};

export const FormationRevealStage: React.FC<FormationRevealStageProps> = ({
  league,
  modeLabel,
  formation,
  revealed,
  isDrawing,
  deckCount,
  revealKey,
  ctaLabel = 'KICKOFF',
  onDraw,
  onKickoff,
  onBack,
  asOverlay = false,
}) => {
  useEffect(() => {
    preloadArenaAssets();
    warmLeagueCatalog(league);
  }, [league]);

  const visualRows = getFormationVisualRows(formation);
  const maxRowCount = Math.max(1, ...visualRows.map((r) => r.indices.length));

  const tokenSizeClass =
    visualRows.length >= 6 || maxRowCount >= 5
      ? 'w-[clamp(30px,min(3.5vw,5.4dvh),48px)] h-[clamp(30px,min(3.5vw,5.4dvh),48px)] text-[clamp(9px,min(0.88vw,1.35dvh),12px)]'
      : visualRows.length >= 5
      ? 'w-[clamp(34px,min(4vw,6.2dvh),54px)] h-[clamp(34px,min(4vw,6.2dvh),54px)] text-[clamp(9.5px,min(0.95vw,1.5dvh),13px)]'
      : 'w-[clamp(40px,min(4.7vw,7.6dvh),62px)] h-[clamp(40px,min(4.7vw,7.6dvh),62px)] text-[clamp(10.5px,min(1.05vw,1.75dvh),14px)]';

  return (
    <div
      role={asOverlay ? 'dialog' : undefined}
      aria-modal={asOverlay ? 'true' : undefined}
      aria-label="Formation"
      className={
        asOverlay
          ? 'fixed inset-0 z-[72] w-full h-full flex flex-col bg-[#020A24] overflow-hidden select-none'
          : 'relative flex-1 min-h-0 w-full h-full flex flex-col bg-[#020A24] overflow-hidden select-none'
      }
    >
      {/* Game Background */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#02081E]">
        <img
          src="/assets/aistudio/image_c83a11fa.png"
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center opacity-85 brightness-[0.82] saturate-110"
        />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(2,8,28,0.28)_0%,rgba(1,7,24,0.72)_100%)]" />
      </div>

      {/* Optional Compact Top-Left Back Control (Solo Flow) */}
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="absolute top-3 left-3 sm:top-5 sm:left-6 z-20 inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#3B82F6]/40 bg-[#041238]/80 text-xs font-semibold text-blue-100 hover:bg-[#0B2362] hover:border-[#60A5FA]/70 transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </button>
      )}

      {/* Main Viewport-Fitted Layout */}
      <div className="sb-formation-stage relative z-10 w-full h-full flex flex-col items-center justify-between px-[clamp(14px,3.2vw,48px)] pt-[clamp(14px,2.8dvh,34px)] pb-[clamp(16px,3.4dvh,42px)] gap-[clamp(12px,2.4dvh,28px)] overflow-hidden">
        {/* Top Centered Broadcast Header */}
        <header className="shrink-0 flex flex-col items-center text-center">
          <div className="flex items-center justify-center gap-[clamp(10px,1.8vw,22px)]">
            <span
              aria-hidden="true"
              className="h-px w-[clamp(28px,5.6vw,76px)] bg-gradient-to-r from-transparent via-[#3B82F6]/65 to-[#60A5FA]/75"
            />
            <span className="font-mono text-[clamp(11px,min(1.25vw,2.1dvh),17px)] font-extrabold uppercase tracking-[0.22em] text-[#FACC15] whitespace-nowrap">
              {league} <span className="mx-1.5 text-[#FACC15]/90">•</span> {modeLabel}
            </span>
            <span
              aria-hidden="true"
              className="h-px w-[clamp(28px,5.6vw,76px)] bg-gradient-to-l from-transparent via-[#3B82F6]/65 to-[#60A5FA]/75"
            />
          </div>

          <h2 className="sb-formation-title mt-[clamp(4px,0.8dvh,10px)] font-display text-[clamp(2rem,min(4.8vw,7.4dvh),4.5rem)] font-black uppercase tracking-[0.04em] text-white leading-[0.94] drop-shadow-[0_6px_24px_rgba(0,0,0,0.5)]">
            FORMATION
          </h2>
        </header>

        {/* Center Stage: Deck Draw OR Split Revealed Formation Frame */}
        <div className="flex-1 min-h-0 w-full flex items-center justify-center">
          {!revealed ? (
            <div className="relative flex flex-col items-center justify-center gap-5">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-16 rounded-full bg-blue-500/20 blur-3xl"
              />
              <button
                type="button"
                onClick={onDraw}
                disabled={isDrawing}
                aria-label="Draw your formation card from the deck"
                className="group relative flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] rounded-3xl"
              >
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute w-[clamp(190px,min(21vw,38dvh),310px)] aspect-[5/7] rounded-3xl border-2 border-[#E11D38]/50 bg-gradient-to-br from-[#081F56] via-[#041033] to-[#020B24] shadow-2xl transition-transform duration-300 ${
                    isDrawing
                      ? 'animate-deck-riffle-left'
                      : '-rotate-[10deg] -translate-x-7 translate-y-2 group-hover:-rotate-[14deg] group-hover:-translate-x-9'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute w-[clamp(190px,min(21vw,38dvh),310px)] aspect-[5/7] rounded-3xl border-2 border-blue-400/50 bg-gradient-to-br from-[#0B2A73] via-[#041033] to-[#020B24] shadow-2xl transition-transform duration-300 ${
                    isDrawing
                      ? 'animate-deck-riffle-right'
                      : 'rotate-[10deg] translate-x-7 translate-y-2 group-hover:rotate-[14deg] group-hover:translate-x-9'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute w-[clamp(190px,min(21vw,38dvh),310px)] aspect-[5/7] rounded-3xl border border-blue-300/35 bg-[#041033]/90 -rotate-[4deg] -translate-x-3 translate-y-1 shadow-xl transition-transform duration-300 group-hover:-rotate-[6deg] group-hover:-translate-x-4"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute w-[clamp(190px,min(21vw,38dvh),310px)] aspect-[5/7] rounded-3xl border border-[#E11D38]/35 bg-[#041033]/90 rotate-[4deg] translate-x-3 translate-y-1 shadow-xl transition-transform duration-300 group-hover:rotate-[6deg] group-hover:translate-x-4"
                />

                <div
                  className={`relative z-10 w-[clamp(200px,min(22vw,40dvh),325px)] transition-transform duration-300 ${
                    isDrawing
                      ? 'scale-105'
                      : 'animate-deck-float group-hover:-translate-y-3 group-hover:scale-[1.04]'
                  }`}
                >
                  <DeckCardBack
                    variant="HIDDEN"
                    count={deckCount}
                    subtitle="FORMATIONS"
                    footerText={isDrawing ? 'DRAWING...' : 'TAP TO REVEAL'}
                    stackDepth
                    glow
                  />
                </div>
              </button>

              <p className="relative z-10 font-mono text-[clamp(11px,1.1vw,14px)] font-bold uppercase tracking-[0.2em] text-sky-200/80">
                {isDrawing ? 'SHUFFLING FORMATIONS...' : 'TAP DECK TO REVEAL YOUR FORMATION'}
              </p>
            </div>
          ) : (
            <div
              key={revealKey}
              className="sb-formation-card animate-formation-hero w-full max-w-[min(1260px,92vw)] h-full max-h-[min(640px,76dvh)] rounded-[24px] border-[1.5px] border-[#38BDF8]/80 bg-gradient-to-b from-[#041238]/88 via-[#030E2E]/92 to-[#020A24]/96 p-[clamp(16px,min(2.6vw,3.4dvh),38px)] shadow-[0_24px_70px_rgba(0,0,0,0.72),0_0_28px_rgba(56,189,248,0.22),inset_0_0_32px_rgba(37,99,235,0.12)] grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] items-stretch gap-[clamp(16px,min(2.8vw,3.2dvh),40px)] overflow-hidden"
            >
              {/* LEFT HALF: Formation Code, Name, Position Counts & KICKOFF CTA */}
              <div className="min-h-0 flex flex-col items-center justify-center w-full max-w-[490px] mx-auto gap-[clamp(10px,2.1dvh,22px)] text-center">
                <div className="flex flex-col items-center gap-[clamp(4px,1dvh,10px)]">
                  <div className="font-display text-[clamp(2.75rem,min(6.8vw,11.5dvh),6.25rem)] font-black text-white leading-[0.88] tracking-[0.02em] tabular-nums drop-shadow-[0_6px_20px_rgba(0,0,0,0.45)]">
                    {formation.code}
                  </div>
                  <div className="font-display text-[clamp(1.05rem,min(2.1vw,3.3dvh),1.9rem)] font-bold text-[#B8D8FF] leading-tight">
                    {formation.name}
                  </div>
                </div>

                <div aria-hidden="true" className="w-full h-px bg-[#3B82F6]/38" />

                <div className="w-full grid grid-cols-4 gap-[clamp(8px,1vw,14px)] tabular-nums">
                  {POSITION_SUMMARY.map(({ key, label }) => (
                    <div
                      key={key}
                      className="rounded-[14px] border border-[#2563EB]/75 bg-[#020B26]/82 py-[clamp(8px,1.6dvh,16px)] px-1 flex flex-col items-center justify-center shadow-[inset_0_0_16px_rgba(37,99,235,0.14)]"
                    >
                      <span className="font-mono text-[clamp(10px,min(0.95vw,1.6dvh),13px)] font-bold uppercase tracking-[0.12em] text-[#93C5FD]/90">
                        {label}
                      </span>
                      <span className="mt-0.5 font-display text-[clamp(1.35rem,min(2.7vw,4.3dvh),2.45rem)] font-extrabold text-white leading-none">
                        {formation.slots[key]}
                      </span>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onKickoff}
                  className="w-full h-[clamp(44px,7.6dvh,68px)] mt-[clamp(2px,0.6dvh,8px)] rounded-[16px] bg-gradient-to-b from-[#2096FF] via-[#0D75FF] to-[#0055E6] border-[1.5px] border-[#7DD3FC]/85 text-white font-display text-[clamp(1rem,min(1.85vw,3dvh),1.75rem)] font-black uppercase tracking-[0.08em] inline-flex items-center justify-center gap-3 shadow-[0_12px_34px_rgba(13,117,255,0.48),inset_0_1px_0_rgba(255,255,255,0.35)] hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-[clamp(18px,min(1.9vw,3dvh),26px)] h-[clamp(18px,min(1.9vw,3dvh),26px)] fill-current shrink-0" />
                  <span>{ctaLabel}</span>
                </button>
              </div>

              {/* CENTER VERTICAL DIVIDER */}
              <div
                aria-hidden="true"
                className="hidden md:block w-px self-stretch my-2 bg-[#3B82F6]/35"
              />

              {/* RIGHT HALF: Deep-Navy Tactical Pitch Diagram */}
              <div className="min-h-0 flex items-center justify-center w-full h-full">
                <div className="relative w-full h-full max-w-[540px] rounded-[20px] border-[1.5px] border-[#3B82F6]/85 bg-gradient-to-b from-[#041752]/95 via-[#03103C]/96 to-[#020A27]/98 overflow-hidden shadow-[inset_0_0_60px_rgba(37,99,235,0.24),0_0_24px_rgba(37,99,235,0.16)]">
                  {/* Pitch Markings */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-[5%] top-1/2 h-px bg-[#2563EB]/65"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[28%] aspect-square rounded-full border border-[#2563EB]/65"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#60A5FA]/80"
                  />

                  {/* Top Penalty Box & Arc */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[42%] h-[15%] border-b border-x border-[#2563EB]/65 rounded-b-lg"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-[15%] left-1/2 -translate-x-1/2 w-[18%] h-[6.5%] overflow-hidden"
                  >
                    <div className="w-full aspect-square -translate-y-1/2 rounded-full border border-[#2563EB]/55" />
                  </div>

                  {/* Bottom Penalty Box & Arc */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 w-[42%] h-[15%] border-t border-x border-[#2563EB]/65 rounded-t-lg"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-[15%] left-1/2 -translate-x-1/2 w-[18%] h-[6.5%] overflow-hidden"
                  >
                    <div className="w-full aspect-square rounded-full border border-[#2563EB]/55" />
                  </div>

                  {/* Dynamic Formation Tokens (ATT, MID [staggered if needed], DEF, GK) */}
                  <div className="relative z-10 h-full w-full flex flex-col justify-between py-[clamp(14px,3.2dvh,28px)] px-[clamp(12px,2.2vw,30px)]">
                    {visualRows.map((row, rowIdx) => {
                      const tokenClass = TOKEN_CLASS_BY_POS[row.pos];
                      return (
                        <div
                          key={row.key}
                          className="flex items-center justify-around gap-1.5"
                        >
                          {row.indices.map((slotIdx, i) => (
                            <span
                              key={`${row.key}-${slotIdx}`}
                              style={{ animationDelay: `${140 + rowIdx * 65 + i * 35}ms` }}
                              className={`sb-formation-token animate-pitch-dot rounded-full ${tokenClass} ${tokenSizeClass} font-display font-extrabold tracking-[0.03em] flex items-center justify-center shrink-0`}
                            >
                              {row.label}
                            </span>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
