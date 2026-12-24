import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { beeFlower, beePool, beeReticle } from '../../shapes/bee-vision-reticles.ts';

type Params =
  | 'targets'
  | 'spread'
  | 'reticleSize'
  | 'bloomSize'
  | 'flicker'
  | 'wobble'
  | 'ticks'
  | 'petals'
  | 'pollen'
  | 'scanWidth';

/** One loop: 2 s is a whole number of drawings at 15 fps (toon) and 12 fps (pixel). */
const PERIOD = 2;
/** Seconds the play takes to close down after stop(). */
const RELEASE = 0.5;
/** Flicker beats in one period: 6 beats of 1/3 s, a whole number of drawings in both stepped themes. */
const BEATS = 6;
/** Target slots: [across, height above the ground, depth toward the viewer] in effect units, before spread. */
const SLOTS: readonly (readonly [number, number, number])[] = [
  [-0.86, 1.25, -0.12],
  [0.86, 1.25, 0.14],
  [0.05, 1.8, -0.28],
  [-0.05, 0.76, 0.28],
];
/** Half-size of the scanning ring quad at spread 1 and intensity 1, and the ring's radius inside it (fractions of the quad). */
const SCAN_BASE = 1.33;
const SCAN_R0 = 0.065;
const SCAN_R1 = 0.74;

/** Shared by the normal and reduced-motion builds so parts, colours and sounds never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { spread, reticleSize, bloomSize, flicker, wobble, ticks, petals, pollen, scanWidth } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const solid = flat ? 1 : 0;

  const n = Math.max(2, Math.min(SLOTS.length, Math.round(fx.p.targets)));
  const tickCount = Math.max(2, Math.round(ticks));
  const petalCount = Math.max(3, Math.round(petals));
  const wob = wobble * (calm ? 0.25 : 1);
  const flickDepth = flicker * (calm ? 0.55 : 1);

  const retQuad = reticleSize * 1.55 * k;
  const bloomQuad = bloomSize * 1.2 * k;
  const poolQuad = bloomSize * 1.65 * k;
  const scanQuad = SCAN_BASE * spread * k;

  // The scan ring leaves the origin and spreads across the floor; its radius fraction over the loop.
  const radiusCurve = (u: number): number => SCAN_R0 + (SCAN_R1 - SCAN_R0) * (1 - (1 - u) * (1 - u));
  const scanEnv = keys([0, 0], [0.12, 1], [0.82, 0.8], [1, 0]);
  // Normalized loop time at which the scan ring reaches a target at ground distance d.
  const lockTime = (d: number): number => {
    const rel = d / Math.max(scanQuad, 1e-4);
    const y = clamp01((rel - SCAN_R0) / (SCAN_R1 - SCAN_R0));
    return 1 - Math.sqrt(Math.max(0, 1 - y));
  };
  const wrapD = (x: number): number => {
    const f = x - Math.floor(x);
    return f > 0.5 ? f - 1 : f;
  };
  const gauss = (d: number, w: number): number => Math.exp(-(d * d) / (w * w));
  // Lock flash: a bright blip as the scan reaches the target and a smaller echo a moment later.
  const pulseAt = (u: number, lock: number): number => {
    const d = wrapD(u - lock);
    return clamp01(gauss(d, 0.05) + 0.45 * gauss(d - 0.085, 0.038));
  };
  // Cyclic stepped flicker: each beat mostly holds its level, then snaps to the next.
  const patternAt = (u: number, pat: readonly number[]): number => {
    const x = ((((u % 1) + 1) % 1) * BEATS);
    const i = Math.floor(x) % BEATS;
    const j = (i + 1) % BEATS;
    const f = x - Math.floor(x);
    const t = f < 0.72 ? 0 : (f - 0.72) / 0.28;
    const s = t * t * (3 - 2 * t);
    const a = pat[i] ?? 1;
    const b = pat[j] ?? 1;
    return a + (b - a) * s;
  };

  // Close curves: soft themes fade and shrink; flat themes shrink to zero with full alpha and no ghost.
  const closeShape = {
    size: (e: number): number => 1 - ease.in(clamp01(e / 0.72)),
    alpha: (e: number): number => 1 - clamp01(e / 0.78),
  };
  const closePollen = {
    size: (e: number): number => 1 - ease.in(clamp01(e / 0.68)),
    alpha: (e: number): number => 1 - clamp01(e / 0.74),
  };
  const closeScan = {
    size: (e: number): number => 1 - ease.in(clamp01(e / 0.68)),
    alpha: (e: number): number => 1 - clamp01(e / 0.72),
    p: { width: (e: number): number => 1 - clamp01(e / 0.58) },
  };

  const litFns: ((u: number) => number)[] = [];

  for (let i = 0; i < n; i += 1) {
    const slot = SLOTS[i] as readonly [number, number, number];
    // Seeded scatter: every play places and tilts the targets a little differently.
    const x = (slot[0] + fx.rand.range(-0.05, 0.05)) * spread;
    const y = (slot[1] + fx.rand.range(-0.05, 0.05)) * spread;
    const z = (slot[2] + fx.rand.range(-0.04, 0.04)) * spread;
    const normal: readonly [number, number, number] = [fx.rand.range(-0.26, 0.26), fx.rand.range(-0.2, 0.2), 1];
    const phase = fx.rand.range(0, TAU);
    const rot0 = fx.rand.angle();
    const bloomRot0 = fx.rand.angle();
    const lock = lockTime(Math.hypot(x, z));

    // Six-beat flicker pattern: two seeded dips and four bright beats, so every target sputters differently.
    const dipA = fx.rand.int(BEATS);
    const dipB = (dipA + 1 + fx.rand.int(BEATS - 1)) % BEATS;
    const pat: number[] = [];
    for (let b = 0; b < BEATS; b += 1) {
      if (b === dipA || b === dipB) pat.push(0.06 + 0.2 * fx.rand.next());
      else pat.push(0.78 + 0.22 * fx.rand.next());
    }
    const lit = (u: number): number => {
      const f = 1 - flickDepth * (1 - patternAt(u, pat));
      const pu = pulseAt(u, lock);
      return clamp01(f + (1 - f) * pu);
    };
    const pulse = (u: number): number => pulseAt(u, lock);
    litFns.push(lit);

    // 1. Reticle: a tilted segmented 3D ring assembly around the bloom, rocking and flickering.
    fx.shape(beeReticle, {
      name: 'reticles',
      pos: [x, y, z],
      facing: normal,
      size: retQuad,
      rot: (u) => rot0 + wob * Math.sin(TAU * u + phase),
      color: 'primary',
      color2: 'core',
      color3: 'secondary',
      alpha: 1,
      glow: soft ? 0.8 : 0.12,
      p: {
        radius: 0.7, band: 0.085, arcs: tickCount, span: 0.72, tickLen: 0.2, tickWidth: 0.062,
        ticks: tickCount, inner: 0.52, innerBand: 0.055, turn: 0, lit, pulse, solid,
      },
      close: closeShape,
    });

    // 2. UV bloom: an upright flower drawing in the target's tilted plane, its nectar guide pulsing with the lock.
    fx.shape(beeFlower, {
      name: 'blooms',
      pos: [x, y, z],
      facing: normal,
      size: bloomQuad,
      rot: (u) => bloomRot0 + wob * 0.6 * Math.sin(TAU * u + phase + 0.8),
      color: 'accent',
      color2: 'core',
      color3: 'secondary',
      alpha: 1,
      glow: soft ? 0.55 : 0.1,
      p: {
        petals: petalCount,
        open: (u) => 0.92 + 0.08 * Math.sin(TAU * u + phase),
        spin: 0,
        guide: 0.38,
        lit,
        pulse,
        solid,
      },
      close: closeShape,
    });

    // 3. Contact pool: a UV nectar-guide pool lying on the floor under the flower.
    fx.shape(beePool, {
      name: 'pools',
      space: 'ground',
      pos: [x, -z, 0],
      size: poolQuad,
      color: 'secondary',
      color2: 'primary',
      color3: 'core',
      alpha: 1,
      glow: soft ? 0.7 : 0.1,
      p: { open: 1, lit, pulse, solid },
      close: closeShape,
    });
  }

  // 4. The scanning pulse travelling across the floor from the origin; targets flash as it passes them.
  fx.shape(ring, {
    name: 'scan',
    space: 'ground',
    pos: [0, 0, 0],
    size: scanQuad,
    color: 'accent',
    color2: 'core',
    alpha: scanEnv,
    glow: soft ? 0.9 : 0.12,
    p: {
      radius: radiusCurve,
      width: (u: number): number => scanWidth * 0.767 * scanEnv(u),
      bloom: 1,
    },
    close: closeScan,
  });

  // 5. Ultraviolet pollen drifting in three dimensions through the flower cluster.
  fx.field({
    name: 'pollen',
    sprite: 'mote',
    rate: pollen * fx.intensity * (calm ? 0.55 : 1),
    life: [0.5, 1],
    from3d: { shape: 'box', w: 2.0 * spread, h: 0.9 * spread, d: 1.0 * spread, at: [0, 1.1 * spread, 0] },
    dir: Math.PI / 2,
    spread: 1.1,
    tilt: 0.3,
    speed: [0.08, 0.32],
    gravity: -0.22,
    drag: 0.9,
    flow: { strength: 0.1, scale: 0.8, scroll: 0.8, z: 0.12 },
    size: [0.042 * k, 0.085 * k],
    sizeOver: keys([0, 0.15], [0.22, 1], [0.72, 0.82], [1, 0]),
    alphaOver: (u: number): number =>
      Math.min(1, u / 0.14) * Math.min(1, (1 - u) / 0.28) * (0.55 + 0.45 * Math.abs(Math.sin(u * Math.PI * 3))),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 1 : 0.18,
    close: closePollen,
  });

  // 6. A soft light for hosts that light the scene, breathing with the reticle flicker and lock flashes.
  fx.light({
    name: 'reticles',
    pos: [0, 1.05 * spread, 0],
    color: 'accent',
    radius: 3.6 * spread,
    intensity: (u: number): number => {
      let sum = 0;
      for (const f of litFns) sum += f(u);
      return (0.2 + 0.55 * (sum / Math.max(1, n))) * (0.75 + 0.25 * k);
    },
  });

  fx.sound('shimmer', { loop: true, volume: 0.22, pitch: 1.12 });
  fx.sound('sparkle', { at: 0.04, volume: 0.3, pitch: 1.3 });
}

export default defineEffect({
  id: 'nature.bee-vision-reticles',
  title: 'Bee vision flower reticles',
  category: 'nature',
  use: 'Play over a flower bed or meadow to show a bee eye view: ultraviolet blossoms glow while a scan ring sweeps the floor and flickering reticles lock onto them.',
  find: {
    en: [
      'bee vision flower reticles',
      'bee vision',
      'flickering flower reticles',
      'bee ultraviolet flowers',
      'pollinator targeting reticles',
      'scanning flower targets',
    ],
    zh: ['蜜蜂视觉闪烁花朵准星', '蜜蜂视角花朵标记', '闪烁花朵准星', '蜜蜂紫外视觉', '花朵锁定光环'],
  },
  events: ['ui.target', 'objective', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  center: [0, 0.62],
  extent: 1.75,
  extentMax: 2.75,
  kind: 'rings',
  objects: ['blooms'],
  params: {
    targets: { default: 4, min: 2, max: 4, about: 'How many flowers the vision locks onto (whole flowers).' },
    spread: { default: 1, min: 0.95, max: 1.35, about: 'How widely the targets spread across the ground and in depth.' },
    reticleSize: { default: 0.36, min: 0.31, max: 0.52, about: 'Radius of the flickering reticle around each flower.' },
    bloomSize: { default: 0.22, min: 0.15, max: 0.24, about: 'Size of each ultraviolet flower bloom and its floor pool.' },
    flicker: { default: 0.8, min: 0, max: 1, about: 'Depth of the reticle flicker: 0 gives steady reticles.' },
    wobble: { default: 0.45, min: 0, max: 1.1, about: 'How far each reticle rocks back and forth each cycle: 0 holds it still.' },
    ticks: { default: 4, min: 3, max: 6, about: 'Tick marks and arc gaps around each reticle (whole ticks).' },
    petals: { default: 6, min: 5, max: 8, about: 'Petals around each UV flower bloom (whole petals).' },
    pollen: { default: 90, min: 20, max: 160, about: 'Ultraviolet pollen motes drifting through the field each second.' },
    scanWidth: { default: 0.09, min: 0.055, max: 0.15, about: 'Thickness of the scanning ring that sweeps the floor.' },
  },
  variants: {
    ultraviolet: {
      about: 'A deep ultraviolet pass with large violet blossoms, wide slow reticles and a thick drift of pollen.',
      colors: ['#8a5cff', '#3d1a9e', '#d9c2ff', '#f6f0ff'],
      params: { bloomSize: 0.24, reticleSize: 0.48, spread: 1.12, flicker: 0.6, wobble: 0.85, pollen: 140 },
      speed: 0.85,
    },
    strobeLock: {
      about: 'Six-tick reticles sputtering fast over small amber targets with a broad scanning ring.',
      colors: ['#ffb347', '#7a3b00', '#ffe1a1', '#fff8e6'],
      params: { ticks: 6, reticleSize: 0.34, bloomSize: 0.17, flicker: 1, wobble: 1.0, spread: 0.95, pollen: 60, scanWidth: 0.14 },
      speed: 1.15,
    },
    bloomsOnly: {
      about: 'Only the glowing ultraviolet blossoms and their floor pools, with no reticles over them.',
      colors: ['#ff7bd5', '#6a1b9a', '#ffd6f2', '#fff2fb'],
      params: { bloomSize: 0.24, flicker: 0.35, pollen: 130, wobble: 0.2, petals: 8 },
      parts: { reticles: { off: true } },
    },
    targeting: {
      about: 'A pure targeting overlay of flickering reticles locked onto bare floor pools, with no blossoms.',
      params: { reticleSize: 0.5, bloomSize: 0.16, flicker: 0.95, wobble: 0.7, ticks: 5, petals: 7, pollen: 40 },
      parts: { blooms: { off: true } },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
