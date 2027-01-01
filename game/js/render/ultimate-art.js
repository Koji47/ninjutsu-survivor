/** How the ultimate paths that never stop look. The same rules as in attack-art.js. */
import { MERGES } from '../data/merges.js';

const TAU = Math.PI * 2;

/** One drawing for each kind in sim/ultimate-attacks.js. They are part of ART in attack-art.js. */
export const ULTIMATE_ART = {
  /** Two rows of cresting waves that run around the ninja in opposite directions. */
  seawall(d, a) {
    const n = Math.max(12, Math.round((a.r * TAU) / 58)), swell = 1 + Math.sin(a.age * 5) * 0.04, s = (a.r * TAU) / n / 74;
    d.put('disc', a.x, a.y, a.r / 39, a.r / 39, 0, a.color, 0.13, 0);
    for (const [r, turn, color, size, alpha] of [[a.r * 0.86, -a.angle, a.second, s * 0.85, 0.7], [a.r, a.angle, a.color, s * 1.1, 1]]) {
      for (let k = 0; k < n; k++) {
        const t = turn + (k / n) * TAU, lap = r * (swell + Math.sin(a.age * 7 + k * 1.7) * 0.025);
        d.put('wave', a.x + Math.cos(t) * lap, a.y + Math.sin(t) * lap, size * 0.9, size, t, color, alpha, 0);
      }
    }
  },

  /** Boulders circling on a faint ring. */
  belt(d, a) {
    const { count, orbit } = a.stats, s = a.size / 15;
    d.put('ring', a.x, a.y, orbit / 44, orbit / 44, 0, a.second, 0.25, 0);
    for (let k = 0; k < count; k++) {
      const t = a.angle + (k / count) * TAU, x = a.x + Math.cos(t) * orbit, y = a.y + Math.sin(t) * orbit, big = s * (k % 3 ? 0.9 : 1.25);
      d.put('streak', x - Math.sin(t) * -30, y + Math.cos(t) * -30 * -1, 0.6, 3.4 * big, t - Math.PI / 2, a.second, 0.4, 0);
      d.put('shadow', x, y + 20 * big, big, big, 0, 'shadow', 0.4, 0);
      d.put('boulder', x, y, big, big, a.angle * 2 + k, k % 2 ? a.color : a.second, 1, 0);
    }
  },
  /** A boulder that has left the belt. */
  hurl(d, a) {
    const s = a.size / 42;
    d.put('streak', a.x - a.vx * 0.06, a.y - a.vy * 0.06, 0.9, 4 * s, a.angle, a.second, 0.7, 0);
    d.put('boulder', a.x, a.y, s, s, a.age * 14, a.color, 1, 0);
  },

  /** A ghost flame with a long tail, never still. */
  wisp(d, a) {
    const dx = a.tx - a.x, dy = a.ty - a.y, l = Math.hypot(dx, dy) || 1, s = a.size / 19, lift = Math.sin(a.age * 5 + a.seed) * 5;
    for (let k = 4; k >= 1; k--) d.put('ember', a.x - (dx / l) * 13 * k, a.y - (dy / l) * 13 * k + lift, s * (1.7 - k * 0.3), s * (1.9 - k * 0.3), 0, k % 2 ? a.second : a.color, 0.85 - k * 0.16, 0.3);
    d.put('glow', a.x, a.y + lift, s * 1.7, s * 1.7, 0, a.color, 0.75, 1);
    d.put('flame', a.x, a.y + lift, s, s * (1 + Math.sin(a.age * 31 + a.seed) * 0.14), Math.atan2(dy, dx), a.color, 1, 0.1);
  },

  /** Only a drawn circle: the cuts themselves are slashes. */
  iai(d, a) {
    d.put('ring', a.x, a.y, a.stats.reach / 44, a.stats.reach / 44, 0, a.color, 0.16, 0);
    for (let k = 0; k < 3; k++) d.put('slash', a.x, a.y + 14, 0.9, 1, a.age * (3 + k) + k * 2.1, a.second, 0.5, 0);
  },

  /** Seven long flames on each side, fanned out and beating. */
  wings(d, a) {
    const beat = Math.sin(a.age * 7) * 0.2;
    d.put('glow', a.x, a.y - 10, a.size / 26, a.size / 36, 0, a.color, 0.5, 1);
    for (const side of [-1, 1]) for (let layer = 0; layer < 2; layer++) for (let k = 0; k < 7; k++) {
      const t = -1.25 + k * 0.29 + beat * (1 - k / 9), long = a.size * (layer ? 0.62 : 1) * (1 - Math.abs(k - 2.2) * 0.09), s = long / 62;
      const x = a.x + side * (10 + Math.cos(t) * long * 0.56), y = a.y - 8 + Math.sin(t) * long * 0.56;
      d.put('flame', x, y, s, s * 0.62 * (1 + Math.sin(a.age * 23 + k * 2 + layer) * 0.08), side > 0 ? t : Math.PI - t, layer ? a.second : a.color, 0.96, 0.1);
    }
  },
  /** A burning feather in flight. */
  feather(d, a) {
    d.put('streak', a.x - a.vx * 0.04, a.y - a.vy * 0.04, 0.5, 2, a.angle, a.second, 0.7, 0.4);
    d.put('flame', a.x, a.y, a.size / 20, a.size / 26, a.angle, a.color, 1, 0.1);
  },

  /** The glow and slabs of lava at the ninja's feet. */
  magma(d, a) {
    const beat = 1 + Math.sin(a.age * 6) * 0.1;
    d.put('glow', a.x, a.y + 10, 3 * beat, 2.3 * beat, 0, a.color, 0.75, 1);
    for (let k = 0; k < 6; k++) { const t = k * 1.05 + a.age * 0.8; d.put('magma', a.x + Math.cos(t) * 36, a.y + 16 + Math.sin(t) * 24, 0.8, 0.7, t, a.color, 0.95, 0); }
  },
  /** Lava left where the ninja has walked. */
  pool(d, a) {
    const p = Math.min(1, a.age / 0.15, a.life / 0.6), s = a.size / 24;
    d.put('disc', a.x, a.y, a.size / 38, a.size / 48, 0, a.color, 0.5 * p, 0.3);
    d.put('magma', a.x, a.y, s * p, s * 0.78 * p * (1 + Math.sin(a.age * 6 + a.seed) * 0.06), a.seed, a.color, p, 0);
    for (let k = 0; k < 3; k++) { const t = (a.age * 0.8 + k / 3) % 1; d.put('ember', a.x + Math.sin(a.seed + k * 2.4) * a.size * 0.6, a.y - t * 34, 1.1 * (1 - t), 1.4 * (1 - t), 0, a.second, p, 0); }
  },
  /** A rock on a high arc, with its shadow where it will land. */
  bomb(d, a) {
    const t = 1 - a.life / a.max, x = a.tx + (a.x - a.tx) * t, y = a.ty + (a.y - a.ty) * t - Math.sin(t * Math.PI) * 170, s = a.size / 46;
    d.put('shadow', a.x, a.y, s * 2 * t, s * 2 * t, 0, 'shadow', 0.45, 0);
    for (let k = 1; k < 4; k++) d.put('ember', x - (a.x - a.tx) * 0.035 * k, y + 13 * k * (t < 0.5 ? 1 : -1), s * (1.5 - k * 0.3), s * (1.5 - k * 0.3), 0, a.second, 0.8, 0.3);
    d.put('boulder', x, y, s, s, a.age * 11, a.color, 1, 0);
  },

  /** Frost over the ground and snow driven across the whole picture. */
  winter(d, a, { viewW, viewH }) {
    const w = viewW * 0.75, h = viewH * 0.75;
    d.put('disc', a.x, a.y, viewW / 62, viewH / 56, 0, a.second, 0.4, 0);
    for (let k = 0; k < 90; k++) {
      const fast = 0.5 + ((k * 0.377) % 1) * 0.8, x = ((k * 0.618 + a.age * fast * 0.55) % 1) * 2 - 1, y = ((k * 0.283 + a.age * fast * 0.2) % 1) * 2 - 1;
      if (k % 3) d.put('streak', a.x + x * w, a.y + y * h, 0.35 * fast, 0.7 * fast, 0.36, k % 2 ? 'hot' : a.color, 0.8, 0);
      else d.put('dot', a.x + x * w, a.y + y * h, 0.7 * fast, 0.7 * fast, 0, a.second, 0.95, 0);
    }
  },
  /** An icicle on its way down. */
  icicle(d, a) {
    const fall = (a.life / a.max) * 360, s = a.size / 30;
    d.put('shadow', a.x, a.y + 8, s, s, 0, 'shadow', 0.4, 0);
    d.put('streak', a.x, a.y - fall - 80 * s, 1.1 * s, 3 * s, Math.PI / 2, a.second, 0.7, 0.3);
    d.put('shard', a.x, a.y - fall - 20, 2 * s, 1.7 * s, Math.PI / 2, a.color, 1, 0);
  },

  /** A dragon's head over the shoulder and the fire that pours out of it. */
  breath(d, a) {
    const { spread } = a.stats, cos = Math.cos(a.angle), sin = Math.sin(a.angle), n = 46;
    const other = a.blend && MERGES[a.blend.id].sprite; // in a merge, what the other part lends is breathed out too
    for (let k = 0; k < n; k++) {
      const t = (k / n + a.age * 1.9) % 1, side = Math.sin(k * 12.9 + Math.floor(k / n + a.age * 1.9) * 7.7), r = 46 + t * (a.r - 40), off = side * spread * (0.35 + t * 0.6);
      const x = a.x + Math.cos(a.angle + off) * r, y = a.y + Math.sin(a.angle + off) * r, s = 0.7 + t * 1.75;
      if (other && k % 2) d.put(other, x, y, s * 1.1, s * 1.1, a.angle + off + a.age * 5 + k, k % 4 === 1 ? a.blend.color : a.color, Math.min(1, (1 - t) * 3), 0);
      else d.put(k % 4 === 3 ? 'puff' : 'flame', x, y, s, s * 0.85, a.angle + off + side * 0.3, k % 3 === 0 ? 'flame' : k % 3 === 1 ? a.second : a.color, Math.min(1, (1 - t) * 3), 0.2);
    }
    d.put('glow', a.x + cos * 50, a.y + sin * 50, 2, 2, 0, a.second, 0.8, 1);
    d.put('dragon', a.x + cos * 12, a.y + sin * 12 - 8, 0.62, cos < 0 ? -0.62 : 0.62, a.angle, a.color, 1, 0);
  },

  /** Lights that circle the ninja. The trees are attacks of their own. */
  grove(d, a) {
    for (let k = 0; k < 7; k++) { const t = k * 0.9 + a.age * 1.3; d.put('ember', a.x + Math.cos(t) * 34, a.y + 14 + Math.sin(t) * 18, 0.7, 0.9, 0, k % 2 ? a.color : a.second, 0.9, 0); }
  },

  /** Black sand that turns around the ninja, and the spears it becomes. */
  thorns(d, a) {
    d.put('disc', a.x, a.y, a.r / 40, a.r / 40, 0, a.color, 0.28, 0);
    for (let k = 0; k < 22; k++) {
      const lane = 0.45 + ((k * 7) % 10) * 0.055, t = k * 2.4 + a.age * (6 - lane * 3);
      d.put('streak', a.x + Math.cos(t) * a.r * lane, a.y + Math.sin(t) * a.r * lane * 0.92, 0.42, 1.1, t + Math.PI / 2, k % 3 ? a.color : a.second, 0.9, 0);
    }
    for (const { angle, length, age } of a.trail ?? []) {
      const out = length * Math.min(1, age / 0.07), cos = Math.cos(angle), sin = Math.sin(angle), thin = Math.min(1, (0.3 - age) / 0.14);
      d.put('spire', a.x + cos * out * 0.5, a.y + sin * out * 0.5, 1.5 * thin, out / 76, angle + Math.PI / 2, a.color, 1, 0);
      d.put('star', a.x + cos * out, a.y + sin * out, 0.8 * thin, 0.8 * thin, age * 9, a.second, 1, 0);
    }
  },
};
