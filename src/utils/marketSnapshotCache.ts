import type { MultiplayerRoomSnapshot } from '../types/multiplayer';

const markets = new Map<string, { version: number; list: unknown[] }>();

/** The list just sent, or the last one sent for this room when the server says it has not changed. */
function latestList<T>(code: string, version: number, unchanged: boolean | undefined, list: T[]): T[] {
  if (unchanged) return (markets.get(code)?.list as T[] | undefined) ?? list;
  if (list.length > 0 || version === 0) markets.set(code, { version, list });
  return list;
}

/**
 * Keeps the last full auction market per room so a ROOM_STATE that only
 * carries `marketVersion` can be shown without re-parsing the pool.
 */
export function applyMarketSnapshot(room: MultiplayerRoomSnapshot): MultiplayerRoomSnapshot {
  const match = room.match;
  if (match?.kind === 'soccer' && match.auctionState) {
    const auction = match.auctionState;
    const marketPlayers = latestList(room.code, auction.marketVersion ?? 0, auction.marketUnchanged, auction.marketPlayers);
    return { ...room, match: { ...match, auctionState: { ...auction, marketPlayers, marketUnchanged: false } } };
  }
  if (match?.kind === 'nba10' && match.auctionState) {
    const auction = match.auctionState;
    const marketListings = latestList(room.code, auction.marketVersion, auction.marketUnchanged, auction.marketListings);
    return { ...room, match: { ...match, auctionState: { ...auction, marketListings, marketUnchanged: false } } };
  }
  if (match?.kind === 'nfl11' && match.auctionState) {
    const auction = match.auctionState;
    const everyone = latestList(room.code, auction.marketVersion, auction.marketUnchanged, auction.marketListings);
    const taken = new Set(auction.marketTakenIds);
    const marketListings = everyone.filter(({ player }) => !taken.has(player.player_id));
    return { ...room, match: { ...match, auctionState: { ...auction, marketListings, marketUnchanged: false } } };
  }
  return room;
}
