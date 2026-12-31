import React, { useEffect, useRef } from 'react';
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
  const hasBidder = reveal.originalWinnerSeat !== null;
  const iWasHighestBidder =
    reveal.originalWinnerSeat !== null && reveal.originalWinnerSeat === mySeatIndex;

  const card = (
    <div className="sb-hijack-card">
      <PlayerTradingCard card={player} isTeammate={isSpecialPlayerTeammate(player, specialCard)} disableInspect />
    </div>
  );

  return (
    <div
      role="status"
      aria-live="assertive"
      className="fixed inset-0 z-[var(--z-priority,90)] grid place-items-center bg-[#03081c]/82 backdrop-blur-sm"
    >
      {isRevealed ? (
        <div className="sb-hijack-box is-revealed">
          <div className="sb-hijack-flash pointer-events-none absolute inset-0" aria-hidden="true" />
          {card}
          <div className="sb-hijack-text">
            <p className="sb-hijack-kicker">{iAmHijacker ? 'Your Hijack worked' : 'Secret Hijack'}</p>
            <h2 className="sb-hijack-slam">Transfer hijacked!</h2>
            <p>
              <b>{iAmHijacker ? 'You' : reveal.hijackerName ?? 'A manager'}</b> took {player.name} for{' '}
              <b>{reveal.hijackPrice}C</b>
            </p>
            {reveal.originalWinnerSeat !== null && reveal.originalWinnerName && (
              <p className="sb-hijack-small">
                {iWasHighestBidder ? 'You keep your' : `${reveal.originalWinnerName} keeps their`} {reveal.originalBid}C
              </p>
            )}
            {reveal.displacedPlayerName && (
              <p className="sb-hijack-small">{reveal.displacedPlayerName} goes to Open Discard</p>
            )}
          </div>
        </div>
      ) : (
        <div className="sb-hijack-box sb-hijack-announce">
          {card}
          <div className="sb-hijack-text">
            <p className="sb-hijack-kicker">{hasBidder ? 'Highest bid' : 'Bidding closed'}</p>
            <h2>{hasBidder ? `${reveal.originalBid}C` : 'No bids'}</h2>
            <p>
              {hasBidder ? (
                <>
                  <b>{iWasHighestBidder ? 'You' : reveal.originalWinnerName ?? 'A manager'}</b>{' '}
                  {iWasHighestBidder ? 'lead' : 'leads'} for {player.name}
                </>
              ) : (
                `Nobody bid for ${player.name}`
              )}
            </p>
            <p className="sb-hijack-small">Confirming the transfer</p>
          </div>
        </div>
      )}
    </div>
  );
};
