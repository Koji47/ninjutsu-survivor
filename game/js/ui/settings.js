/**
 * The settings: what there is, how each is shown, and what is remembered.
 */
import { $ } from './parts.js';

/** Whether full screen can be offered at all. */
const canFill = !!document.fullscreenEnabled; // some pages that embed the game do not allow it
/** Players who ask their system for less motion start without shake and flashes. */
const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** Every setting: its group, how it is shown, and what it starts as. `kind` is 'switch', 'level' (0 to 100) or 'choice'. */
const OPTIONS = {
  autoAim: { group: 'Aim', kind: 'switch', first: true, name: 'Auto aim', note: 'Jutsu and secret arts go for the closest demon. When off, they go the way you face.' },
  sound: { group: 'Sound', kind: 'switch', first: true, name: 'Sound', note: 'M turns it on and off at any time.' },
  volume: { group: 'Sound', kind: 'level', first: 100, name: 'Overall volume' },
  music: { group: 'Sound', kind: 'level', first: 100, name: 'Music' },
  effects: { group: 'Sound', kind: 'level', first: 100, name: 'Sound effects' },
  fullscreen: { group: 'Display', kind: 'switch', first: false, name: 'Full screen', brief: true, hidden: !canFill },
  view: { group: 'Display', kind: 'choice', first: 'normal', name: 'Camera', choices: { near: 'Close', normal: 'Normal', far: 'Far' } },
  detail: { group: 'Display', kind: 'choice', first: 'sharp', name: 'Picture quality', note: 'Choose Fast if the game stutters.', choices: { sharp: 'Sharp', fast: 'Fast' } },
  shake: { group: 'Display', kind: 'switch', first: !calm, name: 'Screen shake' },
  flashes: { group: 'Display', kind: 'switch', first: !calm, name: 'Flashes', note: 'The black and white frames on the biggest hits.' },
  numbers: { group: 'Display', kind: 'switch', first: true, name: 'Damage numbers' },
  map: { group: 'Display', kind: 'switch', first: true, name: 'Mini map' },
};

/** Guards against saved values from an older version. */
const valid = ({ kind, choices }, value) => (kind === 'switch' ? typeof value === 'boolean' : kind === 'level' ? value >= 0 && value <= 100 : value in choices);

/**
 * The player's settings and the screen that changes them. `apply` holds one
 * function per setting, called with the value now and after every change.
 */
export class Settings {
  /** `saved` comes from an earlier visit, and `save` is called after every change. */
  constructor(saved, apply, save) {
    // Earlier versions kept `muted`, and one switch for flashes and shake.
    const old = { sound: saved.muted === undefined ? undefined : !saved.muted, shake: saved.flashes };
    this.values = {};
    for (const [id, option] of Object.entries(OPTIONS)) {
      const value = option.brief ? undefined : saved[id] ?? old[id];
      this.values[id] = value !== undefined && valid(option, value) ? value : option.first;
    }
    Object.assign(this, { apply, save });
    this.build();
    for (const id of Object.keys(OPTIONS)) this.show(id);
  }

  /** What to keep between visits. */
  get kept() { return Object.fromEntries(Object.entries(this.values).filter(([id]) => !OPTIONS[id].brief)); }

  /** Puts every setting into effect, once at the start. */
  applyAll() { for (const [id, value] of Object.entries(this.values)) if (!OPTIONS[id].brief) this.apply[id](value); }

  /** Changes a setting. Dragging a slider passes `done` as false until it is let go. */
  set(id, value, done = true) {
    this.values[id] = value;
    this.show(id);
    this.apply[id](value, done);
    if (done) this.save();
  }

  /** Turns a switch the other way. */
  flip(id) { this.set(id, !this.values[id]); }

  /** Writes the controls and listens to them. */
  build() {
    const host = $('options'), shown = Object.entries(OPTIONS).filter(([, o]) => !o.hidden);
    host.innerHTML = Object.entries(Object.groupBy(shown, ([, o]) => o.group)).map(([group, list]) =>
      `<h3>${group}</h3>${list.map(([id, o]) => `<div class="option"><div><b id="name-${id}">${o.name}</b>${o.note ? `<small id="note-${id}">${o.note}</small>` : ''}</div>${this.control(id, o)}</div>`).join('')}`).join('');
    host.addEventListener('click', ({ target }) => {
      const button = target.closest('[data-set]');
      if (!button) return;
      const id = button.dataset.set;
      if (OPTIONS[id].kind === 'switch') this.flip(id);
      else this.set(id, button.dataset.value);
    });
    for (const [type, done] of [['input', false], ['change', true]]) {
      host.addEventListener(type, ({ target }) => target.dataset.level && this.set(target.dataset.level, +target.value, done));
    }
  }

  /** The HTML of one control. */
  control(id, { kind, note, choices }) {
    const label = `aria-labelledby="name-${id}"${note ? ` aria-describedby="note-${id}"` : ''}`;
    if (kind === 'switch') return `<button role="switch" class="switch" data-set="${id}" ${label}><i></i><span></span></button>`;
    if (kind === 'level') return `<span class="slider"><input type="range" min="0" max="100" step="5" data-level="${id}" ${label}><output></output></span>`;
    return `<span class="choice" role="group" ${label}>${Object.entries(choices).map(([value, name]) => `<button data-set="${id}" data-value="${value}">${name}</button>`).join('')}</span>`;
  }

  /** Brings the control in line with the value. */
  show(id) {
    const value = this.values[id], { kind } = OPTIONS[id];
    if (kind === 'level') {
      const input = document.querySelector(`[data-level="${id}"]`);
      input.value = value;
      input.style.setProperty('--at', `${value}%`);
      input.nextElementSibling.textContent = `${value}%`;
      return;
    }
    for (const button of document.querySelectorAll(`[data-set="${id}"]`)) {
      if (kind === 'choice') button.setAttribute('aria-pressed', button.dataset.value === value);
      else {
        button.setAttribute('aria-checked', value);
        button.querySelector('span').textContent = value ? 'On' : 'Off';
      }
    }
  }
}
