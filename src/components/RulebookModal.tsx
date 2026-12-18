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
import { GAME_MODES, POWER_CARD_PLACEHOLDERS } from '../data/gddData';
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
    name: 'Legend',
    pts: '10 PTS',
    criteria: 'Retired Icons · 10P in ALL 4 Modes (Balanced, Country, Eliteman, Diverse)',
    badgeClass: 'border-amber-300/60 bg-amber-400/20 text-amber-100',
  },
  {
    name: 'Elite',
    pts: '7 PTS',
    criteria: 'OVR 87+ (or top league promotion)',
    badgeClass: 'border-purple-400/60 bg-purple-500/20 text-purple-200',
  },
  {
    name: 'Golden',
    pts: '5 PTS',
    criteria: 'OVR 80–86',
    badgeClass: 'border-amber-400/55 bg-amber-500/15 text-amber-200',
  },
  {
    name: 'Silver',
    pts: '3 PTS',
    criteria: 'OVR 70–79',
    badgeClass: 'border-slate-300/50 bg-slate-400/15 text-slate-200',
  },
  {
    name: 'Bronze',
    pts: '2 PTS',
    criteria: 'OVR Below 70',
    badgeClass: 'border-orange-500/50 bg-orange-950/40 text-orange-200',
  },
];

const FINISH_WAYS = [
  {
    title: '1. Final Whistle (Mode Rule Met + 3+ Clubmates)',
    timing: 'No Turn Limit Across Modes',
    bonus: '+15 PTS to Whistle Caller',
    requirement:
      'Fulfilling the active Mode Rule is mandatory in every mode — Balanced (5G·4S·2E), Eliteman (5+ Elite/Legend), Country (7+ same nationality in home domestic league), or Diverse (7+ different football leagues) — AND you must hold 3+ Hot Club teammates to call Final Whistle.',
    accent: 'border-blue-400/50 bg-[#081F56]/55',
    badge: 'text-blue-300',
  },
  {
    title: '2. 100-Point Knockout (100+ Squad Points Only)',
    timing: 'Anytime at 100+ Squad PTS',
    bonus: 'Waives -50P Mode Penalty + +15 PTS KO',
    requirement:
      'Reach 100+ Squad Points from your 11 player cards alone (Power Card bonus points do NOT count toward KO) to bypass the Mode Rule, waive the -50 PTS penalty, and end the match immediately (+15 PTS).',
    accent: 'border-purple-400/55 bg-purple-950/35',
    badge: 'text-purple-300',
  },
  {
    title: '3. Rule Break Final Whistle (Only Power That Bypasses Mode)',
    timing: 'Auto-Active at 5+ Hot Club',
    bonus: 'Waives -50P Mode Penalty + +15 PTS Whistle',
    requirement:
      'Other Power Cards only award bonus points and cannot finish the match. Holding 5+ players from the Hot Player’s club auto-activates Rule Break, the only Power Card that waives the Mode Rule so you can call Final Whistle.',
    accent: 'border-amber-400/55 bg-amber-950/35',
    badge: 'text-amber-300',
  },
  {
    title: '4. Empty Deck Reveal',
    timing: 'When Any Deck Runs Empty',
    bonus: 'Highest Net Score Wins',
    requirement:
      'Squad points count for every player! In all modes, failing to fulfill the Mode Rule deducts -50 PTS unless you hold Rule Break (5+ Hot Club) or reach 100-Point KO (100+ Squad Points from your 11 cards).',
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
      <div className="relative z-10 sb-modal-panel-90 rounded-3xl border border-blue-400/35 bg-[#041033]/95 shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
        {/* Header */}
        <div className="shrink-0 px-7 sm:px-9 py-4 border-b border-blue-400/25 bg-[#051438] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-[#C8102E]/20 border border-red-400/45 flex items-center justify-center text-red-300">
              <BookOpen className="w-7 h-7" />
            </div>
            <div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
                SquadBreak Official Rulebook
              </h2>
              <p className="text-sm sm:text-base text-slate-200 mt-0.5">
                4 Sports · 7 Leagues · Practice (0 XP) · 4 Modes (Legends = 10P) · 10 Auto Power Cards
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
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#C8102E] text-white text-base font-extrabold hover:bg-[#E11D38] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-4 h-4" />
                <span>Start Practice (0 XP)</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Rulebook"
              className="w-12 h-12 rounded-xl border border-blue-400/30 bg-[#081F56] text-slate-200 hover:text-white hover:bg-[#C8102E] flex items-center justify-center cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="shrink-0 px-7 sm:px-9 py-3.5 border-b border-blue-400/20 bg-[#020B24] flex items-center gap-3 sb-scroll-strip">
          {[
            { id: 'HOW_TO_PLAY' as RulebookTab, label: 'How to Play & Scoring', icon: ShieldCheck },
            { id: 'FINISH_WAYS' as RulebookTab, label: 'Ways to Finish', icon: Flag },
            { id: 'POWER_CARDS' as RulebookTab, label: '10 Power Cards', icon: Zap },
            { id: 'MODES_RANKS' as RulebookTab, label: 'Card Ranks & Modes', icon: Layers },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 h-11 px-5 rounded-xl border text-base font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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
        <div className="flex-1 min-h-0 overflow-y-auto p-6 sm:p-8 space-y-6">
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
                    Legends (10P) act as rarity jokers in Balanced Mode. Collect <span className="text-sky-300 font-bold">3+ Hot Player teammates</span> for the mandatory objective and <span className="text-blue-300 font-bold">4+ teammates</span> for a <span className="text-blue-300 font-bold">+10 PTS</span> squad bonus!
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
                    <div className="text-base sm:text-lg font-extrabold text-white mt-1 tabular-nums">Valid for All</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#020B24]/60 p-3.5">
                    <div className="text-xs text-slate-300 uppercase font-mono">2. Final Whistle</div>
                    <div className="text-base sm:text-lg font-extrabold text-blue-300 mt-1 tabular-nums">+15 PTS Caller</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-black/40 p-3.5">
                    <div className="text-xs text-slate-300 uppercase font-mono">3. 4+ Club</div>
                    <div className="text-base sm:text-lg font-extrabold text-amber-300 mt-1 tabular-nums">+20 PTS Auto</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-black/40 p-3.5">
                    <div className="text-xs text-slate-300 uppercase font-mono">4. 5+ Legends</div>
                    <div className="text-base sm:text-lg font-extrabold text-yellow-200 mt-1 tabular-nums">+10 PTS Auto</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-black/40 p-3.5">
                    <div className="text-xs text-slate-300 uppercase font-mono">5. Rule Miss</div>
                    <div className="text-base sm:text-lg font-extrabold text-rose-300 mt-1 tabular-nums">-50 PTS</div>
                  </div>
                </div>
                <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                  <strong className="text-white">All 4 Modes:</strong> Balanced (5G·4S·2E), Eliteman (5+ Elite/Legend), Country (7+ same nation in home domestic league), and Diverse (7+ different football leagues). Legends (10P) fill any rank in every mode, Rule Break (5+ Hot Club) waives the mode rule, and 100P KO is always available!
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
              {POWER_CARD_PLACEHOLDERS.map((pwr) => (
                <div
                  key={pwr.id}
                  className="rounded-2xl border border-white/10 bg-slate-900/75 p-5 flex flex-col justify-between gap-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-mono text-amber-300 uppercase">
                        {pwr.slotCode} · {pwr.shortRequirement}
                      </div>
                      <h3 className="font-display text-base sm:text-lg font-extrabold text-white mt-0.5">
                        {pwr.title}
                      </h3>
                    </div>
                    <span className="rounded-lg border border-blue-400/40 bg-blue-500/20 px-3 py-1 text-xs sm:text-sm font-mono font-bold text-blue-200 whitespace-nowrap shrink-0">
                      {pwr.bonusPoints ? `+${pwr.bonusPoints} PTS` : pwr.kind === 'LEGENDARY' ? '10P Legend' : 'Waive Mode'}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                    {pwr.architecturalNote}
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
