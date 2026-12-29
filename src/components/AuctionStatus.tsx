import React from 'react';
import { Zap } from 'lucide-react';
import { AUCTION_RULES } from '../config/rulesConfig';
import { ArenaMeter, ArenaPanel } from './ArenaPanels';

/** What a manager still has to do in an auction: fill the squad, and find enough Hot teammates. */
export const AuctionStatusPanel: React.FC<{ cards: number; squadSize: number; teammates: number }> = ({
  cards,
  squadSize,
  teammates,
}) => {
  const needed = AUCTION_RULES.minHotTeammates;
  const isFull = cards >= squadSize;
  const hasTeammates = teammates >= needed;
  return (
    <ArenaPanel
      title="AUCTION STATUS"
      meta={isFull ? 'LOCKED' : 'LIVE'}
      bodyClassName="px-[clamp(7px,calc(0.7*var(--vw)),10px)] py-[clamp(5px,calc(0.75*var(--vh)),9px)] space-y-[clamp(5px,calc(0.7*var(--vh)),8px)]"
    >
      <ArenaMeter label="Squad" done={isFull} progress={cards / squadSize} value={isFull ? 'DONE' : `${cards}/${squadSize}`} />
      <ArenaMeter
        label="Teammates"
        done={hasTeammates}
        progress={teammates / needed}
        value={hasTeammates ? 'DONE' : `${teammates}/${needed}`}
      />
      {!hasTeammates && (
        <p className="text-[clamp(12px,calc(0.9*var(--vw)),15px)] leading-tight text-rose-200">
          Under {needed}: −{AUCTION_RULES.missingTeammatesPenalty} points
        </p>
      )}
    </ArenaPanel>
  );
};

/** Buys one player per match without bidding. It has the place that the final whistle has in other modes. */
export const DirectBuyButton: React.FC<{ used: boolean; locked: boolean; onClick: () => void }> = ({
  used,
  locked,
  onClick,
}) => {
  const isOpen = !used && !locked;
  return (
    <button
      type="button"
      disabled={!isOpen}
      onClick={onClick}
      title={isOpen ? 'Buy one player at once, without bidding. Once per match.' : undefined}
      className={`w-full h-full px-[clamp(6px,calc(0.8*var(--vw)),16px)] rounded-xl font-display flex flex-col items-center justify-center gap-[clamp(1px,calc(0.3*var(--vh)),4px)] transition-all overflow-hidden ${
        isOpen
          ? 'bg-gradient-to-b from-emerald-300 to-emerald-500 text-[#04281B] hover:brightness-105 cursor-pointer'
          : 'border border-[#2563EB]/45 bg-[#071948] text-[#A9C2F0] cursor-not-allowed'
      }`}
    >
      <span className="flex items-center justify-center gap-1.5 text-[clamp(12px,calc(1.15*var(--vw)),19px)] font-black uppercase tracking-[0.06em] leading-none whitespace-nowrap">
        {!locked && <Zap aria-hidden="true" className="w-[1.1em] h-[1.1em] shrink-0" />}
        {locked ? 'Squad locked' : 'Direct buy'}
      </span>
      <span className="text-[clamp(12px,calc(1*var(--vw)),16px)] font-bold leading-none truncate max-w-full">
        {locked ? 'Waiting for rivals' : used ? 'Used this match' : '1 left, no bidding'}
      </span>
    </button>
  );
};
