/** A long body that follows wherever its head has been: the fire dragon and the sea serpents. */
const GAP = 24;

/** `trail` is where the head has been, newest first; each segment sits a fixed distance along it. */
export class Serpent {
  constructor(stage, { x, y, color, length = 17, size = 1 }) {
    Object.assign(this, { stage, x, y, size, turn: 0 });
    this.trail = [{ x, y }];
    this.body = Array.from({ length }, (_, k) => stage.prop('scale', { x, y, color, alpha: 0, sx: size, sy: size * this.girth(k, length) }));
    // Drawn tail first, so each segment overlaps the one behind it.
    stage.props.splice(stage.props.length - length, length, ...[...this.body].reverse());
    this.head = stage.prop('dragon', { x, y, color, sx: size, sy: size });
  }

  /** Thickness along the body: full behind the head, thin at the tail. */
  girth(k, length) { return k < 3 ? 0.92 + k * 0.06 : 1.1 * (1 - ((k - 3) / length) * 0.85); }

  /** Moves the head to (x, y) and draws the body after it. */
  moveTo(x, y) {
    const dx = x - this.x, dy = y - this.y, d = Math.hypot(dx, dy);
    if (d < 0.5) return;
    this.turn = Math.atan2(dy, dx);
    for (let s = 6; s < d; s += 6) this.trail.unshift({ x: this.x + (dx / d) * s, y: this.y + (dy / d) * s });
    this.trail.unshift({ x, y });
    this.x = x;
    this.y = y;
    const { head, size } = this;
    Object.assign(head, { x, y, turn: this.turn, sy: Math.cos(this.turn) < 0 ? -size : size });
    let at = 0, ahead = this.trail[0];
    for (const segment of this.body) {
      let left = GAP * size;
      while (left > 0 && at < this.trail.length - 1) {
        const next = this.trail[++at];
        left -= Math.hypot(next.x - ahead.x, next.y - ahead.y);
        const turn = Math.atan2(ahead.y - next.y, ahead.x - next.x);
        ahead = next;
        segment.turn = turn;
      }
      if (left > 0) { segment.alpha = 0; continue; } // still inside the hand that cast it
      segment.x = ahead.x;
      segment.y = ahead.y;
      segment.alpha = 1;
    }
    this.trail.length = Math.min(this.trail.length, at + 40);
  }

  /** Every other body segment, for hits along its length. */
  *coils() {
    for (let k = 1; k < this.body.length; k += 2) if (this.body[k].alpha) yield this.body[k];
  }

  /** Takes the whole creature off the stage. */
  remove() { this.stage.remove(this.head, ...this.body); }
}
