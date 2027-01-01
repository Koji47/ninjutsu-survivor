/** Plays the real page with real keys and fingers, then measures a crowded fight. Pictures go to test-results/. */
import assert from 'node:assert/strict';
import { launch } from './browser.mjs';
import { serve } from './serve.mjs';
const site = await serve();
let browser = await launch();
const errors = [];
const open = async (options) => {
  const page = await browser.newPage(options);
  page.on('pageerror', (e) => errors.push(e.stack));
  await page.goto(site.url);
  await page.waitForTimeout(900);
  await page.evaluate(async () => { window.rules = await import('/js/sim/progression.js'); });
  return page;
};
const state = (page) => page.evaluate(() => { const { mode, world: w } = ninja.game; return { mode, x: w?.player.x, y: w?.player.y, held: w?.held.map((t) => t.id + t.level).join(' '), waits: w?.held.map((t) => t.artWait), rerolls: w?.rerolls, best: w?.over, relics: w && [...w.relics.found].join() }; });
const until = (page, mode) => page.waitForFunction((m) => ninja.game.mode === m, mode, { timeout: 60000 });

let page = await open({ viewport: { width: 800, height: 500 } });
await page.click('[data-start=water]');
await page.evaluate(() => { const w = ninja.game.world; w.spawner.step = () => {}; w.quests.wait = w.gates.next = 1e9; w.setHeld(['fire', 'earth', 'water'].map((id) => rules.jutsuAt(id))); w.held.forEach((t) => { t.artWait = 0; }); });
await page.keyboard.down('d'); await page.waitForTimeout(900); await page.keyboard.up('d');
assert.ok((await state(page)).x > 20, 'moves');
await page.keyboard.press('2'); await page.waitForTimeout(250);
assert.ok((await state(page)).waits[1] > 3, 'key 2 fires the second art');
assert.equal((await state(page)).waits[0], 0);
await page.click('#abilities button >> nth=0'); await page.waitForTimeout(250);
assert.ok((await state(page)).waits[0] > 3, 'a click on a button works too');
await page.waitForTimeout(2500);
// Combine in the fight: fire + earth = lava, lava + water = stone.
// Merging two ultimate forms from the combining panel, then taking on the form that leads.
await page.evaluate(async () => { const { jutsuAt } = await import('/js/sim/progression.js'); const w = ninja.game.world; window.kept = w.held.map((t) => ({ ...t })); w.setHeld([jutsuAt('dragon', 5, { path: 'rider' }), jutsuAt('typhoon', 5, { path: 'eye' })]); });
await page.keyboard.press('c'); assert.match(await page.textContent('#forgepairs'), /Typhoon Dragon Rider/);
await page.click('#forgepairs [data-form=dragon]'); assert.match(await page.textContent('#forge .news b'), /Typhoon Dragon Rider/);
await page.evaluate(() => { const w = ninja.game.world; w.levelsPending = 0; }); await page.keyboard.press('c'); await page.keyboard.press('1');
assert.equal(await page.evaluate(() => ninja.game.world.arts.playing[0]?.escorts.length), 1);
await page.evaluate(() => { const w = ninja.game.world; w.arts.cancel(); w.setHeld(window.kept); });

// The chart: opens over the fight, goes back there, and combines from its own list.
await page.keyboard.press('e'); assert.equal((await state(page)).mode, 'chart');
assert.match(await page.textContent('#chartrings .now'), /Lava|Forest|Steam/);
await page.click('.tile[data-jutsu=dragon]'); assert.match(await page.textContent('#chartpanel'), /The way from what you have/);
await page.keyboard.press('e'); assert.equal((await state(page)).mode, 'playing');
await page.keyboard.press('c'); assert.equal((await state(page)).mode, 'forge');
await page.click('#forge [data-act=chart]'); assert.equal((await state(page)).mode, 'chart');
await page.click('#chartpanel [data-pair="fire+earth"]'); assert.equal((await state(page)).mode, 'forge'); assert.equal((await state(page)).held, 'water3 lava3');
console.log('made:', (await page.textContent('#forgemade')).slice(0, 90));
// Water and Lava are of different tiers, so nothing is offered. Two of tier 2 are.
assert.equal(await page.locator('#forge [data-pair]').count(), 0); assert.match(await page.textContent('#forgelonely'), /Lava needs another tier 2/);
await page.evaluate(() => ninja.game.world.setHeld(['steam', 'lava'].map((id) => rules.jutsuAt(id, 4))));
await page.keyboard.press('Escape'); await until(page, 'choosing'); await page.keyboard.press('c');
await page.click('[data-pair="steam+lava"]'); assert.equal((await state(page)).held, 'stone4');
await page.screenshot({ path: 'test-results/made.png' });
await page.keyboard.press('Escape'); await until(page, 'choosing');
await page.waitForTimeout(500);
// The two extra cards; one reroll.
const { rerolls } = await state(page);
await page.keyboard.press('r'); assert.equal((await state(page)).rerolls, rerolls - 1);
await page.keyboard.press('1'); await page.waitForTimeout(500);
await page.keyboard.press('2'); await until(page, 'playing');
// Mastering a mix from a card: its new name is announced once the fight goes on.
await page.evaluate(() => { const w = ninja.game.world, t = rules.jutsuAt('firestorm', 5); t.levels.wind = 4; w.setHeld([t]); ninja.game.cards = [{ type: 'level', id: 'firestorm', element: 'wind', level: 5 }]; ninja.game.mode = 'choosing'; w.levelsPending = 1; ninja.actions.card(0); });
await until(page, 'playing'); assert.match(await page.textContent('#announce'), /Hellfire Cyclone/); assert.match(await page.textContent('#abilities'), /Hellfire Cyclone/);
await page.evaluate(() => ninja.game.world.relicOffers.push(['step', 'fox', 'luck']));
await until(page, 'choosing'); await page.waitForTimeout(500);
await page.keyboard.press('1'); await until(page, 'playing');
let before = await state(page); assert.equal(before.relics, 'step');
// A boss's trophy: a choice of three, taken with a number key; a captain's needs no choice.
await page.evaluate(() => { ninja.game.world.levelsPending = 0; ninja.game.world.trophies.offers.push(['dash', 'might', 'life']); });
await page.waitForFunction(() => ninja.game.mode === 'choosing'); assert.equal(await page.textContent('#choosetitle'), 'The boss has fallen');
await page.waitForTimeout(400); await page.keyboard.press('1'); assert.deepEqual([(await state(page)).mode, await page.evaluate(() => ninja.game.world.trophies.sums.dash)], ['playing', 2]);
assert.match(await page.textContent('#trophy'), /Another Dash/);
// An elite's trophy: its message waits until the magnet's XP is in and the level-ups are chosen.
await page.evaluate(() => { const w = ninja.game.world; ninja.game.won = []; ninja.game.shown = null; w.levelsPending = 2; ninja.game.won.push({ id: 'might', amount: 1 }); });
await until(page, 'choosing');
for (let k = 0; k < 2; k++) { assert.equal(await page.evaluate(() => ninja.game.shown), null, 'no message behind the cards'); await page.waitForTimeout(500); await page.keyboard.press('1'); }
await until(page, 'playing'); await page.waitForFunction(() => ninja.game.shown?.trophy.id === 'might', null, { timeout: 5000 });
assert.match(await page.textContent('#trophy'), /Oni Strength/); await page.waitForTimeout(400); assert.ok(await page.isVisible('#trophy')); await page.screenshot({ path: 'test-results/trophy.png' });
// The ultimate form: two cards, nothing else opens, a key takes one, and it is announced.
await page.evaluate(() => { window.heldBefore = ninja.game.world.held; ninja.game.world.setHeld([rules.jutsuAt('dragon', 5)]); });
await until(page, 'choosing'); assert.equal(await page.locator('.card.ultimate').count(), 2);
await page.keyboard.press('c'); await page.keyboard.press('e'); assert.equal((await state(page)).mode, 'choosing');
await page.waitForTimeout(500); await page.keyboard.press('1'); await until(page, 'playing');
assert.equal(await page.evaluate(() => ninja.game.world.held[0].path), 'rider'); assert.match(await page.textContent('#announce'), /Dragon Rider/);
await page.evaluate(() => { ninja.game.world.held[0].artWait = 0; }); await page.keyboard.press('1'); await page.waitForTimeout(400);
assert.ok(await page.evaluate(() => !!ninja.game.world.arts.form), 'riding'); await page.keyboard.press('1'); await page.waitForFunction(() => !ninja.game.world.arts.form);
await page.evaluate(() => { ninja.game.world.setHeld(heldBefore); });
before = await state(page); await page.keyboard.down('d'); await page.keyboard.press('Space'); await page.waitForTimeout(700); await page.keyboard.up('d');
console.log('Shadow Step moved', Math.round((await state(page)).x - before.x));
assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('ninjutsu-survivor')).found.length), 6, 'discoveries are saved');
await page.keyboard.press('p'); await page.click('#paused [data-act=chart]'); await page.keyboard.press('Escape'); assert.equal((await state(page)).mode, 'paused');
await page.click('#paused [data-act=guide]'); await page.click('#guideback'); assert.equal((await state(page)).mode, 'paused');
// Settings, from the pause menu: they work at once, and are remembered.
await page.click('#paused [data-act=settings]'); assert.equal((await state(page)).mode, 'settings');
const read = () => page.evaluate(() => ({ aim: ninja.game.world.autoAim, width: Math.round(ninja.scene.view.width), shakes: ninja.scene.shakes, map: !document.getElementById('map').hidden, saved: JSON.parse(localStorage.getItem('ninjutsu-survivor')) }));
const first = await read();
assert.equal(first.aim, true);
for (const id of ['autoAim', 'shake', 'map']) await page.click(`[data-set=${id}]`);
await page.click('[data-set=view][data-value=far]');
await page.focus('[data-level=music]'); for (let k = 0; k < 6; k++) await page.keyboard.press('ArrowLeft');
const now = await read();
assert.deepEqual([now.aim, now.shakes, now.map, now.saved.music, now.saved.view, now.saved.found.length], [false, false, false, 70, 'far', 6]);
assert.ok(now.width > first.width);
await page.click('[data-set=map]'); await page.click('[data-set=view][data-value=normal]');
await page.keyboard.press('Escape'); assert.equal((await state(page)).mode, 'paused');
await page.keyboard.press('p'); assert.equal((await state(page)).mode, 'playing');
await page.evaluate(() => { const w = ninja.game.world; w.totals.stone = 5432; w.totals['relic-step'] = 300; w.player.invulnerable = 0; w.hurtPlayer(9999); });
await until(page, 'result'); await page.waitForTimeout(300); await page.screenshot({ path: 'test-results/result.png' });
await page.click('#result [data-act=title]');
await page.reload(); await page.waitForTimeout(900); await page.evaluate(async () => { window.rules = await import('/js/sim/progression.js'); });
// The guide: every tab fills in, with its drawings, and both ways out lead back.
await page.click('#title [data-act=guide]'); assert.equal((await state(page)).mode, 'guide');
for (const tab of await page.locator('#guidetabs button').all()) {
  await tab.click();
  assert.equal(await tab.getAttribute('aria-selected'), 'true');
  assert.ok((await page.textContent('#guidepage')).length > 300);
  assert.doesNotMatch(await page.textContent('#guidepage'), /undefined|NaN|Infinity/);
  assert.equal(await page.locator('#guidepage .picture:not(:has(canvas))').count(), 0);
}
await page.keyboard.press('Escape'); assert.equal((await state(page)).mode, 'title');
await page.click('#title [data-act=settings]'); assert.equal((await state(page)).mode, 'settings');
assert.equal(await page.getAttribute('[data-set=autoAim]', 'aria-checked'), 'false', 'remembered after a reload');
await page.click('[data-set=autoAim]'); await page.click('#settingsback'); assert.equal((await state(page)).mode, 'title');
await page.click('[data-start=wind]'); await until(page, 'playing');

console.log('stress', await page.evaluate(() => {
  const { game, scene } = ninja, w = game.world; game.mode = 'x';
  w.time = 590; w.spawner.event = 99; w.setHeld([['volcano', 'heart'], ['steel', 'unseen'], ['dragon', 'breath'], ['foxfire', 'parade'], ['phoenix', 'reborn']].map(([id, path]) => ({ ...rules.jutsuAt(id, 5), path }))); w.mods.extra = 3;
  let sim = 0, draw = 0, worst = 0, quads = 0;
  for (let f = 0; f < 400; f++) {
    w.player.hp = 100; w.levelsPending = 0;
    while (w.enemies.count < 600 && w.spawner.spawn('skeleton', w.spawner.edge(f)) >= 0);
    if (f % 60 === 0) w.held.forEach((t) => { t.artWait = 0; w.arts.press(t); });
    const a = performance.now(); w.step(1 / 60, { x: Math.cos(f / 50), y: Math.sin(f / 50) });
    const b = performance.now(); scene.draw(w, 1 / 60); const c = performance.now();
    sim += b - a; draw += c - b; worst = Math.max(worst, c - a); quads = Math.max(quads, scene.renderer.drawn);
  }
  return `600 demons: sim ${(sim / 400).toFixed(2)} ms, draw ${(draw / 400).toFixed(2)} ms, worst ${worst.toFixed(1)} ms, ${quads} sprites`;
}));

// Two fingers: one steers, the other taps an ability.
await browser.close();
browser = await launch();
page = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
await page.tap('[data-start=fire]');
await page.evaluate(() => { const w = ninja.game.world; w.spawner.step = () => {}; w.setHeld(['fire', 'steam'].map((id) => rules.jutsuAt(id))); w.held.forEach((t) => { t.artWait = 0; }); });
await page.waitForTimeout(200);
const box = await page.locator('#abilities button >> nth=1').boundingBox();
const touch = await page.context().newCDPSession(page), finger = { x: 200, y: 200, id: 1 };
const send = (type, touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints });
await send('touchStart', [finger]); await send('touchMove', [{ ...finger, y: 140 }]); await page.waitForTimeout(400);
const mid = await state(page);
const tap = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 2 };
await send('touchStart', [{ ...finger, y: 140 }, tap]); await page.waitForTimeout(250);
const tapped = await state(page);
assert.ok(tapped.waits[1] > 3, 'the second finger fires an art');
await send('touchEnd', [tap]); // lifts the fingers it lists
await page.waitForFunction(() => !ninja.game.world.arts.owns); // the art carries the ninja: steering only counts once it is over
const landed = await state(page); await page.waitForTimeout(500);
assert.ok((await state(page)).y < landed.y - 30 && mid.y < -10, 'the first finger still steers');
await page.screenshot({ path: 'test-results/land.png' });
assert.deepEqual(errors, []);
console.log('all good');
await browser.close();
site.close();
