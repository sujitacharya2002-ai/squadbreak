import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { NFL11_FRANCHISES, NFL11_SLOT_BY_ID, NFL11_SLOT_IDS } from '../data/nfl11Config.ts';
import { getNfl11ActivePlayers, setNfl11LiveActivePlayers } from '../data/nfl11Database.ts';
import { MultiplayerRoomManager } from '../server/multiplayerEngine.ts';
import {
  buildNfl11MatchSnapshot,
  createNfl11Match,
  getAvailableLegends,
  handleNfl11Action,
  handleNfl11TurnTimeout,
  type InternalNfl11Match,
} from '../server/nfl11MatchManager.ts';
import type { Nfl11MatchSnapshot, Nfl11Player } from '../types/nfl11.ts';

const STEP_MS = 500;
const POSITIONS = ['QB', 'RB', 'RB', 'WR', 'WR', 'WR', 'TE', 'DE', 'DT', 'LB', 'LB', 'CB', 'CB', 'S', 'S', 'K'];
const SEATS = [0, 1].map((seatIndex) => ({ seatIndex, displayName: `Manager ${seatIndex}`, isBot: false, isHost: seatIndex === 0, connected: true }));

/** The real roster only comes from the live API, so the tests use a made-up one. */
function useTestRoster() {
  const rows = NFL11_FRANCHISES.flatMap(({ franchise_id: team }) =>
    POSITIONS.map((position, i) => ({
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

/** Every card can be in one place only: a lineup, a hand, the deck, a discard pile, the auction block or the free legends. */
function assertNoCardTwice(match: InternalNfl11Match) {
  const ids = [
    ...match.deck,
    ...match.discardPile,
    ...getAvailableLegends(match),
    ...match.auctionDiscardMarket.map((l) => l.player),
    ...(match.auctionActiveLot ? [match.auctionActiveLot.player] : []),
    ...Object.values(match.seatStates).flatMap((s) => [...NFL11_SLOT_IDS.map((id) => s.slots[id]), s.drawnCard]),
  ].flatMap((card) => (card ? [card.player_id] : []));
  assert.equal(new Set(ids).size, ids.length, 'A card is in two places');
}

/** One person who never touches the game against bots: the match has to go on without them. */
function testIdleManagerCannotStopTheMatch(modeId: 'mode-auction' | 'mode-mystery', managers: number) {
  const manager = new MultiplayerRoomManager(() => {}, () => {});
  const { room } = manager.createRoom({ displayName: 'Idle', sport: 'nfl', nflModeId: modeId } as Parameters<MultiplayerRoomManager['createRoom']>[0]);
  manager.handleWsMessage(room.code, 0, { type: 'UPDATE_CONFIG', patch: { maxPlayers: managers, fillWithBots: true } });
  assert.equal(manager.handleWsMessage(room.code, 0, { type: 'START_MATCH' }), null);
  const live = (manager as unknown as { rooms: Map<string, { match: InternalNfl11Match }> }).rooms.get(room.code)!;

  let turns = 0;
  let steps = 0;
  while (live.match.status === 'PLAYING' && steps < 6000) {
    mock.timers.tick(STEP_MS);
    steps += 1;
    if (steps % 40 === 0) assertNoCardTwice(live.match);
    turns = live.match.turnNumber;
  }
  assert.equal(live.match.status, 'ENDED');
  assert.ok(turns > managers, 'The match never got past the idle manager');
  console.log(`  ${modeId} ${managers}P, one idle: ${live.match.finishReason} ${turns} turns, ${Math.round((steps * STEP_MS) / 60000)} minutes`);
}

function testAuctionListsEveryone() {
  const match = createNfl11Match({ mode: 'AUCTION', seats: SEATS });
  const first = buildNfl11MatchSnapshot(match, SEATS, 0).auctionState!;
  const available = () => {
    const taken = new Set(buildNfl11MatchSnapshot(match, SEATS, 0, false).auctionState!.marketTakenIds);
    return first.marketListings.filter(({ player }) => !taken.has(player.player_id));
  };
  assert.equal(first.marketListings.length, getNfl11ActivePlayers().length);
  assert.equal(available().length, match.deck.length);
  assert.equal(buildNfl11MatchSnapshot(match, SEATS, 0, false).auctionState!.marketListings.length, 0);

  const wanted = available().find(({ minPrice }) => minPrice <= 200)!;
  assert.equal(
    handleNfl11Action(match, SEATS, 0, { type: 'NFL11_AUCTION_NOMINATE', playerId: wanted.player.player_id }),
    null
  );
  assert.equal(match.auctionActiveLot?.player.player_id, wanted.player.player_id);
  assert.ok(!available().some(({ player }) => player.player_id === wanted.player.player_id));

  // Nobody answers: the bid is passed, and the winner's weakest player makes room
  const nominator = match.seatStates[0].coins;
  for (let i = 0; i < 4 && match.auctionActiveLot; i++) handleNfl11TurnTimeout(match, SEATS);
  assert.equal(match.auctionActiveLot, null);
  assert.equal(match.seatStates[0].coins, nominator - wanted.minPrice);
  assertNoCardTwice(match);
}

/** A legend that a manager let go is for sale, so a Legend Trade cannot hand it out as well. */
function testLegendForSaleIsNotFree() {
  const match = createNfl11Match({ mode: 'AUCTION', seats: SEATS });
  const [listed, unsold, free] = getAvailableLegends(match);
  match.auctionDiscardMarket.push({ player: listed, minPrice: 20, discardedBySeat: 0, discardedAt: 0 });
  match.deck.push(unsold);
  const left = getAvailableLegends(match);
  assert.ok(!left.includes(listed) && !left.includes(unsold) && left.includes(free));
}

function testSnatch() {
  const setUp = () => {
    const match = createNfl11Match({ mode: 'MYSTERY', seats: SEATS });
    const [mine, theirs] = [match.seatStates[0], match.seatStates[1]];
    const hot = theirs.slots.QB as Nfl11Player;
    mine.hotPlayer = { ...hot, player_id: 'hot', player_name: 'Hot Player' };
    mine.hotPlayerRevealed = true;
    mine.activatedPowerIds = ['PRO_BOWL', 'CONFERENCE'];
    // Leave one player to find
    for (const id of NFL11_SLOT_IDS) {
      const player = theirs.slots[id];
      if (id !== 'QB' && player?.franchise_id === hot.franchise_id) {
        const at = match.deck.findIndex(
          (p) => p.franchise_id !== hot.franchise_id && p.eligible_positions.includes(NFL11_SLOT_BY_ID[id].eligiblePosition)
        );
        theirs.slots[id] = match.deck[at];
        match.deck[at] = player;
      }
    }
    assert.equal(handleNfl11Action(match, SEATS, 0, { type: 'NFL11_MYSTERY_SNATCH_ATTEMPT', targetSeatIndex: 1 }), null);
    assert.equal(match.pendingSnatch?.snatchedPlayer.player_id, hot.player_id);
    return { match, hot, given: mine.slots.QB as Nfl11Player };
  };
  const snatchOf = (match: InternalNfl11Match, seat: number, seats = SEATS) =>
    (buildNfl11MatchSnapshot(match, seats, seat) as Nfl11MatchSnapshot).mysteryState!.snatch;

  const chosen = setUp();
  const attemptId = chosen.match.pendingSnatch!.attemptId;
  assert.equal(snatchOf(chosen.match, 1).pending, null, 'Only the manager who chooses sees the choice');
  assert.equal(
    handleNfl11Action(chosen.match, SEATS, 0, { type: 'NFL11_MYSTERY_SNATCH_CONFIRM', attemptId, slotKey: 'QB' }),
    null
  );
  assert.equal(chosen.match.seatStates[0].slots.QB?.player_id, chosen.hot.player_id);
  assert.equal(chosen.match.seatStates[1].slots.QB?.player_id, chosen.given.player_id);
  assert.equal(snatchOf(chosen.match, 0).latestResult?.givenPlayer?.player_id, chosen.given.player_id);
  assertNoCardTwice(chosen.match);

  const late = setUp();
  handleNfl11TurnTimeout(late.match, SEATS);
  assert.equal(late.match.pendingSnatch, null);
  assert.equal(late.match.seatStates[0].slots.QB?.player_id, late.hot.player_id, 'Time out makes the swap');
  assertNoCardTwice(late.match);
}

useTestRoster();
testAuctionListsEveryone();
testLegendForSaleIsNotFree();
testSnatch();
mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() });
testIdleManagerCannotStopTheMatch('mode-mystery', 2);
testIdleManagerCannotStopTheMatch('mode-mystery', 5);
testIdleManagerCannotStopTheMatch('mode-auction', 2);
testIdleManagerCannotStopTheMatch('mode-auction', 4);
console.log('NFL tests passed.');
process.exit(0);
