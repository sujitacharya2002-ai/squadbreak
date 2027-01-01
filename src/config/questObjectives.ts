import type { PlayerCard } from '../data/gddData.ts';
import { getCardRarityKey, isLegendCard, isSpecialPlayerTeammate } from '../data/playerMetadata.ts';

export type QuestObjectiveId =
  | 'BALANCED'
  | 'DREAM_TEAM'
  | 'HIGH_RATE'
  | 'GOLD_MINE'
  | 'HOT_POT';

export type QuestStatus =
  | 'IN_PROGRESS'
  | 'OBJECTIVE_MET'
  | 'TEAMMATES_MET'
  | 'QUEST_COMPLETE';

export interface QuestObjectiveDef {
  id: QuestObjectiveId;
  name: string;
  tagline: string;
  requirement: string;
  shortRequirement: string;
  hotTeammatesRequired: number;
}

export const QUEST_MAX_ROUNDS = 18;
export const QUEST_HIGH_RATE_TARGET = 85;
export const QUEST_DREAM_TEAM_TARGET = 3;
export const QUEST_GOLD_MINE_TARGET = 8;
export const QUEST_HOT_POT_TARGET = 4;
export const QUEST_STANDARD_TEAMMATE_TARGET = 3;
export const QUEST_EXACT_GOLD_TO_REVEAL = 5;
export const QUEST_FINAL_WHISTLE_BONUS = 10;
export const QUEST_BALANCED_TARGET = {
  silver: 4,
  gold: 5,
  elite: 2,
} as const;

/** Exact 5 Quest Objectives — no extra objectives without approval. */
export const QUEST_OBJECTIVES: readonly QuestObjectiveDef[] = [
  {
    id: 'BALANCED',
    name: 'Balanced',
    tagline: 'Every tier plays its part.',
    requirement: '4 Silver, 5 Gold, and 2 Elite players (Legends substitute without double-counting; Bronze does not count) + 3 Hot Teammates.',
    shortRequirement: '4S · 5G · 2E (LEG subs) + 3 TM',
    hotTeammatesRequired: QUEST_STANDARD_TEAMMATE_TARGET,
  },
  {
    id: 'DREAM_TEAM',
    name: 'DreamTeam',
    tagline: 'Legends define the squad.',
    requirement: 'At least 3 Legend players + 3 Hot Teammates.',
    shortRequirement: '3+ Legends + 3 TM',
    hotTeammatesRequired: QUEST_STANDARD_TEAMMATE_TARGET,
  },
  {
    id: 'HIGH_RATE',
    name: 'HighRate',
    tagline: 'Push the squad rating to the top.',
    requirement: 'At least 85 total squad points (XI + active power card bonuses) + 3 Hot Teammates.',
    shortRequirement: '85+ Squad PTS + 3 TM',
    hotTeammatesRequired: QUEST_STANDARD_TEAMMATE_TARGET,
  },
  {
    id: 'GOLD_MINE',
    name: 'GoldMine',
    tagline: 'Gold and Legends only.',
    requirement: 'At least 8 Gold or Legend players combined (Elite/Silver/Bronze do not count) + 3 Hot Teammates.',
    shortRequirement: '8+ Gold/Legend + 3 TM',
    hotTeammatesRequired: QUEST_STANDARD_TEAMMATE_TARGET,
  },
  {
    id: 'HOT_POT',
    name: 'HotPot',
    tagline: 'Pure club chemistry.',
    requirement: 'At least 4 Hot Teammates (no tier or score requirement).',
    shortRequirement: '4+ Hot Teammates',
    hotTeammatesRequired: QUEST_HOT_POT_TARGET,
  },
] as const;

export const QUEST_OBJECTIVE_BY_ID: Record<QuestObjectiveId, QuestObjectiveDef> = Object.fromEntries(
  QUEST_OBJECTIVES.map((o) => [o.id, o])
) as Record<QuestObjectiveId, QuestObjectiveDef>;

export interface QuestObjectiveSnapshot {
  id: QuestObjectiveId;
  name: string;
  tagline: string;
  requirement: string;
  shortRequirement: string;
  primaryLabel: string;
  primaryCurrent: number;
  primaryTarget: number;
  primaryProgressText: string;
  primaryMet: boolean;
  hotTeammatesCount: number;
  hotTeammatesRequired: number;
  teammatesMet: boolean;
  squadPoints: number;
  exactGoldCount: number;
  legendCount: number;
  completed: boolean;
  status: QuestStatus;
  statusLabel: string;
  /** Ratio 0..1 of overall objective progress for incomplete round-limit tiebreakers. */
  objectiveRatio: number;
  /** Ratio 0..1 of Hot Teammate progress for incomplete round-limit tiebreakers. */
  chemistryRatio: number;
  /** Optional detailed tier breakdown for Balanced / GoldMine displays. */
  balancedDetail?: {
    silver: number;
    gold: number;
    elite: number;
    legends: number;
    bronze: number;
    silverNeeded: number;
    goldNeeded: number;
    eliteNeeded: number;
  };
  goldMineDetail?: {
    gold: number;
    legends: number;
    combined: number;
  };
}

export function countExactGoldCards(pitchSlots: Record<string, PlayerCard | null>): number {
  let count = 0;
  for (const card of Object.values(pitchSlots)) {
    if (!card) continue;
    const rarity = getCardRarityKey(card);
    if (rarity === 'GOLD' || rarity === 'ELITE' || rarity === 'LEGEND') {
      count += 1;
    }
  }
  return count;
}

export function countTierBreakdown(pitchSlots: Record<string, PlayerCard | null>) {
  let bronze = 0;
  let silver = 0;
  let gold = 0;
  let elite = 0;
  let legends = 0;
  for (const card of Object.values(pitchSlots)) {
    if (!card) continue;
    const rarity = getCardRarityKey(card);
    if (rarity === 'LEGEND') legends += 1;
    else if (rarity === 'ELITE') elite += 1;
    else if (rarity === 'GOLD') gold += 1;
    else if (rarity === 'SILVER') silver += 1;
    else bronze += 1;
  }
  return { bronze, silver, gold, elite, legends };
}

/**
 * Evaluates Balanced (4 Silver, 5 Gold, 2 Elite) with Legend substitution.
 * Each Legend satisfies at most one missing slot across Silver/Gold/Elite (never double-counted).
 * Bronze never counts.
 */
export function evaluateBalancedAllocation(pitchSlots: Record<string, PlayerCard | null>) {
  const counts = countTierBreakdown(pitchSlots);
  const silverGap = Math.max(0, QUEST_BALANCED_TARGET.silver - counts.silver);
  const goldGap = Math.max(0, QUEST_BALANCED_TARGET.gold - counts.gold);
  const eliteGap = Math.max(0, QUEST_BALANCED_TARGET.elite - counts.elite);
  const totalMissing = silverGap + goldGap + eliteGap;
  const satisfiedSlots = 11 - totalMissing;
  const coveredByLegends = Math.min(counts.legends, totalMissing);
  const current = satisfiedSlots + coveredByLegends;
  const passed =
    counts.bronze === 0 &&
    counts.silver <= QUEST_BALANCED_TARGET.silver &&
    counts.gold <= QUEST_BALANCED_TARGET.gold &&
    counts.elite <= QUEST_BALANCED_TARGET.elite &&
    counts.legends >= totalMissing &&
    totalMissing === coveredByLegends;

  return {
    passed,
    current,
    target: 11,
    counts,
    silverNeeded: silverGap,
    goldNeeded: goldGap,
    eliteNeeded: eliteGap,
  };
}

export function evaluateQuestObjective(params: {
  objectiveId: QuestObjectiveId;
  pitchSlots: Record<string, PlayerCard | null>;
  hotTeammatesCount: number;
  squadPoints: number;
}): QuestObjectiveSnapshot {
  const { objectiveId, pitchSlots, hotTeammatesCount, squadPoints } = params;
  const def = QUEST_OBJECTIVE_BY_ID[objectiveId];
  const counts = countTierBreakdown(pitchSlots);
  const hotTeammatesRequired = def.hotTeammatesRequired;
  const teammatesMet = hotTeammatesCount >= hotTeammatesRequired;

  let primaryLabel = '';
  let primaryCurrent = 0;
  let primaryTarget = 1;
  let primaryProgressText = '';
  let primaryMet = false;
  let balancedDetail: QuestObjectiveSnapshot['balancedDetail'];
  let goldMineDetail: QuestObjectiveSnapshot['goldMineDetail'];

  if (objectiveId === 'BALANCED') {
    const bal = evaluateBalancedAllocation(pitchSlots);
    primaryLabel = 'Balanced XI';
    primaryCurrent = bal.current;
    primaryTarget = 11;
    primaryMet = bal.passed;
    primaryProgressText = `S ${counts.silver}/4 · G ${counts.gold}/5 · E ${counts.elite}/2${
      counts.legends > 0 ? ` · L ${counts.legends}` : ''
    }`;
    balancedDetail = {
      silver: counts.silver,
      gold: counts.gold,
      elite: counts.elite,
      legends: counts.legends,
      bronze: counts.bronze,
      silverNeeded: bal.silverNeeded,
      goldNeeded: bal.goldNeeded,
      eliteNeeded: bal.eliteNeeded,
    };
  } else if (objectiveId === 'DREAM_TEAM') {
    primaryLabel = 'Legends';
    primaryCurrent = counts.legends;
    primaryTarget = QUEST_DREAM_TEAM_TARGET;
    primaryMet = counts.legends >= QUEST_DREAM_TEAM_TARGET;
    primaryProgressText = `${counts.legends}/${QUEST_DREAM_TEAM_TARGET} Legends`;
  } else if (objectiveId === 'HIGH_RATE') {
    primaryLabel = 'Squad Points';
    primaryCurrent = squadPoints;
    primaryTarget = QUEST_HIGH_RATE_TARGET;
    primaryMet = squadPoints >= QUEST_HIGH_RATE_TARGET;
    primaryProgressText = `${squadPoints}/${QUEST_HIGH_RATE_TARGET} PTS`;
  } else if (objectiveId === 'GOLD_MINE') {
    const combined = counts.gold + counts.legends;
    primaryLabel = 'Gold + Legend';
    primaryCurrent = combined;
    primaryTarget = QUEST_GOLD_MINE_TARGET;
    primaryMet = combined >= QUEST_GOLD_MINE_TARGET;
    primaryProgressText = `${combined}/${QUEST_GOLD_MINE_TARGET} (${counts.gold}G + ${counts.legends}L)`;
    goldMineDetail = {
      gold: counts.gold,
      legends: counts.legends,
      combined,
    };
  } else {
    // HOT_POT — chemistry only (4 Hot Teammates replaces 3, not added to it)
    primaryLabel = 'Hot Teammates';
    primaryCurrent = hotTeammatesCount;
    primaryTarget = QUEST_HOT_POT_TARGET;
    primaryMet = teammatesMet;
    primaryProgressText = `${hotTeammatesCount}/${QUEST_HOT_POT_TARGET} TM`;
  }

  const completed = primaryMet && teammatesMet;
  const status: QuestStatus = completed
    ? 'QUEST_COMPLETE'
    : primaryMet
    ? 'OBJECTIVE_MET'
    : teammatesMet
    ? 'TEAMMATES_MET'
    : 'IN_PROGRESS';
  const statusLabel =
    status === 'QUEST_COMPLETE'
      ? 'Quest Complete'
      : status === 'OBJECTIVE_MET'
      ? 'Need Hot TM'
      : status === 'TEAMMATES_MET'
      ? 'Need Objective'
      : 'In Progress';

  const objectiveRatio = Math.min(1, Math.max(0, primaryCurrent / Math.max(1, primaryTarget)));
  const chemistryRatio = Math.min(
    1,
    Math.max(0, hotTeammatesCount / Math.max(1, hotTeammatesRequired))
  );

  return {
    id: objectiveId,
    name: def.name,
    tagline: def.tagline,
    requirement: def.requirement,
    shortRequirement: def.shortRequirement,
    primaryLabel,
    primaryCurrent,
    primaryTarget,
    primaryProgressText,
    primaryMet,
    hotTeammatesCount,
    hotTeammatesRequired,
    teammatesMet,
    squadPoints,
    exactGoldCount: counts.gold + counts.elite + counts.legends,
    legendCount: counts.legends,
    completed,
    status,
    statusLabel,
    objectiveRatio,
    chemistryRatio,
    balancedDetail,
    goldMineDetail,
  };
}

/** Validates achievability against the selected league's pool before picking a Quest objective. */
export function selectFeasibleQuestObjective(params: {
  catalog: PlayerCard[];
  seatCount: number;
  rng?: () => number;
}): QuestObjectiveId {
  const { catalog, seatCount, rng = Math.random } = params;
  let silverCount = 0;
  let goldCount = 0;
  let eliteCount = 0;
  let legendCount = 0;
  const clubCounts = new Map<string, number>();

  for (const c of catalog) {
    const r = getCardRarityKey(c);
    if (r === 'LEGEND') legendCount += 1;
    else if (r === 'ELITE') eliteCount += 1;
    else if (r === 'GOLD') goldCount += 1;
    else if (r === 'SILVER') silverCount += 1;
    const clubKey = (c.club || '').trim().toLowerCase();
    if (clubKey && !isLegendCard(c)) {
      clubCounts.set(clubKey, (clubCounts.get(clubKey) ?? 0) + 1);
    }
  }

  let maxClubMates = 0;
  for (const cnt of clubCounts.values()) {
    if (cnt > maxClubMates) maxClubMates = cnt;
  }

  const candidates: QuestObjectiveId[] = [];
  if (silverCount >= 4 && goldCount >= 5 && eliteCount >= 2) candidates.push('BALANCED');
  if (legendCount >= 3 * Math.min(2, seatCount)) candidates.push('DREAM_TEAM');
  if (eliteCount + goldCount + legendCount >= 11 && maxClubMates >= 3) candidates.push('HIGH_RATE');
  if (goldCount + legendCount >= 8 * Math.min(2, seatCount)) candidates.push('GOLD_MINE');
  if (maxClubMates >= 4) candidates.push('HOT_POT');

  const pool = candidates.length > 0 ? candidates : (['BALANCED', 'HIGH_RATE', 'GOLD_MINE'] as QuestObjectiveId[]);
  const idx = Math.floor(rng() * pool.length) % pool.length;
  return pool[idx];
}

export interface QuestRankingInput {
  completed: boolean;
  squadPoints: number;
  hotTeammates: number;
  completedSince: number | null;
  objectiveRatio: number;
  chemistryRatio: number;
}

/**
 * Quest ranking rules (§20):
 * 1. Completed Quest before incomplete.
 * 2. Among completed: highest squad score -> highest Hot Teammates -> earliest uninterrupted completion.
 * 3. Among incomplete (round limit reached): objective progress -> chemistry progress -> squad score.
 */
export function compareQuestRankings(a: QuestRankingInput, b: QuestRankingInput): number {
  if (a.completed !== b.completed) return a.completed ? -1 : 1;
  if (a.completed && b.completed) {
    if (b.squadPoints !== a.squadPoints) return b.squadPoints - a.squadPoints;
    if (b.hotTeammates !== a.hotTeammates) return b.hotTeammates - a.hotTeammates;
    const aTime = a.completedSince ?? Number.MAX_SAFE_INTEGER;
    const bTime = b.completedSince ?? Number.MAX_SAFE_INTEGER;
    if (aTime !== bTime) return aTime - bTime;
    return 0;
  }
  if (b.objectiveRatio !== a.objectiveRatio) return b.objectiveRatio - a.objectiveRatio;
  if (b.chemistryRatio !== a.chemistryRatio) return b.chemistryRatio - a.chemistryRatio;
  if (b.squadPoints !== a.squadPoints) return b.squadPoints - a.squadPoints;
  return b.hotTeammates - a.hotTeammates;
}

const NATION_TO_CONTINENT: Record<string, string> = {
  // Europe
  albania: 'Europe', andorra: 'Europe', armenia: 'Europe', austria: 'Europe', azerbaijan: 'Europe',
  belarus: 'Europe', belgium: 'Europe', 'bosnia and herzegovina': 'Europe', bosnia: 'Europe', bulgaria: 'Europe',
  croatia: 'Europe', cyprus: 'Europe', 'czech republic': 'Europe', czechia: 'Europe', denmark: 'Europe',
  england: 'Europe', estonia: 'Europe', finland: 'Europe', france: 'Europe', georgia: 'Europe',
  germany: 'Europe', greece: 'Europe', hungary: 'Europe', iceland: 'Europe', ireland: 'Europe',
  'republic of ireland': 'Europe', italy: 'Europe', kosovo: 'Europe', latvia: 'Europe', lithuania: 'Europe',
  luxembourg: 'Europe', malta: 'Europe', moldova: 'Europe', montenegro: 'Europe', netherlands: 'Europe',
  holland: 'Europe', 'north macedonia': 'Europe', 'northern ireland': 'Europe', norway: 'Europe',
  poland: 'Europe', portugal: 'Europe', romania: 'Europe', russia: 'Europe', scotland: 'Europe',
  serbia: 'Europe', slovakia: 'Europe', slovenia: 'Europe', spain: 'Europe', sweden: 'Europe',
  switzerland: 'Europe', turkey: 'Europe', türkiye: 'Europe', ukraine: 'Europe', wales: 'Europe',
  // South America
  argentina: 'South America', bolivia: 'South America', brazil: 'South America', chile: 'South America',
  colombia: 'South America', ecuador: 'South America', paraguay: 'South America', peru: 'South America',
  uruguay: 'South America', venezuela: 'South America',
  // Africa
  algeria: 'Africa', angola: 'Africa', benin: 'Africa', 'burkina faso': 'Africa', burundi: 'Africa',
  cameroon: 'Africa', 'cape verde': 'Africa', 'cabo verde': 'Africa', 'dr congo': 'Africa', congo: 'Africa',
  egypt: 'Africa', 'equatorial guinea': 'Africa', gabon: 'Africa', gambia: 'Africa', ghana: 'Africa',
  guinea: 'Africa', 'guinea-bissau': 'Africa', 'ivory coast': 'Africa', "cote d'ivoire": 'Africa',
  "côte d'ivoire": 'Africa', kenya: 'Africa', liberia: 'Africa', libya: 'Africa', madagascar: 'Africa',
  mali: 'Africa', morocco: 'Africa', mozambique: 'Africa', nigeria: 'Africa', senegal: 'Africa',
  'sierra leone': 'Africa', 'south africa': 'Africa', tanzania: 'Africa', togo: 'Africa', tunisia: 'Africa',
  uganda: 'Africa', zambia: 'Africa', zimbabwe: 'Africa',
  // North & Central America
  canada: 'North America', 'costa rica': 'North America', cuba: 'North America', curacao: 'North America',
  curaçao: 'North America', 'dominican republic': 'North America', 'el salvador': 'North America',
  grenada: 'North America', guatemala: 'North America', haiti: 'North America', honduras: 'North America',
  jamaica: 'North America', mexico: 'North America', panama: 'North America', 'puerto rico': 'North America',
  'trinidad and tobago': 'North America', 'united states': 'North America', usa: 'North America',
  // Asia
  china: 'Asia', india: 'Asia', indonesia: 'Asia', iran: 'Asia', iraq: 'Asia', israel: 'Asia',
  japan: 'Asia', jordan: 'Asia', 'korea republic': 'Asia', 'south korea': 'Asia', kuwait: 'Asia',
  lebanon: 'Asia', oman: 'Asia', qatar: 'Asia', 'saudi arabia': 'Asia', syria: 'Asia',
  thailand: 'Asia', 'united arab emirates': 'Asia', uae: 'Asia', uzbekistan: 'Asia', vietnam: 'Asia',
  // Oceania
  australia: 'Oceania', 'new zealand': 'Oceania', fiji: 'Oceania',
};

export function getCardContinent(card: PlayerCard | null | undefined): string {
  if (!card?.nationality) return 'World';
  const key = card.nationality.trim().toLowerCase();
  return NATION_TO_CONTINENT[key] ?? 'Europe';
}

export function isCandidateHotTeammate(
  card: PlayerCard | null | undefined,
  specialCard: PlayerCard | null | undefined
): boolean {
  if (!card || !specialCard) return false;
  return isSpecialPlayerTeammate(card, specialCard);
}
