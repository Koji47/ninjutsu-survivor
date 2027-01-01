# Ninjutsu Survivor

A roguelike survivor for the browser, in Japanese ink wash. Five elements, twenty mixes, and ten minutes to last against a night parade of demons before the Oni King arrives.

![The title screen](docs/images/title.png)

![A fight in the sixth minute](docs/images/fight.png)

## Play it

You need [Node.js](https://nodejs.org) 22 or newer. The game itself has no dependencies and no build step.

```sh
npm start
```

Then open <http://localhost:8080>. Set `PORT` to use another port.

Every push to `main` that changes `game/` runs the rule tests and publishes the game with GitHub Pages, at <https://koji47.github.io/ninjutsu-survivor/>. Only the `game/` folder is served. The workflow is `.github/workflows/pages.yml`.

Opening `game/index.html` straight from the disk does not work, because browsers only load JavaScript modules from a server. Any static host works: upload the contents of `game/`.

The browser needs WebGL 2. Fonts come from Google Fonts, and the game falls back to system fonts when offline.

## Controls

| | Keyboard | Touch | Gamepad |
| --- | --- | --- | --- |
| Move | WASD or arrows | Drag anywhere | Left stick |
| Secret arts | 1 to 5 | Round buttons | A, B, X, Y and the shoulder buttons |
| Shadow Step, once earned | Space | Its round button | The next button after your arts |
| Combine jutsu | C | Combine button | |
| Jutsu chart | E | Chart button | |
| Reroll cards | R | Reroll button | |
| Pause | Esc or P | Pause button | |
| Sound on or off | M | Settings | |

The **Guide** button on the title screen and in the pause menu explains everything in the game: elements, mixes, demons, bosses, pickups and upgrades.

Jutsu cast themselves. You steer, choose cards, decide what to mix, and press secret arts.

## How a run works

1. Pick one of five elements: fire, water, wind, earth or lightning.
2. Level up to learn more elements, raise the ones you have, or strengthen the ninja.
3. Mix two elements at level 3 into a **tier 2** jutsu.
4. Mix two tier 2 jutsu, with every element in them at 4, into a **tier 3** jutsu.
5. Raise all its elements to 5 and choose one of two **ultimate forms**.
6. **Merge** two ultimate forms into one jutsu that is both, such as a Typhoon Dragon Rider.
7. Beat the Oni King, who arrives at 10:00.

On the way there are captains with trophies, demon gates to seal, side quests that reward unique abilities, and three more bosses. [Game design](docs/GAME_DESIGN.md) has every mix and rule.

## The code

```
game/            the whole game, ready to be served as it is
  index.html     the page, with an empty element for each screen
  css/           the look of the menus
  js/
    main.js      entry point: modes, input, frame loop
    config.js    hard limits and run-wide numbers
    data/        what exists: jutsu, demons, cards, quests, trophies
    sim/         the rules, with no browser code
    render/      WebGL drawing, sprites and effects
    ui/          menus, display, sound, input, settings
tests/           rule tests, browser tests, balance and picture tools
docs/            design, architecture and how to extend the game
```

- [Architecture](docs/ARCHITECTURE.md): how the parts fit together and what keeps hundreds of demons fast
- [Adding things](docs/EXTENDING.md): new jutsu, demons, cards, sprites and sounds, step by step
- [Game design](docs/GAME_DESIGN.md): the rules, every mix and the plan for the night
- [Testing](docs/TESTING.md): the tests and the balance and picture tools

## Test it

```sh
npm test                          # the rules, no installation needed

npm install                       # once, for the browser tests
npx playwright install chromium   # once
npm run test:browser
```

## Status

Playable from start to finish. Balance has been tuned with a bot, not with many human players. It has not been tested on a real phone. "Ninjutsu Survivor" is a working title.
