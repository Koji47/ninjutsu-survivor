/**
 * The state of one run and the order in which everything in it moves. Start reading here to follow the rules of the game.
 */
import { LIMITS, PLAYER, RUN, xpForLevel } from '../config.js';
import { CAPTAIN_RULES } from '../data/captains.js';
import { chargersAt, ENEMIES, ENEMY_IDS } from '../data/enemies.js';
import { ART_RULES, ARTS, FIVE_ART } from '../data/arts.js';
import { BOONS, startingMods } from '../data/boons.js';
import { buildStats, forceOf, growth } from '../data/growth.js';
import { isPersistent, JUTSU, tierOf } from '../data/jutsu.js';
import { isMerged, mergedName, partsOf } from '../data/merges.js';
import { choosesPath, ultimateOf } from '../data/ultimates.js';
import { Arts } from './arts.js';
import { Attacks } from './attacks.js';
import { Captains } from './captains.js';
import { CASTS } from './casts.js';
import { Combat } from './combat.js';
import { Effects } from './effects.js';
import { Enemies, Grid } from './enemies.js';
import { Gates } from './gates.js';
import { mindOf } from './minds.js';
import { Hazards } from './hazards.js';
import { Pickups, Shots } from './pickups.js';
import { applyCard, applyCombine, drawCards, jutsuAt } from './progression.js';
import { Quests } from './quests.js';
import { Relics } from './relics.js';
import { Spawner } from './spawner.js';
import { Stage } from './stage.js';
import { Trophies } from './trophies.js';

const near = [];
const JOY = [0, 0, 30, 60]; // health for making or mastering a jutsu of each tier

/** Joins the live parts of a merged jutsu: each answers the others' hits, wears their colour and shares their effects. */
function blend(live) {
  const parts = [live, ...live.others], all = Object.assign({}, ...parts.map((t) => t.stats.fx));
  for (const t of parts) {
    t.sparks = parts.filter((o) => o !== t);
    t.second = t.sparks[0].color;
    for (const stats of [t.stats, t.always]) if (stats) stats.fx = { ...all, push: 0, ...stats.fx };
  }
  if (live.ultimate?.art) live.art = { ...live.art, name: mergedName(live) };
}

/**
 * One run of the game. Knows nothing about the browser: `step(dt, input)` advances it,
 * the renderer reads it, and `emit(event, data)` reports sounds and moments.
 */
export class World {
  /** `start` is the first element, `random` a source of numbers from 0 to 1 (tests pass a seeded one), `viewW` and `viewH` the part of the world on screen. */
  constructor({ start, random = Math.random, emit = () => {}, viewW = 1280, viewH = 720, autoAim = true }) {
    Object.assign(this, { random, emit, viewW, viewH, autoAim });
    this.time = 0;
    this.kills = 0;
    this.gatesSealed = 0;
    this.level = 1;
    this.xp = 0;
    this.xpNext = xpForLevel(1);
    this.levelsPending = 0;
    this.over = null; // 'won' or 'lost'
    this.boss = null;
    this.player = {
      x: 0, y: 0, hp: PLAYER.hp, maxHp: PLAYER.hp, radius: PLAYER.radius, pickup: PLAYER.pickup,
      facing: 0, side: 1, moving: false, stride: 0, invulnerable: 0, hurt: 0, hidden: 0,
      pose: null, lift: 0, turn: 0, fade: 0, gesture: 0, // set by arts: how the ninja is drawn
    };
    this.origin = this.player; // where casts come from: the player, or for a moment their shadow twin
    this.input = { x: 0, y: 0 };
    this.mods = startingMods(); // the sum of every upgrade taken
    this.rerolls = RUN.rerolls;
    this.relicOffers = []; // choices of unique abilities waiting to be made
    this.frenzy = 0; // seconds of double casting left
    this.healed = 0; // healing from kills lately, which is capped
    this.enemies = new Enemies(LIMITS.enemies);
    this.grid = new Grid(LIMITS.enemies);
    this.fx = new Effects(random);
    this.combat = new Combat(this);
    this.attacks = new Attacks(this);
    this.gems = new Pickups(this);
    this.shots = new Shots(this);
    this.hazards = new Hazards(this);
    this.charging = 0; // demons gathering a special attack
    this.trophies = new Trophies(this);
    this.captains = new Captains(this);
    this.spawner = new Spawner(this);
    this.gates = new Gates(this);
    this.stage = new Stage();
    this.arts = new Arts(this);
    this.totals = {}; // damage by jutsu, including ones used up
    this.relics = new Relics(this);
    this.quests = new Quests(this);
    this.held = [];
    this.made = new Set(); // jutsu made in this run: each earns a free card once
    this.setHeld([jutsuAt(start, 1)]);
    this.grid.build(this.enemies, 0, 0);
  }

  sound(name) { this.emit('sound', name); }
  /** Only a few ordinary demons may gather a special attack at once, more as the night goes on. */
  mayCharge(i) {
    if (this.isBoss(i)) return true;
    if (this.charging >= chargersAt(this.time)) return false;
    this.charging++;
    return true;
  }

  isBoss(i) { return ENEMIES[ENEMY_IDS[this.enemies.type[i]]].boss === true; }

  // ---- Jutsu ------------------------------------------------------------

  /** Everything the player can press, in order: the arts of held jutsu, then Shadow Step. */
  abilities() { return this.relics.dash ? [...this.held, this.relics.dash] : this.held; }

  /** How strong the player is apart from their jutsu, for reactions and unique abilities. */
  get might() { return this.mods.power * (1 + 0.09 * (this.level - 1)); }
  get rage() { return this.relics.rage; }

  /** Three cards for a level-up. */
  drawCards() {
    const { held, mods, level, random } = this;
    return drawCards({ held, mods, level, random, luck: this.relics.has('luck') ? 2 : 1 });
  }

  /** Applies a chosen card. */
  takeCard(card) {
    this.levelsPending--;
    if (card.type === 'boon') this.takeBoon(card);
    else {
      const before = this.held.find((t) => t.id === card.id)?.mastered;
      this.setHeld(applyCard(this.held, card));
      const now = this.held.find((t) => t.id === card.id);
      if (now.mastered && (!before || now.complete)) this.master(now);
    }
  }

  /** Applies an upgrade card. */
  takeBoon({ id, amount }) { this.raise(BOONS[id].stat, amount, BOONS[id].top); }

  /** Raises one of the player's strengths for the rest of the run. */
  raise(stat, amount, top = Infinity) {
    const { mods, player: p } = this;
    mods[stat] = Math.min(Math.max(top, mods[stat]), mods[stat] + amount);
    if (stat === 'vitality') {
      p.maxHp = PLAYER.hp + mods.vitality;
      this.heal(amount);
    }
    p.pickup = PLAYER.pickup * mods.magnet;
    this.setHeld(this.held);
  }

  /** Pays for new cards. Returns false when no rerolls are left. */
  reroll() {
    if (this.rerolls <= 0) return false;
    this.rerolls--;
    return true;
  }

  /** Takes a unique ability from the oldest offer that is waiting. */
  takeRelic(id) {
    this.relicOffers.shift();
    this.relics.add(id);
  }

  /** The first jutsu whose ultimate form waits to be chosen. */
  get choosing() { return this.held.find(choosesPath); }

  /** The last upgrade of a tier 3 jutsu: one of its two paths, for good. */
  takePath(id, path) {
    const held = this.held.find((t) => t.id === id);
    if (!held || !choosesPath(held) || !ultimateOf({ id, path })) return false;
    this.setHeld(this.held.map((t) => (t === held ? { ...t, path } : t)));
    held.artWait = 0;
    this.celebrate(held);
    this.fx.pop(this.player.x, this.player.y, 'seal', held.second, 60, 420, 1.4, { spin: 1.6, ground: true });
    this.emit('ultimate', held);
    return true;
  }

  /** The moment a mix is mastered by a level-up. */
  master(held) {
    held.artWait = 0;
    this.celebrate(held);
    this.emit('mastered', held);
  }

  /**
   * Mixes two held jutsu into `form`, one of their outcomes. Returns { made, kind, before, after, card }:
   * the live jutsu, 'new', 'grown' or 'merged', the entry of the jutsu that grew as it was and as it is, and whether
   * a free card came with it. Returns null if they are not ready.
   */
  combine(idA, idB, form) {
    const result = applyCombine(this.held, idA, idB, form);
    if (!result) return null;
    const { id } = result.made, old = result.kind !== 'merged' && this.held.find((t) => t.id === id);
    const before = old && { id, levels: old.levels, spare: old.spare, peak: old.peak, path: old.path, stats: old.stats };
    this.setHeld(result.held);
    const key = partsOf(result.made).map((p) => p.id).sort().join('+'), card = !this.made.has(key); // only the first time, so that mixing cannot pay for itself forever
    if (card) this.levelsPending++;
    this.made.add(key);
    const made = this.held.find((t) => t.id === id);
    made.artWait = 0; // its secret art is ready at once
    this.celebrate(made);
    return { made, kind: result.kind, before, after: { ...result.made, stats: made.stats }, card };
  }

  /** The blast that greets a new jutsu: it heals, clears the air and throws the crowd back. */
  celebrate({ id, color, second }) {
    const { fx, player: p } = this;
    this.heal(JOY[tierOf(id)]);
    this.stage.strike();
    fx.shake = 1.4;
    for (const [sprite, from, to, life] of [['ring', 20, 620, 0.8], ['ring', 10, 400, 0.65], ['blast', 40, 260, 0.45]]) fx.pop(p.x, p.y, sprite, color, from, to, life);
    for (let k = 0; k < 10; k++) fx.pop(p.x + Math.cos(k * 0.63) * 190, p.y + Math.sin(k * 0.63) * 145, 'blast', k % 2 ? second : color, 20, 90, 0.5, { rot: k });
    fx.burst(p.x, p.y, 70, color, { speed: 720, life: 1, size: 16, sprite: 'splinter' });
    fx.burst(p.x, p.y, 40, second, { speed: 520, rise: 120, life: 1.1, size: 16, sprite: 'ember' });
    this.shots.clearCircle(p.x, p.y, 700);
    this.hazards.clear();
    this.combat.burst(p.x, p.y, 480, 60 * this.might, color, null, { push: 620 });
    p.invulnerable = Math.max(p.invulnerable, 1);
  }

  /** The flash around the ninja when a trophy is won. */
  triumph() {
    const { fx, player: p } = this;
    this.stage.strike();
    fx.shake = Math.max(fx.shake, 0.9);
    for (const [sprite, from, to, life] of [['ring', 20, 460, 0.7], ['ring', 10, 280, 0.55], ['blast', 30, 150, 0.4]]) fx.pop(p.x, p.y, sprite, 'trophy', from, to, life);
    fx.burst(p.x, p.y, 46, 'trophy', { speed: 480, rise: 160, life: 1, size: 15, sprite: 'ember' });
    this.shots.clearCircle(p.x, p.y, 420);
    this.combat.burst(p.x, p.y, 260, 20 * this.might, null, null, { push: 560 });
    p.invulnerable = Math.max(p.invulnerable, 0.8);
  }

  /** Syncs live jutsu with { id, levels, spare, peak, path, merged } entries, rebuilding stats and permanent attacks. */
  setHeld(entries) {
    const old = this.parts, lives = (id) => old.find((t) => t.id === id) ?? this.newJutsu(id);
    this.held = entries.map(({ id, levels, spare, peak, path, merged }) => {
      const live = this.dress(lives(id), { id, levels, spare, peak, path, merged });
      live.others = (merged ?? []).map((part) => this.dress(lives(part.id), { ...part, levels, spare, peak, merged: partsOf(live).filter((p) => p.id !== part.id) }));
      if (live.others.length) blend(live);
      return live;
    });
    for (const gone of old) if (!this.parts.includes(gone)) this.attacks.removeFrom(gone);
    for (const live of this.parts) {
      if (!isPersistent(live.id) && !live.always) continue;
      this.attacks.removeFrom(live, true);
      if (isPersistent(live.id)) this.cast(live);
      if (live.always) this.addAlways(live);
    }
    this.relics.refresh();
  }

  /** Everything about a live jutsu that follows from its entry. */
  dress(live, entry) {
    const { id } = entry, ultimate = ultimateOf(entry), { step, mastered, absorbed, complete } = growth(entry);
    return Object.assign(live, entry, {
      level: step, mastered, absorbed, complete, ultimate, others: [], sparks: null,
      art: ultimate?.art ? { ...ultimate.art, name: ultimate.name, kanji: ultimate.kanji, text: ultimate.text, moves: !!ultimate.art.lasts } : complete && !isMerged(entry) ? FIVE_ART : ARTS[id],
      force: forceOf(entry), stats: buildStats(entry, this.mods), always: ultimate?.always && buildStats(entry, this.mods, ultimate.always),
      color: mastered ? `${id}-m` : id, second: complete ? 'five' : mastered ? `${id}-m2` : `${id}-2`,
    });
  }

  /** Every live jutsu, with the parts of a merge one by one. */
  get parts() { return this.held.flatMap((t) => [t, ...t.others]); }

  /** Puts the attack of an ultimate path that never stops into the world. */
  addAlways(held) {
    const { always: stats } = held, { kind, damage, size, swarm, calm } = stats, { x, y, facing: angle } = this.player, n = swarm ? stats.count : 1;
    for (let k = 0; k < n; k++) this.attacks.add(kind, held, { stats, damage, size, x, y, angle, fx: calm ? {} : { ...stats.fx, push: kind === 'seawall' ? 420 : 0 }, blend: held.sparks?.[0] ?? null, second: calm ? `${held.id}-m2` : held.second, seed: k * 2.1, r: 1, persistent: true });
  }

  /** The live part of a jutsu: cooldowns and counters. `dealt` is kept in `totals`, so that it outlives the jutsu. */
  newJutsu(id) {
    const { totals } = this;
    totals[id] ??= 0;
    return {
      id, stats: null, cooldown: 0.3, casts: 0,
      echoAt: 0, echoes: 0, sparkAt: 0, sparked: 0, others: [],
      artWait: ART_RULES.firstCharge,
      get dealt() { return totals[id]; },
      set dealt(value) { totals[id] = value; },
    };
  }

  /** Performs a jutsu once. False means there was nothing to aim at. */
  cast(held) { return CASTS[JUTSU[held.id].form](this, held); }

  /** Casts every jutsu whose cooldown is over. A war drum doubles the pace, and the shadow twin repeats every third cast. */
  castAll(dt) {
    const { twin } = this.relics;
    for (const held of this.parts) {
      if (isPersistent(held.id)) continue;
      held.cooldown -= dt * (this.frenzy > 0 ? 2 : 1);
      if (held.cooldown > 0) continue;
      if (this.cast(held) === false) { held.cooldown = 0.15; continue; }
      held.cooldown = held.stats.cooldown;
      if (!twin || ++held.casts % 3) continue;
      this.origin = twin;
      this.cast(held);
      this.origin = this.player;
    }
  }

  // ---- Targeting --------------------------------------------------------

  /** Whether enemy `i` is on screen. */
  inView(i, margin = 0) {
    const e = this.enemies, p = this.player;
    return Math.abs(e.x[i] - p.x) < this.viewW / 2 + margin && Math.abs(e.y[i] - p.y) < this.viewH / 2 + margin;
  }

  /** The `count` nearest visible enemies, closest first. */
  nearest(count) {
    const e = this.enemies, p = this.player;
    const best = [];
    for (let i = 0; i < e.count; i++) {
      if (e.hp[i] <= 0 || !this.inView(i)) continue;
      const d = (e.x[i] - p.x) ** 2 + (e.y[i] - p.y) ** 2;
      if (best.length === count && d >= best[count - 1].d) continue;
      let at = best.length;
      while (at > 0 && best[at - 1].d > d) at--;
      best.splice(at, 0, { i, d });
      if (best.length > count) best.pop();
    }
    return best.map((b) => b.i);
  }

  /** The direction to attack in: at the closest enemy, or the way the player faces when auto aim is off or nobody is near. */
  aim() {
    const [i] = this.autoAim ? this.nearest(1) : [];
    return i === undefined ? this.player.facing : Math.atan2(this.enemies.y[i] - this.origin.y, this.enemies.x[i] - this.origin.x);
  }

  /** The nearest enemy to a point that `skip` (a Map of enemy ids) does not hold, or -1. */
  nearestTo(x, y, range, skip) {
    const e = this.enemies;
    const n = this.grid.query(x, y, range, near);
    let best = -1, bestDistance = Infinity;
    for (let k = 0; k < n; k++) {
      const i = near[k];
      const d = (e.x[i] - x) ** 2 + (e.y[i] - y) ** 2;
      if (d < bestDistance && !skip.has(e.id[i])) { best = i; bestDistance = d; }
    }
    return best;
  }

  /** A random enemy on screen, or -1. */
  randomVisible() {
    const n = this.enemies.count;
    for (let tries = 0; tries < 24 && n; tries++) {
      const i = Math.floor(this.random() * n);
      if (this.enemies.hp[i] > 0 && this.inView(i, -10)) return i;
    }
    return this.nearest(1)[0] ?? -1;
  }

  /** Centres of the thickest crowds in view, found by sampling. Crowds near the player count for more. */
  crowds(count) {
    const e = this.enemies;
    const spots = [];
    for (let s = 0; s < 28 && e.count; s++) {
      const i = Math.floor(this.random() * e.count);
      if (e.hp[i] > 0 && this.inView(i, -20)) spots.push({ x: e.x[i], y: e.y[i], n: this.grid.query(e.x[i], e.y[i], 70, near) / (1 + Math.hypot(e.x[i] - this.player.x, e.y[i] - this.player.y) / 160) });
    }
    spots.sort((a, b) => b.n - a.n);
    const chosen = [];
    for (const { x, y } of spots) {
      if (chosen.every((c) => Math.hypot(c.x - x, c.y - y) > 110)) chosen.push({ x, y });
      if (chosen.length === count) break;
    }
    return chosen;
  }

  // ---- Player -----------------------------------------------------------

  /** Gives health back, up to the maximum. */
  heal(amount) {
    const p = this.player;
    p.hp = Math.min(p.maxHp, p.hp + amount);
    this.fx.burst(p.x, p.y, 10, 'heal', { speed: 60, rise: 120, size: 8, spread: 14 });
  }

  /** Hurts the player, unless they are still safe from the last hit. */
  hurtPlayer(damage) {
    const p = this.player;
    if (p.invulnerable > 0 || this.over) return;
    p.hp -= damage * (1 - this.mods.armor);
    this.quests.onHurt();
    this.relics.onHurt();
    p.invulnerable = PLAYER.invulnerable;
    p.hurt = 0.25;
    this.fx.shake = Math.max(this.fx.shake, 0.5);
    this.fx.burst(p.x, p.y, 8, 'danger', { speed: 160, size: 8 });
    this.sound('hurt');
    if (p.hp <= 0 && !this.relics.refuseDeath()) this.finish('lost');
  }

  /** Adds XP. One gem can be worth several levels. */
  gainXp(amount) {
    this.xp += amount * this.mods.wisdom;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      this.levelsPending++;
      this.xpNext = xpForLevel(this.level);
    }
    this.sound('gem');
  }

  /** Ends the run as 'won' or 'lost'. */
  finish(result) {
    if (this.over) return;
    this.over = result;
    this.arts.cancel();
    this.emit('over', result);
  }

  /** Walks the ninja and lets them recover. `input` is a direction no longer than 1. */
  movePlayer(dt, input) {
    const p = this.player;
    const strength = Math.min(1, Math.hypot(input.x, input.y)), speed = PLAYER.speed * this.mods.move * strength * dt;
    p.moving = strength > 0.15;
    if (p.moving) {
      p.facing = Math.atan2(input.y, input.x);
      p.x += Math.cos(p.facing) * speed;
      p.y += Math.sin(p.facing) * speed;
      if (Math.abs(input.x) > 0.1) p.side = Math.sign(input.x);
      p.stride += dt * 11 * strength;
    }
    p.hp = Math.min(p.maxHp, p.hp + (PLAYER.regen + this.mods.regen) * dt);
  }

  // ---- Enemies ----------------------------------------------------------

  /** Everything a defeat sets off: XP, items, quests, and the powers of the jutsu that did it. */
  onKill(i, source, attack) {
    const e = this.enemies;
    const x = e.x[i], y = e.y[i];
    e.hp[i] = 0;
    this.kills++;
    if (attack) attack.kills++;
    if (e.xp[i] > 0) this.gems.drop(x, y, e.xp[i]);
    this.fx.burst(x, y, e.elite[i] ? 18 : 4, 'spirit', { speed: 170, size: 7 * e.scale[i], drag: 5 });
    this.fx.fling(e.type[i], x, y, e.kx[i] * 1.5, e.ky[i] * 1.5, e.scale[i], e.face[i]);
    this.fx.stain(x, y + e.radius[i] * 0.6, e.radius[i] / 15, e.elite[i] || this.random() < 0.12 ? 'danger' : 'spirit');
    this.quests.onKill(e.id[i], attack);
    this.relics.onKill(x, y);
    if (e.elite[i]) this.captains.fall(i, x, y);
    else this.dropItem(x, y);

    const stats = attack?.stats;
    if (stats?.feeds && attack.kind === 'roots' && this.random() < 0.04) this.gems.item('heal', x, y);
    if (stats?.leech && this.healed < 6) { this.healed += stats.leech; this.player.hp = Math.min(this.player.maxHp, this.player.hp + stats.leech); }
    if (stats?.seeds && attack.kind === 'cloud' && !attack.seeded && this.random() < 0.5) {
      this.attacks.add('cloud', source, { x, y, life: 1.6, size: attack.size * 0.5, seeded: true });
    }
    if (stats?.brittle && !attack.echo && e.freeze[i] > 0) { // frozen through: it shatters, and the cold spreads
      this.fx.burst(x, y, 6, source.second, { speed: 300, size: 11, sprite: 'splinter' });
      this.combat.burst(x, y, 72, stats.damage * 0.5, source.color, source, { freeze: 1 });
    }
    if (stats?.kindles && attack.kind === 'seeker' && !attack.seeded) {
      const angle = this.random() * 6.3;
      this.attacks.add('seeker', source, { x, y, angle, vx: Math.cos(angle) * 300, vy: Math.sin(angle) * 300, life: 1.6, pierce: 3, seeded: true });
    }
    if (this.isBoss(i)) this.onBossKill(i, x, y);
  }

  /** Now and then an ordinary demon leaves something useful. */
  dropItem(x, y) {
    const roll = this.random() * 260;
    if (roll < 0.55) this.gems.item('heal', x + 14, y);
    else if (roll < 0.85) this.gems.item(['scroll', 'wardrum', 'blasttag', 'hourglass'][Math.floor(this.random() * 4)], x + 14, y);
  }

  /** What picked-up items do. */
  useItem(type) {
    const p = this.player;
    if (type === 'heal') this.heal(20);
    if (type === 'scroll') for (const g of this.gems.gems) g.speed ||= 300;
    if (type === 'magnet') {
      this.gems.sweep();
      for (const [from, to] of [[620, 40], [420, 20]]) this.fx.pop(p.x, p.y, 'ring', 'magnet', from, to, 0.55, { ground: true });
      this.sound('magnet');
    }
    if (type === 'trophy') this.trophies.claim();
    if (type === 'greattrophy') this.trophies.offer();
    if (type === 'wardrum') { this.frenzy = 10; this.emit('news', 'War drum: everything casts twice as fast for 10 seconds'); }
    if (type === 'hourglass') { this.arts.recharge(); this.emit('news', 'Hourglass: every secret art is ready'); }
    if (type === 'blasttag') {
      this.fx.pop(p.x, p.y, 'blast', 'danger', 80, 520, 0.6);
      this.fx.shake = 1.2;
      this.stage.strike();
      this.combat.burst(p.x, p.y, 520, 70 * this.might, 'danger');
      this.shots.clearCircle(p.x, p.y, 700);
      this.hazards.clear();
      this.sound('impact');
      this.emit('news', 'Blast tag');
    }
    this.sound('pickup');
  }

  /** What a boss leaves behind. The last one ends the night. */
  onBossKill(i, x, y) {
    this.rerolls += 2;
    this.gems.item('heal', x - 24, y);
    this.gems.item('magnet', x - 40, y + 30);
    this.gems.item('greattrophy', x + 40, y + 10);
    this.fx.shake = 1.2;
    this.fx.pop(x, y, 'blast', 'danger', 40, 260, 0.8, { add: 1 });
    this.fx.burst(x, y, 60, 'spirit', { speed: 340, life: 1.2, size: 20, sprite: 'puff' });
    this.sound('boss');
    if (ENEMIES[ENEMY_IDS[this.enemies.type[i]]].final) this.finish('won');
    if (this.boss?.id === this.enemies.id[i]) this.boss = null;
  }

  /** Moves every demon, runs down its effects, and lets it touch the player. */
  stepEnemies(dt) {
    if (this.relics.crawl > 0) dt *= 0.25;
    const e = this.enemies, p = this.player;
    const calm = Math.exp(-7 * dt);
    let charging = 0;
    for (let i = 0; i < e.count; i++) {
      if (e.hp[i] <= 0) continue;
      e.flash[i] -= dt;
      e.wet[i] -= dt;
      e.crack[i] -= dt;
      e.shock[i] -= dt;
      e.choke[i] -= dt;
      e.freeze[i] -= dt;
      e.root[i] -= dt;
      e.held[i] -= dt;
      e.hurry[i] -= dt;
      e.ward[i] -= dt;

      const dx = p.x - e.x[i], dy = p.y - e.y[i];
      const distance = Math.hypot(dx, dy) || 1;
      e.charge[i] = 0;
      const still = e.freeze[i] > 0 || e.root[i] > 0 || e.shock[i] > 0;
      if (!still) {
        let angle = Math.atan2(dy, dx), pace = 1;
        if (p.hidden > 0 && !this.isBoss(i)) { // lost sight of the player: drift
          angle = e.phase[i] * 7 + this.time;
          pace = 0.4;
        } else {
          const mind = mindOf(e.type[i]);
          if (mind) ({ angle, pace } = mind(this, i, dt, angle, distance));
        }
        const speed = e.speed[i] * pace * e.slow[i] * (e.wet[i] > 0 ? 0.8 : 1) * (e.hurry[i] > 0 ? CAPTAIN_RULES.rush.pace : 1);
        e.x[i] += Math.cos(angle) * speed * dt;
        e.y[i] += Math.sin(angle) * speed * dt;
        e.phase[i] += dt * (0.4 + (speed / 60) * 0.8);
        if (Math.abs(dx) > 4) e.face[i] = Math.sign(dx);
      }
      if (e.charge[i] > 0) charging++;
      e.x[i] += e.kx[i] * dt;
      e.y[i] += e.ky[i] * dt;
      e.kx[i] *= calm;
      e.ky[i] *= calm;
      e.slow[i] = 1;

      const pushed = e.kx[i] ** 2 + e.ky[i] ** 2 > 3600;
      this.separate(i, pushed && e.burn[i] > 0);
      if (distance < e.radius[i] * 0.85 + p.radius && e.freeze[i] <= 0 && e.shock[i] <= 0) {
        this.hurtPlayer(e.damage[i] * (e.choke[i] > 0 ? 0.7 : 1));
      }
      if (this.boss?.id === e.id[i]) this.boss.share = e.hp[i] / e.maxHp[i];
    }
    this.charging = charging;
  }

  /** Keeps enemies from standing inside each other. Burn + Push: a burning, flying enemy ignites those it meets. */
  separate(i, ignites) {
    const e = this.enemies;
    const r = e.radius[i];
    const n = Math.min(10, this.grid.query(e.x[i], e.y[i], r * 0.6, near));
    for (let k = 0; k < n; k++) {
      const j = near[k];
      if (j === i) continue;
      if (ignites && e.burn[j] <= 0) e.burn[j] = 3;
      const dx = e.x[i] - e.x[j], dy = e.y[i] - e.y[j];
      const d = Math.hypot(dx, dy) || 0.01, gap = (r + e.radius[j]) * 0.8 - d;
      if (gap <= 0) continue;
      const give = (gap * 0.35 * e.radius[j]) / (r + e.radius[j]);
      e.x[i] += (dx / d) * give;
      e.y[i] += (dy / d) * give;
    }
  }

  // ---- Main step --------------------------------------------------------

  /**
   * Advances the run by `dt` seconds. The grid is built after spawning and before anything looks for a target, and the dead are only
   * swept away at the end, so rows stay valid throughout.
   */
  step(dt, input) {
    this.input = input;
    const real = this.stage.step(dt);
    if (!real) return; // a freeze frame
    this.fx.step(real);
    if (this.over) return;
    dt = real * this.stage.pace; // the world may crawl while an art plays at full speed
    this.time += dt;
    this.frenzy -= dt;
    this.healed = Math.max(0, this.healed - 6 * dt);
    for (const timer of ['invulnerable', 'hurt', 'hidden', 'gesture']) this.player[timer] -= dt;
    this.player.hurt = this.arts.owns ? 0 : this.player.hurt;
    if (!this.arts.owns) this.movePlayer(dt, input);
    this.spawner.step(dt);
    this.grid.build(this.enemies, this.player.x, this.player.y);
    this.arts.step(real);
    if (!this.arts.owns || this.arts.form) this.castAll(dt);
    this.gates.step(dt);
    this.quests.step(dt);
    this.captains.step(dt);
    this.relics.step(dt);
    this.attacks.step(dt);
    this.combat.step(dt);
    this.stepEnemies(dt);
    const slowed = this.relics.crawl > 0 ? dt * 0.25 : dt;
    this.shots.step(slowed);
    this.hazards.step(slowed);
    this.enemies.sweep();
    this.gems.step(dt);
  }
}
