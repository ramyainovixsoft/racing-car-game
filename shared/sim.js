'use strict';

/**
 * Authoritative race simulation (no DOM, no network).
 * The Node server runs this; the multiplayer client predicts its own car with the
 * same kinematics and renders interpolated server state.
 *
 * World space: distance in metres along the road. A player advances by
 * (speed*26 + gameSpeed*12) * 0.18 metres per second, matching the single-player
 * engine's scroll-to-distance conversion. Traffic and pickups live at world
 * distances and approach/are approached by players.
 */

import { getLevel, DIFFICULTY_MULTIPLIERS } from './levels.js';

const LANE_CHANGE_RATE = 7;          // lanes per second
const CAR_HALF_LEN = 2.6;            // metres
const COLLISION_GAP = CAR_HALF_LEN + 2.2;
const PICKUP_CATCH = 14;             // metres
const MAX_HEALTH = 5;
const START_HEALTH = 3;
const INVULN_HIT = 1.35;
const INVULN_RESPAWN = 2.5;

const PICKUP_WEIGHTS = [
  { kind: 'coin', roll: 0.18, label: '+1 COIN', color: 'c7', pts: 10 },
  { kind: 'fuel', roll: 0.38, label: '+500 FUEL', color: 'info', pts: 500 },
  { kind: 'boost', roll: 0.56, label: '+35% BOOST', color: 'warning', pts: 300 },
  { kind: 'score', roll: 0.68, label: '+250 STAR', color: 'accent', pts: 250 },
  { kind: 'bonus', roll: 0.76, label: '+1000 BONUS', color: 'c3', pts: 1000 },
  { kind: 'mystery', roll: 0.84, label: 'MYSTERY BOX', color: 'c6', pts: 0 },
  { kind: 'key', roll: 0.92, label: '+1 KEY', color: 'c10', pts: 0 },
  { kind: 'life', roll: 1.0, label: '+1 HEALTH', color: 'success', pts: 800 }
];

function pickType(rand) {
  const r = rand || Math.random;
  for (const t of PICKUP_WEIGHTS) if (r() < t.roll) return t;
  return PICKUP_WEIGHTS[PICKUP_WEIGHTS.length - 1];
}

class RaceSim {
  constructor(levelId, difficulty, playerIds, rand) {
    this.level = getLevel(levelId);
    this.difficulty = difficulty || 'normal';
    this.multiplier = DIFFICULTY_MULTIPLIERS[this.difficulty] || DIFFICULTY_MULTIPLIERS.normal;
    this.rand = rand || Math.random;
    this.playerIds = playerIds || [];
    this.players = new Map();
    this.traffic = [];
    this.pickups = [];
    this.elapsed = 0;
    this.spawnTimer = 0.5;
    this.collectibleTimer = 2.0;
    this.finishedIds = new Set();
    this.playerIds.forEach((id) => this.addPlayer(id));
    this.gameSpeedValue = this.level.startGameSpeed || 5;
  }

  addPlayer(id) {
    if (this.players.has(id)) return this.players.get(id);
    const lane = Math.min(this.level.defaultLane, this.level.laneCount - 1);
    const p = {
      id,
      lane,
      x: lane + 0.5,
      distance: 0,
      speed: this.level.startSpeed,
      maxSpeed: this.level.startSpeed,
      boost: this.level.startBoost || 100,
      health: this.level.startingLives || START_HEALTH,
      invuln: 0,
      finished: false,
      finishTime: null,
      score: 0,
      runCoins: 0,
      runKeys: 0,
      checkpointsHit: new Set(),
      tilt: 0
    };
    this.players.set(id, p);
    return p;
  }

  removePlayer(id) {
    this.players.delete(id);
    this.finishedIds.delete(id);
  }

  tuning() {
    return {
      trafficSpeed: this.level.trafficSpeed * this.multiplier.trafficSpeed,
      spawnInterval: this.level.spawnInterval * this.multiplier.spawnInterval,
      speedIncrease: this.level.speedIncrease * this.multiplier.speedIncrease,
      maxTraffic: Math.max(1, Math.round(this.level.maxTraffic * this.multiplier.maxTraffic))
    };
  }

  furthestDistance() {
    let max = 0;
    for (const p of this.players.values()) if (p.distance > max) max = p.distance;
    return max;
  }

  spawnTraffic() {
    const diff = this.tuning();
    if (this.traffic.length >= diff.maxTraffic) return;
    const lane = Math.floor(this.rand() * this.level.laneCount);
    // never fill every lane near the leader
    let nearTop = 0;
    for (const t of this.traffic) {
      if (t.worldDist - this.furthestDistance() < 200) {
        if (t.lane === lane) return;
        nearTop++;
      }
    }
    if (nearTop >= this.level.laneCount - 1) return;

    const isBlock = this.rand() < (this.level.roadblockChance || 0);
    const t = {
      id: 't' + this.traffic.length + '_' + Math.floor(this.rand() * 1e9),
      lane,
      worldDist: this.furthestDistance() + 150 + this.rand() * 450,
      speedMult: 0.72 + this.rand() * 0.42,
      type: isBlock ? 'block' : 'car',
      laneChangeState: 0,
      targetLane: lane,
      telegraphTimer: 0,
      moveTimer: 0,
      laneChangeTimer: this.rand() < (this.level.laneChangerChance || 0) ? 1 + this.rand() * 2 : 0,
      passedBy: new Set()
    };
    this.traffic.push(t);
  }

  spawnPickup() {
    if (this.pickups.length >= 6) return;
    const lane = Math.floor(this.rand() * this.level.laneCount);
    this.pickups.push({
      id: 'p' + this.pickups.length + '_' + Math.floor(this.rand() * 1e9),
      lane,
      worldDist: this.furthestDistance() + 60 + this.rand() * 250,
      type: pickType(this.rand),
      phase: this.rand() * Math.PI * 2
    });
  }

  updateLaneChanger(t, dt) {
    if (t.laneChangeState === 1) {
      t.telegraphTimer -= dt;
      if (t.telegraphTimer <= 0) {
        t.laneChangeState = 2;
        t.moveTimer = 0.55;
        t.lane = t.targetLane;
      }
      return;
    }
    if (t.laneChangeState === 2) {
      t.moveTimer -= dt;
      if (t.moveTimer <= 0) {
        t.laneChangeState = 0;
        t.laneChangeTimer = 2 + this.rand() * 2.5;
      }
      return;
    }
    if (!t.laneChangeTimer) return;
    t.laneChangeTimer -= dt;
    if (t.laneChangeTimer > 0) return;

    let dir = this.rand() < 0.5 ? -1 : 1;
    let target = t.lane + dir;
    if (target < 0 || target >= this.level.laneCount) target = t.lane - dir;
    let clear = target >= 0 && target < this.level.laneCount;
    if (clear) {
      for (const other of this.traffic) {
        if (other !== t && other.lane === target && Math.abs(other.worldDist - t.worldDist) < 12) {
          clear = false;
          break;
        }
      }
    }
    if (!clear) {
      t.laneChangeTimer = 0.8 + this.rand();
      return;
    }
    t.targetLane = target;
    t.laneChangeState = 1;
    t.telegraphTimer = 0.45;
  }

  applyPickup(p, type, events) {
    p.score += type.pts;
    switch (type.kind) {
      case 'coin': p.runCoins++; break;
      case 'boost': p.boost = Math.min(100, p.boost + 35); break;
      case 'life': p.health = Math.min(MAX_HEALTH, p.health + 1); break;
      case 'key':
        p.runKeys++;
        if (p.runKeys >= 3) {
          p.runKeys = 0;
          if (p.health < MAX_HEALTH) p.health = Math.min(MAX_HEALTH, p.health + 1);
          else p.score += 1500;
        }
        break;
      case 'mystery': {
        const r = this.rand();
        if (r < 0.30) p.score += 1000;
        else if (r < 0.50) p.boost = Math.min(100, p.boost + 50);
        else if (r < 0.65) p.runCoins += 5;
        else if (r < 0.80) {
          p.runKeys++;
          if (p.runKeys >= 3) {
            p.runKeys = 0;
            if (p.health < MAX_HEALTH) p.health = Math.min(MAX_HEALTH, p.health + 1);
            else p.score += 1500;
          }
        } else if (p.health < MAX_HEALTH) p.health = Math.min(MAX_HEALTH, p.health + 1);
        else p.score += 1500;
        break;
      }
      default: break;
    }
    events.push({ type: 'pickup', playerId: p.id, kind: type.kind, label: type.label });
  }

  tick(dt, inputs) {
    this.elapsed += dt;
    const diff = this.tuning();
    const events = [];

    // advance traffic (approaches players in world space)
    const stale = [];
    for (const t of this.traffic) {
      if (t.type === 'car') this.updateLaneChanger(t, dt);
      const approach = ((this._lastScroll || 0) * 0.65 + 110 * diff.trafficSpeed * t.speedMult) * 0.18;
      t.worldDist -= approach * dt;
      if (t.worldDist < -100) stale.push(t);
    }
    if (stale.length) this.traffic = this.traffic.filter((t) => !stale.includes(t));

    // players
    let maxScroll = 0;
    for (const p of this.players.values()) {
      if (p.finished) continue;
      const input = inputs[p.id] || { steer: 0, up: false, down: false, boost: false };

      // steering
      if (input.steer) p.lane += input.steer * LANE_CHANGE_RATE * dt;
      p.lane = Math.max(0, Math.min(this.level.laneCount - 1, p.lane));
      p.x = p.lane + 0.5;

      // speed
      const boosting = input.boost && p.boost > 0;
      if (input.up) p.speed += (boosting ? 18 : 9) * dt;
      else if (input.down) p.speed -= 22 * dt;
      else p.speed += (7 - p.speed) * 0.45 * dt;

      if (boosting) p.boost = Math.max(0, p.boost - 28 * dt);
      else p.boost = Math.min(100, p.boost + 11 * dt);

      const maxBase = 16 + this.gameSpeed() * 0.45;
      const cap = boosting ? maxBase * 1.55 : maxBase;
      p.speed = Math.max(2.5, Math.min(cap, p.speed));
      if (p.speed > p.maxSpeed) p.maxSpeed = p.speed;

      this.gameSpeedValue = Math.min(24, (this.gameSpeedValue || 5) + diff.speedIncrease * dt);

      const scroll = (p.speed * 26 + this.gameSpeedValue * 12) * dt;
      maxScroll = Math.max(maxScroll, scroll);
      p.distance += scroll * 0.18;
      p.score += scroll * 0.25;
      p.tilt *= Math.pow(0.05, dt);
      if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);

      // checkpoints
      for (const cp of this.level.checkpoints) {
        if (!p.checkpointsHit.has(cp) && p.distance >= cp) {
          p.checkpointsHit.add(cp);
          p.score += 500;
          p.boost = Math.min(100, p.boost + 25);
          events.push({ type: 'checkpoint', playerId: p.id, distance: cp });
        }
      }

      // finish
      if (p.distance >= this.level.finishDistance && !p.finished) {
        p.finished = true;
        p.finishTime = this.elapsed;
        this.finishedIds.add(p.id);
        events.push({ type: 'finish', playerId: p.id, time: p.finishTime });
      }
    }
    this._lastScroll = maxScroll;

    // respawns at 0 health
    for (const p of this.players.values()) {
      if (p.finished || p.health > 0 || p.invuln > 0) continue;
      p.health = START_HEALTH;
      p.distance = p.checkpointsHit.size ? this.lastCheckpointOrZero(p) : 0;
      p.speed = 6;
      p.invuln = INVULN_RESPAWN;
      events.push({ type: 'respawn', playerId: p.id });
    }

    // traffic respawn/cleanup + spawning
    for (const t of this.traffic) {
      for (const p of this.players.values()) {
        if (p.finished) continue;
        if (t.worldDist < p.distance - 60) t.passedBy.add(p.id);
      }
    }
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTraffic();
      this.spawnTimer = diff.spawnInterval * (0.75 + this.rand() * 0.5);
    }
    this.collectibleTimer -= dt;
    if (this.collectibleTimer <= 0) {
      this.spawnPickup();
      this.collectibleTimer = 2.8 + this.rand() * 2.5;
    }

    // collisions + pickups (per player)
    for (const p of this.players.values()) {
      if (p.finished) continue;
      for (const t of this.traffic) {
        if (t.type !== 'car' && t.type !== 'block') continue;
        if (Math.abs(t.lane - p.lane) > 0.6) continue;
        if (Math.abs(t.worldDist - p.distance) > COLLISION_GAP) continue;
        if (p.invuln > 0) continue;
        p.health--;
        p.invuln = INVULN_HIT;
        p.speed = Math.max(3, p.speed * 0.55);
        events.push({ type: 'crash', playerId: p.id, health: p.health });
        if (p.health <= 0) {
          p.health = 0;
          events.push({ type: 'exhausted', playerId: p.id });
        }
        break;
      }

      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const c = this.pickups[i];
        if (Math.abs(c.lane - p.lane) > 0.6) continue;
        if (Math.abs(c.worldDist - p.distance) > PICKUP_CATCH) continue;
        this.applyPickup(p, c.type, events);
        this.pickups.splice(i, 1);
        events.push({ type: 'pickup-collect', playerId: p.id, kind: c.type.kind });
      }
    }

    // prune pickups far behind everyone
    const minDist = Math.min(...Array.from(this.players.values()).map((p) => p.distance), 0);
    this.pickups = this.pickups.filter((c) => c.worldDist > minDist - 100);

    return events;
  }

  lastCheckpointOrZero(p) {
    let best = 0;
    for (const cp of this.level.checkpoints) if (p.checkpointsHit.has(cp) && cp > best) best = cp;
    return best;
  }

  gameSpeed() {
    return this.gameSpeedValue || 5;
  }

  positions() {
    const finished = [];
    const running = [];
    for (const p of this.players.values()) (p.finished ? finished : running).push(p);
    finished.sort((a, b) => a.finishTime - b.finishTime);
    running.sort((a, b) => b.distance - a.distance);
    const order = finished.concat(running);
    return order.map((p, i) => ({ id: p.id, position: i + 1 }));
  }

  snapshot() {
    const positions = this.positions();
    const posMap = new Map(positions.map((x) => [x.id, x.position]));
    return {
      t: this.elapsed,
      level: this.level.id,
      players: Array.from(this.players.values()).map((p) => ({
        id: p.id,
        lane: p.lane,
        x: p.x,
        distance: p.distance,
        speed: p.speed,
        boost: p.boost,
        health: p.health,
        invuln: p.invuln > 0,
        finished: p.finished,
        finishTime: p.finishTime,
        score: Math.floor(p.score),
        position: posMap.get(p.id) || 0
      })),
      traffic: this.traffic.map((t) => ({ lane: t.lane, x: t.lane + 0.5, worldDist: t.worldDist, type: t.type })),
      pickups: this.pickups.map((c) => ({ lane: c.lane, worldDist: c.worldDist, kind: c.type.kind }))
    };
  }
}

export { RaceSim, PICKUP_WEIGHTS, COLLISION_GAP, PICKUP_CATCH, MAX_HEALTH, START_HEALTH };
