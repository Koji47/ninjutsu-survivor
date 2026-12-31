/**
 * Who the demons are and when they come. Numbers only: how they move and attack is in sim/minds.js,
 * and what puts them on the field is sim/spawner.js.
 */
import { RUN } from '../config.js';

/** Enemy types and the 10-minute spawn plan. Sprites share each type's id. A `hint` is shown when a type first appears. */
export const ENEMIES = {
  kubi: { hp: 6, speed: 104, damage: 5, radius: 13, xp: 1, flies: true },
  imp: { hp: 10, speed: 62, damage: 7, radius: 15, xp: 1 },
  gaki: { hp: 20, speed: 57, damage: 8, radius: 16, xp: 2 },
  skeleton: { hp: 30, speed: 70, damage: 10, radius: 15, xp: 2 },
  hannya: { hp: 26, speed: 78, damage: 9, radius: 16, xp: 3, ai: 'ranged', flies: true },
  blueoni: { hp: 60, speed: 58, damage: 12, radius: 24, xp: 4, ai: 'charger' },
  redoni: { hp: 95, speed: 50, damage: 16, radius: 24, xp: 6 },
  onibi: { hp: 12, speed: 84, damage: 7, radius: 13, xp: 2, ai: 'wisp', flies: true, name: "Will-o'-wisp", hint: 'Its flame follows you' },
  kappa: { hp: 34, speed: 66, damage: 9, radius: 16, xp: 3, ai: 'lobber', name: 'Kappa', hint: 'Step out of the red circles' },
  karasu: { hp: 24, speed: 96, damage: 11, radius: 16, xp: 3, ai: 'diver', flies: true, name: 'Crow tengu', hint: 'It dives along the red path' },
  kasa: { hp: 30, speed: 64, damage: 10, radius: 16, xp: 3, ai: 'spinner', name: 'Umbrella ghost', hint: 'It spins, then throws needles' },
  chochin: { hp: 44, speed: 60, damage: 11, radius: 18, xp: 4, ai: 'lantern', flies: true, name: 'Lantern ghost', hint: 'It glows, then breathes fire' },
  rokuro: { hp: 52, speed: 60, damage: 12, radius: 16, xp: 4, ai: 'neck', name: 'Long-necked woman', hint: 'Her head strikes along the red line' },
  ushioni: { hp: 200, speed: 44, damage: 15, radius: 32, xp: 12, ai: 'ox', name: 'Ox demon', hint: 'It charges, then slams the ground' },
  thief: { hp: 46, speed: 148, damage: 0, radius: 17, xp: 8, ai: 'thief' }, // only in the side quest
  tengu: { hp: 27000, speed: 70, damage: 15, radius: 42, xp: 150, ai: 'tengu', boss: true, name: 'Great Tengu' },
  gasha: { hp: 280000, speed: 46, damage: 26, radius: 56, xp: 300, ai: 'gasha', boss: true, name: 'Gashadokuro' },
  kyubi: { hp: 1000000, speed: 82, damage: 26, radius: 54, xp: 400, ai: 'kyubi', boss: true, name: 'Nine-Tailed Fox' },
  king: { hp: 3000000, speed: 62, damage: 32, radius: 64, xp: 0, ai: 'king', boss: true, final: true, name: 'Shuten-doji, the Oni King' },
};
/** Enemies store their type as an index into this list. */
export const ENEMY_IDS = Object.keys(ENEMIES);

/** How many enemies should be around the player: [seconds, count]. */
export const POPULATION = [[0, 22], [40, 50], [160, 150], [320, 300], [480, 450], [600, 600]];

/** What spawns from each time onward, as relative weights. */
export const WAVES = [
  { from: 0, mix: { imp: 1 } },
  { from: 25, mix: { imp: 3, kubi: 2 } },
  { from: 65, mix: { imp: 3, kubi: 1.5, onibi: 0.35 } },
  { from: 100, mix: { imp: 3, kubi: 1.5, gaki: 2, onibi: 0.3, kappa: 0.35 } },
  { from: 140, mix: { gaki: 3, imp: 1, kubi: 1.5, skeleton: 2, hannya: 0.2, kappa: 0.35, karasu: 0.5 } },
  { from: 220, mix: { skeleton: 4, imp: 1, kubi: 2, blueoni: 0.5, karasu: 0.6, kasa: 0.6, onibi: 0.3, hannya: 0.2 } },
  { from: 300, mix: { skeleton: 3, gaki: 3, blueoni: 0.8, redoni: 0.5, chochin: 0.5, kasa: 0.4, kappa: 0.3, hannya: 0.2 } },
  { from: 400, mix: { kubi: 4, skeleton: 3, blueoni: 0.8, redoni: 0.8, karasu: 0.8, rokuro: 0.6, chochin: 0.4, onibi: 0.3 } },
  { from: 480, mix: { skeleton: 4, imp: 4, blueoni: 1, redoni: 1.4, ushioni: 0.25, rokuro: 0.5, kasa: 0.5, kappa: 0.3, hannya: 0.3 } },
  { from: 560, mix: { redoni: 2, blueoni: 1.4, skeleton: 3, kubi: 3, gaki: 2, ushioni: 0.4, karasu: 0.8, chochin: 0.5, rokuro: 0.4, onibi: 0.3 } },
];

/** One-off moments. `ring` closes in from all sides; `flock` comes from one side. */
export const EVENTS = [
  { at: 55, type: 'kubi', shape: 'flock', count: 24 },
  { at: 70, type: 'onibi', shape: 'flock', count: 5 },
  { at: 110, type: 'imp', shape: 'ring', count: 40 },
  { at: 125, type: 'kappa', shape: 'ring', count: 4 },
  { at: 155, type: 'karasu', shape: 'flock', count: 10 },
  { at: 170, type: 'kubi', shape: 'flock', count: 45 },
  { at: 200, type: 'tengu', shape: 'boss' },
  { at: 235, type: 'kasa', shape: 'ring', count: 12 },
  { at: 260, type: 'gaki', shape: 'ring', count: 56 },
  { at: 305, type: 'chochin', shape: 'ring', count: 10 },
  { at: 340, type: 'karasu', shape: 'flock', count: 34 },
  { at: 370, type: 'onibi', shape: 'ring', count: 20 },
  { at: 400, type: 'gasha', shape: 'boss' },
  { at: 425, type: 'rokuro', shape: 'ring', count: 14 },
  { at: 460, type: 'skeleton', shape: 'ring', count: 80 },
  { at: 485, type: 'ushioni', shape: 'ring', count: 4 },
  { at: 500, type: 'kyubi', shape: 'boss' },
  { at: 555, type: 'kubi', shape: 'flock', count: 60 },
  { at: 557, type: 'karasu', shape: 'flock', count: 30 },
  { at: 600, type: 'king', shape: 'boss' },
];

/** How many ordinary demons may gather a special attack at the same time. */
export const chargersAt = (seconds) => 1.5 + seconds / 100;

/**
 * Demon gates: a cursed torii that pours out demons until the player stands in
 * it long enough to seal it. Left alone, it breaks and lets an oni captain through.
 */
export const GATES = {
  first: 50, every: 48, distance: 430, lasts: 38,
  radius: 92, sealTime: 2.6, // seconds inside
  brings: [[0, 'imp'], [135, 'gaki'], [220, 'blueoni'], [400, 'redoni']],
  blast: 340, xpShare: 0.35, heal: 12,
};

/**
 * Health multiplier for ordinary enemies at a given time. `m` runs from 0 to 15 over the night, whatever its length.
 * It climbs faster once tier 3 jutsu are mastered, and again when they take their ultimate forms.
 */
const nightAt = (seconds) => (15 * seconds) / RUN.length;
export const healthAt = (seconds) => {
  const m = nightAt(seconds);
  return (1 + m * 0.25 + m * m * 0.03 + m ** 3 * 0.045 + Math.max(0, m - 7) ** 3 * 0.4) * (1 + 6.7 * Math.min(1.2, m / 15) ** 2);
};
/** Contact and shot damage multiplier. */
export const damageAt = (seconds) => (0.6 + nightAt(seconds) * 0.094) * (1 + 1.1 * Math.min(1, seconds / RUN.length));
