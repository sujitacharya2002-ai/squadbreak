import React, { useId } from 'react';
import type { PowerCardKind } from '../data/gddData';
import { POWER_CARD_BY_ID, type PowerCardId } from '../data/powerCardsRegistry';
import type { PowerRuntimeStatus } from '../engine/powerCardEngine';

export type { PowerCardKind };
export type PowerCardState = 'ready' | 'active' | 'locked' | 'showcase';

interface PowerCardTheme {
  title: string;
  subtitle: string;
  topCode: string;
  topSub: string;
  readyAction: string;
  outerStops: [string, string, string];
  outerStroke: string;
  innerBorderStroke: string;
  interiorStops: [string, string, string];
  facetHighlightColor: string;
  facetHighlightOpacity: number;
  footerStops: [string, string];
  footerTextColor: string;
  footerBorderColor: string;
  titleColor: string;
  roleColor: string;
  dividerColor: string;
  subColor: string;
  flareColor: string;
  sparkleColor: string;
  readyBacklightClass: string;
  readyShadowClass: string;
  readyStroke: string;
}

const POWER_CARD_THEMES: Record<PowerCardKind, PowerCardTheme> = {
  TWENTY_PTS: {
    title: '20 POINTS',
    subtitle: '4+ HOT CLUB',
    topCode: '+20',
    topSub: 'PTS',
    readyAction: 'USE +20',
    outerStops: ['#FFF9C4', '#F59E0B', '#7C2D12'],
    outerStroke: '#FEF3C7',
    innerBorderStroke: '#FCD34D',
    interiorStops: ['#78350F', '#2E1203', '#120701'],
    facetHighlightColor: '#FDE68A',
    facetHighlightOpacity: 0.28,
    footerStops: ['#FDE68A', '#D97706'],
    footerTextColor: '#271102',
    footerBorderColor: '#FEF9C3',
    titleColor: '#FEF08A',
    roleColor: '#FBBF24',
    dividerColor: '#D97706',
    subColor: '#FEF3C7',
    flareColor: '#FDE047',
    sparkleColor: '#FFFBEB',
    readyBacklightClass: 'from-amber-500/85 via-yellow-300/95 to-orange-500/85',
    readyShadowClass:
      'drop-shadow-[0_0_16px_rgba(251,191,36,0.9)] drop-shadow-[0_8px_14px_rgba(0,0,0,0.68)]',
    readyStroke: '#FDE047',
  },
  FIVE_LEGENDS: {
    title: '5 LEGENDS',
    subtitle: '5+ LEGENDARY XI',
    topCode: '+10',
    topSub: 'ICONS',
    readyAction: 'AUTO +10',
    outerStops: ['#FEF9C3', '#D97706', '#451A03'],
    outerStroke: '#FFFBEB',
    innerBorderStroke: '#FDE68A',
    interiorStops: ['#713F12', '#2E1504', '#0F0702'],
    facetHighlightColor: '#FEF08A',
    facetHighlightOpacity: 0.34,
    footerStops: ['#FEF08A', '#D97706'],
    footerTextColor: '#271102',
    footerBorderColor: '#FFFBEB',
    titleColor: '#FEF9C3',
    roleColor: '#FDE047',
    dividerColor: '#EAB308',
    subColor: '#FEF3C7',
    flareColor: '#FACC15',
    sparkleColor: '#FFFFFF',
    readyBacklightClass: 'from-amber-400/85 via-yellow-200/95 to-amber-600/85',
    readyShadowClass:
      'drop-shadow-[0_0_16px_rgba(250,204,21,0.92)] drop-shadow-[0_8px_14px_rgba(0,0,0,0.68)]',
    readyStroke: '#FEF08A',
  },
  LEGENDARY: {
    title: 'CLUBSIDE',
    subtitle: '3+ CLUB TEAMMATES',
    topCode: '10P',
    topSub: 'ICON',
    readyAction: 'TRADE',
    outerStops: ['#FFFDF0', '#EAB308', '#8F6009'],
    outerStroke: '#FFFFFF',
    innerBorderStroke: '#FDE047',
    interiorStops: ['#FFFDF7', '#F6E2A1', '#C99420'],
    facetHighlightColor: '#FFFFFF',
    facetHighlightOpacity: 0.48,
    footerStops: ['#FEF08A', '#CA8A04'],
    footerTextColor: '#2B1904',
    footerBorderColor: '#FFFDF5',
    titleColor: '#2B1904',
    roleColor: '#6B460E',
    dividerColor: '#B5821D',
    subColor: '#3E2507',
    flareColor: '#FEF9C3',
    sparkleColor: '#FFFFFF',
    readyBacklightClass: 'from-amber-300/85 via-yellow-100/95 to-amber-500/85',
    readyShadowClass:
      'drop-shadow-[0_0_16px_rgba(254,240,138,0.9)] drop-shadow-[0_8px_14px_rgba(0,0,0,0.68)]',
    readyStroke: '#FEF08A',
  },
  RULE_BREAK: {
    title: 'RULE BREAK',
    subtitle: '5+ HOT CLUB',
    topCode: 'WAIVE',
    topSub: 'MODE',
    readyAction: 'BREAK',
    outerStops: ['#E0F2FE', '#0284C7', '#0C1A3B'],
    outerStroke: '#F0F9FF',
    innerBorderStroke: '#7DD3FC',
    interiorStops: ['#075985', '#0C234B', '#040B1D'],
    facetHighlightColor: '#BAE6FD',
    facetHighlightOpacity: 0.3,
    footerStops: ['#7DD3FC', '#0284C7'],
    footerTextColor: '#061A30',
    footerBorderColor: '#E0F2FE',
    titleColor: '#E0F2FE',
    roleColor: '#7DD3FC',
    dividerColor: '#38BDF8',
    subColor: '#BAE6FD',
    flareColor: '#38BDF8',
    sparkleColor: '#F0F9FF',
    readyBacklightClass: 'from-sky-400/85 via-cyan-200/95 to-blue-500/85',
    readyShadowClass:
      'drop-shadow-[0_0_16px_rgba(56,189,248,0.92)] drop-shadow-[0_8px_14px_rgba(0,0,0,0.68)]',
    readyStroke: '#38BDF8',
  },
  SAVANNAH_SUPREME: {
    title: 'SAVANNAH',
    subtitle: '4+ AFRICAN',
    topCode: '+10',
    topSub: 'CAF',
    readyAction: 'USE +10',
    outerStops: ['#FEF08A', '#EA580C', '#14532D'],
    outerStroke: '#FEF3C7',
    innerBorderStroke: '#FB923C',
    interiorStops: ['#9A3412', '#3B1606', '#081F12'],
    facetHighlightColor: '#FDBA74',
    facetHighlightOpacity: 0.3,
    footerStops: ['#FDE047', '#EA580C'],
    footerTextColor: '#230C02',
    footerBorderColor: '#FEF9C3',
    titleColor: '#FDE68A',
    roleColor: '#FB923C',
    dividerColor: '#EA580C',
    subColor: '#FFEDD5',
    flareColor: '#FB923C',
    sparkleColor: '#FEF9C3',
    readyBacklightClass: 'from-orange-500/85 via-amber-300/95 to-emerald-500/85',
    readyShadowClass:
      'drop-shadow-[0_0_16px_rgba(251,146,60,0.92)] drop-shadow-[0_8px_14px_rgba(0,0,0,0.68)]',
    readyStroke: '#FDBA74',
  },
  RISING_SUN: {
    title: 'RISING SUN',
    subtitle: '2+ ASIAN',
    topCode: '+10',
    topSub: 'AFC',
    readyAction: 'USE +10',
    outerStops: ['#FFF1F2', '#E11D48', '#7F1D1D'],
    outerStroke: '#FFE4E6',
    innerBorderStroke: '#FDA4AF',
    interiorStops: ['#9F1239', '#450A19', '#190308'],
    facetHighlightColor: '#FECDD3',
    facetHighlightOpacity: 0.32,
    footerStops: ['#FDE68A', '#E11D48'],
    footerTextColor: '#2B040D',
    footerBorderColor: '#FFF1F2',
    titleColor: '#FFE4E6',
    roleColor: '#FDA4AF',
    dividerColor: '#FB7185',
    subColor: '#FEF3C7',
    flareColor: '#FB7185',
    sparkleColor: '#FFFBEB',
    readyBacklightClass: 'from-rose-500/85 via-amber-200/95 to-red-600/85',
    readyShadowClass:
      'drop-shadow-[0_0_16px_rgba(244,63,94,0.92)] drop-shadow-[0_8px_14px_rgba(0,0,0,0.68)]',
    readyStroke: '#FDA4AF',
  },
  EURO_SUPREMACY: {
    title: 'EUROFORCE',
    subtitle: '11 EUROPEAN',
    topCode: '+10',
    topSub: 'UEFA',
    readyAction: 'USE +10',
    outerStops: ['#DBEAFE', '#2563EB', '#172554'],
    outerStroke: '#EFF6FF',
    innerBorderStroke: '#93C5FD',
    interiorStops: ['#1E3A8A', '#0E1C4D', '#050A21'],
    facetHighlightColor: '#93C5FD',
    facetHighlightOpacity: 0.3,
    footerStops: ['#FDE047', '#2563EB'],
    footerTextColor: '#071330',
    footerBorderColor: '#DBEAFE',
    titleColor: '#FEF08A',
    roleColor: '#93C5FD',
    dividerColor: '#3B82F6',
    subColor: '#DBEAFE',
    flareColor: '#60A5FA',
    sparkleColor: '#FEF9C3',
    readyBacklightClass: 'from-blue-500/85 via-yellow-300/90 to-indigo-600/85',
    readyShadowClass:
      'drop-shadow-[0_0_16px_rgba(59,130,246,0.92)] drop-shadow-[0_8px_14px_rgba(0,0,0,0.68)]',
    readyStroke: '#FDE047',
  },
  GLOBAL_ELEVEN: {
    title: 'GLOBAL ELEVEN',
    subtitle: '11 DIFF NATIONS',
    topCode: '+25',
    topSub: 'WORLD',
    readyAction: 'USE +25',
    outerStops: ['#CCFBF1', '#10B981', '#064E3B'],
    outerStroke: '#ECFEFF',
    innerBorderStroke: '#5EEAD4',
    interiorStops: ['#0F766E', '#063C3B', '#021A1B'],
    facetHighlightColor: '#99F6E4',
    facetHighlightOpacity: 0.3,
    footerStops: ['#5EEAD4', '#059669'],
    footerTextColor: '#022422',
    footerBorderColor: '#CCFBF1',
    titleColor: '#CCFBF1',
    roleColor: '#5EEAD4',
    dividerColor: '#14B8A6',
    subColor: '#A7F3D0',
    flareColor: '#2DD4BF',
    sparkleColor: '#ECFEFF',
    readyBacklightClass: 'from-teal-400/85 via-emerald-200/95 to-cyan-500/85',
    readyShadowClass:
      'drop-shadow-[0_0_16px_rgba(45,212,191,0.92)] drop-shadow-[0_8px_14px_rgba(0,0,0,0.68)]',
    readyStroke: '#5EEAD4',
  },
  AMERICAN_ALLIANCE: {
    title: 'PANAMERICA',
    subtitle: '5+ AMERICAS',
    topCode: '+10',
    topSub: 'PAN-AM',
    readyAction: 'USE +10',
    outerStops: ['#FEF3C7', '#DC2626', '#1E3A8A'],
    outerStroke: '#FFFBEB',
    innerBorderStroke: '#FBBF24',
    interiorStops: ['#1E3A8A', '#3B112B', '#140610'],
    facetHighlightColor: '#FDE68A',
    facetHighlightOpacity: 0.28,
    footerStops: ['#FDE68A', '#DC2626'],
    footerTextColor: '#24060A',
    footerBorderColor: '#FEF3C7',
    titleColor: '#FEF3C7',
    roleColor: '#FCA5A5',
    dividerColor: '#EF4444',
    subColor: '#DBEAFE',
    flareColor: '#F59E0B',
    sparkleColor: '#FFFBEB',
    readyBacklightClass: 'from-red-500/85 via-amber-300/95 to-blue-600/85',
    readyShadowClass:
      'drop-shadow-[0_0_16px_rgba(239,68,68,0.9)] drop-shadow-[0_8px_14px_rgba(0,0,0,0.68)]',
    readyStroke: '#FCD34D',
  },
  SUPER_7: {
    title: 'SUPER 7',
    subtitle: '7+ SAME RANK',
    topCode: '+25',
    topSub: 'WHISTLE',
    readyAction: 'WHISTLE',
    outerStops: ['#F5D0FE', '#9333EA', '#3B0764'],
    outerStroke: '#FAE8FF',
    innerBorderStroke: '#E879F9',
    interiorStops: ['#6B21A8', '#290945', '#0D031A'],
    facetHighlightColor: '#F0ABFC',
    facetHighlightOpacity: 0.34,
    footerStops: ['#FDE047', '#A855F7'],
    footerTextColor: '#1E0533',
    footerBorderColor: '#FAE8FF',
    titleColor: '#FEF08A',
    roleColor: '#F0ABFC',
    dividerColor: '#C084FC',
    subColor: '#F5D0FE',
    flareColor: '#E879F9',
    sparkleColor: '#FEF9C3',
    readyBacklightClass: 'from-fuchsia-500/85 via-yellow-300/95 to-purple-600/85',
    readyShadowClass:
      'drop-shadow-[0_0_18px_rgba(217,70,239,0.95)] drop-shadow-[0_8px_14px_rgba(0,0,0,0.68)]',
    readyStroke: '#FDE047',
  },
};

const FACETED_OUTER_PATH =
  'M 9 4 H 211 L 216 9 V 321 L 211 326 H 9 L 4 321 V 9 Z';

const FACETED_INNER_PATH =
  'M 16 12 H 204 L 208 16 V 104 L 201 114 V 216 L 208 226 V 304 L 201 310 H 166 L 157 319 H 63 L 54 310 H 19 L 12 304 V 226 L 19 216 V 114 L 12 104 V 16 Z';

const FOOTER_TRAPEZOID_PATH = 'M 54 326 L 63 308 H 157 L 166 326 Z';
const RIGHT_EDGE_TAB_PATH = 'M 216 112 L 201 120 V 210 L 216 218 Z';

interface PowerTradingCardProps {
  kind: PowerCardKind;
  state: PowerCardState;
  statusSublabel?: string;
  tooltip?: string;
  allowActiveClick?: boolean;
  onClick?: () => void;
}

export const PowerTradingCard: React.FC<PowerTradingCardProps> = ({
  kind,
  state,
  statusSublabel,
  tooltip,
  allowActiveClick = false,
  onClick,
}) => {
  const uid = useId().replace(/:/g, '');
  const theme = POWER_CARD_THEMES[kind];
  const interactive = Boolean(onClick) && (state === 'ready' || (allowActiveClick && state === 'active'));

  const titleLen = theme.title.length;
  const titleFontSize = titleLen <= 10 ? 19 : titleLen <= 14 ? 16 : 14.2;
  const estTitleWidth = titleLen * titleFontSize * 0.62;
  const titleTextLength = estTitleWidth > 168 ? 168 : undefined;

  const subText = (statusSublabel || theme.subtitle).trim().toUpperCase();
  const subLen = subText.length;
  const subFontSize = subLen <= 13 ? 11.4 : subLen <= 17 ? 10 : 8.8;
  const estSubWidth = subLen * subFontSize * 0.64;
  const subTextLength = estSubWidth > 158 ? 158 : undefined;

  const footerLabel =
    state === 'active'
      ? 'ACTIVE'
      : state === 'ready'
      ? theme.readyAction
      : state === 'locked'
      ? 'LOCKED'
      : 'SQUADBREAK';

  const footerFill =
    state === 'active'
      ? '#10B981'
      : state === 'locked'
      ? '#1E293B'
      : `url(#pfooter-${uid})`;

  const footerTextFill =
    state === 'active'
      ? '#022C22'
      : state === 'locked'
      ? '#94A3B8'
      : theme.footerTextColor;

  const outerShadowClass =
    state === 'ready'
      ? theme.readyShadowClass
      : state === 'active'
      ? 'drop-shadow-[0_0_12px_rgba(16,185,129,0.75)] drop-shadow-[0_8px_14px_rgba(0,0,0,0.62)]'
      : 'drop-shadow-[0_8px_14px_rgba(0,0,0,0.55)]';

  const cardBody = (
    <div
      title={tooltip}
      className={`relative w-full aspect-[2/3] select-none transition-all duration-150 ease-out ${outerShadowClass} ${
        state === 'locked' ? 'opacity-65 saturate-[0.65]' : ''
      } ${interactive ? 'hover:-translate-y-1.5 cursor-pointer' : ''}`}
    >
      {/* Radiant Backlight Glow When Power Card Is Unlocked & Ready */}
      {state === 'ready' && (
        <>
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-1.5 z-0 rounded-2xl bg-gradient-to-tr ${theme.readyBacklightClass} blur-md opacity-90`}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-[2px] z-0 rounded-xl bg-gradient-to-tr ${theme.readyBacklightClass} blur-[2px] opacity-75`}
          />
        </>
      )}

      {/* Subtle Emerald Halo When Power Card Is Active */}
      {state === 'active' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 z-0 rounded-xl bg-emerald-400/45 blur-[4px]"
        />
      )}

      <svg
        viewBox="0 0 220 330"
        className="relative z-10 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`pouter-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={theme.outerStops[0]} />
            <stop offset="50%" stopColor={theme.outerStops[1]} />
            <stop offset="100%" stopColor={theme.outerStops[2]} />
          </linearGradient>

          <linearGradient id={`pinterior-${uid}`} x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stopColor={theme.interiorStops[0]} />
            <stop offset="52%" stopColor={theme.interiorStops[1]} />
            <stop offset="100%" stopColor={theme.interiorStops[2]} />
          </linearGradient>

          <linearGradient id={`pfooter-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={theme.footerStops[0]} />
            <stop offset="100%" stopColor={theme.footerStops[1]} />
          </linearGradient>

          <linearGradient id={`psheen-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={theme.facetHighlightColor} stopOpacity="0" />
            <stop
              offset="48%"
              stopColor={theme.facetHighlightColor}
              stopOpacity={theme.facetHighlightOpacity}
            />
            <stop
              offset="62%"
              stopColor={theme.facetHighlightColor}
              stopOpacity={theme.facetHighlightOpacity * 0.3}
            />
            <stop offset="100%" stopColor={theme.facetHighlightColor} stopOpacity="0" />
          </linearGradient>

          <radialGradient id={`pflare-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="38%" stopColor={theme.flareColor} stopOpacity="0.62" />
            <stop offset="100%" stopColor={theme.flareColor} stopOpacity="0" />
          </radialGradient>

          <linearGradient id={`pemblem-gold-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="45%" stopColor="#FACC15" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>

          <linearGradient id={`pemblem-sky-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F0F9FF" />
            <stop offset="45%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>

          <linearGradient id={`pemblem-savannah-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="48%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#15803D" />
          </linearGradient>

          <linearGradient id={`pemblem-crimson-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFF1F2" />
            <stop offset="42%" stopColor="#FB7185" />
            <stop offset="100%" stopColor="#BE123C" />
          </linearGradient>

          <linearGradient id={`pemblem-teal-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#CCFBF1" />
            <stop offset="48%" stopColor="#2DD4BF" />
            <stop offset="100%" stopColor="#047857" />
          </linearGradient>

          <linearGradient id={`pemblem-violet-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FAE8FF" />
            <stop offset="48%" stopColor="#C084FC" />
            <stop offset="100%" stopColor="#6B21A8" />
          </linearGradient>

          <filter id={`pshadow-${uid}`} x="-16%" y="-14%" width="132%" height="136%">
            <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor="#000000" floodOpacity="0.4" />
          </filter>

          <clipPath id={`pclip-inner-${uid}`}>
            <path d={FACETED_INNER_PATH} />
          </clipPath>
        </defs>

        {/* Outer Faceted Metallic Frame */}
        <path
          d={FACETED_OUTER_PATH}
          fill={`url(#pouter-${uid})`}
          stroke={
            state === 'active'
              ? '#34D399'
              : state === 'ready'
              ? theme.readyStroke
              : theme.outerStroke
          }
          strokeWidth={state === 'ready' || state === 'active' ? '3.4' : '1.8'}
        />

        {/* Inner Chamfer Groove Shadow */}
        <path
          d={FACETED_INNER_PATH}
          fill="#000000"
          fillOpacity="0.25"
          transform="translate(0, 1.4)"
        />

        {/* Interior Clipped Face */}
        <g clipPath={`url(#pclip-inner-${uid})`}>
          <rect x="0" y="0" width="220" height="330" fill={`url(#pinterior-${uid})`} />

          {/* Diagonal Metallic Sheen Bands */}
          <polygon points="-20,165 155,10 198,10 -20,204" fill={`url(#psheen-${uid})`} />
          <polygon points="32,330 225,155 225,195 75,330" fill={`url(#psheen-${uid})`} />

          {/* Armored Framing Lines */}
          <path
            d="M 24 20 L 24 204 L 32 214 L 32 296"
            fill="none"
            stroke={theme.facetHighlightColor}
            strokeOpacity="0.24"
            strokeWidth="1.2"
          />
          <path
            d="M 196 20 L 196 204 L 188 214 L 188 296"
            fill="none"
            stroke={theme.facetHighlightColor}
            strokeOpacity="0.24"
            strokeWidth="1.2"
          />

          {/* Center Radiant Energy Halo */}
          <circle cx="110" cy="134" r="76" fill={`url(#pflare-${uid})`} opacity="0.34" />

          {/* Subtle Radial Burst Lines Behind Emblem */}
          <g stroke={theme.flareColor} strokeOpacity="0.22" strokeWidth="1.4">
            <line x1="110" y1="54" x2="110" y2="206" />
            <line x1="36" y1="132" x2="184" y2="132" />
            <line x1="56" y1="78" x2="164" y2="186" />
            <line x1="164" y1="78" x2="56" y2="186" />
          </g>

          {/* Four-Point Star Sparkles */}
          <g fill={theme.sparkleColor}>
            {[
              { x: 42, y: 74, s: 6, o: 0.9 },
              { x: 178, y: 86, s: 7, o: 0.92 },
              { x: 34, y: 162, s: 5, o: 0.78 },
              { x: 184, y: 172, s: 5.8, o: 0.84 },
              { x: 54, y: 196, s: 4.2, o: 0.72 },
              { x: 160, y: 58, s: 4.8, o: 0.85 },
            ].map((star, idx) => (
              <path
                key={`pstar-${idx}`}
                d={`M ${star.x} ${star.y - star.s} Q ${star.x} ${star.y} ${star.x + star.s} ${star.y} Q ${star.x} ${star.y} ${star.x} ${star.y + star.s} Q ${star.x} ${star.y} ${star.x - star.s} ${star.y} Q ${star.x} ${star.y} ${star.x} ${star.y - star.s} Z`}
                opacity={star.o}
              />
            ))}
          </g>
        </g>

        {/* Crisp Inner Rim */}
        <path
          d={FACETED_INNER_PATH}
          fill="none"
          stroke={theme.innerBorderStroke}
          strokeWidth="2"
          strokeOpacity="0.92"
        />

        {/* Faceted Corner Brackets */}
        <g fill="none" stroke={theme.outerStroke} strokeWidth="2.2" strokeLinecap="square" opacity="0.95">
          <path d="M 8 34 V 8 H 34" />
          <path d="M 186 8 H 212 V 34" />
          <path d="M 8 296 V 322 H 34" />
          <path d="M 186 322 H 212 V 296" />
        </g>

        {/* Top & Side Edge Gleams */}
        <ellipse cx="110" cy="8" rx="46" ry="7" fill={`url(#pflare-${uid})`} opacity="0.88" />
        <ellipse cx="11" cy="164" rx="7" ry="30" fill={`url(#pflare-${uid})`} opacity="0.72" />
        <ellipse cx="209" cy="164" rx="7" ry="30" fill={`url(#pflare-${uid})`} opacity="0.72" />

        {/* Top Accent Lip */}
        <path d="M 84 4 H 136 L 131 9 H 89 Z" fill={theme.outerStroke} fillOpacity="0.48" />

        {/* Top-Left Status Icon (Lock / Check / Spark Emblem) */}
        <g transform="translate(26, 22)">
          {state === 'locked' ? (
            <g>
              <rect
                x="0"
                y="0"
                width="26"
                height="26"
                rx="6"
                fill="#0F172A"
                fillOpacity="0.78"
                stroke="#94A3B8"
                strokeWidth="1.4"
              />
              <path
                d="M 9 12 V 9.5 A 4 4 0 0 1 17 9.5 V 12"
                fill="none"
                stroke="#CBD5E1"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <rect x="7" y="12" width="12" height="9" rx="2" fill="#CBD5E1" />
            </g>
          ) : state === 'active' ? (
            <g>
              <rect
                x="0"
                y="0"
                width="26"
                height="26"
                rx="6"
                fill="#064E3B"
                stroke="#34D399"
                strokeWidth="1.6"
              />
              <path
                d="M 7.5 13.5 L 11.2 17.2 L 18.8 9.2"
                fill="none"
                stroke="#6EE7B7"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          ) : (
            <g>
              <polygon
                points="13,1 16.2,9.2 25,9.6 18.1,15 20.4,23.6 13,18.6 5.6,23.6 7.9,15 1,9.6 9.8,9.2"
                fill={theme.flareColor}
                stroke={theme.outerStroke}
                strokeWidth="1.1"
              />
            </g>
          )}
        </g>

        {/* Top-Right Value / Code */}
        <g>
          <text
            x="196"
            y="36"
            textAnchor="end"
            fill={theme.titleColor}
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              fontSize: theme.topCode.length > 3 ? '17px' : '21px',
              letterSpacing: '-0.02em',
            }}
          >
            {theme.topCode}
          </text>
          <text
            x="196"
            y="50.5"
            textAnchor="end"
            fill={theme.roleColor}
            style={{
              fontFamily: 'var(--font-mono)',
              fontWeight: 700,
              fontSize: '11px',
            }}
          >
            {theme.topSub}
          </text>
        </g>

        {/* Center Bespoke Power Artwork Emblem */}
        <g filter={`url(#pshadow-${uid})`}>
          {kind === 'TWENTY_PTS' && (
            <g transform="translate(110, 134)">
              {/* Hexagonal Golden Energy Medallion */}
              <polygon
                points="0,-64 55,-32 55,32 0,64 -55,32 -55,-32"
                fill="#291003"
                stroke={`url(#pemblem-gold-${uid})`}
                strokeWidth="4"
              />
              <polygon
                points="0,-53 45,-26.5 45,26.5 0,53 -45,26.5 -45,-26.5"
                fill="#451A03"
                stroke="#FDE68A"
                strokeOpacity="0.65"
                strokeWidth="1.4"
              />
              {/* Sculpted Electric Lightning Bolt */}
              <path
                d="M 8 -46 L -24 4 H -2 L -12 46 L 26 -6 H 4 Z"
                fill={`url(#pemblem-gold-${uid})`}
                stroke="#FFFBEB"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              {/* Bold +20 Crest Overlay */}
              <rect
                x="-34"
                y="18"
                width="68"
                height="24"
                rx="6"
                fill="#1C0B02"
                stroke="#FCD34D"
                strokeWidth="1.8"
              />
              <text
                x="0"
                y="35"
                textAnchor="middle"
                fill="#FEF08A"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 700,
                  fontSize: '17px',
                  letterSpacing: '0.02em',
                }}
              >
                +20 PTS
              </text>
            </g>
          )}

          {kind === 'FIVE_LEGENDS' && (
            <g transform="translate(110, 134)">
              <circle
                cx="0"
                cy="0"
                r="58"
                fill="#1F0D03"
                stroke={`url(#pemblem-gold-${uid})`}
                strokeWidth="4.2"
              />
              <circle
                cx="0"
                cy="0"
                r="47"
                fill="#3D1B06"
                stroke="#FDE68A"
                strokeOpacity="0.65"
                strokeWidth="1.4"
              />
              <g fill="#FEF08A" stroke="#92400E" strokeWidth="1.2">
                {[-32, -16, 0, 16, 32].map((xPos, idx) => (
                  <polygon
                    key={`l5star-${idx}`}
                    points="0,-9 2.4,-2.6 9,-2.6 3.7,1.4 5.7,7.8 0,3.8 -5.7,7.8 -3.7,1.4 -9,-2.6 -2.4,-2.6"
                    transform={`translate(${xPos}, ${idx === 2 ? -28 : idx === 1 || idx === 3 ? -22 : -12}) scale(${idx === 2 ? 1.15 : 0.85})`}
                  />
                ))}
              </g>
              <text
                x="0"
                y="18"
                textAnchor="middle"
                fill={`url(#pemblem-gold-${uid})`}
                stroke="#FFFBEB"
                strokeWidth="1.3"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 800,
                  fontSize: '42px',
                  letterSpacing: '-0.03em',
                }}
              >
                5×
              </text>
              <rect
                x="-34"
                y="24"
                width="68"
                height="20"
                rx="5"
                fill="#160902"
                stroke="#FCD34D"
                strokeWidth="1.6"
              />
              <text
                x="0"
                y="38"
                textAnchor="middle"
                fill="#FEF08A"
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                  fontSize: '11px',
                  letterSpacing: '0.06em',
                }}
              >
                +10 PTS
              </text>
            </g>
          )}

          {kind === 'LEGENDARY' && (
            <g transform="translate(110, 134)">
              {/* Pearlescent Royal Medallion */}
              <circle
                cx="0"
                cy="0"
                r="58"
                fill="#FFFDF5"
                stroke={`url(#pemblem-gold-${uid})`}
                strokeWidth="4.5"
              />
              <circle
                cx="0"
                cy="0"
                r="48"
                fill="#FEF9C3"
                fillOpacity="0.55"
                stroke="#CA8A04"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
              {/* Left & Right Golden Laurel Arcs */}
              <path
                d="M -38 24 C -48 4 -44 -20 -26 -34"
                fill="none"
                stroke="#B45309"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M 38 24 C 48 4 44 -20 26 -34"
                fill="none"
                stroke="#B45309"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              {/* Sculpted Imperial Crown */}
              <path
                d="M -32 16 L -38 -14 L -15 2 L 0 -24 L 15 2 L 38 -14 L 32 16 Z"
                fill={`url(#pemblem-gold-${uid})`}
                stroke="#78350F"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <rect
                x="-32"
                y="16"
                width="64"
                height="10"
                rx="3"
                fill="#CA8A04"
                stroke="#78350F"
                strokeWidth="1.8"
              />
              {/* Crown Jewels */}
              <circle cx="-38" cy="-16" r="4" fill="#FEF08A" stroke="#92400E" strokeWidth="1.2" />
              <circle cx="0" cy="-27" r="5" fill="#FFFBEB" stroke="#92400E" strokeWidth="1.4" />
              <circle cx="38" cy="-16" r="4" fill="#FEF08A" stroke="#92400E" strokeWidth="1.2" />
              <circle cx="0" cy="6" r="4.2" fill="#FFFBEB" />
              <circle cx="-16" cy="8" r="2.8" fill="#FEF08A" />
              <circle cx="16" cy="8" r="2.8" fill="#FEF08A" />
            </g>
          )}

          {kind === 'RULE_BREAK' && (
            <g transform="translate(110, 134)">
              {/* Left Half of Shattered Heraldic Shield (shifted slightly left) */}
              <path
                d="M -5 -58 L -50 -40 V -4 C -50 28 -30 48 -4 60 L -10 18 L 2 -4 L -12 -28 Z"
                fill="#0C2D57"
                stroke={`url(#pemblem-sky-${uid})`}
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              {/* Right Half of Shattered Heraldic Shield (shifted slightly right) */}
              <path
                d="M 8 -58 L 52 -40 V -4 C 52 28 32 48 6 60 L 0 18 L 14 -4 L 0 -28 Z"
                fill="#082142"
                stroke={`url(#pemblem-sky-${uid})`}
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              {/* Glowing Electric Cyan Fracture Lightning Splitting Shield */}
              <path
                d="M 5 -62 L -11 -28 L 8 -4 L -9 18 L 3 62"
                fill="none"
                stroke="#E0F2FE"
                strokeWidth="4.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 5 -62 L -11 -28 L 8 -4 L -9 18 L 3 62"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Shattered Crystalline Shards */}
              <polygon points="-32,-52 -22,-46 -28,-38" fill="#BAE6FD" opacity="0.9" />
              <polygon points="34,-48 42,-40 30,-36" fill="#7DD3FC" opacity="0.9" />
              <polygon points="-38,34 -28,28 -30,42" fill="#38BDF8" opacity="0.85" />
              <polygon points="36,30 44,38 30,40" fill="#BAE6FD" opacity="0.85" />
            </g>
          )}

          {kind === 'SAVANNAH_SUPREME' && (
            <g transform="translate(110, 134)">
              {/* African Sunburst Shield Crest */}
              <polygon
                points="0,-60 50,-32 42,26 0,60 -42,26 -50,-32"
                fill="#1D0B03"
                stroke={`url(#pemblem-savannah-${uid})`}
                strokeWidth="4"
                strokeLinejoin="round"
              />
              {/* Savannah Horizon & Sunset Disc */}
              <circle cx="0" cy="-6" r="24" fill={`url(#pemblem-gold-${uid})`} opacity="0.92" />
              <g stroke="#FDE68A" strokeWidth="2.4" strokeLinecap="round" opacity="0.85">
                <line x1="0" y1="-44" x2="0" y2="-35" />
                <line x1="-26" y1="-34" x2="-19" y2="-27" />
                <line x1="26" y1="-34" x2="19" y2="-27" />
                <line x1="-38" y1="-8" x2="-29" y2="-8" />
                <line x1="38" y1="-8" x2="29" y2="-8" />
              </g>
              {/* Stylized Crowned Lion / Acacia Crest Silhouette */}
              <path
                d="M -28 8 Q 0 -10 28 8 L 22 24 L 0 42 L -22 24 Z"
                fill="#14532D"
                stroke="#FDE047"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {/* Golden Crown atop Sun */}
              <path
                d="M -16 -10 L -19 -24 L -7 -16 L 0 -29 L 7 -16 L 19 -24 L 16 -10 Z"
                fill="#FEF9C3"
                stroke="#9A3412"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              {/* Tribal Geometric Chevron Accent */}
              <path
                d="M -16 18 L 0 29 L 16 18"
                fill="none"
                stroke="#FDBA74"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="0" cy="14" r="3.5" fill="#FEF08A" />
            </g>
          )}

          {kind === 'RISING_SUN' && (
            <g transform="translate(110, 134)">
              {/* Imperial Vermilion Sunburst Ring */}
              <circle
                cx="0"
                cy="0"
                r="57"
                fill="#2A050E"
                stroke={`url(#pemblem-crimson-${uid})`}
                strokeWidth="4"
              />
              {/* 12 Radiant Rising Sunbeams */}
              <g fill={`url(#pemblem-gold-${uid})`} opacity="0.88">
                {[-75, -50, -25, 0, 25, 50, 75].map((deg) => (
                  <polygon
                    key={`ray-${deg}`}
                    points="-4.5,-10 0,-52 4.5,-10"
                    transform={`rotate(${deg})`}
                  />
                ))}
              </g>
              {/* Glowing Crimson-Gold Sun Orb */}
              <circle
                cx="0"
                cy="2"
                r="27"
                fill={`url(#pemblem-crimson-${uid})`}
                stroke="#FEF3C7"
                strokeWidth="2.8"
              />
              <circle cx="0" cy="2" r="16" fill="#FFE4E6" opacity="0.32" />
              {/* Stylized Eastern Wave Horizon Bars */}
              <path
                d="M -48 22 Q -24 12 0 22 Q 24 32 48 22 L 42 36 Q 0 54 -42 36 Z"
                fill="#4C0519"
                stroke="#FDE68A"
                strokeWidth="2.2"
              />
              <path
                d="M -34 32 Q 0 22 34 32"
                fill="none"
                stroke="#FDA4AF"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </g>
          )}

          {kind === 'EURO_SUPREMACY' && (
            <g transform="translate(110, 134)">
              {/* Royal UEFA Cobalt Medallion */}
              <circle
                cx="0"
                cy="0"
                r="58"
                fill="#0B1945"
                stroke={`url(#pemblem-gold-${uid})`}
                strokeWidth="4"
              />
              {/* Ring of 12 Golden European Stars */}
              <g fill="#FEF08A">
                {Array.from({ length: 12 }, (_, i) => {
                  const angle = (i * 30 - 90) * (Math.PI / 180);
                  const sx = Math.cos(angle) * 43;
                  const sy = Math.sin(angle) * 43;
                  return (
                    <polygon
                      key={`ustar-${i}`}
                      points="0,-5.4 1.5,-1.6 5.4,-1.6 2.2,0.8 3.4,4.6 0,2.3 -3.4,4.6 -2.2,0.8 -5.4,-1.6 -1.5,-1.6"
                      transform={`translate(${sx.toFixed(1)}, ${sy.toFixed(1)})`}
                    />
                  );
                })}
              </g>
              {/* Inner Royal Crest Shield */}
              <path
                d="M 0 -28 L 26 -18 V 4 C 26 20 14 29 0 35 C -14 29 -26 20 -26 4 V -18 Z"
                fill="#1D4ED8"
                stroke="#FEF08A"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
              <text
                x="0"
                y="11"
                textAnchor="middle"
                fill="#FFFBEB"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 700,
                  fontSize: '24px',
                  letterSpacing: '0.02em',
                }}
              >
                XI
              </text>
            </g>
          )}

          {kind === 'GLOBAL_ELEVEN' && (
            <g transform="translate(110, 134)">
              {/* Prismatic Emerald Meridian Globe */}
              <circle
                cx="0"
                cy="-2"
                r="50"
                fill="#042F2E"
                stroke={`url(#pemblem-teal-${uid})`}
                strokeWidth="4"
              />
              {/* Longitude & Latitude Arcs */}
              <g fill="none" stroke="#5EEAD4" strokeWidth="1.8" opacity="0.82">
                <ellipse cx="0" cy="-2" rx="22" ry="50" />
                <ellipse cx="0" cy="-2" rx="38" ry="50" opacity="0.55" />
                <line x1="-50" y1="-2" x2="50" y2="-2" />
                <path d="M -44 -24 Q 0 -14 44 -24" />
                <path d="M -44 20 Q 0 10 44 20" />
              </g>
              {/* Diagonal Orbital Ring */}
              <ellipse
                cx="0"
                cy="-2"
                rx="58"
                ry="17"
                transform="rotate(-22 0 -2)"
                fill="none"
                stroke="#FEF08A"
                strokeWidth="2.6"
                opacity="0.9"
              />
              {/* Bold Metallic 11 Crest Plate */}
              <rect
                x="-30"
                y="16"
                width="60"
                height="26"
                rx="7"
                fill="#022C22"
                stroke="#5EEAD4"
                strokeWidth="2.2"
              />
              <text
                x="0"
                y="35"
                textAnchor="middle"
                fill="#CCFBF1"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 700,
                  fontSize: '18px',
                  letterSpacing: '0.04em',
                }}
              >
                11 NAT
              </text>
            </g>
          )}

          {kind === 'AMERICAN_ALLIANCE' && (
            <g transform="translate(110, 134)">
              {/* Pan-American Split Heraldic Shield */}
              <path
                d="M 0 -58 L 48 -38 V 2 C 48 30 26 48 0 60 C -26 48 -48 30 -48 2 V -38 Z"
                fill="#1E3A8A"
                stroke={`url(#pemblem-gold-${uid})`}
                strokeWidth="4"
                strokeLinejoin="round"
              />
              {/* Southern Crimson-Gold Diagonal Half */}
              <path
                d="M 46 -36 V 2 C 46 28 25 46 0 58 L -34 28 L 46 -36 Z"
                fill="#B91C1C"
                opacity="0.92"
              />
              {/* Diagonal Gold Unity Sash */}
              <path
                d="M -44 16 L 42 -36 L 46 -22 L -36 28 Z"
                fill={`url(#pemblem-gold-${uid})`}
                opacity="0.9"
              />
              {/* Central Blazing 5-Point Alliance Star */}
              <polygon
                points="0,-28 7.5,-8 28,-8 11.5,5 17.5,25 0,13 -17.5,25 -11.5,5 -28,-8 -7.5,-8"
                fill="#FFFBEB"
                stroke="#7F1D1D"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              {/* Twin Hemisphere Dots (North & South) */}
              <circle cx="-22" cy="-26" r="4" fill="#93C5FD" />
              <circle cx="22" cy="24" r="4" fill="#FDE047" />
            </g>
          )}

          {kind === 'SUPER_7' && (
            <g transform="translate(110, 134)">
              {/* Electrified Octagon Violet-Gold Medallion */}
              <polygon
                points="0,-60 42,-42 60,0 42,42 0,60 -42,42 -60,0 -42,-42"
                fill="#1F0636"
                stroke={`url(#pemblem-violet-${uid})`}
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <polygon
                points="0,-49 35,-35 49,0 35,35 0,49 -35,35 -49,0 -35,-35"
                fill="#3B0764"
                stroke="#FDE047"
                strokeOpacity="0.72"
                strokeWidth="1.6"
              />
              {/* 7 Crown Micro-Stars along upper rim */}
              <g fill="#FEF08A">
                {[-30, -20, -10, 0, 10, 20, 30].map((xPos, idx) => (
                  <circle
                    key={`s7dot-${idx}`}
                    cx={xPos}
                    cy={-35 + Math.abs(xPos) * 0.22}
                    r={idx === 3 ? 3.2 : 2.1}
                  />
                ))}
              </g>
              {/* Sculpted Diamond-Cut Golden 7 */}
              <text
                x="0"
                y="24"
                textAnchor="middle"
                fill={`url(#pemblem-gold-${uid})`}
                stroke="#FFFBEB"
                strokeWidth="1.6"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 700,
                  fontSize: '74px',
                  letterSpacing: '-0.04em',
                }}
              >
                7
              </text>
              {/* Final Whistle Banner */}
              <rect
                x="-36"
                y="26"
                width="72"
                height="20"
                rx="5"
                fill="#140324"
                stroke="#E879F9"
                strokeWidth="1.6"
              />
              <text
                x="0"
                y="40"
                textAnchor="middle"
                fill="#FEF08A"
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                  fontSize: '10px',
                  letterSpacing: '0.08em',
                }}
              >
                FINAL XI
              </text>
            </g>
          )}
        </g>

        {/* Right Side Edge Card-Type Stamp (POWER) */}
        <g>
          <path
            d={RIGHT_EDGE_TAB_PATH}
            fill={`url(#pfooter-${uid})`}
            stroke={theme.footerBorderColor}
            strokeWidth="1.2"
          />
          <text
            x="208.5"
            y="165"
            textAnchor="middle"
            dominantBaseline="central"
            transform="rotate(90 208.5 165)"
            fill={theme.footerTextColor}
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              fontSize: '9px',
              letterSpacing: '0.18em',
            }}
          >
            POWER
          </text>
        </g>

        {/* Lower Nameplate (TITLE · ─── POWER CARD ─── · CONDITION) */}
        <g>
          <text
            x="110"
            y="241"
            textAnchor="middle"
            fill={theme.titleColor}
            textLength={titleTextLength}
            lengthAdjust={titleTextLength ? 'spacingAndGlyphs' : undefined}
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              fontSize: `${titleFontSize}px`,
              letterSpacing: '0.01em',
            }}
          >
            {theme.title}
          </text>

          <line
            x1="28"
            y1="258.5"
            x2="62"
            y2="258.5"
            stroke={theme.dividerColor}
            strokeWidth="1.2"
            opacity="0.72"
          />
          <text
            x="110"
            y="262.5"
            textAnchor="middle"
            fill={theme.roleColor}
            style={{
              fontFamily: 'var(--font-sans)',
              fontWeight: 700,
              fontSize: '10.2px',
              letterSpacing: '0.1em',
            }}
          >
            POWER CARD
          </text>
          <line
            x1="158"
            y1="258.5"
            x2="192"
            y2="258.5"
            stroke={theme.dividerColor}
            strokeWidth="1.2"
            opacity="0.72"
          />

          <text
            x="110"
            y="285"
            textAnchor="middle"
            fill={theme.subColor}
            opacity="0.95"
            textLength={subTextLength}
            lengthAdjust={subTextLength ? 'spacingAndGlyphs' : undefined}
            style={{
              fontFamily: 'var(--font-sans)',
              fontWeight: 700,
              fontSize: `${subFontSize}px`,
              letterSpacing: '0.04em',
            }}
          >
            {subText}
          </text>
        </g>

        {/* Bottom Trapezoid Plate */}
        <path
          d={FOOTER_TRAPEZOID_PATH}
          fill={footerFill}
          stroke={state === 'locked' ? '#475569' : theme.footerBorderColor}
          strokeWidth="1.2"
        />
        <text
          x="110"
          y="320.5"
          textAnchor="middle"
          fill={footerTextFill}
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: '9.5px',
            letterSpacing: '0.12em',
          }}
        >
          {footerLabel}
        </text>
      </svg>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={!interactive}
        className="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-xl disabled:cursor-not-allowed"
      >
        {cardBody}
      </button>
    );
  }

  return cardBody;
};

export interface SpecPowerTheme {
  outerStops: [string, string, string];
  interiorStops: [string, string, string];
  footerStops: [string, string];
  footerText: string;
  accentStroke: string;
  titleColor: string;
  subColor: string;
  glowClass: string;
}

export const SPEC_POWER_THEMES: Record<PowerCardId, SpecPowerTheme> = {
  LEGEND_TRADE: {
    outerStops: ['#FFFDF0', '#EAB308', '#8F6009'],
    interiorStops: ['#78350F', '#361904', '#160A01'],
    footerStops: ['#FEF08A', '#CA8A04'],
    footerText: '#2B1904',
    accentStroke: '#FDE047',
    titleColor: '#FEF9C3',
    subColor: '#FDE68A',
    glowClass: 'from-amber-400/80 via-yellow-200/90 to-amber-500/80',
  },
  GOLDMAN: {
    outerStops: ['#FEF3C7', '#F59E0B', '#78350F'],
    interiorStops: ['#92400E', '#451A03', '#1C0A01'],
    footerStops: ['#FDE68A', '#D97706'],
    footerText: '#271102',
    accentStroke: '#FCD34D',
    titleColor: '#FEF08A',
    subColor: '#FEF3C7',
    glowClass: 'from-yellow-400/85 via-amber-200/95 to-orange-500/80',
  },
  CHEMISTRY: {
    outerStops: ['#D1FAE5', '#10B981', '#064E3B'],
    interiorStops: ['#065F46', '#042F2E', '#021716'],
    footerStops: ['#6EE7B7', '#059669'],
    footerText: '#022C22',
    accentStroke: '#34D399',
    titleColor: '#D1FAE5',
    subColor: '#A7F3D0',
    glowClass: 'from-emerald-400/85 via-teal-200/95 to-emerald-600/80',
  },
  COUNTRYMEN: {
    outerStops: ['#E0F2FE', '#0284C7', '#0C1A3B'],
    interiorStops: ['#075985', '#0C234B', '#040B1D'],
    footerStops: ['#7DD3FC', '#0284C7'],
    footerText: '#061A30',
    accentStroke: '#38BDF8',
    titleColor: '#E0F2FE',
    subColor: '#BAE6FD',
    glowClass: 'from-sky-400/85 via-cyan-200/95 to-blue-500/85',
  },
  ELITE_SQUAD: {
    outerStops: ['#F5D0FE', '#9333EA', '#3B0764'],
    interiorStops: ['#6B21A8', '#290945', '#0D031A'],
    footerStops: ['#F0ABFC', '#9333EA'],
    footerText: '#1E0533',
    accentStroke: '#E879F9',
    titleColor: '#FAE8FF',
    subColor: '#F5D0FE',
    glowClass: 'from-purple-500/85 via-fuchsia-200/95 to-violet-600/85',
  },
  TEN_PLUS: {
    outerStops: ['#CFFAFE', '#06B6D4', '#164E63'],
    interiorStops: ['#155E75', '#083344', '#03151D'],
    footerStops: ['#67E8F9', '#0891B2'],
    footerText: '#042029',
    accentStroke: '#22D3EE',
    titleColor: '#ECFEFF',
    subColor: '#A5F3FC',
    glowClass: 'from-cyan-400/85 via-sky-200/95 to-teal-500/85',
  },
  EURO_GLORY: {
    outerStops: ['#DBEAFE', '#2563EB', '#172554'],
    interiorStops: ['#1E3A8A', '#0E1C4D', '#050A21'],
    footerStops: ['#FDE047', '#2563EB'],
    footerText: '#071330',
    accentStroke: '#93C5FD',
    titleColor: '#FEF08A',
    subColor: '#DBEAFE',
    glowClass: 'from-blue-500/85 via-amber-200/90 to-indigo-600/85',
  },
  AMERICAN_CAPTAIN: {
    outerStops: ['#FEE2E2', '#DC2626', '#1E3A8A'],
    interiorStops: ['#1E3A8A', '#450A0A', '#140610'],
    footerStops: ['#FDE68A', '#DC2626'],
    footerText: '#24060A',
    accentStroke: '#FCA5A5',
    titleColor: '#FEF3C7',
    subColor: '#DBEAFE',
    glowClass: 'from-red-500/85 via-amber-200/95 to-blue-600/85',
  },
  SAVANNAH: {
    outerStops: ['#FEF08A', '#EA580C', '#14532D'],
    interiorStops: ['#9A3412', '#3B1606', '#081F12'],
    footerStops: ['#FDE047', '#EA580C'],
    footerText: '#230C02',
    accentStroke: '#FB923C',
    titleColor: '#FDE68A',
    subColor: '#FFEDD5',
    glowClass: 'from-orange-500/85 via-amber-200/95 to-emerald-500/85',
  },
  RISING_SUN: {
    outerStops: ['#FFE4E6', '#E11D48', '#7F1D1D'],
    interiorStops: ['#9F1239', '#450A19', '#190308'],
    footerStops: ['#FDE68A', '#E11D48'],
    footerText: '#2B040D',
    accentStroke: '#FDA4AF',
    titleColor: '#FFE4E6',
    subColor: '#FEF3C7',
    glowClass: 'from-rose-500/85 via-amber-200/95 to-red-600/85',
  },
  WORLD_CHAMPIONS: {
    outerStops: ['#FEF9C3', '#EAB308', '#065F46'],
    interiorStops: ['#713F12', '#1B3B2B', '#051A10'],
    footerStops: ['#FEF08A', '#D97706'],
    footerText: '#1F1202',
    accentStroke: '#FACC15',
    titleColor: '#FEF9C3',
    subColor: '#FDE68A',
    glowClass: 'from-yellow-400/90 via-amber-100/95 to-emerald-500/85',
  },
};

export const AUCTION_POWER_CARD_ART: Partial<Record<PowerCardId, string>> = {
  LEGEND_TRADE: '/src/assets/images/power_legend_trade_1797570214546.jpg',
  COUNTRYMEN: '/src/assets/images/power_countrymen_1797570216472.jpg',
  ELITE_SQUAD: '/src/assets/images/power_elite_squad_1797570217875.jpg',
  RISING_SUN: '/src/assets/images/power_rising_sun_1797570217579.jpg',
  SAVANNAH: '/src/assets/images/power_savannah_1797570217164.jpg',
  EURO_GLORY: '/src/assets/images/power_euro_glory_1797570217603.jpg',
};

const POWER_CARD_FACE_COPY: Record<PowerCardId, { rule: string; reward: string }> = {
  LEGEND_TRADE: { rule: '3+ Same Club', reward: 'Trade Legend' },
  GOLDMAN: { rule: '5+ Gold Cards', reward: '+20 Points' },
  CHEMISTRY: { rule: '4+ Same Club', reward: '+15 Points' },
  COUNTRYMEN: { rule: '3+ Same Nation', reward: 'Trade Legend' },
  ELITE_SQUAD: { rule: '2+ Elite (No Leg)', reward: '+5 Points' },
  TEN_PLUS: { rule: '3+ U23 Players', reward: '+10 Points' },
  EURO_GLORY: { rule: '11 European XI', reward: '+10 Points' },
  AMERICAN_CAPTAIN: { rule: '5+ Americans', reward: '+10 Points' },
  SAVANNAH: { rule: '4+ Africans', reward: '+10 Points' },
  RISING_SUN: { rule: '2+ Asians', reward: '+10 Points' },
  WORLD_CHAMPIONS: { rule: 'WC Winners', reward: '+10P Each' },
};

export interface SpecPowerTradingCardProps {
  powerId: PowerCardId;
  runtimeStatus: PowerRuntimeStatus;
  progressText?: string;
  bonusBadgeOverride?: string;
  tooltip?: string;
  compact?: boolean;
  glowMode?: 'ready' | 'activated';
  backgroundImage?: string;
  auctionWide?: boolean;
  onClick?: () => void;
}

export const SpecPowerTradingCard: React.FC<SpecPowerTradingCardProps> = React.memo(({
  powerId,
  runtimeStatus,
  progressText,
  bonusBadgeOverride,
  tooltip,
  compact = false,
  glowMode = 'ready',
  backgroundImage,
  auctionWide = false,
  onClick,
}) => {
  const uid = useId().replace(/:/g, '');
  const def = POWER_CARD_BY_ID[powerId];
  const theme = SPEC_POWER_THEMES[powerId];
  const faceCopy = POWER_CARD_FACE_COPY[powerId];

  const isReady = runtimeStatus === 'READY';
  const isSelecting = runtimeStatus === 'SELECTING';
  const isUsed = runtimeStatus === 'USED';
  const isUnavailable = runtimeStatus === 'UNAVAILABLE';
  const isNoTrade = runtimeStatus === 'NO_ELIGIBLE_TRADE';
  const isRestricted = runtimeStatus === 'RESTRICTED';

  const shouldGlow = glowMode === 'activated' ? isUsed : isReady;

  const footerLabel = isSelecting
    ? 'SELECTING'
    : isReady
    ? def.category === 'TRADE'
      ? 'TRADE'
      : 'ACTIVATE'
    : isUsed
    ? 'USED'
    : isNoTrade
    ? 'NO TRADE'
    : isUnavailable
    ? `LV.${def.firstAvailableLevel}+`
    : 'LOCKED';

  const badgeLabel = (bonusBadgeOverride ?? faceCopy.reward).toUpperCase();
  const resolvedTooltip =
    tooltip ??
    `${def.title}: ${def.activationCondition}${progressText ? ` (${progressText})` : ''} → ${def.effectDescription}`;

  if (auctionWide) {
    const resolvedArt = backgroundImage ?? AUCTION_POWER_CARD_ART[powerId];
    const borderColor = shouldGlow
      ? '#FEF08A'
      : isSelecting
      ? '#22D3EE'
      : isUsed
      ? '#34D399'
      : isReady
      ? '#FDE047'
      : theme.accentStroke;

    const wideContent = (
      <div
        title={resolvedTooltip}
        className={`group relative w-full h-full select-none rounded-xl transition-all duration-150 ${
          isUnavailable || isRestricted || isNoTrade ? 'opacity-70 saturate-[0.8]' : ''
        } ${isUsed && glowMode !== 'activated' ? 'opacity-85' : ''} ${
          onClick ? 'cursor-pointer hover:-translate-y-0.5' : ''
        }`}
      >
        {shouldGlow && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-1 z-0 rounded-xl bg-gradient-to-tr ${theme.glowClass} blur-[6px] opacity-90`}
          />
        )}
        {isSelecting && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-1 z-0 rounded-xl bg-cyan-400/80 blur-sm"
          />
        )}

        <div
          className="relative z-10 w-full h-full rounded-xl overflow-hidden flex flex-col justify-between shadow-[0_6px_18px_rgba(2,8,28,0.8)]"
          style={{
            containerType: 'size',
            border: `2px solid ${borderColor}`,
            background: `linear-gradient(155deg, ${theme.interiorStops[0]} 0%, ${theme.interiorStops[1]} 55%, ${theme.interiorStops[2]} 100%)`,
          }}
        >
          {/* Unique Full-Bleed Power Card Back Artwork or Bespoke SVG Emblem */}
          {resolvedArt ? (
            <img
              src={resolvedArt}
              alt={`${def.title} power card artwork`}
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <svg
              viewBox="0 0 240 240"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full transition-transform duration-300 group-hover:scale-105"
            >
              <defs>
                <radialGradient id={`ac-bg-${uid}`} cx="50%" cy="42%" r="65%">
                  <stop offset="0%" stopColor={theme.interiorStops[0]} stopOpacity="0.98" />
                  <stop offset="52%" stopColor={theme.interiorStops[1]} stopOpacity="0.96" />
                  <stop offset="100%" stopColor={theme.interiorStops[2]} stopOpacity="1" />
                </radialGradient>
                <radialGradient id={`ac-glow-${uid}`} cx="50%" cy="40%" r="48%">
                  <stop offset="0%" stopColor={theme.footerStops[0]} stopOpacity="0.72" />
                  <stop offset="55%" stopColor={theme.accentStroke} stopOpacity="0.25" />
                  <stop offset="100%" stopColor={theme.interiorStops[2]} stopOpacity="0" />
                </radialGradient>
                <linearGradient id={`ac-metal-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={theme.outerStops[0]} />
                  <stop offset="50%" stopColor={theme.outerStops[1]} />
                  <stop offset="100%" stopColor={theme.outerStops[2]} />
                </linearGradient>
              </defs>
              <rect width="240" height="240" fill={`url(#ac-bg-${uid})`} />
              {/* Radiating Stadium Spotlight Beams */}
              <g opacity="0.22" fill={theme.titleColor}>
                <polygon points="120,96 0,0 44,0" />
                <polygon points="120,96 240,0 196,0" />
                <polygon points="120,96 92,0 148,0" />
                <polygon points="120,96 0,80 0,118" />
                <polygon points="120,96 240,80 240,118" />
              </g>
              <circle cx="120" cy="96" r="88" fill={`url(#ac-glow-${uid})`} />

              {powerId === 'GOLDMAN' && (
                <g transform="translate(120, 92)">
                  <polygon
                    points="0,-54 46,-26 46,26 0,54 -46,26 -46,-26"
                    fill="#1E0C02"
                    stroke={`url(#ac-metal-${uid})`}
                    strokeWidth="4"
                  />
                  <polygon points="-28,18 -18,-12 18,-12 28,18" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="2" />
                  <polygon points="-18,-10 -8,-28 8,-28 18,-10" fill="#FDE047" stroke="#FFFBEB" strokeWidth="1.8" />
                  <text
                    x="0"
                    y="12"
                    textAnchor="middle"
                    fill="#271102"
                    style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '18px' }}
                  >
                    5×AU
                  </text>
                </g>
              )}

              {powerId === 'CHEMISTRY' && (
                <g transform="translate(120, 92)">
                  <circle cx="0" cy="0" r="52" fill="#021F1D" stroke={`url(#ac-metal-${uid})`} strokeWidth="3.5" />
                  <line x1="-22" y1="-16" x2="22" y2="-16" stroke="#6EE7B7" strokeWidth="3" />
                  <line x1="-22" y1="-16" x2="-22" y2="20" stroke="#6EE7B7" strokeWidth="3" />
                  <line x1="22" y1="-16" x2="22" y2="20" stroke="#6EE7B7" strokeWidth="3" />
                  <line x1="-22" y1="20" x2="22" y2="20" stroke="#6EE7B7" strokeWidth="3" />
                  <line x1="-22" y1="-16" x2="22" y2="20" stroke="#34D399" strokeWidth="2.2" />
                  <line x1="22" y1="-16" x2="-22" y2="20" stroke="#34D399" strokeWidth="2.2" />
                  <circle cx="-22" cy="-16" r="9" fill="#10B981" stroke="#ECFDF5" strokeWidth="2" />
                  <circle cx="22" cy="-16" r="9" fill="#10B981" stroke="#ECFDF5" strokeWidth="2" />
                  <circle cx="-22" cy="20" r="9" fill="#10B981" stroke="#ECFDF5" strokeWidth="2" />
                  <circle cx="22" cy="20" r="9" fill="#10B981" stroke="#ECFDF5" strokeWidth="2" />
                </g>
              )}

              {powerId === 'TEN_PLUS' && (
                <g transform="translate(120, 92)">
                  <polygon
                    points="0,-54 44,-34 54,12 24,48 -24,48 -54,12 -44,-34"
                    fill="#041F29"
                    stroke={`url(#ac-metal-${uid})`}
                    strokeWidth="3.5"
                  />
                  <polygon
                    points="0,-38 30,-24 38,8 16,34 -16,34 -38,8 -30,-24"
                    fill="#083344"
                    stroke="#67E8F9"
                    strokeWidth="1.5"
                  />
                  <text
                    x="0"
                    y="10"
                    textAnchor="middle"
                    fill="#ECFEFF"
                    style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '30px' }}
                  >
                    10+
                  </text>
                  <text
                    x="0"
                    y="27"
                    textAnchor="middle"
                    fill="#67E8F9"
                    style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: '10px', letterSpacing: '0.12em' }}
                  >
                    U23 RISE
                  </text>
                </g>
              )}

              {powerId === 'WORLD_CHAMPIONS' && (
                <g transform="translate(120, 92)">
                  <circle cx="0" cy="0" r="52" fill="#062116" stroke={`url(#ac-metal-${uid})`} strokeWidth="3.8" />
                  <circle cx="0" cy="-2" r="36" fill="none" stroke="#FACC15" strokeWidth="2" strokeOpacity="0.85" />
                  <ellipse cx="0" cy="-2" rx="18" ry="36" fill="none" stroke="#34D399" strokeWidth="1.8" strokeOpacity="0.85" />
                  <line x1="-36" y1="-2" x2="36" y2="-2" stroke="#34D399" strokeWidth="1.8" strokeOpacity="0.85" />
                  <path d="M -12 -18 H 12 L 8 4 L 0 12 L -8 4 Z" fill="#FDE047" stroke="#FEF9C3" strokeWidth="1.5" />
                  <rect x="-10" y="13" width="20" height="7" rx="2" fill="#CA8A04" stroke="#FEF08A" strokeWidth="1.2" />
                </g>
              )}

              {powerId !== 'GOLDMAN' &&
                powerId !== 'CHEMISTRY' &&
                powerId !== 'TEN_PLUS' &&
                powerId !== 'WORLD_CHAMPIONS' && (
                  <g transform="translate(120, 92)">
                    <circle cx="0" cy="0" r="54" fill="#B91C1C" stroke="#FECACA" strokeWidth="2.6" />
                    <circle cx="0" cy="0" r="42" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.8" />
                    <circle cx="0" cy="0" r="30" fill="#DC2626" stroke="#FCA5A5" strokeWidth="1.8" />
                    <circle cx="0" cy="0" r="20" fill="#1E3A8A" stroke="#93C5FD" strokeWidth="2" />
                    <polygon
                      points="0,-16 4.8,-4.5 17,-3.5 7.5,4.5 10.5,16.5 0,10 -10.5,16.5 -7.5,4.5 -17,-3.5 -4.8,-4.5"
                      fill="#FFFFFF"
                      stroke="#FDE047"
                      strokeWidth="1.2"
                    />
                  </g>
                )}

              <g fill="#FEF08A" opacity="0.85">
                <circle cx="38" cy="48" r="2.2" />
                <circle cx="204" cy="42" r="2.4" />
                <circle cx="52" cy="142" r="2" />
                <circle cx="194" cy="138" r="2.2" />
              </g>
            </svg>
          )}

          {/* Measured Contrast Scrim So Upper Art Shines & Lower Power Return Plate Pops */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(2,8,24,0.16)_0%,rgba(2,8,24,0.18)_38%,rgba(2,8,24,0.92)_62%,rgba(2,8,24,0.98)_100%)]"
          />

          {/* Top-Right Compact Proportional Status Micro-Tag */}
          <div className="relative z-10 flex items-center justify-end p-[clamp(3px,4cqh,6px)]">
            <span
              className={`rounded-md px-[clamp(4px,5cqw,8px)] py-[clamp(1px,1.5cqh,3px)] font-mono font-black uppercase tracking-wider leading-none shadow-sm ${
                isUsed
                  ? 'bg-emerald-400 text-emerald-950'
                  : isReady
                  ? 'bg-amber-300 text-slate-950'
                  : isSelecting
                  ? 'bg-cyan-300 text-slate-950'
                  : 'bg-slate-900/85 text-slate-200 border border-white/20'
              }`}
              style={{ fontSize: 'clamp(6px, min(8.2cqw, 6.2cqh), 9.5px)' }}
            >
              {footerLabel}
            </span>
          </div>

          {/* Sculpted Metallic Power Return Plate Embedded Inside Card (Strictly Proportional to Card Size) */}
          <div className="relative z-10 mx-[clamp(3px,4cqw,6px)] mb-[clamp(3px,3.5cqh,6px)] rounded-lg border border-white/20 bg-[#030A1E]/90 backdrop-blur-[2px] px-[clamp(4px,5cqw,8px)] py-[clamp(3px,3.4cqh,6px)] flex flex-col items-center text-center gap-[clamp(1.5px,1.8cqh,3.5px)] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_12px_rgba(0,0,0,0.75)]">
            <div
              aria-hidden="true"
              className="w-2/3 h-[1.5px] rounded-full opacity-80"
              style={{
                background: `linear-gradient(90deg, transparent, ${theme.accentStroke}, transparent)`,
              }}
            />
            <div
              className="w-full font-display font-black uppercase tracking-tight leading-[1.05] truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]"
              style={{
                color: theme.titleColor,
                fontSize: 'clamp(8px, min(13.5cqw, 10.2cqh), 15px)',
              }}
            >
              {def.title}
            </div>
            <div
              className="w-full font-sans font-semibold leading-tight truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
              style={{
                color: theme.subColor,
                fontSize: 'clamp(6.5px, min(9.8cqw, 7.6cqh), 11.5px)',
              }}
            >
              {faceCopy.rule}
            </div>
            <div
              className="w-full rounded-md py-[clamp(1.5px,2cqh,4px)] px-[clamp(4px,4.5cqw,7px)] font-display font-black uppercase tracking-wider leading-none truncate shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]"
              style={{
                background: `linear-gradient(135deg, ${theme.footerStops[0]} 0%, ${theme.footerStops[1]} 100%)`,
                color: theme.footerText,
                fontSize: 'clamp(7px, min(10.8cqw, 8.2cqh), 12px)',
              }}
            >
              {badgeLabel}
            </div>
          </div>
        </div>
      </div>
    );

    if (onClick) {
      return (
        <button
          type="button"
          onClick={onClick}
          className="w-full h-full min-w-0 overflow-hidden text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-xl"
        >
          {wideContent}
        </button>
      );
    }

    return wideContent;
  }

  const titleText = def.title.toUpperCase();
  const titleFontSize =
    titleText.length <= 9 ? 24 : titleText.length <= 12 ? 21 : 18.5;
  const titleEstWidth = titleText.length * titleFontSize * 0.62;
  const titleTextLength = titleEstWidth > 168 ? 168 : undefined;

  const ruleText = faceCopy.rule.toUpperCase();
  const ruleFontSize = ruleText.length <= 12 ? 14.5 : ruleText.length <= 16 ? 13 : 11.8;
  const ruleEstWidth = ruleText.length * ruleFontSize * 0.62;
  const ruleTextLength = ruleEstWidth > 168 ? 168 : undefined;

  const footerFill = isUsed
    ? '#10B981'
    : isUnavailable || isRestricted || isNoTrade
    ? '#1E293B'
    : `url(#sp-ftr-${uid})`;
  const footerTextFill = isUsed
    ? '#022C22'
    : isUnavailable || isRestricted || isNoTrade
    ? '#94A3B8'
    : theme.footerText;

  const innerContent = (
    <div
      title={resolvedTooltip}
      className={`relative w-full aspect-[2/3] select-none transition-all duration-150 ${
        isUnavailable || isRestricted || isNoTrade ? 'opacity-65 saturate-75' : ''
      } ${isUsed && glowMode !== 'activated' ? 'opacity-80' : ''} ${
        onClick ? 'cursor-pointer hover:-translate-y-1' : ''
      }`}
    >
      {shouldGlow && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-1 z-0 rounded-2xl bg-gradient-to-tr ${theme.glowClass} blur-md opacity-90`}
        />
      )}
      {isSelecting && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 z-0 rounded-2xl bg-cyan-400/80 blur-sm"
        />
      )}

      <svg viewBox="0 0 220 330" className="relative z-10 w-full h-full pointer-events-none">
        <defs>
          <linearGradient id={`sp-outer-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={theme.outerStops[0]} />
            <stop offset="52%" stopColor={theme.outerStops[1]} />
            <stop offset="100%" stopColor={theme.outerStops[2]} />
          </linearGradient>
          <linearGradient id={`sp-int-${uid}`} x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stopColor={theme.interiorStops[0]} />
            <stop offset="55%" stopColor={theme.interiorStops[1]} />
            <stop offset="100%" stopColor={theme.interiorStops[2]} />
          </linearGradient>
          <linearGradient id={`sp-ftr-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={theme.footerStops[0]} />
            <stop offset="100%" stopColor={theme.footerStops[1]} />
          </linearGradient>
          <linearGradient id={`sp-sheen-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.22" />
            <stop offset="62%" stopColor="#FFFFFF" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        <path
          d={FACETED_OUTER_PATH}
          fill={`url(#sp-outer-${uid})`}
          stroke={
            shouldGlow
              ? '#FEF08A'
              : isSelecting
              ? '#22D3EE'
              : isUsed
              ? '#34D399'
              : isReady
              ? '#FDE047'
              : theme.accentStroke
          }
          strokeWidth={shouldGlow || isSelecting || isReady ? '3.5' : '2'}
        />
        <path d={FACETED_INNER_PATH} fill={`url(#sp-int-${uid})`} />
        <path d="M 16 14 H 146 L 62 152 H 16 Z" fill={`url(#sp-sheen-${uid})`} />
        <path
          d={FACETED_INNER_PATH}
          fill="none"
          stroke={theme.accentStroke}
          strokeOpacity="0.65"
          strokeWidth="1.8"
        />

        {/* Upper Center Hexagonal Crest */}
        <g transform="translate(110, 90) scale(0.84)">
          <polygon
            points="0,-58 54,-29 54,29 0,58 -54,29 -54,-29"
            fill="#071310"
            fillOpacity="0.88"
            stroke={theme.accentStroke}
            strokeWidth="4"
          />
          <polygon
            points="0,-45 41,-22.5 41,22.5 0,45 -41,22.5 -41,-22.5"
            fill="none"
            stroke={theme.titleColor}
            strokeOpacity="0.55"
            strokeWidth="1.5"
          />
          {def.category === 'TRADE' ? (
            <path
              d="M -22 -14 H 16 L 8 -24 M 22 14 H -16 L -8 24"
              fill="none"
              stroke={theme.titleColor}
              strokeWidth="4.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : powerId === 'TEN_PLUS' ? (
            <text
              x="0"
              y="12"
              textAnchor="middle"
              fill={theme.titleColor}
              style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '34px' }}
            >
              10+
            </text>
          ) : powerId === 'CHEMISTRY' ? (
            <g>
              <line x1="-16" y1="-12" x2="16" y2="-12" stroke={theme.titleColor} strokeWidth="3" />
              <line x1="-16" y1="-12" x2="0" y2="18" stroke={theme.titleColor} strokeWidth="3" />
              <line x1="16" y1="-12" x2="0" y2="18" stroke={theme.titleColor} strokeWidth="3" />
              <circle cx="-16" cy="-12" r="7" fill={theme.accentStroke} stroke="#FFFFFF" strokeWidth="1.5" />
              <circle cx="16" cy="-12" r="7" fill={theme.accentStroke} stroke="#FFFFFF" strokeWidth="1.5" />
              <circle cx="0" cy="18" r="7" fill={theme.accentStroke} stroke="#FFFFFF" strokeWidth="1.5" />
            </g>
          ) : powerId === 'WORLD_CHAMPIONS' ? (
            <g>
              <path d="M -14 -20 H 14 L 9 4 L 0 13 L -9 4 Z" fill={theme.titleColor} stroke={theme.accentStroke} strokeWidth="1.6" />
              <rect x="-11" y="15" width="22" height="7" rx="2" fill={theme.accentStroke} />
            </g>
          ) : (
            <polygon
              points="0,-25 6.8,-7.8 25,-7.8 10.4,3.6 15.8,21.5 0,11 -15.8,21.5 -10.4,3.6 -25,-7.8 -6.8,-7.8"
              fill={theme.titleColor}
              stroke={theme.accentStroke}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          )}
        </g>

        {/* Sculpted Beveled Power Return Nameplate */}
        <path
          d="M 24 156 H 196 L 204 164 V 292 L 196 300 H 24 L 16 292 V 164 Z"
          fill="#030A18"
          fillOpacity="0.94"
          stroke={theme.accentStroke}
          strokeOpacity="0.72"
          strokeWidth="1.5"
        />
        <line
          x1="34"
          y1="160"
          x2="186"
          y2="160"
          stroke={theme.titleColor}
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />

        {/* Embedded Card Name */}
        <text
          x="110"
          y="191"
          textAnchor="middle"
          fill={theme.titleColor}
          textLength={titleTextLength}
          lengthAdjust={titleTextLength ? 'spacingAndGlyphs' : undefined}
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: `${compact ? titleFontSize - 1 : titleFontSize}px`,
            letterSpacing: '0.01em',
          }}
        >
          {titleText}
        </text>

        {/* Ornamental Divider */}
        <line x1="30" y1="204" x2="96" y2="204" stroke={theme.accentStroke} strokeOpacity="0.45" strokeWidth="1.2" />
        <polygon points="110,199 115,204 110,209 105,204" fill={theme.accentStroke} />
        <line x1="124" y1="204" x2="190" y2="204" stroke={theme.accentStroke} strokeOpacity="0.45" strokeWidth="1.2" />

        {/* Embedded Condition Rule */}
        <text
          x="110"
          y="227"
          textAnchor="middle"
          fill={theme.subColor}
          textLength={ruleTextLength}
          lengthAdjust={ruleTextLength ? 'spacingAndGlyphs' : undefined}
          style={{
            fontFamily: 'var(--font-sans)',
            fontWeight: 700,
            fontSize: `${ruleFontSize}px`,
            letterSpacing: '0.02em',
          }}
        >
          {ruleText}
        </text>

        {/* Metallic Power Return Capsule */}
        <rect
          x="26"
          y="240"
          width="168"
          height="46"
          rx="8"
          fill={`url(#sp-ftr-${uid})`}
          stroke="#FFFFFF"
          strokeOpacity="0.55"
          strokeWidth="1.2"
        />
        <rect x="29" y="242" width="162" height="17" rx="5" fill="#FFFFFF" fillOpacity="0.22" />
        <text
          x="110"
          y="255"
          textAnchor="middle"
          fill={theme.footerText}
          opacity="0.78"
          style={{
            fontFamily: 'var(--font-mono)',
            fontWeight: 800,
            fontSize: '8.8px',
            letterSpacing: '0.14em',
          }}
        >
          POWER RETURN
        </text>
        <text
          x="110"
          y="277"
          textAnchor="middle"
          fill={theme.footerText}
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 900,
            fontSize: '17px',
            letterSpacing: '0.03em',
          }}
        >
          {badgeLabel}
        </text>

        {/* Bottom Trapezoid Runtime Status Bar */}
        <path
          d={FOOTER_TRAPEZOID_PATH}
          fill={footerFill}
          stroke={isUsed ? '#6EE7B7' : theme.accentStroke}
          strokeWidth="1.2"
        />
        <text
          x="110"
          y="320.5"
          textAnchor="middle"
          fill={footerTextFill}
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: '9.5px',
            letterSpacing: '0.12em',
          }}
        >
          {footerLabel}
        </text>
      </svg>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-xl"
      >
        {innerContent}
      </button>
    );
  }

  return innerContent;
});
