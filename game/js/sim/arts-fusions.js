/**
 * The secret arts of mixed jutsu, and the quiet dash of Shadow Step. ARTS in data/arts.js picks a script from here by name.
 */
import { ELEMENTS } from '../data/jutsu.js';
import { bite } from './moves.js';
import { Serpent } from './serpent.js';
import { easeIn, easeOut, lerp, over, TAU, wait } from './timing.js';

const FOUND = [];

/**
 * Choreography, part two. Except for the first two, these leave the player in
 * control: they play around the ninja, who keeps running.
 */
export const FUSION_ARTS = {
  /** The ninja burns away into a phoenix, flies where the player steers, and dives. */
  *firestorm(act) {
    const { stage, fx, player: p, world, home, held } = act;
    const bird = stage.prop('phoenix', { ...home, color: act.color, sx: 0.2, sy: 0.2 });
    let heading = act.steering(), clock = 0;
    p.fade = 1;
    world.sound('phoenix');
    act.impact(home.x, home.y, 80, { hold: 0.03, shake: 0.7, sound: 'fire' });
    stage.set({ pace: 0.75, zoom: 0.9, lines: 0.2 });
    const bitten = new Map();
    const fly = (size, dt) => {
      clock += dt;
      const { x, y } = world.input;
      if (Math.hypot(x, y) > 0.2) {
        const diff = Math.atan2(y, x) - heading;
        heading += Math.max(-7 * dt, Math.min(7 * dt, Math.atan2(Math.sin(diff), Math.cos(diff))));
      }
      p.x += Math.cos(heading) * 600 * dt;
      p.y += Math.sin(heading) * 600 * dt;
      p.facing = heading;
      if (Math.abs(Math.cos(heading)) > 0.1) p.side = Math.sign(Math.cos(heading));
      Object.assign(bird, { x: p.x, y: p.y, turn: heading, sx: size, sy: size * (0.86 + Math.sin(clock * 17) * 0.24) });
      bite(act, bitten, clock, p.x, p.y, 105 * size, 1, 0.3, { push: 380 });
      const tail = 120 * size;
      fx.burst(p.x - Math.cos(heading) * tail, p.y - Math.sin(heading) * tail, 3, act.second, { speed: 90, rise: 60, size: 15, life: 0.6, sprite: 'ember', spread: 34 });
      if (world.random() < dt * 16) world.attacks.add('embers', held, { x: p.x, y: p.y, size: 58, life: 2.6, damage: act.power * 0.1 });
    };
    yield* over(0.15, (t, dt) => fly(lerp(0.3, 1.15, t), dt));
    yield* over(0.95 + held.level * 0.05, (t, dt) => fly(1.15, dt));
    yield* over(0.1, (t, dt) => fly(lerp(1.15, 1.6, t), dt));
    stage.remove(bird);
    const { x, y } = p;
    act.release();
    act.burst(x, y, 230, 2, { push: 600 });
    act.impact(x, y, 220, { hold: 0.1, shake: 1.5 });
    for (let k = 0; k < 12; k++) fx.pop(x + Math.cos(k * 0.52) * 150, y + Math.sin(k * 0.52) * 115, 'blast', k % 2 ? act.second : act.color, 24, 88, 0.5, { rot: k });
    fx.burst(x, y, 60, act.second, { speed: 640, rise: 170, life: 1.1, size: 20, sprite: 'ember' });
    yield* wait(0.3);
  },

  /** Mist. Then one shadow strikes, then ten, and the real one stands where the last blow fell. */
  *steam(act) {
    const { stage, fx, player: p, world, home, held } = act;
    world.sound('steam');
    for (let k = 0; k < 14; k++) fx.pop(home.x + (world.random() - 0.5) * world.viewW, home.y + (world.random() - 0.5) * world.viewH, 'glow', act.color, 90, 190, 1.6, { ground: true });
    p.fade = 1;
    stage.set({ pace: 0.35, zoom: 1.04, lines: 0 });
    const strikes = 9 + held.level * 2, way = act.steering();
    // Strikes fall ahead of the ninja, each a little further than the last, so that they end up where the player was heading.
    const ahead = ({ x, y }) => (x - home.x) * Math.cos(way) + (y - home.y) * Math.sin(way);
    const near = ({ x, y }) => Math.abs(x - home.x) < world.viewW * 0.38 && Math.abs(y - home.y) < world.viewH * 0.36;
    for (let k = 0; k < strikes; k++) {
      const goal = (k / strikes) * 300 - 40, tries = Array.from({ length: 7 }, () => world.randomVisible()).filter((j) => j >= 0 && near(act.at(j)) && ahead(act.at(j)) > -50);
      if (!tries.length) {
        if (k === strikes - 1 && ahead(p) < 60) Object.assign(p, { x: home.x + Math.cos(way) * 220, y: home.y + Math.sin(way) * 220 }); // nobody there: the ninja still goes that way
        continue;
      }
      const i = tries.sort((u, v) => Math.abs(ahead(act.at(u)) - goal) - Math.abs(ahead(act.at(v)) - goal))[0];
      const { x, y } = act.at(i), a = world.random() * TAU;
      Object.assign(p, { side: Math.cos(a) > 0 ? 1 : -1, pose: 'slash', x: x - Math.cos(a) * 34, y: y - Math.sin(a) * 20 });
      act.ghost(0.4, 'self');
      act.ghost(0.22, act.color, x - Math.cos(a) * 66, y - Math.sin(a) * 40);
      act.slash(x, y, a + 0.5, 170, 1.1, 0.24);
      act.burst(x, y, 72, 1, { push: 200 });
      fx.burst(x, y, 4, 'hot', { speed: 380, size: 9, sprite: 'spark' });
      world.sound('slash');
      yield* wait(Math.max(0.03, 0.09 - k * 0.012));
    }
    act.release();
    // The shadows stand in a ring around the last blow, then cross the middle.
    const n = 10, r = 210, centre = { x: p.x, y: p.y }, shade = act.player;
    const ring = Array.from({ length: n }, (_, k) => ({ x: centre.x + Math.cos((k / n) * TAU) * r, y: centre.y + Math.sin((k / n) * TAU) * r * 0.85 }));
    shade.pose = 'cast';
    for (const spot of ring) { shade.side = spot.x < centre.x ? 1 : -1; act.ghost(0.35, 'self', spot.x, spot.y); }
    yield* wait(0.2);
    shade.pose = 'slash';
    ring.forEach((from, k) => {
      const to = { x: 2 * centre.x - from.x, y: 2 * centre.y - from.y };
      shade.side = from.x < centre.x ? 1 : -1;
      for (let s = 1; s < 6; s++) act.ghost(0.12 + s * 0.05, s === 5 ? 'self' : act.color, lerp(from.x, to.x, s / 5), lerp(from.y, to.y, s / 5));
      act.slash(centre.x, centre.y, (k / n) * TAU * 0.5 + 0.13, r * 2.5, 1.5, 0.35);
    });
    act.burst(centre.x, centre.y, r + 30, 2, { push: 520 });
    act.impact(centre.x, centre.y, 140, { hold: 0.1 });
    yield* wait(0.25);
  },

  /** A blow to the ground, and the ground hits back: molten fists, one after another, then a colossal one. */
  *lava(act) {
    const { stage, fx, player: p, world, home, held } = act;
    act.impact(home.x, home.y, 80, { hold: 0.04, shake: 0.8, sound: 'quake' });
    const spots = world.crowds(4 + held.level);
    const fists = [];
    const punch = (x, y, size) => {
      const reach = 88 * size;
      const fist = stage.prop(act.art.prop ?? 'fist', { x, y, color: act.color, sx: size, sy: size, turn: (world.random() - 0.5) * 0.3, age: 0, size, foot: y });
      fists.push(fist);
      act.burst(x, y, reach, size > 1.5 ? 2.6 : 1.5, { push: 460 });
      fx.pop(x, y + 14, 'crater', act.color, 30 * size, 50 * size, 2.2, { ground: true });
      fx.pop(x, y, 'blast', act.color, reach * 0.5, reach * 1.1, 0.35, { rot: x });
      fx.burst(x, y, 18, act.second, { speed: 330 * size, rise: 260, life: 0.9, size: 17, sprite: 'ember' });
      fx.shake = Math.max(fx.shake, 0.9);
      world.sound('blast');
    };
    const rise = (dt) => {
      for (const f of fists) {
        f.age += dt;
        const up = f.age < 0.1 ? easeOut(f.age / 0.1) : f.age > 0.75 ? 1 - easeIn(Math.min(1, (f.age - 0.75) / 0.25)) : 1;
        f.y = f.foot - 62 * f.size * up + 30 * f.size * (1 - up);
        f.sy = f.size * Math.max(0.02, up);
        f.alpha = up > 0.05 ? 1 : 0;
      }
    };
    for (const { x, y } of spots) {
      punch(x, y, 1);
      yield* over(0.13, (t, dt) => rise(dt));
    }
    const heart = act.crowd();
    yield* over(0.24, (t, dt) => { rise(dt); fx.shake = Math.max(fx.shake, 0.4 + t * 0.4); });
    punch(heart.x, heart.y, 2.1);
    act.impact(heart.x, heart.y, 210, { hold: 0.15, shake: 1.9, sound: 'quake' });
    yield* over(1, (t, dt) => rise(dt));
  },

  /** Four beats of a drum the size of the sky. Each ring runs further and hits harder than the one before. */
  *drums(act) {
    const { fx, player: p, world } = act;
    for (let beat = 1; beat <= 4; beat++) {
      const r = 130 + beat * 75, last = beat === 4;
      for (let k = 0; k < 8; k++) { // drums of light around the ninja
        const a = (k / 8) * TAU + beat * 0.4;
        fx.pop(p.x + Math.cos(a) * r * 0.75, p.y + Math.sin(a) * r * 0.6, 'star', k % 2 ? act.color : act.second, 24, 74, 0.3, { rot: k });
        fx.arc(p.x, p.y, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * 0.85, act.second, 2 + beat * 0.7);
      }
      for (const [from, to] of [[0.3, 1], [0.2, 0.8], [0.1, 0.6]]) fx.pop(p.x, p.y, 'ring', act.color, r * from, r * to * act.area, 0.4);
      act.burst(p.x, p.y, r, 0.55 + beat * 0.45, { push: 160 + beat * 90, fx: { shock: 0.9 } });
      fx.shake = Math.max(fx.shake, 0.4 + beat * 0.2);
      world.sound(last ? 'thunder' : 'clap');
      if (last) act.impact(p.x, p.y, r * 0.8, { hold: 0.1, shake: 1.6, sound: 'thunder' });
      yield* wait(last ? 0.3 : 0.26);
    }
  },

  /** Five pillars of light strike the points of a star, one element each. The lines between them close, and the star goes off. */
  *five(act) {
    const { stage, fx, player: p, world } = act, r = 250 * act.area;
    const heart = { x: p.x, y: p.y }, lights = [];
    const points = ELEMENTS.map((id, k) => ({ id, x: heart.x + Math.cos(-Math.PI / 2 + (k / 5) * TAU) * r, y: heart.y + Math.sin(-Math.PI / 2 + (k / 5) * TAU) * r * 0.82 }));
    fx.pop(heart.x, heart.y, 'seal', act.second, 40, r * 1.05, 2, { spin: 1.2, ground: true });
    for (const { id, x, y } of points) {
      for (const [color, width] of [[id, 4.6], [`${id}-2`, 2.8], ['hot', 1.4]]) lights.push(stage.prop('beam', { x, y: y - 420, turn: Math.PI / 2, sx: 21, sy: width, width, color }));
      act.burst(x, y, 150, 1.4, { push: 300 });
      act.impact(x, y, 130, { hold: 0.03, shake: 1, color: id, sound: 'blast' });
      fx.burst(x, y, 22, `${id}-2`, { speed: 480, rise: 160, size: 16, life: 0.8, sprite: 'splinter' });
      yield* over(0.15, () => lights.forEach((l) => { l.sy = Math.max(0.4, l.sy * 0.93); }));
    }
    for (let k = 0; k < 5; k++) { // the star
      const a = points[k], b = points[(k + 2) % 5];
      for (const width of [6, 3]) fx.arc(a.x, a.y, b.x, b.y, width > 4 ? a.id : 'hot', width);
      act.cut(a.x, a.y, b.x, b.y, 60, 1, { fx: { shock: 1.2 } });
    }
    world.sound('charge');
    yield* over(0.28, (t) => { fx.shake = Math.max(fx.shake, t * 0.8); });
    stage.remove(...lights);
    act.burst(heart.x, heart.y, 430, 4, { push: 700 });
    act.impact(heart.x, heart.y, 330, { hold: 0.13, shake: 2, color: act.second, sound: 'thunder' });
    points.forEach(({ id, x, y }, k) => {
      fx.pop(heart.x, heart.y, 'ring', id, 40 + k * 20, 300 + k * 90, 0.6 + k * 0.06);
      fx.pop(x, y, 'blast', id, 40, 150, 0.5, { rot: k });
      fx.burst(heart.x, heart.y, 16, id, { speed: 700, rise: 120, size: 18, life: 1, sprite: 'ember' });
    });
    yield* wait(0.3);
  },

  /** Light gathers between the hands until it is as big as the ninja. Then it is let go. */
  *plasma(act) {
    const { stage, fx, player: p, world, home, held } = act;
    const e = world.enemies;
    const aim = act.heading(), hand = (a) => ({ x: p.x + Math.cos(a) * 46, y: p.y + Math.sin(a) * 46 - 4 });
    const sun = stage.prop('sun', { ...hand(aim), color: act.color, sx: 0.1, sy: 0.1 });
    world.sound('charge');
    yield* over(0.36, (t, dt) => {
      Object.assign(sun, hand(aim));
      sun.sx = sun.sy = 0.12 + easeIn(t) * 0.95 + Math.sin(t * 60) * 0.05;
      sun.turn += dt * 9;
      fx.shake = Math.max(fx.shake, t * 0.4);
      for (let k = 0; k < 3; k++) {
        const a = world.random() * TAU, r = 150;
        fx.burst(sun.x + Math.cos(a) * r, sun.y + Math.sin(a) * r, 1, k ? act.color : act.second, { speed: 760, angle: a + Math.PI, cone: 0, life: 0.24, size: 12, sprite: 'ember', drag: 0.2 });
      }
    });
    stage.strike();
    stage.freeze(0.1);
    world.sound('beam');
    const length = 980, sweep = 0.42 + held.level * 0.06;
    const layers = [[act.second, 5.4], [act.color, 4.2], ['lightning', 2.7], ['hot', 1.7]].map(([color, width]) => stage.prop('beam', { color, width }));
    const hits = new Map();
    let clock = 0;
    yield* over(1.15, (t, dt) => {
      clock += dt;
      const a = aim + Math.sin((t - 0.5) * Math.PI) * sweep, swell = Math.min(1, t * 9, (1 - t) * 7);
      Object.assign(sun, hand(a), { turn: sun.turn + dt * 14 });
      sun.sx = sun.sy = (2 + Math.sin(clock * 50) * 0.12) * Math.max(0.2, swell);
      const x2 = sun.x + Math.cos(a) * length, y2 = sun.y + Math.sin(a) * length;
      layers.forEach((l, k) => Object.assign(l, { x: (sun.x + x2) / 2, y: (sun.y + y2) / 2, turn: a, sx: length / 40, sy: l.width * swell * (1 + Math.sin(clock * 46 + k) * 0.08) }));
      const n = world.grid.queryLine(sun.x, sun.y, x2, y2, 62 * swell * act.area, FOUND);
      for (let k = 0; k < n; k++) {
        const id = e.id[FOUND[k]];
        if (hits.get(id) > clock) continue;
        hits.set(id, clock + 0.1);
        act.hit(FOUND[k], 1, { x: sun.x, y: sun.y, push: 300 });
      }
      const along = world.random() * length * 0.6;
      fx.burst(sun.x + Math.cos(a) * along, sun.y + Math.sin(a) * along, 5, sparkColor(act, world), { speed: 420, size: 14, life: 0.45, sprite: 'ember', spread: 44 });
      fx.shake = Math.max(fx.shake, 0.5);
    });
    stage.remove(sun, ...layers);
    act.impact(sun.x, sun.y, 90, { hold: 0.05 });
    yield* wait(0.2);
  },

  /** Serpents unwind from the ninja in a widening spiral and meet head-on. */
  *typhoon(act) {
    const { stage, fx, world, home, player: p } = act;
    const heads = act.art.heads ?? 2;
    const pair = Array.from({ length: heads }, (_, k) => ({ turn: (k / heads) * TAU, body: new Serpent(stage, { ...home, color: k % 2 ? act.second : act.color, length: heads > 2 ? 14 : 19, size: 0.95 }) }));
    world.sound('roar');
    const bitten = new Map();
    let clock = 0;
    const spiral = (t, dt, reach) => {
      clock += dt;
      for (const s of pair) {
        s.turn += dt * (5.6 - reach * 0.006);
        s.body.moveTo(p.x + Math.cos(s.turn) * reach, p.y + Math.sin(s.turn) * reach * 0.8);
        bite(act, bitten, clock, s.body.x, s.body.y, 74, 1, 0.35);
        for (const coil of s.body.coils()) bite(act, bitten, clock, coil.x, coil.y, 36, 0.6, 0.35);
        fx.burst(s.body.x, s.body.y, 2, act.color, { speed: 170, rise: 60, size: 11, spread: 20 });
      }
    };
    yield* over(0.5, (t, dt) => spiral(t, dt, 40 + t * 110));
    yield* over(1.4, (t, dt) => spiral(t, dt, 150 + Math.sin(t * Math.PI * 0.8) * 170));
    const prey = act.crowd();
    yield* over(0.45, (t, dt) => {
      clock += dt;
      pair.forEach((s, k) => {
        const from = (s.from ??= { x: s.body.x, y: s.body.y }), u = easeIn(t), bow = Math.sin(t * Math.PI) * 130 * (k % 2 ? 1 : -1);
        s.body.moveTo(lerp(from.x, prey.x, u), lerp(from.y, prey.y, u) + bow);
        bite(act, bitten, clock, s.body.x, s.body.y, 74, 1, 0.35);
      });
    });
    pair.forEach((s) => s.body.remove());
    act.burst(prey.x, prey.y, 220, 3, { push: 620 });
    act.impact(prey.x, prey.y, 210, { hold: 0.13, sound: 'crash' });
    fx.burst(prey.x, prey.y, 60, act.second, { speed: 620, rise: 170, life: 1, size: 15 });
    for (let k = 0; k < 10; k++) fx.pop(prey.x + Math.cos(k * 0.63) * 130, prey.y + Math.sin(k * 0.63) * 105, 'puff', k % 2 ? act.color : 'hot', 30, 76, 0.6, { rot: k });
    yield* wait(0.2);
  },

  /** Two palms the size of houses rise out of the sand, one on each side of the crowd, and clap. */
  *sandstorm(act) {
    const { stage, fx, player: p, world } = act;
    const e = world.enemies, heart = act.crowd();
    const gap = 400, size = 1.7;
    const palms = [-1, 1].map((side) => stage.prop('palm', { x: heart.x + side * gap, y: heart.y + 120, color: act.color, sx: side * -size, sy: 0.02, side }));
    world.sound('quake');
    yield* over(0.34, (t) => {
      fx.shake = Math.max(fx.shake, 0.3);
      for (const h of palms) {
        h.sy = size * easeOut(t);
        h.y = heart.y + 120 * (1 - easeOut(t));
        fx.burst(h.x, heart.y + 130, 4, act.color, { speed: 170, rise: 130, size: 20, sprite: 'puff', spread: 60, life: 0.6 });
      }
    });
    yield* wait(0.08);
    world.sound('fall');
    yield* over(0.17, (t) => {
      const reach = lerp(gap, 58, easeIn(t));
      for (const h of palms) h.x = heart.x + h.side * reach;
      for (let i = 0; i < e.count; i++) { // nobody gets out
        const dx = e.x[i] - heart.x;
        if (e.hp[i] > 0 && !world.isBoss(i) && Math.abs(e.y[i] - heart.y) < 175 && Math.abs(dx) < gap && Math.abs(dx) > reach) e.x[i] = heart.x + Math.sign(dx) * reach;
      }
    });
    yield; // let the grid catch up with everyone who was swept
    act.cut(heart.x, heart.y - 130, heart.x, heart.y + 130, 105, 1.6, { push: 200 });
    act.impact(heart.x, heart.y, 220, { hold: 0.11, shake: 1.5, sound: 'clap' });
    for (let k = -4; k <= 4; k++) fx.pop(heart.x, heart.y + k * 36, 'puff', act.color, 40, 100, 0.7, { rot: k });
    fx.burst(heart.x, heart.y, 60, act.color, { speed: 680, life: 0.8, size: 18, sprite: 'splinter' });
    act.burst(heart.x, heart.y, 250, 0.7, { push: 640 });
    yield* over(0.5, (t) => {
      for (const h of palms) { h.y = heart.y + 190 * easeIn(t); h.sy = size * Math.max(0.01, 1 - easeIn(t)); h.alpha = 1 - t * t; }
    });
  },

  /** Blades form a crown over the ninja, hang there, and fall on the crowd one by one. */
  *tempest(act) {
    const { stage, fx, player: p, world, home, held } = act;
    const n = 14 + held.level * 3;
    const blades = [];
    const follow = () => { // the crown stays above the ninja
      for (const b of blades) Object.assign(b, { x: p.x + b.ox, y: p.y + b.oy, alpha: Math.min(1, b.alpha + 0.4) });
    };
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (k / n) * TAU;
      const b = stage.prop(act.art.prop ?? 'katana', { ox: Math.cos(a) * 128, oy: Math.sin(a) * 104 - 30, x: p.x, y: p.y, turn: a, color: act.color, alpha: 0, sx: 1, sy: 1 });
      blades.push(b);
      world.sound('ice');
      yield* over(0.016, follow);
      b.alpha = 1;
      fx.pop(b.x, b.y, 'star', act.color, 8, 30, 0.16, { rot: k });
    }
    world.sound('draw');
    yield* over(0.12, follow);
    const stuck = [];
    for (const [k, b] of blades.entries()) {
      const i = world.randomVisible();
      const to = i < 0 ? { x: home.x + (world.random() - 0.5) * 500, y: home.y + (world.random() - 0.5) * 300 } : act.at(i);
      const from = { x: b.x, y: b.y }, a = Math.atan2(to.y - from.y, to.x - from.x);
      act.slash((from.x + to.x) / 2, (from.y + to.y) / 2, a, Math.hypot(to.x - from.x, to.y - from.y) * 1.2, 0.8, 0.2);
      act.cut(from.x, from.y, to.x, to.y, 26, 0.7);
      act.burst(to.x, to.y, 64, 1, { push: 220 });
      Object.assign(b, { x: to.x - Math.cos(a) * 20, y: to.y - Math.sin(a) * 20, turn: a });
      stuck.push(b);
      fx.burst(to.x, to.y, 8, act.color, { speed: 360, size: 10, sprite: 'spark' });
      fx.shake = Math.max(fx.shake, 0.5);
      world.sound('slash');
      yield* wait(0.034);
    }
    yield* wait(0.15);
    for (let k = 0; k < stuck.length; k++) { // the blades find each other
      const a = stuck[k], b = stuck[(k + 1) % stuck.length];
      fx.arc(a.x, a.y, b.x, b.y, act.second, 3.6);
      act.cut(a.x, a.y, b.x, b.y, 44, 0.7, { fx: { shock: 1 } });
      fx.pop(a.x, a.y, 'blast', act.color, 20, 70, 0.35, { rot: k });
    }
    const heart = act.crowd();
    act.impact(heart.x, heart.y, 110, { sound: 'thunder' });
    yield* over(0.3, (t) => stuck.forEach((b) => { b.alpha = 1 - t; }));
  },

  /** A black pool, a slow pull, and then the teeth. */
  *quicksand(act) {
    const { stage, fx, player: p, world } = act;
    const e = world.enemies, heart = act.crowd(), r = 225;
    const pool = stage.prop('pit', { x: heart.x, y: heart.y, color: act.color, under: true, sx: 0.1, sy: 0.1 });
    world.sound('growl');
    const drag = (dt, pull) => {
      for (let i = 0; i < e.count; i++) {
        const dx = heart.x - e.x[i], dy = heart.y - e.y[i], d = Math.hypot(dx, dy);
        if (e.hp[i] <= 0 || world.isBoss(i) || d > r * 1.35 || d < 40) continue;
        e.x[i] += (dx / d) * pull * dt;
        e.y[i] += (dy / d) * pull * dt;
      }
    };
    yield* over(0.45, (t, dt) => {
      pool.sx = pool.sy = (easeOut(t) * r) / 40;
      pool.turn -= dt * 2.4;
      fx.shake = Math.max(fx.shake, 0.25);
      drag(dt, 230);
      fx.burst(heart.x, heart.y, 3, act.color, { speed: 60, spread: r * 0.7, rise: 90, size: 13, life: 0.6 });
    });
    const upper = stage.prop('jaw', { x: heart.x, color: act.color, sx: 2, sy: 2 });
    const lower = stage.prop('jaw', { x: heart.x, color: act.color, sx: 2, sy: -2 });
    const open = (gape) => { upper.y = heart.y - gape; lower.y = heart.y + gape; };
    yield* over(0.2, (t, dt) => { open(lerp(60, 205, easeOut(t))); upper.alpha = lower.alpha = Math.min(1, t * 3); drag(dt, 160); });
    yield* wait(0.1);
    yield* over(0.08, (t) => open(lerp(205, 78, easeIn(t))));
    act.burst(heart.x, heart.y, r, 1.7, { push: 0 });
    const n = world.grid.query(heart.x, heart.y, r, FOUND); // what is left gets swallowed
    for (let k = 0; k < n; k++) if (!world.isBoss(FOUND[k]) && e.hp[FOUND[k]] < e.maxHp[FOUND[k]] * 0.35) act.hit(FOUND[k], 30, { push: 0 });
    act.impact(heart.x, heart.y, 230, { hold: 0.11, shake: 1.5, sound: 'bite' });
    fx.burst(heart.x, heart.y, 50, act.color, { speed: 560, life: 0.8, size: 17, sprite: 'splinter' });
    yield* over(0.5, (t) => {
      open(78 - t * 30);
      upper.sy = 2 * (1 - easeIn(t));
      lower.sy = -upper.sy;
      upper.alpha = lower.alpha = 1 - t * t;
      pool.sx = pool.sy = (r / 40) * (1 - easeIn(t));
    });
  },

  /** Rain first, on everyone. Then the sky picks a place, and the water does the rest. */
  *current(act) {
    const { stage, fx, player: p, world, home } = act;
    const e = world.enemies;
    world.sound('rain');
    yield* over(0.45, () => {
      for (let k = 0; k < 9; k++) {
        const x = p.x + (world.random() - 0.5) * world.viewW * 1.1, y = p.y + (world.random() - 0.7) * world.viewH;
        act.slash(x, y, 1.75, 90 + world.random() * 60, 0.32, 0.12, act.second);
      }
    });
    for (let i = 0; i < e.count; i++) if (world.inView(i)) e.wet[i] = 6;
    const heart = act.crowd();
    yield* wait(0.1);
    const pillar = [[act.color, 5.5], [act.second, 3.6], ['hot', 2]].map(([color, width]) => stage.prop('beam', { x: heart.x, y: heart.y - 420, turn: Math.PI / 2, sx: 21, sy: width, width, color }));
    for (let k = 0; k < 5; k++) fx.arc(heart.x + (k - 2) * 50, heart.y - 620, heart.x + (k - 2) * 14, heart.y, act.second, 5);
    act.burst(heart.x, heart.y, 170, 3, { push: 520, fx: { shock: 1.4 } });
    act.impact(heart.x, heart.y, 210, { hold: 0.11, shake: 1.5, sound: 'thunder' });
    fx.pop(heart.x, heart.y + 8, 'crater', act.color, 50, 80, 3, { ground: true });
    // The charge runs outward through everyone who is wet, nearest first.
    const order = [];
    for (let i = 0; i < e.count; i++) if (e.hp[i] > 0 && world.inView(i, 40)) order.push({ id: e.id[i], x: e.x[i], y: e.y[i], d: Math.hypot(e.x[i] - heart.x, e.y[i] - heart.y) });
    order.sort((a, b) => a.d - b.d);
    let done = 0;
    yield* over(0.5, (t) => {
      pillar.forEach((l, k) => { l.sy = l.width * (1 - easeOut(t)) * (1 + Math.sin(t * 90 + k) * 0.15); });
      const index = new Map();
      for (let i = 0; i < e.count; i++) index.set(e.id[i], i);
      for (; done < order.length * t; done++) {
        const foe = order[done], i = index.get(foe.id);
        if (i === undefined || e.hp[i] <= 0) continue;
        const from = order[Math.floor(done * 0.55)];
        fx.arc(from.x, from.y, foe.x, foe.y, done % 3 ? act.color : act.second, 2);
        act.hit(i, 1, { x: heart.x, y: heart.y, push: 260 });
      }
    });
    stage.remove(...pillar);
    yield* wait(0.12);
  },

  /** A ring of frost runs out and everything stops. A snap of the fingers. */
  *crystal(act) {
    const { stage, fx, player: p, world, home } = act;
    const e = world.enemies;
    world.sound('ice');
    fx.pop(home.x, home.y, 'ring', act.color, 20, 760, 0.7);
    fx.pop(home.x, home.y, 'ring', 'hot', 20, 700, 0.75);
    const cells = [];
    yield* over(0.34, (t) => {
      for (let i = 0; i < e.count; i++) {
        if (e.hp[i] <= 0 || e.freeze[i] > 1.5 || !world.inView(i, 20) || Math.hypot(e.x[i] - home.x, e.y[i] - home.y) > t * 760) continue;
        e.freeze[i] = 3;
        if (cells.length < 260) cells.push(stage.prop('pillar', { x: e.x[i], y: e.y[i] - 4, color: act.color, alpha: 0.82, sx: e.scale[i] * (e.radius[i] / 15), sy: 0.1, tall: e.scale[i] * (e.radius[i] / 15) }));
      }
      for (const c of cells) c.sy = Math.min(c.tall * 1.05, c.sy + 0.16);
    });
    yield* wait(0.2);
    world.sound('snap');
    for (let k = 0; k < 7; k++) act.slash(home.x + (world.random() - 0.5) * 300, home.y + (world.random() - 0.5) * 200, k * 0.9, world.viewW * 1.2, 1.4, 0.5);
    yield* wait(0.06);
    stage.remove(...cells);
    for (const c of cells) fx.burst(c.x, c.y, 4, act.color, { speed: 400, life: 0.8, size: 14, sprite: 'splinter' });
    for (let i = 0; i < e.count; i++) if (e.hp[i] > 0 && world.inView(i, 30)) { e.freeze[i] = 0; act.hit(i, 1.8, { x: home.x, y: home.y, push: 420 }); }
    act.impact(home.x, home.y, 170, { hold: 0.08, shake: 1.7, sound: 'shatter' });
    yield* wait(0.3);
  },
};

/** One of the art's own colours, or white heat. */
const sparkColor = (act, world) => [act.color, act.second, 'hot'][Math.floor(world.random() * 3)];
