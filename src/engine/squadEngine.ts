import { computeTeammateBonusPoints } from '../config/rulesConfig.ts';
import { SQUAD_TARGET_SCORE, SQUAD_TEAMMATES_REQUIRED } from '../config/squadConfig.ts';
import { NBA10_DECKS, NBA10_POWER_CARDS, NBA10_SLOT_IDS } from '../data/nba10Config.ts';
import { NFL11_DECKS, NFL11_POWER_CARDS, NFL11_SLOT_IDS } from '../data/nfl11Config.ts';
import type { Nba10LineupSlots, Nba10Player, Nba10PowerCardId, Nba10SlotId } from '../types/nba10.ts';
import type { Nfl11LineupSlots, Nfl11Player, Nfl11PowerCardId, Nfl11SlotId } from '../types/nfl11.ts';
import type {
  SquadDeckDef,
  SquadMatch,
  SquadPlayer,
  SquadPowerDef,
  SquadPowerStatus,
  SquadScore,
  SquadSlots,
} from '../types/squad.ts';
import * as nba from './nba10Engine.ts';
import * as nfl from './nfl11Engine.ts';

type Refused = { ok: false; reason: string };

/** Everything the shared rules need to know about one sport. */
export interface SquadRules {
  name: 'NBA' | 'NFL';
  slotIds: readonly string[];
  /** Mystery Mode's piles */
  decks: readonly SquadDeckDef[];
  powerCards: readonly SquadPowerDef[];
  /** Puts a player in a place. Others may move so that everyone still plays where they can. */
  place: (
    slots: SquadSlots,
    player: SquadPlayer,
    slotId: string
  ) => { ok: true; nextSlots: SquadSlots; displaced: SquadPlayer | null } | Refused;
  /** The places a player could take */
  findSlots: (slots: SquadSlots, player: SquadPlayer) => string[];
  swap: (slots: SquadSlots, from: string, to: string) => { ok: true; nextSlots: SquadSlots } | Refused;
  deal: (pool: readonly SquadPlayer[], taken: ReadonlySet<string>) => { slots: SquadSlots; pickedIds: string[] } | null;
  isValid: (slots: SquadSlots) => boolean;
  powers: (slots: SquadSlots, activatedIds: readonly string[], flippedIds?: readonly string[]) => SquadPowerStatus[];
}

export const SQUAD_RULES: Record<SquadMatch['kind'], SquadRules> = {
  nba10: {
    name: 'NBA',
    slotIds: NBA10_SLOT_IDS,
    decks: NBA10_DECKS,
    powerCards: NBA10_POWER_CARDS,
    place: (slots, player, slotId) =>
      nba.tryReplaceOrInsertInSlot(slots as Nba10LineupSlots, player as Nba10Player, slotId as Nba10SlotId),
    findSlots: (slots, player) => nba.findReplaceableSlotIds(slots as Nba10LineupSlots, player as Nba10Player),
    swap: (slots, from, to) => nba.trySwapNba10Slots(slots as Nba10LineupSlots, from as Nba10SlotId, to as Nba10SlotId),
    deal: (pool, taken) => nba.buildRandomValidNba10Lineup(pool as readonly Nba10Player[], taken),
    isValid: (slots) => nba.validateNba10Lineup(slots as Nba10LineupSlots).isValid,
    powers: (slots, ids, flippedIds) =>
      nba.evaluateNba10PowerCards(
        slots as Nba10LineupSlots,
        ids as readonly Nba10PowerCardId[],
        undefined,
        (flippedIds ?? []) as readonly Nba10PowerCardId[]
      ),
  },
  nfl11: {
    name: 'NFL',
    slotIds: NFL11_SLOT_IDS,
    decks: NFL11_DECKS,
    powerCards: NFL11_POWER_CARDS,
    place: (slots, player, slotId) =>
      nfl.tryReplaceOrInsertInSlot(slots as Nfl11LineupSlots, player as Nfl11Player, slotId as Nfl11SlotId),
    findSlots: (slots, player) => nfl.findReplaceableSlotIds(slots as Nfl11LineupSlots, player as Nfl11Player),
    swap: (slots, from, to) => nfl.trySwapNfl11Slots(slots as Nfl11LineupSlots, from as Nfl11SlotId, to as Nfl11SlotId),
    deal: (pool, taken) => nfl.buildRandomValidNfl11Lineup(pool as readonly Nfl11Player[], taken),
    isValid: (slots) => nfl.validateNfl11Lineup(slots as Nfl11LineupSlots).isValid,
    powers: (slots, ids, flippedIds) =>
      nfl.evaluateNfl11PowerCards(
        slots as Nfl11LineupSlots,
        ids as readonly Nfl11PowerCardId[],
        undefined,
        (flippedIds ?? []) as readonly Nfl11PowerCardId[]
      ),
  },
};

/** Whether a player counts as the Hot Player's teammate: anyone else on their team, and every Legend, who is a joker. */
export const isHotTeammate = (player: SquadPlayer, hot: SquadPlayer | null): boolean =>
  hot !== null &&
  player.player_id !== hot.player_id &&
  (player.is_legend || (Boolean(hot.franchise_id) && player.franchise_id === hot.franchise_id));

export const isGoldPlus = (player: SquadPlayer): boolean => player.base_points >= 5;

export const deckOf = (rules: SquadRules, player: SquadPlayer): string =>
  (rules.decks.find((deck) => deck.positions.includes(player.primary_position)) ?? rules.decks[0]).id;

/** A squad's points. Leave the Hot Player out while the manager doesn't know them: their teammates don't count yet. */
export function scoreSquad(
  rules: SquadRules,
  slots: SquadSlots,
  activatedIds: readonly string[],
  hotPlayer: SquadPlayer | null,
  finishPoints = 0,
  flippedIds: readonly string[] = []
): SquadScore {
  const filled = rules.slotIds.flatMap((slotId) => {
    const player = slots[slotId];
    return player ? [{ slotId, player }] : [];
  });
  const hotTeammateSlotIds = filled.filter(({ player }) => isHotTeammate(player, hotPlayer)).map(({ slotId }) => slotId);
  const hotTeammateCount = hotTeammateSlotIds.length;
  const basePoints = filled.reduce((sum, { player }) => sum + player.base_points, 0);
  const liveStatuses = rules.powers(slots, activatedIds, flippedIds);
  const powerBonusPoints = rules.powerCards.reduce((sum, power) => {
    if (power.category !== 'BONUS') return sum;
    const status = liveStatuses.find((s) => s.id === power.id);
    return sum + (status?.state === 'ACTIVATED' ? power.bonusPoints : 0);
  }, 0);
  const teammateBonusPoints = computeTeammateBonusPoints(hotTeammateCount);
  const points = basePoints + powerBonusPoints + teammateBonusPoints;
  const isValidLineup = rules.isValid(slots);
  const hotRequirementMet = hotTeammateCount >= SQUAD_TEAMMATES_REQUIRED;
  return {
    basePoints,
    powerBonusPoints,
    teammateBonusPoints,
    finishPoints,
    totalScore: points + finishPoints,
    filledCount: filled.length,
    isValidLineup,
    hotTeammateCount,
    hotTeammateSlotIds,
    hotRequirementMet,
    canFinishMatch: isValidLineup && hotRequirementMet && points >= SQUAD_TARGET_SCORE,
  };
}
