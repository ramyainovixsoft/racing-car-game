// Level configurations shared by the multiplayer server and client.
// Data must stay identical to the LEVELS array in index.html (single-player).
// Verified by test/single-player-levels.test.js against index.html.

export const LEVELS = [
  {
    id: 1, name: 'Apex Circuit', laneCount: 3, defaultLane: 1, finishDistance: 2000,
    startSpeed: 6, startGameSpeed: 5, startingLives: 3, startBoost: 100,
    initialSpawnDelay: 0.4, initialCollectibleDelay: 2.0,
    trafficSpeed: 1.00, spawnInterval: 0.95, speedIncrease: 0.24, maxTraffic: 7,
    checkpoints: [], laneChangerChance: 0, roadblockChance: 0
  },
  {
    id: 2, name: 'Neon Overpass', laneCount: 4, defaultLane: 2, finishDistance: 15000,
    startSpeed: 7, startGameSpeed: 7, startingLives: 3, startBoost: 100,
    initialSpawnDelay: 0.5, initialCollectibleDelay: 2.0,
    trafficSpeed: 1.18, spawnInterval: 0.78, speedIncrease: 0.30, maxTraffic: 9,
    checkpoints: [1000, 2000], laneChangerChance: 0.35, roadblockChance: 0.18
  },
  {
    id: 3, name: 'Harbor Run', laneCount: 4, defaultLane: 2, finishDistance: 17500,
    startSpeed: 7, startGameSpeed: 7, startingLives: 3, startBoost: 100,
    initialSpawnDelay: 0.5, initialCollectibleDelay: 2.0,
    trafficSpeed: 1.24, spawnInterval: 0.74, speedIncrease: 0.33, maxTraffic: 9,
    checkpoints: [6000, 12000], laneChangerChance: 0.38, roadblockChance: 0.20
  },
  {
    id: 4, name: 'Canyon Rush', laneCount: 3, defaultLane: 1, finishDistance: 20000,
    startSpeed: 7, startGameSpeed: 8, startingLives: 3, startBoost: 100,
    initialSpawnDelay: 0.5, initialCollectibleDelay: 2.0,
    trafficSpeed: 1.30, spawnInterval: 0.70, speedIncrease: 0.36, maxTraffic: 10,
    checkpoints: [6500, 13500], laneChangerChance: 0.42, roadblockChance: 0.22
  },
  {
    id: 5, name: 'Aurora Belt', laneCount: 5, defaultLane: 2, finishDistance: 22500,
    startSpeed: 8, startGameSpeed: 8, startingLives: 3, startBoost: 100,
    initialSpawnDelay: 0.5, initialCollectibleDelay: 2.0,
    trafficSpeed: 1.36, spawnInterval: 0.68, speedIncrease: 0.39, maxTraffic: 11,
    checkpoints: [7500, 15000], laneChangerChance: 0.45, roadblockChance: 0.24
  },
  {
    id: 6, name: 'Dune Storm', laneCount: 4, defaultLane: 2, finishDistance: 25000,
    startSpeed: 8, startGameSpeed: 8, startingLives: 3, startBoost: 100,
    initialSpawnDelay: 0.5, initialCollectibleDelay: 2.0,
    trafficSpeed: 1.42, spawnInterval: 0.65, speedIncrease: 0.42, maxTraffic: 11,
    checkpoints: [8500, 17000], laneChangerChance: 0.47, roadblockChance: 0.25
  },
  {
    id: 7, name: 'Glacier Pass', laneCount: 3, defaultLane: 1, finishDistance: 27500,
    startSpeed: 8, startGameSpeed: 9, startingLives: 3, startBoost: 100,
    initialSpawnDelay: 0.5, initialCollectibleDelay: 2.0,
    trafficSpeed: 1.48, spawnInterval: 0.62, speedIncrease: 0.45, maxTraffic: 12,
    checkpoints: [9000, 18500], laneChangerChance: 0.50, roadblockChance: 0.27
  },
  {
    id: 8, name: 'Solar Flare', laneCount: 5, defaultLane: 2, finishDistance: 30000,
    startSpeed: 8, startGameSpeed: 9, startingLives: 3, startBoost: 100,
    initialSpawnDelay: 0.5, initialCollectibleDelay: 2.0,
    trafficSpeed: 1.54, spawnInterval: 0.60, speedIncrease: 0.48, maxTraffic: 12,
    checkpoints: [10000, 20000], laneChangerChance: 0.52, roadblockChance: 0.28
  },
  {
    id: 9, name: 'Umbra Trail', laneCount: 4, defaultLane: 2, finishDistance: 32500,
    startSpeed: 9, startGameSpeed: 9, startingLives: 3, startBoost: 100,
    initialSpawnDelay: 0.5, initialCollectibleDelay: 2.0,
    trafficSpeed: 1.58, spawnInterval: 0.58, speedIncrease: 0.50, maxTraffic: 12,
    checkpoints: [11000, 22000], laneChangerChance: 0.53, roadblockChance: 0.29
  },
  {
    id: 10, name: 'Zenith Loop', laneCount: 5, defaultLane: 2, finishDistance: 35000,
    startSpeed: 9, startGameSpeed: 10, startingLives: 3, startBoost: 100,
    initialSpawnDelay: 0.5, initialCollectibleDelay: 2.0,
    trafficSpeed: 1.62, spawnInterval: 0.56, speedIncrease: 0.52, maxTraffic: 13,
    checkpoints: [12000, 23500], laneChangerChance: 0.54, roadblockChance: 0.30
  },
  {
    id: 11, name: 'Onyx Ridge', laneCount: 4, defaultLane: 2, finishDistance: 37500,
    startSpeed: 9, startGameSpeed: 10, startingLives: 3, startBoost: 100,
    initialSpawnDelay: 0.5, initialCollectibleDelay: 2.0,
    trafficSpeed: 1.66, spawnInterval: 0.54, speedIncrease: 0.54, maxTraffic: 13,
    checkpoints: [12500, 25000], laneChangerChance: 0.55, roadblockChance: 0.31
  },
  {
    id: 12, name: 'Apex Finale', laneCount: 5, defaultLane: 2, finishDistance: 40000,
    startSpeed: 9, startGameSpeed: 10, startingLives: 3, startBoost: 100,
    initialSpawnDelay: 0.5, initialCollectibleDelay: 2.0,
    trafficSpeed: 1.70, spawnInterval: 0.52, speedIncrease: 0.56, maxTraffic: 13,
    checkpoints: [13500, 27000], laneChangerChance: 0.58, roadblockChance: 0.33
  }
];

export const DIFFICULTY_MULTIPLIERS = {
  easy:   { trafficSpeed: 0.72, spawnInterval: 1.42, speedIncrease: 0.67, maxTraffic: 0.71 },
  normal: { trafficSpeed: 1.00, spawnInterval: 1.00, speedIncrease: 1.00, maxTraffic: 1.00 },
  hard:   { trafficSpeed: 1.28, spawnInterval: 0.72, speedIncrease: 1.42, maxTraffic: 1.29 },
  expert: { trafficSpeed: 1.55, spawnInterval: 0.51, speedIncrease: 1.88, maxTraffic: 1.57 }
};

export function getLevel(levelId) {
  for (let i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === levelId) return LEVELS[i];
  return LEVELS[0];
}
