/**
 * Every jutsu in the game: 5 elements, 10 mixes of two and 10 mixes of three.
 * A jutsu is the elements inside it, and each element keeps its own level.
 *
 * `stats(step)` gives a jutsu's numbers. For an element the step is its level, 1 to 5. For a mix it is
 * the level of its lowest element: 3 fused, 4 deepened, 5 mastered. `master` is what a mix
 * becomes when every element reaches 5: a name, two colours and a power (`text`).
 * How levels turn into strength is in data/growth.js; secret arts are in data/arts.js.
 */
/** Picks the value for a level, counting from 1. */
const at = (level, ...values) => values[level - 1];

/** `form` is how it is cast (CASTS in sim/casts.js), `effects` what its hits leave behind, `text` what a mix does and `deep` what step 4 adds. */
export const JUTSU = {
  fire: {
    name: 'Fire', elements: ['fire'], kanji: '火', color: '#d8411e', second: '#e0a020', effects: ['burn'], form: 'bolt',
    levels: ['Hurls an exploding fireball at the nearest enemy.', 'Bigger explosions.', 'Throws two.', 'Casts 20% faster.', 'Throws three, and explosions leave fire on the ground.'],
    stats: (lv) => ({ damage: at(lv, 15, 14, 9, 9.5, 6.5), cooldown: 1.2, size: 48, count: at(lv, 1, 1, 2, 2, 3), trail: lv >= 5 }),
  },
  water: {
    name: 'Water', elements: ['water'], kanji: '水', color: '#2f66a3', second: '#7fb4d6', effects: ['wet', 'push'], form: 'wave',
    levels: ['Sends a wide wave at the nearest enemy.', 'Wider waves.', 'A second wave rolls the other way.', 'Casts 20% faster.', 'Waves roll out and come back.'],
    stats: (lv) => ({ damage: at(lv, 8.4, 8.4, 8, 7.8, 10.5), cooldown: 2, size: 120, double: lv >= 3, returns: lv >= 5 }),
  },
  wind: {
    name: 'Wind', elements: ['wind'], kanji: '風', color: '#5e9c86', second: '#a9cbbd', effects: ['push'], form: 'blades',
    levels: ['Throws two cutting gusts.', 'Gusts cut through more enemies.', 'Throws three.', 'Casts 20% faster.', 'Also throws three the other way.'],
    stats: (lv) => ({ damage: at(lv, 12, 12, 13.4, 14, 20), cooldown: 0.85, size: 17, count: lv >= 3 ? 3 : 2, pierce: lv >= 2 ? 5 : 3, backward: lv >= 5 }),
  },
  earth: {
    name: 'Earth', elements: ['earth'], kanji: '土', color: '#8a5f38', second: '#b58a45', effects: ['crack', 'shock'], form: 'spikes',
    levels: ['A line of stone spikes bursts up toward the nearest enemy.', 'Wider spikes.', 'A second line, the other way.', 'Casts 20% faster.', 'Two more lines.'],
    stats: (lv) => ({ damage: at(lv, 13, 12, 12.5, 12, 14), cooldown: 2, size: 34, length: 300, count: at(lv, 1, 1, 2, 2, 4) }),
  },
  lightning: {
    name: 'Lightning', elements: ['lightning'], kanji: '雷', color: '#c79a10', second: '#f0d469', effects: ['shock'], form: 'chain',
    levels: ['A bolt leaps from your hand and jumps between enemies.', 'Bolts jump further.', 'Throws two bolts.', 'Casts 20% faster.', 'Throws three, and each jumps three more times.'],
    stats: (lv) => ({ damage: at(lv, 31, 32, 33, 33, 31), cooldown: 1.4, count: at(lv, 1, 1, 2, 2, 3), jumps: lv >= 5 ? 7 : 4, size: 150 }),
  },

  // Two elements
  steam: {
    name: 'Steam', elements: ['fire', 'water'], kanji: '蒸', color: '#a99f97', second: '#d8411e', effects: ['burn', 'choke'], form: 'puffs',
    text: 'Scalding bursts swell out from you.', deep: 'Bursts reach a third further.',
    master: { name: 'Phantom Mist', color: '#6f7fa6', second: '#e2591f', text: 'Each burst hides you for a second.' },
    stats: (step) => ({ damage: at(step - 2, 5.94, 5.52, 13.7), cooldown: 1.7, size: step >= 4 ? 235 : 180, hides: step >= 5 }),
  },
  firestorm: {
    name: 'Firestorm', elements: ['fire', 'wind'], kanji: '焔', color: '#e0561a', second: '#e0a020', effects: ['burn', 'push'], form: 'tornado',
    text: 'A burning tornado roams the screen.', deep: 'A second tornado.',
    master: { name: 'Hellfire Cyclone', color: '#b3122a', second: '#3fb7a0', text: 'Its tornadoes grow with every kill.' },
    stats: (step) => ({ damage: at(step - 2, 25.6, 23.8, 43.8), cooldown: 9, size: 55, count: step >= 4 ? 2 : 1, grows: step >= 5 }),
  },
  lava: {
    name: 'Lava', elements: ['fire', 'earth'], kanji: '熔', color: '#bf2a14', second: '#e0861a', effects: ['burn', 'crack'], form: 'crack',
    text: 'Molten cracks race outward and stay hot.', deep: 'Two more cracks.',
    master: { name: 'Magma Vein', color: '#e23a08', second: '#6d4326', text: 'Its cracks erupt as they cool.' },
    stats: (step) => ({ damage: at(step - 2, 0.906, 0.843, 1.37), cooldown: 3, size: 32, length: 375, count: step >= 4 ? 7 : 5, erupts: step >= 5 }),
  },
  plasma: {
    name: 'Plasma', elements: ['fire', 'lightning'], kanji: '閃', color: '#e08a14', second: '#d8411e', effects: ['burn', 'shock'], form: 'beam',
    text: 'A burning beam sweeps around you.', deep: 'The beam reaches a third further.',
    master: { name: 'Twin Suns', color: '#f0a800', second: '#c4227a', text: 'A second beam sweeps the other side.' },
    stats: (step) => ({ damage: at(step - 2, 31.1, 52.8, 49.8), size: 20, length: step >= 4 ? 420 : 320, count: step >= 5 ? 2 : 1 }),
  },
  ice: {
    name: 'Ice', elements: ['water', 'wind'], kanji: '氷', color: '#5aa3bf', second: '#cfe8f0', effects: ['freeze'], form: 'nova',
    text: 'Ice shards fly out in every direction and freeze.', deep: 'Four more shards.',
    master: { name: 'Absolute Zero', color: '#2f86d0', second: '#e9f7ff', text: 'Frozen demons shatter when they die and freeze their neighbours.' },
    stats: (step) => ({ damage: at(step - 2, 42.8, 39.8, 50.1), cooldown: 1.9, size: 16, count: step >= 4 ? 14 : 10, pierce: 2, brittle: step >= 5 }),
  },
  forest: {
    name: 'Forest', elements: ['water', 'earth'], kanji: '森', color: '#4f7d38', second: '#8a5f38', effects: ['root'], form: 'roots',
    text: 'Roots burst up under the thickest crowd and hold it.', deep: 'A second patch.',
    master: { name: 'Living Forest', color: '#2f9a3c', second: '#cf6f9c', text: 'Demons that die in the roots may drop food.' },
    stats: (step) => ({ damage: at(step - 2, 5.13, 4.77, 8.14), cooldown: 2.7, size: 97, count: step >= 4 ? 2 : 1, feeds: step >= 5 }),
  },
  thundercloud: {
    name: 'Thundercloud', elements: ['water', 'lightning'], kanji: '雲', color: '#5f7f9c', second: '#d9ae1c', effects: ['wet', 'shock'], form: 'cloud',
    text: 'A heavy cloud drifts over the crowd and strikes it with lightning.', deep: 'A second cloud.',
    master: { name: 'Endless Storm', color: '#40508f', second: '#ffd21f', text: 'Demons that die inside leave a small new cloud.' },
    stats: (step) => ({ damage: at(step - 2, 3.91, 3.64, 4.37), cooldown: 4.5, size: 100, count: step >= 4 ? 2 : 1, seeds: step >= 5 }),
  },
  sandstorm: {
    name: 'Sandstorm', elements: ['wind', 'earth'], kanji: '砂', color: '#b58a45', second: '#8a5f38', effects: ['crack', 'push'], form: 'aura',
    text: 'A constant storm of sand grinds everything near you.', deep: 'It reaches a quarter further.',
    master: { name: 'Great Desert', color: '#d99a2b', second: '#4f9d8a', text: 'Destroys enemy shots inside it.' },
    stats: (step) => ({ damage: at(step - 2, 2.29, 2.13, 2.98), size: step >= 4 ? 168 : 135, blocks: step >= 5 }),
  },
  thunder: {
    name: 'Thunder', elements: ['wind', 'lightning'], kanji: '轟', color: '#6b5a9c', second: '#c79a10', effects: ['shock', 'push'], form: 'pulse',
    text: 'A thunderclap bursts out from you and stuns.', deep: 'It claps twice.',
    master: { name: "Heaven's Drum", color: '#7a3fc4', second: '#ffc61a', text: 'A third clap crosses the whole screen.' },
    stats: (step) => ({ damage: at(step - 2, 9.97, 9.27, 7.23), cooldown: 2.3, size: 187, pulses: step - 2 }),
  },
  crystal: {
    name: 'Crystal', elements: ['earth', 'lightning'], kanji: '晶', color: '#6652a8', second: '#b9a9e0', effects: ['crack', 'shock'], form: 'pillars',
    text: 'Crystal pillars rise and light cuts between them.', deep: 'One more pillar.',
    master: { name: 'Prism', color: '#a13fc0', second: '#37c3d6', text: 'Its pillars burst into shards.' },
    stats: (step) => ({ damage: at(step - 2, 19.3, 23, 33.5), cooldown: 4.6, size: 25, orbit: 145, count: step >= 4 ? 6 : 5, shatters: step >= 5 }),
  },

  // Three elements
  typhoon: {
    name: 'Typhoon', elements: ['fire', 'water', 'wind'], kanji: '颱', color: '#1f4f8f', second: '#5e9c86', effects: ['push', 'wet'], form: 'ring',
    text: 'A ring of warm sea and wind widens around you and throws enemies back.', deep: 'The ring opens a quarter wider.',
    master: { name: 'Eye of the Storm', color: '#12409e', second: '#f0703a', text: 'The ring snaps back and hits again.' },
    stats: (step) => ({ damage: at(step - 2, 5.68, 5.57, 5.23), cooldown: 2.4, size: step >= 4 ? 310 : 250, returns: step >= 5 }),
  },
  stone: {
    name: 'Stone', elements: ['fire', 'water', 'earth'], kanji: '石', color: '#7d7468', second: '#b3a998', effects: ['crack', 'push'], form: 'orbit',
    text: 'Boulders circle you and crush what they touch.', deep: 'One more boulder, on a wider path.',
    master: { name: 'Moving Mountain', color: '#4d4a52', second: '#e06a1c', text: 'Two more boulders, and they block enemy shots.' },
    stats: (step) => ({ damage: at(step - 2, 17.5, 16.3, 17.5), size: 21, count: at(step - 2, 3, 4, 6), orbit: step >= 4 ? 116 : 98, blocks: step >= 5 }),
  },
  foxfire: {
    name: 'Foxfire', elements: ['fire', 'water', 'lightning'], kanji: '狐', color: '#3f8fa8', second: '#e8b93a', effects: ['burn', 'shock'], form: 'seeker',
    text: 'Ghost lights rise from the mist and hunt demons down.', deep: 'Two more flames.',
    master: { name: 'Hundred Foxfires', color: '#1fa3b8', second: '#ff6a3d', text: 'Each kill lights another flame.' },
    stats: (step) => ({ damage: at(step - 2, 22.7, 21.1, 29.7), cooldown: 1.5, size: 20, count: step >= 4 ? 6 : 4, pierce: 4, flame: true, kindles: step >= 5 }),
  },
  steel: {
    name: 'Steel', elements: ['fire', 'wind', 'earth'], kanji: '鋼', color: '#66707a', second: '#c3cbd1', effects: ['crack'], form: 'seeker',
    text: 'Three forged blades hunt enemies down by themselves.', deep: 'One more blade.',
    master: { name: 'Thousand Blades', color: '#3f5a80', second: '#f0b030', text: 'Blades return to you and strike again.' },
    stats: (step) => ({ damage: at(step - 2, 19, 17.7, 16.3), cooldown: 1.4, size: 24, count: step >= 4 ? 4 : 3, pierce: 5, returns: step >= 5 }),
  },
  phoenix: {
    name: 'Phoenix', elements: ['fire', 'wind', 'lightning'], kanji: '鳳', color: '#e2681c', second: '#e0a020', effects: ['burn'], form: 'bird',
    text: 'A phoenix flies beside you and dives at enemies.', deep: 'A second phoenix.',
    master: { name: 'Undying Phoenix', color: '#e8380c', second: '#ffc93a', text: 'A third phoenix, and their kills heal you.' },
    stats: (step) => ({ damage: at(step - 2, 35.1, 32.6, 32), size: 33, count: step - 2, leech: step >= 5 ? 0.35 : 0 }),
  },
  volcano: {
    name: 'Volcano', elements: ['fire', 'earth', 'lightning'], kanji: '爆', color: '#a8240f', second: '#e0861a', effects: ['burn', 'crack', 'push'], form: 'meteor',
    text: 'Burning rock falls on the thickest crowd.', deep: 'A second rock.',
    master: { name: 'Mountain of Fire', color: '#c2140c', second: '#ffb21a', text: 'Its rocks burst into burning shards.' },
    stats: (step) => ({ damage: at(step - 2, 9.96, 9.26, 13.1), cooldown: 3.2, size: 135, count: step >= 4 ? 2 : 1, shatters: step >= 5 }),
  },
  avalanche: {
    name: 'Avalanche', elements: ['water', 'wind', 'earth'], kanji: '崩', color: '#6fa3bd', second: '#e6f1f5', effects: ['freeze', 'push'], form: 'flood',
    text: 'A wall of snow crosses the whole screen.', deep: 'A thicker wall that comes more often.',
    master: { name: 'White Ruin', color: '#4b86c4', second: '#ffffff', text: 'A second wall comes from the other side.' },
    stats: (step) => ({ damage: at(step - 2, 8.25, 8.17, 8.41), cooldown: step >= 4 ? 2.8 : 3.4, size: step >= 4 ? 72 : 58, double: step >= 5 }),
  },
  dragon: {
    name: 'Dragon', elements: ['water', 'wind', 'lightning'], kanji: '龍', color: '#2f8a5a', second: '#c79a10', effects: ['wet', 'shock', 'push'], form: 'dragon',
    text: 'A living dragon of sea and storm hunts through the crowd for you.', deep: 'It grows half as long again.',
    master: { name: 'Twin Dragons', color: '#0f9a78', second: '#ffc61a', text: 'A second dragon joins the hunt.' },
    stats: (step) => ({ damage: at(step - 2, 41.6, 49.7, 56.1), size: 48, length: step >= 4 ? 15 : 10, count: step >= 5 ? 2 : 1 }),
  },
  sacredtree: {
    name: 'Sacred Tree', elements: ['water', 'earth', 'lightning'], kanji: '樹', color: '#5a8a3a', second: '#dcae22', effects: ['root', 'shock'], form: 'tree',
    text: 'A great tree rises in the crowd. Its roots hold demons and its crown throws lightning.', deep: 'A second tree.',
    master: { name: 'World Tree', color: '#1f9e62', second: '#ffb3cf', text: 'Standing near a tree heals you.' },
    stats: (step) => ({ damage: at(step - 2, 7.86, 7.37, 11.4), cooldown: 5.4, size: 125, count: step >= 4 ? 2 : 1, jumps: 3, shelters: step >= 5 }),
  },
  ironsand: {
    name: 'Iron Sand', elements: ['wind', 'earth', 'lightning'], kanji: '磁', color: '#3d3a42', second: '#8f74c9', effects: ['crack'], form: 'vortex',
    text: 'A swarm of magnetic sand drags enemies into one spot and grinds them.', deep: 'A second swarm.',
    master: { name: 'Black Sand', color: '#211d2b', second: '#d23a5a', text: 'The swarm bursts when it ends.' },
    stats: (step) => ({ damage: at(step - 2, 1.27, 1.18, 0.921), cooldown: 4.2, size: 175, count: step >= 4 ? 2 : 1, bursts: step >= 5 }),
  },
};
export const JUTSU_IDS = Object.keys(JUTSU);

/** What can be learned from cards. Everything else is made by mixing. */
export const ELEMENTS = JUTSU_IDS.filter((id) => JUTSU[id].elements.length === 1);
/** True for anything made by combining. */
export const isMix = (id) => JUTSU[id].elements.length > 1;
/** 1 for an element, 2 for a mix of two, 3 for a mix of three. Only jutsu of the same tier can be mixed. */
export const tierOf = (id) => JUTSU[id].elements.length;

/** The highest level of one element inside a jutsu. */
export const MAX_LEVEL = 5;
export const COMBINE_LEVEL = 3; // for elements: the level at which two of them mix
const MIX_LEVELS = [0, COMBINE_LEVEL, 4, MAX_LEVEL]; // the same for each tier
/** Every element inside a jutsu must have reached this level before it can be mixed with another of its tier. */
export const mixLevel = (id) => MIX_LEVELS[tierOf(id)];
export const MAX_FORM = 3; // the most elements that shape a jutsu; later ones are absorbed

/** Forms that stay in the world for as long as the jutsu is held. */
const PERSISTENT = new Set(['orbit', 'beam', 'aura', 'bird', 'dragon']);
/** True for a jutsu that is always out, rather than cast every few seconds. */
export const isPersistent = (id) => PERSISTENT.has(JUTSU[id].form);

const EFFECT_TEXT = {
  burn: 'burns', push: 'pushes', wet: 'soaks', crack: 'cracks armour', shock: 'stuns', choke: 'weakens', freeze: 'freezes', root: 'holds',
};
/** "Stuns and soaks": what its hits do, in words. */
export function effectText(id) {
  const verbs = JUTSU[id].effects.map((e) => EFFECT_TEXT[e]), last = verbs.pop();
  const text = verbs.length ? `${verbs.join(', ')} and ${last}` : last;
  return text[0].toUpperCase() + text.slice(1);
}
