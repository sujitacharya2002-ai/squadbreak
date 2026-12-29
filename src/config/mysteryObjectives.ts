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
    requirement: 'Have 2 bonus power cards active simultaneously',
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
  const passed = params.revealed && current >= def.target;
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

/**
 * Mystery Mode end-of-match penalties:
 * -20 if Hot Player was never revealed; otherwise -10 if fewer than 3 Hot Teammates.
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
  const missingTm = params.missingTeammatesPenalty ?? 10;
  if (!params.hotPlayerRevealed) {
    return { penaltyPoints: unrevealed, unrevealedPenaltyPoints: unrevealed, missingTeammatesPenaltyPoints: 0 };
  }
  if (params.hotTeammateCount < req) {
    return { penaltyPoints: missingTm, unrevealedPenaltyPoints: 0, missingTeammatesPenaltyPoints: missingTm };
  }
  return { penaltyPoints: 0, unrevealedPenaltyPoints: 0, missingTeammatesPenaltyPoints: 0 };
}
