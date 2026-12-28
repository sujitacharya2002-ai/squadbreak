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
  Trophy,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { NBA10_POWER_CARD_BY_ID, NBA10_SLOT_BY_ID } from '../../data/nba10Config';
import { findReplaceableSlotIds } from '../../engine/nba10Engine';
import type { ClientWsMessage, MultiplayerRoomSnapshot } from '../../types/multiplayer';
import type {
  Nba10MatchSnapshot,
  Nba10Player,
  Nba10PowerCardId,
  Nba10SlotId,
} from '../../types/nba10';
import { RotateGate } from '../GameViewport';
import { NbaCourtLineup } from './NbaCourtLineup';
import { NbaPlayerCard } from './NbaPlayerCard';
import { NbaPowerCardBar } from './NbaPowerCardBar';

interface NbaMultiplayerArenaProps {
  room: MultiplayerRoomSnapshot;
  match: Nba10MatchSnapshot;
  wsConnected: boolean;
  serverError: string | null;
  onDismissError: () => void;
  onSendAction: (msg: ClientWsMessage) => void;
  onLeaveRoom: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const NbaMultiplayerArena: React.FC<NbaMultiplayerArenaProps> = ({
  room,
  match,
  wsConnected,
  serverError,
  onDismissError,
  onSendAction,
  onLeaveRoom,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<Nba10SlotId | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [tradePowerId, setTradePowerId] = useState<'CLUBSIDE' | 'GOLDEN_HOOPS' | null>(null);
  const [selectedLegend, setSelectedLegend] = useState<Nba10Player | null>(null);
  const [legendSearch, setLegendSearch] = useState('');
  const [auctionTab, setAuctionTab] = useState<'MARKET' | 'DISCARD'>('MARKET');
  const [selectedRoulettePlayer, setSelectedRoulettePlayer] = useState<Nba10Player | null>(null);
  const [resultsTab, setResultsTab] = useState<'LEADERBOARD' | 'SQUADS'>('LEADERBOARD');
  const [inspectedSeat, setInspectedSeat] = useState<number>(match.mySeatIndex);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const showToast = (msg: string) => setToast(msg);

  useEffect(() => {
    if (!serverError) return;
    setToast(serverError);
    onDismissError();
  }, [serverError, onDismissError]);

  // This device's clock can be wrong, so the countdowns follow the server's
  const clockOffset = useMemo(() => match.serverNow - Date.now(), [match.serverNow]);
  const serverNowMs = nowMs + clockOffset;
  const remainingMatchSec = Math.max(
    0,
    Math.ceil(
      (match.matchStartedAt + match.matchDurationSec * 1000 - serverNowMs) / 1000
    )
  );

  const isMyTurn =
    match.mode === 'MYSTERY'
      ? match.activeSeatIndex === match.mySeatIndex
      : match.auctionState?.activeLot
      ? match.auctionState.activeLot.phase === 'ASSIGN_SLOT'
        ? match.auctionState.activeLot.winnerSeatIndex === match.mySeatIndex
        : match.auctionState.activeLot.activeBidderSeatIndex === match.mySeatIndex
      : match.auctionState?.nominatorSeatIndex === match.mySeatIndex;

  // Determine if there is an incoming player awaiting slot placement on the court
  const mysteryDrawn = match.mode === 'MYSTERY' ? match.mysteryState?.drawnCard ?? null : null;
  const auctionWonLot =
    match.mode === 'AUCTION' &&
    match.auctionState?.activeLot?.phase === 'ASSIGN_SLOT' &&
    match.auctionState.activeLot.winnerSeatIndex === match.mySeatIndex
      ? match.auctionState.activeLot
      : null;

  const activeIncomingPlayer: Nba10Player | null = useMemo(() => {
    if (tradePowerId && selectedLegend) return selectedLegend;
    if (selectedRoulettePlayer) return selectedRoulettePlayer;
    if (auctionWonLot) return auctionWonLot.player;
    if (mysteryDrawn) return mysteryDrawn;
    return null;
  }, [tradePowerId, selectedLegend, selectedRoulettePlayer, auctionWonLot, mysteryDrawn]);

  const handlePlaceIncomingOnCourt = (slotId: Nba10SlotId) => {
    if (tradePowerId && selectedLegend) {
      onSendAction({
        type: 'NBA10_EXECUTE_TRADE_POWER',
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
        type: 'NBA10_AUCTION_ROULETTE_CONFIRM',
        sessionId: match.auctionState.rouletteSessionId,
        playerId: selectedRoulettePlayer.player_id,
        slotKey: slotId,
      });
      setSelectedRoulettePlayer(null);
      return;
    }
    if (auctionWonLot) {
      onSendAction({ type: 'NBA10_AUCTION_ASSIGN_LOT', slotKey: slotId });
      return;
    }
    if (mysteryDrawn) {
      onSendAction({ type: 'NBA10_MYSTERY_PLACE_DRAWN', slotKey: slotId });
      return;
    }
  };

  const handleSwapSlots = (fromSlot: Nba10SlotId, toSlot: Nba10SlotId) => {
    setSelectedSlot(null);
    onSendAction({ type: 'NBA10_SWAP_SLOTS', fromSlot, toSlot });
  };

  const handleActivateBonus = (powerId: Nba10PowerCardId) => {
    onSendAction({ type: 'NBA10_ACTIVATE_BONUS_POWER', powerId });
    const def = NBA10_POWER_CARD_BY_ID[powerId];
    if (def) showToast(`Activating ${def.name} (+${def.bonusPoints} pts)`);
  };

  const filteredLegends = useMemo(() => {
    const q = legendSearch.trim().toLowerCase();
    return match.availableLegends.filter((l) =>
      !q
        ? true
        : l.player_name.toLowerCase().includes(q) ||
          l.eligible_positions.join('/').toLowerCase().includes(q) ||
          l.nationality.toLowerCase().includes(q)
    );
  }, [match.availableLegends, legendSearch]);

  const activeLot = match.auctionState?.activeLot ?? null;
  const minNextBid = activeLot
    ? activeLot.highestBidderSeat === null
      ? activeLot.basePrice
      : activeLot.currentBid + activeLot.minIncrement
    : 0;
  const bidSecondsLeft = activeLot
    ? Math.max(0, Math.ceil((activeLot.bidTurnExpiresAt - serverNowMs) / 1000))
    : 0;
  const turnSecondsLeft =
    activeLot?.phase === 'BIDDING'
      ? bidSecondsLeft
      : Math.max(0, Math.ceil((match.turnStartedAt + match.turnDurationSec * 1000 - serverNowMs) / 1000));
  const turnName = isMyTurn
    ? 'Your turn'
    : match.seatSummaries.find((s) => s.seatIndex === match.activeSeatIndex)?.displayName ?? 'Waiting';

  return (
    <div className="sb-app-root sb-app-root--arena bg-[#120E0B] text-slate-100 select-none">
      <div className="sm:hidden">
        <RotateGate onExitToMenu={onLeaveRoom} exitLabel="Leave match" />
      </div>

      {/* TOP BAR */}
      <header className="shrink-0 h-12 phone:h-10 px-3 bg-[#1A130E]/95 border-b border-amber-500/25 flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onLeaveRoom}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Leave</span>
          </button>
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40">
            <span className="phone:hidden text-[11px] font-black tracking-wider text-amber-300 uppercase">
              NBA 10-Slot
            </span>
            <span className="text-[10px] font-bold text-amber-100/80 uppercase border-l phone:border-l-0 border-amber-400/30 pl-1.5 phone:pl-0">
              {match.mode === 'AUCTION' ? 'Auction' : 'Mystery'}
            </span>
          </div>
          <span className="hidden md:inline phone:hidden text-[11px] font-mono text-slate-400">
            Room {room.code}
          </span>
        </div>

        {/* Center Live Score */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/45 border border-amber-400/30">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-sm font-black text-white">{match.myScore.totalScore}</span>
            <span className="text-[10px] font-bold text-slate-400">/ {match.targetScore}</span>
            <span className="hidden sm:inline phone:hidden text-[10px] text-amber-200/80 ml-1">
              ({match.myScore.basePoints}B + {match.myScore.powerBonusPoints}P)
            </span>
          </div>

          <div
            className={`hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold ${
              match.myScore.hotRequirementMet
                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                : 'bg-orange-500/15 border-orange-400/40 text-orange-200'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>
              Hot {match.myHotPlayer?.franchise_abbreviation} {match.myScore.hotTeammateCount}/
              {match.requiredHotTeammates}
            </span>
          </div>

          {match.myScore.canFinishMatch && match.status === 'PLAYING' && (
            <button
              type="button"
              onClick={() => onSendAction({ type: 'NBA10_CALL_FINISH' })}
              className="flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#052E16] text-xs font-black tracking-wide uppercase shadow-[0_0_16px_rgba(16,185,129,0.55)] cursor-pointer animate-pulse"
            >
              <Crown className="w-3.5 h-3.5" />
              Claim Win
            </button>
          )}
        </div>

        {/* Right: Clock + Coins (Auction) + WS Status */}
        <div className="flex items-center gap-2">
          {match.status === 'PLAYING' && (
            <div
              className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-bold ${
                isMyTurn
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                  : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              <span className="max-w-24 truncate">{turnName}</span>
              <span className="font-mono">{turnSecondsLeft}s</span>
            </div>
          )}
          {match.mode === 'AUCTION' && match.auctionState && (
            <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-yellow-500/15 border border-yellow-400/40 text-yellow-200 text-xs font-black">
              <Coins className="w-3.5 h-3.5" />
              {match.auctionState.myCoins}
            </div>
          )}
          <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-xs font-mono font-bold text-slate-200">
            <Clock className="w-3.5 h-3.5 text-amber-300" />
            {formatClock(remainingMatchSec)}
          </div>
          {wsConnected ? (
            <Wifi className="w-4 h-4 text-emerald-400" aria-label="Connected" />
          ) : (
            <WifiOff className="w-4 h-4 text-rose-400" aria-label="Reconnecting" />
          )}
        </div>
      </header>

      {/* Validation Toast */}
      {toast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#2B170F] border border-amber-400/70 text-amber-100 text-xs font-bold shadow-2xl">
          {toast}
        </div>
      )}

      {/* MAIN WORKSPACE (landscape-first, zero scroll inside court) */}
      <main className="flex-1 min-h-0 flex gap-2 p-2 phone:gap-1.5 phone:p-1.5 overflow-hidden">
        {/* LEFT RAIL: Hot Player + Opponents + Activity */}
        <aside className="hidden lg:flex phone:flex w-52 phone:w-32 shrink-0 flex-col gap-2 min-h-0">
          {/* Hot Player Card */}
          <div className="phone:hidden rounded-xl bg-[#1A1410] border border-orange-500/35 p-2 flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-orange-300">
                <Flame className="w-3.5 h-3.5" /> Hot Player
              </span>
              <span
                className={`text-[10px] font-black px-1.5 py-[1px] rounded ${
                  match.myScore.hotRequirementMet
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : 'bg-orange-500/20 text-orange-200'
                }`}
              >
                {match.myScore.hotTeammateCount}/{match.requiredHotTeammates}
              </span>
            </div>

            {match.myHotPlayerRevealed && match.myHotPlayer ? (
              <div className="flex items-center gap-2">
                <div className="w-16 h-22 shrink-0">
                  <NbaPlayerCard player={match.myHotPlayer} compact />
                </div>
                <div className="min-w-0 flex flex-col gap-0.5 text-[10px]">
                  <span className="font-black text-white truncate">
                    {match.myHotPlayer.player_name}
                  </span>
                  <span className="font-bold text-orange-200">
                    {match.myHotPlayer.franchise_abbreviation}
                  </span>
                  <span className="text-[9px] text-slate-400 leading-tight">
                    Need {match.requiredHotTeammates} active teammates from{' '}
                    {match.myHotPlayer.franchise_abbreviation}
                  </span>
                </div>
              </div>
            ) : (
              <div className="h-20 rounded-lg border border-dashed border-orange-400/35 bg-black/30 flex flex-col items-center justify-center gap-1 text-center px-2">
                <Lock className="w-4 h-4 text-orange-300/70" />
                <span className="text-[9px] font-bold text-orange-100/80">
                  Reveal 3 lineup cards or find a teammate to unlock
                </span>
              </div>
            )}
          </div>

          {/* Participants / Opponents */}
          <div className="rounded-xl bg-[#1A1410] border border-white/10 p-2 flex flex-col gap-1.5 min-h-0">
            <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-300">
              <span className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-amber-300" /> Standings
              </span>
              <span className="text-slate-400">{match.seatSummaries.length}P</span>
            </div>
            <div className="flex flex-col gap-1 overflow-y-auto max-h-48 phone:max-h-none">
              {match.seatSummaries
                .slice()
                .sort((a, b) => b.totalScore - a.totalScore)
                .map((s) => {
                  const isMe = s.seatIndex === match.mySeatIndex;
                  const isTurn =
                    match.mode === 'MYSTERY'
                      ? match.activeSeatIndex === s.seatIndex
                      : activeLot
                      ? activeLot.activeBidderSeatIndex === s.seatIndex
                      : match.auctionState?.nominatorSeatIndex === s.seatIndex;
                  return (
                    <div
                      key={s.seatIndex}
                      className={`p-1.5 rounded-lg border text-[10px] flex flex-col gap-0.5 ${
                        isMe
                          ? 'bg-amber-500/15 border-amber-400/50'
                          : 'bg-black/30 border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-white truncate flex items-center gap-1">
                          {isTurn && (
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                          )}
                          {s.displayName}
                          {isMe ? ' (You)' : ''}
                        </span>
                        <span className="font-black text-amber-300">{s.totalScore}</span>
                      </div>
                      <div className="flex items-center justify-between text-[9px] text-slate-400">
                        <span>
                          Hot {s.hotTeammateCount}/2 · {s.activatedPowerCount}P · {s.legendsCount}L
                        </span>
                        {match.mode === 'AUCTION' && typeof s.coins === 'number' && (
                          <span className="text-yellow-300 font-bold">{s.coins}c</span>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Activity Log */}
          <div className="phone:hidden flex-1 min-h-0 rounded-xl bg-[#1A1410] border border-white/10 p-2 flex flex-col gap-1 overflow-hidden">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
              Match Feed
            </span>
            <div className="flex-1 overflow-y-auto flex flex-col gap-1 pr-1">
              {match.logs.slice(0, 12).map((line, i) => (
                <div
                  key={`${i}-${line.slice(0, 12)}`}
                  className="text-[9.5px] leading-snug text-slate-300 border-b border-white/5 pb-1"
                >
                  {line}
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* CENTER: Hardwood 10-Slot Basketball Court */}
        <section className="flex-1 min-w-0 min-h-0 flex flex-col gap-2">
          {/* Active placement banner */}
          {activeIncomingPlayer && (
            <div
              className={`shrink-0 flex items-center justify-between gap-2 px-3 py-1.5 phone:py-1 rounded-xl bg-emerald-950/80 border border-emerald-400/70 text-emerald-100 text-xs phone:text-[10px] font-bold ${
                // On a phone the panel beside the court already says this for drawn and won cards
                tradePowerId || selectedRoulettePlayer ? '' : 'phone:hidden'
              }`}
            >
              <span>
                Select a highlighted slot on the court to place{' '}
                <strong className="text-white">{activeIncomingPlayer.player_name}</strong> (
                {activeIncomingPlayer.eligible_positions.join('/')})
              </span>
              {(tradePowerId || selectedRoulettePlayer) && (
                <button
                  type="button"
                  onClick={() => {
                    setTradePowerId(null);
                    setSelectedLegend(null);
                    setSelectedRoulettePlayer(null);
                  }}
                  className="px-2 py-0.5 rounded bg-black/40 border border-white/20 text-[10px] cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          )}

          <div className="flex-1 min-h-0">
            <NbaCourtLineup
              slots={match.mySlots}
              revealedSlotIds={
                match.mode === 'MYSTERY' ? match.mysteryState?.revealedSlotIds : undefined
              }
              hotTeammateSlotIds={match.myScore.hotTeammateSlotIds}
              incomingPlayer={activeIncomingPlayer}
              selectedSlot={selectedSlot}
              onSelectSlot={(slotId) =>
                setSelectedSlot((prev) => (prev === slotId ? null : slotId))
              }
              onSwapSlots={handleSwapSlots}
              onPlaceIncoming={handlePlaceIncomingOnCourt}
              onRevealSlot={(slotId) =>
                onSendAction({ type: 'NBA10_MYSTERY_REVEAL_SLOT', slotKey: slotId })
              }
              onInvalidAction={showToast}
            />
          </div>
        </section>

        {/* RIGHT RAIL: Mode Controls (Mystery or Auction) */}
        <aside className="w-56 xl:w-64 phone:w-48 shrink-0 flex flex-col gap-2 min-h-0">
          {match.mode === 'MYSTERY' && match.mysteryState && (
            <div className="flex-1 rounded-xl bg-[#1A1410] border border-amber-500/25 p-2.5 phone:p-1.5 flex flex-col gap-2.5 phone:gap-1.5 overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                  Mystery Draft
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase ${
                    isMyTurn
                      ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {isMyTurn ? 'Your Turn' : 'Waiting'}
                </span>
              </div>

              {/* Drawn Card Preview */}
              {match.mysteryState.drawnCard ? (
                <div className="flex flex-col items-center gap-2 phone:gap-1 p-2 phone:p-1.5 rounded-xl bg-black/40 border border-emerald-400/45">
                  <span className="text-[9.5px] font-black uppercase tracking-wider text-emerald-300">
                    Place on Court or Discard
                  </span>
                  <div className="w-28 h-40 phone:w-20 phone:h-24">
                    <NbaPlayerCard player={match.mysteryState.drawnCard} />
                  </div>
                  <div className="text-[9.5px] text-slate-300 text-center">
                    {findReplaceableSlotIds(match.mySlots, match.mysteryState.drawnCard).length}{' '}
                    compatible slot(s) highlighted
                  </div>
                  <button
                    type="button"
                    disabled={
                      match.mysteryState.pickedFromDiscardId ===
                      match.mysteryState.drawnCard.player_id
                    }
                    onClick={() => onSendAction({ type: 'NBA10_MYSTERY_DISCARD_DRAWN' })}
                    className="w-full py-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-500 disabled:opacity-40 text-white text-xs font-black cursor-pointer"
                  >
                    Discard Card
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {/* Draw Deck */}
                  <button
                    type="button"
                    disabled={!isMyTurn}
                    onClick={() => onSendAction({ type: 'NBA10_MYSTERY_DRAW' })}
                    className="w-full py-3 phone:py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#1B120C] font-black text-xs flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                  >
                    <Layers className="w-4 h-4" />
                    Draw Card ({match.mysteryState.deckCount} left)
                  </button>

                  {/* Shuffle Lineup */}
                  <button
                    type="button"
                    disabled={!isMyTurn || match.mysteryState.shufflesRemaining <= 0}
                    onClick={() => onSendAction({ type: 'NBA10_MYSTERY_SHUFFLE' })}
                    className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 border border-white/15 text-xs font-bold text-slate-100 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-amber-300" />
                    Shuffle Hidden ({match.mysteryState.shufflesRemaining} left)
                  </button>

                  {/* Discard Pile */}
                  <div className="p-2 rounded-xl bg-black/35 border border-white/10 flex flex-col items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Discard Pile ({match.mysteryState.discardCount})
                    </span>
                    {match.mysteryState.topDiscard ? (
                      <>
                        <div className="w-24 h-32 phone:w-20 phone:h-20">
                          <NbaPlayerCard player={match.mysteryState.topDiscard} compact />
                        </div>
                        <button
                          type="button"
                          disabled={!isMyTurn}
                          onClick={() => onSendAction({ type: 'NBA10_MYSTERY_TAKE_DISCARD' })}
                          className="w-full py-1.5 rounded-lg bg-sky-600/85 hover:bg-sky-500 disabled:opacity-40 text-white text-[11px] font-black cursor-pointer"
                        >
                          Take Discard
                        </button>
                      </>
                    ) : (
                      <div className="h-24 w-full rounded-lg border border-dashed border-white/15 flex items-center justify-center text-[10px] text-slate-500">
                        Empty
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {match.mode === 'AUCTION' && match.auctionState && (
            <div className="flex-1 rounded-xl bg-[#1A1410] border border-amber-500/25 p-2.5 phone:p-1.5 flex flex-col gap-2 phone:gap-1.5 min-h-0 overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-[11px] font-black uppercase tracking-wider text-amber-300">
                  <Gavel className="w-3.5 h-3.5" /> Auction<span className="phone:hidden">Floor</span>
                </span>
                <button
                  type="button"
                  disabled={
                    match.auctionState.rouletteUsed ||
                    match.auctionState.myCoins < match.auctionState.rouletteCost ||
                    Boolean(match.auctionState.rouletteSessionId)
                  }
                  onClick={() => onSendAction({ type: 'NBA10_AUCTION_ROULETTE_ACTIVATE' })}
                  className="flex items-center gap-1 px-2 phone:px-1 py-0.5 rounded whitespace-nowrap bg-purple-600/35 hover:bg-purple-600/55 disabled:opacity-35 border border-purple-400/50 text-[9.5px] font-black text-purple-100 cursor-pointer"
                >
                  <Dices className="w-3 h-3" />
                  Roulette ({match.auctionState.rouletteCost}c)
                </button>
              </div>

              {activeLot ? (
                <div className="flex flex-col items-center gap-2 phone:gap-1 p-2 phone:p-1.5 rounded-xl bg-black/45 border border-amber-400/45">
                  <div className="w-full flex items-center justify-between text-[10px]">
                    <span className="font-bold text-amber-200 uppercase">
                      Lot #{activeLot.lotNumber} · {activeLot.phase === 'BIDDING' ? 'Bidding' : 'Assign'}
                    </span>
                    {activeLot.phase === 'BIDDING' && (
                      <span className="font-mono font-black text-rose-300">{bidSecondsLeft}s</span>
                    )}
                  </div>
                  <div className="w-28 h-40 phone:w-20 phone:h-24">
                    <NbaPlayerCard player={activeLot.player} />
                  </div>
                  <div className="w-full text-center text-[11px] bg-white/5 rounded-lg p-1.5 border border-white/10">
                    <div className="font-black text-yellow-300 text-sm">
                      {activeLot.currentBid} coins
                    </div>
                    <div className="text-[9.5px] text-slate-300 truncate">
                      High bid: {activeLot.highestBidderName ?? 'No bids yet'}
                    </div>
                  </div>

                  {activeLot.phase === 'BIDDING' ? (
                    isMyTurn ? (
                      <div className="w-full flex gap-1.5">
                        <button
                          type="button"
                          disabled={match.auctionState.myCoins < minNextBid}
                          onClick={() =>
                            onSendAction({
                              type: 'NBA10_AUCTION_PLACE_BID',
                              amount: minNextBid,
                            })
                          }
                          className="flex-1 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-[#052E16] text-xs font-black cursor-pointer"
                        >
                          Bid {minNextBid}
                        </button>
                        <button
                          type="button"
                          onClick={() => onSendAction({ type: 'NBA10_AUCTION_PASS_BID' })}
                          className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
                        >
                          Pass
                        </button>
                      </div>
                    ) : (
                      <div className="text-[10px] text-slate-400 font-bold">
                        Waiting for active bidder…
                      </div>
                    )
                  ) : activeLot.winnerSeatIndex === match.mySeatIndex ? (
                    <div className="text-[10px] font-bold text-emerald-300 text-center">
                      You won! Click a highlighted court slot to assign.
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-400 font-bold">
                      Winner assigning player to court…
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex-1 min-h-0 flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={!isMyTurn}
                    onClick={() => onSendAction({ type: 'NBA10_AUCTION_PICK_DECK' })}
                    className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#1B120C] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    Draw Random Lot ({match.auctionState.deckCount})
                  </button>

                  <div className="flex gap-1 bg-black/40 p-0.5 rounded-lg border border-white/10">
                    <button
                      type="button"
                      onClick={() => setAuctionTab('MARKET')}
                      className={`flex-1 py-1 rounded text-[10px] font-black cursor-pointer ${
                        auctionTab === 'MARKET'
                          ? 'bg-amber-500 text-[#1B120C]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Market ({match.auctionState.marketListings.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuctionTab('DISCARD')}
                      className={`flex-1 py-1 rounded text-[10px] font-black cursor-pointer ${
                        auctionTab === 'DISCARD'
                          ? 'bg-amber-500 text-[#1B120C]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Discard ({match.auctionState.discardMarket.length})
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto flex flex-col gap-1 pr-1">
                    {(auctionTab === 'MARKET'
                      ? match.auctionState.marketListings
                      : match.auctionState.discardMarket
                    ).map((item) => {
                      const canFit =
                        findReplaceableSlotIds(match.mySlots, item.player).length > 0;
                      return (
                        <button
                          key={item.player.player_id}
                          type="button"
                          disabled={!isMyTurn || match.auctionState!.myCoins < item.minPrice}
                          onClick={() =>
                            onSendAction({
                              type: 'NBA10_AUCTION_NOMINATE',
                              playerId: item.player.player_id,
                              openingBid: item.minPrice,
                            })
                          }
                          className="w-full p-1.5 rounded-lg bg-black/35 hover:bg-white/10 disabled:opacity-40 border border-white/10 flex items-center justify-between gap-1.5 text-left cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-[10.5px] font-bold text-white truncate">
                              {item.player.player_name}
                            </div>
                            <div className="text-[9px] text-slate-400">
                              {item.player.eligible_positions.join('/')} ·{' '}
                              {item.player.franchise_abbreviation} · {item.player.rarity}
                              {!canFit ? ' (No fit)' : ''}
                            </div>
                          </div>
                          <span className="shrink-0 text-[10px] font-black text-yellow-300">
                            {item.minPrice}c
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      </main>

      {/* BOTTOM: 8 NBA Power Cards Bar */}
      <footer className="shrink-0 px-2 pb-2 pt-1 phone:px-1.5 phone:pb-1.5 bg-[#140F0C] border-t border-white/10">
        <NbaPowerCardBar
          statuses={match.myPowerStatuses}
          disabled={match.status !== 'PLAYING'}
          onActivateBonus={handleActivateBonus}
          onStartTrade={(pid) => {
            setTradePowerId(pid);
            setSelectedLegend(null);
            setLegendSearch('');
          }}
        />
      </footer>

      {/* LEGEND TRADE MODAL */}
      {tradePowerId && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[calc(var(--sh)*85)] rounded-2xl bg-[#1A130E] border border-amber-400/50 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-black text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  {NBA10_POWER_CARD_BY_ID[tradePowerId].name} — Legend Trade
                </h2>
                <p className="text-xs text-slate-300">
                  {selectedLegend
                    ? `Pick which slot to replace with ${selectedLegend.player_name} (${selectedLegend.eligible_positions.join('/')})`
                    : 'Choose any available retired NBA Legend (+10 base points)'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTradePowerId(null);
                  setSelectedLegend(null);
                }}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!selectedLegend ? (
              <div className="p-3 flex flex-col gap-2 min-h-0 flex-1 overflow-hidden">
                <input
                  value={legendSearch}
                  onChange={(e) => setLegendSearch(e.target.value)}
                  placeholder="Search Legends by name or position…"
                  className="w-full px-3 py-2 rounded-xl bg-black/45 border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
                />
                <div className="flex-1 overflow-y-auto grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 pr-1">
                  {filteredLegends.map((leg) => (
                    <div key={leg.player_id} className="h-36">
                      <NbaPlayerCard
                        player={leg}
                        compact
                        onClick={() => setSelectedLegend(leg)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-4 flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-24 h-32 shrink-0">
                    <NbaPlayerCard player={selectedLegend} compact />
                  </div>
                  <div className="flex-1 grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {findReplaceableSlotIds(match.mySlots, selectedLegend).map((slotId) => {
                      const cur = match.mySlots[slotId];
                      return (
                        <button
                          key={slotId}
                          type="button"
                          onClick={() => handlePlaceIncomingOnCourt(slotId)}
                          className="p-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-400/50 text-left cursor-pointer"
                        >
                          <div className="text-[10px] font-black text-emerald-300">
                            {NBA10_SLOT_BY_ID[slotId].shortLabel}
                          </div>
                          <div className="text-[10px] font-bold text-white truncate">
                            {cur ? cur.player_name : 'Empty'}
                          </div>
                          <div className="text-[9px] text-slate-300">
                            {cur ? `${cur.base_points} -> 10 pts` : '+10 pts'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedLegend(null)}
                  className="self-start flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 text-xs font-bold cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Choose Different Legend
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TRANSFER ROULETTE MODAL (Auction Mode) */}
      {match.mode === 'AUCTION' &&
        match.auctionState?.rouletteOptions &&
        match.auctionState.rouletteSessionId &&
        !selectedRoulettePlayer && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-xl rounded-2xl bg-[#1A130E] border border-purple-400/60 p-4 flex flex-col gap-3 shadow-2xl">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black text-purple-200 flex items-center gap-1.5">
                  <Dices className="w-4 h-4" /> Transfer Roulette — Pick 1 Player
                </h2>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {match.auctionState.rouletteOptions.map((opt) => (
                  <div key={opt.player_id} className="h-44">
                    <NbaPlayerCard
                      player={opt}
                      onClick={() => setSelectedRoulettePlayer(opt)}
                    />
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-slate-300 text-center">
                Select a player, then click any highlighted slot on your court to place them.
              </p>
            </div>
          </div>
        )}

      {/* RESULTS / LEADERBOARD / VIEW SQUADS OVERLAY */}
      {match.status === 'ENDED' && match.revealedSquads && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-5xl max-h-[calc(var(--sh)*90)] rounded-2xl bg-[#1A130E] border border-amber-400/50 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-3 bg-gradient-to-r from-amber-500/20 via-orange-500/15 to-transparent border-b border-white/10 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black text-white flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-400" />
                  NBA {match.mode === 'AUCTION' ? 'Auction' : 'Mystery'} Final Results
                </h2>
                <p className="text-xs text-amber-100/85">{match.finishReason}</p>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setResultsTab('LEADERBOARD')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer ${
                    resultsTab === 'LEADERBOARD'
                      ? 'bg-amber-500 text-[#1B120C]'
                      : 'bg-white/10 text-slate-200'
                  }`}
                >
                  Leaderboard
                </button>
                <button
                  type="button"
                  onClick={() => setResultsTab('SQUADS')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer ${
                    resultsTab === 'SQUADS'
                      ? 'bg-amber-500 text-[#1B120C]'
                      : 'bg-white/10 text-slate-200'
                  }`}
                >
                  View Squads
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-4">
              {resultsTab === 'LEADERBOARD' ? (
                <div className="flex flex-col gap-2">
                  {match.revealedSquads.map((sq) => {
                    const isWin = sq.finalRank === 1;
                    return (
                      <div
                        key={sq.seatIndex}
                        className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                          isWin
                            ? 'bg-amber-500/15 border-amber-400/70'
                            : 'bg-black/35 border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-8 h-8 rounded-full bg-black/50 border border-amber-400/40 flex items-center justify-center text-sm font-black text-amber-300">
                            #{sq.finalRank}
                          </span>
                          <div>
                            <div className="font-black text-white flex items-center gap-1.5">
                              {sq.displayName}
                              {isWin && <Crown className="w-4 h-4 text-amber-400" />}
                            </div>
                            <div className="text-[11px] text-slate-300">
                              Base {sq.score.basePoints} + Power {sq.score.powerBonusPoints} · Hot{' '}
                              {sq.score.hotTeammateCount}/2 · {sq.activatedPowerIds.length} Power
                              Cards · {sq.acquiredLegends.length} Legends
                            </div>
                            {sq.activatedPowerIds.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1">
                                {sq.activatedPowerIds.map((pid) => (
                                  <span
                                    key={pid}
                                    className="px-1.5 py-[1px] rounded bg-emerald-500/20 border border-emerald-400/40 text-[9px] font-bold text-emerald-200"
                                  >
                                    {NBA10_POWER_CARD_BY_ID[pid]?.name ?? pid}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <div className="text-2xl font-black text-amber-300 leading-none">
                              {sq.score.totalScore}
                            </div>
                            <div className="text-[9.5px] text-slate-400 font-bold uppercase">
                              pts
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setInspectedSeat(sq.seatIndex);
                              setResultsTab('SQUADS');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold cursor-pointer"
                          >
                            View
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {match.revealedSquads.map((sq) => (
                      <button
                        key={sq.seatIndex}
                        type="button"
                        onClick={() => setInspectedSeat(sq.seatIndex)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                          inspectedSeat === sq.seatIndex
                            ? 'bg-amber-500 text-[#1B120C]'
                            : 'bg-white/10 text-slate-200'
                        }`}
                      >
                        #{sq.finalRank} {sq.displayName} ({sq.score.totalScore})
                      </button>
                    ))}
                  </div>
                  {(() => {
                    const target =
                      match.revealedSquads.find((x) => x.seatIndex === inspectedSeat) ??
                      match.revealedSquads[0];
                    return (
                      <div className="h-[460px] phone:h-[270px]">
                        <NbaCourtLineup
                          slots={target.slots}
                          hotTeammateSlotIds={target.score.hotTeammateSlotIds}
                          interactive={false}
                        />
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-white/10 flex items-center justify-end gap-2">
              {room.isHost && (
                <>
                  <button
                    type="button"
                    onClick={() => onSendAction({ type: 'RETURN_TO_LOBBY' })}
                    className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
                  >
                    Back to Lobby
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendAction({ type: 'REMATCH' })}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#1B120C] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Rematch
                  </button>
                </>
              )}
              {!room.isHost && (
                <button
                  type="button"
                  onClick={() => onSendAction({ type: 'REMATCH' })}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#1B120C] text-xs font-black cursor-pointer"
                >
                  Vote Rematch ({room.rematchVotes.length})
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
