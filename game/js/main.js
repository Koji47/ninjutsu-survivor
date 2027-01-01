/**
 * The browser's entry point: it owns the game's state machine (title, playing, choosing, paused and so on), wires the rules in
 * sim/ to the picture, sound and menus, and runs the frame loop. The rules themselves know nothing about this file.
 */
import { Scene } from './render/scene.js';
import { paintPoster } from './render/poster.js';
import { STYLE } from './render/style.js';
import { World } from './sim/world.js';
import { CAPTAINS } from './data/captains.js';
import { QUESTS } from './data/quests.js';
import { TROPHIES } from './data/trophies.js';
import { ULTIMATES } from './data/ultimates.js';
import { JUTSU } from './data/jutsu.js';
import { Book, madeText } from './ui/forge.js';
import { Input } from './ui/input.js';
import { Screens } from './ui/screens.js';
import { Settings } from './ui/settings.js';
import { Sound } from './ui/audio.js';

const SAVE_KEY = 'ninjutsu-survivor';
const MAX_STEP = 1 / 30; // below 30 fps the game slows down instead of skipping

/** What an earlier visit left in localStorage: { longest, found, ...settings }. Empty if there is none, or it cannot be read. */
const saved = (() => {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)) ?? {}; } catch { return {}; }
})();
const DEAF = 350; // milliseconds after cards appear in which number keys, just used for secret arts, are ignored

/** won: trophies whose message waits for the cards to close. shown: the one on screen now, { trophy, until }. mastered: a mix whose name waits for the cards to close. met: kinds of captain seen in this run. mode: 'title' | 'playing' | 'choosing' | 'forge' | 'chart' | 'guide' | 'paused' | 'settings' | 'ending' | 'result' */
const game = { mode: 'title', world: null, cards: [], relics: null, trophies: null, choosing: false, back: '', openedAt: 0, endTimer: 0, mastered: null, met: new Set(), won: [], shown: null };

const poster = document.getElementById('poster');
const canvas = document.getElementById('game');
const sound = new Sound();
const scene = new Scene(canvas);
const input = new Input(canvas, document.getElementById('stick'));

/** Progress kept between visits: the longest run in seconds, and every mix and mastered form ever made. */
const kept = { best: saved.longest ?? 0, found: saved.found ?? [] };
const save = () => {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ longest: kept.best, found: kept.found, ...settings.kept })); } catch { /* private window: play on without saving */ }
};
const book = new Book(kept.found, (found) => { kept.found = found; save(); });

/** What each setting does. */
const settings = new Settings(saved, {
  autoAim: (on) => { if (game.world) game.world.autoAim = on; },
  sound: (on) => sound.setMuted(!on),
  ...Object.fromEntries(['volume', 'music', 'effects'].map((name) => [name, (percent, done) => {
    sound.setLevel(name, percent);
    if (done && game.mode === 'settings') sound.play('pickup'); // to hear the new level
  }])),
  fullscreen: (on) => { // may be refused; the switch then goes back
    (on ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(showFullscreen);
  },
  view: (name) => { scene.reach = { near: 0.82, normal: 1, far: 1.22 }[name]; fit(); },
  detail: (name) => { scene.sharpest = { sharp: 2, fast: 0.75 }[name]; fit(); },
  shake: (on) => { scene.shakes = on; },
  flashes: (on) => { scene.flashes = on; },
  numbers: (on) => { scene.showNumbers = on; },
  map: (on) => { document.getElementById('map').hidden = !on; },
}, save);

/** Brings the switch in line with the browser, which can leave full screen without asking. */
function showFullscreen() {
  settings.values.fullscreen = !!document.fullscreenElement;
  settings.show('fullscreen');
}

/** Fits the picture to the window. */
function fit() {
  scene.resize();
  if (game.world) Object.assign(game.world, { viewW: scene.view.width, viewH: scene.view.height });
  if (game.mode === 'title') paintPoster(poster);
}

/** Everything the World reports with `emit(name, data)` arrives here and becomes sound, messages or a change of mode. */
function onEvent(name, data) {
  if (name === 'sound') sound.play(data);
  if (name === 'boss') {
    sound.play('boss');
    screens.announce(data.name);
  }
  if (name === 'captain') {
    sound.play('horn');
    screens.captain(data, CAPTAINS[data.kind], !game.met.has(data.kind));
    game.met.add(data.kind);
  }
  if (name === 'trophy') {
    game.won.push(data); // shown once nothing is in the way
  }
  if (name === 'art') screens.art(data);
  if (name === 'artend') screens.tally(data);
  if (name === 'mastered') { // shown once the cards are out of the way
    game.mastered = data;
    book.add(data);
    sound.play('merge');
  }
  if (name === 'ultimate') {
    game.mastered = null;
    game.ascended = data;
    sound.play('merge');
  }
  if (name === 'news') screens.hint(data);
  if (name === 'met') screens.hint(`${data.name}: ${data.hint[0].toLowerCase()}${data.hint.slice(1)}`);
  if (name === 'early') sound.play('early');
  if (name === 'quest') {
    const { name: title, text } = QUESTS[data.quest.id];
    sound.play({ new: 'gate', done: 'fuse', failed: 'boss' }[data.state]);
    screens.hint({ new: `Side quest: ${text}`, done: `${title}: done`, failed: `${title}: failed` }[data.state]);
  }
  if (name === 'gate') {
    const news = {
      cursed: ['gate', 'A demon gate has opened. Stand inside it to seal it.'],
      sealed: ['fuse', 'Gate sealed. You gain a reroll.'],
      broken: ['boss', 'The gate broke. A captain is through.'],
    }[data.state];
    sound.play(news[0]);
    screens.hint(news[1]);
  }
  if (name === 'over') {
    game.mode = 'ending';
    game.endTimer = data === 'won' ? 2.4 : 1.4;
    sound.play('over');
  }
}

/** Everything a button or key can do. Buttons name their action in `data-act`, see ui/screens.js. */
const actions = {
  /** Begins a new run with one element. */
  start(element) {
    sound.unlock();
    const { width, height } = scene.view;
    game.mastered = game.ascended = game.shown = game.path = null;
    game.won = [];
    game.met = new Set();
    game.world = new World({ start: element, emit: onEvent, viewW: width, viewH: height, autoAim: settings.values.autoAim });
    play();
  },

  /** Performs a secret art: slots follow the order of the buttons. */
  art(slot) {
    const { world, mode } = game;
    if (mode === 'playing') world.arts.press(world.abilities()[slot]);
  },

  /** Takes the card, path, trophy or unique ability at `index`: whichever is being offered. */
  card(index) {
    const { world, cards, relics, trophies } = game;
    if (game.mode !== 'choosing') return;
    if (game.path) {
      const path = ULTIMATES[game.path.id][index];
      if (!path) return;
      world.takePath(game.path.id, path.id);
    } else if (trophies) {
      if (!trophies[index]) return;
      world.trophies.choose(trophies[index]);
    } else if (relics) {
      if (!relics[index]) return;
      world.takeRelic(relics[index]);
      sound.play('fuse');
    } else {
      if (!cards[index]) return;
      world.takeCard(cards[index]);
    }
    nextChoice();
  },

  /** Pays a reroll for three new cards. Only level-up cards can be rerolled. */
  reroll() {
    if (game.mode !== 'choosing' || game.path || game.relics || game.trophies || !game.world.reroll()) return;
    dealCards();
    sound.play('level');
  },

  /** Opens the combining panel, from the fight or from the level-up cards. */
  forge() {
    if (game.mode !== 'playing' && !(game.mode === 'choosing' && !game.path && !game.relics && !game.trophies)) return;
    game.choosing = game.mode === 'choosing';
    game.mode = 'forge';
    input.release();
    screens.forge(game.world, game.choosing);
  },

  /** Opens the jutsu chart from any screen, and goes back there afterwards. */
  chart() {
    if (!['title', 'playing', 'choosing', 'forge', 'paused'].includes(game.mode) || (game.mode === 'choosing' && (game.path || game.relics || game.trophies))) return;
    game.back = game.mode;
    game.mode = 'chart';
    input.release();
    screens.chart(game.world, game.back);
  },

  /** `form` picks one result when two jutsu can become several. */
  combine(a, b, form) {
    const { world, mode } = game;
    if (mode !== 'forge' && mode !== 'chart') return;
    const from = [a, b].map((id) => ({ ...world.held.find((t) => t.id === id) })), result = world.combine(a, b, form);
    if (!result) return;
    if (mode === 'chart') {
      game.choosing = game.back === 'choosing' || (game.back === 'forge' && game.choosing);
      game.mode = 'forge';
    }
    const made = madeText(result, from, book.add(result.made));
    sound.play('merge');
    game.cards = []; // they may have been about a jutsu that is gone
    screens.forge(world, game.choosing, made);
  },

  pause() {
    if (game.mode !== 'playing') return;
    input.release();
    showPause();
  },

  /** Goes back one step from whatever screen is open. */
  resume() {
    if (game.mode === 'chart') {
      game.mode = game.back;
      if (game.back === 'title') return actions.title();
      if (game.back === 'paused') return showPause();
      if (game.back === 'forge') return screens.forge(game.world, game.choosing);
      if (game.back === 'playing') return play();
      return screens.levelUp(game.world, game.cards);
    }
    if (game.mode === 'forge' && game.choosing) {
      game.mode = 'choosing';
      if (game.cards.length) screens.levelUp(game.world, game.cards);
      else dealCards();
    } else if (game.mode === 'settings' || game.mode === 'guide') {
      if (game.world) showPause();
      else actions.title();
    } else if (game.mode === 'paused' || game.mode === 'forge') play();
  },

  /** Opens the guide, from the title or the pause menu. */
  guide() {
    if (game.mode !== 'title' && game.mode !== 'paused') return;
    game.mode = 'guide';
    screens.guide(!!game.world);
  },

  /** Opens the settings, from the title or the pause menu. */
  settings() {
    if (game.mode !== 'title' && game.mode !== 'paused') return;
    game.mode = 'settings';
    sound.unlock();
    screens.settings(!!game.world);
  },

  /** Ends the run, if there is one, and shows the title. */
  title() {
    game.mode = 'title';
    game.world = null;
    paintPoster(poster);
    screens.show('title');
  },
};
const screens = new Screens(actions, book);

/** Opens the pause menu. */
function showPause() {
  game.mode = 'paused';
  screens.paused(game.world);
}

/** Returns to the fight, and announces what was mastered or ascended while the cards were open. */
function play() {
  game.mode = 'playing';
  screens.show(null);
  input.release();
  document.activeElement?.blur();
  if (game.ascended) screens.ascended(game.ascended);
  else if (game.mastered) screens.mastered(game.mastered);
  game.mastered = game.ascended = null;
}

/** True while the player has something to choose before the fight goes on. */
const choicesWait = (world) => !!world.choosing || world.levelsPending > 0 || world.relicOffers.length > 0 || world.trophies.offers.length > 0;

/**
 * Trophy messages wait until the magnet's XP is in and the last level-up is chosen, and then play one after the other.
 * One that a menu interrupts plays again afterwards.
 */
function trophyNews(world) {
  const now = world.time, { shown } = game;
  if (shown && now < shown.until) return;
  game.shown = null;
  if (!game.won.length || world.gems.gems.some((g) => g.speed > 0) && now - (game.waited ??= now) < 2.5) return;
  game.waited = undefined;
  const trophy = game.won.shift();
  game.shown = { trophy, until: now + 3 };
  sound.play('trophy');
  screens.trophy(TROPHIES[trophy.id], trophy.amount);
}

/** The ultimate form of a mastered tier 3 jutsu first, then level-ups, then rewards from side quests and bosses, then back to the fight. */
function nextChoice() {
  const { world } = game;
  game.relics = game.trophies = game.path = null;
  if (!choicesWait(world)) return play();
  game.mode = 'choosing';
  if (game.shown && world.time < game.shown.until - 0.8) game.won.unshift(game.shown.trophy); // it had no time to be read
  if (game.shown) screens.hideTrophy();
  game.shown = null;
  game.openedAt = performance.now();
  input.release();
  sound.play('level');
  if (world.choosing) {
    game.path = world.choosing;
    return screens.ultimate(game.path);
  }
  if (world.levelsPending > 0) return dealCards();
  if (world.relicOffers.length) {
    game.relics = world.relicOffers[0];
    screens.relics(game.relics);
  } else {
    game.trophies = world.trophies.offers[0];
    screens.trophies(game.trophies);
  }
}

/** Draws three new cards and shows them. */
function dealCards() {
  game.cards = game.world.drawCards();
  screens.levelUp(game.world, game.cards);
}

/** Shows the results once the ending has played out. */
function finishRun() {
  game.mode = 'result';
  kept.best = Math.max(kept.best, game.world.time);
  save();
  screens.result(game.world, kept.best);
}

window.addEventListener('keydown', (event) => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  const { code } = event, { mode } = game;
  const digit = /^(Digit|Numpad)[1-9]$/.test(code) ? +code.slice(-1) - 1 : -1;
  if (code === 'Escape' || code === 'KeyP') return mode === 'playing' ? actions.pause() : actions.resume();
  if (code === 'KeyM') return settings.flip('sound');
  if (code === 'KeyE') return mode === 'chart' ? actions.resume() : actions.chart();
  if (code === 'KeyC') return mode === 'forge' ? actions.resume() : actions.forge();
  if (mode === 'playing') {
    if (digit >= 0 && digit < game.world.held.length) actions.art(digit);
    if (code === 'Space') {
      event.preventDefault();
      if (game.world.relics.dash) actions.art(game.world.held.length);
    }
    return;
  }
  if (mode !== 'choosing') return;
  if (performance.now() - game.openedAt < DEAF) return event.preventDefault();
  if (digit >= 0) return actions.card(digit);
  if (code === 'KeyR') return actions.reroll();
  const step = { ArrowRight: 1, KeyD: 1, ArrowLeft: -1, KeyA: -1 }[code];
  if (step) {
    const cards = [...document.querySelectorAll('.card')];
    const at = cards.indexOf(document.activeElement);
    cards[(at + step + cards.length) % cards.length].focus();
  }
});
window.addEventListener('blur', () => actions.pause());
document.addEventListener('visibilitychange', () => document.hidden && actions.pause());
window.addEventListener('resize', fit);
document.addEventListener('fullscreenchange', showFullscreen);

let before = performance.now();
/** One frame: read input, step the world, open any choice that has come up, then draw. A paused world is still drawn, with no time passing. */
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(MAX_STEP, (now - before) / 1000);
  before = now;
  const { world, mode } = game;
  if (!world) return;
  const live = mode === 'playing' || mode === 'ending';
  if (mode === 'playing') for (const slot of input.padPresses()) actions.art(slot);
  if (live) world.step(dt, input.read());
  if (mode === 'playing') {
    sound.music(world.time);
    if (choicesWait(world) && !world.over && !world.arts.owns) nextChoice(); // never in the middle of a dash
    else trophyNews(world);
  }
  if (game.mode === 'ending' && (game.endTimer -= dt) <= 0) finishRun();
  if (live) screens.hud(world, dt);
  scene.draw(world, live ? dt : 0);
}

scene.load();
settings.applyAll();
actions.title();
// Damage numbers are drawn with a web font: repaint them once it arrives.
document.fonts?.load(`29px ${STYLE.digits}`, '0123456789').then(() => scene.load()).catch(() => {});
requestAnimationFrame(frame);

/** For poking at the game from the console: ninja.game.world, ninja.actions, ninja.scene. */
window.ninja = { game, actions, scene, screens, settings };
