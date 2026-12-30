import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { SQUAD_ABSENT_MANAGER_SEC, SQUAD_CLOCKS_ON } from '../config/squadConfig.ts';
import { AUCTION_RULES, MODE_SCORING_RULES } from '../config/rulesConfig.ts';
import { NBA10_DESIGNATED_ALL_STAR_SEASON, NBA10_FRANCHISES, NBA10_POWER_CARDS } from '../data/nba10Config.ts';
import { setNba10LiveActivePlayers } from '../data/nba10Database.ts';
import { getNbaNationality } from '../data/nba10Nationalities.ts';
import { NFL11_DESIGNATED_PRO_BOWL_SEASON, NFL11_FRANCHISES, NFL11_POWER_CARDS } from '../data/nfl11Config.ts';
import { getNfl11ActivePlayers, setNfl11LiveActivePlayers } from '../data/nfl11Database.ts';
import { deckOf, isHotTeammate, scoreSquad, SQUAD_RULES } from '../engine/squadEngine.ts';
import { MultiplayerRoomManager } from '../server/multiplayerEngine.ts';
import { getNbaTriviaPool, getNbaTriviaQuestionById, isNbaTriviaAnswerCorrect } from '../server/nbaTriviaQuestionBank.ts';
import { getNflTriviaQuestionById } from '../server/nflTriviaQuestionBank.ts';
import {
  buildSquadSnapshot,
  createSquadMatch,
  getAvailableLegends,
  getSquadScore,
  handleSquadAction,
  skipSquadManager,
  type InternalSquadMatch,
} from '../server/squadMatchManager.ts';
import { isSquadTrivia } from '../server/squadTrivia.ts';
import type { Nba10Player } from '../types/nba10.ts';
import type { Nfl11Player } from '../types/nfl11.ts';
import type { SquadClientMessage, SquadMatch, SquadMode, SquadPlayer } from '../types/squad.ts';

/** NBA and NFL matches: the rules of the soccer modes, and full matches of every mode on a fast clock. */

type Kind = SquadMatch['kind'];
type Message = Parameters<MultiplayerRoomManager['handleWsMessage']>[2];

const KINDS: readonly Kind[] = ['nba10', 'nfl11'];
const MODES = { AUCTION: 'mode-auction', MYSTERY: 'mode-mystery', TRIVIA: 'mode-trivia' } as const;
const STEP_MS = 500;
const SEATS = [0, 1, 2].map((seatIndex) => ({ seatIndex, displayName: `Manager ${seatIndex}`, isBot: false }));

/** The real rosters come from live APIs, so the tests use made-up ones of about the same size and strength. */
function useTestRosters() {
  const spots = ['PG', 'SG', 'SF', 'PF', 'C'];
  const nbaRows = NBA10_FRANCHISES.flatMap(({ franchise_id: team, franchise_name }, t) =>
    Array.from({ length: 17 }, (_, i) => ({
      id: `${team}-${i}`,
      name: `${team} Player ${i}`,
      team: franchise_name,
      overall: 90 - i * 2 + (t % 5),
      positions: [spots[(i + t) % 5], spots[(i + t + 1) % 5]],
      nationalityHint: '',
    }))
  );
  setNba10LiveActivePlayers(nbaRows, { source: 'cache', syncedAt: new Date(0).toISOString(), gameVersion: null });
  const positions = ['QB', 'RB', 'RB', 'WR', 'WR', 'WR', 'TE', 'DE', 'DT', 'LB', 'LB', 'CB', 'CB', 'S', 'S', 'K'];
  const rows = NFL11_FRANCHISES.flatMap(({ franchise_id: team }) =>
    positions.map((position, i) => ({
      player_id: `${team}-${i}`,
      player_name: `${team} Player ${i}`,
      team,
      position,
      jersey_number: i + 1,
      status: 'ACT',
      years_exp: i % 9,
    }))
  );
  setNfl11LiveActivePlayers(rows, { source: 'cache', season: 2026, syncedAt: new Date(0).toISOString() });
  assert.ok(getNfl11ActivePlayers().length > 400);
}

/** Every card is in one place only: a squad, a hand, the decks, a discard pile, the auction or the free legends. */
function assertNoCardTwice(match: InternalSquadMatch) {
  const ids = [
    match.hotPlayer,
    ...match.deck,
    ...match.discardPile,
    ...getAvailableLegends(match),
    ...(match.auction?.discardMarket ?? []),
    ...(match.auction?.discardQueue.map((d) => d.player) ?? []),
    ...(match.auction?.activeLot ? [match.auction.activeLot.player] : []),
    ...(isSquadTrivia(match) ? (match.trivia.rewards ?? []) : []),
    ...Object.values(match.seatStates).flatMap((s) => [
      ...Object.values(s.slots),
      s.drawnCard,
      s.hotRushCard,
      s.powerFlipCard,
      ...(s.roulette?.options ?? []),
    ]),
  ].flatMap((card) => (card ? [card.player_id] : []));
  assert.deepEqual(ids.filter((id, index) => ids.indexOf(id) !== index), [], 'A card is in two places');
}

const setUp = (kind: Kind, mode: SquadMode, coins?: number, nominationsPerParticipant?: number) => {
  const match = createSquadMatch({ kind, mode, seats: SEATS, startingCoins: coins, nominationsPerParticipant });
  const act = (seat: number, msg: SquadClientMessage) => handleSquadAction(match, SEATS, seat, msg);
  const ok = (seat: number, msg: SquadClientMessage) => assert.equal(act(seat, msg), null, msg.type);
  const refused = (seat: number, msg: SquadClientMessage) => assert.notEqual(act(seat, msg), null, msg.type);
  const placeFor = (seat: number, player: SquadPlayer) =>
    SQUAD_RULES[kind].findSlots(match.seatStates[seat].slots, player)[0];
  return { match, act, ok, refused, placeFor };
};

/** Makes the first players of a squad teammates of the Hot Player, and nobody else in it. */
function setTeammates(match: InternalSquadMatch, seat: number, count: number) {
  const { franchise_id: hotTeam } = match.hotPlayer;
  const otherTeam = hotTeam === 'DEN' ? 'DAL' : 'DEN';
  Object.values(match.seatStates[seat].slots).forEach((player, i) => {
    player!.franchise_id = i < count ? hotTeam : otherTeam;
  });
}

/** Gives the first players of a squad 5 points, like Gold cards, and the others 3. */
function setGold(match: InternalSquadMatch, seat: number, count: number) {
  Object.values(match.seatStates[seat].slots).forEach((player, i) => {
    player!.base_points = i < count ? 5 : 3;
  });
}

/** Qualifies a squad for two automatic bonus cards (Conference + Eliteman) without altering base_points or franchise_id. */
function grantTwoAutoBonusPowers(match: InternalSquadMatch, seat: number) {
  const conf = match.kind === 'nba10' ? 'EAST' : 'AFC';
  Object.values(match.seatStates[seat].slots).forEach((player, i) => {
    player!.is_active = true;
    player!.is_legend = false;
    (player as { conference: string }).conference = conf;
    if (i < 3) player!.rarity = 'ELITE';
  });
}

/** Qualifies a squad for Conference + Eliteman + All-Stars/Pro Bowl bonus cards and strong base points to reach target score. */
function grantFinishBonusPowers(match: InternalSquadMatch, seat: number) {
  grantTwoAutoBonusPowers(match, seat);
  Object.values(match.seatStates[seat].slots).forEach((player, i) => {
    player!.base_points = 7;
    if (i < 2) {
      if (match.kind === 'nba10') {
        (player as Nba10Player).all_star_seasons = [NBA10_DESIGNATED_ALL_STAR_SEASON];
      } else {
        (player as Nfl11Player).pro_bowl_seasons = [NFL11_DESIGNATED_PRO_BOWL_SEASON];
      }
    }
  });
}

function testFranchiseTourRemoved() {
  assert.equal(NBA10_POWER_CARDS.length, 7);
  assert.ok(!NBA10_POWER_CARDS.some((p) => (p.id as string) === 'FRANCHISE_TOUR'));
  assert.equal(NFL11_POWER_CARDS.length, 8);
  assert.ok(NFL11_POWER_CARDS.some((p) => p.id === 'FRANCHISE_TOUR'));
}

function testAutoBonusPowers(kind: Kind) {
  const rules = SQUAD_RULES[kind];
  const { match, refused } = setUp(kind, 'MYSTERY');
  const seat = match.seatStates[0];
  Object.values(seat.slots).forEach((player) => {
    player!.is_active = true;
    player!.is_legend = false;
    player!.rarity = 'GOLD';
  });
  const sumActiveBonus = () => {
    const statuses = rules.powers(seat.slots, []);
    return rules.powerCards
      .filter((p) => p.category === 'BONUS' && statuses.find((s) => s.id === p.id)?.state === 'ACTIVATED')
      .reduce((sum, p) => sum + p.bonusPoints, 0);
  };
  const baseBonus = scoreSquad(rules, seat.slots, [], match.hotPlayer).powerBonusPoints;
  assert.equal(baseBonus, sumActiveBonus());
  const before = rules.powers(seat.slots, []).find((p) => p.id === 'ELITEMAN')!;
  assert.equal(before.state, 'LOCKED');
  assert.equal(before.canActivate, false);

  const slots = Object.values(seat.slots);
  slots[0]!.rarity = 'ELITE';
  slots[1]!.rarity = 'ELITE';
  slots[2]!.rarity = 'ELITE';

  const active = rules.powers(seat.slots, []).find((p) => p.id === 'ELITEMAN')!;
  assert.equal(active.state, 'ACTIVATED');
  assert.equal(active.canActivate, false);
  const afterBonus = scoreSquad(rules, seat.slots, [], match.hotPlayer).powerBonusPoints;
  assert.equal(afterBonus, sumActiveBonus());
  assert.ok(afterBonus >= baseBonus + 5);

  // Manual activation is refused/no-op for bonus cards when not yet active
  slots[2]!.rarity = 'GOLD';
  const inactive = rules.powers(seat.slots, []).find((p) => p.id === 'ELITEMAN')!;
  assert.equal(inactive.state, 'IN_PROGRESS');
  assert.equal(inactive.canActivate, false);
  refused(0, { type: 'SQUAD_USE_POWER', powerId: 'ELITEMAN' });
  assert.equal(scoreSquad(rules, seat.slots, [], match.hotPlayer).powerBonusPoints, sumActiveBonus());
}

function testDirectPurchase(kind: Kind) {
  const { match, ok, refused, placeFor } = setUp(kind, 'AUCTION');
  const auction = match.auction!;
  const snap0 = buildSquadSnapshot(match, SEATS, 0).auctionState!;
  assert.equal(snap0.directPurchaseUsed, false);
  assert.deepEqual(snap0.directPurchasePrices, AUCTION_RULES.directPurchasePrices);

  const gold = match.deck.find((p) => p.rarity === 'GOLD' && !p.is_legend)!;
  const price = AUCTION_RULES.directPurchasePrices.GOLD!;
  const startCoins = match.seatStates[0].coins;

  refused(1, { type: 'SQUAD_DIRECT_PURCHASE', playerId: gold.player_id });
  ok(0, { type: 'SQUAD_DIRECT_PURCHASE', playerId: gold.player_id });

  assert.equal(match.seatStates[0].coins, startCoins - price);
  assert.equal(match.seatStates[0].directPurchaseUsed, true);
  assert.equal(buildSquadSnapshot(match, SEATS, 0).auctionState!.directPurchaseUsed, true);
  assert.equal(auction.activeLot?.player, gold);
  assert.equal(auction.activeLot?.phase, 'ASSIGN_SLOT');
  assert.equal(auction.activeLot?.winnerSeatIndex, 0);
  assert.equal(auction.activeLot?.currentBid, price);

  const slotKey = placeFor(0, gold);
  const displaced = match.seatStates[0].slots[slotKey]!;
  ok(0, { type: 'SQUAD_ASSIGN_LOT', slotKey });
  assert.equal(auction.activeLot?.player, displaced);
  assertNoCardTwice(match);

  while (auction.activeLot) ok(match.activeSeatIndex, { type: 'SQUAD_PASS' });
  // Advance back to seat 0 and verify direct purchase can only be used once per match
  while (auction.nominatorSeatIndex !== 0) ok(auction.nominatorSeatIndex, { type: 'SQUAD_PASS' });
  const another = match.deck.find((p) => p.rarity === 'BRONZE' && !p.is_legend)!;
  refused(0, { type: 'SQUAD_DIRECT_PURCHASE', playerId: another.player_id });
}

function testAuctionRules(kind: Kind) {
  const { match, ok, refused, placeFor } = setUp(kind, 'AUCTION');
  const auction = match.auction!;
  assert.equal(match.seatStates[0].coins, AUCTION_RULES.startingCoins);
  assert.deepEqual(
    [0, 1, 2].map((seat) => buildSquadSnapshot(match, SEATS, seat).myHotPlayer?.player_id),
    [0, 1, 2].map(() => match.hotPlayer.player_id),
    'Everyone has the same Hot Player'
  );

  // The list goes out in full once, then only who has left it
  const listed = () => {
    const taken = new Set(buildSquadSnapshot(match, SEATS, 0, false).auctionState!.marketTakenIds);
    return buildSquadSnapshot(match, SEATS, 0).auctionState!.marketListings.filter((l) => !taken.has(l.player.player_id));
  };
  assert.equal(buildSquadSnapshot(match, SEATS, 0, false).auctionState!.marketListings.length, 0);
  assert.equal(listed().length, match.deck.length);

  const { player, minPrice } = listed().find((l) => l.player.rarity === 'GOLD')!;
  assert.equal(minPrice, AUCTION_RULES.rarityPrices.GOLD);
  refused(1, { type: 'SQUAD_NOMINATE', playerId: player.player_id });
  ok(0, { type: 'SQUAD_NOMINATE', playerId: player.player_id });
  assert.ok(!listed().some((l) => l.player === player));
  refused(1, { type: 'SQUAD_BID', amount: minPrice });
  ok(1, { type: 'SQUAD_BID', amount: minPrice + AUCTION_RULES.minBidIncrement });
  ok(2, { type: 'SQUAD_PASS' });
  ok(0, { type: 'SQUAD_PASS' });
  assert.equal(match.seatStates[1].coins, AUCTION_RULES.startingCoins - minPrice - AUCTION_RULES.minBidIncrement);

  // The player who makes room is sold next, to anyone but the manager who let them go
  const slotKey = placeFor(1, player);
  const displaced = match.seatStates[1].slots[slotKey]!;
  ok(1, { type: 'SQUAD_ASSIGN_LOT', slotKey });
  assert.equal(auction.activeLot?.player, displaced);
  assert.deepEqual(auction.activeLot?.eligibleSeatIndices, [0, 2]);
  assertNoCardTwice(match);
  ok(2, { type: 'SQUAD_PASS' });
  ok(0, { type: 'SQUAD_PASS' });
  assert.deepEqual(auction.discardMarket, [displaced]);
  assert.equal(auction.nominatorSeatIndex, 1, 'Selling a discarded player uses up no turn');

  // A random player: the manager who drew them bids first, and they leave the match if nobody wants them
  ok(1, { type: 'SQUAD_PICK_RANDOM' });
  assert.equal(auction.activeLot?.activeBidderSeatIndex, 1);
  const random = auction.activeLot!.player;
  for (const seat of [1, 2, 0]) ok(seat, { type: 'SQUAD_PASS' });
  assert.ok(!match.deck.includes(random) && !auction.discardMarket.includes(random));
  assert.equal(auction.nominatorSeatIndex, 2);
  ok(2, { type: 'SQUAD_PASS' });
  assert.equal(auction.nominatorSeatIndex, 0, 'A turn can be ended without buying');
  assertNoCardTwice(match);
}

function testNominationLimit(kind: Kind) {
  // Default limit is 6 nominations per participant
  const def = setUp(kind, 'AUCTION');
  const defSnap = buildSquadSnapshot(def.match, SEATS, 0).auctionState!;
  assert.equal(defSnap.nominationsLimit, 6);
  assert.equal(defSnap.myNominationsRemaining, 6);

  // Custom limit (e.g. 2 nominations) enforced on both SQUAD_NOMINATE and SQUAD_PICK_RANDOM
  const { match, act, ok, refused, placeFor } = setUp(kind, 'AUCTION', undefined, 2);
  const auction = match.auction!;
  const snapStart = buildSquadSnapshot(match, SEATS, 0).auctionState!;
  assert.equal(snapStart.nominationsLimit, 2);
  assert.equal(snapStart.myNominationsRemaining, 2);

  // 1st nomination via market
  const first = match.deck.find((p) => p.rarity === 'BRONZE' && !p.is_legend)!;
  ok(0, { type: 'SQUAD_NOMINATE', playerId: first.player_id });
  assert.equal(buildSquadSnapshot(match, SEATS, 0).auctionState!.myNominationsRemaining, 1);
  ok(1, { type: 'SQUAD_PASS' });
  ok(2, { type: 'SQUAD_PASS' });
  ok(0, { type: 'SQUAD_ASSIGN_LOT', slotKey: placeFor(0, first) });
  while (auction.activeLot) ok(match.activeSeatIndex, { type: 'SQUAD_PASS' });

  // Cycle turns back to seat 0
  while (auction.nominatorSeatIndex !== 0) ok(auction.nominatorSeatIndex, { type: 'SQUAD_PASS' });

  // Direct purchase does NOT spend a nomination
  const dpCard = match.deck.find((p) => p.rarity === 'SILVER' && !p.is_legend)!;
  ok(0, { type: 'SQUAD_DIRECT_PURCHASE', playerId: dpCard.player_id });
  assert.equal(buildSquadSnapshot(match, SEATS, 0).auctionState!.myNominationsRemaining, 1);
  ok(0, { type: 'SQUAD_ASSIGN_LOT', slotKey: placeFor(0, dpCard) });
  while (auction.activeLot) ok(match.activeSeatIndex, { type: 'SQUAD_PASS' });
  while (auction.nominatorSeatIndex !== 0) ok(auction.nominatorSeatIndex, { type: 'SQUAD_PASS' });

  // 2nd nomination via random deck uses final nomination
  ok(0, { type: 'SQUAD_PICK_RANDOM' });
  assert.equal(buildSquadSnapshot(match, SEATS, 0).auctionState!.myNominationsRemaining, 0);
  for (const seat of [0, 1, 2]) ok(seat, { type: 'SQUAD_PASS' });
  while (auction.nominatorSeatIndex !== 0) ok(auction.nominatorSeatIndex, { type: 'SQUAD_PASS' });

  // 3rd attempt via either market nominate or random pick must be refused
  const blocked = match.deck.find((p) => !p.is_legend)!;
  const nomErr = act(0, { type: 'SQUAD_NOMINATE', playerId: blocked.player_id });
  assert.ok(nomErr && nomErr.includes('used all 2 nominations'), `Expected limit error, got: ${nomErr}`);
  const rndErr = act(0, { type: 'SQUAD_PICK_RANDOM' });
  assert.ok(rndErr && rndErr.includes('used all 2 nominations'), `Expected random limit error, got: ${rndErr}`);

  // Seat 0 can still pass turn or lock squad cleanly
  ok(0, { type: 'SQUAD_PASS' });
  refused(0, { type: 'SQUAD_NOMINATE', playerId: blocked.player_id });

  // MultiplayerRoomManager room config clamping + propagation to squad match
  const mgr = new MultiplayerRoomManager(() => {}, () => {});
  const created = mgr.createRoom({
    displayName: 'Host',
    sport: kind === 'nba10' ? 'nba' : 'nfl',
    basketballModeId: MODES.AUCTION,
    nflModeId: MODES.AUCTION,
  } as Parameters<MultiplayerRoomManager['createRoom']>[0]);
  assert.equal(created.room.config.auctionNominations, 6);
  mgr.handleWsMessage(created.room.code, 0, { type: 'UPDATE_CONFIG', patch: { auctionNominations: 0 } });
  assert.equal(mgr.getSnapshotForSeat(created.room.code, 0)!.config.auctionNominations, 1);
  mgr.handleWsMessage(created.room.code, 0, { type: 'UPDATE_CONFIG', patch: { auctionNominations: 99 } });
  assert.equal(mgr.getSnapshotForSeat(created.room.code, 0)!.config.auctionNominations, 20);
  mgr.handleWsMessage(created.room.code, 0, {
    type: 'UPDATE_CONFIG',
    patch: { maxPlayers: 2, fillWithBots: true, auctionNominations: 3 },
  });
  assert.equal(mgr.handleWsMessage(created.room.code, 0, { type: 'START_MATCH' }), null);
  const startedSnap = mgr.getSnapshotForSeat(created.room.code, 0)!.match;
  assert.ok(startedSnap && (startedSnap.kind === 'nba10' || startedSnap.kind === 'nfl11'));
  assert.equal(startedSnap.auctionState!.nominationsLimit, 3);
  assert.equal(startedSnap.auctionState!.myNominationsRemaining, 3);
}

function testOutOfCoins(kind: Kind) {
  const { match, ok, refused, placeFor } = setUp(kind, 'AUCTION', 100);
  match.auction!.prices = { BRONZE: 100, SILVER: 100, GOLD: 100, ELITE: 100, LEGEND: 0 };
  // With no power card left, nobody has anything to wait for once their coins are gone
  for (const seat of [0, 1, 2]) match.seatStates[seat].activatedPowerIds = SQUAD_RULES[kind].powerCards.map((p) => p.id);
  const buy = (seat: number) => {
    const player = match.deck[0];
    ok(seat, { type: 'SQUAD_NOMINATE', playerId: player.player_id });
    ok(seat, { type: 'SQUAD_ASSIGN_LOT', slotKey: placeFor(seat, player) });
  };
  // Nobody can outbid 100, so the first manager wins and is out of coins
  buy(0);
  while (match.auction?.activeLot) ok(match.activeSeatIndex, { type: 'SQUAD_PASS' });
  assert.ok(match.seatStates[0].isLocked);
  refused(0, { type: 'SQUAD_ROULETTE' });
  buy(1);
  while (match.auction?.activeLot) ok(match.activeSeatIndex, { type: 'SQUAD_PASS' });
  assert.equal(match.status, 'PLAYING', 'The last manager goes on until they lock or run out of coins');
  assert.equal(match.activeSeatIndex, 2);
  buy(2);
  assert.equal(match.status, 'ENDED');
}

function testLock(kind: Kind) {
  const { match, ok, refused, placeFor } = setUp(kind, 'AUCTION');
  const auction = match.auction!;
  const put = (seat: number) => {
    const player = match.deck.find((p) => p.rarity === 'GOLD')!;
    ok(seat, { type: 'SQUAD_NOMINATE', playerId: player.player_id });
    return player;
  };
  refused(0, { type: 'SQUAD_CALL_FINISH' });
  // Anyone but the leader can lock while others bid
  const first = put(0);
  refused(0, { type: 'SQUAD_LOCK' });
  ok(1, { type: 'SQUAD_LOCK' });
  refused(1, { type: 'SQUAD_LOCK' });
  refused(1, { type: 'SQUAD_ROULETTE' });
  assert.equal(auction.activeLot?.activeBidderSeatIndex, 2);
  ok(2, { type: 'SQUAD_PASS' });
  refused(0, { type: 'SQUAD_LOCK' });
  ok(0, { type: 'SQUAD_ASSIGN_LOT', slotKey: placeFor(0, first) });
  while (auction.activeLot) ok(match.activeSeatIndex, { type: 'SQUAD_PASS' });
  assert.equal(auction.nominatorSeatIndex, 2, 'A locked manager gets no turn');
  ok(2, { type: 'SQUAD_LOCK' });
  // Alone, a manager can go on for as long as they like, at the lowest price
  for (let i = 0; i < 4; i++) {
    const coins = match.seatStates[0].coins;
    const player = put(0);
    assert.equal(match.seatStates[0].coins, coins - AUCTION_RULES.rarityPrices.GOLD);
    ok(0, { type: 'SQUAD_ASSIGN_LOT', slotKey: placeFor(0, player) });
    assert.equal(match.activeSeatIndex, 0);
  }
  ok(0, { type: 'SQUAD_PASS' });
  assert.equal(match.status, 'PLAYING');
  setTeammates(match, 0, 2);
  setTeammates(match, 1, 3);
  setTeammates(match, 2, 5);
  const before = [0, 1, 2].map((seat) => getSquadScore(match, seat).totalScore);
  ok(0, { type: 'SQUAD_LOCK' });
  assert.equal(match.status, 'ENDED');
  const after = [0, 1, 2].map((seat) => getSquadScore(match, seat).totalScore);
  assert.deepEqual(after, [before[0] - AUCTION_RULES.missingTeammatesPenalty, before[1], before[2]]);
  assert.equal(getSquadScore(match, 2).teammateBonusPoints, 20);
  setTeammates(match, 2, 4);
  assert.equal(getSquadScore(match, 2).teammateBonusPoints, 10);
  setTeammates(match, 2, 5);
  assert.equal(after[match.winnerSeatIndex!], Math.max(...after));
  const { seatSummaries } = buildSquadSnapshot(match, SEATS, 0);
  assert.equal(seatSummaries.find((s) => s.seatIndex === match.winnerSeatIndex)!.rank, 1);
}

function testRoulette(kind: Kind) {
  const { match, ok, refused, placeFor } = setUp(kind, 'AUCTION');
  const before = match.deck.length;
  ok(1, { type: 'SQUAD_ROULETTE' });
  assertNoCardTwice(match);
  const { options, sessionId } = match.seatStates[1].roulette!;
  assert.equal(match.deck.length, before - 3);
  ok(1, { type: 'SQUAD_ROULETTE_SIGN', sessionId, playerId: options[0].player_id, slotKey: placeFor(1, options[0]) });
  assert.equal(match.deck.length, before);
  assertNoCardTwice(match);
  refused(1, { type: 'SQUAD_ROULETTE' });
}

function testRouletteSkip(kind: Kind) {
  const { match, ok, refused } = setUp(kind, 'AUCTION');
  const beforeDeck = match.deck.length;
  const beforeCoins = match.seatStates[1].coins;
  ok(1, { type: 'SQUAD_ROULETTE' });
  const { options, sessionId } = match.seatStates[1].roulette!;
  assert.equal(match.deck.length, beforeDeck - 3);
  assert.equal(match.seatStates[1].coins, beforeCoins - 200);
  refused(1, { type: 'SQUAD_ROULETTE_SKIP', sessionId: 'wrong-session' });
  ok(1, { type: 'SQUAD_ROULETTE_SKIP', sessionId });
  assert.equal(match.seatStates[1].roulette, null);
  assert.equal(match.seatStates[1].rouletteUsed, true);
  assert.equal(match.seatStates[1].coins, beforeCoins - 200);
  assert.equal(match.deck.length, beforeDeck);
  for (const opt of options) {
    assert.ok(match.deck.some((p) => p.player_id === opt.player_id));
  }
  assertNoCardTwice(match);
  refused(1, { type: 'SQUAD_ROULETTE' });
}

function testReveal(kind: Kind) {
  const { match, ok, refused, placeFor } = setUp(kind, 'MYSTERY');
  const isGold = (p: SquadPlayer) => p.base_points >= 5;
  assert.equal(match.discardPile.length, 1);
  setGold(match, 0, 4);
  match.seatStates[0].hotPlayerRevealed = false;
  assert.equal(buildSquadSnapshot(match, SEATS, 0).myHotPlayer, null);
  refused(0, { type: 'SQUAD_HOT_RUSH' });

  const rules = SQUAD_RULES[kind];
  const weak = (slotId: string) => !isGold(match.seatStates[0].slots[slotId]!);
  const fifth = match.deck.find((p) => isGold(p) && rules.findSlots(match.seatStates[0].slots, p).some(weak))!;
  match.deck = [fifth, ...match.deck.filter((p) => p !== fifth)];
  refused(1, { type: 'SQUAD_DRAW', deckId: deckOf(rules, fifth) });
  ok(0, { type: 'SQUAD_DRAW', deckId: deckOf(rules, fifth) });
  assert.equal(match.seatStates[0].drawnCard, fifth);
  ok(0, { type: 'SQUAD_PLACE_DRAWN', slotKey: rules.findSlots(match.seatStates[0].slots, fifth).find(weak)! });
  assert.equal(buildSquadSnapshot(match, SEATS, 0).myHotPlayer, match.hotPlayer);
  assert.equal(match.activeSeatIndex, 1);

  // A card from the discard pile has to be used
  ok(1, { type: 'SQUAD_TAKE_DISCARD' });
  refused(1, { type: 'SQUAD_THROW_DRAWN' });
  ok(1, { type: 'SQUAD_PLACE_DRAWN', slotKey: placeFor(1, match.seatStates[1].drawnCard!) });
  assertNoCardTwice(match);
}

function testHotRush(kind: Kind) {
  const { match, ok, refused, placeFor } = setUp(kind, 'MYSTERY');
  match.seatStates[1].hotPlayerRevealed = true;
  ok(1, { type: 'SQUAD_HOT_RUSH' });
  const card = match.seatStates[1].hotRushCard!;
  assert.ok(isHotTeammate(card, match.hotPlayer));
  const deckId = deckOf(SQUAD_RULES[kind], match.deck[0]);
  refused(0, { type: 'SQUAD_DRAW', deckId });
  assert.equal(buildSquadSnapshot(match, SEATS, 0).mysteryState!.hotRush.card, null);
  assertNoCardTwice(match);
  ok(1, { type: 'SQUAD_HOT_RUSH_PLACE', slotKey: placeFor(1, card) });
  refused(1, { type: 'SQUAD_HOT_RUSH' });
  ok(0, { type: 'SQUAD_DRAW', deckId });
  assertNoCardTwice(match);
}

function testPowerFlip(kind: Kind) {
  const rules = SQUAD_RULES[kind];

  // 1) Flipping an active BONUS card sacrifices its bonus points & POWER_PLAY credit permanently
  const bonusGame = setUp(kind, 'MYSTERY');
  const seat0 = bonusGame.match.seatStates[0];
  seat0.hotPlayerRevealed = false;
  seat0.mysteryFinalObjectiveId = 'POWER_PLAY';
  setTeammates(bonusGame.match, 0, 3);
  grantTwoAutoBonusPowers(bonusGame.match, 0);
  const eligibleBeforeReveal = buildSquadSnapshot(bonusGame.match, SEATS, 0).mysteryState!.powerFlip;
  assert.equal(eligibleBeforeReveal.canTrigger, false);
  bonusGame.refused(0, { type: 'SQUAD_POWER_FLIP', powerId: 'ELITEMAN' });

  seat0.hotPlayerRevealed = true;
  const beforeScore = getSquadScore(bonusGame.match, 0);
  assert.equal(beforeScore.powerBonusPoints > 0, true);
  const beforeObj = buildSquadSnapshot(bonusGame.match, SEATS, 0).mysteryState!.finalObjective;
  assert.ok(beforeObj.current >= 2, 'Two active bonus cards count before Power Flip');

  bonusGame.ok(0, { type: 'SQUAD_POWER_FLIP', powerId: 'ELITEMAN' });
  assert.ok(seat0.powerFlipCard && isHotTeammate(seat0.powerFlipCard, bonusGame.match.hotPlayer));
  assertNoCardTwice(bonusGame.match);

  const afterFlipScore = getSquadScore(bonusGame.match, 0);
  assert.equal(afterFlipScore.powerBonusPoints, beforeScore.powerBonusPoints - 5, 'Flipped bonus points are removed');
  const flippedStatus = buildSquadSnapshot(bonusGame.match, SEATS, 0).myPowerStatuses.find((s) => s.id === 'ELITEMAN')!;
  assert.equal(flippedStatus.flipped, true);
  assert.equal(flippedStatus.state, 'LOCKED');
  const afterObj = buildSquadSnapshot(bonusGame.match, SEATS, 0).mysteryState!.finalObjective;
  assert.equal(afterObj.current, beforeObj.current - 1, 'Flipped bonus card no longer counts toward POWER_PLAY');

  // Cannot draw or use a second Power Flip while Power Flip card is pending
  const pfCard = seat0.powerFlipCard!;
  bonusGame.refused(0, { type: 'SQUAD_DRAW', deckId: deckOf(rules, bonusGame.match.deck[0]) });
  const compatibleSlots = rules.findSlots(seat0.slots, pfCard);
  const targetSlot =
    compatibleSlots.find((id) => !isHotTeammate(seat0.slots[id]!, bonusGame.match.hotPlayer)) ??
    compatibleSlots[0];
  const replacedWasHot = isHotTeammate(seat0.slots[targetSlot]!, bonusGame.match.hotPlayer);
  bonusGame.ok(0, { type: 'SQUAD_POWER_FLIP_PLACE', slotKey: targetSlot });
  assert.ok(Object.values(seat0.slots).includes(pfCard));
  assert.equal(seat0.replacedStartingPlayerIds?.length, 1);
  assert.equal(getSquadScore(bonusGame.match, 0).hotTeammateCount, replacedWasHot ? 3 : 4);
  bonusGame.refused(0, { type: 'SQUAD_POWER_FLIP', powerId: 'CONFERENCE' });
  assertNoCardTwice(bonusGame.match);

  // 2) Flipping a ready TRADE card + Return card without refund
  const tradeGame = setUp(kind, 'MYSTERY');
  const seat1 = tradeGame.match.seatStates[1];
  seat1.hotPlayerRevealed = true;
  const tradeDef = rules.powerCards.find((p) => p.category === 'TRADE' && p.id === 'CLUBSIDE')!;
  setTeammates(tradeGame.match, 1, 3);
  const deckBefore = tradeGame.match.deck.length;
  const eligibleTrade = buildSquadSnapshot(tradeGame.match, SEATS, 1).mysteryState!.powerFlip.eligiblePowerIds;
  assert.ok(eligibleTrade.includes(tradeDef.id), 'CLUBSIDE is eligible to flip when 3 active teammates share a franchise');

  tradeGame.ok(1, { type: 'SQUAD_POWER_FLIP', powerId: tradeDef.id });
  const dealt = seat1.powerFlipCard!;
  assert.ok(dealt && isHotTeammate(dealt, tradeGame.match.hotPlayer));
  assert.equal(tradeGame.match.deck.length, deckBefore - 1);
  assertNoCardTwice(tradeGame.match);

  // Return card returns it to the deck without refunding Power Flip or the flipped trade card
  tradeGame.ok(1, { type: 'SQUAD_POWER_FLIP_RETURN' });
  assert.equal(seat1.powerFlipCard, null);
  assert.equal(tradeGame.match.deck.length, deckBefore);
  assert.ok(tradeGame.match.deck.includes(dealt));
  assert.equal(seat1.powerFlipUsed, true);
  assert.ok(seat1.flippedPowerIds?.includes(tradeDef.id));
  const legend = getAvailableLegends(tradeGame.match)[0];
  tradeGame.refused(1, {
    type: 'SQUAD_TRADE_LEGEND',
    powerId: tradeDef.id,
    slotKey: rules.findSlots(seat1.slots, legend)[0],
    legendId: legend.player_id,
  });
  tradeGame.refused(1, { type: 'SQUAD_POWER_FLIP', powerId: tradeDef.id });
  assertNoCardTwice(tradeGame.match);
}

/** A Legend is a joker: a Hot teammate for whoever has them, but not one a rival can snatch. */
function testLegendJoker(kind: Kind) {
  const rules = SQUAD_RULES[kind];
  const { match, ok } = setUp(kind, 'MYSTERY');
  setTeammates(match, 0, 0);
  setTeammates(match, 1, 0);
  const legend = getAvailableLegends(match)[0];
  assert.equal(isHotTeammate(legend, null), false, 'Nobody has teammates before the Hot Player is known');
  const { slots } = match.seatStates[1];
  const placed = rules.place(slots, legend, rules.findSlots(slots, legend)[0]);
  assert.ok(placed.ok);
  match.seatStates[1].slots = placed.nextSlots;
  const { hotTeammateCount } = scoreSquad(rules, placed.nextSlots, [], match.hotPlayer);
  assert.equal(hotTeammateCount, 1);

  Object.values(match.seatStates[0].slots).forEach((player) => (player!.base_points = legend.base_points));
  match.seatStates[0].hotPlayerRevealed = true;
  grantTwoAutoBonusPowers(match, 0);
  ok(0, { type: 'SQUAD_SNATCH', targetSeatIndex: 1 });
  assert.equal(match.latestSnatchResult?.success, false);
}

function testSnatch(kind: Kind) {
  const rules = SQUAD_RULES[kind];
  const start = (mySquad: 'weaker' | 'equal', shielded = false) => {
    const game = setUp(kind, 'MYSTERY');
    const { match, ok, refused } = game;
    const mine = match.seatStates[0];
    setTeammates(match, 1, 1);
    const wantedSlot = rules.slotIds.find((id) => isHotTeammate(match.seatStates[1].slots[id]!, match.hotPlayer))!;
    const wanted = match.seatStates[1].slots[wantedSlot]!;
    wanted.base_points = 5;
    setGold(match, 0, mySquad === 'weaker' ? 0 : rules.slotIds.length);
    mine.hotPlayerRevealed = false; // A lucky deal can reveal it at once
    refused(0, { type: 'SQUAD_SNATCH', targetSeatIndex: 1 });
    mine.hotPlayerRevealed = true;
    if (shielded) {
      match.seatStates[1].hotPlayerRevealed = true;
      ok(1, { type: 'SQUAD_SHIELD_SET', slotKey: wantedSlot });
      refused(1, { type: 'SQUAD_SHIELD_SET', slotKey: wantedSlot });
    }
    grantTwoAutoBonusPowers(match, 0);
    ok(0, { type: 'SQUAD_SNATCH', targetSeatIndex: 1 });
    return { ...game, wanted, wantedSlot };
  };

  const missed = start('weaker');
  assert.equal(missed.match.pendingSnatch, null, 'A weaker player cannot be given');
  assert.equal(missed.match.latestSnatchResult?.success, false);
  missed.refused(0, { type: 'SQUAD_SNATCH', targetSeatIndex: 1 });

  const blocked = start('equal', true);
  assert.equal(blocked.match.pendingSnatch, null);
  assert.equal(blocked.match.latestSnatchResult?.blockedByShield, true);
  assert.equal(blocked.match.seatStates[1].slots[blocked.wantedSlot], blocked.wanted, 'The shielded player stays');
  blocked.refused(0, { type: 'SQUAD_SNATCH', targetSeatIndex: 1 });

  const { match, ok, wanted } = start('equal');
  const pending = match.pendingSnatch!;
  const seenBy = (seat: number) => buildSquadSnapshot(match, SEATS, seat).mysteryState!.snatch;
  assert.equal(seenBy(1).pending, null, 'Only the manager who chooses sees the choice');
  assert.equal(pending.snatchedPlayer, wanted);
  const [slotKey] = pending.giveSlotIds;
  const given = match.seatStates[0].slots[slotKey]!;
  ok(0, { type: 'SQUAD_SNATCH_SWAP', attemptId: pending.attemptId, slotKey });
  assert.ok(Object.values(match.seatStates[0].slots).includes(wanted));
  assert.ok(Object.values(match.seatStates[1].slots).includes(given));
  assert.equal(seenBy(1).latestResult?.givenPlayer, given);
  assert.equal(seenBy(2).latestResult?.givenPlayer, undefined);
  assertNoCardTwice(match);

  const late = start('equal');
  skipSquadManager(late.match, SEATS);
  assert.equal(late.match.pendingSnatch, null);
  assertNoCardTwice(late.match);
}

/** Mystery only ends with a Final Whistle, and that needs three teammates and the hidden final objective. */
function testMysteryFinish(kind: Kind) {
  const { match, ok, refused } = setUp(kind, 'MYSTERY');
  const me = match.seatStates[0];
  me.mysteryFinalObjectiveId = 'HIGHRATE';
  me.hotPlayerRevealed = true;
  setTeammates(match, 0, 4);
  Object.values(me.slots).forEach((player) => (player!.base_points = 1));
  assert.ok(!getSquadScore(match, 0).canFinishMatch);
  refused(0, { type: 'SQUAD_CALL_FINISH' });

  grantFinishBonusPowers(match, 0);
  assert.ok(getSquadScore(match, 0).canFinishMatch);
  setTeammates(match, 0, 2);
  assert.ok(!getSquadScore(match, 0).canFinishMatch, 'No final whistle with fewer than 3 teammates');
  refused(0, { type: 'SQUAD_CALL_FINISH' });
  setTeammates(match, 0, 4);
  ok(0, { type: 'SQUAD_HOT_RUSH' });
  const card = me.hotRushCard!;
  const slotKey = SQUAD_RULES[kind]
    .findSlots(me.slots, card)
    .sort((a, b) => me.slots[a]!.base_points - me.slots[b]!.base_points)[0];
  ok(0, { type: 'SQUAD_HOT_RUSH_PLACE', slotKey });
  assert.equal(match.status, 'PLAYING', 'A high score does not end the match by itself');
  ok(0, { type: 'SQUAD_CALL_FINISH' });
  assert.equal(match.status, 'ENDED');
  assert.equal(match.winnerSeatIndex, 0);
}

/** Plays one step the way a careful person would, using only what their screen shows. */
function playStep(match: SquadMatch, send: (message: Message) => void) {
  const { mySlots: slots, mySeatIndex: me, mysteryState: mystery, auctionState: auction, triviaState: trivia } = match;
  const rules = SQUAD_RULES[match.kind];
  const points = (slotId: string) =>
    (slots[slotId]?.base_points ?? 0) + (match.myScore.hotTeammateSlotIds.includes(slotId) ? 5 : 0);
  const worth = (card: SquadPlayer) => card.base_points + (isHotTeammate(card, match.myHotPlayer) ? 5 : 0);
  const weakest = (card: SquadPlayer) => rules.findSlots(slots, card).sort((a, b) => points(a) - points(b))[0];
  const helps = (card: SquadPlayer) => worth(card) > points(weakest(card));

  if (mystery?.hotRush.card) return send({ type: 'SQUAD_HOT_RUSH_PLACE', slotKey: weakest(mystery.hotRush.card) });
  if (mystery?.snatch.pending) {
    const { attemptId, compatibleGiveSlotIds, phase, targetCandidates } = mystery.snatch.pending;
    if (phase === 'PICK_TARGET') {
      return send({ type: 'SQUAD_SNATCH_PICK_TARGET', attemptId, targetSlotKey: targetCandidates![0].slotKey });
    }
    return send({ type: 'SQUAD_SNATCH_SWAP', attemptId, slotKey: compatibleGiveSlotIds[0] });
  }
  if (typeof mystery?.busySeatIndex === 'number') return;
  if (trivia?.canIntercept) return send({ type: match.turnNumber % 3 ? 'TRIVIA_INTERCEPT' : 'TRIVIA_PASS_INTERCEPT' });
  if (match.seatSummaries.find((s) => s.seatIndex === me)?.isLocked) return;
  if (match.activeSeatIndex !== me) {
    assert.ok(!trivia?.privateQuestion && !trivia?.privateRewardOptions);
    return;
  }

  if (mystery) {
    if (mystery.drawnCard) {
      const card = mystery.drawnCard;
      return send(helps(card) ? { type: 'SQUAD_PLACE_DRAWN', slotKey: weakest(card) } : { type: 'SQUAD_THROW_DRAWN' });
    }
    if (match.myScore.canFinishMatch) return send({ type: 'SQUAD_CALL_FINISH' });
    if (mystery.hotRush.canTrigger) return send({ type: 'SQUAD_HOT_RUSH' });
    if (mystery.snatch.canActivate) {
      const rival = match.seatSummaries.find((s) => s.seatIndex !== me)!;
      return send({ type: 'SQUAD_SNATCH', targetSeatIndex: rival.seatIndex });
    }
    const [deckId] = Object.entries(mystery.deckCounts).find(([, count]) => count > 0)!;
    return send({ type: 'SQUAD_DRAW', deckId });
  }

  if (trivia) {
    if (trivia.turnPhase === 'KICKOFF') return;
    if (trivia.turnPhase === 'QUESTION_SELECTION') {
      const difficulty = (['HARD', 'MEDIUM', 'EASY'] as const).find((d) => trivia.difficultyAvailability[d].available);
      assert.ok(difficulty, 'No question to pick');
      return send({ type: 'TRIVIA_SELECT_DIFFICULTY', difficulty });
    }
    if (trivia.privateQuestion && trivia.turnPhase === 'QUESTION_ACTIVE') {
      assert.equal(trivia.privateQuestion.correctAnswer, null);
      const question =
        match.kind === 'nfl11'
          ? getNflTriviaQuestionById(trivia.privateQuestion.questionId)!
          : getNbaTriviaQuestionById(trivia.privateQuestion.questionId)!;
      if (trivia.privateQuestion.hotRushAvailable) send({ type: 'TRIVIA_SET_HOT_RUSH', on: true });
      return send({ type: 'TRIVIA_SUBMIT_ANSWER', answer: match.turnNumber % 4 ? question.correctAnswer : 'nobody' });
    }
    const [best] = [...(trivia.privateRewardOptions ?? [])].sort((a, b) => worth(b) - worth(a));
    if (!best) return;
    return send(
      helps(best)
        ? { type: 'TRIVIA_SELECT_REWARD_AND_REPLACE', athleteId: best.player_id, slotKey: weakest(best) }
        : { type: 'TRIVIA_SKIP_REWARD' }
    );
  }

  assert.ok(auction);
  const lot = auction.activeLot;
  if (!lot) {
    const canNominate = auction.myNominationsRemaining > 0;
    const isFine = (l: { player: SquadPlayer; minPrice: number }) => l.minPrice <= auction.myCoins && helps(l.player);
    const taken = new Set(auction.marketTakenIds);
    const pick = canNominate
      ? auction.marketListings.find((l) => !taken.has(l.player.player_id) && isFine(l))
      : undefined;
    return send(pick ? { type: 'SQUAD_NOMINATE', playerId: pick.player.player_id } : { type: 'SQUAD_LOCK' });
  }
  if (lot.phase === 'ASSIGN_SLOT') return send({ type: 'SQUAD_ASSIGN_LOT', slotKey: weakest(lot.player) });
  const amount = lot.highestBidderSeat === null ? lot.basePrice : lot.currentBid + lot.minIncrement;
  send(helps(lot.player) && amount <= Math.min(auction.myCoins, 250) ? { type: 'SQUAD_BID', amount } : { type: 'SQUAD_PASS' });
}

function startRoom(kind: Kind, mode: SquadMode, managers: number) {
  const mgr = new MultiplayerRoomManager(() => {}, () => {});
  const { room, playerToken } = mgr.createRoom({
    displayName: 'Host',
    sport: kind === 'nba10' ? 'nba' : 'nfl',
    basketballModeId: MODES[mode],
    nflModeId: MODES[mode],
  } as Parameters<MultiplayerRoomManager['createRoom']>[0]);
  const guest = mgr.joinRoom(room.code, { displayName: 'Guest' });
  assert.ok(!('error' in guest));
  for (const token of [playerToken, guest.playerToken]) assert.ok(mgr.authenticateSocket(room.code, token));
  mgr.handleWsMessage(room.code, 0, { type: 'UPDATE_CONFIG', patch: { maxPlayers: managers, fillWithBots: true } });
  mgr.handleWsMessage(room.code, 1, { type: 'SET_READY', ready: true });
  assert.equal(mgr.handleWsMessage(room.code, 0, { type: 'START_MATCH' }), null);
  const live = () => {
    const match = mgr['rooms'].get(room.code)?.match;
    assert.ok(match?.kind === 'nba10' || match?.kind === 'nfl11');
    return match;
  };
  const send = (seat: number, msg: Message) => assert.equal(mgr.handleWsMessage(room.code, seat, msg), null, msg.type);
  return { mgr, code: room.code, live, send };
}

/** A full match with two people, bots in the other seats, and maybe a guest who leaves right away. */
function testFullMatch(kind: Kind, mode: SquadMode, managers: number, guestLeaves: boolean) {
  const { mgr, code, live, send } = startRoom(kind, mode, managers);
  assert.ok(mode !== 'AUCTION' || live().seatStates[0].coins === AUCTION_RULES.startingCoins);
  if (mode === 'TRIVIA') send(0, { type: 'TRIVIA_READY' });
  if (guestLeaves) mgr.markDisconnected(code, 1);
  else if (mode === 'TRIVIA') send(1, { type: 'TRIVIA_READY' });

  let steps = 0;
  for (; mgr.getSnapshotForSeat(code, 0)?.status === 'PLAYING'; steps++) {
    assert.ok(steps < 20_000, 'The match never ends');
    for (const seat of guestLeaves ? [0] : [0, 1]) {
      const match = mgr.getSnapshotForSeat(code, seat)?.match;
      assert.ok(match?.kind === 'nba10' || match?.kind === 'nfl11');
      if (match.status === 'PLAYING') playStep(match, (message) => send(seat, message));
    }
    if (steps % 5 === 0) assertNoCardTwice(live());
    assert.ok(Object.values(live().seatStates).every((s) => s.coins >= 0));
    mock.timers.tick(STEP_MS);
  }
  const end = mgr.getSnapshotForSeat(code, 0)!;
  const { finishReason, turnNumber, winnerSeatIndex } = live();
  assert.notEqual(winnerSeatIndex, null);
  if (mode === 'AUCTION') assert.equal(finishReason, 'All squads locked');
  assert.equal(end.leaderboard.length, managers);
  const guest = guestLeaves ? ', one gone' : '';
  console.log(`  ${kind} ${mode} ${managers}P${guest}: ${finishReason} ${turnNumber} turns, ${Math.round((steps * STEP_MS) / 60_000)} minutes`);
  assert.equal(mgr.handleWsMessage(code, 0, { type: 'REMATCH' }), null);
}

/** Without clocks a match waits for a person who is there, however long they take, but not for one who has left. */
function testWaiting(kind: Kind) {
  if (SQUAD_CLOCKS_ON) return;
  const { mgr, code, live } = startRoom(kind, 'MYSTERY', 2);
  mock.timers.tick(60 * 60_000);
  assert.equal(live().activeSeatIndex, 0);
  mgr.markDisconnected(code, 0);
  mock.timers.tick(SQUAD_ABSENT_MANAGER_SEC * 1000 - 100);
  assert.equal(live().activeSeatIndex, 0);
  mock.timers.tick(200);
  assert.equal(live().activeSeatIndex, 1);
  // Nobody is left to play on for
  mgr.markDisconnected(code, 1);
  mock.timers.tick(60 * 60_000);
  assert.equal(live().turnNumber, 2);
}

/** The API spells names its own way and sends no country. */
function testNationalities() {
  assert.equal(getNbaNationality('Luka Dončić'), 'Slovenia');
  assert.equal(getNbaNationality('Jimmy Butler'), 'USA');
  assert.equal(getNbaNationality('Nobody Known'), '');
}

/** With both names in the question, one part of the right name is enough, unless both players share it. */
function testTriviaAnswers() {
  const pairs = getNbaTriviaPool('MEDIUM').filter((q) => q.prompt.startsWith('Between Jamal Murray and '));
  const won = pairs.find((q) => q.correctAnswer === 'Jamal Murray' && !q.prompt.includes('Dejounte'));
  const lost = pairs.find((q) => q.correctAnswer !== 'Jamal Murray' && !q.prompt.includes('Dejounte'));
  assert.ok(won && lost);
  assert.ok(isNbaTriviaAnswerCorrect('Murray', won));
  assert.ok(!isNbaTriviaAnswerCorrect('Murray', lost));
  assert.ok(!isNbaTriviaAnswerCorrect('Jamal Murray', lost));
}

useTestRosters();
testNationalities();
testTriviaAnswers();
testFranchiseTourRemoved();
for (const kind of KINDS) {
  testAutoBonusPowers(kind);
  testDirectPurchase(kind);
  testAuctionRules(kind);
  testNominationLimit(kind);
  testOutOfCoins(kind);
  testLock(kind);
  testRoulette(kind);
  testRouletteSkip(kind);
  testReveal(kind);
  testHotRush(kind);
  testPowerFlip(kind);
  testLegendJoker(kind);
  testSnatch(kind);
  testMysteryFinish(kind);
}
mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() });
for (const kind of KINDS) {
  testWaiting(kind);
  for (const mode of ['MYSTERY', 'AUCTION', 'TRIVIA'] as const) {
    for (const managers of [2, 3, 5]) {
      testFullMatch(kind, mode, managers, false);
      testFullMatch(kind, mode, managers, true);
    }
  }
}
mock.timers.reset();
console.log('NBA and NFL tests passed.');
process.exit(0);
