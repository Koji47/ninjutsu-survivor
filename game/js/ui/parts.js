/**
 * Pieces that several screens share: names, emblems, level bars and number formats.
 */
import { BOONS } from '../data/boons.js';
import { growth } from '../data/growth.js';
import { ELEMENTS, JUTSU, MAX_LEVEL } from '../data/jutsu.js';
import { isMerged, mergedName, partsOf } from '../data/merges.js';
import { RELICS } from '../data/quests.js';
import { ultimateOf } from '../data/ultimates.js';
import { STYLE } from '../render/style.js';

/** Small pieces of HTML that several screens share. */
export const $ = (id) => document.getElementById(id);
/** Seconds as "4:05". */
export const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
/** "950", "12k" or "3.4M". */
export const compact = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}k` : Math.round(n).toLocaleString('en'));
/** "Fire, Water and Wind". */
export const listed = (words, last = 'and') => (words.length > 1 ? `${words.slice(0, -1).join(', ')} ${last} ${words.at(-1)}` : words[0] ?? '');

/** { name, kanji, color, second } of anything that deals damage or sits on a button. An id ending in -m is a mastered form. */
export function look(id) {
  if (id.endsWith('-m')) return { ...JUTSU[id.slice(0, -2)], ...JUTSU[id.slice(0, -2)].master };
  return JUTSU[id] ?? RELICS[id.replace('relic-', '')] ?? { name: id, kanji: '', color: STYLE.ink };
}
/** The look of a held jutsu, or of anything with { id, levels }. */
export const lookOf = (t) => {
  const plain = t.levels && growth(t).mastered ? look(`${t.id}-m`) : look(t.id), ultimate = ultimateOf(t);
  if (isMerged(t)) { // both characters, in both colours
    const [, ...others] = partsOf(t);
    return { ...plain, name: mergedName(t), kanji: (ultimate?.kanji ?? plain.kanji) + others.map((p) => ultimateOf(p)?.kanji ?? JUTSU[p.id].kanji).join(''), second: look(`${others[0].id}-m`).color };
  }
  return ultimate ? { ...plain, name: ultimate.name, kanji: ultimate.kanji } : plain;
};
/** The name to show for a held jutsu, as grown as it is. */
export const title = (t) => (t.levels && growth(t).complete && !isMerged(t) ? `Five-Element ${ultimateOf(t)?.name ?? JUTSU[t.id].name}` : lookOf(t).name);

/** The kanji in its ink square. */
function stamp({ kanji, color, second }, size, kind = '') {
  return `<span class="emblem ${size} ${kind}" style="--c:${color};--d:${second ?? color}" lang="ja" aria-hidden="true">${kind.startsWith('merged') ? [...kanji].map((c) => `<i>${c}</i>`).join('') : kanji}</span>`;
}
/** The emblem of anything `look` knows, by id. */
export const emblem = (id, size = '') => stamp(look(id), size, id.endsWith('-m') ? 'mastered' : '');
/** The emblem of a held jutsu, as grown as it is. */
export const emblemOf = (t, size = '') => stamp(lookOf(t), size, kindOf(t));
/** CSS classes for a jutsu that has grown into something more. */
export const kindOf = (t) => {
  const { mastered, complete } = t.levels ? growth(t) : {};
  return `${isMerged(t) ? `merged m${partsOf(t).length}` : complete ? 'complete' : mastered ? 'mastered' : ''}${t.path ? ' ultimate' : ''}`;
};

/** The level of each element inside a jutsu, one thin bar each in that element's colour. `rising` is an element about to go up. */
export function sides({ levels }, { named = false, rising = '' } = {}) {
  const bars = ELEMENTS.filter((e) => levels[e]).map((e) => {
    const cells = Array.from({ length: MAX_LEVEL }, (_, k) => `<i class="${k < levels[e] ? 'on' : e === rising && k === levels[e] ? 'next' : ''}"></i>`).join('');
    return `<span style="--c:${JUTSU[e].color}">${named ? `<small>${JUTSU[e].name}</small>` : ''}${cells}</span>`;
  });
  const label = ELEMENTS.filter((e) => levels[e]).map((e) => `${JUTSU[e].name} ${levels[e]}`).join(', ');
  return `<span class="sides${named ? ' named' : ''}" role="img" aria-label="${label}">${bars.join('')}</span>`;
}

/** A line for each upgrade the player has taken, such as "Power +24%". */
export function boonLines(mods, start) {
  return Object.values(BOONS).filter(({ stat }) => mods[stat] > start[stat] + 1e-6).map(({ name, stat }) => {
    const gain = mods[stat] - start[stat], whole = stat === 'vitality' || stat === 'extra';
    return `<li><b>${name}</b> +${whole ? Math.round(gain) : stat === 'regen' ? `${gain.toFixed(1)}/s` : `${Math.round(gain * 100)}%`}</li>`;
  });
}

/** Restarts an element's `play` animation. */
export function play(el) {
  el.classList.remove('play');
  void el.offsetWidth;
  el.classList.add('play');
}
