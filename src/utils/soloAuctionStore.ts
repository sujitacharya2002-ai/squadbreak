const STORAGE_KEY = 'squadbreak.soloAuction.v1';
const SCHEMA = 1;
const MAX_AGE_MS = 12 * 60 * 60 * 1000;

export interface SoloAuctionResume<T = Record<string, unknown>> {
  schema: 1;
  savedAt: number;
  league: string;
  playerCount: number;
  formationId: string;
  matchState: T;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function discard(): null {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore private-mode storage failures.
  }
  return null;
}

function thawTimers<T>(resume: SoloAuctionResume<T>): SoloAuctionResume<T> {
  const state = resume.matchState as unknown;
  if (!isRecord(state)) return resume;
  const lot = state.activeLot;
  if (!isRecord(lot) || lot.phase !== 'BIDDING' || typeof lot.bidTurnExpiresAt !== 'number') {
    return resume;
  }
  const drift = Math.max(0, Date.now() - resume.savedAt);
  state.activeLot = { ...lot, bidTurnExpiresAt: lot.bidTurnExpiresAt + drift };
  return resume;
}

export function loadSoloAuctionResume<T = Record<string, unknown>>(): SoloAuctionResume<T> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SoloAuctionResume<T>;
    if (!parsed || parsed.schema !== SCHEMA) return discard();
    if (typeof parsed.savedAt !== 'number' || Date.now() - parsed.savedAt > MAX_AGE_MS) return discard();
    if (typeof parsed.league !== 'string' || !parsed.league) return discard();
    if (typeof parsed.formationId !== 'string' || !parsed.formationId) return discard();
    if (!Number.isInteger(parsed.playerCount) || parsed.playerCount < 2 || parsed.playerCount > 5) {
      return discard();
    }
    const state = parsed.matchState as unknown;
    if (!isRecord(state)) return discard();
    if (state.status !== 'PLAYING' && state.status !== 'ENDED') return discard();
    if (typeof state.turnNumber !== 'number' || !Number.isFinite(state.turnNumber)) return discard();
    if (!Array.isArray(state.seats) || state.seats.length !== parsed.playerCount) return discard();
    if (!isRecord(state.seatMatches) || !isRecord(state.auctionDecks)) return discard();
    const decks = state.auctionDecks;
    if (
      !Array.isArray(decks.GK) ||
      !Array.isArray(decks.DEF) ||
      !Array.isArray(decks.MID) ||
      !Array.isArray(decks.ATK)
    ) {
      return discard();
    }
    for (const seat of state.seats) {
      if (!isRecord(seat) || typeof seat.seatIndex !== 'number') return discard();
      const match = state.seatMatches[String(seat.seatIndex)] ?? state.seatMatches[seat.seatIndex as number];
      if (!isRecord(match) || !isRecord(match.pitchSlots) || typeof match.formationId !== 'string') {
        return discard();
      }
    }
    return thawTimers(parsed);
  } catch {
    return discard();
  }
}

export function saveSoloAuctionResume<T>(resume: {
  league: string;
  playerCount: number;
  formationId: string;
  matchState: T;
}): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: SoloAuctionResume<T> = {
      schema: SCHEMA,
      savedAt: Date.now(),
      league: resume.league,
      playerCount: resume.playerCount,
      formationId: resume.formationId,
      matchState: resume.matchState,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Quota or private mode: the live match still runs.
  }
}

export function clearSoloAuctionResume(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore.
  }
}
