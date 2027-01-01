/** A simple player for simulated runs: it steers, presses secret arts and chooses cards. Used by sim.mjs and bench.mjs. */
import { growth } from '../game/js/data/growth.js';
import { isMix, JUTSU, mixLevel, tierOf } from '../game/js/data/jutsu.js';
import { outcomes } from '../game/js/data/mixing.js';
import { ULTIMATES } from '../game/js/data/ultimates.js';
import { canCombine } from '../game/js/sim/progression.js';

/** Steers a simple player: away from crowds and bolts, towards gems, items, gates and side quests. */
export function steer(w) {
  if (w.arts.form) { // nothing can hurt it now: through the crowds, or at the boss
    const { enemies: n, player: q } = w, b = w.boss ? n.id.indexOf(w.boss.id) : -1, spot = b >= 0 ? { x: n.x[b], y: n.y[b] } : w.crowds(4).sort((u, v) => Math.hypot(v.x - q.x, v.y - q.y) - Math.hypot(u.x - q.x, u.y - q.y))[0];
    if (spot) { const l = Math.hypot(spot.x - q.x, spot.y - q.y) || 1; if (l > 40) return { x: (spot.x - q.x) / l, y: (spot.y - q.y) / l }; }
  }
  const e = w.enemies, p = w.player, goals = w.quests.goals();
  let best = null, top = -1e9;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    let score = 0;
    const pull = (x, y, reach, worth, near = 0) => {
      const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
      if (d < reach && d > near) score += ((dx * c + dy * s) / d) * (typeof worth === 'function' ? worth(d) : worth);
    };
    for (const d of [45, 110]) {
      const x = p.x + c * d, y = p.y + s * d;
      for (let i = 0; i < e.count; i++) {
        const q = (e.x[i] - x) ** 2 + (e.y[i] - y) ** 2, boss = w.isBoss(i);
        if (q < (boss ? 30000 : 8000)) score -= ((boss ? 8 : 1) * 700) / (q + 300);
      }
      for (const h of w.shots.list) {
        const q = (h.x - x) ** 2 + (h.y - y) ** 2;
        if (q < 4000) score -= 1500 / (q + 300);
      }
    }
    for (const h of w.hazards.list) {
      const near = { x: p.x + c * 40, y: p.y + s * 40, radius: p.radius + 24 }, here = { x: p.x, y: p.y, radius: p.radius + 24 };
      if (h.delay - h.age < 0.9 && w.hazards.touches(h, here)) { // step out sideways, or away from the middle
        const out = h.shape === 'line' ? h.angle + (Math.sign((p.y - h.y) * Math.cos(h.angle) - (p.x - h.x) * Math.sin(h.angle)) || 1) * Math.PI / 2 : Math.atan2(p.y - h.y, p.x - h.x);
        score += 5 * Math.cos(a - out);
      } else if (w.hazards.touches(h, near)) score -= 4;
    }
    for (const g of w.gems.gems) pull(g.x, g.y, 350, (d) => (Math.min(g.value, 10) * 9) / (d + 30));
    for (const g of w.gems.items) pull(g.x, g.y, /trophy|magnet/.test(g.type) ? 1500 : 600, 0.8);
    for (const g of goals) pull(g.x, g.y, 900, 0.5);
    if (w.gates.open) pull(w.gates.open.x, w.gates.open.y, 1e4, 0.55, 30);
    if (w.botA !== undefined) score += 0.12 * Math.cos(a - w.botA);
    if (score > top) { top = score; best = a; }
  }
  w.botA = best;
  return { x: Math.cos(best), y: Math.sin(best) };
}

/** Presses one ready art when enough demons are close, or a boss is. */
export function fight(w, crowd = 9) {
  const { dash } = w.relics;
  if (dash && w.arts.ready(dash) && w.player.hurt > 0) w.arts.press(dash); // out of trouble
  if (w.arts.playing.length) return;
  let near = 0;
  for (let i = 0; i < w.enemies.count; i++) if (Math.hypot(w.enemies.x[i] - w.player.x, w.enemies.y[i] - w.player.y) < 260) near += w.isBoss(i) ? crowd : 1;
  if (near < crowd) return;
  const ready = w.abilities().filter((t) => w.arts.ready(t) && JUTSU[t.id]);
  if (ready.length) w.arts.press(ready[0]);
}

/**
 * Mixes whatever is ready, then takes cards, relics and the odd reroll. Returns what it made.
 * style: 'mix' raises both sides of a mix, 'oneside' only its strongest element, 'nomix' never mixes, 'tier2' stops at tier 2. Set `w.botApart` to hold ultimate forms apart instead of merging them.
 */
export function choose(w, style = 'mix') {
  const made = [];
  while (w.levelsPending > 0) {
    for (let again = style !== 'nomix'; again;) {
      again = false;
      const size = (id) => JUTSU[id].elements.length, options = [];
      w.held.forEach((a, k) => w.held.slice(k + 1).forEach((b) => {
        if (canCombine(a, b) && !(style === 'tier2' && tierOf(a.id) > 1) && !(w.botApart && tierOf(a.id) > 2)) for (const id of outcomes(a, b)) options.push({ a, b, id, fresh: size(id) > Math.max(size(a.id), size(b.id)) || tierOf(a.id) === 3, luck: w.random() });
      }));
      // Something bigger first. Feeding and absorbing only while enough other jutsu are left.
      const best = options.filter((o) => o.fresh || w.held.length > 3).sort((p, q) => q.fresh - p.fresh || p.luck - q.luck)[0];
      if (best) { made.push(w.combine(best.a.id, best.b.id, best.id).made.id); again = true; }
    }
    let cards = w.drawCards();
    if (cards.every((c) => c.type === 'boon' && c.rarity === 'common') && w.reroll()) cards = w.drawCards();
    const rarity = { common: 0, rare: 2, epic: 4 };
    const worth = (c) => {
      if (c.type === 'boon') return 2 + rarity[c.rarity];
      const singles = w.held.filter((h) => !isMix(h.id)).length;
      if (c.type === 'learn') return singles < 2 ? 6 : 3;
      if (tierOf(c.id) < 3 && c.level <= mixLevel(c.id)) return 6.2 - tierOf(c.id) / 10;
      const t = w.held.find((h) => h.id === c.id), all = Object.values(t.levels), now = c.level - 1;
      if (style === 'oneside' && isMix(c.id) && now < Math.max(...all) ) return 0;
      return isMix(c.id) && now === Math.min(...all) && !growth(t).mastered ? 6 : 5;
    };
    const ranked = cards.map((c) => ({ c, value: worth(c) + w.random() - 0.5 })).sort((a, b) => b.value - a.value);
    w.takeCard(ranked[0].c);
  }
  while (w.choosing) w.takePath(w.choosing.id, ULTIMATES[w.choosing.id][w.botPath ?? Math.floor(w.random() * 2)].id);
  while (w.relicOffers.length) w.takeRelic(w.relicOffers[0][0]);
  while (w.trophies.offers.length) w.trophies.choose(w.trophies.offers[0][0]);
  return made;
}
