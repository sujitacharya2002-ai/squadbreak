import type { MultiplayerRoomSnapshot, RoomSeriesState, SeriesLength } from '../types/multiplayer.ts';

export const SERIES_OPTIONS: ReadonlyArray<{ value: SeriesLength; label: string; aria: string }> = [
  { value: 1, label: 'Single', aria: 'Single match' },
  { value: 3, label: 'Bo3', aria: 'Best of 3 series' },
  { value: 5, label: 'Bo5', aria: 'Best of 5 series' },
];

export function normalizeSeriesLength(value: unknown): SeriesLength {
  if (value === 3 || value === 5) return value;
  return 1;
}

export function getSeriesWinsNeeded(bestOf: SeriesLength): number {
  return Math.ceil(bestOf / 2);
}

export function getSeriesRematchLabel(
  room: Pick<MultiplayerRoomSnapshot, 'isHost' | 'rematchVotes' | 'mySeatIndex' | 'series'>,
  fallbackHost?: string,
  fallbackGuestReady?: string,
  fallbackGuestVote?: string
): string {
  const series = room.series;
  const voted = room.rematchVotes.includes(room.mySeatIndex);
  const voteCount = room.rematchVotes.length;

  if (series && series.bestOf > 1) {
    if (series.status === 'IN_PROGRESS') {
      if (room.isHost) return voteCount > 0 ? `Next Game (${voteCount} ready)` : 'Next Game';
      return voted ? `Ready for Game ${series.gamesPlayed + 1}` : 'Vote Next Game';
    }
    if (room.isHost) return voteCount > 0 ? `New Series (${voteCount} ready)` : 'New Series';
    return voted ? 'Ready for New Series' : 'Vote New Series';
  }

  if (room.isHost) {
    if (fallbackHost) return fallbackHost;
    return voteCount > 0 ? `Rematch (${voteCount} ready)` : 'Rematch';
  }
  return voted ? (fallbackGuestReady ?? 'Ready for Rematch') : (fallbackGuestVote ?? 'Vote Rematch');
}

export function getSeriesStandingForSeat(
  series: RoomSeriesState | null | undefined,
  displayName: string,
  isBot: boolean,
  playerId?: string
): { wins: number; totalPoints: number } | null {
  if (!series || series.bestOf <= 1) return null;
  const key = isBot ? `bot:${displayName.trim().toLowerCase()}` : playerId;
  const match = series.standings.find(
    (s) => (key && s.playerId === key) || s.displayName.trim().toLowerCase() === displayName.trim().toLowerCase()
  );
  return match ? { wins: match.wins, totalPoints: match.totalPoints } : null;
}
