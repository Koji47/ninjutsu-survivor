/**
 * Secret arts: when they can be pressed, how they recharge, and the tools (Act) that every script works with.
 */
import { ART_RULES, ARTS } from '../data/arts.js';
import { MERGE_RULES } from '../data/merges.js';
import { JUTSU, tierOf } from '../data/jutsu.js';
import { ELEMENT_ARTS } from './arts-elements.js';
import { ESCORTS } from './escorts.js';
import { FUSION_ARTS } from './arts-fusions.js';
import { ULTIMATE_ARTS } from './ultimate-arts.js';

const SCRIPTS = { ...ELEMENT_ARTS, ...FUSION_ARTS, ...ULTIMATE_ARTS };
const near = [];

/** Takes the player's place in arts that do not move the ninja: poses set on it are ignored, its position is live. */
class StandIn {
  constructor(player) { Object.assign(this, { player, pose: null, lift: 0, turn: 0, fade: 0, side: player.side, invulnerable: 0 }); }
  get x() { return this.player.x; }
  get y() { return this.player.y; }
  get facing() { return this.player.facing; }
}

/**
 * What an art can do to the world. One Act is passed to each script, and its
 * hits are credited to the jutsu that performed it.
 */
export class Act {
  constructor(world, held, art) {
    const { mods } = world;
    this.world = world;
    this.held = held;
    this.art = art;
    this.color = held.color;
    this.second = held.second;
    this.stage = world.stage.direct();
    this.fx = world.fx;
    this.player = art.moves ? world.player : new StandIn(world.player);
    this.power = art.power * held.force * mods.power * (held.mastered ? 1.3 : 1) * (world.relics.has('scroll') ? 1.25 : 1);
    this.area = mods.area * (held.mastered ? 1.25 : 1);
    this.home = { x: world.player.x, y: world.player.y };
    this.tag = { kind: 'art', kills: 0, stats: held.stats }; // counts what it defeats
    this.freed = this.stage.free = !art.moves;
    this.lasts = this.left = 0; // for a form the ninja takes on: seconds in all, and seconds left
    this.enough = false; // the player pressed again to end it
  }

  /** Gives the player control again while the art goes on. */
  release() {
    if (this.freed) return;
    this.freed = this.stage.free = true;
    Object.assign(this.world.player, { pose: null, lift: 0, turn: 0, fade: 0, invulnerable: ART_RULES.mercy });
    this.player = new StandIn(this.world.player);
  }

  /** Where to strike, for arts that leave the ninja where it is: at the closest enemy with auto aim, otherwise where the player steers. */
  heading() { return this.world.autoAim && this.targets(1).length ? this.world.aim() : this.steering(); }

  /** The direction the player is pushing, or facing when standing still. Every art that moves the ninja goes this way. */
  steering() {
    const { x, y } = this.world.input;
    return Math.hypot(x, y) > 0.2 ? Math.atan2(y, x) : this.world.player.facing;
  }

  /** Hits one enemy with a `share` of the art's power, pushing it away from (x, y). */
  hit(i, share = 1, { x = this.player.x, y = this.player.y, push = 260, fx = {} } = {}) {
    this.world.combat.hit(i, this.power * share, { source: this.held, attack: this.tag, fx: { ...this.held.stats.fx, push, ...fx }, ox: x, oy: y });
  }

  /** Hits everything in a circle, away from its centre. Returns how many. */
  burst(x, y, r, share = 1, options = {}) {
    const n = this.world.grid.query(x, y, r * this.area, near);
    for (let k = 0; k < n; k++) this.hit(near[k], share, { x, y, ...options });
    return n;
  }

  /** Hits everything along a thick line. */
  cut(x1, y1, x2, y2, half, share = 1, options = {}) {
    const n = this.world.grid.queryLine(x1, y1, x2, y2, half * this.area, near);
    for (let k = 0; k < n; k++) this.hit(near[k], share, { x: x1, y: y1, ...options });
    return n;
  }

  /** A white slash across the picture. */
  slash(x, y, angle, length, width = 1, life = 0.26, color = this.color) {
    this.fx.slashes.push({ x, y, angle, length, width, life, max: life, color });
  }

  /** The big one: freeze frame, impact frame, shake and a blast. */
  impact(x, y, radius, { hold = 0.11, shake = 1.1, color = this.color, sound = 'impact' } = {}) {
    const { fx, stage } = this, r = radius * this.area;
    stage.freeze(hold);
    stage.strike();
    fx.shake = Math.max(fx.shake, shake);
    fx.pop(x, y, 'blast', color, r * 0.5, r, 0.38, { rot: this.world.random() * 6 });
    fx.pop(x, y, 'ring', color, r * 0.4, r * 1.7, 0.5);
    fx.pop(x, y, 'ring', 'hot', r * 0.2, r * 1.25, 0.35);
    fx.burst(x, y, 26, color, { speed: r * 3.4, life: 0.7, size: 13, sprite: 'splinter', drag: 3.5 });
    fx.stain(x, y, r / 26, color);
    this.world.sound(sound);
  }

  /** Leaves an afterimage of the ninja. */
  ghost(life = 0.32, color = this.color, x = this.player.x, y = this.player.y) {
    const { side, pose, lift, turn } = this.player;
    this.fx.ghosts.push({ x, y, side, pose, lift, turn, color, life, max: life });
  }

  /** Living enemies in view, nearest first. */
  targets(count) { return this.world.nearest(count); }

  /** Where enemy `i` stands. */
  at(i) { return { x: this.world.enemies.x[i], y: this.world.enemies.y[i] }; }

  /** The thickest crowd well inside the view, or the nearest enemy, or a spot ahead. */
  crowd() {
    const { world } = this, p = world.player;
    const central = ({ x, y }) => Math.abs(x - p.x) < world.viewW * 0.36 && Math.abs(y - p.y) < world.viewH * 0.32;
    const spot = world.crowds(8).find(central); // where the camera can show it whole
    if (spot) return spot;
    const [i] = this.targets(1);
    return i === undefined ? { x: p.x + Math.cos(p.facing) * 160, y: p.y + Math.sin(p.facing) * 120 } : this.at(i);
  }
}

/** Secret arts wait for the player's press. Several can play at once, but only one may move the ninja. */
export class Arts {
  constructor(world) {
    this.world = world;
    this.playing = []; // { act, held, script, escorts, closing }
    this.closing = []; // { held, part }: secret arts of a merge's other parts, waiting for their turn at the end
    this.seen = new Set();
    this.queued = null; // a press that came a moment too early
  }

  /** True while an art moves the player. */
  get owns() { return this.playing.some(({ act }) => !act.freed); }

  /** The form the ninja has taken on, while the player steers it: { act, held }. Everything else goes on meanwhile. */
  get form() { return this.playing.find(({ act, closing }) => !closing && act.art.lasts && !act.freed); }

  /** How fast arts recharge, compared with normal. */
  get haste() { return this.world.mods.haste * (this.world.relics.has('scroll') ? 1.35 : 1); }

  /** Seconds an art needs to recharge: each tier shortens it, and mastering shortens it more. */
  rest(held) {
    const { wait } = ART_RULES;
    if (!JUTSU[held.id]) return held.art.cooldown; // Shadow Step
    return held.art.cooldown * (held.complete ? wait.complete : wait.tier[tierOf(held.id)] * (held.mastered ? wait.mastered : 1));
  }

  /** How long the wait for one more use may still be while another is stored. `artWait` counts down for all of them, one after the other. */
  slack(held) { return (this.world.trophies.room(held) - 1) * this.rest(held); }
  /** True when the art can be used now. */
  ready(held) { return held.artWait <= this.slack(held); }

  /** How full an art is: `share` of its next use from 0 to 1, `left` seconds until it can be used, and how many uses are `stored` of how many. */
  charge(held) {
    const { form } = this;
    if (form?.held === held) return { share: form.act.left / (form.act.lasts || 1), left: Math.max(0, form.act.left), stored: 0, room: 1, active: true };
    const rest = this.rest(held), room = this.world.trophies.room(held), wait = Math.max(0, held.artWait), missing = Math.min(room, Math.ceil(wait / rest - 1e-6));
    return { share: missing ? Math.max(0, 1 - (wait - (missing - 1) * rest) / rest) : 1, left: Math.max(0, (wait - this.slack(held)) / this.haste), stored: room - missing, room };
  }

  /** The player asks for the art of `held`. Returns true if it began. */
  press(held) {
    if (!held || this.world.over) return false;
    if (this.form?.held === held) { this.form.act.enough = true; return true; }
    if (this.ready(held) && !(held.art.moves && this.owns)) { this.begin(held); return true; }
    if (held.artWait - this.slack(held) < ART_RULES.buffer) this.queued = { held, left: ART_RULES.buffer };
    else this.world.emit('early', held.id);
    return false;
  }

  /** Takes a share of the full wait off every art at once. */
  recharge(share = 1) { for (const held of this.world.abilities()) held.artWait -= this.rest(held) * share; }

  /** `dt` is the stage's own time: arts run at full speed while the world slows. */
  step(dt) {
    const { world, haste } = this;
    const { form } = this;
    for (const held of world.abilities()) if (held !== form?.held) held.artWait = Math.max(0, held.artWait - dt * haste); // a form recharges once it is over
    if (this.queued) {
      const { held } = this.queued;
      this.queued.left -= dt;
      if (this.queued.left <= 0 || !world.abilities().includes(held)) this.queued = null;
      else if (this.ready(held) && !(held.art.moves && this.owns)) { this.queued = null; this.begin(held); }
    }
    if (this.owns) world.player.invulnerable = Math.max(world.player.invulnerable, 0.2);
    for (const playing of [...this.playing]) {
      for (const { script } of playing.escorts) script.next(dt);
      if (playing.script.next(dt).done) this.end(playing);
      else if (playing.act.art.lasts && playing.act.freed) this.leave(playing);
    }
    const [next] = this.closing;
    if (next && !(next.part.art.moves && this.owns)) { this.closing.shift(); this.perform(next.held, next.part, true); }
  }

  /** Starts the art of `held` and its cooldown. */
  begin(held) {
    held.artWait = Math.max(0, held.artWait) + this.rest(held);
    this.perform(held, held);
  }

  /** Starts the script of an art. `part` is `held` or another part of its merge, whose own art comes `closing`, at the end. */
  perform(held, part, closing = false) {
    const { world } = this, { art } = part, p = world.player;
    const act = new Act(world, part, art), look = part.color + (part.others?.length ? '+' : ''), first = !this.seen.has(look); // a mastered form is announced again
    this.seen.add(look);
    p.gesture = 0.3;
    act.stage.set({ dusk: 1 });
    if (!art.quiet) {
      world.sound(first ? 'cutin' : 'gather');
      world.fx.pop(p.x, p.y + 12, 'seal', act.color, 20, 74, 0.5, { spin: 2.4, ground: true });
    }
    const playing = { act, held, script: SCRIPTS[art.script](act), escorts: closing || !part.ultimate?.art ? [] : (part.others ?? []).filter((o) => o.ultimate?.art).map((o) => this.escort(o)), closing };
    this.playing.push(playing);
    world.emit('art', { id: part.id, art, color: part.color, first });
    playing.script.next(0);
  }

  /** The pressed form of another part of a merge, which comes along beside the one that leads. */
  escort(part) {
    const act = new Act(this.world, part, { ...part.art, moves: false, power: part.art.power * MERGE_RULES.escortPower }), script = ESCORTS[part.art.script](act);
    act.stage.set({ dusk: 0.3 });
    script.next(0);
    return { act, script };
  }

  /** The escorts of a form go when it does. */
  leave({ escorts }) { for (const { act } of escorts.splice(0)) this.world.stage.dismiss(act.stage); }

  /** The script has finished: give back control, pull in nearby XP and report what it cut down. */
  end(playing) {
    const { act, held, closing } = playing, { world } = this;
    act.release();
    this.leave(playing);
    if (!closing) for (const part of held.others ?? []) if (!part.ultimate?.art) this.closing.push({ held, part });
    world.stage.dismiss(act.stage);
    this.playing.splice(this.playing.indexOf(playing), 1);
    if (!act.art.quiet) world.gems.attract(world.player.x, world.player.y, 300);
    world.emit('artend', { id: held.id, kills: act.tag.kills });
  }

  /** The run is over: drop everything where it stands. */
  cancel() {
    for (const playing of this.playing) {
      playing.act.release();
      this.leave(playing);
      this.world.stage.dismiss(playing.act.stage);
    }
    this.closing = [];
    this.playing = [];
    this.queued = null;
  }
}
