import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { castShadow } from '../../shapes/inflated-blade-sway.ts';

type Param = 'height' | 'fat' | 'puff' | 'sway' | 'swings' | 'breeze' | 'puffs' | 'swish';
type Pt = readonly [number, number];

const smooth = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/**
 * Lofted balloon blade: an elliptical pillow cross-section swept up the leaf-shaped profile, narrowing to a
 * rounded tip. Built as a closed solid so it reads as one inflated volume from any angle.
 */
function bladeSolid(H: number, width: number, puff: number): MeshSpec['geometry'] {
  const base = H * 0.27;
  const len = H - base;
  const W = width * (0.9 + 0.25 * puff);
  const thick = W * (0.55 + 0.95 * puff);
  const swell = 0.2 - 0.06 * puff;
  const taper = 0.5 - 0.08 * puff;
  const tip0 = 0.78 + 0.07 * (1 - puff);
  const half = (t: number): number => {
    const neck = 0.36 + 0.64 * smooth(0, swell, t);
    const body = 1 - taper * smooth(swell, tip0, t);
    const dome = t <= tip0 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - tip0) / (1 - tip0)) ** 2));
    return W * neck * body * dome;
  };
  const RINGS = 14;
  const SEG = 10;
  const tMax = 0.985;
  const zs: number[] = [];
  const as: number[] = [];
  const bs: number[] = [];
  for (let j = 0; j < RINGS; j += 1) {
    const t = (j / (RINGS - 1)) * tMax;
    const a = half(t);
    zs.push(base + len * t);
    as.push(a);
    bs.push((thick / 2) * Math.sqrt(Math.max(0, a / W)));
  }
  const slope = (v: number[], j: number): number => {
    const lo = Math.max(0, j - 1), hi = Math.min(RINGS - 1, j + 1);
    return (v[hi]! - v[lo]!) / Math.max(1e-6, zs[hi]! - zs[lo]!);
  };
  const positions: number[] = [];
  const normals: number[] = [];
  for (let j = 0; j < RINGS; j += 1) {
    const a = as[j]!, b = bs[j]!, z = zs[j]!;
    const da = slope(as, j), db = slope(bs, j);
    for (let s = 0; s < SEG; s += 1) {
      const th = (TAU * s) / SEG;
      const c = Math.cos(th), sn = Math.sin(th);
      positions.push(a * c, b * sn, z);
      const nx = b * c;
      const ny = a * sn;
      const nz = -a * db * sn * sn - b * da * c * c;
      const d = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / d, ny / d, nz / d);
    }
  }
  const idx = (j: number, s: number): number => j * SEG + (((s % SEG) + SEG) % SEG);
  const indices: number[] = [];
  for (let j = 0; j < RINGS - 1; j += 1) {
    for (let s = 0; s < SEG; s += 1) {
      const A = idx(j, s), B = idx(j, s + 1), C = idx(j + 1, s + 1), D = idx(j + 1, s);
      indices.push(A, B, C, A, C, D);
    }
  }
  const bottom = positions.length / 3;
  positions.push(0, 0, base);
  normals.push(0, 0, -1);
  for (let s = 0; s < SEG; s += 1) indices.push(bottom, idx(0, s + 1), idx(0, s));
  const apex = positions.length / 3;
  positions.push(0, 0, base + len);
  normals.push(0, 0, 1);
  for (let s = 0; s < SEG; s += 1) indices.push(idx(RINGS - 1, s), idx(RINGS - 1, s + 1), apex);
  return { kind: 'custom', positions, normals, indices };
}

/** Rounded capsule outline of the inflated crossguard, lying across the blade. */
function guardOutline(cz: number, halfLen: number, halfH: number, n = 7): Pt[] {
  const core = Math.max(0.02, halfLen - halfH);
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i += 1) {
    const a = -Math.PI / 2 + (Math.PI * i) / n;
    pts.push([core + Math.cos(a) * halfH, cz + Math.sin(a) * halfH]);
  }
  for (let i = 0; i <= n; i += 1) {
    const a = Math.PI / 2 + (Math.PI * i) / n;
    pts.push([-core + Math.cos(a) * halfH, cz + Math.sin(a) * halfH]);
  }
  return pts;
}

/** Lathe profile of the tied balloon knot and valve stem, fractions of total height. */
const GRIP: readonly Pt[] = [
  [0.0, 0.0], [0.042, 0.006], [0.072, 0.026], [0.09, 0.062], [0.083, 0.096], [0.056, 0.118],
  [0.05, 0.14], [0.066, 0.163], [0.069, 0.186], [0.057, 0.204], [0.046, 0.216], [0.044, 0.245],
];

function build(fx: Fx<Param>) {
  const { height, fat, puff, sway, swings, breeze, puffs, swish } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const H = height * k;
  const W0 = fat * k;
  const W = W0 * (0.9 + 0.25 * puff);
  const thick = W * (0.55 + 0.95 * puff);
  const calm = fx.reduced ? 0.18 : 1;
  const cycles = fx.reduced ? 1 : Math.round(swings);
  const phase = fx.rand.range(0, TAU);
  const seedGrow = 1 + 0.025 * fx.rand.range(-1, 1);

  // Whole prop leans about its floor contact: sway is the sideways reach of the tip in effect units.
  const amp = Math.asin(Math.min(0.72, (sway * k) / H)) * calm;
  const tilt = (u: number): number => {
    const t = phase + TAU * cycles * u;
    return amp * (0.88 * Math.sin(t) + 0.12 * Math.sin(2 * t - 0.7));
  };
  const breath = (u: number): number => seedGrow * (1 + 0.022 * puff * calm * Math.sin(TAU * cycles * u + phase * 0.5));
  const close = { size: keys([0, 1], [0.3, 1], [0.72, 0], [1, 0]) };

  const bladeGeo = bladeSolid(H, W0, puff);
  const guardGeo: MeshSpec['geometry'] = {
    kind: 'extrude',
    outline: guardOutline(H * 0.255, W0 * (1.22 + 0.12 * puff), H * 0.055),
    depth: thick * 0.98,
    bevel: Math.min(thick * 0.98 * 0.4, H * 0.055 * 0.55),
  };
  const gripGeo: MeshSpec['geometry'] = {
    kind: 'lathe',
    profile: GRIP.map(([r, z]): Pt => [r * H, z * H]),
    segments: 16,
  };

  fx.mesh({
    name: 'blade', geometry: bladeGeo, size: breath, tilt, close,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.72, emissive: 0.1, fallback: 'none',
  });
  fx.mesh({
    name: 'guard', geometry: guardGeo, size: breath, tilt, close,
    color: 'secondary', color2: 'accent', color3: 'core',
    rim: 0.78, emissive: 0.12, fallback: 'none',
  });
  fx.mesh({
    name: 'grip', geometry: gripGeo, size: breath, tilt, close,
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.7, emissive: 0.1, fallback: 'none',
  });

  // Floor contact mark: the leaning blade's shadow, anchored at the foot and stretching toward the lean.
  const shadowOwn = fx.recoloured('shadow', true);
  fx.shape(castShadow, {
    name: 'shadow', space: 'ground',
    pos: (u): [number, number, number] => [0.34 * H * Math.sin(tilt(u)), 0.04 * thick, 0.012],
    size: [
      (u) => seedGrow * (W * 1.12 + 0.3 * H * Math.abs(Math.sin(tilt(u)))),
      (u) => seedGrow * (thick * 0.3 + W * 0.45),
    ],
    color: shadowOwn ? 'primary' : 'dark',
    color2: shadowOwn ? 'secondary' : 'dark',
    alpha: 0.5, glow: 0,
    p: { radius: 0.86 },
    close: { size: keys([0, 1], [0.25, 1], [0.78, 0], [1, 0]) },
  });

  // Air arcs trailing the blade tip on the side it sweeps into, bowed in depth.
  const arcWidth = (0.12 + 0.08 * swish) * k * (calm < 1 ? 0.55 : 1);
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'swish', segments: 18, color: ['secondary', 'primary', 'accent'],
      path: (s, u) => {
        // A curved crescent just outside the blade's swing envelope, trailing its sweep.
        const a = side * (0.08 + s * (amp + 0.06));
        const R = H * (0.7 + 0.38 * s);
        const x = R * Math.sin(a);
        const y = R * Math.cos(a) + 0.02 * k;
        const z = 0.2 * k * side * Math.sin(Math.PI * s) + 0.05 * k;
        return [x, y, z];
      },
      taper: (s) => Math.sin(Math.PI * s) ** 0.8,
      width: (u) => {
        const t = phase + TAU * cycles * u;
        const sweep = 0.12 + 0.88 * Math.max(0, side * Math.sin(t)) ** 1.2;
        return arcWidth * sweep;
      },
      alpha: 1, glow: 0.35,
      close: { size: keys([0, 1], [0.12, 1], [0.55, 0], [1, 0]), alpha: keys([0, 1], [0.12, 1], [0.5, 0], [1, 0]) },
    });
  }

  // Air escaping the inflated prop: a 3D cloud of puffs lifting off around the swaying blade.
  fx.field({
    name: 'puffs', sprite: 'puff',
    rate: (puffs * fx.intensity) / 0.8,
    life: [0.42, 0.8],
    from3d: { shape: 'sphere', at: [0, H * 0.18, 0], r: H * 0.12 },
    speed: [0.4 * k, 1.25 * breeze * k],
    gravity: -0.4 * breeze * k,
    drag: 0.9,
    flow: { strength: 0.32 * breeze * k, scale: 0.4 * k, scroll: 0.9, z: 0.2 * breeze * k },
    size: [0.042 * k, 0.095 * k],
    sizeOver: (u) => 0.55 + 0.75 * Math.sin(Math.PI * Math.min(1, u * 1.15)),
    color: ['core', 'accent', 'secondary'],
    alphaOver: keys([0, 0], [0.25, 0.75], [0.72, 0.45], [1, 0]),
    glow: 0.35,
    close: { size: keys([0, 1], [0.3, 1], [0.86, 0], [1, 0]) },
  });

  fx.sound('wind', { loop: true, volume: 0.07, pitch: 1.05 });
}

export default defineEffect({
  id: 'ambient.inflated-blade-sway',
  title: 'Inflated blade swaying',
  category: 'ambient',
  use: 'Place at the foot of an inflated toy blade so it rocks back and forth in a light breeze, shedding little puffs of air.',
  find: {
    en: [
      'inflated blade swaying back and forth',
      'inflatable balloon sword swaying',
      'puffy toy blade rocking in the wind',
      'bouncy inflated prop swinging side to side',
      'balloon blade wobbling idle',
    ],
    zh: ['充气刀剑左右摇摆', '气球剑在风中晃动', '鼓鼓的玩具刀来回摆动', '充气道具前后摇摆', '充气剑待机晃动'],
  },
  events: ['objective', 'weather.storm'],
  timing: 'loop', duration: 4, attack: 0, release: 0.65,
  center: [0, 1.2], extent: 1.55, extentMax: 2.2,
  kind: 'jolt', objects: ['blade', 'guard', 'grip'],
  params: {
    height: { default: 2.5, min: 1.9, max: 3.1, about: 'Total height of the inflated blade from floor to tip in effect units.' },
    fat: { default: 0.42, min: 0.28, max: 0.62, about: 'Half-width of the blade before the rounded tip in effect units.' },
    puff: { default: 0.6, min: 0.25, max: 0.9, about: 'How puffed and thick the inflated blade and guard are, from slim to balloon-fat.' },
    sway: { default: 0.85, min: 0.25, max: 1.4, about: 'Sideways reach of the blade tip at the peak of a sway in effect units.' },
    swings: { default: 2, min: 1, max: 3, about: 'Complete back-and-forth sways in one loop.' },
    breeze: { default: 0.55, min: 0.15, max: 1, about: 'Strength of the breeze carrying the escaping air puffs, from a drifty wisp to a brisk gust.' },
    puffs: { default: 16, min: 6, max: 36, about: 'Number of air puffs shed from the valve over one loop.' },
    swish: { default: 0.6, min: 0.15, max: 1.1, about: 'Reach of the motion arcs trailing the tip in effect units.' },
  },
  variants: {
    balloon: {
      about: 'A fat, glossy party-pink balloon blade bobs lazily with one slow sway.',
      colors: ['#ff4f9a', '#a01e63', '#ffd166', '#fff0f6'],
      params: { fat: 0.62, puff: 0.9, sway: 0.5, swings: 1, height: 2.2, puffs: 28, breeze: 0.8, swish: 0.45 },
    },
    gusty: {
      about: 'A tall slim blue blade whips briskly side to side in a strong gust, trailing air.',
      colors: ['#45b6ff', '#1a4f9c', '#a8f4ff', '#f0ffff'], speed: 1.35,
      params: { height: 3.1, fat: 0.3, puff: 0.35, sway: 1.35, swings: 2, breeze: 1, puffs: 36, swish: 1.05 },
    },
    pocket: {
      about: 'A short stubby orange toy blade with a broad guard rocks quickly three times per loop.',
      colors: ['#ff9a2e', '#a83c09', '#ffe066', '#fffbe6'],
      params: { height: 1.9, fat: 0.55, puff: 0.78, sway: 0.55, swings: 3, breeze: 0.45, puffs: 14, swish: 0.5 },
    },
  },
  build, reduced: build,
});
