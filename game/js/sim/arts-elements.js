/**
 * The secret arts of the five elements. Each is a generator that plays out over many frames, see sim/timing.js.
 */
import { bite, waves } from './moves.js';
import { Serpent } from './serpent.js';
import { easeIn, easeOut, lerp, over, TAU, wait } from './timing.js';

const FOUND = [];

/** Choreography, part one. `act` is described in sim/arts.js. */
export const ELEMENT_ARTS = {
  /** The ninja is the lightning: a zigzag of cuts that ends at the last demon, and then every line goes off. */
  *lightning(act) {
    const { stage, fx, player: p, world, home, held } = act;
    const cuts = 4 + held.level;
    const path = [{ ...home }];
    const visited = new Map(), way = act.steering(); // it always sets off the way the player is heading
    stage.set({ pace: 0.35, zoom: 1.04, lines: 0.6 });
    p.pose = 'slash';
    for (let k = 0; k < cuts; k++) {
      const from = path[path.length - 1];
      const i = farthest(world, from, visited, home, way);
      if (i < 0) break;
      visited.set(world.enemies.id[i], true);
      const foe = act.at(i), angle = Math.atan2(foe.y - from.y, foe.x - from.x);
      const to = { x: foe.x + Math.cos(angle) * 46, y: foe.y + Math.sin(angle) * 46 };
      yield* dash(act, from, to, 0.05);
      act.cut(from.x, from.y, to.x, to.y, 48, 1, { push: 200 });
      fx.arc(from.x, from.y, to.x, to.y, act.color, 4);
      act.slash(foe.x, foe.y, angle + (k % 2 ? 1 : -1) * 0.9, 190, 1.1);
      fx.pop(foe.x, foe.y, 'star', act.color, 20, 70, 0.2, { rot: k });
      fx.burst(foe.x, foe.y, 7, act.second, { speed: 420, size: 10, sprite: 'spark', angle, cone: 0.7 });
      fx.shake = Math.max(fx.shake, 0.45);
      world.sound('slash');
      stage.freeze(0.03);
      path.push(to);
    }
    if (path.length === 1) { // nobody in reach: one dash ahead
      const a = way, to = { x: home.x + Math.cos(a) * 260, y: home.y + Math.sin(a) * 260 };
      yield* dash(act, home, to, 0.07);
      path.push(to);
    }
    act.release();
    yield* wait(0.14);
    for (let k = 1; k < path.length; k++) {
      const a = path[k - 1], b = path[k];
      fx.arc(a.x, a.y, b.x, b.y, act.color, 4.4);
      act.cut(a.x, a.y, b.x, b.y, 74, 0.8, { push: 420, fx: { shock: 1 } });
      if (k < path.length - 1) fx.pop(b.x, b.y, 'blast', act.color, 40, 105, 0.35, { rot: k });
    }
    const end = path[path.length - 1];
    act.impact(end.x, end.y, 90, { sound: 'thunder' });
    yield* wait(0.15);
  },

  /** A dragon pours out of the ninja's hands, hunts through the crowds and dives on the thickest. */
  *fire(act) {
    const { stage, fx, player: p, world, home, held } = act;
    const dragon = new Serpent(stage, { ...home, y: home.y - 20, color: act.color, length: 15 + held.level, size: 1.05 });
    const stops = world.crowds(2 + (held.level >= 3));
    world.sound('roar');
    fx.shake = 0.5;
    let heading = p.side > 0 ? 0 : Math.PI;
    const bitten = new Map();
    let clock = 0, reach = 70;
    const fly = (turnTo, turnRate, speed, dt) => {
      const diff = Math.atan2(Math.sin(turnTo - heading), Math.cos(turnTo - heading));
      heading += Math.max(-turnRate * dt, Math.min(turnRate * dt, diff));
      clock += dt;
      dragon.moveTo(dragon.x + Math.cos(heading) * speed * dt, dragon.y + Math.sin(heading) * speed * dt);
      bite(act, bitten, clock, dragon.x, dragon.y, reach, 1);
      for (const coil of dragon.coils()) bite(act, bitten, clock, coil.x, coil.y, 34, 0.45);
      fx.burst(dragon.x - Math.cos(heading) * 30, dragon.y - Math.sin(heading) * 30, 2, act.color, { speed: 150, rise: 120, size: 15, life: 0.6, sprite: 'ember', spread: 22 });
      if (world.random() < dt * 9) world.attacks.add('embers', act.held, { x: dragon.x, y: dragon.y, size: 46, life: 2.4, damage: act.power * 0.12 });
    };
    // One proud loop around its master, then the hunt.
    yield* over(0.5, (t, dt) => fly(heading + 1, 7.5, 760, dt));
    for (const stop of stops) {
      yield* over(0.42, (t, dt) => fly(Math.atan2(stop.y - dragon.y, stop.x - dragon.x), 9, 880, dt));
    }
    const prey = act.crowd();
    yield* over(0.5, (t, dt) => {
      if (Math.hypot(prey.x - dragon.x, prey.y - dragon.y) > 30) fly(Math.atan2(prey.y - dragon.y, prey.x - dragon.x), 14, 1000, dt);
    });
    dragon.remove();
    act.burst(dragon.x, dragon.y, 185, 2.2, { push: 520 });
    act.impact(dragon.x, dragon.y, 185, { sound: 'blast' });
    for (let k = 0; k < 6; k++) fx.pop(dragon.x + Math.cos(k) * 95, dragon.y + Math.sin(k) * 75, 'blast', k % 2 ? act.second : act.color, 20, 80, 0.45, { rot: k });
    fx.burst(dragon.x, dragon.y, 40, act.color, { speed: 520, rise: 160, life: 1, size: 18, sprite: 'ember' });
    yield* wait(0.2);
  },

  /** One draw of the blade: the ninja crosses the field and stands where the slash ends. Then it all falls apart. */
  *wind(act) {
    const { stage, fx, player: p, world, home, held } = act;
    const angle = act.steering(), cos = Math.cos(angle), sin = Math.sin(angle);
    const reach = Math.min(460 + held.level * 20, Math.min(world.viewW / 2 / Math.max(0.01, Math.abs(cos)), world.viewH / 2 / Math.max(0.01, Math.abs(sin))) + 120);
    const end = { x: home.x + cos * reach, y: home.y + sin * reach };
    const mid = { x: (home.x + end.x) / 2, y: (home.y + end.y) / 2 };
    if (Math.abs(cos) > 0.05) p.side = Math.sign(cos);
    stage.set({ pace: 0.35, zoom: 0.97, lines: 0.5 });
    p.pose = 'slash';
    world.sound('draw');
    yield* dash(act, home, end, 0.1);
    act.slash(mid.x, mid.y, angle, reach * 1.08, 2.8, 0.5);
    act.cut(home.x, home.y, end.x, end.y, 70, 1, { push: 200 });
    stage.freeze(0.07);
    yield* wait(0.05);
    act.release();
    p.gesture = 0;
    world.sound('sheath');
    const cuts = 4 + held.level * 2;
    for (let k = 0; k < cuts; k++) { // the cuts that nobody saw
      const t = (k + 0.5) / cuts, a = angle + (k % 2 ? 1 : -1) * (0.7 + world.random() * 0.7), half = 120 + world.random() * 70;
      const x = lerp(home.x, end.x, t), y = lerp(home.y, end.y, t);
      act.slash(x, y, a, half * 2.2, 1.2 + world.random() * 0.5, 0.26);
      act.cut(x - Math.cos(a) * half, y - Math.sin(a) * half, x + Math.cos(a) * half, y + Math.sin(a) * half, 42, 0.8, { push: 340 });
      world.sound('slash');
      yield* wait(0.022);
    }
    act.cut(home.x, home.y, end.x, end.y, 110, 1.4, { push: 480 });
    act.slash(mid.x, mid.y, angle, reach * 1.1, 4.2, 0.35, 'hot');
    act.impact(mid.x, mid.y, 120, { sound: 'impact' });
    yield* wait(0.15);
  },

  /** The ninja surfs the crest of a wave in any direction, steering it, and lands where it breaks. */
  *water(act) {
    const { stage, fx, player: p, world, home, held } = act, speed = 640;
    let heading = act.steering();
    if (Math.abs(Math.cos(heading)) > 0.1) p.side = Math.sign(Math.cos(heading));
    p.pose = 'slash';
    world.sound('wave');
    stage.set({ pace: 0.6, zoom: 0.94, lines: 0.3 });
    const surf = waves(act, { x: home.x, y: home.y, reach: 165 * act.area, count: 4 });
    const roll = (dt, height) => {
      const { x, y } = world.input;
      if (Math.hypot(x, y) > 0.2) {
        const diff = Math.atan2(y, x) - heading;
        heading += Math.max(-4.5 * dt, Math.min(4.5 * dt, Math.atan2(Math.sin(diff), Math.cos(diff))));
      }
      p.x += Math.cos(heading) * speed * dt;
      p.y += Math.sin(heading) * speed * dt;
      p.facing = heading;
      if (Math.abs(Math.cos(heading)) > 0.1) p.side = Math.sign(Math.cos(heading));
      surf.roll(dt, heading, height, speed, 0.7);
    };
    yield* over(0.13, (t, dt) => roll(dt, easeOut(t)));
    yield* over(0.62 + held.level * 0.03, (t, dt) => roll(dt, 1));
    yield* over(0.1, (t, dt) => { roll(dt, 1 - easeIn(t) * 0.8); });
    surf.remove();
    const { x, y } = p, cos = Math.cos(heading) * 40, sin = Math.sin(heading) * 40;
    act.release();
    act.burst(x + cos, y + sin, 220, 2.6, { push: 560 });
    act.impact(x + cos, y + sin, 190, { sound: 'crash' });
    for (let k = 0; k < 10; k++) fx.pop(x + Math.cos(k * 0.63) * 130, y + Math.sin(k * 0.63) * 110, 'puff', k % 2 ? act.color : 'hot', 30, 72, 0.6, { rot: k });
    fx.burst(x, y, 50, act.second, { speed: 560, rise: 200, life: 0.9, size: 14 });
    yield* wait(0.2);
  },

  /** Shadow Step: a short dash through anything, quiet and quick. Steered by the player, like every art that moves the ninja. */
  *step(act) {
    const { player: p, world, home, fx } = act;
    const a = act.steering(), to = { x: home.x + Math.cos(a) * 215, y: home.y + Math.sin(a) * 215 };
    p.pose = 'slash';
    world.sound('wind');
    yield* dash(act, home, to, 0.1);
    act.release();
    act.cut(home.x, home.y, to.x, to.y, 40, 1, { push: 160 });
    act.slash((home.x + to.x) / 2, (home.y + to.y) / 2, a, 240, 1, 0.22);
    fx.burst(home.x, home.y, 8, act.color, { speed: 90, size: 18, sprite: 'puff' });
    world.trophies.onStep(act);
  },

  /** Up and out of the picture. A shadow. Then the ground breaks in rings. */
  *earth(act) {
    const { stage, fx, player: p, world, home, held } = act;
    const way = act.steering(), ahead = { x: home.x + Math.cos(way) * 250, y: home.y + Math.sin(way) * 250 };
    const prey = world.nearestTo(ahead.x, ahead.y, 90, new Map()); // the way the player heads, onto a demon if one stands about there
    const land = prey < 0 ? ahead : act.at(prey);
    p.pose = 'leap';
    world.sound('leap');
    fx.burst(p.x, p.y + 16, 18, act.color, { speed: 260, size: 22, sprite: 'puff', life: 0.6 });
    fx.shake = 0.5;
    stage.set({ pace: 0.5, zoom: 0.92, lines: 0 });
    yield* over(0.16, (t) => { p.lift = 620 * easeIn(t); p.turn = p.side * t * 5; });
    const shadow = stage.prop('disc', { x: land.x, y: land.y, color: 'shadow', under: true, alpha: 0.75, sx: 0.3, sy: 0.24 });
    const rock = stage.prop('peak', { x: land.x, y: land.y - 900, color: act.color, turn: Math.PI });
    stage.anchor = { ...land };
    Object.assign(p, land);
    yield* over(0.24, (t) => { shadow.sx = 0.3 + t * 3; shadow.sy = shadow.sx * 0.78; });
    p.turn = 0;
    p.pose = 'slash';
    stage.set({ zoom: 1.2, lines: 1 });
    world.sound('fall');
    yield* over(0.1, (t) => { p.lift = lerp(620, 0, easeIn(t)); rock.y = land.y - lerp(900, 62, easeIn(t)); });
    act.release();
    act.burst(land.x, land.y, 130, 2.6, { push: 480 });
    act.impact(land.x, land.y, 175, { hold: 0.1, shake: 1.5, sound: 'quake' });
    fx.pop(land.x, land.y + 8, 'crater', act.color, 34, 62, 2.4, { ground: true });
    const spikes = [];
    for (let ring = 1; ring <= 3 + (held.level >= 3); ring++) {
      const r = 60 + ring * 74, n = 6 + ring * 5;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + ring * 0.4;
        spikes.push(stage.prop('spire', { x: land.x + Math.cos(a) * r, y: land.y + Math.sin(a) * r * 0.82, color: act.color, turn: Math.cos(a) * 0.45, sx: 0.9 + ring * 0.1, sy: 0.1, age: 0 }));
      }
      const n2 = world.grid.query(land.x, land.y, r + 42, FOUND);
      for (let k = 0; k < n2; k++) {
        const { x, y } = act.at(FOUND[k]);
        if (Math.hypot(x - land.x, y - land.y) > r - 44) act.hit(FOUND[k], 1.2, { x: land.x, y: land.y, push: 420 });
      }
      fx.shake = Math.max(fx.shake, 1.1);
      world.sound('blast');
      yield* over(0.1, (t, dt) => grow(spikes, dt));
    }
    yield* over(0.1, (t, dt) => grow(spikes, dt));
    yield* over(0.35, (t) => {
      rock.alpha = 1 - t;
      for (const s of spikes) s.sy = 1 - easeIn(t);
    });
  },
};



/** Pushes a row of spikes up out of the ground. */
function grow(spikes, dt) {
  for (const s of spikes) { s.age += dt; s.sy = Math.min(1.1, s.age * 14); }
}

/** Moves the ninja from a to b so fast that only afterimages show. */
export function* dash(act, a, b, seconds) {
  const { player: p } = act;
  if (Math.abs(b.x - a.x) > 4) p.side = Math.sign(b.x - a.x);
  const steps = 4;
  for (let k = 1; k <= steps; k++) act.ghost(0.16 + k * 0.045, act.color, lerp(a.x, b.x, k / steps), lerp(a.y, b.y, k / steps));
  yield* over(seconds, (t) => { p.x = lerp(a.x, b.x, t); p.y = lerp(a.y, b.y, t); });
}

/** An unvisited enemy a good leap away, so the path zigzags on toward `way`. Nobody behind the start is picked. */
function farthest(world, from, visited, home, way) {
  const cos = Math.cos(way), sin = Math.sin(way);
  const e = world.enemies;
  let best = -1, score = -Infinity;
  for (let i = 0; i < e.count; i++) {
    if (e.hp[i] <= 0 || !world.inView(i, -40) || visited.has(e.id[i])) continue;
    if (Math.abs(e.x[i] - home.x) > world.viewW * 0.45 || Math.abs(e.y[i] - home.y) > world.viewH * 0.42) continue;
    const ahead = (e.x[i] - home.x) * cos + (e.y[i] - home.y) * sin, aside = Math.abs((e.y[i] - home.y) * cos - (e.x[i] - home.x) * sin);
    if (ahead < 30 || aside > ahead + 90) continue;
    const d = Math.hypot(e.x[i] - from.x, e.y[i] - from.y);
    const s = ((e.x[i] - from.x) * cos + (e.y[i] - from.y) * sin) * 0.9 + (d < 70 ? -400 : -Math.abs(d - 270)) + (world.isBoss(i) ? 260 : 0) + world.random() * 130;
    if (s > score) { score = s; best = i; }
  }
  return best;
}
