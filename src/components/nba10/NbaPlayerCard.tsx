import React from 'react';
import { Flame, Lock, Star } from 'lucide-react';
import { NBA10_DESIGNATED_ALL_STAR_SEASON, NBA10_RARITY_LABELS } from '../../data/nba10Config';
import type { Nba10Player, Nba10Rarity } from '../../types/nba10';
import { NbaPositionAvatar } from './NbaPositionAvatar';

interface NbaPlayerCardProps {
  player: Nba10Player;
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
  Nba10Rarity,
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
    bg: 'from-[#3E2723] via-[#2B1B17] to-[#1A100E]',
    border: 'border-[#A16244]/75',
    badgeBg: 'bg-[#A16244]/25 border-[#C48261]/45',
    badgeText: 'text-[#F0C9B0]',
    accent: '#D4946E',
    jersey: '#3B231D',
  },
  SILVER: {
    bg: 'from-[#334155] via-[#1E293B] to-[#0F172A]',
    border: 'border-[#94A3B8]/80',
    badgeBg: 'bg-[#94A3B8]/20 border-[#CBD5E1]/40',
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
    bg: 'from-[#3B1659] via-[#220E36] to-[#12071E]',
    border: 'border-[#C084FC]/90',
    badgeBg: 'bg-[#A855F7]/25 border-[#D8B4FE]/55',
    badgeText: 'text-[#F3E8FF]',
    accent: '#C084FC',
    jersey: '#2C1245',
  },
  LEGEND: {
    bg: 'from-[#5A1E1E] via-[#3A190C] to-[#180A06]',
    border: 'border-[#F59E0B]',
    badgeBg: 'bg-gradient-to-r from-[#F59E0B]/30 to-[#F43F5E]/30 border-[#FCD34D]/75',
    badgeText: 'text-[#FEF3C7]',
    accent: '#FCD34D',
    jersey: '#421614',
  },
};

export const NbaPlayerCard: React.FC<NbaPlayerCardProps> = React.memo(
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
          className={`group relative flex flex-col items-center justify-between w-full h-full rounded-xl border-2 border-amber-500/45 bg-gradient-to-b from-[#2A1B10] via-[#1C120B] to-[#120B07] text-amber-100/90 shadow-md transition-transform duration-150 hover:scale-[1.03] hover:border-amber-400 cursor-pointer overflow-hidden ${className}`}
        >
          <div className="w-full flex items-center justify-between px-1.5 pt-1">
            {slotLabel && (
              <span className="text-[9px] font-black tracking-wider text-amber-300/80 uppercase">
                {slotLabel}
              </span>
            )}
            <Lock className="w-3 h-3 text-amber-400/70 ml-auto" />
          </div>
          <div className="flex flex-col items-center justify-center gap-1 my-auto">
            <div className="w-9 h-9 phone:w-6 phone:h-6 rounded-full border border-amber-500/40 bg-amber-500/10 flex items-center justify-center group-hover:bg-amber-500/20">
              <span className="text-[11px] phone:text-[8px] font-black tracking-widest text-amber-300">NBA</span>
            </div>
            <span className="text-[9px] font-bold tracking-wider uppercase text-amber-200/75">
              Tap Reveal
            </span>
          </div>
          <div className="w-full h-1.5 bg-gradient-to-r from-transparent via-amber-500/40 to-transparent" />
        </button>
      );
    }

    const style = RARITY_STYLES[player.rarity] ?? RARITY_STYLES.BRONZE;
    const isAllStar =
      !player.is_legend &&
      player.all_star_seasons.includes(NBA10_DESIGNATED_ALL_STAR_SEASON);
    const posLabel = player.eligible_positions.join('/');
    const shortName =
      player.player_name.length > 15
        ? `${player.player_name.split(' ').slice(0, 1)[0][0]}. ${player.player_name
            .split(' ')
            .slice(1)
            .join(' ')}`
        : player.player_name;

    // Phone cards only have room for the last name
    const lastName = player.player_name.split(' ').slice(1).join(' ') || player.player_name;

    return (
      <div
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onClick={onClick}
        onKeyDown={(e) => {
          if (onClick && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onClick();
          }
        }}
        draggable={draggable}
        onDragStart={onDragStart}
        className={[
          'relative flex flex-col justify-between w-full h-full rounded-xl border-2 bg-gradient-to-b shadow-lg overflow-hidden select-none transition-all duration-150',
          style.bg,
          style.border,
          selected ? 'ring-2 ring-amber-300 ring-offset-1 ring-offset-[#1D120B] scale-[1.03]' : '',
          isHotTeammate ? 'ring-2 ring-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.45)]' : '',
          dimmed ? 'opacity-40 grayscale-[0.4]' : 'hover:scale-[1.02]',
          onClick || draggable ? 'cursor-pointer' : '',
          compact ? 'p-1' : 'p-1.5',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {/* Top Row: Points + Franchise/All-Star left, Position badge strictly top-right */}
        <div className="flex items-start justify-between gap-1 z-10">
          <div className="flex items-center gap-1 min-w-0">
            <span
              className={`px-1 py-[1px] rounded text-[9px] font-black leading-tight border ${style.badgeBg} ${style.badgeText}`}
            >
              +{player.base_points}
            </span>
            {isAllStar && (
              <span
                title={`${NBA10_DESIGNATED_ALL_STAR_SEASON} NBA All-Star`}
                className="flex items-center justify-center w-3.5 h-3.5 rounded-full bg-amber-400/25 border border-amber-300/70"
              >
                <Star className="w-2.5 h-2.5 text-amber-300 fill-amber-300" />
              </span>
            )}
            {isHotTeammate && (
              <span
                title="Hot Player Teammate"
                className="flex items-center justify-center w-3.5 h-3.5 rounded-full bg-emerald-500/25 border border-emerald-400/80"
              >
                <Flame className="w-2.5 h-2.5 text-emerald-300" />
              </span>
            )}
          </div>

          <span className="shrink-0 px-1 py-[1px] rounded bg-black/55 border border-white/15 text-[8px] font-black tracking-wide text-white leading-tight">
            {posLabel}
          </span>
        </div>

        {/* Center: Faceless position-specific basketball avatar */}
        <div className="relative flex-1 flex items-center justify-center min-h-0 -my-0.5">
          <NbaPositionAvatar
            avatarType={player.avatar_type}
            accentColor={style.accent}
            jerseyColor={style.jersey}
            className="w-[84%] h-[84%] max-w-[66px] max-h-[66px] drop-shadow-md"
          />
        </div>

        {/* Bottom Info Block: Name + Franchise abbr + Rarity */}
        <div className="z-10 flex flex-col gap-[1px] bg-black/45 rounded-lg px-1.5 py-1 phone:px-1 phone:py-0.5 border border-white/10">
          <div className="text-[10px] font-extrabold text-white leading-tight truncate text-center">
            <span className="phone:hidden">{shortName}</span>
            <span className="hidden phone:inline">{lastName}</span>
          </div>
          <div className="flex items-center justify-between gap-1 text-[8px] font-bold tracking-wider uppercase leading-none">
            <span className={player.is_legend ? 'text-amber-300' : 'text-slate-300'}>
              {player.franchise_abbreviation}
            </span>
            <span className={style.badgeText}>{NBA10_RARITY_LABELS[player.rarity]}</span>
          </div>
        </div>
      </div>
    );
  }
);

NbaPlayerCard.displayName = 'NbaPlayerCard';
