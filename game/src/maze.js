// Maze generation: a recursive-backtracker labyrinth, lightly braided
// with loops so a wrong turn can still be recovered, plus breadth-first
// distances used to place the gate, keys and supplies far from the start.

import { rngInt, shuffle } from './rng.js';

export const DIRS = [
  { dx: 0, dy: -1, name: 'north' },
  { dx: 1, dy: 0, name: 'east' },
  { dx: 0, dy: 1, name: 'south' },
  { dx: -1, dy: 0, name: 'west' },
];

export function generateMaze(rng, cols, rows, braid) {
  // Odd dimensions: corridors live on odd coordinates, walls between.
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(1));
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = 0;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ x: cell.x + d.dx * 2, y: cell.y + d.dy * 2, d }))
      .filter((n) => n.x > 0 && n.y > 0 && n.x < cols - 1 && n.y < rows - 1 && grid[n.y][n.x] === 1);
    if (!options.length) { stack.pop(); continue; }
    const next = options[rngInt(rng, options.length)];
    grid[cell.y + next.d.dy][cell.x + next.d.dx] = 0;
    grid[next.y][next.x] = 0;
    stack.push({ x: next.x, y: next.y });
  }
  // Braid: knock through a few walls to make loops worth choosing between.
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[y][x] !== 1) continue;
      const horizontal = grid[y][x - 1] === 0 && grid[y][x + 1] === 0;
      const vertical = grid[y - 1][x] === 0 && grid[y + 1][x] === 0;
      if ((horizontal || vertical) && rng() < braid) grid[y][x] = 0;
    }
  }
  return grid;
}

export function isOpen(grid, x, y) {
  return y >= 0 && y < grid.length && x >= 0 && x < grid[0].length && grid[y][x] === 0;
}

export function openCells(grid) {
  const cells = [];
  for (let y = 0; y < grid.length; y++)
    for (let x = 0; x < grid[0].length; x++)
      if (grid[y][x] === 0) cells.push({ x, y });
  return cells;
}

// Breadth-first distances (and parents) from a start cell over corridors.
export function floodFrom(grid, start) {
  const key = (x, y) => y * grid[0].length + x;
  const dist = new Map([[key(start.x, start.y), 0]]);
  const parent = new Map();
  const queue = [{ x: start.x, y: start.y }];
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    const d = dist.get(key(cell.x, cell.y));
    for (const dir of DIRS) {
      const nx = cell.x + dir.dx, ny = cell.y + dir.dy;
      if (!isOpen(grid, nx, ny) || dist.has(key(nx, ny))) continue;
      dist.set(key(nx, ny), d + 1);
      parent.set(key(nx, ny), cell);
      queue.push({ x: nx, y: ny });
    }
  }
  return { dist, parent, key };
}

export function pathBetween(grid, from, to) {
  const { parent, key } = floodFrom(grid, from);
  if (!parent.has(key(to.x, to.y)) && !(from.x === to.x && from.y === to.y)) return [];
  const path = [{ x: to.x, y: to.y }];
  let cell = to;
  while (!(cell.x === from.x && cell.y === from.y)) {
    cell = parent.get(key(cell.x, cell.y));
    if (!cell) return [];
    path.push({ x: cell.x, y: cell.y });
  }
  return path.reverse();
}

// Pick spread-out corridor cells at least `minDist` steps from the start,
// preferring dead ends (where a key rewards the detour).
export function placeSpread(rng, grid, start, count, minDist, taken) {
  const { dist, key } = floodFrom(grid, start);
  const candidates = openCells(grid).filter((c) => {
    const d = dist.get(key(c.x, c.y));
    return d !== undefined && d >= minDist && !taken.has(key(c.x, c.y));
  });
  const deadEnds = candidates.filter((c) =>
    DIRS.filter((dir) => isOpen(grid, c.x + dir.dx, c.y + dir.dy)).length === 1);
  shuffle(rng, deadEnds);
  shuffle(rng, candidates);
  const chosen = [];
  for (const pool of [deadEnds, candidates]) {
    for (const cell of pool) {
      if (chosen.length >= count) break;
      if (taken.has(key(cell.x, cell.y))) continue;
      if (chosen.some((c) => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) < 5)) continue;
      chosen.push(cell);
      taken.add(key(cell.x, cell.y));
    }
  }
  return chosen;
}
