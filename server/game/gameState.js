export const ROOM_CAPACITY = 8;
export const MIN_PLAYERS = 2;
export const RECONNECT_GRACE_MS = 15 * 1000;
export const EMPTY_ROOM_CLEANUP_MS = 60 * 1000;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(length = 4) {
  const chars = ROOM_CODE_ALPHABET;
  let code = '';
  for (let i = 0; i < length; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

export function createRoomState(code, publicRoom, levelId) {
  return {
    code,
    public: !!publicRoom,
    levelId: levelId || 1,
    difficulty: 'normal',
    hostId: null,
    players: new Map(),
    state: 'lobby',
    engine: null,
    createdAt: Date.now(),
    lastActivityAt: Date.now()
  };
}
