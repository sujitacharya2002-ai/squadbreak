import type { FormationSpec, LeagueName, PlayerCard } from '../data/gddData.ts';
import type { GameModeDefinition } from '../data/gameModesRegistry.ts';
import { POWER_CARD_BY_ID, type PowerCardId } from '../data/powerCardsRegistry.ts';
import {
  getCardRarityKey,
  isSpecialPlayerTeammate,
  type CardRarityKey,
} from '../data/playerMetadata.ts';
import { evaluateSquadMetrics } from '../engine/objectiveValidators.ts';
import {
  evaluateAllPowerCards,
  type MatchPowerState,
} from '../engine/powerCardEngine.ts';
import { applyRouletteReplacement } from './transferRouletteFormation.ts';

export const SNATCH_REQUIRED_BONUS_POWERS = 2;

const RARITY_TIER_RANK: Record<CardRarityKey, number> = {
  BRONZE: 1,
  SILVER: 2,
  GOLD: 3,
  ELITE: 4,
  LEGEND: 5,
};

export function getCardRarityTierRank(card: PlayerCard): number {
  return RARITY_TIER_RANK[getCardRarityKey(card)] ?? 1;
}

/**
 * Counts currently active bonus-based power cards for Snatch unlock eligibility.
 * Clubside (`LEGEND_TRADE`) and Countrymen (`COUNTRYMEN`) are strictly excluded.
 */
export function getActiveSnatchBonusPowerIds(
  mode: GameModeDefinition,
  league: LeagueName,
  pitchSlots: Record<string, PlayerCard | null>,
  formation: FormationSpec,
  specialCard: PlayerCard | null | undefined,
  powerState: MatchPowerState
): PowerCardId[] {
  const metrics = evaluateSquadMetrics(pitchSlots, formation, specialCard);
  const evals = evaluateAllPowerCards(mode, league, metrics, powerState);
  const activeIds: PowerCardId[] = [];
  for (const id of mode.allowedPowerCards) {
    if (id === 'LEGEND_TRADE' || id === 'COUNTRYMEN') continue;
    const def = POWER_CARD_BY_ID[id];
    if (!def || def.category !== 'BONUS') continue;
    if (evals[id]?.status === 'ACTIVE') {
      activeIds.push(id);
    }
  }
  return activeIds;
}

export interface SnatchSwapPair {
  initiatorSlotKey: string;
  givenCard: PlayerCard;
  nextInitiatorPitchSlots: Record<string, PlayerCard | null>;
  nextTargetPitchSlots: Record<string, PlayerCard | null>;
  givesOwnHotTeammate: boolean;
  givenTierRank: number;
}

export interface EligibleSnatchCandidate {
  targetSlotKey: string;
  targetCard: PlayerCard;
  /** Every player the initiating manager may give, smartest choice first. Never empty. */
  swaps: SnatchSwapPair[];
}

/**
 * Finds all eligible Hot Player teammates in the target opponent's squad that can be
 * exchanged for an equal-or-higher-tier player in the same position from the initiating
 * manager's squad. Both squads keep their formation, 11 players and zero duplicates.
 */
export function findEligibleSnatchCandidates(params: {
  initiatorPitchSlots: Record<string, PlayerCard | null>;
  targetPitchSlots: Record<string, PlayerCard | null>;
  specialCard: PlayerCard | null;
  snatchedAthleteIds: ReadonlySet<string>;
}): EligibleSnatchCandidate[] {
  const { initiatorPitchSlots, targetPitchSlots, specialCard, snatchedAthleteIds } = params;

  if (!specialCard) return [];

  const specialNormName = specialCard.name.trim().toLowerCase();

  const initiatorEntries = Object.entries(initiatorPitchSlots).filter(
    (entry): entry is [string, PlayerCard] => entry[1] !== null
  );
  const targetEntries = Object.entries(targetPitchSlots).filter(
    (entry): entry is [string, PlayerCard] => entry[1] !== null
  );

  // Both squads must have 11 players to guarantee 11-player squads after the exchange
  if (initiatorEntries.length !== 11 || targetEntries.length !== 11) {
    return [];
  }

  const initiatorIds = new Set(initiatorEntries.map(([, c]) => c.athleteId));
  const initiatorNames = new Set(initiatorEntries.map(([, c]) => c.name.trim().toLowerCase()));

  const candidates: EligibleSnatchCandidate[] = [];

  for (const [targetSlotKey, targetCard] of targetEntries) {
    // 1. Hot Players cannot be snatched
    if (
      targetCard.athleteId === specialCard.athleteId ||
      targetCard.name.trim().toLowerCase() === specialNormName
    ) {
      continue;
    }

    // 2. Must be a teammate of the initiating manager's Hot Player
    if (!isSpecialPlayerTeammate(targetCard, specialCard)) {
      continue;
    }

    // 3. Previously snatched players cannot be snatched again
    if (snatchedAthleteIds.has(targetCard.athleteId)) {
      continue;
    }

    // 4. Prevent duplicate ownership in initiator's squad
    const targetNormName = targetCard.name.trim().toLowerCase();
    if (initiatorIds.has(targetCard.athleteId) || initiatorNames.has(targetNormName)) {
      continue;
    }

    const targetTierRank = getCardRarityTierRank(targetCard);
    const validSwaps: SnatchSwapPair[] = [];

    for (const [initiatorSlotKey, givenCard] of initiatorEntries) {
      // Equal-or-higher-tier requirement
      const givenTierRank = getCardRarityTierRank(givenCard);
      if (givenTierRank < targetTierRank) continue;

      // Never give away the Hot Player itself
      if (
        givenCard.athleteId === specialCard.athleteId ||
        givenCard.name.trim().toLowerCase() === specialNormName
      ) {
        continue;
      }

      // Prevent duplicate ownership in target's squad (excluding the outgoing targetSlotKey)
      const givenNormName = givenCard.name.trim().toLowerCase();
      const dupInTarget = targetEntries.some(
        ([k, existing]) =>
          k !== targetSlotKey &&
          (existing.athleteId === givenCard.athleteId ||
            existing.name.trim().toLowerCase() === givenNormName)
      );
      if (dupInTarget) continue;

      // Same position on both sides, so neither formation changes
      const nextInitiatorPitchSlots = applyRouletteReplacement(
        initiatorPitchSlots,
        initiatorSlotKey,
        targetCard
      ).nextPitchSlots;
      const nextTargetPitchSlots = applyRouletteReplacement(
        targetPitchSlots,
        targetSlotKey,
        givenCard
      ).nextPitchSlots;
      if (!nextInitiatorPitchSlots || !nextTargetPitchSlots) continue;

      validSwaps.push({
        initiatorSlotKey,
        givenCard,
        nextInitiatorPitchSlots,
        nextTargetPitchSlots,
        givesOwnHotTeammate: isSpecialPlayerTeammate(givenCard, specialCard),
        givenTierRank,
      });
    }

    if (validSwaps.length === 0) continue;

    // Smartest exchange first (used for bots and when the manager runs out of time):
    // 1) Avoid giving away an existing Hot teammate if a non-teammate equal-or-higher-tier card works
    // 2) Prefer closest equal-or-higher tier (don't waste a Legend on a Gold if a Gold works)
    // 3) Prefer lowest FIFA rating within that tier
    validSwaps.sort((a, b) => {
      if (a.givesOwnHotTeammate !== b.givesOwnHotTeammate) {
        return a.givesOwnHotTeammate ? 1 : -1;
      }
      if (a.givenTierRank !== b.givenTierRank) {
        return a.givenTierRank - b.givenTierRank;
      }
      return a.givenCard.fifaRating - b.givenCard.fifaRating;
    });

    candidates.push({ targetSlotKey, targetCard, swaps: validSwaps });
  }

  return candidates;
}
