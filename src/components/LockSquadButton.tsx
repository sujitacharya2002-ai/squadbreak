import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { computeTeammateBonusPoints } from '../config/rulesConfig';

interface LockSquadButtonProps {
  isLocked: boolean;
  /** Why it can't be locked now, in a few words */
  blockedBy?: string | null;
  hotTeammates: number;
  teammatesNeeded: number;
  missingPenalty: number;
  onLock: () => void;
}

/** Ends the auction for one manager. Locking is final, so it takes a second tap. */
export const LockSquadButton: React.FC<LockSquadButtonProps> = ({
  isLocked,
  blockedBy,
  hotTeammates,
  teammatesNeeded,
  missingPenalty,
  onLock,
}) => {
  const [isAsking, setIsAsking] = useState(false);
  const isBlocked = isLocked || Boolean(blockedBy);

  useEffect(() => {
    if (!isAsking) return;
    const timer = window.setTimeout(() => setIsAsking(false), 5000);
    return () => window.clearTimeout(timer);
  }, [isAsking]);
  useEffect(() => {
    if (isBlocked) setIsAsking(false);
  }, [isBlocked]);

  const bonus = computeTeammateBonusPoints(hotTeammates);
  const isShort = hotTeammates < teammatesNeeded;
  const detail = isLocked
    ? 'Waiting for the others'
    : blockedBy
    ? blockedBy
    : isAsking
    ? isShort
      ? `${hotTeammates}/${teammatesNeeded} teammates · -${missingPenalty}P`
      : 'You can’t change it after'
    : `${hotTeammates}/${teammatesNeeded} teammates${isShort ? ` · -${missingPenalty}P` : bonus > 0 ? ` · +${bonus}P` : ''}`;

  return (
    <button
      type="button"
      disabled={isBlocked}
      onClick={() => {
        if (!isAsking) {
          setIsAsking(true);
          return;
        }
        setIsAsking(false);
        onLock();
      }}
      className={`w-full h-full px-[clamp(6px,calc(0.8*var(--vw)),16px)] rounded-xl font-display flex flex-col items-center justify-center gap-[clamp(1px,calc(0.3*var(--vh)),4px)] transition-all overflow-hidden ${
        isAsking
          ? 'bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#EAB308] hover:brightness-105 text-[#3A2304] cursor-pointer'
          : isLocked
          ? 'bg-[#06301F] border border-[#34D399]/65 text-[#A7F3D0]'
          : `bg-gradient-to-b from-[#C8102E] to-[#8F0C20] border border-[#FB7185]/50 text-white ${
              isBlocked ? 'opacity-70 cursor-not-allowed' : 'hover:brightness-110 cursor-pointer'
            }`
      }`}
    >
      <span className="flex items-center justify-center gap-[clamp(5px,calc(0.55*var(--vw)),8px)]">
        <Lock aria-hidden="true" className="w-[clamp(13px,calc(1.4*var(--vw)),20px)] h-[clamp(13px,calc(1.4*var(--vw)),20px)] shrink-0" />
        <span className="text-[clamp(12px,calc(1.15*var(--vw)),19px)] font-black uppercase tracking-[0.06em] leading-none whitespace-nowrap">
          {isLocked ? 'Squad locked' : isAsking ? 'Tap again to lock' : 'Lock my squad'}
        </span>
      </span>
      <span className="font-mono text-[clamp(12px,calc(1.02*var(--vw)),17px)] font-extrabold uppercase tabular-nums leading-none truncate max-w-full opacity-85">
        {detail}
      </span>
    </button>
  );
};
