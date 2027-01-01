/**
 * The buttons for secret arts.
 */
import { JUTSU } from '../data/jutsu.js';
import { ultimateOf } from '../data/ultimates.js';
import { $, kindOf, lookOf, play, sides, title } from './parts.js';

const STEPS = 60; // the cooldown ring redraws in this many steps

/**
 * One round button for each secret art, at the bottom right under the thumb.
 * They show the held jutsu and the level of each element inside too, so there is no second list.
 */
export class Abilities {
  /** `press(slot)` is called when a button goes down. */
  constructor(press) {
    this.host = $('abilities');
    this.cache = [];
    // pointerdown, not click: it fires at once, and works while another finger steers.
    this.host.addEventListener('pointerdown', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      event.preventDefault();
      press(+button.dataset.slot);
    });
    this.host.addEventListener('click', (event) => { // for keyboards and assistive technology
      const button = event.target.closest('button');
      if (button && event.detail === 0) press(+button.dataset.slot);
    });
  }

  /** Called every frame. It rebuilds the buttons only when a jutsu changed, and otherwise touches only what did. */
  draw(world) {
    const abilities = world.abilities();
    const key = abilities.map((t) => t.id + (t.path ?? '') + (t.merged?.map((p) => p.id) ?? '') + JSON.stringify(t.levels ?? '')).join();
    if (key !== this.key) {
      this.key = key;
      this.cache = [];
      this.host.innerHTML = abilities.map((t, slot) => {
        const { kanji, color, second } = lookOf(t), jutsu = JUTSU[t.id];
        return `<button data-slot="${slot}" class="${jutsu ? kindOf(t) : 'step'}" style="--c:${color};--d:${second ?? color}" aria-label="${title(t)}: ${t.art.name}" title="${t.art.name}"><span class="face"><i lang="ja" aria-hidden="true">${kanji}</i><b class="left"></b></span><kbd>${jutsu ? slot + 1 : 'Space'}</kbd><span class="uses"></span><span class="label">${t.merged?.length > 1 ? `${ultimateOf(t).name} +${t.merged.length}` : lookOf(t).name}</span>${jutsu && !t.merged ? sides(t) : ''}</button>`;
      }).join('');
    }
    abilities.forEach((t, slot) => {
      const { share, left, stored, room, active = false } = world.arts.charge(t), at = Math.floor(share * STEPS), text = left > 0 ? (left < 1 ? left.toFixed(1) : String(Math.ceil(left))) : '';
      const was = (this.cache[slot] ??= { at: -1, text: null, uses: '' }), uses = room > 1 ? `${stored}/${room}` : '';
      if (was.at === at && was.text === text && was.uses === uses) return;
      const button = this.host.children[slot];
      if (was.at !== at) button.style.setProperty('--charge', at / STEPS);
      if (was.text !== text) button.querySelector('.left').textContent = text;
      if (was.uses !== uses) button.querySelector('.uses').innerHTML = room > 1 ? Array.from({ length: room }, (_, k) => `<i class="${k < stored ? 'on' : ''}"></i>`).join('') : '';
      button.classList.toggle('active', active);
      const ready = left <= 0;
      if (was.at >= 0 && ((ready && was.text !== '') || (was.stored !== undefined && stored > was.stored))) play(button);
      button.classList.toggle('ready', ready);
      button.classList.toggle('filling', ready && stored < room);
      Object.assign(was, { at, text, uses, stored });
    });
  }
}
