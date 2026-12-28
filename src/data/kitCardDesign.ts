import { createContext } from 'react';
import type { CardKit } from './showcaseCards';

/** The parts of an NBA or NFL card that can be moved, resized or hidden. */
export type KitCardPart =
  | 'flag'
  | 'position'
  | 'conference'
  | 'crown'
  | 'jersey'
  | 'number'
  | 'firstName'
  | 'name'
  | 'line'
  | 'club'
  | 'plate';

export interface KitCardPlacement {
  /** Shift from the standard place, in card units (the card is 220 wide and 330 high) */
  x?: number;
  y?: number;
  /** Size, where 1 is the standard one */
  size?: number;
  hidden?: boolean;
}

export type KitCardRank = 'BRONZE' | 'SILVER' | 'GOLD' | 'ELITE' | 'LEGEND' | 'HOT';

export interface KitCardColours {
  frame?: string;
  background?: string;
  jersey?: string;
  trim?: string;
  piping?: string;
  number?: string;
  numberEdge?: string;
  position?: string;
  name?: string;
  line?: string;
  club?: string;
  plate?: string;
  plateText?: string;
}

export interface KitCardDesign {
  parts: Partial<Record<KitCardPart, KitCardPlacement>>;
  colours: Partial<Record<KitCardRank, KitCardColours>>;
  conferences: Partial<Record<NonNullable<CardKit['conference']>, string>>;
}

export type KitCardDesigns = Record<CardKit['shape'], KitCardDesign>;

/** What differs from the standard card. Made with the card editor in tools/card-editor. */
export const KIT_CARD_DESIGNS: KitCardDesigns = {
  basketball: {
    parts: { conference: { x: -75.5, y: 219.5, size: 0.57 }, jersey: { y: -5.5 } },
    colours: {},
    conferences: {},
  },
  football: {
    parts: { conference: { x: -79, y: 219.5, size: 0.54 } },
    colours: {},
    conferences: {},
  },
};

export const KitCardDesignContext = createContext<KitCardDesigns>(KIT_CARD_DESIGNS);

/** Moves `hex` towards white (positive) or black (negative) by `amount`, from 0 to 1. */
function shade(hex: string, amount: number): string {
  const target = amount > 0 ? 255 : 0;
  const parts = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16);
    return Math.round(value + (target - value) * Math.abs(amount)).toString(16).padStart(2, '0');
  });
  return `#${parts.join('')}`;
}

/** The chosen colours as fields of the card's rank look, with lighter and darker shades worked out. */
export function getKitColourOverrides(colours: KitCardColours = {}) {
  const { frame, background, jersey, trim, piping, number, numberEdge, position, name, line, club, plate, plateText } = colours;
  return {
    ...(frame && {
      outerStops: [shade(frame, 0.72), frame, shade(frame, -0.5)] as [string, string, string],
      outerStroke: shade(frame, 0.85),
      grooveColor: shade(frame, -0.7),
      innerBorderStroke: shade(frame, 0.4),
      lowerWingStops: [shade(frame, 0.55), shade(frame, -0.2)] as [string, string],
    }),
    ...(background && {
      interiorStops: [shade(background, 0.22), background, shade(background, -0.5)] as [string, string, string],
      lowerBaseStops: [shade(background, -0.25), shade(background, -0.65)] as [string, string],
      mistColor: background,
    }),
    ...(jersey && {
      jerseyStops: [shade(jersey, 0.22), jersey, shade(jersey, -0.4)] as [string, string, string],
    }),
    ...(trim && { jerseyCollarTrim: trim, jerseyInnerNeck: shade(trim, -0.5) }),
    ...(piping && { jerseyCollarPiping: piping }),
    ...(number && { jerseyNumberFill: number }),
    ...(numberEdge && { jerseyNumberStroke: numberEdge }),
    ...(position && { posColor: position }),
    ...(name && { nameColor: name }),
    ...(line && { dividerColor: line }),
    ...(club && { clubColor: club }),
    ...(plate && {
      footerStops: [shade(plate, 0.4), plate] as [string, string],
      footerBracketColor: shade(plate, -0.2),
      footerBorderColor: shade(plate, 0.75),
    }),
    ...(plateText && { footerTextColor: plateText }),
  };
}
