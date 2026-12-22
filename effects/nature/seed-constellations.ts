import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Role, Vec3 } from '../../core/index.ts';
import { seedStar } from '../../shapes/seed-star.ts';

/** Seconds the whole omen plays; every layer is gone a little before the end. */
const DURATION = 3.4;
/** Seconds the finished constellation takes to shrink away. */
const OUT = 0.42;

/** Normalized sockets of an original seed-sprig star figure: a zigzag stem and a small upper branch. */
const SHAPE: readonly (readonly [number, number])[] = [
  [-0.80, -0.58], [-0.45, -0.31], [-0.24, 0.02], [-0.50, 0.37], [-0.06, 0.41],
  [0.15, 0.07], [0.50, 0.20], [0.85, 0.48], [0.28, 0.60], [-0.06, 0.80],
];
/** Signed depth of each socket in the figure, in units of the depth parameter. */
const ZPAT: readonly number[] = [0.38, -0.52, 0.14, 0.64, -0.2, -0.72, 0.45, 0.78, -0.36, 0.56];
/** Chain sockets joined in order; sockets 8 and 9 hang off the stem as an upper branch. */
const CHAIN_END = 7;
/** The grain, its rim and its halo take these roles in turn around the figure, so every role is painted. */
const GRAIN: readonly Role[] = ['core', 'primary', 'accent', 'secondary'];
const RIM: readonly Role[] = ['primary', 'accent', 'core', 'primary'];
const HALO: readonly Role[] = ['accent', 'secondary', 'primary', 'core'];

type Param = 'stars' | 'spread' | 'seeds' | 'seedSize' | 'linkWidth' | 'gather' | 'twinkle' | 'rise';

/** How far the sockets lean toward and away from the viewer, in effect units. */
const DEPTH = 0.78;

/** A straight polyline through 3D points, sampled by s in 0..1. */
function polyline(pts: readonly Vec3[]): (s: number) => Vec3 {
  const last = pts.length - 1;
  return (s: number): Vec3 => {
    const f = clamp01(s) * last;
    const i = Math.min(last - 1, Math.floor(f));
    const t = f - i;
    const a = pts[i] as Vec3;
    const b = pts[i + 1] as Vec3;
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  };
}

export default defineEffect({
  id: 'nature.seed-constellations',
  title: 'Floating seeds form constellations',
  category: 'nature',
  use: 'Place in a night sky or open meadow when floating seeds should rise, drift and stitch themselves into a glowing constellation.',
  find: {
    en: ['floating seeds form constellations', 'seeds drift into star patterns', 'glowing seeds stitch a constellation', 'drifting seeds gather into a star figure', 'seed starlight constellation'],
    zh: ['漂浮的种子组成星座', '种子聚成星图', '发光种子结成星座', '种子飘成星辰图案'],
  },
  events: [],
  timing: 'once',
  duration: DURATION,
  extent: 1.8,
  extentMax: 2.55,
  kind: 'motes',
  objects: [],
  params: {
    stars: { default: 9, min: 5, max: 10, about: "Number of seeds that settle into the constellation's star sockets." },
    spread: { default: 1.32, min: 0.85, max: 1.75, about: 'Half-size of the constellation figure in units.' },
    seeds: { default: 72, min: 28, max: 130, about: 'Loose seeds drifting through the field.' },
    seedSize: { default: 0.075, min: 0.045, max: 0.105, about: 'Size of each drifting seed and its star halo.' },
    linkWidth: { default: 0.072, min: 0.036, max: 0.1, about: 'Thickness of the lines joining the star seeds.' },
    gather: { default: 1.1, min: 0.6, max: 1.6, about: 'Seconds the drifting seeds take to settle into their star sockets.' },
    twinkle: { default: 1, min: 0.4, max: 1.6, about: 'How strongly the formed stars shimmer and flare on arrival.' },
    rise: { default: 0.22, min: 0.06, max: 0.5, about: 'Upward lift of the floating seeds, in units per second squared.' },
  },
  variants: {
    denseSky: {
      about: 'A crowded teal-green sky of many seeds stitching a wide, bright ten-star figure.',
      colors: ['#7df0c0', '#1e7f7a', '#e8ffb0', '#f6fff0'], speed: 1.05,
      params: { stars: 10, spread: 1.55, seeds: 126, seedSize: 0.07, linkWidth: 0.085, gather: 1, twinkle: 1.4 },
    },
    sparseDrift: {
      about: 'A calm violet handful of seeds settling slowly into a small, fine figure.',
      colors: ['#7b5cff', '#3a2a9a', '#e0b8ff', '#f2ecff'], speed: 0.85,
      params: { stars: 5, spread: 1.16, seeds: 64, seedSize: 0.08, linkWidth: 0.06, gather: 1.45, twinkle: 0.75, rise: 0.15 },
    },
    goldBloom: {
      about: 'Warm golden seeds swirl upward quickly and snap into a bright ten-star figure.',
      colors: ['#ffb02d', '#c04a20', '#fff07a', '#fffbe0'], speed: 1.15,
      params: { stars: 10, spread: 1.4, seeds: 92, seedSize: 0.082, linkWidth: 0.074, gather: 0.68, twinkle: 1.5, rise: 0.42 },
    },
    moonlit: {
      about: 'Pale blue-white seeds drift deep in space into a slow, cool constellation.',
      colors: ['#2f8fff', '#2735b0', '#6fd6ff', '#eefaff'], speed: 0.9,
      params: { stars: 8, spread: 1.3, seeds: 84, seedSize: 0.082, linkWidth: 0.072, gather: 1.25, twinkle: 0.85, rise: 0.16 },
    },
  },
  build(fx) {
    const { stars, spread, seeds, seedSize, linkWidth, gather, twinkle, rise } = fx.p as Record<Param, number>;
    const depth = DEPTH;
    const n = Math.max(5, Math.min(10, Math.round(stars)));
    const k = Math.sqrt(fx.intensity);
    const density = fx.intensity;
    const calm = fx.reduced === true;
    const motion = calm ? 0 : 1;
    const shimmer = twinkle * (calm ? 0.35 : 1);
    const S = spread * k;
    const D = DURATION;
    const endAt = D - 0.16;
    const fieldDur = D - OUT;

    // The whole figure turns and mirrors a little from play to play.
    const rot = fx.rand.range(-0.22, 0.22);
    const mir = fx.rand.sign();
    const cr = Math.cos(rot);
    const sr = Math.sin(rot);
    const SOCK: Vec3[] = SHAPE.map(([px, py], i) => {
      const x = px * mir * S;
      const y = py * S;
      return [x * cr - y * sr, x * sr + y * cr, (ZPAT[i] ?? 0) * depth * k];
    });

    // Sockets in use: the chain clipped to the chosen star count, then the upper branch off the stem.
    const chainN = Math.min(n, CHAIN_END + 1);
    const chainPts: Vec3[] = SOCK.slice(0, chainN);
    const branchPts: Vec3[] = n > CHAIN_END + 1 ? [SOCK[4] as Vec3, ...SOCK.slice(CHAIN_END + 1, n)] : [];

    // ---- Loose seeds drifting through the whole volume: planar from for the 2D view, flight depth in space.
    const seedLife: [number, number] = [1.9, 2.3];
    fx.sprites({
      name: 'seeds',
      sprite: 'spark',
      count: Math.round(seeds * density),
      emit: Math.max(0.2, fieldDur - seedLife[1]),
      life: seedLife,
      from: { shape: 'box', at: [0, 0.03], w: 1.7 * S, h: 1.6 * S },
      flight: { from3d: { shape: 'sphere', at: [0, 0.03, 0], r: 0.95 * S }, tilt: 0.32, dragZ: 0.55, flowZ: 0.12 },
      speed: [0.02, 0.16],
      gravity: -rise,
      drag: 0.55,
      size: [0.8 * seedSize * k, 1.12 * seedSize * k],
      sizeOver: keys([0, 0], [0.14, 1], [0.74, 1], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.82, 1], [1, 0.35]),
      aspect: [1.25, 1.85],
      rot: [0, TAU],
      spin: [-0.7, 0.7],
      wobble: { amp: 0.07, freq: 1.6 },
      color: ['primary', 'secondary', 'accent', 'core'],
      glow: 0.8,
    });

    // ---- Constellation lines drawn from star socket to star socket through space.
    const linkWeight = k * (0.95 * linkWidth + 0.02 * fx.look.solid + 0.006 * fx.look.theme.pixel);
    const render = (t: number): number => 1 - ease.smooth(clamp01((t - (D - OUT)) / (OUT - 0.16)));
    const link = (pts: readonly Vec3[], at: number, span: number): void => {
      if (pts.length < 2) return;
      const path = polyline(pts);
      const dur = Math.max(0.05, endAt - at);
      fx.ribbon({
        name: 'links',
        at,
        dur,
        segments: (pts.length - 1) * 8,
        path: (s) => path(s),
        head: (u) => ease.out(clamp01((u * dur) / span)),
        tail: () => 0,
        width: (u) => {
          const t = at + u * dur;
          const grow = ease.outCubic(clamp01((t - at) / 0.12));
          return linkWeight * grow * render(t);
        },
        taper: (s) => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.4),
        color: ['secondary', 'primary', 'accent', 'core'],
        glow: 1,
      });
    };
    const chainAt = gather * 0.8;
    const chainSpan = 0.72;
    link(chainPts, chainAt, chainSpan);
    if (branchPts.length >= 2) link(branchPts, chainAt + 0.16, 0.5);

    // ---- Star seeds: drifting seeds that glide into their sockets, flare, twinkle and twirl out.
    const starSize = seedSize * k;
    const baseHalo = starSize * 3.6;
    const scatter: Vec3[] = [];
    const starPhase: number[] = [];
    const starSpin: number[] = [];
    const starArrive: number[] = [];
    const starScale: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = fx.rand.angle();
      const rad = S * fx.rand.range(0.7, 1.04);
      scatter.push([Math.cos(a) * rad, Math.sin(a) * rad * 0.98 - 0.05 * S, depth * k * fx.rand.range(-1.1, 1.1)]);
      starPhase.push(fx.rand.angle());
      starSpin.push(fx.rand.range(-1.1, 1.1));
      starArrive.push(gather * (0.72 + 0.28 * ((i / Math.max(1, n - 1)) * 0.6 + fx.rand.next() * 0.4)));
      starScale.push(fx.rand.range(0.84, 1.16));
    }
    const stateAt = (i: number, t: number): { x: number; y: number; z: number; size: number; rot: number; flair: number } => {
      const sock = SOCK[i] as Vec3;
      const sc = scatter[i] as Vec3;
      const phase = starPhase[i] as number;
      const arrive = starArrive[i] as number;
      const begin = 0.03 + i * 0.012;
      const g = calm ? 1 : ease.inOut(clamp01((t - begin) / Math.max(0.05, arrive - begin)));
      const dx = sock[0] - sc[0];
      const dy = sock[1] - sc[1];
      const arc = Math.sin(Math.PI * g) * motion;
      const bob = (0.34 + 0.66 * g) * motion;
      const x = lerp(sc[0], sock[0], g) - dy * 0.18 * arc + Math.sin(t * 1.7 + phase) * 0.032 * bob;
      const y = lerp(sc[1], sock[1], g) + dx * 0.18 * arc + Math.cos(t * 1.3 + phase * 1.4) * 0.028 * bob;
      const z = lerp(sc[2], sock[2], g) + Math.sin(t * 1.1 + phase) * 0.045 * bob;
      const settle = ease.out(clamp01(t / 0.3));
      const wave = Math.sin(t * 2.5 + phase * 2.3);
      const flare = Math.exp(-Math.pow((t - arrive) / 0.15, 2));
      const out = render(t);
      const size = Math.max(0.0001, baseHalo * (starScale[i] as number) * settle * out * (0.86 + 0.22 * shimmer * wave + 0.38 * shimmer * flare));
      const spin = phase + t * (starSpin[i] as number) * (0.35 + 0.65 * (1 - g));
      const flair = clamp01(shimmer * (0.55 * flare + 0.22 * (0.5 + 0.5 * wave)));
      return { x, y, z, size, rot: spin, flair };
    };
    for (let i = 0; i < n; i++) {
      const atT = 0.03 + i * 0.012;
      const durT = D - atT;
      fx.shape(seedStar, {
        name: 'stars',
        at: atT,
        dur: durT,
        pos: (u) => {
          const s = stateAt(i, atT + u * durT);
          return [s.x, s.y, s.z];
        },
        size: (u) => stateAt(i, atT + u * durT).size,
        rot: (u) => stateAt(i, atT + u * durT).rot,
        color: GRAIN[i % 4] ?? 'core',
        color2: RIM[i % 4] ?? 'primary',
        color3: HALO[i % 4] ?? 'accent',
        glow: 0.9,
        p: { flair: (u) => stateAt(i, atT + u * durT).flair },
      });
    }

    // ---- Sparkling dust twinkling among the formed stars.
    const glintAt = gather * 0.72;
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      count: Math.round(n * 8 * density),
      at: glintAt,
      dur: D - glintAt,
      emit: Math.max(0.2, fieldDur - 0.85 - glintAt),
      life: [0.45, 0.85],
      from: { shape: 'box', at: [0, 0.02], w: 1.75 * S, h: 1.65 * S },
      flight: { from3d: { shape: 'sphere', at: [0, 0.02, 0], r: 0.95 * S }, tilt: 0.25, dragZ: 0.8, flowZ: 0.1 },
      speed: [0.01, 0.07],
      gravity: -0.04,
      drag: 0.8,
      size: [0.03 * k, 0.062 * k],
      sizeOver: keys([0, 0], [0.18, 1], [0.7, 0.95], [1, 0]),
      alphaOver: keys([0, 0.35], [0.15, 1], [0.65, 0.85], [1, 0.3]),
      spin: [-1.2, 1.2],
      color: ['accent', 'primary', 'secondary', 'core'],
      glow: 0.95,
    });

    fx.sound('sparkle', { at: gather * 0.85, volume: 0.55 });
    fx.sound('chime', { at: Math.min(endAt - 0.5, chainAt + chainSpan), volume: 0.35 });
  },
});
