import { fitsOverseasLimit, OVERSEAS_LIMIT_MESSAGE } from '../data/cricketMatch.ts';
import type { PlayerCard } from '../data/gddData.ts';
import { extractSlotPositionFromKey } from '../engine/objectiveValidators.ts';

export interface LegalRouletteReplacement {
  slotKey: string;
  outgoingCard: PlayerCard;
}

export interface AppliedRouletteReplacement {
  ok: boolean;
  error?: string;
  nextPitchSlots?: Record<string, PlayerCard | null>;
  displacedCard?: PlayerCard;
}

/**
 * Lists the squad players `incomingCard` can replace: same position only, so the formation never changes,
 * and never more overseas players than an IPL squad may have.
 */
export function getLegalRouletteReplacements(
  pitchSlots: Record<string, PlayerCard | null>,
  incomingCard: PlayerCard
): LegalRouletteReplacement[] {
  const squad = Object.values(pitchSlots);
  return Object.entries(pitchSlots)
    .filter(
      (entry): entry is [string, PlayerCard] =>
        entry[1] !== null &&
        extractSlotPositionFromKey(entry[0]) === incomingCard.position &&
        fitsOverseasLimit(squad, entry[1], incomingCard)
    )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([slotKey, outgoingCard]) => ({ slotKey, outgoingCard }));
}

/** Puts `incomingCard` in the place of a same-position squad player, keeping 11 players and no duplicates. */
export function applyRouletteReplacement(
  pitchSlots: Record<string, PlayerCard | null>,
  slotKey: string,
  incomingCard: PlayerCard
): AppliedRouletteReplacement {
  const displacedCard = pitchSlots[slotKey];
  if (!displacedCard) {
    return { ok: false, error: 'Selected squad slot has no player to replace.' };
  }
  if (extractSlotPositionFromKey(slotKey) !== incomingCard.position) {
    return {
      ok: false,
      error: `${incomingCard.name} can only replace a player in the same position.`,
    };
  }

  if (!fitsOverseasLimit(Object.values(pitchSlots), displacedCard, incomingCard)) {
    return { ok: false, error: OVERSEAS_LIMIT_MESSAGE };
  }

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

  const nextPitchSlots = { ...pitchSlots, [slotKey]: incomingCard };
  if (Object.values(nextPitchSlots).filter(Boolean).length !== 11) {
    return { ok: false, error: 'Squad must maintain exactly 11 players.' };
  }
  return { ok: true, nextPitchSlots, displacedCard };
}
