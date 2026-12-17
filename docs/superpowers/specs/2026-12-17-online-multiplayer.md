# Online Multiplayer Racing Platform — Design Spec

Date: 2026-12-17
Status: approved for implementation (in-memory MVP, server-authoritative)

## 1. Goal and scope

Turn the existing single-player Canvas racing game into a real-time online multiplayer
platform while preserving single-player exactly.

- Keep `index.html` (single-player) working unchanged. Multiplayer is a separate mode
  (`multiplayer.html`) with its own client and the Node backend.
- Real simultaneous races over the internet via Socket.IO (WebSocket, WSS in production).
- Rooms: private (invite by code) and public (matchmaking). Capacity 8. Host starts when
  the minimum is met. Ready status, player list, leave, countdown, disconnect/reconnect.
- Server-authoritative simulation: the server runs the race; clients render and predict.
- Guest profiles (username, avatar, stats) and live/overall leaderboards. Account login
  is out of scope but the data model leaves room for it.

Non-goals for this pass: accounts/authentication, persistence across server restarts
(in-memory store by decision), voice chat, replays, more than 8 players/room.

## 2. Architecture

```
Frontend (static, served by Express)
  index.html          single-player (UNCHANGED)
  multiplayer.html    multiplayer lobby + race client (new)
  multiplayer.js      multiplayer client logic (new)
  shared/levels.js    level configs, identical data to single-player LEVELS (new)
  shared/sim.js       pure authoritative race simulation (new, no DOM/network)

Backend (Node, rendered by server/index.js)
  server/index.js             entry: Express + Socket.IO, /api/health, static
  server/socket/connection.js connection lifecycle, reconnect tokens, rate limits
  server/socket/events.js     event/ack wiring and validation
  server/rooms/roomManager.js rooms, codes, host, ready, start, leave, cleanup
  server/players/playerManager.js players, guest profiles, stats, leaderboards
  server/game/gameEngine.js   per-room tick loop, snapshots, results
  server/game/gameState.js    room race state container
  server/matchmaking/matchmaking.js  public queue -> rooms

Shared by server and client: shared/sim.js (RaceSim) and shared/levels.js.
```

Key architectural change vs. the current build: the race logic moves into a pure,
DOM-free simulation (`RaceSim`) that the **server** runs authoritatively. The single-player
game keeps its existing in-page engine untouched; the multiplayer client renders server
state and predicts only its own car.

## 3. Data model (in-memory)

Player: { id (socket-ish uuid), username, avatar (initials+color), joinedAt,
  reconnectToken, stats: { races, wins, bestTime, totalScore }, roomId?, ready?,
  connected, lastInputAt }

Room: { code (4-6 chars), hostId, players: Map, state: 'lobby'|'countdown'|'racing'|
  'results'|'closed', race: { sim, startTime, finishOrder[], timeoutAt } | null,
  public, createdAt, lastActivityAt }

Leaderboard: aggregated from finished races (wins, races, bestTime, totalScore),
sorted; served via /api/leaderboard and in-race sidebar.

## 4. Flow

1. Home/multiplayer page: Play Single Player (link to index.html), Create Room,
   Join Room (code), Public Matchmaking, settings (theme reuse).
2. Lobby: room code + copy, player list (name, avatar, host star, ready check,
   online status), start button (host, enabled when >=2 players), leave.
3. Start: host starts when >=2 connected players. Server sends 3-2-1-GO countdown,
   then begins the authoritative race on the room's level (level selected by room:
   level 1 default; host may pick among unlocked levels? Simpler: room uses level 1
   for MVP; level selection deferred — note as follow-up).
4. Racing: clients send input at <=20 Hz (steer, up/down/boost flags). Server ticks
   RaceSim at 30 Hz, validates inputs, broadcasts a compact snapshot at 20 Hz:
   { t, players:[{id, lane, x, y, speed, health, finished, finishTime, distance,
   score, position}], pickups:[...], traffic:[...], finishedIds[] }.
5. Client: renders remote cars interpolated between snapshots (~100 ms buffer),
   predicts own car from inputs and reconciles with the server (snap only on large
   error), renders names/speed/position, race timer, live leaderboard, connection
   status.
6. Finish: server records finish time and order; when all finished or race timeout
   (e.g. 10 min), sends results: rankings (finished by time, then by distance/score),
   per-player stats, updates profiles; "Play Again" (new race, same room) and
   "Return to Lobby".
7. Disconnect: player marked disconnected, kept in room with grace period (15 s) and
   reconnect token; if racing, their car stays put (input stops) until reconnect or
   race end; host migration: if host disconnects and someone else is in the room,
   the longest-connected ready player becomes host (or lobby waits). Room cleanup:
   empty rooms closed after 60 s; stale rooms reaped periodically.

## 5. Synchronization details

- Server tick 30 Hz; snapshot broadcast 20 Hz; only dirty/changed fields where cheap.
- Input: client sends {steer:-1|0|1, up, down, boost} every 50 ms while changed or
  on a fixed 20 Hz cadence; server clamps rates (max 40 input msgs/s/player) and
  ignores unknown fields; no scores/positions accepted from clients.
- Server validation: lane changes only within [0, laneCount-1]; speed/boost derived
  server-side from inputs; collisions, pickups, scoring, finishes computed only in
  RaceSim on the server.
- Client prediction: own car simulated locally from the same RaceSim core with only
  the local player (simplified: kinematics mirror) and corrected to server snapshots
  (hard snap if error > 2 m, else lerp). Remote cars: interpolation between the two
  most recent snapshots.
- Traffic/pickups: server-authoritative; rendered from snapshots (reduced cosmetic
  detail on client, identical logic outcomes).

## 6. Security

- Room access: join only with valid code; private rooms not listed publicly.
- Unique player ids via server; duplicate socket identity handled by disconnect of
  the older session if needed (same username allowed, ids unique).
- Rate limiting: connection attempts per ip (simple in-memory), input rate per
  player, broadcast caps.
- No secrets in client; CORS configured to same origin in production with optional
  ALLOWED_ORIGIN env; helmet not added to avoid unnecessary deps (express static +
  socket.io only, per "avoid unnecessary frameworks").
- Reconnect tokens: random per connection, stored on player; client keeps token in
  sessionStorage (identity, not synchronization) and re-joins the same room.

## 7. Deployment (Render)

- package.json with start: `node server/index.js`, engines node >=18.
- render.yaml: one web service, build `npm install`, start `node server/index.js`,
  health check path /api/health, PORT from env (server listens process.env.PORT).
- Express serves static files from project root, so the same URL serves the game and
  the Socket.IO server (WSS via HTTPS automatically on Render).
- Socket.io client served by the server itself (no CDN dependency).
- Reconnect/backoff on client; server restores rooms after restart only if in-memory
  persists (it does not across restarts — documented; MVP trade-off).
- Instructions: local `npm install && npm start`, open http://localhost:3000 (single)
  and /multiplayer.html; for cross-device testing use LAN IP or deploy to Render.

## 8. Testing

Automated (Node, socket.io-client, multiple client contexts):
1. Single-player regression: existing suites (syntax + behavior harnesses) unchanged/green.
2. Create/join/leave, invalid code, full room (9th rejected), host start with 1 player
   rejected, 2 players start, countdown, snapshots arrive, positions advance,
   pickups/collisions resolve server-side, finish + rankings correct, stats updated.
3. Disconnect during race (player stays, reconnect restores), host disconnect
   (host migration), room cleanup after leave.
4. Matchmaking: public queue assigns to a room with space or creates one.
5. Latency/large input rate: bursts ignored/clamped.

Manual: two devices (phone + laptop) on LAN/Deploy, touch controls, fullscreen.

## 9. Phases (mapped to the requested sequence)

- P1 inspect (done) · P2 stabilize single-player (regression suites; no changes) ·
  P3 backend skeleton + shared sim · P4 connections/rooms/players ·
  P5 lobby UI + codes · P6 authoritative sync + race flow · P7 controls (reuse
  touch/keyboard, fullscreen) · P8 matchmaking + leaderboards ·
  P9 disconnect/reconnect · P10 tests + Render deployment + instructions.

Single-player and multiplayer modes remain separate; index.html is not rewritten.
