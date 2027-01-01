import React, { useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Crown,
  Play,
  Search,
  ShieldAlert,
  ShieldOff,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  LeagueName,
  PlayerCard,
  Position,
  RuleCardSpec,
  XpLeaderboardEntry,
  getRuleDisplay,
} from '../data/gddData';
import {
  getHotTeammateGroupLabel,
  getHotTeammateGroupNoun,
  isWorldCupLeague,
} from '../data/playerMetadata';
import { PlayerTradingCard, SpecialHeroCard } from './PlayerTradingCard';
import { PowerTradingCard } from './PowerTradingCard';
import { POWER_CARDS_REGISTRY } from '../data/powerCardsRegistry';
import { Button, Modal, Tabs } from './ui';
import type { RoomSeatInfo, RoomSeriesState } from '../types/multiplayer';
import { MatchResults } from './MatchResults';
import { usesFourLines } from '../hooks/useAdaptiveArena';
import {
  getLevelSpec,
  type SinglePlayerMatchRewardSummary,
} from '../utils/singlePlayerProgression';
import type { GameModeId } from '../data/gameModesRegistry';
import type { VictoryType } from '../engine/matchEngine';
import {
  CARD_TIER_POINTS_LINE,
  CARD_TIER_RULES,
  TEAMMATE_SYNERGY_RULES,
  getModeScoringSummary,
} from '../config/rulesConfig';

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
  rank?: number;
  hotTeammatesCount?: number;
  remainingCoins?: number;
  isAuction?: boolean;
  isMysteryman?: boolean;
  mysteryQualified?: boolean;
  mysteryObjectiveName?: string;
  mysteryObjectiveCompleted?: boolean;
  mysteryObjectiveProgress?: string;
  questSnatches?: number;
  questHotTrades?: number;
  questFlipcards?: number;
  protectedHotCount?: number;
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
  maxActivations?: number;
  maxDirectBonus?: number;
  xpReward?: number;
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
  maxActivations,
  maxDirectBonus,
  xpReward,
}) => {
  const scoringSummary = getModeScoringSummary(activeRules[0]?.id);
  const statLabels =
    specialCard.position === 'GK'
      ? ['DIV', 'HAN', 'KIC', 'REF', 'SPD', 'POS']
      : ['PAC', 'SHO', 'PAS', 'DRI', 'DEF', 'PHY'];

  return (
    <Modal
      open
      onClose={onKickOff}
      ariaLabel="Hot Player Reveal"
      size="xl"
      zLayer="overlay"
      panelClassName="border-blue-400/45 bg-[#051438]/95"
      title={
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            src="/assets/aistudio/image_4fc29623.png"
            alt="SquadBreak logo"
            referrerPolicy="no-referrer"
            className="h-12 w-auto object-contain shrink-0 drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]"
          />
          <div className="min-w-0">
            <div className="font-mono text-xs sm:text-sm font-semibold text-amber-300 truncate">
              {isPracticeMode ? 'PRACTICE (0 XP) · ' : ''}
              {league} · {playerCount} Players · {formationCode} ({formationName})
            </div>
            <span className="block truncate">Hot Player, Match Rules &amp; Power Chart</span>
          </div>
        </div>
      }
      bodyClassName="p-4 lg:p-8"
    >
      <div className="sb-intro-grid grid grid-cols-1 md:grid-cols-12 gap-7 items-start">
          {/* Left: Hot Player Card + Clean Spaced Player Info & Attributes */}
          <div className="md:col-span-5 rounded-2xl border border-amber-400/35 bg-black/35 p-6 space-y-5">
            <div className="flex flex-row items-center gap-6">
              <div className="w-[168px] sm:w-[200px] shrink-0">
                <SpecialHeroCard card={specialCard} />
              </div>

              <div className="min-w-0 w-full flex-1 space-y-3 text-left">
                <div className="space-y-1">
                  <div className="font-mono text-sm font-bold text-amber-300 uppercase tracking-wider">
                    Designated Hot Player · Teammate Anchor
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight break-words">
                    {specialCard.name}
                  </div>
                  <div className="text-lg text-sky-200 font-bold">
                    {getHotTeammateGroupLabel(specialCard)}
                  </div>
                </div>

                <div className="space-y-1.5 border-t border-white/10 pt-3 text-sm sm:text-base font-mono text-slate-200">
                  <div>
                    {isWorldCupLeague(specialCard.league) ? specialCard.club : specialCard.nationality} ·{' '}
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
              <span className="font-bold text-amber-300">
                {getHotTeammateGroupNoun(specialCard) === 'country' ? 'Country Teammates:' : 'Club Teammates:'}
              </span>{' '}
              Collect{' '}
              <span className="font-bold text-white">{scoringSummary.teammateRequired} {getHotTeammateGroupLabel(specialCard)} teammates</span> to complete the mandatory teammate objective, plus{' '}
              <span className="font-bold text-blue-300">{scoringSummary.teammateBonusThreshold}+ for +{scoringSummary.teammateBonusPoints} PTS</span> or{' '}
              <span className="font-bold text-amber-300">{scoringSummary.teammateTier2BonusThreshold}+ for +{scoringSummary.teammateTier2BonusPoints} PTS</span>. The Hot Player cannot be drafted into any XI.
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
                  Active Mode · {CARD_TIER_POINTS_LINE}
                </span>
                <span className="text-amber-300 font-bold">
                  {scoringSummary.koShortLabel}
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
              <div className="grid grid-cols-3 gap-3.5 pt-1 text-sm font-mono">
                <div className="rounded-xl border border-white/10 bg-[#020B24]/65 px-4 py-3">
                  <div className="text-slate-300">Match Winner</div>
                  <div className="text-blue-300 font-bold text-base mt-1">
                    {scoringSummary.callerBonusLabel}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#020B24]/65 px-4 py-3">
                  <div className="text-slate-300">Hot Club Synergy</div>
                  <div className="text-amber-300 font-bold text-base mt-1">
                    {scoringSummary.teammateBonusThreshold}+: +{scoringSummary.teammateBonusPoints}P · {scoringSummary.teammateTier2BonusThreshold}+: +{scoringSummary.teammateTier2BonusPoints}P
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#020B24]/65 px-4 py-3">
                  <div className="text-slate-300">Defeat Penalty</div>
                  <div className="text-red-300 font-bold text-base mt-1">
                    {scoringSummary.defeatPenaltyLabel}
                  </div>
                </div>
              </div>
              {(maxActivations !== undefined || maxDirectBonus !== undefined || xpReward !== undefined) && (
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-mono">
                  {maxActivations !== undefined && (
                    <span className="rounded-lg border border-blue-400/35 bg-[#020B24]/70 px-3 py-1.5 text-blue-200">
                      Power Cap: <strong className="text-amber-300">{maxActivations >= 99 ? 'Unlimited' : `${maxActivations}/Match`}</strong>
                    </span>
                  )}
                  {maxDirectBonus !== undefined && (
                    <span className="rounded-lg border border-blue-400/35 bg-[#020B24]/70 px-3 py-1.5 text-blue-200">
                      Direct Bonus Cap: <strong className="text-sky-300">+{maxDirectBonus} PTS</strong>
                    </span>
                  )}
                  {xpReward !== undefined && !isPracticeMode && (
                    <span className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-amber-200">
                      Victory Reward: <strong>+{xpReward} XP</strong>
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-blue-400/25 bg-[#041033]/85 p-6 space-y-3.5">
              <div className="flex items-center justify-between gap-2 font-mono text-sm">
                <span className="font-semibold text-amber-300">
                  Power Chart ({POWER_CARDS_REGISTRY.length} Match Powers)
                </span>
                <span className="text-blue-300 text-sm">From the Power Card Registry</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {POWER_CARDS_REGISTRY.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-white/10 bg-[#020B24]/65 px-3.5 py-2.5 space-y-1"
                  >
                    <div className="font-display text-sm font-bold text-white">
                      {p.title}
                    </div>
                    <div className="text-xs font-mono text-amber-300">
                      {p.activationCondition}
                      {p.baseBonusPoints > 0 ? ` · +${p.baseBonusPoints}P` : ''}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <Button
              variant="danger"
              size="full"
              onClick={onKickOff}
              leftIcon={<Play className="w-5 h-5 fill-current" />}
              className="h-14 text-lg"
            >
              {inMatch ? 'Back to Match' : 'Enter Arena'}
            </Button>
          </div>
        </div>
    </Modal>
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
    <Modal
      open
      onClose={onClose}
      ariaLabel="Legendary Card Trade"
      size="lg"
      zLayer="overlay"
      panelClassName="border-blue-400/45 bg-[#051438]/95"
      title={
        <div className="flex items-center gap-2.5 min-w-0">
          <Crown className="w-5 h-5 text-[#F5E4B8] shrink-0" />
          <span className="truncate">Legendary Card Exchange · Any Club or Country (10 PTS)</span>
        </div>
      }
      subtitle={
        <>
          Unlocked via 3+ from{' '}
          <span className="font-semibold text-[#F5E4B8]">{qualifyingClubs.join(', ')}</span>
          {usedLegendClubs.length > 0 && (
            <span className="text-slate-400"> · Used: {usedLegendClubs.join(', ')}</span>
          )}
          <span className="text-amber-300 font-semibold"> · No repeated players (even Legends)</span>
        </>
      }
      bodyClassName="flex flex-col overflow-hidden"
    >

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

                  <Tabs
                    ariaLabel="Filter legends by position"
                    variant="segmented"
                    value={selectedPosition}
                    onChange={setSelectedPosition}
                    items={LEGEND_POSITION_TABS.map((tab) => {
                      const count =
                        tab.id === 'ALL'
                          ? availableLegends.length
                          : availableLegends.filter((l) => l.position === tab.id).length;
                      return { id: tab.id, label: `${tab.label} (${count})` };
                    })}
                  />
                </div>
              </div>

              {filteredLegends.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-6 gap-3">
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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedLegend(null)}
                  leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
                >
                  Change Legend
                </Button>
              </div>

              <div className="font-mono text-xs font-bold text-blue-300">
                Step 2 · Select Which {selectedLegend.position} Player to Replace
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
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
    </Modal>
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
    <Modal
      open
      onClose={onClose}
      ariaLabel="Match Rules and Standings"
      size="lg"
      zLayer="overlay"
      panelClassName="border-blue-400/35 bg-[#051438]/95"
      title={
        <Tabs
          ariaLabel="Quick Reference View"
          variant="segmented"
          value={effectiveTab}
          onChange={onChangeTab}
          items={[
            {
              id: 'RULES' as const,
              label: 'Modes & Scoring',
              icon: <BookOpen className="w-3.5 h-3.5" />,
            },
            ...(!hideXpTab
              ? [
                  {
                    id: 'XP' as const,
                    label: 'XP Leaderboard',
                    icon: <Trophy className="w-3.5 h-3.5" />,
                  },
                ]
              : []),
          ]}
        />
      }
      headerRight={
        <Button variant="secondary" size="sm" onClick={onClose}>
          Back to Table
        </Button>
      }
      bodyClassName="p-3.5 sm:p-4"
    >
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
                    Hold at least <span className="font-bold text-amber-300">3 players from {specialCard ? getHotTeammateGroupLabel(specialCard) : league === 'World Cup' ? 'the Hot Player country' : 'the Hot Player club'}</span> to call Final Whistle. <span className="text-amber-200 font-semibold">No player can be repeated, even Legends.</span>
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
                  <div className="font-mono text-[9.5px] text-sky-300">TEAMMATE SYNERGY</div>
                  <div className="font-display text-base font-bold text-white tabular-nums leading-tight">
                    {TEAMMATE_SYNERGY_RULES.bonusThreshold}+: +{TEAMMATE_SYNERGY_RULES.bonusPoints} · {TEAMMATE_SYNERGY_RULES.tier2BonusThreshold}+: +{TEAMMATE_SYNERGY_RULES.tier2BonusPoints}P
                  </div>
                  <div className="text-[10.5px] text-sky-200 truncate">Hot Club Teammates</div>
                </div>
                <div className="rounded-lg border border-[#E6D8B8]/50 bg-[#D4AF37]/10 p-2">
                  <div className="font-mono text-[9.5px] text-[#F5E4B8]">LEGENDS · JOKER</div>
                  <div className="font-display text-base font-bold text-white tabular-nums leading-tight">{CARD_TIER_RULES.LEGEND.points} PTS</div>
                  <div className="text-[10.5px] text-[#EFE2C0] truncate">Fills Missing Rarity Slots</div>
                </div>
                <div className="rounded-lg border border-purple-400/45 bg-purple-500/10 p-2">
                  <div className="font-mono text-[9.5px] text-purple-300">ELITE ({CARD_TIER_RULES.ELITE.points}P) / GOLD ({CARD_TIER_RULES.GOLD.points}P)</div>
                  <div className="font-display text-base font-bold text-white tabular-nums leading-tight">{CARD_TIER_RULES.ELITE.points} / {CARD_TIER_RULES.GOLD.points} PTS</div>
                  <div className="text-[10.5px] text-slate-300 truncate">87+ Elite · 80–86 Gold</div>
                </div>
                <div className="rounded-lg border border-slate-400/35 bg-slate-500/10 p-2">
                  <div className="font-mono text-[9.5px] text-slate-300">SILVER ({CARD_TIER_RULES.SILVER.points}P) / BRONZE ({CARD_TIER_RULES.BRONZE.points}P)</div>
                  <div className="font-display text-base font-bold text-white tabular-nums leading-tight">{CARD_TIER_RULES.SILVER.points} / {CARD_TIER_RULES.BRONZE.points} PTS</div>
                  <div className="text-[10.5px] text-slate-300 truncate">70–79 Silver · &lt;70 Bronze</div>
                </div>
              </div>

              {/* Bottom Row: All 10 Collectible Power Cards in Compact 5-Col Grid */}
              <div className="space-y-1.5">
                <div className="font-mono text-[11px] font-semibold text-blue-300">
                  {POWER_CARDS_REGISTRY.length} Soccer Power Cards
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {POWER_CARDS_REGISTRY.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-blue-400/20 bg-[#041033]/75 p-2 flex flex-col items-center text-center gap-1"
                    >
                      <div className="font-display text-[11px] font-bold text-white leading-tight">
                        {p.title}
                      </div>
                      <p className="text-[10px] text-slate-300 leading-tight line-clamp-2">
                        {p.activationCondition}
                        {p.baseBonusPoints > 0 ? ` · +${p.baseBonusPoints}P` : ` · ${p.badgeCode}`}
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
    </Modal>
  );
};

interface VictoryResultsOverlayProps {
  endedByGameUp: boolean;
  finishLabel?: string;
  victoryType?: VictoryType | null;
  modeId?: GameModeId;
  isPracticeMode?: boolean;
  spRewardSummary?: SinglePlayerMatchRewardSummary | null;
  rankingsTable: MatchRankingRow[];
  onRegame: () => void;
  onNextMatch: () => void;
  /** Seat of the local human player (0 in Single Player) */
  mySeatIndex?: number;
  /** Winner decided by the Multiplayer server */
  winnerSeatIndex?: number | null;
  noQualifiedWinner?: boolean;
  primaryActionLabel?: string;
  secondaryActionLabel?: string;
  series?: RoomSeriesState | null;
  seriesSeats?: ReadonlyArray<Pick<RoomSeatInfo, 'seatIndex' | 'displayName' | 'isBot' | 'playerId'>>;
  questSummary?: {
    objectiveName: string;
    hotPlayerName: string | null;
    roundsPlayed: number;
    incomplete: boolean;
  } | null;
}

const VICTORY_TYPE_LABELS: Record<VictoryType, string> = {
  SQUAD_VICTORY: 'Squad Victory',
  KO_100: '100 KO Victory',
  FINAL_WHISTLE: 'Final Whistle',
  EMPTY_DECK: 'Empty Deck Showdown',
};

export const VictoryResultsOverlay: React.FC<VictoryResultsOverlayProps> = ({
  endedByGameUp,
  finishLabel,
  victoryType,
  modeId,
  isPracticeMode = false,
  spRewardSummary,
  rankingsTable,
  onRegame,
  onNextMatch,
  mySeatIndex = 0,
  winnerSeatIndex,
  noQualifiedWinner = false,
  primaryActionLabel = 'Rematch',
  secondaryActionLabel = 'New Match',
  series,
  seriesSeats,
  questSummary,
}) => {
  const nextLevelSpec = spRewardSummary ? getLevelSpec(spRewardSummary.newLevel) : null;
  const [showLevelUpModal, setShowLevelUpModal] = useState<boolean>(() =>
    Boolean(spRewardSummary && (spRewardSummary.didLevelUp || spRewardSummary.didCompleteMastery))
  );
  const winnerRow = noQualifiedWinner
    ? undefined
    : typeof winnerSeatIndex === 'number'
    ? rankingsTable.find((r) => r.seatIndex === winnerSeatIndex) ?? rankingsTable[0]
    : rankingsTable[0];
  const youWon =
    !noQualifiedWinner &&
    (typeof winnerSeatIndex === 'number'
      ? winnerSeatIndex === mySeatIndex
      : winnerRow?.seatIndex === mySeatIndex && Boolean(winnerRow?.xpEligible));
  const resolvedFinishLabel = noQualifiedWinner
    ? questSummary
      ? `Incomplete Quest · ${questSummary.roundsPlayed} rounds`
      : 'Incomplete Quest — Round limit reached'
    : victoryType === 'KO_100' && modeId === 'mode-balance'
    ? '85-Point Knockout'
    : victoryType
    ? VICTORY_TYPE_LABELS[victoryType]
    : finishLabel ?? (endedByGameUp ? 'Final Whistle' : 'Empty-Deck Finish');

  return (
    <>
      <MatchResults
        rows={rankingsTable}
        mySeatIndex={mySeatIndex}
        winnerSeatIndex={noQualifiedWinner ? undefined : winnerRow?.seatIndex}
        noQualifiedWinner={noQualifiedWinner}
        youWon={youWon}
        isPracticeMode={isPracticeMode}
        fourLines={usesFourLines(modeId)}
        finishLabel={resolvedFinishLabel}
        rematchLabel={primaryActionLabel}
        leaveLabel={secondaryActionLabel}
        onRematch={onRegame}
        onLeave={onNextMatch}
        series={series}
        seriesSeats={seriesSeats}
        questSummary={questSummary}
      />

      {/* Dedicated Level-Up Celebration & Reward Reveal Modal */}
      {spRewardSummary && spRewardSummary.unlockedLevelRewards.length > 0 && (
        <Modal
          open={showLevelUpModal}
          onClose={() => setShowLevelUpModal(false)}
          ariaLabel="Level Up Rewards Unlocked"
          size="md"
          zLayer="priority"
          panelClassName="border-2 border-red-400/75 bg-gradient-to-b from-[#0A2568] via-[#051438] to-[#020B24]"
          title={
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl border border-red-400 bg-[#C8102E]/25 flex items-center justify-center text-amber-300 shrink-0">
                <Crown className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-amber-300">
                  {spRewardSummary.didCompleteMastery
                    ? 'Mastery Complete'
                    : `Level ${spRewardSummary.previousLevel} → Level ${spRewardSummary.newLevel}`}
                </div>
                <span className="block truncate">
                  {spRewardSummary.didCompleteMastery
                    ? 'SquadBreak Icon Mastery Unlocked!'
                    : `Promoted to Level ${spRewardSummary.newLevel}!`}
                </span>
              </div>
            </div>
          }
          bodyClassName="p-4 sm:p-6 space-y-3"
          footer={
            <div className="flex items-center justify-end">
              <Button variant="gold" size="md" onClick={() => setShowLevelUpModal(false)}>
                Continue
              </Button>
            </div>
          }
        >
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
        </Modal>
      )}
    </>
  );
};
