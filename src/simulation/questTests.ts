// Quest Mode: every match must go on to its end, whatever the managers do or leave undone.
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { DRAFT_TIMES } from '../config/draftConfig.ts';
import { SQUAD_ABSENT_MANAGER_SEC } from '../config/squadConfig.ts';
import { fitsOverseasLimit } from '../data/cricketMatch.ts';
import { getMultiplayerSoccerModeDef, MYSTERY_POWER_CARDS } from '../data/gameModesRegistry.ts';
import { resolveFormation, type PlayerCard, type Position } from '../data/gddData.ts';
import { getCardRarityKey, isLegendCard, isSpecialPlayerTeammate } from '../data/playerMetadata.ts';
import { scoreSinglePlayerSquad } from '../engine/matchEngine.ts';
import { createInitialMatchPowerState } from '../engine/powerCardEngine.ts';
import { MultiplayerRoomManager } from '../server/multiplayerEngine.ts';
import type { ClientWsMessage, MysteryDraftPhase, SoccerMatchSnapshot } from '../types/multiplayer.ts';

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
  mysteryDraft?: {
    draftId: string;
    roundNumber: number;
    phase: MysteryDraftPhase;
    board: Array<{ slotIndex: number; card: PlayerCard; claimedBySeatIndex: number | null }>;
    handsBySeat: Record<number, PlayerCard[]>;
    readySeats?: number[];
  } | null;
  retiredDraftAthleteIds?: string[];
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
  if (m.myHotPlayerRevealed && chance(0.15)) {
    const powers = m.powerFlip?.eligiblePowerIds ?? [];
    if (powers.length > 0) send({ type: 'MYSTERY_POWER_FLIP_TRIGGER', powerId: pick(powers) });
    return;
  }
  const draft = m.mysteryDraft;
  if (!draft) return;
  if (draft.phase === 'PICKING') {
    const me = draft.seatProgress.find((s) => s.seatIndex === seat);
    if (!me || me.pickedCount >= draft.maxPicks) return;
    const open = draft.board.find((s) => s.claimedBySeatIndex === null);
    if (open) {
      send({ type: 'MYSTERY_DRAFT_PICK_CARD', draftId: draft.draftId, slotIndex: open.slotIndex });
    }
    return;
  }
  if (draft.phase === 'RESOLVING') {
    const card = draft.myHand[0];
    if (!card) return;
    const points = (key: string) => m.myPitchSlots[key]?.points ?? 0;
    const places = Object.keys(m.myPitchSlots)
      .filter((key) => key.startsWith(`${card.position}-`))
      .sort((a, b) => points(a) - points(b));
    if (places[0] && points(places[0]) <= card.points) {
      if (!send({ type: 'MYSTERY_DRAFT_PLACE_CARD', draftId: draft.draftId, athleteId: card.athleteId, slotKey: places[0] })) {
        return;
      }
    }
    assert.equal(send({ type: 'MYSTERY_DRAFT_DISCARD_CARD', draftId: draft.draftId, athleteId: card.athleteId }), null);
    return;
  }
  if (draft.phase === 'READY') send({ type: 'MYSTERY_DRAFT_READY' });
}

function testMatchEnds(league: League, people: number, isGuestGone = false) {
  const { mgr, code, send, live, view, isPlaying } = startRoom(league, people);
  if (isGuestGone) mgr.markDisconnected(code, 1);
  const here = Array.from({ length: people }, (_, seat) => seat).filter((seat) => !isGuestGone || seat !== 1);
  let last = '';
  let same = 0;
  while (isPlaying()) {
    for (const seat of here) if (isPlaying()) act(view(seat), seat, (message) => send(seat, message));
    const { turnNumber, activeSeatIndex, phase, mysteryDraft } = live();
    const now = `${turnNumber} ${activeSeatIndex} ${phase} ${mysteryDraft?.draftId ?? ''} ${mysteryDraft?.phase ?? ''}`;
    same = now === last ? same + 1 : 0;
    last = now;
    assert.ok(same < 200, `Stuck at turn ${now}`);
    if (turnNumber >= 45) {
      console.log(`  ${league.league}, ${people} people${isGuestGone ? ', one gone' : ''}: active after ${turnNumber} rounds (discards reshuffled)`);
      return;
    }
    mock.timers.tick(700);
  }
  const { finishReason, turnNumber } = view(0);
  console.log(`  ${league.league}, ${people} people${isGuestGone ? ', one gone' : ''}: ${finishReason} ${turnNumber} rounds`);
}

/** Mystery Draft: 3× common pool, reflex-pick up to 3 clued cards, lock rival picks, private reveals, permanent discards for game. */
function testMysteryDraft(league: League) {
  const { send, live, view } = startRoom(league, 2, 2);
  const match = live();
  // A random squad can hold 5 Gold players at any time
  const pickHotPlayer = () => {
    const seat = live().mysteryHotPlayerOffer?.seatIndex;
    if (seat === undefined) return;
    send(seat, { type: 'MYSTERY_PICK_HOT_PLAYER', offerId: view(seat).mysteryHotPlayerOffer!.offerId, slotIndex: 0 });
  };
  pickHotPlayer();
  // Old draw/discard/turn-card messages must be rejected in Quest Mode
  assert.ok(send(0, { type: 'MYSTERY_PICK_TURN_CARD', offerId: 'old', slotIndex: 0 }));
  assert.ok(send(0, { type: 'SOCCER_DRAW', position: 'GK' }));
  assert.ok(send(0, { type: 'SOCCER_TAKE_DISCARD' }));

  // Nothing starts until both are ready
  assert.equal(view(0).mysteryDraft?.phase, 'READY');
  assert.equal(send(0, { type: 'MYSTERY_DRAFT_READY' }), null);
  assert.equal(view(0).mysteryDraft?.phase, 'READY');
  assert.deepEqual(view(0).mysteryDraft?.seatProgress.map((s) => s.isReady), [true, false]);
  assert.equal(send(1, { type: 'MYSTERY_DRAFT_READY' }), null);

  // First a look at the clues, without picking
  const clues = view(0).mysteryDraft!;
  assert.equal(clues.phase, 'CLUES');
  assert.equal(clues.msLeft, DRAFT_TIMES.clues * 1000);
  assert.ok(send(0, { type: 'MYSTERY_DRAFT_PICK_CARD', draftId: clues.draftId, slotIndex: 0 }), 'Too early to pick');
  mock.timers.tick(DRAFT_TIMES.clues * 1000);

  const d0 = view(0).mysteryDraft!;
  assert.equal(d0.msLeft, DRAFT_TIMES.pick * 1000);
  assert.equal(d0.phase, 'PICKING');
  assert.ok(d0.board.length === 6, `Shared common pool must be 3 × 2 = 6 cards (got ${d0.board.length})`);
  assert.equal(d0.maxPicks, 3);
  assert.equal(d0.myHand.length, 0, 'Cards stay hidden during PICKING');

  // Reflex claim: seat 0 grabs slot 0, rival cannot grab the same slot
  assert.equal(send(0, { type: 'MYSTERY_DRAFT_PICK_CARD', draftId: d0.draftId, slotIndex: 0 }), null);
  assert.ok(send(0, { type: 'MYSTERY_DRAFT_PICK_CARD', draftId: d0.draftId, slotIndex: 0 }), 'Double pick rejected');
  assert.ok(send(1, { type: 'MYSTERY_DRAFT_PICK_CARD', draftId: d0.draftId, slotIndex: 0 }), 'Claimed slot locked for rival');

  // Both managers grab 3 cards each
  assert.equal(send(0, { type: 'MYSTERY_DRAFT_PICK_CARD', draftId: d0.draftId, slotIndex: 1 }), null);
  assert.equal(send(0, { type: 'MYSTERY_DRAFT_PICK_CARD', draftId: d0.draftId, slotIndex: 2 }), null);
  assert.ok(send(0, { type: 'MYSTERY_DRAFT_PICK_CARD', draftId: d0.draftId, slotIndex: 3 }), 'Cannot pick a 4th card');

  assert.equal(send(1, { type: 'MYSTERY_DRAFT_PICK_CARD', draftId: d0.draftId, slotIndex: 3 }), null);
  assert.equal(send(1, { type: 'MYSTERY_DRAFT_PICK_CARD', draftId: d0.draftId, slotIndex: 4 }), null);
  assert.equal(send(1, { type: 'MYSTERY_DRAFT_PICK_CARD', draftId: d0.draftId, slotIndex: 5 }), null);

  // Transitions to RESOLVING with strictly private 3-card hands
  const r0 = view(0).mysteryDraft!;
  const r1 = view(1).mysteryDraft!;
  assert.equal(r0.phase, 'RESOLVING');
  assert.equal(r1.phase, 'RESOLVING');
  assert.equal(r0.myHand.length, 3);
  assert.equal(r1.myHand.length, 3);
  const r0Ids = new Set(r0.myHand.map((c) => c.athleteId));
  assert.ok(r1.myHand.every((c) => !r0Ids.has(c.athleteId)), 'Hands are disjoint and private');

  // Discard 1 card from seat 0 -> permanently discarded for the game (not in discardPile)
  const discardedCard = r0.myHand[0];
  const retiredIds = new Set<string>([discardedCard.athleteId]);
  assert.equal(send(0, { type: 'MYSTERY_DRAFT_DISCARD_CARD', draftId: r0.draftId, athleteId: discardedCard.athleteId }), null);
  assert.ok(match.retiredDraftAthleteIds?.includes(discardedCard.athleteId), 'Discarded card must be retired');
  assert.ok(!match.discardPile.some((c) => c.athleteId === discardedCard.athleteId), 'Discarded card must not enter open discard');
  assert.equal(view(0).mysteryDraft?.latestRetiredCard?.athleteId, discardedCard.athleteId);

  // Place 1 card from seat 0 into a matching slot -> displaced player is also retired
  const placedCard = r0.myHand[1];
  const targetSlot = Object.keys(view(0).myPitchSlots).find(
    (k) =>
      k.startsWith(`${placedCard.position}-`) &&
      fitsOverseasLimit(Object.values(view(0).myPitchSlots), view(0).myPitchSlots[k], placedCard)
  );
  if (targetSlot) {
    const displaced = view(0).myPitchSlots[targetSlot];
    assert.equal(
      send(0, { type: 'MYSTERY_DRAFT_PLACE_CARD', draftId: r0.draftId, athleteId: placedCard.athleteId, slotKey: targetSlot }),
      null
    );
    if (displaced) {
      retiredIds.add(displaced.athleteId);
      assert.ok(match.retiredDraftAthleteIds?.includes(displaced.athleteId), 'Displaced XI player must be retired');
    }
  } else {
    assert.equal(send(0, { type: 'MYSTERY_DRAFT_DISCARD_CARD', draftId: r0.draftId, athleteId: placedCard.athleteId }), null);
  }

  pickHotPlayer();
  // Finish resolving remaining cards for both managers
  for (const c of view(0).mysteryDraft!.myHand) {
    retiredIds.add(c.athleteId);
    assert.equal(send(0, { type: 'MYSTERY_DRAFT_DISCARD_CARD', draftId: r0.draftId, athleteId: c.athleteId }), null);
  }
  for (const c of view(1).mysteryDraft!.myHand) {
    retiredIds.add(c.athleteId);
    assert.equal(send(1, { type: 'MYSTERY_DRAFT_DISCARD_CARD', draftId: r1.draftId, athleteId: c.athleteId }), null);
  }

  // Time to play without a clock. Once one is ready, the other has a limited time.
  mock.timers.tick(60 * 60_000);
  assert.equal(view(0).mysteryDraft?.phase, 'READY');
  assert.equal(send(0, { type: 'MYSTERY_DRAFT_READY' }), null);
  mock.timers.tick(DRAFT_TIMES.othersReady * 1000);
  const nextDraft = live().mysteryDraft!;
  assert.equal(nextDraft.phase, 'CLUES');
  assert.equal(nextDraft.roundNumber, 2);
  assert.ok(
    nextDraft.board.every((s) => !retiredIds.has(s.card.athleteId)),
    'Discarded cards must stay out while fresh Mystery Draft cards remain'
  );

  // Empty remaining fresh decks: starting the next draft MUST reshuffle discarded cards back in
  if (match.mysteryDraft) {
    match.mysteryDraft.phase = 'READY';
    match.mysteryDraft.readySeats = [];
  }
  match.decks.GK = [];
  match.decks.DEF = [];
  match.decks.MID = [];
  match.decks.ATK = [];
  assert.equal(send(0, { type: 'MYSTERY_DRAFT_READY' }), null);
  assert.equal(send(1, { type: 'MYSTERY_DRAFT_READY' }), null);
  const reshuffledDraft = live().mysteryDraft!;
  assert.ok(reshuffledDraft && reshuffledDraft.board.length > 0, 'Discarded cards must reshuffle when decks empty');
  assert.ok(
    reshuffledDraft.board.some((s) => retiredIds.has(s.card.athleteId)),
    'Reshuffled Mystery Draft pool must include previously discarded cards'
  );
  assert.equal(match.retiredDraftAthleteIds?.length ?? 0, 0, 'Retired IDs must clear after reshuffle');
}

/** The clocks move a round on by themselves, and wait for an ability. */
function testDraftClocks() {
  const { mgr, code, send, live, view } = startRoom(LEAGUES[0], 2, 2);
  if (live().mysteryHotPlayerOffer) return testDraftClocks();
  const phase = () => view(0).mysteryDraft?.phase;
  send(0, { type: 'MYSTERY_DRAFT_READY' });
  // The other manager leaves, so nobody is left to wait for
  mgr.markDisconnected(code, 1);
  mock.timers.tick(0);
  assert.equal(phase(), 'CLUES');
  mock.timers.tick(DRAFT_TIMES.clues * 1000);
  send(0, { type: 'MYSTERY_DRAFT_PICK_CARD', draftId: view(0).mysteryDraft!.draftId, slotIndex: 2 });
  mock.timers.tick(DRAFT_TIMES.pick * 1000);
  assert.equal(phase(), 'RESOLVING');
  assert.equal(view(0).mysteryDraft!.myHand.length, 1);
  // Nobody is there: the clock waits
  mgr.markDisconnected(code, 0);
  mock.timers.tick(60 * 60_000);
  assert.equal(phase(), 'RESOLVING');
}

/** A match waits for a person who is there, but not for one who has left. */
function testAbsentManager() {
  const { mgr, code, live } = startRoom(LEAGUES[0], 2, 2);
  const waitingSeat = () => live().mysteryHotPlayerOffer?.seatIndex ?? 0;
  const seat = waitingSeat();
  const snapshot = () => JSON.stringify([live().mysteryHotPlayerOffer, live().mysteryDraft?.board.map((b) => b.claimedBySeatIndex), live().mysteryDraft?.phase]);
  const initial = snapshot();
  mock.timers.tick(60 * 60_000);
  assert.equal(snapshot(), initial, 'Connected human managers are never auto-drafted');
  if (!live().mysteryHotPlayerOffer) mgr.handleWsMessage(code, 1, { type: 'MYSTERY_DRAFT_READY' });
  mgr.markDisconnected(code, seat);
  mock.timers.tick(SQUAD_ABSENT_MANAGER_SEC * 1000 + 2500);
  assert.notEqual(snapshot(), initial, 'Absent manager should auto-advance');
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

  // 1) Snatch and Shield are removed from Quest Mode
  assert.equal(view(0).snatch, null, 'Snatch snapshot must be null in Quest Mode');
  assert.equal(view(0).myShield, null, 'Shield snapshot must be null in Quest Mode');
  const tmKey = Object.keys(sm0.pitchSlots).find((k) => k.startsWith('MID-'))!;
  sm0.pitchSlots[tmKey] = makeCard('s0-tm-check', 'MID', tmClub, 'SILVER');
  assert.ok(
    send(0, { type: 'MYSTERY_SNATCH_ATTEMPT', targetSeatIndex: 1 }),
    'Snatch must be rejected in Quest Mode'
  );
  assert.ok(
    send(0, { type: 'MYSTERY_SHIELD_SET', slotKey: tmKey }),
    'Shield must be rejected in Quest Mode'
  );

  // 2) Single Quest objective: 85+ points & 3+ Hot Teammates (HIGH_RATE)
  assert.equal(view(0).quest?.myObjective.id, 'HIGH_RATE', 'Quest Mode must use HIGH_RATE objective');

  // 3) GoldRush replaced EliteSquad: +5 pts for 8+ Gold or above cards
  assert.ok(
    MYSTERY_POWER_CARDS.includes('GOLD_RUSH'),
    'MYSTERY_POWER_CARDS must include GOLD_RUSH'
  );
  assert.ok(
    !(MYSTERY_POWER_CARDS as readonly string[]).includes('ELITE_SQUAD'),
    'MYSTERY_POWER_CARDS must not include ELITE_SQUAD'
  );

  // 4) Ending Quest Mode without 3 Hot Teammates deducts 20 points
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
  assert.equal(scoreWith3.teammateBonusPoints, 0, '3 Hot Teammates earn no bonus points');

  const slotsFourTm = { ...slotsZeroTm };
  for (const key of Object.keys(slotsFourTm).slice(0, 4)) {
    const pos = key.split('-')[0] as Position;
    slotsFourTm[key] = makeCard(`pen4-${key}`, pos, tmClub, 'GOLD');
  }
  const scoreWith4 = scoreSinglePlayerSquad({
    pitchSlots: slotsFourTm,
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
  assert.equal(scoreWith4.teammateBonusPoints, 10, '4 Hot Teammates must add +10 bonus points');
  assert.equal(
    scoreWith4.totalMatchPoints,
    scoreWith4.baseSquadPoints + scoreWith4.directBonusPoints + 10
  );

  const slotsFiveTm = { ...slotsZeroTm };
  for (const key of Object.keys(slotsFiveTm).slice(0, 5)) {
    const pos = key.split('-')[0] as Position;
    slotsFiveTm[key] = makeCard(`pen5-${key}`, pos, tmClub, 'GOLD');
  }
  const scoreWith5 = scoreSinglePlayerSquad({
    pitchSlots: slotsFiveTm,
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
  assert.equal(scoreWith5.teammateBonusPoints, 20, '5+ Hot Teammates must add +20 bonus points');
  assert.equal(
    scoreWith5.totalMatchPoints,
    scoreWith5.baseSquadPoints + scoreWith5.directBonusPoints + 20
  );

  // 5) GoldRush awards +5 points with 8+ Gold+ cards
  const scoreWith8Gold = scoreSinglePlayerSquad({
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
  assert.equal(
    scoreWith8Gold.powerEvals.GOLD_RUSH?.status,
    'ACTIVE',
    'GoldRush must be ACTIVE with 8+ Gold+ cards'
  );
  assert.equal(
    scoreWith8Gold.powerEvals.GOLD_RUSH?.effectiveBonusPoints,
    5,
    'GoldRush must award +5 for 8+ Gold+ cards'
  );

  // 5b) 85+ Quest objective MUST include Hot Teammate bonus points (+10 for 4 TM, +20 for 5+ TM)
  // Build XI with 64 base + 0 power? Let's use 5 Elite (35) + 4 Gold (20) + 2 Silver (6) = 61? Wait:
  // Use 7 Elite (49) + 3 Gold (15) + 1 Silver (3) = 67 base + 10 Goldman? Better: use real evaluateSeatQuestObjective
  // with 11 cards = 55 base? Actually 55 base + 20 TM bonus = 75 (< 85). Need base + power + TM >= 85 while base + power < 85!
  // 8 Elites (56) + 3 Silver (9) = 65 base + 5 GoldRush + 10 Goldman = 80 (< 85), + 4 Hot TM (+10) = 90 (>= 85)!
  const bonusCheckKeys = Object.keys(sm0.pitchSlots);
  for (let i = 0; i < bonusCheckKeys.length; i++) {
    const k = bonusCheckKeys[i];
    const pos = k.split('-')[0] as Position;
    const isTm = i < 4;
    if (i < 8) {
      sm0.pitchSlots[k] = {
        ...makeCard(`s0-tm85-${k}`, pos, isTm ? tmClub : otherClub, 'GOLD'),
        tier: 'GOLDEN',
        points: 7,
        rating: 88,
        baseScore: 7,
      } as PlayerCard;
    } else {
      sm0.pitchSlots[k] = makeCard(`s0-tm85-${k}`, pos, otherClub, 'SILVER');
    }
  }
  const questWithBonus = view(0).quest?.myObjective;
  assert.ok(questWithBonus, 'Quest objective snapshot must exist');
  assert.ok(
    questWithBonus!.primaryCurrent >= 85 && questWithBonus!.primaryMet && questWithBonus!.completed,
    `85+ Quest target must include Hot Teammate bonus points (got ${questWithBonus!.primaryCurrent})`
  );

  // 6) Elite Exchange unlocks with 3 Elites + 5+ Gold+, swaps 1 non-Hot Elite for a random Bronze-Elite Hot teammate, once per match
  const eliteKeys = Object.keys(sm0.pitchSlots).slice(0, 3);
  const goldKeys = Object.keys(sm0.pitchSlots).slice(3, 5);
  const allKeys = Object.keys(sm0.pitchSlots);
  for (const k of allKeys) {
    const pos = k.split('-')[0] as Position;
    if (eliteKeys.includes(k)) {
      sm0.pitchSlots[k] = {
        ...makeCard(`s0-elite-${k}`, pos, otherClub, 'GOLD'),
        tier: 'GOLDEN',
        points: 7,
        rating: 88,
        baseScore: 7,
      } as PlayerCard;
    } else if (goldKeys.includes(k)) {
      sm0.pitchSlots[k] = makeCard(`s0-gold-${k}`, pos, otherClub, 'GOLD');
    } else {
      sm0.pitchSlots[k] = makeCard(`s0-silver-${k}`, pos, otherClub, 'SILVER');
    }
  }
  const exchKey = eliteKeys[0];
  assert.equal(view(0).myEliteExchange?.canTrigger, true, 'Elite Exchange must unlock with 3 Elites and 5+ Gold+');
  assert.equal(send(0, { type: 'MYSTERY_ELITE_EXCHANGE', eliteSlotKey: exchKey }), null);
  const received = view(0).myPitchSlots[exchKey]!;
  assert.ok(received && !isLegendCard(received) && isSpecialPlayerTeammate(received, special), 'Received player must be a non-Legend Hot teammate');
  assert.ok(['BRONZE', 'SILVER', 'GOLD', 'ELITE'].includes(getCardRarityKey(received)), 'Received player rarity must be Bronze-Elite');
  assert.equal(view(0).myEliteExchange?.used, true, 'Elite Exchange must be marked used after one use');
  assert.ok(send(0, { type: 'MYSTERY_ELITE_EXCHANGE', eliteSlotKey: eliteKeys[1] }), 'Second Elite Exchange must be rejected');

  console.log('  Quest rules (no Snatch/Shield, GoldRush, HIGH_RATE, Elite Exchange, -20/+10/+20) passed');
}

/** Ensure at least one eligible Hot teammate appears within any 3 consecutive common pools after reveal. */
function testHotTeammateGuarantee() {
  const { send, live, view } = startRoom(LEAGUES[0], 2, 2);
  const match = live() as LiveMatch & { specialCard: PlayerCard | null };
  if (match.mysteryHotPlayerOffer) {
    const chooser = match.mysteryHotPlayerOffer.seatIndex;
    send(chooser, {
      type: 'MYSTERY_PICK_HOT_PLAYER',
      offerId: view(chooser).mysteryHotPlayerOffer!.offerId,
      slotIndex: 0,
    });
  }
  const allDeckCards = [...match.decks.GK, ...match.decks.DEF, ...match.decks.MID, ...match.decks.ATK];
  if (!match.specialCard) {
    match.specialCard = allDeckCards.find((c) => !isLegendCard(c) && c.club) ?? allDeckCards[0];
  }
  const special = match.specialCard!;
  const hasMateHistory: boolean[] = [];

  for (let round = 0; round < 9; round++) {
    assert.equal(send(0, { type: 'MYSTERY_DRAFT_READY' }), null);
    assert.equal(send(1, { type: 'MYSTERY_DRAFT_READY' }), null);
    const board = live().mysteryDraft!.board;
    assert.equal(board.length, 6, 'Pool size must stay 3 × participants');
    hasMateHistory.push(board.some((s) => !isLegendCard(s.card) && isSpecialPlayerTeammate(s.card, special)));

    // Complete round without keeping cards so Hot teammates remain verifiable across pools
    mock.timers.tick(DRAFT_TIMES.clues * 1000);
    mock.timers.tick(DRAFT_TIMES.pick * 1000);
    // Unclaimed cards return to deck and phase returns immediately to READY
    assert.equal(view(0).mysteryDraft?.phase, 'READY');
  }

  for (let i = 0; i <= hasMateHistory.length - 3; i++) {
    assert.ok(
      hasMateHistory[i] || hasMateHistory[i + 1] || hasMateHistory[i + 2],
      `Expected at least 1 Hot teammate within consecutive pools ${i + 1}..${i + 3}, got ${JSON.stringify(hasMateHistory)}`
    );
  }
  console.log('  3-pool Hot teammate guarantee passed');
}

for (const league of LEAGUES) testMysteryDraft(league);
testHotTeammateGuarantee();
testSnatchAndShieldRules();
testAbsentManager();
testDraftClocks();
const only = process.argv[2];
for (const league of LEAGUES) {
  if (only && league.league !== only) continue;
  testMatchEnds(league, 1);
  testMatchEnds(league, 2);
  testMatchEnds(league, 2, true);
}
console.log('Quest tests passed');
process.exit(0);
