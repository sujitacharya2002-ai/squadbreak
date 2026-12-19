import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Check,
  Coins,
  Copy,
  Crown,
  Home,
  Info,
  Link2,
  Lock,
  Maximize2,
  Menu,
  Minimize2,
  Pencil,
  Play,
  RefreshCw,
  Settings,
  Trophy,
  Unlock,
  User,
  UserCheck,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  GAME_MODE_LEAGUES,
  LeagueName,
} from '../data/gddData';
import { applyMarketSnapshot } from '../utils/marketSnapshotCache';
import {
  MULTIPLAYER_GAME_MODES,
  getMultiplayerSoccerModeDef,
} from '../data/gameModesRegistry';
import {
  AUCTION_DEFAULT_CONFIG,
  AUCTION_STARTING_BUDGET_PRESETS,
  normalizeAuctionBudget,
  normalizeAuctionRarityPrices,
} from '../config/auctionConfig';
import type { CardRarityKey } from '../data/playerMetadata';
import { NBA_GAME_MODES, NbaGameModeId } from '../types/nba2k';
import type {
  ClientWsMessage,
  CreateOrJoinRoomResponse,
  MultiplayerRoomConfig,
  MultiplayerRoomSnapshot,
  RoomSport,
  ServerWsMessage,
} from '../types/multiplayer';
import {
  isBrowserFullscreenActive,
  isBrowserFullscreenSupported,
  subscribeBrowserFullscreen,
  tryEnterBrowserFullscreen,
  tryExitBrowserFullscreen,
  type GameSettings,
} from '../utils/gameSettings';
import { loadCareerProfile, updateCareerManagerName } from '../utils/careerProfile';
import { playCardDiscard, playCardPlace } from '../utils/soundFx';
import { MultiplayerArena } from './MultiplayerArena';
import { RulebookModal } from './RulebookModal';
import { StadiumBackdropLayer } from './StadiumBackdropLayer';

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

const LOBBY_STADIUM_BG = '/assets/aistudio/image_c83a11fa.png';

const SoccerBallEmblem: React.FC = () => (
  <svg viewBox="0 0 32 32" className="w-7 h-7 shrink-0 drop-shadow-[0_0_8px_rgba(96,165,250,0.6)]" fill="none" aria-hidden="true">
    <circle cx="16" cy="16" r="13.5" fill="#F8FAFC" stroke="#3B82F6" strokeWidth="1.8" />
    <polygon points="16,9.5 21,13.1 19.1,19 12.9,19 11,13.1" fill="#1D4ED8" />
    <path d="M16 9.5V3.2M21 13.1L27.5 11.2M19.1 19L23.8 25.2M12.9 19L8.2 25.2M11 13.1L4.5 11.2" stroke="#1E3A8A" strokeWidth="1.5" strokeLinecap="round" />
    <polygon points="16,2.5 19.5,4.2 12.5,4.2" fill="#1D4ED8" />
    <polygon points="28.6,12 26.8,8.8 29.2,14.8" fill="#1D4ED8" />
    <polygon points="3.4,12 5.2,8.8 2.8,14.8" fill="#1D4ED8" />
    <polygon points="22.8,26.8 26.4,23.6 25.2,27" fill="#1D4ED8" />
    <polygon points="9.2,26.8 5.6,23.6 6.8,27" fill="#1D4ED8" />
  </svg>
);

const MysteryShieldEmblem: React.FC<{ active?: boolean }> = ({ active = false }) => (
  <svg
    viewBox="0 0 56 56"
    className={`w-12 h-12 shrink-0 transition-transform duration-200 ${
      active ? 'scale-105 drop-shadow-[0_0_14px_rgba(244,114,182,0.7)]' : 'drop-shadow-[0_0_8px_rgba(244,63,94,0.35)]'
    }`}
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M28 5L47 12.4V26.2C47 37.9 39.1 47.4 28 51.5C16.9 47.4 9 37.9 9 26.2V12.4L28 5Z"
      fill="url(#mysteryShieldFill)"
      stroke={active ? '#F9A8D4' : '#FB7185'}
      strokeWidth="2.4"
    />
    <path
      d="M28 9.2L43 15V26C43 35.6 36.7 43.3 28 46.8C19.3 43.3 13 35.6 13 26V15L28 9.2Z"
      stroke="rgba(255,255,255,0.22)"
      strokeWidth="1.2"
    />
    <text
      x="28"
      y="36.5"
      textAnchor="middle"
      fill="#FFFFFF"
      fontSize="24"
      fontWeight="800"
      fontFamily="Outfit, system-ui, sans-serif"
    >
      ?
    </text>
    <defs>
      <linearGradient id="mysteryShieldFill" x1="12" y1="6" x2="44" y2="50" gradientUnits="userSpaceOnUse">
        <stop stopColor="#E11D48" />
        <stop offset="1" stopColor="#881337" />
      </linearGradient>
    </defs>
  </svg>
);

const AuctionGavelEmblem: React.FC<{ active?: boolean }> = ({ active = false }) => (
  <svg
    viewBox="0 0 56 56"
    className={`w-12 h-12 shrink-0 transition-transform duration-200 ${
      active ? 'scale-105 drop-shadow-[0_0_14px_rgba(251,191,36,0.75)]' : 'drop-shadow-[0_0_10px_rgba(245,158,11,0.4)]'
    }`}
    fill="none"
    aria-hidden="true"
  >
    {/* Base sound block */}
    <rect x="13" y="40" width="20" height="5.5" rx="2.5" fill="url(#gavelGold)" />
    <rect x="16.5" y="36.5" width="13" height="3.5" rx="1.4" fill="#FDE68A" />
    {/* Handle */}
    <path
      d="M29 24.5L44.5 40"
      stroke="url(#gavelGold)"
      strokeWidth="5.2"
      strokeLinecap="round"
    />
    {/* Gavel head */}
    <g transform="rotate(-45 25 21)">
      <rect x="15" y="13" width="20" height="14" rx="2.5" fill="url(#gavelGold)" stroke="#FEF3C7" strokeWidth="1.2" />
      <rect x="12.5" y="11.5" width="4" height="17" rx="1.8" fill="#FDE68A" />
      <rect x="33.5" y="11.5" width="4" height="17" rx="1.8" fill="#FDE68A" />
    </g>
    <defs>
      <linearGradient id="gavelGold" x1="12" y1="12" x2="44" y2="45" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FDE68A" />
        <stop offset="0.5" stopColor="#F59E0B" />
        <stop offset="1" stopColor="#B45309" />
      </linearGradient>
    </defs>
  </svg>
);

function getManagerInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'MG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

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

function resolveMultiplayerWsUrl(): string {
  const configured = import.meta.env.VITE_WS_URL?.trim();
  const pageProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  if (!configured) {
    return `${pageProto}//${window.location.host}/ws`;
  }
  const withProto = configured.startsWith('ws://') || configured.startsWith('wss://')
    ? configured
    : `${pageProto}//${configured.replace(/^\/\//, '')}`;
  const trimmed = withProto.replace(/\/$/, '');
  return trimmed.endsWith('/ws') ? trimmed : `${trimmed}/ws`;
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
  const [copiedState, setCopiedState] = useState<'code' | 'link' | null>(null);
  const [lobbyNameDraft, setLobbyNameDraft] = useState<string>('');
  const [editingMyName, setEditingMyName] = useState<boolean>(false);
  const [roomNameDraft, setRoomNameDraft] = useState<string>('');
  const [editingRoomName, setEditingRoomName] = useState<boolean>(false);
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
  const [showNavMenu, setShowNavMenu] = useState<boolean>(false);
  const [showJoinDialog, setShowJoinDialog] = useState<boolean>(false);
  const [mobileTab, setMobileTab] = useState<'setup' | 'players'>('setup');
  const [lobbyPanelTab, setLobbyPanelTab] = useState<'seats' | 'leaderboard'>('seats');
  const [browserFs, setBrowserFs] = useState<boolean>(() => isBrowserFullscreenActive());

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const wsPingTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef<number>(0);
  const authFailedRef = useRef<boolean>(false);
  const autoInitAttemptedRef = useRef<boolean>(false);
  const navMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => subscribeBrowserFullscreen(setBrowserFs), []);

  useEffect(() => {
    if (!showNavMenu && !showJoinDialog) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        showNavMenu &&
        navMenuRef.current &&
        !navMenuRef.current.contains(e.target as Node)
      ) {
        setShowNavMenu(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowNavMenu(false);
        setShowJoinDialog(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showNavMenu, showJoinDialog]);

  const handleToggleFullscreen = () => {
    if (isBrowserFullscreenActive()) {
      tryExitBrowserFullscreen(true);
    } else {
      tryEnterBrowserFullscreen(true);
    }
  };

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
    reconnectAttemptRef.current = 0;

    const clearSocketTimers = () => {
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (wsPingTimerRef.current) {
        window.clearInterval(wsPingTimerRef.current);
        wsPingTimerRef.current = null;
      }
    };

    const connect = () => {
      if (cancelled || authFailedRef.current) return;
      clearSocketTimers();
      if (wsRef.current && wsRef.current.readyState !== WebSocket.CLOSED) {
        const prev = wsRef.current;
        wsRef.current = null;
        try {
          prev.close();
        } catch {
          // Ignore close errors
        }
      }

      const socket = new WebSocket(resolveMultiplayerWsUrl());
      wsRef.current = socket;

      socket.onopen = () => {
        if (cancelled || wsRef.current !== socket) {
          socket.close();
          return;
        }
        reconnectAttemptRef.current = 0;
        setWsConnected(true);
        socket.send(JSON.stringify({ type: 'AUTH', code: roomCode, playerToken }));
        wsPingTimerRef.current = window.setInterval(() => {
          if (wsRef.current === socket && socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: 'PING' }));
          }
        }, 20_000);
      };

      socket.onmessage = (event) => {
        if (cancelled || wsRef.current !== socket) return;
        try {
          const msg = JSON.parse(String(event.data)) as ServerWsMessage;
          if (msg.type === 'PONG') {
            return;
          }
          if (msg.type === 'ROOM_STATE') {
            setRoom(applyMarketSnapshot(msg.room));
            setErrorBanner(null);
            const mySeat = msg.room.seats.find((s) => s.seatIndex === msg.room.mySeatIndex);
            if (mySeat) {
              setLobbyNameDraft((prev) => prev || mySeat.displayName);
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
            playCardDiscard(settings.soundEnabled);
          } else if (msg.type === 'AUTH_ERROR') {
            authFailedRef.current = true;
            clearSocketTimers();
            setErrorBanner(msg.message || 'Room authentication failed.');
            playCardDiscard(settings.soundEnabled);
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

      socket.onclose = () => {
        if (wsRef.current !== socket) return;
        wsRef.current = null;
        if (wsPingTimerRef.current) {
          window.clearInterval(wsPingTimerRef.current);
          wsPingTimerRef.current = null;
        }
        setWsConnected(false);
        if (!cancelled && !authFailedRef.current) {
          const attempt = reconnectAttemptRef.current;
          reconnectAttemptRef.current = Math.min(attempt + 1, 6);
          const delayMs = Math.min(5000, Math.round(1000 * Math.pow(1.4, attempt)));
          reconnectTimerRef.current = window.setTimeout(connect, delayMs);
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
      if (wsRef.current) {
        const old = wsRef.current;
        wsRef.current = null;
        old.close();
      }
    };
  }, [room?.code, playerToken, settings.soundEnabled]);

  const sendWs = useCallback((msg: ClientWsMessage) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      setErrorBanner('Reconnecting to room server — please try again in a moment.');
      return;
    }
    ws.send(JSON.stringify(msg));
  }, []);

  const readJsonSafely = async (res: Response): Promise<Record<string, unknown>> => {
    const raw = await res.text();
    if (!raw) return {};
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return { error: `Server returned an unexpected response (${res.status}).` };
    }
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

      let storedToken = existingToken;
      if (!storedToken) {
        try {
          storedToken = sessionStorage.getItem(`${SESSION_TOKEN_PREFIX}${codeToJoin}`) || undefined;
        } catch {
          // Ignore
        }
      }

      const effectiveName = (joinPlayerName || displayName).trim() || 'Player';
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(codeToJoin)}/join`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            displayName: effectiveName,
            playerToken: storedToken,
          }),
        });
        const data = await readJsonSafely(res);
        if (!res.ok) {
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
        setLobbyNameDraft(resolvedName);
        setRoomNameDraft(joined.room.roomName);
        setEditingRoomName(false);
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
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: hostName,
          sport: initialSport,
          league: 'Premier League' as LeagueName,
          soccerMode: 'mode-mystery',
          nbaMode: 'REGULAR' as NbaGameModeId,
        }),
      });
      const data = await readJsonSafely(res);
      if (!res.ok) {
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
      setLobbyNameDraft(hostName);
      setRoomNameDraft(created.room.roomName);
      setEditingRoomName(false);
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
      let token: string | undefined;
      try {
        token = sessionStorage.getItem(`${SESSION_TOKEN_PREFIX}${inviteCode}`) || undefined;
      } catch {
        // Ignore
      }
      void handleJoinRoom(inviteCode, token);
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

  const handleCopy = async (kind: 'code' | 'link') => {
    if (!room) return;
    const text = kind === 'code' ? room.code : buildShareLink(room.code);
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedState(kind);
      playCardPlace(settings.soundEnabled);
      window.setTimeout(() => setCopiedState((cur) => (cur === kind ? null : cur)), 2000);
    }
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
    const mySeat = room.seats.find((s) => s.seatIndex === room.mySeatIndex);
    const humanSeats = room.seats.filter((s) => !s.isBot);
    const humanCount = humanSeats.length;
    const connectedHumanCount = humanSeats.filter((s) => s.connected).length;
    const unreadyGuests = room.seats.filter((s) => !s.isBot && !s.isHost && !s.ready);
    const activeSoccerMode = getMultiplayerSoccerModeDef(room.config.soccerRuleIds?.[0]);
    const isAuctionLobby = room.config.sport === 'soccer' && activeSoccerMode.id === 'mode-auction';
    const canStartWithBotsAlone =
      isAuctionLobby && room.config.fillWithBots && room.config.maxPlayers >= 2;
    const canStartMatch =
      room.isHost &&
      (canStartWithBotsAlone ? humanCount >= 1 : humanCount >= 2) &&
      unreadyGuests.length === 0;
    const maxCap = room.config.sport === 'nba' ? 4 : 5;
    const openBotSeats = Math.max(0, room.config.maxPlayers - humanCount);

    const effectiveAuctionBudget = normalizeAuctionBudget(room.config.auctionBudget);
    const effectiveAuctionPrices = normalizeAuctionRarityPrices(room.config.auctionPriceOverrides);
    const lockedLeaguesForMode = activeSoccerMode.lockedLeagues ?? [];

    const activeNbaMode =
      NBA_GAME_MODES.find((m) => m.id === room.config.nbaMode) ?? NBA_GAME_MODES[0];

    const disabledStartReason =
      !canStartWithBotsAlone && humanCount < 2
        ? 'Need at least 2 human players in the lobby to kick off.'
        : unreadyGuests.length > 0
        ? `Waiting for ${unreadyGuests.map((g) => g.displayName).join(', ')} to Ready Up.`
        : null;

    const handleLobbyModeSelect = (modeId: 'mode-mystery' | 'mode-auction') => {
      if (!room.isHost || activeSoccerMode.id === modeId) return;
      const targetMode = getMultiplayerSoccerModeDef(modeId);
      const locked = targetMode.lockedLeagues ?? [];
      const nextLeague = locked.includes(room.config.league)
        ? targetMode.recommendedLeague
        : room.config.league;
      sendWs({
        type: 'UPDATE_CONFIG',
        patch: {
          soccerRuleIds: [modeId],
          league: nextLeague,
          ...(modeId === 'mode-auction' && !room.config.auctionBudget
            ? { auctionBudget: AUCTION_DEFAULT_CONFIG.startingCoins }
            : {}),
        },
      });
      playCardPlace(settings.soundEnabled);
    };

    const handleLobbyLeagueSelect = (leagueName: LeagueName) => {
      if (!room.isHost) return;
      if (lockedLeaguesForMode.includes(leagueName)) return;
      sendWs({
        type: 'UPDATE_CONFIG',
        patch: { league: leagueName, soccerRuleIds: [activeSoccerMode.id] },
      });
      playCardPlace(settings.soundEnabled);
    };

    const aiSummaryLabel = room.config.fillWithBots
      ? openBotSeats > 0
        ? humanCount < 2 && !canStartWithBotsAlone
          ? `ON (+${openBotSeats} AI after 2P)`
          : `ON (+${openBotSeats} AI Bot${openBotSeats === 1 ? '' : 's'})`
        : 'ON (Full Human Table)'
      : 'OFF (Humans Only)';

    const rowOneLeagues = GAME_MODE_LEAGUES.slice(0, 4);
    const rowTwoLeagues = GAME_MODE_LEAGUES.slice(4, 7);

    return (
      <div className="relative z-10 sb-lobby-shell text-slate-100">
        {/* Classic Red & Blue Stadium Backdrop */}
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#02081E]">
          <img
            src={LOBBY_STADIUM_BG}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center opacity-95 brightness-95 saturate-110"
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(2,8,26,0.12)_0%,rgba(2,8,26,0.45)_100%)]" />
        </div>

        <div className="relative z-10 flex-1 min-h-0 flex flex-col gap-3 max-w-[1440px] w-full mx-auto px-1 sm:px-2 py-0.5 sm:py-1">
          {/* 1. Unified Single-Line Top Header Toolbar */}
          <header className="shrink-0 rounded-2xl border border-[#2B6EFF]/80 bg-gradient-to-r from-[#041238]/95 via-[#051848]/95 to-[#041238]/95 px-3 lg:px-4 py-2 flex flex-wrap md:flex-nowrap items-center justify-between gap-2 shadow-[0_0_24px_rgba(37,99,235,0.32),inset_0_1px_0_rgba(147,197,253,0.28)]">
            {/* Left Group: Back + Room Name + Edit | Code | Copy Code + Invite Link */}
            <div className="flex flex-wrap md:flex-nowrap items-center gap-2 lg:gap-2.5 min-w-0">
              <button
                type="button"
                onClick={handleLeaveRoom}
                title="Leave Room & Go Back"
                aria-label="Leave Room and Go Back"
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-blue-400/40 bg-[#071D52] text-blue-200 hover:bg-[#0D2B75] hover:border-blue-300/75 hover:text-white transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>

              {room.isHost && editingRoomName ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (roomNameDraft.trim()) {
                      sendWs({ type: 'SET_ROOM_NAME', roomName: roomNameDraft });
                      playCardPlace(settings.soundEnabled);
                    }
                    setEditingRoomName(false);
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    maxLength={32}
                    autoFocus
                    value={roomNameDraft}
                    onChange={(e) => setRoomNameDraft(e.target.value)}
                    placeholder="Enter Room Name"
                    className="h-8 w-32 sm:w-40 rounded-lg border border-blue-400/70 bg-[#020A22] px-2.5 text-xs font-bold text-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="h-8 px-2.5 rounded-lg bg-[#2563EB] text-white font-display text-xs font-extrabold hover:bg-[#3B82F6] cursor-pointer shrink-0"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingRoomName(false)}
                    aria-label="Cancel room rename"
                    className="h-8 w-8 rounded-lg border border-blue-400/30 bg-[#041033] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-display text-sm sm:text-base lg:text-[17px] font-extrabold tracking-tight text-white truncate max-w-[140px] lg:max-w-[210px]">
                    {room.roomName}
                  </span>
                  {room.isHost && (
                    <button
                      type="button"
                      onClick={() => {
                        setRoomNameDraft(room.roomName);
                        setEditingRoomName(true);
                      }}
                      title="Rename Room"
                      aria-label="Rename Room"
                      className="w-7 h-7 rounded-md border border-blue-400/45 bg-[#071C4E] text-blue-200 hover:border-blue-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              <span aria-hidden="true" className="hidden sm:inline-block h-5 w-px bg-blue-400/25 shrink-0" />

              <div className="flex items-baseline gap-1.5 shrink-0">
                <span className="text-xs font-semibold text-blue-200/80 whitespace-nowrap">
                  Code
                </span>
                <span className="font-mono text-sm lg:text-base font-black tracking-[0.12em] text-white tabular-nums select-all">
                  {room.code}
                </span>
              </div>

              <span aria-hidden="true" className="hidden sm:inline-block h-5 w-px bg-blue-400/25 shrink-0" />

              <div className="flex items-center gap-1.5 lg:gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopy('code')}
                  className="inline-flex items-center gap-1.5 h-8 lg:h-9 px-2.5 lg:px-3.5 rounded-lg border border-blue-300/65 bg-gradient-to-b from-[#3B82F6] to-[#1D4ED8] text-white font-display text-xs font-extrabold hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-[0_0_16px_rgba(37,99,235,0.45)]"
                >
                  {copiedState === 'code' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Code</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleCopy('link')}
                  className="inline-flex items-center gap-1.5 h-8 lg:h-9 px-2.5 lg:px-3.5 rounded-lg border border-fuchsia-400/65 bg-gradient-to-r from-[#7E22CE] via-[#9333EA] to-[#A21CAF] text-white font-display text-xs font-extrabold hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-[0_0_16px_rgba(168,85,247,0.4)]"
                >
                  {copiedState === 'link' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Invite Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Right Group: Players Counter + Join Room + Menu */}
            <div className="flex items-center gap-2 lg:gap-3 shrink-0 ml-auto">
              <div
                title={wsConnected ? 'Live Sync Connected' : 'Reconnecting'}
                className="inline-flex items-center gap-1.5 text-xs lg:text-sm font-bold text-white tabular-nums whitespace-nowrap"
              >
                <Users className="w-4 h-4 text-blue-300 shrink-0" />
                <span>
                  {connectedHumanCount}/{room.config.maxPlayers} Players
                </span>
                {!wsConnected && (
                  <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-label="Reconnecting" />
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowJoinDialog(true)}
                className="inline-flex items-center gap-1.5 h-8 lg:h-9 px-2.5 lg:px-3.5 rounded-lg border border-[#3B82F6]/75 bg-[#061846] text-xs font-extrabold text-white hover:bg-[#0B286E] hover:border-blue-300 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-[0_0_14px_rgba(37,99,235,0.3)]"
              >
                <UserPlus className="w-3.5 h-3.5 text-blue-200" />
                <span>Join Room</span>
              </button>

              <div ref={navMenuRef} className="relative shrink-0">
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={showNavMenu}
                  aria-label="Lobby Menu"
                  title="Profile, Rulebook & Settings"
                  onClick={() => setShowNavMenu((v) => !v)}
                  className="inline-flex items-center justify-center w-8 h-8 lg:w-9 lg:h-9 rounded-lg border border-blue-400/45 bg-[#061846] text-blue-100 hover:bg-[#0B286E] hover:border-blue-300/75 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  <Menu className="w-4 h-4 text-blue-200" />
                </button>

                {showNavMenu && (
                  <div
                    role="menu"
                    aria-label="Lobby Navigation Menu"
                    className="animate-overlay-pop absolute right-0 mt-1.5 w-48 rounded-xl border border-blue-400/50 bg-[#041236] p-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.65)] z-50 space-y-0.5"
                  >
                    <div className="px-3 py-1.5 flex items-center gap-1.5 text-[11px] font-mono text-blue-200 border-b border-blue-400/20 mb-1">
                      {wsConnected ? (
                        <Wifi className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      )}
                      <span>{wsConnected ? 'Live Sync Active' : 'Reconnecting...'}</span>
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowNavMenu(false);
                        onOpenProfile();
                      }}
                      className="w-full h-9 px-3 rounded-lg text-left text-xs font-semibold text-slate-100 hover:bg-blue-500/25 hover:text-white flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <User className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>Profile</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowNavMenu(false);
                        setShowRulebook(true);
                      }}
                      className="w-full h-9 px-3 rounded-lg text-left text-xs font-semibold text-slate-100 hover:bg-blue-500/25 hover:text-white flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>Rulebook</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowNavMenu(false);
                        onOpenSettings();
                      }}
                      className="w-full h-9 px-3 rounded-lg text-left text-xs font-semibold text-slate-100 hover:bg-blue-500/25 hover:text-white flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <Settings className="w-3.5 h-3.5 text-blue-300 shrink-0" />
                      <span>Settings</span>
                    </button>

                    {isBrowserFullscreenSupported() && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowNavMenu(false);
                          handleToggleFullscreen();
                        }}
                        className="w-full h-9 px-3 rounded-lg text-left text-xs font-semibold text-slate-100 hover:bg-blue-500/25 hover:text-white flex items-center gap-2.5 cursor-pointer transition-colors"
                      >
                        {browserFs ? (
                          <Minimize2 className="w-3.5 h-3.5 text-blue-300 shrink-0" />
                        ) : (
                          <Maximize2 className="w-3.5 h-3.5 text-blue-300 shrink-0" />
                        )}
                        <span>{browserFs ? 'Exit Fullscreen' : 'Fullscreen'}</span>
                      </button>
                    )}

                    <div className="my-1 border-t border-blue-400/20" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowNavMenu(false);
                        syncBrowserRoomQuery(null);
                        onReturnHome();
                      }}
                      className="w-full h-9 px-3 rounded-lg text-left text-xs font-semibold text-slate-100 hover:bg-fuchsia-500/20 hover:text-white flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <Home className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                      <span>Home</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          {errorBanner && (
            <div className="shrink-0 rounded-xl border border-rose-400/60 bg-rose-950/85 px-3.5 py-2 text-xs text-rose-100 flex items-center justify-between gap-3">
              <span className="truncate">{errorBanner}</span>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer shrink-0"
                aria-label="Dismiss error"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Mobile Section Switcher (Match Setup / Player Lobby) */}
          <div className="md:hidden shrink-0 grid grid-cols-2 gap-1.5 rounded-xl border border-blue-400/35 bg-[#041236] p-1">
            <button
              type="button"
              onClick={() => setMobileTab('setup')}
              className={`h-9 rounded-lg font-display text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                mobileTab === 'setup'
                  ? 'bg-gradient-to-r from-[#9D174D] to-[#A21CAF] text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Match Setup
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('players')}
              className={`h-9 rounded-lg font-display text-xs font-bold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                mobileTab === 'players'
                  ? 'bg-[#2563EB] text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Player Lobby ({humanCount}/{room.config.maxPlayers})
            </button>
          </div>

          {/* 2. Main Two-Column Overlay Split (~58% Match Setup | ~42% Player Lobby) */}
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[minmax(0,1.38fr)_minmax(0,1fr)] gap-3.5 items-stretch md:overflow-hidden">
            {/* LEFT PANEL: MATCH SETUP */}
            <section
              aria-label="Match Setup"
              className={`${
                mobileTab === 'setup' ? 'flex' : 'hidden md:flex'
              } flex-col justify-between gap-2.5 lg:gap-3.5 rounded-2xl border border-[#2B6EFF]/80 bg-gradient-to-b from-[#04143B]/95 via-[#031032]/95 to-[#020A22]/98 p-3.5 sm:p-4 lg:p-5 shadow-[0_0_26px_rgba(37,99,235,0.28),inset_0_1px_0_rgba(147,197,253,0.24)] min-h-0 overflow-y-auto`}
            >
              {/* Panel Header */}
              <div className="flex items-center justify-between gap-2 border-b border-blue-400/20 pb-2.5 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <SoccerBallEmblem />
                  <h2 className="font-display text-lg lg:text-xl font-extrabold text-white tracking-tight truncate">
                    {room.config.sport === 'nba' ? 'NBA 5 Match Setup' : 'Match Setup'}
                  </h2>
                </div>
                {!room.isHost && (
                  <span className="font-mono text-[11px] font-semibold text-blue-300 whitespace-nowrap shrink-0">
                    Host Controls
                  </span>
                )}
              </div>

              {room.config.sport === 'soccer' ? (
                <div className="flex-1 min-h-0 flex flex-col justify-evenly gap-2.5 lg:gap-3.5">
                  {/* Select Game Mode */}
                  <div className="space-y-2 shrink-0">
                    <h3 className="font-display text-sm lg:text-[15px] font-bold text-white">
                      Select Game Mode
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {MULTIPLAYER_GAME_MODES.map((mode) => {
                        const selected = activeSoccerMode.id === mode.id;
                        const isAuction = mode.id === 'mode-auction';
                        return (
                          <button
                            key={mode.id}
                            type="button"
                            disabled={!room.isHost}
                            onClick={() =>
                              handleLobbyModeSelect(isAuction ? 'mode-auction' : 'mode-mystery')
                            }
                            className={`relative rounded-xl px-4 py-4 lg:py-5 flex flex-col items-center justify-center text-center transition-all ${
                              selected
                                ? 'border-2 border-[#FF4FD8] bg-[radial-gradient(ellipse_at_top_left,rgba(190,24,93,0.72),rgba(134,25,143,0.5)_55%,rgba(59,7,100,0.7))] shadow-[0_0_26px_rgba(236,72,153,0.55),inset_0_0_18px_rgba(244,114,182,0.22)]'
                                : 'border border-[#2563EB]/70 bg-gradient-to-b from-[#07205E]/90 to-[#041238]/95 hover:border-blue-300 hover:from-[#0A2975]/95 hover:to-[#051644]/95'
                            } ${room.isHost ? 'cursor-pointer' : 'cursor-default'}`}
                          >
                            {selected && (
                              <span
                                aria-hidden="true"
                                className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-white text-[#9D174D] flex items-center justify-center shadow-[0_0_12px_rgba(255,255,255,0.7)]"
                              >
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                              </span>
                            )}
                            {isAuction ? (
                              <AuctionGavelEmblem active={selected} />
                            ) : (
                              <MysteryShieldEmblem active={selected} />
                            )}
                            <span className="font-display text-base lg:text-lg font-extrabold text-white mt-2 tracking-tight">
                              {mode.title}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Compact Auction Economy Config (Only visible when Auction Mode is active) */}
                    {isAuctionLobby && (
                      <div className="rounded-xl border border-blue-400/35 bg-[#041133]/85 px-3 py-2 flex flex-col gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-bold text-amber-300 mr-1 whitespace-nowrap">
                            <Coins className="w-3.5 h-3.5 shrink-0" />
                            <span>Budget</span>
                          </span>
                          {AUCTION_STARTING_BUDGET_PRESETS.map((preset) => {
                            const active = effectiveAuctionBudget === preset;
                            return (
                              <button
                                key={preset}
                                type="button"
                                disabled={!room.isHost}
                                onClick={() =>
                                  sendWs({
                                    type: 'UPDATE_CONFIG',
                                    patch: { auctionBudget: preset },
                                  })
                                }
                                className={`h-6 px-2 rounded-md font-mono text-[10.5px] font-bold border transition-colors tabular-nums ${
                                  active
                                    ? 'border-amber-300 bg-amber-400 text-slate-950'
                                    : 'border-blue-400/30 bg-[#061844] text-slate-200 hover:border-amber-300/60'
                                } ${room.isHost ? 'cursor-pointer' : 'cursor-default'}`}
                              >
                                {preset}
                              </button>
                            );
                          })}
                          {room.isHost && (
                            <input
                              type="number"
                              min={250}
                              max={10000}
                              step={50}
                              value={effectiveAuctionBudget}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                if (Number.isFinite(val) && val >= 250) {
                                  sendWs({
                                    type: 'UPDATE_CONFIG',
                                    patch: { auctionBudget: normalizeAuctionBudget(val) },
                                  });
                                }
                              }}
                              aria-label="Custom starting coin budget"
                              className="w-16 h-6 rounded-md border border-blue-400/35 bg-[#020A22] px-1.5 font-mono text-[10.5px] font-bold text-amber-200 text-right focus:outline-none focus:border-amber-400 tabular-nums"
                            />
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-bold text-sky-300 mr-1 whitespace-nowrap">
                            <Coins className="w-3.5 h-3.5 shrink-0" />
                            <span>Player Price</span>
                          </span>
                          {(['BRONZE', 'SILVER', 'GOLD', 'ELITE'] as CardRarityKey[]).map((tier) => (
                            <label
                              key={tier}
                              title={`${tier[0]}${tier.slice(1).toLowerCase()} Player Base Bid Price`}
                              className="inline-flex items-center gap-1 rounded-md border border-blue-400/25 bg-[#061844] px-2 h-6 text-[10.5px] font-mono"
                            >
                              <span className="text-slate-300 font-semibold">
                                {tier[0]}{tier.slice(1).toLowerCase()}
                              </span>
                              {room.isHost ? (
                                <input
                                  type="number"
                                  min={5}
                                  max={5000}
                                  step={5}
                                  value={effectiveAuctionPrices[tier]}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    if (Number.isFinite(val) && val >= 5) {
                                      sendWs({
                                        type: 'UPDATE_CONFIG',
                                        patch: {
                                          auctionPriceOverrides: {
                                            ...effectiveAuctionPrices,
                                            [tier]: Math.min(5000, Math.round(val)),
                                          },
                                        },
                                      });
                                    }
                                  }}
                                  aria-label={`${tier} player base bid price`}
                                  className="w-10 bg-transparent text-right font-bold text-amber-300 focus:outline-none tabular-nums"
                                />
                              ) : (
                                <span className="font-bold text-amber-300 tabular-nums">
                                  {effectiveAuctionPrices[tier]}
                                </span>
                              )}
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Select League (4 + 3 Grid Matching Layout Image) */}
                  <div className="pt-2.5 border-t border-blue-400/20 space-y-2 shrink-0">
                    <h3 className="font-display text-sm lg:text-[15px] font-bold text-white">
                      Select League
                    </h3>

                    <div className="space-y-2">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {rowOneLeagues.map((lg) => {
                          const active = room.config.league === lg.name;
                          const modeLocked = lockedLeaguesForMode.includes(lg.name);
                          return (
                            <button
                              key={lg.name}
                              type="button"
                              disabled={!room.isHost || modeLocked}
                              onClick={() => handleLobbyLeagueSelect(lg.name)}
                              title={lg.name}
                              className={`h-9 lg:h-10 px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-center transition-all ${
                                active
                                  ? 'border-2 border-[#FF4FD8] bg-gradient-to-r from-[#9D174D]/85 via-[#A21CAF]/70 to-[#6B21A8]/80 text-white shadow-[0_0_20px_rgba(236,72,153,0.5)]'
                                  : modeLocked
                                  ? 'border border-white/10 bg-[#020A22]/70 text-slate-500 opacity-55 cursor-not-allowed'
                                  : 'border border-[#2563EB]/60 bg-[#04143D]/90 text-slate-100 hover:border-blue-300/80 hover:bg-[#082161]'
                              } ${
                                room.isHost && !modeLocked
                                  ? 'cursor-pointer'
                                  : modeLocked
                                  ? 'cursor-not-allowed'
                                  : 'cursor-default'
                              } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400`}
                            >
                              <span className="font-display text-xs lg:text-[13px] font-bold truncate">
                                {lg.name}
                              </span>
                              {modeLocked && (
                                <Lock className="w-3 h-3 text-slate-500 shrink-0" aria-label="Locked" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {rowTwoLeagues.map((lg) => {
                          const active = room.config.league === lg.name;
                          const modeLocked = lockedLeaguesForMode.includes(lg.name);
                          return (
                            <button
                              key={lg.name}
                              type="button"
                              disabled={!room.isHost || modeLocked}
                              onClick={() => handleLobbyLeagueSelect(lg.name)}
                              title={lg.name}
                              className={`h-9 lg:h-10 px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-center transition-all ${
                                active
                                  ? 'border-2 border-[#FF4FD8] bg-gradient-to-r from-[#9D174D]/85 via-[#A21CAF]/70 to-[#6B21A8]/80 text-white shadow-[0_0_20px_rgba(236,72,153,0.5)]'
                                  : modeLocked
                                  ? 'border border-white/10 bg-[#020A22]/70 text-slate-500 opacity-55 cursor-not-allowed'
                                  : 'border border-[#2563EB]/60 bg-[#04143D]/90 text-slate-100 hover:border-blue-300/80 hover:bg-[#082161]'
                              } ${
                                room.isHost && !modeLocked
                                  ? 'cursor-pointer'
                                  : modeLocked
                                  ? 'cursor-not-allowed'
                                  : 'cursor-default'
                              } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400`}
                            >
                              <span className="font-display text-xs lg:text-[13px] font-bold truncate">
                                {lg.name}
                              </span>
                              {modeLocked && (
                                <Lock className="w-3 h-3 text-slate-500 shrink-0" aria-label="Locked" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex-1 min-h-0 flex flex-col justify-start gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm lg:text-[15px] font-bold text-white">
                      NBA Starting 5 Mode
                    </h3>
                    <span className="font-mono text-xs text-amber-300 font-semibold">
                      {activeNbaMode.name}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {NBA_GAME_MODES.map((m) => {
                      const active = room.config.nbaMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          disabled={!room.isHost}
                          onClick={() => sendWs({ type: 'UPDATE_CONFIG', patch: { nbaMode: m.id } })}
                          className={`relative p-4 rounded-xl text-left transition-all ${
                            active
                              ? 'border-2 border-[#FF4FD8] bg-[radial-gradient(ellipse_at_top_left,rgba(190,24,93,0.72),rgba(134,25,143,0.5)_55%,rgba(59,7,100,0.7))] text-white shadow-[0_0_24px_rgba(236,72,153,0.45)]'
                              : 'border border-[#2563EB]/65 bg-[#041338] text-slate-100 hover:border-blue-300/75'
                          } ${room.isHost ? 'cursor-pointer' : 'cursor-default'}`}
                        >
                          {active && (
                            <span
                              aria-hidden="true"
                              className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-white text-[#9D174D] flex items-center justify-center"
                            >
                              <Check className="w-3 h-3 stroke-[3]" />
                            </span>
                          )}
                          <div className="font-display text-base font-extrabold text-white">
                            {m.name}
                          </div>
                          <div className="text-xs text-amber-300 font-mono mt-1">{m.tagline}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Match Settings Section */}
              <div className="pt-2.5 border-t border-blue-400/20 space-y-2.5 shrink-0">
                <div className="flex items-center gap-2">
                  <Settings className="w-4 h-4 text-blue-300 shrink-0" />
                  <h3 className="font-display text-sm lg:text-[15px] font-bold text-white">
                    Match Settings
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
                  {/* Players Segmented Selector */}
                  <div className="rounded-xl border border-[#2563EB]/55 bg-[#031033]/85 px-3.5 py-2.5 flex flex-col justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs lg:text-[13px] font-bold text-white">
                      <Users className="w-4 h-4 text-blue-300 shrink-0" />
                      <span>Players</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[2, 3, 4, 5]
                        .filter((n) => n <= maxCap)
                        .map((n) => {
                          const tooLow = n < humanCount;
                          const active = room.config.maxPlayers === n;
                          return (
                            <button
                              key={n}
                              type="button"
                              disabled={!room.isHost || tooLow}
                              onClick={() =>
                                sendWs({ type: 'UPDATE_CONFIG', patch: { maxPlayers: n } })
                              }
                              className={`h-9 rounded-lg border font-display text-xs lg:text-sm font-extrabold transition-all tabular-nums ${
                                active
                                  ? 'border-blue-300/80 bg-gradient-to-b from-[#3B82F6] to-[#1D4ED8] text-white shadow-[0_0_16px_rgba(59,130,246,0.65)]'
                                  : 'border-[#2563EB]/45 bg-[#04143B] text-slate-200 hover:border-blue-300/65 hover:bg-[#071D52]'
                              } ${
                                tooLow
                                  ? 'opacity-40 cursor-not-allowed'
                                  : room.isHost
                                  ? 'cursor-pointer'
                                  : 'cursor-default'
                              }`}
                            >
                              {n}P
                            </button>
                          );
                        })}
                    </div>
                  </div>

                  {/* Fill Empty Seats with AI Toggle Switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={room.config.fillWithBots}
                    disabled={!room.isHost}
                    onClick={() =>
                      sendWs({
                        type: 'UPDATE_CONFIG',
                        patch: { fillWithBots: !room.config.fillWithBots },
                      })
                    }
                    className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-all ${
                      room.config.fillWithBots
                        ? 'border-[#2563EB]/65 bg-[#041540]/90'
                        : 'border-[#2563EB]/45 bg-[#031033]/85'
                    } ${room.isHost ? 'cursor-pointer hover:border-blue-300/75' : 'cursor-default'}`}
                  >
                    <div className="min-w-0 flex items-center gap-2.5">
                      <Bot className="w-5 h-5 text-blue-200 shrink-0" />
                      <span className="font-display text-xs lg:text-[13px] font-bold text-white truncate">
                        Fill Empty Seats with AI
                      </span>
                    </div>

                    <span
                      aria-hidden="true"
                      className={`relative inline-flex items-center w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 ${
                        room.config.fillWithBots
                          ? 'bg-[#2563EB] shadow-[0_0_14px_rgba(37,99,235,0.65)]'
                          : 'bg-slate-700/80 border border-slate-500/40'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full bg-white shadow-md transition-transform duration-200 ${
                          room.config.fillWithBots ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>
                </div>
              </div>
            </section>

            {/* RIGHT PANEL: PLAYER LOBBY */}
            <aside
              aria-label="Player Lobby"
              className={`${
                mobileTab === 'players' ? 'flex' : 'hidden md:flex'
              } flex-col justify-between gap-3 rounded-2xl border border-[#2B6EFF]/80 bg-gradient-to-b from-[#04143B]/95 via-[#031032]/95 to-[#020A22]/98 p-3.5 sm:p-4 lg:p-5 shadow-[0_0_26px_rgba(37,99,235,0.28),inset_0_1px_0_rgba(147,197,253,0.24)] min-h-0 overflow-y-auto`}
            >
              <div className="flex-1 min-h-0 flex flex-col gap-3">
                {/* Player Lobby Header */}
                <div className="flex items-center justify-between gap-2 border-b border-blue-400/20 pb-2.5 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Users className="w-5 h-5 text-blue-300 shrink-0" />
                    <h2 className="font-display text-lg lg:text-xl font-extrabold text-white truncate">
                      Player Lobby
                    </h2>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {room.isHost && (
                      <button
                        type="button"
                        onClick={() =>
                          sendWs({
                            type: 'SET_ROSTER_LOCK',
                            locked: !room.rosterLocked,
                          })
                        }
                        title={
                          room.rosterLocked
                            ? 'Roster Locked — only registered players can rejoin (click to unlock)'
                            : 'Open Room — click to lock to current players only'
                        }
                        aria-label={room.rosterLocked ? 'Unlock room roster' : 'Lock room roster'}
                        className={`w-7 h-7 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
                          room.rosterLocked
                            ? 'border-fuchsia-400/70 bg-fuchsia-500/20 text-fuchsia-200'
                            : 'border-blue-400/35 bg-[#041236] text-blue-300/75 hover:text-white hover:border-blue-300'
                        }`}
                      >
                        {room.rosterLocked ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : (
                          <Unlock className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}

                    {room.matchNumber > 0 && (
                      <div className="inline-flex rounded-lg border border-blue-400/30 bg-[#020A22] p-0.5">
                        <button
                          type="button"
                          onClick={() => setLobbyPanelTab('seats')}
                          className={`px-2 py-0.5 rounded-md font-display text-[11px] font-bold transition-colors cursor-pointer ${
                            lobbyPanelTab === 'seats'
                              ? 'bg-[#2563EB] text-white'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          Seats
                        </button>
                        <button
                          type="button"
                          onClick={() => setLobbyPanelTab('leaderboard')}
                          className={`px-2 py-0.5 rounded-md font-display text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                            lobbyPanelTab === 'leaderboard'
                              ? 'bg-[#A21CAF] text-white'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          <Trophy className="w-3 h-3" />
                          <span>Standings</span>
                        </button>
                      </div>
                    )}

                    <span className="font-display text-sm lg:text-base font-extrabold text-[#FACC15] tabular-nums whitespace-nowrap">
                      {humanCount}/{room.config.maxPlayers} Seats
                    </span>
                  </div>
                </div>

                {lobbyPanelTab === 'seats' ? (
                  <div className="flex-1 min-h-0 space-y-2.5 overflow-y-auto pr-0.5">
                    {Array.from({ length: room.config.maxPlayers }).map((_, idx) => {
                      const seat = room.seats.find((s) => s.seatIndex === idx);
                      if (!seat) {
                        return (
                          <div
                            key={`empty-${idx}`}
                            className="rounded-xl border border-[#2563EB]/35 bg-[#030F2E]/75 px-3.5 py-2.5 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-full border border-blue-300/45 bg-[#061844]/65 flex items-center justify-center shrink-0">
                                {room.rosterLocked ? (
                                  <Lock className="w-4 h-4 text-fuchsia-300" />
                                ) : (
                                  <User className="w-4 h-4 text-blue-200/80" />
                                )}
                              </div>
                              <div className="font-display text-sm font-bold text-white truncate">
                                Seat {idx + 1}
                              </div>
                            </div>
                          </div>
                        );
                      }

                      const isYou = seat.seatIndex === room.mySeatIndex;
                      const initials = getManagerInitials(seat.displayName);
                      const lbStats = room.leaderboard.find((e) => e.playerId === seat.playerId);

                      return (
                        <div
                          key={seat.playerId}
                          className={`group rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                            isYou
                              ? 'border-[#2563EB]/80 bg-gradient-to-r from-[#071D54]/95 to-[#041338]/95 shadow-[0_0_16px_rgba(37,99,235,0.2)]'
                              : 'border-[#2563EB]/45 bg-[#051640]/90'
                          }`}
                        >
                          <div className="min-w-0 flex items-center gap-3 flex-1">
                            <div
                              aria-hidden="true"
                              className={`w-10 h-10 rounded-full border-2 flex items-center justify-center font-display text-sm font-extrabold shrink-0 ${
                                isYou || seat.isHost
                                  ? 'border-[#E879F9] bg-gradient-to-br from-[#A21CAF] to-[#7E22CE] text-white shadow-[0_0_14px_rgba(192,38,211,0.45)]'
                                  : 'border-blue-400/65 bg-[#08205A] text-blue-100'
                              }`}
                            >
                              {initials}
                            </div>

                            <div className="min-w-0 flex-1">
                              {isYou && editingMyName ? (
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    if (lobbyNameDraft.trim()) {
                                      sendWs({ type: 'SET_NAME', displayName: lobbyNameDraft });
                                      playCardPlace(settings.soundEnabled);
                                    }
                                    setEditingMyName(false);
                                  }}
                                  className="flex items-center gap-1.5"
                                >
                                  <input
                                    type="text"
                                    maxLength={24}
                                    autoFocus
                                    value={lobbyNameDraft}
                                    onChange={(e) => setLobbyNameDraft(e.target.value)}
                                    placeholder="Your Name"
                                    className="h-7 w-full max-w-[160px] rounded-md border border-blue-400/70 bg-[#020A22] px-2 text-xs font-bold text-white focus:outline-none"
                                  />
                                  <button
                                    type="submit"
                                    className="h-7 px-2 rounded-md bg-[#2563EB] text-white text-[11px] font-bold cursor-pointer shrink-0"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingMyName(false)}
                                    aria-label="Cancel name edit"
                                    className="h-7 w-7 rounded-md border border-blue-400/30 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </form>
                              ) : (
                                <div className="flex items-center gap-1.5 min-w-0">
                                  {seat.isHost && !isYou && (
                                    <Crown
                                      className="w-3.5 h-3.5 text-amber-300 shrink-0"
                                      aria-label="Room Host"
                                    />
                                  )}
                                  <span className="font-display text-sm font-extrabold text-white truncate">
                                    {seat.displayName}
                                  </span>
                                  {isYou && (
                                    <span className="text-xs font-semibold text-blue-200/80 shrink-0">
                                      (You)
                                    </span>
                                  )}
                                  {isYou && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setLobbyNameDraft(seat.displayName);
                                        setEditingMyName(true);
                                      }}
                                      title="Edit Your Name"
                                      aria-label="Edit Your Name"
                                      className="ml-0.5 w-5 h-5 rounded text-blue-300/60 opacity-75 group-hover:opacity-100 hover:text-white hover:bg-blue-500/20 flex items-center justify-center cursor-pointer shrink-0 transition-opacity"
                                    >
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              )}

                              <div className="flex items-center gap-2 text-xs mt-0.5">
                                <span
                                  className={`inline-flex items-center gap-1.5 font-semibold ${
                                    seat.connected ? 'text-slate-200' : 'text-amber-300'
                                  }`}
                                >
                                  <span
                                    aria-hidden="true"
                                    className={`w-2 h-2 rounded-full ${
                                      seat.connected
                                        ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]'
                                        : 'bg-amber-300'
                                    }`}
                                  />
                                  <span>{seat.connected ? 'Online' : 'Syncing'}</span>
                                </span>
                                {!seat.isHost && (
                                  <span
                                    className={`text-[11px] font-mono ${
                                      seat.ready ? 'text-blue-300 font-bold' : 'text-slate-400'
                                    }`}
                                  >
                                    · {seat.ready ? 'Ready' : 'Waiting'}
                                  </span>
                                )}
                                {lbStats && (
                                  <span className="text-[11px] font-mono text-amber-300/90 tabular-nums">
                                    · {lbStats.wins}W · {lbStats.totalPoints}P
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {(!seat.isHost || (room.isHost && !seat.isHost)) && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              {!seat.isHost && (
                                <span
                                  className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold ${
                                    seat.ready
                                      ? 'bg-blue-500/25 text-blue-200 border border-blue-400/45'
                                      : 'bg-white/10 text-slate-300'
                                  }`}
                                >
                                  {seat.ready ? 'READY' : 'WAIT'}
                                </span>
                              )}

                              {room.isHost && !seat.isHost && (
                                <button
                                  type="button"
                                  onClick={() => sendWs({ type: 'KICK_SEAT', seatIndex: seat.seatIndex })}
                                  title={`Remove ${seat.displayName}`}
                                  aria-label={`Remove ${seat.displayName}`}
                                  className="w-7 h-7 rounded-md border border-white/10 hover:border-rose-400/60 hover:bg-rose-950/60 text-slate-300 hover:text-rose-200 flex items-center justify-center cursor-pointer transition-colors"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* Room Cumulative Standings */
                  <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-y-auto pr-0.5">
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-300 px-1 shrink-0">
                      <span className="truncate font-semibold text-blue-200">
                        {room.roomName} Standings
                      </span>
                      <span className="tabular-nums shrink-0">
                        {room.matchNumber} {room.matchNumber === 1 ? 'Match' : 'Matches'}
                      </span>
                    </div>

                    {room.leaderboard.length === 0 ? (
                      <div className="flex-1 rounded-xl border border-dashed border-blue-400/30 bg-[#030F2E]/70 p-4 flex flex-col items-center justify-center text-center gap-1.5">
                        <Trophy className="w-5 h-5 text-amber-300/80" />
                        <div className="font-display text-xs font-bold text-slate-200">
                          No Completed Matches Yet
                        </div>
                        <p className="text-[11px] text-slate-400 max-w-xs">
                          Standings update automatically after every match and rematch in {room.roomName}.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {room.leaderboard.map((entry, idx) => {
                          const isMe = entry.playerId === room.myPlayerId;
                          return (
                            <div
                              key={entry.playerId}
                              className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${
                                idx === 0
                                  ? 'border-fuchsia-400/60 bg-fuchsia-950/25'
                                  : isMe
                                  ? 'border-blue-400/60 bg-[#071D52]'
                                  : 'border-blue-400/25 bg-[#041236]'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className={`font-mono text-xs font-black w-5 shrink-0 tabular-nums ${
                                    idx === 0 ? 'text-amber-300' : 'text-slate-300'
                                  }`}
                                >
                                  #{idx + 1}
                                </span>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    {entry.isHost && (
                                      <Crown className="w-3 h-3 text-amber-300 shrink-0" />
                                    )}
                                    {entry.isBot && (
                                      <Bot className="w-3 h-3 text-blue-300 shrink-0" />
                                    )}
                                    <span className="font-display text-xs font-bold text-white truncate">
                                      {entry.displayName}
                                      {isMe ? ' (You)' : ''}
                                    </span>
                                  </div>
                                  <div className="font-mono text-[10.5px] text-slate-400 tabular-nums">
                                    {entry.wins}W · {entry.matchesPlayed}MP · Best {entry.bestScore}P
                                  </div>
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="font-display text-sm font-black text-amber-300 tabular-nums">
                                  {entry.totalPoints}P
                                </div>
                                <div className="font-mono text-[9.5px] text-slate-400 tabular-nums">
                                  Last {entry.lastScore}P
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Bottom Kick Off / Ready CTA + Info Notice */}
              <div className="hidden md:block mt-auto pt-2 space-y-2.5 shrink-0">
                {room.isHost ? (
                  <>
                    <button
                      type="button"
                      disabled={!canStartMatch}
                      onClick={() => {
                        if (settings.autoFullscreen) tryEnterBrowserFullscreen();
                        sendWs({ type: 'START_MATCH' });
                      }}
                      className={`w-full h-12 px-5 rounded-xl font-display text-base font-extrabold flex items-center justify-center gap-2.5 transition-all whitespace-nowrap ${
                        canStartMatch
                          ? 'bg-gradient-to-b from-[#3B82F6] via-[#2563EB] to-[#1D4ED8] text-white border border-blue-200/75 hover:brightness-110 shadow-[0_0_28px_rgba(59,130,246,0.68)] cursor-pointer'
                          : 'bg-gradient-to-b from-[#3B82F6]/90 via-[#2563EB]/90 to-[#1D4ED8]/90 text-white border border-blue-300/60 shadow-[0_0_22px_rgba(37,99,235,0.45)] cursor-not-allowed'
                      }`}
                    >
                      <Play className="w-4 h-4 fill-current shrink-0" />
                      <span>
                        {room.config.sport === 'nba' ? 'Tip Off Match' : 'Kick Off Match'}
                      </span>
                    </button>
                    <p className="text-xs text-center text-slate-200 flex items-center justify-center gap-1.5">
                      <Info className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                      <span>
                        {disabledStartReason ??
                          (isAuctionLobby
                            ? 'All players ready · Starting XI dealt & Hot Player revealed.'
                            : 'All players ready · Formations dealt at kick-off.')}
                      </span>
                    </p>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (settings.autoFullscreen) tryEnterBrowserFullscreen();
                        sendWs({ type: 'SET_READY', ready: !mySeat?.ready });
                      }}
                      className={`w-full h-12 px-5 rounded-xl font-display text-base font-extrabold flex items-center justify-center gap-2.5 transition-all cursor-pointer whitespace-nowrap ${
                        mySeat?.ready
                          ? 'border border-blue-300/75 bg-[#0A2568] text-blue-100 hover:bg-[#0F3185]'
                          : 'bg-gradient-to-b from-[#3B82F6] via-[#2563EB] to-[#1D4ED8] text-white border border-blue-200/75 hover:brightness-110 shadow-[0_0_26px_rgba(59,130,246,0.58)]'
                      }`}
                    >
                      <UserCheck className="w-4 h-4 shrink-0" />
                      <span>{mySeat?.ready ? 'Ready! (Click to Cancel)' : 'Ready Up'}</span>
                    </button>
                    <p className="text-xs text-center text-slate-200 flex items-center justify-center gap-1.5">
                      <Info className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                      <span>Waiting for host to kick off · {aiSummaryLabel}</span>
                    </p>
                  </>
                )}
              </div>
            </aside>
          </div>

          {/* Mobile Persistent Bottom Action Bar */}
          <div className="md:hidden shrink-0 rounded-2xl border border-[#2B6EFF]/75 bg-[#041236] p-3 space-y-1.5 shadow-[0_0_20px_rgba(37,99,235,0.28)]">
            {room.isHost ? (
              <>
                <button
                  type="button"
                  disabled={!canStartMatch}
                  onClick={() => {
                    if (settings.autoFullscreen) tryEnterBrowserFullscreen();
                    sendWs({ type: 'START_MATCH' });
                  }}
                  className={`w-full h-11 px-4 rounded-xl font-display text-sm font-extrabold flex items-center justify-center gap-2 transition-all whitespace-nowrap ${
                    canStartMatch
                      ? 'bg-gradient-to-b from-[#3B82F6] to-[#1D4ED8] text-white border border-blue-200/75 shadow-[0_0_22px_rgba(59,130,246,0.55)] cursor-pointer'
                      : 'bg-gradient-to-b from-[#3B82F6]/85 to-[#1D4ED8]/85 text-white border border-blue-300/50 cursor-not-allowed'
                  }`}
                >
                  <Play className="w-4 h-4 fill-current shrink-0" />
                  <span>{room.config.sport === 'nba' ? 'Tip Off Match' : 'Kick Off Match'}</span>
                </button>
                <p className="text-[11px] text-center text-slate-200 flex items-center justify-center gap-1 truncate">
                  <Info className="w-3 h-3 shrink-0" />
                  <span className="truncate">{disabledStartReason ?? 'Ready to kick off match!'}</span>
                </p>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (settings.autoFullscreen) tryEnterBrowserFullscreen();
                    sendWs({ type: 'SET_READY', ready: !mySeat?.ready });
                  }}
                  className={`w-full h-11 px-4 rounded-xl font-display text-sm font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                    mySeat?.ready
                      ? 'border border-blue-300/70 bg-[#0A2568] text-blue-100'
                      : 'bg-gradient-to-b from-[#3B82F6] to-[#1D4ED8] text-white border border-blue-200/75'
                  }`}
                >
                  <UserCheck className="w-4 h-4 shrink-0" />
                  <span>{mySeat?.ready ? 'Ready! (Click to Cancel)' : 'Ready Up'}</span>
                </button>
                <p className="text-[11px] text-center text-slate-200 truncate">
                  Waiting for host to kick off match
                </p>
              </>
            )}
          </div>
        </div>

        {/* Join Room Modal Dialog */}
        {showJoinDialog && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Join Multiplayer Room"
            onClick={() => setShowJoinDialog(false)}
            className="sb-modal-backdrop z-[80] bg-[#020A22]/85 backdrop-blur-md"
          >
            <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative z-10 animate-overlay-pop sb-modal-panel max-w-md rounded-2xl border border-[#2563EB]/75 bg-gradient-to-b from-[#041338]/95 to-[#020A22]/98 p-5 space-y-4 shadow-[0_0_32px_rgba(37,99,235,0.35)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-extrabold text-white">
                    Join Another Room
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Enter a 6-character room code or paste an invite link to switch lobbies.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowJoinDialog(false)}
                  aria-label="Close Join Room dialog"
                  className="w-8 h-8 rounded-lg border border-blue-400/40 bg-[#071D52] text-slate-200 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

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
                  <button
                    type="button"
                    onClick={() => setShowJoinDialog(false)}
                    className="h-10 px-4 rounded-xl border border-blue-400/30 bg-[#071D52] text-xs font-bold text-slate-200 hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busyAction !== null || parsedJoinCode.length !== 6}
                    className="h-10 px-5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#3B82F6] text-white font-display text-xs font-extrabold hover:brightness-110 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {busyAction === 'join' ? 'Joining...' : 'Join Room'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {showRulebook && <RulebookModal onClose={() => setShowRulebook(false)} />}
      </div>
    );
  }

  // INSTANT OPENING / FALLBACK STATE (No intermediate Create/Join page)
  return (
    <div className="relative z-10 w-full max-w-md mx-auto px-4 flex-1 h-full min-h-0 flex flex-col items-center justify-center overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#02081E]">
        <img
          src={LOBBY_STADIUM_BG}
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
              <button
                type="button"
                onClick={() => void handleCreateRoom()}
                className="h-9 px-4 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#3B82F6] text-white font-display text-xs font-extrabold hover:brightness-110 cursor-pointer"
              >
                Create New Room
              </button>
              <button
                type="button"
                onClick={onBackToSports ?? onReturnHome}
                className="h-9 px-4 rounded-xl border border-blue-400/40 bg-[#071D52] text-xs font-bold text-white hover:bg-[#0B286E] cursor-pointer"
              >
                Back
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
