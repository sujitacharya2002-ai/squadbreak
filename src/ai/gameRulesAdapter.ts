import {
  FORMATIONS,
  getLeagueCatalog,
  getLeagueLegends,
  type FormationSpec,
  type LeagueName,
  type PlayerCard,
  type Position,
} from '../data/gddData';
import {
  GAME_MODES_REGISTRY,
  type GameModeDefinition,
  type GameModeId,
  type ModeObjectiveRule,
} from '../data/gameModesRegistry';
import {
  POWER_CARD_BY_ID,
  type PowerCardDefinition,
  type PowerCardId,
} from '../data/powerCardsRegistry';
import {
  getCardRarityKey,
  getPlayerContinent,
  isLegendCard,
  isPlayerUnder23,
  isVerifiedEuroWinner,
  isVerifiedUclWinner,
  isVerifiedWorldCupWinner,
  type CardRarityKey,
} from '../data/playerMetadata';
import {
  evaluateModeObjectives,
  evaluateSquadMetrics,
  type ModeObjectivesEvaluation,
  type SquadMetrics,
} from '../engine/objectiveValidators';
import {
  evaluateAllPowerCards,
  getAllEligibleLegendsForPool,
  getMatchingLegendsForReplacement,
  isCardInUnavailablePool,
  shouldRestrictLegendsToSelectedLeague,
  shouldRestrictLegendsToSelectedLeagueForPower,
  type MatchPowerState,
  type MatchUnavailablePool,
  type PowerCardEvaluation,
} from '../engine/powerCardEngine';
import {
  resolveMatchVictory,
  scoreSinglePlayerSquad,
  type SinglePlayerSquadScore,
  type VictoryResolutionResult,
  type VictoryType,
} from '../engine/matchEngine';

export const ALL_LEAGUES: LeagueName[] = [
  'Premier League',
  'La Liga',
  'Bundesliga',
  'Serie A',
  'Ligue 1',
  'Champions League',
  'World League',
];

export const ALL_POSITIONS: Position[] = ['GK', 'DEF', 'MID', 'ATK'];

export interface AdaptedSquadRequirements {
  exactSquadSize: number;
  positionalCompatibilityRequired: boolean;
  noDuplicateFootballer: boolean;
  specialPlayerExcludedFromPlay: boolean;
  supportedFormations: FormationSpec[];
}

export interface AdaptedRarityRestrictions {
  exactTargets: Partial<Record<CardRarityKey, number>>;
  hasExactRarityTargets: boolean;
  bronzeAllowedDuringPlay: boolean;
  bronzeDisallowedForObjectives: boolean;
  allowLegendJokers: boolean;
  minEliteOrLegendCount: number;
}

export interface AdaptedTeammateRequirements {
  minSpecialTeammates: number;
  teammateBonusThreshold: number | null;
  teammateBonusPoints: number;
  ruleBreakSupported: boolean;
  ruleBreakThreshold: number | null;
}

export interface AdaptedLeagueCountryRestrictions {
  availableLeagues: LeagueName[];
  lockedLeagues: LeagueName[];
  recommendedLeague: LeagueName;
  includeLegendsInDecks: boolean;
  restrictLegendsToSelectedLeague: (league: LeagueName) => boolean;
  distinctClubsTarget: number | null;
  sameNationalityTarget: number | null;
  continentTargets: Partial<Record<'EUROPE' | 'AMERICAS' | 'AFRICA' | 'ASIA', number>>;
  under23Target: number | null;
  worldCupWinnersTarget: number | null;
  uclWinnersTarget: number | null;
}

export interface AdaptedExchangeTradeRules {
  allowedTradePowerIds: PowerCardId[];
  legendTradeOncePerClub: boolean;
  countrymenOncePerCountry: boolean;
  outgoingMustMatchLegendPosition: boolean;
  displacedCardBecomesOpenDiscard: boolean;
}

export interface AdaptedPowerCardEligibility {
  allowedPowerCardIds: PowerCardId[];
  bonusPowerCardIds: PowerCardId[];
  tradePowerCardIds: PowerCardId[];
  definitions: PowerCardDefinition[];
  maxActivations: number;
  maxDirectBonus: number;
}

export interface AdaptedScoringConditions {
  rarityBasePoints: Record<CardRarityKey, number>;
  callerWinnerBonus: number;
  defeatPenalty: number;
  incompleteObjectivesPenalty: number;
  nonBalancedModePenalty: number;
  minTotalPointsTarget: number | null;
  minTotalPointsStrictGreaterThan: number | null;
}

export interface AdaptedKoConditions {
  koThreshold: number;
  autoTriggerOnKO: boolean;
  koRequirements: ModeObjectiveRule[];
}

export interface AdaptedWinningConditions {
  autoWinOnSquadVictory: boolean;
  manualFinalWhistleAllowed: boolean;
  allowEmptyDeckEnding: boolean;
  objectives: ModeObjectiveRule[];
}

export type LegalDrawAction =
  | { type: 'CLAIM_DISCARD_AND_SWAP'; slotKey: string; card: PlayerCard }
  | { type: 'DRAW_FROM_DECK'; position: Position };

export type LegalResolveAction =
  | { type: 'SWAP_DRAWN_INTO_SLOT'; slotKey: string }
  | { type: 'DISCARD_DRAWN' };

export type LegalPostDrawAction =
  | { type: 'ACTIVATE_BONUS_POWER'; powerId: PowerCardId; expectedBonus: number }
  | {
      type: 'EXECUTE_TRADE_POWER';
      powerId: PowerCardId;
      groupKey: string;
      slotKey: string;
      outgoingCard: PlayerCard;
      incomingLegend: PlayerCard;
    }
  | { type: 'CALL_FINAL_WHISTLE' }
  | { type: 'END_TURN' };

export type LegalAction = LegalDrawAction | LegalResolveAction | LegalPostDrawAction;

export interface RuleAuditFinding {
  modeId: GameModeId;
  severity: 'ERROR' | 'WARNING';
  code: string;
  message: string;
}

export interface AdaptedGameModeRules {
  modeId: GameModeId;
  level: number;
  title: string;
  category: GameModeDefinition['category'];
  definition: GameModeDefinition;
  squadRequirements: AdaptedSquadRequirements;
  rarityRestrictions: AdaptedRarityRestrictions;
  teammateRequirements: AdaptedTeammateRequirements;
  leagueCountryRestrictions: AdaptedLeagueCountryRestrictions;
  exchangeTradeRules: AdaptedExchangeTradeRules;
  powerCardEligibility: AdaptedPowerCardEligibility;
  scoringConditions: AdaptedScoringConditions;
  koConditions: AdaptedKoConditions;
  winningConditions: AdaptedWinningConditions;

  // Canonical rule evaluators delegating directly to existing production engine
  evaluateMetrics: (
    pitchSlots: Record<string, PlayerCard | null>,
    formation: FormationSpec,
    specialCard?: PlayerCard | null
  ) => SquadMetrics;
  evaluateObjectives: (
    metrics: SquadMetrics,
    totalMatchPoints: number,
    options?: { ruleBreakActive?: boolean; enforceWinningConditions?: boolean }
  ) => ModeObjectivesEvaluation;
  evaluatePowerCards: (
    league: LeagueName,
    metrics: SquadMetrics,
    powerState: MatchPowerState,
    unavailablePool?: MatchUnavailablePool | null
  ) => Record<PowerCardId, PowerCardEvaluation>;
  scoreSquad: (params: {
    pitchSlots: Record<string, PlayerCard | null>;
    formation: FormationSpec;
    league: LeagueName;
    specialCard?: PlayerCard | null;
    powerState: MatchPowerState;
    isCaller: boolean;
    finishType?: VictoryType | null;
    unavailablePool?: MatchUnavailablePool | null;
    skipPowerEvals?: boolean;
  }) => SinglePlayerSquadScore;
  resolveVictory: (params: {
    pitchSlots: Record<string, PlayerCard | null>;
    formation: FormationSpec;
    league: LeagueName;
    specialCard?: PlayerCard | null;
    powerState: MatchPowerState;
    requestedAction: 'AUTO_CHECK' | 'CALL_FINAL_WHISTLE' | 'EMPTY_DECK';
    unavailablePool?: MatchUnavailablePool | null;
  }) => VictoryResolutionResult;

  // Legal action enumerators for draw, resolve, and post-draw phases
  enumerateDrawActions: (params: {
    pitchSlots: Record<string, PlayerCard | null>;
    topDiscard: PlayerCard | null;
    deckCounts: Record<Position, number>;
    specialCard?: PlayerCard | null;
    otherSquadsUnavailablePool?: MatchUnavailablePool | null;
  }) => LegalDrawAction[];
  enumerateResolveActions: (params: {
    pitchSlots: Record<string, PlayerCard | null>;
    drawnCard: PlayerCard;
    specialCard?: PlayerCard | null;
    otherSquadsUnavailablePool?: MatchUnavailablePool | null;
  }) => LegalResolveAction[];
  enumeratePostDrawActions: (params: {
    pitchSlots: Record<string, PlayerCard | null>;
    formation: FormationSpec;
    league: LeagueName;
    specialCard?: PlayerCard | null;
    powerState: MatchPowerState;
    tradeUnavailablePool?: MatchUnavailablePool | null;
  }) => LegalPostDrawAction[];
}

function isCardDuplicateForSquad(
  candidate: PlayerCard,
  pitchSlots: Record<string, PlayerCard | null>,
  specialCard?: PlayerCard | null,
  otherSquadsUnavailablePool?: MatchUnavailablePool | null
): boolean {
  const norm = candidate.name.trim().toLowerCase();
  if (
    specialCard &&
    (candidate.athleteId === specialCard.athleteId ||
      norm === specialCard.name.trim().toLowerCase())
  ) {
    return true;
  }
  for (const c of Object.values(pitchSlots)) {
    if (!c) continue;
    if (c.athleteId === candidate.athleteId || c.name.trim().toLowerCase() === norm) {
      return true;
    }
  }
  return isCardInUnavailablePool(candidate, otherSquadsUnavailablePool);
}

function buildAdaptedRulesForMode(def: GameModeDefinition): AdaptedGameModeRules {
  const isBalanced = def.id === 'mode-balance';
  const exactTargets: Partial<Record<CardRarityKey, number>> = {};
  let minEliteOrLegendCount = 0;
  let minSpecialTeammates = 0;
  let distinctClubsTarget: number | null = null;
  let sameNationalityTarget: number | null = null;
  const continentTargets: Partial<Record<'EUROPE' | 'AMERICAS' | 'AFRICA' | 'ASIA', number>> = {};
  let under23Target: number | null = null;
  let worldCupWinnersTarget: number | null = null;
  let uclWinnersTarget: number | null = null;
  let minTotalPointsTarget: number | null = null;
  let minTotalPointsStrictGreaterThan: number | null = null;

  for (const rule of def.objectives) {
    switch (rule.kind) {
      case 'EXACT_GOLD':
        if (rule.exact) exactTargets.GOLD = rule.target;
        break;
      case 'EXACT_SILVER':
        if (rule.exact) exactTargets.SILVER = rule.target;
        break;
      case 'EXACT_ELITE':
        if (rule.exact) exactTargets.ELITE = rule.target;
        break;
      case 'ELITE_OR_LEGEND':
        minEliteOrLegendCount = Math.max(minEliteOrLegendCount, rule.target);
        break;
      case 'SPECIAL_TEAMMATES':
        minSpecialTeammates = Math.max(minSpecialTeammates, rule.target);
        break;
      case 'DISTINCT_CLUBS':
        distinctClubsTarget = rule.target;
        break;
      case 'SAME_NATIONALITY':
        sameNationalityTarget = rule.target;
        break;
      case 'ALL_EUROPEAN':
        continentTargets.EUROPE = rule.target;
        break;
      case 'AMERICAS_COUNT':
        continentTargets.AMERICAS = rule.target;
        break;
      case 'AFRICA_COUNT':
        continentTargets.AFRICA = rule.target;
        break;
      case 'ASIA_COUNT':
        continentTargets.ASIA = rule.target;
        break;
      case 'UNDER_23':
        under23Target = rule.target;
        break;
      case 'WORLD_CUP_WINNERS':
        worldCupWinnersTarget = rule.target;
        break;
      case 'UCL_WINNERS':
        uclWinnersTarget = rule.target;
        break;
      case 'MIN_TOTAL_POINTS':
        minTotalPointsTarget = rule.target;
        minTotalPointsStrictGreaterThan = rule.strictGreaterThan ?? null;
        break;
    }
  }

  const lockedLeagues = [...(def.lockedLeagues ?? [])];
  const lockedSet = new Set<LeagueName>(lockedLeagues);
  const availableLeagues = ALL_LEAGUES.filter((l) => !lockedSet.has(l));

  const powerDefinitions = def.allowedPowerCards
    .map((id) => POWER_CARD_BY_ID[id])
    .filter((p): p is PowerCardDefinition => Boolean(p));
  const bonusPowerCardIds = powerDefinitions
    .filter((p) => p.category === 'BONUS')
    .map((p) => p.id);
  const tradePowerCardIds = powerDefinitions
    .filter((p) => p.category === 'TRADE')
    .map((p) => p.id);

  const allowLegendJokers = Boolean(def.allowLegendJokers);
  const hasExactRarityTargets = Object.keys(exactTargets).length > 0;

  return {
    modeId: def.id,
    level: def.level,
    title: def.title,
    category: def.category,
    definition: def,
    squadRequirements: {
      exactSquadSize: 11,
      positionalCompatibilityRequired: true,
      noDuplicateFootballer: true,
      specialPlayerExcludedFromPlay: true,
      supportedFormations: FORMATIONS,
    },
    rarityRestrictions: {
      exactTargets,
      hasExactRarityTargets,
      bronzeAllowedDuringPlay: true,
      bronzeDisallowedForObjectives: allowLegendJokers,
      allowLegendJokers,
      minEliteOrLegendCount,
    },
    teammateRequirements: {
      minSpecialTeammates,
      teammateBonusThreshold: isBalanced ? 4 : null,
      teammateBonusPoints: isBalanced ? 10 : 0,
      ruleBreakSupported: def.ruleBreakSupported,
      ruleBreakThreshold: def.ruleBreakSupported ? 5 : null,
    },
    leagueCountryRestrictions: {
      availableLeagues,
      lockedLeagues,
      recommendedLeague: def.recommendedLeague,
      includeLegendsInDecks: false,
      restrictLegendsToSelectedLeague: (league: LeagueName) =>
        shouldRestrictLegendsToSelectedLeague(def, league),
      distinctClubsTarget,
      sameNationalityTarget,
      continentTargets,
      under23Target,
      worldCupWinnersTarget,
      uclWinnersTarget,
    },
    exchangeTradeRules: {
      allowedTradePowerIds: tradePowerCardIds,
      legendTradeOncePerClub: true,
      countrymenOncePerCountry: true,
      outgoingMustMatchLegendPosition: true,
      displacedCardBecomesOpenDiscard: true,
    },
    powerCardEligibility: {
      allowedPowerCardIds: [...def.allowedPowerCards],
      bonusPowerCardIds,
      tradePowerCardIds,
      definitions: powerDefinitions,
      maxActivations: def.maxActivations,
      maxDirectBonus: def.maxDirectBonus,
    },
    scoringConditions: {
      rarityBasePoints: {
        BRONZE: 1,
        SILVER: 3,
        GOLD: 5,
        ELITE: 7,
        LEGEND: 10,
      },
      callerWinnerBonus: isBalanced ? 20 : 15,
      defeatPenalty: isBalanced ? 20 : 0,
      incompleteObjectivesPenalty: isBalanced ? 20 : 50,
      nonBalancedModePenalty: isBalanced ? 0 : 50,
      minTotalPointsTarget,
      minTotalPointsStrictGreaterThan,
    },
    koConditions: {
      koThreshold: def.koThreshold ?? 100,
      autoTriggerOnKO: true,
      koRequirements: [...def.koRequirements],
    },
    winningConditions: {
      autoWinOnSquadVictory: !isBalanced,
      manualFinalWhistleAllowed: true,
      allowEmptyDeckEnding: true,
      objectives: [...def.objectives],
    },

    evaluateMetrics: (pitchSlots, formation, specialCard) =>
      evaluateSquadMetrics(pitchSlots, formation, specialCard),

    evaluateObjectives: (metrics, totalMatchPoints, options) =>
      evaluateModeObjectives(def, metrics, totalMatchPoints, options),

    evaluatePowerCards: (league, metrics, powerState, unavailablePool) =>
      evaluateAllPowerCards(def, league, metrics, powerState, null, unavailablePool),

    scoreSquad: (params) =>
      scoreSinglePlayerSquad({
        ...params,
        mode: def,
      }),

    resolveVictory: (params) =>
      resolveMatchVictory({
        ...params,
        mode: def,
      }),

    enumerateDrawActions: ({
      pitchSlots,
      topDiscard,
      deckCounts,
      specialCard,
      otherSquadsUnavailablePool,
    }) => {
      const actions: LegalDrawAction[] = [];

      if (
        topDiscard &&
        !isCardDuplicateForSquad(topDiscard, pitchSlots, specialCard, otherSquadsUnavailablePool)
      ) {
        for (const slotKey of Object.keys(pitchSlots)) {
          if (slotKey.startsWith(`${topDiscard.position}-`)) {
            actions.push({
              type: 'CLAIM_DISCARD_AND_SWAP',
              slotKey,
              card: topDiscard,
            });
          }
        }
      }

      for (const pos of ALL_POSITIONS) {
        if ((deckCounts[pos] ?? 0) > 0) {
          actions.push({ type: 'DRAW_FROM_DECK', position: pos });
        }
      }

      return actions;
    },

    enumerateResolveActions: ({
      pitchSlots,
      drawnCard,
      specialCard,
      otherSquadsUnavailablePool,
    }) => {
      const actions: LegalResolveAction[] = [{ type: 'DISCARD_DRAWN' }];
      if (
        !isCardDuplicateForSquad(drawnCard, pitchSlots, specialCard, otherSquadsUnavailablePool)
      ) {
        for (const slotKey of Object.keys(pitchSlots)) {
          if (slotKey.startsWith(`${drawnCard.position}-`)) {
            actions.push({ type: 'SWAP_DRAWN_INTO_SLOT', slotKey });
          }
        }
      }
      return actions;
    },

    enumeratePostDrawActions: ({
      pitchSlots,
      formation,
      league,
      specialCard,
      powerState,
      tradeUnavailablePool,
    }) => {
      const actions: LegalPostDrawAction[] = [{ type: 'END_TURN' }];
      const score = scoreSinglePlayerSquad({
        pitchSlots,
        formation,
        mode: def,
        league,
        specialCard,
        powerState,
        isCaller: false,
        finishType: null,
        unavailablePool: tradeUnavailablePool,
      });

      if (score.canCallFinalWhistle) {
        actions.push({ type: 'CALL_FINAL_WHISTLE' });
      }

      for (const pId of bonusPowerCardIds) {
        const ev = score.powerEvals[pId];
        if (ev && ev.status === 'READY' && ev.effectiveBonusPoints > 0) {
          actions.push({
            type: 'ACTIVATE_BONUS_POWER',
            powerId: pId,
            expectedBonus: ev.effectiveBonusPoints,
          });
        }
      }

      for (const tId of tradePowerCardIds) {
        const ev = score.powerEvals[tId];
        if (!ev || ev.status !== 'READY') continue;
        const restrictForPower = shouldRestrictLegendsToSelectedLeagueForPower(def, league, tId);
        for (const grp of ev.tradeGroups) {
          if (grp.alreadyUsedThisGroup) continue;
          for (const entry of grp.entries) {
            if (specialCard && entry.card.athleteId === specialCard.athleteId) continue;
            if (isLegendCard(entry.card) && tId !== 'COUNTRYMEN') continue;
            const matchingLegends = getMatchingLegendsForReplacement(
              tId,
              grp.groupKey,
              entry.card,
              league,
              score.metrics.cards,
              {
                restrictToSelectedLeague: restrictForPower,
                unavailablePool: tradeUnavailablePool,
                specialCard,
              }
            );
            for (const leg of matchingLegends) {
              actions.push({
                type: 'EXECUTE_TRADE_POWER',
                powerId: tId,
                groupKey: grp.groupKey,
                slotKey: entry.slotKey,
                outgoingCard: entry.card,
                incomingLegend: leg,
              });
            }
          }
        }
      }

      return actions;
    },
  };
}

/**
 * Centralized Universal Game Mode Adapter Registry.
 * Automatically discovers and adapts every registered mode in GAME_MODES_REGISTRY
 * (including any future modes added later) without duplicating rule definitions.
 */
class UniversalGameModeRegistry {
  private readonly cache = new Map<GameModeId, AdaptedGameModeRules>();

  constructor() {
    this.syncWithSourceRegistry();
  }

  /** Re-syncs automatically if new modes are added dynamically in tests or future updates. */
  public syncWithSourceRegistry(): void {
    for (const def of GAME_MODES_REGISTRY) {
      if (!this.cache.has(def.id)) {
        this.cache.set(def.id, buildAdaptedRulesForMode(def));
      }
    }
  }

  public getAllModes(): AdaptedGameModeRules[] {
    this.syncWithSourceRegistry();
    return GAME_MODES_REGISTRY.map((d) => this.getMode(d.id));
  }

  public getAllModeIds(): GameModeId[] {
    this.syncWithSourceRegistry();
    return GAME_MODES_REGISTRY.map((d) => d.id);
  }

  public getMode(modeId: GameModeId): AdaptedGameModeRules {
    this.syncWithSourceRegistry();
    const found = this.cache.get(modeId);
    if (!found) {
      throw new Error(`Game mode '${modeId}' is not registered in GAME_MODES_REGISTRY.`);
    }
    return found;
  }

  public isLeagueAllowedForMode(modeId: GameModeId, league: LeagueName): boolean {
    const mode = this.getMode(modeId);
    return mode.leagueCountryRestrictions.availableLeagues.includes(league);
  }

  public resolvePlayableLeague(modeId: GameModeId, requestedLeague?: LeagueName): LeagueName {
    const mode = this.getMode(modeId);
    if (requestedLeague && this.isLeagueAllowedForMode(modeId, requestedLeague)) {
      return requestedLeague;
    }
    return mode.leagueCountryRestrictions.recommendedLeague;
  }

  /**
   * Audits all registered modes for missing/broken rule definitions or catalog shortfalls.
   */
  public auditAllModes(): RuleAuditFinding[] {
    const findings: RuleAuditFinding[] = [];
    const modes = this.getAllModes();

    for (const mode of modes) {
      const recLeague = mode.leagueCountryRestrictions.recommendedLeague;

      if (!mode.leagueCountryRestrictions.availableLeagues.includes(recLeague)) {
        findings.push({
          modeId: mode.modeId,
          severity: 'ERROR',
          code: 'RECOMMENDED_LEAGUE_LOCKED',
          message: `Recommended league '${recLeague}' is locked for ${mode.title}.`,
        });
      }

      if (mode.winningConditions.objectives.length === 0) {
        findings.push({
          modeId: mode.modeId,
          severity: 'ERROR',
          code: 'NO_OBJECTIVES',
          message: `${mode.title} defines zero winning objectives.`,
        });
      }

      // Verify exact rarity targets sum to <= 11
      const exactSum = Object.values(mode.rarityRestrictions.exactTargets).reduce(
        (s, n) => s + (n ?? 0),
        0
      );
      if (mode.rarityRestrictions.hasExactRarityTargets && exactSum > 11) {
        findings.push({
          modeId: mode.modeId,
          severity: 'ERROR',
          code: 'EXACT_RARITY_EXCEEDS_XI',
          message: `${mode.title} exact rarity targets sum to ${exactSum} (> 11).`,
        });
      }

      // Verify every allowed power card exists in POWER_CARD_BY_ID
      for (const pId of mode.powerCardEligibility.allowedPowerCardIds) {
        if (!POWER_CARD_BY_ID[pId]) {
          findings.push({
            modeId: mode.modeId,
            severity: 'ERROR',
            code: 'UNKNOWN_POWER_CARD',
            message: `${mode.title} references unregistered power card '${pId}'.`,
          });
        }
      }

      // Check league catalog feasibility for the mode's objectives
      const catalog = getLeagueCatalog(
        recLeague,
        mode.leagueCountryRestrictions.includeLegendsInDecks
      );
      const legends = mode.leagueCountryRestrictions.restrictLegendsToSelectedLeague(recLeague)
        ? getLeagueLegends(recLeague)
        : getAllEligibleLegendsForPool(recLeague, [], [], { restrictToSelectedLeague: false });

      for (const pos of ALL_POSITIONS) {
        const posCount = catalog.filter((c) => c.position === pos).length;
        if (posCount < 16) {
          findings.push({
            modeId: mode.modeId,
            severity: 'WARNING',
            code: 'LOW_POSITION_POOL',
            message: `${mode.title} (${recLeague}) has only ${posCount} ${pos} cards for 4-player play.`,
          });
        }
        const legPosCount = legends.filter((c) => c.position === pos).length;
        if (legPosCount === 0 && mode.exchangeTradeRules.allowedTradePowerIds.length > 0) {
          findings.push({
            modeId: mode.modeId,
            severity: 'WARNING',
            code: 'NO_LEGENDS_FOR_POSITION',
            message: `${mode.title} (${recLeague}) has 0 available Legends at position ${pos}.`,
          });
        }
      }

      // Check objective-specific catalog supply
      const u23Supply = catalog.filter((c) => isPlayerUnder23(c)).length;
      if (
        mode.leagueCountryRestrictions.under23Target &&
        u23Supply < mode.leagueCountryRestrictions.under23Target * 3
      ) {
        findings.push({
          modeId: mode.modeId,
          severity: 'WARNING',
          code: 'THIN_U23_POOL',
          message: `${mode.title} (${recLeague}) requires ${mode.leagueCountryRestrictions.under23Target} U23 players; verified U23 supply is ${u23Supply}.`,
        });
      }

      const wcSupply = catalog.filter((c) => isVerifiedWorldCupWinner(c)).length;
      if (
        mode.leagueCountryRestrictions.worldCupWinnersTarget &&
        wcSupply < mode.leagueCountryRestrictions.worldCupWinnersTarget * 3
      ) {
        findings.push({
          modeId: mode.modeId,
          severity: 'WARNING',
          code: 'THIN_WC_POOL',
          message: `${mode.title} (${recLeague}) requires ${mode.leagueCountryRestrictions.worldCupWinnersTarget} WC winners; verified supply is ${wcSupply}.`,
        });
      }

      const uclSupply = catalog.filter((c) => isVerifiedUclWinner(c)).length;
      if (
        mode.leagueCountryRestrictions.uclWinnersTarget &&
        uclSupply < mode.leagueCountryRestrictions.uclWinnersTarget * 3
      ) {
        findings.push({
          modeId: mode.modeId,
          severity: 'WARNING',
          code: 'THIN_UCL_POOL',
          message: `${mode.title} (${recLeague}) requires ${mode.leagueCountryRestrictions.uclWinnersTarget} UCL winners; verified supply is ${uclSupply}.`,
        });
      }

      const asiaSupply = catalog.filter((c) => getPlayerContinent(c.nationality) === 'ASIA').length;
      if (
        mode.leagueCountryRestrictions.continentTargets.ASIA &&
        asiaSupply < mode.leagueCountryRestrictions.continentTargets.ASIA * 3
      ) {
        findings.push({
          modeId: mode.modeId,
          severity: 'WARNING',
          code: 'THIN_ASIA_POOL',
          message: `${mode.title} (${recLeague}) requires ${mode.leagueCountryRestrictions.continentTargets.ASIA} Asian players; catalog supply is ${asiaSupply}.`,
        });
      }

      const euroWinnerSupply = catalog.filter((c) => isVerifiedEuroWinner(c)).length;
      if (
        mode.powerCardEligibility.allowedPowerCardIds.includes('EURO_GLORY') &&
        euroWinnerSupply < 6
      ) {
        findings.push({
          modeId: mode.modeId,
          severity: 'WARNING',
          code: 'THIN_EURO_WINNERS_POOL',
          message: `${mode.title} (${recLeague}) enables Euroforce power, but only ${euroWinnerSupply} verified Euro winners exist in catalog.`,
        });
      }

      // Check rarity supply for exact rarity modes
      if (mode.rarityRestrictions.hasExactRarityTargets) {
        for (const availLeague of mode.leagueCountryRestrictions.availableLeagues) {
          const lCat = getLeagueCatalog(availLeague, false);
          const elites = lCat.filter((c) => getCardRarityKey(c) === 'ELITE').length;
          const golds = lCat.filter((c) => getCardRarityKey(c) === 'GOLD').length;
          const silvers = lCat.filter((c) => getCardRarityKey(c) === 'SILVER').length;
          if (elites < 4) {
            findings.push({
              modeId: mode.modeId,
              severity: 'WARNING',
              code: 'LOW_ELITE_SUPPLY',
              message: `${mode.title} (${availLeague}) has only ${elites} Elite cards (players must rely on Legend jokers).`,
            });
          }
          if (golds < 15 || silvers < 15) {
            findings.push({
              modeId: mode.modeId,
              severity: 'WARNING',
              code: 'LOW_RARITY_SUPPLY',
              message: `${mode.title} (${availLeague}) has tight Gold (${golds}) or Silver (${silvers}) supply.`,
            });
          }
        }
      }
    }

    return findings;
  }
}

export const universalGameModeRegistry = new UniversalGameModeRegistry();
