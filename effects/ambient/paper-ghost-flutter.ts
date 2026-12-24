import { defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Vec2, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Param =
  | 'height' | 'cornerLength' | 'cornerWidth' | 'flutter' | 'cycles'
  | 'sway' | 'breeze' | 'scraps' | 'scatter' | 'drift';

/** Two-second loop: 30 drawings at 15 fps and 24 at 12 fps, so both stepped themes wrap cleanly. */
const PERIOD = 2;
const RELEASE = 0.5;

/** Standing paper-ghost silhouette, local units: right and up, height 1, skirt points hanging at y = 0. */
const GHOST_OUTLINE: readonly Vec2[] = [
  [-0.29, 0.02], [-0.195, 0.13], [-0.095, 0.0], [0.0, 0.15], [0.095, 0.0], [0.195, 0.13], [0.29, 0.02],
  [0.30, 0.20], [0.305, 0.32], [0.44, 0.42], [0.29, 0.56], [0.305, 0.70], [0.285, 0.79],
  [0.255, 0.875], [0.195, 0.945], [0.11, 0.99], [0.0, 1.0], [-0.11, 0.99], [-0.195, 0.945], [-0.255, 0.875],
  [-0.285, 0.79], [-0.305, 0.70], [-0.29, 0.56], [-0.44, 0.42], [-0.305, 0.32], [-0.30, 0.20],
];
const GHOST_DEPTH = 0.1;
const GHOST_THICK = 0.018;
const GHOST: MeshSpec['geometry'] = { kind: 'extrude', outline: GHOST_OUTLINE, depth: GHOST_DEPTH, bevel: GHOST_THICK };

interface Corner {
  x: number; y: number;
  ox: number; oy: number;
  len: number; wid: number; ph: number;
}

/** The loose corners of the figure and the direction each one curls away from the body. */
const CORNERS: readonly Corner[] = [
  { x: 0.44, y: 0.42, ox: 0.997, oy: -0.074, len: 1.0, wid: 1.0, ph: 0.0 },
  { x: -0.44, y: 0.42, ox: -0.997, oy: -0.074, len: 0.94, wid: 1.0, ph: 0.37 },
  { x: 0.29, y: 0.02, ox: 0.34, oy: -0.94, len: 0.84, wid: 0.8, ph: 0.61 },
  { x: -0.29, y: 0.02, ox: -0.34, oy: -0.94, len: 0.86, wid: 0.8, ph: 0.18 },
];

/** Shared builder for the full and the reduced-motion play; `calm` settles the flutter. */
function compose(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const S = p.height * k;
  const flutterEff = p.flutter * (calm ? 0.4 : 1);
  const swayEff = p.sway * (calm ? 0.35 : 1);
  const cycles = Math.max(1, Math.round(p.cycles));
  const phase = fx.rand.range(0, 1);
  const leafPhase = fx.rand.range(0, TAU);
  const lean = 0.05;

  const tiltOf = (u: number): number => lean + swayEff * Math.sin(TAU * (u + phase));
  const frontZ = S * (GHOST_DEPTH / 2 + 0.014);

  // Closing curves: every solid part shrinks away early in the release, so flat themes leave no ghost.
  const closeGhost = { size: keys([0, 1], [0.08, 1.03], [0.5, 0]) };
  const closeRibbon = { size: keys([0, 1], [0.36, 0]), alpha: keys([0, 1], [0.3, 1], [0.38, 0]) };
  const closeScraps = { size: keys([0, 1], [0.35, 0]) };
  const closeShadow = { size: keys([0, 1], [0.4, 0]) };

  // ---- 1. The paper ghost figure: a thick extruded cut-out standing upright on the floor, rocking with the breeze.
  fx.mesh({
    name: 'ghost', geometry: GHOST, size: S, pos: [0, 0, 0], tilt: tiltOf,
    color: 'secondary', color2: 'primary', color3: 'core', rim: 0.45, emissive: soft ? 0.08 : 0.04,
    fallback: 'none', close: closeGhost,
  });

  // ---- 2. Two dark eyes fixed on the front face of the cut-out, turning with its sway.
  for (const side of [-1, 1] as const) {
    const ex = side * 0.105;
    const ey = 0.775;
    const eyePos = (u: number): Vec3 => {
      const phi = tiltOf(u);
      const cf = Math.cos(phi);
      const sf = Math.sin(phi);
      return [S * (ex * cf + ey * sf), S * (-ex * sf + ey * cf), frontZ];
    };
    fx.shape(disc, {
      name: 'ghost', pos: eyePos, facing: 'upright', rot: (u: number) => -tiltOf(u),
      size: [S * 0.032, S * 0.052], color: 'ink', color2: 'ink', glow: 0,
      p: { radius: 0.82, hole: -0.1, bloom: 0 }, close: closeGhost,
    });
  }

  // ---- 3. Loose paper corners curling off the arm tips and skirt points, and fluttering in the breeze.
  for (const c of CORNERS) {
    const Bx = c.x - c.ox * 0.03;
    const By = c.y - c.oy * 0.03;
    const Tx = -c.oy;
    const Ty = c.ox;
    const L = p.cornerLength * c.len;
    const halfBase = 0.1 * p.cornerWidth * c.wid * S;
    const flap = (s: number, u: number): Vec3 => {
      const wave = Math.sin(TAU * (cycles * u + c.ph + phase * 0.25) + s * 1.5 + 0.6);
      const ang = 0.28 + 0.34 * s + flutterEff * (0.5 + 0.5 * wave);
      const inPlane = L * s * Math.cos(ang);
      const lift = L * s * Math.sin(ang);
      const lat = L * 0.12 * s * Math.sin(TAU * (cycles * u + c.ph + phase * 0.25) + 0.9);
      const px = Bx + c.ox * inPlane + Tx * lat;
      const py = By + c.oy * inPlane + Ty * lat;
      const phi = tiltOf(u);
      const cf = Math.cos(phi);
      const sf = Math.sin(phi);
      return [
        S * (px * cf + py * sf),
        S * (-px * sf + py * cf),
        S * (GHOST_DEPTH / 2 + 0.014 + lift),
      ];
    };
    fx.ribbon({
      name: 'corners', segments: 10, path: flap, width: 2 * halfBase,
      taper: (s: number) => Math.pow(1 - s, 0.74),
      color: ['accent', 'accent', 'core'], alpha: flat ? 1 : 0.94, glow: soft ? 0.32 : 0,
      close: closeRibbon,
    });
  }

  // ---- 4. Torn paper corner scraps carried off in the breeze, tumbling in three dimensions and settling.
  const scrapRate = p.scraps * fx.intensity * (calm ? 0.55 : 1);
  if (scrapRate >= 0.5) {
    const scrapAt: Vec3 = [0.1, 0.46 * S, 0.06];
    const spin = 3.8 * (calm ? 0.4 : 1);
    fx.field({
      name: 'scraps', sprite: 'shard', rate: scrapRate, life: [0.68, 1.0],
      from3d: { shape: 'box', at: scrapAt, w: 2.1 * p.scatter, h: 1.15 * p.scatter + 0.12, d: 1.5 * p.scatter },
      dir: 0.1, spread: 0.85, tilt: 0.12, speed: [0.42 * p.drift, 1.0 * p.drift],
      gravity: 0.42, drag: 1.35,
      flow: { strength: calm ? 0.12 : 0.34, scale: 0.75, scroll: 0.9, z: 0.18 },
      rot: [-0.8, 0.8], spin: [-spin, spin],
      size: [0.056 * S / 1.8, 0.1 * S / 1.8], aspect: [0.6, 0.9],
      sizeOver: keys([0, 0.22], [0.1, 1], [0.82, 0.94], [0.94, 0.5], [1, 0]),
      alpha: flat ? 0.95 : 0.88,
      alphaOver: keys([0, 0.08], [0.4, 1], [0.8, 1], [0.95, 0.36], [1, 0]),
      color: ['core', 'accent', 'accent'], glow: soft ? 0.5 : 0.1, close: closeScraps,
    });
  }

  // ---- 5. Breeze ribbons streaming past the figure in depth, waving as they cross the scene.
  const streamCount = calm ? 1 : 2;
  const xStart = -0.68 * S;
  const xEnd = 0.76 * S;
  const streamW = p.breeze * (flat ? Math.min(fx.look.chunk, 1.2) : 1.08);
  for (let i = 0; i < streamCount; i += 1) {
    const delayU = i * 0.5;
    const yBase = (i === 0 ? 0.14 : 1.1) * S;
    const waveOffset = i * 1.9 + leafPhase;
    const localT = (u: number): number => (u + delayU) % 1;
    fx.ribbon({
      name: 'breeze', segments: 20,
      path: (s: number, u: number): Vec3 => {
        const x = lerp(xStart, xEnd, s);
        const env = ease.smooth(s);
        const wave = Math.sin(s * 5.6 - TAU * cycles * u + waveOffset)
          * (0.07 + 0.09 * flutterEff) * S * (calm ? 0.35 : 1) * env;
        const lane = i === 0 ? -0.42 + 0.18 * s : 0.08 + 0.24 * s;
        const z = lane * (S / 1.8) + 0.14 * Math.sin(s * 4.2 + waveOffset) * env;
        return [x, yBase + wave, z];
      },
      head: (u: number) => ease.outCubic(Math.min(1, localT(u) / 0.58)),
      tail: (u: number) => {
        const t = localT(u);
        return t < 0.2 ? 0 : ease.inOut(Math.min(1, (t - 0.2) / 0.7));
      },
      width: (u: number) => {
        const t = localT(u);
        const w = streamW * keys([0, 0], [0.12, 1], [0.68, 0.85], [0.86, 0])(t);
        return flat && w < 0.032 ? 0 : w;
      },
      taper: (s: number) => Math.sin(s * Math.PI) ** 0.65,
      color: i === 0 ? ['accent', 'accent', 'primary'] : ['accent', 'accent', 'core'],
      alpha: flat ? 1 : 0.86, glow: soft ? 0.6 : 0, close: closeRibbon,
    });
  }

  // ---- 6. Contact shadow on the floor under the standing figure.
  fx.shape(disc, {
    name: 'shadow', space: 'ground', pos: [0.04 * S, 0.02 * S], size: [0.62 * S, 0.26 * S],
    color: 'dark', color2: 'dark', alpha: flat ? 0.62 : 0.46, glow: 0,
    p: { radius: 0.86, hole: -0.1, bloom: 0 }, close: closeShadow,
  });

  fx.sound('whoosh', { loop: true, volume: 0.22, pitch: 1.15 });
}

export default defineEffect({
  id: 'ambient.paper-ghost-flutter',
  title: 'Paper ghost corners fluttering',
  category: 'ambient',
  use: 'Stand a cut-out paper ghost in a breezy doorway or party scene and stop it when the wind dies.',
  find: {
    en: ['paper ghost corners fluttering', 'hanging paper ghost in the wind', 'cut-out paper ghost flapping', 'breeze moving loose paper corners', 'ghost paper decoration flutter'],
    zh: ['纸幽灵边角飘动', '剪纸幽灵在风中飘动', '纸片幽灵角落颤动', '微风吹动纸幽灵', '万圣节纸幽灵摆动'],
  },
  events: ['ambient.dust', 'weather.storm'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.42,
  extentMax: 2.1,
  center: [0.12, 0.95],
  kind: 'peel',
  objects: ['ghost'],
  params: {
    height: { default: 1.8, min: 1.35, max: 2.3, about: 'Height of the standing paper ghost in units.' },
    cornerLength: { default: 0.26, min: 0.15, max: 0.33, about: 'Length of the loose paper corners as a fraction of the ghost height.' },
    cornerWidth: { default: 0.88, min: 0.5, max: 1.0, about: 'How broad the loose corners are relative to their length.' },
    flutter: { default: 0.38, min: 0.16, max: 0.62, about: 'How strongly the loose corners lift and wave in the breeze.' },
    cycles: { default: 2, min: 1, max: 4, about: 'Flutter waves that pass over the corners each two-second loop.' },
    sway: { default: 0.07, min: 0, max: 0.16, about: 'How far the whole paper figure rocks with the breeze; 0 stands it still.' },
    breeze: { default: 0.10, min: 0.05, max: 0.18, about: 'Thickness of the breeze ribbons sweeping past the figure.' },
    scraps: { default: 12, min: 4, max: 24, about: 'Torn paper corner scraps drifting off each second.' },
    scatter: { default: 0.55, min: 0.28, max: 0.85, about: 'How far loose scraps drift out from the figure.' },
    drift: { default: 1.15, min: 0.7, max: 1.7, about: 'Sideways speed of the loose scraps in the breeze.' },
  },
  variants: {
    gale: {
      about: 'A strong gust whips the corners high and drives torn scraps fast across the scene.',
      speed: 1.25, colors: ['#9fdcff', '#3f6fd8', '#fff0c8', '#ffffff'],
      params: { flutter: 0.58, cycles: 3, sway: 0.15, cornerLength: 0.3, cornerWidth: 0.95, scraps: 22, scatter: 0.78, drift: 1.6, breeze: 0.17 },
    },
    draft: {
      about: 'Almost still air lets the corners hang and ripple slowly with only a few drifting scraps.',
      speed: 0.8, colors: ['#ffd7bf', '#b65a7a', '#ffe6b8', '#fffaf0'],
      params: { flutter: 0.17, cycles: 1, sway: 0.02, cornerLength: 0.16, cornerWidth: 0.55, scraps: 5, scatter: 0.3, drift: 0.72, breeze: 0.06 },
    },
    tatters: {
      about: 'Larger ragged corners and many torn scraps swirl around a taller ghost.',
      colors: ['#c9d6c4', '#4d6457', '#e9f2dc', '#ffffff'],
      params: { flutter: 0.55, cornerLength: 0.33, cornerWidth: 1.0, scraps: 20, scatter: 0.72, drift: 1.35, breeze: 0.14, height: 1.85 },
    },
    hush: {
      about: 'A ghost-quiet slow drift with pale monochrome paper and narrow corners.',
      speed: 0.7, colors: ['#d9d2ef', '#6d6490', '#f3e6ff', '#ffffff'],
      params: { flutter: 0.26, cycles: 1, sway: 0.04, cornerLength: 0.2, cornerWidth: 0.65, scraps: 8, scatter: 0.42, drift: 0.85, breeze: 0.08 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
