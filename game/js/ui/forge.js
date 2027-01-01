/**
 * The words and rows of the combining panel, and the player's record of what they have made.
 */
import { ECHOES, forceOf, growth, powerOf } from '../data/growth.js';
import { effectText, isMix, JUTSU, JUTSU_IDS, MAX_LEVEL, mixLevel, tierOf } from '../data/jutsu.js';
import { holderOf, mergeStory } from '../data/merges.js';
import { outcomes } from '../data/mixing.js';
import { choosesPath } from '../data/ultimates.js';
import { applyCombine, canCombine } from '../sim/progression.js';
import { emblem, emblemOf, listed, lookOf, sides, title } from './parts.js';

/** "Fire and Water". */
const names = (elements) => listed(elements.map((e) => JUTSU[e].name));
/** Growth from `before` to `after`, in whole percent. */
const percent = (after, before) => Math.round((after / before - 1) * 100);

/** Remembers which mixes and mastered forms the player has made, across runs. */
export class Book {
  /** `found` comes from an earlier visit, and `save` is called with the whole list after every discovery. */
  constructor(found, save) {
    this.found = new Set(found.filter((id) => this.has(id)));
    this.save = save;
  }

  has(id) { return JUTSU_IDS.includes(id.replace('-m', '')); }
  knows(id) { return this.found.has(id); }

  /** Notes a held jutsu. Returns true if it, or its mastered form, was never made before. */
  add(held) {
    const news = [held.id, ...(growth(held).mastered ? [`${held.id}-m`] : [])].filter((id) => isMix(held.id) && !this.knows(id));
    for (const id of news) this.found.add(id);
    if (news.length) this.save([...this.found]);
    return news.length > 0;
  }

  get total() { return JUTSU_IDS.filter(isMix).length * 2; }
}

/** All pairs of held jutsu of the same tier: those that can combine now, then those that cannot yet. */
export function pairs(held) {
  const list = [];
  held.forEach((a, k) => held.slice(k + 1).forEach((b) => { if (tierOf(a.id) === tierOf(b.id)) list.push({ a, b, ready: canCombine(a, b) }); }));
  return list.sort((p, q) => q.ready - p.ready || tierOf(q.a.id) - tierOf(p.a.id));
}

/** What still has to rise before a jutsu can be mixed: "Fire to 3". */
export const waiting = (t) => Object.keys(t.levels).filter((e) => t.levels[e] < mixLevel(t.id)).map((e) => `${JUTSU[e].name} to level ${mixLevel(t.id)}`);
/** True when only the choice of an ultimate form is missing. */
const undecided = (t) => !waiting(t).length && tierOf(t.id) === 3 && choosesPath({ ...t, mastered: true });

/** What a mix waits for before its next step, in words. Empty for a mastered one. */
export function nextStep(t) {
  const { elements, deep, master } = JUTSU[t.id], { step, mastered } = growth(t);
  if (mastered || !isMix(t.id)) return '';
  const goal = step < 4 ? 4 : MAX_LEVEL, low = elements.filter((e) => t.levels[e] < goal);
  return `${names(low)} at ${goal}: ${goal === 4 ? `${deep.toLowerCase().replace(/\.$/, '')}${tierOf(t.id) === 2 ? ', and it can mix into tier 3' : ''}` : `becomes ${master.name}${tierOf(t.id) === 3 ? ', and you choose its ultimate form' : ''}`}.`;
}

/** What a jutsu without a partner of its own tier waits for. */
export function lonely(held) {
  const alone = [1, 2, 3].map((tier) => held.filter((t) => tierOf(t.id) === tier)).filter((list) => list.length === 1).flat();
  return alone.map((t) => {
    const need = { 1: 'needs another element from a card.', 2: 'needs another tier 2 jutsu. Mix two more elements.', 3: t.path ? 'has its ultimate form. Master a second tier 3 jutsu to merge the two.' : 'takes its ultimate form once every element is at 5.' }[tierOf(t.id)];
    return `<li>${emblemOf(t, 'small')}<span><b>${title(t)}</b> ${need}</span></li>`;
  }).join('');
}

/** One row per pair, with what it makes and a button for each result. */
export function pairRows(held, book) {
  return pairs(held).map(({ a, b, ready }) => {
    const forms = outcomes(a, b), best = forceOf(a) > forceOf(b) ? a : b;
    const results = forms.map((id) => {
      const known = book.knows(id), merging = tierOf(a.id) === 3, old = merging ? null : holderOf(held, id);
      const made = ready ? applyCombine(held, a.id, b.id, id).made : null;
      if (made && merging) return `<div class="result">${emblemOf(made)}<span><b>${title(made)} <i class="tier">Merge</i></b><small><span class="gain">+${percent(powerOf(made), powerOf(a) + powerOf(b))}% power</span> over both apart, and a free slot</small><small>${mergeStory(made).join(' ')}</small>${sides(made)}</span><button data-pair="${a.id}+${b.id}" data-form="${id}">Merge</button></div>`;
      if (merging) return `<div class="result">${emblem(id)}<span><b>Merge both</b><small>Each keeps its attack and its ultimate form, and they set each other off.</small></span></div>`;
      const outcome = made
        ? `<span class="gain">+${percent(forceOf(made), forceOf(old ?? best))}% power</span> over ${title(old ?? best)}`
        : old ? `Feeds your ${title(old)}` : JUTSU[id].text;
      const after = made && (growth(made).complete ? 'All five elements at 5: its secret art becomes the Five-Element Seal.' : growth(made).mastered ? `Mastered at once. ${JUTSU[id].master.text}${tierOf(id) === 3 ? made.path ? ' It keeps its ultimate form.' : ' Then you choose its ultimate form.' : ''}` : old ? nextStep(made) : `${JUTSU[id].text} ${nextStep(made)}`);
      return `<div class="result">${made ? emblemOf(made) : emblem(id)}<span><b>${made ? title(made) : JUTSU[id].name} <i class="tier">Tier ${tierOf(id)}</i>${known ? '' : ' <em>Not made yet</em>'}</b><small>${outcome}</small>${after ? `<small>${after}</small>` : ''}${made ? sides(made) : ''}</span>${ready ? `<button data-pair="${a.id}+${b.id}" data-form="${id}">Combine</button>` : ''}</div>`;
    }).join('');
    const wait = ready ? '' : `<small class="wait">${[[a, b].flatMap(waiting)].filter((w) => w.length).map((w) => `Raise ${listed(w)}`)}${[a, b].filter(undecided).map((t) => ` Choose the ultimate form of ${title(t)}`)}</small>`;
    const choice = ready && forms.length > 1 ? `<small class="wait">${tierOf(a.id) === 3 ? 'Choose the form you take on. The other one comes along.' : 'Choose its form. It keeps every element.'}</small>` : '';
    return `<li class="${ready ? 'ready' : ''}"><span class="pair">${emblemOf(a)}<i>+</i>${emblemOf(b)}</span><div class="results">${choice}${results}${wait}</div></li>`;
  }).join('');
}

/** What grew in a jutsu, from its numbers before and after. */
export function gains(before, after) {
  const more = (after.count ?? 0) - (before.count ?? 0), rows = [['damage', 'damage'], ['size', 'size'], ['haste', 'speed']];
  const list = rows.map(([stat, word]) => [percent(after[stat], before[stat]), word]).filter(([n]) => n > 0).map(([n, word]) => `+${n}% ${word}`);
  if (more > 0) list.push(`+${more} at once`);
  if (after.crit > before.crit + 1e-6) list.push(`+${Math.round((after.crit - before.crit) * 100)}% double damage`);
  return list;
}

/** The moment of combining: the halves crash together and the result bursts out, with what it brings. */
export function madeText({ made, kind, before, after, card }, from, fresh) {
  const { mastered, complete, absorbed } = growth(made), { text, master } = JUTSU[made.id];
  const { color, second } = lookOf(made), grown = kind === 'grown', best = forceOf(from[0]) > forceOf(from[1]) ? from[0] : from[1], merging = kind === 'merged';
  const news = merging ? [`+${percent(powerOf(made), powerOf(from[0]) + powerOf(from[1]))}% power over both apart`, 'One slot is free'] : grown ? gains(before.stats, after.stats) : [`+${percent(forceOf(made), forceOf(best))}% power over ${title(best)}`];
  const story = merging ? mergeStory(made).join(' ') : [
    grown ? `${listed(from.filter((t) => t.id !== made.id).map(title))} flows into ${JUTSU[made.id].name}.` : `${listed(from.map(title))} become ${title(made)}.`,
    mastered ? `${master.text}${tierOf(made.id) === 3 && !made.path ? ' Now choose its ultimate form.' : ''}` : grown ? '' : `${text} ${effectText(made.id)}.`,
    ...absorbed.map((e) => ECHOES[e]),
    nextStep(made),
    !grown && tierOf(made.id) === 2 ? 'Raise it to 4 and mix it with another tier 2 jutsu to reach tier 3.' : '',
  ].filter(Boolean).join(' ');
  const badge = merging ? 'Two ultimates, one jutsu' : complete ? 'Five elements, one jutsu' : mastered ? 'Mastered' : grown ? 'Grown' : `${fresh ? 'New discovery, tier' : 'Tier'} ${tierOf(made.id)}`;
  return `<div class="fusing" style="--c:${color};--d:${second}"><div class="halves">${from.map((t) => emblemOf(t, 'large')).join('')}</div><i></i>${emblemOf(made, 'huge')}</div>
    <div class="news"><em>${badge}</em><b>${title(made)}</b><p class="gains">${[...news, `${made.art.name} is ready`, ...(card ? ['Free card'] : [])].map((n) => `<span>${n}</span>`).join('')}</p><p>${story}</p>${sides(made, { named: true })}</div>`;
}

