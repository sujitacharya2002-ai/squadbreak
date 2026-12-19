import type { AuctionMarketListing, MultiplayerRoomSnapshot } from '../types/multiplayer';

interface CachedMarket {
  version: number;
  players: AuctionMarketListing[];
}

const markets = new Map<string, CachedMarket>();

/**
 * Keeps the last full auction market per room so a ROOM_STATE that only
 * carries `marketVersion` can be shown without re-parsing the pool.
 */
export function applyMarketSnapshot(room: MultiplayerRoomSnapshot): MultiplayerRoomSnapshot {
  const match = room.match;
  if (!match || match.kind !== 'soccer' || !match.auctionState) return room;
  const auction = match.auctionState;
  const version = auction.marketVersion ?? 0;

  if (!auction.marketUnchanged) {
    if (auction.marketPlayers.length > 0 || version === 0) {
      markets.set(room.code, { version, players: auction.marketPlayers });
    }
    return room;
  }

  const cached = markets.get(room.code);
  const players =
    cached && cached.version === version
      ? cached.players
      : cached?.players ?? auction.marketPlayers;

  return {
    ...room,
    match: {
      ...match,
      auctionState: {
        ...auction,
        marketPlayers: players,
        marketUnchanged: false,
      },
    },
  };
}
