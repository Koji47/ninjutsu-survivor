/**
 * Escorts: in a merge of two pressed ultimate forms the ninja takes on one, and the other comes along.
 * ESCORTS[script](act) is named after the `art.script` it stands for in data/ultimates.js. It is a generator that runs every frame
 * until the form that leads is over. `act` belongs to the other jutsu and never moves the ninja.
 */
import { bite, waves } from './moves.js';
import { Serpent } from './serpent.js';
import { easeOut, TAU } from './timing.js';

const FOUND = [];

/** Runs `each(dt, time)` every frame, for good. */
function* always(each) {
  for (let time = 0; ;) {
    const dt = yield;
    time += dt;
    each(dt, time);
  }
}
/** True once every `seconds`. */
function beat(seconds) {
  let left = 0;
  return (dt) => ((left -= dt) > 0 ? false : ((left = seconds), true));
}
/** Draws demons toward (x, y), and round it. */
function drag({ world }, x, y, reach, pull, dt) {
  const e = world.enemies, n = world.grid.query(x, y, reach, FOUND);
  for (let k = 0; k < n; k++) {
    const i = FOUND[k], dx = x - e.x[i], dy = y - e.y[i], d = Math.hypot(dx, dy);
    if (world.isBoss(i) || d < 30) continue;
    e.x[i] += ((dx - dy * 0.8) / d) * pull * dt;
    e.y[i] += ((dy + dx * 0.8) / d) * pull * dt;
  }
}

export const ESCORTS = {
  /** A cyclone around the ninja that pulses out typhoons. */
  *cyclone(act) {
    const { stage, player: p, world, held } = act, bitten = new Map(), pulse = beat(0.85);
    const coils = Array.from({ length: 8 }, (_, k) => stage.prop('coil', { color: k % 3 === 1 ? act.second : act.color, alpha: 0.5, h: k / 7, under: k < 5 }));
    yield* always((dt, time) => {
      const grow = easeOut(Math.min(1, time / 0.5));
      for (const c of coils) {
        const wide = (2.4 + c.h * 2.6) * grow * act.area;
        Object.assign(c, { x: p.x + Math.sin(time * 5 - c.h * 5) * 12, y: p.y + 44 - c.h * 150 * grow, sx: wide * (Math.sin(time * 23 + c.h * 17) > 0 ? 1 : -1), sy: 1.2 + c.h * 1.4 });
      }
      drag(act, p.x, p.y, 330 * act.area, 210, dt);
      bite(act, bitten, time, p.x, p.y, 130, 1, 0.25, { push: 0 });
      if (pulse(dt)) { world.attacks.add('ring', held, { life: 0.9, damage: act.power * 1.2 }); world.sound('wind'); }
    });
  },

  /** The ground breaks at the ninja's heels. */
  *colossus(act) {
    const { stage, fx, player: p, world } = act, step = beat(0.42), spikes = [];
    let foot = 0;
    yield* always((dt, time) => {
      for (const s of [...spikes]) { s.age += dt; s.sy = Math.min(1, s.age * 12, (0.5 - s.age) * 6); if (s.age > 0.5) { stage.remove(s); spikes.splice(spikes.indexOf(s), 1); } }
      if (!step(dt)) return;
      foot = 1 - foot;
      const x = p.x + (foot ? 50 : -50), y = p.y + 22;
      act.burst(x, y, 165, 1, { push: 260 });
      fx.pop(x, y, 'crater', act.color, 36, 66, 1.4, { ground: true });
      fx.pop(x, y, 'ring', act.color, 40, 185 * act.area, 0.4);
      for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU + time; spikes.push(stage.prop('spire', { x: x + Math.cos(a) * 125, y: y + Math.sin(a) * 95, color: k % 2 ? act.second : act.color, turn: Math.cos(a) * 0.5, sy: 0.1, age: 0 })); }
      fx.shake = Math.max(fx.shake, 0.5);
      world.sound('quake');
    });
  },

  /** Nine tails of fire behind the ninja, and ghost fire where it has been. */
  *ninetails(act) {
    const { stage, player: p, world, held } = act, throwing = beat(0.15), trail = beat(0.14), bitten = new Map();
    const tails = Array.from({ length: 9 }, (_, k) => stage.prop('flame', { color: k % 2 ? act.second : act.color, under: true, k }));
    yield* always((dt, time) => {
      const back = p.facing + Math.PI, open = easeOut(Math.min(1, time / 0.4));
      for (const t of tails) {
        const a = back + (t.k - 4) * 0.24 * open + Math.sin(time * 6 + t.k) * 0.08, long = (1.9 + (t.k % 2) * 0.5) * open;
        Object.assign(t, { x: p.x + Math.cos(a) * 62 * open, y: p.y - 12 + Math.sin(a) * 54 * open, turn: a, sx: long, sy: 0.75 * long });
      }
      bite(act, bitten, time, p.x + Math.cos(back) * 60, p.y + Math.sin(back) * 60, 95, 0.9, 0.22);
      if (trail(dt)) world.attacks.add('embers', held, { x: p.x, y: p.y + 8, size: 60, life: 2.4, damage: act.power * 0.5 });
      if (!throwing(dt)) return;
      const a = back + (world.random() - 0.5) * 2;
      world.attacks.add('seeker', held, { x: p.x, y: p.y, angle: a, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, life: 1.5, pierce: 4, seeded: true });
    });
  },

  /** A flock of swords, like two wings. */
  *skysword(act) {
    const { stage, player: p, world, home, held } = act, throwing = beat(0.16), bitten = new Map();
    const flock = Array.from({ length: 10 }, (_, k) => stage.prop('katana', { ...home, color: k % 2 ? act.second : act.color, sx: 0.95, sy: 0.95, row: 1 + (k >> 1), side: k % 2 ? 1 : -1 }));
    yield* always((dt, time) => {
      const a = p.facing, cos = Math.cos(a), sin = Math.sin(a), open = easeOut(Math.min(1, time / 0.4));
      for (const b of flock) {
        const back = b.row * 24 - 30, out = b.side * (60 + b.row * 24) * open + Math.sin(time * 9 + b.row) * 6, follow = 1 - Math.exp(-(26 - b.row * 1.6) * dt);
        b.x += (p.x - cos * back - sin * out - b.x) * follow;
        b.y += (p.y - sin * back + cos * out - b.y) * follow;
        b.turn = a;
        bite(act, bitten, time, b.x, b.y, 42, 0.9, 0.22);
      }
      if (!throwing(dt)) return;
      const t = a + (world.random() - 0.5) * 2.4;
      world.attacks.add('blade', held, { x: p.x, y: p.y, angle: t, vx: Math.cos(t) * 620, vy: Math.sin(t) * 620, life: 0.7, pierce: 6, size: 24, damage: act.power * 0.9 });
      act.slash(p.x + cos * 40, p.y + sin * 40, t, 200, 0.8, 0.18);
      world.sound('slash');
    });
  },

  /** Two phoenixes at the ninja's sides. */
  *phoenix(act) {
    const { stage, player: p, world, held } = act, trail = beat(0.2), bitten = new Map();
    const birds = [-1, 1].map((side) => stage.prop('phoenix', { ...act.home, color: side > 0 ? act.color : act.second, sx: 0.6, sy: 0.6, side }));
    yield* always((dt, time) => {
      const a = p.facing, sway = Math.sin(time * 3) * 26;
      for (const b of birds) {
        const out = b.side * (120 + sway), follow = 1 - Math.exp(-14 * dt), x = p.x - Math.sin(a) * out - Math.cos(a) * 20, y = p.y + Math.cos(a) * out - Math.sin(a) * 20;
        b.x += (x - b.x) * follow; b.y += (y - b.y) * follow;
        Object.assign(b, { turn: a, sy: 0.6 * (0.8 + Math.sin(time * 15 + b.side) * 0.3) });
        bite(act, bitten, time, b.x, b.y, 74, 1, 0.24);
        if (trail(dt)) world.attacks.add('embers', held, { x: b.x, y: b.y, size: 62, life: 2.2, damage: act.power * 0.5 });
      }
      const hero = world.player;
      hero.hp = Math.min(hero.maxHp, hero.hp + 4 * dt);
    });
  },

  /** Burning rock on everyone in sight. */
  *skyfall(act) {
    const { player: p, world, held } = act, falling = beat(0.17);
    yield* always((dt) => {
      if (!falling(dt)) return;
      const i = world.randomVisible(), t = world.random() * TAU, at = i >= 0 ? act.at(i) : { x: p.x + Math.cos(t) * 260, y: p.y + Math.sin(t) * 180 };
      world.attacks.add('drop', held, { ...at, size: 82 * act.area, damage: act.power * 1.3, life: 0.5 });
      world.sound('fall');
    });
  },

  /** Waves of snow under the ninja, and frost for those it passes. */
  *whiteride(act) {
    const { player: p, world } = act, e = world.enemies, freeze = beat(1.5), surf = waves(act, { x: p.x, y: p.y, reach: 190 * act.area, count: 5 });
    yield* always((dt, time) => {
      p.side = world.player.side;
      surf.roll(dt, p.facing, 0.72 * easeOut(Math.min(1, time / 0.4)), 300, 1);
      if (!freeze(dt) || time < 0.3) return;
      const n = world.grid.query(p.x, p.y, 380, FOUND);
      for (let k = 0; k < n; k++) { const i = FOUND[k]; if (!world.isBoss(i) && !e.elite[i] && e.held[i] <= 0) { e.freeze[i] = 1; e.held[i] = 1.6; } }
      act.fx.pop(p.x, p.y, 'ring', act.second, 40, 420, 0.5);
      world.sound('ice');
    });
  },

  /** A great dragon circling the ninja. */
  *rider(act) {
    const { stage, fx, player: p, world, home } = act, bitten = new Map(), storm = beat(0.3), dragon = new Serpent(stage, { ...home, color: act.color, length: 17, size: 1 });
    const start = p.facing;
    yield* always((dt, time) => {
      const a = start + time * 3.4, r = (150 + Math.sin(time * 2.3) * 34) * easeOut(Math.min(1, time / 0.6));
      dragon.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * 0.86);
      bite(act, bitten, time, dragon.x, dragon.y, 76, 1.2, 0.26, { push: 300 });
      for (const coil of dragon.coils()) bite(act, bitten, time, coil.x, coil.y, 42, 0.8, 0.26);
      if (!storm(dt)) return;
      const i = world.randomVisible();
      if (i < 0) return;
      const { x, y } = act.at(i);
      fx.arc(dragon.x, dragon.y, x, y, act.second, 3);
      act.burst(x, y, 50, 1, { push: 160, fx: { shock: 0.5 } });
      world.sound('lightning');
    });
  },

  /** Sacred trees wherever the ninja goes. */
  *worldtree(act) {
    const { fx, player: p, world, held } = act, plant = beat(0.6);
    yield* always((dt) => {
      if (!plant(dt)) return;
      const t = world.random() * TAU, x = p.x + Math.cos(t) * 130, y = p.y + Math.sin(t) * 100;
      world.attacks.add('tree', held, { x, y, size: 120 * act.area, life: 2.6, damage: act.power * 0.9, stats: { ...held.stats, jumps: 5, shelters: true } });
      fx.burst(x, y, 10, act.second, { speed: 200, rise: 120, size: 12 });
      fx.shake = Math.max(fx.shake, 0.2);
    });
  },

  /** Three small black suns in orbit. */
  *blacksun(act) {
    const { stage, player: p, world } = act, bitten = new Map(), size = 46 * act.area;
    const suns = [0, 1, 2].map((k) => ({ k, layers: [[act.second, 1.2], ['hot', 1.08], ['night', 1], ['night', 0.96]].map(([color, wide]) => stage.prop('disc', { ...act.home, color, wide })), pit: stage.prop('pit', { color: act.color, under: true, alpha: 0.7 }) }));
    yield* always((dt, time) => {
      for (const { k, layers, pit } of suns) {
        const a = time * 2.6 + (k / 3) * TAU, r = 165 * easeOut(Math.min(1, time / 0.5)), x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r * 0.84;
        for (const s of layers) Object.assign(s, { x, y, sx: (size * s.wide) / 38, sy: (size * s.wide) / 38 });
        Object.assign(pit, { x, y, sx: size / 19, sy: size / 21, turn: -time * 6 });
        drag(act, x, y, 190, 230, dt);
        bite(act, bitten, time, x, y, 62, 1, 0.2, { push: 0 });
        world.shots.clearCircle(x, y, 90);
      }
    });
  },
};
