import React, { useEffect, useMemo, useState } from 'react';
import {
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
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('PRICE_ASC');

  const [selectedListing, setSelectedListing] = useState<SelectedListingState | null>(null);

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
      return marketPlayers.map((m) => ({
        source: 'MARKET' as const,
        player: m.player,
        price: m.price,
      }));
    }
    return discardMarket.map((d) => ({
      source: 'DISCARD' as const,
      player: d.player,
      price: d.minPrice,
    }));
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
    const q = searchQuery.trim().toLowerCase();
    return currentItems
      .filter(({ player, price }) => {
        if (posFilter !== 'ALL' && player.position !== posFilter) return false;
        if (rarityFilter !== 'ALL' && getCardRarityKey(player) !== rarityFilter) return false;
        if (clubFilter !== 'ALL' && player.club !== clubFilter) return false;
        if (nationFilter !== 'ALL' && player.nationality !== nationFilter) return false;
        if (priceFilter === 'UP_TO_50' && price > 50) return false;
        if (priceFilter === 'UP_TO_100' && price > 100) return false;
        if (priceFilter === 'UP_TO_200' && price > 200) return false;
        if (teammatesOnly && !isSpecialPlayerTeammate(player, specialCard)) return false;
        if (q) {
          const hit =
            player.name.toLowerCase().includes(q) ||
            player.club.toLowerCase().includes(q) ||
            player.nationality.toLowerCase().includes(q);
          if (!hit) return false;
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
        className="relative z-10 sb-modal-panel-85 animate-overlay-pop rounded-2xl border-2 border-[#2563EB]/75 bg-gradient-to-b from-[#041235]/95 via-[#030E2B]/95 to-[#02081B]/98 text-white shadow-[0_28px_90px_rgba(0,0,0,0.92)]"
      >
        {/* TOP HEADER */}
        <header className="shrink-0 px-7 sm:px-8 py-4 border-b border-[#2563EB]/45 bg-gradient-to-r from-[#061844] via-[#08205A] to-[#061844] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-xl border border-[#3B82F6]/65 bg-[#0A2563] flex items-center justify-center text-amber-300 shrink-0 shadow">
              <Gavel className="w-7 h-7" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white truncate leading-tight">
                Pick a Player to Start Bidding
              </h2>
              <p className="font-mono text-sm sm:text-base text-sky-200/90 truncate mt-0.5">
                {isMyTurn
                  ? 'No direct purchase · Bring up any player at minimum bid — rivals get 10s each to raise or pass.'
                  : 'Viewing available players · Wait for your turn to bring up a player for bid.'}
              </p>
            </div>
          </div>

          {/* Center Tabs */}
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#2563EB]/55 bg-[#030D28] p-1.5">
            <button
              type="button"
              onClick={() => {
                setActiveTab('MARKET');
                setSelectedListing(null);
              }}
              className={`h-11 px-6 rounded-lg font-display text-base font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'MARKET'
                  ? 'bg-gradient-to-r from-[#2563EB] to-[#3B82F6] text-white shadow-[0_0_16px_rgba(37,99,235,0.45)]'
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
              className={`h-11 px-6 rounded-lg font-display text-base font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'DISCARD'
                  ? 'bg-gradient-to-r from-[#C8102E] to-[#E11D38] text-white shadow-[0_0_16px_rgba(225,29,56,0.45)]'
                  : 'text-sky-200 hover:text-white'
              }`}
            >
              Open Discard ({discardMarket.length})
            </button>
          </div>

          {/* Right Coin Balance + Close */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="inline-flex items-center gap-2.5 h-14 px-5 rounded-xl border border-amber-400/70 bg-gradient-to-r from-amber-500/20 via-yellow-500/12 to-amber-500/20 shadow-[0_0_18px_rgba(250,204,21,0.2)]">
              <GoldenCoinIcon className="w-7 h-7" />
              <div className="leading-none">
                <div className="font-mono text-xs font-bold uppercase tracking-wider text-amber-200/85">
                  Balance
                </div>
                <div className="font-display text-xl font-black text-amber-300 tabular-nums mt-0.5">
                  {myCoins.toLocaleString()} Coins
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Player Pool"
              className="w-12 h-12 rounded-xl border border-[#3B82F6]/60 bg-[#0A225A] text-white hover:bg-[#E11D38] hover:border-[#FB7185] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </header>

        {/* BODY: BROWSE POOL + STICKY START-BID FOOTER */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-5 sm:p-6 gap-4">
          {/* FILTER BAR ROW 1 */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {POSITION_BUTTONS.map((btn) => {
                const active = posFilter === btn.key;
                return (
                  <button
                    key={btn.key}
                    type="button"
                    onClick={() => setPosFilter(btn.key)}
                    className={`h-11 px-5 rounded-xl border font-display text-base font-extrabold transition-colors cursor-pointer ${
                      active
                        ? 'border-[#60A5FA] bg-[#2563EB] text-white shadow-[0_0_12px_rgba(37,99,235,0.45)]'
                        : 'border-[#2563EB]/45 bg-[#061844] text-sky-200 hover:text-white hover:border-[#60A5FA]/70'
                    }`}
                  >
                    {btn.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {RARITY_BUTTONS.map((btn) => {
                const active = rarityFilter === btn.key;
                return (
                  <button
                    key={btn.key}
                    type="button"
                    onClick={() => setRarityFilter(btn.key)}
                    className={`h-11 px-4 rounded-xl border font-mono text-sm font-bold transition-colors cursor-pointer ${
                      active
                        ? 'border-[#FB7185] bg-[#E11D38] text-white'
                        : 'border-[#2563EB]/40 bg-[#051438] text-slate-200 hover:border-[#3B82F6]'
                    }`}
                  >
                    {btn.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTeammatesOnly((prev) => !prev)}
                className={`h-11 px-4 rounded-xl border font-mono text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  teammatesOnly
                    ? 'border-sky-300 bg-sky-500/25 text-sky-100 shadow-[0_0_14px_rgba(56,189,248,0.3)]'
                    : 'border-[#2563EB]/45 bg-[#061844] text-sky-200 hover:text-white'
                }`}
              >
                <Flame className="w-4 h-4 text-amber-300" />
                <span>Hot Teammates</span>
              </button>

              <button
                type="button"
                onClick={handleResetFilters}
                title="Reset all filters"
                className="h-11 px-4 rounded-xl border border-white/15 bg-white/5 text-sm font-bold text-slate-200 hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* FILTER BAR ROW 2 */}
          <div className="shrink-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="relative sm:col-span-2 lg:col-span-4">
              <Search className="w-5 h-5 text-sky-300/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search player, club, or nation..."
                className="w-full h-12 pl-11 pr-4 rounded-xl border border-[#2563EB]/60 bg-[#041133] text-base text-white placeholder:text-slate-400 focus:outline-none focus:border-[#60A5FA]"
              />
            </div>

            <select
              aria-label="Filter by Club"
              value={clubFilter}
              onChange={(e) => setClubFilter(e.target.value)}
              className="lg:col-span-2 h-12 px-4 rounded-xl border border-[#2563EB]/55 bg-[#041133] text-base text-white focus:outline-none focus:border-[#60A5FA] cursor-pointer"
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
              className="lg:col-span-2 h-12 px-4 rounded-xl border border-[#2563EB]/55 bg-[#041133] text-base text-white focus:outline-none focus:border-[#60A5FA] cursor-pointer"
            >
              <option value="ALL">All Nationalities</option>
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
              className="lg:col-span-2 h-12 px-4 rounded-xl border border-[#2563EB]/55 bg-[#041133] text-base text-white focus:outline-none focus:border-[#60A5FA] cursor-pointer"
            >
              <option value="ALL">Any Min Bid</option>
              <option value="UP_TO_50">Up to 50 Coins</option>
              <option value="UP_TO_100">Up to 100 Coins</option>
              <option value="UP_TO_200">Up to 200 Coins (Elite)</option>
            </select>

            <select
              aria-label="Sort Players"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              className="lg:col-span-2 h-12 px-4 rounded-xl border border-[#2563EB]/55 bg-[#041133] text-base text-white focus:outline-none focus:border-[#60A5FA] cursor-pointer"
            >
              <option value="PRICE_ASC">Min Bid: Low to High</option>
              <option value="PRICE_DESC">Min Bid: High to Low</option>
              <option value="RATING_DESC">Highest OVR</option>
              <option value="NAME_ASC">Name A–Z</option>
            </select>
          </div>

          {/* PLAYER CARDS GRID */}
          <div className="flex-1 min-h-0 rounded-2xl border border-[#2563EB]/45 bg-[#020B24]/85 p-5 overflow-y-auto">
            {filteredItems.length === 0 ? (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center gap-4 text-center">
                <Store className="w-12 h-12 text-sky-300/60" />
                <p className="text-lg text-sky-100/85 max-w-xl">
                  {activeTab === 'DISCARD' && discardMarket.length === 0
                    ? 'Open Discard is empty. Players that all opponents pass on during Discard Bidding appear here so you can bring them up for bid.'
                    : 'No footballers match your active filters.'}
                </p>
                {(posFilter !== 'ALL' ||
                  rarityFilter !== 'ALL' ||
                  clubFilter !== 'ALL' ||
                  nationFilter !== 'ALL' ||
                  priceFilter !== 'ALL' ||
                  teammatesOnly ||
                  searchQuery) && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="px-6 py-3 rounded-xl border border-[#3B82F6]/60 bg-[#0A225A] text-base font-bold text-white hover:bg-[#12337E] cursor-pointer"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-4 sm:gap-5">
                {filteredItems.map(({ source, player, price }) => {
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
                      className={`group flex flex-col items-center gap-2.5 rounded-xl p-2.5 border transition-all ${
                        disabled
                          ? 'border-white/10 bg-[#04102E]/60 opacity-50 cursor-not-allowed'
                          : isSelected
                          ? 'border-amber-300 bg-[#0D2E78] ring-2 ring-amber-300/90 -translate-y-1 shadow-[0_0_24px_rgba(250,204,21,0.38)] cursor-pointer'
                          : 'border-[#2563EB]/40 bg-[#061844]/75 hover:border-amber-300 hover:-translate-y-1 hover:bg-[#0A2464] cursor-pointer'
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

                      {/* Minimum Bid Coin Pill Directly Below Card */}
                      <div
                        className={`w-full rounded-lg border px-2.5 py-1.5 flex items-center justify-center gap-1.5 ${
                          isSelected
                            ? 'border-amber-300 bg-amber-400/20'
                            : 'border-amber-400/55 bg-[#030C24]'
                        }`}
                      >
                        <GoldenCoinIcon className="w-4 h-4" />
                        <span className="font-display text-base font-extrabold text-amber-300 tabular-nums">
                          {price}
                        </span>
                        <span className="font-mono text-xs font-bold text-amber-200/85">
                          {isDup ? 'OWNED' : affordable ? 'MIN' : 'LOW'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* BOTTOM START-BID CONFIRMATION BAR */}
          <div className="shrink-0 rounded-2xl border-2 border-[#3B82F6]/65 bg-[#051640] px-6 py-4 flex flex-wrap items-center justify-between gap-4">
            {selectedListing ? (
              <>
                <div className="flex flex-wrap items-center gap-4 min-w-0">
                  <span className="px-3.5 py-1.5 rounded-lg bg-[#0A2563] border border-[#3B82F6]/60 font-mono text-sm font-extrabold text-sky-200">
                    {selectedListing.player.position === 'ATK' ? 'ATT' : selectedListing.player.position}
                  </span>
                  <div className="min-w-0">
                    <div className="font-display text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2.5 flex-wrap">
                      <span>{selectedListing.player.name}</span>
                      {isSpecialPlayerTeammate(selectedListing.player, specialCard) && (
                        <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded bg-sky-500/25 border border-sky-300/60 font-mono text-xs font-bold text-sky-200">
                          <Sparkles className="w-4 h-4" />
                          HOT TEAMMATE
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-sm sm:text-base text-sky-200/90 mt-0.5">
                      {selectedListing.player.club} · {selectedListing.player.nationality} · Opening Bid{' '}
                      <strong className="text-amber-300">{selectedListing.price} Coins</strong>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3.5 ml-auto">
                  {!isMyTurn && (
                    <span className="font-mono text-base font-bold text-amber-200">
                      Wait for Your Turn
                    </span>
                  )}
                  {!canAffordSelected && (
                    <span className="font-mono text-base font-bold text-rose-300">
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
                    className="h-14 px-9 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 text-slate-950 font-display text-lg font-black uppercase tracking-wider hover:brightness-105 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_6px_22px_rgba(250,204,21,0.35)] inline-flex items-center gap-2.5 whitespace-nowrap"
                  >
                    <Gavel className="w-5 h-5" />
                    <span>Start Bid ({selectedListing.price} Coins)</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="w-full flex items-center justify-between gap-4">
                <span className="font-mono text-base text-sky-200/90">
                  {isMyTurn
                    ? 'Click any footballer above to bring them up to the Bidding Section at their minimum bid.'
                    : 'Browsing pool — you can bring up a player for bid on your turn.'}
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-11 px-6 rounded-xl border border-[#3B82F6]/60 bg-[#0A225A] text-base font-bold text-white hover:bg-[#12337E] cursor-pointer"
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
