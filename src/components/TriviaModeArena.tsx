import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Bot,
  Brain,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  Flame,
  Lightbulb,
  Lock,
  Maximize2,
  Menu,
  Minimize2,
  RotateCcw,
  Send,
  Shield,
  SkipForward,
  Sparkles,
  Trophy,
  User,
  Wifi,
  WifiOff,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  type PlayerCard,
  resolveFormation,
} from '../data/gddData';
import {
  MYSTERY_POWER_CARDS,
  TRIVIA_MODE_DEF,
} from '../data/gameModesRegistry';
import { POWER_CARD_BY_ID, type PowerCardId } from '../data/powerCardsRegistry';
import {
  getCardRarityKey,
  isSpecialPlayerTeammate,
} from '../data/playerMetadata';
import {
  TRIVIA_DIFFICULTY_META,
  TRIVIA_RULES,
  type TriviaBotSkill,
  type TriviaDifficulty,
} from '../config/triviaConfig';
import { scoreSinglePlayerSquad } from '../engine/matchEngine';
import { extractSlotPositionFromKey } from '../engine/objectiveValidators';
import {
  createInitialMatchPowerState,
  type MatchUnavailablePool,
  type PowerCardEvaluation,
} from '../engine/powerCardEngine';
import type {
  ClientWsMessage,
  MultiplayerRoomSnapshot,
  SoccerMatchSnapshot,
} from '../types/multiplayer';
import {
  type GameSettings,
  isBrowserFullscreenActive,
  isBrowserFullscreenSupported,
  subscribeBrowserFullscreen,
  toggleBrowserFullscreen,
} from '../utils/gameSettings';
import { playCardDraw, playCardPlace } from '../utils/soundFx';
import { getFormationVisualRows, useFormationCardSize } from '../hooks/useAdaptiveArena';
import { GameViewport } from './GameViewport';
import { FormationRows } from './ArenaPanels';
import { PlayerTradingCard, SpecialHeroCard } from './PlayerTradingCard';
import { SpecPowerTradingCard } from './PowerTradingCard';
import {
  LazySpecPowerActivationModal,
  PickerModalFallback,
} from './lazyArenaModals';
import { HotPlayerModal } from './HotPlayerModal';
import { RoomMenuModal } from './RoomMenuModal';
import { RulebookPage } from './RulebookPage';

interface TriviaModeArenaProps {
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
}

const BOT_SKILL_SHORT: Record<TriviaBotSkill, string> = {
  BEGINNER: 'BEG',
  NORMAL: 'NRM',
  EXPERT: 'EXP',
};

const DIFFICULTY_ACCENT: Record<
  TriviaDifficulty,
  { border: string; bg: string; badge: string; text: string }
> = {
  EASY: {
    border: 'border-emerald-400/55 hover:border-emerald-300',
    bg: 'bg-emerald-950/55 hover:bg-emerald-900/60',
    badge: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50',
    text: 'text-emerald-300',
  },
  MEDIUM: {
    border: 'border-amber-400/55 hover:border-amber-300',
    bg: 'bg-amber-950/50 hover:bg-amber-900/55',
    badge: 'bg-amber-500/25 text-amber-200 border-amber-400/50',
    text: 'text-amber-300',
  },
  HARD: {
    border: 'border-rose-400/60 hover:border-rose-300',
    bg: 'bg-rose-950/55 hover:bg-rose-900/60',
    badge: 'bg-rose-500/25 text-rose-200 border-rose-400/50',
    text: 'text-rose-300',
  },
};

export const TriviaModeArena: React.FC<TriviaModeArenaProps> = ({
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
}) => {
  const trivia = sm.triviaState;
  const isEnded = room.status === 'ENDED';
  const isMyTurn = !isEnded && sm.activeSeatIndex === sm.mySeatIndex;
  const myRematchVoted = room.rematchVotes.includes(sm.mySeatIndex);

  const [answerDraft, setAnswerDraft] = useState('');
  const [selectedRewardId, setSelectedRewardId] = useState<string | null>(null);
  const [selectingPowerId, setSelectingPowerId] = useState<PowerCardId | null>(null);
  const [showHotModal, setShowHotModal] = useState(false);
  const [showMenuModal, setShowMenuModal] = useState(false);
  const [showRulebook, setShowRulebook] = useState(false);
  const [showVictoryModal, setShowVictoryModal] = useState(isEnded);
  const [inspectedSeatIndex, setInspectedSeatIndex] = useState<number>(sm.mySeatIndex);
  const [dismissedWrongTurn, setDismissedWrongTurn] = useState<number | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isFsActive, setIsFsActive] = useState<boolean>(() =>
    browserFs || isBrowserFullscreenActive()
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const clockOffsetRef = useRef<number>(0);

  useEffect(() => subscribeBrowserFullscreen(setIsFsActive), []);

  // Track server clock delta so the 30s countdown matches server-authoritative timing accurately
  useEffect(() => {
    if (sm.serverNow) {
      clockOffsetRef.current = sm.serverNow - Date.now();
    }
  }, [sm.serverNow]);

  useEffect(() => {
    if (isEnded) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [isEnded]);

  // Reset draft input & selected reward on question/turn transitions
  const activeQuestionId = trivia?.privateQuestion?.questionId ?? null;
  useEffect(() => {
    setAnswerDraft('');
  }, [activeQuestionId, sm.turnNumber]);

  useEffect(() => {
    if (trivia?.turnPhase !== 'REWARD_SELECTION') {
      setSelectedRewardId(null);
    } else if (trivia.privateRewardOptions && trivia.privateRewardOptions.length > 0) {
      // Do not auto-commit; keep null or preserve if still present
      setSelectedRewardId((prev) =>
        prev && trivia.privateRewardOptions?.some((c) => c.athleteId === prev) ? prev : null
      );
    }
  }, [trivia?.turnPhase, trivia?.privateRewardOptions]);

  useEffect(() => {
    if (isEnded) {
      setShowVictoryModal(true);
      setSelectingPowerId(null);
      setSelectedRewardId(null);
    } else {
      setShowVictoryModal(false);
      setInspectedSeatIndex(sm.mySeatIndex);
    }
  }, [isEnded, sm.mySeatIndex]);

  const turnDurationMs = (trivia?.turnDurationSec ?? TRIVIA_RULES.turnDurationSec) * 1000;
  const remainingMs = useMemo(() => {
    if (isEnded || !trivia) return 0;
    const estServerNow = nowMs + clockOffsetRef.current;
    return Math.max(0, trivia.turnExpiresAt - estServerNow);
  }, [isEnded, trivia, nowMs]);
  const remainingSec = Math.ceil(remainingMs / 1000);
  const timerRatio = Math.max(0, Math.min(1, remainingMs / Math.max(1, turnDurationMs)));
  const isTimerUrgent = !isEnded && remainingSec <= 5;

  const inspectedRevealed =
    isEnded && sm.revealedSquads ? sm.revealedSquads[inspectedSeatIndex] : null;
  const inspectedSeatInfo = room.seats.find((s) => s.seatIndex === inspectedSeatIndex);
  const inspectingOther = Boolean(inspectedRevealed && inspectedSeatIndex !== sm.mySeatIndex);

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
  const displayedSlots = inspectedRevealed ? inspectedRevealed.pitchSlots : sm.myPitchSlots;

  const displayedVisualRows = useMemo(
    () => getFormationVisualRows(displayedFormation),
    [displayedFormation]
  );
  const formationRowCounts = useMemo(
    () => displayedVisualRows.map((row) => row.indices.length),
    [displayedVisualRows]
  );

  const pitchContainerRef = useRef<HTMLDivElement | null>(null);
  const pitchCardSize = useFormationCardSize(pitchContainerRef, {
    rowCounts: formationRowCounts,
    interlock: true,
  });

  const myCards = useMemo(
    () => Object.values(sm.myPitchSlots).filter((c): c is PlayerCard => c !== null),
    [sm.myPitchSlots]
  );
  const myPowerState = sm.myPowerState ?? createInitialMatchPowerState();

  const matchUnavailablePool = useMemo<MatchUnavailablePool>(
    () => ({
      athleteIds: new Set(sm.unavailableAthleteIds ?? []),
      normalizedNames: new Set(sm.unavailableNames ?? []),
    }),
    [sm.unavailableAthleteIds, sm.unavailableNames]
  );

  const myLiveScore = useMemo(
    () =>
      scoreSinglePlayerSquad({
        pitchSlots: sm.myPitchSlots,
        formation: myFormationSpec,
        mode: TRIVIA_MODE_DEF,
        league: sm.league,
        specialCard: sm.specialCard,
        powerState: myPowerState,
        isCaller: false,
        unavailablePool: matchUnavailablePool,
        hotPlayerUnlocked: true,
      }),
    [sm.myPitchSlots, myFormationSpec, sm.league, sm.specialCard, myPowerState, matchUnavailablePool]
  );

  const mySquadPoints = myLiveScore.totalMatchPoints;
  const myHotTeammates = myLiveScore.metrics.specialTeammatesCount;

  const canUsePowerCards =
    !isEnded &&
    isMyTurn &&
    (trivia?.turnPhase === 'QUESTION_SELECTION' ||
      trivia?.turnPhase === 'DIFFICULTY_SELECTION' ||
      trivia?.turnPhase === 'POST_TRANSFER_ACTIONS');

  const selectedRewardCard = useMemo(() => {
    if (!selectedRewardId || !trivia?.privateRewardOptions) return null;
    return trivia.privateRewardOptions.find((c) => c.athleteId === selectedRewardId) ?? null;
  }, [selectedRewardId, trivia?.privateRewardOptions]);

  const sortedStandings = useMemo(() => {
    return [...sm.seatSummaries].sort((a, b) => {
      if (isEnded && sm.winnerSeat !== null) {
        if (a.seatIndex === sm.winnerSeat) return -1;
        if (b.seatIndex === sm.winnerSeat) return 1;
      }
      if (b.liveScore !== a.liveScore) return b.liveScore - a.liveScore;
      return (b.teammatesCount ?? 0) - (a.teammatesCount ?? 0);
    });
  }, [sm.seatSummaries, isEnded, sm.winnerSeat]);

  const activeSeatInfo = room.seats.find((s) => s.seatIndex === sm.activeSeatIndex);
  const activeSeatName = activeSeatInfo?.displayName ?? 'Manager';
  const activeBotSkill =
    activeSeatInfo?.isBot && trivia ? trivia.botSkillBySeat[activeSeatInfo.seatIndex] : null;

  const handleSubmitAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = answerDraft.trim();
    if (!cleaned || !isMyTurn || trivia?.turnPhase !== 'QUESTION_ACTIVE') return;
    playCardPlace(settings.soundEnabled);
    sendWs({ type: 'TRIVIA_SUBMIT_ANSWER', answer: cleaned });
  };

  const handlePitchSlotClick = (slotKey: string) => {
    if (isEnded || !isMyTurn || trivia?.turnPhase !== 'REWARD_SELECTION' || !selectedRewardCard) {
      return;
    }
    const slotPos = extractSlotPositionFromKey(slotKey);
    if (slotPos !== selectedRewardCard.position) return;
    playCardPlace(settings.soundEnabled);
    sendWs({
      type: 'TRIVIA_SELECT_REWARD_AND_REPLACE',
      athleteId: selectedRewardCard.athleteId,
      slotKey,
    });
    setSelectedRewardId(null);
  };

  const handlePowerCardClick = (powerId: PowerCardId) => {
    const ev = myLiveScore.powerEvals[powerId];
    if (!ev) return;
    const def = POWER_CARD_BY_ID[powerId];
    if (def.category === 'BONUS') {
      if (!canUsePowerCards || ev.status !== 'READY') return;
      playCardPlace(settings.soundEnabled);
      sendWs({ type: 'SOCCER_ACTIVATE_BONUS_POWER', powerId });
      return;
    }
    setSelectingPowerId(powerId);
  };

  const handleConfirmBonusPower = (powerId: PowerCardId) => {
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
    playCardPlace(settings.soundEnabled);
    sendWs({
      type: 'SOCCER_EXECUTE_TRADE_POWER',
      powerId,
      groupKey,
      slotKey,
      legendId: legend.variantId || legend.athleteId,
    });
    setSelectingPowerId(null);
  };

  const handleCopyInvite = async () => {
    try {
      const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(room.code)}`;
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  const handleToggleFullscreen = () => {
    toggleBrowserFullscreen();
  };

  const showWrongFeedback =
    !isEnded &&
    Boolean(trivia?.myLastWrongFeedback) &&
    trivia?.myLastWrongFeedback?.turnNumber !== dismissedWrongTurn &&
    trivia?.turnPhase !== 'REWARD_SELECTION';

  const winnerSummary =
    isEnded && sm.winnerSeat !== null
      ? sm.seatSummaries.find((s) => s.seatIndex === sm.winnerSeat) ?? sortedStandings[0]
      : sortedStandings[0];

  if (!trivia) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#020B24] text-slate-200">
        Loading Trivia Mode match…
      </div>
    );
  }

  return (
    <GameViewport>
      <div className="trv-arena">
        {/* TOP HEADER BAR */}
        <header className="trv-topbar">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider shrink-0">
              <Brain className="w-4 h-4 text-emerald-300" />
              Trivia
            </span>
            <span className="text-xs sm:text-sm font-display font-bold text-slate-200 truncate">
              {sm.league}
            </span>
            <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800/80 border border-slate-600/40 text-[11px] font-mono text-slate-300 shrink-0">
              Turn {sm.turnNumber} · Pool {trivia.remainingPoolCount}
            </span>
          </div>

          {/* LIVE VICTORY PROGRESS METERS */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-mono font-extrabold tabular-nums ${
                mySquadPoints >= TRIVIA_RULES.winningPointsTarget
                  ? 'border-amber-300 bg-amber-500/20 text-amber-200'
                  : 'border-blue-400/40 bg-[#071A45] text-blue-100'
              }`}
              title="Squad Points Target (85+ required)"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-300" />
              <span>
                {mySquadPoints}/{TRIVIA_RULES.winningPointsTarget}
              </span>
            </div>
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-mono font-extrabold tabular-nums ${
                myHotTeammates >= TRIVIA_RULES.minHotTeammates
                  ? 'border-emerald-300 bg-emerald-500/20 text-emerald-200'
                  : 'border-purple-400/40 bg-[#14103B] text-purple-100'
              }`}
              title="Hot Player Teammates (3 required)"
            >
              <Flame className="w-3.5 h-3.5 text-purple-300" />
              <span>
                {myHotTeammates}/{TRIVIA_RULES.minHotTeammates} TM
              </span>
            </div>
            <div
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-amber-400/35 bg-amber-950/35 text-xs font-mono font-extrabold text-amber-200 tabular-nums"
              title="Hints Remaining This Match"
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-300" />
              <span>
                {trivia.myHintsRemaining}/{trivia.myHintsTotal}
              </span>
            </div>
          </div>

          {/* CONTROLS */}
          <div className="flex items-center gap-1.5 shrink-0">
            {isEnded && (
              <button
                type="button"
                onClick={() => setShowVictoryModal(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-xs font-extrabold uppercase cursor-pointer"
              >
                <Trophy className="w-3.5 h-3.5" />
                Results
              </button>
            )}
            <span
              className={`hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-mono ${
                wsConnected
                  ? 'border-emerald-400/30 bg-emerald-950/40 text-emerald-300'
                  : 'border-rose-400/40 bg-rose-950/50 text-rose-200'
              }`}
            >
              {wsConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {room.code}
            </span>
            <button
              type="button"
              onClick={() => setShowRulebook(true)}
              aria-label="Open Trivia Rulebook"
              title="Trivia Rulebook"
              className="p-1.5 rounded-lg border border-blue-400/45 bg-[#0A225A] hover:bg-[#12337E] text-white cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
            </button>
            {isBrowserFullscreenSupported() && (
              <button
                type="button"
                onClick={handleToggleFullscreen}
                aria-label={isFsActive ? 'Exit fullscreen' : 'Enter fullscreen'}
                className="p-1.5 rounded-lg border border-blue-400/45 bg-[#0A225A] hover:bg-[#12337E] text-white cursor-pointer"
              >
                {isFsActive ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowMenuModal(true)}
              aria-label="Room Menu"
              className="p-1.5 rounded-lg border border-blue-400/45 bg-[#0A225A] hover:bg-[#12337E] text-white cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* SERVER ERROR BANNER */}
        {serverError && (
          <div
            role="alert"
            className="mx-3 mt-1.5 px-3 py-1.5 rounded-lg border border-rose-400/50 bg-rose-950/85 text-rose-100 text-xs flex items-center justify-between gap-2 shrink-0"
          >
            <span className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-300 shrink-0" />
              {serverError}
            </span>
            <button
              type="button"
              onClick={onDismissError}
              className="text-rose-200 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* MAIN 3-COLUMN ARENA */}
        <div className="trv-main">
          {/* LEFT 50%: ACTIVE SQUAD PITCH */}
          <section className="trv-pitch-shell" aria-label="Squad Pitch">
            <div className="trv-pitch-lines" aria-hidden="true" />
            <div className="relative z-10 flex items-center justify-between px-3 py-1.5 bg-gradient-to-b from-black/55 to-transparent">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/40 font-mono text-xs font-extrabold text-emerald-200">
                  {displayedFormation.code}
                </span>
                <span className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-wide text-white truncate">
                  {inspectingOther
                    ? `${inspectedSeatInfo?.displayName ?? 'Rival'}'s Squad`
                    : 'Your Starting XI'}
                </span>
                {inspectingOther && (
                  <button
                    type="button"
                    onClick={() => setInspectedSeatIndex(sm.mySeatIndex)}
                    className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-500 text-[11px] font-bold text-white cursor-pointer"
                  >
                    Back to Mine
                  </button>
                )}
              </div>

              {selectedRewardCard && isMyTurn && trivia.turnPhase === 'REWARD_SELECTION' && (
                <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/95 text-slate-950 text-[11px] font-display font-extrabold uppercase shadow">
                  <Sparkles className="w-3 h-3" />
                  Tap highlighted {selectedRewardCard.position} to sign {selectedRewardCard.name}
                </div>
              )}
            </div>

            <div
              ref={pitchContainerRef}
              className="relative flex-1 min-h-0 w-full"
            >
              <FormationRows
                rows={displayedVisualRows}
                cardWidth={pitchCardSize.cardWidth}
                cardHeight={pitchCardSize.cardHeight}
                colGap={pitchCardSize.colGap}
                renderSlot={(row, index) => {
                  const slotKey = `${row.pos}-${index}`;
                  const card = displayedSlots[slotKey];
                  const isCompatibleTarget =
                    !inspectingOther &&
                    isMyTurn &&
                    trivia.turnPhase === 'REWARD_SELECTION' &&
                    selectedRewardCard !== null &&
                    selectedRewardCard.position === row.pos;
                  const isTm = card ? isSpecialPlayerTeammate(card, sm.specialCard) : false;

                  return (
                    <div
                      key={slotKey}
                      onClick={() => handlePitchSlotClick(slotKey)}
                      className={`relative transition-transform ${
                        isCompatibleTarget
                          ? 'trv-slot-eligible cursor-pointer z-20'
                          : 'z-10'
                      }`}
                      style={{
                        width: pitchCardSize.cardWidth,
                        height: pitchCardSize.cardHeight,
                      }}
                    >
                      {card ? (
                        <PlayerTradingCard
                          card={card}
                          pitchSize
                          isTeammate={isTm}
                          highlightSwap={isCompatibleTarget}
                          disableInspect={isCompatibleTarget}
                        />
                      ) : (
                        <div className="w-full h-full rounded-lg border border-dashed border-emerald-400/40 bg-emerald-950/40 flex items-center justify-center text-[11px] font-mono text-emerald-200/70">
                          {row.pos}
                        </div>
                      )}
                    </div>
                  );
                }}
              />
            </div>
          </section>

          {/* MIDDLE 27%: DYNAMIC TRIVIA PHASE CONSOLE */}
          <section className="trv-console" aria-label="Trivia Console">
            {/* Turn Header + 30s Clock */}
            <div
              className={`shrink-0 px-3 py-2 flex items-center justify-between gap-2 ${
                isEnded
                  ? 'bg-gradient-to-r from-amber-600 to-amber-500 text-slate-950'
                  : isMyTurn
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white'
                  : 'bg-gradient-to-r from-[#1D4ED8] to-[#1E3A8A] text-white'
              }`}
            >
              <div className="min-w-0">
                <div className="font-display text-xs sm:text-sm font-black uppercase tracking-wider truncate">
                  {isEnded
                    ? 'Match Complete'
                    : isMyTurn
                    ? 'Your Turn — Answer to Build'
                    : `${activeSeatName}'s Turn`}
                </div>
                {!isEnded && (
                  <div className="text-[11px] opacity-90 truncate">
                    {isMyTurn
                      ? trivia.turnPhase === 'QUESTION_SELECTION'
                        ? 'Choose Same Question or New Question'
                        : trivia.turnPhase === 'DIFFICULTY_SELECTION'
                        ? 'Select question difficulty'
                        : trivia.turnPhase === 'QUESTION_ACTIVE'
                        ? 'Type your answer before the clock expires'
                        : trivia.turnPhase === 'REWARD_SELECTION'
                        ? 'Pick 1 of 3 players or skip'
                        : 'Use a Power Card or end your turn'
                      : trivia.activeStatusLabel}
                  </div>
                )}
              </div>
              {!isEnded && (
                <div
                  className={`shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono text-sm font-black tabular-nums ${
                    isTimerUrgent
                      ? 'bg-rose-600 text-white animate-pulse shadow-lg'
                      : 'bg-black/35 text-white'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>{remainingSec}s</span>
                </div>
              )}
            </div>

            {/* Countdown Progress Bar */}
            {!isEnded && (
              <div className="trv-timer-track shrink-0">
                <div
                  className="trv-timer-fill"
                  style={{
                    width: `${Math.round(timerRatio * 100)}%`,
                    backgroundColor: isTimerUrgent
                      ? '#F43F5E'
                      : remainingSec <= 12
                      ? '#FACC15'
                      : '#34D399',
                  }}
                />
              </div>
            )}

            {/* Dynamic Body */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-2.5">
              {/* Private Wrong-Answer Feedback Banner */}
              {showWrongFeedback && trivia.myLastWrongFeedback && (
                <div className="rounded-xl border border-rose-400/45 bg-rose-950/55 p-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-display font-extrabold text-rose-200 uppercase">
                      <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      Last Answer Missed
                    </div>
                    <button
                      type="button"
                      onClick={() => setDismissedWrongTurn(trivia.myLastWrongFeedback!.turnNumber)}
                      className="text-rose-300 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="mt-1 text-slate-200">
                    Correct answer:{' '}
                    <strong className="text-amber-300">
                      {trivia.myLastWrongFeedback.correctAnswer}
                    </strong>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-300 leading-snug">
                    {trivia.myLastWrongFeedback.explanation}
                  </p>
                </div>
              )}

              {/* MATCH ENDED VIEW */}
              {isEnded && (
                <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-4">
                  <Trophy className="w-10 h-10 text-amber-300" />
                  <div>
                    <div className="font-display text-lg font-black uppercase text-amber-300">
                      {winnerSummary?.displayName ?? 'Winner'} Wins!
                    </div>
                    <p className="text-xs text-slate-300 mt-1">
                      {sm.finishReason ?? '85+ PTS & 3 Hot Teammates Victory'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowVictoryModal(true)}
                      className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-xs font-extrabold uppercase cursor-pointer"
                    >
                      View Trivia Stats
                    </button>
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'REMATCH' })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-xs font-extrabold uppercase cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {room.isHost ? 'Rematch' : myRematchVoted ? 'Ready' : 'Vote Rematch'}
                    </button>
                  </div>
                </div>
              )}

              {/* YOUR TURN — PHASE 1: QUESTION SELECTION */}
              {!isEnded && isMyTurn && trivia.turnPhase === 'QUESTION_SELECTION' && (
                <div className="flex-1 flex flex-col justify-center gap-3">
                  <div className="text-center">
                    <div className="font-display text-sm font-extrabold uppercase tracking-wider text-emerald-300">
                      Choose Your Challenge
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Answer a 2005–present {sm.league} question to draft a player.
                    </p>
                  </div>

                  {/* Same Question Button (Strictly metadata only — NEVER question text!) */}
                  <button
                    type="button"
                    disabled={!trivia.sameQuestionAvailable}
                    onClick={() => {
                      playCardDraw(settings.soundEnabled);
                      sendWs({ type: 'TRIVIA_CHOOSE_SAME_QUESTION' });
                    }}
                    className={`w-full text-left rounded-xl border p-3 transition-all ${
                      trivia.sameQuestionAvailable
                        ? 'border-blue-400/60 bg-blue-950/60 hover:bg-blue-900/65 cursor-pointer'
                        : 'border-slate-700/60 bg-slate-900/45 opacity-55 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-black uppercase text-white">
                        Same Question
                      </span>
                      {trivia.previousQuestionMeta ? (
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-extrabold border ${
                            DIFFICULTY_ACCENT[trivia.previousQuestionMeta.difficulty].badge
                          }`}
                        >
                          {trivia.previousQuestionMeta.difficulty}
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono text-slate-400">NONE YET</span>
                      )}
                    </div>
                    {trivia.previousQuestionMeta && trivia.sameQuestionAvailable ? (
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-200">
                        <span>{trivia.previousQuestionMeta.category}</span>
                        <span
                          className={`font-bold ${
                            trivia.previousQuestionMeta.answeredCorrectly
                              ? 'text-emerald-300'
                              : 'text-rose-300'
                          }`}
                        >
                          {trivia.previousQuestionMeta.previousSeatName}{' '}
                          {trivia.previousQuestionMeta.answeredCorrectly ? 'Answered Right' : 'Missed'}
                        </span>
                      </div>
                    ) : (
                      <p className="mt-1 text-[11px] text-slate-400">
                        {trivia.previousQuestionMeta
                          ? 'Unavailable for this turn.'
                          : 'Available once another manager attempts a question.'}
                      </p>
                    )}
                  </button>

                  {/* New Question Button */}
                  <button
                    type="button"
                    onClick={() => {
                      playCardDraw(settings.soundEnabled);
                      sendWs({ type: 'TRIVIA_CHOOSE_NEW_QUESTION' });
                    }}
                    className="w-full rounded-xl border-2 border-emerald-400/75 bg-gradient-to-b from-emerald-500/25 to-emerald-700/25 hover:from-emerald-500/35 hover:to-emerald-700/35 p-3.5 text-left transition-all cursor-pointer shadow-lg"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-base font-black uppercase text-white">
                        New Question
                      </span>
                      <Zap className="w-4 h-4 text-emerald-300" />
                    </div>
                    <p className="mt-1 text-[11px] text-emerald-100/85">
                      Pick Easy, Medium, or Hard for matching player rewards.
                    </p>
                  </button>
                </div>
              )}

              {/* YOUR TURN — PHASE 2: DIFFICULTY SELECTION */}
              {!isEnded && isMyTurn && trivia.turnPhase === 'DIFFICULTY_SELECTION' && (
                <div className="flex-1 flex flex-col justify-center gap-2.5">
                  <div className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-200 text-center">
                    Select Difficulty & Reward Tier
                  </div>
                  {(['EASY', 'MEDIUM', 'HARD'] as TriviaDifficulty[]).map((diff) => {
                    const meta = TRIVIA_DIFFICULTY_META[diff];
                    const avail = trivia.difficultyAvailability[diff];
                    const accent = DIFFICULTY_ACCENT[diff];
                    return (
                      <button
                        key={diff}
                        type="button"
                        disabled={!avail?.available}
                        onClick={() => {
                          playCardDraw(settings.soundEnabled);
                          sendWs({ type: 'TRIVIA_SELECT_DIFFICULTY', difficulty: diff });
                        }}
                        className={`w-full rounded-xl border p-3 text-left transition-all ${
                          avail?.available
                            ? `${accent.border} ${accent.bg} cursor-pointer`
                            : 'border-slate-700/50 bg-slate-900/45 opacity-45 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`font-display text-sm font-black uppercase ${accent.text}`}>
                            {meta.label}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-white">
                            {meta.rewardSummary}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-300">
                          {avail?.available ? meta.shortDesc : avail?.reason ?? 'Unavailable'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* YOUR TURN — PHASE 3: QUESTION ACTIVE (PRIVATE FREE-TEXT INPUT + HINTS) */}
              {!isEnded &&
                isMyTurn &&
                trivia.turnPhase === 'QUESTION_ACTIVE' &&
                trivia.privateQuestion && (
                  <form
                    onSubmit={handleSubmitAnswer}
                    className="flex-1 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-extrabold border ${
                            DIFFICULTY_ACCENT[trivia.privateQuestion.difficulty].badge
                          }`}
                        >
                          {trivia.privateQuestion.difficulty}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-500/20 border border-blue-400/40 text-blue-200">
                          {trivia.privateQuestion.category}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-500/20 border border-purple-400/40 text-purple-200">
                          {trivia.privateQuestion.answerKind === 'TEAM'
                            ? 'Answer: Team / Club'
                            : 'Answer: Player Name'}
                        </span>
                      </div>

                      <div className="rounded-xl border border-blue-400/35 bg-[#041130] p-3 shadow-inner">
                        <p className="text-sm sm:text-[15px] font-semibold leading-snug text-white">
                          {trivia.privateQuestion.prompt}
                        </p>
                      </div>

                      {/* Private Hint Reveal Box */}
                      {trivia.privateQuestion.hintUsedThisTurn &&
                        trivia.privateQuestion.hintText && (
                          <div className="rounded-xl border border-amber-400/55 bg-amber-950/45 px-3 py-2 text-xs text-amber-100 flex items-start gap-2">
                            <Lightbulb className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                            <span>
                              <strong className="text-amber-300">Hint: </strong>
                              {trivia.privateQuestion.hintText}
                            </span>
                          </div>
                        )}
                    </div>

                    {/* Free-Text Input + Hint + Submit */}
                    <div className="space-y-2">
                      <div>
                        <label htmlFor="trivia-answer-input" className="sr-only">
                          Type your answer
                        </label>
                        <input
                          id="trivia-answer-input"
                          type="text"
                          autoFocus
                          autoComplete="off"
                          maxLength={120}
                          value={answerDraft}
                          onChange={(e) => setAnswerDraft(e.target.value)}
                          placeholder={
                            trivia.privateQuestion.answerKind === 'TEAM'
                              ? 'Type club or team name…'
                              : 'Type player name…'
                          }
                          className="w-full rounded-xl border-2 border-emerald-400/60 focus:border-amber-300 bg-[#020B24] px-3 py-2.5 text-sm font-bold text-white placeholder:text-slate-400 outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-5 gap-2">
                        <button
                          type="button"
                          disabled={
                            trivia.privateQuestion.hintUsedThisTurn || trivia.myHintsRemaining <= 0
                          }
                          onClick={() => {
                            playCardDraw(settings.soundEnabled);
                            sendWs({ type: 'TRIVIA_USE_HINT' });
                          }}
                          className={`col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl border py-2.5 px-2 font-display text-xs font-extrabold uppercase transition-all ${
                            !trivia.privateQuestion.hintUsedThisTurn && trivia.myHintsRemaining > 0
                              ? 'border-amber-400/65 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 cursor-pointer'
                              : 'border-slate-700 bg-slate-900/50 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <Lightbulb className="w-3.5 h-3.5" />
                          <span>
                            Hint ({trivia.myHintsRemaining}/{trivia.myHintsTotal})
                          </span>
                        </button>
                        <button
                          type="submit"
                          disabled={answerDraft.trim().length === 0}
                          className="col-span-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 font-display text-xs sm:text-sm font-black uppercase py-2.5 px-3 cursor-pointer shadow-md"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Submit</span>
                        </button>
                      </div>
                    </div>
                  </form>
                )}

              {/* YOUR TURN — PHASE 4: REWARD SELECTION (3 HORIZONTAL CARDS) */}
              {!isEnded &&
                isMyTurn &&
                trivia.turnPhase === 'REWARD_SELECTION' &&
                trivia.privateRewardOptions && (
                  <div className="flex-1 flex flex-col justify-between gap-2">
                    <div className="rounded-xl border border-emerald-400/50 bg-emerald-950/55 px-2.5 py-2 text-xs">
                      <div className="flex items-center gap-1.5 font-display font-black uppercase text-emerald-300">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          Correct! {trivia.privateQuestion?.correctAnswer ?? ''}
                        </span>
                      </div>
                      {trivia.privateQuestion?.explanation && (
                        <p className="mt-0.5 text-[11px] text-emerald-100/85 leading-snug">
                          {trivia.privateQuestion.explanation}
                        </p>
                      )}
                    </div>

                    <div className="text-[11px] font-display font-bold uppercase tracking-wider text-amber-200 text-center">
                      {selectedRewardCard
                        ? `Tap a highlighted ${selectedRewardCard.position} slot on your pitch`
                        : 'Select 1 Reward Player'}
                    </div>

                    {/* 3 Horizontal Reward Cards */}
                    <div className="grid grid-cols-3 gap-2">
                      {trivia.privateRewardOptions.map((card) => {
                        const isSelected = selectedRewardId === card.athleteId;
                        const isTm = isSpecialPlayerTeammate(card, sm.specialCard);
                        const rarity = getCardRarityKey(card);
                        return (
                          <button
                            key={card.athleteId}
                            type="button"
                            onClick={() => {
                              playCardDraw(settings.soundEnabled);
                              setSelectedRewardId((prev) =>
                                prev === card.athleteId ? null : card.athleteId
                              );
                            }}
                            className={`trv-reward-card-btn relative flex flex-col items-center rounded-xl border p-1.5 bg-[#041232] cursor-pointer ${
                              isSelected
                                ? 'is-selected border-amber-300'
                                : 'border-blue-400/40 hover:border-emerald-300/70'
                            }`}
                          >
                            {isTm && (
                              <span className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 px-1.5 py-0.5 rounded bg-purple-600 text-[9px] font-mono font-extrabold text-white whitespace-nowrap shadow">
                                HOT TM
                              </span>
                            )}
                            <div className="w-full aspect-[5/7]">
                              <PlayerTradingCard
                                card={card}
                                compact
                                isTeammate={isTm}
                                highlightSwap={isSelected}
                                disableInspect
                              />
                            </div>
                            <div className="mt-1 w-full text-center">
                              <div className="text-[10px] font-mono font-extrabold text-amber-200 leading-tight">
                                {card.position} · +{card.points}P
                              </div>
                              <div className="text-[9px] font-mono text-slate-400 uppercase truncate">
                                {rarity}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playCardPlace(settings.soundEnabled);
                        sendWs({ type: 'TRIVIA_SKIP_REWARD' });
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-500/60 bg-slate-900/70 hover:bg-slate-800 py-2 text-xs font-display font-extrabold uppercase text-slate-200 cursor-pointer"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                      <span>Skip Transfer (Keep Current XI)</span>
                    </button>
                  </div>
                )}

              {/* YOUR TURN — PHASE 5: POST TRANSFER ACTIONS */}
              {!isEnded && isMyTurn && trivia.turnPhase === 'POST_TRANSFER_ACTIONS' && (
                <div className="flex-1 flex flex-col items-center justify-center text-center gap-3">
                  <CheckCircle2 className="w-9 h-9 text-emerald-400" />
                  <div>
                    <div className="font-display text-sm font-black uppercase text-white">
                      Turn Action Complete
                    </div>
                    <p className="text-xs text-slate-300 mt-1">
                      Activate any glowing Power Card below before finishing, or end your turn now.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playCardPlace(settings.soundEnabled);
                      sendWs({ type: 'TRIVIA_END_TURN' });
                    }}
                    className="w-full py-3 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 hover:brightness-105 text-slate-950 font-display text-sm font-black uppercase tracking-wider cursor-pointer shadow-lg"
                  >
                    End Turn
                  </button>
                </div>
              )}

              {/* OPPONENT TURN VIEW (STRICT QUESTION PRIVACY) */}
              {!isEnded && !isMyTurn && (
                <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 px-2">
                  <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-blue-400/45 flex items-center justify-center">
                    {activeSeatInfo?.isBot ? (
                      <Bot className="w-6 h-6 text-blue-300" />
                    ) : (
                      <Shield className="w-6 h-6 text-blue-300" />
                    )}
                  </div>
                  <div>
                    <div className="font-display text-base font-black uppercase text-white flex items-center justify-center gap-1.5">
                      <span>{activeSeatName}</span>
                      {activeBotSkill && (
                        <span className="px-1.5 py-0.5 rounded bg-blue-500/25 border border-blue-400/40 font-mono text-[10px] text-blue-200">
                          AI · {BOT_SKILL_SHORT[activeBotSkill]}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-blue-200 mt-1">{trivia.activeStatusLabel}</p>
                  </div>

                  {trivia.activeDifficulty && (
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-extrabold border ${
                          DIFFICULTY_ACCENT[trivia.activeDifficulty].badge
                        }`}
                      >
                        {trivia.activeDifficulty}
                      </span>
                      {trivia.activeCategory && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-800 border border-slate-600 text-slate-200">
                          {trivia.activeCategory}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="w-full rounded-xl border border-slate-700/70 bg-slate-950/60 px-3 py-2 text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Private Question Hidden Until Your Turn</span>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* RIGHT 23%: HOT PLAYER + STANDINGS (2-5 PARTICIPANTS) + MATCH FEED */}
          <aside className="trv-sidebar" aria-label="Standings and Hot Player">
            {/* Visible Hot Player Strip */}
            {sm.specialCard && (
              <button
                type="button"
                onClick={() => setShowHotModal(true)}
                className="shrink-0 w-full rounded-xl border border-purple-400/50 bg-gradient-to-r from-[#1A0D3F] to-[#0E1E4F] p-2 flex items-center gap-2.5 text-left hover:brightness-110 transition cursor-pointer"
              >
                <div className="w-11 aspect-[5/7] shrink-0">
                  <SpecialHeroCard card={sm.specialCard} fireGlow interactive={false} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-mono font-extrabold uppercase tracking-wider text-purple-300">
                    Hot Player
                  </div>
                  <div className="font-display text-sm font-black text-white truncate">
                    {sm.specialCard.name}
                  </div>
                  <div className="text-[11px] text-amber-200 truncate">
                    {sm.specialCard.club} · {myHotTeammates}/3 TM
                  </div>
                </div>
              </button>
            )}

            {/* Dynamic 2-5 Participant Standings */}
            <div className="flex-1 min-h-0 rounded-xl border border-blue-400/35 bg-[#06163E]/95 flex flex-col overflow-hidden">
              <div className="shrink-0 px-2.5 py-1.5 bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] flex items-center justify-between">
                <span className="font-display text-xs font-extrabold uppercase tracking-wider text-white">
                  Managers ({sortedStandings.length})
                </span>
                <span className="font-mono text-[10px] font-bold text-amber-200 uppercase">
                  Target 85+ · 3 TM
                </span>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1.5">
                {sortedStandings.map((summary, rankIdx) => {
                  const seatInfo = room.seats.find((s) => s.seatIndex === summary.seatIndex);
                  const isMe = summary.seatIndex === sm.mySeatIndex;
                  const isActive = !isEnded && summary.seatIndex === sm.activeSeatIndex;
                  const stats = trivia.seatStats[summary.seatIndex];
                  const botSkill = seatInfo?.isBot
                    ? trivia.botSkillBySeat[summary.seatIndex]
                    : null;
                  const isInspectingThis = isEnded && inspectedSeatIndex === summary.seatIndex;
                  const tmCount = summary.teammatesCount ?? 0;

                  return (
                    <div
                      key={summary.seatIndex}
                      onClick={() => {
                        if (isEnded) setInspectedSeatIndex(summary.seatIndex);
                      }}
                      className={`rounded-lg border px-2 py-1.5 transition-all ${
                        isEnded ? 'cursor-pointer hover:brightness-110' : ''
                      } ${
                        isActive
                          ? 'border-emerald-400 bg-emerald-950/55 shadow-[0_0_12px_rgba(52,211,153,0.28)]'
                          : isInspectingThis
                          ? 'border-amber-300 bg-amber-950/45'
                          : isMe
                          ? 'border-blue-400/60 bg-blue-950/55'
                          : 'border-slate-700/60 bg-[#04102E]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono text-[11px] font-extrabold text-amber-300 w-3.5">
                            {rankIdx + 1}
                          </span>
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              seatInfo?.connected !== false ? 'bg-emerald-400' : 'bg-rose-400'
                            }`}
                          />
                          <span className="font-display text-xs font-extrabold text-white truncate">
                            {summary.displayName}
                            {isMe ? ' (You)' : ''}
                          </span>
                          {botSkill ? (
                            <span className="px-1 py-0.2 rounded bg-slate-700/90 text-[9px] font-mono font-bold text-slate-200 shrink-0">
                              {BOT_SKILL_SHORT[botSkill]}
                            </span>
                          ) : (
                            <User className="w-3 h-3 text-blue-300 shrink-0" />
                          )}
                        </div>
                        <span className="font-mono text-xs font-black text-amber-300 tabular-nums shrink-0">
                          {summary.liveScore}P
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between text-[10px] font-mono text-slate-300">
                        <span className={tmCount >= 3 ? 'text-emerald-300 font-bold' : ''}>
                          {tmCount}/3 TM
                        </span>
                        <span>
                          {stats ? `${stats.correctAnswers}/${stats.questionsAttempted} Q` : '0/0 Q'}
                          {' · '}
                          {stats ? `${stats.hintsRemaining}H` : '3H'}
                        </span>
                        {isActive && (
                          <span className="text-emerald-300 font-extrabold uppercase">TURN</span>
                        )}
                        {isEnded && (
                          <span className="text-blue-300 inline-flex items-center gap-0.5">
                            <Eye className="w-2.5 h-2.5" /> XI
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Compact Live Match Feed */}
            <div className="shrink-0 max-h-[116px] rounded-xl border border-blue-400/25 bg-[#040F2B]/90 p-2 overflow-y-auto">
              <div className="text-[10px] font-display font-extrabold uppercase tracking-wider text-blue-300 mb-1">
                Match Feed
              </div>
              <ul className="space-y-1 text-[11px] text-slate-300 leading-tight">
                {sm.logs.slice(0, 4).map((entry, idx) => (
                  <li key={idx} className="truncate" title={entry}>
                    {entry}
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>

        {/* BOTTOM STRIP: EXISTING POWER CARDS BAR */}
        <footer className="trv-powerbar" aria-label="Power Cards">
          <div className="shrink-0 pr-2 border-r border-blue-400/25">
            <div className="font-display text-[11px] font-black uppercase tracking-wider text-amber-300">
              Power Cards
            </div>
            <div className="text-[10px] text-slate-400">
              {canUsePowerCards ? 'Ready to use' : isMyTurn ? 'Finish question first' : 'Your turn only'}
            </div>
          </div>
          <div className="trv-power-strip">
            {MYSTERY_POWER_CARDS.map((powerId) => {
              const ev = myLiveScore.powerEvals[powerId];
              const isReady = Boolean(ev && ev.status === 'READY' && canUsePowerCards);
              const isUsed = ev?.status === 'ACTIVE' || ev?.status === 'USED';
              return (
                <button
                  key={powerId}
                  type="button"
                  onClick={() => handlePowerCardClick(powerId)}
                  className={`shrink-0 w-[62px] sm:w-[74px] transition-transform cursor-pointer ${
                    isReady ? 'hover:-translate-y-1' : 'opacity-80 hover:opacity-100'
                  }`}
                  title={ev?.disabledReason ?? POWER_CARD_BY_ID[powerId]?.title}
                >
                  <SpecPowerTradingCard
                    powerId={powerId}
                    runtimeStatus={
                      !canUsePowerCards && ev?.status === 'READY'
                        ? 'RESTRICTED'
                        : ev?.status ?? 'RESTRICTED'
                    }
                    glowMode={isReady ? 'ready' : isUsed ? 'activated' : undefined}
                    matchPlayerAspect
                  />
                </button>
              );
            })}
          </div>
        </footer>

        {/* POWER CARD ACTIVATION MODAL (Trade Power Cards) */}
        {selectingPowerId &&
          myLiveScore.powerEvals[selectingPowerId] &&
          (() => {
            const rawEval = myLiveScore.powerEvals[selectingPowerId];
            const effectiveEval: PowerCardEvaluation =
              !canUsePowerCards && (rawEval.status === 'READY' || rawEval.status === 'SELECTING')
                ? {
                    ...rawEval,
                    status: 'RESTRICTED',
                    disabledReason:
                      'Activate Power Cards on your turn before starting a question or after your transfer.',
                    progressText: 'Wait for Turn Window',
                  }
                : rawEval;
            return (
              <Suspense fallback={<PickerModalFallback label="Opening power card" zClass="z-[90]" />}>
                <LazySpecPowerActivationModal
                  powerId={selectingPowerId}
                  evaluation={effectiveEval}
                  mode={TRIVIA_MODE_DEF}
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

        {/* HOT PLAYER MODAL */}
        {showHotModal && sm.specialCard && (
          <HotPlayerModal
            card={sm.specialCard}
            teammates={myHotTeammates}
            onOpenRulebook={() => {
              setShowHotModal(false);
              setShowRulebook(true);
            }}
            onClose={() => setShowHotModal(false)}
          />
        )}

        {/* VICTORY & TRIVIA STATISTICS MODAL */}
        {isEnded && showVictoryModal && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Trivia Match Results"
            className="fixed inset-0 z-[80] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-amber-400/50 bg-gradient-to-b from-[#081C4C] to-[#030D26] p-5 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center">
                    <Trophy className="w-6 h-6 text-amber-300" />
                  </div>
                  <div>
                    <div className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-300">
                      Trivia Mode · {sm.league}
                    </div>
                    <h2 className="font-display text-2xl font-black uppercase text-white">
                      {winnerSummary?.displayName ?? 'Champion'} Wins!
                    </h2>
                    <p className="text-xs text-amber-200">
                      {sm.finishReason ?? '85+ PTS & 3 Hot Teammates Victory'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowVictoryModal(false)}
                  aria-label="Close results to inspect squads"
                  className="p-2 rounded-lg border border-blue-400/40 bg-blue-950/60 hover:bg-blue-900 text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Trivia Match Statistics Table */}
              <div className="mt-4 overflow-x-auto rounded-xl border border-blue-400/35 bg-[#04102E]">
                <table className="w-full text-left text-xs font-mono">
                  <thead>
                    <tr className="border-b border-blue-400/30 bg-[#0A225A] text-blue-200 uppercase text-[10px]">
                      <th className="px-3 py-2">Manager</th>
                      <th className="px-2 py-2 text-right">Score</th>
                      <th className="px-2 py-2 text-right">TM</th>
                      <th className="px-2 py-2 text-right">Q</th>
                      <th className="px-2 py-2 text-right">Right</th>
                      <th className="px-2 py-2 text-right">Acc %</th>
                      <th className="px-2 py-2 text-right">E/M/H</th>
                      <th className="px-2 py-2 text-right">Hints</th>
                      <th className="px-2 py-2 text-right">Moves</th>
                      <th className="px-2 py-2 text-right">Powers</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-blue-400/15">
                    {sortedStandings.map((row, idx) => {
                      const st = trivia.seatStats[row.seatIndex];
                      const attempted = st?.questionsAttempted ?? 0;
                      const correct = st?.correctAnswers ?? 0;
                      const acc = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
                      const isWinner = row.seatIndex === sm.winnerSeat;
                      return (
                        <tr
                          key={row.seatIndex}
                          className={
                            isWinner
                              ? 'bg-amber-500/15 text-amber-100 font-bold'
                              : row.seatIndex === sm.mySeatIndex
                              ? 'bg-blue-500/15 text-white'
                              : 'text-slate-200'
                          }
                        >
                          <td className="px-3 py-2 font-display font-bold whitespace-nowrap">
                            {idx + 1}. {row.displayName}
                            {row.seatIndex === sm.mySeatIndex ? ' (You)' : ''}
                          </td>
                          <td className="px-2 py-2 text-right font-black text-amber-300">
                            {row.liveScore}
                          </td>
                          <td className="px-2 py-2 text-right">
                            {row.teammatesCount ?? 0}/3
                          </td>
                          <td className="px-2 py-2 text-right">{attempted}</td>
                          <td className="px-2 py-2 text-right text-emerald-300">{correct}</td>
                          <td className="px-2 py-2 text-right">{acc}%</td>
                          <td className="px-2 py-2 text-right">
                            {st ? `${st.easyCorrect}/${st.mediumCorrect}/${st.hardCorrect}` : '0/0/0'}
                          </td>
                          <td className="px-2 py-2 text-right">{st?.hintsUsed ?? 0}</td>
                          <td className="px-2 py-2 text-right">{st?.transfersCompleted ?? 0}</td>
                          <td className="px-2 py-2 text-right">{st?.powerCardsActivated ?? 0}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowVictoryModal(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-blue-400/50 bg-[#0A225A] hover:bg-[#12337E] text-white font-display text-xs font-extrabold uppercase cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  View Squads
                </button>
                <button
                  type="button"
                  onClick={() =>
                    room.isHost ? sendWs({ type: 'RETURN_TO_LOBBY' }) : onLeaveRoom()
                  }
                  className="px-4 py-2.5 rounded-xl border border-slate-500/60 bg-slate-800 hover:bg-slate-700 text-white font-display text-xs font-extrabold uppercase cursor-pointer"
                >
                  {room.isHost ? 'Back to Lobby' : 'Leave Room'}
                </button>
                <button
                  type="button"
                  onClick={() => sendWs({ type: 'REMATCH' })}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 hover:brightness-105 text-slate-950 font-display text-xs font-black uppercase cursor-pointer shadow-lg"
                >
                  <RotateCcw className="w-4 h-4" />
                  {room.isHost
                    ? room.rematchVotes.length > 0
                      ? `Rematch (${room.rematchVotes.length} Ready)`
                      : 'Rematch'
                    : myRematchVoted
                    ? 'Ready for Rematch'
                    : 'Vote Rematch'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ROOM MENU MODAL */}
        <RoomMenuModal
          open={showMenuModal}
          onClose={() => setShowMenuModal(false)}
          roomName={room.roomName}
          roomCode={room.code}
          subtitle={`Trivia Mode, ${sm.league}`}
          copied={copiedLink}
          soundEnabled={settings.soundEnabled}
          fullscreen={isFsActive}
          onHotPlayer={sm.specialCard ? () => setShowHotModal(true) : undefined}
          onRulebook={() => setShowRulebook(true)}
          onCopyInvite={handleCopyInvite}
          onProfile={onOpenProfile}
          onToggleFullscreen={handleToggleFullscreen}
          onToggleSound={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
          onSettings={onOpenSettings}
          onRematch={isEnded && room.isHost ? () => sendWs({ type: 'REMATCH' }) : undefined}
          onReturnToLobby={room.isHost ? () => sendWs({ type: 'RETURN_TO_LOBBY' }) : undefined}
          onLeave={onLeaveRoom}
          onHome={onReturnHome}
        />

        {/* RULEBOOK MODAL OPENED ON TRIVIA TAB */}
        {showRulebook && (
          <RulebookPage initialMode="trivia" onClose={() => setShowRulebook(false)} />
        )}
      </div>
    </GameViewport>
  );
};
