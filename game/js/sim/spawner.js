/**
 * Who arrives, when and where. The plan for the night is in data/enemies.js.
 */
import { LIMITS } from '../config.js';
import { CAPTAIN_RULES } from '../data/captains.js';
import { damageAt, ENEMIES, ENEMY_IDS, EVENTS, healthAt, POPULATION, WAVES } from '../data/enemies.js';

/** How many demons there should be at `time`, on a straight line between the points of the plan. */
function populationAt(time) {
  for (let k = 1; k < POPULATION.length; k++) {
    const [t0, n0] = POPULATION[k - 1], [t1, n1] = POPULATION[k];
    if (time < t1) return n0 + ((n1 - n0) * (time - t0)) / (t1 - t0);
  }
  return POPULATION[POPULATION.length - 1][1];
}

/** Keeps the crowd at its planned size, and runs the set-piece moments. */
export class Spawner {
  constructor(world) {
    this.world = world;
    this.owed = 0;
    this.event = 0;
    this.nextElite = CAPTAIN_RULES.every;
    this.met = new Set(); // demons with special attacks seen this run
  }

  /** A point just outside the view, at `angle` from the player. */
  edge(angle, margin = 60) {
    const { player, viewW, viewH } = this.world;
    const c = Math.cos(angle), s = Math.sin(angle);
    const reach = Math.min((viewW / 2 + margin) / Math.abs(c || 1e-6), (viewH / 2 + margin) / Math.abs(s || 1e-6));
    return { x: player.x + c * reach, y: player.y + s * reach };
  }

  /** Puts one demon at a point, as strong as the hour calls for. Returns its row, or -1 when the field is full. */
  spawn(id, { x, y }, elite = false) {
    const { world } = this;
    const e = world.enemies;
    const type = ENEMIES[id];
    const i = e.add();
    if (i < 0) return -1;
    e.x[i] = x;
    e.y[i] = y;
    e.type[i] = ENEMY_IDS.indexOf(id);
    e.scale[i] = elite ? CAPTAIN_RULES.scale : 1;
    e.radius[i] = type.radius * e.scale[i];
    e.hp[i] = e.maxHp[i] = type.hp * (type.boss ? 1 : this.toughness) * (elite ? CAPTAIN_RULES.hp : 1);
    e.speed[i] = type.speed * (type.boss ? 1 : 0.88 + world.random() * 0.24);
    e.damage[i] = type.damage * damageAt(world.time) * (elite ? 1.5 : 1);
    e.xp[i] = elite ? 0 : type.xp;
    e.elite[i] = elite ? 1 : 0;
    e.phase[i] = world.random() * 10;
    e.face[i] = 1;
    e.aiTimer[i] = world.random() * 1.5;
    if (type.hint && !this.met.has(id)) {
      this.met.add(id);
      world.emit('met', type);
    }
    return i;
  }

  /** The health of an ordinary demon now, compared with the start. */
  get toughness() { return healthAt(this.world.time); }

  /** When the field is full, the farthest ordinary demon leaves. */
  makeRoom() {
    const { world } = this, { enemies: e, player: p } = world;
    if (e.count < LIMITS.enemies) return;
    let far = -1, farthest = -1;
    for (let i = 0; i < e.count; i++) {
      const d = (e.x[i] - p.x) ** 2 + (e.y[i] - p.y) ** 2;
      if (!world.isBoss(i) && !e.elite[i] && d > farthest) { far = i; farthest = d; }
    }
    if (far >= 0) e.hp[far] = 0;
    e.sweep();
  }

  /** Sends in a captain. Returns its row, or -1. */
  captain(at) {
    const { world } = this;
    this.makeRoom();
    const types = CAPTAIN_RULES.types.filter(([from]) => world.time >= from);
    const i = this.spawn(types[Math.floor(world.random() * types.length)][1], at, true);
    if (i >= 0) world.captains.raise(i);
    return i;
  }

  /** Many at once: a `ring` from all sides, or a `flock` from one. */
  group(id, shape, count) {
    const { world } = this;
    const from = world.random() * Math.PI * 2;
    for (let k = 0; k < count; k++) {
      if (shape === 'ring') this.spawn(id, this.edge((k / count) * Math.PI * 2, 20));
      else {
        const p = this.edge(from + (world.random() - 0.5) * 0.5, 40 + world.random() * 160);
        this.spawn(id, p);
      }
    }
  }

  /** A random ordinary demon that belongs to this part of the night. */
  pickType(time) {
    let mix = WAVES[0].mix;
    for (const wave of WAVES) if (time >= wave.from) mix = wave.mix;
    const entries = Object.entries(mix);
    let roll = this.world.random() * entries.reduce((sum, [, w]) => sum + w, 0);
    for (const [id, weight] of entries) if ((roll -= weight) < 0) return id;
    return entries[0][0];
  }

  /** Brings in a boss through a great gate at the top of the view. */
  boss(id) {
    const { world } = this;
    const e = world.enemies;
    this.makeRoom();
    const from = this.edge(-Math.PI / 2, -60); // through a great gate at the top of the view
    world.gates.add(from.x, from.y - 40, 'boss', 5, 2.1);
    const i = this.spawn(id, from);
    world.boss = { id: e.id[i], name: ENEMIES[id].name, final: !!ENEMIES[id].final, share: 1 };
    world.emit('boss', world.boss);
  }

  /** Enemies left far behind come back in from the edge, so the crowd stays around the player. */
  recycle() {
    const { world } = this;
    const e = world.enemies, p = world.player;
    const maxX = world.viewW * 0.5 + 420, maxY = world.viewH * 0.5 + 420;
    for (let i = 0; i < e.count; i++) {
      if (Math.abs(e.x[i] - p.x) < maxX && Math.abs(e.y[i] - p.y) < maxY) continue;
      const ahead = p.moving ? p.facing + (world.random() - 0.5) * 2.4 : world.random() * Math.PI * 2;
      const at = this.edge(ahead);
      e.x[i] = at.x;
      e.y[i] = at.y;
    }
  }

  /** Plays the events that are due, sends captains, and tops up the crowd. `owed` gathers fractions of a demon between steps. */
  step(dt) {
    const { world } = this;
    const { time } = world;
    while (this.event < EVENTS.length && time >= EVENTS[this.event].at) {
      const { type, shape, count } = EVENTS[this.event++];
      if (shape === 'boss') this.boss(type);
      else this.group(type, shape, count);
    }
    if (time >= this.nextElite) {
      this.nextElite += CAPTAIN_RULES.every;
      this.captain(this.edge(world.random() * Math.PI * 2));
    }
    const missing = Math.min(LIMITS.enemies, populationAt(time)) - world.enemies.count;
    this.owed = Math.min(12, this.owed + Math.max(0, Math.min(missing * 0.6, 5 + time / 8)) * dt);
    for (; this.owed >= 1; this.owed--) this.spawn(this.pickType(time), this.edge(world.random() * Math.PI * 2));
    this.recycle();
  }
}
