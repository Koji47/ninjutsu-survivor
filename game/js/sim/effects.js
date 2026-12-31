/**
 * Everything that is only there to be seen: particles, blasts, stains, damage numbers and the shake of the camera.
 */
import { LIMITS } from '../config.js';

/** How long a flung demon stays in the air. */
export const FLING_TIME = 0.5;

/** Purely visual objects. They have caps of their own and never affect damage. */
const PARTICLE_FIELDS = ['x', 'y', 'vx', 'vy', 'life', 'max', 'size', 'spin', 'drag', 'rise'];

/** Each list has a cap in config.js. When one is full, old things give way or new ones are left out, so effects can pile up without slowing the game. */
export class Effects {
  constructor(random) {
    this.random = random;
    this.particles = { count: 0, color: new Array(LIMITS.particles), sprite: new Array(LIMITS.particles) };
    for (const f of PARTICLE_FIELDS) this.particles[f] = new Float32Array(LIMITS.particles);
    this.pops = [];
    this.stains = [];
    this.nextStain = 0;
    this.arcs = [];
    this.slashes = []; // white cuts across the picture
    this.ghosts = []; // afterimages of the ninja
    this.flung = []; // demons knocked out of the fight
    this.nextFlung = 0;
    this.numbers = [];
    this.nextNumber = 0;
    this.shake = 0;
  }

  /** Scatters `n` particles. `color` is a colour key that the art style resolves. */
  burst(x, y, n, color, { speed = 120, life = 0.5, size = 8, sprite = 'dot', drag = 3, rise = 0, spread = 0, angle, cone = Math.PI } = {}) {
    const p = this.particles, rnd = this.random;
    for (let k = 0; k < n && p.count < LIMITS.particles; k++) {
      const i = p.count++;
      const a = angle === undefined ? rnd() * Math.PI * 2 : angle + (rnd() * 2 - 1) * cone;
      const v = speed * (0.35 + rnd() * 0.65);
      p.x[i] = x + (rnd() * 2 - 1) * spread;
      p.y[i] = y + (rnd() * 2 - 1) * spread;
      p.vx[i] = Math.cos(a) * v;
      p.vy[i] = Math.sin(a) * v;
      p.life[i] = p.max[i] = life * (0.6 + rnd() * 0.4);
      p.size[i] = size * (0.6 + rnd() * 0.6);
      p.spin[i] = (rnd() * 2 - 1) * 8;
      p.drag[i] = drag;
      p.rise[i] = rise;
      p.color[i] = color;
      p.sprite[i] = sprite;
    }
  }

  /** A single sprite that grows from r0 to r1 and fades. */
  pop(x, y, sprite, color, r0, r1, life, { rot = 0, spin = 0, add = 0.5, ground = false } = {}) {
    if (this.pops.length >= LIMITS.pops) this.pops.shift();
    this.pops.push({ x, y, sprite, color, r0, r1, life, max: life, rot, spin, add, ground });
  }

  /** Ink left on the paper, fading over a few seconds. The oldest gives way. */
  stain(x, y, size, color) {
    this.stains[this.nextStain++ % LIMITS.stains] = { x, y, size, color, age: 0, turn: this.random() * 6, shape: Math.floor(this.random() * 3) };
  }

  /** A flash of lightning between two points. */
  arc(x1, y1, x2, y2, color, width = 1) {
    if (this.arcs.length >= LIMITS.arcs) this.arcs.shift();
    this.arcs.push({ x1, y1, x2, y2, color, width, life: 0.2, seed: this.random() * 1000 });
  }

  /** A dead demon tumbles away along (dx, dy). */
  fling(type, x, y, dx, dy, scale, face) {
    this.flung[this.nextFlung++ % LIMITS.flung] = {
      type, x, y, dx, dy, scale, face, age: 0, height: 0, lift: 170 + this.random() * 190, turn: 0, spin: (this.random() - 0.5) * 17,
    };
  }

  /** Hits on one enemy within 0.2 s share a number. */
  number(enemies, i, amount, color) {
    const old = this.numbers[enemies.numberSlot[i]];
    if (old && old.owner === enemies.id[i] && old.age < 0.2) {
      old.value += amount;
      return;
    }
    const slot = this.nextNumber++ % LIMITS.numbers;
    this.numbers[slot] = {
      owner: enemies.id[i], value: amount, color, age: 0,
      x: enemies.x[i] + (this.random() * 16 - 8), y: enemies.y[i] - enemies.radius[i],
    };
    enemies.numberSlot[i] = slot;
  }

  /** Ages everything and removes what has faded. */
  step(dt) {
    const p = this.particles;
    for (let i = p.count - 1; i >= 0; i--) {
      p.life[i] -= dt;
      if (p.life[i] <= 0) {
        const last = --p.count;
        for (const f of PARTICLE_FIELDS) p[f][i] = p[f][last];
        p.color[i] = p.color[last];
        p.sprite[i] = p.sprite[last];
        continue;
      }
      const keep = Math.exp(-p.drag[i] * dt);
      p.vx[i] *= keep;
      p.vy[i] = p.vy[i] * keep - p.rise[i] * dt;
      p.x[i] += p.vx[i] * dt;
      p.y[i] += p.vy[i] * dt;
    }
    for (const list of [this.pops, this.arcs, this.slashes, this.ghosts]) {
      for (let i = list.length - 1; i >= 0; i--) if ((list[i].life -= dt) <= 0) list.splice(i, 1);
    }
    for (const n of this.numbers) if (n) n.age += dt;
    for (const s of this.stains) s.age += dt;
    for (const f of this.flung) {
      if (f.age > FLING_TIME) continue;
      f.age += dt;
      f.x += f.dx * dt;
      f.y += f.dy * dt;
      f.height = Math.max(0, f.height + f.lift * dt);
      f.lift -= 900 * dt;
      f.turn += f.spin * dt;
    }
    this.shake = Math.max(0, this.shake - dt * 2.5);
  }
}
