/** Hard caps on what can exist at once, and the run-wide tuning values. */
export const LIMITS = {
  enemies: 600,
  attacks: 400,
  particles: 1500,
  numbers: 120,
  gems: 400,
  shots: 200,
  arcs: 160,
  pops: 220,
  stains: 170,
  flung: 110,
};

/** The shape of one run. */
export const RUN = {
  length: 600, // seconds: the final boss arrives here
  slots: 5,
  cards: 3,
  rerolls: 3, // at the start; sealing a gate gives one, a boss two
};

/** The ninja before any upgrade: distances in world units, speed in units a second, times in seconds, regen in health a second. */
export const PLAYER = {
  hp: 100,
  speed: 168,
  radius: 12,
  pickup: 96,
  invulnerable: 0.5,
  regen: 0.5,
};

/** Roughly how much world is visible, whatever the window size. */
export const VIEW_AREA = 1280 * 720;

/** XP needed to go from `level` to the next one. */
export const xpForLevel = (level) => Math.round(2 + level * 2.5 + level ** 2 * 1.2);
