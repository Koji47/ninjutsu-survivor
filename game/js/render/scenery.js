/**
 * What stands in the world, worked out from coordinates alone so that nothing
 * is stored: shrine paths lined with torii, and the wild ground between them.
 */
export const PATH = 1500; // distance between shrine paths; one runs through x = 0
const GATE_STEP = 420;
const CELL = 220;
const WILD = ['grass', 'grass', 'rock', 'grass', 'pine', 'grass', 'deadtree', 'grass', 'toro', 'grass', 'skulls', 'grass'];

/** How far below its centre each sprite touches the ground, for sorting. */
const FOOT = { torii: 92, pine: 44, deadtree: 58, toro: 34, rock: 16, skulls: 16, grass: -1e6 };

/** The same number from 0 to 1 for the same place, every time. */
const hash = (x, y) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

/** Calls add(kind, x, y, side, footY) for everything within the given bounds. */
export function scenery(left, top, right, bottom, add) {
  for (let c = Math.ceil((left - 120) / PATH); c * PATH <= right + 120; c++) {
    for (let r = Math.floor((top - 120) / GATE_STEP); r * GATE_STEP <= bottom + 120; r++) {
      const x = c * PATH, y = r * GATE_STEP - 150;
      const opening = c === 0 && Math.abs(r) <= 1; // every run starts among the gates
      if (opening || hash(c * 3.1, Math.floor(r / 3)) > 0.45) add('torii', x, y, 1, y + FOOT.torii);
      else if (hash(c, r) > 0.4) for (const side of [-1, 1]) add('toro', x + side * 82, y + 60, side, y + 60 + FOOT.toro);
    }
  }
  for (let r = Math.floor(top / CELL) - 1; r * CELL <= bottom; r++) {
    for (let c = Math.floor(left / CELL) - 1; c * CELL <= right; c++) {
      const x = (c + 0.15 + hash(c + 9, r) * 0.7) * CELL, y = (r + 0.15 + hash(c, r + 9) * 0.7) * CELL;
      if (Math.abs(x - Math.round(x / PATH) * PATH) < 120) continue; // keep the paths clear
      const kind = WILD[Math.floor(hash(c, r) * WILD.length)];
      add(kind, x, y, hash(r, c) < 0.5 ? 1 : -1, y + FOOT[kind]);
    }
  }
}
