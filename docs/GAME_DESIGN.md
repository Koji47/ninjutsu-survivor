# Game design

What the game does today. The numbers live in `game/js/data/`, and where this page and the code differ, the code is right.

## Aims

- Mixing is the heart of the game. A run that never mixes should lose.
- Mixes make sense and are never random: fire and earth make lava.
- Mixing never makes the player weaker, and always gives something new or clearly stronger.
- Jutsu should feel like an anime fight that the player is in the middle of, not effects in the distance.
- Secret arts never stop the flow of play, and the ninja ends up where a move ends.
- The look is ink wash with clean, readable woodblock figures: demons, oni and torii gates.

## Elements and levels

There are five elements, and every other jutsu is a set of them. Each element inside a jutsu keeps its own level, from 1 to 5. Every level above the first also strengthens the whole jutsu:

| Element | Each level gives |
| --- | --- |
| Fire | 10% more damage |
| Water | 8% larger |
| Wind | 7% faster |
| Earth | Demons it hits take 3% more damage from everything |
| Lightning | 5% more chance to hit for double |

A mix grows with its **lowest** element, so raising all of them pays best:

- **Fused** at 3
- **Deepened** at 4, which adds something to its attack
- **Mastered** at 5, with a new name, new colours and a new power

## Mixing

Only jutsu of the same tier mix.

| Mix | Every element must be at | Result |
| --- | --- | --- |
| Two elements | 3 | Tier 2 |
| Two tier 2 jutsu | 4 | Tier 3 |
| Two tier 3 jutsu, both with an ultimate form | 5 | A merge that is both, see [Merging](#merging-two-ultimate-forms) |

- The result keeps every element and level. When both sides hold an element, its levels add up, and what goes past 5 still adds a little strength.
- At most three elements shape a jutsu. Later ones are **absorbed**: its hits then set off that element's echo, such as a small explosion for fire.
- Two tier 2 jutsu with no element in common let the player choose the tier 3 form.
- A jutsu made for the first time in a run gives a free card. Its secret art is ready at once.
- All five elements at 5 make a **Five-Element** jutsu, whose secret art is the Five-Element Seal unless it already has a pressed ultimate form.

### Merging two ultimate forms

Two tier 3 jutsu that have both taken their ultimate form become one, in one slot. Nothing is given up, and the merge can take in more later.

- **Both attacks go on**, each at 0.8 of its strength before the other's elements are added. Shared elements become spare strength.
- **Hits set each other off.** A hit of one part sets off a small piece of the other: typhoons, boulders, ghost lights, blades, feathers, fire bombs, icicles, young dragons, trees or iron sand.
- **A form that is always on stays on**, and carries the other's colour and shape. Dragon's Breath merged with Typhoon breathes typhoons.
- **Two pressed forms share one button.** The player chooses which one to take on. The other comes along: a Dragon Rider merged with Heart of the Typhoon rides inside a cyclone that pulses out typhoons.
- A part that still has its secret art plays it at the end of the other's.
- The name says what is inside, such as Typhoon Dragon Rider.

## Every jutsu

### Tier 1

| Jutsu | At level 1 | Secret art |
| --- | --- | --- |
| Fire | Hurls an exploding fireball at the nearest enemy. | Dragon Pyre |
| Water | Sends a wide wave at the nearest enemy. | Great Wave |
| Wind | Throws two cutting gusts. | Sky Splitter |
| Earth | A line of stone spikes bursts up toward the nearest enemy. | Falling Mountain |
| Lightning | A bolt leaps from your hand and jumps between enemies. | Thunder Step |

### Tier 2

| Jutsu | Made of | What it does | Mastered | Secret art |
| --- | --- | --- | --- | --- |
| Steam | Fire + Water | Scalding bursts swell out from you. | Phantom Mist | Hundred Shadows |
| Firestorm | Fire + Wind | A burning tornado roams the screen. | Hellfire Cyclone | Inferno Coil |
| Lava | Fire + Earth | Molten cracks race outward and stay hot. | Magma Vein | Erupting Hell |
| Plasma | Fire + Lightning | A burning beam sweeps around you. | Twin Suns | Sunbreaker |
| Ice | Water + Wind | Ice shards fly out in every direction and freeze. | Absolute Zero | Still World |
| Forest | Water + Earth | Roots burst up under the thickest crowd and hold it. | Living Forest | Hands of the Forest |
| Thundercloud | Water + Lightning | A heavy cloud drifts over the crowd and strikes it with lightning. | Endless Storm | Judgement Bolt |
| Sandstorm | Wind + Earth | A constant storm of sand grinds everything near you. | Great Desert | Colossus Clap |
| Thunder | Wind + Lightning | A thunderclap bursts out from you and stuns. | Heaven's Drum | Drums of Heaven |
| Crystal | Earth + Lightning | Crystal pillars rise and light cuts between them. | Prism | Shattered World |

### Tier 3

Each has two ultimate forms to choose from once it is mastered. One is a secret art to press, the other never stops.

| Jutsu | Made of | What it does | Mastered | Secret art | Ultimate forms |
| --- | --- | --- | --- | --- | --- |
| Typhoon | Fire + Water + Wind | A ring of warm sea and wind widens around you and throws enemies back. | Eye of the Storm | Twin Serpents | Heart of the Typhoon (pressed) / Wall of the Sea (always on) |
| Stone | Fire + Water + Earth | Boulders circle you and crush what they touch. | Moving Mountain | Fists of the Mountain | Stone Colossus (pressed) / Thousand Boulders (always on) |
| Foxfire | Fire + Water + Lightning | Ghost lights rise from the mist and hunt demons down. | Hundred Foxfires | Fox Wedding | Nine-Tailed Form (pressed) / Endless Night Parade (always on) |
| Steel | Fire + Wind + Earth | Three forged blades hunt enemies down by themselves. | Thousand Blades | Rain of Blades | Rider of the Sky Sword (pressed) / Unseen Blade (always on) |
| Phoenix | Fire + Wind + Lightning | A phoenix flies beside you and dives at enemies. | Undying Phoenix | Phoenix Rising | Phoenix Reborn (pressed) / Wings of Dawn (always on) |
| Volcano | Fire + Earth + Lightning | Burning rock falls on the thickest crowd. | Mountain of Fire | World Eruption | The Sky Falls (pressed) / Heart of Magma (always on) |
| Avalanche | Water + Wind + Earth | A wall of snow crosses the whole screen. | White Ruin | White Tide | Rider of the White Tide (pressed) / Eternal Winter (always on) |
| Dragon | Water + Wind + Lightning | A living dragon of sea and storm hunts through the crowd for you. | Twin Dragons | Four Dragon Gate | Dragon Rider (pressed) / Dragon's Breath (always on) |
| Sacred Tree | Water + Earth + Lightning | A great tree rises in the crowd. Its roots hold demons and its crown throws lightning. | World Tree | Roots of the World | Tree of All Worlds (pressed) / Walking Forest (always on) |
| Iron Sand | Wind + Earth + Lightning | A swarm of magnetic sand drags enemies into one spot and grinds them. | Black Sand | Iron Maw | Black Sun (pressed) / Iron Thorns (always on) |

## Effects and reactions

A new hit restarts an effect. Effects do not stack.

| Effect | What it does |
| --- | --- |
| Burn | Damage over time |
| Wet | Slows a little |
| Crack | The demon takes more damage |
| Shock | Stuns for a moment. Half as long on bosses |
| Choke | Its touch hurts less |
| Freeze, root | It cannot move. Not for bosses |
| Push | Throws it back. Not for bosses |

Three reactions reward mixing effects:

- **Burn and wet** end in a burst of steam.
- **Wet and shock:** chain lightning jumps two more times once it meets a wet demon.
- **Burn and push:** a burning demon that is thrown sets fire to those it meets.

## Cards

A level-up shows three cards. The first one leads to the next mix or raises a mix, if it can. The others are jutsu cards or upgrades to the ninja, in common, rare and epic strength. Upgrades have a limit, so that they never replace better jutsu. A run starts with 3 rerolls. Sealing a gate gives one more and a boss gives two.

## The night

| Time | What happens |
| --- | --- |
| From 0:25 | The first side quest, then a new one 22 seconds after each ends |
| From 0:42 | A captain every 42 seconds |
| From 0:50 | A demon gate about every 48 seconds |
| 3:20 | Great Tengu |
| 6:40 | Gashadokuro |
| 8:20 | Nine-Tailed Fox |
| 10:00 | Shuten-doji, the Oni King. Beating him wins the run |

The crowd grows from about 20 demons to 600. Health and damage climb with the hour (`healthAt` and `damageAt` in `data/enemies.js`).

- **Captains** are elite demons with a power: driving others into a rush, shielding them, setting the ground on fire, or calling more. They leave a magnet and a trophy.
- **Trophies** last for the whole run. A captain's works at once. A boss offers a choice of three stronger ones.
- **Demon gates** pour out demons until the player stands inside for 2.6 seconds. After 38 seconds a gate breaks and lets a captain through.
- **Side quests** are short objectives that reward one of three unique abilities.
- **Marked attacks** are drawn on the ground before they land, so that they can be avoided.
