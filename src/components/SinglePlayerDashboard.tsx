import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  Flame,
  Gift,
  Layers,
  Lock,
  Play,
  Repeat,
  RotateCcw,
  Search,
  Shield,
  Star,
  Trophy,
  User,
  X,
  Zap,
} from 'lucide-react';
import {
  GAME_MODES,
  GAME_MODE_LEAGUES,
  POWER_CARD_PLACEHOLDERS,
  getLeagueCatalog,
  type LeagueName,
  type PlayerCard,
  type PowerCardKind,
} from '../data/gddData';
import {
  GAME_MODE_BY_ID,
  type GameModeId,
} from '../data/gameModesRegistry';
import {
  POWER_CARDS_REGISTRY,
} from '../data/powerCardsRegistry';
import { getActiveTestingConfig, isDevUiEnabled } from '../config/testingConfig';
import {
  AVATAR_PRESETS,
  CLUB_COUNTRY_CHALLENGES,
  DAILY_REWARD_SCHEDULE,
  EXCHANGE_RECIPES,
  SINGLE_PLAYER_LEVELS,
  SPECIAL_EDITION_BY_ID,
  SPECIAL_EDITION_CARDS,
  WEEKLY_CHALLENGE_POOL,
} from '../data/singlePlayerData';
import {
  CareerProfile,
  getManagerRank,
  loadCareerProfile,
  resetCareerProfile,
  subscribeCareerProfile,
  updateCareerManagerName,
} from '../utils/careerProfile';
import {
  SinglePlayerState,
  canFulfillExchangeRecipe,
  claimDailyReward,
  executeCardExchange,
  getCollectionChallengeProgress,
  getDailyRewardStatus,
  getFavoriteLeagueAndBestMode,
  getLevelChallengeProgress,
  getLevelSpec,
  getOverallMasterySummary,
  loadSinglePlayerState,
  resetSinglePlayerProgression,
  selectProfileAvatar,
  selectProfileTitle,
  subscribeSinglePlayerState,
} from '../utils/singlePlayerProgression';
import {
  type GameSettings,
} from '../utils/gameSettings';
import { playCardPlace, playGameUpChime } from '../utils/soundFx';
import { PlayerTradingCard } from './PlayerTradingCard';
import { PowerTradingCard, SpecPowerTradingCard } from './PowerTradingCard';
import { GameModeCollectionModal } from './GameModeCollectionModal';
import { SupabaseAccountCard } from './SupabaseAccountCard';
import { pushCloudSinglePlayerProfile } from '../lib/supabase';

const PROFILE_STADIUM_BG = '/assets/aistudio/image_c83a11fa.png';

const FAVORITE_CLUB_OPTIONS = [
  'Not Set',
  'Arsenal',
  'Aston Villa',
  'Atletico Madrid',
  'Barcelona',
  'Bayern Munich',
  'Borussia Dortmund',
  'Chelsea',
  'Inter Milan',
  'Juventus',
  'Liverpool',
  'Manchester City',
  'Manchester United',
  'Napoli',
  'PSG',
  'Real Madrid',
  'Tottenham',
] as const;

export type DashboardTab = 'PROFILE' | 'OVERVIEW' | 'POWERS' | 'COLLECTION' | 'EXCHANGE';

interface SinglePlayerDashboardProps {
  settings: GameSettings;
  initialTab?: DashboardTab;
  onUpdateSettings?: (patch: Partial<GameSettings>) => void;
  onResetXp?: () => void;
  onOpenChallenges?: () => void;
  onOpenCollection?: () => void;
  onStartRecommendedMatch: (league: LeagueName, modeId: string) => void;
  onStartCustomMatch: () => void;
  onBackToSportMenu: () => void;
  onReturnHome: () => void;
  onOpenProfile: () => void;
  onOpenRulebook: () => void;
  onOpenSettings: () => void;
}

export const SinglePlayerDashboard: React.FC<SinglePlayerDashboardProps> = ({
  settings,
  initialTab = 'OVERVIEW',
  onUpdateSettings,
  onResetXp,
  onOpenChallenges,
  onOpenCollection,
  onStartRecommendedMatch,
  onBackToSportMenu,
}) => {
  const [spState, setSpState] = useState<SinglePlayerState>(() => loadSinglePlayerState());
  const [career, setCareer] = useState<CareerProfile>(() => loadCareerProfile());
  const [activeTab, setActiveTab] = useState<DashboardTab>(initialTab);
  const [tabHistory, setTabHistory] = useState<DashboardTab[]>([]);
  const [notice, setNotice] = useState<{ text: string; tone: 'blue' | 'amber' | 'rose' } | null>(null);
  const [showEditProfileModal, setShowEditProfileModal] = useState<boolean>(false);
  const [showGameModesModal, setShowGameModesModal] = useState<boolean>(false);
  const [profileNameDraft, setProfileNameDraft] = useState<string>(
    () => loadCareerProfile().managerName || settings.playerName || 'Manager'
  );
  const [profileNameSaved, setProfileNameSaved] = useState<boolean>(false);
  const [confirmCareerReset, setConfirmCareerReset] = useState<boolean>(false);

  // Collection filters
  const [collectionView, setCollectionView] = useState<
    'OWNED' | 'SPECIAL_EDITIONS' | 'MISSING' | 'CLUBS_COUNTRIES'
  >('OWNED');
  const [collectionSearch, setCollectionSearch] = useState<string>('');
  const [collectionLeagueFilter, setCollectionLeagueFilter] = useState<string>('ALL');
  const [collectionTierFilter, setCollectionTierFilter] = useState<string>('ALL');

  useEffect(() => {
    setActiveTab(initialTab);
    setTabHistory([]);
  }, [initialTab]);

  useEffect(() => {
    const unsubSp = subscribeSinglePlayerState(setSpState);
    const unsubCareer = subscribeCareerProfile(setCareer);
    return () => {
      unsubSp();
      unsubCareer();
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [notice]);

  const currentLevelSpec = getLevelSpec(spState.level);
  const rankInfo = getManagerRank(spState.xp);
  const selectedAvatar =
    AVATAR_PRESETS.find((a) => a.id === spState.selectedAvatarId) ?? AVATAR_PRESETS[0];

  const levelChallengeResults = useMemo(
    () =>
      currentLevelSpec.challenges.map((ch) => ({
        def: ch,
        ...getLevelChallengeProgress(ch, spState),
      })),
    [currentLevelSpec, spState]
  );
  const completedChallengesCount = levelChallengeResults.filter((r) => r.completed).length;
  const allLevelChallengesDone =
    levelChallengeResults.length > 0 && completedChallengesCount === levelChallengeResults.length;
  const xpProgressPct = Math.min(
    100,
    Math.max(0, Math.round((spState.xp / currentLevelSpec.requiredXp) * 100))
  );

  const recommendedModeTitle =
    GAME_MODE_BY_ID[currentLevelSpec.recommendedModeId as GameModeId]?.title ??
    GAME_MODES.find((m) => m.id === currentLevelSpec.recommendedModeId)?.title ??
    'Balanced Mode';
  const overallMastery = useMemo(() => getOverallMasterySummary(spState), [spState]);
  const testingCfg = getActiveTestingConfig();
  const dailyRewardStatus = useMemo(() => getDailyRewardStatus(spState), [spState]);

  const handleClaimDailyReward = () => {
    const res = claimDailyReward();
    if (!res.ok) {
      setNotice({ text: res.error ?? 'Daily reward already claimed today.', tone: 'amber' });
      return;
    }
    playGameUpChime(settings.soundEnabled);
    const cardSuffix = res.rewardCard ? ` + ${res.rewardCard.name} (${res.rewardCard.tier})` : '';
    const lvlSuffix = res.didLevelUp ? ' · Level Up!' : '';
    setNotice({
      text: `Day ${res.rewardSpec?.day ?? dailyRewardStatus.activeDay} Daily Reward claimed: +${res.bonusXp ?? 0} XP${cardSuffix}${lvlSuffix}`,
      tone: 'blue',
    });
  };

  const handleSaveProfileName = () => {
    const cleaned = profileNameDraft.trim().slice(0, 24) || 'Manager';
    updateCareerManagerName(cleaned);
    onUpdateSettings?.({ playerName: cleaned });
    void pushCloudSinglePlayerProfile(spState, cleaned);
    setProfileNameDraft(cleaned);
    setProfileNameSaved(true);
    playCardPlace(settings.soundEnabled);
    setNotice({ text: `Manager name updated to "${cleaned}".`, tone: 'blue' });
    window.setTimeout(() => setProfileNameSaved(false), 1800);
  };

  const handleResetSinglePlayerCareer = () => {
    if (!confirmCareerReset) {
      setConfirmCareerReset(true);
      return;
    }
    resetCareerProfile();
    resetSinglePlayerProgression();
    onResetXp?.();
    setConfirmCareerReset(false);
    setNotice({ text: 'Single Player career progression has been reset to Level 1.', tone: 'amber' });
  };

  const ownedEntries = useMemo(
    () =>
      Object.values(spState.collection).sort(
        (a, b) =>
          (b.specialEditionCategory ? 1 : 0) - (a.specialEditionCategory ? 1 : 0) ||
          b.card.points - a.card.points ||
          b.card.fifaRating - a.card.fifaRating ||
          b.lastAcquiredAt - a.lastAcquiredAt
      ),
    [spState.collection]
  );

  const totalCardCopies = useMemo(
    () => ownedEntries.reduce((sum, e) => sum + e.count, 0),
    [ownedEntries]
  );
  const duplicateCopyCount = Math.max(0, totalCardCopies - ownedEntries.length);

  const worldCatalog = useMemo(() => getLeagueCatalog('World League', true), []);
  const ownedAthleteIds = useMemo(
    () => new Set(ownedEntries.map((e) => e.card.athleteId)),
    [ownedEntries]
  );

  const filteredOwnedEntries = useMemo(() => {
    const q = collectionSearch.trim().toLowerCase();
    return ownedEntries.filter((e) => {
      if (collectionView === 'SPECIAL_EDITIONS' && !e.specialEditionCategory) return false;
      if (collectionLeagueFilter !== 'ALL' && e.card.league !== collectionLeagueFilter) return false;
      if (collectionTierFilter !== 'ALL') {
        if (collectionTierFilter === 'ELITE' && !(e.card.tier === 'GOLDEN' && e.card.points === 7))
          return false;
        if (collectionTierFilter === 'GOLD' && !(e.card.tier === 'GOLDEN' && e.card.points === 5))
          return false;
        if (collectionTierFilter === 'SILVER' && e.card.tier !== 'SILVER') return false;
        if (collectionTierFilter === 'BRONZE' && e.card.tier !== 'BRONZE') return false;
        if (collectionTierFilter === 'LEGEND' && e.card.tier !== 'LEGEND') return false;
      }
      if (q) {
        const hay = `${e.card.name} ${e.card.club} ${e.card.nationality} ${e.editionLabel ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ownedEntries, collectionView, collectionLeagueFilter, collectionTierFilter, collectionSearch]);

  const filteredMissingCatalog = useMemo(() => {
    const q = collectionSearch.trim().toLowerCase();
    const list: PlayerCard[] = [];
    for (const c of worldCatalog) {
      if (ownedAthleteIds.has(c.athleteId)) continue;
      if (collectionLeagueFilter !== 'ALL' && c.domesticLeague !== collectionLeagueFilter) continue;
      if (collectionTierFilter !== 'ALL') {
        if (collectionTierFilter === 'ELITE' && !(c.tier === 'GOLDEN' && c.points === 7)) continue;
        if (collectionTierFilter === 'GOLD' && !(c.tier === 'GOLDEN' && c.points === 5)) continue;
        if (collectionTierFilter === 'SILVER' && c.tier !== 'SILVER') continue;
        if (collectionTierFilter === 'BRONZE' && c.tier !== 'BRONZE') continue;
        if (collectionTierFilter === 'LEGEND' && c.tier !== 'LEGEND') continue;
      }
      if (q) {
        const hay = `${c.name} ${c.club} ${c.nationality}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      list.push(c);
      if (list.length >= 60) break;
    }
    return list;
  }, [worldCatalog, ownedAthleteIds, collectionLeagueFilter, collectionTierFilter, collectionSearch]);

  const { winRatePct } = useMemo(
    () => getFavoriteLeagueAndBestMode(spState),
    [spState]
  );

  const navigateToTab = (nextTab: DashboardTab) => {
    if (nextTab === activeTab) return;
    playCardPlace(settings.soundEnabled);
    setTabHistory((prev) => [...prev, activeTab]);
    setActiveTab(nextTab);
  };

  const handleHeaderBack = () => {
    playCardPlace(settings.soundEnabled);
    if (tabHistory.length > 0) {
      const prevTab = tabHistory[tabHistory.length - 1];
      setTabHistory((prev) => prev.slice(0, -1));
      setActiveTab(prevTab);
      return;
    }
    if ((initialTab === 'EXCHANGE' || initialTab === 'COLLECTION') && onOpenChallenges) {
      onOpenChallenges();
      return;
    }
    onBackToSportMenu();
  };

  const activeHeaderTitle =
    activeTab === 'PROFILE'
      ? 'MY PROFILE'
      : activeTab === 'COLLECTION'
      ? 'CARD COLLECTION'
      : activeTab === 'POWERS'
      ? 'POWER CARDS'
      : activeTab === 'EXCHANGE'
      ? 'CARD EXCHANGE'
      : 'CHALLENGES';

  const favoriteClubDisplay =
    settings.favoriteClub && settings.favoriteClub.trim() ? settings.favoriteClub : 'Not Set';
  const globalRankDisplay =
    spState.stats.matchesPlayed > 0 || spState.xp > 0
      ? `Top ${Math.max(1, 100 - spState.level * 8)}%`
      : 'Unranked';

  const handleExecuteExchange = (recipeId: string) => {
    const res = executeCardExchange(recipeId);
    if (!res.ok) {
      setNotice({ text: res.error ?? 'Exchange failed.', tone: 'rose' });
      return;
    }
    playGameUpChime(settings.soundEnabled);
    setNotice({
      text: `Exchange complete! Added ${res.rewardCard?.name} (${res.editionLabel}) +${res.bonusXp} XP${res.didLevelUp ? ' · Level Up!' : ''}`,
      tone: 'blue',
    });
  };

  const levelRewardPowerTitle = currentLevelSpec.reward.powerCardUnlock
    ? POWER_CARD_PLACEHOLDERS.find((p) => p.kind === currentLevelSpec.reward.powerCardUnlock)?.title
    : null;
  const levelRewardSpecial = currentLevelSpec.reward.specialEditionId
    ? SPECIAL_EDITION_BY_ID[currentLevelSpec.reward.specialEditionId]
    : null;

  return (
    <div className="relative w-full h-full flex-1 min-h-0 flex flex-col bg-[#020B24] text-[#EDF3FF] overflow-hidden">
      {/* Night Stadium Background Layer matching Challenges */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <img
          src={PROFILE_STADIUM_BG}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center opacity-35 brightness-[0.65] saturate-125 scale-[1.03]"
        />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_18%,rgba(37,99,235,0.28)_0%,rgba(4,16,51,0.92)_60%,rgba(2,11,36,0.98)_100%)]" />
      </div>

      {/* Main Scrollable Workspace */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 lg:px-8 py-3.5 sm:py-5">
        <div className="max-w-6xl mx-auto space-y-4 sm:space-y-5">
          {/* Clean Top Bar Matching Mockup */}
          <header className="rounded-2xl border border-[#2563EB]/45 bg-[#051438]/92 backdrop-blur-md px-3.5 sm:px-5 h-12 sm:h-13 grid grid-cols-3 items-center shadow-lg">
            <div className="flex items-center justify-start">
              <button
                type="button"
                onClick={handleHeaderBack}
                className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-white hover:text-rose-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="w-4 h-4 shrink-0" />
                <span>Back</span>
              </button>
            </div>

            <div className="flex items-center justify-center">
              <h1 className="font-display text-sm sm:text-base font-extrabold uppercase tracking-[0.14em] text-[#ECC953] whitespace-nowrap truncate">
                {activeHeaderTitle}
              </h1>
            </div>

            <div className="flex items-center justify-end gap-2">
              {activeTab === 'PROFILE' && (
                <button
                  type="button"
                  onClick={() => {
                    playCardPlace(settings.soundEnabled);
                    setProfileNameDraft(career.managerName || settings.playerName || 'Manager');
                    setConfirmCareerReset(false);
                    setShowEditProfileModal(true);
                  }}
                  className="inline-flex items-center justify-center h-8 px-3 rounded-lg text-[11px] sm:text-xs font-bold uppercase tracking-[0.08em] text-[#93C5FD] hover:text-white hover:bg-[#081F56] border border-transparent hover:border-[#2563EB]/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Edit Profile
                </button>
              )}

              {activeTab === 'COLLECTION' && (
                <div className="flex items-center gap-2">
                  <span className="hidden sm:inline font-mono text-xs font-bold text-[#93C5FD] tabular-nums">
                    {ownedEntries.length} / {worldCatalog.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigateToTab('EXCHANGE')}
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#2563EB]/55 bg-[#081F56] text-[11px] font-bold uppercase tracking-wide text-[#E2ECFF] hover:border-[#E11D38]/75 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Repeat className="w-3 h-3" />
                    <span className="hidden sm:inline">Card Exchange</span>
                    <span className="sm:hidden">Exchange</span>
                  </button>
                </div>
              )}

              {(activeTab === 'EXCHANGE' || activeTab === 'POWERS') && (
                <button
                  type="button"
                  onClick={() => navigateToTab('COLLECTION')}
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#2563EB]/55 bg-[#081F56] text-[11px] font-bold uppercase tracking-wide text-[#E2ECFF] hover:border-[#E11D38]/75 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Layers className="w-3 h-3" />
                  <span>Collection</span>
                </button>
              )}
            </div>
          </header>
          {/* Status Toast */}
          {notice && (
            <div
              className={`rounded-xl border px-4 py-2 text-xs font-semibold flex items-center justify-between gap-2 ${
                notice.tone === 'blue'
                  ? 'border-blue-400/60 bg-blue-950/85 text-blue-100'
                  : notice.tone === 'rose'
                  ? 'border-rose-400/60 bg-rose-950/85 text-rose-100'
                  : 'border-amber-400/60 bg-amber-950/85 text-amber-100'
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-white/70 hover:text-white text-xs font-bold cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}



          {/* TAB 0: MY PROFILE (MOCKUP MATCHING REFERENCE) */}
          {activeTab === 'PROFILE' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* LEFT COLUMN: MANAGER IDENTITY CARD */}
              <div className="lg:col-span-4 rounded-2xl border border-[#2563EB]/45 bg-[#051438]/90 p-5 flex flex-col items-center text-center gap-4 shadow-xl">
                <div className="relative">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-3 rounded-full bg-[radial-gradient(circle,rgba(236,201,83,0.22)_0%,transparent_70%)] blur-md"
                  />
                  <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-full border-2 border-[#ECC953] bg-gradient-to-br from-[#081F56] to-[#041033] flex items-center justify-center shadow-2xl overflow-hidden">
                    <span className={`w-full h-full bg-gradient-to-br ${selectedAvatar.accentClass} flex items-center justify-center font-display text-3xl font-black text-white`}>
                      {selectedAvatar.initials}
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white tracking-wide">
                    {career.managerName}
                  </h2>
                  <div className="font-mono text-xs font-bold text-[#ECC953] uppercase tracking-[0.1em]">
                    Level {spState.level} · {rankInfo.title}
                  </div>
                </div>

                {/* XP Progress Bar */}
                <div className="w-full space-y-1.5">
                  <div className="h-2 w-full rounded-full bg-[#020B24] p-[1px] overflow-hidden shadow-inner">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#E11D38] transition-all duration-500"
                      style={{ width: `${xpProgressPct}%` }}
                    />
                  </div>
                  <div className="font-mono text-[11px] text-[#93C5FD] tabular-nums">
                    {spState.xp.toLocaleString()} XP · Next Level
                  </div>
                </div>

                {/* Info Pills */}
                <div className="w-full space-y-2 pt-2">
                  <div className="w-full h-10 rounded-xl border border-[#2563EB]/45 bg-[#041033] px-3.5 flex items-center justify-between text-xs font-semibold text-[#E2ECFF]">
                    <span className="text-[#93C5FD]">Favorite Sport:</span>
                    <span className="text-white">Soccer</span>
                  </div>
                  <div className="w-full h-10 rounded-xl border border-[#2563EB]/45 bg-[#041033] px-3.5 flex items-center justify-between text-xs font-semibold text-[#E2ECFF]">
                    <span className="text-[#93C5FD]">Favorite Club:</span>
                    <span className="text-white truncate max-w-[140px]">{favoriteClubDisplay}</span>
                  </div>
                  <div className="w-full h-10 rounded-xl border border-[#2563EB]/45 bg-[#041033] px-3.5 flex items-center justify-between text-xs font-semibold text-[#E2ECFF]">
                    <span className="text-[#93C5FD]">Global Rank:</span>
                    <span className="text-[#ECC953] tabular-nums">{globalRankDisplay}</span>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: CAREER STATS, ACHIEVEMENTS, & SHORTCUT CARDS */}
              <div className="lg:col-span-8 flex flex-col gap-4">
                {/* 1. CAREER STATISTICS */}
                <div className="rounded-2xl border border-[#2563EB]/45 bg-[#051438]/90 p-4 sm:p-5 shadow-xl space-y-3">
                  <h3 className="font-display text-sm sm:text-base font-extrabold uppercase tracking-[0.08em] text-white">
                    Career Statistics
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-[#2563EB]/35 bg-[#041033] p-3 text-center">
                      <div className="font-display text-2xl sm:text-3xl font-black text-[#ECC953] tabular-nums">
                        {spState.stats.matchesPlayed}
                      </div>
                      <div className="font-mono text-xs text-[#93C5FD] mt-1">Played</div>
                    </div>
                    <div className="rounded-xl border border-[#2563EB]/35 bg-[#041033] p-3 text-center">
                      <div className="font-display text-2xl sm:text-3xl font-black text-[#ECC953] tabular-nums">
                        {spState.stats.wins}
                      </div>
                      <div className="font-mono text-xs text-[#93C5FD] mt-1">Wins</div>
                    </div>
                    <div className="rounded-xl border border-[#2563EB]/35 bg-[#041033] p-3 text-center">
                      <div className="font-display text-2xl sm:text-3xl font-black text-[#ECC953] tabular-nums">
                        {spState.stats.matchesPlayed > 0 ? `${winRatePct}%` : '—'}
                      </div>
                      <div className="font-mono text-xs text-[#93C5FD] mt-1">Win Rate</div>
                    </div>
                    <div className="rounded-xl border border-[#2563EB]/35 bg-[#041033] p-3 text-center">
                      <div className="font-display text-2xl sm:text-3xl font-black text-[#ECC953] tabular-nums">
                        {spState.stats.bestScore}
                      </div>
                      <div className="font-mono text-xs text-[#93C5FD] mt-1">Best Score</div>
                    </div>
                  </div>
                </div>

                {/* 2. ACHIEVEMENTS */}
                <div className="rounded-2xl border border-[#2563EB]/45 bg-[#051438]/90 p-4 sm:p-5 shadow-xl space-y-3">
                  <h3 className="font-display text-sm sm:text-base font-extrabold uppercase tracking-[0.08em] text-white">
                    Achievements
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {[
                      { label: 'First Win', unlocked: spState.stats.wins > 0 },
                      { label: 'Squad Master', unlocked: spState.stats.matchesPlayed >= 5 },
                      { label: 'Collector', unlocked: ownedEntries.length >= 10 },
                      { label: 'Champion', unlocked: spState.level >= 5 },
                      { label: 'Legend', unlocked: spState.masteryCompleted || spState.level >= 10 },
                    ].map((ach) => (
                      <div
                        key={ach.label}
                        className="flex flex-col items-center text-center gap-2 p-2 rounded-xl border border-[#2563EB]/35 bg-[#041033]"
                      >
                        <div
                          className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full border flex items-center justify-center transition-all ${
                            ach.unlocked
                              ? 'border-[#ECC953] bg-gradient-to-br from-[#ECC953]/30 to-[#996515]/20 text-[#ECC953] shadow-[0_0_12px_rgba(236,201,83,0.35)]'
                              : 'border-[#2563EB]/40 bg-[#081F56] text-[#7DA8E0]'
                          }`}
                        >
                          <Star className={`w-5 h-5 ${ach.unlocked ? 'fill-current text-[#ECC953]' : ''}`} />
                        </div>
                        <span className="font-sans text-xs font-semibold text-[#E2ECFF] leading-tight">
                          {ach.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. NAVIGATION SHORTCUT CARDS (GAME MODES, COLLECTION, CHALLENGES) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      playCardPlace(settings.soundEnabled);
                      setShowGameModesModal(true);
                    }}
                    className="group rounded-2xl border border-[#2563EB]/45 bg-[#051438]/90 hover:border-[#E11D38]/75 hover:bg-[#081F56] p-4 text-center flex flex-col items-center gap-2.5 transition-all cursor-pointer shadow-xl"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#081F56] border border-[#3B82F6]/45 flex items-center justify-center text-[#ECC953] group-hover:scale-110 transition-transform">
                      <Trophy className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-display text-sm font-extrabold uppercase tracking-wide text-white">
                        Game Modes
                      </div>
                      <div className="font-mono text-xs text-[#93C5FD] mt-0.5 group-hover:text-rose-300 transition-colors">
                        {overallMastery.masteredCount}/11 Mastered · {overallMastery.totalWinsAcrossModes}/118 Wins →
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenCollection) {
                        playCardPlace(settings.soundEnabled);
                        onOpenCollection();
                      } else {
                        navigateToTab('COLLECTION');
                      }
                    }}
                    className="group rounded-2xl border border-[#2563EB]/45 bg-[#051438]/90 hover:border-[#E11D38]/75 hover:bg-[#081F56] p-4 text-center flex flex-col items-center gap-2.5 transition-all cursor-pointer shadow-xl"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#081F56] border border-[#3B82F6]/45 flex items-center justify-center text-[#ECC953] group-hover:scale-110 transition-transform">
                      <Layers className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-display text-sm font-extrabold uppercase tracking-wide text-white">
                        Collection
                      </div>
                      <div className="font-mono text-xs text-[#93C5FD] mt-0.5 group-hover:text-rose-300 transition-colors">
                        View cards →
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playCardPlace(settings.soundEnabled);
                      if (onOpenChallenges) {
                        onOpenChallenges();
                      } else {
                        navigateToTab('OVERVIEW');
                      }
                    }}
                    className="group rounded-2xl border border-[#2563EB]/45 bg-[#051438]/90 hover:border-[#E11D38]/75 hover:bg-[#081F56] p-4 text-center flex flex-col items-center gap-2.5 transition-all cursor-pointer shadow-xl"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#081F56] border border-[#3B82F6]/45 flex items-center justify-center text-[#ECC953] group-hover:scale-110 transition-transform">
                      <Zap className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-display text-sm font-extrabold uppercase tracking-wide text-white">
                        Challenges
                      </div>
                      <div className="font-mono text-xs text-[#93C5FD] mt-0.5 group-hover:text-rose-300 transition-colors">
                        View challenges →
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}


          {/* TAB 1: OVERVIEW & CHALLENGES */}
          {activeTab === 'OVERVIEW' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Mandatory Level Challenges (Left 7 cols) */}
                <div className="lg:col-span-7 rounded-2xl border border-white/12 bg-[#051438]/90 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                    <div>
                      <div className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-blue-300">
                        Level {currentLevelSpec.level} Progression Gate
                      </div>
                      <h2 className="font-display text-base sm:text-lg font-extrabold text-white">
                        Mandatory Level Challenges
                      </h2>
                    </div>
                    <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                      {completedChallengesCount} / {levelChallengeResults.length} Complete
                    </span>
                  </div>

                  <p className="text-xs text-slate-300">
                    Both <strong className="text-white">{currentLevelSpec.requiredXp} Total XP</strong> and{' '}
                    <strong className="text-white">all mandatory challenges</strong> below must be completed to advance—XP alone cannot skip a level.
                  </p>

                  <div className="space-y-2.5">
                    {levelChallengeResults.map(({ def, current, target, completed }) => {
                      const pct = Math.min(100, Math.round((current / target) * 100));
                      return (
                        <div
                          key={def.id}
                          className={`rounded-xl border p-3 space-y-1.5 ${
                            completed
                              ? 'border-blue-400/50 bg-blue-950/40'
                              : 'border-white/10 bg-black/30'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2 min-w-0">
                              {completed ? (
                                <CheckCircle2 className="w-4 h-4 text-blue-300 shrink-0 mt-0.5" />
                              ) : (
                                <Shield className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                              )}
                              <div className="min-w-0">
                                <div className="font-display text-sm font-bold text-white">
                                  {def.title}
                                </div>
                                <div className="text-xs text-slate-300">{def.description}</div>
                              </div>
                            </div>
                            <span
                              className={`font-mono text-xs font-extrabold tabular-nums shrink-0 ${
                                completed ? 'text-blue-300' : 'text-amber-300'
                              }`}
                            >
                              {current}/{target}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-black/50 overflow-hidden">
                            <div
                              className={`h-full transition-all ${
                                completed ? 'bg-blue-400' : 'bg-amber-400'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Recommended Match Banner */}
                  <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                        Recommended for Level {currentLevelSpec.level}
                      </div>
                      <div className="font-display text-sm font-bold text-white truncate">
                        {currentLevelSpec.recommendedLeague} · {recommendedModeTitle}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onStartRecommendedMatch(
                          currentLevelSpec.recommendedLeague,
                          currentLevelSpec.recommendedModeId
                        )
                      }
                      className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#C8102E] text-white font-display text-xs font-extrabold hover:bg-[#E11D38] cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Start Match</span>
                    </button>
                  </div>
                </div>

                {/* Next Level Completion Rewards (Right 5 cols) */}
                <div className="lg:col-span-5 rounded-2xl border border-amber-400/25 bg-[#051438]/90 p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-3">
                    <div className="border-b border-white/10 pb-2.5 flex items-center justify-between">
                      <div>
                        <div className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-amber-300">
                          Level {currentLevelSpec.level} Completion Rewards
                        </div>
                        <h2 className="font-display text-base sm:text-lg font-extrabold text-white">
                          {spState.masteryCompleted ? 'Mastery Unlocked' : 'Upcoming Unlocks'}
                        </h2>
                      </div>
                      {spState.xp >= currentLevelSpec.requiredXp && !allLevelChallengesDone && (
                        <span className="font-mono text-[10px] font-bold text-amber-300">
                          XP Ready · Finish Challenges
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-4 py-1">
                      {currentLevelSpec.reward.powerCardUnlock && (
                        <div className="flex flex-col items-center gap-1.5 text-center">
                          <div className="w-[82px]">
                            <PowerTradingCard
                              kind={currentLevelSpec.reward.powerCardUnlock}
                              state="showcase"
                            />
                          </div>
                          <div className="text-xs font-bold text-white">
                            {levelRewardPowerTitle}
                          </div>
                          <div className="font-mono text-[10px] text-blue-300">
                            Power Card Unlock
                          </div>
                        </div>
                      )}

                      {levelRewardSpecial && (
                        <div className="flex flex-col items-center gap-1.5 text-center">
                          <div className="w-[84px]">
                            <PlayerTradingCard
                              card={levelRewardSpecial.card}
                              pitchSize
                              isSpecialMatch
                            />
                          </div>
                          <div className="text-xs font-bold text-white">
                            {levelRewardSpecial.card.name}
                          </div>
                          <div className="font-mono text-[10px] text-amber-300">
                            {levelRewardSpecial.editionLabel}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-black/30 p-3 space-y-1 text-xs">
                    {currentLevelSpec.reward.bonusXp && (
                      <div className="flex justify-between">
                        <span className="text-slate-300">Level Completion Bonus</span>
                        <span className="font-mono font-bold text-amber-300">
                          +{currentLevelSpec.reward.bonusXp} XP
                        </span>
                      </div>
                    )}
                    {currentLevelSpec.reward.titleUnlock && (
                      <div className="flex justify-between">
                        <span className="text-slate-300">Career Title</span>
                        <span className="font-semibold text-blue-300">
                          {currentLevelSpec.reward.titleUnlock}
                        </span>
                      </div>
                    )}
                    {currentLevelSpec.reward.avatarUnlock && (
                      <div className="flex justify-between">
                        <span className="text-slate-300">Profile Crest</span>
                        <span className="font-semibold text-sky-300">
                          {AVATAR_PRESETS.find((a) => a.id === currentLevelSpec.reward.avatarUnlock)?.label}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Weekly Challenges & Minimal Daily Rewards */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Weekly Challenges (Left 7 cols) */}
                <div className="lg:col-span-7 rounded-2xl border border-white/12 bg-[#051438]/90 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                    <div className="flex items-center gap-2">
                      <Flame className="w-4 h-4 text-amber-300 shrink-0" />
                      <div>
                        <h3 className="font-display text-sm sm:text-base font-bold text-white leading-tight">
                          Weekly Challenges
                        </h3>
                        <p className="text-[11px] text-amber-200/85">
                          Complete all 3 weekly goals to unlock 5 Legendary Players &amp; 1 Power Card
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-[10.5px] text-slate-400">
                      {spState.weeklyBucket.periodKey}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {spState.weeklyBucket.items.map((item) => {
                      const tpl = WEEKLY_CHALLENGE_POOL.find((t) => t.id === item.templateId);
                      if (!tpl) return null;
                      return (
                        <div
                          key={tpl.id}
                          className={`rounded-xl border p-3 flex items-center justify-between gap-3 ${
                            item.completed
                              ? 'border-blue-400/45 bg-blue-950/40'
                              : 'border-white/10 bg-black/25'
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
                              {item.completed && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-blue-300 shrink-0" />
                              )}
                              <span className="truncate">{tpl.title}</span>
                            </div>
                            <div className="text-[11px] text-slate-300">{tpl.description}</div>
                            <div className="text-[11px] font-semibold text-amber-300">
                              Reward: {tpl.rewardLabel} · +{tpl.xpReward} XP
                            </div>
                          </div>
                          <div className="text-right shrink-0 font-mono">
                            <div className="text-xs font-bold text-amber-300 tabular-nums">
                              {item.progress}/{tpl.target}
                            </div>
                            <div className="text-[10px] text-blue-300">
                              {item.completed ? 'Claimed' : 'In Progress'}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Daily Rewards (Right 5 cols — Minimal Rewards) */}
                <div className="lg:col-span-5 rounded-2xl border border-white/12 bg-[#051438]/90 p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-white/10 pb-2">
                      <div className="flex items-center gap-2">
                        <Gift className="w-4 h-4 text-blue-300 shrink-0" />
                        <div>
                          <h3 className="font-display text-sm sm:text-base font-bold text-white leading-tight">
                            Daily Rewards
                          </h3>
                          <p className="text-[11px] text-slate-300">
                            Minimal daily login bonuses
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-[10.5px] font-bold text-blue-300 tabular-nums">
                        Day {dailyRewardStatus.activeDay}/7
                      </span>
                    </div>

                    <div className="grid grid-cols-4 sm:grid-cols-7 lg:grid-cols-4 xl:grid-cols-7 gap-1.5">
                      {DAILY_REWARD_SCHEDULE.map((daySpec) => {
                        const isDone = dailyRewardStatus.claimedToday
                          ? daySpec.day <= dailyRewardStatus.activeDay
                          : daySpec.day < dailyRewardStatus.activeDay;
                        const isToday = daySpec.day === dailyRewardStatus.activeDay;
                        return (
                          <div
                            key={daySpec.day}
                            className={`rounded-lg border p-1.5 text-center space-y-0.5 ${
                              isDone
                                ? 'border-blue-400/50 bg-blue-950/45'
                                : isToday
                                ? 'border-amber-300 bg-amber-500/15'
                                : 'border-white/10 bg-black/30 opacity-75'
                            }`}
                          >
                            <div className="font-mono text-[10px] font-bold text-slate-300">
                              D{daySpec.day}
                            </div>
                            <div className="font-mono text-[10.5px] font-extrabold text-amber-300 tabular-nums">
                              +{daySpec.xpReward} XP
                            </div>
                            <div className="text-[9px] font-semibold text-blue-200 truncate">
                              {daySpec.cardTier
                                ? daySpec.cardTier === 'GOLDEN'
                                  ? 'Gold'
                                  : daySpec.cardTier === 'SILVER'
                                  ? 'Silver'
                                  : 'Bronze'
                                : 'Bonus'}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-black/30 p-3 flex items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] uppercase text-slate-400">
                        {dailyRewardStatus.claimedToday ? 'Claimed Today' : `Today · Day ${dailyRewardStatus.activeDay}`}
                      </div>
                      <div className="text-xs font-bold text-white truncate">
                        {dailyRewardStatus.claimedToday
                          ? `Next: Day ${dailyRewardStatus.nextSpec.day} (${dailyRewardStatus.nextSpec.label})`
                          : dailyRewardStatus.todaySpec.label}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!dailyRewardStatus.canClaim}
                      onClick={handleClaimDailyReward}
                      className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg font-display text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors ${
                        dailyRewardStatus.canClaim
                          ? 'bg-blue-600 text-white hover:bg-blue-500 cursor-pointer'
                          : 'border border-white/15 bg-black/40 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Gift className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {dailyRewardStatus.canClaim ? 'Claim Reward' : 'Claimed'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* 10-Level Roadmap Overview */}
              <div className="rounded-2xl border border-white/12 bg-[#051438]/90 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm sm:text-base font-bold text-white">
                    Single Player Level Roadmap (Levels 1–10)
                  </h3>
                  <span className="font-mono text-[11px] text-slate-400">
                    All 7 Leagues &amp; 4 Game Modes Playable Anytime
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2">
                  {SINGLE_PLAYER_LEVELS.map((lvl) => {
                    const completed =
                      lvl.level < spState.level ||
                      (lvl.level === 10 && spState.masteryCompleted);
                    const current = lvl.level === spState.level && !spState.masteryCompleted;
                    const pTitle = lvl.reward.powerCardUnlock
                      ? POWER_CARD_PLACEHOLDERS.find((p) => p.kind === lvl.reward.powerCardUnlock)
                          ?.title.replace(' Card', '')
                      : 'Mastery';
                    return (
                      <div
                        key={lvl.level}
                        className={`rounded-xl border p-2 text-center space-y-1 ${
                          completed
                            ? 'border-blue-400/55 bg-blue-950/50'
                            : current
                            ? 'border-amber-300 bg-amber-500/15'
                            : 'border-white/10 bg-black/30 opacity-70'
                        }`}
                      >
                        <div className="font-mono text-[10px] font-bold text-amber-300">
                          LV.{lvl.level}
                        </div>
                        <div className="font-display text-[11px] font-bold text-white leading-tight truncate">
                          {pTitle}
                        </div>
                        <div className="font-mono text-[9.5px] text-slate-300 tabular-nums">
                          {lvl.requiredXp} XP
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: 11 MANUAL POWER CARDS INVENTORY & MODE UNLOCK PATH */}
          {activeTab === 'POWERS' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-amber-400/30 bg-[#051438]/95 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-base sm:text-lg font-extrabold text-white">
                      11 Manual Power Cards
                    </h2>
                    {isDevUiEnabled() && testingCfg.testingMode && (
                      <span className="rounded-md border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-200 uppercase">
                        Testing: Temp Mode Access Active
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300">
                    All 11 Power Cards require manual click activation during matches (zero auto-activation). Mastering each Game Mode permanently unlocks its Power Card across Progression.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="font-mono text-xs font-extrabold text-blue-300 tabular-nums">
                    Permanent Unlocks: {overallMastery.permanentPowerCount} / {overallMastery.totalPowerCount}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowGameModesModal(true)}
                    className="h-8 px-3 rounded-lg border border-amber-300/40 bg-amber-400/15 text-xs font-bold text-amber-200 hover:bg-amber-400/25 cursor-pointer whitespace-nowrap"
                  >
                    Mode Mastery Path
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {POWER_CARDS_REGISTRY.map((pDef) => {
                  const permanentlyUnlocked = spState.permanentUnlockedPowerCardIds.includes(pDef.id);
                  const tempTestingAccess =
                    !permanentlyUnlocked && testingCfg.temporaryModeSpecificPowerCardAccess;
                  const unlockMode =
                    pDef.unlockSourceModeId === 'STARTER'
                      ? null
                      : GAME_MODE_BY_ID[pDef.unlockSourceModeId];
                  const lifetimeUses = spState.powerCardUsageTotals?.[pDef.id] ?? 0;

                  const runtimeStatus = permanentlyUnlocked || tempTestingAccess ? 'READY' : 'UNAVAILABLE';

                  return (
                    <div
                      key={pDef.id}
                      className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-3 ${
                        permanentlyUnlocked
                          ? 'border-blue-400/65 bg-blue-950/35'
                          : tempTestingAccess
                          ? 'border-cyan-400/40 bg-[#051438]/90'
                          : 'border-white/10 bg-black/40 opacity-85'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-[74px] shrink-0">
                          <SpecPowerTradingCard
                            powerId={pDef.id}
                            runtimeStatus={runtimeStatus}
                            progressText={`Lv.${pDef.firstAvailableLevel}`}
                          />
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-mono text-[10px] font-bold text-amber-300 uppercase">
                              Level {pDef.firstAvailableLevel} · {pDef.badgeCode}
                            </span>
                            <span className="font-mono text-[10px] text-slate-300 tabular-nums">
                              {lifetimeUses} Uses
                            </span>
                          </div>
                          <div className="font-display text-sm font-extrabold text-white leading-tight">
                            {pDef.title}
                          </div>
                          <div className="text-[11px] text-blue-200/90 font-semibold leading-snug">
                            Trigger: {pDef.activationCondition}
                          </div>
                          <div className="text-[11px] text-slate-300 leading-snug">
                            {pDef.effectDescription}
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[10.5px] font-mono">
                        {permanentlyUnlocked ? (
                          <span className="inline-flex items-center gap-1 text-blue-300 font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Permanently Unlocked</span>
                          </span>
                        ) : tempTestingAccess && isDevUiEnabled() ? (
                          <span className="text-cyan-200 font-semibold truncate">
                            Temp Mode Access · Master {unlockMode?.title ?? `Lv.${pDef.firstAvailableLevel}`}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-slate-400 truncate">
                            <Lock className="w-3 h-3 text-amber-300 shrink-0" />
                            <span className="truncate">Master {unlockMode?.title ?? `Lv.${pDef.firstAvailableLevel}`}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: FOOTBALL PLAYER COLLECTION + CLUB & COUNTRY CHALLENGES */}
          {activeTab === 'COLLECTION' && (
            <div className="space-y-4">
              {/* Summary Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl border border-white/12 bg-[#051438]/90 p-3">
                  <div className="font-mono text-[10.5px] text-slate-400">Unique Cards Owned</div>
                  <div className="font-display text-xl font-extrabold text-white tabular-nums mt-0.5">
                    {ownedEntries.length}
                  </div>
                </div>
                <div className="rounded-xl border border-white/12 bg-[#051438]/90 p-3">
                  <div className="font-mono text-[10.5px] text-slate-400">Total Copies (w/ Dupes)</div>
                  <div className="font-display text-xl font-extrabold text-blue-300 tabular-nums mt-0.5">
                    {totalCardCopies}{' '}
                    <span className="text-xs font-mono text-slate-300">({duplicateCopyCount} dupes)</span>
                  </div>
                </div>
                <div className="rounded-xl border border-white/12 bg-[#051438]/90 p-3">
                  <div className="font-mono text-[10.5px] text-slate-400">Special Editions</div>
                  <div className="font-display text-xl font-extrabold text-amber-300 tabular-nums mt-0.5">
                    {ownedEntries.filter((e) => Boolean(e.specialEditionCategory)).length} /{' '}
                    {SPECIAL_EDITION_CARDS.length}
                  </div>
                </div>
                <div className="rounded-xl border border-white/12 bg-[#051438]/90 p-3">
                  <div className="font-mono text-[10.5px] text-slate-400">Catalog Completion</div>
                  <div className="font-display text-xl font-extrabold text-sky-300 tabular-nums mt-0.5">
                    {worldCatalog.length > 0
                      ? `${((ownedEntries.length / worldCatalog.length) * 100).toFixed(1)}%`
                      : '0%'}
                  </div>
                </div>
              </div>

              {/* Sub-view Switcher & Filters */}
              <div className="rounded-2xl border border-white/12 bg-[#051438]/90 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'OWNED', label: `Owned (${ownedEntries.length})` },
                        { id: 'SPECIAL_EDITIONS', label: 'Special Editions' },
                        { id: 'MISSING', label: 'Missing Catalog' },
                        { id: 'CLUBS_COUNTRIES', label: 'Club & Country Sets' },
                      ] as const
                    ).map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setCollectionView(sub.id)}
                        className={`h-8 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          collectionView === sub.id
                            ? 'bg-[#C8102E] text-white'
                            : 'border border-white/15 bg-black/30 text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        {sub.label}
                      </button>
                    ))}
                  </div>

                  {collectionView !== 'CLUBS_COUNTRIES' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={collectionSearch}
                          onChange={(e) => setCollectionSearch(e.target.value)}
                          placeholder="Search player, club, nation"
                          className="h-8 pl-8 pr-3 rounded-lg border border-white/15 bg-black/40 text-xs text-white focus:outline-none focus:border-blue-400 w-44 sm:w-52"
                        />
                      </div>

                      <select
                        value={collectionLeagueFilter}
                        onChange={(e) => setCollectionLeagueFilter(e.target.value)}
                        aria-label="Filter by league"
                        className="h-8 px-2.5 rounded-lg border border-white/15 bg-black/40 text-xs text-white focus:outline-none focus:border-blue-400"
                      >
                        <option value="ALL">All Leagues</option>
                        {GAME_MODE_LEAGUES.map((l) => (
                          <option key={l.name} value={l.name}>
                            {l.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={collectionTierFilter}
                        onChange={(e) => setCollectionTierFilter(e.target.value)}
                        aria-label="Filter by rank"
                        className="h-8 px-2.5 rounded-lg border border-white/15 bg-black/40 text-xs text-white focus:outline-none focus:border-blue-400"
                      >
                        <option value="ALL">All Ranks</option>
                        <option value="LEGEND">Legend (10P)</option>
                        <option value="ELITE">Elite (7P)</option>
                        <option value="GOLD">Gold (5P)</option>
                        <option value="SILVER">Silver (3P)</option>
                        <option value="BRONZE">Bronze (2P)</option>
                      </select>
                    </div>
                  )}
                </div>

                {collectionView === 'CLUBS_COUNTRIES' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {CLUB_COUNTRY_CHALLENGES.map((ch) => {
                      const prog = getCollectionChallengeProgress(ch, spState);
                      const pct = Math.min(100, Math.round((prog.current / prog.target) * 100));
                      const rewardSpecial = ch.rewardSpecialId
                        ? SPECIAL_EDITION_BY_ID[ch.rewardSpecialId]
                        : null;
                      return (
                        <div
                          key={ch.id}
                          className={`rounded-xl border p-3.5 space-y-2 ${
                            prog.completed
                              ? 'border-blue-400/50 bg-blue-950/40'
                              : 'border-white/12 bg-black/30'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-mono text-[10px] font-bold uppercase text-amber-300">
                                {ch.kind} COLLECTION
                              </div>
                              <div className="font-display text-sm font-bold text-white">
                                {ch.title}
                              </div>
                              <div className="text-xs text-slate-300">{ch.subtitle}</div>
                            </div>
                            <span className="font-mono text-xs font-extrabold text-blue-300 tabular-nums">
                              {prog.current}/{prog.target}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-black/50 overflow-hidden">
                            <div
                              className={`h-full ${prog.completed ? 'bg-blue-400' : 'bg-amber-400'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="text-[11px] font-mono text-slate-200 flex items-center justify-between pt-0.5">
                            <span>
                              Reward:{' '}
                              {rewardSpecial
                                ? `${rewardSpecial.card.name} (${rewardSpecial.editionLabel})`
                                : ch.rewardTitle ?? 'Collection Badge'}
                            </span>
                            <span className="text-amber-300 font-bold">+{ch.bonusXp} XP</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : collectionView === 'MISSING' ? (
                  <div className="space-y-2">
                    <div className="text-xs text-slate-300">
                      Win Single Player matches to collect the featured Hot Player of the Match (showing up to 60 missing catalog players).
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
                      {filteredMissingCatalog.map((card) => (
                        <div
                          key={card.variantId}
                          className="rounded-xl border border-white/10 bg-black/35 p-2 flex flex-col items-center gap-1 opacity-70"
                        >
                          <div className="w-full max-w-[92px]">
                            <PlayerTradingCard card={card} pitchSize />
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 truncate w-full text-center">
                            {card.club}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : filteredOwnedEntries.length === 0 ? (
                  <div className="rounded-xl border border-white/10 bg-black/30 p-6 text-center space-y-2">
                    <p className="text-sm font-semibold text-white">
                      {ownedEntries.length === 0
                        ? 'Your collection is ready to start.'
                        : 'No owned cards match your current filters.'}
                    </p>
                    <p className="text-xs text-slate-300">
                      Win Single Player matches to add each match’s featured Hot Player Card to your permanent collection.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
                    {filteredOwnedEntries.map((entry) => (
                      <div
                        key={entry.key}
                        className={`rounded-xl border p-2 flex flex-col items-center gap-1 ${
                          entry.specialEditionCategory
                            ? 'border-amber-300/50 bg-amber-950/20'
                            : 'border-white/12 bg-black/35'
                        }`}
                      >
                        <div className="w-full max-w-[92px]">
                          <PlayerTradingCard
                            card={entry.card}
                            pitchSize
                            isSpecialMatch={Boolean(entry.specialEditionCategory)}
                          />
                        </div>
                        <div className="w-full flex items-center justify-between gap-1 text-[10px] font-mono">
                          <span className="text-blue-300 font-bold tabular-nums">
                            ×{entry.count}
                          </span>
                          <span className="text-slate-300 truncate">
                            {entry.editionLabel ?? entry.card.club}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: SPECIAL EDITION CARD EXCHANGE CENTER */}
          {activeTab === 'EXCHANGE' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-amber-400/30 bg-[#051438]/95 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-white">
                    Special Edition Card Exchange Center
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Trade collected players—prioritizing duplicate copies automatically—to unlock exclusive{' '}
                    <strong className="text-amber-300">Ballon d&apos;Or, World Cup, UCL Winner, Golden Boot &amp; Legend</strong> editions.
                  </p>
                </div>
                <div className="font-mono text-xs text-blue-300 font-bold tabular-nums">
                  Completed Exchanges: {spState.stats.exchangesCompleted}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {EXCHANGE_RECIPES.map((recipe) => {
                  const rewardSpecial = SPECIAL_EDITION_BY_ID[recipe.rewardSpecialId];
                  const check = canFulfillExchangeRecipe(recipe, spState);
                  if (!rewardSpecial) return null;

                  return (
                    <div
                      key={recipe.id}
                      className={`rounded-2xl border p-4 flex flex-col sm:flex-row items-center sm:items-stretch gap-4 ${
                        check.alreadyCompleted
                          ? 'border-blue-400/50 bg-blue-950/35'
                          : check.eligible
                          ? 'border-[#E11D38]/65 bg-[#081F56]/90'
                          : 'border-white/12 bg-[#051438]/90'
                      }`}
                    >
                      <div className="w-[88px] shrink-0 flex flex-col items-center gap-1">
                        <PlayerTradingCard card={rewardSpecial.card} pitchSize isSpecialMatch />
                        <span className="font-mono text-[9.5px] font-bold text-amber-300 text-center">
                          {rewardSpecial.editionLabel}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-3 w-full">
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display text-sm sm:text-base font-extrabold text-white leading-snug">
                              {recipe.title}
                            </h3>
                            <span className="font-mono text-[11px] font-bold text-blue-300 shrink-0">
                              +{recipe.bonusXp} XP
                            </span>
                          </div>
                          <p className="text-xs text-slate-300">{recipe.description}</p>

                          <div className="space-y-1 pt-1">
                            {recipe.requirements.map((req, idx) => {
                              const have = check.matchedKeysByReq[idx]?.length ?? 0;
                              const met = have >= req.count;
                              return (
                                <div
                                  key={`${recipe.id}-req-${idx}`}
                                  className="flex items-center justify-between text-[11px] font-mono rounded-lg bg-black/30 px-2.5 py-1 border border-white/10"
                                >
                                  <span className="text-slate-200 truncate">{req.label}</span>
                                  <span
                                    className={`font-bold tabular-nums shrink-0 ${
                                      met ? 'text-blue-300' : 'text-amber-300'
                                    }`}
                                  >
                                    {have}/{req.count}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] text-slate-400">
                            {recipe.repeatable ? 'Repeatable Exchange' : 'One-Time Exclusive'}
                          </span>
                          {check.alreadyCompleted ? (
                            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-500/20 border border-blue-400/40 text-xs font-bold text-blue-200">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Claimed
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!check.eligible}
                              onClick={() => handleExecuteExchange(recipe.id)}
                              className={`h-9 px-4 rounded-lg font-display text-xs font-extrabold transition-colors ${
                                check.eligible
                                  ? 'bg-[#C8102E] text-white hover:bg-[#E11D38] cursor-pointer shadow-md'
                                  : 'bg-white/10 text-slate-400 cursor-not-allowed'
                              }`}
                            >
                              Complete Exchange
                            </button>
                          )}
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

      {/* EDIT PROFILE MODAL */}
      {showEditProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[#2563EB]/55 bg-[#051438] p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#ECC953]" />
                <h2 className="font-display text-base font-extrabold uppercase tracking-wider text-white">
                  Edit Profile
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowEditProfileModal(false)}
                aria-label="Close Edit Profile"
                className="w-8 h-8 rounded-lg border border-white/15 bg-white/5 text-slate-300 hover:text-white hover:bg-white/15 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Manager Name */}
            <div className="space-y-1.5">
              <label
                htmlFor="sp-manager-name"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#93C5FD]"
              >
                Manager Name
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="sp-manager-name"
                  type="text"
                  maxLength={24}
                  value={profileNameDraft}
                  onChange={(e) => setProfileNameDraft(e.target.value)}
                  className="flex-1 h-10 px-3 rounded-xl border border-[#2563EB]/45 bg-[#041033] text-sm text-white focus:outline-none focus:border-[#E11D38]"
                  placeholder="Enter manager name"
                />
                <button
                  type="button"
                  onClick={handleSaveProfileName}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-blue-600 text-white font-display text-xs font-extrabold hover:bg-blue-500 cursor-pointer whitespace-nowrap"
                >
                  {profileNameSaved ? <Check className="w-3.5 h-3.5" /> : null}
                  <span>{profileNameSaved ? 'Saved' : 'Save'}</span>
                </button>
              </div>
            </div>

            {/* Favorite Club */}
            <div className="space-y-1.5">
              <label
                htmlFor="sp-favorite-club"
                className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#93C5FD]"
              >
                Favorite Club
              </label>
              <select
                id="sp-favorite-club"
                value={favoriteClubDisplay}
                onChange={(e) => {
                  playCardPlace(settings.soundEnabled);
                  onUpdateSettings?.({ favoriteClub: e.target.value });
                }}
                className="w-full h-10 px-3 rounded-xl border border-[#2563EB]/45 bg-[#041033] text-sm text-white focus:outline-none focus:border-[#E11D38]"
              >
                {FAVORITE_CLUB_OPTIONS.map((club) => (
                  <option key={club} value={club}>
                    {club}
                  </option>
                ))}
              </select>
            </div>

            {/* Profile Crest */}
            <div className="space-y-2">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#93C5FD]">
                Profile Crest
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                {AVATAR_PRESETS.map((preset) => {
                  const unlocked = spState.unlockedAvatars.includes(preset.id);
                  const active = spState.selectedAvatarId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={!unlocked}
                      title={unlocked ? preset.label : `${preset.label} (Locked)`}
                      onClick={() => {
                        if (!unlocked) return;
                        playCardPlace(settings.soundEnabled);
                        selectProfileAvatar(preset.id);
                      }}
                      className={`rounded-xl border p-2 flex flex-col items-center gap-1 transition-all ${
                        active
                          ? 'border-[#E11D38] bg-[#2A0914]'
                          : unlocked
                          ? 'border-[#2563EB]/45 bg-[#041033] hover:border-[#3B82F6] cursor-pointer'
                          : 'border-white/10 bg-black/30 opacity-50 cursor-not-allowed'
                      }`}
                    >
                      <span
                        className={`w-9 h-9 rounded-full bg-gradient-to-br ${preset.accentClass} flex items-center justify-center font-display text-xs font-black text-white`}
                      >
                        {unlocked ? preset.initials : <Lock className="w-3.5 h-3.5" />}
                      </span>
                      <span className="text-[10px] text-[#E2ECFF] truncate w-full text-center">
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Career Title */}
            {spState.unlockedTitles.length > 1 && (
              <div className="space-y-1.5">
                <label
                  htmlFor="sp-career-title"
                  className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#93C5FD]"
                >
                  Career Title
                </label>
                <select
                  id="sp-career-title"
                  value={spState.selectedTitle}
                  onChange={(e) => {
                    playCardPlace(settings.soundEnabled);
                    selectProfileTitle(e.target.value);
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-[#2563EB]/45 bg-[#041033] text-sm text-white focus:outline-none focus:border-[#E11D38]"
                >
                  {spState.unlockedTitles.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Cloud Account Sync */}
            <SupabaseAccountCard />

            {/* Reset Career */}
            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
              <span className="text-xs text-[#93C5FD]">
                Reset Single Player level and stats
              </span>
              <button
                type="button"
                onClick={handleResetSinglePlayerCareer}
                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                  confirmCareerReset
                    ? 'border-rose-400 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                    : 'border-white/15 bg-black/30 text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{confirmCareerReset ? 'Confirm Reset' : 'Reset Career'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME MODES PROGRESS & 11-MODE MASTERY COLLECTION MODAL */}
      {showGameModesModal && (
        <GameModeCollectionModal
          spState={spState}
          onSelectPlayMode={(modeId) => {
            setShowGameModesModal(false);
            const modeDef = GAME_MODE_BY_ID[modeId];
            onStartRecommendedMatch(
              (modeDef?.recommendedLeague ?? currentLevelSpec.recommendedLeague) as LeagueName,
              modeId
            );
          }}
          onClose={() => setShowGameModesModal(false)}
        />
      )}
    </div>
  );
};
