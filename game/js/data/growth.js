/**
 * How levels turn into strength: what each element gives, how much climbing a tier is worth, and the final numbers of a jutsu.
 */
import { ELEMENTS, isMix, JUTSU, MAX_LEVEL, tierOf } from './jutsu.js';
import { isMerged, MERGE_RULES, partsOf } from './merges.js';

/** What each level of an element above the first gives the whole jutsu, alone or mixed. */
export const GIFTS = {
  fire: { stat: 'damage', add: 0.1, text: '10% more damage' },
  water: { stat: 'size', add: 0.08, text: '8% larger' },
  wind: { stat: 'haste', add: 0.07, text: '7% faster' },
  earth: { stat: 'crack', add: 0.03, text: 'demons it hits take 3% more damage from everything' },
  lightning: { stat: 'crit', add: 0.05, text: '5% more chance to hit for double' },
};

/** When a jutsu that already has three elements takes in another, its hits set off that element's echo. */
export const ECHOES = {
  fire: 'Its hits explode in flame.',
  water: 'Its hits burst into waves that soak and push.',
  wind: 'Its hits throw cutting gusts in every direction.',
  earth: 'Its hits scatter shards of stone.',
  lightning: 'Its hits leap on as lightning.',
};
/** Seconds between the echoes of one jutsu. It takes turns through what it has absorbed; a Five-Element jutsu sets off all five at once. */
export const ECHO_EVERY = { some: 0.5, all: 0.8 };
const ECHO_DAMAGE = 13;

/** What the interface calls each step of a mix. */
export const STEPS = { 3: 'Fused', 4: 'Deepened', 5: 'Mastered' };
/** How much harder a mix hits at each step. Its attack grows as well, see `stats` in data/jutsu.js. */
const STEP_FORCE = { 3: 1, 4: 1.1, 5: 1.35 };
const TIER_FORCE = [0, 1, 1.15, 1.6]; // climbing is worth more than the elements that go into it
const LEVEL_FORCE = 0.15; // for each level above the first, averaged over the elements
/** What levels fed to elements that are already full still add: each one a little less than the last. */
const spareForce = (spare) => 1 + 0.25 * Math.log(1 + spare / 2);
const FIVE_FORCE = 1.6;

/** What hits leave behind: seconds for conditions, strength for the rest. */
const EFFECTS = { burn: 4, wet: 5, shock: 0.45, choke: 3, freeze: 1, root: 1.4, push: 260, crack: 0.15 };
const STRENGTHS = new Set(['push', 'crack']);

/**
 * Everything that follows from a jutsu's elements and their levels:
 * step       the level of its lowest element, among those that shape it
 * mastered   a mix whose elements are all at 5
 * absorbed   elements beyond the three that shape it, or that shape any part of a merge
 * complete   all five elements at 5: a Five-Element jutsu
 */
export function growth(held) {
  const { id, levels } = held, shaped = partsOf(held).flatMap((p) => JUTSU[p.id].elements);
  const { elements } = JUTSU[id], step = Math.min(...elements.map((e) => levels[e]));
  return {
    step,
    mastered: isMix(id) && step >= MAX_LEVEL,
    absorbed: Object.keys(levels).filter((e) => !shaped.includes(e)),
    complete: ELEMENTS.every((e) => levels[e] >= MAX_LEVEL),
  };
}

/** How strong a jutsu is, compared with one element at level 1. `peak` is the best step it ever reached, so a new element never weakens it. Of a merge, this is the strength of each part. */
export function forceOf(held) {
  const { id, levels, spare = 0, peak = 0 } = held, { step, complete } = growth(held);
  const all = Object.values(levels), average = all.reduce((a, b) => a + b) / all.length;
  const merged = isMerged(held), count = merged ? MERGE_RULES.force * JUTSU[id].elements.length : all.length, whole = complete ? (merged ? MERGE_RULES.complete : FIVE_FORCE) : 1;
  return count * (1 + LEVEL_FORCE * (average - 1)) * (isMix(id) ? STEP_FORCE[Math.max(3, step, peak)] : 1)
    * TIER_FORCE[tierOf(id)] * spareForce(spare) * whole * (1 + gift(levels, 'fire'));
}

/** How strong a jutsu is with all of its parts. */
export const powerOf = (held) => forceOf(held) * partsOf(held).length;

/** What one element has added to the jutsu so far, from its levels above the first. */
const gift = (levels, element) => GIFTS[element].add * Math.max(0, (levels[element] ?? 1) - 1);

/**
 * Final numbers for a held jutsu, with the player's upgrades (`mods`, see data/boons.js) applied.
 * `base` replaces the jutsu's own numbers: the attack of an ultimate path.
 */
export function buildStats(held, mods, base) {
  const { id, levels } = held, { step } = growth(held), alone = !isMix(id), force = forceOf(held) * mods.power;
  const s = { lasting: mods.duration, velocity: mods.velocity, ...(base ?? JUTSU[id].stats(step)) };
  s.base = s.damage;
  s.damage *= force;
  s.echo = ECHO_DAMAGE * force;
  s.haste = mods.haste * (1 + gift(levels, 'wind')) * (alone && step >= 4 ? 1.2 : 1);
  s.crit = gift(levels, 'lightning');
  if (s.cooldown) s.cooldown /= s.haste;
  const area = mods.area * (1 + gift(levels, 'water')) * (alone && step >= 2 ? 1.25 : 1);
  s.size *= area;
  if (s.length > 100) s.length *= area; // a reach; the dragon's length is in coils
  if (s.reach) s.reach *= area;
  if (s.orbit) s.orbit *= 1 + (area - 1) * 0.6;
  if (s.count) s.count += mods.extra;
  s.fx = Object.fromEntries(JUTSU[id].effects.map((e) => [e, EFFECTS[e] * (STRENGTHS.has(e) ? 1 : mods.duration)]));
  if (levels.earth > 1) s.fx.crack = (s.fx.crack ?? 0) + gift(levels, 'earth');
  return s;
}
