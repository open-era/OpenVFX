import { defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx, Paint } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

type Params = 'herdWidth' | 'density' | 'height' | 'drift' | 'puffSize' | 'grit' | 'crest' | 'glare';

/** 3 s: a whole number of drawings at 12 and 15 a second. The longest dust life divides it. */
const PERIOD = 3;
const RELEASE = 1.2;
const ATTACK = 0.8;
const UP = Math.PI / 2;

/** Both versions share one builder; `calm` is the reduced-motion one: no flung grit, the wall hangs and barely drifts. */
function make(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.herdWidth;
  const H = fx.p.height;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const share = (W / 6) * fx.p.density * n;
  // A herd's wall leans back behind it: positive drift carries the dust toward -x (behind a herd running to +x).
  const lean = (calm ? 0.3 : 1) * fx.p.drift * 0.4;
  // Unrecoloured, the wall is the theme's smoke and its sunlit edge the theme's gold; given colours of its own, the
  // body takes primary and secondary, the shadow secondary and the edge accent and core, so every colour shows.
  const own = (part: string): boolean => fx.recoloured(part);
  const body: Paint = own('wall') ? ['primary', 'secondary'] : ['secondary', 'dark'];
  const base: Paint = own('shadow') ? ['accent', 'secondary'] : ['dark', 'dark'];
  const edge: Paint = own('crest') ? ['accent', 'core'] : ['gold', 'core'];
  const grit: Paint = own('grit') ? ['core', 'accent'] : ['gold', 'secondary'];
  // Marks that are still in flight at stop shrink away solid: a fade is a ghost in toon and a checker in pixel.
  const shrink = { size: keys([0, 1], [0.6, 0]) };
  const swell = keys([0, 0.45], [0.5, 1], [1, 1.35]);
  const fadeOut = pix ? undefined : fade(0.12, 0.5);
  const puff = (s: number): [number, number] => [0.8 * s * fx.p.puffSize, 1.4 * s * fx.p.puffSize];
  const from = (hh: number, y: number): { shape: 'box'; w: number; h: number; at: [number, number] } => ({ shape: 'box', w: W, h: hh, at: [0, y] });

  // A pool of low sun on the wall's top edge, drawn behind the dust.
  if (soft && fx.p.glare > 0) {
    fx.shape(glow, {
      name: 'glare', at: ATTACK, pos: [0, 0.78 * H], size: [W * 0.55 + 1, 0.9 + 0.2 * H], color: own('glare') ? 'accent' : 'gold', color2: 'core', glow: 1,
      alpha: (u) => fx.p.glare * (0.2 + 0.07 * Math.sin(u * 2 * Math.PI)), p: { power: 1.6 },
    });
  }

  // The shadowed foot: dark dust that hangs low and drags across the grass behind the herd.
  fx.sprites({
    name: 'shadow', at: ATTACK * 0.5, sprite: 'puff', rate: 16 * share, life: [1.5, 3], from: from(0.2, 0.15), dir: UP + 1.4 + lean * 0.3, spread: 0.5,
    speed: [0.3, 0.9], drag: 0.5, size: puff(1.1), sizeOver: swell, alphaOver: fadeOut, rot: [0, 6.28], spin: calm ? 0 : [-0.3, 0.3],
    color: base, alpha: 0.9, glow: 0, close: shrink,
  });
  // The wall: puffs kicked up along the herd's width that climb, swell and lean away on the drift.
  fx.sprites({
    name: 'wall', at: ATTACK * 0.5, sprite: 'puff', rate: 26 * share, life: [1.5, 3], from: from(0.3, 0.3), dir: UP + lean, spread: 0.45,
    speed: [0.8 * H, 1.4 * H], drag: 0.8, size: puff(1), sizeOver: swell, alphaOver: fadeOut, rot: [0, 6.28], spin: calm ? 0 : [-0.4, 0.4],
    color: body, alpha: 0.85, glow: 0, close: shrink,
  });
  // The sunlit edge: puffs of the same climb that only light up late in life, so the upper edge of the wall is gold.
  fx.sprites({
    name: 'crest', at: ATTACK * 0.5, sprite: 'puff', rate: 9 * share * fx.p.crest, life: [2, 3], from: from(0.3, 0.3), dir: UP + lean, spread: 0.45,
    speed: [0.9 * H, 1.5 * H], drag: 0.8, size: puff(pix ? 0.5 : 0.8), sizeOver: swell, alphaOver: pix ? undefined : keys([0, 0], [0.55, 0], [0.8, 0.9], [1, 0]),
    rot: [0, 6.28], spin: calm ? 0 : [-0.4, 0.4], color: edge, alpha: 0.8, glow: 0.7, close: shrink,
  });

  // Grit flung up from the hooves: small hard flecks that arc and fall (the game's gravity falls them).
  if (!calm) {
    fx.sprites({
      name: 'grit', at: ATTACK * 0.5, sprite: 'shard', rate: 10 * fx.p.grit * (W / 6) * n, life: [0.6, 1.5], from: from(0.1, 0.1), dir: UP + lean * 0.5, spread: 0.9,
      speed: [1.5, 3.5], gravity: 4, drag: 0.4, size: [0.03, 0.06], aspect: [1, 2], sizeOver: fall(0.5), color: grit, glow: 0.4, close: shrink,
    });
  }

  // The opening: the first hoof beats throw up a surge of dust and grit along the whole width.
  fx.sprites({
    name: 'wall', loop: false, sprite: 'puff', count: 16 * share, emit: ATTACK * 0.6, life: [1, 2], from: from(0.3, 0.3), dir: UP + lean, spread: 0.5,
    speed: [1.2 * H, 2 * H], drag: 1, size: puff(1), sizeOver: swell, alphaOver: fadeOut, rot: [0, 6.28], color: body, alpha: 0.85, glow: 0,
  });

  fx.light({ name: 'light', at: ATTACK, pos: [0, 0.8 * H], color: own('light') ? 'accent' : 'gold', intensity: (u) => 0.5 + 0.1 * Math.sin(u * 2 * Math.PI), radius: W * 0.6 + 2 });

  fx.sound('rise', { volume: 0.4 });
  fx.sound('whoosh', { when: 'stop', volume: 0.3 });
  if (!calm) fx.feel({ shake: 0.03 });
}

export default defineEffect({
  id: 'ambient.wild-mammals',
  title: 'Dust wall',
  category: 'ambient',
  kind: 'vapour',
  objects: [],
  use: 'A herd, a stampede or a convoy is running: play it at the middle of their line and stop it when they pass, and the dust they kick up hangs behind them.',
  find: {
    en: ['dust wall', 'stampede', 'herd', 'dust cloud', 'galloping dust', 'dust trail', 'migration', 'charge dust', 'dusty plains', 'wild animals'],
    zh: ['尘土', '兽群', '野兽奔跑', '尘墙', '奔腾', '烟尘', '迁徙'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 4.8,
  center: [0, 1.6],
  extentMax: 10.8,
  source: 'wild-mammals/dust-wall-rising',
  params: {
    herdWidth: { default: 6, min: 2, max: 10, about: 'Width of the herd, and of the wall of dust behind it, in units.' },
    density: { default: 1, min: 0.3, max: 2.5, about: 'How much dust: 0.3 a thin veil, 2.5 a solid wall.' },
    height: { default: 2.4, min: 1, max: 4, about: 'How high the wall rises, in units.' },
    drift: { default: 1, min: -2, max: 2, about: 'How far the dust leans back toward -x behind the herd; 0 rises straight, negative leans it forward.' },
    puffSize: { default: 1, min: 0.5, max: 2, about: 'Size of the dust billows: 0.5 fine grit, 2 great rolling clouds.' },
    grit: { default: 1, min: 0, max: 3, about: 'Flecks flung up from the hooves; 0 for none.' },
    crest: { default: 1, min: 0.3, max: 2, about: 'How much of the wall\'s upper edge catches the low sun: 0.3 a thin gold rim, 2 a bright one.' },
    glare: { default: 1, min: 0, max: 2, about: 'Strength of the pool of sun light on the wall\'s top edge, in soft styles; 0 for none.' },
  },
  variants: {
    savanna: {
      about: 'Brown plains dust under a low gold sun.',
      colors: ['#b98a58', '#6e4a2c', '#ffc65a', '#fff0c0'], params: { density: 1.3 },
    },
    snowdrift: {
      about: 'A white wall of kicked-up snow and ice crystals, leaning with the wind.',
      colors: ['#e8f4ff', '#9cc7e8', '#ffffff', '#ffffff'], params: { drift: 2, puffSize: 1.4, grit: 2, height: 3 }, gravity: 0.7,
    },
    stampede: {
      about: 'A huge, dense, tall wall of dust for a whole herd in flight, with heavy shaking.',
      params: { herdWidth: 10, density: 2.2, height: 3.6, puffSize: 1.5, grit: 2.5 }, shake: 2, volume: 1.3,
    },
    thin: {
      about: 'A light veil of fine dust from a few animals trotting past, with no flung grit.',
      params: { herdWidth: 3, density: 0.4, height: 1.4, puffSize: 0.7, grit: 0, glare: 0.4 }, volume: 0.6,
    },
    circlingDust: {
      about: 'Dust curls round in a turning ring around a stampeding herd, with heavy shaking.',
      params: { herdWidth: 6.5, density: 2.2, height: 3, puffSize: 1.5, grit: 2.5, drift: -1.5 },
      spin: 1.8, shake: 2, volume: 1.3,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
