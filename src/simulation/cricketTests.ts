import assert from 'node:assert/strict';
import { CRICKET_LEAGUES, CRICKET_LINEUP, CRICKET_MODE_IDS } from '../data/cricketConfig.ts';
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
import { createInitialMatchPowerState } from '../engine/powerCardEngine.ts';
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

function testPowerCards() {
  const cards = CRICKET_MATCH_CARDS.International;
  const pick = (filter: (c: PlayerCard) => boolean) => {
    const slots: Record<string, PlayerCard> = {};
    for (const position of POSITIONS) {
      cards
        .filter((c) => c.position === position && filter(c))
        .slice(0, CRICKET_XI.slots[position])
        .forEach((card, i) => (slots[`${position}-${i}`] = card));
    }
    return slots;
  };
  const score = (slots: Record<string, PlayerCard>) =>
    scoreSinglePlayerSquad({
      mode: getMultiplayerSoccerModeDef('mode-auction', 'International'),
      league: 'International',
      pitchSlots: slots,
      formation: CRICKET_XI,
      specialCard: null,
      powerState: createInitialMatchPowerState(),
      isCaller: false,
      finishType: null,
    });

  const india = score(pick((c) => c.nationality === 'India'));
  assert.equal(india.powerEvals.ASIA.status, 'ACTIVE');
  assert.equal(india.powerEvals.ELITE_SQUAD.status, 'ACTIVE');
  assert.equal(india.powerEvals.COUNTRYMEN.status, 'READY');
  assert.equal(india.directBonusPoints, 15);
  // Australia counts as Asia in soccer, never in cricket
  const australia = score(pick((c) => c.nationality === 'Australia'));
  assert.equal(australia.powerEvals.ASIA.status, 'RESTRICTED');
  assert.equal(australia.powerEvals.RISING_SUN.status, 'UNAVAILABLE');
}

testPlayerList();
testMatchStart();
testPowerCards();
console.log('Cricket tests passed.');
process.exit(0);
