/** Tools that several arts share. */
const FOUND = [];

/** Hits everything in a circle, but each enemy only once per `again` seconds. */
export function bite(act, bitten, clock, x, y, r, share, again = 0.3, options = {}) {
  const { grid, enemies } = act.world;
  const n = grid.query(x, y, r * act.area, FOUND);
  for (let k = 0; k < n; k++) {
    const id = enemies.id[FOUND[k]];
    if (bitten.get(id) > clock) continue;
    bitten.set(id, clock + again);
    act.hit(FOUND[k], share, { x, y, ...options });
  }
}

/** A row of great waves under the ninja's feet, rolling toward `heading`. `roll` moves them and what they meet; whoever calls it moves the ninja. */
export function waves(act, { x, y, reach, count }) {
  const { stage, fx, player: p, world } = act, e = world.enemies, bitten = new Map();
  const ranks = Array.from({ length: count }, (_, k) => stage.prop('greatwave', { x, y, color: k % 2 ? act.color : act.second, alpha: 0.96, sy: 0.05, at: ((k + 0.5) / count) * 2 - 1 }));
  let clock = 0;
  return {
    remove() { stage.remove(...ranks); },
    roll(dt, heading, height, speed, share) {
      const cos = Math.cos(heading), sin = Math.sin(heading);
      clock += dt;
      p.lift = 66 * height + Math.sin(clock * 9) * 6 * height;
      // Side by side across the way it goes, the one farthest up the picture drawn first.
      const order = [...ranks].sort((a, b) => a.at - b.at);
      order.forEach((r, k) => {
        const out = r.at * reach * (cos < 0 ? -1 : 1), back = 34 + (k % 2) * 24 - Math.sin(clock * 8 + k * 1.7) * 9;
        r.x = p.x - cos * back - sin * out;
        r.y = p.y - sin * back + cos * out;
        r.sx = p.side * (0.72 + Math.abs(cos) * 0.28);
        r.sy = height * (1 + Math.sin(clock * 10 + k) * 0.07 + (k % 2) * 0.1);
      });
      for (let i = 0; i < e.count; i++) {
        if (e.hp[i] <= 0 || world.isBoss(i)) continue;
        const dx = e.x[i] - p.x, dy = e.y[i] - p.y, ahead = dx * cos + dy * sin, aside = dy * cos - dx * sin;
        if (Math.abs(aside) > reach || ahead < -94 || ahead > 60) continue;
        e.x[i] += cos * speed * dt; // swept along
        e.y[i] += sin * speed * dt;
      }
      for (const side of [-0.55, 0, 0.55]) bite(act, bitten, clock, p.x + cos * 16 - sin * side * reach, p.y + sin * 16 + cos * side * reach, (reach / act.area) * 0.62, share, 0.2, { push: 0 });
      const t = (world.random() - 0.5) * reach * 2;
      fx.burst(p.x + cos * 62 - sin * t, p.y + sin * 62 + cos * t, 2, act.second, { speed: 190, rise: 130, size: 12, life: 0.5 });
      if (world.random() < dt * 24) act.ghost(0.25);
    },
  };
}
