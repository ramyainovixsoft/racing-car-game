import {
  registerPlayer, playerByToken, attachSocket, releaseSocket, markDisconnected,
  playerById, setPlayerReady
} from '../players/playerManager.js';
import { createRoom, joinRoom, leaveRoom, roomByCode, canStart, startRace, cleanupRoom } from '../rooms/roomManager.js';
import { ROOM_CAPACITY } from '../game/gameState.js';
import { tryMatchmaking } from '../matchmaking/matchmaking.js';
import { GameEngine } from '../game/gameEngine.js';

const RATE_LIMIT = { windowMs: 1000, max: 40 };
const EMPTY_ROOM_CLEANUP_MS = 60 * 1000;

const emptyInput = () => ({ steer: 0, up: false, down: false, boost: false });

export function registerSocketHandlers(io) {
  const buckets = new Map();

  function rateLimited(socketId) {
    const now = Date.now();
    let b = buckets.get(socketId);
    if (!b || now > b.resetAt) {
      b = { count: 0, resetAt: now + RATE_LIMIT.windowMs };
      buckets.set(socketId, b);
    }
    b.count++;
    return b.count > RATE_LIMIT.max;
  }

  function publicRoomView(room) {
    return {
      code: room.code,
      state: room.state,
      levelId: room.levelId,
      hostId: room.hostId,
      capacity: ROOM_CAPACITY,
      players: Array.from(room.players.values()).map((p) => ({
        id: p.id,
        username: p.username,
        avatar: p.avatar,
        isHost: p.id === room.hostId,
        ready: p.ready,
        connected: p.connected
      }))
    };
  }

  function broadcastRoom(room) {
    if (room) io.to(room.code).emit('room:update', publicRoomView(room));
  }

  function startEngine(room) {
    if (room.engine) room.engine.stop();
    room.engine = new GameEngine(
      room,
      (snapshot) => io.to(room.code).emit('race:state', snapshot),
      (event, payload) => {
        if (event === 'race:results') {
          const { rankings, reason, elapsed } = payload;
          const positions = new Map(rankings.map((r) => [r.id, r]));
          for (const p of room.players.values()) {
            const stats = p.stats;
            stats.races++;
            const me = positions.get(p.id);
            if (me) {
              if (me.position === 1) stats.wins++;
              if (me.finished) {
                if (!stats.bestTime || me.finishTime < stats.bestTime) stats.bestTime = me.finishTime;
                stats.totalScore += me.score;
              }
            }
          }
          room.state = 'results';
          if (room.engine) { room.engine.stop(); room.engine = null; }
          io.to(room.code).emit('race:results', { reason, rankings, elapsed });
        } else {
          io.to(room.code).emit(event, payload);
        }
      }
    );
    room.engine.start();
  }

  io.on('connection', (socket) => {
    let player = null;

    socket.on('player:register', (payload, ack) => {
      if (rateLimited(socket.id)) return ack && ack({ error: 'Rate limited' });
      player = registerPlayer(socket, payload && payload.username);
      ack && ack({ ok: true, player: { id: player.id, username: player.username, avatar: player.avatar, token: player.token } });
    });

    socket.on('player:reconnect', (payload, ack) => {
      if (rateLimited(socket.id)) return ack && ack({ error: 'Rate limited' });
      const p = playerByToken(payload && payload.token);
      if (!p) return ack && ack({ error: 'Invalid token' });
      player = p;
      attachSocket(p.id, socket);
      ack && ack({ ok: true, player: { id: p.id, username: p.username, avatar: p.avatar } });
      const room = p.roomId ? roomByCode(p.roomId) : null;
      if (room) {
        if (room.engine && room.state === 'racing') room.engine.inputs[p.id] = emptyInput();
        socket.join(room.code);
        broadcastRoom(room);
      }
    });

    socket.on('room:create', (payload, ack) => {
      if (rateLimited(socket.id)) return ack && ack({ error: 'Rate limited' });
      if (!player) return ack && ack({ error: 'Not registered' });
      const isPublic = !!(payload && payload.public);
      const levelId = Math.max(1, Math.min(12, parseInt(payload && payload.levelId, 10) || 1));
      const room = createRoom({ public: isPublic, levelId });
      const result = joinRoom(room, player);
      if (result.error) { cleanupRoom(room); return ack && ack({ error: result.error }); }
      player.isHost = true;
      socket.join(room.code);
      broadcastRoom(room);
      ack && ack({ ok: true, code: room.code });
    });

    socket.on('room:join', (payload, ack) => {
      if (rateLimited(socket.id)) return ack && ack({ error: 'Rate limited' });
      if (!player) return ack && ack({ error: 'Not registered' });
      const room = roomByCode(payload && payload.code);
      if (!room) return ack && ack({ error: 'Room not found' });
      const result = joinRoom(room, player);
      if (result.error) return ack && ack({ error: result.error });
      socket.join(room.code);
      broadcastRoom(room);
      ack && ack({ ok: true, code: room.code });
    });

    socket.on('room:matchmaking', (payload, ack) => {
      if (rateLimited(socket.id)) return ack && ack({ error: 'Rate limited' });
      if (!player) return ack && ack({ error: 'Not registered' });
      if (player.roomId) return ack && ack({ error: 'Already in a room' });
      const result = tryMatchmaking(player);
      if (result.error) return ack && ack({ error: result.error });
      socket.join(result.room.code);
      broadcastRoom(result.room);
      ack && ack({ ok: true, code: result.room.code });
    });

    socket.on('room:ready', (payload, ack) => {
      if (!player) return ack && ack({ error: 'Not registered' });
      const room = roomByCode(player.roomId);
      if (!room) return ack && ack({ error: 'Not in room' });
      setPlayerReady(player.id, !!(payload && payload.ready));
      broadcastRoom(room);
      ack && ack({ ok: true });
    });

    socket.on('room:start', (payload, ack) => {
      if (!player) return ack && ack({ error: 'Not registered' });
      const room = roomByCode(player.roomId);
      if (!room) return ack && ack({ error: 'Not in room' });
      if (room.hostId !== player.id) return ack && ack({ error: 'Only host can start' });
      if (!canStart(room)) return ack && ack({ error: 'Need at least 2 players' });
      startRace(room);
      startEngine(room);
      io.to(room.code).emit('race:countdown', { from: 3 });
      ack && ack({ ok: true });
    });

    socket.on('room:leave', () => {
      if (!player) return;
      const room = roomByCode(player.roomId);
      if (room) {
        leaveRoom(room, player.id);
        broadcastRoom(room);
      }
    });

    socket.on('room:play-again', (payload, ack) => {
      if (!player) return ack && ack({ error: 'Not registered' });
      const room = roomByCode(player.roomId);
      if (!room) return ack && ack({ error: 'Not in room' });
      if (room.hostId !== player.id) return ack && ack({ error: 'Only host can start again' });
      if (!canStart(room)) return ack && ack({ error: 'Need at least 2 players' });
      startRace(room);
      startEngine(room);
      io.to(room.code).emit('race:countdown', { from: 3 });
      ack && ack({ ok: true });
    });

    socket.on('room:return-lobby', (payload, ack) => {
      if (!player) return ack && ack({ error: 'Not registered' });
      const room = roomByCode(player.roomId);
      if (!room) return ack && ack({ error: 'Not in room' });
      if (room.hostId !== player.id && room.state !== 'results') return ack && ack({ error: 'Only host can return to lobby' });
      if (room.engine) { room.engine.stop(); room.engine = null; }
      room.state = 'lobby';
      for (const p of room.players.values()) p.ready = false;
      room.lastActivityAt = Date.now();
      broadcastRoom(room);
      ack && ack({ ok: true });
    });

    socket.on('input', (payload) => {
      if (!player) return;
      const room = roomByCode(player.roomId);
      if (!room || !room.engine) return;
      room.engine.applyInput(player.id, payload || {});
    });

    socket.on('disconnect', () => {
      const pid = releaseSocket(socket.id);
      if (!pid) return;
      const p = playerById(pid);
      if (!p) return;
      markDisconnected(pid);
      const room = p.roomId ? roomByCode(p.roomId) : null;
      if (room) {
        if (room.engine && room.state === 'racing') room.engine.inputs[pid] = emptyInput();
        broadcastRoom(room);
        if (room.players.size === 0 && !room.engine) cleanupRoom(room);
      }
      setTimeout(() => {
        const current = playerById(pid);
        if (current && !current.connected && current.roomId) {
          const r = roomByCode(current.roomId);
          if (r && r.players.size === 0 && !r.engine) cleanupRoom(r);
        }
      }, EMPTY_ROOM_CLEANUP_MS);
    });
  });
}
