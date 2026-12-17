import { findPublicRoom, createRoom, joinRoom } from '../rooms/roomManager.js';

export function tryMatchmaking(player) {
  let room = findPublicRoom();
  if (!room) {
    room = createRoom({ public: true, levelId: 1 });
  }
  const result = joinRoom(room, player);
  if (result.error) {
    // room filled between lookup and join: create a private fallback
    room = createRoom({ public: true, levelId: 1 });
    const retry = joinRoom(room, player);
    if (retry.error) return { error: retry.error };
    room = retry.room;
  }
  return { room };
}
