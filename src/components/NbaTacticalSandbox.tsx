import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Crown,
  EyeOff,
  Flame,
  Home,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Star,
  Trophy,
  User,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import {
  NBA_GAME_MODES,
  NBA_POSITIONS,
  NBA_POSITION_LABELS,
  NbaBotManager,
  NbaGameModeId,
  NbaGamePhase,
  NbaPlayerCard,
  NbaPosition,
  NbaStartingFiveSlots,
} from '../types/nba2k';
import {
  NBA_2K_SEED_PLAYERS,
  dealInitialNbaMatch,
  fetchLiveNba2kPlayers,
  getEffectiveNbaCardPoints,
  getModeLegendsPool,
  optimizeFiveCardCourtPlacement,
  scoreNbaLineup,
} from '../data/nba2kData';
import { NbaDeckCardBack, NbaJerseyTradingCard } from './NbaJerseyCard';
import { NbaPowerTradingCard } from './NbaPowerTradingCard';
import { playCardDiscard, playCardDraw, playCardPlace, playGameUpChime } from '../utils/soundFx';
import {
  isBrowserFullscreenActive,
  isBrowserFullscreenSupported,
  subscribeBrowserFullscreen,
  tryEnterBrowserFullscreen,
  tryExitBrowserFullscreen,
} from '../utils/gameSettings';
import { CanvasInspectToggleButton, GameViewport } from './GameViewport';
import { StadiumBackdropLayer } from './StadiumBackdropLayer';

interface NbaTacticalSandboxProps {
  initialPracticeMode?: boolean;
  onBackToSports: () => void;
  onReturnHome: () => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
  onToggleSound: () => void;
  soundEnabled?: boolean;
  autoFullscreen?: boolean;
}

const RED_BLUE_COURT_BG = '/src/assets/images/nba_red_blue_court_1797063210498.jpg';
const MIN_FINISH_TURN = 2;

function getSlotsList(slots: NbaStartingFiveSlots): NbaPlayerCard[] {
  return NBA_POSITIONS.map((p) => slots[p]).filter((c): c is NbaPlayerCard => c !== null);
}

function buildBotsForMode(
  mode: NbaGameModeId,
  slotsBySeat: Record<number, NbaStartingFiveSlots>
): NbaBotManager[] {
  const names =
    mode === 'EAST'
      ? [
          { id: 'bot-1', name: 'Boston GM', teamFocus: 'Boston Celtics', seatIndex: 1 },
          { id: 'bot-2', name: 'Knicks GM', teamFocus: 'New York Knicks', seatIndex: 2 },
          { id: 'bot-3', name: 'Bucks GM', teamFocus: 'Milwaukee Bucks', seatIndex: 3 },
        ]
      : mode === 'WEST'
      ? [
          { id: 'bot-1', name: 'Lakers GM', teamFocus: 'Los Angeles Lakers', seatIndex: 1 },
          { id: 'bot-2', name: 'Warriors GM', teamFocus: 'Golden State Warriors', seatIndex: 2 },
          { id: 'bot-3', name: 'Nuggets GM', teamFocus: 'Denver Nuggets', seatIndex: 3 },
        ]
      : [
          { id: 'bot-1', name: 'Celtics GM', teamFocus: 'Boston Celtics', seatIndex: 1 },
          { id: 'bot-2', name: 'Lakers GM', teamFocus: 'Los Angeles Lakers', seatIndex: 2 },
          { id: 'bot-3', name: 'Thunder GM', teamFocus: 'Oklahoma City Thunder', seatIndex: 3 },
        ];

  return names.map((meta) => ({
    ...meta,
    slots: slotsBySeat[meta.seatIndex] ?? { PG: null, SG: null, SF: null, PF: null, C: null },
    usedTeammatePower: false,
    usedChemistryPower: false,
    usedConferencePower: false,
    usedEliteMaxPower: false,
    usedAllStarPower: false,
    usedLegendTeams: [],
    powerBonusPts: 0,
  }));
}

export const NbaTacticalSandbox: React.FC<NbaTacticalSandboxProps> = ({
  initialPracticeMode = false,
  onBackToSports,
  onReturnHome,
  onOpenProfile,
  onOpenSettings,
  onToggleSound,
  soundEnabled = true,
  autoFullscreen = true,
}) => {
  const [screen, setScreen] = useState<'MODE_SELECT' | 'PLAYING'>('MODE_SELECT');
  const [selectedMode, setSelectedMode] = useState<NbaGameModeId>('REGULAR');
  const [sourcePool, setSourcePool] = useState<NbaPlayerCard[]>(NBA_2K_SEED_PLAYERS);
  const [isFullscreenUi, setIsFullscreenUi] = useState<boolean>(true);
  const [showPracticeTipModal, setShowPracticeTipModal] = useState<boolean>(false);

  const [deck, setDeck] = useState<NbaPlayerCard[]>([]);
  const [discardPile, setDiscardPile] = useState<NbaPlayerCard[]>([]);
  const [featuredPlayer, setFeaturedPlayer] = useState<NbaPlayerCard | null>(null);
  const [mySlots, setMySlots] = useState<NbaStartingFiveSlots>({
    PG: null,
    SG: null,
    SF: null,
    PF: null,
    C: null,
  });
  const [bots, setBots] = useState<NbaBotManager[]>([]);

  const [drawnCard, setDrawnCard] = useState<NbaPlayerCard | null>(null);
  const [pickedFromDiscardId, setPickedFromDiscardId] = useState<string | null>(null);
  const [selectedRearrangePos, setSelectedRearrangePos] = useState<NbaPosition | null>(null);

  const [turnNumber, setTurnNumber] = useState<number>(1);
  const [phase, setPhase] = useState<NbaGamePhase>('DRAW');
  const [activeBotIndex, setActiveBotIndex] = useState<number | null>(null);
  const [callerSeat, setCallerSeat] = useState<number | null>(null);
  const [inspectedSeatIndex, setInspectedSeatIndex] = useState<number>(0);

  // User Power Card States
  const [usedTeammatePower, setUsedTeammatePower] = useState<boolean>(false);
  const [usedChemistryPower, setUsedChemistryPower] = useState<boolean>(false);
  const [usedConferencePower, setUsedConferencePower] = useState<boolean>(false);
  const [usedEliteMaxPower, setUsedEliteMaxPower] = useState<boolean>(false);
  const [usedAllStarPower, setUsedAllStarPower] = useState<boolean>(false);
  const [usedLegendTeams, setUsedLegendTeams] = useState<string[]>([]);
  const [powerBonusPts, setPowerBonusPts] = useState<number>(0);

  // Modals & Notifications
  const [showVictoryModal, setShowVictoryModal] = useState<boolean>(false);
  const [showFeaturedModal, setShowFeaturedModal] = useState<boolean>(false);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);
  const [legendModalStep, setLegendModalStep] = useState<'CLOSED' | 'PICK_LEGEND' | 'PICK_SLOT'>('CLOSED');
  const [legendPosFilter, setLegendPosFilter] = useState<NbaPosition | 'ALL'>('ALL');
  const [pendingLegendCard, setPendingLegendCard] = useState<NbaPlayerCard | null>(null);
  const [turnToast, setTurnToast] = useState<{
    title: string;
    subtitle: string;
    tone: 'gold' | 'sky' | 'emerald' | 'rose';
  } | null>(null);
  const [apiLoading, setApiLoading] = useState<boolean>(false);
  const [browserFs, setBrowserFs] = useState<boolean>(() => isBrowserFullscreenActive());

  const botTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const unsub = subscribeBrowserFullscreen(setBrowserFs);
    return () => {
      unsub();
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isFullscreenUi) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (legendModalStep !== 'CLOSED') {
        setLegendModalStep('CLOSED');
        setPendingLegendCard(null);
      } else if (showFeaturedModal) {
        setShowFeaturedModal(false);
      } else if (showRulesModal) {
        setShowRulesModal(false);
      } else if (showVictoryModal) {
        setShowVictoryModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreenUi, legendModalStep, showFeaturedModal, showRulesModal, showVictoryModal]);

  const handleToggleFullscreen = () => {
    setIsFullscreenUi(true);
    if (isBrowserFullscreenActive()) {
      tryExitBrowserFullscreen(true);
    } else {
      tryEnterBrowserFullscreen(true);
    }
  };

  const handleToggleModeFullscreen = () => {
    if (isBrowserFullscreenActive()) {
      tryExitBrowserFullscreen(true);
    } else {
      tryEnterBrowserFullscreen(true);
    }
  };

  const showToast = (
    title: string,
    subtitle: string,
    tone: 'gold' | 'sky' | 'emerald' | 'rose' = 'emerald'
  ) => {
    setTurnToast({ title, subtitle, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setTurnToast(null), 2600);
  };

  const startNewMatch = (mode: NbaGameModeId, poolToUse: NbaPlayerCard[] = sourcePool) => {
    if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    const dealt = dealInitialNbaMatch(mode, poolToUse, 4);

    setSelectedMode(mode);
    setDeck(dealt.remainingDeck);
    setDiscardPile([dealt.seedDiscard]);
    setFeaturedPlayer(dealt.featuredPlayer);
    setMySlots(dealt.slotsBySeat[0]);
    setBots(buildBotsForMode(mode, dealt.slotsBySeat));

    setDrawnCard(null);
    setPickedFromDiscardId(null);
    setSelectedRearrangePos(null);
    setTurnNumber(1);
    setPhase('DRAW');
    setActiveBotIndex(null);
    setCallerSeat(null);
    setInspectedSeatIndex(0);

    setUsedTeammatePower(false);
    setUsedChemistryPower(false);
    setUsedConferencePower(false);
    setUsedEliteMaxPower(false);
    setUsedAllStarPower(false);
    setUsedLegendTeams([]);
    setPowerBonusPts(0);

    setShowVictoryModal(false);
    setLegendModalStep('CLOSED');
    setPendingLegendCard(null);
    setShowFeaturedModal(true);
    if (initialPracticeMode) {
      setShowPracticeTipModal(true);
    }
    setIsFullscreenUi(true);
    if (autoFullscreen) {
      tryEnterBrowserFullscreen();
    }
    setScreen('PLAYING');
    playCardPlace(soundEnabled);
    showToast(
      `Featured Star · ${dealt.featuredPlayer.name}`,
      `All ${dealt.featuredPlayer.team} players earn 2X points!`,
      'gold'
    );
  };

  const isEnded = phase === 'ENDED_BUZZER_BEATER' || phase === 'ENDED_EMPTY_DECK';
  const topDiscard = discardPile.length > 0 ? discardPile[discardPile.length - 1] : null;
  const activeModeConfig = NBA_GAME_MODES.find((m) => m.id === selectedMode) ?? NBA_GAME_MODES[0];

  const myScore = useMemo(
    () =>
      scoreNbaLineup(mySlots, {
        mode: selectedMode,
        featuredPlayer,
        powerBonusPts,
        usedTeammatePower,
        usedChemistryPower,
        usedConferencePower,
        usedEliteMaxPower,
        usedAllStarPower,
        usedLegendTeams,
        isCaller: callerSeat === 0,
        endedByBuzzerBeater: phase === 'ENDED_BUZZER_BEATER',
      }),
    [
      mySlots,
      selectedMode,
      featuredPlayer,
      powerBonusPts,
      usedTeammatePower,
      usedChemistryPower,
      usedConferencePower,
      usedEliteMaxPower,
      usedAllStarPower,
      usedLegendTeams,
      callerSeat,
      phase,
    ]
  );

  // Inspected seat (only allowed to view opponent cards AFTER match ends; opponents remain hidden during play!)
  const inspectedBot =
    isEnded && inspectedSeatIndex > 0
      ? bots.find((b) => b.seatIndex === inspectedSeatIndex) ?? null
      : null;

  const displayedSlots = inspectedBot ? inspectedBot.slots : mySlots;
  const displayedOwnerName = inspectedBot ? inspectedBot.name : 'Your Starting 5';
  const displayedScore = useMemo(() => {
    if (!inspectedBot) return myScore;
    return scoreNbaLineup(inspectedBot.slots, {
      mode: selectedMode,
      featuredPlayer,
      powerBonusPts: inspectedBot.powerBonusPts,
      usedTeammatePower: inspectedBot.usedTeammatePower,
      usedChemistryPower: inspectedBot.usedChemistryPower,
      usedConferencePower: inspectedBot.usedConferencePower,
      usedEliteMaxPower: inspectedBot.usedEliteMaxPower,
      usedAllStarPower: inspectedBot.usedAllStarPower,
      usedLegendTeams: inspectedBot.usedLegendTeams,
      isCaller: callerSeat === inspectedBot.seatIndex,
      endedByBuzzerBeater: phase === 'ENDED_BUZZER_BEATER',
    });
  }, [inspectedBot, myScore, selectedMode, featuredPlayer, callerSeat, phase]);

  // Bot turn sequence — opponents draw 1 card, optimize their 5-card lineup & power cards, discard 1 card (stay at 5 cards!)
  const runBotTurns = (
    startingDeck: NbaPlayerCard[],
    startingDiscard: NbaPlayerCard[],
    startingBots: NbaBotManager[],
    step: number
  ) => {
    if (step >= startingBots.length) {
      setActiveBotIndex(null);
      setPhase('DRAW');
      setTurnNumber((t) => t + 1);
      return;
    }

    setActiveBotIndex(step);
    botTimerRef.current = window.setTimeout(() => {
      const nextDeck = [...startingDeck];
      const nextDiscard = [...startingDiscard];
      const nextBots = startingBots.map((b, idx) =>
        idx === step ? { ...b, slots: { ...b.slots }, usedLegendTeams: [...b.usedLegendTeams] } : b
      );
      const bot = nextBots[step];

      const evaluateCandidateFive = (five: NbaPlayerCard[]): number => {
        const arranged = optimizeFiveCardCourtPlacement(five);
        const sc = scoreNbaLineup(arranged, {
          mode: selectedMode,
          featuredPlayer,
          powerBonusPts: bot.powerBonusPts,
          usedTeammatePower: bot.usedTeammatePower,
          usedChemistryPower: bot.usedChemistryPower,
          usedConferencePower: bot.usedConferencePower,
          usedEliteMaxPower: bot.usedEliteMaxPower,
          usedAllStarPower: bot.usedAllStarPower,
          usedLegendTeams: bot.usedLegendTeams,
        });
        if (sc.hasDuplicates) return -999;
        // Bots strongly prefer legal 5-position lineups, unlocking required Power Cards, and high points
        return (
          sc.totalScore * 3 +
          sc.legalPositionCount * 16 +
          sc.glowingPowerCount * 15 +
          (sc.hasRequiredPowerUnlock ? 28 : 0) +
          sc.unlocks.eliteCount * 4
        );
      };

      const botCards = getSlotsList(bot.slots);
      const currentEval = evaluateCandidateFive(botCards);

      // Decide whether to pick top discard or draw from shared deck
      let drawn: NbaPlayerCard | undefined;
      let tookDiscard = false;
      const topDisc = nextDiscard.length > 0 ? nextDiscard[nextDiscard.length - 1] : null;

      if (
        topDisc &&
        !botCards.some((c) => c.name.trim().toLowerCase() === topDisc.name.trim().toLowerCase())
      ) {
        let bestWithDiscard = -999;
        for (let i = 0; i < botCards.length; i++) {
          const trial = [...botCards];
          trial[i] = topDisc;
          bestWithDiscard = Math.max(bestWithDiscard, evaluateCandidateFive(trial));
        }
        if (bestWithDiscard > currentEval + 8) {
          drawn = nextDiscard.pop();
          tookDiscard = true;
        }
      }

      if (!drawn) {
        if (nextDeck.length === 0) {
          setDeck(nextDeck);
          setDiscardPile(nextDiscard);
          setBots(nextBots);
          setActiveBotIndex(null);
          setPhase('ENDED_EMPTY_DECK');
          setShowVictoryModal(true);
          playGameUpChime(soundEnabled);
          return;
        }
        drawn = nextDeck.pop()!;
      }

      // Choose best swap or throw drawn card so bot ends turn with EXACTLY 5 cards
      let bestIdx = -1;
      let bestScore = tookDiscard ? -999 : currentEval;
      const isDup = botCards.some(
        (c) => c.name.trim().toLowerCase() === drawn!.name.trim().toLowerCase()
      );

      if (!isDup) {
        for (let i = 0; i < botCards.length; i++) {
          const trial = [...botCards];
          trial[i] = drawn;
          const val = evaluateCandidateFive(trial);
          if (val > bestScore) {
            bestScore = val;
            bestIdx = i;
          }
        }
      }

      if (bestIdx !== -1) {
        const replaced = botCards[bestIdx];
        const nextFive = [...botCards];
        nextFive[bestIdx] = drawn;
        bot.slots = optimizeFiveCardCourtPlacement(nextFive);
        nextDiscard.push(replaced);
      } else {
        nextDiscard.push(drawn);
      }

      // Evaluate bot power cards
      const postScore = scoreNbaLineup(bot.slots, {
        mode: selectedMode,
        featuredPlayer,
        powerBonusPts: bot.powerBonusPts,
        usedTeammatePower: bot.usedTeammatePower,
        usedChemistryPower: bot.usedChemistryPower,
        usedConferencePower: bot.usedConferencePower,
        usedEliteMaxPower: bot.usedEliteMaxPower,
        usedAllStarPower: bot.usedAllStarPower,
        usedLegendTeams: bot.usedLegendTeams,
      });

      if (postScore.unlocks.hasTeammateUnlock && !bot.usedTeammatePower) {
        bot.usedTeammatePower = true;
        bot.powerBonusPts += 10;
      }
      if (postScore.unlocks.hasChemistryUnlock && !bot.usedChemistryPower) {
        bot.usedChemistryPower = true;
        bot.powerBonusPts += 20;
      }
      if (selectedMode === 'REGULAR' && postScore.unlocks.hasConferenceUnlock && !bot.usedConferencePower) {
        bot.usedConferencePower = true;
        bot.powerBonusPts += 10;
      }
      if (postScore.unlocks.hasEliteMaxUnlock && !bot.usedEliteMaxPower) {
        bot.usedEliteMaxPower = true;
        bot.powerBonusPts += 10;
      }
      if (selectedMode === 'ALL_STAR' && postScore.unlocks.hasAllStarUnlock && !bot.usedAllStarPower) {
        bot.usedAllStarPower = true;
        bot.powerBonusPts += 10;
      }
      if (postScore.unlocks.unusedLegendTeams.length > 0) {
        const teamToRedeem = postScore.unlocks.unusedLegendTeams[0];
        const currentFive = getSlotsList(bot.slots);
        const ownedNames = new Set(currentFive.map((c) => c.name.trim().toLowerCase()));
        const availableLegend = getModeLegendsPool(selectedMode).find(
          (l) => !ownedNames.has(l.name.trim().toLowerCase())
        );
        if (availableLegend) {
          // Replace lowest effective point non-legend card
          let weakestIdx = -1;
          let lowestPts = 10;
          currentFive.forEach((c, idx) => {
            const eff = getEffectiveNbaCardPoints(c, featuredPlayer).effectivePoints;
            if (c.tier !== 'LEGEND' && eff < lowestPts) {
              lowestPts = eff;
              weakestIdx = idx;
            }
          });
          if (weakestIdx !== -1) {
            bot.usedLegendTeams.push(teamToRedeem);
            nextDiscard.push(currentFive[weakestIdx]);
            currentFive[weakestIdx] = availableLegend;
            bot.slots = optimizeFiveCardCourtPlacement(currentFive);
          }
        }
      }

      // Check if bot calls Final Buzzer with a strong complete lineup + required power card unlocks
      const finalCheck = scoreNbaLineup(bot.slots, {
        mode: selectedMode,
        featuredPlayer,
        powerBonusPts: bot.powerBonusPts,
        usedTeammatePower: bot.usedTeammatePower,
        usedChemistryPower: bot.usedChemistryPower,
        usedConferencePower: bot.usedConferencePower,
        usedEliteMaxPower: bot.usedEliteMaxPower,
        usedAllStarPower: bot.usedAllStarPower,
        usedLegendTeams: bot.usedLegendTeams,
        isCaller: true,
        endedByBuzzerBeater: true,
      });

      if (finalCheck.canFinishGame && ((turnNumber >= 6 && finalCheck.totalScore >= 52) || turnNumber >= 10)) {
        setDeck(nextDeck);
        setDiscardPile(nextDiscard);
        setBots(nextBots);
        setCallerSeat(bot.seatIndex);
        setActiveBotIndex(null);
        setPhase('ENDED_BUZZER_BEATER');
        setShowVictoryModal(true);
        playGameUpChime(soundEnabled);
        showToast('Final Buzzer Called!', `${bot.name} locked their Starting 5!`, 'gold');
        return;
      }

      setDeck(nextDeck);
      setDiscardPile(nextDiscard);
      setBots(nextBots);
      runBotTurns(nextDeck, nextDiscard, nextBots, step + 1);
    }, 380);
  };

  // Draw from shared deck
  const handleDrawFromDeck = () => {
    if (phase !== 'DRAW' || isEnded) return;
    if (deck.length === 0) {
      setPhase('ENDED_EMPTY_DECK');
      setShowVictoryModal(true);
      playGameUpChime(soundEnabled);
      return;
    }

    const nextDeck = [...deck];
    const topCard = nextDeck.pop()!;
    setDeck(nextDeck);
    setDrawnCard(topCard);
    setPickedFromDiscardId(null);
    setSelectedRearrangePos(null);
    setPhase('SWAP_OR_DISCARD');
    playCardDraw(soundEnabled);

    const eff = getEffectiveNbaCardPoints(topCard, featuredPlayer);
    if (eff.isFeatured) {
      showToast('Featured Star Drawn · 2X PTS!', `${topCard.name} (${topCard.team})`, 'gold');
    } else if (eff.isFeaturedTeammate) {
      showToast('2X Featured Teammate Drawn!', `${topCard.name} (${topCard.team})`, 'sky');
    } else if (topCard.tier === 'LEGEND') {
      showToast('Legend Drawn · 10 PTS', `${topCard.name} (${topCard.positions.join('/')})`, 'gold');
    }
  };

  // Pick top card from Open Discard Pile
  const handleTakeDiscard = () => {
    if (phase !== 'DRAW' || !topDiscard || isEnded) return;
    const nextDiscard = discardPile.slice(0, -1);
    setDiscardPile(nextDiscard);
    setDrawnCard(topDiscard);
    setPickedFromDiscardId(topDiscard.id);
    setSelectedRearrangePos(null);
    setPhase('SWAP_OR_DISCARD');
    playCardDraw(soundEnabled);
    showToast('Picked Discarded Card', `Swap ${topDiscard.name} into your 5-man lineup`, 'gold');
  };

  // Throw newly drawn card (disabled if just picked from Discard to prevent ping-pong)
  const handleThrowDrawnCard = () => {
    if (phase !== 'SWAP_OR_DISCARD' || !drawnCard) return;
    if (pickedFromDiscardId === drawnCard.id) {
      showToast('Must Swap Picked Card', 'Cards picked from Discard must replace a lineup card.', 'rose');
      return;
    }

    const nextDiscard = [...discardPile, drawnCard];
    setDiscardPile(nextDiscard);
    setDrawnCard(null);
    setPickedFromDiscardId(null);
    playCardDiscard(soundEnabled);
    setPhase('BOT_TURNS');
    runBotTurns(deck, nextDiscard, bots, 0);
  };

  // Click a court card:
  // - In SWAP_OR_DISCARD: swap drawn card into this slot (auto-arranging positions cleanly) & throw replaced card -> exact 5 cards!
  // - In DRAW: click two cards to manually rearrange positions on court
  const handleCourtSlotClick = (targetPos: NbaPosition) => {
    if (isEnded || inspectedBot) return;

    if (phase === 'SWAP_OR_DISCARD' && drawnCard) {
      const existing = mySlots[targetPos];
      if (!existing) return;

      // Prevent duplicate player in 5-man lineup
      const duplicateElsewhere = NBA_POSITIONS.some(
        (pos) =>
          pos !== targetPos &&
          mySlots[pos] &&
          mySlots[pos]!.name.trim().toLowerCase() === drawnCard.name.trim().toLowerCase()
      );
      if (duplicateElsewhere) {
        showToast('Duplicate Blocked', `${drawnCard.name} is already in your Starting 5.`, 'rose');
        return;
      }

      const rawNextFive = NBA_POSITIONS.map((p) => (p === targetPos ? drawnCard : mySlots[p]!));
      const optimized = optimizeFiveCardCourtPlacement(rawNextFive);
      const nextDiscard = [...discardPile, existing];

      setMySlots(optimized);
      setDiscardPile(nextDiscard);
      setDrawnCard(null);
      setPickedFromDiscardId(null);
      playCardPlace(soundEnabled);
      showToast('Lineup Updated', `${drawnCard.name} replaced ${existing.name}`, 'emerald');

      setPhase('BOT_TURNS');
      runBotTurns(deck, nextDiscard, bots, 0);
      return;
    }

    if (phase === 'DRAW') {
      if (!selectedRearrangePos) {
        setSelectedRearrangePos(targetPos);
        return;
      }
      if (selectedRearrangePos === targetPos) {
        setSelectedRearrangePos(null);
        return;
      }
      const nextSlots = {
        ...mySlots,
        [selectedRearrangePos]: mySlots[targetPos],
        [targetPos]: mySlots[selectedRearrangePos],
      };
      setMySlots(nextSlots);
      setSelectedRearrangePos(null);
      playCardPlace(soundEnabled);
    }
  };

  // Auto-arrange user's 5 cards into optimal legal positions
  const handleAutoArrange = () => {
    if (isEnded || inspectedBot) return;
    const cards = getSlotsList(mySlots);
    setMySlots(optimizeFiveCardCourtPlacement(cards));
    setSelectedRearrangePos(null);
    playCardPlace(soundEnabled);
    showToast('Lineup Arranged', 'Players placed into their best matching court slots.', 'emerald');
  };

  // Activate Power Card 1: Teammate Card (+10 PTS extra for 1+ player from Featured/Special Player's team)
  const handleActivateTeammate = () => {
    if (isEnded || usedTeammatePower || !myScore.unlocks.hasTeammateUnlock) return;
    setUsedTeammatePower(true);
    setPowerBonusPts((p) => p + 10);
    playGameUpChime(soundEnabled);
    showToast(
      'Teammate Card Activated · +10 PTS!',
      `Hot Player team ${featuredPlayer?.team} synergy unlocked`,
      'sky'
    );
  };

  // Activate Power Card 2: Team Chemistry (+20 PTS for 3+ same NBA team)
  const handleActivateChemistry = () => {
    if (isEnded || usedChemistryPower || !myScore.unlocks.hasChemistryUnlock) return;
    setUsedChemistryPower(true);
    setPowerBonusPts((p) => p + 20);
    playGameUpChime(soundEnabled);
    showToast(
      'Team Chemistry Activated · +20 PTS!',
      `3+ ${myScore.unlocks.chemistryTeam} teammates locked in`,
      'gold'
    );
  };

  // Activate Power Card 3: Conference Card (Regular Mode only: +10 PTS extra on top of +12 PTS 4/5 conference synergy)
  const handleActivateConference = () => {
    if (
      isEnded ||
      selectedMode !== 'REGULAR' ||
      usedConferencePower ||
      !myScore.unlocks.hasConferenceUnlock
    ) {
      return;
    }
    setUsedConferencePower(true);
    setPowerBonusPts((p) => p + 10);
    playGameUpChime(soundEnabled);
    showToast(
      'Conference Card Activated · +10 PTS Extra!',
      `${myScore.unlocks.dominantConferenceCount}/5 ${myScore.unlocks.dominantConference} (+12P synergy + 10P card)`,
      'sky'
    );
  };

  // Activate Power Card 4: EliteMax (+10 PTS + waives legal 5-position requirement for 3+ Elite/Legend players)
  const handleActivateEliteMax = () => {
    if (isEnded || usedEliteMaxPower || !myScore.unlocks.hasEliteMaxUnlock) return;
    setUsedEliteMaxPower(true);
    setPowerBonusPts((p) => p + 10);
    playGameUpChime(soundEnabled);
    showToast(
      'EliteMax Activated · +10 PTS!',
      '3+ Elite cards grant +10 PTS & waive the 5-position rule!',
      'gold'
    );
  };

  // Activate Power Card 5 (All-Star Mode): All-Stars Unlock (3+ All-Stars -> unlocks finish + +10 PTS)
  const handleActivateAllStarPower = () => {
    if (
      isEnded ||
      selectedMode !== 'ALL_STAR' ||
      usedAllStarPower ||
      !myScore.unlocks.hasAllStarUnlock
    ) {
      return;
    }
    setUsedAllStarPower(true);
    setPowerBonusPts((p) => p + 10);
    playGameUpChime(soundEnabled);
    showToast(
      'All-Stars Unlocked · +10 PTS!',
      `${myScore.allStarCount} All-Stars locked in — ready to call Final Buzzer!`,
      'gold'
    );
  };

  // Activate Power Card 6: Legendary Card (3+ same team -> trade 1 card for a 10P Retired NBA Legend)
  const handleOpenLegendModal = () => {
    if (isEnded || myScore.unlocks.unusedLegendTeams.length === 0) return;
    setLegendPosFilter('ALL');
    setPendingLegendCard(null);
    setLegendModalStep('PICK_LEGEND');
  };

  const handleConfirmLegendReplace = (slotPos: NbaPosition) => {
    if (!pendingLegendCard || myScore.unlocks.unusedLegendTeams.length === 0) return;
    const replaced = mySlots[slotPos];
    if (!replaced) return;
    const qualifyingTeam = myScore.unlocks.unusedLegendTeams[0];

    const rawNextFive = NBA_POSITIONS.map((p) => (p === slotPos ? pendingLegendCard : mySlots[p]!));
    const optimized = optimizeFiveCardCourtPlacement(rawNextFive);

    setMySlots(optimized);
    setDiscardPile((prev) => [...prev, replaced]);
    setUsedLegendTeams((prev) => [...prev, qualifyingTeam]);
    setLegendModalStep('CLOSED');
    setPendingLegendCard(null);
    playGameUpChime(soundEnabled);
    showToast(
      `Legend Signed · ${pendingLegendCard.name} (10P)`,
      `Redeemed 3+ ${qualifyingTeam} · replaced ${replaced.name}`,
      'gold'
    );
  };

  // Call Final Buzzer (Finish Game)
  const canCallFinalBuzzer =
    myScore.canFinishGame && phase === 'DRAW' && turnNumber >= MIN_FINISH_TURN && !isEnded;

  const handleCallFinalBuzzer = () => {
    if (!canCallFinalBuzzer) return;
    setCallerSeat(0);
    setPhase('ENDED_BUZZER_BEATER');
    setShowVictoryModal(true);
    playGameUpChime(soundEnabled);
    showToast('Final Buzzer!', 'You locked your Starting 5 (+15 PTS Bonus)!', 'gold');
  };

  // Sync live NBA 2K API roster
  const handleLiveApiSync = async () => {
    setApiLoading(true);
    try {
      const liveCards = await fetchLiveNba2kPlayers(78);
      setSourcePool(liveCards);
      startNewMatch(selectedMode, liveCards);
      showToast('NBA 2K Live API Synced', `Loaded ${liveCards.length} players from api.nba2kapi.com`, 'sky');
    } catch {
      showToast('NBA 2K Roster Ready', 'Using preloaded NBA 2K database', 'sky');
    } finally {
      setApiLoading(false);
    }
  };

  // Available Legends for Legendary Power Card Modal
  const ownedNamesLower = new Set(getSlotsList(mySlots).map((c) => c.name.trim().toLowerCase()));
  const availableLegends = useMemo(() => {
    return getModeLegendsPool(selectedMode).filter((l) => {
      if (ownedNamesLower.has(l.name.trim().toLowerCase())) return false;
      if (legendPosFilter === 'ALL') return true;
      return l.positions.includes(legendPosFilter);
    });
  }, [selectedMode, mySlots, legendPosFilter]);

  const renderNbaRulesModal = () =>
    showRulesModal ? (
      <div
        role="dialog"
        aria-modal="true"
        className="sb-modal-backdrop z-50 bg-[#020A22]/85 backdrop-blur-md"
      >
        <StadiumBackdropLayer variant="crimson-blue" imageSrc={RED_BLUE_COURT_BG} opacityClass="opacity-35" />
        <div className="relative z-10 sb-modal-panel-75 rounded-2xl border border-blue-400/40 bg-[#081224]/95 text-white shadow-2xl">
          <div className="shrink-0 flex items-center justify-between border-b border-white/10 px-4 sm:px-5 py-2.5 bg-[#050C18]">
            <div className="font-display text-base sm:text-lg font-extrabold text-white">
              NBA Starting 5 · {activeModeConfig.name} Rules
            </div>
            <button
              type="button"
              onClick={() => setShowRulesModal(false)}
              className="p-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-4 space-y-2.5 text-xs text-slate-300 leading-snug">
            <div>
              <span className="font-bold text-white">Finish Game Requirement:</span> Always finish your turn with 5 cards and a legal PG–SG–SF–PF–C lineup (or active EliteMax).{' '}
              {selectedMode === 'ALL_STAR' ? (
                <span className="font-bold text-amber-300">
                  In All-Star Mode, unlock the All-Stars Card (3+ All-Star players) to finish the game!
                </span>
              ) : (
                <span className="font-bold text-amber-300">
                  In {activeModeConfig.name}, unlock at least 2 glowing Power Cards to finish the game!
                </span>
              )}
            </div>
            <div>
              <span className="font-bold text-amber-300">Rarity Points:</span> Bronze (1P) · Silver (3P) · Gold (5P) · Elite (7P) · Retired Legend Only (10P). Every card displays its EAST/WEST Conference badge.
            </div>
            <div>
              <span className="font-bold text-sky-300">Featured Player 2X:</span> All teammates from the Featured Player&apos;s franchise ({featuredPlayer?.team ?? 'Selected Star'}) double their card points!
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
              <div className="rounded-lg border border-sky-400/30 bg-black/40 p-2">
                <div className="font-bold text-sky-300">Teammate Card (+10 PTS Extra)</div>
                <div>1+ player from the Hot Player&apos;s team → +10 extra points.</div>
              </div>
              <div className="rounded-lg border border-rose-400/30 bg-black/40 p-2">
                <div className="font-bold text-rose-300">Chemistry Card (+20 PTS)</div>
                <div>3+ players from the same NBA team → activate for +20 bonus points.</div>
              </div>
              {selectedMode === 'REGULAR' && (
                <div className="rounded-lg border border-blue-400/30 bg-black/40 p-2">
                  <div className="font-bold text-blue-300">Conference Card (+12P + 10P Extra)</div>
                  <div>4/5 players from same conference → +12P synergy + 10P extra card.</div>
                </div>
              )}
              {selectedMode === 'ALL_STAR' && (
                <div className="rounded-lg border border-amber-400/40 bg-amber-950/30 p-2">
                  <div className="font-bold text-amber-300">All-Stars Card (3+ All-Stars)</div>
                  <div>Hold 3+ All-Stars to unlock finishing All-Star Mode (+10 PTS extra).</div>
                </div>
              )}
              <div className="rounded-lg border border-purple-400/35 bg-purple-950/30 p-2">
                <div className="font-bold text-purple-300">EliteMax Card (+10 PTS + Waive)</div>
                <div>3+ Elite/Legend players → +10 PTS &amp; waives legal position requirement!</div>
              </div>
              <div className="rounded-lg border border-amber-400/30 bg-black/40 p-2">
                <div className="font-bold text-amber-300">Legendary Card (10P Legend)</div>
                <div>3+ players from the same NBA team → trade 1 card for a 10P Retired Legend.</div>
              </div>
            </div>
          </div>

          <div className="shrink-0 px-4 pb-3.5 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => setShowRulesModal(false)}
              className="w-full py-2 rounded-xl bg-white text-slate-950 font-display text-xs font-extrabold hover:bg-slate-100 cursor-pointer"
            >
              Close Rules
            </button>
          </div>
        </div>
      </div>
    ) : null;

  /* ==========================================================================
   * SCREEN 1: NBA 4-MODE SELECTOR (Regular, East, West, All-Star)
   * ========================================================================== */
  if (screen === 'MODE_SELECT') {
    return (
      <div className="relative w-full flex-1 min-h-0 bg-[#0F2142] text-white overflow-hidden flex flex-col">
        {/* Bright Red & Blue Hardwood Backdrop */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src={RED_BLUE_COURT_BG}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-45 brightness-110 saturate-115"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#10295A]/80 via-[#0E2042]/65 to-[#3D0E1B]/75" />
        </div>

        <div className="relative z-10 flex-1 min-h-0 sb-adaptive-scroll p-3 sm:p-4 lg:p-5 flex flex-col justify-between gap-3">
          {/* Header: Top-Left Back + Title, Top-Right Option Bar (No Game Name) */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={onBackToSports}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-white/25 bg-white/10 text-xs font-bold text-white hover:bg-white/20 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <div className="min-w-0">
                <div className="font-mono text-[11px] font-bold tracking-wider text-amber-300 truncate">
                  NBA STARTING 5{initialPracticeMode ? ' · PRACTICE (0 XP)' : ''}
                </div>
                <h1 className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-white truncate">
                  Choose Your NBA Game Mode
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-white/20 bg-slate-950/65 backdrop-blur-md p-1 shrink-0 shadow-lg">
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
                onClick={() => setShowRulesModal(true)}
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
                  onClick={handleToggleModeFullscreen}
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

          {/* 4 Game Mode Cards */}
          <div className="sb-mode-grid-4 my-auto">
            {NBA_GAME_MODES.map((mode) => {
              const isSelected = selectedMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => {
                    setSelectedMode(mode.id);
                    playCardPlace(soundEnabled);
                  }}
                  className={`group relative rounded-2xl border p-3 sm:p-4 text-left transition-all cursor-pointer flex flex-col justify-between gap-2 overflow-hidden ${
                    isSelected
                      ? 'border-amber-400 bg-gradient-to-b from-blue-950/75 via-slate-900/90 to-red-950/65 shadow-[0_0_28px_rgba(251,191,36,0.22)]'
                      : 'border-white/15 bg-black/45 hover:border-white/35 hover:bg-black/60'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base sm:text-lg font-extrabold text-white">
                        {mode.name}
                      </span>
                      {isSelected && <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />}
                    </div>
                    <div className="font-mono text-[11px] font-semibold text-amber-300">
                      {mode.tagline}
                    </div>
                    <p className="text-xs text-slate-300 leading-snug line-clamp-3">{mode.description}</p>
                  </div>

                  <div className="pt-2.5 border-t border-white/10 space-y-0.5 font-mono text-[10.5px]">
                    <div className="text-sky-200">{mode.deckRule}</div>
                    <div className="text-blue-300">{mode.bonusRule}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Rarity Points + Power Cards Preview Strip */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-center shrink-0">
            {/* Left: Rarity Points & Rules Summary */}
            <div className="lg:col-span-6 rounded-xl border border-white/10 bg-black/45 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                <span className="font-display text-xs sm:text-sm font-bold text-white">
                  Card Rarity &amp; Scoring Rules
                </span>
                <span className="font-mono text-[11px] text-amber-300">5 Cards Per Turn</span>
              </div>
              <div className="grid grid-cols-5 gap-2 text-center font-mono">
                {[
                  { name: 'Bronze', pts: '1P', color: 'text-[#F3C7A3]' },
                  { name: 'Silver', pts: '3P', color: 'text-slate-200' },
                  { name: 'Gold', pts: '5P', color: 'text-amber-300' },
                  { name: 'Elite', pts: '7P', color: 'text-purple-300' },
                  { name: 'Legend', pts: '10P', color: 'text-[#FDE047]' },
                ].map((r) => (
                  <div key={r.name} className="rounded-lg border border-white/10 bg-black/40 py-1.5">
                    <div className={`font-display text-[11px] font-bold ${r.color}`}>{r.name}</div>
                    <div className="text-xs sm:text-sm font-black text-white tabular-nums">{r.pts}</div>
                  </div>
                ))}
              </div>
              <div className="text-[11px] text-slate-300 space-y-0.5 leading-snug">
                <div>
                  <span className="font-semibold text-amber-300">Featured Player:</span> Teammates from their franchise earn <span className="font-bold text-white">2X points</span>.
                </div>
                <div>
                  <span className="font-semibold text-sky-300">Retired Legends Only:</span> Legend (10P) cards unlock exclusively via the Legendary Power Card.
                </div>
              </div>
            </div>

            {/* Right: Mode-Specific Collectible NBA Power Cards Showcase */}
            <div className="lg:col-span-6 rounded-xl border border-white/10 bg-black/45 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs sm:text-sm font-bold text-white truncate">
                  {selectedMode === 'REGULAR'
                    ? 'Regular Mode Power Cards (Unlock 2+)'
                    : selectedMode === 'ALL_STAR'
                    ? 'All-Star Mode Power Cards (3+ All-Stars)'
                    : 'Conference Mode Power Cards (Unlock 2+)'}
                </span>
                <span className="font-mono text-[10.5px] text-amber-300 shrink-0">
                  {selectedMode === 'ALL_STAR' ? '3+ All-Stars to finish' : '2+ Power Cards to finish'}
                </span>
              </div>
              <div
                className={`grid gap-1.5 sm:gap-2 ${
                  selectedMode === 'EAST' || selectedMode === 'WEST'
                    ? 'grid-cols-2 min-[380px]:grid-cols-4'
                    : 'grid-cols-3 min-[420px]:grid-cols-5'
                }`}
              >
                {selectedMode === 'ALL_STAR' && (
                  <NbaPowerTradingCard kind="ALL_STAR" state="showcase" statusSublabel="3+ ALL-STARS" />
                )}
                <NbaPowerTradingCard kind="TEAMMATE" state="showcase" statusSublabel="1+ SPECIAL TEAM" />
                <NbaPowerTradingCard kind="CHEMISTRY" state="showcase" statusSublabel="3 SAME TEAM" />
                {selectedMode === 'REGULAR' && (
                  <NbaPowerTradingCard kind="CONFERENCE" state="showcase" statusSublabel="4/5 SAME CONF" />
                )}
                <NbaPowerTradingCard kind="ELITE_MAX" state="showcase" statusSublabel="3+ ELITE · +10" />
                <NbaPowerTradingCard kind="LEGENDARY" state="showcase" statusSublabel="RETIRED 10P" />
              </div>
            </div>
          </div>

          {/* Primary Tip-Off CTA */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-white/10">
            <div className="text-xs text-slate-300">
              Selected: <span className="font-display font-bold text-amber-300">{activeModeConfig.name}</span> · {activeModeConfig.deckRule}
            </div>
            <button
              type="button"
              onClick={() => startNewMatch(selectedMode)}
              className="inline-flex items-center gap-2.5 h-11 px-7 rounded-xl bg-gradient-to-r from-blue-500 via-amber-400 to-red-500 text-slate-950 font-display text-sm sm:text-base font-extrabold hover:brightness-110 transition-all cursor-pointer shadow-xl whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Tip Off {activeModeConfig.name}</span>
            </button>
          </div>
        </div>
        {renderNbaRulesModal()}
      </div>
    );
  }

  /* ==========================================================================
   * SCREEN 2: ACTIVE RED & BLUE BASKETBALL COURT TABLETOP ARENA
   * ========================================================================== */
  const displayedCards = getSlotsList(displayedSlots);
  const rankCounts = [
    {
      label: 'Legend',
      pts: '10P',
      count: displayedCards.filter((c) => c.tier === 'LEGEND').length,
      colorClass: 'text-[#F8E7BE]',
    },
    {
      label: 'Elite',
      pts: '7P',
      count: displayedCards.filter((c) => c.tier === 'ELITE').length,
      colorClass: 'text-purple-300',
    },
    {
      label: 'Gold',
      pts: '5P',
      count: displayedCards.filter((c) => c.tier === 'GOLD').length,
      colorClass: 'text-amber-300',
    },
    {
      label: 'Silver',
      pts: '3P',
      count: displayedCards.filter((c) => c.tier === 'SILVER').length,
      colorClass: 'text-slate-200',
    },
    {
      label: 'Bronze',
      pts: '1P',
      count: displayedCards.filter((c) => c.tier === 'BRONZE').length,
      colorClass: 'text-[#F3C7A3]',
    },
  ];

  const featuredTeammatesOnCourt = featuredPlayer
    ? (
        NBA_POSITIONS.map((pos) => [pos, displayedSlots[pos]] as const).filter(
          ([, c]) => c && c.team === featuredPlayer.team
        ) as [NbaPosition, NbaPlayerCard][]
      )
    : [];

  const canPickDiscard = phase === 'DRAW' && Boolean(topDiscard) && !isEnded;

  // Power card interactive states (any unlocked/ready or activated card glows!)
  const teammateState = usedTeammatePower
    ? 'active'
    : myScore.unlocks.hasTeammateUnlock && !isEnded
    ? 'ready'
    : 'locked';
  const chemistryState = usedChemistryPower
    ? 'active'
    : myScore.unlocks.hasChemistryUnlock && !isEnded
    ? 'ready'
    : 'locked';
  const conferenceState = usedConferencePower
    ? 'active'
    : myScore.unlocks.hasConferenceUnlock && !isEnded
    ? 'ready'
    : 'locked';
  const eliteMaxState = usedEliteMaxPower
    ? 'active'
    : myScore.unlocks.hasEliteMaxUnlock && !isEnded
    ? 'ready'
    : 'locked';
  const allStarPowerState = usedAllStarPower
    ? 'active'
    : myScore.unlocks.hasAllStarUnlock && !isEnded
    ? 'ready'
    : 'locked';
  const legendaryState =
    myScore.unlocks.unusedLegendTeams.length > 0 && !isEnded
      ? 'ready'
      : usedLegendTeams.length > 0
      ? 'active'
      : 'locked';

  // Helper to render one basketball court position slot
  const renderCourtPosition = (pos: NbaPosition) => {
    const card = displayedSlots[pos];
    if (!card) return null;
    const isValidPos = displayedScore.validSlotMap[pos];
    const eff = getEffectiveNbaCardPoints(card, featuredPlayer);
    const isAllStarBoosted = selectedMode === 'ALL_STAR' && card.isAllStar && !card.isClassicLegend;
    const isSwapPhase = !inspectedBot && phase === 'SWAP_OR_DISCARD' && drawnCard !== null;
    const isSelectedForSwap = !inspectedBot && phase === 'DRAW' && selectedRearrangePos === pos;

    return (
      <div
        key={pos}
        className="sb-nba-card flex flex-col items-center gap-1 mx-auto"
      >
        {/* Compact Position Slot Tag */}
        <div
          className={`w-full px-1.5 py-0.5 rounded border text-center font-display text-[10px] font-black tracking-wider flex items-center justify-center gap-1 backdrop-blur-md ${
            isValidPos
              ? 'border-blue-400/55 bg-blue-950/85 text-white'
              : displayedScore.eliteMaxUsed
              ? 'border-purple-400/60 bg-purple-950/85 text-purple-200'
              : 'border-red-500/80 bg-red-950/90 text-red-200'
          }`}
        >
          <span>{pos}</span>
        </div>

        {/* Half-Size Collectible NBA Basketball Jersey Card */}
        <NbaJerseyTradingCard
          card={card}
          courtSize
          isFeatured={eff.isFeatured}
          isFeaturedTeammate={eff.isFeaturedTeammate}
          isAllStarBoosted={isAllStarBoosted}
          highlightSwap={isSwapPhase}
          actionHint={isSwapPhase ? 'SWAP' : undefined}
          isOutOfPosition={!isValidPos && !displayedScore.eliteMaxUsed}
          isSelected={isSelectedForSwap}
          onClick={!isEnded && !inspectedBot ? () => handleCourtSlotClick(pos) : undefined}
        />
      </div>
    );
  };

  return (
    <GameViewport
      backdropImage={RED_BLUE_COURT_BG}
      backdropClass="bg-[#0D2142]"
      onExitToMenu={() => setScreen('MODE_SELECT')}
      exitLabel="Back to Modes"
    >
      <div className="relative w-full h-full flex-1 min-h-0 bg-[#0D2142]/75 text-white flex flex-col overflow-hidden">
        {/* 1. Compact Broadcast Top HUD Bar: Left Status, Right Complete Option Bar */}
        <div className="shrink-0 border-b border-white/15 bg-gradient-to-r from-[#133063] via-[#12264D] to-[#4A1221] px-4 py-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-xs text-slate-200">
            <span className="font-display text-sm font-extrabold text-white whitespace-nowrap">
              {activeModeConfig.name}
            </span>
            <span className="text-white/25" aria-hidden="true">
              ·
            </span>
            <span className="font-mono font-semibold text-amber-300 tabular-nums whitespace-nowrap">
              Turn {turnNumber}
            </span>
            <span className="text-white/25" aria-hidden="true">
              ·
            </span>
            <span
              className={`font-mono text-[11px] font-semibold whitespace-nowrap ${
                myScore.isLegalLineup || myScore.eliteMaxUsed ? 'text-sky-300' : 'text-rose-300'
              }`}
            >
              {myScore.isLegalLineup
                ? 'Legal 5/5'
                : myScore.eliteMaxUsed
                ? 'EliteMax Pos Waived'
                : `${myScore.legalPositionCount}/5 Legal`}
            </span>
            <span className="text-white/25" aria-hidden="true">
              ·
            </span>
            <span
              className={`font-mono text-[11px] font-semibold whitespace-nowrap ${
                myScore.hasRequiredPowerUnlock ? 'text-amber-300' : 'text-rose-300'
              }`}
            >
              {selectedMode === 'ALL_STAR'
                ? myScore.hasRequiredPowerUnlock
                  ? `All-Stars (${myScore.allStarCount}/3★)`
                  : `All-Stars ${myScore.allStarCount}/3★`
                : myScore.hasRequiredPowerUnlock
                ? `${myScore.glowingPowerCount} Powers`
                : `Powers ${myScore.glowingPowerCount}/2`}
            </span>
          </div>

          {/* Unified Top-Right Game Option Bar */}
          <div className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-slate-950/60 backdrop-blur-md p-1 shadow-lg shrink-0">
            <CanvasInspectToggleButton />
            <button
              type="button"
              onClick={handleAutoArrange}
              disabled={isEnded || Boolean(inspectedBot)}
              title="Automatically place your 5 cards into their best matching PG/SG/SF/PF/C slots"
              className="inline-flex items-center gap-1 h-8 px-2.5 text-[11px] font-semibold rounded-lg border border-blue-400/35 bg-blue-500/15 text-blue-200 hover:bg-blue-500/25 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Auto-Fit 5</span>
            </button>

            <button
              type="button"
              onClick={handleLiveApiSync}
              disabled={apiLoading || isEnded}
              title="Sync Live 2K Roster"
              className="inline-flex items-center gap-1 h-8 px-2.5 text-[11px] font-semibold rounded-lg border border-sky-400/35 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${apiLoading ? 'animate-spin' : ''}`} />
              <span>{apiLoading ? 'Syncing...' : 'Live API'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenProfile}
              title="Manager Profile & XP"
              className="inline-flex items-center gap-1 h-8 px-2.5 text-[11px] font-semibold rounded-lg border border-amber-300/35 bg-amber-400/10 text-amber-100 hover:bg-amber-400/20 cursor-pointer whitespace-nowrap shrink-0"
            >
              <User className="w-3.5 h-3.5 text-amber-300" />
              <span>Profile</span>
            </button>

            <button
              type="button"
              onClick={() => setShowRulesModal(true)}
              title="Official Rulebook"
              className="inline-flex items-center gap-1 h-8 px-2.5 text-[11px] font-semibold rounded-lg border border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 cursor-pointer whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Rulebook</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              title="Game Settings"
              className="inline-flex items-center gap-1 h-8 px-2.5 text-[11px] font-semibold rounded-lg border border-sky-300/35 bg-sky-500/15 text-sky-100 hover:bg-sky-500/25 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Settings</span>
            </button>

            <button
              type="button"
              onClick={() => startNewMatch(selectedMode)}
              title="Rematch with same mode"
              className="inline-flex items-center gap-1 h-8 px-2.5 text-[11px] font-bold rounded-lg border border-[#E11D38]/55 bg-[#C8102E]/30 text-red-100 hover:bg-[#C8102E]/45 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Rematch</span>
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              title={soundEnabled ? 'Mute Sound Effects' : 'Unmute Sound Effects'}
              aria-label={soundEnabled ? 'Mute Sound Effects' : 'Unmute Sound Effects'}
              className={`inline-flex items-center gap-1 h-8 px-2 text-[11px] font-semibold rounded-lg border cursor-pointer whitespace-nowrap shrink-0 ${
                soundEnabled
                  ? 'border-white/20 bg-white/10 text-blue-200 hover:bg-white/20'
                  : 'border-white/15 bg-black/30 text-slate-400 hover:bg-white/10'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>

            {isBrowserFullscreenSupported() && (
              <button
                type="button"
                onClick={handleToggleFullscreen}
                aria-label={browserFs ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                title={browserFs ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                className="inline-flex items-center gap-1 h-8 px-2.5 text-[11px] font-semibold rounded-lg border border-blue-400/40 bg-blue-600/20 text-blue-200 hover:bg-blue-600/30 cursor-pointer whitespace-nowrap shrink-0"
              >
                {browserFs ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
                <span>{browserFs ? 'Exit' : 'Fullscreen'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onReturnHome}
              title="Return to Home"
              className="inline-flex items-center gap-1 h-8 px-2.5 text-[11px] font-semibold rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>
          </div>
        </div>

      {/* 2. 4-Player Seat Strip (Opponents' Cards Stay HIDDEN During Play, Reveal After Final Buzzer) */}
      <div className="shrink-0 border-b border-white/15 bg-[#10264C] px-2 sm:px-3 py-1">
        <div className="flex items-center gap-1.5 sb-scroll-strip">
          <button
            type="button"
            disabled={!isEnded}
            onClick={() => isEnded && setInspectedSeatIndex(0)}
            className={`rounded-lg border px-2.5 py-1 flex items-center justify-between gap-2 text-left transition-colors shrink-0 ${
              isEnded
                ? inspectedSeatIndex === 0
                  ? 'border-amber-400 bg-amber-950/50 cursor-pointer'
                  : 'border-white/20 bg-slate-900/45 hover:border-white/40 cursor-pointer'
                : phase === 'DRAW' || phase === 'SWAP_OR_DISCARD'
                ? 'border-blue-400 bg-blue-900/65 cursor-default'
                : 'border-white/15 bg-slate-900/40 cursor-default'
            }`}
          >
            <div className="min-w-0 flex items-center gap-2">
              <span className="text-xs font-bold text-white whitespace-nowrap">You (Starting 5)</span>
              <span className="font-mono text-[11px] font-bold text-amber-300 tabular-nums shrink-0">
                {myScore.totalScore}P
              </span>
            </div>
            <span className="font-mono text-[10px] font-bold text-sky-300 shrink-0">
              {phase === 'DRAW' && 'DRAW'}
              {phase === 'SWAP_OR_DISCARD' && 'SWAP / THROW'}
              {phase === 'BOT_TURNS' && 'WAIT'}
              {isEnded && (inspectedSeatIndex === 0 ? 'VIEWING' : 'VIEW 5')}
            </span>
          </button>

          {bots.map((bot, idx) => {
            const isBotTurn = phase === 'BOT_TURNS' && activeBotIndex === idx;
            const isInspected = isEnded && inspectedSeatIndex === bot.seatIndex;
            const bScore = isEnded
              ? scoreNbaLineup(bot.slots, {
                  mode: selectedMode,
                  featuredPlayer,
                  powerBonusPts: bot.powerBonusPts,
                  usedTeammatePower: bot.usedTeammatePower,
                  usedChemistryPower: bot.usedChemistryPower,
                  usedConferencePower: bot.usedConferencePower,
                  usedEliteMaxPower: bot.usedEliteMaxPower,
                  usedAllStarPower: bot.usedAllStarPower,
                  usedLegendTeams: bot.usedLegendTeams,
                  isCaller: callerSeat === bot.seatIndex,
                  endedByBuzzerBeater: phase === 'ENDED_BUZZER_BEATER',
                })
              : null;

            return (
              <button
                key={bot.id}
                type="button"
                disabled={!isEnded}
                onClick={() => isEnded && setInspectedSeatIndex(bot.seatIndex)}
                className={`rounded-lg border px-2.5 py-1 flex items-center justify-between gap-2 text-left transition-colors shrink-0 ${
                  isInspected
                    ? 'border-amber-400 bg-amber-950/50 cursor-pointer'
                    : isEnded
                    ? 'border-white/20 bg-slate-900/45 hover:border-white/40 cursor-pointer'
                    : isBotTurn
                    ? 'border-red-400 bg-red-900/55 cursor-default'
                    : 'border-white/15 bg-slate-900/40 cursor-default'
                }`}
              >
                <span className="text-xs font-semibold text-white whitespace-nowrap">{bot.name}</span>
                {isEnded && bScore ? (
                  <span className="font-mono text-[11px] font-bold text-amber-300 tabular-nums shrink-0">
                    {isInspected ? `VIEWING · ${bScore.totalScore}P` : `VIEW · ${bScore.totalScore}P`}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-300 shrink-0">
                    <EyeOff className="w-3 h-3 text-slate-300" />
                    <span>{isBotTurn ? 'PLAYING...' : '5 HIDDEN'}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Main Arena: Red & Blue Basketball Court Overlay (Left 8 Cols) + Command Dock (Right 4 Cols) */}
      <div className="sb-arena-workspace">
        {/* LEFT: RED & BLUE BASKETBALL COURT OVERLAY */}
        <div className="sb-nba-court-stage lg:col-span-8 relative lg:h-full p-2 sm:p-2.5 overflow-hidden border-b lg:border-b-0 lg:border-r border-sky-300/25 bg-[#0F244D] flex flex-col justify-between">
          {/* Authentic Red & Blue Championship Basketball Court Surface */}
          <img
            src={RED_BLUE_COURT_BG}
            alt="Red and blue championship basketball court"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center brightness-[0.98] contrast-[1.05]"
          />
          {/* Balanced Red & Blue Broadcast Edge Vignette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0C2559]/45 via-transparent to-[#4F0E1F]/40"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/20 via-transparent to-slate-950/30"
          />

          {/* Turn Toast */}
          {turnToast && (
            <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-30 max-w-[92%]">
              <div
                className={`rounded-xl border px-3.5 sm:px-4 py-1.5 shadow-xl backdrop-blur-md text-center ${
                  turnToast.tone === 'gold'
                    ? 'border-amber-300/65 bg-amber-950/90 text-amber-100'
                    : turnToast.tone === 'sky'
                    ? 'border-sky-300/65 bg-sky-950/90 text-sky-100'
                    : turnToast.tone === 'rose'
                    ? 'border-rose-400/65 bg-rose-950/90 text-rose-100'
                    : 'border-blue-400/65 bg-[#051438]/95 text-blue-100'
                }`}
              >
                <div className="font-display text-xs font-bold">{turnToast.title}</div>
                <div className="text-[10px] opacity-90">{turnToast.subtitle}</div>
              </div>
            </div>
          )}

          {/* Top-Left In-Court HUD: Fixed 1920x1080 Floating Left Rail */}
          <div className="absolute top-3 left-3 z-20 flex flex-col gap-2 w-[238px]">
            {/* Score Plaque */}
            <div className="rounded-xl bg-[#061128]/85 backdrop-blur-md border border-blue-400/35 px-3 py-2 shadow-lg space-y-1">
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-display text-xs font-bold text-white truncate">
                  {displayedOwnerName}
                </span>
                <span className="font-mono text-[10px] text-sky-300 font-semibold shrink-0">
                  5/5
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-1.5">
                <span className="font-mono text-[10px] text-slate-300 uppercase tracking-wider">
                  Score
                </span>
                <span className="font-display text-xl font-extrabold text-amber-300 tabular-nums leading-none">
                  {displayedScore.totalScore}
                  <span className="ml-0.5 font-mono text-[10px] text-amber-200 font-bold">PTS</span>
                </span>
              </div>
              {displayedScore.featuredMultiplierBonus > 0 && (
                <div className="font-mono text-[9.5px] text-sky-300 tabular-nums">
                  +{displayedScore.featuredMultiplierBonus}P featured 2X
                </div>
              )}
              {displayedScore.allStarModeBonus > 0 && (
                <div className="font-mono text-[9.5px] text-amber-300 tabular-nums">
                  +{displayedScore.allStarModeBonus}P All-Star ({displayedScore.allStarCount})
                </div>
              )}
              {displayedScore.conferenceSynergyBonus > 0 && (
                <div className="font-mono text-[9.5px] text-blue-300 tabular-nums">
                  +{displayedScore.conferenceSynergyBonus}P conf 4/5 synergy
                </div>
              )}
              {displayedScore.powerCardBonus > 0 && (
                <div className="font-mono text-[9.5px] text-sky-300 tabular-nums">
                  +{displayedScore.powerCardBonus}P power cards
                </div>
              )}
              {inspectedBot && (
                <button
                  type="button"
                  onClick={() => setInspectedSeatIndex(0)}
                  className="font-mono text-[10px] text-amber-300 hover:text-amber-200 underline underline-offset-4 cursor-pointer block pt-0.5"
                >
                  Back to My 5
                </button>
              )}
            </div>

            {/* Rarity Rank Counts List */}
            <div className="rounded-xl bg-black/60 backdrop-blur-md border border-white/15 px-3 py-2 shadow-lg space-y-1">
              <div className="flex items-center justify-between border-b border-white/10 pb-1 font-mono text-[9.5px] text-slate-300">
                <span className="font-semibold tracking-wider uppercase">Card Ranks</span>
                <span className="tabular-nums text-sky-300 font-bold">
                  {displayedScore.legalPositionCount}/5 Legal
                </span>
              </div>
              <div className="grid grid-cols-1 gap-y-0.5">
                {rankCounts.map((row) => (
                  <div
                    key={row.label}
                    className={`flex items-center justify-between gap-1.5 text-[11px] leading-snug ${
                      row.count > 0 ? 'opacity-100' : 'opacity-45'
                    }`}
                  >
                    <div className="flex items-center gap-1 min-w-0">
                      <span className={`font-display font-bold truncate ${row.colorClass}`}>
                        {row.label}
                      </span>
                      <span className="font-mono text-[9px] text-slate-400">
                        {row.pts}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-white tabular-nums shrink-0">
                      {row.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Featured Teammates (2X PTS) List */}
            <div className="rounded-xl bg-[#260710]/80 backdrop-blur-md border border-red-400/35 px-3 py-2 shadow-lg space-y-1">
              <div className="flex items-center justify-between gap-1 border-b border-white/10 pb-1 font-mono text-[9.5px] text-amber-200">
                <span className="font-semibold tracking-wider uppercase truncate">
                  2X Teammates
                </span>
                <span className="tabular-nums font-bold text-sky-300 shrink-0">
                  {featuredTeammatesOnCourt.length}
                </span>
              </div>
              {featuredPlayer && (
                <button
                  type="button"
                  onClick={() => setShowFeaturedModal(true)}
                  className="w-full text-left font-mono text-[9.5px] text-rose-200 hover:text-amber-200 truncate border-b border-white/10 pb-1 cursor-pointer"
                >
                  {featuredPlayer.team}
                </button>
              )}
              <div className="space-y-0.5 max-h-[86px] overflow-y-auto">
                {featuredTeammatesOnCourt.length > 0 ? (
                  featuredTeammatesOnCourt.map(([pos, card]) => {
                    const eff = getEffectiveNbaCardPoints(card, featuredPlayer);
                    return (
                      <div
                        key={pos}
                        className="flex items-center justify-between gap-1.5 text-[10.5px] leading-snug"
                      >
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="font-mono text-[9px] font-bold text-amber-300 shrink-0">
                            {pos}
                          </span>
                          <span className="truncate font-medium text-white">{card.name}</span>
                        </div>
                        <span className="font-mono text-[9.5px] font-bold text-sky-300 tabular-nums shrink-0">
                          {eff.effectivePoints}P
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <div className="text-[10px] text-slate-300/75 italic">
                    Draft {featuredPlayer?.team} for 2X
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Top-Right Glowing Featured Player Card Spotlight (Always Visible Inside 1920x1080 Canvas) */}
          {featuredPlayer && (
            <div className="flex flex-col items-center gap-1 absolute top-3 right-3 z-20 sb-special-card">
              <div className="font-mono text-[8.5px] font-extrabold tracking-wider text-amber-300 bg-black/75 border border-amber-400/50 px-1.5 py-0.5 rounded uppercase whitespace-nowrap">
                Featured · 2X
              </div>
              <NbaJerseyTradingCard
                card={featuredPlayer}
                courtSize
                isFeatured
                isAllStarBoosted={selectedMode === 'ALL_STAR' && featuredPlayer.isAllStar}
                onClick={() => setShowFeaturedModal(true)}
              />
            </div>
          )}

          {/* Spatial 5-Position Half-Court Lineup — Locked 1920x1080 Coordinates */}
          <div className="sb-nba-court-grid relative z-10 flex-1 w-full">
            {/* Point Guard (PG) — Dead Center at Top of the 3-Point Arc */}
            <div className="absolute left-1/2 top-[19%] -translate-x-1/2 -translate-y-1/2">
              {renderCourtPosition('PG')}
            </div>

            {/* Small Forward (SF) — Left Red 3-Point Wing */}
            <div className="absolute left-[31%] top-[48%] -translate-x-1/2 -translate-y-1/2">
              {renderCourtPosition('SF')}
            </div>

            {/* Shooting Guard (SG) — Right Red 3-Point Wing */}
            <div className="absolute left-[69%] top-[48%] -translate-x-1/2 -translate-y-1/2">
              {renderCourtPosition('SG')}
            </div>

            {/* Power Forward (PF) — Left Royal Blue Painted Key */}
            <div className="absolute left-[40%] top-[78%] -translate-x-1/2 -translate-y-1/2">
              {renderCourtPosition('PF')}
            </div>

            {/* Center (C) — Right Royal Blue Painted Key */}
            <div className="absolute left-[60%] top-[78%] -translate-x-1/2 -translate-y-1/2">
              {renderCourtPosition('C')}
            </div>
          </div>

          {/* Subtle Bottom Court Helper Strip */}
          <div className="shrink-0 relative z-10 mt-1 flex items-center justify-between gap-2 px-3 py-1 rounded-lg bg-black/60 backdrop-blur-md border border-white/10 font-mono text-[10.5px] text-slate-200">
            <span>
              {phase === 'SWAP_OR_DISCARD' && drawnCard
                ? `Click any court card to replace with ${drawnCard.name} (${drawnCard.positions.join('/')}), or Throw.`
                : selectedRearrangePos
                ? `Click another position to swap with ${selectedRearrangePos}.`
                : 'Draw from the NBA Deck or pick the glowing Thrown Card. Click two court cards to rearrange.'}
            </span>
            <span className="text-amber-300 font-bold shrink-0">
              {featuredPlayer ? `Featured: ${featuredPlayer.name} (${featuredPlayer.team})` : ''}
            </span>
          </div>
        </div>

        {/* RIGHT: TABLETOP COMMAND DOCK (Arena Spotlight Backdrop + Frosted Broadcast Glass) */}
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
          <div className="relative z-10 space-y-1.5 min-h-0">
            {/* 1. Shared NBA Deck / Drawn Card + Open Thrown Discard Card */}
            <div className="grid grid-cols-2 gap-2">
              {/* Left Card Zone: Shared NBA Deck (in DRAW) or Drawn Card (in SWAP_OR_DISCARD) */}
              <div className="rounded-xl border border-sky-300/30 bg-slate-900/55 backdrop-blur-md p-2 flex flex-col justify-between gap-1.5 shadow-lg">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-mono text-[10px] font-bold text-sky-300 truncate uppercase">
                    {drawnCard ? 'DRAWN CARD' : 'NBA DECK'}
                  </span>
                  {phase === 'SWAP_OR_DISCARD' && drawnCard ? (
                    <button
                      type="button"
                      onClick={handleThrowDrawnCard}
                      disabled={pickedFromDiscardId === drawnCard.id}
                      className={`h-7 px-2.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        pickedFromDiscardId === drawnCard.id
                          ? 'bg-white/10 text-white/40 cursor-not-allowed'
                          : 'bg-rose-600 text-white hover:bg-rose-500'
                      }`}
                    >
                      {pickedFromDiscardId === drawnCard.id ? 'Must Swap' : 'Throw'}
                    </button>
                  ) : (
                    <span className="font-mono text-[10px] text-amber-300 font-bold tabular-nums">
                      {deck.length} left
                    </span>
                  )}
                </div>

                {drawnCard ? (
                  <div className="sb-drawn-card">
                    <NbaJerseyTradingCard
                      card={drawnCard}
                      compact
                      isFeatured={getEffectiveNbaCardPoints(drawnCard, featuredPlayer).isFeatured}
                      isFeaturedTeammate={
                        getEffectiveNbaCardPoints(drawnCard, featuredPlayer).isFeaturedTeammate
                      }
                      isAllStarBoosted={selectedMode === 'ALL_STAR' && drawnCard.isAllStar}
                    />
                  </div>
                ) : (
                  <div className="sb-drawn-card">
                    <NbaDeckCardBack
                      count={deck.length}
                      title="NBA DECK"
                      subtitle={
                        selectedMode === 'EAST'
                          ? 'EAST CONF'
                          : selectedMode === 'WEST'
                          ? 'WEST CONF'
                          : selectedMode === 'ALL_STAR'
                          ? 'ALL-STAR'
                          : 'SHARED DECK'
                      }
                      footerText={phase === 'DRAW' ? 'DRAW CARD' : 'WAIT'}
                      stackDepth
                      interactive={phase === 'DRAW' && !isEnded}
                      disabled={phase !== 'DRAW' || isEnded}
                      dimmed={phase !== 'DRAW' || isEnded}
                      glow={phase === 'DRAW' && !isEnded}
                      tooltip="Draw the top player card from the shared NBA deck"
                      onClick={handleDrawFromDeck}
                    />
                  </div>
                )}
              </div>

              {/* Right Card Zone: Open Thrown / Discard Pile */}
              <div
                className={`rounded-xl border p-2 flex flex-col justify-between gap-1.5 backdrop-blur-md transition-colors shadow-lg ${
                  canPickDiscard
                    ? 'border-amber-300/75 bg-amber-950/35'
                    : 'border-rose-300/25 bg-slate-900/55'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className={`font-mono text-[10px] font-bold truncate uppercase ${
                      canPickDiscard ? 'text-amber-300' : 'text-slate-300'
                    }`}
                  >
                    DISCARD ({discardPile.length})
                  </span>
                  {canPickDiscard && (
                    <button
                      type="button"
                      onClick={handleTakeDiscard}
                      className="h-7 px-2.5 rounded-md bg-amber-400 text-slate-950 text-[11px] font-extrabold hover:bg-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Pick
                    </button>
                  )}
                </div>

                {topDiscard ? (
                  <div className="sb-drawn-card">
                    <NbaJerseyTradingCard
                      card={topDiscard}
                      compact
                      highlightDiscardPick={canPickDiscard}
                      isFeatured={getEffectiveNbaCardPoints(topDiscard, featuredPlayer).isFeatured}
                      isFeaturedTeammate={
                        getEffectiveNbaCardPoints(topDiscard, featuredPlayer).isFeaturedTeammate
                      }
                      isAllStarBoosted={
                        selectedMode === 'ALL_STAR' && topDiscard.isAllStar && !topDiscard.isClassicLegend
                      }
                      onClick={canPickDiscard ? handleTakeDiscard : undefined}
                    />
                  </div>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-xs text-slate-300/70 font-mono">
                    Empty
                  </div>
                )}
              </div>
            </div>

            {/* 2. Mode-Specific Collectible NBA Power Cards */}
            <div className="rounded-xl border border-sky-300/25 bg-slate-900/55 backdrop-blur-md p-2.5 space-y-2 shadow-lg">
              <div className="flex items-center justify-between gap-1 px-0.5">
                <span className="font-display text-xs font-bold text-white">NBA Power Cards</span>
                <span
                  className={`font-mono text-[10px] font-semibold ${
                    myScore.hasRequiredPowerUnlock ? 'text-amber-300' : 'text-rose-300'
                  }`}
                >
                  {selectedMode === 'ALL_STAR'
                    ? myScore.hasRequiredPowerUnlock
                      ? 'All-Stars Unlocked · Ready'
                      : `Need 3+ All-Stars (${myScore.allStarCount}/3)`
                    : myScore.hasRequiredPowerUnlock
                    ? `${myScore.glowingPowerCount} unlocked · Ready`
                    : `Unlock 2+ to finish (${myScore.glowingPowerCount}/2)`}
                </span>
              </div>

              <div
                className={`grid gap-1.5 ${
                  selectedMode === 'EAST' || selectedMode === 'WEST'
                    ? 'grid-cols-2 min-[380px]:grid-cols-4'
                    : 'grid-cols-3 min-[420px]:grid-cols-5'
                }`}
              >
                {selectedMode === 'ALL_STAR' && (
                  <NbaPowerTradingCard
                    kind="ALL_STAR"
                    state={allStarPowerState}
                    statusSublabel={
                      usedAllStarPower
                        ? 'UNLOCKED +10'
                        : myScore.unlocks.hasAllStarUnlock
                        ? '3+ READY'
                        : `${myScore.allStarCount}/3 STARS`
                    }
                    tooltip="All-Stars Card: Hold 3+ All-Star players to unlock finishing All-Star Mode (+10 PTS when activated)."
                    onClick={handleActivateAllStarPower}
                  />
                )}

                <NbaPowerTradingCard
                  kind="TEAMMATE"
                  state={teammateState}
                  statusSublabel={
                    usedTeammatePower
                      ? '+10 ACTIVE'
                      : myScore.unlocks.hasTeammateUnlock
                      ? 'TEAM READY'
                      : '1+ HOT TEAM'
                  }
                  tooltip={`Teammate Card (+10 PTS extra): Hold 1+ player from ${featuredPlayer?.team || 'the Hot Player’s team'}.`}
                  onClick={handleActivateTeammate}
                />

                <NbaPowerTradingCard
                  kind="CHEMISTRY"
                  state={chemistryState}
                  statusSublabel={
                    usedChemistryPower
                      ? '+20 ACTIVE'
                      : myScore.unlocks.hasChemistryUnlock
                      ? '3 TEAM READY'
                      : '3 SAME TEAM'
                  }
                  tooltip="Chemistry Card (+20 PTS): Hold 3+ players from the same NBA team."
                  onClick={handleActivateChemistry}
                />

                {selectedMode === 'REGULAR' && (
                  <NbaPowerTradingCard
                    kind="CONFERENCE"
                    state={conferenceState}
                    statusSublabel={
                      usedConferencePower
                        ? '+10/+12 ON'
                        : `${myScore.unlocks.dominantConferenceCount}/4 CONF`
                    }
                    tooltip="Conference Card (+12 PTS synergy + 10 PTS extra): Hold 4/5 players from the same conference (East or West)."
                    onClick={handleActivateConference}
                  />
                )}

                <NbaPowerTradingCard
                  kind="ELITE_MAX"
                  state={eliteMaxState}
                  statusSublabel={
                    usedEliteMaxPower
                      ? '+10 · WAIVE'
                      : `${myScore.unlocks.eliteCount}/3 ELITE`
                  }
                  tooltip="EliteMax Card (+10 PTS + Waive Positions): Hold 3+ Elite/Legend players for +10 PTS and no legal position requirement!"
                  onClick={handleActivateEliteMax}
                />

                <NbaPowerTradingCard
                  kind="LEGENDARY"
                  state={legendaryState}
                  statusSublabel={
                    myScore.unlocks.unusedLegendTeams.length > 0
                      ? 'READY · 10P'
                      : usedLegendTeams.length > 0
                      ? 'LEGEND ON'
                      : '3 SAME TEAM'
                  }
                  tooltip="Legendary Card (10P Retired Legend): Hold 3+ players from the same NBA team to trade 1 card for a 10P Retired Legend."
                  onClick={handleOpenLegendModal}
                />
              </div>
            </div>
          </div>

          {/* 3. Final Buzzer CTA Button */}
          <div className="relative z-10 space-y-1.5 pt-1">
            {isEnded ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => startNewMatch(selectedMode)}
                  className="h-10 sm:h-11 px-4 rounded-xl bg-gradient-to-b from-[#E11D38] to-[#B10E27] text-white font-display text-xs sm:text-sm font-extrabold hover:brightness-110 cursor-pointer flex items-center justify-center gap-1.5 shadow-lg whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Play Again</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowVictoryModal(true)}
                  className="h-10 sm:h-11 px-4 rounded-xl bg-amber-400 text-slate-950 font-display text-xs sm:text-sm font-extrabold hover:bg-amber-300 cursor-pointer flex items-center justify-center gap-1.5 shadow-lg whitespace-nowrap"
                >
                  <Trophy className="w-4 h-4" />
                  <span>Scoreboard</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={!canCallFinalBuzzer}
                onClick={handleCallFinalBuzzer}
                className={`w-full h-10 sm:h-11 px-4 rounded-xl font-display text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-all whitespace-nowrap ${
                  canCallFinalBuzzer
                    ? 'bg-gradient-to-r from-blue-500 via-amber-400 to-red-500 text-slate-950 shadow-[0_8px_24px_rgba(251,191,36,0.35)] hover:brightness-110 cursor-pointer'
                    : 'bg-white/10 text-white/45 cursor-not-allowed'
                }`}
              >
                {canCallFinalBuzzer ? (
                  <Sparkles className="w-4 h-4 shrink-0" />
                ) : (
                  <Lock className="w-4 h-4 shrink-0" />
                )}
                <span className="truncate">
                  {!myScore.isLegalLineup && !myScore.eliteMaxUsed && !myScore.hasRequiredPowerUnlock
                    ? selectedMode === 'ALL_STAR'
                      ? `Final Buzzer · Need Legal 5/5 + 3 All-Stars (${myScore.allStarCount}/3)`
                      : `Final Buzzer · Need Legal 5/5 + 2 Power Cards (${myScore.glowingPowerCount}/2)`
                    : !myScore.hasRequiredPowerUnlock
                    ? selectedMode === 'ALL_STAR'
                      ? `Final Buzzer · Unlock All-Stars (${myScore.allStarCount}/3 All-Stars)`
                      : `Final Buzzer · Unlock 2 Power Cards (${myScore.glowingPowerCount}/2)`
                    : !myScore.isLegalLineup && !myScore.eliteMaxUsed
                    ? `Final Buzzer · Need Legal 5/5 (${myScore.legalPositionCount}/5) or EliteMax`
                    : turnNumber < MIN_FINISH_TURN
                    ? `Final Buzzer Opens Turn ${MIN_FINISH_TURN}+`
                    : 'Call Final Buzzer (+15 PTS)'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* =====================================================================
       * MODAL 1: LEGENDARY POWER CARD 2-STEP EXCHANGE (Select Legend -> Select Slot)
       * ===================================================================== */}
      {legendModalStep !== 'CLOSED' && (
        <div
          role="dialog"
          aria-modal="true"
          className="sb-modal-backdrop z-50 bg-[#020A22]/85 backdrop-blur-md"
        >
          <StadiumBackdropLayer variant="crimson-blue" imageSrc={RED_BLUE_COURT_BG} opacityClass="opacity-35" />
          <div className="relative z-10 sb-modal-panel-75 rounded-2xl border border-amber-400/50 bg-[#081224]/95 text-white shadow-2xl">
            <div className="shrink-0 flex items-center justify-between border-b border-white/10 px-4 sm:px-5 py-2.5 bg-[#050C18]">
              <div>
                <div className="font-mono text-[10.5px] text-amber-300 font-bold">
                  LEGENDARY POWER CARD · RETIRED NBA LEGENDS ONLY (10 PTS)
                </div>
                <h3 className="font-display text-base sm:text-lg font-extrabold text-white leading-tight">
                  {legendModalStep === 'PICK_LEGEND'
                    ? 'Step 1: Select a Retired NBA Legend (10 PTS)'
                    : `Step 2: Choose Which Card to Replace with ${pendingLegendCard?.name}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLegendModalStep('CLOSED');
                  setPendingLegendCard(null);
                }}
                className="p-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-4">
              {legendModalStep === 'PICK_LEGEND' ? (
                <div className="space-y-3">
                  {/* Position Filter Bar */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['ALL', ...NBA_POSITIONS] as const).map((pos) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => setLegendPosFilter(pos)}
                        className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold cursor-pointer transition-colors ${
                          legendPosFilter === pos
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-white/10 text-slate-200 hover:bg-white/20'
                        }`}
                      >
                        {pos}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                    {availableLegends.map((leg) => (
                      <div key={leg.id} className="max-w-[120px] w-full mx-auto">
                        <NbaJerseyTradingCard
                          card={leg}
                          compact
                          onClick={() => {
                            setPendingLegendCard(leg);
                            setLegendModalStep('PICK_SLOT');
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                    {NBA_POSITIONS.map((pos) => {
                      const card = mySlots[pos];
                      if (!card) return null;
                      return (
                        <div key={pos} className="space-y-1 max-w-[128px] w-full mx-auto">
                          <div className="text-center font-mono text-[10px] text-amber-300 font-bold">
                            Replace {pos}
                          </div>
                          <NbaJerseyTradingCard
                            card={card}
                            courtSize
                            highlightSwap
                            isAllStarBoosted={
                              selectedMode === 'ALL_STAR' && card.isAllStar && !card.isClassicLegend
                            }
                            actionHint="REPLACE"
                            onClick={() => handleConfirmLegendReplace(pos)}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setLegendModalStep('PICK_LEGEND')}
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

      {/* =====================================================================
       * MODAL 2: FEATURED PLAYER SPOTLIGHT
       * ===================================================================== */}
      {showFeaturedModal && featuredPlayer && (
        <div
          role="dialog"
          aria-modal="true"
          className="sb-modal-backdrop z-50 bg-[#020A22]/85 backdrop-blur-md"
        >
          <StadiumBackdropLayer variant="crimson-blue" imageSrc={RED_BLUE_COURT_BG} opacityClass="opacity-35" />
          <div className="relative z-10 sb-modal-panel max-w-sm rounded-2xl border border-amber-400/50 bg-[#081224]/95 text-white p-4 space-y-3 shadow-2xl text-center overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-amber-300">
                <Star className="w-4 h-4 fill-current" />
                <span>FEATURED PLAYER · 2X TEAMMATES</span>
              </div>
              <button
                type="button"
                onClick={() => setShowFeaturedModal(false)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-w-[154px] mx-auto">
              <NbaJerseyTradingCard
                card={featuredPlayer}
                isFeatured
                isAllStarBoosted={selectedMode === 'ALL_STAR' && featuredPlayer.isAllStar}
              />
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Every player from <span className="font-bold text-white">{featuredPlayer.team}</span>{' '}
              (including <span className="font-bold text-amber-300">{featuredPlayer.name}</span>) earns{' '}
              <span className="font-bold text-sky-300">2X card points</span> in your Starting 5!
            </p>
            <button
              type="button"
              onClick={() => setShowFeaturedModal(false)}
              className="w-full py-2 rounded-xl bg-amber-400 text-slate-950 font-display text-xs font-extrabold hover:bg-amber-300 cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
       * MODAL 3: QUICK RULES & POWER CARDS GUIDE
       * ===================================================================== */}
      {renderNbaRulesModal()}

      {/* =====================================================================
       * MODAL 4: CHAMPIONSHIP RESULTS SCOREBOARD (Reveals All Hidden Opponents!)
       * ===================================================================== */}
      {showVictoryModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="sb-modal-backdrop z-50 bg-[#020A22]/85 backdrop-blur-md"
        >
          <StadiumBackdropLayer variant="crimson-blue" imageSrc={RED_BLUE_COURT_BG} opacityClass="opacity-35" />
          <div className="relative z-10 sb-modal-panel max-w-2xl rounded-2xl border border-amber-400/50 bg-[#081224]/95 text-white shadow-2xl">
            <div className="shrink-0 flex items-center justify-between border-b border-white/10 px-4 sm:px-5 py-3 bg-[#050C18]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/50 flex items-center justify-center text-amber-300 shrink-0">
                  <Trophy className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-extrabold text-white leading-tight">
                    Final Buzzer · {activeModeConfig.name}
                  </h3>
                  <p className="text-[11px] text-amber-200">
                    {callerSeat === 0
                      ? 'You called Final Buzzer (+15 PTS Bonus)! Opponents’ Starting 5 lineups are now revealed.'
                      : callerSeat !== null
                      ? `${bots.find((b) => b.seatIndex === callerSeat)?.name} called Final Buzzer! Click any manager on the top bar to view their Starting 5.`
                      : 'Shared deck exhausted — final lineups revealed!'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowVictoryModal(false)}
                className="p-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
              {(() => {
                const allRows = [
                  {
                    seatIndex: 0,
                    name: 'You (Starting 5)',
                    score: myScore,
                  },
                  ...bots.map((b) => ({
                    seatIndex: b.seatIndex,
                    name: b.name,
                    score: scoreNbaLineup(b.slots, {
                      mode: selectedMode,
                      featuredPlayer,
                      powerBonusPts: b.powerBonusPts,
                      usedTeammatePower: b.usedTeammatePower,
                      usedChemistryPower: b.usedChemistryPower,
                      usedConferencePower: b.usedConferencePower,
                      usedEliteMaxPower: b.usedEliteMaxPower,
                      usedAllStarPower: b.usedAllStarPower,
                      usedLegendTeams: b.usedLegendTeams,
                      isCaller: callerSeat === b.seatIndex,
                      endedByBuzzerBeater: phase === 'ENDED_BUZZER_BEATER',
                    }),
                  })),
                ].sort((a, b) => b.score.totalScore - a.score.totalScore);

                return (
                  <div className="rounded-xl border border-white/10 bg-black/45 overflow-x-auto font-mono text-xs">
                    <table className="w-full text-left">
                      <thead className="bg-black/60 text-slate-400 border-b border-white/10">
                        <tr>
                          <th className="p-2.5">Rank &amp; Manager</th>
                          <th className="p-2.5">Lineup</th>
                          <th className="p-2.5">2X / Power</th>
                          <th className="p-2.5 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {allRows.map((row, idx) => (
                          <tr
                            key={row.seatIndex}
                            className={idx === 0 ? 'bg-amber-950/35 font-bold' : ''}
                          >
                            <td className="p-2.5 text-white flex items-center gap-2">
                              {idx === 0 ? (
                                <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                              ) : (
                                <span className="text-slate-400 w-4 text-center">{idx + 1}</span>
                              )}
                              <span>{row.name}</span>
                            </td>
                            <td className="p-2.5 text-slate-300">
                              {row.score.isLegalLineup
                                ? 'Legal 5/5'
                                : row.score.eliteMaxUsed
                                ? 'EliteMax'
                                : `${row.score.legalPositionCount}/5 Pos`}
                            </td>
                            <td className="p-2.5 text-sky-300 tabular-nums">
                              +
                              {row.score.featuredMultiplierBonus +
                                row.score.powerCardBonus +
                                row.score.conferenceSynergyBonus +
                                row.score.allStarModeBonus}
                              P
                            </td>
                            <td className="p-2.5 text-right text-base text-amber-400 font-display font-extrabold tabular-nums">
                              {row.score.totalScore} PTS
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })()}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setShowVictoryModal(false)}
                  className="py-2 px-4 rounded-xl border border-white/20 bg-white/5 text-white font-display text-xs font-bold hover:bg-white/10 cursor-pointer"
                >
                  Inspect Opponents’ Courts
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsFullscreenUi(false);
                      setScreen('MODE_SELECT');
                    }}
                    className="py-2 px-4 rounded-xl border border-white/20 bg-white/10 text-white font-display text-xs font-bold hover:bg-white/20 cursor-pointer"
                  >
                    Change Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => startNewMatch(selectedMode)}
                    className="py-2 px-5 rounded-xl bg-gradient-to-b from-[#E11D38] to-[#B10E27] text-white font-display text-xs font-extrabold hover:brightness-110 cursor-pointer shadow-md"
                  >
                    Play Again
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showPracticeTipModal && initialPracticeMode && !showFeaturedModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Basketball Practice Tutorial"
          className="sb-modal-backdrop z-[72] bg-[#020A22]/85 backdrop-blur-md"
        >
          <StadiumBackdropLayer variant="crimson-blue" imageSrc={RED_BLUE_COURT_BG} opacityClass="opacity-35" />
          <div className="relative z-10 sb-modal-panel max-w-md rounded-2xl border-2 border-sky-400/65 bg-[#081224]/95 text-white shadow-2xl">
            <div className="px-4 py-3 border-b border-white/10 bg-[#050C18] flex items-center justify-between gap-3">
              <div>
                <div className="font-mono text-[10px] font-bold text-sky-300 uppercase">
                  NBA Practice Guide · 0 XP
                </div>
                <h3 className="font-display text-base font-extrabold text-white">
                  How to Play Starting 5
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPracticeTipModal(false)}
                aria-label="Close Tutorial"
                className="w-8 h-8 rounded-lg border border-white/20 bg-white/10 text-white hover:bg-rose-500/80 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2.5 text-xs sm:text-sm text-slate-200 leading-relaxed">
              <p>
                <strong>1. Draw &amp; Swap:</strong> Draw a card or take the open Discard card, then click a court position (PG–C) to swap it in or Throw it.
              </p>
              <p>
                <strong>2. 2X Franchise Teammates:</strong> Players sharing the Featured Star&apos;s team score <strong>2X points</strong>.
              </p>
              <p>
                <strong>3. Power &amp; Buzzer:</strong> Unlock 2+ Power Cards (or 3 All-Stars) and build a legal PG–SG–SF–PF–C lineup to call Final Buzzer!
              </p>
              <button
                type="button"
                onClick={() => setShowPracticeTipModal(false)}
                className="w-full h-10 mt-2 rounded-xl bg-sky-400 text-slate-950 font-display text-sm font-extrabold hover:bg-sky-300 cursor-pointer"
              >
                Got It — Tip Off
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </GameViewport>
  );
};
