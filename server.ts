import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { WebSocket, WebSocketServer } from 'ws';
import { MultiplayerRoomManager } from './src/server/multiplayerEngine.ts';
import {
  getCricketApiStatus,
  getCricketPlayers,
  getCricketSeries,
  normalizeCricketLeague,
} from './src/server/cricketApiService.ts';
import {
  getCricketLocalDbStats,
  getCricketLocalPlayerRecords,
  searchCricketLocalDb,
} from './src/server/cricketPlayerDb.ts';
import {
  getCricketPlayerRanking,
  getCricketRankingsSummary,
  listCricketRankings,
  recalculateCricketRankings,
  startCricketRankingScheduler,
} from './src/server/cricketRankingService.ts';
import {
  getNba2kApiStatus,
  getNba2kPlayersFiltered,
  syncNba2kPlayers,
} from './src/server/nba2kApiService.ts';
import {
  getNbaTriviaBankStats,
  warmNbaTriviaBank,
} from './src/server/nbaTriviaQuestionBank.ts';
import {
  getNflApiStatus,
  getNflGames,
  getNflPlayerStats,
  getNflTeams,
  searchNflPlayers,
  syncNflDatasets,
} from './src/server/nflApiService.ts';
import type { ClientWsMessage, ServerWsMessage } from './src/types/multiplayer.ts';

interface SocketBinding {
  ws: WebSocket;
  code: string;
  playerId: string;
  isAlive: boolean;
  marketVersion?: number;
}

const PORT = Number(process.env.PORT) || 3000;
const WS_HEARTBEAT_INTERVAL_MS = 20_000;
const WS_AUTH_TIMEOUT_MS = 15_000;
const WS_CLOSE_SUPERSEDED = 4009;
// Browsers send an origin without a trailing slash, so drop one if the setting has it
const CORS_ALLOWED_ORIGINS = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, '').toLowerCase())
  .filter(Boolean);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

// CORS headers for split-origin deployments (e.g. Vercel static frontend + external WS/API host)
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    const allowOrigin =
      CORS_ALLOWED_ORIGINS.length === 0 || CORS_ALLOWED_ORIGINS.includes('*')
        ? origin
        : CORS_ALLOWED_ORIGINS.includes(origin)
        ? origin
        : null;
    if (allowOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Max-Age', '86400');
    }
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

const server = http.createServer(app);
const wss = new WebSocketServer({
  noServer: true,
  maxPayload: 256 * 1024,
});
const socketBindings = new Map<WebSocket, SocketBinding>();

function sendWs(ws: WebSocket, payload: ServerWsMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore send errors on closing sockets
    }
  }
}

function sendRoomState(binding: SocketBinding, forceMarket = false) {
  const version = roomManager.getAuctionMarketVersion(binding.code);
  const includeMarket = forceMarket || version === null || binding.marketVersion !== version;
  const snapshot = roomManager.getSnapshotForPlayer(binding.code, binding.playerId, {
    includeMarket,
  });
  if (!snapshot) return;
  const match = snapshot.match;
  const auction =
    match?.kind === 'soccer' || match?.kind === 'nba10' || match?.kind === 'nfl11' ? match.auctionState : null;
  if (auction && typeof auction.marketVersion === 'number') {
    binding.marketVersion = auction.marketVersion;
  }
  sendWs(binding.ws, { type: 'ROOM_STATE', room: snapshot });
}

const roomManager = new MultiplayerRoomManager(
  (code) => {
    for (const binding of socketBindings.values()) {
      if (binding.code === code) {
        sendRoomState(binding, false);
      }
    }
  },
  (code, playerId, reason) => {
    for (const [ws, binding] of socketBindings.entries()) {
      if (binding.code === code && binding.playerId === playerId) {
        sendWs(ws, { type: 'KICKED', reason });
        socketBindings.delete(ws);
        try {
          ws.close(1000, 'Removed from room');
        } catch {
          // Ignore close errors
        }
      }
    }
  }
);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/cricket/status', (_req, res) => {
  res.json(getCricketApiStatus());
});

app.get('/api/cricket/players', async (req, res) => {
  try {
    const result = await getCricketPlayers({
      search: req.query.search,
      offset: req.query.offset,
      league: req.query.league,
    });
    res.json(result);
  } catch {
    res.status(502).json({ error: 'Unable to load Cricket player pool right now.' });
  }
});

app.get('/api/cricket/series', async (req, res) => {
  try {
    const result = await getCricketSeries({ league: req.query.league });
    res.json(result);
  } catch {
    res.status(502).json({ error: 'Unable to load Cricket series right now.' });
  }
});

app.get('/api/cricket/database/stats', (_req, res) => {
  res.json(getCricketLocalDbStats());
});

app.get('/api/cricket/database/players', (req, res) => {
  const league = normalizeCricketLeague(req.query.league);
  const query = typeof req.query.search === 'string' ? req.query.search.slice(0, 60) : '';
  const rawOffset = Number(req.query.offset);
  const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.min(100_000, Math.floor(rawOffset)) : 0;
  const rawLimit = Number(req.query.limit);
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(100, Math.floor(rawLimit)) : 25;
  const rawGender = typeof req.query.gender === 'string' ? req.query.gender.trim().toLowerCase() : 'all';
  const gender: 'male' | 'female' | 'all' = rawGender === 'male' || rawGender === 'female' ? rawGender : 'all';
  res.json(searchCricketLocalDb({ league, query, offset, limit, gender }));
});

app.get('/api/cricket/database/players/:id', (req, res) => {
  const records = getCricketLocalPlayerRecords(req.params.id || '');
  if (records.length === 0) {
    res.status(404).json({ error: 'Player not found in local cricket database.' });
    return;
  }
  res.json({ id: req.params.id, records });
});

app.get('/api/cricket/rankings/summary', (_req, res) => {
  res.json(getCricketRankingsSummary());
});

app.get('/api/cricket/rankings', (req, res) => {
  const league = normalizeCricketLeague(req.query.league);
  const rawRole = typeof req.query.role === 'string' ? req.query.role.trim().toUpperCase() : 'ALL';
  const role =
    rawRole === 'WK' || rawRole === 'BAT' || rawRole === 'ALL' || rawRole === 'BOWL' ? rawRole : 'ALL';
  const rawFormat = typeof req.query.format === 'string' ? req.query.format.trim().toUpperCase() : 'ALL';
  const format =
    rawFormat === 'TEST' || rawFormat === 'ODI' || rawFormat === 'T20I' || rawFormat === 'IPL'
      ? rawFormat
      : 'ALL';
  const rawRarity = typeof req.query.rarity === 'string' ? req.query.rarity.trim().toUpperCase() : 'ALL';
  const rarity =
    rawRarity === 'BRONZE' ||
    rawRarity === 'SILVER' ||
    rawRarity === 'GOLD' ||
    rawRarity === 'ELITE' ||
    rawRarity === 'LEGEND'
      ? rawRarity
      : 'ALL';
  const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 60) : '';
  const rawOffset = Number(req.query.offset);
  const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.min(10_000, Math.floor(rawOffset)) : 0;
  const rawLimit = Number(req.query.limit);
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(100, Math.floor(rawLimit)) : 25;

  res.json(listCricketRankings({ league, role, format, rarity, search, offset, limit }));
});

app.get('/api/cricket/rankings/:id', (req, res) => {
  const record = getCricketPlayerRanking(req.params.id || '');
  if (!record) {
    res.status(404).json({ error: 'Player ranking not found.' });
    return;
  }
  res.json(record);
});

app.post('/api/cricket/rankings/recalculate', (_req, res) => {
  try {
    const { snapshot, matchedCricsheetPlayers } = recalculateCricketRankings({ persist: true });
    res.json({
      ok: true,
      matchedCricsheetPlayers,
      report: snapshot.report,
    });
  } catch {
    res.status(500).json({ error: 'Failed to recalculate cricket player rankings.' });
  }
});

app.get('/api/nba/status', (_req, res) => {
  res.json(getNba2kApiStatus());
});

app.get('/api/nba/players', async (req, res) => {
  try {
    await syncNba2kPlayers({ force: false });
    const rawMin = Number(req.query.minRating);
    const rawLimit = Number(req.query.limit);
    const payload = getNba2kPlayersFiltered({
      minRating: Number.isFinite(rawMin) ? rawMin : 0,
      limit: Number.isFinite(rawLimit) ? rawLimit : 700,
    });
    res.json(payload);
  } catch {
    res.status(502).json({ error: 'Unable to load NBA 2K player database right now.' });
  }
});

app.post('/api/nba/sync', async (_req, res) => {
  try {
    const result = await syncNba2kPlayers({ force: true });
    res.status(result.ok ? 200 : 502).json(result);
  } catch {
    res.status(502).json({ ok: false, error: 'Unable to sync NBA 2K player database.' });
  }
});

app.get('/api/nba/trivia/stats', (_req, res) => {
  res.json(getNbaTriviaBankStats());
});

// Sync the live NBA 2K roster on boot without blocking startup. The trivia bank is built once, from the roster on disk,
// so it waits for the sync and asks about today's teams and ratings.
void syncNba2kPlayers({ force: false }).finally(() => {
  try {
    warmNbaTriviaBank();
  } catch {
    // Non-fatal; bank initializes lazily on first query.
  }
});

app.get('/api/nfl/status', (_req, res) => {
  res.json(getNflApiStatus());
});

app.get('/api/nfl/teams', async (_req, res) => {
  try {
    await syncNflDatasets({ force: false });
    const teams = getNflTeams();
    res.json({ count: teams.length, data: teams });
  } catch {
    res.status(502).json({ error: 'Unable to load NFL teams right now.' });
  }
});

app.get('/api/nfl/players', async (req, res) => {
  try {
    await syncNflDatasets({ force: false });
    res.json(
      searchNflPlayers({
        team: req.query.team,
        position: req.query.position,
        status: req.query.status,
        search: req.query.search,
        offset: req.query.offset,
        limit: req.query.limit,
      })
    );
  } catch {
    res.status(502).json({ error: 'Unable to load NFL players right now.' });
  }
});

app.get('/api/nfl/players/:playerId/stats', async (req, res) => {
  try {
    const result = await getNflPlayerStats(req.params.playerId || '', req.query.season);
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'INVALID_PLAYER_ID') {
      res.status(400).json({ error: 'Invalid NFL player ID format.' });
      return;
    }
    res.status(502).json({ error: 'Unable to load NFL player stats right now.' });
  }
});

app.get('/api/nfl/games', async (req, res) => {
  try {
    const result = await getNflGames(req.query.season);
    res.json(result);
  } catch {
    res.status(502).json({ error: 'Unable to load NFL games right now.' });
  }
});

app.post('/api/nfl/sync', async (_req, res) => {
  try {
    const result = await syncNflDatasets({ force: true });
    res.status(result.ok ? 200 : 502).json(result);
  } catch {
    res.status(502).json({ ok: false, error: 'Unable to sync NFL datasets.' });
  }
});

// Warm-sync the live NFL rosters on boot without blocking server startup.
void syncNflDatasets({ force: false });

app.post('/api/rooms', (req, res) => {
  try {
    const body = (req.body || {}) as {
      displayName?: string;
      roomName?: string;
      sport?: 'soccer' | 'nba' | 'cricket' | 'nfl';
      league?: string;
      soccerMode?: string;
      nbaMode?: string;
      cricketLeague?: string;
      cricketModeId?: string;
      basketballModeId?: string;
      nflModeId?: string;
      seriesLength?: 1 | 3 | 5;
      auctionBudget?: number;
      auctionNominations?: number;
      auctionPriceOverrides?: Record<string, number>;
      friendLeagueId?: string;
    };
    const created = roomManager.createRoom({
      displayName: body.displayName,
      roomName: body.roomName,
      sport: body.sport,
      league: body.league as any,
      soccerMode: body.soccerMode,
      nbaMode: body.nbaMode as any,
      cricketLeague: body.cricketLeague as any,
      cricketModeId: body.cricketModeId as any,
      basketballModeId: body.basketballModeId as any,
      nflModeId: body.nflModeId as any,
      seriesLength: body.seriesLength,
      auctionBudget: body.auctionBudget,
      auctionNominations: body.auctionNominations,
      auctionPriceOverrides: body.auctionPriceOverrides as any,
      friendLeagueId: body.friendLeagueId,
    });
    res.status(201).json(created);
  } catch (err) {
    console.error('Error creating room:', err);
    res.status(500).json({ error: 'Unable to create multiplayer room right now.' });
  }
});

app.get('/api/rooms/:code', (req, res) => {
  try {
    const preview = roomManager.getRoomPreview(req.params.code);
    if (!preview) {
      res.status(404).json({ error: 'Room not found or expired.' });
      return;
    }
    res.json({ preview });
  } catch (err) {
    console.error('Error loading room preview:', err);
    res.status(500).json({ error: 'Unable to inspect room.' });
  }
});

app.get('/api/rooms/:code/telemetry', (req, res) => {
  try {
    const telemetry = roomManager.getRoomTelemetry(req.params.code);
    if (!telemetry) {
      res.status(404).json({ error: 'Telemetry unavailable for this room.' });
      return;
    }
    res.json(telemetry);
  } catch (err) {
    console.error('Error loading room telemetry:', err);
    res.status(500).json({ error: 'Unable to load telemetry.' });
  }
});

app.post('/api/rooms/:code/join', (req, res) => {
  try {
    const body = (req.body || {}) as { displayName?: string; playerToken?: string };
    const result = roomManager.joinRoom(req.params.code, {
      displayName: body.displayName,
      playerToken: body.playerToken,
    });
    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error('Error joining room:', err);
    res.status(500).json({ error: 'Unable to join multiplayer room right now.' });
  }
});

const heartbeatTimer = setInterval(() => {
  for (const [ws, binding] of socketBindings.entries()) {
    if (!binding.isAlive) {
      socketBindings.delete(ws);
      const hasOtherOpenSocket = Array.from(socketBindings.values()).some(
        (b) => b.code === binding.code && b.playerId === binding.playerId
      );
      if (!hasOtherOpenSocket) {
        roomManager.markDisconnectedByPlayerId(binding.code, binding.playerId);
      }
      try {
        ws.terminate();
      } catch {
        // Ignore terminate errors
      }
      continue;
    }
    binding.isAlive = false;
    try {
      if (ws.readyState === WebSocket.OPEN) {
        ws.ping();
      }
    } catch {
      // Ignore ping failures; next sweep or close handles cleanup
    }
  }
}, WS_HEARTBEAT_INTERVAL_MS);

wss.on('error', (err) => {
  console.error('WebSocket server error:', err);
});

wss.on('close', () => {
  clearInterval(heartbeatTimer);
});

wss.on('connection', (ws) => {
  // Close sockets that never authenticate to prevent leaked descriptors
  const authTimeout = setTimeout(() => {
    if (!socketBindings.has(ws) && ws.readyState === WebSocket.OPEN) {
      try {
        ws.close(4008, 'Authentication timeout');
      } catch {
        // Ignore close errors
      }
    }
  }, WS_AUTH_TIMEOUT_MS);

  ws.on('error', (err) => {
    console.warn('WebSocket client error:', err?.message ?? err);
  });

  ws.on('pong', () => {
    const binding = socketBindings.get(ws);
    if (binding) {
      binding.isAlive = true;
    }
  });

  ws.on('message', (raw) => {
    const existing = socketBindings.get(ws);
    if (existing) {
      existing.isAlive = true;
    }

    let parsed: ClientWsMessage;
    try {
      const candidate = JSON.parse(String(raw));
      if (!candidate || typeof candidate !== 'object' || typeof candidate.type !== 'string') {
        sendWs(ws, { type: 'ERROR', message: 'Invalid WebSocket message format.' });
        return;
      }
      parsed = candidate as ClientWsMessage;
    } catch {
      sendWs(ws, { type: 'ERROR', message: 'Invalid WebSocket message format.' });
      return;
    }

    if (parsed.type === 'PING') {
      sendWs(ws, { type: 'PONG', serverNow: Date.now() });
      return;
    }

    if (parsed.type === 'AUTH') {
      const auth = roomManager.authenticateSocket(parsed.code, parsed.playerToken);
      if (!auth) {
        const roomExists = roomManager.hasRoom(parsed.code);
        sendWs(ws, {
          type: 'AUTH_ERROR',
          message: roomExists
            ? 'Room authentication failed — your seat is no longer active.'
            : 'Room not found or has expired.',
          roomNotFound: !roomExists,
        });
        return;
      }

      // Cleanly supersede any older socket for the same player before binding the new one
      for (const [otherWs, otherBinding] of socketBindings.entries()) {
        if (
          otherWs !== ws &&
          otherBinding.code === auth.room.code &&
          otherBinding.playerId === auth.playerId
        ) {
          socketBindings.delete(otherWs);
          try {
            otherWs.close(WS_CLOSE_SUPERSEDED, 'Superseded by newer connection');
          } catch {
            // Ignore close errors
          }
        }
      }

      clearTimeout(authTimeout);
      const binding: SocketBinding = {
        ws,
        code: auth.room.code,
        playerId: auth.playerId,
        isAlive: true,
      };
      socketBindings.set(ws, binding);
      sendRoomState(binding, true);
      // Notify other seats that this player is now connected
      for (const other of socketBindings.values()) {
        if (other.code === auth.room.code && other.playerId !== auth.playerId) {
          sendRoomState(other, false);
        }
      }
      return;
    }

    const binding = socketBindings.get(ws);
    if (!binding) {
      sendWs(ws, { type: 'ERROR', message: 'Socket is not authenticated to a room.' });
      return;
    }

    if (parsed.type === 'LEAVE_ROOM') {
      socketBindings.delete(ws);
      roomManager.leaveRoomByPlayerId(binding.code, binding.playerId);
      try {
        ws.close(1000, 'Left room');
      } catch {
        // Ignore close errors
      }
      return;
    }

    try {
      const err = roomManager.handleWsMessageForPlayer(binding.code, binding.playerId, parsed);
      if (err) {
        sendWs(ws, { type: 'ERROR', message: err });
      }
    } catch (err) {
      console.error('Error processing multiplayer WS message:', err);
      sendWs(ws, { type: 'ERROR', message: 'Action failed on the room server.' });
    }
  });

  ws.on('close', () => {
    clearTimeout(authTimeout);
    const binding = socketBindings.get(ws);
    if (binding) {
      socketBindings.delete(ws);
      const hasOtherOpenSocket = Array.from(socketBindings.values()).some(
        (b) => b.code === binding.code && b.playerId === binding.playerId
      );
      if (!hasOtherOpenSocket) {
        roomManager.markDisconnectedByPlayerId(binding.code, binding.playerId);
      }
    }
  });
});

// Return JSON 404 for unknown API routes rather than falling through to SPA HTML
app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error('Express error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Unexpected multiplayer server error.' });
    }
  }
);

const isProd = process.env.NODE_ENV === 'production';
const disableHmr = process.env.DISABLE_HMR === 'true';

server.on('error', (err) => {
  console.error('HTTP server error:', err);
});

server.on('upgrade', (request, socket, head) => {
  socket.on('error', () => {
    // Prevent abrupt client reset from crashing the process
  });
  let pathname = '';
  try {
    pathname = new URL(request.url || '/', 'http://localhost').pathname;
  } catch {
    pathname = '';
  }

  if (pathname === '/ws') {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  } else if (isProd || disableHmr) {
    socket.destroy();
  }
});

async function startServer() {
  try {
    const report = startCricketRankingScheduler();
    console.log(
      `Cricket rankings initialized (${report.dataSource}): ${report.activePlayers} active, ${report.legendPlayers} legends`
    );
  } catch (err) {
    console.error('Failed to initialize cricket rankings:', err);
  }
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: disableHmr ? false : { server },
      },
      appType: 'spa',
    });
    app.use((req, res, next) => {
      const accept = req.headers.accept || '';
      if (req.method === 'GET' && (req.path === '/' || req.path.endsWith('.html') || accept.includes('text/html'))) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(
        express.static(distDir, {
          setHeaders: (res, filePath) => {
            const base = path.basename(filePath);
            if (
              base === 'index.html' ||
              base === 'sw.js' ||
              base === 'registerSW.js' ||
              base === 'manifest.webmanifest' ||
              base.startsWith('workbox-')
            ) {
              res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
              res.setHeader('Pragma', 'no-cache');
              res.setHeader('Expires', '0');
            } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            }
          },
        })
      );
      app.get('*', (_req, res) => {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`SquadBreak server listening on http://0.0.0.0:${PORT}`);
  });

  const gracefulShutdown = () => {
    clearInterval(heartbeatTimer);
    for (const ws of socketBindings.keys()) {
      try {
        ws.close(1001, 'Server restarting');
      } catch {
        // Ignore close errors
      }
    }
    socketBindings.clear();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2500).unref();
  };

  process.once('SIGTERM', gracefulShutdown);
  process.once('SIGINT', gracefulShutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
