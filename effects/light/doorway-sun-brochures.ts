import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { doorwayBrochure, doorwaySunFloor, doorwaySunShaft } from '../../shapes/doorway-sun-brochures.ts';

type Params = 'brochures' | 'size' | 'spacing' | 'bandWidth' | 'slant' | 'travel' | 'motes' | 'haze';

const DURATION = 3.6;

/**
 * One folded leaflet standing open toward the viewer: two thin panels hinged along a spine at the back.
 * Local axes are right, away and up, standing on the floor at height zero, one unit tall.
 */
function foldSolid(): { kind: 'custom'; positions: number[]; indices: number[] } {
  const pw = 0.34;
  const fold = 0.48;
  const spineX = 0;
  const spineY = 0.10;
  const half = 0.0225;
  const positions: number[] = [];
  const indices: number[] = [];
  const addQuad = (a: number[], b: number[], c: number[], d: number[], out: number[]): void => {
    const ux = b[0]! - a[0]!;
    const uy = b[1]! - a[1]!;
    const uz = b[2]! - a[2]!;
    const vx = c[0]! - a[0]!;
    const vy = c[1]! - a[1]!;
    const vz = c[2]! - a[2]!;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const base = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    if (nx * out[0]! + ny * out[1]! + nz * out[2]! < 0) indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    else indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  for (const dir of [-1, 1]) {
    const ux = dir * Math.cos(fold);
    const uy = -Math.sin(fold);
    const nx = -uy;
    const ny = ux;
    const at = (s: number, d: number, z: number): number[] => [
      spineX + ux * s + nx * d, spineY + uy * s + ny * d, z,
    ];
    const pos = half;
    const neg = -half;
    addQuad(at(0, pos, 0), at(pw, pos, 0), at(pw, pos, 1), at(0, pos, 1), [nx, ny, 0]);
    addQuad(at(0, neg, 0), at(pw, neg, 0), at(pw, neg, 1), at(0, neg, 1), [-nx, -ny, 0]);
    addQuad(at(pw, neg, 0), at(pw, pos, 0), at(pw, pos, 1), at(pw, neg, 1), [ux, uy, 0]);
    addQuad(at(0, neg, 0), at(0, pos, 0), at(0, pos, 1), at(0, neg, 1), [-ux, -uy, 0]);
    addQuad(at(0, neg, 1), at(pw, neg, 1), at(pw, pos, 1), at(0, pos, 1), [0, 0, 1]);
    addQuad(at(0, neg, 0), at(pw, neg, 0), at(pw, pos, 0), at(0, pos, 0), [0, 0, -1]);
  }
  return { kind: 'custom', positions, indices };
}

const BROCHURE = foldSolid();

interface Leaflet {
  x: number;
  depth: number;
  yaw: number;
  tilt: number;
  h: number;
  style: number;
}

function compose(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const H = p.size * k;
  const n = Math.max(2, Math.round(p.brochures));
  const spacing = p.spacing * H;
  const mid = (n - 1) / 2;
  const jitter = 0.05 * H;
  const rowHalf = mid * spacing + 0.34 * H + jitter;
  const bandW = p.bandWidth * 0.5 * k;
  const slant = p.slant;
  const quadW = (rowHalf + 2 * bandW + 0.20 * H) * 1.28;
  const quadD = 0.60 * H * 1.25;

  // The light front coordinate a = x + slant * y: it enters left of the display and leaves to the right.
  const cStart = -(rowHalf + bandW + 0.06 * H);
  const cEnd = -cStart;
  const U0 = 0.10;
  const travel = Math.max(0.05, p.travel);
  const progress = (u: number): number => {
    if (calm) return 0.5 + 0.06 * Math.sin(TAU * u);
    return ease.smooth(clamp01((u - U0) / travel));
  };
  const c = (u: number): number => cStart + (cEnd - cStart) * progress(u);
  const show = (u: number): number => ease.smooth(fade(0.12, 0.22)(u));
  const phase = fx.rand.range(0, TAU);

  // The brochures stand in a row, staggered in depth and fanned slightly, each with its own cover design.
  const leaves: Leaflet[] = [];
  for (let i = 0; i < n; i++) {
    const s = n > 1 ? 2 * (i / (n - 1)) - 1 : 0;
    const x = s * (rowHalf - 0.34 * H - jitter) + fx.rand.range(-jitter, jitter);
    const zig = i % 2 === 0 ? -1 : 1;
    const depth = zig * (0.32 + 0.10 * fx.rand.next()) * H - s * 0.08 * H;
    const yaw = -s * 0.20 + fx.rand.range(-0.10, 0.10);
    const tilt = fx.rand.range(-0.045, 0.045);
    const h = H * (0.93 + 0.10 * fx.rand.next());
    leaves.push({ x, depth, yaw, tilt, h, style: i % 2 });
  }

  // 1. Warm doorway light sliding across the floor boards (ground layer).
  const slopeFloor = slant * (quadD / quadW);
  fx.shape(doorwaySunFloor, {
    name: 'floorLight',
    space: 'ground',
    pos: [0, 0],
    size: [quadW, quadD],
    color: 'gold',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.34 : 0,
    alpha: (u: number) => show(u),
    p: {
      center: (u: number) => c(u) / quadW,
      width: (u: number) => (bandW / quadW) * show(u),
      slope: slopeFloor,
      boards: 6.5,
      phase,
    },
  });

  // 2. The shaft of sunlit dust in the air, leaning with the same front: a volume with a shape fallback.
  const beamMidY = 0.82 * H;
  const beamH = 0.92 * H;
  const beamW = bandW * 1.25;
  const beamShow = (u: number): number => show(u) ** 4;
  fx.shape(doorwaySunShaft, {
    name: 'sunBand',
    dur: DURATION,
    rot: Math.atan(slant),
    pos: (u: number): Vec2 => [c(u) - slant * beamMidY, beamMidY * show(u)],
    size: [(u: number) => beamW * show(u), (u: number) => beamH * show(u)],
    alpha: beamShow,
    color: 'gold',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.52 : 0.12,
    p: { phase, haze: p.haze },
  });

  // 3. The standing brochures: real folded solids, staggered in depth, with painted cover fallbacks for 2D hosts.
  for (const leaf of leaves) {
    const aMid = leaf.x + slant * 0.5 * leaf.h;
    const tPass = clamp01((aMid - cStart) / (cEnd - cStart));
    const uPeak = U0 + tPass * travel;
    const passW = Math.max(0.12, (bandW / (cEnd - cStart)) * travel * 2.0);
    const bell = (u: number): number => {
      if (calm) return 0.55 + 0.22 * Math.sin(TAU * u + tPass * 5.2);
      const q = clamp01(1 - Math.abs(u - uPeak) / passW);
      return q * q * (3 - 2 * q);
    };
    fx.mesh({
      name: 'brochures',
      geometry: BROCHURE,
      pos: [leaf.x, leaf.depth, 0],
      size: (u: number) => leaf.h * show(u),
      rot: leaf.yaw,
      tilt: leaf.tilt,
      variation: 0,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.58,
      emissive: soft ? 0.16 : 0.05,
      fallback: {
        shape: doorwayBrochure,
        spec: {
          name: 'brochures',
          color: 'primary',
          color2: 'secondary',
          color3: 'accent',
          glow: soft ? 0.16 : 0,
          pos: (u: number): Vec2 => [leaf.x, 0.5 * leaf.h * show(u)],
          size: [(u: number) => 0.36 * leaf.h * show(u), (u: number) => 0.5 * leaf.h * show(u)],
          p: {
            center: (u: number) => (c(u) - leaf.x) / (0.36 * leaf.h),
            band: bandW / (0.36 * leaf.h),
            slope: slant * (0.5 / 0.36),
            phase: phase + tPass * 2.4,
            style: leaf.style,
          },
        },
      },
    });
    // A warm light rides the same front so the solid leaflets pick up the band as it passes.
    fx.light({
      name: 'sunBand',
      color: 'gold',
      pos: [leaf.x, 0.56 * leaf.h, 0.44 * leaf.h],
      radius: 1.55 * leaf.h,
      intensity: (u: number) => (calm ? 0.9 : 1.55) * bell(u) * show(u),
    });
  }

  // 4. Dust motes drifting through the sunlit air in three dimensions.
  const emitMax = Math.max(0.5, DURATION * 0.94 - 1.06 - U0 * DURATION);
  const emit = Math.min(Math.max(0.5, DURATION * travel * 0.78), emitMax);
  fx.field({
    name: 'motes',
    sprite: 'mote',
    at: U0 * DURATION,
    count: Math.max(4, Math.round(p.motes * 1.8 * fx.intensity * (calm ? 0.55 : 1))),
    emit,
    life: [0.62, 1.05],
    from3d: { shape: 'box', w: quadW * 0.86, h: H * 1.25, d: 1.0 * H, at: [0, H * 0.62, 0] },
    dir: Math.PI / 2,
    spread: 1.05,
    speed: [0.025 * k, (calm ? 0.07 : 0.13) * k],
    gravity: -0.16 * k,
    drag: 0.8,
    size: [0.032 * k, 0.062 * k],
    sizeOver: keys([0, 0.55], [0.25, 1], [0.75, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 0.9], [0.68, 0.62], [1, 0]),
    color: ['core', 'gold', 'accent'],
    glow: soft ? 0.78 : 0.32,
    flow: { strength: 0.10 * k, scale: 0.65, scroll: calm ? 0.2 : 0.45, z: 0.12 },
  });

  fx.sound('sweep', { volume: calm ? 0.10 : 0.12, pitch: 0.72, at: 0.24 });
  fx.sound('sparkle', { volume: calm ? 0.05 : 0.065, pitch: 0.85, at: (U0 + travel * 0.55) * DURATION });
}

export default defineEffect({
  id: 'light.doorway-sun-brochures',
  title: 'Doorway sunlight across brochures',
  category: 'light',
  use: 'Place at the foot of a standing row of brochures in a lobby or lobby window as a low shaft of doorway sunlight sweeps across their covers.',
  find: {
    en: ['doorway sunlight sweeping across brochures', 'sunbeam moving over standing leaflets', 'warm sun crossing brochure display', 'low sunlight sliding over pamphlets', 'golden doorway light over brochures'],
    zh: ['门缝阳光扫过宣传册', '阳光掠过立着的宣传页', '门口暖阳扫过折页', '日光扫过册子展示架', '低角度阳光横过小册子'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.75,
  extentMax: 4.7,
  center: [0, 0.5],
  kind: 'lightcast',
  objects: ['brochures'],
  params: {
    brochures: { default: 4, min: 2, max: 5, about: 'Number of folded brochures standing in the display.' },
    size: { default: 0.96, min: 0.68, max: 1.16, about: 'Height of each standing brochure in units; the row and shaft grow with it.' },
    spacing: { default: 0.74, min: 0.56, max: 0.92, about: 'Centre-to-centre spacing between brochures in brochure heights.' },
    bandWidth: { default: 0.50, min: 0.30, max: 0.82, about: 'Width of the sunlit band sweeping across the brochures in units.' },
    slant: { default: 0.3, min: 0.06, max: 0.55, about: 'Sideways lean of the doorway light per unit of height.' },
    travel: { default: 0.66, min: 0.44, max: 0.84, about: 'Share of the play the light takes to cross the display.' },
    motes: { default: 14, min: 5, max: 30, about: 'Dust motes drifting through the sunlit air; 5 for a sparse beam.' },
    haze: { default: 0.62, min: 0.25, max: 1, about: 'Strength of the dusty shaft of light in the air.' },
  },
  variants: {
    lateAfternoon: {
      about: 'A slow low amber shaft sweeps across four tall leaflets with thick dust hanging in the beam.',
      colors: ['#ffb04a', '#5c2f1a', '#ffd98a', '#fff6e0'],
      speed: 0.82,
      glow: 1.1,
      params: { brochures: 4, size: 1.04, spacing: 0.78, bandWidth: 0.64, slant: 0.48, travel: 0.76, motes: 22, haze: 0.9 },
    },
    morningRush: {
      about: 'A quick narrow beam of pale morning sun darts over two small brochures with only a few motes.',
      colors: ['#ffe6a3', '#6b4a2b', '#fff7c2', '#fffdf5'],
      speed: 1.35,
      params: { brochures: 2, size: 0.72, spacing: 0.62, bandWidth: 0.34, slant: 0.14, travel: 0.45, motes: 7, haze: 0.4 },
    },
    crowdedStand: {
      about: 'A broad hazy doorway beam drifts slowly across a crowded rack of five leaflets with dust everywhere.',
      colors: ['#ffcc66', '#4a3a2c', '#ffe9a8', '#fffaf0'],
      speed: 0.8,
      params: { brochures: 5, size: 0.94, spacing: 0.86, bandWidth: 0.74, slant: 0.36, travel: 0.82, motes: 30, haze: 1 },
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
