import React, { createContext, useCallback, useContext } from 'react';
import type { CricketLeagueId } from '../data/cricketConfig';
import { getCricketLeagueId, getPositionLabel } from '../data/cricketMatch';
import type { Position } from '../data/gddData';

const MatchLeagueContext = createContext<string | null>(null);

/** Tells the shared match screens which league is being played, so they can speak cricket when it is one. */
export const MatchSport: React.FC<{ league: string | null; children: React.ReactNode }> = ({ league, children }) => (
  <MatchLeagueContext.Provider value={league}>{children}</MatchLeagueContext.Provider>
);

/** The cricket league being played, or null in soccer. */
export const useCricketLeague = (): CricketLeagueId | null => getCricketLeagueId(useContext(MatchLeagueContext));

export const useIsCricket = (): boolean => useCricketLeague() !== null;

/** GK, DEF, MID and ATT in soccer. WK, BAT, AR and BOWL in cricket. */
export function usePositionLabel(): (position: Position) => string {
  const cricket = useIsCricket();
  return useCallback((position: Position) => getPositionLabel(position, cricket), [cricket]);
}

/** What the Hot Player and teammates share: a club in soccer, a team in the NBA, the NFL and the IPL, a country in International. */
export function useTeamWord(): 'club' | 'team' | 'country' {
  const matchLeague = useContext(MatchLeagueContext);
  const league = useCricketLeague();
  if (matchLeague === 'NBA' || matchLeague === 'NFL') return 'team';
  if (!league) return 'club';
  return league === 'IPL' ? 'team' : 'country';
}
