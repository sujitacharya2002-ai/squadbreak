import type { Nba10Player } from '../types/nba10';
import type { PlayerCard } from './gddData';
import type { CardKit } from './showcaseCards';

export interface NbaTradingCard {
  card: PlayerCard;
  kit: CardKit;
}

const cards = new Map<string, NbaTradingCard>();

/** An NBA player as the shared trading card shows them. The jersey carries the team's short name. */
export function toNbaTradingCard(player: Nba10Player): NbaTradingCard {
  const key = `${player.player_id}|${player.franchise_abbreviation}|${player.rarity}`;
  const known = cards.get(key);
  if (known) return known;

  const made: NbaTradingCard = {
    card: {
      variantId: player.player_id,
      athleteId: player.player_id,
      name: player.player_name,
      nationality: player.nationality,
      league: 'World League',
      domesticLeague: 'NBA',
      club: player.franchise_name ?? 'NBA Legend',
      position: 'ATK',
      fc27Position: player.eligible_positions.join('/'),
      fifaRating: player.overall,
      tier: player.is_legend ? 'LEGEND' : player.rarity === 'SILVER' || player.rarity === 'BRONZE' ? player.rarity : 'GOLDEN',
      // The points choose the card's colours. The shared card starts at 2; NBA Bronze cards are worth 1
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
    },
    kit: { shape: 'basketball', label: player.is_legend ? 'NBA' : player.franchise_abbreviation },
  };
  cards.set(key, made);
  return made;
}
