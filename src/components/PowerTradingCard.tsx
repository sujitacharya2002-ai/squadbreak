import React, { useEffect, useId, useState } from 'react';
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

export type SpecPowerCrestKind =
  | 'crown'
  | 'diamond'
  | 'nodes'
  | 'globe'
  | 'bolt'
  | 'wingstar'
  | 'stars'
  | 'eagle'
  | 'sun'
  | 'horizon'
  | 'trophy';

export interface SpecPowerTheme {
  outerStops: [string, string, string];
  interiorStops: [string, string, string];
  footerStops: [string, string];
  footerText: string;
  accentStroke: string;
  titleColor: string;
  subColor: string;
  beamLeftColor: string;
  beamRightColor: string;
  plaqueFill: string;
  crestKind: SpecPowerCrestKind;
  glowClass: string;
}

export const SPEC_POWER_THEMES: Record<PowerCardId, SpecPowerTheme> = {
  LEGEND_TRADE: {
    outerStops: ['#FFF9D6', '#EAB308', '#854D0E'],
    interiorStops: ['#0C1E4E', '#050E29', '#020718'],
    footerStops: ['#FEF08A', '#CA8A04'],
    footerText: '#2B1904',
    accentStroke: '#FACC15',
    titleColor: '#FEF3C7',
    subColor: '#FDE68A',
    beamLeftColor: 'rgba(225, 29, 72, 0.34)',
    beamRightColor: 'rgba(37, 99, 235, 0.38)',
    plaqueFill: 'rgba(4, 12, 36, 0.94)',
    crestKind: 'crown',
    glowClass: 'from-amber-400/85 via-yellow-200/90 to-amber-500/85',
  },
  GOLDMAN: {
    outerStops: ['#FEF3C7', '#F59E0B', '#78350F'],
    interiorStops: ['#2A1805', '#0D0C1D', '#030614'],
    footerStops: ['#FDE68A', '#D97706'],
    footerText: '#271102',
    accentStroke: '#FBBF24',
    titleColor: '#FEF08A',
    subColor: '#FDE68A',
    beamLeftColor: 'rgba(245, 158, 11, 0.32)',
    beamRightColor: 'rgba(220, 38, 38, 0.28)',
    plaqueFill: 'rgba(14, 10, 4, 0.94)',
    crestKind: 'diamond',
    glowClass: 'from-yellow-400/85 via-amber-200/95 to-orange-500/80',
  },
  CHEMISTRY: {
    outerStops: ['#D1FAE5', '#10B981', '#065F46'],
    interiorStops: ['#063B36', '#041C24', '#020B14'],
    footerStops: ['#6EE7B7', '#059669'],
    footerText: '#022C22',
    accentStroke: '#34D399',
    titleColor: '#ECFDF5',
    subColor: '#A7F3D0',
    beamLeftColor: 'rgba(16, 185, 129, 0.32)',
    beamRightColor: 'rgba(59, 130, 246, 0.30)',
    plaqueFill: 'rgba(3, 20, 22, 0.94)',
    crestKind: 'nodes',
    glowClass: 'from-emerald-400/85 via-teal-200/95 to-emerald-600/80',
  },
  COUNTRYMEN: {
    outerStops: ['#E0F2FE', '#38BDF8', '#1E3A8A'],
    interiorStops: ['#0A2E5C', '#071534', '#020818'],
    footerStops: ['#7DD3FC', '#0284C7'],
    footerText: '#061A30',
    accentStroke: '#60A5FA',
    titleColor: '#F0F9FF',
    subColor: '#BAE6FD',
    beamLeftColor: 'rgba(56, 189, 248, 0.34)',
    beamRightColor: 'rgba(239, 68, 68, 0.28)',
    plaqueFill: 'rgba(4, 15, 38, 0.94)',
    crestKind: 'globe',
    glowClass: 'from-sky-400/85 via-cyan-200/95 to-blue-500/85',
  },
  ELITE_SQUAD: {
    outerStops: ['#F5D0FE', '#A855F7', '#4C1D95'],
    interiorStops: ['#2E1065', '#150833', '#060314'],
    footerStops: ['#F0ABFC', '#9333EA'],
    footerText: '#1E0533',
    accentStroke: '#E879F9',
    titleColor: '#FDF4FF',
    subColor: '#F5D0FE',
    beamLeftColor: 'rgba(217, 70, 239, 0.32)',
    beamRightColor: 'rgba(59, 130, 246, 0.34)',
    plaqueFill: 'rgba(18, 6, 38, 0.94)',
    crestKind: 'bolt',
    glowClass: 'from-purple-500/85 via-fuchsia-200/95 to-violet-600/85',
  },
  TEN_PLUS: {
    outerStops: ['#ECFEFF', '#22D3EE', '#0E7490'],
    interiorStops: ['#083344', '#061830', '#020918'],
    footerStops: ['#67E8F9', '#0891B2'],
    footerText: '#042029',
    accentStroke: '#22D3EE',
    titleColor: '#ECFEFF',
    subColor: '#A5F3FC',
    beamLeftColor: 'rgba(34, 211, 238, 0.34)',
    beamRightColor: 'rgba(225, 29, 72, 0.28)',
    plaqueFill: 'rgba(4, 18, 34, 0.94)',
    crestKind: 'wingstar',
    glowClass: 'from-cyan-400/85 via-sky-200/95 to-teal-500/85',
  },
  EURO_GLORY: {
    outerStops: ['#FEF08A', '#3B82F6', '#172554'],
    interiorStops: ['#172554', '#0A1436', '#03081C'],
    footerStops: ['#FDE047', '#2563EB'],
    footerText: '#071330',
    accentStroke: '#93C5FD',
    titleColor: '#FEF9C3',
    subColor: '#DBEAFE',
    beamLeftColor: 'rgba(59, 130, 246, 0.34)',
    beamRightColor: 'rgba(250, 204, 21, 0.30)',
    plaqueFill: 'rgba(5, 13, 38, 0.94)',
    crestKind: 'stars',
    glowClass: 'from-blue-500/85 via-amber-200/90 to-indigo-600/85',
  },
  AMERICAN_CAPTAIN: {
    outerStops: ['#FEF08A', '#EF4444', '#1E3A8A'],
    interiorStops: ['#1E3A8A', '#3B0A1A', '#04081A'],
    footerStops: ['#FDE68A', '#DC2626'],
    footerText: '#24060A',
    accentStroke: '#FCA5A5',
    titleColor: '#FEF3C7',
    subColor: '#FDE68A',
    beamLeftColor: 'rgba(239, 68, 68, 0.35)',
    beamRightColor: 'rgba(37, 99, 235, 0.35)',
    plaqueFill: 'rgba(14, 9, 28, 0.94)',
    crestKind: 'eagle',
    glowClass: 'from-red-500/85 via-amber-200/95 to-blue-600/85',
  },
  SAVANNAH: {
    outerStops: ['#FEF08A', '#EA580C', '#14532D'],
    interiorStops: ['#431407', '#1E1B08', '#05150C'],
    footerStops: ['#FDE047', '#EA580C'],
    footerText: '#230C02',
    accentStroke: '#FB923C',
    titleColor: '#FDE68A',
    subColor: '#FFEDD5',
    beamLeftColor: 'rgba(249, 115, 22, 0.34)',
    beamRightColor: 'rgba(16, 185, 129, 0.30)',
    plaqueFill: 'rgba(18, 11, 5, 0.94)',
    crestKind: 'sun',
    glowClass: 'from-orange-500/85 via-amber-200/95 to-emerald-500/85',
  },
  RISING_SUN: {
    outerStops: ['#FFE4E6', '#E11D48', '#881337'],
    interiorStops: ['#4C0519', '#240512', '#0B030A'],
    footerStops: ['#FDE68A', '#E11D48'],
    footerText: '#2B040D',
    accentStroke: '#FDA4AF',
    titleColor: '#FFE4E6',
    subColor: '#FEF3C7',
    beamLeftColor: 'rgba(244, 63, 94, 0.36)',
    beamRightColor: 'rgba(245, 158, 11, 0.30)',
    plaqueFill: 'rgba(26, 5, 14, 0.94)',
    crestKind: 'horizon',
    glowClass: 'from-rose-500/85 via-amber-200/95 to-red-600/85',
  },
  WORLD_CHAMPIONS: {
    outerStops: ['#FEF9C3', '#EAB308', '#047857'],
    interiorStops: ['#064E3B', '#082026', '#020B12'],
    footerStops: ['#FEF08A', '#D97706'],
    footerText: '#1F1202',
    accentStroke: '#FACC15',
    titleColor: '#FEF9C3',
    subColor: '#FDE68A',
    beamLeftColor: 'rgba(16, 185, 129, 0.34)',
    beamRightColor: 'rgba(234, 179, 8, 0.34)',
    plaqueFill: 'rgba(4, 20, 18, 0.94)',
    crestKind: 'trophy',
    glowClass: 'from-yellow-400/90 via-amber-100/95 to-emerald-500/85',
  },
};

export const AUCTION_POWER_CARD_ART: Record<PowerCardId, string> = {
  LEGEND_TRADE: '/src/assets/images/power_legend_trade_1797570214546.jpg',
  GOLDMAN: '/src/assets/images/power_goldman_art_1797661424201.jpg',
  CHEMISTRY: '/src/assets/images/power_chemistry_art_1797661426456.jpg',
  COUNTRYMEN: '/src/assets/images/power_countrymen_1797570216472.jpg',
  ELITE_SQUAD: '/src/assets/images/power_elite_squad_1797570217875.jpg',
  TEN_PLUS: '/src/assets/images/power_ten_plus_art_1797661425526.jpg',
  EURO_GLORY: '/src/assets/images/power_euro_glory_1797570217603.jpg',
  AMERICAN_CAPTAIN: '/src/assets/images/power_panamerica_art_1797661427872.jpg',
  SAVANNAH: '/src/assets/images/power_savannah_1797570217164.jpg',
  RISING_SUN: '/src/assets/images/power_rising_sun_1797570217579.jpg',
  WORLD_CHAMPIONS: '/src/assets/images/power_world_champions_art_1797661428257.jpg',
};

const SpecMiniCrest: React.FC<{ kind: SpecPowerCrestKind; color: string }> = ({
  kind,
  color,
}) => {
  switch (kind) {
    case 'crown':
      return (
        <svg viewBox="0 0 24 18" className="w-[clamp(9px,12cqw,15px)] h-[clamp(7px,9cqw,11px)] shrink-0" aria-hidden="true">
          <path d="M2 14L4 5L8.5 9.5L12 3L15.5 9.5L20 5L22 14H2ZM3 15.5H21V17H3V15.5Z" fill={color} />
        </svg>
      );
    case 'diamond':
      return (
        <svg viewBox="0 0 20 18" className="w-[clamp(8px,11cqw,13px)] h-[clamp(7px,9.5cqw,11px)] shrink-0" aria-hidden="true">
          <path d="M5 2H15L19 7L10 17L1 7L5 2Z" fill={color} />
        </svg>
      );
    case 'nodes':
      return (
        <svg viewBox="0 0 22 18" className="w-[clamp(9px,12cqw,14px)] h-[clamp(7px,9.5cqw,11px)] shrink-0" aria-hidden="true">
          <path d="M11 3L18 9L11 15L4 9L11 3Z" fill="none" stroke={color} strokeWidth="2" />
          <circle cx="11" cy="3" r="2.3" fill={color} />
          <circle cx="18" cy="9" r="2.3" fill={color} />
          <circle cx="11" cy="15" r="2.3" fill={color} />
          <circle cx="4" cy="9" r="2.3" fill={color} />
        </svg>
      );
    case 'globe':
      return (
        <svg viewBox="0 0 20 20" className="w-[clamp(8px,11cqw,13px)] h-[clamp(8px,11cqw,13px)] shrink-0" aria-hidden="true">
          <circle cx="10" cy="10" r="7.5" fill="none" stroke={color} strokeWidth="1.9" />
          <ellipse cx="10" cy="10" rx="3.5" ry="7.5" fill="none" stroke={color} strokeWidth="1.5" />
          <line x1="2.5" y1="10" x2="17.5" y2="10" stroke={color} strokeWidth="1.5" />
        </svg>
      );
    case 'bolt':
      return (
        <svg viewBox="0 0 20 20" className="w-[clamp(8px,11cqw,13px)] h-[clamp(8px,11cqw,13px)] shrink-0" aria-hidden="true">
          <path d="M11.5 1.5L4 11H10L8.5 18.5L16 9H10L11.5 1.5Z" fill={color} />
        </svg>
      );
    case 'wingstar':
      return (
        <svg viewBox="0 0 24 18" className="w-[clamp(9px,12cqw,15px)] h-[clamp(7px,9cqw,11px)] shrink-0" aria-hidden="true">
          <path d="M12 2L14 7H19L15 10.2L16.5 15L12 12L7.5 15L9 10.2L5 7H10L12 2Z" fill={color} />
          <path d="M1 5L5.5 8L3 11M23 5L18.5 8L21 11" stroke={color} strokeWidth="1.6" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'stars':
      return (
        <svg viewBox="0 0 24 18" className="w-[clamp(9px,12cqw,15px)] h-[clamp(7px,9cqw,11px)] shrink-0" aria-hidden="true">
          <circle cx="12" cy="9" r="6.2" fill="none" stroke={color} strokeWidth="1.4" strokeDasharray="2.2 2.4" />
          <path d="M12 5L13 7.6H15.8L13.5 9.2L14.3 11.8L12 10.2L9.7 11.8L10.5 9.2L8.2 7.6H11L12 5Z" fill={color} />
        </svg>
      );
    case 'eagle':
      return (
        <svg viewBox="0 0 24 18" className="w-[clamp(10px,13cqw,16px)] h-[clamp(7px,9cqw,11px)] shrink-0" aria-hidden="true">
          <path d="M2 5L8 8L12 3L16 8L22 5L18 12L12 16L6 12L2 5Z" fill={color} />
        </svg>
      );
    case 'sun':
      return (
        <svg viewBox="0 0 20 20" className="w-[clamp(8px,11cqw,13px)] h-[clamp(8px,11cqw,13px)] shrink-0" aria-hidden="true">
          <circle cx="10" cy="10" r="4.2" fill={color} />
          <path d="M10 1.5V4M10 16V18.5M1.5 10H4M16 10H18.5M4 4L5.8 5.8M14.2 14.2L16 16M16 4L14.2 5.8M5.8 14.2L4 16" stroke={color} strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case 'horizon':
      return (
        <svg viewBox="0 0 24 16" className="w-[clamp(10px,13cqw,15px)] h-[clamp(7px,9cqw,10px)] shrink-0" aria-hidden="true">
          <path d="M5 12A7 7 0 0 1 19 12H5Z" fill={color} />
          <path d="M2 14H22M12 1.5V3.8M5.5 4.2L7 6M18.5 4.2L17 6" stroke={color} strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case 'trophy':
      return (
        <svg viewBox="0 0 22 20" className="w-[clamp(9px,11.5cqw,14px)] h-[clamp(8px,10.5cqw,12px)] shrink-0" aria-hidden="true">
          <path d="M6 3H16V8.5C16 11.4 13.8 13.5 11 13.5C8.2 13.5 6 11.4 6 8.5V3Z" fill={color} />
          <path d="M6 4.5H3.5C3.5 7.5 4.5 9 6 9.5M16 4.5H18.5C18.5 7.5 17.5 9 16 9.5" fill="none" stroke={color} strokeWidth="1.6" />
          <path d="M11 13.5V16.5M7.5 17.5H14.5" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
};

const SpecFallbackEmblem: React.FC<{
  powerId: PowerCardId;
  theme: SpecPowerTheme;
  uid: string;
}> = ({ powerId, theme, uid }) => (
  <svg
    viewBox="0 0 240 320"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 w-full h-full"
  >
    <defs>
      <radialGradient id={`ac-bg-${uid}`} cx="50%" cy="46%" r="64%">
        <stop offset="0%" stopColor={theme.interiorStops[0]} />
        <stop offset="55%" stopColor={theme.interiorStops[1]} />
        <stop offset="100%" stopColor={theme.interiorStops[2]} />
      </radialGradient>
      <radialGradient id={`ac-glow-${uid}`} cx="50%" cy="45%" r="45%">
        <stop offset="0%" stopColor={theme.accentStroke} stopOpacity="0.55" />
        <stop offset="100%" stopColor={theme.interiorStops[2]} stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`ac-metal-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor={theme.outerStops[0]} />
        <stop offset="50%" stopColor={theme.outerStops[1]} />
        <stop offset="100%" stopColor={theme.outerStops[2]} />
      </linearGradient>
    </defs>
    <rect width="240" height="320" fill={`url(#ac-bg-${uid})`} />
    <g opacity="0.22" fill={theme.titleColor}>
      <polygon points="120,145 0,20 48,20" />
      <polygon points="120,145 240,20 192,20" />
      <polygon points="120,145 92,0 148,0" />
    </g>
    <circle cx="120" cy="145" r="88" fill={`url(#ac-glow-${uid})`} />
    <g transform="translate(120, 145)">
      <polygon
        points="0,-54 48,-27 48,27 0,54 -48,27 -48,-27"
        fill="#040D24"
        fillOpacity="0.88"
        stroke={`url(#ac-metal-${uid})`}
        strokeWidth="3.5"
      />
      <polygon
        points="0,-40 35,-20 35,20 0,40 -35,20 -35,-20"
        fill="none"
        stroke={theme.accentStroke}
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />
      {powerId === 'TEN_PLUS' ? (
        <text
          x="0"
          y="10"
          textAnchor="middle"
          fill={theme.titleColor}
          style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '30px' }}
        >
          10+
        </text>
      ) : (
        <polygon
          points="0,-24 7,-7 25,-7 10,4 16,22 0,11 -16,22 -10,4 -25,-7 -7,-7"
          fill={theme.titleColor}
          stroke={theme.accentStroke}
          strokeWidth="1.6"
        />
      )}
    </g>
  </svg>
);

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
  matchPlayerAspect?: boolean;
  onClick?: () => void;
}

export const SpecPowerTradingCard: React.FC<SpecPowerTradingCardProps> = React.memo(({
  powerId,
  runtimeStatus,
  progressText,
  bonusBadgeOverride: _bonusBadgeOverride,
  tooltip,
  compact: _compact = false,
  glowMode = 'ready',
  backgroundImage,
  auctionWide = false,
  matchPlayerAspect = false,
  onClick,
}) => {
  const uid = useId().replace(/:/g, '');
  const def = POWER_CARD_BY_ID[powerId];
  const theme = SPEC_POWER_THEMES[powerId];

  const resolvedArt = backgroundImage ?? AUCTION_POWER_CARD_ART[powerId];
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedArt]);

  const isReady = runtimeStatus === 'READY';
  const isSelecting = runtimeStatus === 'SELECTING';
  const isUsed = runtimeStatus === 'USED';
  const isUnavailable = runtimeStatus === 'UNAVAILABLE';
  const isNoTrade = runtimeStatus === 'NO_ELIGIBLE_TRADE';
  const isRestricted = runtimeStatus === 'RESTRICTED';

  const shouldGlow = glowMode === 'activated' ? isUsed : isReady;

  const resolvedTooltip =
    tooltip ??
    `${def.title}: ${def.activationCondition}${progressText ? ` (${progressText})` : ''} → ${def.effectDescription}`;

  const titleText = def.title.toUpperCase();
  const isWorldChamps = powerId === 'WORLD_CHAMPIONS';

  const frameRimStops: [string, string, string] = isSelecting
    ? ['#A5F3FC', '#22D3EE', '#0E7490']
    : isUsed
    ? ['#A7F3D0', '#10B981', '#065F46']
    : theme.outerStops;

  const plaqueStroke = isSelecting
    ? '#22D3EE'
    : isUsed
    ? '#34D399'
    : theme.accentStroke;

  const titleFontSize = isWorldChamps
    ? 'clamp(6px, min(11.4cqw, 7.6cqh), 13.5px)'
    : titleText.length <= 4
    ? 'clamp(9px, min(18cqw, 11.5cqh), 22px)'
    : titleText.length <= 8
    ? 'clamp(7.2px, min(14.6cqw, 9.6cqh), 17.5px)'
    : titleText.length <= 9
    ? 'clamp(6.8px, min(13cqw, 8.8cqh), 16px)'
    : 'clamp(6.4px, min(12cqw, 8.2cqh), 14.5px)';

  const cardShell = (
    <div
      title={resolvedTooltip}
      className={`group relative select-none transition-all duration-150 ${
        auctionWide
          ? 'w-full h-full'
          : matchPlayerAspect
          ? 'w-full aspect-[5/7]'
          : 'w-full aspect-[2/3]'
      } ${
        isUnavailable || isRestricted || isNoTrade ? 'opacity-65 saturate-[0.75]' : ''
      } ${isUsed && glowMode !== 'activated' ? 'opacity-85' : ''} ${
        onClick ? 'cursor-pointer hover:-translate-y-0.5' : ''
      }`}
    >
      {/* Active / Ready / Selecting Outer Aura */}
      {shouldGlow && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-1 z-0 rounded-[14px] bg-gradient-to-tr ${theme.glowClass} blur-[6px] opacity-85`}
        />
      )}
      {isSelecting && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 z-0 rounded-[14px] bg-cyan-400/80 blur-sm"
        />
      )}

      {/* Metallic Double-Bevel Outer Frame */}
      <div
        className="relative z-10 w-full h-full rounded-[12px] p-[2.5px] shadow-[0_8px_20px_rgba(2,8,28,0.85)]"
        style={{
          background: `linear-gradient(145deg, ${frameRimStops[0]} 0%, ${frameRimStops[1]} 48%, ${frameRimStops[2]} 100%)`,
        }}
      >
        {/* Top & Bottom Rim Hot-Spot Glints */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-1/3 h-[2px] rounded-full bg-white/80 blur-[0.8px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 w-1/3 h-[2px] rounded-full bg-white/75 blur-[0.8px]"
        />

        {/* Inner Dark Navy Card Face with Hairline Bevel */}
        <div
          className="relative w-full h-full rounded-[10px] overflow-hidden flex flex-col justify-between bg-[#030B22]"
          style={{
            containerType: 'size',
            boxShadow: `inset 0 0 0 1px ${plaqueStroke}88`,
          }}
        >
          {/* Card Artwork or Fallback Emblem */}
          {resolvedArt && !imgFailed ? (
            <img
              src={resolvedArt}
              alt={`${def.title} power card artwork`}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center scale-[1.07] transition-transform duration-300 group-hover:scale-[1.12]"
            />
          ) : (
            <SpecFallbackEmblem powerId={powerId} theme={theme} uid={uid} />
          )}

          {/* Diagonal Stadium Color Flares (Red/Blue & Card-Specific Streaks) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 mix-blend-screen opacity-75"
            style={{
              background: `radial-gradient(ellipse 68% 42% at 6% 62%, ${theme.beamLeftColor} 0%, transparent 72%), radial-gradient(ellipse 68% 42% at 94% 58%, ${theme.beamRightColor} 0%, transparent 72%)`,
            }}
          />

          {/* Top & Bottom Dark-Navy Contrast Scrims Keeping Center Emblem Luminous */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(2,9,28,0.88)_0%,rgba(2,9,28,0.18)_20%,rgba(2,9,28,0.04)_52%,rgba(2,9,28,0.55)_74%,rgba(2,9,28,0.96)_90%,rgba(2,9,28,0.99)_100%)]"
          />

          {/* Inner Metallic Hairline Inset */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[2px] rounded-[8px]"
            style={{ border: `1px solid ${plaqueStroke}44` }}
          />

          {/* Top Header Inside Card: — POWER CARD — */}
          <div className="sb-spec-power-kicker relative z-10 w-full px-[clamp(5px,6cqw,10px)] pt-[clamp(4px,3.6cqh,8px)] pb-[clamp(2px,1.5cqh,4px)] flex items-center justify-center gap-[clamp(3px,3.5cqw,7px)]">
            <span
              aria-hidden="true"
              className="flex-1 h-[1px] max-w-[18%]"
              style={{
                background: `linear-gradient(90deg, transparent, ${theme.subColor})`,
              }}
            />
            <span
              className="font-display font-extrabold uppercase tracking-[0.14em] leading-none whitespace-nowrap drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
              style={{
                color: theme.subColor,
                fontSize: 'clamp(5.2px, min(7.6cqw, 5.2cqh), 9.5px)',
              }}
            >
              POWER CARD
            </span>
            <span
              aria-hidden="true"
              className="flex-1 h-[1px] max-w-[18%]"
              style={{
                background: `linear-gradient(90deg, ${theme.subColor}, transparent)`,
              }}
            />
          </div>

          {/* Bottom Sculpted Chamfered Nameplate With Card-Specific Crest & Card Name */}
          <div className="sb-spec-power-plate relative z-10 mx-[clamp(4px,5cqw,8px)] mb-[clamp(4px,3.8cqh,8px)] px-[clamp(4px,5cqw,9px)] pt-[clamp(3px,2.4cqh,6px)] pb-[clamp(4px,3.4cqh,7px)] flex flex-col items-center justify-center text-center">
            {/* Crisp SVG Chamfered Octagon Plaque */}
            <svg
              viewBox="0 0 200 72"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
            >
              <defs>
                <linearGradient id={`plaque-rim-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={frameRimStops[0]} />
                  <stop offset="50%" stopColor={frameRimStops[1]} />
                  <stop offset="100%" stopColor={frameRimStops[2]} />
                </linearGradient>
              </defs>
              <path
                d="M 16 2 H 184 L 198 18 V 54 L 184 70 H 16 L 2 54 V 18 Z"
                fill={theme.plaqueFill}
                stroke={`url(#plaque-rim-${uid})`}
                strokeWidth="3.2"
              />
              <path
                d="M 18 5.5 H 182 L 194.5 19.5 V 52.5 L 182 66.5 H 18 L 5.5 52.5 V 19.5 Z"
                fill="none"
                stroke={plaqueStroke}
                strokeOpacity="0.45"
                strokeWidth="1.1"
              />
            </svg>

            {/* Centered Mini Crest Divider (Unique Per Card) */}
            <div className="relative z-10 w-3/4 flex items-center justify-center gap-[clamp(3px,3cqw,6px)] mb-[clamp(1px,1.2cqh,3px)]">
              <span
                aria-hidden="true"
                className="flex-1 h-[1px]"
                style={{
                  background: `linear-gradient(90deg, transparent, ${plaqueStroke})`,
                }}
              />
              <SpecMiniCrest kind={theme.crestKind} color={theme.subColor} />
              <span
                aria-hidden="true"
                className="flex-1 h-[1px]"
                style={{
                  background: `linear-gradient(90deg, ${plaqueStroke}, transparent)`,
                }}
              />
            </div>

            {/* Card Title */}
            {isWorldChamps ? (
              <div
                className="relative z-10 w-full font-display font-black uppercase tracking-[0.02em] leading-[1.03] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]"
                style={{
                  color: theme.titleColor,
                  fontSize: titleFontSize,
                }}
              >
                <div>WORLD</div>
                <div>CHAMPIONS</div>
              </div>
            ) : (
              <div
                className="sb-spec-power-title relative z-10 w-full font-display font-black uppercase tracking-[0.02em] leading-[1.06] whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]"
                style={{
                  color: theme.titleColor,
                  fontSize: titleFontSize,
                }}
              >
                {titleText}
              </div>
            )}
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
        className={`${
          auctionWide ? 'w-full h-full min-w-0 overflow-hidden' : 'w-full'
        } text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-[12px]`}
      >
        {cardShell}
      </button>
    );
  }

  return cardShell;
});
