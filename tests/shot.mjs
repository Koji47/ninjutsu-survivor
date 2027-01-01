// Pictures of the real page: node shot.mjs <scene> <out.png> [width] [height] [touch]
// Scenes: captain:<kind>, prize, trophy (won from a captain), trophies (a boss's choice), made:<a>&<b> (the moment of combining), mastered, title, guide:<tab>:<pixels down>, twin[:up] (the shadow twin on the run), play:<ids with levels, such as fire5,steam35,ice3+fire4>, boss, cards, relics, forge, chart:<held>:<picked>, pause, settings, result
import { launch } from './browser.mjs';
import { serve } from './serve.mjs';
const [, , scene = 'title', out = 'test-results/shot.png', W = 1280, H = 720, touch] = process.argv;
const site = await serve();
const browser = await launch();
const page = await browser.newPage({ viewport: { width: +W, height: +H }, hasTouch: !!touch, isMobile: !!touch });
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|ERR_|preconnect/.test(m.text()) && console.log(m.type(), m.text()));
page.on('pageerror', (e) => console.log('PAGEERR', e.stack));
await page.addInitScript(() => localStorage.setItem('ninjutsu-survivor', JSON.stringify({ muted: true, found: ['steam', 'ice'] })));
await page.goto(site.url);
await page.waitForTimeout(1200);
if (scene.startsWith('guide')) {
  const [, chapter, down = 0] = scene.split(':');
  await page.click('#title [data-act=guide]');
  if (chapter) await page.click(`[data-chapter=${chapter}]`);
  await page.evaluate((y) => { document.getElementById('guidepage').scrollTop = y; }, +down);
} else if (scene !== 'title') {
  console.log(await page.evaluate(async ({ scene }) => {
    const { jutsuAt } = await import('/js/sim/progression.js'), { JUTSU } = await import('/js/data/jutsu.js');
    const [kind, given, time = '300'] = scene.split(':'), held = (kind !== 'captain' && kind !== 'twin' && given) || 'fire5,typhoon3,lightning4,ice5,steam3';
    const { game, actions, scene: view, screens } = window.ninja;
    actions.start('fire');
    // fire5: every element at 5. steam35: fire at 3, water at 5. ice35+fire4: has absorbed fire.
    const read = (text) => {
      if (text.includes('*')) { const [lead, ...rest] = text.split('*').map(read); return { ...lead, levels: Object.assign({}, lead.levels, ...rest.map((t) => t.levels)), merged: rest.map(({ id, path }) => ({ id, path })) }; } // dragon5!rider*typhoon5!eye: a merge
      const [, id, digits, extra] = text.match(/([a-z]+)(\d+)(?:\+(.*))?/), t = jutsuAt(id, +digits[0]);
      JUTSU[id].elements.forEach((e, k) => { t.levels[e] = +(digits[k] ?? digits[0]); });
      for (const [, e, level] of (extra ?? '').matchAll(/([a-z]+)(\d)/g)) t.levels[e] = +level;
      return { ...t, peak: 0, path: text.split('!')[1] };
    };
    const w = game.world;
    game.mode = 'x';
    w.spawner.event = 99; w.time = +time || 300; w.spawner.nextElite = w.time + 2;
    if (kind !== 'made') w.setHeld(held.split(',').map(read));
    if (kind === 'boss') w.spawner.boss('king');
    if (kind !== 'cards' && kind !== 'relics') w.relics.add('step');
    if (kind === 'play') { w.relics.add('fox'); w.quests.wait = 0; }
    if (kind === 'captain' || kind === 'prize' || kind === 'trophy') w.spawner.nextElite = 1e9;
    for (let f = 0; f < 420; f++) { w.player.hp = 80; w.xp = 3; w.relicOffers.length = 0; w.levelsPending = 0; w.step(1 / 60, { x: Math.cos(f / 60), y: Math.sin(f / 60) }); }
    w.held.forEach((t, k) => { t.artWait = k * 2.5; });
    const run = (n) => { for (let f = 0; f < n; f++) { w.player.hp = 80; w.levelsPending = 0; w.step(1 / 60, { x: 0, y: 0 }); } };
    if (kind === 'captain') { // its entrance, then a few seconds of its power
      w.setHeld([]);
      const i = w.spawner.captain({ x: w.player.x + 230, y: w.player.y - 60 }), c = w.captains.list.at(-1);
      Object.assign(c, { kind: given?.replace('-', '') || 'drummer', timer: 0.1 });
      w.enemies.hp[i] = w.enemies.maxHp[i] * 0.6;
      if (!given?.endsWith('-')) w.emit('captain', c);
      run(+time === 300 ? 16 : +time);
    }
    if (kind === 'prize') { w.setHeld([]); w.gems.item('magnet', w.player.x - 200, w.player.y + 20); w.gems.item('trophy', w.player.x + 190, w.player.y); w.gems.item('greattrophy', w.player.x + 30, w.player.y - 190); w.gems.item('trophy', w.player.x + 1500, w.player.y + 300); run(60); }
    if (kind === 'fall') { w.setHeld([]); const i = w.spawner.captain({ x: w.player.x + 180, y: w.player.y - 40 }); w.combat.hit(i, 1e9, {}); run(14); }
    if (kind === 'trophy') { w.trophies.take('dash'); w.trophies.take('store'); w.trophies.take('burst'); run(12); w.arts.press(w.relics.dash); run(20); }
    if (kind === 'twin') { w.relics.add('twin'); w.setHeld([]); for (let f = 0; f < 40; f++) { w.player.hp = 80; w.step(1 / 60, { x: given === 'up' ? 0 : 1, y: given === 'up' ? -1 : 0 }); view.draw(w, 1 / 60); } }
    if (kind === 'ultimate') game.mode = 'playing';
    if (kind === 'trophies') { w.trophies.offers.push(['dash', 'might', 'life']); game.mode = 'playing'; }
    if (kind === 'cards') { w.levelsPending = 1; w.mods.luck = 1; game.mode = 'playing'; }
    if (kind === 'relics') { w.relicOffers.push(['step', 'fox', 'souls']); game.mode = 'playing'; }
    if (kind === 'forge') { game.mode = 'playing'; actions.forge(); }
    if (kind === 'chart') { game.mode = 'playing'; actions.chart(); if (scene.split(':')[2]) document.querySelector(`#chartrings [data-jutsu=${scene.split(':')[2]}]`).click(); }
    if (kind === 'made') { const [a, b] = held.split('&').map(read); w.setHeld([a, b, jutsuAt('forest', 3)]); game.mode = 'playing'; actions.forge(); actions.combine(a.id, b.id); }
    if (kind === 'mastered') { w.setHeld([read('firestorm54')]); game.mode = 'playing'; w.takeCard({ type: 'level', id: 'firestorm', element: 'wind', level: 5 }); actions.pause(); actions.resume(); game.mode = 'x'; }
    if (kind === 'pause') { for (const id of ['step', 'dash', 'dash', 'might', 'heart']) w.trophies.take(id); game.mode = 'playing'; actions.pause(); }
    if (kind === 'settings') { game.mode = 'playing'; actions.pause(); actions.settings(); }
    if (kind === 'result') { game.mode = 'playing'; w.finish('lost'); }
    for (let k = 0; k < 20; k++) view.draw(w, 1 / 60);
    if (game.mode === 'x') screens.hud(w, 1);
    return JSON.stringify({ enemies: w.enemies.count, quads: view.renderer.drawn });
  }, { scene }));
  await page.waitForTimeout(scene === 'result' ? 2500 : /^made/.test(scene) ? 1800 : 700);
  if (/^(play|boss|captain|prize|trophy$|fall)/.test(scene)) await page.evaluate(() => { ninja.scene.draw(ninja.game.world, 0); });
}
await page.screenshot({ path: out });
await browser.close();
site.close();
