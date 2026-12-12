// The chart beside the board: it fills in as you walk, keeping every
// corridor you have lit, the keys and supplies you have spotted, and
// the golden gate once your lantern has found it.

export function drawMinimap(ctx, canvas, run, now) {
  const pad = 10;
  const cell = Math.min(
    (canvas.width - pad * 2) / run.shape.cols,
    (canvas.height - pad * 2) / run.shape.rows,
  );
  const ox = (canvas.width - cell * run.shape.cols) / 2;
  const oy = (canvas.height - cell * run.shape.rows) / 2;
  ctx.fillStyle = '#0a0f1e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < run.shape.rows; y++) {
    for (let x = 0; x < run.shape.cols; x++) {
      const charted = run.explored.has(y * run.shape.cols + x);
      const px = ox + x * cell, py = oy + y * cell;
      if (run.grid[y][x] === 0) {
        ctx.fillStyle = charted ? '#cbb98a' : '#1b2947';
        ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
      } else if (charted || touchesCharted(run, x, y)) {
        ctx.fillStyle = '#31477a';
        ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
      }
    }
  }

  const dot = (item, color, radius) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (item.x + 0.5) * cell, oy + (item.y + 0.5) * cell, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const item of run.flasks) if (!item.taken && item.found) dot(item, '#7ee08a', cell * 0.3);
  for (const item of run.torches) if (!item.taken && item.found) dot(item, '#e4572e', cell * 0.3);
  for (const item of run.keys) if (!item.taken && item.found) dot(item, '#ffd970', cell * 0.38);

  if (run.gateFound) {
    const pulse = 0.75 + 0.25 * Math.sin(now / 240);
    ctx.fillStyle = `rgba(242,182,60,${pulse})`;
    const px = ox + run.gate.x * cell, py = oy + run.gate.y * cell;
    ctx.fillRect(px - cell * 0.25, py - cell * 0.25, cell * 1.5, cell * 1.5);
    ctx.fillStyle = '#231600';
    ctx.font = `bold ${Math.max(8, cell * 0.95)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', px + cell / 2, py + cell * 0.82);
  }

  // Hint trail on the chart too, while the compass needle settles.
  if (run.hintPath.length && now <= run.hintUntil) {
    ctx.fillStyle = 'rgba(55,208,196,.9)';
    for (const step of run.hintPath.slice(1)) dot(step, 'rgba(55,208,196,.9)', cell * 0.2);
  }

  // You, ringed so you can find yourself on your own chart.
  const cx = ox + (run.player.px + 0.5) * cell;
  const cy = oy + (run.player.py + 0.5) * cell;
  ctx.strokeStyle = '#37d0c4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, cell * 0.85, 0, Math.PI * 2);
  ctx.stroke();
  dot(run.player, '#37d0c4', Math.max(2.5, cell * 0.42));
}

function touchesCharted(run, x, y) {
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++)
      if (run.explored.has((y + dy) * run.shape.cols + (x + dx))) return true;
  return false;
}
