import {
  NBA10_DESIGNATED_ALL_STAR_SEASON,
  NBA10_HOT_TEAMMATES_REQUIRED,
  NBA10_LINEUP_SIZE,
  NBA10_POWER_CARDS,
  NBA10_POWER_CARD_BY_ID,
  NBA10_SLOT_BY_ID,
  NBA10_SLOT_IDS,
} from '../data/nba10Config.ts';
import type {
  Nba10LineupSlots,
  Nba10Player,
  Nba10PowerCardId,
  Nba10PowerCardStatus,
  Nba10ScoreBreakdown,
  Nba10SlotId,
} from '../types/nba10.ts';

/**
 * Centralized, isomorphic NBA 10-Slot Lineup Validation, Exact Bipartite Matching,
 * Power Card Evaluation, and Scoring Engine.
 * Used identically by both the authoritative server and client previews.
 */

export function createEmptyNba10Lineup(): Nba10LineupSlots {
  return {
    PG: null,
    SG: null,
    G: null,
    SF: null,
    PF: null,
    F: null,
    C: null,
    UTIL1: null,
    UTIL2: null,
    UTIL3: null,
  };
}

export function cloneNba10Lineup(slots: Nba10LineupSlots): Nba10LineupSlots {
  return { ...slots };
}

export function getNba10LineupPlayers(slots: Nba10LineupSlots): Nba10Player[] {
  const out: Nba10Player[] = [];
  for (const slotId of NBA10_SLOT_IDS) {
    const p = slots[slotId];
    if (p) out.push(p);
  }
  return out;
}

export function isPlayerEligibleForSlot(player: Nba10Player, slotId: Nba10SlotId): boolean {
  const slot = NBA10_SLOT_BY_ID[slotId];
  if (!slot) return false;
  if (slot.eligiblePositions.length === 5) return true; // UTIL1/UTIL2/UTIL3
  return player.eligible_positions.some((pos) => slot.eligiblePositions.includes(pos));
}

export function getDirectCompatibleSlots(player: Nba10Player): Nba10SlotId[] {
  return NBA10_SLOT_IDS.filter((slotId) => isPlayerEligibleForSlot(player, slotId));
}

/**
 * Exact maximum bipartite matching (Kuhn's augmenting-path algorithm).
 * Guarantees we never reject a valid 10-player squad just because a greedy
 * placement put a dual-position star in a restrictive slot.
 */
export function findValidNba10Assignment(
  players: readonly Nba10Player[]
): Nba10LineupSlots | null {
  if (players.length > NBA10_LINEUP_SIZE) return null;

  // Reject duplicate player_ids immediately.
  const seen = new Set<string>();
  for (const p of players) {
    if (seen.has(p.player_id)) return null;
    seen.add(p.player_id);
  }

  // Order players with fewer eligible slots first for fast augmenting convergence.
  const orderedPlayers = players
    .slice()
    .sort((a, b) => a.eligible_positions.length - b.eligible_positions.length);

  // Order restrictive slots first, UTIL slots last.
  const orderedSlots: readonly Nba10SlotId[] = [
    'C',
    'PG',
    'SG',
    'SF',
    'PF',
    'G',
    'F',
    'UTIL1',
    'UTIL2',
    'UTIL3',
  ];

  // Map slotId -> matched player index in orderedPlayers
  const matchSlot = new Map<Nba10SlotId, number>();

  const tryAugment = (playerIdx: number, visitedSlots: Set<Nba10SlotId>): boolean => {
    const player = orderedPlayers[playerIdx];
    for (const slotId of orderedSlots) {
      if (visitedSlots.has(slotId)) continue;
      if (!isPlayerEligibleForSlot(player, slotId)) continue;
      visitedSlots.add(slotId);

      const currentOwner = matchSlot.get(slotId);
      if (currentOwner === undefined || tryAugment(currentOwner, visitedSlots)) {
        matchSlot.set(slotId, playerIdx);
        return true;
      }
    }
    return false;
  };

  for (let i = 0; i < orderedPlayers.length; i++) {
    if (!tryAugment(i, new Set<Nba10SlotId>())) {
      return null;
    }
  }

  const assignment = createEmptyNba10Lineup();
  for (const [slotId, playerIdx] of matchSlot.entries()) {
    assignment[slotId] = orderedPlayers[playerIdx];
  }
  return assignment;
}

export function canFitNba10Lineup(players: readonly Nba10Player[]): boolean {
  return findValidNba10Assignment(players) !== null;
}

export function validateNba10Lineup(slots: Nba10LineupSlots): {
  filledCount: number;
  isComplete: boolean;
  hasDuplicates: boolean;
  invalidSlotIds: Nba10SlotId[];
  isValid: boolean;
} {
  const seen = new Set<string>();
  const invalidSlotIds: Nba10SlotId[] = [];
  let filledCount = 0;
  let hasDuplicates = false;

  for (const slotId of NBA10_SLOT_IDS) {
    const player = slots[slotId];
    if (!player) continue;
    filledCount += 1;
    if (seen.has(player.player_id)) {
      hasDuplicates = true;
    } else {
      seen.add(player.player_id);
    }
    if (!isPlayerEligibleForSlot(player, slotId)) {
      invalidSlotIds.push(slotId);
    }
  }

  const isComplete = filledCount === NBA10_LINEUP_SIZE;
  const isValid = isComplete && !hasDuplicates && invalidSlotIds.length === 0;
  return { filledCount, isComplete, hasDuplicates, invalidSlotIds, isValid };
}

/**
 * Attempts to place an incoming player into a target slot (replacing whoever is there).
 * If the target slot isn't directly compatible, checks if repositioning the remaining
 * players lets the incoming player fit validly without leaving the lineup invalid.
 */
export function tryReplaceOrInsertInSlot(
  currentSlots: Nba10LineupSlots,
  incoming: Nba10Player,
  targetSlotId: Nba10SlotId
): { ok: true; nextSlots: Nba10LineupSlots; displaced: Nba10Player | null; rearranged: boolean } | { ok: false; reason: string } {
  // Reject duplicates already occupying another slot.
  for (const slotId of NBA10_SLOT_IDS) {
    if (slotId === targetSlotId) continue;
    if (currentSlots[slotId]?.player_id === incoming.player_id) {
      return { ok: false, reason: `${incoming.player_name} is already in your lineup.` };
    }
  }

  const displaced = currentSlots[targetSlotId];

  if (isPlayerEligibleForSlot(incoming, targetSlotId)) {
    const nextSlots = cloneNba10Lineup(currentSlots);
    nextSlots[targetSlotId] = incoming;
    return { ok: true, nextSlots, displaced, rearranged: false };
  }

  // Try automatic compatible repositioning via exact bipartite matching.
  const others = NBA10_SLOT_IDS
    .filter((id) => id !== targetSlotId)
    .map((id) => currentSlots[id])
    .filter((p): p is Nba10Player => p !== null);

  const solved = findValidNba10Assignment([...others, incoming]);
  if (!solved) {
    const slotDef = NBA10_SLOT_BY_ID[targetSlotId];
    return {
      ok: false,
      reason: `${incoming.player_name} (${incoming.eligible_positions.join('/')}) is incompatible with ${slotDef.shortLabel} (${slotDef.eligiblePositions.join('/')}).`,
    };
  }
  return { ok: true, nextSlots: solved, displaced, rearranged: true };
}

/**
 * Returns true if `incoming` can legally replace at least one slot (or fill an empty slot),
 * either directly or via exact repositioning.
 */
export function findReplaceableSlotIds(
  currentSlots: Nba10LineupSlots,
  incoming: Nba10Player
): Nba10SlotId[] {
  const result: Nba10SlotId[] = [];
  for (const slotId of NBA10_SLOT_IDS) {
    if (tryReplaceOrInsertInSlot(currentSlots, incoming, slotId).ok) {
      result.push(slotId);
    }
  }
  return result;
}

/**
 * Swaps two slots inside the lineup, validating position compatibility on both sides.
 */
export function trySwapNba10Slots(
  currentSlots: Nba10LineupSlots,
  fromSlot: Nba10SlotId,
  toSlot: Nba10SlotId
): { ok: true; nextSlots: Nba10LineupSlots } | { ok: false; reason: string } {
  if (fromSlot === toSlot) return { ok: true, nextSlots: cloneNba10Lineup(currentSlots) };
  const pFrom = currentSlots[fromSlot];
  const pTo = currentSlots[toSlot];
  if (!pFrom && !pTo) {
    return { ok: false, reason: 'Both slots are empty.' };
  }
  if (pFrom && !isPlayerEligibleForSlot(pFrom, toSlot)) {
    const slotDef = NBA10_SLOT_BY_ID[toSlot];
    return {
      ok: false,
      reason: `${pFrom.player_name} (${pFrom.eligible_positions.join('/')}) cannot play ${slotDef.shortLabel}.`,
    };
  }
  if (pTo && !isPlayerEligibleForSlot(pTo, fromSlot)) {
    const slotDef = NBA10_SLOT_BY_ID[fromSlot];
    return {
      ok: false,
      reason: `${pTo.player_name} (${pTo.eligible_positions.join('/')}) cannot play ${slotDef.shortLabel}.`,
    };
  }
  const nextSlots = cloneNba10Lineup(currentSlots);
  nextSlots[toSlot] = pFrom;
  nextSlots[fromSlot] = pTo;
  return { ok: true, nextSlots };
}

/**
 * Builds a guaranteed valid random 10-player starting lineup using exact matching,
 * avoiding any player IDs listed in `excludedIds`.
 */
export function buildRandomValidNba10Lineup(
  activePool: readonly Nba10Player[],
  excludedIds: ReadonlySet<string>,
  rng: () => number = Math.random
): { slots: Nba10LineupSlots; pickedIds: string[] } | null {
  const available = activePool.filter((p) => p.is_active && !excludedIds.has(p.player_id));
  if (available.length < NBA10_LINEUP_SIZE) return null;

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

  // Weighted-random draw favoring a balanced mix of Bronze/Silver/Gold/Elite
  // while guaranteeing at least one Center and enough Guards/Forwards.
  for (let attempt = 0; attempt < 25; attempt++) {
    const used = new Set<string>();
    const picked: Nba10Player[] = [];
    const pool = shuffle(available);

    const pickOne = (pred: (p: Nba10Player) => boolean): boolean => {
      const idx = pool.findIndex((p) => !used.has(p.player_id) && pred(p));
      if (idx < 0) return false;
      const p = pool[idx];
      used.add(p.player_id);
      picked.push(p);
      return true;
    };

    // Prefer non-Elite starters early so target scores (85 / 100) take real gameplay to reach.
    const lowMidPool = (p: Nba10Player) => p.rarity !== 'ELITE';

    const ok =
      pickOne((p) => p.eligible_positions.includes('C') && lowMidPool(p)) &&
      pickOne((p) => p.eligible_positions.includes('PG') && lowMidPool(p)) &&
      pickOne((p) => p.eligible_positions.includes('SG') && lowMidPool(p)) &&
      pickOne((p) => (p.eligible_positions.includes('PG') || p.eligible_positions.includes('SG')) && lowMidPool(p)) &&
      pickOne((p) => p.eligible_positions.includes('SF') && lowMidPool(p)) &&
      pickOne((p) => p.eligible_positions.includes('PF') && lowMidPool(p)) &&
      pickOne((p) => (p.eligible_positions.includes('SF') || p.eligible_positions.includes('PF')) && lowMidPool(p));

    if (ok) {
      while (picked.length < NBA10_LINEUP_SIZE) {
        const allowElite = picked.filter((x) => x.rarity === 'ELITE').length < 1;
        if (!pickOne((p) => (allowElite ? true : lowMidPool(p)))) {
          if (!pickOne(() => true)) break;
        }
      }
      if (picked.length === NBA10_LINEUP_SIZE) {
        const solved = findValidNba10Assignment(picked);
        if (solved) {
          return { slots: solved, pickedIds: picked.map((p) => p.player_id) };
        }
      }
    }
  }

  // Final deterministic fallback allowing any active players
  const pool = shuffle(available);
  const byPos = (pos: string) => pool.filter((p) => p.eligible_positions.includes(pos as Nba10Player['primary_position']));
  const picked: Nba10Player[] = [];
  const used = new Set<string>();
  const addFrom = (list: Nba10Player[]) => {
    const p = list.find((x) => !used.has(x.player_id));
    if (p) {
      used.add(p.player_id);
      picked.push(p);
    }
  };
  addFrom(byPos('C'));
  addFrom(byPos('PG'));
  addFrom(byPos('SG'));
  addFrom(byPos('SF'));
  addFrom(byPos('PF'));
  addFrom([...byPos('PG'), ...byPos('SG')]);
  addFrom([...byPos('SF'), ...byPos('PF')]);
  for (const p of pool) {
    if (picked.length >= NBA10_LINEUP_SIZE) break;
    if (!used.has(p.player_id)) {
      used.add(p.player_id);
      picked.push(p);
    }
  }
  const solved = findValidNba10Assignment(picked);
  return solved ? { slots: solved, pickedIds: picked.map((p) => p.player_id) } : null;
}

/**
 * Evaluates all 8 NBA Power Cards strictly according to match rules.
 */
export function evaluateNba10PowerCards(
  slots: Nba10LineupSlots,
  activatedPowerIds: readonly Nba10PowerCardId[],
  designatedAllStarSeason = NBA10_DESIGNATED_ALL_STAR_SEASON
): Nba10PowerCardStatus[] {
  const activatedSet = new Set<Nba10PowerCardId>(activatedPowerIds);

  const allStarSlots: Nba10SlotId[] = [];
  const eastSlots: Nba10SlotId[] = [];
  const westSlots: Nba10SlotId[] = [];
  const goldSlots: Nba10SlotId[] = [];
  const eliteSlots: Nba10SlotId[] = [];
  const eliteBackcourtSlots: Nba10SlotId[] = [];
  const eliteFrontcourtSlots: Nba10SlotId[] = [];
  const activeSlotsByFranchise = new Map<string, Nba10SlotId[]>();
  const activeFranchises = new Set<string>();
  const activeSlots: Nba10SlotId[] = [];

  for (const slotId of NBA10_SLOT_IDS) {
    const p = slots[slotId];
    if (!p) continue;

    if (p.is_active && !p.is_legend) {
      activeSlots.push(slotId);
      if (p.all_star_seasons.includes(designatedAllStarSeason)) {
        allStarSlots.push(slotId);
      }
      if (p.conference === 'EAST') eastSlots.push(slotId);
      if (p.conference === 'WEST') westSlots.push(slotId);
      if (p.franchise_id) {
        activeFranchises.add(p.franchise_id);
        const list = activeSlotsByFranchise.get(p.franchise_id) ?? [];
        list.push(slotId);
        activeSlotsByFranchise.set(p.franchise_id, list);
      }
    }

    if (p.rarity === 'GOLD') {
      goldSlots.push(slotId);
    }

    // Legends NEVER count as Elite!
    if (p.rarity === 'ELITE' && !p.is_legend) {
      eliteSlots.push(slotId);
      if (p.eligible_positions.includes('PG') || p.eligible_positions.includes('SG')) {
        eliteBackcourtSlots.push(slotId);
      }
      if (
        p.eligible_positions.includes('SF') ||
        p.eligible_positions.includes('PF') ||
        p.eligible_positions.includes('C')
      ) {
        eliteFrontcourtSlots.push(slotId);
      }
    }
  }

  let bestFranchiseCount = 0;
  let bestFranchiseSlots: Nba10SlotId[] = [];
  const qualifyingFranchiseIds: string[] = [];
  for (const [fId, fSlots] of activeSlotsByFranchise.entries()) {
    if (fSlots.length >= 3) qualifyingFranchiseIds.push(fId);
    if (fSlots.length > bestFranchiseCount) {
      bestFranchiseCount = fSlots.length;
      bestFranchiseSlots = fSlots;
    }
  }

  const resolveState = (id: Nba10PowerCardId, current: number, target: number) => {
    if (activatedSet.has(id)) return 'ACTIVATED' as const;
    if (current >= target) return 'READY' as const;
    if (current > 0) return 'IN_PROGRESS' as const;
    return 'LOCKED' as const;
  };

  return NBA10_POWER_CARDS.map((def): Nba10PowerCardStatus => {
    const alreadyUsed = activatedSet.has(def.id);

    switch (def.id) {
      case 'ALL_STARS': {
        const current = allStarSlots.length;
        const state = resolveState(def.id, current, def.targetCount);
        return {
          id: def.id,
          state,
          current: Math.min(current, def.targetCount),
          target: def.targetCount,
          progressLabel: `${current}/${def.targetCount}`,
          qualifyingSlotIds: allStarSlots,
          canActivate: !alreadyUsed && current >= def.targetCount,
        };
      }
      case 'CONFERENCE': {
        const east = eastSlots.length;
        const west = westSlots.length;
        const best = Math.max(east, west);
        const state = resolveState(def.id, best, def.targetCount);
        return {
          id: def.id,
          state,
          current: Math.min(best, def.targetCount),
          target: def.targetCount,
          progressLabel: `East ${east}/7 | West ${west}/7`,
          eastCount: east,
          westCount: west,
          qualifyingSlotIds: east >= west ? eastSlots : westSlots,
          canActivate: !alreadyUsed && best >= def.targetCount,
        };
      }
      case 'CLUBSIDE': {
        const state = resolveState(def.id, bestFranchiseCount, def.targetCount);
        return {
          id: def.id,
          state,
          current: Math.min(bestFranchiseCount, def.targetCount),
          target: def.targetCount,
          progressLabel: `${bestFranchiseCount}/${def.targetCount}`,
          qualifyingSlotIds: bestFranchiseSlots,
          qualifyingFranchiseIds,
          canActivate: !alreadyUsed && qualifyingFranchiseIds.length > 0,
        };
      }
      case 'GOLDEN_HOOPS': {
        const current = goldSlots.length;
        const state = resolveState(def.id, current, def.targetCount);
        return {
          id: def.id,
          state,
          current: Math.min(current, def.targetCount),
          target: def.targetCount,
          progressLabel: `${current}/${def.targetCount}`,
          qualifyingSlotIds: goldSlots,
          canActivate: !alreadyUsed && current >= def.targetCount,
        };
      }
      case 'ELITEMAN': {
        const current = eliteSlots.length;
        const state = resolveState(def.id, current, def.targetCount);
        return {
          id: def.id,
          state,
          current: Math.min(current, def.targetCount),
          target: def.targetCount,
          progressLabel: `${current}/${def.targetCount}`,
          qualifyingSlotIds: eliteSlots,
          canActivate: !alreadyUsed && current >= def.targetCount,
        };
      }
      case 'BACKCOURT_KINGS': {
        const current = eliteBackcourtSlots.length;
        const state = resolveState(def.id, current, def.targetCount);
        return {
          id: def.id,
          state,
          current: Math.min(current, def.targetCount),
          target: def.targetCount,
          progressLabel: `${current}/${def.targetCount}`,
          qualifyingSlotIds: eliteBackcourtSlots,
          canActivate: !alreadyUsed && current >= def.targetCount,
        };
      }
      case 'FRONTCOURT_FORCE': {
        const current = eliteFrontcourtSlots.length;
        const state = resolveState(def.id, current, def.targetCount);
        return {
          id: def.id,
          state,
          current: Math.min(current, def.targetCount),
          target: def.targetCount,
          progressLabel: `${current}/${def.targetCount}`,
          qualifyingSlotIds: eliteFrontcourtSlots,
          canActivate: !alreadyUsed && current >= def.targetCount,
        };
      }
      case 'FRANCHISE_TOUR': {
        const filledAllActive = activeSlots.length === NBA10_LINEUP_SIZE;
        const uniqueCount = activeFranchises.size;
        const current = uniqueCount;
        const ready = filledAllActive && uniqueCount === NBA10_LINEUP_SIZE;
        const state = alreadyUsed
          ? 'ACTIVATED'
          : ready
          ? 'READY'
          : current > 0
          ? 'IN_PROGRESS'
          : 'LOCKED';
        return {
          id: def.id,
          state,
          current: Math.min(current, def.targetCount),
          target: def.targetCount,
          progressLabel: `${uniqueCount}/${def.targetCount}`,
          distinctFranchiseCount: uniqueCount,
          qualifyingSlotIds: activeSlots,
          canActivate: !alreadyUsed && ready,
        };
      }
    }
  });
}

/**
 * Computes exact squad score breakdown:
 * Total = Base Points (each unique player once) + Activated Bonus Power Cards + Extra Match Bonuses.
 */
export function calculateNba10Score(
  slots: Nba10LineupSlots,
  activatedPowerIds: readonly Nba10PowerCardId[],
  hotPlayer: Nba10Player | null,
  targetScore: number,
  extraBonusPoints = 0
): Nba10ScoreBreakdown {
  const validation = validateNba10Lineup(slots);
  const seenIds = new Set<string>();
  let basePoints = 0;

  const hotTeammateSlotIds: Nba10SlotId[] = [];
  const hotFranchiseId = hotPlayer?.franchise_id ?? null;

  for (const slotId of NBA10_SLOT_IDS) {
    const p = slots[slotId];
    if (!p) continue;
    // Never double-count base points for a duplicate ID.
    if (!seenIds.has(p.player_id)) {
      seenIds.add(p.player_id);
      basePoints += p.base_points;
    }
    // Hot Player does NOT count toward their own teammate requirement.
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
  const activatedBonusPowerIds: Nba10PowerCardId[] = [];
  const activatedTradePowerIds: Nba10PowerCardId[] = [];
  let powerBonusPoints = 0;

  for (const pid of uniqueActivated) {
    const def = NBA10_POWER_CARD_BY_ID[pid];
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
  const hotRequirementMet = hotTeammateCount >= NBA10_HOT_TEAMMATES_REQUIRED;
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
