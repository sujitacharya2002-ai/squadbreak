import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { WebSocket, WebSocketServer } from 'ws';
import { MultiplayerRoomManager } from './src/server/multiplayerEngine.ts';
import type { ClientWsMessage, ServerWsMessage } from './src/types/multiplayer.ts';

interface SocketBinding {
  ws: WebSocket;
  code: string;
  seatIndex: number;
}

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });
const socketBindings = new Map<WebSocket, SocketBinding>();

function sendWs(ws: WebSocket, payload: ServerWsMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

const roomManager = new MultiplayerRoomManager(
  (code) => {
    for (const binding of socketBindings.values()) {
      if (binding.code === code) {
        const snapshot = roomManager.getSnapshotForSeat(code, binding.seatIndex);
        if (snapshot) {
          sendWs(binding.ws, { type: 'ROOM_STATE', room: snapshot });
        }
      }
    }
  },
  (code, seatIndex, reason) => {
    for (const [ws, binding] of socketBindings.entries()) {
      if (binding.code === code && binding.seatIndex === seatIndex) {
        sendWs(ws, { type: 'KICKED', reason });
        socketBindings.delete(ws);
        ws.close(1000, 'Removed from room');
      }
    }
  }
);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/rooms', (req, res) => {
  const body = (req.body || {}) as {
    displayName?: string;
    roomName?: string;
    sport?: 'soccer' | 'nba';
    league?: string;
    soccerMode?: string;
    nbaMode?: string;
    auctionBudget?: number;
    auctionPriceOverrides?: Record<string, number>;
  };
  const created = roomManager.createRoom({
    displayName: body.displayName,
    roomName: body.roomName,
    sport: body.sport,
    league: body.league as any,
    soccerMode: body.soccerMode,
    nbaMode: body.nbaMode as any,
    auctionBudget: body.auctionBudget,
    auctionPriceOverrides: body.auctionPriceOverrides as any,
  });
  res.status(201).json(created);
});

app.get('/api/rooms/:code', (req, res) => {
  const preview = roomManager.getRoomPreview(req.params.code);
  if (!preview) {
    res.status(404).json({ error: 'Room not found or expired.' });
    return;
  }
  res.json({ preview });
});

app.get('/api/rooms/:code/telemetry', (req, res) => {
  const telemetry = roomManager.getRoomTelemetry(req.params.code);
  if (!telemetry) {
    res.status(404).json({ error: 'Telemetry unavailable for this room.' });
    return;
  }
  res.json(telemetry);
});

app.post('/api/rooms/:code/join', (req, res) => {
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
});

wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    let parsed: ClientWsMessage;
    try {
      parsed = JSON.parse(String(raw)) as ClientWsMessage;
    } catch {
      sendWs(ws, { type: 'ERROR', message: 'Invalid WebSocket message format.' });
      return;
    }

    if (parsed.type === 'AUTH') {
      const auth = roomManager.authenticateSocket(parsed.code, parsed.playerToken);
      if (!auth) {
        sendWs(ws, { type: 'ERROR', message: 'Room authentication failed.' });
        return;
      }
      socketBindings.set(ws, { ws, code: auth.room.code, seatIndex: auth.seatIndex });
      const snapshot = roomManager.getSnapshotForSeat(auth.room.code, auth.seatIndex);
      if (snapshot) {
        sendWs(ws, { type: 'ROOM_STATE', room: snapshot });
      }
      // Notify other seats that this player is now connected
      for (const binding of socketBindings.values()) {
        if (binding.code === auth.room.code && binding.seatIndex !== auth.seatIndex) {
          const otherSnap = roomManager.getSnapshotForSeat(auth.room.code, binding.seatIndex);
          if (otherSnap) sendWs(binding.ws, { type: 'ROOM_STATE', room: otherSnap });
        }
      }
      return;
    }

    const binding = socketBindings.get(ws);
    if (!binding) {
      sendWs(ws, { type: 'ERROR', message: 'Socket is not authenticated to a room.' });
      return;
    }

    const err = roomManager.handleWsMessage(binding.code, binding.seatIndex, parsed);
    if (err) {
      sendWs(ws, { type: 'ERROR', message: err });
    }
  });

  ws.on('close', () => {
    const binding = socketBindings.get(ws);
    if (binding) {
      socketBindings.delete(ws);
      roomManager.markDisconnected(binding.code, binding.seatIndex);
    }
  });
});

const isProd = process.env.NODE_ENV === 'production';
const disableHmr = process.env.DISABLE_HMR === 'true';

server.on('upgrade', (request, socket, head) => {
  const url = request.url || '';
  if (url.startsWith('/ws')) {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  } else if (isProd || disableHmr) {
    socket.destroy();
  }
});

async function startServer() {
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
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
