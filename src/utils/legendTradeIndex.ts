import type { LeagueName, PlayerCard, Position } from '../data/gddData';
import {
  getAllEligibleLegendsForPool,
  type MatchUnavailablePool,
} from '../engine/powerCardEngine';
import { isLegendCard } from '../data/playerMetadata';
import { normalizeSearchText } from './auctionMarketIndex';

export interface IndexedLegendEntry {
  leg: PlayerCard;
  searchBlob: string;
  position: Position;
  club: string;
  nationality: string;
  rating: number;
  name: string;
}

const EMPTY_CATALOG: IndexedLegendEntry[] = [];
const searchBlobByLegendId = new Map<string, string>();
const catalogByPoolKey = new Map<string, IndexedLegendEntry[]>();
const CACHE_LIMIT = 8;

function sortedJoin(values: Iterable<string>): string {
  return Array.from(values).sort().join('\u0001');
}

function legendIdentity(leg: PlayerCard): string {
  return leg.variantId || leg.athleteId;
}

/** Search text is stable for a trade card, so it is built once per identity. */
function searchBlobFor(leg: PlayerCard): string {
  const id = legendIdentity(leg);
  const cached = searchBlobByLegendId.get(id);
  if (cached) return cached;
  const posLabel = leg.position === 'ATK' ? 'att atk' : leg.position.toLowerCase();
  const kindLabel = isLegendCard(leg) ? 'legend' : `teammate hot ${leg.tier.toLowerCase()}`;
  const blob = normalizeSearchText(
    `${leg.name} ${leg.club} ${leg.nationality} ${posLabel} ${kindLabel}`
  );
  searchBlobByLegendId.set(id, blob);
  return blob;
}

function remember(key: string, entries: IndexedLegendEntry[]): IndexedLegendEntry[] {
  const existing = catalogByPoolKey.get(key);
  if (existing) {
    catalogByPoolKey.delete(key);
    catalogByPoolKey.set(key, existing);
    return existing;
  }
  catalogByPoolKey.set(key, entries);
  if (catalogByPoolKey.size > CACHE_LIMIT) {
    const oldest = catalogByPoolKey.keys().next().value;
    if (oldest) catalogByPoolKey.delete(oldest);
  }
  return entries;
}

/**
 * Eligible trade catalog (Legends + revealed Hot Player teammates) for a league, restriction, and exclusion pool.
 * The same pool returns the previously indexed array, including search blobs.
 */
export function getIndexedEligibleLegendCatalog(args: {
  league: LeagueName;
  restrictToSelectedLeague: boolean;
  pitchCards: PlayerCard[];
  unavailablePool?: MatchUnavailablePool | null;
  specialCard?: PlayerCard | null;
}): IndexedLegendEntry[] {
  const ownedIds = args.pitchCards.map((card) => card.athleteId);
  const ownedNames = args.pitchCards.map((card) => card.name.trim().toLowerCase());
  const unavailable = args.unavailablePool;
  const key = [
    args.restrictToSelectedLeague ? `L:${args.league}` : `W:${args.league}`,
    args.specialCard ? `S:${args.specialCard.athleteId}` : 'S:',
    sortedJoin(ownedIds),
    sortedJoin(ownedNames),
    unavailable ? sortedJoin(unavailable.athleteIds) : '',
    unavailable ? sortedJoin(unavailable.normalizedNames) : '',
  ].join('|');

  const hit = catalogByPoolKey.get(key);
  if (hit) return remember(key, hit);

  const pool = getAllEligibleLegendsForPool(args.league, args.pitchCards, [], {
    restrictToSelectedLeague: args.restrictToSelectedLeague,
    unavailablePool: unavailable,
    specialCard: args.specialCard,
  });
  const entries = pool.map((leg) => ({
    leg,
    searchBlob: searchBlobFor(leg),
    position: leg.position,
    club: leg.club,
    nationality: leg.nationality,
    rating: leg.fifaRating,
    name: leg.name,
  }));
  return remember(key, entries);
}

export function emptyLegendCatalog(): IndexedLegendEntry[] {
  return EMPTY_CATALOG;
}
