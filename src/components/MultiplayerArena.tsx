import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { FormationRevealStage } from './FormationRevealStage';
import { isDevUiEnabled } from '../config/testingConfig';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Bot,
  Check,
  Copy,
  Crown,
  Flame,
  HelpCircle,
  Home,
  Link2,
  Lock,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Unlock,
  User,
  Users,
  Volume2,
  VolumeX,
  Wand2,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {
  FORMATIONS,
  LEAGUE_HOME_NATION,
  LeagueName,
  PlayerCard,
  Position,
  RuleCardSpec,
  normalizeDomesticLeague,
  resolveFormation,
} from '../data/gddData';
import {
  getMultiplayerSoccerModeDef,
  type GameModeId,
} from '../data/gameModesRegistry';
import {
  POWER_CARD_BY_ID,
  type PowerCardId,
} from '../data/powerCardsRegistry';
import {
  getSinglePlayerCardBasePoints,
  isLegendCard,
  isSpecialPlayerTeammate,
} from '../data/playerMetadata';
import { scoreSinglePlayerSquad, signedModePenalty } from '../engine/matchEngine';
import { formatManagerLabel } from '../utils/managerLabel';
import {
  createInitialMatchPowerState,
  type MatchUnavailablePool,
  type PowerCardEvaluation,
} from '../engine/powerCardEngine';
import { getEffectiveNbaCardPoints, getModeLegendsPool, scoreNbaLineup } from '../data/nba2kData';
import { NBA_POSITIONS, NbaPlayerCard, NbaPosition, NbaPowerCardKind } from '../types/nba2k';
import type {
  ClientWsMessage,
  MultiplayerRoomSnapshot,
  NbaMatchSnapshot,
  SoccerMatchSnapshot,
} from '../types/multiplayer';
import {
  BACKGROUND_THEMES,
  GameSettings,
  isBrowserFullscreenActive,
  subscribeBrowserFullscreen,
  tryEnterBrowserFullscreen,
  tryExitBrowserFullscreen,
} from '../utils/gameSettings';
import { getManagerRank, recordCareerMatch } from '../utils/careerProfile';
import { recordMultiplayerMatchAndSyncCloud } from '../utils/singlePlayerProgression';
import { playCardDiscard, playCardDraw, playCardPlace } from '../utils/soundFx';
import { getFormationVisualRows, useFormationCardSize } from '../hooks/useAdaptiveArena';
import {
  AdaptiveParticipantBar,
  ArenaIntelDrawer,
  ArenaParticipantItem,
} from './AdaptiveArenaSystem';
import { DeckCardBack } from './DeckCardBack';
import { CanvasInspectToggleButton, GameViewport } from './GameViewport';
import { LockedTeammatesGraphic, WhistleIcon } from './ArenaVisuals';
import {
  MatchIntroOverlay,
  MatchRankingRow,
  VictoryResultsOverlay,
} from './GameOverlays';
import { PlayerTradingCard, PositionDeckStack, SpecialHeroCard } from './PlayerTradingCard';
import { SpecPowerTradingCard } from './PowerTradingCard';
import {
  LazySpecPowerActivationModal,
  PickerModalFallback,
  prefetchSpecPowerActivationModal,
} from './lazyArenaModals';
import { AuctionModeArena } from './AuctionModeArena';
import { NbaDeckCardBack, NbaJerseyTradingCard } from './NbaJerseyCard';
import { NbaPowerCardState, NbaPowerTradingCard } from './NbaPowerTradingCard';
import { MultiplayerModeRulesModal } from './MultiplayerModeRulesModal';
import { RulebookModal } from './RulebookModal';
import { StadiumBackdropLayer } from './StadiumBackdropLayer';

interface MultiplayerArenaProps {
  room: MultiplayerRoomSnapshot;
  wsConnected: boolean;
  serverError: string | null;
  onDismissError: () => void;
  sendWs: (msg: ClientWsMessage) => void;
  onLeaveRoom: () => void;
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onOpenSettings: () => void;
  onOpenProfile: () => void;
  onReturnHome: () => void;
}

const POSITIONS: Position[] = ['GK', 'DEF', 'MID', 'ATK'];
const PITCH_ROWS: Position[] = ['ATK', 'MID', 'DEF', 'GK'];
const RED_BLUE_COURT_BG = '/src/assets/images/nba_red_blue_court_1797063210498.jpg';

async function copyShareUrl(code: string): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const url = new URL(window.location.href);
  url.search = `?room=${encodeURIComponent(code)}`;
  url.hash = '';
  const link = url.toString();
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(link);
      return true;
    }
  } catch {
    // Fallback
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = link;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export const MultiplayerArena: React.FC<MultiplayerArenaProps> = ({
  room,
  wsConnected,
  serverError,
  onDismissError,
  sendWs,
  onLeaveRoom,
  settings,
  onUpdateSettings,
  onOpenSettings,
  onOpenProfile,
  onReturnHome,
}) => {
  const [isOverlayMode, setIsOverlayMode] = useState<boolean>(true);
  const [browserFs, setBrowserFs] = useState<boolean>(() => isBrowserFullscreenActive());
  const [showMenuModal, setShowMenuModal] = useState<boolean>(false);
  const [showPowerModal, setShowPowerModal] = useState<boolean>(false);
  const [showRulebook, setShowRulebook] = useState<boolean>(false);
  const [showResultsModal, setShowResultsModal] = useState<boolean>(false);
  const [resultsTab, setResultsTab] = useState<'match' | 'leaderboard'>('match');
  const [showMatchIntro, setShowMatchIntro] = useState<boolean>(false);
  const [preMatchStage, setPreMatchStage] = useState<'NONE' | 'RULES' | 'FORMATION' | 'SPECIAL'>('NONE');
  const [formationRevealed, setFormationRevealed] = useState<boolean>(false);
  const [isDrawingFormation, setIsDrawingFormation] = useState<boolean>(false);
  const [hasEnteredArena, setHasEnteredArena] = useState<boolean>(false);
  const [inspectedSeatIndex, setInspectedSeatIndex] = useState<number>(room.mySeatIndex);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [careerXpToast, setCareerXpToast] = useState<{
    xpEarned: number;
    breakdown: string;
    totalXp: number;
    rankTitle: string;
    level: number;
  } | null>(null);
  const [mpSpecialCardEarned, setMpSpecialCardEarned] = useState<{
    card: PlayerCard;
    isNew: boolean;
    newCopyCount: number;
  } | null>(null);
  const recordedMatchKeyRef = useRef<string | null>(null);
  const shownIntroKeyRef = useRef<string | null>(null);
  const formationTimerRef = useRef<number | null>(null);

  // Power Activation / Legend Trade modals & NBA UX helpers
  const [selectingPowerId, setSelectingPowerId] = useState<PowerCardId | null>(null);
  const [nbaLegendModal, setNbaLegendModal] = useState<boolean>(false);
  const [nbaLegendPosFilter, setNbaLegendPosFilter] = useState<'ALL' | NbaPosition>('ALL');
  const [pendingNbaLegend, setPendingNbaLegend] = useState<NbaPlayerCard | null>(null);
  const [showNbaFeaturedModal, setShowNbaFeaturedModal] = useState<boolean>(false);
  const [nbaRearrangePos, setNbaRearrangePos] = useState<NbaPosition | null>(null);
  const [intelDrawerTab, setIntelDrawerTab] = useState<'STATS' | 'PLAYERS' | null>(null);
  const [showMysteryRulesModal, setShowMysteryRulesModal] = useState<boolean>(false);
  const [hotPlayerRevealModalCard, setHotPlayerRevealModalCard] = useState<PlayerCard | null>(null);
  const prevRevealedKeyRef = useRef<{ matchKey: string; revealed: boolean } | null>(null);

  const soccerPitchStageRef = useRef<HTMLDivElement | null>(null);
  // Always render the full 1920x1080 3-column broadcast arena inside GameViewport
  const showThreeColDesktop = true;

  const theme = BACKGROUND_THEMES[settings.backgroundTheme];
  const isEnded = room.status === 'ENDED';

  // Auto-open Formation Deck reveal at the start of every Soccer match (Hot Player remains hidden in Mystery Mode)
  const soccerLeagueKey = room.match?.kind === 'soccer' ? room.match.league : '';
  const soccerModeKey = room.match?.kind === 'soccer' ? room.match.ruleIds.join(',') : '';
  const soccerFormationKey = room.match?.kind === 'soccer' ? room.match.myFormationId : '';
  const soccerHotRevealed =
    room.match?.kind === 'soccer' ? Boolean(room.match.myHotPlayerRevealed) : false;
  const soccerSpecialCardObj =
    room.match?.kind === 'soccer' ? room.match.specialCard : null;

  useEffect(() => {
    if (room.status !== 'PLAYING' || room.match?.kind !== 'soccer') {
      prevRevealedKeyRef.current = null;
      setHotPlayerRevealModalCard(null);
      return;
    }
    const key = `${room.code}-${room.matchNumber}`;
    const prev = prevRevealedKeyRef.current;
    if (prev && prev.matchKey === key && !prev.revealed && soccerHotRevealed && soccerSpecialCardObj) {
      playCardPlace(settings.soundEnabled);
      setHotPlayerRevealModalCard(soccerSpecialCardObj);
    }
    prevRevealedKeyRef.current = { matchKey: key, revealed: soccerHotRevealed };
  }, [
    room.status,
    room.code,
    room.matchNumber,
    room.match?.kind,
    soccerHotRevealed,
    soccerSpecialCardObj,
    settings.soundEnabled,
  ]);

  const soccerInspectedFormationId =
    room.match?.kind === 'soccer'
      ? (isEnded && room.match.revealedSquads?.[inspectedSeatIndex]?.formationId) ||
        room.match.myFormationId
      : '4-3-3';
  const soccerActiveFormation = useMemo(
    () => resolveFormation(soccerInspectedFormationId),
    [soccerInspectedFormationId]
  );
  const soccerFormationRowCounts = useMemo(
    () => getFormationVisualRows(soccerActiveFormation).map((r) => r.indices.length),
    [soccerActiveFormation]
  );

  const soccerPitchCardMetrics = useFormationCardSize(soccerPitchStageRef, {
    rowCounts: soccerFormationRowCounts,
    cardAspectRatio: 5 / 7,
    reservedLeft: 12,
    reservedRight: 12,
    reservedTop: 28,
    reservedBottom: 16,
    rowHeaderHeight: 0,
    minCardWidth: 26,
    maxCardWidth: 210,
  });

  useEffect(() => {
    return () => {
      if (formationTimerRef.current !== null) {
        window.clearTimeout(formationTimerRef.current);
        formationTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const isAuction =
      room.match?.kind === 'soccer' &&
      (room.match.modeId === 'mode-auction' || room.match.ruleIds[0] === 'mode-auction');
    if (room.status === 'PLAYING' && room.match?.kind === 'soccer' && !isAuction) {
      const introKey = `${room.code}-${room.matchNumber}-${soccerLeagueKey}-${soccerModeKey}-${soccerFormationKey}`;
      if (shownIntroKeyRef.current !== introKey) {
        shownIntroKeyRef.current = introKey;
        if (formationTimerRef.current !== null) {
          window.clearTimeout(formationTimerRef.current);
          formationTimerRef.current = null;
        }
        setHasEnteredArena(false);
        setFormationRevealed(false);
        setIsDrawingFormation(false);
        setPreMatchStage('RULES');
        setShowMatchIntro(false);
        setShowMysteryRulesModal(false);
      }
    } else if (room.status !== 'PLAYING' || isAuction) {
      setPreMatchStage('NONE');
      setShowMatchIntro(false);
      setShowMysteryRulesModal(false);
    }
  }, [room.code, room.matchNumber, room.status, room.match?.kind, soccerLeagueKey, soccerModeKey, soccerFormationKey]);

  const handleDrawMultiplayerFormation = () => {
    if (isDrawingFormation || formationRevealed) return;
    if (formationTimerRef.current !== null) {
      window.clearTimeout(formationTimerRef.current);
      formationTimerRef.current = null;
    }
    setIsDrawingFormation(true);
    playCardDraw(settings.soundEnabled);
    formationTimerRef.current = window.setTimeout(() => {
      formationTimerRef.current = null;
      setIsDrawingFormation(false);
      setFormationRevealed(true);
      playCardPlace(settings.soundEnabled);
    }, 480);
  };

  useEffect(() => {
    const unsub = subscribeBrowserFullscreen(setBrowserFs);
    if (settings.autoFullscreen) {
      setIsOverlayMode(true);
      tryEnterBrowserFullscreen();
    }
    return unsub;
  }, [settings.autoFullscreen]);

  useEffect(() => {
    if (isEnded && room.match) {
      setResultsTab('match');
      setShowResultsModal(true);
      const matchKey = `mp-${room.code}-${room.matchNumber}-${room.match.kind}-${room.createdAt}-${room.match.turnNumber}`;
      if (recordedMatchKeyRef.current !== matchKey) {
        recordedMatchKeyRef.current = matchKey;
        const mySeatSummary = room.match.seatSummaries.find((s) => s.seatIndex === room.mySeatIndex);
        const sorted = [...room.match.seatSummaries].sort((a, b) => b.liveScore - a.liveScore);
        const myRankPos = Math.max(1, sorted.findIndex((s) => s.seatIndex === room.mySeatIndex) + 1);
        const wonMatch = room.match.winnerSeat === room.mySeatIndex;
        const finishLabel =
          room.match.kind === 'soccer'
            ? room.match.finishReason ?? 'Match Complete'
            : 'Final Buzzer';
        const res = recordCareerMatch({
          matchId: matchKey,
          modeType: 'MULTIPLAYER',
          league: room.match.kind === 'soccer' ? room.match.league : `NBA ${room.match.mode}`,
          finishLabel,
          finalScore: mySeatSummary?.liveScore ?? 0,
          won: wonMatch,
          xpEligible: Boolean(mySeatSummary?.xpEligible),
          rankPosition: myRankPos,
          totalPlayers: room.match.seatSummaries.length,
          powerCardsCount: mySeatSummary?.powerCount ?? 0,
        });
        const rankInfo = getManagerRank(res.profile.totalXp);
        setCareerXpToast({
          xpEarned: res.xpEarned,
          breakdown: res.breakdown,
          totalXp: res.profile.totalXp,
          rankTitle: rankInfo.title,
          level: rankInfo.level,
        });

        // Sync completed Multiplayer match + won Special Player card to shared local collection & Supabase database
        if (room.match.kind === 'soccer') {
          const mpModeId = ((room.match.modeId ?? room.match.ruleIds[0] ?? 'mode-balance') as GameModeId);
          const mpModeDef = getMultiplayerSoccerModeDef(mpModeId);
          const myRevealed = room.match.revealedSquads?.[room.mySeatIndex];
          const syncRes = recordMultiplayerMatchAndSyncCloud({
            matchId: matchKey,
            league: room.match.league,
            modeId: mpModeDef.id,
            modeTitle: mpModeDef.title,
            formationCode:
              mySeatSummary?.formationCode ?? resolveFormation(room.match.myFormationId).code,
            finishLabel,
            finalScore: mySeatSummary?.liveScore ?? 0,
            basePoints: myRevealed?.scoreBreakdown?.basePoints ?? mySeatSummary?.liveScore ?? 0,
            xpEarned: res.xpEarned,
            won: wonMatch,
            legalSquad: Boolean(mySeatSummary?.objectivesPassed ?? mySeatSummary?.xpEligible),
            powerCount: mySeatSummary?.powerCount ?? 0,
            specialCard: room.match.specialCard,
          });
          setMpSpecialCardEarned(syncRes.specialCardEarned);
        } else {
          recordMultiplayerMatchAndSyncCloud({
            matchId: matchKey,
            league: `NBA ${room.match.mode}`,
            modeId: `nba-${room.match.mode.toLowerCase()}`,
            modeTitle: `NBA ${room.match.mode}`,
            formationCode: '5-MAN',
            finishLabel,
            finalScore: mySeatSummary?.liveScore ?? 0,
            basePoints: mySeatSummary?.liveScore ?? 0,
            xpEarned: res.xpEarned,
            won: wonMatch,
            legalSquad: Boolean(mySeatSummary?.xpEligible),
            powerCount: mySeatSummary?.powerCount ?? 0,
            specialCard: null,
          });
          setMpSpecialCardEarned(null);
        }
      }
    } else {
      setShowResultsModal(false);
      setInspectedSeatIndex(room.mySeatIndex);
      recordedMatchKeyRef.current = null;
      setCareerXpToast(null);
      setMpSpecialCardEarned(null);
    }
  }, [isEnded, room]);

  useEffect(() => {
    if (!isOverlayMode) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (hotPlayerRevealModalCard) {
        setHotPlayerRevealModalCard(null);
      } else if (showMysteryRulesModal) {
        setShowMysteryRulesModal(false);
      } else if (intelDrawerTab) {
        setIntelDrawerTab(null);
      } else if (preMatchStage === 'SPECIAL' || showMatchIntro) {
        setPreMatchStage('NONE');
        setShowMatchIntro(false);
        setHasEnteredArena(true);
      } else if (preMatchStage === 'RULES' || preMatchStage === 'FORMATION') {
        return;
      } else if (selectingPowerId) {
        setSelectingPowerId(null);
      } else if (showPowerModal) setShowPowerModal(false);
      else if (nbaLegendModal) {
        setNbaLegendModal(false);
        setPendingNbaLegend(null);
      } else if (showNbaFeaturedModal) setShowNbaFeaturedModal(false);
      else if (showMenuModal) setShowMenuModal(false);
      else if (showResultsModal) setShowResultsModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [
    isOverlayMode,
    intelDrawerTab,
    preMatchStage,
    showMatchIntro,
    showPowerModal,
    selectingPowerId,
    nbaLegendModal,
    showNbaFeaturedModal,
    showMenuModal,
    showResultsModal,
  ]);

  const handleToggleFullscreen = () => {
    setIsOverlayMode(true);
    if (isBrowserFullscreenActive()) {
      tryExitBrowserFullscreen(true);
    } else {
      tryEnterBrowserFullscreen(true);
    }
  };

  const handleCopyInvite = async () => {
    const ok = await copyShareUrl(room.code);
    if (ok) {
      setCopiedLink(true);
      playCardPlace(settings.soundEnabled);
      window.setTimeout(() => setCopiedLink(false), 1800);
    }
  };

  if (!room.match) return null;

  const isSoccerMatch = room.match.kind === 'soccer';
  const wrapperBgClass = isSoccerMatch ? theme.arenaBgClass : theme.appBgClass;

  const wrapperClass = `relative flex flex-col w-full h-full flex-1 min-h-0 overflow-hidden ${wrapperBgClass} text-slate-100`;

  const activeSeat = room.seats.find((s) => s.seatIndex === room.match!.activeSeatIndex);
  const isMyTurn = !isEnded && room.match.activeSeatIndex === room.mySeatIndex;
  const mySummary = room.match.seatSummaries.find((s) => s.seatIndex === room.mySeatIndex);

  /* =========================================================================
   * SOCCER MULTIPLAYER VIEW
   * ========================================================================= */
  if (room.match.kind === 'soccer') {
    const sm: SoccerMatchSnapshot = room.match;
    const isMyDraw = isMyTurn && sm.phase === 'DRAW';
    const isMySwap = isMyTurn && sm.phase === 'SWAP_OR_THROW' && Boolean(sm.myDrawnCard);

    const activeModeId = ((sm.modeId ?? sm.ruleIds[0] ?? 'mode-mystery') as GameModeId);
    if (activeModeId === 'mode-auction') {
      return (
        <AuctionModeArena
          room={room}
          sm={sm}
          wsConnected={wsConnected}
          serverError={serverError}
          onDismissError={onDismissError}
          sendWs={sendWs}
          onLeaveRoom={onLeaveRoom}
          settings={settings}
          onUpdateSettings={onUpdateSettings}
          onOpenSettings={onOpenSettings}
          onOpenProfile={onOpenProfile}
          onReturnHome={onReturnHome}
          browserFs={browserFs}
          careerXpToast={careerXpToast}
          mpSpecialCardEarned={mpSpecialCardEarned}
        />
      );
    }

    const activeModeDef = getMultiplayerSoccerModeDef(activeModeId);
    const isBalancedMode = activeModeDef.id === 'mode-balance';
    const isMysteryMode = activeModeDef.id === 'mode-mystery';
    const hasDiverseMode = activeModeDef.id === 'mode-diverse';
    const koThreshold = sm.koThreshold ?? activeModeDef.koThreshold ?? 100;
    const isHotRevealed = !isMysteryMode || Boolean(sm.myHotPlayerRevealed) || isEnded;
    const effectiveSpecialCard = isHotRevealed ? sm.specialCard : null;

    const modeShortLabel = isMysteryMode
      ? activeModeDef.title
      : `LV.${activeModeDef.level} · ${activeModeDef.title}`;

    const inspectedRevealed =
      isEnded && sm.revealedSquads ? sm.revealedSquads[inspectedSeatIndex] : null;
    const inspectedSeatInfo = room.seats.find((s) => s.seatIndex === inspectedSeatIndex);
    const displayedFormationId = inspectedRevealed
      ? inspectedRevealed.formationId
      : sm.myFormationId;
    const displayedFormation = resolveFormation(displayedFormationId);
    const myFormationSpec = resolveFormation(sm.myFormationId);
    const displayedSlots = inspectedRevealed ? inspectedRevealed.pitchSlots : sm.myPitchSlots;
    const displayedSummary = room.match.seatSummaries.find(
      (s) => s.seatIndex === (inspectedRevealed ? inspectedSeatIndex : sm.mySeatIndex)
    );

    const myCards = Object.values(sm.myPitchSlots).filter((c): c is PlayerCard => c !== null);
    const myPowerState = sm.myPowerState ?? createInitialMatchPowerState();

    // Strict match-wide unavailable pool from server (all active squads, decks, open discard, Hot Player)
    const matchUnavailablePool: MatchUnavailablePool = {
      athleteIds: new Set<string>(
        sm.unavailableAthleteIds && sm.unavailableAthleteIds.length > 0
          ? sm.unavailableAthleteIds
          : [
              ...myCards.map((c) => c.athleteId),
              ...(sm.myDrawnCard ? [sm.myDrawnCard.athleteId] : []),
              ...(sm.specialCard ? [sm.specialCard.athleteId] : []),
            ]
      ),
      normalizedNames: new Set<string>(
        sm.unavailableNames && sm.unavailableNames.length > 0
          ? sm.unavailableNames
          : [
              ...myCards.map((c) => c.name.trim().toLowerCase()),
              ...(sm.myDrawnCard ? [sm.myDrawnCard.name.trim().toLowerCase()] : []),
              ...(sm.specialCard ? [sm.specialCard.name.trim().toLowerCase()] : []),
            ]
      ),
    };

    const resolvedFinishType = isEnded
      ? sm.finishReason?.includes('Knockout') || sm.finishReason?.includes('KO')
        ? ('KO_100' as const)
        : sm.finishReason?.includes('Deck')
        ? ('EMPTY_DECK' as const)
        : ('FINAL_WHISTLE' as const)
      : null;

    const myLiveScore = scoreSinglePlayerSquad({
      mode: activeModeDef,
      league: sm.league,
      pitchSlots: sm.myPitchSlots,
      formation: myFormationSpec,
      specialCard: sm.specialCard,
      powerState: myPowerState,
      isCaller: isEnded && sm.callerSeat === sm.mySeatIndex,
      finishType: resolvedFinishType,
      selectingPowerId,
      unavailablePool: matchUnavailablePool,
      hotPlayerUnlocked: sm.myHotPlayerRevealed,
    });

    const displayedScore = inspectedRevealed
      ? scoreSinglePlayerSquad({
          mode: activeModeDef,
          league: sm.league,
          pitchSlots: displayedSlots,
          formation: displayedFormation,
          specialCard: sm.specialCard,
          powerState: inspectedRevealed.powerState ?? createInitialMatchPowerState(),
          isCaller: isEnded && sm.callerSeat === inspectedSeatIndex,
          finishType: resolvedFinishType,
          unavailablePool: matchUnavailablePool,
          hotPlayerUnlocked: true,
        })
      : myLiveScore;

    const myObjectivesTotal = myLiveScore.objectiveEval.objectives.length;
    const myObjectivesCompleted = myLiveScore.objectiveEval.objectives.filter((o) => o.passed).length;
    const displayedObjectivesTotal = displayedScore.objectiveEval.objectives.length;
    const displayedObjectivesCompleted = displayedScore.objectiveEval.objectives.filter((o) => o.passed).length;

    const activeRuleForIntro: RuleCardSpec = {
      id: activeModeDef.id,
      title: modeShortLabel,
      shortTag: activeModeDef.category,
      category: 'Balance',
      description: `${activeModeDef.winningConditionSummary} KO: ${activeModeDef.ko100Summary}.`,
      bonusPoints: isBalancedMode || isMysteryMode ? 20 : 15,
      penaltyPoints: isBalancedMode || isMysteryMode ? 20 : 50,
      predicateJson: activeModeDef.id,
      evaluate: () => ({
        passed: myLiveScore.objectiveEval.allPassed,
        progress: `${myObjectivesCompleted}/${myObjectivesTotal} Objectives`,
      }),
    };

    const allowedPowerIds = activeModeDef.allowedPowerCards;

    const mySquadPoints =
      myLiveScore.baseSquadPoints +
      myLiveScore.teammateBonusPoints +
      myLiveScore.directBonusPoints;
    const canCallFinalWhistle =
      isMyDraw &&
      !isEnded &&
      Boolean(sm.myCanCallFinalWhistle ?? myLiveScore.canCallFinalWhistle) &&
      myCards.length === 11;
    const canCallKnockout =
      isMyDraw &&
      !isEnded &&
      !isBalancedMode &&
      !isMysteryMode &&
      Boolean(sm.myKoEligible ?? myLiveScore.ko100Eligible) &&
      myCards.length === 11;

    const handleOpenSpecPower = (pid: PowerCardId) => {
      setShowPowerModal(false);
      setSelectingPowerId(pid);
    };

    const handleConfirmBonusPower = (powerId: PowerCardId) => {
      if (!isMyDraw || isEnded) return;
      playCardPlace(settings.soundEnabled);
      sendWs({ type: 'SOCCER_ACTIVATE_BONUS_POWER', powerId });
      setSelectingPowerId(null);
    };

    const handleConfirmTradePower = (
      powerId: PowerCardId,
      groupKey: string,
      slotKey: string,
      legend: PlayerCard
    ) => {
      if (!isMyDraw || isEnded) return;
      playCardPlace(settings.soundEnabled);
      sendWs({
        type: 'SOCCER_EXECUTE_TRADE_POWER',
        powerId,
        groupKey,
        slotKey,
        legendId: legend.variantId,
      });
      setSelectingPowerId(null);
    };

    // Displayed squad teammates (including special player match if present, sorted by base points)
    const displayedPowerTeammates = effectiveSpecialCard
      ? (
          Object.entries(displayedSlots).filter(
            ([, card]) =>
              card &&
              (isSpecialPlayerTeammate(card, effectiveSpecialCard) ||
                card.athleteId === effectiveSpecialCard!.athleteId)
          ) as [string, PlayerCard][]
        ).sort((a, b) => {
          const aSp = a[1].athleteId === effectiveSpecialCard!.athleteId ? 1 : 0;
          const bSp = b[1].athleteId === effectiveSpecialCard!.athleteId ? 1 : 0;
          if (bSp !== aSp) return bSp - aSp;
          return (
            getSinglePlayerCardBasePoints(b[1], effectiveSpecialCard!.athleteId) -
            getSinglePlayerCardBasePoints(a[1], effectiveSpecialCard!.athleteId)
          );
        })
      : [];

    const renderSoccerCardSlot = (pos: Position, idx: number) => {
      const slotKey = `${pos}-${idx}`;
      const card = displayedSlots[slotKey] ?? null;
      const canSwap =
        isMySwap &&
        !inspectedRevealed &&
        Boolean(sm.myDrawnCard && sm.myDrawnCard.position === pos);
      const isSpecialMatch = Boolean(
        card && effectiveSpecialCard && card.athleteId === effectiveSpecialCard.athleteId
      );
      const isTeammate = Boolean(
        card && effectiveSpecialCard && isSpecialPlayerTeammate(card, effectiveSpecialCard)
      );

      if (!card) {
        return (
          <div
            key={slotKey}
            style={{
              width: `${soccerPitchCardMetrics.cardWidth}px`,
              flexShrink: 0,
            }}
            className="aspect-[5/7] rounded-xl border border-dashed border-[#3B82F6]/45 bg-[#06153C]/75 flex items-center justify-center font-mono text-[10px] font-bold text-sky-200/80"
          >
            {pos === 'ATK' ? 'ATT' : pos}
          </div>
        );
      }

      const basePts = getSinglePlayerCardBasePoints(
        card,
        isSpecialMatch ? effectiveSpecialCard?.athleteId : undefined
      );

      return (
        <div
          key={`${inspectedSeatIndex}-${slotKey}`}
          className="relative hover:z-30 transition-transform duration-150 hover:scale-[1.08]"
          style={{
            width: `${soccerPitchCardMetrics.cardWidth}px`,
            flexShrink: 0,
          }}
        >
          <PlayerTradingCard
            card={card}
            pointsOverride={basePts}
            pitchSize
            highlightSwap={canSwap}
            isSpecialMatch={isSpecialMatch}
            isTeammate={isTeammate}
            actionHint={canSwap ? 'Swap' : undefined}
            leagueBadge={
              hasDiverseMode
                ? card.tier === 'LEGEND'
                  ? '10P'
                  : normalizeDomesticLeague(card.domesticLeague)
                : undefined
            }
            onClick={
              canSwap
                ? () => {
                    playCardPlace(settings.soundEnabled);
                    sendWs({ type: 'SOCCER_SWAP_SLOT', slotKey });
                  }
                : undefined
            }
            inspectActionLabel={canSwap ? 'Swap Into Slot' : undefined}
            onInspectAction={
              canSwap
                ? () => {
                    playCardPlace(settings.soundEnabled);
                    sendWs({ type: 'SOCCER_SWAP_SLOT', slotKey });
                  }
                : undefined
            }
          />
        </div>
      );
    };

    const canPickDiscard = isMyDraw && Boolean(sm.topDiscard) && !isEnded;
    const displayedOwnerLabel = inspectedRevealed
      ? `${inspectedSeatInfo?.displayName ?? 'Opponent'}'s XI`
      : 'Your XI';
    const rawMatchTotal =
      displayedScore.baseSquadPoints +
      displayedScore.teammateBonusPoints +
      displayedScore.directBonusPoints;
    const displayedTotalPoints =
      displayedSummary?.liveScore ?? displayedScore.totalMatchPoints;

    const participantItems: ArenaParticipantItem[] = sm.seatSummaries.map((s) => {
      const isMe = s.seatIndex === sm.mySeatIndex;
      const isActive = !isEnded && s.seatIndex === sm.activeSeatIndex;
      const isInspected = isEnded && inspectedSeatIndex === s.seatIndex;
      const statusLabel = isEnded
        ? isInspected
          ? 'VIEWING'
          : isMe
          ? 'VIEW XI'
          : 'VIEW'
        : isActive && isMe
        ? `${isMyDraw ? 'DRAW' : 'SWAP'}`
        : isActive
        ? 'TURN'
        : isMe
        ? 'WAIT'
        : s.hotPlayerRevealed
        ? 'UNLOCKED'
        : 'HIDDEN';

      const progressBadge = isEnded
        ? `${s.liveScore}P`
        : isMe
        ? `${s.liveScore}P · ${s.goldOrHigherCount ?? 0}/5 G+${
            s.hotPlayerRevealed ? ` · ${s.teammatesCount ?? 0}/3 TM` : ' · ?'
          }`
        : `${s.goldOrHigherCount ?? 0}/5 G+${
            s.hotPlayerRevealed ? ` · ${s.teammatesCount ?? 0}/3 TM` : ' · ?'
          }`;

      return {
        id: s.seatIndex,
        name: s.displayName,
        subtitle: isEnded ? `· ${s.formationCode}` : undefined,
        scoreLabel: progressBadge,
        statusLabel,
        isYou: isMe,
        isBot: s.isBot,
        isActiveTurn: isActive,
        isInspected,
        clickable: isEnded,
        onClick: () => isEnded && setInspectedSeatIndex(s.seatIndex),
      };
    });

    // Reusable Intel Panel Content (Matches Single Player Arena 1:1)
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
            {!isEnded && inspectedRevealed && (
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-sky-200 truncate">
                {displayedOwnerLabel} · {displayedFormation.code}
              </div>
            )}

            <div className="font-display text-[38px] font-extrabold text-white tabular-nums leading-none tracking-tight flex items-baseline justify-center gap-1.5 whitespace-nowrap">
              <span>{displayedTotalPoints}</span>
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
                    {' '}· {rawMatchTotal}/{koThreshold} KO
                  </>
                ) : (
                  <>
                    Base {displayedScore.baseSquadPoints} · Bonus {displayedScore.directBonusPoints}/
                    {activeModeDef.maxDirectBonus} · {rawMatchTotal}/{koThreshold} KO
                  </>
                )}
              </div>
            )}

            {!isEnded && inspectedRevealed && (
              <button
                type="button"
                onClick={() => {
                  setInspectedSeatIndex(sm.mySeatIndex);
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
                {displayedObjectivesCompleted}/{displayedObjectivesTotal}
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
                <span className="text-sky-100/85 font-medium">Bonus: 4+ TM (+10P) · 5+ (+20P)</span>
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
            {sm.specialCard && isHotRevealed ? (
              <div className="w-[min(232px,78%)] max-h-full hover:scale-[1.03] transition-transform duration-150">
                <SpecialHeroCard
                  card={sm.specialCard}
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
                        : 'Teammate links will appear here once Hot Player is revealed.'}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </>
    );

    const intelSidebarNode = showThreeColDesktop ? (
      <aside className="relative z-10 w-full flex flex-col justify-between gap-2 h-full min-h-0 overflow-hidden">
        {renderSquadIntelCards(false)}
      </aside>
    ) : null;

    const pitchStageNode = (
      <div
        ref={soccerPitchStageRef}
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

        {/* Dynamic Formation-Aware 11-Card Grid */}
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
            style={{ rowGap: `${Math.max(3, Math.round(soccerPitchCardMetrics.rowGap * 0.45))}px` }}
          >
            {getFormationVisualRows(displayedFormation).map((row) => {
              const count = row.indices.length;
              const rowTrackMaxWidth =
                count <= 1
                  ? `${soccerPitchCardMetrics.cardWidth}px`
                  : count === 2
                  ? '58%'
                  : count === 3
                  ? '80%'
                  : count === 4
                  ? '94%'
                  : '100%';

              return (
                <div key={row.key} className="w-full flex flex-col items-center">
                  <div
                    className="w-full flex items-center justify-evenly mx-auto"
                    style={{
                      maxWidth: rowTrackMaxWidth,
                      columnGap: `${soccerPitchCardMetrics.colGap}px`,
                    }}
                  >
                    {row.indices.map((idx) => renderSoccerCardSlot(row.pos, idx))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );

    const emptyPowerSlotCount = Math.max(0, 5 - allowedPowerIds.length);
    const finalWhistleUnlocked = canCallFinalWhistle || canCallKnockout;
    const finalWhistleMissingText =
      !isEnded && !isMyDraw
        ? 'WAIT FOR TURN'
        : myLiveScore.squadVictoryEligible
        ? 'SQUAD READY'
        : myLiveScore.ruleBreakEligible
        ? 'RULE BREAK READY'
        : 'NEED OBJECTIVES';

    const handleFinalWhistleBarClick = () => {
      if (canCallKnockout) {
        sendWs({ type: 'SOCCER_CALL_KNOCKOUT' });
      } else if (canCallFinalWhistle) {
        sendWs({ type: 'SOCCER_CALL_GAME_UP' });
      }
    };

    const myRematchVoted = room.rematchVotes.includes(room.mySeatIndex);

    // Build Single-Player-identical MatchRankingRow[] for the shared widescreen VictoryResultsOverlay
    const soccerRankingsTable: MatchRankingRow[] = isEnded
      ? [...sm.seatSummaries]
          .map((s) => {
            const revealed = sm.revealedSquads?.[s.seatIndex];
            const seatFormation = resolveFormation(revealed?.formationId ?? s.formationCode);
            const seatSlots =
              revealed?.pitchSlots ??
              (s.seatIndex === sm.mySeatIndex ? sm.myPitchSlots : {});
            const seatCards = Object.values(seatSlots).filter(
              (c): c is PlayerCard => c !== null
            );
            const seatPowerState =
              revealed?.powerState ??
              (s.seatIndex === sm.mySeatIndex
                ? myPowerState
                : createInitialMatchPowerState());
            const scored = scoreSinglePlayerSquad({
              mode: activeModeDef,
              league: sm.league,
              pitchSlots: seatSlots,
              formation: seatFormation,
              specialCard: sm.specialCard,
              powerState: seatPowerState,
              isCaller: sm.callerSeat === s.seatIndex,
              finishType: resolvedFinishType,
              unavailablePool: matchUnavailablePool,
              hotPlayerUnlocked: true,
            });
            const seatPassedCount = scored.objectiveEval.objectives.filter(
              (o) => o.passed
            ).length;
            const seatTotalCount = scored.objectiveEval.objectives.length;
            const seatRuleLabel = formatManagerLabel(
              s.displayName,
              s.seatIndex === sm.mySeatIndex
            );
            const authorNetScore = s.liveScore;
            return {
              seatIndex: s.seatIndex,
              id: `seat-${s.seatIndex}`,
              name: seatRuleLabel,
              formationCode: seatFormation.code,
              formationId: seatFormation.id,
              pitchSlots: seatSlots,
              count: seatCards.length,
              pitchCards: seatCards,
              basePoints: revealed?.scoreBreakdown?.basePoints ?? scored.baseSquadPoints,
              teammateBonusPoints:
                revealed?.scoreBreakdown?.teammateBonusPoints ?? scored.teammateBonusPoints,
              completionBonus: 0,
              powerBonusPts: revealed?.scoreBreakdown?.powerBonusPts ?? scored.directBonusPoints,
              gameUpCallerBonus: revealed?.scoreBreakdown?.finishBonus ?? scored.callerBonusPoints,
              nonGameUpPenalty: 0,
              defeatPenaltyPoints: Math.abs(scored.defeatPenaltyPoints),
              incompleteObjectivesPenaltyPoints: Math.abs(
                scored.incompleteObjectivesPenaltyPoints
              ),
              isComplete: seatCards.length === 11,
              incompletePenalty: 0,
              rulePassed: s.objectivesPassed ?? scored.objectiveEval.allPassed,
              passedRulesCount: s.objectivesCompletedCount ?? seatPassedCount,
              totalRulesCount: s.objectivesTotalCount ?? seatTotalCount,
              ruleAdjustment: (() => {
                const breakdown = revealed?.scoreBreakdown;
                if (!breakdown) return signedModePenalty(scored.modePenaltyPoints);
                if (breakdown.ruleAdjustment < 0) return breakdown.ruleAdjustment;
                const penalty =
                  (breakdown.defeatPenaltyPoints ?? 0) +
                  (breakdown.incompleteObjectivesPenaltyPoints ?? 0);
                return penalty > 0 ? -penalty : breakdown.ruleAdjustment;
              })(),
              ruleResults: [
                {
                  rule: activeRuleForIntro,
                  passed: s.objectivesPassed ?? scored.objectiveEval.allPassed,
                  progress: `${s.objectivesCompletedCount ?? seatPassedCount}/${
                    s.objectivesTotalCount ?? seatTotalCount
                  } Objectives`,
                  adjustment: revealed?.scoreBreakdown
                    ? revealed.scoreBreakdown.ruleAdjustment < 0
                      ? revealed.scoreBreakdown.ruleAdjustment
                      : -((revealed.scoreBreakdown.defeatPenaltyPoints ?? 0) +
                          (revealed.scoreBreakdown.incompleteObjectivesPenaltyPoints ?? 0))
                    : signedModePenalty(scored.modePenaltyPoints),
                },
              ],
              ruleBreakActive: scored.ruleBreakEligible,
              koEligible: scored.ko100Eligible,
              xpEligible: Boolean(s.xpEligible),
              netScore: authorNetScore,
              legendCount: seatCards.filter((c) => isLegendCard(c)).length,
              goldenCount: seatCards.filter(
                (c) => !isLegendCard(c) && getSinglePlayerCardBasePoints(c) === 5
              ).length,
            };
          })
          .sort((a, b) => {
            if (a.seatIndex === sm.winnerSeat) return -1;
            if (b.seatIndex === sm.winnerSeat) return 1;
            return b.netScore - a.netScore;
          })
      : [];

    const primaryRematchLabel = room.isHost
      ? room.rematchVotes.length > 0
        ? `Rematch (${room.rematchVotes.length} Ready)`
        : 'Rematch'
      : myRematchVoted
      ? 'Ready for Rematch'
      : 'Vote Rematch';

    return (
      <GameViewport
        backdropImage="/assets/aistudio/image_c83a11fa.png"
        backdropClass={wrapperBgClass}
        themeMode="stadium"
        onExitToMenu={onLeaveRoom}
        exitLabel="Leave Match"
      >
        <div className="relative flex flex-col w-full h-full flex-1 min-h-0 overflow-hidden bg-[#030A22]/30 text-slate-100">

          {/* Row 1: Top Header Bar (Matches Single Player Arena 1:1) */}
          <div className="relative z-10 shrink-0 px-3.5 pt-2 pb-1">
            <div className="h-10 rounded-xl bg-gradient-to-r from-[#071844]/95 via-[#09215E]/92 to-[#071844]/95 border border-[#2563EB]/60 px-4 flex items-center justify-between gap-3 flex-nowrap shadow-[0_8px_24px_rgba(2,10,36,0.55)] relative overflow-hidden">
              <div className="flex items-center gap-2.5 min-w-0 truncate relative z-10">
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#0A2563] border border-[#3B82F6]/50 text-white shrink-0 shadow-sm">
                  <Shield className="w-4 h-4 text-white" />
                </span>
                <span className="font-display text-lg font-extrabold tracking-tight truncate">
                  <span className="text-white">{activeModeDef.title}</span>{' '}
                  <span className="text-[#FF3B5C]">– {sm.league}</span>
                </span>
                <span className="font-mono font-bold text-sky-100 bg-[#0A225A]/90 border border-[#3B82F6]/60 px-2.5 py-0.5 rounded-full text-[11px] whitespace-nowrap shrink-0 shadow-sm">
                  {room.code}
                </span>
              </div>

              {/* Right: Clean Single-Line Controls */}
              <div className="flex items-center gap-2 shrink-0 relative z-10">
                <CanvasInspectToggleButton tone="stadium" />
                <button
                  type="button"
                  onClick={() => {
                    if (sm.specialCard && isHotRevealed) {
                      setShowMatchIntro(true);
                    } else {
                      setShowMysteryRulesModal(true);
                    }
                  }}
                  title="View Hot Player, Match Rules & Power Card Chart"
                  className="inline-flex items-center justify-center gap-1.5 h-8 px-3.5 rounded-full border border-[#3B82F6]/70 bg-[#0A225A]/90 text-xs font-bold text-white hover:bg-[#12337E] transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
                >
                  <Flame className="w-3.5 h-3.5 text-[#FB923C] shrink-0" />
                  <span>Hot Player &amp; Rules</span>
                </button>
                <span
                  title={wsConnected ? 'Live Connection' : 'Syncing'}
                  className={`inline-flex items-center justify-center w-8 h-8 rounded-full border border-[#3B82F6]/70 bg-[#0A225A]/90 shadow-sm ${
                    wsConnected ? 'text-sky-300' : 'text-amber-300'
                  }`}
                >
                  {wsConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                </span>
                <button
                  type="button"
                  onClick={() => setShowMenuModal(true)}
                  title="Room Options (Rulebook, Settings, Profile, Invite, Rematch, Fullscreen, Home)"
                  aria-label="Open Room Options Menu"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-[#3B82F6]/70 bg-[#0A225A]/90 text-white hover:bg-[#12337E] transition-colors cursor-pointer shrink-0 shadow-sm"
                >
                  <Menu className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Row 2: Equal-Width Participant Bars (Matches Single Player Arena) */}
          <AdaptiveParticipantBar
            mode="desktop"
            variant="bars"
            tone="stadium"
            participants={participantItems}
            stripBgClass={theme.stripBgClass}
            onOpenParticipantsDrawer={() => setIntelDrawerTab('PLAYERS')}
          />

          {serverError && (
            <div className="relative z-10 mx-3.5 mb-1 shrink-0 rounded-lg bg-rose-950/90 border border-rose-400/60 px-4 py-1.5 text-xs text-rose-100 font-semibold flex items-center justify-between gap-2">
              <span>{serverError}</span>
              <button
                type="button"
                onClick={onDismissError}
                className="p-0.5 hover:bg-rose-400/20 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Main Broadcast Workspace (Matches Single Player 3-Column Layout 1:1) */}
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
                    {activeModeDef.maxActivations >= 99
                      ? `${myPowerState.activationHistory.length} USED · +${myLiveScore.directBonusPoints}/${activeModeDef.maxDirectBonus}P`
                      : `${myPowerState.activationsUsed}/${activeModeDef.maxActivations} USED · +${myLiveScore.directBonusPoints}/${activeModeDef.maxDirectBonus}P`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPowerModal(true)}
                    className="font-mono text-[10.5px] font-semibold text-sky-200 hover:text-white transition-colors cursor-pointer text-left w-fit pl-0.5"
                  >
                    {allowedPowerIds.length} {isMysteryMode ? 'Mystery Powers' : 'Powers'}
                  </button>
                </div>

                <div className="flex-1 min-w-0 flex flex-nowrap items-center justify-start gap-2.5 overflow-x-auto sb-horiz-scroll py-0.5">
                  {allowedPowerIds.map((pid) => {
                    const ev = myLiveScore.powerEvals[pid];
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
                      onClick={() => setShowPowerModal(true)}
                      title="View Mystery Mode Power Cards"
                      className="w-[74px] aspect-[2/3] shrink-0 rounded-xl border border-dashed border-[#3B82F6]/35 bg-white/[0.04] hover:border-amber-300/60 text-sky-200/60 hover:text-amber-200 flex items-center justify-center font-mono text-base transition-colors cursor-pointer"
                    >
                      +
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: [PLAYER'S DECK + OPEN DISCARD / DRAWN] above [FINAL WHISTLE] */}
            <div className="sb-dock-stage w-full h-full min-h-0 flex flex-col gap-2 overflow-hidden">
              {/* 1. PLAYER'S DECK Section (Enlarged 2x2 Grid: 2 in row 1, 2 in row 2) */}
              <div className="shrink-0 rounded-xl border border-[#2563EB]/75 bg-[#071A4A]/95 shadow-[0_8px_24px_rgba(2,10,36,0.65)] overflow-hidden">
                <div className="bg-gradient-to-r from-[#C8102E] via-[#E11D38] to-[#B91C1C] px-3.5 py-1.5 flex items-center justify-between gap-2">
                  <span className="font-display text-xs font-extrabold uppercase tracking-wider text-white">
                    PLAYER&apos;S DECK
                  </span>
                  {(!isMyDraw || isEnded) && (
                    <span className="font-mono text-[10.5px] font-bold text-amber-200 truncate max-w-[220px]">
                      {isEnded
                        ? 'MATCH ENDED'
                        : isMySwap
                        ? `TAP ${sm.myDrawnCard?.position === 'ATK' ? 'ATT' : sm.myDrawnCard?.position ?? ''} OR THROW`
                        : `${activeSeat?.displayName ?? 'OPPONENT'} TURN...`}
                    </span>
                  )}
                </div>

                <div className="p-2.5">
                  <div className="grid grid-cols-2 gap-x-5 gap-y-2.5 place-items-center">
                    {POSITIONS.map((pos) => (
                      <div key={pos} className="sb-deck-card w-[116px]">
                        <PositionDeckStack
                          position={pos}
                          remaining={sm.deckCounts[pos]}
                          disabled={!isMyDraw || isEnded}
                          compact
                          onDraw={() => {
                            playCardDraw(settings.soundEnabled);
                            sendWs({ type: 'SOCCER_DRAW', position: pos });
                          }}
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

                {isMySwap && sm.myDrawnCard ? (
                  <>
                    <div className="relative z-10 w-full h-[46px] flex items-center justify-center text-center shrink-0 text-[28px] leading-none">
                      <span className="font-display font-extrabold text-sky-300 uppercase tracking-wider">
                        DRAWN · {sm.myDrawnCard.position === 'ATK' ? 'ATT' : sm.myDrawnCard.position}
                      </span>
                    </div>

                    <div className="relative z-10 sb-featured-card-slot">
                      <div className="sb-featured-card-fit max-w-[285px]">
                        <PlayerTradingCard
                          card={sm.myDrawnCard}
                          pointsOverride={getSinglePlayerCardBasePoints(
                            sm.myDrawnCard,
                            Boolean(effectiveSpecialCard) &&
                              sm.myDrawnCard.athleteId === effectiveSpecialCard!.athleteId
                              ? effectiveSpecialCard?.athleteId
                              : undefined
                          )}
                          leagueBadge={
                            hasDiverseMode
                              ? sm.myDrawnCard.tier === 'LEGEND'
                                ? '10P'
                                : normalizeDomesticLeague(sm.myDrawnCard.domesticLeague)
                              : undefined
                          }
                          isSpecialMatch={
                            Boolean(effectiveSpecialCard) &&
                            sm.myDrawnCard.athleteId === effectiveSpecialCard!.athleteId
                          }
                          isTeammate={isSpecialPlayerTeammate(sm.myDrawnCard, effectiveSpecialCard)}
                          inspectActionLabel={
                            sm.pickedFromDiscardId !== sm.myDrawnCard.variantId
                              ? 'Throw Card'
                              : undefined
                          }
                          onInspectAction={
                            sm.pickedFromDiscardId !== sm.myDrawnCard.variantId
                              ? () => {
                                  playCardDiscard(settings.soundEnabled);
                                  sendWs({ type: 'SOCCER_THROW_DRAWN' });
                                }
                              : undefined
                          }
                          cardInnerStyle={{ height: '200px', width: '130px' }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={sm.pickedFromDiscardId === sm.myDrawnCard.variantId}
                      onClick={() => {
                        playCardDiscard(settings.soundEnabled);
                        sendWs({ type: 'SOCCER_THROW_DRAWN' });
                      }}
                      className={`relative z-10 shrink-0 w-full h-11 rounded-lg font-display text-sm font-extrabold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
                        sm.pickedFromDiscardId === sm.myDrawnCard.variantId
                          ? 'bg-white/10 text-white/45 cursor-not-allowed'
                          : 'bg-gradient-to-r from-[#DC2626] via-[#E11D38] to-[#BE123C] text-white hover:brightness-110 shadow-[0_4px_14px_rgba(225,29,56,0.4)]'
                      }`}
                    >
                      {sm.pickedFromDiscardId === sm.myDrawnCard.variantId
                        ? 'MUST SWAP ON PITCH'
                        : 'THROW CARD'}
                    </button>
                  </>
                ) : sm.topDiscard ? (
                  <>
                    <div className="relative z-10 w-full h-[46px] flex items-center justify-center text-center shrink-0 text-[28px] leading-none">
                      <span className="font-display font-extrabold text-white uppercase tracking-wider">
                        OPEN DISCARD
                      </span>
                    </div>

                    <div className="relative z-10 sb-featured-card-slot">
                      <div className="sb-featured-card-fit max-w-[285px]">
                        <PlayerTradingCard
                          card={sm.topDiscard}
                          pointsOverride={getSinglePlayerCardBasePoints(
                            sm.topDiscard,
                            Boolean(effectiveSpecialCard) &&
                              sm.topDiscard.athleteId === effectiveSpecialCard!.athleteId
                              ? effectiveSpecialCard?.athleteId
                              : undefined
                          )}
                          highlightDiscardPick={canPickDiscard}
                          leagueBadge={
                            hasDiverseMode
                              ? sm.topDiscard.tier === 'LEGEND'
                                ? '10P'
                                : normalizeDomesticLeague(sm.topDiscard.domesticLeague)
                              : undefined
                          }
                          isSpecialMatch={
                            Boolean(effectiveSpecialCard) &&
                            sm.topDiscard.athleteId === effectiveSpecialCard!.athleteId
                          }
                          isTeammate={isSpecialPlayerTeammate(sm.topDiscard, effectiveSpecialCard)}
                          inspectActionLabel={canPickDiscard ? 'Pick Card' : undefined}
                          onInspectAction={
                            canPickDiscard
                              ? () => {
                                  playCardDraw(settings.soundEnabled);
                                  sendWs({ type: 'SOCCER_TAKE_DISCARD' });
                                }
                              : undefined
                          }
                          cardInnerStyle={{ height: '200px', width: '130px' }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canPickDiscard}
                      onClick={() => {
                        playCardDraw(settings.soundEnabled);
                        sendWs({ type: 'SOCCER_TAKE_DISCARD' });
                      }}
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
                      onClick={() => sendWs({ type: 'REMATCH' })}
                      title={
                        room.isHost
                          ? 'Start a rematch with the same room settings'
                          : 'Vote ready for rematch'
                      }
                      className={`inline-flex items-center justify-center gap-2 h-full px-4 text-base font-display font-extrabold rounded-xl cursor-pointer whitespace-nowrap shadow-md ${
                        room.isHost || myRematchVoted
                          ? 'bg-gradient-to-b from-[#E11D38] to-[#B10E27] text-white hover:brightness-110'
                          : 'border border-[#3B82F6]/70 bg-[#0A225A]/90 text-white hover:bg-[#12337E]'
                      }`}
                    >
                      <RotateCcw className="w-4 h-4 shrink-0" />
                      <span className="truncate">
                        {room.isHost
                          ? `Rematch${room.rematchVotes.length > 0 ? ` (${room.rematchVotes.length})` : ''}`
                          : myRematchVoted
                          ? 'Ready'
                          : 'Rematch'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowResultsModal(true)}
                      className="inline-flex items-center justify-center gap-2 h-full px-4 text-base font-display font-extrabold rounded-xl bg-[#ECC953] text-slate-950 hover:bg-amber-300 cursor-pointer whitespace-nowrap shadow-md"
                    >
                      <Trophy className="w-4 h-4 shrink-0" />
                      Results
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!finalWhistleUnlocked}
                    onClick={handleFinalWhistleBarClick}
                    title={
                      canCallKnockout
                        ? `${koThreshold}-Point KO Unlocked (+15 PTS): Call Final Whistle immediately!`
                        : canCallFinalWhistle
                        ? `Final Whistle Unlocked (+${isBalancedMode || isMysteryMode ? 20 : 15} PTS): Call Final Whistle immediately!`
                        : isMysteryMode
                        ? `Locked: Unlock Hot Player (5+ Gold+) and field 3+ Hot Teammates simultaneously in a legal XI, or reach ${koThreshold}P for KO.`
                        : isBalancedMode
                        ? `Locked: Complete all Balanced objectives (5G · 4S · 2E + 3+ ${sm.specialCard?.club ?? 'Hot Club'}) for Final Whistle, or reach 85P for automatic Knockout.`
                        : `Locked: Fulfill all ${activeModeDef.title} objectives or reach ${koThreshold}+ Squad PTS.`
                    }
                    className={`w-full h-full px-4 rounded-xl font-display flex flex-col items-center justify-center gap-1.5 transition-all ${
                      canCallKnockout
                        ? 'bg-gradient-to-r from-purple-500 via-fuchsia-400 to-amber-300 text-slate-950 cursor-pointer shadow-[0_0_28px_rgba(242,229,0,0.42)]'
                        : canCallFinalWhistle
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
                        {canCallKnockout ? `${koThreshold} KO WHISTLE` : 'FINAL WHISTLE'}
                      </span>
                    </div>
                    <span
                      className={`font-mono text-[10.5px] font-bold uppercase tracking-wider tabular-nums ${
                        finalWhistleUnlocked ? 'text-slate-900/80' : 'text-white/90'
                      }`}
                    >
                      {canCallKnockout || canCallFinalWhistle
                        ? isBalancedMode || isMysteryMode
                          ? 'CALL NOW (+20P WIN BONUS)'
                          : 'CALL NOW (+15P BONUS)'
                        : `${finalWhistleMissingText} · OBJ ${myObjectivesCompleted}/${myObjectivesTotal} · ${mySquadPoints}/${koThreshold} KO`}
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
              ? `${room.roomName} (${sm.seatSummaries.length} Players)`
              : displayedOwnerLabel
          }
          subtitle={
            intelDrawerTab === 'PLAYERS' || !isEnded
              ? `${sm.league} · ${modeShortLabel}`
              : `${sm.league} · ${modeShortLabel} · ${displayedFormation.code}`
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
              Participants ({sm.seatSummaries.length})
            </button>
          </div>

          {intelDrawerTab === 'STATS' ? (
            <div className="space-y-2.5">
              {renderSquadIntelCards(true)}
              {sm.specialCard && isHotRevealed ? (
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
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIntelDrawerTab(null);
                    setShowMysteryRulesModal(true);
                  }}
                  className="w-full h-9 rounded-xl border border-violet-300/50 bg-violet-500/15 text-violet-200 font-display text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>View Mystery Mode Rules &amp; Powers</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {sm.seatSummaries.map((s) => {
                const isMe = s.seatIndex === sm.mySeatIndex;
                const isInspected = isEnded && inspectedSeatIndex === s.seatIndex;
                return (
                  <div
                    key={s.seatIndex}
                    className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${
                      isMe
                        ? 'border-blue-400/55 bg-blue-950/50'
                        : 'border-white/15 bg-black/35'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-display text-xs font-bold text-white truncate flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-blue-300 shrink-0" aria-hidden="true" />
                        {s.isHost && <Crown className="w-3 h-3 text-amber-300 shrink-0" />}
                        <span className="truncate">{formatManagerLabel(s.displayName, isMe)}</span>
                      </div>
                      <div className="font-mono text-[10px] text-slate-300 tabular-nums">
                        {isEnded
                          ? `${s.formationCode} · Full XI`
                          : `Gold+ ${s.goldOrHigherCount ?? 0}/5 · ${
                              s.hotPlayerRevealed
                                ? `Hot Unlocked (${s.teammatesCount ?? 0}/3 TM)`
                                : 'Hot Player Hidden'
                            }`}
                      </div>
                    </div>
                    {(isMe || isEnded) && (
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-display text-sm font-extrabold text-amber-300 tabular-nums">
                          {s.liveScore}P
                        </span>
                        {isEnded && (
                          <button
                            type="button"
                            onClick={() => {
                              setInspectedSeatIndex(s.seatIndex);
                              setIntelDrawerTab(null);
                            }}
                            className={`px-2 py-1 rounded-md font-mono text-[10px] font-bold cursor-pointer ${
                              isInspected
                                ? 'bg-blue-600 text-white'
                                : 'bg-amber-400 text-slate-950'
                            }`}
                          >
                            {isInspected ? 'Viewing' : 'View XI'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </ArenaIntelDrawer>

        {/* MYSTERY MODE POWER CARDS MODAL (7 Mode Power Cards) */}
        {showPowerModal && (
          <div className="sb-modal-backdrop z-[75] bg-[#020A22]/85 backdrop-blur-md">
            <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
            <div className="relative z-10 sb-modal-panel animate-overlay-pop max-w-5xl rounded-2xl border border-[#2563EB]/75 bg-gradient-to-b from-[#071844]/95 via-[#061847]/95 to-[#040E2C]/98 text-white shadow-[0_24px_64px_rgba(2,10,36,0.85)]">
              <div className="shrink-0 px-4 sm:px-5 py-2.5 border-b border-white/15 bg-gradient-to-r from-[#C8102E] via-[#E11D38] to-[#9F1239] flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg border border-white/25 bg-[#071844]/55 flex items-center justify-center text-amber-300 shrink-0">
                    <Zap className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono text-[10.5px] font-semibold text-white/90 truncate">
                      {activeModeDef.title} ·{' '}
                      {activeModeDef.maxActivations >= 99
                        ? `${myPowerState.activationHistory.length} Used · +${myLiveScore.directBonusPoints}/${activeModeDef.maxDirectBonus} Bonus PTS`
                        : `${myPowerState.activationsUsed}/${activeModeDef.maxActivations} Activations · +${myLiveScore.directBonusPoints}/${activeModeDef.maxDirectBonus} Bonus PTS`}
                    </div>
                    <h2 className="font-display text-base sm:text-lg font-bold text-white truncate leading-tight">
                      {allowedPowerIds.length} Mystery Mode Power Cards
                    </h2>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPowerModal(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/25 bg-[#071844]/65 text-xs font-semibold text-white hover:bg-[#0A225A] cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-4 space-y-3">
                <div className="rounded-xl border border-[#3B82F6]/45 bg-[#092058]/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-sky-100 font-semibold">
                    {isMyDraw && !isEnded
                      ? 'Your Draw Turn: Click any Ready Power Card to activate before or after revealing your Hot Player.'
                      : 'Inspecting Mystery Mode Power Cards (activate on your Draw turn).'}
                  </span>
                  <span className="font-mono text-[11px] text-amber-300 font-bold">
                    {myPowerState.activationHistory.length} Activated This Match
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2.5">
                  {allowedPowerIds
                    .map((pid) => POWER_CARD_BY_ID[pid])
                    .filter((p): p is NonNullable<typeof p> => Boolean(p))
                    .map((pDef) => {
                      const ev = myLiveScore.powerEvals[pDef.id];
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

        {/* CANONICAL SPEC POWER ACTIVATION & WIDESCREEN LEGEND TRADE MODAL */}
        {selectingPowerId && myLiveScore.powerEvals[selectingPowerId] && (() => {
          const rawEval = myLiveScore.powerEvals[selectingPowerId];
          const effectiveEval: PowerCardEvaluation =
            (!isMyDraw || isEnded) && (rawEval.status === 'READY' || rawEval.status === 'SELECTING')
              ? {
                  ...rawEval,
                  status: 'RESTRICTED',
                  disabledReason: isEnded ? 'Match Ended' : 'Available on your Draw turn',
                  progressText: isEnded ? 'Match Ended' : 'Wait for Your Draw Turn',
                }
              : rawEval;
          return (
            <Suspense
              fallback={<PickerModalFallback label="Opening power card" zClass="z-[90]" />}
            >
            <LazySpecPowerActivationModal
              powerId={selectingPowerId}
              evaluation={effectiveEval}
              mode={activeModeDef}
              league={sm.league}
              pitchSlots={sm.myPitchSlots}
              formation={myFormationSpec}
              specialCard={sm.specialCard}
              powerState={myPowerState}
              pitchCards={myCards}
              unavailablePool={matchUnavailablePool}
              onConfirmBonus={handleConfirmBonusPower}
              onConfirmTrade={handleConfirmTradePower}
              onCancel={() => setSelectingPowerId(null)}
            />
            </Suspense>
          );
        })()}

        {/* STAGE 1: SELECTED MODE RULES OVERLAY (Mystery Mode Only) */}
        {preMatchStage === 'RULES' && (
          <MultiplayerModeRulesModal
            modeId="mode-mystery"
            stage="PRE_MATCH"
            league={sm.league}
            playerCount={sm.seatSummaries.length}
            hotPlayerUnlocked={isHotRevealed}
            goldPlusCount={myLiveScore.metrics.goldOrHigherCount}
            teammatesCount={myLiveScore.metrics.specialTeammatesCount}
            squadPoints={mySquadPoints}
            onContinue={() => {
              playCardPlace(settings.soundEnabled);
              setPreMatchStage('FORMATION');
            }}
          />
        )}

        {/* STAGE 2: CENTERED FORMATION DECK REVEAL */}
        {preMatchStage === 'FORMATION' && (() => {
          const myFrm = resolveFormation(sm.myFormationId);
          return (
            <FormationRevealStage
              asOverlay
              league={sm.league}
              modeLabel={activeModeDef.title}
              formation={myFrm}
              revealed={formationRevealed}
              isDrawing={isDrawingFormation}
              deckCount={FORMATIONS.length}
              ctaLabel="KICKOFF"
              onDraw={handleDrawMultiplayerFormation}
              onKickoff={() => {
                playCardPlace(settings.soundEnabled);
                if (sm.specialCard && isHotRevealed) {
                  setPreMatchStage('SPECIAL');
                } else {
                  setPreMatchStage('NONE');
                  setShowMatchIntro(false);
                  setHasEnteredArena(true);
                }
              }}
            />
          );
        })()}

        {/* STAGE 3: HOT PLAYER, RULES & POWER CHART OVERLAY (Shown when unlocked & reopened) */}
        {(preMatchStage === 'SPECIAL' || showMatchIntro) && sm.specialCard && isHotRevealed && (
          <MatchIntroOverlay
            league={sm.league}
            formationCode={resolveFormation(sm.myFormationId).code}
            formationName={resolveFormation(sm.myFormationId).name}
            playerCount={sm.seatSummaries.length}
            specialCard={sm.specialCard}
            activeRules={[activeRuleForIntro]}
            isPracticeMode={false}
            inMatch={hasEnteredArena && preMatchStage !== 'SPECIAL'}
            onKickOff={() => {
              setPreMatchStage('NONE');
              setShowMatchIntro(false);
              setHasEnteredArena(true);
            }}
          />
        )}

        {/* MYSTERY MODE RULES & HIDDEN HOT PLAYER OVERLAY (Before Unlock) */}
        {showMysteryRulesModal && (
          <MultiplayerModeRulesModal
            modeId="mode-mystery"
            stage="IN_MATCH"
            league={sm.league}
            playerCount={sm.seatSummaries.length}
            hotPlayerUnlocked={isHotRevealed}
            goldPlusCount={myLiveScore.metrics.goldOrHigherCount}
            teammatesCount={myLiveScore.metrics.specialTeammatesCount}
            squadPoints={mySquadPoints}
            onContinue={() => setShowMysteryRulesModal(false)}
            onClose={() => setShowMysteryRulesModal(false)}
          />
        )}

        {/* HOT PLAYER UNLOCK REVEAL ANIMATION MODAL */}
        {hotPlayerRevealModalCard && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Hot Player Revealed"
            onClick={() => setHotPlayerRevealModalCard(null)}
            className="sb-modal-backdrop z-[78] bg-[#020A22]/85 backdrop-blur-md"
          >
            <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative z-10 animate-formation-hero w-full max-w-md rounded-3xl border-2 border-amber-300/80 bg-gradient-to-b from-[#0C2566]/95 via-[#051438]/95 to-[#020B24]/98 p-6 text-center space-y-4 shadow-[0_24px_70px_rgba(0,0,0,0.8),0_0_45px_rgba(37,99,235,0.35)]"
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

        {/* SHARED WIDESCREEN VICTORY & RESULTS OVERLAY (100% Single Player Parity + Room Leaderboard) */}
        {isEnded && showResultsModal && (
          <VictoryResultsOverlay
            league={sm.league}
            endedByGameUp={resolvedFinishType !== 'EMPTY_DECK'}
            finishLabel={sm.finishReason ?? 'Match Complete'}
            victoryType={resolvedFinishType}
            modeId={activeModeDef.id}
            modeTitle={activeModeDef.title}
            activatedPowersSummary={myPowerState.activationHistory}
            isPracticeMode={false}
            careerAward={careerXpToast}
            rankingsTable={soccerRankingsTable}
            matchXpDeltas={{}}
            activeRulesCount={1}
            specialCard={sm.specialCard}
            mySeatIndex={sm.mySeatIndex}
            winnerSeatIndex={sm.winnerSeat}
            primaryActionLabel={primaryRematchLabel}
            secondaryActionLabel={room.isHost ? 'Back to Room Lobby' : 'Leave Room'}
            specialCardEarnedOverride={mpSpecialCardEarned}
            roomLeaderboard={room.leaderboard}
            myPlayerId={room.myPlayerId}
            roomName={room.roomName}
            onInspectPitch={(seatIdx) => {
              if (typeof seatIdx === 'number') setInspectedSeatIndex(seatIdx);
              setShowResultsModal(false);
            }}
            onRegame={() => sendWs({ type: 'REMATCH' })}
            onNextMatch={() =>
              room.isHost ? sendWs({ type: 'RETURN_TO_LOBBY' }) : onLeaveRoom()
            }
          />
        )}

        {/* SHARED ROOM MENU MODAL (Soccer uses VictoryResultsOverlay for Results) */}
        {renderMenuAndResultsModals({
          showMenuModal,
          setShowMenuModal,
          showResultsModal: false,
          setShowResultsModal,
          resultsTab,
          setResultsTab,
          room,
          isEnded,
          settings,
          onUpdateSettings,
          onOpenSettings,
          onOpenProfile,
          isOverlayMode: browserFs,
          handleToggleFullscreen,
          handleCopyInvite,
          copiedLink,
          sendWs,
          onLeaveRoom,
          onReturnHome,
          setInspectedSeatIndex,
          activeRuleLabels: [modeShortLabel],
          leagueInfo:
            LEAGUE_HOME_NATION[sm.league as LeagueName]?.label ?? sm.league,
          onOpenRulebook: () => setShowRulebook(true),
          careerXpToast,
        })}

          {showRulebook && <RulebookModal onClose={() => setShowRulebook(false)} />}
        </div>
      </GameViewport>
    );
  }

  /* =========================================================================
   * NBA MULTIPLAYER VIEW
   * ========================================================================= */
  const nm: NbaMatchSnapshot = room.match;
  const isMyDraw = isMyTurn && nm.phase === 'DRAW';
  const isMySwap = isMyTurn && nm.phase === 'SWAP_OR_THROW' && Boolean(nm.myDrawnCard);
  const inspectedRevealedNba =
    isEnded && nm.revealedLineups ? nm.revealedLineups[inspectedSeatIndex] : null;
  const displayedNbaSlots = inspectedRevealedNba ? inspectedRevealedNba.slots : nm.mySlots;
  const displayedCardsNba = NBA_POSITIONS.map((p) => displayedNbaSlots[p]).filter(
    (c): c is NbaPlayerCard => c !== null
  );
  const myNbaCards = NBA_POSITIONS.map((p) => nm.mySlots[p]).filter(
    (c): c is NbaPlayerCard => c !== null
  );
  const inspectedSeatSummary = inspectedRevealedNba
    ? nm.seatSummaries.find((s) => s.seatIndex === inspectedSeatIndex)
    : null;

  const myNbaScore = scoreNbaLineup(nm.mySlots, {
    mode: nm.mode,
    featuredPlayer: nm.featuredPlayer,
    powerBonusPts: nm.myPowerBonusPts,
    usedTeammatePower: nm.myUsedTeammatePower,
    usedChemistryPower: nm.myUsedChemistryPower,
    usedConferencePower: nm.myUsedConferencePower,
    usedEliteMaxPower: nm.myUsedEliteMaxPower,
    usedAllStarPower: nm.myUsedAllStarPower,
    usedLegendTeams: nm.myUsedLegendTeams,
    isCaller: nm.callerSeat === nm.mySeatIndex,
    endedByBuzzerBeater: nm.phase === 'ENDED_BUZZER_BEATER',
  });

  const displayedNbaScore = inspectedRevealedNba
    ? scoreNbaLineup(inspectedRevealedNba.slots, {
        mode: nm.mode,
        featuredPlayer: nm.featuredPlayer,
        powerBonusPts: inspectedSeatSummary?.powerBonusPts ?? 0,
        usedTeammatePower: inspectedSeatSummary?.usedTeammatePower,
        usedChemistryPower: inspectedSeatSummary?.usedChemistryPower,
        usedConferencePower: inspectedSeatSummary?.usedConferencePower,
        usedEliteMaxPower: inspectedSeatSummary?.usedEliteMaxPower,
        usedAllStarPower: inspectedSeatSummary?.usedAllStarPower,
        usedLegendTeams: Array.from(
          { length: inspectedSeatSummary?.usedLegendCount ?? 0 },
          (_, i) => `TEAM_${i}`
        ),
        isCaller: nm.callerSeat === inspectedSeatIndex,
        endedByBuzzerBeater: nm.phase === 'ENDED_BUZZER_BEATER',
      })
    : myNbaScore;

  const myFeaturedTeamCount = myNbaScore.unlocks.featuredTeamCount;
  const nbaUnusedLegendTeams = myNbaScore.unlocks.unusedLegendTeams;
  const eastCount = myNbaCards.filter((c) => c.conference === 'East').length;
  const westCount = myNbaCards.filter((c) => c.conference === 'West').length;
  const displayedEastCount = displayedCardsNba.filter((c) => c.conference === 'East').length;
  const displayedWestCount = displayedCardsNba.filter((c) => c.conference === 'West').length;
  const eliteCount = myNbaScore.unlocks.eliteCount;
  const allStarCount = myNbaScore.allStarCount;

  const nbaTeammateState: NbaPowerCardState = nm.myUsedTeammatePower
    ? 'active'
    : myNbaScore.unlocks.hasTeammateUnlock && isMyTurn
    ? 'ready'
    : 'locked';
  const nbaChemState: NbaPowerCardState = nm.myUsedChemistryPower
    ? 'active'
    : myNbaScore.unlocks.hasChemistryUnlock && isMyTurn
    ? 'ready'
    : 'locked';
  const nbaConfState: NbaPowerCardState = nm.myUsedConferencePower
    ? 'active'
    : nm.mode === 'REGULAR' && myNbaScore.unlocks.hasConferenceUnlock && isMyTurn
    ? 'ready'
    : 'locked';
  const nbaEliteState: NbaPowerCardState = nm.myUsedEliteMaxPower
    ? 'active'
    : myNbaScore.unlocks.hasEliteMaxUnlock && isMyTurn
    ? 'ready'
    : 'locked';
  const nbaAllStarState: NbaPowerCardState = nm.myUsedAllStarPower
    ? 'active'
    : nm.mode === 'ALL_STAR' && myNbaScore.unlocks.hasAllStarUnlock && isMyTurn
    ? 'ready'
    : 'locked';
  const nbaLegState: NbaPowerCardState =
    nbaUnusedLegendTeams.length > 0 && isMyTurn
      ? 'ready'
      : nm.myUsedLegendTeams.length > 0
      ? 'active'
      : 'locked';

  const canCallBuzzer = isMyDraw && nm.turnNumber >= 2 && myNbaScore.canFinishGame;

  const ownedNbaNames = new Set(myNbaCards.map((c) => c.name.trim().toLowerCase()));
  if (nm.myDrawnCard) {
    ownedNbaNames.add(nm.myDrawnCard.name.trim().toLowerCase());
  }
  const availableNbaLegends = getModeLegendsPool(nm.mode).filter(
    (leg) =>
      !ownedNbaNames.has(leg.name.trim().toLowerCase()) &&
      (nbaLegendPosFilter === 'ALL' || leg.positions.includes(nbaLegendPosFilter))
  );

  const renderNbaCourtSlot = (pos: NbaPosition) => {
    const card = displayedNbaSlots[pos];
    const isSelected = !inspectedRevealedNba && nbaRearrangePos === pos;
    const eff = card
      ? getEffectiveNbaCardPoints(card, nm.featuredPlayer)
      : { isFeatured: false, isFeaturedTeammate: false, effectivePoints: 0 };
    const isOut = Boolean(card && !card.positions.includes(pos) && !displayedNbaScore.eliteMaxUsed);

    if (!card) {
      return (
        <div className="sb-nba-card aspect-[5/7] rounded-xl border border-dashed border-white/25 bg-black/40 flex items-center justify-center font-mono text-xs text-white/55">
          {pos}
        </div>
      );
    }

    const canClick = !inspectedRevealedNba && (isMySwap || isMyDraw);

    return (
      <div className="sb-nba-card flex flex-col items-center gap-0.5">
        <span className="font-mono text-[9px] font-extrabold text-white/90 bg-black/65 px-1.5 rounded">
          {pos}
        </span>
        <NbaJerseyTradingCard
          card={card}
          courtSize
          isFeatured={eff.isFeatured}
          isFeaturedTeammate={eff.isFeaturedTeammate}
          isAllStarBoosted={nm.mode === 'ALL_STAR' && card.isAllStar && !card.isClassicLegend}
          isOutOfPosition={isOut}
          isSelected={isSelected}
          highlightSwap={isMySwap}
          actionHint={isMySwap ? 'SUB' : undefined}
          onClick={
            canClick
              ? () => {
                  if (isMySwap) {
                    playCardPlace(settings.soundEnabled);
                    sendWs({ type: 'NBA_SWAP_SLOT', position: pos });
                    setNbaRearrangePos(null);
                  } else if (isMyDraw) {
                    if (!nbaRearrangePos) {
                      setNbaRearrangePos(pos);
                    } else {
                      if (nbaRearrangePos !== pos) {
                        playCardPlace(settings.soundEnabled);
                        sendWs({ type: 'NBA_REARRANGE', fromPos: nbaRearrangePos, toPos: pos });
                      }
                      setNbaRearrangePos(null);
                    }
                  }
                }
              : undefined
          }
        />
      </div>
    );
  };

  return (
    <GameViewport
      backdropImage={RED_BLUE_COURT_BG}
      backdropClass={wrapperBgClass}
      onExitToMenu={onLeaveRoom}
      exitLabel="Leave Match"
    >
      <div className={wrapperClass}>
        {/* Ultra-Slim Single-Row NBA Broadcast Bar: Left Room Info, Right Auto-Fit 5 + Menu Icon */}
        <div
          className={`shrink-0 border-b border-white/15 ${theme.hudBgClass} px-3 py-1 flex items-center justify-between gap-2 flex-nowrap`}
        >
          <div className="flex items-center gap-2 min-w-0 overflow-hidden text-[11px]">
            <span className="font-mono font-bold text-amber-300 bg-amber-950/60 border border-amber-400/40 px-1.5 py-0.5 rounded text-[10px] whitespace-nowrap shrink-0">
              ROOM {room.code}
            </span>
            <span className="font-display text-[13px] font-bold text-white whitespace-nowrap shrink-0">
              NBA · {nm.mode}
            </span>
            <span className="text-white/25 shrink-0">·</span>
            <span className="font-mono font-semibold text-amber-300 tabular-nums whitespace-nowrap shrink-0">
              T{nm.turnNumber}
            </span>
            <span className="text-white/25 shrink-0">·</span>
            <span
              className={`font-mono text-[10.5px] font-bold truncate ${
                isEnded
                  ? 'text-amber-300'
                  : isMyDraw
                  ? 'text-blue-300'
                  : isMySwap
                  ? 'text-sky-300'
                  : 'text-slate-300'
              }`}
            >
              {isEnded
                ? 'FINAL BUZZER'
                : isMyDraw
                ? 'YOUR TURN — DRAW OR REARRANGE'
                : isMySwap
                ? 'YOUR TURN — SUB OR THROW'
                : `Waiting for ${activeSeat?.displayName ?? 'Opponent'}...`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <CanvasInspectToggleButton />
            {!isEnded && !inspectedRevealedNba && (
              <button
                type="button"
                disabled={!isMyTurn}
                onClick={() => {
                  playCardPlace(settings.soundEnabled);
                  sendWs({ type: 'NBA_AUTO_ARRANGE' });
                  setNbaRearrangePos(null);
                }}
                title="Auto-Fit Starting 5 into optimal legal court slots"
                className={`inline-flex items-center gap-1 h-7 px-2.5 text-[10.5px] font-bold rounded-md border whitespace-nowrap shrink-0 ${
                  isMyTurn
                    ? 'border-sky-300/45 bg-sky-500/20 text-sky-100 hover:bg-sky-500/35 cursor-pointer'
                    : 'border-white/10 bg-white/5 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Wand2 className="w-3 h-3" />
                <span>Auto-Fit 5</span>
              </button>
            )}
            <span
              title={wsConnected ? 'Live Connection' : 'Syncing'}
              className={`inline-flex items-center justify-center w-6 h-6 rounded-md ${
                wsConnected ? 'text-sky-300' : 'text-amber-300'
              }`}
            >
              {wsConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            </span>
            <button
              type="button"
              onClick={() => setShowMenuModal(true)}
              title="Room Options (Rulebook, Settings, Profile, Invite, Rematch, Fullscreen, Home)"
              aria-label="Open Room Options Menu"
              className="inline-flex items-center justify-center w-8 h-7 rounded-md border border-white/25 bg-white/10 text-white hover:bg-white/20 cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </div>

      {/* Seat Strip */}
      <div className={`shrink-0 border-b border-white/10 ${theme.stripBgClass} px-2 sm:px-3 py-0.5`}>
        <div className="flex items-center gap-1.5 sb-scroll-strip">
          {nm.seatSummaries.map((s) => {
            const isMe = s.seatIndex === nm.mySeatIndex;
            const isActive = !isEnded && s.seatIndex === nm.activeSeatIndex;
            const isInspected = isEnded && inspectedSeatIndex === s.seatIndex;
            return (
              <button
                key={s.seatIndex}
                type="button"
                disabled={!isEnded}
                onClick={() => isEnded && setInspectedSeatIndex(s.seatIndex)}
                className={`rounded-md border px-2 py-0.5 flex items-center justify-between gap-2 text-left transition-colors shrink-0 ${
                  isInspected
                    ? 'border-amber-400 bg-amber-950/55 cursor-pointer'
                    : isActive
                    ? 'border-[#E11D38] bg-[#C8102E]/70'
                    : isMe
                    ? 'border-sky-400/50 bg-sky-950/30'
                    : 'border-white/15 bg-black/25'
                } ${isEnded ? 'cursor-pointer hover:border-white/40' : 'cursor-default'}`}
              >
                <span className="text-[11px] font-bold text-white whitespace-nowrap flex items-center gap-1.5">
                  <User className="w-3 h-3 text-blue-300 shrink-0" aria-hidden="true" />
                  {formatManagerLabel(s.displayName, isMe)}
                </span>
                {(isMe || isEnded) && (
                  <span className="font-mono text-[10px] font-bold text-amber-200 tabular-nums shrink-0">
                    {s.liveScore}P
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {serverError && (
        <div className="shrink-0 bg-rose-950/90 border-b border-rose-400/50 px-4 py-1.5 text-xs text-rose-100 flex items-center justify-between gap-2">
          <span>{serverError}</span>
          <button type="button" onClick={onDismissError} className="p-0.5 hover:bg-white/10 rounded cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Court + Right NBA Dock */}
      <div className="sb-arena-workspace">
        <div className="sb-nba-court-stage lg:col-span-8 p-2 sm:p-2.5 relative lg:h-full overflow-hidden bg-[#0F244D] border-b lg:border-b-0 lg:border-r border-sky-300/25 flex flex-col">
          <img
            src={RED_BLUE_COURT_BG}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover brightness-[0.98] contrast-[1.05]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/20 via-transparent to-slate-950/35"
          />

          {/* Top-Left NBA Score HUD (Locked 1920x1080 Floating Rail) */}
          <div className="z-20 block absolute top-3 left-3 w-[238px]">
            <div className="rounded-lg border border-sky-300/30 bg-slate-900/75 backdrop-blur-md px-3 py-2 space-y-1">
              <div className="flex items-center justify-between gap-1 font-mono text-[10px] uppercase text-sky-300 font-bold">
                <span>Starting 5</span>
                <span className={displayedNbaScore.isLegalLineup || displayedNbaScore.eliteMaxUsed ? 'text-sky-300' : 'text-amber-300'}>
                  {displayedNbaScore.legalPositionCount}/5 Legal
                </span>
              </div>
              <div className="font-display text-xl font-extrabold text-amber-300 tabular-nums leading-tight">
                {displayedNbaScore.totalScore}{' '}
                <span className="text-[10px] text-amber-200">PTS</span>
              </div>
              <div className="text-[10px] text-slate-200">
                East: {displayedEastCount} · West: {displayedWestCount}
              </div>
              {displayedNbaScore.featuredMultiplierBonus > 0 && (
                <div className="font-mono text-[9.5px] text-sky-300 tabular-nums">
                  +{displayedNbaScore.featuredMultiplierBonus}P featured 2X
                </div>
              )}
              {displayedNbaScore.allStarModeBonus > 0 && (
                <div className="font-mono text-[9.5px] text-amber-300 tabular-nums">
                  +{displayedNbaScore.allStarModeBonus}P All-Star ({displayedNbaScore.allStarCount})
                </div>
              )}
              {displayedNbaScore.conferenceSynergyBonus > 0 && (
                <div className="font-mono text-[9.5px] text-blue-300 tabular-nums">
                  +{displayedNbaScore.conferenceSynergyBonus}P conf 4/5
                </div>
              )}
              {displayedNbaScore.powerCardBonus > 0 && (
                <div className="font-mono text-[9.5px] text-sky-300 tabular-nums">
                  +{displayedNbaScore.powerCardBonus}P powers
                </div>
              )}
            </div>
          </div>

          {/* Top-Right Featured NBA Player (Always Visible Inside 1920x1080 Canvas) */}
          {nm.featuredPlayer && (
            <div className="flex flex-col items-center gap-1 absolute top-3 right-3 z-20 sb-special-card">
              <div className="font-mono text-[8.5px] font-extrabold tracking-wider text-amber-300 bg-black/75 border border-amber-400/50 px-1.5 py-0.5 rounded uppercase whitespace-nowrap">
                Featured · 2X
              </div>
              <NbaJerseyTradingCard
                card={nm.featuredPlayer}
                courtSize
                isFeatured
                isAllStarBoosted={
                  nm.mode === 'ALL_STAR' && nm.featuredPlayer.isAllStar && !nm.featuredPlayer.isClassicLegend
                }
                onClick={() => setShowNbaFeaturedModal(true)}
              />
            </div>
          )}

          {/* Centered Court 5-Position Grid — Locked 1920x1080 Coordinates */}
          <div className="sb-nba-court-grid relative z-10 flex-1 w-full">
            <div className="absolute left-1/2 top-[19%] -translate-x-1/2 -translate-y-1/2">
              {renderNbaCourtSlot('PG')}
            </div>
            <div className="absolute left-[31%] top-[48%] -translate-x-1/2 -translate-y-1/2">
              {renderNbaCourtSlot('SF')}
            </div>
            <div className="absolute left-[69%] top-[48%] -translate-x-1/2 -translate-y-1/2">
              {renderNbaCourtSlot('SG')}
            </div>
            <div className="absolute left-[40%] top-[78%] -translate-x-1/2 -translate-y-1/2">
              {renderNbaCourtSlot('PF')}
            </div>
            <div className="absolute left-[60%] top-[78%] -translate-x-1/2 -translate-y-1/2">
              {renderNbaCourtSlot('C')}
            </div>
          </div>
        </div>

        {/* RIGHT: NBA COMMAND DOCK */}
        <div className="sb-dock-stage col-span-4 relative bg-gradient-to-b from-[#132952] via-[#102042] to-[#2B101D] p-2.5 flex flex-col justify-between gap-1.5 h-full min-h-0 overflow-hidden">
          <img
            src="/src/assets/images/sport_nba_court_1797046765710.jpg"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-28 saturate-125"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(56,189,248,0.22),_transparent_52%),radial-gradient(circle_at_bottom_left,_rgba(244,63,94,0.18),_transparent_52%)]"
          />
          <div className="relative z-10 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-sky-300/30 bg-slate-900/55 backdrop-blur-md p-2 flex flex-col justify-between gap-1.5 shadow-lg">
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-mono text-[10px] font-bold text-sky-300 uppercase">
                  {nm.myDrawnCard ? 'Drawn Card' : 'NBA Deck'}
                </span>
                {isMySwap && nm.myDrawnCard ? (
                  <button
                    type="button"
                    disabled={nm.pickedFromDiscardId === nm.myDrawnCard.id}
                    onClick={() => {
                      playCardDiscard(settings.soundEnabled);
                      sendWs({ type: 'NBA_THROW_DRAWN' });
                    }}
                    className={`h-7 px-2.5 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                      nm.pickedFromDiscardId === nm.myDrawnCard.id
                        ? 'bg-white/10 text-white/40 cursor-not-allowed'
                        : 'bg-rose-600 text-white hover:bg-rose-500'
                    }`}
                  >
                    {nm.pickedFromDiscardId === nm.myDrawnCard.id ? 'Must Swap' : 'Throw'}
                  </button>
                ) : (
                  <span className="font-mono text-[10px] text-amber-300 font-bold">
                    {nm.deckCount} left
                  </span>
                )}
              </div>

              <div className="sb-drawn-card">
                {nm.myDrawnCard ? (
                  <NbaJerseyTradingCard
                    card={nm.myDrawnCard}
                    compact
                    isFeatured={getEffectiveNbaCardPoints(nm.myDrawnCard, nm.featuredPlayer).isFeatured}
                    isFeaturedTeammate={
                      getEffectiveNbaCardPoints(nm.myDrawnCard, nm.featuredPlayer).isFeaturedTeammate
                    }
                    isAllStarBoosted={
                      nm.mode === 'ALL_STAR' &&
                      nm.myDrawnCard.isAllStar &&
                      !nm.myDrawnCard.isClassicLegend
                    }
                  />
                ) : (
                  <NbaDeckCardBack
                    count={nm.deckCount}
                    title="NBA DECK"
                    subtitle={nm.mode}
                    footerText={isMyDraw ? 'DRAW CARD' : 'WAIT'}
                    stackDepth
                    interactive={isMyDraw}
                    disabled={!isMyDraw}
                    dimmed={!isMyDraw}
                    glow={isMyDraw}
                    onClick={() => {
                      playCardDraw(settings.soundEnabled);
                      sendWs({ type: 'NBA_DRAW' });
                    }}
                  />
                )}
              </div>
            </div>

            <div
              className={`rounded-xl border p-2 flex flex-col justify-between gap-1.5 ${
                isMyDraw && nm.topDiscard
                  ? 'border-amber-400/70 bg-amber-950/20'
                  : 'border-red-400/25 bg-black/40'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span
                  className={`font-mono text-[10px] font-bold uppercase ${
                    isMyDraw && nm.topDiscard ? 'text-amber-300' : 'text-slate-400'
                  }`}
                >
                  Discard ({nm.discardCount})
                </span>
                {isMyDraw && nm.topDiscard && (
                  <button
                    type="button"
                    onClick={() => {
                      playCardDraw(settings.soundEnabled);
                      sendWs({ type: 'NBA_TAKE_DISCARD' });
                    }}
                    className="h-7 px-2.5 rounded-md bg-amber-400 text-slate-950 text-[11px] font-extrabold hover:bg-amber-300 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Pick
                  </button>
                )}
              </div>

              <div className="sb-drawn-card">
                {nm.topDiscard ? (
                  <NbaJerseyTradingCard
                    card={nm.topDiscard}
                    compact
                    highlightDiscardPick={isMyDraw}
                    isFeatured={getEffectiveNbaCardPoints(nm.topDiscard, nm.featuredPlayer).isFeatured}
                    isFeaturedTeammate={
                      getEffectiveNbaCardPoints(nm.topDiscard, nm.featuredPlayer).isFeaturedTeammate
                    }
                    isAllStarBoosted={
                      nm.mode === 'ALL_STAR' &&
                      nm.topDiscard.isAllStar &&
                      !nm.topDiscard.isClassicLegend
                    }
                    onClick={
                      isMyDraw
                        ? () => {
                            playCardDraw(settings.soundEnabled);
                            sendWs({ type: 'NBA_TAKE_DISCARD' });
                          }
                        : undefined
                    }
                  />
                ) : (
                  <div className="aspect-[5/7] flex items-center justify-center text-xs text-slate-500 font-mono">
                    Empty
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* NBA Power Cards */}
          <div className="relative z-10 rounded-xl border border-white/15 bg-black/35 p-2 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className="font-display text-xs font-bold text-white">NBA Power Cards</span>
              <span className="text-amber-300 font-bold">+{nm.myPowerBonusPts} PTS Bonus</span>
            </div>
            <div
              className={`grid gap-1.5 ${
                nm.mode === 'EAST' || nm.mode === 'WEST'
                  ? 'grid-cols-2 min-[380px]:grid-cols-4'
                  : 'grid-cols-3 min-[420px]:grid-cols-5'
              }`}
            >
              {nm.mode === 'ALL_STAR' && (
                <NbaPowerTradingCard
                  kind="ALL_STAR"
                  state={nbaAllStarState}
                  statusSublabel={nm.myUsedAllStarPower ? '+10 ACTIVE' : `${allStarCount}/3 STARS`}
                  onClick={
                    nbaAllStarState === 'ready'
                      ? () => sendWs({ type: 'NBA_POWER', powerKind: 'ALL_STAR' })
                      : undefined
                  }
                />
              )}
              <NbaPowerTradingCard
                kind="TEAMMATE"
                state={nbaTeammateState}
                statusSublabel={nm.myUsedTeammatePower ? '+10 ACTIVE' : `${myFeaturedTeamCount}/1 TEAM`}
                onClick={
                  nbaTeammateState === 'ready'
                    ? () => sendWs({ type: 'NBA_POWER', powerKind: 'TEAMMATE' })
                    : undefined
                }
              />
              <NbaPowerTradingCard
                kind="CHEMISTRY"
                state={nbaChemState}
                statusSublabel={nm.myUsedChemistryPower ? '+20 ACTIVE' : '3 SAME TEAM'}
                onClick={
                  nbaChemState === 'ready'
                    ? () => sendWs({ type: 'NBA_POWER', powerKind: 'CHEMISTRY' })
                    : undefined
                }
              />
              {nm.mode === 'REGULAR' && (
                <NbaPowerTradingCard
                  kind="CONFERENCE"
                  state={nbaConfState}
                  statusSublabel={
                    nm.myUsedConferencePower ? '+10 ACTIVE' : `${Math.max(eastCount, westCount)}/4 CONF`
                  }
                  onClick={
                    nbaConfState === 'ready'
                      ? () => sendWs({ type: 'NBA_POWER', powerKind: 'CONFERENCE' })
                      : undefined
                  }
                />
              )}
              <NbaPowerTradingCard
                kind="ELITE_MAX"
                state={nbaEliteState}
                statusSublabel={nm.myUsedEliteMaxPower ? '+10 WAIVED' : `${eliteCount}/3 ELITE`}
                onClick={
                  nbaEliteState === 'ready'
                    ? () => sendWs({ type: 'NBA_POWER', powerKind: 'ELITE_MAX' })
                    : undefined
                }
              />
              <NbaPowerTradingCard
                kind={'LEGENDARY' as NbaPowerCardKind}
                state={nbaLegState}
                statusSublabel={
                  nbaUnusedLegendTeams.length > 0
                    ? 'TRADE READY'
                    : `${nm.myUsedLegendTeams.length} SIGNED`
                }
                onClick={
                  nbaLegState === 'ready' ? () => setNbaLegendModal(true) : undefined
                }
              />
            </div>
          </div>

          <div className="space-y-1.5">
            {isEnded ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => sendWs({ type: 'REMATCH' })}
                  className={`h-10 sm:h-11 px-4 rounded-xl font-display text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
                    room.isHost || room.rematchVotes.includes(room.mySeatIndex)
                      ? 'bg-gradient-to-b from-[#E11D38] to-[#B10E27] text-white hover:brightness-110'
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  <span>
                    {room.isHost
                      ? `Rematch${room.rematchVotes.length > 0 ? ` (${room.rematchVotes.length})` : ''}`
                      : room.rematchVotes.includes(room.mySeatIndex)
                      ? 'Rematch Ready'
                      : 'Rematch'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowResultsModal(true)}
                  className="h-10 sm:h-11 px-4 rounded-xl bg-amber-400 text-slate-950 font-display text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 hover:bg-amber-300 cursor-pointer whitespace-nowrap"
                >
                  <Trophy className="w-4 h-4 shrink-0" />
                  <span>Results</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={!canCallBuzzer}
                onClick={() => sendWs({ type: 'NBA_CALL_BUZZER' })}
                className={`w-full h-10 sm:h-11 px-4 rounded-xl font-display text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-all whitespace-nowrap ${
                  canCallBuzzer
                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.45)] cursor-pointer'
                    : 'bg-white/10 text-slate-400 cursor-not-allowed'
                }`}
              >
                {canCallBuzzer ? <Flame className="w-4 h-4 shrink-0" /> : <Lock className="w-4 h-4 shrink-0" />}
                <span className="truncate">
                  {!myNbaScore.isLegalLineup &&
                  !myNbaScore.eliteMaxUsed &&
                  !myNbaScore.hasRequiredPowerUnlock
                    ? nm.mode === 'ALL_STAR'
                      ? `Final Buzzer · Need Legal 5/5 + 3 All-Stars (${myNbaScore.allStarCount}/3)`
                      : `Final Buzzer · Need Legal 5/5 + 2 Power Cards (${myNbaScore.glowingPowerCount}/2)`
                    : !myNbaScore.hasRequiredPowerUnlock
                    ? nm.mode === 'ALL_STAR'
                      ? `Final Buzzer · Unlock All-Stars (${myNbaScore.allStarCount}/3 All-Stars)`
                      : `Final Buzzer · Unlock 2 Power Cards (${myNbaScore.glowingPowerCount}/2)`
                    : !myNbaScore.isLegalLineup && !myNbaScore.eliteMaxUsed
                    ? `Final Buzzer · Need Legal 5/5 (${myNbaScore.legalPositionCount}/5) or EliteMax`
                    : nm.turnNumber < 2
                    ? `Final Buzzer Opens Turn 2+ (Now T${nm.turnNumber})`
                    : 'Call Final Buzzer (+15 PTS)'}
                </span>
              </button>
            )}

            <div className="rounded-lg border border-white/10 bg-black/45 px-2.5 py-1.5 text-[10.5px] font-mono text-slate-300 truncate">
              {nm.logs[0] ?? 'Match in progress...'}
            </div>
          </div>
        </div>
      </div>

      {/* NBA LEGEND TRADE MODAL (Full Canonical Pool + Position Filter + Owned Duplicate Guard) */}
      {nbaLegendModal && (
        <div role="dialog" aria-modal="true" className="sb-modal-backdrop z-[75] bg-[#020A22]/85 backdrop-blur-md">
          <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
          <div className="relative z-10 sb-modal-panel-75 rounded-2xl border border-amber-400/40 bg-[#081224]/95 text-white shadow-2xl">
            <div className="shrink-0 flex items-center justify-between border-b border-white/10 px-4 sm:px-5 py-2.5 bg-[#050C18]">
              <div>
                <div className="font-mono text-[10.5px] text-amber-300 font-bold">
                  LEGENDARY POWER CARD · RETIRED NBA LEGENDS ONLY (10 PTS)
                </div>
                <h3 className="font-display text-base sm:text-lg font-extrabold text-white leading-tight">
                  {pendingNbaLegend
                    ? `Select Starting 5 Spot for ${pendingNbaLegend.name}`
                    : `Sign a Retired NBA Legend (${nbaUnusedLegendTeams.join(', ')})`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNbaLegendModal(false);
                  setPendingNbaLegend(null);
                  setNbaLegendPosFilter('ALL');
                }}
                className="p-2 rounded-lg border border-white/15 bg-white/5 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-4">
              {!pendingNbaLegend ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['ALL', ...NBA_POSITIONS] as const).map((pos) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => setNbaLegendPosFilter(pos)}
                        className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold cursor-pointer transition-colors ${
                          nbaLegendPosFilter === pos
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-white/10 text-slate-200 hover:bg-white/20'
                        }`}
                      >
                        {pos}
                      </button>
                    ))}
                  </div>

                  {availableNbaLegends.length > 0 ? (
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                      {availableNbaLegends.map((leg) => (
                        <div key={leg.id} className="max-w-[120px] w-full mx-auto">
                          <NbaJerseyTradingCard
                            card={leg}
                            compact
                            onClick={() => setPendingNbaLegend(leg)}
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-white/10 bg-black/25 p-6 text-center text-xs text-slate-300">
                      No available {nbaLegendPosFilter} Legends left. Choose another position tab above.
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                    {NBA_POSITIONS.map((pos) => {
                      const slotCard = nm.mySlots[pos];
                      if (!slotCard) return null;
                      return (
                        <div key={pos} className="space-y-1 max-w-[128px] w-full mx-auto">
                          <div className="text-center font-mono text-[10px] font-bold text-amber-300">
                            Replace {pos}
                          </div>
                          <NbaJerseyTradingCard
                            card={slotCard}
                            courtSize
                            highlightSwap
                            isAllStarBoosted={
                              nm.mode === 'ALL_STAR' && slotCard.isAllStar && !slotCard.isClassicLegend
                            }
                            actionHint={`SIGN ${pos}`}
                            onClick={() => {
                              playCardPlace(settings.soundEnabled);
                              sendWs({
                                type: 'NBA_LEGEND_TRADE',
                                legendId: pendingNbaLegend.id,
                                position: pos,
                              });
                              setPendingNbaLegend(null);
                              setNbaLegendModal(false);
                              setNbaLegendPosFilter('ALL');
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingNbaLegend(null)}
                    className="text-xs font-mono text-slate-300 hover:text-white underline cursor-pointer"
                  >
                    ← Back to Legend Selection
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* NBA FEATURED PLAYER SPOTLIGHT MODAL */}
      {showNbaFeaturedModal && nm.featuredPlayer && (
        <div role="dialog" aria-modal="true" className="sb-modal-backdrop z-[75] bg-[#020A22]/85 backdrop-blur-md">
          <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
          <div className="relative z-10 sb-modal-panel max-w-sm rounded-2xl border border-amber-400/50 bg-[#081224]/95 text-white p-4 space-y-3 shadow-2xl text-center overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-amber-300">
                <Star className="w-4 h-4 fill-current" />
                <span>FEATURED PLAYER · 2X TEAMMATES</span>
              </div>
              <button
                type="button"
                onClick={() => setShowNbaFeaturedModal(false)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-w-[154px] mx-auto">
              <NbaJerseyTradingCard
                card={nm.featuredPlayer}
                isFeatured
                isAllStarBoosted={
                  nm.mode === 'ALL_STAR' && nm.featuredPlayer.isAllStar && !nm.featuredPlayer.isClassicLegend
                }
              />
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Every <span className="font-bold text-amber-300">{nm.featuredPlayer.team}</span> teammate in
              your Starting 5 scores <span className="font-bold text-white">2X points</span>! Sign
              at least one to unlock the <span className="font-bold text-sky-300">Teammate Power Card (+10 PTS)</span>.
            </p>
          </div>
        </div>
      )}

      {renderMenuAndResultsModals({
        showMenuModal,
        setShowMenuModal,
        showResultsModal,
        setShowResultsModal,
        resultsTab,
        setResultsTab,
        room,
        isEnded,
        settings,
        onUpdateSettings,
        onOpenSettings,
        onOpenProfile,
        isOverlayMode: browserFs,
        handleToggleFullscreen,
        handleCopyInvite,
        copiedLink,
        sendWs,
        onLeaveRoom,
        onReturnHome,
        setInspectedSeatIndex,
        activeRuleLabels: [`NBA ${nm.mode} Mode`],
        leagueInfo: 'NBA Starting 5',
        onOpenRulebook: () => setShowRulebook(true),
        careerXpToast,
      })}

        {showRulebook && <RulebookModal onClose={() => setShowRulebook(false)} />}
      </div>
    </GameViewport>
  );
};

function renderMenuAndResultsModals(params: {
  showMenuModal: boolean;
  setShowMenuModal: (v: boolean) => void;
  showResultsModal: boolean;
  setShowResultsModal: (v: boolean) => void;
  resultsTab: 'match' | 'leaderboard';
  setResultsTab: (v: 'match' | 'leaderboard') => void;
  room: MultiplayerRoomSnapshot;
  isEnded: boolean;
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onOpenSettings: () => void;
  onOpenProfile: () => void;
  isOverlayMode: boolean;
  handleToggleFullscreen: () => void;
  handleCopyInvite: () => void;
  copiedLink: boolean;
  sendWs: (msg: ClientWsMessage) => void;
  onLeaveRoom: () => void;
  onReturnHome: () => void;
  setInspectedSeatIndex: (idx: number) => void;
  activeRuleLabels: string[];
  leagueInfo: string;
  onOpenRulebook?: () => void;
  careerXpToast?: { xpEarned: number; breakdown: string; totalXp: number; rankTitle: string } | null;
}) {
  const {
    showMenuModal,
    setShowMenuModal,
    showResultsModal,
    setShowResultsModal,
    resultsTab,
    setResultsTab,
    room,
    isEnded,
    settings,
    onUpdateSettings,
    onOpenSettings,
    onOpenProfile,
    isOverlayMode,
    handleToggleFullscreen,
    handleCopyInvite,
    copiedLink,
    sendWs,
    onLeaveRoom,
    onReturnHome,
    setInspectedSeatIndex,
    activeRuleLabels,
    leagueInfo,
    onOpenRulebook,
    careerXpToast,
  } = params;

  const rankedSeats = room.match
    ? [...room.match.seatSummaries].sort((a, b) => b.liveScore - a.liveScore)
    : [];
  const myRematchVoted = room.rematchVotes.includes(room.mySeatIndex);

  return (
    <>
      {/* THREE-BAR ROOM MENU MODAL */}
      {showMenuModal && (
        <div className="sb-modal-backdrop z-[80] bg-[#020A22]/85 backdrop-blur-md">
          <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
          <div className="relative z-10 sb-modal-panel max-w-md overflow-y-auto rounded-2xl border border-blue-400/35 bg-[#051438]/95 p-4 sm:p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="min-w-0">
                <h3 className="font-display text-lg font-extrabold text-white truncate">
                  {room.roomName} · {room.code}
                </h3>
                <p className="text-xs text-slate-300 truncate">
                  Match #{room.matchNumber || 1} · {activeRuleLabels.join(' · ')} · {leagueInfo}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMenuModal(false)}
                className="p-2 rounded-lg border border-white/15 bg-white/5 text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {onOpenRulebook && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMenuModal(false);
                    onOpenRulebook();
                  }}
                  className="w-full py-2.5 px-4 rounded-xl border border-sky-400/40 bg-sky-500/15 text-sky-200 text-xs font-bold flex items-center justify-center gap-2 hover:bg-sky-500/25 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Open Official Rulebook</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleCopyInvite}
                className="w-full py-2.5 px-4 rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-200 text-xs font-bold flex items-center justify-center gap-2 hover:bg-amber-500/25 cursor-pointer"
              >
                {copiedLink ? <Check className="w-4 h-4 text-blue-300" /> : <Copy className="w-4 h-4" />}
                <span>{copiedLink ? 'Invite Link Copied!' : `Copy Invite Link (?room=${room.code})`}</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowMenuModal(false);
                    onOpenProfile();
                  }}
                  className="py-2.5 px-3 rounded-xl border border-amber-300/35 bg-amber-400/10 text-xs font-bold text-amber-100 flex items-center justify-center gap-2 hover:bg-amber-400/20 cursor-pointer"
                >
                  <User className="w-4 h-4 text-amber-300" />
                  <span>Profile</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  className="py-2.5 px-3 rounded-xl border border-blue-400/40 bg-blue-600/20 text-xs font-bold text-blue-200 flex items-center justify-center gap-2 hover:bg-blue-600/30 cursor-pointer"
                >
                  {isOverlayMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  <span>{isOverlayMode ? 'Exit Fullscreen' : 'Fullscreen'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                  className="py-2.5 px-3 rounded-xl border border-white/15 bg-white/5 text-xs font-bold text-white flex items-center justify-center gap-2 hover:bg-white/10 cursor-pointer"
                >
                  {settings.soundEnabled ? <Volume2 className="w-4 h-4 text-blue-300" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
                  <span>{settings.soundEnabled ? 'SFX On' : 'SFX Muted'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMenuModal(false);
                    onOpenSettings();
                  }}
                  className="py-2.5 px-3 rounded-xl border border-white/15 bg-white/5 text-xs font-bold text-white flex items-center justify-center gap-2 hover:bg-white/10 cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-sky-300" />
                  <span>Settings</span>
                </button>
              </div>

              {isEnded && room.isHost && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMenuModal(false);
                    sendWs({ type: 'REMATCH' });
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-400 text-slate-950 font-display text-xs font-extrabold flex items-center justify-center gap-2 hover:bg-amber-300 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Instant Rematch</span>
                </button>
              )}

              {room.isHost && isDevUiEnabled() && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMenuModal(false);
                    sendWs({ type: 'RETURN_TO_LOBBY' });
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 border border-blue-400/50 text-white font-display text-xs font-extrabold flex items-center justify-center gap-2 hover:bg-blue-500 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Return Room to Lobby</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowMenuModal(false);
                    onLeaveRoom();
                  }}
                  className="py-2.5 px-3 rounded-xl border border-rose-400/40 bg-rose-950/40 text-rose-200 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-rose-900/50 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Leave Room</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMenuModal(false);
                    onReturnHome();
                  }}
                  className="py-2.5 px-3 rounded-xl border border-white/15 bg-white/5 text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-white/10 cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>Home</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* POST-MATCH RESULTS, ROOM LEADERBOARD & REMATCH MODAL */}
      {isEnded && showResultsModal && room.match && (
        <div className="sb-modal-backdrop z-[78] bg-[#020A22]/85 backdrop-blur-md">
          <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
          <div className="relative z-10 sb-modal-panel max-w-2xl overflow-y-auto rounded-2xl border border-blue-400/40 bg-[#051438]/95 p-4 sm:p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Trophy className="w-6 h-6 text-amber-300 shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-display text-xl font-extrabold text-white truncate">
                    {room.match.winnerSeat === room.mySeatIndex
                      ? 'Victory! You Won the Match'
                      : `${
                          rankedSeats[0]?.displayName ?? 'Opponent'
                        } Wins Match #${room.matchNumber || 1}`}
                  </h3>
                  <p className="text-xs text-slate-300 truncate">
                    {room.roomName} ·{' '}
                    {room.match.kind === 'soccer' && room.match.finishReason
                      ? `${room.match.finishReason} · Click Inspect to view any XI.`
                      : 'All opponent squads revealed — click Inspect to view any lineup.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowResultsModal(false)}
                className="p-2 rounded-lg border border-white/15 bg-white/5 text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Segmented Tab Switcher: Match Results | Room Leaderboard */}
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-blue-400/25 bg-[#020B24]/65 p-1">
              <button
                type="button"
                onClick={() => setResultsTab('match')}
                className={`h-9 rounded-lg font-display text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  resultsTab === 'match'
                    ? 'bg-gradient-to-b from-[#E11D38] to-[#B10E27] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                <span>Match #{room.matchNumber || 1} Results</span>
              </button>
              <button
                type="button"
                onClick={() => setResultsTab('leaderboard')}
                className={`h-9 rounded-lg font-display text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  resultsTab === 'leaderboard'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Trophy className="w-3.5 h-3.5 shrink-0" />
                <span>Room Leaderboard</span>
              </button>
            </div>

            {resultsTab === 'match' ? (
              <>
                {careerXpToast && (
                  <div className="rounded-xl border border-blue-400/45 bg-blue-950/55 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <Award className="w-4 h-4 text-amber-300 shrink-0" />
                      <div>
                        <span className="font-bold text-white">+{careerXpToast.xpEarned} Career XP Earned</span>
                        <span className="text-slate-300 ml-2 font-mono text-[11px]">({careerXpToast.breakdown})</span>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                      {careerXpToast.rankTitle} · {careerXpToast.totalXp.toLocaleString()} XP
                    </span>
                  </div>
                )}

                <div className="space-y-2">
                  {rankedSeats.map((s, idx) => {
                    const isWinner = s.seatIndex === room.match!.winnerSeat;
                    const isMe = s.seatIndex === room.mySeatIndex;
                    const revealedBd =
                      room.match!.kind === 'soccer'
                        ? room.match!.revealedSquads?.[s.seatIndex]?.scoreBreakdown
                        : null;
                    return (
                      <div
                        key={s.seatIndex}
                        className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 ${
                          isWinner
                            ? 'border-amber-400 bg-amber-950/40'
                            : 'border-white/15 bg-black/40'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-mono text-sm font-black text-amber-300 w-5">
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                              <span>{formatManagerLabel(s.displayName, isMe)}</span>
                              {s.isBot && <Bot className="w-3.5 h-3.5 text-sky-300" />}
                              {isWinner && <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                            </div>
                            <div className="font-mono text-[10.5px] text-slate-300 truncate">
                              {s.formationCode} ·{' '}
                              {s.objectivesPassed ?? s.xpEligible
                                ? 'Objectives Cleared'
                                : s.objectivesTotalCount
                                ? `Obj ${s.objectivesCompletedCount ?? 0}/${s.objectivesTotalCount}`
                                : 'Penalty Applied'}
                              {revealedBd && (
                                <span className="text-slate-400">
                                  {' '}· Base {revealedBd.basePoints}
                                  {(revealedBd.teammateBonusPoints ?? 0) > 0
                                    ? ` + TM ${revealedBd.teammateBonusPoints}`
                                    : ''}
                                  {revealedBd.powerBonusPts > 0
                                    ? ` + Pwr ${revealedBd.powerBonusPts}`
                                    : ''}
                                  {revealedBd.finishBonus > 0
                                    ? ` + Win ${revealedBd.finishBonus}`
                                    : ''}
                                  {revealedBd.ruleAdjustment < 0
                                    ? ` ${revealedBd.ruleAdjustment}`
                                    : ''}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-display text-lg font-black text-amber-300 tabular-nums">
                            {s.liveScore}P
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setInspectedSeatIndex(s.seatIndex);
                              setShowResultsModal(false);
                            }}
                            className="px-2.5 py-1 rounded-lg border border-white/20 bg-white/10 text-[11px] font-bold text-white hover:bg-white/20 cursor-pointer"
                          >
                            Inspect
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono text-slate-300 px-1">
                  <span className="text-blue-300 font-semibold">{room.roomName}</span>
                  <span className="tabular-nums">
                    {room.matchNumber} {room.matchNumber === 1 ? 'Match' : 'Matches'} Played
                  </span>
                </div>
                {room.leaderboard.map((entry, idx) => {
                  const isMe = entry.playerId === room.myPlayerId;
                  return (
                    <div
                      key={entry.playerId}
                      className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 ${
                        idx === 0
                          ? 'border-amber-400 bg-amber-950/35'
                          : isMe
                          ? 'border-blue-400/55 bg-blue-950/40'
                          : 'border-white/15 bg-black/40'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono text-sm font-black text-amber-300 w-5 tabular-nums">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                            {entry.isHost && <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                            <span>{formatManagerLabel(entry.displayName, isMe)}</span>
                            {entry.isBot && <Bot className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
                          </div>
                          <div className="font-mono text-[10.5px] text-slate-300 tabular-nums">
                            {entry.wins} {entry.wins === 1 ? 'Win' : 'Wins'} · {entry.matchesPlayed} MP · Best {entry.bestScore}P · Last {entry.lastScore}P
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-display text-lg font-black text-amber-300 tabular-nums">
                          {entry.totalPoints}P
                        </div>
                        <div className="font-mono text-[10px] text-slate-400">
                          Total
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={onLeaveRoom}
                className="px-4 py-2.5 rounded-xl border border-white/15 bg-white/5 text-xs font-bold text-slate-200 hover:bg-white/10 cursor-pointer"
              >
                Leave Room
              </button>
              <div className="flex flex-wrap items-center gap-2 ml-auto">
                {room.isHost ? (
                  <>
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'RETURN_TO_LOBBY' })}
                      className="px-4 py-2.5 rounded-xl border border-blue-400/40 bg-blue-600/20 text-blue-200 font-display text-xs font-bold flex items-center gap-1.5 hover:bg-blue-600/30 cursor-pointer"
                    >
                      <Users className="w-4 h-4" />
                      <span>Lobby</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'REMATCH' })}
                      className="px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-display text-xs font-extrabold flex items-center gap-1.5 hover:bg-amber-300 cursor-pointer shadow-lg"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>
                        Rematch{room.rematchVotes.length > 0 ? ` (${room.rematchVotes.length} Ready)` : ''}
                      </span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => sendWs({ type: 'REMATCH' })}
                    className={`px-5 py-2.5 rounded-xl font-display text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                      myRematchVoted
                        ? 'bg-blue-600 text-white hover:bg-blue-500'
                        : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                    }`}
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{myRematchVoted ? 'Ready for Rematch' : 'Vote Rematch'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
