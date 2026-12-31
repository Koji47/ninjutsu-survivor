/**
 * How demons think. Those without a mind of their own simply walk at the player.
 */
import { ENEMIES, ENEMY_IDS } from '../data/enemies.js';

/**
 * Special movement and attacks. MINDS[ai](world, i, dt, toPlayer) returns
 * { angle, pace }: where to go and how fast relative to normal speed.
 */
const out = { angle: 0, pace: 1 };
/** Fills in the one shared answer, so that hundreds of demons make no garbage. */
const go = (angle, pace) => {
  out.angle = angle;
  out.pace = pace;
  return out;
};

/** Shots in every direction. */
function ringOfShots(world, i, count, speed, sprite, size, offset = 0) {
  const e = world.enemies;
  for (let k = 0; k < count; k++) {
    world.shots.add(e.x[i], e.y[i], offset + (k / count) * Math.PI * 2, speed, e.damage[i] * 0.55, sprite, size);
  }
}

/** Shots spread over `width` radians around `aim`. */
function fanOfShots(world, i, aim, count, width, speed, sprite, size) {
  const e = world.enemies;
  for (let k = 0; k < count; k++) {
    world.shots.add(e.x[i], e.y[i], aim + (k / (count - 1) - 0.5) * width, speed, e.damage[i] * 0.55, sprite, size);
  }
}

/**
 * The rhythm of a special attack: rest, charge up, let go, recover. The aim follows the player while charging and
 * locks shortly before the end. True while the demon is busy with it; `charge` is above zero until it lets go.
 */
function channel(world, i, dt, aim, distance, { rest, windup, hold = 0, reach = Infinity, lock = 0.3 }, begin, release) {
  const e = world.enemies, before = e.aiTimer[i];
  if (before <= rest) {
    if (before + dt > rest) {
      if (distance > reach || !world.mayCharge(i)) return false;
      e.aiTimer[i] = rest + 0.001;
      e.ax[i] = aim;
      e.charge[i] = 0.01;
      begin?.();
      return true;
    }
    e.aiTimer[i] += dt;
    return false;
  }
  const t = (e.aiTimer[i] += dt) - rest;
  if (t < windup) {
    e.charge[i] = Math.max(0.01, t / windup);
    if (t < windup - lock) e.ax[i] = aim;
    return true;
  }
  if (before - rest < windup) release?.();
  if (t < windup + hold) return true;
  e.aiTimer[i] = 0;
  e.aiState[i]++;
  return false;
}

/** Winds up in place, then rushes along the marked path. Returns null when idle. */
function charge(world, i, dt, aim, distance, { rest, windup, rush, pace, reach }) {
  const e = world.enemies;
  const mark = () => {
    if (rush > 0.3) world.hazards.line(i, e.speed[i] * pace * rush, e.radius[i] * 0.8, windup, 0, 0, 'path');
  };
  if (!channel(world, i, dt, aim, distance, { rest, windup, hold: rush, reach }, mark)) return null;
  return e.charge[i] > 0 ? go(aim, 0) : go(e.ax[i], pace);
}

/** Stays about `range` away, circling. */
const keepAway = (aim, distance, range, side) => {
  if (distance > range * 1.15) return go(aim, 1);
  return distance < range * 0.75 ? go(aim + Math.PI, 0.9) : go(aim + (Math.PI / 2) * side, 0.55);
};
/** Half of them circle one way and half the other. */
const sideOf = (world, i) => (world.enemies.id[i] % 2 ? 1 : -1);

/** One function for each `ai` in data/enemies.js. `charger` is the blue oni: it stops, then rushes. */
export const MINDS = {
  charger: (world, i, dt, aim, distance) => charge(world, i, dt, aim, distance, { rest: 3.2, windup: 0.6, rush: 0.5, pace: 5.5, reach: 330 }) ?? go(aim, 1),

  /** Hannya: throws a talisman, then backs off. */
  ranged(world, i, dt, aim, distance) {
    const e = world.enemies;
    const toss = () => world.shots.add(e.x[i], e.y[i], aim, 215, e.damage[i], 'talisman', 10);
    if (channel(world, i, dt, aim, distance, { rest: 2.4, windup: 0.4, reach: 460 }, null, toss)) return go(aim, 0);
    return keepAway(aim, distance, 250, 1);
  },

  /** Crow tengu: circles overhead, then dives through. */
  diver(world, i, dt, aim, distance) {
    return charge(world, i, dt, aim, distance, { rest: 2.4, windup: 0.6, rush: 0.55, pace: 6, reach: 330 }) ?? keepAway(aim, distance, 210, sideOf(world, i));
  },

  /** Will-o'-wisp: wanders at a distance and spits a slow flame that follows the player for a while. */
  wisp(world, i, dt, aim, distance) {
    const e = world.enemies;
    const spit = () => {
      world.shots.add(e.x[i], e.y[i], aim, 150, e.damage[i], 'wisp', 11, 1.5);
      world.sound('spit');
    };
    if (channel(world, i, dt, aim, distance, { rest: 3.2, windup: 0.6, reach: 430 }, null, spit)) return go(aim, 0);
    const way = keepAway(aim, distance, 250, sideOf(world, i));
    return go(way.angle + Math.sin(e.phase[i] * 3) * 0.7, way.pace);
  },

  /** Paper lantern: floats close, glows, and breathes a line of fire. */
  lantern(world, i, dt, aim, distance) {
    const e = world.enemies;
    const mark = () => {
      world.hazards.line(i, 270 * e.scale[i], 24 * e.scale[i], 0.95, 0.6, e.damage[i] * 1.2, 'breath');
      world.sound('kindle');
    };
    return channel(world, i, dt, aim, distance, { rest: 3, windup: 0.95, hold: 0.6, reach: 250 }, mark) ? go(aim, 0) : keepAway(aim, distance, 170, sideOf(world, i));
  },

  /** Kappa: lobs a ball of bog water at the spot the player is heading for. */
  lobber(world, i, dt, aim, distance) {
    const e = world.enemies, p = world.player;
    const toss = () => {
      const lead = p.moving ? 60 : 0;
      world.hazards.lob(i, p.x + Math.cos(p.facing) * lead, p.y + Math.sin(p.facing) * lead, 58, 1.05, e.damage[i] * 1.1, 'splash');
      world.sound('spit');
    };
    if (channel(world, i, dt, aim, distance, { rest: 3, windup: 0.45, reach: 420 }, null, toss)) return go(aim, 0);
    return keepAway(aim, distance, 290, sideOf(world, i));
  },

  /** Umbrella ghost: hops along, then spins and throws needles all around. */
  spinner(world, i, dt, aim, distance) {
    const e = world.enemies;
    const fling = () => {
      ringOfShots(world, i, 8, 165, 'needle', 9, world.random());
      world.sound('slash');
    };
    if (channel(world, i, dt, aim, distance, { rest: 3.2, windup: 0.75, hold: 0.25, reach: 280 }, null, fling)) return go(aim, 0);
    return go(aim, Math.max(0, Math.sin(e.phase[i] * 6)) * 2);
  },

  /** Long-necked woman: her head shoots out along a line. */
  neck(world, i, dt, aim, distance) {
    const e = world.enemies;
    const mark = () => world.hazards.line(i, 250 * e.scale[i], 15 * e.scale[i], 0.75, 0.38, e.damage[i] * 1.4, 'neck');
    return channel(world, i, dt, aim, distance, { rest: 2.6, windup: 0.75, hold: 0.38, reach: 240 }, mark) ? go(aim, 0) : go(aim, 1);
  },

  /** Ox demon: a long charge, then a slam that shakes the ground, in turns. */
  ox(world, i, dt, aim, distance) {
    const e = world.enemies;
    if (e.aiState[i] % 2 === 0) return charge(world, i, dt, aim, distance, { rest: 2.6, windup: 0.9, rush: 0.7, pace: 8, reach: 360 }) ?? go(aim, 1);
    const mark = () => world.hazards.circle(i, 145 * e.scale[i], 1, e.damage[i] * 1.4, 'slam');
    return channel(world, i, dt, aim, distance, { rest: 1.6, windup: 1, hold: 0.35, reach: 190 }, mark) ? go(aim, 0) : go(aim, 1.15);
  },

  /** Runs away in a zigzag, tiring now and then so it can be caught. */
  thief(world, i, dt, aim, distance) {
    const e = world.enemies, t = (e.aiTimer[i] += dt);
    return go(aim + Math.PI + Math.sin(t * 2.3) * 0.8, distance > 420 ? 0.25 : t % 4 > 2.9 ? 0.45 : 1.06);
  },

  /** Great Tengu: a rush, then a fan of feathers. */
  tengu(world, i, dt, aim, distance) {
    const state = world.enemies.aiState[i];
    const move = charge(world, i, dt, aim, distance, { rest: 2.6, windup: 0.7, rush: 0.6, pace: 6.5 });
    if (world.enemies.aiState[i] !== state) fanOfShots(world, i, aim, 7, 1.5, 230, 'feather', 11);
    return move ?? go(aim, 1);
  },

  /** Gashadokuro: walks on and throws rings of bones, and calls skeletons with every third. */
  gasha(world, i, dt, aim) {
    const e = world.enemies;
    e.aiTimer[i] += dt;
    if (e.aiTimer[i] > 2.4) {
      e.aiTimer[i] = 0;
      const wave = e.aiState[i]++;
      ringOfShots(world, i, 16, 165, 'bone', 12, wave * 0.2);
      world.fx.shake = Math.max(world.fx.shake, 0.4);
      world.sound('quake');
      if (wave % 3 === 2) world.spawner.group('skeleton', 'ring', 18);
    }
    return go(aim, 1);
  },

  /** Nine-Tailed Fox: weaves and rushes, ending in a fan or a ring of fire in turns. Faster below half health. */
  kyubi(world, i, dt, aim, distance) {
    const e = world.enemies;
    const enraged = e.hp[i] < e.maxHp[i] / 2;
    const state = e.aiState[i];
    const move = charge(world, i, dt * (enraged ? 1.35 : 1), aim, distance, { rest: 2.2, windup: 0.6, rush: 0.65, pace: 7.5 });
    if (e.aiState[i] !== state) {
      if (state % 2) ringOfShots(world, i, enraged ? 27 : 18, 190, 'hellfire', 13, state);
      else fanOfShots(world, i, aim, 9, 2, 250, 'hellfire', 13);
    }
    return move ?? go(aim + Math.sin(world.time * 1.5) * 0.7, 1);
  },

  /** Takes turns: a charge, a club slam that throws hellfire, a call for more oni. Faster below half health. */
  king(world, i, dt, aim, distance) {
    const e = world.enemies;
    const enraged = e.hp[i] < e.maxHp[i] / 2;
    const state = e.aiState[i];
    const move = charge(world, i, dt * (enraged ? 1.4 : 1), aim, distance, { rest: 2, windup: 0.65, rush: state % 3 === 0 ? 0.7 : 0.12, pace: 8 });
    if (e.aiState[i] !== state) {
      world.fx.shake = 1;
      world.fx.pop(e.x[i], e.y[i] + 50, 'ring', 'danger', 30, 230, 0.5, { ground: true });
      world.sound('quake');
      if (state % 3 === 0) fanOfShots(world, i, aim, 11, 2.2, 260, 'hellfire', 14);
      if (state % 3 === 1) for (const [turn, speed] of enraged ? [[0, 170], [0.13, 235]] : [[0, 190]]) ringOfShots(world, i, 22, speed, 'hellfire', 14, state + turn);
      if (state % 3 === 2) world.spawner.group(enraged ? 'redoni' : 'blueoni', 'ring', 10);
    }
    return move ?? go(aim, 1);
  },
};

/** The mind of an enemy type, or undefined for those that only walk. */
export const mindOf = (type) => MINDS[ENEMIES[ENEMY_IDS[type]].ai];
