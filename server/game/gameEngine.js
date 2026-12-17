import { RaceSim } from '../../shared/sim.js';

const TICK_HZ = 30;
const BROADCAST_HZ = 20;
const COUNTDOWN_SECONDS = 3;
const RACE_TIMEOUT_MS = 10 * 60 * 1000;
const RECONNECT_GRACE_MS = 15 * 1000;

export class GameEngine {
  constructor(room, onSnapshot, emitEvents) {
    this.room = room;
    this.onSnapshot = onSnapshot;
    this.emitEvents = emitEvents;
    this.sim = new RaceSim(room.levelId, room.difficulty, Array.from(room.players.values()).map((p) => p.id));
    this.inputs = {};
    this.timer = null;
    this.countdownLeft = 0;
    this.state = 'countdown';
    this.startedAt = 0;
    this.lastBroadcast = 0;
    this.acc = 0;
  }

  start() {
    this.state = 'countdown';
    this.countdownLeft = COUNTDOWN_SECONDS;
    this.startedAt = Date.now();
    this.inputs = {};
    for (const p of this.room.players.values()) this.inputs[p.id] = { steer: 0, up: false, down: false, boost: false };
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), 1000 / TICK_HZ);
  }

  gameSpeed() {
    return this.sim.gameSpeed();
  }

  tick() {
    if (this.state === 'countdown') {
      this.countdownLeft -= 1 / TICK_HZ;
      if (this.countdownLeft <= 0) {
        this.state = 'racing';
        this.startedAt = Date.now();
        this.emitEvents('race:started', {});
      }
      return;
    }
    if (this.state !== 'racing') return;

    const now = Date.now();
    if (now - this.startedAt > RACE_TIMEOUT_MS) {
      this.finish('timeout');
      return;
    }

    const dt = 1 / TICK_HZ;
    const events = this.sim.tick(dt, this.inputs);
    for (const e of events) this.emitEvents('race:event', e);

    this.acc += dt;
    if (this.acc >= 1 / BROADCAST_HZ) {
      this.acc = 0;
      this.onSnapshot(this.sim.snapshot());
    }

    if (this.sim.finishedIds.size >= this.sim.players.size) {
      this.finish('finished');
    }
  }

  finish(reason) {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.state = 'results';
    const rankings = this.sim.positions().map((p, i) => {
      const full = this.sim.players.get(p.id);
      return {
        id: p.id,
        position: i + 1,
        finished: !!full && full.finished,
        finishTime: full ? full.finishTime : null,
        distance: full ? Math.floor(full.distance) : 0,
        score: full ? Math.floor(full.score) : 0
      };
    });
    this.emitEvents('race:results', { reason, rankings, elapsed: this.sim.elapsed });
  }

  applyInput(playerId, input) {
    if (this.state !== 'racing') return;
    if (!this.inputs[playerId]) this.inputs[playerId] = { steer: 0, up: false, down: false, boost: false };
    const s = Math.max(-1, Math.min(1, Number(input.steer) || 0));
    this.inputs[playerId] = {
      steer: s,
      up: !!input.up,
      down: !!input.down,
      boost: !!input.boost
    };
  }

  removePlayer(playerId) {
    this.sim.removePlayer(playerId);
    delete this.inputs[playerId];
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
