/**
 * Side quests, and the unique abilities they reward. The objectives are in data/quests.js.
 */
import { QUEST_RULES, QUESTS, RELICS } from '../data/quests.js';

/** How close the player must come to a lantern to light it. */
const TOUCH = 54;

/** Side quests: one small objective at a time. `active` is { id, goal, progress, left, marks, prey }. */
export class Quests {
  constructor(world) {
    this.world = world;
    this.active = null;
    this.wait = QUEST_RULES.first;
    this.last = null;
    this.done = 0;
  }

  /** Begins a quest and puts what it needs into the world. */
  start(id = this.pick()) {
    const { world } = this, plan = QUESTS[id], p = world.player;
    const goal = typeof plan.goal === 'function' ? Math.round(plan.goal(world.time)) : plan.goal;
    const quest = { id, goal, progress: 0, left: plan.time, marks: [], prey: 0 };
    this.active = quest;
    this.last = id;
    if (id === 'lanterns') {
      const start = world.random() * Math.PI * 2;
      for (let k = 0; k < goal; k++) {
        const a = start + (k / goal) * Math.PI * 2, r = 330 + world.random() * 190;
        quest.marks.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, lit: false });
      }
    }
    if (id === 'thief' || id === 'captain') {
      const { spawner } = world;
      const i = id === 'thief' ? spawner.spawn('thief', { x: p.x + 190 * p.side, y: p.y - 90 }) : spawner.captain(spawner.edge(world.random() * Math.PI * 2));
      if (i < 0) { this.active = null; return; }
      quest.prey = world.enemies.id[i];
    }
    world.emit('quest', { state: 'new', quest });
  }

  /** Any quest but the last one. Captains are not hunted in the first minute or so. */
  pick() {
    const { world } = this;
    const ids = Object.keys(QUESTS).filter((id) => id !== this.last && !(id === 'captain' && world.time < 70));
    return ids[Math.floor(world.random() * ids.length)];
  }

  /** Where the quest wants the player to go: unlit lanterns, or the enemy to hunt. */
  goals() {
    const quest = this.active;
    if (!quest) return [];
    if (quest.marks.length) return quest.marks.filter((m) => !m.lit);
    if (!quest.prey) return [];
    const { enemies: e } = this.world, i = e.id.indexOf(quest.prey);
    return i >= 0 && i < e.count ? [{ x: e.x[i], y: e.y[i] }] : [];
  }

  /** Counts a defeat, if this quest cares about it. `id` is the enemy's. */
  onKill(id, attack) {
    const quest = this.active;
    if (!quest) return;
    if (quest.id === 'slaughter' || (quest.id === 'artful' && attack?.kind === 'art') || id === quest.prey) quest.progress++;
  }

  /** A hit starts the untouched quest over. */
  onHurt() { if (this.active?.id === 'untouched') this.active.progress = 0; }

  /** Follows the running quest, or waits to start the next. None starts while a boss is alive. */
  step(dt) {
    const { world, active: quest } = this;
    if (!quest) {
      if (!world.boss && (this.wait -= dt) <= 0) this.start();
      return;
    }
    quest.left -= dt;
    if (quest.id === 'untouched') quest.progress = Math.min(quest.goal, quest.progress + dt);
    for (const m of quest.marks) {
      if (m.lit || Math.hypot(m.x - world.player.x, m.y - world.player.y) > TOUCH) continue;
      m.lit = true;
      quest.progress++;
      world.fx.burst(m.x, m.y - 24, 14, 'fire', { speed: 170, rise: 90, size: 11, sprite: 'ember' });
      world.fx.pop(m.x, m.y, 'ring', 'gate', 20, 110, 0.5);
      world.sound('fire');
    }
    if (quest.progress >= quest.goal) this.finish(true);
    else if (quest.left <= 0) this.finish(false);
  }

  /** Ends the quest, with a reward or without. */
  finish(won) {
    const { world, active: quest } = this;
    this.active = null;
    this.wait = QUEST_RULES.rest;
    if (won) {
      this.done++;
      this.reward();
    } else if (quest.id === 'thief') { // gone in a puff of smoke
      const { enemies: e } = world, i = e.id.indexOf(quest.prey);
      if (i >= 0 && i < e.count) {
        world.fx.burst(e.x[i], e.y[i], 16, 'spirit', { speed: 160, size: 20, sprite: 'puff' });
        e.hp[i] = 0;
      }
    }
    world.emit('quest', { state: won ? 'done' : 'failed', quest });
  }

  /** A choice of unique abilities, or rerolls and healing once all are owned. */
  reward() {
    const { world } = this;
    const left = Object.keys(RELICS).filter((id) => !world.relics.found.has(id));
    if (left.length < 2) {
      world.rerolls += 2;
      world.heal(40);
      return;
    }
    const choices = [];
    while (choices.length < QUEST_RULES.choices && left.length) choices.push(left.splice(Math.floor(world.random() * left.length), 1)[0]);
    world.relicOffers.push(choices);
  }
}
