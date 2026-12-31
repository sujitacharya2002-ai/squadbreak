import React, { useEffect, useRef } from 'react';
import { Gavel, ShieldCheck, Zap } from 'lucide-react';
import type { PlayerCard } from '../data/gddData';
import type { AuctionHijackRevealState } from '../types/multiplayer';
import { isSpecialPlayerTeammate } from '../data/playerMetadata';
import { PlayerTradingCard } from './PlayerTradingCard';
import { playCardPlace, playGameUpChime } from '../utils/soundFx';

interface HijackRevealOverlayProps {
  reveal: AuctionHijackRevealState;
  player: PlayerCard;
  specialCard: PlayerCard | null;
  mySeatIndex: number;
  soundEnabled: boolean;
}

export const HijackRevealOverlay: React.FC<HijackRevealOverlayProps> = ({
  reveal,
  player,
  specialCard,
  mySeatIndex,
  soundEnabled,
}) => {
  const announcedRef = useRef(false);
  const revealedRef = useRef(false);

  useEffect(() => {
    if (reveal.stage === 'ANNOUNCING' && !announcedRef.current) {
      announcedRef.current = true;
      playCardPlace(soundEnabled);
    }
    if (reveal.stage === 'REVEALED' && !revealedRef.current) {
      revealedRef.current = true;
      playGameUpChime(soundEnabled);
    }
  }, [reveal.stage, soundEnabled]);

  const isRevealed = reveal.stage === 'REVEALED';
  const iAmHijacker = isRevealed && reveal.hijackerSeat === mySeatIndex;
  const iWasHighestBidder =
    reveal.originalWinnerSeat !== null && reveal.originalWinnerSeat === mySeatIndex;

  return (
    <div
      role="status"
      aria-live="assertive"
      className="fixed inset-0 z-[var(--z-priority,90)] flex items-center justify-center p-4 bg-[#03081c]/82 backdrop-blur-sm"
    >
      {isRevealed ? (
        <div className="sb-hijack-stage relative w-full max-w-[540px] rounded-2xl border-2 border-[#FFD23F]/85 bg-[radial-gradient(circle_at_50%_18%,#7f1d1d_0%,#1e0a24_48%,#050b1f_100%)] px-6 py-7 sm:px-8 sm:py-8 text-center text-white shadow-[0_32px_90px_rgba(0,0,0,0.85),0_0_64px_rgba(244,63,94,0.45)] overflow-hidden">
          <div className="sb-hijack-flash pointer-events-none absolute inset-0" aria-hidden="true" />

          <div className="relative z-10 flex flex-col items-center">
            <div className="inline-flex items-center gap-2 text-[#FFD23F] mb-2">
              <Zap className="h-6 w-6 fill-current" aria-hidden="true" />
              <span className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-[0.22em]">
                {iAmHijacker ? 'YOUR HIJACK SUCCEEDED' : 'SECRET HIJACK REVEALED'}
              </span>
              <Zap className="h-6 w-6 fill-current" aria-hidden="true" />
            </div>

            <h2 className="sb-hijack-slam font-display text-3xl sm:text-4xl font-black uppercase tracking-tight text-white drop-shadow-[0_6px_24px_rgba(244,63,94,0.75)]">
              TRANSFER HIJACKED!
            </h2>

            <p className="mt-2 text-base sm:text-lg font-semibold text-amber-100">
              <strong className="text-[#FFD23F]">
                {iAmHijacker ? 'You' : reveal.hijackerName ?? 'A manager'}
              </strong>{' '}
              acquired <strong className="text-white">{player.name}</strong> for{' '}
              <strong className="font-mono tabular-nums text-[#FFD23F]">
                {reveal.hijackPrice}C
              </strong>
            </p>

            <div className="sb-hijack-card my-5 w-[148px] sm:w-[166px] drop-shadow-[0_18px_36px_rgba(0,0,0,0.75)]">
              <PlayerTradingCard
                card={player}
                isTeammate={isSpecialPlayerTeammate(player, specialCard)}
                disableInspect
              />
            </div>

            {reveal.originalWinnerSeat !== null && reveal.originalWinnerName && (
              <div className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-200">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                <span>
                  {iWasHighestBidder ? 'You keep' : `${reveal.originalWinnerName} keeps`} all{' '}
                  <strong className="font-mono tabular-nums text-white">
                    {reveal.originalBid}C
                  </strong>
                </span>
              </div>
            )}

            {reveal.displacedPlayerName && (
              <p className="mt-2 text-xs text-rose-100/75">
                {reveal.displacedPlayerName} leaves the squad for Discard Bidding
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="sb-hijack-announce relative w-full max-w-[460px] rounded-2xl border border-[#F59E0B]/70 bg-[radial-gradient(circle_at_50%_20%,#1e3a8a_0%,#091642_55%,#040a21_100%)] px-6 py-7 sm:px-8 sm:py-8 text-center text-white shadow-[0_28px_80px_rgba(0,0,0,0.8)]">
          <div className="flex flex-col items-center">
            <Gavel className="h-8 w-8 text-[#FDE047] mb-2" aria-hidden="true" />
            <p className="font-display text-xs font-extrabold uppercase tracking-[0.2em] text-amber-200/90">
              {reveal.originalWinnerSeat !== null ? 'HIGHEST BIDDER' : 'AUCTION CLOSED'}
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-black text-white text-balance">
              {reveal.originalWinnerSeat !== null
                ? `${iWasHighestBidder ? 'You' : reveal.originalWinnerName ?? 'Manager'} — ${reveal.originalBid}C`
                : 'No Bids Placed'}
            </h2>
            <p className="mt-1 text-sm font-medium text-blue-200/85">
              {reveal.originalWinnerSeat !== null
                ? `Confirming transfer for ${player.name}...`
                : `Finalizing ${player.name}...`}
            </p>

            <div className="my-5 w-[138px] sm:w-[154px] drop-shadow-[0_14px_30px_rgba(0,0,0,0.65)]">
              <PlayerTradingCard
                card={player}
                isTeammate={isSpecialPlayerTeammate(player, specialCard)}
                disableInspect
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
