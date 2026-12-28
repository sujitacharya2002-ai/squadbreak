import { CRICKET_POWER_CARDS, isCricketPowerCardId, type CricketPowerCardId } from '../data/cricketConfig.ts';
import { getCricketPlayer } from '../data/cricketMatch.ts';
import type { PlayerCard } from '../data/gddData.ts';
import { normalizeClubName, normalizeNationalityKey } from '../data/playerMetadata.ts';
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
 * Countries that were already traded with (`usedGroups`) no longer count.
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
      })).filter((group) => !usedGroups.includes(group.groupKey))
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

/** Countryman and Clubside only unlock Legends of the country or team that qualified. */
export function legendFitsTradeGroup(powerId: string, groupKey: string, legend: PlayerCard): boolean {
  if (!isCricketPowerCardId(powerId)) return true;
  const { from } = CRICKET_POWER_CARDS[powerId].need;
  if (from === 'SAME_COUNTRY') return normalizeNationalityKey(legend.nationality) === groupKey;
  if (from === 'SAME_TEAM') return normalizeClubName(legend.club) === groupKey;
  return true;
}
