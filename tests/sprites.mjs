// The drawings, large, on one page: node sprites.mjs <out.png> <sprite…>
import { launch } from './browser.mjs';
import { serve } from './serve.mjs';
const [, , out, ...names] = process.argv;
const site = await serve();
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
page.on('pageerror', (e) => console.log('PAGEERR', e.stack));
await page.goto(site.url);
await page.waitForTimeout(900);
await page.evaluate(async (names) => {
  const { inkSprite } = await import('./js/render/atlas.js');
  const { SPRITES } = await import('./js/render/sprites.js');
  document.body.innerHTML = '';
  document.body.style.cssText = 'background:#e9e2d2;display:flex;flex-wrap:wrap;align-items:center;margin:0;overflow:visible';
  for (const n of names) for (let f = 0; f < SPRITES[n].frames; f++) { const c = inkSprite(n, f, 3); c.style.cssText = `position:static;width:${c.width / 1.5}px;height:${c.height / 1.5}px`; document.body.append(c); }
}, names);
await page.screenshot({ path: out });
await browser.close();
site.close();
