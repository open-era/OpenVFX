import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { tornClothHalo } from '../../shapes/backlit-torn-cloth.ts';

type Params = 'size' | 'tears' | 'rip' | 'halo' | 'rim' | 'threads' | 'threadLen' | 'flutter' | 'motes';

const PERIOD = 2;
const RELEASE = 0.5;

function make(fx: Fx<Params>): void {
  const { size, tears, rip, halo, rim, threads, threadLen, flutter, motes } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const S = 1.65 * size * k;
  const seed = fx.rand.next();
  const motion = fx.reduced ? 0.16 : 1;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const close = { size: keys([0, 1], [0.18, 0.94], [0.66, 0.10], [0.80, 0], [1, 0]) };
  const p = {
    seed,
    phase: (u: number) => Math.PI * 2 * u * (fx.reduced ? 0.55 : 1),
    tears: Math.round(tears),
    rip,
    halo,
    rim,
    threads: Math.round(threads),
    threadLen,
    flutter,
    motion,
  };

  // 1. Wide backlight bloom bleeding around the ragged silhouette.
  fx.shape(tornClothHalo, {
    name: 'backlight', size: S, close,
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.45 : 0.08,
    p: { ...p, pass: 0 },
  });

  // 2. The ragged cloth itself (object part).
  fx.shape(tornClothHalo, {
    name: 'cloth', size: S, close,
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0,
    p: { ...p, pass: 1 },
  });

  // 3. Bright rim light tracing the torn edge and the worn slits.
  fx.shape(tornClothHalo, {
    name: 'rim', size: S, close,
    color: 'core', color2: 'accent', color3: 'primary',
    glow: soft ? 0.75 : 0.12,
    p: { ...p, pass: 2 },
  });

  // 4. Loose fringe threads along the tear, catching the backlight.
  fx.shape(tornClothHalo, {
    name: 'threads', size: S, close,
    color: 'accent', color2: 'core', color3: 'primary',
    glow: soft ? 0.75 : 0.1,
    p: { ...p, pass: 3 },
  });

  // 5. Lit motes drifting upward through the backlight (max life 1 s divides PERIOD 2 s).
  fx.sprites({
    name: 'motes', sprite: 'mote',
    rate: motes * fx.intensity,
    life: [0.5, 1],
    from: { shape: 'box', w: S * 0.85, h: S * 0.95, at: [S * 0.12, S * 0.02] },
    dir: Math.PI / 2, spread: 0.75,
    speed: [0.12, 0.36],
    gravity: -0.9,
    drag: 1.1,
    wobble: fx.reduced ? undefined : { amp: 0.08, freq: 1.4 },
    size: [0.045 * k, 0.09 * k],
    sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.75, 0.85], [1, 0]) : keys([0, 0.25], [0.2, 1], [0.75, 0.85], [1, 0]),
    alphaOver: pix ? undefined : keys([0, 0], [0.15, 1], [0.65, 0.85], [1, 0]),
    rot: [-0.4, 0.4],
    spin: fx.reduced ? 0 : [-1.4, 1.4],
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.9 : 0.22,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  // Backlight scene light and sound.
  fx.light({
    name: 'backlight', at: 0.04, pos: [S * 0.22, 0],
    color: 'primary',
    intensity: 0.55 + 0.35 * halo,
    radius: S * 1.15,
    close: { alpha: keys([0, 1], [0.6, 0]) },
  });
  fx.sound('whoosh', { loop: true, pitch: 1.22, volume: 0.15 });
  fx.sound('whoosh', { when: 'stop', pitch: 0.86, volume: 0.28 });
}

export default defineEffect({
  id: 'light.backlit-torn-cloth',
  title: 'Backlit torn cloth edge',
  category: 'light',
  use: 'Place on a tattered cloth, ripped banner or rag in front of a light source to backlight its torn edge, frayed threads and ragged halo.',
  find: {
    en: [
      'backlit torn fabric edge halo',
      'ragged cloth backlight',
      'torn cloth rim light',
      'frayed fabric edge glow',
      'backlit tattered rag',
      'ripped cloth halo',
    ],
    zh: ['逆光破布边缘光晕', '撕裂布料背光', '毛边布料轮廓光', '破布透光', '撕裂布边光晕'],
  },
  events: ['objective', 'weather.storm'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.22,
  extent: 1.75,
  extentMax: 2.15,
  elemental: true,
  kind: 'rim',
  objects: ['cloth', 'threads'],
  params: {
    size: { default: 1, min: 0.78, max: 1.28, about: 'Overall size of the cloth, backlight halo and drifting motes.' },
    tears: { default: 5, min: 3, max: 8, about: 'Number of deep tears splitting the ragged edge.' },
    rip: { default: 0.62, min: 0.28, max: 0.9, about: 'Depth the tears bite into the cloth and size of the worn slits.' },
    halo: { default: 0.85, min: 0.5, max: 1.25, about: 'Spread of the backlight halo and how far light leaks through the cloth.' },
    rim: { default: 0.02, min: 0.012, max: 0.034, about: 'Thickness of the bright rim tracing the torn edge.' },
    threads: { default: 42, min: 16, max: 76, about: 'Number of loose lit threads fraying from the torn edge.' },
    threadLen: { default: 0.34, min: 0.18, max: 0.46, about: 'Reach of the longest loose thread beyond the tear.' },
    flutter: { default: 0.55, min: 0.15, max: 1, about: 'How much the cloth, threads and light sweep sway in the backlight.' },
    motes: { default: 12, min: 0, max: 30, about: 'Lit motes drifting up through the backlight per second; 0 for none.' },
  },
  variants: {
    gauze: {
      about: 'Thin pale gauze with many short threads, shallow tears and a broad bright backlight.',
      colors: ['#ffcf96', '#b57650', '#fff6dd'],
      params: { rip: 0.4, tears: 8, rim: 0.014, halo: 1.2, threads: 74, threadLen: 0.2, flutter: 0.4 },
      speed: 0.75,
    },
    stormRag: {
      about: 'Heavy crimson rag ripped in deep splits with a few long blazing threads and a tight halo.',
      colors: ['#ff6a3b', '#3f1018', '#ffd27a'],
      params: { tears: 4, rip: 0.9, rim: 0.032, halo: 0.62, threads: 20, threadLen: 0.42, flutter: 0.95, motes: 6 },
    },
    moonlit: {
      about: 'Cool silver-blue light behind a dense fringe of fine threads, drifting slowly.',
      colors: ['#8fd0ff', '#1d355e', '#e9fcff'],
      params: { halo: 1.15, rim: 0.017, threads: 62, threadLen: 0.3, rip: 0.52, tears: 7, flutter: 0.3, motes: 22 },
      speed: 0.7,
    },
    emberVeil: {
      about: 'Small smouldering amber cloth with deep tears, wide glowing leaks and a thick rim.',
      colors: ['#ffb347', '#5a2416', '#ffe9a8'],
      params: { size: 0.86, rip: 0.78, halo: 1.05, rim: 0.028, threads: 32, threadLen: 0.26, flutter: 0.7, motes: 26 },
    },
    tornEnvelope: {
      about: 'Pale manila envelope paper with short stiff fibres and a bright glowing red rim, for a ripped-open letter or scroll.',
      colors: ['#ffcfa0', '#d8c39a', '#ff5a2e', '#ff2a24'],
      params: { tears: 7, rip: 0.7, halo: 1.2, rim: 0.032, threads: 22, threadLen: 0.2, flutter: 0.24, motes: 8 },
      speed: 0.8,
    },
  },
  build(fx) {
    make(fx);
  },
  reduced(fx) {
    make(fx);
  },
});
