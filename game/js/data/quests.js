/** Small objectives. Only one runs at a time, and finishing it earns a choice of relics. */
export const QUESTS = {
  lanterns: { name: 'Light the lanterns', text: 'Touch the three stone lanterns.', goal: 3, time: 45 },
  thief: { name: 'Catch the thief', text: 'A tanuki has stolen a relic. Run it down.', goal: 1, time: 40 },
  slaughter: { name: 'Cut them down', text: 'Defeat demons before time runs out.', goal: (time) => 45 + time * 0.52, time: 25 },
  untouched: { name: 'Untouchable', text: 'Do not get hit.', goal: 15, time: 45, seconds: true },
  artful: { name: 'Show your art', text: 'Defeat demons with secret arts.', goal: (time) => 25 + time * 0.24, time: 45 },
  captain: { name: 'Hunt the captain', text: 'Defeat the marked captain.', goal: 1, time: 50 },
};
/** Seconds before the first quest and between quests, and how many unique abilities to choose from. */
export const QUEST_RULES = { first: 25, rest: 22, choices: 3 };

/** Unique abilities, found only through quests. Each can be earned once. What they do is in sim/relics.js. */
export const RELICS = {
  step: { name: 'Shadow Step', kanji: '瞬', color: '#3a4766', active: 4, text: 'A new button (Space): a dash that passes through demons and cuts them.' },
  fox: { name: 'Fox Companion', kanji: '狐', color: '#d97a35', text: 'A fox spirit fights beside you and grows with your power.' },
  twin: { name: 'Shadow Twin', kanji: '双', color: '#5d5a72', text: 'A shadow follows you and repeats a third of what you cast.' },
  feather: { name: 'Phoenix Feather', kanji: '鳳', color: '#e2681c', text: 'When you would die, burst into flame and return with half your health. Works once.' },
  hourglass: { name: 'Cracked Hourglass', kanji: '刻', color: '#a3854c', text: 'When you are hit, time crawls for two seconds.' },
  mask: { name: 'Oni Mask', kanji: '面', color: '#c5301d', text: 'The lower your health, the harder you hit, up to double.' },
  souls: { name: 'Soul Chain', kanji: '魂', color: '#6b8fc9', text: 'Every 25th demon you defeat explodes.' },
  scroll: { name: 'Forbidden Scroll', kanji: '禁', color: '#6652a8', text: 'Secret arts recharge 35% faster and hit 25% harder.' },
  drum: { name: 'Heart Drum', kanji: '鼓', color: '#a8492f', text: 'Every eight seconds you send out a shockwave that clears enemy shots.' },
  luck: { name: 'Lucky Coin', kanji: '銭', color: '#c79a35', text: 'Rare and epic cards show up twice as often, and you gain 3 rerolls.' },
};
