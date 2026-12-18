import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  ChevronDown,
  CircleDot,
  Crown,
  Hand,
  Network,
  Search,
  Shield,
  User,
  X,
  Zap,
} from 'lucide-react';
import type { FormationSpec, LeagueName, PlayerCard, Position } from '../data/gddData';
import type { GameModeDefinition } from '../data/gameModesRegistry';
import { POWER_CARD_BY_ID, type PowerCardId } from '../data/powerCardsRegistry';
import {
  getAllEligibleLegendsForPool,
  previewTradeImpact,
  shouldRestrictLegendsToSelectedLeagueForPower,
  type MatchPowerState,
  type MatchUnavailablePool,
  type PowerCardEvaluation,
} from '../engine/powerCardEngine';
import {
  getSinglePlayerCardBasePoints,
  isSpecialPlayerTeammate,
} from '../data/playerMetadata';
import { PlayerTradingCard } from './PlayerTradingCard';
import { useGameCanvasPortalTarget } from './GameViewport';
import { StadiumBackdropLayer } from './StadiumBackdropLayer';

interface SpecPowerActivationModalProps {
  powerId: PowerCardId;
  evaluation: PowerCardEvaluation;
  mode: GameModeDefinition;
  league: LeagueName;
  pitchSlots: Record<string, PlayerCard | null>;
  formation: FormationSpec;
  specialCard: PlayerCard | null;
  powerState: MatchPowerState;
  pitchCards: PlayerCard[];
  unavailablePool?: MatchUnavailablePool | null;
  onConfirmBonus: (powerId: PowerCardId) => void;
  onConfirmTrade: (
    powerId: PowerCardId,
    groupKey: string,
    slotKey: string,
    legend: PlayerCard
  ) => void;
  onCancel: () => void;
}

type PositionFilter = 'ALL' | Position;

interface FlattenedEligibleEntry {
  groupKey: string;
  groupLabel: string;
  slotKey: string;
  card: PlayerCard;
}

const formatPosLabel = (pos: Position) => (pos === 'ATK' ? 'ATT' : pos);

export const SpecPowerActivationModal: React.FC<SpecPowerActivationModalProps> = ({
  powerId,
  evaluation,
  mode,
  league,
  pitchSlots,
  formation,
  specialCard,
  powerState,
  pitchCards,
  unavailablePool,
  onConfirmBonus,
  onConfirmTrade,
  onCancel,
}) => {
  const def = POWER_CARD_BY_ID[powerId];
  const isTrade = def.category === 'TRADE';
  const isBalancedMode = mode.id === 'mode-balance';
  const koThreshold = mode.koThreshold ?? 100;
  const restrictToSelectedLeague = shouldRestrictLegendsToSelectedLeagueForPower(
    mode,
    league,
    powerId
  );

  const unusedGroups = useMemo(
    () => evaluation.tradeGroups.filter((g) => !g.alreadyUsedThisGroup),
    [evaluation.tradeGroups]
  );

  const isModalActivatable =
    evaluation.status === 'READY' || evaluation.status === 'SELECTING';

  // Flatten all eligible outgoing squad entries across every ready, unused club/group
  const allEligibleOutgoingEntries = useMemo<FlattenedEligibleEntry[]>(() => {
    const out: FlattenedEligibleEntry[] = [];
    for (const grp of unusedGroups) {
      for (const entry of grp.entries) {
        out.push({
          groupKey: grp.groupKey,
          groupLabel: grp.label,
          slotKey: entry.slotKey,
          card: entry.card,
        });
      }
    }
    return out;
  }, [unusedGroups]);

  const eligiblePositionsSet = useMemo(() => {
    const set = new Set<Position>();
    for (const e of allEligibleOutgoingEntries) {
      set.add(e.card.position);
    }
    return set;
  }, [allEligibleOutgoingEntries]);

  // All available Legends from the selected league matching at least one eligible outgoing player's position
  const allTradableLegends = useMemo(() => {
    if (!isTrade || allEligibleOutgoingEntries.length === 0) return [];
    const pool = getAllEligibleLegendsForPool(league, pitchCards, [], {
      restrictToSelectedLeague,
      unavailablePool,
    });
    return pool
      .filter((leg) => eligiblePositionsSet.has(leg.position))
      .sort((a, b) => {
        const aTm = isSpecialPlayerTeammate(a, specialCard) ? 1 : 0;
        const bTm = isSpecialPlayerTeammate(b, specialCard) ? 1 : 0;
        if (bTm !== aTm) return bTm - aTm;
        return b.fifaRating - a.fifaRating || a.name.localeCompare(b.name);
      });
  }, [
    isTrade,
    allEligibleOutgoingEntries.length,
    league,
    pitchCards,
    restrictToSelectedLeague,
    unavailablePool,
    eligiblePositionsSet,
    specialCard,
  ]);

  const positionCounts = useMemo(() => {
    const counts: Record<PositionFilter, number> = {
      ALL: allTradableLegends.length,
      GK: 0,
      DEF: 0,
      MID: 0,
      ATK: 0,
    };
    for (const leg of allTradableLegends) {
      counts[leg.position] += 1;
    }
    return counts;
  }, [allTradableLegends]);

  const [posFilter, setPosFilter] = useState<PositionFilter>('ALL');
  const [legendSearch, setLegendSearch] = useState<string>('');
  const [selectedLegendId, setSelectedLegendId] = useState<string>('');
  const [selectedSlotKey, setSelectedSlotKey] = useState<string>('');

  const filteredLegends = useMemo(() => {
    const q = legendSearch.trim().toLowerCase();
    return allTradableLegends.filter((leg) => {
      if (posFilter !== 'ALL' && leg.position !== posFilter) return false;
      if (!q) return true;
      return (
        leg.name.toLowerCase().includes(q) ||
        leg.club.toLowerCase().includes(q) ||
        leg.nationality.toLowerCase().includes(q)
      );
    });
  }, [allTradableLegends, posFilter, legendSearch]);

  const chosenLegend = useMemo(
    () => allTradableLegends.find((l) => l.athleteId === selectedLegendId) ?? null,
    [allTradableLegends, selectedLegendId]
  );

  // Eligible squad players compatible with the chosen Legend (or all eligible players if no Legend chosen yet)
  const compatibleOutgoingEntries = useMemo(() => {
    if (!chosenLegend) return allEligibleOutgoingEntries;
    return allEligibleOutgoingEntries.filter((e) => e.card.position === chosenLegend.position);
  }, [allEligibleOutgoingEntries, chosenLegend]);

  const selectedOutEntry = useMemo(
    () => compatibleOutgoingEntries.find((e) => e.slotKey === selectedSlotKey) ?? null,
    [compatibleOutgoingEntries, selectedSlotKey]
  );

  const handleSelectLegend = (leg: PlayerCard) => {
    setSelectedLegendId(leg.athleteId);
    const matchingEntries = allEligibleOutgoingEntries.filter(
      (e) => e.card.position === leg.position
    );
    // Keep current slot if still positionally compatible; otherwise auto-pick lowest-point matching club player
    if (!matchingEntries.some((e) => e.slotKey === selectedSlotKey)) {
      const sorted = [...matchingEntries].sort(
        (a, b) =>
          getSinglePlayerCardBasePoints(a.card, specialCard?.athleteId) -
          getSinglePlayerCardBasePoints(b.card, specialCard?.athleteId)
      );
      setSelectedSlotKey(sorted[0]?.slotKey ?? '');
    }
  };

  const handleSelectOutgoingDropdown = (slotKey: string) => {
    setSelectedSlotKey(slotKey);
    const entry = allEligibleOutgoingEntries.find((e) => e.slotKey === slotKey);
    if (!entry) return;
    // If chosen legend is incompatible with the newly picked squad player, clear legend & focus that position tab
    if (chosenLegend && chosenLegend.position !== entry.card.position) {
      setSelectedLegendId('');
      setPosFilter(entry.card.position);
    }
  };

  const impact = useMemo(() => {
    if (!selectedOutEntry || !chosenLegend) return null;
    return previewTradeImpact(
      pitchSlots,
      formation,
      mode,
      specialCard,
      powerState,
      selectedOutEntry.slotKey,
      chosenLegend
    );
  }, [selectedOutEntry, chosenLegend, pitchSlots, formation, mode, specialCard, powerState]);

  const remainingActivations = Math.max(0, mode.maxActivations - powerState.activationsUsed);
  const remainingBonusCap = Math.max(0, mode.maxDirectBonus - powerState.directBonusPointsTotal);

  const posTabs: Array<{
    key: PositionFilter;
    label: string;
    count: number;
    icon?: React.ReactNode;
    activeClass: string;
  }> = [
    {
      key: 'ALL',
      label: 'All',
      count: positionCounts.ALL,
      activeClass:
        'border-amber-400 bg-amber-400/18 text-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.28)]',
    },
    {
      key: 'GK',
      label: 'GK',
      count: positionCounts.GK,
      icon: <Hand className="w-4 h-4 shrink-0" />,
      activeClass:
        'border-amber-400 bg-amber-400/18 text-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.22)]',
    },
    {
      key: 'DEF',
      label: 'DEF',
      count: positionCounts.DEF,
      icon: <Shield className="w-4 h-4 shrink-0" />,
      activeClass:
        'border-sky-400 bg-sky-500/20 text-sky-200 shadow-[0_0_16px_rgba(56,189,248,0.26)]',
    },
    {
      key: 'MID',
      label: 'MID',
      count: positionCounts.MID,
      icon: <Network className="w-4 h-4 shrink-0" />,
      activeClass:
        'border-blue-400 bg-blue-500/25 text-blue-100 shadow-[0_0_16px_rgba(59,130,246,0.3)]',
    },
    {
      key: 'ATK',
      label: 'ATT',
      count: positionCounts.ATK,
      icon: <CircleDot className="w-4 h-4 shrink-0" />,
      activeClass:
        'border-red-400 bg-[#C8102E]/30 text-red-100 shadow-[0_0_16px_rgba(225,29,56,0.32)]',
    },
  ];

  const portalTarget = useGameCanvasPortalTarget();

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Activate ${def.title}`}
      className="sb-modal-backdrop z-[90] bg-[#010618]/85 backdrop-blur-md"
    >
      <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
      <div
        className={`relative z-10 animate-overlay-pop rounded-2xl border border-blue-400/35 bg-gradient-to-b from-[#061844]/95 via-[#041033]/95 to-[#020922]/98 text-white shadow-[0_32px_95px_rgba(0,0,0,0.92)] ${
          isTrade
            ? 'sb-modal-panel-75'
            : 'sb-modal-panel max-w-2xl'
        }`}
      >
        {/* Subtle Warm Stadium Crown Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_60%_100%_at_18%_0%,rgba(251,191,36,0.12),transparent_70%)]"
        />

        {/* Top Header */}
        <header className="relative z-10 shrink-0 px-6 sm:px-8 py-4 border-b border-blue-400/20 bg-[#041033]/95 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 rounded-xl border-2 border-red-400/80 bg-[#C8102E]/25 flex items-center justify-center text-amber-300 shrink-0 shadow-[0_0_22px_rgba(225,29,56,0.28)]">
              {isTrade ? <Crown className="w-6 h-6" /> : <Zap className="w-6 h-6" />}
            </div>
            <div className="min-w-0 flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
              <h2 className="font-display text-3xl sm:text-[36px] font-black tracking-tight text-white leading-none">
                {def.title}
              </h2>
              {isTrade && (
                <span className="text-sm font-medium text-blue-200/90">
                  {restrictToSelectedLeague ? `${league} Legends` : 'All League Legends'}
                  {isBalancedMode && powerId === 'LEGEND_TRADE' ? ' · Once per club' : ''}
                  {specialCard ? ` · Hot Club: ${specialCard.club}` : ''}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Close modal"
            className="w-10 h-10 rounded-xl border border-blue-400/30 bg-[#081F56] text-slate-200 hover:bg-[#C8102E]/80 hover:border-red-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Body */}
        {!isTrade ? (
          /* BONUS POWER CARD FLOW */
          <div className="relative z-10 flex-1 min-h-0 overflow-y-auto p-6 sm:p-8 space-y-5">
            <div className="text-sm text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{def.activationCondition}</span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="font-mono tabular-nums text-slate-200">
                {remainingActivations}/{mode.maxActivations} activations left
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="font-mono tabular-nums text-blue-300">
                +{remainingBonusCap} pts cap left
              </span>
            </div>
            <p className="text-base text-slate-200 leading-relaxed">{def.effectDescription}</p>
            {isModalActivatable ? (
              <div className="rounded-xl border border-blue-400/40 bg-[#081F56]/55 p-6 space-y-3">
                <div className="text-sm font-semibold text-blue-300">Activation Preview</div>
                <div className="text-3xl font-display font-extrabold text-white tabular-nums">
                  Grants +{evaluation.effectiveBonusPoints} Match Points
                </div>
                {evaluation.wasTruncatedByCap && (
                  <div className="flex items-center gap-2.5 text-sm text-amber-200 bg-amber-500/15 border border-amber-400/40 rounded-lg px-3.5 py-2.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      Nominal +{evaluation.nominalBonusPoints} pts capped to +
                      {evaluation.effectiveBonusPoints} pts by {mode.title} bonus limit (+
                      {mode.maxDirectBonus} pts).
                    </span>
                  </div>
                )}
                <p className="text-sm text-slate-300 leading-relaxed">
                  {powerId === 'EURO_GLORY'
                    ? 'Grants +20 Match Points while all 11 starters in your XI are European. If a subsequent swap or trade breaks the 11/11 European requirement, the +20 bonus is automatically deducted.'
                    : `Bonus points lock in immediately upon confirmation and count toward your match score and ${koThreshold}-Point Knockout progress.`}
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-rose-400/40 bg-rose-950/30 p-5 text-base text-rose-200">
                {evaluation.disabledReason ?? 'Condition or mode limits prevent activation.'}
              </div>
            )}

            <div className="pt-2 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[44px] px-5 py-2.5 rounded-xl border border-white/15 bg-white/5 text-sm font-bold text-slate-200 hover:bg-white/12 cursor-pointer"
              >
                Cancel (No Cost)
              </button>
              <button
                type="button"
                disabled={!isModalActivatable}
                onClick={() => onConfirmBonus(powerId)}
                className="min-h-[46px] px-7 py-2.5 rounded-xl bg-gradient-to-b from-[#F5C531] to-[#C28D17] text-slate-950 text-base font-extrabold hover:brightness-110 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Confirm +{evaluation.effectiveBonusPoints} PTS
              </button>
            </div>
          </div>
        ) : !isModalActivatable || allEligibleOutgoingEntries.length === 0 ? (
          /* INELIGIBLE TRADE STATE */
          (() => {
            const totalLegendsRemaining = getAllEligibleLegendsForPool(
              league,
              pitchCards,
              specialCard ? [specialCard] : [],
              { restrictToSelectedLeague, unavailablePool }
            ).length;
            const allLegendsExhausted = totalLegendsRemaining === 0;
            const scopeLabel = restrictToSelectedLeague ? league : 'Match';
            return (
              <div className="relative z-10 flex-1 flex flex-col items-center justify-center p-8 gap-5">
                <div className="max-w-lg w-full rounded-2xl border border-rose-400/40 bg-rose-950/25 p-6 text-center space-y-2">
                  <div className="text-xl font-display font-bold text-rose-200">
                    {allLegendsExhausted
                      ? `All ${scopeLabel} Legend Cards Finished`
                      : 'Legend Trade Unavailable'}
                  </div>
                  <p className="text-sm text-rose-100/85">
                    {allLegendsExhausted
                      ? `All ${scopeLabel} Legend cards for exchange have been claimed in this match.`
                      : evaluation.disabledReason ?? 'No eligible Legend Trade available right now.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onCancel}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl border border-white/20 bg-white/10 text-sm font-bold text-white hover:bg-white/15 cursor-pointer"
                >
                  Close
                </button>
              </div>
            );
          })()
        ) : (
          /* FULL-SCREEN LEGEND TRADE GALLERY + BOTTOM GOLDEN SWAP DOCK */
          <div className="relative z-10 flex-1 min-h-0 flex flex-col px-6 sm:px-8 pt-4 pb-5 gap-4 overflow-hidden">
            {/* Position Filter Tabs & Search Row */}
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-sm sm:text-[15px] font-bold text-slate-100 mr-1">
                  Explore Legends by Position:
                </span>
                {posTabs.map((tab) => {
                  const isActive = posFilter === tab.key;
                  const isEmpty = tab.key !== 'ALL' && tab.count === 0;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      disabled={isEmpty}
                      onClick={() => setPosFilter(tab.key)}
                      className={`inline-flex items-center gap-2 h-10 px-4 rounded-full border text-sm font-bold transition-all duration-150 whitespace-nowrap ${
                        isEmpty
                          ? 'border-white/10 bg-white/[0.03] text-slate-500 cursor-not-allowed'
                          : isActive
                          ? `${tab.activeClass} cursor-pointer`
                          : 'border-blue-400/25 bg-[#051438] text-slate-200 hover:border-blue-300/55 hover:text-white cursor-pointer'
                      }`}
                    >
                      {tab.icon}
                      <span className="tabular-nums">
                        {tab.label} ({tab.count})
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full sm:w-[440px] lg:w-[520px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={legendSearch}
                  onChange={(e) => setLegendSearch(e.target.value)}
                  placeholder="Search Legend, club, or nation..."
                  className="w-full h-11 pl-10 pr-4 rounded-xl border border-blue-400/40 bg-[#030D2B] text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-400"
                />
              </div>
            </div>

            {/* Center Pure Card Showcase Gallery */}
            <div className="flex-1 min-h-0 rounded-2xl border border-blue-400/25 bg-[#020A22]/80 p-4 sm:p-5 overflow-y-auto">
              {filteredLegends.length === 0 ? (
                <div className="h-full min-h-[240px] flex flex-col items-center justify-center gap-3 text-center">
                  <p className="text-base text-slate-300">
                    No available {league} Legends match your current search or position filter.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setPosFilter('ALL');
                      setLegendSearch('');
                    }}
                    className="px-4 py-2 rounded-xl border border-blue-400/40 bg-[#081F56] text-sm font-semibold text-blue-200 hover:bg-[#0D2B75] cursor-pointer"
                  >
                    Show All Legends
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 xl:grid-cols-7 gap-4">
                  {filteredLegends.map((leg) => {
                    const isSel = selectedLegendId === leg.athleteId;
                    const isSpecialTm = isSpecialPlayerTeammate(leg, specialCard);
                    return (
                      <button
                        key={leg.variantId || leg.athleteId}
                        type="button"
                        onClick={() => handleSelectLegend(leg)}
                        className={`group relative rounded-2xl p-1.5 transition-all duration-150 cursor-pointer focus:outline-none ${
                          isSel
                            ? 'ring-2 ring-amber-300 bg-amber-400/15 shadow-[0_0_32px_rgba(251,191,36,0.42)] scale-[1.03] z-10'
                            : 'hover:-translate-y-1.5 hover:scale-[1.02]'
                        }`}
                      >
                        {isSel && (
                          <div className="absolute -top-2 -right-2 z-20 w-7 h-7 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shadow-[0_0_14px_rgba(251,191,36,0.75)]">
                            <Check className="w-4 h-4 stroke-[3]" />
                          </div>
                        )}
                        <PlayerTradingCard
                          card={leg}
                          cardAspect="5/6"
                          isTeammate={isSpecialTm}
                          disableInspect
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bottom Trade Bar */}
            <div className="shrink-0 rounded-2xl border-2 border-red-400/70 bg-gradient-to-r from-[#061844] via-[#091F5A] to-[#2B0A1B] shadow-[0_0_32px_rgba(37,99,235,0.24)] px-5 sm:px-7 py-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
              {/* Left Prompt + Live Impact Readout */}
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-[#C8102E]/25 border border-red-400/50 flex items-center justify-center text-amber-300 shrink-0 shadow-[0_0_20px_rgba(225,29,56,0.28)]">
                  <ArrowLeftRight className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-lg sm:text-xl font-extrabold text-white leading-tight">
                    Which player do you want to trade?
                  </h3>
                  {impact && chosenLegend && selectedOutEntry ? (
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-sm">
                      <span className="text-slate-200">
                        <strong className="text-white">{selectedOutEntry.card.name}</strong> →{' '}
                        <strong className="text-amber-300">{chosenLegend.name}</strong>
                      </span>
                      <span
                        className={`font-mono font-extrabold tabular-nums ${
                          impact.pointDelta >= 0 ? 'text-blue-300' : 'text-red-300'
                        }`}
                      >
                        ({impact.pointDelta >= 0 ? `+${impact.pointDelta}` : impact.pointDelta} PTS)
                      </span>
                      {impact.willTrigger100KO && (
                        <span className="font-bold text-amber-300">
                          · Triggers {koThreshold}-Pt Knockout!
                        </span>
                      )}
                      {!impact.willTrigger100KO && impact.willCompleteAllObjectives && (
                        <span className="font-bold text-blue-300">
                          · Unlocks Final Whistle!
                        </span>
                      )}
                      {impact.objectivesBroken.length > 0 && (
                        <span className="font-semibold text-red-300">
                          · Breaks {impact.objectivesBroken.join(', ')}
                        </span>
                      )}
                    </div>
                  ) : (
                    <p className="mt-0.5 text-sm text-slate-300">
                      Select one eligible player from your squad to exchange for the selected
                      Legend.
                    </p>
                  )}
                </div>
              </div>

              {/* Right Controls: Dropdown + Confirm Button */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                <div className="relative min-w-[270px] sm:min-w-[330px]">
                  <User className="w-4 h-4 text-slate-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    aria-label="Select Player to Trade"
                    value={selectedOutEntry?.slotKey ?? ''}
                    onChange={(e) => handleSelectOutgoingDropdown(e.target.value)}
                    className="w-full h-12 pl-10 pr-10 rounded-xl border border-blue-400/45 bg-[#041033] text-sm font-semibold text-white appearance-none focus:outline-none focus:border-red-400 cursor-pointer"
                  >
                    <option value="" className="bg-[#041033] text-slate-300">
                      Select Player to Trade
                    </option>
                    {compatibleOutgoingEntries.map((entry) => {
                      const pts = getSinglePlayerCardBasePoints(
                        entry.card,
                        specialCard?.athleteId
                      );
                      return (
                        <option
                          key={entry.slotKey}
                          value={entry.slotKey}
                          className="bg-[#041033] text-white"
                        >
                          {entry.card.name} · {entry.card.club} ({formatPosLabel(entry.card.position)}{' '}
                          · {pts}P)
                        </option>
                      );
                    })}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-300 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <button
                  type="button"
                  disabled={!selectedOutEntry || !chosenLegend}
                  onClick={() => {
                    if (selectedOutEntry && chosenLegend) {
                      onConfirmTrade(
                        powerId,
                        selectedOutEntry.groupKey,
                        selectedOutEntry.slotKey,
                        chosenLegend
                      );
                    }
                  }}
                  className="h-12 px-7 rounded-xl font-display text-base font-extrabold text-slate-950 bg-gradient-to-b from-[#F5C531] to-[#C28D17] hover:brightness-110 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shadow-[0_6px_24px_rgba(245,197,49,0.28)] whitespace-nowrap"
                >
                  Confirm Legend Trade
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return portalTarget ? createPortal(modal, portalTarget) : modal;
};
