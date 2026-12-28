import {
  buildSingleLeagueMatchPool,
  FORMATIONS,
  getAllCombinedWorldLegends,
  getLeagueCatalog,
  getLeagueLegends,
  type FormationSpec,
  type LeagueName,
  type PlayerCard,
  type Position,
} from '../data/gddData';
import {
  getAllAvailableLegendsWithExtended,
  getHotTeammateGroupKey,
  isLegendCard,
} from '../data/playerMetadata';
import type { PowerCardId } from '../data/powerCardsRegistry';
import {
  activateBonusPowerCard,
  buildUnavailablePool,
  createInitialMatchPowerState,
  executeLegendaryTradePower,
  type MatchUnavailablePool,
} from '../engine/powerCardEngine';
import {
  createSeededRng,
  shuffleWithRng,
  type VictoryType,
} from '../engine/matchEngine';
import {
  ALL_POSITIONS,
  universalGameModeRegistry,
  type AdaptedGameModeRules,
} from '../ai/gameRulesAdapter';
import {
  createBotAgentFromConfig,
  type BotAgent,
  type BotVisibleGameState,
  type VisibleOpponentTelemetry,
} from '../ai/universalBotEngine';
import {
  auditMatchStateInvariants,
  auditVictoryValidity,
  hasImmediatePostDrawWinOpportunity,
  type HeadlessSeatState,
} from './safeguards';
import type {
  BatchSimulationConfig,
  BatchSimulationReport,
  ModeBenchmarkSummary,
  RuleViolation,
  SeatMatchStats,
  SimulationActionLogEntry,
  SimulationMatchConfig,
  SimulationMatchResult,
  SimulationStatus,
  StrategyPerformanceSummary,
} from './simulationTypes';

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function getPitchCards(pitchSlots: Record<string, PlayerCard | null>): PlayerCard[] {
  return Object.values(pitchSlots).filter((c): c is PlayerCard => c !== null);
}

function dealFormationXI(
  decks: Record<Position, PlayerCard[]>,
  formation: FormationSpec,
  rng: () => number
): Record<string, PlayerCard | null> {
  const pitchSlots: Record<string, PlayerCard | null> = {};
  for (const pos of ALL_POSITIONS) {
    for (let i = 0; i < formation.slots[pos]; i++) {
      pitchSlots[`${pos}-${i}`] = null;
    }
  }

  for (const pos of ALL_POSITIONS) {
    for (let i = 0; i < formation.slots[pos]; i++) {
      const queue = decks[pos];
      if (queue.length === 0) continue;

      const ownedIds = new Set<string>();
      const ownedNames = new Set<string>();
      for (const c of Object.values(pitchSlots)) {
        if (!c) continue;
        ownedIds.add(c.athleteId);
        ownedNames.add(c.name.trim().toLowerCase());
      }

      const validIndices: number[] = [];
      for (let k = 0; k < queue.length; k++) {
        const card = queue[k];
        const norm = card.name.trim().toLowerCase();
        if (!ownedIds.has(card.athleteId) && !ownedNames.has(norm)) {
          validIndices.push(k);
        }
      }

      if (validIndices.length > 0) {
        const pick = validIndices[Math.floor(rng() * validIndices.length)];
        pitchSlots[`${pos}-${i}`] = queue.splice(pick, 1)[0];
      } else {
        const fallback = Math.floor(rng() * queue.length);
        pitchSlots[`${pos}-${i}`] = queue.splice(fallback, 1)[0];
      }
    }
  }

  return pitchSlots;
}

const catalogCache = new Map<string, PlayerCard[]>();
const matchPoolCache = new Map<string, PlayerCard[]>();
let cachedAllLegendIds: Set<string> | null = null;
let cachedAllLegendNames: Set<string> | null = null;

function getCachedLeagueCatalog(league: LeagueName, includeLegends: boolean): PlayerCard[] {
  const key = `${league}|${includeLegends ? '1' : '0'}`;
  let cached = catalogCache.get(key);
  if (!cached) {
    cached = getLeagueCatalog(league, includeLegends);
    catalogCache.set(key, cached);
  }
  return cached;
}

function getCachedMatchPool(league: LeagueName, includeLegends: boolean): PlayerCard[] {
  const key = `${league}|${includeLegends ? '1' : '0'}`;
  let cached = matchPoolCache.get(key);
  if (!cached) {
    cached = buildSingleLeagueMatchPool(league, includeLegends);
    matchPoolCache.set(key, cached);
  }
  return cached;
}

function getAllKnownLegendKeys(): { ids: Set<string>; names: Set<string> } {
  if (!cachedAllLegendIds || !cachedAllLegendNames) {
    const allLegs = getAllAvailableLegendsWithExtended(getAllCombinedWorldLegends());
    cachedAllLegendIds = new Set(allLegs.map((l) => l.athleteId));
    cachedAllLegendNames = new Set(allLegs.map((l) => l.name.trim().toLowerCase()));
  }
  return { ids: cachedAllLegendIds, names: cachedAllLegendNames };
}

function buildOtherSquadsPool(
  seats: HeadlessSeatState[],
  activeSeatIndex: number,
  specialCard: PlayerCard
): MatchUnavailablePool {
  const cards: Array<PlayerCard | null | undefined> = [specialCard];
  for (const s of seats) {
    if (s.seatIndex === activeSeatIndex) continue;
    cards.push(...getPitchCards(s.pitchSlots));
  }
  return buildUnavailablePool(cards);
}

/**
 * Builds the exact match-wide unavailability pool for Legend Trade lookups
 * in O(activeSquads + discard + deckLegends) instead of O(3800) deck scans.
 */
function buildFastLegendTradePool(
  seats: HeadlessSeatState[],
  activeSeatIndex: number,
  specialCard: PlayerCard,
  deckLegendCards: Map<string, PlayerCard>,
  discardPile: PlayerCard[]
): MatchUnavailablePool {
  const cards: Array<PlayerCard | null | undefined> = [specialCard, ...discardPile];
  for (const s of seats) {
    if (s.seatIndex === activeSeatIndex) continue;
    cards.push(...getPitchCards(s.pitchSlots));
  }
  for (const leg of deckLegendCards.values()) {
    cards.push(leg);
  }
  return buildUnavailablePool(cards);
}

function buildVisibleOpponents(
  seats: HeadlessSeatState[],
  activeSeatIndex: number
): VisibleOpponentTelemetry[] {
  const result: VisibleOpponentTelemetry[] = [];
  for (const s of seats) {
    if (s.seatIndex === activeSeatIndex) continue;
    const bonusCount = Object.entries(s.powerState.bonusPointsByCard).filter(
      ([, pts]) => (pts ?? 0) > 0
    ).length;
    result.push({
      seatIndex: s.seatIndex,
      formationCode: s.formation.code,
      powerActivationsCount: s.powerState.activationsUsed,
      legendTradesCount: s.legendTradesCount,
      bonusPowersActivatedCount: bonusCount,
      publicBonusPointsAwarded: s.powerState.directBonusPointsTotal,
      discardClaimsCount: s.discardClaimsCount,
      exchangesCount: s.exchangesCount,
    });
  }
  return result;
}

function finalizeSeatStats(params: {
  seats: HeadlessSeatState[];
  rules: AdaptedGameModeRules;
  league: LeagueName;
  specialCard: PlayerCard;
  winnerSeat: number | null;
  finishType: VictoryType | null;
}): SeatMatchStats[] {
  const { seats, rules, league, specialCard, winnerSeat, finishType } = params;

  return seats.map((s) => {
    const scored = rules.scoreSquad({
      pitchSlots: s.pitchSlots,
      formation: s.formation,
      league,
      specialCard,
      powerState: s.powerState,
      isCaller: winnerSeat === s.seatIndex,
      finishType,
    });

    const powerActivationsByCard: Partial<Record<PowerCardId, number>> = {};
    for (const [k, v] of Object.entries(s.powerState.usageCounts)) {
      if (v > 0) {
        powerActivationsByCard[k as PowerCardId] = v;
      }
    }

    return {
      seatIndex: s.seatIndex,
      strategyId: s.strategyId,
      strategyName: s.strategyName,
      formationCode: s.formation.code,
      finalPoints: scored.totalMatchPoints,
      rawSquadPoints:
        scored.baseSquadPoints + scored.teammateBonusPoints + scored.directBonusPoints,
      teammateBonusPoints: scored.teammateBonusPoints,
      directBonusPoints: scored.directBonusPoints,
      callerBonusPoints: scored.callerBonusPoints,
      penaltyPoints: scored.modePenaltyPoints,
      objectivesCompleted: scored.objectiveEval.objectives.filter((o) => o.passed).length,
      objectivesTotal: scored.objectiveEval.objectives.length,
      allObjectivesPassed: scored.objectiveEval.allPassed,
      exchangesCount: s.exchangesCount,
      discardClaimsCount: s.discardClaimsCount,
      legendTradesCount: s.legendTradesCount,
      powerCardsUsed: s.powerState.activationsUsed,
      powerActivationsByCard,
      missedImmediateWins: s.missedImmediateWins,
      illegalActionsAttempted: s.illegalActionsAttempted,
    };
  });
}

/**
 * Executes a single deterministic headless bot-vs-bot match using exact production rules.
 * Zero UI, zero timers, zero DOM, zero audio — runs in milliseconds.
 */
export function runHeadlessMatch(config: SimulationMatchConfig): SimulationMatchResult {
  const startTime = nowMs();
  const rules = universalGameModeRegistry.getMode(config.modeId);
  const league = universalGameModeRegistry.resolvePlayableLeague(config.modeId, config.league);
  const playerCount = Math.max(2, Math.min(4, config.playerCount ?? 4));
  const maxTurns = Math.max(1, config.maxTurns ?? 90);
  const enableStrictAudit = config.enableStrictAudit ?? true;
  const recordFullLogOnFailure = config.recordFullLogOnFailure ?? true;

  const rng = createSeededRng(config.seed);
  const violations: RuleViolation[] = [];
  const errors: string[] = [];
  const actionLog: SimulationActionLogEntry[] = [];

  if (!config.strategies || config.strategies.length === 0) {
    return {
      modeId: config.modeId,
      modeTitle: rules.title,
      league,
      seed: config.seed,
      status: 'ERROR',
      strategies: [],
      winnerSeat: null,
      winnerStrategyId: null,
      winningCondition: 'ERROR',
      totalTurns: 0,
      durationMs: Math.max(0, nowMs() - startTime),
      seatStats: [],
      ruleViolations: [],
      errors: ['No bot strategies provided to runHeadlessMatch.'],
    };
  }

  let seats: HeadlessSeatState[] = [];
  let specialCard: PlayerCard | null = null;
  let totalTurns = 0;

  try {
    // 1. Pick Special Player identically to production TacticalSandbox.tsx
    const leagueBase = getCachedLeagueCatalog(league, false).filter((c) => !isLegendCard(c));
    const groupFreq = new Map<string, number>();
    for (const c of leagueBase) {
      const gKey = getHotTeammateGroupKey(c);
      groupFreq.set(gKey, (groupFreq.get(gKey) ?? 0) + 1);
    }
    const minGroupSize = league === 'World Cup' ? 8 : 4;
    const eligibleSpecial = leagueBase.filter((c) => (groupFreq.get(getHotTeammateGroupKey(c)) ?? 0) >= minGroupSize);
    const specialPool = eligibleSpecial.length > 0 ? eligibleSpecial : leagueBase;
    specialCard = specialPool[Math.floor(rng() * specialPool.length)] ?? leagueBase[0];

    if (!specialCard) {
      throw new Error(`No player cards available in catalog for league '${league}'.`);
    }

    // 2. Build match decks strictly respecting Balanced Mode legend exclusion & Special Player exclusion
    const includeLegendsInDecks = rules.leagueCountryRestrictions.includeLegendsInDecks;
    const specialNorm = specialCard.name.trim().toLowerCase();
    const matchPool = shuffleWithRng(
      getCachedMatchPool(league, includeLegendsInDecks).filter(
        (c) =>
          c.athleteId !== specialCard!.athleteId &&
          c.name.trim().toLowerCase() !== specialNorm
      ),
      rng
    );

    const decks: Record<Position, PlayerCard[]> = {
      GK: shuffleWithRng(matchPool.filter((c) => c.position === 'GK'), rng),
      DEF: shuffleWithRng(matchPool.filter((c) => c.position === 'DEF'), rng),
      MID: shuffleWithRng(matchPool.filter((c) => c.position === 'MID'), rng),
      ATK: shuffleWithRng(matchPool.filter((c) => c.position === 'ATK'), rng),
    };

    const formationsShuffled = shuffleWithRng(FORMATIONS, rng);
    const agents: BotAgent[] = [];

    seats = Array.from({ length: playerCount }, (_, i) => {
      const strat = config.strategies[i % config.strategies.length];
      agents.push(createBotAgentFromConfig(strat));
      const form = formationsShuffled[i % formationsShuffled.length];
      const pitchSlots = dealFormationXI(decks, form, rng);
      return {
        seatIndex: i,
        strategyId: strat.id,
        strategyName: strat.name,
        formation: form,
        pitchSlots,
        powerState: createInitialMatchPowerState(),
        exchangesCount: 0,
        discardClaimsCount: 0,
        legendTradesCount: 0,
        missedImmediateWins: 0,
        illegalActionsAttempted: 0,
      };
    });

    const seedDiscard =
      decks.MID.pop() ?? decks.DEF.pop() ?? decks.ATK.pop() ?? decks.GK.pop();
    const discardPile: PlayerCard[] = seedDiscard ? [seedDiscard] : [];

    // Maintain O(1) incremental deck membership sets + deck Legend map
    const knownLegendKeys = getAllKnownLegendKeys();
    const incrementalDeckIds = new Set<string>();
    const incrementalDeckNames = new Set<string>();
    const deckLegendCards = new Map<string, PlayerCard>();
    for (const pos of ALL_POSITIONS) {
      for (const c of decks[pos]) {
        const norm = c.name.trim().toLowerCase();
        incrementalDeckIds.add(c.athleteId);
        incrementalDeckNames.add(norm);
        if (knownLegendKeys.ids.has(c.athleteId) || knownLegendKeys.names.has(norm)) {
          deckLegendCards.set(c.athleteId, c);
        }
      }
    }

    const popFromDeck = (pos: Position): PlayerCard | undefined => {
      const card = decks[pos].pop();
      if (card) {
        incrementalDeckIds.delete(card.athleteId);
        incrementalDeckNames.delete(card.name.trim().toLowerCase());
        deckLegendCards.delete(card.athleteId);
      }
      return card;
    };

    // Initial full-deck state invariant check
    if (enableStrictAudit) {
      violations.push(
        ...auditMatchStateInvariants({
          turnNumber: 0,
          league,
          rules,
          specialCard,
          seats,
          decks,
          discardPile,
        })
      );
    }

    let status: SimulationStatus = 'COMPLETED';
    let winnerSeat: number | null = null;
    let winningCondition: VictoryType | 'STALLED' | 'ERROR' | null = null;
    let finalFinishType: VictoryType | null = null;

    const logAction = (
      turn: number,
      seat: HeadlessSeatState,
      phase: SimulationActionLogEntry['phase'],
      actionSummary: string
    ) => {
      if (!recordFullLogOnFailure) return;
      const sc = rules.scoreSquad({
        pitchSlots: seat.pitchSlots,
        formation: seat.formation,
        league,
        specialCard: specialCard!,
        powerState: seat.powerState,
        isCaller: false,
        finishType: null,
        skipPowerEvals: true,
      });
      actionLog.push({
        turn,
        seatIndex: seat.seatIndex,
        strategyId: seat.strategyId,
        phase,
        actionSummary,
        squadPointsAfter: sc.totalMatchPoints,
        objectivesPassedAfter: sc.objectiveEval.objectives.filter((o) => o.passed).length,
      });
    };

    const commitVictory = (
      turn: number,
      seat: HeadlessSeatState | null,
      vType: VictoryType
    ) => {
      if (seat && enableStrictAudit) {
        const vErr = auditVictoryValidity({
          turnNumber: turn,
          seat,
          victoryType: vType,
          league,
          rules,
          specialCard: specialCard!,
        });
        if (vErr) violations.push(vErr);
      }

      finalFinishType = vType;
      winningCondition = vType;
      if (vType === 'EMPTY_DECK') {
        // Highest final points among seats wins empty-deck tiebreak
        const stats = finalizeSeatStats({
          seats,
          rules,
          league,
          specialCard: specialCard!,
          winnerSeat: null,
          finishType: 'EMPTY_DECK',
        });
        stats.sort((a, b) => b.finalPoints - a.finalPoints);
        winnerSeat = stats[0]?.seatIndex ?? null;
      } else {
        winnerSeat = seat?.seatIndex ?? null;
      }
    };

    // Main Turn Loop
    let matchEnded = false;
    for (let turn = 1; turn <= maxTurns && !matchEnded; turn++) {
      totalTurns = turn;

      for (let sIdx = 0; sIdx < seats.length && !matchEnded; sIdx++) {
        const seat = seats[sIdx];
        const agent = agents[sIdx];

        const otherSquadsPool = buildOtherSquadsPool(seats, seat.seatIndex, specialCard);
        const makeVisibleState = (): BotVisibleGameState => ({
          seatIndex: seat.seatIndex,
          turnNumber: turn,
          league,
          rules,
          myPitchSlots: seat.pitchSlots,
          myFormation: seat.formation,
          myPowerState: seat.powerState,
          specialCard,
          topDiscard: discardPile.length > 0 ? discardPile[discardPile.length - 1] : null,
          publicDiscardHistoryCount: discardPile.length,
          deckCounts: {
            GK: decks.GK.length,
            DEF: decks.DEF.length,
            MID: decks.MID.length,
            ATK: decks.ATK.length,
          },
          visibleOpponents: buildVisibleOpponents(seats, seat.seatIndex),
          tradeCatalogUnavailablePool: buildFastLegendTradePool(
            seats,
            seat.seatIndex,
            specialCard!,
            deckLegendCards,
            discardPile
          ),
        });

        // === PHASE 1: DRAW OR CLAIM OPEN DISCARD ===
        const drawState = makeVisibleState();
        const legalDrawActions = rules.enumerateDrawActions({
          pitchSlots: seat.pitchSlots,
          topDiscard: drawState.topDiscard,
          deckCounts: drawState.deckCounts,
          specialCard,
          otherSquadsUnavailablePool: otherSquadsPool,
        });

        if (legalDrawActions.length === 0) {
          commitVictory(turn, null, 'EMPTY_DECK');
          matchEnded = true;
          break;
        }

        const chosenDraw = agent.chooseDrawAction(drawState, legalDrawActions);
        const isDrawLegal = legalDrawActions.some((a) => {
          if (a.type !== chosenDraw.type) return false;
          if (a.type === 'DRAW_FROM_DECK' && chosenDraw.type === 'DRAW_FROM_DECK') {
            return a.position === chosenDraw.position;
          }
          if (
            a.type === 'CLAIM_DISCARD_AND_SWAP' &&
            chosenDraw.type === 'CLAIM_DISCARD_AND_SWAP'
          ) {
            return a.slotKey === chosenDraw.slotKey && a.card.athleteId === chosenDraw.card.athleteId;
          }
          return false;
        });

        const safeDraw = isDrawLegal ? chosenDraw : legalDrawActions[0];
        if (!isDrawLegal) {
          seat.illegalActionsAttempted += 1;
          violations.push({
            turn,
            seatIndex: seat.seatIndex,
            code: 'ILLEGAL_ACTION',
            message: `Seat ${seat.seatIndex} (${seat.strategyId}) attempted illegal draw action '${chosenDraw.type}'.`,
            severity: 'ERROR',
          });
        }

        if (safeDraw.type === 'CLAIM_DISCARD_AND_SWAP') {
          const claimed = discardPile.pop()!;
          const displaced = seat.pitchSlots[safeDraw.slotKey];
          if (displaced) discardPile.push(displaced);
          seat.pitchSlots = { ...seat.pitchSlots, [safeDraw.slotKey]: claimed };
          seat.discardClaimsCount += 1;
          seat.exchangesCount += 1;
          logAction(turn, seat, 'DRAW', `Claimed ${claimed.name} -> ${safeDraw.slotKey}`);
        } else {
          const deck = decks[safeDraw.position];
          if (deck.length === 0) {
            commitVictory(turn, null, 'EMPTY_DECK');
            matchEnded = true;
            break;
          }
          const drawnCard = popFromDeck(safeDraw.position)!;

          // === PHASE 2: RESOLVE DRAWN CARD (SWAP OR DISCARD) ===
          const resolveState = makeVisibleState();
          const legalResolveActions = rules.enumerateResolveActions({
            pitchSlots: seat.pitchSlots,
            drawnCard,
            specialCard,
            otherSquadsUnavailablePool: otherSquadsPool,
          });

          const chosenResolve = agent.chooseResolveAction(
            resolveState,
            drawnCard,
            legalResolveActions
          );
          const isResolveLegal = legalResolveActions.some((a) => {
            if (a.type !== chosenResolve.type) return false;
            if (
              a.type === 'SWAP_DRAWN_INTO_SLOT' &&
              chosenResolve.type === 'SWAP_DRAWN_INTO_SLOT'
            ) {
              return a.slotKey === chosenResolve.slotKey;
            }
            return true;
          });
          const safeResolve = isResolveLegal
            ? chosenResolve
            : legalResolveActions.find((a) => a.type === 'DISCARD_DRAWN') ?? legalResolveActions[0];

          if (!isResolveLegal) {
            seat.illegalActionsAttempted += 1;
            violations.push({
              turn,
              seatIndex: seat.seatIndex,
              code: 'ILLEGAL_ACTION',
              message: `Seat ${seat.seatIndex} (${seat.strategyId}) attempted illegal resolve action on ${drawnCard.name}.`,
              severity: 'ERROR',
            });
          }

          if (safeResolve.type === 'SWAP_DRAWN_INTO_SLOT') {
            const displaced = seat.pitchSlots[safeResolve.slotKey];
            if (displaced) discardPile.push(displaced);
            seat.pitchSlots = { ...seat.pitchSlots, [safeResolve.slotKey]: drawnCard };
            seat.exchangesCount += 1;
            logAction(turn, seat, 'RESOLVE', `Drew & swapped ${drawnCard.name} -> ${safeResolve.slotKey}`);
          } else {
            discardPile.push(drawnCard);
            logAction(turn, seat, 'RESOLVE', `Drew & threw ${drawnCard.name}`);
          }
        }

        // Immediate auto-win check right after swap (85/100 KO or Lv.2-11 Squad Victory)
        const autoAfterSwap = rules.resolveVictory({
          pitchSlots: seat.pitchSlots,
          formation: seat.formation,
          league,
          specialCard,
          powerState: seat.powerState,
          requestedAction: 'AUTO_CHECK',
          unavailablePool: buildFastLegendTradePool(
            seats,
            seat.seatIndex,
            specialCard,
            deckLegendCards,
            discardPile
          ),
        });
        if (autoAfterSwap.shouldEndMatch && autoAfterSwap.victoryType) {
          commitVictory(turn, seat, autoAfterSwap.victoryType);
          matchEnded = true;
          break;
        }

        // === PHASE 3: POST-DRAW POWER CARDS, LEGEND TRADES, & FINAL WHISTLE ===
        const maxPostSteps = Math.min(10, Math.max(6, rules.powerCardEligibility.maxActivations + 2));
        let hadImmediateWinBeforePost = false;
        let endedByWinInPost = false;

        for (let postStep = 0; postStep < maxPostSteps; postStep++) {
          const tradePool = buildFastLegendTradePool(
            seats,
            seat.seatIndex,
            specialCard,
            deckLegendCards,
            discardPile
          );
          const postState = makeVisibleState();
          const legalPostActions = rules.enumeratePostDrawActions({
            pitchSlots: seat.pitchSlots,
            formation: seat.formation,
            league,
            specialCard,
            powerState: seat.powerState,
            tradeUnavailablePool: tradePool,
          });

          if (postStep === 0) {
            hadImmediateWinBeforePost = hasImmediatePostDrawWinOpportunity({
              seat,
              league,
              rules,
              specialCard,
              legalPostActions,
              tradeUnavailablePool: tradePool,
            });
          }

          const chosenPost = agent.choosePostDrawAction(postState, legalPostActions);
          const isPostLegal = legalPostActions.some((a) => {
            if (a.type !== chosenPost.type) return false;
            if (a.type === 'ACTIVATE_BONUS_POWER' && chosenPost.type === 'ACTIVATE_BONUS_POWER') {
              return a.powerId === chosenPost.powerId;
            }
            if (a.type === 'EXECUTE_TRADE_POWER' && chosenPost.type === 'EXECUTE_TRADE_POWER') {
              return (
                a.powerId === chosenPost.powerId &&
                a.groupKey === chosenPost.groupKey &&
                a.slotKey === chosenPost.slotKey &&
                a.incomingLegend.athleteId === chosenPost.incomingLegend.athleteId
              );
            }
            return true;
          });

          if (!isPostLegal) {
            seat.illegalActionsAttempted += 1;
            violations.push({
              turn,
              seatIndex: seat.seatIndex,
              code: 'ILLEGAL_ACTION',
              message: `Seat ${seat.seatIndex} (${seat.strategyId}) attempted illegal post-draw action '${chosenPost.type}'.`,
              severity: 'ERROR',
            });
            break;
          }

          if (chosenPost.type === 'END_TURN') {
            break;
          }

          if (chosenPost.type === 'CALL_FINAL_WHISTLE') {
            const whistleRes = rules.resolveVictory({
              pitchSlots: seat.pitchSlots,
              formation: seat.formation,
              league,
              specialCard,
              powerState: seat.powerState,
              requestedAction: 'CALL_FINAL_WHISTLE',
              unavailablePool: tradePool,
            });
            if (whistleRes.shouldEndMatch && whistleRes.victoryType) {
              logAction(turn, seat, 'POST_DRAW', `Called Final Whistle`);
              commitVictory(turn, seat, whistleRes.victoryType);
              matchEnded = true;
              endedByWinInPost = true;
              break;
            } else {
              violations.push({
                turn,
                seatIndex: seat.seatIndex,
                code: 'INVALID_VICTORY_CONDITION',
                message: `Seat ${seat.seatIndex} called Final Whistle when ineligible.`,
                severity: 'ERROR',
              });
              break;
            }
          }

          if (chosenPost.type === 'ACTIVATE_BONUS_POWER') {
            const res = activateBonusPowerCard(
              chosenPost.powerId,
              rules.definition,
              league,
              seat.pitchSlots,
              seat.formation,
              specialCard,
              seat.powerState,
              turn
            );
            if (!res.ok) {
              violations.push({
                turn,
                seatIndex: seat.seatIndex,
                code: 'INVALID_POWER_CARD',
                message: `Seat ${seat.seatIndex} failed activating ${chosenPost.powerId}: ${res.error}`,
                severity: 'ERROR',
              });
              break;
            }
            seat.powerState = res.nextPowerState;
            logAction(
              turn,
              seat,
              'POST_DRAW',
              `Activated ${chosenPost.powerId} (+${res.awardedBonus} PTS)`
            );
          } else if (chosenPost.type === 'EXECUTE_TRADE_POWER') {
            const res = executeLegendaryTradePower(
              chosenPost.powerId,
              chosenPost.groupKey,
              chosenPost.slotKey,
              chosenPost.incomingLegend,
              rules.definition,
              league,
              seat.pitchSlots,
              seat.formation,
              specialCard,
              seat.powerState,
              turn,
              tradePool
            );
            if (!res.ok) {
              violations.push({
                turn,
                seatIndex: seat.seatIndex,
                code: 'INVALID_TRADE',
                message: `Seat ${seat.seatIndex} failed trade ${chosenPost.powerId}: ${res.error}`,
                severity: 'ERROR',
              });
              break;
            }
            if (res.displacedCard) discardPile.push(res.displacedCard);
            seat.pitchSlots = res.nextPitchSlots;
            seat.powerState = res.nextPowerState;
            seat.legendTradesCount += 1;
            logAction(
              turn,
              seat,
              'POST_DRAW',
              `${chosenPost.powerId}: ${res.displacedCard?.name ?? 'slot'} -> ${chosenPost.incomingLegend.name}`
            );
          }

          // Re-check automatic win right after power/trade execution
          const autoAfterPower = rules.resolveVictory({
            pitchSlots: seat.pitchSlots,
            formation: seat.formation,
            league,
            specialCard,
            powerState: seat.powerState,
            requestedAction: 'AUTO_CHECK',
            unavailablePool: buildFastLegendTradePool(
              seats,
              seat.seatIndex,
              specialCard,
              deckLegendCards,
              discardPile
            ),
          });
          if (autoAfterPower.shouldEndMatch && autoAfterPower.victoryType) {
            commitVictory(turn, seat, autoAfterPower.victoryType);
            matchEnded = true;
            endedByWinInPost = true;
            break;
          }

          if (postStep === maxPostSteps - 1) {
            violations.push({
              turn,
              seatIndex: seat.seatIndex,
              code: 'INFINITE_LOOP_GUARD',
              message: `Seat ${seat.seatIndex} hit per-turn post-draw action cap (${maxPostSteps}).`,
              severity: 'WARNING',
            });
          }
        }

        if (hadImmediateWinBeforePost && !endedByWinInPost && !matchEnded) {
          seat.missedImmediateWins += 1;
        }
      }

      // End-of-round O(1) incremental invariant audit
      if (enableStrictAudit && !matchEnded) {
        const roundViolations = auditMatchStateInvariants({
          turnNumber: turn,
          league,
          rules,
          specialCard,
          seats,
          decks,
          discardPile,
          incrementalDeckIds,
          incrementalDeckNames,
        });
        if (roundViolations.length > 0) {
          violations.push(...roundViolations);
        }
      }
    }

    // Final invariant audit at match end
    if (enableStrictAudit) {
      violations.push(
        ...auditMatchStateInvariants({
          turnNumber: totalTurns,
          league,
          rules,
          specialCard,
          seats,
          decks,
          discardPile,
        })
      );
    }

    if (!matchEnded) {
      status = 'STALLED';
      winnerSeat = null;
      winningCondition = 'STALLED';
      finalFinishType = null;
    }

    const seatStats = finalizeSeatStats({
      seats,
      rules,
      league,
      specialCard,
      winnerSeat,
      finishType: finalFinishType,
    });

    const winnerStrategyId =
      winnerSeat !== null ? seats[winnerSeat]?.strategyId ?? null : null;

    const shouldAttachLog =
      recordFullLogOnFailure &&
      (status !== 'COMPLETED' || violations.length > 0 || errors.length > 0);

    return {
      modeId: config.modeId,
      modeTitle: rules.title,
      league,
      seed: config.seed,
      status,
      strategies: seats.map((s) => s.strategyId),
      winnerSeat,
      winnerStrategyId,
      winningCondition,
      totalTurns,
      durationMs: Math.max(0, nowMs() - startTime),
      seatStats,
      ruleViolations: violations,
      errors,
      failureActionLog: shouldAttachLog ? actionLog : undefined,
    };
  } catch (err) {
    const message = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    errors.push(message);
    violations.push({
      turn: totalTurns,
      seatIndex: null,
      code: 'UNEXPECTED_EXCEPTION',
      message,
      severity: 'ERROR',
    });

    const seatStats =
      specialCard && seats.length > 0
        ? finalizeSeatStats({
            seats,
            rules,
            league,
            specialCard,
            winnerSeat: null,
            finishType: null,
          })
        : [];

    return {
      modeId: config.modeId,
      modeTitle: rules.title,
      league,
      seed: config.seed,
      status: 'ERROR',
      strategies: seats.map((s) => s.strategyId),
      winnerSeat: null,
      winnerStrategyId: null,
      winningCondition: 'ERROR',
      totalTurns,
      durationMs: Math.max(0, nowMs() - startTime),
      seatStats,
      ruleViolations: violations,
      errors,
      failureActionLog: recordFullLogOnFailure ? actionLog : undefined,
    };
  }
}

/**
 * Generates deterministic, equal-conditions match jobs for a batch benchmark.
 */
export function buildBatchMatchConfigs(config: BatchSimulationConfig): SimulationMatchConfig[] {
  const jobs: SimulationMatchConfig[] = [];
  const alternate = config.alternateSeatOrder ?? true;

  for (let mIdx = 0; mIdx < config.modeIds.length; mIdx++) {
    const modeId = config.modeIds[mIdx];
    for (let i = 0; i < config.matchesPerMode; i++) {
      const seed = config.baseSeed + mIdx * 100000 + i * 17 + 1;
      // Rotate starting seat order every match to remove first-mover bias
      const shift = alternate ? i % config.strategies.length : 0;
      const rotatedStrategies = config.strategies.map(
        (_, idx) => config.strategies[(idx + shift) % config.strategies.length]
      );

      jobs.push({
        modeId,
        seed,
        playerCount: config.playerCount,
        strategies: rotatedStrategies,
        maxTurns: config.maxTurns ?? 90,
        enableStrictAudit: config.enableStrictAudit ?? true,
        recordFullLogOnFailure: true,
      });
    }
  }

  return jobs;
}

/**
 * Aggregates individual simulation results into a structured per-mode & global benchmark report.
 */
export function aggregateSimulationResults(
  results: SimulationMatchResult[],
  startedAtIso: string,
  totalWallMs: number
): BatchSimulationReport {
  const byMode = new Map<string, SimulationMatchResult[]>();
  for (const r of results) {
    const list = byMode.get(r.modeId) ?? [];
    list.push(r);
    byMode.set(r.modeId, list);
  }

  const modeSummaries: ModeBenchmarkSummary[] = [];
  let completedMatches = 0;
  let stalledMatches = 0;
  let errorMatches = 0;
  let totalTurnsSimulated = 0;
  let totalViolations = 0;
  const sampleFailedMatches: SimulationMatchResult[] = [];

  for (const [, modeResults] of byMode.entries()) {
    const first = modeResults[0];
    let mCompleted = 0;
    let mStalled = 0;
    let mError = 0;
    let mEmptyDeck = 0;
    let mTurns = 0;
    let mMaxTurns = 0;
    let mDuration = 0;
    let mViolations = 0;
    const violationsByCode: Record<string, number> = {};

    const stratAccum = new Map<
      string,
      {
        seatsPlayed: number;
        wins: number;
        sumFinalPts: number;
        sumRawPts: number;
        objectivesCompletedMatches: number;
        sumExchanges: number;
        sumTrades: number;
        sumPowers: number;
        missedWins: number;
        illegalActions: number;
        winsByCondition: Record<string, number>;
      }
    >();

    for (const r of modeResults) {
      if (r.status === 'COMPLETED') mCompleted++;
      else if (r.status === 'STALLED') mStalled++;
      else mError++;

      if (r.winningCondition === 'EMPTY_DECK') mEmptyDeck++;
      mTurns += r.totalTurns;
      if (r.totalTurns > mMaxTurns) mMaxTurns = r.totalTurns;
      mDuration += r.durationMs;
      mViolations += r.ruleViolations.length;

      for (const v of r.ruleViolations) {
        violationsByCode[v.code] = (violationsByCode[v.code] ?? 0) + 1;
      }

      if (
        (r.status !== 'COMPLETED' || r.ruleViolations.length > 0) &&
        sampleFailedMatches.length < 12
      ) {
        sampleFailedMatches.push(r);
      }

      for (const s of r.seatStats) {
        const acc = stratAccum.get(s.strategyId) ?? {
          seatsPlayed: 0,
          wins: 0,
          sumFinalPts: 0,
          sumRawPts: 0,
          objectivesCompletedMatches: 0,
          sumExchanges: 0,
          sumTrades: 0,
          sumPowers: 0,
          missedWins: 0,
          illegalActions: 0,
          winsByCondition: {},
        };
        acc.seatsPlayed += 1;
        acc.sumFinalPts += s.finalPoints;
        acc.sumRawPts += s.rawSquadPoints;
        if (s.allObjectivesPassed) acc.objectivesCompletedMatches += 1;
        acc.sumExchanges += s.exchangesCount;
        acc.sumTrades += s.legendTradesCount;
        acc.sumPowers += s.powerCardsUsed;
        acc.missedWins += s.missedImmediateWins;
        acc.illegalActions += s.illegalActionsAttempted;

        if (r.status === 'COMPLETED' && r.winnerSeat === s.seatIndex) {
          acc.wins += 1;
          const cond = String(r.winningCondition ?? 'UNKNOWN');
          acc.winsByCondition[cond] = (acc.winsByCondition[cond] ?? 0) + 1;
        }
        stratAccum.set(s.strategyId, acc);
      }
    }

    const strategyStats: Record<string, StrategyPerformanceSummary> = {};
    for (const [stratId, acc] of stratAccum.entries()) {
      const n = Math.max(1, acc.seatsPlayed);
      strategyStats[stratId] = {
        strategyId: stratId,
        seatsPlayed: acc.seatsPlayed,
        wins: acc.wins,
        winRate: Number(((acc.wins / Math.max(1, mCompleted)) * 100).toFixed(2)),
        avgFinalPoints: Number((acc.sumFinalPts / n).toFixed(2)),
        avgRawSquadPoints: Number((acc.sumRawPts / n).toFixed(2)),
        objectiveCompletionRate: Number(((acc.objectivesCompletedMatches / n) * 100).toFixed(2)),
        avgExchanges: Number((acc.sumExchanges / n).toFixed(2)),
        avgLegendTrades: Number((acc.sumTrades / n).toFixed(2)),
        avgPowerCardsUsed: Number((acc.sumPowers / n).toFixed(2)),
        totalMissedImmediateWins: acc.missedWins,
        totalIllegalActions: acc.illegalActions,
        winsByCondition: acc.winsByCondition,
      };
    }

    completedMatches += mCompleted;
    stalledMatches += mStalled;
    errorMatches += mError;
    totalTurnsSimulated += mTurns;
    totalViolations += mViolations;

    modeSummaries.push({
      modeId: first.modeId,
      modeTitle: first.modeTitle,
      league: first.league,
      totalMatches: modeResults.length,
      completedMatches: mCompleted,
      stalledMatches: mStalled,
      errorMatches: mError,
      emptyDeckMatches: mEmptyDeck,
      avgTurns: Number((mTurns / Math.max(1, modeResults.length)).toFixed(2)),
      maxTurnsObserved: mMaxTurns,
      totalDurationMs: Number(mDuration.toFixed(1)),
      matchesPerSecond: Number(
        (modeResults.length / Math.max(0.001, mDuration / 1000)).toFixed(1)
      ),
      totalViolations: mViolations,
      violationsByCode,
      strategyStats,
    });
  }

  const wallSec = Math.max(0.001, totalWallMs / 1000);

  return {
    startedAtIso,
    completedAtIso: new Date().toISOString(),
    totalMatches: results.length,
    completedMatches,
    stalledMatches,
    errorMatches,
    totalTurnsSimulated,
    totalDurationMs: Number(totalWallMs.toFixed(1)),
    matchesPerSecond: Number((results.length / wallSec).toFixed(1)),
    turnsPerSecond: Number((totalTurnsSimulated / wallSec).toFixed(1)),
    totalViolations,
    modeSummaries,
    sampleFailedMatches,
  };
}

/**
 * Runs a full batch of headless matches synchronously (used in Node CLI or single-thread fallback).
 */
export function runHeadlessBatch(
  config: BatchSimulationConfig,
  onProgress?: (completed: number, total: number) => void
): BatchSimulationReport {
  const startedAtIso = new Date().toISOString();
  const startWall = nowMs();
  const jobs = buildBatchMatchConfigs(config);
  const results: SimulationMatchResult[] = [];

  for (let i = 0; i < jobs.length; i++) {
    results.push(runHeadlessMatch(jobs[i]));
    if (onProgress && ((i + 1) % 10 === 0 || i + 1 === jobs.length)) {
      onProgress(i + 1, jobs.length);
    }
  }

  return aggregateSimulationResults(results, startedAtIso, nowMs() - startWall);
}
