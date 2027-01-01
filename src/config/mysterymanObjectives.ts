import type { FormationSpec, PlayerCard, Position } from '../data/gddData.ts';
import { getCardRarityKey, isLegendCard, isSpecialPlayerTeammate } from '../data/playerMetadata.ts';

export type MysterymanObjectiveId =
  | 'SUPER_ATTACK'
  | 'GREAT_WALL'
  | 'CONTROLLER'
  | 'HIGH_RATE'
  | 'POWER_PLAY'
  | 'SAFE_HANDS'
  | 'FRESH_LEGS'
  | 'BALANCE_SQUAD';

export type MysterymanStatus =
  | 'LOCKED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'VICTORY_QUALIFIED'
  | 'QUALIFICATION_LOST';

export interface MysterymanObjectiveDef {
  id: MysterymanObjectiveId;
  code: string;
  name: string;
  demandQuote: string;
  requirement: string;
  shortRequirement: string;
}

export const MYSTERYMAN_TEAMMATE_TARGET = 3;
export const MYSTERYMAN_HIGH_RATE_TARGET = 85;
export const MYSTERYMAN_POWER_PLAY_TARGET = 2;
export const MYSTERYMAN_FRESH_LEGS_TARGET = 3;
export const MYSTERYMAN_BALANCE_TARGET = {
  silver: 4,
  gold: 5,
  elite: 2,
} as const;

export const MYSTERYMAN_OBJECTIVES: readonly MysterymanObjectiveDef[] = [
  {
    id: 'SUPER_ATTACK',
    code: '01',
    name: 'SuperAttack',
    demandQuote: 'I want a lethal attacking unit, not just one superstar.',
    requirement: 'At least 1 Elite+ attacker, and every other attacker Gold or higher.',
    shortRequirement: '1+ Elite+ ATK · All ATK Gold+',
  },
  {
    id: 'GREAT_WALL',
    code: '02',
    name: 'GreatWall',
    demandQuote: 'Build me a defence nobody can break.',
    requirement: 'Every defender in your active XI must be Gold, Elite, or Legend.',
    shortRequirement: 'All DEF Gold+',
  },
  {
    id: 'CONTROLLER',
    code: '03',
    name: 'Controller',
    demandQuote: 'I want complete control of the midfield.',
    requirement: 'Every midfielder in your active XI must be Gold, Elite, or Legend.',
    shortRequirement: 'All MID Gold+',
  },
  {
    id: 'HIGH_RATE',
    code: '04',
    name: 'HighRate',
    demandQuote: 'Build me a championship-worthy squad.',
    requirement: 'Reach and maintain at least 85 total squad points.',
    shortRequirement: '85+ total points',
  },
  {
    id: 'POWER_PLAY',
    code: '05',
    name: 'PowerPlay',
    demandQuote: 'Show me what this squad can achieve together.',
    requirement: 'Keep at least 2 bonus power cards active simultaneously.',
    shortRequirement: '2+ active bonus powers',
  },
  {
    id: 'SAFE_HANDS',
    code: '06',
    name: 'SafeHands',
    demandQuote: 'I need a goalkeeper I can trust.',
    requirement: 'Have an Elite or Legend goalkeeper in your active XI.',
    shortRequirement: 'Elite+ GK',
  },
  {
    id: 'FRESH_LEGS',
    code: '07',
    name: 'FreshLegs',
    demandQuote: 'This squad needs fresh blood. Bring me three new players.',
    requirement: 'Replace 3 distinct lineup positions with new players after unlock.',
    shortRequirement: '3 new replacements',
  },
  {
    id: 'BALANCE_SQUAD',
    code: '08',
    name: 'BalanceSquad',
    demandQuote: 'Build me a perfectly balanced football squad.',
    requirement: '4 Silver, 5 Gold, and 2 Elite (Legends fill any missing tier).',
    shortRequirement: '4S · 5G · 2E (L fills)',
  },
] as const;

export const MYSTERYMAN_OBJECTIVE_BY_ID: Record<MysterymanObjectiveId, MysterymanObjectiveDef> =
  MYSTERYMAN_OBJECTIVES.reduce((acc, def) => {
    acc[def.id] = def;
    return acc;
  }, {} as Record<MysterymanObjectiveId, MysterymanObjectiveDef>);

export const MYSTERYMAN_STATUS_LABELS: Record<MysterymanStatus, string> = {
  LOCKED: 'Locked',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
  VICTORY_QUALIFIED: 'Victory Qualified',
  QUALIFICATION_LOST: 'Qualification Lost',
};

export interface MysterymanObjectiveSnapshot {
  revealed: boolean;
  status: MysterymanStatus;
  statusLabel: string;
  id?: MysterymanObjectiveId;
  name?: string;
  demandQuote?: string;
  requirement?: string;
  shortRequirement?: string;
  progressText: string;
  current: number;
  target: number;
  objectiveCompleted: boolean;
  hotTeammatesCount: number;
  hotTeammatesTarget: number;
  squadPoints: number;
  qualified: boolean;
  qualifiedSince: number | null;
  snatchProtected: boolean;
  /** Optional tier detail for BalanceSquad when revealed */
  balanceDetail?: {
    silver: number;
    gold: number;
    elite: number;
    legend: number;
    bronze: number;
    allocatedSilver: number;
    allocatedGold: number;
    allocatedElite: number;
  };
}

export type TierBucket = 'BRONZE' | 'SILVER' | 'GOLD' | 'ELITE' | 'LEGEND';

export function getMysterymanTierBucket(card: PlayerCard | null | undefined): TierBucket {
  if (!card) return 'BRONZE';
  if (isLegendCard(card)) return 'LEGEND';
  const r = getCardRarityKey(card);
  if (r === 'LEGEND') return 'LEGEND';
  if (r === 'ELITE') return 'ELITE';
  if (r === 'GOLD') return 'GOLD';
  if (r === 'SILVER') return 'SILVER';
  return 'BRONZE';
}

export function getMysterymanTierPoints(tier: TierBucket): number {
  switch (tier) {
    case 'LEGEND':
      return 10;
    case 'ELITE':
      return 7;
    case 'GOLD':
      return 5;
    case 'SILVER':
      return 3;
    default:
      return 1;
  }
}

export function isGoldOrHigher(card: PlayerCard | null | undefined): boolean {
  if (!card) return false;
  const t = getMysterymanTierBucket(card);
  return t === 'GOLD' || t === 'ELITE' || t === 'LEGEND';
}

export function isEliteOrHigher(card: PlayerCard | null | undefined): boolean {
  if (!card) return false;
  const t = getMysterymanTierBucket(card);
  return t === 'ELITE' || t === 'LEGEND';
}

function getSlotsForPosition(
  pitchSlots: Record<string, PlayerCard | null>,
  formation: FormationSpec,
  pos: Position
): Array<PlayerCard | null> {
  const count = formation.slots[pos] ?? 0;
  const out: Array<PlayerCard | null> = [];
  for (let i = 0; i < count; i++) {
    out.push(pitchSlots[`${pos}-${i}`] ?? null);
  }
  return out;
}

/** Counts distinct lineup positions holding a genuinely new player compared to the unlock snapshot. */
export function countFreshLegsReplacements(
  pitchSlots: Record<string, PlayerCard | null>,
  unlockSnapshot: Record<string, string> | null | undefined
): number {
  if (!unlockSnapshot) return 0;
  const snapshotIds = new Set(Object.values(unlockSnapshot).filter(Boolean));
  let replaced = 0;
  for (const [slotKey, originalAthleteId] of Object.entries(unlockSnapshot)) {
    const current = pitchSlots[slotKey];
    if (!current || !originalAthleteId) continue;
    // Restoring original player removes progress; rearranging existing players never qualifies.
    if (current.athleteId !== originalAthleteId && !snapshotIds.has(current.athleteId)) {
      replaced++;
    }
  }
  return replaced;
}

/** Evaluates BalanceSquad (4 Silver, 5 Gold, 2 Elite; Legends auto-fill missing tiers without double counting). */
export function evaluateBalanceSquad(pitchSlots: Record<string, PlayerCard | null>) {
  let bronze = 0;
  let silver = 0;
  let gold = 0;
  let elite = 0;
  let legend = 0;
  let totalCards = 0;

  for (const card of Object.values(pitchSlots)) {
    if (!card) continue;
    totalCards++;
    const bucket = getMysterymanTierBucket(card);
    if (bucket === 'LEGEND') legend++;
    else if (bucket === 'ELITE') elite++;
    else if (bucket === 'GOLD') gold++;
    else if (bucket === 'SILVER') silver++;
    else bronze++;
  }

  let availLegend = legend;
  const takeFor = (cur: number, target: number) => {
    const capped = Math.min(cur, target);
    const missing = Math.max(0, target - capped);
    const used = Math.min(missing, availLegend);
    availLegend -= used;
    return capped + used;
  };

  // Allocate Legends greedily to missing Elite -> Gold -> Silver slots (order doesn't change total feasibility).
  const allocatedElite = takeFor(elite, MYSTERYMAN_BALANCE_TARGET.elite);
  const allocatedGold = takeFor(gold, MYSTERYMAN_BALANCE_TARGET.gold);
  const allocatedSilver = takeFor(silver, MYSTERYMAN_BALANCE_TARGET.silver);

  const needSilver = Math.max(0, MYSTERYMAN_BALANCE_TARGET.silver - silver);
  const needGold = Math.max(0, MYSTERYMAN_BALANCE_TARGET.gold - gold);
  const needElite = Math.max(0, MYSTERYMAN_BALANCE_TARGET.elite - elite);

  const valid =
    totalCards === 11 &&
    bronze === 0 &&
    silver <= MYSTERYMAN_BALANCE_TARGET.silver &&
    gold <= MYSTERYMAN_BALANCE_TARGET.gold &&
    elite <= MYSTERYMAN_BALANCE_TARGET.elite &&
    needSilver + needGold + needElite <= legend;

  const matchedSlots = allocatedSilver + allocatedGold + allocatedElite;
  return {
    valid,
    totalCards,
    bronze,
    silver,
    gold,
    elite,
    legend,
    allocatedSilver,
    allocatedGold,
    allocatedElite,
    matchedSlots,
    targetSlots: 11,
    progressText:
      legend > 0
        ? `${allocatedSilver}/4 Silver, ${allocatedGold}/5 Gold, ${allocatedElite}/2 Elite (${legend}L flex)`
        : `${silver}/4 Silver, ${gold}/5 Gold, ${elite}/2 Elite`,
  };
}

export function evaluateMysterymanObjective(params: {
  objectiveId: MysterymanObjectiveId | null | undefined;
  revealed: boolean;
  pitchSlots: Record<string, PlayerCard | null>;
  formation: FormationSpec;
  hotTeammatesCount: number;
  squadPoints: number;
  activeBonusPowerCount: number;
  unlockSnapshot?: Record<string, string> | null;
  everQualified: boolean;
  qualifiedSince: number | null;
}): MysterymanObjectiveSnapshot {
  const {
    objectiveId,
    revealed,
    pitchSlots,
    formation,
    hotTeammatesCount,
    squadPoints,
    activeBonusPowerCount,
    unlockSnapshot,
    everQualified,
    qualifiedSince,
  } = params;

  if (!revealed || !objectiveId) {
    return {
      revealed: false,
      status: 'LOCKED',
      statusLabel: MYSTERYMAN_STATUS_LABELS.LOCKED,
      progressText: `${Math.min(hotTeammatesCount, MYSTERYMAN_TEAMMATE_TARGET)}/${MYSTERYMAN_TEAMMATE_TARGET} Hot Teammates`,
      current: Math.min(hotTeammatesCount, MYSTERYMAN_TEAMMATE_TARGET),
      target: MYSTERYMAN_TEAMMATE_TARGET,
      objectiveCompleted: false,
      hotTeammatesCount,
      hotTeammatesTarget: MYSTERYMAN_TEAMMATE_TARGET,
      squadPoints,
      qualified: false,
      qualifiedSince: null,
      snatchProtected: false,
    };
  }

  const def = MYSTERYMAN_OBJECTIVE_BY_ID[objectiveId];
  let objectiveCompleted = false;
  let current = 0;
  let target = 1;
  let progressText = '';
  let balanceDetail: MysterymanObjectiveSnapshot['balanceDetail'];

  switch (objectiveId) {
    case 'SUPER_ATTACK': {
      const atkSlots = getSlotsForPosition(pitchSlots, formation, 'ATK');
      const reqCount = atkSlots.length;
      const elitePlus = atkSlots.filter((c) => isEliteOrHigher(c)).length;
      const goldPlus = atkSlots.filter((c) => isGoldOrHigher(c)).length;
      const hasAtLeastOneElite = elitePlus >= 1;
      objectiveCompleted = reqCount > 0 && hasAtLeastOneElite && goldPlus === reqCount;
      current = Math.min(1, elitePlus) + goldPlus;
      target = 1 + reqCount;
      progressText = `${Math.min(1, elitePlus)}/1 Elite+ attacker, ${goldPlus}/${reqCount} Gold+ attackers`;
      break;
    }
    case 'GREAT_WALL': {
      const defSlots = getSlotsForPosition(pitchSlots, formation, 'DEF');
      const reqCount = defSlots.length;
      const goldPlus = defSlots.filter((c) => isGoldOrHigher(c)).length;
      objectiveCompleted = reqCount > 0 && goldPlus === reqCount;
      current = goldPlus;
      target = reqCount;
      progressText = `${goldPlus}/${reqCount} Gold+ defenders`;
      break;
    }
    case 'CONTROLLER': {
      const midSlots = getSlotsForPosition(pitchSlots, formation, 'MID');
      const reqCount = midSlots.length;
      const goldPlus = midSlots.filter((c) => isGoldOrHigher(c)).length;
      objectiveCompleted = reqCount > 0 && goldPlus === reqCount;
      current = goldPlus;
      target = reqCount;
      progressText = `${goldPlus}/${reqCount} Gold+ midfielders`;
      break;
    }
    case 'HIGH_RATE': {
      current = squadPoints;
      target = MYSTERYMAN_HIGH_RATE_TARGET;
      objectiveCompleted = squadPoints >= MYSTERYMAN_HIGH_RATE_TARGET;
      progressText = `${squadPoints}/${MYSTERYMAN_HIGH_RATE_TARGET} points`;
      break;
    }
    case 'POWER_PLAY': {
      current = activeBonusPowerCount;
      target = MYSTERYMAN_POWER_PLAY_TARGET;
      objectiveCompleted = activeBonusPowerCount >= MYSTERYMAN_POWER_PLAY_TARGET;
      progressText = `${activeBonusPowerCount}/${MYSTERYMAN_POWER_PLAY_TARGET} active bonus power cards`;
      break;
    }
    case 'SAFE_HANDS': {
      const gkSlots = getSlotsForPosition(pitchSlots, formation, 'GK');
      const eliteGk = gkSlots.filter((c) => isEliteOrHigher(c)).length;
      current = Math.min(1, eliteGk);
      target = 1;
      objectiveCompleted = eliteGk >= 1;
      progressText = `${current}/1 Elite+ goalkeeper`;
      break;
    }
    case 'FRESH_LEGS': {
      const replaced = countFreshLegsReplacements(pitchSlots, unlockSnapshot);
      current = Math.min(MYSTERYMAN_FRESH_LEGS_TARGET, replaced);
      target = MYSTERYMAN_FRESH_LEGS_TARGET;
      objectiveCompleted = replaced >= MYSTERYMAN_FRESH_LEGS_TARGET;
      progressText = `${replaced}/${MYSTERYMAN_FRESH_LEGS_TARGET} new player replacements`;
      break;
    }
    case 'BALANCE_SQUAD': {
      const bal = evaluateBalanceSquad(pitchSlots);
      objectiveCompleted = bal.valid;
      current = bal.matchedSlots;
      target = bal.targetSlots;
      progressText = bal.progressText;
      balanceDetail = {
        silver: bal.silver,
        gold: bal.gold,
        elite: bal.elite,
        legend: bal.legend,
        bronze: bal.bronze,
        allocatedSilver: bal.allocatedSilver,
        allocatedGold: bal.allocatedGold,
        allocatedElite: bal.allocatedElite,
      };
      break;
    }
  }

  const hasTeammates = hotTeammatesCount >= MYSTERYMAN_TEAMMATE_TARGET;
  const qualified = hasTeammates && objectiveCompleted;
  let status: MysterymanStatus;
  if (qualified) {
    status = 'VICTORY_QUALIFIED';
  } else if (everQualified) {
    status = 'QUALIFICATION_LOST';
  } else if (objectiveCompleted && !hasTeammates) {
    status = 'COMPLETED';
  } else {
    status = 'IN_PROGRESS';
  }

  return {
    revealed: true,
    status,
    statusLabel: MYSTERYMAN_STATUS_LABELS[status],
    id: def.id,
    name: def.name,
    demandQuote: def.demandQuote,
    requirement: def.requirement,
    shortRequirement: def.shortRequirement,
    progressText,
    current,
    target,
    objectiveCompleted,
    hotTeammatesCount,
    hotTeammatesTarget: MYSTERYMAN_TEAMMATE_TARGET,
    squadPoints,
    qualified,
    qualifiedSince: qualified ? qualifiedSince : null,
    snatchProtected: true,
    balanceDetail,
  };
}

export interface MysterymanFeasibilityInput {
  pitchSlots: Record<string, PlayerCard | null>;
  formation: FormationSpec;
  specialCard: PlayerCard | null;
  /** Remaining unblocked cards in decks + open discard (not in any squad, not blocked). */
  availablePool: PlayerCard[];
  /** Number of tradeable Legend cards still reachable (optional conservative bonus). */
  availableLegendCount: number;
  /** Number of BONUS-category power cards not permanently sacrificed/exhausted. */
  achievableBonusPowerCount: number;
  /** Estimated max extra bonus points achievable from power cards & chemistry. */
  maxPotentialBonusPoints: number;
  /** Current total squad score (including active bonuses). */
  currentSquadPoints: number;
  /** Current active bonus power card count. */
  currentActiveBonusCount: number;
}

/**
 * Checks whether an objective is realistically achievable while keeping >= 3 Hot Teammates.
 * Invisible to managers; runs strictly on the server at the moment Mysteryman unlocks.
 */
function assessObjectiveFeasibility(
  id: MysterymanObjectiveId,
  input: MysterymanFeasibilityInput
): { feasible: boolean; alreadyComplete: boolean } {
  const { pitchSlots, formation, specialCard, availablePool, availableLegendCount } = input;

  const isMate = (c: PlayerCard | null | undefined) =>
    Boolean(c && specialCard && isSpecialPlayerTeammate(c, specialCard));

  const currentMates = Object.values(pitchSlots).filter((c) => isMate(c));
  const currentMateCount = currentMates.length;
  const poolMates = availablePool.filter((c) => isMate(c));

  const checkLineGoldPlus = (pos: Position, needOneElite: boolean) => {
    const slots = getSlotsForPosition(pitchSlots, formation, pos);
    const req = slots.length;
    const poolPos = availablePool.filter((c) => c.position === pos);

    // Count how many low-tier (Bronze/Silver) Hot Teammates sit in this line; they must be replaced with
    // either another Hot Teammate (if we wouldn't retain >= 3) or non-mate pool cards if we have spare mates.
    const lowCurrent = slots.filter((c) => !isGoldOrHigher(c));
    const lowMatesInLine = lowCurrent.filter((c) => isMate(c)).length;
    const spareMatesOutsideOrGood = currentMateCount - lowMatesInLine;
    const matesNeededFromPool = Math.max(0, MYSTERYMAN_TEAMMATE_TARGET - spareMatesOutsideOrGood);

    const goldPlusPool = poolPos.filter((c) => isGoldOrHigher(c));
    const goldPlusMatesInLinePool = goldPlusPool.filter((c) => isMate(c)).length;
    const goldPlusMatesAnyPool = poolMates.filter((c) => isGoldOrHigher(c)).length;

    const elitePlusCurrent = slots.filter((c) => isEliteOrHigher(c)).length;
    const elitePlusPool = poolPos.filter((c) => isEliteOrHigher(c)).length;

    // Can we fill every low slot in this line with Gold+ (counting Legends as available flex)?
    const hasEnoughUpgrades = goldPlusPool.length + Math.min(availableLegendCount, 2) >= lowCurrent.length;
    const canKeepMates =
      lowMatesInLine === 0 ||
      goldPlusMatesInLinePool >= Math.min(matesNeededFromPool, lowMatesInLine) ||
      goldPlusMatesAnyPool >= matesNeededFromPool;
    const hasElite = !needOneElite || elitePlusCurrent >= 1 || elitePlusPool + availableLegendCount >= 1;
    const alreadyComplete =
      lowCurrent.length === 0 && (!needOneElite || elitePlusCurrent >= 1);

    return { feasible: hasEnoughUpgrades && canKeepMates && hasElite, alreadyComplete };
  };

  switch (id) {
    case 'SUPER_ATTACK':
      return checkLineGoldPlus('ATK', true);
    case 'GREAT_WALL':
      return checkLineGoldPlus('DEF', false);
    case 'CONTROLLER':
      return checkLineGoldPlus('MID', false);
    case 'SAFE_HANDS': {
      const gkSlots = getSlotsForPosition(pitchSlots, formation, 'GK');
      const hasEliteGk = gkSlots.some((c) => isEliteOrHigher(c));
      if (hasEliteGk) return { feasible: true, alreadyComplete: true };
      const poolEliteGk = availablePool.filter((c) => c.position === 'GK' && isEliteOrHigher(c));
      const lowGkIsMate = gkSlots.some((c) => isMate(c));
      const spareMates = currentMateCount - (lowGkIsMate ? 1 : 0);
      const canKeepMates =
        spareMates >= MYSTERYMAN_TEAMMATE_TARGET ||
        poolMates.some((c) => c.position !== 'GK' || isEliteOrHigher(c));
      return {
        feasible: (poolEliteGk.length > 0 || availableLegendCount > 0) && canKeepMates,
        alreadyComplete: false,
      };
    }
    case 'POWER_PLAY': {
      return {
        feasible: input.achievableBonusPowerCount >= MYSTERYMAN_POWER_PLAY_TARGET,
        alreadyComplete: input.currentActiveBonusCount >= MYSTERYMAN_POWER_PLAY_TARGET,
      };
    }
    case 'FRESH_LEGS': {
      // Must have at least 3 distinct slots with a compatible replacement in the pool while keeping 3 mates.
      const entries = Object.entries(pitchSlots).filter(([, c]) => Boolean(c));
      let replaceableSlots = 0;
      const surplusMates = Math.max(0, currentMateCount - MYSTERYMAN_TEAMMATE_TARGET);
      let matesUsedForCount = 0;
      for (const [, card] of entries) {
        if (!card) continue;
        const posPool = availablePool.filter(
          (p) => p.position === card.position && p.athleteId !== card.athleteId
        );
        if (posPool.length === 0) continue;
        if (!isMate(card)) {
          replaceableSlots++;
        } else if (matesUsedForCount < surplusMates || posPool.some((p) => isMate(p))) {
          replaceableSlots++;
          matesUsedForCount++;
        }
      }
      return { feasible: replaceableSlots >= MYSTERYMAN_FRESH_LEGS_TARGET, alreadyComplete: false };
    }
    case 'HIGH_RATE': {
      if (input.currentSquadPoints >= MYSTERYMAN_HIGH_RATE_TARGET) {
        return { feasible: true, alreadyComplete: true };
      }
      // Estimate realistic max achievable squad score per position while keeping 3 Hot Teammates.
      let maxBase = 0;
      let keptMates = 0;
      const positions: Position[] = ['GK', 'DEF', 'MID', 'ATK'];
      for (const pos of positions) {
        const currentPos = getSlotsForPosition(pitchSlots, formation, pos)
          .filter((c): c is PlayerCard => Boolean(c));
        const poolPos = availablePool.filter((c) => c.position === pos);
        const combined = [...currentPos, ...poolPos].sort(
          (a, b) => getMysterymanTierPoints(getMysterymanTierBucket(b)) - getMysterymanTierPoints(getMysterymanTierBucket(a))
        );
        const top = combined.slice(0, formation.slots[pos] ?? 0);
        for (const c of top) {
          maxBase += getMysterymanTierPoints(getMysterymanTierBucket(c));
          if (isMate(c)) keptMates++;
        }
      }
      // Legend upside: each available Legend adds ~+3 pts over an Elite/Gold slot
      const legendBoost = Math.min(availableLegendCount, 2) * 3;
      const mateAdjust = keptMates >= MYSTERYMAN_TEAMMATE_TARGET ? 0 : -6;
      const maxPotentialScore = maxBase + legendBoost + input.maxPotentialBonusPoints + mateAdjust;
      return {
        feasible: maxPotentialScore >= MYSTERYMAN_HIGH_RATE_TARGET,
        alreadyComplete: false,
      };
    }
    case 'BALANCE_SQUAD': {
      const bal = evaluateBalanceSquad(pitchSlots);
      if (bal.valid) return { feasible: true, alreadyComplete: true };
      // Check total accessible Silver/Gold/Elite/Legend counts across own XI + remaining pool
      const ownByTier = { SILVER: bal.silver, GOLD: bal.gold, ELITE: bal.elite, LEGEND: bal.legend };
      const poolByTier = { SILVER: 0, GOLD: 0, ELITE: 0, LEGEND: availableLegendCount };
      for (const c of availablePool) {
        const b = getMysterymanTierBucket(c);
        if (b === 'SILVER') poolByTier.SILVER++;
        else if (b === 'GOLD') poolByTier.GOLD++;
        else if (b === 'ELITE') poolByTier.ELITE++;
        else if (b === 'LEGEND') poolByTier.LEGEND++;
      }
      const totalLegend = ownByTier.LEGEND + poolByTier.LEGEND;
      const missingS = Math.max(0, MYSTERYMAN_BALANCE_TARGET.silver - (ownByTier.SILVER + poolByTier.SILVER));
      const missingG = Math.max(0, MYSTERYMAN_BALANCE_TARGET.gold - (ownByTier.GOLD + poolByTier.GOLD));
      const missingE = Math.max(0, MYSTERYMAN_BALANCE_TARGET.elite - (ownByTier.ELITE + poolByTier.ELITE));
      const enoughTiers = missingS + missingG + missingE <= totalLegend;
      return { feasible: enoughTiers, alreadyComplete: false };
    }
  }
}

/**
 * Selects one feasible Mysteryman objective randomly.
 * Prefers feasible objectives that are NOT already completed when available.
 */
export function selectFeasibleMysterymanObjective(
  input: MysterymanFeasibilityInput,
  rng: () => number = Math.random
): MysterymanObjectiveId {
  const results = MYSTERYMAN_OBJECTIVES.map((def) => ({
    id: def.id,
    ...assessObjectiveFeasibility(def.id, input),
  }));
  const feasibleIncomplete = results.filter((r) => r.feasible && !r.alreadyComplete);
  const feasibleAll = results.filter((r) => r.feasible);
  const pool =
    feasibleIncomplete.length > 0
      ? feasibleIncomplete
      : feasibleAll.length > 0
      ? feasibleAll
      : results;
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
  return pool[idx].id;
}

export interface MysterymanRankingEntry {
  qualified: boolean;
  points: number;
  hotTeammates: number;
  qualifiedSince: number | null;
}

/**
 * Mystery Mode Winner & Leaderboard Priority:
 * 1. Victory qualification status (qualified always beats unqualified, regardless of points).
 * 2. Highest total squad points.
 * 3. Highest number of Hot Teammates.
 * 4. Earliest current uninterrupted victory qualification.
 */
export function compareMysterymanRankings(
  a: MysterymanRankingEntry,
  b: MysterymanRankingEntry
): number {
  if (a.qualified !== b.qualified) {
    return a.qualified ? -1 : 1;
  }
  if (b.points !== a.points) {
    return b.points - a.points;
  }
  if (b.hotTeammates !== a.hotTeammates) {
    return b.hotTeammates - a.hotTeammates;
  }
  if (a.qualified && b.qualified) {
    const aTime = a.qualifiedSince ?? Number.MAX_SAFE_INTEGER;
    const bTime = b.qualifiedSince ?? Number.MAX_SAFE_INTEGER;
    if (aTime !== bTime) {
      return aTime - bTime;
    }
  }
  return 0;
}

export function captureSquadAthleteSnapshot(
  pitchSlots: Record<string, PlayerCard | null>
): Record<string, string> {
  const snap: Record<string, string> = {};
  for (const [slotKey, card] of Object.entries(pitchSlots)) {
    if (card) {
      snap[slotKey] = card.athleteId;
    }
  }
  return snap;
}
