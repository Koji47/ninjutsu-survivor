import { JUTSU, JUTSU_IDS, MAX_FORM } from './jutsu.js';

/**
 * Mixing puts the elements of two jutsu together, and both must be of the same tier: two elements make a
 * tier 2 jutsu, two of tier 2 make one of tier 3, and two of tier 3 become one that has absorbed more. The order never matters.
 */
const keyOf = (elements) => [...elements].sort().join('+');
const BY_ELEMENTS = new Map(JUTSU_IDS.map((id) => [keyOf(JUTSU[id].elements), id]));

/** The jutsu made of exactly these elements. */
export const jutsuOf = (elements) => BY_ELEMENTS.get(keyOf(elements));

/** Everything in either list, once. */
const union = (a, b) => [...new Set([...a, ...b])];

/**
 * What two jutsu can become: usually one id. `a` and `b` are { id, levels }, where levels has a number for each
 * element. With more than three elements in all, a jutsu that already has three keeps its
 * form and absorbs the rest, and two that share nothing let the player pick any form their elements allow.
 */
export function outcomes(a, b) {
  const elements = union(Object.keys(a.levels), Object.keys(b.levels));
  if (elements.length <= MAX_FORM) return [jutsuOf(elements)];
  const full = union([a.id], [b.id]).filter((id) => JUTSU[id].elements.length === MAX_FORM);
  return full.length ? full : JUTSU_IDS.filter((id) => JUTSU[id].elements.length === MAX_FORM && JUTSU[id].elements.every((e) => elements.includes(e)));
}
