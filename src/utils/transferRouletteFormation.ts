import { FORMATIONS, type FormationSpec, type PlayerCard, type Position } from '../data/gddData.ts';
import { extractSlotPositionFromKey } from '../engine/objectiveValidators.ts';

const POSITIONS: readonly Position[] = ['GK', 'DEF', 'MID', 'ATK'];

export interface LegalRouletteReplacement {
  slotKey: string;
  outgoingCard: PlayerCard;
  targetFormation: FormationSpec;
  changesFormation: boolean;
}

export interface AppliedRouletteReplacement {
  ok: boolean;
  error?: string;
  formation?: FormationSpec;
  changesFormation?: boolean;
  nextPitchSlots?: Record<string, PlayerCard | null>;
  displacedCard?: PlayerCard;
}

function getFormationById(formationId: string): FormationSpec {
  return FORMATIONS.find((f) => f.id === formationId) ?? FORMATIONS[0];
}

function countPositions(cards: PlayerCard[]): Record<Position, number> {
  const counts: Record<Position, number> = { GK: 0, DEF: 0, MID: 0, ATK: 0 };
  for (const card of cards) {
    counts[card.position] += 1;
  }
  return counts;
}

function formationMatchesCounts(
  formation: FormationSpec,
  counts: Record<Position, number>
): boolean {
  return (
    formation.slots.GK === counts.GK &&
    formation.slots.DEF === counts.DEF &&
    formation.slots.MID === counts.MID &&
    formation.slots.ATK === counts.ATK
  );
}

function buildPitchSlotsForFormation(
  formation: FormationSpec,
  cards: PlayerCard[]
): Record<string, PlayerCard | null> | null {
  if (cards.length !== 11) return null;
  const byPos: Record<Position, PlayerCard[]> = { GK: [], DEF: [], MID: [], ATK: [] };
  for (const card of cards) {
    byPos[card.position].push(card);
  }
  for (const pos of POSITIONS) {
    if (byPos[pos].length !== formation.slots[pos]) {
      return null;
    }
  }
  const next: Record<string, PlayerCard | null> = {};
  for (const pos of POSITIONS) {
    for (let i = 0; i < formation.slots[pos]; i++) {
      next[`${pos}-${i}`] = byPos[pos][i] ?? null;
    }
  }
  return next;
}

/**
 * Lists every squad slot that can legally be replaced by `incomingCard` while keeping
 * an exact 11-player squad in a valid formation (same formation first, plus legal formation shifts).
 */
export function getLegalRouletteReplacements(
  currentFormationId: string,
  pitchSlots: Record<string, PlayerCard | null>,
  incomingCard: PlayerCard
): LegalRouletteReplacement[] {
  const currentFormation = getFormationById(currentFormationId);
  const sortedEntries = Object.entries(pitchSlots)
    .filter((entry): entry is [string, PlayerCard] => entry[1] !== null)
    .sort(([a], [b]) => a.localeCompare(b));

  const samePosTargets: LegalRouletteReplacement[] = [];
  const shiftTargets: LegalRouletteReplacement[] = [];

  for (const [slotKey, outgoingCard] of sortedEntries) {
    const slotPos = extractSlotPositionFromKey(slotKey);
    if (!slotPos) continue;

    if (slotPos === incomingCard.position) {
      samePosTargets.push({
        slotKey,
        outgoingCard,
        targetFormation: currentFormation,
        changesFormation: false,
      });
      continue;
    }

    const nextCards = sortedEntries.map(([k, c]) => (k === slotKey ? incomingCard : c));
    if (nextCards.length !== 11) continue;
    const nextCounts = countPositions(nextCards);
    const matchingFormation = FORMATIONS.find((f) => formationMatchesCounts(f, nextCounts));
    if (matchingFormation) {
      shiftTargets.push({
        slotKey,
        outgoingCard,
        targetFormation: matchingFormation,
        changesFormation: matchingFormation.id !== currentFormation.id,
      });
    }
  }

  return [...samePosTargets, ...shiftTargets];
}

/**
 * Validates and applies a Transfer Roulette player replacement, preserving exact 11 players,
 * zero duplicates, and a legal formation (either keeping the current formation or shifting cleanly).
 */
export function applyRouletteReplacement(
  currentFormationId: string,
  pitchSlots: Record<string, PlayerCard | null>,
  slotKey: string,
  incomingCard: PlayerCard,
  requestedFormationId?: string
): AppliedRouletteReplacement {
  const currentFormation = getFormationById(currentFormationId);
  const displacedCard = pitchSlots[slotKey];
  if (!displacedCard) {
    return { ok: false, error: 'Selected squad slot has no player to replace.' };
  }

  const slotPos = extractSlotPositionFromKey(slotKey);
  if (!slotPos) {
    return { ok: false, error: 'Invalid squad slot.' };
  }

  // Prevent duplicate athleteId or name in the resulting XI
  const incomingNormName = incomingCard.name.trim().toLowerCase();
  for (const [k, existing] of Object.entries(pitchSlots)) {
    if (k === slotKey || !existing) continue;
    if (
      existing.athleteId === incomingCard.athleteId ||
      existing.name.trim().toLowerCase() === incomingNormName
    ) {
      return { ok: false, error: `${incomingCard.name} is already in your squad.` };
    }
  }

  // Same-position direct replacement preserves the current formation and slot order
  if (slotPos === incomingCard.position) {
    const nextPitchSlots = {
      ...pitchSlots,
      [slotKey]: incomingCard,
    };
    const filledCount = Object.values(nextPitchSlots).filter(Boolean).length;
    if (filledCount !== 11) {
      return { ok: false, error: 'Squad must maintain exactly 11 players.' };
    }
    return {
      ok: true,
      formation: currentFormation,
      changesFormation: false,
      nextPitchSlots,
      displacedCard,
    };
  }

  // Cross-position replacement requires a legal formation matching the new positional counts
  const orderedEntries = Object.entries(pitchSlots)
    .filter((entry): entry is [string, PlayerCard] => entry[1] !== null)
    .sort(([a], [b]) => a.localeCompare(b));
  const nextCards = orderedEntries.map(([k, c]) => (k === slotKey ? incomingCard : c));
  if (nextCards.length !== 11) {
    return { ok: false, error: 'Squad must maintain exactly 11 players.' };
  }
  const nextCounts = countPositions(nextCards);

  const requested = requestedFormationId
    ? FORMATIONS.find((f) => f.id === requestedFormationId && formationMatchesCounts(f, nextCounts))
    : undefined;
  const targetFormation =
    requested ?? FORMATIONS.find((f) => formationMatchesCounts(f, nextCounts));

  if (!targetFormation) {
    return {
      ok: false,
      error: `Replacing ${displacedCard.name} (${slotPos}) with ${incomingCard.name} (${incomingCard.position}) does not match any legal formation.`,
    };
  }

  const nextPitchSlots = buildPitchSlotsForFormation(targetFormation, nextCards);
  if (!nextPitchSlots) {
    return { ok: false, error: 'Could not map squad into the adjusted formation.' };
  }

  return {
    ok: true,
    formation: targetFormation,
    changesFormation: targetFormation.id !== currentFormation.id,
    nextPitchSlots,
    displacedCard,
  };
}
