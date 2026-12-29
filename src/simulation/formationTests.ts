/** Soccer and cricket formations are drawn at random in every match: npx tsx src/simulation/formationTests.ts */
import assert from 'node:assert/strict';
import { CRICKET_FORMATIONS, getCricketLeagueId } from '../data/cricketMatch';
import { FORMATIONS } from '../data/gddData';
import { MultiplayerRoomManager } from '../server/multiplayerEngine';

const ROOMS = 40;
const MODES = ['mode-balance', 'mode-auction', 'mode-trivia'];

const SPORTS = [
  { league: 'Premier League', formations: FORMATIONS, atLeast: 10 },
  { league: 'International', formations: CRICKET_FORMATIONS, atLeast: CRICKET_FORMATIONS.length },
  { league: 'IPL', formations: CRICKET_FORMATIONS, atLeast: CRICKET_FORMATIONS.length },
];

for (const { league, formations, atLeast } of SPORTS) for (const mode of MODES) {
  const hostDraws = new Set<string>();
  for (let i = 0; i < ROOMS; i++) {
    const mgr = new MultiplayerRoomManager(() => {}, () => {});
    const cricketLeague = getCricketLeagueId(league);
    const { room } = mgr.createRoom({
      displayName: 'Host',
      ...(cricketLeague
        ? { sport: 'cricket', cricketLeague, cricketModeId: mode === 'mode-balance' ? 'mode-mystery' : mode }
        : { sport: 'soccer', league, soccerMode: mode }),
    } as Parameters<MultiplayerRoomManager['createRoom']>[0]);
    mgr.handleWsMessage(room.code, 0, { type: 'UPDATE_CONFIG', patch: { maxPlayers: 5, fillWithBots: true } });
    const live = mgr['rooms'].get(room.code)!;
    const codes = () => live.seats.map((seat) => seat.formationId);

    assert.equal(mgr.handleWsMessage(room.code, 0, { type: 'START_MATCH' }), null);
    const first = codes();
    const match = mgr.getSnapshotForSeat(room.code, 0)?.match;
    assert.ok(match?.kind === 'soccer' && match.myFormationId === first[0]);
    assert.ok(first.every((id) => formations.some((f) => f.id === id)));
    assert.equal(new Set(first).size, 5, `${mode}: two managers share a formation`);
    hostDraws.add(first[0]);

    live.status = 'ENDED';
    assert.equal(mgr.handleWsMessage(room.code, 0, { type: 'REMATCH' }), null);
    assert.notEqual(codes()[0], first[0], `${mode}: the host got the same formation again`);
    mgr['clearRoomTimers'](live);
  }
  console.log(`${league} ${mode}: the host drew ${hostDraws.size} different formations in ${ROOMS} rooms`);
  assert.ok(hostDraws.size >= atLeast, `${mode}: the host keeps getting the same formation`);
}
console.log('Formation tests passed.');
process.exit(0);
