import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { heartBloom, warmFloorPool } from '../../shapes/warm-cord-heartbeat.ts';

type Params = 'length' | 'thickness' | 'curl' | 'lift' | 'tempo' | 'pulseSpan' | 'poolSize' | 'ringReach' | 'embers';

const DURATION = 2;
const RELEASE = 0.5;
const ATTACK = 0.18;
/** Heartbeat phase of the strong lub and the softer dub within one beat cycle. */
const LUB = 0.16;
const DUB = 0.42;

/** Ferrule collar at each cord end: a small turned sleeve, bottom to top. */
const FERRULE_PROFILE = [
  [0, 0], [0.44, 0], [0.58, 0.12], [0.6, 0.3], [0.42, 0.46], [0.4, 0.82], [0.5, 0.94], [0.5, 1], [0, 1],
] as const;

const wrap01 = (x: number): number => x - Math.floor(x);

/** A gaussian bump on a circle of period 1, so the beat curve closes cleanly across the loop boundary. */
const waveAt = (p: number, c: number, w: number): number => {
  const d = p - c - Math.round(p - c);
  return Math.exp(-(d * d) / (w * w));
};

/** One heartbeat: a strong lub followed by a softer dub. */
const beatAt = (p: number): number => 0.95 * waveAt(p, LUB, 0.075) + 0.55 * waveAt(p, DUB, 0.06);

/** The warm cord, its heartbeat pulses and the floor light beneath it. Shared by the full and calm versions. */
function buildCord(fx: Fx<Params>, calm: boolean): void {
  const pr = fx.p;
  const k = Math.sqrt(fx.intensity);
  const half = pr.length * 0.5 * k;
  const thick = pr.thickness * k;
  const curl = pr.curl * k;
  const lift = pr.lift * k;
  const beats = Math.max(1, Math.round(pr.tempo));
  const cycle = DURATION / beats;
  const span = clamp01(pr.pulseSpan);
  const seedShift = fx.rand.next();
  const twistPhase = (fx.rand.next() - 0.5) * 0.6;

  const beatOf = (g: number): number => beatAt(wrap01(wrap01(g) * beats));

  // The cord arches in the middle and meanders toward and away from the viewer in depth; its ends rest on the
  // ground at the two ferrules. It breathes with every beat.
  const cordAt = (s: number, g: number): Vec3 => {
    const b = beatOf(g);
    const breathe = calm ? 0.9 + 0.05 * b : 0.82 + 0.18 * b;
    const x = (2 * s - 1) * half;
    const y = thick * 0.5 + lift * Math.sin(Math.PI * s) ** 1.3 * breathe;
    const z = curl * Math.sin(Math.PI * s) * Math.sin(TAU * s + twistPhase) * (0.9 + 0.1 * b);
    return [x, y, z];
  };

  const closeSoft = { size: keys([0, 1], [0.16, 1.04], [0.7, 0]), alpha: keys([0, 1], [0.2, 1], [0.66, 0]) };

  // ---- 1. Warm pool of light on the floor beneath the cord, an oval under the arch with a swelling hot patch
  // and beat ripples.
  const poolQuad = half * pr.poolSize * 1.38;
  fx.shape(warmFloorPool, {
    name: 'floorPool',
    space: 'ground',
    pos: [0, 0],
    size: poolQuad,
    color: 'secondary', color2: 'gold', color3: 'accent',
    glow: 0.3,
    p: {
      radius: 0.56,
      pulse: (u: number) => beatOf(u),
      ripple: (u: number) => (calm ? 0.3 + 0.12 * beatOf(u) : wrap01(u * beats)),
      width: 0.07,
      seedShift,
      glow: 1,
    },
    close: { size: keys([0, 1], [0.18, 1.05], [0.72, 0]), p: { width: keys([0, 1], [0.5, 0.9], [0.8, 0]) } },
  });

  // ---- 2. Heartbeat rings spreading across the pool from under the knot; elliptical to match the pool.
  const addRing = (frac: number, strength: number, c0: Role, c1: Role): void => {
    const rx = poolQuad * pr.ringReach * 0.86;
    const size = [rx, rx * 0.677] as const;
    if (calm) {
      fx.shape(ring, {
        name: 'beatRings', space: 'ground', pos: [0, 0], dur: DURATION,
        size,
        color: c0, color2: c1,
        alpha: (u: number) => strength * (0.4 + 0.5 * beatOf(u)),
        glow: 0.55,
        p: { radius: (u: number) => 0.38 + 0.16 * strength + 0.08 * beatOf(u), width: 0.06 * strength, bloom: 0.5 },
        close: { size: keys([0, 1], [0.18, 1.05], [0.7, 0]) },
      });
      return;
    }
    fx.shape(ring, {
      name: 'beatRings', space: 'ground', pos: [0, 0], at: frac * cycle, dur: cycle,
      size,
      color: c0, color2: c1,
      alpha: keys([0, 1], [0.1, 1], [0.5, 0.7], [0.9, 0], [1, 0]),
      glow: 0.6,
      p: {
        radius: ramp01(0.12, 0.86),
        width: keys([0, 0.095 * strength], [0.45, 0.06 * strength], [0.9, 0.012], [1, 0]),
        bloom: 0.5,
      },
      close: { size: keys([0, 1], [0.18, 1.05], [0.7, 0]) },
    });
  };
  addRing(LUB, 1, 'accent', 'core');
  addRing(DUB, 0.68, 'accent', 'gold');

  // ---- 3. The warm cord: a thick body band with a glowing inner filament, both arching in space.
  fx.ribbon({
    name: 'cord',
    dur: DURATION,
    path: (s, u) => cordAt(s, u),
    width: (u) => thick * (1.0 + 0.08 * beatOf(u)),
    taper: () => 1,
    color: ['secondary', 'gold', 'secondary'],
    glow: 0.12,
    segments: 44,
    close: closeSoft,
  });
  fx.ribbon({
    name: 'cord',
    dur: DURATION,
    path: (s, u) => cordAt(s, u),
    width: (u) => thick * (0.26 + 0.13 * beatOf(u)),
    taper: () => 1,
    color: 'accent',
    glow: 0.5,
    segments: 44,
    close: closeSoft,
  });

  // ---- 4. A solid ferrule collar at each end of the cord, standing on the ground.
  fx.mesh({
    name: 'cord',
    geometry: { kind: 'lathe', profile: FERRULE_PROFILE, segments: 12 },
    count: 2,
    radius: half,
    size: thick * 1.7,
    color: 'secondary', color2: 'gold', color3: 'accent',
    rim: 0.55,
    emissive: 0.1,
    variation: 0,
    fallback: 'none',
    close: closeSoft,
  });

  // ---- 5. Heartbeat pulses: a strong lub and a softer dub racing outward from the knot to both ends of the cord.
  const env = keys([0, 0], [0.14, 1], [0.6, 0.86], [0.88, 0], [1, 0]);

  const addPulse = (frac: number, side: 1 | -1, strength: number, reachFactor: number): void => {
    const sp = span * reachFactor;
    // The strong lub pulse is hot core near the knot and cools to accent toward the ends; the dub stays accent.
    const color: Role | readonly Role[] = strength > 0.8 ? ['accent', 'core', 'accent'] : 'accent';
    if (calm) {
      const base = 0.09 + sp * 0.55;
      const shift = strength > 0.8 ? 0 : base * 0.55 + sp * 0.35;
      const mid = clamp01(0.5 + side * (base + shift));
      const tail = clamp01(mid - sp * 0.5);
      const head = clamp01(mid + sp * 0.5);
      fx.ribbon({
        name: 'pulses', dur: DURATION,
        path: (s, u) => cordAt(s, u),
        tail: () => tail, head: () => head,
        width: (u) => thick * strength * 0.82 * (0.38 + 0.62 * beatOf(u)),
        taper: () => 1,
        color,
        glow: 0.8,
        segments: 18,
        close: closeSoft,
      });
      return;
    }
    const at = frac * cycle;
    const path = (s: number, u: number): Vec3 => cordAt(s, wrap01((at + u * cycle) / DURATION));
    const travel = (u: number): number => ease.outCubic(clamp01(u / 0.88));
    const lo = (u: number): number => clamp01(0.5 + side * (travel(u) - sp * 0.5));
    const hi = (u: number): number => clamp01(0.5 + side * (travel(u) + sp * 0.5));
    fx.ribbon({
      name: 'pulses', at, dur: cycle,
      path,
      tail: side > 0 ? lo : hi,
      head: side > 0 ? hi : lo,
      width: (u) => thick * strength * env(u) * 1.15,
      taper: (q) => (side > 0 ? 0.45 + 0.55 * q : 1 - 0.55 * q),
      color,
      glow: 0.9,
      segments: 22,
      close: closeSoft,
    });
  };
  addPulse(LUB, 1, 1, 1);
  addPulse(LUB, -1, 1, 1);
  addPulse(DUB, 1, 0.66, 0.68);
  addPulse(DUB, -1, 0.66, 0.68);

  // ---- 6. Warm embers lifting off the cord, born through its whole volume in space.
  const midY = thick * 0.5 + lift * 0.5;
  fx.field({
    name: 'embers',
    sprite: 'mote',
    rate: pr.embers * fx.intensity,
    life: [0.5, 1],
    from3d: {
      shape: 'box',
      at: [0, midY, 0],
      w: half * 1.6,
      h: lift + thick + 0.16,
      d: Math.max(0.16, curl * 2 + thick * 1.6),
    },
    speed: calm ? [0.04, 0.18] : [0.06, 0.38],
    gravity: calm ? -0.15 : -0.5,
    drag: 0.8,
    flow: { strength: calm ? 0.05 : 0.2, scale: 0.6, scroll: 0.7, z: 0.1 },
    size: [0.06 * k, 0.13 * k],
    sizeOver: keys([0, 0], [0.18, 1], [0.68, 0.65], [1, 0]),
    color: ['core', 'accent', 'gold'],
    alphaOver: fade(0.14, 0.5),
    glow: 0.85,
    close: closeSoft,
  });

  // ---- 7. The glowing heartbeat knot on top of the arch, pulsing with lub and dub.
  const heartR = thick * 2.3;
  fx.shape(heartBloom, {
    name: 'heartNode',
    dur: DURATION,
    pos: (u: number) => cordAt(0.5, u),
    size: (u: number) => heartR * (0.9 + 0.16 * beatOf(u)),
    color: 'core', color2: 'accent', color3: 'gold',
    glow: 0.6,
    p: {
      radius: 0.4,
      pulse: (u: number) => beatOf(u),
      ring: (u: number) => (calm ? 0.26 + 0.12 * beatOf(u) : wrap01(u * beats)),
      rays: 9,
      seedShift,
      glow: 1,
    },
    close: { size: keys([0, 1], [0.16, 1.05], [0.7, 0]), alpha: keys([0, 1], [0.22, 1], [0.66, 0]) },
  });

  // ---- 8. A low steady hum under each heartbeat tick.
  fx.sound('hum', { loop: true, volume: 0.16, pitch: 0.95 });
  for (let j = 0; j < beats; j += 1) {
    fx.sound('tick', { at: (j + LUB) * cycle, pitch: 0.56, volume: 0.22 });
    fx.sound('tick', { at: (j + DUB) * cycle, pitch: 0.7, volume: 0.13 });
  }
}

/** Eased outward sweep for the floor ring radius. */
function ramp01(a: number, b: number) {
  return (u: number): number => a + (b - a) * ease.outCubic(clamp01(u));
}

export default defineEffect({
  id: 'energy.warm-cord-heartbeat',
  title: 'Warm cord heartbeat glow',
  category: 'energy',
  kind: 'cord',
  objects: ['cord'],
  use: 'Place along a cable, tether or lifeline for a warm glowing cord that arches in space and sends lub-dub heartbeat pulses out along it, with a floor light pool, rings and rising embers.',
  find: {
    en: ['warm cord heartbeat glow', 'glowing cord heartbeat', 'pulsing warm cord', 'heartbeat rope light', 'living cable pulse', 'warm lifeline glow', 'throbbing cord light'],
    zh: ['温暖绳索心跳光', '暖色线缆脉动', '心跳发光绳索', '发热绳脉动光', '温暖缆线心跳光'],
  },
  events: ['buff.regen', 'charge.gather'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  attack: ATTACK,
  extent: 1.65,
  extentMax: 2.75,
  params: {
    length: { default: 2.7, min: 1.7, max: 3.9, about: 'Span of the cord across the floor in units.' },
    thickness: { default: 0.24, min: 0.15, max: 0.34, about: 'Thickness of the cord, its pulses and its ferrule collars.' },
    curl: { default: 0.72, min: 0.25, max: 1.3, about: 'How far the cord meanders toward and away from the viewer in depth.' },
    lift: { default: 0.45, min: 0.06, max: 0.9, about: 'How high the middle of the cord arches off the ground.' },
    tempo: { default: 2, min: 1, max: 4, about: 'Heartbeats per loop, rounded to a whole number; 4 is a fast pulse.' },
    pulseSpan: { default: 0.22, min: 0.12, max: 0.36, about: 'Share of the cord length each travelling pulse lights.' },
    poolSize: { default: 0.9, min: 0.6, max: 1.15, about: 'Size of the warm floor pool relative to the cord span.' },
    ringReach: { default: 1.0, min: 0.65, max: 1.15, about: 'How far the heartbeat rings spread over the pool.' },
    embers: { default: 26, min: 6, max: 40, about: 'Warm embers rising from the cord every second.' },
  },
  variants: {
    warmEmber: {
      about: 'A slow resting heartbeat in deep amber and ember orange, with a broad warm pool and few rising sparks.',
      colors: ['#ff9a3c', '#6b2418', '#ffd978', '#fff4dc'],
      params: { tempo: 1, pulseSpan: 0.28, thickness: 0.26, lift: 0.4, poolSize: 1.05, embers: 14 },
    },
    feverPulse: {
      about: 'A fast racing heartbeat with short bright pulses whipping out along a raised cord and dense sparks.',
      colors: ['#ff5a3c', '#6e1026', '#ffb347', '#fff6ea'],
      params: { tempo: 4, pulseSpan: 0.3, thickness: 0.27, lift: 0.62, poolSize: 1.05, embers: 34 },
    },
    miniCord: {
      about: 'A small compact cord for a handheld item or a narrow stage, with a low arch and a tight pool.',
      scale: 0.72,
      colors: ['#ffbe55', '#5c2a2c', '#ff8a5c', '#fff3d6'],
      params: { length: 2, thickness: 0.18, curl: 0.4, lift: 0.3, poolSize: 0.75, ringReach: 0.75, embers: 10 },
    },
    floorCoil: {
      about: 'A thick cord lying low in a wide S on the ground, its broad pool and rings spreading far around it.',
      colors: ['#ffc16b', '#7a4a12', '#ff8a2e', '#fffbe8'],
      params: { lift: 0.1, curl: 1.08, thickness: 0.28, poolSize: 1.15, ringReach: 1.15, embers: 26 },
    },
    bareGlow: {
      about: 'Only the heartbeat pulses, light pool, rings and embers along the cord path, with the cord itself switched off.',
      colors: ['#ffd36b', '#7a4a12', '#fff2c4', '#fffbe8'],
      parts: { cord: { off: true } },
    },
  },
  build(fx) {
    buildCord(fx, false);
  },
  reduced(fx) {
    buildCord(fx, true);
  },
});
