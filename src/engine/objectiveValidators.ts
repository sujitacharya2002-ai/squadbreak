import type { FormationSpec, PlayerCard, Position } from '../data/gddData.ts';
import type { GameModeDefinition, ModeObjectiveRule } from '../data/gameModesRegistry.ts';
import {
  getCardRarityKey,
  getPlayerContinent,
  getSinglePlayerCardBasePoints,
  isLegendCard,
  isNordicNationality,
  isPlayerUnder23,
  isSpecialPlayerTeammate,
  isVerifiedEuroWinner,
  isVerifiedUclWinner,
  isVerifiedWorldCupWinner,
  normalizeClubName,
  normalizeNationalityKey,
} from '../data/playerMetadata.ts';
import { computeTeammateBonusPoints } from '../config/rulesConfig.ts';

export interface SquadMetrics {
  cards: PlayerCard[];
  slotEntries: Array<{ slotKey: string; slotPos: Position; card: PlayerCard }>;
  playerCount: number;
  has11Players: boolean;
  hasLegalPositions: boolean;
  duplicateNames: string[];
  hasDuplicates: boolean;
  isLegalXI: boolean;
  goldCount: number;
  silverCount: number;
  bronzeCount: number;
  eliteCount: number;
  legendCount: number;
  eliteOrLegendCount: number;
  goldOrHigherCount: number;
  distinctClubsCount: number;
  distinctClubsList: string[];
  clubGroups: Map<string, { label: string; entries: Array<{ slotKey: string; card: PlayerCard }> }>;
  nationalityGroups: Map<string, { label: string; entries: Array<{ slotKey: string; card: PlayerCard }> }>;
  maxSameNationalityCount: number;
  maxSameNationalityLabel: string;
  specialTeammatesCount: number;
  teammateBonusPoints: number;
  exactSpecialPresent: boolean;
  under23Count: number;
  europeCount: number;
  americasCount: number;
  africaCount: number;
  asiaCount: number;
  nordicCount: number;
  worldCupWinnerCount: number;
  euroWinnerCount: number;
  uclWinnerCount: number;
  baseSquadPoints: number;
}

export interface EvaluatedObjectiveResult {
  rule: ModeObjectiveRule;
  current: number;
  target: number;
  jokersAssigned?: number;
  passed: boolean;
  exceededInvalid: boolean;
  waivedByRuleBreak: boolean;
  progressText: string;
  statusLabel: 'COMPLETE' | 'EXCEEDED_INVALID' | 'WAIVED' | 'INCOMPLETE' | 'LOCKED';
}

export interface ModeObjectivesEvaluation {
  objectives: EvaluatedObjectiveResult[];
  allPassed: boolean;
  koObjectivesPassed: boolean;
  koFailedLabels: string[];
  incompleteCount: number;
  exceededInvalidCount: number;
  legendJokersUsed: number;
}

export function extractSlotPositionFromKey(slotKey: string): Position | null {
  const prefix = slotKey.split('-')[0]?.toUpperCase();
  if (prefix === 'GK' || prefix === 'DEF' || prefix === 'MID' || prefix === 'ATK') {
    return prefix;
  }
  return null;
}

export function evaluateSquadMetrics(
  pitchSlots: Record<string, PlayerCard | null>,
  formation: FormationSpec,
  specialCard?: PlayerCard | null
): SquadMetrics {
  const slotEntries: Array<{ slotKey: string; slotPos: Position; card: PlayerCard }> = [];
  const cards: PlayerCard[] = [];
  let hasLegalPositions = true;

  // Verify slot counts match formation definition
  const expectedCounts: Record<Position, number> = {
    GK: formation.slots.GK,
    DEF: formation.slots.DEF,
    MID: formation.slots.MID,
    ATK: formation.slots.ATK,
  };
  const actualSlotCounts: Record<Position, number> = { GK: 0, DEF: 0, MID: 0, ATK: 0 };

  for (const [slotKey, card] of Object.entries(pitchSlots)) {
    const slotPos = extractSlotPositionFromKey(slotKey);
    if (!slotPos) {
      hasLegalPositions = false;
      continue;
    }
    if (card) {
      actualSlotCounts[slotPos] += 1;
      if (card.position !== slotPos) {
        hasLegalPositions = false;
      }
      slotEntries.push({ slotKey, slotPos, card });
      cards.push(card);
    }
  }

  const has11Players = cards.length === 11;
  if (
    actualSlotCounts.GK !== expectedCounts.GK ||
    actualSlotCounts.DEF !== expectedCounts.DEF ||
    actualSlotCounts.MID !== expectedCounts.MID ||
    actualSlotCounts.ATK !== expectedCounts.ATK
  ) {
    hasLegalPositions = false;
  }

  // Duplicate detection (athleteId OR normalized name)
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const duplicateNames: string[] = [];
  for (const c of cards) {
    const norm = c.name.trim().toLowerCase();
    if (seenIds.has(c.athleteId) || seenNames.has(norm)) {
      duplicateNames.push(c.name);
    }
    seenIds.add(c.athleteId);
    seenNames.add(norm);
  }
  const hasDuplicates = duplicateNames.length > 0;

  const isLegalXI = has11Players && hasLegalPositions && !hasDuplicates;

  let goldCount = 0;
  let silverCount = 0;
  let bronzeCount = 0;
  let eliteCount = 0;
  let legendCount = 0;
  let specialTeammatesCount = 0;
  let exactSpecialPresent = false;
  let under23Count = 0;
  let europeCount = 0;
  let americasCount = 0;
  let africaCount = 0;
  let asiaCount = 0;
  let nordicCount = 0;
  let worldCupWinnerCount = 0;
  let euroWinnerCount = 0;
  let uclWinnerCount = 0;
  let baseSquadPoints = 0;

  const clubGroups = new Map<
    string,
    { label: string; entries: Array<{ slotKey: string; card: PlayerCard }> }
  >();
  const nationalityGroups = new Map<
    string,
    { label: string; entries: Array<{ slotKey: string; card: PlayerCard }> }
  >();

  for (const entry of slotEntries) {
    const c = entry.card;
    const rarity = getCardRarityKey(c);
    if (rarity === 'GOLD') goldCount += 1;
    else if (rarity === 'SILVER') silverCount += 1;
    else if (rarity === 'BRONZE') bronzeCount += 1;
    else if (rarity === 'ELITE') eliteCount += 1;
    else if (rarity === 'LEGEND') legendCount += 1;

    baseSquadPoints += getSinglePlayerCardBasePoints(c, specialCard?.athleteId);

    if (specialCard && c.athleteId === specialCard.athleteId) {
      exactSpecialPresent = true;
    }
    if (isSpecialPlayerTeammate(c, specialCard)) {
      specialTeammatesCount += 1;
    }
    if (isPlayerUnder23(c)) {
      under23Count += 1;
    }

    const cont = getPlayerContinent(c.nationality);
    if (cont === 'EUROPE') europeCount += 1;
    else if (cont === 'AMERICAS') americasCount += 1;
    else if (cont === 'AFRICA') africaCount += 1;
    else if (cont === 'ASIA') asiaCount += 1;
    if (isNordicNationality(c.nationality)) nordicCount += 1;

    if (isVerifiedWorldCupWinner(c)) worldCupWinnerCount += 1;
    if (isVerifiedEuroWinner(c)) euroWinnerCount += 1;
    if (isVerifiedUclWinner(c)) uclWinnerCount += 1;

    const clubKey = normalizeClubName(c.club);
    if (clubKey) {
      const existing = clubGroups.get(clubKey) ?? { label: c.club, entries: [] };
      existing.entries.push({ slotKey: entry.slotKey, card: c });
      clubGroups.set(clubKey, existing);
    }

    const natKey = normalizeNationalityKey(c.nationality);
    if (natKey) {
      const existing = nationalityGroups.get(natKey) ?? { label: c.nationality, entries: [] };
      existing.entries.push({ slotKey: entry.slotKey, card: c });
      nationalityGroups.set(natKey, existing);
    }
  }

  let maxSameNationalityCount = 0;
  let maxSameNationalityLabel = 'None';
  for (const grp of nationalityGroups.values()) {
    if (grp.entries.length > maxSameNationalityCount) {
      maxSameNationalityCount = grp.entries.length;
      maxSameNationalityLabel = grp.label;
    }
  }

  const distinctClubsList = Array.from(clubGroups.values()).map((g) => g.label);

  return {
    cards,
    slotEntries,
    playerCount: cards.length,
    has11Players,
    hasLegalPositions,
    duplicateNames,
    hasDuplicates,
    isLegalXI,
    goldCount,
    silverCount,
    bronzeCount,
    eliteCount,
    legendCount,
    eliteOrLegendCount: eliteCount + legendCount,
    goldOrHigherCount: goldCount + eliteCount + legendCount,
    distinctClubsCount: clubGroups.size,
    distinctClubsList,
    clubGroups,
    nationalityGroups,
    maxSameNationalityCount,
    maxSameNationalityLabel,
    specialTeammatesCount,
    teammateBonusPoints: computeTeammateBonusPoints(specialTeammatesCount),
    exactSpecialPresent,
    under23Count,
    europeCount,
    americasCount,
    africaCount,
    asiaCount,
    nordicCount,
    worldCupWinnerCount,
    euroWinnerCount,
    uclWinnerCount,
    baseSquadPoints,
  };
}

export function evaluateSingleObjective(
  rule: ModeObjectiveRule,
  metrics: SquadMetrics,
  totalMatchPoints: number,
  waivedByRuleBreak: boolean = false,
  jokersAssigned: number = 0
): EvaluatedObjectiveResult {
  let current = 0;
  switch (rule.kind) {
    case 'EXACT_GOLD':
      current = metrics.goldCount;
      break;
    case 'EXACT_SILVER':
      current = metrics.silverCount;
      break;
    case 'EXACT_ELITE':
      current = metrics.eliteCount;
      break;
    case 'DISTINCT_CLUBS':
      current = metrics.distinctClubsCount;
      break;
    case 'SPECIAL_TEAMMATES':
      current = metrics.specialTeammatesCount;
      break;
    case 'SAME_NATIONALITY':
      current = metrics.maxSameNationalityCount;
      break;
    case 'ELITE_OR_LEGEND':
      current = metrics.eliteOrLegendCount;
      break;
    case 'GOLD_OR_HIGHER':
      current = metrics.goldOrHigherCount;
      break;
    case 'UNDER_23':
      current = metrics.under23Count;
      break;
    case 'ALL_EUROPEAN':
      current = metrics.europeCount;
      break;
    case 'AMERICAS_COUNT':
      current = metrics.americasCount;
      break;
    case 'AFRICA_COUNT':
      current = metrics.africaCount;
      break;
    case 'ASIA_COUNT':
      current = metrics.asiaCount;
      break;
    case 'WORLD_CUP_WINNERS':
      current = metrics.worldCupWinnerCount;
      break;
    case 'UCL_WINNERS':
      current = metrics.uclWinnerCount;
      break;
    case 'MIN_TOTAL_POINTS':
      current = totalMatchPoints;
      break;
  }

  // Exceeding an exact rarity target makes that objective incomplete/invalid even with Legendary jokers.
  const exceededInvalid = Boolean(rule.exact && current > rule.target);
  const effectiveCurrent = !exceededInvalid ? current + jokersAssigned : current;
  let passed = false;

  if (rule.exact) {
    passed = !exceededInvalid && effectiveCurrent === rule.target;
  } else if (rule.strictGreaterThan !== undefined) {
    passed = current > rule.strictGreaterThan;
  } else {
    passed = current >= rule.target;
  }

  const suffix =
    rule.kind === 'SAME_NATIONALITY' && current > 0
      ? ` (${metrics.maxSameNationalityLabel})`
      : exceededInvalid
      ? ' · EXCEEDED'
      : jokersAssigned > 0
      ? ` (+${jokersAssigned}★)`
      : '';

  const progressText =
    rule.kind === 'MIN_TOTAL_POINTS'
      ? `${current}/${rule.target} pts`
      : `${current}/${rule.target}${suffix}`;

  const statusLabel: EvaluatedObjectiveResult['statusLabel'] = exceededInvalid
    ? 'EXCEEDED_INVALID'
    : passed
    ? 'COMPLETE'
    : waivedByRuleBreak
    ? 'WAIVED'
    : 'INCOMPLETE';

  return {
    rule,
    current,
    target: rule.target,
    jokersAssigned: jokersAssigned > 0 ? jokersAssigned : undefined,
    passed,
    exceededInvalid,
    waivedByRuleBreak: !passed && waivedByRuleBreak,
    progressText,
    statusLabel,
  };
}

export function evaluateModeObjectives(
  mode: GameModeDefinition,
  metrics: SquadMetrics,
  totalMatchPoints: number,
  options?: {
    ruleBreakActive?: boolean;
    enforceWinningConditions?: boolean;
    hotPlayerUnlocked?: boolean;
  }
): ModeObjectivesEvaluation {
  const ruleBreak = Boolean(options?.ruleBreakActive) && mode.ruleBreakSupported;
  const enforceConditions = options?.enforceWinningConditions ?? true;
  const isMysteryLocked = mode.id === 'mode-mystery' && options?.hotPlayerUnlocked === false;

  // Legendary Joker allocation for Balanced Mode (and any mode with allowLegendJokers):
  // Legends substitute for missing exact rarity slots (Elite -> Gold -> Silver),
  // but NEVER clear an exceeded rarity count and NEVER allow Bronze cards to satisfy exact targets.
  const jokerAllocationByRuleId = new Map<string, number>();
  let legendJokersUsed = 0;

  if (mode.allowLegendJokers && metrics.legendCount > 0) {
    let remainingJokers = metrics.legendCount;
    const priorityKinds: Array<ModeObjectiveRule['kind']> = [
      'EXACT_ELITE',
      'EXACT_GOLD',
      'EXACT_SILVER',
    ];
    for (const kind of priorityKinds) {
      if (remainingJokers <= 0) break;
      const rule = mode.objectives.find((r) => r.kind === kind && r.exact);
      if (!rule) continue;
      const rawCount =
        kind === 'EXACT_GOLD'
          ? metrics.goldCount
          : kind === 'EXACT_SILVER'
          ? metrics.silverCount
          : metrics.eliteCount;
      if (rawCount < rule.target) {
        const assign = Math.min(remainingJokers, rule.target - rawCount);
        if (assign > 0) {
          jokerAllocationByRuleId.set(rule.id, assign);
          remainingJokers -= assign;
          legendJokersUsed += assign;
        }
      }
    }
  }

  const objectives = mode.objectives.map((rule) => {
    if (isMysteryLocked && rule.kind === 'SPECIAL_TEAMMATES') {
      return {
        rule,
        current: 0,
        target: rule.target,
        passed: false,
        exceededInvalid: false,
        waivedByRuleBreak: false,
        progressText: 'LOCKED',
        statusLabel: 'LOCKED' as const,
      };
    }
    return evaluateSingleObjective(
      rule,
      metrics,
      totalMatchPoints,
      ruleBreak && !rule.cannotBypassByRuleBreak,
      jokerAllocationByRuleId.get(rule.id) ?? 0
    );
  });

  // If allowLegendJokers is true with exact rarity rules summing to 11, Bronze players cannot satisfy objectives.
  const allObjectivesStrictlyPassed =
    !isMysteryLocked &&
    objectives.every((o) => o.passed) &&
    (!mode.allowLegendJokers || metrics.bronzeCount === 0);

  const allPassed = enforceConditions
    ? metrics.isLegalXI && allObjectivesStrictlyPassed
    : metrics.isLegalXI;

  const koEval = mode.koRequirements.map((rule) =>
    evaluateSingleObjective(rule, metrics, totalMatchPoints, false)
  );
  const koObjectivesPassed =
    metrics.isLegalXI && (enforceConditions ? koEval.every((o) => o.passed) : true);
  const koFailedLabels = koEval.filter((o) => !o.passed).map((o) => o.rule.label);

  const incompleteCount = objectives.filter((o) => !o.passed).length;
  const exceededInvalidCount = objectives.filter((o) => o.exceededInvalid).length;

  return {
    objectives,
    allPassed,
    koObjectivesPassed,
    koFailedLabels,
    incompleteCount,
    exceededInvalidCount,
    legendJokersUsed,
  };
}

export function countGoldNonElite(cards: PlayerCard[]): number {
  return cards.filter((c) => getCardRarityKey(c) === 'GOLD').length;
}

export function countEliteOnly(cards: PlayerCard[]): number {
  return cards.filter((c) => getCardRarityKey(c) === 'ELITE' && !isLegendCard(c)).length;
}
