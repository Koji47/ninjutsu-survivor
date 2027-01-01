/**
 * What happens on level-up and when two jutsu are mixed. No World needed, so tests and the interface can try things out.
 */
import { RUN } from '../config.js';
import { BOONS, boonAmount, RARITIES } from '../data/boons.js';
import { growth } from '../data/growth.js';
import { COMBINE_LEVEL, ELEMENTS, isMix, JUTSU, MAX_LEVEL, mixLevel, tierOf } from '../data/jutsu.js';
import { holderOf, partsOf } from '../data/merges.js';
import { outcomes } from '../data/mixing.js';
import { choosesPath } from '../data/ultimates.js';
import { isReady } from './ways.js';

/**
 * Level-up and mixing rules. Pure functions over `held`, an array of { id, levels, spare, peak, path, merged }:
 * levels has the level of each element inside, spare counts levels fed past the maximum,
 * peak is the best step the mix has reached, path the ultimate form chosen for it (data/ultimates.js),
 * and merged the other tier 3 jutsu inside it (data/merges.js).
 * A card is { type: 'learn' | 'level' | 'boon', id, element?, level?, rarity?, amount? }.
 */
const WEIGHTS = { level: 3, learn: 2.6, again: 2, boon: 1 };
const LEADING = 2; // how much likelier the first card is to lead to the next mix than to raise one the player has

/** A jutsu with every element at `level`. */
export const jutsuAt = (id, level = COMBINE_LEVEL, more = {}) => settle({ id, levels: Object.fromEntries(JUTSU[id].elements.map((e) => [e, level])), spare: 0, peak: 0, ...more });

/** Brings `peak` up to date after levels have changed. */
const settle = (jutsu) => ({ ...jutsu, peak: isMix(jutsu.id) ? Math.max(jutsu.peak, growth(jutsu).step) : 0 });

/** Elements learned later in a run start closer to the level at which they can mix. */
export const learnLevel = (playerLevel) => Math.min(COMBINE_LEVEL, 1 + Math.floor(playerLevel / 10));

/** A card that raises one element of a held jutsu by a level. */
const levelCard = ({ id, levels }, element) => ({ type: 'level', id, element, level: levels[element] + 1 });

/** Every card that could be drawn now, by type. Finished elements and upgrades at their limit are left out. */
export function availableCards(held, mods, playerLevel = 1) {
  const alone = (id) => held.some((t) => t.id === id), inside = (id) => held.some((t) => t.levels[id]);
  const open = Object.keys(BOONS).filter((id) => !(mods[BOONS[id].stat] >= BOONS[id].top));
  return {
    level: held.flatMap((t) => Object.keys(t.levels).filter((e) => t.levels[e] < MAX_LEVEL).map((e) => levelCard(t, e))),
    learn: held.length < RUN.slots ? ELEMENTS.filter((id) => !alone(id)).map((id) => ({ type: 'learn', id, level: learnLevel(playerLevel), again: inside(id) })) : [],
    boon: (open.length >= RUN.cards ? open : Object.keys(BOONS)).map((id) => ({ type: 'boon', id })),
  };
}

/** Removes one entry from `pool` and returns it, more often one that `weigh` rates higher. */
function takeWeighted(pool, random, weigh) {
  let roll = random() * pool.reduce((sum, c) => sum + weigh(c), 0);
  let index = pool.findIndex((c) => (roll -= weigh(c)) < 0);
  if (index < 0) index = pool.length - 1;
  return pool.splice(index, 1)[0];
}

/** The rarity of an upgrade card. `luck` makes everything above common more likely. */
function rollRarity(random, luck) {
  const odds = Object.entries(RARITIES).map(([id, r]) => ({ id, weight: r.weight * (id === 'common' ? 1 : luck) }));
  return takeWeighted(odds, random, (r) => r.weight).id;
}

/** True for a card that raises the lowest element of a mix, which is what its next step waits for. */
function helpsMix(card, held) {
  if (card.type !== 'level' || !isMix(card.id)) return false;
  return card.level - 1 === Math.min(...Object.values(held.find((t) => t.id === card.id).levels));
}

/** True for a card on the way to the next mix: one that readies an element or a tier 2 jutsu for it, or a new one while there is no pair of elements to mix. */
function leadsUp(card, held) {
  if (card.type === 'level') return tierOf(card.id) < 3 && card.level <= mixLevel(card.id);
  return held.filter((t) => tierOf(t.id) === 1).length < 2;
}

/** Three cards: one for your jutsu, one upgrade, and one that can be either. The first one always leads to a mix or raises one, if it can. */
export function drawCards({ held, mods, level, luck = 1, random = Math.random }) {
  const pools = availableCards(held, mods, level);
  const jutsu = [...pools.level, ...pools.learn];
  const weigh = (c) => (c.again ? WEIGHTS.again : WEIGHTS[c.type]);
  const boon = () => {
    const rarity = rollRarity(random, luck);
    const card = takeWeighted(pools.boon, random, (c) => (BOONS[c.id].only ? (BOONS[c.id].only === rarity ? 2 : 0) : 1));
    const grade = BOONS[card.id].only ?? rarity;
    return { ...card, rarity: grade, amount: boonAmount(card.id, grade) };
  };
  const cards = [], helpful = jutsu.filter((c) => leadsUp(c, held) || helpsMix(c, held));
  if (helpful.length) {
    cards.push(takeWeighted(helpful, random, (c) => weigh(c) * (leadsUp(c, held) ? LEADING : 1)));
    jutsu.splice(jutsu.indexOf(cards[0]), 1);
  }
  while (cards.length < RUN.cards) {
    const wantsJutsu = cards.length === 0 || (cards.length === 2 && random() < 0.6);
    cards.push(wantsJutsu && jutsu.length ? takeWeighted(jutsu, random, weigh) : boon());
  }
  return cards;
}

/** The new `held` after taking a learn or level card. */
export function applyCard(held, card) {
  if (card.type === 'learn') return [...held, jutsuAt(card.id, card.level)];
  if (card.type === 'level') return held.map((t) => (t.id === card.id ? settle({ ...t, levels: { ...t.levels, [card.element]: card.level } }) : t));
  return held;
}

/** Only jutsu of the same tier mix, and only once every element in them is ready. A tier 3 jutsu has to take its ultimate form first. */
export const canCombine = (a, b) => a.id !== b.id && tierOf(a.id) === tierOf(b.id) && isReady(a) && isReady(b) && ![a, b].some((t) => tierOf(t.id) === 3 && choosesPath({ ...t, mastered: true }));

/**
 * The new `held` after mixing two of its entries into `form`, one of their outcomes:
 * { held, made, kind }. `kind` is 'new' for a jutsu the player did not have, 'merged' for two of tier 3, else 'grown'.
 * Levels of an element that both sides have add up, and whatever goes past the maximum becomes spare strength.
 */
export function applyCombine(held, idA, idB, form) {
  const [a, b] = [idA, idB].map((id) => held.find((t) => t.id === id));
  if (!a || !b || !canCombine(a, b)) return null;
  const choices = outcomes(a, b), id = form ?? choices[0];
  if (!choices.includes(id)) return null;
  const merging = tierOf(a.id) === 3, old = merging ? [a, b].find((t) => t.id === id) : holderOf(held, id);
  const parts = [...new Set([a, b, old])].filter(Boolean); // a second one of the same jutsu joins in, also inside a merge
  const levels = {};
  for (const part of parts) for (const [e, level] of Object.entries(part.levels)) levels[e] = (levels[e] ?? 0) + level;
  let spare = parts.reduce((sum, t) => sum + (t.spare ?? 0), 0);
  for (const e of Object.keys(levels)) {
    spare += Math.max(0, levels[e] - MAX_LEVEL);
    levels[e] = Math.min(MAX_LEVEL, levels[e]);
  }
  const merged = merging ? [old, ...parts].flatMap(partsOf).filter((p, k, all) => p.id !== id && all.findIndex((q) => q.id === p.id) === k) : old?.merged;
  const made = settle({ id: old?.id ?? id, levels, spare, path: old?.path, merged, peak: Math.max(...parts.map((t) => t.peak ?? 0)) }); // ultimate forms stay with their jutsu
  return { held: [...held.filter((t) => !parts.includes(t)), made], made, kind: merging ? 'merged' : old ? 'grown' : 'new' };
}
