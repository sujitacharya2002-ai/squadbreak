import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { CricketGround } from './CricketPitch';
import { FormationRevealStage } from './FormationRevealStage';
import { fitsOverseasLimit, canEnterSquad, hasPlaceForPlayer } from '../data/cricketMatch';
import { MatchSport, useIsCricket, usePositionLabel, useTeamWord } from './MatchSport';
import { isDevUiEnabled } from '../config/testingConfig';
import { getSeriesRematchLabel } from '../utils/series';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  Bot,
  Check,
  Crown,
  Flame,
  Link2,
  Lock,
  Maximize2,
  Menu,
  Minimize2,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  User,
  Users,
  Wand2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  FORMATIONS,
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
  getHotTeammateGroupLabel,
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
  isBrowserFullscreenSupported,
  subscribeBrowserFullscreen,
  toggleBrowserFullscreen,
  tryEnterBrowserFullscreen,
} from '../utils/gameSettings';
import { getManagerRank, recordCareerMatch } from '../utils/careerProfile';
import { recordMultiplayerMatchAndSyncCloud } from '../utils/singlePlayerProgression';
import { playCardDiscard, playCardDraw, playCardPlace } from '../utils/soundFx';
import {
  CRICKET_CARD_SCALE,
  getFormationVisualRows,
  getRowCounts,
  useFormationCardSize,
  usesFourLines,
} from '../hooks/useAdaptiveArena';
import { useSquadReveal } from '../hooks/useMatchOpening';
import {
  ArenaParticipantItem,
} from './AdaptiveArenaSystem';
import { DeckCardBack } from './DeckCardBack';
import { CanvasInspectToggleButton, GameViewport } from './GameViewport';
import { WhistleIcon } from './ArenaVisuals';
import {
  MatchRankingRow,
  VictoryResultsOverlay,
} from './GameOverlays';
import { PlayerTradingCard, SpecialHeroCard } from './PlayerTradingCard';
import { getPowerCardChip, SpecPowerTradingCard } from './PowerTradingCard';
import { HotPlayerMysteryPickerModal } from './MysteryDeckPicker';
import { MysteryDraftPage, MysteryDraftPanel } from './MysteryDraft';
import { SnatchButton } from './SnatchButton';
import { SnatchOverlay } from './SnatchOverlay';
import { ShieldButton } from './ShieldButton';
import { ShieldOverlay } from './ShieldOverlay';
import { PowerFlipButton } from './PowerFlipButton';
import { PowerFlipOverlay } from './PowerFlipOverlay';
import {
  LazySpecPowerActivationModal,
  PickerModalFallback,
  prefetchSpecPowerActivationModal,
} from './lazyArenaModals';
import { AuctionModeArena } from './AuctionModeArena';
import { TriviaModeArena } from './TriviaModeArena';
import { NbaDeckCardBack, NbaJerseyTradingCard } from './NbaJerseyCard';
import { NbaPowerCardState, NbaPowerTradingCard } from './NbaPowerTradingCard';
import { ArenaIconButton, ArenaMeter, ArenaPanel, FormationRows, SquadTag } from './ArenaPanels';
import { HotTeammateFireworks } from './HotTeammateFireworks';
import { SquadRulesPage } from './SquadRulesPage';
import {
  QuestEventToast,
  QuestObjectivePanel,
  QuestRevealedOverlay,
} from './QuestPanel';
import { HotTradeButton, HotTradeModal } from './HotTradeModal';
import { HotPlayerModal } from './HotPlayerModal';
import { RoomMenuModal } from './RoomMenuModal';
import { RulebookPage } from './RulebookPage';
import { Button, Modal, Tabs } from './ui';
import { NBA10_MODE_NAMES } from '../data/nba10Config';
import { NbaMultiplayerArena } from './nba10/NbaMultiplayerArena';
import { NflMultiplayerArena } from './nfl11/NflMultiplayerArena';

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

const INTRO_DONE_PREFIX = 'sb_intro_done_';
const QUEST_SEEN_PREFIX = 'sb_quest_seen_';

function hasSessionFlag(key: string): boolean {
  try {
    return typeof window !== 'undefined' && window.sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function setSessionFlag(key: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(key, '1');
    }
  } catch {
    // Ignore restricted sessionStorage
  }
}

/** The live match, for every sport and mode. */
export const MultiplayerArena: React.FC<MultiplayerArenaProps> = (props) => {
  const { match } = props.room;
  return (
    <MatchSport league={!match || match.kind === 'nba' ? null : match.league}>
      <MatchArena {...props} />
    </MatchSport>
  );
};

const MatchArena: React.FC<MultiplayerArenaProps> = ({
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
  const cricket = useIsCricket();
  const positionLabel = usePositionLabel();
  const teamWord = useTeamWord();
  const [showRulebook, setShowRulebook] = useState<boolean>(false);
  const [showResultsModal, setShowResultsModal] = useState<boolean>(false);
  const [resultsTab, setResultsTab] = useState<'match' | 'leaderboard'>('match');
  const [showMatchIntro, setShowMatchIntro] = useState<boolean>(false);
  const [preMatchStage, setPreMatchStage] = useState<'NONE' | 'RULES' | 'FORMATION' | 'SPECIAL'>('NONE');
  const [formationRevealed, setFormationRevealed] = useState<boolean>(false);
  const [isDrawingFormation, setIsDrawingFormation] = useState<boolean>(false);
  const squadRevealing = useSquadReveal(preMatchStage !== 'NONE');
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
  const [showSnatchOverlay, setShowSnatchOverlay] = useState(false);
  const [showShieldOverlay, setShowShieldOverlay] = useState(false);
  const [showPowerFlipPicker, setShowPowerFlipPicker] = useState(false);
  const [showHotTradeModal, setShowHotTradeModal] = useState(false);
  const [showQuestReveal, setShowQuestReveal] = useState(false);
  const [hotPlayerPickerHidden, setHotPlayerPickerHidden] = useState(false);
  const [hiddenDraftKey, setHiddenDraftKey] = useState<string | null>(null);
  const [selectedDraftCardId, setSelectedDraftCardId] = useState<string | null>(null);
  const [incomingSnatchNotice, setIncomingSnatchNotice] = useState<{
    attemptId: string;
    initiatorName: string;
    snatchedName: string;
    givenName: string;
    blockedByShield?: boolean;
  } | null>(null);
  const lastSeenIncomingSnatchRef = useRef<string | null>(null);
  const prevMysteryRevealedRef = useRef<{ matchKey: string; revealed: boolean } | null>(null);
  const prevMysteryQualifiedRef = useRef<{ matchKey: string; qualified: boolean } | null>(null);
  const mysteryRevealOpenRef = useRef(false);
  const pendingMysteryApprovesRef = useRef(false);

  const soccerPitchStageRef = useRef<HTMLDivElement | null>(null);
  const hotCardStageRef = useRef<HTMLDivElement | null>(null);
  const [hotCardWidth, setHotCardWidth] = useState<number>(0);

  const theme = BACKGROUND_THEMES[settings.backgroundTheme];
  const isEnded = room.status === 'ENDED';

  // Auto-open Formation Deck reveal at the start of every Soccer match (Hot Player remains hidden in Mystery Mode)
  const soccerModeKey = room.match?.kind === 'soccer' ? room.match.ruleIds.join(',') : '';
  const soccerTurnNumber = room.match?.kind === 'soccer' ? room.match.turnNumber : 0;
  const soccerHotRevealed =
    room.match?.kind === 'soccer' ? Boolean(room.match.myHotPlayerRevealed) : false;
  const soccerSpecialCardObj =
    room.match?.kind === 'soccer' ? room.match.specialCard : null;

  // Reset Mystery Mode Snatch UI when switching matches or when a match finishes
  const latestSnatchResult =
    room.match?.kind === 'soccer' ? room.match.snatch?.latestResult ?? null : null;
  const soccerMySeatIdx = room.match?.kind === 'soccer' ? room.match.mySeatIndex : -1;

  const soccerMysteryRevealed =
    room.match?.kind === 'soccer' && room.match.modeId === 'mode-mystery'
      ? Boolean(room.match.myMysteryman?.revealed)
      : false;
  const soccerMysteryQualified =
    room.match?.kind === 'soccer' && room.match.modeId === 'mode-mystery'
      ? room.match.myMysteryman?.status === 'VICTORY_QUALIFIED'
      : false;
  const soccerHotTradeUsed =
    room.match?.kind === 'soccer' && room.match.modeId === 'mode-mystery'
      ? Boolean(room.match.myHotTrade?.used)
      : false;
  const matchIntroKey = `${room.code}-${room.matchNumber}`;
  const isQuestMatch =
    room.match?.kind === 'soccer' && room.match.modeId === 'mode-mystery' && Boolean(room.match.quest);
  const questMatchKey = isQuestMatch ? matchIntroKey : null;

  useEffect(() => {
    setShowSnatchOverlay(false);
    setShowShieldOverlay(false);
    setShowPowerFlipPicker(false);
    setShowHotTradeModal(false);
    const alreadySeenQuest = Boolean(
      questMatchKey &&
        (hasSessionFlag(`${QUEST_SEEN_PREFIX}${questMatchKey}`) ||
          soccerTurnNumber > 1 ||
          soccerHotRevealed)
    );
    setShowQuestReveal(Boolean(questMatchKey && room.status === 'PLAYING' && !alreadySeenQuest));
    setHotPlayerPickerHidden(false);
    setHiddenDraftKey(null);
    setSelectedDraftCardId(null);
    setIncomingSnatchNotice(null);
    lastSeenIncomingSnatchRef.current = null;
    prevMysteryRevealedRef.current = null;
    prevMysteryQualifiedRef.current = null;
    mysteryRevealOpenRef.current = false;
    pendingMysteryApprovesRef.current = false;
    // Only reset per-match UI when the room/match identity changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.code, room.matchNumber, questMatchKey]);

  useEffect(() => {
    if (room.status !== 'PLAYING') {
      setShowSnatchOverlay(false);
      setShowShieldOverlay(false);
      setShowPowerFlipPicker(false);
      setShowHotTradeModal(false);
      setShowQuestReveal(false);
      setHotPlayerPickerHidden(false);
      setHiddenDraftKey(null);
      setSelectedDraftCardId(null);
      prevMysteryRevealedRef.current = null;
      prevMysteryQualifiedRef.current = null;
      mysteryRevealOpenRef.current = false;
      pendingMysteryApprovesRef.current = false;
    }
  }, [room.status]);

  useEffect(() => {
    if (soccerHotTradeUsed) {
      setShowHotTradeModal(false);
    }
  }, [soccerHotTradeUsed]);

  // A Snatch that still needs my choice opens by itself, for example after a page refresh
  const pendingSnatchId =
    room.match?.kind === 'soccer' ? room.match.snatch?.myPending?.attemptId ?? null : null;
  useEffect(() => {
    if (pendingSnatchId) setShowSnatchOverlay(true);
  }, [pendingSnatchId]);

  const pendingPowerFlipId =
    room.match?.kind === 'soccer' ? room.match.powerFlip?.activeEvent?.eventId ?? null : null;
  useEffect(() => {
    if (pendingPowerFlipId) setShowPowerFlipPicker(false);
  }, [pendingPowerFlipId]);

  // Notify targeted manager when an opponent snatches or is blocked by their Shield
  useEffect(() => {
    if (
      room.status !== 'PLAYING' ||
      !latestSnatchResult ||
      (!latestSnatchResult.success && !latestSnatchResult.blockedByShield) ||
      latestSnatchResult.targetSeatIndex !== soccerMySeatIdx ||
      latestSnatchResult.initiatorSeatIndex === soccerMySeatIdx ||
      lastSeenIncomingSnatchRef.current === latestSnatchResult.attemptId
    ) {
      return;
    }
    lastSeenIncomingSnatchRef.current = latestSnatchResult.attemptId;
    playCardDiscard(settings.soundEnabled);
    setIncomingSnatchNotice({
      attemptId: latestSnatchResult.attemptId,
      initiatorName: latestSnatchResult.initiatorName,
      snatchedName: latestSnatchResult.snatchedCard?.name ?? 'a Hot teammate',
      givenName: latestSnatchResult.givenCard?.name ?? 'a replacement player',
      blockedByShield: Boolean(latestSnatchResult.blockedByShield),
    });
    const timer = window.setTimeout(() => {
      setIncomingSnatchNotice((cur) =>
        cur?.attemptId === latestSnatchResult.attemptId ? null : cur
      );
    }, 7000);
    return () => window.clearTimeout(timer);
  }, [room.status, latestSnatchResult, soccerMySeatIdx, settings.soundEnabled]);

  const soccerIsMyDraw =
    room.status === 'PLAYING' &&
    room.match?.kind === 'soccer' &&
    room.match.activeSeatIndex === room.match.mySeatIndex &&
    room.match.phase === 'DRAW';

  const soccerIsMysteryMode =
    room.match?.kind === 'soccer' && room.match.modeId === 'mode-mystery';

  const soccerHotPlayerOffer =
    room.status === 'PLAYING' &&
    room.match?.kind === 'soccer' &&
    room.match.modeId === 'mode-mystery'
      ? room.match.mysteryHotPlayerOffer ?? null
      : null;

  const soccerHotPlayerOfferId = soccerHotPlayerOffer?.offerId ?? null;
  useEffect(() => {
    setHotPlayerPickerHidden(false);
  }, [soccerHotPlayerOfferId]);

  const soccerPowerFlipActive =
    room.status === 'PLAYING' &&
    room.match?.kind === 'soccer' &&
    room.match.modeId === 'mode-mystery' &&
    Boolean(room.match.powerFlip?.activeEvent);

  const soccerAbilityBusy =
    Boolean(soccerHotPlayerOffer) ||
    soccerPowerFlipActive ||
    (room.match?.kind === 'soccer' && room.match.snatch?.choosingSeatIndex != null);

  const soccerDeckCounts = room.match?.kind === 'soccer' ? room.match.deckCounts : null;

  useEffect(() => {
    if (!soccerIsMyDraw || soccerAbilityBusy) return;
    if (showMenuModal || showRulebook || selectingPowerId || showMatchIntro || showPowerFlipPicker) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (soccerIsMysteryMode) {
        return;
      }
      if (!soccerDeckCounts) return;
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx === -1) return;
      const pos = POSITIONS[idx];
      if ((soccerDeckCounts[pos] ?? 0) <= 0) return;
      e.preventDefault();
      playCardDraw(settings.soundEnabled);
      sendWs({ type: 'SOCCER_DRAW', position: pos });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    soccerIsMyDraw,
    soccerAbilityBusy,
    soccerIsMysteryMode,
    soccerDeckCounts,
    showMenuModal,
    showRulebook,
    selectingPowerId,
    showMatchIntro,
    showPowerFlipPicker,
    settings.soundEnabled,
    sendWs,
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
  const soccerFourLines = room.match?.kind === 'soccer' && usesFourLines(room.match.modeId);
  const soccerVisualRows = useMemo(
    () => getFormationVisualRows(soccerActiveFormation, soccerFourLines),
    [soccerActiveFormation, soccerFourLines]
  );
  const soccerFormationRowCounts = useMemo(
    () => getRowCounts(soccerVisualRows),
    [soccerVisualRows]
  );

  const soccerPitchCardMetrics = useFormationCardSize(soccerPitchStageRef, {
    cardScale: cricket ? CRICKET_CARD_SCALE : 1,
    rowCounts: soccerFormationRowCounts,
    cardAspectRatio: 5 / 7,
    reservedLeft: 12,
    reservedRight: 12,
    reservedTop: 24,
    reservedBottom: 20,
    rowHeaderHeight: 0,
    interlock: true,
    minCardWidth: 26,
    maxCardWidth: 164,
  });

  useEffect(() => {
    const stage = hotCardStageRef.current;
    if (!stage) return;
    const syncHotCardWidth = () => {
      // clientWidth ignores page zoom, like the cqw/cqh sizes in `.sb-auction-card-fit-hot`
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      if (w > 0 && h > 0) {
        const nextW = Math.round(Math.min(w * 0.82, (h * 0.92 * 5) / 7) * 10) / 10;
        setHotCardWidth((prev) => (Math.abs(prev - nextW) > 0.25 ? nextW : prev));
      }
    };
    syncHotCardWidth();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(syncHotCardWidth);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [room.status, room.match?.kind, soccerModeKey]);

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
      const introKey = `${room.code}-${room.matchNumber}`;
      if (shownIntroKeyRef.current !== introKey) {
        shownIntroKeyRef.current = introKey;
        if (formationTimerRef.current !== null) {
          window.clearTimeout(formationTimerRef.current);
          formationTimerRef.current = null;
        }
        const isQuest = room.match.modeId === 'mode-mystery';
        const alreadyEntered =
          hasSessionFlag(`${INTRO_DONE_PREFIX}${introKey}`) ||
          (isQuest && (room.match.turnNumber > 1 || Boolean(room.match.myHotPlayerRevealed)));
        if (alreadyEntered) {
          setHasEnteredArena(true);
          setFormationRevealed(true);
          setIsDrawingFormation(false);
          setPreMatchStage('NONE');
          setShowMatchIntro(false);
        } else {
          setHasEnteredArena(false);
          setFormationRevealed(false);
          setIsDrawingFormation(false);
          setPreMatchStage('FORMATION');
          setShowMatchIntro(false);
        }
      }
    } else if (room.status !== 'PLAYING' || isAuction) {
      setPreMatchStage('NONE');
      setShowMatchIntro(false);
    }
    // Depend only on match identity/status so mid-match snapshot updates never re-trigger Draw Formation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.code, room.matchNumber, room.status, room.match?.kind]);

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
    if (isEnded && room.match && room.match.kind !== 'nba10' && room.match.kind !== 'nfl11') {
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
          const mpModeDef = getMultiplayerSoccerModeDef(mpModeId, room.match.league);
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
      if (preMatchStage === 'SPECIAL' || showMatchIntro) {
        setPreMatchStage('NONE');
        setShowMatchIntro(false);
        setHasEnteredArena(true);
      } else if (preMatchStage === 'RULES' || preMatchStage === 'FORMATION') {
        return;
      } else if (selectingPowerId) {
        setSelectingPowerId(null);
      } else if (nbaLegendModal) {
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
    preMatchStage,
    showMatchIntro,
    selectingPowerId,
    nbaLegendModal,
    showNbaFeaturedModal,
    showMenuModal,
    showResultsModal,
  ]);

  const handleToggleFullscreen = () => {
    setIsOverlayMode(true);
    void toggleBrowserFullscreen();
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

  if (room.match.kind === 'nba10') {
    return (
      <NbaMultiplayerArena
        // A rematch starts with nothing picked or open
        key={`${room.code}-${room.matchNumber}`}
        room={room}
        match={room.match}
        wsConnected={wsConnected}
        serverError={serverError}
        soundEnabled={settings.soundEnabled}
        fullscreen={browserFs}
        onDismissError={onDismissError}
        onSendAction={sendWs}
        onToggleFullscreen={handleToggleFullscreen}
        onOpenMenu={() => setShowMenuModal(true)}
        onLeaveRoom={onLeaveRoom}
      >
        {renderMenuAndResultsModals({
          showMenuModal,
          setShowMenuModal,
          showResultsModal: false,
          setShowResultsModal,
          resultsTab,
          setResultsTab,
          room,
          isEnded: room.match.status === 'ENDED',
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
          activeRuleLabels: [`${NBA10_MODE_NAMES[room.match.mode]} Mode`],
          leagueInfo: 'NBA',
        })}
      </NbaMultiplayerArena>
    );
  }

  if (room.match.kind === 'nfl11') {
    return (
      <NflMultiplayerArena
        // A rematch starts with nothing picked or open
        key={`${room.code}-${room.matchNumber}`}
        room={room}
        match={room.match}
        wsConnected={wsConnected}
        serverError={serverError}
        soundEnabled={settings.soundEnabled}
        fullscreen={browserFs}
        onDismissError={onDismissError}
        onSendAction={sendWs}
        onToggleFullscreen={handleToggleFullscreen}
        onOpenMenu={() => setShowMenuModal(true)}
        onLeaveRoom={onLeaveRoom}
      >
        {renderMenuAndResultsModals({
          showMenuModal,
          setShowMenuModal,
          showResultsModal: false,
          setShowResultsModal,
          resultsTab,
          setResultsTab,
          room,
          isEnded: room.match.status === 'ENDED',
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
          activeRuleLabels: [`${NBA10_MODE_NAMES[room.match.mode]} Mode`],
          leagueInfo: 'NFL',
        })}
      </NflMultiplayerArena>
    );
  }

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
    // Quest Mode has no turns: everybody plays at the same time, except during a draft
    const isMyDraw =
      sm.modeId === 'mode-mystery'
        ? !isEnded && (sm.mysteryDraft?.phase === 'READY' || sm.mysteryDraft?.phase === 'RESOLVING')
        : isMyTurn && sm.phase === 'DRAW';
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

    if (activeModeId === 'mode-trivia') {
      return (
        <TriviaModeArena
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
        />
      );
    }

    const activeModeDef = getMultiplayerSoccerModeDef(activeModeId, sm.league);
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
    const inspectingOther = Boolean(inspectedRevealed && inspectedSeatIndex !== sm.mySeatIndex);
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

    const mysteryDraft = isMysteryMode && !isEnded ? sm.mysteryDraft ?? null : null;
    const draftPhaseKey = mysteryDraft ? `${mysteryDraft.draftId}-${mysteryDraft.phase}` : null;
    const selectedDraftCard =
      isMysteryMode &&
      !isEnded &&
      mysteryDraft?.phase === 'RESOLVING' &&
      selectedDraftCardId
        ? mysteryDraft.myHand.find((c) => c.athleteId === selectedDraftCardId) ?? null
        : null;

    const renderSoccerCardSlot = (pos: Position, idx: number) => {
      const slotKey = `${pos}-${idx}`;
      const card = displayedSlots[slotKey] ?? null;
      const canSwapNormal =
        isMySwap &&
        !isMysteryAbilityBusy &&
        !inspectedRevealed &&
        Boolean(
          sm.myDrawnCard &&
            sm.myDrawnCard.position === pos &&
            fitsOverseasLimit(Object.values(sm.myPitchSlots), card, sm.myDrawnCard)
        );
      const canSwapDraft =
        Boolean(mysteryDraft && selectedDraftCard) &&
        !isMysteryAbilityBusy &&
        !inspectedRevealed &&
        !mysteryDraft!.isPaused &&
        Boolean(
          selectedDraftCard &&
            selectedDraftCard.position === pos &&
            fitsOverseasLimit(Object.values(sm.myPitchSlots), card, selectedDraftCard)
        );
      const canSwap = canSwapNormal || canSwapDraft;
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
            className="aspect-[5/7] rounded-xl border border-dashed border-[#3B82F6]/45 bg-[#06153C]/75 flex items-center justify-center font-mono text-xs font-bold text-sky-200/80"
          >
            {positionLabel(pos)}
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
          data-slot={slotKey}
          className={`relative transition-transform duration-150 ${
            canSwap
              ? 'z-30 cursor-pointer scale-[1.06] ring-2 ring-amber-300 rounded-xl shadow-[0_0_22px_rgba(250,204,21,0.6)] hover:scale-[1.11]'
              : (isMySwap || Boolean(selectedDraftCard)) && !inspectingOther
              ? 'opacity-45'
              : 'hover:z-30 hover:scale-[1.07]'
          }`}
          style={{
            width: `${soccerPitchCardMetrics.cardWidth}px`,
            flexShrink: 0,
          }}
        >
          {isMysteryMode &&
            !inspectingOther &&
            sm.myShield?.active &&
            sm.myShield.shieldedSlotKey === slotKey && (
              <span
                aria-label="Shielded against Snatch"
                title="Protected by your Shield"
                className="pointer-events-none absolute -top-1.5 -right-1.5 z-40 w-6 h-6 rounded-full bg-cyan-400 text-slate-950 border-2 border-white shadow-[0_0_12px_rgba(34,211,238,0.85)] flex items-center justify-center"
              >
                <Shield className="w-3.5 h-3.5" strokeWidth={2.6} />
              </span>
            )}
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
                    onDismissError();
                    if (canSwapDraft && mysteryDraft && selectedDraftCard) {
                      sendWs({
                        type: 'MYSTERY_DRAFT_PLACE_CARD',
                        draftId: mysteryDraft.draftId,
                        athleteId: selectedDraftCard.athleteId,
                        slotKey,
                      });
                      setSelectedDraftCardId(null);
                    } else {
                      sendWs({ type: 'SOCCER_SWAP_SLOT', slotKey });
                    }
                  }
                : undefined
            }
            inspectActionLabel={canSwap ? (canSwapDraft ? 'Exchange Here' : 'Swap Into Slot') : undefined}
            onInspectAction={
              canSwap
                ? () => {
                    playCardPlace(settings.soundEnabled);
                    onDismissError();
                    if (canSwapDraft && mysteryDraft && selectedDraftCard) {
                      sendWs({
                        type: 'MYSTERY_DRAFT_PLACE_CARD',
                        draftId: mysteryDraft.draftId,
                        athleteId: selectedDraftCard.athleteId,
                        slotKey,
                      });
                      setSelectedDraftCardId(null);
                    } else {
                      sendWs({ type: 'SOCCER_SWAP_SLOT', slotKey });
                    }
                  }
                : undefined
            }
          />
        </div>
      );
    };

    const discardFits = !sm.topDiscard || canEnterSquad(sm.myPitchSlots, sm.topDiscard);
    const canPickDiscard = isMyDraw && !soccerAbilityBusy && Boolean(sm.topDiscard) && discardFits && !isEnded;
    const displayedTotalPoints =
      displayedSummary?.liveScore ?? displayedScore.totalMatchPoints;

    const participantItems: ArenaParticipantItem[] = sm.seatSummaries.map((s) => {
      const isMe = s.seatIndex === sm.mySeatIndex;
      const isActive = !isEnded && s.seatIndex === (isMysteryMode ? sm.mySeatIndex : sm.activeSeatIndex);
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
        : isMysteryMode
        ? `${s.liveScore}P · ${s.questProgressText ?? `${s.exactGoldCount ?? 0}/5 G+`}${
            s.hotPlayerRevealed ? ` · ${s.teammatesCount ?? 0} TM` : ''
          }${s.protectedHotCount ? ` · ${s.protectedHotCount}P` : ''}${
            s.snatchAvailable ? ' · S' : ''
          }`
        : isMe
        ? `${s.liveScore}P · ${s.goldOrHigherCount ?? 0}/5 G+`
        : `${s.goldOrHigherCount ?? 0}/5 G+`;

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

    const questState = sm.quest ?? null;
    const myExactGold = questState?.myObjective.exactGoldCount ?? 0;
    const myHotTmTarget = questState?.myObjective.hotTeammatesRequired ?? 3;

    const objectivePanel =
      isMysteryMode && questState ? (
        <QuestObjectivePanel
          quest={questState}
          hotPlayerRevealed={Boolean(sm.myHotPlayerRevealed)}
          onInspectDetails={() => setShowQuestReveal(true)}
        />
      ) : (
      <ArenaPanel
        title="OBJECTIVES"
        meta={`${displayedObjectivesCompleted}/${displayedObjectivesTotal}`}
        bodyClassName="px-[clamp(7px,calc(0.7*var(--vw)),10px)] py-[clamp(5px,calc(0.75*var(--vh)),9px)] space-y-[clamp(5px,calc(0.7*var(--vh)),8px)]"
      >
        {displayedScore.objectiveEval.objectives.map((obj) => {
          const done = obj.statusLabel === 'COMPLETE' || obj.statusLabel === 'WAIVED';
          return (
            <ArenaMeter
              key={obj.rule.id}
              label={obj.rule.label}
              done={done}
              progress={done ? 1 : obj.current / Math.max(1, obj.target)}
              value={
                obj.statusLabel === 'LOCKED' ? (
                  <Lock aria-label="Locked" className="w-[1em] h-[1em]" />
                ) : done ? (
                  'DONE'
                ) : (
                  `${obj.current}/${obj.target}`
                )
              }
            />
          );
        })}
        {isBalancedMode && (
          <div
            title="Bonus points for having 4 or 5 Hot Player teammates"
            className="border-t border-[#2563EB]/35 pt-1.5 flex items-center justify-between gap-1 text-[clamp(12px,calc(1.02*var(--vw)),17px)]"
          >
            <span className="text-sky-200/85 font-semibold truncate">4: +10P · 5: +20P</span>
            <span
              className={`font-mono font-extrabold tabular-nums shrink-0 ${
                displayedScore.teammateBonusPoints > 0 ? 'text-[#FDE047]' : 'text-[#93C5FD]'
              }`}
            >
              {displayedScore.teammateBonusPoints > 0
                ? `+${displayedScore.teammateBonusPoints}P`
                : `${displayedScore.metrics.specialTeammatesCount}/4`}
            </span>
          </div>
        )}
      </ArenaPanel>
    );

    const myHotPickPending = Boolean(
      isMysteryMode &&
        !isEnded &&
        sm.mysteryHotPlayerOffer &&
        sm.myIsHotPlayerChooser &&
        sm.mysteryHotPlayerOffer.cards.length > 0
    );
    const myCanPickHotNow = Boolean(isMysteryMode && !isEnded && sm.myCanOpenHotPlayerPick);
    const hotCardLocked = Boolean(
      isMysteryMode && !isHotRevealed && !myCanPickHotNow && !(myHotPickPending && hotPlayerPickerHidden)
    );
    const hotPlayerPanel = (
      <ArenaPanel
        title="HOT PLAYER"
        meta={hotCardLocked ? <Lock aria-label="Locked" className="w-[1em] h-[1em]" /> : undefined}
        tone="red"
        className="h-full"
        bodyClassName="p-[clamp(4px,calc(0.6*var(--vh)),8px)] bg-[radial-gradient(circle_at_50%_50%,rgba(251,146,60,0.22)_0%,rgba(220,38,38,0.08)_50%,transparent_78%)] overflow-hidden"
      >
        <div ref={hotCardStageRef} className="sb-auction-card-stage">
          <div className="sb-auction-card-fit-hot relative hover:scale-[1.03] transition-transform duration-150">
            {sm.specialCard && isHotRevealed ? (
              <SpecialHeroCard card={sm.specialCard} fireGlow onClick={() => setShowMatchIntro(true)} />
            ) : isMysteryMode ? (
              <>
                <DeckCardBack
                  variant="HIDDEN"
                  subtitle="HOT PLAYER"
                  subCaption={hotCardLocked ? 'LOCKED' : undefined}
                  edgeLabel={hotCardLocked ? 'LOCKED' : undefined}
                  footerText={
                    myCanPickHotNow || (myHotPickPending && hotPlayerPickerHidden)
                      ? 'PICK NOW'
                      : `${myExactGold}/5 GOLD+`
                  }
                  stackDepth={false}
                  dimmed={hotCardLocked}
                  glow={myCanPickHotNow || (myHotPickPending && hotPlayerPickerHidden)}
                  onClick={() => {
                    if (myHotPickPending && hotPlayerPickerHidden) {
                      setHotPlayerPickerHidden(false);
                    } else if (myCanPickHotNow) {
                      playCardPlace(settings.soundEnabled);
                      onDismissError();
                      sendWs({ type: 'MYSTERY_OPEN_HOT_PLAYER_PICK' });
                    } else {
                      setShowRulebook(true);
                    }
                  }}
                />
                {hotCardLocked && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-[inherit] bg-[#040b1d]/45"
                  >
                    <span className="flex h-[clamp(28px,calc(3.2*var(--vw)),42px)] w-[clamp(28px,calc(3.2*var(--vw)),42px)] items-center justify-center rounded-full border border-amber-300/65 bg-[#081533]/92 text-amber-300 shadow-[0_6px_16px_rgba(0,0,0,0.65)]">
                      <Lock className="h-[52%] w-[52%]" strokeWidth={2.4} />
                    </span>
                    <span className="rounded bg-[#081533]/92 px-1.5 py-0.5 font-display text-[clamp(8px,calc(0.68*var(--vw)),10px)] font-black tracking-[0.08em] text-amber-200 border border-amber-300/35">
                      LOCKED
                    </span>
                  </div>
                )}
              </>
            ) : (
              <div className="aspect-[5/7] rounded-lg border border-dashed border-sky-400/35 bg-[#061436]/70" />
            )}
          </div>
        </div>
      </ArenaPanel>
    );

    const teammateCount = displayedScore.metrics.specialTeammatesCount;
    const teammatesLocked = isMysteryMode && !isHotRevealed;
    const teammatesPanel = (
      <ArenaPanel
        title={
          <>
            HOT TEAMMATES
          </>
        }
        meta={
          teammatesLocked ? (
            <Lock aria-label="Locked" className="w-[1em] h-[1em]" />
          ) : (
            `${teammateCount}/${myHotTmTarget}`
          )
        }
        className="h-full"
        bodyClassName="px-[clamp(7px,calc(0.65*var(--vw)),10px)] py-[clamp(4px,calc(0.5*var(--vh)),6px)] flex flex-col text-[clamp(12px,calc(1.02*var(--vw)),17px)]"
      >
        {!teammatesLocked && displayedPowerTeammates.length > 0 ? (
          <div className="sb-auction-thin-scroll flex-1 min-h-0 divide-y divide-white/10 overflow-y-auto pr-0.5">
            {displayedPowerTeammates.map(([key, card]) => (
              <div
                key={key}
                title={card.name}
                className="flex items-center justify-between gap-1.5 py-[clamp(2.5px,calc(0.42*var(--vh)),5px)] leading-tight text-white"
              >
                <span className="truncate font-semibold">{card.name}</span>
                <Check className="w-3 h-3 text-[#60A5FA] shrink-0" />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex items-center justify-center text-center px-1 text-[#9FB6E3] leading-snug">
            {teammatesLocked
              ? 'Need 5 Gold+ cards'
              : `Need ${myHotTmTarget} ${getHotTeammateGroupLabel(effectiveSpecialCard) || `Hot ${teamWord[0].toUpperCase()}${teamWord.slice(1)}`} teammates`}
          </div>
        )}
      </ArenaPanel>
    );

    const handleDraftReady = () => {
      playCardDraw(settings.soundEnabled);
      onDismissError();
      sendWs({ type: 'MYSTERY_DRAFT_READY' });
    };

    const turnLabel = isEnded
      ? 'MATCH ENDED'
      : isMysteryMode && mysteryDraft
      ? mysteryDraft.phase === 'READY'
        ? 'USE YOUR CARDS, THEN GET READY'
        : mysteryDraft.phase === 'RESOLVING' && mysteryDraft.myHand.length > 0
        ? 'ADD OR DISCARD YOUR NEW PLAYERS'
        : mysteryDraft.phase === 'RESOLVING'
        ? 'USE YOUR CARDS WHILE RIVALS FINISH'
        : 'THE DRAFT IS OPEN'
      : isMySwap
      ? sm.myDrawnCard && !hasPlaceForPlayer(sm.myPitchSlots, sm.myDrawnCard)
        ? '4 OVERSEAS PLAYERS ALREADY · THROW'
        : 'TAP A CARD TO SWAP, OR THROW'
      : isMyDraw
      ? 'YOUR TURN · DRAW OR PICK'
      : `${activeSeat?.displayName ?? 'RIVAL'}'S TURN`;

    // The right-hand card: in Quest Mode show permanently discarded cards; otherwise drawn / open discard
    const showcase = (() => {
      if (isMysteryMode) {
        const retiredCard = mysteryDraft?.latestRetiredCard ?? null;
        const retiredCount = mysteryDraft?.retiredCount ?? 0;
        return {
          card: retiredCard,
          title: 'DISCARDED FOR GAME',
          meta: retiredCount > 0 ? `${retiredCount} OUT` : 'PERMANENT',
          isHot: Boolean(
            retiredCard && effectiveSpecialCard && retiredCard.athleteId === effectiveSpecialCard.athleteId
          ),
          highlight: false,
          actionLabel: 'OUT FOR GAME',
          action: undefined,
        };
      }
      const drawn = isMySwap ? sm.myDrawnCard : null;
      const card = drawn ?? sm.topDiscard ?? null;
      const drawnFits = !drawn || canEnterSquad(sm.myPitchSlots, drawn);
      const mustSwap = Boolean(drawn) && drawnFits && sm.pickedFromDiscardId === drawn?.variantId;
      return {
        card,
        title: drawn
          ? `DRAWN · ${positionLabel(drawn.position)}`
          : 'OPEN DISCARD',
        meta: drawn
          ? mustSwap
            ? 'SWAP ONLY'
            : drawnFits
            ? 'SWAP / THROW'
            : 'OVERSEAS FULL'
          : canPickDiscard
          ? 'TAP TO PICK'
          : isMyDraw && !discardFits
          ? 'OVERSEAS FULL'
          : undefined,
        isHot: Boolean(card && effectiveSpecialCard && card.athleteId === effectiveSpecialCard.athleteId),
        highlight: !drawn && canPickDiscard,
        actionLabel: mustSwap ? 'MUST SWAP ON PITCH' : drawn ? 'THROW CARD' : 'PICK CARD',
        action: drawn
          ? mustSwap
            ? undefined
            : () => {
                playCardDiscard(settings.soundEnabled);
                sendWs({ type: 'SOCCER_THROW_DRAWN' });
              }
          : canPickDiscard
          ? () => {
              playCardDraw(settings.soundEnabled);
              sendWs({ type: 'SOCCER_TAKE_DISCARD' });
            }
          : undefined,
      };
    })();

    const swapPromptCard =
      (isMySwap && !inspectingOther ? sm.myDrawnCard : null) ??
      (!inspectingOther ? selectedDraftCard : null);

    const pitchStageNode = (
      <div
        className={`sb-pitch-stage relative z-10 h-full min-h-0 min-w-0 flex flex-col rounded-t-xl border-[1.5px] border-b-0 bg-[#03130C] overflow-hidden ${
          swapPromptCard
            ? 'border-amber-400 shadow-[0_0_28px_rgba(250,204,21,0.38)]'
            : 'border-[#2563EB]/75 shadow-[0_12px_36px_rgba(2,10,36,0.75)]'
        }`}
      >
        {/* Floodlit Night Stadium Pitch Centered Directly on Squad XI */}
        {cricket ? (
          <CricketGround />
        ) : (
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
            <svg viewBox="0 0 800 620" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-35">
              <g fill="none" stroke="#EAFBF1" strokeWidth="1.8">
                <rect x="18" y="16" width="764" height="588" />
                <line x1="18" y1="310" x2="782" y2="310" />
                <circle cx="400" cy="310" r="68" />
                <rect x="235" y="16" width="330" height="92" />
                <rect x="235" y="512" width="330" height="92" />
              </g>
            </svg>
            {/* Centered Floodlight Bloom & Soft Perimeter Vignette */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_72%_46%_at_50%_0%,rgba(254,240,138,0.18),transparent_64%),radial-gradient(ellipse_at_center,transparent_44%,rgba(2,10,12,0.44)_100%)]" />
          </div>
        )}

        {/* Final Response Round Banner in Quest Mode */}
        {isMysteryMode && !isEnded && questState?.phase === 'FINAL_RESPONSE' && (
          <div className="sb-quest-final-banner" role="status" aria-live="polite">
            <span>
              Final Response Round — {questState.finalResponseTriggeredByName ?? 'A manager'} completed the Quest!
            </span>
            <span className="tabular-nums shrink-0">
              {questState.finalResponsePendingSeats.length} turn
              {questState.finalResponsePendingSeats.length === 1 ? '' : 's'} left
            </span>
          </div>
        )}

        {/* Prompt to swap in the card just drawn */}
        {swapPromptCard && (
          <div className="sb-auction-won-banner relative z-30 shrink-0 min-h-[42px] bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 px-4 py-2 flex items-center justify-between gap-3 border-b border-amber-500/60 shadow-[0_6px_20px_rgba(250,204,21,0.35)]">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-slate-950 shrink-0" />
              <span className="font-display text-[clamp(12px,calc(1.05*var(--vw)),17px)] font-black uppercase tracking-wide truncate">
                {selectedDraftCard
                  ? `TAP A GLOWING ${positionLabel(selectedDraftCard.position)} TO EXCHANGE ${selectedDraftCard.name}`
                  : hasPlaceForPlayer(sm.myPitchSlots, swapPromptCard)
                  ? `TAP A GLOWING ${positionLabel(swapPromptCard.position)} CARD TO SWAP`
                  : 'YOU HAVE 4 OVERSEAS PLAYERS'}
              </span>
            </div>
            <span className="font-mono text-xs font-extrabold uppercase whitespace-nowrap shrink-0 flex items-center gap-2">
              {selectedDraftCard ? (
                <>
                  <span>Replaced player leaves forever</span>
                  <button
                    type="button"
                    onClick={() => setSelectedDraftCardId(null)}
                    className="rounded bg-slate-950 text-amber-300 px-2 py-0.5 cursor-pointer hover:brightness-110"
                  >
                    Cancel
                  </button>
                </>
              ) : !hasPlaceForPlayer(sm.myPitchSlots, swapPromptCard) ? (
                'Throw this card'
              ) : sm.pickedFromDiscardId === swapPromptCard.variantId ? (
                'Must swap on pitch'
              ) : (
                'Or throw card'
              )}
            </span>
          </div>
        )}

        {/* Tucked into the corner of the pitch markings */}
        <SquadTag league={sm.league} formationCode={displayedFormation.code} squad={displayedSlots} belowBanner={Boolean(swapPromptCard)} />

        {/* Dynamic Formation-Aware 11-Card Grid */}
        <div
          ref={soccerPitchStageRef}
          className="relative z-10 flex-1 min-h-0 w-full overflow-hidden"
        >
          <FormationRows
            rows={getFormationVisualRows(displayedFormation, soccerFourLines)}
            cardWidth={soccerPitchCardMetrics.cardWidth}
            cardHeight={soccerPitchCardMetrics.cardHeight}
            colGap={soccerPitchCardMetrics.colGap}
            revealing={squadRevealing}
            onLineReveal={() => playCardPlace(settings.soundEnabled)}
            renderSlot={({ pos }, idx) => renderSoccerCardSlot(pos, idx)}
          />
        </div>
      </div>
    );

    const finalWhistleUnlocked = canCallFinalWhistle || canCallKnockout;
    const handleFinalWhistleBarClick = () => {
      if (canCallKnockout) {
        sendWs({ type: 'SOCCER_CALL_KNOCKOUT' });
      } else if (canCallFinalWhistle) {
        sendWs({ type: 'SOCCER_CALL_GAME_UP' });
      }
    };

    const hotPlayerOffer = isMysteryMode && !isEnded ? sm.mysteryHotPlayerOffer ?? null : null;
    const isMyHotPlayerPick = Boolean(hotPlayerOffer && sm.myIsHotPlayerChooser && hotPlayerOffer.cards.length > 0);
    const powerFlipEvent = isMysteryMode && !isEnded ? sm.powerFlip?.activeEvent ?? null : null;
    const isPowerFlipActive = Boolean(powerFlipEvent);
    const snatchChooser = isMysteryMode && !isEnded ? sm.snatch?.choosingSeatIndex ?? null : null;
    const isMysteryAbilityBusy = Boolean(hotPlayerOffer) || isPowerFlipActive || snatchChooser !== null;
    const totalMysteryDeckCount = POSITIONS.reduce(
      (sum, pos) => sum + Math.max(0, sm.deckCounts[pos] ?? 0),
      0
    );
    const isMysteryPickAllowed =
      isMyDraw && !isEnded && !isMysteryAbilityBusy && totalMysteryDeckCount > 0;

    const handleDirectPositionDraw = (pos: Position) => {
      if (!isMysteryPickAllowed) return;
      if ((sm.deckCounts[pos] ?? 0) <= 0) return;
      playCardDraw(settings.soundEnabled);
      sendWs({ type: 'SOCCER_DRAW', position: pos });
    };

    const inlineFourPositionDecks = isMysteryMode && mysteryDraft ? (
      <MysteryDraftPanel
        draft={mysteryDraft}
        seats={room.seats}
        mySeatIndex={sm.mySeatIndex}
        busy={isMysteryAbilityBusy}
        hotPlayerPickReady={isMyHotPlayerPick && hotPlayerPickerHidden}
        onReopenHotPlayerPicker={() => setHotPlayerPickerHidden(false)}
        canOpenHotPlayerPick={Boolean(!isEnded && sm.myCanOpenHotPlayerPick)}
        onOpenHotPlayerPick={() => {
          playCardPlace(settings.soundEnabled);
          onDismissError();
          sendWs({ type: 'MYSTERY_OPEN_HOT_PLAYER_PICK' });
        }}
        onOpenDraft={() => setHiddenDraftKey(null)}
        onReady={handleDraftReady}
      />
    ) : isMysteryMode ? (
      <div className="w-full h-full flex items-center justify-center text-center px-2 text-xs font-semibold text-sky-200/80">
        Preparing Mystery Draft...
      </div>
    ) : (
      <div className="sb-mystery-deck-row" role="group" aria-label="Position Decks">
        {POSITIONS.map((pos, idx) => {
          const count = Math.max(0, sm.deckCounts[pos] ?? 0);
          const posLabel = positionLabel(pos);
          const canDrawThisPos = isMysteryPickAllowed && count > 0;
          return (
            <div key={pos} className="sb-mystery-deck-card-slot">
              <DeckCardBack
                variant={pos}
                count={count}
                footerText={
                  count === 0
                    ? 'EMPTY'
                    : canDrawThisPos
                    ? 'DRAW'
                    : isMySwap
                    ? 'SWAP'
                    : 'WAIT'
                }
                stackDepth={false}
                interactive={canDrawThisPos}
                glow={canDrawThisPos}
                dimmed={!canDrawThisPos}
                disabled={!canDrawThisPos}
                tooltip={
                  canDrawThisPos
                    ? `Draw ${posLabel} card (${count} left · Key ${idx + 1})`
                    : count === 0
                    ? `${posLabel} deck is empty`
                    : isPowerFlipActive
                    ? 'Complete Power Flip first'
                    : isMySwap
                    ? 'Swap or throw your drawn card first'
                    : `Wait for your turn (${count} ${posLabel} left)`
                }
                onClick={canDrawThisPos ? () => handleDirectPositionDraw(pos) : undefined}
              />
            </div>
          );
        })}
      </div>
    );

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
              rank: s.rank,
              hotTeammatesCount: s.teammatesCount,
              isMysteryman: isMysteryMode,
              mysteryQualified: s.questCompleted ?? s.mysteryQualified,
              mysteryObjectiveName: questState?.myObjective.name ?? s.mysteryObjectiveName,
              mysteryObjectiveCompleted: s.questObjectiveMet ?? s.mysteryObjectiveCompleted,
              mysteryObjectiveProgress: s.questProgressText ?? s.mysteryObjectiveProgress,
              questSnatches: s.questSnatches,
              questHotTrades: s.questHotTrades,
              questFlipcards: s.questFlipcards,
              protectedHotCount: s.protectedHotCount,
              netScore: authorNetScore,
              legendCount: seatCards.filter((c) => isLegendCard(c)).length,
              goldenCount: seatCards.filter(
                (c) => !isLegendCard(c) && getSinglePlayerCardBasePoints(c) === 5
              ).length,
            };
          })
          .sort((a, b) => {
            if (isMysteryMode) {
              if (typeof a.rank === 'number' && typeof b.rank === 'number' && a.rank !== b.rank) {
                return a.rank - b.rank;
              }
              if (a.mysteryQualified !== b.mysteryQualified) {
                return a.mysteryQualified ? -1 : 1;
              }
              if (b.netScore !== a.netScore) return b.netScore - a.netScore;
              return (b.hotTeammatesCount ?? 0) - (a.hotTeammatesCount ?? 0);
            }
            if (a.seatIndex === sm.winnerSeat) return -1;
            if (b.seatIndex === sm.winnerSeat) return 1;
            return b.netScore - a.netScore;
          })
      : [];

    const primaryRematchLabel = getSeriesRematchLabel(room);

    return (
      <GameViewport
        backdropImage="/assets/squadbreak/stadium-night.jpg"
        backdropClass={wrapperBgClass}
        themeMode="stadium"
        responsive
        onExitToMenu={onLeaveRoom}
        exitLabel="Leave Match"
      >
        <div
          className="sb-auction-arena relative text-slate-100"
          style={
            hotCardWidth > 0
              ? ({ '--sb-hot-card-w': `${hotCardWidth}px` } as React.CSSProperties)
              : undefined
          }
        >
          <HotTeammateFireworks
            style="MYSTERY"
            matchKey={`${room.code}-${room.matchNumber}`}
            pitchSlots={sm.myPitchSlots}
            specialCard={effectiveSpecialCard}
            active={!isEnded && preMatchStage === 'NONE' && !squadRevealing}
            soundEnabled={settings.soundEnabled}
          />
          {/* Top bar */}
          <header className="sb-auction-topbar-wrap relative z-20 min-w-0">
            <div className="sb-auction-topbar rounded-xl bg-gradient-to-r from-[#071844] via-[#09215E] to-[#071844] border border-[#2563EB]/60 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center shadow-[0_8px_24px_rgba(2,10,36,0.55)] relative overflow-hidden">
              <div className="sb-auction-topbar-info flex items-center gap-[clamp(6px,calc(0.55*var(--vw)),10px)] min-w-0">
                <span className="sb-arena-icon inline-flex items-center justify-center rounded-lg bg-[#0A2563] border border-[#3B82F6]/80 text-white shrink-0">
                  <Shield />
                </span>
                <span className="font-display text-[clamp(11px,calc(1.1*var(--vw)),17px)] font-extrabold tracking-tight truncate leading-none">
                  <span className="text-white">{activeModeDef.title}</span>{' '}
                  <span className="text-[#FF3B5C]">/ {sm.league}</span>
                </span>
              </div>

              <div className="sb-auction-topbar-info flex items-center justify-center gap-2 min-w-0 max-w-[calc(46*var(--vw))]">
                <span className="inline-flex items-center gap-1.5 px-[clamp(8px,calc(0.9*var(--vw)),14px)] py-[clamp(2px,calc(0.38*var(--vh)),5px)] rounded-full border border-[#3B82F6]/55 bg-[#041132]/90 text-sky-200 font-mono text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-extrabold tracking-wide whitespace-nowrap truncate shadow-sm uppercase">
                  {hotPlayerOffer
                    ? `PICKING HOT PLAYER · ${isMyHotPlayerPick ? 'YOU' : hotPlayerOffer.chooserName}`
                    : powerFlipEvent
                    ? `POWER FLIP · ${powerFlipEvent.myCard ? 'YOU' : powerFlipEvent.triggeredByName}`
                    : turnLabel}
                </span>
              </div>

              <div className="flex items-center justify-end gap-[clamp(5px,calc(0.5*var(--vw)),8px)] min-w-0">
                {isDevUiEnabled() && (
                  <div>
                    <CanvasInspectToggleButton tone="stadium" />
                  </div>
                )}
                <span
                  title={wsConnected ? 'Live Connection' : 'Reconnecting'}
                  className={`sb-arena-icon inline-flex items-center justify-center rounded-full border border-[#3B82F6]/80 bg-[#0A225A] shrink-0 ${
                    wsConnected ? 'text-sky-300' : 'text-amber-300'
                  }`}
                >
                  {wsConnected ? <Wifi /> : <WifiOff />}
                </span>
                <ArenaIconButton
                  onClick={() =>
                    sm.specialCard && isHotRevealed ? setShowMatchIntro(true) : setShowRulebook(true)
                  }
                  aria-label="Hot Player and rules"
                  title="Hot Player and rules"
                >
                  <Flame className="text-[#FB923C]" />
                </ArenaIconButton>
                {isBrowserFullscreenSupported() && (
                  <ArenaIconButton
                    data-fullscreen-toggle="true"
                    onClick={handleToggleFullscreen}
                    aria-label={browserFs ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                    title={browserFs ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  >
                    {browserFs ? <Minimize2 /> : <Maximize2 />}
                  </ArenaIconButton>
                )}
                <ArenaIconButton onClick={() => setShowMenuModal(true)} aria-label="Open Room Menu">
                  <Menu />
                </ArenaIconButton>
              </div>
            </div>
          </header>

          {/* Manager tabs */}
          <div className="sb-auction-participants-wrap relative z-20 min-w-0">
            <div
              className="sb-auction-participants-bar"
              style={{ gridTemplateColumns: `repeat(${Math.max(1, participantItems.length)}, minmax(0, 1fr))` }}
            >
              {participantItems.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={!p.clickable}
                  onClick={p.onClick}
                  title={isEnded ? `See ${p.name}'s eleven` : p.name}
                  className={`sb-auction-participant-tab min-w-0 rounded-lg border font-display font-extrabold tracking-wide uppercase flex items-center justify-center gap-1.5 transition-all ${
                    p.isInspected
                      ? 'border-amber-300 bg-gradient-to-r from-[#C8102E] to-[#E11D38] text-white'
                      : p.isActiveTurn
                      ? 'border-[#FB7185] bg-gradient-to-r from-[#C8102E] to-[#E11D38] text-white'
                      : 'border-[#2563EB]/40 bg-[#071948] text-[#DBEAFE] hover:border-[#60A5FA]/90'
                  } ${p.clickable ? 'cursor-pointer' : 'cursor-default'}`}
                >
                  <span className="truncate">{p.name}</span>
                </button>
              ))}
            </div>
          </div>

          {serverError && (
            <div className="absolute top-[clamp(52px,calc(7.5*var(--vh)),80px)] inset-x-4 z-40 mx-auto max-w-xl rounded-lg bg-rose-950/95 border border-rose-400/70 px-3.5 py-1.5 text-xs text-rose-100 font-semibold flex items-center justify-between gap-2 shadow-lg">
              <span className="truncate">{serverError}</span>
              <button
                type="button"
                onClick={onDismissError}
                aria-label="Dismiss"
                className="p-0.5 hover:bg-rose-400/20 rounded cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="sb-auction-grid relative z-10">
            {/* Left: points, objectives, hot player, teammates */}
            <aside className="sb-auction-left">
              <div className="min-w-0 min-h-[clamp(38px,calc(8.5*var(--vh)),96px)] rounded-xl border border-[#E11D38]/75 bg-gradient-to-br from-[#4A1033] via-[#0B2A70] to-[#071948] px-[clamp(8px,calc(0.75*var(--vw)),12px)] py-[clamp(6px,calc(1*var(--vh)),12px)] flex flex-col items-center justify-center gap-1 overflow-hidden">
                {inspectedRevealed && (
                  <div className="font-mono text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-bold uppercase tracking-wider text-sky-200 truncate max-w-full">
                    {inspectedSeatInfo?.displayName ?? 'Opponent'}
                  </div>
                )}
                <div className="font-display text-[clamp(22px,calc(2.45*var(--vw)),38px)] font-black text-white tabular-nums leading-none tracking-tight flex items-baseline justify-center gap-1.5 whitespace-nowrap">
                  <span>{displayedTotalPoints}</span>
                  <span className="text-[clamp(12px,calc(1.05*var(--vw)),17px)] font-extrabold tracking-normal text-[#BFDBFE]">
                    points
                  </span>
                </div>
                {inspectedRevealed && (
                  <button
                    type="button"
                    onClick={() => setInspectedSeatIndex(sm.mySeatIndex)}
                    className="font-mono text-xs text-amber-300 hover:text-amber-200 underline underline-offset-2 cursor-pointer"
                  >
                    Back to My XI
                  </button>
                )}
              </div>
              {objectivePanel}
              {hotPlayerPanel}
              {teammatesPanel}
            </aside>

            {/* Centre: pitch and power cards */}
            <section className="sb-auction-center">
              {pitchStageNode}
              <div className="h-full min-h-0 min-w-0 rounded-b-xl border-[1.5px] border-t border-[#2563EB]/75 border-t-[#2563EB]/45 bg-gradient-to-r from-[#071844] via-[#092058] to-[#071844] shadow-[0_8px_24px_rgba(2,10,36,0.65)] px-[clamp(6px,calc(0.7*var(--vw)),12px)] py-[clamp(4px,calc(0.5*var(--vh)),7px)] flex items-center overflow-hidden">
                <div className="sb-auction-power-scroll flex-1 min-w-0 h-full min-h-0">
                  <div className="sb-auction-power-row flex flex-nowrap items-center">
                    {allowedPowerIds.map((pid) => {
                      const ev = displayedScore.powerEvals[pid];
                      const def = POWER_CARD_BY_ID[pid];
                      const isTradeCard = def.category === 'TRADE';
                      const isBonusCard = def.category === 'BONUS';
                      // Cricket's bonus cards open too, to show what they need
                      const isTapCard = isTradeCard || cricket;
                      const rawStatus = ev?.status ?? 'UNAVAILABLE';
                      const status = inspectingOther && rawStatus === 'SELECTING' ? 'READY' : rawStatus;
                      const isBonusActive = isBonusCard && status === 'ACTIVE';
                      const isUsable = isBonusActive || status === 'READY' || status === 'SELECTING';
                      const tooltip = isBonusCard
                        ? isBonusActive
                          ? `${def.title} ACTIVE (+${ev?.effectiveBonusPoints ?? def.baseBonusPoints} PTS auto-applied · ${ev?.progressText ?? def.activationCondition})`
                          : `${def.title}: ${ev?.progressText ?? def.activationCondition} — activates automatically when met (+${def.baseBonusPoints} PTS)`
                        : undefined;
                      return (
                        <div
                          key={pid}
                          onMouseEnter={isTradeCard ? prefetchSpecPowerActivationModal : undefined}
                          onFocusCapture={isTradeCard ? prefetchSpecPowerActivationModal : undefined}
                          data-power={pid}
                          className={`sb-auction-power-slot rounded-[13px] transition-all duration-200 ${
                            isBonusActive
                              ? 'ring-2 ring-[#FEF08A] shadow-[0_0_22px_rgba(253,224,71,0.75)]'
                              : isUsable
                              ? 'ring-2 ring-[#FDE047] shadow-[0_0_16px_rgba(253,224,71,0.5)]'
                              : ''
                          } ${
                            isTapCard && !inspectingOther
                              ? 'hover:scale-[1.04] hover:z-20'
                              : isBonusActive
                              ? ''
                              : 'opacity-85'
                          }`}
                        >
                          <SpecPowerTradingCard
                            powerId={pid}
                            runtimeStatus={status}
                            chip={getPowerCardChip(ev, isMyDraw && !isEnded && !inspectingOther)}
                            progressText={ev?.progressText}
                            tooltip={tooltip}
                            matchPlayerAspect
                            onClick={
                              isTapCard
                                ? () => {
                                    if (!inspectingOther) setSelectingPowerId(pid);
                                  }
                                : undefined
                            }
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* Right: mystery deck with clues (or position deck), open discard or drawn card, final whistle */}
            <aside
              className={`sb-auction-right sb-dock-stage ${
                isMysteryMode && !isEnded && (sm.snatch || sm.myShield || sm.powerFlip || sm.myHotTrade)
                  ? 'sb-auction-right--rush'
                  : ''
              }`}
            >
              {isMysteryMode && !isEnded && (sm.snatch || sm.myShield || sm.powerFlip || sm.myHotTrade) && (
                <div className="sb-mystery-ability-row">
                  {sm.snatch && (
                    <SnatchButton
                      snatch={sm.snatch}
                      hotRushActive={isMysteryAbilityBusy}
                      onOpenOverlay={() => {
                        playCardPlace(settings.soundEnabled);
                        onDismissError();
                        setShowSnatchOverlay(true);
                      }}
                    />
                  )}
                  {sm.myShield && (
                    <ShieldButton
                      shield={sm.myShield}
                      hotPlayerRevealed={sm.myHotPlayerRevealed}
                      hotRushActive={isMysteryAbilityBusy}
                      onOpenOverlay={() => {
                        playCardPlace(settings.soundEnabled);
                        onDismissError();
                        setShowShieldOverlay(true);
                      }}
                    />
                  )}
                  {sm.powerFlip && (
                    <PowerFlipButton
                      used={sm.powerFlip.myUsed}
                      canTrigger={sm.powerFlip.canTrigger}
                      hasEligiblePower={sm.powerFlip.eligiblePowerIds.length > 0}
                      hotPlayerRevealed={sm.myHotPlayerRevealed}
                      busy={isMysteryAbilityBusy}
                      onOpenOverlay={() => {
                        playCardPlace(settings.soundEnabled);
                        onDismissError();
                        setShowPowerFlipPicker(true);
                      }}
                    />
                  )}
                  {sm.myHotTrade && (
                    <HotTradeButton
                      hotTrade={sm.myHotTrade}
                      hotPlayerRevealed={Boolean(sm.myHotPlayerRevealed)}
                      busy={isMysteryAbilityBusy}
                      onOpenOverlay={() => {
                        playCardPlace(settings.soundEnabled);
                        onDismissError();
                        setShowHotTradeModal(true);
                      }}
                    />
                  )}
                </div>
              )}

              <ArenaPanel
                title={isMysteryMode ? 'MYSTERY DRAFT' : "PLAYER'S DECK"}
                meta={
                  isEnded
                    ? 'ENDED'
                    : hotPlayerOffer
                    ? isMyHotPlayerPick
                      ? 'PICK HOT PLAYER'
                      : `WAIT · ${hotPlayerOffer.chooserName}`
                    : isPowerFlipActive
                    ? 'POWER FLIP'
                    : isMysteryMode && mysteryDraft
                    ? mysteryDraft.phase === 'READY'
                      ? 'TIME TO PLAY'
                      : mysteryDraft.phase === 'RESOLVING'
                      ? 'ADD OR DISCARD'
                      : 'OPEN'
                    : isMySwap
                    ? `SWAP ${sm.myDrawnCard ? positionLabel(sm.myDrawnCard.position) : ''}`
                    : isMyDraw
                    ? 'PICK A DECK'
                    : `WAIT · ${activeSeat?.displayName ?? 'RIVAL'}`
                }
                className="h-full"
                bodyClassName="px-[clamp(5px,calc(0.5*var(--vw)),8px)] py-[clamp(4px,calc(0.45*var(--vh)),7px)] bg-[radial-gradient(circle_at_50%_46%,rgba(56,189,248,0.24)_0%,rgba(37,99,235,0.08)_50%,transparent_76%)] overflow-hidden"
              >
                <div className="sb-auction-card-stage">
                  {inlineFourPositionDecks}
                </div>
              </ArenaPanel>

              {isMysteryMode ? (
                <ArenaPanel
                  title={
                    mysteryDraft && mysteryDraft.myHand.length > 0
                      ? 'DRAFTED PLAYERS'
                      : 'DRAFT TRAY'
                  }
                  meta={
                    mysteryDraft && mysteryDraft.myHand.length > 0
                      ? selectedDraftCard
                        ? `SWAP ${positionLabel(selectedDraftCard.position)}`
                        : `${mysteryDraft.myHand.length} LEFT`
                      : mysteryDraft && mysteryDraft.retiredCount > 0
                      ? `${mysteryDraft.retiredCount} OUT`
                      : 'READY'
                  }
                  tone="blue"
                  className="sb-open-discard h-full"
                  bodyClassName="flex flex-col p-[clamp(4px,calc(0.45*var(--vw)),7px)] overflow-hidden"
                >
                  {mysteryDraft && mysteryDraft.myHand.length > 0 ? (
                    <div
                      className="drf-tray flex-1 min-h-0"
                      data-count={Math.min(4, mysteryDraft.myHand.length)}
                    >
                      {mysteryDraft.myHand.map((card) => {
                        const isSelected = selectedDraftCard?.athleteId === card.athleteId;
                        const fits = canEnterSquad(sm.myPitchSlots, card);
                        const disabledSwap = !fits || Boolean(mysteryDraft.isPaused) || isMysteryAbilityBusy;
                        const toggleSelect = () => {
                          if (disabledSwap) return;
                          onDismissError();
                          setInspectedSeatIndex(sm.mySeatIndex);
                          setSelectedDraftCardId((cur) =>
                            cur === card.athleteId ? null : card.athleteId
                          );
                        };
                        return (
                          <div
                            key={card.athleteId}
                            className={`drf-tray-item ${isSelected ? 'is-selected' : ''}`}
                          >
                            <button
                              type="button"
                              className="drf-tray-card"
                              disabled={disabledSwap}
                              onClick={toggleSelect}
                              aria-label={`${isSelected ? 'Cancel swap for' : 'Select'} ${card.name} to exchange on pitch`}
                            >
                              <PlayerTradingCard
                                card={card}
                                pointsOverride={getSinglePlayerCardBasePoints(
                                  card,
                                  effectiveSpecialCard?.athleteId
                                )}
                                isTeammate={isSpecialPlayerTeammate(card, effectiveSpecialCard)}
                                disableInspect
                              />
                            </button>
                            <div className="drf-tray-btns">
                              <button
                                type="button"
                                className={`drf-tray-swap ${isSelected ? 'is-selected' : ''}`}
                                disabled={disabledSwap}
                                onClick={toggleSelect}
                              >
                                {isSelected ? 'Tap pitch' : fits ? 'Swap' : 'Full'}
                              </button>
                              <button
                                type="button"
                                className="drf-tray-trash"
                                disabled={Boolean(mysteryDraft.isPaused) || isMysteryAbilityBusy}
                                aria-label={`Discard ${card.name} permanently`}
                                title="Discard permanently for this match"
                                onClick={() => {
                                  playCardDiscard(settings.soundEnabled);
                                  onDismissError();
                                  if (selectedDraftCardId === card.athleteId) {
                                    setSelectedDraftCardId(null);
                                  }
                                  sendWs({
                                    type: 'MYSTERY_DRAFT_DISCARD_CARD',
                                    draftId: mysteryDraft.draftId,
                                    athleteId: card.athleteId,
                                  });
                                }}
                              >
                                <Trash2 aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="drf-tray-empty flex-1 min-h-0">
                      <span>
                        {mysteryDraft?.phase === 'READY'
                          ? 'Use abilities, then press Ready'
                          : mysteryDraft?.phase === 'RESOLVING'
                          ? 'Waiting for rivals to finish'
                          : 'Your picked cards appear here'}
                      </span>
                      {mysteryDraft && mysteryDraft.retiredCount > 0 && (
                        <small>{mysteryDraft.retiredCount} discarded for game</small>
                      )}
                    </div>
                  )}
                </ArenaPanel>
              ) : (
                <ArenaPanel
                  title={showcase.title}
                  meta={showcase.meta}
                  tone="red"
                  className="sb-open-discard h-full"
                  bodyClassName="flex flex-col"
                >
                  <div className="sb-auction-card-stage flex-1 min-h-0">
                    <div className="sb-mystery-card-fit-drawn">
                      {showcase.card ? (
                        <PlayerTradingCard
                          card={showcase.card}
                          pointsOverride={getSinglePlayerCardBasePoints(
                            showcase.card,
                            showcase.isHot ? effectiveSpecialCard?.athleteId : undefined
                          )}
                          highlightDiscardPick={showcase.highlight}
                          leagueBadge={
                            hasDiverseMode
                              ? showcase.card.tier === 'LEGEND'
                                ? '10P'
                                : normalizeDomesticLeague(showcase.card.domesticLeague)
                              : undefined
                          }
                          isSpecialMatch={showcase.isHot}
                          isTeammate={isSpecialPlayerTeammate(showcase.card, effectiveSpecialCard)}
                          inspectActionLabel={showcase.action ? showcase.actionLabel : undefined}
                          onInspectAction={showcase.action}
                        />
                      ) : (
                        <div className="aspect-[5/7] rounded-xl border-2 border-dashed border-[#3B82F6]/60 bg-[#020A22]/85 flex items-center justify-center text-center px-2 font-display text-[clamp(12px,calc(1.05*var(--vw)),17px)] font-bold text-sky-100">
                          No card yet
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!showcase.action}
                    onClick={showcase.action}
                    className={`sb-open-discard-action shrink-0 h-[clamp(34px,calc(6.4*var(--vh)),46px)] rounded-lg font-display text-[clamp(12px,calc(1.05*var(--vw)),16px)] font-black uppercase tracking-wide whitespace-nowrap transition-all ${
                      showcase.action && isMySwap
                        ? 'bg-gradient-to-r from-[#DC2626] via-[#E11D38] to-[#BE123C] text-white shadow-[0_4px_14px_rgba(225,29,56,0.4)] hover:brightness-110 cursor-pointer'
                        : showcase.action
                        ? 'bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#EAB308] text-[#3A2304] shadow-[0_0_16px_rgba(250,204,21,0.35)] hover:brightness-105 cursor-pointer'
                        : 'border border-white/15 bg-white/10 text-white/45 cursor-not-allowed'
                    }`}
                  >
                    {showcase.actionLabel}
                  </button>
                </ArenaPanel>
              )}

              <div className="min-h-0">
                {isEnded ? (
                  <div className="h-full grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'REMATCH' })}
                      title={room.isHost ? 'Start a rematch with the same room settings' : 'Vote ready for rematch'}
                      className={`sb-arena-end-btn text-white ${
                        room.isHost || myRematchVoted
                          ? 'bg-gradient-to-b from-[#E11D38] to-[#B10E27] hover:brightness-110'
                          : 'border border-[#3B82F6]/70 bg-[#0A225A]/90 hover:bg-[#12337E]'
                      }`}
                    >
                      <RotateCcw />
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
                      className="sb-arena-end-btn bg-[#ECC953] text-slate-950 hover:bg-amber-300"
                    >
                      <Trophy />
                      <span>Results</span>
                    </button>
                  </div>
                ) : isMysteryMode && questState ? (
                  (() => {
                    const questWhistleReady =
                      Boolean(questState.myObjective.completed) && !isMysteryAbilityBusy;
                    const progressLabel =
                      questState.myObjective.id === 'HOT_POT'
                        ? `${questState.myObjective.hotTeammatesCount}/${questState.myObjective.hotTeammatesRequired} TM`
                        : `${questState.myObjective.primaryProgressText} · ${questState.myObjective.hotTeammatesCount}/${questState.myObjective.hotTeammatesRequired} TM`;
                    return (
                      <button
                        type="button"
                        disabled={!questWhistleReady}
                        onClick={() => {
                          if (!questWhistleReady) return;
                          playCardPlace(settings.soundEnabled);
                          onDismissError();
                          sendWs({ type: 'SOCCER_CALL_GAME_UP' });
                        }}
                        title={
                          questWhistleReady
                            ? 'Press Final Whistle to end the match (+10 PTS)'
                            : `Meet all ${questState.myObjective.name} requirements and Hot Teammates to call Final Whistle (+10 PTS)`
                        }
                        className={`w-full h-full px-[clamp(6px,calc(0.8*var(--vw)),16px)] rounded-xl font-display flex flex-col items-center justify-center gap-[clamp(1px,calc(0.3*var(--vh)),4px)] transition-all overflow-hidden ${
                          questWhistleReady
                            ? 'bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#EAB308] hover:brightness-105 text-[#3A2304] cursor-pointer shadow-[0_0_28px_rgba(250,204,21,0.5)]'
                            : 'bg-gradient-to-b from-[#A50D26] to-[#7A0A1D] border border-[#FB7185]/50 text-white cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-center gap-[clamp(5px,calc(0.55*var(--vw)),8px)]">
                          <WhistleIcon
                            className="w-[clamp(16px,calc(1.9*var(--vw)),26px)] h-[clamp(12px,calc(1.45*var(--vw)),19px)] shrink-0"
                            tone={questWhistleReady ? 'dark' : 'white'}
                          />
                          <span className="text-[clamp(11px,calc(1.15*var(--vw)),19px)] font-black uppercase tracking-[0.08em] leading-none whitespace-nowrap">
                            FINAL WHISTLE
                          </span>
                        </div>
                        <span
                          className={`font-mono text-[clamp(10px,calc(0.82*var(--vw)),12.5px)] font-extrabold uppercase tabular-nums leading-none truncate max-w-full ${
                            questWhistleReady ? 'text-[#3A2304]/85' : 'text-[#FFD9DF]'
                          }`}
                        >
                          {questWhistleReady ? 'CALL NOW · +10P' : progressLabel}
                        </span>
                      </button>
                    );
                  })()
                ) : (
                  <button
                    type="button"
                    disabled={!finalWhistleUnlocked}
                    onClick={handleFinalWhistleBarClick}
                    title={
                      finalWhistleUnlocked
                        ? 'Call the final whistle now (+20 PTS)'
                        : `Complete all ${activeModeDef.title} objectives`
                    }
                    className={`w-full h-full px-[clamp(6px,calc(0.8*var(--vw)),16px)] rounded-xl font-display flex flex-col items-center justify-center gap-[clamp(1px,calc(0.3*var(--vh)),4px)] transition-all overflow-hidden ${
                      canCallKnockout
                        ? 'bg-gradient-to-b from-purple-400 via-fuchsia-400 to-amber-300 text-slate-950 cursor-pointer shadow-[0_0_28px_rgba(242,229,0,0.42)]'
                        : finalWhistleUnlocked
                        ? 'bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#EAB308] hover:brightness-105 text-[#3A2304] cursor-pointer shadow-[0_0_28px_rgba(250,204,21,0.42)]'
                        : 'bg-gradient-to-b from-[#A50D26] to-[#7A0A1D] border border-[#FB7185]/50 text-white cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-center gap-[clamp(5px,calc(0.55*var(--vw)),8px)]">
                      <WhistleIcon
                        className="w-[clamp(16px,calc(1.9*var(--vw)),26px)] h-[clamp(12px,calc(1.45*var(--vw)),19px)] shrink-0"
                        tone={finalWhistleUnlocked ? 'dark' : 'white'}
                      />
                      <span className="text-[clamp(11px,calc(1.15*var(--vw)),19px)] font-black uppercase tracking-[0.08em] leading-none whitespace-nowrap">
                        {canCallKnockout ? `${koThreshold} KO WHISTLE` : 'FINAL WHISTLE'}
                      </span>
                    </div>
                    <span
                      className={`font-mono text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-extrabold uppercase tabular-nums leading-none truncate max-w-full ${
                        finalWhistleUnlocked ? 'text-[#3A2304]/80' : 'text-[#FFD9DF]'
                      }`}
                    >
                      {finalWhistleUnlocked
                        ? `CALL NOW · +${isBalancedMode ? 20 : 15}P`
                        : `${myObjectivesCompleted}/${myObjectivesTotal} OBJECTIVES`}
                    </span>
                  </button>
                )}
              </div>
            </aside>
          </div>

          {isMysteryMode &&
            !isEnded &&
            isMyHotPlayerPick &&
            hotPlayerOffer &&
            preMatchStage === 'NONE' &&
            !showMatchIntro &&
            !showQuestReveal &&
            hasEnteredArena &&
            !hotPlayerPickerHidden && (
            <HotPlayerMysteryPickerModal
              offer={hotPlayerOffer}
              onViewSquad={() => setHotPlayerPickerHidden(true)}
              onPickHotPlayer={(offerId, slotIndex) => {
                playCardPlace(settings.soundEnabled);
                onDismissError();
                sendWs({ type: 'MYSTERY_PICK_HOT_PLAYER', offerId, slotIndex });
              }}
            />
          )}

          {isMysteryMode &&
            !isEnded &&
            mysteryDraft &&
            (mysteryDraft.phase === 'CLUES' || mysteryDraft.phase === 'PICKING') &&
            hiddenDraftKey !== draftPhaseKey &&
            preMatchStage === 'NONE' &&
            !showMatchIntro &&
            !showQuestReveal &&
            hasEnteredArena &&
            !isMyHotPlayerPick &&
            !hotPlayerOffer &&
            !isPowerFlipActive &&
            !showSnatchOverlay &&
            !showShieldOverlay &&
            !showPowerFlipPicker &&
            !showHotTradeModal && (
            <MysteryDraftPage
              goal={
                !isHotRevealed
                  ? `Quest: ${questState?.myObjective.name ?? ''} · First find 5 Gold or higher players`
                  : `Quest: ${questState?.myObjective.name ?? ''} · Hot Player ${sm.specialCard?.name ?? ''} (${getHotTeammateGroupLabel(effectiveSpecialCard)})`
              }
              image={
                cricket ? '/assets/squadbreak/cricket-night.jpg' : '/assets/squadbreak/stadium-night.jpg'
              }
              draft={mysteryDraft}
              seats={room.seats}
              mySeatIndex={sm.mySeatIndex}
              myPitchSlots={sm.myPitchSlots}
              myShield={sm.myShield ?? null}
              specialCard={effectiveSpecialCard ?? null}
              league={sm.league}
              squadPoints={myLiveScore.totalMatchPoints}
              questObjective={questState?.myObjective ?? null}
              hotPlayerRevealed={isHotRevealed}
              serverError={serverError}
              onViewSquad={() => setHiddenDraftKey(draftPhaseKey)}
              onPickCard={(draftId, slotIndex) => {
                playCardDraw(settings.soundEnabled);
                onDismissError();
                sendWs({ type: 'MYSTERY_DRAFT_PICK_CARD', draftId, slotIndex });
              }}
              onPlaceCard={(draftId, athleteId, slotKey) => {
                playCardPlace(settings.soundEnabled);
                onDismissError();
                sendWs({ type: 'MYSTERY_DRAFT_PLACE_CARD', draftId, athleteId, slotKey });
              }}
              onDiscardCard={(draftId, athleteId) => {
                playCardDiscard(settings.soundEnabled);
                onDismissError();
                sendWs({ type: 'MYSTERY_DRAFT_DISCARD_CARD', draftId, athleteId });
              }}
            />
          )}

          {isMysteryMode && !isEnded && showSnatchOverlay && sm.snatch && (
            <SnatchOverlay
              opponents={sm.seatSummaries.filter((s) => s.seatIndex !== sm.mySeatIndex)}
              myPitchSlots={sm.myPitchSlots}
              specialCard={effectiveSpecialCard ?? null}
              pending={sm.snatch.myPending}
              myLastResult={sm.snatch.myLastResult}
              serverError={serverError}
              onAttemptSnatch={(targetSeatIndex) => {
                playCardPlace(settings.soundEnabled);
                onDismissError();
                sendWs({ type: 'MYSTERY_SNATCH_ATTEMPT', targetSeatIndex });
              }}
              onPickTarget={(attemptId, targetSlotKey) => {
                playCardPlace(settings.soundEnabled);
                onDismissError();
                sendWs({ type: 'MYSTERY_SNATCH_PICK_TARGET', attemptId, targetSlotKey });
              }}
              onConfirmSwap={(attemptId, slotKey) => {
                playCardPlace(settings.soundEnabled);
                onDismissError();
                sendWs({ type: 'MYSTERY_SNATCH_CONFIRM', attemptId, slotKey });
              }}
              onClose={() => setShowSnatchOverlay(false)}
            />
          )}

          {isMysteryMode && !isEnded && showShieldOverlay && sm.myShield && (
            <ShieldOverlay
              candidates={Object.entries(sm.myPitchSlots)
                .filter(
                  (entry): entry is [string, PlayerCard] =>
                    Boolean(entry[1]) &&
                    !isLegendCard(entry[1]!) &&
                    isSpecialPlayerTeammate(entry[1]!, effectiveSpecialCard)
                )
                .map(([slotKey, card]) => ({
                  slotKey,
                  card,
                  label: `${positionLabel(card.position)}`,
                }))}
              serverError={serverError}
              onConfirmShield={(slotKey) => {
                playCardPlace(settings.soundEnabled);
                onDismissError();
                sendWs({ type: 'MYSTERY_SHIELD_SET', slotKey });
                setShowShieldOverlay(false);
              }}
              onClose={() => setShowShieldOverlay(false)}
            />
          )}

          {isMysteryMode &&
            !isEnded &&
            sm.powerFlip &&
            (showPowerFlipPicker || (powerFlipEvent?.myCard && powerFlipEvent.status !== 'RETURNED')) && (
              <PowerFlipOverlay
                choices={sm.powerFlip.eligiblePowerIds.map((pid) => {
                  const def = POWER_CARD_BY_ID[pid];
                  const ev = myLiveScore.powerEvals[pid];
                  const status = ev?.status ?? 'UNAVAILABLE';
                  return {
                    powerId: pid,
                    title: def.title,
                    categoryLabel: def.category === 'BONUS' ? 'Bonus Power' : 'Trade Power',
                    cardNode: (
                      <SpecPowerTradingCard
                        powerId={pid}
                        runtimeStatus={status}
                        chip={getPowerCardChip(ev, true)}
                        progressText={ev?.progressText}
                        matchPlayerAspect
                      />
                    ),
                  };
                })}
                event={
                  powerFlipEvent
                    ? {
                        eventId: powerFlipEvent.eventId,
                        status: powerFlipEvent.status,
                        flippedPowerTitle:
                          POWER_CARD_BY_ID[powerFlipEvent.flippedPowerId]?.title ??
                          powerFlipEvent.flippedPowerId,
                        myCard: powerFlipEvent.myCard,
                      }
                    : null
                }
                myPitchSlots={sm.myPitchSlots}
                serverError={serverError}
                onTriggerFlip={(powerId) => {
                  playCardPlace(settings.soundEnabled);
                  onDismissError();
                  sendWs({ type: 'MYSTERY_POWER_FLIP_TRIGGER', powerId: powerId as PowerCardId });
                }}
                onAssignSlot={(eventId, slotKey) => {
                  playCardPlace(settings.soundEnabled);
                  sendWs({ type: 'MYSTERY_POWER_FLIP_ASSIGN_SLOT', eventId, slotKey });
                }}
                onRejectCard={(eventId) => {
                  playCardDiscard(settings.soundEnabled);
                  sendWs({ type: 'MYSTERY_POWER_FLIP_REJECT', eventId });
                }}
                onClosePicker={() => setShowPowerFlipPicker(false)}
              />
            )}

          {isMysteryMode && !isEnded && showHotTradeModal && sm.myHotTrade && (
            <HotTradeModal
              hotTrade={sm.myHotTrade}
              serverError={serverError}
              onTradeLegend={(legendSlotKey) => {
                playCardPlace(settings.soundEnabled);
                onDismissError();
                sendWs({ type: 'MYSTERY_HOT_TRADE', legendSlotKey });
              }}
              onClose={() => setShowHotTradeModal(false)}
            />
          )}

          {isMysteryMode &&
            !isEnded &&
            showQuestReveal &&
            questState &&
            preMatchStage === 'NONE' &&
            hasEnteredArena && (
              <QuestRevealedOverlay
                quest={questState}
                onDismiss={() => {
                  if (questMatchKey) {
                    setSessionFlag(`${QUEST_SEEN_PREFIX}${questMatchKey}`);
                  }
                  setShowQuestReveal(false);
                }}
              />
            )}

          {isMysteryMode && !isEnded && questState?.latestEvent && (
            <QuestEventToast event={questState.latestEvent} />
          )}

          {isMysteryMode && !isEnded && incomingSnatchNotice && (
            <div className="sb-snatch-incoming-toast" role="status" aria-live="polite">
              <div className="min-w-0">
                {incomingSnatchNotice.blockedByShield ? (
                  <>
                    <strong className="text-cyan-300">Shield Blocked!</strong>{' '}
                    <strong className="text-[#FDE047]">{incomingSnatchNotice.initiatorName}</strong>{' '}
                    tried to snatch <strong>{incomingSnatchNotice.snatchedName}</strong> — your
                    Shield protected them!
                  </>
                ) : (
                  <>
                    <strong className="text-[#FDE047]">{incomingSnatchNotice.initiatorName}</strong>{' '}
                    snatched <strong>{incomingSnatchNotice.snatchedName}</strong> from your XI — you
                    received <strong>{incomingSnatchNotice.givenName}</strong>.
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIncomingSnatchNotice(null)}
                className="sb-snatch-incoming-close"
                aria-label="Dismiss Snatch notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

        {/* CANONICAL SPEC POWER ACTIVATION & WIDESCREEN LEGEND TRADE MODAL (Trade cards only) */}
        {selectingPowerId &&
          (cricket || POWER_CARD_BY_ID[selectingPowerId].category === 'TRADE') &&
          myLiveScore.powerEvals[selectingPowerId] && (() => {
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
              specialCard={effectiveSpecialCard}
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

        {/* STAGE 1: DRAW YOUR FORMATION */}
        {preMatchStage === 'FORMATION' && (() => {
          const myFrm = resolveFormation(sm.myFormationId);
          return (
            <FormationRevealStage
              asOverlay
              league={sm.league}
              modeLabel={activeModeDef.title}
              formation={myFrm}
              fourLines={soccerFourLines}
              revealed={formationRevealed}
              isDrawing={isDrawingFormation}
              ctaLabel="START"
              onDraw={handleDrawMultiplayerFormation}
              onKickoff={() => {
                playCardPlace(settings.soundEnabled);
                setPreMatchStage('RULES');
              }}
            />
          );
        })()}

        {/* STAGE 2: SQUAD RULES */}
        {preMatchStage === 'RULES' && (
          <SquadRulesPage
            mode="mystery"
            league={sm.league}
            onKickoff={() => {
              playCardPlace(settings.soundEnabled);
              if (sm.specialCard && isHotRevealed) {
                setPreMatchStage('SPECIAL');
              } else {
                setSessionFlag(`${INTRO_DONE_PREFIX}${matchIntroKey}`);
                setPreMatchStage('NONE');
                setShowMatchIntro(false);
                setHasEnteredArena(true);
              }
            }}
          />
        )}

        {/* The Hot Player: before the match when already known, and on demand */}
        {(preMatchStage === 'SPECIAL' || showMatchIntro) && sm.specialCard && isHotRevealed && (
          <HotPlayerModal
            card={sm.specialCard}
            teammates={myLiveScore.metrics.specialTeammatesCount}
            actionLabel={hasEnteredArena && preMatchStage !== 'SPECIAL' ? undefined : (cricket ? 'Start match' : 'Kickoff')}
            onOpenRulebook={
              preMatchStage === 'SPECIAL'
                ? undefined
                : () => {
                    setShowMatchIntro(false);
                    setShowRulebook(true);
                  }
            }
            onClose={() => {
              setSessionFlag(`${INTRO_DONE_PREFIX}${matchIntroKey}`);
              setPreMatchStage('NONE');
              setShowMatchIntro(false);
              setHasEnteredArena(true);
            }}
          />
        )}

        {/* SHARED WIDESCREEN VICTORY & RESULTS OVERLAY (100% Single Player Parity + Room Leaderboard) */}
        {isEnded && showResultsModal && (
          <VictoryResultsOverlay
            endedByGameUp={resolvedFinishType !== 'EMPTY_DECK'}
            finishLabel={sm.finishReason ?? 'Match Complete'}
            victoryType={resolvedFinishType}
            modeId={activeModeDef.id}
            rankingsTable={soccerRankingsTable}
            mySeatIndex={sm.mySeatIndex}
            winnerSeatIndex={sm.winnerSeat}
            noQualifiedWinner={isMysteryMode && Boolean(sm.mysteryNoQualifiedWinner)}
            primaryActionLabel={primaryRematchLabel}
            secondaryActionLabel={room.isHost ? 'Back to Lobby' : 'Leave Room'}
            series={room.series}
            seriesSeats={room.seats}
            questSummary={
              isMysteryMode && questState
                ? {
                    objectiveName: questState.myObjective.name,
                    hotPlayerName: sm.specialCard?.name ?? null,
                    roundsPlayed: questState.roundNumber,
                    incomplete: questState.incompleteQuest,
                  }
                : null
            }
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
            sm.league,
          onOpenRulebook: () => setShowRulebook(true),
          careerXpToast,
        })}

          {showRulebook && <RulebookPage initialMode="mystery" onClose={() => setShowRulebook(false)} />}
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
        <span className="font-mono text-xs font-extrabold text-white/90 bg-black/65 px-1.5 rounded">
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
          <div className="flex items-center gap-2 min-w-0 overflow-hidden text-xs">
            <span className="font-mono font-bold text-amber-300 bg-amber-950/60 border border-amber-400/40 px-1.5 py-0.5 rounded text-xs whitespace-nowrap shrink-0">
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
              className={`font-mono text-xs font-bold truncate ${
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
                className={`inline-flex items-center gap-1 h-7 px-2.5 text-xs font-bold rounded-md border whitespace-nowrap shrink-0 ${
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
                <span className="text-xs font-bold text-white whitespace-nowrap flex items-center gap-1.5">
                  <User className="w-3 h-3 text-blue-300 shrink-0" aria-hidden="true" />
                  {formatManagerLabel(s.displayName, isMe)}
                </span>
                {(isMe || isEnded) && (
                  <span className="font-mono text-xs font-bold text-amber-200 tabular-nums shrink-0">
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
              <div className="flex items-center justify-between gap-1 font-mono text-xs uppercase text-sky-300 font-bold">
                <span>Starting 5</span>
                <span className={displayedNbaScore.isLegalLineup || displayedNbaScore.eliteMaxUsed ? 'text-sky-300' : 'text-amber-300'}>
                  {displayedNbaScore.legalPositionCount}/5 Legal
                </span>
              </div>
              <div className="font-display text-xl font-extrabold text-amber-300 tabular-nums leading-tight">
                {displayedNbaScore.totalScore}{' '}
                <span className="text-xs text-amber-200">PTS</span>
              </div>
              <div className="text-xs text-slate-200">
                East: {displayedEastCount} · West: {displayedWestCount}
              </div>
              {displayedNbaScore.featuredMultiplierBonus > 0 && (
                <div className="font-mono text-xs text-sky-300 tabular-nums">
                  +{displayedNbaScore.featuredMultiplierBonus}P featured 2X
                </div>
              )}
              {displayedNbaScore.allStarModeBonus > 0 && (
                <div className="font-mono text-xs text-amber-300 tabular-nums">
                  +{displayedNbaScore.allStarModeBonus}P All-Star ({displayedNbaScore.allStarCount})
                </div>
              )}
              {displayedNbaScore.conferenceSynergyBonus > 0 && (
                <div className="font-mono text-xs text-blue-300 tabular-nums">
                  +{displayedNbaScore.conferenceSynergyBonus}P conf 4/5
                </div>
              )}
              {displayedNbaScore.powerCardBonus > 0 && (
                <div className="font-mono text-xs text-sky-300 tabular-nums">
                  +{displayedNbaScore.powerCardBonus}P powers
                </div>
              )}
            </div>
          </div>

          {/* Top-Right Featured NBA Player (Always Visible Inside 1920x1080 Canvas) */}
          {nm.featuredPlayer && (
            <div className="flex flex-col items-center gap-1 absolute top-3 right-3 z-20 sb-special-card">
              <div className="font-mono text-xs font-extrabold tracking-wider text-amber-300 bg-black/75 border border-amber-400/50 px-1.5 py-0.5 rounded uppercase whitespace-nowrap">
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
                <span className="font-mono text-xs font-bold text-sky-300 uppercase">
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
                    className={`h-7 px-2.5 rounded-md text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                      nm.pickedFromDiscardId === nm.myDrawnCard.id
                        ? 'bg-white/10 text-white/40 cursor-not-allowed'
                        : 'bg-rose-600 text-white hover:bg-rose-500'
                    }`}
                  >
                    {nm.pickedFromDiscardId === nm.myDrawnCard.id ? 'Must Swap' : 'Throw'}
                  </button>
                ) : (
                  <span className="font-mono text-xs text-amber-300 font-bold">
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
                  className={`font-mono text-xs font-bold uppercase ${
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
                    className="h-7 px-2.5 rounded-md bg-amber-400 text-slate-950 text-xs font-extrabold hover:bg-amber-300 cursor-pointer whitespace-nowrap shrink-0"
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
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="font-display text-xs font-bold text-white">NBA Power Cards</span>
              <span className="text-amber-300 font-bold">+{nm.myPowerBonusPts} PTS Bonus</span>
            </div>
            <div
              className={`grid gap-1.5 ${
                nm.mode === 'EAST' || nm.mode === 'WEST'
                  ? 'grid-cols-2 grid-cols-4'
                  : 'grid-cols-3 sm:grid-cols-5'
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

            <div className="rounded-lg border border-white/10 bg-black/45 px-2.5 py-1.5 text-xs font-mono text-slate-300 truncate">
              {nm.logs[0] ?? 'Match in progress...'}
            </div>
          </div>
        </div>
      </div>

      {/* NBA LEGEND TRADE MODAL (Full Canonical Pool + Position Filter + Owned Duplicate Guard) */}
      <Modal
        open={nbaLegendModal}
        onClose={() => {
          setNbaLegendModal(false);
          setPendingNbaLegend(null);
          setNbaLegendPosFilter('ALL');
        }}
        ariaLabel="NBA Legend Trade"
        size="lg"
        zLayer="overlay"
        panelClassName="border-amber-400/40 bg-[#081224]/95"
        title={
          pendingNbaLegend
            ? `Select Starting 5 Spot for ${pendingNbaLegend.name}`
            : `Sign a Retired NBA Legend (${nbaUnusedLegendTeams.join(', ')})`
        }
        subtitle="LEGENDARY POWER CARD · RETIRED NBA LEGENDS ONLY (10 PTS)"
        bodyClassName="p-3.5 sm:p-4"
      >
        {!pendingNbaLegend ? (
          <div className="space-y-3">
            <Tabs
              ariaLabel="Filter NBA Legends by position"
              variant="segmented"
              value={nbaLegendPosFilter}
              onChange={setNbaLegendPosFilter}
              items={(['ALL', ...NBA_POSITIONS] as const).map((pos) => ({
                id: pos,
                label: pos,
              }))}
            />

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
                    <div className="text-center font-mono text-xs font-bold text-amber-300">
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
            <Button variant="ghost" size="sm" onClick={() => setPendingNbaLegend(null)}>
              ← Back to Legend Selection
            </Button>
          </div>
        )}
      </Modal>

      {/* NBA FEATURED PLAYER SPOTLIGHT MODAL */}
      {nm.featuredPlayer && (
        <Modal
          open={showNbaFeaturedModal}
          onClose={() => setShowNbaFeaturedModal(false)}
          ariaLabel="Featured NBA Player"
          size="sm"
          zLayer="overlay"
          panelClassName="border-amber-400/50 bg-[#081224]/95"
          title={
            <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-amber-300">
              <Star className="w-4 h-4 fill-current shrink-0" />
              <span>FEATURED PLAYER · 2X TEAMMATES</span>
            </div>
          }
          bodyClassName="p-4 space-y-3 text-center"
        >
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
        </Modal>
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

        {showRulebook && <RulebookPage initialMode="mystery" onClose={() => setShowRulebook(false)} />}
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

  const legacyMatch =
    room.match && room.match.kind !== 'nba10' && room.match.kind !== 'nfl11' ? room.match : null;
  const rankedSeats = legacyMatch
    ? [...legacyMatch.seatSummaries].sort((a, b) => b.liveScore - a.liveScore)
    : [];
  const myRematchVoted = room.rematchVotes.includes(room.mySeatIndex);

  return (
    <>
      <RoomMenuModal
        open={showMenuModal}
        onClose={() => setShowMenuModal(false)}
        roomName={room.roomName}
        roomCode={room.code}
        subtitle={[...activeRuleLabels, leagueInfo].join(', ')}
        copied={copiedLink}
        soundEnabled={settings.soundEnabled}
        fullscreen={isOverlayMode}
        onRulebook={onOpenRulebook}
        onCopyInvite={handleCopyInvite}
        onProfile={onOpenProfile}
        onToggleFullscreen={handleToggleFullscreen}
        onToggleSound={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
        onSettings={onOpenSettings}
        onRematch={isEnded && room.isHost ? () => sendWs({ type: 'REMATCH' }) : undefined}
        onReturnToLobby={room.isHost && isDevUiEnabled() ? () => sendWs({ type: 'RETURN_TO_LOBBY' }) : undefined}
        onLeave={onLeaveRoom}
        onHome={onReturnHome}
      />

      {/* POST-MATCH RESULTS, ROOM LEADERBOARD & REMATCH MODAL */}
      {isEnded && legacyMatch && (
        <Modal
          open={showResultsModal}
          onClose={() => setShowResultsModal(false)}
          ariaLabel="Match Results and Room Leaderboard"
          size="md"
          zLayer="overlay"
          title={
            <div className="flex items-center gap-2.5 min-w-0">
              <Trophy className="w-5 h-5 text-amber-300 shrink-0" />
              <span className="truncate">
                {legacyMatch.winnerSeat === room.mySeatIndex
                  ? 'Victory! You Won the Match'
                  : `${rankedSeats[0]?.displayName ?? 'Opponent'} Wins Match #${room.matchNumber || 1}`}
              </span>
            </div>
          }
          subtitle={`${room.roomName} · ${
            legacyMatch.kind === 'soccer' && legacyMatch.finishReason
              ? `${legacyMatch.finishReason} · Click Inspect to view any XI.`
              : 'All opponent squads revealed — click Inspect to view any lineup.'
          }`}
          bodyClassName="p-4 sm:p-5 space-y-4"
          footer={
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <Button variant="ghost" size="sm" onClick={onLeaveRoom}>
                Leave Room
              </Button>
              <div className="flex flex-wrap items-center gap-2 ml-auto">
                {room.isHost ? (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => sendWs({ type: 'RETURN_TO_LOBBY' })}
                      leftIcon={<Users className="w-4 h-4" />}
                    >
                      Lobby
                    </Button>
                    <Button
                      variant="gold"
                      size="sm"
                      onClick={() => sendWs({ type: 'REMATCH' })}
                      leftIcon={<RotateCcw className="w-4 h-4" />}
                    >
                      Rematch{room.rematchVotes.length > 0 ? ` (${room.rematchVotes.length} Ready)` : ''}
                    </Button>
                  </>
                ) : (
                  <Button
                    variant={myRematchVoted ? 'primary' : 'gold'}
                    size="sm"
                    onClick={() => sendWs({ type: 'REMATCH' })}
                    leftIcon={<RotateCcw className="w-4 h-4" />}
                  >
                    {myRematchVoted ? 'Ready for Rematch' : 'Vote Rematch'}
                  </Button>
                )}
              </div>
            </div>
          }
        >
          {/* Segmented Tab Switcher: Match Results | Room Leaderboard */}
          <Tabs
            ariaLabel="Results View"
            variant="segmented"
            value={resultsTab}
            onChange={setResultsTab}
            className="w-full grid grid-cols-2"
            items={[
              {
                id: 'match' as const,
                label: `Match #${room.matchNumber || 1} Results`,
                icon: <BarChart3 className="w-3.5 h-3.5 shrink-0" />,
              },
              {
                id: 'leaderboard' as const,
                label: 'Room Leaderboard',
                icon: <Trophy className="w-3.5 h-3.5 shrink-0" />,
              },
            ]}
          />

            {resultsTab === 'match' ? (
              <>
                {careerXpToast && (
                  <div className="rounded-xl border border-blue-400/45 bg-blue-950/55 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <Award className="w-4 h-4 text-amber-300 shrink-0" />
                      <div>
                        <span className="font-bold text-white">+{careerXpToast.xpEarned} Career XP Earned</span>
                        <span className="text-slate-300 ml-2 font-mono text-xs">({careerXpToast.breakdown})</span>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                      {careerXpToast.rankTitle} · {careerXpToast.totalXp.toLocaleString()} XP
                    </span>
                  </div>
                )}

                <div className="space-y-2">
                  {rankedSeats.map((s, idx) => {
                    const isWinner = s.seatIndex === legacyMatch.winnerSeat;
                    const isMe = s.seatIndex === room.mySeatIndex;
                    const revealedBd =
                      legacyMatch.kind === 'soccer'
                        ? legacyMatch.revealedSquads?.[s.seatIndex]?.scoreBreakdown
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
                            <div className="font-mono text-xs text-slate-300 truncate">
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
                            className="px-2.5 py-1 rounded-lg border border-white/20 bg-white/10 text-xs font-bold text-white hover:bg-white/20 cursor-pointer"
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
                          <div className="font-mono text-xs text-slate-300 tabular-nums">
                            {entry.wins} {entry.wins === 1 ? 'Win' : 'Wins'} · {entry.matchesPlayed} MP · Best {entry.bestScore}P · Last {entry.lastScore}P
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-display text-lg font-black text-amber-300 tabular-nums">
                          {entry.totalPoints}P
                        </div>
                        <div className="font-mono text-xs text-slate-400">
                          Total
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

        </Modal>
      )}
    </>
  );
}
