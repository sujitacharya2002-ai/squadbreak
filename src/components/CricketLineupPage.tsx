import React, { useEffect, useMemo } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  CRICKET_LEAGUES,
  CRICKET_LINEUP,
  CRICKET_ROLES,
  buildCricketCatalogXI,
  type CricketLeagueId,
} from '../data/cricketConfig';
import { CricketPitch } from './CricketPitch';
import { CricketRoleIcon } from './CricketRoleIcon';
import { Stage } from './ui';

interface CricketLineupPageProps {
  league: CricketLeagueId;
  onClose: () => void;
}

/** Shows the cricket pitch with an example XI, opened from the Cricket lobby. */
export const CricketLineupPage: React.FC<CricketLineupPageProps> = ({ league, onClose }) => {
  const players = useMemo(() => buildCricketCatalogXI(league), [league]);
  const leagueName = CRICKET_LEAGUES.find((l) => l.id === league)?.name;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <Stage overlay className="cric" label="Cricket pitch and lineup">
      <header className="cric-bar">
        <button type="button" autoFocus aria-label="Back to lobby" onClick={onClose}>
          <ArrowLeft />
        </button>
        <h1>{leagueName} XI</h1>
        <span>Example squad</span>
      </header>
      <CricketPitch players={players} />
      <ul className="cric-counts" aria-label="Players needed for each role">
        {CRICKET_LINEUP.map(({ role, count }) => (
          <li key={role} style={{ '--role': CRICKET_ROLES[role].accentColor } as React.CSSProperties}>
            <CricketRoleIcon role={role} />
            <b>{count}</b>
            <span>{CRICKET_ROLES[role].plural}</span>
          </li>
        ))}
      </ul>
    </Stage>
  );
};
