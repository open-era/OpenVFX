import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

type Params =
  | 'figureSize'
  | 'shift'
  | 'armReach'
  | 'poolSize'
  | 'drips'
  | 'dripSize'
  | 'glints'
  | 'luminance';

/** Total play duration in seconds. */
const DURATION = 2.6;

/** Standing water figure turned about its vertical axis: flared pool base, waist, shoulders, neck, head and crest. */
const BODY_PROFILE: readonly (readonly [number, number])[] = [
  [0.38, 0], [0.34, 0.12], [0.24, 0.3], [0.17, 0.52], [0.2, 0.72],
  [0.27, 0.92], [0.31, 1.03], [0.25, 1.13], [0.12, 1.22], [0.15, 1.31],
  [0.195, 1.43], [0.17, 1.55], [0.09, 1.63], [0, 1.69],
];

/**
 * Shared builder for normal and reduced-motion plays: one water figure standing in a glowing
 * ground pool, its liquid body, arms and streamers shifting while drops of light drip off it.
 * `calm` keeps every part and the same beat but almost stops the swaying, twisting and rising.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { figureSize, shift, armReach, poolSize, drips, dripSize, glints, luminance } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = figureSize * k;
  const P = poolSize * k;
  const motion = calm ? 0.3 : 1;
  const sway = shift * motion;
  const swing = calm ? 0.32 : 1;

  const growEnv = keys([0, 0], [0.08, 0.58], [0.27, 1], [0.8, 1], [0.94, 0.42], [1, 0]);
  const flareEnv = keys([0, 0.4], [0.26, 1], [0.82, 0.8], [0.96, 0.2], [1, 0]);
  const dissolve = keys([0, 0], [0.74, 0], [0.86, 0.34], [0.95, 1], [1, 1]);
  const dropFade = keys([0, 0], [0.08, 1], [0.62, 0.86], [0.86, 0.24], [0.95, 0], [1, 0]);
  const dropSizeOver = keys([0, 0.55], [0.1, 1], [0.68, 0.86], [0.92, 0.5], [1, 0]);
  const armEnv = keys([0, 0], [0.12, 0.55], [0.3, 1], [0.8, 1], [0.94, 0.16], [1, 0]);
  const streamEnv = keys([0, 0], [0.14, 1], [0.86, 0.86], [0.98, 0], [1, 0]);
  const haloEnv = keys([0, 0.55], [0.24, 1], [0.78, 0.94], [1, 0.12]);
  const poolGrow = keys([0, 0.12], [0.14, 0.78], [0.84, 0.8], [0.97, 0.16], [1, 0]);
  const poolAlpha = keys([0, 0], [0.08, 1], [0.86, 0.92], [0.97, 0], [1, 0]);

  // ---- 1. Soft halo and a point light behind the figure so the water lifts off the floor.
  fx.shape(glow, {
    name: 'glow',
    at: 0.16,
    dur: DURATION - 0.28,
    pos: [0, 0.95 * S, -0.16 * S],
    size: [(u) => 0.98 * S * haloEnv(u), (u) => 1.2 * S * haloEnv(u)],
    color: 'secondary',
    color2: 'accent',
    glow: 0.8,
    alpha: keys([0, 0], [0.2, 0.34 * luminance], [0.72, 0.28 * luminance], [0.94, 0], [1, 0]),
    p: { radius: 0.96, power: 1.8 },
  });
  fx.light({
    name: 'glow',
    at: 0.12,
    dur: DURATION - 0.22,
    pos: [0, 0.9 * S, 0.42],
    color: 'accent',
    intensity: keys([0, 0], [0.24, 0.75 * luminance], [0.74, 0.55 * luminance], [0.94, 0], [1, 0]),
    radius: 2.1 * S,
  });

  // ---- 2. The glowing pool on the floor (ground space): the figure stands in it.
  const poolR = 1.12 * P;
  fx.shape(disc, {
    name: 'pool',
    space: 'ground',
    dur: DURATION,
    pos: [0, 0.02],
    size: [poolR, poolR],
    color: 'secondary',
    color2: 'accent',
    glow: 0.3,
    alpha: poolAlpha,
    p: { radius: poolGrow, hole: -0.1, bloom: 0.4 },
  });
  fx.shape(ring, {
    name: 'pool',
    space: 'ground',
    dur: DURATION,
    pos: [0, 0.02],
    size: [poolR * 1.02, poolR * 1.02],
    color: 'core',
    color2: 'primary',
    glow: 0.75,
    alpha: keys([0, 0], [0.1, 0.9], [0.84, 0.85], [0.97, 0], [1, 0]),
    p: {
      radius: (u) => 0.8 * keys([0, 0.12], [0.14, 0.9], [0.84, 0.96], [0.97, 0.24], [1, 0.1])(u),
      width: (u) => 0.06 * keys([0, 0.4], [0.14, 1], [0.84, 0.8], [0.97, 0.1], [1, 0])(u),
    },
  });

  // ---- 3. Contact ripples on the floor where dripping light lands in the pool.
  const rippleSpots: Array<{ x: number; y: number; at: number; dur: number }> = [
    { x: 0.32, y: 0.14, at: 0.52, dur: 0.82 },
    { x: -0.34, y: 0.1, at: 1.0, dur: 0.82 },
    { x: 0.06, y: -0.3, at: 1.48, dur: 0.82 },
  ];
  for (const rp of rippleSpots) {
    fx.shape(ring, {
      name: 'ripples',
      space: 'ground',
      at: rp.at,
      dur: rp.dur,
      pos: [rp.x * P * 0.85, rp.y * P * 0.85 + 0.02],
      size: [0.66 * P, 0.66 * P],
      color: 'core',
      color2: 'primary',
      glow: 0.85,
      alpha: keys([0, 0], [0.08, 1], [0.86, 1], [1, 0]),
      p: {
        radius: (u) => 0.08 + 0.8 * ease.outCubic(u),
        width: (u) => 0.12 * Math.max(0, 1 - u) ** 0.8,
      },
    });
  }

  // ---- 4. The water figure: turned body, crown of lifted droplets, two water arms (one forward, one behind)
  //         and two streamers spiralling round it. All authored in world space, feet in the pool at the origin.
  const bodyPulse = (u: number) => 1 + 0.1 * shift * motion * Math.sin(u * Math.PI * 4.5)
    + 0.035 * shift * motion * (0.5 - 0.5 * Math.cos(u * Math.PI * 9));
  const bodyErode = (u: number) => Math.min(1, 0.03 + 0.06 * shift * (0.5 + 0.5 * Math.sin(u * 16 + 0.4)) + dissolve(u));
  const lean = (u: number) => sway * keys([0, 0.3], [0.26, 1], [0.82, 0.7], [1, 0.2])(u);

  fx.mesh({
    name: 'figure',
    geometry: { kind: 'lathe', profile: BODY_PROFILE, segments: 14 },
    size: (u) => S * growEnv(u) * bodyPulse(u),
    pos: (u): Vec3 => [0.08 * lean(u) * Math.sin(u * Math.PI * 3.2) * S, -0.07 * lean(u) * Math.cos(u * Math.PI * 2.6) * S, 0],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.65,
    emissive: 0.3 + 0.18 * luminance,
    erode: bodyErode,
    fallback: 'none',
  });

  const crestEnv = keys([0, 0.04], [0.26, 1], [0.82, 1], [0.96, 0], [1, 0]);
  fx.mesh({
    name: 'figure',
    geometry: 'spikes',
    count: 5,
    variation: 0.45,
    radius: (u) => S * (0.095 + 0.045 * sway * Math.sin(u * Math.PI * 4)),
    size: (u) => S * 0.36 * crestEnv(u) * (0.72 + 0.28 * sway * (0.5 + 0.5 * Math.sin(u * Math.PI * 7 + 1))),
    pos: (u): Vec3 => [0.03 * sway * Math.sin(u * Math.PI * 3.4) * S, -0.03 * S, 1.42 * S + 0.07 * sway * Math.sin(u * Math.PI * 4.2) * S],
    tilt: (u) => 0.18 + 0.1 * sway * Math.sin(u * Math.PI * 3),
    spin: calm ? 0.1 : 0.5 * shift,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    rim: 0.8,
    emissive: 0.38 + 0.15 * luminance,
    erode: dissolve,
    fallback: {
      shape: ring,
      spec: {
        size: (u) => S * 0.32 * crestEnv(u),
        color: 'accent',
        color2: 'core',
        glow: 0.7,
        alpha: keys([0, 0], [0.08, 1], [0.8, 0.8], [0.96, 0], [1, 0]),
        p: { radius: 0.62, width: 0.24 },
      },
    },
  });

  for (const side of [-1, 1]) {
    const handZ = side > 0 ? 0.3 : -0.28;
    fx.ribbon({
      name: 'figure',
      at: 0.1,
      dur: DURATION - 0.16,
      segments: 14,
      path: (s, u): Vec3 => {
        const swingX = Math.sin(u * Math.PI * 2.6 + side * 0.6 + s * 3.1) * 0.15 * sway * s;
        const swingY = Math.sin(u * Math.PI * 3.2 + side * 1.1 + s * 2.4) * 0.16 * sway * s;
        const swingZ = Math.cos(u * Math.PI * 3 + s * 2.2 + side) * 0.13 * sway * s;
        const x = side * (0.24 + (0.2 + 0.3 * armReach) * Math.pow(s, 1.15)) * S + swingX * S;
        const y = S * (1.01 - 0.42 * Math.pow(s, 1.35)) + swingY * S;
        const z = handZ * S * (0.35 + 0.65 * s) + swingZ * S;
        return [x, y, z];
      },
      head: keys([0, 0], [0.2, 1], [0.84, 1], [0.97, 0.25], [1, 0]),
      tail: keys([0, 0], [0.84, 0], [0.97, 0.8], [1, 1]),
      width: (u) => 0.145 * S * armEnv(u) * (0.9 + 0.1 * Math.sin(u * Math.PI * 5 + side)),
      taper: (s) => 0.95 - 0.45 * Math.min(1, Math.max(0, s)),
      color: ['secondary', 'primary', 'accent'],
      alpha: keys([0, 0], [0.08, 1], [0.9, 1], [0.97, 0], [1, 0]),
      glow: 0.65,
    });
  }

  for (const side of [-1, 1]) {
    const dir = side > 0 ? 1 : -1;
    const phase = side > 0 ? 0 : Math.PI;
    fx.ribbon({
      name: 'figure',
      at: 0.16,
      dur: DURATION - 0.22,
      segments: 18,
      path: (s, u): Vec3 => {
        const ang = u * Math.PI * 2 * swing * dir + phase + s * Math.PI * 2.1 * dir
          + 0.3 * sway * Math.sin(u * Math.PI * 3 + s * 4);
        const rad = S * (0.3 + 0.24 * s) * (0.86 + 0.14 * Math.sin(u * Math.PI * 4 + side));
        const x = Math.cos(ang) * rad * (0.92 + 0.08 * armReach);
        const z = Math.sin(ang) * rad;
        const y = S * (0.08 + 0.86 * s) + S * 0.05 * sway * Math.sin(u * Math.PI * 4.5 + s * 5 + phase);
        return [x, y, z];
      },
      head: keys([0, 0], [0.22, 1], [0.86, 1], [0.99, 1]),
      tail: keys([0, 0], [0.72, 0], [0.93, 0.82], [0.995, 1]),
      width: (u) => 0.095 * S * streamEnv(u),
      taper: (s) => 0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, Math.max(0, s))),
      color: side > 0 ? ['primary', 'accent', 'core'] : ['core', 'accent', 'primary'],
      alpha: keys([0, 0], [0.1, 0.9], [0.88, 0.85], [0.98, 0], [1, 0]),
      glow: 0.7,
    });
  }

  // ---- 5. Dripping light: glowing drops form across the figure and fall into the pool.
  const fall = 0.58 * Math.sqrt(Math.max(0.6, S));
  fx.field({
    name: 'drips',
    sprite: 'spark',
    at: 0.2,
    dur: 1.4,
    rate: drips * fx.intensity,
    life: [fall * 0.56, fall],
    from3d: { shape: 'box', w: 1.5 * S, h: 1.12 * S, d: 0.8 * S, at: [0, 1.16 * S, 0.05 * S] },
    dir: -Math.PI / 2,
    spread: 0.5,
    speed: [0.05, 0.2],
    gravity: 3.2,
    drag: 0.1,
    size: [0.72 * dripSize, dripSize],
    sizeOver: dropSizeOver,
    aspect: [1.8, 2.6],
    alphaOver: dropFade,
    color: ['core', 'accent', 'secondary'],
    glow: 1,
  });

  // ---- 6. Rising light flecks lifted off the water and pool.
  fx.sprites({
    name: 'glints',
    sprite: 'mote',
    at: 0.3,
    emit: 1.08,
    count: glints * fx.intensity,
    life: [0.58, 1.0],
    from: { shape: 'box', w: 0.86 * S, h: 1.0 * S, at: [0, 1.02 * S] },
    flight: { from3d: { shape: 'sphere', at: [0, 1.05 * S, 0.04 * S], r: 0.56 * S }, tilt: 0.25, dragZ: 0.85, flowZ: 0.16 },
    dir: Math.PI / 2,
    spread: 1.35,
    speed: [0.14, 0.5],
    gravity: -0.5,
    drag: 0.8,
    wobble: calm ? undefined : { amp: 0.05, freq: 2.2 },
    size: [0.032 * k, 0.075 * k],
    sizeOver: keys([0, 0.4], [0.18, 1], [0.76, 0.82], [1, 0]),
    alphaOver: fade(0.16, 0.42),
    color: ['core', 'primary', 'secondary'],
    glow: 0.95,
  });

  fx.sound('rise', { at: 0.08, volume: 0.42, pitch: 0.86 });
  fx.sound('splash', { at: 0.18, volume: 0.32, pitch: 1.08 });
  fx.sound('drip', { at: 0.62, volume: 0.28, pitch: 1.12 });
  fx.sound('drip', { at: 1.24, volume: 0.24, pitch: 0.94 });
  fx.sound('bubble', { at: 1.82, volume: 0.2, pitch: 0.82 });
  if (!calm) fx.feel({ at: 0.26, shake: 0.08, zoom: 0.015 });
}

export default defineEffect({
  id: 'water.shifting-figure-drip-light',
  title: 'Shifting water figure dripping light',
  category: 'water',
  kind: 'liquid',
  objects: ['figure'],
  use: 'Place on a spot on the floor when a standing water spirit rises from a glowing pool, shifts its liquid body and drips drops of light.',
  find: {
    en: ['shifting water figure', 'water spirit', 'dripping light', 'glowing water figure', 'liquid apparition', 'water elemental', 'drops of light'],
    zh: ['变幻水形', '水灵现身', '滴光', '发光水人', '水元素'],
  },
  events: ['spawn', 'spawn.enemy', 'water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 2.2,
  center: [0, 0.72],
  elemental: true,
  params: {
    figureSize: {
      default: 1,
      min: 0.75,
      max: 1.3,
      about: 'Overall scale of the standing water figure, its arms, streamers and crest.',
    },
    shift: {
      default: 1,
      min: 0.35,
      max: 1.6,
      about: 'How much the liquid body, arms and streamers morph, turn and sway as they stand.',
    },
    armReach: {
      default: 1,
      min: 0.6,
      max: 1.4,
      about: 'How far the two water arms reach out from the shoulders, in figure scales.',
    },
    poolSize: {
      default: 1,
      min: 0.65,
      max: 1.35,
      about: 'Radius of the glowing pool on the floor and of the contact ripples.',
    },
    drips: {
      default: 30,
      min: 10,
      max: 48,
      about: 'Light drops that form on the figure and drip down per second.',
    },
    dripSize: {
      default: 0.09,
      min: 0.06,
      max: 0.12,
      about: 'Half-width of each falling drop of light in units.',
    },
    glints: {
      default: 12,
      min: 4,
      max: 24,
      about: 'Rising light flecks lifted off the water and pool during the play.',
    },
    luminance: {
      default: 1,
      min: 0.45,
      max: 1.7,
      about: 'Brightness of the halo, pool light and point light around the figure.',
    },
  },
  variants: {
    tideColossus: {
      about: 'A tall, broad water giant with long arms and a heavy shower of light drops.',
      params: { figureSize: 1.28, armReach: 1.35, poolSize: 1.28, drips: 42, glints: 20, dripSize: 0.09 },
    },
    stillSpring: {
      about: 'A calm, nearly motionless water figure that barely sways while light drips quietly from its hands.',
      speed: 0.8,
      params: { shift: 0.35, armReach: 0.75, drips: 10, glints: 5, luminance: 0.75 },
    },
    wildSurge: {
      about: 'A fast, twisting tide spirit that whips its arms and flings bright drops everywhere.',
      colors: ['#35f2e0', '#0f5b7a', '#fff7c2'],
      speed: 1.2,
      params: { shift: 1.6, armReach: 1.4, figureSize: 1.08, poolSize: 1.2, drips: 44, glints: 24, luminance: 1.35 },
    },
    violetWell: {
      about: 'A small violet pool spirit with a dim halo and only a few drifting flecks.',
      colors: ['#b07bff', '#3a1d6e', '#f4e6ff'],
      params: { figureSize: 0.78, armReach: 0.65, poolSize: 0.7, drips: 12, glints: 5, luminance: 0.8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
