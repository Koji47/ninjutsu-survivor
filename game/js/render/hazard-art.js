/** How demon attacks look: a red mark that fills up while there is time to leave it, then the blow. */
const flicker = (h) => 0.16 + 0.06 * Math.sin(h.age * 26);

/** A strip of `sprite` from (x, y) along the hazard. The strip sprites are 40 long and 28 wide. */
function strip(d, sprite, h, length, half, color, alpha) {
  d.put(sprite, h.x + Math.cos(h.angle) * length / 2, h.y + Math.sin(h.angle) * length / 2, length / 40, half / 14, h.angle, color, alpha, 0);
}

/** The warning, under everything that stands on the ground. */
export function warning(d, h) {
  const share = Math.min(1, h.age / h.delay);
  if (h.shape === 'circle') {
    if (h.struck) return;
    d.put('disc', h.x, h.y, h.r / 38, h.r / 38, 0, 'danger', flicker(h) + 0.1, 0);
    d.put('disc', h.x, h.y, (h.r / 38) * share, (h.r / 38) * share, 0, 'danger', 0.42, 0);
    return;
  }
  if (h.struck) return;
  strip(d, 'lane', h, h.length, h.half, 'danger', flicker(h) + 0.08);
  strip(d, 'lane', h, h.length * share, h.half, 'danger', 0.3);
  const c = Math.cos(h.angle), s = Math.sin(h.angle);
  if (h.art === 'path') for (let k = 1; k <= 3; k++) d.put('blade', h.x + c * h.length * k * 0.27, h.y + s * h.length * k * 0.27, h.half / 34, h.half / 30, h.angle, 'danger', share > k * 0.25 ? 0.9 : 0.35, 0);
}

/** The outline of the warning, over the crowd so that it is never hidden. */
export function edge(d, h) {
  if (h.struck) return;
  if (h.shape === 'circle') return d.put('ring', h.x, h.y, h.r / 44, h.r / 44, 0, 'danger', 0.9, 0);
  const c = Math.cos(h.angle), s = Math.sin(h.angle);
  for (const side of [-1, 1]) strip(d, 'lane', { x: h.x - s * h.half * side, y: h.y + c * h.half * side, angle: h.angle }, h.length, 1.2, 'danger', 0.8);
}

/** The blow itself, above the crowd. */
export function blow(d, h) {
  if (h.from && !h.struck) { // still in the air
    const t = h.age / h.delay, x = h.from.x + (h.x - h.from.x) * t, y = h.from.y + (h.y - h.from.y) * t;
    d.put('shadow', x, y + 4, 0.6, 0.6, 0, 'shadow', 0.45, 0);
    d.put(h.art === 'hellfire' ? 'hellfire' : 'orb', x, y - Math.sin(t * Math.PI) * 130, 0.85, 0.85, h.age * 5, h.art === 'hellfire' ? 'hellfire' : 'bog', 1, 0);
  }
  if (!h.struck || h.shape !== 'line') return;
  const c = Math.cos(h.angle), s = Math.sin(h.angle), t = (h.age - h.delay) / h.lasts;
  if (h.art === 'breath') {
    const reach = h.length * Math.min(1, t * 5), size = h.half / 24, fade = Math.min(1, (1 - t) * 4);
    for (let k = 0; k < 11; k++) {
      const at = ((k / 11 + h.age * 1.9) % 1), wide = size * (0.55 + at * 1.1), sway = Math.sin(k * 5.1 + h.age * 20) * h.half * 0.45 * at;
      d.put('flame', h.x + c * at * reach - s * sway, h.y + s * at * reach + c * sway, wide * 1.15, wide, h.angle + sway * 0.02, 'flame', 0.95 * fade, 0.3);
    }
  }
  if (h.art === 'neck') {
    const out = h.length * Math.sin(Math.min(1, t * 1.02) ** 0.6 * Math.PI) ** 0.7, parts = 9;
    const top = h.y - 14 * (h.half / 15);
    let px = h.x + 3, py = top;
    for (let k = 1; k <= parts; k++) {
      const u = k / parts, wave = Math.sin(u * 7 - h.age * 9) * 9 * Math.sin(u * Math.PI);
      const x = h.x + c * out * u - s * wave, y = top + (h.y - top) * u + s * out * u + c * wave, dx = x - px, dy = y - py, length = Math.hypot(dx, dy);
      d.put('neck', (px + x) / 2, (py + y) / 2, (length + 3) / 40, (h.half / 15) * 0.8, Math.atan2(dy, dx), 'neck', 1, 0);
      px = x;
      py = y;
    }
    const face = c < 0 ? -1 : 1, size = (h.half / 15) * 1.15;
    d.put('rokurohead', px, py, size * face, size, 0, null, 1, 0);
  }
}
