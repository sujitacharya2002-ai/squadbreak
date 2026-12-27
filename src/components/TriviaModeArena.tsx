import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Eye,
  Maximize2,
  Menu,
  Minimize2,
  RotateCcw,
  Shield,
  Trophy,
  Wifi,
  WifiOff,
  X,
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
import { ArenaIconButton, ArenaMeter, ArenaPanel, FormationRows } from './ArenaPanels';
import { PlayerTradingCard, SpecialHeroCard } from './PlayerTradingCard';
import { AUCTION_POWER_CARD_ART, SpecPowerTradingCard } from './PowerTradingCard';
import {
  LazySpecPowerActivationModal,
  PickerModalFallback,
} from './lazyArenaModals';
import { HotPlayerModal } from './HotPlayerModal';
import { RoomMenuModal } from './RoomMenuModal';
import { RulebookPage } from './RulebookPage';
import { TriviaPanel, triviaPositionLabel } from './TriviaPanel';

const ARENA_TEXT = 'text-[clamp(12px,calc(1.02*var(--vw)),17px)]';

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

  const [selectedRewardId, setSelectedRewardId] = useState<string | null>(null);
  const [selectingPowerId, setSelectingPowerId] = useState<PowerCardId | null>(null);
  const [showHotModal, setShowHotModal] = useState(false);
  const [showMenuModal, setShowMenuModal] = useState(false);
  const [showRulebook, setShowRulebook] = useState(false);
  const [showVictoryModal, setShowVictoryModal] = useState(isEnded);
  const [inspectedSeatIndex, setInspectedSeatIndex] = useState<number>(sm.mySeatIndex);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isFsActive, setIsFsActive] = useState<boolean>(() =>
    browserFs || isBrowserFullscreenActive()
  );

  useEffect(() => subscribeBrowserFullscreen(setIsFsActive), []);

  useEffect(() => {
    if (trivia?.turnPhase !== 'REWARD_SELECTION') {
      setSelectedRewardId(null);
    } else if (trivia.privateRewardOptions && trivia.privateRewardOptions.length > 0) {
      const options = trivia.privateRewardOptions;
      // A Hot Rush player is given, not chosen, so only the swap is left to do
      setSelectedRewardId((prev) =>
        options.length === 1
          ? options[0].athleteId
          : prev && options.some((c) => c.athleteId === prev)
          ? prev
          : null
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

  const myHotTeammates = myLiveScore.metrics.specialTeammatesCount;

  // After the match the left column and power cards follow the squad on the pitch
  const displayedScore =
    inspectingOther && inspectedRevealed
      ? scoreSinglePlayerSquad({
          pitchSlots: inspectedRevealed.pitchSlots,
          formation: displayedFormation,
          mode: TRIVIA_MODE_DEF,
          league: sm.league,
          specialCard: sm.specialCard,
          powerState: inspectedRevealed.powerState ?? createInitialMatchPowerState(),
          isCaller: false,
          unavailablePool: matchUnavailablePool,
          hotPlayerUnlocked: true,
        })
      : myLiveScore;
  const squadPoints = displayedScore.totalMatchPoints;
  const displayedPoints = isEnded
    ? sm.seatSummaries.find((s) => s.seatIndex === inspectedSeatIndex)?.liveScore ?? squadPoints
    : squadPoints;
  const teammateCount = displayedScore.metrics.specialTeammatesCount;
  const pointsDone = squadPoints >= TRIVIA_RULES.winningPointsTarget;
  const teammatesDone = teammateCount >= TRIVIA_RULES.minHotTeammates;
  const displayedTeammates = Object.values(displayedSlots).filter(
    (card): card is PlayerCard => card !== null && isSpecialPlayerTeammate(card, sm.specialCard)
  );

  const canUsePowerCards =
    !isEnded &&
    isMyTurn &&
    (trivia?.turnPhase === 'QUESTION_SELECTION' || trivia?.turnPhase === 'DIFFICULTY_SELECTION');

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

  const handleAnswer = (answer: string) => {
    if (!isMyTurn || trivia?.turnPhase !== 'QUESTION_ACTIVE') return;
    playCardPlace(settings.soundEnabled);
    sendWs({ type: 'TRIVIA_SUBMIT_ANSWER', answer });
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

  const selectingSlot = isMyTurn && trivia.turnPhase === 'REWARD_SELECTION' ? selectedRewardCard : null;

  return (
    <GameViewport
      backdropImage="/assets/squadbreak/stadium-night.jpg"
      backdropClass="bg-[#02081E]"
      themeMode="stadium"
      responsive
      onExitToMenu={onLeaveRoom}
      exitLabel="Leave Match"
    >
      <div className="sb-auction-arena sb-auction-arena--pick trv-arena relative text-slate-100">
        {/* Top bar */}
        <header className="sb-auction-topbar-wrap relative z-20 min-w-0">
          <div className="sb-auction-topbar rounded-xl bg-gradient-to-r from-[#071844] via-[#09215E] to-[#071844] border border-[#2563EB]/60 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center shadow-[0_8px_24px_rgba(2,10,36,0.55)] relative overflow-hidden">
            <div className="sb-auction-topbar-info flex items-center gap-[clamp(6px,calc(0.55*var(--vw)),10px)] min-w-0">
              <span className="sb-arena-icon inline-flex items-center justify-center rounded-lg bg-[#0A2563] border border-[#3B82F6]/80 text-white shrink-0">
                <Shield />
              </span>
              <span className="font-display text-[clamp(11px,calc(1.1*var(--vw)),17px)] font-extrabold tracking-tight truncate leading-none">
                <span className="text-white">Trivia Mode</span>{' '}
                <span className="text-[#FF3B5C]">/ {sm.league}</span>
              </span>
            </div>

            <div className="sb-auction-topbar-info flex items-center justify-center min-w-0 max-w-[calc(42*var(--vw))]">
              <span className="inline-flex items-center px-[clamp(8px,calc(0.9*var(--vw)),14px)] py-[clamp(2px,calc(0.38*var(--vh)),5px)] rounded-full border border-[#3B82F6]/55 bg-[#041132]/90 text-sky-200 font-mono text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-extrabold tracking-wide whitespace-nowrap truncate shadow-sm uppercase">
                {isEnded ? 'Match ended' : isMyTurn ? 'Your turn' : `${activeSeatName}'s turn`}
              </span>
            </div>

            <div className="flex items-center justify-end gap-[clamp(5px,calc(0.5*var(--vw)),8px)] min-w-0">
              <span
                title={wsConnected ? 'Live Connection' : 'Reconnecting'}
                className={`sb-arena-icon inline-flex items-center justify-center rounded-full border border-[#3B82F6]/80 bg-[#0A225A] shrink-0 ${
                  wsConnected ? 'text-sky-300' : 'text-amber-300'
                }`}
              >
                {wsConnected ? <Wifi /> : <WifiOff />}
              </span>
              <ArenaIconButton onClick={() => setShowRulebook(true)} aria-label="Open Trivia Rulebook" title="Rulebook">
                <BookOpen />
              </ArenaIconButton>
              {isBrowserFullscreenSupported() && (
                <ArenaIconButton
                  data-fullscreen-toggle="true"
                  onClick={handleToggleFullscreen}
                  aria-label={isFsActive ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  title={isFsActive ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                >
                  {isFsActive ? <Minimize2 /> : <Maximize2 />}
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
            style={{ gridTemplateColumns: `repeat(${Math.max(1, sm.seatSummaries.length)}, minmax(0, 1fr))` }}
          >
            {sm.seatSummaries.map((seat) => {
              const inspected = isEnded && inspectedSeatIndex === seat.seatIndex;
              const active = !isEnded && sm.activeSeatIndex === seat.seatIndex;
              return (
                <button
                  key={seat.seatIndex}
                  type="button"
                  disabled={!isEnded}
                  onClick={() => setInspectedSeatIndex(seat.seatIndex)}
                  title={isEnded ? `See ${seat.displayName}'s eleven` : seat.displayName}
                  className={`sb-auction-participant-tab min-w-0 rounded-lg border font-display font-extrabold tracking-wide uppercase flex items-center justify-center gap-1.5 transition-all ${
                    inspected
                      ? 'border-amber-300 bg-gradient-to-r from-[#C8102E] to-[#E11D38] text-white'
                      : active
                      ? 'border-[#FB7185] bg-gradient-to-r from-[#C8102E] to-[#E11D38] text-white'
                      : 'border-[#2563EB]/40 bg-[#071948] text-[#DBEAFE]'
                  } ${isEnded ? 'cursor-pointer hover:border-[#60A5FA]/90' : 'cursor-default'}`}
                >
                  <span className="truncate">{seat.displayName}</span>
                  <span className="trv-tab-score">{seat.liveScore}</span>
                </button>
              );
            })}
          </div>
        </div>

        {serverError && (
          <div className="sb-auction-notices pointer-events-none absolute top-[clamp(52px,calc(7.5*var(--vh)),80px)] inset-x-4 z-40 flex flex-col items-center">
            <div
              role="alert"
              className="pointer-events-auto rounded-lg bg-rose-950/95 border border-rose-400/70 px-3.5 py-1.5 text-sm text-rose-100 font-semibold flex items-center justify-between gap-2 shadow-lg"
            >
              <span>{serverError}</span>
              <button type="button" onClick={onDismissError} aria-label="Dismiss" className="p-1 cursor-pointer shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <div className="sb-auction-grid relative z-10">
          {/* Left: points, objectives, hot player, teammates */}
          <aside className="sb-auction-left">
            <div className="min-w-0 min-h-[clamp(38px,calc(8.5*var(--vh)),96px)] rounded-xl border border-[#E11D38]/75 bg-gradient-to-br from-[#4A1033] via-[#0B2A70] to-[#071948] px-[clamp(8px,calc(0.75*var(--vw)),12px)] py-[clamp(6px,calc(1*var(--vh)),12px)] flex flex-col items-center justify-center gap-1 overflow-hidden">
              {inspectingOther && (
                <div className={`font-mono ${ARENA_TEXT} font-bold uppercase tracking-wider text-sky-200 truncate max-w-full`}>
                  {inspectedSeatInfo?.displayName ?? 'Opponent'}
                </div>
              )}
              <div className="font-display text-[clamp(22px,calc(2.45*var(--vw)),38px)] font-black text-white tabular-nums leading-none tracking-tight flex items-baseline justify-center gap-1.5 whitespace-nowrap">
                <span>{displayedPoints}</span>
                <span className="text-[clamp(12px,calc(1.05*var(--vw)),17px)] font-extrabold tracking-normal text-[#BFDBFE]">
                  points
                </span>
              </div>
              {inspectingOther && (
                <button
                  type="button"
                  onClick={() => setInspectedSeatIndex(sm.mySeatIndex)}
                  className="font-mono text-xs text-amber-300 hover:text-amber-200 underline underline-offset-2 cursor-pointer"
                >
                  Back to My XI
                </button>
              )}
            </div>

            <ArenaPanel
              title="OBJECTIVES"
              meta={`${Number(pointsDone) + Number(teammatesDone)}/2`}
              bodyClassName="px-[clamp(7px,calc(0.7*var(--vw)),10px)] py-[clamp(5px,calc(0.75*var(--vh)),9px)] space-y-[clamp(5px,calc(0.7*var(--vh)),8px)]"
            >
              <ArenaMeter
                label="Points"
                done={pointsDone}
                progress={squadPoints / TRIVIA_RULES.winningPointsTarget}
                value={pointsDone ? 'DONE' : `${squadPoints}/${TRIVIA_RULES.winningPointsTarget}`}
              />
              <ArenaMeter
                label="Teammates"
                done={teammatesDone}
                progress={teammateCount / TRIVIA_RULES.minHotTeammates}
                value={teammatesDone ? 'DONE' : `${teammateCount}/${TRIVIA_RULES.minHotTeammates}`}
              />
            </ArenaPanel>

            <ArenaPanel
              title="HOT PLAYER"
              tone="red"
              className="h-full"
              bodyClassName="p-[clamp(4px,calc(0.6*var(--vh)),8px)] bg-[radial-gradient(circle_at_50%_50%,rgba(251,146,60,0.22)_0%,rgba(220,38,38,0.08)_50%,transparent_78%)] overflow-hidden"
            >
              <div className="sb-auction-card-stage">
                <div className="sb-auction-card-fit-hot hover:scale-[1.03] transition-transform duration-150">
                  {sm.specialCard && (
                    <SpecialHeroCard card={sm.specialCard} fireGlow onClick={() => setShowHotModal(true)} />
                  )}
                </div>
              </div>
            </ArenaPanel>

            <ArenaPanel
              title="HOT TEAMMATES"
              meta={`${teammateCount}/${TRIVIA_RULES.minHotTeammates}`}
              className="h-full"
              bodyClassName={`px-[clamp(7px,calc(0.65*var(--vw)),10px)] py-[clamp(4px,calc(0.5*var(--vh)),6px)] flex flex-col ${ARENA_TEXT}`}
            >
              {displayedTeammates.length > 0 ? (
                <div className="sb-auction-thin-scroll flex-1 min-h-0 divide-y divide-white/10 overflow-y-auto pr-0.5">
                  {displayedTeammates.map((card) => (
                    <div
                      key={card.athleteId}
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
                  Need 3 {sm.specialCard?.club ?? 'Hot Club'} teammates
                </div>
              )}
            </ArenaPanel>
          </aside>

          {/* Centre: pitch and power cards */}
          <section className="sb-auction-center">
            <div
              className={`sb-pitch-stage relative z-10 h-full min-h-0 min-w-0 flex flex-col rounded-t-xl border-[1.5px] border-b-0 bg-[#03130C] overflow-hidden ${
                selectingSlot
                  ? 'border-amber-400 shadow-[0_0_28px_rgba(250,204,21,0.38)]'
                  : 'border-[#2563EB]/75 shadow-[0_12px_36px_rgba(2,10,36,0.75)]'
              }`}
            >
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
                <img
                  src="/src/assets/images/dark_night_stadium_pitch_1797199464105.jpg"
                  alt=""
                  className="w-full h-full object-cover object-[50%_72%] brightness-[1.06] contrast-[1.12] saturate-[1.24]"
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
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_72%_46%_at_50%_0%,rgba(254,240,138,0.16),transparent_64%),radial-gradient(ellipse_at_center,transparent_44%,rgba(2,10,12,0.46)_100%)]" />
              </div>

              <div aria-label={`Formation ${displayedFormation.code}`} className="sb-auction-formation-tag">
                {displayedFormation.code}
              </div>

              <div ref={pitchContainerRef} className="relative z-10 flex-1 min-h-0 w-full overflow-hidden">
                <FormationRows
                  rows={displayedVisualRows}
                  cardWidth={pitchCardSize.cardWidth}
                  cardHeight={pitchCardSize.cardHeight}
                  colGap={pitchCardSize.colGap}
                  renderSlot={(row, index) => {
                    const slotKey = `${row.pos}-${index}`;
                    const card = displayedSlots[slotKey];
                    const target = selectingSlot?.position === row.pos;
                    return (
                      <div
                        key={slotKey}
                        role={target ? 'button' : undefined}
                        tabIndex={target ? 0 : undefined}
                        aria-label={target ? `Replace ${card?.name ?? row.pos}` : undefined}
                        onClick={target ? () => handlePitchSlotClick(slotKey) : undefined}
                        onKeyDown={
                          target
                            ? (event) => {
                                if (event.key !== 'Enter' && event.key !== ' ') return;
                                event.preventDefault();
                                handlePitchSlotClick(slotKey);
                              }
                            : undefined
                        }
                        className={`relative transition-transform duration-150 ${
                          target
                            ? 'z-30 cursor-pointer scale-[1.06] ring-2 ring-amber-300 rounded-xl shadow-[0_0_22px_rgba(250,204,21,0.6)] hover:scale-[1.11]'
                            : selectingSlot
                            ? 'opacity-45'
                            : 'hover:z-30 hover:scale-[1.07]'
                        }`}
                        style={{ width: pitchCardSize.cardWidth, flexShrink: 0 }}
                      >
                        {card ? (
                          <PlayerTradingCard
                            card={card}
                            pitchSize
                            isTeammate={isSpecialPlayerTeammate(card, sm.specialCard)}
                            disableInspect={target}
                          />
                        ) : (
                          <div className="aspect-[5/7] rounded-xl border border-dashed border-[#3B82F6]/50 bg-[#041236]/80 flex items-center justify-center font-mono text-xs font-bold text-sky-200">
                            {triviaPositionLabel(row.pos)}
                          </div>
                        )}
                        {target && (
                          <div className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-40 px-2 py-0.5 rounded-full font-mono text-xs font-black uppercase tracking-wider shadow whitespace-nowrap border bg-amber-400 text-slate-950 border-amber-200">
                            SWAP
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
              </div>
            </div>

            <div className="h-full min-h-0 min-w-0 rounded-b-xl border-[1.5px] border-t border-[#2563EB]/75 border-t-[#2563EB]/45 bg-gradient-to-r from-[#071844] via-[#092058] to-[#071844] shadow-[0_8px_24px_rgba(2,10,36,0.65)] px-[clamp(6px,calc(0.7*var(--vw)),12px)] py-[clamp(4px,calc(0.5*var(--vh)),7px)] flex items-center overflow-hidden">
              <div className="sb-auction-power-scroll flex-1 min-w-0 h-full min-h-0">
                <div className="sb-auction-power-row flex flex-nowrap items-center">
                  {MYSTERY_POWER_CARDS.map((powerId) => {
                    const evaluation = displayedScore.powerEvals[powerId];
                    const raw = evaluation?.status ?? 'UNAVAILABLE';
                    const usable = raw === 'READY' || raw === 'SELECTING';
                    const status = usable && !inspectingOther && !canUsePowerCards ? 'RESTRICTED' : raw;
                    const lit = status === 'ACTIVE' || status === 'READY' || status === 'SELECTING';
                    return (
                      <div
                        key={powerId}
                        className={`sb-auction-power-slot rounded-[13px] transition-all duration-200 ${
                          lit ? 'ring-2 ring-[#FDE047] shadow-[0_0_16px_rgba(253,224,71,0.5)]' : 'opacity-85'
                        } ${inspectingOther ? '' : 'hover:scale-[1.04] hover:z-20'}`}
                      >
                        <SpecPowerTradingCard
                          powerId={powerId}
                          runtimeStatus={status}
                          progressText={evaluation?.progressText}
                          tooltip={evaluation?.disabledReason ?? POWER_CARD_BY_ID[powerId]?.title}
                          backgroundImage={AUCTION_POWER_CARD_ART[powerId]}
                          matchPlayerAspect
                          onClick={inspectingOther ? undefined : () => handlePowerCardClick(powerId)}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Right: the trivia place */}
          <aside className="sb-auction-right trv-right" aria-label="Trivia">
            <TriviaPanel
              sm={sm}
              trivia={trivia}
              isEnded={isEnded}
              isMyTurn={isMyTurn}
              activeName={activeSeatName}
              winnerName={winnerSummary?.seatIndex === sm.mySeatIndex ? 'You' : winnerSummary?.displayName ?? 'Winner'}
              rematchLabel={!room.isHost && myRematchVoted ? 'Ready' : 'Rematch'}
              selectedReward={selectedRewardCard}
              onSelectReward={(card) => {
                playCardDraw(settings.soundEnabled);
                setSelectedRewardId((prev) => (prev === card.athleteId ? null : card.athleteId));
              }}
              onSameQuestion={() => {
                playCardDraw(settings.soundEnabled);
                sendWs({ type: 'TRIVIA_CHOOSE_SAME_QUESTION' });
              }}
              onDifficulty={(difficulty) => {
                playCardDraw(settings.soundEnabled);
                sendWs({ type: 'TRIVIA_SELECT_DIFFICULTY', difficulty });
              }}
              onHint={() => {
                playCardDraw(settings.soundEnabled);
                sendWs({ type: 'TRIVIA_USE_HINT' });
              }}
              onHotRush={(on) => {
                playCardDraw(settings.soundEnabled);
                sendWs({ type: 'TRIVIA_SET_HOT_RUSH', on });
              }}
              onAnswer={handleAnswer}
              onSkipReward={() => {
                playCardPlace(settings.soundEnabled);
                sendWs({ type: 'TRIVIA_SKIP_REWARD' });
              }}
              onRematch={() => sendWs({ type: 'REMATCH' })}
              onShowResults={() => setShowVictoryModal(true)}
            />
          </aside>
        </div>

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
