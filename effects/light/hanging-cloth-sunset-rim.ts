import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { hangingSunsetCloth } from '../../shapes/hanging-sunset-cloth.ts';

type Params = 'size' | 'swing' | 'folds' | 'fray' | 'rim' | 'sun' | 'pool' | 'shadow' | 'motes' | 'cycles';

const PERIOD = 4;
const RELEASE = 0.6;

// A turned wooden post of unit height and a rounded crossbar cut from a flat outline: the simple frame the cloth
// hangs on. Real solids keep the frame in space, so the 0 and 45 degree views differ in the whole subject.
const POST: MeshSpec['geometry'] = {
  kind: 'lathe',
  segments: 12,
  profile: [
    [0.036, 0], [0.040, 0.04], [0.030, 0.10], [0.025, 0.56], [0.030, 0.80],
    [0.040, 0.87], [0.028, 0.91], [0.052, 0.945], [0.034, 0.985], [0, 1],
  ],
};
const BAR: MeshSpec['geometry'] = {
  kind: 'extrude',
  depth: 0.09,
  bevel: 0.018,
  outline: [[-0.86, 0], [0.86, 0], [0.86, 0.07], [-0.86, 0.07]],
};

function buildCloth(fx: Fx<Params>, calm: boolean): void {
  const { size, swing, folds, fray, rim, sun, pool, shadow, motes, cycles } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const seed = fx.rand.next();
  const phase = fx.rand.range(0, TAU);
  const motion = calm ? 0.18 : 1;
  const fs = size * k;
  const Q = 0.96 * fs;
  const yc = 0.72 * fs;
  const rate = (TAU * Math.round(cycles)) / PERIOD;
  const closeSize = { size: keys([0, 1], [0.06, 0.94], [0.20, 0.35], [0.27, 0], [1, 0]) };
  // Shared by all four passes so backlight, cloth, rim and floor pool line up in every view.
  const p = {
    seed,
    phase,
    motion,
    rate,
    swing: swing * 0.14,
    folds,
    fray,
    rimW: 0.05 * rim,
    sunR: (0.40 / 1.26) * sun,
    poolR: 0.86,
    shadow: (0.909 * shadow) / pool,
    shadowW: (0.461 * size) / pool,
    shadowBase: 0.068 / pool,
  };

  // 1. Warm pool of sunset light on the floor and the cloth's long shadow reaching toward the viewer.
  fx.shape(hangingSunsetCloth, {
    name: 'pool', space: 'ground', pos: [0, -0.06 * k], size: [1.02 * pool * k, 0.88 * pool * k],
    color: 'primary', color2: 'accent', color3: 'secondary',
    glow: soft ? 0.22 : 0, p: { ...p, pass: 3 }, close: closeSize,
  });

  // 2. The wooden frame standing on the floor: two turned posts and a crossbar the cloth is draped over.
  const wood = {
    name: 'frame', color: 'secondary' as const, color2: 'primary' as const, color3: 'accent' as const,
    rim: 0.7, emissive: soft ? 0.14 : 0.05, count: 1, variation: 0, close: closeSize, fallback: 'none' as const,
  };
  fx.mesh({ ...wood, geometry: POST, pos: [-0.76 * fs, 0, 0], size: 1.46 * fs });
  fx.mesh({ ...wood, geometry: POST, pos: [0.76 * fs, 0, 0], size: 1.46 * fs });
  fx.mesh({ ...wood, geometry: BAR, pos: [0, 0, 1.36 * fs], size: fs });

  // 3. The low setting sun glowing behind the cloth, peeking past its edges and below the hem.
  fx.shape(hangingSunsetCloth, {
    name: 'sun', pos: [0, yc, -0.42 * fs], facing: 'upright', size: 1.26 * Q,
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.55 : 0.1, p: { ...p, pass: 0 }, close: closeSize,
  });

  // 4. The hanging cloth itself, in soft drape folds, swaying from the rod.
  fx.shape(hangingSunsetCloth, {
    name: 'cloth', pos: [0, yc, 0.055 * fs], facing: 'upright', size: Q,
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0, p: { ...p, pass: 1 }, close: closeSize,
  });

  // 5. The glowing sunset rim tracing the cloth edges and fold crests, breathing with the sway.
  fx.shape(hangingSunsetCloth, {
    name: 'rim', pos: [0, yc, 0.085 * fs], facing: 'upright', size: Q,
    color: 'core', color2: 'accent', color3: 'primary',
    glow: soft ? 0.85 : 0.12, p: { ...p, pass: 2 }, close: closeSize,
  });

  // 6. Sunlit dust motes drifting in the warm air around the cloth (max life 1 s divides PERIOD 4 s).
  fx.field({
    name: 'motes', sprite: 'mote',
    rate: motes * fx.intensity * (calm ? 0.6 : 1),
    life: [0.5, 1],
    from3d: { shape: 'box', at: [0, 0.72 * fs, 0.12 * fs], w: 1.9 * fs, h: 1.0 * fs, d: 0.7 * fs },
    dir: Math.PI / 2, spread: 0.95,
    speed: [0.03 * motion, 0.18 * motion],
    gravity: -0.18, drag: 2.2,
    flow: { strength: 0.07 * motion, scale: 0.8, scroll: 0.6 },
    size: [0.022 * k, 0.048 * k],
    sizeOver: keys([0, 0.3], [0.25, 1], [0.72, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.2, 1], [0.72, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.85 : 0.2,
    close: { size: keys([0, 1], [0.35, 0], [1, 0]) },
  });

  // 7. Warm light cast around the cloth for hosts that have scene lighting.
  fx.light({
    name: 'sun', pos: [0, 0.75 * fs, -0.12 * fs], color: 'primary', radius: 2.2 * fs,
    intensity: (u: number) => (0.45 + 0.15 * Math.sin(TAU * u + phase)) * (calm ? 0.8 : 1),
    close: { alpha: keys([0, 1], [0.08, 0.85], [0.42, 0], [1, 0]) },
  });

  fx.sound('wind', { loop: true, pitch: 0.82, volume: 0.12 });
  fx.sound('whoosh', { when: 'stop', pitch: 0.78, volume: 0.16 });
}

export default defineEffect({
  id: 'light.hanging-cloth-sunset-rim',
  title: 'Hanging cloth sunset rim',
  category: 'light',
  use: 'Place a hanging cloth on its wooden frame in front of a low sun so its edges and folds catch a glowing sunset rim while it sways.',
  find: {
    en: [
      'hanging cloth glowing sunset rim',
      'backlit hanging cloth at sunset',
      'sunset rim light on draped fabric',
      'swaying cloth with golden rim',
      'sunlit banner hanging in evening light',
    ],
    zh: ['逆光悬挂布幔的夕阳轮廓光', '夕阳下飘动的布帘', '布匹边缘落日余晖', '晚霞光边的挂布'],
  },
  events: ['ambient.dust', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.22,
  extent: 1.2,
  extentMax: 2.1,
  center: [0, 0.45],
  elemental: true,
  kind: 'strips',
  objects: ['cloth', 'frame'],
  params: {
    size: { default: 1, min: 0.78, max: 1.3, about: 'Overall size of the cloth, frame and setting sun.' },
    swing: { default: 1, min: 0.3, max: 1.6, about: 'How far the hanging cloth sways and billows in the breeze.' },
    folds: { default: 2.2, min: 1, max: 4, about: 'Number of vertical drape folds across the cloth.' },
    fray: { default: 0.4, min: 0.15, max: 0.9, about: 'Raggedness of the bottom hem and side edges.' },
    rim: { default: 1, min: 0.45, max: 1.8, about: 'Thickness and brightness of the glowing sunset rim.' },
    sun: { default: 1, min: 0.6, max: 1.45, about: 'Size of the low setting sun and its halo behind the cloth.' },
    pool: { default: 1, min: 0.55, max: 1.4, about: 'Spread of the warm light pool on the floor.' },
    shadow: { default: 0.85, min: 0.3, max: 1.2, about: 'Length of the cloth shadow cast across the floor.' },
    motes: { default: 26, min: 0, max: 52, about: 'Sunlit dust motes drifting in the air per second; 0 for none.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Whole sways of the cloth in one four-second period.' },
  },
  variants: {
    amber: {
      about: 'A fiery amber sunset with a broad low sun, deeper folds and a wide swaying hem.',
      colors: ['#ff7a2f', '#4a1535', '#ffc65c', '#fff2c4'],
      params: { sun: 1.3, rim: 1.25, swing: 1.25, folds: 2.8, motes: 30 },
    },
    twilight: {
      about: 'A cool violet-blue dusk with a narrow silver rim, a small sun and a calm cloth.',
      colors: ['#7b8cff', '#1d2348', '#c9d7ff', '#f4f6ff'],
      params: { sun: 0.7, rim: 0.6, swing: 0.5, folds: 3.2, motes: 12 },
      speed: 0.75,
    },
    windy: {
      about: 'A gusty evening that whips the frayed cloth wide and fills the air with motes.',
      colors: ['#ff9a52', '#3e1832', '#ffd08a', '#fff6dc'],
      params: { swing: 1.55, fray: 0.85, folds: 1.4, motes: 44, rim: 1.15 },
      speed: 1.2,
    },
    ember: {
      about: 'A compact ember-orange cloth with a thick blazing rim and a long floor shadow.',
      colors: ['#ff5a2e', '#2b0f1f', '#ffb86b', '#ffe9cc'],
      params: { size: 0.84, sun: 0.65, rim: 1.7, pool: 0.78, shadow: 1.15, motes: 34 },
    },
  },
  build(fx) {
    buildCloth(fx, false);
  },
  reduced(fx) {
    buildCloth(fx, true);
  },
});
