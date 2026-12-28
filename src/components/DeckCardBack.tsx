import React, { useId } from 'react';
import { CRICKET_ROLES } from '../data/cricketConfig';
import { CRICKET_ROLE_BY_POSITION } from '../data/cricketMatch';
import { Position } from '../data/gddData';
import { CricketRoleIcon } from './CricketRoleIcon';
import { useIsCricket } from './MatchSport';

export type DeckBackVariant = Position | 'HIDDEN' | 'PICK' | 'HOOPS' | 'GRIDIRON';

interface DeckBackTheme {
  shortCode: string;
  fullLabel: string;
  edgeLabel: string;
  outerStops: [string, string, string];
  outerStroke: string;
  innerStroke: string;
  interiorStops: [string, string, string];
  patternColor: string;
  accentColor: string;
  emblemFill: string;
  footerStops: [string, string];
  footerTextColor: string;
  footerBorderColor: string;
  glowClass: string;
  readyShadowClass: string;
}

const DECK_BACK_THEMES: Record<DeckBackVariant, DeckBackTheme> = {
  GK: {
    shortCode: 'GK',
    fullLabel: 'GOALKEEPER',
    edgeLabel: 'GK DECK',
    outerStops: ['#FFF5C0', '#E5A817', '#8E5603'],
    outerStroke: '#FEF3C7',
    innerStroke: '#F59E0B',
    interiorStops: ['#E5A817', '#B87606', '#7A4902'],
    patternColor: '#FEF3C7',
    accentColor: '#FFFBEB',
    emblemFill: '#784703',
    footerStops: ['#FFF0A6', '#D9930A'],
    footerTextColor: '#271102',
    footerBorderColor: '#FFFBEB',
    glowClass: 'from-amber-300/75 via-yellow-200/80 to-amber-500/75',
    readyShadowClass:
      'drop-shadow-[0_0_10px_rgba(234,179,8,0.65)] drop-shadow-[0_4px_8px_rgba(68,38,10,0.3)]',
  },
  DEF: {
    shortCode: 'DEF',
    fullLabel: 'DEFENDER',
    edgeLabel: 'DEF DECK',
    outerStops: ['#CBEAFE', '#207BF5', '#0D3F9E'],
    outerStroke: '#DBEAFE',
    innerStroke: '#60A5FA',
    interiorStops: ['#2B84FA', '#135ED1', '#093582'],
    patternColor: '#BFDBFE',
    accentColor: '#EFF6FF',
    emblemFill: '#0B3A8C',
    footerStops: ['#93C5FD', '#2563EB'],
    footerTextColor: '#FFFFFF',
    footerBorderColor: '#EFF6FF',
    glowClass: 'from-blue-400/75 via-sky-200/80 to-blue-600/75',
    readyShadowClass:
      'drop-shadow-[0_0_10px_rgba(37,99,235,0.6)] drop-shadow-[0_4px_8px_rgba(68,38,10,0.3)]',
  },
  MID: {
    shortCode: 'MID',
    fullLabel: 'MIDFIELDER',
    edgeLabel: 'MID DECK',
    outerStops: ['#F3D9BF', '#A8642F', '#54290C'],
    outerStroke: '#F7E6D6',
    innerStroke: '#D0935C',
    interiorStops: ['#B16B34', '#814718', '#4A240B'],
    patternColor: '#EBC8A6',
    accentColor: '#FDF6EF',
    emblemFill: '#54290C',
    footerStops: ['#DFAE80', '#9A5524'],
    footerTextColor: '#2B1303',
    footerBorderColor: '#FDF6EF',
    glowClass: 'from-orange-700/75 via-orange-200/80 to-orange-900/75',
    readyShadowClass:
      'drop-shadow-[0_0_10px_rgba(184,116,60,0.6)] drop-shadow-[0_4px_8px_rgba(68,38,10,0.3)]',
  },
  ATK: {
    shortCode: 'ATT',
    fullLabel: 'ATTACKER',
    edgeLabel: 'ATT DECK',
    outerStops: ['#FFD6DD', '#EE2448', '#8C0B23'],
    outerStroke: '#FFE4E6',
    innerStroke: '#FB7185',
    interiorStops: ['#F0264B', '#BF1232', '#7B081D'],
    patternColor: '#FECDD3',
    accentColor: '#FFF1F2',
    emblemFill: '#880D24',
    footerStops: ['#FDA4AF', '#E11D48'],
    footerTextColor: '#FFFFFF',
    footerBorderColor: '#FFF1F2',
    glowClass: 'from-rose-400/75 via-red-200/80 to-rose-600/75',
    readyShadowClass:
      'drop-shadow-[0_0_10px_rgba(225,29,72,0.6)] drop-shadow-[0_4px_8px_rgba(68,38,10,0.3)]',
  },
  HIDDEN: {
    shortCode: '?',
    fullLabel: 'HIDDEN DECK',
    edgeLabel: 'HIDDEN',
    outerStops: ['#FEF08A', '#7E22CE', '#3B0764'],
    outerStroke: '#FEF3C7',
    innerStroke: '#C084FC',
    interiorStops: ['#7E22CE', '#581C87', '#2E1065'],
    patternColor: '#FDE68A',
    accentColor: '#FEF9C3',
    emblemFill: '#4C1D95',
    footerStops: ['#FDE68A', '#D97706'],
    footerTextColor: '#271203',
    footerBorderColor: '#FFFBEB',
    glowClass: 'from-purple-400/65 via-amber-200/75 to-purple-500/65',
    readyShadowClass:
      'drop-shadow-[0_0_10px_rgba(147,51,234,0.5)] drop-shadow-[0_4px_8px_rgba(68,38,10,0.3)]',
  },
  PICK: {
    shortCode: 'PICK',
    fullLabel: 'PLAYER POOL',
    edgeLabel: 'AUCTION',
    outerStops: ['#E0F2FE', '#38BDF8', '#1D4ED8'],
    outerStroke: '#BAE6FD',
    innerStroke: '#38BDF8',
    interiorStops: ['#2563EB', '#1E40AF', '#0B1A4A'],
    patternColor: '#7DD3FC',
    accentColor: '#E0F2FE',
    emblemFill: '#0A2472',
    footerStops: ['#7DD3FC', '#0284C7'],
    footerTextColor: '#020617',
    footerBorderColor: '#E0F2FE',
    glowClass: 'from-cyan-300/90 via-sky-400/95 to-blue-600/90',
    readyShadowClass:
      'drop-shadow-[0_0_14px_rgba(56,189,248,0.85)] drop-shadow-[0_0_28px_rgba(37,99,235,0.65)]',
  },
  HOOPS: {
    shortCode: 'NBA',
    fullLabel: 'PLAYER DECK',
    edgeLabel: 'NBA DECK',
    outerStops: ['#FFE3C2', '#F97316', '#8A3208'],
    outerStroke: '#FFEDD5',
    innerStroke: '#FB923C',
    interiorStops: ['#17409C', '#0C2563', '#06143C'],
    patternColor: '#FDBA74',
    accentColor: '#FFEDD5',
    emblemFill: '#7C2D12',
    footerStops: ['#FDBA74', '#EA580C'],
    footerTextColor: '#2B1003',
    footerBorderColor: '#FFEDD5',
    glowClass: 'from-orange-400/80 via-amber-200/85 to-orange-600/80',
    readyShadowClass:
      'drop-shadow-[0_0_10px_rgba(249,115,22,0.65)] drop-shadow-[0_4px_8px_rgba(68,38,10,0.3)]',
  },
  GRIDIRON: {
    shortCode: 'NFL',
    fullLabel: 'PLAYER DECK',
    edgeLabel: 'NFL DECK',
    outerStops: ['#DCFCE7', '#22A052', '#0B4A24'],
    outerStroke: '#DCFCE7',
    innerStroke: '#4ADE80',
    interiorStops: ['#17409C', '#0C2563', '#06143C'],
    patternColor: '#86EFAC',
    accentColor: '#F0FDF4',
    emblemFill: '#4A1D0A',
    footerStops: ['#86EFAC', '#16A34A'],
    footerTextColor: '#052E16',
    footerBorderColor: '#F0FDF4',
    glowClass: 'from-green-400/80 via-emerald-200/85 to-green-600/80',
    readyShadowClass:
      'drop-shadow-[0_0_10px_rgba(34,197,94,0.65)] drop-shadow-[0_4px_8px_rgba(6,40,20,0.3)]',
  },
};

/** Deck colours in cricket: blue wicketkeeper, gold batsmen, purple all-rounders, teal bowlers. */
const CRICKET_DECK_COLOURS: Record<Position, DeckBackTheme> = {
  GK: DECK_BACK_THEMES.DEF,
  DEF: DECK_BACK_THEMES.GK,
  MID: {
    ...DECK_BACK_THEMES.HIDDEN,
    outerStops: ['#EBCBFF', '#9B3DF0', '#43108A'],
    patternColor: '#D8B4FE',
    accentColor: '#F6E6FF',
    footerStops: ['#D8B4FE', '#7E22CE'],
    footerTextColor: '#FFFFFF',
    footerBorderColor: '#F6E6FF',
  },
  ATK: {
    ...DECK_BACK_THEMES.ATK,
    outerStops: ['#CCFBF1', '#14B8A6', '#0B5D55'],
    outerStroke: '#CCFBF1',
    innerStroke: '#2DD4BF',
    interiorStops: ['#14A89A', '#0C7A70', '#064A44'],
    patternColor: '#99F6E4',
    accentColor: '#F0FDFA',
    emblemFill: '#07564F',
    footerStops: ['#5EEAD4', '#0D9488'],
    footerTextColor: '#042F2E',
    footerBorderColor: '#F0FDFA',
    glowClass: 'from-teal-400/75 via-emerald-200/80 to-teal-600/75',
    readyShadowClass:
      'drop-shadow-[0_0_10px_rgba(20,184,166,0.6)] drop-shadow-[0_4px_8px_rgba(68,38,10,0.3)]',
  },
};

function getDeckTheme(variant: DeckBackVariant, cricket: boolean): DeckBackTheme {
  if (!cricket || variant === 'HIDDEN' || variant === 'PICK' || variant === 'HOOPS' || variant === 'GRIDIRON') {
    return DECK_BACK_THEMES[variant];
  }
  const { code, label } = CRICKET_ROLES[CRICKET_ROLE_BY_POSITION[variant]];
  return {
    ...CRICKET_DECK_COLOURS[variant],
    shortCode: code,
    fullLabel: label.toUpperCase(),
    edgeLabel: `${code} DECK`,
  };
}

const FACETED_OUTER_PATH =
  'M 9 4 H 211 L 216 9 V 321 L 211 326 H 9 L 4 321 V 9 Z';

const FACETED_INNER_PATH =
  'M 16 12 H 204 L 208 16 V 104 L 201 114 V 216 L 208 226 V 304 L 201 310 H 166 L 157 319 H 63 L 54 310 H 19 L 12 304 V 226 L 19 216 V 114 L 12 104 V 16 Z';

const FOOTER_TRAPEZOID_PATH = 'M 54 326 L 63 308 H 157 L 166 326 Z';
const RIGHT_EDGE_TAB_PATH = 'M 216 112 L 201 120 V 210 L 216 218 Z';

interface DeckCardBackProps {
  variant: DeckBackVariant;
  /** Text on the crest, in place of the deck's own code. */
  code?: string;
  count?: number;
  subtitle?: string;
  footerText?: string;
  edgeLabel?: string;
  subCaption?: string;
  stackDepth?: boolean;
  interactive?: boolean;
  disabled?: boolean;
  dimmed?: boolean;
  glow?: boolean;
  tooltip?: string;
  onClick?: () => void;
}

export const DeckCardBack: React.FC<DeckCardBackProps> = React.memo(({
  variant,
  code,
  count,
  subtitle,
  footerText,
  edgeLabel,
  subCaption,
  stackDepth = true,
  interactive = false,
  disabled = false,
  dimmed = false,
  glow = false,
  tooltip,
  onClick,
}) => {
  const uid = useId().replace(/:/g, '');
  const cricket = useIsCricket();
  const theme = getDeckTheme(variant, cricket);
  const crestCode = code ?? theme.shortCode;
  const cricketRole = cricket && variant !== 'HIDDEN' && variant !== 'PICK' && variant !== 'HOOPS' && variant !== 'GRIDIRON' ? CRICKET_ROLE_BY_POSITION[variant] : null;
  const isClickable = Boolean(onClick) && !disabled;
  const isEmpty = count !== undefined && count === 0;

  const bottomText = (
    footerText ??
    (isEmpty ? 'EMPTY' : isClickable ? 'DRAW' : 'SQUADBREAK')
  ).toUpperCase();

  const subText = (subtitle ?? theme.fullLabel).trim().toUpperCase();
  const subLen = subText.length;
  const subFontSize = subLen <= 11 ? 12.2 : subLen <= 15 ? 10.6 : 9.2;
  const subTextLength = subLen * subFontSize * 0.64 > 154 ? 154 : undefined;

  const showTwoBackCards = stackDepth && (count === undefined || count > 2);
  const showOneBackCard = stackDepth && (count === undefined || count > 0);

  const innerCard = (
    <div
      title={tooltip}
      className={`relative w-full aspect-[5/7] select-none transition-all duration-150 ease-out ${
        glow ? theme.readyShadowClass : 'drop-shadow-[0_4px_8px_rgba(68,38,10,0.28)]'
      } ${dimmed || isEmpty ? 'opacity-55 saturate-[0.65]' : ''} ${
        isClickable || interactive ? 'hover:-translate-y-1 cursor-pointer' : ''
      }`}
    >
      {/* Physical Stacked Card Layers Behind Face-Down Top Card */}
      {showTwoBackCards && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 translate-x-[4px] translate-y-[4px] rounded-xl bg-[#3D2410]/25 border border-[#8C6239]/35 z-0"
        />
      )}
      {showOneBackCard && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 translate-x-[2px] translate-y-[2px] rounded-xl bg-[#3D2410]/35 border border-[#8C6239]/45 z-0"
        />
      )}

      {/* Subtle Ready-To-Draw Backlight Glow */}
      {glow && !isEmpty && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-1 z-0 rounded-xl bg-gradient-to-tr ${theme.glowClass} blur-[5px] opacity-75`}
        />
      )}

      {/* Main Face-Down Card Back Vector */}
      <svg
        viewBox="0 0 220 330"
        preserveAspectRatio="none"
        className="relative z-10 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`db-outer-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={theme.outerStops[0]} />
            <stop offset="50%" stopColor={theme.outerStops[1]} />
            <stop offset="100%" stopColor={theme.outerStops[2]} />
          </linearGradient>

          <linearGradient id={`db-int-${uid}`} x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stopColor={theme.interiorStops[0]} />
            <stop offset="52%" stopColor={theme.interiorStops[1]} />
            <stop offset="100%" stopColor={theme.interiorStops[2]} />
          </linearGradient>

          <linearGradient id={`db-foot-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={theme.footerStops[0]} />
            <stop offset="100%" stopColor={theme.footerStops[1]} />
          </linearGradient>

          <linearGradient id={`db-sheen-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          <radialGradient id={`db-halo-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={theme.accentColor} stopOpacity="0.55" />
            <stop offset="65%" stopColor={theme.patternColor} stopOpacity="0.16" />
            <stop offset="100%" stopColor={theme.patternColor} stopOpacity="0" />
          </radialGradient>

          {/* Ornamental Card-Back Diamond Guilloché Pattern */}
          <pattern
            id={`db-lattice-${uid}`}
            width="22"
            height="22"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 11 0 L 22 11 L 11 22 L 0 11 Z"
              fill="none"
              stroke={theme.patternColor}
              strokeOpacity="0.2"
              strokeWidth="1"
            />
            <circle cx="11" cy="11" r="1.4" fill={theme.accentColor} fillOpacity="0.22" />
          </pattern>

          <clipPath id={`db-clip-${uid}`}>
            <path d={FACETED_INNER_PATH} />
          </clipPath>
        </defs>

        {/* Outer Faceted Card Frame */}
        <path
          d={FACETED_OUTER_PATH}
          fill={`url(#db-outer-${uid})`}
          stroke={glow && !isEmpty ? theme.accentColor : theme.outerStroke}
          strokeWidth={glow && !isEmpty ? '3' : '1.8'}
        />

        {/* Inner Chamfer Shadow */}
        <path
          d={FACETED_INNER_PATH}
          fill="#000000"
          fillOpacity="0.28"
          transform="translate(0, 1.4)"
        />

        {/* Clipped Ornamental Card Back Surface */}
        <g clipPath={`url(#db-clip-${uid})`}>
          <rect x="0" y="0" width="220" height="330" fill={`url(#db-int-${uid})`} />
          <rect x="0" y="0" width="220" height="330" fill={`url(#db-lattice-${uid})`} />

          {/* Diagonal Metallic Sheen */}
          <polygon points="-20,155 160,10 202,10 -20,196" fill={`url(#db-sheen-${uid})`} />
          <polygon points="36,330 225,160 225,198 78,330" fill={`url(#db-sheen-${uid})`} />

          {/* Symmetrical Double Card-Back Border Framing */}
          <rect
            x="24"
            y="24"
            width="172"
            height="274"
            rx="10"
            fill="none"
            stroke={theme.accentColor}
            strokeOpacity="0.32"
            strokeWidth="1.4"
          />
          <rect
            x="30"
            y="30"
            width="160"
            height="262"
            rx="7"
            fill="none"
            stroke={theme.patternColor}
            strokeOpacity="0.28"
            strokeWidth="1"
            strokeDasharray="4 3"
          />

          {/* Central Radial Glow Behind Card-Back Crest */}
          <circle cx="110" cy="144" r="78" fill={`url(#db-halo-${uid})`} />
        </g>

        {/* Crisp Inner Metallic Rim */}
        <path
          d={FACETED_INNER_PATH}
          fill="none"
          stroke={theme.innerStroke}
          strokeWidth="2"
          strokeOpacity="0.92"
        />

        {/* Corner Brackets */}
        <g fill="none" stroke={theme.outerStroke} strokeWidth="2.2" strokeLinecap="square" opacity="0.92">
          <path d="M 8 34 V 8 H 34" />
          <path d="M 186 8 H 212 V 34" />
          <path d="M 8 296 V 322 H 34" />
          <path d="M 186 322 H 212 V 296" />
        </g>

        {/* Top Header Mini Brand + Remaining Count Badge */}
        <text
          x="32"
          y="46"
          fill={theme.accentColor}
          opacity="0.9"
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: '10.5px',
            letterSpacing: '0.14em',
          }}
        >
          SB
        </text>

        {count !== undefined && (
          <g transform="translate(154, 28)">
            <rect
              x="0"
              y="0"
              width="38"
              height="24"
              rx="6"
              fill="#020617"
              fillOpacity="0.82"
              stroke={theme.accentColor}
              strokeWidth="1.5"
            />
            <text
              x="19"
              y="16.5"
              textAnchor="middle"
              fill={isEmpty ? '#FDA4AF' : '#FFFFFF'}
              style={{
                fontFamily: 'var(--font-mono)',
                fontWeight: 700,
                fontSize: '13px',
              }}
            >
              {count}
            </text>
          </g>
        )}

        {/* Central Sculpted Card-Back Shield Crest */}
        <g transform="translate(110, 144)">
          {/* Outer Hexagonal / Heraldic Crest */}
          <polygon
            points="0,-66 56,-34 56,34 0,66 -56,34 -56,-34"
            fill={theme.emblemFill}
            stroke={`url(#db-outer-${uid})`}
            strokeWidth="4"
          />
          <polygon
            points="0,-54 45,-27 45,27 0,54 -45,27 -45,-27"
            fill="none"
            stroke={theme.accentColor}
            strokeOpacity="0.6"
            strokeWidth="1.5"
          />

          {/* Position / Hidden Thematic Symbol Behind Code */}
          {cricketRole && (
            <svg x="-40" y="-40" width="80" height="80" opacity="0.4">
              <CricketRoleIcon role={cricketRole} />
            </svg>
          )}
          {!cricketRole && variant === 'GK' && (
            <g opacity="0.28" stroke={theme.accentColor} fill="none" strokeWidth="2.4">
              <path d="M -28 24 V -18 H 28 V 24" />
              <line x1="-28" y1="-4" x2="28" y2="-4" strokeWidth="1.2" />
              <line x1="-10" y1="-18" x2="-10" y2="24" strokeWidth="1.2" />
              <line x1="10" y1="-18" x2="10" y2="24" strokeWidth="1.2" />
            </g>
          )}
          {!cricketRole && variant === 'DEF' && (
            <path
              d="M 0 -36 L 30 -24 V 2 C 30 20 18 32 0 40 C -18 32 -30 20 -30 2 V -24 Z"
              fill={theme.patternColor}
              fillOpacity="0.22"
              stroke={theme.accentColor}
              strokeOpacity="0.45"
              strokeWidth="2"
            />
          )}
          {!cricketRole && variant === 'MID' && (
            <g opacity="0.32" stroke={theme.accentColor} fill="none" strokeWidth="2">
              <circle cx="0" cy="0" r="32" />
              <line x1="0" y1="-38" x2="0" y2="38" />
              <line x1="-38" y1="0" x2="38" y2="0" />
            </g>
          )}
          {!cricketRole && variant === 'ATK' && (
            <path
              d="M 0 -40 L 14 -10 L 38 0 L 14 10 L 0 40 L -14 10 L -38 0 L -14 -10 Z"
              fill={theme.patternColor}
              fillOpacity="0.24"
              stroke={theme.accentColor}
              strokeOpacity="0.45"
              strokeWidth="1.8"
            />
          )}
          {variant === 'HIDDEN' && (
            <g opacity="0.32" stroke={theme.accentColor} fill="none" strokeWidth="2">
              <circle cx="0" cy="0" r="34" strokeDasharray="5 4" />
              <polygon points="0,-28 24,0 0,28 -24,0" />
            </g>
          )}
          {variant === 'PICK' && (
            <g opacity="0.4" stroke={theme.accentColor} fill="none" strokeWidth="2">
              <circle cx="0" cy="0" r="36" strokeDasharray="6 4" />
              <circle cx="0" cy="0" r="24" strokeOpacity="0.65" />
              <line x1="0" y1="-44" x2="0" y2="-30" />
              <line x1="0" y1="30" x2="0" y2="44" />
              <line x1="-44" y1="0" x2="-30" y2="0" />
              <line x1="30" y1="0" x2="44" y2="0" />
            </g>
          )}

          {variant === 'HOOPS' && (
            <g>
              <circle r="42" fill="#F97316" stroke="#431407" strokeWidth="2.6" />
              <path
                d="M -42 0 H 42 M 0 -42 V 42 M -30 -29.4 Q -8 0 -30 29.4 M 30 -29.4 Q 8 0 30 29.4"
                fill="none"
                stroke="#431407"
                strokeWidth="2.4"
              />
            </g>
          )}

          {variant === 'GRIDIRON' && (
            <g transform="rotate(-32)">
              <path d="M -54 0 Q 0 -58 54 0 Q 0 58 -54 0 Z" fill="#9A4A1C" stroke="#3B1505" strokeWidth="2.6" />
              <path d="M -37 -14.5 Q -30 0 -37 14.5 M 37 -14.5 Q 30 0 37 14.5" fill="none" stroke="#FFF7ED" strokeWidth="4.5" />
            </g>
          )}

          {/* Bold Center Position / Hidden / Pick Emblem Text */}
          <text
            x="0"
            y="14"
            textAnchor="middle"
            fill="#FFFFFF"
            stroke={theme.emblemFill}
            strokeWidth="3.5"
            paintOrder="stroke fill"
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize:
                variant === 'HIDDEN' ? '48px' : variant === 'PICK' ? '33px' : crestCode.length > 3 ? '30px' : '38px',
              letterSpacing: variant === 'PICK' ? '0.06em' : '0.02em',
            }}
          >
            {crestCode}
          </text>
        </g>

        {/* Ornamental Lower Deck Nameplate */}
        <g>
          <line
            x1="34"
            y1="234"
            x2="186"
            y2="234"
            stroke={theme.accentColor}
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
          <text
            x="110"
            y="258"
            textAnchor="middle"
            fill={theme.accentColor}
            textLength={subTextLength}
            lengthAdjust={subTextLength ? 'spacingAndGlyphs' : undefined}
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              fontSize: `${subFontSize}px`,
              letterSpacing: '0.1em',
            }}
          >
            {subText}
          </text>
          <text
            x="110"
            y="278"
            textAnchor="middle"
            fill="#FFFFFF"
            opacity="0.72"
            style={{
              fontFamily: 'var(--font-mono)',
              fontWeight: 700,
              fontSize: '9.5px',
              letterSpacing: '0.16em',
            }}
          >
            {subCaption ?? (variant === 'HIDDEN' ? 'FACE DOWN' : variant === 'PICK' ? 'AUCTION POOL' : 'DECK')}
          </text>
        </g>

        {/* Right Side Edge Vertical Stamp */}
        <g>
          <path
            d={RIGHT_EDGE_TAB_PATH}
            fill={`url(#db-foot-${uid})`}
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
              fontSize: '8.5px',
              letterSpacing: '0.14em',
            }}
          >
            {edgeLabel ?? theme.edgeLabel}
          </text>
        </g>

        {/* Bottom Trapezoid Plate */}
        <path
          d={FOOTER_TRAPEZOID_PATH}
          fill={isEmpty ? '#334155' : `url(#db-foot-${uid})`}
          stroke={isEmpty ? '#64748B' : theme.footerBorderColor}
          strokeWidth="1.2"
        />
        <text
          x="110"
          y="320.5"
          textAnchor="middle"
          fill={isEmpty ? '#CBD5E1' : theme.footerTextColor}
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: '9.5px',
            letterSpacing: '0.12em',
          }}
        >
          {bottomText}
        </text>
      </svg>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={tooltip}
        className="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-xl disabled:cursor-not-allowed"
      >
        {innerCard}
      </button>
    );
  }

  return innerCard;
});
