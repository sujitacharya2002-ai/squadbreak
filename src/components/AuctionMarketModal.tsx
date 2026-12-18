import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  Flame,
  Gavel,
  RotateCcw,
  Search,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import type { PlayerCard, Position } from '../data/gddData';
import {
  getCardRarityKey,
  isSpecialPlayerTeammate,
} from '../data/playerMetadata';
import type { AuctionDiscardListing, AuctionMarketListing } from '../types/multiplayer';
import { PlayerTradingCard } from './PlayerTradingCard';
import { StadiumBackdropLayer } from './StadiumBackdropLayer';

export const GoldenCoinIcon: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4 shrink-0',
}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="sb-coin-grad" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#FEF9C3" />
        <stop offset="48%" stopColor="#FACC15" />
        <stop offset="100%" stopColor="#B45309" />
      </radialGradient>
    </defs>
    <circle cx="12" cy="12" r="10.5" fill="url(#sb-coin-grad)" stroke="#FEF08A" strokeWidth="1.5" />
    <circle cx="12" cy="12" r="7.2" fill="none" stroke="#92400E" strokeWidth="1.2" strokeOpacity="0.6" />
    <text
      x="12"
      y="15.3"
      textAnchor="middle"
      fill="#78350F"
      style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '10px' }}
    >
      C
    </text>
  </svg>
);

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
  myPitchSlots: Record<string, PlayerCard | null>;
  specialCard: PlayerCard | null;
  isMyTurn: boolean;
  unavailableAthleteIds: string[];
  unavailableNames: string[];
  onNominatePlayer: (source: 'MARKET' | 'DISCARD', athleteId: string) => void;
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
  { key: 'ALL', label: 'All Tiers' },
  { key: 'BRONZE', label: 'Bronze' },
  { key: 'SILVER', label: 'Silver' },
  { key: 'GOLD', label: 'Gold' },
  { key: 'ELITE', label: 'Elite' },
];

const INITIAL_RENDER_BATCH = 48;
const RENDER_BATCH_STEP = 48;

const normalizeSearchText = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export const AuctionMarketModal: React.FC<AuctionMarketModalProps> = ({
  open,
  initialTab,
  initialPositionFilter = 'ALL',
  initialSelectedAthleteId = null,
  marketPlayers,
  discardMarket,
  myCoins,
  myPitchSlots,
  specialCard,
  isMyTurn,
  unavailableAthleteIds,
  unavailableNames,
  onNominatePlayer,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'MARKET' | 'DISCARD'>(initialTab);
  const [posFilter, setPosFilter] = useState<PositionFilter>(initialPositionFilter);
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>('ALL');
  const [clubFilter, setClubFilter] = useState<string>('ALL');
  const [nationFilter, setNationFilter] = useState<string>('ALL');
  const [priceFilter, setPriceFilter] = useState<PriceRangeFilter>('ALL');
  const [teammatesOnly, setTeammatesOnly] = useState<boolean>(false);
  const [affordableOnly, setAffordableOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('PRICE_ASC');

  const [selectedListing, setSelectedListing] = useState<SelectedListingState | null>(null);
  const [visibleLimit, setVisibleLimit] = useState<number>(INITIAL_RENDER_BATCH);
  const [showBackToTop, setShowBackToTop] = useState<boolean>(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);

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
    setAffordableOnly(false);
    setSearchQuery('');
    setVisibleLimit(INITIAL_RENDER_BATCH);
    setShowBackToTop(false);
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
    const raw =
      activeTab === 'MARKET'
        ? marketPlayers.map((m) => ({
            source: 'MARKET' as const,
            player: m.player,
            price: m.price,
          }))
        : discardMarket.map((d) => ({
            source: 'DISCARD' as const,
            player: d.player,
            price: d.minPrice,
          }));

    return raw.map((item) => {
      const posLabel = item.player.position === 'ATK' ? 'att atk' : item.player.position.toLowerCase();
      const tier = getCardRarityKey(item.player).toLowerCase();
      return {
        ...item,
        searchBlob: normalizeSearchText(
          `${item.player.name} ${item.player.club} ${item.player.nationality} ${posLabel} ${tier}`
        ),
      };
    });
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
      .filter(({ player, price, searchBlob }) => {
        if (posFilter !== 'ALL' && player.position !== posFilter) return false;
        if (rarityFilter !== 'ALL' && getCardRarityKey(player) !== rarityFilter) return false;
        if (clubFilter !== 'ALL' && player.club !== clubFilter) return false;
        if (nationFilter !== 'ALL' && player.nationality !== nationFilter) return false;
        if (priceFilter === 'UP_TO_50' && price > 50) return false;
        if (priceFilter === 'UP_TO_100' && price > 100) return false;
        if (priceFilter === 'UP_TO_200' && price > 200) return false;
        if (affordableOnly && price > myCoins) return false;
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
    affordableOnly,
    myCoins,
    teammatesOnly,
    specialCard,
    searchQuery,
    sortOrder,
  ]);

  // Reset visible batch & scroll back to top whenever filter criteria, tab, or sort order changes
  useEffect(() => {
    setVisibleLimit(INITIAL_RENDER_BATCH);
    setShowBackToTop(false);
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
    affordableOnly,
    teammatesOnly,
    searchQuery,
    sortOrder,
  ]);

  // Smooth incremental loading as the user scrolls toward the bottom of the grid
  useEffect(() => {
    if (!open) return;
    const root = scrollContainerRef.current;
    const sentinel = loadMoreSentinelRef.current;
    if (!root || !sentinel) return;
    if (visibleLimit >= filteredItems.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleLimit((prev) => Math.min(filteredItems.length, prev + RENDER_BATCH_STEP));
        }
      },
      {
        root,
        rootMargin: '280px 0px',
        threshold: 0.01,
      }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [open, visibleLimit, filteredItems.length]);

  const renderedItems = useMemo(
    () => filteredItems.slice(0, visibleLimit),
    [filteredItems, visibleLimit]
  );

  const hasMoreItems = visibleLimit < filteredItems.length;

  const hasActiveFilters =
    posFilter !== 'ALL' ||
    rarityFilter !== 'ALL' ||
    clubFilter !== 'ALL' ||
    nationFilter !== 'ALL' ||
    priceFilter !== 'ALL' ||
    affordableOnly ||
    teammatesOnly ||
    searchQuery.trim().length > 0;

  const handleResetFilters = () => {
    setPosFilter('ALL');
    setRarityFilter('ALL');
    setClubFilter('ALL');
    setNationFilter('ALL');
    setPriceFilter('ALL');
    setAffordableOnly(false);
    setTeammatesOnly(false);
    setSearchQuery('');
    setSortOrder('PRICE_ASC');
  };

  if (!open) return null;

  const canAffordSelected = selectedListing ? myCoins >= selectedListing.price : false;
  const isDuplicateSelected = selectedListing
    ? isPlayerDuplicate(selectedListing.source, selectedListing.player)
    : false;
  const canStartBid =
    Boolean(selectedListing) && isMyTurn && canAffordSelected && !isDuplicateSelected;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pick Player for Auction Bid"
      onClick={onClose}
      className="sb-modal-backdrop z-[85] bg-[#01081C]/85 backdrop-blur-md"
    >
      <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 sb-modal-panel-90 animate-overlay-pop rounded-2xl border-2 border-[#2563EB]/75 bg-gradient-to-b from-[#041235]/96 via-[#030E2B]/97 to-[#02081B]/98 text-white shadow-[0_28px_90px_rgba(0,0,0,0.92)]"
      >
        {/* COMPACT SINGLE-LINE TOP HEADER */}
        <header className="shrink-0 px-4 sm:px-5 py-2 border-b border-[#2563EB]/45 bg-gradient-to-r from-[#061844] via-[#08205A] to-[#061844] flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-[#3B82F6]/65 bg-[#0A2563] flex items-center justify-center text-amber-300 shrink-0 shadow">
              <Gavel className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-xl lg:text-2xl font-extrabold tracking-tight text-white truncate leading-tight">
                Pick a Player to Start Bidding
              </h2>
              <p className="hidden sm:block font-mono text-[11px] text-sky-200/80 truncate leading-tight">
                {isMyTurn
                  ? 'Pick any player at min bid · Rivals get 10s each to raise or pass'
                  : 'Browse pool · Wait for your turn to nominate a player'}
              </p>
            </div>
          </div>

          {/* Center Pool Switcher */}
          <div className="inline-flex items-center gap-1 rounded-xl border border-[#2563EB]/55 bg-[#030D28] p-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('MARKET');
                setSelectedListing(null);
              }}
              className={`h-8 px-3 sm:px-4 rounded-lg font-display text-xs sm:text-sm font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'MARKET'
                  ? 'bg-gradient-to-r from-[#2563EB] to-[#3B82F6] text-white shadow-[0_0_14px_rgba(37,99,235,0.45)]'
                  : 'text-sky-200 hover:text-white'
              }`}
            >
              Position Pool ({marketPlayers.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('DISCARD');
                setSelectedListing(null);
              }}
              className={`h-8 px-3 sm:px-4 rounded-lg font-display text-xs sm:text-sm font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'DISCARD'
                  ? 'bg-gradient-to-r from-[#C8102E] to-[#E11D38] text-white shadow-[0_0_14px_rgba(225,29,56,0.45)]'
                  : 'text-sky-200 hover:text-white'
              }`}
            >
              Open Discard ({discardMarket.length})
            </button>
          </div>

          {/* Right Coin Balance + Close */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-amber-400/70 bg-gradient-to-r from-amber-500/20 via-yellow-500/12 to-amber-500/20 shadow-[0_0_14px_rgba(250,204,21,0.18)] whitespace-nowrap shrink-0">
              <GoldenCoinIcon className="w-4 h-4" />
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-200/80 hidden sm:inline">
                Balance
              </span>
              <span className="font-display text-sm sm:text-base font-black text-amber-300 tabular-nums">
                {myCoins.toLocaleString()} Coins
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Player Pool"
              className="w-8 h-8 rounded-xl border border-[#3B82F6]/60 bg-[#0A225A] text-white hover:bg-[#E11D38] hover:border-[#FB7185] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* BODY: COMPACT SEARCH/FILTERS + GENEROUS CARD SCROLL AREA + STICKY FOOTER */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-2.5 sm:p-3 gap-2">
          {/* FILTER BAR ROW 1: SEARCH + QUICK TOGGLES + LIVE COUNT */}
          <div className="shrink-0 flex flex-wrap lg:flex-nowrap items-center gap-1.5 sm:gap-2">
            {/* Search Box with Clear Button & '/' Hint */}
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-sky-300/85 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search player, club, nation, or position (e.g. 'arsenal gk')..."
                aria-label="Search player, club, nationality, or position"
                className="w-full h-8 sm:h-9 pl-9 pr-12 rounded-xl border border-[#2563EB]/65 bg-[#041133] text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#60A5FA] focus:ring-2 focus:ring-[#3B82F6]/35"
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
              <span>{filteredItems.length}</span>
              <span className="text-sky-300/70">/ {currentItems.length}</span>
              <span className="hidden md:inline text-sky-300/80">players</span>
            </div>

            {/* Affordable Quick Filter */}
            <button
              type="button"
              onClick={() => setAffordableOnly((prev) => !prev)}
              aria-pressed={affordableOnly}
              className={`h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl border font-mono text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                affordableOnly
                  ? 'border-emerald-300 bg-emerald-500/25 text-emerald-100 shadow-[0_0_12px_rgba(16,185,129,0.25)]'
                  : 'border-[#2563EB]/45 bg-[#061844] text-sky-200 hover:text-white hover:border-[#60A5FA]/70'
              }`}
            >
              <Check className="w-3.5 h-3.5 text-emerald-300" />
              <span>Can Afford</span>
            </button>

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
              disabled={!hasActiveFilters && sortOrder === 'PRICE_ASC'}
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

          {/* FILTER BAR ROW 2: NON-OVERLAPPING POSITION + TIER CHIPS + FLUID SELECTS */}
          <div className="shrink-0 flex flex-wrap lg:flex-nowrap items-center gap-2">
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
                      className={`h-7 px-2 sm:px-2.5 rounded-lg font-display text-[11px] sm:text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#2563EB] text-white shadow-[0_0_10px_rgba(37,99,235,0.45)]'
                          : 'text-sky-200 hover:text-white hover:bg-[#0A225A]/70'
                      }`}
                    >
                      {btn.label}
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
                      className={`h-7 px-2 rounded-lg font-mono text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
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
            <div className="flex-1 min-w-0 grid grid-cols-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.92fr)_minmax(0,1.22fr)] gap-1.5">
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
                aria-label="Filter by Min Bid"
                value={priceFilter}
                onChange={(e) => setPriceFilter(e.target.value as PriceRangeFilter)}
                className="w-full min-w-0 h-8 px-2 rounded-xl border border-[#2563EB]/55 bg-[#041133] text-xs text-white focus:outline-none focus:border-[#60A5FA] cursor-pointer truncate"
              >
                <option value="ALL">Any Min Bid</option>
                <option value="UP_TO_50">Up to 50 Coins</option>
                <option value="UP_TO_100">Up to 100 Coins</option>
                <option value="UP_TO_200">Up to 200 Coins</option>
              </select>

              <select
                aria-label="Sort Players"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                className="w-full min-w-0 h-8 px-2 rounded-xl border border-[#2563EB]/55 bg-[#041133] text-xs text-white focus:outline-none focus:border-[#60A5FA] cursor-pointer truncate"
              >
                <option value="PRICE_ASC">Bid: Low to High</option>
                <option value="PRICE_DESC">Bid: High to Low</option>
                <option value="RATING_DESC">Highest OVR</option>
                <option value="NAME_ASC">Name A–Z</option>
              </select>
            </div>
          </div>

          {/* GENEROUS SMOOTH-SCROLLING PLAYER CARDS GRID */}
          <div className="relative flex-1 min-h-0 rounded-2xl border border-[#2563EB]/45 bg-[#020B24]/88 overflow-hidden">
            <div
              ref={scrollContainerRef}
              onScroll={(e) => {
                const top = e.currentTarget.scrollTop;
                const shouldShow = top > 220;
                if (shouldShow !== showBackToTop) {
                  setShowBackToTop(shouldShow);
                }
              }}
              className="absolute inset-0 overflow-y-auto overscroll-contain sb-market-scroll p-2.5 sm:p-3"
            >
              {filteredItems.length === 0 ? (
                <div className="h-full min-h-[200px] flex flex-col items-center justify-center gap-3 text-center px-4">
                  <Store className="w-10 h-10 text-sky-300/60" />
                  <p className="text-base text-sky-100/85 max-w-xl">
                    {activeTab === 'DISCARD' && discardMarket.length === 0
                      ? 'Open Discard is empty. Players that all opponents pass on during Discard Bidding appear here so you can bring them up for bid.'
                      : 'No footballers match your active search or filters.'}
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
                <>
                  <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-9 2xl:grid-cols-10 gap-2 sm:gap-2.5">
                    {renderedItems.map(({ source, player, price }) => {
                      const affordable = myCoins >= price;
                      const isHotTm = isSpecialPlayerTeammate(player, specialCard);
                      const isDup = isPlayerDuplicate(source, player);
                      const isSelected =
                        selectedListing?.player.athleteId === player.athleteId &&
                        selectedListing?.source === source;
                      const disabled = !affordable || isDup;
                      return (
                        <button
                          key={`${source}-${player.athleteId}`}
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            if (isSelected && isMyTurn && !disabled) {
                              onNominatePlayer(source, player.athleteId);
                              return;
                            }
                            setSelectedListing({ source, player, price });
                          }}
                          title={
                            !affordable
                              ? `Insufficient coins (Min ${price}C needed, you have ${myCoins}C)`
                              : isDup
                              ? 'Already active in match'
                              : isMyTurn
                              ? `Select ${player.name} to start bid at ${price}C (click again to start immediately)`
                              : `${player.name} — Min Bid ${price}C`
                          }
                          className={`group flex flex-col items-center gap-1 rounded-xl p-1.5 border transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                            disabled
                              ? 'border-white/10 bg-[#04102E]/60 opacity-50 cursor-not-allowed'
                              : isSelected
                              ? 'border-amber-300 bg-[#0D2E78] ring-2 ring-amber-300/90 -translate-y-0.5 shadow-[0_0_18px_rgba(250,204,21,0.35)] cursor-pointer'
                              : 'border-[#2563EB]/40 bg-[#061844]/75 hover:border-amber-300 hover:-translate-y-0.5 hover:bg-[#0A2464] cursor-pointer'
                          }`}
                        >
                          <div className="w-full">
                            <PlayerTradingCard
                              card={player}
                              hidePointsBadge
                              isTeammate={isHotTm}
                              disableInspect
                            />
                          </div>

                          {/* Compact Minimum Bid Coin Tag */}
                          <div
                            className={`w-full rounded-md border px-1.5 py-0.5 flex items-center justify-center gap-1 ${
                              isSelected
                                ? 'border-amber-300 bg-amber-400/20'
                                : 'border-amber-400/55 bg-[#030C24]'
                            }`}
                          >
                            <GoldenCoinIcon className="w-3 h-3" />
                            <span className="font-display text-xs sm:text-sm font-extrabold text-amber-300 tabular-nums leading-tight">
                              {price}
                            </span>
                            <span className="font-mono text-[9px] sm:text-[10px] font-bold text-amber-200/85 leading-tight">
                              {isDup ? 'OWNED' : affordable ? 'MIN' : 'LOW'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Progressive Batch Sentinel + Manual Load Fallback */}
                  {hasMoreItems && (
                    <div
                      ref={loadMoreSentinelRef}
                      className="pt-3 pb-1 flex items-center justify-center gap-3"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setVisibleLimit((prev) =>
                            Math.min(filteredItems.length, prev + RENDER_BATCH_STEP)
                          )
                        }
                        className="px-4 py-1.5 rounded-xl border border-[#3B82F6]/55 bg-[#061844] hover:bg-[#0D2E78] font-mono text-xs font-bold text-sky-200 cursor-pointer transition-colors"
                      >
                        Load more players ({filteredItems.length - renderedItems.length} remaining)
                      </button>
                    </div>
                  )}
                </>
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

          {/* COMPACT BOTTOM START-BID CONFIRMATION BAR */}
          <div className="shrink-0 rounded-2xl border border-[#3B82F6]/60 bg-[#051640] px-4 py-2 flex flex-wrap items-center justify-between gap-2.5">
            {selectedListing ? (
              <>
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="px-2.5 py-1 rounded-lg bg-[#0A2563] border border-[#3B82F6]/60 font-mono text-xs font-extrabold text-sky-200 shrink-0">
                    {selectedListing.player.position === 'ATK'
                      ? 'ATT'
                      : selectedListing.player.position}
                  </span>
                  <div className="min-w-0">
                    <div className="font-display text-base sm:text-lg font-extrabold text-white flex items-center gap-2 truncate">
                      <span className="truncate">{selectedListing.player.name}</span>
                      {isSpecialPlayerTeammate(selectedListing.player, specialCard) && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/25 border border-sky-300/60 font-mono text-[10px] font-bold text-sky-200 shrink-0">
                          <Sparkles className="w-3 h-3" />
                          HOT TEAMMATE
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-xs sm:text-sm text-sky-200/90 truncate">
                      {selectedListing.player.club} · {selectedListing.player.nationality} · Opening Bid{' '}
                      <strong className="text-amber-300 tabular-nums">
                        {selectedListing.price} Coins
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 ml-auto shrink-0">
                  {!isMyTurn && (
                    <span className="font-mono text-xs sm:text-sm font-bold text-amber-200">
                      Wait for Your Turn
                    </span>
                  )}
                  {!canAffordSelected && (
                    <span className="font-mono text-xs sm:text-sm font-bold text-rose-300">
                      Insufficient Coins
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={!canStartBid}
                    onClick={() => {
                      if (!selectedListing) return;
                      onNominatePlayer(selectedListing.source, selectedListing.player.athleteId);
                    }}
                    className="h-10 sm:h-11 px-6 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 text-slate-950 font-display text-sm sm:text-base font-black uppercase tracking-wider hover:brightness-105 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_6px_20px_rgba(250,204,21,0.32)] inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Gavel className="w-4 h-4" />
                    <span>Start Bid ({selectedListing.price} Coins)</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="w-full flex items-center justify-between gap-3">
                <span className="font-mono text-xs sm:text-sm text-sky-200/90 truncate">
                  {isMyTurn
                    ? 'Click any footballer above to nominate for auction — click again or press Start Bid.'
                    : 'Browsing pool — you can bring up a player for bid on your turn.'}
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-5 rounded-xl border border-[#3B82F6]/60 bg-[#0A225A] text-sm font-bold text-white hover:bg-[#12337E] cursor-pointer shrink-0"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
