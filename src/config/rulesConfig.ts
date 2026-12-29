import type { CardRarityKey } from '../data/playerMetadata.ts';

export interface CardTierRule {
  rarity: CardRarityKey;
  label: string;
  points: 10 | 7 | 5 | 3 | 1;
  criteria: string;
}

export const CARD_TIER_RULES: Record<CardRarityKey, CardTierRule> = {
  LEGEND: {
    rarity: 'LEGEND',
    label: 'Legend',
    points: 10,
    criteria: 'Retired Icons · Joker across all modes',
  },
  ELITE: {
    rarity: 'ELITE',
    label: 'Elite',
    points: 7,
    criteria: 'OVR 87+',
  },
  GOLD: {
    rarity: 'GOLD',
    label: 'Gold',
    points: 5,
    criteria: 'OVR 80–86',
  },
  SILVER: {
    rarity: 'SILVER',
    label: 'Silver',
    points: 3,
    criteria: 'OVR 70–79',
  },
  BRONZE: {
    rarity: 'BRONZE',
    label: 'Bronze',
    points: 1,
    criteria: 'OVR Below 70',
  },
};

export const ORDERED_CARD_TIER_RULES: readonly CardTierRule[] = [
  CARD_TIER_RULES.LEGEND,
  CARD_TIER_RULES.ELITE,
  CARD_TIER_RULES.GOLD,
  CARD_TIER_RULES.SILVER,
  CARD_TIER_RULES.BRONZE,
];

export const CARD_TIER_POINTS_LINE = 'Bronze 1P · Silver 3P · Gold 5P · Elite 7P · Legend 10P';

export const TEAMMATE_SYNERGY_RULES = {
  requiredForFinalWhistle: 3,
  bonusThreshold: 4,
  bonusPoints: 10,
  tier2BonusThreshold: 5,
  tier2BonusPoints: 20,
  ruleBreakThreshold: 5,
} as const;

export function computeTeammateBonusPoints(specialTeammatesCount: number): number {
  if (specialTeammatesCount >= TEAMMATE_SYNERGY_RULES.tier2BonusThreshold) {
    return TEAMMATE_SYNERGY_RULES.tier2BonusPoints;
  }
  if (specialTeammatesCount >= TEAMMATE_SYNERGY_RULES.bonusThreshold) {
    return TEAMMATE_SYNERGY_RULES.bonusPoints;
  }
  return 0;
}

export const AUCTION_RULES = {
  startingCoins: 1500,
  rarityPrices: {
    BRONZE: 25,
    SILVER: 50,
    GOLD: 100,
    ELITE: 200,
    LEGEND: 0,
  } as Record<CardRarityKey, number>,
  directPurchasePrices: {
    BRONZE: 100,
    SILVER: 200,
    GOLD: 350,
    ELITE: 500,
    LEGEND: null,
  } as Record<CardRarityKey, number | null>,
  winningPointsTarget: 0,
  minHotTeammates: TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle,
  missingTeammatesPenalty: 20,
  winnerFinishBonus: 0,
  opponentFinishPenalty: 0,
  minBidIncrement: 25,
  bidTurnSeconds: 10,
  bidExtensionSeconds: 5,
  /** Players still sold to the bots once every person has locked their squad. */
  lastLots: 5,
  /** Time to pick the next player to bid on. After that, a random one comes up. */
  pickSeconds: 20,
  botPickMs: 1400,
  /** Time to choose who makes room for a player you won. After that, the weakest one does. */
  placeSeconds: 15,
} as const;

export const MODE_SCORING_RULES = {
  BALANCED: {
    koThreshold: 85,
    callerBonus: 20,
    defeatPenalty: 20,
    incompleteObjectivesPenalty: 20,
    totalMissPenalty: 40,
    ruleBreakSupported: false,
  },
  MYSTERY: {
    koThreshold: 100,
    winningPointsTarget: 85,
    callerBonus: 20,
    defeatPenalty: 0,
    missingTeammatesPenalty: 10,
    unrevealedHotPlayerPenalty: 20,
    incompleteObjectivesPenalty: 0,
    totalMissPenalty: 20,
    goldPlusToReveal: 5,
    ruleBreakSupported: false,
  },
  AUCTION: {
    koThreshold: 9999,
    winningPointsTarget: 0,
    callerBonus: 0,
    defeatPenalty: 0,
    missingTeammatesPenalty: AUCTION_RULES.missingTeammatesPenalty,
    incompleteObjectivesPenalty: 0,
    totalMissPenalty: AUCTION_RULES.missingTeammatesPenalty,
    ruleBreakSupported: false,
  },
  TRIVIA: {
    koThreshold: 85,
    winningPointsTarget: 85,
    callerBonus: 20,
    defeatPenalty: 20,
    incompleteObjectivesPenalty: 0,
    totalMissPenalty: 20,
    ruleBreakSupported: false,
  },
  CLASSIC_COMPETITIVE: {
    koThreshold: 100,
    callerBonus: 15,
    missPenalty: 50,
    ruleBreakSupported: true,
  },
} as const;

export interface ModeScoringSummary {
  koThreshold: number;
  koShortLabel: string;
  callerBonus: number;
  callerBonusLabel: string;
  defeatPenaltyLabel: string;
  teammateRequired: number;
  teammateBonusThreshold: number;
  teammateBonusPoints: number;
  teammateTier2BonusThreshold: number;
  teammateTier2BonusPoints: number;
}

export function getModeScoringSummary(modeId?: string | null): ModeScoringSummary {
  if (modeId === 'mode-balance') {
    return {
      koThreshold: MODE_SCORING_RULES.BALANCED.koThreshold,
      koShortLabel: `${MODE_SCORING_RULES.BALANCED.koThreshold}-Pt Automatic KO`,
      callerBonus: MODE_SCORING_RULES.BALANCED.callerBonus,
      callerBonusLabel: `+${MODE_SCORING_RULES.BALANCED.callerBonus} PTS Bonus`,
      defeatPenaltyLabel: `-${MODE_SCORING_RULES.BALANCED.defeatPenalty}P (-${MODE_SCORING_RULES.BALANCED.totalMissPenalty}P if miss)`,
      teammateRequired: TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle,
      teammateBonusThreshold: TEAMMATE_SYNERGY_RULES.bonusThreshold,
      teammateBonusPoints: TEAMMATE_SYNERGY_RULES.bonusPoints,
      teammateTier2BonusThreshold: TEAMMATE_SYNERGY_RULES.tier2BonusThreshold,
      teammateTier2BonusPoints: TEAMMATE_SYNERGY_RULES.tier2BonusPoints,
    };
  }
  if (modeId === 'mode-mystery') {
    return {
      koThreshold: MODE_SCORING_RULES.MYSTERY.koThreshold,
      koShortLabel: `${MODE_SCORING_RULES.MYSTERY.koThreshold}-Pt KO`,
      callerBonus: MODE_SCORING_RULES.MYSTERY.callerBonus,
      callerBonusLabel: `+${MODE_SCORING_RULES.MYSTERY.callerBonus} PTS Final Whistle`,
      defeatPenaltyLabel: `-${MODE_SCORING_RULES.MYSTERY.missingTeammatesPenalty}P <3 TM · -${MODE_SCORING_RULES.MYSTERY.unrevealedHotPlayerPenalty}P Hidden`,
      teammateRequired: TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle,
      teammateBonusThreshold: TEAMMATE_SYNERGY_RULES.bonusThreshold,
      teammateBonusPoints: TEAMMATE_SYNERGY_RULES.bonusPoints,
      teammateTier2BonusThreshold: TEAMMATE_SYNERGY_RULES.tier2BonusThreshold,
      teammateTier2BonusPoints: TEAMMATE_SYNERGY_RULES.tier2BonusPoints,
    };
  }
  if (modeId === 'mode-auction') {
    return {
      koThreshold: 0,
      koShortLabel: 'Complete & Lock Squad',
      callerBonus: 0,
      callerBonusLabel: 'No Final Whistle bonus',
      defeatPenaltyLabel: `-${MODE_SCORING_RULES.AUCTION.missingTeammatesPenalty}P if <${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle} Hot TM`,
      teammateRequired: TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle,
      teammateBonusThreshold: TEAMMATE_SYNERGY_RULES.bonusThreshold,
      teammateBonusPoints: 0,
      teammateTier2BonusThreshold: TEAMMATE_SYNERGY_RULES.tier2BonusThreshold,
      teammateTier2BonusPoints: 0,
    };
  }
  if (modeId === 'mode-trivia') {
    return {
      koThreshold: MODE_SCORING_RULES.TRIVIA.winningPointsTarget,
      koShortLabel: `${MODE_SCORING_RULES.TRIVIA.winningPointsTarget}+ PTS + 3 Hot Teammates`,
      callerBonus: MODE_SCORING_RULES.TRIVIA.callerBonus,
      callerBonusLabel: `+${MODE_SCORING_RULES.TRIVIA.callerBonus} PTS Winner`,
      defeatPenaltyLabel: `-${MODE_SCORING_RULES.TRIVIA.defeatPenalty}P Rivals`,
      teammateRequired: TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle,
      teammateBonusThreshold: TEAMMATE_SYNERGY_RULES.bonusThreshold,
      teammateBonusPoints: TEAMMATE_SYNERGY_RULES.bonusPoints,
      teammateTier2BonusThreshold: TEAMMATE_SYNERGY_RULES.tier2BonusThreshold,
      teammateTier2BonusPoints: TEAMMATE_SYNERGY_RULES.tier2BonusPoints,
    };
  }
  return {
    koThreshold: MODE_SCORING_RULES.CLASSIC_COMPETITIVE.koThreshold,
    koShortLabel: `${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.koThreshold}-Pt KO`,
    callerBonus: MODE_SCORING_RULES.CLASSIC_COMPETITIVE.callerBonus,
    callerBonusLabel: `+${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.callerBonus} PTS Caller`,
    defeatPenaltyLabel: `-${MODE_SCORING_RULES.CLASSIC_COMPETITIVE.missPenalty}P if miss`,
    teammateRequired: TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle,
    teammateBonusThreshold: TEAMMATE_SYNERGY_RULES.bonusThreshold,
    teammateBonusPoints: TEAMMATE_SYNERGY_RULES.bonusPoints,
    teammateTier2BonusThreshold: TEAMMATE_SYNERGY_RULES.tier2BonusThreshold,
    teammateTier2BonusPoints: TEAMMATE_SYNERGY_RULES.tier2BonusPoints,
  };
}
