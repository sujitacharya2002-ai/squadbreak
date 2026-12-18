import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { NbaPlayerCard, NbaTier } from '../types/nba2k';
import { CountryFlag } from './CountryFlag';
import { useGameCanvas, useGameCanvasPortalTarget } from './GameViewport';

const POSITION_FULL_NAME: Record<string, string> = {
  PG: 'POINT GUARD',
  SG: 'SHOOTING GUARD',
  SF: 'SMALL FORWARD',
  PF: 'POWER FORWARD',
  C: 'CENTER',
};

const NBA_DECK_ART = '/src/assets/images/nba_dunk_deck_back_1797065941016.jpg';

interface NbaCardTierSpec {
  key: NbaTier;
  label: string;
  frameStyle: 'standard' | 'faceted';
  outerStops: [string, string, string];
  outerStroke: string;
  innerBorderStroke: string;
  interiorStops: [string, string, string];
  facetHighlightColor: string;
  facetHighlightOpacity: number;
  footerStops: [string, string];
  footerTextColor: string;
  footerBorderColor: string;
  posColor: string;
  pointsColor: string;
  nameColor: string;
  roleColor: string;
  dividerColor: string;
  clubColor: string;
  jerseyStops: [string, string, string];
  jerseyCollarTrim: string;
  jerseyCollarStripe: string;
  jerseyInnerNeck: string;
  jerseySidePanel: string;
  jerseySideAccent: string;
  jerseyNumberFill: string;
  jerseyNumberStroke: string;
  flareColor?: string;
  sparkleColor?: string;
  showSparkles?: boolean;
  showCornerBrackets?: boolean;
  showCrownAndFiligree?: boolean;
  filigreeColor?: string;
}

const NBA_TIER_THEMES: Record<NbaTier, NbaCardTierSpec> = {
  // 1 Point: Bronze — Burnished Copper & Crimson Basketball Tank
  BRONZE: {
    key: 'BRONZE',
    label: 'Bronze',
    frameStyle: 'standard',
    outerStops: ['#F3C39E', '#B86E43', '#5E2D15'],
    outerStroke: '#FAD8BC',
    innerBorderStroke: '#D8966C',
    interiorStops: ['#C77D52', '#8B4625', '#471E0C'],
    facetHighlightColor: '#FDE2C8',
    facetHighlightOpacity: 0.24,
    footerStops: ['#DDA076', '#9C542D'],
    footerTextColor: '#2B1004',
    footerBorderColor: '#F6CCA9',
    posColor: '#FDE8D6',
    pointsColor: '#F6C8A4',
    nameColor: '#FFF7ED',
    roleColor: '#F7C9A6',
    dividerColor: '#D68D61',
    clubColor: '#FCE4D0',
    jerseyStops: ['#D94A38', '#A32418', '#5E110A'],
    jerseyCollarTrim: '#2A0805',
    jerseyCollarStripe: '#F6CCA9',
    jerseyInnerNeck: '#240603',
    jerseySidePanel: '#6E140C',
    jerseySideAccent: '#F3C39E',
    jerseyNumberFill: '#FFF4E8',
    jerseyNumberStroke: '#3D0C06',
  },
  // 3 Points: Silver — Polished Chrome Platinum & Sleek Steel Singlet
  SILVER: {
    key: 'SILVER',
    label: 'Silver',
    frameStyle: 'standard',
    outerStops: ['#FFFFFF', '#BCC8D6', '#5A6778'],
    outerStroke: '#FFFFFF',
    innerBorderStroke: '#DCE5F0',
    interiorStops: ['#D9E2EC', '#7E8D9F', '#2E3846'],
    facetHighlightColor: '#FFFFFF',
    facetHighlightOpacity: 0.34,
    footerStops: ['#E8EEF5', '#9BA9BA'],
    footerTextColor: '#0F172A',
    footerBorderColor: '#FFFFFF',
    posColor: '#F8FAFC',
    pointsColor: '#CBD5E1',
    nameColor: '#FFFFFF',
    roleColor: '#CBD5E1',
    dividerColor: '#94A3B8',
    clubColor: '#E2E8F0',
    jerseyStops: ['#F8FAFC', '#C0CCD9', '#6B7A8C'],
    jerseyCollarTrim: '#1E293B',
    jerseyCollarStripe: '#FFFFFF',
    jerseyInnerNeck: '#0F172A',
    jerseySidePanel: '#1E293B',
    jerseySideAccent: '#E2E8F0',
    jerseyNumberFill: '#0F172A',
    jerseyNumberStroke: '#F8FAFC',
  },
  // 5 Points: Gold — Faceted 24k Gold Foil & Obsidian Championship Singlet
  GOLD: {
    key: 'GOLD',
    label: 'Gold',
    frameStyle: 'faceted',
    outerStops: ['#FFF9C2', '#F0B418', '#8A5605'],
    outerStroke: '#FFFBEB',
    innerBorderStroke: '#FCD34D',
    interiorStops: ['#664106', '#2A1802', '#110901'],
    facetHighlightColor: '#FDE68A',
    facetHighlightOpacity: 0.25,
    footerStops: ['#FDE68A', '#C98A09'],
    footerTextColor: '#231102',
    footerBorderColor: '#FEF9C3',
    posColor: '#FEF3C7',
    pointsColor: '#FCD34D',
    nameColor: '#FDE68A',
    roleColor: '#F5C451',
    dividerColor: '#B47B12',
    clubColor: '#FEF3C7',
    jerseyStops: ['#FEF08A', '#E2A112', '#824F03'],
    jerseyCollarTrim: '#231402',
    jerseyCollarStripe: '#FEF08A',
    jerseyInnerNeck: '#140B01',
    jerseySidePanel: '#2B1902',
    jerseySideAccent: '#FDE047',
    jerseyNumberFill: '#1B0F02',
    jerseyNumberStroke: '#FEF08A',
    flareColor: '#FEF08A',
    sparkleColor: '#FFFBEB',
    showSparkles: true,
    showCornerBrackets: true,
  },
  // 7 Points: Elite — Faceted Royal Amethyst & Electric Purple Singlet
  ELITE: {
    key: 'ELITE',
    label: 'Elite',
    frameStyle: 'faceted',
    outerStops: ['#F5D0FE', '#9333EA', '#3B0764'],
    outerStroke: '#FAE8FF',
    innerBorderStroke: '#D8B4FE',
    interiorStops: ['#9333EA', '#4C1D95', '#170530'],
    facetHighlightColor: '#E9D5FF',
    facetHighlightOpacity: 0.28,
    footerStops: ['#7E22CE', '#3B0764'],
    footerTextColor: '#FFFFFF',
    footerBorderColor: '#E9D5FF',
    posColor: '#FFFFFF',
    pointsColor: '#E9D5FF',
    nameColor: '#FFFFFF',
    roleColor: '#E9D5FF',
    dividerColor: '#A855F7',
    clubColor: '#F3E8FF',
    jerseyStops: ['#A855F7', '#6B21A8', '#2E0854'],
    jerseyCollarTrim: '#1B0433',
    jerseyCollarStripe: '#FACC15',
    jerseyInnerNeck: '#120224',
    jerseySidePanel: '#2E0854',
    jerseySideAccent: '#FDE047',
    jerseyNumberFill: '#FEF08A',
    jerseyNumberStroke: '#2E0854',
    flareColor: '#F0ABFC',
    sparkleColor: '#FAE8FF',
    showSparkles: true,
    showCornerBrackets: true,
  },
  // 10 Points: Legend — Radiant Pearl & 24k Gold Crowned Hall-of-Fame Singlet
  LEGEND: {
    key: 'LEGEND',
    label: 'Legend',
    frameStyle: 'faceted',
    outerStops: ['#FFFDF0', '#EAB308', '#8F6009'],
    outerStroke: '#FFFFFF',
    innerBorderStroke: '#FDE047',
    interiorStops: ['#FFFDF7', '#F8E7B0', '#D9A836'],
    facetHighlightColor: '#FFFFFF',
    facetHighlightOpacity: 0.45,
    footerStops: ['#FEF08A', '#CA8A04'],
    footerTextColor: '#2B1904',
    footerBorderColor: '#FFFDF5',
    posColor: '#452A06',
    pointsColor: '#7A4F0B',
    nameColor: '#2B1904',
    roleColor: '#6B460E',
    dividerColor: '#B5821D',
    clubColor: '#3E2507',
    jerseyStops: ['#FFFFFF', '#FAF3DF', '#E5D3A3'],
    jerseyCollarTrim: '#C6921B',
    jerseyCollarStripe: '#FFFDF5',
    jerseyInnerNeck: '#7A5610',
    jerseySidePanel: '#D9A836',
    jerseySideAccent: '#FFFDF5',
    jerseyNumberFill: '#C89214',
    jerseyNumberStroke: '#FFFDF5',
    flareColor: '#FEF9C3',
    sparkleColor: '#FFFFFF',
    showSparkles: true,
    showCornerBrackets: true,
    showCrownAndFiligree: true,
    filigreeColor: '#C8951E',
  },
};

// Dedicated NBA All-Star Showcase Edition Card Theme (Midnight Navy, Royal Blue, Championship Crimson & Starlight Platinum)
const ALL_STAR_CARD_THEME: NbaCardTierSpec & { isAllStarShowcase: true } = {
  key: 'ELITE',
  label: 'All-Star',
  frameStyle: 'faceted',
  outerStops: ['#FEF08A', '#3B82F6', '#DC2626'],
  outerStroke: '#FFFBEB',
  innerBorderStroke: '#FDE047',
  interiorStops: ['#1E3A8A', '#0F172A', '#991B1B'],
  facetHighlightColor: '#FFFFFF',
  facetHighlightOpacity: 0.34,
  footerStops: ['#FDE047', '#DC2626'],
  footerTextColor: '#FFFFFF',
  footerBorderColor: '#FEF9C3',
  posColor: '#FFFFFF',
  pointsColor: '#FDE047',
  nameColor: '#FFFFFF',
  roleColor: '#FDE68A',
  dividerColor: '#60A5FA',
  clubColor: '#E2E8F0',
  jerseyStops: ['#FFFFFF', '#E2E8F0', '#94A3B8'],
  jerseyCollarTrim: '#1D4ED8',
  jerseyCollarStripe: '#EF4444',
  jerseyInnerNeck: '#0F172A',
  jerseySidePanel: '#DC2626',
  jerseySideAccent: '#FDE047',
  jerseyNumberFill: '#0F172A',
  jerseyNumberStroke: '#FDE047',
  flareColor: '#93C5FD',
  sparkleColor: '#FEF08A',
  showSparkles: true,
  showCornerBrackets: true,
  isAllStarShowcase: true,
};

// Card Frame Geometry matching Soccer's 220x330 collectible proportions
const STANDARD_OUTER_PATH =
  'M 14 4 H 206 Q 216 4 216 14 V 316 Q 216 326 206 326 H 14 Q 4 326 4 316 V 14 Q 4 4 14 4 Z';

const STANDARD_INNER_PATH =
  'M 18 13 H 202 Q 207 13 207 18 V 206 L 201 213 V 300 Q 201 307 194 307 H 164 L 156 318 H 64 L 56 307 H 26 Q 19 307 19 300 V 213 L 13 206 V 18 Q 13 13 18 13 Z';

const FACETED_OUTER_PATH =
  'M 9 4 H 211 L 216 9 V 321 L 211 326 H 9 L 4 321 V 9 Z';

const FACETED_INNER_PATH =
  'M 16 12 H 204 L 208 16 V 104 L 201 114 V 216 L 208 226 V 304 L 201 310 H 166 L 157 319 H 63 L 54 310 H 19 L 12 304 V 226 L 19 216 V 114 L 12 104 V 16 Z';

const FOOTER_TRAPEZOID_PATH = 'M 54 326 L 63 308 H 157 L 166 326 Z';
const RIGHT_EDGE_TAB_PATH = 'M 216 112 L 201 120 V 210 L 216 218 Z';

// Authentic Sleeveless NBA Swingman Basketball Singlet Silhouette (220x330 viewBox)
// Wide athletic shoulder straps, deep scoop/V neckline, deeply cut basketball armholes, tailored torso, subtle curved bottom hem
const BASKETBALL_JERSEY_PATH =
  'M 72 60 L 90 60 Q 110 86 130 60 L 148 60 Q 146 96 161 118 L 159 197 Q 110 206 61 197 L 59 118 Q 74 96 72 60 Z';

interface NbaJerseyCardProps {
  card: NbaPlayerCard;
  courtSize?: boolean;
  compact?: boolean;
  isFeatured?: boolean;
  isFeaturedTeammate?: boolean;
  isAllStarBoosted?: boolean;
  highlightSwap?: boolean;
  highlightDiscardPick?: boolean;
  isOutOfPosition?: boolean;
  isSelected?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  actionHint?: string;
  disableInspect?: boolean;
}

export const NbaJerseyTradingCard: React.FC<NbaJerseyCardProps> = ({
  card,
  courtSize = false,
  compact = false,
  isFeatured = false,
  isFeaturedTeammate = false,
  isAllStarBoosted = false,
  highlightSwap = false,
  highlightDiscardPick = false,
  isOutOfPosition = false,
  isSelected = false,
  onClick,
  disabled = false,
  actionHint,
  disableInspect = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const [showInfo, setShowInfo] = useState(false);
  const { inspectMode, inGameCanvas } = useGameCanvas();
  const portalTarget = useGameCanvasPortalTarget();
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!showInfo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setShowInfo(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showInfo]);

  const useAllStarEdition = Boolean(isAllStarBoosted) && card.tier !== 'LEGEND';
  const spec = useAllStarEdition
    ? ALL_STAR_CARD_THEME
    : NBA_TIER_THEMES[card.tier] ?? NBA_TIER_THEMES.BRONZE;
  const isFaceted = spec.frameStyle === 'faceted';
  const outerPath = isFaceted ? FACETED_OUTER_PATH : STANDARD_OUTER_PATH;
  const innerPath = isFaceted ? FACETED_INNER_PATH : STANDARD_INNER_PATH;

  const isDoubled = isFeatured || isFeaturedTeammate;
  const effectivePoints = isDoubled ? card.tierPoints * 2 : card.tierPoints;
  const primaryPos = card.primaryPosition || card.positions[0] || 'SG';
  const posDisplay = card.positions.length > 1 ? card.positions.slice(0, 2).join('/') : primaryPos;
  const roleLabel = POSITION_FULL_NAME[primaryPos] || 'GUARD';
  const isEast = card.conference === 'East';

  const canInspect = !disableInspect;
  const hasPrimaryClick = Boolean(onClick) && !disabled;
  const interactive = hasPrimaryClick || canInspect;

  const outerFilterClass = highlightDiscardPick
    ? 'drop-shadow-[0_0_20px_rgba(250,204,21,0.95)] drop-shadow-[0_0_7px_rgba(254,240,138,0.95)] drop-shadow-[0_8px_16px_rgba(0,0,0,0.68)]'
    : isFeatured
    ? 'drop-shadow-[0_0_22px_rgba(251,191,36,0.95)] drop-shadow-[0_0_8px_rgba(254,240,138,0.95)] drop-shadow-[0_10px_20px_rgba(0,0,0,0.72)]'
    : isFeaturedTeammate
    ? 'drop-shadow-[0_0_18px_rgba(56,189,248,0.98)] drop-shadow-[0_0_6px_rgba(59,130,246,0.95)] drop-shadow-[0_10px_18px_rgba(0,0,0,0.64)]'
    : isSelected
    ? 'drop-shadow-[0_0_16px_rgba(251,191,36,0.95)]'
    : highlightSwap
    ? 'drop-shadow-[0_0_14px_rgba(52,211,153,0.92)] drop-shadow-[0_8px_16px_rgba(0,0,0,0.62)]'
    : isOutOfPosition
    ? 'drop-shadow-[0_0_14px_rgba(244,63,94,0.9)]'
    : useAllStarEdition
    ? 'drop-shadow-[0_0_16px_rgba(59,130,246,0.82)] drop-shadow-[0_0_8px_rgba(239,68,68,0.6)] drop-shadow-[0_10px_18px_rgba(0,0,0,0.68)]'
    : spec.key === 'LEGEND'
    ? 'drop-shadow-[0_0_16px_rgba(253,224,71,0.85)] drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)]'
    : spec.key === 'ELITE'
    ? 'drop-shadow-[0_0_16px_rgba(192,132,252,0.85)] drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)]'
    : spec.key === 'GOLD'
    ? 'drop-shadow-[0_0_14px_rgba(251,191,36,0.8)] drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)]'
    : spec.key === 'SILVER'
    ? 'drop-shadow-[0_0_13px_rgba(226,232,240,0.78)] drop-shadow-[0_10px_18px_rgba(0,0,0,0.6)]'
    : 'drop-shadow-[0_0_13px_rgba(234,88,12,0.78)] drop-shadow-[0_10px_18px_rgba(0,0,0,0.6)]';

  const footerLabel = highlightDiscardPick
    ? 'PICK CARD'
    : highlightSwap && actionHint
    ? actionHint.toUpperCase()
    : isOutOfPosition
    ? 'OUT OF POS'
    : isFeatured
    ? 'FEATURED 2X'
    : isFeaturedTeammate
    ? '2X TEAMMATE'
    : isAllStarBoosted
    ? 'ALL-STAR +3'
    : 'SQUADBREAK';

  const footerFill = highlightDiscardPick
    ? '#FACC15'
    : highlightSwap && actionHint
    ? '#10B981'
    : isOutOfPosition
    ? '#E11D48'
    : isFeatured
    ? '#F59E0B'
    : isFeaturedTeammate
    ? '#0EA5E9'
    : `url(#nba-footer-${uid})`;

  const footerTextFill = highlightDiscardPick
    ? '#422006'
    : highlightSwap && actionHint
    ? '#022C22'
    : isOutOfPosition
    ? '#FFF1F2'
    : isFeatured
    ? '#271102'
    : isFeaturedTeammate
    ? '#082F49'
    : spec.footerTextColor;

  const upperName = card.name.trim().toUpperCase();
  const upperTeam = card.team.trim().toUpperCase();
  const nameLen = upperName.length;
  const nameFontSize =
    nameLen <= 11 ? 18.2 : nameLen <= 14 ? 15.8 : nameLen <= 17 ? 13.6 : nameLen <= 21 ? 11.6 : 10;
  const estNameWidth = nameLen * nameFontSize * 0.64;
  const nameTextLength = estNameWidth > 164 ? 164 : undefined;

  const teamLen = upperTeam.length;
  const teamFontSize = teamLen <= 14 ? 11.6 : teamLen <= 19 ? 10.2 : 9;
  const estTeamWidth = teamLen * teamFontSize * 0.63;
  const teamTextLength = estTeamWidth > 160 ? 160 : undefined;

  const roleHalfGap = Math.min(64, Math.max(24, roleLabel.length * 4.2 + 8));

  const tooltipText = `${card.name} (#${card.jerseyNumber}) · ${spec.label} (${effectivePoints} PTS${
    isDoubled ? ' · 2X Featured Boost' : ''
  }) · ${card.positions.join('/')} · ${card.team} (${card.conference})`;

  const nbaTierBacklight = useAllStarEdition
    ? {
        outer: 'from-blue-600/80 via-sky-300/75 to-red-500/80',
        inner: 'bg-sky-300/50',
      }
    : spec.key === 'LEGEND'
    ? {
        outer: 'from-amber-400/75 via-yellow-100/85 to-amber-300/75',
        inner: 'bg-amber-200/55',
      }
    : spec.key === 'ELITE'
    ? {
        outer: 'from-purple-600/80 via-fuchsia-400/80 to-violet-500/80',
        inner: 'bg-purple-400/55',
      }
    : spec.key === 'GOLD'
    ? {
        outer: 'from-amber-600/75 via-yellow-300/80 to-amber-400/75',
        inner: 'bg-amber-300/50',
      }
    : spec.key === 'SILVER'
    ? {
        outer: 'from-slate-300/70 via-white/85 to-slate-200/70',
        inner: 'bg-slate-100/50',
      }
    : {
        outer: 'from-orange-700/75 via-amber-500/70 to-red-600/75',
        inner: 'bg-orange-400/45',
      };

  const cardInner = (
    <div
      title={tooltipText}
      className={`relative w-full aspect-[5/7] select-none transition-transform duration-150 ease-out ${outerFilterClass} ${
        highlightSwap || isSelected ? '-translate-y-1' : ''
      } ${interactive ? 'hover:-translate-y-1.5 cursor-pointer' : ''}`}
    >
      {/* Vivid Yellow Backlight When Open Discard Card Can Be Picked */}
      {highlightDiscardPick && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2 z-0 rounded-2xl bg-gradient-to-tr from-yellow-400/90 via-yellow-200/95 to-amber-400/90 blur-md opacity-95"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-[3px] z-0 rounded-xl bg-yellow-300/75 blur-[3px]"
          />
        </>
      )}

      {/* Radiant Golden Backlight Behind Featured Player */}
      {isFeatured && !highlightDiscardPick && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2 z-0 rounded-2xl bg-gradient-to-tr from-amber-500/85 via-yellow-300/95 to-orange-400/85 blur-md opacity-95"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-[3px] z-0 rounded-xl bg-amber-300/65 blur-[3px]"
          />
        </>
      )}

      {/* Vivid Electric Blue Glow Behind 2X Featured Teammate */}
      {isFeaturedTeammate && !isFeatured && !highlightDiscardPick && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2 z-0 rounded-2xl bg-gradient-to-tr from-blue-600/90 via-sky-400/95 to-cyan-300/90 blur-[7px] opacity-95"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-[3px] z-0 rounded-xl bg-sky-400/80 blur-[2.5px]"
          />
        </>
      )}

      {/* Out-Of-Position Warning Crimson Glow */}
      {isOutOfPosition && !isFeaturedTeammate && !isFeatured && !highlightDiscardPick && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1.5 z-0 rounded-xl bg-gradient-to-tr from-rose-600/80 via-red-400/75 to-rose-500/80 blur-[5px] opacity-85"
        />
      )}

      {/* Emerald Swap Glow During Swap Phase */}
      {highlightSwap && !isOutOfPosition && !isFeaturedTeammate && !isFeatured && !highlightDiscardPick && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1.5 z-0 rounded-xl bg-gradient-to-tr from-emerald-500/75 via-teal-300/85 to-emerald-400/75 blur-[5px] opacity-90"
        />
      )}

      {/* Respective Tier Color Glow for All Other Cards */}
      {!highlightDiscardPick && !isFeatured && !isFeaturedTeammate && !isOutOfPosition && !highlightSwap && (
        <>
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-1.5 z-0 rounded-xl bg-gradient-to-tr ${nbaTierBacklight.outer} blur-[5px] opacity-85`}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-[2px] z-0 rounded-xl ${nbaTierBacklight.inner} blur-[2px]`}
          />
        </>
      )}

      {/* Main Precision SVG Trading Card + Studio-Shaded Sleeveless Basketball Jersey */}
      <svg
        viewBox="0 0 220 330"
        preserveAspectRatio="none"
        className="relative z-10 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`nba-outer-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={spec.outerStops[0]} />
            <stop offset="50%" stopColor={spec.outerStops[1]} />
            <stop offset="100%" stopColor={spec.outerStops[2]} />
          </linearGradient>

          <linearGradient id={`nba-int-${uid}`} x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stopColor={spec.interiorStops[0]} />
            <stop offset="52%" stopColor={spec.interiorStops[1]} />
            <stop offset="100%" stopColor={spec.interiorStops[2]} />
          </linearGradient>

          <linearGradient id={`nba-footer-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={spec.footerStops[0]} />
            <stop offset="100%" stopColor={spec.footerStops[1]} />
          </linearGradient>

          <linearGradient id={`nba-sheen-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={spec.facetHighlightColor} stopOpacity="0" />
            <stop offset="48%" stopColor={spec.facetHighlightColor} stopOpacity={spec.facetHighlightOpacity} />
            <stop offset="62%" stopColor={spec.facetHighlightColor} stopOpacity={spec.facetHighlightOpacity * 0.3} />
            <stop offset="100%" stopColor={spec.facetHighlightColor} stopOpacity="0" />
          </linearGradient>

          {/* Studio Basketball Singlet Fabric Gradient */}
          <linearGradient id={`nba-jersey-${uid}`} x1="15%" y1="4%" x2="85%" y2="96%">
            <stop offset="0%" stopColor={spec.jerseyStops[0]} />
            <stop offset="52%" stopColor={spec.jerseyStops[1]} />
            <stop offset="100%" stopColor={spec.jerseyStops[2]} />
          </linearGradient>

          {/* Athletic Breathable Mesh Micro-Texture */}
          <pattern id={`nba-mesh-${uid}`} width="5" height="5" patternUnits="userSpaceOnUse">
            <circle cx="2.5" cy="2.5" r="0.7" fill="#000000" fillOpacity="0.14" />
          </pattern>

          {/* Upper Chest Specular Studio Light Bloom */}
          <radialGradient id={`nba-jgloss-${uid}`} cx="45%" cy="32%" r="54%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
            <stop offset="54%" stopColor="#FFFFFF" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
          </radialGradient>

          {/* Torso Lateral Contour Shading */}
          <linearGradient id={`nba-jdepth-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#000000" stopOpacity="0.34" />
            <stop offset="20%" stopColor="#000000" stopOpacity="0.05" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.12" />
            <stop offset="80%" stopColor="#000000" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.34" />
          </linearGradient>

          {spec.flareColor && (
            <radialGradient id={`nba-flare-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="35%" stopColor={spec.flareColor} stopOpacity="0.65" />
              <stop offset="100%" stopColor={spec.flareColor} stopOpacity="0" />
            </radialGradient>
          )}

          <filter id={`nba-jshadow-${uid}`} x="-14%" y="-10%" width="128%" height="128%">
            <feDropShadow dx="0" dy="6" stdDeviation="4.5" floodColor="#000000" floodOpacity="0.38" />
          </filter>

          <clipPath id={`nba-clip-inner-${uid}`}>
            <path d={innerPath} />
          </clipPath>

          <clipPath id={`nba-clip-jersey-${uid}`}>
            <path d={BASKETBALL_JERSEY_PATH} />
          </clipPath>
        </defs>

        {/* Outer Metallic Beveled Card Frame */}
        <path
          d={outerPath}
          fill={`url(#nba-outer-${uid})`}
          stroke={
            highlightDiscardPick
              ? '#FACC15'
              : isFeatured
              ? '#FDE047'
              : isFeaturedTeammate
              ? '#38BDF8'
              : highlightSwap
              ? '#34D399'
              : isOutOfPosition
              ? '#FB7185'
              : isSelected
              ? '#FBBF24'
              : spec.outerStroke
          }
          strokeWidth={
            highlightDiscardPick || isFeatured || isFeaturedTeammate || highlightSwap || isOutOfPosition || isSelected
              ? '3.6'
              : '1.8'
          }
        />

        {/* Subtle Inner Chamfer Groove Shadow */}
        <path d={innerPath} fill="#000000" fillOpacity="0.24" transform="translate(0, 1.4)" />

        {/* Interior Clipped Card Face */}
        <g clipPath={`url(#nba-clip-inner-${uid})`}>
          <rect x="0" y="0" width="220" height="330" fill={`url(#nba-int-${uid})`} />

          {/* Diagonal Metallic Facet Sheen */}
          <polygon points="-20,165 155,10 198,10 -20,204" fill={`url(#nba-sheen-${uid})`} />
          <polygon points="32,330 225,155 225,195 75,330" fill={`url(#nba-sheen-${uid})`} />

          {/* Subtle Armored Geometric Framing Lines Inside Panel */}
          <path
            d="M 24 20 L 24 204 L 32 214 L 32 296"
            fill="none"
            stroke={spec.facetHighlightColor}
            strokeOpacity="0.22"
            strokeWidth="1.2"
          />
          <path
            d="M 196 20 L 196 204 L 188 214 L 188 296"
            fill="none"
            stroke={spec.facetHighlightColor}
            strokeOpacity="0.22"
            strokeWidth="1.2"
          />

          {/* Subtle Radial Backlight Halo Behind Basketball Jersey */}
          <ellipse
            cx="110"
            cy="132"
            rx="70"
            ry="76"
            fill={spec.flareColor ?? '#FFFFFF'}
            fillOpacity={spec.key === 'GOLD' || spec.key === 'ELITE' ? '0.18' : '0.16'}
          />

          {/* Four-Point Star Sparkles & Glimmer Dust (Gold, Elite, Legend) */}
          {spec.showSparkles && spec.sparkleColor && (
            <g fill={spec.sparkleColor}>
              {[
                { x: 42, y: 74, s: 6.5, o: 0.9 },
                { x: 178, y: 88, s: 7.5, o: 0.92 },
                { x: 34, y: 158, s: 5.5, o: 0.8 },
                { x: 184, y: 174, s: 6.2, o: 0.85 },
                { x: 52, y: 196, s: 4.5, o: 0.72 },
                { x: 158, y: 56, s: 5, o: 0.85 },
              ].map((star, idx) => (
                <path
                  key={`nba-star-${idx}`}
                  d={`M ${star.x} ${star.y - star.s} Q ${star.x} ${star.y} ${star.x + star.s} ${star.y} Q ${star.x} ${star.y} ${star.x} ${star.y + star.s} Q ${star.x} ${star.y} ${star.x - star.s} ${star.y} Q ${star.x} ${star.y} ${star.x} ${star.y - star.s} Z`}
                  opacity={star.o}
                />
              ))}
              <circle cx="60" cy="62" r="1.7" opacity="0.8" />
              <circle cx="170" cy="144" r="1.9" opacity="0.75" />
              <circle cx="48" cy="126" r="1.4" opacity="0.7" />
              <circle cx="164" cy="198" r="1.6" opacity="0.75" />
            </g>
          )}
        </g>

        {/* Crisp Inner Metallic Rim Line */}
        <path
          d={innerPath}
          fill="none"
          stroke={spec.innerBorderStroke}
          strokeWidth={isFaceted ? '2' : '1.4'}
          strokeOpacity="0.92"
        />

        {/* Faceted Corner Brackets (Gold / Elite / Legend) */}
        {spec.showCornerBrackets && (
          <g fill="none" stroke={spec.outerStroke} strokeWidth="2.2" strokeLinecap="square" opacity="0.95">
            <path d="M 8 34 V 8 H 34" />
            <path d="M 186 8 H 212 V 34" />
            <path d="M 8 296 V 322 H 34" />
            <path d="M 186 322 H 212 V 296" />
          </g>
        )}

        {/* Luminous Edge Flares */}
        {spec.flareColor && (
          <g pointerEvents="none">
            <ellipse cx="110" cy="8" rx="46" ry="7" fill={`url(#nba-flare-${uid})`} opacity="0.88" />
            <ellipse cx="11" cy="164" rx="7" ry="30" fill={`url(#nba-flare-${uid})`} opacity="0.75" />
            <ellipse cx="209" cy="164" rx="7" ry="30" fill={`url(#nba-flare-${uid})`} opacity="0.75" />
          </g>
        )}

        {/* Top Metallic Center Lip */}
        <path d="M 84 4 H 136 L 131 9 H 89 Z" fill={spec.outerStroke} fillOpacity="0.48" />

        {/* Legend Floating Golden Crown Above Collar (Retired Legends Only) */}
        {spec.showCrownAndFiligree && (
          <g transform="translate(110, 46)">
            <path
              d="M -13 6 L -16 -5 L -6 1 L 0 -8 L 6 1 L 16 -5 L 13 6 Z"
              fill="#F5C542"
              stroke="#8F6009"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <rect x="-12.5" y="6" width="25" height="2.6" rx="1" fill="#D49B1A" stroke="#8F6009" strokeWidth="0.7" />
            <circle cx="-16" cy="-6.2" r="1.6" fill="#FEF08A" />
            <circle cx="0" cy="-9.5" r="1.9" fill="#FEF08A" />
            <circle cx="16" cy="-6.2" r="1.6" fill="#FEF08A" />
          </g>
        )}

        {/* Dedicated All-Star Floating Tri-Star Crest Above Collar */}
        {useAllStarEdition && (
          <g transform="translate(110, 44)">
            {/* Center 5-Point Championship Star */}
            <polygon
              points="0,-10 2.9,-3.2 10,-2.6 4.5,2.2 6.2,9.2 0,5.4 -6.2,9.2 -4.5,2.2 -10,-2.6 -2.9,-3.2"
              fill="#FDE047"
              stroke="#78350F"
              strokeWidth="1"
              strokeLinejoin="round"
            />
            {/* Flanking Left & Right Blue/Red All-Star Stars */}
            <polygon
              transform="translate(-17, 2) scale(0.55)"
              points="0,-10 2.9,-3.2 10,-2.6 4.5,2.2 6.2,9.2 0,5.4 -6.2,9.2 -4.5,2.2 -10,-2.6 -2.9,-3.2"
              fill="#60A5FA"
              stroke="#FFFFFF"
              strokeWidth="1.2"
            />
            <polygon
              transform="translate(17, 2) scale(0.55)"
              points="0,-10 2.9,-3.2 10,-2.6 4.5,2.2 6.2,9.2 0,5.4 -6.2,9.2 -4.5,2.2 -10,-2.6 -2.9,-3.2"
              fill="#F87171"
              stroke="#FFFFFF"
              strokeWidth="1.2"
            />
          </g>
        )}

        {/* STUDIO-SHADED SLEEVELESS NBA BASKETBALL JERSEY */}
        <g filter={`url(#nba-jshadow-${uid})`}>
          {/* Dark 3D Inner Back-of-Collar Depth */}
          <path d="M 89 60 Q 110 53 131 60 L 128 76 Q 110 86 92 76 Z" fill={spec.jerseyInnerNeck} />

          {/* Main Sleeveless Basketball Singlet Body */}
          <path d={BASKETBALL_JERSEY_PATH} fill={`url(#nba-jersey-${uid})`} />

          {/* Clipped Tailoring: Breathable Mesh, Side Stripes, Chest Band, Filigree, Specular Gloss & Folds */}
          <g clipPath={`url(#nba-clip-jersey-${uid})`}>
            {/* Subtle Basketball Jersey Mesh Weave */}
            <rect x="55" y="58" width="110" height="150" fill={`url(#nba-mesh-${uid})`} />

            {/* Authentic NBA Side Insert Panels + Contrast Piping */}
            <path d="M 59 116 L 72 119 L 71 204 L 58 204 Z" fill={spec.jerseySidePanel} opacity="0.92" />
            <path d="M 161 116 L 148 119 L 149 204 L 162 204 Z" fill={spec.jerseySidePanel} opacity="0.92" />
            <line
              x1="72.5"
              y1="118"
              x2="71.5"
              y2="202"
              stroke={spec.jerseySideAccent}
              strokeWidth="1.8"
              opacity="0.82"
            />
            <line
              x1="147.5"
              y1="118"
              x2="148.5"
              y2="202"
              stroke={spec.jerseySideAccent}
              strokeWidth="1.8"
              opacity="0.82"
            />

            {/* Subtle Arched Upper Chest Athletic Wordmark Strip */}
            <path
              d="M 80 105 Q 110 98 140 105"
              fill="none"
              stroke={spec.jerseySideAccent}
              strokeWidth="1.6"
              strokeOpacity="0.45"
              strokeLinecap="round"
            />

            {/* All-Star Showcase Split Blue/Red Side Panels & Star-Studded Trim */}
            {useAllStarEdition && (
              <g>
                <path d="M 59 116 L 73 119 L 72 204 L 58 204 Z" fill="#1D4ED8" opacity="0.96" />
                <path d="M 161 116 L 147 119 L 148 204 L 162 204 Z" fill="#DC2626" opacity="0.96" />
                <circle cx="65.5" cy="138" r="2.6" fill="#FEF08A" />
                <circle cx="65.5" cy="158" r="2.6" fill="#FFFFFF" />
                <circle cx="65.5" cy="178" r="2.6" fill="#FEF08A" />
                <circle cx="154.5" cy="138" r="2.6" fill="#FEF08A" />
                <circle cx="154.5" cy="158" r="2.6" fill="#FFFFFF" />
                <circle cx="154.5" cy="178" r="2.6" fill="#FEF08A" />
                <polygon
                  points="110,87 111.8,91.2 116.4,91.4 112.8,94.2 114,98.6 110,96 106,98.6 107.2,94.2 103.6,91.4 108.2,91.2"
                  fill="#1D4ED8"
                  stroke="#FDE047"
                  strokeWidth="0.9"
                />
              </g>
            )}

            {/* Legend Baroque Golden Filigree Flourishes */}
            {spec.showCrownAndFiligree && spec.filigreeColor && (
              <g fill="none" stroke={spec.filigreeColor} strokeLinecap="round" opacity="0.65">
                <path d="M 74 128 C 86 138 88 164 74 186" strokeWidth="1.8" />
                <path d="M 146 128 C 134 138 132 164 146 186" strokeWidth="1.8" />
                <polygon
                  points="110,87 111.5,90.8 115.6,90.8 112.3,93.2 113.5,97 110,94.6 106.5,97 107.7,93.2 104.4,90.8 108.5,90.8"
                  fill={spec.filigreeColor}
                  stroke="none"
                  opacity="0.95"
                />
              </g>
            )}

            {/* Studio Specular Gloss & Lateral Shading */}
            <rect x="55" y="58" width="110" height="150" fill={`url(#nba-jgloss-${uid})`} />
            <rect x="55" y="58" width="110" height="150" fill={`url(#nba-jdepth-${uid})`} />

            {/* Realistic Athletic Singlet Drape Folds */}
            <path
              d="M 66 122 Q 79 132 82 150"
              fill="none"
              stroke="#000000"
              strokeOpacity="0.22"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M 154 122 Q 141 132 138 150"
              fill="none"
              stroke="#000000"
              strokeOpacity="0.22"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M 88 172 Q 86 187 88 198"
              fill="none"
              stroke="#000000"
              strokeOpacity="0.16"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M 132 172 Q 134 187 132 198"
              fill="none"
              stroke="#000000"
              strokeOpacity="0.16"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M 110 176 L 110 200"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.18"
              strokeWidth="2.2"
              strokeLinecap="round"
            />

            {/* Bottom Hem Stitching & Authentic NBA Jock-Tag Corner Patch */}
            <path
              d="M 60 194 Q 110 203 160 194"
              fill="none"
              stroke="#000000"
              strokeOpacity="0.26"
              strokeWidth="1.6"
            />
            <rect
              x="136"
              y="186"
              width="10"
              height="6"
              rx="1"
              fill="#FFFFFF"
              fillOpacity="0.72"
              stroke="#0F172A"
              strokeWidth="0.6"
            />
          </g>

          {/* Outer Singlet Rim */}
          <path
            d={BASKETBALL_JERSEY_PATH}
            fill="none"
            stroke="#000000"
            strokeOpacity="0.28"
            strokeWidth="1.2"
          />

          {/* Layered Ribbed Basketball Scoop/V Collar Trim + Inner Contrast Stripe */}
          <path
            d="M 88 60 Q 110 88 132 60"
            fill="none"
            stroke={spec.jerseyCollarTrim}
            strokeWidth="6.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M 90 60 Q 110 85 130 60"
            fill="none"
            stroke={spec.jerseyCollarStripe}
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.9"
          />

          {/* Deeply Sculpted Ribbed Left & Right Basketball Armhole Trims */}
          <path
            d="M 72 60 Q 74 96 59 118"
            fill="none"
            stroke={spec.jerseyCollarTrim}
            strokeWidth="5.4"
            strokeLinecap="round"
          />
          <path
            d="M 72 62 Q 73 95 60 116"
            fill="none"
            stroke={spec.jerseyCollarStripe}
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d="M 148 60 Q 146 96 161 118"
            fill="none"
            stroke={spec.jerseyCollarTrim}
            strokeWidth="5.4"
            strokeLinecap="round"
          />
          <path
            d="M 148 62 Q 147 95 160 116"
            fill="none"
            stroke={spec.jerseyCollarStripe}
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.85"
          />

          {/* Bold Heat-Pressed Athletic NBA Jersey Number */}
          <text
            x="110"
            y="153"
            textAnchor="middle"
            fill={spec.jerseyNumberFill}
            stroke={spec.jerseyNumberStroke}
            strokeWidth="4.4"
            paintOrder="stroke fill"
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: card.jerseyNumber >= 10 ? '48px' : '56px',
              letterSpacing: '-0.03em',
            }}
          >
            {card.jerseyNumber}
          </text>
        </g>

        {/* Right Side Edge Card-Type Vertical Stamp (BRONZE / SILVER / GOLD / ELITE / ALL-STAR / LEGEND) */}
        <g>
          <path
            d={RIGHT_EDGE_TAB_PATH}
            fill={`url(#nba-footer-${uid})`}
            stroke={spec.footerBorderColor}
            strokeWidth="1.2"
          />
          <text
            x="208.5"
            y="165"
            textAnchor="middle"
            dominantBaseline="central"
            transform="rotate(90 208.5 165)"
            fill={spec.footerTextColor}
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              fontSize: useAllStarEdition ? '8px' : '9px',
              letterSpacing: useAllStarEdition ? '0.12em' : '0.16em',
            }}
          >
            {useAllStarEdition ? 'ALL-STAR' : spec.key}
          </text>
        </g>

        {/* Top-Left Conference Emblem Badge (Royal Blue EAST / Crimson WEST) Below Flag */}
        <g transform="translate(22, 47)">
          <rect
            x="0"
            y="0"
            width="42"
            height="16"
            rx="3.5"
            fill={isEast ? '#1D4ED8' : '#DC2626'}
            stroke={isEast ? '#93C5FD' : '#FCA5A5'}
            strokeWidth="1.2"
          />
          <text
            x="21"
            y="11.2"
            textAnchor="middle"
            fill="#FFFFFF"
            style={{
              fontFamily: 'var(--font-mono)',
              fontWeight: 800,
              fontSize: '9.5px',
              letterSpacing: '0.08em',
            }}
          >
            {isEast ? 'EAST' : 'WEST'}
          </text>
        </g>

        {/* Subtle Gold Star Marker for All-Star Athletes Outside All-Star Mode */}
        {card.isAllStar && !useAllStarEdition && card.tier !== 'LEGEND' && (
          <g transform="translate(31, 74)">
            <polygon
              points="0,-5.5 1.6,-1.8 5.5,-1.5 2.5,1.2 3.4,5.2 0,3.1 -3.4,5.2 -2.5,1.2 -5.5,-1.5 -1.6,-1.8"
              fill="#FDE047"
              stroke="#78350F"
              strokeWidth="0.7"
            />
          </g>
        )}

        {/* Top-Right Position Code + Points ONLY (NO OVR RATING ON CARD!) */}
        <g>
          <text
            x="196"
            y="36"
            textAnchor="end"
            fill={spec.posColor}
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: posDisplay.length > 3 ? '16.5px' : '21px',
              letterSpacing: '-0.02em',
            }}
          >
            {posDisplay}
          </text>
          <text
            x="196"
            y="51"
            textAnchor="end"
            fill={isFeatured ? '#FDE047' : isFeaturedTeammate ? '#38BDF8' : spec.pointsColor}
            opacity="0.96"
            style={{
              fontFamily: 'var(--font-mono)',
              fontWeight: 800,
              fontSize: isDoubled || useAllStarEdition ? '11.5px' : '12px',
            }}
          >
            {isDoubled
              ? `${effectivePoints}P · 2X`
              : useAllStarEdition
              ? `${effectivePoints}P +3★`
              : `${effectivePoints}P`}
          </text>
        </g>

        {/* Lower Nameplate (FULL NAME · ─── POSITION ─── · TEAM NAME) */}
        <g>
          <text
            x="110"
            y="240"
            textAnchor="middle"
            fill={spec.nameColor}
            textLength={nameTextLength}
            lengthAdjust={nameTextLength ? 'spacingAndGlyphs' : undefined}
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              fontSize: `${nameFontSize}px`,
              letterSpacing: '-0.01em',
            }}
          >
            {upperName}
          </text>

          <line
            x1="28"
            y1="258.5"
            x2={110 - roleHalfGap}
            y2="258.5"
            stroke={spec.dividerColor}
            strokeWidth="1.2"
            opacity="0.7"
          />
          <text
            x="110"
            y="262.5"
            textAnchor="middle"
            fill={spec.roleColor}
            style={{
              fontFamily: 'var(--font-sans)',
              fontWeight: 700,
              fontSize: '10px',
              letterSpacing: '0.09em',
            }}
          >
            {roleLabel}
          </text>
          <line
            x1={110 + roleHalfGap}
            y1="258.5"
            x2="192"
            y2="258.5"
            stroke={spec.dividerColor}
            strokeWidth="1.2"
            opacity="0.7"
          />

          <text
            x="110"
            y="285"
            textAnchor="middle"
            fill={spec.clubColor}
            opacity="0.95"
            textLength={teamTextLength}
            lengthAdjust={teamTextLength ? 'spacingAndGlyphs' : undefined}
            style={{
              fontFamily: 'var(--font-sans)',
              fontWeight: 700,
              fontSize: `${teamFontSize}px`,
              letterSpacing: '0.04em',
            }}
          >
            {upperTeam}
          </text>
        </g>

        {/* Bottom Trapezoid Plate */}
        <path
          d={FOOTER_TRAPEZOID_PATH}
          fill={footerFill}
          stroke={spec.footerBorderColor}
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
            fontSize: '9.2px',
            letterSpacing: '0.11em',
          }}
        >
          {footerLabel}
        </text>
      </svg>

      {/* Layer 2: Top-Left Country Flag (Exact same component as Soccer cards) */}
      <div className="absolute left-[10.2%] top-[6.2%] w-[14.5%] aspect-[3/2] z-20 flex items-center pointer-events-none">
        <CountryFlag
          nationality={card.nationality}
          size={courtSize ? 'xs' : compact ? 'sm' : 'md'}
          className="!w-full !h-full"
        />
      </div>

      {/* Layer 3: Out-of-Position Red '!' Warning Icon on Top-Right Corner */}
      {isOutOfPosition && (
        <div
          aria-label="Out of position"
          title={`Out of position — natural position: ${card.positions.join('/')}`}
          className="pointer-events-none absolute -top-1.5 -right-1.5 z-30 w-5 h-5 rounded-full bg-red-600 border-[1.5px] border-white text-white flex items-center justify-center shadow-[0_0_10px_rgba(239,68,68,0.95)]"
        >
          <span className="font-display font-black text-[12px] leading-none">!</span>
        </div>
      )}
    </div>
  );

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!canInspect || e.pointerType === 'mouse') return;
    longPressTriggeredRef.current = false;
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      setShowInfo(true);
    }, 380);
  };

  const handleCardClick = () => {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }
    if (inspectMode && canInspect) {
      setShowInfo(true);
      return;
    }
    if (hasPrimaryClick && onClick) {
      onClick();
    } else if (canInspect) {
      setShowInfo(true);
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    if (!canInspect) return;
    e.preventDefault();
    setShowInfo(true);
  };

  const inspectActionLabel = hasPrimaryClick
    ? highlightDiscardPick
      ? 'Pick Card'
      : highlightSwap
      ? actionHint || 'Swap Into Slot'
      : 'Select Card'
    : undefined;

  const inspectModal =
    showInfo && canInspect ? (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${card.name} NBA card info`}
        onClick={() => setShowInfo(false)}
        className="sb-modal-backdrop z-[95] bg-black/75 backdrop-blur-sm"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`sb-modal-panel animate-overlay-pop ${
            inGameCanvas ? 'max-w-[500px]' : 'max-w-[440px]'
          } rounded-2xl border border-amber-400/50 bg-[#0B1226]/96 text-white shadow-[0_24px_70px_rgba(0,0,0,0.88)] overflow-y-auto`}
        >
          <div className="px-4 py-3 border-b border-white/10 bg-[#070C1A] flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-baseline gap-2 min-w-0">
                <h3 className="font-display text-lg font-extrabold text-white truncate">
                  {card.name}
                </h3>
                <span className="font-mono text-xs font-bold text-slate-400 shrink-0 tabular-nums">
                  #{card.jerseyNumber}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] font-mono text-slate-300 tabular-nums">
                <span className="font-bold text-amber-300">{spec.label}</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="text-white font-bold">
                  {effectivePoints} PTS{isDoubled ? ' (2X)' : ''}
                </span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>{card.positions.join(' / ')}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowInfo(false)}
              aria-label="Close NBA card info"
              className="w-8 h-8 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-slate-200 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            className={`p-4 flex items-center gap-4 ${
              inGameCanvas ? 'flex-row' : 'flex-col min-[380px]:flex-row'
            }`}
          >
            <div className={`${inGameCanvas ? 'w-[144px]' : 'w-[116px]'} shrink-0`}>
              <NbaJerseyTradingCard
                card={card}
                compact
                isFeatured={isFeatured}
                isFeaturedTeammate={isFeaturedTeammate}
                isAllStarBoosted={isAllStarBoosted}
                isOutOfPosition={isOutOfPosition}
                disableInspect
              />
            </div>

            <div className="w-full flex-1 min-w-0 divide-y divide-white/10 text-xs">
              <div className="py-1.5 first:pt-0 flex items-center justify-between gap-2">
                <span className="text-slate-400 shrink-0">Team</span>
                <span className="font-semibold text-white text-right truncate">{card.team}</span>
              </div>
              <div className="py-1.5 flex items-center justify-between gap-2">
                <span className="text-slate-400 shrink-0">Conference</span>
                <span
                  className={`font-semibold text-right ${
                    isEast ? 'text-sky-300' : 'text-rose-300'
                  }`}
                >
                  {card.conference}ern Conference
                </span>
              </div>
              <div className="py-1.5 flex items-center justify-between gap-2">
                <span className="text-slate-400 shrink-0">Nation</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-white min-w-0">
                  <CountryFlag nationality={card.nationality} size="xs" />
                  <span className="truncate">{card.nationality}</span>
                </span>
              </div>
              <div className="py-1.5 flex items-center justify-between gap-2">
                <span className="text-slate-400 shrink-0">Positions</span>
                <span className="font-mono font-bold text-amber-200 text-right">
                  {card.positions.join(' / ')}
                </span>
              </div>
              <div className="py-1.5 last:pb-0 flex items-center justify-between gap-2">
                <span className="text-slate-400 shrink-0">Base Value</span>
                <span className="font-mono font-bold text-emerald-300 text-right tabular-nums">
                  {card.tierPoints} PTS{card.isAllStar ? ' · All-Star' : ''}
                </span>
              </div>
            </div>
          </div>

          {(isFeatured || isFeaturedTeammate || isOutOfPosition) && (
            <div className="px-4 py-2.5 border-t border-white/10 bg-black/30 text-[11px] space-y-1">
              {isFeatured && (
                <div className="text-amber-200 font-medium">
                  Featured Player: earns 2× points ({effectivePoints} PTS) on your Starting 5.
                </div>
              )}
              {isFeaturedTeammate && !isFeatured && (
                <div className="text-sky-200 font-medium">
                  Featured Team Teammate ({card.team}): earns 2× points ({effectivePoints} PTS).
                </div>
              )}
              {isOutOfPosition && (
                <div className="text-rose-300 font-medium">
                  Out of Position: swap into natural position ({card.positions.join('/')}) to avoid penalty.
                </div>
              )}
            </div>
          )}

          {inspectActionLabel && onClick && (
            <div className="px-4 py-2.5 border-t border-white/10 bg-[#070C1A] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowInfo(false)}
                className="h-9 px-3.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowInfo(false);
                  onClick();
                }}
                className="h-9 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-xs font-extrabold transition-colors cursor-pointer shadow-md"
              >
                {inspectActionLabel}
              </button>
            </div>
          )}
        </div>
      </div>
    ) : null;

  const popup = inspectModal
    ? portalTarget
      ? createPortal(inspectModal, portalTarget)
      : inspectModal
    : null;

  if (interactive) {
    return (
      <>
        <button
          type="button"
          onClick={handleCardClick}
          onContextMenu={handleContextMenu}
          onPointerDown={handlePointerDown}
          onPointerUp={clearLongPress}
          onPointerLeave={clearLongPress}
          onPointerCancel={clearLongPress}
          disabled={!canInspect && disabled}
          className="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-xl disabled:cursor-not-allowed"
        >
          {cardInner}
        </button>
        {popup}
      </>
    );
  }

  return cardInner;
};

/* ============================================================================
 * NBA SHARED DECK / HIDDEN OPPONENT CARD BACK (Matches Soccer DeckCardBack)
 * Features custom Red & Blue Golden Winged Basketball Crest Artwork
 * ============================================================================ */

interface NbaDeckCardBackProps {
  count?: number;
  title?: string;
  subtitle?: string;
  footerText?: string;
  stackDepth?: boolean;
  interactive?: boolean;
  disabled?: boolean;
  dimmed?: boolean;
  glow?: boolean;
  tooltip?: string;
  onClick?: () => void;
}

export const NbaDeckCardBack: React.FC<NbaDeckCardBackProps> = ({
  count,
  title = 'NBA DECK',
  subtitle = 'SHARED DECK',
  footerText,
  stackDepth = true,
  interactive = false,
  disabled = false,
  dimmed = false,
  glow = false,
  tooltip,
  onClick,
}) => {
  const uid = useId().replace(/:/g, '');
  const isClickable = Boolean(onClick) && !disabled;
  const isEmpty = count !== undefined && count === 0;
  const bottomText = (
    footerText ?? (isEmpty ? 'EMPTY' : isClickable ? 'DRAW' : 'NBA 2K')
  ).toUpperCase();

  const showTwoBackCards = stackDepth && (count === undefined || count > 2);
  const showOneBackCard = stackDepth && (count === undefined || count > 0);

  const innerCard = (
    <div
      title={tooltip}
      className={`relative w-full aspect-[5/7] select-none transition-all duration-150 ease-out ${
        glow
          ? 'drop-shadow-[0_0_16px_rgba(251,191,36,0.75)] drop-shadow-[0_8px_14px_rgba(0,0,0,0.68)]'
          : 'drop-shadow-[0_6px_12px_rgba(0,0,0,0.62)]'
      } ${dimmed || isEmpty ? 'opacity-60 saturate-[0.65]' : ''} ${
        isClickable || interactive ? 'hover:-translate-y-1.5 cursor-pointer' : ''
      }`}
    >
      {/* Physical Stacked Deck Layers */}
      {showTwoBackCards && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 translate-x-[5px] translate-y-[5px] rounded-xl bg-slate-950/90 border border-amber-300/25 z-0"
        />
      )}
      {showOneBackCard && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 translate-x-[2.5px] translate-y-[2.5px] rounded-xl bg-slate-900/95 border border-amber-300/35 z-0"
        />
      )}

      {/* Ready-To-Draw Radiant Red/Blue/Gold Backlight */}
      {glow && !isEmpty && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 z-0 rounded-xl bg-gradient-to-tr from-blue-500/80 via-amber-300/90 to-red-500/80 blur-[5px] opacity-85"
        />
      )}

      <svg
        viewBox="0 0 220 330"
        preserveAspectRatio="none"
        className="relative z-10 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`nbadb-outer-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFF7CC" />
            <stop offset="50%" stopColor="#D99B1C" />
            <stop offset="100%" stopColor="#5C3704" />
          </linearGradient>

          {/* Split Royal Blue & Championship Crimson Interior */}
          <linearGradient id={`nbadb-bg-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0F2C6B" />
            <stop offset="48%" stopColor="#1D4ED8" />
            <stop offset="52%" stopColor="#B91C1C" />
            <stop offset="100%" stopColor="#5E0B15" />
          </linearGradient>

          <linearGradient id={`nbadb-foot-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>

          <pattern id={`nbadb-lattice-${uid}`} width="20" height="20" patternUnits="userSpaceOnUse">
            <path
              d="M 10 0 L 20 10 L 10 20 L 0 10 Z"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.14"
              strokeWidth="0.9"
            />
          </pattern>

          {/* Bottom Dark Gradient Scrim Over Dunk Art for Crisp Deck Title Readability */}
          <linearGradient id={`nbadb-scrim-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#020617" stopOpacity="0.45" />
            <stop offset="22%" stopColor="#020617" stopOpacity="0.02" />
            <stop offset="68%" stopColor="#020617" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#020617" stopOpacity="0.88" />
          </linearGradient>

          <clipPath id={`nbadb-clip-${uid}`}>
            <path d={FACETED_INNER_PATH} />
          </clipPath>
        </defs>

        {/* Outer Faceted Metallic Gold Frame */}
        <path
          d={FACETED_OUTER_PATH}
          fill={`url(#nbadb-outer-${uid})`}
          stroke={glow && !isEmpty ? '#FEF08A' : '#FDE68A'}
          strokeWidth={glow && !isEmpty ? '3' : '1.8'}
        />

        {/* Inner Clipped Card Surface — Full-Bleed Dramatic Slam Dunk Deck Back */}
        <g clipPath={`url(#nbadb-clip-${uid})`}>
          <rect x="0" y="0" width="220" height="330" fill="#040A18" />
          <image
            href={NBA_DECK_ART}
            x="10"
            y="10"
            width="200"
            height="310"
            preserveAspectRatio="xMidYMid slice"
          />
          <rect x="0" y="0" width="220" height="330" fill={`url(#nbadb-scrim-${uid})`} />

          {/* Sleek Lower Glass Nameplate Strip */}
          <rect x="20" y="232" width="180" height="66" rx="8" fill="#030816" fillOpacity="0.72" />
        </g>

        {/* Inner Metallic Rim */}
        <path d={FACETED_INNER_PATH} fill="none" stroke="#FCD34D" strokeWidth="2" strokeOpacity="0.92" />

        {/* Corner Brackets */}
        <g fill="none" stroke="#FFFBEB" strokeWidth="2.2" strokeLinecap="square" opacity="0.92">
          <path d="M 8 34 V 8 H 34" />
          <path d="M 186 8 H 212 V 34" />
          <path d="M 8 296 V 322 H 34" />
          <path d="M 186 322 H 212 V 296" />
        </g>

        {/* Top-Left Brand + Top-Right Remaining Deck Count */}
        <text
          x="32"
          y="46"
          fill="#FEF08A"
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: '12px',
            letterSpacing: '0.12em',
          }}
        >
          NBA
        </text>

        {count !== undefined && (
          <g transform="translate(152, 26)">
            <rect
              x="0"
              y="0"
              width="40"
              height="24"
              rx="6"
              fill="#020617"
              fillOpacity="0.86"
              stroke="#FDE68A"
              strokeWidth="1.5"
            />
            <text
              x="20"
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

        {/* Lower Deck Title & Subtitle */}
        <text
          x="110"
          y="255"
          textAnchor="middle"
          fill="#FEF08A"
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: '15px',
            letterSpacing: '0.1em',
          }}
        >
          {title.toUpperCase()}
        </text>
        <text
          x="110"
          y="277"
          textAnchor="middle"
          fill="#E2E8F0"
          opacity="0.88"
          style={{
            fontFamily: 'var(--font-mono)',
            fontWeight: 700,
            fontSize: '9.5px',
            letterSpacing: '0.14em',
          }}
        >
          {subtitle.toUpperCase()}
        </text>

        {/* Right Edge Vertical Tab */}
        <path
          d={RIGHT_EDGE_TAB_PATH}
          fill={`url(#nbadb-foot-${uid})`}
          stroke="#FEF9C3"
          strokeWidth="1.2"
        />
        <text
          x="208.5"
          y="165"
          textAnchor="middle"
          dominantBaseline="central"
          transform="rotate(90 208.5 165)"
          fill="#271102"
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: '8.5px',
            letterSpacing: '0.14em',
          }}
        >
          NBA DECK
        </text>

        {/* Bottom Trapezoid Plate */}
        <path
          d={FOOTER_TRAPEZOID_PATH}
          fill={isEmpty ? '#334155' : `url(#nbadb-foot-${uid})`}
          stroke={isEmpty ? '#64748B' : '#FEF9C3'}
          strokeWidth="1.2"
        />
        <text
          x="110"
          y="320.5"
          textAnchor="middle"
          fill={isEmpty ? '#CBD5E1' : '#271102'}
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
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
        className="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-xl disabled:cursor-not-allowed"
      >
        {innerCard}
      </button>
    );
  }

  return innerCard;
};
