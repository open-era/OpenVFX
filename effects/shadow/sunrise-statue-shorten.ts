import { clamp01, defineEffect, ease, fade, type Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { castFigure, riseSun, sunPatch } from '../../shapes/sunrise-statue-shorten.ts';

type Key = 'length' | 'shortest' | 'pace' | 'slant' | 'sun' | 'shade' | 'pool' | 'motes';

/** Whole play, in seconds. */
const DURATION = 4;
/** Half-height of the cast-shadow quad, matching the shape's lateral scale with a margin. */
const SHADOW_HALF_W = 0.83;
/** Half-length of the cast-shadow quad as a share of the shadow length, leaving margins at both ends. */
const SHADOW_HALF_FRAC = 0.54;
/** The sun quad is this many times its disc radius, leaving room for the rim. */
const SUN_QUAD = 1.75;

// Solid statue pieces in effect units (right, away, height). Square plinth steps, a turned robe with a head,
// a raised arm and a staff planted on the ground beside it, topped with an orb.
const PLINTH_BASE = {
  kind: 'extrude',
  outline: [[-0.46, 0], [0.46, 0], [0.46, 0.14], [-0.46, 0.14]],
  depth: 0.92,
  bevel: 0.03,
} as const;
const PLINTH_STEP = {
  kind: 'extrude',
  outline: [[-0.36, 0.14], [0.36, 0.14], [0.36, 0.34], [-0.36, 0.34]],
  depth: 0.72,
  bevel: 0.025,
} as const;
const ROBE = {
  kind: 'lathe',
  segments: 20,
  profile: [
    [0.30, 0.0], [0.35, 0.05], [0.30, 0.20], [0.255, 0.42], [0.275, 0.62], [0.32, 0.80],
    [0.335, 0.90], [0.30, 0.98], [0.19, 1.03], [0.105, 1.08], [0.14, 1.16], [0.155, 1.32],
    [0.125, 1.45], [0.06, 1.51], [0.0, 1.53],
  ],
} as const;
const ARM = {
  kind: 'extrude',
  outline: [[0.14, 1.15], [0.53, 1.68], [0.62, 1.74], [0.68, 1.68], [0.64, 1.59], [0.26, 1.08], [0.19, 1.05]],
  depth: 0.11,
  bevel: 0.02,
} as const;
const STAFF = {
  kind: 'lathe',
  segments: 14,
  profile: [
    [0.034, 0.0], [0.034, 1.55], [0.048, 1.59], [0.085, 1.63], [0.10, 1.69], [0.092, 1.75],
    [0.06, 1.79], [0.0, 1.81],
  ],
} as const;

function build(fx: Fx<Key>) {
  const { length, shortest, pace, slant, sun, shade, pool, motes } = fx.p as Record<Key, number>;
  const soft = fx.look.edge > 0.2;
  const seed = fx.rand.range(0, 1);
  const dirX = Math.cos(slant);
  const dirY = Math.sin(slant);
  const reShadow = fx.recoloured('shadow');
  const reSun = fx.recoloured('sun');

  // The play opens and closes by drawing the statue out of the light, so every part is tied to one envelope.
  const appear = (u: number) => ease.out(clamp01(u / 0.08));
  const close = (u: number) => ease.smooth(clamp01((0.985 - u) / 0.15));
  const env = (u: number) => appear(u) * close(u);
  // How far the sun has climbed and the shadow has drawn back, 0..1.
  const climb = (u: number) => ease.smooth(clamp01((u - 0.04) / pace));
  const shadowLen = (u: number) => length * (1 - (1 - shortest) * climb(u)) * env(u);

  // ---- 1. The rising sun low at the left, behind the statue's shoulder in the floor view ----
  fx.shape(riseSun, {
    name: 'sun',
    dur: DURATION,
    pos: u => [
      -0.95 * Math.cos(slant) * (1 - 0.06 * climb(u)),
      (0.40 + 1.02 * climb(u)) * (0.88 + 0.12 * env(u)),
      0.9 * Math.sin(slant),
    ] as const,
    size: u => SUN_QUAD * sun * (0.88 + 0.16 * climb(u)) * env(u),
    color: reSun ? 'primary' : 'gold',
    color2: reSun ? 'accent' : 'primary',
    color3: 'core',
    glow: soft ? 0.6 : 0.12,
    p: { radius: 1 / SUN_QUAD, side: slant * 0.8 },
  });

  // A warm light the sunrise throws over the statue as it climbs.
  fx.light({
    name: 'sun',
    dur: DURATION,
    color: 'accent',
    radius: 2.6,
    pos: [-0.4, 0.9 * env(0.4) + 0.05],
    intensity: u => 0.35 + 0.55 * climb(u) * env(u),
  });

  // ---- 2. A raking pool of sunrise light across the floor around the statue ----
  fx.shape(sunPatch, {
    name: 'sun',
    space: 'ground',
    dur: DURATION,
    pos: [0.16, 0.03] as const,
    rot: slant,
    size: [u => pool * 1.3 * env(u), u => pool * 0.95 * env(u)] as const,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    alpha: 0.82,
    glow: soft ? 0.3 : 0.04,
    p: { seed, streak: 1 },
  });

  // ---- 3. The statue's long cast shadow on the floor, shortening back to the plinth ----
  fx.shape(castFigure, {
    name: 'shadow',
    space: 'ground',
    dur: DURATION,
    pos: u => {
      const len = shadowLen(u);
      return [0.5 * len * dirX, 0.5 * len * dirY] as const;
    },
    rot: slant,
    size: [u => SHADOW_HALF_FRAC * shadowLen(u), SHADOW_HALF_W] as const,
    color: reShadow ? 'secondary' : 'dark',
    color2: reShadow ? 'accent' : 'dark',
    alpha: shade,
    glow: 0,
    p: { grain: seed },
  });

  // Contact shade under the plinth, so the statue stands on the floor at every moment.
  fx.shape(disc, {
    name: 'shadow',
    space: 'ground',
    dur: DURATION,
    pos: [0, 0] as const,
    rot: slant,
    size: [u => 0.6 * env(u), u => 0.44 * env(u)] as const,
    color: reShadow ? 'secondary' : 'dark',
    color2: reShadow ? 'accent' : 'dark',
    alpha: soft ? 0.62 : 1,
    glow: 0,
    p: { radius: 0.88, hole: -0.1, bloom: 0 },
  });

  // ---- 4. The standing statue, built in space from solid pieces and drawn as their front silhouette in 2D ----
  const stone = { color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.12 } as const;
  const erode = (u: number) => 1 - env(u);
  fx.mesh({ name: 'statue', geometry: PLINTH_BASE, dur: DURATION, pos: [0, 0, 0], size: 1, erode, ...stone, fallback: 'none' });
  fx.mesh({ name: 'statue', geometry: PLINTH_STEP, dur: DURATION, pos: [0, 0, 0], size: 1, erode, ...stone, fallback: 'none' });
  fx.mesh({ name: 'statue', geometry: ROBE, dur: DURATION, pos: [0, 0, 0.34], size: 1, erode, ...stone, fallback: 'none' });
  fx.mesh({ name: 'statue', geometry: ARM, dur: DURATION, pos: [0, 0, 0], size: 1, erode, ...stone, fallback: 'none' });
  fx.mesh({ name: 'statue', geometry: STAFF, dur: DURATION, pos: [0.58, 0, 0], size: 1, erode, ...stone, fallback: 'none' });

  // ---- 5. Warm dust motes drifting in the morning air around the statue ----
  fx.field({
    name: 'motes',
    sprite: 'mote',
    count: motes * fx.intensity,
    emit: 2.2,
    life: [1.2, 2.4],
    from3d: { shape: 'box', at: [0, 1.0, 0], w: 2.2, h: 2.0, d: 1.4 },
    speed: [0.05, 0.22],
    gravity: -0.18,
    drag: 0.65,
    size: [0.034, 0.07],
    sizeOver: u => 1 - 0.45 * u,
    alphaOver: fade(0.14, 0.38),
    color: ['core', 'accent', 'primary'],
    glow: 0.8,
    flow: { strength: 0.18, scale: 0.6, scroll: 0.45, z: 0.2 },
  });

  fx.sound('rise', { at: DURATION * 0.06, volume: 0.2, pitch: 0.8 });
}

export default defineEffect({
  id: 'shadow.sunrise-statue-shorten',
  title: 'Statue shadow shortening at sunrise',
  category: 'shadow',
  use: 'Place on a statue or monument at the centre of a lit floor as the low sunrise climbs past it and its long cast shadow draws back to the plinth.',
  find: {
    en: [
      'statue shadow shortening at sunrise',
      'statue long shadow receding at dawn',
      'morning sun retracting a monument shadow',
      'low sun rising past a robed statue',
      'cast shadow withdrawing to a plinth at daybreak',
    ],
    zh: ['雕像长影随日出缩短', '日出时雕像影子收短', '清晨阳光下的石像长影', '黎明影子退回基座'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 2.9,
  kind: 'shadow',
  objects: ['statue'],
  params: {
    length: { default: 2.2, min: 1.05, max: 2.55, about: 'Length of the cast shadow when the sun first clears the horizon.' },
    shortest: { default: 0.2, min: 0.12, max: 0.5, about: 'Share of its first length the shadow shortens to by full morning.' },
    pace: { default: 0.66, min: 0.35, max: 0.9, about: 'Fraction of the play spent climbing and drawing the shadow in.' },
    slant: { default: 0.16, min: -0.45, max: 0.45, about: 'Sideways angle of the cast shadow and the sun beside the statue.' },
    sun: { default: 0.28, min: 0.17, max: 0.4, about: 'Radius of the rising sun disc.' },
    shade: { default: 0.85, min: 0.45, max: 1, about: 'Darkness of the cast shadow: 0.45 a pale shade, 1 solid.' },
    pool: { default: 0.92, min: 0.55, max: 1.25, about: 'Size of the warm sunrise light pooling on the floor.' },
    motes: { default: 26, min: 8, max: 48, about: 'How many warm dust motes drift in the morning air around the statue.' },
  },
  variants: {
    crimsonDawn: {
      about: 'A huge red-orange sun rises fast and reels a long dark shadow back to the plinth.',
      colors: ['#ff7a45', '#4a2438', '#ffd166', '#fff2d6'],
      params: { length: 2.45, shortest: 0.16, sun: 0.38, slant: -0.33, pace: 0.52, pool: 1.1 },
      speed: 1.12,
    },
    clearMorning: {
      about: 'A small pale sun rises high over a crisp short shadow on a cool bright morning.',
      colors: ['#8fc4ff', '#33476e', '#ffe9a6', '#fffceb'],
      params: { length: 1.3, shortest: 0.34, sun: 0.2, slant: 0.34, pace: 0.8, motes: 12, pool: 0.72 },
      speed: 0.88,
    },
    dustHaze: {
      about: 'Warm amber dust thickens the sunrise air while a soft long shadow sinks slowly back over a broad pool of light.',
      colors: ['#e9b46c', '#4c3a44', '#ffe5ad', '#fff8e2'],
      params: { motes: 46, pool: 1.24, pace: 0.88, shade: 0.62, length: 2.2, sun: 0.33, slant: -0.18 },
      speed: 0.78,
    },
    bareStone: {
      about: 'No drifting motes: a bare marble statue and a hard-edged shadow draw in under a tiny rising sun.',
      parts: { motes: { off: true } },
      params: { shade: 1, length: 2.05, shortest: 0.2, sun: 0.22, slant: 0.08, pace: 0.6, pool: 0.7 },
      speed: 1.05,
    },
  },
  build,
  reduced: build,
});
