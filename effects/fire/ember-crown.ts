import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import { emberCrown } from '../../shapes/ember-crown.ts';

export default defineEffect({
  id: 'fire.ember-crown', title: 'Ember crown', category: 'fire',
  use: 'Place at the top of a throne to suspend a five-pointed crown of smouldering green embers above it until stopped.',
  find: {
    en: ['green ember crown above throne', 'floating crown of cinders', 'ghost fire coronation', 'burning royal crest', 'spectral diadem'],
    zh: ['王座上方的绿色余烬王冠', '悬浮炭火皇冠', '幽火加冕', '燃烧的王冠'],
  },
  events: ['fire.burn', 'invincible'], timing: 'sustained', duration: 2, attack: 0.22, release: 0.65,
  extent: 1.85, extentMax: 2.55, center: [0, 1.3], kind: 'glow', objects: [], elemental: true,
  params: {
    radius: { default: 1.55, min: 1.1, max: 2, about: 'Half-span of the space occupied by the crown.' },
    height: { default: 1.25, min: 0.95, max: 1.62, about: 'Height of the five points and the bowed band together.' },
    hover: { default: 1.2, min: 1.04, max: 1.55, about: 'Height of the middle of the crown above the throne.' },
    grain: { default: 0.053, min: 0.038, max: 0.072, about: 'Size of each coal along the crown outline.' },
    flare: { default: 1, min: 0.65, max: 1.3, about: 'Length and breadth of the flames over the tips.' },
    count: { default: 38, min: 14, max: 70, about: 'Loose embers shed by the band each second.' },
    rise: { default: 3.6, min: 2, max: 5, about: 'Buoyant acceleration of loose embers.' },
    bob: { default: 0.075, min: 0.02, max: 0.14, about: 'Distance the crown floats above and below its resting height.' },
  },
  variants: {
    witchfire: { about: 'Tall green spires shed a dense shower of lime sparks above a cursed seat.',
      colors: ['#35ee64', '#087d45', '#beff53', '#f0ffcf'], params: { height: 1.58, count: 62, grain: 0.043, flare: 1.2 } },
    usurper: { about: 'A wide red crown of coarse coals burns low and fiercely.',
      colors: ['#ff5325', '#aa1336', '#ffb628'], params: { radius: 1.94, height: 1, grain: 0.069, rise: 4.8 } },
    revenant: { about: 'A small cold blue crown floats slowly with only a few stray embers.',
      colors: ['#6adfff', '#4654ba', '#d2fbff'], speed: 0.7, params: { radius: 1.14, height: 1.02, count: 16, bob: 0.035 } },
  },
  build(fx) {
    const { radius, height, hover, grain, flare, count, rise, bob } = fx.p as Record<
      'radius' | 'height' | 'hover' | 'grain' | 'flare' | 'count' | 'rise' | 'bob', number>;
    const phase = fx.rand.next() * TAU;
    const calm = fx.reduced;
    const k = Math.pow(fx.intensity, 0.22);
    const w = radius * k;
    const h = height * k;
    const drift = (u: number) => hover + bob * (calm ? 0.15 : 1) * Math.sin(TAU * u + phase);
    const close = { size: keys([0, 1], [0.2, 0.96], [0.57, 0.36], [0.78, 0]) };
    const p = { phase, grain: grain * (1 + 0.22 * fx.look.solid), flare, flicker: calm ? 0.16 : 1, time: (u: number) => u * (calm ? 1 : 3) };
    const green = !fx.look.element;
    const tips = green && !fx.recoloured('points');
    const band = green && !fx.recoloured('band');
    const sparks = green && !fx.recoloured('cinders');

    // The coals held in the spell keep their place even in a gale. Only shed ash blows away.
    fx.shape(emberCrown, {
      name: 'points', pos: u => [0, drift(u)], size: [w, h], p: { ...p, rim: 0 },
      color: tips ? 'good' : 'primary', color2: tips ? 'good' : 'secondary', color3: tips ? 'core' : 'accent',
      glow: 0.58, close,
    });
    fx.shape(emberCrown, {
      name: 'band', pos: u => [0, drift(u)], size: [w, h], p: { ...p, rim: 1 },
      color: band ? 'good' : 'secondary', color2: band ? 'good' : 'primary', color3: band ? 'core' : 'accent',
      glow: 0.44, close,
    });
    fx.sprites({
      name: 'cinders', sprite: 'spark', rate: count * fx.intensity, life: [0.55, 1],
      from: { shape: 'box', at: [0, hover - 0.41 * h], w: 1.38 * w, h: 0.22 * h },
      gravity: -rise * (calm ? 0.35 : 1), drag: 0.94, speed: [0.05, 0.32],
      dir: Math.PI / 2, spread: 2.7, wobble: { amp: calm ? 0.01 : 0.075, freq: 1.15 },
      rot: [1.1, 2.1], spin: [-1.6, 1.6], size: [grain * 0.48, grain * 1.05], aspect: [1.1, 1.86],
      sizeOver: keys([0, 0.18], [0.19, 1], [0.5, 0.81], [1, 0]), alphaOver: fade(0.12, 0.32),
      color: sparks ? ['core', 'good', 'good'] : ['core', 'accent', 'primary', 'secondary'], glow: 0.85,
      close: { size: keys([0, 1], [0.36, 0]) },
    });
    const hot = green && !fx.recoloured('plumes');
    for (const [x, y] of [[-0.82, 0.255], [-0.423, 0.37], [0, 0.555], [0.423, 0.37], [0.82, 0.255]] as const) {
      fx.sprites({
        name: 'plumes', sprite: 'shard', rate: count * 0.24 * fx.intensity, life: [0.3, 0.5],
        from: { shape: 'disc', at: [x * w, hover + (y + 0.055) * h], r: 0.078 * k },
        dir: Math.PI / 2, spread: 1.2, speed: [0.16, 0.55], gravity: -rise * (calm ? 0.24 : 1.24),
        size: [grain * 0.42, grain * 0.95], aspect: [1.15, 2.26], spin: [-1.5, 1.5],
        sizeOver: keys([0, 0.26], [0.2, 1], [0.67, 0.68], [1, 0]), alphaOver: fade(0.12, 0.25),
        color: hot ? ['good', 'core', 'good', 'good'] : ['accent', 'core', 'primary', 'secondary'], glow: 0.88,
        close: { size: keys([0, 1], [0.33, 0]) },
      });
    }
    fx.sound('sparkle', { pitch: 0.73, volume: 0.32 });
    fx.sound('rise', { when: 'stop', pitch: 0.74, volume: 0.22 });
  },
});
