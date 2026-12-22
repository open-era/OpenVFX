import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { brickPaving, mortarWick, paintDollop, paintStain } from '../../shapes/paint-bleed-brick.ts';

type Params =
  | 'spread'
  | 'bleedSpeed'
  | 'brickSize'
  | 'porosity'
  | 'mortarWick'
  | 'spatter'
  | 'gloss'
  | 'wetPool'
  | 'pavingSize';

const DURATION = 2.7;
const STAIN_AT = 0.03;
const WICK_AT = 0.10;
const ERODE_START = 2.08;
const ERODE_LEN = 0.42;

function buildPaintBleed(fx: Fx<Params>, calm: boolean): void {
  const { spread, bleedSpeed, brickSize, porosity, mortarWick: wickAmt, spatter, gloss, wetPool, pavingSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const brickLen = 0.62 * brickSize;
  const course = 0.32 * brickSize;
  const mortar = 0.072 * brickSize;
  // Raggedness of the stain front and of the joint wick grows with brick porosity; both shapes share the grid.
  const noise = 0.35 + 0.45 * clamp01(porosity);
  const wickNoise = 0.30 + 0.35 * clamp01(porosity);
  const erodeOf = (at: number, dur: number) => (u: number): number =>
    ease.inOut(clamp01((at + u * dur - ERODE_START) / ERODE_LEN));
  const growEnd = Math.min(1.95, 0.35 + 1.45 / bleedSpeed);
  const grow = (t: number): number => {
    const a = ease.outCubic(clamp01(t / (growEnd * 0.42)));
    const b = ease.out(clamp01((t - growEnd * 0.20) / (growEnd * 0.80)));
    return 0.20 + 0.50 * a + 0.30 * b;
  };
  const front = (t: number): number => spread * k * grow(t);
  // Layer alpha falls to zero as the internal erode finishes, so the last drawn frame is empty in every theme.
  const endFade = keys([0, 1], [0.94, 1], [0.965, 0], [1, 0]);
  // The joint wick runs the same formula as the stain shader, a little ahead of the main stain front.
  const wickFront = (t: number): number => {
    const F = front(t);
    return F * (1 + 0.42 * wickAmt) + 0.05 * wickAmt;
  };

  // 1. Brick paving patch lying on the floor: the receiving surface (object part, off with objects: false).
  fx.shape(brickPaving, {
    name: 'paving', space: 'ground', at: 0, dur: DURATION,
    size: [pavingSize * k, pavingSize * 0.88 * k],
    color: 'secondary', color2: 'accent', color3: 'accent',
    alpha: endFade, glow: 0,
    p: { brickLen, course, mortar, relief: 1, erode: erodeOf(0, DURATION), edgeNoise: 0.38 },
  });

  // 2. The paint stain soaking across porous bricks from the splash.
  const stainDur = DURATION - STAIN_AT;
  fx.shape(paintStain, {
    name: 'stain', space: 'ground', at: STAIN_AT, dur: stainDur,
    size: 2.45,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: endFade, glow: 0,
    p: {
      brickLen, course, mortar, relief: 1,
      radius: (u: number): number => front(STAIN_AT + u * stainDur),
      porosity, wick: wickAmt, noise,
      erode: erodeOf(STAIN_AT, stainDur),
    },
  });

  // 3. Capillary wick creeping along the mortar joints ahead of the stain.
  const wickDur = DURATION - WICK_AT;
  fx.shape(mortarWick, {
    name: 'wick', space: 'ground', at: WICK_AT, dur: wickDur,
    size: 2.45,
    color: 'primary', color2: 'core', color3: 'primary',
    alpha: endFade, glow: 0,
    p: {
      brickLen, course, mortar, relief: 1,
      radius: (u: number): number => wickFront(WICK_AT + u * wickDur),
      noise: wickNoise,
      erode: erodeOf(WICK_AT, wickDur),
    },
  });

  // 4. The glossy paint dollop that lands, spreads across the bricks and soaks away.
  const poolBase = (t: number): number => {
    const splash = ease.outCubic(clamp01(t / 0.26));
    return 0.36 * k * wetPool * (0.45 + 0.55 * splash) * (1 - 0.14 * ease.out(clamp01((t - 0.24) / 1.1)));
  };
  const poolErode = (u: number): number => ease.inOut(clamp01((u * DURATION - 0.42) / 1.25));
  fx.shape(paintDollop, {
    name: 'pool', space: 'ground', at: 0, dur: DURATION,
    size: [1.4, 1.4],
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha: endFade, glow: 0,
    p: {
      radius: (u: number): number => poolBase(u * DURATION),
      gloss, wobble: 0.45, flare: 0.55,
      erode: poolErode,
    },
  });

  // 5. Paint droplets flicked off the splash, hopping in 3D above the bricks and falling back down.
  const drops = Math.round(spatter * fx.intensity);
  if (drops >= 1) {
    const hop = calm ? 0.8 : 1;
    fx.field({
      name: 'spatter', space: 'ground', sprite: 'mote', at: 0.01, emit: 0.05,
      count: drops, life: [0.36, 0.58],
      from3d: { shape: 'sphere', r: 0.10 * k, at: [0, 0, 0.04 * k] },
      tilt: 0.65,
      speed: [3.8 * k * hop, 5.8 * k * hop],
      drag: 1.8, dragZ: 1.2, gravityZ: -8.5,
      size: [0.065 * k, 0.12 * k],
      sizeOver: keys([0, 0.65], [0.16, 1], [0.70, 0.90], [1, 0.35]),
      alphaOver: keys([0, 0], [0.06, 1], [0.70, 1], [1, 0]),
      color: ['core', 'primary', 'secondary'],
      glow: 0.14,
    });
  }

  fx.feel({ at: 0.01, shake: 0.05 });
  fx.sound('splash', { at: 0.02, volume: 0.64, pitch: 0.82 });
  fx.sound('drip', { at: 0.58, volume: 0.34, pitch: 0.72 });
}

export default defineEffect({
  id: 'liquid.paint-bleed-brick',
  title: 'Paint bleed into brick',
  category: 'liquid',
  use: 'Place on a brick floor or paving where a spill of paint lands and bleeds into the porous bricks and along the mortar joints.',
  find: {
    en: [
      'teal paint bleeding into brick',
      'paint spill on bricks',
      'paint soak into brick',
      'pigment wicking in mortar',
      'paint stain on brickwork',
      'wet paint on porous brick',
      'brick floor paint splash',
      'teal paint stain',
    ],
    zh: ['青绿色油漆渗入砖面', '油漆渗进砖缝', '砖地泼漆', '颜料浸入砖块', '砖面漆渍扩散'],
  },
  events: ['item.drop', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  extentMax: 2.45,
  kind: 'creep',
  objects: ['paving'],
  params: {
    spread: {
      default: 1.0,
      min: 0.60,
      max: 1.2,
      about: 'Final radius of the paint bleeding outward across the bricks, in units.',
    },
    bleedSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.75,
      about: 'How briskly the pigment wicks outward through the porous brick and mortar.',
    },
    brickSize: {
      default: 1.0,
      min: 0.68,
      max: 1.42,
      about: 'Scale of the bricks and mortar courses in the paving.',
    },
    porosity: {
      default: 0.66,
      min: 0.12,
      max: 1.15,
      about: 'How deeply the pigment soaks into the porous brick faces from the joints.',
    },
    mortarWick: {
      default: 0.8,
      min: 0.25,
      max: 1.4,
      about: 'How far the paint creeps along the mortar joints ahead of the main stain.',
    },
    spatter: {
      default: 16,
      min: 0,
      max: 34,
      about: 'Paint droplets thrown off the splash; 0 for none. Rounded to a whole number.',
    },
    gloss: {
      default: 0.85,
      min: 0.15,
      max: 1.0,
      about: 'Strength of the wet gloss and highlight on the pooled paint.',
    },
    wetPool: {
      default: 1.0,
      min: 0.5,
      max: 1.55,
      about: 'Size of the wet paint dollop pooled at the splash point.',
    },
    pavingSize: {
      default: 2.0,
      min: 1.55,
      max: 2.45,
      about: 'Half-size of the brick paving patch lying under the spill, in units.',
    },
  },
  variants: {
    tealOnClay: {
      about: 'Teal paint spills across warm clay bricks and wicks along the pale mortar joints.',
      colors: ['#0fb6a6', '#9a4c33', '#d48b5e', '#ddfff6'],
      params: { spread: 1.08, porosity: 0.86, mortarWick: 0.95, gloss: 0.9, spatter: 18, wetPool: 1.08, brickSize: 1.05 },
    },
    deepSoak: {
      about: 'A slow deep soak that stains whole porous bricks and creeps far along the joints.',
      colors: ['#0c8f86', '#7a3d2b', '#b86a45', '#c8f4ec'],
      params: { bleedSpeed: 0.62, porosity: 1.1, mortarWick: 1.25, spread: 1.18, gloss: 0.4, wetPool: 1.2, spatter: 8 },
    },
    quickSplash: {
      about: 'A bright quick splash with a wide glossy dollop and plenty of flying droplets.',
      colors: ['#1ad2c4', '#a85a3e', '#e5a273', '#f2fffc'],
      params: { bleedSpeed: 1.65, spread: 0.82, spatter: 28, gloss: 1.0, wetPool: 1.45, porosity: 0.35, mortarWick: 0.45 },
    },
    palePaving: {
      about: 'Turquoise paint bleeding into pale limestone-coloured bricks with a soft tide mark.',
      colors: ['#12b4b8', '#cbb496', '#eadbc6', '#f2fffe'],
      params: { spread: 1.0, porosity: 0.55, mortarWick: 0.7, spatter: 10, wetPool: 0.82, brickSize: 0.82, gloss: 0.72 },
    },
    nightBrick: {
      about: 'Bright cyan paint glowing over dark night-blue brickwork.',
      colors: ['#19e0d0', '#2a3448', '#4c5a72', '#e6fffb'],
      params: { spread: 1.16, porosity: 0.75, mortarWick: 1.05, spatter: 16, wetPool: 1.0, gloss: 0.95 },
    },
    tomatoSeep: {
      about: 'Wet tomato-red juice seeps slowly through warm brickwork and stains the mortar joints.',
      colors: ['#c4311b', '#7d3f2e', '#b9a48d', '#ff9163'],
      params: { bleedSpeed: 0.68, spread: 1.12, porosity: 0.98, mortarWick: 1.28, spatter: 10, gloss: 0.64, wetPool: 1.15, brickSize: 1.05 },
    },
  },
  build(fx) {
    buildPaintBleed(fx, false);
  },
  reduced(fx) {
    buildPaintBleed(fx, true);
  },
});
