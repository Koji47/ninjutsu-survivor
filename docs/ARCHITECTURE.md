# Architecture

Plain JavaScript modules, no framework, no build step and no runtime dependencies. The files in `game/` are what the browser runs.

## The layers

```mermaid
flowchart LR
  data[data/ what exists] --> sim[sim/ the rules]
  data --> render[render/ the picture]
  data --> ui[ui/ menus and sound]
  sim --> render
  sim --> ui
  render --> ui
  sim --> main[main.js]
  render --> main
  ui --> main
```

Arrows point from a module to those that use it.

- **`data/`** holds numbers, names and texts. Balancing mostly means editing here.
- **`sim/`** holds the rules. It never touches the page, the clock or `Math.random` directly, so whole runs can be played in Node with a seed.
- **`render/`** reads a `World` and draws it. It never changes the game.
- **`ui/`** fills in the HTML around the canvas, plays sound and reads input.
- **`main.js`** joins them: it owns the current mode, the world and the frame loop.

`World` reports to the outside through one function, `emit(name, data)`. `onEvent` in `main.js` turns those reports into sound, messages and changes of mode.

## A frame

`frame` in `main.js` runs once per display frame:

1. Read input and pass it to `world.step(dt, input)`. A frame is never longer than 1/30 s, so a slow computer gets a slower game rather than a skipping one.
2. If something waits to be chosen, open its screen. This never interrupts a dash.
3. Update the display, then draw the world. A paused world is drawn too, with no time passing.

`World.step` runs the systems in a fixed order:

1. **Stage and effects.** The stage decides how much time passes: none in a freeze frame, less in slow motion.
2. **Player and spawner.** The ninja moves, then new demons arrive.
3. **Grid.** The spatial grid is rebuilt, before anything looks for a target.
4. **Arts and casts.** Secret arts run at full speed even while the world is slowed.
5. **Gates, quests, captains, unique abilities.**
6. **Attacks, then combat.** Attacks move and hit. Combat then settles burning, echoes and queued explosions.
7. **Demons, shots, marked attacks.**
8. **Sweep.** The dead are removed, and last of all pickups move.

## Main objects

| Object | File | What it is |
| --- | --- | --- |
| `World` | `sim/world.js` | One run. Start reading here |
| Held jutsu | `world.held` | `{ id, levels, spare, peak, path, merged }`, plus live values such as `stats` and `cooldown`, rebuilt by `setHeld` |
| Part of a merge | `held.others` | A live jutsu of its own inside another one. `world.parts` lists them all, `data/merges.js` has the rules |
| `Enemies` | `sim/enemies.js` | The crowd, as parallel typed arrays |
| `Grid` | `sim/enemies.js` | Finds demons near a point or a line |
| Attack | `sim/attacks.js` | A plain object with a `kind`. `BEHAVIOURS[kind]` moves it and `ART[kind]` draws it |
| `Act` | `sim/arts.js` | What the script of a secret art can do |
| `Stage` | `sim/stage.js` | Freeze frames, slow motion, darkness, zoom and large props |
| `Effects` | `sim/effects.js` | Everything that is only there to be seen |

`sim/progression.js`, `data/growth.js`, `data/mixing.js` and `sim/ways.js` are pure functions over held jutsu. The menus use them to show what a card or a mix would do before the player commits.

## Secret arts are generators

Each art is a generator function. `yield` waits one frame and returns its length, and `over` and `wait` in `sim/timing.js` build on that:

```js
*example(act) {
  act.stage.set({ pace: 0.4 });              // slow the world
  yield* over(0.3, (t) => { /* t runs from 0 to 1 */ });
  act.burst(act.player.x, act.player.y, 160); // hit everything around the ninja
  act.release();                              // give control back
}
```

Only one art may move the ninja at a time. The others play around the ninja.

## What keeps it fast

- **Rows, not objects.** Demons are rows in typed arrays, packed from 0 to `count - 1`.
- **A grid.** It is rebuilt every step with a counting sort, so nothing compares every demon with every other.
- **One draw call for all sprites.** Every sprite is drawn once into a single texture. A frame is then one draw call for the ground and one for all sprites.
- **Hard limits.** `LIMITS` in `config.js` caps everything. At the cap, old effects give way and gems merge without losing value.
- **Reuse.** Finished attacks are used again.

### Rules to keep when changing this

- A row can belong to another demon after `sweep`. Keep an `id` for longer than one step, as captains and marked attacks do.
- A demon with `hp <= 0` stays in its row until the end of the step. Loops over all rows have to skip it. Grid queries already do.
- Behaviours share one query buffer (`found`), so a query overwrites the results of the last one.
- An explosion that a hit sets off goes through `combat.burst`, which queues it. Dealing its damage directly could recurse.
- Take random numbers in `sim/` from `world.random`, or seeded runs stop repeating.

## Colours and sprites

Sprites are vector drawings in `render/sprites.js`. Demons and scenery name materials whose colours are in `render/style.js`. Attack sprites are drawn in three marker colours, `TINT`, `HOT` and `INK`, which the shader swaps for the colours of the jutsu. So one drawing serves every element.

## What is stored

The browser keeps one `localStorage` entry, `ninjutsu-survivor`: the longest run, the mixes found so far and the settings. Nothing is sent anywhere.

## Looking inside a running game

The browser console has `ninja`:

```js
ninja.game.world.trophies.take('dash')   // give yourself a trophy
ninja.game.world.spawner.boss('king')    // call the final boss
```
