/**
 * The guide, opened from the title screen and the pause menu: everything there is to know, one tab for each subject.
 * Its words are in data/guide.js, and everything else is read from the same tables the game runs on.
 */
import { RUN } from '../config.js';
import { ARTS } from '../data/arts.js';
import { BOONS, RARITIES } from '../data/boons.js';
import { CAPTAIN_RULES, CAPTAINS } from '../data/captains.js';
import { ENEMIES, EVENTS, GATES, WAVES } from '../data/enemies.js';
import { GIFTS } from '../data/growth.js';
import { BOSSES, CHAPTERS, CONDITIONS, DEMONS, PICKUPS } from '../data/guide.js';
import { effectText, ELEMENTS, JUTSU, JUTSU_IDS, mixLevel, tierOf } from '../data/jutsu.js';
import { QUESTS, RELICS } from '../data/quests.js';
import { TROPHIES } from '../data/trophies.js';
import { MERGES } from '../data/merges.js';
import { ULTIMATES } from '../data/ultimates.js';
import { inkSprite, portrait } from '../render/atlas.js';
import { STYLE } from '../render/style.js';
import { $, clock, emblem, listed } from './parts.js';

/** A place for a drawing. `paint` fills it in once the page exists. */
const picture = (sprite, color = '') => `<span class="picture" data-sprite="${sprite}" data-color="${color}"></span>`;
/** One thing with a picture or an emblem on the left and words on the right. */
const entry = (face, name, text, note = '') => `<li>${face}<div><b>${name}</b><p>${text}</p>${note ? `<small>${note}</small>` : ''}</div></li>`;
const entries = (rows, kind = '') => `<ul class="entries ${kind}">${rows.join('')}</ul>`;
/** An emblem for anything with a kanji and a colour. */
const badge = ({ kanji, color }) => `<span class="emblem" style="--c:${color};--d:${color}" lang="ja" aria-hidden="true">${kanji}</span>`;
const section = (heading, body, lead = '') => `<section><h3>${heading}</h3>${lead ? `<p class="lead">${lead}</p>` : ''}${body}</section>`;
/** "Fire + Wind", with their emblems. */
const recipe = (ids) => `<span class="recipe">${ids.map((id) => `<span>${emblem(id, 'small')}${JUTSU[id].name}</span>`).join('<i>+</i>')}</span>`;

const tier = (n) => JUTSU_IDS.filter((id) => tierOf(id) === n);
/** When a demon or boss first shows up, in seconds. */
const firstSeen = (id) => Math.min(...WAVES.filter((w) => w.mix[id]).map((w) => w.from), ...EVENTS.filter((e) => e.type === id).map((e) => e.at));
const minutes = RUN.length / 60;

/** The contents of each tab, as HTML. */
const PAGES = {
  basics: () => [
    section('The goal', `<p>Survive the night parade for ${minutes} minutes, then defeat the Oni King. Move, dodge and collect XP. Your jutsu cast themselves, and you choose how they grow.</p>`),
    section('How a run grows', `<ol class="climb">
      <li><b>Learn</b>Start with one element and learn others from cards. You can hold ${RUN.slots} jutsu.</li>
      <li><b>Mix</b>Two elements at level ${mixLevel('fire')} make a tier 2 jutsu.</li>
      <li><b>Mix again</b>Two tier 2 jutsu with every element at ${mixLevel('steam')} make a tier 3 jutsu.</li>
      <li><b>Ultimate form</b>Raise every element of a tier 3 jutsu to ${mixLevel('dragon')} and choose one of its two ultimate forms.</li>
    </ol>`, 'Mixing is how you win. Only jutsu of the same tier mix, and a mix keeps every level you put in.'),
    section('Controls', `<table><thead><tr><th></th><th>Keyboard</th><th>Touch</th></tr></thead><tbody>
      <tr><th>Move</th><td><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or arrows</td><td>Drag anywhere</td></tr>
      <tr><th>Secret arts</th><td><kbd>1</kbd> to <kbd>${RUN.slots}</kbd></td><td>Round buttons</td></tr>
      <tr><th>Shadow Step</th><td><kbd>Space</kbd></td><td>Its round button</td></tr>
      <tr><th>Combine jutsu</th><td><kbd>C</kbd></td><td>Combine button</td></tr>
      <tr><th>Jutsu chart</th><td><kbd>E</kbd></td><td>Chart button</td></tr>
      <tr><th>Reroll cards</th><td><kbd>R</kbd></td><td>Reroll button</td></tr>
      <tr><th>Pause</th><td><kbd>Esc</kbd> or <kbd>P</kbd></td><td>Pause button</td></tr>
    </tbody></table>`),
    section('Secret arts', '<p>Every jutsu has a secret art: a big move on a round button that you press when it is ready. Arts that carry you go the way you are moving or facing, and you stay where they end.</p>'),
    section('Staying alive', `<ul class="tips">
      <li>Red shapes on the ground show where an attack will land. Leave them.</li>
      <li>Keep moving, and circle the crowd so it stays on one side of you.</li>
      <li>You cannot be hurt during most secret arts that move you. Use them to escape.</li>
      <li>When two jutsu are ready to mix, a red Combine button appears.</li>
    </ul>`),
  ],

  elements: () => [
    section('The five elements', entries(ELEMENTS.map((id) => entry(emblem(id, 'large'), JUTSU[id].name, JUTSU[id].levels[0], `${effectText(id)}. Secret art, ${ARTS[id].name}: ${ARTS[id].text}`))), 'You pick one to start with.'),
    section('What each element adds', entries(ELEMENTS.map((id) => entry(emblem(id), JUTSU[id].name, `${GIFTS[id].text[0].toUpperCase()}${GIFTS[id].text.slice(1)}.`)), 'tight'), 'Every level of an element also gives the jutsu it is in:'),
    section('Tier 2: two elements', entries(tier(2).map((id) => entry(emblem(id, 'large'), JUTSU[id].name, JUTSU[id].text, recipe(JUTSU[id].elements)))), `Both elements must be at level ${mixLevel('fire')}. Raise them to 5 and the jutsu is mastered: it gets a new name and a new power.`),
    section('What hits do', `<dl class="terms">${Object.values(CONDITIONS).map(({ name, text }) => `<div><dt>${name}</dt><dd>${text}</dd></div>`).join('')}</dl>`),
  ],

  forms: () => [
    section('Tier 3 and its ultimate forms', entries(tier(3).map((id) => {
      const { name, text, elements, color } = JUTSU[id];
      const paths = ULTIMATES[id].map((u) => `<div style="--c:${color}"><em>${u.art ? 'Press it' : 'Always on'}</em><b>${u.name}</b><p>${u.text}</p></div>`).join('');
      return `<li>${emblem(id, 'large')}<div><b>${name}</b><p>${text}</p><small>${recipe(elements)}</small></div><div class="paths">${paths}</div></li>`;
    }), 'wide'), `Mix any two tier 2 jutsu that hold these elements between them, with every element at ${mixLevel('steam')}. At ${mixLevel('dragon')} you choose one ultimate form and keep it for the run.`),
    section('Merging two ultimates', `<ul class="tips">
      <li>Two tier 3 jutsu that both have their ultimate form can merge into one. It takes one slot, and it is stronger than the two apart.</li>
      <li>Both keep their attacks, and hits of each one set off a piece of the other.</li>
      <li>Forms that are always on stay on. Of two forms you press, you choose which one you take on, and the other comes along beside you.</li>
      <li>A merge can take in more ultimates later. With all five elements inside it is stronger still.</li>
    </ul><br>${entries(tier(3).map((id) => entry(emblem(`${id}-m`), JUTSU[id].name, `Lends ${MERGES[id].spark}.`, `Beside another pressed form: ${MERGES[id].escort}`)), 'tight')}`),
  ],

  demons: () => [
    section('The night parade', entries(Object.entries(DEMONS).map(([id, { name, text }]) => {
      const seen = firstSeen(id), notes = [ENEMIES[id].flies && 'Flies', Number.isFinite(seen) && (seen ? `From ${clock(seen)}` : 'From the start')].filter(Boolean);
      return entry(picture(id), name ?? ENEMIES[id].name, text, notes.join('. '));
    })), 'In the order they arrive. All of them grow stronger through the night.'),
    section('Demon gates', entries([entry(picture('torii'), 'Cursed gate', `Demons pour out of it. Stand inside for ${GATES.sealTime} seconds to seal it. That gives you a reroll, XP, some health and a blast around the gate. After ${GATES.lasts} seconds it breaks, and an elite comes through.`, `From ${clock(GATES.first)}, about every ${GATES.every} seconds. The mini map shows where.`)])),
  ],

  elites: () => [
    section('Elites', entries(Object.values(CAPTAINS).map((c) => entry(badge(c), c.title, c.text))), `Every ${CAPTAIN_RULES.every} seconds an elite, called a captain, joins the crowd: a giant oni or ox demon with one of these powers. It always leaves a magnet and a trophy.`),
    section('Trophies', entries(Object.values(TROPHIES).filter((t) => !t.great).map((t) => entry(badge(t), t.name, t.text(t.gain[0]))), 'tight'), 'The first ones are always Shadow Step and Another Dash.'),
    section('Bosses', entries(Object.entries(BOSSES).map(([id, text]) => entry(picture(id), ENEMIES[id].name, text, `Arrives at ${clock(firstSeen(id))}`)), 'big'), 'Each one leaves a magnet, food, two rerolls and a choice of three great trophies. Pushing, freezing and holding do not work on them.'),
  ],

  pickups: () => [
    section('On the ground', entries(PICKUPS.map(({ sprite, color, name, text }) => entry(picture(sprite, color), name, text))), 'Walk close to things to pick them up. Ordinary demons only rarely leave more than XP.'),
  ],

  upgrades: () => [
    section('Cards', entries(Object.values(BOONS).map((b) => entry(badge({ ...b, color: '#55504a' }), b.name, b.text(b.add))), 'tight'), `Each level gives a choice of ${RUN.cards} cards: a new element, a level for one you have, or one of these. Rare ones are ${RARITIES.rare.worth} times as strong and epic ones ${RARITIES.epic.worth} times. You start with ${RUN.rerolls} rerolls for new cards.`),
    section('Side quests', entries(Object.values(QUESTS).map((q) => `<li><div><b>${q.name}</b><p>${q.text}</p></div></li>`), 'tight'), 'They appear at the top left, one at a time. Finish one in time to choose a unique ability.'),
    section('Unique abilities', entries(Object.values(RELICS).map((r) => entry(badge(r), r.name, r.text)), 'tight')),
  ],
};

/** The guide screen. Each tab is built the first time it is opened. */
export class Guide {
  constructor() {
    this.tab = CHAPTERS[0].id;
    $('guidetabs').innerHTML = CHAPTERS.map(({ id, name }) => `<button role="tab" id="tab-${id}" data-chapter="${id}" aria-controls="guidepage">${name}</button>`).join('');
    $('guidetabs').addEventListener('click', (event) => {
      const id = event.target.closest('[data-chapter]')?.dataset.chapter;
      if (id) this.open(id);
    });
    $('guidetabs').addEventListener('keydown', (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      const at = CHAPTERS.findIndex((c) => c.id === this.tab);
      this.open(CHAPTERS[(at + step + CHAPTERS.length) % CHAPTERS.length].id);
      $(`tab-${this.tab}`).focus();
    });
  }

  /** Shows one tab, from its top. */
  open(id = this.tab) {
    this.tab = id;
    for (const button of $('guidetabs').children) {
      const on = button.dataset.chapter === id;
      button.setAttribute('aria-selected', on);
      button.tabIndex = on ? 0 : -1;
      if (on) button.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
    const page = $('guidepage');
    page.setAttribute('aria-labelledby', `tab-${id}`);
    page.innerHTML = PAGES[id]().join('');
    page.scrollTop = 0;
    for (const spot of page.querySelectorAll('[data-sprite]')) spot.append(this.paint(spot.dataset));
  }

  /** A drawing straight from the game. */
  paint({ sprite, color }) {
    if (color) return portrait(sprite, { tint: STYLE.magic[color], hot: STYLE.hot, ink: STYLE.outline.color });
    const canvas = inkSprite(sprite, 0, 2.5);
    canvas.setAttribute('aria-hidden', 'true');
    return canvas;
  }
}
