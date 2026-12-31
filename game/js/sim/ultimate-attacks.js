/**
 * The paths that never stop: attacks that belong to the player for as long as the jutsu is held.
 * Each works like those in sim/attacks.js. `a.stats` holds the path's own numbers.
 */
const TAU = Math.PI * 2;

/** `kit` lends the tools of sim/attacks.js: { strike, strikeCircle, ticked, found, bird }. */
export const ultimateAttacks = ({ strike, strikeCircle, ticked, found, bird }) => ({
  /** A standing ring of waves. What touches it is thrown outward. */
  seawall(world, a, dt) {
    const p = world.player, e = world.enemies;
    Object.assign(a, { x: p.x, y: p.y, r: a.size, angle: a.angle + dt * 1.4 });
    const n = world.grid.query(p.x, p.y, a.r + 26, found);
    for (let k = 0; k < n; k++) {
      const i = found[k], d = Math.hypot(e.x[i] - p.x, e.y[i] - p.y);
      if (d > a.r - 62) strike(world, a, i, a.damage, 0.24 / a.stats.haste);
      else strike(world, a, i, a.damage * 0.6, 0.4);
    }
    for (const s of world.shots.list) if (s.life > 0 && Math.abs(Math.hypot(s.x - p.x, s.y - p.y) - a.r) < 26) { s.life = 0; world.fx.burst(s.x, s.y, 3, a.second, { speed: 90, life: 0.3, size: 6 }); }
    const t = world.random() * TAU;
    world.fx.burst(p.x + Math.cos(t) * a.r, p.y + Math.sin(t) * a.r, 1, a.second, { speed: 130, rise: 90, size: 11, life: 0.5 });
  },

  /** A belt of boulders. One after another lets go, flies into the crowd and breaks. */
  belt(world, a, dt) {
    const p = world.player, { count, orbit, every } = a.stats;
    a.angle -= 2 * a.stats.haste * dt;
    for (let k = 0; k < count; k++) {
      const t = a.angle + (k / count) * TAU;
      a.x = p.x + Math.cos(t) * orbit;
      a.y = p.y + Math.sin(t) * orbit;
      strikeCircle(world, a, a.size, a.damage, 0.4, p.x, p.y);
    }
    if ((a.aim -= dt) <= 0) {
      a.aim = every / a.stats.haste;
      const spots = world.crowds(3), spot = spots[Math.floor(world.random() * spots.length)];
      if (spot) {
        a.turned = !a.turned;
        const t = Math.atan2(spot.y - p.y, spot.x - p.x) + (a.turned ? 0.3 : -0.3), x = p.x + Math.cos(t) * orbit, y = p.y + Math.sin(t) * orbit, go = Math.atan2(spot.y - y, spot.x - x);
        world.attacks.add('hurl', a.source, { x, y, angle: go, vx: Math.cos(go) * 640, vy: Math.sin(go) * 640, size: 78 * (a.size / 24), life: Math.max(0.12, Math.hypot(spot.x - x, spot.y - y) / 640), damage: a.damage * 2.2 });
      }
    }
    a.x = p.x;
    a.y = p.y;
  },
  /** A thrown boulder. It breaks where it was aimed. */
  hurl(world, a, dt) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    if (a.life > dt) return;
    strikeCircle(world, a, a.size);
    world.fx.pop(a.x, a.y, 'blast', a.color, a.size * 0.4, a.size, 0.3, { rot: a.seed });
    world.fx.burst(a.x, a.y, 9, a.second, { speed: 330, size: 13, sprite: 'splinter' });
    world.fx.shake = Math.max(world.fx.shake, 0.22);
    world.sound('blast');
  },

  wisp: (world, a, dt) => bird(world, a, dt),

  /** Cuts too quick to see: only the slash is left in the air. */
  iai(world, a, dt) {
    const p = world.player, e = world.enemies, { reach, length, every, haste } = a.stats;
    a.x = p.x;
    a.y = p.y;
    if ((a.aim -= dt) > 0) return;
    a.aim = every / haste;
    const n = world.grid.query(p.x, p.y, reach, found);
    if (!n) return;
    const i = found[Math.floor(world.random() * n)], x = e.x[i], y = e.y[i], angle = world.random() * Math.PI, cos = Math.cos(angle) * length / 2, sin = Math.sin(angle) * length / 2;
    world.fx.slashes.push({ x, y, angle: angle + (a.turned ? Math.PI : 0), length: length * 1.15, width: 2.2, life: 0.3, max: 0.3, color: a.color });
    a.turned = !a.turned;
    const m = world.grid.queryLine(x - cos, y - sin, x + cos, y + sin, a.size, found);
    for (let k = 0; k < m; k++) strike(world, a, found[k], a.damage, 0);
    world.fx.burst(x, y, 3, 'hot', { speed: 360, size: 9, sprite: 'spark', angle, cone: 0.4 });
    world.sound('slash');
  },

  /** Two wings of fire that beat on both sides, and the feathers they shed. */
  wings(world, a, dt) {
    const p = world.player;
    Object.assign(a, { x: p.x, y: p.y, r: a.size });
    if (ticked(a, dt, 0.2 / a.stats.haste)) for (const side of [-1, 1]) {
      a.x = p.x + side * a.size * 0.62;
      a.y = p.y - a.size * 0.1;
      strikeCircle(world, a, a.size * 0.66, a.damage, 0, p.x, p.y);
    }
    a.x = p.x;
    a.y = p.y;
    if ((a.aim -= dt) > 0) return;
    a.aim = a.stats.every / a.stats.haste;
    const n = a.stats.feathers;
    for (let k = 0; k < n; k++) {
      const t = a.seed + ((k + world.random() * 0.4) / n) * TAU;
      world.attacks.add('feather', a.source, { x: p.x, y: p.y, angle: t, vx: Math.cos(t) * 500, vy: Math.sin(t) * 500, size: 15, pierce: 4, life: 0.75, damage: a.damage * 1.5 });
    }
    a.seed += 0.4;
  },
  /** A burning feather, shed by the wings. */
  feather(world, a, dt) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    const n = world.grid.query(a.x, a.y, a.size, found);
    for (let k = 0; k < n && !a.dead; k++) if (strike(world, a, found[k]) && --a.pierce <= 0) a.dead = true;
  },

  /** Lava wells up under every step, and bombs arc out of the ninja. */
  magma(world, a, dt) {
    const p = world.player, { every, bombs, haste } = a.stats;
    a.x = p.x;
    a.y = p.y;
    if (!a.trail || Math.hypot(a.trail[0].x - p.x, a.trail[0].y - p.y) > a.size * 0.8 || a.age - a.trail[0].at > 1.6) {
      a.trail = [{ x: p.x, y: p.y, at: a.age }];
      world.attacks.add('pool', a.source, { x: p.x, y: p.y + 10, size: a.size, life: 3.6 * a.stats.lasting, damage: a.damage });
    }
    if (world.random() < dt * 14) world.fx.burst(p.x, p.y + 12, 1, a.second, { speed: 70, rise: 170, size: 12, spread: 24, sprite: 'ember' });
    if ((a.aim -= dt) > 0) return;
    a.aim = every / haste;
    const i = world.randomVisible();
    if (i < 0) return;
    const x = world.enemies.x[i], y = world.enemies.y[i];
    world.attacks.add('bomb', a.source, { x, y, tx: p.x, ty: p.y, size: a.size * 1.05, life: 0.5, damage: bombs / a.stats.base * a.damage });
  },
  /** Lava that stays behind and burns what steps in it. */
  pool(world, a, dt) { if (ticked(a, dt, 0.3)) strikeCircle(world, a, a.size, a.damage, 0); },
  /** Flies from (tx, ty) and lands on (x, y) when its life runs out. */
  bomb(world, a, dt) {
    if (a.life > dt) return;
    strikeCircle(world, a, a.size);
    world.fx.pop(a.x, a.y, 'blast', a.color, a.size * 0.4, a.size * 1.05, 0.32, { rot: a.seed });
    world.fx.burst(a.x, a.y, 7, a.second, { speed: 260, rise: 90, size: 13, sprite: 'ember' });
    world.sound('blast');
  },

  /** Snow over the whole view: it bites, slows, and every few seconds everything freezes. Icicles do the killing. */
  winter(world, a, dt) {
    const p = world.player, e = world.enemies, { every, icicle, freeze, haste, base } = a.stats;
    a.x = p.x;
    a.y = p.y;
    if (ticked(a, dt, 0.7)) for (let i = 0; i < e.count; i++) if (e.hp[i] > 0 && world.inView(i, 30)) {
      e.wet[i] = Math.max(e.wet[i], 0.9);
      strike(world, a, i, a.damage, 0);
    }
    if ((a.r -= dt) <= 0) {
      a.r = freeze;
      for (let i = 0; i < e.count; i++) if (e.hp[i] > 0 && !world.isBoss(i) && !e.elite[i] && world.inView(i, 30) && e.held[i] <= 0) { e.freeze[i] = 1.3; e.held[i] = 1.9; }
      world.fx.pop(p.x, p.y, 'ring', a.second, 30, 700, 0.7);
      world.sound('ice');
    }
    if ((a.aim -= dt) > 0) return;
    a.aim = every / haste;
    const i = world.randomVisible();
    if (i >= 0) world.attacks.add('icicle', a.source, { x: e.x[i], y: e.y[i], size: a.size, life: 0.26, damage: (icicle / base) * a.damage });
  },
  /** Falls on a demon and breaks. */
  icicle(world, a, dt) {
    if (a.life > dt) return;
    strikeCircle(world, a, a.size);
    world.fx.burst(a.x, a.y, 7, a.second, { speed: 300, size: 12, sprite: 'splinter' });
    world.fx.pop(a.x, a.y, 'puff', a.second, a.size * 0.4, a.size, 0.3, { rot: a.seed });
    world.sound('ice');
  },

  /** A cone of dragon fire. It swings to the closest demon, or to where the ninja faces. */
  breath(world, a, dt) {
    const p = world.player, e = world.enemies, { spread, haste } = a.stats;
    const want = world.aim(), diff = Math.atan2(Math.sin(want - a.angle), Math.cos(want - a.angle));
    a.angle += Math.max(-7 * dt, Math.min(7 * dt, diff));
    Object.assign(a, { x: p.x + Math.cos(a.angle) * 14, y: p.y - 14 + Math.sin(a.angle) * 14, r: a.size });
    if (!ticked(a, dt, 0.12 / haste)) return;
    const n = world.grid.query(p.x, p.y, a.size, found);
    for (let k = 0; k < n; k++) {
      const i = found[k], dx = e.x[i] - p.x, dy = e.y[i] - p.y, d = Math.hypot(dx, dy), off = Math.atan2(dy, dx) - a.angle;
      if (d < 60 || Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < spread) strike(world, a, i, a.damage, 0, p.x, p.y);
    }
    world.fx.burst(p.x + Math.cos(a.angle) * a.size * 0.9, p.y + Math.sin(a.angle) * a.size * 0.9, 1, a.second, { speed: 160, rise: 90, size: 14, sprite: 'ember', spread: 40 });
    world.sound('fire');
  },

  /** Plants a tree wherever the ninja has just been. */
  grove(world, a, dt) {
    const p = world.player, { every, jumps, stays, haste } = a.stats;
    a.x = p.x;
    a.y = p.y;
    if ((a.aim -= dt) > 0) return;
    a.aim = every / haste;
    world.attacks.add('tree', a.source, { x: p.x + (world.random() - 0.5) * 380, y: p.y + (world.random() - 0.5) * 260, size: a.size, life: stays, damage: a.damage, stats: { ...a.source.stats, jumps, shelters: true } });
    world.fx.burst(p.x, p.y + 16, 8, a.second, { speed: 160, rise: 120, size: 11 });
  },

  /** Spears of sand run out to the closest demons and through them. Shots break on the swarm around the ninja. */
  thorns(world, a, dt) {
    const p = world.player, e = world.enemies, { reach, count, shield, every, haste } = a.stats;
    Object.assign(a, { x: p.x, y: p.y, r: shield });
    world.shots.clearCircle(p.x, p.y, shield);
    a.trail ??= []; // the spears now out: { angle, length, age }
    for (const t of a.trail) t.age += dt;
    a.trail = a.trail.filter((t) => t.age < 0.3);
    if ((a.aim -= dt) > 0) return;
    a.aim = every / haste;
    const n = world.grid.query(p.x, p.y, reach, found), near = [];
    for (let k = 0; k < n; k++) near.push([found[k], (e.x[found[k]] - p.x) ** 2 + (e.y[found[k]] - p.y) ** 2]);
    near.sort((u, v) => u[1] - v[1]);
    const angles = [];
    for (const [i] of near) {
      const angle = Math.atan2(e.y[i] - p.y, e.x[i] - p.x);
      if (angles.every((o) => Math.abs(Math.atan2(Math.sin(o - angle), Math.cos(o - angle))) > 0.35)) angles.push(angle);
      if (angles.length === count) break;
    }
    for (const angle of angles) {
      a.trail.push({ angle, length: reach * 1.1, age: 0 });
      const m = world.grid.queryLine(p.x, p.y, p.x + Math.cos(angle) * reach * 1.1, p.y + Math.sin(angle) * reach * 1.1, a.size, found);
      for (let k = 0; k < m; k++) strike(world, a, found[k], a.damage, 0, p.x, p.y);
    }
    if (angles.length) world.sound('slash');
  },
});
