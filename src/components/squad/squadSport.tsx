import React from 'react';
import type { SquadTradingCard } from '../../data/squadCards';
import type { FormationVisualRow } from '../../hooks/useAdaptiveArena';
import type { SquadPlayer, SquadPowerDef, SquadSlotDef, SquadSlots } from '../../types/squad';
import type { DeckBackVariant } from '../DeckCardBack';
import { PlayerTradingCard } from '../PlayerTradingCard';
import type { SpecPowerTheme } from '../PowerTradingCard';

type SlotCheck = { ok: true } | { ok: false; reason: string };

export interface SquadFormation {
  /** The part of the surface that the cards fill */
  stageClassName: string;
  /** Centre of each card across the stage, and how far down it stands: 0 is the top, 1 the bottom */
  spots: Readonly<Record<string, readonly [x: number, y: number]>>;
  /** The widest card, as a share of the stage, and how many cards fit above each other */
  cardShare: number;
  cardsHigh: number;
}

/** Everything that makes the shared arena an NBA or an NFL one. */
export interface SquadSport {
  name: 'NBA' | 'NFL';
  /** Start of this sport's messages to the server */
  actionPrefix: 'NBA10' | 'NFL11';
  /** Where the squad stands */
  surfaceName: 'court' | 'field';
  surfaceColor: string;
  Surface: React.ComponentType;
  backdrop: string;
  deckVariant: DeckBackVariant;
  slotIds: readonly string[];
  slotById: Readonly<Record<string, SquadSlotDef>>;
  /** Lines from top to bottom. Each index is a place in slotIds. */
  rows: FormationVisualRow[];
  /** A set place for each card instead of even lines */
  formation?: SquadFormation;
  canPlace: (slots: SquadSlots, player: SquadPlayer, slotId: string) => SlotCheck;
  canSwap: (slots: SquadSlots, from: string, to: string) => SlotCheck;
  positions: readonly string[];
  toTradingCard: (player: SquadPlayer) => SquadTradingCard;
  powerCards: readonly SquadPowerDef[];
  powerLooks: Readonly<Record<string, { theme: SpecPowerTheme; art: string }>>;
}

interface SquadCardProps {
  sport: SquadSport;
  player: SquadPlayer;
  isTeammate?: boolean;
  /** The glow of a card that can be swapped out */
  highlightSwap?: boolean;
  pitchSize?: boolean;
  compact?: boolean;
  onClick?: () => void;
}

/** The homepage's player card, for a player in a match. */
export const SquadCard: React.FC<SquadCardProps> = ({ sport, player, ...rest }) => {
  const { card, kit } = sport.toTradingCard(player);
  return <PlayerTradingCard card={card} kit={kit} disableInspect {...rest} />;
};

export const RANK_LABELS: Record<SquadPlayer['rarity'], string> = {
  BRONZE: 'Bronze',
  SILVER: 'Silver',
  GOLD: 'Gold',
  ELITE: 'Elite',
  LEGEND: 'Legend',
};

export const squadPositions = (player: SquadPlayer): string => player.eligible_positions.join('/');

export const describeSquadPlayer = (player: SquadPlayer): string =>
  `${player.player_name}, ${squadPositions(player)}, ${RANK_LABELS[player.rarity]}, ${player.base_points} ${
    player.base_points === 1 ? 'point' : 'points'
  }`;
