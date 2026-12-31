/**
 * What absorbed elements do: a jutsu that holds more than three elements answers its own hits with the extra ones.
 */
const TAU = Math.PI * 2;
const NOBODY = new Set();

/** Sends `count` attacks out from (x, y), evenly turned. */
function fan(world, source, kind, count, speed, x, y, props) {
  const start = world.random() * TAU;
  for (let k = 0; k < count; k++) {
    const angle = start + (k / count) * TAU;
    world.attacks.add(kind, source, { x, y, angle, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, echo: true, ...props });
  }
}

/** What a hit sets off at (x, y), by the element its jutsu has absorbed. `color` is that element's. */
export const ECHO = {
  /** A small explosion. */
  fire(world, source, damage, x, y, color) {
    world.fx.pop(x, y, 'blast', color, 26, 82, 0.34, { rot: world.random() * 6 });
    world.fx.burst(x, y, 8, `${color}-2`, { speed: 240, rise: 90, size: 11, sprite: 'ember' });
    world.combat.burst(x, y, 78, damage, color, source, { burn: 4 });
  },
  /** Three short waves. */
  water(world, source, damage, x, y, color) {
    world.fx.pop(x, y, 'ring', color, 20, 112, 0.4);
    fan(world, source, 'wave', 3, 280, x, y, { size: 54, life: 0.45, damage: damage * 0.6, fx: { wet: 5, push: 240 }, color, second: `${color}-2` });
  },
  /** Six cutting gusts. */
  wind(world, source, damage, x, y, color) {
    fan(world, source, 'blade', 6, 520, x, y, { size: 17, life: 0.5, pierce: 4, damage: damage * 0.55, fx: { push: 200 }, color });
  },
  /** Eight shards of stone. */
  earth(world, source, damage, x, y, color) {
    world.fx.pop(x, y, 'blast', color, 16, 46, 0.25);
    fan(world, source, 'shard', 8, 420, x, y, { size: 13, life: 0.5, pierce: 3, damage: damage * 0.5, fx: { crack: 0.2 }, color });
  },
  /** A bolt from above that jumps on. */
  lightning(world, source, damage, x, y, color) {
    const first = world.nearestTo(x, y, 90, NOBODY);
    if (first < 0) return;
    world.fx.arc(x + 30, y - 260, x, y, color, 3);
    world.combat.chain(first, 5, damage * 0.8, source, { shock: 0.45 }, 160, color);
  },
};
