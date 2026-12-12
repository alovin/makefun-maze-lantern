// Lantern Cartographer — shell: wires the run, the board, the chart,
// the HUD and the controls together, and walks the cartographer with
// a smooth glide so movement answers the instant a key is pressed.

import { TUNING } from './config.js';
import { createRun, tryStep, tickClock, revealAround, mappedPercent, formatTime } from './world.js';
import { pathBetween, isOpen } from './maze.js';
import { drawBoard, cellFromPoint } from './render.js';
import { drawMinimap } from './minimap.js';
import { createInput } from './input.js';
import { playEvent, setMuted, isMuted } from './audio.js';

const board = document.getElementById('board');
const minimap = document.getElementById('minimap');
const boardCtx = board.getContext('2d');
const minimapCtx = minimap.getContext('2d');
const el = (id) => document.getElementById(id);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);
let level = Number(params.get('level')) || 1;
let totalScore = 0;
let run = createRun(level, seed);
let walkCooldown = 0;
let lastFrame = performance.now();

const input = createInput({
  onWalkTo(cell) {
    if (run.state !== 'playing') return;
    if (!isOpen(run.grid, cell.x, cell.y)) {
      run.message = 'That is solid wall. Click a corridor and you will walk there.';
      return;
    }
    const path = pathBetween(run.grid, run.player, cell);
    if (path.length > 1) {
      run.queue = path.slice(1);
      run.message = 'You set off along the charted way…';
    }
  },
  onAction(action) {
    if (action === 'manual-walk') run.queue = [];
    if (action === 'hint') useHint();
    if (action === 'restart') restartLevel();
    if (action === 'pause') togglePause();
    if (action === 'sound') toggleSound();
    if (action === 'confirm') confirmOverlay();
  },
});

board.addEventListener('click', (event) => {
  input.clickCell(cellFromPoint(board, run, event.clientX, event.clientY));
});
el('btn-hint').addEventListener('click', useHint);
el('btn-restart').addEventListener('click', restartLevel);
el('btn-pause').addEventListener('click', togglePause);
el('btn-sound').addEventListener('click', toggleSound);
el('overlay-btn').addEventListener('click', confirmOverlay);

function useHint() {
  if (run.state !== 'playing') return;
  const target = run.keysHeld < run.keys.length
    ? run.keys.find((k) => !k.taken)
    : run.gate;
  if (!target) return;
  if (run.oil <= TUNING.hintOilCost + 2) {
    run.message = 'The compass would drink the last of the oil. Find a flask first.';
    return;
  }
  run.oil -= TUNING.hintOilCost;
  run.hintPath = pathBetween(run.grid, run.player, target);
  run.hintUntil = performance.now() + TUNING.hintSeconds * 1000;
  run.message = run.keysHeld < run.keys.length
    ? 'The compass needle trembles toward the nearest brass key.'
    : 'The compass needle points true: the golden gate lies that way.';
  playEvent('hint');
}

function restartLevel() {
  seed = Math.floor(Math.random() * 1e9);
  run = createRun(level, seed);
  hideOverlay();
}

function nextLevel() {
  totalScore += run.score;
  level += 1;
  seed = Math.floor(Math.random() * 1e9);
  run = createRun(level, seed);
  run.message = `Level ${level}: a larger maze, a dimmer lamp, ${run.keys.length} brass key(s) to find.`;
  hideOverlay();
}

function togglePause() {
  if (run.state === 'playing') {
    run.state = 'paused';
    showOverlay('Paused', 'The lamp waits with you. The chart so far is safe.', 'Keep walking');
  } else if (run.state === 'paused') {
    run.state = 'playing';
    hideOverlay();
  }
}

function toggleSound() {
  setMuted(!isMuted());
  el('btn-sound').innerHTML = isMuted() ? '🔇 Muted <small>(M)</small>' : '🔊 Sound <small>(M)</small>';
}

function confirmOverlay() {
  if (run.state === 'won') nextLevel();
  else if (run.state === 'dark') restartLevel();
  else if (run.state === 'paused') togglePause();
}

function showOverlay(title, text, button) {
  el('overlay-title').textContent = title;
  el('overlay-text').textContent = text;
  el('overlay-btn').textContent = button;
  el('overlay').hidden = false;
}

function hideOverlay() { el('overlay').hidden = true; }

function announceEnd() {
  if (run.state === 'won') {
    showOverlay(
      '🌟 The gate opens!',
      `Level ${level} charted in ${formatTime(run.seconds)} over ${run.steps} steps, ` +
      `${mappedPercent(run)}% of the maze mapped, ${Math.round(run.oil)} oil to spare. ` +
      `Level score ${run.score}. A deeper maze waits.`,
      `Enter level ${level + 1}`,
    );
  } else if (run.state === 'dark') {
    showOverlay(
      '🕯 The lamp went out',
      `Darkness, ${run.steps} steps in, with ${mappedPercent(run)}% charted. ` +
      'Dead ends drink oil — take the compass hint earlier, or detour for a flask.',
      'Light a new lamp',
    );
  }
}

function stepMovement(dt) {
  walkCooldown -= dt;
  const hurry = input.isHurrying();
  const interval = 1 / (TUNING.walkCellsPerSecond * (hurry ? TUNING.hurryMultiplier : 1));
  if (walkCooldown > 0) return;
  const held = input.heldDirection();
  let moved = false;
  if (held) {
    moved = tryStep(run, held.dx, held.dy, hurry);
    if (moved) playEvent('step');
  } else if (run.queue.length) {
    const next = run.queue[0];
    moved = tryStep(run, next.x - run.player.x, next.y - run.player.y, hurry);
    if (moved) { run.queue.shift(); playEvent('step'); }
    else run.queue = [];
  }
  if (moved || held) walkCooldown = interval;
  for (const event of run.events.splice(0)) {
    playEvent(event);
    if (event === 'win' || event === 'dark') announceEnd();
  }
}

function glidePlayer(dt) {
  const speed = TUNING.walkCellsPerSecond * 1.9;
  const { player } = run;
  for (const axis of ['x', 'y']) {
    const key = axis === 'x' ? 'px' : 'py';
    const delta = player[axis] - player[key];
    const step = Math.sign(delta) * Math.min(Math.abs(delta), speed * dt);
    player[key] += step;
  }
}

function refreshHud() {
  el('hud-level').textContent = run.level;
  el('hud-time').textContent = formatTime(run.seconds);
  el('hud-steps').textContent = run.steps;
  el('hud-keys').textContent = `${run.keysHeld}/${run.keys.length}`;
  el('hud-mapped').textContent = `${mappedPercent(run)}%`;
  el('hud-score').textContent = totalScore + run.score;
  el('hud-oil').textContent = Math.ceil(run.oil);
  el('oil-fill').style.width = `${Math.max(0, (run.oil / run.oilMax) * 100)}%`;
  el('message').textContent = run.message;
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (run.state === 'playing') {
    tickClock(run, dt);
    if (run.state === 'dark') announceEnd();
    stepMovement(dt);
  }
  glidePlayer(dt);
  drawBoard(boardCtx, board, run, now);
  drawMinimap(minimapCtx, minimap, run, now);
  refreshHud();
  requestAnimationFrame(frame);
}

// Screenshot staging: ?shot=cover|chart|gate|win&seed=N places the
// cartographer mid-run in a real, seeded maze, so the maker's
// screenshots show the game itself, honestly rendered.
function stageShot(name) {
  const walk = (target, fraction) => {
    const path = pathBetween(run.grid, run.player, target);
    const upto = Math.max(1, Math.floor(path.length * fraction));
    for (const cell of path.slice(1, upto)) {
      run.player.x = cell.x;
      run.player.y = cell.y;
      run.steps += 1;
      revealAround(run, cell.x, cell.y);
    }
    run.player.px = run.player.x;
    run.player.py = run.player.y;
  };
  if (name === 'cover') {
    walk(run.keys[0], 0.72);
    run.seconds = 83;
    run.oil = run.oilMax * 0.68;
    run.message = 'A brass key glints somewhere ahead — the chart is filling in.';
  } else if (name === 'chart') {
    walk(run.gate, 0.45);
    run.seconds = 147;
    run.oil = run.oilMax * 0.52;
    run.hintPath = pathBetween(run.grid, run.player, run.keys.find((k) => !k.taken) || run.gate);
    run.hintUntil = performance.now() + 60000;
    run.message = 'The compass needle trembles toward the nearest brass key.';
  } else if (name === 'gate') {
    for (const keyItem of run.keys) { keyItem.taken = true; keyItem.found = true; }
    run.keysHeld = run.keys.length;
    walk(run.gate, 0.93);
    run.gateFound = true;
    revealAround(run, run.player.x, run.player.y);
    run.seconds = 214;
    run.oil = run.oilMax * 0.38;
    run.score = 425;
    run.message = 'Every brass key in hand — the golden gate will open now.';
  } else if (name === 'win') {
    for (const keyItem of run.keys) { keyItem.taken = true; keyItem.found = true; }
    run.keysHeld = run.keys.length;
    walk(run.gate, 1);
    run.gateFound = true;
    run.seconds = 226;
    run.oil = run.oilMax * 0.34;
    run.score = 938;
    run.state = 'won';
    announceEnd();
  }
}

if (shot) stageShot(shot);
requestAnimationFrame(frame);
