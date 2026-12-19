import type { PlayerCard, Position } from '../data/gddData';
import { getCardRarityKey, type CardRarityKey } from '../data/playerMetadata';
import type { AuctionMarketListing } from '../types/multiplayer';

export interface IndexedAuctionEntry {
  source: 'MARKET' | 'DISCARD';
  player: PlayerCard;
  price: number;
  rarity: CardRarityKey;
  searchBlob: string;
  position: Position;
  club: string;
  nationality: string;
  rating: number;
  name: string;
}

const stableLists = new Map<string, AuctionMarketListing[]>();
const indexedByKey = new Map<string, IndexedAuctionEntry[]>();
const CACHE_LIMIT = 6;

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function listingKey(listings: AuctionMarketListing[]): string {
  let hash = 2166136261;
  for (const item of listings) {
    const token = `${item.player.athleteId}:${item.price}`;
    for (let i = 0; i < token.length; i++) {
      hash ^= token.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    hash ^= 124;
  }
  return `${listings.length}:${hash >>> 0}`;
}

function remember<T>(map: Map<string, T>, key: string, value: T): T {
  const existing = map.get(key);
  if (existing) return existing;
  map.set(key, value);
  if (map.size > CACHE_LIMIT) {
    const oldest = map.keys().next().value;
    if (oldest) map.delete(oldest);
  }
  return value;
}

/** Reuse the previous array when the pool's ids and prices did not change. */
export function stabilizeMarketListings(listings: AuctionMarketListing[]): AuctionMarketListing[] {
  return remember(stableLists, listingKey(listings), listings);
}

function buildEntry(
  source: 'MARKET' | 'DISCARD',
  player: PlayerCard,
  price: number
): IndexedAuctionEntry {
  const rarity = getCardRarityKey(player);
  const posLabel = player.position === 'ATK' ? 'att atk' : player.position.toLowerCase();
  return {
    source,
    player,
    price,
    rarity,
    position: player.position,
    club: player.club,
    nationality: player.nationality,
    rating: player.fifaRating,
    name: player.name,
    searchBlob: normalizeSearchText(
      `${player.name} ${player.club} ${player.nationality} ${posLabel} ${rarity.toLowerCase()}`
    ),
  };
}

export function indexAuctionListings(
  source: 'MARKET' | 'DISCARD',
  listings: Array<{ player: PlayerCard; price: number }>
): IndexedAuctionEntry[] {
  const key = `${source}:${listingKey(listings as AuctionMarketListing[])}`;
  const hit = indexedByKey.get(key);
  if (hit) return hit;
  const entries = listings.map((item) => buildEntry(source, item.player, item.price));
  return remember(indexedByKey, key, entries);
}
