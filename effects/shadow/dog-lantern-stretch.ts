import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { dogCastShadow, lanternDog, lanternPool } from '../../shapes/dog-lantern-stretch.ts';

type Params = 'stretch' | 'width' | 'sink' | 'sway' | 'softness' | 'flicker' | 'travel' | 'pool' | 'tail' | 'motes';

const D = 5.4;
/** Dog's feet on the floor, where its shadow is anchored. */
const DOG_X = -0.24;
/** Standing dog card: half-width, half-height and centre height in effect units. */
const DOG_HALF_W = 0.50;
const DOG_HALF_H = 0.45;
const DOG_MID_Y = 0.44;
const DOG_Z = 0.05;
/** Hanging post and bracket arm stand a little behind the dog on the floor. */
const POST_X = 1.42;
const POST_AWAY = 0.22;
const ARM_TIP = 0.70;
const HOOK_Y = 1.76;
/** Lantern centre height before it sinks, and its place under the hook. */
const LANTERN_Y0 = 1.255;
const HOOK_X = POST_X - ARM_TIP;
/** Nominal pool radius at pool 1 and the uv radius its shader draws. */
const POOL_R = 2.5;
const POOL_UV = 0.82;
/** Shadow reach in world units at full stretch, parameter stretch 1. */
const BASE_REACH = 2.15;

// Solid props: turned post, iron bracket with a hook, and a three-part hanging lantern.
const POST_LATHE = {
  kind: 'lathe' as const,
  segments: 10,
  profile: [
    [0, 0], [0.10, 0], [0.10, 0.055], [0.072, 0.11], [0.058, 0.42], [0.050, 1.15],
    [0.054, 1.64], [0.075, 1.70], [0.085, 1.78], [0.070, 1.86], [0.045, 1.90], [0, 1.915],
  ] as const,
};
const ARM_EXTRUDE = {
  kind: 'extrude' as const,
  depth: 0.05,
  bevel: 0.012,
  outline: [
    [0.055, 1.82], [-0.06, 1.88], [-0.26, 1.935], [-0.46, 1.95], [-0.62, 1.93], [-0.71, 1.89],
    [-0.745, 1.845], [-0.735, 1.80], [-0.70, 1.772], [-0.665, 1.795], [-0.655, 1.835], [-0.50, 1.885],
    [-0.30, 1.895], [-0.08, 1.855], [0.055, 1.76],
  ] as const,
};
const GLASS_LATHE = {
  kind: 'lathe' as const,
  segments: 12,
  profile: [
    [0, -0.21], [0.115, -0.21], [0.165, -0.17], [0.195, -0.02], [0.190, 0.10], [0.155, 0.18],
    [0.100, 0.21], [0, 0.21],
  ] as const,
};
const BASE_LATHE = {
  kind: 'lathe' as const,
  segments: 12,
  profile: [[0, -0.275], [0.155, -0.275], [0.180, -0.245], [0.145, -0.205], [0, -0.205]] as const,
};
const CAP_LATHE = {
  kind: 'lathe' as const,
  segments: 12,
  profile: [
    [0, 0.205], [0.105, 0.205], [0.205, 0.235], [0.185, 0.285], [0.125, 0.315],
    [0.050, 0.335], [0.065, 0.365], [0.045, 0.395], [0, 0.405],
  ] as const,
};

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const seedLean = fx.rand.range(-0.035, 0.035);
  const seedSwing = fx.rand.range(0, TAU);
  const seedFlicker = fx.rand.range(0, TAU);
  const seedLag = fx.rand.range(-0.025, 0.025);

  // Share of the run spent stretching the shadow: 0 at arrival, 1 once the lantern has settled.
  const progress = (u: number) => ease.smooth(clamp01((u - 0.055) / Math.max(0.2, p.travel)));
  // Everything opens from the play point and closes back into it, so every layer ends empty in every theme.
  const grow = (u: number) => ease.smooth(clamp01(u / 0.10)) * ease.smooth(clamp01((0.975 - u) / 0.16));
  const scale = (u: number) => k * grow(u);
  const wave = (u: number) => {
    const t = u * D;
    return 0.62 * Math.sin(TAU * 2.15 * t + seedFlicker) + 0.38 * Math.sin(TAU * 3.8 * t + 1.4 + seedFlicker * 1.7);
  };
  const calmFlick = calm ? 0.4 : 1;
  const flick = (u: number) => 1 + 0.13 * p.flicker * calmFlick * wave(u);
  // The halo fades out before it shrinks below a pixel, so its quad never clips at the border.
  const presence = (u: number) => ease.smooth(clamp01(u / 0.08)) * ease.smooth(clamp01((0.90 - u) / 0.12));

  // 1. The lanternlight pool on the floor.
  const poolS = (POOL_R * p.pool) / POOL_UV;
  fx.shape(lanternPool, {
    name: 'pool', space: 'ground', dur: D, glow: 0.34,
    pos: (u) => [0, 0],
    size: (u) => poolS * scale(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { radius: POOL_UV, edge: 0.14, bright: (u) => 0.94 * flick(u), mottle: 0.6 },
  });

  // 2. The dog's cast shadow on the floor, stretching away from the lantern as the lantern sinks.
  const Rmax = BASE_REACH * p.stretch;
  const S = 0.68 * Rmax + 0.14;
  const shadowCx = DOG_X - Rmax * 0.5;
  const footU = (DOG_X - shadowCx) / S;
  const reachUv = (u: number) => (Rmax / S) * (calm ? 0.64 + 0.20 * progress(u) : 0.28 + 0.72 * progress(u));
  const lean = (u: number) => seedLean + p.sway * (0.25 + 0.75 * progress(u)) * (calm ? 0.5 : 1);
  const widthUv = p.width / S;
  fx.shape(dogCastShadow, {
    name: 'shadow', space: 'ground', dur: D, glow: 0,
    pos: (u) => [shadowCx * scale(u), 0],
    size: (u) => S * scale(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { reach: reachUv, width: widthUv, lean, softness: p.softness, footU, footV: 0, tail: p.tail },
  });

  // 3. The standing hound that casts the shadow, upright at the foot of it and facing the lantern.
  fx.shape(lanternDog, {
    name: 'dog', facing: 'upright', dur: D, glow: 0,
    pos: (u) => [DOG_X * scale(u), DOG_MID_Y * scale(u), DOG_Z * scale(u)],
    size: [(u) => DOG_HALF_W * scale(u), (u) => DOG_HALF_H * scale(u)],
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { tail: p.tail },
  });

  // 4. The post and its iron bracket with a hook, solid on the floor behind the dog.
  fx.mesh({
    name: 'post', geometry: POST_LATHE,
    pos: (u) => [POST_X * scale(u), POST_AWAY * scale(u), 0],
    size: (u) => scale(u), variation: 0, rim: 0.55, emissive: 0.16,
    color: 'secondary', color2: 'primary', color3: 'accent', fallback: 'none',
  });
  fx.mesh({
    name: 'post', geometry: ARM_EXTRUDE,
    pos: (u) => [POST_X * scale(u), POST_AWAY * scale(u), 0],
    size: (u) => scale(u), variation: 0, rim: 0.60, emissive: 0.16,
    color: 'secondary', color2: 'primary', color3: 'accent', fallback: 'none',
  });

  // 5. The hanging lantern: it dips down and swings a little, throwing the shadow longer.
  const sinkAmt = (u: number) => p.sink * progress(u) * (calm ? 0.5 : 1);
  const swingX = (u: number) => p.sway * 0.22 * Math.sin(progress(u) * Math.PI * 2.4 + seedSwing) * (calm ? 0.3 : 1);
  const lanternX = (u: number) => (HOOK_X + swingX(u)) * scale(u);
  const lanternY = (u: number) => (LANTERN_Y0 - sinkAmt(u)) * scale(u);
  const chainTopY = HOOK_Y + seedLag;

  // Soft halo behind the lantern body, flickering with the flame.
  fx.shape(glow, {
    name: 'lantern', dur: D, glow: 0.85,
    pos: (u) => [lanternX(u), lanternY(u), (-POST_AWAY - 0.30) * scale(u)],
    size: (u) => 0.62 * scale(u) * (1 + 0.06 * p.flicker * calmFlick * wave(u)),
    alpha: (u) => clamp01(0.74 + 0.18 * p.flicker * calmFlick * wave(u)) * presence(u),
    color: 'primary', color2: 'core',
    p: { radius: 1, power: 2 },
  });
  fx.mesh({
    name: 'lantern', geometry: GLASS_LATHE,
    pos: (u) => [lanternX(u), POST_AWAY * scale(u), lanternY(u)],
    size: (u) => scale(u), variation: 0, rim: 0.80, emissive: 0.85,
    color: 'core', color2: 'primary', color3: 'accent', fallback: 'none',
  });
  fx.mesh({
    name: 'lantern', geometry: BASE_LATHE,
    pos: (u) => [lanternX(u), POST_AWAY * scale(u), lanternY(u)],
    size: (u) => scale(u), variation: 0, rim: 0.50, emissive: 0.16,
    color: 'secondary', color2: 'primary', color3: 'accent', fallback: 'none',
  });
  fx.mesh({
    name: 'lantern', geometry: CAP_LATHE,
    pos: (u) => [lanternX(u), POST_AWAY * scale(u), lanternY(u)],
    size: (u) => scale(u), variation: 0, rim: 0.55, emissive: 0.18,
    color: 'secondary', color2: 'primary', color3: 'accent', fallback: 'none',
  });
  // The short chain from the hook to the lantern's finial.
  fx.ribbon({
    name: 'lantern', dur: D, width: (u) => 0.030 * scale(u), alpha: (u) => clamp01(grow(u)),
    color: 'secondary', glow: 0.25, segments: 6,
    path: (s, u) => {
      const sc = scale(u);
      const topX = (HOOK_X + seedLag * 0.2) * sc;
      const topY = chainTopY * sc;
      const botX = (HOOK_X + swingX(u)) * sc;
      const botY = (LANTERN_Y0 - sinkAmt(u) + 0.405) * sc;
      return [topX + (botX - topX) * s, topY + (botY - topY) * s, -POST_AWAY * sc];
    },
  });
  // Hosts with lighting light the scene from the lantern.
  fx.light({
    name: 'lantern', color: 'primary', radius: 2.8 * k * p.pool,
    pos: [HOOK_X * k, (LANTERN_Y0 - 0.12 * p.sink) * k, -POST_AWAY * k],
    intensity: (u) => 1.35 * flick(u) * grow(u),
  });

  // 6. Lantern motes drifting in the light around the dog and the post.
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.45, dur: D - 0.45,
    count: Math.max(0, Math.round(p.motes * fx.intensity)), emit: 2.8,
    life: [1.2, 1.9],
    from3d: { shape: 'box', at: [0.25 * k, 0.95 * k, 0.0], w: 2.1 * k, h: 1.3 * k, d: 1.5 * k },
    dir: Math.PI * 0.35, spread: 2.4, speed: [0.02, 0.10], drag: 0.45,
    flow: { strength: 0.045 * (calm ? 0.5 : 1), z: 0.03 * (calm ? 0.5 : 1), scale: 0.7, scroll: 0.55 },
    size: [0.038 * k, 0.078 * k],
    sizeOver: keys([0, 0.5], [0.25, 1], [0.8, 0.85], [1, 0]),
    alphaOver: fade(0.14, 0.38),
    color: ['core', 'accent', 'primary'], glow: 0.9,
  });

  fx.sound('sweep', { at: 0.30, volume: 0.20, pitch: calm ? 0.5 : 0.62 });
  fx.sound('shimmer', { at: 0.95, volume: 0.12, pitch: 0.82 });
}

export default defineEffect({
  id: 'shadow.dog-lantern-stretch',
  title: 'Dog shadow stretching in lanternlight',
  category: 'shadow',
  kind: 'shadow',
  objects: ['post', 'lantern', 'dog'],
  use: 'Place on a flagstone floor at night where a standing dog faces a hanging lantern and its shadow stretches long across the ground as the lantern sinks.',
  find: {
    en: ['dog shadow stretching in lanternlight', 'lengthening dog shadow in lantern light', 'hanging lantern dog shadow',
      'stretched hound shadow on stone floor', 'lanternlit dog silhouette shadow', 'long dog shadow at night'],
    zh: ['灯笼光下狗的影子拉长', '灯笼下狗的长影', '狗影子在灯光里拉长', '夜色灯笼狗影', '狗剪影长影'],
  },
  events: ['level.start', 'scene.change'],
  timing: 'once',
  duration: D,
  extent: 2.9,
  extentMax: 3.35,
  params: {
    stretch: { default: 1, min: 0.62, max: 1.25, about: 'How far the shadow stretches across the floor by the end of the run.' },
    width: { default: 0.5, min: 0.36, max: 0.70, about: 'Half-height of the stretched dog shadow across the floor.' },
    sink: { default: 0.34, min: 0.10, max: 0.52, about: 'How far the lantern sinks toward the floor, lengthening the shadow.' },
    sway: { default: 0.20, min: 0.04, max: 0.34, about: 'Sideways lean of the stretched shadow and swing of the hanging lantern.' },
    softness: { default: 0.045, min: 0.012, max: 0.11, about: 'Width of the soft penumbra toward the far tip of the shadow.' },
    flicker: { default: 0.55, min: 0.08, max: 1, about: 'How much the lantern flame, halo and pool of light flicker.' },
    travel: { default: 0.74, min: 0.42, max: 0.93, about: 'Share of the run spent stretching the shadow before the lantern settles.' },
    pool: { default: 0.95, min: 0.62, max: 1, about: 'Spread of the lanternlight pool on the floor.' },
    tail: { default: 0.6, min: 0.15, max: 1, about: 'How high the tail stands on the dog and in its stretched shadow.' },
    motes: { default: 20, min: 0, max: 38, about: 'Dust motes drifting in the lanternlight; 0 for none.' },
  },
  variants: {
    amber: {
      about: 'A warm amber lantern on a big hound throws a long broad shadow across a wide pool.',
      colors: { primary: '#ffb347', secondary: '#7a3a1c', accent: '#ffe9a8', core: '#fff6d8' },
      params: { stretch: 1.25, width: 0.68, sink: 0.52, pool: 1, tail: 1, motes: 30, flicker: 0.45 },
    },
    candle: {
      about: 'A small flickering candle-lantern throws a short quick shadow and a tight dim pool.',
      colors: { primary: '#ff8a3c', secondary: '#4a1e1a', accent: '#ffd27a', core: '#fff1cf' },
      params: { pool: 0.66, stretch: 0.74, sink: 0.12, flicker: 0.95, width: 0.42, travel: 0.5, tail: 0.35, motes: 8 },
      speed: 1.25,
    },
    moonSwing: {
      about: 'A cold blue lantern swings wide, sweeping a thin soft shadow far across a frosty pool.',
      colors: { primary: '#8fb7e8', secondary: '#232a55', accent: '#d8e8ff', core: '#f4f9ff' },
      params: { sway: 0.34, stretch: 1.18, softness: 0.085, pool: 0.92, sink: 0.44, tail: 0.9, flicker: 0.3, motes: 24 },
      speed: 0.85,
    },
    crisp: {
      about: 'A still night with no motes and a hard-edged shadow that stretches steadily across the stones.',
      params: { motes: 0, travel: 0.44, stretch: 1.08, softness: 0.014, flicker: 0.12, sway: 0.08, tail: 0.7 },
      speed: 1.35,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
