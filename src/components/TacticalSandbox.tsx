import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { FormationRevealStage } from './FormationRevealStage';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  Flame,
  FlaskConical,
  GraduationCap,
  HelpCircle,
  Home,
  Lock,
  Maximize2,
  Menu,
  Minimize2,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Shuffle,
  Sparkles,
  Trophy,
  Unlock,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  EvaluatedRuleResult,
  MatchIntroOverlay,
  QuickReferenceOverlay,
  VictoryResultsOverlay,
} from './GameOverlays';
import { RulebookModal } from './RulebookModal';
import { StadiumBackdropLayer } from './StadiumBackdropLayer';
import {
  FORMATIONS,
  FormationSpec,
  GAME_MODES,
  GAME_MODE_LEAGUES,
  LeagueName,
  PlayerCard,
  Position,
  RuleCardSpec,
  buildSingleLeagueMatchPool,
  getLeagueCatalog,
  normalizeDomesticLeague,
  resolveFormation,
} from '../data/gddData';
import {
  AUCTION_MODE_DEF,
  GAME_MODES_REGISTRY,
  GAME_MODE_BY_ID,
  GAME_MODE_CATEGORIES,
  MYSTERY_MODE_DEF,
  type GameModeCategory,
  type GameModeDefinition,
  type GameModeId,
} from '../data/gameModesRegistry';
import {
  POWER_CARDS_REGISTRY,
  POWER_CARD_BY_ID,
  type PowerCardId,
} from '../data/powerCardsRegistry';
import {
  CARD_TIER_RULES,
  MODE_SCORING_RULES,
  TEAMMATE_SYNERGY_RULES,
} from '../config/rulesConfig';
import {
  getSinglePlayerCardBasePoints,
  isLegendCard,
  isSpecialPlayerTeammate,
} from '../data/playerMetadata';
import {
  getActiveTestingConfig,
  getTemporaryMatchOverrides,
  incrementUnavailableTradeTelemetry,
  isDevUiEnabled,
  recordModeMatchTelemetry,
} from '../config/testingConfig';
import { evaluateSquadMetrics } from '../engine/objectiveValidators';
import {
  activateBonusPowerCard,
  buildUnavailablePool,
  createInitialMatchPowerState,
  executeLegendaryTradePower,
  getEffectiveModeLimits,
  isCardInUnavailablePool,
  type MatchPowerState,
} from '../engine/powerCardEngine';
import {
  executeFairSinglePlayerBotTurn,
  getMatchRng,
  resolveMatchVictory,
  scoreSinglePlayerSquad,
  shuffleWithRng,
  type SinglePlayerSquadScore,
  type VictoryType,
} from '../engine/matchEngine';
import { PlayerTradingCard, PositionDeckStack, SpecialHeroCard } from './PlayerTradingCard';
import { SpecPowerTradingCard } from './PowerTradingCard';
import { DeckCardBack } from './DeckCardBack';
import { GameModeCollectionModal } from './GameModeCollectionModal';
import { PreMatchBriefingModal } from './PreMatchBriefingModal';
import {
  LazySpecPowerActivationModal,
  PickerModalFallback,
  prefetchSpecPowerActivationModal,
} from './lazyArenaModals';
import { DeveloperTestingPanel } from './DeveloperTestingPanel';
const SinglePlayerAuctionSession = lazy(() =>
  import('./SinglePlayerAuctionSession').then((m) => ({ default: m.SinglePlayerAuctionSession }))
);
import {
  playCardDiscard,
  playCardDraw,
  playCardPlace,
  playGameUpChime,
} from '../utils/soundFx';
import {
  BACKGROUND_THEMES,
  BOT_SPEED_MS,
  GameSettings,
  isBrowserFullscreenActive,
  isBrowserFullscreenSupported,
  subscribeBrowserFullscreen,
  tryEnterBrowserFullscreen,
  tryExitBrowserFullscreen,
} from '../utils/gameSettings';
import { getManagerRank, recordCareerMatch } from '../utils/careerProfile';
import {
  getModeAccessInfo,
  getOverallMasterySummary,
  loadSinglePlayerState,
  processSinglePlayerMatchResult,
  subscribeSinglePlayerState,
  type SinglePlayerMatchRewardSummary,
  type SinglePlayerState,
} from '../utils/singlePlayerProgression';
import type { DashboardTab } from './SinglePlayerDashboard';
import { getFormationVisualRows, useFormationCardSize } from '../hooks/useAdaptiveArena';
import {
  AdaptiveArenaWorkspace,
  AdaptiveParticipantBar,
  ArenaIntelDrawer,
  type ArenaParticipantItem,
} from './AdaptiveArenaSystem';
import { CanvasInspectToggleButton, GameViewport } from './GameViewport';
import { LockedTeammatesGraphic, WhistleIcon } from './ArenaVisuals';

type MatchScreen =
  | 'STEP_MODE_PLAYERS'
  | 'STEP_FORMATION'
  | 'PLAYING'
  | 'MATCH_MENU';

type TurnPhase =
  | 'DRAW'
  | 'SWAP_OR_THROW'
  | 'BOT_TURNS'
  | 'ENDED_GAME_UP'
  | 'ENDED_POWER_FINISH'
  | 'ENDED_100_KNOCKOUT'
  | 'ENDED_FULL_TIME'
  | 'ENDED_EMPTY_DECK';

interface DeckQueues {
  GK: PlayerCard[];
  DEF: PlayerCard[];
  MID: PlayerCard[];
  ATK: PlayerCard[];
}

interface BotState {
  seatIndex: number;
  id: string;
  name: string;
  formation: FormationSpec;
  pitchSlots: Record<string, PlayerCard | null>;
  powerState: MatchPowerState;
}

export interface TacticalSandboxProps {
  initialPracticeMode?: boolean;
  initialLeague?: LeagueName;
  initialModeId?: string;
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onOpenSettings: () => void;
  onOpenProfile: () => void;
  onReturnHome: () => void;
  onBackToSports: () => void;
  onOpenDashboard?: (tab?: DashboardTab) => void;
  onPlayRecommended?: (league: LeagueName, modeId: string) => void;
  onPlayingStateChange?: (playing: boolean) => void;
  xpResetNonce: number;
  externalPaused?: boolean;
  resumeSoloAuction?: { league: string; playerCount: number; formationId: string } | null;
}


const PRACTICE_TUTORIAL_STEPS = [
  {
    title: '1. Balanced Mode Rule: 5 Gold · 4 Silver · 2 Elite',
    body: 'Build a Starting XI with 5 Gold (5P), 4 Silver (3P), and 2 Elite (7P). Legends (10P) fill any missing rank! Watch the Left HUD Ranks box (e.g. Gold 2/5, Silver 3/4, Elite 1/2).',
    tip: 'There is no turn count limit in Balanced Mode — draft until you are ready to finish!',
  },
  {
    title: '2. Turn Flow: Draw → Swap or Throw',
    body: 'On your turn, draw 1 card from a Position Deck (GK, DEF, MID, ATT) OR pick the open yellow-lit Thrown card. Click a matching slot on your pitch to swap, or press Throw.',
    tip: 'Rule: A card picked from the Thrown pile must be placed onto your pitch.',
  },
  {
    title: '3. Hot Player & Clubmates',
    body: 'The Hot Player is the teammate anchor and is not drafted into an XI. Hold at least 3 teammates from their club to unlock Final Whistle (4+ scores +10, 5+ scores +20). Missing teammates locks Final Whistle instead of deducting points.',
    tip: 'Hold 4+ Hot Club players to auto-activate +20 PTS, and 5+ to auto-activate Rule Break!',
  },
  {
    title: '4. Live Auto-Activating Power Cards',
    body: 'Power Cards turn ON automatically when your XI meets the condition (4+ Club = +20P, 5+ Legends = +10P, Continental/Super 7 powers) and turn OFF automatically if you swap a player out and break the requirement.',
    tip: 'Miniature active power cards appear right below the Power Card bar for instant access!',
  },
  {
    title: '5. Point System & Finishing (0 XP in Practice)',
    body: 'Power Cards only award bonus points (only Rule Break waives Mode Rule to let you call Final Whistle). Fulfilling the Mode Rule is mandatory (-50 PTS if missed) unless you have Rule Break (5+ Club) or 100-Point KO (100+ Squad Points from your 11 player cards only).',
    tip: 'Calling Final Whistle or 100P KO awards +15 PTS. Practice awards 0 XP so you can learn freely!',
  },
];

const MODE_ARTWORK: Record<string, { image: string; fallbackClass: string }> = {
  'mode-balance': {
    image: '/src/assets/images/mode_balance_art_1797047366844.jpg',
    fallbackClass: 'from-amber-950 via-purple-950/70 to-slate-950',
  },
  'mode-country': {
    image: '/src/assets/images/mode_country_art_1797047366595.jpg',
    fallbackClass: 'from-[#081F56] via-blue-950/75 to-[#020B24]',
  },
  'mode-diverse': {
    image: '/src/assets/images/mode_diverse_art_1797047366538.jpg',
    fallbackClass: 'from-indigo-950 via-amber-950/60 to-slate-950',
  },
  'mode-eliteman': {
    image: '/src/assets/images/mode_eliteman_art_1797047367627.jpg',
    fallbackClass: 'from-purple-950 via-amber-950/60 to-slate-950',
  },
};

const BOT_NAME_POOL = [
  'Marco Rossi',
  'Liam Vance',
  'Mateo Silva',
  'Kenji Sato',
  'Amara Diallo',
  'Noah Lindqvist',
  'Diego Cruz',
  'Tariq Nasser',
  'Hugo Laurent',
  'Ivan Novak',
  'Lucas Weber',
  'Zane Okafor',
];

const POSITIONS: Position[] = ['GK', 'DEF', 'MID', 'ATK'];
const PITCH_ROWS: Position[] = ['ATK', 'MID', 'DEF', 'GK'];

const SINGLE_PLAYER_SELECTABLE_MODES: GameModeDefinition[] = [
  ...GAME_MODES_REGISTRY,
  MYSTERY_MODE_DEF,
  AUCTION_MODE_DEF,
];

const MYSTERY_POWER_CARDS: PowerCardId[] = MYSTERY_MODE_DEF.allowedPowerCards;

const CATEGORY_CARD_BG: Record<GameModeCategory, string> = {
  Foundation: 'from-[#3B0A18]/90 via-[#081F56]/85 to-[#020B24]',
  'Squad Building': 'from-blue-950/90 via-[#0C2566]/80 to-[#020B24]',
  'Continental Domination': 'from-[#081F56]/90 via-[#1E3A8A]/80 to-[#020B24]',
  'Football Heritage': 'from-[#450A1F]/90 via-[#081F56]/75 to-[#020B24]',
};

function shuffleCards<T>(items: T[], rng: () => number = Math.random): T[] {
  return shuffleWithRng(items, rng);
}

function createEmptyPitch(formation: FormationSpec): Record<string, PlayerCard | null> {
  const map: Record<string, PlayerCard | null> = {};
  POSITIONS.forEach((pos) => {
    for (let i = 0; i < formation.slots[pos]; i++) {
      map[`${pos}-${i}`] = null;
    }
  });
  return map;
}

function dealExactFormationEleven(
  decks: DeckQueues,
  formation: FormationSpec,
  rng: () => number = Math.random
): Record<string, PlayerCard | null> {
  const pitchSlots = createEmptyPitch(formation);

  POSITIONS.forEach((pos) => {
    for (let i = 0; i < formation.slots[pos]; i++) {
      const queue = decks[pos];
      if (queue.length === 0) continue;

      const ownedIds = new Set(
        Object.values(pitchSlots)
          .filter((c): c is PlayerCard => c !== null)
          .map((c) => c.athleteId)
      );
      const ownedNames = new Set(
        Object.values(pitchSlots)
          .filter((c): c is PlayerCard => c !== null)
          .map((c) => c.name.trim().toLowerCase())
      );

      const validIndices: number[] = [];
      for (let k = 0; k < queue.length; k++) {
        const card = queue[k];
        const norm = card.name.trim().toLowerCase();
        if (!ownedIds.has(card.athleteId) && !ownedNames.has(norm)) {
          validIndices.push(k);
        }
      }

      if (validIndices.length > 0) {
        const randomPick = validIndices[Math.floor(rng() * validIndices.length)];
        pitchSlots[`${pos}-${i}`] = queue.splice(randomPick, 1)[0];
      } else {
        const fallbackIdx = Math.floor(rng() * queue.length);
        pitchSlots[`${pos}-${i}`] = queue.splice(fallbackIdx, 1)[0];
      }
    }
  });

  return pitchSlots;
}

function capMysteryStartingGoldPlusBelowFive(
  pitchSlots: Record<string, PlayerCard | null>,
  decks: DeckQueues,
  forbiddenPool: Set<string>,
  rng: () => number
) {
  const isGoldPlus = (c: PlayerCard | null) =>
    Boolean(c && getSinglePlayerCardBasePoints(c) >= 5);
  let goldPlusKeys = Object.keys(pitchSlots).filter((k) => isGoldPlus(pitchSlots[k]));
  let safetyCap = 12;

  while (goldPlusKeys.length >= 5 && safetyCap-- > 0) {
    let swapped = false;
    for (const slotKey of goldPlusKeys) {
      const oldCard = pitchSlots[slotKey];
      if (!oldCard) continue;
      const q = decks[oldCard.position];
      const lowIdx = q.findIndex((c) => {
        if (isGoldPlus(c)) return false;
        const norm = c.name.trim().toLowerCase();
        return !forbiddenPool.has(c.athleteId) && !forbiddenPool.has(norm);
      });
      if (lowIdx >= 0) {
        const replacement = q.splice(lowIdx, 1)[0];
        forbiddenPool.delete(oldCard.athleteId);
        forbiddenPool.delete(oldCard.name.trim().toLowerCase());
        q.push(oldCard);
        decks[oldCard.position] = shuffleWithRng(q, rng);
        forbiddenPool.add(replacement.athleteId);
        forbiddenPool.add(replacement.name.trim().toLowerCase());
        pitchSlots[slotKey] = replacement;
        swapped = true;
        break;
      }
    }
    if (!swapped) break;
    goldPlusKeys = Object.keys(pitchSlots).filter((k) => isGoldPlus(pitchSlots[k]));
  }
}

function getPitchCards(pitchSlots: Record<string, PlayerCard | null>): PlayerCard[] {
  return Object.values(pitchSlots).filter((c): c is PlayerCard => c !== null);
}

function toModeRuleCardSpec(mode: GameModeDefinition): RuleCardSpec {
  const legacy = GAME_MODES.find((m) => m.id === mode.id);
  if (legacy) return legacy;
  return {
    id: mode.id,
    title: mode.title,
    shortTag: mode.shortSummary,
    description: mode.winningConditionSummary,
    category:
      mode.id === 'mode-balance'
        ? 'Balance'
        : mode.id === 'mode-country'
        ? 'Country'
        : mode.id === 'mode-diverse'
        ? 'Diversity'
        : 'Elite',
    bonusPoints: 0,
    penaltyPoints: 50,
    predicateJson: JSON.stringify({ modeId: mode.id, level: mode.level }),
    evaluate: () => ({ passed: false, progress: mode.shortSummary }),
  };
}

function toEvaluatedRuleResults(
  score: SinglePlayerSquadScore,
  mode: GameModeDefinition,
  league: LeagueName
): EvaluatedRuleResult[] {
  const baseRule = toModeRuleCardSpec(mode);
  void league;
  return score.objectiveEval.objectives.map((obj) => ({
    rule: {
      ...baseRule,
      id: obj.rule.id,
      title: obj.rule.label,
      shortTag: obj.rule.label,
      description: mode.winningConditionSummary,
      penaltyPoints: 50,
    },
    passed: obj.passed,
    progress: `${obj.progressText} (${obj.statusLabel})`,
    adjustment: obj.passed || obj.waivedByRuleBreak || score.ko100Eligible ? 0 : -50,
  }));
}

function toVictoryTurnPhase(vType: VictoryType): TurnPhase {
  if (vType === 'SQUAD_VICTORY' || vType === 'FINAL_WHISTLE') return 'ENDED_GAME_UP';
  if (vType === 'KO_100') return 'ENDED_100_KNOCKOUT';
  return 'ENDED_EMPTY_DECK';
}

export const TacticalSandbox: React.FC<TacticalSandboxProps> = ({
  initialPracticeMode = false,
  initialLeague,
  initialModeId,
  settings,
  onUpdateSettings,
  onOpenSettings,
  onOpenProfile,
  onReturnHome,
  onBackToSports,
  onOpenDashboard,
  onPlayRecommended,
  onPlayingStateChange,
  xpResetNonce,
  externalPaused = false,
  resumeSoloAuction = null,
}) => {
  const theme = BACKGROUND_THEMES[settings.backgroundTheme];
  const soundEnabled = settings.soundEnabled;
  const playerDisplayName = settings.playerName.trim() || 'You';
  const botTurnDelayMs = BOT_SPEED_MS[settings.botSpeed];

  // 2-Step Setup Flow: Mode + Players -> League + Formation -> Kick Off (Special Player Popup + Arena)
  const [isPracticeMode, setIsPracticeMode] = useState<boolean>(initialPracticeMode);
  const [screen, setScreen] = useState<MatchScreen>(
    resumeSoloAuction ? 'PLAYING' : 'STEP_MODE_PLAYERS'
  );
  const [selectedRuleIds, setSelectedRuleIds] = useState<string[]>(() => {
    if (resumeSoloAuction) return ['mode-auction'];
    if (initialModeId && GAME_MODE_BY_ID[initialModeId as GameModeId]) {
      return [initialModeId];
    }
    return ['mode-balance'];
  });
  const [selectedLeague, setSelectedLeague] = useState<LeagueName>(() => {
    const startModeId: GameModeId =
      initialModeId && GAME_MODE_BY_ID[initialModeId as GameModeId]
        ? (initialModeId as GameModeId)
        : 'mode-balance';
    const m = GAME_MODE_BY_ID[startModeId] ?? GAME_MODES_REGISTRY[0];
    if (initialLeague && !m.lockedLeagues?.includes(initialLeague)) {
      return initialLeague;
    }
    return m.recommendedLeague ?? 'Premier League';
  });
  const [playerCount, setPlayerCount] = useState<number>(
    resumeSoloAuction?.playerCount ?? (initialPracticeMode ? 2 : 4)
  );
  const [spState, setSpState] = useState<SinglePlayerState>(() => loadSinglePlayerState());
  const [spRewardSummary, setSpRewardSummary] = useState<SinglePlayerMatchRewardSummary | null>(
    null
  );
  const [careerAward, setCareerAward] = useState<{
    xpEarned: number;
    breakdown: string;
    rankTitle: string;
    level: number;
    totalXp: number;
  } | null>(null);

  useEffect(() => {
    return subscribeSinglePlayerState(setSpState);
  }, []);

  // Step 2: Centered Formation Deck Draw
  const [formationDeck, setFormationDeck] = useState<FormationSpec[]>(() =>
    shuffleCards(FORMATIONS)
  );
  const [pickedFormationIndex, setPickedFormationIndex] = useState<number | null>(null);
  const [isDrawingFormation, setIsDrawingFormation] = useState<boolean>(false);
  const [formationRevealKey, setFormationRevealKey] = useState<number>(0);
  const formationTimerRef = useRef<number | null>(null);
  const [playerFormation, setPlayerFormation] = useState<FormationSpec>(() =>
    resolveFormation(
      resumeSoloAuction?.formationId ?? (initialPracticeMode ? 'frm-442' : 'frm-433')
    )
  );

  // Active Match State (11 exact formation slots, NO bench)
  const [specialCard, setSpecialCard] = useState<PlayerCard | null>(null);
  const [decks, setDecks] = useState<DeckQueues>({ GK: [], DEF: [], MID: [], ATK: [] });
  const [discardPile, setDiscardPile] = useState<PlayerCard[]>([]);
  const [pitchSlots, setPitchSlots] = useState<Record<string, PlayerCard | null>>(() =>
    createEmptyPitch(resolveFormation(initialPracticeMode ? 'frm-442' : 'frm-433'))
  );
  const [drawnCard, setDrawnCard] = useState<PlayerCard | null>(null);
  const [pickedFromDiscardId, setPickedFromDiscardId] = useState<string | null>(null);

  // 11-Mode & 11-Manual-Power State (Zero auto-activation)
  const [playerPowerState, setPlayerPowerState] = useState<MatchPowerState>(() =>
    createInitialMatchPowerState()
  );
  const [selectingPowerId, setSelectingPowerId] = useState<PowerCardId | null>(null);
  const [showPreMatchBriefing, setShowPreMatchBriefing] = useState<boolean>(false);
  const [showModeCollection, setShowModeCollection] = useState<boolean>(false);
  const [showDevTestingPanel, setShowDevTestingPanel] = useState<boolean>(false);
  const [modeCategoryFilter, setModeCategoryFilter] = useState<'ALL' | GameModeCategory>('ALL');
  const [resolvedVictoryType, setResolvedVictoryType] = useState<VictoryType | null>(null);
  const [devRefreshTick, setDevRefreshTick] = useState<number>(0);
  const matchStartMsRef = useRef<number>(Date.now());

  // Game Overlay UI States (Always Fullscreen)
  const [isOverlayMode, setIsOverlayMode] = useState<boolean>(true);
  const [browserFs, setBrowserFs] = useState<boolean>(() => isBrowserFullscreenActive());
  const [showMatchIntro, setShowMatchIntro] = useState<boolean>(false);
  const [hasEnteredArena, setHasEnteredArena] = useState<boolean>(false);
  const [showPracticeTutorial, setShowPracticeTutorial] = useState<boolean>(false);
  const [practiceTutorialStep, setPracticeTutorialStep] = useState<number>(0);
  const [showPowerCardsModal, setShowPowerCardsModal] = useState<boolean>(false);
  const [showMysteryRulesModal, setShowMysteryRulesModal] = useState<boolean>(false);
  const [hotPlayerRevealModalCard, setHotPlayerRevealModalCard] = useState<PlayerCard | null>(null);
  const [hotPlayerUnlocked, setHotPlayerUnlocked] = useState<boolean>(true);
  const [botHotPlayerUnlocked, setBotHotPlayerUnlocked] = useState<Record<number, boolean>>({});
  const [showRulebook, setShowRulebook] = useState<boolean>(false);
  const [quickOverlayTab, setQuickOverlayTab] = useState<'RULES' | 'XP' | null>(null);
  const [showVictoryOverlay, setShowVictoryOverlay] = useState<boolean>(false);
  const [inspectedSeatIndex, setInspectedSeatIndex] = useState<number>(0);
  const [hoveredSandboxSlotKey, setHoveredSandboxSlotKey] = useState<string | null>(null);
  const [turnToast, setTurnToast] = useState<{
    title: string;
    subtitle: string;
    tone: 'gold' | 'emerald' | 'sky';
  } | null>(null);

  // Bots & Match Resolution
  const [bots, setBots] = useState<BotState[]>([]);
  const [phase, setPhase] = useState<TurnPhase>('DRAW');
  const [activeBotIndex, setActiveBotIndex] = useState<number | null>(null);
  const [callerSeat, setCallerSeat] = useState<number | null>(null);
  const [turnNumber, setTurnNumber] = useState<number>(1);
  const [turnLog, setTurnLog] = useState<string[]>([]);
  const xpAwardedRef = useRef<boolean>(false);
  const tutorialShownAfterRevealRef = useRef<boolean>(false);
  const botTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Fixed 1920x1080 Reference Arena Layout (scaled uniformly by GameViewport)
  const [intelDrawerTab, setIntelDrawerTab] = useState<'STATS' | 'PLAYERS' | null>(null);
  const pitchStageRef = useRef<HTMLDivElement | null>(null);
  const modeTrackRef = useRef<HTMLDivElement | null>(null);
  const scrollModeTrack = (delta: number) => {
    modeTrackRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const isArenaEnded =
    phase === 'ENDED_GAME_UP' ||
    phase === 'ENDED_POWER_FINISH' ||
    phase === 'ENDED_100_KNOCKOUT' ||
    phase === 'ENDED_FULL_TIME' ||
    phase === 'ENDED_EMPTY_DECK';

  const activeDisplayedFormation =
    isArenaEnded && inspectedSeatIndex > 0
      ? bots.find((b) => b.seatIndex === inspectedSeatIndex)?.formation ?? playerFormation
      : playerFormation;

  const activeDisplayedVisualRows = useMemo(
    () => getFormationVisualRows(activeDisplayedFormation),
    [activeDisplayedFormation]
  );

  const formationRowCounts = useMemo(
    () => activeDisplayedVisualRows.map((row) => row.indices.length),
    [activeDisplayedVisualRows]
  );

  const pitchCardMetrics = useFormationCardSize(pitchStageRef, {
    rowCounts: formationRowCounts,
    cardAspectRatio: 5 / 7,
    reservedLeft: 12,
    reservedRight: 12,
    reservedTop: 28,
    reservedBottom: 16,
    rowHeaderHeight: 0,
    minCardWidth: 26,
    maxCardWidth: 210,
  });

  // Sync pre-game stadium background visibility with parent (clears when match kicks off)
  useEffect(() => {
    onPlayingStateChange?.(screen === 'PLAYING' || screen === 'MATCH_MENU');
  }, [screen, onPlayingStateChange]);

  useEffect(() => {
    return () => {
      onPlayingStateChange?.(false);
    };
  }, [onPlayingStateChange]);

  useEffect(() => {
    return subscribeBrowserFullscreen(setBrowserFs);
  }, []);

  useEffect(() => {
    void xpResetNonce;
  }, [xpResetNonce]);

  useEffect(() => {
    return () => {
      if (botTimerRef.current !== null) window.clearTimeout(botTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOverlayMode) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (quickOverlayTab) {
        setQuickOverlayTab(null);
      } else if (selectingPowerId) {
        setSelectingPowerId(null);
      } else if (showDevTestingPanel) {
        setShowDevTestingPanel(false);
      } else if (showModeCollection) {
        setShowModeCollection(false);
      } else if (showPreMatchBriefing) {
        setShowPreMatchBriefing(false);
      } else if (showPowerCardsModal) {
        setShowPowerCardsModal(false);
      } else if (hotPlayerRevealModalCard) {
        setHotPlayerRevealModalCard(null);
      } else if (showMysteryRulesModal) {
        setShowMysteryRulesModal(false);
      } else if (showPracticeTutorial) {
        setShowPracticeTutorial(false);
      } else if (showMatchIntro) {
        setShowMatchIntro(false);
        if (isPracticeMode && !tutorialShownAfterRevealRef.current) {
          tutorialShownAfterRevealRef.current = true;
          setPracticeTutorialStep(0);
          setShowPracticeTutorial(true);
        }
      } else if (showVictoryOverlay) {
        setShowVictoryOverlay(false);
      } else if (screen === 'MATCH_MENU') {
        setScreen('PLAYING');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [
    isOverlayMode,
    quickOverlayTab,
    selectingPowerId,
    showDevTestingPanel,
    showModeCollection,
    showPreMatchBriefing,
    showPowerCardsModal,
    hotPlayerRevealModalCard,
    showMysteryRulesModal,
    showPracticeTutorial,
    showMatchIntro,
    isPracticeMode,
    showVictoryOverlay,
    screen,
  ]);

  const handleToggleFullscreen = () => {
    setIsOverlayMode(true);
    if (isBrowserFullscreenActive()) {
      tryExitBrowserFullscreen(true);
    } else {
      tryEnterBrowserFullscreen(true);
    }
  };

  const handleToggleSetupFullscreen = () => {
    if (isBrowserFullscreenActive()) {
      tryExitBrowserFullscreen(true);
    } else {
      tryEnterBrowserFullscreen(true);
    }
  };

  const showToast = (
    title: string,
    subtitle: string,
    tone: 'gold' | 'emerald' | 'sky' = 'emerald'
  ) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setTurnToast({ title, subtitle, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setTurnToast(null);
    }, 2600);
  };

  const clearBotTimer = () => {
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
  };

  const activeModeId: GameModeId =
    (GAME_MODE_BY_ID[selectedRuleIds[0] as GameModeId]?.id as GameModeId | undefined) ??
    'mode-balance';
  const activeModeDef: GameModeDefinition =
    GAME_MODE_BY_ID[activeModeId] ?? GAME_MODES_REGISTRY[0];
  const testingCfg = getActiveTestingConfig();
  const overallMasterySummary = useMemo(
    () => getOverallMasterySummary(spState),
    [spState, devRefreshTick]
  );

  const activeRules: RuleCardSpec[] = useMemo(
    () => [toModeRuleCardSpec(activeModeDef)],
    [activeModeDef]
  );

  const hasDiverseMode = activeModeDef.id === 'mode-diverse';
  const isBalancedMode = activeModeDef.id === 'mode-balance';
  const isMysteryMode = activeModeDef.id === 'mode-mystery';
  const isAuctionMode = activeModeDef.id === 'mode-auction';
  const isLeagueLockedForActiveMode = (lg: LeagueName) =>
    Boolean(activeModeDef.lockedLeagues?.includes(lg));

  // Enforce locked leagues (e.g., Champions League & World League remain locked in Balanced Mode even in testing)
  useEffect(() => {
    if (activeModeDef.lockedLeagues?.includes(selectedLeague)) {
      setSelectedLeague(activeModeDef.recommendedLeague ?? 'Premier League');
    }
  }, [activeModeDef, selectedLeague]);

  const pushLog = (entry: string) => {
    setTurnLog((prev) => [entry, ...prev].slice(0, 8));
  };

  // Step 1: Select Game Mode (11 Mastery Modes + Mystery Mode & Auction Mode for testing)
  const handleSelectMode = (id: string) => {
    const modeDef = GAME_MODE_BY_ID[id as GameModeId];
    if (!modeDef) return;
    if (modeDef.id !== 'mode-mystery' && modeDef.id !== 'mode-auction') {
      const accessInfo = getModeAccessInfo(modeDef.id, spState);
      if (!accessInfo.canLaunch) {
        showToast('Mode Locked', `Master Lv.${modeDef.level - 1} first to unlock ${modeDef.title}.`, 'sky');
        return;
      }
    }
    playCardPlace(soundEnabled);
    setSelectedRuleIds([modeDef.id]);
    if (modeDef.lockedLeagues?.includes(selectedLeague)) {
      setSelectedLeague(modeDef.recommendedLeague ?? 'Premier League');
    } else if (
      modeDef.recommendedLeague &&
      modeDef.id !== 'mode-balance' &&
      modeDef.id !== 'mode-country' &&
      modeDef.id !== 'mode-eliteman'
    ) {
      setSelectedLeague(modeDef.recommendedLeague);
    }
  };

  // Step 2: Centered Formation Deck Draw
  const enterFormationStep = () => {
    if (formationTimerRef.current !== null) {
      window.clearTimeout(formationTimerRef.current);
      formationTimerRef.current = null;
    }
    if (pickedFormationIndex === null) {
      setFormationDeck(shuffleCards(FORMATIONS, getMatchRng()));
      setIsDrawingFormation(false);
    }
    setScreen('STEP_FORMATION');
  };

  const handleDrawFormationFromDeck = () => {
    if (isDrawingFormation || pickedFormationIndex !== null) return;
    if (formationTimerRef.current !== null) {
      window.clearTimeout(formationTimerRef.current);
      formationTimerRef.current = null;
    }
    playCardDraw(soundEnabled);
    setIsDrawingFormation(true);
    const freshDeck = shuffleCards(FORMATIONS, getMatchRng());
    setFormationDeck(freshDeck);
    formationTimerRef.current = window.setTimeout(() => {
      formationTimerRef.current = null;
      const drawn = freshDeck[0];
      setPlayerFormation(drawn);
      setPickedFormationIndex(0);
      setFormationRevealKey((k) => k + 1);
      setIsDrawingFormation(false);
      playCardPlace(soundEnabled);
    }, 340);
  };

  // Shared match deal routine
  const dealFreshMatch = (
    chosenFormation: FormationSpec,
    isRegame: boolean,
    opts?: {
      league?: LeagueName;
      players?: number;
      practice?: boolean;
      goDirectlyToPlaying?: boolean;
    }
  ) => {
    const rng = getMatchRng();
    const requestedLeague = opts?.league ?? selectedLeague;
    const targetLeague: LeagueName = activeModeDef.lockedLeagues?.includes(requestedLeague)
      ? activeModeDef.recommendedLeague ?? 'Premier League'
      : requestedLeague;
    const targetPlayers = opts?.players ?? playerCount;
    const targetPractice = opts?.practice ?? isPracticeMode;
    const goPlay = opts?.goDirectlyToPlaying ?? isRegame;

    const remainingFormations = shuffleCards(
      FORMATIONS.filter((f) => f.id !== chosenFormation.id),
      rng
    );

    const leagueBase = getLeagueCatalog(targetLeague, false);
    const clubFreq = new Map<string, number>();
    leagueBase.forEach((c) => clubFreq.set(c.club, (clubFreq.get(c.club) ?? 0) + 1));
    const marqueeAnchorCandidates = leagueBase
      .filter((c) => (clubFreq.get(c.club) ?? 0) >= 8)
      .slice(0, 36);
    const basePool =
      marqueeAnchorCandidates.length > 0 ? marqueeAnchorCandidates : leagueBase;
    const nonRepeatingPool =
      isRegame && specialCard && basePool.length > 1
        ? basePool.filter((c) => c.athleteId !== specialCard.athleteId)
        : basePool;
    const pickedSpecial =
      nonRepeatingPool[Math.floor(rng() * nonRepeatingPool.length)] ?? leagueBase[0];

    // Strict No-Duplicate & Legendary Exclusion:
    // - Regular footballers come strictly from the selected league's non-Legend catalog;
    //   Legends are NEVER placed in decks or shuffled starting 11s and are only obtainable via Trade power cards.
    // - The designated Hot Player NEVER appears as a playable card in any deck, squad, discard, or Legend pool.
    const includeLegendsInDecks = false;
    const pickedSpecialNorm = pickedSpecial.name.trim().toLowerCase();
    const singleLeaguePool = shuffleCards(
      buildSingleLeagueMatchPool(targetLeague, includeLegendsInDecks).filter(
        (c) =>
          c.athleteId !== pickedSpecial.athleteId &&
          c.name.trim().toLowerCase() !== pickedSpecialNorm
      ),
      rng
    );

    const dealDecks: DeckQueues = {
      GK: shuffleCards(singleLeaguePool.filter((c) => c.position === 'GK'), rng),
      DEF: shuffleCards(singleLeaguePool.filter((c) => c.position === 'DEF'), rng),
      MID: shuffleCards(singleLeaguePool.filter((c) => c.position === 'MID'), rng),
      ATK: shuffleCards(singleLeaguePool.filter((c) => c.position === 'ATK'), rng),
    };

    const playerPitch = dealExactFormationEleven(dealDecks, chosenFormation, rng);
    const randomizedNames = shuffleCards(BOT_NAME_POOL, rng);

    const initializedBots: BotState[] = Array.from({ length: targetPlayers - 1 }, (_, i) => {
      const botForm = remainingFormations[i % remainingFormations.length];
      const botPitch = dealExactFormationEleven(dealDecks, botForm, rng);
      const botName =
        targetPractice && targetPlayers === 2 && i === 0
          ? 'Practice Bot'
          : randomizedNames[i % randomizedNames.length];
      return {
        seatIndex: i + 1,
        id: `bot-${i + 1}`,
        name: botName,
        formation: botForm,
        pitchSlots: botPitch,
        powerState: createInitialMatchPowerState(),
      };
    });

    const isMysteryDeal = activeModeDef.id === 'mode-mystery';
    if (isMysteryDeal) {
      const forbiddenPool = new Set<string>([pickedSpecial.athleteId, pickedSpecialNorm]);
      getPitchCards(playerPitch).forEach((c) => {
        forbiddenPool.add(c.athleteId);
        forbiddenPool.add(c.name.trim().toLowerCase());
      });
      initializedBots.forEach((b) => {
        getPitchCards(b.pitchSlots).forEach((c) => {
          forbiddenPool.add(c.athleteId);
          forbiddenPool.add(c.name.trim().toLowerCase());
        });
      });
      capMysteryStartingGoldPlusBelowFive(playerPitch, dealDecks, forbiddenPool, rng);
      initializedBots.forEach((b) => {
        capMysteryStartingGoldPlusBelowFive(b.pitchSlots, dealDecks, forbiddenPool, rng);
      });
    }

    const seedDiscard =
      dealDecks.MID.pop() ??
      dealDecks.DEF.pop() ??
      dealDecks.ATK.pop() ??
      dealDecks.GK.pop();

    const initialHumanGoldPlus = getPitchCards(playerPitch).filter(
      (c) => getSinglePlayerCardBasePoints(c) >= 5
    ).length;
    const initialHumanUnlocked = !isMysteryDeal || initialHumanGoldPlus >= 5;
    const initialBotUnlockedMap: Record<number, boolean> = {};
    initializedBots.forEach((b) => {
      const bGoldPlus = getPitchCards(b.pitchSlots).filter(
        (c) => getSinglePlayerCardBasePoints(c) >= 5
      ).length;
      initialBotUnlockedMap[b.seatIndex] = !isMysteryDeal || bGoldPlus >= 5;
    });

    matchStartMsRef.current = Date.now();
    setSpecialCard(pickedSpecial);
    setHotPlayerUnlocked(initialHumanUnlocked);
    setBotHotPlayerUnlocked(initialBotUnlockedMap);
    setHotPlayerRevealModalCard(null);
    setShowMysteryRulesModal(false);
    setPlayerFormation(chosenFormation);
    setDecks(dealDecks);
    setDiscardPile(seedDiscard ? [seedDiscard] : []);
    setPitchSlots(playerPitch);
    setDrawnCard(null);
    setPickedFromDiscardId(null);
    setPlayerPowerState(createInitialMatchPowerState());
    setSelectingPowerId(null);
    setResolvedVictoryType(null);
    setShowPowerCardsModal(false);
    setBots(initializedBots);
    setCallerSeat(null);
    setActiveBotIndex(null);
    setTurnNumber(1);
    setPhase('DRAW');
    setCareerAward(null);
    setSpRewardSummary(null);
    setShowMatchIntro(Boolean(goPlay) && initialHumanUnlocked);
    setShowPracticeTutorial(false);
    setShowVictoryOverlay(false);
    setInspectedSeatIndex(0);
    setQuickOverlayTab(null);
    setTurnToast(null);
    setTurnLog([
      targetPractice
        ? `Practice Mode ready (${activeModeDef.title} · ${targetLeague} · ${chosenFormation.code} · 0 XP).`
        : isMysteryDeal
        ? `Mystery Mode dealt in ${chosenFormation.code}! Field 5+ Gold/Elite/Legend footballers to reveal your hidden Hot Player.`
        : isRegame
        ? `Regame dealt (${activeModeDef.title} · ${targetLeague} · ${chosenFormation.code})! Hot Player: ${pickedSpecial.name}.`
        : `${activeModeDef.title} (Lv.${activeModeDef.level}) dealt in ${chosenFormation.code}! Draw a card or manually activate a Power Card.`,
    ]);
    if (goPlay) {
      setScreen('PLAYING');
      playGameUpChime(soundEnabled);
    } else {
      playCardPlace(soundEnabled);
    }
  };

  // Formation -> Unified Match Intro Overlay directly (no extra briefing modal detour)
  const handleKickOffFromFormation = () => {
    clearBotTimer();
    const chosenFormation =
      pickedFormationIndex !== null ? formationDeck[pickedFormationIndex] : playerFormation;
    setPlayerFormation(chosenFormation);
    xpAwardedRef.current = false;
    tutorialShownAfterRevealRef.current = false;
    setShowPreMatchBriefing(false);
    setIsOverlayMode(true);
    tryEnterBrowserFullscreen();
    if (activeModeDef.id === 'mode-auction') {
      setScreen('PLAYING');
      playGameUpChime(soundEnabled);
      return;
    }
    dealFreshMatch(chosenFormation, false, { goDirectlyToPlaying: true });
    if (isMysteryMode) {
      setHasEnteredArena(true);
      setShowMatchIntro(false);
    } else {
      setHasEnteredArena(false);
      setShowMatchIntro(true);
    }
  };

  // One-click Quick Start from Setup (auto-draws locked formation and opens match directly)
  const handleQuickStart = () => {
    clearBotTimer();
    const rng = getMatchRng();
    const deck = shuffleCards(FORMATIONS, rng);
    const chosenFormation = deck[0] ?? FORMATIONS[0];
    setFormationDeck(deck);
    setPickedFormationIndex(0);
    setFormationRevealKey((k) => k + 1);
    setIsDrawingFormation(false);
    setPlayerFormation(chosenFormation);
    xpAwardedRef.current = false;
    tutorialShownAfterRevealRef.current = false;
    setShowPreMatchBriefing(false);
    setIsOverlayMode(true);
    tryEnterBrowserFullscreen();
    if (activeModeDef.id === 'mode-auction') {
      setScreen('PLAYING');
      playGameUpChime(soundEnabled);
      return;
    }
    dealFreshMatch(chosenFormation, false, { goDirectlyToPlaying: true });
    if (isMysteryMode) {
      setHasEnteredArena(true);
      setShowMatchIntro(false);
    } else {
      setHasEnteredArena(false);
      setShowMatchIntro(true);
    }
  };

  const handleStartFromBriefing = () => {
    clearBotTimer();
    xpAwardedRef.current = false;
    tutorialShownAfterRevealRef.current = false;
    setShowPreMatchBriefing(false);
    setIsOverlayMode(true);
    tryEnterBrowserFullscreen();
    dealFreshMatch(playerFormation, false, { goDirectlyToPlaying: true });
    if (isMysteryMode) {
      setHasEnteredArena(true);
      setShowMatchIntro(false);
    } else {
      setHasEnteredArena(false);
      setShowMatchIntro(true);
    }
  };

  // Instant Regame: replay immediately with the exact same Mode, League, Players & Formation
  const handleRegameSameSettings = () => {
    clearBotTimer();
    xpAwardedRef.current = false;
    tutorialShownAfterRevealRef.current = false;
    setIsOverlayMode(true);
    dealFreshMatch(playerFormation, true);
  };

  const resetToSetupStepOne = () => {
    clearBotTimer();
    setShowMatchIntro(false);
    setShowPreMatchBriefing(false);
    setShowPracticeTutorial(false);
    setShowVictoryOverlay(false);
    setSelectingPowerId(null);
    setQuickOverlayTab(null);
    setIsOverlayMode(true);
    setPickedFormationIndex(null);
    setScreen('STEP_MODE_PLAYERS');
  };

  const filledPitchCards = useMemo(() => getPitchCards(pitchSlots), [pitchSlots]);
  const isSquadComplete = filledPitchCards.length === 11 && drawnCard === null;
  const isEnded =
    phase === 'ENDED_GAME_UP' ||
    phase === 'ENDED_POWER_FINISH' ||
    phase === 'ENDED_100_KNOCKOUT' ||
    phase === 'ENDED_FULL_TIME' ||
    phase === 'ENDED_EMPTY_DECK';
  const finishLabel =
    resolvedVictoryType === 'SQUAD_VICTORY'
      ? 'Squad Victory'
      : resolvedVictoryType === 'KO_100'
      ? isBalancedMode
        ? '85-Point Knockout'
        : '100 KO Victory'
      : resolvedVictoryType === 'FINAL_WHISTLE'
      ? 'Final Whistle'
      : resolvedVictoryType === 'EMPTY_DECK'
      ? 'Empty-Deck Finish'
      : phase === 'ENDED_GAME_UP'
      ? 'Final Whistle'
      : phase === 'ENDED_100_KNOCKOUT'
      ? isBalancedMode
        ? '85-Point Knockout'
        : '100 KO Victory'
      : 'Empty-Deck Finish';

  // Single match-wide unavailability tracker across ALL active squads, open discard card, decks, and Special Player
  const matchUnavailablePool = useMemo(() => {
    const activeOpenDiscard =
      discardPile.length > 0 ? discardPile[discardPile.length - 1] : null;
    const allActiveCards: Array<PlayerCard | null | undefined> = [
      ...filledPitchCards,
      drawnCard,
      specialCard,
      activeOpenDiscard,
    ];
    // In Balanced Mode decks contain strictly regular league players (no Legends),
    // while in other modes Legends live in decks until drawn or traded out — exclude non-Legend deck cards
    // so Legend Trade always has access to unowned League Legends (and strips any copy from decks on trade).
    for (const pos of ['GK', 'DEF', 'MID', 'ATK'] as const) {
      for (const c of decks[pos]) {
        if (!isLegendCard(c)) allActiveCards.push(c);
      }
    }
    for (const bot of bots) {
      allActiveCards.push(...getPitchCards(bot.pitchSlots));
    }
    return buildUnavailablePool(allActiveCards);
  }, [filledPitchCards, drawnCard, specialCard, discardPile, decks, bots]);

  const isHotRevealed = !isMysteryMode || hotPlayerUnlocked || isEnded;
  const effectiveSpecialCard = isHotRevealed ? specialCard : null;

  const youScore = useMemo(
    () =>
      scoreSinglePlayerSquad({
        pitchSlots,
        formation: playerFormation,
        mode: activeModeDef,
        league: selectedLeague,
        specialCard,
        powerState: playerPowerState,
        isCaller: callerSeat === 0,
        finishType: resolvedVictoryType,
        selectingPowerId,
        unavailablePool: matchUnavailablePool,
        hotPlayerUnlocked,
      }),
    [
      pitchSlots,
      playerFormation,
      activeModeDef,
      selectedLeague,
      specialCard,
      playerPowerState,
      callerSeat,
      resolvedVictoryType,
      selectingPowerId,
      matchUnavailablePool,
      hotPlayerUnlocked,
      devRefreshTick,
    ]
  );

  useEffect(() => {
    if (phase !== 'SWAP_OR_THROW' || !drawnCard) {
      setHoveredSandboxSlotKey(null);
    }
  }, [phase, drawnCard]);

  const sandboxSwapPreviews = useMemo(() => {
    if (phase !== 'SWAP_OR_THROW' || !drawnCard) return null;
    const pos = drawnCard.position;
    const beforePts =
      youScore.baseSquadPoints +
      youScore.teammateBonusPoints +
      youScore.directBonusPoints;
    const map: Record<string, { beforePts: number; afterPts: number; delta: number }> = {};
    for (let idx = 0; idx < (playerFormation.slots[pos] ?? 0); idx++) {
      const slotKey = `${pos}-${idx}`;
      const nextSlots = { ...pitchSlots, [slotKey]: drawnCard };
      const nextScored = scoreSinglePlayerSquad({
        pitchSlots: nextSlots,
        formation: playerFormation,
        mode: activeModeDef,
        league: selectedLeague,
        specialCard,
        powerState: playerPowerState,
        isCaller: false,
        finishType: null,
        unavailablePool: matchUnavailablePool,
        hotPlayerUnlocked,
      });
      const afterPts =
        nextScored.baseSquadPoints +
        nextScored.teammateBonusPoints +
        nextScored.directBonusPoints;
      map[slotKey] = { beforePts, afterPts, delta: afterPts - beforePts };
    }
    return map;
  }, [
    phase,
    drawnCard,
    youScore,
    playerFormation,
    pitchSlots,
    activeModeDef,
    selectedLeague,
    specialCard,
    playerPowerState,
    matchUnavailablePool,
    hotPlayerUnlocked,
  ]);

  const ruleBreakActive = youScore.ruleBreakActive;

  const displayedAllowedPowerIds: PowerCardId[] = useMemo(() => {
    const overrides = getTemporaryMatchOverrides();
    if (overrides.unlockAllPowerCardsTemporarily) {
      return POWER_CARDS_REGISTRY.map((p) => p.id);
    }
    return activeModeDef.allowedPowerCards;
  }, [activeModeDef, devRefreshTick]);

  const effectiveModeLimits = useMemo(
    () => getEffectiveModeLimits(activeModeDef),
    [activeModeDef, devRefreshTick]
  );

  const rankingsTable = useMemo(() => {
    const buildRow = (
      seatIndex: number,
      id: string,
      name: string,
      formationCode: string,
      formationId: string,
      pitchSlots: Record<string, PlayerCard | null>,
      pitchCards: PlayerCard[],
      score: SinglePlayerSquadScore
    ) => ({
      seatIndex,
      id,
      name,
      formationCode,
      formationId,
      pitchSlots,
      count: pitchCards.length,
      pitchCards,
      basePoints: score.baseSquadPoints,
      teammateBonusPoints: score.teammateBonusPoints,
      completionBonus: 0,
      powerBonusPts: score.directBonusPoints,
      gameUpCallerBonus: score.callerBonusPoints,
      nonGameUpPenalty: 0,
      defeatPenaltyPoints: score.defeatPenaltyPoints,
      incompleteObjectivesPenaltyPoints: score.incompleteObjectivesPenaltyPoints,
      isComplete: score.metrics.isLegalXI,
      incompletePenalty: 0,
      rulePassed: score.objectiveEval.allPassed,
      passedRulesCount: score.objectiveEval.objectives.filter((o) => o.passed).length,
      totalRulesCount: score.objectiveEval.objectives.length,
      ruleAdjustment: score.modePenaltyPoints ? -score.modePenaltyPoints : 0,
      ruleResults: toEvaluatedRuleResults(score, activeModeDef, selectedLeague),
      ruleBreakActive: score.ruleBreakActive,
      koEligible: score.ko100Eligible,
      xpEligible: true,
      netScore: score.totalMatchPoints,
      legendCount: score.metrics.legendCount,
      goldenCount: score.metrics.goldCount,
      silverCount: score.metrics.silverCount,
      exactSpecialMatch: score.metrics.exactSpecialPresent,
      hasDuplicates: score.metrics.hasDuplicates,
    });

    const rows = [
      buildRow(
        0,
        'seat-0',
        `${playerDisplayName} (Seat 1)`,
        playerFormation.code,
        playerFormation.id,
        pitchSlots,
        filledPitchCards,
        youScore
      ),
      ...bots.map((bot) => {
        const bCards = getPitchCards(bot.pitchSlots);
        const bScore = scoreSinglePlayerSquad({
          pitchSlots: bot.pitchSlots,
          formation: bot.formation,
          mode: activeModeDef,
          league: selectedLeague,
          specialCard,
          powerState: bot.powerState,
          isCaller: callerSeat === bot.seatIndex,
          finishType: resolvedVictoryType,
          unavailablePool: matchUnavailablePool,
          hotPlayerUnlocked: botHotPlayerUnlocked[bot.seatIndex] ?? !isMysteryMode,
        });
        return buildRow(
          bot.seatIndex,
          bot.id,
          `${bot.name} (Seat ${bot.seatIndex + 1})`,
          bot.formation.code,
          bot.formation.id,
          bot.pitchSlots,
          bCards,
          bScore
        );
      }),
    ];

    return rows.sort((a, b) => {
      // In Balanced Mode, the participant who activates Final Whistle or reaches 85-Pt KO is immediately declared the winner!
      if (
        isBalancedMode &&
        callerSeat !== null &&
        (resolvedVictoryType === 'FINAL_WHISTLE' ||
          resolvedVictoryType === 'KO_100' ||
          resolvedVictoryType === 'SQUAD_VICTORY')
      ) {
        if (a.seatIndex === callerSeat) return -1;
        if (b.seatIndex === callerSeat) return 1;
      }
      if (b.netScore !== a.netScore) return b.netScore - a.netScore;
      if (a.rulePassed !== b.rulePassed) return a.rulePassed ? -1 : 1;
      if (b.legendCount !== a.legendCount) return b.legendCount - a.legendCount;
      if (b.goldenCount !== a.goldenCount) return b.goldenCount - a.goldenCount;
      if (b.silverCount !== a.silverCount) return b.silverCount - a.silverCount;
      return a.seatIndex - b.seatIndex;
    });
  }, [
    playerDisplayName,
    playerFormation.code,
    playerFormation.id,
    pitchSlots,
    filledPitchCards,
    youScore,
    bots,
    activeModeDef,
    selectedLeague,
    specialCard,
    callerSeat,
    resolvedVictoryType,
    isBalancedMode,
    isMysteryMode,
    botHotPlayerUnlocked,
    matchUnavailablePool,
  ]);

  const applyVictoryResolution = (
    vType: VictoryType,
    caller: number | null,
    logLine?: string
  ) => {
    clearBotTimer();
    setActiveBotIndex(null);
    setSelectingPowerId(null);
    setResolvedVictoryType(vType);
    setCallerSeat(caller);
    setPhase(toVictoryTurnPhase(vType));
    playGameUpChime(soundEnabled);
    if (logLine) pushLog(logLine);
  };

  // Award Personal Career XP, 11-Mode Mastery, & Telemetry on match end (NEVER Practice Mode)
  useEffect(() => {
    if (!isEnded || xpAwardedRef.current) return;
    xpAwardedRef.current = true;

    if (isPracticeMode) {
      setCareerAward(null);
      setSpRewardSummary(null);
      setShowVictoryOverlay(true);
      return;
    }

    const winnerId = rankingsTable[0]?.xpEligible ? rankingsTable[0].id : null;
    const yourRankIdx = Math.max(0, rankingsTable.findIndex((r) => r.seatIndex === 0));
    const youRow = rankingsTable.find((r) => r.seatIndex === 0);
    const youWon = winnerId === 'seat-0';
    const opponentRows = rankingsTable.filter((r) => r.seatIndex !== 0);
    const maxOpponentBase = opponentRows.reduce((max, r) => Math.max(max, r.basePoints), 0);
    const beatHigherBaseOpponent = youWon && maxOpponentBase > (youRow?.basePoints ?? 0);
    const wonAfterOpponentWhistle =
      youWon &&
      callerSeat !== null &&
      callerSeat !== 0 &&
      (resolvedVictoryType === 'SQUAD_VICTORY' ||
        resolvedVictoryType === 'KO_100' ||
        resolvedVictoryType === 'FINAL_WHISTLE');
    const legalSquad = Boolean(youRow?.isComplete && youRow?.rulePassed && !youRow?.hasDuplicates);
    const legendTradesUsed = playerPowerState.activationHistory.filter(
      (a) => a.category === 'TRADE'
    ).length;
    const matchId = `solo-${Date.now()}-${turnNumber}`;

    recordModeMatchTelemetry(activeModeDef.id, {
      humanWon: youWon,
      durationSec: Math.max(1, Math.round((Date.now() - matchStartMsRef.current) / 1000)),
      finalPoints: youRow?.netScore ?? 0,
      powerActivations: playerPowerState.activationsUsed,
      legendTrades: legendTradesUsed,
      victoryType: resolvedVictoryType ?? 'EMPTY_DECK',
      objectivesCompleted: Boolean(youRow?.rulePassed),
    });

    const spSummary = processSinglePlayerMatchResult({
      matchId,
      league: selectedLeague,
      modeId: activeModeDef.id,
      formationCode: playerFormation.code,
      finishLabel,
      finalScore: youRow?.netScore ?? 0,
      basePoints: youRow?.basePoints ?? 0,
      won: youWon,
      legalSquad,
      legendTradesUsed,
      heldExactSpecialPlayer: Boolean(youRow?.exactSpecialMatch),
      beatHigherBaseOpponent,
      wonAfterOpponentWhistle,
      activatedPowerCount: playerPowerState.activationsUsed,
      powerUsageByCardId: playerPowerState.usageCounts,
      victoryType: resolvedVictoryType ?? 'EMPTY_DECK',
      specialCard: specialCard ?? null,
    });
    setSpRewardSummary(spSummary);

    const res = recordCareerMatch({
      matchId,
      modeType: 'SOLO',
      league: selectedLeague,
      finishLabel,
      finalScore: youRow?.netScore ?? 0,
      won: youWon,
      xpEligible: Boolean(youRow?.xpEligible),
      rankPosition: yourRankIdx + 1,
      totalPlayers: rankingsTable.length,
      powerCardsCount: playerPowerState.activationsUsed,
      overrideXp: {
        xpEarned: spSummary.totalXpEarned,
        breakdown: spSummary.xpBreakdownText,
      },
    });
    const nextRank = getManagerRank(res.profile.totalXp);
    setCareerAward({
      xpEarned: res.xpEarned,
      breakdown: res.breakdown,
      rankTitle: nextRank.title,
      level: nextRank.level,
      totalXp: res.profile.totalXp,
    });
    setShowVictoryOverlay(true);
  }, [
    isEnded,
    rankingsTable,
    turnNumber,
    isPracticeMode,
    selectedLeague,
    finishLabel,
    activeModeDef.id,
    callerSeat,
    resolvedVictoryType,
    playerFormation.code,
    specialCard,
    playerPowerState,
  ]);

  const runBotSequence = (
    startingDecks: DeckQueues,
    startingDiscard: PlayerCard[],
    startingBots: BotState[],
    botStep: number,
    currentHumanPitch: Record<string, PlayerCard | null> = pitchSlots,
    currentBotUnlockedMap: Record<number, boolean> = botHotPlayerUnlocked
  ) => {
    if (botStep >= startingBots.length) {
      setActiveBotIndex(null);
      setPhase('DRAW');
      setTurnNumber((t) => t + 1);
      return;
    }

    setActiveBotIndex(botStep);
    botTimerRef.current = window.setTimeout(() => {
      const bot = startingBots[botStep];
      // Build unavailable pool of OTHER participants' active Playing XIs + Special Player.
      // (Draw decks and open discard must NOT be included here, or drawn cards would be blocked;
      // Legend Trade internally adds active decks & discard when validating match-wide uniqueness.)
      const otherHeldCards: Array<PlayerCard | null | undefined> = [
        ...getPitchCards(currentHumanPitch),
        specialCard,
      ];
      for (let i = 0; i < startingBots.length; i++) {
        if (i === botStep) continue;
        otherHeldCards.push(...getPitchCards(startingBots[i].pitchSlots));
      }
      const botUnavailablePool = buildUnavailablePool(otherHeldCards);
      const botUnlockedFlag = currentBotUnlockedMap[bot.seatIndex] ?? !isMysteryMode;

      const botRes = executeFairSinglePlayerBotTurn({
        botName: bot.name,
        botSeatIndex: bot.seatIndex,
        botFormation: bot.formation,
        botPitchSlots: bot.pitchSlots,
        botPowerState: bot.powerState,
        decks: startingDecks,
        discardPile: startingDiscard,
        mode: activeModeDef,
        league: selectedLeague,
        specialCard,
        turnNumber,
        unavailablePool: botUnavailablePool,
        hotPlayerUnlocked: botUnlockedFlag,
      });

      const nextBotUnlockedMap = botRes.revealedHotPlayerThisTurn
        ? { ...currentBotUnlockedMap, [bot.seatIndex]: true }
        : currentBotUnlockedMap;

      if (botRes.revealedHotPlayerThisTurn) {
        setBotHotPlayerUnlocked(nextBotUnlockedMap);
      }

      const nextBots = startingBots.map((b, idx) =>
        idx === botStep
          ? {
              ...b,
              pitchSlots: botRes.botPitchSlots,
              powerState: botRes.botPowerState,
            }
          : b
      );

      setDecks(botRes.decks);
      setDiscardPile(botRes.discardPile);
      setBots(nextBots);
      botRes.logs.forEach((line) => pushLog(line));

      if (botRes.endedByEmptyDeck) {
        applyVictoryResolution(
          'EMPTY_DECK',
          null,
          `${bot.name} drew into an empty deck — Empty-Deck Ending triggered.`
        );
        return;
      }

      if (!isPracticeMode && botRes.victoryTriggered) {
        applyVictoryResolution(
          botRes.victoryTriggered,
          bot.seatIndex,
          `${bot.name} won via ${
            botRes.victoryTriggered === 'KO_100' && isBalancedMode
              ? '85-Point Knockout'
              : botRes.victoryTriggered === 'FINAL_WHISTLE'
              ? 'Final Whistle'
              : botRes.victoryTriggered
          }!`
        );
        return;
      }

      runBotSequence(
        botRes.decks,
        botRes.discardPile,
        nextBots,
        botStep + 1,
        currentHumanPitch,
        nextBotUnlockedMap
      );
    }, botTurnDelayMs);
  };

  const advanceToBots = (
    nextDecks: DeckQueues,
    nextDiscard: PlayerCard[],
    currentHumanPitch: Record<string, PlayerCard | null> = pitchSlots
  ) => {
    setPhase('BOT_TURNS');
    runBotSequence(nextDecks, nextDiscard, bots, 0, currentHumanPitch, botHotPlayerUnlocked);
  };

  const checkAndHandleHumanHotPlayerReveal = (
    nextPitchSlots: Record<string, PlayerCard | null>,
    nextDecks: DeckQueues,
    nextDiscard: PlayerCard[]
  ): boolean => {
    if (!isMysteryMode || hotPlayerUnlocked) return false;
    const m = evaluateSquadMetrics(nextPitchSlots, playerFormation, null);
    if (m.goldOrHigherCount >= 5) {
      setHotPlayerUnlocked(true);
      if (specialCard) setHotPlayerRevealModalCard(specialCard);
      playGameUpChime(soundEnabled);
      pushLog(
        `Objective 1 Complete: 5+ Gold+ achieved! Hot Player revealed: ${specialCard?.name ?? 'Unknown'} (${specialCard?.club ?? ''}) — turn passed.`
      );
      advanceToBots(nextDecks, nextDiscard, nextPitchSlots);
      return true;
    }
    return false;
  };

  const handleDrawFromDeck = (pos: Position) => {
    if (phase !== 'DRAW') return;
    const deck = decks[pos];
    if (deck.length === 0) {
      applyVictoryResolution('EMPTY_DECK', null, `${pos} deck exhausted — Empty-Deck Ending triggered.`);
      return;
    }

    const nextCard = deck[deck.length - 1];
    const cardPts = getSinglePlayerCardBasePoints(nextCard);
    setDecks((prev) => ({ ...prev, [pos]: prev[pos].slice(0, -1) }));
    setDrawnCard(nextCard);
    setPickedFromDiscardId(null);
    setPhase('SWAP_OR_THROW');
    playCardDraw(soundEnabled);
    if (isSpecialPlayerTeammate(nextCard, effectiveSpecialCard)) {
      showToast(
        'Hot Club Teammate Drawn',
        `${nextCard.name} (${nextCard.club}) · Highlighted Blue`,
        'sky'
      );
    } else if (nextCard.tier === 'LEGEND') {
      showToast('League Legend Drawn · 10 PTS', `${nextCard.name} (${nextCard.position})`, 'gold');
    }
    pushLog(`Drew ${nextCard.name} (${nextCard.club} · ${cardPts}P). Swap into ${pos} or throw!`);
  };

  const handleTakeDiscard = () => {
    if (phase !== 'DRAW' || discardPile.length === 0) return;
    const topCard = discardPile[discardPile.length - 1];
    // Strict match-wide duplicate guard before claiming discard
    const heldElsewherePool = buildUnavailablePool([
      ...filledPitchCards,
      specialCard,
      ...bots.flatMap((b) => getPitchCards(b.pitchSlots)),
    ]);
    if (isCardInUnavailablePool(topCard, heldElsewherePool)) {
      showToast(
        'Duplicate Blocked',
        `${topCard.name} is already active in this match and cannot be claimed.`,
        'sky'
      );
      return;
    }
    setDiscardPile((prev) => prev.slice(0, -1));
    setDrawnCard(topCard);
    setPickedFromDiscardId(topCard.variantId);
    setPhase('SWAP_OR_THROW');
    playCardDraw(soundEnabled);
    pushLog(`Claimed ${topCard.name} (${topCard.club}). Swap into a ${topCard.position} slot!`);
  };

  const handlePitchSlotClick = (slotKey: string, slotPos: Position) => {
    if (phase !== 'SWAP_OR_THROW' || !drawnCard) return;
    if (drawnCard.position !== slotPos) {
      pushLog(
        `Position mismatch: ${drawnCard.name} (${drawnCard.position}) cannot replace ${slotPos}.`
      );
      return;
    }

    const otherActiveCards: Array<PlayerCard | null | undefined> = [
      specialCard,
      ...Object.entries(pitchSlots)
        .filter(([k]) => k !== slotKey)
        .map(([, c]) => c),
      ...bots.flatMap((b) => getPitchCards(b.pitchSlots)),
    ];
    const activeConflictPool = buildUnavailablePool(otherActiveCards);
    if (isCardInUnavailablePool(drawnCard, activeConflictPool)) {
      showToast(
        'Duplicate Blocked',
        `${drawnCard.name} is already active in this match (Strict No-Duplicate Rule).`,
        'sky'
      );
      pushLog(`Duplicate athlete blocked: ${drawnCard.name} is already active in the match.`);
      return;
    }

    const displaced = pitchSlots[slotKey];
    const nextDiscard = displaced ? [...discardPile, displaced] : [...discardPile];
    const nextPitchSlots = { ...pitchSlots, [slotKey]: drawnCard };

    setPitchSlots(nextPitchSlots);
    setDrawnCard(null);
    setPickedFromDiscardId(null);
    setDiscardPile(nextDiscard);
    playCardPlace(soundEnabled);
    pushLog(
      displaced
        ? `Swapped ${drawnCard.name} into ${slotKey} and threw ${displaced.name}.`
        : `Placed ${drawnCard.name} into ${slotKey}.`
    );

    if (checkAndHandleHumanHotPlayerReveal(nextPitchSlots, decks, nextDiscard)) {
      return;
    }

    const victoryCheck = resolveMatchVictory({
      pitchSlots: nextPitchSlots,
      formation: playerFormation,
      mode: activeModeDef,
      league: selectedLeague,
      specialCard,
      powerState: playerPowerState,
      requestedAction: 'AUTO_CHECK',
      unavailablePool: matchUnavailablePool,
      hotPlayerUnlocked,
    });
    if (victoryCheck.shouldEndMatch && victoryCheck.victoryType) {
      const winBonusTxt =
        isBalancedMode || isMysteryMode ? '+20 PTS Victory Bonus' : '+15 PTS Caller Bonus';
      const vLabel =
        victoryCheck.victoryType === 'KO_100' && isBalancedMode
          ? '85-Point Knockout'
          : victoryCheck.victoryType;
      applyVictoryResolution(
        victoryCheck.victoryType,
        0,
        `Victory Triggered: ${vLabel} (${winBonusTxt})!`
      );
      return;
    }

    advanceToBots(decks, nextDiscard, nextPitchSlots);
  };

  const handleThrowDrawnCard = () => {
    if (phase !== 'SWAP_OR_THROW' || !drawnCard) return;
    if (pickedFromDiscardId === drawnCard.variantId) {
      pushLog('Anti-ping-pong rule: cannot throw back the exact card claimed from Discard.');
      return;
    }

    const thrown = drawnCard;
    const nextDiscard = [...discardPile, thrown];

    setDrawnCard(null);
    setPickedFromDiscardId(null);
    setDiscardPile(nextDiscard);
    playCardDiscard(soundEnabled);
    pushLog(`Threw ${thrown.name} (${thrown.club}) to Discard Pile.`);
    advanceToBots(decks, nextDiscard);
  };

  // Manual Power Card Handlers (Zero Auto-Activation)
  const handleOpenSpecPower = (powerId: PowerCardId) => {
    const evalItem = youScore.powerEvals[powerId];
    if (evalItem?.status === 'NO_ELIGIBLE_TRADE') {
      incrementUnavailableTradeTelemetry(activeModeDef.id);
    }
    setShowPowerCardsModal(false);
    setSelectingPowerId(powerId);
  };

  const handleConfirmBonusPower = (powerId: PowerCardId) => {
    if (isEnded || phase !== 'DRAW') {
      showToast('Action Blocked', 'Activate Power Cards during your Draw step.', 'sky');
      return;
    }
    const res = activateBonusPowerCard(
      powerId,
      activeModeDef,
      selectedLeague,
      pitchSlots,
      playerFormation,
      specialCard,
      playerPowerState,
      turnNumber
    );
    if (!res.ok) {
      showToast('Activation Unavailable', res.error ?? 'Cannot activate power right now.', 'sky');
      return;
    }
    const def = POWER_CARD_BY_ID[powerId];
    setPlayerPowerState(res.nextPowerState);
    setSelectingPowerId(null);
    playGameUpChime(soundEnabled);
    showToast(`${def.title} Activated`, `+${res.awardedBonus} Bonus PTS locked in`, 'gold');
    pushLog(`Activated ${def.title} (+${res.awardedBonus} PTS)!`);

    const victoryCheck = resolveMatchVictory({
      pitchSlots,
      formation: playerFormation,
      mode: activeModeDef,
      league: selectedLeague,
      specialCard,
      powerState: res.nextPowerState,
      requestedAction: 'AUTO_CHECK',
      hotPlayerUnlocked,
    });
    if (victoryCheck.shouldEndMatch && victoryCheck.victoryType) {
      applyVictoryResolution(
        victoryCheck.victoryType,
        0,
        `Victory Triggered after ${def.title}: ${victoryCheck.victoryType}!`
      );
    }
  };

  const handleConfirmTradePower = (
    powerId: PowerCardId,
    groupKey: string,
    slotKey: string,
    legend: PlayerCard
  ) => {
    if (isEnded || phase !== 'DRAW') {
      showToast('Action Blocked', 'Execute Power Trades during your Draw step.', 'sky');
      return;
    }
    const res = executeLegendaryTradePower(
      powerId,
      groupKey,
      slotKey,
      legend,
      activeModeDef,
      selectedLeague,
      pitchSlots,
      playerFormation,
      specialCard,
      playerPowerState,
      turnNumber,
      matchUnavailablePool
    );
    if (!res.ok) {
      showToast('Trade Blocked', res.error ?? 'Trade could not be completed.', 'sky');
      return;
    }
    const nextDiscard = res.displacedCard
      ? [...discardPile, res.displacedCard]
      : [...discardPile];
    const legNorm = legend.name.trim().toLowerCase();
    const cleanedDecks: DeckQueues = {
      GK: decks.GK.filter((c) => c.athleteId !== legend.athleteId && c.name.trim().toLowerCase() !== legNorm),
      DEF: decks.DEF.filter((c) => c.athleteId !== legend.athleteId && c.name.trim().toLowerCase() !== legNorm),
      MID: decks.MID.filter((c) => c.athleteId !== legend.athleteId && c.name.trim().toLowerCase() !== legNorm),
      ATK: decks.ATK.filter((c) => c.athleteId !== legend.athleteId && c.name.trim().toLowerCase() !== legNorm),
    };
    const def = POWER_CARD_BY_ID[powerId];
    setDecks(cleanedDecks);
    setPitchSlots(res.nextPitchSlots);
    setPlayerPowerState(res.nextPowerState);
    setDiscardPile(nextDiscard);
    setSelectingPowerId(null);
    playGameUpChime(soundEnabled);
    showToast(
      `${def.title} Completed · 10 PTS`,
      `${legend.name} replaced ${res.displacedCard?.name ?? 'player'}`,
      'gold'
    );
    pushLog(
      `${def.title}: Traded ${res.displacedCard?.name ?? 'player'} for Legend ${legend.name} (10 PTS)!`
    );

    if (checkAndHandleHumanHotPlayerReveal(res.nextPitchSlots, cleanedDecks, nextDiscard)) {
      return;
    }

    const victoryCheck = resolveMatchVictory({
      pitchSlots: res.nextPitchSlots,
      formation: playerFormation,
      mode: activeModeDef,
      league: selectedLeague,
      specialCard,
      powerState: res.nextPowerState,
      requestedAction: 'AUTO_CHECK',
      unavailablePool: matchUnavailablePool,
      hotPlayerUnlocked,
    });
    if (victoryCheck.shouldEndMatch && victoryCheck.victoryType) {
      const vLabel =
        victoryCheck.victoryType === 'KO_100' && isBalancedMode
          ? '85-Point Knockout'
          : victoryCheck.victoryType;
      applyVictoryResolution(
        victoryCheck.victoryType,
        0,
        `Victory Triggered after ${def.title}: ${vLabel}!`
      );
    }
  };

  const canCallGameUp =
    isSquadComplete &&
    phase === 'DRAW' &&
    youScore.canCallFinalWhistle;

  const canCallKnockout =
    isSquadComplete &&
    phase === 'DRAW' &&
    youScore.ko100Eligible;

  const handleCallGameUp = () => {
    if (!canCallGameUp) return;
    const victoryCheck = resolveMatchVictory({
      pitchSlots,
      formation: playerFormation,
      mode: activeModeDef,
      league: selectedLeague,
      specialCard,
      powerState: playerPowerState,
      requestedAction: 'CALL_FINAL_WHISTLE',
      unavailablePool: matchUnavailablePool,
      hotPlayerUnlocked,
    });
    if (victoryCheck.shouldEndMatch && victoryCheck.victoryType) {
      applyVictoryResolution(
        victoryCheck.victoryType,
        0,
        `You called Final Whistle (${isBalancedMode || isMysteryMode ? '+20 PTS Victory Bonus' : '+15 PTS Caller Bonus'})!`
      );
    }
  };

  const handleCallKnockout = () => {
    if (!canCallKnockout) return;
    const victoryCheck = resolveMatchVictory({
      pitchSlots,
      formation: playerFormation,
      mode: activeModeDef,
      league: selectedLeague,
      specialCard,
      powerState: playerPowerState,
      requestedAction: 'AUTO_CHECK',
      unavailablePool: matchUnavailablePool,
      hotPlayerUnlocked,
    });
    if (victoryCheck.shouldEndMatch && victoryCheck.victoryType) {
      applyVictoryResolution(
        victoryCheck.victoryType,
        0,
        `You triggered ${
          isBalancedMode
            ? '85-Point Knockout (+20 PTS Victory Bonus)'
            : isMysteryMode
            ? `${youScore.koThreshold}-Point Knockout (+20 PTS Victory Bonus)`
            : `${victoryCheck.victoryType} (+15 PTS Caller Bonus)`
        }!`
      );
    }
  };

  const topDiscard = discardPile.length > 0 ? discardPile[discardPile.length - 1] : null;

  const isArenaScreen = screen === 'PLAYING' || screen === 'MATCH_MENU';

  const arenaContent = (
    <div
      className={
        isArenaScreen
          ? `w-full h-full flex-1 min-h-0 ${theme.arenaBgClass} text-white flex flex-col overflow-hidden`
          : isOverlayMode
          ? `sb-fullscreen-shell ${theme.arenaBgClass} text-white`
          : 'w-full flex-1 min-h-0 bg-[#041033]/55 backdrop-blur-md text-white flex flex-col overflow-hidden sb-setup-shell'
      }
    >
      {/* CLEAN SETUP HEADER: Top-Left Back Only, Top-Right Option Bar */}
      {screen !== 'PLAYING' && screen !== 'MATCH_MENU' && (
        <div className="shrink-0 border-b border-blue-400/20 bg-[#041033]/75 backdrop-blur-md px-2.5 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (screen === 'STEP_MODE_PLAYERS') {
                  onBackToSports();
                } else if (screen === 'STEP_FORMATION') {
                  setScreen('STEP_MODE_PLAYERS');
                }
              }}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-white/25 bg-white/10 text-xs font-bold text-white hover:bg-white/20 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            {isPracticeMode ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-sky-400/50 bg-sky-500/20 font-mono text-[10px] font-bold text-sky-200 shrink-0">
                <GraduationCap className="w-3 h-3" />
                PRACTICE · 0 XP
              </span>
            ) : (
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-400/45 bg-amber-500/15 font-mono text-[10px] font-bold text-amber-200 shrink-0 tabular-nums">
                  <Crown className="w-3 h-3 text-amber-300" />
                  <span>LV.{activeModeDef.level}</span>
                  <span className="hidden sm:inline text-blue-200/90">
                    · {overallMasterySummary.masteredCount}/11 MASTERED
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowModeCollection(true)}
                  className="hidden sm:inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-blue-400/40 bg-[#081F56]/75 text-[11px] font-bold text-blue-200 hover:bg-[#0D2B74] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Trophy className="w-3 h-3 text-amber-300" />
                  <span>11 Modes</span>
                </button>
                {testingCfg.testingMode && isDevUiEnabled() && (
                  <button
                    type="button"
                    onClick={() => setShowDevTestingPanel(true)}
                    className="hidden sm:inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <FlaskConical className="w-3 h-3" />
                    <span>Dev Test</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Unified Top-Right Option Bar */}
          <div className="flex items-center gap-1 rounded-xl border border-blue-400/25 bg-[#041033]/85 backdrop-blur-md p-1 shrink-0 shadow-lg">
            <button
              type="button"
              onClick={onOpenProfile}
              title="Profile & Career XP"
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-amber-300/35 bg-amber-400/10 text-xs font-bold text-amber-100 hover:bg-amber-400/20 cursor-pointer whitespace-nowrap shrink-0"
            >
              <User className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden md:inline">Profile</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRulebook(true)}
              title="Rulebook"
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-amber-400/40 bg-amber-500/15 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Rulebook</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              title="Settings"
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-sky-300/35 bg-sky-500/15 text-xs font-semibold text-sky-100 hover:bg-sky-500/25 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Settings</span>
            </button>
            {isBrowserFullscreenSupported() && (
              <button
                type="button"
                onClick={handleToggleSetupFullscreen}
                title={browserFs ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-blue-400/40 bg-blue-600/20 text-xs font-semibold text-blue-200 hover:bg-blue-600/30 cursor-pointer whitespace-nowrap shrink-0"
              >
                {browserFs ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                <span className="hidden lg:inline">{browserFs ? 'Exit' : 'Fullscreen'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onReturnHome}
              title="Home"
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-white/20 bg-white/10 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Home</span>
            </button>
          </div>
        </div>
      )}

      {/* SELECT MODE + LEAGUE + NO. OF PLAYERS */}
      {screen === 'STEP_MODE_PLAYERS' && (
        <div className="sb-setup-shell-inner flex-1 min-h-0 flex flex-col bg-gradient-to-b from-[#041033]/35 via-transparent to-[#020B24]/55">
        <div className="sb-setup-body flex-1 min-h-0 overflow-y-auto overflow-x-clip p-3 sm:p-4 lg:p-5 flex flex-col justify-between gap-2.5">
          {/* Top Section: 11 Progressive Game Modes (Horizontal Scroll Only) */}
          <div className="sb-setup-modes flex-1 min-h-0 flex flex-col gap-2">
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display sb-title-lg font-bold text-white drop-shadow-sm">
                  Select Game Mode ({SINGLE_PLAYER_SELECTABLE_MODES.length})
                </h2>
                {testingCfg.testingMode && isDevUiEnabled() && (
                  <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-bold text-cyan-300 uppercase">
                    <FlaskConical className="w-3 h-3" />
                    Testing Access Active
                  </span>
                )}
                {isPracticeMode && (
                  <span className="text-[11px] font-mono font-semibold text-sky-300">
                    (Practice Tutorials · 0 XP)
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(['ALL', ...GAME_MODE_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setModeCategoryFilter(cat)}
                    className={`h-7 px-2.5 rounded-lg text-[10.5px] font-bold transition-colors cursor-pointer ${
                      modeCategoryFilter === cat
                        ? 'bg-gradient-to-b from-[#E11D38] to-[#B10E27] text-white'
                        : 'border border-blue-400/25 bg-[#041033]/75 text-slate-200 hover:bg-blue-900/50'
                    }`}
                  >
                    {cat === 'ALL' ? `All ${SINGLE_PLAYER_SELECTABLE_MODES.length}` : cat}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowModeCollection(true)}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-blue-400/45 bg-blue-600/20 text-[10.5px] font-bold text-blue-200 hover:bg-blue-600/30 cursor-pointer"
                >
                  <Trophy className="w-3 h-3 text-amber-300" />
                  <span>Mastery Path</span>
                </button>
                <div className="flex items-center gap-1 pl-1">
                  <button
                    type="button"
                    onClick={() => scrollModeTrack(-320)}
                    aria-label="Scroll game modes left"
                    className="w-7 h-7 rounded-lg border border-white/15 bg-black/40 text-slate-200 hover:bg-white/15 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollModeTrack(320)}
                    aria-label="Scroll game modes right"
                    className="w-7 h-7 rounded-lg border border-white/15 bg-black/40 text-slate-200 hover:bg-white/15 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div
              ref={modeTrackRef}
              onWheel={(e) => {
                if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                  e.currentTarget.scrollLeft += e.deltaY;
                }
              }}
              className="sb-setup-mode-track flex flex-nowrap items-stretch gap-3 overflow-x-auto overflow-y-hidden sb-horiz-scroll pb-2 px-0.5 snap-x flex-1 min-h-0"
            >
              {SINGLE_PLAYER_SELECTABLE_MODES.filter(
                (m) => modeCategoryFilter === 'ALL' || m.category === modeCategoryFilter
              ).map((mode) => {
                const isSelected = activeModeDef.id === mode.id;
                const isTestingMode =
                  mode.id === 'mode-mystery' || mode.id === 'mode-auction';
                const art = MODE_ARTWORK[mode.id];
                const accessInfo = getModeAccessInfo(mode.id, spState);

                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => handleSelectMode(mode.id)}
                    className={`sb-setup-mode-card group relative w-[min(262px,78vw)] sm:w-[280px] shrink-0 snap-start rounded-xl border-2 overflow-hidden text-left transition-all h-full min-h-[150px] flex flex-col justify-between p-3.5 ${
                      !isTestingMode && !accessInfo.canLaunch
                        ? 'border-white/10 opacity-60 cursor-not-allowed'
                        : isSelected
                        ? 'border-[#E11D38] shadow-[0_8px_24px_rgba(200,16,46,0.4)] cursor-pointer'
                        : 'border-blue-400/25 hover:border-blue-400/65 cursor-pointer'
                    } bg-gradient-to-br ${art?.fallbackClass ?? CATEGORY_CARD_BG[mode.category]}`}
                  >
                    {art && (
                      <img
                        src={art.image}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35 group-hover:opacity-45 transition-opacity"
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#020B24]/95 via-[#041033]/70 to-[#041033]/40"
                    />

                    <div className="relative z-10 flex items-center justify-between gap-1.5 w-full">
                      <span className="font-mono text-[10px] font-bold text-amber-300">
                        {isTestingMode && isDevUiEnabled()
                          ? `TESTING · ${mode.difficultyRating}`
                          : isTestingMode
                          ? `SPECIAL · ${mode.difficultyRating}`
                          : `LV.${mode.level} · ${mode.difficultyRating}`}
                      </span>
                      <span
                        className={`font-mono text-[9.5px] font-extrabold uppercase tracking-wide ${
                          isTestingMode
                            ? 'text-cyan-300'
                            : accessInfo.masteryStatus === 'MASTERED'
                            ? 'text-sky-300'
                            : accessInfo.accessStatus === 'TESTING_ACCESS' && isDevUiEnabled()
                            ? 'text-cyan-300'
                            : accessInfo.accessStatus === 'LOCKED'
                            ? 'text-slate-400'
                            : 'text-blue-200/85'
                        }`}
                      >
                        {isTestingMode
                          ? isDevUiEnabled()
                            ? 'Unlocked · Testing'
                            : 'Unlocked'
                          : accessInfo.masteryStatus === 'MASTERED'
                          ? 'Mastered'
                          : accessInfo.accessStatus === 'TESTING_ACCESS'
                          ? isDevUiEnabled()
                            ? 'Testing'
                            : 'Unlocked'
                          : accessInfo.accessStatus === 'LOCKED'
                          ? 'Locked'
                          : 'Unlocked'}
                      </span>
                    </div>

                    <div className="relative z-10 space-y-1 my-1.5">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-display text-sm sm:text-base font-extrabold text-white truncate">
                          {mode.title}
                        </span>
                        {isSelected && (
                          <CheckCircle2 className="w-4 h-4 text-[#FF4D6D] shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-200/90 line-clamp-3 leading-snug">
                        {mode.shortSummary}
                      </p>
                    </div>

                    <div className="relative z-10 flex items-center justify-between text-[10px] font-mono text-blue-200/85 pt-1.5 border-t border-white/10">
                      <span>{mode.allowedPowerCards.length}/11 Powers</span>
                      <span className="text-amber-300 font-bold">+{mode.xpReward} XP</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Middle Section: Clean 7-League Picker (Champions League & World League strictly locked in Balanced Mode) */}
          <div className="shrink-0 rounded-2xl border border-blue-400/30 bg-[#051438]/75 backdrop-blur-md p-2.5 space-y-1.5 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono text-[11px] font-bold text-blue-300">
                SELECT LEAGUE · {selectedLeague.toUpperCase()}
                <span className="ml-2 text-amber-200/90">
                  {isBalancedMode
                    ? `· 5 Domestic Leagues Unlocked · 85-Pt KO · Clubside (1×/Club) · Progress ${Math.min(7, spState.modeMastery?.['mode-balance']?.wins ?? 0)}/7 Wins`
                    : isMysteryMode
                    ? '· 5+ Gold+ Unlocks Hot Player · 3+ Teammates + 5+ Gold+ = Final Whistle (+20P)'
                    : isAuctionMode
                    ? '· 1,500 Coins · 85+ PTS Win · 10s Turn Bidding · Legends via Power Card Trade'
                    : `· Bronze = 1P · Mode Cap +${activeModeDef.maxDirectBonus}P (${activeModeDef.maxActivations} Powers)`}
                </span>
              </div>
            </div>

            <div className="flex flex-nowrap items-center gap-2 overflow-x-auto sb-horiz-scroll pb-0.5 lg:grid lg:grid-cols-7 lg:overflow-visible">
              {GAME_MODE_LEAGUES.map((mode) => {
                const isLocked = isLeagueLockedForActiveMode(mode.name);
                const active = selectedLeague === mode.name && !isLocked;
                return (
                  <button
                    key={mode.name}
                    type="button"
                    disabled={isLocked}
                    title={
                      isLocked
                        ? `${mode.name} is locked in ${activeModeDef.title}`
                        : `Play ${mode.name}`
                    }
                    onClick={() => {
                      if (isLocked) return;
                      setSelectedLeague(mode.name);
                      playCardPlace(soundEnabled);
                    }}
                    className={`sb-setup-league-btn shrink-0 min-w-[108px] sm:min-w-[132px] lg:min-w-0 rounded-lg border px-2.5 py-2 text-center transition-all ${
                      isLocked
                        ? 'border-white/10 bg-slate-950/65 text-slate-400/80 opacity-65 cursor-not-allowed'
                        : active
                        ? 'border-[#E11D38] bg-[#C8102E]/85 text-white shadow-md cursor-pointer'
                        : 'border-blue-400/25 bg-[#081F56]/55 text-slate-100 hover:border-blue-400/60 cursor-pointer'
                    }`}
                  >
                    <div className="font-display text-xs font-bold truncate flex items-center justify-center gap-1">
                      {isLocked && <Lock className="w-3 h-3 text-amber-300/80 shrink-0" />}
                      <span className="truncate">{mode.name}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Section: Select Number of Players */}
          <div className="shrink-0 rounded-2xl border border-blue-400/30 bg-[#051438]/75 backdrop-blur-md p-2.5 space-y-2 shadow-lg">
            <div className="font-display text-sm sm:text-base font-bold text-white">
              Select No. of Players
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
              {[2, 3, 4, 5].map((n) => {
                const active = playerCount === n;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setPlayerCount(n);
                      playCardPlace(soundEnabled);
                    }}
                    className={`sb-setup-player-btn rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      active
                        ? 'border-[#E11D38] bg-[#C8102E]/75 shadow-[0_8px_22px_rgba(200,16,46,0.3)]'
                        : 'border-blue-400/25 bg-[#081F56]/55 hover:border-blue-400/60'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          active ? 'bg-white/20 text-white' : 'bg-blue-500/15 text-blue-300'
                        }`}
                      >
                        <Users className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display text-sm sm:text-base font-extrabold text-white tabular-nums truncate">
                          {n} Players
                        </div>
                        <div className="text-[10px] text-slate-200 truncate">
                          1 + {n - 1} Bot{n - 1 > 1 ? 's' : ''}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

        </div>
          <div className="sb-setup-actions shrink-0 flex flex-wrap items-center justify-end gap-2.5 px-3 sm:px-4 lg:px-5 py-2 border-t border-white/15">
            <button
              type="button"
              onClick={handleQuickStart}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-xl border border-amber-300/75 bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 text-slate-950 font-display text-sm font-black hover:brightness-105 transition-all cursor-pointer shadow-lg whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Quick Start</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playCardPlace(soundEnabled);
                enterFormationStep();
              }}
              className="inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-gradient-to-b from-[#E11D38] to-[#B10E27] border border-red-300/60 text-white font-display text-sm font-bold hover:brightness-110 transition-all cursor-pointer shadow-lg whitespace-nowrap"
            >
              <span>Draw Formation</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* FULL-PAGE FORMATION DECK WITH RICH DRAW & FLIP REVEAL ANIMATION -> KICK OFF */}
      {screen === 'STEP_FORMATION' && (
        <FormationRevealStage
          league={selectedLeague}
          modeLabel={activeModeDef.title}
          formation={playerFormation}
          revealed={pickedFormationIndex !== null}
          isDrawing={isDrawingFormation}
          deckCount={formationDeck.length}
          revealKey={formationRevealKey}
          ctaLabel="KICKOFF"
          onDraw={handleDrawFormationFromDeck}
          onKickoff={handleKickOffFromFormation}
        />
      )}

      {/* ACTIVE SINGLE-LEAGUE CARD GAME TABLE */}
      {screen === 'PLAYING' && (
        <div className="relative flex flex-col flex-1 min-h-0 overflow-hidden bg-[#030A22]/30">

          {/* Row 1: Top Header Bar */}
          <div className="relative z-10 shrink-0 px-3.5 pt-2 pb-1">
            <div className="h-10 rounded-xl bg-gradient-to-r from-[#071844]/95 via-[#09215E]/92 to-[#071844]/95 border border-[#2563EB]/60 px-4 flex items-center justify-between gap-3 flex-nowrap shadow-[0_8px_24px_rgba(2,10,36,0.55)] relative overflow-hidden">
              <div className="flex items-center gap-2.5 min-w-0 truncate relative z-10">
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#0A2563] border border-[#3B82F6]/50 text-white shrink-0 shadow-sm">
                  <Shield className="w-4 h-4 text-white" />
                </span>
                {isPracticeMode && (
                  <span
                    title="Practice Mode (0 XP)"
                    className="inline-flex items-center gap-1 text-[10.5px] font-mono font-bold text-sky-300 whitespace-nowrap shrink-0"
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>PRACTICE</span>
                  </span>
                )}
                <span className="font-display text-lg font-extrabold tracking-tight truncate">
                  <span className="text-white">{activeModeDef.title}</span>{' '}
                  <span className="text-[#FF3B5C]">– {selectedLeague}</span>
                </span>
              </div>

              {/* Right: Clean Single-Line Controls */}
              <div className="flex items-center gap-2 shrink-0 relative z-10">
                <CanvasInspectToggleButton tone="stadium" />
                <button
                  type="button"
                  onClick={() => setShowModeCollection(true)}
                  title="View 11 Game Modes & Mastery Progress"
                  className="inline-flex items-center justify-center gap-1.5 h-8 px-3.5 rounded-full border border-[#3B82F6]/70 bg-[#0A225A]/90 text-xs font-bold text-white hover:bg-[#12337E] transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
                >
                  <Trophy className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
                  <span className="hidden md:inline">Modes</span>
                </button>
                {testingCfg.testingMode && isDevUiEnabled() && (
                  <button
                    type="button"
                    onClick={() => setShowDevTestingPanel(true)}
                    title="Developer Testing & Telemetry Console"
                    className="inline-flex items-center justify-center gap-1.5 h-8 px-3.5 rounded-full border border-cyan-400/60 bg-[#0A225A]/90 text-xs font-bold text-cyan-200 hover:bg-[#12337E] transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
                  >
                    <FlaskConical className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden md:inline">Dev</span>
                  </button>
                )}
                {(specialCard || isMysteryMode) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (specialCard && isHotRevealed) {
                        setShowMatchIntro(true);
                      } else {
                        setShowMysteryRulesModal(true);
                      }
                    }}
                    title="View Hot Player, Active Rules & Power Chart"
                    className="inline-flex items-center justify-center gap-1.5 h-8 px-3.5 rounded-full border border-[#3B82F6]/70 bg-[#0A225A]/90 text-xs font-bold text-white hover:bg-[#12337E] transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
                  >
                    <Flame className="w-3.5 h-3.5 text-[#FB923C] shrink-0" />
                    <span>Hot Player &amp; Rules</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setScreen('MATCH_MENU')}
                  aria-label="Open Match Options Menu"
                  title="Match Options (Settings, Rulebook, Profile, Rematch, Fullscreen, Home)"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-[#3B82F6]/70 bg-[#0A225A]/90 text-white hover:bg-[#12337E] transition-colors cursor-pointer shrink-0 shadow-sm"
                >
                  <Menu className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Row 2: Equal-Width Participant Bars */}
          {(() => {
            const participantItems: ArenaParticipantItem[] = [
              {
                id: 0,
                name: playerDisplayName,
                subtitle: isEnded ? `(${playerFormation.code})` : undefined,
                scoreLabel: isEnded
                  ? `${youScore.totalMatchPoints}P`
                  : isMysteryMode
                  ? `${youScore.totalMatchPoints}P · ${youScore.metrics.goldOrHigherCount}/5 G+${
                      isHotRevealed ? ` · ${youScore.metrics.specialTeammatesCount}/3 TM` : ' · ?'
                    }`
                  : '',
                statusLabel:
                  phase === 'DRAW'
                    ? 'DRAW'
                    : phase === 'SWAP_OR_THROW'
                    ? 'SWAP'
                    : phase === 'BOT_TURNS'
                    ? 'WAIT'
                    : inspectedSeatIndex === 0
                    ? 'VIEWING'
                    : 'VIEW XI',
                isYou: true,
                isActiveTurn: !isEnded && (phase === 'DRAW' || phase === 'SWAP_OR_THROW'),
                isInspected: isEnded && inspectedSeatIndex === 0,
                clickable: isEnded,
                onClick: () => isEnded && setInspectedSeatIndex(0),
              },
              ...bots.map((bot, idx) => {
                const botUnlocked = botHotPlayerUnlocked[bot.seatIndex] ?? !isMysteryMode;
                const bScore = scoreSinglePlayerSquad({
                  pitchSlots: bot.pitchSlots,
                  formation: bot.formation,
                  mode: activeModeDef,
                  league: selectedLeague,
                  specialCard,
                  powerState: bot.powerState,
                  isCaller: callerSeat === bot.seatIndex,
                  finishType: resolvedVictoryType,
                  hotPlayerUnlocked: botUnlocked,
                });
                const isBotActive = phase === 'BOT_TURNS' && activeBotIndex === idx;
                const isInspected = isEnded && inspectedSeatIndex === bot.seatIndex;
                return {
                  id: bot.seatIndex,
                  name: bot.name,
                  subtitle: isEnded ? `· ${bot.formation.code}` : undefined,
                  scoreLabel: isEnded
                    ? `${bScore.totalMatchPoints}P`
                    : isMysteryMode
                    ? `${bScore.metrics.goldOrHigherCount}/5 G+${
                        botUnlocked ? ` · ${bScore.metrics.specialTeammatesCount}/3 TM` : ' · ?'
                      }`
                    : '',
                  statusLabel: isEnded
                    ? isInspected
                      ? 'VIEWING'
                      : 'VIEW'
                    : isBotActive
                    ? 'PLAYING'
                    : isMysteryMode
                    ? botUnlocked
                      ? 'UNLOCKED'
                      : 'HIDDEN'
                    : '',
                  isBot: true,
                  isActiveTurn: isBotActive,
                  isInspected,
                  clickable: isEnded,
                  onClick: () => isEnded && setInspectedSeatIndex(bot.seatIndex),
                };
              }),
            ];

            return (
              <AdaptiveParticipantBar
                mode="desktop"
                variant="bars"
                tone="stadium"
                participants={participantItems}
                stripBgClass={theme.stripBgClass}
                onOpenParticipantsDrawer={() => setIntelDrawerTab('PLAYERS')}
              />
            );
          })()}

          {/* Main Pitch + Adaptive Command Dock */}
          {(() => {
            const inspectedBot =
              isEnded && inspectedSeatIndex > 0
                ? bots.find((b) => b.seatIndex === inspectedSeatIndex) ?? null
                : null;
            const displayedFormation = inspectedBot ? inspectedBot.formation : playerFormation;
            const displayedSlots = inspectedBot ? inspectedBot.pitchSlots : pitchSlots;
            const displayedCards = getPitchCards(displayedSlots);
            const displayedOwnerName = inspectedBot ? inspectedBot.name : playerDisplayName;
            const displayedScore = inspectedBot
              ? scoreSinglePlayerSquad({
                  pitchSlots: inspectedBot.pitchSlots,
                  formation: inspectedBot.formation,
                  mode: activeModeDef,
                  league: selectedLeague,
                  specialCard,
                  powerState: inspectedBot.powerState,
                  isCaller: callerSeat === inspectedBot.seatIndex,
                  finishType: resolvedVictoryType,
                  hotPlayerUnlocked:
                    botHotPlayerUnlocked[inspectedBot.seatIndex] ?? !isMysteryMode,
                })
              : youScore;
            const displayedPowerState = inspectedBot ? inspectedBot.powerState : playerPowerState;

            const displayedPowerTeammates = effectiveSpecialCard
              ? (
                  Object.entries(displayedSlots).filter(
                    ([, card]) =>
                      card &&
                      (isSpecialPlayerTeammate(card, effectiveSpecialCard) ||
                        card.athleteId === effectiveSpecialCard.athleteId)
                  ) as [string, PlayerCard][]
                ).sort((a, b) => {
                  const aSp = a[1].athleteId === effectiveSpecialCard.athleteId ? 1 : 0;
                  const bSp = b[1].athleteId === effectiveSpecialCard.athleteId ? 1 : 0;
                  if (bSp !== aSp) return bSp - aSp;
                  return (
                    getSinglePlayerCardBasePoints(b[1], effectiveSpecialCard.athleteId) -
                    getSinglePlayerCardBasePoints(a[1], effectiveSpecialCard.athleteId)
                  );
                })
              : [];

            const canPickDiscard = phase === 'DRAW' && Boolean(topDiscard) && !isEnded;
            const rawMatchTotal =
              displayedScore.baseSquadPoints +
              displayedScore.teammateBonusPoints +
              displayedScore.directBonusPoints;
            const koTargetPoints = displayedScore.koThreshold;

            const objectivesPassedCount = displayedScore.objectiveEval.objectives.filter(
              (o) => o.passed
            ).length;
            const objectivesTotalCount = displayedScore.objectiveEval.objectives.length;

            // Reusable Intel Panel Content (Left Sidebar / Drawer): Points, Objectives, Hot Player, Teammates
            const renderSquadIntelCards = (isDrawer = false) => (
              <>
                {/* 1. POINTS Card */}
                <div
                  className={`${
                    isDrawer ? '' : 'w-full '
                  }h-[clamp(92px,13.5dvh,118px)] shrink-0 rounded-xl border border-[#2563EB]/75 bg-gradient-to-br from-[#0B2A70] via-[#071D52] to-[#051238] shadow-[0_8px_22px_rgba(2,10,36,0.65)] px-3.5 py-2 flex items-center justify-between gap-2.5 relative overflow-hidden`}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-4 -left-4 w-28 h-20 bg-[#E11D38]/30 blur-xl"
                  />
                  <div className="relative z-10 min-w-0 flex flex-col justify-center gap-1 text-center flex-1">
                    {!isEnded && inspectedBot && (
                      <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-sky-200 truncate">
                        {displayedOwnerName}&apos;s XI · {displayedFormation.code}
                      </div>
                    )}

                    <div className="font-display text-[38px] font-extrabold text-white tabular-nums leading-none tracking-tight flex items-baseline justify-center gap-1.5 whitespace-nowrap">
                      <span>{displayedScore.totalMatchPoints}</span>
                      <span className="text-[14px] font-extrabold uppercase tracking-wider text-sky-200">
                        POINTS
                      </span>
                    </div>

                    {!isEnded && (
                      <div className="font-mono text-[11.5px] text-sky-100/85 tabular-nums truncate">
                        {isBalancedMode || isMysteryMode ? (
                          <>
                            XI {displayedScore.baseSquadPoints}P
                            {displayedScore.teammateBonusPoints > 0 && (
                              <span className="text-sky-300 font-bold">
                                {' '}· +{displayedScore.teammateBonusPoints}P TM
                              </span>
                            )}
                            {displayedScore.directBonusPoints > 0 && (
                              <span className="text-amber-300 font-bold">
                                {' '}· +{displayedScore.directBonusPoints}P PWR
                              </span>
                            )}
                            {' '}· {rawMatchTotal}/{koTargetPoints} KO
                          </>
                        ) : (
                          <>
                            Base {displayedScore.baseSquadPoints} · Bonus {displayedScore.directBonusPoints}/
                            {effectiveModeLimits.maxDirectBonus} · {rawMatchTotal}/{koTargetPoints} KO
                          </>
                        )}
                      </div>
                    )}

                    {!isEnded && inspectedBot && (
                      <button
                        type="button"
                        onClick={() => {
                          setInspectedSeatIndex(0);
                          setIntelDrawerTab(null);
                        }}
                        className="font-mono text-[10px] text-amber-300 hover:text-amber-200 underline underline-offset-4 cursor-pointer"
                      >
                        Back to My XI
                      </button>
                    )}
                  </div>

                  <div className="relative z-10 shrink-0 w-12 h-12 rounded-full bg-white/10 border border-white/20 flex items-center justify-center">
                    <Shield className="w-6 h-6 text-white" />
                  </div>
                </div>

                {/* 2. MODE OBJECTIVES Card */}
                <div
                  className={`${
                    isDrawer ? '' : 'w-full '
                  }shrink-0 rounded-xl border border-[#2563EB]/75 bg-gradient-to-b from-[#09225C] via-[#071948] to-[#051238] shadow-[0_8px_22px_rgba(2,10,36,0.6)] overflow-hidden`}
                >
                  <div className="bg-gradient-to-r from-[#C8102E] via-[#E11D38] to-[#B91C1C] px-3.5 py-1.5 flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-extrabold tracking-wider uppercase text-white">
                      MODE OBJECTIVES
                    </span>
                    <div className="flex items-center gap-1.5">
                      {isBalancedMode && displayedScore.objectiveEval.legendJokersUsed > 0 && (
                        <span className="font-mono text-[10px] font-bold text-amber-200 bg-black/25 border border-amber-300/40 px-1.5 py-0.5 rounded">
                          ★{displayedScore.objectiveEval.legendJokersUsed} Joker
                        </span>
                      )}
                      <span className="font-mono text-xs font-extrabold text-white tabular-nums">
                        {objectivesPassedCount}/{objectivesTotalCount}
                      </span>
                    </div>
                  </div>

                  <div className="px-3.5 py-2 space-y-1.5">
                    {displayedScore.objectiveEval.objectives.map((obj) => {
                      const cleanProgress = obj.progressText.replace(/\s*pts$/i, '');
                      const isLockedObj = obj.statusLabel === 'LOCKED';
                      return (
                        <div
                          key={obj.rule.id}
                          className="flex items-center justify-between gap-2 text-[12px] border-b border-white/10 pb-1 last:border-b-0 last:pb-0"
                        >
                          <span
                            className={`font-medium truncate ${
                              isLockedObj ? 'text-sky-200/75' : 'text-white'
                            }`}
                            title={obj.rule.label}
                          >
                            {obj.rule.label}
                          </span>
                          <span
                            className={`font-mono text-[11px] font-bold shrink-0 tabular-nums inline-flex items-center gap-1 ${
                              isLockedObj
                                ? 'text-sky-200/75'
                                : obj.statusLabel === 'COMPLETE'
                                ? 'text-sky-300'
                                : obj.statusLabel === 'WAIVED'
                                ? 'text-sky-300'
                                : obj.statusLabel === 'EXCEEDED_INVALID'
                                ? 'text-rose-300'
                                : 'text-white'
                            }`}
                          >
                            {isLockedObj ? (
                              <>
                                <Lock className="w-3 h-3 shrink-0" />
                                <span>LOCKED</span>
                              </>
                            ) : obj.statusLabel === 'COMPLETE' ? (
                              obj.jokersAssigned ? (
                                `✓ (+${obj.jokersAssigned}★)`
                              ) : (
                                'COMPLETE'
                              )
                            ) : obj.statusLabel === 'WAIVED' ? (
                              'WAIVED'
                            ) : obj.statusLabel === 'EXCEEDED_INVALID' ? (
                              `${obj.current}/${obj.target} OVER`
                            ) : (
                              cleanProgress
                            )}
                          </span>
                        </div>
                      );
                    })}

                    {(isBalancedMode || isMysteryMode) && (
                      <div className="pt-0.5 flex items-center justify-between text-[11.5px]">
                        <span className="text-sky-100/85 font-medium">
                          Bonus: 4+ TM (+10P) · 5+ (+20P)
                        </span>
                        {isMysteryMode && !isHotRevealed ? (
                          <span className="font-mono text-[11px] font-bold text-sky-200/75 inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            <span>LOCKED</span>
                          </span>
                        ) : (
                          <span
                            className={`font-mono text-[11px] font-bold tabular-nums ${
                              displayedScore.teammateBonusPoints > 0
                                ? 'text-sky-300'
                                : 'text-sky-100'
                            }`}
                          >
                            {displayedScore.teammateBonusPoints >= 20
                              ? 'ACTIVE (+20P)'
                              : displayedScore.teammateBonusPoints > 0
                              ? 'ACTIVE (+10P)'
                              : `${displayedScore.metrics.specialTeammatesCount}/4 (+10P)`}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. HOT PLAYER Card (+25% Enlarged Showcase, Hidden `?` until 5+ Gold+ unlocked in Mystery Mode) */}
                <div
                  className={`${
                    isDrawer ? 'shrink-0 ' : 'w-full flex-1 min-h-0 '
                  }rounded-xl border border-[#2563EB]/75 bg-gradient-to-b from-[#09225C] via-[#071948] to-[#051238] shadow-[0_8px_22px_rgba(2,10,36,0.6)] overflow-hidden flex flex-col`}
                >
                  <div className="w-full shrink-0 bg-gradient-to-r from-[#C8102E] via-[#E11D38] to-[#B91C1C] px-3.5 py-1.5 flex items-center justify-between">
                    <span className="font-display text-xs font-extrabold uppercase tracking-wider text-white">
                      HOT PLAYER
                    </span>
                    {isMysteryMode && (
                      <span
                        className={`font-mono text-[10.5px] font-extrabold inline-flex items-center gap-1 ${
                          isHotRevealed ? 'text-sky-200' : 'text-white/95'
                        }`}
                      >
                        {isHotRevealed ? (
                          <>
                            <Unlock className="w-3 h-3" />
                            <span>REVEALED</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3 h-3" />
                            <span>{displayedScore.metrics.goldOrHigherCount}/5 GOLD+</span>
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-h-0 px-3 py-2 flex items-center justify-center overflow-hidden">
                    {specialCard && isHotRevealed ? (
                      <div className="w-[min(232px,78%)] max-h-full hover:scale-[1.03] transition-transform duration-150">
                        <SpecialHeroCard
                          card={specialCard}
                          onClick={() => {
                            setIntelDrawerTab(null);
                            setShowMatchIntro(true);
                          }}
                        />
                      </div>
                    ) : isMysteryMode ? (
                      <div
                        className="w-[min(232px,78%)] max-h-full"
                        title="Collect 5+ Gold, Elite, or Legend footballers in your Playing XI to reveal your Hot Player"
                      >
                        <DeckCardBack
                          variant="HIDDEN"
                          subtitle="HOT PLAYER"
                          footerText={`${displayedScore.metrics.goldOrHigherCount}/5 GOLD+`}
                          stackDepth={false}
                          glow={displayedScore.metrics.goldOrHigherCount === 4}
                          onClick={() => {
                            setIntelDrawerTab(null);
                            setShowMysteryRulesModal(true);
                          }}
                        />
                      </div>
                    ) : (
                      <div className="w-[min(232px,78%)] aspect-[5/7] rounded-lg border border-dashed border-sky-400/35 bg-[#061436]/70 flex items-center justify-center text-xs text-sky-100/65 font-semibold">
                        None
                      </div>
                    )}
                  </div>
                </div>

                {/* 4. HOT TEAMMATES Card (Lowered / Compact) */}
                <div
                  className={`${
                    isDrawer ? 'flex-1 min-h-0 ' : 'w-full h-[clamp(124px,19dvh,168px)] shrink-0 '
                  }rounded-xl border border-[#2563EB]/75 bg-gradient-to-b from-[#09225C] via-[#071948] to-[#051238] shadow-[0_8px_22px_rgba(2,10,36,0.6)] overflow-hidden flex flex-col`}
                >
                  <div className="bg-gradient-to-r from-[#C8102E] via-[#E11D38] to-[#B91C1C] px-3.5 py-1.5 flex items-center justify-between gap-2 shrink-0">
                    <span className="font-display text-xs font-extrabold tracking-wider uppercase text-white">
                      {isMysteryMode ? 'HOT TEAMMATES' : 'TEAMMATES'}
                    </span>
                    {isMysteryMode && !isHotRevealed ? (
                      <span className="font-mono text-[10.5px] font-extrabold text-white/95 inline-flex items-center gap-1">
                        <Lock className="w-3 h-3" />
                        <span>LOCKED</span>
                      </span>
                    ) : (
                      <span
                        className={`font-mono text-xs font-extrabold tabular-nums ${
                          (isBalancedMode || isMysteryMode) &&
                          displayedScore.metrics.specialTeammatesCount >= 3
                            ? 'text-sky-200'
                            : 'text-white'
                        }`}
                      >
                        {isBalancedMode || isMysteryMode
                          ? `${displayedScore.metrics.specialTeammatesCount}/3${
                              displayedScore.teammateBonusPoints > 0
                                ? ` · +${displayedScore.teammateBonusPoints}P`
                                : ''
                            }`
                          : `${displayedScore.metrics.specialTeammatesCount}/5`}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-h-0 px-3.5 py-2 flex flex-col gap-1.5 overflow-hidden">
                    {isMysteryMode && !isHotRevealed ? (
                      <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center px-1 gap-1">
                        <LockedTeammatesGraphic />
                        <p className="text-[11px] text-sky-100/85 leading-snug">
                          Reveal your <strong className="text-white">Hot Player</strong> by fielding 5+ Gold, Elite, or Legend cards ({displayedScore.metrics.goldOrHigherCount}/5) to unlock teammate tracking.
                        </p>
                      </div>
                    ) : (
                      <>
                        {effectiveSpecialCard ? (
                          <div className="space-y-0.5 shrink-0">
                            <div className="font-mono text-[11px] text-sky-200 font-bold truncate">
                              {effectiveSpecialCard.name} · {effectiveSpecialCard.club}
                            </div>
                            {activeModeDef.ruleBreakSupported && displayedScore.ruleBreakEligible && (
                              <div className="font-mono text-[10.5px] font-extrabold text-sky-300 uppercase">
                                Rule Break Ready
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="font-mono text-[11px] text-sky-200/75 shrink-0">
                            No Hot Player active
                          </div>
                        )}

                        {displayedPowerTeammates.length > 0 ? (
                          <div
                            className={`border-t border-white/10 pt-1.5 space-y-1 ${
                              isDrawer ? 'max-h-[160px]' : 'flex-1 min-h-0'
                            } overflow-y-auto pr-0.5`}
                          >
                            {displayedPowerTeammates.map(([key, card]) => {
                              const cardPts = getSinglePlayerCardBasePoints(card);
                              const posLabel = card.position === 'ATK' ? 'ATT' : card.position;
                              return (
                                <div
                                  key={key}
                                  className="flex items-center justify-between gap-2 rounded-lg bg-[#0B2A70]/75 border border-[#3B82F6]/35 px-2.5 py-1 text-[11.5px] leading-snug text-white"
                                  title={`${card.name} (${posLabel}) · ${card.club}`}
                                >
                                  <span className="truncate font-medium">
                                    {card.name} · {posLabel}
                                  </span>
                                  <span className="font-mono text-[10.5px] font-bold text-amber-300 tabular-nums shrink-0">
                                    {cardPts}P
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="flex-1 min-h-0 border-t border-white/10 pt-2 flex items-center justify-center text-center px-2">
                            <p className="text-[11px] text-sky-100/80 leading-relaxed">
                              {effectiveSpecialCard
                                ? `Collect 3 ${effectiveSpecialCard.club} teammates for Final Whistle (4+ for +10P, 5+ for +20P).`
                                : 'Teammate links will appear here when a Hot Player is active.'}
                            </p>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </>
            );

            // Left Intel Column
            const intelSidebarNode = (
              <aside className="relative z-10 w-full flex flex-col justify-between gap-2 h-full min-h-0 overflow-hidden">
                {renderSquadIntelCards(false)}
              </aside>
            );

            // Center Pitch Formation Zone (Floodlit Night Stadium Pitch Centered & Aligned With Squad XI)
            const pitchStageNode = (
              <div
                ref={pitchStageRef}
                className="sb-pitch-stage relative z-10 h-full min-h-0 flex flex-col rounded-xl border-2 border-[#2563EB]/75 bg-[#04140E] shadow-[0_12px_36px_rgba(2,10,36,0.75)] overflow-hidden"
              >
                {/* Floodlit Night Stadium Pitch Centered Directly on Squad XI */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
                >
                  <img
                    src="/src/assets/images/dark_night_stadium_pitch_1797199464105.jpg"
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-[50%_72%] brightness-[1.08] contrast-[1.12] saturate-[1.28]"
                  />
                  {/* Emerald Mowed Turf Sheen Aligned With Pitch */}
                  <div
                    className="absolute inset-0 opacity-[0.14]"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, rgba(16,185,129,0.24) 0px, rgba(16,185,129,0.24) 56px, transparent 56px, transparent 112px)',
                    }}
                  />
                  {/* Centered Floodlight Bloom & Soft Perimeter Vignette */}
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_72%_46%_at_50%_0%,rgba(254,240,138,0.18),transparent_64%),radial-gradient(ellipse_at_center,transparent_44%,rgba(2,10,12,0.44)_100%)]" />
                </div>

                {/* Top-Right Playing XI Formation Pill */}
                <div className="pointer-events-none absolute top-2.5 right-3 z-20 rounded-full bg-[#071A4A]/92 border border-[#E11D38]/85 px-3.5 py-1 shadow-md font-display text-xs font-extrabold tracking-wide uppercase text-white">
                  PLAYING XI · {displayedFormation.code}
                </div>

                {turnToast && (
                  <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-30 max-w-[92%]">
                    <div
                      className={`animate-toast-slide rounded-xl border px-3 py-1 shadow-xl backdrop-blur-md text-center ${
                        turnToast.tone === 'gold'
                          ? 'border-amber-300/60 bg-amber-950/90 text-amber-100'
                          : turnToast.tone === 'sky'
                          ? 'border-sky-300/60 bg-sky-950/90 text-sky-100'
                          : 'border-blue-400/65 bg-[#051438]/95 text-blue-100'
                      }`}
                    >
                      <div className="font-display text-xs font-bold">
                        {turnToast.title}
                      </div>
                      <div className="text-[10px] opacity-85">{turnToast.subtitle}</div>
                    </div>
                  </div>
                )}

                {/* Dynamic Formation-Aware 11-Card Grid With Staggered Midfield Lines */}
                <div
                  className="relative z-10 flex-1 min-h-0 w-full flex flex-col justify-between items-center"
                  style={{
                    paddingLeft: 10,
                    paddingRight: 10,
                    paddingTop: 22,
                    paddingBottom: 12,
                  }}
                >
                  <div
                    className="flex-1 min-h-0 flex flex-col justify-evenly items-center w-full"
                    style={{ rowGap: `${Math.max(3, Math.round(pitchCardMetrics.rowGap * 0.45))}px` }}
                  >
                    {getFormationVisualRows(displayedFormation).map((row) => {
                      const pos = row.pos;
                      const count = row.indices.length;
                      const rowTrackMaxWidth =
                        count <= 1
                          ? `${pitchCardMetrics.cardWidth}px`
                          : count === 2
                          ? '58%'
                          : count === 3
                          ? '80%'
                          : count === 4
                          ? '94%'
                          : '100%';

                      return (
                        <div
                          key={row.key}
                          className="w-full flex flex-col items-center"
                        >
                          <div
                            className="w-full flex items-center justify-evenly mx-auto"
                            style={{
                              maxWidth: rowTrackMaxWidth,
                              columnGap: `${pitchCardMetrics.colGap}px`,
                            }}
                          >
                            {row.indices.map((idx) => {
                              const slotKey = `${pos}-${idx}`;
                              const card = displayedSlots[slotKey];
                              if (!card) return null;

                              const canAcceptSwap =
                                !inspectedBot &&
                                phase === 'SWAP_OR_THROW' &&
                                drawnCard !== null &&
                                drawnCard.position === pos;
                              const swapPreview = canAcceptSwap
                                ? sandboxSwapPreviews?.[slotKey] ?? null
                                : null;
                              const isHoveredSwap = hoveredSandboxSlotKey === slotKey;

                              const isExactSpecial =
                                Boolean(effectiveSpecialCard) &&
                                card.athleteId === effectiveSpecialCard!.athleteId;
                              const isTeammate = isSpecialPlayerTeammate(card, effectiveSpecialCard);
                              const basePts = getSinglePlayerCardBasePoints(
                                card,
                                isExactSpecial ? effectiveSpecialCard?.athleteId : undefined
                              );

                              return (
                                <div
                                  key={`${inspectedSeatIndex}-${slotKey}`}
                                  onMouseEnter={() => canAcceptSwap && setHoveredSandboxSlotKey(slotKey)}
                                  onMouseLeave={() =>
                                    setHoveredSandboxSlotKey((prev) => (prev === slotKey ? null : prev))
                                  }
                                  className="relative hover:z-30 transition-transform duration-150 hover:scale-[1.08]"
                                  style={{
                                    width: `${pitchCardMetrics.cardWidth}px`,
                                    flexShrink: 0,
                                  }}
                                >
                                  <PlayerTradingCard
                                    card={card}
                                    pointsOverride={basePts}
                                    pitchSize
                                    isSpecialMatch={isExactSpecial}
                                    isTeammate={isTeammate}
                                    highlightSwap={canAcceptSwap}
                                    actionHint="Swap"
                                    leagueBadge={
                                      hasDiverseMode
                                        ? card.tier === 'LEGEND'
                                          ? '10P'
                                          : normalizeDomesticLeague(card.domesticLeague)
                                        : undefined
                                    }
                                    onClick={
                                      canAcceptSwap
                                        ? () => handlePitchSlotClick(slotKey, pos)
                                        : undefined
                                    }
                                    inspectActionLabel={canAcceptSwap ? 'Swap Into Slot' : undefined}
                                    onInspectAction={
                                      canAcceptSwap
                                        ? () => handlePitchSlotClick(slotKey, pos)
                                        : undefined
                                    }
                                  />
                                  {canAcceptSwap && isHoveredSwap && swapPreview && (
                                    <div
                                      className={`pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-40 px-2 py-0.5 rounded-full font-mono text-[9.5px] font-black uppercase tracking-wide shadow border whitespace-nowrap ${
                                        swapPreview.delta > 0
                                          ? 'bg-emerald-950/95 text-emerald-300 border-emerald-300'
                                          : swapPreview.delta < 0
                                          ? 'bg-rose-950/95 text-rose-200 border-rose-300'
                                          : 'bg-slate-950/95 text-amber-200 border-amber-300'
                                      }`}
                                    >
                                      {swapPreview.beforePts}P→{swapPreview.afterPts}P (
                                      {swapPreview.delta > 0 ? '+' : ''}
                                      {swapPreview.delta}P)
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );

            const finalWhistleUnlocked = canCallGameUp || canCallKnockout;
            const finalWhistleMissingText = !isEnded && phase !== 'DRAW'
              ? 'WAIT FOR TURN'
              : youScore.squadVictoryEligible
              ? 'SQUAD READY'
              : youScore.ruleBreakEligible
              ? 'RULE BREAK READY'
              : 'NEED OBJECTIVES';

            const handleFinalWhistleBarClick = () => {
              if (canCallKnockout) {
                handleCallKnockout();
              } else if (canCallGameUp) {
                handleCallGameUp();
              }
            };

            const emptyPowerSlotCount = Math.max(0, 5 - displayedAllowedPowerIds.length);

            return (
              <>
                <div className="relative z-10 flex-1 min-h-0 px-3 pb-2 grid grid-cols-[clamp(240px,21vw,300px)_minmax(0,1fr)_clamp(320px,27vw,396px)] gap-2.5 overflow-hidden">
                  {/* Left Intel Column (Full Height) */}
                  {intelSidebarNode}

                  {/* Center Column: [Night Stadium Pitch] above aligned [POWER CARDS Strip] */}
                  <div className="min-w-0 h-full min-h-0 flex flex-col gap-2 overflow-hidden">
                    <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
                      {pitchStageNode}
                    </div>

                    {/* Bottom-Center: POWER CARDS Strip Aligned 1-to-1 With Stadium Arena Pitch */}
                    <div className="h-[clamp(104px,15.5dvh,124px)] shrink-0 rounded-xl border border-[#2563EB]/65 bg-gradient-to-r from-[#071844] via-[#092058] to-[#1D0B30] shadow-[0_8px_24px_rgba(2,10,36,0.65)] px-3.5 py-1.5 flex items-center gap-3 overflow-hidden">
                      <div className="shrink-0 flex flex-col justify-center items-start min-w-[132px] gap-1">
                        <span className="rounded-lg bg-gradient-to-r from-[#DC2626] to-[#E11D38] text-white px-3 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider shadow-sm inline-flex items-center gap-1.5">
                          <Zap className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          <span>POWER CARD</span>
                        </span>
                        <span className="font-mono text-[10.5px] font-bold text-white/95 tabular-nums pl-0.5">
                          {isBalancedMode
                            ? `1× PER CLUB · ${(playerPowerState.usedTradeKeysByCard.LEGEND_TRADE ?? []).length} USED`
                            : isMysteryMode
                            ? `${playerPowerState.activationHistory.length} USED · +${youScore.directBonusPoints}/${effectiveModeLimits.maxDirectBonus}P`
                            : `${playerPowerState.activationsUsed}/${effectiveModeLimits.maxActivations} USED · +${youScore.directBonusPoints}/${effectiveModeLimits.maxDirectBonus}P`}
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowPowerCardsModal(true)}
                          className="font-mono text-[10.5px] font-semibold text-sky-200 hover:text-white transition-colors cursor-pointer text-left w-fit pl-0.5"
                        >
                          {isMysteryMode ? `${displayedAllowedPowerIds.length} Mystery Powers` : 'All 11 Powers'}
                        </button>
                      </div>

                      <div className="flex-1 min-w-0 flex flex-nowrap items-center justify-start gap-2.5 overflow-x-auto sb-horiz-scroll py-0.5">
                        {displayedAllowedPowerIds.map((pid) => {
                          const ev = youScore.powerEvals[pid];
                          return (
                            <div
                              key={pid}
                              onMouseEnter={prefetchSpecPowerActivationModal}
                              onFocusCapture={prefetchSpecPowerActivationModal}
                              className="w-[74px] shrink-0 transition-transform duration-150 hover:scale-[1.06] hover:z-20"
                            >
                              <SpecPowerTradingCard
                                powerId={pid}
                                runtimeStatus={ev?.status ?? 'UNAVAILABLE'}
                                progressText={ev?.progressText}
                                compact
                                onClick={() => handleOpenSpecPower(pid)}
                              />
                            </div>
                          );
                        })}

                        {Array.from({ length: emptyPowerSlotCount }, (_, idx) => (
                          <button
                            key={`empty-slot-${idx}`}
                            type="button"
                            onClick={() => setShowPowerCardsModal(true)}
                            title="View all 11 Power Cards & Mode Unlocks"
                            className="w-[74px] aspect-[2/3] shrink-0 rounded-xl border border-dashed border-[#3B82F6]/35 bg-white/[0.04] hover:border-amber-300/60 text-sky-200/60 hover:text-amber-200 flex items-center justify-center font-mono text-base transition-colors cursor-pointer"
                          >
                            +
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Right Column: [PLAYER'S DECK + OPEN DISCARD] above [FINAL WHISTLE] */}
                  <div className="sb-dock-stage w-full h-full min-h-0 flex flex-col gap-2 overflow-hidden">
                    {/* 1. PLAYER'S DECK Section (Enlarged 2x2 Grid: 2 in row 1, 2 in row 2) */}
                    <div className="shrink-0 rounded-xl border border-[#2563EB]/75 bg-[#071A4A]/95 shadow-[0_8px_24px_rgba(2,10,36,0.65)] overflow-hidden">
                      <div className="bg-gradient-to-r from-[#C8102E] via-[#E11D38] to-[#B91C1C] px-3.5 py-1.5 flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-extrabold uppercase tracking-wider text-white">
                          PLAYER&apos;S DECK
                        </span>
                        {phase !== 'DRAW' && (
                          <span className="font-mono text-[10.5px] font-bold text-amber-200 truncate">
                            {isEnded
                              ? 'MATCH ENDED'
                              : phase === 'SWAP_OR_THROW'
                              ? `TAP ${drawnCard?.position === 'ATK' ? 'ATT' : drawnCard?.position ?? ''} OR THROW`
                              : 'BOT TURN...'}
                          </span>
                        )}
                      </div>

                      <div className="p-2.5">
                        <div className="grid grid-cols-2 gap-x-5 gap-y-2.5 place-items-center">
                          {POSITIONS.map((pos) => (
                            <div key={pos} className="sb-deck-card w-[116px]">
                              <PositionDeckStack
                                position={pos}
                                remaining={decks[pos].length}
                                disabled={phase !== 'DRAW' || isEnded}
                                compact
                                onDraw={() => handleDrawFromDeck(pos)}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* 2. OPEN DISCARD / DRAWN Showcase */}
                    <div className="flex-1 min-h-0 rounded-xl border border-[#2563EB]/75 bg-gradient-to-br from-[#081D52] via-[#092260] to-[#0D143A] shadow-[0_8px_24px_rgba(2,10,36,0.65)] p-4 flex flex-col items-center justify-between gap-2.5 relative overflow-hidden">
                      {/* Diagonal Crimson Stadium Spotlight Ribbon */}
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 400 500"
                        preserveAspectRatio="none"
                        className="pointer-events-none absolute inset-0 w-full h-full"
                      >
                        <polygon points="310,0 400,0 400,260 220,380" fill="#E11D38" opacity="0.22" />
                        <polygon points="340,60 400,15 400,180 265,280" fill="#FF3B5C" opacity="0.16" />
                      </svg>

                      {phase === 'SWAP_OR_THROW' && drawnCard ? (
                        <>
                          <div className="relative z-10 w-full h-[46px] flex items-center justify-center text-center shrink-0 text-[28px] leading-none">
                            <span className="font-display font-extrabold text-sky-300 uppercase tracking-wider">
                              DRAWN · {drawnCard.position === 'ATK' ? 'ATT' : drawnCard.position}
                            </span>
                          </div>

                          <div className="relative z-10 sb-featured-card-slot">
                            <div className="sb-featured-card-fit max-w-[285px]">
                              <PlayerTradingCard
                                card={drawnCard}
                                pointsOverride={getSinglePlayerCardBasePoints(
                                  drawnCard,
                                  Boolean(effectiveSpecialCard) &&
                                    drawnCard.athleteId === effectiveSpecialCard!.athleteId
                                    ? effectiveSpecialCard?.athleteId
                                    : undefined
                                )}
                                leagueBadge={
                                  hasDiverseMode
                                    ? drawnCard.tier === 'LEGEND'
                                      ? '10P'
                                      : normalizeDomesticLeague(drawnCard.domesticLeague)
                                    : undefined
                                }
                                isSpecialMatch={
                                  Boolean(effectiveSpecialCard) &&
                                  drawnCard.athleteId === effectiveSpecialCard!.athleteId
                                }
                                isTeammate={isSpecialPlayerTeammate(drawnCard, effectiveSpecialCard)}
                                inspectActionLabel={
                                  pickedFromDiscardId !== drawnCard.variantId ? 'Throw Card' : undefined
                                }
                                onInspectAction={
                                  pickedFromDiscardId !== drawnCard.variantId
                                    ? handleThrowDrawnCard
                                    : undefined
                                }
                                cardInnerStyle={{ height: '200px', width: '130px' }}
                              />
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={handleThrowDrawnCard}
                            disabled={pickedFromDiscardId === drawnCard.variantId}
                            className={`relative z-10 shrink-0 w-full h-11 rounded-lg font-display text-sm font-extrabold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
                              pickedFromDiscardId === drawnCard.variantId
                                ? 'bg-white/10 text-white/45 cursor-not-allowed'
                                : 'bg-gradient-to-r from-[#DC2626] via-[#E11D38] to-[#BE123C] text-white hover:brightness-110 shadow-[0_4px_14px_rgba(225,29,56,0.4)]'
                            }`}
                          >
                            {pickedFromDiscardId === drawnCard.variantId ? 'MUST SWAP ON PITCH' : 'THROW CARD'}
                          </button>
                        </>
                      ) : topDiscard ? (
                        <>
                          <div className="relative z-10 w-full h-[46px] flex items-center justify-center text-center shrink-0 text-[28px] leading-none">
                            <span className="font-display font-extrabold text-white uppercase tracking-wider">
                              OPEN DISCARD
                            </span>
                          </div>

                          <div className="relative z-10 sb-featured-card-slot">
                            <div className="sb-featured-card-fit max-w-[285px]">
                              <PlayerTradingCard
                                card={topDiscard}
                                pointsOverride={getSinglePlayerCardBasePoints(
                                  topDiscard,
                                  Boolean(effectiveSpecialCard) &&
                                    topDiscard.athleteId === effectiveSpecialCard!.athleteId
                                    ? effectiveSpecialCard?.athleteId
                                    : undefined
                                )}
                                highlightDiscardPick={canPickDiscard}
                                leagueBadge={
                                  hasDiverseMode
                                    ? topDiscard.tier === 'LEGEND'
                                      ? '10P'
                                      : normalizeDomesticLeague(topDiscard.domesticLeague)
                                    : undefined
                                }
                                isSpecialMatch={
                                  Boolean(effectiveSpecialCard) &&
                                  topDiscard.athleteId === effectiveSpecialCard!.athleteId
                                }
                                isTeammate={isSpecialPlayerTeammate(topDiscard, effectiveSpecialCard)}
                                inspectActionLabel={canPickDiscard ? 'Pick Card' : undefined}
                                onInspectAction={canPickDiscard ? handleTakeDiscard : undefined}
                                cardInnerStyle={{ height: '200px', width: '130px' }}
                              />
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!canPickDiscard}
                            onClick={handleTakeDiscard}
                            className={`relative z-10 shrink-0 w-full h-11 rounded-lg font-display text-sm font-extrabold uppercase tracking-wider transition-all whitespace-nowrap ${
                              canPickDiscard
                                ? 'bg-gradient-to-r from-[#DC2626] via-[#E11D38] to-[#BE123C] text-white hover:brightness-110 cursor-pointer shadow-[0_4px_14px_rgba(225,29,56,0.4)]'
                                : 'bg-gradient-to-r from-[#991B1B]/65 via-[#9F1239]/65 to-[#881337]/65 text-white/60 border border-white/15 cursor-not-allowed'
                            }`}
                          >
                            PICK CARD
                          </button>
                        </>
                      ) : (
                        <>
                          <div className="relative z-10 w-full h-[46px] flex items-center justify-center text-center shrink-0 text-[28px] leading-none">
                            <span className="font-display font-extrabold text-white uppercase tracking-wider">
                              OPEN DISCARD
                            </span>
                          </div>

                          <div className="relative z-10 sb-featured-card-slot">
                            <div className="w-[130px] h-[200px] rounded-lg border border-dashed border-[#3B82F6]/45 bg-[#06153C]/80 flex flex-col items-center justify-center p-3 text-center gap-1.5">
                              <Sparkles className="w-5 h-5 text-sky-300/75" />
                              <span className="font-display text-xs font-extrabold uppercase tracking-wider text-white/85">
                                Open Slot
                              </span>
                              <span className="font-sans text-[10.5px] text-sky-100/65 leading-tight">
                                Thrown cards land here
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled
                            className="relative z-10 shrink-0 w-full h-11 rounded-lg bg-gradient-to-r from-[#991B1B]/65 via-[#9F1239]/65 to-[#881337]/65 text-white/55 border border-white/15 font-display text-sm font-extrabold uppercase tracking-wider cursor-not-allowed whitespace-nowrap"
                          >
                            PICK CARD
                          </button>
                        </>
                      )}
                    </div>

                    {/* 3. Bottom-Right FINAL WHISTLE */}
                    <div className="h-[clamp(104px,15.5dvh,124px)] shrink-0">
                      {isEnded ? (
                        <div className="h-full grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={handleRegameSameSettings}
                            title="Play again immediately with the same setup"
                            className="inline-flex items-center justify-center gap-2 h-full px-4 text-base font-display font-extrabold rounded-xl bg-gradient-to-b from-[#E11D38] to-[#B10E27] text-white hover:brightness-110 cursor-pointer whitespace-nowrap shadow-md"
                          >
                            <RotateCcw className="w-4 h-4" />
                            Regame
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowVictoryOverlay(true)}
                            className="inline-flex items-center justify-center gap-2 h-full px-4 text-base font-display font-extrabold rounded-xl bg-[#ECC953] text-slate-950 hover:bg-amber-300 cursor-pointer whitespace-nowrap shadow-md"
                          >
                            <Trophy className="w-4 h-4" />
                            Results
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!finalWhistleUnlocked}
                          onClick={handleFinalWhistleBarClick}
                          className={`w-full h-full px-4 rounded-xl font-display flex flex-col items-center justify-center gap-1.5 transition-all ${
                            canCallKnockout
                              ? 'bg-gradient-to-r from-purple-500 via-fuchsia-400 to-amber-300 text-slate-950 cursor-pointer shadow-[0_0_28px_rgba(242,229,0,0.42)]'
                              : canCallGameUp
                              ? 'bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 hover:brightness-105 text-slate-950 cursor-pointer shadow-[0_0_28px_rgba(250,204,21,0.4)]'
                              : 'bg-gradient-to-r from-[#C8102E] via-[#E11D38] to-[#9F1239] border border-[#FB7185]/60 text-white cursor-not-allowed shadow-[0_8px_22px_rgba(225,29,56,0.3)]'
                          }`}
                        >
                          <div className="flex items-center justify-center gap-2.5">
                            <WhistleIcon
                              className="w-8 h-6 shrink-0"
                              tone={finalWhistleUnlocked ? 'dark' : 'white'}
                            />
                            <span className="text-2xl font-extrabold uppercase tracking-wide leading-none">
                              {canCallKnockout
                                ? `${youScore.koThreshold} KO WHISTLE`
                                : 'FINAL WHISTLE'}
                            </span>
                          </div>
                          <span
                            className={`font-mono text-[10.5px] font-bold uppercase tracking-wider tabular-nums ${
                              finalWhistleUnlocked ? 'text-slate-900/80' : 'text-white/90'
                            }`}
                          >
                            {canCallKnockout || canCallGameUp
                              ? isBalancedMode || isMysteryMode
                                ? 'CALL NOW (+20P WIN BONUS)'
                                : 'CALL NOW (+15P BONUS)'
                              : `${finalWhistleMissingText} · OBJ ${youScore.objectiveEval.objectives.filter((o) => o.passed).length}/${youScore.objectiveEval.objectives.length} · ${youScore.baseSquadPoints + youScore.teammateBonusPoints + youScore.directBonusPoints}/${youScore.koThreshold} KO`}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Expandable Squad Intel & Participants Drawer */}
                <ArenaIntelDrawer
                  open={intelDrawerTab !== null}
                  mode="desktop"
                  title={
                    intelDrawerTab === 'PLAYERS'
                      ? `Match Table (${1 + bots.length} Players)`
                      : `${displayedOwnerName}'s Squad Intel`
                  }
                  subtitle={
                    intelDrawerTab === 'PLAYERS' || !isEnded
                      ? `${selectedLeague} · ${activeRules[0]?.title ?? 'Balanced Mode'}`
                      : `${selectedLeague} · ${activeRules[0]?.title ?? 'Balanced Mode'} · ${displayedFormation.code}`
                  }
                  onClose={() => setIntelDrawerTab(null)}
                >
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIntelDrawerTab('STATS')}
                      className={`h-8 rounded-lg font-display text-xs font-bold cursor-pointer transition-colors ${
                        intelDrawerTab === 'STATS'
                          ? 'bg-gradient-to-b from-[#E11D38] to-[#B10E27] text-white'
                          : 'border border-white/15 bg-white/5 text-slate-200'
                      }`}
                    >
                      Score, Ranks &amp; Club
                    </button>
                    <button
                      type="button"
                      onClick={() => setIntelDrawerTab('PLAYERS')}
                      className={`h-8 rounded-lg font-display text-xs font-bold cursor-pointer transition-colors ${
                        intelDrawerTab === 'PLAYERS'
                          ? 'bg-blue-600 text-white'
                          : 'border border-white/15 bg-white/5 text-slate-200'
                      }`}
                    >
                      Participants ({1 + bots.length})
                    </button>
                  </div>

                  {intelDrawerTab === 'STATS' ? (
                    <div className="space-y-2.5">
                      {renderSquadIntelCards(true)}
                      {specialCard && isHotRevealed ? (
                        <button
                          type="button"
                          onClick={() => {
                            setIntelDrawerTab(null);
                            setShowMatchIntro(true);
                          }}
                          className="w-full h-9 rounded-xl border border-amber-300/50 bg-amber-500/15 text-amber-200 font-display text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>View Hot Player &amp; Full Rules</span>
                        </button>
                      ) : isMysteryMode ? (
                        <button
                          type="button"
                          onClick={() => {
                            setIntelDrawerTab(null);
                            setShowMysteryRulesModal(true);
                          }}
                          className="w-full h-9 rounded-xl border border-blue-400/50 bg-blue-600/20 text-blue-200 font-display text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <HelpCircle className="w-3.5 h-3.5" />
                          <span>View Mystery Mode Rules &amp; Powers</span>
                        </button>
                      ) : null}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="rounded-xl border border-blue-400/55 bg-blue-950/50 p-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-display text-xs font-extrabold text-white flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-blue-300 shrink-0" aria-hidden="true" />
                            <span className="truncate">{playerDisplayName} (You)</span>
                          </div>
                          <div className="font-mono text-[10px] text-blue-200">
                            {isEnded ? `${playerFormation.code} · ` : ''}Squad {youScore.baseSquadPoints}P · Bonus +{youScore.directBonusPoints}P
                          </div>
                        </div>
                        <div className="font-display text-base font-extrabold text-amber-300 tabular-nums shrink-0">
                          {youScore.totalMatchPoints}P
                        </div>
                      </div>

                      {bots.map((bot) => {
                        const bScore = scoreSinglePlayerSquad({
                          pitchSlots: bot.pitchSlots,
                          formation: bot.formation,
                          mode: activeModeDef,
                          league: selectedLeague,
                          specialCard,
                          powerState: bot.powerState,
                          isCaller: callerSeat === bot.seatIndex,
                          finishType: resolvedVictoryType,
                          hotPlayerUnlocked: botHotPlayerUnlocked[bot.seatIndex] ?? !isMysteryMode,
                        });
                        return (
                          <div
                            key={bot.seatIndex}
                            className="rounded-xl border border-white/15 bg-black/35 p-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="font-display text-xs font-bold text-white truncate flex items-center gap-1.5">
                                <User className="w-3.5 h-3.5 text-slate-300 shrink-0" aria-hidden="true" />
                                <span className="truncate">{bot.name}</span>
                              </div>
                              <div className="font-mono text-[10px] text-slate-300">
                                {isEnded ? `${bot.formation.code} · Full XI` : 'In Match'}
                              </div>
                            </div>
                            {isEnded && (
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-display text-sm font-extrabold text-blue-200 tabular-nums">
                                  {bScore.totalMatchPoints}P
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInspectedSeatIndex(bot.seatIndex);
                                    setIntelDrawerTab(null);
                                  }}
                                  className="px-2 py-1 rounded-md bg-amber-400 text-slate-950 font-mono text-[10px] font-bold cursor-pointer"
                                >
                                  View XI
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </ArenaIntelDrawer>
              </>
            );
          })()}
        </div>
      )}

      {/* SEPARATE MATCH SETUP & CONTROLS PAGE (Hidden Inside Three-Bar Menu Icon) */}
      {screen === 'MATCH_MENU' && (
        <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div
            className={`shrink-0 border-b border-white/15 ${theme.hudBgClass} px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setScreen('PLAYING')}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-blue-400/45 bg-blue-600/20 text-xs font-semibold text-blue-200 hover:bg-blue-600/30 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>

              <div className="font-mono text-xs text-blue-200/90 truncate">
                {selectedLeague} · {activeRules[0]?.title ?? 'Balanced Mode'} · {playerFormation.code}
              </div>
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-blue-400/25 bg-[#041033]/80 p-1 shrink-0">
              <button
                type="button"
                onClick={onOpenProfile}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-amber-300/35 bg-amber-400/10 text-xs font-semibold text-amber-100 hover:bg-amber-400/20 cursor-pointer whitespace-nowrap shrink-0"
              >
                <User className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden sm:inline">Profile</span>
              </button>
              <button
                type="button"
                onClick={() => setShowRulebook(true)}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-amber-400/40 bg-amber-500/15 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Rulebook</span>
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-sky-300/35 bg-sky-500/15 text-xs font-semibold text-sky-100 hover:bg-sky-500/25 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Settings className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Settings</span>
              </button>
              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-blue-400/40 bg-blue-600/20 text-xs font-semibold text-blue-200 hover:bg-blue-600/30 cursor-pointer whitespace-nowrap shrink-0"
              >
                {browserFs ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                <span className="hidden md:inline">{browserFs ? 'Exit' : 'Fullscreen'}</span>
              </button>
              <button
                type="button"
                onClick={onReturnHome}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-white/20 bg-white/10 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Home className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Home</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 max-w-4xl w-full mx-auto flex flex-col lg:justify-center gap-4 min-h-0">
            {/* Section 1: Match Rules & Guide */}
            <div className="space-y-2">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-300/90">
                Match Rules &amp; Power Guide
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setQuickOverlayTab('RULES')}
                  className="rounded-xl border border-white/15 bg-black/35 hover:bg-white/10 hover:border-blue-400/50 p-4 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-400/35 flex items-center justify-center text-blue-300 shrink-0">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-base font-bold text-white">
                        {activeModeDef.title} (Lv.{activeModeDef.level})
                      </div>
                      <div className="text-xs text-slate-300 truncate">
                        View active objectives, 10P Legends &amp; 11 Manual Power Cards
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-blue-300 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setShowRulebook(true)}
                  className="rounded-xl border border-white/15 bg-black/35 hover:bg-white/10 hover:border-amber-400/45 p-4 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-base font-bold text-white">
                        Official Rulebook
                      </div>
                      <div className="text-xs text-slate-300 truncate">
                        Scoring formula, finish paths &amp; mode guide
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-amber-300 shrink-0" />
                </button>

                {isPracticeMode ? (
                  <button
                    type="button"
                    onClick={() => {
                      setScreen('PLAYING');
                      setPracticeTutorialStep(0);
                      setShowPracticeTutorial(true);
                    }}
                    className="sm:col-span-2 rounded-xl border border-sky-400/35 bg-sky-950/35 hover:bg-sky-900/40 hover:border-sky-400/55 p-3.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/35 flex items-center justify-center text-sky-300 shrink-0">
                        <GraduationCap className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display text-sm font-bold text-white">
                          Practice Tutorial Guide
                        </div>
                        <div className="text-xs text-slate-300 truncate">
                          Step-by-step walkthrough of drawing, swapping &amp; Final Whistle
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-sky-300 shrink-0" />
                  </button>
                ) : (
                  onOpenDashboard && (
                    <button
                      type="button"
                      onClick={() => onOpenDashboard('OVERVIEW')}
                      className="sm:col-span-2 rounded-xl border border-blue-400/40 bg-blue-950/40 hover:bg-blue-900/45 hover:border-blue-300/60 p-3.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-400/40 flex items-center justify-center text-blue-300 shrink-0">
                          <Crown className="w-4.5 h-4.5 text-amber-300" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-display text-sm font-bold text-white">
                            Single Player Career Dashboard (Lv.{spState.level})
                          </div>
                          <div className="text-xs text-slate-300 truncate">
                            View Challenges, Power Loadout ({spState.equippedPowerCards.length}/5), Collection &amp; Exchanges
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-blue-300 shrink-0" />
                    </button>
                  )
                )}
              </div>
            </div>

            {/* Section 2: Audio, Display & Preferences */}
            <div className="space-y-2.5">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-sky-300/85">
                Audio &amp; Display
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ soundEnabled: !soundEnabled })}
                  className="rounded-xl border border-white/15 bg-black/35 hover:bg-white/10 hover:border-blue-400/50 p-4 text-left flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                      soundEnabled
                        ? 'bg-blue-600/20 border-blue-400/40 text-blue-300'
                        : 'bg-slate-800/70 border-white/15 text-slate-400'
                    }`}
                  >
                    {soundEnabled ? (
                      <Volume2 className="w-5 h-5" />
                    ) : (
                      <VolumeX className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold text-white">
                      {soundEnabled ? 'SFX: On' : 'SFX: Muted'}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Tap to toggle audio
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="rounded-xl border border-white/15 bg-black/35 hover:bg-white/10 hover:border-white/35 p-4 text-left flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-slate-200 shrink-0">
                    <Settings className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold text-white">Settings</div>
                    <div className="text-[11px] text-slate-400">
                      Theme, speed &amp; profile
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  className="rounded-xl border border-blue-400/35 bg-blue-950/35 hover:bg-blue-900/45 hover:border-blue-400/60 p-4 text-left flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-600/25 border border-blue-400/45 flex items-center justify-center text-blue-200 shrink-0">
                    {browserFs ? (
                      <Minimize2 className="w-5 h-5" />
                    ) : (
                      <Maximize2 className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold text-white">
                      {browserFs ? 'Exit Fullscreen' : 'Fullscreen'}
                    </div>
                    <div className="text-[11px] text-blue-200/75">
                      {browserFs ? 'Return to browser frame' : 'Expand full screen'}
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Section 3: Match Restart & New Setup */}
            <div className="space-y-2.5">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-300/85">
                Restart &amp; Match Setup
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleRegameSameSettings}
                  className="rounded-xl bg-gradient-to-b from-[#E11D38] to-[#B10E27] hover:brightness-110 text-white p-4 text-left flex items-center justify-between gap-3 transition-all cursor-pointer shadow-lg"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                      <RotateCcw className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-base font-extrabold">Regame</div>
                      <div className="text-xs text-red-100/85">
                        Reshuffle immediately with same setup
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={resetToSetupStepOne}
                  className="rounded-xl bg-blue-600 hover:bg-blue-500 text-white p-4 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer shadow-lg"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                      <Shuffle className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-base font-extrabold">New Setup</div>
                      <div className="text-xs text-blue-100/85">
                        Change Game Mode, League, Players &amp; Formation
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Special Player, Rules & Power Chart Pop-Up (Initial Reveal + Viewable Anytime Mid-Game) */}
      {showMatchIntro && specialCard && isHotRevealed && (
        <MatchIntroOverlay
          league={selectedLeague}
          formationCode={playerFormation.code}
          formationName={playerFormation.name}
          playerCount={playerCount}
          specialCard={specialCard}
          activeRules={activeRules}
          isPracticeMode={isPracticeMode}
          inMatch={hasEnteredArena}
          maxActivations={activeModeDef.maxActivations}
          maxDirectBonus={activeModeDef.maxDirectBonus}
          xpReward={activeModeDef.xpReward}
          onKickOff={() => {
            setShowMatchIntro(false);
            setHasEnteredArena(true);
          }}
        />
      )}

      {/* MYSTERY MODE RULES & HIDDEN HOT PLAYER OVERLAY (Before Unlock) */}
      {showMysteryRulesModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mystery Mode Rules & Hidden Hot Player"
          onClick={() => setShowMysteryRulesModal(false)}
          className="sb-modal-backdrop z-[74] bg-[#01071A]/85 backdrop-blur-md"
        >
          <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 sb-modal-panel-90 animate-overlay-pop rounded-2xl border-2 border-[#2B6EFF]/80 bg-gradient-to-b from-[#061848]/95 via-[#041236]/95 to-[#020A22]/98 text-white shadow-[0_24px_80px_rgba(0,0,0,0.88),0_0_36px_rgba(37,99,235,0.3)]"
          >
            <div className="shrink-0 px-7 sm:px-9 py-4 border-b border-blue-400/25 bg-[#041134] flex items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-14 h-14 rounded-xl border border-fuchsia-400/60 bg-fuchsia-500/20 text-fuchsia-300 flex items-center justify-center shrink-0">
                  <HelpCircle className="w-7 h-7" />
                </div>
                <div className="min-w-0">
                  <div className="font-mono text-sm sm:text-base font-semibold text-amber-300 truncate">
                    {selectedLeague} · {playerCount} Players · Single Player Mode Rules
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white truncate">
                    Mystery Mode · Hidden Hot Player &amp; Rules
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowMysteryRulesModal(false)}
                aria-label="Close Mystery Mode Rules"
                className="w-12 h-12 rounded-xl border border-blue-400/35 bg-[#081F56] text-white hover:bg-[#C8102E] hover:border-red-300 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-7 items-center">
              <div className="md:col-span-4 flex flex-col items-center gap-4">
                <div className="w-[250px] sm:w-[290px]">
                  <DeckCardBack
                    variant="HIDDEN"
                    subtitle="HOT PLAYER"
                    footerText={`${youScore.metrics.goldOrHigherCount}/5 GOLD+`}
                    stackDepth={false}
                    glow
                  />
                </div>
                <div className="font-mono text-base sm:text-lg text-amber-300 font-bold text-center">
                  {isHotRevealed
                    ? 'Hot Player Unlocked!'
                    : `Collect ${Math.max(0, 5 - youScore.metrics.goldOrHigherCount)} more Gold+ card(s) to reveal`}
                </div>
              </div>
              <div className="md:col-span-8 space-y-5">
                <div className="rounded-2xl border border-amber-400/35 bg-[#020B24]/75 p-6 space-y-2.5">
                  <div className="font-mono text-sm sm:text-base font-bold text-amber-300 uppercase">
                    Objective 1 · Unlock Hot Player ({youScore.metrics.goldOrHigherCount}/5)
                  </div>
                  <p className="text-base sm:text-lg text-slate-100 leading-relaxed">
                    Field at least <strong className="text-white">{MODE_SCORING_RULES.MYSTERY.goldPlusToReveal} Gold ({CARD_TIER_RULES.GOLD.points}P), Elite ({CARD_TIER_RULES.ELITE.points}P), or Legend ({CARD_TIER_RULES.LEGEND.points}P)</strong> footballers. Once you reach {MODE_SCORING_RULES.MYSTERY.goldPlusToReveal}, your Hot Player is revealed and your turn immediately ends.
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E11D38]/45 bg-[#020B24]/75 p-6 space-y-2.5">
                  <div className="font-mono text-sm sm:text-base font-bold text-red-300 uppercase">
                    Objective 2 · Hot Player Teammates ({isHotRevealed ? `${youScore.metrics.specialTeammatesCount}/3` : 'LOCKED'})
                  </div>
                  <p className="text-base sm:text-lg text-slate-100 leading-relaxed">
                    Once revealed, collect <strong className="text-white">{TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ teammates</strong> of the Hot Player while maintaining {MODE_SCORING_RULES.MYSTERY.goldPlusToReveal}+ Gold+ in a legal XI (<strong className="text-blue-300">{TEAMMATE_SYNERGY_RULES.bonusThreshold}+ teammates = +{TEAMMATE_SYNERGY_RULES.bonusPoints} PTS · {TEAMMATE_SYNERGY_RULES.tier2BonusThreshold}+ teammates = +{TEAMMATE_SYNERGY_RULES.tier2BonusPoints} PTS</strong>), or hit <strong className="text-amber-300">{MODE_SCORING_RULES.MYSTERY.koThreshold}+ Squad PTS</strong> for instant KO.
                  </p>
                </div>
                <div className="rounded-2xl border border-blue-400/35 bg-[#020B24]/75 p-6 space-y-3.5">
                  <div className="font-mono text-sm sm:text-base font-bold text-blue-300 uppercase">
                    {MYSTERY_POWER_CARDS.length} Available Mystery Power Cards
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {MYSTERY_POWER_CARDS.map((pid) => {
                      const def = POWER_CARD_BY_ID[pid];
                      return (
                        <div
                          key={pid}
                          className="rounded-xl border border-blue-400/25 bg-[#051640]/85 px-4 py-3 space-y-1"
                        >
                          <div className="font-display text-base font-bold text-amber-200 truncate">
                            {def?.title ?? pid}
                          </div>
                          <div className="text-sm text-slate-200 leading-snug">
                            {def?.activationCondition}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
            <div className="shrink-0 px-7 sm:px-9 py-4 border-t border-blue-400/25 bg-[#041134] flex items-center justify-end">
              <button
                type="button"
                onClick={() => setShowMysteryRulesModal(false)}
                className="h-14 px-9 rounded-xl bg-gradient-to-b from-[#3B82F6] via-[#2563EB] to-[#1D4ED8] border border-blue-200/75 text-white font-display text-lg font-extrabold hover:brightness-110 transition-all cursor-pointer shadow-[0_0_24px_rgba(37,99,235,0.5)]"
              >
                Back to Match
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HOT PLAYER UNLOCK REVEAL ANIMATION MODAL */}
      {hotPlayerRevealModalCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Hot Player Revealed"
          onClick={() => setHotPlayerRevealModalCard(null)}
          className="sb-modal-backdrop z-[78] bg-black/85 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-formation-hero w-full max-w-md rounded-3xl border-2 border-amber-300/80 bg-gradient-to-b from-[#0C2566] via-[#051438] to-[#020B24] p-6 text-center space-y-4 shadow-[0_24px_70px_rgba(0,0,0,0.8),0_0_45px_rgba(37,99,235,0.35)]"
          >
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-blue-400/50 bg-blue-500/20 font-mono text-[11px] font-bold text-blue-200 uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>5+ Gold+ Achieved · Hot Player Unlocked!</span>
            </div>
            <div className="w-[172px] mx-auto">
              <SpecialHeroCard card={hotPlayerRevealModalCard} />
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-2xl font-extrabold text-white">
                {hotPlayerRevealModalCard.name}
              </h3>
              <p className="font-mono text-xs font-bold text-blue-300">
                {hotPlayerRevealModalCard.club} · Objective 2 Unlocked
              </p>
              <p className="text-xs text-slate-300 leading-relaxed pt-1">
                Collect <strong className="text-white">3+ {hotPlayerRevealModalCard.club} teammates</strong> while keeping 5+ Gold+ footballers (<strong className="text-blue-300">4+ = +10 PTS · 5+ = +20 PTS</strong>). Your turn has passed to the next participant.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHotPlayerRevealModalCard(null)}
              className="w-full h-11 rounded-xl bg-amber-400 text-slate-950 font-display text-sm font-extrabold hover:bg-amber-300 transition-colors cursor-pointer"
            >
              Continue Match
            </button>
          </div>
        </div>
      )}

      {/* Practice Mode Interactive Tutorial Pop-Up (Help & Step-by-Step Guidance) */}
      {showPracticeTutorial && isPracticeMode && (() => {
        const currentSlide = PRACTICE_TUTORIAL_STEPS[practiceTutorialStep] ?? PRACTICE_TUTORIAL_STEPS[0];
        const isFirst = practiceTutorialStep === 0;
        const isLast = practiceTutorialStep === PRACTICE_TUTORIAL_STEPS.length - 1;
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Practice Mode Tutorial"
            className="sb-modal-backdrop z-[72] bg-black/75 backdrop-blur-sm"
          >
            <div className="sb-modal-panel animate-overlay-pop max-w-lg rounded-2xl border-2 border-sky-400/65 bg-[#071622] text-white shadow-2xl">
              <div className="px-4 py-3 border-b border-white/10 bg-[#051019] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-sky-400/20 border border-sky-400/45 flex items-center justify-center text-sky-300 shrink-0">
                    <GraduationCap className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] font-bold text-sky-300 uppercase">
                      Practice Tutorial · Step {practiceTutorialStep + 1} / {PRACTICE_TUTORIAL_STEPS.length} · 0 XP
                    </div>
                    <h3 className="font-display text-sm sm:text-base font-extrabold text-white truncate">
                      {currentSlide.title}
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPracticeTutorial(false)}
                  aria-label="Close Tutorial"
                  className="w-8 h-8 rounded-lg border border-white/20 bg-white/10 text-white hover:bg-rose-500/80 flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 sm:p-5 space-y-3">
                <p className="text-sm text-slate-200 leading-relaxed">
                  {currentSlide.body}
                </p>
                <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                  {currentSlide.tip}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    disabled={isFirst}
                    onClick={() => setPracticeTutorialStep((s) => Math.max(0, s - 1))}
                    className={`h-9 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 ${
                      isFirst
                        ? 'border-white/10 text-white/35 cursor-not-allowed'
                        : 'border-white/20 bg-white/5 text-white hover:bg-white/10 cursor-pointer'
                    }`}
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Prev
                  </button>

                  <div className="flex items-center gap-1.5">
                    {PRACTICE_TUTORIAL_STEPS.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setPracticeTutorialStep(idx)}
                        aria-label={`Tutorial step ${idx + 1}`}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          idx === practiceTutorialStep
                            ? 'w-5 bg-sky-400'
                            : 'w-2 bg-white/25 hover:bg-white/45'
                        }`}
                      />
                    ))}
                  </div>

                  {isLast ? (
                    <button
                      type="button"
                      onClick={() => setShowPracticeTutorial(false)}
                      className="h-9 px-4 rounded-xl bg-sky-400 text-slate-950 font-display text-xs font-extrabold hover:bg-sky-300 cursor-pointer"
                    >
                      Got It — Play
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setPracticeTutorialStep((s) =>
                          Math.min(PRACTICE_TUTORIAL_STEPS.length - 1, s + 1)
                        )
                      }
                      className="h-9 px-4 rounded-xl bg-sky-400 text-slate-950 font-display text-xs font-extrabold inline-flex items-center gap-1 hover:bg-sky-300 cursor-pointer"
                    >
                      Next
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {quickOverlayTab && (
        <QuickReferenceOverlay
          tab={quickOverlayTab}
          onChangeTab={(tab) => setQuickOverlayTab(tab)}
          league={selectedLeague}
          ruleResults={toEvaluatedRuleResults(youScore, activeModeDef, selectedLeague)}
          rulePassed={youScore.objectiveEval.allPassed}
          ruleBreakActive={ruleBreakActive}
          koEligible={youScore.ko100Eligible}
          specialCard={specialCard}
          hideXpTab
          onClose={() => setQuickOverlayTab(null)}
        />
      )}

      {showPowerCardsModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="11 Manual Power Cards"
          className="sb-modal-backdrop z-[75] bg-black/85 backdrop-blur-md"
        >
          <div className="sb-modal-panel animate-overlay-pop max-w-5xl rounded-2xl border border-[#2563EB]/75 bg-gradient-to-b from-[#071844] via-[#061847] to-[#040E2C] text-white shadow-[0_24px_64px_rgba(2,10,36,0.85)]">
            <div className="shrink-0 px-4 sm:px-5 py-2.5 border-b border-white/15 bg-gradient-to-r from-[#C8102E] via-[#E11D38] to-[#9F1239] flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg border border-white/25 bg-[#071844]/55 flex items-center justify-center text-amber-300 shrink-0">
                  <Zap className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-mono text-[10.5px] font-semibold text-white/90 truncate">
                    {activeModeDef.title} (Lv.{activeModeDef.level}) · {playerPowerState.activationsUsed}/
                    {effectiveModeLimits.maxActivations} Activations · +{youScore.directBonusPoints}/
                    {effectiveModeLimits.maxDirectBonus} Bonus PTS
                  </div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-white truncate leading-tight">
                    {isMysteryMode
                      ? `${displayedAllowedPowerIds.length} Mystery Mode Power Cards`
                      : '11 Manual Power Cards (Zero Auto-Activation)'}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowPowerCardsModal(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/25 bg-[#071844]/65 text-xs font-semibold text-white hover:bg-[#0A225A] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close</span>
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-4 space-y-3">
              <div className="rounded-xl border border-[#3B82F6]/45 bg-[#092058]/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-sky-100 font-semibold">
                  {isMysteryMode
                    ? 'Mystery Mode provides all 7 Power Cards from turn 1. Click any Power Card to inspect or activate.'
                    : `Click any Power Card to inspect or manually activate. Cumulative Mode Powers allowed: Level 1–${activeModeDef.level}.`}
                </span>
                <span className="font-mono text-[11px] text-amber-300 font-bold">
                  {playerPowerState.activationHistory.length} Activated This Match
                </span>
              </div>

              <div
                className={`grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 ${
                  isMysteryMode ? 'lg:grid-cols-7' : 'lg:grid-cols-6'
                } gap-2.5`}
              >
                {(isMysteryMode
                  ? POWER_CARDS_REGISTRY.filter((p) => MYSTERY_POWER_CARDS.includes(p.id))
                  : POWER_CARDS_REGISTRY
                ).map((pDef) => {
                  const ev = youScore.powerEvals[pDef.id];
                  return (
                    <div
                      key={pDef.id}
                      onMouseEnter={prefetchSpecPowerActivationModal}
                      onFocusCapture={prefetchSpecPowerActivationModal}
                      className="rounded-xl border border-[#2563EB]/50 bg-[#0A225A]/75 p-2 flex flex-col items-center text-center gap-1.5"
                    >
                      <div className="w-[74px]">
                        <SpecPowerTradingCard
                          powerId={pDef.id}
                          runtimeStatus={ev?.status ?? 'UNAVAILABLE'}
                          progressText={ev?.progressText}
                          onClick={() => handleOpenSpecPower(pDef.id)}
                        />
                      </div>
                      <div className="text-[10px] font-bold text-white truncate w-full">
                        {pDef.title}
                      </div>
                      <div className="text-[9.5px] text-slate-300 leading-tight line-clamp-2">
                        {pDef.activationCondition} → {pDef.effectDescription}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {showPreMatchBriefing && (
        <PreMatchBriefingModal
          modeId={activeModeDef.id}
          league={selectedLeague}
          formationCode={playerFormation.code}
          spState={spState}
          onStartMatch={handleStartFromBriefing}
          onBack={() => setShowPreMatchBriefing(false)}
        />
      )}

      {showModeCollection && (
        <GameModeCollectionModal
          spState={spState}
          currentModeId={activeModeDef.id}
          onSelectPlayMode={(modeId) => {
            setShowModeCollection(false);
            handleSelectMode(modeId);
            if (screen === 'PLAYING' || screen === 'MATCH_MENU') {
              clearBotTimer();
              setPickedFormationIndex(null);
              setScreen('STEP_MODE_PLAYERS');
            }
          }}
          onClose={() => setShowModeCollection(false)}
        />
      )}

      {selectingPowerId && youScore.powerEvals[selectingPowerId] && (
        <Suspense
          fallback={<PickerModalFallback label="Opening power card" zClass="z-[90]" />}
        >
          <LazySpecPowerActivationModal
            powerId={selectingPowerId}
            evaluation={youScore.powerEvals[selectingPowerId]}
            mode={activeModeDef}
            league={selectedLeague}
            pitchSlots={pitchSlots}
            formation={playerFormation}
            specialCard={effectiveSpecialCard}
            powerState={playerPowerState}
            pitchCards={filledPitchCards}
            unavailablePool={matchUnavailablePool}
            onConfirmBonus={handleConfirmBonusPower}
            onConfirmTrade={handleConfirmTradePower}
            onCancel={() => setSelectingPowerId(null)}
          />
        </Suspense>
      )}

      {showDevTestingPanel && testingCfg.testingMode && isDevUiEnabled() && (
        <DeveloperTestingPanel
          mode={activeModeDef}
          league={selectedLeague}
          specialCard={specialCard}
          pitchCards={filledPitchCards}
          youScore={youScore}
          powerState={playerPowerState}
          onSwitchMode={(modeId) => {
            setSelectedRuleIds([modeId]);
            setDevRefreshTick((t) => t + 1);
          }}
          onRestartMatch={() => {
            handleRegameSameSettings();
          }}
          onRefreshState={() => setDevRefreshTick((t) => t + 1)}
          onClose={() => setShowDevTestingPanel(false)}
        />
      )}

      {showRulebook && (
        <RulebookModal
          onClose={() => setShowRulebook(false)}
          onStartPractice={
            !isPracticeMode
              ? () => {
                  clearBotTimer();
                  setIsPracticeMode(true);
                  setShowMatchIntro(false);
                  setShowVictoryOverlay(false);
                  setIsOverlayMode(false);
                  setPickedFormationIndex(null);
                  setScreen('STEP_MODE_PLAYERS');
                }
              : undefined
          }
        />
      )}

      {isEnded && showVictoryOverlay && (
        <VictoryResultsOverlay
          league={selectedLeague}
          endedByGameUp={phase === 'ENDED_GAME_UP'}
          finishLabel={finishLabel}
          victoryType={resolvedVictoryType}
          modeId={activeModeDef.id}
          modeTitle={activeModeDef.title}
          activatedPowersSummary={playerPowerState.activationHistory}
          spState={spState}
          isPracticeMode={isPracticeMode}
          careerAward={careerAward}
          spRewardSummary={spRewardSummary}
          rankingsTable={rankingsTable}
          matchXpDeltas={{}}
          activeRulesCount={activeRules.length}
          specialCard={specialCard}
          onInspectPitch={(seatIdx = 0) => {
            setInspectedSeatIndex(seatIdx);
            setShowVictoryOverlay(false);
          }}
          onRegame={handleRegameSameSettings}
          onNextMatch={resetToSetupStepOne}
          onOpenDashboard={onOpenDashboard}
          onPlayRecommended={onPlayRecommended}
        />
      )}
    </div>
  );

  if (screen === 'PLAYING' && isAuctionMode) {
    return (
      <Suspense
        fallback={
          <div className="w-full h-full min-h-[100dvh] flex items-center justify-center bg-[#07111A] text-sky-100 font-display">
            Loading Auction…
          </div>
        }
      >
      <SinglePlayerAuctionSession
        league={selectedLeague}
        playerCount={playerCount}
        initialFormation={playerFormation}
        resumeSaved={Boolean(resumeSoloAuction)}
        settings={settings}
        onUpdateSettings={onUpdateSettings}
        onOpenSettings={onOpenSettings}
        onOpenProfile={onOpenProfile}
        onLeaveToSetup={resetToSetupStepOne}
        onReturnHome={onReturnHome}
        browserFs={browserFs}
        externalPaused={externalPaused || showModeCollection || showRulebook || showDevTestingPanel}
      />
      </Suspense>
    );
  }

  return isArenaScreen ? (
    <GameViewport
      backdropImage="/assets/aistudio/image_c83a11fa.png"
      backdropClass={theme.arenaBgClass}
      themeMode="stadium"
      onExitToMenu={onBackToSports}
      exitLabel="Back to Setup"
    >
      {arenaContent}
    </GameViewport>
  ) : (
    arenaContent
  );
};
