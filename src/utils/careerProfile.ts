export interface CareerMatchRecord {
  id: string;
  timestamp: number;
  modeType: 'PRACTICE' | 'SOLO' | 'MULTIPLAYER';
  league: string;
  finishLabel: string;
  finalScore: number;
  xpEarned: number;
  won: boolean;
  rankPosition: number;
  totalPlayers: number;
  powerCardsCount: number;
}

export interface CareerProfile {
  managerName: string;
  totalXp: number;
  matchesPlayed: number;
  wins: number;
  bestScore: number;
  practiceCompleted: number;
  multiplayerWins: number;
  powerCardsActivated: number;
  history: CareerMatchRecord[];
}

export interface ManagerRankInfo {
  title: string;
  level: number;
  minXp: number;
  nextXp: number | null;
  progressPct: number;
  badgeColor: string;
}

const CAREER_STORAGE_KEY = 'squadbreak_career_v1';
const CAREER_EVENT = 'squadbreak_career_updated';

const MANAGER_RANKS: Array<{
  title: string;
  minXp: number;
  badgeColor: string;
}> = [
  { title: 'Rookie', minXp: 0, badgeColor: 'text-slate-200 border-slate-400/40 bg-slate-800/70' },
  { title: 'Bronze', minXp: 250, badgeColor: 'text-orange-200 border-orange-400/45 bg-orange-950/60' },
  { title: 'Silver', minXp: 700, badgeColor: 'text-slate-100 border-slate-300/55 bg-slate-700/60' },
  { title: 'Gold', minXp: 1400, badgeColor: 'text-amber-200 border-amber-400/60 bg-amber-950/60' },
  { title: 'Elite', minXp: 2400, badgeColor: 'text-purple-200 border-purple-400/60 bg-purple-950/60' },
  { title: 'Master', minXp: 3700, badgeColor: 'text-sky-200 border-sky-400/60 bg-sky-950/60' },
  { title: 'Legend', minXp: 5200, badgeColor: 'text-rose-200 border-rose-400/65 bg-rose-950/70' },
  { title: 'SquadBreak Icon', minXp: 7000, badgeColor: 'text-yellow-100 border-yellow-400/80 bg-yellow-950/70' },
];

export const DEFAULT_CAREER_PROFILE: CareerProfile = {
  managerName: 'Manager',
  totalXp: 0,
  matchesPlayed: 0,
  wins: 0,
  bestScore: 0,
  practiceCompleted: 0,
  multiplayerWins: 0,
  powerCardsActivated: 0,
  history: [],
};

export function loadCareerProfile(): CareerProfile {
  if (typeof window === 'undefined') return DEFAULT_CAREER_PROFILE;
  try {
    const raw = window.localStorage.getItem(CAREER_STORAGE_KEY);
    if (!raw) return DEFAULT_CAREER_PROFILE;
    const parsed = JSON.parse(raw) as Partial<CareerProfile>;
    return {
      managerName:
        typeof parsed.managerName === 'string' && parsed.managerName.trim()
          ? parsed.managerName.trim().slice(0, 24)
          : 'Manager',
      totalXp: typeof parsed.totalXp === 'number' && Number.isFinite(parsed.totalXp) ? Math.max(0, Math.round(parsed.totalXp)) : 0,
      matchesPlayed: typeof parsed.matchesPlayed === 'number' ? Math.max(0, parsed.matchesPlayed) : 0,
      wins: typeof parsed.wins === 'number' ? Math.max(0, parsed.wins) : 0,
      bestScore: typeof parsed.bestScore === 'number' ? Math.max(0, parsed.bestScore) : 0,
      practiceCompleted: typeof parsed.practiceCompleted === 'number' ? Math.max(0, parsed.practiceCompleted) : 0,
      multiplayerWins: typeof parsed.multiplayerWins === 'number' ? Math.max(0, parsed.multiplayerWins) : 0,
      powerCardsActivated: typeof parsed.powerCardsActivated === 'number' ? Math.max(0, parsed.powerCardsActivated) : 0,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 20) : [],
    };
  } catch {
    return DEFAULT_CAREER_PROFILE;
  }
}

export function saveCareerProfile(profile: CareerProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(profile));
    window.dispatchEvent(new CustomEvent(CAREER_EVENT, { detail: profile }));
  } catch {
    // Ignore storage write errors
  }
}

export function updateCareerManagerName(name: string): CareerProfile {
  const current = loadCareerProfile();
  const cleaned = name.trim().slice(0, 24) || 'Manager';
  const next = { ...current, managerName: cleaned };
  saveCareerProfile(next);
  return next;
}

export function resetCareerProfile(): CareerProfile {
  const current = loadCareerProfile();
  const next: CareerProfile = {
    ...DEFAULT_CAREER_PROFILE,
    managerName: current.managerName,
  };
  saveCareerProfile(next);
  return next;
}

export function subscribeCareerProfile(cb: (profile: CareerProfile) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => cb(loadCareerProfile());
  window.addEventListener(CAREER_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(CAREER_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

export function getManagerRank(totalXp: number): ManagerRankInfo {
  let idx = 0;
  for (let i = 0; i < MANAGER_RANKS.length; i++) {
    if (totalXp >= MANAGER_RANKS[i].minXp) {
      idx = i;
    }
  }
  const current = MANAGER_RANKS[idx];
  const next = MANAGER_RANKS[idx + 1] ?? null;
  const progressPct = next
    ? Math.min(
        100,
        Math.max(0, Math.round(((totalXp - current.minXp) / (next.minXp - current.minXp)) * 100))
      )
    : 100;

  return {
    title: current.title,
    level: idx + 1,
    minXp: current.minXp,
    nextXp: next ? next.minXp : null,
    progressPct,
    badgeColor: current.badgeColor,
  };
}

export function computeCareerXpAward(input: {
  modeType: 'PRACTICE' | 'SOLO' | 'MULTIPLAYER';
  finalScore: number;
  won: boolean;
  xpEligible: boolean;
  powerCardsCount: number;
}): {
  xpEarned: number;
  breakdown: string;
} {
  const baseScoreXp = input.xpEligible ? Math.max(15, input.finalScore) : Math.max(10, Math.round(input.finalScore * 0.35));
  const winBonus = input.won ? (input.modeType === 'MULTIPLAYER' ? 60 : input.modeType === 'SOLO' ? 40 : 25) : 0;
  const practiceBonus = input.modeType === 'PRACTICE' ? 35 : 0;
  const mpBonus = input.modeType === 'MULTIPLAYER' ? 25 : 0;
  const powerBonus = input.powerCardsCount * 10;

  const xpEarned = Math.max(15, baseScoreXp + winBonus + practiceBonus + mpBonus + powerBonus);
  const parts = [`${baseScoreXp} Match`];
  if (winBonus > 0) parts.push(`+${winBonus} Win`);
  if (practiceBonus > 0) parts.push(`+${practiceBonus} Practice`);
  if (mpBonus > 0) parts.push(`+${mpBonus} Online`);
  if (powerBonus > 0) parts.push(`+${powerBonus} Powers`);

  return {
    xpEarned,
    breakdown: parts.join(' · '),
  };
}

export function recordCareerMatch(input: {
  matchId: string;
  modeType: 'PRACTICE' | 'SOLO' | 'MULTIPLAYER';
  league: string;
  finishLabel: string;
  finalScore: number;
  won: boolean;
  xpEligible: boolean;
  rankPosition: number;
  totalPlayers: number;
  powerCardsCount: number;
  overrideXp?: { xpEarned: number; breakdown: string };
}): {
  profile: CareerProfile;
  xpEarned: number;
  breakdown: string;
  alreadyRecorded: boolean;
} {
  const current = loadCareerProfile();
  const existing = current.history.find((h) => h.id === input.matchId);
  if (existing) {
    return {
      profile: current,
      xpEarned: existing.xpEarned,
      breakdown: 'Already recorded',
      alreadyRecorded: true,
    };
  }

  const { xpEarned, breakdown } = input.overrideXp
    ? input.overrideXp
    : computeCareerXpAward({
        modeType: input.modeType,
        finalScore: input.finalScore,
        won: input.won,
        xpEligible: input.xpEligible,
        powerCardsCount: input.powerCardsCount,
      });

  const record: CareerMatchRecord = {
    id: input.matchId,
    timestamp: Date.now(),
    modeType: input.modeType,
    league: input.league,
    finishLabel: input.finishLabel,
    finalScore: input.finalScore,
    xpEarned,
    won: input.won,
    rankPosition: input.rankPosition,
    totalPlayers: input.totalPlayers,
    powerCardsCount: input.powerCardsCount,
  };

  const next: CareerProfile = {
    managerName: current.managerName,
    totalXp: current.totalXp + xpEarned,
    matchesPlayed: current.matchesPlayed + 1,
    wins: current.wins + (input.won ? 1 : 0),
    bestScore: Math.max(current.bestScore, input.finalScore),
    practiceCompleted: current.practiceCompleted + (input.modeType === 'PRACTICE' ? 1 : 0),
    multiplayerWins: current.multiplayerWins + (input.modeType === 'MULTIPLAYER' && input.won ? 1 : 0),
    powerCardsActivated: current.powerCardsActivated + input.powerCardsCount,
    history: [record, ...current.history].slice(0, 20),
  };

  saveCareerProfile(next);
  return { profile: next, xpEarned, breakdown, alreadyRecorded: false };
}
