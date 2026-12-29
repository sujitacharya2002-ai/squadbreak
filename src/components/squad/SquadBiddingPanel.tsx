import React, { useState } from 'react';
import { Clock, Gavel, Minus, Plus } from 'lucide-react';
import { AUCTION_BID_INCREMENT, AUCTION_BID_TURN_SECONDS } from '../../config/auctionConfig';
import { AUCTION_RULES } from '../../config/rulesConfig';
import type { SquadAuction, SquadMatch } from '../../types/squad';
import { AuctionTimerBar, BidMinimum } from '../AuctionModeArena';
import { AuctionPickButton, AuctionPickDeck } from '../AuctionStatus';
import { SquadCard, type SquadSport } from './squadSport';

interface SquadBiddingPanelProps {
  sport: SquadSport;
  match: SquadMatch;
  auction: SquadAuction;
  /** Null without a clock */
  secondsLeft: number | null;
  /** When the bid runs out, on this device's clock */
  expiresAt: number | null;
  isTeammate: boolean;
  onBid: (amount: number) => void;
  onPass: () => void;
  onPick: () => void;
}

const BIDDER_TONES = {
  wait: ['border-[#2563EB]/40 bg-[#020B26]/85 text-[#E0F2FE]', 'text-[#93C5FD]'],
  gold: ['border-[#F59E0B]/80 bg-[#3A2A06]/70 text-[#FEF3C7]', 'text-[#FDE047]'],
  out: ['border-rose-400/50 bg-rose-950/70 text-rose-200', 'text-rose-300'],
  thrower: ['border-slate-500/40 bg-slate-900/75 text-slate-300', 'text-slate-300'],
  passed: ['border-[#FB7185]/35 bg-[#020B26]/70 text-[#FDA4AF]/90', 'text-[#FDA4AF]'],
  leads: ['border-[#34D399]/65 bg-[#06301F]/75 text-[#A7F3D0]', 'text-[#6EE7B7]'],
} as const;

/** The player on sale, the bid controls and what every manager is doing. */
export const SquadBiddingPanel: React.FC<SquadBiddingPanelProps> = ({
  sport,
  match,
  auction,
  secondsLeft,
  expiresAt,
  isTeammate,
  onBid,
  onPass,
  onPick,
}) => {
  const me = match.mySeatIndex;
  const coins = auction.myCoins;
  const lot = auction.activeLot;
  const isLive = lot?.phase === 'BIDDING';
  const minimum = !lot ? 0 : lot.highestBidderSeat === null ? lot.basePrice : lot.currentBid + lot.minIncrement;
  const step = lot?.minIncrement ?? AUCTION_BID_INCREMENT;

  const [wanted, setWanted] = useState(0);
  const [draft, setDraft] = useState<string | null>(null);

  const isMyLocked = Boolean(
    match.seatSummaries.find((s) => s.seatIndex === me)?.squadLocked || auction.lockedSeats?.includes(me)
  );
  const isEligible = Boolean(isLive && lot.eligibleSeatIndices.includes(me));
  const isHighest = Boolean(lot && lot.highestBidderSeat === me);
  const canBid = isLive && !isMyLocked && isEligible && !isHighest && coins >= minimum;
  const canPass = isLive && !isMyLocked && isEligible && !isHighest && !lot.passedSeatIndices.includes(me);
  const bid = Math.max(minimum, Math.min(wanted, coins));
  const seatName = (seat: number | null | undefined) =>
    match.seatSummaries.find((s) => s.seatIndex === seat)?.displayName ?? 'Rival';

  const isLocked = (seat: number) =>
    Boolean(match.seatSummaries.find((s) => s.seatIndex === seat)?.squadLocked || auction.lockedSeats?.includes(seat));

  const isPicking = !lot && match.status === 'PLAYING';
  const isMyPick = isPicking && !isMyLocked && auction.nominatorSeatIndex === me;
  const note = !lot
    ? { tone: '', text: `${seatName(auction.nominatorSeatIndex)} PICKS`, hint: 'Next player soon' }
    : lot.phase === 'ASSIGN_SLOT'
    ? lot.winnerSeatIndex === me
      ? { tone: 'is-won', text: 'YOU WON!', hint: 'Tap the player to replace' }
      : { tone: '', text: `SOLD ${lot.currentBid}C`, hint: `to ${seatName(lot.winnerSeatIndex)}` }
    : isMyLocked
    ? { tone: '', text: 'SQUAD LOCKED', hint: 'Power cards still available' }
    : !isEligible
    ? { tone: '', text: 'TOO EXPENSIVE', hint: 'Waiting for the next player' }
    : isHighest
    ? { tone: '', text: `YOU LEAD ${lot.currentBid}C`, hint: 'Wait for countdown or higher bid' }
    : null;

  const bidderStatus = (seat: number): [string, keyof typeof BIDDER_TONES] => {
    if (isLocked(seat)) return ['LOCKED', 'gold'];
    if (!lot) return seat === auction.nominatorSeatIndex ? ['PICKING', 'gold'] : ['WAIT', 'wait'];
    if (lot.phase === 'ASSIGN_SLOT' && lot.winnerSeatIndex === seat) return [`WON ${lot.currentBid}C`, 'gold'];
    if (lot.highestBidderSeat === seat) return [`LEADS ${lot.currentBid}C`, 'leads'];
    if (lot.passedSeatIndices.includes(seat)) return ['PASSED', 'passed'];
    if (isLive && lot.eligibleSeatIndices.includes(seat)) return ['OPEN', 'wait'];
    return ['OUT', 'thrower'];
  };

  const setBid = (amount: number) => {
    setDraft(null);
    setWanted(amount);
  };

  return (
    <div className="sb-auction-bidding-panel">
      <div className="sb-auction-bidding-hdr">
        <Gavel aria-hidden="true" />
        <span>{isPicking ? 'PICK A PLAYER' : 'LIVE BIDDING'}</span>
        {isLive && lot?.bidExtended && (
          <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/60 font-mono text-[10px] font-black text-amber-200 uppercase">
            +5s EXT
          </span>
        )}
        {(isLive || isPicking) && secondsLeft !== null && (
          <span className="sb-auction-bidding-clock">
            <Clock aria-hidden="true" />
            <span className={secondsLeft <= 3 ? 'text-rose-200 animate-pulse font-black' : ''}>
              00:{String(secondsLeft).padStart(2, '0')}
            </span>
          </span>
        )}
      </div>
      {expiresAt !== null && (
        <div className="sb-auction-bid-timer">
          <AuctionTimerBar
            expiresAt={expiresAt}
            durationSec={isPicking ? AUCTION_RULES.pickSeconds : lot?.bidTurnDurationSec ?? AUCTION_BID_TURN_SECONDS}
            active={isLive || isPicking}
          />
        </div>
      )}

      <div className="sb-auction-bidding-body">
        <div className="sb-auction-lot">
          <div className="sb-auction-lot-card">
            {lot ? (
              <SquadCard sport={sport} player={lot.player} isTeammate={isTeammate} />
            ) : (
              <AuctionPickDeck variant={sport.deckVariant} isMyPick={isMyPick} onPick={onPick} />
            )}
          </div>

          <div className="sb-auction-bid-controls">
            {lot?.phase === 'ASSIGN_SLOT' ? (
              <BidMinimum label="PAID" amount={lot.currentBid} />
            ) : (
              <BidMinimum amount={lot ? minimum : null} />
            )}

            <div className="sb-auction-bid-stepper">
              <button
                type="button"
                aria-label="Decrease bid"
                disabled={!canBid || bid - step < minimum}
                onClick={() => setBid(bid - step)}
                className="sb-auction-bid-step sb-auction-bid-off"
              >
                <Minus aria-hidden="true" />
              </button>
              <input
                type={lot ? 'number' : 'text'}
                inputMode="numeric"
                aria-label="Bid amount in coins"
                disabled={!canBid}
                min={minimum}
                max={coins}
                step={step}
                value={lot ? draft ?? (isLive ? bid : lot.currentBid) : '-'}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setWanted(Number.parseInt(e.target.value, 10) || 0);
                }}
                onBlur={() => setDraft(null)}
                className="sb-auction-bid-input"
              />
              <button
                type="button"
                aria-label="Increase bid"
                disabled={!canBid || bid + step > coins}
                onClick={() => setBid(bid + step)}
                className="sb-auction-bid-step sb-auction-bid-off"
              >
                <Plus aria-hidden="true" />
              </button>
            </div>

            <div className="sb-auction-bid-chips">
              {[50, 100, 250, 500].map((more) => (
                <button
                  key={more}
                  type="button"
                  disabled={!canBid || bid + more > coins}
                  onClick={() => setBid(bid + more)}
                  className="sb-auction-bid-chip sb-auction-bid-off"
                >
                  +{more}
                </button>
              ))}
            </div>

            {isMyPick ? (
              <AuctionPickButton onPick={onPick} />
            ) : note ? (
              <div role="status" className={`sb-auction-bid-note ${note.tone}`}>
                <strong>{note.text}</strong>
                {note.hint && <span>{note.hint}</span>}
              </div>
            ) : (
              <div className="sb-auction-bid-actions">
                <button
                  type="button"
                  disabled={!canBid}
                  onClick={() => {
                    setBid(0);
                    onBid(bid);
                  }}
                  className="sb-auction-bid-btn sb-auction-bid-go sb-auction-bid-off"
                >
                  {coins < minimum ? `NEED ${minimum}C` : `BID ${bid}C`}
                </button>
                <button
                  type="button"
                  disabled={!canPass}
                  onClick={() => {
                    setBid(0);
                    onPass();
                  }}
                  className="sb-auction-bid-btn sb-auction-bid-pass sb-auction-bid-off"
                >
                  {lot?.passedSeatIndices.includes(me) ? 'PASSED' : 'PASS'}
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="sb-auction-bidder-grid" data-seats={match.seatSummaries.length}>
          {match.seatSummaries.map((seat) => {
            const [status, tone] = bidderStatus(seat.seatIndex);
            const [box, text] = BIDDER_TONES[tone];
            return (
              <div key={seat.seatIndex} className={`sb-auction-bidder ${box}`}>
                <span>{seat.seatIndex === me ? 'You' : seat.displayName.split(' ')[0]}</span>
                <span className={text}>{status}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
