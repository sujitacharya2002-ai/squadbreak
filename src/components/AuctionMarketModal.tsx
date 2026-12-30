import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Flame,
  Gavel,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Store,
  X,
  Zap,
} from 'lucide-react';
import type { PlayerCard, Position } from '../data/gddData';
import { isSpecialPlayerTeammate } from '../data/playerMetadata';
import { getPlayerDirectPurchasePrice } from '../config/auctionConfig';
import { indexAuctionListings, normalizeSearchText } from '../utils/auctionMarketIndex';
import type { AuctionDiscardListing, AuctionMarketListing } from '../types/multiplayer';
import { GoldenCoinIcon } from './GoldenCoinIcon';
import { useIsCricket, usePositionLabel, useTeamWord } from './MatchSport';
import { hasPlaceForPlayer, OVERSEAS_LIMIT_MESSAGE } from '../data/cricketMatch';
import { PlayerTradingCard } from './PlayerTradingCard';
import { Button, Modal, Tabs } from './ui';

type PositionFilter = 'ALL' | Position;
type RarityFilter = 'ALL' | 'BRONZE' | 'SILVER' | 'GOLD' | 'ELITE';
type PriceRangeFilter = 'ALL' | 'UP_TO_50' | 'UP_TO_100' | 'UP_TO_200';
type SortOrder = 'PRICE_ASC' | 'PRICE_DESC' | 'RATING_DESC' | 'NAME_ASC';

interface SelectedListingState {
  source: 'MARKET' | 'DISCARD';
  player: PlayerCard;
  price: number;
}

interface AuctionMarketModalProps {
  open: boolean;
  initialTab: 'MARKET' | 'DISCARD';
  initialPositionFilter?: PositionFilter;
  initialSelectedAthleteId?: string | null;
  marketPlayers: AuctionMarketListing[];
  discardMarket: AuctionDiscardListing[];
  myCoins: number;
  myDirectPurchaseUsed?: boolean;
  myPitchSlots: Record<string, PlayerCard | null>;
  specialCard: PlayerCard | null;
  isMyTurn: boolean;
  directBuyOnly?: boolean;
  hasLiveLot?: boolean;
  nominationsRemaining?: number;
  nominationsLimit?: number;
  unavailableAthleteIds: string[];
  unavailableNames: string[];
  onNominatePlayer: (source: 'MARKET' | 'DISCARD', athleteId: string) => void;
  onDirectPurchase?: (source: 'MARKET' | 'DISCARD', athleteId: string) => void;
  onClose: () => void;
}

const POSITION_BUTTONS: Array<{ key: PositionFilter; label: string }> = [
  { key: 'ALL', label: 'ALL' },
  { key: 'GK', label: 'GK' },
  { key: 'DEF', label: 'DEF' },
  { key: 'MID', label: 'MID' },
  { key: 'ATK', label: 'ATT' },
];

const RARITY_BUTTONS: Array<{ key: RarityFilter; label: string }> = [
  { key: 'ALL', label: 'ALL' },
  { key: 'BRONZE', label: 'Bronze' },
  { key: 'SILVER', label: 'Silver' },
  { key: 'GOLD', label: 'Gold' },
  { key: 'ELITE', label: 'Elite' },
];

export const AuctionMarketModal: React.FC<AuctionMarketModalProps> = ({
  open,
  initialTab,
  initialPositionFilter = 'ALL',
  initialSelectedAthleteId = null,
  marketPlayers,
  discardMarket,
  myCoins,
  myDirectPurchaseUsed = false,
  myPitchSlots,
  specialCard,
  isMyTurn,
  directBuyOnly = false,
  hasLiveLot = false,
  nominationsRemaining,
  nominationsLimit,
  unavailableAthleteIds,
  unavailableNames,
  onNominatePlayer,
  onDirectPurchase,
  onClose,
}) => {
  const cricket = useIsCricket();
  const positionLabel = usePositionLabel();
  const teamWord = useTeamWord();
  const teamTitle = teamWord[0].toUpperCase() + teamWord.slice(1);
  const teamPlural = teamWord === 'country' ? 'Countries' : `${teamTitle}s`;
  const [activeTab, setActiveTab] = useState<'MARKET' | 'DISCARD'>(initialTab);
  const [posFilter, setPosFilter] = useState<PositionFilter>(initialPositionFilter);
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>('ALL');
  const [clubFilter, setClubFilter] = useState<string>('ALL');
  const [nationFilter, setNationFilter] = useState<string>('ALL');
  const [priceFilter, setPriceFilter] = useState<PriceRangeFilter>('ALL');
  const [teammatesOnly, setTeammatesOnly] = useState<boolean>(false);
  const [filtersOpen, setFiltersOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('PRICE_ASC');

  const [selectedListing, setSelectedListing] = useState<SelectedListingState | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  // Sync initial tab / position filter / preselected athlete whenever modal opens
  useEffect(() => {
    if (!open) return;
    setActiveTab(initialTab);
    setPosFilter(initialPositionFilter ?? 'ALL');
    setRarityFilter('ALL');
    setClubFilter('ALL');
    setNationFilter('ALL');
    setPriceFilter('ALL');
    setTeammatesOnly(false);
    setSearchQuery('');
    if (initialSelectedAthleteId) {
      if (initialTab === 'DISCARD') {
        const foundD = discardMarket.find((d) => d.player.athleteId === initialSelectedAthleteId);
        if (foundD) {
          setSelectedListing({ source: 'DISCARD', player: foundD.player, price: foundD.minPrice });
          return;
        }
      }
      const foundM = marketPlayers.find((m) => m.player.athleteId === initialSelectedAthleteId);
      if (foundM) {
        setSelectedListing({ source: 'MARKET', player: foundM.player, price: foundM.price });
        return;
      }
    }
    setSelectedListing(null);
  }, [open, initialTab, initialPositionFilter, initialSelectedAthleteId]);

  // Clear selection if selected listing was claimed or removed
  useEffect(() => {
    if (!selectedListing) return;
    const stillExists =
      selectedListing.source === 'MARKET'
        ? marketPlayers.some((m) => m.player.athleteId === selectedListing.player.athleteId)
        : discardMarket.some((d) => d.player.athleteId === selectedListing.player.athleteId);
    if (!stillExists) {
      setSelectedListing(null);
    }
  }, [marketPlayers, discardMarket, selectedListing]);

  // Keyboard ergonomics: `/` focuses search, `Escape` clears search or closes modal
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement;

      if (e.key === '/' && !isInputFocused) {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (e.key === 'Escape') {
        if (searchQuery.trim().length > 0) {
          e.preventDefault();
          setSearchQuery('');
          searchInputRef.current?.focus();
          return;
        }
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, searchQuery, onClose]);

  const discardMarketIds = useMemo(
    () => new Set<string>(discardMarket.map((d) => d.player.athleteId)),
    [discardMarket]
  );
  const discardMarketNames = useMemo(
    () => new Set<string>(discardMarket.map((d) => d.player.name.trim().toLowerCase())),
    [discardMarket]
  );

  const mySquadIds = useMemo(() => {
    const s = new Set<string>();
    if (specialCard) s.add(specialCard.athleteId);
    for (const c of Object.values(myPitchSlots)) {
      if (c) s.add(c.athleteId);
    }
    return s;
  }, [myPitchSlots, specialCard]);

  const mySquadNames = useMemo(() => {
    const s = new Set<string>();
    if (specialCard) s.add(specialCard.name.trim().toLowerCase());
    for (const c of Object.values(myPitchSlots)) {
      if (c) s.add(c.name.trim().toLowerCase());
    }
    return s;
  }, [myPitchSlots, specialCard]);

  const myOwnedIds = useMemo(() => {
    const s = new Set<string>(mySquadIds);
    for (const id of unavailableAthleteIds) {
      if (!discardMarketIds.has(id)) s.add(id);
    }
    return s;
  }, [unavailableAthleteIds, mySquadIds, discardMarketIds]);

  const myOwnedNames = useMemo(() => {
    const s = new Set<string>(mySquadNames);
    for (const name of unavailableNames) {
      if (!discardMarketNames.has(name)) s.add(name);
    }
    return s;
  }, [unavailableNames, mySquadNames, discardMarketNames]);

  const isPlayerDuplicate = (source: 'MARKET' | 'DISCARD', player: PlayerCard): boolean => {
    const norm = player.name.trim().toLowerCase();
    if (mySquadIds.has(player.athleteId) || mySquadNames.has(norm)) return true;
    if (source === 'DISCARD') return false;
    return myOwnedIds.has(player.athleteId) || myOwnedNames.has(norm);
  };

  const currentItems = useMemo(() => {
    if (activeTab === 'MARKET') {
      return indexAuctionListings('MARKET', marketPlayers);
    }
    return indexAuctionListings(
      'DISCARD',
      discardMarket.map((item) => ({ player: item.player, price: item.minPrice }))
    );
  }, [activeTab, marketPlayers, discardMarket]);

  const availableClubs = useMemo(() => {
    const set = new Set<string>();
    for (const item of currentItems) set.add(item.player.club);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [currentItems]);

  const availableNations = useMemo(() => {
    const set = new Set<string>();
    for (const item of currentItems) set.add(item.player.nationality);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [currentItems]);

  const filteredItems = useMemo(() => {
    const normalizedQuery = normalizeSearchText(searchQuery);
    const searchTokens = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : [];

    return currentItems
      .filter(({ player, price, searchBlob, rarity }) => {
        if (posFilter !== 'ALL' && player.position !== posFilter) return false;
        if (rarityFilter !== 'ALL' && rarity !== rarityFilter) return false;
        if (clubFilter !== 'ALL' && player.club !== clubFilter) return false;
        if (nationFilter !== 'ALL' && player.nationality !== nationFilter) return false;
        if (priceFilter === 'UP_TO_50' && price > 50) return false;
        if (priceFilter === 'UP_TO_100' && price > 100) return false;
        if (priceFilter === 'UP_TO_200' && price > 200) return false;
        if (teammatesOnly && !isSpecialPlayerTeammate(player, specialCard)) return false;
        if (searchTokens.length > 0) {
          for (const token of searchTokens) {
            if (!searchBlob.includes(token)) return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        if (sortOrder === 'PRICE_ASC') {
          return (
            a.price - b.price ||
            b.player.fifaRating - a.player.fifaRating ||
            a.player.name.localeCompare(b.player.name)
          );
        }
        if (sortOrder === 'PRICE_DESC') {
          return (
            b.price - a.price ||
            b.player.fifaRating - a.player.fifaRating ||
            a.player.name.localeCompare(b.player.name)
          );
        }
        if (sortOrder === 'RATING_DESC') {
          return b.player.fifaRating - a.player.fifaRating || a.price - b.price;
        }
        return a.player.name.localeCompare(b.player.name);
      });
  }, [
    currentItems,
    posFilter,
    rarityFilter,
    clubFilter,
    nationFilter,
    priceFilter,
    teammatesOnly,
    specialCard,
    searchQuery,
    sortOrder,
  ]);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [
    activeTab,
    posFilter,
    rarityFilter,
    clubFilter,
    nationFilter,
    priceFilter,
    teammatesOnly,
    searchQuery,
    sortOrder,
  ]);

  const hasActiveFilters =
    posFilter !== 'ALL' ||
    rarityFilter !== 'ALL' ||
    clubFilter !== 'ALL' ||
    nationFilter !== 'ALL' ||
    priceFilter !== 'ALL' ||
    teammatesOnly ||
    searchQuery.trim().length > 0;

  const handleResetFilters = () => {
    setPosFilter('ALL');
    setRarityFilter('ALL');
    setClubFilter('ALL');
    setNationFilter('ALL');
    setPriceFilter('ALL');
    setTeammatesOnly(false);
    setSearchQuery('');
    setSortOrder('PRICE_ASC');
  };

  if (!open) return null;

  const canAffordSelected = selectedListing ? myCoins >= selectedListing.price : false;
  const isDuplicateSelected = selectedListing
    ? isPlayerDuplicate(selectedListing.source, selectedListing.player)
    : false;
  const selectedFits = !selectedListing || hasPlaceForPlayer(myPitchSlots, selectedListing.player);
  const hasNominationsLeft = nominationsRemaining === undefined || nominationsRemaining > 0;
  const canStartBid =
    !directBuyOnly &&
    Boolean(selectedListing) &&
    isMyTurn &&
    hasNominationsLeft &&
    canAffordSelected &&
    !isDuplicateSelected &&
    selectedFits;
  const selectedDirectPrice = selectedListing
    ? getPlayerDirectPurchasePrice(selectedListing.player)
    : null;
  const canAffordDirectSelected =
    selectedDirectPrice !== null ? myCoins >= selectedDirectPrice : false;
  const canDirectBuy =
    Boolean(selectedListing) &&
    Boolean(onDirectPurchase) &&
    (directBuyOnly || isMyTurn || hasNominationsLeft) &&
    !myDirectPurchaseUsed &&
    selectedDirectPrice !== null &&
    canAffordDirectSelected &&
    !isDuplicateSelected &&
    selectedFits;

  return (
    <Modal
      open={open}
      onClose={onClose}
      ariaLabel={directBuyOnly ? 'Direct Purchase Player' : 'Pick Player for Auction Bid'}
      size="xl"
      zLayer="overlay"
      closeOnEscape={false}
      hideHeader
      panelClassName="sb-picker-modal border-2 border-[#3B82F6]/85 bg-gradient-to-b from-[#0A2563]/97 via-[#071844]/98 to-[#041033]/99 shadow-[0_28px_90px_rgba(0,0,0,0.92)]"
      bodyClassName="flex flex-col overflow-hidden"
    >
        {/* COMPACT SINGLE-LINE TOP HEADER */}
        <header className="sb-picker-header shrink-0 px-4 sm:px-5 py-2.5 border-b border-[#3B82F6]/50 bg-[#051438] flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-[#3B82F6]/65 bg-[#0A2563] flex items-center justify-center text-amber-300 shrink-0 shadow">
              {directBuyOnly ? <Zap className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-300" /> : <Gavel className="w-4 h-4 sm:w-5 sm:h-5" />}
            </div>
            <h2 className="font-display sb-modal-title font-extrabold uppercase tracking-tight text-white leading-tight truncate">
              {directBuyOnly ? 'Direct Purchase (1 per match)' : 'Pick a player'}
            </h2>
          </div>

          {/* Conditional Pool Switcher — shown only when Open Discard has players or is active */}
          {(discardMarket.length > 0 || activeTab === 'DISCARD') && (
            <Tabs
              ariaLabel="Auction Pool Source"
              variant="segmented"
              value={activeTab}
              onChange={(next) => {
                setActiveTab(next);
                setSelectedListing(null);
              }}
              items={[
                { id: 'MARKET' as const, label: `Position Pool (${marketPlayers.length})` },
                { id: 'DISCARD' as const, label: `Open Discard (${discardMarket.length})` },
              ]}
            />
          )}

          {/* Right Direct Buy Status + Nominations + Coin Balance + Close */}
          <div className="flex items-center gap-2 shrink-0">
            {!directBuyOnly && nominationsRemaining !== undefined && nominationsLimit !== undefined && (
              <div
                title={`You can nominate up to ${nominationsLimit} players during this match`}
                className={`hidden sm:inline-flex items-center gap-1.5 h-8 lg:h-10 px-2.5 rounded-xl border whitespace-nowrap shrink-0 font-mono text-xs font-extrabold ${
                  nominationsRemaining <= 0
                    ? 'border-white/15 bg-[#06153C] text-slate-400'
                    : 'border-sky-400/75 bg-sky-500/15 text-sky-100'
                }`}
              >
                <Gavel className="w-3.5 h-3.5 shrink-0" />
                <span>Noms {nominationsRemaining}/{nominationsLimit}</span>
              </div>
            )}

            {onDirectPurchase && (
              <div
                title={
                  myDirectPurchaseUsed
                    ? 'Direct Purchase already used in this match'
                    : 'Direct Purchase (1 per match, skips bidding): Bronze 100C · Silver 200C · Gold 350C · Elite 500C'
                }
                className={`hidden sm:inline-flex items-center gap-1.5 h-8 lg:h-10 px-2.5 rounded-xl border whitespace-nowrap shrink-0 font-mono text-xs font-extrabold ${
                  myDirectPurchaseUsed
                    ? 'border-white/15 bg-[#06153C] text-slate-400'
                    : 'border-emerald-400/75 bg-emerald-500/15 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.2)]'
                }`}
              >
                <Zap className={`w-3.5 h-3.5 ${myDirectPurchaseUsed ? 'text-slate-500' : 'text-emerald-300'}`} />
                <span>{myDirectPurchaseUsed ? 'Direct Buy Used' : '1 direct buy left'}</span>
              </div>
            )}

            <div className="inline-flex items-center gap-1.5 h-8 lg:h-10 px-3 rounded-xl border border-[#EAB308]/75 bg-[#0A225A] shadow-[0_0_14px_rgba(250,204,21,0.16)] whitespace-nowrap shrink-0">
              <GoldenCoinIcon className="w-4 h-4" />
              <span className="font-mono text-sm font-extrabold text-[#FDE047] tabular-nums">
                {myCoins.toLocaleString()} Coins
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Player Pool"
              className="w-8 h-8 lg:w-10 lg:h-10 rounded-xl border border-[#3B82F6]/60 bg-[#0A225A] text-white hover:bg-[#E11D38] hover:border-[#FB7185] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* BODY: COMPACT SEARCH/FILTERS + GENEROUS CARD SCROLL AREA + STICKY FOOTER */}
        <div className="sb-picker-body flex-1 min-h-0 flex flex-col overflow-hidden p-2.5 sm:p-3 gap-2">
          {/* FILTER BAR ROW 1: SEARCH + QUICK TOGGLES + LIVE COUNT */}
          <div className="sb-picker-tools shrink-0 flex flex-wrap lg:flex-nowrap items-center gap-1.5 sm:gap-2">
            {/* Search Box with Clear Button & '/' Hint */}
            <div className="relative flex-1 min-w-[min(220px,100%)]">
              <Search className="w-4 h-4 text-sky-300/85 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search players"
                aria-label={`Search player, ${teamWord}, nationality, or position`}
                className="w-full h-8 lg:h-10 pl-9 pr-12 rounded-xl border border-[#2563EB]/65 bg-[#041133] text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#60A5FA] focus:ring-2 focus:ring-[#3B82F6]/35"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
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

            {/* Hot Teammates Quick Filter */}
            <button
              type="button"
              onClick={() => setTeammatesOnly((prev) => !prev)}
              aria-pressed={teammatesOnly}
              className={`h-8 lg:h-10 px-2.5 sm:px-3 rounded-xl border font-mono text-xs lg:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                teammatesOnly
                  ? 'border-sky-300 bg-sky-500/25 text-sky-100 shadow-[0_0_12px_rgba(56,189,248,0.3)]'
                  : 'border-[#2563EB]/45 bg-[#061844] text-sky-200 hover:text-white hover:border-[#60A5FA]/70'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-amber-300" />
              <span>Hot Teammates</span>
            </button>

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
              disabled={!hasActiveFilters && sortOrder === 'PRICE_ASC'}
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

          {/* FILTER BAR ROW 2: NON-OVERLAPPING POSITION + TIER CHIPS + FLUID SELECTS */}
          <div
            data-open={filtersOpen}
            className="sb-picker-filters shrink-0 flex flex-wrap xl:flex-nowrap items-center gap-2"
          >
            {/* Position + Tier Groups (shrink-0 prevents dropdown overlap) */}
            <div className="shrink-0 flex flex-wrap sm:flex-nowrap items-center gap-1.5">
              <div
                role="group"
                aria-label="Filter by Position"
                className="inline-flex items-center gap-0.5 rounded-xl border border-[#2563EB]/45 bg-[#041133] p-0.5 shrink-0"
              >
                {POSITION_BUTTONS.map((btn) => {
                  const active = posFilter === btn.key;
                  return (
                    <button
                      key={btn.key}
                      type="button"
                      onClick={() => setPosFilter(btn.key)}
                      className={`h-7 lg:h-9 px-2 lg:px-3 rounded-lg font-display text-xs sm:text-sm font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#2563EB] text-white shadow-[0_0_10px_rgba(37,99,235,0.45)]'
                          : 'text-sky-200 hover:text-white hover:bg-[#0A225A]/70'
                      }`}
                    >
                      {btn.key === 'ALL' ? btn.label : positionLabel(btn.key)}
                    </button>
                  );
                })}
              </div>

              <div
                role="group"
                aria-label="Filter by Tier"
                className="inline-flex items-center gap-0.5 rounded-xl border border-[#2563EB]/45 bg-[#041133] p-0.5 shrink-0"
              >
                {RARITY_BUTTONS.map((btn) => {
                  const active = rarityFilter === btn.key;
                  return (
                    <button
                      key={btn.key}
                      type="button"
                      onClick={() => setRarityFilter(btn.key)}
                      className={`h-7 lg:h-9 px-2 lg:px-3 rounded-lg font-mono text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#E11D38] text-white shadow-[0_0_10px_rgba(225,29,56,0.4)]'
                          : 'text-slate-200 hover:text-white hover:bg-[#0A225A]/70'
                      }`}
                    >
                      {btn.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Fluid Select Grid: Strictly fills remaining row width with zero overlap/clipping */}
            <div className="sb-picker-selects w-full xl:w-auto xl:flex-1 min-w-0 grid grid-cols-2 sm:grid-cols-[minmax(7.5rem,1fr)_minmax(7.5rem,1fr)_minmax(7rem,0.92fr)_minmax(8rem,1.22fr)] gap-1.5">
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
                aria-label="Filter by Min Bid"
                value={priceFilter}
                onChange={(e) => setPriceFilter(e.target.value as PriceRangeFilter)}
                className="w-full min-w-0 h-8 lg:h-10 px-2 lg:px-3 lg:text-sm rounded-xl border border-[#2563EB]/55 bg-[#041133] text-xs text-white focus:outline-none focus:border-[#60A5FA] cursor-pointer truncate"
              >
                <option value="ALL">Any bid</option>
                <option value="UP_TO_50">Up to 50 Coins</option>
                <option value="UP_TO_100">Up to 100 Coins</option>
                <option value="UP_TO_200">Up to 200 Coins</option>
              </select>

              <select
                aria-label="Sort Players"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                className="w-full min-w-0 h-8 lg:h-10 px-2 lg:px-3 lg:text-sm rounded-xl border border-[#2563EB]/55 bg-[#041133] text-xs text-white focus:outline-none focus:border-[#60A5FA] cursor-pointer truncate"
              >
                <option value="PRICE_ASC">Lowest bid</option>
                <option value="PRICE_DESC">Highest bid</option>
                <option value="RATING_DESC">{cricket ? 'Best rank' : 'Best rating'}</option>
                <option value="NAME_ASC">Name A–Z</option>
              </select>
            </div>
          </div>

          {/* SCROLLABLE PLAYER CARDS GRID */}
          <div className="sb-picker-list relative flex-1 min-h-0 flex flex-col rounded-2xl border border-[#2563EB]/45 bg-[#020B24]/88 overflow-hidden">
            <div
              ref={scrollContainerRef}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain sb-market-scroll p-2.5 sm:p-3"
            >
              {filteredItems.length === 0 ? (
                <div className="h-full min-h-[200px] flex flex-col items-center justify-center gap-3 text-center px-4">
                  <Store className="w-10 h-10 text-sky-300/60" />
                  <p className="text-base text-sky-100/85 max-w-xl">
                    {activeTab === 'DISCARD' && discardMarket.length === 0
                      ? 'Open Discard is empty. Players that all opponents pass on during Discard Bidding appear here so you can bring them up for bid.'
                      : `No ${cricket ? 'cricketers' : 'footballers'} match your active search or filters.`}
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
                  {filteredItems.map(({ source, player, price }) => {
                    const directPrice = getPlayerDirectPurchasePrice(player);
                    const effectivePrice = directBuyOnly ? directPrice ?? Number.POSITIVE_INFINITY : price;
                    const affordable = myCoins >= effectivePrice;
                    const isHotTm = isSpecialPlayerTeammate(player, specialCard);
                    const isDup = isPlayerDuplicate(source, player);
                    const isSelected =
                      selectedListing?.player.athleteId === player.athleteId &&
                      selectedListing?.source === source;
                    const fits = hasPlaceForPlayer(myPitchSlots, player);
                    const disabled = !affordable || isDup || !fits;
                    return (
                      <button
                        key={`${source}-${player.athleteId}`}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          if (!directBuyOnly && isSelected && isMyTurn && hasNominationsLeft && !disabled) {
                            onNominatePlayer(source, player.athleteId);
                            return;
                          }
                          setSelectedListing({ source, player, price });
                        }}
                        title={
                          !affordable
                            ? directBuyOnly && directPrice === null
                              ? 'Legends are not available for Direct Purchase'
                              : `Insufficient coins (${effectivePrice}C needed, you have ${myCoins}C)`
                            : isDup
                            ? 'Already active in match'
                            : !fits
                            ? OVERSEAS_LIMIT_MESSAGE
                            : directBuyOnly
                            ? `Select ${player.name} for Direct Buy at ${directPrice}C`
                            : isMyTurn && hasNominationsLeft
                            ? `Select ${player.name} to ${hasLiveLot ? 'queue' : 'start bid'} at ${price}C`
                            : `${player.name} — Min Bid ${price}C`
                        }
                        className={`relative w-[var(--pick-w)] flex flex-col items-center gap-1 rounded-xl p-1.5 border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                          disabled
                            ? 'border-white/10 bg-[#04102E]/60 opacity-50 cursor-not-allowed'
                            : isSelected
                            ? 'border-amber-300 bg-[#0D2E78] ring-2 ring-amber-300/90 shadow-[0_0_18px_rgba(250,204,21,0.35)] cursor-pointer'
                            : 'border-[#2563EB]/40 bg-[#061844]/75 hover:border-amber-300 hover:bg-[#0A2464] cursor-pointer'
                        }`}
                      >
                        {isSelected && (
                          <div className="absolute -top-1.5 -right-1.5 z-20 w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shadow-[0_0_12px_rgba(251,191,36,0.75)]">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </div>
                        )}
                        <div className="w-full shrink-0">
                          <PlayerTradingCard
                            card={player}
                            compact
                            deferImages
                            isTeammate={isHotTm}
                            disableInspect
                          />
                        </div>
                        <div
                          className={`w-full rounded-md border px-1 py-0.5 flex items-center justify-center gap-1 ${
                            isSelected
                              ? 'border-amber-300 bg-amber-400/20'
                              : 'border-amber-400/55 bg-[#030C24]'
                          }`}
                        >
                          <GoldenCoinIcon className="w-3 h-3 shrink-0" />
                          <span className="font-display text-xs font-extrabold text-amber-300 tabular-nums leading-tight">
                            {price}
                          </span>
                          <span className="font-mono text-xs font-bold text-amber-200/85 leading-tight">
                            {isDup ? 'OWNED' : !fits ? 'FULL' : affordable ? 'MIN' : 'LOW'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* COMPACT BOTTOM START-BID CONFIRMATION BAR */}
          <div
            data-empty={!selectedListing}
            className="sb-picker-footer shrink-0 rounded-2xl border border-[#3B82F6]/50 border-t-amber-400/55 bg-[#041033] px-4 py-2 flex flex-wrap items-center justify-between gap-2.5">
            {selectedListing ? (
              <>
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="px-2.5 py-1 rounded-lg bg-[#2563EB] font-display text-xs font-extrabold text-white tracking-wide shrink-0 shadow-sm">
                    {positionLabel(selectedListing.player.position)}
                  </span>
                  <div className="font-display text-base sm:text-lg font-extrabold text-white uppercase tracking-tight flex items-center gap-2 min-w-0 truncate">
                    <span className="truncate">{selectedListing.player.name}</span>
                    {isSpecialPlayerTeammate(selectedListing.player, specialCard) && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#3A2A06] border border-[#F59E0B] font-mono text-xs font-extrabold text-[#FEF08A] shrink-0">
                        HOT TEAMMATE
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 ml-auto shrink-0">
                  {!directBuyOnly && !hasNominationsLeft ? (
                    <span className="font-mono text-xs sm:text-sm font-bold text-amber-200">
                      0 Nominations Left
                    </span>
                  ) : !directBuyOnly && !isMyTurn ? (
                    <span className="font-mono text-xs sm:text-sm font-bold text-amber-200">
                      Wait for Your Turn
                    </span>
                  ) : null}
                  {!selectedFits && (
                    <span className="font-mono text-xs sm:text-sm font-bold text-rose-300">{OVERSEAS_LIMIT_MESSAGE}</span>
                  )}
                  {!(directBuyOnly ? canAffordDirectSelected : canAffordSelected) && (
                    <span className="font-mono text-xs sm:text-sm font-bold text-rose-300">
                      Insufficient Coins
                    </span>
                  )}
                  {onDirectPurchase && (
                    <button
                      type="button"
                      disabled={!canDirectBuy}
                      onClick={() => {
                        if (!selectedListing || !canDirectBuy) return;
                        onDirectPurchase(selectedListing.source, selectedListing.player.athleteId);
                      }}
                      title={
                        myDirectPurchaseUsed
                          ? 'You already used your 1 Direct Purchase for this match'
                          : selectedDirectPrice === null
                          ? 'Legends are not available for Direct Purchase'
                          : !canAffordDirectSelected
                          ? `Need ${selectedDirectPrice} coins for Direct Purchase (you have ${myCoins}C)`
                          : `Buy ${selectedListing.player.name} immediately for ${selectedDirectPrice} coins (no bidding · 1 per match)`
                      }
                      className={`h-10 px-3.5 sm:px-4 rounded-xl border font-display text-xs sm:text-sm font-black uppercase tracking-wider inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                        canDirectBuy
                          ? 'border-emerald-300 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 text-slate-950 shadow-[0_0_18px_rgba(16,185,129,0.45)] hover:brightness-110 cursor-pointer'
                          : 'border-white/15 bg-white/5 text-slate-400 opacity-60 cursor-not-allowed'
                      }`}
                    >
                      <Zap className="w-4 h-4 shrink-0" />
                      <span>
                        {myDirectPurchaseUsed
                          ? 'Direct Buy Used'
                          : selectedDirectPrice === null
                          ? 'Direct Buy N/A'
                          : `Direct Buy (${selectedDirectPrice}C)`}
                      </span>
                    </button>
                  )}
                  {!directBuyOnly && (
                    <Button
                      variant="gold"
                      size="md"
                      disabled={!canStartBid}
                      onClick={() => {
                        if (!selectedListing) return;
                        onNominatePlayer(selectedListing.source, selectedListing.player.athleteId);
                      }}
                      leftIcon={<Gavel className="w-4 h-4" />}
                      className="uppercase tracking-wider"
                    >
                      {hasLiveLot
                        ? `Queue Nominate (${selectedListing.price}C)`
                        : `Start Bid (${selectedListing.price} coins)`}
                    </Button>
                  )}
                </div>
              </>
            ) : (
              <div className="w-full flex items-center justify-between gap-3">
                <span className="font-mono text-xs sm:text-sm text-sky-200/90 truncate">
                  {directBuyOnly
                    ? myDirectPurchaseUsed
                      ? 'You already used your 1 Direct Purchase.'
                      : 'Pick one available player to sign instantly into an empty slot.'
                    : hasNominationsLeft && isMyTurn
                    ? hasLiveLot
                      ? myDirectPurchaseUsed
                        ? 'Queue a player to go up next after the active lot.'
                        : 'Queue a player for next bid, or sign one now with Direct Buy.'
                      : myDirectPurchaseUsed
                      ? 'Pick a player to start the bid.'
                      : 'Pick a player to start the bid, or buy one player at once without bidding.'
                    : myDirectPurchaseUsed
                    ? 'No nominations remaining.'
                    : 'No nominations remaining — Direct Buy is still available.'}
                </span>
                <Button variant="secondary" size="sm" onClick={onClose}>
                  Close
                </Button>
              </div>
            )}
          </div>
        </div>
    </Modal>
  );
};
