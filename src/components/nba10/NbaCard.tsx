import React from 'react';
import { NBA10_RARITY_LABELS } from '../../data/nba10Config';
import { toNbaTradingCard } from '../../data/nba10Cards';
import type { Nba10Player } from '../../types/nba10';
import { PlayerTradingCard } from '../PlayerTradingCard';

interface NbaCardProps {
  player: Nba10Player;
  isTeammate?: boolean;
  /** The glow of a card that can be swapped out */
  highlightSwap?: boolean;
  pitchSize?: boolean;
  compact?: boolean;
  onClick?: () => void;
}

/** The homepage's NBA player card, for a player in a match. */
export const NbaCard: React.FC<NbaCardProps> = ({ player, ...rest }) => {
  const { card, kit } = toNbaTradingCard(player);
  return <PlayerTradingCard card={card} kit={kit} disableInspect {...rest} />;
};

export const nbaPositions = (player: Nba10Player): string => player.eligible_positions.join('/');

export const describeNbaPlayer = (player: Nba10Player): string =>
  `${player.player_name}, ${nbaPositions(player)}, ${NBA10_RARITY_LABELS[player.rarity]}, ${player.base_points} points`;
