import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  CRICKET_LEAGUES,
  CRICKET_ROLES,
  buildCricketCatalogXI,
  type CricketLeagueId,
  type CricketRole,
} from '../data/cricketConfig';
import { CRICKET_FORMATIONS, CRICKET_ROLE_BY_POSITION } from '../data/cricketMatch';
import { CricketPitch } from './CricketPitch';
import { CricketRoleIcon } from './CricketRoleIcon';
import { Stage } from './ui';

interface CricketLineupPageProps {
  league: CricketLeagueId;
  onClose: () => void;
}

/** Shows the cricket pitch with an example XI, opened from the Cricket lobby. */
export const CricketLineupPage: React.FC<CricketLineupPageProps> = ({ league, onClose }) => {
  const [formation, setFormation] = useState(CRICKET_FORMATIONS[0]);
  const lineup = useMemo(
    () => (['GK', 'DEF', 'MID', 'ATK'] as const).map((pos) => ({ role: CRICKET_ROLE_BY_POSITION[pos], count: formation.slots[pos] })),
    [formation]
  );
  const players = useMemo(
    () => buildCricketCatalogXI(league, Object.fromEntries(lineup.map((row) => [row.role, row.count])) as Record<CricketRole, number>),
    [league, lineup]
  );
  const leagueName = CRICKET_LEAGUES.find((l) => l.id === league)?.name;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <Stage overlay className="cric" image="/assets/squadbreak/cricket-night.jpg" shadeClass="lob-shade" label="Cricket pitch and lineup">
      <header className="cric-bar">
        <button type="button" autoFocus aria-label="Back to lobby" onClick={onClose}>
          <ArrowLeft />
        </button>
        <h1>{leagueName} XI</h1>
        <select
          aria-label="Squad plan"
          value={formation.id}
          onChange={(e) => setFormation(CRICKET_FORMATIONS.find((f) => f.id === e.target.value) ?? CRICKET_FORMATIONS[0])}
        >
          {CRICKET_FORMATIONS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </header>
      <CricketPitch formation={formation} players={players} />
      <ul className="cric-counts" aria-label="Players needed for each role">
        {lineup.map(({ role, count }) => (
          <li key={role} style={{ '--role': CRICKET_ROLES[role].accentColor } as React.CSSProperties}>
            <CricketRoleIcon role={role} />
            <b>{count}</b>
            <span>{count === 1 ? CRICKET_ROLES[role].label : CRICKET_ROLES[role].plural}</span>
          </li>
        ))}
      </ul>
    </Stage>
  );
};
