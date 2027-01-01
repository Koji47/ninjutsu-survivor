# Adding things

Run `npm test` after each change. Paths are relative to `game/js/`.

## Change the balance

| What | Where |
| --- | --- |
| Length of a run, slots, rerolls, the player | `config.js` |
| Damage, size and cooldown of a jutsu | `stats` in `data/jutsu.js` |
| What levels and tiers are worth | `data/growth.js` |
| Level needed to mix | `MIX_LEVELS` in `data/jutsu.js` |
| Demons, waves, events, gates | `data/enemies.js` |
| Upgrade cards and their limits | `data/boons.js` |
| Captains, trophies, quests | `data/captains.js`, `data/trophies.js`, `data/quests.js` |

Then check with the simulated runs in [Testing](TESTING.md).

## A new way to attack

1. Add a function to `CASTS` in `sim/casts.js`. It adds attacks with `world.attacks.add(kind, held, {...})`, and returns `false` when there is nothing to aim at.
2. For a new kind of attack, add its behaviour to `BEHAVIOURS` in `sim/attacks.js`.
3. Draw it: add a function with the same name to `ART` in `render/attack-art.js`. If it lies on the ground, add the name to `GROUND` too.
4. Set `form` of a jutsu in `data/jutsu.js` to the new cast.

A form that is always out, instead of being cast every few seconds, also belongs in `PERSISTENT` in `data/jutsu.js`.

## A new jutsu

There is one jutsu for each set of up to three elements, and all 25 exist. A test checks this. To change what a set makes, edit its entry in `JUTSU`, and its secret art in `data/arts.js`.

A sixth element would need its own jutsu, a mix with every element and every pair, a gift and an echo in `data/growth.js`, an echo in `sim/echoes.js`, secret arts, and a place in the chart (`CIRCLE` in `ui/chart.js`, which is laid out for five).

## A new secret art or ultimate form

1. Write the script as a generator in `sim/arts-elements.js`, `sim/arts-fusions.js` or `sim/ultimate-arts.js`.
2. Name it as `script` in `data/arts.js` or `data/ultimates.js`.
3. Set `moves: true` in `data/arts.js` if it carries the ninja. It then has to end where the ninja lands.

Each tier 3 jutsu also says what it lends in a merge: `MERGES` in `data/merges.js`, its spark in `SPARKS` (`sim/merge-attacks.js`), and for a pressed form an escort in `ESCORTS` (`sim/escorts.js`), named after the script.

An ultimate path that never stops uses `always` instead of `art`. Its attack goes in `sim/ultimate-attacks.js` and its drawing in `render/ultimate-art.js`.

## A new demon

1. Add it to `ENEMIES` in `data/enemies.js`, and to `WAVES` or `EVENTS` so that it turns up.
2. Draw a sprite with the same id in `render/sprites.js`, with two frames for walking.
3. For a special attack, add a function to `MINDS` in `sim/minds.js` and name it as `ai`. Use `channel` for the rhythm of winding up and letting go, and `world.hazards` for attacks that are marked on the ground.
4. Give it a `name` and a `hint`, which are shown when it first appears.
5. Describe it in `DEMONS` in `data/guide.js`. A test fails until it is there.

## A new upgrade, unique ability, trophy or quest

- **Upgrade card:** add it to `BOONS`. If it raises a new strength, add that to `startingMods` and use it in the rules.
- **Unique ability:** add it to `RELICS` in `data/quests.js`, and what it does to `sim/relics.js`.
- **Trophy:** add it to `TROPHIES`. One with a `stat` needs no more code. Anything else goes in `sim/trophies.js`.
- **Quest:** add it to `QUESTS`, and how it is counted to `sim/quests.js`.

A new pickup also needs a line in `PICKUPS` in `data/guide.js`. The guide finds upgrades, trophies, quests and unique abilities by itself.

## A new sprite or sound

- **Sprite:** write a function that draws around (0, 0), facing right, and add it to `SPRITES`. Use `demon(...)` for figures and `fx(...)` for anything that takes a jutsu's colours. `node tests/sprites.mjs out.png <name>` shows it large.
- **Sound:** add a `case` to `play` in `ui/audio.js`. There are no sound files. In the rules, call `world.sound('name')`.

## Style of the code

- Two spaces, single quotes and semicolons.
- Every module opens with what it is for. Comments say what a thing is for or why it is so, not what each line does.
- Game text is plain and short. Numbers in a text should come from the data.
