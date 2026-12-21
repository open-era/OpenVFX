import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { ropeLashing, twistedRope, woolTuft } from '../../shapes/wool-tuft-rope.ts';

type Params = 'span' | 'gauge' | 'sag' | 'turns' | 'tuft' | 'drop' | 'locks' | 'sway' | 'wisps';

interface Lock {
  rootX: number;
  rootY: number;
  fan: number;
  len: number;
  curl: number;
  phase: number;
  width: number;
  back: boolean;
  colors: readonly Role[];
}

/** Three seconds: a whole number of drawings in every stepped theme and a multiple of the wisps' longest life (1.5 s). */
const PERIOD = 3;
const RELEASE = 0.6;

function build(fx: Fx<Params>, calm: boolean): void {
  const { span, gauge, sag, turns, tuft, drop, locks, sway, wisps } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.14 : 1;
  const soft = fx.look.edge > 0.2;

  // Rope geometry: the ends sit at baseY and the belly dips by `sag`, so the tie point is at P.
  const baseY = 1.0;
  const Px = 0;
  const Py = baseY - sag;
  const h = tuft * 1.1;
  const w = tuft * 1.02;
  const gap = 0.06;
  const clumpOff = gap + 0.94 * h;
  const phase = fx.rand.angle();
  const lean = fx.rand.range(-0.05, 0.05);

  // Damped pendulum swing of the whole tuft about the tie point, plus a small asymmetric overshoot.
  const swing = (u: number): number => {
    const a = sway * motion * 0.62;
    return a * (Math.sin(TAU * u + phase) + 0.30 * Math.sin(TAU * 2 * u + phase * 2.1)) + lean * motion;
  };
  const around = (lx: number, ly: number, a: number): Vec2 => {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [Px + lx * c - ly * s, Py + lx * s + ly * c];
  };

  // Closing curves for the release after stop(): the standing parts shrink shut (flat themes have no fades).
  const close = { size: keys([0, 1], [0.16, 0.86], [0.72, 0]) };
  const lockClose = { size: keys([0, 1], [0.2, 0.9], [0.7, 0]), alpha: keys([0, 1], [0.24, 0]) };
  const grainClose = { size: keys([0, 1], [0.26, 0]) };

  // ---- 1. Rope: twisted fibre line across the frame, gently sagging and breathing in the breeze. ----
  const halfH = sag / 2 + gauge * 2.3;
  const ropeMidY = baseY - sag / 2;
  const ropeRuv = (gauge / halfH) * 1.27;
  const endUv = Math.max(0.3, 0.93 - ropeRuv);
  fx.shape(twistedRope, {
    name: 'rope',
    pos: [0, ropeMidY],
    size: [span, halfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0,
    close,
    p: {
      sag: sag / 2 / halfH,
      thick: gauge / halfH,
      turns,
      ripple: (sway * motion * 0.1) / halfH,
      phase: phase / TAU,
      ends: endUv,
    },
  });

  // ---- 2. Loose fibre locks gathered into the clump, seeded once so back and front sets match. ----
  const count = Math.max(4, Math.round(locks * Math.max(0.6, Math.sqrt(fx.intensity))));
  const lockList: Lock[] = [];
  for (let i = 0; i < count; i += 1) {
    const f = count > 1 ? (i / (count - 1)) * 2 - 1 : 0;
    const depth = fx.rand.range(0.8, 1.05);
    const rootX = f * w * 0.58 + fx.rand.range(-0.07, 0.07) * w;
    const rootY = -h * (0.16 + 0.44 * (1 - 0.35 * f * f)) * depth;
    const len = drop * fx.rand.range(0.5, 1.45) * (0.75 + 0.3 * Math.sqrt(1 - 0.5 * f * f));
    const fan = f * w * 0.48 + fx.rand.range(-0.08, 0.08) * w;
    const curl = fx.rand.range(-0.22, 0.22);
    const colors: readonly Role[] = i % 4 === 0 ? ['core', 'primary', 'secondary']
      : i % 4 === 1 ? ['primary', 'accent', 'secondary']
        : i % 4 === 2 ? ['accent', 'core', 'primary']
          : ['primary', 'core', 'accent'];
    lockList.push({
      rootX,
      rootY,
      fan,
      len,
      curl,
      phase: fx.rand.angle(),
      width: 0.125 * Math.sqrt(tuft / 0.85) * fx.rand.range(0.75, 1.3) * (i % 2 === 0 ? 0.88 : 1),
      back: i % 2 === 0,
      colors,
    });
  }
  const lockPath = (lock: Lock) => (s: number, u: number): Vec2 => {
    const droop = s * s * (1 - 0.15 * s);
    const wv = lock.curl * Math.sin(5.2 * s + lock.phase) * s
      + 0.06 * Math.sin(8.5 * s + lock.phase * 1.7) * s;
    const flut = sway * motion * 0.3 * s * s
      * (Math.sin(TAU * u + lock.phase - 3.0 * s) + 0.35 * Math.sin(TAU * 2 * u + lock.phase * 1.7 - 4.4 * s));
    const lx = lock.rootX + lock.fan * droop + wv + flut;
    const ly = -clumpOff + lock.rootY - lock.len * s
      + 0.05 * sway * motion * s * Math.cos(TAU * u + lock.phase + 2.2 * s);
    return around(lx, ly, swing(u));
  };
  const drawLock = (lock: Lock): void => {
    fx.ribbon({
      name: 'locks',
      segments: 12,
      head: 1,
      tail: 0,
      width: lock.width,
      taper: (s) => (0.58 + 0.42 * Math.sin(Math.PI * Math.min(1, s * 0.82 + 0.32))) * (1 - 0.78 * s * s * s),
      color: lock.colors,
      glow: soft ? 0.08 : 0.04,
      close: lockClose,
      path: lockPath(lock),
    });
  };
  for (const lock of lockList) if (lock.back) drawLock(lock);

  // ---- 3. Tuft: the crimped fleece clump, swinging with the locks and bulging gently in the air. ----
  fx.shape(woolTuft, {
    name: 'tuft',
    size: [w, h],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    pos: (u) => around(0, -clumpOff, swing(u)),
    rot: (u) => swing(u),
    glow: 0.05,
    close,
    p: { sway: sway * motion * 0.55, phase: phase / TAU, curl: calm ? 0.3 : 0.75 },
  });
  for (const lock of lockList) if (!lock.back) drawLock(lock);

  // ---- 4. Lashing: criss-cross twine turns binding the cinched neck onto the rope, plus two loose tails. ----
  const tieScale = Math.sqrt(tuft / 0.85);
  const tieW = 0.4 * tieScale;
  const tieH = 0.46 * tieScale;
  const tieOff = 0.02;
  fx.shape(ropeLashing, {
    name: 'knot',
    size: [tieW, tieH],
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    pos: (u) => around(0, -tieOff, swing(u) * 0.8),
    rot: (u) => swing(u) * 0.8,
    glow: 0.03,
    close,
    p: { wraps: 4, phase: phase / TAU },
  });
  for (const side of [0, 1] as const) {
    const dirX = (side === 0 ? 1 : -0.7) * fx.rand.range(0.12, 0.28);
    const tailLen = fx.rand.range(0.46, 0.64) * tieScale;
    const tailPhase = fx.rand.angle();
    const rootX = 0.1 * tieScale + fx.rand.range(-0.02, 0.02);
    fx.ribbon({
      name: 'knot',
      segments: 10,
      head: 1,
      tail: 0,
      width: 0.085 * tieScale,
      taper: (s) => 1 - 0.45 * s,
      color: ['core', 'accent', 'primary'],
      glow: 0.05,
      close: lockClose,
      path: (s, u) => {
        const a = swing(u) * 0.8;
        const wx = dirX * s + 0.1 * motion * sway * s * s * Math.sin(TAU * u + tailPhase - 3.0 * s)
          + 0.03 * Math.sin(5.0 * s + tailPhase);
        const wy = -tieOff + 0.02 - tailLen * s;
        return around(rootX + wx, wy, a);
      },
    });
  }

  // ---- 5. Volumetric down: fine wool fibres filling a sphere of air around the clump in depth. ----
  const cy = Py - clumpOff;
  const grain = (soft ? 1.65 : 1.15) / Math.sqrt(fx.look.chunk);
  fx.field({
    name: 'fluff',
    sprite: 'mote',
    rate: 26 * k,
    life: [0.75, 1.5],
    from3d: { shape: 'sphere', at: [0, cy - 0.08 * h, 0], r: tuft * 0.98 },
    speed: [0.05, 0.4 * motion],
    drag: 1.5,
    size: [0.045 * grain, 0.1 * grain],
    sizeOver: keys([0, 0], [0.2, 1], [0.68, 0.78], [1, 0]),
    alphaOver: keys([0, 0], [0.18, 1], [0.62, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: 0.08,
    flow: { strength: 0.22 * motion, scale: 0.55, scroll: 1.5, z: 0.24 * motion },
    close: grainClose,
  });

  // ---- 6. Wisps: loose lint flecks shed into the air around the tuft in depth, drifting gently down. ----
  fx.field({
    name: 'wisps',
    sprite: 'mote',
    rate: wisps * fx.intensity * (calm ? 0.6 : 1),
    life: [0.75, 1.5],
    from3d: { shape: 'box', at: [0, cy - 0.15 * h, 0], w: tuft * 2.1, h: h * 1.9, d: tuft * 1.25 },
    speed: [0.06, 0.36 * motion],
    gravity: 0.55,
    drag: 0.9,
    size: [0.05 * grain, 0.11 * grain],
    sizeOver: keys([0, 0], [0.16, 1], [0.7, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 1], [0.6, 0.8], [1, 0]),
    color: ['accent', 'primary', 'core'],
    glow: 0.06,
    flow: { strength: 0.3 * motion, scale: 0.8, scroll: 1.1, z: 0.3 * motion },
    close: grainClose,
  });

  fx.sound('wind', { loop: true, volume: 0.13, pitch: 0.9 });
}

export default defineEffect({
  id: 'ambient.wool-tuft-rope',
  title: 'Wool tuft tied to rope',
  category: 'ambient',
  use: 'Hang on a rope or clothesline in an outdoor or craft scene for a fluffy wool tuft lashed to the cord, swaying and shedding lint in the breeze.',
  find: {
    en: ['wool tuft tied to rope', 'fluffy wool tuft hanging on a rope', 'wool clump lashed to a cord', 'tied wool tassel swaying', 'raw fleece knot on rope'],
    zh: ['系在绳子上的羊毛簇', '绳上绑着的羊毛团', '挂在绳子上的羊毛', '绑在绳索上的毛絮', '摇摆的羊毛簇'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  center: [0, -0.4],
  extent: 2.85,
  extentMax: 4.0,
  kind: 'strips',
  objects: ['rope'],
  params: {
    span: { default: 2.7, min: 1.9, max: 3.8, about: 'Half the length of rope shown across the frame.' },
    gauge: { default: 0.135, min: 0.085, max: 0.185, about: 'Half-thickness of the twisted rope.' },
    sag: { default: 0.34, min: 0.12, max: 0.6, about: 'How far the middle of the rope bows down under its weight.' },
    turns: { default: 14, min: 7, max: 22, about: 'Number of twists along the rope.' },
    tuft: { default: 1.05, min: 0.7, max: 1.4, about: 'Half-size of the fluffy wool clump.' },
    drop: { default: 0.65, min: 0.35, max: 1.0, about: 'How far the loose fibre locks hang below the clump.' },
    locks: { default: 24, min: 12, max: 40, about: 'Number of fluttering fibre locks in the tuft.' },
    sway: { default: 0.3, min: 0.08, max: 0.55, about: 'Back-and-forth swing of the hanging tuft in the breeze.' },
    wisps: { default: 18, min: 6, max: 40, about: 'Loose wool flecks shed into the air per second.' },
  },
  variants: {
    heavyHemp: {
      about: 'A thick rough hemp rope carries a big loose flax clump that sways slowly and sheds little.',
      colors: ['#b48a55', '#5b3d24', '#e3cfa5', '#f6ecd6'],
      speed: 0.8,
      params: { gauge: 0.17, sag: 0.5, turns: 9, tuft: 1.25, drop: 0.85, locks: 18, sway: 0.2, wisps: 8 },
    },
    fineMerino: {
      about: 'Long silky locks cascade from a small soft tuft and shed a flurry of fine down in a lively breeze.',
      colors: ['#e9e1d2', '#9b8a74', '#f8f2e4', '#fffdf7'],
      params: { gauge: 0.09, sag: 0.2, turns: 20, tuft: 0.85, drop: 0.95, locks: 34, sway: 0.46, wisps: 34 },
    },
    festiveTassel: {
      about: 'A dense flared tassel dyed in warm festival colours hangs from a short twisted cord and barely sways.',
      colors: ['#e8653f', '#8a1f3b', '#f5c04a', '#fff1c9'],
      speed: 0.85,
      params: { span: 2.35, gauge: 0.125, sag: 0.28, turns: 15, tuft: 1.15, drop: 0.5, locks: 38, sway: 0.14, wisps: 12 },
    },
  },
  build: (fx) => build(fx, false),
  reduced: (fx) => build(fx, true),
});
