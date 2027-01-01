/**
 * What the parts of a merged jutsu set off in each other's hits: a small piece of each tier 3 jutsu, at the spot that was hit.
 * How often is up to `MERGE_RULES.spark` in data/merges.js.
 */
import { MERGE_RULES } from '../data/merges.js';

const TAU = Math.PI * 2;
const found = [];

/** The numbers of `part` without what it gained by mastery, so that a spark never grows into the whole jutsu. */
const small = (part, more) => ({ ...part.stats, returns: false, kindles: false, shatters: false, leech: 0, ...more });
/** Damage of one hit, from a share of the strength that echoes have too. */
const power = (part, share) => part.stats.echo * share * MERGE_RULES.sparkPower;
/** Velocity at `angle`. */
const go = (angle, speed) => ({ angle, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed });
/** `count` attacks around a point, evenly turned from a random start. */
function around(world, part, kind, count, make) {
  const start = world.random() * TAU;
  for (let k = 0; k < count; k++) world.attacks.add(kind, part, { echo: true, ...make(start + (k / count) * TAU, k) });
}

/** One for each tier 3 jutsu: SPARKS[id](world, part, x, y). `part` is the live jutsu it comes from. */
export const SPARKS = {
  typhoon(world, part, x, y) {
    world.attacks.add('gale', part, { x, y, size: 118 * (part.stats.size / 310), life: 1, damage: power(part, 0.65), fx: { wet: 5, push: 190 }, echo: true });
  },
  stone(world, part, x, y) {
    around(world, part, 'hurl', 3, (t) => ({ x, y, ...go(t, 420), size: 62, life: 0.32, damage: power(part, 0.8) }));
  },
  foxfire(world, part, x, y) {
    around(world, part, 'seeker', 3, (t) => ({ x, y, ...go(t, 430), size: 20, life: 1.3, pierce: 3, damage: power(part, 0.7), stats: small(part) }));
  },
  steel(world, part, x, y) {
    around(world, part, 'blade', 4, (t) => ({ x: x - Math.cos(t) * 130, y: y - Math.sin(t) * 130, ...go(t, 760), size: 22, life: 0.36, pierce: 8, damage: power(part, 0.6) }));
  },
  phoenix(world, part, x, y) {
    world.attacks.add('embers', part, { x, y, size: 62, life: 1.8, damage: power(part, 0.3), echo: true });
    around(world, part, 'feather', 6, (t) => ({ x, y, ...go(t, 440), size: 15, life: 0.45, pierce: 3, damage: power(part, 0.55) }));
  },
  volcano(world, part, x, y) {
    const { x: tx, y: ty } = world.player;
    around(world, part, 'bomb', 3, (t, k) => ({ x: x + (k && Math.cos(t) * 70), y: y + (k && Math.sin(t) * 55), tx, ty, size: 64, life: 0.4 + k * 0.09, damage: power(part, 0.75) }));
  },
  avalanche(world, part, x, y) {
    around(world, part, 'icicle', 4, (t, k) => ({ x: x + (k && Math.cos(t) * 62), y: y + (k && Math.sin(t) * 50), size: 52, life: 0.22 + k * 0.05, damage: power(part, 0.6) }));
  },
  dragon(world, part, x, y) {
    const t = world.random() * TAU;
    world.attacks.add('dragon', part, { x, y, ...go(t, 330), size: 30, life: 2, damage: power(part, 1), stats: small(part, { length: 7 }), echo: true });
    world.fx.arc(x + 20, y - 220, x, y, part.second, 3);
  },
  sacredtree(world, part, x, y) {
    world.attacks.add('tree', part, { x, y, size: 82, life: 1.7, damage: power(part, 0.7), stats: small(part, { jumps: 3 }), echo: true });
  },
  ironsand(world, part, x, y) {
    world.attacks.add('vortex', part, { x, y, size: 105, life: 1.2, damage: power(part, 0.22), stats: small(part, { bursts: true }), echo: true });
  },
};

/** Behaviours of kinds that only sparks use, part of BEHAVIOURS in sim/attacks.js. */
export const mergeAttacks = ({ strikeCircle, ticked }) => ({
  /** A typhoon no taller than a house. It turns where it stands, draws demons round itself, then throws them off. */
  gale(world, a, dt) {
    const e = world.enemies, last = a.life <= dt;
    a.angle += 7 * dt;
    a.r = a.size * Math.min(1, a.age * 5 + 0.3);
    const n = world.grid.query(a.x, a.y, a.r, found);
    for (let k = 0; k < n; k++) {
      const i = found[k], dx = a.x - e.x[i], dy = a.y - e.y[i], d = Math.hypot(dx, dy);
      if (world.isBoss(i) || d < 18) continue;
      e.x[i] += ((dx * 0.5 - dy) / d) * 150 * dt;
      e.y[i] += ((dy * 0.5 + dx) / d) * 150 * dt;
    }
    const { push } = a.fx;
    a.fx.push = last ? push : 0;
    if (ticked(a, dt, 0.24) || last) strikeCircle(world, a, a.r, a.damage, 0);
    a.fx.push = push;
    if (last) world.fx.pop(a.x, a.y, 'ring', a.color, a.r * 0.4, a.r * 1.5, 0.35);
  },
});
