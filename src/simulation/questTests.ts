// Quest Mode: every match must go on to its end, whatever the managers do or leave undone.
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { SQUAD_ABSENT_MANAGER_SEC } from '../config/squadConfig.ts';
import { canEnterSquad } from '../data/cricketMatch.ts';
import type { PlayerCard, Position } from '../data/gddData.ts';
import { MultiplayerRoomManager } from '../server/multiplayerEngine.ts';
import type { ClientWsMessage, SoccerMatchSnapshot } from '../types/multiplayer.ts';

mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: Date.now() });

const MODE = 'mode-mystery';
const LEAGUES = [
  { sport: 'soccer', league: 'Premier League' },
  { sport: 'soccer', league: 'World Cup' },
  { sport: 'cricket', league: 'IPL' },
  { sport: 'cricket', league: 'International' },
] as const;
type League = (typeof LEAGUES)[number];

const chance = (share: number) => Math.random() < share;
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

interface LiveMatch {
  activeSeatIndex: number;
  phase: string;
  turnNumber: number;
  discardPile: PlayerCard[];
  decks: Record<Position, PlayerCard[]>;
  mysteryTurnOffer: { seatIndex: number; cards: PlayerCard[]; clueKinds: string[] } | null;
  mysteryHotPlayerOffer: { seatIndex: number } | null;
}

function startRoom({ sport, league }: League, people: number, managers = 4) {
  const mgr = new MultiplayerRoomManager(() => {}, () => {});
  const host = mgr.createRoom({
    displayName: 'Host',
    sport,
    ...(sport === 'cricket' && { cricketLeague: league, cricketModeId: MODE }),
  } as Parameters<typeof mgr.createRoom>[0]);
  const { code } = host.room;
  mgr.authenticateSocket(code, host.playerToken);
  const send = (seat: number, message: ClientWsMessage) => mgr.handleWsMessage(code, seat, message);
  const patch = {
    maxPlayers: managers,
    fillWithBots: true,
    ...(sport === 'soccer' && { soccerRuleIds: [MODE], soccerLeague: league }),
  };
  assert.equal(send(0, { type: 'UPDATE_CONFIG', patch } as ClientWsMessage), null);
  for (let seat = 1; seat < people; seat++) {
    const guest = mgr.joinRoom(code, { displayName: `Guest ${seat}` } as never) as { playerToken: string };
    mgr.authenticateSocket(code, guest.playerToken);
    send(seat, { type: 'SET_READY', ready: true } as ClientWsMessage);
  }
  assert.equal(send(0, { type: 'START_MATCH' }), null);
  const live = () =>
    (mgr as unknown as { rooms: Map<string, { match: LiveMatch }> }).rooms.get(code)!.match;
  const view = (seat: number) => mgr.getSnapshotForSeat(code, seat)!.match as SoccerMatchSnapshot;
  return { mgr, code, send, live, view, isPlaying: () => mgr.getSnapshotForSeat(code, 0)!.status === 'PLAYING' };
}

/** One thing a manager can do now, or nothing when they have to wait. */
function act(m: SoccerMatchSnapshot, seat: number, send: (message: ClientWsMessage) => string | null) {
  const hot = m.mysteryHotPlayerOffer;
  if (hot) {
    if (m.myIsHotPlayerChooser) send({ type: 'MYSTERY_PICK_HOT_PLAYER', offerId: hot.offerId, slotIndex: 0 });
    return;
  }
  const flip = m.powerFlip?.activeEvent;
  if (flip) {
    if (flip.myCard && flip.status === 'DEALT') send({ type: 'MYSTERY_POWER_FLIP_REJECT', eventId: flip.eventId });
    return;
  }
  // A Snatch left open ends by itself
  if (m.snatch?.choosingSeatIndex != null) return;
  if (m.myHotPlayerRevealed && chance(0.15)) {
    const rivals = m.seatSummaries.filter((s) => s.seatIndex !== seat);
    send({ type: 'MYSTERY_SNATCH_ATTEMPT', targetSeatIndex: pick(rivals).seatIndex });
    const powers = m.powerFlip?.eligiblePowerIds ?? [];
    if (powers.length > 0) send({ type: 'MYSTERY_POWER_FLIP_TRIGGER', powerId: pick(powers) });
    return;
  }
  if (m.activeSeatIndex !== seat) return;
  if (m.phase === 'DRAW') {
    if (m.topDiscard && chance(0.3) && !send({ type: 'SOCCER_TAKE_DISCARD' })) return;
    const offer = m.mysteryTurnOffer;
    assert.ok(offer && offer.cards.length > 0, 'My turn, but no cards to pick from');
    assert.equal(send({ type: 'MYSTERY_PICK_TURN_CARD', offerId: offer.offerId, slotIndex: 0 }), null);
    return;
  }
  const drawn = m.myDrawnCard!;
  const points = (key: string) => m.myPitchSlots[key]?.points ?? 0;
  const places = Object.keys(m.myPitchSlots)
    .filter((key) => key.startsWith(`${drawn.position}-`))
    .sort((a, b) => points(a) - points(b));
  const swap = () => places.some((slotKey) => !send({ type: 'SOCCER_SWAP_SLOT', slotKey }));
  if (points(places[0]) <= drawn.points && swap()) return;
  if (send({ type: 'SOCCER_THROW_DRAWN' })) assert.ok(swap(), `${drawn.name} can go neither in nor out`);
}

function testMatchEnds(league: League, people: number, isGuestGone = false) {
  const { mgr, code, send, live, view, isPlaying } = startRoom(league, people);
  if (isGuestGone) mgr.markDisconnected(code, 1);
  const here = Array.from({ length: people }, (_, seat) => seat).filter((seat) => !isGuestGone || seat !== 1);
  let last = '';
  let same = 0;
  while (isPlaying()) {
    for (const seat of here) if (isPlaying()) act(view(seat), seat, (message) => send(seat, message));
    const { turnNumber, activeSeatIndex, phase } = live();
    const now = `${turnNumber} ${activeSeatIndex} ${phase}`;
    same = now === last ? same + 1 : 0;
    last = now;
    assert.ok(same < 120, `Stuck at turn ${now}`);
    mock.timers.tick(700);
  }
  const { finishReason, turnNumber } = view(0);
  console.log(`  ${league.league}, ${people} people${isGuestGone ? ', one gone' : ''}: ${finishReason} ${turnNumber} rounds`);
}

/** The Mystery Deck: three different clues, three players who fit, and an old tap never blocks the turn. */
function testMysteryDeck(league: League) {
  const { send, live, view } = startRoom(league, 2, 2);
  const match = live();
  if (match.mysteryHotPlayerOffer) {
    const seat = match.mysteryHotPlayerOffer.seatIndex;
    send(seat, { type: 'MYSTERY_PICK_HOT_PLAYER', offerId: view(seat).mysteryHotPlayerOffer!.offerId, slotIndex: 0 });
  }
  const seat = match.activeSeatIndex;
  const { cards, clueKinds } = match.mysteryTurnOffer!;
  assert.equal(cards.length, 3);
  assert.equal(new Set(clueKinds).size, 3, 'Three different clues');
  assert.ok(cards.every((card) => canEnterSquad(view(seat).myPitchSlots, card)), 'Every card fits the squad');
  assert.equal(view(1 - seat).mysteryTurnOffer, null, 'A rival does not see the clues');

  match.mysteryTurnOffer = null;
  assert.equal(send(seat, { type: 'MYSTERY_PICK_TURN_CARD', offerId: 'old', slotIndex: 0 }), null);
  const offer = view(seat).mysteryTurnOffer!;
  assert.equal(offer.cards.length, 3, 'New cards after an old tap');
  assert.equal(send(seat, { type: 'MYSTERY_PICK_TURN_CARD', offerId: offer.offerId, slotIndex: 1 }), null);
  assert.ok(view(seat).myDrawnCard);
  assert.equal(send(seat, { type: 'SOCCER_THROW_DRAWN' }), null);
  assert.equal(match.activeSeatIndex, 1 - seat);
}

/** A match waits for a person who is there, but not for one who has left. */
function testAbsentManager() {
  const { mgr, code, live } = startRoom(LEAGUES[0], 2, 2);
  const waitingSeat = () => live().mysteryHotPlayerOffer?.seatIndex ?? live().activeSeatIndex;
  const seat = waitingSeat();
  mock.timers.tick(60 * 60_000);
  assert.equal(waitingSeat(), seat);
  const before = JSON.stringify([live().mysteryHotPlayerOffer, live().activeSeatIndex]);
  mgr.markDisconnected(code, seat);
  mock.timers.tick(SQUAD_ABSENT_MANAGER_SEC * 1000 + 100);
  assert.notEqual(JSON.stringify([live().mysteryHotPlayerOffer, live().activeSeatIndex]), before);
}

for (const league of LEAGUES) testMysteryDeck(league);
testAbsentManager();
const only = process.argv[2];
for (const league of LEAGUES) {
  if (only && league.league !== only) continue;
  testMatchEnds(league, 1);
  testMatchEnds(league, 2);
  testMatchEnds(league, 2, true);
}
console.log('Quest tests passed');
process.exit(0);
