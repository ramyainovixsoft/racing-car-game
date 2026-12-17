import { generateRoomCode, createRoomState, ROOM_CAPACITY, MIN_PLAYERS } from '../game/gameState.js';
import { playerById, setPlayerRoom } from '../players/playerManager.js';

const rooms = new Map(); // code -> room
const codeIndex = new Map(); // lowerCase code -> code

export function createRoom({ public: isPublic, levelId, username }) {
  let code;
  do {
    code = generateRoomCode();
  } while (rooms.has(code));
  codeIndex.set(code.toLowerCase(), code);
  const room = createRoomState(code, isPublic, levelId);
  rooms.set(code, room);
  return room;
}

export function roomByCode(code) {
  if (!code) return null;
  const key = String(code).toUpperCase();
  return rooms.get(key) || null;
}

export function getRoom(code) {
  return roomByCode(code);
}

export function joinRoom(room, player) {
  if (room.players.size >= ROOM_CAPACITY) return { error: 'Room is full' };
  if (room.state !== 'lobby') return { error: 'Room is already running' };
  if (room.players.has(player.id)) return { error: 'Already in room' };
  room.players.set(player.id, player);
  setPlayerRoom(player.id, room.code);
  if (!room.hostId) room.hostId = player.id;
  room.lastActivityAt = Date.now();
  return { room };
}

export function leaveRoom(room, playerId) {
  if (!room || !room.players.has(playerId)) return;
  room.players.delete(playerId);
  setPlayerRoom(playerId, null);
  if (room.hostId === playerId) {
    room.hostId = room.players.size ? Array.from(room.players.keys())[0] : null;
  }
  if (room.players.size === 0) {
    if (room.engine) { room.engine.stop(); room.engine = null; }
    rooms.delete(room.code);
    codeIndex.delete(room.code.toLowerCase());
  } else {
    room.lastActivityAt = Date.now();
  }
}

export function canStart(room) {
  return !!room && (room.state === 'lobby' || room.state === 'results') && room.players.size >= MIN_PLAYERS;
}

export function startRace(room) {
  if (!canStart(room)) return { error: 'Need at least 2 players to start' };
  room.state = 'countdown';
  return { room };
}

export function publicRooms() {
  return Array.from(rooms.values())
    .filter((r) => r.public && r.state === 'lobby')
    .map((r) => ({
      code: r.code,
      players: r.players.size,
      capacity: ROOM_CAPACITY,
      levelId: r.levelId
    }))
    .sort((a, b) => a.players - b.players);
}

export function findPublicRoom() {
  const list = publicRooms();
  if (!list.length) return null;
  return roomByCode(list[0].code);
}

export function cleanupRoom(room) {
  if (room.engine) { room.engine.stop(); room.engine = null; }
  rooms.delete(room.code);
  codeIndex.delete(room.code.toLowerCase());
  for (const p of room.players.values()) setPlayerRoom(p.id, null);
}

export function cleanupStaleRooms() {
  const now = Date.now();
  for (const [code, room] of Array.from(rooms)) {
    if (room.players.size === 0 && now - room.lastActivityAt > 60 * 1000) {
      cleanupRoom(room);
    }
  }
}

export function roomSummary(room) {
  if (!room) return null;
  return {
    code: room.code,
    state: room.state,
    levelId: room.levelId,
    players: Array.from(room.players.values()).map(toPublic),
    hostId: room.hostId,
    capacity: ROOM_CAPACITY
  };
}

export { rooms, codeIndex };
