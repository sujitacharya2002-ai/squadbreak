import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  Crown,
  RotateCcw,
  Search,
  SlidersHorizontal,
  User,
  X,
} from 'lucide-react';
import type { FormationSpec, LeagueName, PlayerCard, Position } from '../data/gddData';
import type { GameModeDefinition } from '../data/gameModesRegistry';
import { POWER_CARD_BY_ID, type PowerCardId } from '../data/powerCardsRegistry';
import { fitsOverseasLimit } from '../data/cricketMatch';
import { legendFitsTradeGroup } from '../engine/cricketPowerCards';
import {
  getAllEligibleLegendsForPool,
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
import { isCricketPowerCardId } from '../data/cricketConfig';
import { describeCricketNeed } from '../engine/cricketPowerCards';
import { POWER_NEEDS } from './RulebookPage';
import { SpecPowerTradingCard } from './PowerTradingCard';
import { useIsCricket, usePositionLabel, useTeamWord } from './MatchSport';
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

/** What a cricket card needs, or what it is doing, for a manager who tapped one they cannot use now. */
function describeCricketPower(powerId: PowerCardId, ev: PowerCardEvaluation, league: LeagueName): string {
  const def = POWER_CARD_BY_ID[powerId];
  const need = isCricketPowerCardId(powerId) ? describeCricketNeed(powerId, league) : def.activationCondition;
  const reward = `+${def.baseBonusPoints} points`;
  if (ev.status === 'USED') return 'Used. This card works once per match.';
  if (ev.status === 'ACTIVE') return `On. You keep ${reward} while your squad has ${need}.`;
  if (ev.status === 'NO_ELIGIBLE_TRADE') {
    return league === 'IPL'
      ? 'You have the players, but no Legend fits. An overseas Legend also needs one of your 4 overseas places.'
      : 'You have the players, but no Legend is free in their positions.';
  }
  if (ev.conditionMet) return 'Ready. Use it on your turn.';
  const aim = def.category === 'TRADE' ? `Get ${need}. ${def.effectDescription}` : `Get ${need} and ${reward} are added for you.`;
  const again = def.oncePerCountry ? ' Works once for each country.' : '';
  return `${aim}${again} You have ${ev.progress?.current ?? 0}.`;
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
  const cricket = useIsCricket();
  const positionLabel = usePositionLabel();
  const teamWord = useTeamWord();
  const teamTitle = teamWord[0].toUpperCase() + teamWord.slice(1);
  const teamPlural = teamWord === 'country' ? 'Countries' : `${teamTitle}s`;
  const def = POWER_CARD_BY_ID[powerId];
  const isTrade = def.category === 'TRADE';
  const restrictToSelectedLeague = shouldRestrictLegendsToSelectedLeagueForPower(
    mode,
    league,
    powerId
  );
  const tradeNeed = POWER_NEEDS[powerId];
  const tradeRuleSummary = [
    isCricketPowerCardId(powerId) && `Give one of your ${describeCricketNeed(powerId, league)}. ${def.effectDescription.replace('Trade one of these players for', 'Take')}`,
    !cricket && `Give one of your ${tradeNeed?.count} players ${tradeNeed?.who.startsWith('same') ? 'from the ' : ''}${tradeNeed?.who} and take a Legend.`,
    tradeNeed?.limit && `${tradeNeed.limit}.`,
  ]
    .filter(Boolean)
    .join(' ');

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

  /** Same position, the same country or team where the card asks for that, and room for an overseas player. */
  const canTrade = useCallback(
    (entry: FlattenedEligibleEntry, legend: PlayerCard) =>
      entry.card.position === legend.position &&
      legendFitsTradeGroup(powerId, entry.groupKey, legend) &&
      fitsOverseasLimit(pitchCards, entry.card, legend),
    [powerId, pitchCards]
  );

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
            specialCard,
          })
        : emptyLegendCatalog(),
    [isTrade, league, restrictToSelectedLeague, pitchCards, unavailablePool, specialCard]
  );

  const allTradableLegends = useMemo(() => {
    if (!isTrade || eligiblePositionsSet.size === 0) return emptyLegendCatalog();
    return legendCatalog.filter(
      ({ position, leg }) =>
        eligiblePositionsSet.has(position) &&
        allEligibleOutgoingEntries.some((e) => canTrade(e, leg))
    );
  }, [isTrade, legendCatalog, eligiblePositionsSet, allEligibleOutgoingEntries, canTrade]);

  const [posFilter, setPosFilter] = useState<PositionFilter>('ALL');
  const [clubFilter, setClubFilter] = useState<string>('ALL');
  const [nationFilter, setNationFilter] = useState<string>('ALL');
  const [filtersOpen, setFiltersOpen] = useState<boolean>(false);
  const [legendSearch, setLegendSearch] = useState<string>('');
  const [sortOrder, setSortOrder] = useState<LegendSortOrder>('RATING_DESC');
  const [selectedLegendId, setSelectedLegendId] = useState<string>('');
  const [selectedSlotKey, setSelectedSlotKey] = useState<string>('');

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
        return b.fifaRating - a.fifaRating || a.name.localeCompare(b.name);
      });
  }, [
    allTradableLegends,
    posFilter,
    clubFilter,
    nationFilter,
    legendSearch,
    sortOrder,
  ]);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [posFilter, clubFilter, nationFilter, legendSearch, sortOrder]);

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
    return allEligibleOutgoingEntries.filter((e) => canTrade(e, chosenLegend));
  }, [allEligibleOutgoingEntries, chosenLegend, canTrade]);

  const selectedOutEntry = useMemo(
    () => compatibleOutgoingEntries.find((e) => e.slotKey === selectedSlotKey) ?? null,
    [compatibleOutgoingEntries, selectedSlotKey]
  );

  const handleSelectLegend = (leg: PlayerCard) => {
    setSelectedLegendId(leg.athleteId);
    const matchingEntries = allEligibleOutgoingEntries.filter((e) => canTrade(e, leg));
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
    if (chosenLegend && !canTrade(entry, chosenLegend)) {
      setSelectedLegendId('');
      setPosFilter(entry.card.position);
    }
  };

  // Bonus cards come on by themselves. Cricket's open to show what they need; soccer's do not open.
  if (!isTrade && !cricket) {
    return null;
  }

  if (!isTrade || !isModalActivatable || allEligibleOutgoingEntries.length === 0) {
    const poolIsEmpty =
      getAllEligibleLegendsForPool(league, pitchCards, specialCard ? [specialCard] : [], {
        restrictToSelectedLeague,
        unavailablePool,
        specialCard,
      }).length === 0;
    return (
      <Modal
        ariaLabel={def.title}
        title={def.title}
        size="sm"
        zLayer="overlay"
        closeOnEscape={false}
        onClose={onCancel}
        bodyClassName="sb-power-pop"
      >
        <div>
          <SpecPowerTradingCard
            powerId={powerId}
            runtimeStatus={cricket ? evaluation.status : 'READY'}
            matchPlayerAspect
          />
        </div>
        <p>
          {cricket
            ? describeCricketPower(powerId, evaluation, league)
            : poolIsEmpty
            ? 'Every card you could trade for is already taken.'
            : `You need ${tradeNeed?.count} players ${tradeNeed?.who.startsWith('same') ? 'from the ' : ''}${tradeNeed?.who}.`}
        </p>
        <Button variant="gold" size="md" onClick={onCancel} className="min-w-40">
          Back to match
        </Button>
      </Modal>
    );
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
      panelClassName="sb-picker-modal border-2 border-[#3B82F6]/85 bg-gradient-to-b from-[#0A2563]/97 via-[#071844]/98 to-[#041033]/99 shadow-[0_28px_90px_rgba(0,0,0,0.92)]"
      bodyClassName="flex flex-col overflow-hidden"
    >
        {/* Top Header */}
        <header className="sb-picker-header shrink-0 px-4 sm:px-5 py-2.5 border-b border-[#3B82F6]/50 bg-[#051438] flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-[#FDE047] bg-[#3A2A06] flex items-center justify-center text-[#FDE047] shrink-0 shadow">
              <Crown className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <h2 className="font-display sb-modal-title font-extrabold uppercase tracking-tight text-white leading-tight truncate">
              Trade with {def.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5 h-8 lg:h-10 px-3 rounded-xl border border-[#FDE047] bg-[#3A2A06] shadow-sm whitespace-nowrap shrink-0">
              <span className="font-mono text-xs font-extrabold text-[#FEF08A] tabular-nums">
                {allTradableLegends.length} cards left
              </span>
            </div>

            <button
              type="button"
              onClick={onCancel}
              aria-label="Close modal"
              className="w-8 h-8 lg:w-10 lg:h-10 rounded-xl border border-[#3B82F6] bg-[#0A2563] text-white hover:bg-[#E11D38] hover:border-[#FB7185] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Body */}
          <div className="sb-picker-body flex-1 min-h-0 flex flex-col overflow-hidden p-2.5 sm:p-3 gap-2">
            {/* TRADE RULE SUMMARY BANNER */}
            <div className="sb-picker-footer-hint shrink-0 rounded-xl border border-[#EAB308]/70 bg-[#3A2A06]/55 px-3.5 py-2 flex items-center gap-2 text-xs font-semibold text-[#FEF08A]">
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#FDE047] shrink-0" />
              <span className="truncate">{tradeRuleSummary}</span>
            </div>

            {/* FILTER BAR ROW 1: SEARCH + FILTERS + RESET */}
            <div className="sb-picker-tools shrink-0 flex flex-wrap lg:flex-nowrap items-center gap-1.5 sm:gap-2">
              <div className="relative flex-1 min-w-[min(200px,100%)]">
                <Search className="w-4 h-4 text-sky-300/85 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={legendSearch}
                  onChange={(e) => setLegendSearch(e.target.value)}
                  placeholder="Search players"
                  aria-label={`Search Legend, ${teamWord}, nationality, or position`}
                  className="w-full h-8 lg:h-10 pl-9 pr-12 rounded-xl border border-[#2563EB]/65 bg-[#041133] text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#60A5FA] focus:ring-2 focus:ring-[#3B82F6]/35"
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
                  <kbd className="hidden md:inline-flex items-center justify-center px-1.5 h-5 rounded border border-[#3B82F6]/40 bg-[#071A4B] font-mono text-xs font-bold text-sky-300/75 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                    /
                  </kbd>
                )}
              </div>

              {/* Filter row toggle (short screens only, so the card list keeps its height) */}
              <button
                type="button"
                onClick={() => setFiltersOpen((prev) => !prev)}
                aria-expanded={filtersOpen}
                className={`sb-picker-filter-toggle h-8 lg:h-10 px-2.5 sm:px-3 rounded-xl border font-mono text-xs font-bold items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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
                className={`h-8 lg:h-10 px-2.5 sm:px-3 rounded-xl border font-mono text-xs lg:text-sm font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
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
                      className={`h-7 lg:h-9 px-2 lg:px-3 rounded-lg font-display text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap ${
                        isEmpty
                          ? 'text-slate-500 opacity-45 cursor-not-allowed'
                          : active
                          ? 'bg-[#2563EB] text-white shadow-[0_0_10px_rgba(37,99,235,0.45)] cursor-pointer'
                          : 'text-sky-200 hover:text-white hover:bg-[#0A225A]/70 cursor-pointer'
                      }`}
                    >
                      {btn.key === 'ALL' ? btn.label : positionLabel(btn.key)} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Fluid Select Grid: Fills remaining row width cleanly */}
              <div className="sb-picker-selects w-full xl:w-auto xl:flex-1 min-w-0 grid grid-cols-3 gap-1.5">
                <select
                  aria-label={`Filter by ${teamTitle}`}
                  value={clubFilter}
                  onChange={(e) => setClubFilter(e.target.value)}
                  className="w-full min-w-0 h-8 lg:h-10 px-2 lg:px-3 lg:text-sm rounded-xl border border-[#2563EB]/55 bg-[#041133] text-xs text-white focus:outline-none focus:border-[#60A5FA] cursor-pointer truncate"
                >
                  <option value="ALL">All {teamPlural}</option>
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
                  className="w-full min-w-0 h-8 lg:h-10 px-2 lg:px-3 lg:text-sm rounded-xl border border-[#2563EB]/55 bg-[#041133] text-xs text-white focus:outline-none focus:border-[#60A5FA] cursor-pointer truncate"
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
                  className="w-full min-w-0 h-8 lg:h-10 px-2 lg:px-3 lg:text-sm rounded-xl border border-[#2563EB]/55 bg-[#041133] text-xs text-white focus:outline-none focus:border-[#60A5FA] cursor-pointer truncate"
                >
                  <option value="RATING_DESC">{cricket ? 'Best rank' : 'Best rating'}</option>
                  <option value="NAME_ASC">Name A–Z</option>
                  <option value="CLUB_ASC">{teamTitle} A–Z</option>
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
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(var(--pick-w),1fr))] gap-1.5 lg:gap-2.5 justify-items-center">
                    {filteredLegends.map((leg) => {
                      const isSel = selectedLegendId === leg.athleteId;
                      const isSpecialTm = isSpecialPlayerTeammate(leg, specialCard);
                      const legPts = getSinglePlayerCardBasePoints(leg, specialCard?.athleteId);
                      return (
                        <button
                          key={leg.variantId || leg.athleteId}
                          type="button"
                          onClick={() => handleSelectLegend(leg)}
                          title={`${leg.name} · ${leg.club} (${positionLabel(leg.position)} · ${legPts}P · Legend)`}
                          className={`relative w-[var(--pick-w)] flex flex-col items-center gap-1 rounded-xl p-1.5 border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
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

                          <div className="w-full shrink-0">
                            <PlayerTradingCard
                              card={leg}
                              compact
                              deferImages
                              isTeammate={isSpecialTm}
                              disableInspect
                            />
                          </div>

                          <div
                            className={`w-full rounded-md border px-1 py-0.5 flex items-center justify-center gap-1 ${
                              isSel
                                ? 'border-amber-300 bg-amber-400/20'
                                : 'border-amber-400/55 bg-[#030C24]'
                            }`}
                          >
                            <span className="font-display text-xs font-extrabold tabular-nums leading-tight text-amber-300">
                              {legPts}P
                            </span>
                            <span className="font-mono text-xs font-bold leading-tight text-amber-200/85">
                              LEGEND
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
                      Pick a card, then choose who leaves your squad.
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
                      Who leaves?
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
                          {entry.card.name} · {entry.card.club} ({positionLabel(entry.card.position)} ·{' '}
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
    </Modal>
  );
};
