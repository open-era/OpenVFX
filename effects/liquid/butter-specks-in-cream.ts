import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { creamSwirl } from '../../shapes/butter-specks-in-cream.ts';

type Params =
  | 'radius' | 'swirl' | 'rise' | 'specks' | 'speckSize'
  | 'glints' | 'glintSize' | 'twinkle' | 'drift' | 'gloss';

/** Three seconds: a whole number of drawings at both 12 fps (pixel) and 15 fps (toon), so the loop never stutters. */
const PERIOD = 3;
const RELEASE = 0.6;

/** Shared by the normal and reduced-motion builds so parts, colours and sounds never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, swirl, rise, specks, speckSize, glints, glintSize, twinkle, drift, gloss } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const R = radius * k;
  // The pool quad reaches a little past its rim; the edge wobble stays inside it.
  const S = R / 0.86;
  // Butter specks and glints fill the square inscribed in the round pool, so turning them never leaves the cream.
  const W = 1.26 * R;
  const twist = swirl * 2.6;
  const phase = fx.rand.next();
  // Reduced motion keeps the whole swirl still instead of turning the pool and its crests.
  const turn = calm ? 0 : 1;
  const glide = drift * (calm ? 0.2 : 1);
  const shut = keys([0, 1], [0.28, 0.99], [0.75, 0], [1, 0]);
  // The raised crests close first, while the pool is still wide, so no thin spiral is left outside it.
  const crestShut = keys([0, 1], [0.18, 0.8], [0.42, 0], [1, 0]);
  const settle = (u: number): number => Math.max(0, 1 - 3 * u);

  // 1. The cream itself: a pool lying on the floor, its spiral folds and bubbles turning with the swirl.
  fx.shape(creamSwirl, {
    name: 'cream', space: 'ground', size: S,
    color: 'core', color2: 'secondary', color3: 'gold',
    glow: 0, close: { size: shut },
    p: { phase: (u: number) => phase + turn * u, twist, gloss, sheen: 0 },
  });
  // 1b. Glossy sheen crescents riding the crests of the folds, laid over the cream.
  fx.shape(creamSwirl, {
    name: 'cream', space: 'ground', size: S,
    color: 'accent', color2: 'core', color3: 'accent',
    glow: soft ? 0.2 : 0, close: { size: shut },
    p: { phase: (u: number) => phase + turn * u, twist, gloss, sheen: 1 },
  });

  // 2. Raised swirl crests of cream winding out from the middle in two spiral arms, lifting off the pool in space.
  //    A higher crest is also broader, so the parameter reads in the flat projection as well as in the 3D view.
  const crestWidth = R * (0.10 + 0.75 * rise);
  for (const arm of [0, Math.PI]) {
    fx.ribbon({
      name: 'swirl', space: 'ground', segments: 44,
      width: (u: number) => crestWidth * (0.92 + 0.08 * Math.sin(TAU * (u + phase))),
      alpha: 1, glow: soft ? 0.1 : 0,
      color: ['primary', 'gold', 'core', 'gold', 'primary'],
      close: { size: crestShut, alpha: crestShut },
      path: (s: number, u: number): [number, number, number] => {
        const r = R * (0.38 + 0.46 * s);
        const a = arm - TAU * (phase + turn * u) - (r / S) * twist;
        const z = k * (0.014 + rise * Math.sin(Math.PI * s) ** 0.8);
        return [r * Math.cos(a), r * Math.sin(a), z];
      },
    });
  }

  // 3. Golden butter specks suspended through the thickness of the cream, slowly turning and drifting with the swirl.
  fx.field({
    name: 'specks', sprite: 'shard', space: 'ground',
    rate: (specks / 1.125) * fx.intensity,
    life: [0.75, 1.5],
    from3d: { shape: 'box', at: [0, 0, 0.04 * k], w: W, h: W, d: 0.055 * k },
    from: { shape: 'box', w: W, h: W },
    speed: 0,
    orbit: [0.12 * glide, 0.3 * glide],
    flow: { strength: 0.05 * k, scale: 0.6 * R, scroll: 0.6, z: 0.03 * k },
    size: [speckSize * k * 0.6, speckSize * k * 1.2],
    aspect: [1, 1.65],
    rot: [0, TAU],
    spin: [-0.7, 0.7],
    sizeOver: keys([0, 0.35], [0.16, 1], [0.82, 1], [1, 0.3]),
    alphaOver: keys([0, 0], [0.16, 1], [0.74, 1], [1, 0]),
    color: ['gold', 'gold', 'core', 'gold'],
    glow: soft ? 0.35 : 0.15,
    close: { size: settle },
  });

  // 4. Star glints twinkling on the butter specks just above the surface, brighter the higher the twinkle.
  const tn = clamp01((twinkle - 0.55) / 1.15);
  const peak = 0.44 - 0.25 * tn;
  const flash = keys([0, 0], [peak * 0.55, 0.6], [peak, 1], [0.72, 0.4], [1, 0]);
  fx.field({
    name: 'glints', sprite: 'flare', space: 'ground',
    rate: (glints / 0.45) * fx.intensity,
    life: [0.3, 0.6],
    from3d: { shape: 'box', at: [0, 0, 0.1 * k], w: W * 0.92, h: W * 0.92, d: 0.12 * k },
    from: { shape: 'box', w: W * 0.92, h: W * 0.92 },
    speed: 0,
    orbit: [0.12 * glide, 0.3 * glide],
    flow: { strength: 0.04 * k, scale: 0.6 * R, scroll: 0.6, z: 0.02 * k },
    size: [glintSize * k * 0.5, glintSize * k],
    rot: pix ? 0 : ([0, TAU] as const),
    sizeOver: flash,
    alphaOver: soft ? keys([0, 0], [0.14, 1], [0.55, 0.92], [1, 0]) : 1,
    color: ['accent', 'accent', 'core', 'accent'],
    glow: soft ? 0.95 : 0.45,
    close: { size: settle },
  });

  // 5. A soft warm light hovering over the surface, breathing with the turn of the cream.
  fx.light({
    name: 'glints', color: 'gold',
    intensity: (u: number) => (calm ? 0.35 : 0.36 + 0.14 * Math.sin(TAU * (u * 3 + phase))),
    radius: R * 2.4,
    close: { alpha: keys([0, 1], [0.45, 0]) },
  });

  fx.sound('sparkle', { loop: true, volume: 0.18 });
  fx.sound('shimmer', { loop: true, volume: 0.12 });
}

export default defineEffect({
  id: 'liquid.butter-specks-in-cream',
  title: 'Butter specks glinting in cream',
  category: 'liquid',
  use: 'Place over a bowl or puddle of fresh cream to show golden butter specks catch the light and glint as the surface swirls.',
  find: {
    en: ['butter specks glint in cream', 'golden butter flecks glinting in cream', 'butter bits sparkling in cream', 'twinkling butter specks in a cream swirl', 'melting butter specks in cream'],
    zh: ['奶油里的黄油粒闪光', '黄油碎粒在奶油中闪烁', '奶油漩涡中的金色黄油点', '黄油碎屑在奶油表面闪光'],
  },
  events: ['pickup.item'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.3,
  extentMax: 1.6,
  kind: 'glints',
  objects: [],
  params: {
    radius: { default: 1.05, min: 0.86, max: 1.3, about: 'Radius of the pool of cream in units.' },
    swirl: { default: 1.1, min: 0.65, max: 1.75, about: 'How tightly the spiral folds and raised crests of the cream wind.' },
    rise: { default: 0.11, min: 0.03, max: 0.19, about: 'How high and how broad the raised swirl crest stands above the cream.' },
    specks: { default: 58, min: 20, max: 96, about: 'How many golden butter specks sit in the cream at once.' },
    speckSize: { default: 0.105, min: 0.06, max: 0.155, about: 'Half-width of each butter speck.' },
    glints: { default: 32, min: 8, max: 52, about: 'How many star glints twinkle over the cream at once.' },
    glintSize: { default: 0.185, min: 0.095, max: 0.28, about: 'Reach of each star glint on a butter speck.' },
    twinkle: { default: 1, min: 0.55, max: 1.7, about: 'How briefly each glint flares, higher for a sharper flash.' },
    drift: { default: 1, min: 0.35, max: 1.7, about: 'How briskly the specks and glints turn with the swirl.' },
    gloss: { default: 0.8, min: 0.25, max: 1, about: 'Strength of the pale gloss and sheen crescents across the cream.' },
  },
  variants: {
    salted: {
      about: 'Pale salted cream with finer, dimmer specks and quick small glints.',
      colors: ['#fff3dc', '#d8b98c', '#ffc96b', '#fffdf4'],
      speed: 1.15,
      params: { specks: 84, speckSize: 0.07, glints: 40, glintSize: 0.12, gloss: 0.6, twinkle: 1.5 },
    },
    slowLadle: {
      about: 'A wide, deep swirl turns lazily with large slow glints for a calm bowl.',
      colors: ['#ffe9bd', '#bf8c53', '#ffcf72', '#fffbea'],
      speed: 0.72,
      params: { radius: 1.3, swirl: 0.68, rise: 0.17, specks: 36, glintSize: 0.24, twinkle: 0.62, drift: 0.5 },
    },
    golden: {
      about: 'A rich golden bowl packed with butter specks and bright flaring glints.',
      colors: ['#ffd24a', '#ad6512', '#fff2b0', '#fffce8'],
      speed: 1.1,
      params: { specks: 94, speckSize: 0.13, glints: 48, glintSize: 0.24, gloss: 0.95, twinkle: 1.35 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
