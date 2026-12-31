/**
 * Turns the vector drawings in sprites.js into one texture for the GPU, and into single pictures for cards and the title.
 */
import { HOT, INK, Pen, SPRITES, TINT } from './sprites.js';
import { STYLE } from './style.js';

const WIDTH = 2048;
const TOKENS = { [TINT]: TINT, [HOT]: HOT, [INK]: INK };

/**
 * Draws every sprite once and packs them into a single texture, so that the
 * whole scene is one draw call.
 */
export function buildAtlas() {
  const frames = {};
  const pages = [];
  for (const [name, sprite] of Object.entries(SPRITES)) {
    frames[name] = Array.from({ length: sprite.frames }, (_, f) => ({ canvas: inkSprite(name, f, STYLE.texels), half: sprite.box, tinted: !!sprite.tinted, crop: sprite.crop }));
    pages.push(...frames[name]);
  }
  frames.digit = [...'0123456789'].map((digit) => ({ canvas: inkDigit(digit), half: 10, tinted: true }));
  pages.push(...frames.digit);

  // Shelf packing, tallest first.
  pages.sort((a, b) => b.canvas.height - a.canvas.height);
  const gap = 4;
  let x = gap, y = gap, shelf = 0;
  for (const page of pages) {
    const { width, height } = page.canvas;
    if (x + width + gap > WIDTH) { x = gap; y += shelf + gap; shelf = 0; }
    page.x = x;
    page.y = y;
    x += width + gap;
    shelf = Math.max(shelf, height);
  }
  const height = 2 ** Math.ceil(Math.log2(y + shelf + gap));
  const canvas = surface(WIDTH, height);
  const ctx = canvas.getContext('2d');
  for (const page of pages) {
    const { width: w, height: h } = page.canvas;
    ctx.drawImage(page.canvas, page.x, page.y);
    const inset = page.crop ? 1.5 : 0; // strips are stretched end to end, so sample inside their edges
    Object.assign(page, { u0: (page.x + inset) / WIDTH, v0: page.y / height, u1: (page.x + w - inset) / WIDTH, v1: (page.y + h) / height });
    page.canvas = null;
  }
  return { canvas, frames };
}

/** One finished sprite on its own canvas, `texels` pixels per world unit. The title picture uses this too. */
export function inkSprite(name, frame, texels) {
  const sprite = SPRITES[name];
  const size = Math.ceil(sprite.box * texels) * 2;
  let canvas = surface(size, size);
  const ctx = canvas.getContext('2d');
  ctx.translate(size / 2, size / 2);
  ctx.scale(texels, texels);
  sprite.draw(new Pen(ctx, sprite.tinted ? TOKENS : STYLE.sprites), frame);

  if (sprite.outline !== false) {
    // A little heavier below and to the right, like a brush held at an angle.
    const lean = sprite.tinted ? 0 : 0.22;
    canvas = addOutline(canvas, sprite.tinted ? INK : STYLE.outline.color, STYLE.outline.width * texels, lean);
  }
  // A thin band of bare paper keeps figures apart when they overlap.
  if (sprite.halo) canvas = addOutline(canvas, sprite.tinted ? HOT : STYLE.hot, sprite.halo * texels, 0);
  return canvas;
}

/** A sprite in one jutsu's colours, for a card. */
export function portrait(name, { tint, hot, ink }) {
  const canvas = inkSprite(name, 0, SPRITES[name].box > 60 ? 2 : 5), swap = { [TINT]: tint, [HOT]: hot, [INK]: ink }, ctx = canvas.getContext('2d');
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height), { data } = image;
  const [t, h, i] = [swap[TINT], swap[HOT], swap[INK]].map((hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16)));
  for (let k = 0; k < data.length; k += 4) { // red marks the bright core and green the ink; the rest is tint
    const r = data[k] / 255, g = data[k + 1] / 255, b = Math.max(0, 1 - r - g);
    for (let c = 0; c < 3; c++) data[k + c] = r * h[c] + g * i[c] + b * t[c];
  }
  ctx.putImageData(image, 0, 0);
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

/** A blank canvas that is never added to the page. */
function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  return canvas;
}

/** Stamps the sprite's silhouette around itself in `color`, then draws the sprite on top. `lean` thickens the lower right. */
function addOutline(source, color, width, lean) {
  const { width: w, height: h } = source;
  const shape = surface(w, h);
  const s = shape.getContext('2d');
  s.drawImage(source, 0, 0);
  s.globalCompositeOperation = 'source-in';
  s.fillStyle = color;
  s.fillRect(0, 0, w, h);
  const out = surface(w, h);
  const ctx = out.getContext('2d');
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    ctx.drawImage(shape, (Math.cos(a) + lean) * width, (Math.sin(a) + lean) * width);
  }
  ctx.drawImage(source, 0, 0);
  return out;
}

/** One figure of the damage numbers. */
function inkDigit(digit) {
  const size = 40;
  const canvas = surface(size, size);
  const ctx = canvas.getContext('2d');
  ctx.font = `29px ${STYLE.digits}, "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = HOT; // coloured figures on a paper halo
  ctx.strokeText(digit, size / 2, 31);
  ctx.fillStyle = TINT;
  ctx.fillText(digit, size / 2, 31);
  return canvas;
}
