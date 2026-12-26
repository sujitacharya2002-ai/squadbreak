import {
  resolveFormation,
  type FormationSpec,
  type LeagueName,
  type PlayerCard,
} from '../data/gddData.ts';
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
import {
  applyRouletteReplacement,
  type AppliedRouletteReplacement,
} from './transferRouletteFormation.ts';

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
  initiatorApplied: AppliedRouletteReplacement;
  targetApplied: AppliedRouletteReplacement;
  givesOwnHotTeammate: boolean;
  givenTierRank: number;
  changesAnyFormation: boolean;
}

export interface EligibleSnatchCandidate {
  targetSlotKey: string;
  targetCard: PlayerCard;
  bestSwap: SnatchSwapPair;
}

/**
 * Finds all eligible Hot Player teammates in the target opponent's squad that can be
 * legally exchanged for an equal-or-higher-tier player from the initiating manager's squad
 * while keeping both squads at exactly 11 players in valid formations with zero duplicates.
 */
export function findEligibleSnatchCandidates(params: {
  initiatorFormationId: string;
  initiatorPitchSlots: Record<string, PlayerCard | null>;
  targetFormationId: string;
  targetPitchSlots: Record<string, PlayerCard | null>;
  specialCard: PlayerCard | null;
  snatchedAthleteIds: ReadonlySet<string>;
}): EligibleSnatchCandidate[] {
  const {
    initiatorFormationId,
    initiatorPitchSlots,
    targetFormationId,
    targetPitchSlots,
    specialCard,
    snatchedAthleteIds,
  } = params;

  if (!specialCard) return [];

  const specialNormName = specialCard.name.trim().toLowerCase();
  const initiatorFormation = resolveFormation(initiatorFormationId);
  const targetFormation = resolveFormation(targetFormationId);

  const initiatorEntries = Object.entries(initiatorPitchSlots).filter(
    (entry): entry is [string, PlayerCard] => entry[1] !== null
  );
  const targetEntries = Object.entries(targetPitchSlots).filter(
    (entry): entry is [string, PlayerCard] => entry[1] !== null
  );

  // Both squads must have 11 players to guarantee legal 11-player post-exchange squads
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

      // Validate initiator's post-swap 11-player legal formation
      const initiatorApplied = applyRouletteReplacement(
        initiatorFormation.id,
        initiatorPitchSlots,
        initiatorSlotKey,
        targetCard
      );
      if (!initiatorApplied.ok || !initiatorApplied.nextPitchSlots || !initiatorApplied.formation) {
        continue;
      }

      // Validate target opponent's post-swap 11-player legal formation
      const targetApplied = applyRouletteReplacement(
        targetFormation.id,
        targetPitchSlots,
        targetSlotKey,
        givenCard
      );
      if (!targetApplied.ok || !targetApplied.nextPitchSlots || !targetApplied.formation) {
        continue;
      }

      const givesOwnHotTeammate = isSpecialPlayerTeammate(givenCard, specialCard);
      const changesAnyFormation = Boolean(
        initiatorApplied.changesFormation || targetApplied.changesFormation
      );

      validSwaps.push({
        initiatorSlotKey,
        givenCard,
        initiatorApplied,
        targetApplied,
        givesOwnHotTeammate,
        givenTierRank,
        changesAnyFormation,
      });
    }

    if (validSwaps.length === 0) continue;

    // Pick the smartest valid exchange card for the initiator:
    // 1) Avoid giving away an existing Hot teammate if a non-teammate equal-or-higher-tier card works
    // 2) Prefer closest equal-or-higher tier (don't waste a Legend on a Gold if a Gold works)
    // 3) Prefer keeping both formations unchanged when possible
    // 4) Prefer lowest FIFA rating within that tier
    validSwaps.sort((a, b) => {
      if (a.givesOwnHotTeammate !== b.givesOwnHotTeammate) {
        return a.givesOwnHotTeammate ? 1 : -1;
      }
      if (a.givenTierRank !== b.givenTierRank) {
        return a.givenTierRank - b.givenTierRank;
      }
      if (a.changesAnyFormation !== b.changesAnyFormation) {
        return a.changesAnyFormation ? 1 : -1;
      }
      return a.givenCard.fifaRating - b.givenCard.fifaRating;
    });

    candidates.push({
      targetSlotKey,
      targetCard,
      bestSwap: validSwaps[0],
    });
  }

  return candidates;
}
