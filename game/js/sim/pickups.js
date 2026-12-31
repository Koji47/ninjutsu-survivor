/**
 * Things that lie on the ground or fly at the player: XP gems, items, and enemy shots.
 */
import { LIMITS } from '../config.js';

const MERGE_RANGE = 90;
/** What captains and bosses leave. These come to the player from a little further away. */
export const PRIZES = new Set(['magnet', 'trophy', 'greattrophy']);

/** XP gems, and items that do something at once: see `useItem` in world.js. */
export class Pickups {
  constructor(world) {
    this.world = world;
    this.gems = [];
    this.items = [];
  }

  /** At the cap, a new gem merges into one nearby and keeps its full value. */
  drop(x, y, value) {
    const { gems } = this;
    if (gems.length >= LIMITS.gems) {
      const start = Math.floor(this.world.random() * gems.length);
      let host = gems[start];
      for (let k = 0; k < gems.length; k++) {
        const g = gems[(start + k) % gems.length];
        if (Math.abs(g.x - x) < MERGE_RANGE && Math.abs(g.y - y) < MERGE_RANGE) { host = g; break; }
      }
      host.value += value;
      return;
    }
    gems.push({ x, y, value, speed: 0, phase: this.world.random() * 6 });
  }

  /** Leaves an item. `type` is one that `useItem` in world.js knows, and also names its sprite. */
  item(type, x, y) {
    this.items.push({ type, x, y, phase: 0, speed: 0 });
  }

  /** Pulls in every gem and trophy, wherever it lies. */
  sweep() {
    for (const g of this.gems) g.speed ||= 420;
    for (const item of this.items) if (PRIZES.has(item.type)) item.speed ||= 420;
  }

  /** Pulls gems within r of a point. */
  attract(x, y, r) {
    for (const g of this.gems) {
      if (!g.speed && (g.x - x) ** 2 + (g.y - y) ** 2 < r * r) g.speed = 200;
    }
  }

  /** Pulls in what is in reach and hands it to the player. */
  step(dt) {
    const { world } = this;
    const p = world.player;
    const { gems, items } = this;
    for (let k = gems.length - 1; k >= 0; k--) {
      const g = gems[k];
      const dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy);
      if (!g.speed && d < p.pickup) g.speed = 120;
      if (!g.speed) continue;
      g.speed += 1100 * dt;
      const travel = g.speed * dt;
      if (d <= travel + 10) {
        gems[k] = gems[gems.length - 1];
        gems.pop();
        world.gainXp(g.value);
      } else {
        g.x += (dx / d) * travel;
        g.y += (dy / d) * travel;
      }
    }
    for (let k = items.length - 1; k >= 0; k--) {
      const item = items[k];
      item.phase += dt;
      const dx = p.x - item.x, dy = p.y - item.y, d = Math.hypot(dx, dy) || 1;
      if (PRIZES.has(item.type) && item.phase > 0.7 && d < p.pickup + 70) item.speed ||= 90;
      if (item.speed) {
        item.speed += 900 * dt;
        const travel = Math.min(d, item.speed * dt);
        item.x += (dx / d) * travel;
        item.y += (dy / d) * travel;
      }
      if (d > 30) continue;
      items.splice(k, 1);
      world.useItem(item.type);
    }
  }
}

/** Enemy projectiles. */
export class Shots {
  constructor(world) {
    this.world = world;
    this.list = [];
  }

  /** `seek`: seconds for which it bends toward the player. */
  add(x, y, angle, speed, damage, sprite, size, seek = 0) {
    if (this.list.length < LIMITS.shots) {
      this.list.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 5, damage, sprite, size, seek, spin: 0 });
    }
  }

  /** Destroys every shot in a circle. */
  clearCircle(x, y, r) {
    for (const s of this.list) {
      if (s.life > 0 && (s.x - x) ** 2 + (s.y - y) ** 2 < (r + s.size) ** 2) {
        s.life = 0;
        this.world.fx.burst(s.x, s.y, 3, 'earth', { speed: 90, life: 0.3, size: 6 });
      }
    }
  }

  /** Moves the shots and lets them hit. */
  step(dt) {
    const p = this.world.player;
    let kept = 0;
    for (const s of this.list) {
      s.life -= dt;
      if (s.life <= 0) continue;
      if (s.seek > 0) {
        s.seek -= dt;
        const speed = Math.hypot(s.vx, s.vy), now = Math.atan2(s.vy, s.vx), want = Math.atan2(p.y - s.y, p.x - s.x);
        const turn = Math.atan2(Math.sin(want - now), Math.cos(want - now)), angle = now + Math.max(-1.3 * dt, Math.min(1.3 * dt, turn));
        s.vx = Math.cos(angle) * speed;
        s.vy = Math.sin(angle) * speed;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.spin += dt * 14;
      if ((s.x - p.x) ** 2 + (s.y - p.y) ** 2 < (s.size + p.radius * 0.8) ** 2) {
        this.world.hurtPlayer(s.damage);
        continue;
      }
      this.list[kept++] = s;
    }
    this.list.length = kept;
  }
}
