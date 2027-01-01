/**
 * The last upgrade of a tier 3 jutsu. Once every element in it is at 5 the player picks one of two paths, for good.
 * `art`: it replaces the secret art, so it is pressed. `lasts` marks a form the ninja takes on, in seconds: it is
 *        steered with the movement keys, nothing can hurt it, and a second press ends it early.
 *        `swarm` puts `count` of them in the world; `calm` leaves out the jutsu's own effects.
 * `always`: an attack from sim/ultimate-attacks.js that never stops, on top of what the jutsu already does.
 * `short`: the name to use inside a merge (data/merges.js), where the full one would read badly.
 * Scripts are in sim/ultimate-arts.js. `sprite` is the drawing on its card.
 */
export const ULTIMATES = {
  typhoon: [
    { id: 'eye', name: 'Heart of the Typhoon', kanji: '颶', sprite: 'coil', text: 'Become the storm. You run faster inside a cyclone that drags demons in and tears them apart.',
      art: { script: 'cyclone', cooldown: 24, power: 17, lasts: 7 } },
    { id: 'seawall', name: 'Wall of the Sea', kanji: '海', sprite: 'wave', text: 'A ring of towering waves never leaves you. It hurls demons back and swallows their shots.',
      always: { kind: 'seawall', damage: 17, size: 185 } },
  ],
  stone: [
    { id: 'colossus', name: 'Stone Colossus', kanji: '巨', sprite: 'colossus', text: 'Become a giant of rock. Every step you take is an earthquake.',
      art: { script: 'colossus', cooldown: 24, power: 40, lasts: 7 } },
    { id: 'belt', name: 'Thousand Boulders', kanji: '礫', sprite: 'boulder', text: 'A wide belt of boulders circles you and hurls itself at the crowd without end.',
      always: { kind: 'belt', damage: 16, size: 24, orbit: 178, count: 9, every: 0.3 } },
  ],
  foxfire: [
    { id: 'ninetails', name: 'Nine-Tailed Form', kanji: '尾', sprite: 'ninetails', text: 'Become a nine-tailed fox. You run twice as fast and leave ghost fire wherever you go.',
      art: { script: 'ninetails', cooldown: 24, power: 40, lasts: 7 } },
    { id: 'parade', name: 'Endless Night Parade', kanji: '灯', sprite: 'flame', text: 'Nine great ghost flames never burn out. They hunt around you day and night.',
      always: { kind: 'wisp', damage: 13, size: 27, count: 9, swarm: true } },
  ],
  steel: [
    { id: 'skysword', name: 'Rider of the Sky Sword', kanji: '剣', sprite: 'katana', text: 'Stand on a giant blade and fly. A flock of swords follows and cuts down all you pass.',
      art: { script: 'skysword', cooldown: 24, power: 38, lasts: 6 } },
    { id: 'unseen', name: 'Unseen Blade', kanji: '絶', sprite: 'slash', text: 'You never stop drawing your sword. Demons that come near are cut down before they see it.',
      always: { kind: 'iai', damage: 17, size: 26, reach: 250, length: 330, every: 0.13 } },
  ],
  phoenix: [
    { id: 'reborn', name: 'Phoenix Reborn', kanji: '翔', sprite: 'phoenix', text: 'Become the phoenix. Fly for as long as it burns, set the ground on fire and heal as you go.',
      art: { script: 'phoenix', cooldown: 24, power: 28, lasts: 6 } },
    { id: 'wings', name: 'Wings of Dawn', kanji: '翼', sprite: 'feather', text: 'Wings of fire open on your back and stay. They sweep both sides of you and rain burning feathers.',
      always: { kind: 'wings', damage: 24, size: 150, feathers: 8, every: 0.55 } },
  ],
  volcano: [
    { id: 'skyfall', name: 'The Sky Falls', short: 'Falling Sky', kanji: '隕', sprite: 'sun', text: 'Burning rock rains on every demon in sight, and then the sky itself comes down.',
      art: { script: 'skyfall', cooldown: 22, power: 42 } },
    { id: 'heart', name: 'Heart of Magma', kanji: '溶', sprite: 'magma', text: 'You are the volcano. Lava floods the ground you walk on and fire bombs burst out of you.',
      always: { kind: 'magma', damage: 7.5, size: 62, bombs: 15, every: 0.3 } },
  ],
  avalanche: [
    { id: 'whiteride', name: 'Rider of the White Tide', kanji: '雪', sprite: 'greatwave', text: 'Ride an avalanche that does not end. Steer it anywhere and carry the whole parade away.',
      art: { script: 'whiteride', cooldown: 24, power: 24, lasts: 6 } },
    { id: 'winter', name: 'Eternal Winter', kanji: '冬', sprite: 'pillar', text: 'A blizzard follows you across the world. Demons freeze where they stand and icicles fall on them.',
      always: { kind: 'winter', damage: 5, size: 58, icicle: 52, every: 0.14, freeze: 2.8, calm: true } },
  ],
  dragon: [
    { id: 'rider', name: 'Dragon Rider', kanji: '騎', sprite: 'dragon', text: 'Climb onto a great dragon and steer it through the crowd. Its body crushes and its storm strikes.',
      art: { script: 'rider', cooldown: 24, power: 48, lasts: 7 } },
    { id: 'breath', name: "Dragon's Breath", kanji: '息', sprite: 'flame', text: 'A dragon wakes at your shoulder and never stops breathing fire.',
      always: { kind: 'breath', damage: 15, size: 330, spread: 0.46 } },
  ],
  sacredtree: [
    { id: 'worldtree', name: 'Tree of All Worlds', kanji: '界', sprite: 'tree', text: 'A tree as wide as the sky grows where you stand. Its roots hold all, its crown strikes all, its shade heals you.',
      art: { script: 'worldtree', cooldown: 24, power: 45 } },
    { id: 'grove', name: 'Walking Forest', kanji: '歩', sprite: 'roots', text: 'Sacred trees spring up wherever you walk, throw lightning and heal you.',
      always: { kind: 'grove', damage: 34, size: 104, jumps: 4, every: 1.3, stays: 5 } },
  ],
  ironsand: [
    { id: 'blacksun', name: 'Black Sun', kanji: '黒', sprite: 'pit', text: 'Send out a black sun the way you are heading. Everything falls into it, and then it dies.',
      art: { script: 'blacksun', cooldown: 22, power: 18 } },
    { id: 'thorns', name: 'Iron Thorns', kanji: '棘', sprite: 'spire', text: 'The sand never sleeps. Spears of iron run through whatever comes near, and shots break on it.',
      always: { kind: 'thorns', damage: 19, size: 17, reach: 290, count: 5, shield: 105, every: 0.34 } },
  ],
};
/** The path a held jutsu has taken, if any. */
export const ultimateOf = ({ id, path }) => (path ? ULTIMATES[id]?.find((u) => u.id === path) : undefined);
/** True once a jutsu has to pick a path. */
export const choosesPath = ({ id, path, mastered }) => !!mastered && !path && id in ULTIMATES;
