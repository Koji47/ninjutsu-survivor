/**
 * Trophies from captains and bosses. The list and its numbers are in data/trophies.js.
 */
import { TROPHIES, TROPHY_RULES } from '../data/trophies.js';

/** The trophies taken in this run, and what they do. */
export class Trophies {
  constructor(world) {
    this.world = world;
    this.taken = {}; // how many of each
    this.sums = {}; // and what they add up to
    this.offers = []; // choices from bosses waiting to be made
    this.lives = 0;
  }

  /** How many of one have been taken. Shadow Step may also have come from a side quest. */
  count(id) { return id === 'step' && this.world.relics.dash ? 1 : this.taken[id] ?? 0; }
  /** Whether at least one has been taken. */
  has(id) { return this.count(id) > 0; }

  /** Those that can still be won, from a captain or (`great`) a boss. */
  open(great = false) {
    return Object.keys(TROPHIES).filter((id) => {
      const { top, needs, weight, great: rare } = TROPHIES[id];
      return weight > 0 && this.count(id) < top && (!needs || this.has(needs)) && (great || !rare);
    });
  }

  /** What the next captain's trophy turns out to be. */
  pick(pool = this.open()) {
    const { random } = this.world;
    let roll = random() * pool.reduce((sum, id) => sum + TROPHIES[id].weight, 0);
    return pool.find((id) => (roll -= TROPHIES[id].weight) < 0) ?? 'spoils';
  }

  /** A captain's trophy: used on the spot, so the fight never stops. */
  claim() {
    const id = TROPHY_RULES.opening.find((first) => !this.has(first)) ?? this.pick();
    this.take(id);
    return id;
  }

  /** A boss's trophy: a choice of three. */
  offer() {
    const pool = this.open(true), choices = [];
    while (choices.length < TROPHY_RULES.choices && pool.length) {
      const id = this.pick(pool);
      choices.push(id);
      pool.splice(pool.indexOf(id), 1);
    }
    this.offers.push(choices.length ? choices : ['spoils']);
  }

  /** The player picked one of a boss's trophies. */
  choose(id) {
    this.offers.shift();
    this.take(id, true);
  }

  /** Applies a trophy. `great` ones, from bosses, are worth more. */
  take(id, great = false) {
    const { world } = this, { stat, gain } = TROPHIES[id], amount = gain[great ? 1 : 0];
    if (id === 'step') world.relics.add('step');
    this.taken[id] = (this.taken[id] ?? 0) + 1;
    this.sums[id] = (this.sums[id] ?? 0) + amount;
    if (stat) world.raise(stat, amount);
    if (id === 'life') this.lives++;
    if (id === 'spoils') world.rerolls += amount;
    if (id === 'heart' || id === 'spoils') world.heal(world.player.maxHp);
    world.triumph();
    world.emit('trophy', { id, amount });
  }

  /** How many uses something on a button can hold. */
  room(held) { return 1 + (this.sums[held === this.world.relics.dash ? 'dash' : 'store'] ?? 0); }

  /** Whether a demon with this share of its health left is finished off. */
  severs(i) {
    const { enemies: e } = this.world;
    return this.has('sever') && !e.elite[i] && !this.world.isBoss(i) && e.hp[i] < e.maxHp[i] * TROPHY_RULES.sever;
  }

  /** Where Shadow Step ends. */
  onStep(act) {
    const { world } = this, p = world.player;
    if (this.has('quick')) for (const held of world.parts) held.cooldown = 0;
    if (!this.has('burst')) return;
    const { r, damage } = TROPHY_RULES.burst;
    act.burst(p.x, p.y, r, (damage * world.might) / act.power, { push: 420 });
    world.fx.pop(p.x, p.y, 'blast', 'flame', 40, r * world.mods.area, 0.35);
    world.fx.pop(p.x, p.y, 'ring', 'flame', 30, r * 1.3 * world.mods.area, 0.4);
    world.fx.burst(p.x, p.y, 16, 'flame', { speed: 420, size: 13, sprite: 'ember' });
    world.fx.shake = Math.max(world.fx.shake, 0.6);
    world.sound('blast');
  }

  /** Spends a Second Life, if there is one. */
  refuseDeath() {
    if (this.lives <= 0) return false;
    this.lives--;
    return true;
  }
}
