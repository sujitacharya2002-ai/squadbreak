import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { CRICKET_LEAGUES, CRICKET_MODE_IDS, type CricketCatalogPlayer } from '../data/cricketConfig.ts';
import {
  CRICKET_LEAGUE_NAMES,
  CRICKET_MATCH_CARDS,
  CRICKET_MATCH_LEGENDS,
  CRICKET_FORMATIONS,
  CRICKET_XI,
  fitsOverseasLimit,
  getCricketPlayer,
  hasPlaceForPlayer,
  isOverseasPlayer,
  MAX_OVERSEAS_PLAYERS,
} from '../data/cricketMatch.ts';
import { CRICKET_IPL_PLAYERS, CRICKET_LEGENDS, CRICKET_NATIONAL_PLAYERS } from '../data/cricketPlayers.ts';
import type { PlayerCard, Position } from '../data/gddData.ts';
import { getCardRarityKey, isLegendCard } from '../data/playerMetadata.ts';
import type { ClientWsMessage } from '../types/multiplayer.ts';
import { getMultiplayerSoccerModeDef } from '../data/gameModesRegistry.ts';
import { POWER_CARD_BY_ID, type PowerCardId } from '../data/powerCardsRegistry.ts';
import {
  activateBonusPowerCard,
  createInitialMatchPowerState,
  executeLegendaryTradePower,
  getMatchingLegendsForReplacement,
} from '../engine/powerCardEngine.ts';
import { scoreSinglePlayerSquad } from '../engine/matchEngine.ts';
import { getCricketTriviaPool, getCricketTriviaQuestionById } from '../server/cricketTriviaQuestionBank.ts';
import { MultiplayerRoomManager } from '../server/multiplayerEngine.ts';
import { isTriviaAnswerCorrect, pickTriviaQuestion } from '../server/triviaQuestions.ts';
import {
  CRICKET_BASE_ROLE_WEIGHTS,
  CRICKET_FORMATS,
  CRICKET_LEGEND_MIN_SCORE,
  CRICKET_LEGEND_WEIGHTS,
  CRICKET_ROLE_LIST,
  classifyActiveRarity,
  computeCricketRankings,
  evaluateCricketLegend,
  getFormatRoleWeights,
} from '../engine/cricketRankingEngine.ts';
import { buildBaselineCricketStatsInputs } from '../server/cricketStatsBaseline.ts';

const POSITIONS: Position[] = ['GK', 'DEF', 'MID', 'ATK'];
const MAX_MANAGERS = 5;

function testPlayerList() {
  // Nobody who still plays can be a Legend
  const active = new Set([...CRICKET_IPL_PLAYERS, ...CRICKET_NATIONAL_PLAYERS].map((p) => p.name));
  assert.deepEqual(CRICKET_LEGENDS.filter((p) => active.has(p.name)).map((p) => p.name), []);

  for (const { id } of CRICKET_LEAGUES) {
    const league = CRICKET_LEAGUE_NAMES[id];
    const cards = CRICKET_MATCH_CARDS[league];
    const legends = CRICKET_MATCH_LEGENDS[league];
    const names = [...cards, ...legends].map((c) => c.name.toLowerCase());
    assert.equal(new Set(names).size, names.length, `${league} lists a player twice`);
    assert.equal(new Set([...cards, ...legends].map((c) => c.athleteId)).size, names.length);
    for (const position of POSITIONS) {
      const count = cards.filter((c) => c.position === position).length;
      // Five managers have the five formations between them
      const needed = CRICKET_FORMATIONS.reduce((sum, f) => sum + f.slots[position], 0);
      assert.ok(count > needed + 5, `${league} has only ${count} ${position}`);
      assert.ok(legends.filter((c) => c.position === position).length >= 4, `${league} needs more ${position} Legends`);
    }
  }
  for (const { name, slots } of CRICKET_FORMATIONS) {
    assert.equal(Object.values(slots).reduce((sum, n) => sum + n, 0), 11, name);
  }
}

function testMatchStart() {
  for (const { id } of CRICKET_LEAGUES) {
    for (const modeId of CRICKET_MODE_IDS) {
      for (const maxPlayers of [2, MAX_MANAGERS]) {
        const mgr = new MultiplayerRoomManager(() => {}, () => {});
        const { room } = mgr.createRoom({ displayName: 'Host', sport: 'cricket', cricketLeague: id, cricketModeId: modeId });
        mgr.handleWsMessage(room.code, 0, { type: 'UPDATE_CONFIG', patch: { maxPlayers, fillWithBots: true } });
        const error = mgr.handleWsMessage(room.code, 0, { type: 'START_MATCH' });
        assert.equal(error, null);
        const seen = new Set<string>();
        const formations = new Set<string>();
        for (let seat = 0; seat < maxPlayers; seat++) {
          const match = mgr.getSnapshotForSeat(room.code, seat)?.match;
          assert.ok(match?.kind === 'soccer');
          assert.equal(match.league, CRICKET_LEAGUE_NAMES[id]);
          const formation = CRICKET_FORMATIONS.find((f) => f.id === match.myFormationId);
          assert.ok(formation && !formations.has(formation.id), 'Every manager gets a different formation');
          formations.add(formation.id);
          const squad = Object.entries(match.myPitchSlots) as [string, PlayerCard][];
          assert.equal(squad.length, 11);
          for (const position of POSITIONS) {
            assert.equal(squad.filter(([slot]) => slot.startsWith(`${position}-`)).length, formation.slots[position], formation.name);
          }
          assert.ok(squad.filter(([, card]) => isOverseasPlayer(card)).length <= MAX_OVERSEAS_PLAYERS);
          for (const [slot, card] of squad) {
            const player = getCricketPlayer(card);
            assert.ok(player && player.league === id && player.tier !== 'LEGEND', `${card?.name} in ${slot}`);
            assert.equal(slot.split('-')[0], card.position);
            assert.ok(!seen.has(card.athleteId), `${card.name} is in two squads`);
            seen.add(card.athleteId);
          }
        }
        mgr.handleWsMessage(room.code, 0, { type: 'RETURN_TO_LOBBY' });
      }
    }
  }
}

type Slots = Record<string, PlayerCard | null>;

/** The first player in a league that matches, for one spot of the squad. */
const find = (league: 'International' | 'IPL', position: Position, taken: Slots, filter: (p: CricketCatalogPlayer) => boolean) => {
  const used = new Set(Object.values(taken).map((c) => c?.athleteId));
  const card = CRICKET_MATCH_CARDS[league].find(
    (c) => c.position === position && !used.has(c.athleteId) && filter(getCricketPlayer(c)!)
  );
  assert.ok(card, `${league} has no such ${position}`);
  return card;
};

/** A full squad of Bronze and Silver players, so nothing is active by accident. */
function plainSquad(league: 'International' | 'IPL'): Slots {
  const slots: Slots = {};
  for (const position of POSITIONS) {
    for (let i = 0; i < CRICKET_XI.slots[position]; i++) {
      slots[`${position}-${i}`] = find(league, position, slots, (p) => {
        const team = p.iplTeam ?? p.country;
        const same = Object.values(slots).filter((c) => c?.club === team).length;
        return p.tierPoints <= 3 && same < 2;
      });
    }
  }
  return slots;
}

function testPowerCards() {
  // Each competition has its own cards, the same in both modes, and its own bonus limit
  for (const mode of ['mode-auction', 'mode-mystery']) {
    const international = getMultiplayerSoccerModeDef(mode, 'International');
    const ipl = getMultiplayerSoccerModeDef(mode, 'IPL');
    const titles = (ids: PowerCardId[]) => ids.map((id) => POWER_CARD_BY_ID[id].title).join(', ');
    assert.equal(
      titles(international.allowedPowerCards),
      'Countryman, Gold Duck, Eliteman, Century, Hat-Trick, All-Round Attack, World XI, Stumping'
    );
    assert.equal(
      titles(ipl.allowedPowerCards),
      'Countryman, Clubside, Gold Duck, Eliteman, Century, Hat-Trick, All-Round Attack, Stumping'
    );
    assert.equal(international.maxDirectBonus, 35);
    assert.equal(ipl.maxDirectBonus, 25);
  }

  for (const league of ['International', 'IPL'] as const) {
    const mode = getMultiplayerSoccerModeDef('mode-auction', league);
    const score = (slots: Slots, powerState = createInitialMatchPowerState()) =>
      scoreSinglePlayerSquad({
        mode,
        league,
        pitchSlots: slots,
        formation: CRICKET_XI,
        specialCard: null,
        powerState,
        isCaller: false,
        finishType: null,
      });
    const elite = (slots: Slots, position: Position, index: number, country?: string) => ({
      ...slots,
      [`${position}-${index}`]: find(league, position, slots, (p) => p.tier === 'ELITE' && (!country || p.country === country)),
    });

    // Bonus cards: one short is not enough, then the points come by themselves and go with the players
    const plain = plainSquad(league);
    const bonuses: [PowerCardId, number, Position[]][] = [
      ['ELITEMAN', 5, ['DEF', 'MID', 'ATK']],
      ['CENTURY', 5, ['DEF', 'DEF']],
      ['HAT_TRICK', 5, ['ATK', 'ATK']],
      ['ALL_ROUND_ATTACK', 5, ['MID', 'MID']],
      ['STUMPING', 5, ['GK']],
    ];
    for (const [id, points, positions] of bonuses) {
      let squad = plain;
      positions.forEach((position, i) => {
        const before = score(squad).powerEvals[id];
        assert.equal(before.status, 'RESTRICTED', `${id} with ${i}`);
        assert.equal(before.progress?.current, i);
        squad = elite(squad, position, i % CRICKET_XI.slots[position]);
      });
      assert.equal(score(squad).powerEvals[id].status, 'ACTIVE', id);
      assert.equal(score(squad).directBonusPoints, points);
      assert.equal(score(plain).directBonusPoints, 0);
      const manual = activateBonusPowerCard(id, mode, league, squad, CRICKET_XI, null, createInitialMatchPowerState(), 1);
      assert.equal(manual.ok, false, 'Nothing to turn on by hand');
    }

    // Every bonus card at once, with the same Elite players counting for several
    let best = plain;
    for (const [position, index] of [['GK', 0], ['DEF', 0], ['MID', 0], ['MID', 1]] as const) {
      best = elite(best, position, index);
    }
    if (league === 'International') {
      best = elite(best, 'DEF', 1, 'England');
      best = elite(best, 'ATK', 0, 'South Africa');
      best = elite(best, 'ATK', 1, 'Australia');
      for (const [slot, country] of [['DEF-2', 'Pakistan'], ['DEF-3', 'New Zealand'], ['ATK-2', 'West Indies'], ['ATK-3', 'Sri Lanka']] as const) {
        best = { ...best, [slot]: find(league, slot.split('-')[0] as Position, best, (p) => p.country === country) };
      }
    } else {
      best = elite(elite(elite(best, 'DEF', 1), 'ATK', 0), 'ATK', 1);
    }
    assert.equal(score(best).directBonusPoints, mode.maxDirectBonus);

    if (league === 'International') {
      // World XI turns on at the eighth country, not the seventh
      let squad: Slots = {};
      const seen = new Set<string>();
      for (const [slot, card] of Object.entries(best)) {
        if (seen.size === 7 || !card || seen.has(card.nationality)) continue;
        seen.add(card.nationality);
        squad = { ...squad, [slot]: card };
      }
      assert.equal(score(squad).powerEvals.WORLD_XI.status, 'RESTRICTED');
      const [slot, eighth] = Object.entries(best).find(([, card]) => card && !seen.has(card.nationality))!;
      const world = score({ ...squad, [slot]: eighth }).powerEvals.WORLD_XI;
      assert.equal(world.status, 'ACTIVE');
      assert.equal(world.effectiveBonusPoints, 10);
    }

    // Trade cards: only the qualifying players, only the right Legends, once
    const trades: [PowerCardId, Slots][] = [];
    const team = league === 'IPL' ? 'Chennai Super Kings' : 'India';
    const country = league === 'IPL' ? 'Australia' : 'India';
    let sameTeam = plain;
    for (const slot of ['DEF-0', 'DEF-1', 'ATK-0']) {
      sameTeam = { ...sameTeam, [slot]: find(league, slot.split('-')[0] as Position, sameTeam, (p) => (p.iplTeam ?? p.country) === team) };
    }
    trades.push([league === 'IPL' ? 'FRANCHISE' : 'COUNTRYMAN', sameTeam]);
    if (league === 'IPL') {
      assert.equal(score(plain).powerEvals.COUNTRYMAN.status, 'RESTRICTED', 'Indian players are not countrymen in the IPL');
      let overseas = plain;
      for (const slot of ['MID-0', 'ATK-0', 'ATK-1']) {
        overseas = { ...overseas, [slot]: find(league, slot.split('-')[0] as Position, overseas, (p) => p.country === country) };
      }
      trades.push(['COUNTRYMAN', overseas]);
    }
    let gold = plain;
    for (const slot of ['GK-0', 'DEF-0', 'DEF-1', 'MID-0']) {
      gold = { ...gold, [slot]: find(league, slot.split('-')[0] as Position, gold, (p) => p.tier === 'GOLD') };
    }
    assert.equal(score(elite(gold, 'ATK', 0)).powerEvals.GOLD_DUCK.status, 'RESTRICTED', 'An Elite is not Gold');
    trades.push(['GOLD_DUCK', { ...gold, 'ATK-0': find(league, 'ATK', gold, (p) => p.tier === 'GOLD') }]);

    for (const [id, squad] of trades) {
      const ev = score(squad).powerEvals[id];
      assert.equal(ev.status, 'READY', id);
      const group = ev.tradeGroups[0];
      const legends = (key: string, card: PlayerCard) =>
        getMatchingLegendsForReplacement(id, key, card, league, Object.values(squad).filter((c) => c !== null), {
          restrictToSelectedLeague: true,
        });
      const { slotKey, card } = group.entries.find((entry) => legends(group.groupKey, entry.card).length > 0)!;
      const options = legends(group.groupKey, card);
      assert.ok(options.every((l) => l.league === league && getCricketPlayer(l)?.tier === 'LEGEND'));
      assert.ok(options.some((l) => l.nationality !== country), `${id} takes a Legend from any country`);

      const trade = (slot: string, legend: PlayerCard, slots = squad, powers = createInitialMatchPowerState()) =>
        executeLegendaryTradePower(id, group.groupKey, slot, legend, mode, league, slots, CRICKET_XI, null, powers, 1);
      const outsider = Object.keys(squad).find((key) => !group.entries.some((entry) => entry.slotKey === key))!;
      const anyLegend = CRICKET_MATCH_LEGENDS[league].find((l) => l.position === squad[outsider]!.position)!;
      assert.equal(trade(outsider, anyLegend).ok, false, 'Only a qualifying player can leave');
      const picked = (id === 'COUNTRYMAN' && options.find((l) => l.nationality !== country)) || options[0];
      const done = trade(slotKey, picked);
      assert.ok(done.ok, done.error);
      assert.equal(done.nextPitchSlots[slotKey]?.athleteId, picked.athleteId);
      const after = id === 'GOLD_DUCK' ? 'USED' : 'RESTRICTED';
      assert.equal(score(done.nextPitchSlots, done.nextPowerState).powerEvals[id].status, after);
      assert.equal(score(squad, done.nextPowerState).powerEvals[id].status, after, 'Once per match, country or team');
      if (id !== 'GOLD_DUCK') {
        const groupOf = (c: PlayerCard | null) =>
          c && (id === 'FRANCHISE' ? getCricketPlayer(c)?.iplTeam : c.nationality);
        const secondGroup = id === 'FRANCHISE' ? 'Mumbai Indians' : country === 'Australia' ? 'South Africa' : 'Australia';
        // Three players from a second country or team make the card ready again, for that one only
        let second = done.nextPitchSlots;
        let placed = Object.values(second).filter((c) => groupOf(c) === secondGroup).length;
        for (const key of Object.keys(second)) {
          if (placed >= 3) break;
          if (groupOf(second[key]) === secondGroup || key === slotKey) continue;
          const used = new Set(Object.values(second).map((c) => c?.name));
          const next = CRICKET_MATCH_CARDS[league].find(
            (c) => c.position === second[key]!.position && groupOf(c) === secondGroup && c.tier !== 'LEGEND' && !used.has(c.name),
          );
          if (!next || !fitsOverseasLimit(Object.values(second), second[key], next)) continue;
          second = { ...second, [key]: next };
          placed += 1;
        }
        const again = score(second, done.nextPowerState).powerEvals[id];
        assert.equal(again.status, 'READY', `${id}: a second group`);
        assert.deepEqual(again.tradeGroups.map((g) => g.label), [secondGroup]);
        const secondPitch = Object.values(second).filter((c) => c !== null);
        const [next] = again.tradeGroups[0].entries.flatMap((entry) =>
          getMatchingLegendsForReplacement(id, again.tradeGroups[0].groupKey, entry.card, league, secondPitch, {
            restrictToSelectedLeague: true,
          }).map((legend) => ({ slot: entry.slotKey, legend }))
        );
        const twice = executeLegendaryTradePower(
          id, again.tradeGroups[0].groupKey, next.slot, next.legend, mode, league, second, CRICKET_XI, null, done.nextPowerState, 2
        );
        assert.ok(twice.ok, twice.error);
        assert.equal(twice.nextPowerState.usageCounts[id], 2);
      }
    }
  }
}

function testOverseasLimit() {
  let slots: Slots = {};
  const add = (slot: string, indian: boolean) => {
    slots = { ...slots, [slot]: find('IPL', slot.split('-')[0] as Position, slots, (p) => (p.country === 'India') === indian) };
  };
  ['GK-0', 'DEF-0', 'DEF-1', 'MID-0'].forEach((slot) => add(slot, false));
  ['DEF-2', 'DEF-3', 'MID-1', 'ATK-0', 'ATK-1', 'ATK-2', 'ATK-3'].forEach((slot) => add(slot, true));
  const squad = Object.values(slots);
  const overseas = (position: Position) => find('IPL', position, slots, (p) => p.country !== 'India');
  assert.equal(fitsOverseasLimit(squad, slots['DEF-2'], overseas('DEF')), false, 'A fifth overseas player');
  assert.equal(fitsOverseasLimit(squad, slots['DEF-0'], overseas('DEF')), true, 'One overseas player for another');
  assert.equal(hasPlaceForPlayer(slots, overseas('MID')), true);
  assert.equal(hasPlaceForPlayer(slots, overseas('ATK')), false, 'No overseas bowler to replace');
  assert.equal(hasPlaceForPlayer(slots, find('IPL', 'ATK', slots, (p) => p.country === 'India')), true);
  const foreign = CRICKET_MATCH_CARDS.International.find((c) => c.nationality === 'Australia')!;
  assert.equal(isOverseasPlayer(foreign), false, 'International has no limit');
  const legends = getMatchingLegendsForReplacement('GOLD_DUCK', 'GOLD_DUCK', slots['ATK-0']!, 'IPL', squad as PlayerCard[], {
    restrictToSelectedLeague: true,
  });
  assert.ok(legends.length > 0 && legends.every((l) => l.nationality === 'India'), 'Trades keep the limit too');
}

/** Managers with coins who never buy: the auction still ends, after a warning. */
/** Two people and two bots play an auction until every squad is locked. The guest may leave right away. */
function testAuctionLock(sport: 'soccer' | 'cricket', guestLeaves: boolean) {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() });
  const mgr = new MultiplayerRoomManager(() => {}, () => {});
  const { room, playerToken } = mgr.createRoom({
    displayName: 'Host',
    sport,
    ...(sport === 'cricket' && { cricketLeague: 'IPL', cricketModeId: 'mode-auction' }),
  } as Parameters<MultiplayerRoomManager['createRoom']>[0]);
  const guest = mgr.joinRoom(room.code, { displayName: 'Guest' });
  assert.ok(!('error' in guest));
  for (const token of [playerToken, guest.playerToken]) assert.ok(mgr.authenticateSocket(room.code, token));
  const send = (seat: number, msg: ClientWsMessage) => mgr.handleWsMessage(room.code, seat, msg);
  const patch = { maxPlayers: 4, fillWithBots: true, ...(sport === 'soccer' && { soccerRuleIds: ['mode-auction'] }) };
  send(0, { type: 'UPDATE_CONFIG', patch } as ClientWsMessage);
  send(1, { type: 'SET_READY', ready: true });
  assert.equal(send(0, { type: 'START_MATCH' }), null);
  const read = (seat = 0) => {
    const snapshot = mgr.getSnapshotForSeat(room.code, seat)!;
    assert.ok(snapshot.match?.kind === 'soccer');
    return { status: snapshot.status, match: snapshot.match, auction: snapshot.match.auctionState! };
  };
  // Nobody is hurried to pick a player
  mock.timers.tick(60 * 60_000);
  assert.equal(read().auction.nominatorSeatIndex, 0);
  assert.equal(read().auction.activeLot, null);
  assert.ok(send(0, { type: 'SOCCER_CALL_GAME_UP' }));
  if (guestLeaves) mgr.markDisconnected(room.code, 1);

  // The host buys 6 players, then locks. The guest locks on their first turn, or when they have been gone for a while.
  let bought = 0;
  let steps = 0;
  for (; read().status === 'PLAYING'; steps++) {
    assert.ok(steps < 20_000, 'The auction never ends');
    for (const seat of guestLeaves ? [0] : [0, 1]) {
      const { status, auction, match } = read(seat);
      const lot = auction.activeLot;
      if (status !== 'PLAYING' || auction.lockedSeats!.includes(seat)) continue;
      if (!lot && auction.nominatorSeatIndex === seat) {
        const pick = auction.marketPlayers.find(
          ({ player, price }) =>
            price <= auction.myCoins && hasPlaceForPlayer(match.myPitchSlots, player) && !isLegendCard(player)
        );
        if (seat === 1 || bought === 6 || !pick || (auction.myNominationsRemaining ?? 0) <= 0) assert.equal(send(seat, { type: 'AUCTION_LOCK_SQUAD' }), null);
        else assert.equal(send(seat, { type: 'AUCTION_NOMINATE_PLAYER', athleteId: pick.player.athleteId }), null);
      } else if (lot?.phase === 'ASSIGN_SLOT' && lot.winnerSeatIndex === seat) {
        assert.ok(send(seat, { type: 'AUCTION_LOCK_SQUAD' }), 'Place the player first');
        const placed = Object.keys(match.myPitchSlots).some(
          (slotKey) => send(seat, { type: 'AUCTION_ASSIGN_WON_CARD', slotKey }) === null
        );
        assert.ok(placed);
        bought += 1;
      } else if (lot?.phase === 'BIDDING' && lot.highestBidderSeat === seat) {
        assert.ok(send(seat, { type: 'AUCTION_LOCK_SQUAD' }), 'The leader has to wait');
      } else if (lot?.activeBidderSeatIndex === seat) {
        const amount = lot.currentBid ? lot.currentBid + lot.minIncrement : lot.basePrice;
        if (amount > 200 || send(seat, { type: 'AUCTION_PLACE_BID', amount })) send(seat, { type: 'AUCTION_PASS_BID' });
      }
    }
    mock.timers.tick(200);
  }
  const { match, auction } = read();
  assert.equal(match.finishReason, 'All squads locked');
  assert.deepEqual([...auction.lockedSeats!].sort(), [0, 1, 2, 3]);
  const best = Math.max(...match.seatSummaries.map((s) => s.liveScore));
  for (const s of match.seatSummaries) {
    const { basePoints, powerBonusPts } = match.revealedSquads![s.seatIndex].scoreBreakdown!;
    const count = s.teammatesCount!;
    const teammatePoints = count < 3 ? -20 : count === 3 ? 0 : count === 4 ? 10 : 20;
    assert.equal(s.liveScore, basePoints + powerBonusPts + teammatePoints, `${sport} score of ${s.displayName}`);
    if (s.rank === 1) assert.equal(s.liveScore, best);
  }
  assert.equal(match.seatSummaries.find((s) => s.seatIndex === match.winnerSeat)!.rank, 1);
  const rows = match.seatSummaries.map((s) => `${s.liveScore}P ${s.teammatesCount}TM ${s.coins}C`).join(', ');
  console.log(`  ${sport} auction${guestLeaves ? ', one gone' : ''}: ${match.turnNumber} turns, ${Math.round(steps / 300)} min: ${rows}`);
  mock.timers.reset();
}

function testAuctionNominationsCap(sport: 'soccer' | 'cricket') {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() });
  const mgr = new MultiplayerRoomManager(() => {}, () => {});
  const { room, playerToken } = mgr.createRoom({
    displayName: 'CapHost',
    sport,
    ...(sport === 'cricket' ? { cricketLeague: 'IPL', cricketModeId: 'mode-auction' } : { soccerMode: 'mode-auction' }),
  } as Parameters<MultiplayerRoomManager['createRoom']>[0]);
  assert.equal(room.config.auctionNominations, 6);

  const guest = mgr.joinRoom(room.code, { displayName: 'CapGuest' });
  assert.ok(!('error' in guest));
  for (const token of [playerToken, guest.playerToken]) assert.ok(mgr.authenticateSocket(room.code, token));
  const send = (seat: number, msg: ClientWsMessage) => mgr.handleWsMessage(room.code, seat, msg);

  // Clamping 1..20 via UPDATE_CONFIG
  send(0, { type: 'UPDATE_CONFIG', patch: { auctionNominations: 0 } });
  assert.equal(mgr.getSnapshotForSeat(room.code, 0)!.config.auctionNominations, 1);
  send(0, { type: 'UPDATE_CONFIG', patch: { auctionNominations: 25 } });
  assert.equal(mgr.getSnapshotForSeat(room.code, 0)!.config.auctionNominations, 20);
  send(0, {
    type: 'UPDATE_CONFIG',
    patch: { maxPlayers: 2, fillWithBots: false, auctionNominations: 2, ...(sport === 'soccer' && { soccerRuleIds: ['mode-auction'] }) },
  } as ClientWsMessage);
  send(1, { type: 'SET_READY', ready: true });
  assert.equal(send(0, { type: 'START_MATCH' }), null);

  const read = (seat = 0) => {
    const snap = mgr.getSnapshotForSeat(room.code, seat)!;
    assert.ok(snap.match?.kind === 'soccer');
    return { status: snap.status, match: snap.match, auction: snap.match.auctionState! };
  };
  assert.equal(read(0).auction.config.nominationsPerParticipant, 2);
  assert.equal(read(0).auction.myNominationsUsed, 0);
  assert.equal(read(0).auction.myNominationsRemaining, 2);

  const settleByPassing = () => {
    for (let i = 0; i < 8; i++) {
      const { auction } = read(0);
      const lot = auction.activeLot;
      if (!lot) break;
      if (lot.phase === 'BIDDING' && lot.activeBidderSeatIndex !== null) {
        assert.equal(send(lot.activeBidderSeatIndex, { type: 'AUCTION_PASS_BID' }), null);
      } else if (lot.phase === 'ASSIGN_SLOT' && lot.winnerSeatIndex !== null) {
        const owner = read(lot.winnerSeatIndex);
        const slotKey = Object.keys(owner.match.myPitchSlots).find((k) => k.startsWith(`${lot.player.position}-`))!;
        assert.equal(send(lot.winnerSeatIndex, { type: 'AUCTION_ASSIGN_WON_CARD', slotKey }), null);
      }
    }
  };

  // Nomination 1 via market
  const pick1 = read(0).auction.marketPlayers.find((m) => m.price <= 500)!;
  assert.equal(send(0, { type: 'AUCTION_NOMINATE_PLAYER', athleteId: pick1.player.athleteId }), null);
  assert.equal(read(0).auction.myNominationsRemaining, 1);
  settleByPassing();
  assert.equal(send(1, { type: 'AUCTION_PASS_TURN' }), null);

  // Direct purchase does NOT spend a nomination
  const dpCard = read(0).auction.marketPlayers.find((m) => ['BRONZE', 'SILVER'].includes(getCardRarityKey(m.player)) && m.price <= 500);
  if (dpCard) {
    assert.equal(send(0, { type: 'AUCTION_DIRECT_PURCHASE', athleteId: dpCard.player.athleteId }), null);
    assert.equal(read(0).auction.myNominationsRemaining, 1);
    settleByPassing();
    assert.equal(send(1, { type: 'AUCTION_PASS_TURN' }), null);
  }

  // Nomination 2 via position deck
  assert.equal(read(0).auction.nominatorSeatIndex, 0);
  assert.equal(send(0, { type: 'AUCTION_PICK_DECK', position: 'MID' }), null);
  assert.equal(read(0).auction.myNominationsUsed, 2);
  assert.equal(read(0).auction.myNominationsRemaining, 0);
  settleByPassing();
  assert.equal(send(1, { type: 'AUCTION_PASS_TURN' }), null);

  // 3rd nomination must be refused cleanly for both market and deck pick
  const pickExtra = read(0).auction.marketPlayers[0];
  const errMarket = send(0, { type: 'AUCTION_NOMINATE_PLAYER', athleteId: pickExtra.player.athleteId });
  assert.ok(errMarket && errMarket.includes('used all 2 nominations'), `Expected market limit error, got: ${errMarket}`);
  const errDeck = send(0, { type: 'AUCTION_PICK_DECK', position: 'ATK' });
  assert.ok(errDeck && errDeck.includes('used all 2 nominations'), `Expected deck limit error, got: ${errDeck}`);

  // Pass turn still succeeds cleanly when 0 nominations remain
  assert.equal(send(0, { type: 'AUCTION_PASS_TURN' }), null);
  assert.equal(read(1).auction.nominatorSeatIndex, 1);
  console.log(`  ${sport} auction nomination cap (2/2 enforced): passed`);
  mock.timers.reset();
}

function testTriviaAnswers() {
  const ask = (league: 'INTERNATIONAL' | 'IPL', test: (prompt: string) => boolean) => {
    const question = getCricketTriviaPool(league).find((q) => test(q.prompt));
    assert.ok(question, 'Question not found');
    return { ...question, league: CRICKET_LEAGUE_NAMES[league] };
  };
  const windies = ask('INTERNATIONAL', (p) => p.includes('won the 1975 ICC'));
  for (const right of ['West Indies', 'windies', 'west indes']) assert.ok(isTriviaAnswerCorrect(right, windies), right);
  for (const wrong of ['India', 'Australia', 'x']) assert.ok(!isTriviaAnswerCorrect(wrong, windies), wrong);
  const captain = ask('IPL', (p) => p.startsWith('Who captained Chennai Super Kings to win the 2018'));
  for (const right of ['MS Dhoni', 'dhoni', 'Doni', 'thala']) assert.ok(isTriviaAnswerCorrect(right, captain), right);
  assert.ok(!isTriviaAnswerCorrect('Rohit Sharma', captain));

  // The other player of a two-name question is never right, whatever part of the name is typed
  for (const { id } of CRICKET_LEAGUES) {
    const league = CRICKET_LEAGUE_NAMES[id];
    getCricketTriviaPool(id).forEach((raw, i) => {
      const names = i % 7 === 0 ? /^Between (.+?) and (.+?), /.exec(raw.prompt)?.slice(1) : undefined;
      if (!names) return;
      const other = names.find((name) => name !== raw.correctAnswer)!;
      assert.ok(isTriviaAnswerCorrect(raw.correctAnswer, { ...raw, league }), raw.prompt);
      assert.ok(!isTriviaAnswerCorrect(other, { ...raw, league }), `${other}: ${raw.prompt}`);
    });
    const used = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const question = pickTriviaQuestion(league, 'HARD', used, new Set());
      assert.ok(question && !used.has(question.id), 'A question came back in the same match');
      used.add(question.id);
    }
  }
}

/** Full matches on a fast clock: two people who mostly know the answers, and three bots. */
function testTriviaMatches() {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() });
  for (const { id } of CRICKET_LEAGUES) {
    for (let game = 0; game < 4; game++) {
      const mgr = new MultiplayerRoomManager(() => {}, () => {});
      const { room } = mgr.createRoom({ displayName: 'Host', sport: 'cricket', cricketLeague: id, cricketModeId: 'mode-trivia' });
      mgr.joinRoom(room.code, { displayName: 'Guest' });
      mgr.handleWsMessage(room.code, 0, { type: 'UPDATE_CONFIG', patch: { maxPlayers: MAX_MANAGERS, fillWithBots: true } });
      mgr.handleWsMessage(room.code, 1, { type: 'SET_READY', ready: true });
      assert.equal(mgr.handleWsMessage(room.code, 0, { type: 'START_MATCH' }), null);
      const send = (seat: number, msg: Parameters<typeof mgr.handleWsMessage>[2]) =>
        assert.equal(mgr.handleWsMessage(room.code, seat, msg), null, msg.type);
      send(0, { type: 'TRIVIA_READY' });
      send(1, { type: 'TRIVIA_READY' });

      let steps = 0;
      for (; mgr.getSnapshotForSeat(room.code, 0)?.status === 'PLAYING'; steps++) {
        // Trivia has no match clock, so a rare match goes on for hours. After one hour it only has to be moving.
        if (steps === 7_200) {
          assert.ok((mgr.getSnapshotForSeat(room.code, 0)?.match?.turnNumber ?? 0) > 200, 'The match is stuck');
          break;
        }
        for (const seat of [0, 1]) {
          const match = mgr.getSnapshotForSeat(room.code, seat)?.match;
          assert.ok(match?.kind === 'soccer' && match.triviaState);
          const { triviaState: trivia, myPitchSlots: slots } = match;
          assert.ok(Object.values(slots).filter(isOverseasPlayer).length <= MAX_OVERSEAS_PLAYERS);
          if (match.activeSeatIndex !== seat) {
            assert.equal(trivia.privateQuestion, null);
            assert.equal(trivia.privateRewardOptions, null);
            if (trivia.canIntercept) send(seat, { type: 'TRIVIA_PASS_INTERCEPT' });
            continue;
          }
          if (trivia.turnPhase === 'QUESTION_SELECTION') {
            const difficulty = (['HARD', 'MEDIUM', 'EASY'] as const).find((d) => trivia.difficultyAvailability[d].available);
            assert.ok(difficulty, 'No question to pick');
            send(seat, { type: 'TRIVIA_SELECT_DIFFICULTY', difficulty });
          } else if (trivia.turnPhase === 'QUESTION_ACTIVE' && trivia.privateQuestion) {
            const question = getCricketTriviaQuestionById(trivia.privateQuestion.questionId);
            assert.equal(question?.league, id);
            send(seat, { type: 'TRIVIA_SUBMIT_ANSWER', answer: steps % 4 === 0 ? 'nobody' : question!.correctAnswer });
          } else if (trivia.turnPhase === 'REWARD_SELECTION' && trivia.privateRewardOptions) {
            const swap = trivia.privateRewardOptions
              .flatMap((card) => Object.entries(slots).map(([slotKey, current]) => ({ card, slotKey, current })))
              .filter(({ card, slotKey, current }) => slotKey.startsWith(card.position) && fitsOverseasLimit(Object.values(slots), current, card))
              .sort((a, b) => b.card.points - (b.current?.points ?? 0) - a.card.points + (a.current?.points ?? 0))[0];
            assert.ok(swap, 'A reward that fits nowhere');
            send(seat, { type: 'TRIVIA_SELECT_REWARD_AND_REPLACE', athleteId: swap.card.athleteId, slotKey: swap.slotKey });
          }
        }
        mock.timers.tick(500);
      }
      const end = mgr.getSnapshotForSeat(room.code, 0)?.match;
      assert.ok(end?.kind === 'soccer');
      if (steps < 7_200) assert.notEqual(end.winnerSeat, null);
      console.log(`  ${id} trivia: ${end.finishReason}, ${end.turnNumber} turns, ${Math.round(steps / 120)} minutes`);
    }
  }
  mock.timers.reset();
}

function testCricketRankingSystem() {
  // 1. Exact base role weights & legend weights sum to 1.00
  for (const role of CRICKET_ROLE_LIST) {
    const sum = Object.values(CRICKET_BASE_ROLE_WEIGHTS[role]).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sum - 1) < 1e-6, `${role} base weights sum to ${sum}`);
    for (const fmt of CRICKET_FORMATS) {
      const fSum = Object.values(getFormatRoleWeights(fmt, role)).reduce((a, b) => a + b, 0);
      assert.ok(Math.abs(fSum - 1) < 1e-3, `${fmt} ${role} weights sum to ${fSum}`);
    }
  }
  const legSum = Object.values(CRICKET_LEGEND_WEIGHTS).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(legSum - 1) < 1e-6, `Legend weights sum to ${legSum}`);

  // 2. Format specialization: Test weights battingAvg > strikeRate; T20I/IPL emphasize strikeRate & economy
  const testBat = getFormatRoleWeights('TEST', 'BAT');
  const t20Bat = getFormatRoleWeights('T20I', 'BAT');
  const iplBat = getFormatRoleWeights('IPL', 'BAT');
  assert.ok(testBat.battingAvg > testBat.strikeRate);
  assert.ok(t20Bat.strikeRate > testBat.strikeRate);
  assert.ok(iplBat.strikeRate > t20Bat.battingAvg);
  const testBowl = getFormatRoleWeights('TEST', 'BOWL');
  const iplBowl = getFormatRoleWeights('IPL', 'BOWL');
  assert.ok(iplBowl.economy > testBowl.economy);

  // 3. Exact rarity bands & points (0-59 Bronze 1pt, 60-74 Silver 3pt, 75-84 Gold 5pt, 85-100 Elite 7pt)
  assert.deepEqual(classifyActiveRarity(0), { rarity: 'BRONZE', points: 1 });
  assert.deepEqual(classifyActiveRarity(59), { rarity: 'BRONZE', points: 1 });
  assert.deepEqual(classifyActiveRarity(60), { rarity: 'SILVER', points: 3 });
  assert.deepEqual(classifyActiveRarity(74), { rarity: 'SILVER', points: 3 });
  assert.deepEqual(classifyActiveRarity(75), { rarity: 'GOLD', points: 5 });
  assert.deepEqual(classifyActiveRarity(84), { rarity: 'GOLD', points: 5 });
  assert.deepEqual(classifyActiveRarity(85), { rarity: 'ELITE', points: 7 });
  assert.deepEqual(classifyActiveRarity(100), { rarity: 'ELITE', points: 7 });

  // 4. Legend gating: active players can never qualify, weak retired players stay below Legend threshold
  assert.equal(
    evaluateCricketLegend(false, {
      careerPerformance: 99,
      peakPerformance: 99,
      longevity: 99,
      majorTournamentPerformance: 99,
      historicalAchievements: 99,
    }).eligible,
    false
  );
  const weakRetired = evaluateCricketLegend(true, {
    careerPerformance: 55,
    peakPerformance: 60,
    longevity: 50,
    majorTournamentPerformance: 45,
    historicalAchievements: 40,
  });
  assert.equal(weakRetired.eligible, false);
  assert.ok(weakRetired.overallLegendScore < CRICKET_LEGEND_MIN_SCORE);

  // 5. Full calibrated distribution check across International & IPL
  const inputs = buildBaselineCricketStatsInputs();
  const snapshot = computeCricketRankings(inputs, 'baseline-profile');
  assert.equal(snapshot.report.totalPlayers, inputs.length);
  for (const league of ['INTERNATIONAL', 'IPL'] as const) {
    const dist = snapshot.report.distributions[league];
    const readiness = snapshot.report.modeReadiness[league];
    assert.ok(readiness.eliteRoleMinimumsMet, `${league} Elite role warning: ${readiness.warnings.join('; ')}`);
    assert.ok(readiness.goldPoolSufficient, `${league} Gold pool warning: ${readiness.warnings.join('; ')}`);
    assert.ok(readiness.silverPoolSufficient, `${league} Silver pool warning: ${readiness.warnings.join('; ')}`);
    assert.ok(readiness.bronzePoolSufficient, `${league} Bronze pool warning: ${readiness.warnings.join('; ')}`);
    console.log(`  ${league} calibrated distribution:`, dist.counts, dist.activePercentages);
  }
  // Ensure every single Bronze cricket card in match engine scores 1 pt (not 2)
  for (const league of ['International', 'IPL'] as const) {
    for (const card of CRICKET_MATCH_CARDS[league]) {
      if (card.tier === 'BRONZE') assert.equal(card.points, 1, `${card.name} bronze points`);
    }
  }
  // 6. Small sample shrinkage: a 1-match debutant with monster average cannot outrank a qualified star
  const peerInputs = inputs.filter((p) => !p.retired && p.league === 'IPL' && p.role === 'BAT');
  const debutant = {
    ...peerInputs[0],
    id: 'test-debut-fluke',
    name: 'One Match Wonder',
    formatStats: {
      IPL: {
        ...peerInputs[0].formatStats.IPL!,
        matches: 1,
        innings: 1,
        runs: 110,
        battingAvg: 110,
        strikeRate: 220,
        runsPerInnings: 110,
        consistencyScore: 99,
        recentFormScore: 99,
        yearsActive: 1,
      },
    },
  };
  const shrunkSnap = computeCricketRankings([...peerInputs, debutant], 'baseline-profile');
  const wonder = shrunkSnap.players.find((p) => p.id === 'test-debut-fluke')!;
  const qualifiedTop = shrunkSnap.players
    .filter((p) => p.id !== 'test-debut-fluke' && p.formatRatings.IPL?.qualified)
    .sort((a, b) => b.overallRating - a.overallRating)[0];
  assert.ok(
    (wonder.formatRatings.IPL?.sampleReliability ?? 1) < 0.55,
    `Debutant reliability too high: ${wonder.formatRatings.IPL?.sampleReliability}`
  );
  assert.ok(
    wonder.overallRating < qualifiedTop.overallRating,
    `Small-sample debutant (${wonder.overallRating}) should not beat qualified top bat (${qualifiedTop.overallRating})`
  );
}

testCricketRankingSystem();
testPlayerList();
testTriviaAnswers();
testTriviaMatches();
for (const sport of ['soccer', 'cricket'] as const) {
  testAuctionLock(sport, false);
  testAuctionLock(sport, true);
  testAuctionNominationsCap(sport);
}
testOverseasLimit();
testMatchStart();
testPowerCards();
console.log('Cricket tests passed.');
process.exit(0);
