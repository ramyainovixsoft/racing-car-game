# Deployment and usage

The multiplayer mode is served by the same Node/Express/Socket.IO server as the
single-player game. No separate static host or CDN is required for Socket.IO.

## Local run

Requirements: Node.js 18 or newer (developed and tested on Node 26), npm.

```bash
npm install
npm start
```

Open:

- Single player: http://localhost:3000/
- Multiplayer lobby: http://localhost:3000/multiplayer.html

The server listens on `process.env.PORT` (default 3000) and accepts connections on
all interfaces, so other devices on the same LAN can use
`http://<your-lan-ip>:3000/multiplayer.html`. Allow the port through the OS
firewall if the browser cannot connect.

`ALLOWED_ORIGIN` can be set if you ever front the game with a different origin;
by default Socket.IO accepts same-origin requests.

## Render

A `render.yaml` blueprint is included: one web service, `npm install` build,
`node server/index.js` start, and `/api/health` as the health check path. Render
injects `PORT`.

Deploy by pushing this repository to GitHub and either using the Blueprint from
the Render dashboard or creating a New Web Service with the same build/start
commands. The game and Socket.IO are served from the same URL, so HTTPS/WSS is
handled by Render.

### Persistence limit (MVP)

The MVP keeps rooms, matchmaking state, and the leaderboard in memory. They are
lost on a restart, redeploy, or free-tier spin-down. This is documented as an
accepted trade-off; add a database and room persistence when durable matches or
leaderboards are required.

## Tests

```bash
npm test
```

Runs the integration suite (rooms, capacity, start validation, snapshots,
rankings, matchmaking, disconnect grace/reconnect, leaderboard). The single-player
behavior harnesses used during development are static checks and remain green.

## Manual verification checklist

1. Open the lobby on two devices (laptop + phone) on the same network or deployment.
2. Create a private room on one device, join with the code on the other.
3. Mark both ready, start as host, and confirm countdown, HUD, leaderboard, and
   steering/acceleration on both devices.
4. Finish a race, review standings, then use Play Again (host) or Return to Lobby.
5. Test touch controls on the phone and fullscreen on both devices.
6. Refresh during a match: the client restores the room with the stored reconnect
   token within the 15-second grace window.
7. Optional: stop the server mid-race and confirm the connection-lost overlay and
   manual reconnect behavior.

## Notes

- Public matchmaking assigns a free public room or creates one; rooms hold up to
  8 players and require at least 2 to start.
- The single-player page is unchanged; multiplayer is a separate page so the
  single-player experience keeps its own flow and progress.
- Input is sent at 20 Hz; the server ticks at 30 Hz and broadcasts snapshots at
  20 Hz. Clients interpolate remote players and reconcile their own position.
