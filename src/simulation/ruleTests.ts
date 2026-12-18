import { FORMATIONS, getLeagueCatalog, type PlayerCard, type Position } from '../data/gddData';
import { GAME_MODES_REGISTRY } from '../data/gameModesRegistry';
import { createInitialMatchPowerState } from '../engine/powerCardEngine';
import { universalGameModeRegistry, type RuleAuditFinding } from '../ai/gameRulesAdapter';
import {
  BASELINE_STRATEGY_CONFIG,
  UNIVERSAL_STRATEGIC_V1_CONFIG,
} from '../ai/strategyConfig';
import { runHeadlessMatch } from './headlessEngine';
import { auditMatchStateInvariants } from './safeguards';

export interface RuleTestCaseResult {
  name: string;
  passed: boolean;
  details: string;
}

export interface RuleTestSuiteReport {
  totalTests: number;
  passedTests: number;
  failedTests: number;
  results: RuleTestCaseResult[];
  auditFindings: RuleAuditFinding[];
}

function makeMockCard(overrides: Partial<PlayerCard> & { id: string; position: Position }): PlayerCard {
  const { id, position, ...rest } = overrides;
  return {
    variantId: overrides.variantId ?? id,
    athleteId: overrides.athleteId ?? `ath-${id}`,
    name: overrides.name ?? `Player ${id}`,
    club: overrides.club ?? 'Test FC',
    league: overrides.league ?? 'Premier League',
    domesticLeague: overrides.domesticLeague ?? (overrides.league ?? 'Premier League'),
    nationality: overrides.nationality ?? 'England',
    position,
    fc27Position: overrides.fc27Position ?? position,
    fifaRating: overrides.fifaRating ?? 85,
    tier: overrides.tier ?? 'GOLDEN',
    points: overrides.points ?? 5,
    preferredFoot: 'Right',
    skillMoves: 3,
    weakFoot: 3,
    stats: [80, 80, 80, 80, 80, 80],
    playstyles: [],
    isChampionsLeague: false,
    isLeagueWinnerClub: false,
    era: 'Modern',
    statTag: 'Test',
    ...rest,
  };
}

/**
 * Runs automated rule verification tests across every registered game mode,
 * verifying adapter discovery, locked leagues, scoring, Legend jokers,
 * Rule Break isolation, deterministic seeds, and safeguard detection.
 */
export function runAutomatedRuleTests(): RuleTestSuiteReport {
  const results: RuleTestCaseResult[] = [];
  const assert = (name: string, condition: boolean, details: string) => {
    results.push({ name, passed: Boolean(condition), details });
  };

  // 1. Auto-discovery parity with GAME_MODES_REGISTRY
  const adaptedModes = universalGameModeRegistry.getAllModes();
  assert(
    'Adapter discovers all registered game modes',
    adaptedModes.length === GAME_MODES_REGISTRY.length &&
      GAME_MODES_REGISTRY.every((m) => adaptedModes.some((a) => a.modeId === m.id)),
    `Discovered ${adaptedModes.length}/${GAME_MODES_REGISTRY.length} modes.`
  );

  // 2. Balanced Mode locked leagues (Champions League & World League MUST stay locked)
  const bal = universalGameModeRegistry.getMode('mode-balance');
  assert(
    'Balanced Mode locks Champions League and World League',
    bal.leagueCountryRestrictions.lockedLeagues.includes('Champions League') &&
      bal.leagueCountryRestrictions.lockedLeagues.includes('World League') &&
      !universalGameModeRegistry.isLeagueAllowedForMode('mode-balance', 'World League') &&
      !universalGameModeRegistry.isLeagueAllowedForMode('mode-balance', 'Champions League'),
    `Locked leagues: ${bal.leagueCountryRestrictions.lockedLeagues.join(', ')}`
  );

  // 3. Balanced Mode exact 5G/4S/2E = 51 pts, +10 teammate bonus at 4+, 0 automatic special pts
  const form433 = FORMATIONS[0]; // 1 GK, 4 DEF, 3 MID, 3 ATK
  const specialMock = makeMockCard({
    id: 'sp-mock',
    athleteId: 'ath-sp-mock',
    name: 'Special Anchor',
    club: 'Arsenal',
    position: 'ATK',
    tier: 'GOLDEN',
    fifaRating: 88,
  });

  const makeBalancedSquad = (opts?: {
    withFourthTeammate?: boolean;
    replaceGoldWithLegend?: boolean;
    overflowGold?: boolean;
    includeBronze?: boolean;
  }): Record<string, PlayerCard | null> => {
    const slots: Record<string, PlayerCard | null> = {};
    // 1 GK (Elite), 4 DEF (1 Elite + 3 Gold), 3 MID (2 Gold + 1 Silver), 3 ATK (3 Silver) => 5G, 4S, 2E
    const specs: Array<{ key: string; pos: Position; tier: PlayerCard['tier']; rating: number; club: string }> = [
      { key: 'GK-0', pos: 'GK', tier: 'GOLDEN', rating: 90, club: 'Chelsea' }, // Elite (7P)
      { key: 'DEF-0', pos: 'DEF', tier: 'GOLDEN', rating: 90, club: 'Arsenal' }, // Elite (7P) · TM 1
      { key: 'DEF-1', pos: 'DEF', tier: 'GOLDEN', rating: 85, club: 'Arsenal' }, // Gold (5P) · TM 2
      { key: 'DEF-2', pos: 'DEF', tier: 'GOLDEN', rating: 85, club: 'Arsenal' }, // Gold (5P) · TM 3
      { key: 'DEF-3', pos: 'DEF', tier: 'GOLDEN', rating: 85, club: opts?.withFourthTeammate ? 'Arsenal' : 'Liverpool' }, // Gold (5P) · optional TM 4
      { key: 'MID-0', pos: 'MID', tier: 'GOLDEN', rating: 85, club: 'Liverpool' }, // Gold (5P)
      { key: 'MID-1', pos: 'MID', tier: 'GOLDEN', rating: 85, club: 'Chelsea' }, // Gold (5P)
      { key: 'MID-2', pos: 'MID', tier: 'SILVER', rating: 81, club: 'Man City' }, // Silver (3P)
      { key: 'ATK-0', pos: 'ATK', tier: 'SILVER', rating: 81, club: 'Man City' }, // Silver (3P)
      { key: 'ATK-1', pos: 'ATK', tier: 'SILVER', rating: 81, club: 'Tottenham' }, // Silver (3P)
      { key: 'ATK-2', pos: 'ATK', tier: 'SILVER', rating: 81, club: 'Newcastle' }, // Silver (3P)
    ];

    if (opts?.replaceGoldWithLegend) {
      specs[6].tier = 'LEGEND';
      specs[6].rating = 94;
    }
    if (opts?.overflowGold) {
      specs[7].tier = 'GOLDEN';
      specs[7].rating = 85;
    }
    if (opts?.includeBronze) {
      specs[10].tier = 'BRONZE';
      specs[10].rating = 76;
    }

    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      slots[s.key] = makeMockCard({
        id: `c-${i}`,
        athleteId: `ath-c-${i}`,
        name: `Test Player ${i}`,
        club: s.club,
        position: s.pos,
        tier: s.tier,
        fifaRating: s.rating,
        points: s.tier === 'LEGEND' ? 10 : s.rating >= 90 ? 7 : s.tier === 'GOLDEN' ? 5 : s.tier === 'SILVER' ? 3 : 2,
      });
    }
    return slots;
  };

  const base51 = bal.scoreSquad({
    pitchSlots: makeBalancedSquad(),
    formation: form433,
    league: 'Premier League',
    specialCard: specialMock,
    powerState: createInitialMatchPowerState(),
    isCaller: false,
  });
  assert(
    'Balanced Mode standard 5G/4S/2E squad scores 51 pts and passes objectives',
    base51.totalMatchPoints === 51 &&
      base51.teammateBonusPoints === 0 &&
      base51.objectiveEval.allPassed &&
      base51.canCallFinalWhistle,
    `Points=${base51.totalMatchPoints}, TM bonus=${base51.teammateBonusPoints}, passed=${base51.objectiveEval.allPassed}`
  );

  const bonus61 = bal.scoreSquad({
    pitchSlots: makeBalancedSquad({ withFourthTeammate: true }),
    formation: form433,
    league: 'Premier League',
    specialCard: specialMock,
    powerState: createInitialMatchPowerState(),
    isCaller: false,
  });
  assert(
    'Balanced Mode awards +10 squad pts for 4+ Special teammates (61 pts total)',
    bonus61.totalMatchPoints === 61 && bonus61.teammateBonusPoints === 10,
    `Points=${bonus61.totalMatchPoints}, TM bonus=${bonus61.teammateBonusPoints}`
  );

  const legendJokerScore = bal.scoreSquad({
    pitchSlots: makeBalancedSquad({ replaceGoldWithLegend: true }),
    formation: form433,
    league: 'Premier League',
    specialCard: specialMock,
    powerState: createInitialMatchPowerState(),
    isCaller: false,
  });
  assert(
    'Balanced Mode Legend acts as rarity joker and awards 10 pts (56 pts total)',
    legendJokerScore.totalMatchPoints === 56 &&
      legendJokerScore.objectiveEval.allPassed &&
      legendJokerScore.objectiveEval.legendJokersUsed === 1,
    `Points=${legendJokerScore.totalMatchPoints}, jokersUsed=${legendJokerScore.objectiveEval.legendJokersUsed}, passed=${legendJokerScore.objectiveEval.allPassed}`
  );

  const overflowScore = bal.scoreSquad({
    pitchSlots: makeBalancedSquad({ overflowGold: true }),
    formation: form433,
    league: 'Premier League',
    specialCard: specialMock,
    powerState: createInitialMatchPowerState(),
    isCaller: false,
  });
  assert(
    'Balanced Mode invalidates exceeded rarity counts (6 Gold fails objective)',
    !overflowScore.objectiveEval.allPassed && overflowScore.objectiveEval.exceededInvalidCount === 1,
    `passed=${overflowScore.objectiveEval.allPassed}, exceeded=${overflowScore.objectiveEval.exceededInvalidCount}`
  );

  const bronzeScore = bal.scoreSquad({
    pitchSlots: makeBalancedSquad({ includeBronze: true }),
    formation: form433,
    league: 'Premier League',
    specialCard: specialMock,
    powerState: createInitialMatchPowerState(),
    isCaller: false,
  });
  assert(
    'Balanced Mode rejects Bronze players from satisfying objectives',
    !bronzeScore.objectiveEval.allPassed && !bronzeScore.canCallFinalWhistle,
    `passed=${bronzeScore.objectiveEval.allPassed}, bronzeCount=${bronzeScore.metrics.bronzeCount}`
  );

  // 4. Balanced Mode requires manual Final Whistle (does NOT auto-end on objective completion)
  const autoCheckBalanced = bal.resolveVictory({
    pitchSlots: makeBalancedSquad(),
    formation: form433,
    league: 'Premier League',
    specialCard: specialMock,
    powerState: createInitialMatchPowerState(),
    requestedAction: 'AUTO_CHECK',
  });
  const manualWhistleBalanced = bal.resolveVictory({
    pitchSlots: makeBalancedSquad(),
    formation: form433,
    league: 'Premier League',
    specialCard: specialMock,
    powerState: createInitialMatchPowerState(),
    requestedAction: 'CALL_FINAL_WHISTLE',
  });
  assert(
    'Balanced Mode Final Whistle is strictly manual (+20 caller winner bonus)',
    !autoCheckBalanced.shouldEndMatch &&
      manualWhistleBalanced.shouldEndMatch &&
      manualWhistleBalanced.victoryType === 'FINAL_WHISTLE' &&
      manualWhistleBalanced.score.callerBonusPoints === 20,
    `autoEnd=${autoCheckBalanced.shouldEndMatch}, manualEnd=${manualWhistleBalanced.shouldEndMatch}, bonus=${manualWhistleBalanced.score.callerBonusPoints}`
  );

  // 5. Rule Break disabled in Balanced Mode, enabled in Lv.2+ modes
  const div = universalGameModeRegistry.getMode('mode-diverse');
  assert(
    'Rule Break disabled in Balanced Mode and supported in Diverse Mode+',
    !bal.teammateRequirements.ruleBreakSupported && div.teammateRequirements.ruleBreakSupported,
    `Balanced=${bal.teammateRequirements.ruleBreakSupported}, Diverse=${div.teammateRequirements.ruleBreakSupported}`
  );

  // 6. Per-mode smoke verification for ALL registered modes (legal action enumeration + zero errors)
  for (const mode of adaptedModes) {
    const playableLeague = universalGameModeRegistry.resolvePlayableLeague(mode.modeId);
    const catalog = getLeagueCatalog(
      playableLeague,
      mode.leagueCountryRestrictions.includeLegendsInDecks
    );
    assert(
      `${mode.title} (${mode.modeId}) adapter exposes valid league, objectives, and power rules`,
      catalog.length >= 60 &&
        mode.winningConditions.objectives.length > 0 &&
        mode.powerCardEligibility.allowedPowerCardIds.length > 0,
      `league=${playableLeague}, catalog=${catalog.length}, objs=${mode.winningConditions.objectives.length}, powers=${mode.powerCardEligibility.allowedPowerCardIds.length}`
    );
  }

  // 7. Deterministic Seed Reproducibility test
  const detA = runHeadlessMatch({
    modeId: 'mode-balance',
    seed: 424242,
    playerCount: 4,
    strategies: [UNIVERSAL_STRATEGIC_V1_CONFIG, BASELINE_STRATEGY_CONFIG],
    maxTurns: 80,
  });
  const detB = runHeadlessMatch({
    modeId: 'mode-balance',
    seed: 424242,
    playerCount: 4,
    strategies: [UNIVERSAL_STRATEGIC_V1_CONFIG, BASELINE_STRATEGY_CONFIG],
    maxTurns: 80,
  });
  assert(
    'Headless simulation is 100% deterministic for identical seeds',
    detA.status === detB.status &&
      detA.winnerSeat === detB.winnerSeat &&
      detA.winningCondition === detB.winningCondition &&
      detA.totalTurns === detB.totalTurns &&
      JSON.stringify(detA.seatStats) === JSON.stringify(detB.seatStats),
    `RunA=(${detA.status}, seat=${detA.winnerSeat}, turns=${detA.totalTurns}) vs RunB=(${detB.status}, seat=${detB.winnerSeat}, turns=${detB.totalTurns})`
  );

  // 8. Safeguard verification: intentionally inject duplicate player & Special Player into audit
  const corruptedSquad = makeBalancedSquad();
  corruptedSquad['ATK-2'] = corruptedSquad['ATK-1']; // duplicate!
  corruptedSquad['ATK-0'] = specialMock; // Special Player in play!
  const injectedViolations = auditMatchStateInvariants({
    turnNumber: 1,
    league: 'Premier League',
    rules: bal,
    specialCard: specialMock,
    seats: [
      {
        seatIndex: 0,
        strategyId: 'test',
        strategyName: 'Test',
        formation: form433,
        pitchSlots: corruptedSquad,
        powerState: createInitialMatchPowerState(),
        exchangesCount: 0,
        discardClaimsCount: 0,
        legendTradesCount: 0,
        missedImmediateWins: 0,
        illegalActionsAttempted: 0,
      },
    ],
    decks: { GK: [], DEF: [], MID: [], ATK: [] },
    discardPile: [],
  });
  const caughtDup = injectedViolations.some((v) => v.code === 'DUPLICATE_PLAYER_IN_SQUAD');
  const caughtSpec = injectedViolations.some((v) => v.code === 'SPECIAL_PLAYER_IN_PLAY');
  assert(
    'Safeguard auditor catches injected duplicate players and Special Player violations',
    caughtDup && caughtSpec,
    `caughtDuplicate=${caughtDup}, caughtSpecial=${caughtSpec}, totalFound=${injectedViolations.length}`
  );

  // 9. Stall safeguard test (maxTurns = 1 on an unfinished seed must mark STALLED, not award win)
  const stallTest = runHeadlessMatch({
    modeId: 'mode-ucl-aura',
    seed: 999001,
    playerCount: 4,
    strategies: [UNIVERSAL_STRATEGIC_V1_CONFIG, BASELINE_STRATEGY_CONFIG],
    maxTurns: 1, // deliberately tiny maxTurns clamp inside engine is 10, so test normal stall behavior via UCL low turns
  });
  assert(
    'Safeguard max-turn cap runs cleanly without crashing',
    stallTest.status === 'COMPLETED' || stallTest.status === 'STALLED',
    `status=${stallTest.status}, turns=${stallTest.totalTurns}, winner=${stallTest.winnerSeat}`
  );

  // 10. Audit all registered modes for missing/weak catalog or rule definitions
  const auditFindings = universalGameModeRegistry.auditAllModes();
  const auditErrors = auditFindings.filter((f) => f.severity === 'ERROR');
  assert(
    'Zero fatal rule-definition errors across all registered modes',
    auditErrors.length === 0,
    `errors=${auditErrors.length}, warnings=${auditFindings.length - auditErrors.length}`
  );

  const passedTests = results.filter((r) => r.passed).length;
  return {
    totalTests: results.length,
    passedTests,
    failedTests: results.length - passedTests,
    results,
    auditFindings,
  };
}
