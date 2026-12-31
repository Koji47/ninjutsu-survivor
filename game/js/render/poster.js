/**
 * The picture behind the title screen, drawn on a 2D canvas with the same sprites as the game.
 */
import { inkSprite } from './atlas.js';
import { SPRITES } from './sprites.js';
import { STYLE } from './style.js';

/** The night parade: who marches, back row to front. */
const PARADE = ['imp', 'gaki', 'skeleton', 'imp', 'redoni', 'hannya', 'kappa', 'blueoni', 'kasa', 'gaki', 'rokuro', 'skeleton', 'ushioni'];

/**
 * The title picture, painted with the game's own sprites: the Oni King rises
 * over the hills behind a vermilion sun, and the ninja waits on the last torii.
 */
export function paintPoster(canvas) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth, h = window.innerHeight;
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  const { sky, sun, far, mid, near } = STYLE.poster;
  const wide = w > 820;
  const cx = wide ? w * 0.71 : w * 0.5;
  const ground = wide ? h * 0.86 : h * 0.44;
  const unit = wide ? Math.min(w / 1280, h / 720) : Math.min(w / 640, h / 1200);

  const cache = new Map();
  /** `turned` faces the sprite left. (x, y) is its centre. */
  const place = (name, frame, x, y, scale, turned = false, alpha = 1) => {
    const texels = Math.max(0.5, scale * ratio);
    const key = `${name}${frame}@${texels.toFixed(2)}`;
    if (!cache.has(key)) cache.set(key, inkSprite(name, frame, texels));
    const size = SPRITES[name].box * 2 * scale;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    if (turned) ctx.scale(-1, 1);
    ctx.drawImage(cache.get(key), -size / 2, -size / 2, size, size);
    ctx.restore();
  };

  const wash = ctx.createLinearGradient(0, 0, 0, ground);
  sky.forEach((color, k) => wash.addColorStop(k / (sky.length - 1), color));
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);
  brushSky(ctx, w, ground);

  const r = (wide ? 262 : 235) * unit, sunY = ground - (wide ? 372 : 330) * unit;
  inkDisc(ctx, cx, sunY, r, sun);

  const king = (wide ? 2.5 : 2.15) * unit;
  place('king', 0, cx, ground - (wide ? 222 : 205) * unit, king, true);

  // Mist and hills swallow the king from the waist down.
  const mist = (y, height, strength) => {
    const g = ctx.createLinearGradient(0, y - height, 0, y);
    g.addColorStop(0, 'rgba(233,226,210,0)');
    g.addColorStop(1, `rgba(233,226,210,${strength})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, y - height, w, height + 2);
  };
  const ridge = (color, base, height, seed) => {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 4; x += 4) {
      const peaks = Math.abs(Math.sin((x / unit) * 0.0046 + seed)) * 0.62 + Math.abs(Math.sin((x / unit) * 0.013 + seed * 2.3)) * 0.28 + Math.sin(x * 0.11 + seed) * 0.02;
      ctx.lineTo(x, base - peaks * height);
    }
    ctx.lineTo(w, h);
    const g = ctx.createLinearGradient(0, base - height, 0, base + height * 0.35);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(233,226,210,.92)');
    ctx.fillStyle = g;
    ctx.fill();
  };
  mist(ground - 70 * unit, 130 * unit, 0.75);
  ridge(far, ground - 22 * unit, 170 * unit, 0.6);
  ridge(mid, ground + 18 * unit, 105 * unit, 2.9);

  // A line of shrine gates climbs out of the mist toward us.
  const gates = [[-1.5, -20, 0.34, 0.45], [-1.16, -10, 0.46, 0.6], [-0.72, 2, 0.64, 0.8]];
  for (const [dx, dy, scale, alpha] of gates) place('torii', 0, cx + dx * 260 * unit, ground + (dy - 92 * scale) * unit, scale * unit, false, alpha);

  for (const [dx, dy, scale] of [[-1.2, -335, 0.95], [-0.98, -575, 0.8], [1.12, -500, 1.25], [1.42, -330, 0.9]]) {
    place('kubi', dx > 0 ? 0 : 1, cx + dx * 235 * unit, ground + dy * unit, scale * 1.5 * unit, dx > 0);
  }

  const gate = 1.5 * unit, gateX = cx + (wide ? 20 : 0) * unit;
  place('torii', 0, gateX, ground - 62 * unit, gate);
  place('player', 1, gateX, ground - (62 + 72 * 1.5 + 34) * unit, 1.75 * unit, true);

  // The parade itself.
  ctx.fillStyle = near;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w + 6; x += 6) ctx.lineTo(x, ground + (64 + Math.sin(x * 0.012) * 5 + Math.sin(x * 0.13) * 1.6) * unit);
  ctx.lineTo(w, h);
  ctx.fill();
  const rows = wide ? 3 : 1; // on phones the menu sits below, on plain ink
  for (let row = 0; row < rows; row++) {
    const scale = (0.92 + row * 0.32) * unit, y = ground + (44 + row * 38) * unit, gap = 56 * scale;
    for (let k = -1; k * gap < w + gap; k++) {
      const name = PARADE[Math.abs(k * 3 + row * 4) % PARADE.length];
      const x = k * gap + (row % 2) * gap * 0.5 + Math.sin(k * 5.3 + row) * 8 * unit;
      place(name, (k + row) & 1, x, y + Math.sin(k * 3.1 + row) * 5 * unit - (name.endsWith('oni') ? 7 * scale : 0), scale, x > cx);
    }
  }
}

/** Long dry strokes across the sky. */
function brushSky(ctx, w, height) {
  for (let k = 0; k < 26; k++) {
    const y = ((k * 0.618) % 1) * height, x = ((k * 0.377) % 1) * w, length = w * (0.25 + ((k * 0.21) % 0.4));
    ctx.strokeStyle = `rgba(70,62,50,${0.025 + (k % 4) * 0.012})`;
    ctx.lineWidth = 6 + (k % 5) * 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - length / 2, y);
    ctx.quadraticCurveTo(x, y - 14 + (k % 3) * 12, x + length / 2, y + 6);
    ctx.stroke();
  }
}

/** A flat vermilion sun with faint streaks where the brush ran dry. */
function inkDisc(ctx, x, y, r, color) {
  ctx.save();
  ctx.beginPath();
  for (let k = 0; k <= 180; k++) {
    const a = (k / 180) * Math.PI * 2, rough = 1 + Math.sin(a * 5) * 0.004 + Math.sin(a * 11 + 1) * 0.002;
    ctx.lineTo(x + Math.cos(a) * r * rough, y + Math.sin(a) * r * rough);
  }
  ctx.fillStyle = color;
  ctx.fill();
  ctx.clip();
  for (let k = 0; k < 34; k++) {
    const ring = r * (0.45 + ((k * 0.618) % 1) * 0.55), from = k * 1.7;
    ctx.strokeStyle = k % 3 ? 'rgba(255,214,180,.13)' : 'rgba(110,20,8,.12)';
    ctx.lineWidth = 1 + (k % 4) * 1.6;
    ctx.beginPath();
    ctx.arc(x, y, ring, from, from + 0.7 + (k % 5) * 0.35);
    ctx.stroke();
  }
  ctx.restore();
}
