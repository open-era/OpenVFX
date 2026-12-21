import { clamp01, defineEffect, fade, keys, materialPaint, materialShape, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { billow, scorch } from '../../shapes/matter.ts';

type Params = 'height' | 'fork' | 'width' | 'density' | 'curl' | 'embers' | 'emberSize' | 'bedGlow';

const UP = Math.PI / 2;
/** Four-second seamless loop: 60 drawings at 15 fps (toon) and 48 at 12 fps (pixel). */
const PERIOD = 4;
/** Seconds the smoke takes to clear after the source stops; longer than the longest plume puff. */
const RELEASE = 2.2;
/** Drag on the rising smoke: puffs launch briskly and slow as they climb. */
const DRAG = 1.15;
/** Plume puff life ceiling, a divisor of PERIOD so the streaming loop has no seam. */
const PLUME_LIFE = 2;
/** Trunk puff life ceiling, a divisor of PERIOD. */
const TRUNK_LIFE = 0.8;
/** Ember life ceiling, a divisor of PERIOD. */
const EMBER_LIFE = 1;

/** Displacement per unit launch speed and per unit acceleration under DRAG. */
const travel = (t: number) => (1 - Math.exp(-DRAG * t)) / DRAG;
const pull = (t: number) => (t - travel(t)) / DRAG;

interface BranchDef {
  name: 'leftPlume' | 'rightPlume' | 'nearPlume';
  /** Sideways target at the plume top, in units per unit of `fork`; positive is to the right. */
  side: number;
  /** Depth target at the plume top, in units per unit of `fork`; positive is toward the viewer. */
  depth: number;
  /** Share of the climb from the fork to the tallest tip. */
  climb: number;
  /** Launch angle off vertical in radians; positive leans toward +x. */
  tilt: number;
  /** Turn of the smoke billow texture at the top. */
  spin: number;
}

/** Three plumes leaving the fork in distinct 3D directions: left-back, right-back and forward-up. */
const BRANCHES: readonly BranchDef[] = [
  { name: 'leftPlume', side: -1.1, depth: 0.35, climb: 0.96, tilt: -0.3, spin: -0.22 },
  { name: 'rightPlume', side: 1.14, depth: -0.42, climb: 0.9, tilt: 0.33, spin: 0.24 },
  { name: 'nearPlume', side: 0.14, depth: 1.05, climb: 1.06, tilt: 0.04, spin: 0.06 },
];

function make(fx: Fx<Params>, calm: boolean): void {
  const { height: H, fork, width: W, density: dens, curl, embers: emberRate, emberSize, bedGlow } =
    fx.p as Record<Params, number>;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const isPixel = fx.look.theme.pixel > 0;
  const phase = fx.rand.angle();
  const motion = calm ? 0.22 : 1;
  const forkY = 0.42 * H;
  const rise = Math.max(0.4, H - forkY);
  const zReach = 1.4 * fork;
  const pScale = W * (soft ? 1.18 : 0.76);

  // Smoke puffs: dense soot at birth scatters more light as the cloud thins and climbs.
  const smokePaint = materialPaint('smoke');
  const emberPaint = materialPaint('embers');
  const driftClose = { size: keys([0, 1], [0.5, 1], [0.9, 0]) };
  const scatterClose = { size: keys([0, 1], [0.4, 0]) };

  // ---- 1. Ember bed on the floor: charred scar, warm under-light and the low light itself.

  const bedR = 0.78 * W;
  fx.shape(scorch, {
    name: 'emberBed', space: 'ground', dur: PERIOD, pos: [0, 0.01],
    size: [bedR, bedR], color: 'core', color2: 'primary', color3: 'secondary',
    glow: soft ? 0.35 : 0,
    alpha: flat ? 1 : (u => 0.94 * (0.86 + 0.14 * Math.sin(TAU * 2 * u + phase))),
    p: { heat: u => 0.72 + 0.28 * Math.sin(TAU * 2 * u + phase), radius: 0.86, cracks: 12 },
    close: { size: keys([0, 1], [0.12, 1], [0.55, 0]), alpha: keys([0, 1], [0.12, 1], [0.55, 0]) },
  });
  if (bedGlow > 0) {
    if (soft) {
      fx.shape(glow, {
        name: 'emberBed', space: 'ground', dur: PERIOD, pos: [0, 0.04],
        size: [W * (0.95 + 0.35 * bedGlow), W * (0.95 + 0.35 * bedGlow)],
        color: 'primary', color2: 'core', glow: 0.88,
        alpha: u => clamp01(0.58 * bedGlow) * (0.86 + 0.14 * Math.sin(TAU * 3 * u + phase)),
        p: { power: 1.85, radius: 1 },
        close: { size: keys([0, 1], [0.58, 1], [0.9, 0]), alpha: keys([0, 1], [0.25, 1], [0.7, 0]) },
      });
    }
    fx.light({
      name: 'emberBed', pos: [0, 0.35], color: 'primary',
      intensity: u => (0.34 + 0.32 * bedGlow) * (0.85 + 0.15 * Math.sin(TAU * 2 * u + phase)),
      radius: 2.1 * W + 1.2,
      close: { alpha: keys([0, 1], [0.3, 1], [0.8, 0]) },
    });
  }

  // ---- 2. Trunk: one dense column rising off the bed to the fork.

  const tRise = Math.max(0.28, forkY - 0.1);
  const trunkVy = 0.62 * tRise / travel(TRUNK_LIFE);
  const trunkAy = 0.38 * tRise / pull(TRUNK_LIFE);
  const trunkRate = (8 + 8 * dens) * (flat ? 0.6 : 1) * n;
  fx.sprites({
    name: 'trunk', sprite: 'puff', rate: trunkRate, life: [0.64, TRUNK_LIFE],
    from: { shape: 'box', w: 0.4 * W, h: 0.14, at: [0, 0.1] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.12, 0], r: 0.15 * W }, flowZ: 0.16 * curl * motion },
    dir: UP, spread: 0.26, speed: [trunkVy * 0.82, trunkVy * 1.08],
    gravity: [0, trunkAy], drag: DRAG,
    size: [0.21 * pScale, 0.34 * pScale],
    sizeOver: keys([0, 0.3], [0.24, 0.72], [0.64, 1.06], [0.88, 1.2], [1, 0]),
    rot: [-0.24, 0.24], spin: calm ? 0 : [-0.5, 0.5],
    alpha: isPixel ? 0.92 : soft ? clamp01(0.52 + 0.2 * dens) : clamp01(0.86 + 0.1 * dens),
    alphaOver: isPixel ? fade(0.08, 0.14) : fade(0.08, 0.26),
    wobble: calm ? undefined : { amp: 0.13 * W * curl, freq: 1.3 },
    depthOffset: (p: Particle) => (p.r[3] - 0.5) * 0.45 * W * p.u
      + 0.12 * W * curl * motion * Math.sin(p.u * Math.PI * 1.6 + phase + p.r[0] * 2.1) * p.u,
    color: smokePaint, glow: 0, close: driftClose,
  });

  // ---- 3. Fork: three distinct plumes leaving the trunk, each with its own billowing body,
  //      a streaming puff column curving out and away, and its own embers.

  const emberCount = emberRate * n;
  for (const b of BRANCHES) {
    const climb = b.climb * rise;
    const v0y = 0.62 * climb / travel(PLUME_LIFE);
    const ay = 0.38 * climb / pull(PLUME_LIFE);
    const v0 = v0y / Math.cos(b.tilt);
    const vx = v0 * Math.sin(b.tilt);
    const ax = (b.side * fork - vx * travel(PLUME_LIFE)) / pull(PLUME_LIFE);
    const targetZ = b.depth * zReach;
    const wob = 0.2 * W * curl * motion;
    const wobZ = 0.55 * wob;
    const bPhase = fx.rand.range(-0.5, 0.5);
    const bx = (u: number) => vx * travel(u * PLUME_LIFE) + ax * pull(u * PLUME_LIFE)
      + wob * 0.35 * Math.sin(Math.PI * 1.3 * u + bPhase) * u;
    const by = (u: number) => forkY + v0y * travel(u * PLUME_LIFE) + ay * pull(u * PLUME_LIFE);
    const bz = (u: number) => targetZ * u + wobZ * Math.sin(Math.PI * 1.4 * u + bPhase) * u;

    // Thick volumetric body of the plume, seen as a rolling billow in flat views.
    const swell = keys([0, 0], [0.2, 0.86], [0.56, 1.1], [0.84, 1.02], [1, 0]);
    const volFade = keys([0, 0], [0.17, 1], [0.68, 0.9], [1, 0]);
    fx.volume({
      name: b.name, fallback: billow, ...materialShape('smoke'),
      dur: PERIOD, pos: (u: number): [number, number, number] => [bx(u), by(u), bz(u)],
      size: [u => W * 0.36 * swell(u), u => W * 0.48 * swell(u)],
      thickness: 0.7, density: flat ? 1 : 0.55 + 0.28 * dens, turbulence: 0.7 * curl,
      flow: calm ? 0.32 : 0.5 + 0.15 * curl,
      rot: u => b.spin + 0.2 * Math.sin(Math.PI * 1.2 * u + bPhase),
      alpha: flat ? 1 : (u => 0.74 * volFade(u)),
      p: { age: u => 0.06 + 0.72 * u, light: 2.2, relief: 1.12 },
      close: { size: keys([0, 1], [0.12, 1], [0.5, 0]), alpha: keys([0, 1], [0.12, 1], [0.5, 0]) },
    });

    // Continuous stream of puffs climbing the plume and fanning out in depth.
    const branchRate = (5 + 5 * dens) * (flat ? 0.6 : 1) * n;
    fx.sprites({
      name: b.name, sprite: 'puff', rate: branchRate, life: [1.55, PLUME_LIFE],
      from: { shape: 'disc', r: 0.1 * W, at: [0, forkY] },
      dir: UP - b.tilt, spread: 0.16, speed: [v0 * 0.86, v0 * 1.08],
      gravity: [ax, ay], drag: DRAG,
      size: [0.23 * pScale, 0.38 * pScale],
      sizeOver: keys([0, 0.34], [0.27, 0.8], [0.62, 1.08], [0.86, 1.22], [1, 0]),
      rot: [0, TAU], spin: calm ? 0 : [-0.55, 0.55],
      alpha: isPixel ? 0.92 : soft ? clamp01(0.52 + 0.2 * dens) : clamp01(0.86 + 0.08 * dens),
      alphaOver: isPixel ? fade(0.08, 0.14) : fade(0.08, 0.24),
      wobble: calm ? undefined : { amp: 0.16 * W * curl, freq: 1.25 },
      depthOffset: (p: Particle) => targetZ * p.u
        + wobZ * Math.sin(p.u * Math.PI * 1.4 + bPhase + p.r[0] * 1.5) * p.u
        + (p.r[3] - 0.5) * 0.55 * W * p.u,
      color: smokePaint, glow: 0, close: driftClose,
    });

    // Glowing embers carried up inside the plume: a 3D cone from the fork along its direction.
    if (emberCount > 0) {
      const dx = b.side * fork, dy = climb, dz = targetZ;
      const len = Math.hypot(dx, dy, dz) || 1;
      const plan = Math.atan2(dy, dx);
      const elev = Math.asin(Math.max(-1, Math.min(1, dz / len)));
      const em = emberSize * (soft ? 1.22 : 1);
      fx.field({
        name: 'embers', sprite: 'spark', rate: emberCount, life: [0.78, EMBER_LIFE],
        from: { shape: 'disc', r: 0.12 * W, at: [0, forkY] },
        from3d: { shape: 'cone', r: 0.11 * W, h: 0.45 * len, at: [0, forkY, 0] },
        dir: plan, tilt: elev, spread: 0.36, speed: [0.5 * len, 1.05 * len],
        gravity: [ax * 0.55, ay * 0.8 + 0.12], gravityZ: b.depth * 0.3 * fork,
        drag: DRAG, dragZ: 0.95,
        flow: { strength: 0.14 * curl * motion, scale: 0.45, scroll: 1.1, z: 0.12 * b.depth },
        size: [0.032 * em, 0.07 * em], aspect: [1.6, 3], sizeOver: keys([0, 0.45], [0.4, 1], [0.78, 0.9], [1, 0]),
        alphaOver: fade(0.04, 0.18), color: emberPaint, glow: soft ? 0.95 : 0.3,
        close: scatterClose,
      });
    }
  }

  // ---- 4. Embers lifting off the bed and into the base of the trunk.

  if (emberCount > 0) {
    const em = emberSize * (soft ? 1.22 : 1);
    fx.field({
      name: 'embers', sprite: 'spark', rate: emberCount * 0.45, life: [0.78, EMBER_LIFE],
      from: { shape: 'disc', r: 0.3 * W, at: [0, 0.06] },
      from3d: { shape: 'sphere', r: 0.26 * W, at: [0, 0.1, 0] },
      dir: UP, spread: 0.8, tilt: 0, speed: [0.7 * forkY, 1.25 * forkY],
      gravity: [0, 1.5], drag: 0.9,
      flow: { strength: 0.16 * curl * motion, scale: 0.48, scroll: 1.2, z: 0.22 },
      size: [0.028 * em, 0.058 * em], aspect: [1.5, 2.8], sizeOver: keys([0, 0.45], [0.4, 1], [0.78, 0.9], [1, 0]),
      alphaOver: fade(0.04, 0.2), color: emberPaint, glow: soft ? 0.95 : 0.3,
      close: scatterClose,
    });
  }

  // ---- Sound: low furnace rush while burning, soft wind as it dies.

  fx.sound('whoosh', { volume: 0.36, pitch: 0.62 });
  fx.sound('rain', { loop: true, volume: 0.24, pitch: 0.58 });
  fx.sound('whoosh', { when: 'stop', volume: 0.28, pitch: 0.78 });
}

export default defineEffect({
  id: 'smoke.branching-ember-plumes',
  title: 'Branching ember plumes',
  category: 'smoke',
  use: 'Place at a burning ember bed, vent or pyre when the smoke should rise as one column, fork into distinct plumes and carry glowing embers; stop it when the fire dies down.',
  find: {
    en: ['branching smoke with rising embers', 'forked smoke plumes', 'smoke splitting into plumes', 'wildfire branching smoke', 'rising embers in forked smoke'],
    zh: ['分叉烟雾与上升火星', '烟雾分成三股', '带火星的分支烟柱', '野火分叉浓烟', '余烬随烟上升'],
  },
  events: ['fire.burn', 'weather.fog'],
  timing: 'loop', duration: PERIOD, release: RELEASE, attack: 0.22,
  kind: 'vapour', objects: [], elemental: true,
  center: [0, 1.45], extent: 2.75, extentMax: 4.2,
  params: {
    height: { default: 2.9, min: 2, max: 4, about: 'Height of the tallest forked plume above the ember bed.' },
    fork: { default: 1, min: 0.55, max: 1.55, about: 'How far the three plumes splay sideways and in depth above the fork.' },
    width: { default: 1, min: 0.65, max: 1.5, about: 'Breadth of the smoke trunk, plumes, bed and puff sizes.' },
    density: { default: 1, min: 0.45, max: 1.8, about: 'Thickness and opacity of the billowing smoke and how many puffs stream up.' },
    curl: { default: 1, min: 0.25, max: 1.8, about: 'How much each plume curls and wanders sideways and in depth.' },
    embers: { default: 22, min: 0, max: 40, about: 'Glowing embers rising inside each plume per second; 0 for none.' },
    emberSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the glowing embers and sparks.' },
    bedGlow: { default: 1, min: 0, max: 2, about: 'Strength of the warm glow and light on the ember bed; 0 for a dark charred bed.' },
  },
  variants: {
    forge: {
      about: 'A low, wide, hot forge bed whose plumes splay far apart under a dense storm of large embers.',
      colors: ['#ff9b3d', '#5a2110', '#ffe27c'],
      params: { height: 2.5, fork: 1.35, width: 1.3, density: 1.35, curl: 1.25, embers: 34, emberSize: 1.32, bedGlow: 1.8 },
      speed: 1.15,
    },
    chimney: {
      about: 'A tall, slender, cool chimney plume with a tight fork and only a few drifting sparks.',
      colors: ['#cfdcea', '#5d6d84', '#f4fbff'],
      params: { height: 3.8, fork: 0.62, width: 0.72, density: 0.72, curl: 0.5, embers: 5, emberSize: 0.72, bedGlow: 0.35 },
      speed: 0.85,
    },
    wildfire: {
      about: 'Soaring wildfire plumes torn wild in a gale, throwing a heavy shower of glowing embers.',
      colors: ['#ff5a22', '#5b160c', '#ffd25c'],
      params: { height: 3.9, fork: 1.45, width: 1.35, density: 1.6, curl: 1.65, embers: 38, emberSize: 1.32, bedGlow: 1.7 },
      speed: 1.2,
    },
    peat: {
      about: 'A low smouldering peat bed: heavy slow smoke forks low over a wide glowing bed with few embers.',
      colors: ['#c98a4b', '#402a1e', '#ffd9a0'],
      params: { height: 2.2, fork: 1.25, width: 1.35, density: 1.5, curl: 0.6, embers: 7, emberSize: 0.8, bedGlow: 1.9 },
      speed: 0.78,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
