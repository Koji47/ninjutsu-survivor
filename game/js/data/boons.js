/** Upgrades to the ninja, offered at level-up. `add` is a common card's strength; rarer cards multiply it. `top` is as far as cards can raise it, so upgrades alone never replace better jutsu. */
const percent = (n) => `${Math.round(n * 100)}%`;
export const BOONS = {
  power: { name: 'Power', kanji: '力', stat: 'power', add: 0.12, top: 2.2, text: (n) => `All jutsu deal ${percent(n)} more damage.` },
  area: { name: 'Area', kanji: '広', stat: 'area', add: 0.1, top: 1.7, text: (n) => `Everything you cast is ${percent(n)} larger.` },
  duration: { name: 'Duration', kanji: '久', stat: 'duration', add: 0.15, top: 2, text: (n) => `Zones, summons and effects last ${percent(n)} longer.` },
  haste: { name: 'Cast speed', kanji: '速', stat: 'haste', add: 0.08, top: 1.6, text: (n) => `Jutsu cast and secret arts recharge ${percent(n)} faster.` },
  velocity: { name: 'Flight speed', kanji: '飛', stat: 'velocity', add: 0.15, top: 1.8, text: (n) => `Projectiles fly ${percent(n)} faster and further.` },
  move: { name: 'Swift feet', kanji: '走', stat: 'move', add: 0.07, top: 1.35, text: (n) => `You run ${percent(n)} faster.` },
  crit: { name: 'Critical eye', kanji: '眼', stat: 'crit', add: 0.07, top: 0.5, text: (n) => `${percent(n)} more chance to hit for double.` },
  vitality: { name: 'Vitality', kanji: '体', stat: 'vitality', add: 18, top: 110, text: (n) => `${Math.round(n)} more health, and heals that much now.` },
  regen: { name: 'Recovery', kanji: '癒', stat: 'regen', add: 0.4, top: 2.4, text: (n) => `Recover ${n.toFixed(1)} more health each second.` },
  armor: { name: 'Armour', kanji: '甲', stat: 'armor', add: 0.07, text: (n) => `Take ${percent(n)} less damage.`, top: 0.45 },
  magnet: { name: 'Reach', kanji: '引', stat: 'magnet', add: 0.25, top: 2.5, text: (n) => `Collect XP from ${percent(n)} further away.` },
  wisdom: { name: 'Wisdom', kanji: '知', stat: 'wisdom', add: 0.08, top: 1.6, text: (n) => `Gain ${percent(n)} more XP.` },
  extra: { name: 'Shadow seal', kanji: '増', stat: 'extra', add: 1, only: 'epic', text: () => 'Every jutsu throws or summons one more.', top: 3 },
};
/** `worth` multiplies a card's strength, `weight` is how often it turns up. */
export const RARITIES = {
  common: { name: 'Common', worth: 1, weight: 70 },
  rare: { name: 'Rare', worth: 1.8, weight: 24 },
  epic: { name: 'Epic', worth: 3, weight: 6 },
};
/** The player's strengths before any upgrade. Multipliers start at 1, additions at 0. */
export const startingMods = () => ({
  power: 1, area: 1, duration: 1, haste: 1, velocity: 1, move: 1, crit: 0.03, vitality: 0, regen: 0, armor: 0, magnet: 1, wisdom: 1, extra: 0,
});
/** How much one card of this upgrade adds. */
export const boonAmount = (id, rarity) => (BOONS[id].only ? BOONS[id].add : BOONS[id].add * RARITIES[rarity].worth);
