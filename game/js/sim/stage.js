/**
 * The direction of a scene: freeze frames, slow motion, darkness, camera and
 * props. Each secret art gets a Direction to ask for things with, several can
 * run at once, and the renderer reads the sum of them here.
 */
const REST = { pace: 1, dusk: 0, zoom: 1, lines: 0 };
const IMPACT_GAP = 0.55; // seconds between impact frames, so the screen never strobes
const LONGEST_FREEZE = 0.07;

/** What one art asks of the stage. It ends with `dismiss`. */
class Direction {
  constructor(stage) {
    this.stage = stage;
    this.want = { ...REST };
    this.anchor = null; // the point the camera watches instead of the player
    this.props = [];
    this.free = false; // true once the player has control: the art stops bending the world around them
  }

  /** pace: speed of the world. dusk: 0 paper to 1 night. zoom: camera. lines: speed lines, 0 to 1. */
  set(wanted) { Object.assign(this.want, wanted); }
  freeze(seconds) { this.stage.freeze(seconds); }
  strike(seconds) { this.stage.strike(seconds); }

  /** A large sprite that an art moves by hand: change its fields, and call `remove` when done. */
  prop(sprite, fields) {
    const prop = { sprite, x: 0, y: 0, sx: 1, sy: 1, turn: 0, color: 'plain', alpha: 1, frame: 0, under: false, ...fields };
    this.props.push(prop);
    return prop;
  }
  remove(...props) { this.props = this.props.filter((p) => !props.includes(p)); }
}

/** `pace`, `dusk`, `zoom` and `lines` ease toward what the running arts want, and back to REST. */
export class Stage {
  /** Starts at rest. */
  constructor() {
    Object.assign(this, REST);
    this.directions = [];
    this.stop = 0; // freeze frame left, in seconds
    this.impact = 0; // impact frame left: the picture turns to stark black and white
    this.sinceImpact = 9;
  }

  /** A new Direction, for an art that begins. */
  direct() {
    const direction = new Direction(this);
    this.directions.push(direction);
    return direction;
  }
  /** An art has ended: forget what it wanted. */
  dismiss(direction) { this.directions = this.directions.filter((d) => d !== direction); }

  get props() { return this.directions.flatMap((d) => d.props); }
  get anchor() { return this.directions.findLast((d) => !d.free && d.anchor)?.anchor ?? null; }

  /** Holds the frame for a moment. Always short, so that the fight keeps flowing. */
  freeze(seconds) { this.stop = Math.max(this.stop, Math.min(LONGEST_FREEZE, seconds * 0.6)); }

  /** Shows an impact frame, unless there was one just before. */
  strike(seconds = 0.06) {
    if (this.sinceImpact < IMPACT_GAP) return;
    this.impact = seconds;
    this.sinceImpact = 0;
  }

  /** What all running arts want together. Never a full stop, and barely felt once the player is free to move. */
  wanted() {
    const sum = { ...REST };
    for (const { want, free } of this.directions) {
      sum.pace = Math.min(sum.pace, free ? 1 : Math.max(0.35, want.pace));
      sum.dusk = Math.max(sum.dusk, want.dusk * (free ? 0.42 : 0.7));
      sum.lines = Math.max(sum.lines, free ? 0 : want.lines * 0.7);
      sum.zoom += (want.zoom - 1) * (free ? 0.2 : 0.55);
    }
    return sum;
  }

  /** Returns how much time the actors get this step: none during a freeze frame. */
  step(dt) {
    this.impact -= dt;
    this.sinceImpact += dt;
    if (this.stop > 0) { this.stop -= dt; return 0; }
    const ease = 1 - Math.exp(-15 * dt), want = this.wanted();
    for (const key in REST) this[key] += (want[key] - this[key]) * ease;
    return dt;
  }
}
