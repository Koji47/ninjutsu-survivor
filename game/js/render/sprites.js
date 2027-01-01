/**
 * Every sprite, drawn as vectors around (0, 0) in world units and facing right.
 * Materials ('cloth', 'bone') take their colour from style.js.
 * Attack sprites use three tokens instead: TINT is recoloured per jutsu when
 * drawn, HOT is the bright core, and INK is the dark line.
 */
export const TINT = '#000000', HOT = '#ff0000', INK = '#00ff00';

/** A small drawing kit over a 2D canvas. Every method returns the pen, so that a drawing reads as one chain. Paths are SVG path strings. */
export class Pen {
  constructor(ctx, colors) {
    this.ctx = ctx;
    this.colors = colors;
    ctx.lineCap = ctx.lineJoin = 'round';
  }
  color(name) { return this.colors[name] ?? name; }
  /** Fills a path with a material. */
  fill(name, path) {
    this.ctx.fillStyle = this.color(name);
    this.ctx.fill(new Path2D(path));
    return this;
  }
  /** Strokes a path with round ends. */
  line(name, width, path) {
    this.ctx.strokeStyle = this.color(name);
    this.ctx.lineWidth = width;
    this.ctx.stroke(new Path2D(path));
    return this;
  }
  /** Fills an ellipse. */
  oval(name, x, y, rx, ry = rx, rotation = 0) {
    this.ctx.fillStyle = this.color(name);
    this.ctx.beginPath();
    this.ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
    this.ctx.fill();
    return this;
  }
  /** Draws `fn` moved, turned and scaled. */
  at(x, y, rotation, scale, fn) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    if (Array.isArray(scale)) ctx.scale(...scale);
    else ctx.scale(scale, scale);
    fn(this);
    ctx.restore();
    return this;
  }
}

const TAU = Math.PI * 2;

/** A star as an SVG path, for blasts and sparks. */
function star(points, outer, inner, turn = 0) {
  let d = '';
  for (let k = 0; k < points * 2; k++) {
    const r = k % 2 ? inner : outer, a = turn + (k / (points * 2)) * TAU;
    d += `${k ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
  }
  return `${d}Z`;
}

/** A lumpy closed shape, for blasts, clouds and boulders. */
function lumpy(radius, bumps, depth, turn = 0) {
  let d = '';
  for (let k = 0; k < bumps; k++) {
    const a0 = turn + (k / bumps) * TAU, a1 = turn + ((k + 1) / bumps) * TAU, mid = (a0 + a1) / 2;
    const out = radius * (1 + depth * (1.4 + Math.sin(k * 2.7) * 0.5));
    const p = (a, r) => `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
    d += `${k ? '' : `M${p(a0, radius)}`}Q${p(mid, out)} ${p(a1, radius)}`;
  }
  return `${d}Z`;
}

// ---- The ninja ------------------------------------------------------------

/** Frames 0-3 run, then the poses arts use. */
export const POSE = { slash: 4, cast: 5, leap: 6 };

/** Lengths of the ninja's bones in world units, and where the limbs start. The far side is the one away from us. */
const ARM = [8.6, 8.2], LEG = [7, 7.2], NEAR_SHOULDER = [-7.4, -5.4], FAR_SHOULDER = [7, -5.8], HIPS = [[-3.6, 8], [3.8, 8]];

/**
 * Two bones from (x, y). `swing` is the angle of the first one from straight down, and forward is positive.
 * `bend` turns the second one on from there: an elbow only bends forward (positive) and a knee only back (negative).
 */
function bones([x, y], [upper, lower], swing, bend) {
  const mx = x + Math.sin(swing) * upper, my = y + Math.cos(swing) * upper;
  return { x, y, mx, my, ex: mx + Math.sin(swing + bend) * lower, ey: my + Math.cos(swing + bend) * lower, turn: swing + bend };
}

/** An arm: sleeve to the elbow, wrapped forearm, and a hand with its thumb on the front. `near` arms get a line that parts them from the body. */
function arm(p, shoulder, swing, bend, { near = false, grip = false } = {}) {
  const b = bones(shoulder, ARM, swing, bend), upper = `M${b.x} ${b.y}L${b.mx} ${b.my}`, lower = `M${b.mx} ${b.my}L${b.ex} ${b.ey}`;
  if (near) p.line('dark', 9.4, upper).line('dark', 7.8, lower);
  p.at(b.ex, b.ey, -b.turn, 1, () => {
    if (near) p.oval('dark', 0, 2.6, 4, 4.4);
    p.oval('skin', 0, 2.6, 2.9, 3.3);
    if (!grip) p.line('skin', 2, 'M1.6 1L3.5 3.4');
  });
  p.line('clothLight', 5.2, lower);
  p.at(b.mx, b.my, -b.turn, 1, () => p.line('white', 1.5, 'M-2.2 3.4L2.2 4.6M-2.2 6.2L2.2 7.4')); // wrappings
  p.line('cloth', 6.8, upper);
  return b;
}

/** A leg: thigh, wrapped shin and a split-toed shoe that points forward. `flat` is how far the shoe follows the shin. */
function leg(p, hip, swing, bend, flat = 0.35) {
  const b = bones(hip, LEG, swing, bend);
  p.line('cloth', 7.8, `M${b.x} ${b.y}L${b.mx} ${b.my}`).line('cloth', 6.2, `M${b.mx} ${b.my}L${b.ex} ${b.ey}`);
  p.at(b.ex, b.ey, -b.turn * flat, 1, () => p.fill('darkSoft', 'M-3.4 -1Q0 -3 3 -1Q8 0 8 3.4H-3.6Z'));
  p.at(b.mx, b.my, -b.turn, 1, () => p.line('white', 1.7, 'M-2.5 3.2h5M-2.5 5.8h5'));
}

/** The sword in its scabbard, slung across the back. */
const scabbard = (p) => p.line('dark', 4.4, 'M-9 -7L12 14').line('wood', 3.4, 'M-18 -16L-11 -9').line('gold', 5, 'M-12.6 -7.6L-9.4 -10.8');

/** Chest, crossed collar, sash and the knot of the scarf. */
function torso(p, lean = 0) {
  p.at(0, 8, lean, 1, () => {
    p.fill('cloth', 'M-10.5 -14Q-9 -18 0 -18Q9 -18 10.5 -14L8.4 -2L9.2 4Q0 7.5 -9.2 4L-8 -2Z');
    p.line('clothLight', 2.2, 'M-5 -16L4.4 -4M6.4 -16L1 -8').line('sash', 4.2, 'M-7.6 -1.6Q0 1.4 7.8 -1.6').line('sash', 2.8, 'M-6 -0.6L-10.5 6');
  });
}

/** The ninja's head: hood, mask, steel headband and eyes that look where it faces. (x, y) is its centre. */
function head(p, x, y, tilt = 0, fierce = false) {
  p.at(x, y, tilt, 1, () => {
    p.line('sash', 3, 'M-11 -3L-17 -6M-11 -2L-17 1'); // ends of the headband
    p.line('sash', 5.4, 'M-7 11Q1 14.5 8 10.5'); // scarf round the neck
    p.fill('cloth', 'M-12.4 0Q-13 -12.4 0.6 -12.8Q13 -12.4 13.4 -0.6Q13.4 7 8 10Q0 13 -7.6 9.6Q-12 6 -12.4 0Z');
    p.fill('clothLight', 'M-11 -4Q-7 -11.4 3 -11Q-4 -8.6 -8 -0.4Z');
    p.fill('skin', 'M-2.6 -2.4Q6 -5 12.6 -1.4Q13.4 3.4 8.6 4.4Q1.6 4.4 -2.4 2.4Z');
    p.oval('dark', 3.6, 0.9, 1.9, 2.4).oval('dark', 9.8, 0.9, 1.7, 2.3).oval('white', 4.3, 0.1, 0.7).oval('white', 10.4, 0.1, 0.6);
    if (fierce) p.line('dark', 1.7, 'M0.6 -2.4L6 -0.9M8 -0.9L12.2 -2.4');
    p.line('sash', 4, 'M-12 -2Q0 -9.4 12.8 -4.4').fill('metal', 'M2 -9.6L11 -8.4L10.8 -3.6L2 -4.8Z').line('white', 1.1, 'M3.6 -7.9L9.2 -7.1');
  });
}

/** One moment of the run: how far each limb swings. Arms swing against the legs. Frame 0 is also how the ninja stands. */
const RUN = [
  { near: [-0.12, 0.42], far: [0.16, 0.55], legs: [[-0.12, -0.05], [0.16, -0.12]], bob: 0 },
  { near: [-0.85, 1.05], far: [0.62, 1.35], legs: [[1.15, -0.35], [-0.95, -0.55]], bob: -1.6 },
  { near: [-0.1, 0.8], far: [0.12, 0.9], legs: [[0.02, -0.05], [0.45, -1.15]], bob: 0 },
  { near: [0.55, 1.35], far: [-0.7, 1.05], legs: [[-0.65, -0.75], [0.85, -0.3]], bob: -1.6 },
];

/** The ninja. The body is drawn from the back to the front: sword, far arm, legs, robe, head, near arm. */
function player(p, frame) {
  p.at(0, -0.6, 0, 0.94, () => (frame > 3 ? [slashPose, castPose, leapPose][frame - 4](p) : runPose(p, frame)));
}
/** Running, and standing in frame 0. */
function runPose(p, frame) {
  const { near, far, legs, bob } = RUN[frame], lean = frame % 2 ? 0.12 : 0;
  p.at(0, bob, 0, 1, () => {
    scabbard(p);
    arm(p, FAR_SHOULDER, ...far);
    leg(p, HIPS[1], ...legs[1]);
    leg(p, HIPS[0], ...legs[0]);
    torso(p, lean);
    head(p, 1 + lean * 16, -20, lean * 0.5);
    arm(p, NEAR_SHOULDER, ...near, { near: true });
  });
}
/** A low lunge at the end of a cut: the sword arm straight out in front, the other thrown back for balance. */
function slashPose(p) {
  const hand = bones([9, -2], ARM, 1.42, 0.2);
  leg(p, [-4, 10], -1.05, -0.2, 0.2);
  leg(p, [5, 10], 1.2, -1.2);
  p.at(hand.ex, hand.ey, -0.16, 1, () => p.line('dark', 3.4, 'M-5 0H3').line('gold', 4.4, 'M4.6 -3.4V3.4').line('white', 3.6, 'M7 0Q20 0 34 -7'));
  arm(p, [9, -2], 1.42, 0.2, { grip: true });
  p.at(1, 3, 0, 1, () => torso(p, 0.3));
  head(p, 9, -16, 0.14, true);
  arm(p, [-3.5, -3], -1.25, 0.3, { near: true });
}
/** Both hands in front of the chest, two fingers raised in a seal. */
function castPose(p) {
  scabbard(p);
  leg(p, [-4, 8], -0.5, -0.1);
  leg(p, [4, 8], 0.55, -0.2);
  torso(p);
  head(p, 1, -20, 0, true);
  p.line('dark', 7.8, 'M13 2.4L8 0.6').line('clothLight', 5.2, 'M13 2.4L8 0.6').line('dark', 9, 'M8.6 -4.6L13 2').line('cloth', 6.6, 'M8.2 -5L13 2'); // the far elbow points outward, so its forearm comes back to the chest
  const { ex, ey } = arm(p, NEAR_SHOULDER, 0.35, 1.45, { near: true, grip: true });
  p.at(ex + 3.4, ey - 0.6, 0, 1, () => p.oval('dark', 0, 0, 4.4).line('dark', 4.8, 'M0 -2V-9').oval('skin', 0, 0, 3.4).line('skin', 1.9, 'M-1 -1V-9M1.2 -1V-8.6'));
}
/** In the air: knees up, one arm reaching ahead and the other trailing. */
function leapPose(p) {
  scabbard(p);
  arm(p, FAR_SHOULDER, 1.5, 0.55);
  leg(p, HIPS[1], 1.35, -1.75);
  leg(p, HIPS[0], -0.35, -1.25, 0.7);
  torso(p, 0.14);
  head(p, 3, -20, -0.06, true);
  arm(p, NEAR_SHOULDER, -1.15, 0.5, { near: true });
}

// ---- Demons ---------------------------------------------------------------

/** Two burning eyes under an angry brow, shared by most demons. */
function glower(p, x1, x2, y, size) {
  for (const [x, lean] of [[x1, 1], [x2, -1]]) {
    p.oval('dark', x, y, size * 1.35, size * 1.15).oval('eye', x, y, size, size * 0.8).oval('glare', x + size * 0.25, y - size * 0.1, size * 0.38);
    p.line('dark', size * 0.8, `M${x - size * 1.7} ${y - size * (lean > 0 ? 1.7 : 0.7)}L${x + size * 1.7} ${y - size * (lean > 0 ? 0.7 : 1.7)}`);
  }
}

/** Ko-oni: a little one-horned imp that is mostly mouth. */
function imp(p, f) {
  const s = f ? 4 : -4;
  p.line('hideDark', 5, `M-4 9L${-5 - s} 20h4`).line('hideDark', 5, `M5 9L${6 + s} 20h4`);
  p.at(14, 2, f ? 0.5 : 0.2, 1, () => p.line('wood', 5.5, 'M0 6L5 -13').line('dark', 1.6, 'M1 -4l4 1M2 -9l4 1'));
  p.fill('hide', 'M-10 0Q0 -5 11 0Q13 9 7 13H-7Q-13 9 -10 0Z').fill('ochre', 'M-10 7H11L8 15H-8Z').line('dark', 1.8, 'M-6 8l2 5M0 8l1 6M6 8l-1 5');
  p.line('hide', 5, 'M9 1L15 5').line('hide', 5, `M-9 1L-15 ${6 + s}`);
  p.fill('bone', 'M-3 -20Q-5 -30 3 -34Q3 -26 6 -20Z').line('boneShade', 1.4, 'M-2 -23h6M-1 -27h4');
  p.fill('hideDark', 'M-13 -14L-23 -19L-14 -6ZM14 -14L23 -18L15 -6Z');
  p.fill('hide', 'M-15 -10Q-14 -23 1 -23Q16 -23 16 -10Q16 2 1 3Q-15 2 -15 -10Z').line('hair', 3.5, 'M-8 -22l-3 -4M10 -22l3 -4');
  glower(p, -4, 9, -11, 3);
  p.fill('dark', 'M-9 -5Q3 -2 14 -6Q12 2 3 2Q-6 2 -9 -5Z').fill('white', 'M-7 -5L-5 0L-3 -4ZM0 -4L2 1L4 -4ZM8 -5L9 0L12 -5Z');
}

/** One leathery wing of the bat, from the shoulder at (0, 0): three fingers with skin stretched between them. `up` raises it. */
function batWing(p, x, y, side, up) {
  p.at(x, y, 0, [side, 1], () => p.at(0, 0, up ? -0.5 : 0.3, 1, () => {
    p.fill('wineDark', 'M-3 -4Q8 -17 20 -17L36 -9Q32 -2 33 8Q27 3 22 5Q19 7 18 14Q13 7 8 8Q3 8 -2 7Z');
    p.fill('wine', 'M2 -3Q9 -12 19 -13Q17 -3 18 7Q12 2 3 4Z').line('wine', 2.2, 'M20 -16Q23 -6 22 2M21 -16Q29 -9 31.6 3');
    p.fill('bone', 'M17 -16L20 -24L23.4 -15.6Z'); // the claw at the bend
  }));
}

/** Nobusuma: a night bat as round as a ball, all ears and fangs. It comes in swarms. */
function bat(p, f) {
  p.at(-1, f ? 2 : -2, 0, 0.9, () => {
    batWing(p, -8, 0, -1, !f);
    batWing(p, 10, 0, 1, !f);
    p.line('ochreDark', 2.6, 'M-3 13L-5 18M-3 13L0 18M7 13L5 18M7 13L10 18'); // feet
    p.fill('wine', 'M-12 -8L-16 -29L-1 -16ZM6 -16L19 -30L17 -8Z').fill('rose', 'M-10 -12L-13 -23L-4 -15ZM9 -15L16.6 -24L15 -11Z');
    p.fill('wine', 'M-13 -3Q-13 -17 2 -17Q17 -17 17 -3Q17 14 2 14Q-13 14 -13 -3Z').fill('wineDark', 'M-13 -3Q-10 7 2 8Q13 8 17 -2Q17 14 2 14Q-13 14 -13 -3Z');
    p.fill('bone', 'M-5 9L-2 6L1 9L4 6L7 9L10 6Q10 14 2 14Q-4 14 -5 9Z'); // pale ruff
    glower(p, -2, 10, -6, 3.3);
    p.fill('dark', 'M-5 0Q4 2 13 0Q12 7 4 7Q-4 7 -5 0Z').fill('white', 'M-3.4 0.4L-1 6.6L1.4 1ZM6.6 1L9.2 6.6L11.4 0.4Z');
  });
}

/** The thief: a tanuki with a straw hat, a striped tail and somebody else's sack. */
function thief(p, f) {
  const s = f ? 5 : -5;
  p.fill('ochreDark', `M-10 6Q-24 ${-4 + s} -31 ${4 + s}Q-31 15 -20 15Q-13 14 -8 11Z`).line('dark', 3.4, `M-25 ${1 + s}l2 11M-18 ${1 + s * 0.6}l3 11`);
  p.line('ochreDark', 5, `M-4 11L${-5 - s} 20h4`).line('ochreDark', 5, `M6 11L${7 + s} 20h4`);
  p.fill('leaf', 'M-20 -16Q-27 -2 -16 6Q-4 9 -2 -4Q-3 -15 -10 -18Z').line('sash', 3.4, 'M-14 -17L2 -3').fill('gold', 'M-16 -8l3 -5l3 5l-3 5Z');
  p.fill('ochre', 'M-9 -5Q2 -11 12 -4Q17 6 11 14Q2 18 -8 13Q-13 4 -9 -5Z').fill('bone', 'M0 -3Q9 -4 12 3Q12 11 6 13Q-1 9 0 -3Z');
  p.fill('ochre', 'M-7 -19Q-5 -27 6 -26Q18 -25 19 -14Q17 -6 6 -5Q-7 -7 -7 -19Z').fill('dark', 'M-1 -17Q6 -21 18 -17L18 -11Q8 -9 0 -12Z');
  p.oval('white', 6, -14.5, 2.6).oval('white', 14, -14.5, 2.4).oval('dark', 7, -14.2, 1.3).oval('dark', 14.8, -14.2, 1.2).oval('dark', 19, -10, 2);
  p.fill('ochreDark', 'M-14 -21Q5 -40 24 -21Q5 -26 -14 -21Z').line('dark', 1.6, 'M-2 -27l3 4M10 -29l-1 5');
}

/** Gaki: a starving ghost, all belly and reaching arms. */
function gaki(p, f) {
  const s = f ? 5 : -3;
  p.line('ochreDark', 3.6, `M-3 14L${-6 - s} 25`).line('ochreDark', 3.6, `M5 14L${7 + s} 25`);
  p.line('ochre', 3.6, `M8 -5L20 ${-9 - s}L30 ${-5 - s}`).line('ochreDark', 1.8, `M30 ${-5 - s}l6 -4M30 ${-5 - s}l7 0M30 ${-5 - s}l5 4`);
  p.line('ochreDark', 3.6, `M-7 -4L-15 3L${-12 + s} 11`);
  p.fill('ochre', 'M-7 -8Q3 -12 9 -7Q19 3 13 13Q4 19 -8 14Q-14 4 -7 -8Z').line('ochreDark', 1.7, 'M-7 -4Q0 -2 8 -5M-9 0Q0 3 11 -1').oval('ochreDark', 6, 8, 1.6);
  p.fill('hideDark', 'M-10 11Q2 18 14 11L11 18Q2 21 -8 18Z');
  p.fill('ochre', 'M-10 -20Q-9 -35 4 -34Q17 -33 16 -21Q15 -9 5 -7Q-8 -9 -10 -20Z').line('hair', 2.2, 'M-8 -28Q-16 -26 -17 -16M-4 -33Q-14 -34 -20 -26M2 -35Q-4 -41 -12 -38');
  glower(p, 1, 11, -23, 2.7);
  p.fill('dark', `M-2 -16Q6 -18 14 -16Q14 ${-6 + (f ? 3 : 0)} 6 ${-6 + (f ? 3 : 0)}Q-2 -7 -2 -16Z`).fill('white', 'M0 -16L2 -12L4 -16ZM9 -16L10 -12L13 -16Z');
}

function skeleton(p, f) {
  const s = f ? 5 : -4;
  p.line('wood', 3, 'M-20 13L25 -9').fill('metal', 'M23 -12L34 -14L26 -5Z');
  p.line('bone', 4, `M-3 8L${-3 - s} 21`).line('bone', 4, `M3 8L${4 + s} 21`);
  p.fill('darkSoft', 'M-9 4H9L11 12H-11Z').line('vermilionDark', 1.8, 'M-9 7H10');
  p.line('bone', 3.6, 'M0 -8V6').line('bone', 3, 'M-8 -5Q0 -1 8 -5M-7 1Q0 5 7 1').line('bone', 3.4, 'M7 -6L13 -1L9 3');
  p.oval('bone', 1, -15, 10, 9).fill('bone', 'M-3 -9H8V-4H-3Z');
  p.oval('dark', 0, -14, 2.8, 3.2).oval('dark', 7, -14, 2.5, 3).oval('eye', 0.6, -14, 1.3).oval('eye', 7.4, -14, 1.2).line('dark', 1.2, 'M0 -7V-4M4 -7V-4');
  p.fill('dark', 'M-15 -18Q0 -36 16 -19Q0 -15 -15 -18Z').fill('clothLight', 'M-10 -20Q-2 -29 2 -29Q-2 -24 -4 -19Z');
}

/** Hannya: a jealous spirit in a horned mask who throws talismans. */
function hannya(p, f) {
  const w = f ? 4 : -3;
  p.fill('robe', `M-12 -8Q0 -13 11 -8Q17 8 15 20Q${12 + w} 30 ${6 + w} 27Q${2 + w} 36 ${-5 + w} 29Q${-14 + w} 35 ${-16 + w} 24Q-18 8 -12 -8Z`);
  p.line('robeLight', 1.8, `M-6 -4Q-9 12 ${-8 + w} 25M3 -4Q5 12 ${3 + w} 24`).line('vermilionDark', 5, 'M-13 5Q0 9 14 5');
  p.fill('robe', `M7 -7Q20 -7 27 ${-11 + w}L25 ${7 + w}Q15 8 7 3Z`).line('skin', 3, `M26 ${-6 + w}L32 ${-9 + w}`).fill('paper', `M30 ${-18 + w}h7v14h-7Z`).line('vermilion', 1.6, `M33.5 ${-16 + w}v9M31.5 ${-13 + w}h4`);
  p.fill('hair', `M-12 -20Q-13 -35 2 -35Q15 -33 14 -20L9 -9Q0 -5 -6 -7L${-14 + w} 6Q-16 -6 -12 -20Z`);
  p.fill('bone', 'M-5 -30Q-13 -39 -8 -48Q-5 -39 2 -32ZM9 -31Q17 -38 14 -48Q9 -40 4 -32Z');
  p.fill('white', 'M-7 -24Q-5 -33 4 -33Q14 -32 14 -23Q13 -11 5 -8Q-5 -11 -7 -24Z').fill('boneShade', 'M-7 -24Q-6 -13 5 -8Q-1 -16 -2 -27Z');
  p.line('dark', 2, 'M-3 -28L3 -25M12 -28L7 -25').oval('gold', 1.5, -22.5, 2.6, 2.2).oval('gold', 9.5, -22.5, 2.4, 2.2).oval('dark', 2, -22.5, 1.2).oval('dark', 10, -22.5, 1.2);
  p.fill('vermilionDark', 'M-2 -17Q5 -20 12 -17Q11 -11 5 -11Q-1 -11 -2 -17Z').fill('gold', 'M0 -17L1.5 -13L3 -17.5ZM7 -17.5L8.5 -13L10 -17Z');
}

/** Red and blue oni share a body; horns, weapon and colour differ. */
function oni(p, f, { skin, shade, horns, weapon }) {
  const s = f ? 3 : -3;
  p.at(20, 2, 0.5 + s * 0.04, 1, () => {
    if (weapon === 'kanabo') {
      p.fill('dark', 'M-4 15L-8 -27Q0 -35 8 -27L4 15Z').line('metal', 3.4, 'M-4 -23h0M4 -18h0M-4 -12h0M3 -6h0M-2 0h0');
    } else {
      p.line('wood', 4, 'M0 18V-20').fill('metal', 'M-3 -14Q-20 -18 -17 -34Q-11 -26 0 -26Q11 -26 17 -34Q20 -18 3 -14Z');
    }
  });
  p.line(skin, 12, `M-9 16L${-10 - s} 27`).line(skin, 12, `M9 16L${10 + s} 27`).line('white', 2, `M${-15 - s} 31h0M${-10 - s} 32h0M${8 + s} 32h0M${14 + s} 31h0`);
  p.fill(skin, 'M-23 -9Q0 -21 23 -9Q25 10 14 19Q0 24 -14 19Q-25 10 -23 -9Z').line(shade, 2.6, 'M-11 -1Q-5 4 0 0Q6 4 12 -1M0 0V11M-6 7h12');
  p.fill('ochre', 'M-16 12Q0 17 16 12L18 24Q9 21 5 27Q0 22 -5 27Q-10 21 -18 24Z').line('dark', 2.6, 'M-11 15l3 6M-2 17l2 6M8 15l-2 7');
  p.line(skin, 11, `M-20 -4Q-30 6 ${-25 + s} 15`).line(skin, 11, 'M20 -4Q30 2 21 10').oval(shade, 21, 11, 5.5);
  if (horns === 2) p.fill('bone', 'M-12 -27Q-19 -38 -12 -47Q-10 -36 -3 -30ZM12 -27Q20 -38 14 -47Q11 -36 4 -30Z').line('boneShade', 1.6, 'M-13 -36l5 -1M10 -36l5 1');
  else p.fill('bone', 'M-5 -29Q-6 -45 3 -52Q3 -40 8 -29Z').line('boneShade', 1.6, 'M-4 -36h8M-2 -42h5');
  p.fill('hair', 'M-16 -12Q-22 -20 -17 -27Q-14 -33 -8 -32L-3 -36L2 -33L8 -36L11 -31Q18 -30 18 -23Q21 -17 17 -12Z');
  p.oval(skin, 1, -18, 14.5, 12.5).fill(shade, 'M-13 -15Q-9 -5 2 -5Q12 -6 15 -14Q8 -9 1 -9Q-7 -9 -13 -15Z');
  glower(p, -5, 8, -20, 3.4);
  p.fill('dark', 'M-8 -12Q2 -15 12 -12Q10 -4 2 -4Q-6 -4 -8 -12Z').fill('white', 'M-7 -9L-5 -18L-1 -10ZM6 -10L10 -18L12 -9Z');
}
const redOni = (p, f) => oni(p, f, { skin: 'vermilion', shade: 'vermilionDark', horns: 2, weapon: 'kanabo' });
const blueOni = (p, f) => oni(p, f, { skin: 'indigo', shade: 'indigoDark', horns: 1, weapon: 'axe' });

/**
 * One wing of the crow tengu: five long feathers fanned out behind a short, light row.
 * It opens upward from the shoulder at (0, 0); `spread` turns it, and `side` -1 mirrors it.
 */
function crowWing(p, x, y, side, spread) {
  p.at(x, y, 0, [side, 1], () => p.at(0, 0, spread, 1, () => {
    for (let k = 4; k >= 0; k--) p.at(5 + k * 1.5, -2 - k * 0.6, -0.72 + (4 - k) * 0.3, [1 - Math.abs(k - 3) * 0.09, 1], () => p.fill('tealDark', 'M0 -4.6Q18 -8 33 -1.5Q18 6.4 0 4.6Z').line('teal', 2, 'M8 -0.6L26 -1'));
    for (let k = 2; k >= 0; k--) p.at(2 + k * 2, -1 - k * 1.4, -0.6 + (2 - k) * 0.5, 1, () => p.fill('teal', 'M-3 -4.6Q10 -7 18 -0.6Q10 5.6 -3 4.6Z'));
  }));
}

/** Karasu-tengu: a teal crow goblin in a red mask and a hermit's black cap, talons out for the dive. */
function karasu(p, f) {
  const flap = f ? 0.42 : -0.34, lift = f ? -1.5 : 1;
  p.at(0, lift, 0, 1, () => {
    crowWing(p, 8, -1, 1, flap);
    crowWing(p, -8, -1, -1, flap);
    p.fill('tealDark', 'M-5 11L-15 24L-7 21L-5 27L1 20L3 13Z'); // tail
    for (const [x, turn] of [[-1, 0.1], [8, -0.25]]) p.at(x, 14, turn, 1, () => p.line('gold', 3, 'M0 -1V6').line('gold', 2.2, 'M0 6L-4 10.5M0 6L0.6 11.5M0 6L5 9.6'));
    p.fill('teal', 'M-11 -6Q0 -12 12 -6Q15 7 9 14Q1 19 -7 14Q-14 6 -11 -6Z').fill('bone', 'M0 -5Q9 -6 11 1Q11 10 5 14.5Q-2 10 -2 3Z').line('boneShade', 1.6, 'M1 2Q5 4.5 10 2M1.4 7Q5 9.5 9.4 7');
    p.line('sash', 2.4, 'M-10 -5Q-2 2 -2 14').oval('white', -5.6, -1, 2.6).oval('white', -2.6, 6, 2.6); // a hermit's sash and its tufts
    p.fill('teal', 'M-12 -12L-20 -17L-13.4 -18L-18 -25L-9 -23Z').line('tealLight', 2.2, 'M-8 -23Q-4 -26.4 0 -26.6'); // ruff
    p.fill('teal', 'M-12 -15Q-12 -29 3 -29Q16 -28 16 -15Q15 -5 3 -5Q-11 -5 -12 -15Z').fill('tealDark', 'M-12 -14Q-10 -5 3 -5Q9 -5 12.6 -8Q-2 -8 -6 -20Q-11 -20 -12 -14Z');
    p.fill('vermilion', 'M-3 -21Q6 -26 15.6 -20Q17 -12 13 -9Q4 -7 -1 -11Z');
    p.fill('gold', 'M10 -18Q22 -20 29 -9.5Q28.4 -6 25.4 -5.6Q21 -11 11 -11Z').fill('ochreDark', 'M10.6 -12.6Q18 -12 22.4 -8.4Q16 -5.6 10 -8Z');
    glower(p, 1.6, 10.8, -17.4, 2.3);
    p.fill('dark', 'M-3.6 -28L-1.6 -36L7 -36.6L9.6 -28.6Q3 -31 -3.6 -28Z').line('sash', 1.6, 'M-5 -26.6Q3 -30.4 11 -27');
  });
}

/** Onibi: a cold flame with a face, and two small ones that follow it. */
function onibi(p, f) {
  const w = f ? 3 : -3;
  for (const [x, y] of [[-23, 6 + w], [24, 2 - w]]) p.fill('wispDark', `M${x} ${y - 13}Q${x + 9} ${y - 3} ${x + 5} ${y + 4}Q${x} ${y + 8} ${x - 5} ${y + 4}Q${x - 9} ${y - 3} ${x} ${y - 13}Z`).oval('wisp', x, y + 1, 3);
  p.fill('wispDark', `M${1 + w} -35Q3 -24 8 -21Q14 -25 ${13 + w} -34Q21 -17 18 -4Q17 14 0 16Q-17 14 -18 -3Q-18 -13 ${-13 + w} -24Q-9 -18 -7 -20Q-9 -28 ${1 + w} -35Z`);
  p.fill('wisp', `M${1 + w * 0.6} -21Q5 -12 11 -8Q13 9 0 11Q-13 9 -11 -6Q-6 -9 ${1 + w * 0.6} -21Z`).fill('white', 'M-1 -9Q7 -3 6 4Q2 9 -4 6Q-8 1 -1 -9Z');
  p.fill('dark', 'M-9 -5L-2 -2Q-3 4 -7 3Q-11 1 -9 -5ZM12 -5L5 -2Q6 4 10 3Q13 1 12 -5Z').fill('dark', 'M-3 6Q2 8 7 6Q5 12 2 12Q-2 11 -3 6Z');
}

/** Chochin-obake: an old paper lantern, split into a mouth. */
function chochin(p, f) {
  const s = f ? 4 : -2, y = f ? 1.5 : 0;
  p.line('dark', 2.4, 'M-1 -38Q-2 -31 0 -27').fill('dark', 'M-10 -29H11V-23H-10Z');
  p.fill('lantern', 'M-10 -24H11Q22 -18 22 -4L19 0H-18L-21 -4Q-21 -18 -10 -24Z').fill('lanternDark', 'M-10 -24Q-21 -18 -21 -4L-18 0H-10Q-14 -14 -5 -24Z');
  p.at(0, y, 0, 1, () => {
    p.fill('dark', 'M-18 0H19L17 12H-16Z').fill('lantern', 'M-17 7Q0 13 18 7Q20 14 10 21H-9Q-19 15 -17 7Z').fill('lanternDark', 'M-17 7Q-10 10 -7 10Q-10 16 -5 21H-9Q-19 15 -17 7Z').fill('dark', 'M-9 20H10V25H-9Z');
    p.fill('sash', `M-1 6Q7 5 11 9Q${17 + s} 16 ${13 + s} 27Q${10 + s} 33 ${6 + s} 28Q8 18 -2 13Z`).line('vermilionDark', 1.6, `M5 10Q${12 + s} 17 ${10 + s} 26`);
  });
  p.fill('white', 'M-15 0L-12 6L-8 0ZM10 0L13 6L16 0Z').line('lanternDark', 1.7, 'M-13 -19Q0 -15 14 -19M-19 -12Q0 -7 20 -12M-19 -5Q0 -1 20 -5');
  p.oval('white', 5, -11, 8.5, 7.5).oval('eye', 7, -10.5, 4.6).oval('dark', 8, -10.5, 2.3).oval('white', 9, -12, 1).line('dark', 3, 'M-5 -19Q4 -22 14 -17');
  p.line('sash', 2.4, `M0 25V31M${-3 - y} 36L0 31L${3 + y} 36`);
}

/** Kappa: a river imp with a beak, a shell and a dish of water on its head. */
function kappa(p, f) {
  const s = f ? 4 : -4;
  p.line('mossDark', 5.4, `M-4 11L${-6 - s} 21h6`).line('moss', 5.4, `M6 11L${7 + s} 21h6`);
  p.fill('umberDark', 'M-4 -11Q-23 -10 -22 6Q-19 18 -4 16Z').fill('umber', 'M-5 -8Q-17 -6 -17 5Q-15 13 -5 13Z').line('umberDark', 1.8, 'M-16 0L-5 -1M-16 7L-5 6M-11 -7V13');
  p.fill('moss', 'M-7 -6Q3 -11 12 -5Q17 6 11 14Q2 18 -6 14Q-11 4 -7 -6Z').fill('ochre', 'M0 -4Q9 -5 12 2Q12 11 6 14Q-1 10 0 -4Z').line('ochreDark', 1.6, 'M1 2H12M2 8H11');
  p.at(17, -6 + s * 0.5, 0, 1, () => p.line('moss', 5, 'M-7 6L1 1').oval('wispDark', 6, -4, 7).oval('wisp', 4, -6, 3));
  p.line('moss', 5, `M-6 -3L-13 ${5 + s}`);
  p.fill('hair', 'M-15 -19L-20 -13L-13 -13L-15 -6L-8 -10L18 -14L20 -20Z');
  p.fill('moss', 'M-12 -16Q-11 -27 3 -27Q17 -26 17 -16Q16 -5 4 -5Q-11 -6 -12 -16Z').fill('mossDark', 'M-12 -16Q-11 -6 4 -5Q-4 -10 -6 -22Z');
  p.fill('hair', 'M-14 -20Q-9 -29 3 -29Q16 -29 20 -20L14 -23L10 -19L6 -23L1 -19L-3 -23L-8 -18Z').oval('wispDark', 3, -28.5, 10, 3.6).oval('wisp', 4, -29.3, 7, 2);
  glower(p, 1, 12, -16, 2.6);
  p.fill('gold', 'M2 -12Q12 -16 24 -10Q17 -5 4 -6Z').line('ochreDark', 1.6, 'M4 -9Q13 -11 23 -10');
}

/** Kasa-obake: an old umbrella with one eye, one leg and a long tongue. */
function kasa(p, f) {
  const s = f ? 5 : 0;
  p.line('skin', 5.4, `M1 10L${f ? 5 : 1} ${17 - s * 0.6}L1 ${25 - s}`).line('dark', 3.2, `M-6 ${28 - s}H9M-3 ${31 - s}v0M6 ${31 - s}v0`);
  p.line('skin', 3.4, `M-12 0L-21 ${7 - s}M13 0L23 ${5 - s}`);
  p.fill('roseDark', 'M0 -39Q9 -25 24 4Q19 13 12 8Q7 15 1 9Q-6 15 -11 8Q-18 13 -23 4Q-9 -24 0 -39Z');
  p.fill('rose', 'M0 -36Q3 -14 1 9Q-6 15 -11 8Q-7 -14 0 -36ZM2 -33Q12 -16 24 4Q19 13 12 8Q11 -13 2 -33Z').line('dark', 1.6, 'M0 -37Q-9 -16 -11 8M1 -37Q3 -14 1 9M2 -36Q12 -14 12 8');
  p.line('bone', 2.6, 'M-15 -8Q0 -3 16 -8').line('dark', 3.4, 'M0 -45V-37');
  p.oval('white', 4, -13, 8.6, 7).oval('eye', 6, -12.6, 4.4).oval('dark', 7, -12.6, 2.2).oval('white', 8, -14, 0.9).line('dark', 3, 'M-6 -19Q4 -24 13 -18');
  p.fill('dark', 'M-6 -3Q4 1 15 -3Q12 6 4 6Q-4 5 -6 -3Z').fill('sash', `M1 1Q8 0 10 4Q${13 + s} 13 ${9 + s} 19Q${5 + s} 20 ${4 + s} 14Q6 8 1 4Z`);
}

const woman = (p) => {
  p.fill('hair', 'M-14 -2Q-17 -16 0 -17Q16 -16 16 -2Q18 10 12 16L9 6L-8 7L-13 17Q-18 8 -14 -2Z').oval('hair', -3, -18, 8, 5).line('gold', 2.2, 'M-13 -22L8 -16');
  p.fill('white', 'M-6 -7Q5 -12 14 -5Q14 7 5 11Q-6 7 -6 -7Z').fill('hair', 'M-7 -8Q4 -14 15 -6Q9 -6 7 -8Q0 -5 -7 0Z');
  p.fill('dark', 'M-3 -2L3 0L-2 2ZM13 -2L8 0L12 2Z').oval('eye', 0, 0, 1.3).oval('eye', 10.6, 0, 1.2).fill('vermilionDark', 'M0 4Q6 2 11 4Q9 10 5 10Q1 9 0 4Z').fill('white', 'M2 4L3.4 7L5 4ZM7 4L8.4 7L9.6 4Z');
};
/** Rokurokubi: a woman in a rose kimono whose neck stretches. The third frame has let go of its head. */
function rokuro(p, f) {
  const s = f === 1 ? 3 : -3;
  p.fill('rose', `M-11 -7Q0 -12 11 -7L${15 + s} 24Q0 29 ${-15 + s} 24Z`).fill('roseDark', `M-11 -7L${-15 + s} 24Q-9 27 -5 27Q-8 8 -5 -10Z`).line('bone', 3, 'M-5 -10L3 2L8 -9').line('dark', 6, 'M-11 6Q0 9 12 6').line('gold', 2, 'M-11 6Q0 9 12 6');
  p.line('rose', 9, `M9 -3L20 ${4 + s}`).line('skin', 3.4, `M22 ${5 + s}l6 -1`).line('roseDark', 9, `M-9 -3L-16 ${8 + s}`).oval('bone', 8, 17, 2.4).oval('bone', -1, 20, 2).oval('bone', 5, 24, 1.6);
  if (f === 2) p.line('skin', 6, 'M1 -9L4 -16');
  else p.line('skin', 6, `M1 -9Q-5 -17 2 -22Q8 -26 3 -31`).at(3, -38, s * 0.03, 1, woman);
}

/** Ushi-oni: an ox's head on the body of a spider. */
function ushioni(p, f) {
  const s = f ? 4 : -4;
  for (const side of [-1, 1]) for (const [k, x, y, tx, ty] of [[0, 22, -6, 48, 4], [1, 18, 6, 40, 27], [2, 9, 12, 22, 34]]) {
    const l = (k % 2 ? s : -s) * side;
    p.line('umberDark', 7, `M${side * x} ${y}Q${side * (tx - 2)} ${y - 26 + k * 9} ${side * tx} ${ty + l}`).line('bone', 3.4, `M${side * tx} ${ty + l}l${side * -1} 7`);
  }
  p.fill('umber', 'M-30 -4Q-30 -29 0 -30Q30 -29 30 -4Q28 19 0 21Q-28 19 -30 -4Z').fill('umberDark', 'M-30 -4Q-28 19 0 21Q-14 12 -17 -5Q-18 -22 -6 -30Q-29 -27 -30 -4Z');
  p.line('gold', 3.4, 'M8 -27L14 -20M18 -23L22 -15M26 -14L27 -5');
  p.at(6, 2 + s * 0.3, 0, 1, () => {
    p.fill('bone', 'M-14 -18Q-34 -20 -33 -43Q-26 -30 -10 -28ZM18 -18Q38 -20 38 -43Q30 -30 14 -28Z').line('boneShade', 1.8, 'M-27 -29l5 -4M31 -29l-5 -4');
    p.fill('umberDark', 'M-14 -12L-29 -11L-15 -3ZM18 -12L33 -11L19 -3Z');
    p.fill('umber', 'M-16 -14Q-14 -29 2 -29Q19 -29 20 -14Q20 -2 15 6Q17 18 2 19Q-12 18 -11 6Q-16 -2 -16 -14Z').fill('hair', 'M-12 -22Q-6 -34 2 -30Q11 -35 16 -22L10 -25L6 -18L2 -25L-3 -18L-6 -25Z');
    glower(p, -6, 11, -10, 3.8);
    p.fill('bone', 'M-10 3Q2 -3 15 3Q18 14 10 17H-5Q-13 14 -10 3Z').oval('dark', -3, 6, 2.2, 2.8).oval('dark', 8, 6, 2.2, 2.8).line('gold', 2.6, 'M-1 10Q2.5 17 6 10').line('dark', 2, 'M-6 15Q2 12 11 15').fill('white', 'M-8 14L-9 5L-4 13ZM13 14L14 5L9 13Z');
  });
}

// ---- Bosses ---------------------------------------------------------------

function tengu(p, f) {
  const lift = f ? 14 : 0;
  for (const side of [-1, 1]) p.at(0, 0, 0, [side, 1], () => {
    p.fill('dark', `M10 -14Q42 ${-52 + lift} 84 ${-38 + lift * 2}Q74 ${-22 + lift} 78 ${-10 + lift}Q64 ${-12 + lift} 62 2Q48 -4 44 12Q30 4 14 12Z`);
    p.line('darkSoft', 4, `M20 -12Q46 ${-40 + lift} 72 ${-32 + lift * 1.7}M22 -4Q44 ${-22 + lift} 64 ${-16 + lift}M22 3Q36 -8 50 -2`);
  });
  p.line('wood', 5, 'M-14 40V52M14 40V52').line('wood', 6, 'M-22 48H-6M6 48H22');
  p.fill('white', 'M-26 -10Q0 -22 26 -10L34 42Q0 52 -34 42Z').fill('furShade', 'M-26 -10L-34 42Q-22 47 -14 46Q-20 14 -14 -14Z');
  p.fill('clothLight', 'M-30 18Q0 28 30 18L33 34Q0 46 -33 34Z').line('sash', 6, 'M-28 16Q0 26 28 16');
  p.oval('gold', -9, 0, 5).oval('gold', 9, 0, 5).oval('gold', -9, 11, 5).oval('gold', 9, 11, 5);
  p.line('white', 14, 'M24 -6Q42 6 38 20').line('wood', 4, 'M38 34V16').fill('leaf', 'M38 18Q22 8 26 -8Q30 0 33 -12Q38 -4 42 -14Q44 -2 51 -8Q54 8 38 18Z');
  p.oval('white', 0, -32, 26, 20).oval('vermilion', 2, -30, 20, 20);
  p.line('white', 7, 'M-10 -42L0 -38M18 -42L10 -38').oval('eye', -3, -32, 5, 4).oval('eye', 13, -32, 5, 4).oval('dark', -1, -32, 2.2).oval('dark', 15, -32, 2.2);
  p.fill('vermilionDark', 'M4 -31Q26 -34 46 -27Q50 -22 44 -21Q22 -20 5 -22Z').fill('vermilion', 'M4 -31Q26 -34 46 -27Q24 -28 5 -26Z');
  p.fill('white', 'M-12 -18Q4 -12 20 -18Q16 4 6 8Q-6 2 -12 -18Z').fill('dark', 'M-8 -52L10 -54L14 -44L-10 -43Z').oval('sash', 2, -55, 4);
}

function gasha(p, f) {
  const jaw = f ? 9 : 2;
  for (const side of [-1, 1]) p.at(side * 58, 36 - (f ? 4 : 0) * side, 0, [side, 1], () => {
    p.line('bone', 8, 'M-14 -30Q8 -30 4 -4').oval('bone', 2, 6, 14, 11).line('bone', 6, 'M-6 12L-12 26M1 15L-1 30M8 13L11 27M14 6L21 16').line('dark', 2, 'M-4 4v6M2 5v7M8 4v6');
  });
  p.line('bone', 9, 'M0 30V56').line('bone', 7, 'M-26 40Q0 52 26 40M-20 54Q0 64 20 54');
  p.fill('bone', `M-28 ${16 + jaw}Q0 ${26 + jaw} 28 ${16 + jaw}L22 ${36 + jaw}Q0 ${46 + jaw} -22 ${36 + jaw}Z`).line('dark', 2.4, `M-14 ${20 + jaw}v8M-5 ${22 + jaw}v8M5 ${22 + jaw}v8M14 ${20 + jaw}v8`);
  p.fill('dark', `M-26 10H26V${20 + jaw}H-26Z`);
  p.fill('bone', 'M-46 -20Q-46 -64 0 -64Q46 -64 46 -20Q46 2 32 8L28 20Q0 26 -28 20L-32 8Q-46 2 -46 -20Z').fill('boneShade', 'M-46 -20Q-46 -64 0 -64Q-30 -54 -32 -18Q-32 -2 -28 10L-32 8Q-46 2 -46 -20Z');
  p.line('dark', 2.6, 'M-16 14v8M-6 16v8M5 16v8M15 14v8').line('dark', 2.4, 'M14 -62L8 -48L18 -42L12 -34');
  p.oval('dark', -18, -16, 13, 14).oval('dark', 20, -16, 13, 14).fill('dark', 'M-4 4L1 -6L6 4Z');
  p.oval('eye', -15, -15, 5.5).oval('eye', 23, -15, 5.5).oval('glare', -14, -16, 2).oval('glare', 24, -16, 2);
}

function kyubi(p, f) {
  for (let k = 0; k < 9; k++) {
    const a = -2.95 + k * 0.29 + (f ? 0.05 : -0.05) * (k % 2 ? 1 : -1);
    p.at(-22, 14, a, k % 2 ? 1 : 0.92, () => {
      p.fill('fur', 'M0 -5Q34 -22 66 -8Q84 0 92 -10Q88 14 62 14Q30 16 0 6Z').fill('vermilion', 'M66 -8Q84 0 92 -10Q88 14 62 14Q74 4 66 -8Z').line('furShade', 2.6, 'M12 3Q36 6 56 4');
    });
  }
  const s = f ? 5 : -5;
  p.line('furShade', 9, `M-20 24L${-24 - s} 46M22 24L${26 - s} 46`).line('fur', 10, `M-12 24L${-12 + s} 48M30 22L${36 + s} 46`);
  p.fill('fur', 'M-34 8Q-20 -14 16 -8Q40 -4 38 18Q24 34 -14 32Q-36 28 -34 8Z').fill('furShade', 'M-32 18Q-6 30 34 22Q20 36 -14 32Q-30 28 -32 18Z');
  p.fill('fur', 'M16 -12L22 -56L38 -36Q50 -38 58 -32L72 -50L70 -18Q74 -4 88 4Q84 14 66 12Q44 22 28 10Q14 2 16 -12Z');
  p.fill('vermilion', 'M23 -44L34 -32L24 -24ZM69 -42L62 -30L68 -24Z').line('vermilion', 3.4, 'M34 -14Q42 -20 48 -14M36 0L46 4M38 7L47 8M60 -16Q65 -20 68 -14').oval('dark', 86, 4, 3.6);
  p.fill('gold', 'M36 -9Q43 -14 49 -7Q42 -5 36 -9Z').oval('dark', 44, -9, 1.8, 2.6).fill('gold', 'M60 -9Q66 -13 69 -8Q65 -5 60 -9Z').oval('dark', 65, -9, 1.6, 2.4).oval('vermilion', 52, -26, 4);
  p.line('sash', 6, 'M20 6Q34 20 54 14').oval('gold', 38, 17, 6).line('dark', 1.6, 'M34 18h8');
}

/** Shuten-doji, king of the oni: five horns, too many eyes, a sake gourd and a great iron club. */
function king(p, f) {
  const s = f ? 4 : -4, y = f ? 1 : -1;
  p.at(66, 0, 0.32 + s * 0.012, 1, () => {
    p.fill('dark', 'M-8 62L-15 -62Q0 -82 15 -62L8 62Z').line('metal', 3, 'M-13 -44H13M-11 -20H11');
    for (const [x, h] of [[-9, -56], [8, -52], [-8, -34], [8, -30], [-6, -10], [7, -8]]) p.oval('metal', x, h, 3.6);
    p.line('vermilion', 6, 'M-6 34L7 42M-7 46L7 54');
  });
  p.line('vermilion', 25, `M-24 58L${-28 - s} 86`).line('vermilion', 25, `M24 58L${28 + s} 86`).line('white', 4, `M${-40 - s} 96h0M${-31 - s} 98h0M${26 + s} 98h0M${37 + s} 97h0`);
  p.fill('robe', 'M-54 -18Q0 -44 54 -18L62 66Q46 60 40 74Q24 64 14 80Q0 66 -14 80Q-24 64 -40 74Q-46 60 -62 66Z').line('robeLight', 3, 'M-42 0Q-50 34 -48 60M42 0Q50 34 48 60M-26 44Q-30 60 -26 70M26 44Q30 60 26 70');
  p.fill('vermilion', 'M-26 -28Q0 -36 26 -28Q24 14 0 40Q-24 14 -26 -28Z').line('vermilionDark', 4, 'M-18 -8Q-8 2 0 -5Q8 2 18 -8M0 -5V26M-10 12h20');
  p.line('gold', 11, 'M-46 40Q0 56 46 40').line('dark', 2.4, 'M-32 40v10M-16 44v10M0 46v10M16 44v10M32 40v10');
  p.line('vermilion', 21, `M-50 -12Q-76 10 ${-62 + s} 38`).line('vermilion', 21, 'M50 -12Q74 0 60 26').oval('vermilionDark', 60, 28, 12, 11);
  p.fill('ochre', `M${-68 + s} 36q-15 6 -12 19q-14 5 -10 21q6 16 25 13q18 -4 16 -20q-2 -10 -10 -13q2 -14 -9 -20Z`).line('sash', 5, `M${-80 + s} 57q10 4 20 0`);
  for (let k = 0; k < 9; k++) p.oval(k % 2 ? 'dark' : 'boneShade', -38 + k * 9.5, -14 + Math.sin((k / 8) * Math.PI) * 21, 5.6);
  p.at(0, y, 0, 1, () => {
    p.fill('hair', 'M-30 -14L-60 -14L-48 -34L-72 -48L-48 -58L-54 -84L-26 -74L-10 -92L2 -76L16 -92L28 -74L55 -84L50 -58L73 -46L49 -34L60 -12L32 -14Z');
    p.line('darkSoft', 3, 'M-36 -42L-56 -46M-34 -60L-46 -74M38 -42L58 -46M36 -60L48 -74');
    p.fill('bone', 'M-24 -66Q-42 -84 -34 -108Q-28 -88 -12 -72ZM24 -66Q44 -84 36 -108Q28 -88 12 -72Z').fill('bone', 'M-7 -72Q-8 -98 1 -110Q8 -96 8 -72Z').fill('boneShade', 'M-31 -54Q-46 -58 -50 -72Q-36 -68 -26 -62ZM31 -54Q46 -58 50 -72Q36 -68 26 -62Z');
    p.fill('vermilion', 'M-34 -48Q-32 -74 0 -74Q34 -74 35 -48Q36 -14 1 -8Q-33 -14 -34 -48Z').fill('vermilionDark', 'M-34 -44Q-28 -14 1 -8Q28 -14 35 -44Q26 -28 1 -26Q-24 -28 -34 -44Z');
    glower(p, -14, 16, -48, 7);
    for (const [x, h] of [[-23, -60], [-9, -64], [11, -64], [25, -60], [1, -57]]) p.oval('dark', x, h, 3.6, 3).oval('eye', x, h, 2.4, 1.9);
    p.fill('vermilionDark', 'M-5 -40L1 -47L8 -40L5 -35H-2Z');
    p.fill('dark', `M-23 -32Q1 -39 25 -32Q22 ${-10 + s} 1 ${-9 + s}Q-20 ${-10 + s} -23 -32Z`).fill('white', 'M-22 -26L-19 -48L-10 -31ZM13 -31L22 -48L24 -26Z').fill('white', 'M-8 -34L-5 -26L-1 -34ZM3 -34L7 -26L10 -34Z').line('hair', 5, 'M-13 -8L-9 6L-2 -5L3 10L8 -5L14 4L15 -9');
  });
}

// ---- Pickups, shots, scenery ----------------------------------------------

const gem = (p) => p.fill(TINT, 'M0 -11L8 -3L5 9L-5 9L-8 -3Z').fill(HOT, 'M0 -9L-5 -3L-2 5Z').line(INK, 1.2, 'M-7 -3H7M0 -10L2 8');
const heal = (p) => p.fill('white', 'M0 -13Q6 -13 14 6Q14 11 8 11H-8Q-14 11 -14 6Q-6 -13 0 -13Z').fill('dark', 'M-6 1H6V11H-6Z').line('furShade', 1.6, 'M-3 -6h0M4 -4h0M-8 4h0');
const scroll = (p) => p.at(0, 0, -0.35, 1, () => p.fill('paper', 'M-13 -7H13V7H-13Z').line('sash', 4, 'M0 -7V7').fill('gold', 'M-17 -9H-12V9H-17ZM12 -9H17V9H12Z'));

const talisman = (p) => p.fill(HOT, 'M-7 -12H7V12H-7Z').line(TINT, 2.4, 'M0 -9V9M-4 -5H4M-4 0H4M-3 7L3 4').line(TINT, 1.4, 'M-7 -12H7V12H-7Z');
const feather = (p) => p.fill(TINT, 'M-16 0Q-4 -8 16 0Q-4 8 -16 0Z').line(HOT, 2, 'M-12 0H10');
const boneShot = (p) => p.line(TINT, 7, 'M-10 0H10').oval(TINT, -11, -4, 4.5).oval(TINT, -11, 4, 4.5).oval(TINT, 11, -4, 4.5).oval(TINT, 11, 4, 4.5).line(HOT, 2.4, 'M-9 -1H9');
const hellfire = (p) => p.fill(TINT, 'M14 0Q12 11 0 11Q-10 10 -22 0Q-14 1 -12 -4Q-16 -8 -18 -13Q-6 -12 0 -11Q12 -11 14 0Z').oval(HOT, 3, 0, 7, 6);

const needle = (p) => p.fill(TINT, 'M16 0L-10 -3.4L-14 0L-10 3.4Z').line(HOT, 1.6, 'M-9 0H10');
const wispShot = (p) => p.fill(TINT, 'M13 0Q12 10 1 10Q-9 9 -22 2Q-15 1 -13 -3Q-19 -5 -21 -10Q-8 -8 0 -10Q12 -10 13 0Z').fill(HOT, 'M9 0Q8 6 1 6Q-5 5 -11 1Q-6 -1 -5 -4Q8 -7 9 0Z');
/** Strips: a warning on the ground, and a neck. */
const lane = (p) => p.fill(TINT, 'M-20 -14H20V14H-20Z');
const neckStrip = (p) => p.fill(INK, 'M-20 -7H20V7H-20Z').fill(TINT, 'M-20 -5H20V5H-20Z').fill(HOT, 'M-20 -4H20V0H-20Z');

/** Scenery. */
const pine = (p) => {
  p.line('wood', 8, 'M0 44Q-6 20 4 0Q8 -14 0 -30');
  for (const [x, y, w] of [[-16, 14, 26], [18, 0, 28], [-14, -16, 24], [4, -36, 30]]) {
    p.fill('leafDark', `M${x - w} ${y + 8}Q${x - w} ${y - 6} ${x} ${y - 12}Q${x + w} ${y - 6} ${x + w} ${y + 8}Q${x} ${y + 14} ${x - w} ${y + 8}Z`);
    p.fill('leaf', `M${x - w + 6} ${y + 2}Q${x - 8} ${y - 12} ${x + w - 6} ${y}Q${x} ${y - 1} ${x - w + 6} ${y + 2}Z`);
  }
};
const toro = (p) => p.fill('stoneDark', 'M-14 34H14V27H-14Z').fill('stone', 'M-5 27H5V4H-5Z').fill('stoneDark', 'M-14 4H14V-1H-14Z').fill('stone', 'M-10 -1H10V-17H-10Z').fill('gold', 'M-5 -3H5V-14H-5Z').fill('stoneDark', 'M-20 -15Q0 -21 20 -15Q8 -24 5 -31H-5Q-8 -24 -20 -15Z').oval('stone', 0, -33, 4, 5);
const deadTree = (p) => {
  p.line('dark', 11, 'M2 58Q-6 30 4 8').line('dark', 7.5, 'M4 10Q14 -10 4 -32').line('dark', 5, 'M3 14Q-18 4 -26 -18M8 -8Q26 -12 34 -32').line('dark', 3, 'M4 -30Q-4 -46 -16 -52M4 -30Q12 -42 10 -56M-24 -12Q-38 -14 -44 -28M-26 -18Q-26 -32 -34 -40M32 -28Q44 -30 50 -44M32 -30Q30 -42 36 -52');
  p.line('leafDark', 2, 'M0 50Q-5 32 3 14').line('dark', 4, 'M-2 56Q-14 56 -20 60M4 56Q16 56 22 60');
};
const rock = (p) => p.fill('stoneDark', 'M-30 14Q-32 -14 -10 -22Q14 -28 28 -6Q34 12 24 17H-24Z').fill('stone', 'M-24 -2Q-18 -18 -6 -20Q10 -22 18 -10Q2 -12 -6 -2Q-16 -8 -24 -2Z')
  .line('bone', 5, 'M-31 4Q0 14 31 2').line('boneShade', 1.4, 'M-24 4l3 5M-14 6l3 5M-3 7l3 5M8 6l3 5M19 3l3 5').fill('white', 'M-13 9l7 1l-3 6l5 1l-6 7l1 -6l-5 -1ZM10 9l7 -1l-3 6l5 0l-5 8l0 -7l-5 0Z');
const skulls = (p) => {
  for (const [x, y, r] of [[-15, 8, 9], [13, 9, 9.5], [-1, -3, 10]]) {
    p.oval('bone', x, y, r, r * 0.86).fill('bone', `M${x - r * 0.5} ${y + r * 0.5}h${r}v${r * 0.55}h${-r}Z`).oval('dark', x - r * 0.35, y, r * 0.26, r * 0.3).oval('dark', x + r * 0.4, y, r * 0.26, r * 0.3);
  }
};
const zigzag = (x, y) => `M${x - 5} ${y}h9l-3 9h7l-5 9h6l-11 15l3 -12h-7l4 -9h-6Z`;

/** Frame 0 is a shrine gate; frame 1 has turned into a gate for demons. Feet at y = 92. */
function torii(p, f) {
  const cursed = f === 1;
  const wood = cursed ? 'darkSoft' : 'vermilion', shade = cursed ? 'dark' : 'vermilionDark';
  for (const side of [-1, 1]) p.at(0, 0, 0, [side, 1], () => {
    p.fill(wood, 'M50 92L45 -62H58L66 92Z').fill(shade, 'M60 92L54 -62H58L66 92Z').fill('dark', 'M47 92V74H69V92Z').fill('stoneDark', 'M42 95V88H74V95Z');
  });
  p.fill(shade, 'M-82 -20H82V-34H-82Z').fill(wood, 'M-82 -25H82V-34H-82Z').fill(shade, 'M-51 -34h-14v-5h14ZM51 -34h14v-5h-14Z');
  p.fill(wood, 'M-98 -66Q0 -52 98 -66L93 -50Q0 -38 -93 -50Z').fill('dark', 'M-107 -84Q-50 -70 0 -70Q50 -70 107 -84L100 -65Q0 -51 -100 -65Z').line('darkSoft', 2, 'M-94 -76Q0 -60 94 -76');
  p.fill('dark', 'M-12 -56H12V-15H-12Z').line('gold', 2, 'M-9 -53H9V-18H-9Z').line(cursed ? 'eye' : 'gold', 2.4, 'M0 -49v5M-5 -44h10v8h-10ZM-5 -40h10M-3 -36l-3 11M3 -36v9q0 2 5 1M4 -32l4 -3');
  if (cursed) {
    for (const [x, y, t] of [[-55, -4, 0.1], [-58, 34, -0.14], [55, 6, -0.12], [59, 44, 0.12], [-34, -14, 0.16], [36, -12, -0.1]]) {
      p.at(x, y, t, 1, () => p.fill('paper', 'M-7 -13H7V13H-7Z').line('vermilion', 2, 'M0 -10V9M-4 -6H4M-4 -1H4M-3 7L4 4'));
    }
    for (const x of [-72, -30, 30, 72]) p.oval('dark', x, -27, 6, 4.6).oval('eye', x, -27, 4.4, 3).oval('glare', x + 1, -27, 1.4);
    p.line('boneShade', 6, 'M-48 -14Q-40 6 -44 24M48 -14Q42 0 46 14');
  } else {
    p.line('bone', 8, 'M-47 -12Q0 8 47 -12').line('boneShade', 1.8, 'M-38 -11l4 7M-26 -7l4 7M-13 -4l4 7M0 -3l4 7M13 -4l4 7M26 -7l4 7M38 -11l3 6');
    for (const x of [-26, 0, 26]) p.fill('white', zigzag(x, x ? 1 : 4));
  }
}
const grass = (p) => p.line('leafDark', 2.4, 'M-6 8Q-8 0 -13 -4M0 8Q0 -3 -2 -9M5 8Q7 0 12 -5');

// ---- Attacks --------------------------------------------------------------

const flame = (p) => p.fill(TINT, 'M18 0Q17 14 2 14Q-10 13 -30 3Q-20 2 -18 -2Q-26 -7 -28 -12Q-14 -10 -8 -13Q16 -16 18 0Z').fill(HOT, 'M12 0Q11 8 2 8Q-6 7 -15 1Q-8 0 -7 -4Q10 -10 12 0Z');
const blade = (p) => p.fill(TINT, 'M-10 -26Q22 -16 22 0Q22 16 -10 26Q8 12 8 0Q8 -12 -10 -26Z').fill(HOT, 'M2 -17Q19 -10 19 0Q19 10 2 17Q12 8 12 0Q12 -8 2 -17Z');

/** A cresting wave with clawed foam, rolling right; 100 units across. */
const wave = (p) => {
  p.fill(TINT, 'M-26 -50Q6 -44 14 -30Q22 -16 22 0Q22 16 14 30Q6 44 -26 50Q-8 30 -8 0Q-8 -30 -26 -50Z');
  p.line(INK, 1.6, 'M-16 -40Q4 -26 6 0Q4 26 -16 40M-20 -45Q-2 -28 -1 0Q-2 28 -20 45');
  p.fill(HOT, 'M-10 -46Q12 -38 19 -26Q27 -14 27 0Q27 14 19 26Q12 38 -10 46Q8 34 13 24Q18 12 18 0Q18 -12 13 -24Q8 -34 -10 -46Z');
  for (let k = -4; k <= 4; k++) {
    const y = k * 9.6, x = 25 - Math.abs(k) ** 1.7 * 1.9;
    p.fill(HOT, `M${x - 6} ${y - 5}Q${x + 7} ${y - 7} ${x + 9} ${y + 1}Q${x + 4} ${y - 1} ${x + 3} ${y + 3}Q${x + 1} ${y + 5} ${x - 6} ${y + 5}Z`);
  }
};
const boulder = (p) => p.fill(TINT, 'M-14 4Q-16 -10 -4 -14Q10 -16 15 -4Q17 10 5 14Q-10 16 -14 4Z').fill(HOT, 'M-9 -4Q-7 -11 2 -11Q0 -7 -3 -6Q-7 -4 -9 -4Z').line(INK, 1.8, 'M3 -6L6 1L1 6M6 1L13 2');
const puff = (p) => p.fill(TINT, lumpy(24, 8, 0.22)).fill(HOT, 'M-17 -7Q-12 -19 2 -18Q-7 -13 -9 -5Q-14 -9 -17 -7Z').line(INK, 1.5, 'M8 10Q15 8 16 1M-6 15Q1 17 5 13');
const blast = (p) => p.fill(TINT, star(11, 32, 21)).fill(HOT, star(9, 22, 13, 0.3)).oval(TINT, 0, 0, 7);
const shard = (p) => p.fill(TINT, 'M22 0L2 8L-18 3L-14 0L-18 -4L2 -8Z').fill(HOT, 'M20 0L2 -6L-10 -2Z').line(INK, 1.2, 'M-12 0H18');
/** A war drum, a paper blast tag and an hourglass: things to pick up. */
const warDrum = (p) => p.fill('sash', 'M-13 -8Q0 -13 13 -8V8Q0 13 -13 8Z').fill('paper', 'M-13 -8Q0 -14 13 -8Q0 -3 -13 -8Z').line('dark', 2, 'M-3 -9a3 1.4 0 1 0 6 0').line('gold', 2.4, 'M-12 -2h0M-5 1h0M4 1h0M12 -2h0M-12 5h0M-4 8h0M5 8h0M12 5h0');
const blastTag = (p) => p.at(0, 0, 0.16, 1, () => p.fill('paper', 'M-8 -15H8V15H-8Z').line('sash', 2.4, 'M-5 -11H5M0 -11V-2M-5 1L5 9M5 1L-5 9').fill('eye', 'M5 -17Q13 -21 10 -13L6 -11Z'));
const hourglass = (p) => p.fill('gold', 'M-10 -15H10V-11H-10ZM-10 11H10V15H-10Z').fill('paper', 'M-8 -11H8Q8 -4 1.5 0Q8 4 8 11H-8Q-8 4 -1.5 0Q-8 -4 -8 -11Z').fill('ochre', 'M-5 -7H5Q3 -3 0 -1Q-3 -3 -5 -7ZM-7 10Q-3 5 0 5Q4 5 7 10Z');
/** What captains leave: a horseshoe magnet, and an oni mask won in battle. A boss's mask wears a crown. */
const magnet = (p) => p.at(0, 0, -0.5, 1, () => p.line('sash', 9, 'M-9 11V-2A9 9 0 0 1 9 -2V11').line('white', 9, 'M-9 9V12M9 9V12').line('dark', 1.6, 'M-13.5 6.6H-4.5M4.5 6.6H13.5').line('glare', 2, 'M-8 -6Q-6 -11 0 -12'));
const trophyMask = (p) => p.fill('bone', 'M-12 -10Q-22 -16 -18 -30Q-12 -20 -2 -14ZM12 -10Q22 -16 18 -30Q12 -20 2 -14Z').fill('gold', 'M-17 -6Q-16 -17 0 -17Q16 -17 17 -6Q18 12 0 20Q-18 12 -17 -6Z').fill('ochreDark', 'M-17 2Q-12 16 0 20Q12 16 17 2Q10 11 0 11Q-10 11 -17 2Z')
  .fill('dark', 'M-13 -5L-3 -1Q-5 4 -11 1ZM13 -5L3 -1Q5 4 11 1ZM-8 8H8L5 13H-5Z').fill('white', 'M-8 7L-6 13L-3 8ZM8 7L6 13L3 8Z').line('dark', 2.4, 'M-14 -9L-3 -5M14 -9L3 -5');
const greatMask = (p) => { trophyMask(p); p.fill('sash', 'M-11 -15L-13 -28L-5 -21L0 -32L5 -21L13 -28L11 -15Q0 -20 -11 -15Z').oval('glare', 0, -21, 2.4); };
/** The fox companion, running. */
const foxSpirit = (p) => p.fill(TINT, 'M-12 0Q-28 -14 -40 -8Q-34 -3 -36 5Q-24 9 -13 5Z').fill(HOT, 'M-40 -8Q-34 -9 -30 -6L-34 0Q-37 3 -36 5Q-46 2 -40 -8Z')
  .fill(TINT, 'M-15 -3Q0 -10 14 -8L18 -20L23 -12L30 -19L30 -8L42 -2Q36 5 25 5L16 7L26 17H19L8 8H-6L-16 17H-23L-15 6Z').fill(HOT, 'M27 0L41 -2Q36 5 26 4Z').oval(INK, 29, -5, 1.8);

const roots = (p) => {
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + 0.2, r = k % 2 ? 17 : 8;
    p.at(Math.cos(a) * r, Math.sin(a) * r * 0.75 + 4, (Math.cos(a) * r) / 45, k % 2 ? 1 : 1.25, () =>
      p.fill(TINT, 'M-5 6Q-4 -8 2 -22Q3 -8 6 6Z').line(HOT, 1.6, 'M-1 2Q-1 -7 2 -15').line(INK, 1.3, 'M-3 -2l4 1'));
  }
};
/** The sacred tree: a twisted trunk under heavy clouds of leaves, with a rope around it. The foot is at the bottom. */
const tree = (p) => {
  p.fill(INK, 'M-34 56Q-14 48 -13 24Q-15 4 -30 -12L-22 -17Q-8 -6 -2 6Q4 -10 20 -20L27 -13Q14 0 13 20Q14 46 36 56Q18 52 8 57Q0 50 -8 57Q-18 52 -34 56Z');
  p.fill(TINT, 'M-20 52Q-8 44 -8 24Q-9 8 -20 -8Q-4 0 0 14Q4 0 16 -10Q9 4 8 22Q8 44 22 52Q8 48 1 51Q-8 48 -20 52Z');
  p.line(HOT, 4, 'M-12 26Q0 33 13 25').fill(HOT, 'M-6 30L-9 40L-4 38L-3 31ZM5 30L4 40L9 37L8 29Z');
  // Layers of leaves like clouds, the lowest first, each a little lighter on top.
  for (const [x, y, w, h] of [[-37, -16, 1.15, 0.62], [38, -22, 1.2, 0.62], [-20, -36, 1.3, 0.68], [22, -46, 1.2, 0.66], [-2, -62, 1.05, 0.62]]) {
    p.at(x, y, 0, [w, h], () => p.fill(INK, lumpy(26, 9, 0.16, x)).fill(TINT, lumpy(23, 9, 0.16, x)).line(HOT, 2.4, 'M-15 -8Q-8 -16 2 -15').line(INK, 1.8, 'M-12 9Q-4 14 3 10M7 8Q12 7 14 3'));
  }
};
const orb = (p) => p.oval(TINT, 0, 0, 16).fill(HOT, 'M-10 -4Q-8 -12 2 -12Q-6 -8 -5 1Z').line(INK, 2, 'M-14 5Q0 13 14 5').line(INK, 2, 'M-15 -3Q0 5 15 -3');
const swirl = (p) => p.line(TINT, 5, 'M-28 6Q-26 -20 0 -24Q24 -24 27 -4').line(HOT, 2.2, 'M-22 -8Q-12 -21 6 -20').line(TINT, 3.4, 'M-18 14Q0 24 18 12');
/** One flattened coil of a tornado. */
const coil = (p) => p.line(TINT, 9, 'M-30 -2Q-26 10 0 11Q28 10 31 -2').line(HOT, 3.4, 'M-24 1Q-14 8 6 8').line(TINT, 4, 'M-26 -7Q0 -14 27 -6');
const pit = (p) => {
  p.oval(TINT, 0, 0, 40, 30).oval(INK, 0, 2, 9, 6);
  p.line(INK, 2.4, 'M-34 0Q-30 -23 0 -24Q30 -22 30 0Q28 18 2 18Q-20 17 -20 1Q-18 -13 1 -13Q16 -12 16 1Q14 10 4 10').line(HOT, 2, 'M-29 -8Q-20 -22 4 -22M12 21Q32 16 35 2');
};
const pillar = (p) => p.fill(TINT, 'M-9 22L-12 -14L-2 -34L10 -18L11 20L2 25Z').fill(HOT, 'M-9 -13L-2 -31L-1 -10L-3 20L-7 19Z').line(INK, 1.6, 'M-1 -30L1 -10L2 23M1 -10L10 -17M1 -10L-11 -13').fill(TINT, 'M9 24L13 2L20 8L19 22Z').fill(TINT, 'M-10 24L-19 6L-22 14L-18 24Z');
const seal = (p) => p.line(TINT, 2.4, `${star(5, 38, 17, -Math.PI / 2)}`).line(TINT, 2.6, 'M-42 0A42 42 0 1 0 42 0A42 42 0 1 0 -42 0Z').line(TINT, 1.4, 'M-47 0A47 47 0 1 0 47 0A47 47 0 1 0 -47 0Z');

// ---- Secret arts: the giants ----------------------------------------------

/** Head of a dragon or sea serpent: antlers, a mane of flame, long whiskers. The neck is at the left. */
const dragon = (p) => {
  p.fill(TINT, 'M-34 -14Q-52 -34 -74 -34Q-62 -24 -62 -16Q-78 -18 -88 -8Q-72 -6 -66 2Q-82 6 -86 18Q-70 12 -60 16Q-62 28 -72 34Q-50 34 -34 16Z');
  p.line(INK, 9, 'M-18 -22Q-34 -44 -58 -52M-36 -40Q-34 -54 -42 -64').line(HOT, 4.4, 'M-18 -22Q-34 -44 -58 -52M-36 -40Q-34 -54 -42 -64');
  p.fill(INK, 'M-6 8L50 12L42 26L2 28Z');
  p.fill(TINT, 'M-38 4Q-10 14 8 22Q26 30 48 25Q42 38 16 38Q-18 36 -38 18Z'); // lower jaw
  p.fill(HOT, 'M44 25L41 13L36 26ZM32 28L29 17L24 28ZM18 27L16 18L11 26Z');
  p.fill(TINT, 'M-42 -16Q-22 -34 4 -27Q26 -23 44 -21Q62 -20 66 -8Q66 4 52 6Q24 6 4 8Q-18 14 -40 12Z');
  p.fill(HOT, 'M56 5L52 18L47 6ZM42 6L38 17L33 7ZM28 7L25 16L20 8ZM14 8L11 15L7 9Z');
  p.fill(HOT, 'M-34 -14Q-14 -27 8 -21Q0 -14 -14 -12Q-26 -11 -34 -6Z');
  p.fill(INK, 'M2 -21L26 -13Q20 -4 8 -6Q0 -9 2 -21Z').oval(HOT, 14, -11, 5.6, 4.4).oval(INK, 16, -11, 2, 3.6);
  p.line(INK, 2.6, 'M56 -14Q62 -13 60 -8M34 -17Q42 -14 48 -16').line(INK, 2.2, 'M-26 0Q-18 4 -10 2M-30 -6Q-24 -2 -18 -4');
  p.line(TINT, 4, 'M58 -2Q78 2 82 18Q82 28 74 32M52 2Q62 18 56 34');
};
/** One segment of its body, with a fin of fire along the back. */
const scale = (p) => {
  p.fill(TINT, 'M-22 -15Q-14 -34 -30 -40Q0 -38 12 -17Z').fill(TINT, 'M-24 -18H18Q28 0 18 18H-24Q-14 0 -24 -18Z');
  p.fill(HOT, 'M-21 17Q-15 10 -14 5H22Q21 12 17 17Z').line(INK, 2, 'M-8 5V17M4 5V17M15 5L14 17').line(INK, 2, 'M-13 -12Q-6 -8 -8 -1M0 -13Q7 -8 5 -1M12 -13Q18 -8 16 -2');
};
/** A breaking wave seen from the side, with grasping fingers of foam. Its foot is at y = 90. */
const greatWave = (p) => {
  p.fill(TINT, 'M-104 90Q-92 12 -52 -42Q-18 -88 34 -88Q74 -86 90 -54Q94 -38 86 -24Q78 -48 50 -50Q22 -48 12 -16Q4 18 24 46Q48 74 98 80V90Z');
  p.line(HOT, 5, 'M-82 82Q-70 14 -36 -34Q-8 -68 34 -72').line(HOT, 4, 'M-58 84Q-50 24 -22 -18Q-4 -42 18 -52').line(HOT, 3.4, 'M-34 84Q-30 36 -12 4').line(INK, 2, 'M-70 84Q-60 18 -28 -28Q-4 -58 30 -64M-46 84Q-40 30 -16 -8M-20 86Q-16 52 -6 30');
  p.fill(HOT, 'M-34 -62Q-8 -98 38 -98Q86 -94 100 -56Q106 -36 94 -14Q92 -26 84 -30Q88 -18 78 -4Q78 -20 70 -26Q72 -12 60 0Q62 -18 54 -26Q54 -12 42 -4Q46 -24 38 -34Q58 -58 40 -72Q6 -84 -34 -62Z');
  p.line(INK, 1.8, 'M42 -72Q66 -68 74 -46M52 -84Q80 -76 88 -48M20 -80Q34 -80 46 -76');
  p.fill(HOT, 'M10 86Q26 66 44 74Q56 60 70 72Q84 66 100 82V90H10Z');
  for (const [x, y, r] of [[106, -18, 4], [98, 2, 3], [84, 12, 4], [66, 16, 3], [110, -44, 3], [50, 10, 3]]) p.oval(HOT, x, y, r);
};
/** A mountain. Turned over, it falls point first. */
const peak = (p) => {
  p.fill(TINT, 'M-92 58L-60 6L-44 14L-14 -58L0 -72L16 -54L40 -4L56 -12L94 58Q0 74 -92 58Z');
  p.fill(HOT, 'M-24 -34L0 -72L22 -42L14 -30L6 -40L-4 -24L-12 -36Z').fill(HOT, 'M-60 6L-44 14L-54 34L-70 30Z');
  p.line(INK, 3, 'M4 -36L14 0L4 26L12 56M-18 -20L-24 14L-14 38M40 -2L36 22L48 48M-52 34L-44 56').fill(INK, 'M20 -40L40 -4L56 -12L94 58L52 62L40 24Z');
  p.line(TINT, 2.4, 'M52 6L64 34M66 14L78 44');
};
/** Rock that stabs up out of the ground. Its foot is at y = 34. */
const spire = (p) => p.fill(TINT, 'M-19 34L-13 -4L-6 6L2 -42L10 2L15 -6L20 34Q0 40 -19 34Z').fill(HOT, 'M-1 -22L2 -42L4 -10L-2 26L-8 28Z').line(INK, 2, 'M4 -26L6 6L3 32M-11 4L-9 28M14 2L13 28');
/** Broken ground. */
const crater = (p) => {
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + 0.2, reach = 40 + (k % 3) * 5;
    p.line(INK, 2.4, `M${Math.cos(a) * 26} ${Math.sin(a) * 26}L${Math.cos(a + 0.14) * reach * 0.82} ${Math.sin(a + 0.14) * reach * 0.82}L${Math.cos(a) * reach} ${Math.sin(a) * reach}`);
  }
  p.fill(INK, lumpy(35, 30, 0.16, 2)).fill(TINT, lumpy(29, 24, 0.16, 2)).fill(INK, lumpy(20, 16, 0.2, 5)).fill(TINT, lumpy(13, 9, 0.24, 7)).fill(HOT, lumpy(6, 4, 0.24, 1));
};
/** Seen from above, flying right: spread wings, a crested head and three long tail plumes. */
const phoenix = (p) => {
  p.line(TINT, 11, 'M-20 0Q-60 -10 -100 4M-20 -4Q-56 -26 -92 -30M-20 4Q-56 26 -92 34').line(HOT, 3.6, 'M-24 0Q-60 -8 -92 3M-24 -5Q-54 -23 -84 -27M-24 5Q-54 23 -84 30');
  for (const [x, y] of [[-100, 4], [-92, -30], [-92, 34]]) p.oval(TINT, x, y, 9, 7).oval(HOT, x, y, 4.4, 3.4);
  for (const side of [1, -1]) p.at(0, 0, 0, [1, side], () => {
    p.fill(TINT, 'M22 6Q34 40 14 68Q-2 92 -42 104Q-34 92 -36 86Q-52 92 -62 88Q-48 80 -46 72Q-60 74 -68 68Q-50 60 -46 50Q-56 50 -62 42Q-38 34 -22 6Z');
    p.fill(HOT, 'M16 10Q24 38 8 60Q-6 80 -30 90Q-22 78 -24 70Q-36 74 -44 72Q-30 62 -28 52Q-38 52 -44 48Q-22 38 -12 10Z');
    p.fill(TINT, 'M10 12Q14 34 2 50Q-6 62 -16 68Q-12 54 -16 46Q-20 48 -26 47Q-10 34 -4 12Z');
  });
  p.fill(TINT, 'M-28 0Q-20 -14 10 -13Q30 -13 40 -7L66 0L40 7Q30 13 10 13Q-20 14 -28 0Z').fill(HOT, 'M-18 0Q-10 -7 12 -6Q24 -5 30 0Q24 5 12 6Q-10 7 -18 0Z');
  p.line(TINT, 4, 'M34 -6Q26 -20 14 -24M34 6Q26 20 14 24').oval(INK, 40, -3.6, 2.4).oval(INK, 40, 3.6, 2.4).fill(HOT, 'M50 -3L70 0L50 3Z');
};
/** A clenched fist of molten rock on a forearm. Knuckles up; the arm leaves at y = 90. */
const fist = (p) => {
  p.fill(TINT, 'M-34 92Q-28 50 -32 24H30Q28 54 38 92Z').line(INK, 3, 'M-22 86L-14 60L-20 40M20 88L12 58L20 40M0 90L-4 66').line(HOT, 4, 'M-10 88L-4 64L-10 46M28 84L22 62');
  p.fill(TINT, 'M-46 -22Q-48 -50 -30 -54Q-22 -66 -8 -60Q4 -70 16 -60Q30 -66 38 -52Q50 -46 46 -20Q48 18 30 34Q0 44 -32 32Q-48 16 -46 -22Z');
  p.line(INK, 3.4, 'M-22 -54Q-26 -34 -22 -16M0 -60Q-3 -38 0 -16M22 -58Q22 -36 21 -16M-42 -14Q0 -6 44 -16');
  p.fill(TINT, 'M-50 -8Q-30 -16 -4 -8Q14 -2 10 12Q-4 20 -30 16Q-52 14 -50 -8Z').line(INK, 3, 'M-46 -10Q-26 -14 -4 -8Q14 -2 10 12Q-4 20 -30 16');
  p.fill(HOT, 'M-40 -40Q-32 -52 -26 -48Q-32 -36 -34 -26Q-42 -30 -40 -40ZM-16 -50Q-8 -58 -3 -52Q-10 -42 -10 -30Q-18 -36 -16 -50ZM6 -52Q14 -58 19 -50Q12 -42 12 -30Q4 -38 6 -52Z').line(HOT, 3.4, 'M24 -4L32 8L26 26M-34 24L-14 26L0 34');
};
/** A giant open hand in profile, palm to the right. */
const palm = (p) => {
  p.fill(TINT, 'M-34 96Q-44 50 -34 22Q-46 -6 -40 -22Q-40 -70 -30 -94Q-18 -102 -14 -88L-10 -96Q2 -104 6 -88L10 -92Q22 -96 22 -80L26 -80Q38 -80 34 -58Q32 -26 30 -6Q48 -22 56 -10Q56 8 36 26Q26 44 26 96Z');
  p.line(INK, 3.4, 'M-14 -88Q-18 -54 -18 -26M6 -88Q3 -54 4 -26M22 -80Q19 -50 20 -26M30 -6Q20 6 22 20');
  p.fill(HOT, 'M-32 -30Q-34 -66 -26 -86Q-20 -84 -23 -60Q-26 -40 -25 -26ZM-10 -34Q-12 -66 -6 -86Q1 -84 -2 -60Q-4 -44 -4 -30ZM10 -36Q8 -62 14 -80Q20 -78 16 -54Z');
  p.line(INK, 3, 'M-22 -14Q4 -8 14 8Q18 30 8 52M-26 6Q-6 10 -2 30M-24 44Q-8 50 0 66').line(HOT, 3, 'M-30 40Q-24 66 -22 90');
};
/** Upper jaw, teeth down. The same sprite upside down is the lower one. */
const jaw = (p) => {
  p.fill(TINT, 'M-104 26Q-106 -26 -62 -50Q0 -78 62 -50Q106 -26 104 26Q86 8 60 14Q30 2 0 12Q-30 2 -60 14Q-86 8 -104 26Z');
  p.fill(INK, 'M-100 24Q-60 -8 0 -4Q60 -8 100 24Q86 8 60 14Q30 2 0 12Q-30 2 -60 14Q-86 8 -100 24Z');
  for (const [x, y, h] of [[-90, 14, 40], [-66, 6, 32], [-42, 4, 46], [-16, 4, 34], [10, 4, 34], [36, 4, 46], [60, 6, 32], [84, 14, 40]]) p.fill(HOT, `M${x - 12} ${y}L${x + 1} ${y + h}L${x + 13} ${y}Z`);
  p.fill(INK, 'M-64 -34Q-46 -44 -26 -30Q-42 -18 -58 -20ZM64 -34Q46 -44 26 -30Q42 -18 58 -20Z').oval(HOT, -45, -29, 7, 5).oval(HOT, 45, -29, 7, 5).line(INK, 3, 'M-14 -52Q0 -46 14 -52M-10 -40Q0 -36 10 -40');
};
/** The ninja as a giant of stone, striding right. The frames plant one foot and then the other. Its feet are at y = 90. */
const colossus = (p, f) => {
  const a = f ? 1 : -1;
  p.at(-14, 30, 0.16 * a, 1, () => p.fill(TINT, 'M-20 -14L16 -10L18 32L26 58H-24L-18 30Z').line(INK, 3, 'M-16 12L14 18M-6 -4L-2 30L-10 50')); // far leg
  p.at(-44, -44, -0.5 * a, 1, () => p.fill(TINT, 'M-18 -16L14 -14L18 30L24 62L4 78L-22 66L-20 28Z').line(INK, 3, 'M-18 26L16 32M-2 40L-6 70')); // far arm
  p.at(22, 32, -0.16 * a, 1, () => p.fill(TINT, 'M-20 -14L20 -12L20 32L30 58H-24L-18 30Z').fill(HOT, 'M-14 -8L-4 -8L-6 26L-14 28Z').line(INK, 3, 'M-16 20L18 14M4 22L0 52'));
  p.fill(TINT, 'M-56 -62L-34 -84L6 -90L44 -78L60 -52L46 -18L36 26L6 36L-32 28L-44 -14Z');
  p.fill(HOT, 'M-46 -60L-30 -78L2 -84L10 -76L-22 -66L-34 -44Z').line(INK, 3.4, 'M-20 -62L-6 -34L-22 -6L-8 24M-6 -34L30 -42L52 -34M30 -42L24 -8L34 14M-22 -6L-42 -14');
  p.oval(INK, 8, -20, 11, 10).oval(HOT, 8, -20, 7, 6).oval(TINT, 8, -20, 2.6, 2.4); // the seal that keeps it moving
  p.fill(TINT, 'M-6 -84L-4 -112L16 -122L40 -114L46 -92L32 -76L6 -74Z').fill(HOT, 'M-1 -108L15 -117L22 -114L6 -104Z').fill(INK, 'M12 -103L46 -104L45 -91L14 -90Z').oval(HOT, 24, -97, 4.4, 3.2).oval(HOT, 38, -97, 3.8, 3);
  p.line(TINT, 8, 'M0 -108Q-24 -116 -40 -104Q-52 -98 -64 -108').line(TINT, 6, 'M-2 -102Q-24 -104 -38 -92Q-48 -86 -58 -90'); // even in stone, the scarf
  p.at(48, -46, 0.5 * a, 1, () => p.fill(TINT, 'M-18 -18L14 -16L20 28L30 52L12 74L-18 66L-20 28Z').fill(HOT, 'M-12 -12L0 -12L2 20L-10 24Z').line(INK, 3, 'M-18 26L18 24M-8 44L22 48M-10 56L18 60'));
};
/** The ninja as a fox with nine burning tails, running right. */
const ninetails = (p, f) => {
  for (let k = 0; k < 9; k++) {
    const t = -2.95 + k * 0.235 + (f ? 0.06 : -0.02) * (k % 2 ? 1 : -1), long = 1 + Math.sin((k / 8) * Math.PI) * 0.28;
    p.at(-34, -2, t, [long, 1], () => p.fill(INK, 'M0 -7Q36 -26 72 -12Q92 -4 98 -16Q100 10 74 14Q36 20 0 7Z').fill(TINT, 'M2 -4Q36 -20 70 -8Q86 -2 94 -9Q94 7 72 10Q36 15 2 4Z').fill(HOT, 'M62 -7Q84 -2 94 -9Q94 7 72 10Q58 8 62 -7Z'));
  }
  const legs = f ? 'M-30 10L-52 40L-44 44L-16 20ZM26 12L50 42L58 38L42 6Z' : 'M-30 10L-20 44L-10 44L-12 16ZM26 12L18 44L28 44L40 10Z';
  p.fill(TINT, legs).fill(HOT, f ? 'M-48 34L-52 40L-44 44L-40 40ZM46 37L50 42L58 38L55 33Z' : 'M-22 37L-20 44H-10L-10 37ZM20 37L18 44H28L30 37Z');
  p.fill(TINT, 'M-42 0Q-30 -20 4 -18Q30 -20 38 -34L42 -58L54 -42L68 -56L70 -34L92 -20Q84 -8 66 -8L50 4Q40 20 6 16Q-30 22 -42 0Z');
  p.fill(HOT, 'M58 -17L92 -20Q84 -8 66 -8L52 2Q46 -8 58 -17ZM45 -50L52 -41L44 -37Z').line(INK, 3, 'M56 -32L68 -28').oval(INK, 91, -20, 3).line(INK, 2.2, 'M66 -13L80 -14M-20 -6Q-10 2 4 0M14 -8Q22 -2 30 -8');
  p.line(HOT, 3, 'M44 -26Q36 -20 34 -10');
};
const katana = (p) => p.fill(TINT, 'M-20 -4H30Q42 -3 50 -9Q46 4 32 5H-20Z').fill(HOT, 'M-18 0H31Q42 0 48 -6Q43 4 31 4H-18Z').fill(INK, 'M-24 -10H-18V10H-24Z').line(INK, 6, 'M-25 0H-46').line(TINT, 2, 'M-30 -2l4 4M-37 -2l4 4M-44 -2l4 4');
const sun = (p) => p.fill(TINT, star(14, 44, 31)).fill(HOT, star(12, 32, 24, 0.2)).oval(TINT, 0, 0, 13).oval(HOT, 0, 0, 8);
/** A cut: paper-white with a coloured edge, thinning to nothing at both ends. 100 units long. */
const slashMark = (p) => p.fill(TINT, 'M-50 0Q-10 -7 50 0Q-6 6 -50 0Z').fill(HOT, 'M-42 0Q-8 -4 44 0Q-6 3.4 -42 0Z');
/** One speed line, wide end to the right. */
const streak = (p) => p.fill(TINT, 'M-50 0L50 -5V5Z');

/** Thin strips stretched along lines: lightning, beams and lava cracks. */
const bolt = (p) => p.fill(TINT, 'M-20 -4H20V4H-20Z').fill(HOT, 'M-20 -1.8H20V1.8H-20Z');
const beam = (p) => p.fill(TINT, 'M-20 -14H20V14H-20Z').fill(HOT, 'M-20 -4.6H20V4.6H-20Z');
const magma = (p) => p.fill(INK, 'M-24 -4L-15 -13L-4 -9L6 -15L18 -10L25 -3L19 9L7 14L-3 9L-14 14L-22 7Z').fill(TINT, 'M-22 -2L-14 -9L-4 -6L6 -11L17 -7L23 -1L17 6L6 10L-3 6L-13 10L-20 5Z').fill(HOT, 'M-17 0L-10 -4L0 -1L9 -5L17 0L8 4L-2 2L-10 5Z');

const ringSprite = (p) => {
  p.line(TINT, 5, 'M-44 0A44 44 0 1 0 44 0A44 44 0 1 0 -44 0Z').line(HOT, 1.8, 'M-44 0A44 44 0 1 0 44 0A44 44 0 1 0 -44 0Z');
};
/** Ink that lands on the paper where a demon dies. */
const splat = (p, f) => {
  p.fill(TINT, lumpy(11 + f * 2, 7 + f * 2, 0.34, f));
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4 + f * 1.3, r = 17 + ((k * 7 + f * 5) % 13), size = 1 + ((k * 5 + f) % 4);
    p.oval(TINT, Math.cos(a) * r, Math.sin(a) * r, size * 1.5, size * 0.9, a);
  }
};
const dot = (p) => p.oval(TINT, 0, 0, 7).oval(HOT, -1.5, -1.5, 3);
const ember = (p) => p.fill(TINT, 'M0 -10Q9 0 5 7Q0 11 -5 7Q-9 1 -3 -3Q0 -5 0 -10Z').fill(HOT, 'M0 -2Q4 3 2 6Q-1 8 -3 5Q-3 2 0 -2Z');
const spark = (p) => p.fill(HOT, star(4, 11, 2.4));
const starSprite = (p) => p.fill(TINT, star(6, 22, 6)).fill(HOT, star(6, 14, 4));
const splinter = (p) => p.fill(TINT, 'M-4 -9L6 -3L2 9L-6 4Z').fill(HOT, 'M-3 -6L3 -2L-3 2Z');

/** A round gradient, for light and shadow. `stops` are [distance, strength]. */
function soft(stops) {
  return (p) => {
    const g = p.ctx.createRadialGradient(0, 0, 0, 0, 0, 40);
    for (const [at, alpha] of stops) g.addColorStop(at, `rgba(0,0,0,${alpha})`);
    p.ctx.fillStyle = g;
    p.ctx.fillRect(-40, -40, 80, 80);
  };
}

/**
 * name: { draw, box: half-size in world units, frames, tinted, outline }
 * `outline: false` skips the ink outline, `halo` adds a band of bare paper around that, `soft` marks gradients,
 * `crop` marks strips that are stretched end to end.
 */
/** Shorthands for the table below: ordinary drawings, demons (two frames and a paper halo), and effects that take a jutsu's colours. */
const art = (draw, box, frames = 1) => ({ draw, box, frames });
const demon = (draw, box) => ({ draw, box: box + 1, frames: 2, halo: 1.3 });
const fx = (draw, box, more = {}) => ({ draw, box, frames: 1, tinted: true, ...more });

/** Every sprite in the game. Its key is the name used everywhere else, and a demon's key matches its id in data/enemies.js. */
export const SPRITES = {
  player: { ...art(player, 68, 7), halo: 2.6 },
  imp: demon(imp, 38), bat: demon(bat, 48), gaki: demon(gaki, 44), skeleton: demon(skeleton, 38), hannya: demon(hannya, 52),
  redoni: demon(redOni, 56), blueoni: demon(blueOni, 58),
  tengu: demon(tengu, 90), gasha: demon(gasha, 88), kyubi: demon(kyubi, 120), king: demon(king, 122),
  thief: demon(thief, 42),
  karasu: demon(karasu, 56), onibi: demon(onibi, 42), chochin: demon(chochin, 44), kappa: demon(kappa, 40), kasa: demon(kasa, 50),
  rokuro: { ...demon(rokuro, 69), frames: 3 }, rokurohead: { ...art(woman, 30), halo: 1.3 }, ushioni: demon(ushioni, 60),
  heal: art(heal, 19), scroll: art(scroll, 23), wardrum: art(warDrum, 19), blasttag: art(blastTag, 23), hourglass: art(hourglass, 21), magnet: art(magnet, 24), trophy: art(trophyMask, 34), greattrophy: art(greatMask, 36),
  torii: art(torii, 112, 2), pine: art(pine, 56), toro: art(toro, 44), deadtree: art(deadTree, 66), rock: art(rock, 40), skulls: art(skulls, 30),
  grass: { ...art(grass, 17), outline: false },

  dragon: fx(dragon, 94, { halo: 2 }), scale: fx(scale, 44, { halo: 2 }), greatwave: fx(greatWave, 116, { halo: 2 }), peak: fx(peak, 98, { halo: 2 }), spire: fx(spire, 48, { halo: 1.6 }),
  crater: fx(crater, 58, { outline: false }), phoenix: fx(phoenix, 114, { halo: 2.4 }), fist: fx(fist, 98, { halo: 2 }), palm: fx(palm, 106, { halo: 2 }), jaw: fx(jaw, 112, { halo: 2 }),
  colossus: fx(colossus, 128, { halo: 2.4, frames: 2 }), ninetails: fx(ninetails, 166, { halo: 2.4, frames: 2 }),
  katana: fx(katana, 56, { halo: 1.6 }), sun: fx(sun, 48), slash: fx(slashMark, 52, { outline: false }), streak: fx(streak, 50, { outline: false }),

  fox: fx(foxSpirit, 50, { halo: 1.6 }), gem: fx(gem, 15), talisman: fx(talisman, 17), feather: fx(feather, 20), bone: fx(boneShot, 20), hellfire: fx(hellfire, 25), needle: fx(needle, 20), wisp: fx(wispShot, 26),
  lane: fx(lane, 20, { outline: false, crop: true }), neck: fx(neckStrip, 20, { outline: false, crop: true }),
  flame: fx(flame, 34), blade: fx(blade, 30), wave: fx(wave, 56), boulder: fx(boulder, 20), puff: fx(puff, 36), blast: fx(blast, 36),
  shard: fx(shard, 26), roots: fx(roots, 40), tree: fx(tree, 86, { halo: 2 }), orb: fx(orb, 20), swirl: fx(swirl, 36), coil: fx(coil, 40), pit: fx(pit, 44), pillar: fx(pillar, 40),
  seal: fx(seal, 52, { outline: false }), ring: fx(ringSprite, 50, { outline: false }),
  bolt: fx(bolt, 20, { outline: false, crop: true }), beam: fx(beam, 20, { outline: false, crop: true }), magma: fx(magma, 28, { outline: false }),
  splat: fx(splat, 34, { frames: 3, outline: false }), dot: fx(dot, 10), joint: fx((p) => p.oval(TINT, 0, 0, 4).oval(HOT, 0, 0, 1.8), 6, { outline: false }), ember: fx(ember, 14), spark: fx(spark, 13, { outline: false }), star: fx(starSprite, 26, { outline: false }), splinter: fx(splinter, 13),
  glow: fx(soft([[0, 1], [0.25, 0.55], [0.6, 0.16], [1, 0]]), 40, { outline: false, soft: true }),
  disc: fx(soft([[0, 0.5], [0.82, 0.62], [0.94, 0.8], [1, 0]]), 40, { outline: false, soft: true }),
  shadow: fx((p) => p.oval(TINT, 0, 0, 20, 8), 22, { outline: false }),
};
