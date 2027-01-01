// A contact sheet of moments: node sheet.mjs <attack|art|form> <out.png> <id…>  One row per jutsu, four moments each. `dragon` is fused, `dragon5` mastered, `dragon9` has all five elements.
import { launch } from './browser.mjs';
import { serve } from './serve.mjs';
const [, , kind, out, ...ids] = process.argv;
const site = await serve();
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 760, height: 480 } });
page.on('pageerror', (e) => console.log('PAGEERR', e.stack));
await page.goto(site.url);
await page.waitForTimeout(900);
const shots = [];
for (const id of ids) {
  await page.evaluate(async ({ kind, id: what }) => {
    const { jutsuAt } = await import('/js/sim/progression.js'), { ELEMENTS } = await import('/js/data/jutsu.js');
    const [lead, other] = what.split('*'), [full, path] = lead.split('!'); // dragon5!rider: with an ultimate path. dragon5!rider*typhoon!eye: merged
    const id = full.replace(/\d/, ''), level = +(full.match(/\d/)?.[0] ?? 3), t = jutsuAt(id, Math.min(5, level));
    t.path = path;
    if (other) { const [id2, path2] = other.split('!'), { JUTSU } = await import('/js/data/jutsu.js'); t.merged = [{ id: id2, path: path2 }]; for (const e of JUTSU[id2].elements) t.levels[e] = 5; }
    if (level > 5) t.levels = Object.fromEntries(ELEMENTS.map((e) => [e, 5]));
    const { game, actions, scene } = ninja;
    game.mode = 'title';
    actions.start('fire');
    const w = game.world;
    game.mode = 'x';
    w.spawner.event = 99; w.time = 260; w.spawner.nextElite = w.gates.next = w.quests.wait = 1e9;
    w.setHeld([t]);
    if (kind !== 'attack') { w.attacks.list.length = 0; w.held[0].cooldown = 1e9; w.held[0].artWait = 0; }
    window.go = (frames) => { for (let f = 0; f < frames; f++) { w.player.hp = 80; w.xp = 0; w.levelsPending = 0; w.step(1 / 60, { x: Math.cos(f / 60), y: Math.sin(f / 60) }); scene.draw(w, 1 / 60); } };
    go(kind === 'attack' ? 260 : 200);
    if (kind !== 'attack') { w.held[0].artWait = 0; w.arts.press(w.held[0]); }
    document.getElementById('hud').hidden = true;
  }, { kind, id });
  for (const step of kind === 'form' ? [30, 60, 90, 60] : kind === 'art' ? [14, 22, 26, 34] : [1, 21, 27, 33]) {
    await page.evaluate((n) => { go(n); ninja.scene.draw(ninja.game.world, 0); }, step);
    shots.push((await page.screenshot({ type: 'jpeg', quality: 80 })).toString('base64'));
  }
}
await page.setViewportSize({ width: 1660, height: ids.length * 262 });
await page.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(4,415px)">${shots.map((s, k) => `<div style="position:relative"><img width=415 height=262 src="data:image/jpeg;base64,${s}">${k % 4 ? '' : `<b style="position:absolute;left:4px;top:2px;font:20px sans-serif;background:#fff">${ids[k / 4]}</b>`}</div>`).join('')}`);
await page.waitForTimeout(300);
await page.screenshot({ path: out });
await browser.close();
site.close();
