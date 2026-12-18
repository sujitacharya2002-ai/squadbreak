import React, { useState } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart2,
  BookOpen,
  CheckCircle2,
  Crown,
  Eye,
  Home,
  Play,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  ShieldOff,
  Sparkles,
  Star,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  LeagueName,
  POWER_CARD_PLACEHOLDERS,
  PlayerCard,
  Position,
  RuleCardSpec,
  XpLeaderboardEntry,
  getRuleDisplay,
  resolveFormation,
} from '../data/gddData';
import { StadiumBackdropLayer } from './StadiumBackdropLayer';
import { PlayerTradingCard, SpecialHeroCard } from './PlayerTradingCard';
import { PowerCardKind, PowerTradingCard } from './PowerTradingCard';
import {
  getLevelSpec,
  type SinglePlayerMatchRewardSummary,
  type SinglePlayerState,
} from '../utils/singlePlayerProgression';
import type { GameModeId } from '../data/gameModesRegistry';
import type { PowerCardId } from '../data/powerCardsRegistry';
import type { VictoryType } from '../engine/matchEngine';
import { getSinglePlayerCardBasePoints } from '../data/playerMetadata';

export interface EvaluatedRuleResult {
  rule: RuleCardSpec;
  passed: boolean;
  progress: string;
  adjustment: number;
}

export interface MatchRankingRow {
  seatIndex: number;
  id: string;
  name: string;
  formationCode: string;
  formationId?: string;
  pitchSlots?: Record<string, PlayerCard | null>;
  count: number;
  pitchCards: PlayerCard[];
  basePoints: number;
  teammateBonusPoints?: number;
  completionBonus: number;
  powerBonusPts: number;
  super7Bonus?: number;
  super7Rank?: string | null;
  gameUpCallerBonus: number;
  nonGameUpPenalty: number;
  defeatPenaltyPoints?: number;
  incompleteObjectivesPenaltyPoints?: number;
  isComplete: boolean;
  incompletePenalty: number;
  rulePassed: boolean;
  passedRulesCount: number;
  totalRulesCount: number;
  ruleAdjustment: number;
  ruleResults: EvaluatedRuleResult[];
  ruleBreakActive: boolean;
  koEligible?: boolean;
  xpEligible: boolean;
  netScore: number;
  legendCount: number;
  goldenCount: number;
}

interface MatchIntroOverlayProps {
  league: LeagueName;
  formationCode: string;
  formationName: string;
  playerCount: number;
  specialCard: PlayerCard;
  activeRules: RuleCardSpec[];
  isPracticeMode?: boolean;
  inMatch?: boolean;
  onKickOff: () => void;
}

export const MatchIntroOverlay: React.FC<MatchIntroOverlayProps> = ({
  league,
  formationCode,
  formationName,
  playerCount,
  specialCard,
  activeRules,
  isPracticeMode = false,
  inMatch = false,
  onKickOff,
}) => {
  const statLabels =
    specialCard.position === 'GK'
      ? ['DIV', 'HAN', 'KIC', 'REF', 'SPD', 'POS']
      : ['PAC', 'SHO', 'PAS', 'DRI', 'DEF', 'PHY'];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hot Player Reveal"
      className="sb-modal-backdrop z-[70] bg-[#020A22]/85 backdrop-blur-md"
    >
      <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
      <div className="relative z-10 sb-modal-panel-90 animate-overlay-pop rounded-2xl border border-blue-400/45 bg-[#051438]/95 text-white shadow-2xl">
        <div className="shrink-0 px-7 sm:px-9 py-4 border-b border-blue-400/25 bg-[#041033] flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <img
              src="/src/assets/images/squadbreak_logo_emblem_1797579188629.jpg"
              alt="SquadBreak emblem"
              referrerPolicy="no-referrer"
              className="w-13 h-13 rounded-xl object-cover border border-blue-400/55 shrink-0"
            />
            <div className="min-w-0">
              <div className="font-mono text-sm sm:text-base font-semibold text-amber-300 truncate">
                {isPracticeMode ? 'PRACTICE (0 XP) · ' : ''}
                {league} · {playerCount} Players · {formationCode} ({formationName})
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white leading-tight truncate">
                Hot Player, Match Rules &amp; Power Chart
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onKickOff}
            aria-label="Close Hot Player popup"
            className="w-12 h-12 rounded-xl border border-white/25 bg-white/10 text-white hover:bg-rose-500/80 hover:border-rose-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-7 items-start">
          {/* Left: Hot Player Card + Clean Spaced Player Info & Attributes */}
          <div className="md:col-span-5 rounded-2xl border border-amber-400/35 bg-black/35 p-6 space-y-5">
            <div className="flex flex-col min-[380px]:flex-row items-center gap-6">
              <div className="w-[168px] sm:w-[200px] shrink-0">
                <SpecialHeroCard card={specialCard} />
              </div>

              <div className="min-w-0 w-full flex-1 space-y-3 text-center min-[380px]:text-left">
                <div className="space-y-1">
                  <div className="font-mono text-sm font-bold text-amber-300 uppercase tracking-wider">
                    Designated Hot Player · Teammate Anchor
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight break-words">
                    {specialCard.name}
                  </div>
                  <div className="text-lg text-sky-200 font-bold">
                    {specialCard.club}
                  </div>
                </div>

                <div className="space-y-1.5 border-t border-white/10 pt-3 text-sm sm:text-base font-mono text-slate-200">
                  <div>
                    {specialCard.nationality} ·{' '}
                    {specialCard.fc27Position === 'ATK' ? 'ATT' : specialCard.fc27Position} (
                    {specialCard.position === 'ATK' ? 'ATT' : specialCard.position})
                  </div>
                  <div className="text-amber-200 font-bold">
                    OVR {specialCard.fifaRating} · {specialCard.preferredFoot} Foot
                  </div>
                  <div className="text-slate-300 text-sm">
                    {specialCard.skillMoves}★ Skill · {specialCard.weakFoot}★ Weak Foot
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-6 gap-2.5 pt-3 border-t border-white/10">
              {statLabels.map((lbl, idx) => (
                <div
                  key={lbl}
                  className="rounded-xl border border-white/10 bg-black/45 py-2.5 text-center"
                >
                  <div className="font-mono text-xs text-slate-300">{lbl}</div>
                  <div className="font-display text-lg font-extrabold text-white tabular-nums">
                    {specialCard.stats[idx]}
                  </div>
                </div>
              ))}
            </div>

            {specialCard.playstyles.length > 0 && (
              <div className="text-sm font-mono text-blue-200/90 border-t border-white/10 pt-3">
                <span className="text-slate-300 uppercase mr-1.5">Playstyles:</span>
                {specialCard.playstyles.slice(0, 4).join(' · ')}
              </div>
            )}

            <div className="rounded-xl border border-red-400/35 bg-[#C8102E]/15 px-5 py-3.5 text-sm sm:text-base text-slate-100 leading-relaxed">
              <span className="font-bold text-amber-300">Club Teammates:</span> Collect{' '}
              <span className="font-bold text-white">3 {specialCard.club} teammates</span> to complete the mandatory teammate objective, and{' '}
              <span className="font-bold text-blue-300">4+ teammates for +10 Squad PTS</span>. The Hot Player cannot be drafted into any XI.
            </div>
            {!isPracticeMode && (
              <div className="rounded-xl border border-blue-400/35 bg-blue-500/12 px-5 py-3.5 text-sm sm:text-base text-blue-100 leading-snug">
                <span className="font-bold text-blue-300">Collection Reward:</span> Winning this match permanently adds{' '}
                <strong className="text-white">{specialCard.name}</strong> to your SquadBreak Player Collection.
              </div>
            )}
          </div>

          {/* Right: Active Mode + Point Rules + Power Chart */}
          <div className="md:col-span-7 space-y-5">
            <div className="rounded-2xl border border-blue-400/25 bg-[#041033]/85 p-6 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-mono">
                <span className="text-blue-300 font-semibold">
                  Active Mode · Bronze 1P · Silver 3P · Gold 5P · Elite 7P · Legend 10P
                </span>
                <span className="text-amber-300 font-bold">
                  {activeRules[0]?.id === 'mode-balance' ? '85-Pt Automatic KO' : '100-Pt KO'}
                </span>
              </div>
              {activeRules.map((rule) => {
                const disp = getRuleDisplay(rule, league);
                return (
                  <div
                    key={rule.id}
                    className="rounded-xl border border-white/10 bg-[#020B24]/60 px-5 py-4 flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="font-display text-lg sm:text-xl font-bold text-white">
                        {disp.title}
                      </div>
                      <p className="text-base text-slate-200 leading-relaxed mt-1">{disp.description}</p>
                    </div>
                  </div>
                );
              })}
              <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-3.5 pt-1 text-sm font-mono">
                <div className="rounded-xl border border-white/10 bg-[#020B24]/65 px-4 py-3">
                  <div className="text-slate-300">Match Winner</div>
                  <div className="text-blue-300 font-bold text-base mt-1">
                    {activeRules[0]?.id === 'mode-balance' ? '+20 PTS Bonus' : '+15 PTS Caller'}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#020B24]/65 px-4 py-3">
                  <div className="text-slate-300">4+ Hot Club</div>
                  <div className="text-amber-300 font-bold text-base mt-1">+10 Squad PTS</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#020B24]/65 px-4 py-3">
                  <div className="text-slate-300">Defeat Penalty</div>
                  <div className="text-red-300 font-bold text-base mt-1">
                    {activeRules[0]?.id === 'mode-balance' ? '-20P (-40P if miss)' : '-50P if miss'}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-blue-400/25 bg-[#041033]/85 p-6 space-y-3.5">
              <div className="flex items-center justify-between gap-2 font-mono text-sm">
                <span className="font-semibold text-amber-300">
                  Power Chart ({POWER_CARD_PLACEHOLDERS.length} Match Powers)
                </span>
                <span className="text-blue-300 text-sm">Auto-Activates Live</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                {POWER_CARD_PLACEHOLDERS.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-white/10 bg-[#020B24]/65 px-3.5 py-2.5 space-y-1"
                  >
                    <div className="font-display text-sm font-bold text-white truncate">
                      {p.title.replace(' Card', '')}
                    </div>
                    <div className="text-xs font-mono text-amber-300 truncate">
                      {p.shortRequirement}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onKickOff}
              className="w-full h-14 px-8 rounded-xl bg-gradient-to-r from-[#C8102E] to-[#E11D38] text-white font-display text-lg font-extrabold flex items-center justify-center gap-2.5 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shadow-lg"
            >
              <Play className="w-5 h-5 fill-current" />
              {inMatch ? 'Back to Match' : 'Enter Arena'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface LegendTradeOverlayProps {
  league: LeagueName;
  qualifyingClubs: string[];
  usedLegendClubs: string[];
  pitchEntries: Array<[string, PlayerCard]>;
  availableLegends: PlayerCard[];
  onConfirmLegend: (legend: PlayerCard, targetSlotKey: string) => void;
  onClose: () => void;
}

const LEGEND_POSITION_TABS: Array<{ id: 'ALL' | Position; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'ATK', label: 'ATT' },
  { id: 'MID', label: 'MID' },
  { id: 'DEF', label: 'DEF' },
  { id: 'GK', label: 'GK' },
];

export const LegendTradeOverlay: React.FC<LegendTradeOverlayProps> = ({
  league: _league,
  qualifyingClubs,
  usedLegendClubs,
  pitchEntries,
  availableLegends,
  onConfirmLegend,
  onClose,
}) => {
  const [selectedPosition, setSelectedPosition] = useState<'ALL' | Position>('ALL');
  const [legendSearch, setLegendSearch] = useState<string>('');
  const [selectedLegend, setSelectedLegend] = useState<PlayerCard | null>(null);

  const qualifyingSet = new Set(qualifyingClubs);

  const normalizedQuery = legendSearch.trim().toLowerCase();
  const filteredLegends = availableLegends.filter((leg) => {
    if (selectedPosition !== 'ALL' && leg.position !== selectedPosition) return false;
    if (!normalizedQuery) return true;
    return (
      leg.name.toLowerCase().includes(normalizedQuery) ||
      leg.club.toLowerCase().includes(normalizedQuery) ||
      leg.nationality.toLowerCase().includes(normalizedQuery)
    );
  });

  const matchingPositionEntries = selectedLegend
    ? [...pitchEntries]
        .filter(([, card]) => card.position === selectedLegend.position)
        .sort((a, b) => {
          const aQual = qualifyingSet.has(a[1].club) ? 0 : 1;
          const bQual = qualifyingSet.has(b[1].club) ? 0 : 1;
          if (aQual !== bQual) return aQual - bQual;
          return a[1].points - b[1].points;
        })
    : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Legendary Card Trade"
      className="sb-modal-backdrop z-[70] bg-[#020A22]/85 backdrop-blur-md"
    >
      <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
      <div className="relative z-10 sb-modal-panel-75 animate-overlay-pop rounded-2xl border border-blue-400/45 bg-[#051438]/95 text-white shadow-2xl">
        <div className="shrink-0 px-4 sm:px-5 py-2.5 border-b border-blue-400/20 bg-[#041033] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Crown className="w-5 h-5 text-[#F5E4B8] shrink-0" />
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-white leading-tight">
                Legendary Card Exchange · Any Club or Country (10 PTS)
              </h3>
              <p className="text-[11px] text-blue-200/85">
                Unlocked via 3+ from{' '}
                <span className="font-semibold text-[#F5E4B8]">{qualifyingClubs.join(', ')}</span>
                {usedLegendClubs.length > 0 && (
                  <span className="text-slate-400"> · Used: {usedLegendClubs.join(', ')}</span>
                )}
                <span className="text-amber-300 font-semibold"> · No repeated players (even Legends)</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legend trade"
            className="px-3 py-1.5 rounded-lg border border-white/15 bg-white/5 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>
        </div>

        {/* Step Progress Strip */}
        <div className="shrink-0 px-4 sm:px-5 py-2 border-b border-white/10 bg-[#020B24]/55 flex items-center gap-3 text-xs font-mono">
          <span
            className={`font-bold ${
              !selectedLegend ? 'text-[#F5E4B8]' : 'text-blue-300'
            }`}
          >
            1. Select Legend
          </span>
          <span className="text-white/25">→</span>
          <span
            className={`font-bold ${
              selectedLegend ? 'text-[#F5E4B8]' : 'text-slate-500'
            }`}
          >
            2. Choose Player to Replace
          </span>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-4 space-y-3">
          {!selectedLegend ? (
            /* Step 1: Select Legendary Card with Position Selector Bar */
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="font-mono text-xs font-bold text-[#F5E4B8]">
                  Step 1 · Select Any 10-Point Legend (Any Club or Country)
                </div>

                {/* Search + Position Filter Bar */}
                <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end">
                  <div className="relative flex-1 min-w-[240px] max-w-[440px]">
                    <Search className="w-4 h-4 text-sky-300/75 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={legendSearch}
                      onChange={(e) => setLegendSearch(e.target.value)}
                      placeholder="Search Legend by name, club, or nation..."
                      className="w-full h-10 pl-9 pr-3 rounded-xl border border-blue-400/35 bg-[#020A22] text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-300"
                    />
                  </div>

                  <div
                    role="tablist"
                    aria-label="Filter legends by position"
                    className="inline-flex items-center gap-1 p-1 rounded-xl bg-black/45 border border-white/15 shrink-0"
                  >
                    {LEGEND_POSITION_TABS.map((tab) => {
                      const count =
                        tab.id === 'ALL'
                          ? availableLegends.length
                          : availableLegends.filter((l) => l.position === tab.id).length;
                      const isActive = selectedPosition === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => setSelectedPosition(tab.id)}
                          className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                            isActive
                              ? 'bg-amber-400 text-slate-950 shadow'
                              : 'text-slate-200 hover:bg-white/10'
                          }`}
                        >
                          {tab.label} ({count})
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {filteredLegends.length > 0 ? (
                <div className="grid grid-cols-2 min-[400px]:grid-cols-3 sm:grid-cols-5 lg:grid-cols-6 gap-3">
                  {filteredLegends.map((legend) => (
                    <div key={legend.variantId} className="max-w-[144px] w-full mx-auto">
                      <PlayerTradingCard
                        card={legend}
                        compact
                        highlightSwap
                        actionHint={`Select ${legend.position}`}
                        onClick={() => setSelectedLegend(legend)}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-white/10 bg-black/25 p-6 text-center text-xs text-slate-300">
                  No available {selectedPosition} legends left in the pool. Pick another position above.
                </div>
              )}
            </div>
          ) : (
            /* Step 2: Ask Which Matching-Position Player in Playing XI to Replace */
            <div className="space-y-3">
              <div className="rounded-xl border border-[#F5E4B8]/40 bg-amber-950/25 p-2.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-[54px] shrink-0">
                    <PlayerTradingCard card={selectedLegend} pitchSize />
                  </div>
                  <div>
                    <div className="font-mono text-[10px] font-bold text-[#F5E4B8] uppercase tracking-wider">
                      Selected Legend · {selectedLegend.position} · 10 PTS
                    </div>
                    <div className="font-display text-sm sm:text-base font-bold text-white">
                      {selectedLegend.name}
                    </div>
                    <div className="text-[11px] text-blue-200/85">
                      Click any {selectedLegend.position} player below to replace them in your Playing XI.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedLegend(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/20 bg-white/10 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Change Legend
                </button>
              </div>

              <div className="font-mono text-xs font-bold text-blue-300">
                Step 2 · Select Which {selectedLegend.position} Player to Replace
              </div>

              <div className="grid grid-cols-2 min-[400px]:grid-cols-3 sm:grid-cols-5 gap-2.5">
                {matchingPositionEntries.map(([slotKey, card]) => {
                  const isSameClub = qualifyingSet.has(card.club);
                  return (
                    <div key={slotKey} className="space-y-1 max-w-[116px] w-full mx-auto">
                      <PlayerTradingCard
                        card={card}
                        compact
                        highlightSwap
                        actionHint="Replace"
                        onClick={() => onConfirmLegend(selectedLegend, slotKey)}
                      />
                      <div className="text-center font-mono text-[10px] truncate">
                        {isSameClub ? (
                          <span className="text-[#F5E4B8]">{card.club} (3+)</span>
                        ) : (
                          <span className="text-slate-300">{card.points}P · {card.club}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface QuickReferenceOverlayProps {
  tab: 'RULES' | 'XP';
  onChangeTab: (tab: 'RULES' | 'XP') => void;
  league: LeagueName;
  ruleResults: EvaluatedRuleResult[];
  rulePassed: boolean;
  ruleBreakActive: boolean;
  koEligible?: boolean;
  specialCard: PlayerCard | null;
  sortedXpBoard?: XpLeaderboardEntry[];
  hideXpTab?: boolean;
  onClose: () => void;
}

export const QuickReferenceOverlay: React.FC<QuickReferenceOverlayProps> = ({
  tab,
  onChangeTab,
  league,
  ruleResults,
  rulePassed,
  ruleBreakActive,
  koEligible = false,
  specialCard,
  sortedXpBoard = [],
  hideXpTab = false,
  onClose,
}) => {
  const effectiveTab = hideXpTab ? 'RULES' : tab;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Match Rules and Standings"
      className="sb-modal-backdrop z-[70] bg-[#020A22]/85 backdrop-blur-md"
    >
      <StadiumBackdropLayer variant="dark" opacityClass="opacity-35" />
      <div className="relative z-10 sb-modal-panel-75 animate-overlay-pop rounded-2xl border border-blue-400/35 bg-[#051438]/95 text-white shadow-2xl">
        <div className="shrink-0 px-4 sm:px-5 py-2.5 border-b border-blue-400/20 bg-[#041033] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#020B24]/70 border border-blue-400/25">
            <button
              type="button"
              onClick={() => onChangeTab('RULES')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                effectiveTab === 'RULES'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Modes &amp; Scoring
            </button>
            {!hideXpTab && (
              <button
                type="button"
                onClick={() => onChangeTab('XP')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  effectiveTab === 'XP'
                    ? 'bg-[#C8102E] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                XP Leaderboard
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close overlay"
            className="px-3 py-1.5 rounded-lg border border-blue-400/25 bg-[#081F56] text-xs font-semibold text-slate-200 hover:bg-[#0D2B75] cursor-pointer whitespace-nowrap"
          >
            Back to Table
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-4">
          {effectiveTab === 'RULES' ? (
            <div className="space-y-3">
              {/* Top Row: Universal Rule + Active Modes Side by Side */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                <div className="md:col-span-5 rounded-xl border border-red-400/40 bg-[#C8102E]/15 p-3 space-y-1 flex flex-col justify-center">
                  <div className="flex items-center gap-1.5 font-display text-xs font-bold text-amber-300 uppercase tracking-wider">
                    <Sparkles className="w-3.5 h-3.5" />
                    Universal Match Finish Rule
                  </div>
                  <p className="text-[11.5px] text-slate-200 leading-snug">
                    Hold at least <span className="font-bold text-amber-300">3 players from {specialCard ? specialCard.club : 'the Hot Player club'}</span> to call Final Whistle. <span className="text-amber-200 font-semibold">No player can be repeated, even Legends.</span>
                  </p>
                </div>

                <div className="md:col-span-7 rounded-xl border border-blue-400/20 bg-[#041033]/85 p-3 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-amber-300 font-semibold">
                      Active {league} Modes ({ruleResults.length})
                    </span>
                    {rulePassed ? (
                      <span className="inline-flex items-center gap-1 text-blue-300 font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        Mode Met · Final Whistle Ready
                      </span>
                    ) : ruleBreakActive ? (
                      <span className="inline-flex items-center gap-1 text-sky-300 font-semibold">
                        <ShieldOff className="w-3 h-3" />
                        Waived via Rule Break
                      </span>
                    ) : koEligible ? (
                      <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                        <Trophy className="w-3 h-3" />
                        Waived via 100P KO
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-red-300 font-semibold">
                        <ShieldAlert className="w-3 h-3" />
                        Required Unless Rule Break or 100P KO
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    {ruleResults.map((res) => {
                      const disp = getRuleDisplay(res.rule, league);
                      const waived = ruleBreakActive || koEligible;
                      return (
                        <div
                          key={res.rule.id}
                          className={`rounded-lg border px-2.5 py-1.5 space-y-0.5 ${
                            res.passed
                              ? 'border-blue-400/45 bg-blue-500/15'
                              : 'border-white/10 bg-[#020B24]/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-xs font-bold text-white">
                              {disp.title}
                            </span>
                            <div className="flex items-center gap-2 font-mono text-[10.5px] shrink-0">
                              <span className="text-amber-300 tabular-nums">
                                +{res.rule.bonusPoints} / {waived ? '0' : `-${res.rule.penaltyPoints}`}P
                              </span>
                              {res.passed ? (
                                <span className="text-blue-300 font-semibold">Met ({res.progress})</span>
                              ) : ruleBreakActive ? (
                                <span className="text-sky-300 font-semibold">Rule Break ({res.progress})</span>
                              ) : koEligible ? (
                                <span className="text-amber-300 font-semibold">100P KO ({res.progress})</span>
                              ) : (
                                <span className="text-red-300 font-semibold">{res.progress}</span>
                              )}
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-300 leading-snug">{disp.description}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Middle Row: 4 Tier Scoring Boxes */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="rounded-lg border border-sky-400/50 bg-sky-500/10 p-2">
                  <div className="font-mono text-[9.5px] text-sky-300">4+ TEAMMATES BONUS</div>
                  <div className="font-display text-base font-bold text-white tabular-nums leading-tight">+10 PTS</div>
                  <div className="text-[10.5px] text-sky-200 truncate">Hot Club Synergy</div>
                </div>
                <div className="rounded-lg border border-[#E6D8B8]/50 bg-[#D4AF37]/10 p-2">
                  <div className="font-mono text-[9.5px] text-[#F5E4B8]">LEGENDS · JOKER</div>
                  <div className="font-display text-base font-bold text-white tabular-nums leading-tight">10 PTS</div>
                  <div className="text-[10.5px] text-[#EFE2C0] truncate">Fills Missing Rarity Slots</div>
                </div>
                <div className="rounded-lg border border-purple-400/45 bg-purple-500/10 p-2">
                  <div className="font-mono text-[9.5px] text-purple-300">ELITE (7P) / GOLD (5P)</div>
                  <div className="font-display text-base font-bold text-white tabular-nums leading-tight">7 / 5 PTS</div>
                  <div className="text-[10.5px] text-slate-300 truncate">87–97 Elite · 80–86 Gold</div>
                </div>
                <div className="rounded-lg border border-slate-400/35 bg-slate-500/10 p-2">
                  <div className="font-mono text-[9.5px] text-slate-300">SILVER (3P) / BRONZE (1P)</div>
                  <div className="font-display text-base font-bold text-white tabular-nums leading-tight">3 / 1 PTS</div>
                  <div className="text-[10.5px] text-slate-300 truncate">70–79 Silver · &lt;70 Bronze</div>
                </div>
              </div>

              {/* Bottom Row: All 10 Collectible Power Cards in Compact 5-Col Grid */}
              <div className="space-y-1.5">
                <div className="font-mono text-[11px] font-semibold text-blue-300">
                  {POWER_CARD_PLACEHOLDERS.length} Soccer Power Cards (Auto-Activating Live + Legendary Trade)
                </div>
                <div className="grid grid-cols-2 min-[400px]:grid-cols-3 sm:grid-cols-5 gap-2">
                  {POWER_CARD_PLACEHOLDERS.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-blue-400/20 bg-[#041033]/75 p-2 flex flex-col items-center text-center gap-1"
                    >
                      <div className="w-[60px] sm:w-[66px]">
                        <PowerTradingCard kind={p.kind} state="showcase" />
                      </div>
                      <p className="text-[10px] text-slate-300 leading-tight line-clamp-2">
                        {p.shortRequirement}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-blue-400/20 bg-[#041033]/80">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-blue-400/20 text-blue-200/90">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Rank</th>
                    <th className="px-4 py-2.5 font-semibold">Player</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Wins</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Matches</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Total XP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {sortedXpBoard.map((entry, idx) => (
                    <tr
                      key={entry.playerId}
                      className={entry.playerId === 'seat-0' ? 'bg-[#081F56]/80 font-semibold' : ''}
                    >
                      <td className="px-4 py-2.5 font-mono text-amber-300 tabular-nums">#{idx + 1}</td>
                      <td className="px-4 py-2.5 text-white">{entry.displayName}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-blue-300">
                        {entry.wins}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-300">
                        {entry.matches}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums text-amber-200">
                        {entry.xp} XP
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface VictoryResultsOverlayProps {
  league: LeagueName;
  endedByGameUp: boolean;
  finishLabel?: string;
  victoryType?: VictoryType | null;
  modeId?: GameModeId;
  modeTitle?: string;
  activatedPowersSummary?: Array<{
    cardId: PowerCardId;
    title: string;
    category: 'BONUS' | 'TRADE';
    bonusAwarded: number;
    tradeSummary?: string;
    turnNumber: number;
  }>;
  spState?: SinglePlayerState;
  isPracticeMode?: boolean;
  careerAward?: {
    xpEarned: number;
    breakdown: string;
    rankTitle: string;
    level: number;
    totalXp: number;
  } | null;
  spRewardSummary?: SinglePlayerMatchRewardSummary | null;
  rankingsTable: MatchRankingRow[];
  matchXpDeltas: Record<string, number>;
  xpBoard?: XpLeaderboardEntry[];
  activeRulesCount: number;
  specialCard: PlayerCard | null;
  onInspectPitch: (seatIndex?: number) => void;
  onRegame: () => void;
  onNextMatch: () => void;
  onOpenDashboard?: (tab?: 'OVERVIEW' | 'POWERS' | 'COLLECTION' | 'EXCHANGE') => void;
  onPlayRecommended?: (league: LeagueName, modeId: string) => void;
  /** Optional Multiplayer seat index for the local human player (defaults to 0 for Single Player) */
  mySeatIndex?: number;
  /** Optional authoritative winner seat index (used by Multiplayer server) */
  winnerSeatIndex?: number | null;
  /** Optional custom button labels (e.g. 'Vote Rematch', 'Back to Lobby') */
  primaryActionLabel?: string;
  secondaryActionLabel?: string;
  /** Optional Special Player collection reward earned in Multiplayer */
  specialCardEarnedOverride?: {
    card: PlayerCard;
    isNew: boolean;
    newCopyCount: number;
  } | null;
  /** Optional persistent Multiplayer Room Leaderboard */
  roomLeaderboard?: Array<{
    playerId: string;
    displayName: string;
    isHost: boolean;
    isBot: boolean;
    matchesPlayed: number;
    wins: number;
    totalPoints: number;
    bestScore: number;
    lastScore: number;
  }>;
  myPlayerId?: string;
  roomName?: string;
}

const VICTORY_TYPE_LABELS: Record<VictoryType, string> = {
  SQUAD_VICTORY: 'Squad Victory',
  KO_100: '100 KO Victory',
  FINAL_WHISTLE: 'Final Whistle',
  EMPTY_DECK: 'Empty Deck Showdown',
};

const POSITION_SORT_ORDER: Record<PlayerCard['position'], number> = {
  GK: 0,
  DEF: 1,
  MID: 2,
  ATK: 3,
};

export const VictoryResultsOverlay: React.FC<VictoryResultsOverlayProps> = ({
  league,
  endedByGameUp,
  finishLabel,
  victoryType,
  modeId,
  modeTitle,
  activatedPowersSummary,
  isPracticeMode = false,
  careerAward,
  spRewardSummary,
  rankingsTable,
  matchXpDeltas,
  activeRulesCount,
  specialCard,
  onInspectPitch,
  onRegame,
  onNextMatch,
  onOpenDashboard,
  onPlayRecommended,
  mySeatIndex = 0,
  winnerSeatIndex,
  primaryActionLabel = 'Rematch',
  secondaryActionLabel = 'Back to New Setup',
  specialCardEarnedOverride = null,
  roomLeaderboard,
  myPlayerId,
  roomName,
}) => {
  const [activeTab, setActiveTab] = useState<'RESULTS' | 'LEADERBOARD' | 'SQUADS'>('RESULTS');
  const [selectedSeatFilter, setSelectedSeatFilter] = useState<'ALL' | number>('ALL');
  const [showLevelUpModal, setShowLevelUpModal] = useState<boolean>(() =>
    Boolean(spRewardSummary && (spRewardSummary.didLevelUp || spRewardSummary.didCompleteMastery))
  );
  const winnerRow =
    typeof winnerSeatIndex === 'number'
      ? rankingsTable.find((r) => r.seatIndex === winnerSeatIndex) ?? rankingsTable[0]
      : rankingsTable[0];
  const youRow = rankingsTable.find((r) => r.seatIndex === mySeatIndex);
  const youWon =
    typeof winnerSeatIndex === 'number'
      ? winnerSeatIndex === mySeatIndex
      : winnerRow?.seatIndex === mySeatIndex && Boolean(winnerRow?.xpEligible);
  const resolvedFinishLabel =
    victoryType === 'KO_100' && modeId === 'mode-balance'
      ? '85-Point Knockout'
      : victoryType
      ? VICTORY_TYPE_LABELS[victoryType]
      : finishLabel ?? (endedByGameUp ? 'Final Whistle' : 'Empty-Deck Finish');
  const shownXpEarned = isPracticeMode ? 0 : careerAward?.xpEarned ?? matchXpDeltas[`seat-${mySeatIndex}`] ?? 0;
  const collectedSpecial = spRewardSummary?.specialCardEarned ?? specialCardEarnedOverride;

  const visibleSquadRows =
    selectedSeatFilter === 'ALL'
      ? rankingsTable
      : rankingsTable.filter((r) => r.seatIndex === selectedSeatFilter);

  const nextLevelSpec = spRewardSummary ? getLevelSpec(spRewardSummary.newLevel) : null;

  const yourScoreBreakdown = (() => {
    if (!youRow) return '';
    const parts: string[] = [`Squad ${youRow.basePoints}`];
    if ((youRow.teammateBonusPoints ?? 0) > 0) {
      parts.push(`+${youRow.teammateBonusPoints} Teammates`);
    }
    if (youRow.powerBonusPts > 0) {
      parts.push(`+${youRow.powerBonusPts} Power`);
    }
    if (youRow.gameUpCallerBonus > 0) {
      parts.push(
        `+${youRow.gameUpCallerBonus} ${modeId === 'mode-balance' || modeId === 'mode-mystery' || modeId === 'mode-auction' ? 'Victory' : 'Whistle'}`
      );
    }
    if ((youRow.defeatPenaltyPoints ?? 0) > 0) {
      parts.push(`-${youRow.defeatPenaltyPoints} Defeat`);
    }
    if ((youRow.incompleteObjectivesPenaltyPoints ?? 0) > 0) {
      parts.push(`-${youRow.incompleteObjectivesPenaltyPoints} Incomplete Obj`);
    }
    return parts.join(' · ');
  })();

  const navItems: Array<{
    id: 'RESULTS' | 'LEADERBOARD' | 'SQUADS';
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'RESULTS', label: 'Results', icon: <Trophy className="w-5 h-5 shrink-0" /> },
    {
      id: 'LEADERBOARD',
      label: 'Leaderboard',
      icon: <BarChart2 className="w-5 h-5 shrink-0" />,
    },
    {
      id: 'SQUADS',
      label: 'View Squads',
      icon: <Users className="w-5 h-5 shrink-0" />,
    },
  ];

  const isSecondaryHome = /lobby|menu|home|room/i.test(secondaryActionLabel);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Match Results and Final Squads"
      className="sb-modal-backdrop z-[70] bg-[#010618]/85 backdrop-blur-md"
    >
      <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-45" />

      {/* Outer Red-to-Blue Neon Border Frame Matching Reference */}
      <div className="relative z-10 animate-overlay-pop w-[min(1560px,94vw)] h-[min(880px,90vh)] rounded-[24px] p-[2.5px] bg-gradient-to-r from-[#FF244C] via-[#7C3AED] to-[#2563EB] shadow-[0_0_65px_rgba(225,29,56,0.34),0_0_65px_rgba(37,99,235,0.34)]">
        <div className="relative w-full h-full rounded-[22px] bg-[#040919] text-white flex flex-col md:flex-row overflow-hidden">
          <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-25" />

          {/* Diagonal Red & Blue Neon Accent Flares */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_55%_70%_at_0%_50%,rgba(225,29,56,0.22),transparent_65%),radial-gradient(ellipse_55%_70%_at_100%_50%,rgba(37,99,235,0.24),transparent_65%)]"
          />

          {/* LEFT NAVIGATION SIDEBAR */}
          <aside className="relative z-10 w-full md:w-[254px] shrink-0 border-b md:border-b-0 md:border-r border-white/15 bg-[#04081A]/82 backdrop-blur-md p-5 flex flex-col justify-between gap-4">
            <div className="space-y-6">
              {/* SB squadBreak Brand Lockup */}
              <div className="flex items-center gap-3 pb-3">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-b from-[#FF2A4D] to-[#A80D29] border border-rose-300/75 flex items-center justify-center shadow-[0_0_20px_rgba(225,29,56,0.55)] shrink-0">
                  <span className="font-display text-base font-black tracking-tight text-white">
                    SB
                  </span>
                </div>
                <div className="min-w-0 font-display text-2xl font-black tracking-tight leading-none">
                  <span className="text-white">squad</span>
                  <span className="text-[#EF233C]">Break</span>
                </div>
              </div>

              {/* 3 Vertical Pill Sidebar Navigation Buttons */}
              <nav className="flex md:flex-col gap-3" aria-label="Post-match navigation">
                {navItems.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`flex-1 md:flex-none flex items-center gap-3 px-4 py-3.5 rounded-xl text-left font-display text-base font-extrabold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-gradient-to-r from-[#E11D38] via-[#DC2626] to-[#B91C1C] border border-rose-300/90 text-white shadow-[0_0_26px_rgba(225,29,56,0.68),inset_0_1px_0_rgba(255,255,255,0.28)]'
                          : 'bg-gradient-to-r from-[#0A2568]/95 to-[#061642]/95 border border-[#3B82F6]/65 text-slate-100 hover:border-sky-300/85 hover:text-white shadow-[0_0_14px_rgba(37,99,235,0.25)]'
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Quiet Secondary Links at Bottom of Sidebar */}
            <div className="hidden md:flex flex-col gap-2 pt-4 border-t border-white/12 text-xs">
              <div className="text-slate-300/85 font-medium truncate">
                {league} · {modeTitle ?? `${activeRulesCount} ${activeRulesCount === 1 ? 'Mode' : 'Modes'}`}
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => onInspectPitch(mySeatIndex)}
                  className="text-sky-300 hover:text-sky-200 font-semibold cursor-pointer"
                >
                  Inspect Pitch
                </button>
                {onOpenDashboard && !isPracticeMode && (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenDashboard('COLLECTION')}
                      className="text-slate-300 hover:text-white font-semibold cursor-pointer"
                    >
                      Collection
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDashboard('OVERVIEW')}
                      className="text-amber-300 hover:text-amber-200 font-semibold cursor-pointer"
                    >
                      Dashboard
                    </button>
                  </>
                )}
                {spRewardSummary && (spRewardSummary.didLevelUp || spRewardSummary.didCompleteMastery) && (
                  <button
                    type="button"
                    onClick={() => setShowLevelUpModal(true)}
                    className="text-amber-300 hover:text-amber-200 font-bold underline cursor-pointer"
                  >
                    Level-Up Rewards
                  </button>
                )}
              </div>
            </div>
          </aside>

          {/* RIGHT MAIN CONTENT PANEL */}
          <div className="relative z-10 flex-1 min-w-0 flex flex-col overflow-hidden">
            {activeTab === 'RESULTS' && (
              <div className="relative flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center px-6 sm:px-12 py-8 text-center">
                {/* Red & Blue Starburst Halo Behind Headline */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 w-[700px] h-[300px] opacity-80"
                  style={{
                    background:
                      'conic-gradient(from 180deg at 50% 60%, rgba(37,99,235,0.42) 0deg, transparent 35deg, rgba(225,29,56,0.42) 70deg, transparent 110deg, rgba(56,189,248,0.38) 160deg, transparent 200deg, rgba(225,29,56,0.45) 245deg, transparent 295deg, rgba(37,99,235,0.42) 340deg)',
                    filter: 'blur(26px)',
                  }}
                />

                <div className="relative z-10 w-full max-w-[820px] flex flex-col items-center">
                  {/* Giant Metallic Italic VICTORY! Headline */}
                  <h2
                    className="font-display italic text-6xl sm:text-[92px] font-black tracking-tight leading-[0.95] bg-gradient-to-b from-white via-[#E2E8F0] to-[#94A3B8] bg-clip-text text-transparent select-none"
                    style={{
                      filter: youWon
                        ? 'drop-shadow(-4px 0 18px rgba(255,36,76,0.65)) drop-shadow(4px 0 18px rgba(56,189,248,0.65))'
                        : 'drop-shadow(0 0 18px rgba(59,130,246,0.45))',
                    }}
                  >
                    {isPracticeMode
                      ? 'PRACTICE DONE!'
                      : youWon
                      ? 'VICTORY!'
                      : 'MATCH COMPLETE'}
                  </h2>

                  {!youWon && !isPracticeMode && winnerRow && (
                    <p className="mt-2.5 text-base font-semibold text-sky-100">
                      {winnerRow.name.split(' (')[0]} won the match
                    </p>
                  )}

                  {/* Finish Reason Pill Flanked by Horizontal Red & Blue Laser Beams */}
                  <div className="mt-5 flex items-center justify-center w-full max-w-[660px]">
                    <div
                      aria-hidden="true"
                      className="hidden sm:block flex-1 h-[3px] bg-gradient-to-l from-[#FF2A4D] via-[#E11D38]/70 to-transparent rounded-full shadow-[0_0_14px_rgba(255,42,77,0.85)]"
                    />
                    <div className="inline-flex items-center gap-2.5 px-7 py-2 rounded-full border-2 border-[#38BDF8] bg-[#04143D]/90 text-white font-display text-lg sm:text-xl font-extrabold shadow-[0_0_26px_rgba(56,189,248,0.5)] shrink-0">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="w-5 h-5 text-white shrink-0"
                        aria-hidden="true"
                      >
                        <path d="M4 11h8l4-3h4v4h-4l-2 2a5 5 0 1 1-7-5z" />
                        <circle cx="9.5" cy="14.5" r="1.2" fill="currentColor" />
                      </svg>
                      <span>{resolvedFinishLabel}</span>
                    </div>
                    <div
                      aria-hidden="true"
                      className="hidden sm:block flex-1 h-[3px] bg-gradient-to-r from-[#38BDF8] via-[#2563EB]/70 to-transparent rounded-full shadow-[0_0_14px_rgba(56,189,248,0.85)]"
                    />
                  </div>

                  {/* Red-to-Blue Neon Bordered Dual Stat Box */}
                  <div className="mt-8 w-full rounded-2xl p-[2px] bg-gradient-to-r from-[#FF2A4D] via-[#60A5FA] to-[#2563EB] shadow-[0_0_40px_rgba(225,29,56,0.22),0_0_40px_rgba(37,99,235,0.28)]">
                    <div className="relative rounded-[14px] bg-gradient-to-r from-[#2A0716]/90 via-[#071538]/92 to-[#04184A]/92 overflow-hidden">
                      <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-sky-400/50 py-7 sm:py-9 px-6">
                        {/* Left: Final Points in Bold Gold Italic */}
                        <div className="pb-5 sm:pb-0 sm:pr-6 flex flex-col items-center justify-center">
                          <div className="text-base sm:text-xl font-bold text-slate-100">
                            Final Points
                          </div>
                          <div
                            className="mt-2 font-display italic text-5xl sm:text-[64px] font-black text-[#FACC15] tabular-nums leading-none"
                            style={{ filter: 'drop-shadow(0 0 18px rgba(250,204,21,0.4))' }}
                          >
                            {youRow?.netScore ?? 0} PTS
                          </div>
                          {yourScoreBreakdown && (
                            <div className="mt-3 font-mono text-xs text-slate-300 tabular-nums">
                              {yourScoreBreakdown}
                            </div>
                          )}
                        </div>

                        {/* Right: Career XP Earned in Bold Cyan Italic */}
                        <div className="pt-5 sm:pt-0 sm:pl-6 flex flex-col items-center justify-center">
                          <div className="text-base sm:text-xl font-bold text-slate-100">
                            {isPracticeMode ? 'Practice Mode' : 'Career XP Earned'}
                          </div>
                          <div
                            className="mt-2 font-display italic text-5xl sm:text-[64px] font-black text-[#38BDF8] tabular-nums leading-none"
                            style={{ filter: 'drop-shadow(0 0 18px rgba(56,189,248,0.45))' }}
                          >
                            {isPracticeMode ? '0 XP' : `+${shownXpEarned} XP`}
                          </div>
                          {spRewardSummary?.modeMasteryUpdate ? (
                            <div className="mt-3 font-mono text-xs text-sky-200/90 tabular-nums">
                              {spRewardSummary.modeMasteryUpdate.modeTitle}:{' '}
                              {spRewardSummary.modeMasteryUpdate.wins}/
                              {spRewardSummary.modeMasteryUpdate.requiredWins} Wins
                              {spRewardSummary.modeMasteryUpdate.justMastered
                                ? ' · Next Mode Unlocked!'
                                : ''}
                            </div>
                          ) : careerAward ? (
                            <div className="mt-3 font-mono text-xs text-slate-300 tabular-nums">
                              {careerAward.rankTitle} · {careerAward.totalXp.toLocaleString()} Total XP
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Compact Special Card Unlock Banner (only when earned) */}
                  {!isPracticeMode && collectedSpecial && (
                    <div className="mt-4 inline-flex items-center gap-3 px-4 py-2 rounded-xl border border-sky-400/45 bg-[#081F56]/80 text-sm text-sky-100">
                      <CheckCircle2 className="w-4 h-4 text-sky-300 shrink-0" />
                      <span>
                        Collected{' '}
                        <strong className="text-white">
                          {collectedSpecial.card.name}
                        </strong>
                        {collectedSpecial.isNew
                          ? ' (Added to Collection)'
                          : ` (×${collectedSpecial.newCopyCount})`}
                      </span>
                    </div>
                  )}

                  {/* Centered Pill-Shaped Primary & Secondary Action Buttons */}
                  <div className="mt-8 flex flex-wrap items-center justify-center gap-5">
                    <button
                      type="button"
                      onClick={onRegame}
                      className="inline-flex items-center justify-center gap-3 min-h-[58px] min-w-[230px] px-10 py-3.5 rounded-full border border-rose-300/80 bg-gradient-to-b from-[#FF2A4D] via-[#E11D38] to-[#9F1239] text-white font-display text-xl font-extrabold hover:brightness-110 transition-all cursor-pointer shadow-[0_0_30px_rgba(225,29,56,0.62),inset_0_1px_0_rgba(255,255,255,0.3)] whitespace-nowrap"
                    >
                      <RotateCcw className="w-5 h-5 stroke-[2.6]" />
                      <span>{primaryActionLabel}</span>
                    </button>

                    <button
                      type="button"
                      onClick={onNextMatch}
                      className="inline-flex items-center justify-center gap-3 min-h-[58px] min-w-[250px] px-9 py-3.5 rounded-full border border-sky-300/80 bg-gradient-to-b from-[#3B82F6] via-[#2563EB] to-[#1D4ED8] text-white font-display text-xl font-extrabold hover:brightness-110 transition-all cursor-pointer shadow-[0_0_30px_rgba(37,99,235,0.62),inset_0_1px_0_rgba(255,255,255,0.3)] whitespace-nowrap"
                    >
                      {isSecondaryHome ? (
                        <Home className="w-5 h-5 stroke-[2.4]" />
                      ) : (
                        <Settings className="w-5 h-5 stroke-[2.4]" />
                      )}
                      <span>{secondaryActionLabel}</span>
                    </button>

                    {onPlayRecommended && nextLevelSpec && !isPracticeMode && (
                      <button
                        type="button"
                        onClick={() =>
                          onPlayRecommended(
                            nextLevelSpec.recommendedLeague,
                            nextLevelSpec.recommendedModeId
                          )
                        }
                        className="inline-flex items-center justify-center gap-2 min-h-[58px] px-7 py-3.5 rounded-full border border-amber-300/70 bg-amber-500/20 text-amber-200 font-display text-lg font-extrabold hover:bg-amber-500/30 transition-colors cursor-pointer whitespace-nowrap shadow-[0_0_22px_rgba(250,204,21,0.28)]"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>Next Challenge</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

          {activeTab === 'LEADERBOARD' && (
            <div className="flex-1 min-h-0 overflow-y-auto p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                    Match Leaderboard
                  </h2>
                  <p className="text-sm text-slate-300 mt-0.5">
                    {league} · {modeTitle ?? `${activeRulesCount} Modes`} · {resolvedFinishLabel}
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onRegame}
                    className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-gradient-to-r from-[#C8102E] to-[#E11D38] text-white font-display text-sm font-extrabold cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{primaryActionLabel}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onNextMatch}
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-blue-400/45 bg-[#081F56] text-white font-display text-sm font-bold hover:bg-[#0D2B75] cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-blue-300" />
                    <span>{secondaryActionLabel}</span>
                  </button>
                </div>
              </div>

              {/* Standings Table */}
              <div className="overflow-x-auto rounded-2xl border border-blue-400/25 bg-[#041033]/85">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-blue-400/20 text-blue-200/90 bg-[#061845]">
                    <tr>
                      <th className="px-4 py-3.5 font-semibold">Rank</th>
                      <th className="px-4 py-3.5 font-semibold">Manager &amp; Formation</th>
                      <th className="px-4 py-3.5 font-semibold">Squad Pts</th>
                      <th className="px-4 py-3.5 font-semibold">Outcome &amp; Rule</th>
                      <th className="px-4 py-3.5 font-semibold text-right">Bonuses</th>
                      <th className="px-4 py-3.5 font-semibold text-right">Final Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {rankingsTable.map((row, idx) => {
                      const isWinner =
                        typeof winnerSeatIndex === 'number'
                          ? row.seatIndex === winnerSeatIndex
                          : idx === 0 && row.xpEligible;
                      const adjLabel =
                        row.ruleAdjustment === 0
                          ? '0P'
                          : row.ruleAdjustment > 0
                          ? `+${row.ruleAdjustment}P`
                          : `${row.ruleAdjustment}P`;
                      return (
                        <tr
                          key={row.seatIndex}
                          onClick={() => {
                            setSelectedSeatFilter(row.seatIndex);
                            setActiveTab('SQUADS');
                          }}
                          className={`cursor-pointer transition-colors hover:bg-white/5 ${
                            row.seatIndex === mySeatIndex ? 'bg-[#081F56]/75 font-semibold' : ''
                          }`}
                        >
                          <td className="px-4 py-3.5 font-mono tabular-nums text-amber-300 font-bold">
                            {isWinner ? (
                              <span className="inline-flex items-center gap-1.5">
                                <Star className="w-4 h-4 fill-current" />
                                1st
                              </span>
                            ) : (
                              `#${idx + 1}`
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-white">
                            <span>{row.name.split(' (')[0]}</span>{' '}
                            <span className="font-mono text-xs text-blue-300">
                              · {row.formationCode}
                            </span>
                            {row.gameUpCallerBonus > 0 && (
                              <span className="ml-2 font-mono text-xs font-bold text-amber-300">
                                (+{row.gameUpCallerBonus}{' '}
                                {modeId === 'mode-balance' || modeId === 'mode-mystery' || modeId === 'mode-auction' ? 'Victory' : 'Whistle'})
                              </span>
                            )}
                            {(row.teammateBonusPoints ?? 0) > 0 && (
                              <span className="ml-2 font-mono text-xs font-bold text-sky-300">
                                (+{row.teammateBonusPoints}P Teammates)
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-blue-100 font-mono tabular-nums">
                            {row.basePoints + (row.teammateBonusPoints ?? 0)}P
                          </td>
                          <td className="px-4 py-3.5">
                            {modeId === 'mode-balance' || modeId === 'mode-mystery' || modeId === 'mode-auction' ? (
                              isWinner ? (
                                <span className="text-blue-300 font-semibold">
                                  ✓ Winner (+{row.gameUpCallerBonus}P)
                                </span>
                              ) : row.rulePassed ? (
                                <span className="text-amber-300 font-semibold">
                                  Obj Met ({adjLabel} Defeat)
                                </span>
                              ) : (
                                <span className="text-red-400 font-semibold">
                                  Defeat ({adjLabel})
                                </span>
                              )
                            ) : row.rulePassed ? (
                              <span className="text-blue-300 font-semibold">
                                ✓ Met ({adjLabel})
                              </span>
                            ) : row.ruleBreakActive ? (
                              <span className="text-sky-300 font-semibold">Rule Break (0P)</span>
                            ) : row.koEligible ? (
                              <span className="text-amber-300 font-semibold">100P KO (0P)</span>
                            ) : (
                              <span className="text-red-400 font-semibold">
                                Missed ({adjLabel})
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono font-bold text-amber-200 tabular-nums">
                            +{row.powerBonusPts + (row.teammateBonusPoints ?? 0)}P
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-base font-extrabold text-white tabular-nums">
                            {row.netScore} pts
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Career XP & Mastery Breakdown */}
              {!isPracticeMode && (careerAward || spRewardSummary) && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {careerAward && (
                    <div className="rounded-2xl border border-amber-400/30 bg-[#041033] p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-display text-lg font-bold text-amber-200">
                          Career XP: +{careerAward.xpEarned} XP
                        </div>
                        <div className="font-mono text-xs text-slate-300 tabular-nums">
                          Total: {careerAward.totalXp.toLocaleString()} XP
                        </div>
                      </div>
                      <p className="text-xs font-mono text-slate-300">{careerAward.breakdown}</p>
                      {spRewardSummary && spRewardSummary.xpLines.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
                          {spRewardSummary.xpLines.map((line, i) => (
                            <span
                              key={`${line.label}-${i}`}
                              className="text-xs font-mono text-blue-300 tabular-nums"
                            >
                              +{line.xp} {line.label}
                              {i < spRewardSummary.xpLines.length - 1 ? ' ·' : ''}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {spRewardSummary?.modeMasteryUpdate && (
                    <div className="rounded-2xl border border-blue-400/30 bg-[#041033] p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-display text-lg font-bold text-white">
                          {spRewardSummary.modeMasteryUpdate.modeTitle} Progression
                        </div>
                        <span className="font-mono text-sm font-bold text-amber-300 tabular-nums">
                          {spRewardSummary.modeMasteryUpdate.wins}/
                          {spRewardSummary.modeMasteryUpdate.requiredWins} Wins
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#2563EB] to-[#E11D38] transition-all"
                          style={{ width: `${spRewardSummary.modeMasteryUpdate.newPct}%` }}
                        />
                      </div>
                      <div className="text-xs text-slate-300">
                        {spRewardSummary.modeMasteryUpdate.justMastered
                          ? `Mastered! Unlocked ${spRewardSummary.modeMasteryUpdate.newlyUnlockedModeTitle ?? 'next mode'}.`
                          : `Win ${Math.max(
                              0,
                              spRewardSummary.modeMasteryUpdate.requiredWins -
                                spRewardSummary.modeMasteryUpdate.wins
                            )} more match(es) to unlock the next mode.`}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {roomLeaderboard && roomLeaderboard.length > 0 && (
                <div className="rounded-2xl border border-blue-400/25 bg-[#041033]/85 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono">
                    <span className="font-bold uppercase text-amber-300">
                      Room Standings{roomName ? ` · ${roomName}` : ''}
                    </span>
                    <span className="text-slate-400">Cumulative Across Matches</span>
                  </div>
                  <div className="space-y-1.5">
                    {roomLeaderboard.map((entry, idx) => {
                      const isMe = Boolean(myPlayerId && entry.playerId === myPlayerId);
                      return (
                        <div
                          key={entry.playerId}
                          className={`rounded-xl border px-3.5 py-2 flex items-center justify-between gap-3 ${
                            idx === 0
                              ? 'border-red-400/50 bg-[#C8102E]/15'
                              : isMe
                              ? 'border-blue-400/45 bg-[#081F56]'
                              : 'border-white/10 bg-[#020B24]/50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono text-xs font-black text-amber-300 w-5 tabular-nums">
                              #{idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                                {entry.isHost && <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                                <span>{isMe ? `${entry.displayName} (You)` : entry.displayName}</span>
                              </div>
                              <div className="font-mono text-[11px] text-slate-300 tabular-nums">
                                {entry.wins} {entry.wins === 1 ? 'Win' : 'Wins'} · {entry.matchesPlayed} MP · Best {entry.bestScore}P
                              </div>
                            </div>
                          </div>
                          <div className="font-display text-lg font-black text-amber-300 tabular-nums shrink-0">
                            {entry.totalPoints}P
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activatedPowersSummary && activatedPowersSummary.length > 0 && (
                <div className="rounded-2xl border border-white/12 bg-[#041033]/80 p-4 space-y-2">
                  <div className="text-xs font-mono font-bold uppercase text-sky-300">
                    Power Cards Activated ({activatedPowersSummary.length})
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs font-mono text-slate-200">
                    {activatedPowersSummary.map((act, i) => (
                      <span key={`${act.cardId}-${act.turnNumber}-${i}`}>
                        <strong className="text-white">{act.title}</strong>
                        {act.category === 'BONUS'
                          ? ` (+${act.bonusAwarded}P)`
                          : act.tradeSummary
                          ? ` (${act.tradeSummary})`
                          : ''}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'SQUADS' && (
            <div className="flex-1 min-h-0 overflow-y-auto p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                    Final Playing XI Breakdown
                  </h2>
                  <p className="text-sm text-slate-300 mt-0.5">
                    Inspect all {rankingsTable.length} squads, formations, and objective audits.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedSeatFilter('ALL')}
                    className={`h-9 px-3.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      selectedSeatFilter === 'ALL'
                        ? 'bg-[#2563EB] text-white shadow-[0_0_14px_rgba(37,99,235,0.45)]'
                        : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    All Squads ({rankingsTable.length})
                  </button>
                  {rankingsTable.map((row, idx) => (
                    <button
                      key={row.seatIndex}
                      type="button"
                      onClick={() => setSelectedSeatFilter(row.seatIndex)}
                      className={`h-9 px-3.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        selectedSeatFilter === row.seatIndex
                          ? 'bg-[#E11D38] text-white shadow-[0_0_14px_rgba(225,29,56,0.45)]'
                          : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      #{idx + 1} {row.name.split(' (')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-5">
                {visibleSquadRows.map((row) => {
                  const rankIdx = rankingsTable.findIndex((r) => r.seatIndex === row.seatIndex);
                  const isWinner =
                    typeof winnerSeatIndex === 'number'
                      ? row.seatIndex === winnerSeatIndex
                      : rankIdx === 0 && row.xpEligible;
                  const formationSpec = resolveFormation(row.formationId ?? row.formationCode);
                  const fallbackByPos: Record<Position, PlayerCard[]> = {
                    ATK: row.pitchCards.filter((c) => c.position === 'ATK'),
                    MID: row.pitchCards.filter((c) => c.position === 'MID'),
                    DEF: row.pitchCards.filter((c) => c.position === 'DEF'),
                    GK: row.pitchCards.filter((c) => c.position === 'GK'),
                  };
                  const formationRows: Array<{
                    pos: Position;
                    label: string;
                    slots: Array<{ key: string; card: PlayerCard | null }>;
                  }> = (['ATK', 'MID', 'DEF', 'GK'] as Position[]).map((pos) => {
                    const count = formationSpec.slots[pos];
                    const slots = Array.from({ length: count }, (_, idx) => {
                      const slotKey = `${pos}-${idx}`;
                      const slotCard =
                        row.pitchSlots && slotKey in row.pitchSlots
                          ? row.pitchSlots[slotKey]
                          : fallbackByPos[pos][idx] ?? null;
                      return { key: slotKey, card: slotCard };
                    });
                    return {
                      pos,
                      label: pos === 'ATK' ? 'ATT' : pos,
                      slots,
                    };
                  });

                  return (
                    <div
                      key={row.seatIndex}
                      className={`rounded-2xl border p-4 space-y-3 ${
                        isWinner
                          ? 'border-rose-400/65 bg-[#2A0918]/55 shadow-[0_0_24px_rgba(225,29,56,0.2)]'
                          : row.seatIndex === mySeatIndex
                          ? 'border-blue-400/55 bg-[#081F56]/75'
                          : 'border-white/15 bg-[#030D2B]/75'
                      }`}
                    >
                      {/* Squad Header */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-mono text-xs font-extrabold text-amber-300 tabular-nums">
                              {isWinner ? '1ST · WINNER' : `#${rankIdx + 1}`}
                            </span>
                            <span className="font-display text-lg font-bold text-white">
                              {row.name}
                            </span>
                            <span className="font-mono text-xs font-bold text-sky-300">
                              {formationSpec.code} · {formationSpec.name}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-xs text-slate-300 tabular-nums">
                            <span>Cards: {row.basePoints}P</span>
                            {(row.teammateBonusPoints ?? 0) > 0 && (
                              <span className="text-sky-300 font-semibold">
                                4+ Teammates: +{row.teammateBonusPoints}P
                              </span>
                            )}
                            {row.powerBonusPts > 0 && (
                              <span className="text-amber-300">Power: +{row.powerBonusPts}P</span>
                            )}
                            {row.gameUpCallerBonus > 0 && (
                              <span className="text-blue-300 font-semibold">
                                {modeId === 'mode-balance' || modeId === 'mode-mystery' || modeId === 'mode-auction' ? 'Victory Bonus' : 'Game Up'}: +
                                {row.gameUpCallerBonus}P
                              </span>
                            )}
                            {(row.defeatPenaltyPoints ?? 0) > 0 && (
                              <span className="text-red-300 font-semibold">
                                Defeat: -{row.defeatPenaltyPoints}P
                              </span>
                            )}
                            {(row.incompleteObjectivesPenaltyPoints ?? 0) > 0 && (
                              <span className="text-red-300 font-semibold">
                                Incomplete Obj: -{row.incompleteObjectivesPenaltyPoints}P
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <div className="font-mono text-[10px] text-slate-400">FINAL SCORE</div>
                            <div className="font-display text-xl font-black text-amber-300 tabular-nums leading-none">
                              {row.netScore} pts
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onInspectPitch(row.seatIndex)}
                            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-blue-400/45 bg-[#081F56] text-xs font-bold text-blue-200 hover:bg-[#0D2B75] cursor-pointer whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Full Pitch View</span>
                          </button>
                        </div>
                      </div>

                      {/* Objective Audit Summary */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                        {row.ruleResults.map((res) => {
                          const disp = getRuleDisplay(res.rule, league);
                          return (
                            <span
                              key={res.rule.id}
                              className={`inline-flex items-center gap-1.5 font-medium ${
                                res.passed
                                  ? 'text-blue-300'
                                  : row.ruleBreakActive
                                  ? 'text-sky-300'
                                  : row.koEligible
                                  ? 'text-amber-300'
                                  : 'text-red-300'
                              }`}
                            >
                              {res.passed ? (
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              ) : row.ruleBreakActive ? (
                                <ShieldOff className="w-3.5 h-3.5 shrink-0" />
                              ) : row.koEligible ? (
                                <Trophy className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span>
                                {disp.title}: <strong className="font-mono">{res.progress}</strong>
                              </span>
                            </span>
                          );
                        })}
                      </div>

                      {/* Styled Football Pitch Formation View (ATK -> MID -> DEF -> GK) */}
                      <div className="relative rounded-2xl border border-emerald-400/30 bg-gradient-to-b from-[#072B1F] via-[#0B3C2B] to-[#06241A] px-3 sm:px-5 py-4 overflow-hidden shadow-inner">
                        {/* Subtle Tactical Pitch Lines */}
                        <svg
                          viewBox="0 0 800 480"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 w-full h-full opacity-20"
                        >
                          <g fill="none" stroke="#A7F3D0" strokeWidth="1.5">
                            <rect x="20" y="16" width="760" height="448" rx="10" />
                            <line x1="20" y1="240" x2="780" y2="240" />
                            <circle cx="400" cy="240" r="56" />
                            <circle cx="400" cy="240" r="3" fill="#A7F3D0" />
                            <rect x="250" y="16" width="300" height="70" />
                            <rect x="250" y="394" width="300" height="70" />
                          </g>
                        </svg>

                        <div className="relative z-10 flex flex-col gap-3">
                          {formationRows.map((fRow) => (
                            <div
                              key={`${row.seatIndex}-${fRow.pos}`}
                              className="flex items-center gap-2 sm:gap-3"
                            >
                              <div className="w-8 sm:w-10 shrink-0 font-mono text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-emerald-200/80 text-right">
                                {fRow.label}
                              </div>
                              <div className="flex-1 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                                {fRow.slots.map(({ key, card }) => {
                                  if (!card) {
                                    return (
                                      <div
                                        key={`${row.seatIndex}-${key}-empty`}
                                        className="w-[74px] sm:w-[92px] aspect-[5/6] rounded-xl border border-dashed border-emerald-300/35 bg-black/25 flex items-center justify-center font-mono text-[10px] font-bold text-emerald-200/60"
                                      >
                                        {fRow.label}
                                      </div>
                                    );
                                  }
                                  const isExactSpecial =
                                    Boolean(specialCard) && card.athleteId === specialCard!.athleteId;
                                  const isTeammate =
                                    Boolean(specialCard) &&
                                    card.club === specialCard!.club &&
                                    !isExactSpecial;
                                  return (
                                    <div
                                      key={`${row.seatIndex}-${key}-${card.variantId}`}
                                      className="w-[74px] sm:w-[92px] shrink-0"
                                    >
                                      <PlayerTradingCard
                                        card={card}
                                        cardAspect="5/6"
                                        isSpecialMatch={isExactSpecial}
                                        isTeammate={isTeammate}
                                        pointsOverride={
                                          modeId
                                            ? getSinglePlayerCardBasePoints(
                                                card,
                                                isExactSpecial ? specialCard?.athleteId : undefined
                                              )
                                            : undefined
                                        }
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
      </div>

      {/* Dedicated Level-Up Celebration & Reward Reveal Modal */}
      {showLevelUpModal && spRewardSummary && spRewardSummary.unlockedLevelRewards.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Level Up Rewards Unlocked"
          className="sb-modal-backdrop z-[95] bg-[#020A22]/85 backdrop-blur-md"
        >
          <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
          <div className="relative z-10 sb-modal-panel animate-overlay-pop max-w-xl rounded-2xl border-2 border-red-400/75 bg-gradient-to-b from-[#0A2568] via-[#051438] to-[#020B24] p-4 sm:p-6 text-white shadow-2xl gap-3.5 sm:gap-4">
            <div className="shrink-0 flex items-center justify-between gap-3 border-b border-blue-400/20 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl border border-red-400 bg-[#C8102E]/25 flex items-center justify-center text-amber-300">
                  <Crown className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    {spRewardSummary.didCompleteMastery
                      ? 'Mastery Complete'
                      : `Level ${spRewardSummary.previousLevel} → Level ${spRewardSummary.newLevel}`}
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-extrabold text-white">
                    {spRewardSummary.didCompleteMastery
                      ? 'SquadBreak Icon Mastery Unlocked!'
                      : `Promoted to Level ${spRewardSummary.newLevel}!`}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLevelUpModal(false)}
                aria-label="Close Level Up popup"
                className="w-8 h-8 rounded-lg border border-blue-400/30 bg-[#081F56] text-white hover:bg-[#0D2B75] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 space-y-3 overflow-y-auto pr-1">
              {spRewardSummary.unlockedLevelRewards.map((rw) => (
                <div
                  key={rw.levelCompleted}
                  className="rounded-xl border border-blue-400/35 bg-[#041033]/75 p-3.5 flex flex-wrap items-center gap-4"
                >
                  {rw.powerCardKind && (
                    <div className="w-[74px] shrink-0">
                      <PowerTradingCard kind={rw.powerCardKind} state="ready" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="font-mono text-[10.5px] font-bold text-amber-300">
                      LEVEL {rw.levelCompleted} REWARDS UNLOCKED
                    </div>
                    {rw.powerCardTitle && (
                      <div className="font-display text-sm font-extrabold text-white">
                        Power Card: {rw.powerCardTitle}
                      </div>
                    )}
                    {rw.specialEditionName && (
                      <div className="text-xs font-semibold text-blue-300">
                        Special Card: {rw.specialEditionName} ({rw.specialEditionLabel})
                      </div>
                    )}
                    {rw.titleUnlock && (
                      <div className="text-xs text-sky-200">Title Unlocked: {rw.titleUnlock}</div>
                    )}
                    {rw.avatarLabel && (
                      <div className="text-xs text-amber-200">Avatar Crest: {rw.avatarLabel}</div>
                    )}
                    {rw.bonusXp > 0 && (
                      <div className="font-mono text-xs font-bold text-amber-300">
                        +{rw.bonusXp} Bonus XP
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {nextLevelSpec && !spRewardSummary.didCompleteMastery && (
                <div className="rounded-xl border border-blue-400/25 bg-[#081F56]/55 p-3 space-y-1">
                  <div className="font-mono text-[10px] font-bold uppercase text-blue-300">
                    Next Up · Level {nextLevelSpec.level}: {nextLevelSpec.name}
                  </div>
                  <div className="text-xs text-slate-200">
                    Recommended: {nextLevelSpec.recommendedLeague} ·{' '}
                    {nextLevelSpec.challenges.map((c) => c.title).join(' & ')}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setShowLevelUpModal(false)}
                className="h-10 px-6 rounded-xl bg-amber-400 text-slate-950 font-display text-xs sm:text-sm font-extrabold hover:bg-amber-300 cursor-pointer shadow-lg"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
