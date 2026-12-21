// A living dune golem holds its silhouette for a heartbeat, then a driving sandstorm hits it side-on: the whole
// figure bends downwind and crumbles from the windward side, its silhouette scattering as streaming sand, tumbling
// clods, curling gust ribbons and rolling dust. Plays once and leaves the stage empty.
import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { duneGolem } from '../../shapes/earth-dune-golem-blown-apart.ts';

type Params = 'golemSize' | 'windSpeed' | 'grainCount' | 'clodCount' | 'gustWidth' | 'dustAmount' | 'curl' | 'gritFall';

/** Total length in seconds: 2 s divides cleanly by the 15 fps and 12 fps stepped themes (30 and 24 drawings). */
const D = 2;

interface Band {
  /** Height of the gust stream above the ground in units, before golemSize. */
  y: number;
  /** Phase offset of the undulation. */
  phase: number;
  /** Base ribbon thickness in units. */
  thick: number;
  /** Colour gradient from tail to head along the band. */
  color: readonly Role[];
}

const BANDS: readonly Band[] = [
  { y: 2.26, phase: 0.3, thick: 0.26, color: ['secondary', 'primary', 'core'] },
  { y: 1.7, phase: 1.5, thick: 0.33, color: ['primary', 'core', 'accent'] },
  { y: 1.04, phase: 2.8, thick: 0.29, color: ['accent', 'primary', 'secondary'] },
  { y: 0.4, phase: 4.1, thick: 0.22, color: ['secondary', 'accent', 'primary'] },
];

/** Shared builder for the normal play and the calm reduced-motion one. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { golemSize, windSpeed, grainCount, clodCount, gustWidth, dustAmount, curl, gritFall } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const gs = golemSize;
  const wSpeed = windSpeed * (calm ? 0.62 : 1);
  const phase = fx.rand.next();
  const grainScale = pix ? 0.045 : flat ? 0.055 : 1;
  const bandFlat = flat ? 0.85 + 0.25 * chunk : 1;

  // ---- 1. The dune golem silhouette itself: stands, bends downwind and is eaten from the windward side.
  const golemDur = D * 0.74;
  fx.shape(duneGolem, {
    name: 'golem',
    dur: golemDur,
    pos: [0, 1.25 * gs],
    size: [1.85 * gs, 1.95 * gs],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.35 : 0,
    p: {
      lean: (u) => keys([0, 0], [0.06, 0.05], [0.24, 0.62], [0.54, 0.9], [1, 0.95])(u) * Math.min(1.25, 0.65 + 0.4 * wSpeed),
      erode: keys([0, 0], [0.14, 0.03], [0.42, 0.52], [0.74, 0.9], [0.9, 1], [1, 1]),
      phase,
      veins: 0.85,
      strata: 1,
    },
  });

  // ---- 2. Gust ribbons: curling streams of wind-driven sand swept left to right across the figure.
  const x0 = -2.15;
  const x1 = 3.95;
  for (let i = 0; i < BANDS.length; i += 1) {
    const b = BANDS[i] as Band;
    const ph = b.phase + phase * TAU;
    fx.ribbon({
      name: 'gust',
      at: 0.06 + i * 0.03,
      dur: D * 0.72,
      segments: 24,
      path: (s, u) => {
        const x = x0 + (x1 - x0) * s;
        const waveAmp = (calm ? 0.09 : 0.22) * wSpeed * (0.3 + 0.7 * s);
        const wave = Math.sin(s * 6.4 + ph + (calm ? 1.2 : 4.2) * u) * waveAmp;
        const rise = 0.24 * s * (0.6 + 0.5 * wSpeed);
        const bow = (i % 2 === 0 ? 0.16 : -0.14) * Math.sin(Math.PI * s);
        return [x, b.y * gs + wave + rise + bow];
      },
      head: (u) => ease.outCubic(clamp01(u / 0.42)),
      tail: (u) => ease.in(clamp01((u - 0.12) / 0.82)),
      width: (u) => {
        const env = Math.sin(Math.PI * clamp01(u / 0.96)) ** 0.7;
        const pulse = 0.85 + 0.15 * Math.sin((u + b.phase) * TAU * 2);
        return Math.max(0, b.thick * gustWidth * bandFlat * k * env * pulse);
      },
      taper: (s) => 0.3 + 0.7 * Math.sin(Math.PI * clamp01(s)) ** 0.7,
      color: b.color,
      alpha: flat ? 1 : 0.82,
      glow: soft ? 0.75 : 0,
    });
  }

  // ---- 3. Driving sand grains: a dense wind front streaming through and past the golem.
  fx.field({
    name: 'grains',
    sprite: 'mote',
    count: Math.round(grainCount * k * grainScale),
    emit: D * 0.34,
    life: [0.55, 1.05],
    from: { shape: 'box', w: 1.5, h: 2.8 * gs, at: [-2.15 * gs, 1.15 * gs] },
    dir: -0.03, spread: 0.34,
    speed: [3.2 * wSpeed, 6.4 * wSpeed],
    gravity: 1.15 * gritFall,
    drag: 1.15,
    size: soft ? [0.04, 0.1] : pix ? [0.075, 0.14] : [0.05, 0.11],
    sizeOver: keys([0, 0.86], [0.3, 1], [0.9, 0.75], [1, 0]),
    alphaOver: flat ? undefined : keys([0, 0.12], [0, 1], [0.72, 1], [0.94, 0]),
    color: ['primary', 'accent', 'secondary', 'core'],
    flow: { strength: 0.65 * curl * wSpeed, scale: 0.55, scroll: 1.6 },
    glow: soft ? 0.55 : 0,
  });

  // ---- 4. Grains peeling straight off the crumbling silhouette and carried downwind.
  fx.field({
    name: 'grains',
    sprite: 'mote',
    at: 0.08,
    count: Math.round(grainCount * 0.32 * k * grainScale),
    emit: D * 0.42,
    life: [0.42, 0.8],
    from: { shape: 'box', w: 1.45 * gs, h: 2.2 * gs, at: [0, 1.15 * gs] },
    dir: 0.1, spread: 0.55,
    speed: [1.4 * wSpeed, 4.4 * wSpeed],
    gravity: 1.5 * gritFall,
    drag: 1.0,
    size: soft ? [0.04, 0.1] : pix ? [0.08, 0.15] : [0.05, 0.11],
    sizeOver: keys([0, 0.84], [0.22, 1], [0.72, 0.85], [1, 0]),
    alphaOver: flat ? undefined : fade(0.1, 0.3),
    color: ['accent', 'primary', 'secondary', 'core'],
    flow: { strength: 0.5 * curl, scale: 0.5, scroll: 1.4 },
    glow: soft ? 0.45 : 0,
  });

  // ---- 5. Tumbling sand clods torn from the body and flung downwind.
  fx.sprites({
    name: 'clods',
    sprite: 'shard',
    at: 0.08,
    count: Math.round(clodCount * fx.intensity * k),
    emit: D * 0.32,
    life: [0.5, 0.95],
    from: { shape: 'box', w: 1.45 * gs, h: 2.1 * gs, at: [0, 1.15 * gs] },
    dir: 0.1, spread: 0.7,
    speed: [2.0 * wSpeed, 5.2 * wSpeed],
    gravity: 1.9 * gritFall,
    drag: 1.05,
    size: [0.07 * gs, 0.17 * gs],
    aspect: [1.1, 1.75],
    rot: [0, TAU],
    spin: calm ? [-2, 2] : [-7, 7],
    sizeOver: keys([0, 0.78], [0.22, 1], [0.74, 0.82], [1, 0]),
    alphaOver: flat ? undefined : fade(0.08, 0.32),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: soft ? 0.3 : 0,
  });

  // ---- 6. Rolling dust clouds carried across the figure.
  fx.sprites({
    name: 'dust',
    sprite: 'puff',
    at: 0.04,
    count: Math.round(dustAmount * 22 * fx.intensity),
    emit: D * 0.4,
    life: [0.55, 0.95],
    from: { shape: 'box', w: 1.6 * gs, h: 2.4 * gs, at: [-1.35 * gs, 1.1 * gs] },
    dir: 0.02, spread: 0.55,
    speed: [1.6 * wSpeed, 3.8 * wSpeed],
    gravity: -0.35,
    drag: 1.25,
    size: soft ? [0.42, 0.8] : pix ? [0.18, 0.3] : [0.24, 0.42],
    aspect: [1.45, 2.2],
    rot: 0,
    sizeOver: keys([0, 0.2], [0.16, 1], [0.66, 1.12], [0.93, 0], [1, 0]),
    alphaOver: flat ? undefined : fade(0.14, 0.36),
    color: ['secondary', 'primary', 'accent'],
    glow: soft ? 0.35 : 0,
    wobble: calm ? undefined : { amp: 0.09, freq: 1.5 },
  });

  // ---- Camera feel and dry sandstorm sound.
  fx.feel({ at: 0.14, shake: calm ? 0.08 : 0.32, zoom: calm ? 0 : 0.035 });
  fx.feel({ at: 0.52, shake: calm ? 0.04 : 0.14 });
  fx.sound('wind', { at: 0.02, pitch: 0.72, volume: 0.55 });
  fx.sound('sweep', { at: 0.1, pitch: 0.8, volume: 0.32 });
  fx.sound('whoosh', { at: 0.2, pitch: 0.78, volume: 0.52 });
  fx.sound('hiss', { at: 0.3, pitch: 0.85, volume: 0.28 });
}

export default defineEffect({
  id: 'earth.dune-golem-blown-apart',
  title: 'Dune golem blown apart',
  category: 'earth',
  kind: 'grains',
  objects: ['golem'],
  use: 'Play when a sandstorm or hard wind gust hits a living dune golem, scattering its whole silhouette downwind in streaming sand, clods and dust.',
  find: {
    en: ['dune golem blown apart', 'sandstorm golem', 'sand golem dissolve', 'wind scatters golem', 'dune construct crumble', 'sand figure blows away', 'sandstorm erosion', 'desert storm golem'],
    zh: ['沙尘暴吹散沙傀儡', '沙魔像被风吹散', '风蚀沙人', '沙像被吹散', '沙尘暴', '沙傀儡崩塌'],
  },
  events: ['death.enemy', 'death.boss', 'break.stone'],
  timing: 'once',
  duration: D,
  extent: 4,
  extentMax: 5.4,
  center: [1.15, 1.25],
  elemental: true,
  params: {
    golemSize: {
      default: 1, min: 0.75, max: 1.35,
      about: 'Height and breadth of the standing dune golem silhouette in units.',
    },
    windSpeed: {
      default: 1, min: 0.65, max: 1.6,
      about: 'Force of the driving sandstorm: how fast the grains, clods and gust ribbons sweep downwind.',
    },
    grainCount: {
      default: 2600, min: 800, max: 5200,
      about: 'Number of streaming sand grains in the wind front and peeling off the golem.',
    },
    clodCount: {
      default: 28, min: 8, max: 56,
      about: 'Number of sand clods torn from the golem body and flung downwind.',
    },
    gustWidth: {
      default: 1, min: 0.45, max: 1.7,
      about: 'Thickness of the curling gust ribbons sweeping across the figure.',
    },
    dustAmount: {
      default: 1, min: 0.4, max: 2,
      about: 'Density of the rolling dust clouds carried along with the storm.',
    },
    curl: {
      default: 0.7, min: 0.15, max: 1.5,
      about: 'How much the blown sand curls and eddies on its way downwind.',
    },
    gritFall: {
      default: 1, min: 0.3, max: 2,
      about: 'How heavily the blown grains and clods sag downward as they travel.',
    },
  },
  variants: {
    mini: {
      about: 'A small sand figure torn apart by a quick narrow gust: fewer grains and clods at a much smaller scale.',
      params: { golemSize: 0.78, windSpeed: 0.9, grainCount: 1500, clodCount: 12, gustWidth: 0.6, dustAmount: 0.6 },
      scale: 0.8,
    },
    tempest: {
      about: 'A full desert tempest: a towering golem blown into a wide dense flood of sand, thick gust streams and many clods.',
      params: { golemSize: 1.22, windSpeed: 1.45, grainCount: 4600, clodCount: 48, gustWidth: 1.55, dustAmount: 1.7, curl: 1.15 },
      scale: 1.15,
    },
    crimsonDunes: {
      about: 'Red desert sandstone: a crimson and amber storm with a faster, sharper gust.',
      colors: ['#ff5a3c', '#8a1f1f', '#ffd27a'],
      params: { windSpeed: 1.25, gustWidth: 1.25, clodCount: 34 },
      speed: 1.15,
    },
    softBreeze: {
      about: 'A slow gentle wind only: the golem crumbles into a soft dust cloud with no flying clods.',
      parts: { clods: { off: true } },
      params: { windSpeed: 0.7, grainCount: 2200, dustAmount: 1.5, curl: 0.4 },
      speed: 0.85,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
