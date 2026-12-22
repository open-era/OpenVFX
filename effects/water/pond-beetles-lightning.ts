import { defineEffect, clamp01, keys, TAU } from '../../core/index.ts';
import type { Curve, Fx, Vec3 } from '../../core/index.ts';
import { screenTint } from '../../shapes/basic.ts';
import { pondBeetle, pondStormWater } from '../../shapes/pond-beetles-lightning.ts';

type Params = 'beetles' | 'beetleSize' | 'pondWidth' | 'boltHeight' | 'branches' | 'spray' | 'afterglow' | 'brightness' | 'spread';

/** Seconds of the strike: 40 drawings at 15 fps (toon) and 32 at 12 fps (pixel). */
const DURATION = 8 / 3;

/** Piecewise straight sample along a jagged path. */
function along(pts: readonly Vec3[], s: number): Vec3 {
  const t = clamp01(s) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(t));
  const f = t - i;
  const a = pts[i] as Vec3;
  const b = pts[i + 1] as Vec3;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

/**
 * Shared builder for normal and reduced-motion playback. In `calm` the wavelets hold still, the bolt hangs
 * as a steady fork, every beetle stays lit with a still meniscus ring and nothing flashes or sweeps.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const W = p.pondWidth * k;
  const D = W * 0.72;
  const H = p.boltHeight * k;
  const S = p.beetleSize * k;
  const quadS = S * 1.45;
  const ag = p.afterglow;
  const bright = p.brightness;
  const strikeX = -0.26 * W;
  const strikeY = 0.08 * D;
  /** Fraction of the play at which the bolt lands: 0.2 s into the 2.67 s strike. */
  const uS = 0.075;
  const rnd = fx.rand;

  // ---- The lightning pulse: a fast strike, one secondary flicker, then a slow decay.
  const flashEnd = uS + 0.05 + 0.68 * ag;
  const pulse: Curve = calm
    ? () => 0.62
    : keys(
      [0, 0], [uS - 0.012, 0], [uS + 0.008, 1], [uS + 0.028, 0.78], [uS + 0.05, 0.95],
      [uS + 0.05 + 0.05 * ag, 0.66], [uS + 0.05 + 0.16 * ag, 0.48],
      [uS + 0.05 + 0.32 * ag, 0.32], [uS + 0.05 + 0.50 * ag, 0.16], [flashEnd, 0], [1, 0],
    );
  const pondFlash: Curve = calm ? () => 0.55 * Math.min(1, bright) : (u: number) => clamp01(pulse(u) * bright);
  const glintCurve: Curve = calm ? () => 0.35 : (u: number) => clamp01(pulse(u) * 1.15 * bright);
  const beetleLit: Curve = calm
    ? () => 0.50 + 0.14 * Math.min(1.4, bright)
    : (u: number) => 0.10 + 0.92 * clamp01(pulse(u) * bright);
  const rippleGlow: Curve = calm
    ? () => 0.55
    : keys(
      [0, 0], [uS - 0.05, 0], [uS + 0.01, 0.95], [uS + 0.045 + 0.10 * ag, 0.82], [uS + 0.05 + 0.24 * ag, 0.48],
      [uS + 0.05 + 0.40 * ag, 0.18], [uS + 0.05 + 0.58 * ag, 0], [1, 0],
    );

  // ---- Bolt envelope and downward sweep.
  const boltEnv: Curve = calm
    ? () => 0.85
    : keys(
      [0, 0], [uS - 0.008, 0], [uS + 0.004, 0.85], [uS + 0.016, 1], [uS + 0.044, 0.80],
      [uS + 0.070, 0.95], [uS + 0.105, 0.70], [uS + 0.20, 0.40], [uS + 0.30, 0], [1, 0],
    );
  const boltHead: Curve = calm ? () => 1 : keys([0, 0], [uS - 0.012, 0], [uS + 0.004, 1], [1, 1]);

  // ---- Shell sweep, sheen and meniscus ripple timing for each beetle.
  const sheenCurve: Curve = calm
    ? () => 0.5
    : keys(
      [0, 0], [uS - 0.006, 0.02], [uS + 0.015 + 0.10 + 0.14 * ag, 0.97],
      [uS + 0.22 + 0.10 * ag, 0.97], [uS + 0.36 + 0.12 * ag, 0], [1, 0],
    );
  const ringSpan = 0.08 + 0.22 * ag;
  const ringProg = (u: number): number => (calm ? 0.5 : clamp01((u - uS - 0.005) / ringSpan));
  const ringR: Curve = (u: number) => (calm ? 0.62 : 0.56 + 0.12 * ringProg(u));
  const ringW: Curve = (u: number) => (calm ? 0.014 : 0.034 * (1 - ringProg(u)) + 0.006);
  const ringA: Curve = calm
    ? () => 0.55
    : keys(
      [0, 0], [uS - 0.01, 0], [uS + 0.015, 0.85], [uS + 0.05 + 0.08 * ag, 0.62], [uS + 0.05 + 0.20 * ag, 0.34],
      [uS + 0.05 + 0.34 * ag, 0.12], [uS + 0.05 + 0.46 * ag, 0], [1, 0],
    );

  // ---- Jagged bolt skeleton in space: right (x), height (y), toward the viewer (z).
  const topX = strikeX + rnd.range(-0.50, 0.50) * k;
  const topZ = -strikeY - rnd.range(0.30, 0.75) * k;
  const NODE = 10;
  const mainPts: Vec3[] = [];
  for (let i = 0; i <= NODE; i++) {
    const s = i / NODE;
    const y = H + (0.10 - H) * s;
    const bx = topX + (strikeX - topX) * s;
    const bz = topZ + (-strikeY - topZ) * s;
    const env = Math.sin(Math.PI * s) ** 0.5;
    const jx = i === 0 || i === NODE ? 0 : rnd.range(-1, 1) * 0.38 * env * k;
    const jz = i === 0 || i === NODE ? 0 : rnd.range(-1, 1) * 0.26 * env * k;
    mainPts.push([bx + jx, y, bz + jz]);
  }

  // Always build three branches so the random stream and every other part stay put as `branches` changes.
  const MAX_BRANCHES = 3;
  const branchPts: Vec3[][] = [];
  for (let j = 0; j < MAX_BRANCHES; j++) {
    const s0 = 0.26 + j * 0.17 + rnd.range(-0.05, 0.05);
    const start = along(mainPts, s0);
    const dirSign = j % 2 === 0 ? 1 : -1;
    const endX = start[0] + dirSign * rnd.range(0.42, 0.92) * k;
    const endY = Math.max(0.10, start[1] - rnd.range(0.42, 0.92) * k);
    const endZ = start[2] + rnd.range(-0.30, 0.30) * k;
    const pts: Vec3[] = [start];
    for (let i = 1; i < 5; i++) {
      const f = i / 5;
      const env = Math.sin(Math.PI * f) ** 0.5;
      pts.push([
        start[0] + (endX - start[0]) * f + rnd.range(-1, 1) * 0.13 * env * k,
        Math.max(0.10, start[1] + (endY - start[1]) * f + rnd.range(-1, 1) * 0.09 * env * k),
        start[2] + (endZ - start[2]) * f + rnd.range(-1, 1) * 0.12 * env * k,
      ]);
    }
    branchPts.push(pts);
  }

  // ---- Beetle spots on the water, always drawn from eight seeded slots so counts only add or drop beetles.
  const MAX_BEETLES = 8;
  const spots: { x: number; y: number; rot: number; sz: number; lightAng: number }[] = [];
  for (let i = 0; i < MAX_BEETLES; i++) {
    const a = rnd.next() * TAU;
    const rr = Math.sqrt(rnd.next()) * p.spread;
    const x = Math.cos(a) * rr * W;
    const y = Math.sin(a) * rr * D;
    const rot = rnd.next() * TAU;
    const sz = rnd.range(0.82, 1.18);
    const lightAng = Math.atan2(strikeY - y, strikeX - x) - rot;
    spots.push({ x, y, rot, sz, lightAng });
  }

  // The whole pond scene fades out together at the end of the strike.
  const endFade: Curve = keys([0, 1], [0.86, 1], [1, 0]);
  const boltAlpha: Curve = calm ? endFade : keys([0, 1], [uS + 0.27, 1], [uS + 0.31, 0], [1, 0]);

  // ---- The pond surface: dark rippled water, the broken bolt reflection, ripple rings and glints.
  fx.shape(pondStormWater, {
    name: 'pond', space: 'ground', pos: [0, 0, 0], size: [W, D],
    color: 'core', color2: 'secondary', color3: 'accent',
    glow: 0.10,
    alpha: endFade,
    p: {
      flash: pondFlash, ripple: rippleGlow, glint: glintCurve,
      reach: 0.86, strikeX: strikeX / W, strikeY: strikeY / D, strikeT: uS,
      motion: calm ? 0 : 1, still: calm ? 1 : 0,
    },
  });

  // ---- Forks and main channel in the sky, behind and above the pond.
  const nBranch = Math.max(1, Math.round(p.branches));
  for (let j = 0; j < nBranch; j++) {
    const pts = branchPts[j] as Vec3[];
    const w = 0.084 * k * (1 - 0.14 * j);
    fx.ribbon({
      name: 'bolts', segments: 18,
      path: (s: number) => along(pts, s),
      head: boltHead, tail: 0,
      width: (u: number) => w * boltEnv(u),
      alpha: boltAlpha,
      taper: (s: number) => 1 - 0.82 * s,
      color: ['primary', 'accent', 'primary'],
      glow: 0.85,
    });
  }
  fx.ribbon({
    name: 'bolts', segments: 40,
    path: (s: number) => along(mainPts, s),
    head: boltHead, tail: 0,
    width: (u: number) => 0.130 * k * boltEnv(u),
    alpha: boltAlpha,
    taper: (s: number) => 0.72 + 0.34 * Math.sin(Math.PI * s),
    color: ['primary', 'core', 'core'],
    glow: 0.95,
  });
  fx.ribbon({
    name: 'bolts', segments: 40,
    path: (s: number) => along(mainPts, s),
    head: boltHead, tail: 0,
    width: (u: number) => 0.046 * k * boltEnv(u),
    alpha: boltAlpha,
    taper: (s: number) => 0.70 + 0.40 * Math.sin(Math.PI * s),
    color: 'core',
    glow: 1,
  });

  // ---- The beetles sitting on the water, each on the ground plane with its own ripple ring.
  const nBeetles = Math.max(1, Math.round(p.beetles));
  for (let i = 0; i < nBeetles; i++) {
    const sp = spots[i] as { x: number; y: number; rot: number; sz: number; lightAng: number };
    fx.shape(pondBeetle, {
      name: 'beetles', space: 'ground',
      pos: [sp.x, sp.y, 0.015 + 0.002 * i],
      size: quadS * sp.sz,
      rot: sp.rot,
      color: 'secondary', color2: 'primary', color3: 'core',
      alpha: endFade,
      p: { lit: beetleLit, sheen: sheenCurve, ringR, ringW, ringA, lightAng: sp.lightAng },
    });
  }

  // ---- Droplets flung up from the strike, spreading through space in view.
  const sprayCount = Math.max(2, Math.round(p.spray * fx.intensity));
  fx.sprites({
    name: 'spray', sprite: 'mote',
    at: uS * DURATION,
    count: sprayCount,
    emit: 0.14,
    life: [0.32, 0.80],
    from: { shape: 'disc', r: 0.20 * k, at: [strikeX, strikeY] },
    flight: { from3d: { shape: 'sphere', at: [strikeX, 0.12, -strikeY], r: 0.22 * k }, tilt: 0.55, dragZ: 0.6, flowZ: 0.06 },
    dir: Math.PI / 2,
    spread: 1.15,
    speed: [1.5 * k, 4.0 * k],
    gravity: 5.6,
    drag: 0.6,
    size: [0.026 * k, 0.060 * k],
    aspect: [1.0, 1.7],
    rot: 'velocity',
    sizeOver: keys([0, 0.55], [0.10, 1], [0.62, 0.70], [0.95, 0]),
    color: ['core', 'primary', 'accent'],
    glow: 0.85,
  });

  // ---- The flash that lights the whole pond for an instant.
  fx.post(screenTint, {
    name: 'flash', flash: true,
    color: 'primary',
    alpha: (u: number) => 0.26 * bright * pulse(u) * endFade(u),
    p: { radial: 0 },
  });
  fx.light({
    name: 'flash',
    color: 'primary',
    intensity: (u: number) => (calm ? 1.3 : 2.2) * bright * pulse(u) * endFade(u),
    radius: 3.2 * k,
    pos: [strikeX, 0.55, -strikeY],
  });

  fx.feel({ at: uS * DURATION, shake: 0.18, zoom: 0.02 });
  fx.sound('thunder', { at: uS * DURATION, volume: 0.55, pitch: 0.92 });
  fx.sound('splash', { at: uS * DURATION + 0.07, volume: 0.22, pitch: 1.15 });
}

export default defineEffect({
  id: 'water.pond-beetles-lightning',
  title: 'Pond beetles in lightning',
  category: 'water',
  use: 'Place on a pond surface when a lightning flash should light several water beetles at once, with the bolt mirrored in the water.',
  find: {
    en: [
      'pond beetles flashing in lightning',
      'water beetles lit by lightning',
      'beetles on pond struck by lightning',
      'several beetles glinting in a flash',
      'lightning flash over pond insects',
      'night pond beetles and thunder',
    ],
    zh: ['闪电照亮池塘甲虫', '雷光下的池塘水甲虫', '池塘甲虫闪电闪亮', '闪电下水面甲虫', '雷雨天池塘甲虫'],
  },
  events: ['strike.lightning', 'weather.thunder'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  extentMax: 3.0,
  center: [0, 0.55],
  kind: 'reflect',
  objects: ['beetles'],
  elemental: true,
  params: {
    beetles: { default: 6, min: 3, max: 8, about: 'How many water beetles sit on the pond and catch the flash.' },
    beetleSize: { default: 0.34, min: 0.22, max: 0.44, about: 'Half-length of a beetle in units.' },
    pondWidth: { default: 2.1, min: 1.55, max: 2.6, about: 'Half-width of the pond surface in units.' },
    boltHeight: { default: 2.7, min: 1.9, max: 3.4, about: 'Height the forked lightning climbs above the pond.' },
    branches: { default: 2, min: 1, max: 3, about: 'How many forked side branches split off the main bolt.' },
    spray: { default: 26, min: 8, max: 48, about: 'Droplets flung up where the lightning hits the water.' },
    afterglow: { default: 0.55, min: 0.3, max: 0.8, about: 'How long the reflection and shell glints linger after the strike.' },
    brightness: { default: 1, min: 0.6, max: 1.4, about: 'Brightness of the flash and the glints on the shells.' },
    spread: { default: 0.52, min: 0.30, max: 0.60, about: 'How widely the beetles scatter across the pond.' },
  },
  variants: {
    heavy: {
      about: 'A taller, brighter strike lights a crowded pond of larger beetles.',
      params: { beetles: 8, beetleSize: 0.40, boltHeight: 3.2, branches: 3, brightness: 1.25, spread: 0.58 },
    },
    still: {
      about: 'A single thin fork lingers over quiet water and a few small beetles.',
      colors: ['#8fc7ff', '#16265c', '#dff4ff'],
      speed: 0.75,
      params: { beetles: 4, beetleSize: 0.24, branches: 1, spray: 10, afterglow: 0.74, brightness: 0.9 },
    },
    quick: {
      about: 'A sharp, short flash with small beetles and a fistful of flying droplets.',
      params: { afterglow: 0.3, spray: 44, beetleSize: 0.22, beetles: 7, brightness: 1.15 },
    },
    amber: {
      about: 'Warm heat lightning turns the pond and the beetles amber.',
      colors: ['#ffb43a', '#5e2a0a', '#ff7a1a', '#fff1b8'],
      params: { beetles: 7, afterglow: 0.64, branches: 3, boltHeight: 2.4 },
    },
  },
  build: fx => make(fx, false),
  reduced: fx => make(fx, true),
});
