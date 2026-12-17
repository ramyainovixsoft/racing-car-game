import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { registerSocketHandlers } from './socket/events.js';
import { getLeaderboard } from './players/playerManager.js';
import { publicRooms, rooms, roomByCode } from './rooms/roomManager.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const PORT = process.env.PORT || 3000;

const app = express();
app.use(express.json());
app.use(express.static(root, { extensions: ['html'] }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, rooms: rooms.size, uptime: Math.round(process.uptime()) });
});

app.get('/api/rooms', (req, res) => {
  res.json(publicRooms());
});

app.get('/api/room/:code', (req, res) => {
  const room = roomByCode(req.params.code);
  if (!room) return res.status(404).json({ error: 'Room not found' });
  res.json({
    code: room.code,
    state: room.state,
    levelId: room.levelId,
    hostId: room.hostId,
    capacity: 8,
    players: Array.from(room.players.values()).map((p) => ({ id: p.id, username: p.username, connected: p.connected }))
  });
});

app.get('/api/leaderboard', (req, res) => {
  res.json(getLeaderboard());
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.ALLOWED_ORIGIN || false, methods: ['GET', 'POST'] }
});

registerSocketHandlers(io);

server.listen(PORT, () => {
  console.log(`Racing game server listening on http://localhost:${PORT}`);
  console.log(`Single-player: /   Multiplayer: /multiplayer.html`);
});
