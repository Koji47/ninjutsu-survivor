// What each demon's attack looks like: node demons.mjs <out.png> <demon…>  One row each, four moments. `ushioni:1` shows its second attack.
import { launch } from './browser.mjs';
import { serve } from './serve.mjs';
const [, , out, ...ids] = process.argv;
const site = await serve();
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 760, height: 480 } });
page.on('pageerror', (e) => console.log('PAGEERR', e.stack));
await page.goto(site.url);
await page.waitForTimeout(900);
const shots = [];
for (const id of ids) {
  await page.evaluate((what) => {
    const [id, turn = 0] = what.split(':');
    const { game, actions, scene } = ninja;
    game.mode = 'title';
    actions.start('fire');
    const w = game.world;
    game.mode = 'x';
    w.spawner.step = () => {}; w.time = 400; w.gates.next = w.quests.wait = 1e9;
    w.setHeld([]);
    for (const [x, y] of [[-170, -60], [180, 70], [60, -150]]) w.spawner.spawn(id, { x: w.player.x + x, y: w.player.y + y });
    w.enemies.hp.fill(1e6); w.enemies.aiTimer.fill(1.4); w.enemies.aiState.fill(+turn);
    window.go = (n) => { for (let f = 0; f < n; f++) { w.player.hp = 90; w.step(1 / 60, { x: 0, y: 0 }); scene.draw(w, 1 / 60); } };
    for (let f = 0; f < 400 && !w.charging; f++) go(1);
    document.getElementById('hud').hidden = true;
    document.getElementById('hint').hidden = true;
  }, id);
  for (const n of [24, 18, 18, 14]) {
    await page.evaluate((n) => { go(n); ninja.scene.draw(ninja.game.world, 0); }, n);
    shots.push((await page.screenshot({ type: 'jpeg', quality: 80 })).toString('base64'));
  }
}
await page.setViewportSize({ width: 1660, height: ids.length * 262 });
await page.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(4,415px)">${shots.map((s) => `<img width=415 height=262 src="data:image/jpeg;base64,${s}">`).join('')}`);
await page.waitForTimeout(300);
await page.screenshot({ path: out });
await browser.close();
site.close();
