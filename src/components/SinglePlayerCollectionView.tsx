import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Lock,
  RotateCcw,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { StadiumBackdropLayer } from './StadiumBackdropLayer';
import {
  GAME_MODE_LEAGUES,
  POWER_CARD_PLACEHOLDERS,
  getLeagueCatalog,
  normalizeDomesticLeague,
  type PlayerCard,
  type Position,
  type PowerCardKind,
} from '../data/gddData';
import {
  MAX_EQUIPPED_POWERS,
  POWER_CARD_UNLOCK_LEVEL,
  SPECIAL_EDITION_CARDS,
  type SpecialEditionCardDef,
  type SpecialEditionCategory,
} from '../data/singlePlayerData';
import {
  SinglePlayerState,
  loadSinglePlayerState,
  subscribeSinglePlayerState,
  toggleEquipPowerCard,
  type CollectedCardEntry,
} from '../utils/singlePlayerProgression';
import type { GameSettings } from '../utils/gameSettings';
import { playCardPlace } from '../utils/soundFx';
import { PlayerTradingCard } from './PlayerTradingCard';
import { PowerTradingCard } from './PowerTradingCard';

export type CollectionCategoryTab = 'PLAYER' | 'POWER' | 'SUPER';

interface SinglePlayerCollectionViewProps {
  settings: GameSettings;
  initialCategory?: CollectionCategoryTab;
  onBack: () => void;
  onOpenExchange: () => void;
}

const COLLECTION_STADIUM_BG = '/assets/aistudio/image_c83a11fa.png';
const PAGE_SIZE = 10;

const AMBIENT_MOTES = [
  { left: '8%', top: '78%', size: 3, delay: '0s', duration: '7.4s', tone: 'gold' },
  { left: '24%', top: '86%', size: 2.5, delay: '1.5s', duration: '8.6s', tone: 'mint' },
  { left: '43%', top: '80%', size: 3, delay: '3.0s', duration: '7.0s', tone: 'gold' },
  { left: '62%', top: '88%', size: 2.5, delay: '0.8s', duration: '8.4s', tone: 'mint' },
  { left: '79%', top: '76%', size: 3, delay: '2.2s', duration: '7.8s', tone: 'mint' },
  { left: '92%', top: '82%', size: 3, delay: '3.8s', duration: '8.2s', tone: 'gold' },
] as const;

type RankFilterKey = 'ALL' | 'LEGEND' | 'ELITE' | 'GOLD' | 'SILVER' | 'BRONZE';
type OwnershipFilterKey = 'ALL' | 'OWNED' | 'NOT_OWNED';
type PowerFilterKey = 'ALL' | 'UNLOCKED' | 'EQUIPPED' | 'LOCKED';

function getCardRankKey(card: PlayerCard): Exclude<RankFilterKey, 'ALL'> {
  if (card.tier === 'LEGEND') return 'LEGEND';
  if (card.tier === 'GOLDEN' && card.points >= 7) return 'ELITE';
  if (card.tier === 'GOLDEN') return 'GOLD';
  if (card.tier === 'SILVER') return 'SILVER';
  return 'BRONZE';
}

function getCardRankLabel(card: PlayerCard): string {
  const rank = getCardRankKey(card);
  if (rank === 'LEGEND') return 'Legend';
  if (rank === 'ELITE') return 'Elite';
  if (rank === 'GOLD') return 'Gold';
  if (rank === 'SILVER') return 'Silver';
  return 'Bronze';
}

function getDisplayShortName(fullName: string): string {
  const trimmed = fullName.trim();
  const parts = trimmed.split(/\s+/);
  if (parts.length <= 1) return trimmed.toUpperCase();
  const last = parts[parts.length - 1];
  if (last.length <= 2 && parts.length >= 2) {
    return `${parts[parts.length - 2]} ${last}`.toUpperCase();
  }
  return last.toUpperCase();
}

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="relative w-full">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-9 sm:h-10 appearance-none rounded-xl border border-[#2563EB]/45 bg-[#041033]/92 hover:border-[#3B82F6] focus:border-[#E11D38] focus:outline-none pl-3 pr-8 text-xs sm:text-[13px] font-medium text-[#E2ECFF] transition-colors cursor-pointer truncate"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-[#051438] text-[#EDF3FF]">
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none w-3.5 h-3.5 text-[#93C5FD] absolute right-2.5 top-1/2 -translate-y-1/2"
      />
    </div>
  );
}

interface LockedCardInspect {
  title: string;
  subtitle: string;
  details: { label: string; value: string }[];
  unlockHint: string;
  accent: 'mint' | 'gold';
}

export const SinglePlayerCollectionView: React.FC<SinglePlayerCollectionViewProps> = ({
  settings,
  initialCategory = 'PLAYER',
  onBack,
  onOpenExchange,
}) => {
  const [spState, setSpState] = useState<SinglePlayerState>(() => loadSinglePlayerState());
  const [categoryTab, setCategoryTab] = useState<CollectionCategoryTab>(initialCategory);

  // Player Cards filters (exact 6 dropdowns matching reference layout)
  const [leagueFilter, setLeagueFilter] = useState<string>('ALL');
  const [clubFilter, setClubFilter] = useState<string>('ALL');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [rankFilter, setRankFilter] = useState<RankFilterKey>('ALL');
  const [positionFilter, setPositionFilter] = useState<'ALL' | Position>('ALL');
  const [ownershipFilter, setOwnershipFilter] = useState<OwnershipFilterKey>('ALL');

  // Power & Super filters
  const [powerFilter, setPowerFilter] = useState<PowerFilterKey>('ALL');
  const [superCategoryFilter, setSuperCategoryFilter] = useState<'ALL' | SpecialEditionCategory>('ALL');
  const [superOwnershipFilter, setSuperOwnershipFilter] = useState<OwnershipFilterKey>('ALL');
  const [superPositionFilter, setSuperPositionFilter] = useState<'ALL' | Position>('ALL');

  const [page, setPage] = useState<number>(1);
  const [notice, setNotice] = useState<{ text: string; tone: 'blue' | 'amber' } | null>(null);
  const [lockedInspect, setLockedInspect] = useState<LockedCardInspect | null>(null);

  useEffect(() => {
    return subscribeSinglePlayerState(setSpState);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 2800);
    return () => window.clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    if (!lockedInspect) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLockedInspect(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lockedInspect]);

  // Build deduplicated master player catalog
  const playerCatalog = useMemo(() => {
    const raw = getLeagueCatalog('World League', true);
    const seen = new Map<string, PlayerCard>();
    for (const card of raw) {
      if (!seen.has(card.athleteId)) {
        seen.set(card.athleteId, card);
      }
    }
    return Array.from(seen.values());
  }, []);

  // Map owned entries by athleteId
  const ownedByAthleteId = useMemo(() => {
    const map = new Map<string, CollectedCardEntry>();
    for (const entry of Object.values(spState.collection)) {
      map.set(entry.card.athleteId, entry);
    }
    return map;
  }, [spState.collection]);

  // Dynamic filter dropdown options for Player Cards
  const leagueOptions = useMemo(() => {
    const names = GAME_MODE_LEAGUES.map((l) => l.name);
    return [
      { value: 'ALL', label: 'All Leagues' },
      ...names.map((name) => ({ value: name, label: name })),
    ];
  }, []);

  const clubOptions = useMemo(() => {
    const clubs = new Set<string>();
    for (const c of playerCatalog) {
      if (leagueFilter !== 'ALL') {
        const matchLeague =
          leagueFilter === 'World League'
            ? true
            : leagueFilter === 'Champions League'
            ? c.isChampionsLeague
            : normalizeDomesticLeague(c.domesticLeague) === leagueFilter;
        if (!matchLeague) continue;
      }
      if (c.club) clubs.add(c.club);
    }
    const sorted = Array.from(clubs).sort((a, b) => a.localeCompare(b));
    return [{ value: 'ALL', label: 'All Clubs' }, ...sorted.map((c) => ({ value: c, label: c }))];
  }, [playerCatalog, leagueFilter]);

  const countryOptions = useMemo(() => {
    const nations = new Set<string>();
    for (const c of playerCatalog) {
      if (c.nationality) nations.add(c.nationality);
    }
    const sorted = Array.from(nations).sort((a, b) => a.localeCompare(b));
    return [
      { value: 'ALL', label: 'All Countries' },
      ...sorted.map((n) => ({ value: n, label: n })),
    ];
  }, [playerCatalog]);

  // Reset club filter if league changed and club no longer exists in options
  useEffect(() => {
    if (clubFilter !== 'ALL' && !clubOptions.some((o) => o.value === clubFilter)) {
      setClubFilter('ALL');
    }
  }, [clubFilter, clubOptions]);

  // Player Cards filtered + sorted (Owned first by points/rating, then Locked by points/rating)
  const filteredPlayerItems = useMemo(() => {
    const items: { card: PlayerCard; ownedEntry: CollectedCardEntry | null }[] = [];
    for (const card of playerCatalog) {
      const ownedEntry = ownedByAthleteId.get(card.athleteId) ?? null;

      if (ownershipFilter === 'OWNED' && !ownedEntry) continue;
      if (ownershipFilter === 'NOT_OWNED' && ownedEntry) continue;

      if (leagueFilter !== 'ALL') {
        const matchLeague =
          leagueFilter === 'World League'
            ? true
            : leagueFilter === 'Champions League'
            ? card.isChampionsLeague
            : normalizeDomesticLeague(card.domesticLeague) === leagueFilter;
        if (!matchLeague) continue;
      }

      if (clubFilter !== 'ALL' && card.club !== clubFilter) continue;
      if (countryFilter !== 'ALL' && card.nationality !== countryFilter) continue;
      if (positionFilter !== 'ALL' && card.position !== positionFilter) continue;
      if (rankFilter !== 'ALL' && getCardRankKey(card) !== rankFilter) continue;

      items.push({ card, ownedEntry });
    }

    items.sort((a, b) => {
      const aOwned = a.ownedEntry ? 1 : 0;
      const bOwned = b.ownedEntry ? 1 : 0;
      if (aOwned !== bOwned) return bOwned - aOwned;
      if (a.card.points !== b.card.points) return b.card.points - a.card.points;
      if (a.card.fifaRating !== b.card.fifaRating) return b.card.fifaRating - a.card.fifaRating;
      return a.card.name.localeCompare(b.card.name);
    });

    return items;
  }, [
    playerCatalog,
    ownedByAthleteId,
    leagueFilter,
    clubFilter,
    countryFilter,
    rankFilter,
    positionFilter,
    ownershipFilter,
  ]);

  // Power Cards filtered + sorted (Unlocked first)
  const filteredPowerItems = useMemo(() => {
    return POWER_CARD_PLACEHOLDERS.map((spec) => ({
      spec,
      unlocked: spState.unlockedPowerCards.includes(spec.kind),
      equipped: spState.equippedPowerCards.includes(spec.kind),
      unlockMeta: POWER_CARD_UNLOCK_LEVEL[spec.kind],
    }))
      .filter((item) => {
        if (powerFilter === 'UNLOCKED' && !item.unlocked) return false;
        if (powerFilter === 'EQUIPPED' && !item.equipped) return false;
        if (powerFilter === 'LOCKED' && item.unlocked) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.equipped !== b.equipped) return a.equipped ? -1 : 1;
        if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
        return a.unlockMeta.level - b.unlockMeta.level;
      });
  }, [spState.unlockedPowerCards, spState.equippedPowerCards, powerFilter]);

  // Super Cards (Special Editions) filtered + sorted (Owned first)
  const superCategoryOptions = useMemo(() => {
    const cats = Array.from(new Set(SPECIAL_EDITION_CARDS.map((s) => s.category)));
    return [
      { value: 'ALL', label: 'All Editions' },
      ...cats.map((c) => ({ value: c, label: c })),
    ];
  }, []);

  const filteredSuperItems = useMemo(() => {
    return SPECIAL_EDITION_CARDS.map((def) => ({
      def,
      ownedEntry: ownedByAthleteId.get(def.card.athleteId) ?? null,
    }))
      .filter(({ def, ownedEntry }) => {
        if (superOwnershipFilter === 'OWNED' && !ownedEntry) return false;
        if (superOwnershipFilter === 'NOT_OWNED' && ownedEntry) return false;
        if (superCategoryFilter !== 'ALL' && def.category !== superCategoryFilter) return false;
        if (superPositionFilter !== 'ALL' && def.card.position !== superPositionFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const aOwned = a.ownedEntry ? 1 : 0;
        const bOwned = b.ownedEntry ? 1 : 0;
        if (aOwned !== bOwned) return bOwned - aOwned;
        if (a.def.card.fifaRating !== b.def.card.fifaRating) {
          return b.def.card.fifaRating - a.def.card.fifaRating;
        }
        return a.def.card.name.localeCompare(b.def.card.name);
      });
  }, [ownedByAthleteId, superCategoryFilter, superOwnershipFilter, superPositionFilter]);

  // Counts for top-right fraction badge
  const ownedRegularCount = useMemo(
    () => playerCatalog.filter((c) => ownedByAthleteId.has(c.athleteId)).length,
    [playerCatalog, ownedByAthleteId]
  );
  const ownedSuperCount = useMemo(
    () => SPECIAL_EDITION_CARDS.filter((s) => ownedByAthleteId.has(s.card.athleteId)).length,
    [ownedByAthleteId]
  );

  const headerFraction = useMemo(() => {
    if (categoryTab === 'POWER') {
      return { owned: spState.unlockedPowerCards.length, total: POWER_CARD_PLACEHOLDERS.length };
    }
    if (categoryTab === 'SUPER') {
      return { owned: ownedSuperCount, total: SPECIAL_EDITION_CARDS.length };
    }
    return { owned: ownedRegularCount, total: playerCatalog.length };
  }, [
    categoryTab,
    spState.unlockedPowerCards.length,
    ownedSuperCount,
    ownedRegularCount,
    playerCatalog.length,
  ]);

  // Reset page whenever category or filters change
  useEffect(() => {
    setPage(1);
  }, [
    categoryTab,
    leagueFilter,
    clubFilter,
    countryFilter,
    rankFilter,
    positionFilter,
    ownershipFilter,
    powerFilter,
    superCategoryFilter,
    superOwnershipFilter,
    superPositionFilter,
  ]);

  const activeTotalItems =
    categoryTab === 'PLAYER'
      ? filteredPlayerItems.length
      : categoryTab === 'POWER'
      ? filteredPowerItems.length
      : filteredSuperItems.length;

  const totalPages = Math.max(1, Math.ceil(activeTotalItems / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;

  const pagePlayerItems = useMemo(
    () => filteredPlayerItems.slice(pageStart, pageStart + PAGE_SIZE),
    [filteredPlayerItems, pageStart]
  );
  const pagePowerItems = useMemo(
    () => filteredPowerItems.slice(pageStart, pageStart + PAGE_SIZE),
    [filteredPowerItems, pageStart]
  );
  const pageSuperItems = useMemo(
    () => filteredSuperItems.slice(pageStart, pageStart + PAGE_SIZE),
    [filteredSuperItems, pageStart]
  );

  const hasActiveFilters =
    categoryTab === 'PLAYER'
      ? leagueFilter !== 'ALL' ||
        clubFilter !== 'ALL' ||
        countryFilter !== 'ALL' ||
        rankFilter !== 'ALL' ||
        positionFilter !== 'ALL' ||
        ownershipFilter !== 'ALL'
      : categoryTab === 'POWER'
      ? powerFilter !== 'ALL'
      : superCategoryFilter !== 'ALL' ||
        superOwnershipFilter !== 'ALL' ||
        superPositionFilter !== 'ALL';

  const handleResetFilters = () => {
    playCardPlace(settings.soundEnabled);
    if (categoryTab === 'PLAYER') {
      setLeagueFilter('ALL');
      setClubFilter('ALL');
      setCountryFilter('ALL');
      setRankFilter('ALL');
      setPositionFilter('ALL');
      setOwnershipFilter('ALL');
    } else if (categoryTab === 'POWER') {
      setPowerFilter('ALL');
    } else {
      setSuperCategoryFilter('ALL');
      setSuperOwnershipFilter('ALL');
      setSuperPositionFilter('ALL');
    }
  };

  const handleTogglePowerEquip = (kind: PowerCardKind) => {
    const res = toggleEquipPowerCard(kind);
    if (res.error) {
      setNotice({ text: res.error, tone: 'amber' });
    } else {
      playCardPlace(settings.soundEnabled);
    }
  };

  const handleInspectLockedPlayer = (card: PlayerCard) => {
    playCardPlace(settings.soundEnabled);
    setLockedInspect({
      title: card.name,
      subtitle: `${getCardRankLabel(card)} · ${card.fc27Position || card.position} · OVR ${card.fifaRating}`,
      details: [
        { label: 'Club', value: card.club },
        { label: 'League', value: normalizeDomesticLeague(card.domesticLeague) },
        { label: 'Country', value: card.nationality },
        { label: 'Match Points', value: `${card.points} PTS` },
      ],
      unlockHint:
        'Win Single Player matches featuring this player as the Hot Player Card, or earn cards through Daily Bonus & Weekly Rewards.',
      accent: 'mint',
    });
  };

  const handleInspectLockedSuper = (def: SpecialEditionCardDef) => {
    playCardPlace(settings.soundEnabled);
    setLockedInspect({
      title: def.card.name,
      subtitle: `${def.editionLabel} · ${def.card.fc27Position || def.card.position} · OVR ${def.card.fifaRating}`,
      details: [
        { label: 'Edition', value: def.category },
        { label: 'Club', value: def.card.club },
        { label: 'Country', value: def.card.nationality },
        { label: 'Match Points', value: '10 PTS (Legend)' },
      ],
      unlockHint:
        'Unlock exclusive Super Cards via the Card Exchange Center, Level Milestones, or Club & Country collection rewards.',
      accent: 'gold',
    });
  };

  return (
    <div className="relative w-full h-full flex-1 min-h-0 flex flex-col bg-[#020B24] text-[#EDF3FF] overflow-hidden">
      {/* LAYER 1: Atmospheric Night Stadium Pitch Backdrop + Animated Floodlights + Pitch Geometry */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <img
          src={COLLECTION_STADIUM_BG}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center opacity-35 brightness-[0.6] saturate-125 scale-[1.04]"
        />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_15%,rgba(37,99,235,0.28)_0%,rgba(4,16,51,0.92)_56%,rgba(2,11,36,0.98)_100%)]" />

        {/* Subtle Tactical Pitch Lines */}
        <svg
          viewBox="0 0 1200 720"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full opacity-[0.06]"
        >
          <g fill="none" stroke="#60A5FA" strokeWidth="1.2">
            <rect x="64" y="44" width="1072" height="632" rx="18" />
            <line x1="600" y1="44" x2="600" y2="676" />
            <circle cx="600" cy="360" r="118" />
            <circle cx="600" cy="360" r="5" fill="#60A5FA" />
            <rect x="64" y="210" width="132" height="300" />
            <rect x="1004" y="210" width="132" height="300" />
          </g>
        </svg>

        {/* Stadium Floodlight Beams */}
        <div className="sb-stadium-beam-left absolute -top-28 left-[5%] w-[420px] h-[520px] bg-[radial-gradient(ellipse_at_top,rgba(225,29,56,0.24)_0%,rgba(225,29,56,0.05)_48%,transparent_76%)] blur-2xl" />
        <div className="sb-stadium-beam-right absolute -top-28 right-[5%] w-[420px] h-[520px] bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.26)_0%,rgba(59,130,246,0.05)_48%,transparent_76%)] blur-2xl" />

        {/* Ambient Dust Motes */}
        {AMBIENT_MOTES.map((m, idx) => (
          <span
            key={idx}
            className={`sb-stadium-mote absolute rounded-full ${
              m.tone === 'gold'
                ? 'bg-[#FDA4AF] shadow-[0_0_8px_rgba(253,164,175,0.85)]'
                : 'bg-[#60A5FA] shadow-[0_0_8px_rgba(96,165,250,0.85)]'
            }`}
            style={{
              left: m.left,
              top: m.top,
              width: `${m.size}px`,
              height: `${m.size}px`,
              animationDelay: m.delay,
              animationDuration: m.duration,
            }}
          />
        ))}
      </div>

      {/* LAYER 2: Main Content Frame */}
      <div className="relative z-10 flex-1 min-h-0 sb-adaptive-scroll px-3 sm:px-5 lg:px-7 py-2.5 sm:py-4 flex flex-col">
        <div className="w-full max-w-[1220px] mx-auto flex-1 flex flex-col gap-2.5 sm:gap-3.5">
          {/* TOP BAR: Clean Back (No Game Name) | CARD COLLECTION | OWNED / TOTAL */}
          <header className="sb-challenge-panel-enter relative shrink-0 h-11 sm:h-13 rounded-2xl border border-[#2563EB]/45 bg-[#051438]/88 backdrop-blur-xl px-3 sm:px-5 grid grid-cols-3 items-center shadow-[0_14px_34px_rgba(0,0,0,0.48)] overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#3B82F6]/70 to-transparent"
            />

            <div className="flex items-center justify-start">
              <button
                type="button"
                onClick={() => {
                  playCardPlace(settings.soundEnabled);
                  onBack();
                }}
                aria-label="Back to Single Player menu"
                className="group inline-flex items-center gap-1 h-9 px-3 -ml-1.5 rounded-xl border border-transparent hover:border-white/15 text-sm font-display font-bold text-[#DCE8FF] hover:text-white hover:bg-white/10 transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5" />
                <span>Back</span>
              </button>
            </div>

            <div className="flex items-center justify-center gap-2 sm:gap-2.5">
              <span
                aria-hidden="true"
                className="hidden sm:inline-block w-1.5 h-1.5 rotate-45 bg-[#E11D38]/90 shadow-[0_0_8px_rgba(225,29,56,0.75)]"
              />
              <h1 className="text-center font-display text-sm sm:text-xl font-extrabold uppercase tracking-[0.09em] bg-gradient-to-b from-[#FFF3B4] via-[#ECC953] to-[#C99B2A] bg-clip-text text-transparent leading-none whitespace-nowrap drop-shadow-[0_2px_10px_rgba(236,201,83,0.28)]">
                Card Collection
              </h1>
              <span
                aria-hidden="true"
                className="hidden sm:inline-block w-1.5 h-1.5 rotate-45 bg-[#3B82F6]/90 shadow-[0_0_8px_rgba(59,130,246,0.75)]"
              />
            </div>

            <div className="flex items-center justify-end">
              <span className="font-mono text-xs sm:text-sm font-bold text-[#BFDBFE] tabular-nums whitespace-nowrap">
                {headerFraction.owned} / {headerFraction.total}
              </span>
            </div>
          </header>

          {/* SECOND ROW: CATEGORY TABS (LEFT) + CARD EXCHANGE BUTTON (RIGHT) */}
          <div
            className="sb-challenge-panel-enter shrink-0 flex flex-wrap items-center justify-between gap-2"
            style={{ animationDelay: '50ms' }}
          >
            <div
              role="tablist"
              aria-label="Card collection categories"
              className="flex items-center gap-2 overflow-x-auto"
            >
              {(
                [
                  { id: 'PLAYER', label: 'Player Cards' },
                  { id: 'POWER', label: 'Power Cards' },
                  { id: 'SUPER', label: 'Super Cards' },
                ] as const
              ).map((tab) => {
                const active = categoryTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    onClick={() => {
                      playCardPlace(settings.soundEnabled);
                      setCategoryTab(tab.id);
                    }}
                    className={`h-9 sm:h-10 px-4 sm:px-6 rounded-xl border font-display text-xs sm:text-sm font-bold tracking-wide transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-[#E11D38] bg-gradient-to-b from-[#E11D38] to-[#A10D24] text-white shadow-[0_8px_20px_rgba(200,16,46,0.45),inset_0_1px_0_rgba(255,210,220,0.28)]'
                        : 'border-[#2563EB]/45 bg-[#051438]/88 text-[#BFDBFE] hover:text-white hover:border-[#3B82F6] hover:bg-[#081F56]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                playCardPlace(settings.soundEnabled);
                onOpenExchange();
              }}
              className="group inline-flex items-center justify-center gap-2 h-9 sm:h-10 px-4 sm:px-5 rounded-xl border border-[#2563EB]/55 bg-[#081F56]/90 hover:border-[#E11D38]/75 hover:bg-[#0B2D78] text-[#E2ECFF] hover:text-white font-display text-xs sm:text-[13px] font-bold uppercase tracking-[0.07em] transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-[0_8px_20px_rgba(0,0,0,0.3)]"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#60A5FA] group-hover:text-rose-400 transition-colors shrink-0" />
              <span>Card Exchange</span>
            </button>
          </div>

          {/* Optional Feedback Notice */}
          {notice && (
            <div
              className={`animate-toast-slide shrink-0 rounded-xl border px-4 py-2 text-xs font-semibold flex items-center justify-between gap-3 backdrop-blur-md ${
                notice.tone === 'blue'
                  ? 'border-blue-400/55 bg-blue-950/92 text-blue-100'
                  : 'border-[#ECC953]/55 bg-[#352C12]/92 text-[#FAF0C8]'
              }`}
            >
              <span className="truncate">{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-white/75 hover:text-white font-bold cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* MAIN WORKSPACE: LEFT FILTERS SIDEBAR + RIGHT 5-COLUMN CARD GRID */}
          <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-3 sm:gap-4 items-stretch">
            {/* LEFT FILTERS PANEL */}
            <aside
              aria-label="Collection filters"
              className="sb-challenge-panel-enter relative w-full md:w-[205px] lg:w-[232px] shrink-0 rounded-2xl border border-[#2563EB]/45 bg-[#051438]/88 backdrop-blur-xl p-3.5 sm:p-4 shadow-[0_18px_42px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(96,165,250,0.08)] flex flex-col gap-3"
              style={{ animationDelay: '90ms' }}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm sm:text-[15px] font-extrabold uppercase tracking-[0.07em] text-white">
                  Filters
                </h2>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#60A5FA] hover:text-white transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              {categoryTab === 'PLAYER' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-1 gap-2 sm:gap-2.5">
                  <SelectField
                    label="Filter by League"
                    value={leagueFilter}
                    onChange={setLeagueFilter}
                    options={leagueOptions}
                  />
                  <SelectField
                    label="Filter by Club"
                    value={clubFilter}
                    onChange={setClubFilter}
                    options={clubOptions}
                  />
                  <SelectField
                    label="Filter by Country"
                    value={countryFilter}
                    onChange={setCountryFilter}
                    options={countryOptions}
                  />
                  <SelectField
                    label="Filter by Rank"
                    value={rankFilter}
                    onChange={(v) => setRankFilter(v as RankFilterKey)}
                    options={[
                      { value: 'ALL', label: 'All Ranks' },
                      { value: 'LEGEND', label: 'Legend (10P)' },
                      { value: 'ELITE', label: 'Elite (7P)' },
                      { value: 'GOLD', label: 'Gold (5P)' },
                      { value: 'SILVER', label: 'Silver (3P)' },
                      { value: 'BRONZE', label: 'Bronze (2P)' },
                    ]}
                  />
                  <SelectField
                    label="Filter by Position"
                    value={positionFilter}
                    onChange={(v) => setPositionFilter(v as 'ALL' | Position)}
                    options={[
                      { value: 'ALL', label: 'All Positions' },
                      { value: 'GK', label: 'Goalkeeper (GK)' },
                      { value: 'DEF', label: 'Defender (DEF)' },
                      { value: 'MID', label: 'Midfielder (MID)' },
                      { value: 'ATK', label: 'Attacker (ATK)' },
                    ]}
                  />
                  <SelectField
                    label="Filter by Ownership"
                    value={ownershipFilter}
                    onChange={(v) => setOwnershipFilter(v as OwnershipFilterKey)}
                    options={[
                      { value: 'ALL', label: 'All Cards' },
                      { value: 'OWNED', label: 'Owned Cards' },
                      { value: 'NOT_OWNED', label: 'Not Owned' },
                    ]}
                  />
                </div>
              )}

              {categoryTab === 'POWER' && (
                <div className="space-y-3">
                  <SelectField
                    label="Filter Power Cards"
                    value={powerFilter}
                    onChange={(v) => setPowerFilter(v as PowerFilterKey)}
                    options={[
                      { value: 'ALL', label: 'All Power Cards' },
                      { value: 'UNLOCKED', label: 'Unlocked Only' },
                      { value: 'EQUIPPED', label: 'Equipped in XI' },
                      { value: 'LOCKED', label: 'Locked Only' },
                    ]}
                  />

                  <div className="rounded-xl border border-[#2563EB]/45 bg-[#041033]/85 p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-display font-bold text-[#E2ECFF]">
                      <span className="inline-flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-[#ECC953]" />
                        Active Loadout
                      </span>
                      <span className="font-mono text-[#60A5FA] tabular-nums">
                        {spState.equippedPowerCards.length} / {MAX_EQUIPPED_POWERS}
                      </span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-[#93C5FD]">
                      Tap any unlocked Power Card to equip or unequip it for your next Single Player
                      match.
                    </p>
                  </div>
                </div>
              )}

              {categoryTab === 'SUPER' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-1 gap-2 sm:gap-2.5">
                  <SelectField
                    label="Filter by Edition"
                    value={superCategoryFilter}
                    onChange={(v) => setSuperCategoryFilter(v as 'ALL' | SpecialEditionCategory)}
                    options={superCategoryOptions}
                  />
                  <SelectField
                    label="Filter by Position"
                    value={superPositionFilter}
                    onChange={(v) => setSuperPositionFilter(v as 'ALL' | Position)}
                    options={[
                      { value: 'ALL', label: 'All Positions' },
                      { value: 'GK', label: 'Goalkeeper (GK)' },
                      { value: 'DEF', label: 'Defender (DEF)' },
                      { value: 'MID', label: 'Midfielder (MID)' },
                      { value: 'ATK', label: 'Attacker (ATK)' },
                    ]}
                  />
                  <SelectField
                    label="Filter by Ownership"
                    value={superOwnershipFilter}
                    onChange={(v) => setSuperOwnershipFilter(v as OwnershipFilterKey)}
                    options={[
                      { value: 'ALL', label: 'All Super Cards' },
                      { value: 'OWNED', label: 'Owned Cards' },
                      { value: 'NOT_OWNED', label: 'Not Owned' },
                    ]}
                  />
                </div>
              )}

              {/* Subtle bottom summary inside sidebar on desktop */}
              <div className="hidden md:flex mt-auto pt-3 border-t border-[#2563EB]/30 items-center justify-between text-[11px] font-mono text-[#93C5FD] tabular-nums">
                <span>Showing</span>
                <span className="text-[#E2ECFF] font-bold">{activeTotalItems} cards</span>
              </div>
            </aside>

            {/* RIGHT CARD GRID + PAGINATION */}
            <section className="flex-1 min-w-0 flex flex-col justify-between gap-3">
              {activeTotalItems === 0 ? (
                <div className="flex-1 min-h-[260px] rounded-2xl border border-[#2563EB]/45 bg-[#051438]/75 backdrop-blur-md flex flex-col items-center justify-center text-center p-6 gap-3">
                  <Sparkles className="w-7 h-7 text-[#60A5FA]/80" />
                  <div className="space-y-1">
                    <div className="font-display text-base font-bold text-white">
                      No matching cards found
                    </div>
                    <p className="text-xs text-[#93C5FD] max-w-xs">
                      Try clearing one or more filters to browse the full SquadBreak card catalog.
                    </p>
                  </div>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="h-9 px-4 rounded-xl border border-[#3B82F6] bg-[#1D4ED8] hover:bg-[#2563EB] text-xs font-display font-bold text-white cursor-pointer transition-colors"
                    >
                      Reset Filters
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 sm:gap-3 lg:gap-3.5">
                  {/* PLAYER CARDS TAB */}
                  {categoryTab === 'PLAYER' &&
                    pagePlayerItems.map(({ card, ownedEntry }, idx) =>
                      ownedEntry ? (
                        <div
                          key={card.variantId || card.athleteId}
                          style={{ animationDelay: `${idx * 30}ms` }}
                          className="sb-challenge-card-enter flex flex-col items-center gap-1.5"
                        >
                          <div className="w-full max-w-[178px] drop-shadow-[0_12px_22px_rgba(0,0,0,0.45)] transition-transform duration-200 hover:-translate-y-1">
                            <PlayerTradingCard card={card} />
                          </div>
                          <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#93C5FD] tabular-nums">
                            OWNED × {ownedEntry.count}
                          </div>
                        </div>
                      ) : (
                        <button
                          key={card.variantId || card.athleteId}
                          type="button"
                          onClick={() => handleInspectLockedPlayer(card)}
                          style={{ animationDelay: `${idx * 30}ms` }}
                          className="sb-challenge-card-enter group relative w-full max-w-[178px] mx-auto aspect-[5/7] rounded-2xl border border-[#2563EB]/40 bg-gradient-to-b from-[#081F56]/90 via-[#051438]/92 to-[#041033]/95 hover:border-[#3B82F6] hover:-translate-y-0.5 hover:shadow-[0_12px_26px_rgba(0,0,0,0.42)] flex flex-col items-center justify-center px-2.5 text-center gap-2 transition-all cursor-pointer overflow-hidden"
                        >
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute top-2 right-2.5 font-mono text-[9.5px] font-bold text-[#60A5FA]/75 group-hover:text-[#93C5FD] transition-colors"
                          >
                            {card.fc27Position || card.position}
                          </span>
                          <Lock className="w-7 h-7 sm:w-8 sm:h-8 text-[#60A5FA]/70 group-hover:text-[#93C5FD] transition-colors shrink-0 stroke-[2]" />
                          <div className="space-y-0.5 max-w-full">
                            <div className="font-display text-xs sm:text-[13px] font-bold uppercase tracking-[0.05em] text-[#BFDBFE] group-hover:text-white truncate max-w-full transition-colors">
                              {getDisplayShortName(card.name)}
                            </div>
                            <div className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em] text-[#60A5FA]/75">
                              Not Owned
                            </div>
                          </div>
                        </button>
                      )
                    )}

                  {/* POWER CARDS TAB */}
                  {categoryTab === 'POWER' &&
                    pagePowerItems.map(({ spec, unlocked, equipped, unlockMeta }, idx) =>
                      unlocked ? (
                        <div
                          key={spec.id}
                          style={{ animationDelay: `${idx * 35}ms` }}
                          className="sb-challenge-card-enter flex flex-col items-center gap-1.5"
                        >
                          <button
                            type="button"
                            onClick={() => handleTogglePowerEquip(spec.kind)}
                            className="group w-full max-w-[178px] transition-transform duration-200 hover:-translate-y-1 cursor-pointer drop-shadow-[0_12px_22px_rgba(0,0,0,0.48)]"
                            title={`${spec.title} — ${spec.architecturalNote}`}
                          >
                            <PowerTradingCard
                              kind={spec.kind}
                              state={equipped ? 'active' : 'ready'}
                              statusSublabel={equipped ? 'EQUIPPED' : 'UNLOCKED'}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTogglePowerEquip(spec.kind)}
                            className={`inline-flex items-center justify-center gap-1 h-6 px-2.5 rounded-lg font-mono text-[10px] font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer ${
                              equipped
                                ? 'bg-blue-500/20 border border-blue-400/55 text-blue-200'
                                : 'bg-white/5 border border-white/15 text-[#BFDBFE] hover:bg-white/12 hover:text-white'
                            }`}
                          >
                            {equipped && <Check className="w-3 h-3 stroke-[2.6]" />}
                            <span>{equipped ? 'Equipped' : 'Equip'}</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          key={spec.id}
                          type="button"
                          onClick={() => {
                            playCardPlace(settings.soundEnabled);
                            setLockedInspect({
                              title: spec.title,
                              subtitle: `Power Card · Unlocks at Level ${unlockMeta.level}`,
                              details: [
                                { label: 'Unlock Requirement', value: unlockMeta.label },
                                { label: 'Effect', value: spec.architecturalNote },
                              ],
                              unlockHint:
                                'Complete Level Challenges or Weekly Power Challenges to unlock this tactical Power Card.',
                              accent: 'gold',
                            });
                          }}
                          style={{ animationDelay: `${idx * 35}ms` }}
                          className="sb-challenge-card-enter group relative w-full max-w-[178px] mx-auto aspect-[5/7] rounded-2xl border border-[#2563EB]/40 bg-gradient-to-b from-[#081F56]/90 via-[#051438]/92 to-[#041033]/95 hover:border-[#E11D38]/65 hover:-translate-y-0.5 flex flex-col items-center justify-center px-2.5 text-center gap-2 transition-all cursor-pointer"
                        >
                          <Lock className="w-7 h-7 sm:w-8 sm:h-8 text-[#93C5FD]/70 group-hover:text-[#ECC953] transition-colors shrink-0 stroke-[2]" />
                          <div className="space-y-0.5 max-w-full">
                            <div className="font-display text-xs sm:text-[13px] font-bold uppercase tracking-[0.04em] text-[#BFDBFE] group-hover:text-[#FFF0B3] line-clamp-2 transition-colors">
                              {spec.title}
                            </div>
                            <div className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em] text-[#60A5FA]/80">
                              Level {unlockMeta.level}
                            </div>
                          </div>
                        </button>
                      )
                    )}

                  {/* SUPER CARDS TAB */}
                  {categoryTab === 'SUPER' &&
                    pageSuperItems.map(({ def, ownedEntry }, idx) =>
                      ownedEntry ? (
                        <div
                          key={def.id}
                          style={{ animationDelay: `${idx * 35}ms` }}
                          className="sb-challenge-card-enter flex flex-col items-center gap-1.5"
                        >
                          <div className="w-full max-w-[178px] drop-shadow-[0_14px_24px_rgba(236,201,83,0.22)] transition-transform duration-200 hover:-translate-y-1">
                            <PlayerTradingCard card={def.card} isSpecialMatch />
                          </div>
                          <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#F5D678] tabular-nums">
                            OWNED × {ownedEntry.count}
                          </div>
                        </div>
                      ) : (
                        <button
                          key={def.id}
                          type="button"
                          onClick={() => handleInspectLockedSuper(def)}
                          style={{ animationDelay: `${idx * 35}ms` }}
                          className="sb-challenge-card-enter group relative w-full max-w-[178px] mx-auto aspect-[5/7] rounded-2xl border border-[#E11D38]/40 bg-gradient-to-b from-[#2A0914]/90 via-[#140B29]/92 to-[#041033]/96 hover:border-[#ECC953]/65 hover:-translate-y-0.5 flex flex-col items-center justify-center px-2.5 text-center gap-2 transition-all cursor-pointer"
                        >
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute top-2 inset-x-2 text-center font-mono text-[8.5px] font-bold uppercase tracking-wider text-rose-300/80 truncate"
                          >
                            {def.category}
                          </span>
                          <Lock className="w-7 h-7 sm:w-8 sm:h-8 text-rose-300/80 group-hover:text-[#ECC953] transition-colors shrink-0 stroke-[2]" />
                          <div className="space-y-0.5 max-w-full">
                            <div className="font-display text-xs sm:text-[13px] font-bold uppercase tracking-[0.05em] text-[#E2ECFF] group-hover:text-[#FFF0B3] truncate max-w-full transition-colors">
                              {getDisplayShortName(def.card.name)}
                            </div>
                            <div className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em] text-[#93C5FD]/80">
                              Not Owned
                            </div>
                          </div>
                        </button>
                      )
                    )}
                </div>
              )}

              {/* BOTTOM PAGINATION BAR */}
              <div className="shrink-0 pt-1 flex items-center justify-center gap-4">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => {
                    playCardPlace(settings.soundEnabled);
                    setPage((p) => Math.max(1, p - 1));
                  }}
                  aria-label="Previous page"
                  className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-all ${
                    safePage <= 1
                      ? 'border-white/5 text-slate-600 cursor-not-allowed'
                      : 'border-[#2563EB]/55 bg-[#051438]/88 text-[#93C5FD] hover:text-white hover:border-[#60A5FA] cursor-pointer'
                  }`}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <span className="font-mono text-xs sm:text-[13px] font-bold uppercase tracking-[0.08em] text-[#E2ECFF] tabular-nums">
                  Page {safePage} / {totalPages}
                </span>

                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => {
                    playCardPlace(settings.soundEnabled);
                    setPage((p) => Math.min(totalPages, p + 1));
                  }}
                  aria-label="Next page"
                  className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-all ${
                    safePage >= totalPages
                      ? 'border-white/5 text-slate-600 cursor-not-allowed'
                      : 'border-[#2563EB]/55 bg-[#051438]/88 text-[#93C5FD] hover:text-white hover:border-[#60A5FA] cursor-pointer'
                  }`}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* LOCKED CARD DETAILS MODAL */}
      {lockedInspect && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lockedInspect.title}
          onClick={() => setLockedInspect(null)}
          className="sb-modal-backdrop z-[85] bg-[#020A22]/85 backdrop-blur-md"
        >
          <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
          <div
            onClick={(e) => e.stopPropagation()}
            className={`relative z-10 sb-modal-panel animate-overlay-pop max-w-md rounded-2xl border bg-[#051438]/95 text-white shadow-2xl overflow-hidden ${
              lockedInspect.accent === 'gold' ? 'border-[#C6A241]/80' : 'border-[#2563EB]/70'
            }`}
          >
            <div className="px-5 py-3.5 border-b border-white/10 bg-[#081F56] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#93C5FD]">
                  <Lock className="w-3 h-3 text-[#ECC953]" />
                  <span>Not Yet Owned</span>
                </div>
                <h3 className="font-display text-lg font-extrabold text-white truncate">
                  {lockedInspect.title}
                </h3>
                <p className="text-xs text-[#BFDBFE] truncate">{lockedInspect.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setLockedInspect(null)}
                aria-label="Close card preview"
                className="w-8 h-8 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-2.5">
                {lockedInspect.details.map((row) => (
                  <div
                    key={row.label}
                    className="rounded-xl border border-[#2563EB]/40 bg-[#041033] px-3 py-2"
                  >
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#93C5FD]">
                      {row.label}
                    </div>
                    <div className="text-xs sm:text-sm font-semibold text-white mt-0.5 truncate">
                      {row.value}
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">{lockedInspect.unlockHint}</p>
            </div>

            <div className="px-5 py-3 border-t border-white/10 bg-black/25 flex items-center justify-end gap-2">
              {lockedInspect.accent === 'gold' && (
                <button
                  type="button"
                  onClick={() => {
                    setLockedInspect(null);
                    onOpenExchange();
                  }}
                  className="h-9 px-4 rounded-lg border border-[#3B82F6] bg-[#1D4ED8] hover:bg-[#2563EB] text-white font-display text-xs font-extrabold cursor-pointer"
                >
                  Open Card Exchange
                </button>
              )}
              <button
                type="button"
                onClick={() => setLockedInspect(null)}
                className="h-9 px-4 rounded-lg bg-[#C8102E] hover:bg-[#E11D38] text-white font-display text-xs font-extrabold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
