export type MysteryFinalObjectiveId =
  | 'GOLDEN_TOUCH'
  | 'POWER_PLAY'
  | 'FRESH_BLOOD'
  | 'HIGHRATE';

export type MysteryObjectiveDifficulty = 'Easy' | 'Medium' | 'Hard' | 'Very Hard';

export interface MysteryFinalObjectiveDef {
  id: MysteryFinalObjectiveId;
  name: string;
  requirement: string;
  difficulty: MysteryObjectiveDifficulty;
  target: number;
}

export const MYSTERY_FINAL_OBJECTIVES: readonly MysteryFinalObjectiveDef[] = [
  {
    id: 'GOLDEN_TOUCH',
    name: 'Golden Touch',
    requirement: 'Have 5 Gold players',
    difficulty: 'Medium',
    target: 5,
  },
  {
    id: 'POWER_PLAY',
    name: 'Power Play',
    requirement: 'Have 2 bonus power cards active',
    difficulty: 'Hard',
    target: 2,
  },
  {
    id: 'FRESH_BLOOD',
    name: 'Fresh Blood',
    requirement: 'Replace 5 different existing players',
    difficulty: 'Easy',
    target: 5,
  },
  {
    id: 'HIGHRATE',
    name: 'Highrate',
    requirement: 'Achieve 85+ squad points',
    difficulty: 'Very Hard',
    target: 85,
  },
] as const;

export const MYSTERY_FINAL_OBJECTIVE_BY_ID: Record<MysteryFinalObjectiveId, MysteryFinalObjectiveDef> =
  MYSTERY_FINAL_OBJECTIVES.reduce((acc, obj) => {
    acc[obj.id] = obj;
    return acc;
  }, {} as Record<MysteryFinalObjectiveId, MysteryFinalObjectiveDef>);

export const MYSTERY_FINAL_OBJECTIVE_IDS: readonly MysteryFinalObjectiveId[] =
  MYSTERY_FINAL_OBJECTIVES.map((o) => o.id);

export function pickRandomMysteryFinalObjectiveId(rng: () => number = Math.random): MysteryFinalObjectiveId {
  const idx = Math.floor(rng() * MYSTERY_FINAL_OBJECTIVES.length);
  return MYSTERY_FINAL_OBJECTIVES[Math.min(MYSTERY_FINAL_OBJECTIVES.length - 1, Math.max(0, idx))].id;
}

export interface MysteryFinalObjectiveStatus {
  id: MysteryFinalObjectiveId;
  name: string;
  requirement: string;
  difficulty: MysteryObjectiveDifficulty;
  revealed: boolean;
  current: number;
  target: number;
  passed: boolean;
}

export function evaluateMysteryFinalObjective(params: {
  id: MysteryFinalObjectiveId;
  revealed: boolean;
  /** Final objective only counts while the squad still has its 3 Hot teammates. */
  hasTeammates: boolean;
  goldCount: number;
  activeBonusPowerCount: number;
  replacedExistingCount: number;
  squadPoints: number;
}): MysteryFinalObjectiveStatus {
  const def = MYSTERY_FINAL_OBJECTIVE_BY_ID[params.id];
  let current = 0;
  switch (params.id) {
    case 'GOLDEN_TOUCH':
      current = params.goldCount;
      break;
    case 'POWER_PLAY':
      current = params.activeBonusPowerCount;
      break;
    case 'FRESH_BLOOD':
      current = params.replacedExistingCount;
      break;
    case 'HIGHRATE':
      current = params.squadPoints;
      break;
  }
  const passed = params.revealed && params.hasTeammates && current >= def.target;
  return {
    id: def.id,
    name: def.name,
    requirement: def.requirement,
    difficulty: def.difficulty,
    revealed: params.revealed,
    current,
    target: def.target,
    passed,
  };
}

export const MYSTERY_GOLD_TARGET = 5;
export const MYSTERY_TEAMMATE_TARGET = 3;

export type MysteryStepId = 'GOLD' | 'TEAMMATES' | 'FINAL' | 'WHISTLE';

export interface MysteryStep {
  id: MysteryStepId;
  title: string;
  hint: string;
  /** Short progress for the whistle button. */
  shortLabel: string;
  current: number;
  target: number;
}

/** The one objective a player is working on now: 5 Gold, then 3 Hot teammates, then the final objective. */
export function getMysteryStep(params: {
  hotPlayerRevealed: boolean;
  goldPlusCount: number;
  hotTeammateCount: number;
  finalObjective: MysteryFinalObjectiveStatus | null;
}): MysteryStep {
  const { finalObjective: goal } = params;
  if (!params.hotPlayerRevealed) {
    return {
      id: 'GOLD',
      title: `Collect ${MYSTERY_GOLD_TARGET} Gold players`,
      hint: 'Elite, Legend count',
      shortLabel: `${params.goldPlusCount}/${MYSTERY_GOLD_TARGET} GOLD`,
      current: params.goldPlusCount,
      target: MYSTERY_GOLD_TARGET,
    };
  }
  if (params.hotTeammateCount < MYSTERY_TEAMMATE_TARGET || !goal?.revealed) {
    return {
      id: 'TEAMMATES',
      title: `Collect ${MYSTERY_TEAMMATE_TARGET} Hot teammates`,
      hint: 'Next: final objective',
      shortLabel: `${params.hotTeammateCount}/${MYSTERY_TEAMMATE_TARGET} TEAMMATES`,
      current: params.hotTeammateCount,
      target: MYSTERY_TEAMMATE_TARGET,
    };
  }
  if (!goal.passed) {
    return {
      id: 'FINAL',
      title: goal.requirement,
      hint: goal.id === 'GOLDEN_TOUCH' ? 'Only Gold rank counts' : 'Keep all 3 teammates',
      shortLabel: `${goal.name} ${goal.current}/${goal.target}`,
      current: goal.current,
      target: goal.target,
    };
  }
  return {
    id: 'WHISTLE',
    title: 'Blow the final whistle',
    hint: 'Keep all 3 teammates',
    shortLabel: 'READY',
    current: 1,
    target: 1,
  };
}

/**
 * Mystery Mode end-of-match penalties:
 * -20 if Hot Player was never revealed; otherwise -20 if fewer than 3 Hot Teammates.
 */
export function computeMysteryPenalty(params: {
  hotPlayerRevealed: boolean;
  hotTeammateCount: number;
  requiredTeammates?: number;
  unrevealedPenalty?: number;
  missingTeammatesPenalty?: number;
}): {
  penaltyPoints: number;
  unrevealedPenaltyPoints: number;
  missingTeammatesPenaltyPoints: number;
} {
  const req = params.requiredTeammates ?? 3;
  const unrevealed = params.unrevealedPenalty ?? 20;
  const missingTm = params.missingTeammatesPenalty ?? 20;
  if (!params.hotPlayerRevealed) {
    return { penaltyPoints: unrevealed, unrevealedPenaltyPoints: unrevealed, missingTeammatesPenaltyPoints: 0 };
  }
  if (params.hotTeammateCount < req) {
    return { penaltyPoints: missingTm, unrevealedPenaltyPoints: 0, missingTeammatesPenaltyPoints: missingTm };
  }
  return { penaltyPoints: 0, unrevealedPenaltyPoints: 0, missingTeammatesPenaltyPoints: 0 };
}
