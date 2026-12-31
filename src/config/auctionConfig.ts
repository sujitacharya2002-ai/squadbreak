import type { PlayerCard } from '../data/gddData.ts';
import { getCardRarityKey, isLegendCard, type CardRarityKey } from '../data/playerMetadata.ts';
import { AUCTION_RULES } from './rulesConfig.ts';

export type AuctionRarityPriceMap = Record<CardRarityKey, number>;

export interface AuctionModeConfig {
  startingCoins: number;
  rarityPrices: AuctionRarityPriceMap;
  minHotTeammates: number;
  missingTeammatesPenalty: number;
  enforceNoDuplicates: boolean;
  nominationsPerParticipant: number;
}

export const AUCTION_BID_INCREMENT = AUCTION_RULES.minBidIncrement;
export const AUCTION_BID_TURN_SECONDS = AUCTION_RULES.bidTurnSeconds;
export const AUCTION_MISSING_TEAMMATES_PENALTY = AUCTION_RULES.missingTeammatesPenalty;
export const AUCTION_DEFAULT_NOMINATIONS_PER_PLAYER = AUCTION_RULES.nominationsPerParticipant;
export const AUCTION_MIN_NOMINATIONS_PER_PLAYER = 1;
export const AUCTION_MAX_NOMINATIONS_PER_PLAYER = 20;
export const AUCTION_TRANSFER_ROULETTE_COST = 200;
export const AUCTION_TRANSFER_ROULETTE_OPTIONS = 3;
export const AUCTION_HIJACK_SURCHARGE = 200;
export const AUCTION_HIJACK_ANNOUNCE_MS = 1800;
export const AUCTION_HIJACK_REVEAL_MS = 3200;

export const AUCTION_BIDDABLE_RARITIES: readonly CardRarityKey[] = [
  'BRONZE',
  'SILVER',
  'GOLD',
  'ELITE',
] as const;

export const AUCTION_DEFAULT_RARITY_PRICES: AuctionRarityPriceMap = {
  ...AUCTION_RULES.rarityPrices,
};

export const AUCTION_DIRECT_PURCHASE_PRICES: Record<CardRarityKey, number | null> = {
  ...AUCTION_RULES.directPurchasePrices,
};

export const AUCTION_DEFAULT_CONFIG: AuctionModeConfig = {
  startingCoins: AUCTION_RULES.startingCoins,
  rarityPrices: { ...AUCTION_DEFAULT_RARITY_PRICES },
  minHotTeammates: AUCTION_RULES.minHotTeammates,
  missingTeammatesPenalty: AUCTION_RULES.missingTeammatesPenalty,
  enforceNoDuplicates: true,
  nominationsPerParticipant: AUCTION_RULES.nominationsPerParticipant,
};

export const AUCTION_STARTING_BUDGET_PRESETS = [750, 1000, 1250, 1500, 2000] as const;

export function normalizeAuctionBudget(raw?: number | null): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return AUCTION_DEFAULT_CONFIG.startingCoins;
  }
  const rounded = Math.round(raw);
  return Math.max(250, Math.min(10000, rounded));
}

export function normalizeAuctionNominations(raw?: number | null): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return AUCTION_DEFAULT_NOMINATIONS_PER_PLAYER;
  }
  const rounded = Math.round(raw);
  return Math.max(
    AUCTION_MIN_NOMINATIONS_PER_PLAYER,
    Math.min(AUCTION_MAX_NOMINATIONS_PER_PLAYER, rounded)
  );
}

export function normalizeAuctionRarityPrices(
  overrides?: Partial<AuctionRarityPriceMap> | null
): AuctionRarityPriceMap {
  const result: AuctionRarityPriceMap = { ...AUCTION_DEFAULT_RARITY_PRICES };
  if (!overrides) return result;
  for (const key of AUCTION_BIDDABLE_RARITIES) {
    const val = overrides[key];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 5 && val <= 5000) {
      result[key] = Math.round(val);
    }
  }
  result.LEGEND = 0;
  return result;
}

export function mergeAuctionConfig(params?: {
  startingCoins?: number | null;
  rarityPrices?: Partial<AuctionRarityPriceMap> | null;
  nominationsPerParticipant?: number | null;
}): AuctionModeConfig {
  return {
    ...AUCTION_DEFAULT_CONFIG,
    startingCoins: normalizeAuctionBudget(params?.startingCoins),
    rarityPrices: normalizeAuctionRarityPrices(params?.rarityPrices),
    nominationsPerParticipant: normalizeAuctionNominations(params?.nominationsPerParticipant),
  };
}

export function getPlayerMarketPrice(
  card: PlayerCard,
  config: AuctionModeConfig = AUCTION_DEFAULT_CONFIG
): number {
  const rarity = getCardRarityKey(card);
  return config.rarityPrices[rarity] ?? AUCTION_DEFAULT_RARITY_PRICES[rarity];
}

export function getPlayerMinDiscardPrice(
  card: PlayerCard,
  config: AuctionModeConfig = AUCTION_DEFAULT_CONFIG
): number {
  return getPlayerMarketPrice(card, config);
}

export function getPlayerDirectPurchasePrice(card: PlayerCard): number | null {
  const rarity = getCardRarityKey(card);
  return AUCTION_DIRECT_PURCHASE_PRICES[rarity] ?? null;
}

/** Fixed Hijack price = base market price + 200 coins (Bronze 225, Silver 250, Gold 300, Elite 400). Legends return null. */
export function getPlayerHijackPrice(
  card: PlayerCard,
  config: AuctionModeConfig = AUCTION_DEFAULT_CONFIG
): number | null {
  if (isLegendCard(card)) return null;
  const rarity = getCardRarityKey(card);
  if (rarity === 'LEGEND') return null;
  const basePrice = config.rarityPrices[rarity] ?? AUCTION_DEFAULT_RARITY_PRICES[rarity];
  if (!Number.isFinite(basePrice) || basePrice <= 0) return null;
  return basePrice + AUCTION_HIJACK_SURCHARGE;
}

export function getRarityDisplayLabel(rarity: CardRarityKey): string {
  switch (rarity) {
    case 'BRONZE':
      return 'Bronze';
    case 'SILVER':
      return 'Silver';
    case 'GOLD':
      return 'Gold';
    case 'ELITE':
      return 'Elite';
    case 'LEGEND':
      return 'Legend';
  }
}

export interface AuctionRankInput {
  finalScore: number;
  hotTeammates: number;
  remainingCoins: number;
}

/**
 * Auction Mode tiebreaker priority:
 * 1. Highest final score
 * 2. Highest number of Hot teammates
 * 3. Highest number of remaining coins
 * 4. Shared ranking if all three are equal
 */
export function compareAuctionRankings(a: AuctionRankInput, b: AuctionRankInput): number {
  if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
  if (b.hotTeammates !== a.hotTeammates) return b.hotTeammates - a.hotTeammates;
  return b.remainingCoins - a.remainingCoins;
}

export function isSameAuctionRank(a: AuctionRankInput, b: AuctionRankInput): boolean {
  return (
    a.finalScore === b.finalScore &&
    a.hotTeammates === b.hotTeammates &&
    a.remainingCoins === b.remainingCoins
  );
}

/** Returns 1-based competition ranks (1, 1, 3, ...) for an array sorted by compareAuctionRankings. */
export function assignAuctionRanks<T extends AuctionRankInput>(sortedRows: readonly T[]): number[] {
  const ranks: number[] = [];
  for (let i = 0; i < sortedRows.length; i++) {
    if (i > 0 && isSameAuctionRank(sortedRows[i], sortedRows[i - 1])) {
      ranks.push(ranks[i - 1]);
    } else {
      ranks.push(i + 1);
    }
  }
  return ranks;
}
