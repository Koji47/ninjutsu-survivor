/**
 * Every hit in the game passes through here: damage, critical hits, effects, reactions between effects, and echoes.
 */
import { ECHO_EVERY } from '../data/growth.js';
import { ELEMENTS } from '../data/jutsu.js';
import { CAPTAIN_RULES } from '../data/captains.js';
import { ENEMIES, ENEMY_IDS } from '../data/enemies.js';
import { MERGE_RULES } from '../data/merges.js';
import { ECHO } from './echoes.js';
import { SPARKS } from './merge-attacks.js';

const BURN_PER_SECOND = 3;
const REACTION_DAMAGE = 15;
const REACTION_RADIUS = 42;
const HOLD_IMMUNITY = 1.4; // after Freeze or Root ends, so a constant attack cannot hold forever

/**
 * Damage, effects and the three reactions. Effects never stack: a new hit
 * restarts the timer. Secondary explosions are queued, so hits never recurse.
 */
export class Combat {
  /** `bursts` and `echoes` are queues, emptied once a step. */
  constructor(world) {
    this.world = world;
    this.bursts = [];
    this.near = [];
    this.echoes = [];
    this.sparks = [];
    this.quiet = false; // true while secondary damage lands, which sets off no echoes
  }

  /**
   * Hits enemy `i`. `source` is the held jutsu (for stats and totals),
   * `attack` the thing that landed, `fx` the effects to apply, (ox, oy) where the force comes from.
   */
  hit(i, damage, { source = null, attack = null, fx = null, ox = 0, oy = 0 } = {}) {
    const { world } = this;
    const e = world.enemies;
    if (e.hp[i] <= 0) return;
    const critical = source && world.random() < world.mods.crit + (source.stats?.crit ?? 0);
    const amount = damage * (source ? world.rage : 1) * (critical ? 2 : 1) * (e.crack[i] > 0 ? 1 + e.crackAmount[i] : 1) * (e.ward[i] > 0 ? CAPTAIN_RULES.ward : 1) * (0.9 + world.random() * 0.2);
    const dealt = Math.min(amount, e.hp[i]);
    e.hp[i] -= amount;
    e.flash[i] = 0.1;
    if (source) source.dealt += dealt;
    world.fx.number(e, i, amount, critical ? 'critical' : source?.color ?? 'plain');
    if ((source?.absorbed?.length || (source?.complete && source.others.length)) && !this.quiet && !attack?.echo && world.time >= source.echoAt) {
      source.echoAt = world.time + (source.complete ? ECHO_EVERY.all : ECHO_EVERY.some);
      this.echoes.push({ source, x: e.x[i], y: e.y[i] });
    }
    if (source?.sparks && !this.quiet && !attack?.echo && world.time >= source.sparkAt) {
      source.sparkAt = world.time + MERGE_RULES.spark[attack?.kind === 'art' ? 'art' : 'other'];
      this.sparks.push({ part: source.sparks[source.sparked++ % source.sparks.length], x: e.x[i], y: e.y[i] });
    }
    if (fx) this.applyEffects(i, fx, amount, ox, oy);
    if (e.hp[i] <= 0 || world.trophies.severs(i)) world.onKill(i, source, attack);
  }

  /** Puts the effects of a hit on enemy `i`. Bosses ignore push, freeze and root, and captains feel only a part of them. */
  applyEffects(i, fx, amount, ox, oy) {
    const e = this.world.enemies;
    const boss = ENEMIES[ENEMY_IDS[e.type[i]]].boss, firm = e.elite[i] ? CAPTAIN_RULES.firm : 1;
    if (fx.burn) e.burn[i] = fx.burn;
    if (fx.wet) e.wet[i] = fx.wet;
    if (fx.crack) { e.crackAmount[i] = e.crack[i] > 0 ? Math.max(e.crackAmount[i], fx.crack) : fx.crack; e.crack[i] = 4; }
    if (fx.shock) e.shock[i] = (boss ? fx.shock / 2 : fx.shock) * firm;
    if (fx.choke) e.choke[i] = fx.choke;
    if (!boss) {
      if (fx.freeze && e.held[i] <= 0) { e.freeze[i] = fx.freeze * firm; e.held[i] = fx.freeze + HOLD_IMMUNITY; }
      if (fx.root && e.held[i] <= 0) { e.root[i] = fx.root * firm; e.held[i] = fx.root + HOLD_IMMUNITY; }
      const force = (fx.push ?? 0) * firm / (e.scale[i] * Math.max(1, e.radius[i] / 16));
      if (force) {
        const dx = e.x[i] - ox, dy = e.y[i] - oy, d = Math.hypot(dx, dy) || 1;
        e.kx[i] = (dx / d) * force;
        e.ky[i] = (dy / d) * force;
      }
    }
    if (e.burn[i] > 0 && e.wet[i] > 0) { // Burn + Wet: both end in a burst of steam
      e.burn[i] = e.wet[i] = 0;
      this.burst(e.x[i], e.y[i], REACTION_RADIUS, REACTION_DAMAGE * this.world.might, 'steam');
    }
  }

  /** Queues an explosion. Without a colour it shows nothing, for those that are drawn elsewhere. */
  burst(x, y, radius, damage, color, source = null, fx = null) {
    if (this.bursts.length < 80) this.bursts.push({ x, y, radius, damage, color, source, fx });
  }

  /**
   * Lightning from enemy `first`, jumping to the closest unvisited neighbours.
   * Wet + Shock: the bolt gains 2 jumps the first time it meets a Wet enemy.
   */
  chain(first, jumps, damage, source, fx, range = 150, color = source.color) {
    const { world, near } = this;
    const e = world.enemies;
    const visited = new Set([first]);
    let i = first, soaked = false;
    for (;;) {
      if (!soaked && e.wet[i] > 0) { soaked = true; jumps += 2; }
      const x = e.x[i], y = e.y[i];
      this.hit(i, damage, { source, fx, ox: x, oy: y - 1 });
      world.fx.pop(x, y, 'star', color, 10, 26, 0.16, { rot: world.random() * 3 });
      if (jumps-- <= 0) return;
      let best = -1, bestDistance = Infinity;
      const n = world.grid.query(x, y, range, near);
      for (let k = 0; k < n; k++) {
        const j = near[k];
        if (visited.has(j)) continue;
        const d = (e.x[j] - x) ** 2 + (e.y[j] - y) ** 2;
        if (d < bestDistance) { bestDistance = d; best = j; }
      }
      if (best < 0) return;
      world.fx.arc(x, y, e.x[best], e.y[best], color);
      visited.add(best);
      i = best;
    }
  }

  /** Lets jutsu with absorbed elements answer the hits they landed since the last step. */
  echo() {
    for (const { source, x, y } of this.echoes.splice(0)) {
      const elements = source.complete ? ELEMENTS : [source.absorbed[source.echoes++ % source.absorbed.length]];
      for (const element of elements) ECHO[element](this.world, source, source.stats.echo, x, y, element);
    }
  }

  /** Lets the parts of a merged jutsu answer each other's hits. */
  spark() { for (const { part, x, y } of this.sparks.splice(0)) SPARKS[part.id](this.world, part, x, y); }

  /** Burn damage, then echoes and queued bursts. */
  step(dt) {
    const { world, near } = this;
    const e = world.enemies;
    for (let i = 0; i < e.count; i++) {
      if (e.hp[i] <= 0) continue;
      if (e.burn[i] > 0) {
        e.burn[i] -= dt;
        if ((e.burnTick[i] += dt) >= 0.5) {
          e.burnTick[i] -= 0.5;
          this.hit(i, (BURN_PER_SECOND / 2) * world.might);
          if (world.random() < 0.35) world.fx.burst(e.x[i], e.y[i] - 8, 1, 'fire', { speed: 20, rise: 90, size: 9, sprite: 'ember' });
        }
      }
    }
    this.quiet = true;
    this.echo();
    this.spark();
    for (const b of this.bursts.splice(0)) {
      if (b.color) world.fx.pop(b.x, b.y, 'puff', b.color, b.radius * 0.4, b.radius, 0.3, { rot: world.random() * 6 });
      const n = world.grid.query(b.x, b.y, b.radius, near);
      for (let k = 0; k < n; k++) this.hit(near[k], b.damage, { source: b.source, fx: b.fx, ox: b.x, oy: b.y });
    }
    this.quiet = false;
  }
}
