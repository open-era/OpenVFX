import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { branchCast, lanternFlame, lanternPool, wickerCast } from '../../shapes/lantern-cast.ts';

type Controls = 'reach' | 'height' | 'sway' | 'flutter' | 'swing' | 'cycles' | 'weave' | 'fog' | 'motes';

const PERIOD = 4;
/** Height of the hanging pivot at height 1, in units. */
const PIVOT = 2.06;
/** Local height of the basket's widest point below the pivot, in profile units. */
const HEART = -0.98;
/** Profile of the wicker basket, bottom to top, in local units below the pivot. */
const BODY: readonly (readonly [number, number])[] = [
  [0.15, -1.42], [0.30, -1.36], [0.40, -1.22], [0.43, -1.04],
  [0.40, -0.82], [0.32, -0.62], [0.26, -0.50], [0.24, -0.46],
];
/** Profile of the little peaked wicker roof. */
const ROOF: readonly (readonly [number, number])[] = [
  [0.34, -0.445], [0.37, -0.415], [0.30, -0.355], [0.14, -0.30], [0.0, -0.27],
];
const bodyGeometry = { kind: 'lathe' as const, profile: BODY, segments: 14 };
const roofGeometry = { kind: 'lathe' as const, profile: ROOF, segments: 14 };

function along(profile: readonly (readonly [number, number])[], s: number): [number, number] {
  const x = Math.max(0, Math.min(1, s)) * (profile.length - 1);
  const i = Math.min(profile.length - 2, Math.floor(x));
  const a = profile[i] ?? [0, 0];
  const b = profile[i + 1] ?? a;
  const t = x - i;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function make(fx: Fx<Controls>): void {
  const { reach, height, sway, flutter, swing, cycles, weave, fog, motes } = fx.p;
  const calm = fx.reduced === true;
  const motion = calm ? 0.16 : 1;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const seed = fx.rand.range(0, 1);
  const side = fx.rand.sign();
  const flat = fx.look.solid > 0;
  const H = height;
  const S = 1.06 * H;
  const PIV = PIVOT * H;
  const nCycles = Math.max(1, Math.round(cycles));
  const swingAmt = swing * motion;
  const tilt = (u: number): number => swingAmt * Math.sin(TAU * nCycles * u + phase);
  // Pendulum world pose of a point fixed to the lantern, in [right, height, depth] axes.
  const pose = (lx: number, ly: number, lz: number, u: number): [number, number, number] => {
    const a = tilt(u), c = Math.cos(a), s = Math.sin(a);
    return [(lx * c + lz * s) * S, PIV + (lz * c - lx * s) * S, ly * S];
  };
  const shrink = (u: number): number => Math.max(0, 1 - 1.42 * u) ** 1.35;
  const closeShape = { size: shrink };
  const closeRibbon = { size: shrink, alpha: shrink };
  const closeBurst = { size: (u: number): number => Math.max(0, 1 - 3 * u) };
  const flick = (u: number): number =>
    1 + motion * (0.034 * Math.sin(TAU * 3 * u + phase) + 0.02 * Math.sin(TAU * 5 * u + phase * 2.1));
  const flickAmt = (u: number): number =>
    1 + motion * (0.085 * Math.sin(TAU * 7 * u + phase * 1.3) + 0.05 * Math.sin(TAU * 11 * u + phase * 0.7));
  const glowAmt = (u: number): number =>
    0.9 + motion * (0.07 * Math.sin(TAU * 4 * u + phase) + 0.04 * Math.sin(TAU * 9 * u + phase * 1.6));

  // Warm pool of lantern light on the ground.
  fx.shape(lanternPool, {
    name: 'pool', space: 'ground', size: reach * k, color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.5, close: closeShape,
    p: { flick: (u: number): number => flick(u), bloom: 1 },
  });

  // Swaying branches rooted around the rim of the light.
  const swayAmt = sway * motion;
  fx.shape(branchCast, {
    name: 'branchShadow', space: 'ground', size: reach * k,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, close: closeShape,
    p: {
      base: 3.45 + seed * 0.6,
      swing: (u: number): number => swayAmt * Math.sin(TAU * u + phase),
      bend: (u: number): number => swayAmt * 0.55 * Math.sin(TAU * u + phase + 1.1),
      gust: (u: number): number => swayAmt * 0.5 * Math.sin(2 * TAU * u + phase * 1.7),
      rustle: (u: number): number => flutter * motion * (0.6 + 0.4 * Math.sin(TAU * u + phase * 2.1)),
      phase, dark: flat ? 0.28 : 0.18, shade: flat ? 1 : 0.88,
    },
  });

  // The swinging lantern's own woven shadow, sliding and turning with the pendulum.
  const wickerSize = reach * 0.88 * k;
  const clamp = (v: number, m: number): number => Math.max(-m, Math.min(m, v));
  fx.shape(wickerCast, {
    name: 'lampShadow', space: 'ground', size: wickerSize,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, close: closeShape,
    p: {
      ox: (u: number): number => clamp((1.8 * Math.sin(tilt(u)) * HEART * S) / wickerSize, 0.28),
      oy: (u: number): number => clamp(0.16 * Math.sin(tilt(u) * 1.4), 0.1),
      turn: (u: number): number => 1.35 * tilt(u),
      weave, thick: 0.3, rim: 0.55, dark: flat ? 0.24 : 0.16, phase, shade: flat ? 1 : 0.94,
    },
  });

  // The wicker lantern itself: woven basket, peaked roof, bail and ribs, all hanging from the pivot.
  const meshes = [
    { geometry: bodyGeometry, color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.3 },
    { geometry: roofGeometry, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.72, emissive: 0.12 },
  ] as const;
  for (const m of meshes) {
    fx.mesh({
      name: 'lantern', geometry: m.geometry, size: S, pos: [0, 0.01 * S, PIV], tilt,
      color: m.color, color2: m.color2, color3: m.color3, rim: m.rim, emissive: m.emissive,
      fallback: 'none', close: closeShape,
    });
  }
  const ribs = [0.785, 2.356];
  for (const phi of ribs) {
    const cp = Math.cos(phi), sp = Math.sin(phi);
    fx.ribbon({
      name: 'lantern', close: closeRibbon, width: 0.052 * S, taper: () => 1,
      path: (s: number, u: number): [number, number, number] => {
        const [r, z] = along(BODY, s);
        return pose((r + 0.014) * cp, (r + 0.014) * sp, z + 0.02, u);
      },
      color: ['secondary', 'primary', 'accent'], alpha: 1, glow: 0.35,
    });
  }
  fx.ribbon({
    name: 'lantern', close: closeRibbon, width: 0.058 * S, taper: () => 1,
    path: (s: number, u: number): [number, number, number] => {
      const a = TAU * s;
      return pose(0.445 * Math.cos(a), 0.445 * Math.sin(a), -0.94 + 0.075 * Math.sin(a), u);
    },
    color: ['accent', 'primary', 'secondary'], alpha: 1, glow: 0.35,
  });
  fx.ribbon({
    name: 'lantern', close: closeRibbon, width: 0.056 * S, taper: () => 1,
    path: (s: number, u: number): [number, number, number] => {
      const a = Math.PI * (1 - s);
      return pose(0.30 * Math.cos(a), 0, -0.44 + 0.44 * Math.sin(a), u);
    },
    color: ['accent', 'primary', 'secondary'], alpha: 1, glow: 0.3,
  });

  // The bright heart of the lantern and the light it throws.
  fx.shape(lanternFlame, {
    name: 'flame', size: 0.44 * S, color: 'core', color2: 'accent', color3: 'primary', glow: 0.78,
    pos: (u: number): [number, number, number] => {
      const [x, y] = pose(0, 0, HEART, u);
      return [x, y, 0.48 * S];
    },
    p: { flick: flickAmt, phase },
    close: closeShape,
  });
  fx.light({
    name: 'flame', color: 'primary', radius: reach * 1.35 * k, pos: [0, 1.05 * H, 0],
    intensity: (u: number): number => 0.95 * glowAmt(u),
  });

  // Slow fog drifting through the clearing at the lantern's height.
  const driftDir = side > 0 ? 0.16 : Math.PI - 0.16;
  fx.field({
    name: 'fog', sprite: 'puff', rate: 14 * fog * fx.intensity, life: [2, 4],
    from: { shape: 'box', at: [0, 0.62 * H], w: reach * 1.15, h: 1.1 * H },
    from3d: { shape: 'box', at: [0, 0.52 * H, 0], w: reach * 1.05, h: 0.5 * H, d: reach * 0.65 },
    dir: driftDir, spread: 0.65, tilt: 0.28, speed: [0.1, 0.32], drag: 0.3, dragZ: 0.3,
    flow: { strength: 0.1 * motion, scale: 0.55, scroll: 0.45, z: 0.06 * motion },
    size: [0.42, 0.78], sizeOver: keys([0, 0.35], [0.25, 1], [0.8, 1.12], [1, 1.2]),
    alphaOver: keys([0, 0.22], [0.26, 1], [0.72, 0.72], [1, 0]), alpha: 0.24 + 0.42 * fog,
    color: ['secondary', 'primary', 'accent'], glow: flat ? 0.08 : 0.34, close: closeBurst,
  });

  // Dust motes glinting in the lantern's pool of light.
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: motes * 0.36 * fx.intensity, life: [2, 4],
    from: { shape: 'disc', r: reach * 0.55, at: [0, 0.95 * H] },
    flight: { from3d: { shape: 'sphere' as const, at: [0, 0.95 * H, 0] as [number, number, number], r: reach * 0.34 }, flowZ: 0.1 * motion },
    dir: Math.PI / 2, spread: 0.95, speed: [0.03, 0.12], gravity: -0.06, drag: 0.35,
    wobble: { amp: 0.12 * motion, freq: 0.7 },
    depthOffset: (p): number => (p.r[3] - 0.5) * 0.9 * p.u,
    size: [0.034, 0.072], sizeOver: keys([0, 0.35], [0.28, 1], [0.72, 0.85], [1, 0]),
    alphaOver: keys([0, 0.2], [0.18, 1], [0.68, 0.78], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: flat ? 0.2 : 0.88, close: closeBurst,
  });

  fx.sound('wind', { loop: true, volume: 0.16, pitch: 0.6 });
}

export default defineEffect({
  id: 'shadow.lantern-branch-sway',
  title: 'Lantern sways branch shadows',
  category: 'shadow',
  kind: 'shadow',
  objects: ['lantern'],
  use: 'Hang in a clearing to cast a swinging wicker lantern shadow and swaying branch silhouettes over a pool of light.',
  find: {
    en: ['lantern casts swaying branch shadows', 'wicker lantern shadow', 'swaying branch shadows', 'hanging lamp with branches', 'drifting fog under a lantern'],
    zh: ['灯笼投下摇曳的枝影', '藤编灯笼影', '树枝摇曳的灯影', '雾中提灯'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.55,
  extent: 2.25,
  extentMax: 2.95,
  params: {
    reach: { default: 2.1, min: 1.55, max: 2.7, about: 'Reach of the pool of light and the branch shadows across the floor.' },
    height: { default: 1, min: 0.74, max: 1.3, about: 'Size of the hanging wicker lantern.' },
    sway: { default: 0.3, min: 0.06, max: 0.55, about: 'How far the branch shadows bend and swing each loop.' },
    flutter: { default: 0.55, min: 0, max: 1, about: 'Rustle in the leaf clumps, 0 for still leaves.' },
    swing: { default: 0.16, min: 0.03, max: 0.34, about: 'Swing of the hanging lantern in radians.' },
    cycles: { default: 2, min: 1, max: 4, about: 'Pendulum cycles in each loop.' },
    weave: { default: 4.4, min: 3.2, max: 6.4, about: 'Density of the woven strands in the wicker shadow.' },
    fog: { default: 0.5, min: 0.1, max: 1, about: 'Density and opacity of the drifting fog.' },
    motes: { default: 16, min: 6, max: 32, about: 'Dust motes glinting in the light.' },
  },
  variants: {
    gusty: {
      about: 'A breezy night bends the branches wide, swings the lantern high and thickens the fog.',
      params: { sway: 0.52, flutter: 1, swing: 0.33, cycles: 3, fog: 0.78, motes: 22 },
    },
    stillNight: {
      about: 'A windless night with quiet branch shadows and a barely moving lantern.',
      speed: 0.55, params: { sway: 0.08, flutter: 0.06, swing: 0.04, cycles: 1, fog: 0.3, motes: 10 },
    },
    hearth: {
      about: 'A broad warm wicker lantern stands low over a hearth-lit floor.',
      colors: ['#ffb347', '#8a3c17', '#ffdf7a'],
      params: { height: 1.22, reach: 2.55, weave: 3.3, fog: 0.36, sway: 0.22 },
    },
    moonlit: {
      about: 'Cool moonlit mist swirls past a large lantern with thick fog and bright motes.',
      colors: ['#9fd4ff', '#3a4f9a', '#e8f6ff'],
      params: { fog: 0.92, motes: 28, swing: 0.26, weave: 5.6, sway: 0.2 },
    },
  },
  build: fx => make(fx),
  reduced: fx => make(fx),
});
