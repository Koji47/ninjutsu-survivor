/**
 * What each form does when it is cast: CASTS[form](world, held).
 * `held` is { id, level, stats, ... }. Return false when there was nothing to
 * aim at, and the jutsu tries again shortly. Casts start from `world.origin`,
 * which is the player, or the player's shadow twin.
 */
const TAU = Math.PI * 2;
/** The angle and velocity of something sent off at `angle`. */
const heading = (angle, speed) => ({ angle, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed });
/** The angle from where casts start to enemy `i`. */
const toward = (world, i) => Math.atan2(world.enemies.y[i] - world.origin.y, world.enemies.x[i] - world.origin.x);

/** A fan of blades around `angle`. */
function throwBlades(world, held, angle) {
  const { count, pierce } = held.stats;
  for (let k = 0; k < count; k++) {
    world.attacks.add('blade', held, { ...heading(angle + (k - (count - 1) / 2) * 0.17, 560), life: 0.9, pierce });
  }
}

/** Puts one attack on each of the thickest crowds. */
function dropOnCrowds(world, held, kind, life, drift = 0) {
  const spots = world.crowds(held.stats.count);
  if (!spots.length) return false;
  for (const spot of spots) world.attacks.add(kind, held, { ...spot, ...heading(world.random() * TAU, drift), life });
}

/** One attack for each of `count`, evenly turned around the player, for as long as the jutsu is held. */
function surround(world, held, kind) {
  const count = held.stats.count ?? 1;
  for (let k = 0; k < count; k++) world.attacks.add(kind, held, { angle: (k / count) * TAU, seed: k * 2.1, r: 1, persistent: true });
}

/** One function for each `form` in data/jutsu.js. */
export const CASTS = {
  /** Fireballs, each at its own target while there are enough. */
  bolt(world, held) {
    const { count } = held.stats, targets = world.nearest(count);
    if (!targets.length) return false;
    for (let k = 0; k < count; k++) {
      const angle = world.autoAim
        ? toward(world, targets[k % targets.length]) + (k >= targets.length ? k * 0.25 : 0)
        : world.aim() + (k - (count - 1) / 2) * 0.2;
      world.attacks.add('bolt', held, { ...heading(angle, 390), life: 1.6, delay: k * 0.08 });
    }
    world.sound('fire');
  },

  /** A fan forward, and for some a second one behind. */
  blades(world, held) {
    const angle = world.aim();
    throwBlades(world, held, angle);
    if (held.stats.backward) throwBlades(world, held, angle + Math.PI);
    world.sound('wind');
  },

  /** One wave forward, and for some another the other way. */
  wave(world, held) {
    if (!world.nearest(1).length) return false;
    const angle = world.aim(), life = held.stats.returns ? 2.2 : 1.35;
    world.attacks.add('wave', held, { ...heading(angle, 260), life });
    if (held.stats.double) world.attacks.add('wave', held, { ...heading(angle + Math.PI, 260), life });
    world.sound('water');
  },

  /** Lightning from the hand that jumps from enemy to enemy. It lands at once, so it is no attack in the world. */
  chain(world, held) {
    const { count, damage, jumps, fx } = held.stats;
    const { x, y } = world.origin, hand = x + world.player.side * 14;
    const targets = world.nearest(count);
    if (!targets.length) return false;
    for (const i of targets) {
      world.fx.arc(hand, y, world.enemies.x[i], world.enemies.y[i], held.color, 2.4);
      world.combat.chain(i, jumps, damage, held, fx);
    }
    world.fx.pop(hand, y, 'star', held.color, 10, 34, 0.16, { rot: world.random() * 3 });
    world.sound('lightning');
  },

  /** Tornadoes that last until the next cast, so they are always out. */
  tornado(world, held) {
    const { count, cooldown } = held.stats;
    for (let k = 0; k < count; k++) world.attacks.add('tornado', held, { ...heading((k / count) * TAU + world.random(), 185), life: cooldown });
    world.sound('wind');
  },

  /** A burst of steam. Some hide the player for a moment. */
  puffs(world, held) {
    const { x, y } = world.origin;
    world.attacks.add('puffs', held, { life: 0.55 });
    if (held.stats.hides) world.player.hidden = 1;
    world.fx.burst(x, y, 14, held.color, { speed: 330, life: 0.8, size: 26, sprite: 'puff', drag: 2.2 });
    world.sound('steam');
  },

  /** Rings of thunder, one after another. A third one crosses the view. */
  pulse(world, held) {
    const { pulses, size } = held.stats;
    for (let k = 0; k < pulses; k++) {
      const wide = k === 2;
      world.attacks.add('pulse', held, { delay: k * 0.28, life: wide ? 0.9 : 0.45, size: wide ? world.viewW * 0.6 : size });
    }
    world.sound('bell');
  },

  /** Cracks that run out from the player, evenly turned. */
  crack(world, held) {
    const { count } = held.stats, start = world.random() * TAU;
    for (let k = 0; k < count; k++) world.attacks.add('crack', held, { angle: start + (k / count) * TAU, life: 2.6 });
    world.fx.shake = Math.max(world.fx.shake, 0.3);
    world.sound('quake');
  },

  /** A wave in every direction at once. */
  ring(world, held) {
    world.attacks.add('ring', held, { life: held.stats.returns ? 1.5 : 0.95 });
    world.sound('water');
  },

  /** Hunters that set off all around and find their own prey. */
  seeker(world, held) {
    const { count, pierce } = held.stats, start = world.random() * TAU;
    for (let k = 0; k < count; k++) world.attacks.add('seeker', held, { ...heading(start + (k / count) * TAU, 470), life: 2.2, pierce });
    world.sound('wind');
  },

  /** A wall of snow across the view, from the left and the right in turn. */
  flood(world, held) {
    const span = world.viewW / 2 + 90, speed = 620;
    held.side = -(held.side ?? 1);
    for (const side of held.stats.double ? [held.side, -held.side] : [held.side]) {
      world.attacks.add('flood', held, { x: world.player.x + side * span, vx: -side * speed, angle: side > 0 ? Math.PI : 0, life: (span * 2) / speed });
    }
    world.sound('water');
  },

  /** A ring of crystal around the spot where the player stands. */
  pillars(world, held) {
    world.attacks.add('pillars', held, { angle: world.random() * TAU, life: 4 });
    world.sound('ice');
  },

  /** Shards in every direction. */
  nova(world, held) {
    const { count, pierce } = held.stats, start = world.random() * TAU;
    for (let k = 0; k < count; k++) world.attacks.add('shard', held, { ...heading(start + (k / count) * TAU, 430), life: 0.85, pierce });
    world.sound('ice');
  },

  /** Rocks that fall on the thickest crowds, one after another. */
  meteor(world, held) {
    const spots = world.crowds(held.stats.count);
    if (!spots.length) return false;
    spots.forEach((spot, k) => world.attacks.add('drop', held, { ...spot, delay: k * 0.3, life: 0.7 }));
    world.sound('fall');
  },

  cloud: (world, held) => dropOnCrowds(world, held, 'cloud', 4, 22),
  roots: (world, held) => dropOnCrowds(world, held, 'roots', 1.6),

  /** Sacred trees on the thickest crowds. */
  tree(world, held) {
    if (dropOnCrowds(world, held, 'tree', 4.6) === false) return false;
    world.fx.shake = Math.max(world.fx.shake, 0.25);
    world.sound('quake');
  },

  /** Swarms of sand on the thickest crowds. */
  vortex(world, held) {
    const spots = world.crowds(held.stats.count ?? 1);
    if (!spots.length) return false;
    for (const spot of spots) world.attacks.add('vortex', held, { ...spot, ...heading(world.random() * TAU, 25), life: 2.8 });
  },

  /** Lines of stone spikes: the first one aimed, the rest spread evenly around. */
  spikes(world, held) {
    if (!world.nearest(1).length) return false;
    const { count } = held.stats, aim = world.aim();
    for (let k = 0; k < count; k++) world.attacks.add('spikes', held, { angle: aim + (k / count) * TAU, life: 0.8 });
    world.fx.shake = Math.max(world.fx.shake, 0.25);
    world.sound('quake');
  },

  orbit: (world, held) => surround(world, held, 'orb'),
  beam: (world, held) => surround(world, held, 'beam'),
  aura: (world, held) => surround(world, held, 'aura'),
  bird: (world, held) => surround(world, held, 'bird'),
  dragon: (world, held) => surround(world, held, 'dragon'),
};
