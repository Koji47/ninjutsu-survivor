/**
 * Enemies are stored as parallel typed arrays, packed so that 0..count-1 are in use.
 * Indices are stable within a step: the dead keep their place (hp <= 0) until `sweep`.
 */
const FLOATS = [
  'x', 'y', 'kx', 'ky', // position, knockback velocity
  'hp', 'maxHp', 'speed', 'damage', 'radius', 'scale', 'xp',
  'flash', 'phase', 'face', 'slow', 'wander',
  'burn', 'burnTick', 'wet', 'crack', 'crackAmount', 'shock', 'choke', 'freeze', 'root', 'held',
  'hurry', 'ward', // driven on by a war drum, shielded by an Iron Wall
  'aiTimer', 'aiState', 'ax', 'ay',
  'charge', // 0 to 1 while gathering a special attack
];
const INTS = ['id', 'type', 'elite', 'numberSlot'];

/** The crowd. `add` and `sweep` are the only things that change which rows are in use. */
export class Enemies {
  constructor(capacity) {
    this.capacity = capacity;
    this.count = 0;
    this.nextId = 1;
    this.columns = [];
    for (const name of FLOATS) this.columns.push((this[name] = new Float32Array(capacity)));
    for (const name of INTS) this.columns.push((this[name] = new Int32Array(capacity)));
  }

  /** Returns the new index, or -1 when full. */
  add() {
    if (this.count >= this.capacity) return -1;
    const i = this.count++;
    for (const column of this.columns) column[i] = 0;
    this.id[i] = this.nextId++;
    this.slow[i] = 1;
    this.scale[i] = 1;
    this.numberSlot[i] = -1;
    return i;
  }

  /** Removes the dead by moving the last row into each gap, so rows change here and only here. Keep an `id`, not a row, for longer than a step. */
  sweep() {
    for (let i = this.count - 1; i >= 0; i--) {
      if (this.hp[i] > 0) continue;
      const last = --this.count;
      if (i !== last) for (const column of this.columns) column[i] = column[last];
    }
  }
}

const CELL = 48;
const SIDE = 72;

/** Uniform grid over the area around the player, rebuilt every step with a counting sort. */
export class Grid {
  constructor(capacity) {
    this.start = new Int32Array(SIDE * SIDE + 1);
    this.items = new Int32Array(capacity);
    this.cellOf = new Int32Array(capacity);
    this.maxRadius = 0;
  }

  column(x) { return Math.max(0, Math.min(SIDE - 1, Math.floor((x - this.originX) / CELL))); }
  row(y) { return Math.max(0, Math.min(SIDE - 1, Math.floor((y - this.originY) / CELL))); }

  /** Sorts every enemy into its cell. Those outside the area count for the nearest cell at the edge. */
  build(enemies, centreX, centreY) {
    this.enemies = enemies;
    this.originX = centreX - (SIDE * CELL) / 2;
    this.originY = centreY - (SIDE * CELL) / 2;
    this.maxRadius = 0;
    const { start, items, cellOf } = this;
    start.fill(0);
    for (let i = 0; i < enemies.count; i++) {
      const cell = this.row(enemies.y[i]) * SIDE + this.column(enemies.x[i]);
      cellOf[i] = cell;
      start[cell + 1]++;
      if (enemies.radius[i] > this.maxRadius) this.maxRadius = enemies.radius[i];
    }
    for (let c = 1; c < start.length; c++) start[c] += start[c - 1];
    for (let i = enemies.count - 1; i >= 0; i--) items[--start[cellOf[i] + 1]] = i;
    // The loop above leaves start[c + 1] at the beginning of cell c, so shift back by one.
    for (let c = 0; c < start.length - 1; c++) start[c] = start[c + 1];
    start[start.length - 1] = enemies.count;
  }

  /** Writes living enemies touching the circle into `out` and returns how many. */
  query(x, y, r, out) {
    const { hp, x: ex, y: ey, radius } = this.enemies;
    const reach = r + this.maxRadius;
    const c1 = this.column(x + reach), r1 = this.row(y + reach);
    let n = 0;
    for (let row = this.row(y - reach); row <= r1; row++) {
      for (let col = this.column(x - reach); col <= c1; col++) {
        const cell = row * SIDE + col;
        for (let k = this.start[cell]; k < this.start[cell + 1]; k++) {
          const i = this.items[k];
          if (hp[i] <= 0) continue;
          const dx = ex[i] - x, dy = ey[i] - y, d = r + radius[i];
          if (dx * dx + dy * dy < d * d) out[n++] = i;
        }
      }
    }
    return n;
  }

  /** As `query`, for a thick line from (x1, y1) to (x2, y2). */
  queryLine(x1, y1, x2, y2, halfWidth, out) {
    const dx = x2 - x1, dy = y2 - y1;
    const lengthSq = dx * dx + dy * dy || 1;
    const found = this.query((x1 + x2) / 2, (y1 + y2) / 2, Math.sqrt(lengthSq) / 2 + halfWidth, out);
    const { x, y, radius } = this.enemies;
    let n = 0;
    for (let k = 0; k < found; k++) {
      const i = out[k];
      const t = Math.max(0, Math.min(1, ((x[i] - x1) * dx + (y[i] - y1) * dy) / lengthSq));
      const px = x1 + dx * t - x[i], py = y1 + dy * t - y[i], d = halfWidth + radius[i];
      if (px * px + py * py < d * d) out[n++] = i;
    }
    return n;
  }
}
