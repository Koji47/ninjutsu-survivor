/**
 * Every menu, card and message, and the display during the fight. The empty elements they fill are in index.html.
 */
import { ARTS } from '../data/arts.js';
import { BOONS, RARITIES, startingMods } from '../data/boons.js';
import { ECHOES, forceOf, GIFTS, growth, STEPS } from '../data/growth.js';
import { COMBINE_LEVEL, effectText, ELEMENTS, isMix, JUTSU, tierOf } from '../data/jutsu.js';
import { outcomes } from '../data/mixing.js';
import { CAPTAINS } from '../data/captains.js';
import { QUESTS, RELICS } from '../data/quests.js';
import { isMerged, mergeStory } from '../data/merges.js';
import { ULTIMATES } from '../data/ultimates.js';
import { TROPHIES } from '../data/trophies.js';
import { portrait } from '../render/atlas.js';
import { paintEyes } from '../render/cutin.js';
import { applyCard, jutsuAt } from '../sim/progression.js';
import { Abilities } from './abilities.js';
import { Chart } from './chart.js';
import { Guide } from './guide.js';
import { lonely, nextStep, pairRows, pairs } from './forge.js';
import { Minimap } from './minimap.js';
import { $, boonLines, clock, compact, emblem, emblemOf, listed, look, lookOf, play, sides, title } from './parts.js';

/** All the HTML around the canvas. Knows how to show things; main.js decides when. */
export class Screens {
  /** `actions` are the functions in main.js that buttons call by name. */
  constructor(actions, book) {
    this.book = book;
    this.cache = {};
    this.minimap = new Minimap($('map'));
    this.chartView = new Chart(book);
    this.guideView = new Guide();
    this.abilities = new Abilities((slot) => actions.art(slot));
    $('starts').innerHTML = ELEMENTS.map((id) =>
      `<button data-start="${id}">${emblem(id)}<b>${JUTSU[id].name}</b><small>${ARTS[id].name}</small></button>`).join('');

    document.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      const { start, card, pair, form, act } = button.dataset;
      if (start) actions.start(start);
      else if (card) actions.card(+card);
      else if (pair) actions.combine(...pair.split('+'), form);
      else if (act) actions[act]();
    });
  }

  /** Shows one overlay ('title', 'levelup', 'forge', 'chart', 'guide', 'paused', 'settings', 'result') or none. */
  show(name) {
    for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== name;
    $('hud').hidden = name === 'title';
    $('hud').inert = !!name;
    if (name) $(name).scrollTop = 0;
  }

  /** Writes to the page only when a value changed. */
  set(key, value, write) {
    if (this.cache[key] === value) return;
    this.cache[key] = value;
    write(value);
  }

  /** The display during the fight. Called every frame. */
  hud(world, dt) {
    this.minimap.draw(world, dt);
    this.abilities.draw(world);
    this.set('time', clock(world.time), (v) => { $('time').textContent = v; });
    this.set('kills', world.kills, (v) => { $('kills').textContent = v.toLocaleString('en'); });
    this.set('level', world.level, (v) => { $('level').textContent = v; });
    this.set('xp', Math.round((world.xp / world.xpNext) * 200) / 2, (v) => { $('xp').style.width = `${v}%`; });
    this.set('gates', world.gatesSealed, (v) => { $('gates').textContent = v; });
    const leader = world.boss ?? this.captainNear(world);
    this.set('boss', leader ? leader.name + Math.ceil(leader.share * 200) / 2 : '', () => {
      $('boss').hidden = !leader;
      if (!leader) return;
      $('bossname').textContent = leader.name;
      $('bosshp').style.width = `${Math.max(0, leader.share * 100)}%`;
      $('boss').style.setProperty('--c', leader.color ?? 'var(--red)');
    });
    this.set('frenzy', Math.max(0, Math.ceil(world.frenzy)), (v) => {
      $('frenzy').hidden = !v;
      $('frenzy').textContent = `War drum ${v}`;
    });
    this.set('ready', world.held.map((t) => t.id + (t.path ?? '') + (t.merged?.length ?? '') + JSON.stringify(t.levels)).join(), () => {
      $('combinable').hidden = !pairs(world.held).some((p) => p.ready);
    });
    this.quest(world.quests.active);
  }

  /** The closest captain, for the health bar at the top while there is no boss. */
  captainNear({ captains, enemies: e, player: p }) {
    let best = null, closest = 900;
    for (const c of captains.list) {
      const i = captains.rowOf(c), d = i < 0 ? Infinity : Math.hypot(e.x[i] - p.x, e.y[i] - p.y);
      if (d >= closest) continue;
      closest = d;
      best = { name: `${c.name}, ${CAPTAINS[c.kind].title}`, share: e.hp[i] / e.maxHp[i], color: CAPTAINS[c.kind].color };
    }
    return best;
  }

  /** The side quest at the top left, or nothing. */
  quest(quest) {
    this.set('quest', quest ? `${quest.id}${quest.goal}` : '', () => {
      $('quest').hidden = !quest;
      if (!quest) return;
      $('questname').textContent = QUESTS[quest.id].name;
      $('questtext').textContent = QUESTS[quest.id].text;
    });
    if (!quest) return;
    this.set('queststate', `${Math.floor(quest.progress)}/${quest.goal} ${Math.ceil(quest.left)}`, () => {
      const unit = QUESTS[quest.id].seconds ? ' s' : '';
      $('questcount').textContent = quest.goal > 1 ? `${Math.floor(quest.progress)} of ${quest.goal}${unit}` : '';
      $('questleft').textContent = `${Math.ceil(quest.left)} s left`;
      $('questbar').style.width = `${(quest.progress / quest.goal) * 100}%`;
    });
  }

  // ---- Choosing cards ---------------------------------------------------

  /** The level-up screen. */
  levelUp(world, cards) {
    $('choosetitle').textContent = `Level ${world.level}`;
    $('chooselead').hidden = world.levelsPending < 2;
    $('chooselead').textContent = `${world.levelsPending} cards to choose.`;
    $('cards').innerHTML = cards.map((card, k) => this.card(card, k, world.held)).join('');
    $('cards').classList.remove('two');
    $('reroll').hidden = $('openchart').hidden = false;
    $('reroll').disabled = world.rerolls < 1;
    $('rerolls').textContent = `${world.rerolls} left`;
    const ready = pairs(world.held).filter((p) => p.ready).length;
    $('openforge').hidden = !ready;
    $('readypairs').textContent = `${ready} ready`;
    $('heldnow').innerHTML = world.held.map((t) => `<li>${emblemOf(t)}<span>${title(t)}${sides(t)}</span></li>`).join('');
    this.show('levelup');
    $('cards').firstElementChild.focus({ preventScroll: true });
  }

  /** The choice of unique abilities after a side quest. */
  relics(offers) {
    this.prizes('Side quest complete', 'Choose one unique ability. You keep it for the whole run.', offers.map((id) => ({ ...RELICS[id], label: 'Unique ability' })));
  }

  /** The choice of great trophies after a boss. */
  trophies(offers) {
    this.prizes('The boss has fallen', 'Choose one great trophy. You keep it for the whole run.', offers.map((id) => ({ ...TROPHIES[id], label: 'Great trophy', text: TROPHIES[id].text(TROPHIES[id].gain[1]) })));
  }

  /** The last upgrade of a tier 3 jutsu: two cards, each with a picture of what the ninja becomes. */
  ultimate(held) {
    const { name, color, second } = lookOf(held);
    this.prizes(`${name}: choose its ultimate form`, 'This is its last upgrade. You keep it for the whole run.', ULTIMATES[held.id].map((u) => ({ ...u, color, second, label: u.art ? 'Secret art: press it' : 'Always on', kind: 'ultimate' })));
    document.querySelectorAll('.card.ultimate .crest').forEach((crest, k) => crest.append(portrait(ULTIMATES[held.id][k].sprite, { tint: color, hot: '#fbf7ee', ink: '#191816' })));
  }

  /** The jutsu has taken its ultimate form: the eyes, its name across the screen. */
  ascended(held) {
    const { name, kanji, color } = lookOf(held);
    this.call('cutin', { name: 'Ultimate form', kanji }, color);
    this.announce(name);
    this.hint(held.ultimate.art ? `Press its button${held.ultimate.art.lasts ? ', then steer. Press again to end it early.' : '.'}` : held.ultimate.text);
  }

  /** Shows any choice of one card from a few that cannot be rerolled. */
  prizes(heading, lead, list) {
    $('choosetitle').textContent = heading;
    $('chooselead').hidden = false;
    $('chooselead').textContent = lead;
    $('cards').innerHTML = list.map(({ name, kanji, color, second, text, label, kind = 'relic' }, k) =>
      `<button data-card="${k}" class="card ${kind}" style="--c:${color};--d:${second ?? color}"><span class="crest" lang="ja">${kanji}</span><span class="body"><em>${label}</em><b>${name}</b><span>${text}</span></span><kbd>${k + 1}</kbd></button>`).join('');
    $('cards').classList.toggle('two', list.length === 2);
    $('reroll').hidden = $('openforge').hidden = $('openchart').hidden = true;
    $('heldnow').innerHTML = '';
    this.show('levelup');
    $('cards').firstElementChild.focus({ preventScroll: true });
  }

  /** One level-up card. `k` is its place, and the key that picks it. */
  card(card, k, held) {
    const key = `<kbd>${k + 1}</kbd>`;
    if (card.type === 'boon') {
      const { name, kanji, text } = BOONS[card.id];
      return `<button data-card="${k}" class="card boon ${card.rarity}"><span class="crest" lang="ja">${kanji}</span><span class="body"><em>${RARITIES[card.rarity].name} upgrade</em><b>${name}</b><span>${text(card.amount)}</span></span>${key}</button>`;
    }
    return (card.type === 'learn' ? this.learnCard(card, k, held) : this.levelCard(card, k, held.find((t) => t.id === card.id))).replace('</button>', `${key}</button>`);
  }

  /** A card that teaches an element, with what it could make. */
  learnCard({ id, level }, k, held) {
    const { name, kanji, color, levels } = JUTSU[id], art = ARTS[id], notes = [`Secret art, ${art.name}: ${art.text}`];
    const makes = held.filter((t) => !isMix(t.id)).map((t) => ({ t, form: outcomes(t, jutsuAt(id))[0] }));
    const fresh = makes.map(({ t, form }) => `${JUTSU[form].name} with your ${title(t)}`), lone = held.filter((t) => tierOf(t.id) === 2);
    if (fresh.length) notes.push(`Makes ${listed(fresh.slice(0, 2), 'or')}.`);
    else if (lone.length === 1) notes.push(`Mix it with one more element, for a partner to your ${title(lone[0])}.`);
    return `<button data-card="${k}" class="card learn" style="--c:${color}"><span class="crest" lang="ja">${kanji}</span><span class="body"><em>${level > 1 ? `Learn at level ${level}` : 'Learn'}</em><b>${name}</b><span>${levels[0]}</span>${notes.map((n) => `<small>${n}</small>`).join('')}</span></button>`;
  }

  /** A card that raises one element of a jutsu: what the element gives, and what the whole jutsu becomes or still waits for. */
  levelCard(card, k, before) {
    const { id, element, level } = card, side = JUTSU[element], [after] = applyCard([before], card);
    const was = growth(before), now = growth(after), { levels, deep, master } = JUTSU[id], power = Math.round((forceOf(after) / forceOf(before) - 1) * 100);
    const step = isMix(id) && now.step > was.step, notes = [];
    let text = isMix(id) ? '' : levels[level - 1];
    if (step) text = now.mastered ? `<strong>Becomes ${master.name}.</strong> ${master.text}${tierOf(id) === 3 && !before.path ? ' <strong>Then choose its ultimate form.</strong>' : ''}` : `<strong>${STEPS[now.step]}.</strong> ${deep}`;
    else if (now.complete) text = '<strong>All five elements at 5.</strong> Its secret art becomes the Five-Element Seal.';
    else if (now.absorbed.includes(element) && isMix(id)) text = ECHOES[element];
    else if (isMix(id)) notes.push(nextStep(after));
    notes.unshift(`+${power}% power${element === 'fire' ? '' : `, ${GIFTS[element].text}`}.`);
    if (!isMix(id) && level === COMBINE_LEVEL) notes.push('Ready to mix with another element.');
    const face = lookOf(now.mastered ? after : before);
    return `<button data-card="${k}" class="card level ${step ? 'step' : ''} ${now.mastered && step ? 'rise' : ''}" style="--c:${face.color};--d:${face.second};--e:${side.color}"><span class="crest" lang="ja">${face.kanji}</span><span class="body"><em>${isMix(id) ? `${side.name} to level ${level}` : `Level ${level}`}</em><b>${title(before)}</b>${text ? `<span>${text}</span>` : ''}${notes.filter(Boolean).map((n) => `<small>${n}</small>`).join('')}${sides(before, { named: true, rising: element })}</span></button>`;
  }

  // ---- Combining --------------------------------------------------------

  /** `made` is HTML about the combination that has just happened, if any. */
  forge(world, choosing, made = '') {
    $('forgepairs').innerHTML = pairRows(world.held, this.book);
    $('forgeback').textContent = choosing ? 'Back to the cards' : 'Back to the fight';
    $('forgeempty').hidden = pairs(world.held).length > 0;
    $('forgelonely').innerHTML = lonely(world.held);
    $('forgemade').innerHTML = made;
    this.show('forge');
    ($('forge').querySelector('[data-pair]') ?? $('forge').querySelector('button')).focus({ preventScroll: true });
  }

  /** Every jutsu and what builds into it. `world` is null on the title screen. */
  chart(world, back) {
    $('chartback').textContent = { title: 'Back to the title', playing: 'Back to the fight', choosing: 'Back to the cards' }[back] ?? 'Back';
    this.show('chart');
    if (!world) $('hud').hidden = true;
    this.chartView.open(world?.held ?? []);
    $('chartback').focus({ preventScroll: true });
  }

  /** Everything there is to know about the game. */
  guide(fromPause) {
    $('guideback').textContent = fromPause ? 'Back' : 'Back to the title';
    this.show('guide');
    if (!fromPause) $('hud').hidden = true;
    this.guideView.open();
    $('guideback').focus({ preventScroll: true });
  }

  // ---- Pause and results ------------------------------------------------

  /** The pause menu, with everything the player has gathered. */
  paused(world) {
    $('pausedheld').innerHTML = world.held.map((t) =>
      `<li>${emblemOf(t)}<div><b>${title(t)}</b>${sides(t, { named: true })}<small>${effectText(t.id)}. ${compact([t, ...t.others].reduce((sum, p) => sum + p.dealt, 0))} damage.</small>${[isMerged(t) ? mergeStory(t).join(' ') : t.mastered ? `${JUTSU[t.id].master.text} ${t.ultimate?.always ? t.ultimate.text : ''}` : nextStep(t), ...t.absorbed.map((e) => ECHOES[e])].filter(Boolean).map((n) => `<small>${n}</small>`).join('')}<small>${t.art.name}: ${t.art.text}</small></div></li>`).join('');
    const boons = boonLines(world.mods, startingMods());
    $('pausedboons').innerHTML = boons.join('') || '<li>No upgrades yet.</li>';
    $('pausedrelics').innerHTML = [...world.relics.found].map((id) => `<li>${emblem(`relic-${id}`, 'small')}<span><b>${RELICS[id].name}</b> ${id === 'feather' && world.relics.spent ? 'Used up.' : RELICS[id].text}</span></li>`).join('') || '<li>Finish a side quest to earn one.</li>';
    const { taken, sums, lives } = world.trophies;
    $('pausedtrophies').innerHTML = Object.keys(taken).map((id) => {
      const { name, kanji, color, text } = TROPHIES[id], many = taken[id] > 1 ? ` x${taken[id]}` : '';
      return `<li><span class="emblem small" style="--c:${color}" lang="ja" aria-hidden="true">${kanji}</span><span><b>${name}${many}</b> ${id === 'life' && !lives ? 'Used up.' : text(sums[id])}</span></li>`;
    }).join('') || '<li>Defeat a captain to win one.</li>';
    this.show('paused');
  }

  /** The settings. Their controls are built in ui/settings.js. */
  settings(fromPause) {
    $('settingsback').textContent = fromPause ? 'Back' : 'Back to the title';
    this.show('settings');
    if (!fromPause) $('hud').hidden = true;
    $('settingsback').focus({ preventScroll: true });
  }

  /** The end of a run, with damage by jutsu. */
  result(world, best) {
    const won = world.over === 'won';
    $('verdict').textContent = won ? 'The Oni King has fallen' : 'The parade marches on';
    $('summary').innerHTML = [['Survived', clock(world.time)], ['Level', world.level], ['Demons slain', world.kills.toLocaleString('en')], ['Side quests', world.quests.done], ['Best time', clock(best)]]
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    const rows = Object.entries(world.totals).filter(([, d]) => d >= 1).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const top = rows[0]?.[1] ?? 1;
    $('damage').innerHTML = rows.map(([id, d]) => `<li>${emblem(id, 'small')}<span>${look(id).name}</span><i style="--c:${look(id).color};width:${Math.max(1, (d / top) * 100)}%"></i><b>${compact(d)}</b></li>`).join('');
    this.show('result');
  }

  // ---- Passing messages -------------------------------------------------

  /** Names a secret art as it begins. The first time in a run, the ninja's eyes flash past above the fight. */
  art({ art, color, first }) {
    if (!art.quiet) this.call(first ? 'cutin' : 'call', art, look(color).color);
  }

  /** A captain steps onto the field: its eyes, its name and, the first time, what it does. */
  captain({ name }, { title: rank, kanji, color, text }, first) {
    this.call('cutin', { name: `${name}, ${rank}`, kanji }, color, true);
    if (first) this.hint(`${rank}: ${text}`);
  }

  /** What a trophy turned out to be, shown while the fight goes on. */
  trophy({ name, kanji, color, text }, amount) {
    const el = $('trophy');
    el.style.setProperty('--c', color);
    el.querySelector('i').textContent = kanji;
    el.querySelector('b').textContent = name;
    el.querySelector('span span').textContent = text(amount);
    play(el);
  }

  hideTrophy() { $('trophy').classList.remove('play'); }

  /** A jutsu has just been mastered: its new name crosses the screen as the fight goes on. */
  mastered(held) {
    this.call('cutin', { name: held.complete ? 'Five elements, one jutsu' : 'Mastered', kanji: held.complete ? '五行' : lookOf(held).kanji }, lookOf(held).color);
    this.announce(title(held));
  }

  /** Runs a name and its kanji across the screen. 'cutin' adds the eyes. */
  call(id, { name, kanji }, color, demon = false) {
    const el = $(id);
    if (id === 'cutin') paintEyes($('eyes'), color, demon);
    el.style.setProperty('--c', color);
    el.querySelector('.kanji').textContent = kanji;
    el.querySelector('.name').textContent = name;
    play(el);
  }

  /** How many demons an art cut down. */
  tally({ id, kills }) {
    if (kills < 8) return;
    $('tally').style.setProperty('--c', look(id).color);
    $('tally').innerHTML = `<b>${kills}</b> slain`;
    play($('tally'));
  }

  /** Large words in the middle, for bosses and new forms. */
  announce(text) { this.flash('announce', text); }
  /** A quiet line of news. */
  hint(text) { this.flash('hint', text); }

  /** Shows a line of text and starts its animation again. */
  flash(id, text) {
    $(id).textContent = text;
    play($(id));
  }

}

