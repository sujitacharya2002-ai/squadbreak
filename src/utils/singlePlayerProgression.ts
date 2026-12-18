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
  GAME_MODES_REGISTRY,
  GAME_MODE_BY_ID,
  TOTAL_MASTERY_WINS_REQUIRED,
  type GameModeDefinition,
  type GameModeId,
} from '../data/gameModesRegistry';
import {
  POWER_CARDS_REGISTRY,
  POWER_CARD_BY_ID,
  type PowerCardId,
} from '../data/powerCardsRegistry';
import { getActiveTestingConfig } from '../config/testingConfig';
import {
  ACHIEVEMENTS,
  AVATAR_PRESETS,
  CLUB_COUNTRY_CHALLENGES,
  DAILY_REWARD_SCHEDULE,
  EXCHANGE_RECIPES,
  MAX_EQUIPPED_POWERS,
  SINGLE_PLAYER_LEVELS,
  SPECIAL_EDITION_BY_ID,
  WEEKLY_CHALLENGE_POOL,
  type AchievementDef,
  type CollectionChallengeDef,
  type DailyRewardSpec,
  type ExchangeRecipe,
  type LevelChallengeDef,
  type LevelSpec,
  type SpecialEditionCategory,
  type WeeklyChallengeTemplate,
} from '../data/singlePlayerData';
import { getManagerRank, loadCareerProfile, saveCareerProfile } from './careerProfile';
import { loadGameSettings, saveGameSettings } from './gameSettings';
import {
  fetchCloudSinglePlayerProfile,
  isSupabaseConfigured,
  pushCloudSinglePlayerProfile,
  recordCloudMatchResult,
} from '../lib/supabase';

const SP_STORAGE_KEY = 'squadbreak_sp_progression_v1';
const SP_EVENT = 'squadbreak_sp_updated';

export interface CollectedCardEntry {
  key: string;
  card: PlayerCard;
  count: number;
  firstAcquiredAt: number;
  lastAcquiredAt: number;
  source: 'MATCH_WIN' | 'LEVEL_REWARD' | 'EXCHANGE' | 'COLLECTION_REWARD' | 'WEEKLY_REWARD' | 'DAILY_REWARD';
  specialEditionCategory?: SpecialEditionCategory;
  editionLabel?: string;
}

export interface SpMatchHistoryItem {
  id: string;
  timestamp: number;
  league: LeagueName;
  modeId: string;
  modeTitle: string;
  formationCode: string;
  finalScore: number;
  basePoints: number;
  xpEarned: number;
  won: boolean;
  legalSquad: boolean;
  finishLabel: string;
  specialCardName?: string;
  specialCardWon?: boolean;
  powerCount: number;
}

export interface PeriodChallengeEntry {
  templateId: string;
  progress: number;
  completed: boolean;
}

export interface PeriodChallengeBucket {
  periodKey: string;
  items: PeriodChallengeEntry[];
}

export interface SinglePlayerStats {
  matchesPlayed: number;
  wins: number;
  losses: number;
  currentWinStreak: number;
  bestWinStreak: number;
  bestScore: number;
  legalSquadCount: number;
  legendTradesCount: number;
  exchangesCompleted: number;
  powerActivations: number;
  underdogWins: number;
  postWhistleWins: number;
  specialPlayerWins: number;
  duplicatesCollected: number;
  distinctModesWon: string[];
  distinctLeaguesWon: string[];
  byLeague: Record<string, { matches: number; wins: number; bestScore: number }>;
  byMode: Record<string, { matches: number; wins: number; bestScore: number }>;
}

export interface ModeMasteryProgress {
  wins: number;
  challengeCount: number;
  mastered: boolean;
  masteredAt: number | null;
}

export interface SinglePlayerState {
  level: number;
  masteryCompleted: boolean;
  xp: number;
  unlockedPowerCards: PowerCardKind[];
  equippedPowerCards: PowerCardKind[];
  /** Permanently unlocked 11-power cards (testing access NEVER permanently unlocks these) */
  permanentUnlockedPowerCardIds: PowerCardId[];
  /** Per-card cumulative usage totals across matches */
  powerCardUsageTotals: Partial<Record<PowerCardId, number>>;
  /** Per-mode mastery progress for all 11 Game Modes */
  modeMastery: Record<GameModeId, ModeMasteryProgress>;
  unlockedAvatars: string[];
  selectedAvatarId: string;
  unlockedTitles: string[];
  selectedTitle: string;
  collection: Record<string, CollectedCardEntry>;
  completedExchanges: string[];
  completedCollectionChallenges: string[];
  unlockedAchievements: string[];
  levelChallengeProgress: Record<string, number>;
  dailyReward: {
    lastClaimedDateKey: string | null;
    streakDay: number;
    totalClaimed: number;
  };
  weeklyBucket: PeriodChallengeBucket;
  stats: SinglePlayerStats;
  history: SpMatchHistoryItem[];
}

export interface SinglePlayerMatchInput {
  matchId: string;
  league: LeagueName;
  modeId: string;
  formationCode: string;
  finishLabel: string;
  finalScore: number;
  basePoints: number;
  won: boolean;
  legalSquad: boolean;
  legendTradesUsed: number;
  activatedPowerCount: number;
  heldExactSpecialPlayer: boolean;
  beatHigherBaseOpponent: boolean;
  wonAfterOpponentWhistle: boolean;
  specialCard: PlayerCard | null;
  /** Optional 11-power usage map by PowerCardId for Mode Mastery tracking */
  powerUsageByCardId?: Partial<Record<PowerCardId, number>>;
  victoryType?: 'SQUAD_VICTORY' | 'KO_100' | 'FINAL_WHISTLE' | 'EMPTY_DECK';
}

export interface XpBreakdownLine {
  label: string;
  xp: number;
}

export interface SinglePlayerMatchRewardSummary {
  matchId: string;
  won: boolean;
  finalScore: number;
  xpLines: XpBreakdownLine[];
  totalXpEarned: number;
  xpBreakdownText: string;
  previousLevel: number;
  newLevel: number;
  didLevelUp: boolean;
  didCompleteMastery: boolean;
  unlockedLevelRewards: Array<{
    levelCompleted: number;
    powerCardTitle?: string;
    powerCardKind?: PowerCardKind;
    specialEditionName?: string;
    specialEditionLabel?: string;
    titleUnlock?: string;
    avatarLabel?: string;
    bonusXp: number;
  }>;
  specialCardEarned: {
    card: PlayerCard;
    isNew: boolean;
    newCopyCount: number;
  } | null;
  specialCardMissed: PlayerCard | null;
  completedLevelChallengesNow: LevelChallengeDef[];
  completedWeeklyNow: WeeklyChallengeTemplate[];
  weeklyLegendsUnlocked: PlayerCard[];
  weeklyPowerUnlocked: PowerCardKind | null;
  weeklyPowerUnlockedTitle: string | null;
  completedCollectionsNow: CollectionChallengeDef[];
  unlockedAchievementsNow: AchievementDef[];
  /** Updated Mode Mastery summary for Victory Screen */
  modeMasteryUpdate?: {
    modeId: GameModeId;
    modeTitle: string;
    previousPct: number;
    newPct: number;
    wins: number;
    requiredWins: number;
    powerCardId: PowerCardId;
    powerCount: number;
    requiredPowerCount: number;
    justMastered: boolean;
    newlyUnlockedModeTitle: string | null;
    newlyUnlockedPowerCardTitle: string | null;
  } | null;
  state: SinglePlayerState;
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getIsoWeekKey(date = new Date()): string {
  const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function pickSeededSubset<T>(pool: T[], seedStr: string, count: number): T[] {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    hash = Math.imul(hash ^ (i + 17), 1664525) + 1013904223;
    const idx = Math.abs(hash) % (i + 1);
    [copy[i], copy[idx]] = [copy[idx], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

export function getYesterdayLocalDateKey(date = new Date()): string {
  const prev = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return getLocalDateKey(prev);
}

function buildWeeklyBucket(weekKey = getIsoWeekKey()): PeriodChallengeBucket {
  const tier2 = pickSeededSubset(
    WEEKLY_CHALLENGE_POOL.filter((t) => t.tier === 'LEGENDS_2'),
    `weekly-t2-${weekKey}`,
    1
  );
  const tier3 = pickSeededSubset(
    WEEKLY_CHALLENGE_POOL.filter((t) => t.tier === 'LEGENDS_3'),
    `weekly-t3-${weekKey}`,
    1
  );
  const tierPower = pickSeededSubset(
    WEEKLY_CHALLENGE_POOL.filter((t) => t.tier === 'POWER_CARD'),
    `weekly-tp-${weekKey}`,
    1
  );
  const picked = [...tier2, ...tier3, ...tierPower];
  return {
    periodKey: weekKey,
    items: picked.map((t) => ({ templateId: t.id, progress: 0, completed: false })),
  };
}

export function createInitialModeMastery(): Record<GameModeId, ModeMasteryProgress> {
  return Object.fromEntries(
    GAME_MODES_REGISTRY.map((m) => [
      m.id,
      { wins: 0, challengeCount: 0, mastered: false, masteredAt: null },
    ])
  ) as Record<GameModeId, ModeMasteryProgress>;
}

export function createInitialSinglePlayerState(): SinglePlayerState {
  return {
    level: 1,
    masteryCompleted: false,
    xp: 0,
    unlockedPowerCards: [],
    equippedPowerCards: [],
    permanentUnlockedPowerCardIds: ['LEGEND_TRADE'],
    powerCardUsageTotals: {},
    modeMastery: createInitialModeMastery(),
    unlockedAvatars: ['av-rookie'],
    selectedAvatarId: 'av-rookie',
    unlockedTitles: ['Rookie Manager'],
    selectedTitle: 'Rookie Manager',
    collection: {},
    completedExchanges: [],
    completedCollectionChallenges: [],
    unlockedAchievements: [],
    levelChallengeProgress: {},
    dailyReward: {
      lastClaimedDateKey: null,
      streakDay: 0,
      totalClaimed: 0,
    },
    weeklyBucket: buildWeeklyBucket(),
    stats: {
      matchesPlayed: 0,
      wins: 0,
      losses: 0,
      currentWinStreak: 0,
      bestWinStreak: 0,
      bestScore: 0,
      legalSquadCount: 0,
      legendTradesCount: 0,
      exchangesCompleted: 0,
      powerActivations: 0,
      underdogWins: 0,
      postWhistleWins: 0,
      specialPlayerWins: 0,
      duplicatesCollected: 0,
      distinctModesWon: [],
      distinctLeaguesWon: [],
      byLeague: {},
      byMode: {},
    },
    history: [],
  };
}

function ensureCurrentBuckets(state: SinglePlayerState): SinglePlayerState {
  const week = getIsoWeekKey();
  let weeklyBucket = state.weeklyBucket;
  const isInvalid =
    !weeklyBucket ||
    weeklyBucket.periodKey !== week ||
    !Array.isArray(weeklyBucket.items) ||
    weeklyBucket.items.length !== 3 ||
    weeklyBucket.items.some((item) => !WEEKLY_CHALLENGE_POOL.some((w) => w.id === item.templateId));

  if (isInvalid) {
    weeklyBucket = buildWeeklyBucket(week);
    return { ...state, weeklyBucket };
  }
  return state;
}

let cloudSyncTimer: number | null = null;

function normalizeSinglePlayerState(parsed: Partial<SinglePlayerState>): SinglePlayerState {
  const fallback = createInitialSinglePlayerState();
  const merged: SinglePlayerState = {
    ...fallback,
    ...parsed,
    level:
      typeof parsed.level === 'number' && Number.isFinite(parsed.level)
        ? Math.max(1, Math.min(SINGLE_PLAYER_LEVELS.length, Math.floor(parsed.level)))
        : fallback.level,
    xp:
      typeof parsed.xp === 'number' && Number.isFinite(parsed.xp)
        ? Math.max(0, Math.floor(parsed.xp))
        : fallback.xp,
    unlockedPowerCards: Array.isArray(parsed.unlockedPowerCards) ? parsed.unlockedPowerCards : [],
    equippedPowerCards: Array.isArray(parsed.equippedPowerCards) ? parsed.equippedPowerCards : [],
    permanentUnlockedPowerCardIds:
      Array.isArray(parsed.permanentUnlockedPowerCardIds) &&
      parsed.permanentUnlockedPowerCardIds.length > 0
        ? Array.from(new Set<PowerCardId>(['LEGEND_TRADE', ...parsed.permanentUnlockedPowerCardIds]))
        : ['LEGEND_TRADE'],
    powerCardUsageTotals:
      parsed.powerCardUsageTotals && typeof parsed.powerCardUsageTotals === 'object'
        ? parsed.powerCardUsageTotals
        : {},
    modeMastery: (() => {
      const base = createInitialModeMastery();
      const raw = parsed.modeMastery as Partial<Record<GameModeId, ModeMasteryProgress>> | undefined;
      if (raw && typeof raw === 'object') {
        for (const m of GAME_MODES_REGISTRY) {
          const entry = raw[m.id];
          if (entry && typeof entry === 'object') {
            base[m.id] = {
              wins: typeof entry.wins === 'number' ? Math.max(0, Math.floor(entry.wins)) : 0,
              challengeCount:
                typeof entry.challengeCount === 'number'
                  ? Math.max(0, Math.floor(entry.challengeCount))
                  : 0,
              mastered: Boolean(entry.mastered),
              masteredAt: typeof entry.masteredAt === 'number' ? entry.masteredAt : null,
            };
          }
        }
      }
      return base;
    })(),
    unlockedAvatars:
      Array.isArray(parsed.unlockedAvatars) && parsed.unlockedAvatars.length > 0
        ? parsed.unlockedAvatars
        : ['av-rookie'],
    unlockedTitles:
      Array.isArray(parsed.unlockedTitles) && parsed.unlockedTitles.length > 0
        ? parsed.unlockedTitles
        : ['Rookie Manager'],
    collection: parsed.collection && typeof parsed.collection === 'object' ? parsed.collection : {},
    completedExchanges: Array.isArray(parsed.completedExchanges) ? parsed.completedExchanges : [],
    completedCollectionChallenges: Array.isArray(parsed.completedCollectionChallenges)
      ? parsed.completedCollectionChallenges
      : [],
    unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
    levelChallengeProgress:
      parsed.levelChallengeProgress && typeof parsed.levelChallengeProgress === 'object'
        ? parsed.levelChallengeProgress
        : {},
    dailyReward:
      parsed.dailyReward && typeof parsed.dailyReward === 'object'
        ? {
            lastClaimedDateKey:
              typeof parsed.dailyReward.lastClaimedDateKey === 'string'
                ? parsed.dailyReward.lastClaimedDateKey
                : null,
            streakDay:
              typeof parsed.dailyReward.streakDay === 'number' ? parsed.dailyReward.streakDay : 0,
            totalClaimed:
              typeof parsed.dailyReward.totalClaimed === 'number'
                ? parsed.dailyReward.totalClaimed
                : 0,
          }
        : fallback.dailyReward,
    stats: {
      ...fallback.stats,
      ...(parsed.stats ?? {}),
      distinctModesWon: Array.isArray(parsed.stats?.distinctModesWon) ? parsed.stats!.distinctModesWon : [],
      distinctLeaguesWon: Array.isArray(parsed.stats?.distinctLeaguesWon) ? parsed.stats!.distinctLeaguesWon : [],
      byLeague: parsed.stats?.byLeague ?? {},
      byMode: parsed.stats?.byMode ?? {},
    },
    history: Array.isArray(parsed.history) ? parsed.history.slice(0, 40) : [],
  };
  return ensureCurrentBuckets(merged);
}

function scheduleCloudProfileSync(state: SinglePlayerState): void {
  if (!isSupabaseConfigured || typeof window === 'undefined') return;
  if (cloudSyncTimer !== null) {
    window.clearTimeout(cloudSyncTimer);
  }
  cloudSyncTimer = window.setTimeout(() => {
    cloudSyncTimer = null;
    void pushCloudSinglePlayerProfile(state);
  }, 600);
}

export function loadSinglePlayerState(): SinglePlayerState {
  const fallback = createInitialSinglePlayerState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(SP_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SinglePlayerState>;
    const normalized = normalizeSinglePlayerState(parsed);
    if (normalized.weeklyBucket.periodKey !== parsed.weeklyBucket?.periodKey) {
      saveSinglePlayerState(normalized, { skipCloudSync: true });
    }
    return normalized;
  } catch {
    return fallback;
  }
}

export function saveSinglePlayerState(
  state: SinglePlayerState,
  options?: { skipCloudSync?: boolean }
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SP_STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent(SP_EVENT, { detail: state }));
  } catch {
    // Ignore storage errors
  }
  if (!options?.skipCloudSync) {
    scheduleCloudProfileSync(state);
  }
}

export async function syncSinglePlayerWithSupabase(): Promise<{
  ok: boolean;
  direction?: 'pulled' | 'pushed';
  error?: string;
}> {
  if (!isSupabaseConfigured) return { ok: false };
  const local = loadSinglePlayerState();
  const { profile, error } = await fetchCloudSinglePlayerProfile();
  if (error) {
    return { ok: false, error };
  }

  if (profile && profile.state_json && typeof profile.state_json === 'object') {
    const cloudState = normalizeSinglePlayerState(profile.state_json);
    const cloudProgressScore =
      cloudState.xp + cloudState.stats.matchesPlayed * 50 + Object.keys(cloudState.collection).length * 25;
    const localProgressScore =
      local.xp + local.stats.matchesPlayed * 50 + Object.keys(local.collection).length * 25;

    if (cloudProgressScore > localProgressScore) {
      saveSinglePlayerState(cloudState, { skipCloudSync: true });
      const currentCareer = loadCareerProfile();
      const cloudCareer =
        profile.career_json && typeof profile.career_json === 'object' ? profile.career_json : {};
      const nextManagerName =
        (profile.manager_name && profile.manager_name.trim()) ||
        (typeof cloudCareer.managerName === 'string' && cloudCareer.managerName.trim()) ||
        currentCareer.managerName;
      saveCareerProfile({
        ...currentCareer,
        ...cloudCareer,
        managerName: nextManagerName.slice(0, 24),
        totalXp: Math.max(currentCareer.totalXp, Number(cloudCareer.totalXp ?? 0), cloudState.xp),
      });
      if (profile.settings_json && typeof profile.settings_json === 'object') {
        const currentSettings = loadGameSettings();
        saveGameSettings({
          ...currentSettings,
          soundEnabled:
            typeof profile.settings_json.soundEnabled === 'boolean'
              ? profile.settings_json.soundEnabled
              : currentSettings.soundEnabled,
          autoFullscreen:
            typeof profile.settings_json.autoFullscreen === 'boolean'
              ? profile.settings_json.autoFullscreen
              : currentSettings.autoFullscreen,
          playerName: nextManagerName.slice(0, 18),
        });
      }
      return { ok: true, direction: 'pulled' };
    }
  }

  const pushRes = await pushCloudSinglePlayerProfile(local);
  if (!pushRes.ok) {
    return { ok: false, error: pushRes.error ?? undefined };
  }
  return { ok: true, direction: 'pushed' };
}

export function subscribeSinglePlayerState(cb: (state: SinglePlayerState) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => cb(loadSinglePlayerState());
  window.addEventListener(SP_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(SP_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

export function resetSinglePlayerProgression(): SinglePlayerState {
  const fresh = createInitialSinglePlayerState();
  saveSinglePlayerState(fresh);
  return fresh;
}

export function getLevelSpec(level: number): LevelSpec {
  const clamped = Math.max(1, Math.min(SINGLE_PLAYER_LEVELS.length, level));
  return SINGLE_PLAYER_LEVELS[clamped - 1];
}

export function getCollectionCardKey(card: PlayerCard, specialEditionId?: string): string {
  if (specialEditionId) return `special:${specialEditionId}`;
  return card.athleteId;
}

function addCardToCollection(
  collection: Record<string, CollectedCardEntry>,
  card: PlayerCard,
  source: CollectedCardEntry['source'],
  options?: { specialEditionId?: string; category?: SpecialEditionCategory; editionLabel?: string }
): { nextCollection: Record<string, CollectedCardEntry>; isNew: boolean; newCount: number } {
  const key = getCollectionCardKey(card, options?.specialEditionId);
  const now = Date.now();
  const existing = collection[key];
  if (existing) {
    const updated: CollectedCardEntry = {
      ...existing,
      count: existing.count + 1,
      lastAcquiredAt: now,
    };
    return {
      nextCollection: { ...collection, [key]: updated },
      isNew: false,
      newCount: updated.count,
    };
  }
  const created: CollectedCardEntry = {
    key,
    card,
    count: 1,
    firstAcquiredAt: now,
    lastAcquiredAt: now,
    source,
    specialEditionCategory: options?.category,
    editionLabel: options?.editionLabel,
  };
  return {
    nextCollection: { ...collection, [key]: created },
    isNew: true,
    newCount: 1,
  };
}

export function getLevelChallengeProgress(
  challenge: LevelChallengeDef,
  state: SinglePlayerState
): { current: number; target: number; completed: boolean } {
  let current = state.levelChallengeProgress[challenge.id] ?? 0;

  if (challenge.metric === 'DISTINCT_MODE_WINS') {
    current = Math.max(current, state.stats.distinctModesWon.length);
  } else if (challenge.metric === 'DISTINCT_LEAGUE_WINS') {
    current = Math.max(current, state.stats.distinctLeaguesWon.length);
  } else if (challenge.metric === 'WIN_STREAK') {
    current = Math.max(current, state.stats.bestWinStreak);
  } else if (challenge.metric === 'EXCHANGES_COMPLETED') {
    current = Math.max(current, state.stats.exchangesCompleted);
  } else if (challenge.metric === 'COLLECTION_CHALLENGES_COMPLETED') {
    current = Math.max(current, state.completedCollectionChallenges.length);
  } else if (challenge.metric === 'HIGH_SCORE_MATCH') {
    current = Math.max(current, state.stats.bestScore);
  } else if (challenge.metric === 'LEAGUE_WIN' && challenge.leagueFilter) {
    current = Math.max(current, state.stats.byLeague[challenge.leagueFilter]?.wins ?? 0);
  } else if (challenge.metric === 'MODE_WIN' && challenge.modeFilter) {
    current = Math.max(current, state.stats.byMode[challenge.modeFilter]?.wins ?? 0);
  } else if (challenge.metric === 'OTHER_MODE_WIN') {
    const otherModesWon = state.stats.distinctModesWon.filter((m) => m !== challenge.modeFilter).length;
    current = Math.max(current, otherModesWon);
  }

  const clamped = Math.min(challenge.target, current);
  return {
    current: clamped,
    target: challenge.target,
    completed: current >= challenge.target,
  };
}

export function getAchievementProgress(
  ach: AchievementDef,
  state: SinglePlayerState
): { current: number; target: number; unlocked: boolean } {
  const entries = Object.values(state.collection);
  let val = 0;
  switch (ach.metric) {
    case 'TOTAL_WINS':
      val = state.stats.wins;
      break;
    case 'DISTINCT_MODE_WINS':
      val = state.stats.distinctModesWon.length;
      break;
    case 'DISTINCT_LEAGUE_WINS':
      val = state.stats.distinctLeaguesWon.length;
      break;
    case 'BEST_WIN_STREAK':
      val = state.stats.bestWinStreak;
      break;
    case 'UNIQUE_CARDS_COLLECTED':
      val = entries.length;
      break;
    case 'DUPLICATES_COLLECTED':
      val = state.stats.duplicatesCollected;
      break;
    case 'EXCHANGES_COMPLETED':
      val = state.stats.exchangesCompleted;
      break;
    case 'UNDERDOG_WINS':
      val = state.stats.underdogWins;
      break;
    case 'POST_WHISTLE_WINS':
      val = state.stats.postWhistleWins;
      break;
    case 'LEGEND_TRADES':
      val = state.stats.legendTradesCount;
      break;
    case 'CLUB_OR_COUNTRY_COMPLETED':
      val = state.completedCollectionChallenges.length;
      break;
    case 'CAREER_XP':
      val = state.xp;
      break;
  }
  return {
    current: Math.min(ach.target, val),
    target: ach.target,
    unlocked: state.unlockedAchievements.includes(ach.id) || val >= ach.target,
  };
}

export function getCollectionChallengeProgress(
  challenge: CollectionChallengeDef,
  state: SinglePlayerState
): { current: number; target: number; completed: boolean } {
  const entries = Object.values(state.collection);
  const matching = entries.filter((e) =>
    challenge.kind === 'CLUB'
      ? e.card.club === challenge.targetKey
      : e.card.nationality === challenge.targetKey
  );
  const count = matching.length;
  return {
    current: Math.min(challenge.targetCount, count),
    target: challenge.targetCount,
    completed: state.completedCollectionChallenges.includes(challenge.id) || count >= challenge.targetCount,
  };
}

function evaluateCollectionChallenges(state: SinglePlayerState): {
  nextState: SinglePlayerState;
  newlyCompleted: CollectionChallengeDef[];
  bonusXp: number;
} {
  let working = state;
  const newlyCompleted: CollectionChallengeDef[] = [];
  let bonusXp = 0;

  for (const ch of CLUB_COUNTRY_CHALLENGES) {
    if (working.completedCollectionChallenges.includes(ch.id)) continue;
    const prog = getCollectionChallengeProgress(ch, working);
    if (prog.current >= ch.targetCount) {
      newlyCompleted.push(ch);
      bonusXp += ch.bonusXp;
      let nextCollection = working.collection;
      let nextTitles = working.unlockedTitles;

      if (ch.rewardSpecialId && SPECIAL_EDITION_BY_ID[ch.rewardSpecialId]) {
        const se = SPECIAL_EDITION_BY_ID[ch.rewardSpecialId];
        nextCollection = addCardToCollection(nextCollection, se.card, 'COLLECTION_REWARD', {
          specialEditionId: se.id,
          category: se.category,
          editionLabel: se.editionLabel,
        }).nextCollection;
      }
      if (ch.rewardTitle && !nextTitles.includes(ch.rewardTitle)) {
        nextTitles = [...nextTitles, ch.rewardTitle];
      }
      working = {
        ...working,
        completedCollectionChallenges: [...working.completedCollectionChallenges, ch.id],
        collection: nextCollection,
        unlockedTitles: nextTitles,
      };
    }
  }

  return { nextState: working, newlyCompleted, bonusXp };
}

function evaluateAchievements(state: SinglePlayerState): {
  nextState: SinglePlayerState;
  newlyUnlocked: AchievementDef[];
  bonusXp: number;
} {
  let working = state;
  const newlyUnlocked: AchievementDef[] = [];
  let bonusXp = 0;

  for (const ach of ACHIEVEMENTS) {
    if (working.unlockedAchievements.includes(ach.id)) continue;
    const prog = getAchievementProgress(ach, working);
    if (prog.current >= ach.target) {
      newlyUnlocked.push(ach);
      bonusXp += ach.xpReward;
      working = {
        ...working,
        unlockedAchievements: [...working.unlockedAchievements, ach.id],
        unlockedTitles: working.unlockedTitles.includes(ach.badgeLabel)
          ? working.unlockedTitles
          : [...working.unlockedTitles, ach.badgeLabel],
      };
    }
  }
  return { nextState: working, newlyUnlocked, bonusXp };
}

function evaluateLevelUpChain(state: SinglePlayerState): {
  nextState: SinglePlayerState;
  unlockedLevelRewards: SinglePlayerMatchRewardSummary['unlockedLevelRewards'];
  didLevelUp: boolean;
  didCompleteMastery: boolean;
} {
  let working = state;
  const unlockedLevelRewards: SinglePlayerMatchRewardSummary['unlockedLevelRewards'] = [];
  let didLevelUp = false;
  let didCompleteMastery = false;

  // Strictly require BOTH XP threshold AND all mandatory challenges for current level!
  while (!working.masteryCompleted) {
    const spec = getLevelSpec(working.level);
    const xpMet = working.xp >= spec.requiredXp;
    const challengesMet = spec.challenges.every(
      (ch) => getLevelChallengeProgress(ch, working).completed
    );

    if (!xpMet || !challengesMet) break;

    const reward = spec.reward;
    let nextUnlockedPowers = [...working.unlockedPowerCards];
    let nextEquippedPowers = [...working.equippedPowerCards];
    let powerCardTitle: string | undefined;

    if (reward.powerCardUnlock && !nextUnlockedPowers.includes(reward.powerCardUnlock)) {
      nextUnlockedPowers.push(reward.powerCardUnlock);
      powerCardTitle =
        POWER_CARD_PLACEHOLDERS.find((p) => p.kind === reward.powerCardUnlock)?.title ??
        reward.powerCardUnlock;
      if (nextEquippedPowers.length < MAX_EQUIPPED_POWERS) {
        nextEquippedPowers.push(reward.powerCardUnlock);
      }
    }

    let nextCollection = working.collection;
    let specialEditionName: string | undefined;
    let specialEditionLabel: string | undefined;
    if (reward.specialEditionId && SPECIAL_EDITION_BY_ID[reward.specialEditionId]) {
      const se = SPECIAL_EDITION_BY_ID[reward.specialEditionId];
      specialEditionName = se.card.name;
      specialEditionLabel = se.editionLabel;
      nextCollection = addCardToCollection(nextCollection, se.card, 'LEVEL_REWARD', {
        specialEditionId: se.id,
        category: se.category,
        editionLabel: se.editionLabel,
      }).nextCollection;
    }

    const nextTitles =
      reward.titleUnlock && !working.unlockedTitles.includes(reward.titleUnlock)
        ? [...working.unlockedTitles, reward.titleUnlock]
        : working.unlockedTitles;

    const nextAvatars =
      reward.avatarUnlock && !working.unlockedAvatars.includes(reward.avatarUnlock)
        ? [...working.unlockedAvatars, reward.avatarUnlock]
        : working.unlockedAvatars;

    const avatarLabel = reward.avatarUnlock
      ? AVATAR_PRESETS.find((a) => a.id === reward.avatarUnlock)?.label
      : undefined;

    const bonusXp = reward.bonusXp ?? 0;

    unlockedLevelRewards.push({
      levelCompleted: spec.level,
      powerCardTitle,
      powerCardKind: reward.powerCardUnlock,
      specialEditionName,
      specialEditionLabel,
      titleUnlock: reward.titleUnlock,
      avatarLabel,
      bonusXp,
    });

    const isFinalLevel = working.level >= SINGLE_PLAYER_LEVELS.length;
    if (isFinalLevel) {
      didCompleteMastery = true;
      working = {
        ...working,
        masteryCompleted: true,
        xp: working.xp + bonusXp,
        unlockedPowerCards: nextUnlockedPowers,
        equippedPowerCards: nextEquippedPowers,
        collection: nextCollection,
        unlockedTitles: nextTitles,
        unlockedAvatars: nextAvatars,
      };
      break;
    } else {
      didLevelUp = true;
      working = {
        ...working,
        level: working.level + 1,
        xp: working.xp + bonusXp,
        unlockedPowerCards: nextUnlockedPowers,
        equippedPowerCards: nextEquippedPowers,
        collection: nextCollection,
        unlockedTitles: nextTitles,
        unlockedAvatars: nextAvatars,
      };
    }
  }

  return {
    nextState: working,
    unlockedLevelRewards,
    didLevelUp,
    didCompleteMastery,
  };
}

function updatePeriodChallengeBucket(
  bucket: PeriodChallengeBucket,
  pool: WeeklyChallengeTemplate[],
  input: SinglePlayerMatchInput
): {
  nextBucket: PeriodChallengeBucket;
  newlyCompleted: WeeklyChallengeTemplate[];
  xpGained: number;
} {
  const newlyCompleted: WeeklyChallengeTemplate[] = [];
  let xpGained = 0;

  const nextItems = bucket.items.map((entry) => {
    if (entry.completed) return entry;
    const tpl = pool.find((t) => t.id === entry.templateId);
    if (!tpl) return entry;

    let delta = 0;
    switch (tpl.metric) {
      case 'MATCHES_PLAYED':
        delta = 1;
        break;
      case 'MATCH_WINS':
        delta = input.won ? 1 : 0;
        break;
      case 'LEGAL_SQUADS':
        delta = input.legalSquad ? 1 : 0;
        break;
      case 'LEGEND_TRADES':
        delta = input.legendTradesUsed;
        break;
      case 'POWER_ACTIVATIONS':
        delta = input.activatedPowerCount;
        break;
      case 'SCORE_75_PLUS':
        delta = input.finalScore >= 75 ? 1 : 0;
        break;
      case 'MODE_BALANCED_PLAY':
        delta = input.modeId === 'mode-balance' ? 1 : 0;
        break;
      case 'MODE_COUNTRY_WIN':
        delta = input.won && input.modeId === 'mode-country' ? 1 : 0;
        break;
      case 'MODE_ELITEMAN_WIN':
        delta = input.won && input.modeId === 'mode-eliteman' ? 1 : 0;
        break;
      case 'LEAGUE_UCL_OR_WORLD_WIN':
        delta =
          input.won && (input.league === 'Champions League' || input.league === 'World League')
            ? 1
            : 0;
        break;
    }

    if (delta <= 0) return entry;
    const nextProgress = Math.min(tpl.target, entry.progress + delta);
    const nowDone = nextProgress >= tpl.target;
    if (nowDone) {
      newlyCompleted.push(tpl);
      xpGained += tpl.xpReward;
    }
    return {
      ...entry,
      progress: nextProgress,
      completed: nowDone,
    };
  });

  return {
    nextBucket: { ...bucket, items: nextItems },
    newlyCompleted,
    xpGained,
  };
}

export function processSinglePlayerMatchResult(
  input: SinglePlayerMatchInput
): SinglePlayerMatchRewardSummary {
  let state = ensureCurrentBuckets(loadSinglePlayerState());
  const previousLevel = state.level;

  const modeDef = GAME_MODE_BY_ID[input.modeId as GameModeId];
  const testingCfg = getActiveTestingConfig();

  // 1. Base match XP breakdown (awards exact Mode XP 100..750 on victory)
  const xpLines: XpBreakdownLine[] = [];
  if (input.won && modeDef) {
    xpLines.push({ label: `${modeDef.title} Victory`, xp: modeDef.xpReward });
  } else {
    const participationXp = Math.max(20, Math.round(input.finalScore * 0.45));
    xpLines.push({ label: 'Match Participation', xp: participationXp });
    if (input.won) {
      xpLines.push({ label: 'Victory Bonus', xp: 60 });
    }
  }
  if (input.legalSquad) {
    xpLines.push({ label: 'Legal 11-Card Squad', xp: 25 });
  }
  if (input.legendTradesUsed > 0) {
    xpLines.push({
      label: `Legend Trade${input.legendTradesUsed > 1 ? ` ×${input.legendTradesUsed}` : ''}`,
      xp: input.legendTradesUsed * 15,
    });
  }
  if (input.won && input.beatHigherBaseOpponent) {
    xpLines.push({ label: 'Underdog Victory', xp: 25 });
  }
  if (input.won && input.wonAfterOpponentWhistle) {
    xpLines.push({ label: 'Post-Whistle Counter', xp: 30 });
  }
  if (input.activatedPowerCount > 0) {
    xpLines.push({
      label: `Power Cards Activated ×${input.activatedPowerCount}`,
      xp: input.activatedPowerCount * 10,
    });
  }

  // 2. Update Collection on Victory
  let specialCardEarned: SinglePlayerMatchRewardSummary['specialCardEarned'] = null;
  let specialCardMissed: PlayerCard | null = null;
  let nextCollection = state.collection;
  let dupDelta = 0;

  if (input.specialCard) {
    if (input.won) {
      const added = addCardToCollection(nextCollection, input.specialCard, 'MATCH_WIN');
      nextCollection = added.nextCollection;
      if (!added.isNew) dupDelta = 1;
      specialCardEarned = {
        card: input.specialCard,
        isNew: added.isNew,
        newCopyCount: added.newCount,
      };
    } else {
      specialCardMissed = input.specialCard;
    }
  }

  // 3. Update Core Stats
  const nextStreak = input.won ? state.stats.currentWinStreak + 1 : 0;
  const nextBestStreak = Math.max(state.stats.bestWinStreak, nextStreak);
  const nextDistinctModes =
    input.won && !state.stats.distinctModesWon.includes(input.modeId)
      ? [...state.stats.distinctModesWon, input.modeId]
      : state.stats.distinctModesWon;
  const nextDistinctLeagues =
    input.won && !state.stats.distinctLeaguesWon.includes(input.league)
      ? [...state.stats.distinctLeaguesWon, input.league]
      : state.stats.distinctLeaguesWon;

  const prevLgStats = state.stats.byLeague[input.league] ?? { matches: 0, wins: 0, bestScore: 0 };
  const prevModeStats = state.stats.byMode[input.modeId] ?? { matches: 0, wins: 0, bestScore: 0 };

  const nextStats: SinglePlayerStats = {
    matchesPlayed: state.stats.matchesPlayed + 1,
    wins: state.stats.wins + (input.won ? 1 : 0),
    losses: state.stats.losses + (input.won ? 0 : 1),
    currentWinStreak: nextStreak,
    bestWinStreak: nextBestStreak,
    bestScore: Math.max(state.stats.bestScore, input.finalScore),
    legalSquadCount: state.stats.legalSquadCount + (input.legalSquad ? 1 : 0),
    legendTradesCount: state.stats.legendTradesCount + input.legendTradesUsed,
    exchangesCompleted: state.stats.exchangesCompleted,
    powerActivations: state.stats.powerActivations + input.activatedPowerCount,
    underdogWins: state.stats.underdogWins + (input.won && input.beatHigherBaseOpponent ? 1 : 0),
    postWhistleWins: state.stats.postWhistleWins + (input.won && input.wonAfterOpponentWhistle ? 1 : 0),
    specialPlayerWins: state.stats.specialPlayerWins + (input.won && input.heldExactSpecialPlayer ? 1 : 0),
    duplicatesCollected: state.stats.duplicatesCollected + dupDelta,
    distinctModesWon: nextDistinctModes,
    distinctLeaguesWon: nextDistinctLeagues,
    byLeague: {
      ...state.stats.byLeague,
      [input.league]: {
        matches: prevLgStats.matches + 1,
        wins: prevLgStats.wins + (input.won ? 1 : 0),
        bestScore: Math.max(prevLgStats.bestScore, input.finalScore),
      },
    },
    byMode: {
      ...state.stats.byMode,
      [input.modeId]: {
        matches: prevModeStats.matches + 1,
        wins: prevModeStats.wins + (input.won ? 1 : 0),
        bestScore: Math.max(prevModeStats.bestScore, input.finalScore),
      },
    },
  };

  // 4. Update Current Level Challenge Progress
  const nextLevelProgress = { ...state.levelChallengeProgress };
  const activeLevelSpec = getLevelSpec(state.level);
  const completedLevelChallengesBefore = new Set(
    activeLevelSpec.challenges
      .filter((ch) => getLevelChallengeProgress(ch, state).completed)
      .map((ch) => ch.id)
  );

  for (const ch of activeLevelSpec.challenges) {
    const prev = nextLevelProgress[ch.id] ?? 0;
    let inc = 0;
    switch (ch.metric) {
      case 'LEAGUE_AND_MODE_WIN':
        inc =
          input.won &&
          (!ch.leagueFilter || input.league === ch.leagueFilter) &&
          (!ch.modeFilter || input.modeId === ch.modeFilter)
            ? 1
            : 0;
        break;
      case 'OTHER_MODE_WIN':
        inc = input.won && input.modeId !== ch.modeFilter ? 1 : 0;
        break;
      case 'LEGAL_SQUAD_WIN':
        inc = input.won && input.legalSquad ? 1 : 0;
        break;
      case 'LEGEND_UPGRADE_IN_MATCH':
        inc = input.legendTradesUsed;
        break;
      case 'BEAT_HIGHER_BASE_OPPONENT':
        inc = input.won && input.beatHigherBaseOpponent ? 1 : 0;
        break;
      case 'WIN_AFTER_OPPONENT_WHISTLE':
        inc = input.won && input.wonAfterOpponentWhistle ? 1 : 0;
        break;
      case 'MULTI_POWER_WIN':
        inc = input.won && input.activatedPowerCount >= 2 ? 1 : 0;
        break;
      case 'SPECIAL_PLAYER_WIN':
        inc = input.won && input.heldExactSpecialPlayer ? 1 : 0;
        break;
      case 'HIGH_SCORE_MATCH':
        nextLevelProgress[ch.id] = Math.max(prev, input.finalScore);
        break;
      default:
        break;
    }
    if (inc > 0) {
      nextLevelProgress[ch.id] = prev + inc;
    }
  }

  // 5. Weekly Challenge Updates & Rewards (5 Legendary Players + 1 Power Card + XP)
  const weeklyRes = updatePeriodChallengeBucket(state.weeklyBucket, WEEKLY_CHALLENGE_POOL, input);

  if (weeklyRes.xpGained > 0) {
    xpLines.push({ label: 'Weekly Challenge Bonus', xp: weeklyRes.xpGained });
  }

  let nextUnlockedPowers = [...state.unlockedPowerCards];
  let nextEquippedPowers = [...state.equippedPowerCards];
  const weeklyLegendsUnlocked: PlayerCard[] = [];
  let weeklyPowerUnlocked: PowerCardKind | null = null;
  let weeklyPowerUnlockedTitle: string | null = null;

  if (weeklyRes.newlyCompleted.length > 0) {
    const worldCatalog = getLeagueCatalog('World League', true);
    const legendPool = worldCatalog.filter((c) => c.tier === 'LEGEND');

    for (const tpl of weeklyRes.newlyCompleted) {
      if (tpl.rewardLegendCount && tpl.rewardLegendCount > 0) {
        const unowned = legendPool.filter((c) => !nextCollection[c.athleteId]);
        const fallbackOwned = legendPool.filter((c) => Boolean(nextCollection[c.athleteId]));
        const candidates = [...unowned, ...fallbackOwned];
        let granted = 0;
        for (const cand of candidates) {
          if (granted >= tpl.rewardLegendCount) break;
          if (weeklyLegendsUnlocked.some((l) => l.athleteId === cand.athleteId)) continue;
          nextCollection = addCardToCollection(nextCollection, cand, 'WEEKLY_REWARD').nextCollection;
          weeklyLegendsUnlocked.push(cand);
          granted += 1;
        }
      }

      if (tpl.unlockPowerCard) {
        const lockedPower = POWER_CARD_PLACEHOLDERS.find(
          (p) => !nextUnlockedPowers.includes(p.kind)
        );
        if (lockedPower) {
          nextUnlockedPowers.push(lockedPower.kind);
          if (nextEquippedPowers.length < MAX_EQUIPPED_POWERS) {
            nextEquippedPowers.push(lockedPower.kind);
          }
          weeklyPowerUnlocked = lockedPower.kind;
          weeklyPowerUnlockedTitle = lockedPower.title;
        } else {
          xpLines.push({ label: 'Weekly Power Card Mastery Bonus', xp: 100 });
        }
      }
    }
  }

  const baseMatchXp = xpLines.reduce((s, l) => s + l.xp, 0);

  let workingState: SinglePlayerState = {
    ...state,
    xp: state.xp + baseMatchXp,
    unlockedPowerCards: nextUnlockedPowers,
    equippedPowerCards: nextEquippedPowers,
    collection: nextCollection,
    stats: nextStats,
    levelChallengeProgress: nextLevelProgress,
    weeklyBucket: weeklyRes.nextBucket,
  };

  // Detect newly completed level challenges
  const completedLevelChallengesNow = activeLevelSpec.challenges.filter(
    (ch) =>
      !completedLevelChallengesBefore.has(ch.id) &&
      getLevelChallengeProgress(ch, workingState).completed
  );

  // 6. Club/Country Collection Challenges & Achievements
  const colRes = evaluateCollectionChallenges(workingState);
  workingState = colRes.nextState;
  if (colRes.bonusXp > 0) {
    workingState = { ...workingState, xp: workingState.xp + colRes.bonusXp };
    xpLines.push({ label: 'Collection Challenge Bonus', xp: colRes.bonusXp });
  }

  const achRes = evaluateAchievements(workingState);
  workingState = achRes.nextState;
  if (achRes.bonusXp > 0) {
    workingState = { ...workingState, xp: workingState.xp + achRes.bonusXp };
    xpLines.push({ label: 'Achievement Bonus', xp: achRes.bonusXp });
  }

  // 7. Strict Level-Up Evaluation
  const lvlRes = evaluateLevelUpChain(workingState);
  workingState = lvlRes.nextState;
  const levelBonusTotal = lvlRes.unlockedLevelRewards.reduce((s, r) => s + r.bonusXp, 0);
  if (levelBonusTotal > 0) {
    xpLines.push({ label: 'Level-Up Reward Bonus', xp: levelBonusTotal });
  }

  // Re-check achievements once after level/collection rewards (e.g. if level reward added a Special Edition card!)
  const achFollowUp = evaluateAchievements(workingState);
  workingState = achFollowUp.nextState;
  const allNewAchievements = [...achRes.newlyUnlocked, ...achFollowUp.newlyUnlocked];
  if (achFollowUp.bonusXp > 0) {
    workingState = { ...workingState, xp: workingState.xp + achFollowUp.bonusXp };
    xpLines.push({ label: 'Milestone Achievement', xp: achFollowUp.bonusXp });
  }

  // 8. Cumulative 11-Mode Mastery & Permanent Power Card Unlocks
  const nextPowerUsageTotals: Partial<Record<PowerCardId, number>> = {
    ...(workingState.powerCardUsageTotals ?? {}),
  };
  if (input.powerUsageByCardId) {
    for (const [cardId, count] of Object.entries(input.powerUsageByCardId) as Array<
      [PowerCardId, number]
    >) {
      if (count > 0) {
        nextPowerUsageTotals[cardId] = (nextPowerUsageTotals[cardId] ?? 0) + count;
      }
    }
  }

  const nextModeMastery = { ...workingState.modeMastery };
  let nextPermanentPowerIds = [...workingState.permanentUnlockedPowerCardIds];
  let modeMasteryUpdate: SinglePlayerMatchRewardSummary['modeMasteryUpdate'] = null;

  if (modeDef && testingCfg.trackMasteryProgress) {
    const prevEntry = nextModeMastery[modeDef.id] ?? {
      wins: 0,
      challengeCount: 0,
      mastered: false,
      masteredAt: null,
    };
    const previousPct = calculateModeMasteryPct(modeDef, prevEntry);
    const modeChallengeDelta = input.powerUsageByCardId?.[modeDef.mastery.powerCardId] ?? 0;

    const updatedWins = prevEntry.wins + (input.won ? 1 : 0);
    const updatedPowerCount = prevEntry.challengeCount + modeChallengeDelta;
    const nowMastered =
      prevEntry.mastered ||
      (updatedWins >= modeDef.mastery.requiredWins &&
        updatedPowerCount >= modeDef.mastery.requiredPowerCount);
    const justMastered = !prevEntry.mastered && nowMastered;

    const updatedEntry: ModeMasteryProgress = {
      wins: updatedWins,
      challengeCount: updatedPowerCount,
      mastered: nowMastered,
      masteredAt: justMastered ? Date.now() : prevEntry.masteredAt,
    };
    nextModeMastery[modeDef.id] = updatedEntry;

    let newlyUnlockedModeTitle: string | null = null;
    let newlyUnlockedPowerCardTitle: string | null = null;

    if (justMastered) {
      if (
        modeDef.mastery.unlocksPowerCardId &&
        !nextPermanentPowerIds.includes(modeDef.mastery.unlocksPowerCardId)
      ) {
        nextPermanentPowerIds = [...nextPermanentPowerIds, modeDef.mastery.unlocksPowerCardId];
        newlyUnlockedPowerCardTitle =
          POWER_CARD_BY_ID[modeDef.mastery.unlocksPowerCardId]?.title ??
          modeDef.mastery.unlocksPowerCardId;
      }
      if (modeDef.mastery.unlocksModeId) {
        newlyUnlockedModeTitle =
          GAME_MODE_BY_ID[modeDef.mastery.unlocksModeId]?.title ?? modeDef.mastery.unlocksModeId;
      }
      if (
        modeDef.id === 'mode-ucl-aura' &&
        !workingState.unlockedTitles.includes('Champions League Aura Master')
      ) {
        workingState = {
          ...workingState,
          unlockedTitles: [...workingState.unlockedTitles, 'Champions League Aura Master'],
        };
      }
    }

    modeMasteryUpdate = {
      modeId: modeDef.id,
      modeTitle: modeDef.title,
      previousPct,
      newPct: calculateModeMasteryPct(modeDef, updatedEntry),
      wins: updatedWins,
      requiredWins: modeDef.mastery.requiredWins,
      powerCardId: modeDef.mastery.powerCardId,
      powerCount: updatedPowerCount,
      requiredPowerCount: modeDef.mastery.requiredPowerCount,
      justMastered,
      newlyUnlockedModeTitle,
      newlyUnlockedPowerCardTitle,
    };
  }

  const totalXpEarned = xpLines.reduce((s, l) => s + l.xp, 0);
  const modeTitle =
    modeDef?.title ?? GAME_MODES.find((m) => m.id === input.modeId)?.title ?? 'Balanced Mode';

  const historyEntry: SpMatchHistoryItem = {
    id: input.matchId,
    timestamp: Date.now(),
    league: input.league,
    modeId: input.modeId,
    modeTitle,
    formationCode: input.formationCode,
    finalScore: input.finalScore,
    basePoints: input.basePoints,
    xpEarned: totalXpEarned,
    won: input.won,
    legalSquad: input.legalSquad,
    finishLabel: input.finishLabel,
    specialCardName: input.specialCard?.name,
    specialCardWon: Boolean(input.won && input.specialCard),
    powerCount: input.activatedPowerCount,
  };

  workingState = {
    ...workingState,
    modeMastery: nextModeMastery,
    permanentUnlockedPowerCardIds: nextPermanentPowerIds,
    powerCardUsageTotals: nextPowerUsageTotals,
    history: [historyEntry, ...workingState.history].slice(0, 40),
  };

  saveSinglePlayerState(workingState);
  void recordCloudMatchResult(historyEntry);

  return {
    matchId: input.matchId,
    won: input.won,
    finalScore: input.finalScore,
    xpLines,
    totalXpEarned,
    xpBreakdownText: xpLines.map((l) => `+${l.xp} ${l.label}`).join(' · '),
    previousLevel,
    newLevel: workingState.level,
    didLevelUp: lvlRes.didLevelUp,
    didCompleteMastery: lvlRes.didCompleteMastery,
    unlockedLevelRewards: lvlRes.unlockedLevelRewards,
    specialCardEarned,
    specialCardMissed,
    completedLevelChallengesNow,
    completedWeeklyNow: weeklyRes.newlyCompleted,
    weeklyLegendsUnlocked,
    weeklyPowerUnlocked,
    weeklyPowerUnlockedTitle,
    completedCollectionsNow: colRes.newlyCompleted,
    unlockedAchievementsNow: allNewAchievements,
    modeMasteryUpdate,
    state: workingState,
  };
}

export interface DailyRewardStatus {
  claimedToday: boolean;
  canClaim: boolean;
  todayKey: string;
  activeDay: number;
  todaySpec: DailyRewardSpec;
  nextSpec: DailyRewardSpec;
  streakDay: number;
  totalClaimed: number;
}

export function getDailyRewardStatus(state: SinglePlayerState): DailyRewardStatus {
  const todayKey = getLocalDateKey();
  const yesterdayKey = getYesterdayLocalDateKey();
  const claimedToday = state.dailyReward.lastClaimedDateKey === todayKey;
  const isConsecutive = state.dailyReward.lastClaimedDateKey === yesterdayKey;

  if (claimedToday) {
    const claimedDay = Math.max(
      1,
      Math.min(DAILY_REWARD_SCHEDULE.length, state.dailyReward.streakDay || 1)
    );
    const nextIdx = claimedDay % DAILY_REWARD_SCHEDULE.length;
    return {
      claimedToday: true,
      canClaim: false,
      todayKey,
      activeDay: claimedDay,
      todaySpec: DAILY_REWARD_SCHEDULE[claimedDay - 1],
      nextSpec: DAILY_REWARD_SCHEDULE[nextIdx],
      streakDay: claimedDay,
      totalClaimed: state.dailyReward.totalClaimed,
    };
  }

  const nextDay = isConsecutive
    ? (state.dailyReward.streakDay % DAILY_REWARD_SCHEDULE.length) + 1
    : 1;
  const spec = DAILY_REWARD_SCHEDULE[nextDay - 1];
  return {
    claimedToday: false,
    canClaim: true,
    todayKey,
    activeDay: nextDay,
    todaySpec: spec,
    nextSpec: spec,
    streakDay: isConsecutive ? state.dailyReward.streakDay : 0,
    totalClaimed: state.dailyReward.totalClaimed,
  };
}

export function claimDailyReward(): {
  ok: boolean;
  error?: string;
  rewardSpec?: DailyRewardSpec;
  rewardCard?: PlayerCard | null;
  bonusXp?: number;
  didLevelUp?: boolean;
  state: SinglePlayerState;
} {
  const state = loadSinglePlayerState();
  const status = getDailyRewardStatus(state);
  if (!status.canClaim) {
    return { ok: false, error: 'Today’s Daily Reward has already been claimed.', state };
  }

  const spec = status.todaySpec;
  let nextCollection = state.collection;
  let rewardCard: PlayerCard | null = null;

  if (spec.cardTier) {
    const tierPool = getLeagueCatalog('World League', true).filter((c) => c.tier === spec.cardTier);
    const unowned = tierPool.filter((c) => !nextCollection[c.athleteId]);
    const pool = unowned.length > 0 ? unowned : tierPool;
    if (pool.length > 0) {
      const idx =
        Math.abs(
          status.todayKey.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7)
        ) % pool.length;
      rewardCard = pool[idx];
      nextCollection = addCardToCollection(nextCollection, rewardCard, 'DAILY_REWARD').nextCollection;
    }
  }

  let working: SinglePlayerState = {
    ...state,
    xp: state.xp + spec.xpReward,
    collection: nextCollection,
    dailyReward: {
      lastClaimedDateKey: status.todayKey,
      streakDay: status.activeDay,
      totalClaimed: state.dailyReward.totalClaimed + 1,
    },
  };

  const colRes = evaluateCollectionChallenges(working);
  working = colRes.nextState;
  if (colRes.bonusXp > 0) {
    working = { ...working, xp: working.xp + colRes.bonusXp };
  }

  const achRes = evaluateAchievements(working);
  working = achRes.nextState;
  if (achRes.bonusXp > 0) {
    working = { ...working, xp: working.xp + achRes.bonusXp };
  }

  const lvlRes = evaluateLevelUpChain(working);
  working = lvlRes.nextState;

  const levelBonusTotal = lvlRes.unlockedLevelRewards.reduce((s, r) => s + r.bonusXp, 0);
  const totalXpGained = spec.xpReward + colRes.bonusXp + achRes.bonusXp + levelBonusTotal;

  saveSinglePlayerState(working);

  const career = loadCareerProfile();
  saveCareerProfile({
    ...career,
    totalXp: career.totalXp + totalXpGained,
  });

  return {
    ok: true,
    rewardSpec: spec,
    rewardCard,
    bonusXp: totalXpGained,
    didLevelUp: lvlRes.didLevelUp || lvlRes.didCompleteMastery,
    state: working,
  };
}

export function toggleEquipPowerCard(kind: PowerCardKind): {
  state: SinglePlayerState;
  error?: string;
} {
  const state = loadSinglePlayerState();
  if (!state.unlockedPowerCards.includes(kind)) {
    return { state, error: 'Unlock this Power Card by advancing levels first.' };
  }
  const isEquipped = state.equippedPowerCards.includes(kind);
  let nextEquipped: PowerCardKind[];
  if (isEquipped) {
    nextEquipped = state.equippedPowerCards.filter((k) => k !== kind);
  } else {
    if (state.equippedPowerCards.length >= MAX_EQUIPPED_POWERS) {
      return {
        state,
        error: `Max ${MAX_EQUIPPED_POWERS} Power Cards equipped per match. Unequip one first.`,
      };
    }
    nextEquipped = [...state.equippedPowerCards, kind];
  }
  const next = { ...state, equippedPowerCards: nextEquipped };
  saveSinglePlayerState(next);
  return { state: next };
}

export function selectProfileAvatar(avatarId: string): SinglePlayerState {
  const state = loadSinglePlayerState();
  if (!state.unlockedAvatars.includes(avatarId)) return state;
  const next = { ...state, selectedAvatarId: avatarId };
  saveSinglePlayerState(next);
  return next;
}

export function selectProfileTitle(title: string): SinglePlayerState {
  const state = loadSinglePlayerState();
  if (!state.unlockedTitles.includes(title)) return state;
  const next = { ...state, selectedTitle: title };
  saveSinglePlayerState(next);
  return next;
}

export function cardMatchesExchangeReq(
  entry: CollectedCardEntry,
  req: ExchangeRecipe['requirements'][number]
): boolean {
  if (req.club && entry.card.club !== req.club) return false;
  if (req.nationality && entry.card.nationality !== req.nationality) return false;
  if (req.minPoints !== undefined && entry.card.points < req.minPoints) return false;
  if (req.league && entry.card.league !== req.league && entry.card.domesticLeague !== req.league) {
    return false;
  }
  return true;
}

export function canFulfillExchangeRecipe(
  recipe: ExchangeRecipe,
  state: SinglePlayerState
): { eligible: boolean; matchedKeysByReq: string[][]; alreadyCompleted: boolean } {
  const alreadyCompleted = !recipe.repeatable && state.completedExchanges.includes(recipe.id);
  const availableCounts = new Map<string, number>();
  const entries = Object.values(state.collection);

  for (const e of entries) {
    availableCounts.set(e.key, e.count);
  }

  const matchedKeysByReq: string[][] = [];
  let eligible = !alreadyCompleted;

  // Prefer spending duplicate copies first so unique collection stays intact when possible!
  const sortedEntries = [...entries].sort((a, b) => b.count - a.count || a.card.points - b.card.points);

  for (const req of recipe.requirements) {
    const picked: string[] = [];
    for (const entry of sortedEntries) {
      let rem = availableCounts.get(entry.key) ?? 0;
      if (rem <= 0 || !cardMatchesExchangeReq(entry, req)) continue;
      while (rem > 0 && picked.length < req.count) {
        picked.push(entry.key);
        rem -= 1;
      }
      availableCounts.set(entry.key, rem);
      if (picked.length >= req.count) break;
    }
    matchedKeysByReq.push(picked);
    if (picked.length < req.count) {
      eligible = false;
    }
  }

  return { eligible, matchedKeysByReq, alreadyCompleted };
}

export function executeCardExchange(recipeId: string): {
  ok: boolean;
  error?: string;
  rewardCard?: PlayerCard;
  editionLabel?: string;
  bonusXp?: number;
  didLevelUp?: boolean;
  state: SinglePlayerState;
} {
  let state = loadSinglePlayerState();
  const recipe = EXCHANGE_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { ok: false, error: 'Exchange recipe not found.', state };

  const check = canFulfillExchangeRecipe(recipe, state);
  if (check.alreadyCompleted) {
    return { ok: false, error: 'This one-time Special Exchange has already been completed.', state };
  }
  if (!check.eligible) {
    return { ok: false, error: 'Not enough matching cards in your collection yet.', state };
  }

  const se = SPECIAL_EDITION_BY_ID[recipe.rewardSpecialId];
  if (!se) return { ok: false, error: 'Special Edition card missing.', state };

  // Consume required cards (decrement copy counts cleanly)
  const nextCollection: Record<string, CollectedCardEntry> = { ...state.collection };
  for (const keys of check.matchedKeysByReq) {
    for (const key of keys) {
      const cur = nextCollection[key];
      if (!cur) continue;
      if (cur.count > 1) {
        nextCollection[key] = { ...cur, count: cur.count - 1 };
      } else {
        delete nextCollection[key];
      }
    }
  }

  const added = addCardToCollection(nextCollection, se.card, 'EXCHANGE', {
    specialEditionId: se.id,
    category: se.category,
    editionLabel: se.editionLabel,
  });

  let working: SinglePlayerState = {
    ...state,
    xp: state.xp + recipe.bonusXp,
    collection: added.nextCollection,
    completedExchanges: state.completedExchanges.includes(recipe.id)
      ? state.completedExchanges
      : [...state.completedExchanges, recipe.id],
    stats: {
      ...state.stats,
      exchangesCompleted: state.stats.exchangesCompleted + 1,
    },
  };

  const colRes = evaluateCollectionChallenges(working);
  working = colRes.nextState;
  if (colRes.bonusXp > 0) {
    working = { ...working, xp: working.xp + colRes.bonusXp };
  }

  const achRes = evaluateAchievements(working);
  working = achRes.nextState;
  if (achRes.bonusXp > 0) {
    working = { ...working, xp: working.xp + achRes.bonusXp };
  }

  const lvlRes = evaluateLevelUpChain(working);
  working = lvlRes.nextState;

  saveSinglePlayerState(working);

  // Sync bonus XP to Career Profile so header XP reflects exchange bonus
  const career = loadCareerProfile();
  saveCareerProfile({
    ...career,
    totalXp: career.totalXp + recipe.bonusXp + colRes.bonusXp + achRes.bonusXp,
  });

  return {
    ok: true,
    rewardCard: se.card,
    editionLabel: se.editionLabel,
    bonusXp: recipe.bonusXp,
    didLevelUp: lvlRes.didLevelUp || lvlRes.didCompleteMastery,
    state: working,
  };
}

export function getFavoriteLeagueAndBestMode(state: SinglePlayerState): {
  favoriteLeague: string;
  bestMode: string;
  winRatePct: number;
} {
  const leagueEntries = Object.entries(state.stats.byLeague);
  leagueEntries.sort((a, b) => b[1].matches - a[1].matches || b[1].wins - a[1].wins);
  const favoriteLeague = leagueEntries[0]?.[0] ?? 'None yet';

  const modeEntries = Object.entries(state.stats.byMode);
  modeEntries.sort((a, b) => b[1].wins - a[1].wins || b[1].bestScore - a[1].bestScore);
  const bestModeId = modeEntries[0]?.[0];
  const bestMode = bestModeId
    ? GAME_MODE_BY_ID[bestModeId as GameModeId]?.title ??
      GAME_MODES.find((m) => m.id === bestModeId)?.title ??
      bestModeId
    : 'None yet';

  const winRatePct =
    state.stats.matchesPlayed > 0
      ? Math.round((state.stats.wins / state.stats.matchesPlayed) * 100)
      : 0;

  return { favoriteLeague, bestMode, winRatePct };
}

export function getAllLeaguesList(): LeagueName[] {
  return GAME_MODE_LEAGUES.map((l) => l.name);
}

export function getSinglePlayerRankSummary(state: SinglePlayerState) {
  return getManagerRank(state.xp);
}

/**
 * Mastery Progress Calculation Formula (§19):
 * avg(min(100, (wins / requiredWins) * 100), min(100, (powerUsage / requiredPowerCount) * 100))
 */
export function calculateModeMasteryPct(
  mode: GameModeDefinition,
  progress: ModeMasteryProgress | undefined
): number {
  if (!progress) return 0;
  if (progress.mastered) return 100;
  const winPct = Math.min(100, (progress.wins / Math.max(1, mode.mastery.requiredWins)) * 100);
  if (mode.mastery.requiredPowerCount <= 0) {
    return Math.round(winPct);
  }
  const powerPct = Math.min(
    100,
    (progress.challengeCount / Math.max(1, mode.mastery.requiredPowerCount)) * 100
  );
  return Math.round((winPct + powerPct) / 2);
}

export type ModeAccessStatus = 'UNLOCKED' | 'TESTING_ACCESS' | 'LOCKED';
export type ModeMasteryStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'MASTERED';

export interface ModeAccessAndMasteryInfo {
  mode: GameModeDefinition;
  accessStatus: ModeAccessStatus;
  sequentialUnlocked: boolean;
  canLaunch: boolean;
  masteryStatus: ModeMasteryStatus;
  masteryPct: number;
  wins: number;
  requiredWins: number;
  powerCount: number;
  requiredPowerCount: number;
  remainingText: string;
}

export function getModeAccessInfo(
  modeId: GameModeId,
  state: SinglePlayerState
): ModeAccessAndMasteryInfo {
  const mode = GAME_MODE_BY_ID[modeId] ?? GAME_MODES_REGISTRY[0];
  const cfg = getActiveTestingConfig();
  const prevMode = GAME_MODES_REGISTRY.find((m) => m.level === mode.level - 1);
  const sequentialUnlocked =
    mode.level === 1 || (prevMode ? Boolean(state.modeMastery?.[prevMode.id]?.mastered) : false);

  const testingBypass =
    cfg.testingMode && (cfg.unlockAllGameModes || cfg.bypassMasteryAccessRequirements);

  const accessStatus: ModeAccessStatus = sequentialUnlocked
    ? 'UNLOCKED'
    : testingBypass
    ? 'TESTING_ACCESS'
    : 'LOCKED';

  const progress = state.modeMastery?.[mode.id] ?? {
    wins: 0,
    challengeCount: 0,
    mastered: false,
    masteredAt: null,
  };

  const masteryStatus: ModeMasteryStatus = progress.mastered
    ? 'MASTERED'
    : progress.wins > 0 || progress.challengeCount > 0
    ? 'IN_PROGRESS'
    : 'NOT_STARTED';

  const masteryPct = calculateModeMasteryPct(mode, progress);
  const winsRem = Math.max(0, mode.mastery.requiredWins - progress.wins);
  const pwrRem = Math.max(0, mode.mastery.requiredPowerCount - progress.challengeCount);
  const pwrName = POWER_CARD_BY_ID[mode.mastery.powerCardId]?.title ?? mode.mastery.powerCardId;

  const remainingParts: string[] = [];
  if (winsRem > 0) remainingParts.push(`${winsRem} win${winsRem > 1 ? 's' : ''}`);
  if (pwrRem > 0) remainingParts.push(`${pwrRem}× ${pwrName}`);

  const remainingText = progress.mastered
    ? 'Mastered'
    : remainingParts.length > 0
    ? `Need ${remainingParts.join(' & ')}`
    : 'Ready to Master';

  return {
    mode,
    accessStatus,
    sequentialUnlocked,
    canLaunch: accessStatus !== 'LOCKED',
    masteryStatus,
    masteryPct,
    wins: progress.wins,
    requiredWins: mode.mastery.requiredWins,
    powerCount: progress.challengeCount,
    requiredPowerCount: mode.mastery.requiredPowerCount,
    remainingText,
  };
}

export function getOverallMasterySummary(state: SinglePlayerState) {
  const modes = GAME_MODES_REGISTRY.map((m) => getModeAccessInfo(m.id, state));
  const masteredCount = modes.filter((m) => m.masteryStatus === 'MASTERED').length;
  const totalWinsAcrossModes = modes.reduce(
    (s, m) => s + Math.min(m.wins, m.requiredWins),
    0
  );
  const totalRequiredWins = TOTAL_MASTERY_WINS_REQUIRED;
  return {
    modes,
    masteredCount,
    totalModes: GAME_MODES_REGISTRY.length,
    totalWinsAcrossModes,
    totalRequiredWins,
    permanentPowerCount: state.permanentUnlockedPowerCardIds?.length ?? 1,
    totalPowerCount: POWER_CARDS_REGISTRY.length,
  };
}

export interface MultiplayerCloudSyncInput {
  matchId: string;
  league: LeagueName | string;
  modeId: string;
  modeTitle: string;
  formationCode: string;
  finishLabel: string;
  finalScore: number;
  basePoints: number;
  xpEarned: number;
  won: boolean;
  legalSquad: boolean;
  powerCount: number;
  specialCard?: PlayerCard | null;
}

export interface MultiplayerCloudSyncResult {
  specialCardEarned: {
    card: PlayerCard;
    isNew: boolean;
    newCopyCount: number;
  } | null;
}

/**
 * Synchronizes completed Multiplayer matches with the shared SquadBreak database:
 * - Awards won Soccer Special Player cards into the shared Player Collection (local + Supabase `player_collection_cards`)
 * - Pushes updated Career Profile (`career_json`), settings, and collection state to Supabase `single_player_profiles`
 * - Logs the Multiplayer match row into Supabase `match_results` alongside Single Player matches
 */
export function recordMultiplayerMatchAndSyncCloud(
  input: MultiplayerCloudSyncInput
): MultiplayerCloudSyncResult {
  const current = loadSinglePlayerState();
  let specialCardEarned: MultiplayerCloudSyncResult['specialCardEarned'] = null;
  let nextState = current;

  if (input.won && input.specialCard) {
    const added = addCardToCollection(current.collection, input.specialCard, 'MATCH_WIN');
    specialCardEarned = {
      card: input.specialCard,
      isNew: added.isNew,
      newCopyCount: added.newCount,
    };
    nextState = {
      ...current,
      collection: added.nextCollection,
      stats: {
        ...current.stats,
        duplicatesCollected: current.stats.duplicatesCollected + (added.isNew ? 0 : 1),
      },
    };
    // saveSinglePlayerState also triggers debounced pushCloudSinglePlayerProfile
    saveSinglePlayerState(nextState);
  }

  // Push updated career_json, collection, and match result to Supabase immediately when signed in
  if (isSupabaseConfigured) {
    void pushCloudSinglePlayerProfile(nextState);
    const cloudMatchRow: SpMatchHistoryItem = {
      id: input.matchId,
      timestamp: Date.now(),
      league: (input.league as LeagueName) || 'Premier League',
      modeId: input.modeId.startsWith('mp:') ? input.modeId : `mp:${input.modeId}`,
      modeTitle: `MP · ${input.modeTitle}`,
      formationCode: input.formationCode || '4-3-3',
      finalScore: input.finalScore,
      basePoints: input.basePoints,
      xpEarned: input.xpEarned,
      won: input.won,
      legalSquad: input.legalSquad,
      finishLabel: input.finishLabel,
      specialCardName: input.specialCard?.name,
      specialCardWon: Boolean(input.won && input.specialCard),
      powerCount: input.powerCount,
    };
    void recordCloudMatchResult(cloudMatchRow);
  }

  return { specialCardEarned };
}

