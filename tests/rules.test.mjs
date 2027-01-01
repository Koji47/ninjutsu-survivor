/** The rules of the game, checked without a browser: node --test tests/rules.test.mjs */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ARTS } from '../game/js/data/arts.js';
import { startingMods } from '../game/js/data/boons.js';
import { buildStats, forceOf, growth, powerOf } from '../game/js/data/growth.js';
import { COMBINE_LEVEL, ELEMENTS, isMix, JUTSU, JUTSU_IDS, MAX_LEVEL, mixLevel, tierOf } from '../game/js/data/jutsu.js';
import { mergedName, MERGES, mergeStory, partsOf } from '../game/js/data/merges.js';
import { jutsuOf, outcomes } from '../game/js/data/mixing.js';
import { ENEMIES, EVENTS, WAVES } from '../game/js/data/enemies.js';
import { RELICS } from '../game/js/data/quests.js';
import { TROPHIES } from '../game/js/data/trophies.js';
import { applyCard, applyCombine, canCombine, drawCards, jutsuAt } from '../game/js/sim/progression.js';
import { wayTo, waysToMake } from '../game/js/sim/ways.js';
import { World } from '../game/js/sim/world.js';
import { RUN } from '../game/js/config.js';
import { ultimateOf, ULTIMATES } from '../game/js/data/ultimates.js';
import { rng } from './rng.mjs';

const still = { x: 0, y: 0 };
const frames = (w, n, input = still) => { for (let f = 0; f < n; f++) w.step(1 / 60, input); };
/** A quiet world: nothing spawns and no jutsu is held. */
function quiet(emit) {
  const w = new World({ start: 'fire', random: rng(1), emit });
  w.setHeld([]);
  w.spawner.step = () => {};
  w.gates.next = w.quests.wait = 1e9;
  return w;
}
const put = (w, x, y, id = 'imp', hp = 1000) => { const i = w.spawner.spawn(id, { x, y }); w.enemies.hp[i] = w.enemies.maxHp[i] = hp; return i; };
function horde(w, count = 60) { for (let k = 0; k < count; k++) put(w, Math.cos(k * 2.4) * (60 + k * 4), Math.sin(k * 2.4) * (60 + k * 4) * 0.7, 'imp', 20); }

const same = (a, b, about) => assert.ok(Math.abs(a - b) < 1e-6, `${about} ${a} ${b}`);
const levelsOf = (levels, extra = {}) => ({ id: jutsuOf(Object.keys(levels)), levels, spare: 0, peak: 0, ...extra });
const mix = (a, b, form) => applyCombine([a, b], a.id, b.id, form);
/** A mastered tier 3 jutsu that has taken its ultimate form. */
const ultimate = (id, path) => jutsuAt(id, 5, { path });
/** A jutsu at `level`, with an ultimate form if it is of tier 3. */
const grown = (id, level) => jutsuAt(id, level, { path: ULTIMATES[id]?.[0].id });
const strength = (t) => { const s = buildStats(t, startingMods()); return (isMix(t.id) ? 1 : s.count ?? 1) * s.damage * s.haste * (1 + s.crit) * (1 + (s.fx.crack ?? 0)); };

test('there is exactly one jutsu for every set of up to three elements', () => {
  const sets = JUTSU_IDS.map((id) => [...JUTSU[id].elements].sort().join());
  assert.equal(JUTSU_IDS.length, 25);
  assert.equal(new Set(sets).size, 25);
  assert.deepEqual([1, 2, 3].map((n) => JUTSU_IDS.filter((id) => JUTSU[id].elements.length === n).length), [5, 10, 10]);
  assert.equal(jutsuOf(['earth', 'fire']), 'lava');
  assert.deepEqual(outcomes(jutsuAt('lava'), jutsuAt('steam')), ['stone']);
});

test('only jutsu of the same tier mix', () => {
  for (const a of JUTSU_IDS) for (const b of JUTSU_IDS) {
    if (a === b) continue;
    const same = tierOf(a) === tierOf(b), result = mix(grown(a, 5), grown(b, 5));
    assert.equal(!!result, same, `${a} + ${b}`);
    if (same) assert.equal(tierOf(result.made.id), Math.min(3, tierOf(a) + 1), `${a} + ${b} goes up a tier`);
  }
});

test('every pair makes something, and never loses an element, a level, a mastery or strength', () => {
  for (const a of JUTSU_IDS) for (const b of JUTSU_IDS) {
    if (a === b || tierOf(a) !== tierOf(b)) continue;
    const low = mixLevel(a);
    for (const [la, lb] of [[low, low], [low, 5], [5, low], [5, 5]]) {
      const x = grown(a, la), y = grown(b, lb), forms = outcomes(x, y);
      assert.ok(forms.length >= 1 && forms.length <= 4, `${a} + ${b}: ${forms}`);
      for (const form of forms) {
        const { made, held } = mix(x, y, form);
        assert.equal(held.length, 1);
        for (const t of [x, y]) for (const [e, level] of Object.entries(t.levels)) assert.ok(made.levels[e] >= level, `${a} + ${b} loses ${e}`);
        assert.ok(JUTSU[made.id].elements.length >= Math.max(JUTSU[a].elements.length, JUTSU[b].elements.length));
        assert.ok(powerOf(made) > Math.max(powerOf(x), powerOf(y)) * 1.05, `${a}${la} + ${b}${lb} = ${form} is no stronger`);
        assert.deepEqual(mix(y, x, form).made.levels, made.levels, 'the order never matters');
      }
    }
  }
});

test('mixing early or late ends in the same place', () => {
  const late = mix(jutsuAt('fire', 5), jutsuAt('wind', 5)).made;
  let [early] = mix(jutsuAt('fire', 3), jutsuAt('wind', 3)).held;
  for (const element of ['fire', 'wind', 'wind', 'fire']) [early] = applyCard([early], { type: 'level', id: 'firestorm', element, level: early.levels[element] + 1 });
  assert.deepEqual(early, late);
  assert.ok(growth(early).mastered);
});

test('feeding an element that is already inside adds its levels, and the overflow still counts', () => {
  const fed = applyCombine([jutsuAt('firestorm', 3), jutsuAt('fire', 1 + 2), jutsuAt('wind', 3)], 'fire', 'wind');
  assert.deepEqual([fed.kind, fed.held.length, fed.made.id, fed.made.levels, fed.made.spare], ['grown', 1, 'firestorm', { fire: 5, wind: 5 }, 2]);
  assert.ok(forceOf(fed.made) > forceOf({ ...fed.made, spare: 0 }));
});

test('levelling both elements beats levelling one, for every mix', () => {
  for (const id of JUTSU_IDS.filter(isMix)) {
    const { elements } = JUTSU[id];
    const one = levelsOf(Object.fromEntries(elements.map((e, k) => [e, k ? 3 : 5]))), both = levelsOf(Object.fromEntries(elements.map((e, k) => [e, k < 2 ? 4 : 3])));
    const three = strength(jutsuAt(id, 3)), four = strength(jutsuAt(id, 4)), five = strength(jutsuAt(id, 5));
    assert.ok(four > three * 1.12 && five > four * 1.1, `${id} ${three} ${four} ${five}`);
    if (elements.length === 2) assert.ok(forceOf(both) > forceOf(one) * 0.95, id);
    assert.ok(five > strength(one) * (id === "thunder" ? 1 : 1.2), `${id}: both at 5 is worth it`);
  }
});

test('a card never makes a jutsu weaker', () => {
  for (const id of JUTSU_IDS) for (let level = isMix(id) ? 3 : 1; level < 5; level++) {
    const now = jutsuAt(id, level), [first] = JUTSU[id].elements;
    const [next] = applyCard([now], { type: 'level', id, element: first, level: level + 1 });
    assert.ok(strength(next) > strength(now) * 1.02, `${id} ${level}`);
  }
});

test('a mastered tier 2 jutsu keeps its strength in tier 3', () => {
  const { made } = mix(jutsuAt('firestorm', 5), jutsuAt('steam', 4));
  assert.deepEqual([made.id, made.peak, growth(made).step], ['typhoon', 5, 4]);
  assert.ok(forceOf(made) > forceOf(jutsuAt('firestorm', 5)));
});

test('more than three elements: absorbed ones echo, and all five at 5 make a Five-Element jutsu', () => {
  const forms = outcomes(jutsuAt('steam'), jutsuAt('crystal'));
  assert.equal(forms.length, 4);
  const taken = { ...jutsuAt('typhoon', 5), levels: Object.fromEntries(ELEMENTS.map((e) => [e, 5])) };
  assert.deepEqual([growth(taken).absorbed.sort(), growth(taken).complete], [['earth', 'lightning'], true]);
  assert.ok(forceOf(taken) >= 1.9 * forceOf(jutsuAt('typhoon', 5)));
  for (const element of ELEMENTS.filter((e) => !JUTSU.ice.elements.includes(e) && e !== 'earth')) {
    const w = quiet(), id = 'avalanche';
    horde(w);
    w.enemies.hp.fill(1e6);
    w.setHeld([jutsuAt('sandstorm', 3), { ...jutsuAt(id, 3), levels: { water: 3, wind: 3, earth: 3, [element]: 3 } }]);
    let count = 0;
    const push = w.combat.echoes.push;
    w.combat.echoes.push = function (...args) { count++; return push.apply(this, args); };
    frames(w, 600);
    assert.ok(count >= 1 && count <= 21, `${element} ${count}`);
  }
});

test('cards stay valid over 400 random runs', () => {
  const random = rng(3), mods = startingMods();
  let mixed = 0, mastered = 0;
  for (let run = 0; run < 400; run++) {
    let held = [jutsuAt(ELEMENTS[run % 5], 1)];
    for (let level = 1; level < 60; level++) {
      const cards = drawCards({ held, mods, level, random });
      assert.equal(cards.length, 3);
      assert.equal(new Set(cards.map((c) => c.type + c.id + c.element)).size, 3, 'no card twice');
      assert.ok(cards.every((c) => c.type !== 'learn' || (ELEMENTS.includes(c.id) && held.length < RUN.slots)));
      if (held.some((t) => Object.values(t.levels).some((l) => l < MAX_LEVEL))) assert.ok(cards.some((c) => c.type !== 'boon'));
      const [first] = cards, single = held.filter((t) => tierOf(t.id) === 1);
      if (single.length < 2 && held.length < RUN.slots) assert.ok(first.type === 'learn' || (first.type === 'level' && (isMix(first.id) || first.level <= COMBINE_LEVEL)), 'the first card leads to a mix or raises one');
      held = applyCard(held, cards[Math.floor(random() * 3)]);
      held = held.map((t) => (tierOf(t.id) === 3 && growth(t).mastered && !t.path ? { ...t, path: ULTIMATES[t.id][Math.floor(random() * 2)].id } : t));
      const [a, b] = held.flatMap((x, k) => held.slice(k + 1).map((y) => [x, y])).find(([x, y]) => canCombine(x, y)) ?? [];
      if (b) { const forms = outcomes(a, b); held = applyCombine(held, a.id, b.id, forms[Math.floor(random() * forms.length)]).held; mixed++; }
      assert.equal(new Set(held.map((t) => t.id)).size, held.length);
      for (const t of held) assert.ok(Object.values(t.levels).every((l) => l >= 1 && l <= MAX_LEVEL));
    }
    if (held.some((t) => growth(t).mastered)) mastered++;
  }
  assert.ok(mixed > 1000 && mastered > 200, `${mixed} ${mastered}`);
});

test('each tier has its own mixing level: 3, 4 and 5', () => {
  assert.equal(mix(jutsuAt('lava', 3), jutsuAt('steam', 5)), null);
  assert.equal(mix(jutsuAt('lava', 4), jutsuAt('steam', 4)).made.id, 'stone');
  assert.equal(mix(jutsuAt('stone', 4), jutsuAt('dragon', 5)), null);
  assert.equal(mix(jutsuAt('stone', 5), jutsuAt('dragon', 5)), null, 'ultimate forms come first');
  assert.ok(mix(ultimate('stone', 'colossus'), ultimate('dragon', 'rider'), 'dragon'));
  assert.equal(mix(jutsuAt('fire', COMBINE_LEVEL - 1), jutsuAt('water', 5)), null);
  assert.equal(applyCombine([jutsuAt('fire'), jutsuAt('water')], 'fire', 'water', 'lava'), null);
});

test('mastering readies the secret art and is announced once', () => {
  const heard = [], w = quiet((name, data) => name === 'mastered' && heard.push(data.id));
  w.setHeld([levelsOf({ fire: 5, wind: 4 })]);
  w.takeCard({ type: 'level', id: 'firestorm', element: 'wind', level: 5 });
  assert.deepEqual([heard, w.held[0].artWait, w.held[0].mastered], [['firestorm'], 0, true]);
});

test('a free card comes only with a jutsu that is new this run', () => {
  const w = quiet();
  for (let round = 0; round < 2; round++) {
    w.setHeld([jutsuAt('fire'), jutsuAt('wind')]);
    assert.equal(w.combine('fire', 'wind').card, round === 0);
  }
});

test('scaling upgrades change what they say they change', () => {
  const at = (mods) => buildStats(jutsuAt('sandstorm'), { ...startingMods(), ...mods }), base = at({});
  same(at({ power: 1.5 }).damage, base.damage * 1.5);
  same(at({ haste: 1.5 }).haste, base.haste * 1.5);
  for (const stat of ['area', 'duration', 'velocity']) assert.notDeepEqual(at({ [stat]: 1.5 }), base);
});

test('secret arts: a press starts them, a cooldown follows, an early press is remembered', () => {
  const events = [], w = quiet((name) => events.push(name));
  horde(w);
  w.setHeld([jutsuAt('steam', 3)]);
  const [steam] = w.held;
  frames(w, 200);
  assert.ok(!events.includes('art'), 'never starts by itself');
  assert.ok(w.arts.press(steam));
  assert.ok(events.includes('art'));
  assert.equal(w.arts.press(steam), false);
  assert.ok(events.includes('early'));
  steam.artWait = 0.2;
  w.arts.press(steam);
  frames(w, 30);
  assert.equal(events.filter((e) => e === 'art').length, 2, 'the early press counted');
});

for (const id of Object.keys(ARTS)) {
  test(`secret art: ${id}`, () => {
    const ends = [], w = quiet((name, data) => name === 'artend' && ends.push(data));
    horde(w);
    w.setHeld([jutsuAt(id)]);
    w.held[0].artWait = 0;
    w.held[0].cooldown = 1e9;
    w.attacks.list.length = 0;
    assert.ok(w.arts.press(w.held[0]));
    let owned = 0, count = 0, before = null, input = { x: 1, y: 0 };
    while (w.arts.playing.length) {
      const was = w.arts.owns, { hp, x, y } = w.player;
      w.step(1 / 60, input);
      w.levelsPending = 0;
      if (was) { owned++; assert.ok(w.player.hp >= hp, 'hurt while the art moves the ninja'); }
      if (was && !w.arts.owns) before = { x, y };
      // Wherever a move ends, the ninja stays: no jump back.
      else if (before) assert.ok(Math.hypot(w.player.x - x, w.player.y - y) < 12, 'jumped after the move');
      assert.ok(++count < 330, 'too long');
    }
    if (before) assert.ok(Math.hypot(w.player.x - before.x, w.player.y - before.y) < 60 + count * 4);
    assert.ok(owned < 100, `moves the ninja for ${owned} frames`);
    assert.equal(owned > 2, !!ARTS[id].moves);
    const p = w.player, s = w.stage;
    assert.deepEqual([p.pose, p.lift, p.fade, s.props.length, s.anchor], [null, 0, 0, 0, null]);
    frames(w, 40);
    assert.ok(Math.abs(s.pace - 1) < 0.05, 'back to normal speed');
    assert.ok(ends[0].kills >= 6, `only ${ends[0].kills}`);
  });
}

test('the Five-Element Seal replaces the secret art of a complete jutsu', () => {
  const ends = [], w = quiet((name, data) => name === 'artend' && ends.push(data));
  horde(w);
  w.setHeld([{ ...jutsuAt('stone', 5), levels: Object.fromEntries(ELEMENTS.map((e) => [e, 5])) }]);
  const [held] = w.held;
  assert.equal(held.art.kanji, '五行封');
  held.artWait = 0;
  assert.ok(w.arts.press(held));
  for (let f = 0; f < 200; f++) { w.levelsPending = 0; w.player.hp = 100; w.step(1 / 60, still); }
  assert.ok(ends[0].kills >= 6 && w.stage.props.length === 0);
});

test('arts stop cleanly when the run ends', () => {
  const w = quiet();
  horde(w);
  w.setHeld([jutsuAt('wind', 1)]);
  w.held[0].artWait = 0;
  w.arts.press(w.held[0]);
  w.finish('lost');
  assert.deepEqual([w.arts.playing.length, w.stage.props.length, w.player.pose], [0, 0, null]);
});

test('rerolls run out and gates give more', () => {
  const w = quiet(), start = w.rerolls;
  while (w.reroll());
  assert.equal(w.rerolls, 0);
  assert.ok(start > 0);
  w.gates.appear();
  Object.assign(w.player, { x: w.gates.open.x, y: w.gates.open.y });
  for (let f = 0; f < 200; f++) { w.player.hp = 100; w.step(1 / 60, still); }
  assert.equal(w.gatesSealed, 1);
  assert.equal(w.rerolls, 1);
});

for (const id of ['lanterns', 'thief', 'slaughter', 'untouched', 'artful', 'captain']) {
  test(`side quest: ${id}`, () => {
    const play = (win) => {
      const states = [], w = quiet((name, data) => name === 'quest' && states.push(data.state));
      w.quests.start(id);
      const q = w.quests.active;
      if (win) {
        for (const m of [...q.marks]) { w.player.x = m.x; w.player.y = m.y; frames(w, 2); }
        if (id === 'untouched') frames(w, Math.ceil(q.goal * 60) + 30);
        while (w.quests.active === q && id !== 'untouched') { w.quests.onKill(q.prey, { kind: 'art' }); frames(w, 1); }
      } else {
        for (let f = 0, last = q.left * 60 + 60; f < last && w.quests.active; f++) { w.enemies.damage.fill(0); w.player.hp = 100; w.quests.onHurt(); w.step(1 / 60, { x: 1, y: 0 }); }
      }
      return { states, offers: w.relicOffers.length };
    };
    assert.deepEqual(play(true), { states: ['new', 'done'], offers: 1 });
    assert.deepEqual(play(false), { states: ['new', 'failed'], offers: 0 });
  });
}

test('the shadow twin stays beside the body, however fast and wherever the player runs', () => {
  const w = quiet();
  w.relics.add('twin');
  w.relics.add('step');
  w.mods.speed = 2;
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (let f = 0; f < 60; f++) {
      if (f === 30) { w.relics.dash.artWait = 0; w.arts.press(w.relics.dash); }
      frames(w, 1, { x, y });
      const { twin } = w.relics, far = Math.hypot(twin.x - w.player.x, twin.y - w.player.y);
      assert.ok(far < 36, `${far} away on frame ${f}`);
    }
  }
});

test('every unique ability can be taken and played with', () => {
  for (const id of Object.keys(RELICS)) {
    const w = quiet();
    horde(w, 30);
    w.relicOffers.push([id]);
    w.takeRelic(id);
    w.setHeld([jutsuAt('fire', 2)]);
    frames(w, 300, { x: 1, y: 0.2 });
    assert.ok(w.relics.has(id) && Number.isFinite(w.player.x));
  }
});

test('Shadow Step leaves the ninja where it ends', () => {
  const w = quiet();
  w.takeRelic('step');
  w.arts.press(w.relics.dash);
  frames(w, 40, { x: 1, y: 0 });
  const { x } = w.player;
  assert.ok(x > 120);
  frames(w, 5);
  assert.ok(Math.abs(w.player.x - x) < 12);
});

test('bosses ignore push, freeze and root; shock is halved', () => {
  const w = quiet(), i = put(w, 200, 0, 'tengu'), e = w.enemies;
  w.combat.hit(i, 1, { fx: { push: 300, freeze: 1, root: 1, shock: 0.6 } });
  assert.deepEqual([e.kx[i], e.freeze[i], e.root[i]], [0, 0, 0]);
  assert.ok(Math.abs(e.shock[i] - 0.3) < 1e-6);
});

test('gems keep their full value at the cap', () => {
  const w = quiet();
  for (let k = 0; k < 900; k++) w.gems.drop(500 + (k % 30) * 40, 500 + (k % 7) * 40, 2);
  assert.equal(w.gems.gems.length, 400);
  assert.equal(w.gems.gems.reduce((sum, g) => sum + g.value, 0), 1800);
});

const angleOf = (a) => Math.atan2(a.vy, a.vx);
for (const [id, kind] of [['fire', 'bolt'], ['water', 'wave'], ['wind', 'blade'], ['earth', 'spikes']]) {
  test(`auto aim: ${id} goes for the closest demon, or the way the ninja faces when it is off`, () => {
    for (const autoAim of [true, false]) {
      const w = quiet();
      w.autoAim = autoAim;
      put(w, -300, 0);
      put(w, 0, -160); // the closest, straight up
      w.player.facing = 0; // looking right
      w.setHeld([jutsuAt(id, 1)]);
      w.attacks.list.length = 0;
      w.cast(w.held[0]);
      const thrown = w.attacks.list.filter((a) => a.kind === kind);
      assert.ok(thrown.length);
      const middle = thrown.reduce((sum, a) => sum + (kind === 'spikes' ? a.angle : angleOf(a)), 0) / thrown.length;
      assert.ok(Math.abs(middle - (autoAim ? -Math.PI / 2 : 0)) < 0.01, `${autoAim} ${middle}`);
    }
  });
}

test('arts that move the ninja go where the player heads or faces, never at the closest demon', () => {
  const dash = (autoAim, setup) => {
    const w = quiet();
    w.autoAim = autoAim;
    put(w, 0, -160);
    w.player.facing = 0;
    w.arts.press(setup(w));
    for (let f = 0; f < 80; f++) { w.player.hp = 100; w.step(1 / 60, still); }
    return w.player;
  };
  for (const autoAim of [true, false]) {
    assert.ok(dash(autoAim, (w) => { w.takeRelic('step'); return w.relics.dash; }).x > 150);
    for (const id of Object.keys(ARTS).filter((k) => ARTS[k].moves)) {
      const p = dash(autoAim, (w) => { w.setHeld([jutsuAt(id)]); w.held[0].artWait = 0; return w.held[0]; });
      assert.ok(p.x > 150 && Math.abs(p.y) < 60, `${id} ended at ${p.x}, ${p.y}`);
    }
  }
  for (const id of ['water', 'phoenix', 'avalanche', 'wind', 'earth', 'lightning']) { // and straight up when that is where the player pushes
    const w = quiet();
    put(w, 160, 0);
    w.setHeld([jutsuAt(id)]);
    w.held[0].artWait = 0;
    w.step(1 / 60, { x: 0, y: -1 });
    w.arts.press(w.held[0]);
    for (let f = 0; f < 60 && w.arts.playing.length; f++) { w.player.hp = 100; w.step(1 / 60, { x: 0, y: -1 }); }
    assert.ok(w.player.y < -180 && Math.abs(w.player.x) < 60, `${id} up: ${w.player.x}, ${w.player.y}`);
  }
});

// ---- Demons that warn before they strike -----------------------------------

/** One demon of a kind, ready to attack. Runs until it starts to charge up. */
function duel(id, x = 150, y = 0) {
  const w = quiet();
  w.enemies.aiTimer[put(w, x, y, id, 1e5)] = 0;
  for (let f = 0; f < 600 && !w.charging; f++) { frames(w, 1); w.player.hp = 100; }
  assert.ok(w.charging, `${id} never charges up`);
  return w;
}

test('every demon in the plan exists, and every new kind turns up', () => {
  const planned = new Set([...WAVES.flatMap((wave) => Object.keys(wave.mix)), ...EVENTS.map((event) => event.type)]);
  for (const id of planned) assert.ok(ENEMIES[id], id);
  for (const id of Object.keys(ENEMIES)) if (id !== 'thief') assert.ok(planned.has(id), id);
});

test('marked attacks hit someone who stands still', () => {
  for (const id of ['karasu', 'kappa', 'chochin', 'rokuro', 'ushioni', 'onibi']) {
    const w = duel(id);
    let hurt = false;
    for (let f = 0; f < 240 && !hurt; f++) { frames(w, 1); hurt = w.player.hp < 99; }
    assert.ok(hurt, id);
  }
});

test('marked attacks miss someone who steps out in time', () => {
  for (const [id, out] of [['chochin', 90], ['rokuro', 70], ['karasu', 90]]) {
    const w = duel(id);
    const mark = w.hazards.list[0];
    while (mark.age < mark.delay - 0.12) frames(w, 1);
    w.player.x -= Math.sin(mark.angle) * out;
    w.player.y += Math.cos(mark.angle) * out;
    w.player.hp = 100;
    frames(w, 30);
    assert.equal(w.player.hp, 100, id);
  }
  const w = duel('kappa');
  while (!w.hazards.list.length) frames(w, 1);
  w.player.y += 100;
  w.player.hp = 100;
  frames(w, 75);
  assert.equal(w.player.hp, 100, 'kappa');
});

test('killing or freezing a demon calls its attack off, but not what it has thrown', () => {
  for (const stop of ['hp', 'freeze']) {
    const w = duel('chochin');
    assert.equal(w.hazards.list.length, 1);
    w.enemies[stop][0] = stop === 'hp' ? 0 : 1;
    frames(w, 2);
    assert.equal(w.hazards.list.length, 0, stop);
  }
  const w = duel('kappa');
  while (!w.hazards.list.length) frames(w, 1);
  w.enemies.hp[0] = 0;
  frames(w, 2);
  assert.equal(w.hazards.list.length, 1);
});

test('only a few demons charge up at once, and bosses never wait', () => {
  const w = quiet();
  for (let k = 0; k < 40; k++) put(w, Math.cos(k) * 160, Math.sin(k) * 160, 'chochin', 1e5);
  let most = 0;
  for (let f = 0; f < 500; f++) { frames(w, 1); w.player.hp = 100; most = Math.max(most, w.charging); }
  assert.ok(most > 0 && most <= 3, `${most}`);
  w.charging = 99;
  assert.equal(w.mayCharge(0), false);
  assert.equal(w.mayCharge(put(w, 0, 300, 'tengu')), true);
});

test('captains fit the hour: no ox demon early on', () => {
  const kinds = (time) => { const w = quiet(); w.time = time; for (let k = 0; k < 40; k++) w.spawner.captain({ x: 0, y: 0 }); return new Set(Array.from(w.enemies.type.slice(0, 40), (t) => Object.keys(ENEMIES)[t])); };
  assert.deepEqual([...kinds(60)].sort(), ['blueoni', 'redoni']);
  assert.ok(kinds(600).has('ushioni'));
});

test('a broken gate lets a captain through', () => {
  const w = quiet();
  w.gates.add(300, 0, 'cursed', 0.1);
  frames(w, 30);
  assert.ok([...w.enemies.elite.slice(0, w.enemies.count)].includes(1));
});

test('each demon with a special attack is introduced once', () => {
  const met = [];
  const w = quiet((name, data) => { if (name === 'met') met.push(data.name); });
  for (const id of ['kappa', 'kappa', 'imp', 'onibi']) put(w, 200, 0, id);
  assert.deepEqual(met, ['Kappa', "Will-o'-wisp"]);
});

test('the way to a jutsu uses what is there first', () => {
  const { parts } = wayTo('stone', [jutsuAt('lava'), jutsuAt('water', 2)]);
  assert.deepEqual(parts.map((p) => p.id).sort().includes('lava'), true);
  const other = parts.find((p) => p.id !== 'lava');
  assert.ok(other.parts.some((p) => p.id === 'water' && p.held && !p.ready) && other.parts.some((p) => !p.held));
});

test('the chart finds a way to every jutsu that a run can really follow', () => {
  const sets = [[], ['fire'], ['fire', 'wind'], ['water', 'lava', 'thundercloud'], ['dragon', 'steel', 'phoenix', 'volcano'], ['fire', 'water', 'wind', 'steam']];
  for (const ids of sets) for (const goal of JUTSU_IDS) {
    const held = ids.map((id) => jutsuAt(id));
    if (held.some((t) => t.id === goal)) continue;
    if (tierOf(goal) === 1) continue; // learned from a card
    let all = held;
    const make = ({ id, held: own, parts }) => { // follows the way: what is held, else what is learned, else what is mixed
      if (own) { assert.ok(all.includes(own), `${id} is used twice`); all = all.map((t) => (t === own ? jutsuAt(id, 5) : t)); return; }
      if (!parts.length) { all = [...all, jutsuAt(id, 5)]; return; }
      parts.forEach(make);
      all = applyCombine(all, parts[0].id, parts[1].id, id).held;
      assert.ok(all.some((t) => t.id === id), `${ids} reaches ${id}`);
    };
    make({ id: goal, parts: wayTo(goal, held).parts });
  }
  assert.deepEqual([waysToMake('fire').length, waysToMake('lava').length, waysToMake('stone').length], [0, 1, 3]);
});

// ---- Captains and trophies ----------------------------------------------

const fell = (w, i, damage = 1e9) => { w.enemies.ward[i] = 0; w.combat.hit(i, damage, { fx: {} }); };
const drops = (w) => w.gems.items.map((item) => item.type).sort();
const collect = (w) => { for (let f = 0; f < 240 && w.gems.items.some((t) => /magnet|trophy/.test(t.type)); f++) { w.player.hp = 100; const t = w.gems.items.find((item) => /magnet|trophy/.test(item.type)); Object.assign(w.player, { x: t.x, y: t.y }); frames(w, 1); } };

test('every captain leaves a magnet and a trophy, wherever it came from', () => {
  const ways = {
    minute: (w) => { delete w.spawner.step; w.spawner.event = 99; w.spawner.nextElite = 0; w.step(1 / 60, still); },
    gate: (w) => { w.gates.add(300, 0, 'cursed', 0.1); frames(w, 30); },
    quest: (w) => w.quests.start('captain'),
    full: (w) => { for (let k = 0; k < 2000; k++) w.spawner.spawn('imp', { x: 900 + k, y: 0 }); w.spawner.captain({ x: 200, y: 0 }); },
  };
  for (const [way, call] of Object.entries(ways)) {
    const w = quiet();
    call(w);
    const i = w.enemies.elite.indexOf(1);
    assert.ok(i >= 0 && w.captains.list.length === 1, way);
    fell(w, i);
    assert.deepEqual(drops(w).filter((t) => t !== 'heal'), ['magnet', 'trophy'], way);
  }
});

test('the first trophies are Shadow Step and then another dash, and work without a menu', () => {
  const won = [], w = quiet((name, data) => { if (name === 'trophy') won.push(data.id); });
  for (let k = 0; k < 2; k++) { fell(w, w.spawner.captain({ x: 200, y: 0 })); collect(w); }
  assert.deepEqual([won, w.trophies.offers.length, w.relicOffers.length], [['step', 'dash'], 0, 0]);
  const { dash } = w.relics, x = w.player.x;
  assert.equal(w.arts.charge(dash).stored, 2);
  assert.ok(w.arts.press(dash));
  frames(w, 20, { x: 1, y: 0 });
  assert.ok(w.arts.press(dash), 'a second dash straight away');
  frames(w, 20, { x: 1, y: 0 });
  assert.ok(w.player.x - x > 420 && !w.arts.press(dash));
  frames(w, 60 * 9);
  assert.equal(w.arts.charge(dash).stored, 2);
});

test('someone who already has Shadow Step gets the extra dash first', () => {
  const w = quiet();
  w.relics.add('step');
  assert.equal(w.trophies.claim(), 'dash');
});

test('a second seal stores one more use of every secret art', () => {
  const w = quiet();
  w.setHeld([jutsuAt('fire', 3)]);
  w.trophies.take('store');
  const [held] = w.held;
  held.artWait = 0;
  assert.deepEqual([w.arts.press(held), w.arts.press(held), w.arts.press(held)], [true, true, false]);
  const rest = w.arts.rest(held);
  same(held.artWait, rest * 2, 'waits for both');
  held.artWait = rest * 0.5;
  const { stored, room, share, left } = w.arts.charge(held);
  assert.deepEqual([stored, room, left], [1, 2, 0]);
  same(share, 0.5, 'share');
});

test('no trophy goes past its limit, and there is always something to win', () => {
  const w = quiet();
  for (let k = 0; k < 60; k++) w.trophies.claim();
  for (const [id, { top }] of Object.entries(TROPHIES)) assert.ok(w.trophies.count(id) <= top, id);
  assert.ok(w.trophies.count('spoils') > 0);
  w.trophies.offer();
  assert.deepEqual(w.trophies.offers[0], ['life']);
});

test('a boss leaves a magnet and a choice of three different great trophies', () => {
  const w = quiet(), i = put(w, 200, 0, 'tengu');
  fell(w, i);
  assert.ok(drops(w).includes('magnet') && drops(w).includes('greattrophy'));
  collect(w);
  const [offer] = w.trophies.offers;
  assert.equal(new Set(offer).size, 3);
  w.trophies.choose(offer[0]);
  assert.equal(w.trophies.offers.length, 0);
  const before = w.mods.power;
  w.trophies.take('might', true);
  same(w.mods.power - before, TROPHIES.might.gain[1], 'power');
});

test('a magnet pulls in every gem on the field, and the trophy', () => {
  const w = quiet();
  for (let k = 0; k < 40; k++) w.gems.drop(Math.cos(k) * 900, Math.sin(k) * 900, 1);
  w.gems.item('trophy', 700, 0);
  w.useItem('magnet');
  frames(w, 150);
  assert.deepEqual([w.gems.gems.length, w.gems.items.length], [0, 0]);
});

test('what the dash trophies do', () => {
  const w = quiet();
  w.setHeld([jutsuAt('fire', 1)]);
  for (const id of ['step', 'burst', 'quick']) w.trophies.take(id);
  frames(w, 60);
  w.held[0].cooldown = 5;
  const i = put(w, w.player.x + 290, 0);
  w.arts.press(w.relics.dash);
  frames(w, 12, { x: 1, y: 0 });
  assert.ok(w.enemies.hp[i] < 960, `${w.enemies.hp[i]}`);
  assert.ok(w.held[0].cooldown < 2);
});

test('the Headsman ends ordinary demons early, never captains or bosses', () => {
  const w = quiet();
  w.trophies.take('sever');
  frames(w, 30);
  const [imp, boss, chief] = [put(w, 300, 0), put(w, 0, 300, 'tengu'), w.spawner.captain({ x: 0, y: -300 })];
  for (const i of [imp, boss, chief]) w.combat.hit(i, w.enemies.maxHp[i] * 0.86 / 0.9 , {});
  assert.deepEqual([imp, boss, chief].map((i) => w.enemies.hp[i] > 0), [false, w.enemies.hp[boss] > 0, w.enemies.hp[chief] > 0]);
  assert.equal(w.trophies.severs(boss) || w.trophies.severs(chief), false);
});

test('a second life refuses death once', () => {
  const w = quiet();
  w.trophies.take('life', true);
  for (const over of [null, 'lost']) { w.player.invulnerable = 0; w.hurtPlayer(9999); assert.equal(w.over, over); }
});

test('what each kind of captain does', () => {
  const beside = (kind) => {
    const w = quiet();
    w.time = 200;
    const i = w.spawner.spawn('redoni', { x: 300, y: 0 }, true), j = put(w, 360, 60);
    w.captains.raise(i, kind).timer = 0;
    frames(w, 2);
    return { w, i, j };
  };
  assert.ok(beside('drummer').w.enemies.hurry[1] > 0);
  assert.ok(beside('summoner').w.enemies.count > 8);
  assert.ok(beside('hellfire').w.hazards.list.length >= 3);
  const { w, j } = beside('iron'), hp = w.enemies.hp[j];
  w.combat.hit(j, 100, {});
  assert.ok(hp - w.enemies.hp[j] < 56);
  fell(w, 0);
  assert.ok(w.enemies.ward[j] <= 0);
});

test('captains shrug off part of a push, freeze or root', () => {
  const w = quiet(), i = w.spawner.captain({ x: 300, y: 0 }), j = put(w, -300, 0);
  for (const k of [i, j]) w.combat.hit(k, 1, { fx: { freeze: 1, root: 1 } });
  assert.ok(w.enemies.freeze[i] < w.enemies.freeze[j] * 0.5);
});

// ---- Ultimate forms --------------------------------------------------------

test('every tier 3 jutsu has two paths: offered once, when it is mastered, and kept for good', () => {
  assert.deepEqual(Object.keys(ULTIMATES).sort(), JUTSU_IDS.filter((id) => tierOf(id) === 3).sort());
  for (const [id, paths] of Object.entries(ULTIMATES)) {
    assert.equal(paths.length, 2);
    const w = quiet();
    w.setHeld([jutsuAt(id, 4)]);
    assert.equal(w.choosing, undefined);
    w.setHeld([jutsuAt(id, 5)]);
    assert.equal(w.choosing.id, id);
    assert.equal(w.takePath(id, 'nonsense'), false);
    assert.ok(w.takePath(id, paths[0].id));
    assert.equal(w.choosing, undefined);
    assert.equal(w.takePath(id, paths[1].id), false);
    w.raise('power', 0.1);
    assert.equal(w.held[0].path, paths[0].id);
  }
});

// ---- Merging -----------------------------------------------------------------

test('a merge keeps every part and every choice, and who leads is never a guess', () => {
  for (const [a, pathsA] of Object.entries(ULTIMATES)) for (const [b, pathsB] of Object.entries(ULTIMATES)) if (a < b) for (const pa of pathsA) for (const pb of pathsB) {
    const x = ultimate(a, pa.id), y = ultimate(b, pb.id), forms = outcomes(x, y);
    assert.deepEqual(forms, outcomes(y, x));
    assert.equal(forms.length, pa.art && pb.art ? 2 : 1);
    for (const form of forms) {
      const { made, kind } = mix(x, y, form), other = form === a ? y : x;
      assert.deepEqual([made.id, kind, made.merged], [form, 'merged', [{ id: other.id, path: other.path }]]);
      if (pa.art || pb.art) assert.ok(ultimateOf(made).art, 'a pressed form leads');
      assert.ok(mergedName(made).startsWith(MERGES[other.id].as) && mergeStory(made).length >= 3);
      assert.ok(powerOf(made) > (forceOf(x) + forceOf(y)) * 1.02, 'stronger than both apart');
    }
  }
});

test('a merge can take in a third jutsu, and a part can still be fed', () => {
  const { held } = mix(ultimate('dragon', 'rider'), ultimate('typhoon', 'seawall'));
  const three = applyCombine([...held, ultimate('stone', 'belt')], 'dragon', 'stone');
  assert.deepEqual(partsOf(three.made).map((p) => p.id + p.path), ['dragonrider', 'typhoonseawall', 'stonebelt']);
  const fed = applyCombine([...held, jutsuAt('firestorm', 4), jutsuAt('steam', 4)], 'firestorm', 'steam');
  assert.deepEqual([fed.held.length, fed.made.id, fed.kind, fed.made.merged.length], [1, 'dragon', 'grown', 1]);
  assert.ok(fed.made.spare > held[0].spare);
});

for (const [a, b] of [['dragon', 'typhoon'], ['stone', 'phoenix'], ['foxfire', 'avalanche'], ['steel', 'ironsand'], ['volcano', 'sacredtree']]) for (const pa of ULTIMATES[a]) for (const pb of ULTIMATES[b]) {
  test(`merge: ${pa.id} and ${pb.id}`, () => {
    for (const form of outcomes(ultimate(a, pa.id), ultimate(b, pb.id))) {
      const heard = [], w = quiet((name, data) => name === 'art' && heard.push(data.id));
      horde(w, 90);
      w.enemies.hp.fill(1e5); // so that there is someone left for both parts
      w.setHeld([ultimate(a, pa.id), ultimate(b, pb.id)]);
      const { made } = w.combine(a, b, form), other = made.others[0], own = (kind) => w.attacks.list.filter((t) => t.kind === kind && t.persistent).length;
      w.levelsPending = 0;
      assert.equal(w.held.length, 1);
      for (const t of w.parts) if (t.always) assert.ok(own(t.always.kind) > 0);
      const before = w.attacks.list.length;
      w.raise('area', 0.1);
      assert.ok(w.attacks.list.length <= before, 'rebuilding adds nothing twice');
      assert.ok(w.arts.press(made));
      if (made.ultimate.art && other.ultimate.art) assert.equal(w.arts.playing[0].escorts.length, 1);
      for (let f = 0; f < 1000 && (w.arts.playing.length || w.arts.closing.length); f++) { w.levelsPending = 0; w.player.hp = 100; w.step(1 / 60, { x: 1, y: 0 }); }
      assert.deepEqual([w.arts.playing.length, w.stage.props.length, w.player.pose, w.player.fade], [0, 0, null, 0]);
      assert.deepEqual(heard, other.ultimate.art ? [made.id] : [made.id, other.id], 'the other secret art closes');
      assert.ok(w.parts.every((t) => t.dealt > 0), 'both parts fight');
      assert.ok(Number.isFinite(w.player.x + w.player.y));
      w.setHeld([]);
      assert.equal(w.attacks.list.length, 0);
    }
  });
}

// ---- Each ultimate path ------------------------------------------------------

for (const [id, paths] of Object.entries(ULTIMATES)) for (const { id: path, art, always } of paths) {
  test(`ultimate form: ${path}`, () => {
    const w = quiet();
    horde(w, 90);
    w.setHeld([{ ...jutsuAt(id, 5), path }]);
    const [held] = w.held, right = { x: 1, y: 0 };
    if (always) {
      frames(w, 5);
      const own = () => w.attacks.list.filter((a) => a.kind === always.kind && a.persistent).length, first = own();
      assert.ok(first > 0);
      frames(w, 300, { x: 0.5, y: 0.2 });
      w.raise('area', 0.1);
      assert.equal(own(), first, 'there is only ever one set');
      assert.ok(w.kills > 20, `${w.kills} fell`);
      w.setHeld([]);
      assert.equal(w.attacks.list.length, 0);
      return;
    }
    held.artWait = 0;
    assert.ok(w.arts.press(held));
    let count = 0;
    while (w.arts.playing.length && ++count < 900) { w.levelsPending = 0; w.step(1 / 60, right); if (count === 60 && art.lasts) assert.ok(w.arts.charge(held).active); }
    assert.ok(count > 180 && count < 800, `${count} frames`);
    assert.ok(w.kills > 20, `${w.kills} fell`);
    if (art.lasts) assert.ok(w.player.x > 700, 'goes where it is steered');
    const p = w.player;
    assert.deepEqual([p.pose, p.lift, p.fade, w.stage.props.length], [null, 0, 0, 0]);
    assert.ok(held.artWait > 5, 'recharges once it is over');
    if (!art.lasts) return;
    held.artWait = 0;
    w.arts.press(held);
    frames(w, 70, right);
    w.arts.press(held);
    frames(w, 50, right);
    assert.ok(!w.arts.form, 'a second press ends it');
  });
}

test('the night lasts ten minutes, and the king is the last to come', () => {
  assert.equal(RUN.length, 600);
  assert.equal(EVENTS.at(-1).type, 'king');
  assert.equal(EVENTS.at(-1).at, RUN.length);
  for (let k = 1; k < EVENTS.length; k++) assert.ok(EVENTS[k].at >= EVENTS[k - 1].at);
});

test('the guide covers every demon, boss, condition and pickup', async () => {
  const { BOSSES, CONDITIONS, DEMONS, PICKUPS } = await import('../game/js/data/guide.js');
  const { ENEMIES: all } = await import('../game/js/data/enemies.js'), { JUTSU: jutsu } = await import('../game/js/data/jutsu.js');
  const { SPRITES } = await import('../game/js/render/sprites.js');
  const ids = (boss) => Object.keys(all).filter((id) => !!all[id].boss === boss).sort();
  assert.deepEqual(Object.keys(DEMONS).sort(), ids(false));
  assert.deepEqual(Object.keys(BOSSES).sort(), ids(true));
  for (const [id, { name }] of Object.entries(DEMONS)) assert.ok(name ?? all[id].name, id);
  assert.deepEqual(Object.keys(CONDITIONS).sort(), [...new Set(Object.values(jutsu).flatMap((j) => j.effects))].sort());
  for (const { sprite } of PICKUPS) assert.ok(SPRITES[sprite], sprite);
});
