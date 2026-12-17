import crypto from 'node:crypto';
import { ROOM_CAPACITY, RECONNECT_GRACE_MS } from '../game/gameState.js';

const players = new Map(); // playerId -> player
const socketToPlayer = new Map(); // socketId -> playerId
const tokenToPlayer = new Map(); // reconnectToken -> playerId

function publicPlayer(p) {
  return {
    id: p.id,
    username: p.username,
    avatar: p.avatar,
    isHost: p.isHost,
    ready: p.ready,
    connected: p.connected,
    joinedAt: p.joinedAt
  };
}

export function newAvatar(username) {
  const letters = username.trim().slice(0, 2).toUpperCase() || 'GV';
  const hue = [...username].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
  return { initials: letters, hue };
}

export function registerPlayer(socket, username) {
  const id = crypto.randomUUID();
  const token = crypto.randomBytes(24).toString('hex');
  const clean = String(username || '').trim().slice(0, 16) || 'Guest';
  const player = {
    id,
    token,
    username: clean,
    avatar: newAvatar(clean),
    isHost: false,
    ready: false,
    connected: true,
    joinedAt: Date.now(),
    roomId: null,
    stats: { races: 0, wins: 0, bestTime: null, totalScore: 0 },
    disconnectedAt: null
  };
  players.set(id, player);
  socketToPlayer.set(socket.id, id);
  tokenToPlayer.set(token, id);
  return player;
}

export function playerById(id) {
  return players.get(id) || null;
}

export function playerBySocket(socketId) {
  const id = socketToPlayer.get(socketId);
  return id ? players.get(id) : null;
}

export function playerByToken(token) {
  const id = tokenToPlayer.get(token);
  return id ? players.get(id) : null;
}

export function attachSocket(playerId, socket) {
  socketToPlayer.set(socket.id, playerId);
  const p = players.get(playerId);
  if (p) {
    p.connected = true;
    p.disconnectedAt = null;
  }
}

export function releaseSocket(socketId) {
  const id = socketToPlayer.get(socketId);
  socketToPlayer.delete(socketId);
  return id || null;
}

export function setPlayerRoom(playerId, roomId) {
  const p = players.get(playerId);
  if (p) p.roomId = roomId;
}

export function setPlayerReady(playerId, ready) {
  const p = players.get(playerId);
  if (p) p.ready = !!ready;
}

export function markDisconnected(playerId) {
  const p = players.get(playerId);
  if (!p) return;
  p.connected = false;
  p.disconnectedAt = Date.now();
}

export function markConnected(playerId) {
  const p = players.get(playerId);
  if (!p) return;
  p.connected = true;
  p.disconnectedAt = null;
}

export function disconnectGraceActive(p) {
  return p && !p.connected && p.disconnectedAt && Date.now() - p.disconnectedAt < RECONNECT_GRACE_MS;
}

export function deletePlayer(playerId) {
  const p = players.get(playerId);
  if (!p) return;
  players.delete(playerId);
  if (p.token) tokenToPlayer.delete(p.token);
  for (const [sid, pid] of socketToPlayer) if (pid === playerId) socketToPlayer.delete(sid);
}

export function getLeaderboard() {
  return Array.from(players.values())
    .filter((p) => p.stats.races > 0)
    .map((p) => ({
      id: p.id,
      username: p.username,
      avatar: p.avatar,
      races: p.stats.races,
      wins: p.stats.wins,
      bestTime: p.stats.bestTime,
      totalScore: p.stats.totalScore
    }))
    .sort((a, b) => (b.wins - a.wins) || (b.totalScore - a.totalScore))
    .slice(0, 50);
}

export { players };
