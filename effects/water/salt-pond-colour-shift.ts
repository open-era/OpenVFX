import { defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { saltPondGlints, saltPondLevees, saltPondWater } from '../../shapes/water-salt-pond-colour-shift.ts';

type Params =
  | 'ponds'
  | 'fieldSize'
  | 'hueCycles'
  | 'colourSpread'
  | 'levee'
  | 'dryPans'
  | 'shimmer'
  | 'glints'
  | 'glintSize'
  | 'rise';

/** Half-height over half-width of the pond field: a landscape rectangle of nearly square ponds. */
const FIELD_RATIO = 0.72;
/** Seconds of one colour loop: a whole number of drawings at 15 and 12 frames a second, so stepped themes wrap cleanly. */
const PERIOD = 4;
/** Seconds the release takes after stop(). */
const RELEASE = 0.6;

/** Closing scale over the release: shrinks shut cleanly well before the release ends (no flat-theme ghosts). */
const shut = (e: number): number => {
  const v = 1 - ease.in(Math.min(1, Math.max(0, e / 0.75)));
  return v < 0.1 ? 0 : v;
};

/** Shared builder for the full and reduced-motion plays; `calm` slows the drifting sparkles and thins them out. */
function make(fx: Fx<Params>, calm: boolean): void {
  const ponds = Math.max(1, Math.round(fx.p.ponds));
  const fieldW = fx.p.fieldSize;
  const fieldH = fieldW * FIELD_RATIO;
  const rows = Math.max(2, Math.round(ponds * FIELD_RATIO));
  const cycles = Math.max(0, Math.round(fx.p.hueCycles));
  const spread = fx.p.colourSpread;
  const levee = fx.p.levee;
  const dry = fx.p.dryPans;
  const shimmer = calm ? fx.p.shimmer * 0.7 : fx.p.shimmer;
  const rate = fx.p.glints * (calm ? 0.35 : 1) * fx.intensity;
  const gsize = fx.p.glintSize;
  const rise = fx.p.rise * (calm ? 0.35 : 1);

  // ---- 1. The shallow ponds themselves: a patchwork of water whose hues turn in a wave across the field.
  fx.shape(saltPondWater, {
    name: 'ponds',
    space: 'ground',
    size: [fieldW, fieldH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.1,
    p: { cols: ponds, rows, period: fx.duration, cycles, spread },
    close: { size: shut },
  });

  // ---- 2. The pale salt-crust dykes that divide the ponds, with brine flecks and a crumbly edge.
  fx.shape(saltPondLevees, {
    name: 'levees',
    space: 'ground',
    size: [fieldW, fieldH],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.12,
    p: { cols: ponds, rows, levee, dry },
    close: { size: shut },
  });

  // ---- 3. Sun glints and slips of reflected light sliding over the water.
  fx.shape(saltPondGlints, {
    name: 'glints',
    space: 'ground',
    size: [fieldW, fieldH],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.55,
    p: { cols: ponds, rows, period: fx.duration, shimmer },
    close: { size: shut },
  });

  // ---- 4. Salt crystal sparkles lifted off the drying crust and drifting up over the ponds.
  fx.sprites({
    name: 'saltSparkles',
    sprite: 'spark',
    rate,
    life: [0.5, 1],
    from: { shape: 'box', w: 2 * fieldW * 0.82, h: 2 * fieldH * 0.82 },
    dir: Math.PI / 2,
    spread: 0.45,
    speed: [0.04 * rise, 0.16 * rise],
    gravity: [-0.18 * rise, -0.06 * rise],
    drag: 0.4,
    size: [gsize * 0.7, gsize * 1.15],
    aspect: [1, 1.6],
    alphaOver: fade(0.18, 0.32),
    color: ['core', 'accent', 'primary'],
    glow: 0.8,
    close: { size: (e: number) => Math.max(0, 1 - 3 * e) },
  });

  fx.sound('water', { loop: true, volume: 0.32, pitch: 0.9 });
}

export default defineEffect({
  id: 'water.salt-pond-colour-shift',
  title: 'Salt pond colour shift',
  category: 'water',
  use: 'Play over a salt evaporation pond field on the ground: a patchwork of shallow ponds whose brine shifts through green, rose and amber hues in a travelling wave.',
  find: {
    en: ['salt ponds changing colour', 'salt evaporation ponds colour shift', 'colourful brine ponds', 'dynamic pond hues', 'salt pan colour wave', 'pink salt ponds'],
    zh: ['盐池变色', '盐田水色变化', '盐蒸发池色彩流动', '彩色盐池'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.6,
  extentMax: 3.2,
  kind: 'wave',
  objects: [],
  elemental: true,
  params: {
    ponds: { default: 4, min: 2, max: 6, about: 'Ponds across the field, rounded to a whole number: more, smaller ponds in the patchwork.' },
    fieldSize: { default: 2.6, min: 2, max: 3.2, about: 'Half-width of the salt-pond field in units; the whole patchwork scales with it.' },
    hueCycles: { default: 1, min: 0, max: 3, about: 'Whole colour cycles each pond turns through per loop, rounded to a whole number; 0 holds the colours still.' },
    colourSpread: { default: 0.9, min: 0, max: 2, about: 'How far the colour wave is staggered from pond to pond; 0 colours every pond in step.' },
    levee: { default: 0.15, min: 0.06, max: 0.28, about: 'Width of the pale salt-crust dykes between ponds, as a share of a pond cell.' },
    dryPans: { default: 0.16, min: 0, max: 0.35, about: 'Share of the ponds dried out into pale cracked salt pans; 0 keeps every pond flooded.' },
    shimmer: { default: 0.65, min: 0.25, max: 1, about: 'Strength and size of the sun glints sliding across the pond water.' },
    glints: { default: 22, min: 4, max: 48, about: 'Salt crystal sparkles drifting up over the ponds per second.' },
    glintSize: { default: 0.075, min: 0.05, max: 0.12, about: 'Half-width of each drifting salt sparkle in units.' },
    rise: { default: 0.45, min: 0.05, max: 1, about: 'How quickly and high the salt sparkles drift upward.' },
  },
  variants: {
    pinkBrine: {
      about: 'Rose, coral and pearl-pink brine like a pink salt works at sunset, with a quicker wave of colour.',
      colors: ['#ff6f9c', '#b82a6e', '#ffd0df', '#fff2f6'],
      params: { hueCycles: 2, colourSpread: 1.4 },
    },
    algaeGreen: {
      about: 'Emerald and teal algae-rich ponds in a denser patchwork, watched by slower, wider colour waves.',
      colors: ['#3ddc97', '#0f7a6c', '#c8f56b', '#f2ffe6'],
      params: { ponds: 5, colourSpread: 1.8, levee: 0.12, shimmer: 0.5, glints: 16 },
    },
    crusted: {
      about: 'A nearly dried salt works: thick pale dykes, slow broad bands of colour and only a few drifting sparkles.',
      params: { levee: 0.28, dryPans: 0.35, colourSpread: 0.35, shimmer: 0.25, glints: 8, rise: 0.15, fieldSize: 2.4 },
    },
    rapidFizz: {
      about: 'Small crowded ponds cycling fast through colour in strong stripes, with abundant fizzing glints and sparkles.',
      params: { hueCycles: 3, colourSpread: 2, ponds: 6, levee: 0.1, shimmer: 1, glints: 48, glintSize: 0.11, rise: 0.9 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
