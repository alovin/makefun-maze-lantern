// Drawing the maze: ink-dark walls, parchment corridors lit by the
// lantern, charted passages kept dim, and the golden gate glowing so
// the way out is always worth finding.

const COLORS = {
  void: '#070c18',
  wall: '#22345c',
  wallTop: '#2e4476',
  wallEdge: '#101c36',
  floorLit: '#f0dcb2',
  floorSeen: '#5d6f9c',
  floorDark: '#131f3a',
  gold: '#f2b63c',
  goldBright: '#ffe08a',
  teal: '#37d0c4',
  red: '#e4572e',
  green: '#7ee08a',
};

export function boardGeometry(canvas, run) {
  const pad = 18;
  const cell = Math.min(
    (canvas.width - pad * 2) / run.shape.cols,
    (canvas.height - pad * 2) / run.shape.rows,
  );
  return {
    cell,
    ox: (canvas.width - cell * run.shape.cols) / 2,
    oy: (canvas.height - cell * run.shape.rows) / 2,
  };
}

export function cellFromPoint(canvas, run, px, py) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const { cell, ox, oy } = boardGeometry(canvas, run);
  return {
    x: Math.floor(((px - rect.left) * scaleX - ox) / cell),
    y: Math.floor(((py - rect.top) * scaleY - oy) / cell),
  };
}

export function drawBoard(ctx, canvas, run, now) {
  const { cell, ox, oy } = boardGeometry(canvas, run);
  const { player } = run;
  ctx.fillStyle = COLORS.void;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < run.shape.rows; y++) {
    for (let x = 0; x < run.shape.cols; x++) {
      const px = ox + x * cell, py = oy + y * cell;
      const distToPlayer = Math.hypot(x - player.px, y - player.py);
      const lit = distToPlayer <= run.shape.sight;
      const charted = run.explored.has(y * run.shape.cols + x);
      if (run.grid[y][x] === 1) {
        if (lit || charted || nearCharted(run, x, y)) drawWall(ctx, px, py, cell, lit);
        continue;
      }
      ctx.fillStyle = lit ? COLORS.floorLit : charted ? COLORS.floorSeen : COLORS.floorDark;
      ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
      if (lit) { // faint parchment grain on lit stone
        ctx.fillStyle = 'rgba(146,110,52,.16)';
        if ((x * 31 + y * 17) % 5 === 0) ctx.fillRect(px + cell * 0.2, py + cell * 0.6, cell * 0.28, 2);
        if ((x * 13 + y * 29) % 7 === 0) ctx.fillRect(px + cell * 0.62, py + cell * 0.24, cell * 0.2, 2);
      }
    }
  }

  drawHintPath(ctx, run, cell, ox, oy, now);
  drawGate(ctx, run, cell, ox, oy, now);
  for (const item of run.flasks) if (!item.taken && item.found) drawFlask(ctx, item, cell, ox, oy);
  for (const item of run.torches) if (!item.taken && item.found) drawTorch(ctx, item, cell, ox, oy, now);
  for (const item of run.keys) if (!item.taken && item.found) drawKey(ctx, item, cell, ox, oy, now);
  drawStartMark(ctx, run, cell, ox, oy);
  drawLanternGlow(ctx, run, cell, ox, oy, now);
  drawPlayer(ctx, run, cell, ox, oy, now);
  drawVignette(ctx, canvas, run, cell, ox, oy);
}

function nearCharted(run, x, y) {
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++)
      if (run.explored.has((y + dy) * run.shape.cols + (x + dx))) return true;
  return false;
}

function drawWall(ctx, px, py, cell, lit) {
  ctx.fillStyle = lit ? COLORS.wallTop : COLORS.wall;
  ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
  ctx.fillStyle = lit ? 'rgba(255,224,138,.20)' : 'rgba(255,255,255,.05)';
  ctx.fillRect(px, py, cell + 0.5, Math.max(2, cell * 0.16));
  ctx.strokeStyle = COLORS.wallEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, cell, cell);
}

function drawHintPath(ctx, run, cell, ox, oy, now) {
  if (!run.hintPath.length || now > run.hintUntil) return;
  const pulse = 0.55 + 0.35 * Math.sin(now / 160);
  ctx.fillStyle = `rgba(55,208,196,${pulse})`;
  for (const step of run.hintPath.slice(1)) {
    ctx.beginPath();
    ctx.arc(ox + (step.x + 0.5) * cell, oy + (step.y + 0.5) * cell, cell * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGate(ctx, run, cell, ox, oy, now) {
  if (!run.gateFound) return;
  const px = ox + run.gate.x * cell, py = oy + run.gate.y * cell;
  const unlocked = run.keysHeld >= run.keys.length;
  const glow = ctx.createRadialGradient(
    px + cell / 2, py + cell / 2, 2, px + cell / 2, py + cell / 2, cell * 2.1);
  glow.addColorStop(0, unlocked ? 'rgba(255,224,138,.85)' : 'rgba(242,182,60,.55)');
  glow.addColorStop(1, 'rgba(242,182,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - cell * 2, py - cell * 2, cell * 5, cell * 5);
  // Arched golden door with bars, and a sign so the exit reads at a glance.
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.moveTo(px + cell * 0.14, py + cell * 0.96);
  ctx.lineTo(px + cell * 0.14, py + cell * 0.38);
  ctx.arc(px + cell / 2, py + cell * 0.38, cell * 0.36, Math.PI, 0);
  ctx.lineTo(px + cell * 0.86, py + cell * 0.96);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7a4d00';
  ctx.lineWidth = Math.max(1.5, cell * 0.06);
  for (const fx of [0.32, 0.5, 0.68]) {
    ctx.beginPath();
    ctx.moveTo(px + cell * fx, py + cell * 0.16);
    ctx.lineTo(px + cell * fx, py + cell * 0.96);
    ctx.stroke();
  }
  // A hanging sign above the arch, readable even shrunk to a thumbnail.
  ctx.fillStyle = '#231600';
  const signW = cell * 1.5, signH = cell * 0.52;
  ctx.beginPath();
  ctx.roundRect(px + cell / 2 - signW / 2, py - signH * 0.72, signW, signH, signH * 0.3);
  ctx.fill();
  ctx.strokeStyle = COLORS.goldBright;
  ctx.lineWidth = Math.max(1.5, cell * 0.05);
  ctx.stroke();
  ctx.fillStyle = COLORS.goldBright;
  ctx.font = `bold ${Math.max(10, cell * 0.38)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText(unlocked ? '★ EXIT ★' : '🔒 EXIT', px + cell / 2, py - signH * 0.72 + signH * 0.72);
  if (unlocked) { // light spilling out, breathing gently
    ctx.fillStyle = `rgba(255,240,190,${0.25 + 0.15 * Math.sin(now / 300)})`;
    ctx.fillRect(px + cell * 0.2, py + cell * 0.8, cell * 0.6, cell * 0.16);
  }
}

function drawKey(ctx, item, cell, ox, oy, now) {
  const cx = ox + (item.x + 0.5) * cell;
  const cy = oy + (item.y + 0.5) * cell + Math.sin(now / 280 + item.x) * cell * 0.05;
  ctx.strokeStyle = '#b97e00';
  ctx.fillStyle = COLORS.goldBright;
  ctx.lineWidth = Math.max(2, cell * 0.11);
  ctx.beginPath();
  ctx.arc(cx - cell * 0.14, cy - cell * 0.1, cell * 0.17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - cell * 0.02, cy + cell * 0.02);
  ctx.lineTo(cx + cell * 0.3, cy + cell * 0.3);
  ctx.moveTo(cx + cell * 0.18, cy + cell * 0.18);
  ctx.lineTo(cx + cell * 0.3, cy + cell * 0.08);
  ctx.moveTo(cx + cell * 0.27, cy + cell * 0.27);
  ctx.lineTo(cx + cell * 0.39, cy + cell * 0.17);
  ctx.stroke();
}

function drawFlask(ctx, item, cell, ox, oy) {
  const cx = ox + (item.x + 0.5) * cell, cy = oy + (item.y + 0.58) * cell;
  ctx.fillStyle = COLORS.green;
  ctx.beginPath();
  ctx.arc(cx, cy, cell * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - cell * 0.07, cy - cell * 0.42, cell * 0.14, cell * 0.24);
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.beginPath();
  ctx.arc(cx - cell * 0.08, cy - cell * 0.08, cell * 0.07, 0, Math.PI * 2);
  ctx.fill();
}

function drawTorch(ctx, item, cell, ox, oy, now) {
  const cx = ox + (item.x + 0.5) * cell, cy = oy + (item.y + 0.5) * cell;
  const flicker = 1 + 0.18 * Math.sin(now / 90 + item.x * 3 + item.y);
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, cell * 1.15 * flicker);
  glow.addColorStop(0, 'rgba(255,170,60,.75)');
  glow.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - cell * 1.3, cy - cell * 1.3, cell * 2.6, cell * 2.6);
  ctx.fillStyle = '#6b3a12';
  ctx.fillRect(cx - cell * 0.05, cy, cell * 0.1, cell * 0.34);
  ctx.fillStyle = COLORS.red;
  ctx.beginPath();
  ctx.ellipse(cx, cy - cell * 0.12, cell * 0.13, cell * 0.24 * flicker, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.goldBright;
  ctx.beginPath();
  ctx.ellipse(cx, cy - cell * 0.06, cell * 0.06, cell * 0.13 * flicker, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawStartMark(ctx, run, cell, ox, oy) {
  const cx = ox + (run.start.x + 0.5) * cell, cy = oy + (run.start.y + 0.5) * cell;
  ctx.strokeStyle = 'rgba(55,208,196,.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, cell * 0.32, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(55,208,196,.9)';
  ctx.font = `bold ${Math.max(8, cell * 0.3)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('S', cx, cy + cell * 0.11);
}

function drawLanternGlow(ctx, run, cell, ox, oy, now) {
  const cx = ox + (run.player.px + 0.5) * cell;
  const cy = oy + (run.player.py + 0.5) * cell;
  const flicker = 1 + 0.03 * Math.sin(now / 110) + 0.02 * Math.sin(now / 47);
  const radius = run.shape.sight * cell * flicker;
  const glow = ctx.createRadialGradient(cx, cy, cell * 0.4, cx, cy, radius);
  glow.addColorStop(0, 'rgba(255,214,120,.34)');
  glow.addColorStop(0.65, 'rgba(255,190,90,.13)');
  glow.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
}

function drawPlayer(ctx, run, cell, ox, oy, now) {
  const { player } = run;
  const cx = ox + (player.px + 0.5) * cell;
  const bob = Math.sin(now / 180) * cell * 0.03;
  const cy = oy + (player.py + 0.5) * cell + bob;
  // Cloak
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.moveTo(cx, cy - cell * 0.34);
  ctx.quadraticCurveTo(cx + cell * 0.34, cy + cell * 0.1, cx + cell * 0.26, cy + cell * 0.4);
  ctx.lineTo(cx - cell * 0.26, cy + cell * 0.4);
  ctx.quadraticCurveTo(cx - cell * 0.34, cy + cell * 0.1, cx, cy - cell * 0.34);
  ctx.fill();
  // Hood and face
  ctx.fillStyle = '#134e4a';
  ctx.beginPath();
  ctx.arc(cx, cy - cell * 0.2, cell * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f6cfa5';
  ctx.beginPath();
  ctx.arc(cx + player.facing * cell * 0.04, cy - cell * 0.18, cell * 0.13, 0, Math.PI * 2);
  ctx.fill();
  // The lantern, held out toward the facing side
  const lx = cx + player.facing * cell * 0.42;
  const ly = cy + cell * 0.08;
  ctx.strokeStyle = '#5b3a0e';
  ctx.lineWidth = Math.max(1.5, cell * 0.05);
  ctx.beginPath();
  ctx.moveTo(cx + player.facing * cell * 0.2, cy);
  ctx.lineTo(lx, ly - cell * 0.16);
  ctx.stroke();
  ctx.fillStyle = COLORS.goldBright;
  ctx.fillRect(lx - cell * 0.11, ly - cell * 0.14, cell * 0.22, cell * 0.3);
  ctx.strokeStyle = '#7a4d00';
  ctx.strokeRect(lx - cell * 0.11, ly - cell * 0.14, cell * 0.22, cell * 0.3);
  ctx.fillStyle = '#fff7d6';
  ctx.beginPath();
  ctx.arc(lx, ly, cell * 0.06, 0, Math.PI * 2);
  ctx.fill();
}

function drawVignette(ctx, canvas, run, cell, ox, oy) {
  const cx = ox + (run.player.px + 0.5) * cell;
  const cy = oy + (run.player.py + 0.5) * cell;
  const radius = Math.max(canvas.width, canvas.height) * 0.72;
  const shade = ctx.createRadialGradient(cx, cy, radius * 0.42, cx, cy, radius);
  shade.addColorStop(0, 'rgba(4,7,16,0)');
  shade.addColorStop(1, 'rgba(4,7,16,.62)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}
