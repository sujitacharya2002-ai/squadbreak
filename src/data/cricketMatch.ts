import {
  CRICKET_CATALOG_PLAYERS,
  CRICKET_ROLES,
  type CricketCatalogPlayer,
  type CricketLeagueId,
  type CricketRole,
} from './cricketConfig.ts';
import { getCanonicalCricketPlayerId, getCricketCustomRating } from './cricketCustomRatings.ts';
import type { FormationSpec, LeagueName, PlayerCard, Position } from './gddData.ts';

/**
 * Cricket plays on the same match engine as soccer. The engine knows four positions, so each cricket
 * role takes one of them. The shape of a squad comes from one of CRICKET_FORMATIONS.
 */
const POSITION_BY_ROLE: Record<CricketRole, Position> = { WK: 'GK', BAT: 'DEF', ALL: 'MID', BOWL: 'ATK' };

export const CRICKET_ROLE_BY_POSITION: Record<Position, CricketRole> = {
  GK: 'WK',
  DEF: 'BAT',
  MID: 'ALL',
  ATK: 'BOWL',
};

export const CRICKET_LEAGUE_NAMES = { INTERNATIONAL: 'International', IPL: 'IPL' } as const satisfies Record<
  CricketLeagueId,
  LeagueName
>;

export function isCricketLeague(league: string | null | undefined): boolean {
  return league === CRICKET_LEAGUE_NAMES.INTERNATIONAL || league === CRICKET_LEAGUE_NAMES.IPL;
}

export const getCricketLeagueId = (league: string | null | undefined): CricketLeagueId | null =>
  league === CRICKET_LEAGUE_NAMES.IPL ? 'IPL' : league === CRICKET_LEAGUE_NAMES.INTERNATIONAL ? 'INTERNATIONAL' : null;

const cricketFormation = (id: string, name: string, [WK, BAT, ALL, BOWL]: number[], tacticalNote: string): FormationSpec => ({
  id,
  code: name,
  name,
  slots: { GK: WK, DEF: BAT, MID: ALL, ATK: BOWL },
  tacticalNote,
});

/** The squad shapes of cricket, drawn at random like soccer's formations. Counts run WK, BAT, AR, BOWL. */
export const CRICKET_FORMATIONS: readonly FormationSpec[] = [
  cricketFormation('cricket-xi', 'Balanced XI', [1, 4, 2, 4], 'Even batting and bowling.'),
  cricketFormation('cricket-bat-deep', 'Bat-Deep', [1, 5, 1, 4], 'A fifth batsman for a flat pitch.'),
  cricketFormation('cricket-five-bowler', 'Five-Bowler Attack', [1, 3, 2, 5], 'A fifth bowler for a green or turning pitch.'),
  cricketFormation('cricket-bits-and-pieces', 'Bits-and-Pieces', [1, 3, 3, 4], 'A third all-rounder who can bat and bowl.'),
  cricketFormation('cricket-dual-keeper', 'Dual-Keeper', [2, 4, 1, 4], 'A second wicketkeeper who bats in the top order.'),
];

export const isCricketFormation = (formation: FormationSpec): boolean => CRICKET_FORMATIONS.some((f) => f.id === formation.id);

/** The first cricket formation, Balanced XI. */
export const CRICKET_XI = CRICKET_FORMATIONS[0];

/** What players call a position: GK or ATT in soccer, WK or BOWL in cricket. */
export function getPositionLabel(position: Position, cricket: boolean): string {
  if (cricket) return CRICKET_ROLES[CRICKET_ROLE_BY_POSITION[position]].code;
  return position === 'ATK' ? 'ATT' : position;
}

/** Stand-in ratings that keep cards in rank order for the bots until backend rankings run. They are never shown. */
const RANK_ORDER = { LEGEND: 95, ELITE: 88, GOLD: 82, SILVER: 74, BRONZE: 52 } as const;
const ENGINE_TIER = { LEGEND: 'LEGEND', ELITE: 'GOLDEN', GOLD: 'GOLDEN', SILVER: 'SILVER', BRONZE: 'BRONZE' } as const;
const ENGINE_POINTS = { LEGEND: 10, ELITE: 7, GOLD: 5, SILVER: 3, BRONZE: 1 } as const;

const playerByVariantId = new Map<string, CricketCatalogPlayer>();

function toMatchCard(player: CricketCatalogPlayer): PlayerCard {
  const custom = getCricketCustomRating(player.name);
  const tier = custom ? custom.tier : player.tier;
  const rating = custom ? custom.rating : RANK_ORDER[tier];
  const points = custom ? custom.points : ENGINE_POINTS[tier];
  const league = CRICKET_LEAGUE_NAMES[player.league];
  // Canonical athleteId is identical across IPL and International so the same
  // player never has two separate ratings or card identities. variantId keeps
  // the league context for overseas limits & club matching.
  const canonicalAthleteId = getCanonicalCricketPlayerId(player.name);
  playerByVariantId.set(player.id, {
    ...player,
    ...(tier === 'LEGEND'
      ? { tier: 'LEGEND' as const, tierPoints: 10 as const, retired: true as const }
      : { tier, tierPoints: points as 1 | 3 | 5 | 7, retired: false as const }),
  });
  return {
    variantId: player.id,
    athleteId: canonicalAthleteId,
    name: player.name,
    nationality: player.country,
    league,
    domesticLeague: league,
    // The Hot Player's teammates share this: the IPL team, or the country in International
    club: player.iplTeam ?? player.country,
    position: POSITION_BY_ROLE[player.role],
    fc27Position: CRICKET_ROLES[player.role].code,
    fifaRating: rating,
    tier: ENGINE_TIER[tier],
    points,
    preferredFoot: 'Right',
    skillMoves: 1,
    weakFoot: 1,
    playstyles: [],
    stats: [rating, rating, rating, rating, rating, rating],
    isChampionsLeague: false,
    isLeagueWinnerClub: false,
    era: tier === 'LEGEND' ? 'League Legend' : 'Current',
    statTag: CRICKET_ROLES[player.role].label,
  };
}

const matchCards = CRICKET_CATALOG_PLAYERS.map(toMatchCard);
const cardsOf = (league: LeagueName, legends: boolean) =>
  matchCards.filter((card) => card.league === league && (card.tier === 'LEGEND') === legends);

export const CRICKET_MATCH_CARDS = {
  International: cardsOf('International', false),
  IPL: cardsOf('IPL', false),
};

export const CRICKET_MATCH_LEGENDS = {
  International: cardsOf('International', true),
  IPL: cardsOf('IPL', true),
};

/**
 * Applies backend-calculated ratings and rarities to active cricket match cards.
 * Keeps Legend classifications locked and never exposes numeric ratings on card UI.
 */
export function applyComputedCricketRankings(
  updates: ReadonlyArray<{
    id: string;
    overallRating: number;
    rarity: 'BRONZE' | 'SILVER' | 'GOLD' | 'ELITE' | 'LEGEND';
    points: 1 | 3 | 5 | 7 | 10;
  }>
): number {
  const byId = new Map(updates.map((u) => [u.id, u]));
  let updated = 0;

  for (const card of matchCards) {
    // Match canonical athleteId first (unified across INTL + IPL), then league variantId
    const u = byId.get(card.athleteId) ?? byId.get(card.variantId);
    if (!u) continue;
    // Never downgrade or alter an established Legend card during active ranking refreshes.
    if (card.tier === 'LEGEND' || u.rarity === 'LEGEND') {
      card.fifaRating = Math.max(70, Math.min(100, Math.round(u.overallRating)));
      card.stats = [card.fifaRating, card.fifaRating, card.fifaRating, card.fifaRating, card.fifaRating, card.fifaRating];
      continue;
    }
    card.fifaRating = Math.max(0, Math.min(100, Math.round(u.overallRating)));
    card.tier = ENGINE_TIER[u.rarity];
    card.points = ENGINE_POINTS[u.rarity];
    card.stats = [card.fifaRating, card.fifaRating, card.fifaRating, card.fifaRating, card.fifaRating, card.fifaRating];

    const catalogPlayer = playerByVariantId.get(card.variantId);
    if (catalogPlayer && catalogPlayer.tier !== 'LEGEND') {
      playerByVariantId.set(card.variantId, {
        ...catalogPlayer,
        tier: u.rarity,
        tierPoints: u.points as 1 | 3 | 5 | 7,
      });
    }
    updated += 1;
  }

  return updated;
}

/** The cricket player on a match card, or null for a soccer card. */
export function getCricketPlayer(card: PlayerCard): CricketCatalogPlayer | null {
  return playerByVariantId.get(card.variantId) ?? null;
}

/** An IPL squad can hold this many players from outside India. */
export const MAX_OVERSEAS_PLAYERS = 4;

export const OVERSEAS_LIMIT_MESSAGE = `An IPL squad can have ${MAX_OVERSEAS_PLAYERS} overseas players at most.`;

export function isOverseasPlayer(card: PlayerCard | null | undefined): boolean {
  const player = card ? getCricketPlayer(card) : null;
  return player?.league === 'IPL' && player.country !== 'India';
}

/** Whether `incoming` can take the place of `outgoing` without too many overseas players. Always true in soccer. */
export function fitsOverseasLimit(
  squad: Iterable<PlayerCard | null>,
  outgoing: PlayerCard | null | undefined,
  incoming: PlayerCard
): boolean {
  if (!isOverseasPlayer(incoming) || isOverseasPlayer(outgoing)) return true;
  return Array.from(squad).filter(isOverseasPlayer).length < MAX_OVERSEAS_PLAYERS;
}

/** Whether `incoming` can really go into the squad: same position, overseas limit, and nobody twice. */
export function canEnterSquad(pitchSlots: Record<string, PlayerCard | null>, incoming: PlayerCard): boolean {
  const squad = Object.values(pitchSlots);
  const name = incoming.name.trim().toLowerCase();
  const isSame = (card: PlayerCard | null) =>
    Boolean(card) && (card!.athleteId === incoming.athleteId || card!.name.trim().toLowerCase() === name);
  return Object.entries(pitchSlots).some(
    ([slotKey, current]) =>
      slotKey.startsWith(`${incoming.position}-`) &&
      fitsOverseasLimit(squad, current, incoming) &&
      squad.filter(isSame).length === (isSame(current) ? 1 : 0)
  );
}

/** Whether the overseas limit leaves a place in the squad for `incoming`. Always true in soccer. */
export function hasPlaceForPlayer(pitchSlots: Record<string, PlayerCard | null>, incoming: PlayerCard): boolean {
  if (!isOverseasPlayer(incoming)) return true;
  const squad = Object.values(pitchSlots);
  return Object.entries(pitchSlots).some(
    ([slotKey, current]) => slotKey.startsWith(`${incoming.position}-`) && fitsOverseasLimit(squad, current, incoming)
  );
}
