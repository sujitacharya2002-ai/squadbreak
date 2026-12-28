import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Coins,
  Crown,
  Dices,
  Flame,
  Gavel,
  Layers,
  Lock,
  LogOut,
  RotateCcw,
  Shuffle,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { NFL11_POWER_CARD_BY_ID, NFL11_SLOT_BY_ID } from '../../data/nfl11Config';
import { findReplaceableSlotIds } from '../../engine/nfl11Engine';
import type { ClientWsMessage, MultiplayerRoomSnapshot } from '../../types/multiplayer';
import type {
  Nfl11MatchSnapshot,
  Nfl11Player,
  Nfl11PowerCardId,
  Nfl11SlotId,
} from '../../types/nfl11';
import { NflFieldLineup } from './NflFieldLineup';
import { NflPlayerCard } from './NflPlayerCard';
import { NflPowerCardBar } from './NflPowerCardBar';

interface NflMultiplayerArenaProps {
  room: MultiplayerRoomSnapshot;
  match: Nfl11MatchSnapshot;
  wsConnected: boolean;
  onSendAction: (msg: ClientWsMessage) => void;
  onLeaveRoom: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const NflMultiplayerArena: React.FC<NflMultiplayerArenaProps> = ({
  room,
  match,
  wsConnected,
  onSendAction,
  onLeaveRoom,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<Nfl11SlotId | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [tradePowerId, setTradePowerId] = useState<'CLUBSIDE' | 'GOLDEN_GRIDIRON' | null>(null);
  const [selectedLegend, setSelectedLegend] = useState<Nfl11Player | null>(null);
  const [legendSearch, setLegendSearch] = useState('');
  const [auctionTab, setAuctionTab] = useState<'MARKET' | 'DISCARD'>('MARKET');
  const [marketSearch, setMarketSearch] = useState('');
  const [selectedRoulettePlayer, setSelectedRoulettePlayer] = useState<Nfl11Player | null>(null);
  const [showSnatchPicker, setShowSnatchPicker] = useState(false);
  const [resultsTab, setResultsTab] = useState<'LEADERBOARD' | 'SQUADS'>('LEADERBOARD');
  const [inspectedSeat, setInspectedSeat] = useState<number>(match.mySeatIndex);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(t);
  }, [toast]);

  const showToast = (msg: string) => setToast(msg);

  const remainingMatchSec = Math.max(
    0,
    Math.ceil((match.matchStartedAt + match.matchDurationSec * 1000 - nowMs) / 1000)
  );

  const activeLot = match.mode === 'AUCTION' ? match.auctionState?.activeLot ?? null : null;
  const lotBidSecondsLeft = activeLot
    ? Math.max(0, Math.ceil((activeLot.bidTurnExpiresAt - nowMs) / 1000))
    : 0;

  const isMyTurn =
    match.mode === 'MYSTERY'
      ? match.activeSeatIndex === match.mySeatIndex
      : activeLot
        ? activeLot.phase === 'ASSIGN_SLOT'
          ? activeLot.winnerSeatIndex === match.mySeatIndex
          : activeLot.activeBidderSeatIndex === match.mySeatIndex
        : match.auctionState?.nominatorSeatIndex === match.mySeatIndex;

  const mysteryDrawn = match.mode === 'MYSTERY' ? match.mysteryState?.drawnCard ?? null : null;
  const auctionWonLot =
    activeLot && activeLot.phase === 'ASSIGN_SLOT' && activeLot.winnerSeatIndex === match.mySeatIndex
      ? activeLot
      : null;
  const snatchPending = match.mode === 'MYSTERY' ? match.mysteryState?.snatch.pending ?? null : null;

  const activeIncomingPlayer: Nfl11Player | null = useMemo(() => {
    if (snatchPending) return snatchPending.snatchedPlayer;
    if (tradePowerId && selectedLegend) return selectedLegend;
    if (selectedRoulettePlayer) return selectedRoulettePlayer;
    if (auctionWonLot) return auctionWonLot.player;
    if (mysteryDrawn) return mysteryDrawn;
    return null;
  }, [snatchPending, tradePowerId, selectedLegend, selectedRoulettePlayer, auctionWonLot, mysteryDrawn]);

  const highlightedSlotIds = useMemo<Nfl11SlotId[] | undefined>(() => {
    if (snatchPending) return snatchPending.compatibleGiveSlotIds;
    if (!activeIncomingPlayer) return undefined;
    return findReplaceableSlotIds(match.mySlots, activeIncomingPlayer);
  }, [snatchPending, activeIncomingPlayer, match.mySlots]);

  const handlePlaceIncomingOnField = (slotId: Nfl11SlotId) => {
    if (snatchPending) {
      onSendAction({
        type: 'NFL11_MYSTERY_SNATCH_CONFIRM',
        attemptId: snatchPending.attemptId,
        slotKey: slotId,
      });
      return;
    }
    if (tradePowerId && selectedLegend) {
      onSendAction({
        type: 'NFL11_EXECUTE_TRADE_POWER',
        powerId: tradePowerId,
        slotKey: slotId,
        legendId: selectedLegend.player_id,
      });
      setTradePowerId(null);
      setSelectedLegend(null);
      return;
    }
    if (selectedRoulettePlayer && match.auctionState?.rouletteSessionId) {
      onSendAction({
        type: 'NFL11_AUCTION_ROULETTE_CONFIRM',
        sessionId: match.auctionState.rouletteSessionId,
        playerId: selectedRoulettePlayer.player_id,
        slotKey: slotId,
      });
      setSelectedRoulettePlayer(null);
      return;
    }
    if (auctionWonLot) {
      onSendAction({ type: 'NFL11_AUCTION_ASSIGN_LOT', slotKey: slotId });
      return;
    }
    if (mysteryDrawn) {
      onSendAction({ type: 'NFL11_MYSTERY_PLACE_DRAWN', slotKey: slotId });
    }
  };

  const handlePowerActivate = (powerId: Nfl11PowerCardId) => {
    const def = NFL11_POWER_CARD_BY_ID[powerId];
    if (!def) return;
    if (def.category === 'TRADE') {
      setTradePowerId(powerId as 'CLUBSIDE' | 'GOLDEN_GRIDIRON');
      setSelectedLegend(null);
      setLegendSearch('');
      return;
    }
    onSendAction({ type: 'NFL11_ACTIVATE_BONUS_POWER', powerId });
  };

  const filteredLegends = useMemo(() => {
    const q = legendSearch.trim().toLowerCase();
    return match.availableLegends.filter((l) => {
      if (!q) return true;
      return (
        l.player_name.toLowerCase().includes(q) ||
        l.eligible_positions.some((p) => p.toLowerCase().includes(q))
      );
    });
  }, [match.availableLegends, legendSearch]);

  const filteredMarket = useMemo(() => {
    const listings = match.auctionState?.marketListings ?? [];
    const q = marketSearch.trim().toLowerCase();
    if (!q) return listings.slice(0, 40);
    return listings
      .filter(
        (l) =>
          l.player.player_name.toLowerCase().includes(q) ||
          l.player.franchise_abbreviation.toLowerCase().includes(q) ||
          l.player.eligible_positions.some((p) => p.toLowerCase().includes(q))
      )
      .slice(0, 40);
  }, [match.auctionState?.marketListings, marketSearch]);

  const sortedSeats = useMemo(
    () =>
      [...match.seatSummaries].sort(
        (a, b) => b.totalScore - a.totalScore || b.basePoints - a.basePoints
      ),
    [match.seatSummaries]
  );

  const opponents = match.seatSummaries.filter((s) => s.seatIndex !== match.mySeatIndex);
  const mySnatch = match.mode === 'MYSTERY' ? match.mysteryState?.snatch ?? null : null;
  const isEnded = match.status === 'ENDED';
  const myRank = sortedSeats.findIndex((s) => s.seatIndex === match.mySeatIndex) + 1;
  const winnerSummary = match.seatSummaries.find((s) => s.seatIndex === match.winnerSeatIndex);

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#06120B] text-white overflow-hidden select-none">
      {/* Subtle stadium floodlight ambience */}
      <div
        className="pointer-events-none fixed inset-0 opacity-45"
        style={{
          backgroundImage:
            'radial-gradient(ellipse at 50% -10%, rgba(16,185,129,0.28), transparent 55%), radial-gradient(ellipse at 0% 100%, rgba(245,158,11,0.12), transparent 45%), radial-gradient(ellipse at 100% 100%, rgba(56,189,248,0.12), transparent 45%)',
        }}
      />

      {/* TOP HUD */}
      <header className="relative z-20 shrink-0 h-13 phone:h-10 px-3 md:px-4 border-b border-emerald-400/20 bg-black/55 backdrop-blur-md flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onLeaveRoom}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-bold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exit</span>
          </button>
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/45 text-[10px] font-black tracking-widest text-emerald-200 uppercase">
              NFL
            </span>
            <span className="text-xs font-extrabold tracking-wide text-white truncate">
              Starting 11
            </span>
            <span className="hidden md:inline-block px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/35 text-[9.5px] font-black tracking-wider text-amber-200 uppercase">
              {match.mode === 'AUCTION' ? 'Auction Mode' : 'Mystery Mode'}
            </span>
          </div>
          <span className="hidden lg:inline-block text-[10px] text-white/45 font-mono">
            #{room.code}
          </span>
        </div>

        {/* Center score & clock */}
        <div className="flex items-center gap-2.5 md:gap-4">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/45 border border-white/15">
            <Clock className="w-3.5 h-3.5 text-amber-300" />
            <span className="text-xs font-black tabular-nums tracking-wider">
              {formatClock(remainingMatchSec)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-950/75 border border-emerald-400/40">
            <Trophy className="w-3.5 h-3.5 text-emerald-300" />
            <span className="text-xs font-black tabular-nums text-emerald-100">
              {match.myScore.totalScore}
            </span>
            <span className="text-[10px] font-bold text-white/55">
              / {match.targetScore} PTS
            </span>
          </div>
          {match.mode === 'AUCTION' && (
            <div className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-950/75 border border-amber-400/45">
              <Coins className="w-3.5 h-3.5 text-amber-300" />
              <span className="text-xs font-black tabular-nums text-amber-100">
                {match.auctionState?.myCoins ?? 0}c
              </span>
            </div>
          )}
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-2">
          {match.myScore.canFinishMatch && !isEnded && (
            <button
              type="button"
              onClick={() => onSendAction({ type: 'NFL11_CALL_FINISH' })}
              className="px-3 py-1 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 text-black text-[11px] font-black tracking-wide uppercase shadow-lg shadow-amber-500/30 hover:brightness-110 cursor-pointer animate-pulse"
            >
              Call Victory
            </button>
          )}
          <span
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold ${
              wsConnected
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                : 'bg-rose-500/20 border-rose-400/50 text-rose-200'
            }`}
          >
            {wsConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            <span className="hidden sm:inline">{wsConnected ? 'Live' : 'Sync'}</span>
          </span>
        </div>
      </header>

      {/* TOAST NOTIFICATION */}
      {toast && (
        <div className="fixed top-15 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-rose-950/95 border border-rose-400/70 text-rose-100 text-xs font-bold shadow-xl">
          {toast}
        </div>
      )}

      {/* MAIN 3-COLUMN ARENA */}
      <main className="relative z-10 flex-1 min-h-0 grid grid-cols-1 phone:grid-cols-[minmax(0,1fr)_236px] lg:grid-cols-[240px_1fr_270px] gap-2.5 p-2.5 phone:gap-1.5 phone:p-1.5 overflow-hidden">
        {/* LEFT COLUMN: Hot Player + Opponents + Feed */}
        <aside className="hidden lg:flex flex-col gap-2 min-h-0 overflow-hidden">
          {/* Hot Player */}
          <div className="rounded-2xl border border-amber-400/35 bg-black/50 backdrop-blur-sm p-2.5 shrink-0">
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1 text-[10px] font-black tracking-wider uppercase text-amber-300">
                <Flame className="w-3.5 h-3.5" /> Hot Player
              </div>
              <span className="text-[10px] font-black tabular-nums text-emerald-300">
                {match.myScore.hotTeammateCount}/{match.requiredHotTeammates}
              </span>
            </div>
            {match.myHotPlayer ? (
              <div className="h-[118px] w-full flex items-center justify-center">
                <div className="w-[96px] h-[116px]">
                  <NflPlayerCard
                    player={match.myHotPlayer}
                    hidden={match.mode === 'MYSTERY' && !match.myHotPlayerRevealed}
                    compact
                  />
                </div>
              </div>
            ) : (
              <div className="h-[92px] rounded-xl border border-dashed border-amber-400/35 bg-amber-950/20 flex flex-col items-center justify-center text-center px-2">
                <Lock className="w-4 h-4 text-amber-300/70 mb-1" />
                <span className="text-[10px] font-bold text-amber-100/80">
                  Hidden Hot Player
                </span>
                <span className="text-[8.5px] text-white/55 mt-0.5">
                  Match franchise players to reveal
                </span>
              </div>
            )}
            <div className="mt-1.5 text-[9.5px] text-center text-white/75 font-semibold">
              {match.myHotPlayer && (match.mode !== 'MYSTERY' || match.myHotPlayerRevealed)
                ? `Collect ${match.requiredHotTeammates} active ${match.myHotPlayer.franchise_abbreviation} teammates`
                : 'Reveals automatically during match'}
            </div>
          </div>

          {/* Opponents */}
          <div className="rounded-2xl border border-white/15 bg-black/45 p-2.5 flex flex-col gap-1.5 min-h-0">
            <div className="flex items-center gap-1 text-[10px] font-black tracking-wider uppercase text-white/75">
              <Users className="w-3.5 h-3.5 text-sky-300" /> Standings ({match.seatSummaries.length})
            </div>
            <div className="flex flex-col gap-1 overflow-y-auto max-h-[210px] pr-0.5">
              {sortedSeats.map((s, idx) => {
                const isMe = s.seatIndex === match.mySeatIndex;
                const isTurn =
                  match.mode === 'MYSTERY'
                    ? match.activeSeatIndex === s.seatIndex
                    : activeLot?.activeBidderSeatIndex === s.seatIndex ||
                      (!activeLot && match.auctionState?.nominatorSeatIndex === s.seatIndex);
                return (
                  <div
                    key={s.seatIndex}
                    className={`rounded-xl px-2 py-1.5 border text-[11px] transition-colors ${
                      isMe
                        ? 'bg-emerald-950/65 border-emerald-400/50'
                        : 'bg-white/5 border-white/10'
                    } ${isTurn ? 'ring-1 ring-amber-300' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-[9.5px] font-black text-amber-300 w-3.5">
                          #{idx + 1}
                        </span>
                        <span className="font-bold truncate">
                          {s.displayName}
                          {isMe ? ' (You)' : s.isBot ? ' • AI' : ''}
                        </span>
                      </div>
                      <span className="font-black tabular-nums text-emerald-300">
                        {s.totalScore}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[9px] text-white/60 mt-0.5">
                      <span>
                        Base {s.basePoints} • Pwr +{s.powerBonusPoints}
                      </span>
                      <span className="flex items-center gap-1">
                        <Flame className="w-2.5 h-2.5 text-amber-300" />
                        {s.hotTeammateCount}/{match.requiredHotTeammates}
                        {match.mode === 'AUCTION' && s.coins !== undefined && (
                          <span className="text-amber-200 ml-1">{s.coins}c</span>
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Activity Feed */}
          <div className="rounded-2xl border border-white/10 bg-black/40 p-2.5 flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="text-[9.5px] font-black tracking-wider uppercase text-white/60 mb-1">
              Play-by-Play
            </div>
            <div className="flex-1 overflow-y-auto space-y-1 text-[10px] text-white/75 pr-0.5">
              {match.logs.slice(0, 14).map((line, i) => (
                <div
                  key={`${i}-${line.slice(0, 12)}`}
                  className="leading-snug border-l-2 border-emerald-400/35 pl-1.5"
                >
                  {line}
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* CENTER COLUMN: Field + Incoming Banner + 8 Power Cards */}
        <section className="flex flex-col gap-2 phone:gap-1.5 min-w-0 min-h-0 overflow-hidden">
          {/* Active placement banner */}
          {activeIncomingPlayer && (
            <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-300/75 text-amber-100 text-[11px] font-bold">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="truncate">
                  {snatchPending
                    ? `Snatch hit! Pick a compatible slot to swap for ${snatchPending.snatchedPlayer.player_name} (${snatchPending.snatchedPlayer.eligible_positions.join('/')})`
                    : tradePowerId && selectedLegend
                      ? `Place Legend ${selectedLegend.player_name} (${selectedLegend.eligible_positions.join('/')}) into a highlighted slot`
                      : selectedRoulettePlayer
                        ? `Place Roulette pick ${selectedRoulettePlayer.player_name} into a highlighted slot`
                        : auctionWonLot
                          ? `You won ${auctionWonLot.player.player_name}! Click a compatible slot on the field`
                          : `Drawn ${activeIncomingPlayer.player_name} (${activeIncomingPlayer.eligible_positions.join('/')}, +${activeIncomingPlayer.base_points}) — click a slot to place`}
                </span>
              </div>
              {mysteryDrawn && !snatchPending && !tradePowerId && !selectedRoulettePlayer && (
                <button
                  type="button"
                  onClick={() => onSendAction({ type: 'NFL11_MYSTERY_DISCARD_DRAWN' })}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/25 border border-rose-400/60 text-rose-100 text-[10px] font-black uppercase hover:bg-rose-500/40 cursor-pointer shrink-0"
                >
                  Discard
                </button>
              )}
              {(tradePowerId || selectedRoulettePlayer) && (
                <button
                  type="button"
                  onClick={() => {
                    setTradePowerId(null);
                    setSelectedLegend(null);
                    setSelectedRoulettePlayer(null);
                  }}
                  className="px-2 py-0.5 rounded-lg bg-white/15 border border-white/25 text-[10px] font-bold cursor-pointer shrink-0"
                >
                  Cancel
                </button>
              )}
            </div>
          )}

          {/* Football Field */}
          <div className="flex-1 min-h-0">
            <NflFieldLineup
              slots={match.mySlots}
              revealedSlotIds={match.mysteryState?.revealedSlotIds}
              isMystery={match.mode === 'MYSTERY'}
              hotTeammateSlotIds={match.myScore.hotTeammateSlotIds}
              selectedSlot={selectedSlot}
              incomingPlayer={activeIncomingPlayer}
              highlightedSlotIds={highlightedSlotIds}
              interactive={!isEnded}
              onSelectSlot={(slotId) =>
                setSelectedSlot((prev) => (prev === slotId ? null : slotId))
              }
              onRevealSlot={(slotId) =>
                onSendAction({ type: 'NFL11_MYSTERY_REVEAL_SLOT', slotKey: slotId })
              }
              onSwapSlots={(fromSlot, toSlot) => {
                onSendAction({ type: 'NFL11_SWAP_SLOTS', fromSlot, toSlot });
                setSelectedSlot(null);
              }}
              onPlaceIncoming={handlePlaceIncomingOnField}
              onValidationError={showToast}
            />
          </div>

          {/* 8 NFL Power Cards */}
          <div className="shrink-0">
            <NflPowerCardBar
              statuses={match.myPowerStatuses}
              onActivate={handlePowerActivate}
              disabled={isEnded}
            />
          </div>
        </section>

        {/* RIGHT COLUMN: Mystery OR Auction Controls */}
        <aside className="flex flex-col gap-2 min-h-0 overflow-hidden phone:overflow-y-auto">
          {match.mode === 'MYSTERY' && match.mysteryState && (
            <>
              {/* Turn indicator */}
              <div
                className={`rounded-2xl border p-2.5 shrink-0 ${
                  isMyTurn
                    ? 'bg-emerald-950/75 border-emerald-400/70'
                    : 'bg-black/45 border-white/15'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black tracking-wider uppercase text-white/75">
                    Turn #{match.turnNumber}
                  </span>
                  <span
                    className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                      isMyTurn
                        ? 'bg-emerald-400 text-black'
                        : 'bg-white/10 text-white/70'
                    }`}
                  >
                    {isMyTurn ? 'Your Turn' : 'Waiting'}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!isMyTurn || Boolean(mysteryDrawn) || isEnded}
                    onClick={() => onSendAction({ type: 'NFL11_MYSTERY_DRAW' })}
                    className="flex flex-col items-center justify-center gap-1 rounded-xl border border-emerald-400/45 bg-emerald-900/40 py-2.5 px-2 text-center hover:bg-emerald-800/50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Layers className="w-4 h-4 text-emerald-300" />
                    <span className="text-[10.5px] font-black uppercase">Draw Deck</span>
                    <span className="text-[9px] text-white/65 tabular-nums">
                      {match.mysteryState.deckCount} left
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={!isMyTurn || !match.mysteryState.topDiscard || Boolean(mysteryDrawn) || isEnded}
                    onClick={() => onSendAction({ type: 'NFL11_MYSTERY_TAKE_DISCARD' })}
                    className="flex flex-col items-center justify-center gap-1 rounded-xl border border-amber-400/45 bg-amber-950/40 py-2.5 px-2 text-center hover:bg-amber-900/50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <RotateCcw className="w-4 h-4 text-amber-300" />
                    <span className="text-[10.5px] font-black uppercase">Take Discard</span>
                    <span className="text-[9px] text-white/65 truncate max-w-full">
                      {match.mysteryState.topDiscard?.player_name ?? 'Empty'}
                    </span>
                  </button>
                </div>

                {match.mysteryState.drawnCard && (
                  <div className="mt-2 flex flex-col items-center gap-1.5 pt-2 border-t border-white/10">
                    <div className="w-[96px] h-[116px]">
                      <NflPlayerCard player={match.mysteryState.drawnCard} compact />
                    </div>
                    <button
                      type="button"
                      onClick={() => onSendAction({ type: 'NFL11_MYSTERY_DISCARD_DRAWN' })}
                      className="w-full py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/50 text-rose-200 text-[10px] font-black uppercase hover:bg-rose-500/35 cursor-pointer"
                    >
                      Discard Card
                    </button>
                  </div>
                )}
              </div>

              {/* Shuffle & Snatch */}
              <div className="rounded-2xl border border-white/15 bg-black/50 p-2.5 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={match.mysteryState.shufflesRemaining <= 0 || Boolean(mysteryDrawn) || isEnded}
                  onClick={() => onSendAction({ type: 'NFL11_MYSTERY_SHUFFLE' })}
                  className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl border border-sky-400/45 bg-sky-950/40 text-sky-100 text-[11px] font-black uppercase hover:bg-sky-900/55 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Shuffle Squad ({match.mysteryState.shufflesRemaining})
                </button>

                {mySnatch && (
                  <div className="rounded-xl border border-rose-400/35 bg-rose-950/25 p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1 text-[10px] font-black tracking-wider uppercase text-rose-200">
                        <Swords className="w-3.5 h-3.5" /> Snatch
                      </span>
                      <span className="text-[9px] font-black uppercase text-white/70">
                        {mySnatch.myUsed
                          ? 'Used'
                          : `${mySnatch.activeBonusPowerCount}/${mySnatch.requiredBonusPowers} Bonus`}
                      </span>
                    </div>
                    <p className="text-[9.5px] text-white/65 mt-1 leading-snug">
                      Steal a rival&apos;s Hot teammate once your Hot Player is revealed and{' '}
                      {mySnatch.requiredBonusPowers}+ bonus powers are active.
                    </p>
                    <button
                      type="button"
                      disabled={!mySnatch.canActivate || isEnded}
                      onClick={() => setShowSnatchPicker(true)}
                      className={`mt-2 w-full py-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${
                        mySnatch.canActivate && !isEnded
                          ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white shadow-lg shadow-rose-500/30 hover:brightness-110 cursor-pointer'
                          : 'bg-white/10 text-white/40 cursor-not-allowed'
                      }`}
                    >
                      {mySnatch.myUsed
                        ? 'Snatch Used'
                        : mySnatch.canActivate
                          ? 'Target Rival'
                          : !match.myHotPlayerRevealed
                            ? 'Reveal Hot Player'
                            : 'Locked'}
                    </button>
                  </div>
                )}

                {mySnatch?.latestResult && (
                  <div
                    className={`rounded-xl border p-2 text-[10px] font-semibold leading-snug ${
                      mySnatch.latestResult.success
                        ? 'bg-emerald-950/60 border-emerald-400/50 text-emerald-100'
                        : 'bg-amber-950/50 border-amber-400/40 text-amber-100'
                    }`}
                  >
                    {mySnatch.latestResult.message}
                  </div>
                )}
              </div>

              {/* Discard Top Preview */}
              {match.mysteryState.topDiscard && (
                <div className="rounded-2xl border border-white/15 bg-black/45 p-2.5 flex flex-col items-center gap-1.5 mt-auto">
                  <span className="text-[9.5px] font-black uppercase tracking-wider text-white/60">
                    Top Discard ({match.mysteryState.discardCount})
                  </span>
                  <div className="w-[90px] h-[110px]">
                    <NflPlayerCard player={match.mysteryState.topDiscard} compact />
                  </div>
                </div>
              )}
            </>
          )}

          {match.mode === 'AUCTION' && match.auctionState && (
            <>
              {/* Active Lot or Nominate */}
              <div className="rounded-2xl border border-amber-400/40 bg-black/55 p-2.5 shrink-0">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-amber-300">
                    <Gavel className="w-3.5 h-3.5" />
                    {activeLot ? `Lot #${activeLot.lotNumber}` : 'Auction Block'}
                  </span>
                  {activeLot?.phase === 'BIDDING' && (
                    <span className="text-[10px] font-black tabular-nums px-1.5 py-0.5 rounded bg-rose-500/25 border border-rose-400/50 text-rose-200">
                      {lotBidSecondsLeft}s
                    </span>
                  )}
                </div>

                {activeLot ? (
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-[96px] h-[118px]">
                      <NflPlayerCard player={activeLot.player} compact />
                    </div>
                    <div className="w-full flex items-center justify-between px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px]">
                      <span className="text-white/65">Current Bid</span>
                      <span className="font-black text-amber-300 tabular-nums">
                        {activeLot.currentBid}c
                      </span>
                    </div>
                    <div className="text-[9.5px] text-white/70 truncate max-w-full">
                      Leader: {activeLot.highestBidderName ?? 'No bids yet'}
                    </div>
                    {activeLot.phase === 'BIDDING' &&
                      activeLot.activeBidderSeatIndex === match.mySeatIndex && (
                        <div className="w-full flex flex-col gap-1.5">
                          <div className="grid grid-cols-3 gap-1">
                            {[activeLot.minIncrement, 25, 50].map((inc) => {
                              const nextAmt = activeLot.currentBid + inc;
                              return (
                                <button
                                  key={inc}
                                  type="button"
                                  disabled={nextAmt > match.auctionState!.myCoins}
                                  onClick={() =>
                                    onSendAction({ type: 'NFL11_AUCTION_PLACE_BID', amount: nextAmt })
                                  }
                                  className="py-1.5 rounded-lg bg-amber-400 text-black text-[10px] font-black tabular-nums hover:brightness-110 disabled:opacity-40 cursor-pointer"
                                >
                                  +{inc}c
                                </button>
                              );
                            })}
                          </div>
                          <button
                            type="button"
                            onClick={() => onSendAction({ type: 'NFL11_AUCTION_PASS_BID' })}
                            className="w-full py-1.5 rounded-lg bg-white/10 border border-white/20 text-[10px] font-black uppercase hover:bg-white/20 cursor-pointer"
                          >
                            Pass
                          </button>
                        </div>
                      )}
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <div className="text-[10.5px] text-white/75 text-center">
                      {isMyTurn
                        ? 'Your turn to start a lot or nominate a player below.'
                        : 'Waiting for next nomination...'}
                    </div>
                    <button
                      type="button"
                      disabled={!isMyTurn || match.auctionState.deckCount <= 0 || isEnded}
                      onClick={() => onSendAction({ type: 'NFL11_AUCTION_PICK_DECK' })}
                      className="w-full py-2 rounded-xl bg-amber-400 text-black text-[11px] font-black uppercase tracking-wider hover:brightness-110 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      Draw Mystery Lot ({match.auctionState.deckCount})
                    </button>
                  </div>
                )}

                {/* Transfer Roulette */}
                <button
                  type="button"
                  disabled={
                    match.auctionState.rouletteUsed ||
                    match.auctionState.myCoins < match.auctionState.rouletteCost ||
                    isEnded
                  }
                  onClick={() => onSendAction({ type: 'NFL11_AUCTION_ROULETTE_ACTIVATE' })}
                  className="mt-2 w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl border border-purple-400/50 bg-purple-950/50 text-purple-100 text-[10px] font-black uppercase hover:bg-purple-900/60 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Dices className="w-3.5 h-3.5" />
                  {match.auctionState.rouletteUsed
                    ? 'Roulette Used'
                    : `Transfer Roulette (${match.auctionState.rouletteCost}c)`}
                </button>
              </div>

              {/* Market / Discard browser */}
              <div className="rounded-2xl border border-white/15 bg-black/45 p-2 flex-1 min-h-0 phone:min-h-[200px] flex flex-col overflow-hidden">
                <div className="grid grid-cols-2 gap-1 mb-1.5">
                  <button
                    type="button"
                    onClick={() => setAuctionTab('MARKET')}
                    className={`py-1 rounded-lg text-[10px] font-black uppercase cursor-pointer ${
                      auctionTab === 'MARKET'
                        ? 'bg-emerald-500 text-black'
                        : 'bg-white/10 text-white/75'
                    }`}
                  >
                    Market ({match.auctionState.marketListings.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuctionTab('DISCARD')}
                    className={`py-1 rounded-lg text-[10px] font-black uppercase cursor-pointer ${
                      auctionTab === 'DISCARD'
                        ? 'bg-amber-400 text-black'
                        : 'bg-white/10 text-white/75'
                    }`}
                  >
                    Discard ({match.auctionState.discardMarket.length})
                  </button>
                </div>
                {auctionTab === 'MARKET' && (
                  <input
                    value={marketSearch}
                    onChange={(e) => setMarketSearch(e.target.value)}
                    placeholder="Search name, pos, team..."
                    className="mb-1.5 px-2 py-1 rounded-lg bg-black/50 border border-white/15 text-[10.5px] text-white placeholder:text-white/40 outline-none focus:border-emerald-400/70"
                  />
                )}
                <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
                  {auctionTab === 'MARKET'
                    ? filteredMarket.map((item) => (
                        <button
                          key={item.player.player_id}
                          type="button"
                          disabled={!isMyTurn || Boolean(activeLot) || item.minPrice > match.auctionState!.myCoins}
                          onClick={() =>
                            onSendAction({
                              type: 'NFL11_AUCTION_NOMINATE',
                              playerId: item.player.player_id,
                            })
                          }
                          className="w-full flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-left disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <div className="min-w-0">
                            <div className="text-[10.5px] font-bold truncate">
                              {item.player.player_name}
                            </div>
                            <div className="text-[8.5px] text-white/60">
                              {item.player.eligible_positions.join('/')} •{' '}
                              {item.player.franchise_abbreviation} • {item.player.rarity}
                            </div>
                          </div>
                          <span className="text-[10px] font-black text-amber-300 tabular-nums shrink-0">
                            {item.minPrice}c
                          </span>
                        </button>
                      ))
                    : match.auctionState.discardMarket.map((item) => (
                        <button
                          key={item.player.player_id}
                          type="button"
                          disabled={!isMyTurn || Boolean(activeLot) || item.minPrice > match.auctionState!.myCoins}
                          onClick={() =>
                            onSendAction({
                              type: 'NFL11_AUCTION_NOMINATE',
                              playerId: item.player.player_id,
                            })
                          }
                          className="w-full flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg bg-amber-950/30 hover:bg-amber-900/40 border border-amber-400/25 text-left disabled:opacity-45 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-[10.5px] font-bold truncate">
                              {item.player.player_name}
                            </div>
                            <div className="text-[8.5px] text-white/60">
                              {item.player.eligible_positions.join('/')} •{' '}
                              {item.player.franchise_abbreviation}
                            </div>
                          </div>
                          <span className="text-[10px] font-black text-amber-300 tabular-nums shrink-0">
                            {item.minPrice}c
                          </span>
                        </button>
                      ))}
                </div>
              </div>
            </>
          )}
        </aside>
      </main>

      {/* SNATCH TARGET PICKER MODAL */}
      {showSnatchPicker && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-rose-400/50 bg-[#0D1412] p-4 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Swords className="w-5 h-5 text-rose-400" />
                <h3 className="text-base font-black uppercase tracking-wide">Choose Snatch Target</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSnatchPicker(false)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-white/70 mb-3">
              Pick an opponent. If they hold a player from your Hot Player&apos;s franchise, you&apos;ll swap a compatible card. Failed Snatches never reveal hidden cards.
            </p>
            <div className="space-y-2">
              {opponents.map((opp) => (
                <button
                  key={opp.seatIndex}
                  type="button"
                  onClick={() => {
                    onSendAction({
                      type: 'NFL11_MYSTERY_SNATCH_ATTEMPT',
                      targetSeatIndex: opp.seatIndex,
                    });
                    setShowSnatchPicker(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/15 hover:border-rose-400/55 cursor-pointer"
                >
                  <div className="text-left">
                    <div className="text-sm font-extrabold">{opp.displayName}</div>
                    <div className="text-[10.5px] text-white/60">
                      Score {opp.totalScore} • {opp.filledCount}/11 players
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-rose-500/25 border border-rose-400/50 text-[10px] font-black uppercase text-rose-200">
                    Attempt
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TRANSFER ROULETTE MODAL */}
      {match.mode === 'AUCTION' &&
        match.auctionState?.rouletteOptions &&
        !selectedRoulettePlayer && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-2xl border border-purple-400/60 bg-[#120D1F] p-5 shadow-2xl">
              <div className="flex items-center gap-2 mb-1">
                <Dices className="w-5 h-5 text-purple-300" />
                <h3 className="text-base font-black uppercase tracking-wider">
                  Transfer Roulette
                </h3>
              </div>
              <p className="text-xs text-white/70 mb-4">
                Pick one NFL player below, then click a compatible slot on your Starting 11 field.
              </p>
              <div className="grid grid-cols-3 gap-3 justify-items-center">
                {match.auctionState.rouletteOptions.map((opt) => (
                  <button
                    key={opt.player_id}
                    type="button"
                    onClick={() => setSelectedRoulettePlayer(opt)}
                    className="w-[104px] h-[132px] hover:scale-105 transition-transform cursor-pointer"
                  >
                    <NflPlayerCard player={opt} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

      {/* LEGEND TRADE MODAL */}
      {tradePowerId && !selectedLegend && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[85vh] rounded-2xl border border-amber-400/60 bg-[#150E08] p-4 shadow-2xl flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-300" />
                <h3 className="text-base font-black uppercase tracking-wide">
                  {NFL11_POWER_CARD_BY_ID[tradePowerId].name} — Sign NFL Legend
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTradePowerId(null)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              value={legendSearch}
              onChange={(e) => setLegendSearch(e.target.value)}
              placeholder="Filter Legends by name or position (QB, RB, WR, TE, DL, LB, CB, S, K)..."
              className="mb-3 px-3 py-2 rounded-xl bg-black/50 border border-amber-400/30 text-xs text-white placeholder:text-white/40 outline-none focus:border-amber-300"
            />
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5 overflow-y-auto pr-1">
              {filteredLegends.map((leg) => (
                <button
                  key={leg.player_id}
                  type="button"
                  onClick={() => setSelectedLegend(leg)}
                  className="h-[126px] hover:scale-[1.03] transition-transform cursor-pointer"
                >
                  <NflPlayerCard player={leg} compact />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MATCH RESULTS & SQUAD INSPECTION OVERLAY */}
      {isEnded && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 md:p-5 overflow-y-auto">
          <div className="w-full max-w-5xl max-h-[92vh] rounded-3xl border border-emerald-400/45 bg-[#08150E] p-4 md:p-6 shadow-2xl flex flex-col gap-4 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Trophy className="w-6 h-6 text-amber-300" />
                  <h2 className="text-xl md:text-2xl font-black tracking-tight uppercase">
                    {match.winnerSeatIndex === match.mySeatIndex
                      ? 'Victory — Gridiron Champion!'
                      : `Final Whistle — #${myRank} Place`}
                  </h2>
                </div>
                <p className="text-xs text-white/70 mt-0.5">
                  {match.finishReason ??
                    `${winnerSummary?.displayName ?? 'Winner'} takes the NFL Starting 11 crown!`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setResultsTab('LEADERBOARD')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase cursor-pointer ${
                    resultsTab === 'LEADERBOARD'
                      ? 'bg-emerald-400 text-black'
                      : 'bg-white/10 text-white/80'
                  }`}
                >
                  Leaderboard
                </button>
                <button
                  type="button"
                  onClick={() => setResultsTab('SQUADS')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase cursor-pointer ${
                    resultsTab === 'SQUADS'
                      ? 'bg-amber-400 text-black'
                      : 'bg-white/10 text-white/80'
                  }`}
                >
                  View Squads
                </button>
              </div>
            </div>

            {resultsTab === 'LEADERBOARD' ? (
              <div className="overflow-y-auto space-y-2 pr-1">
                {sortedSeats.map((s, idx) => {
                  const squad = match.revealedSquads?.find((r) => r.seatIndex === s.seatIndex);
                  return (
                    <div
                      key={s.seatIndex}
                      className={`rounded-2xl border p-3 flex flex-wrap items-center justify-between gap-3 ${
                        idx === 0
                          ? 'bg-amber-500/15 border-amber-300/70'
                          : 'bg-white/5 border-white/15'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-8 h-8 rounded-full bg-black/45 border border-white/20 flex items-center justify-center text-sm font-black text-amber-300">
                          #{idx + 1}
                        </span>
                        <div>
                          <div className="text-sm font-black">
                            {s.displayName}
                            {s.seatIndex === match.mySeatIndex ? ' (You)' : ''}
                          </div>
                          <div className="text-[11px] text-white/65">
                            Base {s.basePoints} • Power Bonus +{s.powerBonusPoints} • Hot{' '}
                            {s.hotTeammateCount}/{match.requiredHotTeammates} • Legends{' '}
                            {s.legendsCount}
                          </div>
                          {squad && squad.activatedPowerIds.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {squad.activatedPowerIds.map((pid) => (
                                <span
                                  key={pid}
                                  className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[9px] font-bold text-emerald-200"
                                >
                                  {NFL11_POWER_CARD_BY_ID[pid]?.name ?? pid}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-black tabular-nums text-emerald-300">
                          {s.totalScore}
                        </div>
                        <div className="text-[9.5px] uppercase font-bold text-white/55">
                          Total PTS
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
                <div className="flex flex-wrap gap-1.5">
                  {(match.revealedSquads ?? []).map((sq) => (
                    <button
                      key={sq.seatIndex}
                      type="button"
                      onClick={() => setInspectedSeat(sq.seatIndex)}
                      className={`px-3 py-1 rounded-xl text-xs font-extrabold cursor-pointer ${
                        inspectedSeat === sq.seatIndex
                          ? 'bg-emerald-400 text-black'
                          : 'bg-white/10 text-white/80'
                      }`}
                    >
                      #{sq.finalRank} {sq.displayName} ({sq.score.totalScore})
                    </button>
                  ))}
                </div>
                {(() => {
                  const chosen =
                    match.revealedSquads?.find((sq) => sq.seatIndex === inspectedSeat) ??
                    match.revealedSquads?.[0];
                  if (!chosen) return null;
                  return (
                    <div className="flex-1 min-h-[340px]">
                      <NflFieldLineup
                        slots={chosen.slots}
                        hotTeammateSlotIds={chosen.score.hotTeammateSlotIds}
                        interactive={false}
                        compact
                      />
                    </div>
                  );
                })()}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={onLeaveRoom}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-black uppercase cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Back to Hub
              </button>
              {room.isHost && (
                <button
                  type="button"
                  onClick={() => onSendAction({ type: 'RETURN_TO_LOBBY' })}
                  className="px-4 py-2 rounded-xl bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/50 text-sky-100 text-xs font-black uppercase cursor-pointer"
                >
                  Room Lobby
                </button>
              )}
              <button
                type="button"
                onClick={() => onSendAction({ type: 'REMATCH' })}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 text-black text-xs font-black uppercase tracking-wider hover:brightness-110 cursor-pointer"
              >
                {room.isHost ? 'Start Rematch' : 'Vote Rematch'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
