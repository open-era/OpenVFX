import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { plasticBloom, plasticCast, plasticClasp, plasticSheet } from '../../shapes/plastic-sheeting-waver.ts';

type Params = 'radius' | 'drop' | 'folds' | 'waver' | 'sheen' | 'glints' | 'bloom' | 'rate';

/** Three seconds of wavering: 60 drawings in toon, 48 in pixel, so stepped loops never stutter. */
const DURATION = 3;
const RELEASE = 0.6;
const LOOP_CYCLES = 1;

/** One builder for the full play and the calm reduced-motion edition. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, drop, folds, waver, sheen, glints, bloom, rate } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const W = R * 0.93;
  const H = drop * k;
  const foldCount = Math.max(3, Math.round(folds));
  const cycles = calm ? LOOP_CYCLES : Math.max(1, Math.round(rate));
  const wv = Math.min(1, Math.max(0.05, waver)) * (calm ? 0.3 : 1);
  const crinkle = 0.5;
  const phase0 = fx.rand.range(0, TAU);
  const wave = (u: number) => phase0 + TAU * cycles * u;
  const close = calm
    ? { alpha: (u: number) => Math.max(0, 1 - u) ** 1.25 }
    : { size: (u: number) => Math.max(0, 1 - 1.05 * u) ** 1.35 };
  const still = calm ? 0.35 : 1;

  // 1. The transmitted light thrown on the floor at the foot of the sheeting: wavering fold
  // bands and caustic crests anchored on the ground, so the floor carries the main depth cue.
  fx.shape(plasticCast, {
    name: 'cast',
    space: 'ground',
    size: [R * 1.08, R * 0.68],
    color: 'primary', color2: 'accent', color3: 'core',
    glow: 0.46,
    p: {
      folds: foldCount, waver: wv, crinkle,
      phase: (u: number) => wave(u) - 0.45,
      sheen, reach: 0.78,
    },
    close,
  });

  // 2. The soft backlight blooming behind the film, sliced into fold shafts.
  fx.shape(plasticBloom, {
    name: 'bloom',
    pos: [0.1 * k, H * 1.02],
    size: [W * 1.12, H * 1.13],
    color: 'primary', color2: 'accent', color3: 'core',
    glow: 0.62,
    p: {
      folds: Math.max(2, Math.round(foldCount * 0.72)), waver: wv, crinkle,
      phase: (u: number) => wave(u) - 0.85,
      strength: bloom,
    },
    close,
  });

  // 3. The hanging plastic sheeting: a back panel peeking out on the right and a wider front
  // panel, both with wavering folds, crinkles and light caught on the crests.
  fx.shape(plasticSheet, {
    name: 'sheeting',
    pos: [0.42 * W, H * 1.02 + 0.02],
    rot: 0.052,
    size: [W * 0.68, H * 1.04],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.36,
    p: {
      folds: foldCount, waver: wv * 1.12, crinkle,
      phase: (u: number) => wave(u) - 1.15,
      sheen: sheen * 0.82, glint: 0.55,
    },
    close,
  });
  fx.shape(plasticSheet, {
    name: 'sheeting',
    pos: [-0.14 * k, H + 0.02],
    rot: -0.024,
    size: [W * 0.98, H],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0.48,
    p: {
      folds: foldCount, waver: wv, crinkle,
      phase: (u: number) => wave(u),
      sheen, glint: 0.85,
    },
    close,
  });

  // 4. Small solid weights clipped to the bottom hem, resting on the floor: real little solids
  // that turn with the camera, with a rounded clasp as their flat fallback.
  for (let i = 0; i < 3; i += 1) {
    const cx = (-0.62 + 0.62 * i) * W * 0.9 - 0.14 * k;
    fx.mesh({
      name: 'sheeting', geometry: 'column', count: 1,
      pos: [cx, 0.06, 0], size: 0.2 * k, variation: 0.1,
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.55, emissive: 0.08, close,
      fallback: {
        shape: plasticClasp,
        spec: {
          name: 'sheeting', pos: [cx, 0.09 * k], size: 0.085 * k,
          color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.15,
          p: { r: 0.8 }, close,
        },
      },
    });
  }

  // 5. Light gleams catching on the folds of the plastic, scattered through the sheet's volume
  // so they have real depth and separate as the view turns.
  fx.field({
    name: 'glints', sprite: 'flare',
    rate: Math.max(1, glints * fx.intensity * 1.0),
    life: [0.75, 1.5],
    from3d: { shape: 'box', w: 2 * W * 0.82, h: 2 * H * 0.84, d: 0.55 * k, at: [0, H * 0.94, 0] },
    speed: [0.02, 0.14 * still], drag: 0.9, gravity: -0.04 * still,
    size: [0.07 * k, 0.14 * k],
    sizeOver: keys([0, 0], [0.16, 1], [0.46, 0.32], [0.76, 0.86], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 1], [0.46, 0.42], [0.76, 0.9], [1, 0]),
    flow: { strength: 0.12 * still, scale: 0.6, scroll: 0.8, z: 0.05 },
    color: ['core', 'accent', 'primary'],
    glow: 0.9,
    close: { size: (u: number) => Math.max(0, 1 - 1.05 * u) ** 1.5 },
  });

  // 6. A short-lived warm light on the floor tied to the cast, breathing with the waver.
  fx.light({
    name: 'cast', color: 'primary',
    radius: R * 1.5, pos: [0, 0],
    intensity: (u: number) => (0.72 + 0.42 * bloom) * (0.86 + 0.14 * Math.sin(wave(u) + 0.9)) * (0.9 + 0.1 * Math.sin(2 * wave(u) + 0.3)),
  });

  fx.sound('wind', { loop: true, volume: 0.1 + 0.05 * still });
  fx.sound('shimmer', { loop: true, volume: 0.14 + 0.1 * still });
}

export default defineEffect({
  id: 'light.plastic-sheeting-waver',
  title: 'Wavering light through plastic sheeting',
  category: 'light',
  use: 'Hang over a bright doorway, window or lamp: thin plastic sheeting ripples in the draught while the light coming through its folds wavers across the floor and glints along the creases. Place the origin on the floor at the foot of the sheet.',
  find: {
    en: [
      'wavering light through plastic sheeting', 'light through rippling plastic', 'backlit crinkled plastic sheeting',
      'wobbly caustic through plastic film', 'shimmering light through hanging plastic', 'plastic sheet fold light',
    ],
    zh: [
      '塑料布透过的摇曳光', '塑料薄膜波动的透光', '皱塑料布透出的光影', '透光塑料布随风摇晃',
      '塑料布褶皱的光斑', '窗边塑料薄膜光线',
    ],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 2.9,
  extentMax: 3.8,
  center: [0, 1.25],
  kind: 'lightcast',
  objects: ['sheeting'],
  elemental: true,
  params: {
    radius: { default: 2.4, min: 1.7, max: 3, about: 'Half-width of the hanging plastic and the pool of light it throws.' },
    drop: { default: 1.8, min: 1.35, max: 2.3, about: 'Half-height of the hanging plastic sheeting in units.' },
    folds: { default: 7, min: 4, max: 11, about: 'Number of wavering folds pressed through the plastic.' },
    waver: { default: 0.62, min: 0.15, max: 1, about: 'How far the folds and the light they throw sway and wobble.' },
    sheen: { default: 0.78, min: 0.35, max: 1, about: 'Brightness of the film creases, glints and focused caustic bands.' },
    glints: { default: 20, min: 8, max: 40, about: 'Number of light gleams sliding along the folds.' },
    bloom: { default: 0.75, min: 0.35, max: 1.2, about: 'Strength of the soft backlight halo behind the sheeting.' },
    rate: { default: 2, min: 1, max: 3, about: 'Wavering cycles per period: 1 is a slow sway, 3 is a brisk flutter.' },
  },
  variants: {
    amberDraught: {
      about: 'Warm amber light sways in slow heavy folds through wide sheeting in a draughty doorway.',
      colors: ['#ffb24a', '#a8451c', '#ffe09a', '#fff8e6'],
      params: { radius: 2.7, drop: 2.05, folds: 6, waver: 0.86, sheen: 0.88, glints: 26, bloom: 0.98, rate: 1 },
      speed: 0.8,
    },
    crispBlue: {
      about: 'A fast, tight waver throws sharp blue caustic bands through heavily crinkled thin plastic.',
      colors: ['#69c9ff', '#24479a', '#b6efff', '#ffffff'],
      params: { radius: 2.25, drop: 1.85, folds: 11, waver: 0.34, sheen: 1, glints: 36, bloom: 0.55, rate: 3 },
    },
    milkyVeil: {
      about: 'A soft milky green glow spreads a wide gentle sway over lightly folded thin sheeting.',
      colors: ['#b9f0c4', '#3f8f68', '#e3ffd6', '#ffffff'],
      params: { radius: 2.2, drop: 1.55, folds: 4, waver: 0.22, sheen: 0.46, glints: 8, bloom: 1.18, rate: 1 },
      scale: 0.92,
    },
    stormPlastic: {
      about: 'Deep teal storm-light whips stiff folds and bright flashes across wet-looking plastic.',
      colors: ['#3fb8a6', '#0f4756', '#9af5d6', '#e9fff9'],
      params: { radius: 2.9, drop: 2.15, folds: 9, waver: 1, sheen: 0.94, glints: 32, bloom: 0.76, rate: 2 },
      speed: 1.2,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
