import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Flag,
  Layers,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { GAME_MODES } from '../data/gddData';
import { POWER_CARDS_REGISTRY } from '../data/powerCardsRegistry';
import {
  CARD_TIER_POINTS_LINE,
  CARD_TIER_RULES,
  MODE_SCORING_RULES,
  TEAMMATE_SYNERGY_RULES,
} from '../config/rulesConfig';
import { useGameCanvasPortalTarget } from './GameViewport';
import { StadiumBackdropLayer } from './StadiumBackdropLayer';

type RulebookTab = 'HOW_TO_PLAY' | 'FINISH_WAYS' | 'POWER_CARDS' | 'MODES_RANKS';

interface RulebookModalProps {
  onClose: () => void;
  initialTab?: RulebookTab;
  onStartPractice?: () => void;
}

const RANK_ROWS = [
  {
    name: 'Hot Player',
    pts: '30 PTS',
    criteria: 'Exact Featured Match Star (1 card per match)',
    badgeClass: 'border-yellow-400/65 bg-yellow-500/20 text-yellow-200',
  },
  {
    name: CARD_TIER_RULES.LEGEND.label,
    pts: `${CARD_TIER_RULES.LEGEND.points} PTS`,
    criteria: CARD_TIER_RULES.LEGEND.criteria,
    badgeClass: 'border-amber-300/60 bg-amber-400/20 text-amber-100',
  },
  {
    name: CARD_TIER_RULES.ELITE.label,
    pts: `${CARD_TIER_RULES.ELITE.points} PTS`,
    criteria: `${CARD_TIER_RULES.ELITE.criteria} (or top league promotion)`,
    badgeClass: 'border-purple-400/60 bg-purple-500/20 text-purple-200',
  },
  {
    name: CARD_TIER_RULES.GOLD.label,
    pts: `${CARD_TIER_RULES.GOLD.points} PTS`,
    criteria: CARD_TIER_RULES.GOLD.criteria,
    badgeClass: 'border-amber-400/55 bg-amber-500/15 text-amber-200',
  },
  {
    name: CARD_TIER_RULES.SILVER.label,
    pts: `${CARD_TIER_RULES.SILVER.points} PTS`,
    criteria: CARD_TIER_RULES.SILVER.criteria,
    badgeClass: 'border-slate-300/50 bg-slate-400/15 text-slate-200',
  },
  {
    name: CARD_TIER_RULES.BRONZE.label,
    pts: `${CARD_TIER_RULES.BRONZE.points} PTS`,
    criteria: CARD_TIER_RULES.BRONZE.criteria,
    badgeClass: 'border-orange-500/50 bg-orange-950/40 text-orange-200',
  },
];

const FINISH_WAYS = [
  {
    title: `1. Final Whistle (Mode Objectives + ${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ Hot Teammates)`,
    timing: 'No Turn Limit Across Modes',
    bonus: `+${MODE_SCORING_RULES.BALANCED.callerBonus}P Balanced/Mystery/Auction · +${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.callerBonus}P Lv.2–11`,
    requirement:
      `Complete your active Mode objectives and hold ${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ Hot Player teammates in a legal XI to call Final Whistle (+${MODE_SCORING_RULES.BALANCED.callerBonus} PTS in Balanced, Mystery & Auction; +${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.callerBonus} PTS in Lv.2–11 modes).`,
    accent: 'border-blue-400/50 bg-[#081F56]/55',
    badge: 'text-blue-300',
  },
  {
    title: `2. Knockout (${MODE_SCORING_RULES.BALANCED.koThreshold}P Balanced · ${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.koThreshold}P Mystery & Lv.2–11)`,
    timing: `${MODE_SCORING_RULES.BALANCED.koThreshold}P / ${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.koThreshold}P Instant KO`,
    bonus: `Waives Mode Penalty + +${MODE_SCORING_RULES.BALANCED.callerBonus}P / +${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.callerBonus}P`,
    requirement:
      `Hit ${MODE_SCORING_RULES.BALANCED.koThreshold}+ Squad PTS in Balanced Mode or ${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.koThreshold}+ Squad PTS in Mystery & Lv.2–11 modes from your 11 player cards alone to win immediately by Knockout and waive mode-miss penalties.`,
    accent: 'border-purple-400/55 bg-purple-950/35',
    badge: 'text-purple-300',
  },
  {
    title: `3. Rule Break Final Whistle (${TEAMMATE_SYNERGY_RULES.ruleBreakThreshold}+ Hot Teammates)`,
    timing: `Auto-Active at ${TEAMMATE_SYNERGY_RULES.ruleBreakThreshold}+ Clubmates`,
    bonus: `Waives -${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.missPenalty}P Penalty (Lv.2–11)`,
    requirement:
      `In Lv.2–11 Competitive modes, holding ${TEAMMATE_SYNERGY_RULES.ruleBreakThreshold}+ Hot Player teammates activates Rule Break, waiving the -${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.missPenalty} PTS rule-miss penalty. Balanced, Mystery & Auction modes always enforce their primary objectives.`,
    accent: 'border-amber-400/55 bg-amber-950/35',
    badge: 'text-amber-300',
  },
  {
    title: '4. Empty Deck / Bidding Exhausted',
    timing: 'Automatic Showdown',
    bonus: 'Highest Net Score Wins',
    requirement:
      `Squad points count for everyone! Balanced/Mystery/Auction apply -${MODE_SCORING_RULES.BALANCED.defeatPenalty}P (-${MODE_SCORING_RULES.BALANCED.totalMissPenalty}P in Balanced if objectives missed); Lv.2–11 modes apply -${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.missPenalty}P if missed without Rule Break or ${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.koThreshold}P KO.`,
    accent: 'border-sky-400/45 bg-sky-950/35',
    badge: 'text-sky-300',
  },
];

export const RulebookModal: React.FC<RulebookModalProps> = ({
  onClose,
  initialTab = 'HOW_TO_PLAY',
  onStartPractice,
}) => {
  const [tab, setTab] = useState<RulebookTab>(initialTab);
  const portalTarget = useGameCanvasPortalTarget();

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="SquadBreak Official Rulebook"
      className="sb-modal-backdrop z-50 bg-[#020A22]/85 backdrop-blur-md"
    >
      <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
      <div className="sb-rulebook-modal relative z-10 sb-modal-panel-90 rounded-3xl border border-blue-400/35 bg-[#041033]/95 shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
        {/* Header */}
        <div className="sb-rulebook-header shrink-0 px-4 sm:px-9 py-3 sm:py-4 border-b border-blue-400/25 bg-[#051438] flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-xl bg-[#C8102E]/20 border border-red-400/45 flex items-center justify-center text-red-300 shrink-0">
              <BookOpen className="w-5 h-5 sm:w-7 sm:h-7" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-4xl font-extrabold text-white leading-tight">
                SquadBreak Official Rulebook
              </h2>
              <p className="text-xs sm:text-base text-slate-200 mt-0.5">
                4 Sports · 7 Leagues · Practice (0 XP) · 4 Modes (Legends = 10P) · {POWER_CARDS_REGISTRY.length} Power Cards
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {onStartPractice && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartPractice();
                }}
                className="inline-flex items-center gap-2 h-10 sm:h-11 px-3 sm:px-5 rounded-xl bg-[#C8102E] text-white text-sm sm:text-base font-extrabold hover:bg-[#E11D38] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-4 h-4" />
                <span>Start Practice (0 XP)</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Rulebook"
              className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl border border-blue-400/30 bg-[#081F56] text-slate-200 hover:text-white hover:bg-[#C8102E] flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="sb-rulebook-tabs shrink-0 px-3 sm:px-9 py-2 sm:py-3.5 border-b border-blue-400/20 bg-[#020B24] flex items-center gap-2 sm:gap-3 sb-scroll-strip">
          {[
            { id: 'HOW_TO_PLAY' as RulebookTab, label: 'How to Play & Scoring', icon: ShieldCheck },
            { id: 'FINISH_WAYS' as RulebookTab, label: 'Ways to Finish', icon: Flag },
            { id: 'POWER_CARDS' as RulebookTab, label: `${POWER_CARDS_REGISTRY.length} Power Cards`, icon: Zap },
            { id: 'MODES_RANKS' as RulebookTab, label: 'Card Ranks & Modes', icon: Layers },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 h-9 sm:h-11 px-3 sm:px-5 rounded-xl border text-sm sm:text-base font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-blue-400 bg-[#2563EB] text-white'
                    : 'border-white/10 bg-[#051438] text-slate-200 hover:bg-[#081F56]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="sb-rulebook-body flex-1 min-h-0 overflow-y-auto p-4 sm:p-8 space-y-4 sm:space-y-6">
          {tab === 'HOW_TO_PLAY' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="rounded-2xl border border-white/10 bg-[#051438]/80 p-6 space-y-2.5">
                  <div className="text-sm font-mono uppercase tracking-wider text-blue-300 font-bold">
                    Step 1 · Deal & Draw
                  </div>
                  <div className="font-display text-xl sm:text-2xl font-bold text-white">
                    Draft Your Starting XI
                  </div>
                  <p className="text-base text-slate-200 leading-relaxed">
                    Pick a sport, choose Practice (tutorial popups, 0 XP) or Single Player, select Mode &amp; 2–5 Players, pick Formation, and hit Kick Off to inspect the Hot Player popup!
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-6 space-y-2.5">
                  <div className="text-sm font-mono uppercase tracking-wider text-amber-300 font-bold">
                    Step 2 · Swap or Throw
                  </div>
                  <div className="font-display text-xl sm:text-2xl font-bold text-white">
                    Upgrade Matching Positions
                  </div>
                  <p className="text-base text-slate-200 leading-relaxed">
                    Place your drawn card into any matching position slot on your pitch (GK → GK, DEF → DEF, etc.) to throw the old player out, or throw the drawn card straight away. Duplicate athletes are blocked.
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-6 space-y-2.5">
                  <div className="text-sm font-mono uppercase tracking-wider text-purple-300 font-bold">
                    Step 3 · Synergize & Win
                  </div>
                  <div className="font-display text-xl sm:text-2xl font-bold text-white">
                    Legends = 10P · Teammate Synergy
                  </div>
                  <p className="text-base text-slate-200 leading-relaxed">
                    Legends ({CARD_TIER_RULES.LEGEND.points}P) act as rarity jokers in Balanced Mode. Collect <span className="text-sky-300 font-bold">{TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ Hot Player teammates</span> for the mandatory objective, <span className="text-blue-300 font-bold">{TEAMMATE_SYNERGY_RULES.bonusThreshold}+ teammates = +{TEAMMATE_SYNERGY_RULES.bonusPoints} PTS</span>, and <span className="text-amber-300 font-bold">{TEAMMATE_SYNERGY_RULES.tier2BonusThreshold}+ teammates = +{TEAMMATE_SYNERGY_RULES.tier2BonusPoints} PTS</span>!
                  </p>
                </div>
              </div>

              {/* Exact Score Formula */}
              <div className="rounded-2xl border border-blue-400/35 bg-[#051438]/80 p-6 space-y-4">
                <div className="flex items-center gap-2.5 text-lg font-display font-bold text-blue-200">
                  <Trophy className="w-5 h-5 text-amber-300" />
                  <span>Exact Match Point System (Live in HUD)</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
                  <div className="rounded-xl border border-white/10 bg-[#020B24]/60 p-3.5">
                    <div className="text-xs text-slate-300 uppercase font-mono">1. Squad Pts</div>
                    <div className="text-base sm:text-lg font-extrabold text-white mt-1 tabular-nums">{CARD_TIER_POINTS_LINE.split(' · ').slice(0, 3).join(' · ')}</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#020B24]/60 p-3.5">
                    <div className="text-xs text-slate-300 uppercase font-mono">2. Final Whistle</div>
                    <div className="text-base sm:text-lg font-extrabold text-blue-300 mt-1 tabular-nums">+{MODE_SCORING_RULES.BALANCED.callerBonus}P / +{MODE_SCORING_RULES.CLASSIC_COMPETITIVE.callerBonus}P</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-black/40 p-3.5">
                    <div className="text-xs text-slate-300 uppercase font-mono">3. {TEAMMATE_SYNERGY_RULES.bonusThreshold}+ / {TEAMMATE_SYNERGY_RULES.tier2BonusThreshold}+ Hot Club</div>
                    <div className="text-base sm:text-lg font-extrabold text-amber-300 mt-1 tabular-nums">+{TEAMMATE_SYNERGY_RULES.bonusPoints}P / +{TEAMMATE_SYNERGY_RULES.tier2BonusPoints}P</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-black/40 p-3.5">
                    <div className="text-xs text-slate-300 uppercase font-mono">4. Knockout</div>
                    <div className="text-base sm:text-lg font-extrabold text-yellow-200 mt-1 tabular-nums">{MODE_SCORING_RULES.BALANCED.koThreshold}P / {MODE_SCORING_RULES.CLASSIC_COMPETITIVE.koThreshold}P</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-black/40 p-3.5">
                    <div className="text-xs text-slate-300 uppercase font-mono">5. Penalty</div>
                    <div className="text-base sm:text-lg font-extrabold text-rose-300 mt-1 tabular-nums">-{MODE_SCORING_RULES.BALANCED.defeatPenalty}P / -{MODE_SCORING_RULES.CLASSIC_COMPETITIVE.missPenalty}P</div>
                  </div>
                </div>
                <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                  <strong className="text-white">Shared Tier Scoring ({CARD_TIER_POINTS_LINE}):</strong> Balanced uses {MODE_SCORING_RULES.BALANCED.koThreshold}-Pt KO (+{MODE_SCORING_RULES.BALANCED.callerBonus}P bonus, -{MODE_SCORING_RULES.BALANCED.defeatPenalty}P defeat or -{MODE_SCORING_RULES.BALANCED.totalMissPenalty}P if objectives missed); Mystery uses {MODE_SCORING_RULES.MYSTERY.koThreshold}-Pt KO (+{MODE_SCORING_RULES.MYSTERY.callerBonus}P); Auction targets {MODE_SCORING_RULES.AUCTION.winningPointsTarget}+ PTS (+{MODE_SCORING_RULES.AUCTION.callerBonus}P); Lv.2–11 modes use {MODE_SCORING_RULES.CLASSIC_COMPETITIVE.koThreshold}-Pt KO (+{MODE_SCORING_RULES.CLASSIC_COMPETITIVE.callerBonus}P caller, -{MODE_SCORING_RULES.CLASSIC_COMPETITIVE.missPenalty}P if missed without Rule Break).
                </p>
              </div>
            </div>
          )}

          {tab === 'FINISH_WAYS' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {FINISH_WAYS.map((way) => (
                <div
                  key={way.title}
                  className={`rounded-2xl border p-5 sm:p-6 space-y-2.5 ${way.accent}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg sm:text-xl font-extrabold text-white">
                      {way.title}
                    </h3>
                    <span className={`text-xs sm:text-sm font-mono font-bold ${way.badge}`}>
                      {way.timing}
                    </span>
                  </div>
                  <div className="inline-block rounded-lg border border-white/15 bg-black/40 px-3 py-1 text-sm font-bold text-amber-200">
                    {way.bonus}
                  </div>
                  <p className="text-sm sm:text-base text-slate-100 leading-relaxed">{way.requirement}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'POWER_CARDS' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {POWER_CARDS_REGISTRY.map((pwr) => (
                <div
                  key={pwr.id}
                  className="rounded-2xl border border-white/10 bg-slate-900/75 p-5 flex flex-col justify-between gap-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-mono text-amber-300 uppercase">
                        {pwr.badgeCode} · {pwr.activationCondition}
                      </div>
                      <h3 className="font-display text-base sm:text-lg font-extrabold text-white mt-0.5">
                        {pwr.title}
                      </h3>
                    </div>
                    <span className="rounded-lg border border-blue-400/40 bg-blue-500/20 px-3 py-1 text-xs sm:text-sm font-mono font-bold text-blue-200 whitespace-nowrap shrink-0">
                      {pwr.baseBonusPoints > 0
                        ? `+${pwr.baseBonusPoints} PTS`
                        : pwr.category === 'TRADE'
                        ? 'Legend Trade'
                        : pwr.badgeCode}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                    {pwr.effectDescription}
                  </p>
                </div>
              ))}
            </div>
          )}

          {tab === 'MODES_RANKS' && (
            <div className="space-y-5">
              <div>
                <div className="text-sm font-mono uppercase tracking-wider text-slate-300 mb-3 flex items-center gap-2 font-bold">
                  <Award className="w-4 h-4 text-amber-300" />
                  <span>Card Tiers & Point Values</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {RANK_ROWS.map((row) => (
                    <div
                      key={row.name}
                      className="rounded-xl border border-white/10 bg-[#051438]/75 px-4 py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-base sm:text-lg font-bold text-white">{row.name}</div>
                        <div className="text-sm text-slate-300">{row.criteria}</div>
                      </div>
                      <span
                        className={`rounded-lg border px-3 py-1 text-sm font-mono font-extrabold whitespace-nowrap shrink-0 ${row.badgeClass}`}
                      >
                        {row.pts}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-sm font-mono uppercase tracking-wider text-slate-300 mb-3 flex items-center gap-2 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-blue-300" />
                  <span>4 Competitive Modes + Practice (0 XP) · Legends = 10P in All</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {GAME_MODES.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-white/10 bg-slate-900/70 p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-base sm:text-lg font-extrabold text-white">
                          {m.title}
                        </span>
                        <span className="text-sm font-mono text-rose-300 font-bold">
                          -{m.penaltyPoints}P if missed
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-amber-200">{m.shortTag}</div>
                      <p className="text-sm text-slate-300 leading-relaxed">{m.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return portalTarget ? createPortal(modal, portalTarget) : modal;
};
