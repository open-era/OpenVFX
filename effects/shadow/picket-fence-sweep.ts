import { clamp01, defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { picketCast, picketSnow } from '../../shapes/picket-fence-snow.ts';

type Controls = 'radius' | 'span' | 'pickets' | 'reach' | 'slant' | 'height' | 'shade' | 'softness' | 'drift';

/** Ground line (uv.y) inside the snow quad where the upright fence stands. */
const FOOT = 0.34;
/** Fence profile as fractions of its height; the shadow shader reads the same numbers. */
const RAIL = 0.30;
const BAR = 0.72;
const BAR_T = 0.065;
const CAP = 0.20;

function make(fx: Fx<Controls>, calm: boolean): void {
  const { radius, span, pickets, reach, slant, height, shade, softness, drift } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(4, Math.min(12, Math.round(pickets)));
  const seed = fx.rand.range(0.2, 8.7);
  const lean0 = fx.rand.range(-0.015, 0.015);
  const lim = (t: number) => Math.max(0, Math.min(1, t));
  // Grow in and settle out together, so every layer closes at the ends of the play.
  const grow = (u: number) => ease.outCubic(lim(u / 0.1)) * ease.smooth(lim((0.97 - u) / 0.2));
  const motion = calm ? 0.22 : 1;
  // The low sun swings behind the fence: the shadow leans from one side to the other while its
  // feet stay pinned at the fence line.
  const sweep = (u: number) => lean0 + motion * slant * (2 * ease.smooth(lim((u - 0.06) / 0.86)) - 1);

  const R = radius * k;
  const footY = FOOT * R;

  // The snowfield, lying flat on the ground.
  fx.shape(picketSnow, {
    name: 'snow', space: 'ground', dur: fx.duration, pos: [0, 0, 0],
    size: (u) => R * grow(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { seed, grain: 0.6 }, glow: 0,
  });

  // The cast picket shadows sliding across the snow.
  fx.shape(picketCast, {
    name: 'shadow', space: 'ground', dur: fx.duration, pos: [0, 0, 0],
    size: (u) => R * grow(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: {
      seed, grain: 0.6, lean: sweep, length: reach / radius, half: (span / 2) / radius,
      pickets: n, soft: softness, shade, rail: RAIL, bar: BAR, barT: BAR_T, cap: CAP,
    },
    glow: 0,
  });

  // The picket fence itself, standing upright at the back of the snow: one extruded comb of
  // pickets over a solid base rail, plus a thin upper rail lying across its near face.
  const L = span * k;
  const halfW = L / 2;
  const H = height * k;
  const railY = RAIL * H;
  const capH = CAP * H;
  const step = L / n;
  const pw = step * 0.56;
  const comb: [number, number][] = [[-halfW, 0], [halfW, 0], [halfW, railY]];
  for (let i = n - 1; i >= 0; i -= 1) {
    const c = -halfW + step * (i + 0.5);
    comb.push([c + pw / 2, railY], [c + pw / 2, H - capH], [c, H], [c - pw / 2, H - capH], [c - pw / 2, railY]);
  }
  comb.push([-halfW, railY]);
  const barY = BAR * H;
  const barT = BAR_T * H;
  const topRail: [number, number][] = [
    [-halfW, barY - barT / 2], [halfW, barY - barT / 2], [halfW, barY + barT / 2], [-halfW, barY + barT / 2],
  ];
  fx.mesh({
    name: 'fence', geometry: { kind: 'extrude', outline: comb, depth: 0.085 * k, bevel: 0.012 * k },
    size: grow, pos: (u) => [0, footY * grow(u), 0],
    color: 'accent', color2: 'secondary', color3: 'primary',
    rim: 0.35, emissive: 0.06, variation: 0, fallback: 'none',
  });
  fx.mesh({
    name: 'fence', geometry: { kind: 'extrude', outline: topRail, depth: 0.06 * k, bevel: 0.01 * k },
    size: grow, pos: (u) => [0, (footY - 0.03 * k) * grow(u), 0],
    color: 'accent', color2: 'secondary', color3: 'primary',
    rim: 0.35, emissive: 0.06, variation: 0, fallback: 'none',
  });

  // Fine ice crystals drifting across the snow in the low sun.
  fx.field({
    name: 'glints', sprite: 'mote', space: 'ground',
    rate: drift * fx.intensity, dur: Math.max(0.6, fx.duration - 1.4),
    life: [0.5, 1.0],
    from3d: { shape: 'box', w: 1.45 * R, h: 0.85 * R, d: 0.12 * R, at: [0, -0.05 * R, 0.08 * R] },
    dir: 0.0, spread: 0.5, speed: [0.10 * k, 0.5 * k], drag: 1.5, gravityZ: -0.06 * k,
    size: [0.05, 0.095],
    sizeOver: keys([0, 0.3], [0.25, 1], [1, 0.15]),
    alphaOver: keys([0, 0], [0.16, 1], [0.72, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.7,
  });

  fx.sound('wind', { volume: 0.16, pitch: 0.85 });
}

export default defineEffect({
  id: 'shadow.picket-fence-sweep',
  title: 'Picket shadows sweeping across snow',
  category: 'shadow',
  use: 'Place behind a picket fence in a snowy yard as low winter sun sweeps long fence shadows across the snow.',
  find: {
    en: ['picket shadows sweeping across snow', 'fence shadows on snow', 'long picket fence shadow sweeping', 'winter sun fence shadows', 'snowy yard picket shadow'],
    zh: ['栅栏影子扫过雪地', '雪地上的篱笆长影', '冬日栅栏投影', '雪地木栅栏影子'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: 3.6,
  extent: 2.5,
  extentMax: 2.9,
  kind: 'shadow',
  objects: ['snow', 'fence'],
  params: {
    radius: { default: 2.4, min: 2.0, max: 2.8, about: 'Radius of the snow patch in units.' },
    span: { default: 2.9, min: 2.0, max: 3.4, about: 'Full length of the picket fence standing at the back of the snow.' },
    pickets: { default: 8, min: 4, max: 12, about: 'Number of pickets in the fence and shadow stripes it casts.' },
    reach: { default: 2.2, min: 1.0, max: 2.8, about: 'How far the picket shadows reach across the snow in units.' },
    slant: { default: 0.62, min: 0.12, max: 1.0, about: 'How far the shadow tips lean sideways as the light sweeps.' },
    height: { default: 0.58, min: 0.35, max: 0.8, about: 'Height of the fence above the snow.' },
    shade: { default: 0.78, min: 0.4, max: 0.95, about: 'Darkness of the shadows on the snow.' },
    softness: { default: 0.55, min: 0.1, max: 1, about: 'How soft the shadow edges are toward their tips.' },
    drift: { default: 10, min: 0, max: 24, about: 'Snow crystals drifting across the snow per second; 0 for none.' },
  },
  variants: {
    amber: {
      about: 'A warm low sun stretches tall picket shadows far across deep blue snow.',
      colors: ['#ffd38a', '#3b3f7a', '#fff4d6', '#ffb45c'],
      speed: 0.85,
      params: { reach: 2.7, slant: 0.95, pickets: 10, shade: 0.82, height: 0.72 },
    },
    whiteout: {
      about: 'Drifting powder softens pale, short shadows during a light flurry.',
      colors: ['#c7d7e2', '#7c93a8', '#f2f7fb', '#eaf3ff'],
      speed: 1.15,
      params: { softness: 1, shade: 0.48, drift: 24, slant: 0.32, reach: 1.3, pickets: 6, span: 2.2 },
    },
    moonlit: {
      about: 'A slender row of four pickets throws long blue-violet shadows by moonlight.',
      colors: ['#9a9be8', '#2c2a5a', '#d9d6ff', '#7f86e0'],
      speed: 0.78,
      params: { pickets: 4, span: 2.0, reach: 2.8, height: 0.72, slant: 0.45, drift: 4, softness: 0.7 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
