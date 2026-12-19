/**
 * Centralized Single Player Testing, Balance & Telemetry Configuration
 *
 * testingMode = true enables immediate access to all 11 modes for testing
 * WITHOUT permanently unlocking modes/power cards or granting fake mastery.
 * Switch testingMode -> false (or bypassMasteryAccessRequirements -> false)
 * to restore sequential campaign unlock gating seamlessly.
 */

export interface TestingConfig {
  testingMode: boolean;
  showDevUi?: boolean;
  unlockAllGameModes: boolean;
  bypassMasteryAccessRequirements: boolean;
  trackMasteryProgress: boolean;
  temporaryModeSpecificPowerCardAccess: boolean;
  enforcePowerCardActivationConditions: boolean;
  enforceActivationLimits: boolean;
  enforcePointBonusCaps: boolean;
  enforceWinningConditions: boolean;
  randomCardShuffle: boolean;
  enforceBotRules: boolean;
  /** Optional deterministic RNG seed for reproducible automated/QA runs */
  rngSeed: number | null;
}

export interface TemporaryMatchOverrides {
  overrideMaxActivations?: number | null;
  overrideMaxDirectBonus?: number | null;
  overrideChemistryBonus?: number | null;
  overrideWorldChampionsPerWinner?: number | null;
  overrideWorldChampionsCap?: number | null;
  bypassPowerConditions?: boolean;
  unlockAllPowerCardsTemporarily?: boolean;
  forceRuleBreakOverride?: boolean;
}

export const DEFAULT_TESTING_CONFIG: TestingConfig = {
  testingMode: true,
  showDevUi: false,
  unlockAllGameModes: true,
  bypassMasteryAccessRequirements: true,
  trackMasteryProgress: true,
  temporaryModeSpecificPowerCardAccess: true,
  enforcePowerCardActivationConditions: true,
  enforceActivationLimits: true,
  enforcePointBonusCaps: true,
  enforceWinningConditions: true,
  randomCardShuffle: true,
  enforceBotRules: true,
  rngSeed: null,
};

let runtimeConfigOverrides: Partial<TestingConfig> = {};
let temporaryMatchOverrides: TemporaryMatchOverrides = {};

const DEV_OVERRIDE_STORAGE_KEY = 'squadbreak_testing_overrides_v1';

function loadStoredConfigOverrides(): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(DEV_OVERRIDE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as {
      config?: Partial<TestingConfig>;
      match?: TemporaryMatchOverrides;
    };
    if (parsed.config && typeof parsed.config === 'object') {
      runtimeConfigOverrides = parsed.config;
    }
    if (parsed.match && typeof parsed.match === 'object') {
      temporaryMatchOverrides = parsed.match;
    }
  } catch {
    // Ignore storage read issues
  }
}

loadStoredConfigOverrides();

function persistOverrides(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      DEV_OVERRIDE_STORAGE_KEY,
      JSON.stringify({ config: runtimeConfigOverrides, match: temporaryMatchOverrides })
    );
  } catch {
    // Ignore storage write issues
  }
}

export function getActiveTestingConfig(): TestingConfig {
  return {
    ...DEFAULT_TESTING_CONFIG,
    ...runtimeConfigOverrides,
  };
}

/**
 * Returns true ONLY when developer/QA UI overlays are explicitly enabled
 * (via ?dev=1 query param, localStorage 'squadbreak_dev_mode'='1',
 * VITE_DEV_MODE='true', or runtime showDevUi=true). Off in normal gameplay.
 */
export function isDevUiEnabled(): boolean {
  const cfg = getActiveTestingConfig();
  if (cfg.showDevUi === true) return true;
  if (typeof import.meta !== 'undefined' && (import.meta as { env?: Record<string, string> }).env?.VITE_DEV_MODE === 'true') {
    return true;
  }
  if (typeof window !== 'undefined') {
    try {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('dev') === '1' || sp.get('devMode') === '1') return true;
      if (window.localStorage.getItem('squadbreak_dev_mode') === '1') return true;
    } catch {
      // Ignore query/storage access issues
    }
  }
  return false;
}

export function updateTestingConfig(patch: Partial<TestingConfig>): TestingConfig {
  runtimeConfigOverrides = { ...runtimeConfigOverrides, ...patch };
  persistOverrides();
  return getActiveTestingConfig();
}

export function getTemporaryMatchOverrides(): TemporaryMatchOverrides {
  return { ...temporaryMatchOverrides };
}

export function updateTemporaryMatchOverrides(
  patch: Partial<TemporaryMatchOverrides>
): TemporaryMatchOverrides {
  temporaryMatchOverrides = { ...temporaryMatchOverrides, ...patch };
  persistOverrides();
  return getTemporaryMatchOverrides();
}

export function resetAllTestingOverrides(): {
  config: TestingConfig;
  match: TemporaryMatchOverrides;
} {
  runtimeConfigOverrides = {};
  temporaryMatchOverrides = {};
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(DEV_OVERRIDE_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  return {
    config: getActiveTestingConfig(),
    match: getTemporaryMatchOverrides(),
  };
}

export interface ModeAnalyticsTelemetry {
  modeId: string;
  matchesPlayed: number;
  humanWins: number;
  losses: number;
  totalDurationSec: number;
  totalFinalPoints: number;
  totalPowerActivations: number;
  totalLegendTrades: number;
  squadVictoryWins: number;
  ko100Wins: number;
  finalWhistleWins: number;
  emptyDeckEnds: number;
  incompleteObjectiveMatches: number;
  unavailableTradeChecks: number;
}

const TELEMETRY_STORAGE_KEY = 'squadbreak_mode_analytics_v1';

export function createEmptyModeTelemetry(modeId: string): ModeAnalyticsTelemetry {
  return {
    modeId,
    matchesPlayed: 0,
    humanWins: 0,
    losses: 0,
    totalDurationSec: 0,
    totalFinalPoints: 0,
    totalPowerActivations: 0,
    totalLegendTrades: 0,
    squadVictoryWins: 0,
    ko100Wins: 0,
    finalWhistleWins: 0,
    emptyDeckEnds: 0,
    incompleteObjectiveMatches: 0,
    unavailableTradeChecks: 0,
  };
}

export function loadModeAnalytics(): Record<string, ModeAnalyticsTelemetry> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(TELEMETRY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ModeAnalyticsTelemetry>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveModeAnalytics(data: Record<string, ModeAnalyticsTelemetry>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TELEMETRY_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage issues
  }
}

export function recordModeMatchTelemetry(
  modeId: string,
  update: {
    humanWon: boolean;
    durationSec: number;
    finalPoints: number;
    powerActivations: number;
    legendTrades: number;
    victoryType: 'SQUAD_VICTORY' | 'KO_100' | 'FINAL_WHISTLE' | 'EMPTY_DECK';
    objectivesCompleted: boolean;
  }
): Record<string, ModeAnalyticsTelemetry> {
  const all = loadModeAnalytics();
  const prev = all[modeId] ?? createEmptyModeTelemetry(modeId);
  const next: ModeAnalyticsTelemetry = {
    ...prev,
    matchesPlayed: prev.matchesPlayed + 1,
    humanWins: prev.humanWins + (update.humanWon ? 1 : 0),
    losses: prev.losses + (update.humanWon ? 0 : 1),
    totalDurationSec: prev.totalDurationSec + Math.max(0, Math.round(update.durationSec)),
    totalFinalPoints: prev.totalFinalPoints + Math.max(0, Math.round(update.finalPoints)),
    totalPowerActivations: prev.totalPowerActivations + Math.max(0, update.powerActivations),
    totalLegendTrades: prev.totalLegendTrades + Math.max(0, update.legendTrades),
    squadVictoryWins:
      prev.squadVictoryWins + (update.victoryType === 'SQUAD_VICTORY' ? 1 : 0),
    ko100Wins: prev.ko100Wins + (update.victoryType === 'KO_100' ? 1 : 0),
    finalWhistleWins:
      prev.finalWhistleWins + (update.victoryType === 'FINAL_WHISTLE' ? 1 : 0),
    emptyDeckEnds: prev.emptyDeckEnds + (update.victoryType === 'EMPTY_DECK' ? 1 : 0),
    incompleteObjectiveMatches:
      prev.incompleteObjectiveMatches + (update.objectivesCompleted ? 0 : 1),
  };
  const updated = { ...all, [modeId]: next };
  saveModeAnalytics(updated);
  return updated;
}

export function incrementUnavailableTradeTelemetry(modeId: string): void {
  const all = loadModeAnalytics();
  const prev = all[modeId] ?? createEmptyModeTelemetry(modeId);
  all[modeId] = {
    ...prev,
    unavailableTradeChecks: prev.unavailableTradeChecks + 1,
  };
  saveModeAnalytics(all);
}

export function resetAllModeAnalytics(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(TELEMETRY_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
