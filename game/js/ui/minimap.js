/**
 * The mini map in the corner, drawn on a small 2D canvas of its own.
 */
import { ENEMIES, ENEMY_IDS } from '../data/enemies.js';
import { PATH } from '../render/scenery.js';
import { STYLE } from '../render/style.js';
import { PRIZES } from '../sim/pickups.js';

const REACH = 1000; // world units from the player to the edge of the map
const EVERY = 0.1; // seconds between repaints
const { magic, ground, ink } = STYLE;

/** A small paper map: demons, captains, bosses, gates and pickups around the player. */
export class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.wait = 0;
  }

  /** Called every frame, but repaints only a few times a second. */
  draw(world, dt) {
    if ((this.wait -= dt) > 0) return;
    this.wait = EVERY;
    const { canvas, ctx } = this;
    const size = canvas.clientWidth, ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (!size) return;
    if (canvas.width !== Math.round(size * ratio)) canvas.width = canvas.height = Math.round(size * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const { player: p, enemies: e } = world;
    const k = size / 2 / REACH, mid = size / 2;
    const X = (x) => mid + (x - p.x) * k, Y = (y) => mid + (y - p.y) * k;
    const dot = (x, y, r, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };

    ctx.fillStyle = ground[0];
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = ground[1]; // shrine paths
    for (let c = Math.ceil((p.x - REACH - 60) / PATH); c * PATH < p.x + REACH + 60; c++) ctx.fillRect(X(c * PATH) - 3, 0, 6, size);
    ctx.strokeStyle = ground[2]; // what the screen shows
    ctx.lineWidth = 1;
    ctx.strokeRect(X(p.x - world.viewW / 2), Y(p.y - world.viewH / 2), world.viewW * k, world.viewH * k);

    for (const g of world.gems.gems) if (g.value >= 4) dot(X(g.x), Y(g.y), 1.1, magic.xp1);
    ctx.fillStyle = ink;
    const big = [];
    for (let i = 0; i < e.count; i++) {
      if (ENEMIES[ENEMY_IDS[e.type[i]]].boss || e.elite[i]) big.push(i);
      else ctx.fillRect(X(e.x[i]) - 1.2, Y(e.y[i]) - 1.2, 2.4, 2.4);
    }
    for (const { type, x, y } of world.gems.items) {
      const prize = PRIZES.has(type);
      if (prize) dot(this.clamp(X(x), size), this.clamp(Y(y), size), 5.4, ink);
      dot(this.clamp(X(x), size), this.clamp(Y(y), size), prize ? 4 : 3, magic[type]);
    }
    for (const i of big) {
      const boss = !e.elite[i];
      dot(this.clamp(X(e.x[i]), size), this.clamp(Y(e.y[i]), size), boss ? 6 : 4, ink);
      dot(this.clamp(X(e.x[i]), size), this.clamp(Y(e.y[i]), size), boss ? 4.5 : 2.8, magic[`captain-${world.captains.of(e.id[i])?.kind}`] ?? magic.danger);
    }
    for (const g of world.gates.list) if (g.state !== 'broken') this.torii(this.clamp(X(g.x), size), this.clamp(Y(g.y), size), g.state === 'cursed');

    for (const g of world.quests.goals()) { // the side quest, in gold
      dot(this.clamp(X(g.x), size), this.clamp(Y(g.y), size), 5.5, ink);
      dot(this.clamp(X(g.x), size), this.clamp(Y(g.y), size), 4, magic.arc);
    }

    dot(mid, mid, 4.6, ground[3]);
    dot(mid, mid, 3.2, STYLE.sprites.cloth);
    ctx.fillStyle = STYLE.sprites.sash; // which way the ninja faces
    ctx.beginPath();
    for (const [turn, r] of [[0, 9], [2.4, 4], [-2.4, 4]]) ctx.lineTo(mid + Math.cos(p.facing + turn) * r, mid + Math.sin(p.facing + turn) * r);
    ctx.fill();
  }

  /** Things worth walking to stay on the edge of the map when they are beyond it. */
  clamp(v, size) { return Math.max(7, Math.min(size - 7, v)); }

  /** A gate on the map, red while it is open. */
  torii(x, y, open) {
    const { ctx } = this;
    ctx.strokeStyle = open ? magic.gate : ground[2];
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of [[-7, -5, 7, -5], [-5, -1, 5, -1], [-4, -5, -4, 6], [4, -5, 4, 6]]) {
      ctx.moveTo(x + x1, y + y1);
      ctx.lineTo(x + x2, y + y2);
    }
    ctx.stroke();
  }
}
