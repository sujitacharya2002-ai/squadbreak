import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { FormationRevealStage } from './FormationRevealStage';
import { getSeriesRematchLabel } from '../utils/series';
import {
  AlertTriangle,
  Award,
  Check,
  Clock,
  Gavel,
  Lock,
  Maximize2,
  Menu,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Shield,
  Trophy,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {
  FORMATIONS,
  PlayerCard,
  Position,
  RuleCardSpec,
  resolveFormation,
} from '../data/gddData';
import {
  getMultiplayerSoccerModeDef,
} from '../data/gameModesRegistry';
import { POWER_CARD_BY_ID, type PowerCardId } from '../data/powerCardsRegistry';
import {
  getHotTeammateGroupLabel,
  getSinglePlayerCardBasePoints,
  isLegendCard,
  isSpecialPlayerTeammate,
} from '../data/playerMetadata';
import {
  AUCTION_BID_INCREMENT,
  AUCTION_MISSING_TEAMMATES_PENALTY,
  AUCTION_BID_TURN_SECONDS,
  AUCTION_DEFAULT_CONFIG,
  getPlayerMinDiscardPrice,
  normalizeAuctionNominations,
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
  isBrowserFullscreenSupported,
  subscribeBrowserFullscreen,
  toggleBrowserFullscreen,
} from '../utils/gameSettings';
import { playCardDiscard, playCardDraw, playCardPlace } from '../utils/soundFx';
import { CRICKET_CARD_SCALE, getFormationVisualRows, getRowCounts, useFormationCardSize } from '../hooks/useAdaptiveArena';
import { useSquadReveal } from '../hooks/useMatchOpening';
import { isDevUiEnabled } from '../config/testingConfig';
import type { ArenaParticipantItem } from './AdaptiveArenaSystem';
import { CanvasInspectToggleButton, GameViewport } from './GameViewport';
import { LockSquadButton } from './LockSquadButton';
import {
  MatchRankingRow,
  VictoryResultsOverlay,
} from './GameOverlays';
import { PlayerTradingCard, SpecialHeroCard } from './PlayerTradingCard';
import { FormationRows, SquadTag } from './ArenaPanels';
import { CricketGround } from './CricketPitch';
import { fitsOverseasLimit, hasPlaceForPlayer } from '../data/cricketMatch';
import { useIsCricket, usePositionLabel, useTeamWord } from './MatchSport';
import { HotTeammateFireworks } from './HotTeammateFireworks';
import { AUCTION_POWER_CARD_ART, getPowerCardChip, SpecPowerTradingCard } from './PowerTradingCard';
import { GoldenCoinIcon } from './GoldenCoinIcon';
import {
  LazyAuctionMarketModal,
  LazySpecPowerActivationModal,
  PickerModalFallback,
  prefetchAuctionMarketModal,
  prefetchSpecPowerActivationModal,
} from './lazyArenaModals';
import { DeckCardBack } from './DeckCardBack';
import { SquadRulesPage } from './SquadRulesPage';
import { HotPlayerModal } from './HotPlayerModal';
import { RoomMenuModal } from './RoomMenuModal';
import { RulebookPage } from './RulebookPage';
import { TransferRouletteButton } from './TransferRouletteButton';
import { TransferRouletteOverlay } from './TransferRouletteOverlay';
import { HijackRevealOverlay } from './HijackRevealOverlay';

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

/** Gold-bordered box with the lowest bid that counts */
export const BidMinimum: React.FC<{ amount: number | null; label?: string }> = ({ amount, label = 'MIN' }) => (
  <div className="sb-auction-bid-min">
    <span>{label}</span>
    <strong>
      {amount === null ? (
        '-'
      ) : (
        <>
          <GoldenCoinIcon />
          {amount}
        </>
      )}
    </strong>
  </div>
);

export const AuctionTimerBar: React.FC<{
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
  const [hoveredSwapSlotKey, setHoveredSwapSlotKey] = useState<string | null>(null);
  const [selectingPowerId, setSelectingPowerId] = useState<PowerCardId | null>(null);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);
  const [preMatchStage, setPreMatchStage] = useState<'NONE' | 'RULES' | 'FORMATION'>('NONE');
  const [formationRevealed, setFormationRevealed] = useState<boolean>(false);
  const [isDrawingFormation, setIsDrawingFormation] = useState<boolean>(false);
  const [showMenuModal, setShowMenuModal] = useState<boolean>(false);
  const cricket = useIsCricket();
  const positionLabel = usePositionLabel();
  const teamWord = useTeamWord();
  const modeDef = getMultiplayerSoccerModeDef('mode-auction', sm.league);
  const [showRulebook, setShowRulebook] = useState<boolean>(false);
  const [showResultsModal, setShowResultsModal] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [marketModalOpen, setMarketModalOpen] = useState<boolean>(false);
  const [marketInitialTab, setMarketInitialTab] = useState<'MARKET' | 'DISCARD'>('MARKET');
  const [marketInitialPosition, setMarketInitialPosition] = useState<'ALL' | Position>('ALL');
  const [marketPreselectAthleteId, setMarketPreselectAthleteId] = useState<string | null>(null);
  const [legendsFinishedNotice, setLegendsFinishedNotice] = useState<string | null>(null);
  const [turnPowerToast, setTurnPowerToast] = useState<string | null>(null);
  const [localBrowserFs, setLocalBrowserFs] = useState<boolean>(
    () => browserFs || isBrowserFullscreenActive()
  );
  const fullscreenSupported = isBrowserFullscreenSupported();
  const isFsActive = browserFs || localBrowserFs;
  const prevLegendsCountRef = useRef<number | null>(null);
  const shownIntroKeyRef = useRef<string | null>(null);
  const formationTimerRef = useRef<number | null>(null);
  const squadRevealing = useSquadReveal(preMatchStage !== 'NONE');

  useEffect(() => {
    setLocalBrowserFs(isBrowserFullscreenActive());
    return subscribeBrowserFullscreen(setLocalBrowserFs);
  }, []);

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
    lockedSeats: [],
  };

  const lockedSeats = auctionState.lockedSeats ?? [];
  const amLocked = !isEnded && lockedSeats.includes(sm.mySeatIndex);

  const activeLot = auctionState.activeLot;

  // Regular turn: no active discard bid, not locked, not ended, and it is our sequential turn
  const isMyRegularTurn =
    !isEnded &&
    !amLocked &&
    !activeLot &&
    auctionState.nominatorSeatIndex === sm.mySeatIndex;

  // 4 Position Decks & Power Cards ONLY unlock when allowed to choose a player for bid
  const canUsePositionDecks = isMyRegularTurn && !auctionState.purchasedThisTurn;
  const canUsePowerCards = isMyRegularTurn;
  const nominationsLimit = normalizeAuctionNominations(auctionState.config.nominationsPerParticipant);
  const nominationsUsed = auctionState.myNominationsUsed ?? 0;
  const nominationsRemaining =
    auctionState.myNominationsRemaining ?? Math.max(0, nominationsLimit - nominationsUsed);
  const canNominateAny = canUsePositionDecks && nominationsRemaining > 0;

  const regularTurnManagerName =
    room.seats.find((s) => s.seatIndex === auctionState.nominatorSeatIndex)?.displayName ??
    'Manager';

  const isWaitingForMySlot =
    !isEnded &&
    !amLocked &&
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
    !amLocked &&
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

  const idleDiscard = auctionState.discardMarket[0] ?? null;
  const idleDiscardId = idleDiscard?.player.athleteId ?? null;
  const idleDiscardMinPrice = idleDiscard
    ? getPlayerMinDiscardPrice(idleDiscard.player, auctionState.config)
    : 0;

  const [customBidAmount, setCustomBidAmount] = useState<number>(minRequiredBid);
  // Raw text while typing, so a half-typed amount is not replaced by the minimum
  const [bidDraft, setBidDraft] = useState<string | null>(null);
  const prevLotIdRef = useRef<string | null>(null);

  useEffect(() => {
    const currentLotId = activeLot?.lotId ?? null;
    if (!activeLot) {
      prevLotIdRef.current = null;
      setBidDraft(null);
      setCustomBidAmount(idleDiscardMinPrice);
      return;
    }
    const isNewLot = prevLotIdRef.current !== currentLotId;
    prevLotIdRef.current = currentLotId;
    if (isNewLot) setBidDraft(null);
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
    idleDiscardId,
    idleDiscardMinPrice,
  ]);

  const canPlaceBidNow =
    isMyBidTurn &&
    !isExcludedThrower &&
    !isHighestBidder &&
    !hasPassedLot &&
    auctionState.myCoins >= minRequiredBid;

  const canPassBidNow =
    isMyBidTurn && !isExcludedThrower && !isHighestBidder && !hasPassedLot;

  const hijackState = !isLocalSolo ? auctionState.hijack ?? null : null;
  const hijackPendingForMe = Boolean(hijackState?.myPendingForCurrentLot);
  const canHijackNow = Boolean(hijackState?.canActivate);
  const hijackPriceLabel = hijackState?.currentLotPrice ?? null;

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
        setPreMatchStage('FORMATION');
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
    showRulebook ||
    showRulesModal ||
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

  const transferRoulette = !isLocalSolo ? auctionState.transferRoulette ?? null : null;
  const activeRouletteSession = !isEnded ? transferRoulette?.activeSession ?? null : null;
  const [rouletteMinimized, setRouletteMinimized] = useState(false);
  const [rouletteActivating, setRouletteActivating] = useState(false);
  const [rouletteSubmitting, setRouletteSubmitting] = useState(false);

  useEffect(() => {
    if (activeRouletteSession) {
      setRouletteMinimized(false);
      setRouletteActivating(false);
    } else {
      setRouletteMinimized(false);
      setRouletteSubmitting(false);
    }
  }, [activeRouletteSession?.sessionId]);

  useEffect(() => {
    if (!rouletteActivating) return;
    const t = window.setTimeout(() => setRouletteActivating(false), 1800);
    return () => window.clearTimeout(t);
  }, [rouletteActivating]);

  useEffect(() => {
    if (!rouletteSubmitting) return;
    const t = window.setTimeout(() => setRouletteSubmitting(false), 1800);
    return () => window.clearTimeout(t);
  }, [rouletteSubmitting]);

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
    () => getRowCounts(displayedVisualRows),
    [displayedVisualRows]
  );

  const pitchCardMetrics = useFormationCardSize(pitchStageRef, {
    cardScale: cricket ? CRICKET_CARD_SCALE : 1,
    rowCounts: formationRowCounts,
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
    modeDef,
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
          specialCard: null,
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
        `All ${scopeLabel} Legend cards for exchange are finished! No eligible Legends remain in the trade pool.`
      );
    } else if (remainingExchangeLegendsCount > 0) {
      setLegendsFinishedNotice(null);
    }
  }, [remainingExchangeLegendsCount, restrictLegendsToLeague, sm.league]);

  useEffect(() => {
    // Cricket's cards also open outside the manager's turn, to show what they need
    if (!cricket && !canUsePowerCards && selectingPowerId) {
      setSelectingPowerId(null);
    }
  }, [cricket, canUsePowerCards, selectingPowerId]);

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
        mode: modeDef,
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
            mode: modeDef,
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

  const swapPreviewForSlot = useMemo(() => {
    if (!isWaitingForMySlot || !activeLot) return null;
    const incomingPos = activeLot.player.position;
    const results: Record<string, { beforePts: number; afterPts: number; delta: number }> = {};
    for (let idx = 0; idx < (displayedFormation.slots[incomingPos] ?? 0); idx++) {
      const slotKey = `${incomingPos}-${idx}`;
      const nextSlots = { ...sm.myPitchSlots, [slotKey]: activeLot.player };
      const nextScored = scoreSinglePlayerSquad({
        mode: modeDef,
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
    const isInspected = isEnded && inspectedSeatIndex === s.seatIndex;
    const isLocked = Boolean(s.squadLocked) || lockedSeats.includes(s.seatIndex);

    let statusLabel = 'WAIT';
    let isActive = false;
    if (isLocked) {
      statusLabel = 'LOCKED';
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
      // Rivals' coins, points and formation stay hidden until the match ends.
      subtitle: isMe ? `${auctionState.myCoins} Coins` : undefined,
      scoreLabel: isMe || isEnded ? `${s.liveScore}P` : '',
      statusLabel,
      isYou: isMe,
      isBot: s.isBot,
      isActiveTurn: isActive,
      isLocked,
      isInspected,
      clickable: isEnded,
      onClick: () => setInspectedSeatIndex(s.seatIndex),
    };
  });

  const activeRuleForIntro: RuleCardSpec = {
    id: modeDef.id,
    title: modeDef.title,
    shortTag: modeDef.category,
    category: 'Balance',
    description: modeDef.winningConditionSummary,
    bonusPoints: 20,
    penaltyPoints: 20,
    predicateJson: modeDef.id,
    evaluate: () => ({
      passed: myLiveScore.objectiveEval.allPassed,
      progress: `${mySquadPoints} PTS · ${myLiveScore.metrics.specialTeammatesCount}/3 TM`,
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
                mode: modeDef,
                league: sm.league,
                pitchSlots: seatSlots,
                formation: seatFormation,
                specialCard: sm.specialCard,
                powerState:
                  revealed?.powerState ??
                  (s.seatIndex === sm.mySeatIndex
                    ? myPowerState
                    : createInitialMatchPowerState()),
                isCaller: false,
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
            name: baseName,
            isAuction: true,
            rank: s.rank,
            hotTeammatesCount: s.teammatesCount ?? scored?.metrics.specialTeammatesCount ?? 0,
            remainingCoins: s.coins ?? 0,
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
              (s.objectivesPassed ?? scored?.objectiveEval.allPassed ?? false),
            passedRulesCount: s.objectivesCompletedCount ?? seatPassedCount,
            totalRulesCount: s.objectivesTotalCount ?? seatTotalCount,
            ruleAdjustment,
            ruleResults: [
              {
                rule: activeRuleForIntro,
                passed:
                  (s.objectivesPassed ?? scored?.objectiveEval.allPassed ?? false),
                progress: `${s.objectivesCompletedCount ?? seatPassedCount}/${
                  s.objectivesTotalCount ?? seatTotalCount
                } Objectives`,
                adjustment: ruleAdjustment,
              },
            ],
            ruleBreakActive: false,
            koEligible: false,
            xpEligible: Boolean(s.xpEligible),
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
          if (a.rank !== b.rank) return (a.rank ?? 0) - (b.rank ?? 0);
          return b.netScore - a.netScore;
        })
    : [],
    [isEnded, sm, myPowerState, resolvedFinishType, matchUnavailablePool]
  );

  const handleToggleFullscreen = () => {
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
    if (isEnded || amLocked) return;
    playCardPlace(settings.soundEnabled);
    setMarketInitialTab('DISCARD');
    setMarketInitialPosition('ALL');
    setMarketPreselectAthleteId(preselectAthleteId);
    setMarketModalOpen(true);
  };

  const handleNominatePlayer = (
    _source: 'MARKET' | 'DISCARD',
    athleteId: string,
    openingBid?: number
  ) => {
    if (!canUsePositionDecks || !canNominateAny) return;
    playCardPlace(settings.soundEnabled);
    sendWs({ type: 'AUCTION_NOMINATE_PLAYER', athleteId, openingBid });
    setMarketModalOpen(false);
  };

  const handleDirectPurchase = (
    _source: 'MARKET' | 'DISCARD',
    athleteId: string
  ) => {
    if (!canUsePositionDecks || auctionState.myDirectPurchaseUsed) return;
    playCardPlace(settings.soundEnabled);
    sendWs({ type: 'AUCTION_DIRECT_PURCHASE', athleteId });
    setMarketModalOpen(false);
  };

  const handleActivateTransferRoulette = () => {
    if (!transferRoulette || !transferRoulette.canActivate || rouletteActivating) return;
    playCardPlace(settings.soundEnabled);
    setRouletteActivating(true);
    setMarketModalOpen(false);
    sendWs({ type: 'AUCTION_TRANSFER_ROULETTE_ACTIVATE' });
  };

  const handleConfirmTransferRoulette = (
    sessionId: string,
    athleteId: string,
    slotKey: string
  ) => {
    if (!activeRouletteSession || rouletteSubmitting) return;
    playCardPlace(settings.soundEnabled);
    setRouletteSubmitting(true);
    sendWs({
      type: 'AUCTION_TRANSFER_ROULETTE_CONFIRM',
      sessionId,
      athleteId,
      slotKey,
    });
  };

  const handleSkipTransferRoulette = (sessionId: string) => {
    if (!activeRouletteSession || rouletteSubmitting) return;
    playCardDiscard(settings.soundEnabled);
    setRouletteSubmitting(true);
    setRouletteMinimized(false);
    sendWs({
      type: 'AUCTION_TRANSFER_ROULETTE_SKIP',
      sessionId,
    });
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

  const handleHijack = () => {
    if (!canHijackNow) return;
    playCardPlace(settings.soundEnabled);
    sendWs({ type: 'AUCTION_HIJACK' });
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

  /** The picking arena only opens on your own turn; the bidding arena stays up the rest of the match */
  const isBiddingArena = !isEnded && !isMyRegularTurn;
  const canOpenMarketAction = canNominateAny || (canUsePositionDecks && !auctionState.myDirectPurchaseUsed);
  const isPickAllowed = canOpenMarketAction && totalMarketDeckCount > 0;
  /** Tap to pick a player to auction. Phones show it beside the power cards, larger screens in the right column. */
  const pickDeck = (
    <div className="relative" onMouseEnter={prefetchAuctionMarketModal} onFocusCapture={prefetchAuctionMarketModal}>
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-3 rounded-2xl bg-gradient-to-tr from-cyan-400/55 via-blue-500/45 to-amber-300/45 blur-xl ${
          isPickAllowed ? 'animate-pulse' : 'opacity-0'
        }`}
      />
      <DeckCardBack
        variant="PICK"
        count={totalMarketDeckCount}
        subtitle="AUCTION PICK"
        footerText={
          totalMarketDeckCount === 0
            ? 'EMPTY'
            : isPickAllowed
            ? nominationsRemaining > 0
              ? 'PICK'
              : 'DIRECT BUY'
            : activeLot
            ? 'BIDDING'
            : canUsePositionDecks
            ? '0 NOMS'
            : 'WAIT'
        }
        stackDepth
        glow={isPickAllowed}
        dimmed={!isPickAllowed}
        disabled={!isPickAllowed}
        tooltip={
          isPickAllowed
            ? nominationsRemaining > 0
              ? `Pick a player to auction (${nominationsRemaining}/${nominationsLimit} nominations left)`
              : '0 nominations left — open to use your Direct Buy'
            : activeLot
            ? 'Finish the live bidding first'
            : canUsePositionDecks
            ? '0 nominations left — pass turn or lock squad'
            : `Wait for your turn (${totalMarketDeckCount} players left)`
        }
        onClick={handleOpenAuctionPickDeck}
      />
    </div>
  );

  return (
    <GameViewport
      backdropImage="/assets/squadbreak/stadium-night.jpg"
      backdropClass="bg-[#02081E]"
      themeMode="stadium"
      responsive
      onExitToMenu={onLeaveRoom}
      exitLabel="Leave Match"
    >
      <div className={`sb-auction-arena ${isBiddingArena ? 'sb-auction-arena--bid' : 'sb-auction-arena--pick'} relative text-slate-100`}>
        <HotTeammateFireworks
          style="AUCTION"
          matchKey={`${room.code}-${room.matchNumber}`}
          pitchSlots={sm.myPitchSlots}
          specialCard={sm.specialCard}
          active={!isEnded && preMatchStage === 'NONE' && !squadRevealing}
          soundEnabled={settings.soundEnabled}
        />

        {/* ROW 1: COMPACT FULL-WIDTH TOP NAVIGATION BAR (Figma Artboard 1) */}
        <header className="sb-auction-topbar-wrap relative z-20 min-w-0">
          <div className="sb-auction-topbar rounded-xl bg-gradient-to-r from-[#071844] via-[#09215E] to-[#071844] border border-[#2563EB]/60 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center shadow-[0_8px_24px_rgba(2,10,36,0.55)] relative overflow-hidden">
            {/* Left: Emblem + Auction Mode / League */}
            <div className="sb-auction-topbar-info flex items-center gap-[clamp(6px,calc(0.55*var(--vw)),10px)] min-w-0 relative z-10">
              <span className="inline-flex items-center justify-center w-[clamp(20px,calc(2.7*var(--vh)),28px)] h-[clamp(20px,calc(2.7*var(--vh)),28px)] rounded-lg bg-[#0A2563] border border-[#3B82F6]/80 text-white shrink-0 shadow-sm">
                <Shield className="w-[clamp(11px,calc(1.5*var(--vh)),15px)] h-[clamp(11px,calc(1.5*var(--vh)),15px)] text-white" />
              </span>
              <span className="font-display text-[clamp(11px,calc(1.1*var(--vw)),17px)] font-extrabold tracking-tight truncate leading-none">
                <span className="text-white">Auction Mode</span>{' '}
                <span className="text-[#FF3B5C]">/ {sm.league}</span>
              </span>
            </div>

            {/* Center: Current Game Status & Active Turn / Live Bidding Pill */}
            <div className="sb-auction-topbar-info flex items-center justify-center min-w-0 max-w-[calc(42*var(--vw))] relative z-10">
              <span
                className={`inline-flex items-center gap-1.5 px-[clamp(8px,calc(0.9*var(--vw)),14px)] py-[clamp(2px,calc(0.38*var(--vh)),5px)] rounded-full border font-mono text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-extrabold tracking-wide whitespace-nowrap truncate shadow-sm ${
                  timerPaused && isLiveBidding
                    ? 'border-sky-300/75 bg-sky-500/20 text-sky-100'
                    : isLiveBidding
                    ? 'border-[#F59E0B]/80 bg-[#3A2A06]/90 text-[#FEF3C7]'
                    : 'border-[#3B82F6]/55 bg-[#041132]/90 text-sky-200'
                }`}
              >
                <Gavel className="w-[clamp(10px,calc(1.25*var(--vh)),13px)] h-[clamp(10px,calc(1.25*var(--vh)),13px)] text-[#FCD34D] shrink-0" />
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
                    className="font-extrabold text-[#FCD34D] tabular-nums shrink-0"
                    urgentClassName="px-1.5 py-0.5 rounded bg-rose-600 text-white font-black animate-pulse shadow-[0_0_10px_rgba(244,63,94,0.7)]"
                  />
                )}
              </span>
            </div>

            {/* Right: Coin Balance Pill, Wifi Indicator & Menu Button */}
            <div className="flex items-center justify-end gap-[clamp(5px,calc(0.5*var(--vw)),8px)] min-w-0 relative z-10">
              <div
                className="inline-flex items-center gap-1.5 h-[clamp(20px,calc(2.9*var(--vh)),30px)] px-[clamp(7px,calc(0.75*var(--vw)),12px)] rounded-full border-[1.2px] border-[#EAB308]/80 bg-[#0A225A] shadow-[0_0_14px_rgba(234,179,8,0.2)] shrink-0"
                title={
                  hijackState && hijackState.reservedCoins > 0
                    ? `${hijackState.reservedCoins}C reserved for Hijack`
                    : undefined
                }
              >
                <GoldenCoinIcon className="w-[clamp(12px,calc(1.5*var(--vh)),15px)] h-[clamp(12px,calc(1.5*var(--vh)),15px)] shrink-0" />
                <span className="font-mono text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-extrabold text-[#FDE047] tabular-nums leading-none">
                  {auctionState.myCoins.toLocaleString()}
                </span>
                <span className="font-mono text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-extrabold text-[#FDE047]/90 leading-none">
                  Coins
                </span>
                {hijackState && hijackState.reservedCoins > 0 && (
                  <span className="font-mono text-[10px] font-bold text-rose-200 leading-none whitespace-nowrap">
                    ({hijackState.reservedCoins}C held)
                  </span>
                )}
              </div>

              {isDevUiEnabled() && (
                <div>
                  <CanvasInspectToggleButton tone="stadium" />
                </div>
              )}

              <span
                title={wsConnected ? 'Live Connection' : 'Reconnecting'}
                className={`inline-flex items-center justify-center w-[clamp(20px,calc(2.9*var(--vh)),30px)] h-[clamp(20px,calc(2.9*var(--vh)),30px)] rounded-full border border-[#3B82F6]/80 bg-[#0A225A] shadow-sm shrink-0 ${
                  wsConnected ? 'text-sky-300' : 'text-amber-300'
                }`}
              >
                {wsConnected ? (
                  <Wifi className="w-[clamp(10px,calc(1.35*var(--vh)),14px)] h-[clamp(10px,calc(1.35*var(--vh)),14px)]" />
                ) : (
                  <WifiOff className="w-[clamp(10px,calc(1.35*var(--vh)),14px)] h-[clamp(10px,calc(1.35*var(--vh)),14px)]" />
                )}
              </span>

              {fullscreenSupported && (
                <button
                  type="button"
                  data-fullscreen-toggle="true"
                  onClick={handleToggleFullscreen}
                  aria-label={isFsActive ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  title={isFsActive ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  className="inline-flex items-center justify-center w-[clamp(20px,calc(2.9*var(--vh)),30px)] h-[clamp(20px,calc(2.9*var(--vh)),30px)] rounded-full border border-[#3B82F6]/80 bg-[#0A2563] text-white hover:bg-[#12337E] transition-colors cursor-pointer shrink-0 shadow-sm"
                >
                  {isFsActive ? (
                    <Minimize2 className="w-[clamp(10px,calc(1.35*var(--vh)),14px)] h-[clamp(10px,calc(1.35*var(--vh)),14px)]" />
                  ) : (
                    <Maximize2 className="w-[clamp(10px,calc(1.35*var(--vh)),14px)] h-[clamp(10px,calc(1.35*var(--vh)),14px)]" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowMenuModal(true)}
                aria-label="Open Room Menu"
                className="inline-flex items-center justify-center w-[clamp(20px,calc(2.9*var(--vh)),30px)] h-[clamp(20px,calc(2.9*var(--vh)),30px)] rounded-full border border-[#3B82F6]/80 bg-[#0A2563] text-white hover:bg-[#12337E] transition-colors cursor-pointer shrink-0 shadow-sm"
              >
                <Menu className="w-[clamp(11px,calc(1.45*var(--vh)),15px)] h-[clamp(11px,calc(1.45*var(--vh)),15px)]" />
              </button>
            </div>
          </div>
        </header>

        {/* ROW 2: MULTIPLAYER PARTICIPANT TABS (2–5 Equal-Width Tabs) */}
        <div className="sb-auction-participants-wrap relative z-20 min-w-0">
          <div
            className="sb-auction-participants-bar"
            style={{
              gridTemplateColumns: `repeat(${Math.max(1, participantItems.length)}, minmax(0, 1fr))`,
            }}
          >
            {participantItems.map((p) => {
              const isHighlighted = p.isActiveTurn || p.isInspected;
              const tabClasses = p.isLocked && !isEnded
                ? 'border-[#34D399]/50 bg-[#06301F]/80 text-[#A7F3D0]'
                : p.isInspected
                ? 'border-amber-300 bg-gradient-to-r from-[#C8102E] to-[#E11D38] text-white'
                : p.isActiveTurn
                ? 'border-[#FB7185] bg-gradient-to-r from-[#C8102E] to-[#E11D38] text-white'
                : 'border-[#2563EB]/40 bg-[#071948] text-[#DBEAFE] hover:border-[#60A5FA]/90';

              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={!p.clickable}
                  onClick={p.onClick}
                  title={isEnded ? `See ${p.name}'s eleven` : p.name}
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
                  {p.isLocked && !isEnded && <Lock aria-label="Squad locked" className="w-3.5 h-3.5 shrink-0" />}
                  {p.subtitle && !isEnded && (
                    <span
                      className={`font-mono text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-bold tabular-nums shrink-0 ${
                        isHighlighted ? 'text-[#FEF08A]' : 'text-[#93C5FD]'
                      }`}
                    >
                      · {auctionState.myCoins.toLocaleString()}C
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* FLOATING NON-LAYOUT-SHIFTING NOTICES & TOASTS */}
        {(serverError || (legendsFinishedNotice && !isEnded) || (turnPowerToast && !isEnded)) && (
          <div className="sb-auction-notices pointer-events-none absolute top-[clamp(52px,calc(7.5*var(--vh)),80px)] inset-x-4 z-40 flex flex-col items-center gap-1.5">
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

        {/* ROW 3: PRIMARY THREE-COLUMN RESPONSIVE ARENA */}
        <div className="sb-auction-grid relative z-10">
          {/* ==============================================================
              LEFT COLUMN (16%): SQUAD POINTS, OBJECTIVES, HOT PLAYER, HOT TEAMMATES
              ============================================================== */}
          <aside className="sb-auction-left">
            {/* A. SQUAD POINTS (Clean Points-Only Readout — Figma Artboard 1) */}
            <div className="min-w-0 min-h-[clamp(38px,calc(8.5*var(--vh)),96px)] rounded-xl border border-[#E11D38]/75 bg-gradient-to-br from-[#4A1033] via-[#0B2A70] to-[#071948] px-[clamp(8px,calc(0.75*var(--vw)),12px)] py-[clamp(6px,calc(1*var(--vh)),12px)] flex flex-col items-center justify-center gap-1 relative overflow-hidden">
              {inspectedRevealed && (
                <div className="relative z-10 font-mono text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-bold uppercase tracking-wider text-sky-200 truncate max-w-full">
                  {inspectedSeatInfo?.displayName ?? 'Opponent'} · {displayedFormation.code}
                </div>
              )}

              <div className="relative z-10 font-display text-[clamp(22px,calc(2.45*var(--vw)),38px)] font-black text-white tabular-nums leading-none tracking-tight flex items-baseline justify-center gap-1.5 whitespace-nowrap">
                <span>{displayedTotalPoints}</span>
                <span className="text-[clamp(12px,calc(1.05*var(--vw)),17px)] font-extrabold lowercase tracking-normal text-[#BFDBFE]">
                  points
                </span>
              </div>

              {inspectedRevealed && (
                <button
                  type="button"
                  onClick={() => setInspectedSeatIndex(sm.mySeatIndex)}
                  className="relative z-10 font-mono text-xs text-amber-300 hover:text-amber-200 underline underline-offset-2 cursor-pointer"
                >
                  Back to My XI
                </button>
              )}
            </div>

            {/* B. AUCTION OBJECTIVES (Blue Header + Required Bars + Bonus Footer) */}
            <div className="min-w-0 rounded-xl border border-[#2563EB]/40 bg-[#071948] overflow-hidden flex flex-col">
              <div className="sb-auction-panel-hdr shrink-0 bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] px-[clamp(7px,calc(0.7*var(--vw)),10px)] py-[clamp(3px,calc(0.45*var(--vh)),6px)] flex items-center justify-between gap-1">
                <span className="sb-auction-panel-hdr-title font-display text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-extrabold tracking-wider uppercase text-white truncate">
                  OBJECTIVES
                </span>
                <span className="sb-auction-panel-hdr-meta font-mono text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-extrabold text-[#FEF08A] tabular-nums shrink-0">
                  {`${panelScore.objectiveEval.objectives.filter((o) => o.passed).length}/${panelScore.objectiveEval.objectives.length || 1}`}
                </span>
              </div>

              <div className="px-[clamp(7px,calc(0.7*var(--vw)),10px)] py-[clamp(5px,calc(0.75*var(--vh)),9px)] space-y-[clamp(5px,calc(0.7*var(--vh)),8px)]">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1 text-[clamp(12px,calc(1.02*var(--vw)),17px)] leading-tight">
                    <span className="font-semibold text-white truncate">
                      Teammates
                    </span>
                    <span
                      className={`font-mono text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-extrabold shrink-0 tabular-nums ${
                        panelScore.metrics.specialTeammatesCount >=
                        TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle
                          ? 'text-[#FDE047]'
                          : 'text-[#93C5FD]'
                      }`}
                    >
                      {panelScore.metrics.specialTeammatesCount >=
                      TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle
                        ? 'DONE'
                        : `${panelScore.metrics.specialTeammatesCount}/${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}`}
                    </span>
                  </div>
                  <div className="h-[clamp(5px,calc(0.65*var(--vh)),7px)] rounded-full bg-[#020A22] border border-[#2563EB]/45 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        panelScore.metrics.specialTeammatesCount >=
                        TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle
                          ? 'bg-gradient-to-r from-amber-400 to-yellow-300'
                          : 'bg-gradient-to-r from-[#3B82F6] to-[#1D4ED8]'
                      }`}
                      style={{ width: `${teammatesProgressPct}%` }}
                    />
                  </div>
                </div>
                {panelScore.metrics.specialTeammatesCount < TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle && (
                  <p className="text-xs font-semibold leading-tight text-[#FDA4AF]">
                    Fewer than {TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle} costs {AUCTION_MISSING_TEAMMATES_PENALTY} points
                  </p>
                )}

              </div>
            </div>

            {/* C. HOT PLAYER (Crimson Header + Gold REVEALED Badge + Centered Card) */}
            <div className="min-w-0 min-h-0 h-full rounded-xl border border-[#2563EB]/40 bg-[#071948] overflow-hidden flex flex-col">
              <div className="sb-auction-panel-hdr shrink-0 bg-gradient-to-r from-[#C8102E] to-[#E11D38] px-[clamp(7px,calc(0.7*var(--vw)),10px)] py-[clamp(3px,calc(0.45*var(--vh)),6px)] flex items-center justify-between gap-1">
                <span className="sb-auction-panel-hdr-title font-display text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-extrabold uppercase tracking-wider text-white truncate">
                  HOT PLAYER
                </span>
              </div>

              <div className="flex-1 min-h-0 p-[clamp(4px,calc(0.6*var(--vh)),8px)] bg-[radial-gradient(circle_at_50%_50%,rgba(251,146,60,0.22)_0%,rgba(220,38,38,0.08)_50%,transparent_78%)] overflow-hidden">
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

            {/* D. HOT TEAMMATES (Blue Header + Checkmarked Rows + Helper Hint) */}
            <div className="min-w-0 min-h-0 h-full rounded-xl border border-[#2563EB]/40 bg-[#071948] overflow-hidden flex flex-col">
              <div className="sb-auction-panel-hdr shrink-0 bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] px-[clamp(7px,calc(0.7*var(--vw)),10px)] py-[clamp(3px,calc(0.45*var(--vh)),6px)] flex items-center justify-between gap-1">
                <span className="sb-auction-panel-hdr-title font-display text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-extrabold tracking-wider uppercase text-white truncate">
                  HOT TEAMMATES
                </span>
                <span
                  className={`sb-auction-panel-hdr-meta font-mono text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-extrabold tabular-nums shrink-0 ${
                    displayedScore.metrics.specialTeammatesCount >= 3
                      ? 'text-[#34D399]'
                      : 'text-[#FEF08A]'
                  }`}
                >
                  {displayedScore.metrics.specialTeammatesCount}/3
                </span>
              </div>

              <div className="flex-1 min-h-0 px-[clamp(7px,calc(0.65*var(--vw)),10px)] py-[clamp(4px,calc(0.5*var(--vh)),6px)] flex flex-col justify-between gap-1 overflow-hidden">
                {displayedHotTeammates.length > 0 ? (
                    <div className="sb-auction-thin-scroll flex-1 min-h-0 divide-y divide-white/10 overflow-y-auto pr-0.5">
                      {displayedHotTeammates.map(([key, card]) => (
                        <div
                          key={key}
                          className="flex items-center justify-between gap-1.5 py-[clamp(2.5px,calc(0.42*var(--vh)),5px)] text-[clamp(12px,calc(1.02*var(--vw)),17px)] leading-tight text-white"
                          title={card.name}
                        >
                          <span className="truncate font-semibold">{card.name}</span>
                          <Check className="w-[clamp(10px,calc(1.15*var(--vh)),12px)] h-[clamp(10px,calc(1.15*var(--vh)),12px)] text-[#60A5FA] shrink-0" />
                        </div>
                      ))}
                    </div>
                ) : (
                  <div className="flex-1 min-h-0 flex items-center justify-center text-center px-1">
                    <p className="text-[clamp(12px,calc(1.02*var(--vw)),17px)] text-[#9FB6E3] leading-snug">
                      Need 3 {getHotTeammateGroupLabel(sm.specialCard) || `Hot ${teamWord[0].toUpperCase()}${teamWord.slice(1)}`} teammates
                    </p>
                  </div>
                )}
              </div>
            </div>
          </aside>

          {/* ==============================================================
              CENTER COLUMN (57%): 78% PLAYING XI PITCH | 22% POWER CARDS (FLUSH)
              ============================================================== */}
          <section className="sb-auction-center">
            {/* A. PLAYING XI (78% of Center Column Height, Flush Above Power Cards) */}
            <div
              className={`sb-pitch-stage relative z-10 h-full min-h-0 min-w-0 flex flex-col rounded-t-xl rounded-b-none border-[1.5px] border-b-0 bg-[#03130C] shadow-[0_12px_36px_rgba(2,10,36,0.75)] overflow-hidden ${
                isWaitingForMySlot
                  ? 'border-amber-400 shadow-[0_0_28px_rgba(250,204,21,0.38)]'
                  : 'border-[#2563EB]/75'
              }`}
            >
              {/* Floodlit Night Stadium Pitch Artwork + Crisp Mowed Turf Stripes & Pitch Markings */}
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
                    className="w-full h-full object-cover object-[50%_72%] brightness-[1.06] contrast-[1.12] saturate-[1.24]"
                  />
                  <div
                    className="absolute inset-0 opacity-[0.16]"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, rgba(16,185,129,0.22) 0px, rgba(16,185,129,0.22) 64px, rgba(2,16,10,0.18) 64px, rgba(2,16,10,0.18) 128px)',
                    }}
                  />
                  <svg
                    viewBox="0 0 800 620"
                    preserveAspectRatio="none"
                    className="absolute inset-0 w-full h-full opacity-35"
                  >
                    <rect
                      x="18"
                      y="16"
                      width="764"
                      height="588"
                      fill="none"
                      stroke="#EAFBF1"
                      strokeWidth="2"
                    />
                    <line x1="18" y1="310" x2="782" y2="310" stroke="#EAFBF1" strokeWidth="1.8" />
                    <circle cx="400" cy="310" r="68" fill="none" stroke="#EAFBF1" strokeWidth="1.8" />
                    <circle cx="400" cy="310" r="3.5" fill="#EAFBF1" />
                    <rect x="235" y="16" width="330" height="92" fill="none" stroke="#EAFBF1" strokeWidth="1.6" />
                    <rect x="235" y="512" width="330" height="92" fill="none" stroke="#EAFBF1" strokeWidth="1.6" />
                  </svg>
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_72%_46%_at_50%_0%,rgba(254,240,138,0.16),transparent_64%),radial-gradient(ellipse_at_center,transparent_44%,rgba(2,10,12,0.46)_100%)]" />
                </div>
              )}

              {/* Tucked into the corner of the pitch markings */}
              <SquadTag league={sm.league} formationCode={displayedFormation.code} squad={displayedSlots} />

              {/* Floating Top-Right Pill (Only When Inspecting Rival XI or Out-of-Pos Warning) */}
              {(inspectedRevealed || outOfPosCount > 0) && (
                <div
                  className="absolute top-2 right-2 z-20 flex items-center gap-1.5"
                >
                  {inspectedRevealed && (
                    <span className="rounded-full bg-[#071A4A]/92 border border-[#3B82F6]/80 px-2.5 py-0.5 shadow-md font-display text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-extrabold tracking-wide uppercase text-sky-100">
                      {inspectedSeatInfo?.displayName ?? 'Opponent'}&apos;s XI
                    </span>
                  )}
                  {outOfPosCount > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600/95 border border-rose-300/60 text-white font-mono text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-bold shadow-md">
                      <AlertTriangle className="w-3 h-3" />
                      <span>{outOfPosCount} OUT OF POS</span>
                    </span>
                  )}
                </div>
              )}

              {/* Dynamic Formation-Aware 11-Card Grid With Staggered Midfield Lines */}
              <div
                ref={pitchStageRef}
                className="relative z-10 flex-1 min-h-0 w-full overflow-hidden"
              >
                <FormationRows
                  rows={displayedVisualRows}
                  cardWidth={pitchCardMetrics.cardWidth}
                  cardHeight={pitchCardMetrics.cardHeight}
                  colGap={pitchCardMetrics.colGap}
                  revealing={squadRevealing}
                  onLineReveal={() => playCardPlace(settings.soundEnabled)}
                  renderSlot={({ pos }, idx) => {
                    const slotKey = `${pos}-${idx}`;
                    const card = displayedSlots[slotKey] ?? null;
                    const isEligibleSwapSlot =
                      isWaitingForMySlot &&
                      activeLot !== null &&
                      activeLot.player.position === pos &&
                      fitsOverseasLimit(Object.values(sm.myPitchSlots), card, activeLot.player);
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
                          className={`relative aspect-[5/7] rounded-xl border border-dashed flex items-center justify-center font-mono text-xs font-bold ${
                            isEligibleSwapSlot
                              ? 'border-amber-300 bg-amber-400/20 text-amber-200 cursor-pointer animate-pulse'
                              : 'border-[#3B82F6]/50 bg-[#041236]/80 text-sky-200'
                          }`}
                        >
                          {positionLabel(pos)}
                          {isEligibleSwapSlot && isHoveredSwap && swapPreview && (
                            <span className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-slate-950/95 border border-amber-300 text-amber-200 font-mono text-xs font-black whitespace-nowrap">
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
                        data-slot={slotKey}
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
                          isTeammate={isHotTm}
                          disableInspect={isEligibleSwapSlot}
                        />
                        {isEligibleSwapSlot && (
                          <div
                            className={`pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-40 px-2 py-0.5 rounded-full font-mono text-xs font-black uppercase tracking-wider shadow whitespace-nowrap border ${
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
                              : 'SWAP'}
                          </div>
                        )}
                        {isOutOfPos && !isEligibleSwapSlot && (
                          <div className="pointer-events-none absolute -bottom-1.5 left-1/2 -translate-x-1/2 z-30 px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono text-xs font-black uppercase tracking-wider shadow whitespace-nowrap">
                            OUT OF POS
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
              </div>
            </div>

            {/* B. POWER CARDS (22% of Center Column Height, Flush Against Squad, Full-Width Clean Tray — Figma Artboard 1) */}
            <div className="h-full min-h-0 min-w-0 rounded-b-xl rounded-t-none border-[1.5px] border-t border-[#2563EB]/75 border-t-[#2563EB]/45 bg-gradient-to-r from-[#071844] via-[#092058] to-[#071844] shadow-[0_8px_24px_rgba(2,10,36,0.65)] px-[clamp(6px,calc(0.7*var(--vw)),12px)] py-[clamp(4px,calc(0.5*var(--vh)),7px)] flex items-center overflow-hidden">
              <div className="sb-auction-power-scroll flex-1 min-w-0 h-full min-h-0">
                <div className="sb-auction-power-row flex flex-nowrap items-center">
                  {modeDef.allowedPowerCards.map((pid) => {
                    const ev = panelScore.powerEvals[pid];
                    const def = POWER_CARD_BY_ID[pid];
                    const isTradeCard = def.category === 'TRADE';
                    const isBonusCard = def.category === 'BONUS';
                    // Cricket's bonus cards open too, to show what they need
                    const isTapCard = isTradeCard || cricket;
                    const rawStatus = ev?.status ?? 'UNAVAILABLE';
                    const effectiveStatus = isBonusCard
                      ? rawStatus
                      : inspectingOther
                      ? rawStatus === 'SELECTING'
                        ? 'READY'
                        : rawStatus
                      : !cricket && !canUsePowerCards && (rawStatus === 'READY' || rawStatus === 'SELECTING')
                      ? 'RESTRICTED'
                      : rawStatus;
                    const isBonusActive = isBonusCard && effectiveStatus === 'ACTIVE';
                    const isActiveHighlight =
                      isBonusActive || effectiveStatus === 'READY' || effectiveStatus === 'SELECTING';
                    const effectiveTooltip = isBonusCard
                      ? isBonusActive
                        ? `${def.title} ACTIVE (+${ev?.effectiveBonusPoints ?? def.baseBonusPoints} PTS auto-applied · ${ev?.progressText ?? def.activationCondition})`
                        : `${def.title}: ${ev?.progressText ?? def.activationCondition} — activates automatically when met (+${def.baseBonusPoints} PTS)`
                      : inspectingOther
                      ? `${inspectedSeatInfo?.displayName ?? 'Opponent'} · ${ev?.progressText ?? def.activationCondition}`
                      : !canUsePowerCards
                      ? 'Trade Power Cards can only be used on your turn when choosing a player to bid.'
                      : legendsFinished && isTradeCard
                      ? `All ${restrictLegendsToLeague ? sm.league : 'Match'} Legend cards for exchange are finished!`
                      : ev?.disabledReason;

                    return (
                      <div
                        key={pid}
                        onMouseEnter={isTradeCard ? prefetchSpecPowerActivationModal : undefined}
                        onFocusCapture={isTradeCard ? prefetchSpecPowerActivationModal : undefined}
                        data-power={pid}
                        className={`sb-auction-power-slot rounded-[13px] transition-all duration-200 ${
                          isBonusActive
                            ? 'ring-2 ring-[#FEF08A] shadow-[0_0_22px_rgba(253,224,71,0.75)]'
                            : isActiveHighlight
                            ? 'ring-2 ring-[#FDE047] shadow-[0_0_16px_rgba(253,224,71,0.5)]'
                            : ''
                        } ${
                          isTapCard && !inspectingOther && canUsePowerCards
                            ? 'hover:scale-[1.04] hover:z-20'
                            : isBonusActive
                            ? ''
                            : 'opacity-85'
                        }`}
                      >
                        <SpecPowerTradingCard
                          powerId={pid}
                          runtimeStatus={effectiveStatus}
                          chip={getPowerCardChip(ev, canUsePowerCards && !inspectingOther)}
                          progressText={ev?.progressText}
                          tooltip={effectiveTooltip}
                          backgroundImage={AUCTION_POWER_CARD_ART[pid]}
                          matchPlayerAspect
                          onClick={
                            isTapCard
                              ? () => {
                                  if (inspectingOther) return;
                                  if (isTradeCard && legendsFinished) {
                                    const scopeLabel = restrictLegendsToLeague ? sm.league : 'Match';
                                    setLegendsFinishedNotice(
                                      `All ${scopeLabel} Legend cards for exchange are finished! No eligible Legends remain in the trade pool.`
                                    );
                                  }
                                  if (cricket && effectiveStatus !== 'READY') {
                                    setSelectingPowerId(pid);
                                    return;
                                  }
                                  if (!canUsePowerCards) {
                                    setTurnPowerToast(
                                      'Power Cards can only be used on your turn when choosing a player to bid.'
                                    );
                                    return;
                                  }
                                  setSelectingPowerId(pid);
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

          {/* RIGHT COLUMN (27%): TRANSFER ROULETTE | PLAYER'S DECK | LIVE BIDDING | LOCK MY SQUAD */}
          <aside
            className={`sb-auction-right sb-dock-stage ${
              isBiddingArena
                ? transferRoulette?.activeSession
                  ? 'sb-auction-right--signing'
                  : ''
                : transferRoulette && !isEnded
                ? 'sb-auction-right--roulette'
                : ''
            }`}
          >
            {transferRoulette && !isEnded && (!isBiddingArena || transferRoulette.activeSession) && (
              <TransferRouletteButton
                transferRoulette={{ ...transferRoulette, hasActiveSession: Boolean(transferRoulette.activeSession) }}
                activating={rouletteActivating}
                onActivate={handleActivateTransferRoulette}
                onResumeActive={() => setRouletteMinimized(false)}
              />
            )}

            {/* A. PLAYER'S DECK (lit on your pick turn) */}
            {!isBiddingArena && (
            <div className="sb-auction-deck-panel h-full min-h-0 min-w-0 rounded-xl border border-[#2563EB]/40 bg-[#071948] overflow-hidden flex flex-col">
              <div className="sb-auction-panel-hdr shrink-0 bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] px-[clamp(7px,calc(0.7*var(--vw)),12px)] py-[clamp(3px,calc(0.42*var(--vh)),6px)] flex items-center justify-between gap-1.5">
                <span className="sb-auction-panel-hdr-title font-display text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-extrabold uppercase tracking-wider text-white truncate">
                  PLAYER&apos;S DECK
                </span>
                {!isEnded && !amLocked && canUsePositionDecks ? (
                  <button
                    type="button"
                    disabled={!isPickAllowed}
                    onClick={handleOpenAuctionPickDeck}
                    title={`${nominationsRemaining} of ${nominationsLimit} nominations left`}
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg border border-white/25 bg-[#071948]/85 text-white font-display text-[clamp(10px,calc(0.82*var(--vw)),13px)] font-extrabold tracking-wide whitespace-nowrap shrink-0 transition-colors ${
                      isPickAllowed ? 'hover:bg-[#0D2C7A] cursor-pointer' : 'opacity-80 cursor-default'
                    }`}
                  >
                    <span>Nomination Left</span>
                    <span
                      className={`inline-flex items-center justify-center min-w-[20px] h-[18px] px-1 rounded font-mono text-[11px] font-black tabular-nums ${
                        nominationsRemaining <= 0
                          ? 'bg-emerald-700/80 text-white'
                          : 'bg-emerald-500 text-slate-950 shadow-[0_0_6px_rgba(16,185,129,0.5)]'
                      }`}
                    >
                      {nominationsRemaining}
                    </span>
                  </button>
                ) : (
                  <span className="sb-auction-panel-hdr-meta font-mono text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-extrabold uppercase truncate text-[#FEF08A]">
                    {isEnded
                      ? 'ENDED'
                      : amLocked
                      ? 'LOCKED'
                      : `WAIT · ${regularTurnManagerName}`}
                  </span>
                )}
              </div>

              <div className="flex-1 min-h-0 px-[clamp(6px,calc(0.65*var(--vw)),10px)] pt-[clamp(4px,calc(0.55*var(--vh)),8px)] pb-[clamp(4px,calc(0.45*var(--vh)),6px)] bg-[radial-gradient(circle_at_50%_46%,rgba(56,189,248,0.24)_0%,rgba(37,99,235,0.08)_50%,transparent_76%)] flex flex-col gap-1 overflow-hidden">
                <div className="sb-auction-card-stage flex-1 min-h-0">
                  <div className="sb-auction-card-fit-pick">{pickDeck}</div>
                </div>
                {canUsePositionDecks && nominationsRemaining <= 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      playCardDiscard(settings.soundEnabled);
                      sendWs({ type: 'AUCTION_PASS_TURN' });
                    }}
                    className="shrink-0 w-full rounded-lg border border-amber-400/60 bg-amber-500/20 px-2 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-amber-200 hover:bg-amber-500/30 cursor-pointer"
                  >
                    Pass Turn (0 Noms Left)
                  </button>
                )}
              </div>
            </div>
            )}

            {/* B. OPEN DISCARD (opens at its minimum; raising happens in the bidding arena) */}
            {!isBiddingArena && (
              <div className="sb-auction-discard-panel h-full min-h-0 min-w-0 rounded-xl border border-[#2563EB]/40 bg-[#071948] flex flex-col overflow-hidden">
                <div className="sb-auction-panel-hdr shrink-0 px-[clamp(7px,calc(0.7*var(--vw)),12px)] py-[clamp(3px,calc(0.42*var(--vh)),6px)] flex items-center bg-gradient-to-r from-[#C8102E] to-[#E11D38]">
                  <span className="sb-auction-panel-hdr-title font-display text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-extrabold uppercase tracking-wider text-white truncate">
                    OPEN DISCARD
                  </span>
                </div>
                <div className="sb-auction-discard-body">
                  <div className="sb-auction-lot">
                    <div className="sb-auction-lot-card">
                      {idleDiscard ? (
                        <PlayerTradingCard
                          card={idleDiscard.player}
                          isTeammate={isSpecialPlayerTeammate(idleDiscard.player, sm.specialCard)}
                          disableInspect
                        />
                      ) : (
                        <div className="sb-auction-lot-empty">No player yet</div>
                      )}
                    </div>
                    <div className="sb-auction-discard-controls">
                      <BidMinimum amount={idleDiscard ? idleDiscardMinPrice : null} />
                      <button
                        type="button"
                        disabled={
                          !idleDiscard ||
                          isEnded ||
                          amLocked ||
                          (canUsePositionDecks &&
                            (!canNominateAny || auctionState.myCoins < idleDiscardMinPrice))
                        }
                        onMouseEnter={prefetchAuctionMarketModal}
                        onFocus={prefetchAuctionMarketModal}
                        onClick={() => {
                          if (!idleDiscard) return;
                          if (canUsePositionDecks) {
                            handleNominatePlayer('DISCARD', idleDiscard.player.athleteId, idleDiscardMinPrice);
                          } else {
                            handleOpenSharedDiscard(idleDiscard.player.athleteId);
                          }
                        }}
                        className="sb-auction-bid-btn sb-auction-bid-go sb-auction-bid-off"
                      >
                        {idleDiscard && !canUsePositionDecks ? (
                          'VIEW ALL'
                        ) : (
                          <>
                            <Gavel aria-hidden="true" />
                            {idleDiscard
                              ? canUsePositionDecks && !canNominateAny
                                ? '0 NOMS LEFT'
                                : `BID ${idleDiscardMinPrice}C`
                              : 'BID'}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* LIVE BIDDING: the lot, the bid controls and every manager's status */}
            {isBiddingArena && (() => {
              const bidStep = activeLot?.minIncrement ?? AUCTION_BID_INCREMENT;
              const bidAmount = Math.max(minRequiredBid, customBidAmount);
              const canStepDown = canPlaceBidNow && bidAmount - bidStep >= minRequiredBid;
              const canStepUp = canPlaceBidNow && bidAmount + bidStep <= auctionState.myCoins;
              const canSubmitBid = canPlaceBidNow && bidAmount <= auctionState.myCoins;
              const note = amLocked
                ? { tone: '', text: 'SQUAD LOCKED', hint: 'Rivals are still bidding' }
                : !activeLot
                ? { tone: '', text: 'NEXT PLAYER', hint: `${regularTurnManagerName} is picking` }
                : isWaitingForMySlot
                ? {
                    tone: 'is-won',
                    text: 'YOU WON!',
                    hint: `Tap a glowing ${positionLabel(activeLot.player.position)}`,
                  }
                : isWaitingForOtherSlot
                ? { tone: '', text: `SOLD ${activeLot.currentBid}C`, hint: `to ${lotWinnerName}` }
                : activeLot.phase === 'HIJACK_ANNOUNCE'
                ? {
                    tone: '',
                    text:
                      activeLot.hijackReveal?.originalWinnerSeat !== null
                        ? `SOLD ${activeLot.hijackReveal?.originalBid ?? activeLot.currentBid}C`
                        : 'AUCTION CLOSED',
                    hint: 'Confirming transfer...',
                  }
                : activeLot.phase === 'HIJACK_REVEAL'
                ? {
                    tone: 'is-won',
                    text: 'HIJACKED!',
                    hint: `${activeLot.hijackReveal?.hijackerName ?? 'Manager'} took it`,
                  }
                : isExcludedThrower
                ? { tone: '', text: 'RIVALS BIDDING' }
                : hijackPendingForMe
                ? {
                    tone: '',
                    text: 'HIJACK ARMED',
                    hint: `Shown as Passed · ${hijackState?.myPendingPrice ?? ''}C reserved`,
                  }
                : hasPassedLot && !hasPlaceForPlayer(sm.myPitchSlots, activeLot.player)
                ? { tone: '', text: 'NO PLACE', hint: 'You have 4 overseas players' }
                : hasPassedLot
                ? { tone: '', text: 'YOU PASSED' }
                : null;

              return (
                <div className="sb-auction-bidding-panel">
                  <div className="sb-auction-bidding-hdr">
                    <Gavel aria-hidden="true" />
                    <span>LIVE BIDDING</span>
                    {isLiveBidding && (
                      <span className="sb-auction-bidding-clock">
                        <Clock aria-hidden="true" />
                        <AuctionCountdownText
                          expiresAt={activeLot?.bidTurnExpiresAt}
                          active={isLiveBidding}
                          paused={Boolean(timerPaused)}
                          format="clock"
                          fallback="00:10"
                          urgentClassName="text-rose-200 animate-pulse font-black"
                        />
                      </span>
                    )}
                  </div>
                  <div className="sb-auction-bid-timer">
                    <AuctionTimerBar
                      expiresAt={activeLot?.bidTurnExpiresAt}
                      durationSec={bidDurationSec}
                      active={isLiveBidding}
                      paused={Boolean(timerPaused)}
                    />
                  </div>

                  <div className="sb-auction-bidding-body">
                    <div className="sb-auction-lot">
                      <div className="sb-auction-lot-card">
                        {activeLot ? (
                          <PlayerTradingCard
                            card={activeLot.player}
                            isTeammate={isSpecialPlayerTeammate(activeLot.player, sm.specialCard)}
                            disableInspect
                          />
                        ) : (
                          <DeckCardBack
                            variant="HIDDEN"
                            subtitle="NEXT PLAYER"
                            footerText="WAIT"
                            stackDepth={false}
                            disabled
                          />
                        )}
                      </div>

                      <div className="sb-auction-bid-controls">
                        {activeLot?.phase === 'ASSIGN_SLOT' ? (
                          <BidMinimum label="PAID" amount={activeLot.currentBid} />
                        ) : (
                          <BidMinimum amount={activeLot ? minRequiredBid : null} />
                        )}

                        <div className="sb-auction-bid-stepper">
                          <button
                            type="button"
                            aria-label="Decrease bid"
                            disabled={!canStepDown}
                            onClick={() => setCustomBidAmount(Math.max(minRequiredBid, bidAmount - bidStep))}
                            className="sb-auction-bid-step sb-auction-bid-off"
                          >
                            <Minus aria-hidden="true" />
                          </button>
                          <input
                            type={activeLot ? 'number' : 'text'}
                            inputMode="numeric"
                            aria-label="Bid amount in coins"
                            disabled={!canPlaceBidNow}
                            min={minRequiredBid}
                            max={Math.max(minRequiredBid, auctionState.myCoins)}
                            step={bidStep}
                            value={activeLot ? bidDraft ?? (isLiveBidding ? bidAmount : activeLot.currentBid) : '-'}
                            onChange={(e) => {
                              setBidDraft(e.target.value);
                              const parsed = Number.parseInt(e.target.value, 10);
                              setCustomBidAmount(
                                Number.isNaN(parsed)
                                  ? minRequiredBid
                                  : Math.min(Math.max(minRequiredBid, auctionState.myCoins), parsed)
                              );
                            }}
                            onBlur={() => setBidDraft(null)}
                            className="sb-auction-bid-input"
                          />
                          <button
                            type="button"
                            aria-label="Increase bid"
                            disabled={!canStepUp}
                            onClick={() => setCustomBidAmount(Math.min(auctionState.myCoins, bidAmount + bidStep))}
                            className="sb-auction-bid-step sb-auction-bid-off"
                          >
                            <Plus aria-hidden="true" />
                          </button>
                        </div>

                        <div className="sb-auction-bid-chips">
                          {[50, 100, 250, 500].map((inc) => (
                            <button
                              key={inc}
                              type="button"
                              disabled={!canPlaceBidNow || bidAmount + inc > auctionState.myCoins}
                              onClick={() => setCustomBidAmount(bidAmount + inc)}
                              className="sb-auction-bid-chip sb-auction-bid-off"
                            >
                              +{inc}
                            </button>
                          ))}
                        </div>

                        {note ? (
                          <div role="status" className={`sb-auction-bid-note ${note.tone}`}>
                            <strong>{note.text}</strong>
                            {note.hint && <span>{note.hint}</span>}
                          </div>
                        ) : (
                          <div
                            className={`sb-auction-bid-actions${
                              hijackState ? ' sb-auction-bid-actions--with-hijack' : ''
                            }`}
                          >
                            <button
                              type="button"
                              disabled={!canSubmitBid}
                              onClick={() => handlePlaceBid(bidAmount)}
                              className="sb-auction-bid-btn sb-auction-bid-go sb-auction-bid-off"
                            >
                              {!isMyBidTurn
                                ? isHighestBidder
                                  ? 'YOU LEAD'
                                  : 'PLACE BID'
                                : auctionState.myCoins < minRequiredBid
                                ? `NEED ${minRequiredBid}C`
                                : `BID ${bidAmount}C`}
                            </button>
                            <button
                              type="button"
                              disabled={!canPassBidNow}
                              onClick={handlePassBid}
                              className="sb-auction-bid-btn sb-auction-bid-pass sb-auction-bid-off"
                            >
                              PASS
                            </button>
                            {hijackState && (
                              <button
                                type="button"
                                disabled={!canHijackNow}
                                onClick={handleHijack}
                                title={
                                  hijackState.disabledReason ??
                                  `Secretly Hijack for ${hijackPriceLabel ?? ''}C (shown as Passed to opponents)`
                                }
                                className="sb-auction-bid-btn sb-auction-bid-hijack sb-auction-bid-off"
                              >
                                <Zap aria-hidden="true" />
                                {hijackState.myUsed
                                  ? 'USED'
                                  : hijackPriceLabel !== null
                                  ? `HIJACK ${hijackPriceLabel}C`
                                  : 'HIJACK'}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="sb-auction-bidder-grid" data-seats={room.seats.length}>
                      {room.seats.slice(0, 5).map((seat) => {
                      const isMeSeat = seat.seatIndex === sm.mySeatIndex;
                      const isSeatLocked = lockedSeats.includes(seat.seatIndex);
                      const isThrower = activeLot?.excludedSeatIndex === seat.seatIndex;
                      const hasPassed = Boolean(activeLot?.passedSeatIndices.includes(seat.seatIndex));
                      const isCurrentTurn =
                        activeLot?.phase === 'BIDDING' &&
                        activeLot.activeBidderSeatIndex === seat.seatIndex;
                      const isLeader =
                        activeLot?.highestBidderSeat === seat.seatIndex;
                      const isWinnerSlotting =
                        activeLot?.phase === 'ASSIGN_SLOT' &&
                        activeLot.winnerSeatIndex === seat.seatIndex;

                      const isPicking = !activeLot && auctionState.nominatorSeatIndex === seat.seatIndex;

                      let statusText = 'WAITING';
                      let pillClass =
                        'border-[#2563EB]/40 bg-[#020B26]/85 text-[#E0F2FE]';
                      let statusTextClass = 'text-[#93C5FD]';

                      if (isSeatLocked) {
                        statusText = 'LOCKED';
                        pillClass = 'border-[#34D399]/50 bg-[#06301F]/60 text-[#A7F3D0]';
                        statusTextClass = 'text-[#6EE7B7]';
                      } else if (isWinnerSlotting) {
                        statusText = `WON ${activeLot?.currentBid}C`;
                        pillClass = 'border-[#F59E0B]/80 bg-[#3A2A06]/70 text-[#FEF3C7]';
                        statusTextClass = 'text-[#FDE047]';
                      } else if (isThrower) {
                        statusText = 'DISCARD';
                        pillClass = 'border-slate-500/40 bg-slate-900/75 text-slate-300';
                        statusTextClass = 'text-slate-300';
                      } else if (hasPassed) {
                        statusText = 'PASSED';
                        pillClass = 'border-[#FB7185]/35 bg-[#020B26]/70 text-[#FDA4AF]/90';
                        statusTextClass = 'text-[#FDA4AF]';
                      } else if (isLeader) {
                        statusText = `LEADS ${activeLot?.currentBid}C`;
                        pillClass = 'border-[#34D399]/65 bg-[#06301F]/75 text-[#A7F3D0]';
                        statusTextClass = 'text-[#6EE7B7]';
                      } else if (isCurrentTurn || isPicking) {
                        statusText = isPicking ? 'PICKING' : isMeSeat ? 'YOUR TURN' : 'BIDDING';
                        pillClass = 'border-[#F59E0B]/75 bg-[#3A2A06]/65 text-[#FEF3C7]';
                        statusTextClass = 'text-[#FDE047]';
                      }
                        return (
                          <div key={seat.seatIndex} className={`sb-auction-bidder ${pillClass}`}>
                            <span>{isMeSeat ? 'You' : seat.displayName.split(' ')[0]}</span>
                            <span className={statusTextClass}>{statusText}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* C. LOCK MY SQUAD (same spot in both arenas) */}
            <div className="sb-auction-whistle h-full min-h-0 min-w-0">
              {isEnded ? (
                <div className="h-full grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => sendWs({ type: 'REMATCH' })}
                    className={`inline-flex items-center justify-center gap-1.5 h-full px-3 text-[clamp(12px,calc(1*var(--vw)),17px)] font-display font-extrabold rounded-xl cursor-pointer whitespace-nowrap shadow-md ${
                      room.isHost || myRematchVoted
                        ? 'bg-gradient-to-b from-[#E11D38] to-[#B91C1C] text-white hover:brightness-110'
                        : 'border border-[#3B82F6]/70 bg-[#0A225A]/90 text-white hover:bg-[#12337E]'
                    }`}
                  >
                    <RotateCcw className="w-[clamp(12px,calc(1.4*var(--vh)),16px)] h-[clamp(12px,calc(1.4*var(--vh)),16px)] shrink-0" />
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
                    className="inline-flex items-center justify-center gap-1.5 h-full px-3 text-[clamp(12px,calc(1*var(--vw)),17px)] font-display font-extrabold rounded-xl bg-[#ECC953] text-slate-950 hover:bg-amber-300 cursor-pointer whitespace-nowrap shadow-md"
                  >
                    <Trophy className="w-[clamp(12px,calc(1.4*var(--vh)),16px)] h-[clamp(12px,calc(1.4*var(--vh)),16px)] shrink-0" />
                    <span>Results</span>
                  </button>
                </div>
              ) : (
                <LockSquadButton
                  isLocked={amLocked}
                  blockedBy={
                    isWaitingForMySlot ? 'Place your player first' : isHighestBidder ? 'You lead the bidding' : null
                  }
                  hotTeammates={myLiveScore.metrics.specialTeammatesCount}
                  teammatesNeeded={TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}
                  missingPenalty={AUCTION_MISSING_TEAMMATES_PENALTY}
                  onLock={() => {
                    playCardPlace(settings.soundEnabled);
                    sendWs({ type: 'AUCTION_LOCK_SQUAD' });
                  }}
                />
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
              myDirectPurchaseUsed={Boolean(auctionState.myDirectPurchaseUsed)}
              myNominationsRemaining={nominationsRemaining}
              nominationsLimit={nominationsLimit}
              myPitchSlots={sm.myPitchSlots}
              specialCard={sm.specialCard}
              isMyTurn={canUsePositionDecks}
              unavailableAthleteIds={sm.unavailableAthleteIds ?? []}
              unavailableNames={sm.unavailableNames ?? []}
              onNominatePlayer={handleNominatePlayer}
              onDirectPurchase={handleDirectPurchase}
              onClose={() => setMarketModalOpen(false)}
            />
          </Suspense>
        )}

        {/* TRANSFER ROULETTE OVERLAY (Multiplayer Auction Mode only) */}
        {activeRouletteSession && !rouletteMinimized && (
          <TransferRouletteOverlay
            key={activeRouletteSession.sessionId}
            session={activeRouletteSession}
            myCoins={auctionState.myCoins}
            myPitchSlots={sm.myPitchSlots}
            specialCard={sm.specialCard}
            hasLiveAuction={Boolean(activeLot)}
            submitting={rouletteSubmitting}
            onConfirmSigning={handleConfirmTransferRoulette}
            onSkip={handleSkipTransferRoulette}
            onMinimize={() => setRouletteMinimized(true)}
          />
        )}

        {/* SECRET HIJACK ANNOUNCEMENT & REVEAL OVERLAY */}
        {!isEnded && activeLot?.hijackReveal && (
          <HijackRevealOverlay
            key={`${activeLot.lotId}-${activeLot.hijackReveal.stage}`}
            reveal={activeLot.hijackReveal}
            player={activeLot.player}
            specialCard={sm.specialCard}
            mySeatIndex={sm.mySeatIndex}
            soundEnabled={settings.soundEnabled}
          />
        )}

        {/* POWER CARD ACTIVATION MODAL (Trade Power Cards only) */}
        {selectingPowerId &&
          (cricket || POWER_CARD_BY_ID[selectingPowerId].category === 'TRADE') &&
          myLiveScore.powerEvals[selectingPowerId] && (() => {
          const rawEval = myLiveScore.powerEvals[selectingPowerId];
          const effectiveEval: PowerCardEvaluation =
            !canUsePowerCards && (rawEval.status === 'READY' || rawEval.status === 'SELECTING')
              ? {
                  ...rawEval,
                  status: 'RESTRICTED',
                  disabledReason: amLocked
                    ? 'Your squad is locked'
                    : isEnded
                    ? 'Match Ended'
                    : 'Power Cards can only be used on your turn when choosing a player to bid.',
                  progressText: amLocked
                    ? 'Squad locked'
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
              mode={modeDef}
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

        {/* STAGE 1: DRAW YOUR FORMATION */}
        {preMatchStage === 'FORMATION' && (
          <FormationRevealStage
            asOverlay
            league={sm.league}
            modeLabel="Auction Mode"
            formation={myFormationSpec}
            revealed={formationRevealed}
            isDrawing={isDrawingFormation}
            ctaLabel="START"
            onDraw={handleDrawAuctionFormation}
            onKickoff={() => {
              playCardPlace(settings.soundEnabled);
              setPreMatchStage('RULES');
            }}
          />
        )}

        {/* STAGE 2: SQUAD RULES, THEN THE MATCH */}
        {preMatchStage === 'RULES' && (
          <SquadRulesPage
            mode="auction"
            league={sm.league}
            onKickoff={() => {
              playCardPlace(settings.soundEnabled);
              setPreMatchStage('NONE');
            }}
          />
        )}

        {showRulesModal && sm.specialCard && (
          <HotPlayerModal
            card={sm.specialCard}
            teammates={panelScore.metrics.specialTeammatesCount}
            onOpenRulebook={() => {
              setShowRulesModal(false);
              setShowRulebook(true);
            }}
            onClose={() => setShowRulesModal(false)}
          />
        )}

        {/* VICTORY RESULTS OVERLAY */}
        {isEnded && showResultsModal && (
          <VictoryResultsOverlay
            endedByGameUp={false}
            finishLabel={sm.finishReason ?? 'Match complete'}
            victoryType={resolvedFinishType}
            modeId={modeDef.id}
            rankingsTable={auctionRankingsTable}
            mySeatIndex={sm.mySeatIndex}
            winnerSeatIndex={sm.winnerSeat}
            primaryActionLabel={getSeriesRematchLabel(room)}
            secondaryActionLabel={room.isHost ? 'Back to Lobby' : 'Leave Room'}
            series={room.series}
            seriesSeats={room.seats}
            onRegame={() => sendWs({ type: 'REMATCH' })}
            onNextMatch={() =>
              room.isHost ? sendWs({ type: 'RETURN_TO_LOBBY' }) : onLeaveRoom()
            }
          />
        )}

        <RoomMenuModal
          open={showMenuModal}
          onClose={() => setShowMenuModal(false)}
          roomName={room.roomName}
          roomCode={isLocalSolo ? undefined : room.code}
          subtitle={`Auction Mode, ${sm.league}`}
          copied={copiedLink}
          soundEnabled={settings.soundEnabled}
          fullscreen={isFsActive}
          onHotPlayer={sm.specialCard ? () => setShowRulesModal(true) : undefined}
          onRulebook={() => setShowRulebook(true)}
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

        {showRulebook && <RulebookPage onClose={() => setShowRulebook(false)} />}
      </div>
    </GameViewport>
  );
};
