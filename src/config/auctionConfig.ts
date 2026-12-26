import type { PlayerCard } from '../data/gddData.ts';
import { getCardRarityKey, type CardRarityKey } from '../data/playerMetadata.ts';
import { AUCTION_RULES } from './rulesConfig.ts';

export type AuctionRarityPriceMap = Record<CardRarityKey, number>;

export interface AuctionModeConfig {
  startingCoins: number;
  rarityPrices: AuctionRarityPriceMap;
  winningPointsTarget: number;
  minHotTeammates: number;
  winnerFinishBonus: number;
  opponentFinishPenalty: number;
  enforceNoDuplicates: boolean;
}

export const AUCTION_BID_INCREMENT = AUCTION_RULES.minBidIncrement;
export const AUCTION_BID_TURN_SECONDS = AUCTION_RULES.bidTurnSeconds;
export const AUCTION_TRANSFER_ROULETTE_COST = 200;
export const AUCTION_TRANSFER_ROULETTE_OPTIONS = 3;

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
  winningPointsTarget: AUCTION_RULES.winningPointsTarget,
  minHotTeammates: AUCTION_RULES.minHotTeammates,
  winnerFinishBonus: AUCTION_RULES.winnerFinishBonus,
  opponentFinishPenalty: AUCTION_RULES.opponentFinishPenalty,
  enforceNoDuplicates: true,
};

export const AUCTION_STARTING_BUDGET_PRESETS = [750, 1000, 1250, 1500, 2000] as const;

export function normalizeAuctionBudget(raw?: number | null): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return AUCTION_DEFAULT_CONFIG.startingCoins;
  }
  const rounded = Math.round(raw);
  return Math.max(250, Math.min(10000, rounded));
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
}): AuctionModeConfig {
  return {
    ...AUCTION_DEFAULT_CONFIG,
    startingCoins: normalizeAuctionBudget(params?.startingCoins),
    rarityPrices: normalizeAuctionRarityPrices(params?.rarityPrices),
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
