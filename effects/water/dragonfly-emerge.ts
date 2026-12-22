import { clamp01, defineEffect, ease, keys, TAU, type Fx, type Vec2, type Vec3 } from '../../core/index.ts';
import { dragonflyBody, dragonflyWing, pondRipple } from '../../shapes/water-dragonfly.ts';

type Controls = 'size' | 'lift' | 'wingBeat' | 'drops' | 'dripRate' | 'dropSize' | 'reach' | 'splash' | 'rings';

const DURATION = 3.0;
const BREAK = 0.06;

interface Jet {
  az: number;
  h: number;
  out: number;
  w: number;
  at: number;
  dur: number;
}

interface WingDef {
  root: Vec2;
  base: number;
  off: number;
  near: boolean;
}

function scene(fx: Fx<Controls>, calm: boolean): void {
  const { size, lift, wingBeat, drops, dripRate, dropSize, reach, splash, rings } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const t = (u: number): number => u * DURATION;
  const sizeK = size * k;
  const bodySize = 0.78 * sizeK;
  const wingSize = 0.80 * bodySize;
  const phase = fx.rand.range(0, TAU);
  const motion = calm ? 0.35 : 1;

  // ---- The dragonfly: climbs out of the water head first, hovers, then darts away up and toward the viewer.
  const riseAt = (u: number): number => ease.outCubic(clamp01((t(u) - 0.08) / 0.74));
  const dartAt = (u: number): number => ease.inCubic(clamp01((t(u) - 2.02) / 0.62));
  const bobAt = (u: number): number => Math.sin(TAU * (t(u) * 2.05) + phase) * motion;
  const hoverY = (0.50 + 0.40 * lift) * bodySize;
  const bodyY = (u: number): number =>
    -0.46 * bodySize + (hoverY + 0.46 * bodySize) * riseAt(u)
    + 0.045 * bodySize * bobAt(u) * riseAt(u)
    + (0.55 + 0.50 * lift) * bodySize * dartAt(u);
  const bodyX = (u: number): number =>
    0.06 * bodySize + (0.95 + 0.22 * lift) * bodySize * dartAt(u)
    + 0.05 * bodySize * Math.sin(TAU * t(u) * 0.7 + phase) * riseAt(u) * (1 - dartAt(u)) * motion;
  const bodyZ = (u: number): number =>
    (0.42 * riseAt(u) + 0.20 * dartAt(u)) * sizeK;
  const leanAt = (u: number): number =>
    0.40 * (1 - riseAt(u)) + 0.06 + 0.045 * bobAt(u) * riseAt(u) + 0.36 * dartAt(u);
  const archAt = (u: number): number =>
    0.42 * (1 - riseAt(u)) + 0.12 + 0.06 * bobAt(u) * riseAt(u) - 0.18 * dartAt(u);
  const unfoldAt = (u: number): number => 0.32 + 0.68 * ease.outCubic(clamp01((t(u) - 0.10) / 0.56));
  const shrinkAt = (u: number): number => 1 - 0.28 * ease.inCubic(clamp01((t(u) - 2.55) / 0.40));
  const showAt = keys([0, 0], [0.022, 1], [0.925, 1], [0.985, 0]);
  const wingK = (u: number): number => unfoldAt(u) * shrinkAt(u);

  const beatFreq = 4.8 * wingBeat * (calm ? 0.5 : 1);
  const beatAt = (u: number, off: number): number =>
    Math.sin(TAU * (t(u) * beatFreq + off + phase / TAU));

  const wingDefs: WingDef[] = [
    { root: [0.05, 0.16], base: 1.55, off: 0.28, near: false },
    { root: [-0.06, 0.10], base: 2.08, off: 0.40, near: false },
    { root: [0.11, 0.18], base: 1.74, off: 0.00, near: true },
    { root: [-0.02, 0.11], base: 2.26, off: 0.12, near: true },
  ];

  const shoulder = (u: number, root: Vec2): Vec3 => {
    const l = leanAt(u);
    const c = Math.cos(l), s = Math.sin(l);
    const lx = root[0] * bodySize, ly = root[1] * bodySize;
    return [bodyX(u) + lx * c - ly * s, bodyY(u) + lx * s + ly * c, bodyZ(u)];
  };

  const wingState = (u: number, w: WingDef): { rot: number; pos: Vec3; size: readonly [number, number] } => {
    const grow = wingK(u);
    const amp = 0.38 * wingBeat * (0.4 + 0.6 * unfoldAt(u)) * motion;
    const rot = w.base + amp * beatAt(u, w.off);
    const sh = shoulder(u, w.root);
    const hw = wingSize * grow;
    const hh = 0.85 * hw;
    const dx = 0.88 * hw, dy = 0.085 * hh;
    const c = Math.cos(rot), s = Math.sin(rot);
    const zOff = (w.near ? 0.55 : -0.55) * sizeK;
    return {
      rot,
      pos: [sh[0] + c * dx - s * dy, sh[1] + s * dx + c * dy, sh[2] + zOff],
      size: [hw, hh],
    };
  };

  // 1. The pond surface on the ground: ripple rings, churned froth and drip landing rings.
  fx.shape(pondRipple, {
    name: 'ripples', space: 'ground', dur: DURATION,
    pos: [0, 0], size: [reach, reach * 0.34],
    color: 'accent', color2: 'primary', color3: 'core',
    alpha: keys([0, 1], [0.93, 1], [0.985, 0]),
    glow: 0.16,
    p: {
      frameW: reach, frameH: reach * 0.34, depth: 0.34, reach,
      rings, band: 0.095 * (0.82 + 0.18 * k), froth: 1,
      drips: Math.max(2, Math.min(5, Math.round(dripRate / 5.5))), t0: 0.02,
    },
  });

  // 2. The water crown: four sheets of water bursting out of the pond at different depths.
  const jets: Jet[] = [
    { az: -0.62, h: 0.86, out: 0.72, w: 1.00, at: 0.00, dur: 0.82 },
    { az: 0.92, h: 0.74, out: 0.68, w: 0.90, at: 0.01, dur: 0.76 },
    { az: 2.34, h: 0.82, out: 0.76, w: 0.95, at: 0.02, dur: 0.80 },
    { az: -2.22, h: 0.68, out: 0.66, w: 0.88, at: 0.02, dur: 0.74 },
  ];
  const crownK = splash * (0.78 + 0.22 * sizeK) * k;
  for (const jet of jets) {
    const r0 = 0.35 + 0.06 * jet.w;
    const wobPhase = jet.az * 2.0 + phase;
    fx.ribbon({
      name: 'crown', at: BREAK + jet.at, dur: jet.dur, segments: 18,
      path: (s: number, u: number): Vec3 => {
        const g = ease.outCubic(clamp01(u / 0.55));
        const drop = clamp01((u - 0.52) / 0.48);
        const h = jet.h * crownK;
        const out = jet.out * (0.7 + 0.3 * splash) * k;
        const y = 0.015 + h * g * Math.sin(Math.PI * 0.5 * Math.pow(s, 0.82)) * (1 - 0.94 * drop * drop);
        const rr = r0 + out * Math.pow(s, 1.15) * (0.32 + 0.68 * g + 0.48 * drop);
        const wob = 0.035 * Math.sin(TAU * s * 1.3 + wobPhase);
        return [Math.cos(jet.az) * rr + wob * Math.sin(jet.az), Math.max(0.01, y), Math.sin(jet.az) * rr];
      },
      width: u => 0.160 * crownK * jet.w * keys([0, 0], [0.14, 1], [0.55, 0.86], [0.84, 0.42], [1, 0])(u),
      taper: s => Math.sin(Math.PI * (0.14 + 0.86 * s)) ** 0.55,
      color: ['primary', 'accent', 'core'],
      glow: 0.32,
    });
  }

  // 3. Droplets flung up as the dragonfly breaks the surface, fanned out in depth.
  fx.sprites({
    name: 'spray', sprite: 'drop', count: Math.round(drops * fx.intensity), at: BREAK, emit: 0.10,
    life: [0.42, 0.82],
    from: { shape: 'ring', r: 0.28, at: [0, 0.04] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.08, 0], r: 0.26 }, tilt: 0.55, dragZ: 1.05 },
    dir: Math.PI / 2, spread: 1.35,
    speed: [1.9 * splash, 4.3 * splash],
    gravity: 7.2, drag: 0.5,
    size: [0.060 * dropSize * k, 0.115 * dropSize * k],
    sizeOver: keys([0, 0.55], [0.12, 1], [0.68, 0.82], [1, 0]),
    aspect: [1.15, 1.9], rot: 'velocity',
    color: ['core', 'primary', 'accent'], glow: 0.38,
    depthOffset: p => (p.r[3] - 0.5) * 0.9 * p.u,
  });

  // 4. Drips falling from the wet body and wings while it rises and hovers.
  fx.sprites({
    name: 'drips', sprite: 'drop', rate: dripRate * fx.intensity, at: 0.20, dur: 1.86,
    life: [0.40, 0.76],
    from: { shape: 'box', at: [0.06 * sizeK, 0.62 * sizeK], w: 1.15 * sizeK, h: 0.86 * sizeK },
    flight: { from3d: { shape: 'sphere', at: [0.06 * sizeK, 0.62 * sizeK, 0.15 * sizeK], r: 0.42 * sizeK }, tilt: 0.12, dragZ: 0.4 },
    speed: [0.05, 0.35],
    gravity: 6.8, drag: 0.15,
    size: [0.070 * dropSize * k, 0.140 * dropSize * k],
    sizeOver: keys([0, 0.5], [0.14, 1], [0.72, 0.85], [1, 0]),
    aspect: [1.3, 2.1], rot: 'velocity',
    color: ['core', 'primary', 'secondary'], glow: 0.34,
    depthOffset: p => (p.r[3] - 0.5) * 0.7 * p.u,
  });

  // 5. Fine mist churned up around the break, drifting in space.
  fx.sprites({
    name: 'mist', sprite: 'puff', count: Math.round(12 * fx.intensity), at: BREAK, emit: 0.14,
    life: [0.75, 1.25],
    from: { shape: 'ring', r: 0.32, at: [0, 0.10] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.14, 0], r: 0.32 }, tilt: 0.28, dragZ: 1.6 },
    dir: Math.PI / 2, spread: 1.15,
    speed: [0.55, 1.5], gravity: -0.25, drag: 1.7,
    size: [0.14 * k, 0.27 * k],
    sizeOver: keys([0, 0.45], [0.16, 1], [1, 1.25]),
    alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.75], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.12,
    depthOffset: p => (p.r[3] - 0.5) * 0.8 * p.u,
  });

  // 6. Wet glints twinkling on the dragonfly and the falling drops.
  fx.sprites({
    name: 'glints', sprite: 'spark', rate: 16 * fx.intensity, at: 0.30, dur: 1.65,
    life: [0.20, 0.44],
    from: { shape: 'box', at: [0.06 * sizeK, 0.68 * sizeK], w: 1.10 * sizeK, h: 0.80 * sizeK },
    flight: { from3d: { shape: 'sphere', at: [0.06 * sizeK, 0.68 * sizeK, 0.16 * sizeK], r: 0.46 * sizeK }, tilt: 0.14, dragZ: 1.1 },
    speed: [0.03, 0.28], gravity: 1.1, drag: 0.6,
    size: [0.034 * k, 0.068 * k],
    sizeOver: keys([0, 0.35], [0.25, 1], [0.75, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.2, 1], [0.65, 0.85], [1, 0]),
    color: ['core', 'accent'], glow: 1,
    depthOffset: p => (p.r[3] - 0.5) * 0.7 * p.u,
  });

  // 7. The dragonfly: far wings behind, the body, then the near wings in front; all placed in space.
  const drawWing = (w: WingDef): void => {
    fx.shape(dragonflyWing, {
      name: 'wings', dur: DURATION, facing: 'upright',
      pos: (u: number): Vec3 => wingState(u, w).pos,
      size: [(u: number): number => wingState(u, w).size[0], (u: number): number => wingState(u, w).size[1]],
      rot: (u: number): number => wingState(u, w).rot,
      color: w.near ? 'core' : 'accent',
      color2: w.near ? 'accent' : 'primary',
      color3: w.near ? 'primary' : 'secondary',
      alpha: showAt, glow: 0.06,
      p: { bend: 0.28, sheen: 0.6, vein: 0.65 },
    });
  };

  drawWing(wingDefs[0]!);
  drawWing(wingDefs[1]!);
  fx.shape(dragonflyBody, {
    name: 'dragonfly', dur: DURATION, facing: 'upright',
    pos: (u: number): Vec3 => [bodyX(u), bodyY(u), bodyZ(u)],
    size: (u: number): number => bodySize * shrinkAt(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: showAt, glow: 0.04,
    p: {
      lean: leanAt,
      arch: archAt,
      water: (u: number): number => -bodyY(u) / bodySize,
      sheen: 0.6,
    },
  });
  drawWing(wingDefs[2]!);
  drawWing(wingDefs[3]!);

  // Sounds: the break at the surface, a few drips landing, and the wings darting away.
  fx.sound('splash', { at: BREAK, volume: 0.5 });
  fx.sound('water', { at: BREAK + 0.06, volume: 0.3, pitch: 1.05 });
  fx.sound('drip', { at: 0.55, volume: 0.28, pitch: 1.1 });
  fx.sound('drip', { at: 1.15, volume: 0.22, pitch: 1.25 });
  fx.sound('drip', { at: 1.75, volume: 0.18, pitch: 0.95 });
  fx.sound('whoosh', { at: 2.05, volume: 0.22, pitch: 1.2 });
  fx.sound('sparkle', { at: 0.34, volume: 0.16, pitch: 1.3 });
}

export default defineEffect({
  id: 'water.dragonfly-emerge',
  title: 'Dragonfly emerging from water',
  category: 'water',
  use: 'Place at a pond or lake surface when a dragonfly bursts up out of the water, dripping and beating its wings.',
  find: {
    en: [
      'dragonfly emerges dripping from water', 'dragonfly rising from a pond', 'dragonfly bursts out of the water',
      'insect emerging from water with drips', 'dragonfly climbing out of the lake with ripples',
    ],
    zh: ['蜻蜓从水中飞出', '蜻蜓脱水而出滴水', '蜻蜓破水而出', '蜻蜓从水面升起', '蜻蜓出水滴水涟漪'],
  },
  events: ['water.splash'],
  timing: 'once', duration: DURATION,
  center: [0, 0.85], extent: 2.35, extentMax: 3.2,
  kind: 'drops', objects: ['dragonfly', 'wings'], elemental: true,
  params: {
    size: { default: 1, min: 0.78, max: 1.25, about: 'Scale of the dragonfly and its wings.' },
    lift: { default: 1, min: 0.55, max: 1.45, about: 'How high the dragonfly rises above the water before it darts away.' },
    wingBeat: { default: 1, min: 0.5, max: 1.6, about: 'Speed and sweep of the wing beats.' },
    drops: { default: 22, min: 6, max: 36, about: 'Water droplets flung up as it breaks the surface.' },
    dripRate: { default: 15, min: 4, max: 32, about: 'Drops of water falling from the dragonfly each second.' },
    dropSize: { default: 1, min: 0.7, max: 1.35, about: 'Size of the water droplets.' },
    reach: { default: 2.0, min: 1.4, max: 2.6, about: 'Outer radius of the ripples spreading on the water.' },
    splash: { default: 1, min: 0.55, max: 1.45, about: 'Height and spread of the water crown and its spray.' },
    rings: { default: 3, min: 2, max: 4, about: 'Number of ripple rings spreading from the break.' },
  },
  variants: {
    rubyDart: {
      about: 'A small crimson dragonfly with fast wings, a light splash and tight rings.',
      colors: ['#ff4d6d', '#8e1b3a', '#ffd166', '#fff1e0'],
      params: { size: 0.85, wingBeat: 1.45, drops: 14, reach: 1.7, splash: 0.8, dropSize: 0.85 },
    },
    heavyRain: {
      about: 'A broad, heavy emergence throwing a wide water crown, dense drips and wide rings.',
      colors: ['#9be7ff', '#2563a8', '#e8fbff', '#ffffff'],
      speed: 1.05,
      params: { size: 1.12, lift: 1.2, drops: 34, dripRate: 30, dropSize: 1.22, reach: 2.4, splash: 1.35, rings: 4 },
    },
    stillPond: {
      about: 'A calm, low emergence over a quiet pond with broad slow rings and only a few drips.',
      speed: 1.15,
      colors: ['#7ef0c8', '#1c5a6b', '#e8fff4', '#ffffff'],
      params: { lift: 0.7, wingBeat: 0.55, drops: 10, dripRate: 5, dropSize: 0.9, reach: 2.35, splash: 0.62, rings: 4 },
      parts: { mist: { off: true } },
    },
    goldenDusk: {
      about: 'A warm golden dragonfly rising in low evening light with a slow, wide wing beat.',
      colors: ['#ffc65c', '#a34a2a', '#fff3c4', '#fffdf0'],
      params: { size: 1.1, wingBeat: 0.75, dripRate: 20, splash: 1.15, reach: 2.2 },
      parts: { glints: { off: true } },
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
