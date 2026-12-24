import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { rainbowStitchPool, stitchNeedle } from '../../shapes/rainbow-stitch.ts';

type Param =
  | 'radius' | 'arch' | 'bands' | 'thickness' | 'depth' | 'stitches' | 'thread' | 'travel' | 'sparks';

const DURATION = 2.6;
const FADE_START = 1.95;
const FADE_END = 2.53;
/** Roles cycled across the colour bands so a theme's palette reads as a woven rainbow. */
const ROLES: readonly Role[] = ['primary', 'accent', 'secondary', 'core'];
/** The pool quad: 1.18 times the arch radius wide, 0.62 deep, so the feet sit at uv.x = +-1 / 1.18. */
const POOL = 1.18;
const POOL_DEEP = 0.62;

function make(fx: Fx<Param>, calm: boolean): void {
  const { radius, arch, bands, thickness, depth, stitches, thread, travel, sparks } = fx.p as Record<Param, number>;
  const k = Math.sqrt(Math.max(0.05, fx.intensity));
  const R = radius * k;
  const H = arch;
  const nBands = Math.max(3, Math.round(bands));
  const nStitch = Math.max(2, Math.round(stitches));
  // Bands narrow when many of them have to fit inside the arch.
  const w = Math.min(thickness * k, R * 0.8 / (nBands + 0.5));
  const threadW = thread * k;
  const dZ = depth * k;
  const phase = fx.rand.next() * Math.PI * 2;
  const startAt = 0.06;
  const threadAt = 0.12;
  const finish = startAt + travel;
  const mid = (nBands - 1) / 2;
  const segs = Math.max(24, nStitch * 6);

  // As the play ends, every ribbon gathers toward the crown and its width closes to nothing, so no theme
  // is left with a ghost.
  const closeAmt = (u: number): number => ease.smooth(clamp01((u * DURATION - FADE_START) / (FADE_END - FADE_START)));
  const fade = (u: number): number => 1 - closeAmt(u);
  const bandProgress = (i: number) => (u: number): number =>
    calm ? 1 : clamp01((u * DURATION - startAt - i * 0.022) / travel);
  const threadProgress = (u: number): number => calm ? 1 : clamp01((u * DURATION - threadAt) / travel);
  const spanHead = (progress: (u: number) => number) => (u: number): number => progress(u) * (1 - 0.5 * closeAmt(u));
  const spanTail = (progress: (u: number) => number) => (u: number): number => progress(u) * 0.5 * closeAmt(u);

  // The arch is an ellipse standing on the floor: s runs from the left foot (0) to the right foot (1).
  const theta = (s: number): number => Math.PI * (1 - s);
  const fan = (s: number): number => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.85);

  // The stitched rainbow spills its light onto the floor under the feet.
  fx.shape(rainbowStitchPool, {
    name: 'pool', space: 'ground', pos: [0, 0, 0], dur: DURATION,
    size: [(u) => POOL * R * ease.out(clamp01(u * DURATION / 0.2)) * fade(u),
      (u) => POOL_DEEP * R * ease.out(clamp01(u * DURATION / 0.2)) * fade(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.32,
    p: { feet: (1 / POOL) * (POOL / POOL_DEEP), radius: 0.9, power: 1.6, rings: 1.6, speed: 1.2 },
  });

  // Colour bands: concentric ribbons fanning in depth from the feet up to the crown.
  const bandPath = (i: number) => (s: number): Vec3 => {
    const a = theta(s);
    const r = R - (i + 0.5) * w;
    return [r * Math.cos(a), H * r * Math.sin(a), dZ * (i - mid) * fan(s)];
  };
  const bandTaper = (q: number): number => 0.55 + 0.45 * Math.sin(Math.PI * q) ** 0.4;
  for (let i = 0; i < nBands; i++) {
    const role = ROLES[i % ROLES.length] ?? 'primary';
    const prog = bandProgress(i);
    fx.ribbon({
      name: 'rainbow', dur: DURATION, segments: 24, path: bandPath(i),
      head: spanHead(prog), tail: spanTail(prog),
      width: (u) => w * 1.06 * fade(u), taper: bandTaper, color: role, glow: 0.26,
    });
  }

  // The glowing stitching thread: two strands lacing the bands together in cross-stitches. At each
  // stitch they cross from the outer band to the inner band, then run along opposite rims between them.
  // Their radius walks the band stack while their depth walks the fan, so they lace the bands in space.
  const innerR = R - nBands * w;
  const rHi = R - 0.35 * w;
  const rLo = innerR + 0.35 * w;
  const barShare = 1 / 6;
  const wave = (s: number): number => {
    const c = (((s * nStitch) % 2) + 2) % 2;
    const lo = 0.5 - barShare;
    const hi = 0.5 + barShare;
    if (c <= lo) return 0;
    if (c < hi) return (c - lo) / (hi - lo);
    const lo2 = 1.5 - barShare;
    const hi2 = 1.5 + barShare;
    if (c <= lo2) return 1;
    if (c < hi2) return 1 - (c - lo2) / (hi2 - lo2);
    return 0;
  };
  const threadPoint = (side: number, s: number, raise: number): Vec3 => {
    const f = side === 0 ? wave(s) : 1 - wave(s);
    const a = theta(s);
    const r = rHi + (rLo - rHi) * f;
    const lift = (side === 0 ? 0.032 : 0.05) * k + raise + 0.035 * k * (1 - Math.abs(2 * f - 1));
    const z = dZ * mid * fan(s) * (2 * f - 1) + lift;
    return [r * Math.cos(a), H * r * Math.sin(a), z];
  };
  const threadTaper = (q: number): number => Math.min(1, 0.45 + Math.min(q, 1 - q) * 14);
  for (const side of [0, 1]) {
    fx.ribbon({
      name: 'thread', dur: DURATION, segments: segs, taper: threadTaper,
      head: spanHead(threadProgress), tail: spanTail(threadProgress),
      path: (s) => threadPoint(side, s, 0.016 * k * side),
      width: (u) => threadW * 1.25 * fade(u), color: ['primary', 'core', 'primary'], glow: 0.8,
    });
  }

  // The needle glint leads the thread across the arch, resting at the crown in reduced motion.
  const needleAt = (u: number): Vec3 => {
    const s = calm ? 0.5 : clamp01((u * DURATION - startAt) / travel);
    const f = calm ? 0.5 : wave(s);
    const a = theta(s);
    const r = rHi + (rLo - rHi) * f;
    return [r * Math.cos(a), H * r * Math.sin(a), dZ * mid * fan(s) * (2 * f - 1) + 0.1 * k];
  };
  const needleSize = (u: number): number => {
    const t = u * DURATION;
    const born = ease.out(clamp01(t / 0.1));
    const aim = calm ? 0.5 : clamp01((t - startAt) / travel);
    return 0.22 * R * born * fade(u) * (0.8 + 0.4 * aim);
  };
  fx.shape(stitchNeedle, {
    name: 'needle', dur: DURATION, pos: needleAt, size: needleSize,
    rot: (u) => phase * 0.2 + (calm ? 0.4 : u * 0.9),
    color: 'core', color2: 'accent', glow: 0.78, p: { thin: 0.17, halo: 0.55 },
  });

  // Motes of light shed by the sewing drift up through the volume around the arch, answering gravity and wind.
  if (sparks > 0) {
    fx.field({
      name: 'sparks', sprite: 'mote', at: 0.08, emit: travel + 0.25,
      count: Math.max(1, Math.round(sparks * fx.intensity)),
      life: [0.4, 0.85],
      from3d: { shape: 'box', at: [0, H * R * 0.5, 0], w: 1.5 * R, h: H * R * 0.9, d: Math.max(0.45 * R, dZ * nBands) },
      dir: Math.PI / 2, spread: 1.1, tilt: 0.3,
      speed: [0.1 * k, 0.4 * k], gravity: -0.3, drag: 1.1, dragZ: 1.0,
      flow: { strength: 0.1, scale: 0.5, scroll: 1.0, z: 0.22 },
      size: [0.022 * R, 0.05 * R],
      sizeOver: keys([0, 0], [0.18, 1], [0.68, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.15, 1], [0.6, 0.85], [1, 0]),
      color: ['primary', 'accent', 'core'], glow: 0.85,
    });
  }

  fx.light({
    name: 'pool', color: 'primary', pos: [0, 0], radius: 2.2 * R,
    intensity: keys([0, 0], [0.04, 0.55], [0.42, 0.95], [0.74, 0.78], [0.98, 0]),
  });

  fx.sound('sweep', { at: 0.06, volume: 0.26, pitch: 1.16 });
  fx.sound('sparkle', { at: calm ? 0.5 : finish, volume: 0.4, pitch: 1.22 });
  fx.sound('chime', { at: calm ? 0.56 : finish + 0.06, volume: 0.22, pitch: 1.18 });
}

export default defineEffect({
  id: 'arcane.rainbow-stitch',
  title: 'Glowing rainbow stitch',
  category: 'arcane',
  use: 'Play over a rainbow arc to have a luminous thread stitch its colour bands together with glowing cross-stitches.',
  find: {
    en: [
      'glowing thread stitches rainbow together',
      'rainbow thread stitching',
      'sew a rainbow together',
      'luminous cross stitches bind rainbow bands',
      'needle stitches rainbow arch',
    ],
    zh: ['发光丝线缝合彩虹', '彩虹缝合光线程', '光线把彩虹缝在一起', '针脚缝合彩虹'],
  },
  events: ['spell.cast', 'levelup'],
  timing: 'once',
  duration: DURATION,
  extent: 1.6,
  extentMax: 2.2,
  center: [0, 0.52],
  kind: 'trace',
  objects: ['rainbow'],
  elemental: true,
  params: {
    radius: { default: 1.3, min: 0.95, max: 1.65, about: 'Half the width of the rainbow arch in units.' },
    arch: { default: 0.82, min: 0.62, max: 1.02, about: 'Height of the arch as a share of its half-width.' },
    bands: { default: 7, min: 3, max: 9, about: 'Number of colour bands in the rainbow, rounded to a whole number.' },
    thickness: { default: 0.11, min: 0.06, max: 0.15, about: 'Thickness of each colour band in units, narrowed when many bands fill the arch.' },
    depth: { default: 0.13, min: 0.04, max: 0.2, about: 'How far the bands fan apart in depth, in units.' },
    stitches: { default: 7, min: 3, max: 14, about: 'Number of cross stitches along the arch, rounded to a whole number.' },
    thread: { default: 0.045, min: 0.03, max: 0.08, about: 'Thickness of the glowing stitching thread in units.' },
    travel: { default: 0.95, min: 0.55, max: 1.3, about: 'Seconds the needle takes to sew from one foot of the arch to the other.' },
    sparks: { default: 46, min: 0, max: 90, about: 'Motes of light shed by the needle; 0 for none.' },
  },
  variants: {
    rainbow: {
      about: 'A full seven-colour rainbow blooms along the arch as the glowing thread cross-stitches it together.',
      colors: [
        { at: 0, color: '#ff2438' },
        { at: 0.17, color: '#ff8c1a' },
        { at: 0.34, color: '#ffe81f' },
        { at: 0.5, color: '#22dc5a' },
        { at: 0.67, color: '#1e9bff' },
        { at: 0.84, color: '#5b3cff' },
        { at: 1, color: '#b14bff' },
      ],
      params: { bands: 7, stitches: 10, travel: 1.05, radius: 1.32 },
    },
    golden: {
      about: 'Stout golden silk thread ties a small five-band amber arch with only a few broad stitches.',
      colors: ['#ffb43c', '#b23a0e', '#ffe6a0', '#fffbe8'],
      params: { bands: 5, thickness: 0.13, stitches: 5, travel: 0.75, radius: 1.18, depth: 0.06, thread: 0.07 },
    },
    quickSew: {
      about: 'A small tight arch in nine thin bands is stitched from end to end in brisk fine stitches.',
      colors: ['#7df9ff', '#2545e0', '#ff6bd8', '#ffffff'],
      speed: 1.35,
      params: { radius: 1.0, bands: 9, thickness: 0.06, stitches: 14, thread: 0.032, travel: 0.55, depth: 0.11 },
    },
    bareThread: {
      about: 'Only the glowing cross-stitches, needle and shed motes remain, to sew a rainbow the game draws itself.',
      colors: ['#8ef7ff', '#2b4bff', '#ff5ad8', '#fff6e0'],
      params: { stitches: 12, thread: 0.055, radius: 1.3, travel: 1.0 },
      parts: { rainbow: { off: true } },
    },
    pastel: {
      about: 'Soft wide pastel bands are bound with slow spaced stitches in a tall deep arch.',
      colors: ['#ffa8d2', '#a58cff', '#9ff0ff', '#fff7ec'],
      params: { bands: 5, thickness: 0.13, stitches: 5, travel: 1.25, depth: 0.12, arch: 1.0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
