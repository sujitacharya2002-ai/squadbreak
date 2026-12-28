import type { SquadPlayer } from '../types/squad';
import type { PlayerCard } from './gddData';
import type { CardKit } from './showcaseCards';

export interface SquadTradingCard {
  card: PlayerCard;
  kit: CardKit;
}

const cards = new Map<string, SquadTradingCard>();

function toTradingCard(player: SquadPlayer, league: 'NBA' | 'NFL', shape: CardKit['shape']): SquadTradingCard {
  const number = shape === 'football' ? player.jersey_number ?? undefined : undefined;
  const key = `${league}|${player.player_id}|${player.franchise_abbreviation}|${player.rarity}|${number ?? ''}|${player.conference ?? ''}`;
  const known = cards.get(key);
  if (known) return known;

  const { conference } = player;
  const kit: CardKit =
    number === undefined
      ? { shape, conference, label: player.is_legend ? league : player.franchise_abbreviation }
      : { shape, conference, number };
  const made: SquadTradingCard = {
    kit,
    card: {
      variantId: player.player_id,
      athleteId: player.player_id,
      name: player.player_name,
      nationality: player.nationality,
      league: 'World League',
      domesticLeague: league,
      club: player.franchise_name ?? `${league} Legend`,
      position: 'ATK',
      fc27Position: player.eligible_positions.join('/'),
      fifaRating: player.overall,
      tier: player.is_legend ? 'LEGEND' : player.rarity === 'SILVER' || player.rarity === 'BRONZE' ? player.rarity : 'GOLDEN',
      // The points choose the card's colours. The shared card starts at 2; Bronze cards here are worth 1
      points: player.base_points === 1 ? 2 : player.base_points,
      preferredFoot: 'Right',
      skillMoves: 0,
      weakFoot: 0,
      playstyles: [],
      stats: [0, 0, 0, 0, 0, 0],
      isChampionsLeague: false,
      isLeagueWinnerClub: false,
      era: '',
      statTag: '',
      kit,
    },
  };
  cards.set(key, made);
  return made;
}

/** An NBA player as the shared trading card shows them. The jersey carries the team's short name. */
export const toNbaTradingCard = (player: SquadPlayer): SquadTradingCard => toTradingCard(player, 'NBA', 'basketball');

/** An NFL player as the shared trading card shows them, with their number, or their team if it isn't known. */
export const toNflTradingCard = (player: SquadPlayer): SquadTradingCard => toTradingCard(player, 'NFL', 'football');
