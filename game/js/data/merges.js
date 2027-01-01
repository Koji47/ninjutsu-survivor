/**
 * Merging: two mastered tier 3 jutsu that have both taken their ultimate form become one, and neither gives anything up.
 * A merged jutsu is the entry of the one that leads, with the others in `merged`: [{ id, path }].
 * - Every part keeps its own attack, and hits of each part set off the `spark` of the others (sim/merge-attacks.js).
 * - An ultimate form that never stops goes on, tinted by the others.
 * - Pressed forms share one button. The one that leads is taken on, and the others come along as an `escort` (sim/escorts.js).
 * - A part whose secret art was not replaced by its ultimate form plays that art at the end.
 */
import { ARTS } from './arts.js';
import { JUTSU, JUTSU_IDS, tierOf } from './jutsu.js';
import { ULTIMATES, ultimateOf } from './ultimates.js';

/**
 * What each tier 3 jutsu lends to another. `as` goes in front of the other's name, `spark` is what hits of the other set off,
 * `sprite` is mixed into how the other looks, and `escort` what its pressed form does beside another one.
 */
export const MERGES = {
  typhoon: { as: 'Typhoon', sprite: 'coil', spark: 'small typhoons', escort: 'A cyclone turns around you, drags demons in and pulses out typhoons.' },
  stone: { as: 'Stone', sprite: 'boulder', spark: 'flying boulders', escort: 'The ground breaks under you again and again.' },
  foxfire: { as: 'Foxfire', sprite: 'flame', spark: 'hunting ghost lights', escort: 'Nine tails of fire burn behind you and throw ghost lights.' },
  steel: { as: 'Steel', sprite: 'blade', spark: 'crossing blades', escort: 'A flock of swords flies on both sides of you.' },
  phoenix: { as: 'Phoenix', sprite: 'feather', spark: 'burning feathers', escort: 'Two phoenixes fly beside you, and their fire heals you.' },
  volcano: { as: 'Volcano', sprite: 'magma', spark: 'fire bombs', escort: 'Burning rock rains down all around you.' },
  avalanche: { as: 'Avalanche', sprite: 'shard', spark: 'falling icicles', escort: 'Waves of snow carry demons along, and frost stops the rest.' },
  dragon: { as: 'Dragon', sprite: 'star', spark: 'young dragons', escort: 'A great dragon circles you, and its storm strikes.' },
  sacredtree: { as: 'Sacred', sprite: 'roots', spark: 'sacred trees', escort: 'Sacred trees spring up around you, strike and heal.' },
  ironsand: { as: 'Iron', sprite: 'splinter', spark: 'grinding iron sand', escort: 'Three black suns circle you and swallow what they meet.' },
};

/** How strong a merge is, and how often its parts set each other off. */
export const MERGE_RULES = {
  force: 0.8, // times the strength of each part on its own
  complete: 1.2, // times more once all five elements are inside
  spark: { art: 0.4, other: 0.8 }, // seconds between the sparks of one part, during a secret art and otherwise
  sparkPower: 1,
  escortPower: 0.5,
};

/** Every jutsu inside an entry, the one that leads first. */
export const partsOf = (t) => [{ id: t.id, path: t.path }, ...(t.merged ?? [])];
export const isMerged = (t) => !!t.merged?.length;
/** The entry that holds `id`, alone or inside a merge. */
export const holderOf = (held, id) => held.find((t) => partsOf(t).some((p) => p.id === id));

/**
 * Which of two tier 3 jutsu can lead their merge. A pressed form leads, because it is the one the ninja takes on.
 * With two of those the player chooses. With none it makes no difference, so there is one answer.
 */
export function leads(a, b) {
  const both = [...new Set([a, b])].sort((p, q) => JUTSU_IDS.indexOf(p.id) - JUTSU_IDS.indexOf(q.id));
  const pressed = both.filter((t) => ultimateOf(t)?.art);
  return (pressed.length ? pressed : both.slice(0, 1)).map((t) => t.id);
}

/** "Typhoon Dragon Rider": what the others lend, then the ultimate form that leads. */
export function mergedName(t) {
  const own = ultimateOf(t);
  return [...t.merged.map((p) => MERGES[p.id].as), own ? own.short ?? own.name : JUTSU[t.id].name].join(' ');
}

/** What a merge does, in sentences. */
export function mergeStory(t) {
  const parts = partsOf(t), [lead, ...others] = parts, own = ultimateOf(lead), names = (list) => list.join(' and ');
  const always = parts.filter((p) => ultimateOf(p)?.always), closing = others.filter((p) => !ultimateOf(p)?.art);
  return [
    own?.art && `Press it to take on ${own.name}.`,
    ...others.filter((p) => own?.art && ultimateOf(p)?.art).map((p) => MERGES[p.id].escort),
    always.length && `${names(always.map((p) => ultimateOf(p).name))} never ${always.length > 1 ? 'stop' : 'stops'}.`,
    ...parts.map((p) => `Hits of ${JUTSU[p.id].name} set off ${names(parts.filter((o) => o !== p).map((o) => MERGES[o.id].spark))}.`),
    closing.length && `Its secret art ends with ${names(closing.map((p) => ARTS[p.id].name))}.`,
  ].filter(Boolean);
}

/** Every pair of tier 3 jutsu that can merge. */
export const TIER3 = JUTSU_IDS.filter((id) => tierOf(id) === 3 && ULTIMATES[id]);
