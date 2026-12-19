import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { FormationRevealStage } from './FormationRevealStage';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Check,
  Clock,
  Copy,
  Flame,
  Gavel,
  Home,
  Lock,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Settings,
  Shield,
  Trophy,
  Unlock,
  User,
  Users,
  Volume2,
  VolumeX,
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
  resolveFormation,
} from '../data/gddData';
import {
  AUCTION_MODE_DEF,
  MYSTERY_POWER_CARDS,
} from '../data/gameModesRegistry';
import { POWER_CARD_BY_ID, type PowerCardId } from '../data/powerCardsRegistry';
import {
  getSinglePlayerCardBasePoints,
  isLegendCard,
  isSpecialPlayerTeammate,
} from '../data/playerMetadata';
import {
  AUCTION_BID_INCREMENT,
  AUCTION_BID_TURN_SECONDS,
  AUCTION_DEFAULT_CONFIG,
  getPlayerMinDiscardPrice,
} from '../config/auctionConfig';
import { scoreSinglePlayerSquad, signedModePenalty } from '../engine/matchEngine';
import { TEAMMATE_SYNERGY_RULES } from '../config/rulesConfig';
import { formatManagerLabel } from '../utils/managerLabel';
import { extractSlotPositionFromKey } from '../engine/objectiveValidators';
import {
  createInitialMatchPowerState,
  getAllEligibleLegendsForPool,
  shouldRestrictLegendsToSelectedLeague,
  type MatchUnavailablePool,
  type PowerCardEvaluation,
} from '../engine/powerCardEngine';
import type {
  ClientWsMessage,
  MultiplayerRoomSnapshot,
  SoccerMatchSnapshot,
} from '../types/multiplayer';
import {
  GameSettings,
  isBrowserFullscreenActive,
  tryEnterBrowserFullscreen,
  tryExitBrowserFullscreen,
} from '../utils/gameSettings';
import { playCardDraw, playCardPlace } from '../utils/soundFx';
import { getFormationVisualRows, useFormationCardSize } from '../hooks/useAdaptiveArena';
import { isDevUiEnabled } from '../config/testingConfig';
import type { ArenaParticipantItem } from './AdaptiveArenaSystem';
import { CanvasInspectToggleButton, GameViewport } from './GameViewport';
import { WhistleIcon } from './ArenaVisuals';
import {
  MatchIntroOverlay,
  MatchRankingRow,
  VictoryResultsOverlay,
} from './GameOverlays';
import { PlayerTradingCard, SpecialHeroCard } from './PlayerTradingCard';
import { AUCTION_POWER_CARD_ART, SpecPowerTradingCard } from './PowerTradingCard';
import { GoldenCoinIcon } from './GoldenCoinIcon';
import {
  LazyAuctionMarketModal,
  LazySpecPowerActivationModal,
  PickerModalFallback,
  prefetchAuctionMarketModal,
  prefetchSpecPowerActivationModal,
} from './lazyArenaModals';
import { DeckCardBack } from './DeckCardBack';
import { MultiplayerModeRulesModal } from './MultiplayerModeRulesModal';
import { RulebookModal } from './RulebookModal';

const AuctionCountdownText: React.FC<{
  expiresAt?: number | null;
  active: boolean;
  paused?: boolean;
  format?: 'clock' | 'sec' | 'paren';
  fallback?: string;
  className?: string;
  urgentClassName?: string;
}> = React.memo(
  ({
    expiresAt,
    active,
    paused = false,
    format = 'sec',
    fallback = '00:10',
    className,
    urgentClassName,
  }) => {
    const [sec, setSec] = useState<number>(() =>
      active && expiresAt
        ? Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000))
        : AUCTION_BID_TURN_SECONDS
    );

    useEffect(() => {
      if (!active || !expiresAt) {
        setSec(AUCTION_BID_TURN_SECONDS);
        return;
      }
      const sync = () => {
        const next = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
        setSec((prev) => (prev === next ? prev : next));
      };
      sync();
      if (paused) return;
      const id = window.setInterval(sync, 250);
      return () => window.clearInterval(id);
    }, [active, expiresAt, paused]);

    if (!active || !expiresAt) {
      return <span className={className}>{fallback}</span>;
    }
    const text = paused
      ? format === 'paren'
        ? '(PAUSED)'
        : 'PAUSED'
      : format === 'clock'
      ? `00:${String(sec).padStart(2, '0')}`
      : format === 'paren'
      ? `(${sec}s)`
      : `${sec}s`;
    const isUrgent = !paused && sec <= 3;
    return (
      <span
        className={`${className ?? ''} ${
          paused
            ? 'text-amber-200'
            : isUrgent
            ? urgentClassName ?? 'text-rose-200 animate-pulse font-black'
            : ''
        }`}
      >
        {text}
      </span>
    );
  }
);

const AuctionTimerBar: React.FC<{
  expiresAt?: number | null;
  durationSec: number;
  active: boolean;
  paused?: boolean;
}> = React.memo(({ expiresAt, durationSec, active, paused = false }) => {
  const barRef = useRef<HTMLDivElement | null>(null);
  const [isUrgent, setIsUrgent] = useState(false);

  useEffect(() => {
    const el = barRef.current;
    if (!el || !active || !expiresAt) {
      if (el) el.style.transform = 'scaleX(0)';
      setIsUrgent(false);
      return;
    }
    let rafId = 0;
    const totalMs = Math.max(1000, durationSec * 1000);
    const updateBar = () => {
      const remaining = Math.max(0, expiresAt - Date.now());
      const ratio = Math.max(0, Math.min(1, remaining / totalMs));
      el.style.transform = `scaleX(${ratio.toFixed(4)})`;
      const urgent = !paused && remaining <= 3000;
      el.style.backgroundColor = paused ? '#60a5fa' : urgent ? '#f43f5e' : '#fbbf24';
      setIsUrgent((prev) => (prev === urgent ? prev : urgent));
      return remaining;
    };
    const tick = () => {
      const remaining = updateBar();
      if (!paused && remaining > 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    updateBar();
    if (!paused) {
      rafId = window.requestAnimationFrame(tick);
    }
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [active, expiresAt, durationSec, paused]);

  if (!active) return null;
  return (
    <div
      className={`w-full bg-[#020A22] overflow-hidden transition-all ${
        isUrgent
          ? 'h-1.5 shadow-[0_0_10px_rgba(244,63,94,0.75)]'
          : 'h-1'
      }`}
    >
      <div
        ref={barRef}
        className={`h-full w-full origin-left will-change-transform ${
          isUrgent ? 'animate-pulse bg-rose-500' : 'bg-amber-400'
        }`}
      />
    </div>
  );
});

interface AuctionModeArenaProps {
  room: MultiplayerRoomSnapshot;
  sm: SoccerMatchSnapshot;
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
  browserFs: boolean;
  timerPaused?: boolean;
  onUiPauseChange?: (paused: boolean) => void;
  careerXpToast: {
    xpEarned: number;
    breakdown: string;
    totalXp: number;
    rankTitle: string;
    level: number;
  } | null;
  mpSpecialCardEarned: {
    card: PlayerCard;
    isNew: boolean;
    newCopyCount: number;
  } | null;
}

const PITCH_ROWS: Position[] = ['ATK', 'MID', 'DEF', 'GK'];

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

export const AuctionModeArena: React.FC<AuctionModeArenaProps> = ({
  room,
  sm,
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
  browserFs,
  timerPaused = false,
  onUiPauseChange,
  careerXpToast,
  mpSpecialCardEarned,
}) => {
  const [inspectedSeatIndex, setInspectedSeatIndex] = useState<number>(room.mySeatIndex);
  const [opponentPreviewSeat, setOpponentPreviewSeat] = useState<number | null>(null);
  const [hoveredSwapSlotKey, setHoveredSwapSlotKey] = useState<string | null>(null);
  const [selectingPowerId, setSelectingPowerId] = useState<PowerCardId | null>(null);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);
  const [showAuctionRulesOverlay, setShowAuctionRulesOverlay] = useState<boolean>(false);
  const [preMatchStage, setPreMatchStage] = useState<'NONE' | 'RULES' | 'FORMATION'>('NONE');
  const [formationRevealed, setFormationRevealed] = useState<boolean>(false);
  const [isDrawingFormation, setIsDrawingFormation] = useState<boolean>(false);
  const [showMenuModal, setShowMenuModal] = useState<boolean>(false);
  const [showRulebook, setShowRulebook] = useState<boolean>(false);
  const [showResultsModal, setShowResultsModal] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [marketModalOpen, setMarketModalOpen] = useState<boolean>(false);
  const [marketInitialTab, setMarketInitialTab] = useState<'MARKET' | 'DISCARD'>('MARKET');
  const [marketInitialPosition, setMarketInitialPosition] = useState<'ALL' | Position>('ALL');
  const [marketPreselectAthleteId, setMarketPreselectAthleteId] = useState<string | null>(null);
  const [legendsFinishedNotice, setLegendsFinishedNotice] = useState<string | null>(null);
  const [turnPowerToast, setTurnPowerToast] = useState<string | null>(null);
  const prevLegendsCountRef = useRef<number | null>(null);
  const shownIntroKeyRef = useRef<string | null>(null);
  const formationTimerRef = useRef<number | null>(null);

  const pitchStageRef = useRef<HTMLDivElement | null>(null);
  const isEnded = room.status === 'ENDED';
  const isLocalSolo =
    room.myPlayerId === 'local-human' || room.code === 'SOLO' || room.code === 'SOLO-TEST';

  const auctionState = sm.auctionState ?? {
    config: AUCTION_DEFAULT_CONFIG,
    activeLot: null,
    deckCounts: { GK: 0, DEF: 0, MID: 0, ATK: 0 },
    nominatorSeatIndex: 0,
    remainingDeckCount: 0,
    retiredCount: 0,
    marketPlayers: [],
    discardMarket: [],
    myCoins: AUCTION_DEFAULT_CONFIG.startingCoins,
    seatCoins: {},
    purchasedThisTurn: false,
    purchaseHistory: [],
    ownedAthleteIdsCount: 0,
    eliminatedSeats: [],
  };

  const eliminatedSeats = auctionState.eliminatedSeats ?? [];
  const amEliminated = !isEnded && eliminatedSeats.includes(sm.mySeatIndex);

  const targetPoints = auctionState.config.winningPointsTarget || 85;
  const activeLot = auctionState.activeLot;

  // Regular turn: no active discard bid, not eliminated, not ended, and it is our sequential turn
  const isMyRegularTurn =
    !isEnded &&
    !amEliminated &&
    !activeLot &&
    auctionState.nominatorSeatIndex === sm.mySeatIndex;

  // 4 Position Decks & Power Cards ONLY unlock when allowed to choose a player for bid
  const canUsePositionDecks = isMyRegularTurn && !auctionState.purchasedThisTurn;
  const canUsePowerCards = isMyRegularTurn;

  const regularTurnManagerName =
    room.seats.find((s) => s.seatIndex === auctionState.nominatorSeatIndex)?.displayName ??
    'Manager';

  const isWaitingForMySlot =
    !isEnded &&
    !amEliminated &&
    activeLot?.phase === 'ASSIGN_SLOT' &&
    activeLot.winnerSeatIndex === sm.mySeatIndex;
  const isWaitingForOtherSlot =
    !isEnded &&
    activeLot?.phase === 'ASSIGN_SLOT' &&
    activeLot.winnerSeatIndex !== sm.mySeatIndex;

  const isExcludedThrower =
    Boolean(activeLot) && activeLot!.excludedSeatIndex === sm.mySeatIndex;
  const isHighestBidder =
    Boolean(activeLot) && activeLot!.highestBidderSeat === sm.mySeatIndex;
  const hasPassedLot =
    Boolean(activeLot) && activeLot!.passedSeatIndices.includes(sm.mySeatIndex);

  const isMyBidTurn =
    !isEnded &&
    !amEliminated &&
    activeLot?.phase === 'BIDDING' &&
    activeLot.activeBidderSeatIndex === sm.mySeatIndex;

  const activeBidderName =
    activeLot?.activeBidderSeatIndex !== null && activeLot?.activeBidderSeatIndex !== undefined
      ? room.seats.find((s) => s.seatIndex === activeLot.activeBidderSeatIndex)?.displayName ??
        'Manager'
      : null;

  const bidDurationSec = activeLot?.bidTurnDurationSec ?? AUCTION_BID_TURN_SECONDS;
  const isLiveBidding = !isEnded && activeLot?.phase === 'BIDDING';

  const minRequiredBid = activeLot
    ? activeLot.highestBidderSeat === null
      ? activeLot.basePrice
      : activeLot.currentBid + activeLot.minIncrement
    : 0;

  const [customBidAmount, setCustomBidAmount] = useState<number>(minRequiredBid);
  const prevLotIdRef = useRef<string | null>(null);

  useEffect(() => {
    const currentLotId = activeLot?.lotId ?? null;
    if (!activeLot) {
      prevLotIdRef.current = null;
      const idleFirstDiscard = auctionState.discardMarket[0];
      setCustomBidAmount(
        idleFirstDiscard
          ? getPlayerMinDiscardPrice(idleFirstDiscard.player, auctionState.config)
          : 0
      );
      return;
    }
    const isNewLot = prevLotIdRef.current !== currentLotId;
    prevLotIdRef.current = currentLotId;
    setCustomBidAmount((prev) => {
      if (isNewLot) {
        return minRequiredBid;
      }
      const maxAffordable = Math.max(minRequiredBid, auctionState.myCoins);
      if (prev < minRequiredBid) return minRequiredBid;
      return Math.min(prev, maxAffordable);
    });
  }, [
    activeLot?.lotId,
    activeLot?.currentBid,
    activeLot?.basePrice,
    minRequiredBid,
    auctionState.myCoins,
    auctionState.config,
    auctionState.discardMarket,
  ]);

  const canPlaceBidNow =
    isMyBidTurn &&
    !isExcludedThrower &&
    !isHighestBidder &&
    !hasPassedLot &&
    auctionState.myCoins >= minRequiredBid;

  const canPassBidNow =
    isMyBidTurn && !isExcludedThrower && !isHighestBidder && !hasPassedLot;

  useEffect(() => {
    return () => {
      if (formationTimerRef.current !== null) {
        window.clearTimeout(formationTimerRef.current);
        formationTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (room.status === 'PLAYING' && !isLocalSolo) {
      const introKey = `${room.code}-${room.matchNumber}-${sm.league}-${sm.myFormationId}`;
      if (shownIntroKeyRef.current !== introKey) {
        shownIntroKeyRef.current = introKey;
        if (formationTimerRef.current !== null) {
          window.clearTimeout(formationTimerRef.current);
          formationTimerRef.current = null;
        }
        setFormationRevealed(false);
        setIsDrawingFormation(false);
        setPreMatchStage('RULES');
      }
    } else {
      setPreMatchStage('NONE');
    }
  }, [room.code, room.matchNumber, room.status, isLocalSolo, sm.league, sm.myFormationId]);

  const handleDrawAuctionFormation = () => {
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

  const localOverlayPaused =
    showMenuModal ||
    showAuctionRulesOverlay ||
    showRulebook ||
    showRulesModal ||
    opponentPreviewSeat !== null ||
    isDrawingFormation ||
    preMatchStage !== 'NONE' ||
    selectingPowerId !== null;

  useEffect(() => {
    onUiPauseChange?.(localOverlayPaused);
  }, [localOverlayPaused, onUiPauseChange]);

  useEffect(() => {
    if (!onUiPauseChange) return;
    return () => onUiPauseChange(false);
  }, [onUiPauseChange]);

  useEffect(() => {
    if (isEnded) {
      setShowResultsModal(true);
      setMarketModalOpen(false);
      setOpponentPreviewSeat(null);
      setHoveredSwapSlotKey(null);
    } else {
      setShowResultsModal(false);
      setInspectedSeatIndex(sm.mySeatIndex);
    }
  }, [isEnded, sm.mySeatIndex]);

  // Close market modal automatically when a live discard bidding round opens
  useEffect(() => {
    if (activeLot) {
      setMarketModalOpen(false);
    }
  }, [activeLot?.lotId]);

  useEffect(() => {
    if (!isWaitingForMySlot) {
      setHoveredSwapSlotKey(null);
    }
  }, [isWaitingForMySlot]);

  const inspectedRevealed =
    isEnded && sm.revealedSquads ? sm.revealedSquads[inspectedSeatIndex] : null;
  const inspectedSeatInfo = room.seats.find((s) => s.seatIndex === inspectedSeatIndex);

  const displayedFormationId = inspectedRevealed
    ? inspectedRevealed.formationId
    : sm.myFormationId;
  const myFormationSpec = useMemo(
    () => resolveFormation(sm.myFormationId),
    [sm.myFormationId]
  );
  const displayedFormation = useMemo(
    () => resolveFormation(displayedFormationId),
    [displayedFormationId]
  );

  const displayedVisualRows = useMemo(
    () => getFormationVisualRows(displayedFormation),
    [displayedFormation]
  );

  const formationRowCounts = useMemo(
    () => displayedVisualRows.map((row) => row.indices.length),
    [displayedVisualRows]
  );

  const pitchCardMetrics = useFormationCardSize(pitchStageRef, {
    rowCounts: formationRowCounts,
    cardAspectRatio: 5 / 7,
    reservedLeft: 12,
    reservedRight: 12,
    reservedTop: 24,
    reservedBottom: 20,
    rowHeaderHeight: 0,
    minCardWidth: 26,
    maxCardWidth: 164,
  });

  const myCards = useMemo(
    () => Object.values(sm.myPitchSlots).filter((c): c is PlayerCard => c !== null),
    [sm.myPitchSlots]
  );
  const myPowerState = sm.myPowerState ?? createInitialMatchPowerState();

  const matchUnavailablePool: MatchUnavailablePool = useMemo(
    () => ({
      athleteIds: new Set<string>(
        sm.unavailableAthleteIds && sm.unavailableAthleteIds.length > 0
          ? sm.unavailableAthleteIds
          : [
              ...myCards.map((c) => c.athleteId),
              ...(sm.specialCard ? [sm.specialCard.athleteId] : []),
            ]
      ),
      normalizedNames: new Set<string>(
        sm.unavailableNames && sm.unavailableNames.length > 0
          ? sm.unavailableNames
          : [
              ...myCards.map((c) => c.name.trim().toLowerCase()),
              ...(sm.specialCard ? [sm.specialCard.name.trim().toLowerCase()] : []),
            ]
      ),
    }),
    [sm.unavailableAthleteIds, sm.unavailableNames, myCards, sm.specialCard]
  );

  const restrictLegendsToLeague = shouldRestrictLegendsToSelectedLeague(
    AUCTION_MODE_DEF,
    sm.league
  );

  const remainingExchangeLegendsCount = useMemo(
    () =>
      getAllEligibleLegendsForPool(
        sm.league,
        myCards,
        sm.specialCard ? [sm.specialCard] : [],
        {
          restrictToSelectedLeague: restrictLegendsToLeague,
          unavailablePool: matchUnavailablePool,
        }
      ).length,
    [sm.league, myCards, sm.specialCard, restrictLegendsToLeague, matchUnavailablePool]
  );
  const legendsFinished = remainingExchangeLegendsCount === 0;

  useEffect(() => {
    const prev = prevLegendsCountRef.current;
    prevLegendsCountRef.current = remainingExchangeLegendsCount;
    const scopeLabel = restrictLegendsToLeague ? sm.league : 'Match';
    if (remainingExchangeLegendsCount === 0 && (prev === null || prev > 0)) {
      setLegendsFinishedNotice(
        `All ${scopeLabel} Legend cards for exchange are finished! No Legends remain in the trade pool.`
      );
    } else if (remainingExchangeLegendsCount > 0) {
      setLegendsFinishedNotice(null);
    }
  }, [remainingExchangeLegendsCount, restrictLegendsToLeague, sm.league]);

  useEffect(() => {
    if (!canUsePowerCards && selectingPowerId) {
      setSelectingPowerId(null);
    }
  }, [canUsePowerCards, selectingPowerId]);

  useEffect(() => {
    if (!turnPowerToast) return;
    const timer = window.setTimeout(() => setTurnPowerToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [turnPowerToast]);

  const resolvedFinishType = isEnded
    ? sm.finishReason?.includes('Deck')
      ? ('EMPTY_DECK' as const)
      : ('FINAL_WHISTLE' as const)
    : null;

  const myLiveScore = useMemo(
    () =>
      scoreSinglePlayerSquad({
        mode: AUCTION_MODE_DEF,
        league: sm.league,
        pitchSlots: sm.myPitchSlots,
        formation: myFormationSpec,
        specialCard: sm.specialCard,
        powerState: myPowerState,
        isCaller: isEnded && sm.callerSeat === sm.mySeatIndex,
        finishType: resolvedFinishType,
        selectingPowerId,
        unavailablePool: matchUnavailablePool,
        hotPlayerUnlocked: true,
      }),
    [
      sm.league,
      sm.myPitchSlots,
      myFormationSpec,
      sm.specialCard,
      myPowerState,
      isEnded,
      sm.callerSeat,
      sm.mySeatIndex,
      resolvedFinishType,
      selectingPowerId,
      matchUnavailablePool,
    ]
  );

  const displayedSlots = inspectedRevealed ? inspectedRevealed.pitchSlots : sm.myPitchSlots;
  const displayedScore = useMemo(
    () =>
      inspectedRevealed
        ? scoreSinglePlayerSquad({
            mode: AUCTION_MODE_DEF,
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
        : myLiveScore,
    [
      inspectedRevealed,
      sm.league,
      displayedSlots,
      displayedFormation,
      sm.specialCard,
      isEnded,
      sm.callerSeat,
      inspectedSeatIndex,
      resolvedFinishType,
      matchUnavailablePool,
      myLiveScore,
    ]
  );

  // Matching Hot Player teammates currently in displayed XI (for HOT TEAMMATES chart)
  const displayedHotTeammates = useMemo(() => {
    if (!sm.specialCard) return [] as Array<[string, PlayerCard]>;
    return Object.entries(displayedSlots)
      .filter((entry): entry is [string, PlayerCard] => {
        const card = entry[1];
        return Boolean(card && isSpecialPlayerTeammate(card, sm.specialCard));
      })
      .sort((a, b) => {
        const ptsDiff =
          getSinglePlayerCardBasePoints(b[1], sm.specialCard?.athleteId) -
          getSinglePlayerCardBasePoints(a[1], sm.specialCard?.athleteId);
        if (ptsDiff !== 0) return ptsDiff;
        return a[1].name.localeCompare(b[1].name);
      });
  }, [displayedSlots, sm.specialCard]);

  const displayedSummary = sm.seatSummaries.find(
    (s) => s.seatIndex === (inspectedRevealed ? inspectedSeatIndex : sm.mySeatIndex)
  );
  const mySquadPoints =
    myLiveScore.baseSquadPoints +
    myLiveScore.teammateBonusPoints +
    myLiveScore.directBonusPoints;
  const displayedSquadPoints =
    displayedScore.baseSquadPoints +
    displayedScore.teammateBonusPoints +
    displayedScore.directBonusPoints;
  const displayedTotalPoints = displayedSummary?.liveScore ?? displayedSquadPoints;
  const inspectingOther = Boolean(inspectedRevealed && inspectedSeatIndex !== sm.mySeatIndex);
  const panelScore = inspectingOther ? displayedScore : myLiveScore;
  const panelSquadPoints = inspectingOther ? displayedSquadPoints : mySquadPoints;
  const panelPowerState = inspectingOther
    ? inspectedRevealed?.powerState ?? createInitialMatchPowerState()
    : myPowerState;

  const swapPreviewForSlot = useMemo(() => {
    if (!isWaitingForMySlot || !activeLot) return null;
    const incomingPos = activeLot.player.position;
    const results: Record<string, { beforePts: number; afterPts: number; delta: number }> = {};
    for (let idx = 0; idx < (displayedFormation.slots[incomingPos] ?? 0); idx++) {
      const slotKey = `${incomingPos}-${idx}`;
      const nextSlots = { ...sm.myPitchSlots, [slotKey]: activeLot.player };
      const nextScored = scoreSinglePlayerSquad({
        mode: AUCTION_MODE_DEF,
        league: sm.league,
        pitchSlots: nextSlots,
        formation: myFormationSpec,
        specialCard: sm.specialCard,
        powerState: myPowerState,
        isCaller: false,
        finishType: null,
        unavailablePool: matchUnavailablePool,
        hotPlayerUnlocked: true,
      });
      const afterPts =
        nextScored.baseSquadPoints +
        nextScored.teammateBonusPoints +
        nextScored.directBonusPoints;
      results[slotKey] = {
        beforePts: mySquadPoints,
        afterPts,
        delta: afterPts - mySquadPoints,
      };
    }
    return results;
  }, [
    isWaitingForMySlot,
    activeLot,
    displayedFormation.slots,
    sm.myPitchSlots,
    sm.league,
    sm.specialCard,
    myFormationSpec,
    myPowerState,
    matchUnavailablePool,
    mySquadPoints,
  ]);

  const activeHoveredSwapPreview =
    hoveredSwapSlotKey && swapPreviewForSlot ? swapPreviewForSlot[hoveredSwapSlotKey] ?? null : null;

  const canCallFinalWhistle =
    !isEnded &&
    !amEliminated &&
    !isWaitingForMySlot &&
    Boolean(sm.myCanCallFinalWhistle ?? myLiveScore.canCallFinalWhistle) &&
    myCards.length === 11;

  const outOfPosCount = useMemo(
    () =>
      Object.entries(displayedSlots).filter(([slotKey, card]) => {
        if (!card) return false;
        const pos = extractSlotPositionFromKey(slotKey);
        return Boolean(pos && card.position !== pos);
      }).length,
    [displayedSlots]
  );

  const participantItems: ArenaParticipantItem[] = sm.seatSummaries.map((s) => {
    const isMe = s.seatIndex === sm.mySeatIndex;
    const isInspected = isEnded
      ? inspectedSeatIndex === s.seatIndex
      : opponentPreviewSeat === s.seatIndex;
    const isEliminated = Boolean(s.eliminated) || eliminatedSeats.includes(s.seatIndex);
    const coins = s.coins ?? auctionState.seatCoins[s.seatIndex] ?? 0;

    let statusLabel = 'WAIT';
    let isActive = false;
    if (isEliminated) {
      statusLabel = 'ELIMINATED';
    } else if (isEnded) {
      statusLabel = isInspected ? 'VIEWING' : 'VIEW XI';
    } else if (activeLot) {
      if (activeLot.phase === 'ASSIGN_SLOT') {
        if (activeLot.winnerSeatIndex === s.seatIndex) {
          statusLabel = 'SLOTTING';
          isActive = true;
        } else {
          statusLabel = 'WAIT';
        }
      } else if (activeLot.excludedSeatIndex === s.seatIndex) {
        statusLabel = 'DISCARDED';
      } else if (activeLot.activeBidderSeatIndex === s.seatIndex) {
        statusLabel = isMe ? 'YOUR BID' : 'BIDDING';
        isActive = true;
      } else if (activeLot.highestBidderSeat === s.seatIndex) {
        statusLabel = `LEAD ${activeLot.currentBid}C`;
      } else if (activeLot.passedSeatIndices.includes(s.seatIndex)) {
        statusLabel = 'PASSED';
      } else {
        statusLabel = 'WAIT';
      }
    } else if (s.seatIndex === auctionState.nominatorSeatIndex) {
      statusLabel = isMe ? 'YOUR TURN' : 'TURN';
      isActive = true;
    }

    return {
      id: s.seatIndex,
      name: s.displayName || (isMe ? 'You' : `Player ${s.seatIndex + 1}`),
      subtitle: isEliminated ? 'Eliminated (Out of Coins)' : `${coins} Coins · ${s.formationCode}`,
      scoreLabel: isMe || isEnded ? `${s.liveScore}P` : `${s.teammatesCount ?? 0}/3 TM`,
      statusLabel,
      isYou: isMe,
      isBot: s.isBot,
      isActiveTurn: isActive,
      isEliminated,
      isInspected,
      clickable: true,
      onClick: () => {
        if (isEnded) {
          setInspectedSeatIndex(s.seatIndex);
        } else {
          setOpponentPreviewSeat((prev) => (prev === s.seatIndex ? null : s.seatIndex));
        }
      },
    };
  });

  const activeRuleForIntro: RuleCardSpec = {
    id: AUCTION_MODE_DEF.id,
    title: AUCTION_MODE_DEF.title,
    shortTag: AUCTION_MODE_DEF.category,
    category: 'Balance',
    description: AUCTION_MODE_DEF.winningConditionSummary,
    bonusPoints: 20,
    penaltyPoints: 20,
    predicateJson: AUCTION_MODE_DEF.id,
    evaluate: () => ({
      passed: myLiveScore.objectiveEval.allPassed,
      progress: `${mySquadPoints}/${targetPoints} PTS · ${myLiveScore.metrics.specialTeammatesCount}/3 TM`,
    }),
  };

  const auctionRankingsTable: MatchRankingRow[] = useMemo(
    () =>
      isEnded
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
          const breakdown = revealed?.scoreBreakdown;
          const scored = breakdown
            ? null
            : scoreSinglePlayerSquad({
                mode: AUCTION_MODE_DEF,
                league: sm.league,
                pitchSlots: seatSlots,
                formation: seatFormation,
                specialCard: sm.specialCard,
                powerState:
                  revealed?.powerState ??
                  (s.seatIndex === sm.mySeatIndex
                    ? myPowerState
                    : createInitialMatchPowerState()),
                isCaller: sm.callerSeat === s.seatIndex,
                finishType: resolvedFinishType,
                unavailablePool: matchUnavailablePool,
                hotPlayerUnlocked: true,
              });
          const seatPassedCount =
            s.objectivesCompletedCount ??
            scored?.objectiveEval.objectives.filter((o) => o.passed).length ??
            0;
          const seatTotalCount =
            s.objectivesTotalCount ?? scored?.objectiveEval.objectives.length ?? 0;
          const isSeatEliminated = Boolean(s.eliminated) || eliminatedSeats.includes(s.seatIndex);
          const baseName = formatManagerLabel(s.displayName, s.seatIndex === sm.mySeatIndex);
          const penaltyPoints =
            breakdown?.defeatPenaltyPoints ?? Math.abs(scored?.defeatPenaltyPoints ?? 0);
          const incompletePenalty =
            breakdown?.incompleteObjectivesPenaltyPoints ??
            Math.abs(scored?.incompleteObjectivesPenaltyPoints ?? 0);
          const ruleAdjustment = breakdown
            ? breakdown.ruleAdjustment < 0
              ? breakdown.ruleAdjustment
              : penaltyPoints + incompletePenalty > 0
              ? -(penaltyPoints + incompletePenalty)
              : breakdown.ruleAdjustment
            : signedModePenalty(scored?.modePenaltyPoints ?? 0);
          return {
            seatIndex: s.seatIndex,
            id: `seat-${s.seatIndex}`,
            name: isSeatEliminated ? `${baseName} · ELIMINATED` : baseName,
            formationCode: seatFormation.code,
            formationId: seatFormation.id,
            pitchSlots: seatSlots,
            count: seatCards.length,
            pitchCards: seatCards,
            basePoints: breakdown?.basePoints ?? scored?.baseSquadPoints ?? 0,
            teammateBonusPoints: breakdown?.teammateBonusPoints ?? scored?.teammateBonusPoints ?? 0,
            completionBonus: 0,
            powerBonusPts: breakdown?.powerBonusPts ?? scored?.directBonusPoints ?? 0,
            gameUpCallerBonus: breakdown?.finishBonus ?? scored?.callerBonusPoints ?? 0,
            nonGameUpPenalty: 0,
            defeatPenaltyPoints: penaltyPoints,
            incompleteObjectivesPenaltyPoints: incompletePenalty,
            isComplete: seatCards.length === 11,
            incompletePenalty: 0,
            rulePassed:
              !isSeatEliminated && (s.objectivesPassed ?? scored?.objectiveEval.allPassed ?? false),
            passedRulesCount: s.objectivesCompletedCount ?? seatPassedCount,
            totalRulesCount: s.objectivesTotalCount ?? seatTotalCount,
            ruleAdjustment,
            ruleResults: [
              {
                rule: activeRuleForIntro,
                passed:
                  !isSeatEliminated && (s.objectivesPassed ?? scored?.objectiveEval.allPassed ?? false),
                progress: isSeatEliminated
                  ? 'Eliminated (Out of Coins)'
                  : `${s.objectivesCompletedCount ?? seatPassedCount}/${
                      s.objectivesTotalCount ?? seatTotalCount
                    } Objectives`,
                adjustment: ruleAdjustment,
              },
            ],
            ruleBreakActive: false,
            koEligible: false,
            xpEligible: !isSeatEliminated && Boolean(s.xpEligible),
            netScore: s.liveScore,
            legendCount: seatCards.filter((c) => isLegendCard(c)).length,
            goldenCount: seatCards.filter(
              (c) => !isLegendCard(c) && getSinglePlayerCardBasePoints(c) === 5
            ).length,
          };
        })
        .sort((a, b) => {
          if (a.seatIndex === sm.winnerSeat) return -1;
          if (b.seatIndex === sm.winnerSeat) return 1;
          const aElim = eliminatedSeats.includes(a.seatIndex) ? 1 : 0;
          const bElim = eliminatedSeats.includes(b.seatIndex) ? 1 : 0;
          if (aElim !== bElim) return aElim - bElim;
          return b.netScore - a.netScore;
        })
    : [],
    [isEnded, sm, eliminatedSeats, myPowerState, resolvedFinishType, matchUnavailablePool]
  );

  const handleToggleFullscreen = () => {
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

  const totalMarketDeckCount =
    (auctionState.deckCounts?.GK ?? 0) +
    (auctionState.deckCounts?.DEF ?? 0) +
    (auctionState.deckCounts?.MID ?? 0) +
    (auctionState.deckCounts?.ATK ?? 0);

  const handleOpenAuctionPickDeck = () => {
    if (!canUsePositionDecks) return;
    if (totalMarketDeckCount <= 0) return;
    playCardPlace(settings.soundEnabled);
    setMarketInitialTab('MARKET');
    setMarketInitialPosition('ALL');
    setMarketPreselectAthleteId(null);
    setMarketModalOpen(true);
  };

  const handleOpenSharedDiscard = (preselectAthleteId: string | null = null) => {
    if (isEnded || amEliminated) return;
    playCardPlace(settings.soundEnabled);
    setMarketInitialTab('DISCARD');
    setMarketInitialPosition('ALL');
    setMarketPreselectAthleteId(preselectAthleteId);
    setMarketModalOpen(true);
  };

  const handleNominatePlayer = (
    _source: 'MARKET' | 'DISCARD',
    athleteId: string
  ) => {
    if (!canUsePositionDecks) return;
    playCardPlace(settings.soundEnabled);
    sendWs({ type: 'AUCTION_NOMINATE_PLAYER', athleteId });
    setMarketModalOpen(false);
  };

  const handlePlaceBid = (amount: number) => {
    if (!canPlaceBidNow) return;
    const rounded = Math.round(amount);
    if (rounded < minRequiredBid || rounded > auctionState.myCoins) return;
    playCardPlace(settings.soundEnabled);
    sendWs({ type: 'AUCTION_PLACE_BID', amount: rounded });
  };

  const handlePassBid = () => {
    if (!canPassBidNow) return;
    playCardPlace(settings.soundEnabled);
    sendWs({ type: 'AUCTION_PASS_BID' });
  };

  const handleSlotWonCard = (slotKey: string) => {
    if (!isWaitingForMySlot || !activeLot) return;
    const slotPos = extractSlotPositionFromKey(slotKey);
    if (slotPos !== activeLot.player.position) return;
    playCardPlace(settings.soundEnabled);
    sendWs({ type: 'AUCTION_ASSIGN_WON_CARD', slotKey });
  };

  const handleConfirmBonusPower = (powerId: PowerCardId) => {
    if (!canUsePowerCards) {
      setSelectingPowerId(null);
      setTurnPowerToast('Power Cards can only be used on your turn when choosing a player to bid.');
      return;
    }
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
    if (!canUsePowerCards) {
      setSelectingPowerId(null);
      setTurnPowerToast('Power Cards can only be used on your turn when choosing a player to bid.');
      return;
    }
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

  const pointsProgressPct = Math.min(100, Math.round((panelSquadPoints / targetPoints) * 100));
  const teammatesProgressPct = Math.min(
    100,
    Math.round(
      (panelScore.metrics.specialTeammatesCount / TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle) *
        100
    )
  );
  const myRematchVoted = room.rematchVotes.includes(room.mySeatIndex);
  const lotWinnerName =
    activeLot?.winnerSeatIndex !== null && activeLot?.winnerSeatIndex !== undefined
      ? room.seats.find((s) => s.seatIndex === activeLot.winnerSeatIndex)?.displayName ?? 'Manager'
      : '';

  return (
    <GameViewport
      backdropImage="/assets/aistudio/image_c83a11fa.png"
      backdropClass="bg-[#02081E]"
      themeMode="stadium"
      responsive
      onExitToMenu={onLeaveRoom}
      exitLabel="Leave Match"
    >
      <div className="sb-auction-arena relative bg-[#030A22]/30 text-slate-100">

        {/* ROW 1: COMPACT FULL-WIDTH TOP NAVIGATION BAR */}
        <header className="sb-auction-topbar-wrap relative z-20 min-w-0">
          <div className="sb-auction-topbar rounded-xl bg-gradient-to-r from-[#071844]/95 via-[#09215E]/92 to-[#071844]/95 border border-[#2563EB]/60 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center shadow-[0_8px_24px_rgba(2,10,36,0.55)] relative overflow-hidden">
            {/* Left: Game Mode Name & Selected League */}
            <div className="flex items-center gap-[clamp(4px,0.5vw,10px)] min-w-0 relative z-10">
              <span className="inline-flex items-center justify-center w-[clamp(18px,2.5dvh,28px)] h-[clamp(18px,2.5dvh,28px)] rounded-lg bg-[#0A2563] border border-[#3B82F6]/50 text-white shrink-0 shadow-sm">
                <Shield className="w-[clamp(11px,1.5dvh,16px)] h-[clamp(11px,1.5dvh,16px)] text-white" />
              </span>
              <span className="font-display text-[clamp(11px,1.05vw,18px)] font-extrabold tracking-tight truncate leading-none">
                <span className="text-white">Auction Mode</span>{' '}
                <span className="text-[#FF3B5C]">– {sm.league}</span>
              </span>
              {(!isLocalSolo || isDevUiEnabled()) && (
                <span className="sb-auction-compact-hide-xs font-mono font-bold text-sky-100 bg-[#0A225A]/90 border border-[#3B82F6]/60 px-[clamp(5px,0.5vw,10px)] py-0.5 rounded-full text-[clamp(9px,0.65vw,11px)] whitespace-nowrap shrink-0 shadow-sm">
                  {room.code}
                </span>
              )}
            </div>

            {/* Center: Current Game Status & Active Turn / Live Bidding Indicator */}
            <div className="flex items-center justify-center min-w-0 max-w-[40vw] relative z-10">
              <span
                className={`inline-flex items-center gap-1.5 px-[clamp(8px,0.8vw,14px)] py-[clamp(2px,0.35dvh,4px)] rounded-full border font-mono text-[clamp(9px,0.68vw,11.5px)] font-bold whitespace-nowrap truncate shadow-sm ${
                  timerPaused && isLiveBidding
                    ? 'border-sky-300/75 bg-sky-500/20 text-sky-100'
                    : isLiveBidding
                    ? 'border-amber-400/75 bg-amber-500/15 text-amber-100'
                    : 'border-[#3B82F6]/50 bg-[#041132]/90 text-sky-200'
                }`}
              >
                <Gavel className="w-[clamp(10px,1.2dvh,13px)] h-[clamp(10px,1.2dvh,13px)] text-amber-300 shrink-0" />
                <span className="truncate">
                  {isEnded
                    ? 'MATCH ENDED'
                    : activeLot
                    ? activeLot.phase === 'BIDDING'
                      ? `${activeLot.excludedSeatIndex !== null ? 'DISCARD BID' : 'LIVE BID'} · ${
                          isMyBidTurn
                            ? 'YOUR TURN'
                            : (activeBidderName ?? 'RIVAL').toUpperCase()
                        }`
                      : `WON · ${lotWinnerName.toUpperCase()} SLOTTING`
                    : isMyRegularTurn
                    ? 'YOUR TURN · PICK PLAYER'
                    : `${regularTurnManagerName.toUpperCase()}'S TURN`}
                </span>
                {isLiveBidding && (
                  <AuctionCountdownText
                    expiresAt={activeLot?.bidTurnExpiresAt}
                    active={isLiveBidding}
                    paused={Boolean(timerPaused)}
                    format="paren"
                    className="font-extrabold text-amber-300 tabular-nums shrink-0"
                    urgentClassName="px-1.5 py-0.5 rounded bg-rose-600 text-white font-black animate-pulse shadow-[0_0_10px_rgba(244,63,94,0.7)]"
                  />
                )}
              </span>
            </div>

            {/* Right: Available Coin Balance & Navigation / Menu Controls */}
            <div className="flex items-center justify-end gap-[clamp(4px,0.45vw,8px)] min-w-0 relative z-10">
              <div className="inline-flex items-center gap-1 h-[clamp(19px,2.9dvh,32px)] px-[clamp(6px,0.65vw,14px)] rounded-full border border-amber-400/75 bg-amber-500/15 shadow-[0_0_14px_rgba(250,204,21,0.22)] shrink-0">
                <GoldenCoinIcon className="w-[clamp(12px,1.5dvh,16px)] h-[clamp(12px,1.5dvh,16px)] shrink-0" />
                <span className="font-display text-[clamp(11px,0.88vw,14px)] font-black text-amber-300 tabular-nums leading-none">
                  {auctionState.myCoins.toLocaleString()}
                </span>
                <span className="sb-auction-compact-hide-xs font-mono text-[clamp(8.5px,0.58vw,10px)] font-bold text-amber-200/85 uppercase">
                  Coins
                </span>
              </div>

              <div className="sb-auction-compact-hide-xs">
                <CanvasInspectToggleButton tone="stadium" />
              </div>

              <button
                type="button"
                onClick={() => setShowAuctionRulesOverlay(true)}
                title="View Hot Player, Auction Rules & Power Card Chart"
                className="inline-flex items-center justify-center gap-1 h-[clamp(19px,2.9dvh,32px)] px-[clamp(6px,0.65vw,14px)] rounded-full border border-[#3B82F6]/70 bg-[#0A225A]/90 text-[clamp(9.5px,0.72vw,12px)] font-bold text-white hover:bg-[#12337E] transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
              >
                <Flame className="w-[clamp(11px,1.4dvh,14px)] h-[clamp(11px,1.4dvh,14px)] text-[#FB923C] shrink-0" />
                <span className="hidden md:inline">Hot Player &amp; Rules</span>
                <span className="md:hidden">Rules</span>
              </button>

              <span
                title={wsConnected ? 'Live Connection' : 'Reconnecting'}
                className={`inline-flex items-center justify-center w-[clamp(19px,2.9dvh,32px)] h-[clamp(19px,2.9dvh,32px)] rounded-full border border-[#3B82F6]/70 bg-[#0A225A]/90 shadow-sm shrink-0 ${
                  wsConnected ? 'text-sky-300' : 'text-amber-300'
                }`}
              >
                {wsConnected ? (
                  <Wifi className="w-[clamp(10px,1.35dvh,14px)] h-[clamp(10px,1.35dvh,14px)]" />
                ) : (
                  <WifiOff className="w-[clamp(10px,1.35dvh,14px)] h-[clamp(10px,1.35dvh,14px)]" />
                )}
              </span>

              <button
                type="button"
                onClick={() => setShowMenuModal(true)}
                aria-label="Open Room Menu"
                className="inline-flex items-center justify-center w-[clamp(19px,2.9dvh,32px)] h-[clamp(19px,2.9dvh,32px)] rounded-full border border-[#3B82F6]/70 bg-[#0A225A]/90 text-white hover:bg-[#12337E] transition-colors cursor-pointer shrink-0 shadow-sm"
              >
                <Menu className="w-[clamp(11px,1.45dvh,16px)] h-[clamp(11px,1.45dvh,16px)]" />
              </button>
            </div>
          </div>
        </header>

        {/* ROW 2: MULTIPLAYER PLAYER HEADER (2–5 Equal-Width Tabs, Usernames Only) */}
        <div className="sb-auction-participants-wrap relative z-20 min-w-0">
          <div
            className="sb-auction-participants-bar"
            style={{
              gridTemplateColumns: `repeat(${Math.max(1, participantItems.length)}, minmax(0, 1fr))`,
            }}
          >
            {participantItems.map((p) => {
              const isHighlighted = p.isActiveTurn || p.isInspected;
              const tabClasses = p.isEliminated
                ? 'border-rose-500/60 bg-gradient-to-r from-[#3B0A18]/90 via-[#571024]/90 to-[#3B0A18]/90 text-rose-200/80 line-through opacity-80'
                : p.isInspected
                ? 'border-amber-300 bg-gradient-to-r from-[#C8102E] via-[#E11D38] to-[#B91C1C] text-white shadow-[0_0_20px_rgba(250,204,21,0.45)]'
                : p.isActiveTurn
                ? 'border-[#FB7185] bg-gradient-to-r from-[#C8102E] via-[#E11D38] to-[#B91C1C] text-white shadow-[0_0_20px_rgba(225,29,56,0.5)]'
                : 'border-[#2563EB]/65 bg-gradient-to-r from-[#09215D]/92 via-[#0C2A72]/90 to-[#081C50]/92 text-sky-100 hover:border-[#60A5FA]/90 hover:brightness-110';

              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={!p.clickable}
                  onClick={p.onClick}
                  title={
                    isEnded
                      ? `Inspect ${p.name}'s Starting XI`
                      : `Preview ${p.name} (${p.subtitle ?? ''})`
                  }
                  className={`sb-auction-participant-tab min-w-0 rounded-lg border font-display font-extrabold tracking-wide uppercase flex items-center justify-center gap-1.5 transition-all ${tabClasses} ${
                    p.clickable ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <span
                    className={`truncate ${
                      isHighlighted ? 'drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)]' : ''
                    }`}
                  >
                    {p.name}
                  </span>
                  {p.subtitle && !isEnded && (
                    <span className="sb-auction-compact-hide-xs font-mono text-[clamp(8.5px,0.6vw,10px)] font-bold text-amber-200/90 tabular-nums shrink-0">
                      · {sm.seatSummaries.find((seat) => seat.seatIndex === p.id)?.coins ?? 0}C
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* FLOATING NON-LAYOUT-SHIFTING NOTICES & TOASTS */}
        {(amEliminated || serverError || (legendsFinishedNotice && !isEnded) || (turnPowerToast && !isEnded)) && (
          <div className="pointer-events-none absolute top-[clamp(52px,7.5dvh,80px)] inset-x-4 z-40 flex flex-col items-center gap-1.5">
            {amEliminated && (
              <div className="pointer-events-auto max-w-3xl w-full rounded-xl border border-rose-400/80 bg-gradient-to-r from-[#7F0D1D]/95 via-[#B91C1C]/95 to-[#7F0D1D]/95 backdrop-blur-md px-3.5 py-1.5 text-xs text-white shadow-[0_8px_24px_rgba(225,29,56,0.45)] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="font-display text-xs font-extrabold uppercase tracking-wide text-amber-200 shrink-0">
                    ELIMINATED — OUT OF COINS
                  </span>
                  <span className="text-rose-100 text-[11px] font-medium truncate">
                    Spectating remaining managers.
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {isLocalSolo && (
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'REMATCH' })}
                      className="h-6 px-2.5 rounded-lg bg-amber-300 text-slate-950 font-display text-[11px] font-extrabold uppercase hover:brightness-105 cursor-pointer"
                    >
                      New Match
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onLeaveRoom}
                    className="h-6 px-2.5 rounded-lg border border-white/30 bg-black/25 text-white font-display text-[11px] font-extrabold uppercase hover:bg-black/40 cursor-pointer"
                  >
                    {isLocalSolo ? 'Exit' : 'Leave'}
                  </button>
                </div>
              </div>
            )}

            {serverError && (
              <div className="pointer-events-auto max-w-xl w-full rounded-lg bg-rose-950/95 border border-rose-400/70 backdrop-blur-md px-3.5 py-1.5 text-xs text-rose-100 font-semibold flex items-center justify-between gap-2 shadow-lg">
                <span className="truncate">{serverError}</span>
                <button
                  type="button"
                  onClick={onDismissError}
                  className="p-0.5 hover:bg-rose-400/20 rounded cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {legendsFinishedNotice && !isEnded && (
              <div
                role="status"
                className="pointer-events-auto max-w-2xl w-full rounded-lg bg-gradient-to-r from-amber-950/95 via-rose-950/95 to-amber-950/95 border border-amber-400/75 backdrop-blur-md px-3.5 py-1.5 text-xs text-amber-100 font-semibold flex items-center justify-between gap-2 shadow-[0_6px_20px_rgba(245,158,11,0.3)]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Award className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="font-display text-xs font-extrabold uppercase tracking-wider text-amber-300 shrink-0">
                    LEGENDS FINISHED
                  </span>
                  <span className="truncate">{legendsFinishedNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setLegendsFinishedNotice(null)}
                  aria-label="Dismiss Legends finished notice"
                  className="p-0.5 hover:bg-amber-400/20 rounded cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {turnPowerToast && !isEnded && (
              <div
                role="status"
                className="pointer-events-auto max-w-xl w-full rounded-lg bg-[#08205A]/95 border border-sky-400/70 backdrop-blur-md px-3.5 py-1.5 text-xs text-sky-100 font-semibold flex items-center justify-between gap-2 shadow-lg"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="truncate">{turnPowerToast}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setTurnPowerToast(null)}
                  aria-label="Dismiss Power Card notice"
                  className="p-0.5 hover:bg-sky-400/20 rounded cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* ROW 3: PRIMARY THREE-COLUMN RESPONSIVE ARENA (20% LEFT | 53% CENTER | 27% RIGHT) */}
        <div className="sb-auction-grid relative z-10">
          {/* ==============================================================
              LEFT COLUMN (15%): SQUAD POINTS, OBJECTIVES, HOT PLAYER, HOT TEAMMATES
              ============================================================== */}
          <aside className="sb-auction-left">
            {/* A. SQUAD POINTS (Tight Intrinsic Card Without Empty Padding) */}
            <div className="min-w-0 h-[77.9792px] rounded-xl border border-[#2563EB]/75 bg-gradient-to-br from-[#0B2A70] via-[#071D52] to-[#051238] shadow-[0_8px_22px_rgba(2,10,36,0.65)] px-[clamp(8px,0.75vw,12px)] py-[clamp(6px,0.95dvh,10px)] flex items-center justify-between gap-2 relative overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-4 -left-4 w-24 h-16 bg-[#E11D38]/30 blur-xl"
              />
              <div className="relative z-10 min-w-0 flex flex-col justify-center gap-0.5 text-center flex-1">
                {inspectedRevealed && (
                  <div className="font-mono text-[clamp(8px,0.58vw,10px)] font-bold uppercase tracking-wider text-sky-200 truncate">
                    {inspectedSeatInfo?.displayName ?? 'Opponent'} · {displayedFormation.code}
                  </div>
                )}

                <div className="font-display text-[34.016px] font-extrabold text-white tabular-nums leading-none tracking-tight flex items-baseline justify-center gap-1.5 whitespace-nowrap">
                  <span>{displayedTotalPoints}</span>
                  <span className="text-[12px] sm:text-[13px] font-extrabold uppercase tracking-wider text-sky-200">
                    POINTS
                  </span>
                </div>

                <div className="font-mono text-[clamp(8.5px,0.62vw,10.5px)] text-sky-100/90 tabular-nums flex flex-wrap items-center justify-center gap-x-1 leading-tight">
                  <span className="whitespace-nowrap">
                    {panelSquadPoints}/{targetPoints} TARGET
                  </span>
                  <span className="sb-auction-compact-hide-xs whitespace-nowrap">
                    · XI {displayedScore.baseSquadPoints}P
                  </span>
                  {displayedScore.teammateBonusPoints > 0 && (
                    <span className="sb-auction-compact-hide-xs text-sky-300 font-bold whitespace-nowrap">
                      · +{displayedScore.teammateBonusPoints}P TM
                    </span>
                  )}
                  {displayedScore.directBonusPoints > 0 && (
                    <span className="sb-auction-compact-hide-xs text-amber-300 font-bold whitespace-nowrap">
                      · +{displayedScore.directBonusPoints}P PWR
                    </span>
                  )}
                </div>

                {inspectedRevealed && (
                  <button
                    type="button"
                    onClick={() => setInspectedSeatIndex(sm.mySeatIndex)}
                    className="font-mono text-[9.5px] text-amber-300 hover:text-amber-200 underline underline-offset-2 cursor-pointer"
                  >
                    Back to My XI
                  </button>
                )}
              </div>

              <div className="sb-auction-compact-hide-xs relative z-10 shrink-0 w-[clamp(24px,2vw,34px)] h-[clamp(24px,2vw,34px)] rounded-full bg-white/10 border border-white/20 flex items-center justify-center">
                <Shield className="w-[clamp(12px,1.05vw,16px)] h-[clamp(12px,1.05vw,16px)] text-white" />
              </div>
            </div>

            {/* B. AUCTION OBJECTIVES (2 Required Objectives Clearly Separated From Optional Bonus) */}
            <div className="min-w-0 rounded-xl border border-[#2563EB]/75 bg-gradient-to-b from-[#09225C] via-[#071948] to-[#051238] shadow-[0_8px_22px_rgba(2,10,36,0.6)] overflow-hidden flex flex-col">
              <div className="sb-auction-panel-hdr shrink-0 bg-gradient-to-r from-[#C8102E] via-[#E11D38] to-[#B91C1C] px-[clamp(7px,0.7vw,10px)] py-[clamp(3px,0.45dvh,6px)] flex items-center justify-between gap-1">
                <span className="sb-auction-panel-hdr-title font-display text-[clamp(8.5px,0.64vw,11px)] font-extrabold tracking-wider uppercase text-white truncate">
                  OBJECTIVES · REQUIRED
                </span>
                <span className="sb-auction-panel-hdr-meta font-mono text-[clamp(8.5px,0.62vw,11px)] font-extrabold text-white tabular-nums shrink-0">
                  {`${panelScore.objectiveEval.objectives.filter((o) => o.passed).length}/${panelScore.objectiveEval.objectives.length || 2}`}
                </span>
              </div>

              <div className="px-[clamp(7px,0.7vw,10px)] py-[clamp(5px,0.75dvh,8px)] space-y-[clamp(4px,0.65dvh,7px)]">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1 text-[clamp(9px,0.64vw,11.5px)] leading-tight">
                    <span className="font-semibold text-white truncate">
                      {targetPoints}+ Squad Points
                    </span>
                    <span
                      className={`font-mono text-[clamp(8.5px,0.58vw,10.5px)] font-bold shrink-0 tabular-nums ${
                        panelSquadPoints >= targetPoints ? 'text-amber-300' : 'text-white'
                      }`}
                    >
                      {panelSquadPoints >= targetPoints ? 'DONE' : `${panelSquadPoints}/${targetPoints}`}
                    </span>
                  </div>
                  <div className="h-[clamp(5px,0.65dvh,7px)] rounded-full bg-[#020A22] border border-[#2563EB]/45 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        panelSquadPoints >= targetPoints
                          ? 'bg-gradient-to-r from-amber-400 to-yellow-300'
                          : 'bg-gradient-to-r from-[#2563EB] to-[#60A5FA]'
                      }`}
                      style={{ width: `${pointsProgressPct}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1 text-[clamp(9px,0.64vw,11.5px)] leading-tight">
                    <span className="font-semibold text-white truncate">
                      {TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ Hot Teammates
                    </span>
                    <span
                      className={`font-mono text-[clamp(8.5px,0.58vw,10.5px)] font-bold shrink-0 tabular-nums ${
                        panelScore.metrics.specialTeammatesCount >=
                        TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle
                          ? 'text-amber-300'
                          : 'text-white'
                      }`}
                    >
                      {panelScore.metrics.specialTeammatesCount >=
                      TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle
                        ? 'DONE'
                        : `${panelScore.metrics.specialTeammatesCount}/${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}`}
                    </span>
                  </div>
                  <div className="h-[clamp(5px,0.65dvh,7px)] rounded-full bg-[#020A22] border border-[#2563EB]/45 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        panelScore.metrics.specialTeammatesCount >=
                        TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle
                          ? 'bg-gradient-to-r from-amber-400 to-yellow-300'
                          : 'bg-gradient-to-r from-[#E11D38] to-[#FB7185]'
                      }`}
                      style={{ width: `${teammatesProgressPct}%` }}
                    />
                  </div>
                </div>

                <div className="sb-auction-compact-hide-xs rounded-lg border border-sky-400/25 bg-[#041132]/85 px-2 py-1 flex items-center justify-between gap-1 text-[clamp(8.5px,0.58vw,10px)]">
                  <span className="text-sky-200/90 font-semibold truncate">
                    {TEAMMATE_SYNERGY_RULES.bonusThreshold}+ TM +{TEAMMATE_SYNERGY_RULES.bonusPoints}P · {TEAMMATE_SYNERGY_RULES.tier2BonusThreshold}+ +{TEAMMATE_SYNERGY_RULES.tier2BonusPoints}P
                  </span>
                  <span
                    className={`font-mono font-extrabold tabular-nums shrink-0 ${
                      displayedScore.teammateBonusPoints > 0 ? 'text-amber-300' : 'text-sky-100'
                    }`}
                  >
                    {displayedScore.teammateBonusPoints >= 20
                      ? 'ACTIVE +20P'
                      : displayedScore.teammateBonusPoints > 0
                      ? `ACTIVE +${displayedScore.teammateBonusPoints}P (5+ +20P)`
                      : `${displayedScore.metrics.specialTeammatesCount}/${TEAMMATE_SYNERGY_RULES.bonusThreshold} (+${TEAMMATE_SYNERGY_RULES.bonusPoints}P)`}
                  </span>
                </div>
              </div>
            </div>

            {/* C. HOT PLAYER (Centered Original Card Only, Zero Duplicate Text) */}
            <div className="min-w-0 min-h-0 h-full rounded-xl border border-[#2563EB]/75 bg-gradient-to-b from-[#09225C] via-[#071948] to-[#051238] shadow-[0_8px_22px_rgba(2,10,36,0.6)] overflow-hidden flex flex-col">
              <div className="sb-auction-panel-hdr shrink-0 bg-gradient-to-r from-[#C8102E] via-[#E11D38] to-[#B91C1C] px-[clamp(7px,0.7vw,10px)] py-[clamp(3px,0.45dvh,6px)] flex items-center justify-between gap-1">
                <span className="sb-auction-panel-hdr-title font-display text-[clamp(8.5px,0.64vw,11px)] font-extrabold uppercase tracking-wider text-white truncate">
                  HOT PLAYER
                </span>
                <span className="sb-auction-panel-hdr-meta font-mono text-[clamp(8px,0.54vw,10px)] font-extrabold text-sky-200 inline-flex items-center gap-1 shrink-0">
                  <Unlock className="w-[clamp(9px,1dvh,11px)] h-[clamp(9px,1dvh,11px)]" />
                  <span className="sb-auction-compact-hide-xs">REVEALED</span>
                </span>
              </div>

              <div className="flex-1 min-h-0 p-[clamp(3px,0.5dvh,6px)] bg-[radial-gradient(circle_at_50%_50%,rgba(234,88,12,0.22)_0%,rgba(220,38,38,0.08)_50%,transparent_78%)] overflow-hidden">
                <div className="sb-auction-card-stage">
                  {sm.specialCard ? (
                    <div className="sb-auction-card-fit-hot hover:scale-[1.03] transition-transform duration-150">
                      <SpecialHeroCard
                        card={sm.specialCard}
                        fireGlow
                        onClick={() => setShowRulesModal(true)}
                      />
                    </div>
                  ) : (
                    <div className="sb-auction-card-fit-hot aspect-[5/7] rounded-lg border border-dashed border-sky-400/35 bg-[#061436]/70 flex items-center justify-center text-xs text-sky-100/65 font-semibold">
                      No Hot Player
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* D. HOT TEAMMATES (Tight Compact Header + Clean Rows) */}
            <div className="min-w-0 min-h-0 h-full rounded-xl border border-[#2563EB]/75 bg-gradient-to-b from-[#09225C] via-[#071948] to-[#051238] shadow-[0_8px_22px_rgba(2,10,36,0.6)] overflow-hidden flex flex-col">
              <div className="sb-auction-panel-hdr shrink-0 bg-gradient-to-r from-[#C8102E] via-[#E11D38] to-[#B91C1C] px-[clamp(7px,0.7vw,10px)] py-[clamp(3px,0.45dvh,6px)] flex items-center justify-between gap-1">
                <span className="sb-auction-panel-hdr-title font-display text-[clamp(8.5px,0.64vw,11px)] font-extrabold tracking-wider uppercase text-white truncate">
                  HOT TEAMMATES
                </span>
                <span
                  className={`sb-auction-panel-hdr-meta font-mono text-[clamp(8.5px,0.62vw,11px)] font-extrabold tabular-nums shrink-0 ${
                    displayedScore.metrics.specialTeammatesCount >= 3
                      ? 'text-sky-200'
                      : 'text-white'
                  }`}
                >
                  {displayedScore.metrics.specialTeammatesCount}/3
                </span>
              </div>

              <div className="h-[114.562px] min-h-0 px-[clamp(7px,0.65vw,10px)] py-[clamp(3px,0.4dvh,5px)] flex flex-col justify-center overflow-hidden">
                {displayedHotTeammates.length > 0 ? (
                  <div className="sb-auction-thin-scroll flex-1 min-h-0 divide-y divide-white/10 overflow-y-auto pr-0.5">
                    {displayedHotTeammates.map(([key, card]) => (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-1.5 py-[clamp(2.5px,0.42dvh,5px)] text-[clamp(9.5px,0.68vw,11.5px)] leading-tight text-white"
                        title={card.name}
                      >
                        <span className="truncate font-medium">{card.name}</span>
                        <Check className="w-[clamp(10px,1.15dvh,12px)] h-[clamp(10px,1.15dvh,12px)] text-sky-300 shrink-0" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex-1 min-h-0 flex items-center justify-center text-center px-1">
                    <p className="text-[clamp(9.5px,0.66vw,11px)] text-sky-100/80 leading-snug">
                      Collect 3+ {sm.specialCard?.club ?? 'Hot Club'} teammates
                    </p>
                  </div>
                )}
              </div>
            </div>
          </aside>

          {/* ==============================================================
              CENTER COLUMN (53%): 85% PLAYING XI PITCH | 15% POWER CARDS
              ============================================================== */}
          <section className="sb-auction-center">
            {/* A. PLAYING XI (85% of Center Column Height) */}
            <div
              className={`sb-pitch-stage relative z-10 h-full min-h-0 min-w-0 flex flex-col rounded-xl border-2 bg-[#04140E] shadow-[0_12px_36px_rgba(2,10,36,0.75)] overflow-hidden ${
                isWaitingForMySlot
                  ? 'border-amber-400 shadow-[0_0_28px_rgba(250,204,21,0.38)]'
                  : 'border-[#2563EB]/75'
              }`}
            >
              {/* Existing Floodlit Night Stadium Pitch Artwork */}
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
                <div
                  className="absolute inset-0 opacity-[0.14]"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(90deg, rgba(16,185,129,0.24) 0px, rgba(16,185,129,0.24) 56px, transparent 56px, transparent 112px)',
                  }}
                />
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_72%_46%_at_50%_0%,rgba(254,240,138,0.18),transparent_64%),radial-gradient(ellipse_at_center,transparent_44%,rgba(2,10,12,0.44)_100%)]" />
              </div>

              {/* Golden Prompt Banner when Human Won the Bid & Needs to Click a Pitch Slot */}
              {isWaitingForMySlot && activeLot && (
                <div className="relative z-30 shrink-0 min-h-[42px] bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 px-4 py-2 flex items-center justify-between gap-3 border-b border-amber-500/60 shadow-[0_6px_20px_rgba(250,204,21,0.35)]">
                  <div className="flex items-center gap-2 min-w-0">
                    <Gavel className="w-4 h-4 text-slate-950 shrink-0" />
                    <span className="font-display text-[clamp(11px,0.9vw,14px)] font-black uppercase tracking-wide truncate">
                      WON FOR {activeLot.currentBid}C! CLICK A GLOWING{' '}
                      {activeLot.player.position === 'ATK' ? 'ATT' : activeLot.player.position}{' '}
                      CARD TO PLACE {activeLot.player.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {activeHoveredSwapPreview && (
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] font-black tabular-nums border shadow-sm ${
                          activeHoveredSwapPreview.delta > 0
                            ? 'bg-emerald-950 text-emerald-300 border-emerald-400/70'
                            : activeHoveredSwapPreview.delta < 0
                            ? 'bg-rose-950 text-rose-200 border-rose-400/70'
                            : 'bg-slate-900 text-amber-200 border-slate-600'
                        }`}
                      >
                        {activeHoveredSwapPreview.beforePts}P → {activeHoveredSwapPreview.afterPts}P (
                        {activeHoveredSwapPreview.delta > 0 ? '+' : ''}
                        {activeHoveredSwapPreview.delta}P)
                      </span>
                    )}
                    <span className="sb-auction-compact-hide-xs font-mono text-[10.5px] font-extrabold uppercase whitespace-nowrap">
                      Replaced → Discard Bid
                    </span>
                  </div>
                </div>
              )}

              {/* Floating Top-Left Pill (Only When Inspecting Rival XI or Out-of-Pos Warning) */}
              {(inspectedRevealed || outOfPosCount > 0) && (
                <div
                  className={`absolute ${
                    isWaitingForMySlot ? 'top-13' : 'top-2.5'
                  } left-2.5 z-20 flex items-center gap-1.5`}
                >
                  {inspectedRevealed && (
                    <span className="rounded-full bg-[#071A4A]/92 border border-[#3B82F6]/80 px-2.5 py-0.5 shadow-md font-display text-[clamp(9px,0.68vw,12px)] font-extrabold tracking-wide uppercase text-sky-100">
                      {inspectedSeatInfo?.displayName ?? 'Opponent'}&apos;s XI
                    </span>
                  )}
                  {outOfPosCount > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600/95 border border-rose-300/60 text-white font-mono text-[clamp(8.5px,0.6vw,10.5px)] font-bold shadow-md">
                      <AlertTriangle className="w-3 h-3" />
                      <span>{outOfPosCount} OUT OF POS</span>
                    </span>
                  )}
                </div>
              )}

              {/* Upper-Right Formation Indicator */}
              <div
                aria-label={`Locked Formation ${displayedFormation.code}`}
                title="Team formations are randomized and locked in Auction Mode"
                className={`absolute ${
                  isWaitingForMySlot ? 'top-13' : 'top-2.5'
                } right-2.5 z-20 rounded-full bg-[#071A4A]/92 border border-[#E11D38]/85 px-[clamp(8px,0.8vw,14px)] py-[clamp(2.5px,0.35dvh,4.5px)] shadow-md font-display text-[clamp(9.5px,0.7vw,12px)] font-extrabold tracking-wide uppercase text-white inline-flex items-center gap-1`}
              >
                <Lock className="w-[clamp(9px,1.1dvh,12px)] h-[clamp(9px,1.1dvh,12px)] text-amber-300 shrink-0" />
                <span>PLAYING XI · {displayedFormation.code}</span>
              </div>

              {/* Dynamic Formation-Aware 11-Card Grid With Staggered Midfield Lines */}
              <div
                ref={pitchStageRef}
                className="relative z-10 flex-1 min-h-0 w-full flex flex-col justify-evenly items-center px-[clamp(6px,0.7vw,12px)] py-[clamp(8px,1.25dvh,14px)] overflow-hidden"
                style={{ rowGap: `${Math.max(3, Math.round(pitchCardMetrics.rowGap * 0.42))}px` }}
              >
                {displayedVisualRows.map((row) => {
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
                      className="w-full flex items-center justify-evenly mx-auto"
                      style={{
                        maxWidth: rowTrackMaxWidth,
                        columnGap: `${pitchCardMetrics.colGap}px`,
                      }}
                    >
                      {row.indices.map((idx) => {
                        const slotKey = `${pos}-${idx}`;
                        const card = displayedSlots[slotKey] ?? null;
                        const isEligibleSwapSlot =
                          isWaitingForMySlot &&
                          activeLot !== null &&
                          activeLot.player.position === pos;
                        const swapPreview = isEligibleSwapSlot
                          ? swapPreviewForSlot?.[slotKey] ?? null
                          : null;
                        const isHoveredSwap = hoveredSwapSlotKey === slotKey;

                        if (!card) {
                          return (
                            <button
                              key={slotKey}
                              type="button"
                              disabled={!isEligibleSwapSlot}
                              onClick={() => handleSlotWonCard(slotKey)}
                              onMouseEnter={() => isEligibleSwapSlot && setHoveredSwapSlotKey(slotKey)}
                              onMouseLeave={() =>
                                setHoveredSwapSlotKey((prev) => (prev === slotKey ? null : prev))
                              }
                              onFocus={() => isEligibleSwapSlot && setHoveredSwapSlotKey(slotKey)}
                              onBlur={() =>
                                setHoveredSwapSlotKey((prev) => (prev === slotKey ? null : prev))
                              }
                              style={{
                                width: `${pitchCardMetrics.cardWidth}px`,
                                flexShrink: 0,
                              }}
                              className={`relative aspect-[5/7] rounded-xl border border-dashed flex items-center justify-center font-mono text-[10px] font-bold ${
                                isEligibleSwapSlot
                                  ? 'border-amber-300 bg-amber-400/20 text-amber-200 cursor-pointer animate-pulse'
                                  : 'border-[#3B82F6]/50 bg-[#041236]/80 text-sky-200'
                              }`}
                            >
                              {pos === 'ATK' ? 'ATT' : pos}
                              {isEligibleSwapSlot && isHoveredSwap && swapPreview && (
                                <span className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-slate-950/95 border border-amber-300 text-amber-200 font-mono text-[9px] font-black whitespace-nowrap">
                                  {swapPreview.beforePts}P→{swapPreview.afterPts}P
                                </span>
                              )}
                            </button>
                          );
                        }
                        const isOutOfPos = card.position !== pos;
                        const isHotTm = isSpecialPlayerTeammate(card, sm.specialCard);
                        return (
                          <div
                            key={`${inspectedSeatIndex}-${slotKey}`}
                            onClick={
                              isEligibleSwapSlot ? () => handleSlotWonCard(slotKey) : undefined
                            }
                            onMouseEnter={() => isEligibleSwapSlot && setHoveredSwapSlotKey(slotKey)}
                            onMouseLeave={() =>
                              setHoveredSwapSlotKey((prev) => (prev === slotKey ? null : prev))
                            }
                            onFocus={() => isEligibleSwapSlot && setHoveredSwapSlotKey(slotKey)}
                            onBlur={() =>
                              setHoveredSwapSlotKey((prev) => (prev === slotKey ? null : prev))
                            }
                            role={isEligibleSwapSlot ? 'button' : undefined}
                            tabIndex={isEligibleSwapSlot ? 0 : undefined}
                            onKeyDown={
                              isEligibleSwapSlot
                                ? (e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      handleSlotWonCard(slotKey);
                                    }
                                  }
                                : undefined
                            }
                            className={`relative transition-transform duration-150 ${
                              isEligibleSwapSlot
                                ? 'z-30 cursor-pointer scale-[1.06] ring-2 ring-amber-300 rounded-xl shadow-[0_0_22px_rgba(250,204,21,0.6)] hover:scale-[1.11]'
                                : isWaitingForMySlot
                                ? 'opacity-45'
                                : 'hover:z-30 hover:scale-[1.07]'
                            }`}
                            style={{
                              width: `${pitchCardMetrics.cardWidth}px`,
                              flexShrink: 0,
                            }}
                          >
                            <PlayerTradingCard
                              card={card}
                              pitchSize
                              hidePointsBadge
                              isTeammate={isHotTm}
                              disableInspect={isEligibleSwapSlot}
                            />
                            {isEligibleSwapSlot && (
                              <div
                                className={`pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-40 px-2 py-0.5 rounded-full font-mono text-[8.5px] font-black uppercase tracking-wider shadow whitespace-nowrap border ${
                                  isHoveredSwap && swapPreview
                                    ? swapPreview.delta > 0
                                      ? 'bg-emerald-950/95 text-emerald-300 border-emerald-300'
                                      : swapPreview.delta < 0
                                      ? 'bg-rose-950/95 text-rose-200 border-rose-300'
                                      : 'bg-slate-950/95 text-amber-200 border-amber-300'
                                    : 'bg-amber-400 text-slate-950 border-amber-200'
                                }`}
                              >
                                {isHoveredSwap && swapPreview
                                  ? `${swapPreview.beforePts}P→${swapPreview.afterPts}P (${
                                      swapPreview.delta > 0 ? '+' : ''
                                    }${swapPreview.delta}P)`
                                  : 'SWAP HERE'}
                              </div>
                            )}
                            {isOutOfPos && !isEligibleSwapSlot && (
                              <div className="pointer-events-none absolute -bottom-1.5 left-1/2 -translate-x-1/2 z-30 px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono text-[8px] font-black uppercase tracking-wider shadow whitespace-nowrap">
                                OUT OF POS
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* B. POWER CARDS (21% of Center Column Height, Breathable Padding + All 7 Cards Fitted Evenly) */}
            <div className="h-full min-h-0 min-w-0 rounded-xl border border-[#2563EB]/65 bg-gradient-to-r from-[#071844] via-[#092058] to-[#1D0B30] shadow-[0_8px_24px_rgba(2,10,36,0.65)] px-[clamp(8px,0.75vw,12px)] py-[clamp(6px,0.9dvh,10px)] flex items-center gap-[clamp(8px,0.75vw,12px)] overflow-hidden">
              <div className="shrink-0 flex flex-col justify-center items-start w-[clamp(70px,7.2vw,112px)] gap-0.5">
                <span className="rounded-lg bg-gradient-to-r from-[#DC2626] to-[#E11D38] text-white px-[clamp(5px,0.55vw,10px)] py-[clamp(2px,0.3dvh,4px)] font-display text-[clamp(8.5px,0.68vw,11px)] font-extrabold uppercase tracking-wider shadow-sm inline-flex items-center gap-1 leading-none">
                  <Zap className="w-[clamp(10px,1.2dvh,14px)] h-[clamp(10px,1.2dvh,14px)] text-amber-300 shrink-0" />
                  <span className="truncate">POWER</span>
                </span>
                <span className="font-mono text-[clamp(8px,0.56vw,10px)] font-bold text-white/95 tabular-nums pl-0.5 truncate max-w-full">
                  {panelPowerState.activationHistory.length} USED · +{panelScore.directBonusPoints}P
                </span>
                <span
                  className={`sb-auction-compact-hide-xs inline-flex items-center gap-1 font-mono text-[clamp(7.5px,0.52vw,9px)] font-bold pl-0.5 truncate max-w-full ${
                    inspectingOther ? 'text-sky-200/80' : canUsePowerCards ? 'text-amber-300' : 'text-sky-200/80'
                  }`}
                >
                  {!inspectingOther && !canUsePowerCards && <Lock className="w-2.5 h-2.5 shrink-0" />}
                  <span className="truncate">
                    {inspectingOther
                      ? `${inspectedSeatInfo?.displayName ?? 'Opponent'} XI`
                      : canUsePowerCards
                      ? 'YOUR TURN · READY'
                      : 'PICK TURN ONLY'}
                  </span>
                </span>
                <span
                  className={`sb-auction-compact-hide-xs font-mono text-[clamp(7.5px,0.52vw,9px)] font-bold pl-0.5 truncate max-w-full ${
                    legendsFinished ? 'text-rose-300' : 'text-amber-200/85'
                  }`}
                >
                  {legendsFinished
                    ? 'Legends: 0 Left'
                    : `Legends: ${remainingExchangeLegendsCount} Left`}
                </span>
              </div>

              <div className="sb-auction-power-scroll flex-1 min-w-0 h-full py-0.5">
                {MYSTERY_POWER_CARDS.map((pid) => {
                  const ev = panelScore.powerEvals[pid];
                  const isTradeCard = POWER_CARD_BY_ID[pid].category === 'TRADE';
                  const rawStatus = ev?.status ?? 'UNAVAILABLE';
                  const effectiveStatus = inspectingOther
                    ? rawStatus === 'SELECTING'
                      ? 'READY'
                      : rawStatus
                    : !canUsePowerCards && (rawStatus === 'READY' || rawStatus === 'SELECTING')
                    ? 'RESTRICTED'
                    : rawStatus;
                  const effectiveTooltip = inspectingOther
                    ? `${inspectedSeatInfo?.displayName ?? 'Opponent'} · ${ev?.progressText ?? POWER_CARD_BY_ID[pid].activationCondition}`
                    : !canUsePowerCards
                    ? 'Power Cards can only be used on your turn when choosing a player to bid.'
                    : legendsFinished && isTradeCard
                    ? `All ${restrictLegendsToLeague ? sm.league : 'Match'} Legend cards for exchange are finished!`
                    : ev?.disabledReason;

                  return (
                    <div
                      key={pid}
                      onMouseEnter={prefetchSpecPowerActivationModal}
                      onFocusCapture={prefetchSpecPowerActivationModal}
                      className={`sb-auction-power-slot transition-transform duration-150 ${
                        !inspectingOther && canUsePowerCards
                          ? 'hover:scale-[1.04] hover:z-20'
                          : 'opacity-85'
                      }`}
                    >
                      <SpecPowerTradingCard
                        powerId={pid}
                        runtimeStatus={effectiveStatus}
                        progressText={ev?.progressText}
                        tooltip={effectiveTooltip}
                        backgroundImage={AUCTION_POWER_CARD_ART[pid]}
                        auctionWide
                        onClick={() => {
                          if (inspectingOther) return;
                          if (legendsFinished && isTradeCard) {
                            const scopeLabel = restrictLegendsToLeague ? sm.league : 'Match';
                            setLegendsFinishedNotice(
                              `All ${scopeLabel} Legend cards for exchange are finished! No Legends remain in the trade pool.`
                            );
                          }
                          if (!canUsePowerCards) {
                            setTurnPowerToast(
                              'Power Cards can only be used on your turn when choosing a player to bid.'
                            );
                            return;
                          }
                          setSelectingPowerId(pid);
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* ==============================================================
              RIGHT COLUMN (27%): 30% PLAYER'S DECK | 58% LIVE BIDDING | 12% FINAL WHISTLE
              ============================================================== */}
          <aside className="sb-auction-right sb-dock-stage">
            {/* A. PLAYER'S DECK (30% of Right Column Height) */}
            <div className="h-full min-h-0 min-w-0 rounded-xl border border-[#2563EB]/75 bg-gradient-to-br from-[#071A4A] via-[#061642] to-[#041030] shadow-[0_8px_24px_rgba(2,10,36,0.65)] overflow-hidden flex flex-col">
              <div className="sb-auction-panel-hdr shrink-0 bg-gradient-to-r from-[#C8102E] via-[#E11D38] to-[#B91C1C] px-[clamp(6px,0.7vw,12px)] py-[clamp(2px,0.4dvh,5px)] flex items-center justify-between gap-1.5">
                <span className="sb-auction-panel-hdr-title font-display text-[clamp(9.5px,0.72vw,12px)] font-extrabold uppercase tracking-wider text-white truncate">
                  PLAYER&apos;S DECK
                </span>
                <span
                  className={`sb-auction-panel-hdr-meta font-mono text-[clamp(8.5px,0.6vw,10.5px)] font-bold uppercase truncate ${
                    canUsePositionDecks ? 'text-amber-200' : 'text-white/90'
                  }`}
                >
                  {isEnded
                    ? 'ENDED'
                    : amEliminated
                    ? 'ELIMINATED'
                    : activeLot
                    ? 'BIDDING'
                    : canUsePositionDecks
                    ? 'YOUR TURN'
                    : `WAIT · ${regularTurnManagerName}`}
                </span>
              </div>

              {(() => {
                const isPickAllowed = canUsePositionDecks && totalMarketDeckCount > 0;
                return (
                  <div className="flex-1 min-h-0 p-[clamp(4px,0.65dvh,10px)] bg-[radial-gradient(circle_at_50%_50%,rgba(56,189,248,0.28)_0%,rgba(37,99,235,0.1)_48%,transparent_76%)] overflow-hidden">
                    <div className="sb-auction-card-stage">
                      <div className="sb-auction-card-fit-pick relative flex items-center justify-center">
                        <div
                          aria-hidden="true"
                          className={`pointer-events-none absolute -inset-3 rounded-2xl bg-gradient-to-tr from-cyan-400/60 via-blue-500/50 to-sky-300/60 blur-xl transition-opacity duration-300 ${
                            isPickAllowed ? 'opacity-100 animate-pulse' : 'opacity-45'
                          }`}
                        />
                        <div
                          className="relative z-10 w-full"
                          onMouseEnter={prefetchAuctionMarketModal}
                          onFocusCapture={prefetchAuctionMarketModal}
                        >
                          <DeckCardBack
                            variant="PICK"
                            count={totalMarketDeckCount}
                            subtitle="AUCTION PICK"
                            footerText={
                              totalMarketDeckCount === 0
                                ? 'EMPTY'
                                : isPickAllowed
                                ? 'PICK'
                                : 'LOCKED'
                            }
                            stackDepth
                            glow
                            dimmed={!isPickAllowed}
                            disabled={!isPickAllowed}
                            tooltip={
                              isPickAllowed
                                ? 'Open the Pick a Player for Bidding page to nominate any GK, DEF, MID, or ATT'
                                : activeLot
                                ? 'Finish the live bidding round first'
                                : `Available on your turn (${totalMarketDeckCount} players remaining)`
                            }
                            onClick={handleOpenAuctionPickDeck}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* B. LIVE BIDDING + BIDDER STATUS (58% of Right Column Height) */}
            {(() => {
              const firstDiscard = auctionState.discardMarket[0] ?? null;
              const showcaseCard = activeLot?.player ?? firstDiscard?.player ?? null;
              const bidStep = activeLot?.minIncrement ?? AUCTION_BID_INCREMENT;
              const currentShownBid = activeLot
                ? activeLot.highestBidderSeat !== null
                  ? activeLot.currentBid
                  : 0
                : 0;
              const idleDiscardMinPrice = firstDiscard
                ? getPlayerMinDiscardPrice(firstDiscard.player, auctionState.config)
                : 0;
              const minBidLabel = activeLot ? minRequiredBid : idleDiscardMinPrice;
              const effectiveBidInput = activeLot
                ? Math.max(minRequiredBid, customBidAmount)
                : idleDiscardMinPrice;
              const canAdjustBid = Boolean(activeLot && canPlaceBidNow);
              const canStepDown = canAdjustBid && effectiveBidInput - bidStep >= minRequiredBid;
              const canStepUp =
                canAdjustBid && effectiveBidInput + bidStep <= auctionState.myCoins;
              const canSubmitCustomBid =
                canPlaceBidNow &&
                effectiveBidInput >= minRequiredBid &&
                effectiveBidInput <= auctionState.myCoins;

              return (
                <div
                  className={`h-full min-h-0 min-w-0 rounded-xl border bg-gradient-to-br from-[#081D52] via-[#071948] to-[#051238] shadow-[0_8px_24px_rgba(2,10,36,0.68)] flex flex-col overflow-hidden transition-colors ${
                    isMyBidTurn
                      ? 'border-amber-400 shadow-[0_0_26px_rgba(250,204,21,0.3)]'
                      : 'border-[#2563EB]/75'
                  }`}
                >
                  {/* Top Header Bar: LIVE BIDDING + Countdown Timer */}
                  <div className="sb-auction-panel-hdr shrink-0 px-[clamp(6px,0.7vw,12px)] py-[clamp(2px,0.4dvh,5px)] flex items-center justify-between gap-2 bg-gradient-to-r from-[#C8102E] via-[#E11D38] to-[#B91C1C]">
                    <span className="sb-auction-panel-hdr-title font-display text-[clamp(9.5px,0.72vw,12px)] font-extrabold uppercase tracking-wider text-white flex items-center gap-1.5 truncate">
                      <Gavel className="w-[clamp(10px,1.25dvh,14px)] h-[clamp(10px,1.25dvh,14px)] text-amber-300 shrink-0" />
                      <span className="truncate">LIVE BIDDING</span>
                    </span>

                    {isLiveBidding ? (
                      <span className="sb-auction-panel-hdr-meta inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-300/75 bg-black/35 font-mono text-[clamp(9px,0.66vw,11px)] font-extrabold tracking-wider text-white shrink-0 tabular-nums">
                        <Clock className="w-[clamp(9px,1.1dvh,12px)] h-[clamp(9px,1.1dvh,12px)] text-amber-300" />
                        <AuctionCountdownText
                          expiresAt={activeLot?.bidTurnExpiresAt}
                          active={isLiveBidding}
                          paused={Boolean(timerPaused)}
                          format="clock"
                          fallback="00:10"
                          urgentClassName="text-rose-300 animate-pulse font-black"
                        />
                      </span>
                    ) : activeLot?.phase === 'ASSIGN_SLOT' ? (
                      <span className="sb-auction-panel-hdr-meta inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-amber-300/75 bg-black/30 font-mono text-[clamp(8.5px,0.62vw,10.5px)] font-extrabold tracking-wider text-amber-200 shrink-0">
                        SLOTTING
                      </span>
                    ) : (
                      <span className="sb-auction-panel-hdr-meta inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-white/30 bg-black/25 font-mono text-[clamp(8.5px,0.62vw,10.5px)] font-extrabold tracking-wider text-white shrink-0">
                        <Check className="w-[clamp(9px,1.1dvh,12px)] h-[clamp(9px,1.1dvh,12px)] text-emerald-300" />
                        <span>{firstDiscard ? 'DISCARD READY' : 'READY'}</span>
                      </span>
                    )}
                  </div>

                  {/* Body: Upper 43%/57% Split Above Full-Width Bidder Status */}
                  <div className="flex-1 min-h-0 p-[clamp(4px,0.55vw,10px)] flex flex-col gap-[clamp(4px,0.55dvh,8px)] overflow-hidden">
                    {/* UPPER SPLIT: 43% AUCTION CARD | 57% BIDDING CONTROLS */}
                    <div className="sb-auction-bidding-split flex-1 min-h-0">
                      {/* LEFT (43%): Centered Auction Player Card (No Price on Card) */}
                      <div className="min-w-0 min-h-0 rounded-xl border border-[#2563EB]/55 bg-[#031033]/90 p-[clamp(3px,0.45dvh,8px)] flex flex-col items-center justify-center overflow-hidden">
                        <div className="sb-auction-card-stage">
                          {showcaseCard ? (
                            <div className="sb-auction-card-fit-lot flex flex-col items-center">
                              <div className="relative z-10 w-full">
                                <PlayerTradingCard
                                  card={showcaseCard}
                                  hidePointsBadge
                                  isTeammate={isSpecialPlayerTeammate(
                                    showcaseCard,
                                    sm.specialCard
                                  )}
                                  disableInspect
                                />
                              </div>
                              <div
                                aria-hidden="true"
                                className="relative z-0 -mt-1.5 w-[84%] h-[clamp(6px,1dvh,12px)] rounded-full border border-sky-300/80 bg-[radial-gradient(ellipse_at_50%_50%,rgba(56,189,248,0.55)_0%,rgba(37,99,235,0.25)_70%,transparent_100%)] shadow-[0_0_14px_rgba(56,189,248,0.65)] shrink-0"
                              />
                            </div>
                          ) : (
                            <div className="sb-auction-card-fit-lot aspect-[5/7] rounded-xl border-2 border-dashed border-[#3B82F6]/45 bg-[#020A22]/85 flex flex-col items-center justify-center gap-1.5 px-2 text-center">
                              <Gavel className="w-[clamp(16px,2.2dvh,28px)] h-[clamp(16px,2.2dvh,28px)] text-sky-300/60" />
                              <span className="font-display text-[clamp(8.5px,0.68vw,12px)] font-extrabold uppercase text-sky-200/80 leading-tight">
                                No Active Card
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* RIGHT (57%): Current Bid, Min Bid, Stepper, Quick Bids, Place Bid + Pass */}
                      <div className="min-w-0 min-h-0 flex flex-col justify-between gap-[clamp(3px,0.45dvh,7px)] overflow-hidden">
                        {/* Gold-Bordered Current Bid & Minimum Bid Box */}
                        <div className="shrink-0 rounded-xl border border-amber-400/75 bg-[#020B26]/95 overflow-hidden shadow-[0_0_14px_rgba(250,204,21,0.14)]">
                          <div className="sb-auction-bid-readout grid grid-cols-2 divide-x divide-amber-400/25 px-1 py-[clamp(3px,0.55dvh,7px)] text-center">
                            <div className="px-1 min-w-0">
                              <div className="font-sans text-[clamp(7.5px,0.56vw,9.5px)] font-semibold text-sky-100/85 uppercase tracking-wide truncate">
                                Current Bid
                              </div>
                              <div className="mt-0.5 flex items-center justify-center gap-1">
                                <GoldenCoinIcon className="w-[clamp(11px,1.35dvh,15px)] h-[clamp(11px,1.35dvh,15px)] shrink-0" />
                                <span className="font-display text-[clamp(13px,1.2vw,20px)] font-black text-amber-300 tabular-nums leading-none">
                                  {currentShownBid}
                                </span>
                              </div>
                            </div>
                            <div className="px-1 min-w-0">
                              <div className="font-sans text-[clamp(7.5px,0.56vw,9.5px)] font-semibold text-sky-100/85 uppercase tracking-wide truncate">
                                Min Bid
                              </div>
                              <div className="mt-0.5 flex items-center justify-center gap-1">
                                <GoldenCoinIcon className="w-[clamp(10px,1.25dvh,14px)] h-[clamp(10px,1.25dvh,14px)] shrink-0" />
                                <span className="font-display text-[clamp(12px,1.05vw,17px)] font-black text-white tabular-nums leading-none">
                                  {minBidLabel}
                                </span>
                              </div>
                            </div>
                          </div>
                          <AuctionTimerBar
                            expiresAt={activeLot?.bidTurnExpiresAt}
                            durationSec={bidDurationSec}
                            active={isLiveBidding}
                            paused={Boolean(timerPaused)}
                          />
                        </div>

                        {/* Bid Selector, Quick Increments, and Place Bid / Pass Row (Balanced Centered Alignment) */}
                        <div className="flex-1 min-h-0 rounded-xl border border-[#2563EB]/50 bg-[#051844]/90 p-[clamp(5px,0.7dvh,9px)] flex flex-col justify-center gap-[clamp(5px,0.7dvh,8px)] overflow-hidden">
                          {/* Stepper Row (- | [Coin] Input | +) */}
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label="Decrease bid"
                              disabled={!canStepDown}
                              onClick={() =>
                                setCustomBidAmount((prev) =>
                                  Math.max(minRequiredBid, prev - bidStep)
                                )
                              }
                              className="sb-auction-bid-stepper w-[clamp(24px,3dvh,30px)] h-[clamp(24px,3dvh,30px)] shrink-0 rounded-lg border border-sky-400/60 bg-[#0E42A8] text-white hover:bg-[#1D4ED8] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                            >
                              <Minus className="w-[clamp(11px,1.35dvh,14px)] h-[clamp(11px,1.35dvh,14px)]" />
                            </button>

                            <div className="sb-auction-bid-stepper flex-1 min-w-0 h-[clamp(24px,3dvh,30px)] rounded-lg border border-sky-400/60 bg-[#020A22] px-1.5 flex items-center justify-center gap-1">
                              <GoldenCoinIcon className="w-[clamp(11px,1.35dvh,14px)] h-[clamp(11px,1.35dvh,14px)] shrink-0" />
                              <input
                                type="number"
                                aria-label="Bid amount in coins"
                                disabled={!canAdjustBid}
                                min={minRequiredBid}
                                max={Math.max(minRequiredBid, auctionState.myCoins)}
                                step={bidStep}
                                value={effectiveBidInput}
                                onChange={(e) => {
                                  const parsed = Number.parseInt(e.target.value, 10);
                                  if (Number.isNaN(parsed)) {
                                    setCustomBidAmount(minRequiredBid);
                                    return;
                                  }
                                  setCustomBidAmount(parsed);
                                }}
                                onBlur={() =>
                                  setCustomBidAmount((prev) =>
                                    Math.max(
                                      minRequiredBid,
                                      Math.min(
                                        Math.max(minRequiredBid, auctionState.myCoins),
                                        prev
                                      )
                                    )
                                  )
                                }
                                className="w-full min-w-0 bg-transparent text-center font-display text-[clamp(11px,0.92vw,14px)] font-black text-white tabular-nums focus:outline-none disabled:text-white/55 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                            </div>

                            <button
                              type="button"
                              aria-label="Increase bid"
                              disabled={!canStepUp}
                              onClick={() =>
                                setCustomBidAmount((prev) =>
                                  Math.min(auctionState.myCoins, prev + bidStep)
                                )
                              }
                              className="sb-auction-bid-stepper w-[clamp(24px,3dvh,30px)] h-[clamp(24px,3dvh,30px)] shrink-0 rounded-lg border border-sky-400/60 bg-[#0E42A8] text-white hover:bg-[#1D4ED8] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                            >
                              <Plus className="w-[clamp(11px,1.35dvh,14px)] h-[clamp(11px,1.35dvh,14px)]" />
                            </button>
                          </div>

                          {/* Quick Increment Buttons (+50 / +100 / +250 / +500) */}
                          <div className="grid grid-cols-4 gap-1.5">
                            {[50, 100, 250, 500].map((inc) => {
                              const targetAmt = effectiveBidInput + inc;
                              const canBump =
                                canAdjustBid && targetAmt <= auctionState.myCoins;
                              return (
                                <button
                                  key={inc}
                                  type="button"
                                  disabled={!canBump}
                                  onClick={() => setCustomBidAmount(targetAmt)}
                                  className={`sb-auction-bid-chip h-[clamp(24px,3.05dvh,30px)] rounded-lg border font-mono text-[clamp(10px,0.72vw,11.5px)] font-extrabold tabular-nums transition-all ${
                                    canBump
                                      ? 'border-sky-300/75 bg-[#123D99] text-white hover:bg-[#1D4ED8] shadow-sm cursor-pointer'
                                      : 'border-white/15 bg-[#020A22]/75 text-white/35 cursor-not-allowed'
                                  }`}
                                >
                                  +{inc}
                                </button>
                              );
                            })}
                          </div>

                          {/* Same-Row PLACE BID & PASS Action Controls */}
                          <div>
                            {activeLot ? (
                              amEliminated ? (
                                <div className="sb-auction-bid-cta h-[clamp(22px,3.1dvh,34px)] rounded-lg border border-rose-400/55 bg-rose-950/70 px-2 flex items-center justify-center font-mono text-[clamp(8.5px,0.6vw,10px)] font-bold text-rose-100 truncate">
                                  Eliminated · Spectating
                                </div>
                              ) : isWaitingForMySlot ? (
                                <div className="sb-auction-bid-cta h-[clamp(22px,3.1dvh,34px)] rounded-lg border border-amber-300 bg-amber-400/20 px-2 flex items-center justify-center font-display text-[clamp(8.5px,0.62vw,10.5px)] font-extrabold text-amber-200 text-center leading-tight truncate">
                                  WON! Click{' '}
                                  {activeLot.player.position === 'ATK'
                                    ? 'ATT'
                                    : activeLot.player.position}{' '}
                                  slot
                                </div>
                              ) : isWaitingForOtherSlot ? (
                                <div className="sb-auction-bid-cta h-[clamp(22px,3.1dvh,34px)] rounded-lg border border-[#3B82F6]/50 bg-[#020A22]/85 px-2 flex items-center justify-center font-mono text-[clamp(8.5px,0.6vw,10px)] font-bold text-sky-200 truncate">
                                  SOLD to {lotWinnerName} ({activeLot.currentBid}C)
                                </div>
                              ) : isExcludedThrower ? (
                                <div className="sb-auction-bid-cta h-[clamp(22px,3.1dvh,34px)] rounded-lg border border-rose-400/45 bg-rose-950/60 px-2 flex items-center justify-center font-mono text-[clamp(8.5px,0.6vw,10px)] font-bold text-rose-100 truncate">
                                  Opponents bidding
                                </div>
                              ) : hasPassedLot ? (
                                <div className="sb-auction-bid-cta h-[clamp(22px,3.1dvh,34px)] rounded-lg border border-white/15 bg-[#020A22]/85 px-2 flex items-center justify-center font-mono text-[clamp(8.5px,0.6vw,10px)] font-bold text-slate-300">
                                  YOU PASSED
                                </div>
                              ) : (
                                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-1">
                                  <button
                                    type="button"
                                    disabled={!canSubmitCustomBid}
                                    onClick={() => handlePlaceBid(effectiveBidInput)}
                                    className={`sb-auction-bid-cta h-[clamp(22px,3.1dvh,34px)] rounded-lg px-2 font-display text-[clamp(9px,0.7vw,11.5px)] font-black uppercase tracking-wide flex items-center justify-center gap-1 transition-all whitespace-nowrap ${
                                      canSubmitCustomBid
                                        ? 'bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#D97706] text-slate-950 shadow-[0_0_16px_rgba(245,158,11,0.45)] hover:brightness-105 cursor-pointer'
                                        : 'bg-white/10 text-white/40 cursor-not-allowed'
                                    }`}
                                  >
                                    <Gavel className="w-[clamp(10px,1.2dvh,14px)] h-[clamp(10px,1.2dvh,14px)] shrink-0" />
                                    <span className="truncate">
                                      {!isMyBidTurn
                                        ? isHighestBidder
                                          ? `LEAD ${activeLot.currentBid}C`
                                          : 'PLACE BID'
                                        : auctionState.myCoins < minRequiredBid
                                        ? `NEED ${minRequiredBid}C`
                                        : 'PLACE BID'}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!canPassBidNow}
                                    onClick={handlePassBid}
                                    className={`sb-auction-bid-cta h-[clamp(22px,3.1dvh,34px)] px-[clamp(6px,0.65vw,12px)] rounded-lg font-display text-[clamp(9px,0.7vw,11.5px)] font-black uppercase whitespace-nowrap transition-all ${
                                      canPassBidNow
                                        ? 'bg-gradient-to-r from-[#C8102E] to-[#E11D38] text-white hover:brightness-110 cursor-pointer'
                                        : 'bg-rose-950/50 border border-rose-500/25 text-white/35 cursor-not-allowed'
                                    }`}
                                  >
                                    PASS
                                  </button>
                                </div>
                              )
                            ) : firstDiscard ? (
                              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-1">
                                <button
                                  type="button"
                                  disabled={
                                    isEnded ||
                                    amEliminated ||
                                    (canUsePositionDecks &&
                                      auctionState.myCoins < firstDiscard.minPrice)
                                  }
                                  onMouseEnter={prefetchAuctionMarketModal}
                                  onFocus={prefetchAuctionMarketModal}
                                  onClick={() =>
                                    canUsePositionDecks
                                      ? handleNominatePlayer('DISCARD', firstDiscard.player.athleteId)
                                      : handleOpenSharedDiscard(firstDiscard.player.athleteId)
                                  }
                                  className="sb-auction-bid-cta h-[clamp(22px,3.1dvh,34px)] rounded-lg px-2 bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#D97706] text-slate-950 font-display text-[clamp(9px,0.68vw,11.5px)] font-black uppercase tracking-wide flex items-center justify-center gap-1 shadow-[0_0_16px_rgba(245,158,11,0.38)] hover:brightness-105 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                                >
                                  <Gavel className="w-[clamp(10px,1.2dvh,14px)] h-[clamp(10px,1.2dvh,14px)] shrink-0" />
                                  <span className="truncate">
                                    {canUsePositionDecks
                                      ? `BID (${firstDiscard.minPrice}C)`
                                      : `DISCARD (${auctionState.discardMarket.length})`}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  disabled
                                  className="sb-auction-bid-cta h-[clamp(22px,3.1dvh,34px)] px-[clamp(6px,0.65vw,12px)] rounded-lg bg-rose-950/50 border border-rose-500/25 text-white/35 font-display text-[clamp(9px,0.7vw,11.5px)] font-black uppercase cursor-not-allowed whitespace-nowrap"
                                >
                                  PASS
                                </button>
                              </div>
                            ) : (
                              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-1">
                                <button
                                  type="button"
                                  disabled
                                  className="sb-auction-bid-cta h-[clamp(22px,3.1dvh,34px)] rounded-lg px-2 bg-gradient-to-b from-[#FDE047]/35 to-[#D97706]/35 text-slate-950/50 font-display text-[clamp(9px,0.7vw,11.5px)] font-black uppercase tracking-wide flex items-center justify-center gap-1 cursor-not-allowed whitespace-nowrap"
                                >
                                  <Gavel className="w-[clamp(10px,1.2dvh,14px)] h-[clamp(10px,1.2dvh,14px)] shrink-0" />
                                  <span>PLACE BID</span>
                                </button>
                                <button
                                  type="button"
                                  disabled
                                  className="sb-auction-bid-cta h-[clamp(22px,3.1dvh,34px)] px-[clamp(6px,0.65vw,12px)] rounded-lg bg-rose-950/50 border border-rose-500/25 text-white/35 font-display text-[clamp(9px,0.7vw,11.5px)] font-black uppercase cursor-not-allowed whitespace-nowrap"
                                >
                                  PASS
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* LOWER FULL-WIDTH PANEL INSIDE LIVE BIDDING: BIDDER STATUS (Up to 5 Participants) */}
                    <div className="sb-auction-bidder-box shrink-0 max-h-[46%] rounded-xl border border-[#2563EB]/45 bg-[#041438]/92 px-[clamp(7px,0.7vw,10px)] py-[clamp(4px,0.55dvh,7px)] flex flex-col overflow-hidden">
                      <div className="shrink-0 flex items-center justify-between gap-1.5 pb-[clamp(3px,0.4dvh,5px)] border-b border-sky-400/20">
                        <span className="inline-flex items-center gap-1 font-display text-[clamp(9.5px,0.68vw,11.5px)] font-extrabold uppercase text-white tracking-wider">
                          <Users className="w-[clamp(10px,1.2dvh,12px)] h-[clamp(10px,1.2dvh,12px)] text-sky-300 shrink-0" />
                          <span>BIDDER STATUS</span>
                        </span>
                        {activeLot && (
                          <span className="font-mono text-[clamp(8.5px,0.58vw,10px)] font-bold text-sky-200/85 uppercase tabular-nums">
                            {activeLot.passedSeatIndices.length} Passed
                          </span>
                        )}
                      </div>

                      <div className="sb-auction-thin-scroll flex-1 min-h-0 pt-[clamp(3px,0.4dvh,5px)] space-y-[clamp(3px,0.4dvh,5px)] overflow-y-auto pr-0.5">
                        {room.seats.slice(0, 5).map((seat) => {
                          const isMeSeat = seat.seatIndex === sm.mySeatIndex;
                          const isElim = eliminatedSeats.includes(seat.seatIndex);
                          const isThrower = activeLot?.excludedSeatIndex === seat.seatIndex;
                          const hasPassed = Boolean(
                            activeLot?.passedSeatIndices.includes(seat.seatIndex)
                          );
                          const isCurrentTurn =
                            activeLot?.phase === 'BIDDING' &&
                            activeLot.activeBidderSeatIndex === seat.seatIndex;
                          const isLeader =
                            activeLot?.highestBidderSeat === seat.seatIndex;
                          const isWinnerSlotting =
                            activeLot?.phase === 'ASSIGN_SLOT' &&
                            activeLot.winnerSeatIndex === seat.seatIndex;
                          const isNominating =
                            !activeLot &&
                            auctionState.nominatorSeatIndex === seat.seatIndex;

                          let statusText = 'WAITING';
                          let statusBadgeClass =
                            'border-sky-400/40 bg-[#0A2563] text-sky-100';

                          if (isElim) {
                            statusText = 'OUT';
                            statusBadgeClass =
                              'border-rose-400/60 bg-rose-950/85 text-rose-100';
                          } else if (activeLot) {
                            if (isWinnerSlotting) {
                              statusText = `WON · ${activeLot.currentBid}C`;
                              statusBadgeClass =
                                'border-amber-300 bg-amber-400/25 text-amber-200';
                            } else if (isThrower) {
                              statusText = 'DISCARDED';
                              statusBadgeClass =
                                'border-slate-400/45 bg-slate-800/80 text-slate-200';
                            } else if (hasPassed) {
                              statusText = 'PASSED';
                              statusBadgeClass =
                                'border-rose-400/70 bg-rose-900/75 text-rose-100';
                            } else if (isLeader) {
                              statusText = `LEADING · ${activeLot.currentBid}C`;
                              statusBadgeClass =
                                'border-emerald-300 bg-emerald-500/25 text-emerald-200';
                            } else if (isCurrentTurn) {
                              statusText = isMeSeat ? 'YOUR TURN' : 'BIDDING';
                              statusBadgeClass =
                                'border-amber-300 bg-amber-400/30 text-amber-100';
                            } else {
                              statusText = 'WAITING';
                              statusBadgeClass =
                                'border-sky-400/50 bg-sky-500/20 text-sky-100';
                            }
                          } else if (isNominating) {
                            statusText = isMeSeat ? 'YOUR TURN' : 'PICKING';
                            statusBadgeClass =
                              'border-amber-300 bg-amber-400/25 text-amber-100';
                          }

                          return (
                            <div
                              key={seat.seatIndex}
                              className={`min-h-[25px] rounded-md border px-2 py-1 flex items-center justify-between gap-2 text-[clamp(10px,0.72vw,11.5px)] leading-tight ${
                                isCurrentTurn
                                  ? 'border-amber-400/75 bg-amber-500/15'
                                  : isLeader
                                  ? 'border-emerald-400/65 bg-emerald-500/12'
                                  : hasPassed
                                  ? 'border-rose-500/30 bg-[#020B26]/70 opacity-80'
                                  : 'border-[#2563EB]/35 bg-[#020B26]/85'
                              }`}
                            >
                              <span className="inline-flex items-center gap-1.5 min-w-0 text-white font-semibold truncate">
                                <User className="w-[clamp(11px,1.2dvh,13px)] h-[clamp(11px,1.2dvh,13px)] text-sky-300 shrink-0" />
                                <span className="truncate">
                                  {isMeSeat ? 'You' : seat.displayName}
                                </span>
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded border font-mono text-[clamp(9.5px,0.68vw,10.5px)] font-extrabold uppercase tracking-wide shrink-0 tabular-nums ${statusBadgeClass}`}
                              >
                                {statusText}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* C. FINAL WHISTLE (12% of Right Column Height, Bottom-Aligned Across Arena) */}
            <div className="h-full min-h-0 min-w-0">
              {isEnded ? (
                <div className="h-full grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => sendWs({ type: 'REMATCH' })}
                    className={`inline-flex items-center justify-center gap-1.5 h-full px-3 text-[clamp(10px,0.8vw,14px)] font-display font-extrabold rounded-xl cursor-pointer whitespace-nowrap shadow-md ${
                      room.isHost || myRematchVoted
                        ? 'bg-gradient-to-b from-[#E11D38] to-[#B10E27] text-white hover:brightness-110'
                        : 'border border-[#3B82F6]/70 bg-[#0A225A]/90 text-white hover:bg-[#12337E]'
                    }`}
                  >
                    <RotateCcw className="w-[clamp(12px,1.4dvh,16px)] h-[clamp(12px,1.4dvh,16px)] shrink-0" />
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
                    className="inline-flex items-center justify-center gap-1.5 h-full px-3 text-[clamp(10px,0.8vw,14px)] font-display font-extrabold rounded-xl bg-[#ECC953] text-slate-950 hover:bg-amber-300 cursor-pointer whitespace-nowrap shadow-md"
                  >
                    <Trophy className="w-[clamp(12px,1.4dvh,16px)] h-[clamp(12px,1.4dvh,16px)] shrink-0" />
                    <span>Results</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!canCallFinalWhistle}
                  onClick={() => {
                    playCardPlace(settings.soundEnabled);
                    sendWs({ type: 'SOCCER_CALL_GAME_UP' });
                  }}
                  title={
                    canCallFinalWhistle
                      ? 'Call Final Whistle (+20P win bonus)'
                      : `Requires ${targetPoints}+ Squad Points, 3+ Hot Player teammates, and a Legal XI`
                  }
                  className={`w-full h-full px-[clamp(6px,0.8vw,16px)] rounded-xl font-display flex flex-col items-center justify-center gap-[clamp(1px,0.3dvh,4px)] transition-all overflow-hidden ${
                    canCallFinalWhistle
                      ? 'bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 hover:brightness-105 text-slate-950 cursor-pointer shadow-[0_0_28px_rgba(250,204,21,0.42)]'
                      : 'bg-gradient-to-r from-[#C8102E] via-[#E11D38] to-[#9F1239] border border-[#FB7185]/60 text-white cursor-not-allowed shadow-[0_8px_22px_rgba(225,29,56,0.3)]'
                  }`}
                >
                  <div className="flex items-center justify-center gap-[clamp(4px,0.5vw,8px)]">
                    <WhistleIcon
                      className="w-[clamp(16px,2vw,28px)] h-[clamp(12px,1.5vw,20px)] shrink-0"
                      tone={canCallFinalWhistle ? 'dark' : 'white'}
                    />
                    <span className="text-[clamp(11px,1.15vw,20px)] font-extrabold uppercase tracking-wide leading-none whitespace-nowrap">
                      FINAL WHISTLE
                    </span>
                  </div>
                  <span
                    className={`font-mono text-[clamp(7.5px,0.58vw,10px)] font-bold uppercase tracking-wider tabular-nums leading-none truncate max-w-full ${
                      canCallFinalWhistle ? 'text-slate-900/80' : 'text-white/90'
                    }`}
                  >
                    {canCallFinalWhistle
                      ? 'OBJECTIVES COMPLETE · WIN (+20P)'
                      : amEliminated
                      ? 'ELIMINATED · OUT OF COINS'
                      : isWaitingForMySlot
                      ? 'PLACE WON CARD ON PITCH FIRST'
                      : `${mySquadPoints}/${targetPoints} PTS · ${myLiveScore.metrics.specialTeammatesCount}/3 HOT TEAMMATES`}
                  </span>
                </button>
              )}
            </div>
          </aside>
        </div>

        {/* POSITION POOL & OPEN DISCARD NOMINATION MODAL */}
        {marketModalOpen && !activeLot && !isEnded && (
          <Suspense fallback={<PickerModalFallback label="Opening player pool" />}>
            <LazyAuctionMarketModal
              open
              initialTab={marketInitialTab}
              initialPositionFilter={marketInitialPosition}
              initialSelectedAthleteId={marketPreselectAthleteId}
              marketPlayers={auctionState.marketPlayers}
              discardMarket={auctionState.discardMarket}
              myCoins={auctionState.myCoins}
              myPitchSlots={sm.myPitchSlots}
              specialCard={sm.specialCard}
              isMyTurn={canUsePositionDecks}
              unavailableAthleteIds={sm.unavailableAthleteIds ?? []}
              unavailableNames={sm.unavailableNames ?? []}
              onNominatePlayer={handleNominatePlayer}
              onClose={() => setMarketModalOpen(false)}
            />
          </Suspense>
        )}

        {/* POWER CARD ACTIVATION MODAL */}
        {selectingPowerId && myLiveScore.powerEvals[selectingPowerId] && (() => {
          const rawEval = myLiveScore.powerEvals[selectingPowerId];
          const effectiveEval: PowerCardEvaluation =
            !canUsePowerCards && (rawEval.status === 'READY' || rawEval.status === 'SELECTING')
              ? {
                  ...rawEval,
                  status: 'RESTRICTED',
                  disabledReason: amEliminated
                    ? 'Eliminated (Out of Coins)'
                    : isEnded
                    ? 'Match Ended'
                    : 'Power Cards can only be used on your turn when choosing a player to bid.',
                  progressText: amEliminated
                    ? 'Eliminated'
                    : isEnded
                    ? 'Match Ended'
                    : 'Pick Turn Only',
                }
              : rawEval;
          return (
            <Suspense
              fallback={
                <PickerModalFallback label="Opening power card" zClass="z-[90]" />
              }
            >
            <LazySpecPowerActivationModal
              powerId={selectingPowerId}
              evaluation={effectiveEval}
              mode={AUCTION_MODE_DEF}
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

        {/* STAGE 1: SELECTED MODE RULES OVERLAY (Auction Mode Only) */}
        {preMatchStage === 'RULES' && (
          <MultiplayerModeRulesModal
            modeId="mode-auction"
            stage="PRE_MATCH"
            league={sm.league}
            playerCount={sm.seatSummaries.length}
            auctionConfig={auctionState.config}
            onContinue={() => {
              playCardPlace(settings.soundEnabled);
              setPreMatchStage('FORMATION');
            }}
          />
        )}

        {/* STAGE 2: FULL-PAGE RANDOMIZED LOCKED FORMATION DECK REVEAL */}
        {preMatchStage === 'FORMATION' && (
          <FormationRevealStage
            asOverlay
            league={sm.league}
            modeLabel="Auction Mode"
            formation={myFormationSpec}
            revealed={formationRevealed}
            isDrawing={isDrawingFormation}
            deckCount={FORMATIONS.length}
            ctaLabel="KICKOFF"
            onDraw={handleDrawAuctionFormation}
            onKickoff={() => {
              playCardPlace(settings.soundEnabled);
              setPreMatchStage('NONE');
            }}
          />
        )}

        {/* IN-MATCH AUCTION MODE RULES OVERLAY */}
        {showAuctionRulesOverlay && (
          <MultiplayerModeRulesModal
            modeId="mode-auction"
            stage="IN_MATCH"
            league={sm.league}
            playerCount={sm.seatSummaries.length}
            auctionConfig={auctionState.config}
            onContinue={() => setShowAuctionRulesOverlay(false)}
            onClose={() => setShowAuctionRulesOverlay(false)}
          />
        )}

        {/* HOT PLAYER DETAIL & POWER CHART OVERLAY (When Clicking Revealed Hot Player Card) */}
        {showRulesModal && sm.specialCard && (
          <MatchIntroOverlay
            league={sm.league}
            formationCode={myFormationSpec.code}
            formationName={myFormationSpec.name}
            playerCount={sm.seatSummaries.length}
            specialCard={sm.specialCard}
            activeRules={[activeRuleForIntro]}
            isPracticeMode={false}
            inMatch
            onKickOff={() => setShowRulesModal(false)}
          />
        )}

        {/* VICTORY RESULTS OVERLAY */}
        {isEnded && showResultsModal && (
          <VictoryResultsOverlay
            league={sm.league}
            endedByGameUp={resolvedFinishType !== 'EMPTY_DECK'}
            finishLabel={sm.finishReason ?? 'Final Whistle'}
            victoryType={resolvedFinishType}
            modeId={AUCTION_MODE_DEF.id}
            modeTitle={AUCTION_MODE_DEF.title}
            activatedPowersSummary={myPowerState.activationHistory}
            isPracticeMode={false}
            careerAward={careerXpToast}
            rankingsTable={auctionRankingsTable}
            matchXpDeltas={{}}
            activeRulesCount={1}
            specialCard={sm.specialCard}
            mySeatIndex={sm.mySeatIndex}
            winnerSeatIndex={sm.winnerSeat}
            primaryActionLabel={
              room.isHost
                ? room.rematchVotes.length > 0
                  ? `Rematch (${room.rematchVotes.length} Ready)`
                  : 'Rematch'
                : myRematchVoted
                ? 'Ready for Rematch'
                : 'Vote Rematch'
            }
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

        {/* ROOM OPTIONS MENU MODAL */}
        {showMenuModal && (
          <div className="sb-modal-backdrop z-[85] bg-[#01081C]/85 backdrop-blur-md">
            <div className="sb-modal-panel max-w-md overflow-y-auto rounded-2xl border border-[#2563EB]/70 bg-gradient-to-b from-[#071844] to-[#030D28] p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/15 pb-3">
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-extrabold text-white truncate">
                    {room.roomName} · {room.code}
                  </h3>
                  <p className="text-xs text-sky-200 truncate">
                    Match #{room.matchNumber || 1} · Auction Mode ·{' '}
                    {LEAGUE_HOME_NATION[sm.league as LeagueName]?.label ?? sm.league}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMenuModal(false)}
                  className="p-2 rounded-lg border border-white/20 bg-white/10 text-white cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowMenuModal(false);
                    setShowRulebook(true);
                  }}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#3B82F6]/60 bg-[#0A225A] text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#12337E] cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-sky-300" />
                  <span>Open Official Rulebook</span>
                </button>

                {!isLocalSolo && (
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="w-full py-2.5 px-4 rounded-xl border border-amber-400/50 bg-amber-500/15 text-amber-200 text-xs font-bold flex items-center justify-center gap-2 hover:bg-amber-500/25 cursor-pointer"
                  >
                    {copiedLink ? <Check className="w-4 h-4 text-sky-300" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedLink ? 'Invite Link Copied!' : `Copy Invite Link (?room=${room.code})`}</span>
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenuModal(false);
                      onOpenProfile();
                    }}
                    className="py-2.5 px-3 rounded-xl border border-[#3B82F6]/50 bg-[#071B4B] text-xs font-bold text-white flex items-center justify-center gap-2 hover:bg-[#0D286B] cursor-pointer"
                  >
                    <User className="w-4 h-4 text-amber-300" />
                    <span>Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleFullscreen}
                    className="py-2.5 px-3 rounded-xl border border-[#3B82F6]/50 bg-[#071B4B] text-xs font-bold text-white flex items-center justify-center gap-2 hover:bg-[#0D286B] cursor-pointer"
                  >
                    {browserFs ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                    <span>{browserFs ? 'Exit Fullscreen' : 'Fullscreen'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                    className="py-2.5 px-3 rounded-xl border border-white/15 bg-white/5 text-xs font-bold text-white flex items-center justify-center gap-2 hover:bg-white/10 cursor-pointer"
                  >
                    {settings.soundEnabled ? (
                      <Volume2 className="w-4 h-4 text-sky-300" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-slate-400" />
                    )}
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
                    className="w-full py-2.5 px-4 rounded-xl bg-[#2563EB] text-white font-display text-xs font-extrabold flex items-center justify-center gap-2 hover:bg-[#3B82F6] cursor-pointer"
                  >
                    <Users className="w-4 h-4" />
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
                    className="py-2.5 px-3 rounded-xl border border-rose-400/50 bg-[#C8102E]/30 text-rose-100 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#E11D38]/40 cursor-pointer"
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

        {/* LIVE MANAGER PREVIEW MODAL (Clickable Mid-Match Opponent / Self Summary) */}
        {!isEnded && opponentPreviewSeat !== null && (() => {
          const previewSummary = sm.seatSummaries.find(
            (s) => s.seatIndex === opponentPreviewSeat
          );
          if (!previewSummary) return null;
          const isMePreview = previewSummary.seatIndex === sm.mySeatIndex;
          const previewFormation = resolveFormation(
            isMePreview ? sm.myFormationId : previewSummary.formationCode
          );
          const previewRows = getFormationVisualRows(previewFormation);
          const previewCoins =
            previewSummary.coins ?? auctionState.seatCoins[previewSummary.seatIndex] ?? 0;
          const isPreviewElim =
            Boolean(previewSummary.eliminated) ||
            eliminatedSeats.includes(previewSummary.seatIndex);
          return (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`${previewSummary.displayName} Manager Preview`}
              onClick={() => setOpponentPreviewSeat(null)}
              className="sb-modal-backdrop z-[82] bg-[#01081C]/80 backdrop-blur-sm"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md rounded-2xl border border-[#2563EB]/75 bg-gradient-to-b from-[#071844] via-[#051438] to-[#030D28] p-4 space-y-3.5 text-white shadow-2xl"
              >
                <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-2.5">
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-sky-300">
                      {isMePreview ? 'Your Manager Status' : 'Rival Scout Report'}
                    </div>
                    <h3 className="font-display text-lg font-extrabold text-white truncate">
                      {previewSummary.displayName}{' '}
                      <span className="text-amber-300">· {previewFormation.code}</span>
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpponentPreviewSeat(null)}
                    aria-label="Close manager preview"
                    className="p-1.5 rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20 cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-2.5 py-2 text-center">
                    <div className="font-mono text-[10px] uppercase text-amber-200/80">Coins</div>
                    <div className="font-display text-base font-black text-amber-300 tabular-nums">
                      {previewCoins}C
                    </div>
                  </div>
                  <div className="rounded-xl border border-sky-400/35 bg-[#041132]/90 px-2.5 py-2 text-center">
                    <div className="font-mono text-[10px] uppercase text-sky-200/80">
                      Hot Mates
                    </div>
                    <div className="font-display text-base font-black text-white tabular-nums">
                      {previewSummary.teammatesCount ?? 0}/3
                    </div>
                  </div>
                  <div className="rounded-xl border border-sky-400/35 bg-[#041132]/90 px-2.5 py-2 text-center">
                    <div className="font-mono text-[10px] uppercase text-sky-200/80">
                      Powers
                    </div>
                    <div className="font-display text-base font-black text-emerald-300 tabular-nums">
                      +{previewSummary.powerBonusPts}P ({previewSummary.powerCount ?? 0})
                    </div>
                  </div>
                </div>

                {/* Mini Formation Pitch Diagram (Hidden XI Identities Until Full Time) */}
                <div className="rounded-xl border border-emerald-400/35 bg-[#041A12] px-3 py-3 space-y-2">
                  <div className="flex items-center justify-between text-[10.5px] font-mono text-emerald-200/90">
                    <span>FORMATION: {previewFormation.name}</span>
                    <span>
                      {previewSummary.cardCount}/11 FIELDED · {previewFormation.code}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {previewRows.map((row) => (
                      <div key={row.key} className="flex items-center justify-center gap-2">
                        {row.indices.map((idx) => (
                          <span
                            key={`${row.pos}-${idx}`}
                            className="w-8 h-10 rounded-md border border-emerald-300/45 bg-emerald-950/70 flex items-center justify-center font-mono text-[9.5px] font-extrabold text-emerald-100"
                          >
                            {row.pos === 'ATK' ? 'ATT' : row.pos}
                          </span>
                        ))}
                      </div>
                    ))}
                  </div>
                  {!isMePreview && (
                    <p className="text-[10.5px] text-center text-sky-200/75">
                      {isPreviewElim
                        ? 'This manager has been eliminated (out of coins).'
                        : 'Opponent player identities reveal at Final Whistle.'}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {showRulebook && <RulebookModal onClose={() => setShowRulebook(false)} />}
      </div>
    </GameViewport>
  );
};
