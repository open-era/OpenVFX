import { defineEffect, keys } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';

const sites = [[-0.36, 0.52, 1], [1.91, -0.34, 0.75], [-2, -0.51, 0.78],
  [1.17, 0.95, 0.62], [0.39, -0.91, 0.93], [-1.71, 0.98, 0.6], [2.08, 0.62, 0.52]];

// Built in space: each burst sits at a true world depth (its old depth factor becomes z), every spoke leaves the
// flash on its own 3D direction, and the bloom and cross glints hang at the ignition point in depth.
const DEPTH_Z = 1.6;
// Drag chosen so a streak's travel over its life matches the original ease-out head path.
const DRAG = 3.5;
// A small sky sag, so scene gravity still bends the spray (and can be turned off).
const GRAVITY = 0.35;
// The original trail stretches to head*(1 - u^2) of its reach, peaking at this share.
const LEN_PEAK = 0.665;
// Mark geometry at aspect 1: the diamond mark is 1.72 across both ways.
const MARK_WIDTH = 1.72;
// The soft edge of a light theme trims the spindle's flanks; widen the drawn needle a little so its weight matches
// the original ribbon without changing its length.
const RAY_FAT = 1.25;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** Sprite size is enlarged for small marks in flat themes (look.chunk); undo it so authored thickness holds. */
function unboost(size: number, chunk: number): number {
  let out = size;
  for (let k = 0; k < 3; k += 1) out = size / (1 + (chunk - 1) * clamp01((0.8 - out) / 0.5));
  return out;
}

export default defineEffect({
  id: 'light.distant-streak-bursts',
  title: 'Distant bursts of light streaks',
  category: 'light',
  use: 'Place above a far skyline to show a volley of small flashes throwing out bright, needle-like trails.',
  find: {
    en: ['distant bursts light streaks', 'faraway flashes on the horizon', 'distant sky barrage', 'small bursts of light trails', 'far off starbursts'],
    zh: ['远处光束爆发', '远方天际闪光', '远景放射光迹', '夜空中接连闪耀的光芒'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 1.28,
  extent: 3.4,
  extentMax: 4.65,
  kind: 'spray',
  objects: [],
  elemental: true,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of separate flashes across the sky.' },
    spread: { default: 1, min: 0.68, max: 1.32, about: 'Spacing between the burst centres.' },
    rays: { default: 10, min: 6, max: 14, about: 'Number of streaks radiating from each flash.' },
    reach: { default: 1.32, min: 0.82, max: 1.65, about: 'How far the longest streaks travel.' },
    width: { default: 0.21, min: 0.13, max: 0.26, about: 'Thickness of each streak at its bright tip.' },
    cadence: { default: 0.42, min: 0.26, max: 0.62, about: 'Seconds from the first ignition to the last.' },
    flare: { default: 0.95, min: 0.5, max: 1.16, about: 'Length of the horizontal glint at each ignition.' },
  },
  variants: {
    horizon: { about: 'A wide band of tiny amber bursts for action well behind the player.', colors: ['#ffbb59', '#e35233', '#fff4bc'], params: { count: 7, spread: 1.28, reach: 1.05, rays: 8, width: 0.2 } },
    salvo: { about: 'Three tightly grouped blue-white flashes break almost together.', colors: ['#68eaff', '#4e78f8', '#b2fff4'], params: { count: 3, spread: 0.72, cadence: 0.26, reach: 1.5, rays: 14 } },
    silent: { about: 'Slow violet pinpricks with long glints for a quiet night sky.', colors: ['#c69cff', '#794eff', '#ffb4f2'], speed: 0.7, volume: 0, params: { cadence: 0.54, rays: 6, flare: 1.16, width: 0.23 } },
  },
  reduced(fx) {
    const { count, spread, flare, width, reach } = fx.p;
    for (let i = 0; i < Math.round(count); i++) {
      const [x, y, depth] = sites[i] as [number, number, number];
      for (let j = 0; j < 3; j++) {
        const a = j * Math.PI / 3;
        const r = depth * (j === 0 ? flare * 1.48 : reach * 0.48);
        fx.ribbon({
          segments: 8,
          name: j === 0 ? 'glints' : j === 1 ? 'needles' : 'streaks',
          at: i * 0.04, dur: 0.86, glow: 0.6,
          width: keys([0, 0], [0.32, 2 * width * depth * Math.sqrt(fx.intensity)], [1, 0]),
          color: ['secondary', j === 1 ? 'accent' : 'primary', 'core', 'primary', 'secondary'],
          taper: s => 1 - Math.abs(2 * s - 1),
          path: s => [x * spread + r * Math.cos(a) * (2 * s - 1), y * spread + r * Math.sin(a) * (2 * s - 1)],
        });
      }
    }
    fx.sound('hit', { volume: 0.22, pitch: 0.68 });
  },
  build(fx) {
    const { count, spread, rays, reach, width, cadence, flare } = fx.p;
    const n = Math.round(count);
    const power = Math.sqrt(fx.intensity);
    const weight = width * (1 + 0.13 * fx.look.solid) * power;
    const chunk = fx.look.chunk;
    // Soft edges trim a mark's coloured core; widen the marks a touch in those looks so their drawn weight matches
    // the original ribbon, keeping every length the same.
    const widen = fx.look.edge > 0.2 ? 1.18 : 1;
    // Interleave the near and far points so the eye never follows a straight sweep.
    for (let i = 0; i < n; i++) {
      const [sx, sy, depth] = sites[i] as [number, number, number];
      const x = (sx + fx.rand.range(-0.1, 0.1)) * spread;
      const y = (sy + fx.rand.range(-0.16, 0.16)) * spread;
      const z = (depth - 0.78) * DEPTH_Z * spread;
      const at = cadence * i / (n - 1);
      const phase = fx.rand.range(0, Math.PI);
      const radius = depth * reach;
      const w = weight * Math.sqrt(depth);
      const spokes = Math.max(4, Math.round(rays * power * (0.6 + 0.4 * depth)));

      // Spokes radiate in 3D from the burst at [x, y, z]; the flat hosts draw the same angles and distances as the
      // planar projection. velocityStretch turns each needle along its projected velocity, so it reads right at
      // every camera angle and stays in plane with true foreshortening in the floor view.
      for (let j = 0; j < spokes; j++) {
        const angle = phase + (j + fx.rand.range(-0.29, 0.29)) * Math.PI * 2 / spokes;
        const bright = (i + j) % 3 === 0;
        const distance = radius * (bright ? fx.rand.range(0.87, 1.06) : fx.rand.range(0.44, 0.86));
        const thickness = w * fx.rand.range(0.72, 1.18);
        const start = at + fx.rand.range(0.01, 0.065);
        const dur = bright ? fx.rand.range(0.48, 0.56) : fx.rand.range(0.32, 0.48);
        const ink: readonly Role[] = bright
          ? ['secondary', 'accent', 'accent', 'core']
          : j % 2 === 0 ? ['primary', 'secondary', 'secondary', 'core'] : ['secondary', 'primary', 'primary', 'core'];
        // Speed at the drag whose distance at the end of life equals `distance`.
        const speed = distance * DRAG / (1 - Math.exp(-DRAG * dur));
        const drawW = thickness * RAY_FAT * widen;
        // A needle's length over its thickness matches the old trail's peak shape (head*(1-u^2) of its reach).
        const ratio = (LEN_PEAK * distance) / drawW;
        // velocityStretch is used only to turn the spindle along its projected velocity (3D too), at a nearly
        // constant length: its tiny amount leaves the aspect within a few percent over the life.
        const amount = 0.05;
        const aspectAt = (u: number): number => ratio * (1 + amount * speed * Math.exp(-DRAG * u * dur));
        const size0 = unboost(drawW / MARK_WIDTH, chunk);
        const sizeOver = (u: number): number => {
          const len = (1 - Math.pow(1 - u, 3)) * (1 - u * u) * distance;
          return Math.max(0, len / (drawW * aspectAt(u)));
        };
        fx.sprites({
          name: bright ? 'needles' : 'streaks', sprite: 'diamond', count: 1,
          at: start, life: dur,
          from: { shape: 'point', at: [x, y] },
          flight: { from3d: { shape: 'sphere', at: [x, y, z], r: 0 }, dragZ: DRAG },
          dir: angle, spread: 0, speed, gravity: GRAVITY, drag: DRAG,
          size: size0, sizeOver, aspect: ratio, rot: 'velocity',
          velocityStretch: { amount, max: 1.4 },
          alpha: 1, alphaOver: 1,
          color: [...ink], glow: 0.78,
        });
      }
      // A coloured lens-shaped bloom under the white glint, anchored at ignition in space: a soft outer diamond
      // and a hotter core, so the gradient runs primary/secondary at the tips to accent/core in the middle.
      const bloomPeak = 0.16;
      const bloomLen = 2 * flare * depth * (1.75 - bloomPeak);
      const bloomWide = 3.5 * w * widen;
      const bloomSize = unboost(bloomWide / MARK_WIDTH, chunk);
      const bloomAspect = bloomLen / bloomWide;
      const bloomOver = keys([0, 0], [0.16, 1], [0.5, 0.64], [1, 0]);
      const bloomFlight = { from3d: { shape: 'sphere' as const, at: [x, y, z] as const, r: 0 } };
      fx.sprites({
        name: 'bloom', sprite: 'diamond', count: 1, at, life: 0.49,
        from: { shape: 'point', at: [x, y] }, flight: bloomFlight,
        speed: 0, dir: 0, spread: 0, rot: 0,
        size: bloomSize, sizeOver: bloomOver, aspect: bloomAspect,
        alpha: 1, alphaOver: 1,
        color: ['primary', 'secondary', 'secondary', 'primary'], glow: 0.56,
      });
      fx.sprites({
        name: 'bloom', sprite: 'diamond', count: 1, at, life: 0.49,
        from: { shape: 'point', at: [x, y] }, flight: bloomFlight,
        speed: 0, dir: 0, spread: 0, rot: 0,
        size: bloomSize * 0.5, sizeOver: bloomOver, aspect: bloomAspect,
        alpha: 1, alphaOver: 1,
        color: ['accent', 'core', 'accent'], glow: 0.56,
      });
      // Short cross glint at the source while the rays detach: each arm is a lens diamond with a whitish core.
      const glintPeak = 0.14;
      const glintWide = 1.85 * w * widen;
      const glintSize = unboost(glintWide / MARK_WIDTH, chunk);
      const glintOver = (u: number): number => {
        const wide = u < glintPeak ? 0.216 + (1 - 0.216) * (u / glintPeak)
          : u < 0.4 ? 1 + (0.486 - 1) * ((u - glintPeak) / (0.4 - glintPeak))
          : 0.486 * (1 - (u - 0.4) / 0.6);
        return wide * Math.sqrt(Math.max(0, (1 - u * u) / (1 - glintPeak * glintPeak)));
      };
      for (let axis = 0; axis < 2; axis++) {
        const length = flare * depth * (axis ? 0.38 : 1);
        const full = 2 * length * (1 - glintPeak * glintPeak);
        const glintAspect = full / glintWide;
        const rot = axis ? Math.PI / 2 : 0;
        fx.sprites({
          name: 'glints', sprite: 'diamond', count: 1, at, life: 0.43,
          from: { shape: 'point', at: [x, y] }, flight: bloomFlight,
          speed: 0, dir: 0, spread: 0, rot,
          size: glintSize, sizeOver: glintOver, aspect: glintAspect,
          alpha: 1, alphaOver: 1,
          color: 'accent', glow: 0.88,
        });
        fx.sprites({
          name: 'glints', sprite: 'diamond', count: 1, at, life: 0.43,
          from: { shape: 'point', at: [x, y] }, flight: bloomFlight,
          speed: 0, dir: 0, spread: 0, rot,
          size: glintSize * 0.5, sizeOver: glintOver, aspect: glintAspect,
          alpha: 1, alphaOver: 1,
          color: 'core', glow: 0.88,
        });
      }
    }
    fx.sound('hit', { volume: 0.22, pitch: 0.68 });
  },
});
