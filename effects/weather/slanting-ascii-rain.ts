import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { asciiStream, rainRipples, rainSward, rainTurf } from '../../shapes/ascii-rain.ts';

type Params = 'streams' | 'slant' | 'fall' | 'glyphScale' | 'bend' | 'drops' | 'ripples' | 'turf';

/** Release over which the streams and the lawn shrink away when the game stops the rain. */
const CLOSE = { size: keys([0, 1], [1, 0]) };
/** In-flight droplets are gone within the first third of the release, as flat styles need. */
const CLOSE_DROPS = { size: keys([0, 0.35], [1, 0]) };
/** Longest droplet life; it divides the 2 s period, so the loop closes exactly. */
const DROP_LIFE = 0.5;

/** The rain and the lawn, shared by the full-motion and the reduced-motion version. */
function rain(fx: Fx<Params>, calm: boolean): void {
  const { streams, slant, fall, glyphScale, bend, drops, ripples, turf } = fx.p;
  const n = fx.intensity;
  const slope = Math.tan(slant);
  // Whole odd column steps per period: the loop closes exactly and cannot repeat at half or a third of it.
  const pace = Math.max(3, 2 * Math.round((fall - 3) / 2) + 3);
  const step = calm ? 1 : pace;
  const nearRows = Math.max(4, Math.min(12, Math.round(7 / Math.max(0.5, glyphScale))));
  const farRows = Math.max(6, Math.min(16, Math.round(11 / Math.max(0.5, glyphScale))));
  const bendNow = bend * (calm ? 0.45 : 1);
  const sway = (u: number): number => bendNow * (0.35 + 0.65 * Math.sin(TAU * u));
  const launch = 0.70 * turf;

  // Far band: smaller, dimmer characters behind the lawn, a shade of the accent colour.
  fx.shape(asciiStream, {
    name: 'farGlyphs', pos: [0, 2.36, -1.05], facing: 'upright', size: [2.3, 1.98],
    color: 'accent', color2: 'secondary', color3: 'primary', glow: 0.4, alpha: 0.86,
    p: { columns: streams, rows: farRows, flow: (u) => u * farRows * step, slant: slope, twinkle: 0.26, offset: 0.37 },
    close: CLOSE,
  });

  // Near band: the main falling columns, largest and brightest, filling the frame from the top edge down.
  fx.shape(asciiStream, {
    name: 'glyphs', pos: [0, 2.3, 0.55], facing: 'upright', size: [2.45, 2.1],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.65,
    p: { columns: streams, rows: nearRows, flow: (u) => u * nearRows * step, slant: slope, twinkle: 0.42 },
    close: CLOSE,
  });

  // The lawn: a wet mat of turf on the floor, real blades standing in the ground, and the lawn silhouette.
  fx.shape(rainTurf, {
    name: 'grass', space: 'ground', pos: [0, 0.05, 0], size: [2.35, 0.5 * Math.min(1.2, turf)],
    color: 'good', color2: 'secondary', color3: 'core', glow: 0.15,
    p: { sway, sheen: 0.6 },
    close: CLOSE,
  });
  fx.mesh({
    name: 'grass', geometry: 'spikes', count: Math.max(8, Math.round(20 * Math.min(1.3, turf))), size: 0.46 * turf,
    radius: 1.12, pos: [0, 0, 0], variation: 0.5, rot: 0.35, tilt: 0.06,
    color: 'good', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.12, fallback: 'none', close: CLOSE,
  });
  fx.shape(rainSward, {
    name: 'grass', pos: [0, 0.69 * turf, -0.05], facing: 'upright', size: [2.35, 0.8 * turf],
    color: 'good', color2: 'secondary', color3: 'core', glow: 0.2,
    p: { blades: 34, sway },
    close: CLOSE,
  });

  // Wet contact marks on the floor in front of the lawn: small rings where the characters land.
  fx.shape(rainRipples, {
    name: 'ripples', space: 'ground', pos: [0, -0.22, 0], size: [2.35, 0.55],
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.6,
    p: { marks: ripples, wet: 1 },
    close: CLOSE,
  });

  // Droplets kicked up out of the grass where the downpour lands, in space and under the game's gravity.
  fx.field({
    name: 'splashes', sprite: 'spark', rate: Math.round(drops * n), life: [0.3, DROP_LIFE],
    from3d: { shape: 'box', w: 4.1, h: 0.1, d: 1.3, at: [0, launch, 0] },
    from: { shape: 'box', w: 4.1, h: 0.16, at: [0, launch] },
    dir: Math.PI / 2, spread: 1.25, speed: [1.5 * Math.sqrt(turf), 3.0 * Math.sqrt(turf)], gravity: 9.5, drag: 0.4,
    size: [0.06, 0.11], aspect: [1.3, 2.2], rot: 'velocity',
    sizeOver: keys([0, 0.15], [0.18, 1], [0.78, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.65,
    close: CLOSE_DROPS,
  });

  fx.sound('rain', { loop: true, volume: 0.42 });
}

export default defineEffect({
  id: 'weather.slanting-ascii-rain',
  title: 'Slanting ASCII rain over grass',
  category: 'weather',
  kind: 'glyph',
  objects: ['grass'],
  use: 'Wind-driven diagonal columns of ASCII characters falling into a wet lawn: play it over a lawn, field or grassy ground while a storm of digital rain is wanted and stop it when the weather clears.',
  find: {
    en: ['slanting ascii rain over grass', 'ascii rain over grass', 'ascii rain', 'slanting rain', 'glyph rain', 'digital rain', 'text rain', 'rain over grass', 'wind rain lawn'],
    zh: ['斜雨', '字符雨', '文字雨', '草地细雨', '斜向字符雨'],
  },
  events: ['weather.rain', 'weather.storm'],
  timing: 'loop',
  duration: 2,
  release: 0.5,
  extent: 2.6,
  center: [0, 1.8],
  params: {
    streams: { default: 4, min: 2, max: 5, about: 'Columns of characters falling in each depth band.' },
    slant: { default: 0.34, min: 0.04, max: 0.5, about: 'How far from vertical the rain slants, in radians.' },
    fall: { default: 5, min: 3, max: 7, about: 'How fast the characters fall: each step drops them further each period.' },
    glyphScale: { default: 1, min: 0.75, max: 1.3, about: 'Size of the characters on their streams.' },
    bend: { default: 1, min: 0, max: 2, about: 'How much the wind bends the grass; 0 leaves the blades upright.' },
    drops: { default: 30, min: 8, max: 64, about: 'Droplets kicked up from the lawn every second.' },
    ripples: { default: 7, min: 3, max: 8, about: 'Rings and wet marks spreading on the ground.' },
    turf: { default: 1, min: 0.75, max: 1.25, about: 'Height and size of the grass.' },
  },
  variants: {
    downpour: {
      about: 'A heavy fast storm: dense steep streams, a bigger lawn full of splashes and more marks.',
      params: { streams: 5, slant: 0.46, fall: 7, drops: 56, ripples: 8, bend: 2, turf: 1.15 },
    },
    drizzle: {
      about: 'A thin slow drift of a few small characters with almost no splashes.',
      params: { streams: 2, slant: 0.16, fall: 3, glyphScale: 0.8, drops: 10, ripples: 3, bend: 0.5 },
    },
    vertical: {
      about: 'Rain that falls nearly straight down over tall still grass, like a steady screen.',
      params: { slant: 0.04, streams: 3, fall: 5, bend: 0, ripples: 4 },
    },
    emerald: {
      about: 'A green phosphor terminal look with more streams and bright fast characters.',
      colors: ['#7cff6b', '#1f9d45', '#c8ffb0', '#f2ffe6'],
      params: { streams: 5, fall: 7, glyphScale: 1.1, drops: 34, ripples: 8 },
    },
  },
  build(fx: Fx<Params>) {
    rain(fx, false);
  },
  reduced(fx: Fx<Params>) {
    rain(fx, true);
  },
});
