/**
 * Secret arts: the big move of each jutsu, performed when the player presses its key.
 * `script` is the choreography, in sim/arts-elements.js and sim/arts-fusions.js.
 * `power` is the damage of one full hit at level 1, for a single element.
 * `prop` swaps the big sprite that a script throws around. A mastered jutsu performs its art larger and harder.
 * `moves` marks arts that carry the ninja: they always end where the move ends.
 */
export const ARTS = {
  fire: { name: 'Dragon Pyre', kanji: '火龍', script: 'fire', cooldown: 11, power: 24, text: 'A serpent of flame tears through the crowd, then dives.' },
  water: { name: 'Great Wave', kanji: '大波', script: 'water', cooldown: 10, power: 24, moves: true, text: 'Ride a towering wave through the demons. You land where it breaks.' },
  wind: { name: 'Sky Splitter', kanji: '空断', script: 'wind', cooldown: 9, power: 34, moves: true, text: 'Dash through the demons in one draw of the blade. You stop where the slash ends.' },
  earth: { name: 'Falling Mountain', kanji: '落山', script: 'earth', cooldown: 10, power: 30, moves: true, text: 'Leap onto the demons and land like a mountain. You stay where you land.' },
  lightning: { name: 'Thunder Step', kanji: '雷歩', script: 'lightning', cooldown: 9, power: 28, moves: true, text: 'Become lightning and cut from demon to demon. You stop at the last one.' },

  steam: { name: 'Hundred Shadows', kanji: '百影', script: 'steam', cooldown: 11, power: 30, moves: true, text: 'Vanish and strike from everywhere. You reappear at the last strike.' },
  firestorm: { name: 'Inferno Coil', kanji: '炎獄', script: 'fire', cooldown: 11, power: 24, text: 'A greater serpent of fire hunts the crowd and explodes.' },
  lava: { name: 'Erupting Hell', kanji: '噴獄', script: 'lava', cooldown: 11, power: 36, text: 'Molten fists punch up through the ground.' },
  plasma: { name: 'Sunbreaker', kanji: '日輪', script: 'plasma', cooldown: 12, power: 11, text: 'Gather a small sun and fire all of it, while you keep moving.' },
  ice: { name: 'Still World', kanji: '凍界', script: 'crystal', cooldown: 12, power: 38, text: 'Everything in sight freezes, then breaks at once.' },
  forest: { name: 'Hands of the Forest', kanji: '樹掌', script: 'sandstorm', cooldown: 11, power: 58, text: 'Two great wooden hands rise and crush the crowd.' },
  thundercloud: { name: 'Judgement Bolt', kanji: '天罰', script: 'current', cooldown: 12, power: 42, text: 'Rain soaks everyone, then one bolt finds them all.' },
  sandstorm: { name: 'Colossus Clap', kanji: '砂掌', script: 'sandstorm', cooldown: 11, power: 58, text: 'Two giant palms of sand close on the crowd.' },
  thunder: { name: 'Drums of Heaven', kanji: '天鼓', script: 'drums', cooldown: 11, power: 26, text: 'Four drums sound around you, each louder than the last.' },
  crystal: { name: 'Shattered World', kanji: '晶砕', script: 'crystal', cooldown: 12, power: 38, text: 'Everything is sealed in crystal, then shatters.' },

  typhoon: { name: 'Twin Serpents', kanji: '双蛇', script: 'typhoon', cooldown: 11, power: 24, text: 'Two sea serpents coil around you and collide.' },
  stone: { name: 'Fists of the Mountain', kanji: '岩拳', script: 'lava', cooldown: 11, power: 40, text: 'Stone fists break out under the crowd.' },
  foxfire: { name: 'Fox Wedding', kanji: '狐嫁', script: 'tempest', prop: 'flame', cooldown: 10, power: 25, text: 'A crown of ghost flames lights up above you, then hunts.' },
  steel: { name: 'Rain of Blades', kanji: '刃雨', script: 'tempest', cooldown: 10, power: 25, text: 'A crown of blades forms above you and falls.' },
  phoenix: { name: 'Phoenix Rising', kanji: '鳳凰', script: 'firestorm', cooldown: 11, power: 36, moves: true, text: 'Take wing and steer the flight yourself. You land where you dive.' },
  volcano: { name: 'World Eruption', kanji: '大噴火', script: 'lava', cooldown: 12, power: 46, text: 'Burning fists as big as houses tear up the ground.' },
  avalanche: { name: 'White Tide', kanji: '雪崩', script: 'water', cooldown: 11, power: 28, moves: true, text: 'Ride the avalanche down through the demons. You land where it breaks.' },
  dragon: { name: 'Four Dragon Gate', kanji: '四龍門', script: 'typhoon', cooldown: 12, power: 25, heads: 4, text: 'Four dragons spiral out from you and meet head-on.' },
  sacredtree: { name: 'Roots of the World', kanji: '世界樹', script: 'lava', prop: 'tree', cooldown: 11, power: 42, text: 'Great trees break out under the crowd, and then the greatest of them.' },
  ironsand: { name: 'Iron Maw', kanji: '鉄顎', script: 'quicksand', cooldown: 11, power: 64, text: 'Black sand drags a crowd together and closes its jaws.' },
};

/** The art of any jutsu that holds all five elements at level 5. */
export const FIVE_ART = { name: 'Five-Element Seal', kanji: '五行封', script: 'five', cooldown: 12, power: 30, text: 'Each element strikes a point of a star around you, and then the star goes off.' };

/** How secret arts recharge and answer to the player. */
export const ART_RULES = {
  wait: { tier: [0, 1.8, 1.35, 0.8], mastered: 0.8, complete: 0.4 }, // the cooldown is multiplied by the one for its tier, and again once mastered, or by the last
  firstCharge: 1.5, // seconds before a new jutsu's art is ready
  buffer: 0.4, // a press this long before an art can start still counts
  mercy: 0.45, // seconds of safety after an art gives control back
};
