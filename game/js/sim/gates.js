/**
 * Demon gates: a risk the player can take for a reroll, XP and a blast. The numbers are GATES in data/enemies.js.
 */
import { GATES, healthAt } from '../data/enemies.js';

const REMEMBERED = 8; // sealed gates that stay standing as scenery

/**
 * Demon gates. A gate is { x, y, state, progress, timer, owed, scale, age }.
 * state: 'cursed' (open), 'sealed' (now a shrine gate), 'broken' or 'boss' (both fade when `timer` runs out).
 */
export class Gates {
  constructor(world) {
    this.world = world;
    this.list = [];
    this.next = GATES.first;
  }

  /** The gate that is pouring out demons now. There is never more than one. */
  get open() { return this.list.find((g) => g.state === 'cursed'); }

  /** `timer`: seconds until it breaks, or until it has faded. */
  add(x, y, state, timer, scale = 1) {
    const gate = { x, y, state, timer, scale, progress: 0, owed: 1, age: 0 };
    this.list.push(gate);
    return gate;
  }

  /** Opens a new gate near the player. */
  appear() {
    const { player, random, viewW, viewH } = this.world;
    // Just past the edge of the view, so the marker has to be followed.
    const angle = random() * Math.PI * 2;
    const reach = Math.max(GATES.distance, Math.min(viewW, viewH) * 0.62);
    const gate = this.add(player.x + Math.cos(angle) * reach, player.y + Math.sin(angle) * reach, 'cursed', GATES.lasts);
    this.world.fx.shake = Math.max(this.world.fx.shake, 0.5);
    this.world.emit('gate', gate);
  }

  /** The player held out inside: a blast, XP, some health and a reroll. The gate stays as a shrine. */
  seal(gate) {
    const { world } = this;
    gate.state = 'sealed';
    const force = { push: 520 };
    const near = [];
    const n = world.grid.query(gate.x, gate.y, GATES.blast, near);
    for (let k = 0; k < n; k++) {
      if (world.isBoss(near[k])) continue;
      world.combat.hit(near[k], 45 * healthAt(world.time), { fx: force, ox: gate.x, oy: gate.y, share: false });
    }
    const value = Math.max(1, Math.round((world.xpNext * GATES.xpShare) / 8));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      world.gems.drop(gate.x + Math.cos(a) * 60, gate.y + Math.sin(a) * 45, value);
    }
    world.heal(GATES.heal);
    world.fx.pop(gate.x, gate.y, 'ring', 'gate', 30, GATES.blast, 0.7);
    world.fx.pop(gate.x, gate.y, 'seal', 'gate', 20, 150, 0.9, { spin: 1.4, ground: true });
    world.fx.burst(gate.x, gate.y, 26, 'gate', { speed: 420, life: 0.9, size: 12, sprite: 'splinter' });
    world.fx.shake = 0.9;
    world.gatesSealed++;
    world.rerolls++;
    world.emit('gate', gate);
    const old = this.list.filter((g) => g.state === 'sealed');
    if (old.length > REMEMBERED) this.list.splice(this.list.indexOf(old[0]), 1);
  }

  /** Nobody came in time: a captain steps through. */
  shatter(gate) {
    const { world } = this;
    gate.state = 'broken';
    gate.timer = 1.2;
    world.spawner.captain(gate);
    world.fx.burst(gate.x, gate.y, 22, 'spirit', { speed: 300, life: 0.9, size: 16, sprite: 'splinter' });
    world.fx.shake = 0.8;
    world.emit('gate', gate);
  }

  /** Opens gates on time, fills or drains their seals, and lets their demons out. */
  step(dt) {
    const { world } = this;
    if (world.time >= this.next) {
      this.next = world.time + GATES.every;
      if (!this.open) this.appear();
    }
    for (const gate of [...this.list]) {
      gate.age += dt;
      if (gate.state === 'sealed') continue;
      gate.timer -= dt;
      if (gate.state !== 'cursed') {
        if (gate.timer <= 0) this.list.splice(this.list.indexOf(gate), 1);
        continue;
      }
      const inside = Math.hypot(world.player.x - gate.x, world.player.y - gate.y) < GATES.radius;
      gate.progress = Math.max(0, gate.progress + (inside ? dt / GATES.sealTime : -dt / 12));
      if (gate.progress >= 1) { this.seal(gate); continue; }
      if (gate.timer <= 0) { this.shatter(gate); continue; }
      gate.owed += dt * (0.6 + world.time / 300);
      let brings = GATES.brings[0][1];
      for (const [from, id] of GATES.brings) if (world.time >= from) brings = id;
      for (; gate.owed >= 1; gate.owed--) {
        world.spawner.spawn(brings, { x: gate.x + (world.random() - 0.5) * 50, y: gate.y + 30 });
        world.fx.burst(gate.x, gate.y + 20, 3, 'spirit', { speed: 90, size: 12, sprite: 'puff', rise: 30 });
      }
    }
  }
}
