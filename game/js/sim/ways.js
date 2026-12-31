/**
 * Finds the shortest way to a jutsu, for the chart (ui/chart.js).
 */
import { JUTSU, JUTSU_IDS, mixLevel, tierOf } from '../data/jutsu.js';

const LEARN = 3.5; // what learning an element costs, in cards, when ways are compared

/** True when every element inside is high enough to mix. */
export const isReady = ({ id, levels }) => Object.values(levels).every((level) => level >= mixLevel(id));
/** How many levels it still lacks before it can mix. */
const missing = ({ id, levels }) => Object.values(levels).reduce((sum, level) => sum + Math.max(0, mixLevel(id) - level), 0);

/** Every pair of the tier below that makes `goal`: the two elements of a tier 2 jutsu, or two tier 2 jutsu that share an element. */
export function waysToMake(goal) {
  const wanted = JUTSU[goal].elements, tier = wanted.length - 1;
  const parts = JUTSU_IDS.filter((id) => tierOf(id) === tier && JUTSU[id].elements.every((e) => wanted.includes(e)));
  return parts.flatMap((a, k) => parts.slice(k + 1).map((b) => [a, b]));
}

/**
 * The shortest way from what the player holds to the jutsu `goal`: { parts, cost }, its two parts from the tier below.
 * Each part is { id, held, ready, parts }: held already, or an element to learn, or a mix with parts of its own.
 * A held jutsu is only counted once, because mixing uses it up.
 */
export function wayTo(goal, held) { return cheapest(goal, held.filter((t) => t.id !== goal)); }

/** The best pair for `goal`. `pool` is what is still free to use, `left` what remains afterwards. */
function cheapest(goal, pool) {
  const all = waysToMake(goal).map((pair) => {
    const parts = [];
    let left = pool, cost = 1;
    for (const id of pair) {
      const part = partOf(id, left);
      parts.push(part);
      left = part.left;
      cost += part.cost;
    }
    return { parts, left, cost };
  });
  return all.sort((a, b) => a.cost - b.cost)[0];
}

/** One half of a mix: something held, an element to learn, or a mix that has to be made first. */
function partOf(id, pool) {
  const own = pool.find((t) => t.id === id);
  if (own) return { id, held: own, ready: isReady(own), parts: [], left: pool.filter((t) => t !== own), cost: missing(own) };
  if (tierOf(id) === 1) return { id, held: null, ready: false, parts: [], left: pool, cost: LEARN };
  const { parts, left, cost } = cheapest(id, pool);
  return { id, held: null, ready: false, parts, left, cost: cost + 1 }; // raising it to its own mixing level
}
