/**
 * The attacks that are in the world, and what each kind of them does.
 */
import { LIMITS } from '../config.js';
import { mergeAttacks } from './merge-attacks.js';
import { ultimateAttacks } from './ultimate-attacks.js';

/**
 * Everything a jutsu puts in the world: projectiles, zones, rings, beams.
 * An attack is a plain object with a `kind`; BEHAVIOURS[kind](world, attack, dt)
 * moves it and deals its damage. Drawing is separate, in render/attack-art.js.
 */
const found = []; // shared query buffer: behaviours never nest

const NOBODY = new Set();
const hitInfo = { source: null, attack: null, fx: null, ox: 0, oy: 0 };

/** Hits enemy i through attack a, at most once per `again` seconds. */
function strike(world, a, i, damage = a.damage, again = Infinity, ox = a.x, oy = a.y) {
  const id = world.enemies.id[i];
  if (a.hits.get(id) > world.time) return false;
  a.hits.set(id, world.time + again);
  hitInfo.source = a.source;
  hitInfo.attack = a;
  hitInfo.fx = a.fx;
  hitInfo.ox = ox;
  hitInfo.oy = oy;
  world.combat.hit(i, damage, hitInfo);
  return true;
}

/** Hits everything within `r` of the attack. Returns how many were in reach. */
function strikeCircle(world, a, r, damage, again, ox, oy) {
  const n = world.grid.query(a.x, a.y, r, found);
  for (let k = 0; k < n; k++) strike(world, a, found[k], damage, again, ox, oy);
  return n;
}

/** Moves an attack along its velocity. */
const move = (a, dt) => {
  a.x += a.vx * dt;
  a.y += a.vy * dt;
};

/** True `every` seconds, for damage that ticks. */
function ticked(a, dt, every) {
  if ((a.tick -= dt) > 0) return false;
  a.tick += every;
  return true;
}

/** The end of a fireball. */
function explode(world, a) {
  a.dead = true;
  world.fx.pop(a.x, a.y, 'blast', a.color, a.size * 0.45, a.size, 0.3, { rot: world.random() * 6 });
  world.fx.burst(a.x, a.y, 7, a.second, { speed: 190, size: 9, sprite: 'ember' });
  strikeCircle(world, a, a.size, a.damage);
  world.sound('blast');
  if (a.stats.trail) world.attacks.add('embers', a.source, { x: a.x, y: a.y, size: a.size * 0.75, life: 2, damage: a.damage * 0.3 });
}

/** Steers an attack's velocity toward a point. */
function steer(a, x, y, turn, speed, dt) {
  const want = Math.atan2(y - a.y, x - a.x);
  let diff = want - a.angle;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  a.angle += Math.max(-turn * dt, Math.min(turn * dt, diff));
  a.vx = Math.cos(a.angle) * speed;
  a.vy = Math.sin(a.angle) * speed;
}

/** One function for each kind of attack. To add one, give it a drawing of the same name in render/attack-art.js. */
export const BEHAVIOURS = {
  /** Flies until it touches something, then explodes. */
  bolt(world, a, dt) {
    move(a, dt);
    if (world.random() < 0.5) world.fx.burst(a.x, a.y, 1, a.color, { speed: 30, life: 0.35, size: 9, sprite: 'ember' });
    if (world.grid.query(a.x, a.y, 9, found)) explode(world, a);
  },

  /** Fire on the ground that burns whatever stands in it. */
  embers(world, a, dt) {
    if (ticked(a, dt, 0.5)) strikeCircle(world, a, a.size, a.damage, 0);
  },

  /** Cuts through enemies until `pierce` runs out. */
  blade(world, a, dt) {
    move(a, dt);
    const n = world.grid.query(a.x, a.y, a.size, found);
    for (let k = 0; k < n && !a.dead; k++) {
      // Push along the flight path rather than away from the blade's centre.
      if (strike(world, a, found[k], a.damage, Infinity, a.x - a.vx, a.y - a.vy) && --a.pierce <= 0) a.dead = true;
    }
  },

  /** A wide front that hits each enemy once. Some turn round halfway and hit again. */
  wave(world, a, dt) {
    move(a, dt);
    if (a.stats.returns && !a.turned && a.life < a.max / 2) {
      a.turned = true;
      a.vx *= -1;
      a.vy *= -1;
      a.angle += Math.PI;
      a.hits.clear();
    }
    const px = -Math.sin(a.angle) * a.size * 0.5, py = Math.cos(a.angle) * a.size * 0.5;
    const n = world.grid.queryLine(a.x - px, a.y - py, a.x + px, a.y + py, 16, found);
    for (let k = 0; k < n; k++) strike(world, a, found[k]);
    if (world.random() < 0.5) {
      const t = world.random() * 2 - 1;
      world.fx.burst(a.x + px * t, a.y + py * t, 1, a.color, { speed: 50, life: 0.4, size: 7 });
    }
  },

  /** Circles the player. Some stop enemy shots. */
  orb(world, a, dt) {
    a.angle += 2.7 * a.stats.haste * dt;
    a.x = world.player.x + Math.cos(a.angle) * a.stats.orbit;
    a.y = world.player.y + Math.sin(a.angle) * a.stats.orbit;
    strikeCircle(world, a, a.size, a.damage, 0.45 / a.stats.haste);
    if (a.stats.blocks) world.shots.clearCircle(a.x, a.y, a.size + 8);
  },

  /** Drifts and hurts what is below. A storm cloud also throws bolts. */
  cloud(world, a, dt) {
    move(a, dt);
    if (!ticked(a, dt, 0.4)) return;
    const n = strikeCircle(world, a, a.size, a.damage, 0);
    if (!n || !a.fx.shock || world.random() < 0.35) return;
    const e = world.enemies, i = found[Math.floor(world.random() * n)]; // a bolt picks someone below
    world.fx.arc(a.x + (world.random() - 0.5) * a.size, a.y - a.size * 0.7, e.x[i], e.y[i], a.second, 2.6);
    world.fx.pop(e.x[i], e.y[i], 'star', a.second, 10, 34, 0.16);
    strike(world, a, i, a.damage * 3, 0);
  },

  /** A ring that swells from the player and hits whatever its edge passes. */
  pulse(world, a, dt) {
    const t = 1 - a.life / a.max;
    a.x = world.player.x;
    a.y = world.player.y;
    a.r = a.size * (1 - (1 - t) ** 2);
    strikeCircle(world, a, a.r);
  },

  /** The same as a pulse, but drawn as steam. */
  puffs: (world, a, dt) => BEHAVIOURS.pulse(world, a, dt),

  /** Flies straight, through a few enemies. */
  shard(world, a, dt) {
    move(a, dt);
    const n = world.grid.query(a.x, a.y, a.size, found);
    for (let k = 0; k < n && !a.dead; k++) if (strike(world, a, found[k]) && --a.pierce <= 0) a.dead = true;
  },

  /** Holds and hurts a patch of ground. */
  roots(world, a, dt) {
    if (ticked(a, dt, 0.5)) strikeCircle(world, a, a.size, a.damage, 0);
  },

  /** Drags enemies to its centre and grinds them. Bosses are too heavy. */
  vortex(world, a, dt) {
    move(a, dt);
    const e = world.enemies;
    const n = world.grid.query(a.x, a.y, a.size, found);
    for (let k = 0; k < n; k++) {
      const i = found[k];
      if (world.isBoss(i)) continue;
      const dx = a.x - e.x[i], dy = a.y - e.y[i], d = Math.hypot(dx, dy);
      if (d < 12) continue;
      e.x[i] += (dx / d) * 110 * dt;
      e.y[i] += (dy / d) * 110 * dt;
    }
    if (ticked(a, dt, 0.4)) for (let k = 0; k < n; k++) {
      world.combat.hit(found[k], a.damage, { source: a.source, attack: a, fx: a.fx });
    }
    if (a.stats.bursts && a.life <= dt) world.combat.burst(a.x, a.y, a.size * 0.8, a.damage * 9, a.color, a.source);
  },

  /** Wanders around the view. Some grow with everything they defeat. */
  tornado(world, a, dt) {
    const p = world.player;
    if ((a.aim -= dt) <= 0) {
      a.aim = 1.1 + world.random();
      a.tx = p.x + (world.random() - 0.5) * world.viewW * 0.8;
      a.ty = p.y + (world.random() - 0.5) * world.viewH * 0.8;
    }
    steer(a, a.tx, a.ty, 3.2, 185 * a.stats.velocity, dt);
    move(a, dt);
    const growth = a.stats.grows ? Math.min(2, 1 + a.kills * 0.05) : 1;
    a.r = a.size * growth;
    strikeCircle(world, a, a.r, a.damage, 0.35);
    if (world.random() < 0.6) world.fx.burst(a.x, a.y, 1, a.second, { spread: a.r * 0.6, speed: 60, rise: 200, life: 0.6, size: 9, sprite: 'ember' });
  },

  /** A jagged line from (x, y) that lengthens, then stays hot. */
  crack(world, a, dt) {
    a.r = Math.min(a.stats.length, a.r + 620 * a.stats.velocity * dt);
    const x2 = a.x + Math.cos(a.angle) * a.r, y2 = a.y + Math.sin(a.angle) * a.r;
    const erupting = a.stats.erupts && a.life <= dt;
    if (ticked(a, dt, 0.45) || erupting) {
      const n = world.grid.queryLine(a.x, a.y, x2, y2, a.size * (erupting ? 1.8 : 1), found);
      for (let k = 0; k < n; k++) strike(world, a, found[k], a.damage * (erupting ? 2.2 : 1), 0);
    }
    if (erupting) for (let d = 40; d < a.r; d += 48) {
      const x = a.x + Math.cos(a.angle) * d, y = a.y + Math.sin(a.angle) * d;
      world.fx.pop(x, y, 'blast', a.color, 10, a.size * 1.5, 0.35, { rot: d });
      world.fx.burst(x, y, 2, a.second, { speed: 120, rise: 160, size: 10, sprite: 'ember' });
    }
  },

  /** Sweeps around the player like the hand of a clock. */
  beam(world, a, dt) {
    a.angle += 2.1 * a.stats.haste * dt;
    a.x = world.player.x;
    a.y = world.player.y;
    const x2 = a.x + Math.cos(a.angle) * a.stats.length, y2 = a.y + Math.sin(a.angle) * a.stats.length;
    const n = world.grid.queryLine(a.x, a.y, x2, y2, a.size, found);
    for (let k = 0; k < n; k++) strike(world, a, found[k], a.damage, 0.5 / a.stats.haste);
    if (world.random() < 0.7) world.fx.burst(x2, y2, 1, a.color, { speed: 130, life: 0.3, size: 8, sprite: 'spark' });
  },

  /** Rolls outward from the player and hits at its edge. Some come back in and hit again. */
  ring(world, a, dt) {
    a.x = world.player.x;
    a.y = world.player.y;
    const t = 1 - a.life / a.max;
    if (a.stats.returns && t > 0.55 && !a.turned) {
      a.turned = true;
      a.hits.clear();
    }
    a.r = a.stats.returns
      ? a.size * (t < 0.55 ? Math.sin((t / 0.55) * Math.PI / 2) : Math.cos(((t - 0.55) / 0.45) * Math.PI / 2))
      : a.size * Math.sin(t * Math.PI / 2);
    const n = world.grid.query(a.x, a.y, a.r + 14, found);
    const e = world.enemies;
    for (let k = 0; k < n; k++) {
      const i = found[k];
      if (Math.hypot(e.x[i] - a.x, e.y[i] - a.y) > a.r - 46 - e.radius[i]) strike(world, a, i);
    }
  },

  /** Hurts everything close to the player, several times a second. */
  aura(world, a, dt) {
    a.x = world.player.x;
    a.y = world.player.y;
    a.angle += 3 * dt;
    if (ticked(a, dt, 0.3 / a.stats.haste)) strikeCircle(world, a, a.size, a.damage, 0);
    if (a.stats.blocks) world.shots.clearCircle(a.x, a.y, a.size);
  },

  /** Hunts one enemy after another. Some return to the player, and hit again on the way. */
  seeker(world, a, dt) {
    const p = world.player;
    if (a.homing) {
      steer(a, p.x, p.y, 9, 540 * a.stats.velocity, dt);
      if (Math.hypot(p.x - a.x, p.y - a.y) < 24) a.dead = true;
    } else {
      const target = world.nearestTo(a.x, a.y, 260, a.hits);
      if (target >= 0) steer(a, world.enemies.x[target], world.enemies.y[target], 11, 470 * a.stats.velocity, dt);
      if (a.stats.returns && (a.pierce <= 0 || a.life < 0.9)) {
        a.homing = true;
        a.life = 1.2;
        a.pierce = 6;
        a.hits.clear();
      }
    }
    move(a, dt);
    const n = world.grid.query(a.x, a.y, a.size, found);
    for (let k = 0; k < n && !a.dead; k++) {
      const i = found[k];
      if (!strike(world, a, i, a.damage, Infinity, a.x - a.vx, a.y - a.vy)) continue;
      if (--a.pierce <= 0 && !(a.stats.returns && !a.homing)) a.dead = true;
      break;
    }
  },

  /** Holds what its roots reach, and throws lightning from its crown. */
  tree(world, a, dt) {
    const p = world.player;
    if (a.stats.shelters && Math.hypot(p.x - a.x, p.y - a.y) < a.size * 1.25) {
      p.hp = Math.min(p.maxHp, p.hp + 5 * dt);
      if (world.random() < dt * 9) world.fx.burst(p.x, p.y, 1, 'heal', { speed: 40, rise: 110, size: 8, spread: 14 });
    }
    if (a.age < 0.35 || !ticked(a, dt, 0.55)) return;
    strikeCircle(world, a, a.size, a.damage * 0.55, 0);
    const first = world.nearestTo(a.x, a.y, a.size * 1.9, NOBODY);
    if (first < 0) return;
    world.fx.arc(a.x, a.y - 74, world.enemies.x[first], world.enemies.y[first], a.second, 3);
    world.combat.chain(first, a.stats.jumps, a.damage, a.source, a.fx, 150, a.second);
  },

  /** A full-height wall of snow crossing the view. */
  flood(world, a, dt) {
    move(a, dt);
    a.y = world.player.y;
    const half = world.viewH * 0.6;
    const n = world.grid.queryLine(a.x, a.y - half, a.x, a.y + half, a.size, found);
    const e = world.enemies;
    for (let k = 0; k < n; k++) {
      const i = found[k];
      if (!strike(world, a, i, a.damage, Infinity, a.x - a.vx, e.y[i])) continue;
      if (a.fx.shock && world.random() < 0.3) world.fx.arc(e.x[i], e.y[i], a.x + (world.random() - 0.5) * 90, e.y[i] + (world.random() - 0.5) * 160, a.second);
    }
  },

  /** This one attack owns the whole ring of pillars. */
  pillars(world, a, dt) {
    const { count, orbit } = a.stats;
    const expiring = a.life <= dt;
    for (let k = 0; k < count; k++) {
      const t1 = a.angle + (k / count) * Math.PI * 2, t2 = a.angle + ((k + 2) / count) * Math.PI * 2;
      const x1 = a.x + Math.cos(t1) * orbit, y1 = a.y + Math.sin(t1) * orbit;
      const x2 = a.x + Math.cos(t2) * orbit, y2 = a.y + Math.sin(t2) * orbit;
      const n = world.grid.queryLine(x1, y1, x2, y2, a.size * 0.7, found);
      for (let j = 0; j < n; j++) strike(world, a, found[j], a.damage, 0.45, x1, y1);
      if (world.random() < dt * 9) world.fx.arc(x1, y1, x2, y2, a.color, 1.4);
      if (expiring && a.stats.shatters) scatter(world, a, x1, y1, 7, a.damage * 0.8);
    }
  },

  /** A rock falling on (x, y): it lands when its life runs out. */
  drop(world, a, dt) {
    if (a.life > dt) return;
    const { fx } = world;
    strikeCircle(world, a, a.size);
    fx.pop(a.x, a.y, 'blast', a.color, a.size * 0.4, a.size * 1.1, 0.4, { rot: a.seed });
    fx.burst(a.x, a.y, 16, a.second, { speed: a.size * 4, rise: 80, size: 14, sprite: 'splinter', life: 0.5 });
    fx.pop(a.x, a.y + 6, 'crater', a.color, a.size * 0.3, a.size * 0.5, 1.8, { ground: true });
    fx.shake = Math.max(fx.shake, 0.45);
    world.sound('blast');
    if (a.stats.shatters) scatter(world, a, a.x, a.y, 10, a.damage * 0.4);
  },

  /** A companion that dives from enemy to enemy and never strays far from the player. */
  bird(world, a, dt) {
    const p = world.player, e = world.enemies, pace = 360 * a.stats.haste;
    if ((a.aim -= dt) <= 0) {
      const prey = world.nearestTo(p.x + Math.cos(a.seed) * 90, p.y + Math.sin(a.seed) * 90, 330, a.hits);
      a.aim = 0.32 / a.stats.haste;
      a.seed += 2.4;
      if (prey >= 0) { a.tx = e.x[prey]; a.ty = e.y[prey]; } else {
        a.tx = p.x + Math.cos(a.seed) * 60;
        a.ty = p.y + Math.sin(a.seed) * 44;
      }
    }
    const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
    if (Math.hypot(p.x - a.x, p.y - a.y) > 700) { a.x = p.x; a.y = p.y; } else if (d > 5) {
      const go = Math.min(d, pace * dt);
      a.x += (dx / d) * go;
      a.y += (dy / d) * go;
      if (Math.abs(dx) > 3) a.r = Math.sign(dx); // which way it faces
    }
    strikeCircle(world, a, a.size + 6, a.damage, 0.5 / a.stats.haste, p.x, p.y);
  },

  /** Spikes burst up one after another along a line. */
  spikes(world, a, dt) {
    a.r = Math.min(a.stats.length, a.r + 900 * a.stats.velocity * dt);
    if (a.r >= a.stats.length && a.turned) return;
    a.turned = a.r >= a.stats.length;
    const n = world.grid.queryLine(a.x, a.y, a.x + Math.cos(a.angle) * a.r, a.y + Math.sin(a.angle) * a.r, a.size, found);
    for (let k = 0; k < n; k++) strike(world, a, found[k]);
  },

  /** A dragon that swims through the crowd. `trail` is where its head has been, newest first. */
  dragon(world, a, dt) {
    const p = world.player, speed = 330 * a.stats.haste, gap = 15 * (a.size / 40);
    if (!a.trail) { a.trail = [{ x: a.x, y: a.y }]; a.tx = a.x; a.ty = a.y; }
    if ((a.aim -= dt) <= 0) {
      a.aim = 1.1;
      const spots = world.crowds(3), spot = spots[Math.floor(world.random() * spots.length)];
      a.tx = spot ? spot.x : p.x + Math.cos(a.age + a.seed) * 160;
      a.ty = spot ? spot.y : p.y + Math.sin(a.age + a.seed) * 120;
    }
    if (Math.hypot(p.x - a.x, p.y - a.y) > 900) { a.x = p.x; a.y = p.y; a.trail.length = 0; }
    steer(a, a.tx, a.ty, 4.2, speed, dt);
    move(a, dt);
    const last = a.trail[0];
    if (!last || Math.hypot(a.x - last.x, a.y - last.y) >= gap) a.trail.unshift({ x: a.x, y: a.y });
    a.trail.length = Math.min(a.trail.length, a.stats.length + 1);
    if (!ticked(a, dt, 0.12)) return;
    strikeCircle(world, a, a.size, a.damage, 0.45);
    const { x, y } = a;
    for (let k = 3; k < a.trail.length; k += 3) { // its body hurts too
      a.x = a.trail[k].x;
      a.y = a.trail[k].y;
      strikeCircle(world, a, a.size * 0.55, a.damage * 0.6, 0.45);
    }
    a.x = x;
    a.y = y;
  },
};

Object.assign(BEHAVIOURS, ultimateAttacks({ strike, strikeCircle, ticked, found, bird: BEHAVIOURS.bird }), mergeAttacks({ strikeCircle, ticked }));

/** Shards that fly out from a point. */
export function scatter(world, a, x, y, count, damage, life = 0.6) {
  for (let s = 0; s < count; s++) {
    const angle = ((s + world.random() * 0.5) / count) * Math.PI * 2;
    world.attacks.add('shard', a.source, { x, y, angle, vx: Math.cos(angle) * 420, vy: Math.sin(angle) * 420, size: 12, pierce: 3, life, damage, seeded: true });
  }
}

/** Kinds that Duration keeps in the world for longer, and kinds that Flight speed makes faster. */
const LINGERS = new Set(['embers', 'cloud', 'roots', 'vortex', 'tornado', 'crack', 'tree', 'pillars', 'gale']);
const FLIES = new Set(['bolt', 'blade', 'wave', 'shard', 'seeker', 'flood', 'feather']);

/** The list of live attacks. Finished ones are kept in `spares` and used again, so a busy fight makes little garbage. */
export class Attacks {
  constructor(world) {
    this.world = world;
    this.list = [];
    this.spares = [];
  }

  /** Adds an attack for the held jutsu `source`; `props` override the defaults. */
  add(kind, source, props) {
    if (this.list.length >= LIMITS.attacks) this.dropOldest();
    const a = this.spares.pop() ?? { hits: new Map() };
    a.hits.clear();
    const { stats } = source;
    Object.assign(a, {
      kind, source, stats, fx: stats.fx, damage: stats.damage, size: stats.size ?? 0,
      x: this.world.origin.x, y: this.world.origin.y, vx: 0, vy: 0, angle: 0, r: 0,
      life: 1, delay: 0, age: 0, tick: 0, pierce: 0, kills: 0, aim: 0, tx: 0, ty: 0,
      persistent: false, turned: false, homing: false, seeded: false, dead: false, trail: null,
      color: source.color, second: source.second, echo: false, // `echo`: set off by an absorbed element or the other part of a merge, so it sets off nothing itself
      blend: null, // the jutsu whose look is mixed into it
      seed: this.world.random() * 1000,
    }, props);
    if (LINGERS.has(kind)) a.life *= stats.lasting;
    if (FLIES.has(kind)) { a.vx *= stats.velocity; a.vy *= stats.velocity; }
    a.max = a.life;
    this.list.push(a);
    return a;
  }

  /** At the cap, the oldest passing attack makes way for the new one. */
  dropOldest() {
    const index = this.list.findIndex((a) => !a.persistent);
    if (index >= 0) this.list[index].dead = true;
    this.clearDead();
  }

  /** `lasting`: only the attacks that stay for as long as the jutsu is held. */
  removeFrom(source, lasting = false) {
    for (const a of this.list) if (a.source === source && (!lasting || a.persistent)) a.dead = true;
    this.clearDead();
  }

  /** Closes the gaps left by finished attacks. */
  clearDead() {
    let kept = 0;
    for (const a of this.list) {
      if (a.dead) this.spares.push(a);
      else this.list[kept++] = a;
    }
    this.list.length = kept;
  }

  /** Moves every attack and lets it hit. Attacks still in `delay` wait their turn. */
  step(dt) {
    const { list, world } = this;
    const n = list.length; // attacks added during the step start next frame
    for (let k = 0; k < n && k < list.length; k++) {
      const a = list[k];
      if (a.dead) continue;
      if (a.delay > 0) { a.delay -= dt; continue; }
      BEHAVIOURS[a.kind](world, a, dt);
      a.age += dt;
      if (a.persistent) {
        if (a.hits.size > 1500) a.hits.clear();
      } else if ((a.life -= dt) <= 0) a.dead = true;
    }
    this.clearDead();
  }
}
