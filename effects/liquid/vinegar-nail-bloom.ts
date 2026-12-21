import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dyeCloud, nailCluster, vinegarPool, vinegarStain } from '../../shapes/vinegar-nail-bloom.ts';

type Knob = 'poolSize' | 'nails' | 'spread' | 'cloudSize' | 'puffs' | 'fizz' | 'stain' | 'turbulence';

const DURATION = 3.2;
/** Pool radius as a fraction of its ground quad's half-size (leaves room for the wobble and rim). */
const POOL_UV = 0.84;
/** Ring of submerged nails as a share of the pool radius. */
const RING_SHARE = 0.42;
/** Nail height as a share of the pool radius. */
const NAIL_SHARE = 0.62;

function make(fx: Fx<Knob>, calm: boolean): void {
  const { poolSize, nails, spread, cloudSize, puffs, fizz, stain, turbulence } = fx.p as Record<Knob, number>;
  const k = Math.sqrt(fx.intensity);
  const poolR = poolSize * k;
  const quad = poolR / POOL_UV;
  const ring = poolR * RING_SHARE;
  const ringUv = ring / quad;
  const H = NAIL_SHARE * poolR;
  const nailW = 0.22 * H;
  const n = Math.max(1, Math.round(nails));
  const phase = fx.rand.range(0, TAU);
  const turb = turbulence * (calm ? 0.45 : 1);

  // Appear quickly with the liquid, hold, then draw shut at the end so no ghost stays in any theme.
  const env = (u: number): number => ease.outCubic(clamp01(u / 0.05)) * (1 - ease.inCubic(clamp01((u - 0.87) / 0.13)));
  // The brown tint creeps outward from the nails over most of the play.
  const front = (u: number): number => ease.smooth(clamp01((u * DURATION - 0.16) / (0.66 * DURATION)));

  // ---- 1. Clear liquid pool on the ground, with drifting caustics and a lit meniscus lip.
  fx.shape(vinegarPool, {
    name: 'pool', space: 'ground',
    size: (u) => quad * env(u),
    color: 'primary', color2: 'core', color3: 'accent',
    glow: 0.16,
    p: { radius: POOL_UV, wobble: 0.045, phase: phase / TAU, lines: 2.2, rim: 0.072, glint: 0.6, ripple: (u) => u * 1.6 },
  });

  // ---- 2. Brown reaction tint spreading from the submerged nails across the liquid.
  fx.shape(vinegarStain, {
    name: 'stain', space: 'ground',
    size: (u) => quad * env(u),
    color: 'gold', color2: 'secondary', color3: 'primary',
    glow: 0.12,
    p: {
      radius: POOL_UV, wobble: 0.045, phase: phase / TAU, count: n, ring: ringUv,
      front, reach: 0.8 * stain, swirl: turb,
    },
  });

  // ---- 3. The iron nails standing submerged in the pool: a ring of upright columns (3D mesh) with its
  //     flat-projected cluster shape as the 2D fallback.
  const nailShape = {
    color: 'secondary' as const, color2: 'primary' as const, color3: 'accent' as const,
  };
  fx.mesh({
    // The core halves every count under reduced motion; double here so the nails stay as they are.
    name: 'nails', geometry: 'spikes', count: calm ? n * 2 : n,
    size: (u) => H * env(u),
    radius: (u) => ring * env(u),
    rot: phase, variation: 0, speed: 0, lift: 0, gravity: 0, spin: 0,
    ...nailShape, rim: 0.55, emissive: 0.12,
    fallback: {
      shape: nailCluster,
      spec: {
        space: 'ground', size: (u) => quad * env(u), ...nailShape, glow: 0.16,
        p: { count: n, loop: ringUv, h: (0.866 * H) / quad, w: nailW / quad, phase },
      },
    },
  });

  // ---- 4. Brown billowing clouds rising off each nail into the liquid (volumes with their dye-cloud fallback).
  const cloudR = cloudSize * k;
  const cloudDrift = 0.32 * poolR * spread;
  for (let i = 0; i < n; i += 1) {
    const a = phase + (i * TAU) / n;
    const nx = Math.cos(a) * ring;
    const ny = Math.sin(a) * ring;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const at = 0.1 + i * 0.045 + fx.rand.range(0, 0.03);
    const dur = Math.min(DURATION - at - 0.04, 2.4);
    const seed = fx.rand.next();
    const grow = (u: number): number => 0.16 + 0.84 * ease.outCubic(clamp01(u / 0.5));
    const die = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.68) / 0.32));
    fx.volume({
      name: 'cloud', material: 'earth', fallback: dyeCloud,
      at, dur,
      pos: (u) => {
        const d = cloudDrift * ease.outCubic(clamp01(u / 0.86));
        return [nx + ux * d, ny + uy * d];
      },
      size: [
        (u) => cloudR * grow(u) * die(u),
        (u) => cloudR * (0.86 + 0.14 * grow(u)) * grow(u) * die(u),
      ],
      thickness: 0.62,
      density: 1,
      turbulence: turb,
      flow: 0.55 * turb,
      color: 'core', color2: 'primary', color3: 'secondary',
      alpha: keys([0, 0], [0.08, 1], [0.45, 1], [0.85, 0]),
      glow: 0.1,
      p: { age: (u) => u, phase: seed, fill: 0.76, lobes: 0.6, relief: 1 },
    });
  }

  // ---- 5. Dye puffs blooming outward through the liquid from around each nail (3D spatial emission).
  const puffN = Math.max(2, Math.round(puffs * fx.intensity));
  for (let i = 0; i < n; i += 1) {
    const a = phase + (i * TAU) / n;
    const nx = Math.cos(a) * ring;
    const ny = Math.sin(a) * ring;
    fx.field({
      name: 'bloom', sprite: 'puff', space: 'ground',
      at: 0.14 + i * 0.04,
      dur: DURATION - 0.6,
      count: puffN,
      emit: 0.65,
      life: [0.9, 1.55],
      from: { shape: 'disc', at: [nx, ny], r: 0.1 * k },
      from3d: { shape: 'sphere', at: [nx, ny, 0.08], r: 0.1 * k },
      speed: [0.3 * spread * k, 0.9 * spread * k],
      drag: 1.1,
      flow: { strength: 0.12 * turb, scale: 0.55 * k, scroll: 0.45, z: 0.06 },
      size: [0.095 * k, 0.17 * k],
      sizeOver: keys([0, 0.4], [0.25, 1], [0.72, 1.25], [1, 1.4]),
      alphaOver: fade(0.1, 0.55),
      color: ['core', 'gold', 'secondary'],
      glow: 0.3,
    });
  }

  // ---- 6. Tiny bubbles fizzing off the nails: one buoyant stream emitted around the nail ring.
  fx.field({
    name: 'fizz', sprite: 'mote', space: 'ground',
    at: 0.12,
    dur: 1.9,
    rate: fizz * fx.intensity,
    life: [0.45, 0.85],
    from: { shape: 'ring', r: ring },
    from3d: { shape: 'sphere', at: [0, 0, 0.05], r: 0.12 * k },
    speed: [0.1 * k, 0.34 * k],
    gravity: -0.4,
    gravityZ: 0.7,
    drag: 1.3,
    flow: { strength: 0.06 * turb, scale: 0.4 * k, scroll: 1.0, z: 0.25 },
    size: [0.032 * k, 0.06 * k],
    sizeOver: keys([0, 0.5], [0.2, 1], [0.78, 1.2], [1, 1.35]),
    alphaOver: fade(0.06, 0.22),
    color: ['core', 'accent', 'primary'],
    glow: 0.75,
  });

  fx.sound('drip', { at: 0.02, volume: 0.34, pitch: 0.82 });
  fx.sound('hiss', { at: 0.2, volume: 0.3, pitch: 1.1 });
  fx.sound('bubble', { at: 0.9, volume: 0.26, pitch: 1.2 });
}

export default defineEffect({
  id: 'liquid.vinegar-nail-bloom',
  title: 'Vinegar browning around nails',
  category: 'liquid',
  use: 'Play on a pool or basin of clear vinegar holding iron nails: brown rust clouds billow from the submerged nails and spread through the liquid.',
  find: {
    en: [
      'vinegar turns brown around nails',
      'nails in vinegar turning brown',
      'rust clouds spreading in vinegar',
      'brown dye blooming from submerged nails',
      'iron nails reacting in liquid',
      'vinegar browning around iron',
    ],
    zh: ['醋里钉子周围变褐', '铁钉泡醋变棕', '醋中棕色云雾扩散', '钉子生锈染棕液体'],
  },
  events: ['item.drop', 'water.splash'],
  kind: 'vapour',
  objects: ['nails'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  extentMax: 2.95,
  params: {
    poolSize: { default: 1.55, min: 1.0, max: 2.05, about: 'Radius of the clear vinegar pool in effect units.' },
    nails: { default: 4, min: 2, max: 5, about: 'How many iron nails stand submerged in the pool, rounded to a whole number.' },
    spread: { default: 1.0, min: 0.55, max: 1.45, about: 'How far the brown clouds drift outward from the nails, in units.' },
    cloudSize: { default: 0.6, min: 0.38, max: 1.0, about: 'Half-size of a billowing brown cloud above each nail.' },
    puffs: { default: 9, min: 3, max: 16, about: 'Dye puffs released from each nail.' },
    fizz: { default: 22, min: 6, max: 44, about: 'Bubbles fizzing off the nails per second.' },
    stain: { default: 0.78, min: 0.35, max: 1.15, about: 'How far the brown tint creeps across the pool from the nails.' },
    turbulence: { default: 0.75, min: 0.3, max: 1.15, about: 'Churn and curl of the brown clouds.' },
  },
  variants: {
    quickFizz: {
      about: 'A brisk, small reaction in a narrow pool with rapid fizz and tight clouds.',
      speed: 1.35,
      params: { poolSize: 1.2, cloudSize: 0.5, puffs: 12, fizz: 40, spread: 0.7, stain: 0.65 },
    },
    deepRust: {
      about: 'A heavy, slow reaction where dark rust clouds fill a wide pool with dense billows.',
      colors: ['#8a4a1c', '#3a1c0a', '#d69a52', '#fff0d6'],
      speed: 0.82,
      params: { poolSize: 2.0, cloudSize: 1.0, spread: 1.35, stain: 1.12, turbulence: 1.1 },
    },
    paleTinge: {
      about: 'A gentle soak with only a pale amber tinge creeping weakly from a few nails.',
      speed: 0.9,
      params: { cloudSize: 0.48, spread: 0.6, puffs: 4, fizz: 8, stain: 0.4 },
    },
    coldBrine: {
      about: 'A cool blue-green brine bath where bright turquoise clouds bloom from dense fizzing nails.',
      colors: ['#2f7fa3', '#123a52', '#9be0f0', '#effbff'],
      speed: 1.1,
      params: { fizz: 38, puffs: 13, turbulence: 1.05, stain: 1.05 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
