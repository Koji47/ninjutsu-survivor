/**
 * Captains: elite demons that lead the crowd. Each has a name, a power that changes the fight around it,
 * and leaves a magnet and a trophy. What the powers do is in sim/captains.js.
 */
export const CAPTAINS = {
  drummer: { title: 'War Drummer', kanji: '鼓', color: '#c5301d', from: 0, every: 5.5, reach: 330, text: 'Its drum drives nearby demons into a rush.' },
  iron: { title: 'Iron Wall', kanji: '鉄', color: '#5a6c8a', from: 0, every: 0.25, reach: 240, text: 'Demons beside it take half damage. Bring it down first.' },
  hellfire: { title: 'Hellfire', kanji: '獄', color: '#e2681c', from: 75, every: 4.5, reach: 520, text: 'It sets the ground under you on fire. Keep moving.' },
  summoner: { title: 'Grave Caller', kanji: '召', color: '#6652a8', from: 115, every: 8, reach: 600, text: 'It keeps calling more demons until it falls.' },
};
/** Each captain takes a name of its own until all have been used. */
export const CAPTAIN_NAMES = ['Gorozaru', 'Kurotsuno', 'Hagane', 'Onimaru', 'Dokuro', 'Raizo', 'Akagane', 'Yamaori', 'Tetsuba', 'Shigure', 'Kagehira', 'Muramori'];

/** How often captains come and how tough they are. The spawner and the powers in sim/captains.js read these. */
export const CAPTAIN_RULES = {
  every: 42, // seconds between them
  types: [[0, 'redoni'], [0, 'blueoni'], [335, 'ushioni']], // [first seconds, demon]
  hp: 3.4, scale: 1.65,
  firm: 0.4, // how much of a push, freeze or root it feels
  rush: { pace: 1.7, lasts: 2.6 },
  ward: 0.5, // damage that gets through beside an Iron Wall
  fire: { count: 3, apart: 0.35, r: 82, delay: 1.05 },
  calls: 9,
  gems: 14, xpShare: 0.4, // the fountain of XP when it falls, as a share of the next level
  shock: { r: 330, health: 26 }, // the blast that takes nearby demons along, in health of the first minute
};
