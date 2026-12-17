import { io } from 'socket.io-client';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = 3999;
const URL = `http://localhost:${PORT}`;

const failures = [];
function check(cond, msg) {
  console.log((cond ? 'PASS' : 'FAIL') + ' ' + msg);
  if (!cond) failures.push(msg);
}

function connectPlayer(username) {
  return new Promise((resolve, reject) => {
    const socket = io(URL, { transports: ['websocket'] });
    socket.once('connect', () => {
      socket.emit('player:register', { username }, (res) => {
        if (res && res.ok) resolve({ socket, player: res.player });
        else reject(new Error('register failed: ' + JSON.stringify(res)));
      });
    });
    socket.once('connect_error', reject);
  });
}

function emitPromise(socket, event, payload) {
  return new Promise((resolve) => socket.emit(event, payload, (res) => resolve(res)));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(predicate, timeout = 5000, label = 'condition') {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (predicate()) return true;
    await sleep(50);
  }
  throw new Error('Timed out waiting for: ' + label);
}

const server = spawn(process.execPath, ['server/index.js'], {
  cwd: ROOT,
  env: { ...process.env, PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe']
});

let serverOutput = '';
server.stdout.on('data', (d) => { serverOutput += d.toString(); });
server.stderr.on('data', (d) => { serverOutput += d.toString(); });

try {
  await waitFor(() => serverOutput.includes('listening'), 10000, 'server start');

  // --- Test 1: create room, join second player, host starts with 2, countdown, race state ---
  {
    const host = await connectPlayer('HostUser');
    const guest = await connectPlayer('GuestUser');

    const created = await emitPromise(host.socket, 'room:create', { public: false, levelId: 1 });
    check(!!created.code, 'create room returns code');
    check(/^[A-Z0-9]{4}$/.test(created.code), 'room code format 4 chars (got ' + created.code + ')');

    const joined = await emitPromise(guest.socket, 'room:join', { code: created.code });
    check(!!joined.ok, 'second player joins room');

    const roomViews = [];
    host.socket.on('room:update', (v) => roomViews.push(v));
    guest.socket.on('room:update', () => {});
    await emitPromise(host.socket, 'room:ready', { ready: true });
    await emitPromise(guest.socket, 'room:ready', { ready: true });
    await sleep(400);
    check(roomViews.length >= 2, 'lobby updates broadcast to room');

    // host start with 2 players should succeed; listen for countdown before triggering
    const countdownPromise = new Promise((resolve) => {
      const t = setTimeout(() => resolve(null), 3000);
      host.socket.once('race:countdown', (v) => { clearTimeout(t); resolve(v); });
    });
    const started = await emitPromise(host.socket, 'room:start', {});
    check(!!started.ok, 'host starts race with 2 players');
    const countdown = await countdownPromise;
    check(!!countdown, 'countdown emitted');

    const states = [];
    host.socket.on('race:state', (s) => states.push(s));
    let sawAdvance = false;
    let sawResults = null;
    host.socket.once('race:results', (r) => { sawResults = r; });
    const t0 = Date.now();
    const inputTimer = setInterval(() => {
      host.socket.emit('input', { steer: 0, up: true, down: false, boost: false });
      guest.socket.emit('input', { steer: 0, up: true, down: false, boost: false });
    }, 100);
    while (Date.now() - t0 < 40000 && !sawResults) {
      await sleep(200);
      if (states.length >= 3 && states[states.length - 1].players[0].distance > states[0].players[0].distance + 100) sawAdvance = true;
    }
    clearInterval(inputTimer);
    check(sawAdvance, 'positions advance over time (synchronized snapshots)');
    check(!!sawResults, 'race completes and emits results');
    if (sawResults) {
      check(Array.isArray(sawResults.rankings) && sawResults.rankings.length === 2, 'rankings contain all players');
      check(sawResults.rankings.every((r) => r.position >= 1 && r.position <= 2), 'rankings positions valid 1..2');
      check(sawResults.rankings[0].finished === true, 'at least one player finished');
    }

    // input validation: server should still run and both present
    check(states.length > 5, 'multiple snapshots broadcast (n=' + states.length + ')');
    const last = states[states.length - 1];
    check(last.players.length === 2, 'snapshot contains both players');

    host.socket.disconnect();
    guest.socket.disconnect();
    await sleep(300);
  }

  // --- Test 2: invalid room code ---
  {
    const p = await connectPlayer('InvalidCode');
    const res = await emitPromise(p.socket, 'room:join', { code: 'XXXX' });
    check(!res.ok && !!res.error, 'invalid room code rejected');
    p.socket.disconnect();
  }

  // --- Test 3: start with one player rejected ---
  {
    const host = await connectPlayer('SoloHost');
    const created = await emitPromise(host.socket, 'room:create', { public: false });
    const res = await emitPromise(host.socket, 'room:start', {});
    check(!res.ok && !!res.error, 'start rejected with fewer than 2 players');
    host.socket.disconnect();
  }

  // --- Test 4: full room (8 capacity) ---
  {
    const host = await connectPlayer('FullHost');
    const created = await emitPromise(host.socket, 'room:create', { public: false });
    const players = [host];
    for (let i = 0; i < 7; i++) {
      const p = await connectPlayer('Fill' + i);
      const r = await emitPromise(p.socket, 'room:join', { code: created.code });
      check(!!r.ok, 'player ' + (i + 2) + ' joins full-capacity room');
      players.push(p);
    }
    const ninth = await connectPlayer('Overflow');
    const res = await emitPromise(ninth.socket, 'room:join', { code: created.code });
    check(!res.ok && !!res.error, 'ninth player rejected (room full)');
    // host can still start with 8
    const started = await emitPromise(host.socket, 'room:start', {});
    check(!!started.ok, 'host starts with 8 players');
    ninth.socket.disconnect();
    for (const p of players) p.socket.disconnect();
    await sleep(300);
  }

  // --- Test 5: matchmaking assigns a public room ---
  {
    const p = await connectPlayer('Matcher');
    const res = await emitPromise(p.socket, 'room:matchmaking', {});
    check(!!res.ok && !!res.code, 'matchmaking returns a room code');
    const rooms = await (await fetch(URL + '/api/rooms')).json();
    check(rooms.some((r) => r.code === res.code && r.players === 1), 'public room listed in /api/rooms');
    p.socket.disconnect();
    await sleep(300);
  }

  // --- Test 6: disconnect during race keeps room alive; reconnect restores player ---
  {
    const host = await connectPlayer('DiscHost');
    const guest = await connectPlayer('DiscGuest');
    const created = await emitPromise(host.socket, 'room:create', { public: false });
    await emitPromise(guest.socket, 'room:join', { code: created.code });
    await emitPromise(host.socket, 'room:start', {});
    await sleep(1500);
    guest.socket.emit('input', { steer: 0, up: true, down: false, boost: false });
    guest.socket.disconnect();
    await sleep(800);
    // room should still exist (host in it)
    const roomView = await (await fetch(URL + '/api/room/' + created.code)).json();
    check(roomView.code === created.code && roomView.players.length >= 1, 'room survives player disconnect (grace period)');

    // reconnect with same token
    const rec = await new Promise((resolve) => {
      const s = io(URL, { transports: ['websocket'] });
      s.once('connect', () => {
        s.emit('player:reconnect', { token: guest.player.token }, (res) => resolve({ socket: s, res }));
      });
      s.once('connect_error', () => resolve(null));
    });
    check(!!rec && rec.res && rec.res.ok, 'reconnect with token succeeds');
    if (rec && rec.res && rec.res.ok) {
      const roomViews = [];
      rec.socket.on('room:update', (v) => roomViews.push(v));
      await sleep(500);
      check(roomViews.length > 0, 'room update broadcast to reconnecting client');
      rec.socket.disconnect();
    }
    host.socket.disconnect();
    await sleep(300);
  }

  // --- Test 7: leaderboard endpoint responds and reflects finished races ---
  {
    const lb = await (await fetch(URL + '/api/leaderboard')).json();
    check(Array.isArray(lb), 'leaderboard endpoint returns array');
  }
} catch (e) {
  check(false, 'test harness error: ' + e.message);
} finally {
  server.kill();
}

console.log(failures.length ? '\n' + failures.length + ' FAILURE(S)' : '\nALL CHECKS PASS');
server.kill();
process.exit(failures.length ? 1 : 0);
