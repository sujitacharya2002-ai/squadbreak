import {
  NFL11_DEFENSIVE_POSITIONS,
  NFL11_DESIGNATED_PRO_BOWL_SEASON,
  NFL11_HOT_TEAMMATES_REQUIRED,
  NFL11_LINEUP_SIZE,
  NFL11_POWER_CARDS,
  NFL11_POWER_CARD_BY_ID,
  NFL11_SLOT_BY_ID,
  NFL11_SLOT_IDS,
} from '../data/nfl11Config.ts';
import type {
  Nfl11LineupSlots,
  Nfl11Player,
  Nfl11PowerCardId,
  Nfl11PowerCardStatus,
  Nfl11ScoreBreakdown,
  Nfl11SlotId,
} from '../types/nfl11.ts';

/**
 * Centralized, isomorphic NFL Starting 11 (6-4-1) Validation, Exact Bipartite Matching,
 * Power Card Evaluation, and Scoring Engine.
 */

export function createEmptyNfl11Lineup(): Nfl11LineupSlots {
  return {
    QB: null,
    RB1: null,
    RB2: null,
    WR1: null,
    WR2: null,
    TE: null,
    DL: null,
    LB: null,
    CB: null,
    S: null,
    K: null,
  };
}

export function cloneNfl11Lineup(slots: Nfl11LineupSlots): Nfl11LineupSlots {
  return { ...slots };
}

export function isPlayerEligibleForSlot(player: Nfl11Player, slotId: Nfl11SlotId): boolean {
  const slot = NFL11_SLOT_BY_ID[slotId];
  if (!slot) return false;
  return player.eligible_positions.includes(slot.eligiblePosition);
}

/**
 * Exact maximum bipartite matching (Kuhn's augmenting-path algorithm).
 * Guarantees multi-position players (e.g., CB/S) are repositioned cleanly without rejecting valid lineups.
 */
export function findValidNfl11Assignment(
  players: readonly Nfl11Player[]
): Nfl11LineupSlots | null {
  if (players.length > NFL11_LINEUP_SIZE) return null;

  const seen = new Set<string>();
  for (const p of players) {
    if (seen.has(p.player_id)) return null;
    seen.add(p.player_id);
  }

  const orderedPlayers = players
    .slice()
    .sort((a, b) => a.eligible_positions.length - b.eligible_positions.length);

  const matchSlot = new Map<Nfl11SlotId, number>();

  const tryAugment = (playerIdx: number, visitedSlots: Set<Nfl11SlotId>): boolean => {
    const player = orderedPlayers[playerIdx];
    for (const slotId of NFL11_SLOT_IDS) {
      if (visitedSlots.has(slotId)) continue;
      if (!isPlayerEligibleForSlot(player, slotId)) continue;
      visitedSlots.add(slotId);

      const owner = matchSlot.get(slotId);
      if (owner === undefined || tryAugment(owner, visitedSlots)) {
        matchSlot.set(slotId, playerIdx);
        return true;
      }
    }
    return false;
  };

  for (let i = 0; i < orderedPlayers.length; i++) {
    if (!tryAugment(i, new Set<Nfl11SlotId>())) return null;
  }

  const out = createEmptyNfl11Lineup();
  for (const [slotId, idx] of matchSlot.entries()) {
    out[slotId] = orderedPlayers[idx];
  }
  return out;
}

export function validateNfl11Lineup(slots: Nfl11LineupSlots): {
  filledCount: number;
  isComplete: boolean;
  hasDuplicates: boolean;
  invalidSlotIds: Nfl11SlotId[];
  isValid: boolean;
} {
  const seen = new Set<string>();
  const invalidSlotIds: Nfl11SlotId[] = [];
  let filledCount = 0;
  let hasDuplicates = false;

  for (const slotId of NFL11_SLOT_IDS) {
    const p = slots[slotId];
    if (!p) continue;
    filledCount += 1;
    if (seen.has(p.player_id)) {
      hasDuplicates = true;
    } else {
      seen.add(p.player_id);
    }
    if (!isPlayerEligibleForSlot(p, slotId)) {
      invalidSlotIds.push(slotId);
    }
  }

  const isComplete = filledCount === NFL11_LINEUP_SIZE;
  return {
    filledCount,
    isComplete,
    hasDuplicates,
    invalidSlotIds,
    isValid: isComplete && !hasDuplicates && invalidSlotIds.length === 0,
  };
}

export function tryReplaceOrInsertInSlot(
  currentSlots: Nfl11LineupSlots,
  incoming: Nfl11Player,
  targetSlotId: Nfl11SlotId
):
  | { ok: true; nextSlots: Nfl11LineupSlots; displaced: Nfl11Player | null; rearranged: boolean }
  | { ok: false; reason: string } {
  for (const slotId of NFL11_SLOT_IDS) {
    if (slotId === targetSlotId) continue;
    if (currentSlots[slotId]?.player_id === incoming.player_id) {
      return { ok: false, reason: `${incoming.player_name} is already in your Starting 11.` };
    }
  }

  const displaced = currentSlots[targetSlotId];
  if (isPlayerEligibleForSlot(incoming, targetSlotId)) {
    const nextSlots = cloneNfl11Lineup(currentSlots);
    nextSlots[targetSlotId] = incoming;
    return { ok: true, nextSlots, displaced, rearranged: false };
  }

  // Try automatic compatible repositioning via exact matching
  const others = NFL11_SLOT_IDS
    .filter((id) => id !== targetSlotId)
    .map((id) => currentSlots[id])
    .filter((p): p is Nfl11Player => p !== null);

  const solved = findValidNfl11Assignment([...others, incoming]);
  if (!solved) {
    const slotDef = NFL11_SLOT_BY_ID[targetSlotId];
    return {
      ok: false,
      reason: `${incoming.player_name} (${incoming.eligible_positions.join('/')}) cannot play ${slotDef.shortLabel}.`,
    };
  }
  return { ok: true, nextSlots: solved, displaced, rearranged: true };
}

export function findReplaceableSlotIds(
  currentSlots: Nfl11LineupSlots,
  incoming: Nfl11Player
): Nfl11SlotId[] {
  const out: Nfl11SlotId[] = [];
  for (const slotId of NFL11_SLOT_IDS) {
    if (tryReplaceOrInsertInSlot(currentSlots, incoming, slotId).ok) {
      out.push(slotId);
    }
  }
  return out;
}

export function trySwapNfl11Slots(
  currentSlots: Nfl11LineupSlots,
  fromSlot: Nfl11SlotId,
  toSlot: Nfl11SlotId
): { ok: true; nextSlots: Nfl11LineupSlots } | { ok: false; reason: string } {
  if (fromSlot === toSlot) return { ok: true, nextSlots: cloneNfl11Lineup(currentSlots) };
  const pFrom = currentSlots[fromSlot];
  const pTo = currentSlots[toSlot];
  if (!pFrom && !pTo) return { ok: false, reason: 'Both slots are empty.' };
  if (pFrom && !isPlayerEligibleForSlot(pFrom, toSlot)) {
    return {
      ok: false,
      reason: `${pFrom.player_name} (${pFrom.eligible_positions.join('/')}) cannot play ${NFL11_SLOT_BY_ID[toSlot].shortLabel}.`,
    };
  }
  if (pTo && !isPlayerEligibleForSlot(pTo, fromSlot)) {
    return {
      ok: false,
      reason: `${pTo.player_name} (${pTo.eligible_positions.join('/')}) cannot play ${NFL11_SLOT_BY_ID[fromSlot].shortLabel}.`,
    };
  }
  const nextSlots = cloneNfl11Lineup(currentSlots);
  nextSlots[toSlot] = pFrom;
  nextSlots[fromSlot] = pTo;
  return { ok: true, nextSlots };
}

/**
 * Generates a guaranteed valid random 11-player Starting 11 (6-4-1) without duplicates.
 */
export function buildRandomValidNfl11Lineup(
  activePool: readonly Nfl11Player[],
  excludedIds: ReadonlySet<string>,
  rng: () => number = Math.random
): { slots: Nfl11LineupSlots; pickedIds: string[] } | null {
  const available = activePool.filter((p) => p.is_active && !excludedIds.has(p.player_id));
  if (available.length < NFL11_LINEUP_SIZE) return null;

  const shuffle = <T>(arr: T[]): T[] => {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  };

  for (let attempt = 0; attempt < 20; attempt++) {
    const pool = shuffle(available);
    const used = new Set<string>();
    const slots = createEmptyNfl11Lineup();
    let eliteCount = 0;
    let ok = true;

    for (const slotId of NFL11_SLOT_IDS) {
      const needPos = NFL11_SLOT_BY_ID[slotId].eligiblePosition;
      // Favor Bronze/Silver/Gold starters so target scores (85 / 100) require real gameplay.
      const preferred = pool.find(
        (p) =>
          !used.has(p.player_id) &&
          p.eligible_positions.includes(needPos) &&
          (p.rarity !== 'ELITE' || eliteCount < 1)
      );
      const fallback = pool.find(
        (p) => !used.has(p.player_id) && p.eligible_positions.includes(needPos)
      );
      const pick = preferred ?? fallback;
      if (!pick) {
        ok = false;
        break;
      }
      slots[slotId] = pick;
      used.add(pick.player_id);
      if (pick.rarity === 'ELITE') eliteCount += 1;
    }

    if (ok) {
      return { slots, pickedIds: Array.from(used) };
    }
  }
  return null;
}

/**
 * Evaluates all 8 NFL-Specific Power Cards with exact progress labels & 4 visual states.
 */
export function evaluateNfl11PowerCards(
  slots: Nfl11LineupSlots,
  activatedPowerIds: readonly Nfl11PowerCardId[],
  designatedProBowlSeason = NFL11_DESIGNATED_PRO_BOWL_SEASON
): Nfl11PowerCardStatus[] {
  const activatedSet = new Set(activatedPowerIds);

  const proBowlSlots: Nfl11SlotId[] = [];
  const afcSlots: Nfl11SlotId[] = [];
  const nfcSlots: Nfl11SlotId[] = [];
  const goldSlots: Nfl11SlotId[] = [];
  const eliteSlots: Nfl11SlotId[] = [];
  const eliteQbSlots: Nfl11SlotId[] = [];
  const eliteWrSlots: Nfl11SlotId[] = [];
  const eliteDefSlots: Nfl11SlotId[] = [];
  const activeSlotsByFranchise = new Map<string, Nfl11SlotId[]>();
  const activeFranchises = new Set<string>();
  const activeSlots: Nfl11SlotId[] = [];

  for (const slotId of NFL11_SLOT_IDS) {
    const p = slots[slotId];
    if (!p) continue;

    if (p.is_active && !p.is_legend) {
      activeSlots.push(slotId);
      if (p.pro_bowl_seasons.includes(designatedProBowlSeason)) {
        proBowlSlots.push(slotId);
      }
      if (p.conference === 'AFC') afcSlots.push(slotId);
      if (p.conference === 'NFC') nfcSlots.push(slotId);
      if (p.franchise_id) {
        activeFranchises.add(p.franchise_id);
        const list = activeSlotsByFranchise.get(p.franchise_id) ?? [];
        list.push(slotId);
        activeSlotsByFranchise.set(p.franchise_id, list);
      }
    }

    if (p.rarity === 'GOLD') goldSlots.push(slotId);

    // Legends NEVER count as Elite!
    if (p.rarity === 'ELITE' && !p.is_legend) {
      eliteSlots.push(slotId);
      if (p.eligible_positions.includes('QB')) eliteQbSlots.push(slotId);
      if (p.eligible_positions.includes('WR')) eliteWrSlots.push(slotId);
      const slotPos = NFL11_SLOT_BY_ID[slotId].eligiblePosition;
      if (NFL11_DEFENSIVE_POSITIONS.has(slotPos)) eliteDefSlots.push(slotId);
    }
  }

  let bestFranchiseCount = 0;
  let bestFranchiseSlots: Nfl11SlotId[] = [];
  const qualifyingFranchiseIds: string[] = [];
  for (const [fId, fSlots] of activeSlotsByFranchise.entries()) {
    if (fSlots.length >= 3) qualifyingFranchiseIds.push(fId);
    if (fSlots.length > bestFranchiseCount) {
      bestFranchiseCount = fSlots.length;
      bestFranchiseSlots = fSlots;
    }
  }

  const resolveState = (id: Nfl11PowerCardId, current: number, target: number) => {
    if (activatedSet.has(id)) return 'ACTIVATED' as const;
    if (current >= target) return 'READY' as const;
    if (current > 0) return 'IN_PROGRESS' as const;
    return 'LOCKED' as const;
  };

  return NFL11_POWER_CARDS.map((def): Nfl11PowerCardStatus => {
    const alreadyUsed = activatedSet.has(def.id);

    switch (def.id) {
      case 'PRO_BOWL': {
        const current = proBowlSlots.length;
        return {
          id: def.id,
          state: resolveState(def.id, current, def.targetCount),
          current: Math.min(current, def.targetCount),
          target: def.targetCount,
          progressLabel: `${current}/${def.targetCount}`,
          qualifyingSlotIds: proBowlSlots,
          canActivate: !alreadyUsed && current >= def.targetCount,
        };
      }
      case 'CONFERENCE': {
        const afc = afcSlots.length;
        const nfc = nfcSlots.length;
        const best = Math.max(afc, nfc);
        return {
          id: def.id,
          state: resolveState(def.id, best, def.targetCount),
          current: Math.min(best, def.targetCount),
          target: def.targetCount,
          progressLabel: `AFC ${afc}/7 | NFC ${nfc}/7`,
          afcCount: afc,
          nfcCount: nfc,
          qualifyingSlotIds: afc >= nfc ? afcSlots : nfcSlots,
          canActivate: !alreadyUsed && best >= def.targetCount,
        };
      }
      case 'CLUBSIDE': {
        return {
          id: def.id,
          state: resolveState(def.id, bestFranchiseCount, def.targetCount),
          current: Math.min(bestFranchiseCount, def.targetCount),
          target: def.targetCount,
          progressLabel: `${bestFranchiseCount}/${def.targetCount}`,
          qualifyingSlotIds: bestFranchiseSlots,
          qualifyingFranchiseIds,
          canActivate: !alreadyUsed && qualifyingFranchiseIds.length > 0,
        };
      }
      case 'GOLDEN_GRIDIRON': {
        const current = goldSlots.length;
        return {
          id: def.id,
          state: resolveState(def.id, current, def.targetCount),
          current: Math.min(current, def.targetCount),
          target: def.targetCount,
          progressLabel: `${current}/${def.targetCount}`,
          qualifyingSlotIds: goldSlots,
          canActivate: !alreadyUsed && current >= def.targetCount,
        };
      }
      case 'ELITEMAN': {
        const current = eliteSlots.length;
        return {
          id: def.id,
          state: resolveState(def.id, current, def.targetCount),
          current: Math.min(current, def.targetCount),
          target: def.targetCount,
          progressLabel: `${current}/${def.targetCount}`,
          qualifyingSlotIds: eliteSlots,
          canActivate: !alreadyUsed && current >= def.targetCount,
        };
      }
      case 'TOUCHDOWN_DUO': {
        const qbReady = eliteQbSlots.length >= 1;
        const wrReady = eliteWrSlots.length >= 1;
        const current = (qbReady ? 1 : 0) + (wrReady ? 1 : 0);
        return {
          id: def.id,
          state: resolveState(def.id, current, 2),
          current,
          target: 2,
          progressLabel: `QB ${qbReady ? 1 : 0}/1 | WR ${wrReady ? 1 : 0}/1`,
          qbReady,
          wrReady,
          qualifyingSlotIds: [...eliteQbSlots, ...eliteWrSlots],
          canActivate: !alreadyUsed && qbReady && wrReady,
        };
      }
      case 'IRON_DEFENSE': {
        const current = eliteDefSlots.length;
        return {
          id: def.id,
          state: resolveState(def.id, current, def.targetCount),
          current: Math.min(current, def.targetCount),
          target: def.targetCount,
          progressLabel: `${current}/${def.targetCount}`,
          qualifyingSlotIds: eliteDefSlots,
          canActivate: !alreadyUsed && current >= def.targetCount,
        };
      }
      case 'FRANCHISE_TOUR': {
        const uniqueCount = activeFranchises.size;
        const allActive = activeSlots.length === NFL11_LINEUP_SIZE;
        const ready = allActive && uniqueCount >= 10;
        return {
          id: def.id,
          state: alreadyUsed
            ? 'ACTIVATED'
            : ready
            ? 'READY'
            : uniqueCount > 0
            ? 'IN_PROGRESS'
            : 'LOCKED',
          current: Math.min(uniqueCount, 10),
          target: 10,
          progressLabel: `${uniqueCount}/10`,
          distinctFranchiseCount: uniqueCount,
          qualifyingSlotIds: activeSlots,
          canActivate: !alreadyUsed && ready,
        };
      }
    }
  });
}

export function calculateNfl11Score(
  slots: Nfl11LineupSlots,
  activatedPowerIds: readonly Nfl11PowerCardId[],
  hotPlayer: Nfl11Player | null,
  targetScore: number,
  extraBonusPoints = 0
): Nfl11ScoreBreakdown {
  const validation = validateNfl11Lineup(slots);
  const seenIds = new Set<string>();
  let basePoints = 0;

  const hotTeammateSlotIds: Nfl11SlotId[] = [];
  const hotFranchiseId = hotPlayer?.franchise_id ?? null;

  for (const slotId of NFL11_SLOT_IDS) {
    const p = slots[slotId];
    if (!p) continue;
    if (!seenIds.has(p.player_id)) {
      seenIds.add(p.player_id);
      basePoints += p.base_points;
    }
    if (
      hotPlayer &&
      hotFranchiseId &&
      p.is_active &&
      !p.is_legend &&
      p.player_id !== hotPlayer.player_id &&
      p.franchise_id === hotFranchiseId
    ) {
      hotTeammateSlotIds.push(slotId);
    }
  }

  const uniqueActivated = Array.from(new Set(activatedPowerIds));
  const activatedBonusPowerIds: Nfl11PowerCardId[] = [];
  const activatedTradePowerIds: Nfl11PowerCardId[] = [];
  let powerBonusPoints = 0;

  for (const pid of uniqueActivated) {
    const def = NFL11_POWER_CARD_BY_ID[pid];
    if (!def) continue;
    if (def.category === 'BONUS') {
      activatedBonusPowerIds.push(pid);
      powerBonusPoints += def.bonusPoints;
    } else {
      activatedTradePowerIds.push(pid);
    }
  }

  const totalScore = basePoints + powerBonusPoints + extraBonusPoints;
  const hotTeammateCount = hotTeammateSlotIds.length;
  const hotRequirementMet = hotTeammateCount >= NFL11_HOT_TEAMMATES_REQUIRED;
  const canFinishMatch = validation.isValid && totalScore >= targetScore && hotRequirementMet;

  return {
    basePoints,
    powerBonusPoints,
    extraBonusPoints,
    totalScore,
    filledCount: validation.filledCount,
    isValidLineup: validation.isValid,
    hasDuplicates: validation.hasDuplicates,
    hotTeammateCount,
    hotTeammateSlotIds,
    hotRequirementMet,
    canFinishMatch,
    activatedBonusPowerIds,
    activatedTradePowerIds,
  };
}
