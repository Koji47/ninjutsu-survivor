/**
 * Ultimate forms the player presses: the `art` paths in data/ultimates.js. Those the ninja turns into are built on `form` below.
 */
import { bite, waves } from './moves.js';
import { Serpent } from './serpent.js';
import { easeIn, easeOut, over, TAU, wait } from './timing.js';

const FOUND = [];
const SOONEST = 0.8; // seconds a form lasts before a second press can end it

/**
 * The ninja takes another form and the player steers it, until it wears off or they press again.
 * `glide`: it always flies on and only turns, at `turn` radians a second. Otherwise it runs, `speed` times as fast as the ninja.
 * `each(dt, form)` runs every frame, with form.heading, form.moving, form.time and form.speed.
 */
function* form(act, { glide = 0, turn = 5.5, speed = 1.5 }, each) {
  const { player: p, world } = act;
  const f = { heading: act.steering(), moving: !!glide, time: 0, speed: glide };
  act.lasts = act.left = act.art.lasts * (1 + (world.mods.duration - 1) * 0.4);
  while (act.left > 0 && !(act.enough && f.time > SOONEST)) {
    const dt = yield, { x, y } = world.input, push = Math.min(1, Math.hypot(x, y));
    act.left -= dt;
    f.time += dt;
    if (glide) {
      if (push > 0.2) {
        const diff = Math.atan2(y, x) - f.heading;
        f.heading += Math.max(-turn * dt, Math.min(turn * dt, Math.atan2(Math.sin(diff), Math.cos(diff))));
      }
      p.x += Math.cos(f.heading) * glide * dt;
      p.y += Math.sin(f.heading) * glide * dt;
      p.facing = f.heading;
      if (Math.abs(Math.cos(f.heading)) > 0.1) p.side = Math.sign(Math.cos(f.heading));
    } else {
      f.speed = speed * push;
      world.movePlayer(dt * speed, world.input);
      f.moving = p.moving;
      f.heading = p.facing;
    }
    world.gems.attract(p.x, p.y, 170);
    each(dt, f);
  }
  act.left = 0;
  return f;
}

/** The last blow of a form: the ninja is back, and everything around them pays for it. */
function finale(act, r, share, { sound = 'crash', sprite = 'ember', push = 620 } = {}) {
  const { fx, world } = act, { x, y } = world.player;
  act.release();
  act.burst(x, y, r, share, { push });
  act.impact(x, y, r * 0.9, { hold: 0.13, shake: 1.8, sound });
  fx.pop(x, y, 'ring', act.second, 40, r * 2.2, 0.7);
  for (let k = 0; k < 12; k++) fx.pop(x + Math.cos(k * 0.52) * r * 0.62, y + Math.sin(k * 0.52) * r * 0.48, 'blast', k % 2 ? act.second : act.color, 24, 92, 0.5, { rot: k });
  fx.burst(x, y, 60, act.second, { speed: 700, rise: 150, life: 1.1, size: 19, sprite });
}

/** The burst of light as a form begins. */
function rise(act, sound) {
  const { fx, player: p, world } = act;
  act.stage.set({ pace: 1, dusk: 0.35, zoom: 0.8, lines: 0 });
  fx.pop(p.x, p.y, 'ring', act.color, 20, 420, 0.6);
  act.burst(p.x, p.y, 170, 1, { push: 520 });
  act.impact(p.x, p.y, 150, { hold: 0.08, shake: 1.2, sound });
}

/** One script for each `art.script` in data/ultimates.js. */
export const ULTIMATE_ARTS = {
  /** On the back of a dragon that goes where the player steers. */
  *rider(act) {
    const { stage, fx, player: p, world, home } = act, size = 1.35;
    const dragon = new Serpent(stage, { ...home, color: act.color, length: 21, size });
    dragon.trail = Array.from({ length: 9 }, (_, k) => ({ x: home.x - Math.cos(act.steering()) * k * 12, y: home.y - Math.sin(act.steering()) * k * 12 }));
    const bitten = new Map();
    let storm = 0;
    rise(act, 'roar');
    p.pose = 'cast';
    yield* form(act, { glide: 420, turn: 5 }, (dt, f) => {
      const lead = 74 * size; // the ninja sits behind the horns
      dragon.moveTo(p.x + Math.cos(f.heading) * lead, p.y + Math.sin(f.heading) * lead);
      p.lift = 30 + Math.sin(f.time * 7) * 5;
      bite(act, bitten, f.time, dragon.x, dragon.y, 92, 1.3, 0.28, { push: 420 });
      for (const coil of dragon.coils()) bite(act, bitten, f.time, coil.x, coil.y, 48, 0.8, 0.28);
      if (world.random() < 0.4) fx.burst(dragon.x, dragon.y, 1, act.second, { speed: 170, rise: 90, size: 12, spread: 30 });
      if ((storm -= dt) > 0) return;
      storm = 0.16;
      const i = world.randomVisible();
      if (i < 0) return;
      const { x, y } = act.at(i);
      fx.arc(dragon.x, dragon.y, x, y, act.second, 3.4);
      act.burst(x, y, 52, 1, { push: 200, fx: { shock: 0.6 } });
      fx.pop(x, y, 'star', act.second, 16, 60, 0.2, { rot: x });
      world.sound('lightning');
    });
    dragon.remove();
    finale(act, 260, 3, { sound: 'thunder' });
    yield* wait(0.3);
  },

  /** The eye of a cyclone as wide as a house. It drags demons in while the ninja runs. */
  *cyclone(act) {
    const { stage, fx, player: p, world } = act, e = world.enemies, reach = 380 * act.area, core = 165;
    const coils = Array.from({ length: 11 }, (_, k) => stage.prop('coil', { color: k % 3 === 1 ? act.second : act.color, alpha: 0.72, h: k / 10 }));
    const ground = stage.prop('pit', { color: act.color, under: true, alpha: 0.5 });
    const bitten = new Map();
    rise(act, 'wind');
    p.pose = 'slash';
    yield* form(act, { speed: 1.75 }, (dt, f) => {
      const grow = easeOut(Math.min(1, f.time / 0.5));
      p.lift = 26 * grow + Math.sin(f.time * 6) * 4;
      Object.assign(ground, { x: p.x, y: p.y + 14, sx: 5.4 * grow, sy: 4.4 * grow, turn: 0 });
      for (const c of coils) {
        const wide = (1.7 + c.h * 3.7) * grow * act.area * (1 + Math.sin(f.time * 15 + c.h * 9) * 0.07);
        Object.assign(c, { x: p.x + Math.sin(f.time * 5 - c.h * 5) * 16, y: p.y + 40 - c.h * 220 * grow, sx: wide * (Math.sin(f.time * 23 + c.h * 17) > 0 ? 1 : -1), sy: 1.3 + c.h * 1.7 });
      }
      const n = world.grid.query(p.x, p.y, reach, FOUND);
      for (let k = 0; k < n; k++) {
        const i = FOUND[k], dx = p.x - e.x[i], dy = p.y - e.y[i], d = Math.hypot(dx, dy);
        if (world.isBoss(i) || d < 40) continue;
        const pull = 330 * dt; // round and in
        e.x[i] += (dx / d) * pull - (dy / d) * pull * 0.9;
        e.y[i] += (dy / d) * pull + (dx / d) * pull * 0.9;
      }
      world.shots.clearCircle(p.x, p.y, core * act.area);
      bite(act, bitten, f.time, p.x, p.y, core, 1, 0.2, { push: 0 });
      for (let k = 0; k < 3; k++) { const a = world.random() * TAU, r = 90 + world.random() * 150; fx.burst(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 1, k ? act.second : act.color, { speed: 460, angle: a + 1.9, cone: 0.2, rise: 60, size: 13, life: 0.5 }); }
    });
    stage.remove(ground, ...coils);
    finale(act, 330, 4.5, { sound: 'crash', sprite: 'dot', push: 900 });
    yield* wait(0.3);
  },

  /** A giant of stone. Each step breaks the ground. */
  *colossus(act) {
    const { stage, fx, player: p, world, home } = act;
    const giant = stage.prop('colossus', { ...home, color: act.color, sx: p.side, sy: 0.1 });
    const spikes = [];
    let step = 0.3, foot = 0;
    rise(act, 'quake');
    p.fade = 1;
    yield* form(act, { speed: 1.25 }, (dt, f) => {
      const up = easeOut(Math.min(1, f.time / 0.35)), swing = 1 - step / 0.36;
      Object.assign(giant, { x: p.x, y: p.y - 74 * up - Math.sin(swing * Math.PI) * 12, sx: 1.25 * p.side, sy: 1.25 * up, frame: foot, turn: Math.sin(swing * Math.PI) * 0.05 * (foot ? 1 : -1) });
      for (const s of [...spikes]) { s.age += dt; s.sy = Math.min(1, s.age * 12, (0.5 - s.age) * 6); if (s.age > 0.5) { stage.remove(s); spikes.splice(spikes.indexOf(s), 1); } }
      if ((step -= dt) > 0) return;
      step = 0.36;
      foot = 1 - foot;
      const x = p.x + (foot ? 34 : -34), y = p.y + 22;
      act.burst(x, y, 190, 1, { push: 330 });
      fx.pop(x, y, 'crater', act.color, 40, 74, 1.8, { ground: true });
      fx.pop(x, y, 'ring', act.color, 40, 215 * act.area, 0.4);
      fx.burst(x, y, 14, act.second, { speed: 430, rise: 110, size: 16, sprite: 'splinter' });
      for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU + f.time; spikes.push(stage.prop('spire', { x: x + Math.cos(a) * 150, y: y + Math.sin(a) * 115, color: act.second, turn: Math.cos(a) * 0.5, sy: 0.1, age: 0 })); }
      world.shots.clearCircle(x, y, 190);
      fx.shake = Math.max(fx.shake, 0.75);
      world.sound('quake');
    });
    stage.remove(giant, ...spikes);
    finale(act, 340, 4, { sound: 'quake', sprite: 'splinter' });
    yield* wait(0.3);
  },

  /** A fox with nine tails of fire, faster than anything on the field. */
  *ninetails(act) {
    const { stage, fx, player: p, world, home, held } = act;
    const fox = stage.prop('ninetails', { ...home, color: act.color });
    const bitten = new Map();
    let ember = 0, flame = 0;
    rise(act, 'phoenix');
    p.fade = 1;
    yield* form(act, { speed: 2.3 }, (dt, f) => {
      Object.assign(fox, { x: p.x, y: p.y - 18 - Math.abs(Math.sin(f.time * 13)) * (f.moving ? 12 : 2), sx: 1.15 * p.side, sy: 1.15, frame: f.moving ? Math.floor(f.time * 9) % 2 : 0, turn: Math.sin(f.time * 13) * (f.moving ? 0.07 : 0.01) });
      bite(act, bitten, f.time, p.x, p.y, 125, 1.2, 0.2, { push: 360 });
      for (let k = 0; k < 2; k++) fx.burst(p.x - p.side * (50 + world.random() * 60), p.y - 20 - world.random() * 60, 1, k ? act.second : act.color, { speed: 90, rise: 120, size: 17, life: 0.6, sprite: 'ember' });
      if ((ember -= dt) <= 0 && f.moving) { ember = 0.11; world.attacks.add('embers', held, { x: p.x, y: p.y + 8, size: 66, life: 3, damage: act.power * 0.32 }); }
      if ((flame -= dt) <= 0) { // each tail throws a light in turn
        flame = 0.13;
        const a = Math.PI / 2 - p.side * Math.PI / 2 + Math.PI + (world.random() - 0.5) * 2;
        world.attacks.add('seeker', held, { x: p.x - p.side * 60, y: p.y - 50, angle: a, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, life: 1.6, pierce: 4, seeded: true });
      }
      if (f.moving && world.random() < dt * 14) act.ghost(0.2);
    });
    stage.remove(fox);
    for (let k = 0; k < 18; k++) { const a = (k / 18) * TAU; world.attacks.add('seeker', held, { x: p.x, y: p.y, angle: a, vx: Math.cos(a) * 470, vy: Math.sin(a) * 470, life: 2.4, pierce: 6, size: 28, seeded: true }); }
    finale(act, 270, 3, { sound: 'fire' });
    yield* wait(0.3);
  },

  /** Standing on a sword as long as a boat, with a flock of blades on both sides. */
  *skysword(act) {
    const { stage, fx, player: p, world, home, held } = act;
    const flock = Array.from({ length: 14 }, (_, k) => stage.prop('katana', { ...home, color: k % 2 ? act.second : act.color, sx: 0.95, sy: 0.95, row: 1 + (k >> 1), side: k % 2 ? 1 : -1 }));
    const board = stage.prop('katana', { ...home, color: act.color, sx: 2.5, sy: 2.5 });
    const bitten = new Map();
    let throwing = 0;
    rise(act, 'draw');
    p.pose = 'slash';
    yield* form(act, { glide: 540, turn: 6 }, (dt, f) => {
      const cos = Math.cos(f.heading), sin = Math.sin(f.heading), open = easeOut(Math.min(1, f.time / 0.4));
      p.lift = 24 + Math.sin(f.time * 6) * 4;
      Object.assign(board, { x: p.x, y: p.y + 2 - Math.sin(f.time * 6) * 4, turn: f.heading, sy: cos < 0 ? -2.5 : 2.5 });
      for (const b of flock) {
        const back = b.row * 26 - 40, out = b.side * (34 + b.row * 23) * open, wave = Math.sin(f.time * 9 + b.row) * 6;
        const x = p.x - cos * back - sin * (out + wave), y = p.y - sin * back + cos * (out + wave), follow = 1 - Math.exp(-(26 - b.row * 1.6) * dt);
        b.x += (x - b.x) * follow; b.y += (y - b.y) * follow; b.turn = f.heading;
        bite(act, bitten, f.time, b.x, b.y, 38, 0.8, 0.22);
      }
      bite(act, bitten, f.time, p.x + cos * 60, p.y + sin * 60, 82, 1.2, 0.22, { push: 420 });
      if (world.random() < dt * 40) act.ghost(0.18);
      if ((throwing -= dt) > 0) return;
      throwing = 0.09;
      const side = Math.floor(f.time / 0.09) % 2 ? 1 : -1, a = f.heading + side * (1 + world.random() * 0.7);
      world.attacks.add('blade', held, { x: p.x, y: p.y, angle: a, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620, life: 0.7, pierce: 6, size: 24 });
      act.slash(p.x + cos * 30, p.y + sin * 30, a, 210, 0.9, 0.18);
      fx.burst(p.x, p.y, 1, 'hot', { speed: 300, size: 9, sprite: 'spark' });
      world.sound('slash');
    });
    stage.remove(board, ...flock);
    for (let k = 0; k < 28; k++) { const a = (k / 28) * TAU; world.attacks.add('blade', held, { x: p.x, y: p.y, angle: a, vx: Math.cos(a) * 640, vy: Math.sin(a) * 640, life: 0.9, pierce: 9, size: 26, damage: act.power }); }
    for (let k = 0; k < 6; k++) act.slash(p.x, p.y, k * 0.52, 620, 2.2, 0.4);
    finale(act, 250, 3, { sound: 'impact', sprite: 'splinter' });
    yield* wait(0.3);
  },

  /** The phoenix for as long as it burns. */
  *phoenix(act) {
    const { stage, fx, player: p, world, home, held } = act;
    const bird = stage.prop('phoenix', { ...home, color: act.color, sx: 0.2, sy: 0.2 });
    const bitten = new Map();
    let ember = 0;
    rise(act, 'phoenix');
    p.fade = 1;
    yield* form(act, { glide: 500, turn: 6 }, (dt, f) => {
      const size = 1.45 * easeOut(Math.min(1, f.time / 0.35)), cos = Math.cos(f.heading), sin = Math.sin(f.heading);
      Object.assign(bird, { x: p.x, y: p.y, turn: f.heading, sx: size, sy: size * (0.86 + Math.sin(f.time * 15) * 0.24) });
      bite(act, bitten, f.time, p.x, p.y, 135, 1.2, 0.24, { push: 420 });
      p.hp = Math.min(p.maxHp, p.hp + 6 * dt);
      for (const side of [-1, 1]) fx.burst(p.x - cos * 90 - sin * side * 70, p.y - sin * 90 + cos * side * 70, 2, side > 0 ? act.second : act.color, { speed: 90, rise: 70, size: 17, life: 0.7, sprite: 'ember', spread: 22 });
      if ((ember -= dt) > 0) return;
      ember = 0.1;
      world.attacks.add('embers', held, { x: p.x, y: p.y, size: 82, life: 3.2, damage: act.power * 0.3 });
    });
    stage.remove(bird);
    finale(act, 320, 4, { sound: 'blast' });
    world.heal(20);
    yield* wait(0.3);
  },

  /** Rocks on everyone in sight. Then one as big as the sky. */
  *skyfall(act) {
    const { stage, fx, player: p, world, held } = act;
    stage.set({ dusk: 0.9, zoom: 0.72 });
    world.sound('growl');
    const drop = (x, y, size, damage, life) => world.attacks.add('drop', held, { x, y, size, damage, life });
    let next = 0;
    yield* over(3.4, (t, dt) => {
      fx.shake = Math.max(fx.shake, 0.25);
      if ((next -= dt) > 0) return;
      next = 0.075;
      const i = world.randomVisible(), a = world.random() * TAU;
      const at = i >= 0 ? act.at(i) : { x: p.x + Math.cos(a) * 300, y: p.y + Math.sin(a) * 200 };
      drop(at.x, at.y, 92 * act.area, act.power * 1.3, 0.55);
      world.sound('fall');
    });
    const heart = act.crowd();
    const shade = stage.prop('disc', { ...heart, color: 'shadow', under: true, alpha: 0.7, sx: 0.5, sy: 0.4 });
    const sky = stage.prop('boulder', { ...heart, color: act.color, sx: 17, sy: 17 }), fire = Array.from({ length: 5 }, (_, k) => stage.prop('flame', { color: k % 2 ? act.color : act.second, sx: 11 - k, sy: 11 - k, turn: Math.PI * 0.62, back: k }));
    world.sound('fall');
    yield* over(0.75, (t, dt) => {
      const fall = (1 - easeIn(t)) * 1050, x = heart.x + fall * 0.35, y = heart.y - 60 - fall;
      Object.assign(sky, { x, y, turn: sky.turn + dt * 2 });
      for (const f of fire) Object.assign(f, { x: x + 60 + f.back * 60, y: y - 160 - f.back * 130 });
      shade.sx = 1 + t * 9; shade.sy = shade.sx * 0.76;
      fx.shake = Math.max(fx.shake, 0.4 + t * 0.6);
    });
    stage.remove(sky, shade, ...fire);
    act.burst(heart.x, heart.y, 430, 9, { push: 800 });
    act.impact(heart.x, heart.y, 400, { hold: 0.16, shake: 2.2, sound: 'quake' });
    fx.pop(heart.x, heart.y + 10, 'crater', act.color, 160, 250, 3.2, { ground: true });
    for (let k = 0; k < 16; k++) fx.pop(heart.x + Math.cos(k * 0.39) * 250, heart.y + Math.sin(k * 0.39) * 190, 'blast', k % 2 ? act.second : act.color, 30, 130, 0.6, { rot: k });
    fx.burst(heart.x, heart.y, 90, act.second, { speed: 900, rise: 220, life: 1.2, size: 22, sprite: 'ember' });
    yield* wait(0.4);
  },

  /** An avalanche to stand on. It goes where it is steered and takes everyone along. */
  *whiteride(act) {
    const { stage, player: p, world, home } = act;
    const surf = waves(act, { x: home.x, y: home.y, reach: 230 * act.area, count: 6 });
    rise(act, 'wave');
    p.pose = 'slash';
    yield* form(act, { glide: 450, turn: 4.2 }, (dt, f) => surf.roll(dt, f.heading, 1.12 * easeOut(Math.min(1, f.time / 0.3)), 450, 1));
    surf.remove();
    finale(act, 330, 4.5, { sprite: 'splinter' });
    for (let i = 0; i < world.enemies.count; i++) if (world.enemies.hp[i] > 0 && !world.isBoss(i) && world.inView(i)) world.enemies.freeze[i] = 2.2;
    yield* wait(0.3);
  },

  /** A tree whose crown fills the picture. The ninja runs free under it. */
  *worldtree(act) {
    const { stage, fx, world } = act, e = world.enemies, home = { ...act.home }, r = 400 * act.area;
    const root = Array.from({ length: 16 }, (_, k) => stage.prop('roots', { x: home.x + Math.cos((k / 16) * TAU) * r * (k % 2 ? 0.62 : 0.92), y: home.y + Math.sin((k / 16) * TAU) * r * (k % 2 ? 0.48 : 0.72), color: act.color, under: true, sx: 2.6, sy: 0.1 }));
    const glow = stage.prop('disc', { ...home, color: act.second, under: true, alpha: 0.35, sx: 1, sy: 1 });
    const tree = stage.prop('tree', { ...home, color: act.color, under: true, sx: 3.1, sy: 0.1 });
    act.impact(home.x, home.y, 170, { hold: 0.08, shake: 1.5, sound: 'quake' });
    stage.set({ dusk: 0.4, zoom: 0.72 });
    let hold = 0, bolt = 0;
    const lasts = 8 * (1 + (world.mods.duration - 1) * 0.4);
    yield* over(lasts, (t, dt) => {
      const now = t * lasts, up = easeOut(Math.min(1, now / 0.5)) * Math.min(1, (lasts - now) / 0.3);
      Object.assign(tree, { y: home.y - 56 * 3.1 * up + 30, sy: 3.1 * up, turn: Math.sin(now * 1.6) * 0.012 });
      glow.sx = (r / 38) * up; glow.sy = glow.sx * 0.78;
      for (const o of root) o.sy = 2.6 * up * (1 + Math.sin(now * 5 + o.x) * 0.06);
      const p = world.player;
      if (Math.hypot(p.x - home.x, (p.y - home.y) / 0.78) < r) {
        p.hp = Math.min(p.maxHp, p.hp + 9 * dt);
        if (world.random() < dt * 10) fx.burst(p.x, p.y, 1, 'heal', { speed: 40, rise: 110, size: 8, spread: 14 });
      }
      if ((hold -= dt) <= 0) { hold = 0.4; act.burst(home.x, home.y, r / act.area, 0.75, { push: 0, fx: { root: 0.9 } }); }
      if ((bolt -= dt) > 0) return;
      bolt = 0.12;
      const i = world.randomVisible();
      if (i < 0) return;
      const { x, y } = act.at(i), a = world.random() * TAU;
      fx.arc(home.x + Math.cos(a) * 110, home.y - 220 + Math.sin(a) * 60, x, y, act.second, 4);
      fx.pop(x, y, 'star', act.second, 18, 66, 0.2, { rot: x });
      act.burst(x, y, 60, 1.6, { push: 120 });
      fx.burst(home.x + Math.cos(a) * 140, home.y - 200 + Math.sin(a) * 70, 2, act.second, { speed: 60, rise: -160, size: 9, life: 1.1 });
      world.sound('lightning');
    });
    stage.remove(tree, glow, ...root);
    act.burst(home.x, home.y, 420, 4, { push: 640 });
    act.impact(home.x, home.y, 330, { shake: 1.8, sound: 'thunder' });
    fx.burst(home.x, home.y - 100, 90, act.second, { speed: 560, rise: 60, life: 1.3, size: 14 });
    for (let i = 0; i < e.count; i++) e.root[i] = Math.min(e.root[i], 0.2);
    yield* wait(0.3);
  },

  /** A black sun that rolls ahead of the ninja, swallows what it meets and collapses. */
  *blacksun(act) {
    const { stage, fx, world, home } = act, e = world.enemies, angle = act.steering();
    const at = { x: home.x + Math.cos(angle) * 90, y: home.y + Math.sin(angle) * 90 }, bitten = new Map();
    const swirl = [0, 1, 2].map((k) => stage.prop('pit', { ...at, color: k === 1 ? act.second : act.color, under: true, alpha: 0.7, k }));
    const sun = [[act.second, 1.14], ['hot', 1.05], ['night', 1], ['night', 0.98], ['night', 0.96]].map(([color, wide]) => stage.prop('disc', { ...at, color, wide }));
    stage.set({ dusk: 0.8, zoom: 0.78 });
    world.sound('growl');
    let clock = 0;
    const drag = (dt, r, pull) => {
      for (let i = 0; i < e.count; i++) {
        const dx = at.x - e.x[i], dy = at.y - e.y[i], d = Math.hypot(dx, dy);
        if (e.hp[i] <= 0 || world.isBoss(i) || d > r || d < 24) continue;
        const go = pull * (1.25 - d / r) * dt;
        e.x[i] += (dx / d) * go - (dy / d) * go * 0.7;
        e.y[i] += (dy / d) * go + (dx / d) * go * 0.7;
      }
    };
    const draw = (r) => {
      for (const s of sun) Object.assign(s, { x: at.x, y: at.y, sx: (r * s.wide * (1 + Math.sin(clock * 21) * 0.02)) / 38, sy: (r * s.wide) / 38 });
      for (const s of swirl) Object.assign(s, { x: at.x, y: at.y, sx: (r * (1.7 + s.k * 0.8)) / 40, sy: (r * (1.5 + s.k * 0.7)) / 40, turn: -clock * (5 - s.k) });
    };
    let size = 0;
    yield* over(4.6, (t, dt) => {
      clock += dt;
      size = (40 + 95 * easeOut(Math.min(1, t * 1.6))) * act.area;
      at.x += Math.cos(angle) * 78 * dt;
      at.y += Math.sin(angle) * 78 * dt;
      draw(size);
      drag(dt, 620, 520);
      world.shots.clearCircle(at.x, at.y, 330);
      bite(act, bitten, clock, at.x, at.y, (size * 1.35) / act.area, 1, 0.16, { push: 0 });
      fx.shake = Math.max(fx.shake, 0.3);
      const a = world.random() * TAU;
      fx.burst(at.x + Math.cos(a) * 280, at.y + Math.sin(a) * 280, 2, act.second, { speed: 640, angle: a + Math.PI - 0.5, cone: 0.1, life: 0.5, size: 14, sprite: 'splinter', drag: 0.4 });
    });
    world.sound('charge');
    yield* over(0.28, (t, dt) => { clock += dt; draw(size * (1 - easeIn(t) * 0.95)); drag(dt, 700, 900); });
    stage.remove(...sun, ...swirl);
    act.burst(at.x, at.y, 400, 8, { push: 860 });
    act.impact(at.x, at.y, 370, { hold: 0.16, shake: 2.2, sound: 'quake' });
    for (let k = 0; k < 14; k++) fx.pop(at.x + Math.cos(k * 0.45) * 210, at.y + Math.sin(k * 0.45) * 165, 'blast', k % 2 ? act.second : act.color, 30, 120, 0.55, { rot: k });
    fx.burst(at.x, at.y, 80, act.color, { speed: 900, life: 1, size: 19, sprite: 'splinter' });
    yield* wait(0.3);
  },
};
