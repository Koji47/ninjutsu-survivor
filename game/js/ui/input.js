/**
 * Reads the keyboard, touch, mouse and gamepad. Keys for menus and secret arts are handled in main.js.
 */
const KEYS = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
};
/** How far a finger has to move for full speed, in pixels. */
const STICK = 56;
const PAD_SLOTS = [0, 1, 2, 3, 5, 4]; // gamepad buttons for each ability: A, B, X, Y, right shoulder, left shoulder

/** Keyboard, drag-anywhere joystick (touch or mouse) and gamepad, as one direction. */
export class Input {
  /** `surface` is what can be dragged on, `stick` the element that shows the joystick. */
  constructor(surface, stick) {
    this.held = new Set();
    this.drag = null;
    this.stick = stick;
    this.padHeld = new Set();
    window.addEventListener('keydown', (event) => {
      if (!KEYS[event.code] || event.ctrlKey || event.metaKey) return;
      this.held.add(event.code);
      if (event.target === document.body) event.preventDefault();
    });
    window.addEventListener('keyup', (event) => this.held.delete(event.code));
    window.addEventListener('blur', () => this.release());

    surface.addEventListener('pointerdown', (event) => {
      if (this.drag) return;
      surface.setPointerCapture(event.pointerId);
      this.drag = { id: event.pointerId, x0: event.clientX, y0: event.clientY, x: 0, y: 0 };
      this.showStick();
    });
    surface.addEventListener('pointermove', (event) => {
      const { drag } = this;
      if (drag?.id !== event.pointerId) return;
      const dx = event.clientX - drag.x0, dy = event.clientY - drag.y0;
      const pull = Math.max(1, Math.hypot(dx, dy) / STICK);
      drag.x = dx / pull / STICK;
      drag.y = dy / pull / STICK;
      this.showStick();
    });
    for (const end of ['pointerup', 'pointercancel']) {
      surface.addEventListener(end, (event) => {
        if (this.drag?.id === event.pointerId) { this.drag = null; this.showStick(); }
      });
    }
  }

  /** Forgets every key and drag, for when a menu opens or the window loses focus. */
  release() {
    this.held.clear();
    this.drag = null;
    this.showStick();
  }

  /** Moves the joystick to where the finger went down. */
  showStick() {
    const { drag, stick } = this;
    stick.hidden = !drag;
    if (!drag) return;
    stick.style.translate = `${drag.x0}px ${drag.y0}px`;
    stick.firstElementChild.style.translate = `${drag.x * STICK}px ${drag.y * STICK}px`;
  }

  /** Ability slots whose gamepad button has just gone down. */
  padPresses() {
    const pad = navigator.getGamepads?.().find((p) => p?.connected), fresh = [];
    PAD_SLOTS.forEach((button, slot) => {
      const down = !!pad?.buttons[button]?.pressed;
      if (down && !this.padHeld.has(slot)) fresh.push(slot);
      if (down) this.padHeld.add(slot); else this.padHeld.delete(slot);
    });
    return fresh;
  }

  /** The direction the player is pushing, as { x, y }. A drag wins over keys, and a gamepad over both. */
  read() {
    let x = 0, y = 0;
    for (const code of this.held) { x += KEYS[code][0]; y += KEYS[code][1]; }
    if (this.drag) ({ x, y } = this.drag);
    const pad = navigator.getGamepads?.().find((p) => p?.connected);
    if (pad && Math.hypot(pad.axes[0], pad.axes[1]) > 0.25) [x, y] = pad.axes;
    return { x, y };
  }
}
