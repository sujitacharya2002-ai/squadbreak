import React from 'react';
import {
  Award,
  CheckCircle2,
  Compass,
  Crown,
  Flame,
  Globe,
  Lock,
  Shield,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { NBA10_POWER_CARDS } from '../../data/nba10Config';
import type { Nba10PowerCardId, Nba10PowerCardStatus } from '../../types/nba10';

interface NbaPowerCardBarProps {
  statuses: readonly Nba10PowerCardStatus[];
  onActivateBonus: (powerId: Nba10PowerCardId) => void;
  onStartTrade: (powerId: 'CLUBSIDE' | 'GOLDEN_HOOPS') => void;
  disabled?: boolean;
}

const POWER_ICONS: Record<Nba10PowerCardId, React.ComponentType<{ className?: string }>> = {
  ALL_STARS: Star,
  CONFERENCE: Compass,
  CLUBSIDE: Users,
  GOLDEN_HOOPS: Award,
  ELITEMAN: Crown,
  BACKCOURT_KINGS: Flame,
  FRONTCOURT_FORCE: Shield,
  FRANCHISE_TOUR: Globe,
};

/**
 * Displays all 8 NBA Power Cards with live progress, reward badge,
 * 4 visual states (Locked, In Progress, Ready, Activated), and manual click-to-activate.
 */
export const NbaPowerCardBar: React.FC<NbaPowerCardBarProps> = ({
  statuses,
  onActivateBonus,
  onStartTrade,
  disabled = false,
}) => {
  const statusMap = new Map<Nba10PowerCardId, Nba10PowerCardStatus>();
  statuses.forEach((s) => statusMap.set(s.id, s));

  return (
    <div className="grid grid-cols-2 phone:grid-cols-8 xl:grid-cols-8 gap-1.5 phone:gap-1 w-full">
      {NBA10_POWER_CARDS.map((def) => {
        const st = statusMap.get(def.id);
        const state = st?.state ?? 'LOCKED';
        const Icon = POWER_ICONS[def.id];
        const isReady = state === 'READY' && Boolean(st?.canActivate) && !disabled;
        const isActivated = state === 'ACTIVATED';
        const pct = st ? Math.min(100, Math.round((st.current / Math.max(1, st.target)) * 100)) : 0;

        const handleClick = () => {
          if (!isReady) return;
          if (def.category === 'TRADE' && (def.id === 'CLUBSIDE' || def.id === 'GOLDEN_HOOPS')) {
            onStartTrade(def.id);
          } else {
            onActivateBonus(def.id);
          }
        };

        return (
          <button
            key={def.id}
            type="button"
            disabled={!isReady}
            onClick={handleClick}
            title={def.description}
            className={[
              'relative flex flex-col justify-between p-2 phone:p-1 rounded-xl phone:rounded-lg border text-left transition-all duration-150 overflow-hidden',
              isActivated
                ? 'bg-emerald-950/60 border-emerald-500/70 text-emerald-100 cursor-default'
                : isReady
                ? 'bg-amber-950/80 border-amber-300 text-amber-50 shadow-[0_0_16px_rgba(251,191,36,0.45)] hover:scale-[1.03] cursor-pointer animate-pulse'
                : state === 'IN_PROGRESS'
                ? 'bg-[#1A1614]/90 border-white/15 text-slate-200 cursor-default'
                : 'bg-[#12100F]/80 border-white/10 text-slate-400 cursor-default opacity-80',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1 min-w-0">
                <Icon className="phone:hidden w-3.5 h-3.5 shrink-0 text-amber-300" />
                <span className="text-[10px] phone:text-[9px] font-black tracking-tight truncate">
                  {def.name}
                </span>
              </div>
              {isActivated ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
              ) : isReady ? (
                <Sparkles className="w-3.5 h-3.5 shrink-0 text-amber-300" />
              ) : state === 'LOCKED' ? (
                <Lock className="w-3 h-3 shrink-0 opacity-60" />
              ) : null}
            </div>

            {/* Requirement */}
            <div className="text-[8.5px] leading-tight text-slate-300/90 mt-1 line-clamp-1 phone:hidden">
              {def.requirementText}
            </div>

            {/* Progress bar */}
            <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden mt-1.5 phone:mt-1">
              <div
                className={`h-full transition-all duration-300 ${
                  isActivated || isReady ? 'bg-emerald-400' : 'bg-amber-400/80'
                }`}
                style={{ width: `${isActivated ? 100 : pct}%` }}
              />
            </div>

            {/* Footer: Progress label + Reward */}
            <div className="flex items-center justify-between gap-1 mt-1">
              <span className="text-[8.5px] font-bold text-slate-300 truncate">
                {isActivated ? 'Activated' : isReady ? 'Activate!' : st?.progressLabel ?? `0/${def.targetCount}`}
              </span>
              <span
                className={`phone:hidden shrink-0 px-1 py-[1px] rounded text-[8px] font-black ${
                  def.category === 'TRADE'
                    ? 'bg-orange-500/25 text-orange-200 border border-orange-400/40'
                    : 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                }`}
              >
                {def.rewardLabel}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
};
