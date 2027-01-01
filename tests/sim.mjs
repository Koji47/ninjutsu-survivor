/**
 * A bot plays whole runs without a browser, to see how the balance holds: node sim.mjs [runs] [first seed] [flags]
 * nomix, oneside, tier2   ways of playing that should lose: never mixing, raising one element of a mix, stopping at tier 2
 * press, always           which kind of ultimate path to take
 * apart                   never merges two ultimate forms
 * noarts                  never presses a secret art
 * brief                   one short line for each run
 * hp= boss= dmg=          multiply the strength of demons, see `knob` below
 * One run takes a while, so start several at once with different seeds.
 */
import { World } from '../game/js/sim/world.js';
import { ELEMENTS, JUTSU } from '../game/js/data/jutsu.js';
import { choose, fight, steer } from './bot.mjs';
import { rng } from './rng.mjs';

const runs = +process.argv[2] || 5, from = +process.argv[3] || 0, flags = process.argv.slice(4);
for (let seed = from; seed < from + runs; seed++) {
  const start = ELEMENTS[seed % 5], made = [], mastered = [], trophies = [], ultimates = [], merges = [], quests = { done: 0, failed: 0 };
  let felled = 0, lowest = 100, five = 0, real = 0, arts = 0, artKills = 0, owned = 0, frame = 0, input = { x: 0, y: 0 }, worst = 0;
  const w = new World({ start, random: rng(seed + 1), emit: (name, data) => {
    if (name === 'trophy') trophies.push(data.id);
    if (name === 'felled') felled++;
    if (name === 'ultimate') ultimates.push(`${data.path}@${(w.time / 60).toFixed(1)}`);
    if (name === 'artend') { arts++; artKills += data.kills; }
    if (name === 'mastered') mastered.push(`${data.id}${data.complete ? '!' : ''}@${(w.time / 60).toFixed(1)}`);
    if (name === 'quest' && data.state !== 'new') quests[data.state]++;
  } });
  w.botApart = flags.includes('apart');
  if (flags.includes('press') || flags.includes('always')) w.botPath = flags.includes('press') ? 0 : 1;
  // For tuning: hp=<early>,<at the end>, boss=<times for each of the four>, dmg=<early>,<at the end> multiply the health and damage of demons.
  const knob = (name, plain) => flags.find((f) => f.startsWith(`${name}=`))?.split('=')[1].split(',').map(Number) ?? plain, [h0, h1 = h0] = knob('hp', [1]), boss = knob('boss', [1, 1, 1, 1]), [d0, d1 = d0] = knob('dmg', [1]);
  const spawn = w.spawner.spawn.bind(w.spawner), born = new Map(), lived = { captain: [], boss: [] };
  w.spawner.spawn = (id, at, elite) => {
    const i = spawn(id, at, elite), e = w.enemies;
    if (i < 0) return i;
    e.maxHp[i] = e.hp[i] *= w.isBoss(i) ? boss[['tengu', 'gasha', 'kyubi', 'king'].indexOf(id)] : h0 + (h1 - h0) * Math.min(1.2, w.time / 600) ** 2;
    e.damage[i] *= d0 + (d1 - d0) * Math.min(1, w.time / 600);
    if (elite || w.isBoss(i)) born.set(e.id[i], w.time);
    return i;
  };
  const kill = w.onKill.bind(w);
  w.onKill = (i, ...rest) => { const at = born.get(w.enemies.id[i]); if (at !== undefined) lived[w.isBoss(i) ? 'boss' : 'captain'].push(Math.round(w.time - at)); kill(i, ...rest); };
  while (!w.over && w.time < 780) {
    if (frame++ % 6 === 0) { input = steer(w); if (!flags.includes('noarts')) fight(w); }
    const t = performance.now();
    w.step(1 / 60, input);
    if (!five && w.held.some((t) => t.complete)) five = w.time / 60;
    if (w.player.hp > 0) lowest = Math.min(lowest, (w.player.hp / w.player.maxHp) * 100);
    worst = Math.max(worst, performance.now() - t);
    real += 1 / 60;
    if (w.arts.owns) owned += 1 / 60;
    for (const id of choose(w, flags.find((f) => f === 'nomix' || f === 'oneside' || f === 'tier2') ?? 'mix')) { const t = w.held.find((h) => h.id === id); made.push(`${id}@${(w.time / 60).toFixed(1)}`); if (t?.merged) merges.push(`${[t.id, ...t.merged.map((p) => p.id)].join('+')}@${(w.time / 60).toFixed(1)}`); }
    if (!Number.isFinite(w.player.x + w.player.y)) throw Error('nan');
  }
  const top = Object.entries(w.totals).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id, d]) => `${id} ${Math.round(d / 1000)}k`).join(', ');
  const first = (tier) => made.find((m) => JUTSU[m.split('@')[0]].elements.length === tier)?.split('@')[1] ?? '-';
  if (flags.includes('brief')) { console.log(`${seed} ${start} ${w.over} ${(w.time / 60).toFixed(1)}m L${w.level} T2 ${first(2)} T3 ${first(3)} (${made.filter((m) => JUTSU[m.split('@')[0]].elements.length === 3).length}) ult ${ultimates.join(' ')} merged ${merges.join(' ') || '-'} worst ${worst.toFixed(0)}ms captains ${felled} low ${lowest.toFixed(0)}% five ${five.toFixed(1)} captains lived ${lived.captain.sort((a, b) => a - b)[lived.captain.length >> 1]}s bosses ${lived.boss.join('/')}s held ${w.held.map((t) => t.id + Object.values(t.levels).join('')).join(' ')} `); continue; }
  console.log(`${seed} ${start} ${w.over} ${(w.time / 60).toFixed(1)}m L${w.level} slain ${w.kills} gates ${w.gatesSealed} quests ${quests.done}/${quests.done + quests.failed} arts ${arts} (${Math.round((artKills / w.kills) * 100)}% of kills) captains ${felled} trophies ${trophies.join(',')} steered ${Math.round((owned / real) * 100)}% real ${(real / 60).toFixed(1)}m worst ${worst.toFixed(0)}ms | ${made.join(' ')} | mastered ${mastered.join(' ')} | held ${w.held.map((t) => t.id + Object.values(t.levels).join('') + (t.spare ? `+${t.spare}` : '')).join(' ')} | ${top}`);
}
