import React, { useId } from 'react';
import { NbaPowerCardKind } from '../types/nba2k';

export type NbaPowerCardState = 'ready' | 'active' | 'locked' | 'showcase';

interface NbaPowerTheme {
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

const NBA_POWER_THEMES: Record<NbaPowerCardKind, NbaPowerTheme> = {
  TEAMMATE: {
    title: 'TEAMMATE',
    subtitle: '1+ SPECIAL TEAM',
    topCode: '+10',
    topSub: 'EXTRA',
    readyAction: 'USE +10',
    outerStops: ['#E0F2FE', '#0EA5E9', '#0C4A6E'],
    outerStroke: '#F0F9FF',
    innerBorderStroke: '#7DD3FC',
    interiorStops: ['#0369A1', '#082F49', '#020B17'],
    facetHighlightColor: '#BAE6FD',
    facetHighlightOpacity: 0.32,
    footerStops: ['#7DD3FC', '#0284C7'],
    footerTextColor: '#041C2C',
    footerBorderColor: '#E0F2FE',
    titleColor: '#E0F2FE',
    roleColor: '#7DD3FC',
    dividerColor: '#38BDF8',
    subColor: '#BAE6FD',
    flareColor: '#38BDF8',
    sparkleColor: '#F0F9FF',
    readyBacklightClass: 'from-sky-400/90 via-cyan-200/95 to-blue-500/90',
    readyShadowClass:
      'drop-shadow-[0_0_16px_rgba(56,189,248,0.92)] drop-shadow-[0_8px_14px_rgba(0,0,0,0.68)]',
    readyStroke: '#7DD3FC',
  },
  CHEMISTRY: {
    title: 'CHEMISTRY',
    subtitle: '3 SAME TEAM',
    topCode: '+20',
    topSub: 'PTS',
    readyAction: 'USE +20',
    outerStops: ['#FFE4E6', '#E11D48', '#5C0A1E'],
    outerStroke: '#FFF1F2',
    innerBorderStroke: '#FDA4AF',
    interiorStops: ['#881337', '#450A1B', '#170309'],
    facetHighlightColor: '#FECDD3',
    facetHighlightOpacity: 0.28,
    footerStops: ['#FDA4AF', '#E11D48'],
    footerTextColor: '#2E0310',
    footerBorderColor: '#FFE4E6',
    titleColor: '#FFE4E6',
    roleColor: '#FDA4AF',
    dividerColor: '#FB7185',
    subColor: '#FECDD3',
    flareColor: '#FB7185',
    sparkleColor: '#FFF1F2',
    readyBacklightClass: 'from-rose-500/85 via-red-300/95 to-amber-400/85',
    readyShadowClass:
      'drop-shadow-[0_0_16px_rgba(251,113,133,0.92)] drop-shadow-[0_8px_14px_rgba(0,0,0,0.68)]',
    readyStroke: '#FDA4AF',
  },
  CONFERENCE: {
    title: 'CONFERENCE',
    subtitle: '4/5 SAME CONF',
    topCode: '+10',
    topSub: '+12 SYN',
    readyAction: 'USE +10',
    outerStops: ['#DBEAFE', '#2563EB', '#0C1A3B'],
    outerStroke: '#EFF6FF',
    innerBorderStroke: '#93C5FD',
    interiorStops: ['#1E3A8A', '#0F1F4B', '#050B1F'],
    facetHighlightColor: '#BFDBFE',
    facetHighlightOpacity: 0.3,
    footerStops: ['#93C5FD', '#2563EB'],
    footerTextColor: '#061530',
    footerBorderColor: '#DBEAFE',
    titleColor: '#EFF6FF',
    roleColor: '#93C5FD',
    dividerColor: '#60A5FA',
    subColor: '#BFDBFE',
    flareColor: '#60A5FA',
    sparkleColor: '#EFF6FF',
    readyBacklightClass: 'from-blue-500/85 via-sky-300/95 to-red-500/80',
    readyShadowClass:
      'drop-shadow-[0_0_16px_rgba(96,165,250,0.92)] drop-shadow-[0_8px_14px_rgba(0,0,0,0.68)]',
    readyStroke: '#93C5FD',
  },
  ELITE_MAX: {
    title: 'ELITE MAX',
    subtitle: '3+ ELITE CARDS',
    topCode: '+10',
    topSub: 'WAIVE',
    readyAction: 'USE +10',
    outerStops: ['#F3E8FF', '#9333EA', '#2E0854'],
    outerStroke: '#FAF5FF',
    innerBorderStroke: '#D8B4FE',
    interiorStops: ['#6B21A8', '#2E0854', '#0F0220'],
    facetHighlightColor: '#E9D5FF',
    facetHighlightOpacity: 0.32,
    footerStops: ['#D8B4FE', '#7E22CE'],
    footerTextColor: '#1A0433',
    footerBorderColor: '#F3E8FF',
    titleColor: '#F5D0FE',
    roleColor: '#D8B4FE',
    dividerColor: '#C084FC',
    subColor: '#E9D5FF',
    flareColor: '#E879F9',
    sparkleColor: '#FAF5FF',
    readyBacklightClass: 'from-purple-500/85 via-fuchsia-300/95 to-cyan-400/85',
    readyShadowClass:
      'drop-shadow-[0_0_16px_rgba(216,180,254,0.92)] drop-shadow-[0_8px_14px_rgba(0,0,0,0.68)]',
    readyStroke: '#E879F9',
  },
  LEGENDARY: {
    title: 'LEGENDARY',
    subtitle: '3 SAME TEAM',
    topCode: '10P',
    topSub: 'LEGEND',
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
      'drop-shadow-[0_0_16px_rgba(254,240,138,0.92)] drop-shadow-[0_8px_14px_rgba(0,0,0,0.68)]',
    readyStroke: '#FEF08A',
  },
  ALL_STAR: {
    title: 'ALL-STARS',
    subtitle: '3+ ALL-STARS',
    topCode: '3★',
    topSub: 'UNLOCK',
    readyAction: 'UNLOCK',
    outerStops: ['#FEF08A', '#3B82F6', '#DC2626'],
    outerStroke: '#FFFBEB',
    innerBorderStroke: '#FDE047',
    interiorStops: ['#1E3A8A', '#0F172A', '#991B1B'],
    facetHighlightColor: '#FFFFFF',
    facetHighlightOpacity: 0.36,
    footerStops: ['#FDE047', '#DC2626'],
    footerTextColor: '#FFFFFF',
    footerBorderColor: '#FEF9C3',
    titleColor: '#FFFFFF',
    roleColor: '#FDE68A',
    dividerColor: '#60A5FA',
    subColor: '#FEF08A',
    flareColor: '#93C5FD',
    sparkleColor: '#FEF08A',
    readyBacklightClass: 'from-blue-400/90 via-yellow-300/95 to-red-500/90',
    readyShadowClass:
      'drop-shadow-[0_0_18px_rgba(253,224,71,0.95)] drop-shadow-[0_8px_14px_rgba(0,0,0,0.68)]',
    readyStroke: '#FEF08A',
  },
};

const FACETED_OUTER_PATH =
  'M 9 4 H 211 L 216 9 V 321 L 211 326 H 9 L 4 321 V 9 Z';

const FACETED_INNER_PATH =
  'M 16 12 H 204 L 208 16 V 104 L 201 114 V 216 L 208 226 V 304 L 201 310 H 166 L 157 319 H 63 L 54 310 H 19 L 12 304 V 226 L 19 216 V 114 L 12 104 V 16 Z';

const FOOTER_TRAPEZOID_PATH = 'M 54 326 L 63 308 H 157 L 166 326 Z';
const RIGHT_EDGE_TAB_PATH = 'M 216 112 L 201 120 V 210 L 216 218 Z';

interface NbaPowerTradingCardProps {
  kind: NbaPowerCardKind;
  state: NbaPowerCardState;
  statusSublabel?: string;
  tooltip?: string;
  onClick?: () => void;
}

export const NbaPowerTradingCard: React.FC<NbaPowerTradingCardProps> = ({
  kind,
  state,
  statusSublabel,
  tooltip,
  onClick,
}) => {
  const uid = useId().replace(/:/g, '');
  const theme = NBA_POWER_THEMES[kind];
  const interactive = Boolean(onClick) && state === 'ready';

  const subText = (statusSublabel || theme.subtitle).trim().toUpperCase();
  const subLen = subText.length;
  const subFontSize = subLen <= 13 ? 11.2 : subLen <= 17 ? 9.8 : 8.6;
  const subTextLength = subLen * subFontSize * 0.64 > 158 ? 158 : undefined;

  const footerLabel =
    state === 'active'
      ? 'ACTIVE'
      : state === 'ready'
      ? theme.readyAction
      : state === 'locked'
      ? 'LOCKED'
      : 'NBA POWER';

  const footerFill =
    state === 'active'
      ? '#10B981'
      : state === 'locked'
      ? '#1E293B'
      : `url(#npfooter-${uid})`;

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
      ? 'drop-shadow-[0_0_12px_rgba(16,185,129,0.78)] drop-shadow-[0_8px_14px_rgba(0,0,0,0.62)]'
      : 'drop-shadow-[0_8px_14px_rgba(0,0,0,0.55)]';

  const cardBody = (
    <div
      title={tooltip}
      className={`relative w-full aspect-[2/3] select-none transition-all duration-150 ease-out ${outerShadowClass} ${
        state === 'locked' ? 'opacity-65 saturate-[0.65]' : ''
      } ${interactive ? 'hover:-translate-y-1.5 cursor-pointer' : ''}`}
    >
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
          <linearGradient id={`npouter-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={theme.outerStops[0]} />
            <stop offset="50%" stopColor={theme.outerStops[1]} />
            <stop offset="100%" stopColor={theme.outerStops[2]} />
          </linearGradient>

          <linearGradient id={`npint-${uid}`} x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stopColor={theme.interiorStops[0]} />
            <stop offset="52%" stopColor={theme.interiorStops[1]} />
            <stop offset="100%" stopColor={theme.interiorStops[2]} />
          </linearGradient>

          <linearGradient id={`npfooter-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={theme.footerStops[0]} />
            <stop offset="100%" stopColor={theme.footerStops[1]} />
          </linearGradient>

          <linearGradient id={`npsheen-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={theme.facetHighlightColor} stopOpacity="0" />
            <stop
              offset="48%"
              stopColor={theme.facetHighlightColor}
              stopOpacity={theme.facetHighlightOpacity}
            />
            <stop offset="100%" stopColor={theme.facetHighlightColor} stopOpacity="0" />
          </linearGradient>

          <radialGradient id={`npflare-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="38%" stopColor={theme.flareColor} stopOpacity="0.62" />
            <stop offset="100%" stopColor={theme.flareColor} stopOpacity="0" />
          </radialGradient>

          <clipPath id={`npclip-${uid}`}>
            <path d={FACETED_INNER_PATH} />
          </clipPath>
        </defs>

        {/* Outer Faceted Metallic Bevel */}
        <path
          d={FACETED_OUTER_PATH}
          fill={`url(#npouter-${uid})`}
          stroke={state === 'ready' ? theme.readyStroke : theme.outerStroke}
          strokeWidth={state === 'ready' ? '3.4' : '1.8'}
        />

        {/* Interior Clipped Field */}
        <g clipPath={`url(#npclip-${uid})`}>
          <rect x="0" y="0" width="220" height="330" fill={`url(#npint-${uid})`} />
          <polygon points="-20,165 155,10 198,10 -20,204" fill={`url(#npsheen-${uid})`} />
          <polygon points="32,330 225,155 225,195 75,330" fill={`url(#npsheen-${uid})`} />

          {/* Radial Glow Behind Center Emblem */}
          <circle cx="110" cy="134" r="68" fill={`url(#npflare-${uid})`} opacity="0.52" />

          {/* 4-Point Sparkles */}
          <g fill={theme.sparkleColor}>
            {[
              { x: 40, y: 74, s: 5.5, o: 0.85 },
              { x: 180, y: 88, s: 6.5, o: 0.9 },
              { x: 36, y: 170, s: 5, o: 0.8 },
              { x: 182, y: 178, s: 5.5, o: 0.82 },
            ].map((star, idx) => (
              <path
                key={`nps-${idx}`}
                d={`M ${star.x} ${star.y - star.s} Q ${star.x} ${star.y} ${star.x + star.s} ${star.y} Q ${star.x} ${star.y} ${star.x} ${star.y + star.s} Q ${star.x} ${star.y} ${star.x - star.s} ${star.y} Q ${star.x} ${star.y} ${star.x} ${star.y - star.s} Z`}
                opacity={star.o}
              />
            ))}
          </g>
        </g>

        {/* Inner Metallic Rim & Corner Brackets */}
        <path
          d={FACETED_INNER_PATH}
          fill="none"
          stroke={theme.innerBorderStroke}
          strokeWidth="2"
          strokeOpacity="0.92"
        />
        <g fill="none" stroke={theme.outerStroke} strokeWidth="2.2" strokeLinecap="square" opacity="0.95">
          <path d="M 8 34 V 8 H 34" />
          <path d="M 186 8 H 212 V 34" />
          <path d="M 8 296 V 322 H 34" />
          <path d="M 186 322 H 212 V 296" />
        </g>

        {/* Top-Left Power Stamp & Top-Right Value Code */}
        <text
          x="28"
          y="36"
          fill={theme.roleColor}
          style={{
            fontFamily: 'var(--font-mono)',
            fontWeight: 700,
            fontSize: '10px',
            letterSpacing: '0.12em',
          }}
        >
          POWER
        </text>
        <text
          x="194"
          y="36"
          textAnchor="end"
          fill={theme.titleColor}
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: '18px',
          }}
        >
          {theme.topCode}
        </text>
        <text
          x="194"
          y="49"
          textAnchor="end"
          fill={theme.roleColor}
          style={{
            fontFamily: 'var(--font-mono)',
            fontWeight: 700,
            fontSize: '10px',
          }}
        >
          {theme.topSub}
        </text>

        {/* Sculpted Center Emblem per Power Card Kind */}
        <g transform="translate(110, 132)">
          <polygon
            points="0,-58 50,-29 50,29 0,58 -50,29 -50,-29"
            fill="#020617"
            fillOpacity="0.52"
            stroke={`url(#npouter-${uid})`}
            strokeWidth="3.5"
          />

          {kind === 'TEAMMATE' && (
            <g>
              {/* Twin Special Team Badge + +10 Extra Burst */}
              <circle cx="-13" cy="-8" r="14" fill="#0EA5E9" fillOpacity="0.4" stroke="#7DD3FC" strokeWidth="2.4" />
              <circle cx="13" cy="-8" r="14" fill="#F59E0B" fillOpacity="0.45" stroke="#FDE047" strokeWidth="2.4" />
              <polygon
                points="0,-16 3,-8 11,-8 5,-3 7,5 0,0 -7,5 -5,-3 -11,-8 -3,-8"
                fill="#FEF08A"
                stroke="#0C4A6E"
                strokeWidth="1"
              />
              <text
                x="0"
                y="26"
                textAnchor="middle"
                fill="#FFFFFF"
                style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '19px' }}
              >
                +10
              </text>
            </g>
          )}

          {kind === 'LEGENDARY' && (
            <g>
              {/* Golden Crown + Retired Legend Emblem */}
              <path
                d="M -24 8 L -30 -16 L -12 -2 L 0 -24 L 12 -2 L 30 -16 L 24 8 Z"
                fill="#FACC15"
                stroke="#78350F"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <rect x="-24" y="10" width="48" height="8" rx="3" fill="#CA8A04" stroke="#FEF08A" strokeWidth="1.2" />
              <circle cx="0" cy="-28" r="3.5" fill="#FEF08A" />
              <circle cx="-30" cy="-19" r="3" fill="#FEF08A" />
              <circle cx="30" cy="-19" r="3" fill="#FEF08A" />
            </g>
          )}

          {kind === 'CHEMISTRY' && (
            <g>
              {/* Three Interlocked Team Chemistry Links + +20 Flame */}
              <circle cx="0" cy="-16" r="14" fill="none" stroke="#FDA4AF" strokeWidth="3.2" />
              <circle cx="-17" cy="12" r="14" fill="none" stroke="#FB7185" strokeWidth="3.2" />
              <circle cx="17" cy="12" r="14" fill="none" stroke="#FDE047" strokeWidth="3.2" />
              <text
                x="0"
                y="8"
                textAnchor="middle"
                fill="#FFFFFF"
                style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '20px' }}
              >
                +20
              </text>
            </g>
          )}

          {kind === 'CONFERENCE' && (
            <g>
              {/* Split East Blue & West Red Basketball Shield */}
              <circle cx="0" cy="0" r="30" fill="#1D4ED8" stroke="#FFFFFF" strokeWidth="2.2" />
              <path d="M 0 -30 A 30 30 0 0 1 0 30 Z" fill="#DC2626" />
              <path d="M -30 0 H 30 M 0 -30 V 30" stroke="#FFFFFF" strokeWidth="1.8" opacity="0.85" />
              <path d="M -21 -21 Q 0 0 -21 21 M 21 -21 Q 0 0 21 21" fill="none" stroke="#FFFFFF" strokeWidth="1.6" opacity="0.8" />
              <polygon
                points="0,-11 3,-3 11,-3 5,2 7,10 0,5 -7,10 -5,2 -11,-3 -3,-3"
                fill="#FEF08A"
                stroke="#0F172A"
                strokeWidth="1"
              />
            </g>
          )}

          {kind === 'ELITE_MAX' && (
            <g>
              {/* Electric EliteMax Shield + Lightning Bolt + +10 */}
              <path
                d="M 0 -34 L 28 -22 V 2 C 28 19 16 30 0 38 C -16 30 -28 19 -28 2 V -22 Z"
                fill="#581C87"
                fillOpacity="0.85"
                stroke="#E879F9"
                strokeWidth="2.4"
              />
              <path
                d="M 6 -24 L -12 3 H 2 L -6 26 L 16 -3 H 2 Z"
                fill="#FEF08A"
                stroke="#FFFFFF"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            </g>
          )}

          {kind === 'ALL_STAR' && (
            <g>
              {/* Blazing All-Stars Tri-Star Championship Crest */}
              <polygon
                points="0,-28 7.5,-8 28,-6 12,7 17,27 0,15 -17,27 -12,7 -28,-6 -7.5,-8"
                fill="#FDE047"
                stroke="#78350F"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <polygon
                transform="translate(-26, -18) scale(0.45)"
                points="0,-24 6,-6 24,-5 10,6 14,22 0,12 -14,22 -10,6 -24,-5 -6,-6"
                fill="#60A5FA"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              <polygon
                transform="translate(26, -18) scale(0.45)"
                points="0,-24 6,-6 24,-5 10,6 14,22 0,12 -14,22 -10,6 -24,-5 -6,-6"
                fill="#F87171"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
            </g>
          )}
        </g>

        {/* Lower Power Card Nameplate */}
        <text
          x="110"
          y="236"
          textAnchor="middle"
          fill={theme.titleColor}
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: '18.5px',
            letterSpacing: '0.02em',
          }}
        >
          {theme.title}
        </text>
        <line x1="34" y1="252" x2="186" y2="252" stroke={theme.dividerColor} strokeWidth="1.2" opacity="0.7" />
        <text
          x="110"
          y="273"
          textAnchor="middle"
          fill={theme.subColor}
          textLength={subTextLength}
          lengthAdjust={subTextLength ? 'spacingAndGlyphs' : undefined}
          style={{
            fontFamily: 'var(--font-mono)',
            fontWeight: 700,
            fontSize: `${subFontSize}px`,
            letterSpacing: '0.06em',
          }}
        >
          {subText}
        </text>

        {/* Right Edge Vertical Tab */}
        <path d={RIGHT_EDGE_TAB_PATH} fill={`url(#npfooter-${uid})`} stroke={theme.footerBorderColor} strokeWidth="1.2" />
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
          POWER
        </text>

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
        disabled={state !== 'ready'}
        className="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-xl disabled:cursor-not-allowed"
      >
        {cardBody}
      </button>
    );
  }

  return cardBody;
};
