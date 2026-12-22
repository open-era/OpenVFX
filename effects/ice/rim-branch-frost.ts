import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { rimFern, rimFrostPatch, rimRing } from '../../shapes/rim-frost-branches.ts';

type Param = 'radius' | 'reach' | 'count' | 'thickness' | 'bend' | 'growth' | 'creep' | 'floorReach' | 'motes';

const DURATION = 2.4;

// Cross-section of a steel saddle clamp that cradles the bottom of the rim, in rim radii (right, up).
const CLAMP_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.42, 0], [0.42, 0], [0.37, 0.19], [0.27, 0.40], [0.20, 0.23], [0.125, 0.095],
  [-0.125, 0.095], [-0.20, 0.23], [-0.27, 0.40], [-0.37, 0.19],
];

function frostScene(fx: Fx<Param>): void {
  const { radius, reach, count, thickness, bend, growth, creep, floorReach, motes } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const cy = R;
  const Rc = R * 0.92;
  const rt = R * 0.08;
  const n = Math.max(1, Math.round(count));
  const flat = fx.look.solid > 0;
  const calm = fx.reduced === true ? 0.6 : 1;

  // Timeline: the rim and floor frost appear, frost spreads and branches grow, holds, then melts away by the end.
  const span = Math.min(0.82, 0.66 / growth);
  const front = (u: number): number => ease.inOut(clamp01((u - 0.05) / span));
  const melt = (u: number): number => ease.inOut(clamp01((u - 0.85) / 0.115));
  // The rim scales about its foot, so the hoop sinks toward the floor as it shrinks away; every branch rides the same scale.
  const shrink = keys([0, 0], [0.07, 1], [0.88, 1], [0.985, 0]);
  const rimSize = (u: number): number => R * shrink(u);
  const rimPos = (u: number): [number, number, number] => [0, R * shrink(u), 0];

  // ---- 1. Metal rim: a thick steel hoop standing upright on a saddle clamp resting on the floor.
  fx.mesh({
    name: 'rim', geometry: 'ring3', space: 'view', pos: rimPos, size: rimSize,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.78, emissive: 0.10,
    fallback: {
      shape: rimRing,
      spec: {
        name: 'rim', pos: rimPos, size: rimSize, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.12,
        p: { inner: 0.84, outer: 0.95, frost: 0, cover: 1, seed: 0.45 },
      },
    },
  });
  fx.mesh({
    name: 'rim', geometry: { kind: 'extrude', outline: CLAMP_OUTLINE, depth: 0.26, bevel: 0.02 },
    size: (u: number): number => R * shrink(u),
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.62, emissive: 0.07,
    fallback: 'none',
  });

  // ---- 2. Rime crusting over the steel: a slightly larger shell that frosts in patchwise and recedes at the end.
  const frostCover = (u: number): number => clamp01(front(u)) * (1 - melt(u));
  fx.mesh({
    name: 'crust', geometry: 'ring3', space: 'view', pos: rimPos,
    size: (u: number): number => R * 1.045 * shrink(u),
    color: 'core', color2: 'primary', color3: 'accent', rim: 0.35, emissive: flat ? 0.14 : 0.22,
    erode: (u: number): number => 1 - frostCover(u) * 0.64,
    fallback: {
      shape: rimRing,
      spec: {
        name: 'crust', pos: rimPos, size: (u: number): number => R * 1.045 * shrink(u),
        color: 'core', color2: 'primary', color3: 'accent', glow: 0.22,
        p: { inner: 0.84, outer: 0.95, frost: 1, cover: (u: number): number => frostCover(u) * 0.80, seed: 0.62 },
      },
    },
  });

  // ---- 3. Floor contact: rime creeping out across the floor from the foot of the rim.
  const patchHalf = 0.75 * R * floorReach * Math.sqrt(thickness);
  fx.shape(rimFrostPatch, {
    name: 'floorFrost', space: 'ground', pos: [0, 0], size: patchHalf,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: flat ? 0.05 : 0.12,
    p: {
      spread: (u: number): number => front(u), melt: (u: number): number => melt(u),
      weight: thickness, seed: fx.rand.range(0.4, 3.4),
    },
  });

  // ---- 4. Frost vein winding along the rim from the clamp, growing as the front advances.
  const arc = creep * TAU * 0.94;
  const a0 = -Math.PI / 2 - 0.10;
  const runnerPath = (s: number, u: number): [number, number, number] => {
    const a = a0 + arc * s;
    const phi = 0.42 + 1.72 * s;
    const rad = Rc + rt * Math.cos(phi) + 0.006 * R;
    const z = rt * Math.sin(phi) * 1.08;
    const sc = shrink(u);
    return [rad * Math.cos(a) * sc, (cy + rad * Math.sin(a)) * sc, z * sc];
  };
  fx.ribbon({
    name: 'branches', path: runnerPath,
    head: (u: number): number => clamp01(front(u)),
    tail: (u: number): number => clamp01(melt(u) * front(u)),
    width: (u: number): number => 0.128 * R * thickness * (0.6 + 0.4 * front(u)),
    taper: (s: number): number => 0.30 + 0.70 * Math.sin(Math.PI * clamp01(s)),
    color: ['primary', 'accent', 'core'], alpha: 1, glow: 0.36, segments: 30,
  });

  // ---- 5. Two 3D ice limbs growing off the upper rim, bowing toward the viewer in depth.
  const L = reach * R * 1.0;
  const limbA = [Math.PI * 0.26 + fx.rand.range(-0.10, 0.10), Math.PI * 0.74 + fx.rand.range(-0.10, 0.10)] as const;
  const limbCurl = [0.42 * bend, -0.34 * bend] as const;
  const limbDelay = [0.02, 0.08] as const;
  const limbPoint = (idx: number, s: number): [number, number, number] => {
    const a = limbA[idx]! + limbCurl[idx]! * Math.pow(s, 1.25);
    const rad = R * 0.985 + L * Math.pow(s, 1.32);
    const z = 0.01 * R + L * 0.30 * Math.sin(Math.PI * s) * (0.42 + 0.58 * bend) + L * 0.12 * s * s;
    return [rad * Math.cos(a), cy + rad * Math.sin(a), z];
  };
  for (let i = 0; i < 2; i++) {
    const delay = limbDelay[i]!;
    const reachAt = (u: number): number => clamp01((front(u) - delay) / (1 - delay));
    fx.ribbon({
      name: 'branches',
      path: (s: number, u: number): [number, number, number] => {
        const p = limbPoint(i, s);
        const sc = shrink(u);
        return [p[0] * sc, p[1] * sc, p[2] * sc];
      },
      head: (u: number): number => reachAt(u),
      tail: (u: number): number => clamp01(melt(u) * reachAt(u)),
      width: (u: number): number => 0.16 * R * thickness * (0.55 + 0.45 * reachAt(u)),
      taper: (s: number): number => 0.06 + 0.94 * Math.pow(1 - s, 0.62),
      color: ['secondary', 'primary', 'accent', 'core'], alpha: 1, glow: 0.42, segments: 22,
    });
  }
  // Fork branching off the first limb, curling away from it and slightly back.
  const forkT = 0.38;
  const pivot = limbPoint(0, forkT);
  const pivotA = Math.atan2(pivot[1] - cy, pivot[0]);
  const pivotR = Math.hypot(pivot[0], pivot[1] - cy);
  const forkLen = L * 0.62;
  const forkPath = (s: number, u: number): [number, number, number] => {
    const a = pivotA - 0.95 * bend * Math.pow(s, 1.15);
    const rad = pivotR + forkLen * Math.pow(s, 1.22);
    const z = pivot[2] + L * 0.20 * Math.sin(Math.PI * s * 0.85) - L * 0.12 * s;
    const sc = shrink(u);
    return [rad * Math.cos(a) * sc, (cy + rad * Math.sin(a)) * sc, z * sc];
  };
  const forkAt = (u: number): number => ease.outCubic(clamp01((front(u) - 0.36) / 0.56));
  fx.ribbon({
    name: 'branches', path: forkPath,
    head: (u: number): number => forkAt(u),
    tail: (u: number): number => clamp01(melt(u) * forkAt(u)),
    width: (u: number): number => 0.108 * R * thickness * (0.5 + 0.5 * forkAt(u)),
    taper: (s: number): number => 0.06 + 0.94 * Math.pow(1 - s, 0.66),
    color: ['primary', 'accent', 'core'], alpha: 1, glow: 0.38, segments: 18,
  });

  // ---- 6. Branching frost ferns sprouting from the outer edge of the rim, fanned out in depth.
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const a = -0.10 * Math.PI + 1.20 * Math.PI * t + fx.rand.range(-0.09, 0.09);
    const d = 0.03 + 0.13 * fx.rand.next();
    const grow = (u: number): number => ease.outCubic(clamp01((front(u) - d) / (0.54 - d * 0.4)));
    const life = (u: number): number => grow(u) * (1 - melt(u));
    const len = reach * R * fx.rand.range(0.80, 1.06) * (i === Math.floor(n / 2) ? 1.08 : 1);
    const half = len / 1.66;
    const rhat: [number, number] = [Math.cos(a), Math.sin(a)];
    const bx = R * 0.985 * rhat[0];
    const by = cy + R * 0.985 * rhat[1];
    const z = fx.rand.range(-0.11, 0.17) * R + (i % 2 ? 0.05 : -0.03) * R;
    const lean = fx.rand.range(-0.34, 0.34);
    const spread = 0.86 + 0.28 * fx.rand.next();
    const weight = thickness * (0.82 + 0.28 * fx.rand.next());
    const seed = fx.rand.range(0.1, 0.9);
    fx.shape(rimFern, {
      name: 'branches',
      pos: (u: number): [number, number, number] => {
        const s = half * life(u);
        const sc = shrink(u);
        return [(bx + rhat[0] * 0.72 * s) * sc, (by + rhat[1] * 0.72 * s) * sc, z * sc];
      },
      size: (u: number): number => half * life(u) * shrink(u),
      rot: a - Math.PI / 2,
      color: 'primary', color2: 'secondary', color3: 'core', glow: flat ? 0.14 : 0.28,
      p: { lean, spread, weight, growth: (u: number): number => grow(u), shine: fx.reduced === true ? 0.4 : 0.75, seed },
    });
  }

  // ---- 7. Ice motes lifting and twinkling off the growing branches in three dimensions.
  const moteCount = Math.round(motes * fx.intensity);
  if (moteCount > 0) {
    fx.field({
      name: 'motes', sprite: 'mote', at: 0.14, emit: 1.30, loop: false, count: moteCount,
      life: [0.42, 0.80],
      from: { shape: 'box', at: [0, cy * 0.95], w: R * 1.9, h: R * 1.5 },
      from3d: { shape: 'box', at: [0, cy, 0], w: R * 1.85, h: R * 1.45, d: R * 0.8 },
      dir: Math.PI / 2, spread: 2.4, tilt: 0.85,
      speed: [0.16 * R, 0.62 * R * calm], gravity: -0.30 * R, drag: 1.35, dragZ: 1.1,
      flow: { strength: 0.07 * R * calm, z: 0.05 * R, scale: 0.55 * R, scroll: 1.3 },
      size: [0.032 * R, 0.068 * R],
      sizeOver: keys([0, 0.25], [0.22, 1], [1, 0]),
      alphaOver: keys([0, 0], [0.14, 1], [0.62, 1], [1, 0]),
      color: ['core', 'accent', 'primary', 'secondary'], glow: 0.78,
      rot: [0, TAU], spin: [-1.2, 1.2],
    });
  }

  fx.sound('charge', { at: 0.08, volume: 0.24, pitch: 1.34 });
  fx.sound('sparkle', { at: 0.10 + span * DURATION * 0.72, volume: 0.34, pitch: 1.55 });
  fx.sound('shimmer', { at: 0.14, volume: 0.18, pitch: 1.28 });
  fx.feel({ at: 0.12, shake: 0.05 });
}

export default defineEffect({
  id: 'ice.rim-branch-frost',
  title: 'Branching ice on a metal rim',
  category: 'ice',
  use: 'Place at the foot of a round steel rim when frost creeps along the metal and branching ice ferns sprout from its edge.',
  find: {
    en: ['branching ice on a metal rim', 'frost branches growing on a steel rim', 'ice ferns on a round metal hoop', 'rime spreading along a metal rim', 'branching frost on a circular rim'],
    zh: ['金属圆环上生长的树枝状冰', '金属边框结霜分枝', '钢环上的冰树枝', '圆形金属边缘的冰晶', '金属轮缘冰霜'],
  },
  events: ['spell.cast'],
  elemental: true,
  timing: 'once',
  duration: DURATION,
  center: [0, 1.05],
  extent: 2.2,
  extentMax: 2.95,
  kind: 'branch',
  objects: ['rim'],
  params: {
    radius: { default: 1.05, min: 0.8, max: 1.22, about: 'Outer radius of the metal rim in effect units.' },
    reach: { default: 0.84, min: 0.44, max: 1.04, about: 'Length of the ice branches that grow outward from the rim, relative to its radius.' },
    count: { default: 5, min: 3, max: 6, about: 'How many branching ice ferns sprout around the rim.' },
    thickness: { default: 1, min: 0.6, max: 1.45, about: 'Thickness of the ice branches, frost crust and floor rime.' },
    bend: { default: 0.72, min: 0.25, max: 1.1, about: 'How far the ice branches curl sideways and bow into depth.' },
    growth: { default: 1, min: 0.7, max: 1.5, about: 'How quickly the frost and branches spread; higher finishes sooner.' },
    creep: { default: 0.92, min: 0.45, max: 1, about: 'Share of the metal rim the creeping frost vein winds around.' },
    floorReach: { default: 1, min: 0.5, max: 1.35, about: 'Radius of the rime patch that creeps across the floor at the foot of the rim.' },
    motes: { default: 20, min: 0, max: 40, about: 'Drifting ice motes that lift and twinkle off the branches; 0 for none.' },
  },
  variants: {
    deepCrown: {
      about: 'A tall dense crown of heavy ice branches spreads wide over a thick frosted rim.',
      colors: ['#d9f6ff', '#2f6cae', '#8be4ff', '#ffffff'],
      params: { reach: 0.94, count: 6, thickness: 1.28, bend: 0.92, floorReach: 1.2 },
    },
    thinVein: {
      about: 'A delicate sparse frost with only three slender ferns and a light veil on the floor.',
      params: { reach: 0.46, count: 3, thickness: 0.64, bend: 0.35, floorReach: 0.62, motes: 10 },
    },
    quickFreeze: {
      about: 'A fast flash freeze that spins a brittle wide lace around the rim in an instant.',
      colors: ['#fff3d6', '#3b6fd0', '#a9dbff', '#ffffff'],
      params: { growth: 1.5, creep: 1, bend: 0.52, count: 6, thickness: 0.86, reach: 0.72 },
    },
    iceLace: {
      about: 'Branching ice grows over a bare rim that the game has already drawn.',
      parts: { rim: { off: true } },
      params: { reach: 0.88, count: 6, bend: 0.85, thickness: 1.1 },
    },
  },
  build(fx) { frostScene(fx); },
});
