import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { LeagueName } from '../data/gddData';
import { applyMarketSnapshot } from '../utils/marketSnapshotCache';
import { NbaGameModeId } from '../types/nba2k';
import type {
  ClientWsMessage,
  CreateOrJoinRoomResponse,
  MultiplayerRoomConfig,
  MultiplayerRoomSnapshot,
  RoomSport,
  ServerWsMessage,
} from '../types/multiplayer';
import { tryEnterBrowserFullscreen, type GameSettings } from '../utils/gameSettings';
import { loadCareerProfile, updateCareerManagerName } from '../utils/careerProfile';
import {
  buildMultiplayerApiUrl,
  isRemoteMultiplayerBackendConfigured,
  resolveMultiplayerWsUrl,
} from '../utils/multiplayerUrl';
import { playCardDiscard, playCardPlace } from '../utils/soundFx';
import { LobbyPage } from './LobbyPage';
import { MultiplayerArena } from './MultiplayerArena';
import { CRICKET_LEAGUE_NAMES } from '../data/cricketMatch';
import { getHubSport, getRoomSport } from '../data/sportsConfig';
import { MatchSport } from './MatchSport';
import { RulebookPage } from './RulebookPage';
import { Button, Modal } from './ui';

interface RoomPreview {
  code: string;
  status: 'LOBBY' | 'PLAYING' | 'ENDED';
  config: MultiplayerRoomConfig;
  playerCount: number;
  maxPlayers: number;
  hostName: string;
  seats: Array<{ displayName: string; isHost: boolean; ready: boolean }>;
}

interface MultiplayerSetupPageProps {
  initialRoomCode?: string | null;
  initialSport?: RoomSport;
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onOpenSettings: () => void;
  onOpenProfile: () => void;
  onBackToSports?: () => void;
  onReturnHome: () => void;
  onPlayingStateChange?: (playing: boolean) => void;
}

const SESSION_TOKEN_PREFIX = 'squadbreak_mp_token_';
const SESSION_NAME_KEY = 'squadbreak_mp_display_name';
const SAVED_ROOMS_KEY = 'squadbreak_saved_rooms_v1';

interface SavedRoomRecord {
  code: string;
  roomName: string;
  displayName: string;
  playerToken: string;
  isHost: boolean;
  sport: RoomSport;
  updatedAt: number;
}

function loadSavedRooms(): SavedRoomRecord[] {
  try {
    const raw = localStorage.getItem(SAVED_ROOMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function upsertSavedRoom(record: SavedRoomRecord): SavedRoomRecord[] {
  const existing = loadSavedRooms().filter((r) => r.code !== record.code);
  const next = [record, ...existing].slice(0, 8);
  try {
    localStorage.setItem(SAVED_ROOMS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

const getSportLobbyBackdrop = (sport: RoomSport) => getHubSport(getRoomSport(sport)).backdrop;

function extractRoomCodeFromInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.includes('room=')) {
    try {
      const normalizedUrl = trimmed.startsWith('http')
        ? trimmed
        : `https://squadbreak.local/${trimmed.replace(/^\/+/, '')}`;
      const url = new URL(normalizedUrl);
      const param = url.searchParams.get('room');
      if (param) {
        return param.replace(/[^A-Za-z2-9]/g, '').toUpperCase().slice(0, 6);
      }
    } catch {
      const match = trimmed.match(/room=([A-Za-z2-9]{1,6})/i);
      if (match) return match[1].toUpperCase();
    }
  }
  return trimmed.replace(/[^A-Za-z2-9]/g, '').toUpperCase().slice(0, 6);
}

function buildShareLink(code: string): string {
  if (typeof window === 'undefined') return `?room=${code}`;
  const url = new URL(window.location.href);
  url.search = `?room=${encodeURIComponent(code)}`;
  url.hash = '';
  return url.toString();
}

const WS_PING_INTERVAL_MS = 15_000;
const WS_PONG_TIMEOUT_MS = 8_000;
const WS_CLOSE_SUPERSEDED = 4009;
const WS_PENDING_TTL_MS = 12_000;
const WS_PENDING_MAX = 16;

function findSavedRoomToken(code: string): string | undefined {
  try {
    const fromSession = sessionStorage.getItem(`${SESSION_TOKEN_PREFIX}${code}`);
    if (fromSession) return fromSession;
  } catch {
    // Ignore storage restrictions
  }
  const fromLocal = loadSavedRooms().find((r) => r.code === code)?.playerToken;
  return fromLocal || undefined;
}

function syncBrowserRoomQuery(code: string | null) {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (code) {
      url.searchParams.set('room', code);
    } else {
      url.searchParams.delete('room');
    }
    window.history.replaceState({}, '', url.toString());
  } catch {
    // Ignore history API restrictions in sandboxed iframes
  }
}

async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export const MultiplayerSetupPage: React.FC<MultiplayerSetupPageProps> = ({
  initialRoomCode,
  initialSport = 'soccer',
  settings,
  onUpdateSettings,
  onOpenSettings,
  onOpenProfile,
  onBackToSports,
  onReturnHome,
  onPlayingStateChange,
}) => {
  const [displayName] = useState<string>(() => {
    try {
      return (
        sessionStorage.getItem(SESSION_NAME_KEY) ||
        loadCareerProfile().managerName ||
        'Manager'
      );
    } catch {
      return 'Manager';
    }
  });

  const [joinInput, setJoinInput] = useState<string>(() =>
    initialRoomCode ? extractRoomCodeFromInput(initialRoomCode) : ''
  );

  const [room, setRoom] = useState<MultiplayerRoomSnapshot | null>(null);
  const [playerToken, setPlayerToken] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [busyAction, setBusyAction] = useState<'create' | 'join' | null>(() =>
    initialRoomCode ? 'join' : 'create'
  );
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [joinPlayerName, setJoinPlayerName] = useState<string>(() => {
    try {
      return (
        sessionStorage.getItem(SESSION_NAME_KEY) ||
        loadCareerProfile().managerName ||
        'Manager'
      );
    } catch {
      return 'Manager';
    }
  });
  const [savedRooms, setSavedRooms] = useState<SavedRoomRecord[]>(() => loadSavedRooms());
  const [showRulebook, setShowRulebook] = useState<boolean>(false);
  const [showJoinDialog, setShowJoinDialog] = useState<boolean>(false);

  const wsRef = useRef<WebSocket | null>(null);
  const wsAuthenticatedRef = useRef<boolean>(false);
  const pendingMessagesRef = useRef<Array<{ msg: ClientWsMessage; queuedAt: number }>>([]);
  const reconnectTimerRef = useRef<number | null>(null);
  const wsPingTimerRef = useRef<number | null>(null);
  const wsPongTimeoutRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef<number>(0);
  const authFailedRef = useRef<boolean>(false);
  const autoInitAttemptedRef = useRef<boolean>(false);
  const soundEnabledRef = useRef<boolean>(settings.soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = settings.soundEnabled;
  }, [settings.soundEnabled]);

  const parsedJoinCode = useMemo(() => extractRoomCodeFromInput(joinInput), [joinInput]);

  useEffect(() => {
    try {
      sessionStorage.setItem(SESSION_NAME_KEY, displayName);
      if (displayName.trim()) {
        updateCareerManagerName(displayName);
      }
    } catch {
      // Ignore storage errors
    }
  }, [displayName]);

  useEffect(() => {
    onPlayingStateChange?.(Boolean(room && (room.status === 'PLAYING' || room.status === 'ENDED')));
  }, [room, onPlayingStateChange]);

  useEffect(() => {
    return () => {
      onPlayingStateChange?.(false);
    };
  }, [onPlayingStateChange]);

  // Connect & maintain WebSocket once a room + token is active
  useEffect(() => {
    if (!room?.code || !playerToken) {
      if (wsPingTimerRef.current) {
        window.clearInterval(wsPingTimerRef.current);
        wsPingTimerRef.current = null;
      }
      if (wsPongTimeoutRef.current) {
        window.clearTimeout(wsPongTimeoutRef.current);
        wsPongTimeoutRef.current = null;
      }
      wsAuthenticatedRef.current = false;
      pendingMessagesRef.current = [];
      if (wsRef.current) {
        const old = wsRef.current;
        wsRef.current = null;
        old.close();
      }
      setWsConnected(false);
      return;
    }

    let cancelled = false;
    const roomCode = room.code;
    authFailedRef.current = false;
    wsAuthenticatedRef.current = false;
    reconnectAttemptRef.current = 0;

    const clearPongTimeout = () => {
      if (wsPongTimeoutRef.current) {
        window.clearTimeout(wsPongTimeoutRef.current);
        wsPongTimeoutRef.current = null;
      }
    };

    const clearSocketTimers = () => {
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (wsPingTimerRef.current) {
        window.clearInterval(wsPingTimerRef.current);
        wsPingTimerRef.current = null;
      }
      clearPongTimeout();
    };

    const flushPendingMessages = (socket: WebSocket) => {
      if (wsRef.current !== socket || socket.readyState !== WebSocket.OPEN || !wsAuthenticatedRef.current) {
        return;
      }
      const now = Date.now();
      const queued = pendingMessagesRef.current;
      pendingMessagesRef.current = [];
      for (const entry of queued) {
        if (now - entry.queuedAt > WS_PENDING_TTL_MS) continue;
        try {
          socket.send(JSON.stringify(entry.msg));
        } catch {
          // Stop flushing if the socket dropped mid-send
          break;
        }
      }
    };

    const scheduleReconnect = () => {
      if (cancelled || authFailedRef.current) return;
      const attempt = reconnectAttemptRef.current;
      reconnectAttemptRef.current = Math.min(attempt + 1, 6);
      const jitter = Math.round(Math.random() * 350);
      const delayMs = Math.min(5000, Math.round(900 * Math.pow(1.45, attempt) + jitter));
      reconnectTimerRef.current = window.setTimeout(connect, delayMs);
    };

    const connect = () => {
      if (cancelled || authFailedRef.current) return;
      clearSocketTimers();
      wsAuthenticatedRef.current = false;
      if (wsRef.current && wsRef.current.readyState !== WebSocket.CLOSED) {
        const prev = wsRef.current;
        wsRef.current = null;
        try {
          prev.close();
        } catch {
          // Ignore close errors
        }
      }

      let socket: WebSocket;
      try {
        socket = new WebSocket(resolveMultiplayerWsUrl());
      } catch {
        setWsConnected(false);
        setErrorBanner('Could not open live WebSocket connection to multiplayer server.');
        scheduleReconnect();
        return;
      }
      wsRef.current = socket;

      socket.onopen = () => {
        if (cancelled || wsRef.current !== socket) {
          socket.close();
          return;
        }
        reconnectAttemptRef.current = 0;
        try {
          socket.send(JSON.stringify({ type: 'AUTH', code: roomCode, playerToken }));
        } catch {
          socket.close();
          return;
        }
        wsPingTimerRef.current = window.setInterval(() => {
          if (wsRef.current === socket && socket.readyState === WebSocket.OPEN) {
            try {
              socket.send(JSON.stringify({ type: 'PING' }));
              clearPongTimeout();
              wsPongTimeoutRef.current = window.setTimeout(() => {
                if (wsRef.current === socket) {
                  try {
                    socket.close(4000, 'Heartbeat timeout');
                  } catch {
                    // Ignore close errors
                  }
                }
              }, WS_PONG_TIMEOUT_MS);
            } catch {
              try {
                socket.close();
              } catch {
                // Ignore close errors
              }
            }
          }
        }, WS_PING_INTERVAL_MS);
      };

      socket.onmessage = (event) => {
        if (cancelled || wsRef.current !== socket) return;
        // Any server frame proves the socket is alive
        clearPongTimeout();
        try {
          const msg = JSON.parse(String(event.data)) as ServerWsMessage;
          if (msg.type === 'PONG') {
            return;
          }
          if (msg.type === 'ROOM_STATE') {
            wsAuthenticatedRef.current = true;
            setWsConnected(true);
            setRoom(applyMarketSnapshot(msg.room));
            setErrorBanner(null);
            flushPendingMessages(socket);
            const mySeat = msg.room.seats.find((s) => s.seatIndex === msg.room.mySeatIndex);
            if (mySeat) {
              setSavedRooms(
                upsertSavedRoom({
                  code: msg.room.code,
                  roomName: msg.room.roomName,
                  displayName: mySeat.displayName,
                  playerToken,
                  isHost: msg.room.isHost,
                  sport: msg.room.config.sport,
                  updatedAt: Date.now(),
                })
              );
            }
          } else if (msg.type === 'ERROR') {
            setErrorBanner(msg.message);
            playCardDiscard(soundEnabledRef.current);
          } else if (msg.type === 'AUTH_ERROR') {
            authFailedRef.current = true;
            wsAuthenticatedRef.current = false;
            pendingMessagesRef.current = [];
            clearSocketTimers();
            setErrorBanner(msg.message || 'Room authentication failed.');
            playCardDiscard(soundEnabledRef.current);
            try {
              sessionStorage.removeItem(`${SESSION_TOKEN_PREFIX}${roomCode}`);
            } catch {
              // Ignore
            }
            if (msg.roomNotFound) {
              syncBrowserRoomQuery(null);
            }
            wsRef.current = null;
            try {
              socket.close();
            } catch {
              // Ignore
            }
            setRoom(null);
            setPlayerToken(null);
            setWsConnected(false);
          } else if (msg.type === 'KICKED') {
            authFailedRef.current = true;
            wsAuthenticatedRef.current = false;
            pendingMessagesRef.current = [];
            clearSocketTimers();
            setErrorBanner(msg.reason || 'You were removed from the room.');
            try {
              sessionStorage.removeItem(`${SESSION_TOKEN_PREFIX}${roomCode}`);
            } catch {
              // Ignore
            }
            syncBrowserRoomQuery(null);
            wsRef.current = null;
            setRoom(null);
            setPlayerToken(null);
            setWsConnected(false);
          }
        } catch {
          // Ignore malformed payload
        }
      };

      socket.onclose = (event) => {
        if (wsRef.current !== socket) return;
        wsRef.current = null;
        wsAuthenticatedRef.current = false;
        clearSocketTimers();
        setWsConnected(false);

        if (event.code === WS_CLOSE_SUPERSEDED) {
          authFailedRef.current = true;
          pendingMessagesRef.current = [];
          setErrorBanner('This room was opened in another tab or window.');
          return;
        }

        if (!cancelled && !authFailedRef.current) {
          scheduleReconnect();
        }
      };

      socket.onerror = () => {
        if (wsRef.current !== socket) return;
        try {
          socket.close();
        } catch {
          // Ignore close errors
        }
      };
    };

    const handleResumeNetwork = () => {
      if (cancelled || authFailedRef.current) return;
      if (document.visibilityState === 'hidden') return;
      const cur = wsRef.current;
      if (!cur || (cur.readyState !== WebSocket.OPEN && cur.readyState !== WebSocket.CONNECTING)) {
        reconnectAttemptRef.current = 0;
        connect();
      } else if (cur.readyState === WebSocket.OPEN) {
        // Immediately probe an open socket after tab/network wake to catch silent half-open drops
        try {
          cur.send(JSON.stringify({ type: 'PING' }));
          clearPongTimeout();
          wsPongTimeoutRef.current = window.setTimeout(() => {
            if (wsRef.current === cur) {
              try {
                cur.close(4000, 'Resume heartbeat timeout');
              } catch {
                // Ignore
              }
            }
          }, WS_PONG_TIMEOUT_MS);
        } catch {
          try {
            cur.close();
          } catch {
            // Ignore
          }
        }
      }
    };

    window.addEventListener('online', handleResumeNetwork);
    document.addEventListener('visibilitychange', handleResumeNetwork);
    connect();

    return () => {
      cancelled = true;
      window.removeEventListener('online', handleResumeNetwork);
      document.removeEventListener('visibilitychange', handleResumeNetwork);
      clearSocketTimers();
      wsAuthenticatedRef.current = false;
      pendingMessagesRef.current = [];
      if (wsRef.current) {
        const old = wsRef.current;
        wsRef.current = null;
        old.close();
      }
    };
  }, [room?.code, playerToken]);

  const sendWs = useCallback((msg: ClientWsMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN && wsAuthenticatedRef.current) {
      try {
        ws.send(JSON.stringify(msg));
        return;
      } catch {
        // Fall through to queue/reconnect below
      }
    }
    if (!authFailedRef.current && msg.type !== 'PING') {
      pendingMessagesRef.current = [
        ...pendingMessagesRef.current.slice(-(WS_PENDING_MAX - 1)),
        { msg, queuedAt: Date.now() },
      ];
      return;
    }
    setErrorBanner('Reconnecting to room server — please try again in a moment.');
  }, []);

  const readJsonSafely = async (res: Response): Promise<Record<string, unknown>> => {
    const raw = await res.text();
    if (!raw) return {};
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      const looksLikeHtml = /^\s*<!doctype\s+html|^\s*<html/i.test(raw);
      if (looksLikeHtml && !isRemoteMultiplayerBackendConfigured()) {
        return {
          error:
            'Multiplayer server is not reachable on this static host. Configure VITE_API_URL / VITE_WS_URL to point to your Node WebSocket server.',
        };
      }
      return { error: `Server returned an unexpected response (${res.status}).` };
    }
  };

  const fetchWithColdStartRetry = async (
    apiPath: string,
    init: RequestInit,
    retries = 2
  ): Promise<Response> => {
    const primaryUrl = buildMultiplayerApiUrl(apiPath);
    const sameOriginUrl = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
    const hasProxyFallback = primaryUrl !== sameOriginUrl;
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const res = await fetch(primaryUrl, init);
        if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt < retries) {
          await new Promise((r) => window.setTimeout(r, 2500 * (attempt + 1)));
          continue;
        }
        return res;
      } catch (err) {
        lastError = err;
        // If a cross-origin VITE_API_URL fetch was blocked by CORS, immediately try same-origin Vercel proxy
        if (hasProxyFallback) {
          try {
            const proxyRes = await fetch(sameOriginUrl, init);
            if (proxyRes.status !== 502 && proxyRes.status !== 503 && proxyRes.status !== 504) {
              return proxyRes;
            }
          } catch {
            // Continue retry loop below
          }
        }
        if (attempt < retries) {
          await new Promise((r) => window.setTimeout(r, 2500 * (attempt + 1)));
          continue;
        }
      }
    }
    throw lastError ?? new Error('Unable to reach multiplayer server');
  };

  const handleJoinRoom = useCallback(
    async (codeOverride?: string, existingToken?: string) => {
      const codeToJoin = extractRoomCodeFromInput(codeOverride ?? joinInput);
      if (codeToJoin.length !== 6) {
        setErrorBanner('Enter a valid 6-character room code or invite link.');
        return;
      }
      if (!existingToken && settings.autoFullscreen) {
        tryEnterBrowserFullscreen();
      }
      setBusyAction('join');
      setErrorBanner(null);

      const storedToken = existingToken ?? findSavedRoomToken(codeToJoin);

      const effectiveName = (joinPlayerName || displayName).trim() || 'Player';
      try {
        const res = await fetchWithColdStartRetry(
          `/api/rooms/${encodeURIComponent(codeToJoin)}/join`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              displayName: effectiveName,
              playerToken: storedToken,
            }),
          }
        );
        const data = await readJsonSafely(res);
        if (!res.ok || !data || typeof data !== 'object' || !('room' in data) || !('playerToken' in data)) {
          setErrorBanner(
            typeof data.error === 'string' ? data.error : `Unable to join room ${codeToJoin}.`
          );
          playCardDiscard(settings.soundEnabled);
          return;
        }
        const joined = data as unknown as CreateOrJoinRoomResponse;

        // Cleanly vacate previous lobby seat when switching into another room
        if (
          room?.code &&
          room.code !== joined.room.code &&
          room.status === 'LOBBY' &&
          wsRef.current?.readyState === WebSocket.OPEN
        ) {
          try {
            wsRef.current.send(JSON.stringify({ type: 'LEAVE_ROOM' }));
            sessionStorage.removeItem(`${SESSION_TOKEN_PREFIX}${room.code}`);
          } catch {
            // Ignore
          }
        }

        try {
          sessionStorage.setItem(`${SESSION_TOKEN_PREFIX}${joined.room.code}`, joined.playerToken);
        } catch {
          // Ignore
        }
        syncBrowserRoomQuery(joined.room.code);
        const mySeat = joined.room.seats.find((s) => s.seatIndex === joined.room.mySeatIndex);
        const resolvedName = mySeat?.displayName || effectiveName;
        setSavedRooms(
          upsertSavedRoom({
            code: joined.room.code,
            roomName: joined.room.roomName,
            displayName: resolvedName,
            playerToken: joined.playerToken,
            isHost: joined.room.isHost,
            sport: joined.room.config.sport,
            updatedAt: Date.now(),
          })
        );
        setJoinInput('');
        setShowJoinDialog(false);
        setPlayerToken(joined.playerToken);
        setRoom(joined.room);
        playCardPlace(settings.soundEnabled);
      } catch {
        setErrorBanner('Failed to connect to multiplayer server.');
      } finally {
        setBusyAction(null);
      }
    },
    [displayName, joinInput, joinPlayerName, room?.code, room?.status, settings.autoFullscreen, settings.soundEnabled]
  );

  const handleCreateRoom = useCallback(async () => {
    if (settings.autoFullscreen) {
      tryEnterBrowserFullscreen();
    }
    setBusyAction('create');
    setErrorBanner(null);
    try {
      const hostName = displayName.trim() || 'Host';
      const res = await fetchWithColdStartRetry('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: hostName,
          sport: initialSport,
          league: 'Premier League' as LeagueName,
          soccerMode: 'mode-mystery',
          nbaMode: 'REGULAR' as NbaGameModeId,
          cricketLeague: 'INTERNATIONAL',
          cricketModeId: 'mode-mystery',
          basketballModeId: 'mode-mystery',
          nflModeId: 'mode-mystery',
        }),
      });
      const data = await readJsonSafely(res);
      if (!res.ok || !data || typeof data !== 'object' || !('room' in data) || !('playerToken' in data)) {
        setErrorBanner(
          typeof data.error === 'string' ? data.error : 'Could not create multiplayer room.'
        );
        return;
      }
      const created = data as unknown as CreateOrJoinRoomResponse;
      try {
        sessionStorage.setItem(`${SESSION_TOKEN_PREFIX}${created.room.code}`, created.playerToken);
      } catch {
        // Ignore
      }
      syncBrowserRoomQuery(created.room.code);
      setSavedRooms(
        upsertSavedRoom({
          code: created.room.code,
          roomName: created.room.roomName,
          displayName: hostName,
          playerToken: created.playerToken,
          isHost: true,
          sport: created.room.config.sport,
          updatedAt: Date.now(),
        })
      );
      setPlayerToken(created.playerToken);
      setRoom(created.room);
      playCardPlace(settings.soundEnabled);
    } catch {
      setErrorBanner('Could not reach multiplayer server to create room.');
    } finally {
      setBusyAction(null);
    }
  }, [displayName, initialSport, settings.autoFullscreen, settings.soundEnabled]);

  // Immediately open Multiplayer Room Lobby on mount (auto-join invite link or auto-create new room)
  useEffect(() => {
    if (autoInitAttemptedRef.current || room) return;
    autoInitAttemptedRef.current = true;
    const inviteCode = initialRoomCode ? extractRoomCodeFromInput(initialRoomCode) : '';
    if (inviteCode.length === 6) {
      void handleJoinRoom(inviteCode, findSavedRoomToken(inviteCode));
    } else {
      void handleCreateRoom();
    }
  }, [initialRoomCode, room, handleJoinRoom, handleCreateRoom]);

  const handleLeaveRoom = () => {
    playCardDiscard(settings.soundEnabled);
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(JSON.stringify({ type: 'LEAVE_ROOM' }));
      } catch {
        // Ignore
      }
    }
    if (room?.code) {
      try {
        sessionStorage.removeItem(`${SESSION_TOKEN_PREFIX}${room.code}`);
      } catch {
        // Ignore
      }
    }
    syncBrowserRoomQuery(null);
    setRoom(null);
    setPlayerToken(null);
    setWsConnected(false);
    setErrorBanner(null);
    (onBackToSports ?? onReturnHome)();
  };

  const handleCopy = async (kind: 'code' | 'link'): Promise<boolean> => {
    if (!room) return false;
    const ok = await copyTextSafely(kind === 'code' ? room.code : buildShareLink(room.code));
    if (ok) playCardPlace(settings.soundEnabled);
    return ok;
  };

  // Delegate directly to Live Multiplayer Arena when match starts or finishes
  if (room && (room.status === 'PLAYING' || room.status === 'ENDED') && room.match) {
    return (
      <MultiplayerArena
        room={room}
        wsConnected={wsConnected}
        serverError={errorBanner}
        onDismissError={() => setErrorBanner(null)}
        sendWs={sendWs}
        onLeaveRoom={handleLeaveRoom}
        settings={settings}
        onUpdateSettings={onUpdateSettings}
        onOpenSettings={onOpenSettings}
        onOpenProfile={onOpenProfile}
        onReturnHome={() => {
          syncBrowserRoomQuery(null);
          onReturnHome();
        }}
      />
    );
  }

  // ACTIVE LOBBY SCREEN
  if (room && room.status === 'LOBBY') {
    return (
      <>
        <LobbyPage
          room={room}
          wsConnected={wsConnected}
          error={errorBanner}
          settings={settings}
          sendWs={sendWs}
          onCopy={handleCopy}
          onDismissError={() => setErrorBanner(null)}
          onLeaveRoom={handleLeaveRoom}
          onReturnHome={() => {
            syncBrowserRoomQuery(null);
            onReturnHome();
          }}
          onOpenJoin={() => setShowJoinDialog(true)}
          onOpenProfile={onOpenProfile}
          onOpenRulebook={() => setShowRulebook(true)}
          onOpenSettings={onOpenSettings}
        />

        {/* Join Room Modal Dialog */}
        <Modal
          open={showJoinDialog}
          onClose={() => setShowJoinDialog(false)}
          ariaLabel="Join Multiplayer Room"
          title="Join Another Room"
          subtitle="Enter a 6-character room code or paste an invite link to switch lobbies."
          size="sm"
          zLayer="overlay"
          backdropImage={getSportLobbyBackdrop(room.config.sport)}
          bodyClassName="p-5"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (parsedJoinCode.length === 6 && busyAction === null) {
                void handleJoinRoom();
              }
            }}
            className="space-y-3"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="join-room-code-input"
                className="font-mono text-[11px] font-semibold text-blue-300 block"
              >
                Room Code or Invite Link
              </label>
              <input
                id="join-room-code-input"
                type="text"
                autoFocus
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                placeholder="e.g. X7K9M2 or https://...?room=X7K9M2"
                className="w-full h-11 rounded-xl border border-blue-400/35 bg-[#020A22] px-3.5 font-mono text-sm font-bold text-white tracking-wider focus:outline-none focus:border-fuchsia-400"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="join-player-name-input"
                className="font-mono text-[11px] font-semibold text-blue-300 block"
              >
                Your Player Name
              </label>
              <input
                id="join-player-name-input"
                type="text"
                maxLength={24}
                value={joinPlayerName}
                onChange={(e) => setJoinPlayerName(e.target.value)}
                placeholder="Manager Name"
                className="w-full h-10 rounded-xl border border-blue-400/30 bg-[#020A22] px-3.5 text-xs font-semibold text-white focus:outline-none focus:border-blue-400"
              />
            </div>

            {savedRooms.filter((r) => r.code !== room.code).length > 0 && (
              <div className="space-y-1.5 pt-1">
                <div className="font-mono text-[11px] font-semibold text-amber-300">
                  Your Named Rooms
                </div>
                <div className="max-h-36 overflow-y-auto space-y-1.5 pr-0.5">
                  {savedRooms
                    .filter((r) => r.code !== room.code)
                    .map((saved) => (
                      <button
                        key={saved.code}
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleJoinRoom(saved.code, saved.playerToken)}
                        className="w-full rounded-xl border border-blue-400/30 bg-[#041236] hover:border-fuchsia-400/65 hover:bg-[#071D52] px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="font-display text-xs font-bold text-white truncate">
                            {saved.roomName}
                          </div>
                          <div className="font-mono text-[10.5px] text-slate-300 truncate">
                            {saved.code} · {saved.displayName} {saved.isHost ? '(Host)' : ''}
                          </div>
                        </div>
                        <span className="font-mono text-[11px] font-bold text-blue-300 shrink-0">
                          Rejoin
                        </span>
                      </button>
                    ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                variant="secondary"
                size="md"
                onClick={() => setShowJoinDialog(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={busyAction !== null || parsedJoinCode.length !== 6}
                className="bg-gradient-to-r from-[#2563EB] to-[#3B82F6] border-blue-300/60"
              >
                {busyAction === 'join' ? 'Joining...' : 'Join Room'}
              </Button>
            </div>
          </form>
        </Modal>

        {showRulebook && (
          <MatchSport
            league={
              room.config.sport === 'cricket'
                ? CRICKET_LEAGUE_NAMES[room.config.cricketLeague ?? 'INTERNATIONAL']
                : null
            }
          >
            <RulebookPage sport={room.config.sport} onClose={() => setShowRulebook(false)} />
          </MatchSport>
        )}
      </>
    );
  }

  // INSTANT OPENING / FALLBACK STATE (No intermediate Create/Join page)
  const lobbyBackdrop = getSportLobbyBackdrop(initialSport);
  return (
    <div className="relative z-10 w-full max-w-md mx-auto px-4 flex-1 h-full min-h-0 flex flex-col items-center justify-center overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#02081E]">
        <img
          src={lobbyBackdrop}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center opacity-95 brightness-95 saturate-110"
        />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(2,8,26,0.12)_0%,rgba(2,8,26,0.45)_100%)]" />
      </div>
      <div className="relative z-10 w-full rounded-2xl border border-[#2563EB]/75 bg-gradient-to-b from-[#041338] to-[#020A22] p-6 text-center space-y-4 shadow-[0_0_28px_rgba(37,99,235,0.3)]">
        {busyAction !== null && !errorBanner ? (
          <>
            <div className="w-11 h-11 rounded-xl border border-blue-400/50 bg-blue-500/20 mx-auto flex items-center justify-center">
              <RefreshCw className="w-5 h-5 text-blue-300 animate-spin" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-white">
                {busyAction === 'join' ? 'Joining Multiplayer Room...' : 'Opening Multiplayer Room...'}
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                Preparing your private lobby and invite code.
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="text-sm font-bold text-rose-200">
              {errorBanner || 'Unable to open multiplayer room.'}
            </div>
            <div className="flex items-center justify-center gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleCreateRoom()}
                className="bg-gradient-to-r from-[#2563EB] to-[#3B82F6] border-blue-300/60"
              >
                Create New Room
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={onBackToSports ?? onReturnHome}
              >
                Back
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
