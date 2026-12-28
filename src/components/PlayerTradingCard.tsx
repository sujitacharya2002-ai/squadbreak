import React, { useContext, useEffect, useId, useRef, useState } from 'react';
import { CardTier, PlayerCard, Position } from '../data/gddData';
import { getHotTeammateGroupLabel } from '../data/playerMetadata';
import { getCricketPlayer } from '../data/cricketMatch';
import type { CardKit } from '../data/showcaseCards';
import { CountryFlag } from './CountryFlag';
import { CricketTradingCard, type CricketCardPlate } from './CricketTradingCard';
import { DeckCardBack } from './DeckCardBack';
import { useGameCanvas } from './GameViewport';
import { KitJersey } from './KitJersey';
import {
  KitCardDesignContext,
  getKitColourOverrides,
  type KitCardDesign,
  type KitCardPart,
} from '../data/kitCardDesign';
import { usePositionLabel } from './MatchSport';
import { PlayerInfoPopup } from './PlayerInfoPopup';

export type ActionArtKey = 'DEF' | 'MID' | 'GK' | 'STRIKER' | 'FORWARD' | 'PLAYMAKER';

const POSITION_FULL_NAME: Record<Position, string> = {
  GK: 'GOALKEEPER',
  DEF: 'DEFENDER',
  MID: 'MIDFIELDER',
  ATK: 'STRIKER',
};

const KNOWN_SHIRT_NUMBERS: Record<string, number> = {
  'thiago silva': 4,
  'mateo sterling': 10,
  'alexis dubois': 1,
  'leo vance': 9,
  'kai van dyk': 7,
  'luca rossi': 8,
  'cameron harper': 7,
  'lionel messi': 10,
  'cristiano ronaldo': 7,
  'kylian mbappé': 9,
  'kylian mbappe': 9,
  'erling haaland': 9,
  'mohamed salah': 11,
  'jude bellingham': 5,
  'vinícius jr': 7,
  'vinicius jr': 7,
  'vinícius júnior': 7,
  'lamine yamal': 19,
  'pedri': 8,
  'rodri': 16,
  'virgil van dijk': 4,
  'alisson': 1,
  'thibaut courtois': 1,
  'manuel neuer': 1,
  'gianluigi donnarumma': 99,
  'harry kane': 9,
  'robert lewandowski': 9,
  'kevin de bruyne': 17,
  'bukayo saka': 7,
  'cole palmer': 20,
  'florian wirtz': 10,
  'jamal musiala': 42,
  'federico valverde': 8,
  'luka modrić': 10,
  'luka modric': 10,
  'toni kroos': 8,
  'thierry henry': 14,
  'zinédine zidane': 5,
  'zinedine zidane': 5,
  'ronaldinho': 10,
  'pelé': 10,
  'diego maradona': 10,
  'paolo maldini': 3,
  'johan cruyff': 14,
  'steven gerrard': 8,
  'frank lampard': 8,
  'wayne rooney': 10,
  'didier drogba': 11,
  'david beckham': 7,
  'andrea pirlo': 21,
  'gianluigi buffon': 1,
  'zlatan ibrahimović': 11,
  'bruno fernandes': 8,
  'martin ødegaard': 8,
  'declan rice': 41,
  'phil foden': 47,
  'son heung-min': 7,
  'heung min son': 7,
  'antoine griezmann': 7,
  'ousmane dembélé': 10,
  'lautaro martínez': 10,
  'rafael leão': 10,
  'khvicha kvaratskhelia': 77,
  'victor osimhen': 9,
  'achraf hakimi': 2,
  'trent alexander-arnold': 66,
  'william saliba': 2,
  'rúben dias': 3,
  'josko gvardiol': 24,
  'theo hernández': 19,
  'alessandro bastoni': 95,
  'nicolò barella': 23,
  'joshua kimmich': 6,
  'sergio ramos': 4,
};

function resolveShirtNumber(card: PlayerCard): number {
  const normalized = card.name.trim().toLowerCase();
  if (KNOWN_SHIRT_NUMBERS[normalized] !== undefined) {
    return KNOWN_SHIRT_NUMBERS[normalized];
  }

  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = (hash * 31 + normalized.charCodeAt(i)) % 997;
  }

  const posCode = (card.fc27Position || card.position).toUpperCase();
  const pools: Record<string, number[]> = {
    GK: [1, 13, 23, 31],
    CB: [4, 5, 2, 3, 6, 15],
    LB: [3, 12, 18, 26],
    LWB: [3, 12, 18, 26],
    RB: [2, 12, 22, 24],
    RWB: [2, 12, 22, 24],
    CDM: [6, 5, 16, 4],
    CM: [8, 10, 14, 18, 21],
    CAM: [10, 8, 20, 11],
    LM: [11, 7, 15, 20],
    RM: [7, 11, 19, 27],
    LW: [7, 11, 17, 20],
    RW: [11, 7, 19, 27],
    CF: [10, 9, 11, 21],
    ST: [9, 10, 19, 21, 7],
    DEF: [4, 5, 2, 3],
    MID: [8, 10, 6, 14],
    ATK: [9, 7, 11, 10],
  };

  const pool = pools[posCode] ?? pools[card.position] ?? [8, 10, 7, 9];
  return pool[hash % pool.length];
}

function resolveActionArtKey(
  card: PlayerCard,
  displayPoints: number,
  artOverride?: ActionArtKey
): ActionArtKey {
  if (artOverride) return artOverride;
  if (card.position === 'GK') return 'GK';
  if (card.position === 'DEF') return 'DEF';
  if (card.tier === 'LEGEND' || displayPoints === 10) return 'PLAYMAKER';
  if (card.position === 'MID') {
    if (card.fc27Position === 'CAM') return 'PLAYMAKER';
    return 'MID';
  }
  if (
    displayPoints === 7 ||
    card.fc27Position === 'LW' ||
    card.fc27Position === 'RW' ||
    card.fc27Position === 'CF'
  ) {
    return 'FORWARD';
  }
  return 'STRIKER';
}

function resolveRoleLabel(card: PlayerCard, artKey: ActionArtKey): string {
  if (artKey === 'PLAYMAKER') return 'PLAYMAKER';
  if (artKey === 'FORWARD') return 'FORWARD';
  return POSITION_FULL_NAME[card.position];
}

export interface ShieldTierSpec {
  key: 'BRONZE' | 'SILVER' | 'GOLD' | 'ELITE' | 'LEGEND';
  label: string;
  frameStyle: 'standard' | 'faceted';
  // Outer double-bevel metallic frame
  outerStops: [string, string, string];
  outerStroke: string;
  grooveColor: string;
  innerBorderStroke: string;
  // Interior illuminated stadium backdrop
  interiorStops: [string, string, string];
  lowerWingStops: [string, string];
  lowerBaseStops: [string, string];
  stadiumGlowColor: string;
  mistColor: string;
  facetHighlightColor: string;
  facetHighlightOpacity: number;
  // Bottom metallic trapezoid plate
  footerStops: [string, string];
  footerBracketColor: string;
  footerTextColor: string;
  footerBorderColor: string;
  // Text hierarchy
  posColor: string;
  nameColor: string;
  roleColor: string;
  dividerColor: string;
  clubColor: string;
  // Zoomed-in athletic bust jersey palette
  jerseyStops: [string, string, string];
  jerseyStripeColor: string;
  jerseyCollarTrim: string;
  jerseyCollarPiping: string;
  jerseyInnerNeck: string;
  jerseySidePanel?: string;
  jerseyCuffTrim: string;
  jerseyShoulderStripes?: string;
  jerseyNumberFill: string;
  jerseyNumberStroke: string;
  /** Baseline of the shirt number, in card units (default 153) */
  jerseyNumberY?: number;
  // Tier flourishes
  flareColor?: string;
  sparkleColor?: string;
  showSparkles?: boolean;
  showCornerBrackets?: boolean;
  showCrownAndFiligree?: boolean;
  filigreeColor?: string;
  /** Flag and position sit a little further in from the sides. */
  wideCorners?: boolean;
}

export const SHIELD_POINT_THEMES: Record<number, ShieldTierSpec> = {
  // 2 Points: Bronze (<70 OVR) — Burnished Copper-Bronze Bust Card · Crimson & Black Kit
  2: {
    key: 'BRONZE',
    label: 'Bronze',
    frameStyle: 'standard',
    outerStops: ['#FCE0C6', '#CC733E', '#63290B'],
    outerStroke: '#FFF0E0',
    grooveColor: '#481A06',
    innerBorderStroke: '#F2B184',
    interiorStops: ['#D8824B', '#9D4C20', '#511E07'],
    lowerWingStops: ['#FBD0AA', '#A65222'],
    lowerBaseStops: ['#7B320E', '#3A1303'],
    stadiumGlowColor: '#FFF0D8',
    mistColor: '#A24E22',
    facetHighlightColor: '#FFE5CB',
    facetHighlightOpacity: 0.28,
    footerStops: ['#F7C194', '#C36A34'],
    footerBracketColor: '#A95524',
    footerTextColor: '#2B0E02',
    footerBorderColor: '#FFE3C8',
    posColor: '#FFFFFF',
    nameColor: '#FFFFFF',
    roleColor: '#FFE4C8',
    dividerColor: '#F3B485',
    clubColor: '#FFFFFF',
    jerseyStops: ['#F1251C', '#BA100B', '#730705'],
    jerseyStripeColor: '#860805',
    jerseyCollarTrim: '#141214',
    jerseyCollarPiping: '#FFFFFF',
    jerseyInnerNeck: '#1E0605',
    jerseySidePanel: '#8C0B07',
    jerseyCuffTrim: '#151315',
    jerseyNumberFill: '#FFFFFF',
    jerseyNumberStroke: '#140808',
    flareColor: '#FFD8B0',
  },
  // Fallback for 1-pt: maps directly to Bronze
  1: {
    key: 'BRONZE',
    label: 'Bronze',
    frameStyle: 'standard',
    outerStops: ['#FCE0C6', '#CC733E', '#63290B'],
    outerStroke: '#FFF0E0',
    grooveColor: '#481A06',
    innerBorderStroke: '#F2B184',
    interiorStops: ['#D8824B', '#9D4C20', '#511E07'],
    lowerWingStops: ['#FBD0AA', '#A65222'],
    lowerBaseStops: ['#7B320E', '#3A1303'],
    stadiumGlowColor: '#FFF0D8',
    mistColor: '#A24E22',
    facetHighlightColor: '#FFE5CB',
    facetHighlightOpacity: 0.28,
    footerStops: ['#F7C194', '#C36A34'],
    footerBracketColor: '#A95524',
    footerTextColor: '#2B0E02',
    footerBorderColor: '#FFE3C8',
    posColor: '#FFFFFF',
    nameColor: '#FFFFFF',
    roleColor: '#FFE4C8',
    dividerColor: '#F3B485',
    clubColor: '#FFFFFF',
    jerseyStops: ['#F1251C', '#BA100B', '#730705'],
    jerseyStripeColor: '#860805',
    jerseyCollarTrim: '#141214',
    jerseyCollarPiping: '#FFFFFF',
    jerseyInnerNeck: '#1E0605',
    jerseySidePanel: '#8C0B07',
    jerseyCuffTrim: '#151315',
    jerseyNumberFill: '#FFFFFF',
    jerseyNumberStroke: '#140808',
    flareColor: '#FFD8B0',
  },
  // 3 Points: Silver (70–79 OVR) — Brushed Titanium-Silver Bust Card · Platinum & Midnight Kit
  3: {
    key: 'SILVER',
    label: 'Silver',
    frameStyle: 'standard',
    outerStops: ['#FFFFFF', '#AEBCCC', '#455365'],
    outerStroke: '#FFFFFF',
    grooveColor: '#283342',
    innerBorderStroke: '#E2EBF4',
    interiorStops: ['#8FA0B4', '#4B5B6E', '#1E2938'],
    lowerWingStops: ['#E8F0F8', '#67778A'],
    lowerBaseStops: ['#344254', '#131C28'],
    stadiumGlowColor: '#F1F5F9',
    mistColor: '#4B5B6E',
    facetHighlightColor: '#FFFFFF',
    facetHighlightOpacity: 0.30,
    footerStops: ['#EDF3F9', '#9AA9BC'],
    footerBracketColor: '#778699',
    footerTextColor: '#0F172A',
    footerBorderColor: '#FFFFFF',
    posColor: '#FFFFFF',
    nameColor: '#FFFFFF',
    roleColor: '#E2E8F0',
    dividerColor: '#CBD5E1',
    clubColor: '#FFFFFF',
    jerseyStops: ['#F8FAFC', '#CBD5E1', '#7A899C'],
    jerseyStripeColor: '#94A3B8',
    jerseyCollarTrim: '#0F172A',
    jerseyCollarPiping: '#FFFFFF',
    jerseyInnerNeck: '#0B1120',
    jerseySidePanel: '#334155',
    jerseyCuffTrim: '#0F172A',
    jerseyNumberFill: '#0F172A',
    jerseyNumberStroke: '#FFFFFF',
    flareColor: '#E2E8F0',
  },
  // 5 Points: Gold (80–86 OVR) — 24k Championship Gold Bust Card · Royal Gold & Obsidian Kit
  5: {
    key: 'GOLD',
    label: 'Gold',
    frameStyle: 'faceted',
    outerStops: ['#FFF9C4', '#EAB308', '#784904'],
    outerStroke: '#FFFBEB',
    grooveColor: '#4A2B02',
    innerBorderStroke: '#FDE047',
    interiorStops: ['#C78F14', '#7C5105', '#341E02'],
    lowerWingStops: ['#FEF08A', '#A86E06'],
    lowerBaseStops: ['#5A3803', '#231301'],
    stadiumGlowColor: '#FEF9C3',
    mistColor: '#7C5105',
    facetHighlightColor: '#FEF08A',
    facetHighlightOpacity: 0.30,
    footerStops: ['#FEF08A', '#CA8A04'],
    footerBracketColor: '#A16207',
    footerTextColor: '#231102',
    footerBorderColor: '#FFFBEB',
    posColor: '#FFFFFF',
    nameColor: '#FFFFFF',
    roleColor: '#FEF08A',
    dividerColor: '#FCD34D',
    clubColor: '#FFFFFF',
    jerseyStops: ['#FDE047', '#D99409', '#8A5504'],
    jerseyStripeColor: '#9E6405',
    jerseyCollarTrim: '#1C1102',
    jerseyCollarPiping: '#FEF9C3',
    jerseyInnerNeck: '#140B01',
    jerseySidePanel: '#6B4003',
    jerseyCuffTrim: '#1C1102',
    jerseyNumberFill: '#FFFFFF',
    jerseyNumberStroke: '#241302',
    flareColor: '#FEF08A',
    sparkleColor: '#FFFBEB',
    showSparkles: true,
  },
  // 7 Points: Elite (87–97 OVR) — Luminous Royal Amethyst Bust Card · Electric Violet Kit
  7: {
    key: 'ELITE',
    label: 'Elite',
    frameStyle: 'faceted',
    outerStops: ['#F5D0FE', '#9333EA', '#3B0764'],
    outerStroke: '#FAE8FF',
    grooveColor: '#2A0549',
    innerBorderStroke: '#E9D5FF',
    interiorStops: ['#8B32D6', '#4C1D95', '#1B063B'],
    lowerWingStops: ['#E9D5FF', '#6D28D9'],
    lowerBaseStops: ['#3B0D6B', '#140329'],
    stadiumGlowColor: '#F5D0FE',
    mistColor: '#4C1D95',
    facetHighlightColor: '#F3E8FF',
    facetHighlightOpacity: 0.28,
    footerStops: ['#E9D5FF', '#9333EA'],
    footerBracketColor: '#7E22CE',
    footerTextColor: '#1E0438',
    footerBorderColor: '#FAF5FF',
    posColor: '#FFFFFF',
    nameColor: '#FFFFFF',
    roleColor: '#F3E8FF',
    dividerColor: '#D8B4FE',
    clubColor: '#FFFFFF',
    jerseyStops: ['#A855F7', '#6B21A8', '#3B0764'],
    jerseyStripeColor: '#4C1D95',
    jerseyCollarTrim: '#150326',
    jerseyCollarPiping: '#F5D0FE',
    jerseyInnerNeck: '#0E021A',
    jerseySidePanel: '#2E1065',
    jerseyCuffTrim: '#150326',
    jerseyShoulderStripes: '#F3E8FF',
    jerseyNumberFill: '#FFFFFF',
    jerseyNumberStroke: '#1D0433',
    jerseyNumberY: 156.5,
    flareColor: '#F0ABFC',
    sparkleColor: '#FAE8FF',
    showSparkles: true,
    wideCorners: true,
  },
  // 10 Points: Legends — Champagne-Pearl & 24k Gold Bust Card · Crowned White-Gold Filigree Kit
  10: {
    key: 'LEGEND',
    label: 'Legends',
    frameStyle: 'faceted',
    outerStops: ['#FFFDF2', '#EAB308', '#784A04'],
    outerStroke: '#FFFFFF',
    grooveColor: '#4E2F03',
    innerBorderStroke: '#FEF08A',
    interiorStops: ['#E8C872', '#9A6C16', '#3A2304'],
    lowerWingStops: ['#FFF6C8', '#B88112'],
    lowerBaseStops: ['#5A3806', '#211302'],
    stadiumGlowColor: '#FFFDF5',
    mistColor: '#8B6012',
    facetHighlightColor: '#FFFFFF',
    facetHighlightOpacity: 0.42,
    footerStops: ['#FEF3B8', '#D49A14'],
    footerBracketColor: '#A6720B',
    footerTextColor: '#271402',
    footerBorderColor: '#FFFFFF',
    posColor: '#FFD700',
    nameColor: '#FFD700',
    roleColor: '#FEF3C7',
    dividerColor: '#FDE68A',
    clubColor: '#FFD700',
    jerseyStops: ['#FFFFFF', '#F6E8C2', '#D9B664'],
    jerseyStripeColor: '#E5CA84',
    jerseyCollarTrim: '#8A5A08',
    jerseyCollarPiping: '#FFFFFF',
    jerseyInnerNeck: '#4B2F04',
    jerseyCuffTrim: '#8A5A08',
    jerseyNumberFill: '#FFFFFF',
    jerseyNumberStroke: '#1D0433',
    jerseyNumberY: 156.5,
    flareColor: '#FEF9C3',
    sparkleColor: '#FFFFFF',
    showSparkles: true,
    showCrownAndFiligree: true,
    filigreeColor: '#B88416',
  },
};

export function getShieldTierSpec(points: number, tier?: CardTier): ShieldTierSpec {
  if (points >= 10 || tier === 'LEGEND') return SHIELD_POINT_THEMES[10];
  if (points >= 7) return SHIELD_POINT_THEMES[7];
  if (points >= 5) return SHIELD_POINT_THEMES[5];
  if (points >= 3) return SHIELD_POINT_THEMES[3];
  return SHIELD_POINT_THEMES[2];
}

// Broad, Zoomed-In Chest/Shoulder Bust Jersey Silhouette (Bottom fades seamlessly into stadium mist)
const BUST_JERSEY_PATH =
  'M 82 69 Q 110 78 138 69 L 172 82 Q 183 87 189 99 L 204 146 L 170 160 L 158 134 L 160 186 H 60 L 62 134 L 50 160 L 16 146 L 31 99 Q 37 87 48 82 Z';

// Shadows on the card face are drawn, not SVG filters: Safari and moving cards render filters at a low resolution.
const TEXT_SHADOW: React.CSSProperties = { textShadow: '0 1.8px 3.2px rgba(0, 0, 0, 0.75)' };

const JerseyShadow: React.FC = () => (
  <g transform="translate(0 5)" stroke="#000000" strokeLinejoin="round" opacity="0.13">
    {[0, 4, 8].map((width) => (
      <path key={width} d={BUST_JERSEY_PATH} strokeWidth={width} />
    ))}
  </g>
);

// Bottom Beveled Metallic Trapezoid Plate + Flanking Shoulder Brackets
const FOOTER_LEFT_BRACKET_PATH = 'M 33 321 L 46 301 H 58 L 45 321 Z';
const FOOTER_RIGHT_BRACKET_PATH = 'M 187 321 L 174 301 H 162 L 175 321 Z';
const FOOTER_TRAPEZOID_PATH = 'M 41 321 L 54 297 H 166 L 179 321 Z';

/**
 * Splits a full player name into crisp 1-line or 2-line display parts so surnames
 * render bold and large like the sample card (e.g., CAMERON / HARPER).
 */
export function splitCardDisplayName(fullName: string): { firstLine: string; mainLine: string } {
  const cleaned = fullName.trim().toUpperCase().replace(/\s+/g, ' ');
  const parts = cleaned.split(' ');
  if (parts.length <= 1) {
    return { firstLine: '', mainLine: cleaned };
  }
  const surnamePrefixes = new Set([
    'DE',
    'DEL',
    'DELLA',
    'DI',
    'DA',
    'DO',
    'DOS',
    'VAN',
    'VON',
    'EL',
    'AL',
    'LA',
    'LE',
    'SAN',
    'ST',
    'MC',
    'MAC',
  ]);
  if (parts.length >= 3 && surnamePrefixes.has(parts[parts.length - 2])) {
    return {
      firstLine: parts.slice(0, -2).join(' '),
      mainLine: parts.slice(-2).join(' '),
    };
  }
  // "Jaren Jackson Jr." keeps the surname on the big line
  if (parts.length >= 3 && /^(JR|SR)\.?$|^(II|III|IV)$/.test(parts[parts.length - 1])) {
    return {
      firstLine: parts.slice(0, -2).join(' '),
      mainLine: parts.slice(-2).join(' '),
    };
  }
  return {
    firstLine: parts.slice(0, -1).join(' '),
    mainLine: parts[parts.length - 1],
  };
}

/** Advance widths of the card font (Outfit 800) per 100px of font size. */
const CARD_GLYPH_WIDTHS: Record<string, number> = {
  A: 74, B: 65, C: 69, D: 76, E: 63, F: 60, G: 79, H: 74, I: 30, J: 55, K: 72, L: 57, M: 87,
  N: 75, O: 81, P: 64, Q: 82, R: 66, S: 60, T: 65, U: 71, V: 72, W: 101, X: 72, Y: 69, Z: 62,
  ' ': 18, '-': 46, "'": 25, '.': 30, '&': 70,
};

/** The wanted font size, or the largest smaller one at which `text` fits in `maxWidth`. */
export function fitCardFontSize(
  text: string,
  wanted: number,
  maxWidth: number,
  letterSpacingEm: number
): number {
  let em = 0;
  for (const ch of text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) {
    em += (CARD_GLYPH_WIDTHS[ch] ?? 80) / 100 + letterSpacingEm;
  }
  return em * wanted > maxWidth ? Math.floor((maxWidth / em) * 10) / 10 : wanted;
}

/** Font sizes for the name and club lines, shrunk so that long ones stay inside the card. */
function getCardTextSizes(firstLine: string, mainLine: string, club: string, design?: KitCardDesign) {
  const sizeOf = (part: KitCardPart) => design?.parts[part]?.size ?? 1;
  const mainLen = mainLine.length;
  const wantedMain =
    mainLen <= 6 ? 36 : mainLen <= 8 ? 32.5 : mainLen <= 10 ? 28.5 : mainLen <= 12 ? 25 : 22;
  const main = fitCardFontSize(
    mainLine,
    (firstLine ? wantedMain : Math.min(36, wantedMain + 2)) * sizeOf('name'),
    178,
    0.01
  );
  const firstLen = firstLine.length;
  const wantedFirst = firstLen <= 10 ? 19 : firstLen <= 14 ? 17 : 14.5;
  const first = fitCardFontSize(firstLine, Math.min(wantedFirst, main) * sizeOf('firstName'), 172, 0.05);
  const clubLen = club.length;
  const wantedClub = clubLen <= 11 ? 18.5 : clubLen <= 15 ? 16.5 : clubLen <= 19 ? 14.5 : 13;
  return { first, main, club: fitCardFontSize(club, wantedClub * sizeOf('club'), 176, 0.04) };
}

/**
 * Reusable Illuminated Stadium Bowl + Dual Diagonal Metallic Chevron Slashes Backdrop
 * matching the bust-fade sample card across all tiers.
 */
const StadiumBustBackdrop: React.FC<{
  uid: string;
  glowColor: string;
  facetColor: string;
  lowerWingStops: [string, string];
  borderAccent: string;
  showSparkles?: boolean;
  sparkleColor?: string;
}> = ({
  uid,
  glowColor,
  facetColor,
  lowerWingStops,
  borderAccent,
  showSparkles,
  sparkleColor,
}) => (
  <>
    {/* Subtle Diagonal Light Rays Across Upper Stadium */}
    <polygon points="8,98 118,12 152,12 8,136" fill={`url(#sheen-${uid})`} />
    <polygon points="48,142 184,12 204,12 68,158" fill={`url(#sheen-${uid})`} opacity="0.65" />

    {/* Curved Illuminated Stadium Bowl Tiers Behind Bust */}
    <g opacity="0.38">
      <path d="M 10 132 Q 110 112 210 132" fill="none" stroke={glowColor} strokeWidth="1.2" strokeOpacity="0.55" />
      <path d="M 10 148 Q 110 130 210 148" fill="none" stroke={glowColor} strokeWidth="1.4" strokeOpacity="0.62" />
      <path d="M 10 162 Q 110 148 210 162" fill="none" stroke="#000000" strokeWidth="4.2" strokeOpacity="0.34" />
      <path d="M 10 168 Q 110 155 210 168" fill="none" stroke={glowColor} strokeWidth="1.3" strokeOpacity="0.58" />
      <path d="M 10 182 Q 110 170 210 182" fill="none" stroke={glowColor} strokeWidth="1.1" strokeOpacity="0.45" />
    </g>

    {/* Upper-Right & Mid-Side Stadium Floodlight Banks */}
    <g opacity="0.90">
      <ellipse cx="192" cy="64" rx="24" ry="7.5" transform="rotate(-18 192 64)" fill={glowColor} opacity="0.38" />
      <circle cx="179" cy="69" r="2.2" fill="#FFFFFF" opacity="0.95" />
      <circle cx="187" cy="66" r="2.6" fill="#FFFFFF" opacity="0.98" />
      <circle cx="195" cy="63" r="2.4" fill="#FFFFFF" opacity="0.95" />
      <circle cx="202" cy="60.5" r="2.0" fill="#FFFFFF" opacity="0.88" />
      <ellipse cx="198" cy="116" rx="18" ry="5.5" transform="rotate(-12 198 116)" fill={glowColor} opacity="0.34" />
      <circle cx="191" cy="118" r="1.9" fill="#FFFFFF" opacity="0.88" />
      <circle cx="199" cy="116" r="2.1" fill="#FFFFFF" opacity="0.92" />
      <ellipse cx="22" cy="116" rx="18" ry="5.5" transform="rotate(14 22 116)" fill={glowColor} opacity="0.32" />
      <circle cx="19" cy="114" r="1.9" fill="#FFFFFF" opacity="0.88" />
      <circle cx="27" cy="117" r="1.8" fill="#FFFFFF" opacity="0.82" />
    </g>

    {/* Warm Spotlight Halo Behind Upper Bust & Collar */}
    <ellipse cx="110" cy="108" rx="76" ry="64" fill={glowColor} opacity="0.28" />

    {/* Seamless Dark Lower Typography Stage */}
    <path
      d="M 10 176 Q 110 192 210 176 L 210 320 L 10 320 Z"
      fill={`url(#lower-base-${uid})`}
    />

    {/* Dual Diagonal Metallic Chevron Slashes on Lower Left & Right (Exact New Sample Signature) */}
    <g>
      {/* Left Upper Diagonal Slash */}
      <polygon points="11,186 56,230 48,236 11,200" fill={`url(#wing-l-${uid})`} opacity="0.88" />
      <line x1="12" y1="187" x2="55" y2="230" stroke={lowerWingStops[0]} strokeWidth="1.9" strokeOpacity="0.95" />

      {/* Left Lower Diagonal Specular Ribbon */}
      <polygon points="11,246 58,298 43,314 11,276" fill={`url(#wing-l-${uid})`} opacity="0.84" />
      <line x1="12" y1="248" x2="56" y2="297" stroke={lowerWingStops[0]} strokeWidth="1.7" strokeOpacity="0.88" />
      <line x1="12" y1="274" x2="42" y2="310" stroke={borderAccent} strokeWidth="1.1" strokeOpacity="0.55" />

      {/* Right Upper Diagonal Slash */}
      <polygon points="209,186 164,230 172,236 209,200" fill={`url(#wing-r-${uid})`} opacity="0.88" />
      <line x1="208" y1="187" x2="165" y2="230" stroke={lowerWingStops[0]} strokeWidth="1.9" strokeOpacity="0.95" />

      {/* Right Lower Diagonal Specular Ribbon */}
      <polygon points="209,246 162,298 177,314 209,276" fill={`url(#wing-r-${uid})`} opacity="0.84" />
      <line x1="208" y1="248" x2="164" y2="297" stroke={lowerWingStops[0]} strokeWidth="1.7" strokeOpacity="0.88" />
      <line x1="208" y1="274" x2="178" y2="310" stroke={borderAccent} strokeWidth="1.1" strokeOpacity="0.55" />
    </g>

    {/* Subtle Top Inner Highlight */}
    <line x1="22" y1="13" x2="198" y2="13" stroke={facetColor} strokeOpacity="0.55" strokeWidth="1.2" />

    {/* Four-Point Star Sparkles for Gold / Elite / Legend / Special */}
    {showSparkles && sparkleColor && (
      <g fill={sparkleColor}>
        {[
          { x: 38, y: 74, s: 5.5, o: 0.85 },
          { x: 184, y: 86, s: 6.5, o: 0.9 },
          { x: 28, y: 162, s: 4.8, o: 0.78 },
          { x: 192, y: 166, s: 5.2, o: 0.82 },
        ].map((star, idx) => (
          <path
            key={`star-${idx}`}
            d={`M ${star.x} ${star.y - star.s} Q ${star.x} ${star.y} ${star.x + star.s} ${star.y} Q ${star.x} ${star.y} ${star.x} ${star.y + star.s} Q ${star.x} ${star.y} ${star.x - star.s} ${star.y} Q ${star.x} ${star.y} ${star.x} ${star.y - star.s} Z`}
            opacity={star.o}
          />
        ))}
      </g>
    )}
  </>
);

interface PlayerTradingCardProps {
  card: PlayerCard;
  /** NBA and NFL cards: the kit to draw in place of the soccer shirt. */
  kit?: CardKit;
  compact?: boolean;
  pitchSize?: boolean;
  cardAspect?: '5/7' | '5/6';
  highlightSwap?: boolean;
  highlightDiscardPick?: boolean;
  selectedForDiscard?: boolean;
  isSpecialMatch?: boolean;
  isTeammate?: boolean;
  pointsOverride?: number;
  artOverride?: ActionArtKey;
  onClick?: () => void;
  disabled?: boolean;
  actionHint?: string;
  leagueBadge?: string;
  disableInspect?: boolean;
  inspectActionLabel?: string;
  onInspectAction?: () => void;
  cardInnerStyle?: React.CSSProperties;
  /** Off-screen picker cells should not decode flag/portrait bytes on the critical path. */
  deferImages?: boolean;
}

/** Blue and red, as the two conferences use on their own logos */
const CONFERENCE_COLOURS = { EAST: '#1D4ED8', WEST: '#C8102E', AFC: '#C8102E', NFC: '#1D4ED8' } as const;

/** NBA and NFL cards: the player's conference on the right, below the position. */
const ConferenceBadge: React.FC<{
  conference: keyof typeof CONFERENCE_COLOURS;
  right: number;
  colour?: string;
}> = ({ conference, right, colour = CONFERENCE_COLOURS[conference] }) => {
  const width = conference.length === 4 ? 58 : 48;
  return (
    <g>
      <rect
        x={right - width}
        y="54"
        width={width}
        height="23"
        rx="6"
        fill={colour}
        stroke="#FFFFFF"
        strokeWidth="1.8"
      />
      <text
        x={right - width / 2}
        y="72"
        textAnchor="middle"
        fill="#FFFFFF"
        style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '18.5px' }}
      >
        {conference}
      </text>
    </g>
  );
};

/** Text whose size is already worked out from the design, so that long names stay inside the card. */
const FITTED_PARTS: readonly KitCardPart[] = ['firstName', 'name', 'club'];

/** One part of the card, put where the NBA or NFL design wants it. `cx` and `cy` stay in place when it is resized. */
const CardPart: React.FC<{
  part: KitCardPart;
  design?: KitCardDesign;
  cx: number;
  cy: number;
  children: React.ReactNode;
}> = ({ part, design, cx, cy, children }) => {
  const { x = 0, y = 0, size = 1, hidden = false } = design?.parts[part] ?? {};
  if (hidden) return null;
  const scale = FITTED_PARTS.includes(part) ? 1 : size;
  const moved = x !== 0 || y !== 0 || scale !== 1;
  return (
    <g
      data-card-part={design ? part : undefined}
      transform={moved ? `translate(${x + cx * (1 - scale)} ${y + cy * (1 - scale)}) scale(${scale})` : undefined}
    >
      {children}
    </g>
  );
};

/** The conference lines up with the position, until the design moves it: then it has one place on every rank. */
const getBadgeRight = (cornerX: number, design?: KitCardDesign) => (design?.parts.conference?.x ? 202 : cornerX);

/** The flag is an image over the drawing: 48 by 34.3 card units. */
function getFlagStyle(design?: KitCardDesign): React.CSSProperties | undefined {
  const { x = 0, y = 0, size = 1 } = design?.parts.flag ?? {};
  if (x === 0 && y === 0 && size === 1) return undefined;
  return { transform: `translate(${(x / 48) * 100}%, ${(y / 34.3) * 100}%) scale(${size})` };
}

const PlayerTradingCardInner: React.FC<PlayerTradingCardProps> = ({
  card,
  kit = card.kit,
  compact = false,
  pitchSize = false,
  cardAspect = '5/7',
  highlightSwap = false,
  highlightDiscardPick = false,
  selectedForDiscard = false,
  isSpecialMatch = false,
  isTeammate = false,
  pointsOverride,
  artOverride,
  onClick,
  disabled = false,
  actionHint,
  leagueBadge,
  disableInspect = false,
  inspectActionLabel,
  onInspectAction,
  cardInnerStyle,
  deferImages = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const [showInfo, setShowInfo] = useState(false);
  const { inspectMode } = useGameCanvas();
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  const displayPoints = pointsOverride ?? (isSpecialMatch ? 30 : card.points);
  const liteChrome = pitchSize || compact;
  const kitDesigns = useContext(KitCardDesignContext);
  const design = kit && kitDesigns[kit.shape];
  const rankSpec = getShieldTierSpec(card.points, card.tier);
  const spec = design ? { ...rankSpec, ...getKitColourOverrides(design.colours[rankSpec.key]) } : rankSpec;
  const artKey = resolveActionArtKey(card, card.points, artOverride);
  const roleLabel = resolveRoleLabel(card, artKey);
  const rawPos = (card.fc27Position || card.position).toUpperCase();
  const positionCode = rawPos === 'ATK' ? 'ATT' : rawPos;
  const shirtNumber = kit?.number ?? resolveShirtNumber(card);
  const shirtText = kit?.label ?? String(shirtNumber);
  const cornerX = spec.wideCorners ? 197 : 202;
  const badgeRight = getBadgeRight(cornerX, design);
  const canInspect = !disableInspect;
  const hasPrimaryClick = Boolean(onClick) && !disabled;
  const interactive = hasPrimaryClick || canInspect;

  const outerShadowClass = highlightDiscardPick
    ? 'shadow-[0_6px_28px_rgba(0,0,0,0.68)]'
    : isSpecialMatch
    ? 'shadow-[0_0_40px_rgba(251,191,36,0.95),0_0_12px_rgba(254,240,138,0.85),0_10px_36px_rgba(0,0,0,0.72)]'
    : selectedForDiscard
    ? 'shadow-[0_0_30px_rgba(251,113,133,0.92),0_8px_32px_rgba(0,0,0,0.68)]'
    : highlightSwap
    ? 'shadow-[0_0_32px_rgba(52,211,153,0.92),0_8px_32px_rgba(0,0,0,0.68)]'
    : isTeammate
    ? 'shadow-[0_0_20px_rgba(56,189,248,0.68),0_8px_28px_rgba(0,0,0,0.66)]'
    : spec.key === 'LEGEND'
    ? 'shadow-[0_0_30px_rgba(253,224,71,0.78),0_8px_32px_rgba(0,0,0,0.68)]'
    : 'shadow-[0_6px_28px_rgba(0,0,0,0.68)]';

  const footerLabel =
    highlightDiscardPick
      ? 'PICK CARD'
      : highlightSwap && actionHint
      ? 'SWAP'
      : isTeammate && !isSpecialMatch
      ? 'TEAMMATE'
      : leagueBadge
      ? leagueBadge.toUpperCase()
      : spec.key;

  const footerFill =
    highlightDiscardPick
      ? `url(#footer-${uid})`
      : highlightSwap && actionHint
      ? '#10B981'
      : isTeammate && !isSpecialMatch
      ? '#38BDF8'
      : `url(#footer-${uid})`;

  const footerTextFill =
    highlightDiscardPick
      ? spec.footerTextColor
      : highlightSwap && actionHint
      ? '#022C22'
      : isTeammate && !isSpecialMatch
      ? '#082F49'
      : spec.footerTextColor;

  // Spacious, ultra-legible lower typography sizing (unlocked by the bust fade-out!)
  const { firstLine: nameFirstLine, mainLine: nameMainLine } = splitCardDisplayName(card.name);
  const upperClub = card.club.trim().toUpperCase();
  const textSizes = getCardTextSizes(nameFirstLine, nameMainLine, upperClub, design);

  const tooltipText = kit?.label
    ? `${card.name} · ${spec.label} · ${positionCode} · ${card.club}${card.nationality && ` · ${card.nationality}`}`
    : `${card.name} (#${shirtNumber}) · ${spec.label} · OVR ${card.fifaRating} · ${roleLabel} (${positionCode}) · ${card.club} (${card.domesticLeague}) · ${card.nationality}`;

  const outerStrokeColor = highlightDiscardPick
    ? '#FDE047'
    : isSpecialMatch
    ? '#FDE047'
    : isTeammate
    ? '#38BDF8'
    : highlightSwap
    ? '#34D399'
    : selectedForDiscard
    ? '#FB7185'
    : spec.outerStroke;

  const cricketPlayer = getCricketPlayer(card);
  const cricketPlate: CricketCardPlate | undefined = highlightDiscardPick
    ? { label: 'PICK CARD', fill: '#FDE047', color: '#271102' }
    : highlightSwap && actionHint
    ? { label: 'SWAP', fill: '#10B981', color: '#022C22' }
    : isTeammate && !isSpecialMatch
    ? { label: 'TEAMMATE', fill: '#38BDF8', color: '#082F49' }
    : undefined;
  const isHighlighted =
    highlightDiscardPick || isSpecialMatch || isTeammate || highlightSwap || selectedForDiscard;

  const cardInner = (
    <div
      title={cricketPlayer ? undefined : tooltipText}
      style={cardInnerStyle}
      className={`relative w-full ${
        cardAspect === '5/6' ? 'aspect-[5/6]' : 'aspect-[5/7]'
      } select-none transition-transform duration-150 ease-out sb-card-shape ${outerShadowClass} ${
        highlightSwap || selectedForDiscard ? '-translate-y-1' : ''
      } ${interactive ? 'hover:-translate-y-1.5 cursor-pointer' : ''}`}
    >
      {/* Radiant Golden Backlight Behind Special Player Card */}
      {isSpecialMatch && !highlightDiscardPick && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2 z-0 rounded-2xl bg-gradient-to-tr from-amber-500/80 via-yellow-300/95 to-orange-400/80 blur-md opacity-90"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-[3px] z-0 rounded-xl bg-amber-300/60 blur-[3px]"
          />
        </>
      )}

      {/* Crimson Selection Glow When Card Selected for Discard */}
      {selectedForDiscard && !highlightDiscardPick && !isSpecialMatch && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1.5 z-0 rounded-xl bg-gradient-to-tr from-rose-500/80 via-pink-400/85 to-rose-400/80 blur-[4px] opacity-90"
        />
      )}

      {/* Sky-Blue Rim Highlight Behind Club Teammate Card */}
      {isTeammate && !isSpecialMatch && !highlightDiscardPick && !selectedForDiscard && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[2.5px] z-0 rounded-xl bg-sky-400/55 blur-[2px]"
        />
      )}

      {/* Emerald Swap Target Backlight */}
      {highlightSwap && !isSpecialMatch && !highlightDiscardPick && !selectedForDiscard && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1.5 z-0 rounded-xl bg-gradient-to-tr from-emerald-500/80 via-teal-300/90 to-emerald-400/80 blur-[4px] opacity-95"
        />
      )}

      {/* Subtle Golden Halo for Legend Cards */}
      {spec.key === 'LEGEND' &&
        !highlightDiscardPick &&
        !isSpecialMatch &&
        !isTeammate &&
        !highlightSwap &&
        !selectedForDiscard && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-1 z-0 rounded-xl bg-gradient-to-tr from-amber-400/55 via-yellow-200/60 to-amber-300/55 blur-[4px] opacity-80"
          />
        )}

      {cricketPlayer ? (
        <div className="relative z-10">
          <CricketTradingCard
            player={cricketPlayer}
            plate={cricketPlate}
            highlight={isHighlighted ? outerStrokeColor : undefined}
          />
        </div>
      ) : (
        <>
          {/* Precision Vector Championship Bust-Fade Trading Card */}
          <svg
            viewBox="0 0 220 330"
            preserveAspectRatio="none"
            className="relative z-10 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              {/* Outer Double-Bevel Metallic Frame Gradient */}
              <linearGradient id={`outer-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={spec.outerStops[0]} />
                <stop offset="35%" stopColor={spec.outerStops[1]} />
                <stop offset="68%" stopColor={spec.outerStops[0]} />
                <stop offset="100%" stopColor={spec.outerStops[2]} />
              </linearGradient>

              {/* Interior Illuminated Stadium Gradient */}
              <linearGradient id={`interior-${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
                <stop offset="0%" stopColor={spec.interiorStops[0]} />
                <stop offset="56%" stopColor={spec.interiorStops[1]} />
                <stop offset="100%" stopColor={spec.interiorStops[2]} />
              </linearGradient>

              {/* Lower Typography Field Gradient */}
              <linearGradient id={`lower-base-${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
                <stop offset="0%" stopColor={spec.lowerBaseStops[0]} stopOpacity="0.68" />
                <stop offset="32%" stopColor={spec.lowerBaseStops[1]} stopOpacity="0.93" />
                <stop offset="100%" stopColor={spec.lowerBaseStops[1]} stopOpacity="0.99" />
              </linearGradient>

              {/* Atmospheric Mist Feather Below Bust Fade */}
              <radialGradient id={`bust-mist-${uid}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={spec.mistColor} stopOpacity="0.82" />
                <stop offset="60%" stopColor={spec.mistColor} stopOpacity="0.34" />
                <stop offset="100%" stopColor={spec.mistColor} stopOpacity="0" />
              </radialGradient>

              {/* Left & Right Diagonal Metallic Chevron Gradients */}
              <linearGradient id={`wing-l-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={spec.lowerWingStops[0]} />
                <stop offset="100%" stopColor={spec.lowerWingStops[1]} />
              </linearGradient>
              <linearGradient id={`wing-r-${uid}`} x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor={spec.lowerWingStops[0]} />
                <stop offset="100%" stopColor={spec.lowerWingStops[1]} />
              </linearGradient>

              {/* Bottom Beveled Trapezoid Plate Gradient */}
              <linearGradient id={`footer-${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
                <stop offset="0%" stopColor={spec.footerStops[0]} />
                <stop offset="100%" stopColor={spec.footerStops[1]} />
              </linearGradient>

              {/* Glowing Tapered Horizontal Divider Bar Gradient */}
              <linearGradient id={`divider-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={spec.dividerColor} stopOpacity="0.25" />
                <stop offset="22%" stopColor={spec.dividerColor} stopOpacity="0.95" />
                <stop offset="50%" stopColor="#FFFFFF" stopOpacity="1" />
                <stop offset="78%" stopColor={spec.dividerColor} stopOpacity="0.95" />
                <stop offset="100%" stopColor={spec.dividerColor} stopOpacity="0.25" />
              </linearGradient>

              {/* Diagonal Metallic Sheen */}
              <linearGradient id={`sheen-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={spec.facetHighlightColor} stopOpacity="0" />
                <stop offset="48%" stopColor={spec.facetHighlightColor} stopOpacity={spec.facetHighlightOpacity} />
                <stop offset="100%" stopColor={spec.facetHighlightColor} stopOpacity="0" />
              </linearGradient>

              {/* Studio Jersey Fabric Gradient */}
              <linearGradient id={`jersey-${uid}`} x1="20%" y1="4%" x2="84%" y2="96%">
                <stop offset="0%" stopColor={spec.jerseyStops[0]} />
                <stop offset="52%" stopColor={spec.jerseyStops[1]} />
                <stop offset="100%" stopColor={spec.jerseyStops[2]} />
              </linearGradient>

              {/* Jersey Chest Specular Lighting */}
              <radialGradient id={`jersey-gloss-${uid}`} cx="46%" cy="28%" r="56%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
                <stop offset="58%" stopColor="#FFFFFF" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
              </radialGradient>

              {/* Jersey Cylindrical Depth Shading */}
              <linearGradient id={`jersey-depth-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#000000" stopOpacity="0.30" />
                <stop offset="20%" stopColor="#000000" stopOpacity="0.04" />
                <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.10" />
                <stop offset="80%" stopColor="#000000" stopOpacity="0.05" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0.34" />
              </linearGradient>

              {/* Fine Woven Athletic Jersey Knit Micro-Texture */}
              <pattern id={`knit-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse">
                <path d="M 0 3 L 3 0 L 6 3 L 3 6 Z" fill="none" stroke="#FFFFFF" strokeOpacity="0.11" strokeWidth="0.6" />
              </pattern>

              {/* Smooth Bust Bottom Fade-Out Mask (Dissolves lower torso cleanly well above nameplate) */}
              <linearGradient id={`bust-fade-grad-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
                <stop offset="58%" stopColor="#FFFFFF" stopOpacity="1" />
                <stop offset="76%" stopColor="#FFFFFF" stopOpacity="0.4" />
                <stop offset="92%" stopColor="#FFFFFF" stopOpacity="0" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
              <mask id={`bust-fade-mask-${uid}`} maskUnits="userSpaceOnUse" x="10" y="56" width="200" height="122">
                <rect x="10" y="56" width="200" height="122" fill={`url(#bust-fade-grad-${uid})`} />
              </mask>

              <clipPath id={`clip-inner-${uid}`}>
                <rect x="12" y="12" width="196" height="306" rx="11.5" />
              </clipPath>

              <clipPath id={`clip-jersey-${uid}`}>
                <path d={BUST_JERSEY_PATH} />
              </clipPath>
            </defs>

            {/* Outer Metallic Rounded Frame */}
            <rect
              x="2"
              y="2"
              width="216"
              height="326"
              rx="18"
              fill={`url(#outer-${uid})`}
              stroke={outerStrokeColor}
              strokeWidth={
                highlightDiscardPick || isSpecialMatch || isTeammate || highlightSwap || selectedForDiscard
                  ? '3.2'
                  : '1.8'
              }
            />

            {/* Recessed Dark Metallic Bevel Channel */}
            <rect
              x="7.5"
              y="7.5"
              width="205"
              height="315"
              rx="14"
              fill="none"
              stroke={spec.grooveColor}
              strokeWidth="2.8"
              strokeOpacity="0.88"
            />

            {/* Interior Clipped Illuminated Stadium Card Face */}
            <g clipPath={`url(#clip-inner-${uid})`}>
              <rect x="10" y="10" width="200" height="310" fill={`url(#interior-${uid})`} />

              <StadiumBustBackdrop
                uid={uid}
                glowColor={spec.stadiumGlowColor}
                facetColor={spec.facetHighlightColor}
                lowerWingStops={spec.lowerWingStops}
                borderAccent={spec.innerBorderStroke}
                showSparkles={compact ? false : spec.showSparkles}
                sparkleColor={spec.sparkleColor}
              />
            </g>

            {/* Crisp Inner Metallic Rim */}
            <rect
              x="12"
              y="12"
              width="196"
              height="306"
              rx="11.5"
              fill="none"
              stroke={spec.innerBorderStroke}
              strokeWidth="1.6"
              strokeOpacity="0.92"
            />

            {/* Outer Edge Specular Frame Highlights */}
            <line x1="4.5" y1="36" x2="4.5" y2="128" stroke="#FFFFFF" strokeOpacity="0.58" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="215.5" y1="184" x2="215.5" y2="286" stroke="#FFFFFF" strokeOpacity="0.48" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="56" y1="4.5" x2="164" y2="4.5" stroke="#FFFFFF" strokeOpacity="0.52" strokeWidth="1.3" strokeLinecap="round" />

            {/* Legend Floating Golden Crown Above Collar */}
            {spec.showCrownAndFiligree && (
              <CardPart part="crown" design={design} cx={110} cy={48}>
                <g transform="translate(110, 48) scale(0.95)">
                  <path
                    d="M -13 6 L -16 -5 L -6 1 L 0 -8 L 6 1 L 16 -5 L 13 6 Z"
                    fill="#F5C542"
                    stroke="#FAF43C"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                  <rect x="-12.5" y="6" width="25" height="2.6" rx="1" fill="#D49B1A" stroke="#784A04" strokeWidth="0.8" />
                  <circle cx="-16" cy="-6.2" r="1.6" fill="#FEF08A" />
                  <circle cx="0" cy="-9.5" r="2.0" fill="#FEF08A" />
                  <circle cx="16" cy="-6.2" r="1.6" fill="#FEF08A" />
                </g>
              </CardPart>
            )}

            {/* Zoomed-In Chest/Shoulder Bust Jersey with Smooth Bottom Fade-Out */}
            <CardPart part="jersey" design={design} cx={110} cy={122}>
              <g mask={`url(#bust-fade-mask-${uid})`}>
                {kit ? (
                  <KitJersey shape={kit.shape} uid={uid} cloth={`url(#jersey-${uid})`} trim={spec.jerseyCollarTrim} piping={spec.jerseyCollarPiping} neck={spec.jerseyInnerNeck} />
                ) : (
                  <>
                    {!liteChrome && <JerseyShadow />}
                    {/* Dark Inner Collar Opening */}
                    <path d="M 82 69 Q 110 62 138 69 L 110 96 Z" fill={spec.jerseyInnerNeck} />

                    {/* Main Bust Jersey Base */}
                    <path d={BUST_JERSEY_PATH} fill={`url(#jersey-${uid})`} />

                    {/* Clipped Knit Texture, Diagonal Athletic Stripes, Cuffs & Fabric Shading */}
                    <g clipPath={`url(#clip-jersey-${uid})`}>
                      <rect x="14" y="64" width="192" height="126" fill={`url(#knit-${uid})`} />

                      {/* Diagonal Tonal Athletic Fabric Stripes */}
                      <g fill={spec.jerseyStripeColor} opacity="0.34">
                        <polygon points="8,162 152,44 170,44 8,180" />
                        <polygon points="44,196 196,68 214,68 62,196" />
                        <polygon points="98,196 214,100 228,100 116,196" />
                      </g>

                      {/* Raglan Shoulder Contour Panels */}
                      {spec.jerseySidePanel && (
                        <>
                          <path d="M 16 80 L 66 78 Q 58 112 64 160 L 16 160 Z" fill={spec.jerseySidePanel} opacity="0.26" />
                          <path d="M 204 80 L 154 78 Q 162 112 156 160 L 204 160 Z" fill={spec.jerseySidePanel} opacity="0.26" />
                        </>
                      )}

                      {/* Elite Shoulder Athletic Stripes */}
                      {spec.jerseyShoulderStripes && (
                        <g stroke={spec.jerseyShoulderStripes} strokeWidth="2.3" strokeLinecap="round" opacity="0.84">
                          <line x1="76" y1="74" x2="36" y2="96" />
                          <line x1="78" y1="79" x2="38" y2="101" />
                          <line x1="144" y1="74" x2="184" y2="96" />
                          <line x1="142" y1="79" x2="182" y2="101" />
                        </g>
                      )}

                      {/* Legend Baroque Golden Filigree Swirls */}
                      {spec.showCrownAndFiligree && spec.filigreeColor && (
                        <g fill="none" stroke={spec.filigreeColor} strokeLinecap="round" opacity="0.60">
                          <path d="M 84 92 C 64 88 48 100 46 116 C 44 128 58 132 65 122" strokeWidth="2.0" />
                          <path d="M 136 92 C 156 88 172 100 174 116 C 176 128 162 132 155 122" strokeWidth="2.0" />
                        </g>
                      )}

                      {/* Contrast Sleeve Cuffs + Crisp Inner Piping */}
                      <path d="M 14 136 L 54 152 L 49 165 L 10 149 Z" fill={spec.jerseyCuffTrim} />
                      <path d="M 17 135 L 54 150" fill="none" stroke={spec.jerseyCollarPiping} strokeWidth="1.3" opacity="0.88" />
                      <path d="M 206 136 L 166 152 L 171 165 L 210 149 Z" fill={spec.jerseyCuffTrim} />
                      <path d="M 203 135 L 166 150" fill="none" stroke={spec.jerseyCollarPiping} strokeWidth="1.3" opacity="0.88" />

                      {/* 3D Specular & Lateral Fabric Shading */}
                      <rect x="14" y="64" width="192" height="126" fill={`url(#jersey-gloss-${uid})`} />
                      <rect x="14" y="64" width="192" height="126" fill={`url(#jersey-depth-${uid})`} />

                      {/* Athletic Raglan Seams & Underarm Fabric Drape Creases */}
                      <path
                        d="M 48 82 Q 64 108 60 136 M 172 82 Q 156 108 160 136"
                        fill="none"
                        stroke="#000000"
                        strokeOpacity="0.22"
                        strokeWidth="1.4"
                      />
                      <path
                        d="M 62 134 Q 78 144 83 160 M 158 134 Q 142 144 137 160"
                        fill="none"
                        stroke="#000000"
                        strokeOpacity="0.26"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    </g>

                    {/* Crisp Outer Upper Jersey Contour Rim */}
                    <path d={BUST_JERSEY_PATH} fill="none" stroke="#000000" strokeOpacity="0.36" strokeWidth="1.2" />

                    {/* Bold Ribbed V-Neck Collar with Crisp Inner Piping */}
                    <path
                      d="M 81 68 Q 95 86 110 97 Q 125 86 139 68"
                      fill="none"
                      stroke={spec.jerseyCollarTrim}
                      strokeWidth="6.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M 84 68 Q 97 84 110 94 Q 123 84 136 68"
                      fill="none"
                      stroke={spec.jerseyCollarPiping}
                      strokeOpacity="0.90"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                    />
                  </>
                )}
              </g>
            </CardPart>

            {/* Bold Heat-Pressed Chest Number (Outside the Fade) */}
            <CardPart part="number" design={design} cx={110} cy={137}>
              <text
                x="110"
                y={spec.jerseyNumberY ?? 153}
                textAnchor="middle"
                fill={spec.jerseyNumberFill}
                stroke={spec.jerseyNumberStroke}
                strokeWidth="5.6"
                paintOrder="stroke fill"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 900,
                  fontSize: shirtText.length >= 3 ? '40px' : shirtText.length === 2 ? '52px' : '64px',
                  letterSpacing: '-0.03em',
                }}
              >
                {shirtText}
              </text>
            </CardPart>

            {/* Soft Atmospheric Mist Blend Over Bottom Bust Fade */}
            <ellipse cx="110" cy="168" rx="82" ry="13" fill={`url(#bust-mist-${uid})`} />

            {/* Top-Right Clean Bold Position */}
            <CardPart part="position" design={design} cx={cornerX} cy={38}>
              <g style={liteChrome ? undefined : TEXT_SHADOW}>
                <text
                  x={cornerX}
                  y="47.5"
                  textAnchor="end"
                  fill={spec.posColor}
                  // Small cards have no text shadow; gold on gold needs an edge to stay readable.
                  stroke={liteChrome && spec.key === 'LEGEND' ? spec.footerTextColor : undefined}
                  strokeWidth="3"
                  strokeOpacity="0.6"
                  paintOrder="stroke fill"
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontWeight: 900,
                    fontSize: positionCode.length >= 5 ? '22px' : positionCode.length >= 3 ? '25px' : '27.5px',
                    letterSpacing: '-0.01em',
                  }}
                >
                  {positionCode}
                </text>
              </g>
            </CardPart>
            {kit?.conference && (
              <CardPart part="conference" design={design} cx={badgeRight} cy={65.5}>
                <ConferenceBadge conference={kit.conference} right={badgeRight} colour={design?.conferences[kit.conference]} />
              </CardPart>
            )}

            {/* Spacious, Ultra-Legible Player Name Above Glowing Divider */}
            <g style={liteChrome ? undefined : TEXT_SHADOW}>
              {nameFirstLine ? (
                <>
                  <CardPart part="firstName" design={design} cx={110} cy={200}>
                    <text
                      x="110"
                      y="207"
                      textAnchor="middle"
                      fill={spec.nameColor}
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontWeight: 800,
                        fontSize: `${textSizes.first}px`,
                        letterSpacing: '0.05em',
                      }}
                    >
                      {nameFirstLine}
                    </text>
                  </CardPart>
                  <CardPart part="name" design={design} cx={110} cy={227}>
                    <text
                      x="110"
                      y="239"
                      textAnchor="middle"
                      fill={spec.nameColor}
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontWeight: 900,
                        fontSize: `${textSizes.main}px`,
                        letterSpacing: '0.01em',
                      }}
                    >
                      {nameMainLine}
                    </text>
                  </CardPart>
                </>
              ) : (
                <CardPart part="name" design={design} cx={110} cy={218}>
                  <text
                    x="110"
                    y="229"
                    textAnchor="middle"
                    fill={spec.nameColor}
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontWeight: 900,
                      fontSize: `${textSizes.main}px`,
                      letterSpacing: '0.01em',
                    }}
                  >
                    {nameMainLine}
                  </text>
                </CardPart>
              )}
            </g>

            {/* Glowing Tapered Metallic Horizontal Divider Bar */}
            <CardPart part="line" design={design} cx={110} cy={250.4}>
              <rect x="36" y="249" width="148" height="2.8" rx="1.4" fill={`url(#divider-${uid})`} />
            </CardPart>

            {/* Bold Uppercase Club Name */}
            <CardPart part="club" design={design} cx={110} cy={267}>
              <text
                x="110"
                y="273"
                textAnchor="middle"
                fill={spec.clubColor}
                style={{
                  ...(liteChrome ? undefined : TEXT_SHADOW),
                  fontFamily: 'var(--font-display)',
                  fontWeight: 800,
                  fontSize: `${textSizes.club}px`,
                  letterSpacing: '0.04em',
                }}
              >
                {upperClub}
              </text>
            </CardPart>

            {/* Iconic Bottom Beveled Metallic Trapezoid Plate + Flanking Shoulder Brackets */}
            <CardPart part="plate" design={design} cx={110} cy={309}>
              <g>
                <path
                  d={FOOTER_LEFT_BRACKET_PATH}
                  fill={spec.footerBracketColor}
                  stroke={spec.footerBorderColor}
                  strokeOpacity="0.65"
                  strokeWidth="1"
                />
                <path
                  d={FOOTER_RIGHT_BRACKET_PATH}
                  fill={spec.footerBracketColor}
                  stroke={spec.footerBorderColor}
                  strokeOpacity="0.65"
                  strokeWidth="1"
                />
                <path
                  d={FOOTER_TRAPEZOID_PATH}
                  fill={footerFill}
                  stroke={spec.footerBorderColor}
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <line x1="56" y1="298.4" x2="164" y2="298.4" stroke="#FFFFFF" strokeOpacity="0.72" strokeWidth="1.1" />
                <text
                  x="110"
                  y="310.5"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={footerTextFill}
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontWeight: 900,
                    fontSize: footerLabel.length > 9 ? '12.5px' : '14.5px',
                    letterSpacing: '0.05em',
                  }}
                >
                  {footerLabel}
                </text>
              </g>
            </CardPart>
          </svg>

          {/* Top-Left Crisp National Flag */}
          {card.nationality && !design?.parts.flag?.hidden && (
            <div data-card-part={design && 'flag'} style={getFlagStyle(design)} className={`absolute ${spec.wideCorners ? 'left-[10.6%]' : 'left-[8.2%]'} top-[6%] w-[21.8%] aspect-[3/2] z-20 rounded-[2px] overflow-hidden shadow-[0_3px_8px_rgba(0,0,0,0.58)] flex items-center pointer-events-none`}>
              <CountryFlag
                nationality={card.nationality}
                size={pitchSize ? 'sm' : compact ? 'sm' : 'md'}
                className="!w-full !h-full"
                loading={compact || deferImages ? 'lazy' : undefined}
                decoding={compact || deferImages ? 'async' : undefined}
              />
            </div>
          )}
        </>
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

  const resolvedInspectActionLabel =
    inspectActionLabel ??
    (hasPrimaryClick ? (highlightSwap ? 'Swap Into Slot' : 'Select Card') : undefined);
  const resolvedInspectAction = onInspectAction ?? (hasPrimaryClick ? onClick : undefined);

  const popup =
    showInfo && canInspect ? (
      <PlayerInfoPopup
        card={card}
        displayPoints={displayPoints}
        tierKey={spec.key}
        tierLabel={spec.label}
        roleLabel={roleLabel}
        shirtNumber={shirtNumber}
        isSpecialMatch={isSpecialMatch}
        isTeammate={isTeammate}
        actionLabel={resolvedInspectActionLabel}
        onAction={resolvedInspectAction}
        onClose={() => setShowInfo(false)}
        cardPreview={
          <PlayerTradingCard
            card={card}
            compact
            isSpecialMatch={isSpecialMatch}
            isTeammate={isTeammate}
            pointsOverride={pointsOverride}
            artOverride={artOverride}
            leagueBadge={leagueBadge}
            disableInspect
          />
        }
      />
    ) : null;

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
          className={`w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-xl ${
            cardInnerStyle ? 'flex justify-center' : ''
          }`}
        >
          {cardInner}
        </button>
        {popup}
      </>
    );
  }

  return cardInner;
};

export const PlayerTradingCard = React.memo(PlayerTradingCardInner);

interface PositionDeckStackProps {
  position: Position;
  remaining: number;
  disabled: boolean;
  compact?: boolean;
  onDraw: () => void;
}

export const PositionDeckStack: React.FC<PositionDeckStackProps> = ({
  position,
  remaining,
  disabled,
  onDraw,
}) => {
  const canDraw = !disabled && remaining > 0;
  const displayPos = usePositionLabel()(position);
  return (
    <DeckCardBack
      variant={position}
      count={remaining}
      stackDepth
      interactive={canDraw}
      disabled={disabled}
      dimmed={disabled}
      glow={canDraw}
      footerText={remaining === 0 ? 'EMPTY' : canDraw ? 'DRAW' : 'DECK'}
      tooltip={
        remaining === 0
          ? `${displayPos} deck is empty — drawing ends the match`
          : canDraw
          ? `Draw a face-down ${displayPos} card (${remaining} left)`
          : `${displayPos} deck (${remaining} cards left)`
      }
      onClick={onDraw}
    />
  );
};

interface SpecialHeroCardProps {
  card: PlayerCard;
  /** NBA and NFL cards: the kit to draw in place of the soccer shirt. */
  kit?: CardKit;
  onClick?: () => void;
  fireGlow?: boolean;
  interactive?: boolean;
}

/**
 * Radiant Special Hot Player Card using the bust fade-out championship card design,
 * with optional blazing Fire Glow aura for the Hot Player showcase.
 */
const SpecialHeroCardInner: React.FC<SpecialHeroCardProps> = ({
  card,
  kit = card.kit,
  onClick,
  fireGlow = false,
  interactive = true,
}) => {
  const uid = useId().replace(/:/g, '');
  const kitDesigns = useContext(KitCardDesignContext);
  const design = kit && kitDesigns[kit.shape];
  const rawPos = (card.fc27Position || card.position).toUpperCase();
  const positionCode = rawPos === 'ATK' ? 'ATT' : rawPos;
  const shirtNumber = kit?.number ?? resolveShirtNumber(card);
  const shirtText = kit?.label ?? String(shirtNumber);
  const { firstLine: nameFirstLine, mainLine: nameMainLine } = splitCardDisplayName(card.name);
  const upperClub = card.club.trim().toUpperCase();
  const textSizes = getCardTextSizes(nameFirstLine, nameMainLine, upperClub, design);

  const cricketPlayer = getCricketPlayer(card);
  const badgeRight = getBadgeRight(197, design);
  const look = getKitColourOverrides(design?.colours.HOT);

  const WrapperTag: 'button' | 'div' = interactive ? 'button' : 'div';
  const wrapperProps = interactive
    ? {
        type: 'button' as const,
        onClick,
        title: `Hot Player: ${card.name} (${cricketPlayer || kit?.label ? '' : `#${shirtNumber} · `}${getHotTeammateGroupLabel(card)}) · Click for Hot Player & Rules`,
      }
    : {};

  return (
    <WrapperTag
      {...wrapperProps}
      style={
        fireGlow
          ? {
              boxShadow:
                '0 0 22px rgba(249,115,22,0.85), 0 0 42px rgba(220,38,38,0.65), 0 0 10px rgba(253,224,71,0.85)',
            }
          : {
              boxShadow:
                '0 0 20px rgba(168,85,247,0.75), 0 0 9px rgba(251,191,36,0.7)',
            }
      }
      className={`sb-special-hero group relative w-full aspect-[5/7] select-none rounded-xl ${
        interactive
          ? 'cursor-pointer transition-transform duration-150 hover:-translate-y-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300'
          : ''
      }`}
    >
      {fireGlow ? (
        <>
          {/* Outer Blazing Crimson-Orange Fire Halo */}
          <div
            aria-hidden="true"
            className="sb-hot-fire-glow pointer-events-none absolute -inset-3 z-0 rounded-2xl bg-[radial-gradient(ellipse_at_50%_60%,rgba(251,146,60,0.92)_0%,rgba(239,68,68,0.82)_48%,rgba(185,28,28,0)_80%)] blur-md"
          />
          {/* Inner Molten Gold Flame Rim */}
          <div
            aria-hidden="true"
            className="sb-hot-fire-ring pointer-events-none absolute -inset-[4px] z-0 rounded-[14px] bg-gradient-to-t from-red-600 via-orange-400 to-yellow-300 opacity-90 blur-[2.5px]"
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-2 z-0 rounded-2xl bg-gradient-to-tr from-violet-600/85 via-amber-400/80 to-fuchsia-500/85 blur-md opacity-90 group-hover:opacity-100 transition-opacity"
        />
      )}

      {cricketPlayer ? (
        <div className="relative z-10">
          <CricketTradingCard player={cricketPlayer} highlight="#FEF08A" hot />
        </div>
      ) : (
        <>
          {/* Precision Vector Championship Special Bust-Fade Card */}
          <svg
            viewBox="0 0 220 330"
            preserveAspectRatio="none"
            className="relative z-10 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`sp-outer-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={look.outerStops?.[0] ?? '#FEF08A'} />
                <stop offset="38%" stopColor={look.outerStops?.[1] ?? '#C084FC'} />
                <stop offset="70%" stopColor={look.outerStops?.[0] ?? '#FDE047'} />
                <stop offset="100%" stopColor={look.outerStops?.[2] ?? '#7E22CE'} />
              </linearGradient>

              <linearGradient id={`sp-interior-${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
                <stop offset="0%" stopColor={look.interiorStops?.[0] ?? '#7C3AED'} />
                <stop offset="56%" stopColor={look.interiorStops?.[1] ?? '#3B0764'} />
                <stop offset="100%" stopColor={look.interiorStops?.[2] ?? '#140328'} />
              </linearGradient>

              <linearGradient id={`lower-base-${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
                <stop offset="0%" stopColor={look.lowerBaseStops?.[0] ?? '#3B0764'} stopOpacity="0.68" />
                <stop offset="32%" stopColor={look.lowerBaseStops?.[1] ?? '#140328'} stopOpacity="0.93" />
                <stop offset="100%" stopColor={look.lowerBaseStops?.[1] ?? '#0C021A'} stopOpacity="0.99" />
              </linearGradient>

              <radialGradient id={`sp-mist-${uid}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={look.mistColor ?? '#4C1D95'} stopOpacity="0.82" />
                <stop offset="60%" stopColor={look.mistColor ?? '#4C1D95'} stopOpacity="0.34" />
                <stop offset="100%" stopColor={look.mistColor ?? '#4C1D95'} stopOpacity="0" />
              </radialGradient>

              <linearGradient id={`wing-l-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={look.lowerWingStops?.[0] ?? '#FDE047'} />
                <stop offset="100%" stopColor={look.lowerWingStops?.[1] ?? '#9333EA'} />
              </linearGradient>
              <linearGradient id={`wing-r-${uid}`} x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor={look.lowerWingStops?.[0] ?? '#FDE047'} />
                <stop offset="100%" stopColor={look.lowerWingStops?.[1] ?? '#9333EA'} />
              </linearGradient>

              <linearGradient id={`sheen-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FEF08A" stopOpacity="0" />
                <stop offset="50%" stopColor="#FEF08A" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#FEF08A" stopOpacity="0" />
              </linearGradient>

              <linearGradient id={`sp-jersey-${uid}`} x1="18%" y1="4%" x2="86%" y2="96%">
                <stop offset="0%" stopColor={look.jerseyStops?.[0] ?? '#FEF08A'} />
                <stop offset="36%" stopColor={look.jerseyStops?.[1] ?? '#F97316'} />
                <stop offset="78%" stopColor={look.jerseyStops?.[1] ?? '#DC2626'} />
                <stop offset="100%" stopColor={look.jerseyStops?.[2] ?? '#7F1D1D'} />
              </linearGradient>

              <radialGradient id={`sp-jgloss-${uid}`} cx="46%" cy="28%" r="56%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.38" />
                <stop offset="58%" stopColor="#FFFFFF" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
              </radialGradient>

              <pattern id={`sp-knit-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse">
                <path d="M 0 3 L 3 0 L 6 3 L 3 6 Z" fill="none" stroke="#FFFFFF" strokeOpacity="0.12" strokeWidth="0.6" />
              </pattern>

              <linearGradient id={`sp-bust-fade-grad-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
                <stop offset="68%" stopColor="#FFFFFF" stopOpacity="1" />
                <stop offset="84%" stopColor="#FFFFFF" stopOpacity="0.45" />
                <stop offset="96%" stopColor="#FFFFFF" stopOpacity="0" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
              <mask id={`sp-bust-fade-mask-${uid}`} maskUnits="userSpaceOnUse" x="10" y="60" width="200" height="130">
                <rect x="10" y="60" width="200" height="130" fill={`url(#sp-bust-fade-grad-${uid})`} />
              </mask>

              <linearGradient id={`sp-footer-${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
                <stop offset="0%" stopColor={look.footerStops?.[0] ?? '#FEF08A'} />
                <stop offset="100%" stopColor={look.footerStops?.[1] ?? '#F59E0B'} />
              </linearGradient>

              <linearGradient id={`sp-divider-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={look.dividerColor ?? '#FACC15'} stopOpacity="0.25" />
                <stop offset="22%" stopColor={look.dividerColor ?? '#FDE047'} stopOpacity="0.95" />
                <stop offset="50%" stopColor="#FFFFFF" stopOpacity="1" />
                <stop offset="78%" stopColor={look.dividerColor ?? '#FDE047'} stopOpacity="0.95" />
                <stop offset="100%" stopColor={look.dividerColor ?? '#FACC15'} stopOpacity="0.25" />
              </linearGradient>

              <clipPath id={`sp-clip-inner-${uid}`}>
                <rect x="12" y="12" width="196" height="306" rx="11.5" />
              </clipPath>

              <clipPath id={`sp-clip-jersey-${uid}`}>
                <path d={BUST_JERSEY_PATH} />
              </clipPath>
            </defs>

            {/* Outer Rounded Metallic Frame */}
            <rect
              x="2"
              y="2"
              width="216"
              height="326"
              rx="18"
              fill={`url(#sp-outer-${uid})`}
              stroke={look.outerStroke ?? '#FEF08A'}
              strokeWidth="2.2"
            />

            {/* Recessed Dark Metallic Channel */}
            <rect
              x="7.5"
              y="7.5"
              width="205"
              height="315"
              rx="14"
              fill="none"
              stroke={look.grooveColor ?? '#260544'}
              strokeWidth="2.8"
              strokeOpacity="0.88"
            />

            {/* Interior Illuminated Stadium Face */}
            <g clipPath={`url(#sp-clip-inner-${uid})`}>
              <rect x="10" y="10" width="200" height="310" fill={`url(#sp-interior-${uid})`} />
              <StadiumBustBackdrop
                uid={uid}
                glowColor="#FEF08A"
                facetColor="#FEF9C3"
                lowerWingStops={look.lowerWingStops ?? ['#FDE047', '#9333EA']}
                borderAccent={look.innerBorderStroke ?? '#FDE047'}
                showSparkles
                sparkleColor="#FEF9C3"
              />
            </g>

            {/* Crisp Inner Metallic Rim */}
            <rect
              x="12"
              y="12"
              width="196"
              height="306"
              rx="11.5"
              fill="none"
              stroke={look.innerBorderStroke ?? '#FDE047'}
              strokeWidth="1.6"
              strokeOpacity="0.92"
            />

            {/* Edge Specular Frame Highlights */}
            <line x1="4.5" y1="36" x2="4.5" y2="128" stroke="#FFFFFF" strokeOpacity="0.62" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="215.5" y1="184" x2="215.5" y2="286" stroke="#FFFFFF" strokeOpacity="0.52" strokeWidth="1.4" strokeLinecap="round" />

            {/* Zoomed-In Special Hot Player Bust Jersey with Smooth Bottom Fade-Out */}
            <CardPart part="jersey" design={design} cx={110} cy={122}>
              <g mask={`url(#sp-bust-fade-mask-${uid})`}>
                {kit ? (
                  <KitJersey shape={kit.shape} uid={uid} cloth={`url(#sp-jersey-${uid})`} trim={look.jerseyCollarTrim ?? '#1E0536'} piping={look.jerseyCollarPiping ?? '#FEF08A'} neck={look.jerseyInnerNeck ?? '#1E0536'} />
                ) : (
                  <>
                    <JerseyShadow />
                    <path d="M 82 69 Q 110 62 138 69 L 110 96 Z" fill="#1E0536" />
                    <path d={BUST_JERSEY_PATH} fill={`url(#sp-jersey-${uid})`} />

                    <g clipPath={`url(#sp-clip-jersey-${uid})`}>
                      <rect x="14" y="64" width="192" height="126" fill={`url(#sp-knit-${uid})`} />

                      <g fill="#7F1D1D" opacity="0.28">
                        <polygon points="8,162 152,44 170,44 8,180" />
                        <polygon points="44,196 196,68 214,68 62,196" />
                        <polygon points="98,196 214,100 228,100 116,196" />
                      </g>

                      {/* Sleeve Cuffs + Gold Piping */}
                      <path d="M 14 136 L 54 152 L 49 165 L 10 149 Z" fill="#1E0536" />
                      <path d="M 17 135 L 54 150" fill="none" stroke="#FEF08A" strokeWidth="1.3" opacity="0.92" />
                      <path d="M 206 136 L 166 152 L 171 165 L 210 149 Z" fill="#1E0536" />
                      <path d="M 203 135 L 166 150" fill="none" stroke="#FEF08A" strokeWidth="1.3" opacity="0.92" />

                      <rect x="14" y="64" width="192" height="126" fill={`url(#sp-jgloss-${uid})`} />
                      <path
                        d="M 62 134 Q 78 144 83 160 M 158 134 Q 142 144 137 160"
                        fill="none"
                        stroke="#000000"
                        strokeOpacity="0.25"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    </g>

                    <path d={BUST_JERSEY_PATH} fill="none" stroke="#1E0536" strokeOpacity="0.45" strokeWidth="1.2" />
                    <path
                      d="M 81 68 Q 95 86 110 97 Q 125 86 139 68"
                      fill="none"
                      stroke="#1E0536"
                      strokeWidth="6.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M 84 68 Q 97 84 110 94 Q 123 84 136 68"
                      fill="none"
                      stroke="#FEF08A"
                      strokeOpacity="0.92"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                    />
                  </>
                )}
              </g>
            </CardPart>

            <CardPart part="number" design={design} cx={110} cy={137}>
              <text
                x="110"
                y="153"
                textAnchor="middle"
                fill={look.jerseyNumberFill ?? '#FFFFFF'}
                stroke={look.jerseyNumberStroke ?? '#1E0536'}
                strokeWidth="5.6"
                paintOrder="stroke fill"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 900,
                  fontSize: shirtText.length >= 3 ? '40px' : shirtText.length === 2 ? '52px' : '64px',
                  letterSpacing: '-0.03em',
                }}
              >
                {shirtText}
              </text>
            </CardPart>

            {/* Soft Mist Blend Over Bottom Bust Fade */}
            <ellipse cx="110" cy="180" rx="84" ry="18" fill={`url(#sp-mist-${uid})`} />

            {/* Top-Right Clean Bold Position */}
            <CardPart part="position" design={design} cx={197} cy={38}>
              <g style={TEXT_SHADOW}>
                <text
                  x="197"
                  y="47.5"
                  textAnchor="end"
                  fill={look.posColor ?? '#FFFFFF'}
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontWeight: 900,
                    fontSize: positionCode.length >= 5 ? '22px' : positionCode.length >= 3 ? '25px' : '27.5px',
                    letterSpacing: '-0.01em',
                  }}
                >
                  {positionCode}
                </text>
              </g>
            </CardPart>
            {kit?.conference && (
              <CardPart part="conference" design={design} cx={badgeRight} cy={65.5}>
                <ConferenceBadge conference={kit.conference} right={badgeRight} colour={design?.conferences[kit.conference]} />
              </CardPart>
            )}

            {/* Spacious, Ultra-Legible Player Name */}
            <g style={TEXT_SHADOW}>
              {nameFirstLine ? (
                <>
                  <CardPart part="firstName" design={design} cx={110} cy={200}>
                    <text
                      x="110"
                      y="207"
                      textAnchor="middle"
                      fill={look.nameColor ?? '#FFFFFF'}
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontWeight: 800,
                        fontSize: `${textSizes.first}px`,
                        letterSpacing: '0.05em',
                      }}
                    >
                      {nameFirstLine}
                    </text>
                  </CardPart>
                  <CardPart part="name" design={design} cx={110} cy={227}>
                    <text
                      x="110"
                      y="239"
                      textAnchor="middle"
                      fill={look.nameColor ?? '#FFFFFF'}
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontWeight: 900,
                        fontSize: `${textSizes.main}px`,
                        letterSpacing: '0.01em',
                      }}
                    >
                      {nameMainLine}
                    </text>
                  </CardPart>
                </>
              ) : (
                <CardPart part="name" design={design} cx={110} cy={218}>
                  <text
                    x="110"
                    y="229"
                    textAnchor="middle"
                    fill={look.nameColor ?? '#FFFFFF'}
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontWeight: 900,
                      fontSize: `${textSizes.main}px`,
                      letterSpacing: '0.01em',
                    }}
                  >
                    {nameMainLine}
                  </text>
                </CardPart>
              )}
            </g>

            {/* Glowing Horizontal Divider Bar */}
            <CardPart part="line" design={design} cx={110} cy={250.4}>
              <rect x="36" y="249" width="148" height="2.8" rx="1.4" fill={`url(#sp-divider-${uid})`} />
            </CardPart>

            {/* Club Name */}
            <CardPart part="club" design={design} cx={110} cy={267}>
              <text
                x="110"
                y="273"
                textAnchor="middle"
                fill={look.clubColor ?? '#FFFFFF'}
                style={{
                  ...TEXT_SHADOW,
                  fontFamily: 'var(--font-display)',
                  fontWeight: 800,
                  fontSize: `${textSizes.club}px`,
                  letterSpacing: '0.04em',
                }}
              >
                {upperClub}
              </text>
            </CardPart>

            {/* Flanked Bottom Golden SPECIAL Trapezoid Plate */}
            <CardPart part="plate" design={design} cx={110} cy={309}>
              <g>
                <path d={FOOTER_LEFT_BRACKET_PATH} fill={look.footerBracketColor ?? '#B45309'} stroke={look.footerBorderColor ?? '#FEF08A'} strokeOpacity="0.65" strokeWidth="1" />
                <path d={FOOTER_RIGHT_BRACKET_PATH} fill={look.footerBracketColor ?? '#B45309'} stroke={look.footerBorderColor ?? '#FEF08A'} strokeOpacity="0.65" strokeWidth="1" />
                <path
                  d={FOOTER_TRAPEZOID_PATH}
                  fill={`url(#sp-footer-${uid})`}
                  stroke={look.footerBorderColor ?? '#FFFBEB'}
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <line x1="56" y1="298.4" x2="164" y2="298.4" stroke="#FFFFFF" strokeOpacity="0.72" strokeWidth="1.1" />
                <text
                  x="110"
                  y="310.5"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={look.footerTextColor ?? '#231002'}
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontWeight: 900,
                    fontSize: '13.5px',
                    letterSpacing: '0.06em',
                  }}
                >
                  HOT PLAYER
                </text>
              </g>
            </CardPart>
          </svg>

          {/* Top-Left Crisp National Flag */}
          {card.nationality && !design?.parts.flag?.hidden && (
            <div data-card-part={design && 'flag'} style={getFlagStyle(design)} className="pointer-events-none absolute z-20 left-[10.6%] top-[6%] w-[21.8%] aspect-[3/2] rounded-[2px] overflow-hidden shadow-[0_3px_8px_rgba(0,0,0,0.58)]">
              <CountryFlag nationality={card.nationality} size="sm" className="!w-full !h-full" />
            </div>
          )}
        </>
      )}
    </WrapperTag>
  );
};

export const SpecialHeroCard = React.memo(SpecialHeroCardInner);
