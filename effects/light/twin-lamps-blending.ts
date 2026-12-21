import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  blendMist,
  blendPool,
  lampHalo,
  lampHead,
  lampPillar,
  lampPool,
} from '../../shapes/twin-lamps-blending.ts';

type Params =
  | 'span'
  | 'height'
  | 'halo'
  | 'pool'
  | 'blend'
  | 'dim'
  | 'flicker'
  | 'haze'
  | 'motes';

// 2 s: a whole number of drawings at 15 fps (toon) and 12 fps (pixel).
const PERIOD = 2;
const RELEASE = 0.6;

/** Closing curves: 1 at the stop, shrinking cleanly to nothing inside the release. */
function closeBy(span: number): (e: number) => number {
  return (e: number) => (e > span ? 0 : 1 - ease.in(e / span));
}
const closeStand = closeBy(0.5);
const closeParticle = { size: keys([0, 1], [0.42, 0]) };

/** Builds the normal and reduced-motion (`calm`) plays from the same layers. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, height, halo, pool, blend, dim, flicker, haze, motes } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  // Seeded per-play variation: blink phase, flicker phase, slight stance offsets.
  const phase = fx.rand.range(0, TAU);
  const flkA = fx.rand.range(0, TAU);
  const flkB = fx.rand.range(0, TAU);
  const jitL = fx.rand.range(-0.04, 0.04) * span;
  const jitR = fx.rand.range(-0.04, 0.04) * span;
  const hjitL = fx.rand.range(-0.025, 0.025) * height;
  const hjitR = fx.rand.range(-0.025, 0.025) * height;
  const calmDim = calm ? dim * 0.7 : dim;
  const motion = calm ? 0.55 : 1;

  // Blink pulse in 0..1: the right lamp runs half a period behind the left, so one hands over to the other.
  const pulse = (u: number, side: number): number => {
    const raw = 0.5 + 0.5 * Math.cos(TAU * u + phase + (side === 0 ? 0 : Math.PI));
    return raw * raw * (3 - 2 * raw);
  };
  const lit = (u: number, side: number): number => {
    const base = 1 - calmDim * (1 - pulse(u, side));
    if (calm) return clamp01(base);
    const ph = flkA + side * 1.9;
    const f = 1 + flicker * (0.075 * Math.sin(TAU * 4 * u + ph) + 0.045 * Math.sin(TAU * 7 * u + ph * 1.7 + flkB));
    return clamp01(base * f);
  };
  // Blending peaks at the handover, when both lamps are equally lit and their light meets in the middle.
  const hand = (u: number): number => {
    const wl = pulse(u, 0);
    return 4 * wl * (1 - wl);
  };

  const H = height * k;
  const spanX = span * k;
  const xL = -(spanX + jitL);
  const xR = spanX + jitR;
  const headY0 = H * 1.15;
  const headY = [headY0 + hjitL * k, headY0 + hjitR * k] as const;
  const headHW = 0.30 * H;
  const headHH = 0.26 * H;
  const haloR = halo * 0.95 * k;
  const poolW = pool * 1.28 * k;
  const poolH = poolW * 0.52;
  const blendW = spanX * (0.62 + 0.48 * blend);
  const blendH = blendW * 0.55;
  const hazeY = headY0 * 0.62;
  const hazeHW = Math.max(spanX * 0.98 * (0.55 + 0.45 * blend) * (0.72 + 0.28 * haze), 0.45 * k);
  const hazeHH = Math.max(headY0 * 0.56, 0.55 * k);
  const glow = soft ? 0.95 : 0;
  const pixGlow = soft ? 1 : 0;

  // ---- 1. Ground light pools under each lamp (space: 'ground') and the blend where they overlap
  for (const side of [0, 1] as const) {
    const x = side === 0 ? xL : xR;
    const lampRole = side === 0 ? 'primary' : 'secondary';
    fx.shape(lampPool, {
      name: 'pools', loop: true, dur: PERIOD, space: 'ground',
      pos: [x, 0],
      size: [
        (u: number) => poolW * (0.74 + 0.26 * lit(u, side)),
        (u: number) => poolH * (0.74 + 0.26 * lit(u, side)),
      ],
      color: lampRole, color3: 'core',
      alpha: (u: number) => 0.12 + 0.88 * lit(u, side),
      glow: soft ? 0.6 : 0,
      p: { soft: pixGlow, radius: 0.95 },
      close: { size: closeStand },
    });
  }
  fx.shape(blendPool, {
    name: 'blend', loop: true, dur: PERIOD, space: 'ground',
    pos: [0, 0],
    size: [
      (u: number) => blendW * (0.78 + 0.22 * hand(u)),
      (u: number) => blendH * (0.78 + 0.22 * hand(u)),
    ],
    color: 'accent', color2: 'primary', color3: 'core',
    alpha: (u: number) => 0.5 + 0.5 * hand(u),
    glow: soft ? 0.75 : 0,
    p: { soft: pixGlow, radius: 0.95 },
    close: { size: closeStand },
  });

  // ---- 2. Misty column of mixed light between the two lamp heads (3D volume, blendMist fallback)
  fx.volume({
    name: 'haze', material: 'holy', fallback: blendMist,
    loop: true, dur: PERIOD,
    pos: [0, hazeY],
    size: [
      (u: number) => hazeHW * (0.82 + 0.18 * hand(u)),
      (u: number) => hazeHH * (0.86 + 0.14 * hand(u)),
    ],
    color: 'core', color2: 'accent', color3: 'primary',
    glow: soft ? 0.95 : 0.04,
    thickness: 0.85,
    density: soft ? haze : 1,
    turbulence: 0.6,
    flow: 0.45,
    alpha: (u: number) => 0.5 + 0.5 * hand(u),
    p: { soft: pixGlow, radius: 0.95 },
    close: { size: closeStand },
  });

  // ---- 3. Halos around the lantern heads, plus the host's own point lights
  for (const side of [0, 1] as const) {
    const x = side === 0 ? xL : xR;
    const topY = headY[side]!;
    const lampRole = side === 0 ? 'primary' : 'secondary';
    fx.shape(lampHalo, {
      name: 'halos', loop: true, dur: PERIOD,
      pos: [x, topY],
      size: (u: number) => haloR * (0.70 + 0.30 * lit(u, side)),
      color: lampRole, color3: 'core',
      alpha: (u: number) => 0.10 + 0.90 * lit(u, side),
      glow,
      p: { soft: pixGlow, radius: 0.95 },
      close: { size: closeStand },
    });
    fx.light({
      name: 'halos', loop: true, dur: PERIOD,
      pos: [x, topY], color: lampRole,
      radius: haloR * 3.2,
      intensity: (u: number) => lit(u, side) * 1.35,
      close: { alpha: keys([0, 1], [0.5, 0]) },
    });
  }

  // ---- 4. Pillar post and lantern head (object). The post is a 3D ground column with a flat pillar fallback.
  for (const side of [0, 1] as const) {
    const x = side === 0 ? xL : xR;
    const topY = headY[side]!;
    fx.mesh({
      name: 'lamps', loop: true, dur: PERIOD, geometry: 'column', count: 1,
      pos: [x, 0, 0], size: H, variation: 0, rot: 0, spin: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.55, emissive: 0.04, alpha: 1,
      close: { size: closeStand },
      fallback: {
        shape: lampPillar,
        spec: {
          name: 'lamps', loop: true, dur: PERIOD,
          pos: [x, H * 0.465], size: [0.26 * H, H * 0.5],
          color: 'primary', color2: 'secondary', color3: 'accent',
          alpha: 1, glow: 0,
          p: { lit: (u: number) => lit(u, side) },
          close: { size: closeStand },
        },
      },
    });
    fx.shape(lampHead, {
      name: 'lamps', loop: true, dur: PERIOD,
      pos: [x, topY],
      size: [headHW, headHH],
      color: 'secondary', color2: 'primary', color3: 'core',
      glow: soft ? 0.34 : 0.05,
      p: { lit: (u: number) => lit(u, side) },
      close: { size: closeStand },
    });
  }

  // ---- 5. Drifting light motes filling the space between and around the two lamps (from3d)
  const moteCount = Math.max(1, Math.round(motes * n));
  fx.field({
    name: 'motes', sprite: 'mote',
    rate: moteCount * 1.35 * motion,
    life: [0.5, 1],
    from3d: { shape: 'sphere', at: [0, headY0 * 0.62, 0], r: Math.max(0.35, spanX * 0.86) },
    speed: [0.14, 0.5],
    gravity: -0.22,
    gravityZ: -0.04,
    drag: 0.9,
    dragZ: 0.7,
    flow: { strength: 0.2 * motion, z: 0.14, scale: 0.65, scroll: 0.8 },
    size: [0.052 * k, 0.105 * k],
    sizeOver: (u: number) => 0.7 + 0.45 * u,
    alphaOver: (u: number) => Math.sin(Math.PI * u),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: soft ? 0.85 : 0.15,
    close: closeParticle,
  });

  // ---- Audio: a low lamp hum and a soft chime as the light hands over between the pair
  fx.sound('hum', { loop: true, pitch: 0.78, volume: 0.2 });
  fx.sound('chime', { at: PERIOD * 0.25, pitch: 0.86, volume: 0.14 });
}

export default defineEffect({
  id: 'light.twin-lamps-blending',
  title: 'Twin lamps blinking and blending',
  category: 'light',
  use: 'Place between two lamp posts while they blink in turn and their light pools and halos blend together in the middle.',
  find: {
    en: ['two lamps blinking and blending', 'twin lamps blinking in turn', 'two street lamps cross-fading', 'lamps light blending between them', 'paired lamp posts blinking'],
    zh: ['两盏灯交替闪烁混合', '双灯闪烁交融', '两盏路灯交替亮起', '灯光混合在中间', '双灯明灭交融'],
  },
  events: ['ambient.fireflies', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  center: [0, 1.0],
  extent: 2.4,
  extentMax: 3.6,
  elemental: true,
  kind: 'lamprow',
  objects: ['lamps'],
  params: {
    span: { default: 1.05, min: 0.7, max: 1.55, about: 'Half the distance between the two lamp posts.' },
    height: { default: 1.5, min: 1.1, max: 2.0, about: 'Height of each lamp post from the ground to its head.' },
    halo: { default: 0.88, min: 0.55, max: 1.35, about: 'Radius of the glow around each lantern head.' },
    pool: { default: 0.95, min: 0.6, max: 1.45, about: 'Radius of the light pool each lamp throws on the ground.' },
    blend: { default: 0.95, min: 0.35, max: 1.4, about: 'Size and spread of the blended light between the lamps.' },
    dim: { default: 0.78, min: 0.3, max: 0.95, about: 'How far a lamp dims between its blinks.' },
    flicker: { default: 0.55, min: 0, max: 1, about: 'Liveliness of the small flicker inside each lamp.' },
    haze: { default: 0.8, min: 0.2, max: 1.4, about: 'Thickness and reach of the misty light between the lamps.' },
    motes: { default: 14, min: 4, max: 28, about: 'Number of light motes drifting between the lamps.' },
  },
  variants: {
    amber: {
      about: 'Warm amber street lamps set close together, their pools joining slow and golden.',
      colors: ['#ffb347', '#b04a12', '#ffe6a8', '#fff8e6'],
      speed: 0.78,
      params: { span: 0.84, height: 1.36, halo: 1.02, pool: 1.2, blend: 1.05, dim: 0.62, flicker: 0.4, haze: 0.85, motes: 16 },
    },
    mist: {
      about: 'A cold misty night where wide soft halos and thick haze melt into one pale blue veil.',
      colors: ['#4fb4ff', '#1f3f96', '#a6ecff', '#eefaff'],
      speed: 0.85,
      params: { span: 1.22, height: 1.62, halo: 1.32, pool: 0.95, blend: 1.32, dim: 0.5, flicker: 0.3, haze: 1.4, motes: 8 },
    },
    signal: {
      about: 'Two signal lamps snapping hard off and on with small bright halos and almost no mist.',
      colors: ['#ff4433', '#7c1616', '#ffa62b', '#fff2c2'],
      params: { span: 0.74, height: 1.14, halo: 0.58, pool: 0.66, blend: 0.5, dim: 0.94, flicker: 0.1, haze: 0.25, motes: 4 },
      parts: { haze: { opacity: 0.4 } },
    },
    boulevard: {
      about: 'A tall wide pair of boulevard lamps flooding a broad pavement with bright light.',
      colors: ['#ffe08a', '#a8641b', '#fff3c9', '#fffdf2'],
      speed: 1.08,
      params: { span: 1.55, height: 1.98, halo: 1.22, pool: 1.42, blend: 1.38, dim: 0.8, flicker: 0.7, haze: 0.95, motes: 26 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
