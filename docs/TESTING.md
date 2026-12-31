# Testing

## The rules

```sh
npm test
```

Runs in Node and needs no installation. The tests cover mixing, cards, secret arts, captains, trophies, marked attacks and ultimate forms.

## The page

```sh
npm install
npx playwright install chromium
npm run test:browser
```

Plays the real page with keys and touch, then times a fight with 600 demons. It saves pictures in `test-results/`. WebGL runs in software here, so the drawing time says little about a real graphics card. Run it on its own, because a busy computer can make it time out.

## Balance

A bot plays whole runs without a browser:

```sh
npm run simulate -- 1 0          # one run with seed 0
npm run simulate -- 4 0 brief    # four runs, one line each
npm run simulate -- 1 0 nomix    # never mixes: should lose
```

The top of `tests/sim.mjs` lists all flags. When the ten-minute night was tuned, the bot won 9 of 12 runs when it climbed the tiers. It won none of 4 when it never mixed, and none of 4 when it stopped at tier 2. The bot is not a person, so treat this as a comparison between ways of playing and not as the difficulty.

```sh
npm run bench                    # how fast each jutsu clears a crowd
npm run bench -- steam lava      # only these
npm run bench -- paths dragon    # ultimate forms, compared with none
```

## Pictures

These need the same installation as the browser test.

| Command | What it shows |
| --- | --- |
| `node tests/shot.mjs <scene> out.png [width] [height] [touch]` | One screen, such as `title`, `boss` or `play:dragon5!rider`. The file lists all scenes |
| `node tests/sheet.mjs attack out.png dragon steam5` | Four moments of each jutsu. `art` and `form` show secret arts and ultimate forms |
| `node tests/demons.mjs out.png kappa ushioni:1` | The attack of each demon |
| `node tests/sprites.mjs out.png player king` | Drawings at a large size |

In a jutsu name, `5` sets the level of its elements and `!rider` picks an ultimate form.
