import { CRICKET_POWER_CARDS, isCricketPowerCardId, type CricketPowerCardId } from '../data/cricketConfig.ts';
import { CRICKET_LEAGUE_NAMES, getCricketPlayer, isOverseasPlayer } from '../data/cricketMatch.ts';
import type { PlayerCard } from '../data/gddData.ts';
import { normalizeNationalityKey } from '../data/playerMetadata.ts';
import type { SquadMetrics } from './objectiveValidators.ts';

interface QualifyingGroup {
  groupKey: string;
  label: string;
  entries: Array<{ slotKey: string; card: PlayerCard }>;
}

export interface CricketPowerProgress {
  /** How many of the needed players the squad has, never more than `target`. */
  current: number;
  target: number;
  /** The players that meet the condition. A trade gives up one of them. Empty until it is met. */
  groups: QualifyingGroup[];
}

/**
 * How close a squad is to a cricket power card. One player can count towards several cards.
 * Countries that were already traded with (`usedGroups`) no longer count. India never counts in the IPL.
 */
export function getCricketPowerProgress(
  id: CricketPowerCardId,
  metrics: SquadMetrics,
  usedGroups: readonly string[] = []
): CricketPowerProgress {
  const { count: target, tier, role, from } = CRICKET_POWER_CARDS[id].need;

  if (from === 'DIFFERENT_COUNTRIES') {
    return { current: Math.min(target, metrics.nationalityGroups.size), target, groups: [] };
  }

  const candidates: QualifyingGroup[] = from
    ? Array.from(from === 'SAME_COUNTRY' ? metrics.nationalityGroups : metrics.clubGroups, ([groupKey, group]) => ({
        groupKey,
        ...group,
      })).filter(
        ({ groupKey, entries }) =>
          !usedGroups.includes(groupKey) &&
          // Most of an IPL squad is Indian, so there only overseas players count as countrymen
          !(from === 'SAME_COUNTRY' && entries[0].card.league === CRICKET_LEAGUE_NAMES.IPL && !isOverseasPlayer(entries[0].card))
      )
    : [
        {
          groupKey: id,
          label: CRICKET_POWER_CARDS[id].need.text,
          entries: metrics.slotEntries.filter(({ card }) => {
            const player = getCricketPlayer(card);
            return player !== null && player.tier === tier && (!role || player.role === role);
          }),
        },
      ];
  const largest = Math.max(0, ...candidates.map((group) => group.entries.length));
  return {
    current: Math.min(target, largest),
    target,
    groups: candidates.filter((group) => group.entries.length >= target),
  };
}

/** What a cricket power card asks for, such as "3 players from the same country". */
export function describeCricketNeed(id: CricketPowerCardId, league: string): string {
  const { count, from, text } = CRICKET_POWER_CARDS[id].need;
  return `${count} ${from === 'SAME_COUNTRY' && league === CRICKET_LEAGUE_NAMES.IPL ? 'overseas ' : ''}${text}`;
}

/** Countryman gives a Legend from the country that qualified. Clubside and Gold Duck give any Legend. */
export function legendFitsTradeGroup(powerId: string, groupKey: string, legend: PlayerCard): boolean {
  if (!isCricketPowerCardId(powerId)) return true;
  if (CRICKET_POWER_CARDS[powerId].need.from !== 'SAME_COUNTRY') return true;
  return normalizeNationalityKey(legend.nationality) === groupKey;
}
