/**
 * Draws one frame of a World, back to front, by queuing sprites with the renderer in gl.js.
 */
import { VIEW_AREA } from '../config.js';
import { CAPTAINS } from '../data/captains.js';
import { ENEMIES, ENEMY_IDS, GATES } from '../data/enemies.js';
import { JUTSU } from '../data/jutsu.js';
import { ART, blend, GROUND, lightning } from './attack-art.js';
import { buildAtlas } from './atlas.js';
import { pack, Renderer } from './gl.js';
import { blow, edge, warning } from './hazard-art.js';
import { scenery } from './scenery.js';
import { FLING_TIME } from '../sim/effects.js';
import { PRIZES } from '../sim/pickups.js';
import { POSE } from './sprites.js';
import { STYLE } from './style.js';

const WHITE = 0xffffff;
const CHILL = pack('#9fd2ea'), SPARKED = pack('#f5dd7a'), DAMP = pack('#b9cfe4');
const STAIN_LIFE = 7;
const SCARF = 9;

/** True for a demon that cannot move just now. */
const still = (e, i) => e.freeze[i] > 0 || e.root[i] > 0 || e.shock[i] > 0;

/** Reads a World and draws it. Holds no game state of its own except the scarf. */
export class Scene {
  /** `flashes`, `shakes`, `reach`, `sharpest` and `showNumbers` are set from the player's settings in main.js. */
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.view = { width: 1280, height: 720 }; // world shown at normal zoom
    this.camera = { x: 0, y: 0, width: 1280, height: 720 };
    this.eye = { x: 0, y: 0, away: false }; // where the camera is before shaking
    this.flashes = true;
    this.shakes = true;
    this.reach = 1; // how much more or less of the world is in view
    this.sharpest = 2; // the most canvas pixels per screen pixel
    this.strength = 1; // multiplies the alpha of everything drawn with put()
    this.scarf = Array.from({ length: SCARF }, () => ({ x: 0, y: 0 }));
    this.order = [];
    this.time = 0;
    this.showNumbers = true;
    this.put = this.put.bind(this);
  }

  /** Paints the sprites. Call again once fonts have loaded. */
  load() {
    this.atlas = buildAtlas();
    this.renderer.load(this.atlas);
    this.colors = { shadow: pack(STYLE.shadow), sash: pack(STYLE.sprites.sash), hot: pack(STYLE.hot) };
    for (const [key, hex] of Object.entries(STYLE.magic)) this.colors[key] = pack(hex);
    for (const [id, { color, second, master }] of Object.entries(JUTSU)) {
      this.colors[id] = pack(color);
      this.colors[`${id}-2`] = pack(second);
      if (!master) continue;
      this.colors[`${id}-m`] = pack(master.color);
      this.colors[`${id}-m2`] = pack(master.second);
    }
    this.resize();
  }

  /** Shows about the same area of world on any screen, unless the player chose another camera. */
  resize() {
    const width = window.innerWidth, height = window.innerHeight;
    const zoom = Math.sqrt((width * height) / VIEW_AREA) / this.reach;
    this.view.width = width / zoom;
    this.view.height = height / zoom;
    const density = zoom * Math.min(window.devicePixelRatio || 1, this.sharpest);
    this.canvas.width = Math.round(this.view.width * density);
    this.canvas.height = Math.round(this.view.height * density);
  }

  /** Queues a sprite by name. `color` is a key of `colors`; the rest is as in Renderer.draw. */
  put(name, x, y, sx, sy, turn, color, alpha, glow, flash = 0, frame = 0) {
    this.renderer.draw(this.atlas.frames[name][frame], x, y, sx, sy, turn, this.colors[color] ?? WHITE, alpha * this.strength, glow, flash);
  }

  /** The whole frame. The order of the calls is the order of the layers. `dt` is 0 while the game is paused. */
  draw(world, dt) {
    this.time += dt;
    const { stage } = world;
    this.aim(world, dt);
    this.impactFrame(stage.impact > 0 && this.flashes && dt > 0);

    this.stains(world);
    this.gateGround(world);
    this.questMarks(world);
    this.banners(world);
    this.attacks(world, true);
    this.pops(world, true);
    this.props(stage, true);
    for (const h of world.hazards.list) warning(this, h);
    this.pickups(world);
    this.crowd(world);
    for (const item of world.gems.items) if (PRIZES.has(item.type)) this.prize(item);
    for (const h of world.hazards.list) { edge(this, h); blow(this, h); }
    this.attacks(world, false);
    this.flung(world);
    this.ghosts(world);
    this.speedLines(stage);
    this.props(stage, false);
    this.pops(world, false);
    for (const arc of world.fx.arcs) {
      lightning(this, arc.x1, arc.y1, arc.x2, arc.y2, arc.width * 1.3, arc.color, Math.min(1, arc.life * 9), arc.seed + Math.floor(arc.life * 20));
    }
    this.twin(world);
    this.player(world, dt);
    this.slashes(world);
    this.particles(world);
    this.captainBars(world);
    this.markers(world);
    for (const s of world.shots.list) {
      this.put('glow', s.x, s.y, 0.6, 0.6, 0, s.sprite, 0.7, 1);
      const turn = s.sprite === 'talisman' || s.sprite === 'bone' ? s.spin * (s.sprite === 'bone' ? 1 : 0.5) : Math.atan2(s.vy, s.vx);
      this.put(s.sprite, s.x, s.y, s.size / 11, s.size / 11, turn, s.sprite, 1, 0);
    }
    if (this.showNumbers) this.numbers(world);
    this.renderer.flush(this.camera, stage.dusk);
  }

  /** Follows the player, or watches where an art points it and then catches up. */
  aim({ player: p, stage, fx }, dt) {
    const { eye, camera, view } = this;
    const target = stage.anchor ?? p;
    if (stage.anchor) eye.away = true;
    const dx = target.x - eye.x, dy = target.y - eye.y, far = Math.hypot(dx, dy);
    const follow = !eye.away || far > 1500 ? 1 : 1 - Math.exp(-(stage.anchor ? 9 : 11) * dt);
    eye.x += dx * follow;
    eye.y += dy * follow;
    if (!stage.anchor && far < 3) eye.away = false;
    camera.width = view.width / stage.zoom;
    camera.height = view.height / stage.zoom;
    const shake = this.shakes ? fx.shake ** 2 * 9 : 0;
    camera.x = eye.x + Math.sin(this.time * 61) * shake;
    camera.y = eye.y + Math.cos(this.time * 53) * shake;
  }

  /** For an instant the picture is stark black and white, like a single inked frame. */
  impactFrame(on) {
    if (this.impacted === on) return;
    this.impacted = on;
    this.canvas.style.filter = on ? 'invert(1) grayscale(1) contrast(2.6)' : '';
  }

  /** Everyday attacks, which step back while an art has the stage. */
  attacks({ attacks, arts, stage }, ground) {
    this.strength = arts.owns ? 1 - 0.6 * stage.dusk : 1;
    for (const a of attacks.list) if (GROUND.has(a.kind) === ground && a.delay <= 0) {
      ART[a.kind](this, a, attacks.world);
      if (a.blend && a.persistent) blend(this, a);
    }
    this.strength = 1;
  }

  /** The big sprites a secret art moves by hand, either under or over the crowd. */
  props({ props }, under) {
    for (const p of props) if (p.under === under && p.alpha > 0) this.put(p.sprite, p.x, p.y, p.sx, p.sy, p.turn, p.color, p.alpha, 0, 0, p.frame);
  }

  /** Lines of force that rush toward the middle of the picture. */
  speedLines({ lines }) {
    if (lines < 0.04) return;
    const { camera: c } = this;
    const beat = Math.floor(this.time * 18), n = 46, reach = Math.hypot(c.width, c.height) / 2;
    for (let k = 0; k < n; k++) {
      const wild = Math.sin((k + 1) * 91.7 + beat * 37.3) * 0.5 + 0.5, a = ((k + wild * 0.8) / n) * Math.PI * 2;
      const length = reach * (0.24 + wild * 0.34), at = reach * 1.05 - length / 2;
      this.put('streak', c.x + Math.cos(a) * at, c.y + Math.sin(a) * at, length / 100, 0.5 + wild * 1.3, a, 'hot', 0.62 * lines, 0);
    }
  }

  /** White cuts that open fast and close slowly. */
  slashes({ fx }) {
    for (const s of fx.slashes) {
      const t = 1 - s.life / s.max;
      const open = Math.min(1, t * 7), close = t < 0.35 ? 1 : 1 - ((t - 0.35) / 0.65) ** 2;
      this.put('slash', s.x, s.y, (s.length / 100) * (0.4 + open * 0.6), s.width * 1.5 * close, s.angle, s.color, 1, 0);
    }
  }

  /** Afterimages, as a flat shape in the art's colour, and shadow clones. */
  ghosts({ fx }) {
    const frames = this.atlas.frames.player;
    for (const g of fx.ghosts) {
      const clone = g.color === 'self'; // a shadow clone keeps its own colours
      const fade = Math.min(1, (g.life / g.max) * (clone ? 2.5 : 1.3));
      this.renderer.draw(frames[POSE[g.pose] ?? 1], g.x, g.y - g.lift, g.side, 1, g.turn, clone ? WHITE : this.colors[g.color], clone ? fade : 0.62 * fade, 0, clone ? 0 : 1, true);
    }
  }

  /** Demons on their way out of the fight. */
  flung({ fx }) {
    for (const f of fx.flung) {
      if (f.age > FLING_TIME) continue;
      const t = f.age / FLING_TIME, s = f.scale * (1 - t * 0.35);
      this.renderer.draw(this.atlas.frames[ENEMY_IDS[f.type]][0], f.x, f.y - f.height, f.face * s, s, f.turn, WHITE, Math.min(1, (1 - t) * 2.2), 0, t < 0.18 ? 1 : 0);
    }
  }

  /** Scenery and enemies together, sorted so nearer ones overlap farther ones. */
  crowd(world) {
    const { camera, order } = this;
    const e = world.enemies;
    order.length = 0;
    const right = camera.width / 2 + 80, bottom = camera.height / 2 + 80;
    const visible = (x, y) => Math.abs(x - camera.x) < right && Math.abs(y - camera.y) < bottom;

    scenery(camera.x - right, camera.y - bottom, camera.x + right, camera.y + bottom, (kind, x, y, side, foot) => {
      order.push({ y: foot, kind, x, at: y, side, scale: 1, frame: 0, color: WHITE, alpha: this.clearance(kind, x, y, world.player) });
    });
    for (const g of world.gates.list) {
      const alpha = Math.min(1, g.age * 2.5, g.state === 'sealed' ? 1 : g.timer);
      const y = g.y - 78 * g.scale;
      order.push({ y: g.y + 14 * g.scale, kind: 'torii', x: g.x, at: y, side: 1, scale: g.scale, frame: g.state === 'sealed' ? 0 : 1, color: WHITE, alpha });
    }

    for (let i = 0; i < e.count; i++) {
      if (!visible(e.x[i], e.y[i])) continue;
      const id = ENEMY_IDS[e.type[i]], type = ENEMIES[id];
      const s = e.scale[i];
      this.put('shadow', e.x[i], e.y[i] + (id === 'king' ? 92 : type.boss ? 48 : type.radius * 1.35 * s), (type.radius / 15) * s, (type.radius / 17) * s, 0, 'shadow', 0.42, 0);
      order.push({ y: type.boss ? Infinity : e.y[i] + e.radius[i], i }); // bosses are never hidden by the crowd
    }
    order.sort((a, b) => a.y - b.y);
    for (const entry of order) {
      if (entry.kind) this.renderer.draw(this.atlas.frames[entry.kind][entry.frame], entry.x, entry.at, entry.side * entry.scale, entry.scale, 0, entry.color, entry.alpha);
      else this.enemy(e, entry.i);
    }
  }

  /** Large scenery stays a little faded so that demons stand out, and more so around the player. */
  clearance(kind, x, y, p) {
    if (kind !== 'torii' && kind !== 'pine' && kind !== 'deadtree') return 1;
    const near = Math.abs(p.x - x) < 90 && p.y > y - 100 && p.y < y + 70;
    return near ? 0.4 : 0.8;
  }

  /** Ink left where demons died. */
  stains({ fx }) {
    for (const s of fx.stains) {
      if (s.age > STAIN_LIFE) continue;
      const spread = Math.min(1, 0.6 + s.age * 4), alpha = 0.5 * Math.min(1, (STAIN_LIFE - s.age) / 3);
      this.put('splat', s.x, s.y, s.size * spread, s.size * spread * 0.62, 0, s.color, alpha, 0, 0, s.shape);
    }
  }

  /** The seal under a demon gate fills as the player stands in it, and the dark beyond churns. */
  gateGround(world) {
    for (const g of world.gates.list) {
      if (g.state === 'sealed') continue;
      const k = Math.min(1, g.age * 2.5, g.timer) * g.scale;
      if (g.state === 'cursed') {
        const r = GATES.radius, turn = this.time * 0.35;
        this.put('disc', g.x, g.y, r / 38, (r / 38) * 0.8, 0, 'gate', 0.16 * k, 0);
        this.put('seal', g.x, g.y, r / 46, (r / 46) * 0.8, 0, 'gate', 0.75 * k, 0);
        const dots = 28;
        for (let d = 0; d < dots; d++) {
          const t = (d / dots) * Math.PI * 2 - Math.PI / 2, done = d / dots < g.progress;
          this.put('dot', g.x + Math.cos(t) * r, g.y + Math.sin(t) * r * 0.8, done ? 1.15 : 0.55, done ? 1.15 : 0.55, 0, done ? 'gate' : 'spirit', k, 0);
        }
        this.put('swirl', g.x, g.y, 1.6, 1.3, turn, 'spirit', 0.3 * k, 0);
      }
      for (let c = 0; c < 9; c++) { // darkness between the pillars
        const t = c * 2.4 + this.time * (0.8 + (c % 3) * 0.4);
        this.put('puff', g.x + Math.cos(t) * 26 * g.scale, g.y - (48 + Math.sin(t * 1.3) * 42) * g.scale, 1.15 * k, 1.35 * k, t * 0.3, 'spirit', 0.5 * k, 0);
      }
      this.put('ember', g.x + Math.sin(this.time * 3) * 20, g.y - 50 * g.scale, 1.1 * k, 1.5 * k, 0, 'gate', 0.9 * k, 0);
    }
  }

  /** The ground a captain rules, in its colour: the reach of its power, turning seals, and a shield on those it guards. */
  banners({ captains, enemies: e }) {
    for (const c of captains.list) {
      const i = captains.rowOf(c);
      if (i < 0) continue;
      const color = `captain-${c.kind}`, x = e.x[i], y = e.y[i] + e.radius[i] * 0.8, beat = 1 + Math.sin(this.time * 4) * 0.05, near = c.kind === 'iron' ? CAPTAINS.iron.reach : 0;
      if (near) this.put('ring', x, e.y[i], near / 44, near / 44, 0, color, 0.5, 0);
      this.put('disc', x, y, 2.2 * beat, 1.5 * beat, 0, color, 0.42, 0);
      this.put('seal', x, y, 1.75 * beat, 1.2 * beat, 0, color, 0.95, 0);
    }
    for (let i = 0; i < e.count; i++) if (e.ward[i] > 0) this.put('ring', e.x[i], e.y[i], e.radius[i] / 26, e.radius[i] / 26, 0, 'captain-iron', 0.85, 0);
  }

  /** Health over the head of each captain. */
  captainBars({ captains, enemies: e }) {
    for (const c of captains.list) {
      const i = captains.rowOf(c);
      if (i < 0 || e.hp[i] <= 0) continue;
      const x = e.x[i], y = e.y[i] - 66 * e.scale[i], half = 44;
      this.block(x, y, half + 3, 6.4, 'shadow');
      this.block(x, y, half + 1.5, 5, 'plain');
      const share = Math.max(0, e.hp[i] / e.maxHp[i]);
      this.block(x - half * (1 - share), y, half * share, 3.6, `captain-${c.kind}`);
    }
  }

  /** Points at an open gate, a trophy left behind, and whatever the side quest wants, when they are out of view. */
  markers({ gates: { open }, quests, player, gems, captains, enemies: e }) {
    for (const item of gems.items) if (PRIZES.has(item.type) && item.type !== 'magnet') this.marker(player, item.x, item.y, item.type, item.type);
    for (const c of captains.list) {
      const i = captains.rowOf(c);
      if (i >= 0 && quests.active?.prey !== c.id) this.marker(player, e.x[i], e.y[i], `captain-${c.kind}`, ENEMY_IDS[e.type[i]]);
    }
    if (open) this.marker(player, open.x, open.y - 60, 'gate', 'torii');
    const sprite = quests.active?.id === 'lanterns' ? 'toro' : quests.active?.id === 'thief' ? 'thief' : 'redoni';
    for (const goal of quests.goals()) this.marker(player, goal.x, goal.y, 'arc', sprite);
  }

  /** An arrow at the edge of the view toward (tx, ty). Draws nothing when that point is in view. */
  marker(p, tx, ty, color, icon) {
    const { camera } = this;
    const dx = tx - p.x, dy = ty - p.y;
    const halfW = camera.width / 2 - 62, halfH = camera.height / 2 - 78;
    const over = Math.max(Math.abs(dx) / halfW, Math.abs(dy) / halfH);
    if (over < 1) return;
    const x = p.x + dx / over, y = p.y + dy / over, turn = Math.atan2(dy, dx), beat = 1 + Math.sin(this.time * 6) * 0.08;
    const frames = this.atlas.frames[icon], frame = frames[frames.length > 1 ? 1 : 0], fit = 25 / frame.half;
    this.put('disc', x, y, 0.95 * beat, 0.95 * beat, 0, 'hot', 1, 0);
    this.put('ring', x, y, 0.8 * beat, 0.8 * beat, 0, color, 1, 0);
    this.renderer.draw(frame, x, y, fit, fit, 0, WHITE);
    this.put('shard', x + Math.cos(turn) * 50, y + Math.sin(turn) * 50, 0.8, 1.1, turn, color, 1, 0);
  }

  /** Stone lanterns to light, and a ring around the enemy to hunt. */
  questMarks({ quests }) {
    const quest = quests.active, beat = 1 + Math.sin(this.time * 5) * 0.1;
    if (!quest) return;
    for (const m of quest.marks) {
      this.put('disc', m.x, m.y, 1.25, 1, 0, m.lit ? 'flame' : 'arc', m.lit ? 0.45 : 0.25, 0);
      if (!m.lit) this.put('ring', m.x, m.y, 1.15 * beat, 0.92 * beat, 0, 'arc', 1, 0);
      this.renderer.draw(this.atlas.frames.toro[0], m.x, m.y - 26, 1, 1, 0, WHITE);
      if (m.lit) this.put('ember', m.x, m.y - 34, 1.3, 1.5 + Math.sin(this.time * 13) * 0.3, 0, 'flame', 1, 0);
    }
    if (quest.prey) for (const g of quests.goals()) {
      this.put('ring', g.x, g.y, 1.3 * beat, 1.3 * beat, this.time, 'arc', 1, 0);
      this.put('shard', g.x, g.y - 62 - beat * 8, 0.8, 1.1, Math.PI / 2, 'arc', 1, 0);
    }
  }

  /** One demon with everything that is happening to it: rushing, charging up, frozen, held or burning. */
  enemy(e, i) {
    const id = ENEMY_IDS[e.type[i]];
    const type = ENEMIES[id];
    const phase = e.phase[i] * (type.flies ? 7 : 5);
    const s = e.scale[i];
    const lift = type.flies ? Math.sin(phase * 0.5) * 4 - 5 : 0;
    const waddle = type.flies || type.boss ? 0 : Math.sin(phase) * 0.09;
    const y = e.y[i] + lift;
    const veil = id === 'hannya' ? 0.93 : 1;
    if (e.hurry[i] > 0 && !still(e, i)) this.put('streak', e.x[i] - e.face[i] * 16 * s, y + 4, 0.55 * s, 0.9 * s, 0, 'danger', 0.6, 0); // driven on by a drum
    const color = e.freeze[i] > 0 ? CHILL : e.shock[i] > 0 ? SPARKED : e.wet[i] > 0 ? DAMP : WHITE;
    const frames = this.atlas.frames[id];
    if (e.elite[i] || type.boss) this.put('glow', e.x[i], y, type.boss ? 3.6 : 1.7 * s, type.boss ? 3.6 : 1.7 * s, 0, 'danger', 0.55, 0);
    const charge = e.charge[i], shiver = charge > 0 ? Math.sin(this.time * 70 + i) * 2.2 * charge : 0;
    if (charge > 0) { // light gathers, and a ring closes in
      const r = (type.radius / 15) * s;
      this.put('glow', e.x[i], y, (0.7 + charge) * r, (0.7 + charge) * r, 0, 'danger', 0.35 + charge * 0.25, 0.5);
      this.put('ring', e.x[i], y, (1.25 - charge * 0.7) * r, (1.25 - charge * 0.7) * r, 0, 'danger', charge, 0);
    }
    const spun = id === 'kasa' && charge > 0 ? (Math.cos(this.time * 24) < 0 ? -1 : 1) * (0.35 + 0.65 * Math.abs(Math.cos(this.time * 24))) : 1;
    const frame = id === 'rokuro' && e.aiTimer[i] > 2.6 + 0.75 ? 2 : Math.sin(phase) > 0 ? 1 : 0;
    this.renderer.draw(frames[frame], e.x[i] + shiver, y, e.face[i] * s * spun, s, waddle, color, veil, 0, e.flash[i] > 0 ? 0.85 : charge > 0.8 ? 0.18 : 0);
    if (e.freeze[i] > 0) this.put('splinter', e.x[i], y + 8 * s, 1.5 * s, 1.5 * s, i, 'frost', 0.8, 0);
    if (e.root[i] > 0) this.put('roots', e.x[i], e.y[i] + 14 * s, 0.6 * s, 0.6 * s, 0, 'vine', 0.95, 0);
    if (e.burn[i] > 0) this.put('ember', e.x[i] + 5, y - 6 * s, 0.9, 1 + Math.sin(this.time * 14 + i) * 0.25, 0, 'flame', 0.95, 0);
  }

  /** XP gems, coloured by worth, and small items. Prizes are drawn later, over the crowd. */
  pickups(world) {
    for (const g of world.gems.gems) {
      const tier = g.value >= 20 ? 3 : g.value >= 4 ? 2 : 1;
      const bob = Math.sin(this.time * 4 + g.phase) * 2, s = 0.62 + tier * 0.14;
      this.put('gem', g.x, g.y + bob, s, s, 0, `xp${tier}`, 1, 0);
    }
    for (const item of world.gems.items) {
      if (PRIZES.has(item.type)) continue;
      const bob = Math.sin(this.time * 4) * 3;
      this.put('disc', item.x, item.y, 0.62, 0.62, 0, 'hot', 0.9, 0);
      this.put('ring', item.x, item.y, 0.56 + Math.sin(this.time * 5) * 0.05, 0.56 + Math.sin(this.time * 5) * 0.05, 0, item.type, 0.9, 0);
      this.put(item.type, item.x, item.y + bob, 1.1, 1.1, 0, null, 1, 0);
    }
  }

  /** What captains and bosses leave, above the crowd: a magnet or a trophy, landing and then standing in a pillar of light. */
  prize({ type, x, y, phase }) {
    const bob = Math.sin(this.time * 4) * 3, land = Math.min(1, phase / 0.45), drop = (1 - land) ** 2 * 120, beat = 1 + Math.sin(this.time * 5) * 0.06, great = type === 'greattrophy' ? 1.25 : 1;
    if (type === 'magnet') {
      this.put('disc', x, y, 0.85, 0.85, 0, 'hot', 0.95, 0);
      this.put('ring', x, y, 0.8 * beat, 0.8 * beat, 0, type, 1, 0);
      return this.put(type, x, y - drop + bob, 1.3, 1.3, 0, null, 1, 0);
    }
    const tall = 150 * land * great;
    this.put('disc', x, y + 12, 1.5 * great * beat, 1.05 * great * beat, 0, type, 0.6, 0);
    this.put('seal', x, y + 12, 1.1 * great, 0.75 * great, 0, type, 1, 0);
    for (const [wide, alpha] of [[34, 0.28], [18, 0.4]]) this.block(x, y + 14 - tall / 2, wide * great * beat, tall / 2, type, alpha * land);
    for (let k = 0; k < 5; k++) { // sparks climb the light
      const t = (this.time * 0.7 + k * 0.2) % 1;
      this.put('ember', x + Math.sin(k * 2.7 + this.time * 2) * 24, y - t * tall, 0.8 * (1 - t), 1.1 * (1 - t), 0, type, 1, 0);
    }
    this.put(type, x, y - 12 - drop + bob, 1.45 * great, 1.45 * great, 0, null, 1, 0);
  }

  /** Sprites that swell and fade: blasts, rings and seals. The numbers are the drawn size of each sprite. */
  pops(world, ground) {
    for (const f of world.fx.pops) {
      if (f.ground !== ground) continue;
      const t = 1 - f.life / f.max, r = f.r0 + (f.r1 - f.r0) * (1 - (1 - t) ** 3);
      const s = r / (f.sprite === 'ring' ? 44 : f.sprite === 'seal' ? 47 : f.sprite === 'glow' || f.sprite === 'crater' ? 40 : 30);
      this.put(f.sprite, f.x, f.y, s, s, f.rot + f.spin * t, f.color, Math.min(1, (1 - t) * 2), f.sprite === 'glow' ? 1 : 0);
    }
  }

  /** Sparks, splinters and smoke. */
  particles({ fx: { particles: p } }) {
    for (let i = 0; i < p.count; i++) {
      const t = p.life[i] / p.max[i];
      const s = (p.size[i] / 9) * (p.sprite[i] === 'puff' ? 0.42 * (1.5 - t * 0.6) : 0.35 + t * 0.65);
      const turn = p.sprite[i] === 'ember' ? 0 : p.spin[i] * p.life[i];
      this.put(p.sprite[i], p.x[i], p.y[i], s, s, turn, p.color[i], Math.min(1, t * 2), 0);
    }
  }

  /** The shadow twin, a dark double at the player's shoulder. */
  twin({ relics: { twin }, player: p }) {
    if (!twin || p.fade >= 1) return;
    this.put('shadow', twin.x, twin.y + 21, 0.8, 0.8, 0, 'shadow', 0.4, 0);
    const frame = p.moving ? Math.floor(p.stride + 1.5) % 4 : 0;
    this.renderer.draw(this.atlas.frames.player[frame], twin.x, twin.y, twin.side, 1, 0, this.colors['relic-step'], 0.62, 0, 1, true);
  }

  /** The ninja, with scarf, seal and health bar. */
  player({ player: p, over }, dt) {
    if (p.fade >= 1) return;
    const alpha = p.hidden > 0 ? 0.55 : 1, ground = Math.max(0.35, 1 - p.lift / 300);
    this.put('shadow', p.x, p.y + 21, 0.9 * ground, 0.9 * ground, 0, 'shadow', 0.5, 0);
    this.put('seal', p.x, p.y + 16, 0.5, 0.26, 0, 'plain', 0.4, 0);
    this.trailScarf(p, dt, alpha);
    const frame = POSE[p.pose ?? (p.gesture > 0 ? 'cast' : null)] ?? (p.moving && !over ? Math.floor(p.stride) % 4 : 0);
    const breathe = p.moving ? 0 : Math.sin(this.time * 3) * 0.02;
    const fallen = over === 'lost' ? -1.45 * p.side : 0;
    this.renderer.draw(this.atlas.frames.player[frame], p.x, p.y - p.lift, p.side, 1 + breathe, fallen + p.turn, WHITE, alpha, 0, p.hurt > 0 ? 0.7 : 0, true);
    if (p.pose) return;

    // Health bar, always under the player.
    const share = Math.max(0, p.hp / p.maxHp);
    this.put('bolt', p.x, p.y + 32, 1.12, 1.15, 0, 'shadow', 0.9, 0);
    if (share > 0) for (let k = 0; k < 3; k++) this.block(p.x - 21 + 21 * share, p.y + 32, 21 * share, 2.6, 'danger');
  }

  /** A flat rectangle around (x, y). */
  block(x, y, halfWidth, halfHeight, color, alpha = 1) {
    const { disc } = this.atlas.frames; // a flat patch of tint from the middle of the disc
    const u = (disc[0].u0 + disc[0].u1) / 2, v = (disc[0].v0 + disc[0].v1) / 2;
    const flat = { half: 1, tinted: true, u0: u, u1: u, v0: v, v1: v };
    this.renderer.draw(flat, x, y, halfWidth, halfHeight, 0, this.colors[color] ?? WHITE, alpha);
  }

  /** The scarf is a chain that follows the neck and flutters. */
  trailScarf(p, dt, alpha) {
    const { scarf } = this;
    let px = p.x - p.side * 9, py = p.y - 9 - p.lift;
    if (Math.hypot(scarf[0].x - px, scarf[0].y - py) > 200) for (const s of scarf) { s.x = px; s.y = py; }
    for (let k = 0; k < SCARF; k++) {
      const s = scarf[k];
      s.x += (-p.side * 26 * (p.moving ? 1 : 0.6)) * dt;
      s.y += (Math.sin(this.time * 9 - k * 0.9) * 34 + (p.moving ? 0 : 26)) * dt;
      const dx = s.x - px, dy = s.y - py, d = Math.hypot(dx, dy) || 1, reach = Math.min(d, 6);
      s.x = px + (dx / d) * reach;
      s.y = py + (dy / d) * reach;
      this.put('dot', s.x, s.y, 0.62 - k * 0.028, 0.62 - k * 0.028, 0, 'sash', alpha, 0);
      px = s.x;
      py = s.y;
    }
  }

  /** Damage numbers, which rise and fade. Bigger hits are written larger. */
  numbers(world) {
    const { digit } = this.atlas.frames;
    for (const n of world.fx.numbers) {
      if (!n || n.age > 0.5) continue;
      const text = String(Math.max(1, Math.round(n.value)));
      const t = n.age / 0.5;
      const s = (n.color === 'critical' ? 1.2 : 1) * (n.value >= 100 ? 1.05 : n.value >= 30 ? 0.86 : 0.7) * (1 + Math.max(0, 0.35 - t * 2));
      const step = 10 * s;
      const y = n.y - 10 - 22 * (1 - (1 - t) ** 2);
      for (let k = 0; k < text.length; k++) {
        this.renderer.draw(digit[+text[k]], n.x + (k - (text.length - 1) / 2) * step, y, s, s, 0, this.colors[n.color] ?? WHITE, Math.min(1, (1 - t) * 2.5));
      }
    }
  }
}
