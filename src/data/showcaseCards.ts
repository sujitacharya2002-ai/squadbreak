import { CRICKET_MATCH_CARDS, CRICKET_MATCH_LEGENDS } from './cricketMatch';
import { FC27_DATABASE, LEAGUE_LEGENDS, type CardTier, type PlayerCard } from './gddData';
import { NBA10_FRANCHISES } from './nba10Config';
import { NFL11_FRANCHISES } from './nfl11Config';
import type { SquadPlayer } from '../types/squad';
import type { HubSportId } from './sportsConfig';

/** What the player on the card wears. Soccer and cricket cards draw their own. */
export interface CardKit {
  shape: 'basketball' | 'football';
  number?: number;
  /** Short team name on the chest when the player's number isn't known. */
  label?: string;
  /** On the right of the card, below the position */
  conference?: SquadPlayer['conference'];
}

export interface ShowcaseCard {
  card: PlayerCard;
  kit?: CardKit;
  isHot?: boolean;
  tierLabel: string;
}

type ShowcaseTier = 'BRONZE' | 'SILVER' | 'GOLD' | 'ELITE' | 'LEGEND';

const TIER_POINTS: Record<ShowcaseTier, PlayerCard['points']> = { BRONZE: 2, SILVER: 3, GOLD: 5, ELITE: 7, LEGEND: 10 };

const toCardTier = (tier: ShowcaseTier): CardTier =>
  tier === 'SILVER' || tier === 'BRONZE' || tier === 'LEGEND' ? tier : 'GOLDEN';

/** The hot player comes first and starts on top, then one card of each rank takes its turn. */
const LINEUP = ['Hot Player card', 'Elite card', 'Legend card', 'Silver card', 'Bronze card', 'Gold card'];

const showcase = (entries: Array<{ card: PlayerCard; kit?: CardKit }>): ShowcaseCard[] =>
  entries.map((entry, i) => ({ ...entry, isHot: i === 0, tierLabel: LINEUP[i] }));

function pick(pool: readonly PlayerCard[], name: string, tier: ShowcaseTier): PlayerCard {
  const wanted = name.toLowerCase();
  return (
    pool.find((p) => p.name.toLowerCase().includes(wanted)) ??
    pool.find((p) =>
      tier === 'LEGEND' ? p.tier === 'LEGEND' : tier === 'BRONZE' ? p.points <= 2 : p.points === TIER_POINTS[tier]
    ) ??
    pool[0]
  );
}

type KitPlayer = [name: string, position: string, number: number, team: string, country: string, tier: ShowcaseTier];

/** NBA and NFL players have no match cards yet, so only what the card face shows is real here. */
function kitCard(shape: CardKit['shape'], [name, position, number, team, country, tier]: KitPlayer) {
  const id = `${shape}-${name.toLowerCase().replace(/[^a-z]+/g, '-')}`;
  const card: PlayerCard = {
    variantId: id,
    athleteId: id,
    name,
    nationality: country,
    league: 'World Cup',
    domesticLeague: shape === 'basketball' ? 'NBA' : 'NFL',
    club: team,
    position: 'ATK',
    fc27Position: position,
    fifaRating: 0,
    tier: toCardTier(tier),
    points: TIER_POINTS[tier],
    preferredFoot: 'Right',
    skillMoves: 0,
    weakFoot: 0,
    playstyles: [],
    stats: [0, 0, 0, 0, 0, 0],
    isChampionsLeague: false,
    isLeagueWinnerClub: false,
    era: '',
    statTag: '',
  };
  const franchises = shape === 'basketball' ? NBA10_FRANCHISES : NFL11_FRANCHISES;
  const conference = franchises.find((franchise) => franchise.franchise_name === team)?.conference;
  return { card, kit: { shape, number, conference } };
}

/** Teams as of December 2026. Legends have all retired. */
const NBA_PLAYERS: KitPlayer[] = [
  ['Victor Wembanyama', 'C', 1, 'San Antonio Spurs', 'France', 'ELITE'],
  ['Luka Doncic', 'PG', 77, 'Los Angeles Lakers', 'Slovenia', 'ELITE'],
  ['Michael Jordan', 'SG', 23, 'Chicago Bulls', 'USA', 'LEGEND'],
  ['Draymond Green', 'PF', 23, 'Golden State Warriors', 'USA', 'SILVER'],
  ['Gary Payton II', 'SF', 0, 'Golden State Warriors', 'USA', 'BRONZE'],
  ['Chet Holmgren', 'PF', 7, 'Oklahoma City Thunder', 'USA', 'GOLD'],
];

const NFL_PLAYERS: KitPlayer[] = [
  ['Josh Allen', 'QB', 17, 'Buffalo Bills', 'USA', 'ELITE'],
  ["Ja'Marr Chase", 'WR', 1, 'Cincinnati Bengals', 'USA', 'ELITE'],
  ['Tom Brady', 'QB', 12, 'New England Patriots', 'USA', 'LEGEND'],
  ['Bucky Irving', 'RB', 7, 'Tampa Bay Buccaneers', 'USA', 'SILVER'],
  ['Will Reichard', 'K', 16, 'Minnesota Vikings', 'USA', 'BRONZE'],
  ['Nick Bolton', 'LB', 32, 'Kansas City Chiefs', 'USA', 'GOLD'],
];

/** The six cards that turn on a sport's homepage. */
export function getShowcaseCards(sport: HubSportId): ShowcaseCard[] {
  if (sport === 'nba') return showcase(NBA_PLAYERS.map((player) => kitCard('basketball', player)));
  if (sport === 'nfl') return showcase(NFL_PLAYERS.map((player) => kitCard('football', player)));
  if (sport === 'cricket') {
    const active = CRICKET_MATCH_CARDS.International;
    return showcase([
      { card: pick(active, 'virat kohli', 'ELITE') },
      { card: pick(active, 'rashid khan', 'ELITE') },
      { card: pick(CRICKET_MATCH_LEGENDS.International, 'ms dhoni', 'LEGEND') },
      { card: pick(active, 'jacob bethell', 'SILVER') },
      { card: pick(active, 'kwena maphaka', 'BRONZE') },
      { card: pick(active, 'rachin ravindra', 'GOLD') },
    ]);
  }
  return showcase([
    { card: pick(FC27_DATABASE, 'erling haaland', 'ELITE') },
    { card: pick(FC27_DATABASE, 'lamine yamal', 'ELITE') },
    { card: pick(Object.values(LEAGUE_LEGENDS).flat(), 'ronaldinho', 'LEGEND') },
    { card: pick(FC27_DATABASE, 'lennart karl', 'SILVER') },
    { card: pick(FC27_DATABASE, 'hamza abdelkarim', 'BRONZE') },
    { card: pick(FC27_DATABASE, 'cole palmer', 'GOLD') },
  ]);
}
