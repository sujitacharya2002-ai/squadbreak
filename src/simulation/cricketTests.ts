import assert from 'node:assert/strict';
import { CRICKET_LEAGUES, CRICKET_LINEUP, CRICKET_MODE_IDS, type CricketCatalogPlayer } from '../data/cricketConfig.ts';
import {
  CRICKET_LEAGUE_NAMES,
  CRICKET_MATCH_CARDS,
  CRICKET_MATCH_LEGENDS,
  CRICKET_XI,
  getCricketPlayer,
} from '../data/cricketMatch.ts';
import { CRICKET_IPL_PLAYERS, CRICKET_LEGENDS, CRICKET_NATIONAL_PLAYERS } from '../data/cricketPlayers.ts';
import type { PlayerCard, Position } from '../data/gddData.ts';
import { getMultiplayerSoccerModeDef } from '../data/gameModesRegistry.ts';
import { POWER_CARD_BY_ID, type PowerCardId } from '../data/powerCardsRegistry.ts';
import {
  activateBonusPowerCard,
  createInitialMatchPowerState,
  executeLegendaryTradePower,
  getMatchingLegendsForReplacement,
  type MatchPowerState,
} from '../engine/powerCardEngine.ts';
import { scoreSinglePlayerSquad } from '../engine/matchEngine.ts';
import { MultiplayerRoomManager } from '../server/multiplayerEngine.ts';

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
      assert.ok(count > MAX_MANAGERS * CRICKET_XI.slots[position] + 5, `${league} has only ${count} ${position}`);
      assert.ok(legends.filter((c) => c.position === position).length >= 4, `${league} needs more ${position} Legends`);
    }
  }
  assert.equal(CRICKET_LINEUP.reduce((sum, row) => sum + row.count, 0), 11);
}

function testMatchStart() {
  for (const { id } of CRICKET_LEAGUES) {
    for (const modeId of CRICKET_MODE_IDS) {
      for (const maxPlayers of [2, MAX_MANAGERS]) {
        const mgr = new MultiplayerRoomManager(() => {}, () => {});
        const { room } = mgr.createRoom({ displayName: 'Host', sport: 'cricket', cricketLeague: id, cricketModeId: modeId });
        mgr.handleWsMessage(room.code, 0, { type: 'UPDATE_CONFIG', patch: { maxPlayers, fillWithBots: true } });
        const error = mgr.handleWsMessage(room.code, 0, { type: 'START_MATCH' });
        if (modeId === 'mode-trivia') {
          assert.match(String(error), /not ready/);
          continue;
        }
        assert.equal(error, null);
        const seen = new Set<string>();
        for (let seat = 0; seat < maxPlayers; seat++) {
          const match = mgr.getSnapshotForSeat(room.code, seat)?.match;
          assert.ok(match?.kind === 'soccer');
          assert.equal(match.league, CRICKET_LEAGUE_NAMES[id]);
          assert.equal(match.myFormationId, CRICKET_XI.id);
          const squad = Object.entries(match.myPitchSlots) as [string, PlayerCard][];
          assert.equal(squad.length, 11);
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
      'Clubside, Gold Duck, Eliteman, Century, Hat-Trick, All-Round Attack, Stumping'
    );
    assert.equal(international.maxDirectBonus, 60);
    assert.equal(ipl.maxDirectBonus, 40);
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
    const use = (id: PowerCardId, slots: Slots, state: MatchPowerState) =>
      activateBonusPowerCard(id, mode, league, slots, CRICKET_XI, null, state, 1);
    const elite = (slots: Slots, position: Position, index: number, country?: string) => ({
      ...slots,
      [`${position}-${index}`]: find(league, position, slots, (p) => p.tier === 'ELITE' && (!country || p.country === country)),
    });

    // Bonus cards: one short is not enough, then ready, then points only once used
    const plain = plainSquad(league);
    const bonuses: [PowerCardId, number, Position[]][] = [
      ['ELITEMAN', 5, ['GK', 'DEF', 'MID']],
      ['CENTURY', 10, ['DEF', 'DEF']],
      ['HAT_TRICK', 10, ['ATK', 'ATK']],
      ['ALL_ROUND_ATTACK', 10, ['MID', 'MID']],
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
      const ready = score(squad);
      assert.equal(ready.powerEvals[id].status, 'READY', id);
      assert.equal(ready.directBonusPoints, 0, 'No points before the card is used');
      const used = use(id, squad, createInitialMatchPowerState());
      assert.ok(used.ok && used.awardedBonus === points, id);
      assert.equal(score(squad, used.nextPowerState).directBonusPoints, points);
      assert.equal(score(squad, used.nextPowerState).powerEvals[id].status, 'ACTIVE');
      assert.equal(use(id, squad, used.nextPowerState).ok, false, 'Once per match');
      // The points go with the players and come back with them
      assert.equal(score(plain, used.nextPowerState).powerEvals[id].status, 'PAUSED');
      assert.equal(score(plain, used.nextPowerState).directBonusPoints, 0);
      assert.equal(score(squad, used.nextPowerState).directBonusPoints, points);
    }

    // Every bonus card at once, with the same Elite players counting for several
    let best = plain;
    for (const [position, index] of [['GK', 0], ['DEF', 0], ['MID', 0], ['MID', 1]] as const) {
      best = elite(best, position, index);
    }
    if (league === 'International') {
      best = elite(best, 'DEF', 1, 'England');
      best = elite(best, 'ATK', 0, 'South Africa');
      best = elite(best, 'ATK', 1, 'Afghanistan');
      for (const [slot, country] of [['DEF-2', 'Pakistan'], ['DEF-3', 'New Zealand'], ['ATK-2', 'West Indies']] as const) {
        best = { ...best, [slot]: find(league, slot.split('-')[0] as Position, best, (p) => p.country === country) };
      }
    } else {
      best = elite(elite(elite(best, 'DEF', 1), 'ATK', 0), 'ATK', 1);
    }
    let state = createInitialMatchPowerState();
    for (const id of mode.allowedPowerCards.filter((p) => POWER_CARD_BY_ID[p].category === 'BONUS')) {
      const used = use(id, best, state);
      assert.ok(used.ok, `${id}: ${used.error}`);
      state = used.nextPowerState;
    }
    assert.equal(score(best, state).directBonusPoints, mode.maxDirectBonus);

    // Trade cards: only the qualifying players, only the right Legends, once
    const trades: [PowerCardId, Slots][] = [];
    const team = league === 'IPL' ? 'Chennai Super Kings' : 'India';
    let sameTeam = plain;
    for (const slot of ['DEF-0', 'DEF-1', 'ATK-0']) {
      sameTeam = { ...sameTeam, [slot]: find(league, slot.split('-')[0] as Position, sameTeam, (p) => (p.iplTeam ?? p.country) === team) };
    }
    trades.push([league === 'IPL' ? 'FRANCHISE' : 'COUNTRYMAN', sameTeam]);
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
      if (id !== 'GOLD_DUCK') assert.ok(options.every((l) => l.club === team), `${id} offered another team`);
      else assert.ok(new Set(options.map((l) => l.club)).size > 1);

      const trade = (slot: string, legend: PlayerCard, slots = squad, powers = createInitialMatchPowerState()) =>
        executeLegendaryTradePower(id, group.groupKey, slot, legend, mode, league, slots, CRICKET_XI, null, powers, 1);
      const outsider = Object.keys(squad).find((key) => !group.entries.some((entry) => entry.slotKey === key))!;
      const anyLegend = CRICKET_MATCH_LEGENDS[league].find((l) => l.position === squad[outsider]!.position)!;
      assert.equal(trade(outsider, anyLegend).ok, false, 'Only a qualifying player can leave');
      if (id !== 'GOLD_DUCK') {
        const foreign = CRICKET_MATCH_LEGENDS[league].find((l) => l.position === card.position && l.club !== team)!;
        assert.equal(trade(slotKey, foreign).ok, false, 'The Legend must be from the same team');
      }
      const done = trade(slotKey, options[0]);
      assert.ok(done.ok, done.error);
      assert.equal(done.nextPitchSlots[slotKey]?.athleteId, options[0].athleteId);
      assert.equal(score(done.nextPitchSlots, done.nextPowerState).powerEvals[id].status, 'USED');
      assert.equal(score(squad, done.nextPowerState).powerEvals[id].status, 'USED', 'Once per match');
    }
  }
}

testPlayerList();
testMatchStart();
testPowerCards();
console.log('Cricket tests passed.');
process.exit(0);
