/**
 * How each kind of attack looks. ART[kind](d, a, world) draws attack `a` with
 * d.put(sprite, x, y, scaleX, scaleY, turn, color, alpha, glow).
 * Kinds in GROUND are drawn beneath enemies and stay see-through.
 */
import { MERGES } from '../data/merges.js';
import { ULTIMATE_ART } from './ultimate-art.js';

const TAU = Math.PI * 2;

/** 0 to 1 to 0: quick to appear, quick to leave. */
const presence = (a, inTime = 0.12, outTime = 0.25) => Math.min(1, a.age / inTime, a.life / outTime);

/** Repeats a strip sprite along a line. */
export function strip(d, sprite, x1, y1, x2, y2, width, color, alpha, glow) {
  const dx = x2 - x1, dy = y2 - y1, length = Math.hypot(dx, dy);
  d.put(sprite, (x1 + x2) / 2, (y1 + y2) / 2, length / 40, width, Math.atan2(dy, dx), color, alpha, glow);
}

/** A jagged lightning line that re-rolls its shape from `seed`. */
export function lightning(d, x1, y1, x2, y2, width, color, alpha, seed) {
  const dx = x2 - x1, dy = y2 - y1, length = Math.hypot(dx, dy) || 1;
  const steps = Math.max(2, Math.round(length / (20 + width * 9)));
  const nx = -dy / length, ny = dx / length;
  let px = x1, py = y1;
  for (let k = 1; k <= steps; k++) {
    const t = k / steps;
    const off = k === steps ? 0 : Math.sin(seed * 12.9 + k * 78.2) * (10 + width * 3.4);
    const x = x1 + dx * t + nx * off, y = y1 + dy * t + ny * off;
    strip(d, 'bolt', px, py, x, y, width, color, alpha, 0.35);
    if (width > 2) d.put('joint', x, y, width, width, 0, color, alpha, 0.35); // rounds the corner
    px = x;
    py = y;
  }
}

/** Repeats a sprite around a circle, each turned to face outward by `face`. */
function ring(d, sprite, x, y, r, count, turn, scale, color, alpha, glow, face = 0) {
  for (let k = 0; k < count; k++) {
    const a = turn + (k / count) * TAU;
    d.put(sprite, x + Math.cos(a) * r, y + Math.sin(a) * r, scale, scale, a + face, color, alpha, glow);
  }
}

/** Full strength at first, then gone by the end of the attack's life. */
const fading = (a) => Math.min(1, (a.life / a.max) * 1.8);

/** Pieces of the other part of a merge, carried round by an ultimate form that never stops. Dragon's Breath breathes them out instead. */
export function blend(d, a) {
  if (a.kind === 'breath') return;
  const r = a.stats.orbit ?? (a.r > 30 ? a.r * 0.92 : 62), small = a.stats.swarm, { color, id } = a.blend, { sprite } = MERGES[id];
  for (let k = 0; k < (small ? 1 : 8); k++) {
    const t = a.age * (small ? 7 : 2.3) + a.seed + (k / 8) * TAU, lap = small ? 22 : r + Math.sin(a.age * 4 + k * 1.9) * 12, s = (small ? 0.4 : 0.72) * (1 + Math.sin(a.age * 6 + k) * 0.12);
    d.put(sprite, a.x + Math.cos(t) * lap, a.y + Math.sin(t) * lap, s, s, t + Math.PI / 2, color, 0.9, 0);
  }
}

/** Kinds of attack that lie on the ground, beneath the demons. */
export const GROUND = new Set(['embers', 'crack', 'roots', 'cloud', 'vortex', 'pool', 'magma', 'winter']);

/** One drawing for each kind in BEHAVIOURS (sim/attacks.js). */
export const ART = {
  ...ULTIMATE_ART,

  /** A small typhoon that stands on the ground, from a merge. */
  gale(d, a) {
    const p = presence(a, 0.15, 0.25), s = (a.r / 40) * p;
    d.put('pit', a.x, a.y + 6, s * 0.9, s * 0.7, a.angle, a.color, 0.55 * p, 0);
    for (let k = 0; k < 4; k++) {
      const wide = s * (0.5 + k * 0.22) * (Math.sin(a.age * 24 + k * 2) > 0 ? 1 : -1);
      d.put('coil', a.x + Math.sin(a.age * 9 - k) * 6, a.y + 14 - k * 24 * s * 0.5, wide, 0.55 + k * 0.16, 0, k % 2 ? a.second : a.color, 0.85 * p, 0);
    }
  },

  /** A fireball with a flickering tail. */
  bolt(d, a) {
    d.put('glow', a.x, a.y, 1, 1, 0, a.color, 0.55, 1);
    d.put('flame', a.x, a.y, 0.95, 0.95 + Math.sin(a.age * 40) * 0.1, a.angle, a.color, 1, 0);
  },

  /** Flames left burning on the ground. */
  embers(d, a) {
    const p = presence(a);
    d.put('disc', a.x, a.y, a.size / 40, a.size / 52, 0, a.color, 0.5 * p, 0.3);
    for (let k = 0; k < 6; k++) {
      const t = k * 2.4 + a.seed, r = a.size * (0.2 + (k % 3) * 0.28);
      const h = 0.95 + Math.sin(d.time * 9 + k * 2) * 0.25;
      d.put('ember', a.x + Math.cos(t) * r, a.y + Math.sin(t) * r * 0.8 - h * 5, 0.95, h * 1.25, 0, k % 2 ? a.color : a.second, p, 0);
    }
  },

  /** A crescent of wind and its afterimage. */
  blade(d, a) {
    const p = Math.min(1, a.life * 5);
    d.put('blade', a.x - a.vx * 0.045, a.y - a.vy * 0.045, 0.6, 0.72, a.angle, a.color, 0.3 * p, 0.4);
    d.put('blade', a.x, a.y, 0.85, 0.9, a.angle, a.color, p, 0);
  },

  /** A cresting wave with a paler one behind it. */
  wave(d, a) {
    const p = presence(a, 0.1, 0.2), s = a.size / 100;
    d.put('wave', a.x - Math.cos(a.angle) * 16, a.y - Math.sin(a.angle) * 16, 0.8, s * 0.86, a.angle, a.second, 0.55 * p, 0);
    d.put('wave', a.x, a.y, 0.95 + Math.sin(a.age * 14) * 0.06, s, a.angle, a.color, p, 0);
  },

  /** A stone that turns as it circles the ninja. */
  orb(d, a) {
    d.put('shadow', a.x, a.y + 16, 0.7, 0.7, 0, 'shadow', 0.4, 0);
    d.put('boulder', a.x, a.y, 1.08, 1.08, a.angle * 1.7, a.color, 1, 0);
  },

  /** A drift of puffs around the middle. */
  cloud(d, a) {
    const p = presence(a, 0.3, 0.6);
    for (let k = 0; k < 9; k++) {
      const t = k * 2.4 + a.seed + a.age * 0.35, r = a.size * (k ? 0.36 + (k % 3) * 0.17 : 0);
      const s = (a.size / 66) * (1 + Math.sin(a.age * 2 + k) * 0.12);
      d.put('puff', a.x + Math.cos(t) * r, a.y + Math.sin(t) * r * 0.8, s, s, k, a.color, 0.5 * p, 0);
    }
  },

  /** Three rings close together, with lightning running along the edge. */
  pulse(d, a) {
    const id = a.color, fade = fading(a);
    for (const k of [1, 0.86, 0.72]) d.put('ring', a.x, a.y, (a.r * k) / 44, (a.r * k) / 44, 0, id, fade * k, 0.4);
    for (let k = 0; k < 8; k++) { // sparks run around the edge
      const t = a.seed + (k / 8) * TAU, u = t + 0.5, seed = Math.floor(d.time * 18) + k;
      lightning(d, a.x + Math.cos(t) * a.r, a.y + Math.sin(t) * a.r, a.x + Math.cos(u) * a.r, a.y + Math.sin(u) * a.r, 1, a.second, fade, seed);
    }
  },

  /** A ring of steam rolling outward. */
  puffs(d, a) {
    const id = a.color, fade = fading(a);
    d.put('disc', a.x, a.y, a.r / 38, a.r / 38, 0, id, 0.4 * fade, 0);
    ring(d, 'puff', a.x, a.y, a.r * 0.86, 13, a.seed, 0.7 + a.r / 260, id, 0.85 * fade, 0);
    ring(d, 'puff', a.x, a.y, a.r * 0.55, 8, -a.seed, 0.5 + a.r / 300, a.second, 0.45 * fade, 0.3);
  },

  shard: (d, a) => d.put('shard', a.x, a.y, a.size / 11, a.size / 11, a.angle, a.color, 1, 0),

  /** Roots that spread out of the ground. */
  roots(d, a) {
    const grow = Math.min(1, a.age * 7), s = (a.size / 34) * grow;
    d.put('disc', a.x, a.y, a.size / 40, a.size / 52, 0, a.second, 0.4 * presence(a), 0);
    d.put('roots', a.x, a.y, s, s * (0.9 + Math.sin(a.age * 5) * 0.05), 0, a.color, presence(a), 0);
  },

  /** Arms of water wind inward to a dark eye. */
  vortex(d, a) {
    const p = presence(a, 0.25, 0.3), s = a.size / 40;
    d.put('pit', a.x, a.y, s, s * 0.92, 0, a.color, 0.7 * p, 0);
    for (let k = 0; k < 15; k++) {
      const lane = 0.25 + (k % 5) * 0.17, t = Math.floor(k / 5) * (TAU / 3) + lane * 3.4 - a.age * (7 - lane * 4);
      d.put('swirl', a.x + Math.cos(t) * a.size * lane, a.y + Math.sin(t) * a.size * lane * 0.88, 0.45 + lane * 0.75, 0.5 + lane * 0.5, t + Math.PI / 2, k % 5 === 2 ? 'hot' : k % 2 ? a.second : a.color, 0.85 * p, 0);
    }
  },

  /** Coils stacked into a funnel, each swaying a little behind the one below. */
  tornado(d, a) {
    const p = presence(a, 0.4, 0.5), s = a.r / 58;
    d.put('shadow', a.x, a.y + 34 * s, 1.6 * s, 1.6 * s, 0, 'shadow', 0.45 * p, 0);
    d.put('glow', a.x, a.y - 10 * s, 2.1 * s, 2.3 * s, 0, a.color, 0.45 * p, 1);
    for (let k = 0; k < 8; k++) {
      const h = k / 7, sway = Math.sin(a.age * 6 - k * 0.7) * 7 * s;
      const w = (0.35 + h * 1.35) * s * (1 + Math.sin(a.age * 17 + k * 2) * 0.09);
      const flip = Math.sin(a.age * 21 + k * 1.9) > 0 ? 1 : -1;
      d.put('coil', a.x + sway, a.y + (36 - h * 92) * s, w * flip, (0.6 + h * 0.65) * s, sway * 0.008, k % 3 === 1 ? a.second : k % 2 ? a.second : a.color, 0.84 * p, 0);
    }
  },

  /** Broken slabs of glowing rock along the line. */
  crack(d, a) {
    const p = Math.min(1, a.life / 0.4), cos = Math.cos(a.angle), sin = Math.sin(a.angle);
    const step = a.size * 1.25;
    for (let r = 26, k = 0; r < a.r; r += step, k++) {
      const off = Math.sin(a.seed + k * 2.1) * 9;
      const s = (a.size / 19) * (1 - (r / a.stats.length) * 0.4);
      const x = a.x + cos * r - sin * off, y = a.y + sin * r + cos * off;
      if (k % 2) d.put('glow', x, y, s * 1.2, s * 1.2, 0, a.color, 0.35 * p, 1);
      d.put('magma', x, y, s, s * (0.8 + Math.sin(d.time * 5 + k) * 0.08), a.angle + Math.sin(a.seed + k * 2.1 + 1) * 0.5, a.color, 0.88 * p, 0);
    }
  },

  /** A turning beam with flames along its sides and a star at its tip. */
  beam(d, a) {
    const { length } = a.stats, w = a.size / 14;
    for (let k = 3; k >= 1; k--) { // afterimages
      const t = a.angle - k * 0.09;
      strip(d, 'beam', a.x, a.y, a.x + Math.cos(t) * length * 0.97, a.y + Math.sin(t) * length * 0.97, w * 0.8, a.second, 0.22 / k + 0.06, 0.6);
    }
    const x2 = a.x + Math.cos(a.angle) * length, y2 = a.y + Math.sin(a.angle) * length;
    d.put('streak', (a.x + x2) / 2, (a.y + y2) / 2, length / 100, w * 6, a.angle + Math.PI, a.second, 0.85, 0.3);
    strip(d, 'beam', a.x, a.y, x2, y2, w * (1 + Math.sin(d.time * 40) * 0.12), a.color, 1, 0.2);
    for (let k = 0; k < 9; k++) { // flames licking outward along both sides
      const t = (k / 9 + d.time * 0.9) % 1, side = (k % 2 ? 1 : -1) * w * 13, s = 0.5 + t * 0.55;
      const x = a.x + Math.cos(a.angle) * length * t - Math.sin(a.angle) * side, y = a.y + Math.sin(a.angle) * length * t + Math.cos(a.angle) * side;
      d.put('flame', x, y, s, s, a.angle + (k % 2 ? 0.5 : -0.5), k % 3 ? a.color : a.second, 0.9, 0.3);
    }
    d.put('glow', x2, y2, 1.3, 1.3, 0, a.color, 0.9, 1);
    d.put('star', x2, y2, 1, 1, d.time * 9, a.color, 1, 0);
  },

  /** Two circles of waves running opposite ways. */
  ring(d, a) {
    const p = presence(a, 0.08, 0.2);
    d.put('disc', a.x, a.y, a.r / 38, a.r / 38, 0, a.second, 0.26 * p, 0);
    const n = 14;
    const s = Math.max(0.35, (a.r * TAU) / n / 78);
    ring(d, 'wave', a.x, a.y, a.r * 0.82, n, -a.age * 5, s * 0.8, a.second, 0.7 * p, 0);
    ring(d, 'wave', a.x, a.y, a.r, n, a.age * 4, s, a.color, p, 0);
  },

  /** Sand flying around the ninja in long streaks, with a few curls between them. */
  aura(d, a) {
    d.put('disc', a.x, a.y, a.size / 38, a.size / 38, 0, a.color, 0.22, 0);
    for (let k = 0; k < 34; k++) {
      const lane = 0.3 + ((k * 7) % 12) * 0.062, t = k * 2.4 + a.age * (5.2 - lane * 2.4);
      const x = a.x + Math.cos(t) * a.size * lane, y = a.y + Math.sin(t) * a.size * lane * 0.94;
      if (k % 9 === 0) d.put('swirl', x, y, 0.75, 0.75, t + Math.PI / 2, a.second, 0.8, 0);
      else if (k % 4 === 1) d.put('dot', x, y, 0.55, 0.55, 0, k % 3 ? a.color : a.second, 0.9, 0);
      else d.put('streak', x, y, (0.34 + (k % 5) * 0.07) * (0.7 + lane), 0.95, t + Math.PI / 2, k % 3 ? a.color : a.second, 0.85, 0);
    }
  },

  /** A hunting blade, or a ghost flame if the jutsu says so. */
  seeker(d, a) {
    if (a.stats.flame) { // a ghost light with a tail
      const s = a.size / 22, flicker = 1 + Math.sin(a.age * 34 + a.seed) * 0.14;
      for (let k = 3; k >= 1; k--) d.put('ember', a.x - a.vx * 0.026 * k, a.y - a.vy * 0.026 * k, s * (1.5 - k * 0.3), s * (1.5 - k * 0.3), a.angle + Math.PI / 2, a.second, 0.8 - k * 0.18, 0.3);
      d.put('glow', a.x, a.y, s * 1.5, s * 1.5, 0, a.color, 0.75, 1);
      d.put('flame', a.x, a.y, s * 0.95, s * 0.95 * flicker, a.angle, a.color, 1, 0.1);
      return;
    }
    for (let k = 3; k >= 1; k--) d.put('blade', a.x - a.vx * 0.022 * k, a.y - a.vy * 0.022 * k, 0.75, 0.75 - k * 0.12, a.angle, a.second, 0.42 - k * 0.1, 0.4);
    d.put('glow', a.x, a.y, 0.9, 0.9, 0, a.color, 0.6, 1);
    d.put('blade', a.x, a.y, a.size / 19, a.size / 19, a.angle + Math.sin(a.age * 30) * 0.2, a.color, 1, 0);
  },

  /** A great tree in blossom, its roots spread over the crowd. */
  tree(d, a) {
    const p = Math.min(1, a.life / 0.35), grow = Math.min(1, a.age * 3.4), rise = 1 - (1 - grow) ** 3, sway = Math.sin(a.age * 2.2 + a.seed) * 0.025;
    d.put('disc', a.x, a.y, a.size / 40, a.size / 50, 0, a.second, 0.24 * p, 0);
    ring(d, 'roots', a.x, a.y + 4, a.size * 0.62, 7, a.seed, (a.size / 80) * rise, a.color, p, 0, Math.PI / 2 - a.seed);
    d.put('shadow', a.x, a.y + 10, 3.4 * rise, 3 * rise, 0, 'shadow', 0.5 * p, 0);
    d.put('glow', a.x, a.y - 60, 2.8, 2.4, 0, a.second, 0.55 * p, 1);
    d.put('tree', a.x, a.y - 52 * rise, 1.05, 1.05 * rise, sway, a.color, p, 0);
    for (let k = 0; k < 6; k++) { // lights drift down from the crown
      const t = (a.age * 0.35 + k / 6) % 1, x = a.x + Math.sin(k * 2.4 + t * 4) * 58;
      d.put('dot', x, a.y - 96 + t * 100, 0.5, 0.5, 0, a.second, p * Math.sin(t * Math.PI), 0.3);
    }
  },

  /** A wall of waves from top to bottom of the view, with boulders of snow along the front. */
  flood(d, a, world) {
    const half = world.viewH * 0.6, step = 78;
    for (const [back, color, alpha, scale] of [[64, a.second, 0.45, 1.05], [32, a.second, 0.7, 1.12], [0, a.color, 1, 1.2]]) {
      for (let y = -half, k = 0; y <= half; y += step, k++) {
        const roll = Math.sin(a.age * 7 + k * 1.3 + back) * 9;
        d.put('wave', a.x - Math.sign(a.vx) * back + roll, a.y + y, scale * (a.size / 46), scale * 0.92, a.angle, color, alpha, 0);
      }
    }
    for (let k = 0; k < 12; k++) { // boulders of snow tumble along the front
      const y = a.y + ((k * 0.618) % 1 - 0.5) * 2 * half, hop = Math.abs(Math.sin(a.age * 9 + k * 1.9)) * 26, s = (a.size / 46) * (0.8 + (k % 3) * 0.4);
      d.put('boulder', a.x + Math.sign(a.vx) * (34 + (k % 4) * 16), y - hop, s, s, a.age * 8 + k, k % 2 ? a.second : a.color, 1, 0);
    }
  },

  /** A ring of pillars joined by lightning in the shape of a star. */
  pillars(d, a) {
    const { count, orbit } = a.stats, p = presence(a, 0.15, 0.2);
    const at = (k) => {
      const t = a.angle + (k / count) * TAU;
      return [a.x + Math.cos(t) * orbit, a.y + Math.sin(t) * orbit];
    };
    for (let k = 0; k < count; k++) {
      const [x1, y1] = at(k), [x2, y2] = at(k + 2);
      strip(d, 'beam', x1, y1, x2, y2, 0.55, a.color, 0.25 * p, 0.6);
      lightning(d, x1, y1, x2, y2, 1.1, a.second, 0.85 * p, Math.floor(d.time * 15) + k * 7);
    }
    const rise = Math.min(1, a.age * 6), s = a.size / 17;
    for (let k = 0; k < count; k++) {
      const [x, y] = at(k);
      d.put('shadow', x, y + 22 * s, s, s, 0, 'shadow', 0.5 * p, 0);
      d.put('glow', x, y, 1.2, 1.4, 0, a.color, 0.5 * p, 1);
      d.put('pillar', x, y + (1 - rise) * 24, s, s * rise, 0, a.color, p, 0);
    }
  },

  /** A burning rock whose shadow grows before it lands. */
  drop(d, a) {
    const t = 1 - a.life / a.max, fall = (1 - t) * 620, x = a.x + fall * 0.35, s = a.size / 74;
    d.put('shadow', a.x, a.y, (a.size / 24) * (0.3 + t * 0.7), (a.size / 24) * (0.3 + t * 0.7), 0, 'shadow', 0.5 * t + 0.1, 0);
    for (let k = 3; k >= 1; k--) d.put('flame', x + k * 13 * s, a.y - fall - k * 34 * s, s * (2.5 - k * 0.45), s * (2.3 - k * 0.4), Math.PI * 0.62, k % 2 ? a.color : a.second, 0.8, 0.4);
    d.put('boulder', x, a.y - fall, s * 2.7, s * 2.7, a.age * 5, a.color, 1, 0);
  },

  /** Spires that follow the line outward, and sink again. */
  spikes(d, a) {
    const step = a.size * 0.95, cos = Math.cos(a.angle), sin = Math.sin(a.angle);
    for (let r = 34, k = 0; r < a.r; r += step, k++) {
      const up = Math.min(1, (a.r - r) / 60 + 0.1) * Math.min(1, a.life / 0.18), s = (a.size / 34) * (0.62 + (r / a.stats.length) * 0.35);
      const off = (k % 2 ? 1 : -1) * a.size * 0.28;
      d.put('spire', a.x + cos * r - sin * off, a.y + sin * r + cos * off - 14 * up, s, s * up, cos * 0.35, k % 3 ? a.color : a.second, 1, 0);
    }
  },

  /** The companion: the fox of the unique ability, or a small phoenix. */
  bird(d, a) {
    const fox = a.source.id === 'relic-fox', dx = a.tx - a.x, dy = a.ty - a.y, side = a.r < 0 ? -1 : 1, s = a.size / 26;
    const lift = fox ? Math.abs(Math.sin(a.age * 13)) * 6 : 10 + Math.sin(a.age * 6) * 4;
    d.put('shadow', a.x, a.y + 14, s, s, 0, 'shadow', 0.4, 0);
    d.put('glow', a.x, a.y - lift, s * 1.4, s * 1.4, 0, a.color, 0.5, 1);
    if (fox) d.put('fox', a.x, a.y - lift, side * s, s, Math.sin(a.age * 13) * 0.12 * side, a.color, 1, 0);
    else {
      const turn = Math.hypot(dx, dy) > 5 ? Math.atan2(dy, dx) : side > 0 ? 0 : Math.PI;
      d.put('phoenix', a.x, a.y - lift, s * 0.42, s * 0.42 * (0.85 + Math.sin(a.age * 19) * 0.28), turn, a.color, 1, 0);
    }
  },

  /** Drawn tail first so that each coil overlaps the one behind it. */
  dragon(d, a) {
    const { trail } = a;
    if (!trail) return;
    const s = a.size / 78;
    for (let k = trail.length - 1; k > 0; k--) {
      const here = trail[k], ahead = trail[k - 1], girth = k < 3 ? 0.95 : 1.1 * (1 - (k / trail.length) * 0.75);
      d.put('scale', here.x, here.y, s, s * girth, Math.atan2(ahead.y - here.y, ahead.x - here.x), k % 4 === 0 ? a.second : a.color, 1, 0);
    }
    d.put('dragon', a.x, a.y, s, Math.cos(a.angle) < 0 ? -s : s, a.angle, a.color, 1, 0);
  },
};
