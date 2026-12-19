import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUp,
  Check,
  ChevronDown,
  Crown,
  Flame,
  RotateCcw,
  Search,
  Sparkles,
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
import { normalizeSearchText } from '../utils/auctionMarketIndex';
import {
  emptyLegendCatalog,
  getIndexedEligibleLegendCatalog,
} from '../utils/legendTradeIndex';
import { fitVirtualCardColumnWidth, getVirtualCardColumnCount } from '../utils/marketGridLayout';
import { PlayerTradingCard } from './PlayerTradingCard';
import {
  AUCTION_POWER_CARD_ART,
  SPEC_POWER_THEMES,
  SpecPowerTradingCard,
} from './PowerTradingCard';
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
type LegendSortOrder = 'RATING_DESC' | 'NAME_ASC' | 'CLUB_ASC';

interface FlattenedEligibleEntry {
  groupKey: string;
  groupLabel: string;
  slotKey: string;
  card: PlayerCard;
}

const POSITION_BUTTONS: Array<{ key: PositionFilter; label: string }> = [
  { key: 'ALL', label: 'ALL' },
  { key: 'GK', label: 'GK' },
  { key: 'DEF', label: 'DEF' },
  { key: 'MID', label: 'MID' },
  { key: 'ATK', label: 'ATT' },
];

const GRID_GAP = 10;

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
  const powerTheme = SPEC_POWER_THEMES[powerId];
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

  // Flatten all eligible outgoing squad entries across every ready, unused group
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

  // Catalog + search blobs are cached by league / restriction / exclusion pool.
  const legendCatalog = useMemo(
    () =>
      isTrade
        ? getIndexedEligibleLegendCatalog({
            league,
            restrictToSelectedLeague,
            pitchCards,
            unavailablePool,
          })
        : emptyLegendCatalog(),
    [isTrade, league, restrictToSelectedLeague, pitchCards, unavailablePool]
  );

  const allTradableLegends = useMemo(() => {
    if (!isTrade || eligiblePositionsSet.size === 0) return emptyLegendCatalog();
    return legendCatalog.filter((entry) => eligiblePositionsSet.has(entry.position));
  }, [isTrade, legendCatalog, eligiblePositionsSet]);

  const positionCounts = useMemo(() => {
    const counts: Record<PositionFilter, number> = {
      ALL: allTradableLegends.length,
      GK: 0,
      DEF: 0,
      MID: 0,
      ATK: 0,
    };
    for (const { leg } of allTradableLegends) {
      counts[leg.position] += 1;
    }
    return counts;
  }, [allTradableLegends]);

  const availableClubs = useMemo(() => {
    const set = new Set<string>();
    for (const { leg } of allTradableLegends) set.add(leg.club);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allTradableLegends]);

  const availableNations = useMemo(() => {
    const set = new Set<string>();
    for (const { leg } of allTradableLegends) set.add(leg.nationality);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allTradableLegends]);

  const [posFilter, setPosFilter] = useState<PositionFilter>('ALL');
  const [clubFilter, setClubFilter] = useState<string>('ALL');
  const [nationFilter, setNationFilter] = useState<string>('ALL');
  const [teammatesOnly, setTeammatesOnly] = useState<boolean>(false);
  const [legendSearch, setLegendSearch] = useState<string>('');
  const [sortOrder, setSortOrder] = useState<LegendSortOrder>('RATING_DESC');
  const [selectedLegendId, setSelectedLegendId] = useState<string>('');
  const [selectedSlotKey, setSelectedSlotKey] = useState<string>('');
  const [showBackToTop, setShowBackToTop] = useState<boolean>(false);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  // Keyboard ergonomics: `/` focuses search, `Escape` clears search or closes modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement;

      if (isTrade && e.key === '/' && !isInputFocused) {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (e.key === 'Escape') {
        if (isTrade && legendSearch.trim().length > 0) {
          e.preventDefault();
          setLegendSearch('');
          searchInputRef.current?.focus();
          return;
        }
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTrade, legendSearch, onCancel]);

  const filteredLegends = useMemo(() => {
    const normalizedQuery = normalizeSearchText(legendSearch);
    const searchTokens = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : [];

    return allTradableLegends
      .filter(({ leg, searchBlob }) => {
        if (posFilter !== 'ALL' && leg.position !== posFilter) return false;
        if (clubFilter !== 'ALL' && leg.club !== clubFilter) return false;
        if (nationFilter !== 'ALL' && leg.nationality !== nationFilter) return false;
        if (teammatesOnly && !isSpecialPlayerTeammate(leg, specialCard)) return false;
        if (searchTokens.length > 0) {
          for (const token of searchTokens) {
            if (!searchBlob.includes(token)) return false;
          }
        }
        return true;
      })
      .map(({ leg }) => leg)
      .sort((a, b) => {
        if (sortOrder === 'NAME_ASC') {
          return a.name.localeCompare(b.name);
        }
        if (sortOrder === 'CLUB_ASC') {
          return a.club.localeCompare(b.club) || b.fifaRating - a.fifaRating || a.name.localeCompare(b.name);
        }
        const aTm = isSpecialPlayerTeammate(a, specialCard) ? 1 : 0;
        const bTm = isSpecialPlayerTeammate(b, specialCard) ? 1 : 0;
        if (bTm !== aTm) return bTm - aTm;
        return b.fifaRating - a.fifaRating || a.name.localeCompare(b.name);
      });
  }, [
    allTradableLegends,
    posFilter,
    clubFilter,
    nationFilter,
    teammatesOnly,
    specialCard,
    legendSearch,
    sortOrder,
  ]);

  useEffect(() => {
    setShowBackToTop(false);
    setScrollTop(0);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [posFilter, clubFilter, nationFilter, teammatesOnly, legendSearch, sortOrder]);

  useEffect(() => {
    if (!isTrade) return;
    const root = scrollContainerRef.current;
    if (!root) return;
    const measure = () => {
      setViewport({ width: root.clientWidth, height: root.clientHeight });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, [isTrade, isModalActivatable, allEligibleOutgoingEntries.length, filteredLegends.length]);

  const columnCount = getVirtualCardColumnCount(viewport.width);
  const slotWidth = Math.max(
    72,
    (Math.max(viewport.width, 320) - 24 - GRID_GAP * (columnCount - 1)) / columnCount
  );
  const columnWidth = fitVirtualCardColumnWidth(
    viewport.width,
    viewport.height,
    columnCount,
    GRID_GAP
  );
  const rowHeight = Math.round(columnWidth * (7 / 5) + 36);
  const rowCount = Math.max(1, Math.ceil(filteredLegends.length / columnCount));
  const startRow = Math.max(0, Math.floor(scrollTop / rowHeight) - 2);
  const endRow = Math.min(
    rowCount,
    Math.ceil((scrollTop + Math.max(viewport.height, rowHeight)) / rowHeight) + 2
  );
  const virtualLegends: Array<{ leg: (typeof filteredLegends)[number]; index: number }> = [];
  for (let row = startRow; row < endRow; row++) {
    for (let col = 0; col < columnCount; col++) {
      const index = row * columnCount + col;
      if (index >= filteredLegends.length) break;
      virtualLegends.push({ leg: filteredLegends[index], index });
    }
  }

  const hasActiveFilters =
    posFilter !== 'ALL' ||
    clubFilter !== 'ALL' ||
    nationFilter !== 'ALL' ||
    teammatesOnly ||
    legendSearch.trim().length > 0;

  const handleResetFilters = () => {
    setPosFilter('ALL');
    setClubFilter('ALL');
    setNationFilter('ALL');
    setTeammatesOnly(false);
    setLegendSearch('');
    setSortOrder('RATING_DESC');
  };

  const chosenLegend = useMemo(
    () => allTradableLegends.find(({ leg }) => leg.athleteId === selectedLegendId)?.leg ?? null,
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
    // Keep current slot if still positionally compatible; otherwise auto-pick lowest-point matching player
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

  const isContinentBonusCard =
    powerId === 'EURO_GLORY' ||
    powerId === 'AMERICAN_CAPTAIN' ||
    powerId === 'SAVANNAH' ||
    powerId === 'RISING_SUN';

  const portalTarget = useGameCanvasPortalTarget();

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Activate ${def.title}`}
      onClick={onCancel}
      className="sb-modal-backdrop z-[90] bg-[#01081C]/85 backdrop-blur-md"
    >
      <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative z-10 animate-overlay-pop rounded-2xl border-2 border-[#2563EB]/75 bg-gradient-to-b from-[#041235]/96 via-[#030E2B]/97 to-[#02081B]/98 text-white shadow-[0_28px_90px_rgba(0,0,0,0.92)] ${
          isTrade ? 'sb-picker-modal sb-modal-panel-90' : 'sb-modal-panel max-w-2xl'
        }`}
      >
        {/* Top Header */}
        {isTrade ? (
          <header className="sb-picker-header shrink-0 px-4 sm:px-5 py-2 border-b border-[#2563EB]/45 bg-gradient-to-r from-[#061844] via-[#08205A] to-[#061844] flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-[#3B82F6]/65 bg-[#0A2563] flex items-center justify-center text-amber-300 shrink-0 shadow">
                <Crown className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-sm sm:text-xl lg:text-2xl font-extrabold tracking-tight text-white leading-tight">
                  {def.title} — Pick a Legend to Trade
                </h2>
                <p className="hidden sm:block font-mono text-[11px] text-sky-200/80 truncate leading-tight">
                  {restrictToSelectedLeague ? `${league} Legends` : 'All League Legends'}
                  {isBalancedMode && powerId === 'LEGEND_TRADE' ? ' · Once per club' : ''}
                  {specialCard ? ` · Hot Club: ${specialCard.club}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-amber-400/70 bg-gradient-to-r from-amber-500/20 via-yellow-500/12 to-amber-500/20 shadow-[0_0_14px_rgba(250,204,21,0.18)] whitespace-nowrap shrink-0">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-200/80 hidden sm:inline">
                  Eligible
                </span>
                <span className="font-display text-sm sm:text-base font-black text-amber-300 tabular-nums">
                  {allEligibleOutgoingEntries.length} Teammates
                </span>
              </div>

              <button
                type="button"
                onClick={onCancel}
                aria-label="Close modal"
                className="w-8 h-8 rounded-xl border border-[#3B82F6]/60 bg-[#0A225A] text-white hover:bg-[#E11D38] hover:border-[#FB7185] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>
        ) : (
          <header className="relative z-10 shrink-0 px-5 sm:px-7 py-3.5 border-b border-blue-400/25 bg-gradient-to-r from-[#041033]/96 via-[#081F56]/95 to-[#160828]/95 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className="w-10 h-10 rounded-xl border-2 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(250,204,21,0.22)]"
                style={{
                  borderColor: powerTheme.accentStroke,
                  background: `linear-gradient(145deg, ${powerTheme.interiorStops[0]}, ${powerTheme.interiorStops[2]})`,
                  color: powerTheme.titleColor,
                }}
              >
                <Zap className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-mono text-[10.5px] font-bold uppercase tracking-widest text-amber-300/90">
                  Power Return Activation
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-black tracking-tight text-white leading-none truncate">
                  {def.title}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onCancel}
              aria-label="Close modal"
              className="w-9 h-9 rounded-xl border border-blue-400/30 bg-[#081F56] text-slate-200 hover:bg-[#C8102E]/80 hover:border-red-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </header>
        )}

        {/* Body */}
        {!isTrade ? (
          /* BONUS POWER CARD RETURN SHOWCASE */
          <div className="relative z-10 flex-1 min-h-0 overflow-y-auto p-5 sm:p-7 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
              {/* Left: Live Collectible Power Card Showcase */}
              <div className="sm:col-span-5 flex flex-col items-center justify-center">
                <div className="w-[144px] sm:w-[168px] shrink-0">
                  <SpecPowerTradingCard
                    powerId={powerId}
                    runtimeStatus={evaluation.status}
                    bonusBadgeOverride={
                      evaluation.effectiveBonusPoints > 0
                        ? `+${evaluation.effectiveBonusPoints} PTS`
                        : undefined
                    }
                    backgroundImage={AUCTION_POWER_CARD_ART[powerId]}
                  />
                </div>
              </div>

              {/* Right: Sculpted Power Return Readout & Live Cap Telemetry */}
              <div className="sm:col-span-7 space-y-3.5">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                  <span className="rounded-lg border border-blue-400/35 bg-[#061844] px-2.5 py-1 text-sky-200 tabular-nums font-bold">
                    {remainingActivations}/{mode.maxActivations >= 99 ? '∞' : mode.maxActivations} Uses Left
                  </span>
                  <span className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-amber-200 tabular-nums font-bold">
                    +{remainingBonusCap} PTS Cap Left
                  </span>
                </div>

                {isModalActivatable ? (
                  <div
                    className="relative overflow-hidden rounded-2xl border-2 p-4 sm:p-5 space-y-3 shadow-[0_12px_36px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.2)]"
                    style={{
                      borderColor: powerTheme.accentStroke,
                      background: `linear-gradient(145deg, ${powerTheme.interiorStops[0]}CC 0%, #051238F2 55%, #02081BF8 100%)`,
                    }}
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full blur-2xl opacity-35"
                      style={{ background: powerTheme.footerStops[0] }}
                    />

                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <span className="font-mono text-[10.5px] font-extrabold uppercase tracking-widest text-amber-300">
                        Power Return Payout
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-400/20 border border-emerald-400/50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-200">
                        <Check className="w-3 h-3" />
                        Condition Met
                      </span>
                    </div>

                    <div className="relative z-10 flex items-baseline gap-2.5">
                      <span
                        className="font-display text-4xl sm:text-5xl font-black tabular-nums leading-none bg-clip-text text-transparent"
                        style={{
                          backgroundImage: `linear-gradient(180deg, #FFFFFF 0%, ${powerTheme.footerStops[0]} 55%, ${powerTheme.footerStops[1]} 100%)`,
                          filter: 'drop-shadow(0 2px 12px rgba(250,204,21,0.35))',
                        }}
                      >
                        +{evaluation.effectiveBonusPoints} PTS
                      </span>
                      <span className="font-mono text-xs font-bold uppercase text-sky-200">
                        Instant Squad Return
                      </span>
                    </div>

                    {evaluation.wasTruncatedByCap && (
                      <div className="relative z-10 flex items-center gap-2 text-xs text-amber-200 bg-amber-500/15 border border-amber-400/40 rounded-lg px-3 py-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>
                          Nominal +{evaluation.nominalBonusPoints} pts capped to +
                          {evaluation.effectiveBonusPoints} pts by {mode.title} limit (+
                          {mode.maxDirectBonus} pts).
                        </span>
                      </div>
                    )}

                    <div className="relative z-10 rounded-xl border border-white/12 bg-black/35 px-3.5 py-2.5 space-y-1">
                      <div className="font-mono text-[10.5px] font-bold text-sky-300 uppercase">
                        Trigger: {def.activationCondition}
                      </div>
                      <p className="text-xs sm:text-[13px] text-slate-200 leading-relaxed">
                        {isContinentBonusCard
                          ? `Grants +${evaluation.effectiveBonusPoints} Match Points while your XI keeps ${def.activationCondition.toLowerCase()}. If a later swap drops below the requirement, the bonus automatically deducts.`
                          : `Locks in +${evaluation.effectiveBonusPoints} Match Points immediately toward your match total and ${koThreshold}-Point Knockout progress.`}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-rose-400/45 bg-rose-950/35 p-5 space-y-2">
                    <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-rose-300">
                      Condition Pending · {def.activationCondition}
                    </div>
                    <p className="text-sm text-rose-100 leading-relaxed">
                      {evaluation.disabledReason ?? 'Condition or mode limits prevent activation.'}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[44px] px-5 py-2.5 rounded-xl border border-white/15 bg-white/5 text-sm font-bold text-slate-200 hover:bg-white/12 cursor-pointer transition-colors"
              >
                Cancel (No Cost)
              </button>
              <button
                type="button"
                disabled={!isModalActivatable}
                onClick={() => onConfirmBonus(powerId)}
                className="min-h-[46px] px-7 py-2.5 rounded-xl font-display text-base font-black uppercase tracking-wide text-slate-950 hover:brightness-110 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_6px_24px_rgba(250,204,21,0.35),inset_0_1px_0_rgba(255,255,255,0.55)] inline-flex items-center gap-2 transition-all"
                style={{
                  background: `linear-gradient(135deg, ${powerTheme.footerStops[0]} 0%, ${powerTheme.footerStops[1]} 100%)`,
                }}
              >
                <Zap className="w-4 h-4 fill-current" />
                <span>Claim +{evaluation.effectiveBonusPoints} PTS Return</span>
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
                      : `${def.title} Unavailable`}
                  </div>
                  <p className="text-sm text-rose-100/85">
                    {allLegendsExhausted
                      ? `All ${scopeLabel} Legend cards for exchange have been claimed in this match.`
                      : evaluation.disabledReason ?? `No eligible ${def.title} available right now.`}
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
          /* PICK-A-PLAYER STYLE LEGEND TRADE GALLERY + COMPACT BOTTOM TRADE DOCK */
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-2.5 sm:p-3 gap-2">
            {/* FILTER BAR ROW 1: SEARCH + LIVE COUNT + HOT TEAMMATES + RESET */}
            <div className="shrink-0 flex flex-wrap lg:flex-nowrap items-center gap-1.5 sm:gap-2">
              <div className="relative flex-1 min-w-[min(220px,100%)]">
                <Search className="w-4 h-4 text-sky-300/85 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={legendSearch}
                  onChange={(e) => setLegendSearch(e.target.value)}
                  placeholder="Search Legend, club, nation, or position (e.g. 'arsenal mid')..."
                  aria-label="Search Legend, club, nationality, or position"
                  className="w-full h-8 sm:h-9 pl-9 pr-12 rounded-xl border border-[#2563EB]/65 bg-[#041133] text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#60A5FA] focus:ring-2 focus:ring-[#3B82F6]/35"
                />
                {legendSearch ? (
                  <button
                    type="button"
                    onClick={() => {
                      setLegendSearch('');
                      searchInputRef.current?.focus();
                    }}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 text-sky-100 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <kbd className="hidden md:inline-flex items-center justify-center px-1.5 h-5 rounded border border-[#3B82F6]/40 bg-[#071A4B] font-mono text-[10px] font-bold text-sky-300/75 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                    /
                  </kbd>
                )}
              </div>

              {/* Live Match Count */}
              <div
                aria-live="polite"
                className={`h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl border inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums whitespace-nowrap shrink-0 ${
                  hasActiveFilters
                    ? 'border-sky-400/60 bg-sky-500/15 text-sky-100'
                    : 'border-[#2563EB]/45 bg-[#051438] text-sky-200/90'
                }`}
              >
                <span>{filteredLegends.length}</span>
                <span className="text-sky-300/70">/ {allTradableLegends.length}</span>
                <span className="hidden md:inline text-sky-300/80">legends</span>
              </div>

              {/* Hot Teammates Quick Filter */}
              <button
                type="button"
                onClick={() => setTeammatesOnly((prev) => !prev)}
                aria-pressed={teammatesOnly}
                className={`h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl border font-mono text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  teammatesOnly
                    ? 'border-sky-300 bg-sky-500/25 text-sky-100 shadow-[0_0_12px_rgba(56,189,248,0.3)]'
                    : 'border-[#2563EB]/45 bg-[#061844] text-sky-200 hover:text-white hover:border-[#60A5FA]/70'
                }`}
              >
                <Flame className="w-3.5 h-3.5 text-amber-300" />
                <span>Hot Teammates</span>
              </button>

              {/* Reset Filters */}
              <button
                type="button"
                onClick={handleResetFilters}
                disabled={!hasActiveFilters && sortOrder === 'RATING_DESC'}
                title="Reset all filters"
                className={`h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl border font-mono text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  hasActiveFilters
                    ? 'border-rose-400/60 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30 cursor-pointer'
                    : 'border-white/15 bg-white/5 text-slate-300/75 hover:bg-white/10 cursor-pointer disabled:opacity-45 disabled:cursor-default'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>

            {/* FILTER BAR ROW 2: COMPACT POSITION CHIPS + FLUID SELECTS */}
            <div className="shrink-0 flex flex-wrap xl:flex-nowrap items-center gap-2">
              <div
                role="group"
                aria-label="Filter by Position"
                className="inline-flex items-center gap-0.5 rounded-xl border border-[#2563EB]/45 bg-[#041133] p-0.5 shrink-0"
              >
                {POSITION_BUTTONS.map((btn) => {
                  const active = posFilter === btn.key;
                  const count = positionCounts[btn.key];
                  const isEmpty = btn.key !== 'ALL' && count === 0;
                  return (
                    <button
                      key={btn.key}
                      type="button"
                      disabled={isEmpty}
                      onClick={() => setPosFilter(btn.key)}
                      className={`h-7 px-2 sm:px-2.5 rounded-lg font-display text-[11px] sm:text-xs font-extrabold transition-colors whitespace-nowrap ${
                        isEmpty
                          ? 'text-slate-500 opacity-45 cursor-not-allowed'
                          : active
                          ? 'bg-[#2563EB] text-white shadow-[0_0_10px_rgba(37,99,235,0.45)] cursor-pointer'
                          : 'text-sky-200 hover:text-white hover:bg-[#0A225A]/70 cursor-pointer'
                      }`}
                    >
                      {btn.label} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Fluid Select Grid: Fills remaining row width cleanly */}
              <div className="sb-picker-selects w-full xl:w-auto xl:flex-1 min-w-0 grid grid-cols-3 gap-1.5">
                <select
                  aria-label="Filter by Club"
                  value={clubFilter}
                  onChange={(e) => setClubFilter(e.target.value)}
                  className="w-full min-w-0 h-8 px-2 rounded-xl border border-[#2563EB]/55 bg-[#041133] text-xs text-white focus:outline-none focus:border-[#60A5FA] cursor-pointer truncate"
                >
                  <option value="ALL">All Clubs</option>
                  {availableClubs.map((club) => (
                    <option key={club} value={club}>
                      {club}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by Nationality"
                  value={nationFilter}
                  onChange={(e) => setNationFilter(e.target.value)}
                  className="w-full min-w-0 h-8 px-2 rounded-xl border border-[#2563EB]/55 bg-[#041133] text-xs text-white focus:outline-none focus:border-[#60A5FA] cursor-pointer truncate"
                >
                  <option value="ALL">All Nations</option>
                  {availableNations.map((nat) => (
                    <option key={nat} value={nat}>
                      {nat}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Sort Legends"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as LegendSortOrder)}
                  className="w-full min-w-0 h-8 px-2 rounded-xl border border-[#2563EB]/55 bg-[#041133] text-xs text-white focus:outline-none focus:border-[#60A5FA] cursor-pointer truncate"
                >
                  <option value="RATING_DESC">Highest OVR</option>
                  <option value="NAME_ASC">Name A–Z</option>
                  <option value="CLUB_ASC">Club A–Z</option>
                </select>
              </div>
            </div>

            {/* GENEROUS SMOOTH-SCROLLING LEGEND CARDS GRID */}
            <div className="relative flex-1 min-h-0 rounded-2xl border border-[#2563EB]/45 bg-[#020B24]/88 overflow-hidden">
              <div
                ref={scrollContainerRef}
                onScroll={(e) => {
                  const top = e.currentTarget.scrollTop;
                  setScrollTop((prev) =>
                    Math.floor(prev / rowHeight) === Math.floor(top / rowHeight) ? prev : top
                  );
                  const shouldShow = top > 220;
                  if (shouldShow !== showBackToTop) {
                    setShowBackToTop(shouldShow);
                  }
                }}
                className="absolute inset-0 overflow-y-auto overscroll-contain sb-market-scroll p-2.5 sm:p-3"
              >
                {filteredLegends.length === 0 ? (
                  <div className="h-full min-h-[200px] flex flex-col items-center justify-center gap-3 text-center px-4">
                    <Crown className="w-10 h-10 text-amber-300/60" />
                    <p className="text-base text-sky-100/85 max-w-xl">
                      No available {restrictToSelectedLeague ? league : 'Match'} Legends match your current search or filters.
                    </p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="px-5 py-2 rounded-xl border border-[#3B82F6]/60 bg-[#0A225A] text-sm font-bold text-white hover:bg-[#12337E] cursor-pointer"
                      >
                        Clear Search & Filters
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="relative w-full" style={{ height: rowCount * rowHeight }}>
                    {virtualLegends.map(({ leg, index }) => {
                      const row = Math.floor(index / columnCount);
                      const col = index % columnCount;
                      const isSel = selectedLegendId === leg.athleteId;
                      const isSpecialTm = isSpecialPlayerTeammate(leg, specialCard);
                      const legPts = getSinglePlayerCardBasePoints(leg, specialCard?.athleteId);
                      return (
                        <button
                          key={leg.variantId || leg.athleteId}
                          type="button"
                          onClick={() => handleSelectLegend(leg)}
                          title={`${leg.name} · ${leg.club} (${formatPosLabel(leg.position)} · ${legPts}P)`}
                          style={{
                            position: 'absolute',
                            top: row * rowHeight,
                            left: col * (slotWidth + GRID_GAP) + Math.max(0, (slotWidth - columnWidth) / 2),
                            width: columnWidth,
                            height: rowHeight - 8,
                          }}
                          className={`flex flex-col items-center gap-1 rounded-xl p-1.5 border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                            isSel
                              ? 'border-amber-300 bg-[#0D2E78] ring-2 ring-amber-300/90 shadow-[0_0_18px_rgba(250,204,21,0.35)]'
                              : 'border-[#2563EB]/40 bg-[#061844]/75 hover:border-amber-300 hover:bg-[#0A2464]'
                          }`}
                        >
                          {isSel && (
                            <div className="absolute -top-1.5 -right-1.5 z-20 w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shadow-[0_0_12px_rgba(251,191,36,0.75)]">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </div>
                          )}

                          <div className="w-full min-h-0 flex-1">
                            <PlayerTradingCard
                              card={leg}
                              compact
                              deferImages
                              hidePointsBadge
                              isTeammate={isSpecialTm}
                              disableInspect
                            />
                          </div>

                          <div
                            className={`w-full rounded-md border px-1.5 py-0.5 flex items-center justify-center gap-1 ${
                              isSel
                                ? 'border-amber-300 bg-amber-400/20'
                                : 'border-amber-400/55 bg-[#030C24]'
                            }`}
                          >
                            <span className="font-display text-xs sm:text-sm font-extrabold text-amber-300 tabular-nums leading-tight">
                              {legPts}P
                            </span>
                            <span className="font-mono text-[9px] sm:text-[10px] font-bold text-amber-200/85 leading-tight">
                              LEGEND
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Quick Back-to-Top Floating Button */}
              {showBackToTop && (
                <button
                  type="button"
                  onClick={() => {
                    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  aria-label="Scroll back to top"
                  className="absolute bottom-3 right-5 z-20 h-8 px-3 rounded-full border border-[#60A5FA]/70 bg-[#08205A]/95 hover:bg-[#2563EB] text-xs font-mono font-bold text-white shadow-[0_6px_18px_rgba(0,0,0,0.65)] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <ArrowUp className="w-3.5 h-3.5 text-amber-300" />
                  <span>Top</span>
                </button>
              )}
            </div>

            {/* COMPACT BOTTOM TRADE CONFIRMATION BAR */}
            <div className="sb-picker-footer shrink-0 rounded-2xl border border-[#3B82F6]/60 bg-[#051640] px-4 py-2 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
              {/* Left Legend Info + Live Trade Impact */}
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {chosenLegend ? (
                  <>
                    <div
                      className="flex items-center gap-1.5 shrink-0"
                      aria-label="Selected trade preview"
                    >
                      {selectedOutEntry && (
                        <div className="w-11 sm:w-14">
                          <PlayerTradingCard card={selectedOutEntry.card} disableInspect />
                        </div>
                      )}
                      {selectedOutEntry && (
                        <ArrowLeftRight className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      )}
                      <div className="w-11 sm:w-14">
                        <PlayerTradingCard
                          card={chosenLegend}
                          disableInspect
                          isTeammate={isSpecialPlayerTeammate(chosenLegend, specialCard)}
                        />
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-[#0A2563] border border-[#3B82F6]/60 font-mono text-xs font-extrabold text-sky-200 shrink-0">
                      {formatPosLabel(chosenLegend.position)}
                    </span>
                    <div className="min-w-0">
                      <div className="font-display text-sm sm:text-base font-extrabold text-white flex items-center gap-2 truncate">
                        {impact && selectedOutEntry ? (
                          <>
                            <span className="truncate">
                              {selectedOutEntry.card.name} →{' '}
                              <span className="text-amber-300">{chosenLegend.name}</span>
                            </span>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md border font-mono text-[11px] sm:text-xs font-extrabold tabular-nums shrink-0 ${
                                impact.pointDelta >= 0
                                  ? 'border-amber-300/70 bg-gradient-to-r from-amber-400/25 to-yellow-500/20 text-amber-200 shadow-[0_0_12px_rgba(250,204,21,0.2)]'
                                  : 'border-rose-400/60 bg-rose-500/15 text-rose-200'
                              }`}
                            >
                              {impact.pointDelta >= 0 ? `+${impact.pointDelta}` : impact.pointDelta} PTS Return
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="truncate text-amber-300">{chosenLegend.name}</span>
                            {isSpecialPlayerTeammate(chosenLegend, specialCard) && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/25 border border-sky-300/60 font-mono text-[10px] font-bold text-sky-200 shrink-0">
                                <Sparkles className="w-3 h-3" />
                                HOT TEAMMATE
                              </span>
                            )}
                          </>
                        )}
                      </div>
                      <div className="font-mono text-[11px] sm:text-xs text-sky-200/90 truncate">
                        {chosenLegend.club} · {chosenLegend.nationality}
                        {impact?.willTrigger100KO && (
                          <span className="font-bold text-amber-300">
                            {' '}
                            · Triggers {koThreshold}-Pt Knockout!
                          </span>
                        )}
                        {impact && !impact.willTrigger100KO && impact.willCompleteAllObjectives && (
                          <span className="font-bold text-sky-300"> · Unlocks Final Whistle!</span>
                        )}
                        {impact && impact.objectivesBroken.length > 0 && (
                          <span className="font-semibold text-rose-300">
                            {' '}
                            · Breaks {impact.objectivesBroken.join(', ')}
                          </span>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#0A2563] border border-[#3B82F6]/60 flex items-center justify-center text-amber-300 shrink-0">
                      <ArrowLeftRight className="w-4 h-4" />
                    </div>
                    <span className="sb-picker-footer-hint font-mono text-xs sm:text-sm text-sky-200/90">
                      Click any Legend above, then confirm which eligible squad player to trade.
                    </span>
                  </div>
                )}
              </div>

              {/* Right Controls: Outgoing Player Select + Confirm / Close */}
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 ml-auto">
                <div className="relative min-w-[min(180px,100%)] sm:min-w-[230px] lg:min-w-[290px] flex-1 sm:flex-none">
                  <User className="w-4 h-4 text-sky-300/80 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    aria-label="Select Player to Trade"
                    value={selectedOutEntry?.slotKey ?? ''}
                    onChange={(e) => handleSelectOutgoingDropdown(e.target.value)}
                    className="w-full h-10 pl-9 pr-9 rounded-xl border border-[#2563EB]/65 bg-[#041133] text-xs sm:text-sm font-semibold text-white appearance-none focus:outline-none focus:border-[#60A5FA] cursor-pointer"
                  >
                    <option value="" className="bg-[#041133] text-slate-300">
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
                          className="bg-[#041133] text-white"
                        >
                          {entry.card.name} · {entry.card.club} ({formatPosLabel(entry.card.position)} ·{' '}
                          {pts}P)
                        </option>
                      );
                    })}
                  </select>
                  <ChevronDown className="w-4 h-4 text-sky-300/80 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                  className="h-10 px-5 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 text-slate-950 font-display text-xs sm:text-sm font-black uppercase tracking-wider hover:brightness-105 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_6px_20px_rgba(250,204,21,0.32)] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                  <span>Confirm Player</span>
                </button>

                <button
                  type="button"
                  onClick={onCancel}
                  className="h-10 px-4 rounded-xl border border-[#3B82F6]/60 bg-[#0A225A] text-xs sm:text-sm font-bold text-white hover:bg-[#12337E] cursor-pointer shrink-0"
                >
                  Close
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
