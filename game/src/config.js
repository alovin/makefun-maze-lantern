// Level shapes and tuning for Lantern Cartographer.
// Each level is a bigger, darker maze locked with more brass keys,
// so the route you chart matters more the deeper you go.

export const LEVELS = [
  { cols: 21, rows: 15, keys: 1, oil: 100, flasks: 3, torches: 4, sight: 4.6, braid: 0.10 },
  { cols: 25, rows: 17, keys: 2, oil: 105, flasks: 4, torches: 5, sight: 4.3, braid: 0.09 },
  { cols: 29, rows: 19, keys: 2, oil: 110, flasks: 5, torches: 6, sight: 4.0, braid: 0.08 },
  { cols: 33, rows: 21, keys: 3, oil: 115, flasks: 6, torches: 7, sight: 3.8, braid: 0.07 },
  { cols: 37, rows: 23, keys: 3, oil: 120, flasks: 7, torches: 8, sight: 3.6, braid: 0.06 },
];

export function levelShape(level) {
  if (level <= LEVELS.length) return LEVELS[level - 1];
  const extra = level - LEVELS.length;
  const last = LEVELS[LEVELS.length - 1];
  return {
    cols: last.cols + extra * 4,
    rows: last.rows + extra * 2,
    keys: Math.min(5, last.keys + Math.floor(extra / 2)),
    oil: last.oil + extra * 5,
    flasks: last.flasks + extra,
    torches: last.torches + extra,
    sight: Math.max(3.1, last.sight - extra * 0.08),
    braid: Math.max(0.03, last.braid - extra * 0.005),
  };
}

export const TUNING = {
  walkCellsPerSecond: 5.2,   // smooth glide between corridor cells
  hurryMultiplier: 1.75,     // Shift: faster, but the lamp flares
  oilPerStep: 0.16,          // a wrong turn is never free
  oilPerSecond: 0.22,        // standing still still burns oil
  hurryOilPerStep: 0.34,
  flaskOil: 26,
  torchOil: 14,
  hintOilCost: 8,
  hintSeconds: 4.5,
  keyScore: 150,
  flaskScore: 25,
  gateScore: 500,
  mappedScorePerPercent: 2,
};
