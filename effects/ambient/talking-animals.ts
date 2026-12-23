import { clamp01, defineEffect, ease, fade, keys, lerp, ramp } from '../../core/index.ts';
import { cobbleShadows, marketAnimals, marketStalls } from '../../shapes/ambient-market.ts';
import { disc, glow } from '../../shapes/basic.ts';

const UP = Math.PI / 2;
/** One steady stretch of the morning. 3 s is a whole number of frames at 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 3;
/** Seconds the stalls take to open: awnings unroll one by one, the sun climbs and the animals come in. */
const OPEN = 2;
/** Seconds the market takes to pack away after stop(). */
const RELEASE = 0.7;

/** The release's curve for what rolls up or walks off: 1 at the stop, 0 by the end, a little ahead of it. */
const away = (e: number): number => 1 - ease.inOut(clamp01(e / 0.85));
/** What stays shrinks away at the very end, solid, so a flat theme shows no ghost. */
const shut = keys([0, 1], [0.8, 1], [1, 0]);

export default defineEffect({
  id: 'ambient.talking-animals',
  title: 'Talking animals market',
  category: 'ambient',
  kind: 'peel',
  objects: ['cobbles', 'awnings', 'animals'],
  use: 'A fable town waking up: striped market awnings unroll over a cobbled lane while hens, badgers and geese set out their baskets. Play it behind the characters on the lane; stop it when the scene ends.',
  find: {
    en: ['market stalls', 'morning market', 'talking animals', 'fable', 'awning', 'village market', 'farm animals', 'storybook town', 'hens and geese', 'cobbled lane'],
    zh: ['集市', '早市', '摊位', '会说话的动物', '寓言', '遮阳篷', '童话小镇', '鹅和母鸡'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.1,
  extent: 4.2,
  center: [0, 0.5],
  extentMax: 5.2,
  source: 'talking-animals/morning-market-stalls',
  params: {
    stalls: { default: 3, min: 2, max: 5, about: 'How many stalls stand along the lane. Rounded to a whole number.' },
    lane: { default: 6.4, min: 4.5, max: 9, about: 'Width of the lane the stalls share, in units; more stalls share it, they do not widen it.' },
    stripes: { default: 6, min: 3, max: 8, about: 'Stripes on each awning. Rounded to a whole number.' },
    crowd: { default: 2, min: 1, max: 3, about: 'Animals at each stall, one to three. Rounded to a whole number.' },
    critterSize: { default: 1.4, min: 1, max: 1.8, about: 'Size of the hens, badgers and geese; a crowded or narrow stall squeezes them smaller.' },
    drop: { default: 0.85, min: 0.5, max: 1.2, about: 'How deep each awning hangs, in units.' },
    scallop: { default: 0.18, min: 0.05, max: 0.3, about: 'Depth of the scalloped edge along the bottom of each awning.' },
    sway: { default: 1, min: 0, max: 2.5, about: 'How much the awnings\' hems ripple in the morning air; 0 holds them still.' },
    shadow: { default: 1.5, min: 0.8, max: 1.8, about: 'How far the striped shadows reach out over the cobbles, in units.' },
    slant: { default: 0.4, min: 0, max: 1, about: 'How far the sun throws the shadows sideways once it is up; 0 drops them straight down.' },
    stone: { default: 0.42, min: 0.28, max: 0.65, about: 'Width of one cobblestone, in units.' },
    dust: { default: 12, min: 0, max: 40, about: 'Specks of dust turning in the sun per second; 0 for none.' },
    feathers: { default: 2.5, min: 0, max: 8, about: 'Feathers shaken loose per second; 0 for none.' },
    stagger: { default: 0.6, min: 0, max: 1, about: 'How much the stalls and animals take turns opening: 0 all at once, 1 one after another.' },
  },
  variants: {
    harvest: {
      about: 'An autumn fair: russet and gold awnings, eight stripes, a thick crowd of animals and plenty of loose feathers.',
      colors: ['#d9541e', '#7a2e12', '#ffc247', '#fff1c9'], params: { stripes: 8, crowd: 3, feathers: 6, stone: 0.5 },
    },
    moonlit: {
      about: 'A night market: blue and violet awnings, no sun, and slow specks of light drifting in the dark.',
      colors: ['#4b6bff', '#2a1a7a', '#9a7bff', '#cfe0ff'], params: { dust: 32, feathers: 0, slant: 0.1 }, parts: { sun: { off: true } },
    },
    quiet: {
      about: 'A sleepy morning: slow, with one animal to a stall, barely stirring awnings and hardly any dust.',
      speed: 0.6, params: { crowd: 1, sway: 0.4, dust: 4, feathers: 0.5, stagger: 1 },
    },
    fair: {
      about: 'A big fair: five narrow stalls packed with animals under bright candy stripes.',
      colors: ['#ff3d7f', '#00a6a6', '#ffd23f', '#ffffff'], scale: 1.15, params: { stalls: 5, lane: 8, stripes: 4, crowd: 3, critterSize: 1.2 },
    },
  },
  build(fx) {
    const L = fx.p.lane;
    const n = fx.intensity;
    const soft = fx.look.edge > 0.2;
    const half = L / 2;
    const slant = fx.p.slant;
    // The sun sits over the lane's right side and climbs from behind the awnings.
    const sunX = 0.36 * L;
    const sunLow = 0.7;
    const sunHigh = 2.35;
    const rise = (u: number): number => lerp(sunLow, sunHigh, ease.outCubic(u));
    const base = {
      count: fx.p.stalls, lane: L, stag: fx.p.stagger, stripes: fx.p.stripes,
    };
    const stalls = { ...base, drop: fx.p.drop, scal: fx.p.scallop, sway: fx.p.sway, top: 1.2, floor: -1.2 };
    const lanePatch = { ...base, reach: fx.p.shadow, stone: fx.p.stone, lit: soft ? 0.7 : 1 };
    const crowd = { count: fx.p.stalls, lane: L, stag: fx.p.stagger, crowd: fx.p.crowd, size: fx.p.critterSize, peck: 1 };
    const walkOpen = (u: number): number => clamp01((u - 0.3) / 0.7);
    const sunSize = [0.5, 0.5] as const;
    const stallSize = [half + 0.3, 1.35] as const;
    const critterSize = [half + 0.5, 1.5] as const;
    const patchSize = [half + 0.1, 0.9] as const;
    const patchAt = [0, -1.85] as const;

    // ---- the opening: the sun climbs, the awnings unroll one by one and the animals come in

    if (soft) {
      fx.shape(glow, {
        name: 'sun', loop: false, dur: OPEN, pos: (u) => [sunX, rise(u)], size: 2.1, color: 'gold', color2: 'core', glow: 1,
        alpha: (u) => (u < 1 ? 0.32 : 0), p: { power: 1.7 },
      });
    }
    fx.shape(disc, {
      name: 'sun', loop: false, dur: OPEN, pos: (u) => [sunX, rise(u)], size: sunSize, color: 'gold', color2: 'core', glow: 0.9,
      alpha: (u) => (u < 1 ? 1 : 0), p: { radius: 0.8, hole: -1, bloom: 1 },
    });
    fx.shape(cobbleShadows, {
      name: 'cobbles', loop: false, dur: OPEN, space: 'ground', pos: patchAt, size: patchSize, color: 'secondary', color2: 'accent', color3: 'core',
      alpha: (u) => (u < 1 ? 1 : 0),
      p: { ...lanePatch, unroll: ramp(0, 1), slide: (u) => slant + 1.1 * (1 - ease.outCubic(u)), clock: 0 },
    });
    fx.shape(marketStalls, {
      name: 'awnings', loop: false, dur: OPEN, pos: [0, 0.3], size: stallSize, color: 'primary', color2: 'core', color3: 'secondary',
      alpha: (u) => (u < 1 ? 1 : 0), p: { ...stalls, unroll: ramp(0, 1), clock: 0 },
    });
    fx.shape(marketAnimals, {
      name: 'animals', loop: false, dur: OPEN, pos: [0, -0.03], size: critterSize, color: 'primary', color2: 'core', color3: 'accent',
      alpha: (u) => (u < 1 ? 1 : 0), p: { ...crowd, walk: walkOpen, clock: 0 },
    });

    // ---- the open market, repeating every period

    if (soft) {
      fx.shape(glow, {
        name: 'sun', at: OPEN, pos: [sunX, sunHigh], size: 2.1, color: 'gold', color2: 'core', glow: 1,
        alpha: (u) => 0.32 + 0.05 * Math.sin(2 * Math.PI * u), p: { power: 1.7 },
      });
    }
    fx.shape(disc, {
      name: 'sun', at: OPEN, pos: [sunX, sunHigh], size: sunSize, color: 'gold', color2: 'core', glow: 0.9, p: { radius: 0.8, hole: -1, bloom: 1 },
      close: { size: shut },
    });
    fx.shape(cobbleShadows, {
      name: 'cobbles', at: OPEN, space: 'ground', pos: patchAt, size: patchSize, color: 'secondary', color2: 'accent', color3: 'core',
      p: { ...lanePatch, unroll: 1, slide: slant, clock: OPEN },
      close: { size: shut, p: { unroll: away } },
    });
    fx.shape(marketStalls, {
      name: 'awnings', at: OPEN, pos: [0, 0.3], size: stallSize, color: 'primary', color2: 'core', color3: 'secondary',
      p: { ...stalls, unroll: 1, clock: OPEN }, close: { size: shut, p: { unroll: away } },
    });
    fx.shape(marketAnimals, {
      name: 'animals', at: OPEN, pos: [0, -0.03], size: critterSize, color: 'primary', color2: 'core', color3: 'accent',
      p: { ...crowd, walk: 1, clock: OPEN }, close: { size: shut, p: { walk: away } },
    });

    // Specks of dust turning in the sunlight, drifting up over the lane.
    fx.sprites({
      name: 'dust', sprite: 'mote', at: OPEN, rate: fx.p.dust * n, life: [2, PERIOD],
      from: { shape: 'box', w: L, h: 2.2, at: [0, 0.2] }, dir: UP, spread: 1.2, speed: [0.05, 0.25], gravity: -0.12, drag: 0.3,
      size: [0.035, 0.07], sizeOver: keys([0, 0.4], [0.2, 1], [0.8, 1], [1, 0.3]), alphaOver: fade(0.2, 0.3),
      wobble: { amp: 0.12, freq: 0.7 }, color: ['core', 'accent'], glow: 1, close: { size: keys([0, 1], [0.4, 0]) },
    });
    // Feathers shaken loose by the hens and geese, thrown up and drifting down.
    fx.sprites({
      name: 'feathers', sprite: 'petal', at: OPEN, rate: fx.p.feathers * n, life: [1, 1.5],
      from: { shape: 'box', w: L * 0.9, h: 0.3, at: [0, -0.7] }, dir: UP, spread: 0.9, speed: [0.9, 1.6], gravity: 1.3, drag: 1.4,
      size: [0.07, 0.11], aspect: [1.6, 2.2], rot: [-3, 3], spin: [-2, 2], sizeOver: keys([0, 0.5], [0.15, 1], [0.8, 0.9], [1, 0]),
      alphaOver: fade(0.1, 0.2), wobble: { amp: 0.15, freq: 1.3 }, color: ['core', 'primary', 'accent'], close: { size: keys([0, 1], [0.35, 0]) },
    });
    fx.light({ name: 'sun', pos: [sunX, sunHigh], color: 'gold', intensity: (u) => 0.6 + 0.1 * Math.sin(2 * Math.PI * u), radius: 5 + L * 0.3 });

    // ---- the ending: a last shake of feathers as the stalls pack away (their `close` above)
    fx.sprites({
      name: 'feathers', when: 'stop', sprite: 'petal', count: 8 * n, emit: 0.15, life: [0.35, 0.5],
      from: { shape: 'box', w: L * 0.8, h: 0.3, at: [0, -0.7] }, dir: UP, spread: 0.8, speed: [1.5, 2.4], gravity: 2, drag: 1,
      size: [0.07, 0.1], aspect: [1.6, 2.2], rot: [-3, 3], sizeOver: keys([0, 1], [0.7, 0.9], [1, 0]), color: ['core', 'primary'],
    });

    fx.sound('sweep', { volume: 0.5 });
    fx.sound('pop', { at: OPEN * 0.75, volume: 0.3 });
    fx.sound('sparkle', { when: 'stop', volume: 0.3 });
  },
});
