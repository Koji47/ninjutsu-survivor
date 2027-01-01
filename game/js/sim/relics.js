/**
 * Unique abilities from side quests. Their names and texts are RELICS in data/quests.js.
 */
import { RELICS } from '../data/quests.js';

const DRUM_EVERY = 8;
const TWIN = { beside: 30, behind: 8 }; // where the shadow twin stands: to the side of the player's body, and a little further back
const SOULS_EVERY = 25;
const CRAWL = 2; // seconds that time slows for after a hit, with the hourglass

/** The unique abilities a player has earned, and what they do. */
export class Relics {
  constructor(world) {
    this.world = world;
    this.found = new Set();
    this.dash = null; // Shadow Step, as something Arts can perform
    this.companion = null; // the fox, as something Attacks can belong to
    this.twin = null; // where the shadow twin stands
    this.beat = DRUM_EVERY;
    this.souls = 0;
    this.crawl = 0;
  }

  /** Whether the player has earned it. */
  has(id) { return this.found.has(id); }

  /** Gives the player an ability. Taking the same one again does nothing. */
  add(id) {
    const { world } = this;
    if (this.has(id)) return;
    this.found.add(id);
    if (id === 'step') this.dash = { ...this.source('step'), art: STEP, artWait: 0 };
    if (id === 'fox') this.companion = this.source('fox');
    if (id === 'twin') this.twin = { x: world.player.x, y: world.player.y, dx: 0, side: 1 };
    if (id === 'luck') world.rerolls += 3;
    this.refresh();
  }

  /** Something hits can be credited to. */
  source(id) {
    const { totals } = this.world, key = `relic-${id}`;
    totals[key] ??= 0;
    return { id: key, color: key, second: 'hot', level: 1, force: 1, stats: { fx: {} }, get dealt() { return totals[key]; }, set dealt(v) { totals[key] = v; } };
  }

  /** Brings companions up to the player's current strength. */
  refresh() {
    const { world, companion, dash } = this;
    if (dash) dash.force = world.might / world.mods.power;
    if (!companion) return;
    world.attacks.removeFrom(companion);
    companion.stats = { damage: 16 * world.might, size: 20, haste: world.mods.haste, velocity: 1, lasting: 1, fx: { crack: 0.15 } };
    world.attacks.add('bird', companion, { persistent: true, r: 1, seed: 1 });
  }

  /** Oni Mask: the closer to death, the harder the hits. */
  get rage() {
    const { hp, maxHp } = this.world.player;
    return this.has('mask') ? 1 + Math.max(0, 1 - hp / maxHp) : 1;
  }

  /** Soul Chain: every 25th defeat explodes. */
  onKill(x, y) {
    if (!this.has('souls') || ++this.souls % SOULS_EVERY) return;
    this.world.combat.burst(x, y, 85 * this.world.mods.area, 26 * this.world.might, 'relic-souls', this.soul ??= this.source('souls'));
  }

  /** Cracked Hourglass: a hit slows time. */
  onHurt() { if (this.has('hourglass')) this.crawl = CRAWL; }

  /** Phoenix Feather: once, death is refused. Lives won from bosses do the same. */
  refuseDeath() {
    const { world } = this, p = world.player;
    if (this.has('feather') && !this.spent) this.spent = true;
    else if (!world.trophies.refuseDeath()) return false;
    p.hp = p.maxHp / 2;
    p.invulnerable = 2;
    world.fx.pop(p.x, p.y, 'blast', 'phoenix', 60, 330, 0.7);
    world.fx.burst(p.x, p.y, 60, 'phoenix', { speed: 560, rise: 160, life: 1.1, size: 18, sprite: 'ember' });
    world.fx.shake = 1.4;
    world.combat.burst(p.x, p.y, 320, 90 * world.might, 'phoenix', this.source('feather'));
    world.shots.clearCircle(p.x, p.y, 500);
    world.sound('phoenix');
    world.emit('news', 'You refuse to die.');
    return true;
  }

  /** Moves the shadow twin and beats the drum. */
  step(dt) {
    const { world, twin } = this, p = world.player;
    this.crawl -= dt;
    if (twin) {
      // It keeps its place beside the player's body at any speed. Only the change of shoulder takes a moment.
      twin.dx += (-p.side * TWIN.beside - twin.dx) * (1 - Math.exp(-12 * dt));
      twin.x = p.x + twin.dx;
      twin.y = p.y - TWIN.behind;
      twin.side = p.side;
    }
    if (this.has('drum') && (this.beat -= dt) <= 0) {
      this.beat = DRUM_EVERY;
      const r = 270 * world.mods.area;
      world.shots.clearCircle(p.x, p.y, r);
      world.combat.burst(p.x, p.y, r, 20 * world.might, 'relic-drum', this.thump ??= this.source('drum'));
      world.fx.pop(p.x, p.y, 'ring', 'relic-drum', 30, r, 0.45);
      world.fx.shake = Math.max(world.fx.shake, 0.4);
      world.sound('quake');
    }
  }
}

/** Shadow Step is performed like a secret art, but quietly. */
const STEP = { name: RELICS.step.name, kanji: RELICS.step.kanji, script: 'step', cooldown: RELICS.step.active, power: 30, moves: true, quiet: true };
