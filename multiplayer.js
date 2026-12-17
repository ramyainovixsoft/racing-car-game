import { getLevel } from '/shared/levels.js';

const THEMES = [
  { id: 'inovix-light', name: 'Inovix Light', cat: 'light', bg: '#F8FAFD', pri: '#03182D', acc: '#0961BB' },
  { id: 'github-light', name: 'GitHub Light', cat: 'light', bg: '#F6F8FA', pri: '#0969DA', acc: '#1A7F37' },
  { id: 'solarized-light', name: 'Solarized Light', cat: 'light', bg: '#FDF6E3', pri: '#268BD2', acc: '#2AA198' },
  { id: 'inovix-dark', name: 'Inovix Dark', cat: 'dark', bg: '#010D1C', pri: '#79B6F4', acc: '#22D3EE' },
  { id: 'inovix-original', name: 'Inovix Original', cat: 'dark', bg: '#050A1C', pri: '#3B82F6', acc: '#22D3EE' },
  { id: 'github-dark', name: 'GitHub Dark', cat: 'dark', bg: '#090C10', pri: '#58A6FF', acc: '#3FB950' },
  { id: 'dracula', name: 'Dracula', cat: 'dark', bg: '#1E1F29', pri: '#BD93F9', acc: '#FF79C6' },
  { id: 'monokai', name: 'Monokai Pro', cat: 'dark', bg: '#1E1F1A', pri: '#A6E22E', acc: '#F92672' },
  { id: 'one-dark', name: 'One Dark', cat: 'dark', bg: '#1E222A', pri: '#61AFEF', acc: '#C678DD' },
  { id: 'tokyo-night', name: 'Tokyo Night', cat: 'dark', bg: '#13141C', pri: '#7AA2F7', acc: '#BB9AF7' },
  { id: 'catppuccin-mocha', name: 'Catppuccin', cat: 'dark', bg: '#141420', pri: '#CBA6F7', acc: '#F5C2E7' },
  { id: 'nord', name: 'Nord', cat: 'dark', bg: '#242933', pri: '#88C0D0', acc: '#81A1C1' },
  { id: 'gruvbox-dark', name: 'Gruvbox', cat: 'dark', bg: '#1D2021', pri: '#FABD2F', acc: '#FE8019' },
  { id: 'solarized-dark', name: 'Solarized Dark', cat: 'dark', bg: '#001E26', pri: '#268BD2', acc: '#2AA198' },
  { id: 'matrix', name: 'Matrix', cat: 'dark', bg: '#010602', pri: '#00FF41', acc: '#39FF14' },
  { id: 'cyberpunk', name: 'Cyberpunk Neon', cat: 'dark', bg: '#080116', pri: '#FF007F', acc: '#00F0FF' },
  { id: 'synthwave', name: 'Synthwave 84', cat: 'dark', bg: '#191224', pri: '#FF7EDB', acc: '#36F9F6' },
  { id: 'emerald-neon', name: 'Emerald Neon', cat: 'dark', bg: '#020D0A', pri: '#10B981', acc: '#34D399' },
  { id: 'crimson-noir', name: 'Crimson Noir', cat: 'dark', bg: '#0A0306', pri: '#F43F5E', acc: '#FB7185' },
  { id: 'rose-pine', name: 'Rosé Pine', cat: 'dark', bg: '#12101B', pri: '#EBBCBA', acc: '#C4A7E7' }
];
const LIGHT_IDS = { 'inovix-light': 1, 'github-light': 1, 'solarized-light': 1 };

const $ = (id) => document.getElementById(id);
const els = {
  username: $('mp-username'),
  joinCode: $('mp-join-code'),
  errors: $('mp-errors'),
  lobbyOverlay: $('lobby-overlay'),
  lobbyPanel: $('mp-lobby-panel'),
  lobbyTitle: $('lobby-title'),
  code: $('mp-code'),
  players: $('mp-players'),
  ready: $('mp-ready'),
  start: $('mp-start'),
  leave: $('mp-leave'),
  hint: $('mp-hint'),
  countdownOverlay: $('countdown-overlay'),
  countdownNum: $('countdown-num'),
  resultsOverlay: $('results-overlay'),
  resultsSubtitle: $('results-subtitle'),
  results: $('mp-results'),
  connectionOverlay: $('connection-overlay'),
  hud: $('mp-hud'),
  timer: $('race-timer'),
  position: $('race-position'),
  health: $('race-health'),
  speed: $('race-speed'),
  leaderboard: $('mp-leaderboard'),
  lbRows: $('mp-lb-rows'),
  connections: $('mp-connections'),
  touch: $('mp-touch-controls')
};

const state = {
  playerId: null,
  token: null,
  username: '',
  roomCode: null,
  room: null,
  connected: false,
  raceActive: false,
  inCountdown: false,
  names: new Map(),
  frames: [],
  lastSnap: null,
  input: { steer: 0, up: false, down: false, boost: false },
  held: { left: false, right: false, up: false, down: false, boost: false },
  palette: null,
  countdownTimers: [],
  raf: 0
};

const socket = io();

const PICKUP_COLORS = {
  coin: 'var(--chart-7)',
  fuel: 'var(--color-info)',
  boost: 'var(--color-warning)',
  score: 'var(--color-accent)',
  bonus: 'var(--chart-3)',
  mystery: 'var(--chart-6)',
  key: 'var(--chart-10)',
  life: 'var(--color-success)'
};

function palette() {
  if (state.palette) return state.palette;
  const cs = getComputedStyle(document.documentElement);
  const gv = (k, f) => cs.getPropertyValue(k).trim() || f;
  state.palette = {
    base: gv('--color-surface-base', '#F8FAFD'),
    sunken: gv('--color-surface-sunken', '#EFF3F8'),
    raised: gv('--color-surface-raised', '#FFFFFF'),
    text: gv('--color-text-primary', '#03182D'),
    textDim: gv('--color-text-secondary', '#354A5F'),
    border: gv('--color-border', '#DBE2E9'),
    accent: gv('--color-accent', '#0961BB'),
    road: gv('--color-surface-sunken', '#EFF3F8'),
    roadLine: gv('--color-text-primary', '#03182D'),
    c1: gv('--chart-1', '#0961BB'),
    c2: gv('--chart-2', '#E6AC3D'),
    c3: gv('--chart-3', '#22D3EE'),
    c4: gv('--chart-4', '#B02A2D'),
    c6: gv('--chart-6', '#B55D92'),
    c7: gv('--chart-7', '#E8D34F'),
    c10: gv('--chart-10', '#156F41')
  };
  return state.palette;
}

function normTheme(id) {
  for (const t of THEMES) if (t.id === id) return t;
  return THEMES[0];
}

function swBg(t) {
  return 'linear-gradient(135deg,' + t.bg + ' 0%,' + t.bg + ' 45%,' + t.pri + ' 46%,' + t.acc + ' 100%)';
}

function renderThemeMenu(activeId) {
  const menu = $('tt-menu');
  if (!menu) return;
  const lights = THEMES.filter((t) => t.cat === 'light');
  const darks = THEMES.filter((t) => t.cat === 'dark');
  const group = (title, items) =>
    '<div class="theme-cat"><span>' + title + '</span><span>' + items.length + '</span></div>' +
    items.map((t) => {
      const sel = t.id === activeId;
      return '<button type="button" class="theme-opt" role="option" data-theme-id="' + t.id + '" aria-selected="' + sel + '">' +
        '<span class="tsw" style="background:' + swBg(t) + '"></span>' +
        '<span class="tname">' + t.name + '</span>' +
        '<svg class="tchk" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>' +
        '</button>';
    }).join('');
  menu.innerHTML = group('Light Themes', lights) + group('Dark Themes', darks);
  menu.querySelectorAll('.theme-opt').forEach((opt) => {
    opt.addEventListener('click', (e) => {
      e.stopPropagation();
      applyTheme(opt.getAttribute('data-theme-id'), true);
      closeThemeMenu();
    });
  });
}

function applyTheme(id, persist) {
  const t = normTheme(id);
  document.documentElement.dataset.theme = t.id;
  document.documentElement.dataset.colorScheme = LIGHT_IDS[t.id] ? 'light' : 'dark';
  if (persist) {
    try { localStorage.setItem('ix-theme', t.id); } catch (e) {}
  }
  const sw = $('tt-swatch');
  const lbl = $('tt-label');
  if (sw) sw.style.background = swBg(t);
  if (lbl) lbl.textContent = t.name;
  renderThemeMenu(t.id);
  state.palette = null;
}

function openThemeMenu() {
  const menu = $('tt-menu');
  const btn = $('tt');
  if (!menu || !btn) return;
  menu.classList.add('open');
  btn.setAttribute('aria-expanded', 'true');
}

function closeThemeMenu() {
  const menu = $('tt-menu');
  const btn = $('tt');
  if (!menu || !btn) return;
  menu.classList.remove('open');
  btn.setAttribute('aria-expanded', 'false');
}

(function initTheme() {
  let saved = 'inovix-light';
  try { saved = localStorage.getItem('ix-theme') || saved; } catch (e) {}
  applyTheme(saved, false);
  const btn = $('tt');
  if (btn) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if ($('tt-menu').classList.contains('open')) closeThemeMenu();
      else openThemeMenu();
    });
  }
  document.addEventListener('click', (e) => {
    const menu = $('tt-menu');
    if (menu && menu.classList.contains('open') && !e.target.closest('#theme-dd')) closeThemeMenu();
  });
  if (window.lucide) window.lucide.createIcons();
})();

function showError(message, ms) {
  if (!els.errors) return;
  els.errors.textContent = message;
  clearTimeout(showError._t);
  showError._t = setTimeout(() => { els.errors.textContent = ''; }, ms || 4000);
}

function clearError() {
  if (els.errors) els.errors.textContent = '';
}

const INLINE_DISPLAY = { 'mp-hud': 'flex', 'mp-leaderboard': 'block', 'mp-connections': 'block' };

function showOverlay(el) {
  if (!el) return;
  if (INLINE_DISPLAY[el.id]) {
    el.style.display = INLINE_DISPLAY[el.id];
    return;
  }
  el.classList.add('active');
}

function hideOverlay(el) {
  if (!el) return;
  if (INLINE_DISPLAY[el.id]) {
    el.style.display = 'none';
    return;
  }
  el.classList.remove('active');
}

function hideAllOverlays() {
  [els.lobbyOverlay, els.countdownOverlay, els.resultsOverlay, els.connectionOverlay].forEach(hideOverlay);
}

function setLobbyMode(inRoom) {
  ['mp-create-private', 'mp-create-public', 'mp-matchmaking'].forEach((id) => {
    const b = $(id);
    if (b) b.style.display = inRoom ? 'none' : '';
  });
  const joinRow = $('mp-join-row') || ($('mp-join-code') && $('mp-join-code').parentElement);
  if (joinRow) joinRow.style.display = inRoom ? 'none' : '';
  if (els.lobbyPanel) els.lobbyPanel.style.display = inRoom ? '' : 'none';
}

function renderPlayers(room) {
  if (!els.players) return;
  const players = room.players || [];
  els.players.innerHTML = players.map((p) => {
    const hue = (Math.abs(parseInt(p.id.replace(/\D/g, ''), 10) || 0) % 360);
    return '<div class="mp-player' + (p.connected ? '' : ' mp-offline') + '">' +
      '<span class="mp-avatar" style="--hue:' + hue + '">' + escapeHtml((p.username || '?').charAt(0).toUpperCase()) + '</span>' +
      '<span class="mp-player-info">' +
        '<span class="mp-player-name">' + escapeHtml(p.username || 'Guest') + (p.isHost ? ' <span class="mp-host-badge">HOST</span>' : '') + '</span>' +
        '<span class="mp-player-sub">' + (p.connected ? 'Connected' : 'Reconnecting...') + '</span>' +
      '</span>' +
      '<span class="mp-player-right">' +
        '<span class="mp-ready ' + (p.ready ? 'ready' : 'not') + '">' + (p.ready ? 'READY' : 'NOT READY') + '</span>' +
      '</span>' +
    '</div>';
  }).join('');
}

function renderLobby(room) {
  state.room = room;
  if (!room) return;
  if (els.code) els.code.textContent = room.code || '-';
  renderPlayers(room);
  const players = room.players || [];
  const connected = players.filter((p) => p.connected).length;
  const isMe = players.some((p) => p.id === state.playerId);
  const me = players.find((p) => p.id === state.playerId);
  if (els.ready && me) {
    els.ready.textContent = me.ready ? 'Mark Not Ready' : 'Mark Ready';
    els.ready.classList.toggle('btn-primary', !me.ready);
    els.ready.classList.toggle('btn-ghost', !!me.ready);
  }
  const canStart = !!room.hostId && room.hostId === state.playerId && connected >= 2 && room.state === 'lobby';
  if (els.start) els.start.style.display = canStart ? '' : 'none';
  if (els.hint) {
    if (room.state === 'lobby') {
      els.hint.textContent = connected >= 2
        ? (isMe && room.hostId === state.playerId ? 'Ready when you are — start the race!' : 'Waiting for the host to start...')
        : 'Waiting for players... (need at least 2)';
    } else if (room.state === 'countdown') {
      els.hint.textContent = 'Race starting...';
    } else {
      els.hint.textContent = 'Race finished — review the results.';
    }
  }
  setLobbyMode(true);
  if (room.state === 'lobby') {
    resetRaceState();
    hideOverlay(els.countdownOverlay);
    hideOverlay(els.resultsOverlay);
    hideOverlay(els.hud);
    hideOverlay(els.leaderboard);
    state.raceActive = false;
    showOverlay(els.lobbyOverlay);
  } else if (room.state === 'countdown' || room.state === 'racing') {
    hideOverlay(els.lobbyOverlay);
    showOverlay(els.hud);
    showOverlay(els.leaderboard);
  } else if (room.state === 'results') {
    hideOverlay(els.lobbyOverlay);
    hideOverlay(els.hud);
    hideOverlay(els.leaderboard);
  }
}

function fmtTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const cs = Math.floor((seconds * 100) % 100);
  return m + ':' + String(s).padStart(2, '0') + '.' + String(cs).padStart(2, '0');
}

function fmtHms(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m + ':' + String(s).padStart(2, '0');
}

function renderResults(payload) {
  const rankings = (payload && payload.rankings) || [];
  const byId = new Map(rankings.map((r) => [r.id, r]));
  const reason = payload && payload.reason;
  els.resultsSubtitle.textContent = reason === 'timeout'
    ? 'Time limit reached — final standings'
    : 'Final standings';
  els.results.innerHTML = rankings.map((r) => {
    const name = state.names.get(r.id) || 'Racer';
    const mine = r.id === state.playerId;
    const time = r.finishTime != null ? fmtHms(r.finishTime) : '---';
    return '<div class="mp-result-row' + (mine ? ' me' : '') + '">' +
      '<span class="mp-result-pos">' + r.position + '</span>' +
      '<span class="mp-result-name">' + escapeHtml(name) + (mine ? ' (you)' : '') + '</span>' +
      '<span class="mp-result-meta">' + time + ' · ' + Math.floor((r.distance || 0) / 1000) + ' km · ' + Math.floor((r.score || 0)) + ' pts</span>' +
    '</div>';
  }).join('');
  const isHost = state.room && state.room.hostId === state.playerId;
  const again = $('mp-play-again');
  if (again) again.style.display = isHost ? '' : 'none';
  const back = $('mp-results-lobby');
  if (back) back.style.display = '';
  hideOverlay(els.lobbyOverlay);
  showOverlay(els.resultsOverlay);
  hideOverlay(els.hud);
  hideOverlay(els.leaderboard);
  state.raceActive = false;
  state.frames = [];
  state.lastSnap = null;
}

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function sendInput() {
  if (!state.connected) return;
  if (!state.raceActive && !state.inCountdown) return;
  socket.emit('input', {
    steer: state.input.steer,
    up: state.input.up,
    down: state.input.down,
    boost: state.input.boost
  });
}

function updateHeldInput() {
  state.input.steer = (state.held.right ? 1 : 0) - (state.held.left ? 1 : 0);
  state.input.up = state.held.up;
  state.input.down = state.held.down;
  state.input.boost = state.held.boost;
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'arrowleft' || k === 'a') { state.held.left = true; updateHeldInput(); e.preventDefault(); }
  else if (k === 'arrowright' || k === 'd') { state.held.right = true; updateHeldInput(); e.preventDefault(); }
  else if (k === 'arrowup' || k === 'w') { state.held.up = true; updateHeldInput(); e.preventDefault(); }
  else if (k === 'arrowdown' || k === 's') { state.held.down = true; updateHeldInput(); e.preventDefault(); }
  else if (k === ' ') { state.held.boost = true; updateHeldInput(); e.preventDefault(); }
});

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'arrowleft' || k === 'a') { state.held.left = false; updateHeldInput(); e.preventDefault(); }
  else if (k === 'arrowright' || k === 'd') { state.held.right = false; updateHeldInput(); e.preventDefault(); }
  else if (k === 'arrowup' || k === 'w') { state.held.up = false; updateHeldInput(); e.preventDefault(); }
  else if (k === 'arrowdown' || k === 's') { state.held.down = false; updateHeldInput(); e.preventDefault(); }
  else if (k === ' ') { state.held.boost = false; updateHeldInput(); e.preventDefault(); }
});

window.addEventListener('blur', () => {
  state.held.left = state.held.right = state.held.up = state.held.down = state.held.boost = false;
  updateHeldInput();
});

function bindTouch(id, key) {
  const el = $(id);
  if (!el) return;
  const on = (e) => { e.preventDefault(); state.held[key] = true; updateHeldInput(); };
  const off = (e) => { e.preventDefault(); state.held[key] = false; updateHeldInput(); };
  el.addEventListener('pointerdown', on);
  el.addEventListener('pointerup', off);
  el.addEventListener('pointercancel', off);
  el.addEventListener('pointerleave', off);
}
bindTouch('mp-touch-left', 'left');
bindTouch('mp-touch-right', 'right');
bindTouch('mp-touch-gas', 'up');
bindTouch('mp-touch-brake', 'down');
bindTouch('mp-touch-boost', 'boost');

function setupInputLoop() {
  setInterval(() => {
    if (state.connected && (state.raceActive || state.inCountdown)) sendInput();
  }, 50);
}

function resetRaceState() {
  state.raceActive = false;
  state.inCountdown = false;
  state.frames = [];
  state.lastSnap = null;
  clearCountdown();
  hideOverlay(els.countdownOverlay);
}

function clearCountdown() {
  state.countdownTimers.forEach((t) => clearTimeout(t));
  state.countdownTimers = [];
}

function showCountdown(from) {
  let n = Number(from) || 3;
  showOverlay(els.countdownOverlay);
  els.countdownNum.textContent = String(n);
  const step = () => {
    n -= 1;
    if (n > 0) {
      els.countdownNum.textContent = String(n);
      state.countdownTimers.push(setTimeout(step, 800));
    } else {
      els.countdownNum.textContent = 'GO!';
      state.countdownTimers.push(setTimeout(() => {
        hideOverlay(els.countdownOverlay);
        state.inCountdown = false;
      }, 600));
    }
  };
  state.countdownTimers.push(setTimeout(step, 800));
}

function pushFrame(snap) {
  state.frames.push({ data: snap, wall: performance.now() });
  if (state.frames.length > 30) state.frames.shift();
  state.lastSnap = snap;
}

function interpolateFrames(now) {
  if (state.frames.length === 0) return null;
  if (state.frames.length === 1) return state.frames[0].data;
  let a = state.frames[state.frames.length - 2];
  let b = state.frames[state.frames.length - 1];
  if (!a || !b) return b ? b.data : null;
  const span = Math.max(1, b.wall - a.wall);
  let alpha = (now - a.wall) / span;
  alpha = Math.max(0, Math.min(1, alpha));
  return blendSnapshots(a.data, b.data, alpha);
}

function blendSnapshots(a, b, alpha) {
  const amap = new Map(a.players.map((p) => [p.id, p]));
  const bmap = new Map(b.players.map((p) => [p.id, p]));
  const ids = new Set([...amap.keys(), ...bmap.keys()]);
  const players = Array.from(ids).map((id) => {
    const p = amap.get(id) || bmap.get(id);
    const q = bmap.get(id) || amap.get(id);
    if (!p || !q) return p || q;
    return {
      id,
      lane: p.lane + (q.lane - p.lane) * alpha,
      x: p.x + (q.x - p.x) * alpha,
      distance: p.distance + (q.distance - p.distance) * alpha,
      speed: p.speed + (q.speed - p.speed) * alpha,
      boost: p.boost + (q.boost - p.boost) * alpha,
      health: q.health,
      invuln: q.invuln,
      finished: q.finished,
      finishTime: q.finishTime,
      score: q.score,
      position: q.position
    };
  });
  return {
    t: a.t + (b.t - a.t) * alpha,
    level: b.level,
    players,
    traffic: b.traffic,
    pickups: b.pickups
  };
}

function ensureCanvas() {
  const canvas = $('game-canvas');
  const wrap = $('canvas-wrapper');
  if (!canvas || !wrap) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.floor(wrap.clientWidth * dpr));
  const h = Math.max(1, Math.floor(wrap.clientHeight * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return { canvas, ctx: canvas.getContext('2d'), w, h, dpr };
}

const CAR_COLORS = ['c1', 'c2', 'c3', 'c4', 'c6', 'c7', 'c10'];

function carColor(id, own) {
  const p = palette();
  if (own) return p.accent;
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return p[CAR_COLORS[h % CAR_COLORS.length]] || p.c1;
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawCar(ctx, x, y, w, h, color, opts) {
  opts = opts || {};
  ctx.save();
  ctx.translate(x, y);
  if (opts.tilt) ctx.rotate(opts.tilt);
  roundRect(ctx, -w / 2, -h / 2, w, h, w * 0.28);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = Math.max(1, w * 0.06);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  roundRect(ctx, -w * 0.3, -h * 0.32, w * 0.6, h * 0.18, w * 0.12);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -w * 0.32, h * 0.08, w * 0.64, h * 0.24, w * 0.12);
  ctx.fill();
  ctx.restore();
}

function drawScene() {
  const size = ensureCanvas();
  if (!size) return;
  const { canvas, ctx, w, h } = size;
  const p = palette();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = p.sunken;
  ctx.fillRect(0, 0, w, h);

  const snap = interpolateFrames(performance.now());
  if (!snap) return;
  const me = snap.players.find((pl) => pl.id === state.playerId) || snap.players[0];
  if (!me) return;

  const laneCount = getLevel(snap.level).laneCount || 3;
  const roadW = Math.min(w * 0.78, 760);
  const roadX = (w - roadW) / 2;
  const laneW = roadW / laneCount;
  const cam = me.distance;
  const viewM = Math.max(360, h / 1.25);
  const sy = (dist) => h * 0.78 - (dist - cam) * (h / viewM);
  const sx = (lane) => roadX + laneW * (lane + 0.5);

  ctx.fillStyle = p.base;
  ctx.fillRect(0, 0, w, h);

  const roadGrad = ctx.createLinearGradient(roadX, 0, roadX + roadW, 0);
  roadGrad.addColorStop(0, 'rgba(0,0,0,0.25)');
  roadGrad.addColorStop(0.5, 'rgba(255,255,255,0.14)');
  roadGrad.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = p.road;
  ctx.fillRect(roadX, 0, roadW, h);
  ctx.fillStyle = roadGrad;
  ctx.fillRect(roadX, 0, roadW, h);

  ctx.strokeStyle = p.roadLine;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = Math.max(2, laneW * 0.06);
  ctx.setLineDash([laneW * 0.9, laneW * 1.1]);
  const offset = -(cam % (laneW * 2));
  for (let i = 1; i < laneCount; i++) {
    const x = roadX + laneW * i;
    ctx.beginPath();
    ctx.moveTo(x + offset, 0);
    ctx.lineTo(x + offset, h);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  ctx.fillStyle = p.roadLine;
  ctx.globalAlpha = 0.5;
  ctx.fillRect(roadX - 6, 0, 6, h);
  ctx.fillRect(roadX + roadW, 0, 6, h);
  ctx.globalAlpha = 1;

  const pickupLookup = {};
  for (const c of snap.pickups || []) pickupLookup[c.kind] = c;

  const drawPickup = (c) => {
    const y = sy(c.worldDist);
    if (y < -80 || y > h + 80) return;
    const x = sx(c.lane);
    const color = PICKUP_COLORS[c.kind] || p.c7;
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(7, laneW * 0.3), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.font = 'bold ' + Math.max(9, laneW * 0.42) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.kind === 'coin' ? '$' : c.kind === 'fuel' ? 'F' : c.kind === 'boost' ? '!' : c.kind === 'life' ? '+' : '*', x, y + 1);
    ctx.restore();
  };

  for (const c of snap.pickups || []) drawPickup(c);

  for (const t of snap.traffic || []) {
    const y = sy(t.worldDist);
    if (y < -120 || y > h + 120) continue;
    const x = sx(t.lane);
    const isBlock = t.type === 'block';
    drawCar(ctx, x, y, laneW * 0.62, laneW * 1.15, isBlock ? '#5B6B7B' : '#7C8B99', { tilt: 0 });
  }

  const sorted = snap.players.slice().sort((a, b) => b.distance - a.distance);
  for (const pl of sorted) {
    const y = sy(pl.distance);
    if (y < -200 || y > h + 200) continue;
    const x = sx(pl.lane);
    const isMe = pl.id === state.playerId;
    const color = carColor(pl.id, isMe);
    drawCar(ctx, x, y, laneW * 0.66, laneW * 1.22, color, { tilt: 0 });
    if (pl.invuln) {
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(performance.now() / 90);
      ctx.strokeStyle = '#7DF9FF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, laneW * 0.95, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (pl.finished) {
      ctx.save();
      ctx.fillStyle = '#FFD84D';
      ctx.font = 'bold ' + Math.max(11, laneW * 0.5) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FINISH', x, y - laneW * 1.1);
      ctx.restore();
    }
    ctx.save();
    ctx.font = (isMe ? 'bold ' : '') + '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText(pl.id === state.playerId ? (state.username || 'You') : (state.names.get(pl.id) || 'Racer'), x, y - laneW * 0.85);
    ctx.fillStyle = isMe ? p.accent : p.text;
    ctx.fillText(pl.id === state.playerId ? (state.username || 'You') : (state.names.get(pl.id) || 'Racer'), x, y - laneW * 0.85);
    ctx.restore();
  }

  if (me.boost > 0 && me.speed > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.25, me.boost / 400);
    ctx.fillStyle = p.c3;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

function frame() {
  drawScene();
  state.raf = requestAnimationFrame(frame);
}

function updateHud(snap) {
  const me = snap.players.find((p) => p.id === state.playerId) || snap.players[0];
  if (!me) return;
  els.timer.textContent = fmtTime(snap.t);
  els.position.textContent = 'Position ' + me.position + ' / ' + snap.players.length;
  els.health.textContent = 'HEALTH ' + me.health;
  els.health.classList.toggle('low', me.health <= 1);
  els.speed.textContent = Math.round(me.speed * 3.6) + ' km/h';
}

function renderLeaderboard(snap) {
  const rows = snap.players.slice().sort((a, b) => a.position - b.position);
  els.lbRows.innerHTML = rows.map((p) => {
    const name = state.names.get(p.id) || 'Racer';
    const mine = p.id === state.playerId;
    return '<div class="mp-lb-row' + (mine ? ' me' : '') + (p.finished ? ' finished' : '') + '">' +
      '<span>' + p.position + '.</span>' +
      '<span title="' + escapeHtml(name) + '">' + escapeHtml(name.length > 16 ? name.slice(0, 15) + '…' : name) + '</span>' +
      '<span>' + (p.finished ? 'FIN' : Math.floor(p.distance / 1000) + ' km') + '</span>' +
    '</div>';
  }).join('');
}

socket.on('connect', () => {
  state.connected = true;
  hideOverlay(els.connections);
  const token = sessionStorage.getItem('mp-token');
  const code = sessionStorage.getItem('mp-room');
  if (token && code) {
    socket.emit('player:reconnect', { token }, (res) => {
      if (res && res.ok) {
        state.playerId = res.player.id;
        state.username = res.player.username;
        sessionStorage.setItem('mp-username', res.player.username);
        if (els.username) els.username.value = res.player.username;
        hideOverlay(els.connectionOverlay);
        state.frames = [];
        state.lastSnap = null;
      } else {
        sessionStorage.removeItem('mp-token');
        sessionStorage.removeItem('mp-room');
        state.playerId = null;
        state.token = null;
        state.roomCode = null;
        showError('Could not restore your session. Choose an option to join again.', 6000);
      }
    });
  }
});

let regPromise = null;

function ensureRegistered() {
  if (state.playerId && state.token) return Promise.resolve(true);
  if (regPromise) return regPromise;
  const username = ((els.username && els.username.value) || '').trim().slice(0, 16) || 'Guest';
  regPromise = new Promise((resolve) => {
    socket.emit('player:register', { username }, (res) => {
      if (res && res.ok) {
        state.playerId = res.player.id;
        state.token = res.player.token;
        state.username = res.player.username;
        sessionStorage.setItem('mp-token', res.player.token);
        sessionStorage.setItem('mp-username', res.player.username);
        if (els.username) els.username.value = res.player.username;
        clearError();
        resolve(true);
      } else {
        showError((res && res.error) || 'Could not register. Please retry.');
        resolve(false);
      }
      regPromise = null;
    });
  });
  return regPromise;
}

socket.on('disconnect', () => {
  state.connected = false;
  if (state.playerId) {
    showOverlay(els.connectionOverlay);
    els.connectionOverlay.querySelector('.overlay-subtitle').textContent = 'Connection lost. Attempting to reconnect...';
    if (state.raceActive || state.inCountdown) {
      showOverlay(els.connections);
      els.connections.textContent = 'Reconnecting...';
    }
  }
});

socket.on('connect_error', () => {
  if (state.playerId) showOverlay(els.connectionOverlay);
});

socket.on('room:update', (room) => {
  if (!room || !room.code) return;
  state.roomCode = room.code;
  sessionStorage.setItem('mp-room', room.code);
  (room.players || []).forEach((p) => state.names.set(p.id, p.username));
  if (room.state === 'lobby' || room.state === 'countdown' || room.state === 'racing' || room.state === 'results') {
    if (room.state === 'lobby') renderLobby(room);
    else if (room.state === 'results') renderLobby(room);
    else if (room.state === 'countdown' || room.state === 'racing') {
      hideOverlay(els.lobbyOverlay);
      showOverlay(els.hud);
      showOverlay(els.leaderboard);
      if (room.state === 'countdown') {
        state.raceActive = false;
        state.inCountdown = true;
      } else {
        state.inCountdown = false;
        state.raceActive = true;
      }
    }
  }
});

socket.on('race:countdown', (payload) => {
  state.inCountdown = true;
  state.raceActive = false;
  showCountdown((payload && payload.from) || 3);
});

socket.on('race:started', () => {
  state.inCountdown = false;
  state.raceActive = true;
  clearCountdown();
  hideOverlay(els.countdownOverlay);
  showOverlay(els.hud);
  showOverlay(els.leaderboard);
});

socket.on('race:state', (snap) => {
  if (!snap || !snap.players) return;
  pushFrame(snap);
  updateHud(snap);
  renderLeaderboard(snap);
  if (els.hud) showOverlay(els.hud);
  if (els.leaderboard) showOverlay(els.leaderboard);
  state.raceActive = true;
  state.inCountdown = false;
  hideOverlay(els.lobbyOverlay);
  hideOverlay(els.resultsOverlay);
});

socket.on('race:results', (payload) => {
  resetRaceState();
  renderResults(payload);
});

socket.on('race:event', () => {});

async function createRoom(isPublic) {
  clearError();
  if (!(await ensureRegistered())) return;
  socket.emit('room:create', { public: isPublic, levelId: 1 }, (res) => {
    if (res && res.ok) {
      state.roomCode = res.code;
      sessionStorage.setItem('mp-room', res.code);
      if (els.code) els.code.textContent = res.code;
      if (els.lobbyPanel) els.lobbyPanel.style.display = '';
      if (els.hint) els.hint.textContent = 'Waiting for players... (need at least 2)';
    } else {
      showError((res && res.error) || 'Could not create room.');
    }
  });
}

async function joinByCode() {
  clearError();
  if (!(await ensureRegistered())) return;
  const code = (els.joinCode && els.joinCode.value || '').trim().toUpperCase();
  if (!code) {
    showError('Enter a room code.');
    return;
  }
  socket.emit('room:join', { code }, (res) => {
    if (res && res.ok) {
      state.roomCode = res.code;
      sessionStorage.setItem('mp-room', res.code);
      if (els.code) els.code.textContent = res.code;
      if (els.lobbyPanel) els.lobbyPanel.style.display = '';
      if (els.hint) els.hint.textContent = 'Waiting for players... (need at least 2)';
    } else {
      showError((res && res.error) || 'Could not join room.');
    }
  });
}

async function startMatchmaking() {
  clearError();
  if (!(await ensureRegistered())) return;
  socket.emit('room:matchmaking', {}, (res) => {
    if (res && res.ok) {
      state.roomCode = res.code;
      sessionStorage.setItem('mp-room', res.code);
      if (els.code) els.code.textContent = res.code;
      if (els.lobbyPanel) els.lobbyPanel.style.display = '';
      if (els.hint) els.hint.textContent = 'Waiting for players... (need at least 2)';
    } else {
      showError((res && res.error) || 'Could not matchmake.');
    }
  });
}

async function setReady() {
  if (!(await ensureRegistered())) return;
  const me = state.room && state.room.players.find((p) => p.id === state.playerId);
  if (!me) return;
  clearError();
  socket.emit('room:ready', { ready: !me.ready }, (res) => {
    if (res && res.error) showError(res.error);
  });
}

async function startRace() {
  if (!(await ensureRegistered())) return;
  clearError();
  socket.emit('room:start', {}, (res) => {
    if (res && res.error) showError(res.error);
    else hideOverlay(els.resultsOverlay);
  });
}

async function playAgain() {
  if (!(await ensureRegistered())) return;
  clearError();
  socket.emit('room:play-again', {}, (res) => {
    if (res && res.error) showError(res.error);
    else hideOverlay(els.resultsOverlay);
  });
}

async function returnToLobby() {
  if (!(await ensureRegistered())) return;
  clearError();
  socket.emit('room:return-lobby', {}, (res) => {
    if (res && res.error) showError(res.error);
  });
}

function leaveRoom() {
  socket.emit('room:leave', {});
  state.roomCode = null;
  state.room = null;
  state.raceActive = false;
  state.inCountdown = false;
  state.frames = [];
  state.lastSnap = null;
  sessionStorage.removeItem('mp-room');
  resetRaceState();
  hideOverlay(els.resultsOverlay);
  hideOverlay(els.hud);
  hideOverlay(els.leaderboard);
  hideOverlay(els.connections);
  if (els.lobbyPanel) els.lobbyPanel.style.display = 'none';
  setLobbyMode(false);
  if (els.ready) els.ready.textContent = 'Mark Ready';
  if (els.start) els.start.style.display = 'none';
  if (els.hint) els.hint.textContent = 'Waiting for players... (need at least 2)';
  showOverlay(els.lobbyOverlay);
  if (els.username) els.username.focus();
}

function copyCode() {
  const code = state.roomCode || (els.code && els.code.textContent);
  if (!code || code === '-') return;
  const text = String(code);
  const done = () => {
    const btn = $('mp-copy-code');
    if (btn) {
      const old = btn.textContent;
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.textContent = old; }, 1200);
    }
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => showError('Copy failed. Code: ' + text));
  } else {
    showError('Code: ' + text);
  }
}

function toggleFullscreen() {
  const el = document.documentElement;
  if (!document.fullscreenElement) {
    if (el.requestFullscreen) el.requestFullscreen().catch(() => showError('Fullscreen not available.'));
  } else if (document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
}

function bindUI() {
  $('mp-create-private').addEventListener('click', () => createRoom(false));
  $('mp-create-public').addEventListener('click', () => createRoom(true));
  $('mp-join').addEventListener('click', joinByCode);
  els.joinCode.addEventListener('keydown', (e) => { if (e.key === 'Enter') joinByCode(); });
  $('mp-matchmaking').addEventListener('click', startMatchmaking);
  $('mp-sp-mode').addEventListener('click', () => { window.location.href = '/'; });
  els.ready.addEventListener('click', setReady);
  $('mp-start').addEventListener('click', startRace);
  $('mp-leave').addEventListener('click', leaveRoom);
  $('mp-copy-code').addEventListener('click', copyCode);
  $('mp-play-again').addEventListener('click', playAgain);
  $('mp-results-lobby').addEventListener('click', returnToLobby);
  $('mp-reconnect').addEventListener('click', () => {
    if (socket.connected) {
      socket.emit('player:reconnect', { token: state.token }, (res) => {
        if (res && res.ok) {
          state.playerId = res.player.id;
          state.username = res.player.username;
          hideOverlay(els.connectionOverlay);
          hideOverlay(els.connections);
          state.frames = [];
        } else {
          showError('Reconnect failed: ' + ((res && res.error) || 'unknown error'));
        }
      });
    } else {
      socket.connect();
    }
  });
  $('mp-disconnect').addEventListener('click', () => {
    leaveRoom();
  });
  $('fullscreen-btn').addEventListener('click', toggleFullscreen);
  els.username.addEventListener('keydown', (e) => { if (e.key === 'Enter') { $('mp-create-private').click(); } });
}

setupInputLoop();
bindUI();
requestAnimationFrame(frame);
