/**
 * The words of the guide on the title screen that are not already in the rest of data/.
 * Names, times and numbers come from the game's own tables, so the guide stays right when those change.
 * What is here describes sim/minds.js, sim/combat.js and `useItem` in sim/world.js: change the two together.
 */

/** The tabs, in order. */
export const CHAPTERS = [
  { id: 'basics', name: 'Basics' },
  { id: 'elements', name: 'Elements' },
  { id: 'forms', name: 'Tier 3' },
  { id: 'demons', name: 'Demons' },
  { id: 'elites', name: 'Elites and bosses' },
  { id: 'pickups', name: 'Pickups' },
  { id: 'upgrades', name: 'Upgrades' },
];

/** What a hit can do to a demon, by its key in EFFECTS (data/growth.js). */
export const CONDITIONS = {
  burn: { name: 'Burn', text: 'Hurts over time. A burning demon that is also soaked goes off in a burst of steam.' },
  wet: { name: 'Soak', text: 'Lightning that meets a soaked demon jumps to two more.' },
  push: { name: 'Push', text: 'Throws demons back. Bosses stand firm.' },
  shock: { name: 'Stun', text: 'Stops a demon for a moment. Bosses recover in half the time.' },
  freeze: { name: 'Freeze', text: 'Holds a demon still in ice. Bosses cannot be frozen.' },
  root: { name: 'Hold', text: 'Ties a demon to the ground. Bosses cannot be held.' },
  crack: { name: 'Crack armour', text: 'The demon takes more damage from everything.' },
  choke: { name: 'Weaken', text: 'The demon hurts you less.' },
};

/** Every ordinary demon in the order it turns up, by its id in ENEMIES. Names are only here for those that come without a warning. */
export const DEMONS = {
  imp: { name: 'Little oni', text: 'Walks straight at you. Weak alone, dangerous in a ring.' },
  kubi: { name: 'Flying head', text: 'Fast and fragile. Large flocks sweep in from one side.' },
  onibi: { text: 'Keeps its distance and spits a slow flame that follows you. Outrun the flame until it fades.' },
  gaki: { name: 'Hungry ghost', text: 'Slow, and takes a few more hits. It comes in crowds.' },
  kappa: { text: 'Throws bog water at the spot you are running to. Step out of the red circle.' },
  skeleton: { name: 'Skeleton soldier', text: 'Steady and tougher than it looks. The backbone of every crowd.' },
  hannya: { name: 'Hannya', text: 'Hovers at a distance, throws a paper talisman, then backs away.' },
  karasu: { text: 'Circles overhead, then dives along a red path. Step aside, not back.' },
  kasa: { text: 'Hops towards you, spins, and throws eight needles all around.' },
  blueoni: { name: 'Blue oni', text: 'Stops, lowers its head, and charges along a red path.' },
  redoni: { name: 'Red oni', text: 'Slow, tough and hard-hitting. Do not let it corner you.' },
  chochin: { text: 'Floats close and glows, then breathes a line of fire.' },
  rokuro: { text: 'Her head shoots out along a red line.' },
  ushioni: { text: 'The toughest of them. A long charge first, then a slam that hits everything in the circle.' },
  thief: { name: 'Tanuki thief', text: 'Only in the side quest. It runs away and never hurts you. Catch it when it tires.' },
};

/** The four bosses, by id. */
export const BOSSES = {
  tengu: 'Rushes you along a red path, then throws a fan of feathers. Dodge sideways and keep moving.',
  gasha: 'Walks on and throws rings of bones. Slip through the gaps. Every third ring calls skeletons.',
  kyubi: 'Weaves and rushes, and ends in a fan or a ring of fire. It speeds up below half health.',
  king: 'Takes turns: a charge with a fan of hellfire, a slam that sends out rings of it, and a call for more oni. It speeds up below half health. Bring it down to win.',
};

/** What lies on the ground. `sprite` is the drawing, and `color` a name in STYLE.magic for those that are tinted. */
export const PICKUPS = [
  { sprite: 'gem', color: 'xp1', name: 'XP gem', text: 'Every demon drops XP. Fill the bar at the top to level up and choose a card.' },
  { sprite: 'gem', color: 'xp2', name: 'Green gem', text: 'Worth more, from tougher demons.' },
  { sprite: 'gem', color: 'xp3', name: 'Red gem', text: 'Worth the most. Gems also join into these when many lie around.' },
  { sprite: 'heal', name: 'Rice ball', text: 'Gives back 20 health.' },
  { sprite: 'magnet', name: 'Magnet', text: 'Pulls in every gem on the field. Every elite and boss drops one.' },
  { sprite: 'scroll', name: 'Scroll', text: 'Calls all XP on the field to you.' },
  { sprite: 'wardrum', name: 'War drum', text: 'Everything casts twice as fast for 10 seconds.' },
  { sprite: 'hourglass', name: 'Hourglass', text: 'Makes every secret art ready at once.' },
  { sprite: 'blasttag', name: 'Blast tag', text: 'A huge explosion. It also clears shots and marked attacks.' },
  { sprite: 'trophy', name: 'Trophy', text: 'Left by an elite. A big upgrade that works at once.' },
  { sprite: 'greattrophy', name: 'Great trophy', text: 'Left by a boss. Choose one of three, stronger than an elite\'s.' },
];
