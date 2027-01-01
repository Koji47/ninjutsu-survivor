import { JUTSU, JUTSU_IDS, MAX_FORM } from './jutsu.js';
import { leads } from './merges.js';

/**
 * Mixing puts the elements of two jutsu together, and both must be of the same tier: two elements make a
 * tier 2 jutsu, two of tier 2 make one of tier 3, and two of tier 3 merge into one that is both (data/merges.js). The order never matters.
 */
const keyOf = (elements) => [...elements].sort().join('+');
const BY_ELEMENTS = new Map(JUTSU_IDS.map((id) => [keyOf(JUTSU[id].elements), id]));

/** The jutsu made of exactly these elements. */
export const jutsuOf = (elements) => BY_ELEMENTS.get(keyOf(elements));

/** Everything in either list, once. */
const union = (a, b) => [...new Set([...a, ...b])];

/**
 * What two jutsu can become: usually one id. `a` and `b` are { id, levels, path }, where levels has a number for each
 * element. Two of tier 2 that share nothing let the player pick any form their elements allow, and it absorbs the fourth.
 * For two of tier 3 the ids are those that can lead the merge.
 */
export function outcomes(a, b) {
  if ([a, b].every((t) => JUTSU[t.id].elements.length === MAX_FORM)) return leads(a, b);
  const elements = union(Object.keys(a.levels), Object.keys(b.levels));
  if (elements.length <= MAX_FORM) return [jutsuOf(elements)];
  return JUTSU_IDS.filter((id) => JUTSU[id].elements.length === MAX_FORM && JUTSU[id].elements.every((e) => elements.includes(e)));
}
