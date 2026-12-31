/**
 * Captains: elite demons with a name and a power. What each kind looks like and says is in data/captains.js.
 */
import { CAPTAINS, CAPTAIN_NAMES, CAPTAIN_RULES } from '../data/captains.js';

const near = [];
const RULES = CAPTAIN_RULES;

/** What each kind of captain does to the fight around it, every few seconds. */
const POWERS = {
  /** Drives every demon in reach into a rush. */
  drummer({ world }, i, { reach, color }) {
    const e = world.enemies, n = world.grid.query(e.x[i], e.y[i], reach, near);
    for (let k = 0; k < n; k++) if (near[k] !== i) e.hurry[near[k]] = RULES.rush.lasts;
    world.fx.pop(e.x[i], e.y[i], 'ring', color, 30, reach, 0.6, { ground: true });
    world.fx.pop(e.x[i], e.y[i], 'ring', color, 10, reach * 0.6, 0.6, { ground: true });
    world.sound('drum');
  },

  /** Shields every demon in reach. It is renewed several times a second, so it ends soon after the captain does. */
  iron({ world }, i, { reach }) {
    const e = world.enemies, n = world.grid.query(e.x[i], e.y[i], reach, near);
    for (let k = 0; k < n; k++) if (near[k] !== i) e.ward[near[k]] = 0.4;
  },

  /** Marked fires on the player's path, one after the other. */
  hellfire({ world }, i) {
    const e = world.enemies, p = world.player, { count, apart, r, delay } = RULES.fire;
    for (let k = 0; k < count; k++) {
      const lead = p.moving ? k * 95 : k * 40, a = p.facing + (k ? (world.random() - 0.5) * 0.9 : 0);
      world.hazards.lob(i, p.x + Math.cos(a) * lead, p.y + Math.sin(a) * lead, r, delay + k * apart, e.damage[i] * 0.8, 'hellfire');
    }
    world.sound('kindle');
  },

  /** Calls a circle of demons to its side. */
  summoner({ world }, i, { color }) {
    const e = world.enemies, id = world.spawner.pickType(world.time);
    for (let k = 0; k < RULES.calls; k++) {
      const a = (k / RULES.calls) * Math.PI * 2, x = e.x[i] + Math.cos(a) * 105, y = e.y[i] + Math.sin(a) * 105;
      world.spawner.spawn(id, { x, y });
      world.fx.pop(x, y, 'puff', 'spirit', 12, 40, 0.5);
    }
    world.fx.pop(e.x[i], e.y[i], 'seal', color, 40, 150, 0.8, { spin: 2, ground: true });
    world.sound('gate');
  },
};

/** The captains alive now: { id, kind, name, timer, at }. */
export class Captains {
  constructor(world) {
    this.world = world;
    this.list = [];
    this.names = [];
  }

  /** Raises the demon in row `i` to captain. */
  raise(i, kind = this.pick()) {
    const { world } = this;
    this.names = this.names.length ? this.names : [...CAPTAIN_NAMES];
    const [name] = this.names.splice(Math.floor(world.random() * this.names.length), 1);
    const captain = { id: world.enemies.id[i], kind, name, timer: 2, at: i };
    this.list.push(captain);
    world.emit('captain', captain);
    return captain;
  }

  /** Not the same kind twice running. */
  pick() {
    const { time, random } = this.world;
    const kinds = Object.keys(CAPTAINS).filter((kind) => time >= CAPTAINS[kind].from && kind !== this.last);
    return (this.last = kinds[Math.floor(random() * kinds.length)]);
  }

  /** The row of a captain, or -1. Rows move when the dead are swept away. */
  rowOf(captain) {
    const { enemies: e } = this.world;
    if (captain.at >= e.count || e.id[captain.at] !== captain.id) {
      const at = e.id.indexOf(captain.id);
      captain.at = at < e.count ? at : -1;
    }
    return captain.at;
  }

  /** The captain with this enemy id, if it is one. */
  of(id) { return this.list.find((c) => c.id === id); }

  /** Forgets the fallen, and lets the others use their power when it is due. Frozen or stunned captains cannot. */
  step(dt) {
    const { world } = this, { enemies: e } = world;
    this.list = this.list.filter((c) => this.rowOf(c) >= 0 && e.hp[c.at] > 0);
    for (const captain of this.list) {
      const i = captain.at, plan = CAPTAINS[captain.kind];
      if (e.freeze[i] > 0 || e.shock[i] > 0) continue;
      captain.timer -= dt;
      if (captain.timer > 0 || Math.hypot(e.x[i] - world.player.x, e.y[i] - world.player.y) > 620) continue;
      captain.timer = plan.every;
      POWERS[captain.kind](this, i, { ...plan, color: `captain-${captain.kind}` });
    }
  }

  /** The end of a captain: the frame freezes, nearby demons go with it, XP pours out, and it leaves a magnet and a trophy. */
  fall(i, x, y) {
    const { world } = this, { fx, stage, enemies: e } = world, captain = this.of(e.id[i]);
    const color = captain ? `captain-${captain.kind}` : 'danger', { gems, xpShare, shock } = RULES;
    stage.freeze(0.12);
    stage.strike();
    fx.shake = 1.3;
    fx.pop(x, y, 'blast', color, 60, 230, 0.5);
    fx.pop(x, y, 'ring', color, 40, shock.r * 1.15, 0.6);
    fx.pop(x, y, 'ring', 'hot', 20, shock.r * 0.8, 0.45);
    fx.burst(x, y, 46, 'spirit', { speed: 620, life: 0.9, size: 17, sprite: 'splinter' });
    fx.burst(x, y, 26, 'xp3', { speed: 380, rise: 220, life: 1, size: 13, sprite: 'ember' });
    fx.stain(x, y, 7, 'spirit');
    world.combat.burst(x, y, shock.r, shock.health * world.spawner.toughness, null, null, { push: 520 });
    world.shots.clearCircle(x, y, shock.r);
    e.ward.fill(0); // an Iron Wall still standing raises its own again at once
    for (let k = 0; k < gems; k++) {
      const a = (k / gems) * Math.PI * 2, r = 46 + (k % 3) * 34;
      world.gems.drop(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, (world.xpNext * xpShare) / gems);
    }
    world.gems.item('magnet', x - 34, y);
    world.gems.item('trophy', x + 34, y);
    world.sound('fell');
    world.emit('felled', captain);
  }
}
