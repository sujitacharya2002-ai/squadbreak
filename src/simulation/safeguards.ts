import type { FormationSpec, LeagueName, PlayerCard, Position } from '../data/gddData';
import type { AdaptedGameModeRules, LegalPostDrawAction } from '../ai/gameRulesAdapter';
import type { MatchPowerState, MatchUnavailablePool } from '../engine/powerCardEngine';
import { previewTradeImpact } from '../engine/powerCardEngine';
import type { VictoryType } from '../engine/matchEngine';
import type { RuleViolation } from './simulationTypes';

export interface HeadlessSeatState {
  seatIndex: number;
  strategyId: string;
  strategyName: string;
  formation: FormationSpec;
  pitchSlots: Record<string, PlayerCard | null>;
  powerState: MatchPowerState;
  exchangesCount: number;
  discardClaimsCount: number;
  legendTradesCount: number;
  missedImmediateWins: number;
  illegalActionsAttempted: number;
}

export interface HeadlessMatchStateSnapshot {
  turnNumber: number;
  league: LeagueName;
  rules: AdaptedGameModeRules;
  specialCard: PlayerCard;
  seats: HeadlessSeatState[];
  decks: Record<Position, PlayerCard[]>;
  discardPile: PlayerCard[];
  /**
   * Optional pre-maintained O(1) deck membership sets for fast per-round auditing.
   * When omitted (e.g. turn 0 and match end), performs a full deck scan.
   */
  incrementalDeckIds?: Set<string>;
  incrementalDeckNames?: Set<string>;
}

/**
 * Full match-wide invariant audit executed by the headless simulation engine:
 * 1. Every seat has a legal 11-player XI with compatible positions.
 * 2. Zero duplicate footballers within any squad OR across squads, decks, discard, and Special Player.
 * 3. Designated Special Player never appears in any squad, deck, or discard pile.
 * 4. Power card activation counts and direct bonus totals never exceed mode limits.
 * 5. Scoring matches independent recalculation.
 */
export function auditMatchStateInvariants(
  snapshot: HeadlessMatchStateSnapshot
): RuleViolation[] {
  const violations: RuleViolation[] = [];
  const {
    turnNumber,
    rules,
    specialCard,
    seats,
    decks,
    discardPile,
    league,
    incrementalDeckIds,
    incrementalDeckNames,
  } = snapshot;

  const specialId = specialCard.athleteId;
  const specialNorm = specialCard.name.trim().toLowerCase();

  // Global uniqueness trackers across ALL squads + decks + discard
  const globalIds = new Map<string, string>();
  const globalNames = new Map<string, string>();

  const registerCard = (
    card: PlayerCard,
    locationLabel: string,
    seatIndex: number | null,
    checkAgainstDeckSets: boolean
  ) => {
    const norm = card.name.trim().toLowerCase();
    if (card.athleteId === specialId || norm === specialNorm) {
      violations.push({
        turn: turnNumber,
        seatIndex,
        code: 'SPECIAL_PLAYER_IN_PLAY',
        message: `Designated Special Player '${specialCard.name}' appeared in ${locationLabel}.`,
        severity: 'ERROR',
      });
    }

    const prevIdLoc = globalIds.get(card.athleteId);
    if (prevIdLoc) {
      violations.push({
        turn: turnNumber,
        seatIndex,
        code: 'DUPLICATE_PLAYER_ACROSS_MATCH',
        message: `Duplicate footballer ID '${card.athleteId}' (${card.name}) in ${locationLabel} and ${prevIdLoc}.`,
        severity: 'ERROR',
      });
    } else {
      globalIds.set(card.athleteId, locationLabel);
    }

    const prevNameLoc = globalNames.get(norm);
    if (prevNameLoc && prevIdLoc !== prevNameLoc) {
      violations.push({
        turn: turnNumber,
        seatIndex,
        code: 'DUPLICATE_PLAYER_ACROSS_MATCH',
        message: `Duplicate footballer name '${card.name}' in ${locationLabel} and ${prevNameLoc}.`,
        severity: 'ERROR',
      });
    } else if (!prevNameLoc) {
      globalNames.set(norm, locationLabel);
    }

    if (checkAgainstDeckSets && incrementalDeckIds && incrementalDeckNames) {
      if (incrementalDeckIds.has(card.athleteId) || incrementalDeckNames.has(norm)) {
        violations.push({
          turn: turnNumber,
          seatIndex,
          code: 'DUPLICATE_PLAYER_ACROSS_MATCH',
          message: `Card '${card.name}' (${card.athleteId}) in ${locationLabel} also exists in active draw decks.`,
          severity: 'ERROR',
        });
      }
    }
  };

  const useFastDeckCheck = Boolean(incrementalDeckIds && incrementalDeckNames);

  for (const seat of seats) {
    const metrics = rules.evaluateMetrics(seat.pitchSlots, seat.formation, specialCard);

    if (!metrics.has11Players) {
      violations.push({
        turn: turnNumber,
        seatIndex: seat.seatIndex,
        code: 'INVALID_SQUAD_SIZE',
        message: `Seat ${seat.seatIndex} has ${metrics.playerCount} players (expected 11).`,
        severity: 'ERROR',
      });
    }

    if (!metrics.hasLegalPositions) {
      violations.push({
        turn: turnNumber,
        seatIndex: seat.seatIndex,
        code: 'ILLEGAL_POSITION',
        message: `Seat ${seat.seatIndex} has positionally incompatible player(s) in ${seat.formation.code}.`,
        severity: 'ERROR',
      });
    }

    if (metrics.hasDuplicates) {
      violations.push({
        turn: turnNumber,
        seatIndex: seat.seatIndex,
        code: 'DUPLICATE_PLAYER_IN_SQUAD',
        message: `Seat ${seat.seatIndex} holds duplicate player(s): ${metrics.duplicateNames.join(', ')}.`,
        severity: 'ERROR',
      });
    }

    // Power card cap audit
    if (seat.powerState.activationsUsed > rules.powerCardEligibility.maxActivations) {
      violations.push({
        turn: turnNumber,
        seatIndex: seat.seatIndex,
        code: 'POWER_CAP_EXCEEDED',
        message: `Seat ${seat.seatIndex} used ${seat.powerState.activationsUsed} powers (limit: ${rules.powerCardEligibility.maxActivations}).`,
        severity: 'ERROR',
      });
    }

    if (seat.powerState.directBonusPointsTotal > rules.powerCardEligibility.maxDirectBonus) {
      violations.push({
        turn: turnNumber,
        seatIndex: seat.seatIndex,
        code: 'POWER_CAP_EXCEEDED',
        message: `Seat ${seat.seatIndex} accrued ${seat.powerState.directBonusPointsTotal} direct bonus pts (limit: ${rules.powerCardEligibility.maxDirectBonus}).`,
        severity: 'ERROR',
      });
    }

    // Independent scoring verification
    const scored = rules.scoreSquad({
      pitchSlots: seat.pitchSlots,
      formation: seat.formation,
      league,
      specialCard,
      powerState: seat.powerState,
      isCaller: false,
      finishType: null,
      skipPowerEvals: true,
    });
    const expectedRaw =
      metrics.baseSquadPoints +
      (rules.modeId === 'mode-balance' ? metrics.teammateBonusPoints : 0) +
      seat.powerState.directBonusPointsTotal;
    if (scored.totalMatchPoints !== expectedRaw) {
      violations.push({
        turn: turnNumber,
        seatIndex: seat.seatIndex,
        code: 'SCORING_MISMATCH',
        message: `Seat ${seat.seatIndex} score mismatch: got ${scored.totalMatchPoints}, expected ${expectedRaw}.`,
        severity: 'ERROR',
      });
    }

    for (const [slotKey, card] of Object.entries(seat.pitchSlots)) {
      if (card) {
        registerCard(card, `seat-${seat.seatIndex}:${slotKey}`, seat.seatIndex, useFastDeckCheck);
      }
    }
  }

  for (let i = 0; i < discardPile.length; i++) {
    registerCard(discardPile[i], `discard[${i}]`, null, useFastDeckCheck);
  }

  if (!useFastDeckCheck) {
    for (const pos of ['GK', 'DEF', 'MID', 'ATK'] as Position[]) {
      for (let i = 0; i < decks[pos].length; i++) {
        registerCard(decks[pos][i], `deck:${pos}[${i}]`, null, false);
      }
    }
  }

  return violations;
}

/**
 * Verifies that a triggered victory strictly meets the mode's winning conditions.
 */
export function auditVictoryValidity(params: {
  turnNumber: number;
  seat: HeadlessSeatState;
  victoryType: VictoryType;
  league: LeagueName;
  rules: AdaptedGameModeRules;
  specialCard: PlayerCard;
}): RuleViolation | null {
  const { turnNumber, seat, victoryType, league, rules, specialCard } = params;
  if (victoryType === 'EMPTY_DECK') return null;

  const score = rules.scoreSquad({
    pitchSlots: seat.pitchSlots,
    formation: seat.formation,
    league,
    specialCard,
    powerState: seat.powerState,
    isCaller: true,
    finishType: victoryType,
  });

  if (!score.metrics.isLegalXI) {
    return {
      turn: turnNumber,
      seatIndex: seat.seatIndex,
      code: 'INVALID_VICTORY_CONDITION',
      message: `Seat ${seat.seatIndex} claimed ${victoryType} without a legal 11-player XI.`,
      severity: 'ERROR',
    };
  }

  if (victoryType === 'KO_100' && !score.ko100Eligible) {
    return {
      turn: turnNumber,
      seatIndex: seat.seatIndex,
      code: 'INVALID_VICTORY_CONDITION',
      message: `Seat ${seat.seatIndex} claimed KO without meeting threshold/requirements.`,
      severity: 'ERROR',
    };
  }

  if (victoryType === 'SQUAD_VICTORY' && !score.squadVictoryEligible) {
    return {
      turn: turnNumber,
      seatIndex: seat.seatIndex,
      code: 'INVALID_VICTORY_CONDITION',
      message: `Seat ${seat.seatIndex} claimed SQUAD_VICTORY with incomplete objectives.`,
      severity: 'ERROR',
    };
  }

  if (victoryType === 'FINAL_WHISTLE' && !score.canCallFinalWhistle) {
    return {
      turn: turnNumber,
      seatIndex: seat.seatIndex,
      code: 'INVALID_VICTORY_CONDITION',
      message: `Seat ${seat.seatIndex} called FINAL_WHISTLE without passing objectives or Rule Break.`,
      severity: 'ERROR',
    };
  }

  return null;
}

/**
 * Detects whether a participant had a guaranteed immediate legal win available during
 * their post-draw phase (via Final Whistle, a ready Bonus Power triggering win/KO,
 * or a ready Trade Power triggering win/KO) so missed wins can be audited.
 */
export function hasImmediatePostDrawWinOpportunity(params: {
  seat: HeadlessSeatState;
  league: LeagueName;
  rules: AdaptedGameModeRules;
  specialCard: PlayerCard;
  legalPostActions: LegalPostDrawAction[];
  tradeUnavailablePool?: MatchUnavailablePool | null;
}): boolean {
  const { seat, league, rules, specialCard, legalPostActions } = params;

  // In Balanced Mode, CALL_FINAL_WHISTLE is a guaranteed immediate win
  if (
    rules.modeId === 'mode-balance' &&
    legalPostActions.some((a) => a.type === 'CALL_FINAL_WHISTLE')
  ) {
    return true;
  }

  const curScore = rules.scoreSquad({
    pitchSlots: seat.pitchSlots,
    formation: seat.formation,
    league,
    specialCard,
    powerState: seat.powerState,
    isCaller: false,
    finishType: null,
  });

  // Check bonus powers first (very few, at most 5)
  for (const act of legalPostActions) {
    if (act.type !== 'ACTIVATE_BONUS_POWER') continue;
    const simPower: MatchPowerState = {
      ...seat.powerState,
      activationsUsed: seat.powerState.activationsUsed + 1,
      directBonusPointsTotal: seat.powerState.directBonusPointsTotal + act.expectedBonus,
      usageCounts: {
        ...seat.powerState.usageCounts,
        [act.powerId]: (seat.powerState.usageCounts[act.powerId] ?? 0) + 1,
      },
      bonusPointsByCard: {
        ...seat.powerState.bonusPointsByCard,
        [act.powerId]: (seat.powerState.bonusPointsByCard[act.powerId] ?? 0) + act.expectedBonus,
      },
    };
    const sc = rules.scoreSquad({
      pitchSlots: seat.pitchSlots,
      formation: seat.formation,
      league,
      specialCard,
      powerState: simPower,
      isCaller: false,
      finishType: null,
    });
    if (
      sc.ko100Eligible ||
      (rules.winningConditions.autoWinOnSquadVictory && sc.squadVictoryEligible)
    ) {
      return true;
    }
  }

  // Exact necessary precondition for a single trade to trigger an immediate win:
  // Max single-trade point swing is +19 (1P Bronze -> 10P Legend + 10P 4th-teammate bonus).
  const canPossiblyHitKO = curScore.totalMatchPoints + 19 >= rules.koConditions.koThreshold;
  const canPossiblyFinishAllObj =
    rules.winningConditions.autoWinOnSquadVictory && curScore.objectiveEval.incompleteCount <= 3;

  if (!canPossiblyHitKO && !canPossiblyFinishAllObj) {
    return false;
  }

  for (const act of legalPostActions) {
    if (act.type !== 'EXECUTE_TRADE_POWER') continue;
    const impact = previewTradeImpact(
      seat.pitchSlots,
      seat.formation,
      rules.definition,
      specialCard,
      seat.powerState,
      act.slotKey,
      act.incomingLegend
    );
    if (
      impact &&
      (impact.willTrigger100KO ||
        (rules.winningConditions.autoWinOnSquadVictory && impact.willCompleteAllObjectives))
    ) {
      return true;
    }
  }

  return false;
}
