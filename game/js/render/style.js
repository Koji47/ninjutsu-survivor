/**
 * The look: an ink-wash world with woodblock figures. The ground is wash and
 * bare paper; everything that moves is flat colour inside a clean outline, and
 * each kind of demon owns one colour. Everything drawn takes its colours from here.
 */
export const STYLE = {
  /** Materials used by the drawings in sprites.js. */
  sprites: {
    cloth: '#273247', clothLight: '#5a6c8a', sash: '#c5301d', skin: '#ecdfc9', white: '#f7f2e6', bone: '#ece4d2', boneShade: '#c4b9a3',
    dark: '#171614', darkSoft: '#3a3733', metal: '#aaa69c', wood: '#6b5a49', gold: '#c79a35',
    vermilion: '#d8432a', vermilionDark: '#98291a', hide: '#8b949a', hideDark: '#5a646b', ochre: '#d3ad66', ochreDark: '#94713a', plum: '#8a5479', plumDark: '#5b3453',
    indigo: '#4a7ba6', indigoDark: '#2c5077', robe: '#4b4458', robeLight: '#7d7590', hair: '#26242a',
    eye: '#ff4a26', glare: '#ffd9a0', paper: '#f1e7cf', leaf: '#77736a', leafDark: '#4c4943', stone: '#a7a297', stoneDark: '#736f66',
    fur: '#f8f4ea', furShade: '#cbc4b6',
    moss: '#7ba05b', mossDark: '#4d6e3d', wisp: '#a5dbe6', wispDark: '#4796b3', lantern: '#eeb55a', lanternDark: '#c47a2c',
    rose: '#cf7583', roseDark: '#93435a', lime: '#b5c265', limeDark: '#7d8a3c', hairRed: '#c2506a', hairRedDark: '#7c2340', teal: '#23988a', tealDark: '#11605a', tealLight: '#7fd0bd', umber: '#7a5240', umberDark: '#4d3128',
  },
  /** Effects, pickups and unique abilities, used to tint attack sprites. The colours of jutsu are in data/jutsu.js. */
  magic: {
    plain: '#22211f', spirit: '#2b2927', heal: '#4f8a3a', danger: '#c5301d', gate: '#c93a20',
    xp1: '#2f7fb8', xp2: '#4f8a3a', xp3: '#c5301d',
    hot: '#fbf7ee', five: '#f2b81c', night: '#0d0d12', critical: '#d8411e', arc: '#c79a10', frost: '#5aa3bf', vine: '#4f7d38', flame: '#d8411e',
    'relic-step': '#4a5578', 'relic-fox': '#d97a35', 'relic-souls': '#5b7fc0', 'relic-drum': '#a8492f', 'relic-feather': '#e2681c',
    wardrum: '#c5301d', blasttag: '#d8411e', hourglass: '#c79a35', scroll: '#c79a10', magnet: '#c5301d', trophy: '#e0a51c', greattrophy: '#d8411e',
    'captain-drummer': '#c5301d', 'captain-iron': '#5a6c8a', 'captain-hellfire': '#e2681c', 'captain-summoner': '#6652a8',
    bog: '#3f7d74', wisp: '#2f86a8', needle: '#93435a', neck: '#c9a98a', hellfire: '#d8411e', feather: '#c5301d', bone: '#8a2015', talisman: '#c5301d', dot: '#22211f',
  },
  outline: { color: '#191816', width: 2 },
  texels: 2, // atlas pixels per world unit
  hot: '#fbf7ee',
  ink: '#1b1a18',
  flash: '#fff7e6',
  shadow: '#5d564a',
  glow: 0.75, // how strongly light adds at night; none is added to bare paper
  night: '#15151d', // the ground while an art plays
  ground: ['#e9e2d2', '#dacfba', '#b9af9b', '#f3eddf'], // paper, wash, pooled edge, path
  poster: { sky: ['#cfc6b3', '#e6decd', '#efe9dc'], sun: '#cc3a22', far: '#bdb5a5', mid: '#8d877b', near: '#22201e' },
  digits: '"Dela Gothic One"',
};
