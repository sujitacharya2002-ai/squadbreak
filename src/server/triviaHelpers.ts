import {
  type FormationSpec,
  type LeagueName,
  type PlayerCard,
  type Position,
} from '../data/gddData.ts';
import {
  getCardRarityKey,
  isLegendCard,
  isSpecialPlayerTeammate,
  type CardRarityKey,
} from '../data/playerMetadata.ts';
import {
  TRIVIA_BOT_ACCURACY,
  TRIVIA_BOT_DELAY_RANGE_MS,
  TRIVIA_REWARD_DISTRIBUTIONS,
  TRIVIA_RULES,
  type TriviaBotSkill,
  type TriviaDifficulty,
} from '../config/triviaConfig.ts';
import { fitsOverseasLimit, hasPlaceForPlayer } from '../data/cricketMatch.ts';
import { getTriviaQuestionPool } from './triviaQuestions.ts';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function extractTriviaSlotPosition(slotKey: string): Position | null {
  const prefix = slotKey.split('-')[0];
  if (prefix === 'GK' || prefix === 'DEF' || prefix === 'MID' || prefix === 'ATK') {
    return prefix;
  }
  return null;
}

export function getFormationPositionsSet(formation: FormationSpec): Set<Position> {
  const set = new Set<Position>();
  (['GK', 'DEF', 'MID', 'ATK'] as Position[]).forEach((pos) => {
    if ((formation.slots[pos] ?? 0) > 0) set.add(pos);
  });
  return set;
}

/**
 * Checks whether the remaining player pool can strictly satisfy a difficulty's exact 3-card rarity
 * distribution with legal positions for the active seat's formation.
 */
export function canSatisfyTriviaRewardPool(
  availablePool: PlayerCard[],
  difficulty: TriviaDifficulty,
  formation: FormationSpec,
  pitchSlots: Record<string, PlayerCard | null>
): boolean {
  const required = TRIVIA_REWARD_DISTRIBUTIONS[difficulty];
  const validPositions = getFormationPositionsSet(formation);
  const counts: Record<CardRarityKey, number> = {
    BRONZE: 0,
    SILVER: 0,
    GOLD: 0,
    ELITE: 0,
    LEGEND: 0,
  };
  for (const card of availablePool) {
    if (isLegendCard(card)) continue;
    if (!validPositions.has(card.position) || !hasPlaceForPlayer(pitchSlots, card)) continue;
    const rarity = getCardRarityKey(card);
    counts[rarity] = (counts[rarity] ?? 0) + 1;
  }
  const needed: Partial<Record<CardRarityKey, number>> = {};
  for (const r of required) {
    needed[r] = (needed[r] ?? 0) + 1;
  }
  for (const [r, qty] of Object.entries(needed) as Array<[CardRarityKey, number]>) {
    if ((counts[r] ?? 0) < qty) return false;
  }
  return true;
}

export function computeTriviaDifficultyAvailability(params: {
  league: LeagueName;
  availablePool: PlayerCard[];
  formation: FormationSpec;
  pitchSlots: Record<string, PlayerCard | null>;
  seatUsedQuestionIds: Set<string>;
}): Record<TriviaDifficulty, { available: boolean; reason?: string }> {
  const out = {} as Record<TriviaDifficulty, { available: boolean; reason?: string }>;
  for (const diff of ['EASY', 'MEDIUM', 'HARD'] as TriviaDifficulty[]) {
    const qPool = getTriviaQuestionPool(params.league, diff);
    const hasQuestion = qPool.some((q) => !params.seatUsedQuestionIds.has(q.id));
    if (!hasQuestion) {
      out[diff] = { available: false, reason: 'No unused questions remain' };
      continue;
    }
    const hasRewards = canSatisfyTriviaRewardPool(params.availablePool, diff, params.formation, params.pitchSlots);
    if (!hasRewards) {
      out[diff] = { available: false, reason: 'Required rarity pool exhausted' };
      continue;
    }
    out[diff] = { available: true };
  }
  return out;
}

/**
 * Draws exactly 3 unique eligible football players matching the exact rarity distribution for the
 * selected difficulty. Applies the configurable Hot Teammate probability (default 25%) when the
 * participant has fewer than 3 Hot Teammates and an eligible teammate of a matching rarity exists.
 * Never silently substitutes rarities.
 */
export function drawTriviaRewardPlayers(params: {
  availablePool: PlayerCard[];
  difficulty: TriviaDifficulty;
  formation: FormationSpec;
  pitchSlots: Record<string, PlayerCard | null>;
  specialCard: PlayerCard | null;
  currentHotTeammatesCount: number;
}): { options: PlayerCard[]; remainingPool: PlayerCard[] } | null {
  const required = [...TRIVIA_REWARD_DISTRIBUTIONS[params.difficulty]];
  const validPositions = getFormationPositionsSet(params.formation);
  const eligible = shuffle(
    params.availablePool.filter(
      (c) => !isLegendCard(c) && validPositions.has(c.position) && hasPlaceForPlayer(params.pitchSlots, c)
    )
  );

  const chosen: PlayerCard[] = [];
  const chosenIds = new Set<string>();
  const chosenNames = new Set<string>();

  const tryPick = (rarity: CardRarityKey, preferTeammate: boolean): PlayerCard | null => {
    const matches = eligible.filter((c) => {
      if (chosenIds.has(c.athleteId)) return false;
      if (chosenNames.has(c.name.trim().toLowerCase())) return false;
      if (getCardRarityKey(c) !== rarity) return false;
      if (preferTeammate && params.specialCard) {
        return isSpecialPlayerTeammate(c, params.specialCard);
      }
      return true;
    });
    const pick = matches[0] ?? null;
    if (pick) {
      chosen.push(pick);
      chosenIds.add(pick.athleteId);
      chosenNames.add(pick.name.trim().toLowerCase());
    }
    return pick;
  };

  // Optional Hot Player teammate inclusion (25% chance when < 3 teammates)
  let injectedTeammateSlot = -1;
  if (
    params.specialCard &&
    params.currentHotTeammatesCount < TRIVIA_RULES.minHotTeammates &&
    Math.random() < TRIVIA_RULES.hotTeammateRewardProbability
  ) {
    // Check which rarity slots have an eligible Hot Teammate available
    const candidateSlotIndices = shuffle([0, 1, 2]);
    for (const slotIdx of candidateSlotIndices) {
      const rarity = required[slotIdx];
      const hasTm = eligible.some(
        (c) => getCardRarityKey(c) === rarity && isSpecialPlayerTeammate(c, params.specialCard)
      );
      if (hasTm) {
        injectedTeammateSlot = slotIdx;
        break;
      }
    }
  }

  const orderedSlots: Array<PlayerCard | null> = [null, null, null];
  if (injectedTeammateSlot >= 0) {
    orderedSlots[injectedTeammateSlot] = tryPick(required[injectedTeammateSlot], true);
  }
  for (let i = 0; i < required.length; i++) {
    if (orderedSlots[i]) continue;
    const picked = tryPick(required[i], false);
    if (!picked) {
      return null;
    }
    orderedSlots[i] = picked;
  }

  const finalOptions = orderedSlots.filter((c): c is PlayerCard => c !== null);
  if (finalOptions.length !== 3) return null;

  const remainingPool = params.availablePool.filter((c) => !chosenIds.has(c.athleteId));
  return { options: finalOptions, remainingPool };
}

/** Hot teammates still in the pool that fit the formation. */
export function getTriviaHotRushPool(
  availablePool: PlayerCard[],
  formation: FormationSpec,
  specialCard: PlayerCard | null,
  pitchSlots: Record<string, PlayerCard | null>
): PlayerCard[] {
  if (!specialCard) return [];
  const validPositions = getFormationPositionsSet(formation);
  return availablePool.filter(
    (c) =>
      !isLegendCard(c) &&
      validPositions.has(c.position) &&
      isSpecialPlayerTeammate(c, specialCard) &&
      hasPlaceForPlayer(pitchSlots, c)
  );
}

/** Hot Rush reward: one random hot teammate, whatever their tier. */
export function drawTriviaHotRushPlayer(params: {
  availablePool: PlayerCard[];
  formation: FormationSpec;
  specialCard: PlayerCard | null;
  pitchSlots: Record<string, PlayerCard | null>;
}): { options: PlayerCard[]; remainingPool: PlayerCard[] } | null {
  const [card] = shuffle(
    getTriviaHotRushPool(params.availablePool, params.formation, params.specialCard, params.pitchSlots)
  );
  if (!card) return null;
  return { options: [card], remainingPool: params.availablePool.filter((c) => c.athleteId !== card.athleteId) };
}

/**
 * Bot strategic difficulty selector based on bot skill, current score, and Hot Teammate progress.
 */
export function chooseTriviaBotDifficulty(params: {
  skill: TriviaBotSkill;
  availability: Record<TriviaDifficulty, { available: boolean }>;
  currentScore: number;
  hotTeammatesCount: number;
  bronzeCount: number;
  teammatesNeeded?: number;
}): TriviaDifficulty | null {
  const avail = (['EASY', 'MEDIUM', 'HARD'] as TriviaDifficulty[]).filter(
    (d) => params.availability[d]?.available
  );
  if (avail.length === 0) return null;

  const needTeammates = params.hotTeammatesCount < (params.teammatesNeeded ?? TRIVIA_RULES.minHotTeammates);
  const roll = Math.random();

  let preferred: TriviaDifficulty;
  if (params.skill === 'BEGINNER') {
    preferred = roll < 0.55 ? 'EASY' : roll < 0.9 ? 'MEDIUM' : 'HARD';
  } else if (params.skill === 'NORMAL') {
    if (params.currentScore < 65 && params.bronzeCount >= 2) {
      preferred = roll < 0.6 ? 'MEDIUM' : 'HARD';
    } else if (needTeammates && params.currentScore >= 72) {
      preferred = roll < 0.4 ? 'EASY' : roll < 0.85 ? 'MEDIUM' : 'HARD';
    } else {
      preferred = roll < 0.15 ? 'EASY' : roll < 0.65 ? 'MEDIUM' : 'HARD';
    }
  } else {
    // EXPERT: favors HARD for Elite/Gold upgrades, drops to MEDIUM/EASY when chasing teammates cleanly
    if (needTeammates && params.currentScore >= 82) {
      preferred = roll < 0.45 ? 'EASY' : roll < 0.85 ? 'MEDIUM' : 'HARD';
    } else {
      preferred = roll < 0.08 ? 'EASY' : roll < 0.35 ? 'MEDIUM' : 'HARD';
    }
  }

  if (params.availability[preferred]?.available) return preferred;
  return avail[avail.length - 1] ?? null;
}

export function computeTriviaBotResponseDelayMs(
  skill: TriviaBotSkill,
  difficulty: TriviaDifficulty,
  remainingTurnMs: number
): number {
  const [minMs, maxMs] = TRIVIA_BOT_DELAY_RANGE_MS[skill];
  const diffOffset = difficulty === 'EASY' ? -600 : difficulty === 'HARD' ? 900 : 0;
  const raw = minMs + Math.random() * (maxMs - minMs) + diffOffset;
  const clamped = Math.max(1500, Math.min(raw, Math.max(1600, remainingTurnMs - 4500)));
  return Math.round(clamped);
}

export function rollTriviaBotAnswerCorrect(params: {
  skill: TriviaBotSkill;
  difficulty: TriviaDifficulty;
  usedHint: boolean;
}): boolean {
  const base = TRIVIA_BOT_ACCURACY[params.skill][params.difficulty];
  const prob = Math.min(0.99, base + (params.usedHint ? TRIVIA_RULES.botHintAccuracyBoost : 0));
  return Math.random() < prob;
}

/**
 * Evaluates the best (rewardCard, slotKey) replacement for a Trivia Bot, prioritizing:
 * 1. Acquiring Hot Player teammates (until 3+)
 * 2. Increasing squad points / replacing lowest-point card in a compatible position
 */
export function chooseTriviaBotRewardReplacement(params: {
  options: PlayerCard[];
  pitchSlots: Record<string, PlayerCard | null>;
  specialCard: PlayerCard | null;
  hotTeammatesCount: number;
}): { card: PlayerCard; slotKey: string } | null {
  const needTeammates = params.hotTeammatesCount < TRIVIA_RULES.minHotTeammates;
  let best: { card: PlayerCard; slotKey: string; gain: number } | null = null;

  for (const candidate of params.options) {
    const candidateIsTm = isSpecialPlayerTeammate(candidate, params.specialCard);
    for (const [slotKey, existing] of Object.entries(params.pitchSlots)) {
      if (extractTriviaSlotPosition(slotKey) !== candidate.position) continue;
      if (!fitsOverseasLimit(Object.values(params.pitchSlots), existing, candidate)) continue;
      if (!existing) {
        const gain = candidate.points + (candidateIsTm && needTeammates ? 40 : 0);
        if (!best || gain > best.gain) {
          best = { card: candidate, slotKey, gain };
        }
        continue;
      }
      const existingIsTm = isSpecialPlayerTeammate(existing, params.specialCard);
      const ptsDelta = candidate.points - existing.points;
      let score = ptsDelta * 5;
      if (candidateIsTm && !existingIsTm) {
        score += needTeammates ? 45 : 14;
      } else if (!candidateIsTm && existingIsTm) {
        score -= params.hotTeammatesCount <= TRIVIA_RULES.minHotTeammates ? 55 : 16;
      }
      if (candidate.fifaRating > existing.fifaRating) {
        score += 1;
      }
      if (score > 0 && (!best || score > best.gain)) {
        best = { card: candidate, slotKey, gain: score };
      }
    }
  }

  return best ? { card: best.card, slotKey: best.slotKey } : null;
}
