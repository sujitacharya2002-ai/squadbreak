import React, { useId } from 'react';
import {
  CRICKET_ROLES,
  getCricketTeamLabel,
  type CricketCatalogPlayer,
  type CricketTier,
} from '../data/cricketConfig';
import { CountryFlag } from './CountryFlag';
import { CricketRoleFigure } from './CricketRoleFigure';
import { fitCardFontSize, splitCardDisplayName } from './PlayerTradingCard';

interface TierLook {
  /** Metal frame, light to dark. */
  frame: [string, string, string];
  edge: string;
  glow: string;
  /** Behind the player, centre to corner. */
  backdrop: [string, string, string];
  streak: string;
  label: string;
}

const TIER_LOOKS: Record<CricketTier, TierLook> = {
  BRONZE: {
    frame: ['#FFD2AE', '#CF7440', '#6E2F10'],
    edge: '#FFE3CC',
    glow: 'rgba(224, 122, 62, 0.55)',
    backdrop: ['#F0894A', '#A3481A', '#3F1604'],
    streak: '#FFD9B8',
    label: '#FFE9D8',
  },
  SILVER: {
    frame: ['#FFFFFF', '#AEB3BA', '#5B6068'],
    edge: '#FFFFFF',
    glow: 'rgba(222, 226, 232, 0.5)',
    backdrop: ['#EEF0F3', '#A3A8B0', '#4A4E55'],
    streak: '#FFFFFF',
    label: '#E9ECF0',
  },
  GOLD: {
    frame: ['#FFF3A8', '#E9AE12', '#7D5203'],
    edge: '#FFF8D0',
    glow: 'rgba(245, 190, 30, 0.55)',
    backdrop: ['#FFD23C', '#BD8306', '#452C00'],
    streak: '#FFF5BF',
    label: '#FFF1A6',
  },
  ELITE: {
    frame: ['#EBCBFF', '#9B3DF0', '#43108A'],
    edge: '#F6E6FF',
    glow: 'rgba(168, 85, 247, 0.7)',
    backdrop: ['#B65CFF', '#6A1FC0', '#220548'],
    streak: '#F0D9FF',
    label: '#FFFFFF',
  },
  LEGEND: {
    frame: ['#FFF7C2', '#F0B81C', '#8A5A04'],
    edge: '#FFFFFF',
    glow: 'rgba(253, 224, 71, 0.85)',
    backdrop: ['#FFFFFF', '#C9C7C6', '#77736F'],
    streak: '#FFE9A8',
    label: '#FFE66B',
  },
};

/** The Hot Player has its own look whatever its rank: violet and gold with a red-hot kit, as in soccer. */
const HOT_LOOK: TierLook = {
  frame: ['#FEF08A', '#C084FC', '#7E22CE'],
  edge: '#FEF08A',
  glow: 'rgba(168, 85, 247, 0.8)',
  backdrop: ['#C026D3', '#6D28D9', '#1E0540'],
  streak: '#FDE047',
  label: '#FDE047',
};
const HOT_KIT: [string, string] = ['#FDBA74', '#DC2626'];

const PANEL_TOP = 184;
const FRAME_PATH = 'M 24 3 H 196 L 217 24 V 284 Q 217 303 197 304 Q 110 308 23 304 Q 3 303 3 284 V 24 Z';
const FACE_PATH = 'M 28 12 H 192 L 208 28 V 280 Q 208 293 193 294 Q 110 298 27 294 Q 12 293 12 280 V 28 Z';

const TEXT: React.CSSProperties = { fontFamily: 'var(--font-display)', fontWeight: 900 };

/** What a match shows on the rank plate instead of the rank, such as TEAMMATE or SWAP. */
export interface CricketCardPlate {
  label: string;
  fill: string;
  color: string;
}

interface CricketTradingCardProps {
  player: CricketCatalogPlayer;
  plate?: CricketCardPlate;
  /** Edge colour while a match highlights the card. It replaces the rank's own glow. */
  highlight?: string;
  /** Draw it as the match's Hot Player instead of by rank. */
  hot?: boolean;
}

/** Cricket player card, in the same 5:7 shape as the soccer card. */
export const CricketTradingCard: React.FC<CricketTradingCardProps> = ({ player, plate, highlight, hot = false }) => {
  const uid = useId().replace(/:/g, '');
  const look = hot ? HOT_LOOK : TIER_LOOKS[player.tier];
  const plateText = plate?.label ?? (hot ? 'HOT PLAYER' : player.tier);
  const role = CRICKET_ROLES[player.role];
  const { firstLine, mainLine } = splitCardDisplayName(player.name);
  const isLegend = player.tier === 'LEGEND' && !hot;

  const team = getCricketTeamLabel(player).toUpperCase();

  return (
    <div
      className="relative w-full aspect-[5/7] select-none sb-card-shape"
      style={highlight ? undefined : { boxShadow: `0 0 16px ${look.glow}, 0 6px 22px rgba(0, 0, 0, 0.6)` }}
      title={`${player.name} · ${player.tier === 'LEGEND' ? 'Legend' : player.tier[0] + player.tier.slice(1).toLowerCase()} · ${role.label} · ${player.iplTeam ?? player.country}`}
    >
      <svg viewBox="0 0 220 308" className="block w-full h-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={`frame-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={look.frame[0]} />
            <stop offset="0.32" stopColor={look.frame[1]} />
            <stop offset="0.55" stopColor={look.frame[0]} />
            <stop offset="0.78" stopColor={look.frame[1]} />
            <stop offset="1" stopColor={look.frame[2]} />
          </linearGradient>
          <radialGradient id={`back-${uid}`} gradientUnits="userSpaceOnUse" cx="112" cy="108" r="136">
            <stop offset="0" stopColor={look.backdrop[0]} />
            <stop offset="0.55" stopColor={look.backdrop[1]} />
            <stop offset="1" stopColor={look.backdrop[2]} />
          </radialGradient>
          <linearGradient id={`panel-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={hot ? '#4C1D95' : '#17120F'} />
            <stop offset="1" stopColor={hot ? '#160327' : '#050406'} />
          </linearGradient>
          <linearGradient id={`hot-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#FDE047" />
            <stop offset="1" stopColor="#F97316" />
          </linearGradient>
          <clipPath id={`face-${uid}`}>
            <path d={FACE_PATH} />
          </clipPath>
        </defs>

        <path d={FRAME_PATH} fill={`url(#frame-${uid})`} stroke={highlight ?? look.edge} strokeWidth={highlight ? 5 : 2} strokeLinejoin="round" />

        <g clipPath={`url(#face-${uid})`}>
          <rect width="220" height="308" fill={`url(#back-${uid})`} />
          {hot && (
            <g fill="#FDE047" opacity="0.42">
              {[-72, -48, -24, 0, 24, 48, 72].map((angle) => (
                <path key={angle} d="M 110 190 L 97 -60 H 123 Z" transform={`rotate(${angle} 110 190)`} />
              ))}
            </g>
          )}
          <g fill="none" stroke={look.streak} strokeLinecap="round">
            <path d="M -10 176 Q 90 150 230 52" strokeWidth="13" opacity="0.2" />
            <path d="M -10 128 Q 70 118 150 20" strokeWidth="8" opacity="0.2" />
            <path d="M -10 112 Q 100 112 230 20" strokeWidth="2" opacity="0.6" />
            <path d="M -10 160 Q 120 146 230 84" strokeWidth="2.4" opacity="0.65" />
            <path d="M 60 190 Q 160 160 230 116" strokeWidth="1.6" opacity="0.55" />
          </g>
          <CricketRoleFigure
            role={player.role}
            bottom={PANEL_TOP}
            uid={uid}
            colors={{ rim: look.edge, line: look.streak, kit: hot ? HOT_KIT : [look.streak, look.frame[1]] }}
          />
          <rect y={PANEL_TOP} width="220" height="130" fill={`url(#panel-${uid})`} />
          <rect y={PANEL_TOP - 1.2} width="220" height="2.6" fill={look.frame[1]} />
        </g>
        <path d={FACE_PATH} fill="none" stroke="#120B06" strokeWidth="2.4" strokeOpacity="0.75" />

        {isLegend && (
          <path
            d="M 94 2 L 90 -13 L 101 -6 L 110 -18 L 119 -6 L 130 -13 L 126 2 Z"
            fill="#FFD23F"
            stroke="#7D5203"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        )}

        {/* Position badge */}
        <path
          d="M 143 19 H 192 L 206 37 L 192 55 H 143 L 129 37 Z"
          fill="#0B0807"
          stroke={`url(#frame-${uid})`}
          strokeWidth="3.6"
          strokeLinejoin="round"
        />
        <text x="167.5" y="44" textAnchor="middle" fill="#FFFFFF" style={{ ...TEXT, fontSize: fitCardFontSize(role.code, 21, 54, 0) }}>
          {role.code}
        </text>

        {/* Name */}
        {firstLine && (
          <text
            x="110"
            y="203"
            textAnchor="middle"
            fill="#FFFFFF"
            style={{ ...TEXT, fontWeight: 800, fontSize: fitCardFontSize(firstLine, 15.5, 178, 0.05), letterSpacing: '0.05em' }}
          >
            {firstLine}
          </text>
        )}
        <text
          x="110"
          y={firstLine ? 230 : 222}
          textAnchor="middle"
          fill={isLegend ? '#FFE066' : '#FFFFFF'}
          style={{ ...TEXT, fontSize: fitCardFontSize(mainLine, 31, 178, 0.01), letterSpacing: '0.01em' }}
        >
          {mainLine}
        </text>

        {/* Country, and the club in the IPL */}
        <text
          x="110"
          y="253"
          textAnchor="middle"
          fill={look.label}
          style={{ ...TEXT, fontWeight: 800, fontSize: fitCardFontSize(team, 18, 178, 0.03), letterSpacing: '0.03em' }}
        >
          {team}
        </text>

        {/* Rank plate */}
        <path
          d="M 50 265 H 170 L 184 284 L 172 303 H 48 L 36 284 Z"
          fill={plate?.fill ?? (hot ? `url(#hot-${uid})` : '#0B0807')}
          stroke={`url(#frame-${uid})`}
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <text
          x="110"
          y="291.5"
          textAnchor="middle"
          fill={plate?.color ?? (hot ? '#2B0A02' : look.label)}
          style={{ ...TEXT, fontSize: fitCardFontSize(plateText, 22, 118, 0.05), letterSpacing: '0.05em' }}
        >
          {plateText}
        </text>
      </svg>
      <div
        className="absolute left-[9.5%] top-[7.2%] w-[19%] aspect-[3/2] rounded-[2px] overflow-hidden flex shadow-[0_2px_5px_rgba(0,0,0,0.5)]"
      >
        <CountryFlag nationality={player.country} size="sm" className="!w-full !h-full" />
      </div>
    </div>
  );
};
