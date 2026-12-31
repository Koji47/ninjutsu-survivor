// How fast each jutsu clears a tough crowd: enemy health removed per second (no overkill) while a bot keeps its distance, near the player counting most.
// node bench.mjs [ids…]   Columns: fused (all 3), deepened (all 4), mastered (all 5). A mix is compared with its elements used separately at the same levels; an element with the average one.
import { World } from '../game/js/sim/world.js'; import { fight, steer } from './bot.mjs'; import { rng } from './rng.mjs'; import { ELEMENTS, JUTSU, JUTSU_IDS } from '../game/js/data/jutsu.js'; import { jutsuAt } from '../game/js/sim/progression.js';
/** Demons near the player matter most: full worth up to 150 units away, a tenth from 420. */
const worth = (d) => Math.max(0.1, Math.min(1, 1 - (d - 150) / 300));
export function clearing(id, level, time = 373, seconds = 22, seeds = [7, 11, 19], path) {
  let total = 0;
  for (const seed of seeds) {
    const w = new World({ start: 'fire', random: rng(seed) });
    w.quests.wait = w.gates.next = w.spawner.nextElite = 1e9; w.spawner.event = 99; w.time = time; w.setHeld([{ ...jutsuAt(id, level), path: path === 'none' ? undefined : path }]);
    if (path) { const spawn = w.spawner.spawn.bind(w.spawner); w.spawner.spawn = (...a) => { const i = spawn(...a); if (i >= 0) w.enemies.hp[i] = w.enemies.maxHp[i] *= 12; return i; }; } // tough enough that nothing runs out of demons
    let sum = 0, on = false, input; const hit = w.combat.hit.bind(w.combat);
    w.combat.hit = (i, d, o) => { const h = w.enemies.hp[i]; if (h <= 0) return; hit(i, d, o); if (on) sum += (h - Math.max(0, w.enemies.hp[i])) * worth(Math.hypot(w.enemies.x[i] - w.player.x, w.enemies.y[i] - w.player.y)); };
    for (let f = 0; f < 60 * (seconds + 6); f++) { on = f > 360; w.time = time; w.player.hp = w.player.maxHp; w.levelsPending = 0; w.level = 1; if (f % 6 === 0) { input = steer(w); if (path) fight(w, 4); } w.step(1 / 60, input); }
    total += sum / seconds;
  }
  return total / seeds.length;
}
// node bench.mjs paths [ids…]: a mastered tier 3 jutsu with its secret art, then with each ultimate path, as a multiple of the first.
if (process.argv[2] === 'paths') {
  const { ULTIMATES } = await import('../game/js/data/ultimates.js'), only = process.argv.slice(3);
  for (const id of only.length ? only : Object.keys(ULTIMATES)) {
    const base = clearing(id, 5, 390, 36, [7, 11], 'none');
    console.log(id.padEnd(12), base.toFixed(0).padStart(7), ULTIMATES[id].map((u) => `${u.id} x${(clearing(id, 5, 390, 36, [7, 11], u.id) / base).toFixed(2)}`).join('  '));
  }
} else if (process.argv[1].endsWith('bench.mjs')) {
  const only = process.argv.slice(2), levels = [3, 4, 5], base = levels.map((lv) => ELEMENTS.reduce((s, id) => s + clearing(id, lv), 0) / ELEMENTS.length);
  console.log('average element'.padEnd(20), base.map((b) => b.toFixed(0)).join('  '));
  for (const id of only.length ? only : JUTSU_IDS) console.log(id.padEnd(18), JUTSU[id].elements.length, levels.map((lv, k) => (clearing(id, lv) / base[k] / JUTSU[id].elements.length).toFixed(2)).join('  '));
}
