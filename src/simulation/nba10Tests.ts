import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { NBA10_AUCTION_CONFIG, NBA10_MAX_PLAYERS, NBA10_SLOT_IDS } from '../data/nba10Config.ts';
import { getNba10ActivePlayers } from '../data/nba10Database.ts';
import { getNbaNationality } from '../data/nba10Nationalities.ts';
import { findReplaceableSlotIds } from '../engine/nba10Engine.ts';
import { MultiplayerRoomManager } from '../server/multiplayerEngine.ts';
import { createNba10Match, handleNba10Action, handleNba10TurnTimeout, type InternalNba10Match } from '../server/nba10MatchManager.ts';
import type { Nba10MatchMode, Nba10MatchSnapshot } from '../types/nba10.ts';

type Message = Parameters<MultiplayerRoomManager['handleWsMessage']>[2];
type Send = (message: Message) => void;

const MODES = { AUCTION: 'mode-auction', MYSTERY: 'mode-mystery' } as const;
const STEP_MS = 500;

/** Every card can be in one place only: a lineup, a hand, the deck, a discard pile or the auction block. */
function assertNoCardTwice(match: InternalNba10Match) {
  const ids = [
    ...match.deck,
    ...match.discardPile,
    ...match.auctionDiscardMarket.map((l) => l.player),
    ...(match.auctionActiveLot ? [match.auctionActiveLot.player] : []),
    ...Object.values(match.seatStates).flatMap((s) => [
      ...NBA10_SLOT_IDS.map((id) => s.slots[id]),
      s.drawnCard,
      ...(s.rouletteOptions ?? []),
    ]),
  ].flatMap((card) => (card ? [card.player_id] : []));
  const twice = ids.filter((id, index) => ids.indexOf(id) !== index);
  assert.deepEqual(twice, [], 'A card is in two places');
}

/** Plays one step the way a careful person would, using only what their screen shows. */
function playStep(match: Nba10MatchSnapshot, send: Send) {
  const { mySlots: slots, mySeatIndex: me, mysteryState: mystery, auctionState: auction } = match;
  const weakestFirst = (card: Parameters<typeof findReplaceableSlotIds>[1]) =>
    findReplaceableSlotIds(slots, card).sort((a, b) => (slots[a]?.base_points ?? 0) - (slots[b]?.base_points ?? 0));

  if (match.myScore.canFinishMatch) return send({ type: 'NBA10_CALL_FINISH' });
  const bonus = match.myPowerStatuses.find((s) => s.canActivate && s.id !== 'CLUBSIDE' && s.id !== 'GOLDEN_HOOPS');
  if (bonus) return send({ type: 'NBA10_ACTIVATE_BONUS_POWER', powerId: bonus.id });

  if (mystery) {
    const hidden = NBA10_SLOT_IDS.find((id) => !mystery.revealedSlotIds.includes(id));
    if (hidden) return send({ type: 'NBA10_MYSTERY_REVEAL_SLOT', slotKey: hidden });
    if (match.activeSeatIndex !== me) return;
    if (!mystery.drawnCard) return send({ type: 'NBA10_MYSTERY_DRAW' });
    const [slotKey] = weakestFirst(mystery.drawnCard);
    return slotKey && (slots[slotKey]?.base_points ?? 0) < mystery.drawnCard.base_points
      ? send({ type: 'NBA10_MYSTERY_PLACE_DRAWN', slotKey })
      : send({ type: 'NBA10_MYSTERY_DISCARD_DRAWN' });
  }

  assert.ok(auction);
  const lot = auction.activeLot;
  if (!lot) {
    if (auction.nominatorSeatIndex !== me) return;
    const pick = auction.marketListings.find((l) => l.minPrice <= auction.myCoins && weakestFirst(l.player).length > 0);
    return pick
      ? send({ type: 'NBA10_AUCTION_NOMINATE', playerId: pick.player.player_id, openingBid: pick.minPrice })
      : send({ type: 'NBA10_AUCTION_PICK_DECK' });
  }
  if (lot.phase === 'ASSIGN_SLOT') {
    if (lot.winnerSeatIndex === me) send({ type: 'NBA10_AUCTION_ASSIGN_LOT', slotKey: weakestFirst(lot.player)[0] });
  } else if (lot.activeBidderSeatIndex === me) {
    const amount = lot.highestBidderSeat === null ? lot.basePrice : lot.currentBid + lot.minIncrement;
    send(amount <= Math.min(auction.myCoins, 200) ? { type: 'NBA10_AUCTION_PLACE_BID', amount } : { type: 'NBA10_AUCTION_PASS_BID' });
  }
}

/** Full matches on a fast clock, with two people and AI managers in the other seats. */
function testFullMatches(mode: Nba10MatchMode, managers: number, idleGuest: boolean) {
  const mgr = new MultiplayerRoomManager(() => {}, () => {});
  const { room } = mgr.createRoom({ displayName: 'Host', sport: 'nba', basketballModeId: MODES[mode] });
  assert.equal(room.config.auctionBudget, NBA10_AUCTION_CONFIG.defaultStartingCoins);
  mgr.joinRoom(room.code, { displayName: 'Guest' });
  mgr.handleWsMessage(room.code, 0, { type: 'UPDATE_CONFIG', patch: { maxPlayers: managers, fillWithBots: true } });
  mgr.handleWsMessage(room.code, 1, { type: 'SET_READY', ready: true });
  assert.equal(mgr.handleWsMessage(room.code, 0, { type: 'START_MATCH' }), null);

  let steps = 0;
  for (; mgr.getSnapshotForSeat(room.code, 0)?.status === 'PLAYING'; steps++) {
    assert.ok(steps < 3_000, 'The match never ends');
    for (const seat of idleGuest ? [0] : [0, 1]) {
      const match = mgr.getSnapshotForSeat(room.code, seat)?.match;
      assert.ok(match?.kind === 'nba10');
      if (match.status === 'PLAYING') {
        playStep(match, (message) => assert.equal(mgr.handleWsMessage(room.code, seat, message), null, message.type));
      }
    }
    const live = mgr['rooms'].get(room.code)?.match;
    assert.ok(live?.kind === 'nba10');
    assertNoCardTwice(live);
    assert.ok(Object.values(live.seatStates).every((s) => s.coins >= 0));
    mock.timers.tick(STEP_MS);
  }

  const end = mgr.getSnapshotForSeat(room.code, 0);
  assert.ok(end?.match?.kind === 'nba10' && end.match.winnerSeatIndex !== null);
  assert.equal(end.match.revealedSquads?.length, managers);
  assert.equal(end.leaderboard.length, managers);
  const guest = idleGuest ? ', one idle' : '';
  console.log(`  ${mode} ${managers}P${guest}: ${end.match.finishReason} ${end.match.turnNumber} turns, ${Math.round((steps * STEP_MS) / 60_000)} minutes`);

  assert.equal(mgr.handleWsMessage(room.code, 0, { type: 'REMATCH' }), null);
  assert.equal(mgr.getSnapshotForSeat(room.code, 0)?.status, 'PLAYING');
}

/** Nobody can win a player that someone else is looking at in their roulette. */
function testRouletteHoldsItsCards() {
  const seats = [0, 1].map((seatIndex) => ({ seatIndex, displayName: `M${seatIndex}`, isBot: false, isHost: seatIndex === 0, connected: true }));
  const match = createNba10Match({ mode: 'AUCTION', seats });
  const before = match.deck.length;
  assert.equal(handleNba10Action(match, seats, 1, { type: 'NBA10_AUCTION_ROULETTE_ACTIVATE' }), null);
  assertNoCardTwice(match);
  const { rouletteOptions, rouletteSessionId, slots } = match.seatStates[1];
  assert.ok(rouletteOptions && rouletteSessionId);
  const [slotKey] = findReplaceableSlotIds(slots, rouletteOptions[0]);
  const { player_id: playerId } = rouletteOptions[0];
  assert.equal(handleNba10Action(match, seats, 1, { type: 'NBA10_AUCTION_ROULETTE_CONFIRM', sessionId: rouletteSessionId, playerId, slotKey }), null);
  assertNoCardTwice(match);
  assert.equal(match.deck.length, before - 1);
}

/** The auction offers every player nobody has, and the list goes out again only after it changes. */
function testAuctionListsEveryone() {
  const mgr = new MultiplayerRoomManager(() => {}, () => {});
  const { room } = mgr.createRoom({ displayName: 'Host', sport: 'nba', basketballModeId: MODES.AUCTION });
  mgr.handleWsMessage(room.code, 0, { type: 'UPDATE_CONFIG', patch: { fillWithBots: true } });
  assert.equal(mgr.handleWsMessage(room.code, 0, { type: 'START_MATCH' }), null);
  const auction = (includeMarket: boolean) => {
    const match = mgr.getSnapshotForSeat(room.code, 0, { includeMarket })?.match;
    assert.ok(match?.kind === 'nba10' && match.auctionState);
    return match.auctionState;
  };
  const live = mgr['rooms'].get(room.code)?.match;
  assert.ok(live?.kind === 'nba10');

  const { marketListings, marketVersion } = auction(true);
  const dealt = Object.keys(live.seatStates).length * NBA10_SLOT_IDS.length;
  assert.equal(marketListings.length, getNba10ActivePlayers().length - dealt);
  assert.deepEqual([auction(false).marketListings.length, auction(false).marketUnchanged], [0, true]);

  const { player, minPrice } = marketListings[0];
  assert.equal(
    mgr.handleWsMessage(room.code, 0, { type: 'NBA10_AUCTION_NOMINATE', playerId: player.player_id, openingBid: minPrice }),
    null
  );
  assert.ok(!auction(true).marketListings.some((l) => l.player.player_id === player.player_id));
  assert.notEqual(auction(true).marketVersion, marketVersion);
  assert.equal(mgr.getAuctionMarketVersion(room.code), auction(true).marketVersion);
}

/** The API spells names its own way and sends no country. */
function testNationalities() {
  assert.equal(getNbaNationality('Luka Dončić'), 'Slovenia');
  assert.equal(getNbaNationality('Jimmy Butler'), 'USA');
  assert.equal(getNbaNationality('Nobody Known'), '');
}

/** An idle manager loses the turn, never coins. */
function testIdleNominator() {
  const seats = [0, 1].map((seatIndex) => ({ seatIndex, displayName: `M${seatIndex}`, isBot: false, isHost: seatIndex === 0, connected: true }));
  const match = createNba10Match({ mode: 'AUCTION', seats, auctionBudget: 5000 });
  handleNba10TurnTimeout(match, seats);
  assert.equal(match.activeSeatIndex, 1);
  assert.equal(match.seatStates[0].coins, 5000);
}

function testTriviaIsClosed() {
  const mgr = new MultiplayerRoomManager(() => {}, () => {});
  const { room } = mgr.createRoom({ displayName: 'Host', sport: 'nba', basketballModeId: 'mode-trivia' });
  assert.match(mgr.handleWsMessage(room.code, 0, { type: 'START_MATCH' }) ?? '', /not ready/);
}

testRouletteHoldsItsCards();
testAuctionListsEveryone();
testNationalities();
testIdleNominator();
testTriviaIsClosed();
mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() });
for (const mode of ['MYSTERY', 'AUCTION'] as const) {
  for (let managers = 2; managers <= NBA10_MAX_PLAYERS; managers++) {
    testFullMatches(mode, managers, false);
    testFullMatches(mode, managers, true);
  }
}
mock.timers.reset();
console.log('NBA tests passed.');
process.exit(0);
