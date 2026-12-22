import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { perchBird, perchBirdRim } from '../../shapes/white-bird-perch.ts';

type P =
  | 'birdSize'
  | 'perchHeight'
  | 'rimThickness'
  | 'rimSpread'
  | 'traceSpeed'
  | 'glowRadius'
  | 'motes'
  | 'wingBeats';

const DURATION = 3.2;
/** Fraction of the play at which the bird's feet meet the bar. */
const LAND = 0.32;
/** Fraction of the play where the rim light starts to trace in. */
const TRACE_START = 0.38;
/** Fraction of the play where every part starts to close. */
const CLOSE_START = 0.86;

const POST_PROFILE: [number, number][] = [
  [0.11, 0], [0.095, 0.14], [0.07, 0.70], [0.075, 0.92], [0.15, 0.975], [0.13, 1.0], [0, 1.008],
];
const BAR_OUTLINE: [number, number][] = [
  [-0.40, -0.042], [0.40, -0.042], [0.45, -0.030], [0.46, 0], [0.45, 0.030],
  [0.40, 0.042], [-0.40, 0.042], [-0.45, 0.030], [-0.46, 0], [-0.45, -0.030],
];
const BAR_Y = 1.0;
const BAR_TOP = BAR_Y + 0.042;
/** uv.y of the bird's toes in the shape's quad. */
const FEET_V = -0.86;

function build(fx: Fx<P>): void {
  const { birdSize, perchHeight, rimThickness, rimSpread, traceSpeed, glowRadius, motes, wingBeats } =
    fx.p as Record<P, number>;
  const calm = fx.reduced;
  const h = perchHeight;
  const halfW = 0.50 * birdSize;
  const halfH = 0.55 * birdSize;
  const barY = BAR_Y * h;
  const barTop = barY + (BAR_TOP - BAR_Y) * h;
  const landY = barTop + Math.abs(FEET_V) * halfH;
  const land: Vec3 = [0.02, landY, 0.075];
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const hot = (part: string): Role => (fx.recoloured(part, true) ? 'primary' : 'core');

  const closeK = (u: number): number => 1 - ease.in(clamp01((u - CLOSE_START) / 0.12));
  const alphaOut = flat
    ? keys([0, 1], [0.97, 1], [0.985, 0])
    : keys([0, 1], [0.86, 1], [0.98, 0]);

  const approach = (u: number): number => ease.outCubic(clamp01(u / LAND));
  const settle = (u: number): number => {
    const t = clamp01((u - LAND) / 0.17);
    return t <= 0 || t >= 1 ? 0 : Math.exp(-4.2 * t) * Math.sin(t * TAU * 1.1);
  };
  const birdPos = (u: number): Vec3 => {
    if (calm) return [land[0], land[1], land[2]];
    const a = approach(u);
    const dip = u > LAND ? -0.05 * birdSize * settle(u) : 0;
    return [
      lerp(0.86, land[0], a),
      lerp(land[1] + 0.54, land[1], a) + dip,
      lerp(0.34, land[2], a),
    ];
  };
  const birdRot = (u: number): number => (calm ? 0 : -0.16 * (1 - approach(u)));
  const openCurve = (u: number): number =>
    calm ? 0 : u < LAND ? 1 : 1 - ease.outCubic(clamp01((u - LAND) / 0.10));
  const beatCurve = (u: number): number =>
    calm ? 0 : Math.sin(u * TAU * wingBeats) * openCurve(u);
  const nodCurve = (u: number): number => {
    if (calm) return 0;
    if (u < LAND) return 0.25 * Math.sin(u * TAU * wingBeats * 0.5);
    const t = clamp01((u - LAND) / 0.30);
    return t <= 0 || t >= 1 ? 0 : 0.7 * Math.sin(t * Math.PI) * Math.sin(t * TAU * 1.1);
  };
  const sweepCurve = (u: number): number => {
    if (calm) return rimSpread;
    const len = 0.34 / traceSpeed;
    return ease.inOut(clamp01((u - TRACE_START) / len)) * rimSpread;
  };
  const trimCurve = (u: number): number => {
    const hold = clamp01((u - TRACE_START) / (0.98 - TRACE_START));
    return rimThickness * (calm ? 1 : 0.9 + 0.1 * Math.sin(hold * TAU * 1.4));
  };
  const powerCurve = keys([0, 0], [0.40, 1], [0.62, 0.88], [0.88, 0.94], [0.98, 0]);
  const rimAlpha = flat
    ? keys([0, 0], [TRACE_START, 0], [TRACE_START + 0.03, 1], [0.97, 1], [0.985, 0])
    : keys([0, 0], [TRACE_START, 0], [TRACE_START + 0.03, 1], [0.86, 1], [0.98, 0]);

  // ---- 1. The wooden perch: a turned post and a solid crossbar standing on the floor.
  fx.mesh({
    name: 'perch', geometry: { kind: 'lathe', profile: POST_PROFILE, segments: 14 },
    size: (u) => h * closeK(u), pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.35, emissive: 0.05, alpha: alphaOut, fallback: 'none',
  });
  fx.mesh({
    name: 'perch', geometry: { kind: 'extrude', outline: BAR_OUTLINE, depth: 0.10, bevel: 0.012 },
    size: (u) => h * closeK(u), pos: [0, 0, barY],
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.45, emissive: 0.05, alpha: alphaOut, fallback: 'none',
  });

  // ---- 2. Contact shadow on the floor beneath the post.
  fx.shape(disc, {
    name: 'shadow', space: 'ground', pos: [0, 0, 0.004],
    size: [(u) => 0.36 * h * closeK(u), (u) => 0.24 * h * closeK(u)],
    color: 'dark', color2: 'dark', glow: 0, alpha: alphaOut,
    p: { radius: 0.9, hole: -0.1 },
  });

  // ---- 3. The white bird itself: a drawn upright figure that glides in and settles on the bar.
  fx.shape(perchBird, {
    name: 'bird', dur: DURATION, facing: 'upright',
    pos: birdPos,
    size: [(u) => halfW * closeK(u), (u) => halfH * closeK(u)],
    rot: birdRot,
    color: 'core', color2: 'accent', color3: 'primary',
    glow: 0, alpha: alphaOut,
    p: { open: openCurve, beat: beatCurve, nod: nodCurve },
  });

  // ---- 4. Grazing rim light hugging the bird's back, head and wing edge.
  fx.shape(perchBirdRim, {
    name: 'rimlight', dur: DURATION, facing: 'upright',
    pos: (u) => { const p = birdPos(u); return [p[0], p[1] + 0.01, p[2] + 0.02]; },
    size: [(u) => halfW * 1.34 * closeK(u), (u) => halfH * 1.34 * closeK(u)],
    rot: birdRot,
    color: 'accent', color2: hot('rimlight'), color3: 'primary',
    glow: soft ? 0.9 : 0.12, alpha: rimAlpha,
    p: {
      trim: trimCurve, sweep: sweepCurve, power: powerCurve, bloom: soft ? 1 : 0,
      open: openCurve, beat: beatCurve, nod: nodCurve,
    },
  });

  // ---- 5. Soft bloom halo behind the lit edge.
  fx.shape(glow, {
    name: 'rimlight', dur: DURATION, facing: 'upright',
    pos: (u) => {
      const p = birdPos(u);
      return [p[0] - 0.10 * birdSize, p[1] + 0.24 * birdSize, p[2] - 0.04];
    },
    size: [(u) => 0.48 * birdSize * glowRadius * closeK(u), (u) => 0.60 * birdSize * glowRadius * closeK(u)],
    color: 'accent', color2: hot('rimlight'),
    glow: 0.5,
    alpha: flat
      ? 0
      : keys([0, 0], [TRACE_START * 0.9, 0], [TRACE_START + 0.04, 0.40], [0.58, 0.50], [0.84, 0.30], [0.98, 0]),
    p: { power: 2.0 },
  });

  // ---- 6. Drifting down feathers and dust motes caught in the rim light, spread through space.
  const moteCount = Math.round(motes * fx.intensity);
  const moteK = flat ? 0.72 : 1;
  fx.field({
    name: 'motes', sprite: 'mote', at: DURATION * 0.30, emit: 0.85, count: moteCount,
    life: [0.7, 1.15],
    from3d: { shape: 'sphere', at: [land[0], land[1] + 0.12 * birdSize, 0.05], r: 0.55 * birdSize },
    speed: calm ? [0.04, 0.16] : [0.10, 0.38],
    gravity: calm ? [0.06, 0.16] : [0.14, 0.34], drag: 1.6,
    flow: { strength: calm ? 0.06 : 0.16, z: 0.12, scale: 0.6, scroll: 0.6 },
    size: [0.026 * birdSize * moteK, 0.056 * birdSize * moteK],
    sizeOver: keys([0, 0.4], [0.16, 1], [0.74, 0.84], [1, 0.1]),
    alphaOver: keys([0, 0], [0.12, 1], [0.66, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0 : 0.92,
  });

  // ---- 7. The soft light the rim throws onto the post and floor.
  fx.light({
    name: 'rimlight', at: DURATION * TRACE_START, dur: DURATION * 0.6,
    pos: [land[0] - 0.30 * birdSize, land[1] + 0.32 * birdSize],
    color: 'accent',
    intensity: keys([0, 0], [0.2, 0.85], [0.6, 0.55], [0.92, 0]),
    radius: 2.0 * glowRadius,
  });

  fx.sound('whoosh', { at: 0.04, volume: 0.32, pitch: 1.25 });
  fx.sound('pop', { at: DURATION * LAND, volume: 0.3, pitch: 1.4 });
  fx.sound('sparkle', { at: DURATION * TRACE_START + 0.05, volume: 0.3, pitch: 1.28 });
  fx.signal('perched', DURATION * LAND);
}

export default defineEffect({
  id: 'nature.white-bird-perch',
  title: 'White bird perching with rimlight',
  category: 'nature',
  use: 'Place on a post or fence top in a scene when a white bird glides in, settles on the bar and catches a grazing rim light along its back and head.',
  find: {
    en: [
      'white bird perching with rimlight',
      'white dove lands on a post',
      'bird settles with rim light',
      'backlit white bird perched',
      'dove perching on fence',
      'rimlit bird on a perch',
    ],
    zh: ['白色鸟停在栖木上带轮廓光', '白鸽落在木桩上', '逆光白鸟停栖', '鸟落架边缘光', '白鸟轮廓光'],
  },
  events: ['spawn', 'land'],
  timing: 'once',
  duration: DURATION,
  extent: 1.5,
  center: [0, 1.15],
  extentMax: 2.25,
  kind: 'rim',
  objects: ['bird', 'perch'],
  params: {
    birdSize: { default: 1, min: 0.8, max: 1.3, about: 'Scale of the perched white bird relative to the post.' },
    perchHeight: { default: 1, min: 0.75, max: 1.3, about: 'Height of the wooden perch post above the ground.' },
    rimThickness: { default: 1, min: 0.5, max: 1.5, about: 'Thickness of the grazing rim light along the bird edge.' },
    rimSpread: { default: 0.88, min: 0.45, max: 1, about: 'Share of the bird contour the rim light reaches from tail to beak.' },
    traceSpeed: { default: 1, min: 0.5, max: 1.8, about: 'How fast the rim light traces in after the bird lands.' },
    glowRadius: { default: 1, min: 0.6, max: 1.5, about: 'Reach of the soft bloom halo around the lit edge.' },
    motes: { default: 22, min: 6, max: 40, about: 'Number of drifting down feathers and dust motes around the bird.' },
    wingBeats: { default: 3.5, min: 2, max: 6, about: 'Wing strokes the bird takes while gliding down to the perch.' },
  },
  variants: {
    sunset: {
      about: 'A warm amber rim light on a tall post with many drifting motes at golden hour.',
      colors: ['#ffb563', '#8a4636', '#ff5d6c', '#fff1d0'],
      params: { glowRadius: 1.25, motes: 34, traceSpeed: 0.75, rimThickness: 1.2, perchHeight: 1.15 },
      speed: 0.9,
    },
    frost: {
      about: 'A thick ice-blue rim tracing the bird quickly on a tall post with only a few cold motes.',
      colors: ['#9fd4ff', '#3c5e96', '#d4f4ff', '#ffffff'],
      params: { rimThickness: 1.5, rimSpread: 0.98, perchHeight: 1.22, motes: 10, traceSpeed: 1.5, glowRadius: 0.8 },
    },
    tiny: {
      about: 'A small compact white bird on a short post with a quick rim trace and hardly any motes.',
      scale: 0.7,
      params: { birdSize: 0.88, motes: 14, rimThickness: 1.35, traceSpeed: 1.6, glowRadius: 0.85, perchHeight: 0.88 },
      speed: 1.15,
    },
    moonlit: {
      about: 'A violet-magenta night rim with a broad halo and no drifting motes.',
      colors: ['#d6b4ff', '#3a2a66', '#ff8bb5', '#fdf6ff'],
      params: { rimThickness: 1.35, glowRadius: 1.45, traceSpeed: 0.65, rimSpread: 0.72, motes: 12 },
      parts: { motes: { off: true } },
      speed: 0.95,
    },
  },
  build,
  reduced: build,
});
