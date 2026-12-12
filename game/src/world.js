// The run itself: one level's maze, gate, keys and supplies, the
// cartographer's position and lamp, and what has been charted so far.

import { levelShape, TUNING } from './config.js';
import { generateMaze, floodFrom, placeSpread, isOpen, openCells } from './maze.js';
import { makeRng } from './rng.js';

export function createRun(level, seed) {
  const shape = levelShape(level);
  const rng = makeRng(seed * 7919 + level * 104729);
  const grid = generateMaze(rng, shape.cols, shape.rows, shape.braid);
  const start = { x: 1, y: 1 };
  const { dist, key } = floodFrom(grid, start);

  // The golden gate sits at the far end of the longest walk from the start.
  let gate = start, farthest = -1;
  for (const cell of openCells(grid)) {
    const d = dist.get(key(cell.x, cell.y)) ?? 0;
    if (d > farthest) { farthest = d; gate = cell; }
  }

  const taken = new Set([key(start.x, start.y), key(gate.x, gate.y)]);
  const keys = placeSpread(rng, grid, start, shape.keys, Math.floor(farthest * 0.35), taken)
    .map((c) => ({ ...c, taken: false, found: false }));
  const flasks = placeSpread(rng, grid, start, shape.flasks, 6, taken)
    .map((c) => ({ ...c, taken: false, found: false }));
  const torches = placeSpread(rng, grid, start, shape.torches, 5, taken)
    .map((c) => ({ ...c, taken: false, found: false }));

  const run = {
    level, seed, shape, grid, start, gate, keys, flasks, torches,
    gateFound: false,
    player: { x: start.x, y: start.y, px: start.x, py: start.y, facing: 1 },
    queue: [],               // cells still to walk (click-to-walk / held key)
    explored: new Set(),     // charted cells, for the map that fills in
    steps: 0,
    seconds: 0,
    oil: shape.oil,
    oilMax: shape.oil,
    keysHeld: 0,
    score: 0,
    state: 'playing',        // playing | paused | won | dark
    hintPath: [],
    hintUntil: 0,
    message: 'The lamp is lit. Chart your way to the golden gate.',
    events: [],              // sounds / flashes for the shell to play
    corridorTotal: openCells(grid).length,
  };
  revealAround(run, start.x, start.y);
  return run;
}

// Lantern light charts nearby corridors; the minimap keeps them forever.
export function revealAround(run, cx, cy) {
  const radius = Math.ceil(run.shape.sight);
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (!isOpen(run.grid, x, y)) continue;
      const d = Math.hypot(x - cx, y - cy);
      if (d > run.shape.sight) continue;
      run.explored.add(y * run.shape.cols + x);
    }
  }
  const near = (item) => Math.hypot(item.x - cx, item.y - cy) <= run.shape.sight;
  for (const item of [...run.keys, ...run.flasks, ...run.torches]) {
    if (near(item)) item.found = true;
  }
  if (near(run.gate)) run.gateFound = true;
}

export function mappedPercent(run) {
  return Math.round((run.explored.size / run.corridorTotal) * 100);
}

export function tryStep(run, dx, dy, hurry) {
  const { player } = run;
  const nx = player.x + dx, ny = player.y + dy;
  if (!isOpen(run.grid, nx, ny)) {
    run.events.push('bump');
    return false;
  }
  player.x = nx;
  player.y = ny;
  if (dx !== 0) player.facing = dx;
  run.steps += 1;
  run.oil -= hurry ? TUNING.hurryOilPerStep : TUNING.oilPerStep;
  revealAround(run, nx, ny);
  collectAt(run, nx, ny);
  return true;
}

function collectAt(run, x, y) {
  for (const item of run.keys) {
    if (!item.taken && item.x === x && item.y === y) {
      item.taken = true;
      run.keysHeld += 1;
      run.score += TUNING.keyScore;
      run.events.push('key');
      run.message = run.keysHeld >= run.keys.length
        ? 'Every brass key in hand — the golden gate will open now.'
        : `A brass key! ${run.keysHeld} of ${run.keys.length}. The gate still holds.`;
    }
  }
  for (const item of run.flasks) {
    if (!item.taken && item.x === x && item.y === y) {
      item.taken = true;
      run.oil = Math.min(run.oilMax, run.oil + TUNING.flaskOil);
      run.score += TUNING.flaskScore;
      run.events.push('flask');
      run.message = 'An oil flask. The lamp steadies and brightens.';
    }
  }
  for (const item of run.torches) {
    if (!item.taken && item.x === x && item.y === y) {
      item.taken = true;
      run.oil = Math.min(run.oilMax, run.oil + TUNING.torchOil);
      run.events.push('torch');
      run.message = 'You trim the lamp at a wall torch. A little more light.';
    }
  }
  if (x === run.gate.x && y === run.gate.y) {
    if (run.keysHeld >= run.keys.length) {
      run.state = 'won';
      run.score += TUNING.gateScore
        + mappedPercent(run) * TUNING.mappedScorePerPercent
        + Math.round(run.oil);
      run.events.push('win');
    } else {
      run.events.push('locked');
      run.message = `The golden gate is locked. It wants ${run.keys.length - run.keysHeld} more brass key(s).`;
    }
  }
}

export function tickClock(run, dt) {
  if (run.state !== 'playing') return;
  run.seconds += dt;
  run.oil -= TUNING.oilPerSecond * dt;
  if (run.oil <= 0) {
    run.oil = 0;
    run.state = 'dark';
    run.events.push('dark');
  }
}

export function formatTime(seconds) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
