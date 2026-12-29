import React, { useEffect, useState } from 'react';
import { Lock, Zap } from 'lucide-react';
import { AUCTION_RULES } from '../config/rulesConfig';
import { DeckCardBack } from './DeckCardBack';
import { ArenaMeter, ArenaPanel } from './ArenaPanels';

const CONFIRM_MS = 4000;

/** How many Hot teammates a manager has in an auction, and what too few of them cost. */
export const AuctionStatusPanel: React.FC<{ teammates: number; coins: number; locked: boolean }> = ({
  teammates,
  coins,
  locked,
}) => {
  const needed = AUCTION_RULES.minHotTeammates;
  const hasTeammates = teammates >= needed;
  const text = 'text-[clamp(12px,calc(0.9*var(--vw)),15px)] leading-tight';
  return (
    <ArenaPanel
      title="AUCTION STATUS"
      meta={locked ? 'LOCKED' : 'LIVE'}
      bodyClassName="px-[clamp(7px,calc(0.7*var(--vw)),10px)] py-[clamp(5px,calc(0.75*var(--vh)),9px)] space-y-[clamp(5px,calc(0.7*var(--vh)),8px)]"
    >
      <ArenaMeter
        label="Teammates"
        done={hasTeammates}
        progress={teammates / needed}
        value={hasTeammates ? 'DONE' : `${teammates}/${needed}`}
      />
      {!hasTeammates && (
        <p className={`${text} text-rose-200`}>
          Under {needed}: −{AUCTION_RULES.missingTeammatesPenalty} points
        </p>
      )}
      <p className={`${text} text-[#A9C2F0]`}>{locked ? 'Your squad is final' : `${coins.toLocaleString()} coins left`}</p>
    </ArenaPanel>
  );
};

const BUTTON =
  'min-w-0 h-full px-[clamp(5px,calc(0.6*var(--vw)),12px)] rounded-xl font-display flex flex-col items-center justify-center gap-[clamp(1px,calc(0.3*var(--vh)),4px)] transition-all overflow-hidden';
const OFF = 'border border-[#2563EB]/45 bg-[#071948] text-[#A9C2F0] cursor-not-allowed';
const TITLE =
  'flex items-center justify-center gap-1.5 text-[clamp(12px,calc(1.1*var(--vw)),18px)] font-black uppercase tracking-[0.04em] leading-none whitespace-nowrap';
const NOTE = 'text-[clamp(12px,calc(0.95*var(--vw)),15px)] font-bold leading-none truncate max-w-full';

/**
 * Direct buy and Lock squad, in the place that the final whistle has in other modes. Locking is final, so it takes a
 * second tap.
 */
export const AuctionActions: React.FC<{
  buyUsed: boolean;
  locked: boolean;
  /** Why the squad cannot be locked right now */
  lockBlocked?: string | null;
  onBuy: () => void;
  onLock?: () => void;
}> = ({ buyUsed, locked, lockBlocked = null, onBuy, onLock }) => {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const id = window.setTimeout(() => setAsking(false), CONFIRM_MS);
    return () => window.clearTimeout(id);
  }, [asking]);

  if (locked) {
    return (
      <div className={`${BUTTON} ${OFF} w-full`}>
        <span className={TITLE}>
          <Lock aria-hidden="true" className="w-[1.1em] h-[1.1em] shrink-0" />
          Squad locked
        </span>
        <span className={NOTE}>Waiting for the others</span>
      </div>
    );
  }
  return (
    <div className={`h-full grid gap-1.5 ${onLock ? 'grid-cols-2' : ''}`}>
      <button
        type="button"
        disabled={buyUsed}
        onClick={onBuy}
        title="Buy one player at once, without bidding. Once per match."
        className={`${BUTTON} ${
          buyUsed ? OFF : 'bg-gradient-to-b from-emerald-300 to-emerald-500 text-[#04281B] hover:brightness-105 cursor-pointer'
        }`}
      >
        <span className={TITLE}>
          <Zap aria-hidden="true" className="w-[1.1em] h-[1.1em] shrink-0" />
          Direct buy
        </span>
        <span className={NOTE}>{buyUsed ? 'Used' : '1 left'}</span>
      </button>
      {onLock && (
        <button
          type="button"
          disabled={Boolean(lockBlocked)}
          onClick={() => {
            if (asking) onLock();
            setAsking(!asking);
          }}
          title="Stop buying and keep this squad until the end"
          className={`${BUTTON} ${
            lockBlocked
              ? OFF
              : asking
              ? 'bg-gradient-to-b from-[#FEF08A] to-[#EAB308] text-[#3A2304] cursor-pointer'
              : 'bg-gradient-to-b from-[#E11D38] to-[#A50D26] text-white hover:brightness-110 cursor-pointer'
          }`}
        >
          <span className={TITLE}>
            <Lock aria-hidden="true" className="w-[1.1em] h-[1.1em] shrink-0" />
            {asking ? 'Tap again' : 'Lock squad'}
          </span>
          <span className={NOTE}>{lockBlocked ?? (asking ? 'You cannot undo it' : 'I am done buying')}</span>
        </button>
      )}
    </div>
  );
};

/** The deck in the place of the player on sale, while a manager picks who comes up next. */
export const AuctionPickDeck: React.FC<{
  variant: React.ComponentProps<typeof DeckCardBack>['variant'];
  isMyPick: boolean;
  onPick: () => void;
}> = ({ variant, isMyPick, onPick }) => (
  <DeckCardBack
    variant={variant}
    subtitle={isMyPick ? 'YOUR TURN' : 'NEXT PLAYER'}
    footerText={isMyPick ? 'PICK' : 'WAIT'}
    stackDepth={false}
    glow={isMyPick}
    disabled={!isMyPick}
    tooltip={isMyPick ? 'Pick a player to bid' : 'Wait for your turn'}
    onClick={onPick}
  />
);

export const AuctionPickButton: React.FC<{ onPick: () => void }> = ({ onPick }) => (
  <div className="sb-auction-bid-actions" style={{ gridTemplateColumns: '1fr' }}>
    <button type="button" onClick={onPick} className="sb-auction-bid-btn sb-auction-bid-go" style={{ whiteSpace: 'normal', lineHeight: 1.1 }}>
      Pick a player to bid
    </button>
  </div>
);
