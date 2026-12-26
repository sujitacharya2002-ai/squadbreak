import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  Crown,
  Flame,
  Lock,
  RotateCcw,
  Search,
  SlidersHorizontal,
  User,
  X,
} from 'lucide-react';
import type { FormationSpec, LeagueName, PlayerCard, Position } from '../data/gddData';
import type { GameModeDefinition } from '../data/gameModesRegistry';
import { POWER_CARD_BY_ID, type PowerCardId } from '../data/powerCardsRegistry';
import {
  getAllEligibleLegendsForPool,
  shouldRestrictLegendsToSelectedLeagueForPower,
  type MatchPowerState,
  type MatchUnavailablePool,
  type PowerCardEvaluation,
} from '../engine/powerCardEngine';
import {
  getSinglePlayerCardBasePoints,
  isLegendCard,
  isSpecialPlayerTeammate,
} from '../data/playerMetadata';
import { normalizeSearchText } from '../utils/auctionMarketIndex';
import {
  emptyLegendCatalog,
  getIndexedEligibleLegendCatalog,
} from '../utils/legendTradeIndex';
import { PlayerTradingCard } from './PlayerTradingCard';
import { Button, Modal } from './ui';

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
type TradePoolTab = 'LEGENDS' | 'HOT_TEAMMATES';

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

const formatPosLabel = (pos: Position) => (pos === 'ATK' ? 'ATT' : pos);

export const SpecPowerActivationModal: React.FC<SpecPowerActivationModalProps> = ({
  powerId,
  evaluation,
  mode,
  league,
  specialCard,
  powerState: _powerState,
  pitchCards,
  unavailablePool,
  onConfirmBonus: _onConfirmBonus,
  onConfirmTrade,
  onCancel,
}) => {
  const def = POWER_CARD_BY_ID[powerId];
  const isTrade = def.category === 'TRADE';
  // Auction Mode power card trades are strictly Legends-only (no Hot Player teammates)
  const allowHotTeammateTrade = mode.id !== 'mode-auction';
  const tradeSpecialCard = allowHotTeammateTrade ? specialCard : null;
  const restrictToSelectedLeague = shouldRestrictLegendsToSelectedLeagueForPower(
    mode,
    league,
    powerId
  );
  const tradeTargetLabel = tradeSpecialCard ? 'Legend or Hot Player teammate' : 'Legend';
  const tradeRuleSummary =
    powerId === 'LEGEND_TRADE'
      ? `Rule: ${def.title} needs ${def.activationCondition.toLowerCase()} · trade 1 for an available ${tradeTargetLabel} · once per club per match · the other 2 stay`
      : powerId === 'COUNTRYMEN'
      ? `Rule: ${def.title} needs ${def.activationCondition.toLowerCase()} · trade 1 for an available ${tradeTargetLabel} · once per nation per match · the other 2 stay`
      : `Rule: ${def.title} needs ${def.activationCondition.toLowerCase()} · ${def.effectDescription}`;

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
            specialCard: tradeSpecialCard,
          })
        : emptyLegendCatalog(),
    [isTrade, league, restrictToSelectedLeague, pitchCards, unavailablePool, tradeSpecialCard]
  );

  const allTradableLegends = useMemo(() => {
    if (!isTrade || eligiblePositionsSet.size === 0) return emptyLegendCatalog();
    return legendCatalog.filter((entry) => eligiblePositionsSet.has(entry.position));
  }, [isTrade, legendCatalog, eligiblePositionsSet]);

  const legendEntries = useMemo(
    () => allTradableLegends.filter(({ leg }) => isLegendCard(leg)),
    [allTradableLegends]
  );

  const hotTeammateEntries = useMemo(
    () =>
      tradeSpecialCard
        ? allTradableLegends.filter(({ leg }) => isSpecialPlayerTeammate(leg, tradeSpecialCard))
        : emptyLegendCatalog(),
    [allTradableLegends, tradeSpecialCard]
  );

  const [tradePoolTab, setTradePoolTab] = useState<TradePoolTab>(() =>
    legendEntries.length === 0 && tradeSpecialCard && hotTeammateEntries.length > 0
      ? 'HOT_TEAMMATES'
      : 'LEGENDS'
  );
  const [posFilter, setPosFilter] = useState<PositionFilter>('ALL');
  const [clubFilter, setClubFilter] = useState<string>('ALL');
  const [nationFilter, setNationFilter] = useState<string>('ALL');
  const [filtersOpen, setFiltersOpen] = useState<boolean>(false);
  const [legendSearch, setLegendSearch] = useState<string>('');
  const [sortOrder, setSortOrder] = useState<LegendSortOrder>('RATING_DESC');
  const [selectedLegendId, setSelectedLegendId] = useState<string>('');
  const [selectedSlotKey, setSelectedSlotKey] = useState<string>('');

  // Keep active tab valid if Hot Player is locked/disallowed or one pool becomes empty
  useEffect(() => {
    if (!tradeSpecialCard && tradePoolTab === 'HOT_TEAMMATES') {
      setTradePoolTab('LEGENDS');
    } else if (
      tradePoolTab === 'LEGENDS' &&
      legendEntries.length === 0 &&
      tradeSpecialCard &&
      hotTeammateEntries.length > 0
    ) {
      setTradePoolTab('HOT_TEAMMATES');
    }
  }, [tradeSpecialCard, tradePoolTab, legendEntries.length, hotTeammateEntries.length]);

  const activeTabEntries = useMemo(
    () =>
      tradePoolTab === 'HOT_TEAMMATES' && tradeSpecialCard ? hotTeammateEntries : legendEntries,
    [tradePoolTab, tradeSpecialCard, hotTeammateEntries, legendEntries]
  );

  const positionCounts = useMemo(() => {
    const counts: Record<PositionFilter, number> = {
      ALL: activeTabEntries.length,
      GK: 0,
      DEF: 0,
      MID: 0,
      ATK: 0,
    };
    for (const { leg } of activeTabEntries) {
      counts[leg.position] += 1;
    }
    return counts;
  }, [activeTabEntries]);

  const availableClubs = useMemo(() => {
    const set = new Set<string>();
    for (const { leg } of activeTabEntries) set.add(leg.club);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeTabEntries]);

  const availableNations = useMemo(() => {
    const set = new Set<string>();
    for (const { leg } of activeTabEntries) set.add(leg.nationality);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeTabEntries]);

  const handleSwitchTradeTab = (nextTab: TradePoolTab) => {
    if (nextTab === 'HOT_TEAMMATES' && !tradeSpecialCard) return;
    if (nextTab === tradePoolTab) return;
    setTradePoolTab(nextTab);
    setClubFilter('ALL');
    setNationFilter('ALL');
    const nextEntries = nextTab === 'HOT_TEAMMATES' ? hotTeammateEntries : legendEntries;
    if (posFilter !== 'ALL' && !nextEntries.some(({ leg }) => leg.position === posFilter)) {
      setPosFilter('ALL');
    }
  };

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

    return activeTabEntries
      .filter(({ leg, searchBlob }) => {
        if (posFilter !== 'ALL' && leg.position !== posFilter) return false;
        if (clubFilter !== 'ALL' && leg.club !== clubFilter) return false;
        if (nationFilter !== 'ALL' && leg.nationality !== nationFilter) return false;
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
    activeTabEntries,
    posFilter,
    clubFilter,
    nationFilter,
    specialCard,
    legendSearch,
    sortOrder,
  ]);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [tradePoolTab, posFilter, clubFilter, nationFilter, legendSearch, sortOrder]);

  const hasActiveFilters =
    posFilter !== 'ALL' ||
    clubFilter !== 'ALL' ||
    nationFilter !== 'ALL' ||
    legendSearch.trim().length > 0;

  const handleResetFilters = () => {
    setPosFilter('ALL');
    setClubFilter('ALL');
    setNationFilter('ALL');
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

  // Bonus power cards activate automatically when squad conditions are met — never open an activation modal for them.
  if (!isTrade) {
    return null;
  }

  return (
    <Modal
      open
      onClose={onCancel}
      ariaLabel={`Activate ${def.title}`}
      size="xl"
      zLayer="overlay"
      closeOnEscape={false}
      hideHeader
      panelClassName="border-2 sb-picker-modal border-[#EAB308]/85 bg-gradient-to-b from-[#0A2563]/97 via-[#071844]/98 to-[#041033]/99 shadow-[0_28px_90px_rgba(0,0,0,0.92)]"
      bodyClassName="flex flex-col overflow-hidden"
    >
        {/* Top Header */}
        <header className="sb-picker-header shrink-0 px-4 sm:px-5 py-2.5 border-b border-amber-300/60 bg-gradient-to-r from-[#8A5A06] via-[#C9970F] to-[#8A5A06] flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-[#FDE047] bg-[#3A2A06] flex items-center justify-center text-[#FDE047] shrink-0 shadow">
              <Crown className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <h2 className="font-display text-sm sm:text-xl lg:text-2xl font-black tracking-tight text-white leading-tight truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)]">
              Trade · {def.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#FDE047] bg-[#3A2A06] shadow-sm whitespace-nowrap shrink-0">
              <span className="font-mono text-[11px] font-extrabold text-[#FEF08A] tabular-nums">
                Available: {allTradableLegends.length} Left
              </span>
            </div>

            <button
              type="button"
              onClick={onCancel}
              aria-label="Close modal"
              className="w-8 h-8 rounded-xl border border-[#3B82F6] bg-[#0A2563] text-white hover:bg-[#E11D38] hover:border-[#FB7185] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Body */}
        {!isModalActivatable || allEligibleOutgoingEntries.length === 0 ? (
          /* INELIGIBLE TRADE STATE */
          (() => {
            const totalLegendsRemaining = getAllEligibleLegendsForPool(
              league,
              pitchCards,
              specialCard ? [specialCard] : [],
              { restrictToSelectedLeague, unavailablePool, specialCard: tradeSpecialCard }
            ).length;
            const allLegendsExhausted = totalLegendsRemaining === 0;
            const scopeLabel = restrictToSelectedLeague ? league : 'Match';
            return (
              <div className="relative z-10 flex-1 flex flex-col items-center justify-center p-8 gap-5">
                <div className="max-w-lg w-full rounded-2xl border border-rose-400/40 bg-rose-950/25 p-6 text-center space-y-2">
                  <div className="text-xl font-display font-bold text-rose-200">
                    {allLegendsExhausted
                      ? `All ${scopeLabel} ${tradeSpecialCard ? 'Trade Cards' : 'Legends'} Finished`
                      : `${def.title} Unavailable`}
                  </div>
                  <p className="text-sm text-rose-100/85">
                    {allLegendsExhausted
                      ? `All ${scopeLabel} ${tradeSpecialCard ? 'Legend and Hot Teammate' : 'Legend'} cards for exchange have been claimed in this match.`
                      : evaluation.disabledReason ?? `No eligible ${def.title} available right now.`}
                  </p>
                </div>
                <Button variant="secondary" size="md" onClick={onCancel}>
                  Close
                </Button>
              </div>
            );
          })()
        ) : (
          /* PICK-A-PLAYER STYLE LEGEND TRADE GALLERY + COMPACT BOTTOM TRADE DOCK */
          <div className="sb-picker-body flex-1 min-h-0 flex flex-col overflow-hidden p-2.5 sm:p-3 gap-2">
            {/* TRADE RULE SUMMARY BANNER */}
            <div className="sb-picker-footer-hint shrink-0 rounded-xl border border-[#EAB308]/70 bg-[#3A2A06]/55 px-3.5 py-2 flex items-center gap-2 text-xs font-semibold text-[#FEF08A]">
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#FDE047] shrink-0" />
              <span className="truncate">{tradeRuleSummary}</span>
            </div>

            {/* FILTER BAR ROW 1: LEGENDS / HOT TEAMMATES SWITCH + SEARCH + RESET */}
            <div className="sb-picker-tools shrink-0 flex flex-wrap lg:flex-nowrap items-center gap-1.5 sm:gap-2">
              {/* Segmented Switch: Legends vs Hot Teammates (Mystery / non-Auction modes only) */}
              {allowHotTeammateTrade && (
                <div
                  role="tablist"
                  aria-label="Switch between Legends and Hot Teammates"
                  className="inline-flex items-center gap-0.5 p-0.5 rounded-xl border border-[#2563EB]/65 bg-[#041133] shrink-0"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tradePoolTab === 'LEGENDS'}
                    onClick={() => handleSwitchTradeTab('LEGENDS')}
                    className={`h-7 sm:h-8 px-2.5 sm:px-3 rounded-lg font-mono text-xs font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                      tradePoolTab === 'LEGENDS'
                        ? 'bg-gradient-to-r from-[#D97706] via-[#EAB308] to-[#CA8A04] text-[#2A1702] shadow-[0_0_12px_rgba(250,204,21,0.35)]'
                        : 'text-amber-200/85 hover:text-white hover:bg-[#0A225A]/75'
                    }`}
                  >
                    <Crown className="w-3.5 h-3.5 shrink-0" />
                    <span>Legends</span>
                    <span className="tabular-nums opacity-90">({legendEntries.length})</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tradePoolTab === 'HOT_TEAMMATES'}
                    disabled={!tradeSpecialCard}
                    title={
                      tradeSpecialCard
                        ? `Switch to available teammates of ${tradeSpecialCard.name} (${tradeSpecialCard.club})`
                        : 'Reveal your Hot Player (5+ Gold+) to unlock Hot Teammates'
                    }
                    onClick={() => handleSwitchTradeTab('HOT_TEAMMATES')}
                    className={`h-7 sm:h-8 px-2.5 sm:px-3 rounded-lg font-mono text-xs font-extrabold inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                      !tradeSpecialCard
                        ? 'text-slate-400/70 opacity-60 cursor-not-allowed'
                        : tradePoolTab === 'HOT_TEAMMATES'
                        ? 'bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#2563EB] text-white shadow-[0_0_12px_rgba(56,189,248,0.4)] cursor-pointer'
                        : 'text-sky-200 hover:text-white hover:bg-[#0A225A]/75 cursor-pointer'
                    }`}
                  >
                    {tradeSpecialCard ? (
                      <Flame className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                    ) : (
                      <Lock className="w-3 h-3 shrink-0" />
                    )}
                    <span>Hot Teammates</span>
                    {tradeSpecialCard && (
                      <span className="tabular-nums opacity-90">({hotTeammateEntries.length})</span>
                    )}
                  </button>
                </div>
              )}

              <div className="relative flex-1 min-w-[min(200px,100%)]">
                <Search className="w-4 h-4 text-sky-300/85 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={legendSearch}
                  onChange={(e) => setLegendSearch(e.target.value)}
                  placeholder={
                    tradePoolTab === 'HOT_TEAMMATES' && tradeSpecialCard
                      ? `Search ${tradeSpecialCard.club} / ${tradeSpecialCard.nationality} Hot Teammates...`
                      : "Search Legend, club, nation, or position (e.g. 'arsenal mid')..."
                  }
                  aria-label={
                    allowHotTeammateTrade
                      ? 'Search Legend, Hot Teammate, club, nationality, or position'
                      : 'Search Legend, club, nationality, or position'
                  }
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

              {/* Filter row toggle (short screens only, so the card list keeps its height) */}
              <button
                type="button"
                onClick={() => setFiltersOpen((prev) => !prev)}
                aria-expanded={filtersOpen}
                className={`sb-picker-filter-toggle h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl border font-mono text-xs font-bold items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filtersOpen
                    ? 'border-sky-300 bg-sky-500/25 text-sky-100'
                    : 'border-[#2563EB]/45 bg-[#061844] text-sky-200 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Filters</span>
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
            <div
              data-open={filtersOpen}
              className="sb-picker-filters shrink-0 flex flex-wrap xl:flex-nowrap items-center gap-2"
            >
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

            {/* SCROLLABLE LEGEND CARDS GRID */}
            <div className="sb-picker-list relative flex-1 min-h-0 flex flex-col rounded-2xl border border-[#2563EB]/45 bg-[#020B24]/88 overflow-hidden">
              <div
                ref={scrollContainerRef}
                className="flex-1 min-h-0 overflow-y-auto overscroll-contain sb-market-scroll p-2.5 sm:p-3"
              >
                {filteredLegends.length === 0 ? (
                  <div className="h-full min-h-[200px] flex flex-col items-center justify-center gap-3 text-center px-4">
                    {tradePoolTab === 'HOT_TEAMMATES' ? (
                      <Flame className="w-10 h-10 text-sky-300/70" />
                    ) : (
                      <Crown className="w-10 h-10 text-amber-300/60" />
                    )}
                    <p className="text-base text-sky-100/85 max-w-xl">
                      {tradePoolTab === 'HOT_TEAMMATES'
                        ? `No available Hot Player teammates match your current search or eligible positions.`
                        : `No available ${restrictToSelectedLeague ? league : 'Match'} Legends match your current search or filters.`}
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
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(114px,1fr))] gap-1.5 sm:gap-2 justify-items-center">
                    {filteredLegends.map((leg) => {
                      const isSel = selectedLegendId === leg.athleteId;
                      const isLeg = isLegendCard(leg);
                      const isSpecialTm = isSpecialPlayerTeammate(leg, specialCard);
                      const legPts = getSinglePlayerCardBasePoints(leg, specialCard?.athleteId);
                      return (
                        <button
                          key={leg.variantId || leg.athleteId}
                          type="button"
                          onClick={() => handleSelectLegend(leg)}
                          title={`${leg.name} · ${leg.club} (${formatPosLabel(leg.position)} · ${legPts}P${isLeg ? ' · Legend' : ' · Hot Teammate'})`}
                          className={`relative w-[114px] flex flex-col items-center gap-1 rounded-xl p-1.5 border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                            isSel
                              ? 'border-amber-300 bg-[#0D2E78] ring-2 ring-amber-300/90 shadow-[0_0_18px_rgba(250,204,21,0.35)]'
                              : isLeg
                              ? 'border-[#2563EB]/40 bg-[#061844]/75 hover:border-amber-300 hover:bg-[#0A2464]'
                              : 'border-sky-400/50 bg-[#071D4E]/80 hover:border-sky-300 hover:bg-[#0B2A6E]'
                          }`}
                        >
                          {isSel && (
                            <div className="absolute -top-1.5 -right-1.5 z-20 w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shadow-[0_0_12px_rgba(251,191,36,0.75)]">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </div>
                          )}

                          <div className="w-[100px] h-[150px] shrink-0 [&>div]:w-[100px] [&>div]:h-[150px] [&>div]:aspect-auto">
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
                            className={`w-full rounded-md border px-1 py-0.5 flex items-center justify-center gap-1 ${
                              isSel
                                ? 'border-amber-300 bg-amber-400/20'
                                : isLeg
                                ? 'border-amber-400/55 bg-[#030C24]'
                                : 'border-sky-400/60 bg-[#03122E]'
                            }`}
                          >
                            <span
                              className={`font-display text-xs font-extrabold tabular-nums leading-tight ${
                                isLeg ? 'text-amber-300' : 'text-sky-300'
                              }`}
                            >
                              {legPts}P
                            </span>
                            <span
                              className={`font-mono text-[9px] font-bold leading-tight ${
                                isLeg ? 'text-amber-200/85' : 'text-sky-200/90'
                              }`}
                            >
                              {isLeg ? 'LEGEND' : 'HOT TM'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* COMPACT BOTTOM TRADE CONFIRMATION BAR */}
            <div className="sb-picker-footer shrink-0 rounded-2xl border border-[#EAB308]/60 bg-[#041033] px-4 py-2 flex flex-wrap lg:flex-nowrap items-center justify-between gap-3">
              {/* Left Trade Preview: Mini Cards + Single-Line Player Swap Readout */}
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {chosenLegend ? (
                  <>
                    <div
                      className="flex items-center gap-1.5 shrink-0"
                      aria-label="Selected trade preview"
                    >
                      {selectedOutEntry && (
                        <div className="w-11 sm:w-12">
                          <PlayerTradingCard card={selectedOutEntry.card} disableInspect />
                        </div>
                      )}
                      {selectedOutEntry && (
                        <ArrowLeftRight className="w-4 h-4 text-[#FDE047] shrink-0" />
                      )}
                      <div className="w-11 sm:w-12">
                        <PlayerTradingCard
                          card={chosenLegend}
                          disableInspect
                          isTeammate={isSpecialPlayerTeammate(chosenLegend, specialCard)}
                        />
                      </div>
                    </div>

                    <div className="font-display text-sm sm:text-lg font-extrabold tracking-tight uppercase flex items-center gap-1.5 min-w-0 truncate">
                      {selectedOutEntry ? (
                        <>
                          <span className="truncate text-white">
                            {selectedOutEntry.card.name} →
                          </span>
                          <span className="truncate text-[#FDE047]">
                            {chosenLegend.name}
                          </span>
                        </>
                      ) : (
                        <span className="truncate text-[#FDE047]">{chosenLegend.name}</span>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#0A2563] border border-[#3B82F6]/60 flex items-center justify-center text-amber-300 shrink-0">
                      <ArrowLeftRight className="w-4 h-4" />
                    </div>
                    <span className="sb-picker-footer-hint font-mono text-xs sm:text-sm text-sky-200/90">
                      Click any {specialCard ? 'Legend or Hot Teammate' : 'Legend'} above, then confirm which eligible squad player to trade.
                    </span>
                  </div>
                )}
              </div>

              {/* Right Controls: Outgoing Player Select + Confirm Trade */}
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0 ml-auto">
                <div className="relative min-w-[min(180px,100%)] sm:min-w-[240px] lg:min-w-[300px] flex-1 sm:flex-none">
                  <User className="w-4 h-4 text-[#93C5FD] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    aria-label="Select Player to Trade"
                    value={selectedOutEntry?.slotKey ?? ''}
                    onChange={(e) => handleSelectOutgoingDropdown(e.target.value)}
                    className="w-full h-10 pl-9 pr-9 rounded-xl border border-[#3B82F6]/60 bg-[#051438] text-xs sm:text-sm font-bold text-white appearance-none focus:outline-none focus:border-[#60A5FA] cursor-pointer"
                  >
                    <option value="" className="bg-[#051438] text-slate-300">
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
                          className="bg-[#051438] text-white"
                        >
                          {entry.card.name} · {entry.card.club} ({formatPosLabel(entry.card.position)} ·{' '}
                          {pts}P)
                        </option>
                      );
                    })}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#93C5FD] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <Button
                  variant="gold"
                  size="md"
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
                  leftIcon={<ArrowLeftRight className="w-4 h-4" />}
                  className="uppercase tracking-wider"
                >
                  Confirm Trade
                </Button>
              </div>
            </div>
          </div>
        )}
    </Modal>
  );
};
