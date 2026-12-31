/**
 * Trophies: big upgrades that captains and bosses leave behind. A captain's works at once; a boss lets you
 * choose one of three, each worth more. `gain` is [from a captain, from a boss], `top` how often one can be
 * taken, `needs` another that must come first. What they do is in sim/trophies.js.
 */
const percent = (n) => `${Math.round(n * 100)}%`;
const more = (n, what) => (n > 1 ? `${n} more ${what}s` : `one more ${what}`);
/** `weight` is how likely one is to turn up, `great` keeps it for bosses, and `stat` names the strength it raises. */
export const TROPHIES = {
  step: { name: 'Shadow Step', kanji: '瞬', color: '#3a4766', top: 1, weight: 0, gain: [1, 1], text: () => 'A new button (Space): dash through demons and cut them.' },
  dash: { name: 'Another Dash', kanji: '疾', color: '#2f66a3', top: 2, weight: 3, needs: 'step', gain: [1, 2], text: (n) => `Shadow Step stores ${more(n, 'charge')}.` },
  store: { name: 'Second Seal', kanji: '蓄', color: '#6652a8', top: 2, weight: 3, gain: [1, 1], text: (n) => `Every secret art stores ${more(n, 'use')}.` },
  burst: { name: 'Shadow Burst', kanji: '爆', color: '#d8411e', top: 1, weight: 2, needs: 'step', gain: [1, 1], text: () => 'Shadow Step ends in an explosion.' },
  quick: { name: 'Quick Seals', kanji: '印', color: '#c79a10', top: 1, weight: 2, needs: 'step', gain: [1, 1], text: () => 'Each Shadow Step casts all your jutsu at once.' },
  sever: { name: 'Headsman', kanji: '斬', color: '#98291a', top: 1, weight: 2, gain: [1, 1], text: () => 'Demons that fall below 15% health die at once.' },
  extra: { name: 'Shadow Seal', kanji: '増', color: '#5d5a72', top: 2, weight: 2, stat: 'extra', gain: [1, 1], text: (n) => `Every jutsu throws or summons ${n} more.` },
  might: { name: 'Oni Strength', kanji: '力', color: '#c5301d', top: 4, weight: 1, stat: 'power', gain: [0.15, 0.3], text: (n) => `All jutsu deal ${percent(n)} more damage.` },
  reach: { name: 'Great Seal', kanji: '広', color: '#4f7d38', top: 3, weight: 1, stat: 'area', gain: [0.12, 0.24], text: (n) => `Everything you cast is ${percent(n)} larger.` },
  tempo: { name: 'War Tempo', kanji: '速', color: '#2f7fb8', top: 3, weight: 1, stat: 'haste', gain: [0.1, 0.2], text: (n) => `Jutsu cast and secret arts recharge ${percent(n)} faster.` },
  heart: { name: 'Oni Heart', kanji: '心', color: '#a8492f', top: 4, weight: 1, stat: 'vitality', gain: [25, 50], text: (n) => `${n} more health, and you heal fully.` },
  life: { name: 'Second Life', kanji: '命', color: '#e2681c', top: 2, weight: 2, great: true, gain: [0, 1], text: () => 'When you would die, rise again with half your health.' },
  spoils: { name: 'Spoils of War', kanji: '宝', color: '#c79a35', top: Infinity, weight: 0, gain: [2, 4], text: (n) => `${n} rerolls, and you heal fully.` }, // when nothing else is left
};
/** Fixed openings, the size of a boss's choice, and the numbers behind Headsman and Shadow Burst. */
export const TROPHY_RULES = {
  opening: ['step', 'dash'], // the first ones are always these, unless already owned
  choices: 3,
  sever: 0.15,
  burst: { r: 135, damage: 55 },
};
