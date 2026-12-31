/**
 * Demon attacks that are drawn on the ground before they land, so the player can step out of them.
 * Those with an owner follow it, and are called off when it dies or is stopped while charging.
 */
export class Hazards {
  constructor(world) {
    this.world = world;
    this.list = [];
  }

  /** `delay`: seconds of warning. `lasts`: how long it stays dangerous after that; 0 is a single hit. `art` picks its look. */
  add(hazard) {
    const h = { x: 0, y: 0, age: 0, lasts: 0, damage: 0, owner: 0, at: 0, struck: false, ...hazard };
    this.list.push(h);
    return h;
  }

  /** Around the demon itself. */
  circle(i, r, delay, damage, art) { return this.add({ ...this.held(i), shape: 'circle', r, delay, damage, art }); }

  /** From the demon along its locked direction, `half` wide to each side. */
  line(i, length, half, delay, lasts, damage, art) {
    return this.add({ ...this.held(i), shape: 'line', length, half, angle: this.world.enemies.ax[i], delay, lasts, damage, art });
  }

  /** Something thrown, which lands on (x, y) whatever happens to the thrower. */
  lob(i, x, y, r, delay, damage, art) {
    const e = this.world.enemies;
    return this.add({ shape: 'circle', x, y, r, delay, damage, art, from: { x: e.x[i], y: e.y[i] } });
  }

  /** The fields that tie a hazard to its demon. */
  held(i) {
    const e = this.world.enemies;
    return { owner: e.id[i], at: i, x: e.x[i], y: e.y[i] };
  }

  /** The row of a hazard's demon, or -1 once it is gone. Rows move when the dead are swept away. */
  ownerOf(h) {
    const e = this.world.enemies;
    if (h.at >= e.count || e.id[h.at] !== h.owner) {
      h.at = -1;
      for (let i = 0; i < e.count; i++) if (e.id[i] === h.owner) { h.at = i; break; }
    }
    return h.at >= 0 && e.hp[h.at] > 0 ? h.at : -1;
  }

  /** Follows the demon. False when the attack was interrupted. */
  follow(h) {
    const e = this.world.enemies, i = this.ownerOf(h);
    if (i < 0) return false;
    if (e.freeze[i] > 0 || e.shock[i] > 0 || e.root[i] > 0 || (h.age < h.delay && e.charge[i] <= 0)) {
      e.aiTimer[i] = 0;
      return false;
    }
    h.x = e.x[i];
    h.y = e.y[i];
    if (h.shape === 'line') h.angle = e.ax[i];
    return true;
  }

  /** Whether someone at `p` is inside, with a little mercy at the edge. */
  touches(h, p) {
    const dx = p.x - h.x, dy = p.y - h.y;
    if (h.shape === 'circle') return Math.hypot(dx, dy) < h.r + p.radius * 0.3;
    const c = Math.cos(h.angle), s = Math.sin(h.angle), along = dx * c + dy * s;
    return along > 0 && along < h.length + p.radius * 0.3 && Math.abs(dy * c - dx * s) < h.half + p.radius * 0.3;
  }

  /** Calls off every marked attack. */
  clear() { this.list.length = 0; }

  /** Counts down the warnings, lands the blows and hurts the player if they are still inside. */
  step(dt) {
    const { world } = this;
    const p = world.player;
    let kept = 0;
    for (const h of this.list) {
      if (h.owner && !this.follow(h)) continue;
      h.age += dt;
      if (h.age >= h.delay) {
        if (!h.struck) this.strike(h);
        if (h.damage && this.touches(h, p)) world.hurtPlayer(h.damage);
        if (h.age >= h.delay + h.lasts) continue;
      }
      this.list[kept++] = h;
    }
    this.list.length = kept;
  }

  /** The moment of impact, seen and heard. Damage is dealt in `step`. */
  strike(h) {
    h.struck = true;
    const { fx } = this.world;
    if (h.art === 'splash') {
      fx.pop(h.x, h.y, 'blast', 'bog', h.r * 0.5, h.r * 1.05, 0.35);
      fx.pop(h.x, h.y, 'ring', 'bog', h.r * 0.6, h.r * 1.3, 0.4, { ground: true });
      fx.burst(h.x, h.y, 9, 'bog', { speed: 210, life: 0.4, size: 8 });
      this.world.sound('splash');
    }
    if (h.art === 'slam') {
      fx.pop(h.x, h.y, 'crater', 'danger', h.r * 0.6, h.r, 0.9, { ground: true });
      fx.pop(h.x, h.y, 'ring', 'danger', h.r * 0.4, h.r * 1.1, 0.4, { ground: true });
      fx.burst(h.x, h.y, 14, 'earth', { speed: 260, life: 0.45, size: 8, sprite: 'puff', spread: h.r * 0.6 });
      fx.shake = Math.max(fx.shake, 0.6);
      this.world.sound('quake');
    }
    if (h.art === 'hellfire') {
      fx.pop(h.x, h.y, 'blast', 'hellfire', h.r * 0.5, h.r * 1.05, 0.4);
      fx.pop(h.x, h.y, 'crater', 'danger', h.r * 0.6, h.r, 0.8, { ground: true });
      fx.burst(h.x, h.y, 14, 'hellfire', { speed: 230, rise: 190, life: 0.6, size: 13, sprite: 'ember', spread: h.r * 0.5 });
      this.world.sound('blast');
    }
    if (h.art === 'breath') this.world.sound('fire');
    if (h.art === 'neck') this.world.sound('lash');
  }
}
