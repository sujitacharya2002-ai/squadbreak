import React from 'react';
import {
  CheckCircle2,
  Compass,
  Crown,
  Flame,
  Flag,
  Lock,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  Zap,
} from 'lucide-react';
import { NFL11_POWER_CARDS } from '../../data/nfl11Config';
import type { Nfl11PowerCardId, Nfl11PowerCardStatus } from '../../types/nfl11';

interface NflPowerCardBarProps {
  statuses: Nfl11PowerCardStatus[];
  onActivate: (powerId: Nfl11PowerCardId) => void;
  disabled?: boolean;
}

const POWER_ICONS: Record<Nfl11PowerCardId, React.ReactNode> = {
  PRO_BOWL: <Star className="w-3.5 h-3.5" />,
  CONFERENCE: <Flag className="w-3.5 h-3.5" />,
  CLUBSIDE: <Users className="w-3.5 h-3.5" />,
  GOLDEN_GRIDIRON: <Crown className="w-3.5 h-3.5" />,
  ELITEMAN: <Flame className="w-3.5 h-3.5" />,
  TOUCHDOWN_DUO: <Zap className="w-3.5 h-3.5" />,
  IRON_DEFENSE: <ShieldCheck className="w-3.5 h-3.5" />,
  FRANCHISE_TOUR: <Compass className="w-3.5 h-3.5" />,
};

export const NflPowerCardBar: React.FC<NflPowerCardBarProps> = ({
  statuses,
  onActivate,
  disabled = false,
}) => {
  const statusMap = new Map(statuses.map((s) => [s.id, s]));

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 phone:grid-cols-8 lg:grid-cols-8 gap-1.5 phone:gap-1">
      {NFL11_POWER_CARDS.map((card) => {
        const st = statusMap.get(card.id);
        const state = st?.state ?? 'LOCKED';
        const isReady = state === 'READY';
        const isActivated = state === 'ACTIVATED';
        const isProgress = state === 'IN_PROGRESS';

        const stateStyle = isActivated
          ? 'bg-emerald-950/80 border-emerald-400/80 text-emerald-100'
          : isReady
            ? 'bg-gradient-to-b from-amber-500/30 to-amber-950/85 border-amber-300 text-amber-50 shadow-md shadow-amber-400/25 animate-pulse hover:animate-none'
            : isProgress
              ? 'bg-slate-900/85 border-sky-400/45 text-slate-100'
              : 'bg-slate-950/75 border-white/10 text-slate-400 opacity-75';

        const pct = st ? Math.min(100, Math.round((st.current / Math.max(1, st.target)) * 100)) : 0;

        return (
          <button
            key={card.id}
            type="button"
            disabled={disabled || !isReady}
            onClick={() => onActivate(card.id)}
            title={`${card.name} — ${card.requirementText} → ${card.rewardLabel}`}
            className={`relative flex flex-col justify-between min-w-0 p-2 phone:p-1 rounded-xl border text-left transition-all min-h-[68px] phone:min-h-0 ${stateStyle} ${
              isReady && !disabled ? 'cursor-pointer hover:scale-[1.03]' : 'cursor-default'
            }`}
          >
            <div className="flex items-center justify-between gap-1 w-full">
              <span
                className="inline-flex items-center justify-center w-5 h-5 phone:w-4 phone:h-4 rounded-md bg-black/35 border border-white/15 shrink-0"
                style={{ color: isActivated ? '#34D399' : card.accentColor }}
              >
                {POWER_ICONS[card.id]}
              </span>
              <span
                className={`text-[8px] font-black tracking-wider uppercase px-1 py-[1px] rounded border shrink-0 ${
                  isActivated
                    ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                    : isReady
                      ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                      : 'bg-black/35 border-white/15 text-white/75'
                }`}
              >
                {card.category === 'TRADE' ? 'LEGEND' : `+${card.bonusPoints}`}
              </span>
            </div>

            <div className="mt-1 phone:mt-0.5 min-w-0 w-full">
              <div className="text-[10px] phone:text-[8.5px] font-extrabold leading-tight truncate text-white">
                {card.name}
              </div>
              <div className="flex items-center justify-between gap-1 mt-0.5 phone:mt-0">
                <span className="text-[8.5px] font-bold tabular-nums text-white/80 truncate">
                  {st?.progressLabel ?? `0/${card.targetCount}`}
                </span>
                {isActivated ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                ) : isReady ? (
                  <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
                ) : (
                  <Lock className="w-2.5 h-2.5 text-white/35 shrink-0" />
                )}
              </div>
            </div>

            <div className="w-full h-1 rounded-full bg-black/45 overflow-hidden mt-1">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${isActivated || isReady ? 100 : pct}%`,
                  backgroundColor: isActivated ? '#34D399' : isReady ? '#FCD34D' : card.accentColor,
                }}
              />
            </div>
          </button>
        );
      })}
    </div>
  );
};
