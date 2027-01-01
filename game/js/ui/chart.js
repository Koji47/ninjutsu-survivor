/**
 * The jutsu chart, opened with E.
 */
import { forceOf, growth } from '../data/growth.js';
import { COMBINE_LEVEL, effectText, ELEMENTS, isMix, JUTSU, JUTSU_IDS, tierOf } from '../data/jutsu.js';
import { holderOf, isMerged, MERGES, mergeStory, partsOf } from '../data/merges.js';
import { ULTIMATES } from '../data/ultimates.js';
import { outcomes } from '../data/mixing.js';
import { canCombine, jutsuAt } from '../sim/progression.js';
import { waysToMake, wayTo } from '../sim/ways.js';
import { nextStep, waiting } from './forge.js';
import { $, emblem, emblemOf, listed, look, sides, title } from './parts.js';

/** The elements around the middle. Neighbours share a mix on the line between them. */
const CIRCLE = ['fire', 'wind', 'water', 'earth', 'lightning'];
const RINGS = [
  { name: 'Tier 1: elements', size: 1, across: 15, down: 15 }, // percent of the board, from its centre
  { name: 'Tier 2: two elements', size: 2, across: 29.5, down: 29 },
  { name: 'Tier 3: three elements', size: 3, across: 44, down: 43.5 },
];
/** The plain name of a jutsu. */
const name = (id) => JUTSU[id].name;

/**
 * Where a jutsu stands on its ring, in tenths of a turn from the top. Every mix has a direction of its own:
 * neighbours stand between their elements, and a set that is spread out stands at the element in its middle.
 */
function tenth(id) {
  const at = JUTSU[id].elements.map((e) => CIRCLE.indexOf(e)), has = (k) => at.includes((k + 5) % 5);
  if (at.length === 1) return at[0] * 2;
  for (let k = 0; k < 5; k++) {
    if (at.length === 2 && has(k) && has(k + 1)) return k * 2 + 1;
    if (at.length === 2 && has(k - 1) && has(k + 1)) return k * 2;
    if (at.length === 3 && has(k - 1) && has(k) && has(k + 1)) return k * 2;
    if (at.length === 3 && has(k) && has(k + 1) && has(k + 3)) return k * 2 + 1;
  }
}
const ORDER = [...JUTSU_IDS].sort((a, b) => tenth(a) - tenth(b));

/**
 * The jutsu chart: five elements in the middle, their mixes of two around them and their mixes of three outside,
 * lit up by what the player holds. Picking a jutsu shows its parts, the way to it and what it builds into.
 */
export class Chart {
  /** `book` knows what the player has made in any run. */
  constructor(book) {
    this.book = book;
    this.held = [];
    this.lines = [];
    $('chart').addEventListener('click', (event) => {
      const id = event.target.closest('[data-jutsu]')?.dataset.jutsu;
      if (id !== undefined) this.pick(id === this.picked ? '' : id);
    });
    new ResizeObserver(() => this.drawLines()).observe($('chartboard'));
  }

  /** `held` is empty on the title screen. */
  open(held) {
    this.held = held;
    this.next = this.reachable();
    $('chartfound').textContent = `${this.book.found.size} of ${this.book.total} mixes and masteries found`;
    $('chartrings').innerHTML = RINGS.map((ring) =>
      `<section><h3>${ring.name}</h3>${ORDER.filter((id) => JUTSU[id].elements.length === ring.size).map((id) => this.tile(id, ring)).join('')}</section>`).join('');
    this.pick('');
  }

  /** The held jutsu with this id, if any. A part of a merge is shown as it is on its own, with `inside` for the merge. */
  has(id) {
    const held = holderOf(this.held, id);
    if (!held || !isMerged(held)) return held;
    return { id, path: partsOf(held).find((p) => p.id === id).path, levels: Object.fromEntries(JUTSU[id].elements.map((e) => [e, held.levels[e]])), mastered: true, inside: held };
  }

  /** Every mix one step away: from two held jutsu of the same tier, or with elements still to be learned. Ready ones come first. */
  reachable() {
    const learn = ELEMENTS.filter((id) => !this.has(id)).map((id) => ({ ...jutsuAt(id), unknown: true }));
    const all = [...this.held, ...learn], single = this.held.some((t) => !isMix(t.id));
    const list = all.flatMap((a, k) => all.slice(k + 1).filter((b) => tierOf(a.id) === tierOf(b.id) && !(single && a.unknown && b.unknown)).flatMap((b) =>
      outcomes(a, b).map((id) => ({ a, b, id, ready: !a.unknown && !b.unknown && canCombine(a, b), wait: !!(a.unknown || b.unknown) }))));
    return list.filter((n) => !n.wait || !this.has(n.id)).sort((p, q) => q.ready - p.ready || p.wait - q.wait || forceOf(q.a) + forceOf(q.b) - forceOf(p.a) - forceOf(p.b));
  }

  /** One jutsu on its ring. Its class says whether it is held, ready to make, close or far. */
  tile(id, ring) {
    const held = this.has(id), angle = (tenth(id) / 10) * Math.PI * 2 - Math.PI / 2, option = this.next.find((n) => n.id === id);
    const state = held ? 'have' : option?.ready ? 'now' : option || !isMix(id) ? 'close' : 'far', note = held ? sides(held) : option?.ready ? '<small>Ready</small>' : '';
    const place = `--x:${(50 + Math.cos(angle) * ring.across).toFixed(2)}%;--y:${(50 + Math.sin(angle) * ring.down).toFixed(2)}%`;
    return `<button class="tile ${state}" data-jutsu="${id}" aria-pressed="false" style="${place};--c:${JUTSU[id].color}">${held ? emblemOf(held) : emblem(id)}<b>${held ? title(held) : name(id)}</b>${note}</button>`;
  }

  /** Selects a jutsu, or none with '', and lights up what belongs to it. */
  pick(id) {
    this.picked = id;
    const now = this.next.filter((n) => n.ready), grows = id ? JUTSU_IDS.filter((big) => JUTSU[big].elements.length === JUTSU[id].elements.length + 1 && JUTSU[id].elements.every((e) => JUTSU[big].elements.includes(e))) : [];
    const parts = this.partsOf(id);
    this.lines = id
      ? [...parts.filter(isMix).flatMap((to) => this.partsOf(to).map((from) => ({ from, to, kind: 'part' }))), ...parts.map((from) => ({ from, to: id, kind: 'way' })), ...grows.map((to) => ({ from: id, to, kind: 'into' }))]
      : (now.length ? now.slice(0, 4) : this.next.filter((n) => !n.wait)).flatMap((n) => [n.a.id, n.b.id].filter((from) => from !== n.id).map((from) => ({ from, to: n.id, kind: n.ready ? 'way' : 'wait' })));
    const lit = new Set([id, ...this.lines.flatMap((l) => [l.from, l.to])]);
    $('chartrings').classList.toggle('picked', !!id);
    for (const tile of $('chartrings').querySelectorAll('.tile')) {
      tile.setAttribute('aria-pressed', tile.dataset.jutsu === id);
      tile.classList.toggle('lit', lit.has(tile.dataset.jutsu));
    }
    $('chartpanel').innerHTML = id ? this.about(id, grows) : this.nextUp();
    $('chartpanel').scrollTop = 0;
    this.drawLines();
    if (id) $('chartrings').querySelector(`[data-jutsu="${id}"]`).scrollIntoView({ block: 'nearest' });
  }

  /** Every jutsu of the tier below that can go into `id`; none for an element. */
  partsOf(id) { return id && isMix(id) ? [...new Set(waysToMake(id).flat())] : []; }

  // ---- The panel --------------------------------------------------------

  /** The panel with nothing selected: what to aim for next. */
  nextUp() {
    const rising = this.held.filter((t) => nextStep(t)), rows = this.next.slice(0, this.held.length ? 7 : 5);
    return `${rising.length ? `<h3>Your mixes grow at</h3><ul class="grow">${rising.map((t) => `<li>${emblemOf(t, 'small')}<span><b>${title(t)}</b><small>${nextStep(t)}</small></span></li>`).join('')}</ul>` : ''}
      <h3>${this.held.length ? 'What you can make next' : 'Mix any two elements'}</h3><ul class="steps">${rows.map((n) => this.step(n)).join('')}</ul>
      <p>Only jutsu of the same tier mix: two elements at level 3 make tier 2, and two of tier 2 at level 4 make tier 3. Raise every element in a mix to 5 to master it. A mastered tier 3 jutsu then takes one of two ultimate forms, and two of those merge into one that is both. Pick any jutsu to see what it needs.</p>`;
  }

  /** The panel for one jutsu: what it does at each step, how to make it and what it builds into. */
  about(id, grows) {
    const held = this.has(id), { elements, text, deep, master, levels } = JUTSU[id], mix = isMix(id);
    const known = mix ? `<ol class="path">
        <li class="${held ? 'done' : ''}"><b>Fused</b><span>${text}</span></li>
        <li class="${held && growth(held).step >= 4 ? 'done' : ''}"><b>All at 4</b><span>${deep}</span></li>
        <li class="${held?.mastered ? 'done' : ''}" style="--c:${master.color}"><b>All at 5</b><span><strong>${master.name}.</strong> ${master.text}</span></li>${tierOf(id) === 3 ? `<li class="${held?.path ? 'done' : ''}" style="--c:${master.color}"><b>Ultimate</b><span>Choose one, for good:${ULTIMATES[id].map((u) => `<span class="way2${held?.path === u.id ? ' mine' : ''}"><strong>${u.name}</strong> (${u.art ? 'press' : 'always on'}). ${u.text}</span>`).join('')}</span></li>` : ''}</ol>`
      : `<ol class="path">${levels.map((line, k) => `<li class="${held && held.levels[id] > k ? 'done' : ''}"><b>Level ${k + 1}</b><span>${line}</span></li>`).join('')}</ol>`;
    return `<div class="about">${held ? emblemOf(held, 'large') : emblem(id, 'large')}<div><h3>${held ? title(held) : name(id)}</h3><small>Tier ${tierOf(id)}. ${mix ? `${listed(elements.map(name))}. ` : ''}${effectText(id)}.</small></div><button data-jutsu="" aria-label="Clear">Clear</button></div>
      ${held ? sides(held, { named: true }) : ''}${held?.inside ? `<p><b>Merged into ${title(held.inside)}.</b> ${mergeStory(held.inside).join(' ')}</p>` : ''}${held && nextStep(held) ? `<p><b>Next.</b> ${nextStep(held)}</p>` : ''}${known}
      ${mix && !held ? `<h3>${this.held.length ? 'The way from what you have' : 'What it needs'}</h3>${this.way(id)}` : ''}
      ${mix && elements.length > 2 ? `<h3>Ways to make it</h3><ul class="ways">${waysToMake(id).map((pair) => `<li>${pair.map((p) => this.link(p)).join('<i>+</i>')}</li>`).join('')}</ul>
        <h3>What makes each part</h3><ul class="ways">${this.partsOf(id).map((part) => `<li>${this.partsOf(part).map((p) => this.link(p)).join('<i>+</i>')}<i>=</i>${this.link(part)}</li>`).join('')}</ul>` : ''}
      ${grows.length ? `<h3>Builds into</h3><ul class="ways">${grows.map((big) => `<li><i>+</i>${this.partners(id, big).map((other) => this.link(other)).join('<i>or</i>')}<i>=</i>${this.link(big)}</li>`).join('')}</ul>` : ''}
      ${tierOf(id) === 2 ? '<p>Two tier 2 jutsu that share no element let you choose the tier 3 form, and the fourth element stays inside as an echo.</p>' : ''}
      ${tierOf(id) === 3 ? `<h3>Merging</h3><p>Once it has its ultimate form it can merge with another tier 3 jutsu that has one. Both keep their attacks and their ultimate forms. Its part: hits of the other set off ${MERGES[id].spark}.${ULTIMATES[id].filter((u) => u.art).map((u) => ` Beside another pressed form, ${u.name} becomes this: ${MERGES[id].escort[0].toLowerCase()}${MERGES[id].escort.slice(1)}`).join('')}</p>` : ''}`;
  }

  /** What `id` has to be mixed with to make `big`. */
  partners(id, big) { return waysToMake(big).filter((pair) => pair.includes(id)).map(([a, b]) => (a === id ? b : a)); }

  /** What to mix, what to raise first and what to learn: the two parts, and what each of them still needs. */
  way(id) {
    const { parts } = wayTo(id, this.held);
    const need = ({ id, held, ready, parts }) => {
      if (ready) return 'Ready';
      if (held) return `Raise ${listed(waiting(held))}`;
      if (!isMix(id)) return `Learn it from a card and raise it to level ${COMBINE_LEVEL}`;
      return `Mix ${listed(parts.map((p) => `${name(p.id)} (${p.ready ? 'ready' : p.held ? `at ${p.held.level}` : 'to learn'})`))}`;
    };
    const rows = parts.map((p) => `<li class="${p.ready ? 'have' : ''}">${p.held ? emblemOf(p.held, 'small') : emblem(p.id, 'small')}<span><b>${p.held ? title(p.held) : name(p.id)}</b><small>${need(p)}</small></span></li>`);
    const now = [parts, ...parts.map((p) => p.parts)].find((pair) => pair.length && pair.every((p) => p.ready)); // the first mix that can be made on the spot
    const form = now && outcomes(now[0].held, now[1].held)[0];
    return `<ul class="grow">${rows.join('')}</ul>${now ? `<button data-pair="${now[0].id}+${now[1].id}" data-form="${form}">Combine into ${name(form)}</button>` : ''}`;
  }

  /** A button that jumps to another jutsu. */
  link(id) { return `<button data-jutsu="${id}" class="${this.has(id) ? 'have' : ''}">${emblem(id, 'small')}${name(id)}</button>`; }

  /** One line of the list of mixes: this and this make that. */
  step({ a, b, id, ready }) {
    const half = (t) => `<span class="half">${emblemOf(t, 'small')}<span>${title(t)}<small>${t.unknown ? (this.held.length ? 'Learn' : '') : waiting(t).length ? `Raise ${listed(waiting(t))}` : 'Ready'}</small></span></span>`;
    const grows = id === a.id || id === b.id;
    return `<li class="${ready ? 'ready' : ''}">${half(a)}<i>+</i>${half(b)}<i>=</i><span class="half end">${emblem(id, 'small')}<span>${name(id)}<small>${tierOf(a.id) === 3 ? 'Merges both' : grows ? 'Grows' : `Then ${look(`${id}-m`).name}`}</small></span></span>${ready ? `<button data-pair="${a.id}+${b.id}" data-form="${id}">Combine</button>` : ''}</li>`;
  }

  // ---- The lines --------------------------------------------------------

  /** From the middle of one tile to the middle of the next; the tiles lie on top. */
  drawLines() {
    const board = $('chartrings'), origin = board.getBoundingClientRect();
    if (!origin.width) return;
    const middle = (id) => {
      const r = board.querySelector(`[data-jutsu="${id}"] .emblem`).getBoundingClientRect();
      return `${(r.left + r.width / 2 - origin.left).toFixed(1)} ${(r.top + r.height / 2 - origin.top).toFixed(1)}`;
    };
    const round = getComputedStyle(board.querySelector('.tile')).position === 'absolute'; // rows on a phone held upright
    const rings = round ? RINGS.map(({ across, down }) => `<ellipse cx="50%" cy="50%" rx="${across}%" ry="${down}%"/>`).join('') : '';
    $('chartlines').innerHTML = rings + this.lines.map(({ from, to, kind }) => `<path class="${kind}" style="--c:${JUTSU[kind === 'into' ? to : from].color}" d="M${middle(from)}L${middle(to)}"/>`).join('');
  }
}
