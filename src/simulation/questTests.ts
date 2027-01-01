// Quest Mode: every match must go on to its end, whatever the managers do or leave undone.
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { SQUAD_ABSENT_MANAGER_SEC } from '../config/squadConfig.ts';
import { canEnterSquad } from '../data/cricketMatch.ts';
import { getMultiplayerSoccerModeDef } from '../data/gameModesRegistry.ts';
import { resolveFormation, type PlayerCard, type Position } from '../data/gddData.ts';
import { isLegendCard } from '../data/playerMetadata.ts';
import { scoreSinglePlayerSquad } from '../engine/matchEngine.ts';
import { createInitialMatchPowerState } from '../engine/powerCardEngine.ts';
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

/** Quest Mode: one Snatch per match (miss or blocked consumes it) and one-player Shield (lost if given away). */
function testSnatchAndShieldRules() {
  const { send, live, view } = startRoom(LEAGUES[0], 2, 2);
  const match = live() as LiveMatch & {
    specialCard: PlayerCard | null;
    mysteryHotPlayerOffer: { seatIndex: number; cards?: PlayerCard[] } | null;
    seatMatches: Record<
      number,
      {
        hotPlayerRevealed: boolean;
        shieldUsed?: boolean;
        shieldedAthleteId?: string | null;
        pitchSlots: Record<string, PlayerCard | null>;
        drawnCard: PlayerCard | null;
      }
    >;
    snatch?: {
      usedBySeats: number[];
      snatchedAthleteIds: string[];
      lastResultBySeat: Record<number, { success: boolean; blockedByShield?: boolean }>;
    };
  };

  // Unlock Hot Player if pending, otherwise assign a real non-Legend card from the deck as Hot Player
  if (match.mysteryHotPlayerOffer) {
    const chooser = match.mysteryHotPlayerOffer.seatIndex;
    assert.equal(
      send(chooser, {
        type: 'MYSTERY_PICK_HOT_PLAYER',
        offerId: view(chooser).mysteryHotPlayerOffer!.offerId,
        slotIndex: 0,
      }),
      null
    );
  }
  const allDeckCards: PlayerCard[] = [
    ...match.decks.GK,
    ...match.decks.DEF,
    ...match.decks.MID,
    ...match.decks.ATK,
  ];
  if (!match.specialCard) {
    match.specialCard = allDeckCards.find((c) => !isLegendCard(c) && c.club) ?? allDeckCards[0];
  }
  const special = match.specialCard!;
  assert.ok(special, 'Hot Player should be set');
  const sm0 = match.seatMatches[0];
  const sm1 = match.seatMatches[1];
  sm0.hotPlayerRevealed = true;
  sm1.hotPlayerRevealed = true;

  // Build deterministic non-Legend cards from a real base template
  const baseCard = { ...special };
  const makeCard = (
    id: string,
    pos: Position,
    club: string,
    rarity: 'SILVER' | 'GOLD'
  ): PlayerCard => ({
    ...baseCard,
    athleteId: id,
    variantId: id,
    name: `Test ${id}`,
    position: pos,
    club,
    tier: rarity === 'GOLD' ? 'GOLD' : 'SILVER',
    points: rarity === 'GOLD' ? 5 : 3,
    rating: rarity === 'GOLD' ? 84 : 78,
    baseScore: rarity === 'GOLD' ? 5 : 3,
  } as PlayerCard);

  const tmClub = special.club;
  const otherClub = 'ZZ_OTHER_CLUB_FC';

  // Put zero Hot Teammates on seat 1 so seat 0's Snatch MUST miss
  for (const key of Object.keys(sm1.pitchSlots)) {
    const pos = key.split('-')[0] as Position;
    sm1.pitchSlots[key] = makeCard(`s1-miss-${key}`, pos, otherClub, 'SILVER');
  }
  for (const key of Object.keys(sm0.pitchSlots)) {
    const pos = key.split('-')[0] as Position;
    sm0.pitchSlots[key] = makeCard(`s0-miss-${key}`, pos, otherClub, 'GOLD');
  }

  // 1) Snatch miss consumes the single Snatch ("u miss u miss")
  assert.equal(send(0, { type: 'MYSTERY_SNATCH_ATTEMPT', targetSeatIndex: 1 }), null);
  assert.equal(view(0).snatch?.myUsed, true, 'Missed Snatch must be consumed');
  assert.equal(view(0).snatch?.buttonState, 'USED');
  assert.equal(view(0).snatch?.myLastResult?.success, false);
  assert.equal(view(0).snatch?.myLastResult?.blockedByShield, false);
  assert.ok(
    send(0, { type: 'MYSTERY_SNATCH_ATTEMPT', targetSeatIndex: 1 }),
    'Second Snatch attempt after a miss must be rejected'
  );

  // 2) Shield protects 1 player, blocks Snatch, consumes attacker's Snatch, and STAYS active
  const tmKey = Object.keys(sm0.pitchSlots).find((k) => k.startsWith('MID-'))!;
  sm0.pitchSlots[tmKey] = makeCard('s0-tm-shielded', 'MID', tmClub, 'SILVER');
  sm1.pitchSlots[tmKey] = makeCard('s1-attacker-mid', 'MID', otherClub, 'GOLD');

  assert.equal(send(0, { type: 'MYSTERY_SHIELD_SET', slotKey: tmKey }), null);
  assert.equal(view(0).myShield?.used, true);
  assert.equal(view(0).myShield?.active, true);
  assert.equal(view(0).myShield?.shieldedSlotKey, tmKey);

  // Seat 1 attempts Snatch on seat 0 whose only Hot Teammate is shielded
  assert.equal(send(1, { type: 'MYSTERY_SNATCH_ATTEMPT', targetSeatIndex: 0 }), null);
  assert.equal(view(1).snatch?.myUsed, true, 'Blocked Snatch must be consumed');
  assert.equal(view(1).snatch?.myLastResult?.success, false);
  assert.equal(view(1).snatch?.myLastResult?.blockedByShield, true);
  assert.ok(
    send(1, { type: 'MYSTERY_SNATCH_ATTEMPT', targetSeatIndex: 0 }),
    'Second Snatch attempt after shield block must be rejected'
  );
  assert.equal(view(0).myShield?.active, true, 'Shield stays active after blocking a Snatch');

  // Cannot place a second Shield on another Hot Teammate
  const secondTmKey = Object.keys(sm0.pitchSlots).find((k) => k.startsWith('DEF-'))!;
  sm0.pitchSlots[secondTmKey] = makeCard('s0-tm-second', 'DEF', tmClub, 'SILVER');
  assert.ok(
    send(0, { type: 'MYSTERY_SHIELD_SET', slotKey: secondTmKey }),
    'Cannot shield a second player in the same match'
  );

  // 3) Giving away the shielded player via SOCCER_SWAP_SLOT permanently removes the Shield
  match.activeSeatIndex = 0;
  match.phase = 'SWAP_OR_THROW';
  sm0.drawnCard = makeCard('s0-replacement-mid', 'MID', otherClub, 'GOLD');
  assert.equal(send(0, { type: 'SOCCER_SWAP_SLOT', slotKey: tmKey }), null);
  assert.equal(view(0).myShield?.active, false, 'Shield must disappear once the shielded player leaves');
  assert.equal(view(0).myShield?.used, true, 'Shield remains permanently used after being lost');
  assert.equal(view(0).myShield?.canActivate, false, 'Cannot re-shield after losing the shielded player');
  assert.ok(
    send(0, { type: 'MYSTERY_SHIELD_SET', slotKey: secondTmKey }),
    'Still cannot place another Shield after losing the first'
  );

  // 4) Giving away your own shielded player via MYSTERY_SNATCH_CONFIRM also permanently removes the Shield
  if (match.snatch) {
    match.snatch.usedBySeats = [];
    match.snatch.snatchedAthleteIds = [];
  }
  sm0.shieldUsed = false;
  sm0.shieldedAthleteId = null;
  const atkKey = Object.keys(sm0.pitchSlots).find((k) => k.startsWith('ATK-'))!;
  sm0.pitchSlots[atkKey] = makeCard('s0-my-shielded-atk', 'ATK', tmClub, 'GOLD');
  sm1.pitchSlots[atkKey] = makeCard('s1-rival-tm-atk', 'ATK', tmClub, 'SILVER');
  assert.equal(send(0, { type: 'MYSTERY_SHIELD_SET', slotKey: atkKey }), null);
  assert.equal(view(0).myShield?.active, true);
  assert.equal(send(0, { type: 'MYSTERY_SNATCH_ATTEMPT', targetSeatIndex: 1 }), null);
  const pending = view(0).snatch?.myPending;
  assert.ok(pending && pending.phase === 'CHOOSE_SWAP', 'Snatch should enter CHOOSE_SWAP');
  assert.equal(
    send(0, { type: 'MYSTERY_SNATCH_CONFIRM', attemptId: pending!.attemptId, slotKey: atkKey }),
    null
  );
  assert.equal(view(0).myShield?.active, false, 'Giving away shielded player in Snatch must remove Shield');
  assert.equal(view(0).myShield?.used, true, 'Shield remains permanently used after Snatch giveaway');

  // 5) Ending Quest Mode without 3 Hot Teammates deducts 20 points
  const modeDef = getMultiplayerSoccerModeDef(MODE, 'Premier League');
  const frm = resolveFormation('4-3-3');
  const emptyPowerState = createInitialMatchPowerState();
  const slotsZeroTm = Object.fromEntries(
    Object.keys(sm0.pitchSlots).map((k) => {
      const pos = k.split('-')[0] as Position;
      return [k, makeCard(`pen0-${k}`, pos, otherClub, 'GOLD')];
    })
  );
  const scoreWithout3 = scoreSinglePlayerSquad({
    pitchSlots: slotsZeroTm,
    formation: frm,
    mode: modeDef,
    league: 'Premier League',
    specialCard: special,
    powerState: emptyPowerState as never,
    finishType: 'FINAL_WHISTLE',
    isCaller: false,
    hotPlayerUnlocked: true,
    mysteryFinalObjectivePassed: false,
  });
  assert.equal(scoreWithout3.modePenaltyPoints, 20, 'Fewer than 3 Hot Teammates must cost 20 points');
  assert.equal(
    scoreWithout3.totalMatchPoints,
    scoreWithout3.baseSquadPoints + scoreWithout3.directBonusPoints - 20
  );

  const slotsThreeTm = { ...slotsZeroTm };
  for (const key of Object.keys(slotsThreeTm).slice(0, 3)) {
    const pos = key.split('-')[0] as Position;
    slotsThreeTm[key] = makeCard(`pen3-${key}`, pos, tmClub, 'GOLD');
  }
  const scoreWith3 = scoreSinglePlayerSquad({
    pitchSlots: slotsThreeTm,
    formation: frm,
    mode: modeDef,
    league: 'Premier League',
    specialCard: special,
    powerState: emptyPowerState as never,
    finishType: 'FINAL_WHISTLE',
    isCaller: false,
    hotPlayerUnlocked: true,
    mysteryFinalObjectivePassed: false,
  });
  assert.equal(scoreWith3.modePenaltyPoints, 0, '3+ Hot Teammates must incur no missing-teammate penalty');

  console.log('  Snatch, Shield & -20 missing teammates Quest rules passed');
}

for (const league of LEAGUES) testMysteryDeck(league);
testSnatchAndShieldRules();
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
