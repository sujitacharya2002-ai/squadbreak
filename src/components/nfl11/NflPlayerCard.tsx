import React from 'react';
import { Flame, Lock, Star } from 'lucide-react';
import { NFL11_DESIGNATED_PRO_BOWL_SEASON, NFL11_RARITY_LABELS } from '../../data/nfl11Config';
import type { Nfl11Player, Nfl11Rarity } from '../../types/nfl11';
import { NflPositionAvatar } from './NflPositionAvatar';

interface NflPlayerCardProps {
  player: Nfl11Player;
  hidden?: boolean;
  isHotTeammate?: boolean;
  selected?: boolean;
  dimmed?: boolean;
  compact?: boolean;
  slotLabel?: string;
  onClick?: () => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  className?: string;
}

const RARITY_STYLES: Record<
  Nfl11Rarity,
  {
    bg: string;
    border: string;
    badgeBg: string;
    badgeText: string;
    accent: string;
    jersey: string;
  }
> = {
  BRONZE: {
    bg: 'from-[#3B261E] via-[#271813] to-[#170E0B]',
    border: 'border-[#A16244]/75',
    badgeBg: 'bg-[#A16244]/25 border-[#C48261]/50',
    badgeText: 'text-[#F0C9B0]',
    accent: '#D4946E',
    jersey: '#3B231D',
  },
  SILVER: {
    bg: 'from-[#334155] via-[#1E293B] to-[#0F172A]',
    border: 'border-[#94A3B8]/80',
    badgeBg: 'bg-[#94A3B8]/20 border-[#CBD5E1]/45',
    badgeText: 'text-[#E2E8F0]',
    accent: '#CBD5E1',
    jersey: '#263447',
  },
  GOLD: {
    bg: 'from-[#4E380B] via-[#2F2107] to-[#191204]',
    border: 'border-[#EAB308]/85',
    badgeBg: 'bg-[#EAB308]/20 border-[#FACC15]/55',
    badgeText: 'text-[#FEF08A]',
    accent: '#FACC15',
    jersey: '#3A2809',
  },
  ELITE: {
    bg: 'from-[#1B2B5C] via-[#121D42] to-[#0B1128]',
    border: 'border-[#60A5FA]/90',
    badgeBg: 'bg-[#3B82F6]/25 border-[#93C5FD]/55',
    badgeText: 'text-[#DBEAFE]',
    accent: '#60A5FA',
    jersey: '#172554',
  },
  LEGEND: {
    bg: 'from-[#5A1E1E] via-[#3A190C] to-[#180A06]',
    border: 'border-[#F59E0B]',
    badgeBg: 'bg-gradient-to-r from-[#F59E0B]/30 to-[#DC2626]/30 border-[#FCD34D]/80',
    badgeText: 'text-[#FEF3C7]',
    accent: '#FCD34D',
    jersey: '#421614',
  },
};

export const NflPlayerCard: React.FC<NflPlayerCardProps> = React.memo(
  ({
    player,
    hidden = false,
    isHotTeammate = false,
    selected = false,
    dimmed = false,
    compact = false,
    slotLabel,
    onClick,
    draggable = false,
    onDragStart,
    className = '',
  }) => {
    if (hidden) {
      return (
        <button
          type="button"
          onClick={onClick}
          className={`group relative flex flex-col items-center justify-between w-full h-full rounded-xl border-2 border-emerald-400/45 bg-gradient-to-b from-[#0E241A] via-[#0B1B13] to-[#07110C] text-emerald-100/90 shadow-md transition-transform duration-150 hover:scale-[1.03] hover:border-emerald-300 cursor-pointer overflow-hidden ${className}`}
        >
          <div className="w-full flex items-center justify-between px-1.5 pt-1">
            {slotLabel && (
              <span className="text-[9px] font-black tracking-wider text-emerald-300/85 uppercase">
                {slotLabel}
              </span>
            )}
            <Lock className="w-3 h-3 text-emerald-400/70 ml-auto" />
          </div>
          <div className="flex flex-col items-center justify-center gap-0.5 my-auto">
            <div className="w-8 h-8 rounded-full border border-emerald-400/45 bg-emerald-500/10 flex items-center justify-center group-hover:bg-emerald-500/20">
              <span className="text-[10px] font-black tracking-widest text-emerald-200">NFL</span>
            </div>
            <span className="text-[8.5px] font-bold tracking-wider uppercase text-emerald-200/75">
              Tap Reveal
            </span>
          </div>
          <div className="w-full h-1 bg-gradient-to-r from-transparent via-emerald-400/45 to-transparent" />
        </button>
      );
    }

    const style = RARITY_STYLES[player.rarity] ?? RARITY_STYLES.BRONZE;
    const isProBowler =
      !player.is_legend &&
      player.pro_bowl_seasons.includes(NFL11_DESIGNATED_PRO_BOWL_SEASON);
    const posLabel = player.eligible_positions.join('/');
    const shortName = (() => {
      const parts = player.player_name.trim().split(/\s+/);
      if (parts.length <= 1 || player.player_name.length <= 12) return player.player_name;
      return `${parts[0][0]}. ${parts.slice(1).join(' ')}`;
    })();

    return (
      <div
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick?.();
          }
        }}
        draggable={draggable}
        onDragStart={onDragStart}
        title={`${player.player_name} • ${posLabel} • ${player.is_legend ? 'NFL Legend' : `${player.franchise_name ?? player.franchise_abbreviation} (${player.conference ?? ''})`} • ${NFL11_RARITY_LABELS[player.rarity]} (${player.base_points} pts)${isProBowler ? ` • ${NFL11_DESIGNATED_PRO_BOWL_SEASON} Pro Bowl` : ''}`}
        className={`relative flex flex-col justify-between w-full h-full rounded-xl border-2 bg-gradient-to-b ${style.bg} ${
          selected
            ? 'border-cyan-300 ring-2 ring-cyan-400/70 scale-[1.03] shadow-lg shadow-cyan-500/25'
            : isHotTeammate
              ? 'border-emerald-400 ring-2 ring-emerald-400/75 shadow-lg shadow-emerald-500/25'
              : style.border
        } ${dimmed ? 'opacity-40 grayscale-[0.45]' : 'opacity-100 hover:brightness-110'} transition-all duration-150 select-none overflow-hidden ${
          draggable ? 'cursor-grab active:cursor-grabbing' : onClick ? 'cursor-pointer' : ''
        } ${className}`}
      >
        {/* Top bar: Slot/Franchise abbr left, Position badge top-right */}
        <div className="flex items-center justify-between gap-1 px-1.5 pt-1 z-10">
          <div className="flex items-center gap-0.5 min-w-0">
            {isHotTeammate && <Flame className="w-2.5 h-2.5 text-emerald-400 shrink-0" />}
            <span className="text-[8.5px] font-black tracking-wider uppercase text-white/90 truncate">
              {player.is_legend ? 'LEG' : player.franchise_abbreviation}
            </span>
          </div>
          <span
            className={`px-1 py-[1px] rounded text-[8px] font-black tracking-wide border ${style.badgeBg} ${style.badgeText} shrink-0`}
          >
            {posLabel}
          </span>
        </div>

        {/* Center faceless football avatar + Pro Bowl star */}
        <div className="relative flex-1 flex items-center justify-center min-h-0 -my-0.5">
          <NflPositionAvatar
            avatarType={player.avatar_type}
            accentColor={style.accent}
            jerseyColor={style.jersey}
            className={compact ? 'w-10 h-10' : 'w-12 h-12'}
          />
          {isProBowler && (
            <span
              className="absolute top-0 left-1 inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-amber-400/25 border border-amber-300/80"
              title={`${NFL11_DESIGNATED_PRO_BOWL_SEASON} Pro Bowl`}
            >
              <Star className="w-2 h-2 text-amber-300 fill-amber-300" />
            </span>
          )}
          {slotLabel && (
            <span className="absolute bottom-0 left-1 text-[7.5px] font-bold tracking-wider uppercase text-white/55">
              {slotLabel}
            </span>
          )}
          <span
            className="absolute bottom-0 right-1 text-[9.5px] font-black tabular-nums leading-none"
            style={{ color: style.accent }}
          >
            +{player.base_points}
          </span>
        </div>

        {/* Bottom nameplate */}
        <div className="px-1.5 pb-1 pt-0.5 bg-black/50 border-t border-white/10 text-center">
          <div className="text-[9.5px] font-extrabold text-white leading-tight truncate">
            {shortName}
          </div>
          {!compact && (
            <div className="flex items-center justify-center gap-1 mt-[1px]">
              <span
                className="text-[7px] font-black tracking-widest uppercase"
                style={{ color: style.accent }}
              >
                {NFL11_RARITY_LABELS[player.rarity]}
              </span>
              {!player.is_legend && player.conference && (
                <span className="text-[7px] font-bold text-white/55">• {player.conference}</span>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
);
