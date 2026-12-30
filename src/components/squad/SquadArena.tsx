import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Brain,
  Check,
  Clock,
  Flame,
  Gavel,
  Lock,
  Maximize2,
  Menu,
  Minimize2,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { SQUAD_CLOCKS_ON } from '../../config/squadConfig';
import { getMysteryStep } from '../../config/mysteryObjectives';
import { MODE_SCORING_RULES } from '../../config/rulesConfig';
import { getShowcaseCards } from '../../data/showcaseCards';
import { isHotTeammate } from '../../engine/squadEngine';
import { useSquadReveal } from '../../hooks/useMatchOpening';
import type { ClientWsMessage, MultiplayerRoomSnapshot } from '../../types/multiplayer';
import type { SquadClientMessage, SquadMatch, SquadPlayer, SquadPowerDef } from '../../types/squad';
import { isBrowserFullscreenSupported } from '../../utils/gameSettings';
import { getSeriesRematchLabel } from '../../utils/series';
import { playCardDiscard, playCardDraw, playCardPlace } from '../../utils/soundFx';
import { ArenaIconButton, ArenaMeter, ArenaPanel } from '../ArenaPanels';
import { MysteryObjectives } from '../MysteryObjectives';
import { WhistleIcon } from '../ArenaVisuals';
import { BidMinimum } from '../AuctionModeArena';
import { DeckCardBack } from '../DeckCardBack';
import { GameViewport } from '../GameViewport';
import { GoldenCoinIcon } from '../GoldenCoinIcon';
import { HotPlayerModal } from '../HotPlayerModal';
import { HotRushButton } from '../HotRushButton';
import { HotRushOverlay } from '../HotRushOverlay';
import { MatchResults, type MatchResultRow } from '../MatchResults';
import { PlayerTradingCard, SpecialHeroCard } from '../PlayerTradingCard';
import { SnatchButton } from '../SnatchButton';
import { SnatchOverlay } from '../SnatchOverlay';
import { ShieldButton } from '../ShieldButton';
import { ShieldOverlay } from '../ShieldOverlay';
import { PowerFlipButton } from '../PowerFlipButton';
import { PowerFlipOverlay } from '../PowerFlipOverlay';
import { PowerCardFace } from '../PowerTradingCard';
import { SquadRulesPage } from '../SquadRulesPage';
import { TransferRouletteButton } from '../TransferRouletteButton';
import { TriviaPanel } from '../TriviaPanel';
import { Button } from '../ui';
import { SquadBiddingPanel } from './SquadBiddingPanel';
import { SquadLineup } from './SquadLineup';
import { SquadPlayerPicker } from './SquadPlayerPicker';
import { SquadPowerModal, SquadPowerTray } from './SquadPowerCards';
import { SquadRoulette } from './SquadRoulette';
import { SquadCard, squadPositions, type SquadSport } from './squadSport';

const TEXT = 'text-[clamp(12px,calc(1.02*var(--vw)),17px)]';
const GOLD_TO_REVEAL = MODE_SCORING_RULES.MYSTERY.goldPlusToReveal;
const MODE_NAMES: Record<SquadMatch['mode'], string> = { MYSTERY: 'Mystery', AUCTION: 'Auction', TRIVIA: 'Trivia' };

const MODE_KEYS = { MYSTERY: 'mystery', AUCTION: 'auction', TRIVIA: 'trivia' } as const;
/** The homepage's cards, for what each rank is worth */
const SAMPLE_RANKS = ['Bronze card', 'Silver card', 'Gold card', 'Elite card', 'Legend card'];

export interface SquadArenaProps {
  sport: SquadSport;
  room: MultiplayerRoomSnapshot;
  match: SquadMatch;
  wsConnected: boolean;
  serverError: string | null;
  soundEnabled: boolean;
  fullscreen: boolean;
  onDismissError: () => void;
  onSendAction: (msg: ClientWsMessage) => void;
  onToggleFullscreen: () => void;
  onOpenMenu: () => void;
  onLeaveRoom: () => void;
  /** The room menu, drawn over the arena */
  children?: React.ReactNode;
}

/** An NBA or NFL match on the arena that soccer and cricket use, with that sport's court or field in the middle. */
export const SquadArena: React.FC<SquadArenaProps> = ({
  sport,
  room,
  match,
  wsConnected,
  serverError,
  soundEnabled,
  fullscreen,
  onDismissError,
  onSendAction,
  onToggleFullscreen,
  onOpenMenu,
  onLeaveRoom,
  children,
}) => {
  const { Surface, rules, slotById } = sport;
  // Every match opens with its rules, then the squad is dealt and turned over
  const rankSamples = useMemo(() => {
    const cards = getShowcaseCards(rules.name === 'NBA' ? 'nba' : 'nfl');
    return SAMPLE_RANKS.flatMap((label) =>
      cards
        .filter(({ tierLabel }) => tierLabel === label)
        .map(({ card, kit }) => <PlayerTradingCard card={card} kit={kit} disableInspect />)
    );
  }, [rules]);
  const [introOpen, setIntroOpen] = useState(match.status === 'PLAYING');
  const revealing = useSquadReveal(introOpen);
  const [toast, setToast] = useState<string | null>(null);
  const [openPowerId, setOpenPowerId] = useState<string | null>(null);
  const [tradePowerId, setTradePowerId] = useState<string | null>(null);
  const [legend, setLegend] = useState<SquadPlayer | null>(null);
  const [roulettePick, setRoulettePick] = useState<SquadPlayer | null>(null);
  const [rouletteMinimized, setRouletteMinimized] = useState(false);
  const [marketOpen, setMarketOpen] = useState(false);
  const [marketDirectBuyOnly, setMarketDirectBuyOnly] = useState(false);
  const [snatchOpen, setSnatchOpen] = useState(false);
  const [shieldOpen, setShieldOpen] = useState(false);
  const [powerFlipOpen, setPowerFlipOpen] = useState(false);
  const [rewardId, setRewardId] = useState<string | null>(null);
  const [showHotPlayer, setShowHotPlayer] = useState(false);
  const [showResults, setShowResults] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const { mysteryState: mystery, auctionState: auction, triviaState: trivia = null, myScore, mySeatIndex: me } = match;
  const lot = auction?.activeLot ?? null;
  const isEnded = match.status === 'ENDED';
  const tradePower = rules.powerCards.find((power) => power.id === tradePowerId) ?? null;
  const snatch = mystery?.snatch;

  const act = useCallback((msg: SquadClientMessage) => onSendAction(msg), [onSendAction]);

  const lotExpiresAt = lot?.phase === 'BIDDING' ? lot.bidTurnExpiresAt : null;
  useEffect(() => {
    if (lotExpiresAt === null) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [lotExpiresAt]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (!serverError) return;
    setToast(serverError);
    onDismissError();
  }, [serverError, onDismissError]);

  // Show who the Hot Player is at the moment of the reveal
  const wasRevealed = useRef(match.myHotPlayerRevealed);
  useEffect(() => {
    if (match.myHotPlayerRevealed && !wasRevealed.current) {
      playCardPlace(soundEnabled);
      setShowHotPlayer(true);
    }
    wasRevealed.current = match.myHotPlayerRevealed;
  }, [match.myHotPlayerRevealed, soundEnabled]);

  const powerFlipDealtId = mystery?.powerFlip?.card?.player_id ?? null;
  useEffect(() => {
    if (isEnded || powerFlipDealtId) setPowerFlipOpen(false);
  }, [isEnded, powerFlipDealtId]);

  // Tell the manager who lost a player to a Snatch
  const lastSnatch = mystery?.snatch.latestResult ?? null;
  const seenSnatchId = useRef(lastSnatch?.attemptId);
  useEffect(() => {
    if (!lastSnatch || lastSnatch.attemptId === seenSnatchId.current) return;
    seenSnatchId.current = lastSnatch.attemptId;
    const { success, blockedByShield, targetSeatIndex, initiatorName, snatchedPlayer, givenPlayer } = lastSnatch;
    if (blockedByShield && targetSeatIndex === me && snatchedPlayer) {
      setToast(`Your Shield blocked ${initiatorName}'s Snatch on ${snatchedPlayer.player_name}!`);
    } else if (success && targetSeatIndex === me && snatchedPlayer && givenPlayer) {
      setToast(`${initiatorName} snatched ${snatchedPlayer.player_name}. You got ${givenPlayer.player_name}.`);
    }
  }, [lastSnatch, me]);

  // This device's clock can be wrong, so the countdown follows the server's
  const clockOffset = useMemo(() => match.serverNow - Date.now(), [match.serverNow]);
  const turnSeconds =
    lotExpiresAt === null
      ? null
      : Math.max(0, Math.ceil((lotExpiresAt - clockOffset - Math.max(nowMs, Date.now() - 500)) / 1000));

  // The first question waits until every manager has seen their squad
  const kickingOff = !isEnded && trivia?.turnPhase === 'KICKOFF';
  useEffect(() => {
    if (kickingOff && wsConnected && !introOpen && !revealing) onSendAction({ type: 'TRIVIA_READY' });
  }, [kickingOff, wsConnected, introOpen, revealing, onSendAction]);

  const isMyTrivia = !isEnded && Boolean(trivia) && !kickingOff && match.activeSeatIndex === me;
  const rewards = isMyTrivia ? trivia?.privateRewardOptions ?? null : null;
  // A Hot Rush player is given, not chosen, so only the swap is left to do
  const reward = rewards?.find((player) => rewards.length === 1 || player.player_id === rewardId) ?? null;

  const myNomLimit = auction?.nominationsLimit ?? 6;
  const myNomRemaining =
    auction?.myNominationsRemaining ??
    Math.max(0, myNomLimit - (auction?.nominationsUsedBySeat?.[me] ?? 0));
  const isViewerLocked = Boolean(
    match.seatSummaries.find((s) => s.seatIndex === me)?.squadLocked || auction?.lockedSeats?.includes(me)
  );
  const isMyPick = !isEnded && Boolean(auction) && !lot && auction?.nominatorSeatIndex === me;
  // A rival's Hot Rush or Snatch stops the match until they have placed their card
  const busySeat = mystery?.busySeatIndex ?? null;
  const isMyMysteryTurn =
    !isEnded && Boolean(mystery) && match.activeSeatIndex === me && (busySeat === null || busySeat === me);
  const drawn = isMyMysteryTurn ? mystery?.drawnCard ?? null : null;
  const isMyDraw = isMyMysteryTurn && !drawn;
  const canUsePower = ({ category }: SquadPowerDef) =>
    category === 'TRADE' &&
    (trivia
      ? isMyTrivia && (trivia.turnPhase === 'QUESTION_SELECTION' || trivia.turnPhase === 'DIFFICULTY_SELECTION')
      : auction
      ? !isEnded
      : isMyMysteryTurn && !drawn);
  const wonPlayer = lot?.phase === 'ASSIGN_SLOT' && lot.winnerSeatIndex === me ? lot.player : null;
  const isBiddingArena = Boolean(auction) && !isEnded;
  const turnSeat = isEnded || kickingOff
    ? null
    : lot
    ? lot.phase === 'ASSIGN_SLOT'
      ? lot.winnerSeatIndex
      : lot.activeBidderSeatIndex
    : auction
    ? auction.nominatorSeatIndex
    : busySeat ?? match.activeSeatIndex;
  const turnName = match.seatSummaries.find((s) => s.seatIndex === turnSeat)?.displayName ?? 'Rival';

  // A roulette session that the server has closed leaves nothing to place
  const rouletteOptions = auction?.rouletteSessionId ? auction.rouletteOptions : null;
  const signing = rouletteOptions ? roulettePick : null;
  const incoming = isEnded ? null : legend ?? signing ?? wonPlayer ?? drawn ?? reward;

  const hotPlayer = match.myHotPlayerRevealed ? match.myHotPlayer : null;
  const isTeammate = useCallback((player: SquadPlayer) => isHotTeammate(player, hotPlayer), [hotPlayer]);

  const placeIncoming = (slotKey: string) => {
    playCardPlace(soundEnabled);
    if (legend && tradePowerId) {
      act({ type: 'SQUAD_TRADE_LEGEND', powerId: tradePowerId, slotKey, legendId: legend.player_id });
      setLegend(null);
      setTradePowerId(null);
    } else if (signing && auction?.rouletteSessionId) {
      act({
        type: 'SQUAD_ROULETTE_SIGN',
        sessionId: auction.rouletteSessionId,
        playerId: signing.player_id,
        slotKey,
      });
      setRoulettePick(null);
    } else if (wonPlayer) {
      act({ type: 'SQUAD_ASSIGN_LOT', slotKey });
    } else if (drawn) {
      act({ type: 'SQUAD_PLACE_DRAWN', slotKey });
    } else if (reward) {
      onSendAction({ type: 'TRIVIA_SELECT_REWARD_AND_REPLACE', athleteId: reward.player_id, slotKey });
      setRewardId(null);
    }
  };

  const usePower = (powerId: string) => {
    setOpenPowerId(null);
    if (rules.powerCards.find((power) => power.id === powerId)?.category === 'TRADE') {
      setLegend(null);
      setTradePowerId(powerId);
    }
  };

  const playTrivia = (msg: ClientWsMessage) => {
    playCardDraw(soundEnabled);
    onSendAction(msg);
  };

  const nominate = (playerId: string, openingBid: number) => {
    setMarketOpen(false);
    playCardDraw(soundEnabled);
    act({ type: 'SQUAD_NOMINATE', playerId, openingBid });
  };

  const directPurchase = (playerId: string) => {
    setMarketOpen(false);
    playCardPlace(soundEnabled);
    act({ type: 'SQUAD_DIRECT_PURCHASE', playerId });
  };

  const turnLabel = isEnded
    ? 'MATCH ENDED'
    : kickingOff
    ? 'GET READY'
    : isMyTrivia
    ? 'YOUR TURN'
    : lot
    ? lot.phase === 'ASSIGN_SLOT'
      ? `${turnSeat === me ? 'YOU' : turnName} WON`
      : `LIVE BID · ${turnSeat === me ? 'YOUR TURN' : turnName}`
    : isMyPick
    ? 'YOUR TURN · PICK PLAYER'
    : mystery && busySeat !== null && busySeat !== me
    ? `${turnName} IS CHOOSING`
    : drawn
    ? 'TAP A CARD TO SWAP, OR THROW'
    : isMyDraw
    ? 'YOUR TURN · PICK A DECK'
    : `${turnName}'S TURN`;

  const teammates = `${myScore.hotTeammateCount}/${match.requiredHotTeammates}`;
  const goals = [
    { label: 'Points', now: myScore.totalScore, target: match.targetScore, done: myScore.totalScore >= match.targetScore },
    { label: 'Lineup', now: myScore.filledCount, target: rules.slotIds.length, done: myScore.isValidLineup },
    mystery && !match.myHotPlayerRevealed
      ? { label: 'Gold+ cards', now: mystery.goldPlusCount, target: GOLD_TO_REVEAL, done: false }
      : {
          label: 'Teammates',
          now: myScore.hotTeammateCount,
          target: match.requiredHotTeammates,
          done: myScore.hotRequirementMet,
        },
  ];

  const mustPlace = Boolean(drawn && mystery?.pickedFromDiscardId === drawn.player_id);
  const topCard = drawn ?? mystery?.topDiscard ?? null;
  const canPickDiscard = isMyDraw && Boolean(mystery?.topDiscard);
  const discardAction = drawn
    ? mustPlace
      ? undefined
      : () => {
          playCardDiscard(soundEnabled);
          act({ type: 'SQUAD_THROW_DRAWN' });
        }
    : canPickDiscard
    ? () => {
        playCardDraw(soundEnabled);
        act({ type: 'SQUAD_TAKE_DISCARD' });
      }
    : undefined;

  const discarded = auction?.discardMarket[0] ?? null;
  const poolCount = auction?.deckCount ?? 0;

  const myPitchSlots = Object.fromEntries(
    Object.entries(match.mySlots).map(([slotId, player]) => [slotId, player && sport.toTradingCard(player).card])
  );
  const hotCard = match.myHotPlayer ? sport.toTradingCard(match.myHotPlayer) : null;
  const canFinish = myScore.canFinishMatch && !isEnded;
  const mysteryStep = getMysteryStep({
    hotPlayerRevealed: match.myHotPlayerRevealed,
    goldPlusCount: mystery?.goldPlusCount ?? 0,
    hotTeammateCount: myScore.hotTeammateCount,
    finalObjective: mystery?.finalObjective ?? null,
  });
  const myRematchVoted = room.rematchVotes.includes(room.mySeatIndex);

  const buzzer = isEnded ? (
    <div className="h-full grid grid-cols-2 gap-1.5">
      <button
        type="button"
        onClick={() => onSendAction({ type: 'REMATCH' })}
        className={`sb-arena-end-btn text-white ${
          room.isHost || myRematchVoted
            ? 'bg-gradient-to-b from-[#E11D38] to-[#B10E27] hover:brightness-110'
            : 'border border-[#3B82F6]/70 bg-[#0A225A]/90 hover:bg-[#12337E]'
        }`}
      >
        <RotateCcw />
        <span className="truncate">
          {!room.isHost && myRematchVoted
            ? 'Ready'
            : room.series && room.series.bestOf > 1
            ? room.series.status === 'IN_PROGRESS'
              ? 'Next Game'
              : 'New Series'
            : 'Rematch'}
        </span>
      </button>
      <button
        type="button"
        onClick={() => setShowResults(true)}
        className="sb-arena-end-btn bg-[#ECC953] text-slate-950 hover:bg-amber-300"
      >
        <Trophy />
        <span>Results</span>
      </button>
    </div>
  ) : auction ? (
    <div className="h-full grid grid-cols-2 gap-1.5">
      <button
        type="button"
        disabled={
          isViewerLocked ||
          myNomRemaining <= 0 ||
          auction.marketListings.length + auction.discardMarket.length <= 0
        }
        onClick={() => {
          playCardPlace(soundEnabled);
          setMarketDirectBuyOnly(false);
          setMarketOpen(true);
        }}
        title={
          isViewerLocked
            ? 'Squad locked'
            : myNomRemaining <= 0
            ? `All ${myNomLimit} nominations used`
            : 'Nominate a player into the auction queue'
        }
        className={`inline-flex flex-col items-center justify-center gap-0.5 h-full px-2 rounded-xl font-display font-extrabold transition-all shadow-md ${
          isViewerLocked ||
          myNomRemaining <= 0 ||
          auction.marketListings.length + auction.discardMarket.length <= 0
            ? 'border border-white/15 bg-[#06153C] text-slate-400 opacity-60 cursor-not-allowed'
            : 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] border border-sky-300/60 text-white hover:brightness-110 cursor-pointer'
        }`}
      >
        <span className="flex items-center gap-1.5 text-[clamp(11px,calc(1*var(--vw)),16px)] uppercase leading-none">
          <Gavel className="w-[clamp(13px,calc(1.3*var(--vw)),17px)] h-[clamp(13px,calc(1.3*var(--vw)),17px)] shrink-0" />
          <span>Nominate</span>
        </span>
        <span className="font-mono text-[clamp(10px,calc(0.85*var(--vw)),13px)] font-bold text-sky-100 tabular-nums leading-none">
          {myNomRemaining}/{myNomLimit} LEFT
        </span>
      </button>
      <button
        type="button"
        disabled={
          isViewerLocked ||
          auction.directPurchaseUsed ||
          auction.marketListings.length + auction.discardMarket.length <= 0
        }
        onClick={() => {
          playCardPlace(soundEnabled);
          setMarketDirectBuyOnly(true);
          setMarketOpen(true);
        }}
        title={
          auction.directPurchaseUsed
            ? 'Direct Purchase already used this match'
            : 'Sign one player immediately at fixed Direct Buy price (1 per match)'
        }
        className={`inline-flex flex-col items-center justify-center gap-0.5 h-full px-2 rounded-xl font-display font-extrabold transition-all shadow-md ${
          isViewerLocked ||
          auction.directPurchaseUsed ||
          auction.marketListings.length + auction.discardMarket.length <= 0
            ? 'border border-white/15 bg-[#06153C] text-slate-400 opacity-60 cursor-not-allowed'
            : 'bg-gradient-to-b from-emerald-400 to-emerald-600 border border-emerald-200/80 text-slate-950 hover:brightness-105 cursor-pointer'
        }`}
      >
        <span className="flex items-center gap-1.5 text-[clamp(11px,calc(1*var(--vw)),16px)] uppercase leading-none">
          <Zap className="w-[clamp(13px,calc(1.3*var(--vw)),17px)] h-[clamp(13px,calc(1.3*var(--vw)),17px)] shrink-0" />
          <span>Direct Buy</span>
        </span>
        <span className="font-mono text-[clamp(10px,calc(0.85*var(--vw)),13px)] font-bold tabular-nums leading-none">
          {auction.directPurchaseUsed ? 'USED' : '1 LEFT'}
        </span>
      </button>
    </div>
  ) : (
    <button
      type="button"
      disabled={!canFinish}
      onClick={() => {
        playCardPlace(soundEnabled);
        act({ type: 'SQUAD_CALL_FINISH' });
      }}
      title={
        canFinish
          ? 'End the match now and win (+20 PTS)'
          : mystery
          ? `${mysteryStep.title} first`
          : `Needs ${match.targetScore} points and ${match.requiredHotTeammates} Hot Player teammates`
      }
      className={`w-full h-full px-[clamp(6px,calc(0.8*var(--vw)),16px)] rounded-xl font-display flex flex-col items-center justify-center gap-[clamp(1px,calc(0.3*var(--vh)),4px)] transition-all overflow-hidden ${
        canFinish
          ? 'bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#EAB308] hover:brightness-105 text-[#3A2304] cursor-pointer shadow-[0_0_28px_rgba(250,204,21,0.42)]'
          : 'bg-gradient-to-b from-[#A50D26] to-[#7A0A1D] border border-[#FB7185]/50 text-white cursor-not-allowed'
      }`}
    >
      <span className="flex items-center justify-center gap-[clamp(5px,calc(0.55*var(--vw)),8px)]">
        <WhistleIcon
          className="w-[clamp(16px,calc(1.9*var(--vw)),26px)] h-[clamp(12px,calc(1.45*var(--vw)),19px)] shrink-0"
          tone={canFinish ? 'dark' : 'white'}
        />
        <span className="text-[clamp(11px,calc(1.15*var(--vw)),19px)] font-black uppercase tracking-[0.08em] leading-none whitespace-nowrap">
          FINAL WHISTLE
        </span>
      </span>
      <span
        className={`font-mono ${TEXT} font-extrabold uppercase tabular-nums leading-none truncate max-w-full ${
          canFinish ? 'text-[#3A2304]/80' : 'text-[#FFD9DF]'
        }`}
      >
        {canFinish
          ? `CALL NOW · +${MODE_SCORING_RULES.MYSTERY.callerBonus}P`
          : mystery
          ? mysteryStep.shortLabel
          : `${myScore.totalScore}/${match.targetScore} PTS · ${
              match.myHotPlayerRevealed ? `${teammates} TEAMMATES` : `0/${GOLD_TO_REVEAL} GOLD+`
            }`}
      </span>
    </button>
  );

  const resultRows: MatchResultRow[] = (match.revealedSquads ?? [])
    .map((squad) => ({
      seatIndex: squad.seatIndex,
      name: squad.isOut ? `${squad.displayName} · ELIMINATED` : squad.displayName,
      formationCode: '',
      basePoints: squad.score.basePoints,
      teammateBonusPoints: squad.score.teammateBonusPoints,
      powerBonusPts: squad.score.powerBonusPoints,
      netScore: squad.score.totalScore,
    }))
    // The winner first, then by points
    .sort(
      (a, b) =>
        Number(b.seatIndex === match.winnerSeatIndex) - Number(a.seatIndex === match.winnerSeatIndex) || b.netScore - a.netScore
    );

  const arenaClass = trivia ? 'sb-auction-arena--pick trv-arena' : !auction ? '' : isBiddingArena ? 'sb-auction-arena--bid' : 'sb-auction-arena--pick';
  const rightClass = mystery
    ? isEnded
      ? ''
      : 'sb-auction-right--rush'
    : isEnded
    ? ''
    : isBiddingArena
    ? rouletteOptions
      ? 'sb-auction-right--signing'
      : ''
    : 'sb-auction-right--roulette';

  return (
    <GameViewport
      backdropImage={sport.backdrop}
      themeMode="stadium"
      responsive
      onExitToMenu={onLeaveRoom}
      exitLabel="Leave Match"
    >
      <div className={`sb-auction-arena ${arenaClass} relative text-slate-100`}>
        <header className="sb-auction-topbar-wrap relative z-20 min-w-0">
          <div className="sb-auction-topbar rounded-xl bg-gradient-to-r from-[#071844] via-[#09215E] to-[#071844] border border-[#2563EB]/60 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center shadow-[0_8px_24px_rgba(2,10,36,0.55)] relative overflow-hidden">
            <div className="flex items-center gap-[clamp(6px,calc(0.55*var(--vw)),10px)] min-w-0">
              <span className="sb-arena-icon inline-flex items-center justify-center rounded-lg bg-[#0A2563] border border-[#3B82F6]/80 text-white shrink-0">
                {auction ? <Gavel /> : trivia ? <Brain /> : <Shield />}
              </span>
              <span className="font-display text-[clamp(11px,calc(1.1*var(--vw)),17px)] font-extrabold tracking-tight truncate leading-none text-white">
                {MODE_NAMES[match.mode]} Mode <span className="text-[#FF3B5C]">/ {rules.name}</span>
              </span>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-[clamp(8px,calc(0.9*var(--vw)),14px)] py-[clamp(2px,calc(0.38*var(--vh)),5px)] rounded-full border font-mono ${TEXT} font-extrabold tracking-wide whitespace-nowrap uppercase max-w-[calc(44*var(--vw))] ${
                turnSeat === me && !isEnded
                  ? 'border-[#F59E0B]/80 bg-[#3A2A06]/90 text-[#FEF3C7]'
                  : 'border-[#3B82F6]/55 bg-[#041132]/90 text-sky-200'
              }`}
            >
              <span className="truncate">{turnLabel}</span>
              {turnSeconds !== null && (
                <span className={`tabular-nums shrink-0 ${turnSeconds <= 5 ? 'text-[#FF8A9B]' : 'text-[#FCD34D]'}`}>
                  {turnSeconds}s
                </span>
              )}
            </span>

            <div className="flex items-center justify-end gap-[clamp(5px,calc(0.5*var(--vw)),8px)] min-w-0">
              {auction && (
                <span
                  title="Your coins"
                  className={`inline-flex items-center gap-1.5 h-[clamp(20px,calc(2.9*var(--vh)),30px)] px-[clamp(7px,calc(0.75*var(--vw)),12px)] rounded-full border border-[#EAB308]/80 bg-[#0A225A] font-mono ${TEXT} font-extrabold text-[#FDE047] tabular-nums leading-none shrink-0`}
                >
                  <GoldenCoinIcon className="w-[1em] h-[1em] shrink-0" />
                  {auction.myCoins.toLocaleString()}
                </span>
              )}
              <span
                title={wsConnected ? 'Live Connection' : 'Reconnecting'}
                className={`sb-arena-icon inline-flex items-center justify-center rounded-full border border-[#3B82F6]/80 bg-[#0A225A] shrink-0 ${
                  wsConnected ? 'text-sky-300' : 'text-amber-300'
                }`}
              >
                {wsConnected ? <Wifi /> : <WifiOff />}
              </span>
              {match.myHotPlayerRevealed && (
                <ArenaIconButton onClick={() => setShowHotPlayer(true)} aria-label="Hot Player" title="Hot Player">
                  <Flame className="text-[#FB923C]" />
                </ArenaIconButton>
              )}
              {isBrowserFullscreenSupported() && (
                <ArenaIconButton
                  data-fullscreen-toggle="true"
                  onClick={onToggleFullscreen}
                  aria-label={fullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  title={fullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                >
                  {fullscreen ? <Minimize2 /> : <Maximize2 />}
                </ArenaIconButton>
              )}
              <ArenaIconButton onClick={onOpenMenu} aria-label="Open Room Menu">
                <Menu />
              </ArenaIconButton>
            </div>
          </div>
        </header>

        <div className="sb-auction-participants-wrap relative z-20 min-w-0">
          <div
            className="sb-auction-participants-bar"
            style={{ gridTemplateColumns: `repeat(${match.seatSummaries.length}, minmax(0, 1fr))` }}
          >
            {match.seatSummaries.map((seat) => (
              <div
                key={seat.seatIndex}
                title={`${seat.displayName}: ${seat.totalScore} points, ${seat.hotTeammateCount} Hot teammates${
                  seat.coins === undefined ? '' : `, ${seat.coins} coins`
                }${seat.isOut ? ', out' : ''}`}
                className={`sb-auction-participant-tab min-w-0 rounded-lg border font-display font-extrabold tracking-wide uppercase flex items-center justify-center gap-1.5 ${
                  seat.seatIndex === turnSeat
                    ? 'border-[#FB7185] bg-gradient-to-r from-[#C8102E] to-[#E11D38] text-white'
                    : seat.isOut
                    ? 'border-rose-400/40 bg-[#1B0A24] text-rose-200/70'
                    : 'border-[#2563EB]/40 bg-[#071948] text-[#DBEAFE]'
                }`}
              >
                <span className="truncate">{seat.displayName}</span>
                <span className="shrink-0 tabular-nums text-[#FDE047]">{seat.isOut ? 'OUT' : seat.totalScore}</span>
              </div>
            ))}
          </div>
        </div>

        {toast && (
          <div
            role="status"
            className="absolute top-[clamp(52px,calc(7.5*var(--vh)),80px)] inset-x-4 z-50 mx-auto w-fit max-w-xl rounded-lg bg-rose-950/95 border border-rose-400/70 px-3.5 py-1.5 text-sm text-rose-100 font-semibold flex items-center gap-2 shadow-lg"
          >
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss"
              className="p-0.5 hover:bg-rose-400/20 rounded cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="sb-auction-grid relative z-10">
          {/* Left: points, goals, Hot Player and teammates */}
          <aside className="sb-auction-left">
            <div className="min-w-0 min-h-[clamp(38px,calc(8.5*var(--vh)),96px)] rounded-xl border border-[#E11D38]/75 bg-gradient-to-br from-[#4A1033] via-[#0B2A70] to-[#071948] px-[clamp(8px,calc(0.75*var(--vw)),12px)] py-[clamp(6px,calc(1*var(--vh)),12px)] flex items-center justify-center overflow-hidden">
              <div className="font-display text-[clamp(22px,calc(2.45*var(--vw)),38px)] font-black text-white tabular-nums leading-none tracking-tight flex items-baseline justify-center gap-1.5 whitespace-nowrap">
                <span>{myScore.totalScore}</span>
                <span className="text-[clamp(12px,calc(1.05*var(--vw)),17px)] font-extrabold tracking-normal text-[#BFDBFE]">
                  points
                </span>
              </div>
            </div>

            {mystery ? (
              <MysteryObjectives step={mysteryStep} finalObjective={mystery.finalObjective} />
            ) : (
              <ArenaPanel
                title="OBJECTIVES"
                meta={`${goals.filter((goal) => goal.done).length}/${goals.length}`}
                bodyClassName="px-[clamp(7px,calc(0.7*var(--vw)),10px)] py-[clamp(5px,calc(0.75*var(--vh)),9px)] space-y-[clamp(5px,calc(0.7*var(--vh)),8px)]"
              >
                {goals.map((goal) => (
                  <ArenaMeter
                    key={goal.label}
                    label={goal.label}
                    done={goal.done}
                    progress={goal.done ? 1 : goal.now / goal.target}
                    value={goal.done ? 'DONE' : `${goal.now}/${goal.target}`}
                  />
                ))}
              </ArenaPanel>
            )}

            <ArenaPanel
              title="HOT PLAYER"
              tone="red"
              className="h-full"
              bodyClassName="p-[clamp(4px,calc(0.6*var(--vh)),8px)] bg-[radial-gradient(circle_at_50%_50%,rgba(251,146,60,0.22)_0%,rgba(220,38,38,0.08)_50%,transparent_78%)] overflow-hidden"
            >
              <div className="sb-auction-card-stage">
                <div className="sb-auction-card-fit-hot hover:scale-[1.03] transition-transform duration-150">
                  {match.myHotPlayerRevealed && hotCard ? (
                    <SpecialHeroCard {...hotCard} fireGlow onClick={() => setShowHotPlayer(true)} />
                  ) : (
                    <DeckCardBack
                      variant="HIDDEN"
                      subtitle="HOT PLAYER"
                      footerText="LOCKED"
                      tooltip={`Collect ${GOLD_TO_REVEAL} Gold, Elite or Legend cards to see who it is`}
                      stackDepth={false}
                    />
                  )}
                </div>
              </div>
            </ArenaPanel>

            <ArenaPanel
              title="HOT TEAMMATES"
              meta={match.myHotPlayerRevealed ? teammates : <Lock aria-label="Locked" className="w-[1em] h-[1em]" />}
              className="h-full"
              bodyClassName={`px-[clamp(7px,calc(0.65*var(--vw)),10px)] py-[clamp(4px,calc(0.5*var(--vh)),6px)] flex flex-col ${TEXT}`}
            >
              {match.myHotPlayerRevealed && myScore.hotTeammateSlotIds.length > 0 ? (
                <div className="sb-auction-thin-scroll flex-1 min-h-0 divide-y divide-white/10 overflow-y-auto pr-0.5">
                  {myScore.hotTeammateSlotIds.map((slotId) => (
                    <div
                      key={slotId}
                      className="flex items-center justify-between gap-1.5 py-[clamp(2.5px,calc(0.42*var(--vh)),5px)] leading-tight text-white"
                    >
                      <span className="truncate font-semibold" title={match.mySlots[slotId]?.player_name}>
                        {match.mySlots[slotId]?.player_name ?? slotById[slotId].label}
                      </span>
                      <Check className="w-3 h-3 text-[#60A5FA] shrink-0" />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="flex-1 min-h-0 flex items-center justify-center text-center px-1 text-[#9FB6E3] leading-snug">
                  {match.myHotPlayerRevealed
                    ? `Need ${match.requiredHotTeammates} ${match.myHotPlayer?.franchise_name ?? 'teammates'}`
                    : `Collect ${GOLD_TO_REVEAL} Gold+ cards`}
                </p>
              )}
            </ArenaPanel>
          </aside>

          {/* Centre: squad and power cards */}
          <section className="sb-auction-center">
            <div
              className={`sb-pitch-stage relative z-10 h-full min-h-0 min-w-0 flex flex-col rounded-t-xl border-[1.5px] border-b-0 overflow-hidden ${
                incoming
                  ? 'border-amber-400 shadow-[0_0_28px_rgba(250,204,21,0.38)]'
                  : 'border-[#2563EB]/75 shadow-[0_12px_36px_rgba(2,10,36,0.75)]'
              }`}
              style={{ backgroundColor: sport.surfaceColor }}
            >
              {incoming && (
                <div className="sb-auction-won-banner relative z-30 shrink-0 min-h-[42px] bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 px-4 py-1.5 flex items-center justify-between gap-3 border-b border-amber-500/60">
                  <span className="flex items-center gap-2 min-w-0 font-display text-[clamp(12px,calc(1.05*var(--vw)),17px)] font-black uppercase tracking-wide">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span className="truncate">Tap a glowing card for {incoming.player_name}</span>
                  </span>
                  {legend || signing ? (
                    <button
                      type="button"
                      onClick={() => {
                        setLegend(null);
                        setRoulettePick(null);
                      }}
                      className="shrink-0 rounded-lg bg-slate-950 px-3 py-1 font-display text-sm font-extrabold text-white cursor-pointer"
                    >
                      Back
                    </button>
                  ) : drawn ? (
                    <span className="font-mono text-xs font-extrabold uppercase whitespace-nowrap shrink-0">
                      {mustPlace ? 'Must swap' : 'Or throw card'}
                    </span>
                  ) : null}
                </div>
              )}
              <div className="relative z-10 flex-1 min-h-0">
                <Surface />
                <SquadLineup
                  sport={sport}
                  slots={match.mySlots}
                  hotTeammateSlotIds={match.myHotPlayerRevealed ? myScore.hotTeammateSlotIds : undefined}
                  shieldedSlotKey={mystery?.shield?.active ? mystery.shield.shieldedSlotKey : null}
                  incomingPlayer={incoming}
                  interactive={!isEnded && !revealing}
                  revealing={revealing}
                  onLineReveal={() => playCardDraw(soundEnabled)}
                  onSwapSlots={(fromSlot, toSlot) => {
                    playCardPlace(soundEnabled);
                    act({ type: 'SQUAD_SWAP_SLOTS', fromSlot, toSlot });
                  }}
                  onPlaceIncoming={placeIncoming}
                  onInvalidAction={setToast}
                />
              </div>
            </div>

            <div className="h-full min-h-0 min-w-0 rounded-b-xl border-[1.5px] border-t border-[#2563EB]/75 border-t-[#2563EB]/45 bg-gradient-to-r from-[#071844] via-[#092058] to-[#071844] shadow-[0_8px_24px_rgba(2,10,36,0.65)] px-[clamp(6px,calc(0.7*var(--vw)),12px)] py-[clamp(4px,calc(0.5*var(--vh)),7px)] flex items-center overflow-hidden">
              <SquadPowerTray sport={sport} statuses={match.myPowerStatuses} canUse={canUsePower} onOpen={setOpenPowerId} />
            </div>
          </section>

          {trivia && (
            <aside className="sb-auction-right trv-right" aria-label="Trivia">
              <TriviaPanel
                trivia={trivia}
                mySeatIndex={me}
                activeSeatIndex={match.activeSeatIndex}
                serverNow={match.serverNow}
                seats={match.seatSummaries.map((seat) => ({
                  seatIndex: seat.seatIndex,
                  points: seat.totalScore,
                  teammates: seat.hotTeammateCount,
                }))}
                pointsTarget={match.targetScore}
                teammatesTarget={match.requiredHotTeammates}
                isMyTurn={!isEnded && match.activeSeatIndex === me}
                revealing={introOpen || revealing}
                hasClock={SQUAD_CLOCKS_ON}
                activeName={match.seatSummaries.find((s) => s.seatIndex === match.activeSeatIndex)?.displayName ?? 'Rival'}
                rewards={
                  rewards?.map((player) => ({
                    id: player.player_id,
                    name: player.player_name,
                    position: squadPositions(player),
                    points: player.base_points,
                    isTeammate: isTeammate(player),
                    card: <SquadCard sport={sport} player={player} isTeammate={isTeammate(player)} />,
                  })) ?? null
                }
                selectedRewardId={reward?.player_id ?? null}
                swapTarget="card"
                onSelectReward={(id) => {
                  playCardDraw(soundEnabled);
                  setRewardId((current) => (current === id ? null : id));
                }}
                onIntercept={() => playTrivia({ type: 'TRIVIA_INTERCEPT' })}
                onPassIntercept={() => onSendAction({ type: 'TRIVIA_PASS_INTERCEPT' })}
                onDoubleChance={() => playTrivia({ type: 'TRIVIA_USE_DOUBLE_CHANCE' })}
                onDifficulty={(difficulty) => playTrivia({ type: 'TRIVIA_SELECT_DIFFICULTY', difficulty })}
                onHint={() => playTrivia({ type: 'TRIVIA_USE_HINT' })}
                onHotRush={(on) => playTrivia({ type: 'TRIVIA_SET_HOT_RUSH', on })}
                onAnswer={(answer) => {
                  playCardPlace(soundEnabled);
                  onSendAction({ type: 'TRIVIA_SUBMIT_ANSWER', answer });
                }}
                onSkipReward={() => {
                  playCardPlace(soundEnabled);
                  onSendAction({ type: 'TRIVIA_SKIP_REWARD' });
                }}
              />
            </aside>
          )}

          {/* Right: Mystery deck and discard */}
          {mystery && (
            <aside className={`sb-auction-right sb-dock-stage ${rightClass}`}>
              {!isEnded && (
                <div className="sb-mystery-ability-row">
                  <HotRushButton
                    hotRush={{
                      myUsed: mystery.hotRush.used,
                      canTrigger: mystery.hotRush.canTrigger,
                      activeEvent: busySeat !== null && busySeat !== me,
                    }}
                    hotPlayerRevealed={match.myHotPlayerRevealed}
                    onTrigger={() => {
                      playCardPlace(soundEnabled);
                      act({ type: 'SQUAD_HOT_RUSH' });
                    }}
                  />
                  <SnatchButton
                    snatch={mystery.snatch}
                    tradeCards={rules.powerCards
                      .filter((power) => power.category === 'TRADE')
                      .map((power) => power.name)
                      .join(' and ')}
                    hotRushActive={busySeat !== null}
                    onOpenOverlay={() => {
                      playCardPlace(soundEnabled);
                      setSnatchOpen(true);
                    }}
                  />
                  {mystery.shield && (
                    <ShieldButton
                      shield={mystery.shield}
                      hotPlayerRevealed={match.myHotPlayerRevealed}
                      hotRushActive={busySeat !== null}
                      onOpenOverlay={() => {
                        playCardPlace(soundEnabled);
                        setShieldOpen(true);
                      }}
                    />
                  )}
                  {mystery.powerFlip && (
                    <PowerFlipButton
                      used={mystery.powerFlip.used}
                      canTrigger={mystery.powerFlip.canTrigger}
                      hasEligiblePower={mystery.powerFlip.eligiblePowerIds.length > 0}
                      hotPlayerRevealed={match.myHotPlayerRevealed}
                      busy={busySeat !== null || Boolean(snatch?.pending)}
                      onOpenOverlay={() => {
                        playCardPlace(soundEnabled);
                        setPowerFlipOpen(true);
                      }}
                    />
                  )}
                </div>
              )}
              <ArenaPanel
                title="PLAYER'S DECK"
                meta={isEnded ? 'ENDED' : isMyDraw ? 'PICK A DECK' : drawn ? 'SWAP OR THROW' : `WAIT · ${turnName}`}
                className="h-full"
                bodyClassName="px-[clamp(5px,calc(0.5*var(--vw)),8px)] py-[clamp(4px,calc(0.45*var(--vh)),7px)] bg-[radial-gradient(circle_at_50%_46%,rgba(251,146,60,0.26)_0%,rgba(37,99,235,0.08)_50%,transparent_76%)] overflow-hidden"
              >
                <div className="sb-auction-card-stage">
                  <div
                    className="sb-mystery-deck-row"
                    data-decks={rules.decks.length}
                    role="group"
                    aria-label="Position Decks"
                  >
                    {rules.decks.map((deck) => {
                      const count = mystery.deckCounts[deck.id] ?? 0;
                      const canDraw = isMyDraw && count > 0;
                      return (
                        <div key={deck.id} className="sb-mystery-deck-card-slot">
                          <DeckCardBack
                            variant={sport.deckVariant}
                            code={deck.shortLabel}
                            subtitle={deck.label.toUpperCase()}
                            count={count}
                            footerText={count === 0 ? 'EMPTY' : isMyDraw ? 'DRAW' : drawn ? 'SWAP' : 'WAIT'}
                            stackDepth={false}
                            interactive={canDraw}
                            glow={canDraw}
                            dimmed={!canDraw}
                            disabled={!canDraw}
                            tooltip={`${deck.label} (${deck.positions.join(', ')}): ${count} cards left`}
                            onClick={() => {
                              playCardDraw(soundEnabled);
                              act({ type: 'SQUAD_DRAW', deckId: deck.id });
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </ArenaPanel>

              <ArenaPanel
                title={drawn ? 'DRAWN CARD' : 'OPEN DISCARD'}
                meta={drawn ? (mustPlace ? 'SWAP ONLY' : 'SWAP / THROW') : canPickDiscard ? 'TAP TO PICK' : undefined}
                tone="red"
                className="sb-open-discard h-full"
                bodyClassName="flex flex-col"
              >
                <div className="sb-auction-card-stage flex-1 min-h-0">
                  <div className="sb-mystery-card-fit-drawn">
                    {topCard ? (
                      <SquadCard
                        sport={sport}
                        player={topCard}
                        isTeammate={isTeammate(topCard)}
                        onClick={drawn ? undefined : discardAction}
                      />
                    ) : (
                      <div className="aspect-[5/7] rounded-xl border-2 border-dashed border-[#3B82F6]/60 bg-[#020A22]/85 grid place-items-center text-center px-2 font-display text-[clamp(12px,calc(1.05*var(--vw)),17px)] font-bold text-sky-100">
                        No card yet
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!discardAction}
                  onClick={discardAction}
                  className={`sb-open-discard-action shrink-0 h-[clamp(34px,calc(6.4*var(--vh)),46px)] rounded-lg font-display text-[clamp(12px,calc(1.05*var(--vw)),16px)] font-black uppercase tracking-wide whitespace-nowrap transition-all ${
                    !discardAction
                      ? 'border border-white/15 bg-white/10 text-white/45 cursor-not-allowed'
                      : drawn
                      ? 'bg-gradient-to-r from-[#DC2626] via-[#E11D38] to-[#BE123C] text-white hover:brightness-110 cursor-pointer'
                      : 'bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#EAB308] text-[#3A2304] hover:brightness-105 cursor-pointer'
                  }`}
                >
                  {mustPlace ? 'MUST SWAP' : drawn ? 'THROW CARD' : 'PICK CARD'}
                </button>
              </ArenaPanel>
              <div className="min-h-0">{buzzer}</div>
            </aside>
          )}

          {/* Right: Auction deck and discard on your turn, live bidding the rest of the time */}
          {auction && (
            <aside className={`sb-auction-right sb-dock-stage ${rightClass}`}>
              {!isEnded && (!isBiddingArena || rouletteOptions) && (
                <TransferRouletteButton
                  transferRoulette={{
                    cost: auction.rouletteCost,
                    myUsed: auction.rouletteUsed,
                    insufficientCoins: auction.myCoins < auction.rouletteCost,
                    poolTooSmall: auction.deckCount < 3,
                    canActivate:
                      !auction.rouletteUsed && auction.myCoins >= auction.rouletteCost && auction.deckCount >= 3,
                    hasActiveSession: Boolean(rouletteOptions),
                  }}
                  onActivate={() => {
                    playCardDraw(soundEnabled);
                    setRouletteMinimized(false);
                    act({ type: 'SQUAD_ROULETTE' });
                  }}
                  onResumeActive={() => {
                    setRoulettePick(null);
                    setRouletteMinimized(false);
                  }}
                />
              )}

              {isBiddingArena ? (
                <SquadBiddingPanel
                  sport={sport}
                  // A new lot starts from its own lowest bid
                  key={lot?.lotId ?? 'next'}
                  match={match}
                  auction={auction}
                  secondsLeft={turnSeconds}
                  expiresAt={lotExpiresAt === null ? null : lotExpiresAt - clockOffset}
                  isTeammate={Boolean(lot && isTeammate(lot.player))}
                  onBid={(amount) => {
                    playCardPlace(soundEnabled);
                    act({ type: 'SQUAD_BID', amount });
                  }}
                  onPass={() => {
                    playCardDiscard(soundEnabled);
                    act({ type: 'SQUAD_PASS' });
                  }}
                />
              ) : (
                <>
                  <ArenaPanel
                    title="PLAYER'S DECK"
                    meta={isEnded ? 'ENDED' : 'YOUR TURN'}
                    className="h-full"
                    bodyClassName="px-[clamp(6px,calc(0.65*var(--vw)),10px)] py-[clamp(4px,calc(0.5*var(--vh)),7px)] bg-[radial-gradient(circle_at_50%_46%,rgba(251,146,60,0.26)_0%,rgba(37,99,235,0.08)_50%,transparent_76%)] overflow-hidden"
                  >
                    <div className="sb-auction-card-stage">
                      <div className="sb-auction-card-fit-pick">
                        <DeckCardBack
                          variant={sport.deckVariant}
                          code="PICK"
                          count={poolCount}
                          subtitle="AUCTION PICK"
                          footerText={poolCount === 0 ? 'EMPTY' : isMyPick ? 'PICK' : 'WAIT'}
                          glow={isMyPick}
                          dimmed={!isMyPick}
                          disabled={!isMyPick}
                          tooltip="Pick a player to auction"
                          onClick={() => setMarketOpen(true)}
                        />
                      </div>
                    </div>
                  </ArenaPanel>

                  <ArenaPanel title="OPEN DISCARD" tone="red" className="h-full" bodyClassName="sb-auction-discard-body">
                    <div className="sb-auction-lot">
                      <div className="sb-auction-lot-card">
                        {discarded ? (
                          <SquadCard sport={sport} player={discarded.player} isTeammate={isTeammate(discarded.player)} />
                        ) : (
                          <div className="sb-auction-lot-empty">No player yet</div>
                        )}
                      </div>
                      <div className="sb-auction-discard-controls">
                        <BidMinimum amount={discarded?.minPrice ?? null} />
                        <button
                          type="button"
                          disabled={!discarded || !isMyPick || auction.myCoins < discarded.minPrice}
                          onClick={() => discarded && nominate(discarded.player.player_id, discarded.minPrice)}
                          className="sb-auction-bid-btn sb-auction-bid-go sb-auction-bid-off"
                        >
                          <Gavel aria-hidden="true" />
                          {discarded ? `BID ${discarded.minPrice}C` : 'BID'}
                        </button>
                      </div>
                    </div>
                  </ArenaPanel>
                </>
              )}
              <div className="sb-auction-whistle h-full min-h-0 min-w-0">{buzzer}</div>
            </aside>
          )}
        </div>

        {marketOpen && !isEnded && !isViewerLocked && auction && (
          <SquadPlayerPicker
            sport={sport}
            title={marketDirectBuyOnly ? 'Direct Purchase (1 per match)' : 'Pick a player to auction'}
            hasTeammates
            headerRight={
              <div className="flex items-center gap-2">
                {!marketDirectBuyOnly && (
                  <span
                    title={`You can nominate up to ${myNomLimit} players during this match`}
                    className={`hidden sm:inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border font-mono text-xs font-extrabold uppercase tracking-wide whitespace-nowrap ${
                      myNomRemaining <= 0
                        ? 'border-white/15 bg-white/5 text-slate-400'
                        : 'border-sky-400/60 bg-sky-500/15 text-sky-100'
                    }`}
                  >
                    <Gavel className="w-3.5 h-3.5 shrink-0" />
                    Noms {myNomRemaining}/{myNomLimit}
                  </span>
                )}
                <span
                  title={
                    auction.directPurchaseUsed
                      ? 'Direct Purchase already used in this match'
                      : 'Direct Purchase (1 per match, skips bidding): Bronze 100C · Silver 200C · Gold 350C · Elite 500C'
                  }
                  className={`hidden sm:inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border font-mono text-xs font-extrabold uppercase tracking-wide whitespace-nowrap ${
                    auction.directPurchaseUsed
                      ? 'border-white/15 bg-white/5 text-slate-400'
                      : 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                  {auction.directPurchaseUsed ? 'Direct Buy Used' : 'Direct Buy · 1 Left'}
                </span>
                <span className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-[#EAB308]/75 bg-[#0A225A] font-mono text-sm font-extrabold text-[#FDE047] tabular-nums">
                  <GoldenCoinIcon className="w-4 h-4" />
                  {auction.myCoins}
                </span>
              </div>
            }
            lists={[
              { id: 'market', label: 'Players', items: auction.marketListings, empty: 'No players are left.' },
              { id: 'discard', label: 'Discard', items: auction.discardMarket, empty: 'Nobody has been discarded yet.' },
            ].map((list) => ({
              ...list,
              items: list.items.map(({ player, minPrice }) => {
                const directPrice = !player.is_legend ? auction.directPurchasePrices[player.rarity] ?? null : null;
                const priceToCheck = marketDirectBuyOnly ? (directPrice ?? Number.POSITIVE_INFINITY) : minPrice;
                return {
                  player,
                  price: marketDirectBuyOnly && directPrice !== null ? directPrice : minPrice,
                  blocked:
                    marketDirectBuyOnly && directPrice === null
                      ? 'Legends are not available for Direct Buy'
                      : priceToCheck > auction.myCoins
                      ? `You need ${priceToCheck} coins`
                      : undefined,
                  isTeammate: isTeammate(player),
                };
              }),
            }))}
            hint={
              marketDirectBuyOnly
                ? auction.directPurchaseUsed
                  ? 'You already used your 1 Direct Purchase.'
                  : 'Pick one available player to sign immediately'
                : myNomRemaining <= 0
                ? 'No nominations remaining — Direct Buy is still available'
                : lot
                ? 'Pick a player to queue next in the auction, or sign one with Direct Buy'
                : 'Pick a player to start the bid or buy directly'
            }
            hideConfirm={marketDirectBuyOnly}
            confirmDisabled={() => myNomRemaining <= 0}
            confirmLabel={(item) =>
              myNomRemaining <= 0
                ? '0 nominations left'
                : lot
                ? `Queue nominate (${item.price}C)`
                : `Start bid (${item.price} coins)`
            }
            secondaryAction={(item) => {
              const directPrice = item && !item.player.is_legend ? auction.directPurchasePrices[item.player.rarity] ?? null : null;
              const canDirectBuy =
                Boolean(item) && !auction.directPurchaseUsed && directPrice !== null && auction.myCoins >= directPrice;
              return (
                <button
                  type="button"
                  disabled={!canDirectBuy}
                  onClick={() => item && canDirectBuy && directPurchase(item.player.player_id)}
                  title={
                    auction.directPurchaseUsed
                      ? 'You already used your 1 Direct Purchase for this match'
                      : !item
                      ? 'Pick a player to use Direct Purchase (1 per match, skips bidding)'
                      : directPrice === null
                      ? 'Legends are not available for Direct Purchase'
                      : auction.myCoins < directPrice
                      ? `Need ${directPrice} coins for Direct Purchase (you have ${auction.myCoins}C)`
                      : `Buy ${item.player.player_name} immediately for ${directPrice} coins (no bidding · 1 per match)`
                  }
                  className={`h-10 px-3.5 sm:px-4 rounded-xl border font-display text-xs sm:text-sm font-black uppercase tracking-wider inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    canDirectBuy
                      ? 'border-emerald-300 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 text-slate-950 shadow-[0_0_18px_rgba(16,185,129,0.45)] hover:brightness-110 cursor-pointer'
                      : 'border-white/15 bg-white/5 text-slate-400 opacity-60 cursor-not-allowed'
                  }`}
                >
                  <Zap className="w-4 h-4 shrink-0" />
                  <span>
                    {auction.directPurchaseUsed
                      ? 'Direct Buy Used'
                      : !item
                      ? 'Direct Buy'
                      : directPrice === null
                      ? 'Direct Buy N/A'
                      : `Direct Buy (${directPrice}C)`}
                  </span>
                </button>
              );
            }}
            onConfirm={(item) => nominate(item.player.player_id, item.price ?? 0)}
            onClose={() => setMarketOpen(false)}
          />
        )}

        {tradePower && !legend && !isEnded && (
          <SquadPlayerPicker
            sport={sport}
            title={`${tradePower.name}: choose a Legend`}
            lists={[
              {
                id: 'legends',
                label: 'Legends',
                items: match.availableLegends.map((player) => ({ player })),
                empty: 'Every Legend has been signed.',
              },
            ]}
            hasRanks={false}
            hint="Every Legend is worth 10 points and counts as a Hot teammate"
            confirmLabel={() => 'Choose who leaves'}
            onConfirm={(item) => setLegend(item.player)}
            onClose={() => setTradePowerId(null)}
          />
        )}

        {rouletteOptions && !roulettePick && !rouletteMinimized && !isEnded && auction && (
          <SquadRoulette
            key={auction.rouletteSessionId}
            sport={sport}
            options={rouletteOptions}
            myCoins={auction.myCoins}
            isTeammate={isTeammate}
            onMinimize={() => setRouletteMinimized(true)}
            onPick={setRoulettePick}
            onSkip={() => {
              playCardDiscard(soundEnabled);
              act({ type: 'SQUAD_ROULETTE_SKIP', sessionId: auction.rouletteSessionId! });
              setRoulettePick(null);
              setRouletteMinimized(false);
            }}
          />
        )}

        {mystery?.hotRush.card && !isEnded && (
          <HotRushOverlay
            event={{
              eventId: mystery.hotRush.card.player_id,
              status: 'DEALT',
              myCard: sport.toTradingCard(mystery.hotRush.card).card,
            }}
            myPitchSlots={myPitchSlots}
            slotKeys={rules.findSlots(match.mySlots, mystery.hotRush.card)}
            image={sport.backdrop}
            onAssignSlot={(_, slotKey) => {
              playCardPlace(soundEnabled);
              act({ type: 'SQUAD_HOT_RUSH_PLACE', slotKey });
            }}
            onRejectCard={() => {
              playCardDiscard(soundEnabled);
              act({ type: 'SQUAD_HOT_RUSH_RETURN' });
            }}
          />
        )}

        {snatch && !isEnded && (snatchOpen || snatch.pending) && (
          <SnatchOverlay
            opponents={match.seatSummaries.filter((seat) => seat.seatIndex !== me)}
            myPitchSlots={myPitchSlots}
            specialCard={hotCard?.card ?? null}
            pending={
              snatch.pending && {
                attemptId: snatch.pending.attemptId,
                targetSeatIndex: snatch.pending.targetSeatIndex,
                targetName: snatch.pending.targetName,
                phase: snatch.pending.phase,
                targetCandidates: snatch.pending.targetCandidates?.map((c) => ({
                  slotKey: c.slotKey,
                  card: sport.toTradingCard(c.player).card,
                })),
                snatchedCard: snatch.pending.snatchedPlayer
                  ? sport.toTradingCard(snatch.pending.snatchedPlayer).card
                  : null,
                slotKeys: snatch.pending.compatibleGiveSlotIds,
                msLeft: snatch.pending.expiresAt && Math.max(0, snatch.pending.expiresAt - match.serverNow),
              }
            }
            myLastResult={
              lastSnatch?.initiatorSeatIndex === me
                ? {
                    ...lastSnatch,
                    snatchedCard: lastSnatch.snatchedPlayer && sport.toTradingCard(lastSnatch.snatchedPlayer).card,
                    givenCard: lastSnatch.givenPlayer && sport.toTradingCard(lastSnatch.givenPlayer).card,
                  }
                : null
            }
            serverError={toast}
            cardRules={{
              isHot: (card) => Boolean(hotPlayer) && card.club === hotPlayer?.franchise_name,
              // The shared card starts at 2 points, where Bronze cards here are worth 1
              points: (card) => (card.points === 2 ? 1 : card.points),
              position: (card) => card.fc27Position,
            }}
            image={sport.backdrop}
            onAttemptSnatch={(targetSeatIndex) => {
              setSnatchOpen(true);
              act({ type: 'SQUAD_SNATCH', targetSeatIndex });
            }}
            onPickTarget={(attemptId, targetSlotKey) => {
              setSnatchOpen(true);
              act({ type: 'SQUAD_SNATCH_PICK_TARGET', attemptId, targetSlotKey });
            }}
            onConfirmSwap={(attemptId, slotKey) => {
              setSnatchOpen(true);
              act({ type: 'SQUAD_SNATCH_SWAP', attemptId, slotKey });
            }}
            onClose={() => setSnatchOpen(false)}
          />
        )}

        {mystery?.shield && !isEnded && shieldOpen && (
          <ShieldOverlay
            candidates={Object.entries(match.mySlots)
              .filter(
                (entry): entry is [string, SquadPlayer] =>
                  entry[1] !== null &&
                  !entry[1].is_legend &&
                  isHotTeammate(entry[1], hotPlayer)
              )
              .map(([slotKey, player]) => ({
                slotKey,
                card: sport.toTradingCard(player).card,
                label: slotById[slotKey]?.shortLabel ?? slotKey,
              }))}
            image={sport.backdrop}
            serverError={toast}
            onConfirmShield={(slotKey) => {
              playCardPlace(soundEnabled);
              act({ type: 'SQUAD_SHIELD_SET', slotKey });
              setShieldOpen(false);
            }}
            onClose={() => setShieldOpen(false)}
          />
        )}

        {mystery?.powerFlip && !isEnded && (powerFlipOpen || mystery.powerFlip.card) && (
          <PowerFlipOverlay
            choices={mystery.powerFlip.eligiblePowerIds.map((pid) => {
              const def = rules.powerCards.find((p) => p.id === pid);
              const isBonus = def?.category === 'BONUS';
              return {
                powerId: pid,
                title: def?.name ?? pid,
                categoryLabel: isBonus ? 'Bonus Power' : 'Trade Power',
                cardNode: (
                  <PowerCardFace
                    title={def?.name ?? pid}
                    {...sport.powerLooks[pid]}
                    runtimeStatus={isBonus ? 'ACTIVE' : 'READY'}
                    chip={isBonus ? `+${def?.bonusPoints ?? 0}` : 'USE'}
                    matchPlayerAspect
                  />
                ),
              };
            })}
            event={
              mystery.powerFlip.card
                ? {
                    eventId: mystery.powerFlip.card.player_id,
                    status: 'DEALT',
                    flippedPowerTitle:
                      rules.powerCards.find((p) => p.id === mystery.powerFlip.powerId)?.name ??
                      mystery.powerFlip.powerId ??
                      'Power Card',
                    myCard: sport.toTradingCard(mystery.powerFlip.card).card,
                  }
                : null
            }
            myPitchSlots={myPitchSlots}
            slotKeys={
              mystery.powerFlip.card
                ? rules.findSlots(match.mySlots, mystery.powerFlip.card)
                : undefined
            }
            image={sport.backdrop}
            serverError={toast}
            onTriggerFlip={(powerId) => {
              playCardPlace(soundEnabled);
              setToast(null);
              act({ type: 'SQUAD_POWER_FLIP', powerId });
            }}
            onAssignSlot={(_, slotKey) => {
              playCardPlace(soundEnabled);
              act({ type: 'SQUAD_POWER_FLIP_PLACE', slotKey });
            }}
            onRejectCard={() => {
              playCardDiscard(soundEnabled);
              act({ type: 'SQUAD_POWER_FLIP_RETURN' });
            }}
            onClosePicker={() => setPowerFlipOpen(false)}
          />
        )}

        {openPowerId &&
          match.myPowerStatuses
            .filter((status) => status.id === openPowerId)
            .map((status) => {
              const def = rules.powerCards.find((power) => power.id === status.id)!;
              return (
                <SquadPowerModal
                  key={status.id}
                  sport={sport}
                  def={def}
                  status={status}
                  canUse={canUsePower(def)}
                  onUse={() => usePower(status.id)}
                  onClose={() => setOpenPowerId(null)}
                />
              );
            })}

        {showHotPlayer && match.myHotPlayerRevealed && hotCard && !isEnded && (
          <HotPlayerModal
            {...hotCard}
            teammates={myScore.hotTeammateCount}
            note={`Reach ${match.targetScore} points too, ${trivia ? 'before anyone else, to win' : 'then blow the final whistle'}.`}
            onClose={() => setShowHotPlayer(false)}
          />
        )}

        {isEnded && showResults && resultRows.length > 0 && (
          <MatchResults
            rows={resultRows}
            mySeatIndex={me}
            winnerSeatIndex={match.winnerSeatIndex ?? resultRows[0].seatIndex}
            youWon={(match.winnerSeatIndex ?? resultRows[0].seatIndex) === me}
            isPracticeMode={false}
            fourLines={false}
            finishLabel={match.finishReason ?? 'Match complete'}
            rematchLabel={getSeriesRematchLabel(room)}
            leaveLabel={room.isHost ? 'Back to Lobby' : 'Leave Room'}
            series={room.series}
            seriesSeats={room.seats}
            onRematch={() => onSendAction({ type: 'REMATCH' })}
            onLeave={() => (room.isHost ? onSendAction({ type: 'RETURN_TO_LOBBY' }) : onLeaveRoom())}
            backdrop={sport.backdrop}
            inspectLabel={`Inspect ${sport.surfaceName}`}
            renderSquad={(row) => {
              const squad = match.revealedSquads?.find((s) => s.seatIndex === row.seatIndex);
              return (
                <section className="sb-ft-pitch" aria-label={`${row.name}'s squad`}>
                  <Surface />
                  {squad && (
                    <SquadLineup
                  sport={sport}
                      key={row.seatIndex}
                      slots={squad.slots}
                      hotTeammateSlotIds={squad.score.hotTeammateSlotIds}
                      interactive={false}
                    />
                  )}
                </section>
              );
            }}
          />
        )}

        {introOpen && !isEnded && (
          <SquadRulesPage
            mode={MODE_KEYS[match.mode]}
            league={rules.name}
            targetPoints={match.targetScore}
            squadSport={{ image: sport.backdrop, samples: rankSamples, hasClock: SQUAD_CLOCKS_ON }}
            onKickoff={() => {
              playCardPlace(soundEnabled);
              setIntroOpen(false);
            }}
          />
        )}

        {children}
      </div>
    </GameViewport>
  );
};
