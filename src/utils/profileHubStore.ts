import type { LeagueName } from '../data/gddData';
import type { CricketLeagueId } from '../data/cricketConfig';
import type { SharedSportModeId } from '../data/sportsConfig';
import {
  AUCTION_DEFAULT_CONFIG,
  normalizeAuctionBudget,
  normalizeAuctionNominations,
} from '../config/auctionConfig';
import type { MultiplayerRoomSnapshot, RoomSport } from '../types/multiplayer';
import { normalizeSeriesLength } from './series';

export type PlayableSport = RoomSport;

export interface SavedRoomEntry {
  id: string;
  code: string;
  roomName: string;
  sport: PlayableSport;
  league: LeagueName;
  cricketLeague: CricketLeagueId;
  modeId: SharedSportModeId;
  seriesLength: 1 | 3 | 5;
  auctionBudget: number;
  auctionNominations: number;
  maxPlayers: number;
  fillWithBots: boolean;
  isHost: boolean;
  playerToken?: string;
  friendLeagueId?: string;
  savedAt: number;
}

export interface FriendLeagueMember {
  id: string;
  name: string;
  wins: number;
  matches: number;
  points: number;
  isOwner?: boolean;
}

export interface FriendLeagueMatchRecord {
  id: string;
  roomCode: string;
  playedAt: number;
  winnerName: string;
  standings: Array<{ name: string; score: number; won: boolean }>;
}

export interface FriendLeague {
  id: string;
  inviteCode: string;
  name: string;
  sport: PlayableSport;
  createdBy: string;
  createdAt: number;
  members: FriendLeagueMember[];
  recordedMatchIds: string[];
  matches: FriendLeagueMatchRecord[];
}

export interface CreateRoomLaunchConfig {
  sport: PlayableSport;
  roomName?: string;
  league?: LeagueName;
  cricketLeague?: CricketLeagueId;
  modeId?: SharedSportModeId;
  seriesLength?: 1 | 3 | 5;
  auctionBudget?: number;
  auctionNominations?: number;
  maxPlayers?: number;
  fillWithBots?: boolean;
  friendLeagueId?: string;
}

export type PendingRoomLaunchRequest =
  | { kind: 'CREATE'; config: CreateRoomLaunchConfig; nonce: number }
  | { kind: 'OPEN_SAVED'; saved: SavedRoomEntry; nonce: number };

const SAVED_ROOMS_KEY = 'sb-profile-saved-rooms-v1';
const FRIEND_LEAGUES_KEY = 'sb-profile-friend-leagues-v1';
const PROFILE_HUB_EVENT = 'sb-profile-hub-updated';

const VALID_SPORTS: readonly PlayableSport[] = ['soccer', 'nba', 'cricket', 'nfl'];
const VALID_MODES: readonly SharedSportModeId[] = ['mode-mystery', 'mode-auction', 'mode-trivia'];

function emitHubUpdate(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(PROFILE_HUB_EVENT));
}

function makeShortId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

function makeInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function resolveModeIdFromRoom(room: MultiplayerRoomSnapshot): SharedSportModeId {
  const { config } = room;
  const raw =
    config.sport === 'soccer'
      ? config.soccerRuleIds?.[0]
      : config.sport === 'cricket'
      ? config.cricketModeId
      : config.sport === 'nfl'
      ? config.nflModeId
      : config.basketballModeId;
  return VALID_MODES.includes(raw as SharedSportModeId) ? (raw as SharedSportModeId) : 'mode-mystery';
}

export function loadSavedRooms(): SavedRoomEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVED_ROOMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is SavedRoomEntry => Boolean(entry && typeof entry.code === 'string'))
      .sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0));
  } catch {
    return [];
  }
}

function persistSavedRooms(rooms: SavedRoomEntry[]): SavedRoomEntry[] {
  const next = rooms.slice(0, 24);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SAVED_ROOMS_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota / storage errors
    }
  }
  emitHubUpdate();
  return next;
}

export function isRoomSaved(code: string | null | undefined): boolean {
  if (!code) return false;
  const normalized = code.trim().toUpperCase();
  return loadSavedRooms().some((entry) => entry.code.toUpperCase() === normalized);
}

export function saveRoomFromSnapshot(
  room: MultiplayerRoomSnapshot,
  playerToken?: string | null
): SavedRoomEntry[] {
  const existing = loadSavedRooms();
  const prev = existing.find((e) => e.code.toUpperCase() === room.code.toUpperCase());
  const entry: SavedRoomEntry = {
    id: prev?.id ?? room.code.toUpperCase(),
    code: room.code.toUpperCase(),
    roomName: room.roomName || `${room.code} Room`,
    sport: VALID_SPORTS.includes(room.config.sport) ? room.config.sport : 'soccer',
    league: room.config.league,
    cricketLeague: room.config.cricketLeague ?? 'INTERNATIONAL',
    modeId: resolveModeIdFromRoom(room),
    seriesLength: normalizeSeriesLength(room.config.seriesLength),
    auctionBudget: normalizeAuctionBudget(
      room.config.auctionBudget ?? AUCTION_DEFAULT_CONFIG.startingCoins
    ),
    auctionNominations: normalizeAuctionNominations(
      room.config.auctionNominations ?? AUCTION_DEFAULT_CONFIG.nominationsPerParticipant
    ),
    maxPlayers: room.config.maxPlayers ?? 4,
    fillWithBots: Boolean(room.config.fillWithBots ?? true),
    isHost: Boolean(room.isHost),
    playerToken: playerToken ?? prev?.playerToken,
    friendLeagueId: room.config.friendLeagueId ?? prev?.friendLeagueId,
    savedAt: Date.now(),
  };
  const rest = existing.filter((e) => e.id !== entry.id && e.code.toUpperCase() !== entry.code);
  return persistSavedRooms([entry, ...rest]);
}

export function updateSavedRoomCode(
  savedId: string,
  nextCode: string,
  nextToken?: string | null,
  nextRoomName?: string
): SavedRoomEntry[] {
  const existing = loadSavedRooms();
  const upperCode = nextCode.trim().toUpperCase();
  const updated = existing.map((entry) =>
    entry.id === savedId
      ? {
          ...entry,
          code: upperCode,
          roomName: nextRoomName || entry.roomName,
          playerToken: nextToken ?? entry.playerToken,
          isHost: true,
          savedAt: Date.now(),
        }
      : entry
  );
  return persistSavedRooms(updated);
}

export function deleteSavedRoom(savedId: string): SavedRoomEntry[] {
  const next = loadSavedRooms().filter((entry) => entry.id !== savedId);
  return persistSavedRooms(next);
}

export function loadFriendLeagues(): FriendLeague[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FRIEND_LEAGUES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((league): league is FriendLeague => Boolean(league && typeof league.id === 'string'))
      .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  } catch {
    return [];
  }
}

function persistFriendLeagues(leagues: FriendLeague[]): FriendLeague[] {
  const next = leagues.slice(0, 20);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(FRIEND_LEAGUES_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  emitHubUpdate();
  return next;
}

export function createFriendLeague(params: {
  name: string;
  sport: PlayableSport;
  creatorName: string;
  friendNames?: string[];
}): FriendLeague {
  const cleanedName = params.name.trim().slice(0, 36) || 'Friends League';
  const cleanedCreator = params.creatorName.trim().slice(0, 24) || 'Manager';
  const uniqueNames = new Set<string>([cleanedCreator]);
  for (const rawFriend of params.friendNames ?? []) {
    const trimmed = rawFriend.trim().slice(0, 24);
    if (trimmed) uniqueNames.add(trimmed);
  }
  const members: FriendLeagueMember[] = Array.from(uniqueNames).map((memberName, idx) => ({
    id: makeShortId('mem'),
    name: memberName,
    wins: 0,
    matches: 0,
    points: 0,
    isOwner: idx === 0,
  }));
  const league: FriendLeague = {
    id: makeShortId('lg'),
    inviteCode: makeInviteCode(),
    name: cleanedName,
    sport: VALID_SPORTS.includes(params.sport) ? params.sport : 'soccer',
    createdBy: cleanedCreator,
    createdAt: Date.now(),
    members,
    recordedMatchIds: [],
    matches: [],
  };
  persistFriendLeagues([league, ...loadFriendLeagues()]);
  return league;
}

export function addMemberToFriendLeague(leagueId: string, rawName: string): FriendLeague[] {
  const cleaned = rawName.trim().slice(0, 24);
  if (!cleaned) return loadFriendLeagues();
  const leagues = loadFriendLeagues();
  const next = leagues.map((league) => {
    if (league.id !== leagueId) return league;
    if (league.members.some((m) => m.name.toLowerCase() === cleaned.toLowerCase())) {
      return league;
    }
    return {
      ...league,
      members: [
        ...league.members,
        {
          id: makeShortId('mem'),
          name: cleaned,
          wins: 0,
          matches: 0,
          points: 0,
        },
      ],
    };
  });
  return persistFriendLeagues(next);
}

export function deleteFriendLeague(leagueId: string): FriendLeague[] {
  const next = loadFriendLeagues().filter((l) => l.id !== leagueId);
  return persistFriendLeagues(next);
}

export function recordLeagueMatchResult(
  leagueId: string,
  matchId: string,
  roomCode: string,
  standings: Array<{ name: string; score: number; won: boolean }>
): FriendLeague[] {
  if (!leagueId || !matchId || standings.length === 0) return loadFriendLeagues();
  const leagues = loadFriendLeagues();
  const idx = leagues.findIndex((l) => l.id === leagueId);
  if (idx < 0) return leagues;
  const target = leagues[idx];
  if (target.recordedMatchIds.includes(matchId)) return leagues;

  const updatedMembers = [...target.members];
  for (const row of standings) {
    const cleanName = row.name.trim().slice(0, 24) || 'Manager';
    const existingMemberIdx = updatedMembers.findIndex(
      (m) => m.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (existingMemberIdx >= 0) {
      const m = updatedMembers[existingMemberIdx];
      updatedMembers[existingMemberIdx] = {
        ...m,
        matches: m.matches + 1,
        wins: m.wins + (row.won ? 1 : 0),
        points: m.points + Math.max(0, Math.round(row.score)),
      };
    } else {
      updatedMembers.push({
        id: makeShortId('mem'),
        name: cleanName,
        wins: row.won ? 1 : 0,
        matches: 1,
        points: Math.max(0, Math.round(row.score)),
      });
    }
  }

  updatedMembers.sort(
    (a, b) => b.wins - a.wins || b.points - a.points || a.name.localeCompare(b.name)
  );

  const winnerRow = standings.find((s) => s.won) ?? standings[0];
  const updatedLeague: FriendLeague = {
    ...target,
    members: updatedMembers,
    recordedMatchIds: [matchId, ...target.recordedMatchIds].slice(0, 60),
    matches: [
      {
        id: matchId,
        roomCode,
        playedAt: Date.now(),
        winnerName: winnerRow?.name ?? 'Manager',
        standings,
      },
      ...target.matches,
    ].slice(0, 25),
  };

  const next = [...leagues];
  next[idx] = updatedLeague;
  return persistFriendLeagues(next);
}

interface EncodedLeaguePayload {
  i: string;
  n: string;
  s: PlayableSport;
  c: string;
  m: string[];
}

function encodeBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeBase64Url(token: string): string {
  const normalized = token.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function buildLeagueShareUrl(league: FriendLeague): string {
  const payload: EncodedLeaguePayload = {
    i: league.id,
    n: league.name,
    s: league.sport,
    c: league.inviteCode,
    m: league.members.map((m) => m.name).slice(0, 12),
  };
  const encoded = encodeBase64Url(JSON.stringify(payload));
  if (typeof window === 'undefined') return `?league=${encoded}`;
  const url = new URL(window.location.href);
  url.search = `?league=${encoded}`;
  url.hash = '';
  return url.toString();
}

export function parseLeagueInviteInput(raw: string): EncodedLeaguePayload | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let token = trimmed;
  if (trimmed.includes('league=')) {
    try {
      const normalized = trimmed.startsWith('http')
        ? trimmed
        : `https://squadbreak.local/${trimmed.replace(/^\/+/, '')}`;
      const param = new URL(normalized).searchParams.get('league');
      if (param) token = param.trim();
    } catch {
      const match = trimmed.match(/league=([A-Za-z0-9_-]+)/);
      if (match) token = match[1];
    }
  }
  try {
    const parsed = JSON.parse(decodeBase64Url(token)) as Partial<EncodedLeaguePayload>;
    if (!parsed || typeof parsed.i !== 'string' || typeof parsed.n !== 'string') return null;
    const sport: PlayableSport = VALID_SPORTS.includes(parsed.s as PlayableSport)
      ? (parsed.s as PlayableSport)
      : 'soccer';
    return {
      i: parsed.i.slice(0, 64),
      n: parsed.n.slice(0, 36),
      s: sport,
      c: typeof parsed.c === 'string' ? parsed.c.slice(0, 8) : makeInviteCode(),
      m: Array.isArray(parsed.m) ? parsed.m.filter((x): x is string => typeof x === 'string') : [],
    };
  } catch {
    return null;
  }
}

export function importFriendLeagueFromInvite(
  raw: string,
  joinerName: string
): { league: FriendLeague | null; error?: string } {
  const cleanJoiner = joinerName.trim().slice(0, 24) || 'Manager';
  const payload = parseLeagueInviteInput(raw);
  const existing = loadFriendLeagues();

  if (!payload) {
    const codeAttempt = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (codeAttempt.length === 6) {
      const matched = existing.find((l) => l.inviteCode.toUpperCase() === codeAttempt);
      if (matched) {
        addMemberToFriendLeague(matched.id, cleanJoiner);
        return { league: loadFriendLeagues().find((l) => l.id === matched.id) ?? matched };
      }
      return {
        league: null,
        error: 'Paste the full League Invite Link shared by your friend to import it on this device.',
      };
    }
    return { league: null, error: 'Enter a valid league invite link.' };
  }

  const already = existing.find((l) => l.id === payload.i);
  if (already) {
    addMemberToFriendLeague(already.id, cleanJoiner);
    return { league: loadFriendLeagues().find((l) => l.id === already.id) ?? already };
  }

  const memberNames = Array.from(new Set([...payload.m, cleanJoiner].filter(Boolean)));
  const imported: FriendLeague = {
    id: payload.i,
    inviteCode: payload.c,
    name: payload.n,
    sport: payload.s,
    createdBy: payload.m[0] || cleanJoiner,
    createdAt: Date.now(),
    members: memberNames.map((name, i) => ({
      id: makeShortId('mem'),
      name,
      wins: 0,
      matches: 0,
      points: 0,
      isOwner: i === 0,
    })),
    recordedMatchIds: [],
    matches: [],
  };
  persistFriendLeagues([imported, ...existing]);
  return { league: imported };
}

export function subscribeProfileHub(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === SAVED_ROOMS_KEY || e.key === FRIEND_LEAGUES_KEY) {
      listener();
    }
  };
  window.addEventListener(PROFILE_HUB_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(PROFILE_HUB_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
}
